#include "IdeaCircularList.h"

IdeaCircularList::IdeaCircularList() {
    head = nullptr;
    tail = nullptr;
    count = 0;
}

IdeaCircularList::~IdeaCircularList() {
    clear();
}

// Safely deletes every node in the circular list.
// Breaks the circle first (tail->next = nullptr) or stops after count steps.
void IdeaCircularList::clear() {
    if (head == nullptr) {
        return;
    }

    // Break the circular link so a standard while-loop terminates cleanly
    if (tail != nullptr) {
        tail->next = nullptr;
    }

    IdeaNode* current = head;
    while (current != nullptr) {
        IdeaNode* nextNode = current->next;
        delete current;
        current = nextNode;
    }

    head = nullptr;
    tail = nullptr;
    count = 0;
}

// Inserts a new Idea at the end of the Circular Linked List.
// Maintains the circular property: tail->next == head.
IdeaNode* IdeaCircularList::insertAtEnd(const Idea& idea) {
    IdeaNode* newNode = new IdeaNode(idea);

    if (head == nullptr) {
        // Empty list: single node points to itself!
        head = newNode;
        tail = newNode;
        newNode->next = head;
    } else {
        // Link newNode after tail, then point newNode->next back to head
        tail->next = newNode;
        newNode->next = head;
        tail = newNode;
    }

    count = count + 1;
    return newNode;
}

// Traverses the Circular Linked List using a do-while loop, stopping when back at head.
IdeaNode* IdeaCircularList::findById(const string& id) const {
    if (head == nullptr) {
        return nullptr;
    }

    IdeaNode* current = head;
    do {
        if (current->data.id == id) {
            return current;
        }
        current = current->next;
    } while (current != head);

    return nullptr;
}

// Updates an existing Idea's 5 fields by ID (preserving id and dateCreated).
bool IdeaCircularList::updateById(const string& id, const Idea& updatedIdea) {
    IdeaNode* target = findById(id);
    if (target == nullptr) {
        return false;
    }

    string preservedDate = target->data.dateCreated;
    target->data.title = updatedIdea.title;
    target->data.description = updatedIdea.description;
    target->data.category = updatedIdea.category;
    target->data.tags = updatedIdea.tags;
    if (!updatedIdea.dateCreated.empty()) {
        target->data.dateCreated = updatedIdea.dateCreated;
    } else {
        target->data.dateCreated = preservedDate;
    }
    return true;
}

// Deletes an Idea node by ID while preserving the circular link (tail->next == head).
bool IdeaCircularList::deleteById(const string& id) {
    if (head == nullptr) {
        return false;
    }

    // Case 1: Only one node in the circular list
    if (head == tail && head->data.id == id) {
        delete head;
        head = nullptr;
        tail = nullptr;
        count = 0;
        return true;
    }

    // Traverse to find target and its preceding node
    IdeaNode* current = head;
    IdeaNode* previous = tail;
    bool found = false;

    do {
        if (current->data.id == id) {
            found = true;
            break;
        }
        previous = current;
        current = current->next;
    } while (current != head);

    if (!found) {
        return false;
    }

    if (current == head) {
        // Case 2: Deleting the first node (head)
        head = head->next;
        tail->next = head;
    } else if (current == tail) {
        // Case 3: Deleting the last node (tail)
        previous->next = head;
        tail = previous;
    } else {
        // Case 4: Deleting a middle node
        previous->next = current->next;
    }

    delete current;
    count = count - 1;
    return true;
}

// Returns the next idea in the circle.
// Because tail->next == head, calling getNextIdea on the last idea wraps to the first idea!
IdeaNode* IdeaCircularList::getNextIdea(const string& currentId) const {
    IdeaNode* current = findById(currentId);
    if (current == nullptr) {
        return nullptr;
    }
    return current->next;
}

// Finds the previous idea by traversing the circular list until node->next == current.
// Because tail->next == head, calling getPrevIdea on the first idea wraps to the last idea!
IdeaNode* IdeaCircularList::getPrevIdea(const string& currentId) const {
    IdeaNode* current = findById(currentId);
    if (current == nullptr) {
        return nullptr;
    }

    if (head == tail) {
        // Single-node list: previous is itself
        return current;
    }

    IdeaNode* walker = current->next;
    while (walker->next != current) {
        walker = walker->next;
    }
    return walker;
}

int IdeaCircularList::getCount() const {
    return count;
}

IdeaNode* IdeaCircularList::getHead() const {
    return head;
}

IdeaNode* IdeaCircularList::getTail() const {
    return tail;
}
