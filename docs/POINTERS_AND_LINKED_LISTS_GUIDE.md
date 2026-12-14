# Pointers and Linked Lists Study Guide (AuthorCult Edition)

This guide is written specifically to help you understand every pointer, node, and linked-list operation inside **AuthorCult** before your university presentation.

---

## 1. Pointers from Scratch

### What is a memory address and what is a pointer?
Every variable you create in C++ lives at a numbered location in RAM called a **memory address** (like a house number on a street).
A **pointer** is simply a variable that stores a *memory address* instead of a normal number or text.

### Key Symbols: `*`, `&`, `nullptr`, `new`, `delete`
```cpp
int pages = 120;
int* ptr = &pages;   // & means "address of": ptr stores the RAM address of pages
cout << *ptr;        // * means "value at address" (dereference): prints 120
```
- **`*` (in a declaration like `ChapterNode* head`)**: "head is a pointer to a `ChapterNode`."
- **`&` (address-of operator)**: Gives you the memory address of a variable.
- **`nullptr`**: A special safe value meaning "this pointer points to nothing right now." Always initialize unused pointers to `nullptr`!
- **`new` (Dynamic Memory Allocation)**: Asks the operating system for fresh heap memory at runtime and returns its address. Unlike normal local variables, memory created with `new` stays alive until you explicitly free it.
- **`delete`**: Frees memory previously created with `new` so your program does not leak RAM.

---

## 2. Nodes: The Building Blocks of Linked Lists

An array stores items side-by-side in one rigid block of memory. A **linked list** stores each item inside a **Node** scattered anywhere in RAM, connected by pointers:

```
[ Data | next ] ---> [ Data | next ] ---> [ Data | nullptr ]
  ^                                         ^
 head                                      tail
```

- **`head`**: Pointer to the very first node in the list (`nullptr` if the list is empty).
- **`tail`**: Pointer to the very last node in the list (makes inserting at the end $O(1)$ instant!).
- **`next`**: Pointer from the current node to the node after it.
- **`prev`**: (Only in Doubly Linked Lists) Pointer from the current node to the node before it.

---

## 3. Singly Linked List (`NovelList`) — Managing Novels

In `backend/dsa/NovelList.h`:
```cpp
struct NovelNode {
    Novel data;
    NovelNode* next;
};
```
Each `NovelNode` only knows who comes **after** it (`next`).

### Dry Run: Inserting a Novel at the End (`insertAtEnd`)
Suppose `NovelList` has 1 novel (`nov_1`):
```
head -> [ nov_1 | next: nullptr ] <- tail
```
Now we insert `nov_2`:
1. `NovelNode* newNode = new NovelNode(n);`
2. Since `head != nullptr`:
   - `tail->next = newNode;` (links `nov_1` to `nov_2`)
   - `tail = newNode;` (moves `tail` forward to `nov_2`)
```
head -> [ nov_1 | next ] ---> [ nov_2 | nullptr ] <- tail
```

### Dry Run: Deleting a Middle Novel (`deleteById`)
Because a Singly Linked List has **no `prev` pointer**, we walk with **two pointers**: `current` and `previous`.
Suppose we have `nov_1 -> nov_2 -> nov_3` and want to delete `nov_2`:
1. Start: `previous = nullptr`, `current = head` (`nov_1`).
2. Advance until `current->data.id == "nov_2"`: now `previous` is `nov_1`, `current` is `nov_2`.
3. Bypass `current`: `previous->next = current->next;` (`nov_1->next` now points directly to `nov_3`).
4. Free `current->data.chapters` (its DLL!), then `delete current;`.

---

## 4. Doubly Linked List (`ChapterList`) — Managing Chapters

In `backend/dsa/ChapterList.h`:
```cpp
struct ChapterNode {
    Chapter data;
    ChapterNode* prev;
    ChapterNode* next;
};
```
Each chapter node points **both ways**:
```
nullptr <- [ Ch 1 ] <===> [ Ch 2 ] <===> [ Ch 3 ] -> nullptr
             ^                              ^
            head                           tail
```

