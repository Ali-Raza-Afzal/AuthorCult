# AuthorCult DSA Implementation Guide

This document explains every data structure class and method in `backend/dsa/` and `backend/structures/`, including what each function does, why it is needed, what pointers change, and how it connects to the frontend UI.

---

## 1. `NovelList` (Singly Linked List — `backend/dsa/NovelList.h` & `.cpp`)

- **`insertAtEnd(const Novel& n)`**: Allocates a new `NovelNode` with `new`, links `tail->next = newNode` (or sets `head = tail = newNode` if empty), and increments `count`. Connected to `POST /api/novels` ("+ New Novel" button).
- **`findById(const string& id)`**: Walks `current` from `head` via `current = current->next` until `current->data.id == id`. Used by `GET/PUT/DELETE /api/novels/:id` and chapter routes.
- **`updateById(const string& id, const Novel& updatedInfo)`**: Calls `findById`, updates metadata fields while preserving the novel's `id` and `chapters` DLL pointer. Connected to `PUT /api/novels/:id` ("Edit Details").
- **`deleteById(const string& id)`**: Tracks `previous` and `current`, handles 4 cases (single node, head, tail, middle), deletes the novel's owned `ChapterList`, and frees the `NovelNode`. Connected to `DELETE /api/novels/:id`.
- **`getTotalChapterCount()` / `getCountByStatus()`**: Traverses the SLL to compute live Dashboard statistics (`GET /api/dashboard`).

## 2. `ChapterList` (Doubly Linked List — `backend/dsa/ChapterList.h` & `.cpp`)

- **`insertAtEnd(const Chapter& ch)`**: Appends a new `ChapterNode` at `tail`, setting `tail->next = newNode`, `newNode->prev = tail`, `tail = newNode`, and assigns `chapterNumber = count`. Connected to `POST /api/novels/:id/chapters`.
- **`getPreviousChapter(const string& id)`**: Finds the node and returns `current->prev` (`nullptr` at Chapter 1). Connected to the editor's "Prev Chapter" button.
- **`getNextChapter(const string& id)`**: Finds the node and returns `current->next` (`nullptr` at the last chapter). Connected to the editor's "Next Chapter" button.
- **`deleteById(const string& id)`**: Unlinks `target` using `target->prev` and `target->next`, frees memory, and calls `renumberChapters()` so sequential numbering stays 1..N.
- **`getHead()` / `getTail()`**: Used by `GET /api/novels/:id/chapters?order=forward|backward` to demonstrate both forward and backward DLL traversal.

## 3. `IdeaCircularList` (Circular Linked List — `backend/dsa/IdeaCircularList.h` & `.cpp`)

- **`insertAtEnd(const Idea& idea)`**: Inserts at `tail` and sets `tail->next = head` (or `newNode->next = head` for single node). Connected to `POST /api/ideas`.
- **`getNextIdea(const string& currentId)`**: Returns `current->next`. Because `tail->next == head`, navigating past the last idea wraps to the first idea (`GET /api/ideas/:id/next`).
- **`getPrevIdea(const string& currentId)`**: Walks around the circle until `walker->next == current`. Navigating before the first idea wraps to the last idea (`GET /api/ideas/:id/prev`).
- **`deleteById(const string& id)`**: Handles empty, single-node, head (updating `tail->next = head`), tail (updating `previous->next = head`), and middle deletion.

## 4. `IdeaAssociationList` (`backend/dsa/IdeaAssociationList.h` & `.cpp`)

Stores `(ideaId, novelId)` pairs in a separate Singly Linked List so `Idea` keeps strictly its 5 user-facing fields (`title`, `description`, `category`, `tags`, `dateCreated`) without embedding `novelId`. Automatically cleans up orphan links via `removeAllForNovel()` and `removeAllForIdea()`.

## 5. `Stack` (`backend/structures/Stack.h` & `.cpp`)

Custom linked-list LIFO Stack (`push`, `pop`, `peek`, `isEmpty`, `size`, `clear`) demonstrating manual stack pointer management without `std::stack`.
