import React, { useEffect, useRef, useState } from 'react';

// Real-time Speech -> Translate React component
// Usage: drop this file into a React app (e.g. src/RealTimeTranslate.jsx) and render <RealTimeTranslate />
// Styling assumes Tailwind is available. Remove or replace classes if you're not using Tailwind.

export default function RealTimeTranslate() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [translatedTranscript, setTranslatedTranscript] = useState('');
  const [error, setError] = useState('');

  const [language, setLanguage] = useState('en-US'); // recognition language
  const [targetLanguage, setTargetLanguage] = useState('es'); // translation target (ISO: 'es', 'fr', ...)

  // Translation provider: 'google' or 'libre'
  const [translationProvider, setTranslationProvider] = useState('google');
  const [translationApiKey, setTranslationApiKey] = useState('AIzaSyBrFJOyH714ZEN1s2cZBM5cxvpJcLc-xYI');
  const [libreEndpoint, setLibreEndpoint] = useState('https://libretranslate.de/translate');

  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Speech Recognition not supported in this browser. Use Chrome, Edge, or a compatible browser.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;

    recognition.onstart = () => {
      setError('');
      setInterim('');
    };

    recognition.onresult = async (event) => {
      let interimText = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript || '';
        if (result.isFinal) {
          finalText += text + ' ';
        } else {
          interimText += text;
        }
      }

      if (finalText) {
        setTranscript((prev) => prev + finalText);

        // Translate final text (fire-and-forget, but we await so we can show errors)
        try {
          const translated = await translateText(finalText, targetLanguage, translationProvider, translationApiKey, libreEndpoint);
          if (translated) {
            setTranslatedTranscript((prev) => prev + translated + ' ');
          }
        } catch (err) {
          setError('Translation error: ' + (err.message || err));
        }
      }

      setInterim(interimText);
    };

    recognition.onerror = (ev) => {
      // Some browsers give useful messages in ev.error
      setError(`Recognition error: ${ev.error || 'unknown'}`);
    };

    recognition.onend = () => {
      // Keep isListening state in sync.
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (e) {}
      }
    };
  }, [language, targetLanguage, translationProvider, translationApiKey, libreEndpoint]);

  // Toggle listening
  const startListening = async () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Speech Recognition not supported in this browser.');
      return;
    }

    // clear errors
    setError('');
    setInterim('');

    try {
      recognitionRef.current.lang = language;
      recognitionRef.current.start();
      setIsListening(true);
    } catch (err) {
      setError('Failed to start recognition: ' + err.message);
    }
  };

  const stopListening = () => {
    try {
      recognitionRef.current && recognitionRef.current.stop();
    } catch (e) {}
    setIsListening(false);
    setInterim('');
  };

  // Translation helper that supports Google Translate API v2 and LibreTranslate
  async function translateText(text, target, provider, apiKey, libreUrl) {
    if (!text || !target) return '';

    if (provider === 'google') {
      if (!apiKey) throw new Error('Google Translate API key required');

      // Google Translate v2: POST to ?key=APIKEY
      const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: text, target }),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Google Translate error ${res.status}: ${body}`);
      }

      const data = await res.json();
      return data?.data?.translations?.[0]?.translatedText || '';
    }

    // LibreTranslate (self-hosted or public instance)
    if (provider === 'libre') {
      const res = await fetch(libreUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: text, source: 'auto', target }),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`LibreTranslate error ${res.status}: ${body}`);
      }

      const data = await res.json();
      // Libre returns { translatedText }
      return data?.translatedText || '';
    }

    throw new Error('Unknown translation provider');
  }

  const handleCopy = async (which) => {
    const text = which === 'translated' ? translatedTranscript.trim() : (transcript + ' ' + interim).trim();
    try {
      await navigator.clipboard.writeText(text);
      alert('Copied to clipboard!');
    } catch (e) {
      setError('Copy failed: ' + e.message);
    }
  };

  const handleClear = () => {
    setTranscript('');
    setTranslatedTranscript('');
    setInterim('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6 flex flex-col items-center">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow p-6">
        <h1 className="text-2xl font-bold mb-2">Real-time Speech → Translation</h1>
        <p className="text-sm text-gray-600 mb-4">Uses the browser SpeechRecognition API to transcribe and then sends final phrases to a translation provider.</p>

        {/* {error && (
          <div className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 rounded">{error}</div>
        )} */}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* <div>
            <label className="block text-sm font-semibold">Recognition Language</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="mt-1 w-full p-2 border rounded">
              <option value="en-US">English (US)</option>
              <option value="en-GB">English (UK)</option>
              <option value="es-ES">Spanish</option>
              <option value="fr-FR">French</option>
              <option value="de-DE">German</option>
              <option value="pt-BR">Portuguese (Brazil)</option>
              <option value="ja-JP">Japanese</option>
              <option value="zh-CN">Chinese (Mandarin)</option>
              <option value="ko-KR">Korean</option>
            </select>
          </div> */}

          <div>
            <label className="block text-sm font-semibold">Target Language (translation)</label>
            <select value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)} className="mt-1 w-full p-2 border rounded">
              <option value="sw">Kiswahili</option>
              <option value="es">English</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold">Translation Provider</label>
            <select value={translationProvider} onChange={(e) => setTranslationProvider(e.target.value)} className="mt-1 w-full p-2 border rounded">
              <option value="google">Google Translate API (paid)</option>
              <option value="libre">LibreTranslate (free / self-hosted)</option>
            </select>
          </div>
        </div>

        {translationProvider === 'libre' && (
          <div className="mt-3">
            <label className="block text-sm font-semibold">LibreTranslate Endpoint</label>
            <input value={libreEndpoint} onChange={(e) => setLibreEndpoint(e.target.value)} className="mt-1 w-full p-2 border rounded" />
            <p className="text-xs text-gray-500 mt-1">Default uses https://libretranslate.de — you can self-host or use another public instance.</p>
          </div>
        )}

        <div className="mt-6 flex gap-3 items-center">
          <button onClick={isListening ? stopListening : startListening} className={`px-4 py-2 rounded font-semibold ${isListening ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}>
            {isListening ? 'Stop' : 'Start'}
          </button>

          <button onClick={() => handleCopy('original')} disabled={!transcript && !interim} className="px-3 py-2 bg-blue-500 text-white rounded">Copy Original</button>
          <button onClick={() => handleCopy('translated')} disabled={!translatedTranscript} className="px-3 py-2 bg-yellow-500 text-white rounded">Copy Translated</button>
          <button onClick={handleClear} className="px-3 py-2 bg-gray-300 rounded">Clear</button>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-gray-50 rounded min-h-[120px]">
            <h3 className="font-semibold mb-2">Original Transcript</h3>
            <div className="min-h-[64px] text-gray-800">
              {transcript}
              {interim && <span className="italic text-indigo-600">{interim}</span>}
              {!transcript && !interim && <span className="text-gray-400">Transcription will appear here...</span>}
            </div>
          </div>

          <div className="p-4 bg-yellow-50 rounded min-h-[120px]">
            <h3 className="font-semibold mb-2">Translated Output ({targetLanguage})</h3>
            <div className="min-h-[64px] text-gray-800">
              {translatedTranscript || <span className="text-gray-400">Translated text will appear here after each sentence finishes.</span>}
            </div>
          </div>
        </div>

      </div>

      <div className="max-w-4xl mt-6 text-xs text-gray-600">
        <p className="mb-1"><strong>Notes:</strong></p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Browser SpeechRecognition provides the transcription: it may vary by browser in accuracy and available languages.</li>
          <li>Translation happens after a phrase is finalized by the SpeechRecognition API (this keeps API calls reasonable and avoids translating short fragments).</li>
          <li>If using Google Translate API: it is paid and requires enabling the Translate API in Google Cloud and using an API key. CORS may block requests from some setups — use a proxy if needed.</li>
          <li>LibreTranslate is free but public instances may rate-limit; consider self-hosting for production.</li>
        </ul>
      </div>
    </div>
  );
}
