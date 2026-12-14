#ifndef CHAPTER_LIST_H
#define CHAPTER_LIST_H

#include "../models/Chapter.h"
#include <string>
using namespace std;

// Node for the Doubly Linked List (DLL) of Chapters.
// Each node stores Chapter data plus 'prev' and 'next' pointers.
struct ChapterNode {
    Chapter data;
    ChapterNode* prev;
    ChapterNode* next;

    ChapterNode(const Chapter& ch) {
        data = ch;
        prev = nullptr;
        next = nullptr;
    }
};

// Manually implemented Doubly Linked List for Chapter Management.
// Strict ordering rule: Chapters are always appended at the end.
// No drag-and-drop or manual reordering is supported.
class ChapterList {
private:
    ChapterNode* head;
    ChapterNode* tail;
    int count;

    // Helper: updates chapterNumber (1, 2, 3...) to match DLL position
    void renumberChapters();

public:
    ChapterList();
    ~ChapterList();

    // Core DLL Operations
    ChapterNode* insertAtEnd(const Chapter& ch);
    ChapterNode* findById(const string& id) const;
    bool updateById(const string& id, const Chapter& updatedData);
    bool deleteById(const string& id);
    void clear();

    // Navigation using actual prev and next pointers (NOT circular)
    ChapterNode* getPreviousChapter(const string& id) const;
    ChapterNode* getNextChapter(const string& id) const;

    // Utility & Traversal helpers
    int getCount() const;
    ChapterNode* getHead() const;
    ChapterNode* getTail() const;
    int getTotalWordCount() const;
    int countByPdfUrl(const string& pdfUrl) const;
};

#endif
