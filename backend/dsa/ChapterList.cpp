#include "ChapterList.h"

ChapterList::ChapterList() {
    head = nullptr;
    tail = nullptr;
    count = 0;
}

ChapterList::~ChapterList() {
    clear();
}

// Deletes every node in the DLL from head to tail to prevent memory leaks.
void ChapterList::clear() {
    ChapterNode* current = head;
    while (current != nullptr) {
        ChapterNode* nextNode = current->next;
        delete current;
        current = nextNode;
    }
    head = nullptr;
    tail = nullptr;
    count = 0;
}

// Traverses from head to tail and assigns sequential chapter numbers (1, 2, 3...).
void ChapterList::renumberChapters() {
    ChapterNode* current = head;
    int num = 1;
    while (current != nullptr) {
        current->data.chapterNumber = num;
        num = num + 1;
        current = current->next;
    }
}

// Inserts a new chapter at the end of the Doubly Linked List.
// Updates tail->next and newNode->prev pointers.
ChapterNode* ChapterList::insertAtEnd(const Chapter& ch) {
    ChapterNode* newNode = new ChapterNode(ch);

    if (head == nullptr) {
        // List is currently empty: newNode becomes both head and tail
        head = newNode;
        tail = newNode;
    } else {
        // Attach newNode after current tail
        tail->next = newNode;
        newNode->prev = tail;
        tail = newNode;
    }

    count = count + 1;
    newNode->data.chapterNumber = count;
    return newNode;
}

// Searches the DLL linearly from head to tail for a chapter with matching ID.
ChapterNode* ChapterList::findById(const string& id) const {
    ChapterNode* current = head;
    while (current != nullptr) {
        if (current->data.id == id) {
            return current;
        }
        current = current->next;
    }
    return nullptr;
}

// Updates an existing chapter's fields by ID (including PDF attachment metadata).
bool ChapterList::updateById(const string& id, const Chapter& updatedData) {
    ChapterNode* target = findById(id);
    if (target == nullptr) {
        return false;
    }

    int preservedNumber = target->data.chapterNumber;
    target->data = updatedData;
    target->data.id = id;
    target->data.chapterNumber = preservedNumber;
    return true;
}

// Deletes a chapter node by ID.
// Handles all 4 cases: empty list, single-node list, head deletion, tail deletion, and middle deletion.
bool ChapterList::deleteById(const string& id) {
    ChapterNode* target = findById(id);
    if (target == nullptr) {
        return false;
    }

    if (head == tail && target == head) {
        // Case 1: Only one node in the list
        head = nullptr;
        tail = nullptr;
    } else if (target == head) {
        // Case 2: Deleting the first node (head)
        head = head->next;
        head->prev = nullptr;
    } else if (target == tail) {
        // Case 3: Deleting the last node (tail)
        tail = tail->prev;
        tail->next = nullptr;
    } else {
        // Case 4: Deleting a middle node
        target->prev->next = target->next;
        target->next->prev = target->prev;
    }

    delete target;
    count = count - 1;
    renumberChapters();
    return true;
}

// Uses the actual 'prev' pointer of the DLL node.
// Returns nullptr if at the beginning of the list (no circular wrap).
ChapterNode* ChapterList::getPreviousChapter(const string& id) const {
    ChapterNode* current = findById(id);
    if (current == nullptr) {
        return nullptr;
    }
    return current->prev;
}

// Uses the actual 'next' pointer of the DLL node.
// Returns nullptr if at the end of the list (no circular wrap).
ChapterNode* ChapterList::getNextChapter(const string& id) const {
    ChapterNode* current = findById(id);
    if (current == nullptr) {
        return nullptr;
    }
    return current->next;
}

int ChapterList::getCount() const {
    return count;
}

ChapterNode* ChapterList::getHead() const {
    return head;
}

ChapterNode* ChapterList::getTail() const {
    return tail;
}

int ChapterList::getTotalWordCount() const {
    int total = 0;
    ChapterNode* current = head;
    while (current != nullptr) {
        total = total + current->data.wordCount;
        current = current->next;
    }
    return total;
}

int ChapterList::countByPdfUrl(const string& pdfUrl) const {
    if (pdfUrl.empty()) return 0;
    int matches = 0;
    ChapterNode* current = head;
    while (current != nullptr) {
        if (current->data.pdfUrl == pdfUrl) {
            matches = matches + 1;
        }
        current = current->next;
    }
    return matches;
}
