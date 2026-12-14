# AuthorCult Project Architecture

## 1. High-Level Architecture
- **Frontend**: HTML5, CSS3 (Dark Academia + Light Mode), and modular Vanilla JavaScript (`frontend/js/*.js`) communicating with the backend via the browser `fetch()` API.
- **Backend**: C++11 localhost-only HTTP server (`SimpleHttpServer.h`, binding strictly to `127.0.0.1:8080`) + custom JSON parser/serializer (`SimpleJson.h`).
- **In-Memory Data Structures**:
  - `NovelList` (Singly Linked List) — primary container for all novels.
  - `ChapterList` (Doubly Linked List, owned by each `Novel`) — sequential chapter storage and `prev`/`next` navigation.
  - `IdeaCircularList` (Circular Linked List) — Idea Vault with `tail->next == head`.
  - `IdeaAssociationList` (Singly Linked List) — many-to-many `(ideaId, novelId)` links.
  - `Stack` (Custom linked-list Stack) — LIFO snapshot history.
- **Persistence**: Local JSON file at `backend/data/authorcult_data.json`. Loaded on startup, auto-saved on every mutation, and backed up to `backups/`.

## 2. Vendored Zero-CDN Libraries
- `backend/third_party/SimpleHttpServer.h` — Cross-platform Winsock2 (Windows) & POSIX (Linux) localhost HTTP/1.1 server.
- `backend/third_party/SimpleJson.h` — Linked-list-backed JSON parser & serializer (no `std::vector` or `std::map`).
- `frontend/vendor/zip_docx.js` — Local ZIP/DOCX parser (import) and generator (export).
- `frontend/vendor/simple_pdf_reader.js` — Local text-based PDF stream extractor (with scanned-PDF detection).

## 3. REST API Endpoints
- `GET /api/dashboard` — Live counts and 5 most recently edited novels.
- `GET /api/novels`, `POST /api/novels`, `GET/PUT/DELETE /api/novels/:id`, `POST /api/novels/:id/cover`
- `GET/POST /api/novels/:id/chapters`, `GET/PUT/DELETE /api/novels/:id/chapters/:chId`
- `GET/POST /api/ideas`, `PUT/DELETE /api/ideas/:id`, `GET /api/ideas/:id/next`, `GET /api/ideas/:id/prev`
- `GET/POST/DELETE /api/associations`
- `GET /api/search?q=...` — Linear traversal across SLL, DLL, and CLL.
- `GET /api/backups`, `POST /api/backups/create`, `GET /api/backups/download/:file`, `POST /api/backups/restore`, `GET /api/library/export`
- `POST /api/shutdown` — Saves data and stops server cleanly.
