#include "NovelList.h"

NovelList::NovelList() {
    head = nullptr;
    tail = nullptr;
    count = 0;
}

NovelList::~NovelList() {
    clear();
}

// Frees every NovelNode and its owned ChapterList DLL to prevent memory leaks.
void NovelList::clear() {
    NovelNode* current = head;
    while (current != nullptr) {
        NovelNode* nextNode = current->next;
        if (current->data.chapters != nullptr) {
            delete current->data.chapters;
            current->data.chapters = nullptr;
        }
        delete current;
        current = nextNode;
    }
    head = nullptr;
    tail = nullptr;
    count = 0;
}

// Inserts a new Novel node at the end of the Singly Linked List.
NovelNode* NovelList::insertAtEnd(const Novel& n) {
    NovelNode* newNode = new NovelNode(n);
    // Ensure the new node has its own ChapterList instance if copied
    if (newNode->data.chapters == nullptr) {
        newNode->data.chapters = new ChapterList();
    }

    if (head == nullptr) {
        // List is empty: newNode becomes both head and tail
        head = newNode;
        tail = newNode;
    } else {
        // Append after tail and advance tail pointer
        tail->next = newNode;
        tail = newNode;
    }

    count = count + 1;
    return newNode;
}

// Traverses the SLL from head to tail to locate a novel by ID.
NovelNode* NovelList::findById(const string& id) const {
    NovelNode* current = head;
    while (current != nullptr) {
        if (current->data.id == id) {
            return current;
        }
        current = current->next;
    }
    return nullptr;
}

// Updates a novel's metadata fields while preserving its ID and ChapterList pointer.
bool NovelList::updateById(const string& id, const Novel& updatedInfo) {
    NovelNode* target = findById(id);
    if (target == nullptr) {
        return false;
    }

    target->data.name = updatedInfo.name;
    target->data.coverImage = updatedInfo.coverImage;
    target->data.genre = updatedInfo.genre;
    target->data.description = updatedInfo.description;
    target->data.startDate = updatedInfo.startDate;
    target->data.completionDate = updatedInfo.completionDate;
    target->data.writingStatus = updatedInfo.writingStatus;
    target->data.roughIdeas = updatedInfo.roughIdeas;
    target->data.lastModified = updatedInfo.lastModified;
    return true;
}

// Deletes a novel node by ID from the Singly Linked List.
// Keeps track of 'previous' pointer since SLL nodes only point forward.
bool NovelList::deleteById(const string& id) {
    if (head == nullptr) {
        return false;
    }

    NovelNode* current = head;
    NovelNode* previous = nullptr;

    while (current != nullptr && current->data.id != id) {
        previous = current;
        current = current->next;
    }

    if (current == nullptr) {
        // ID not found
        return false;
    }

    if (head == tail && current == head) {
        // Case 1: Only one node in the list
        head = nullptr;
        tail = nullptr;
    } else if (current == head) {
        // Case 2: Deleting the first node (head)
        head = head->next;
    } else if (current == tail) {
        // Case 3: Deleting the last node (tail)
        previous->next = nullptr;
        tail = previous;
    } else {
        // Case 4: Deleting a middle node
        previous->next = current->next;
    }

    if (current->data.chapters != nullptr) {
        delete current->data.chapters;
        current->data.chapters = nullptr;
    }
    delete current;
    count = count - 1;
    return true;
}

int NovelList::getCount() const {
    return count;
}

int NovelList::getTotalChapterCount() const {
    int total = 0;
    NovelNode* current = head;
    while (current != nullptr) {
        total = total + current->data.getChapterCount();
        current = current->next;
    }
    return total;
}

int NovelList::getCountByStatus(const string& status) const {
    int total = 0;
    NovelNode* current = head;
    while (current != nullptr) {
        if (current->data.writingStatus == status) {
            total = total + 1;
        }
        current = current->next;
    }
    return total;
}

NovelNode* NovelList::getHead() const {
    return head;
}

NovelNode* NovelList::getTail() const {
    return tail;
}
