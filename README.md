# AuthorCult — Personal Author & Manuscript Management System

AuthorCult is a private, local-only writing studio and manuscript management portal built with a **C++11** backend (powered by manually implemented **Singly**, **Doubly**, and **Circular Linked Lists**) and a **Dark Academia + Light Mode** HTML5/CSS3/Vanilla JavaScript frontend.

## Quick Start (Windows)

1. **Prerequisite:** Install a C++11 compiler (`g++` via [MinGW-w64](https://www.mingw-w64.org/) or MSYS2) and ensure `g++` is in your Windows `PATH`.
2. **Start AuthorCult:** Double-click **`run.bat`** in the `AuthorCult` folder.
   - It automatically compiles `authorcult_server.exe` on the first run, starts the local server at **`http://127.0.0.1:8080`**, and opens Chrome or Edge.
3. **Stop AuthorCult Safely:** Double-click **`stop.bat`**.
   - It saves all data to `backend/data/authorcult_data.json` and stops the server cleanly.

## Documentation Index

- `docs/POINTERS_AND_LINKED_LISTS_GUIDE.md` — Beginner-friendly study guide on pointers, nodes, SLL, DLL, CLL, dry runs, and Big-O complexity.
- `docs/DSA_IMPLEMENTATION_GUIDE.md` — Function-by-function explanation of AuthorCult's C++11 linked lists and UI connections.
- `docs/PROJECT_ARCHITECTURE.md` — System architecture, REST API endpoints, persistence, and vendored zero-CDN libraries.
- `docs/PRESENTATION_GUIDE.md` — Step-by-step university presentation script and teacher Q&A.
- `docs/FEATURE_TEST_PLAN.md` — Complete test checklist with actual verified results.
- `docs/KNOWN_LIMITATIONS.md` — Honest technical scope and constraints.
