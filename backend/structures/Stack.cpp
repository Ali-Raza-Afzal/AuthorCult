#include "Stack.h"

Stack::Stack(int maxCap) {
    topNode = nullptr;
    count = 0;
    maxCapacity = maxCap;
}

Stack::~Stack() {
    clear();
}

void Stack::push(const string& text) {
    // Avoid duplicate consecutive snapshots
    if (topNode != nullptr && topNode->contentSnapshot == text) {
        return;
    }

    StackNode* newNode = new StackNode(text);
    newNode->next = topNode;
    topNode = newNode;
    count = count + 1;

    // Trim oldest node at bottom if exceeding capacity
    if (count > maxCapacity) {
        StackNode* curr = topNode;
        StackNode* prev = nullptr;
        while (curr->next != nullptr) {
            prev = curr;
            curr = curr->next;
        }
        if (prev != nullptr) {
            prev->next = nullptr;
            delete curr;
            count = count - 1;
        }
    }
}

bool Stack::pop(string& outText) {
    if (topNode == nullptr) {
        return false;
    }
    StackNode* temp = topNode;
    outText = temp->contentSnapshot;
    topNode = topNode->next;
    delete temp;
    count = count - 1;
    return true;
}

bool Stack::peek(string& outText) const {
    if (topNode == nullptr) {
        return false;
    }
    outText = topNode->contentSnapshot;
    return true;
}

bool Stack::isEmpty() const {
    return topNode == nullptr;
}

int Stack::size() const {
    return count;
}

void Stack::clear() {
    while (topNode != nullptr) {
        StackNode* temp = topNode;
        topNode = topNode->next;
        delete temp;
    }
    count = 0;
}
