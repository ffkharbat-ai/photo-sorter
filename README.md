# Photo Sorter

A private, installable web app (PWA) that sorts photos into categories: screenshots, family, Insta ads, receipts, food, pets/nature/travel. All analysis runs in the browser; nothing is uploaded.

## Status
- **Milestone 0:** installable app shell, GitHub Pages deploy. Done.
- **Milestone 1:** photo import, screenshot detection, category browser, manual re-categorising. Done.
- **Also done:** add, rename and delete categories; multi-select to move or remove photos.
- **Milestone 2:** reads text in photos (English + Arabic, fully offline) and searches it.
- Next: receipts/ads/food/pets detection (M3), backup (M4), family face tagging (M5).

## Use on iPhone
1. Open the published Pages URL in Safari.
2. Share → **Add to Home Screen**.
3. Tap **Add photos** and select a batch (a few hundred at a time works best).

Limits of a web app on iOS: it can't scan the whole library on its own, create Photos albums or delete photos, and Safari may clear stored data if the app goes unused for weeks.

## Develop
```
npm install
npm run dev      # local server
npm test         # unit tests
npm run build    # type-check + production build into dist/
```

## Deploy
Pushing to `main` runs `.github/workflows/deploy.yml`. One-time setup: repo **Settings → Pages → Source: GitHub Actions**.

## Text search (Milestone 2)
Text is read with Tesseract OCR running in the browser. The engine and English/Arabic language data (about 8 MB) are bundled with the app and cached after the first use. Nothing is uploaded. Reading text is slower than adding photos, so import runs in two steps: photos appear first, then text is read, and you can stop at any time. Photos whose text wasn't read can be finished by adding them again.