### Why DLL is ideal for Chapters
- **Previous Chapter**: Simply return `current->prev` in $O(1)$ time! At `head`, `head->prev` is `nullptr`, so the **Previous** button is disabled.
- **Next Chapter**: Simply return `current->next` in $O(1)$ time! At `tail`, `tail->next` is `nullptr`, so the **Next** button is disabled.
- **Forward Traversal**: Start at `head`, follow `current = current->next` until `nullptr`.
- **Backward Traversal**: Start at `tail`, follow `current = current->prev` until `nullptr`.

### Dry Run: Deleting a Middle Chapter (`ch_2`)
1. `target` points to `ch_2`.
2. `target->prev->next = target->next;` (`ch_1->next` becomes `ch_3`).
3. `target->next->prev = target->prev;` (`ch_3->prev` becomes `ch_1`).
4. `delete target;`
5. Call `renumberChapters()` so `ch_3` automatically becomes Chapter 2!

---

## 5. Circular Linked List (`IdeaCircularList`) — Managing the Idea Vault

In `backend/dsa/IdeaCircularList.h`:
```
  +---> [ Idea 1 | next ] ---> [ Idea 2 | next ] ---> [ Idea 3 | next ] ---+
  |       ^                                              ^                 |
  |      head                                           tail               |
  +------------------------------------------------------------------------+
```
Notice the crucial rule: **`tail->next == head`** (and for a 1-node list, `head->next == head`).

### Preventing Infinite Loops
Because there is no `nullptr` at the end of a Circular Linked List, a normal `while (curr != nullptr)` loop would run forever!
Instead, we use a **`do-while` loop** that stops as soon as `current` comes back to `head`:
```cpp
IdeaNode* current = head;
do {
    // process current->data
    current = current->next;
} while (current != head);
```

### Circular Navigation (`getNextIdea` & `getPrevIdea`)
- **Next Idea (`getNextIdea`)**: Returns `current->next`. If `current == tail`, `tail->next` is `head`, so **Last Idea wraps to First Idea** in $O(1)$!
- **Previous Idea (`getPrevIdea`)**: Starts at `current->next` and walks until `walker->next == current`. If `current == head`, it walks around the circle and stops at `tail`, so **First Idea wraps to Last Idea** in $O(n)$!

---

## 6. Memory Management & Destructors

- **Memory Leak**: Forgetting to call `delete` on nodes created with `new`.
- **Dangling Pointer**: A pointer that still holds the address of already-deleted memory. Always set pointers to `nullptr` after deleting!
- **Destructor (`~NovelList()`, `~ChapterList()`, `~IdeaCircularList()`)**: Automatically runs when the list object is destroyed and calls `clear()`, deleting every node safely. Note that `IdeaCircularList::clear()` first sets `tail->next = nullptr` to break the circle before deleting nodes!

---

## 7. Time Complexity Summary

| Operation | SLL (`NovelList`) | DLL (`ChapterList`) | CLL (`IdeaCircularList`) |
|---|---|---|---|
| Insert at End (with `tail`) | $O(1)$ | $O(1)$ | $O(1)$ |
| Search / Find by ID | $O(n)$ | $O(n)$ | $O(n)$ |
| Delete by ID | $O(n)$ (find) + $O(1)$ (unlink) | $O(n)$ (find) + $O(1)$ (unlink) | $O(n)$ (find) + $O(1)$ (unlink) |
| Next Item from Node | $O(1)$ | $O(1)$ (`curr->next`) | $O(1)$ (`curr->next`, wraps!) |
| Previous Item from Node | $O(n)$ | $O(1)$ (`curr->prev`) | $O(n)$ (circular walk) |
| Full Traversal / Search | $O(n)$ | $O(n)$ | $O(n)$ |
