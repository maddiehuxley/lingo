# Lingo

Image text translator. Upload an image → extract text via Tesseract.js (in-browser OCR) → translate via MyMemory free API. History saved in localStorage.

## Stack

- Next.js 14 (App Router)
- Tailwind CSS
- Tesseract.js (client-side OCR, no API key)
- MyMemory translation API (free tier, ~5,000 chars/day anonymous)
- Deploy target: Vercel

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Deploy to Vercel

The fastest way:

1. Push this folder to a GitHub repo
2. Go to [vercel.com/new](https://vercel.com/new), import the repo
3. Click Deploy. No env vars needed.

Or via CLI:

```bash
npm i -g vercel
vercel
```

## Notes & limits

- **MyMemory free tier**: ~5,000 characters/day per IP without a key. If you hit the limit, get a free key at mymemory.translated.net and add `&key=...` to the URL in `app/page.tsx`. With an email, the limit jumps to 50,000/day.
- **Tesseract**: First load downloads language data (~10MB total for the multi-language set). Cached after that. To shrink load time, edit `TESSERACT_LANGS` in `app/page.tsx` to only the languages you need.
- **Bundle**: Tesseract.js is dynamically imported so the initial page load stays light.

## Ideas for v2

- Replace MyMemory with DeepL Free (500k chars/month, requires key) for better quality
- Add a "copy translation" button
- Support PDF input (split pages, OCR each)
- Camera capture on mobile (`<input capture="environment">`)
- Side-by-side image overlay highlighting detected text regions
