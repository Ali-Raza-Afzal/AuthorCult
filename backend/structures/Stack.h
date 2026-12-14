#ifndef STACK_H
#define STACK_H

#include <string>
using namespace std;

// Node for custom Stack (used for editor Undo/Redo history snapshots)
struct StackNode {
    string contentSnapshot;
    StackNode* next;

    StackNode(const string& text) {
        contentSnapshot = text;
        next = nullptr;
    }
};

// Manually implemented Stack (LIFO) using a linked list.
// Does NOT use std::stack.
class Stack {
private:
    StackNode* topNode;
    int count;
    int maxCapacity;

public:
    Stack(int maxCap = 50);
    ~Stack();

    void push(const string& text);
    bool pop(string& outText);
    bool peek(string& outText) const;
    bool isEmpty() const;
    int size() const;
    void clear();
};

#endif
