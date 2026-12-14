#ifndef NOVEL_LIST_H
#define NOVEL_LIST_H

#include "../models/Novel.h"
#include <string>
using namespace std;

// Node for the Singly Linked List (SLL) of Novels.
// Each node holds a Novel record and a pointer to the next node.
struct NovelNode {
    Novel data;
    NovelNode* next;

    NovelNode(const Novel& n) {
        data = n;
        next = nullptr;
    }
};

// Manually implemented Singly Linked List for Novel Management.
class NovelList {
private:
    NovelNode* head;
    NovelNode* tail;
    int count;

public:
    NovelList();
    ~NovelList();

    // Core SLL Operations
    NovelNode* insertAtEnd(const Novel& n);
    NovelNode* findById(const string& id) const;
    bool updateById(const string& id, const Novel& updatedInfo);
    bool deleteById(const string& id);
    void clear();

    // Query & Statistics helpers
    int getCount() const;
    int getTotalChapterCount() const;
    int getCountByStatus(const string& status) const;
    NovelNode* getHead() const;
    NovelNode* getTail() const;
};

#endif
