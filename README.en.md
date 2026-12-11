# Shiye · Local E-book Reader

Import TXT / PDF e-books from your phone into the browser and keep reading where you left off. A fully client-side app: book files and reading progress live in your browser's IndexedDB and are never uploaded. Supports PWA offline reading and adding to the home screen.

[中文说明](./README.md)

## Features

- **Shelf**: import, search, filter by TXT / PDF, sort, continue-reading card, long-press to manage, undo after deletion
- **TXT reading**: auto-detects UTF-8 / GB18030, previews chapter splitting before import with switchable parse rules, table of contents, paged and scrolling modes, tap the sides to turn pages
- **PDF reading**: renders pages as-is, continuous scrolling with lazy loading, 80%–150% zoom, page jump, PDF embedded outline as TOC
- **Reading settings**: theme (paper / night, etc.), font, font size, line height, reading mode — saved automatically
- **Progress and bookmarks**: progress by chapter and character offset, multiple bookmarks per book, survives refresh and offline use
- **PWA**: Service Worker precaches the app and pdf.js assets, so imported books open offline

## Tech stack

React 19 · TypeScript · Vite 7 · React Router (HashRouter) · Zustand · idb (IndexedDB) · pdfjs-dist · vite-plugin-pwa

## Run locally

Requires Node.js 18+.

```bash
npm install
npm run dev       # dev server, http://localhost:5173 by default
```

`predev` copies pdf.js `cmaps` and `standard_fonts` into `public/`; `npm run dev` triggers it automatically.

## Build and deploy

```bash
npm run build     # type check + production build, output in dist/
npm run preview   # preview the production build locally
```

Deploy the whole `dist/` folder to any static host (Vercel, Netlify, Cloudflare Pages, object storage, Nginx, etc.).

Notes:

- The PWA Service Worker requires **HTTPS** (except `localhost`). On plain HTTP the offline capability is unavailable; everything else still works.
- HashRouter is used (`/#/read/:id`), so **no** server-side history fallback is needed.
- `base` is the relative path `./`, so the app can be deployed in a subdirectory.

## Data and privacy

- Book files, covers, reading progress, and bookmarks are stored in IndexedDB (database `shiye`) and never sent to a server.
- Clearing site data deletes the whole library with no recovery; data is not synced across browsers or devices.
- Maximum import size: 200MB per file.

## Project structure

```
src/
├─ pages/            ShelfPage, ReaderPage
├─ components/       BookCard, BookCover, SearchOverlay, ImportSheet, Sheet, Toast
│  └─ reader/        TxtView (column paging), PdfView (lazy PDF rendering)
├─ lib/              db (IndexedDB), txt (decoding / chapter splitting), pdf (pdf.js wrapper),
│                    importBook (import pipeline), covers (generated covers)
├─ store/            library (shelf), settings (persisted reading settings)
└─ styles/app.css    design system and all styles
scripts/             gen-icons.mjs (PWA icons), copy-pdf-assets.mjs (pdf.js assets)
prototype/           early high-fidelity HTML prototype, design reference only, not built
```

## Known limitations

- Chapter splitting supports `第X章/节/回/卷/部/篇`, `1、` numbered headings, and custom regular expressions. The split result can be previewed before import and adjusted later in Settings → Chapter detection. Unrecognized files become a single chapter, and content before the first heading is kept as a preface.
- TXT progress is restored by character ratio; changing font size or window size may shift the position slightly.
- PDF pages are rendered as images: no text selection, highlights, or full-text search.
- No backup export and no cross-device sync.

## Roadmap

- [x] TXT import and reading (chapter detection, import preview, rule adjustment)
- [x] PDF import and reading
- [ ] EPUB support: OPF/NCX table of contents, inline styles and images (not started)
- [ ] MOBI support: MOBI/KF8 container and table of contents (not started)
- [ ] AZW3 support: KF8 format and table of contents (not started)

## Disclaimer

This project is only a local reading tool that runs in the browser. It does not provide, bundle, or distribute any book content.

- Imported TXT / PDF files are supplied by the user and stored only in the local browser. The project does not collect, upload, or retain them on any server.
- Copyright in imported books belongs to the original authors, publishers, or other rights holders, and is unrelated to this project. Make sure you have the right to read and use the files you import, and do not import or distribute infringing content.
- Any copyright disputes or legal liability arising from importing, using, or distributing book content are the user's sole responsibility. The project and its contributors accept no liability.
- To remove related content, clear the browser's site data or delete the corresponding book.

## License

This project is released under the [MIT License](./LICENSE). See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for third-party components and their licenses.
