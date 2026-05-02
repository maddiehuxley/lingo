"use client";

import { useState, useEffect, useRef, useCallback } from "react";

type HistoryItem = {
  id: string;
  src: string;
  tgt: string;
  srcLang: string;
  tgtLang: string;
  ts: number;
};

const TARGETS = [
  { code: "en", name: "English" },
  { code: "cs", name: "Czech" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "nl", name: "Dutch" },
  { code: "pl", name: "Polish" },
  { code: "ru", name: "Russian" },
  { code: "ja", name: "Japanese" },
  { code: "zh-CN", name: "Chinese" },
  { code: "ko", name: "Korean" },
  { code: "ar", name: "Arabic" },
];

// Tesseract uses many languages; we load the common multi-script set lazily.
// 'eng' covers Latin scripts well enough as a fallback for auto-detection.
const TESSERACT_LANGS = "eng+ces+deu+fra+spa+ita+por+nld+pol+rus+jpn+chi_sim+kor+ara";

const STORAGE_KEY = "lingo_history_v1";

export default function Page() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [srcText, setSrcText] = useState("");
  const [srcLang, setSrcLang] = useState("");
  const [tgtText, setTgtText] = useState("");
  const [tgtLang, setTgtLang] = useState("en");
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<"idle" | "ocr" | "translating">("idle");
  const [error, setError] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load history from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setHistory(JSON.parse(raw));
    } catch {}
  }, []);

  // Persist history
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {}
  }, [history]);

  // Paste from clipboard anywhere on page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) handleFile(file);
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const detectLang = (text: string): string => {
    // Lightweight script-based detection for the source language hint.
    // MyMemory accepts "autodetect" so this is just for display.
    if (/[\u4e00-\u9fff]/.test(text)) return "zh";
    if (/[\u3040-\u30ff]/.test(text)) return "ja";
    if (/[\uac00-\ud7af]/.test(text)) return "ko";
    if (/[\u0600-\u06ff]/.test(text)) return "ar";
    if (/[\u0400-\u04ff]/.test(text)) return "ru";
    if (/[áčďéěíňóřšťúůýž]/i.test(text)) return "cs";
    if (/[äöüß]/i.test(text)) return "de";
    if (/[àâçéèêëîïôûùüÿœæ]/i.test(text)) return "fr";
    if (/[áéíóúñ¿¡]/i.test(text)) return "es";
    if (/[àèéìòù]/i.test(text)) return "it";
    if (/[ąćęłńóśźż]/i.test(text)) return "pl";
    return "en";
  };

  const translate = useCallback(async (text: string, src: string, tgt: string) => {
    if (!text.trim()) return "";
    setStage("translating");
    try {
      // MyMemory free API — 5000 char/day anonymous, no key required.
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${src}|${tgt}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.responseStatus !== 200 && data.responseStatus !== "200") {
        throw new Error(data.responseDetails || "Translation failed");
      }
      return data.responseData.translatedText as string;
    } catch (err: any) {
      throw new Error(err.message || "Translation failed");
    } finally {
      setStage("idle");
    }
  }, []);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file");
      return;
    }
    setError("");
    setSrcText("");
    setTgtText("");
    setProgress(0);
    setImageUrl(URL.createObjectURL(file));

    try {
      setStage("ocr");
      const Tesseract = (await import("tesseract.js")).default;
      const result = await Tesseract.recognize(file, TESSERACT_LANGS, {
        logger: (m: any) => {
          if (m.status === "recognizing text") {
            setProgress(Math.round(m.progress * 100));
          }
        },
      });
      const extracted = result.data.text.trim();
      if (!extracted) {
        setError("No text detected in image");
        setStage("idle");
        return;
      }
      setSrcText(extracted);
      const detected = detectLang(extracted);
      setSrcLang(detected);

      const translated = await translate(extracted, detected, tgtLang);
      setTgtText(translated);

      setHistory((h) => [
        {
          id: Math.random().toString(36).slice(2),
          src: extracted,
          tgt: translated,
          srcLang: detected,
          tgtLang,
          ts: Date.now(),
        },
        ...h,
      ].slice(0, 50));
    } catch (err: any) {
      setError(err.message || "Something went wrong");
      setStage("idle");
    }
  };

  const onTargetChange = async (newTgt: string) => {
    setTgtLang(newTgt);
    if (srcText && srcLang) {
      try {
        const translated = await translate(srcText, srcLang, newTgt);
        setTgtText(translated);
      } catch (err: any) {
        setError(err.message);
      }
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const loadHistoryItem = (item: HistoryItem) => {
    setSrcText(item.src);
    setTgtText(item.tgt);
    setSrcLang(item.srcLang);
    setTgtLang(item.tgtLang);
    setImageUrl(null);
  };

  const clearHistory = () => {
    if (confirm("Clear all history?")) setHistory([]);
  };

  return (
    <main className="min-h-screen px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <h1 className="text-2xl font-medium tracking-tight text-white">Lingo</h1>
          <p className="mt-1 text-sm text-gray-400">
            Drop an image with text. Get a translation. No signup, runs in your browser.
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            {/* Drop zone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                dragOver ? "border-cyan-400 bg-cyan-500/10" : "border-gray-700 bg-gray-900/50 hover:border-gray-600"
              }`}
            >
              <p className="text-sm font-medium text-white">
                Drop, paste, or click to upload an image
              </p>
              <p className="mt-1 text-xs text-gray-500">
                PNG, JPG, WebP — text in 14 languages
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
              {stage === "ocr" && (
                <div className="mt-4">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-gray-800">
                    <div
                      className="h-full bg-cyan-400 transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-gray-500">Reading text… {progress}%</p>
                </div>
              )}
              {stage === "translating" && (
                <p className="mt-4 text-xs text-cyan-400">Translating…</p>
              )}
            </div>

            {error && (
              <div className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">
                {error}
              </div>
            )}

            {imageUrl && (
              <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-3">
                <img src={imageUrl} alt="uploaded" className="mx-auto max-h-64 rounded" />
              </div>
            )}

            {/* Source */}
            <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-gray-500">Detected text</span>
                {srcLang && (
                  <span className="rounded-md bg-cyan-500/10 px-2 py-1 text-xs font-medium uppercase text-cyan-400">
                    {srcLang}
                  </span>
                )}
              </div>
              <p className="min-h-[40px] whitespace-pre-wrap text-sm leading-relaxed text-gray-200">
                {srcText || <span className="text-gray-600">Waiting for image…</span>}
              </p>
            </div>

            {/* Target */}
            <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-gray-500">Translation</span>
                <select
                  value={tgtLang}
                  onChange={(e) => onTargetChange(e.target.value)}
                  className="rounded-md border border-gray-700 bg-gray-900 px-2 py-1 text-xs text-gray-200 focus:border-cyan-400 focus:outline-none"
                >
                  {TARGETS.map((t) => (
                    <option key={t.code} value={t.code}>{t.name}</option>
                  ))}
                </select>
              </div>
              <p className="min-h-[40px] whitespace-pre-wrap text-sm leading-relaxed text-gray-200">
                {tgtText || <span className="text-gray-600">Translation appears here…</span>}
              </p>
            </div>
          </div>

          {/* History */}
          <aside>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-gray-500">History</span>
              {history.length > 0 && (
                <button
                  onClick={clearHistory}
                  className="text-xs text-gray-500 hover:text-red-400"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="space-y-2">
              {history.length === 0 && (
                <p className="rounded-lg border border-gray-800 p-3 text-center text-xs text-gray-600">
                  No translations yet
                </p>
              )}
              {history.map((item) => (
                <button
                  key={item.id}
                  onClick={() => loadHistoryItem(item)}
                  className="block w-full rounded-lg border border-gray-800 bg-gray-900/50 p-3 text-left text-xs hover:border-gray-700"
                >
                  <p className="mb-1 truncate text-gray-500">{item.src}</p>
                  <p className="truncate text-gray-200">{item.tgt}</p>
                  <p className="mt-1 text-[10px] uppercase text-gray-600">
                    {item.srcLang} → {item.tgtLang}
                  </p>
                </button>
              ))}
            </div>
          </aside>
        </div>

        <footer className="mt-12 border-t border-gray-900 pt-4 text-xs text-gray-600">
          OCR via Tesseract.js · Translation via MyMemory · Built for Vercel
        </footer>
      </div>
    </main>
  );
}
