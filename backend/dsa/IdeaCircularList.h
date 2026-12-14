#ifndef IDEA_CIRCULAR_LIST_H
#define IDEA_CIRCULAR_LIST_H

#include "../models/Idea.h"
#include <string>
using namespace std;

// Node for the Circular Linked List (CLL) of Ideas.
// The last node's 'next' pointer always points back to 'head'.
struct IdeaNode {
    Idea data;
    IdeaNode* next;

    IdeaNode(const Idea& idea) {
        data = idea;
        next = nullptr;
    }
};

// Manually implemented Circular Linked List for the Idea Vault.
class IdeaCircularList {
private:
    IdeaNode* head;
    IdeaNode* tail;
    int count;

public:
    IdeaCircularList();
    ~IdeaCircularList();

    // Core CLL Operations
    IdeaNode* insertAtEnd(const Idea& idea);
    IdeaNode* findById(const string& id) const;
    bool updateById(const string& id, const Idea& updatedIdea);
    bool deleteById(const string& id);
    void clear();

    // Circular Navigation Operations:
    // Last Node -> First Node (Next), First Node -> Last Node (Previous)
    IdeaNode* getNextIdea(const string& currentId) const;
    IdeaNode* getPrevIdea(const string& currentId) const;

    // Utility
    int getCount() const;
    IdeaNode* getHead() const;
    IdeaNode* getTail() const;
};

#endif
