# AuthorCult University Presentation Guide

## Suggested Live Demo Sequence (8–10 Minutes)

1. **Introduction & Problem Statement (1 min)**:
   - AuthorCult is a private, local-only writing studio for novelists — not a public publishing site.
   - Solves manuscript fragmentation by organizing novels, sequential chapters, and creative ideas offline using C++11 linked lists.
2. **Architecture Overview (1 min)**:
   - Show the project folder: C++11 backend (`backend/dsa/`), local JSON persistence (`backend/data/`), and Vanilla JS frontend (`frontend/`).
3. **Demonstrate Singly Linked List — `NovelList` (2 min)**:
   - Open `NovelList.h` / `NovelList.cpp` in VS Code to show `NovelNode` (`data` + `next`), `head`, `tail`.
   - In the browser (`http://127.0.0.1:8080`), create two novels and show the Dashboard updating live from C++.
4. **Demonstrate Doubly Linked List — `ChapterList` (2 min)**:
   - Open `ChapterList.h` / `ChapterList.cpp` to show `prev` and `next` pointers.
   - Add 3 chapters to a novel. Show **Forward (Head → Tail)** and **Backward (Tail → Head)** traversal.
   - Open the **Writing Workspace**: show **Prev Chapter** is disabled on Chapter 1 and **Next Chapter** is disabled on Chapter 3. Point out that drag-and-drop reordering is intentionally disabled to preserve sequential DLL order.
5. **Demonstrate Manuscript Editor, Import & Export (1.5 min)**:
   - Format text (Bold, Italic, Font Color), insert a Page Break, switch paper size (A4 → A5), and show auto-save + word count.
   - Demonstrate DOCX or PDF export.
6. **Demonstrate Circular Linked List — `IdeaCircularList` (1.5 min)**:
   - Open `IdeaCircularList.cpp` to show `tail->next = head` and `do-while` traversal.
   - In **Idea Vault**, add 2–3 ideas and click **Next Idea (CLL)** past the last idea to prove it wraps to the first idea, and **Previous Idea (CLL)** on the first idea to wrap to the last!
   - Associate an idea with a novel and explain how `IdeaAssociationList` keeps the 5-field `Idea` struct clean.
7. **Global Search & Backup/Restore (1 min)**:
   - Search a word from chapter prose in the top bar; create a backup in **Backup & Export**.

---

## Likely Questions from the Teacher & Simple Answers

1. **Why did you use three different linked lists instead of `std::vector` or `std::list`?**
   - *Answer*: The goal is to demonstrate manual pointer management (`new`, `delete`, `nullptr`, `next`, `prev`) for each domain: SLL for linear novel records, DLL for bidirectional chapter navigation, and CLL for continuous idea cycling.
2. **How do you prevent an infinite loop in the Circular Linked List?**
   - *Answer*: In `IdeaCircularList.cpp`, traversal uses a `do { ... current = current->next; } while (current != head);` loop, and `clear()` sets `tail->next = nullptr` before deleting nodes.
3. **Why can't the user reorder chapters?**
   - *Answer*: By design, chapters follow strict sequential insertion order in the DLL (`insertAtEnd`), and `deleteById` automatically calls `renumberChapters()` so chapter numbers always match node positions.
4. **How are ideas linked to novels without putting `novelId` inside `Idea`?**
   - *Answer*: `IdeaAssociationList` stores `(ideaId, novelId)` pairs in a separate linked list, keeping `Idea` strictly to its 5 fields.
5. **What happens to memory when a novel is deleted?**
   - *Answer*: `NovelList::deleteById()` deletes the novel's owned `ChapterList` DLL first (freeing every chapter node), removes its associations in `IdeaAssociationList`, and then deletes the `NovelNode` itself — zero memory leaks.
6. **Is the data lost when the server stops?**
   - *Answer*: No. Every mutation auto-saves to `backend/data/authorcult_data.json`, and `loadData()` reconstructs all linked lists on startup.
