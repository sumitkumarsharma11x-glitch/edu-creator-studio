# EDU Creator Studio

A browser-based educational quiz video creator MVP.

## Features
- Four-stage quiz reveal: question, correct answer, short brief, and two extra facts.
- Topic/category and question content editor.
- Channel branding profile saved in the browser.
- Bulk paste parser and CSV/text import.
- Local question bank using browser storage.
- 9:16, 16:9, and 1:1 canvas layouts.
- PNG export for individual slides and all four reveal stages.

## Run locally
Open `index.html` in a modern browser. No build step or backend is required.

## Cloudflare Pages
Framework preset: None. Leave Build command blank. Set Build output directory to `.` (repository root, where `index.html` lives). Production branch: `main`.

This MVP exports PNG slides. MP4 rendering, cloud sync, login, and team workspaces are not included yet.