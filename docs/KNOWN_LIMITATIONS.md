# Known Limitations

1. **Scanned / Image-Only PDF Import**: AuthorCult runs 100% locally without external OCR engines or cloud APIs. Text-based PDFs are extracted cleanly, while scanned image-only PDFs are detected and rejected with a clear explanation rather than creating an empty chapter.
2. **PDF Export via Browser Print Engine**: PDF export uses CSS `@page` rules (for paper size, margins, headers, footers, and page breaks) combined with the browser's built-in **Save as PDF** print dialog. Exact page-number rendering in headers/footers depends on the browser's print-header toggle.
3. **Single-User Localhost Server**: `SimpleHttpServer.h` binds strictly to `127.0.0.1` and handles requests sequentially. It is designed for one author on one machine, not concurrent multi-user traffic.
4. **Vendored C++11 HTTP & JSON Headers**: Instead of downloading external `cpp-httplib` / `nlohmann/json` packages at build time, AuthorCult includes lightweight, zero-dependency C++11 headers (`backend/third_party/SimpleHttpServer.h` and `SimpleJson.h`) so it compiles offline with a single `g++` command.
5. **Visual Page Pagination**: The editor displays a scaled physical sheet with explicit page-break dividers and bottom page-boundary guides; automatic multi-sheet reflow across separate DOM boxes is approximated by continuous sheet growth plus explicit page breaks.
