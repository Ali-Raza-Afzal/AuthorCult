# AuthorCult Feature Test Plan & Actual Results

All tests below were executed against the compiled C++11 backend and test suites.

| Category | Test Case | Result | Notes |
|---|---|---|---|
| **SLL (`NovelList`)** | Add multiple novels, search/find by ID, update novel | **Passed** | Verified in `linked_list_tests` & `e2e_test.py` |
| **SLL (`NovelList`)** | Delete first, middle, last novel, and empty list check | **Passed** | Verified in `linked_list_tests` |
| **DLL (`ChapterList`)** | Add chapters sequentially, forward & backward traversal | **Passed** | Verified in `linked_list_tests` & `e2e_test.py` |
| **DLL (`ChapterList`)** | Prev/Next pointer navigation (`nullptr` at boundaries) | **Passed** | Verified in `linked_list_tests` & `e2e_test.py` |
| **DLL (`ChapterList`)** | Delete first, middle, last chapter + auto-renumbering | **Passed** | Verified in `linked_list_tests` & `e2e_test.py` |
| **DLL (`ChapterList`)** | Verify chapter order cannot be rearranged | **Passed** | No drag/move controls in UI or API |
| **CLL (`IdeaCircularList`)** | Empty, single-node, multi-node insert, update, delete | **Passed** | Verified in `linked_list_tests` |
| **CLL (`IdeaCircularList`)** | Next (`Last -> First`) and Previous (`First -> Last`) wrap | **Passed** | Verified in `linked_list_tests` & `e2e_test.py` |
| **Associations** | Associate ideas with novels without adding `novelId` to Idea | **Passed** | Verified in `e2e_test.py` |
| **Dashboard** | Live counts & recently edited novels from C++ backend | **Passed** | Verified in `e2e_test.py` |
| **Global Search** | Linear traversal across novels, chapters, prose, ideas, tags | **Passed** | Verified in `e2e_test.py` |
| **Persistence** | Auto-save JSON, restart server, reload linked lists | **Passed** | Verified in `persistence_tests` & `e2e_test.py` |
| **Backup & Restore** | Create backup, delete data, restore backup with safety copy | **Passed** | Verified in `e2e_test.py` |
| **Security** | Localhost-only binding (`127.0.0.1`), path traversal blocked | **Passed** | Verified in `e2e_test.py` |
| **Frontend JS** | Syntax check across all 12 JS & vendor modules | **Passed** | Verified via `node --check` |
| **Browser UI / Editor / Import & Export** | Interactive rich-text toolbar, visual page layout, live file picker import (`.txt`/`.docx`/`.pdf`), and browser Save-as-PDF print dialog | **Not tested in live browser** | Headless Chromium in the build sandbox blocks `http://` localhost URLs via container policy; test interactively in Chrome/Edge on Windows after launching `run.bat`. |
