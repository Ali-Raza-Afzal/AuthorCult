#include <iostream>
#include <cassert>
#include "../backend/dsa/NovelList.h"
#include "../backend/dsa/ChapterList.h"
#include "../backend/dsa/IdeaCircularList.h"
#include "../backend/dsa/IdeaAssociationList.h"
#include "../backend/structures/Stack.h"

using namespace std;

void testSinglyLinkedList() {
    cout << "Testing Singly Linked List (NovelList)..." << endl;
    NovelList list;

    // Empty list checks
    assert(list.getCount() == 0);
    assert(list.findById("nov_1") == nullptr);
    assert(list.deleteById("nov_1") == false);

    // Insert 3 novels
    Novel n1; n1.id = "nov_1"; n1.name = "Pachpan Baras"; n1.writingStatus = "Currently Writing";
    Novel n2; n2.id = "nov_2"; n2.name = "The Glass Inkwell"; n2.writingStatus = "Planning";
    Novel n3; n3.id = "nov_3"; n3.name = "Winter in Lahore"; n3.writingStatus = "Completed";

    list.insertAtEnd(n1);
    list.insertAtEnd(n2);
    list.insertAtEnd(n3);
    assert(list.getCount() == 3);
    assert(list.getCountByStatus("Currently Writing") == 1);

    // Search & Update
    NovelNode* found = list.findById("nov_2");
    assert(found != nullptr && found->data.name == "The Glass Inkwell");
    Novel updated = found->data;
    updated.name = "The Brass Inkwell";
    assert(list.updateById("nov_2", updated) == true);
    assert(list.findById("nov_2")->data.name == "The Brass Inkwell");

    // Delete middle
    assert(list.deleteById("nov_2") == true);
    assert(list.getCount() == 2);
    assert(list.findById("nov_2") == nullptr);

    // Delete head
    assert(list.deleteById("nov_1") == true);
    assert(list.getCount() == 1);
    assert(list.getHead()->data.id == "nov_3");

    // Delete last remaining node
    assert(list.deleteById("nov_3") == true);
    assert(list.getCount() == 0);
    assert(list.getHead() == nullptr && list.getTail() == nullptr);

    cout << "  [PASS] NovelList (SLL) passed all tests." << endl;
}

void testDoublyLinkedList() {
    cout << "Testing Doubly Linked List (ChapterList)..." << endl;
    ChapterList chapters;

    // Empty list checks
    assert(chapters.getCount() == 0);
    assert(chapters.getPreviousChapter("ch_1") == nullptr);
    assert(chapters.getNextChapter("ch_1") == nullptr);
    assert(chapters.deleteById("ch_1") == false);

    // Insert 3 chapters sequentially
    Chapter c1; c1.id = "ch_1"; c1.title = "Prologue"; c1.wordCount = 500;
    Chapter c2; c2.id = "ch_2"; c2.title = "The Letter"; c2.wordCount = 1200;
    Chapter c3; c3.id = "ch_3"; c3.title = "Departure"; c3.wordCount = 800;

    chapters.insertAtEnd(c1);
    chapters.insertAtEnd(c2);
    chapters.insertAtEnd(c3);
    assert(chapters.getCount() == 3);
    assert(chapters.getTotalWordCount() == 2500);

    // Check numbering & prev/next pointers (NO circular wrap!)
    assert(chapters.findById("ch_1")->data.chapterNumber == 1);
    assert(chapters.findById("ch_2")->data.chapterNumber == 2);
    assert(chapters.findById("ch_3")->data.chapterNumber == 3);
    assert(chapters.getPreviousChapter("ch_1") == nullptr);
    assert(chapters.getNextChapter("ch_1")->data.id == "ch_2");
    assert(chapters.getPreviousChapter("ch_2")->data.id == "ch_1");
    assert(chapters.getNextChapter("ch_2")->data.id == "ch_3");
    assert(chapters.getNextChapter("ch_3") == nullptr);

    // Forward & Backward traversal verification
    ChapterNode* tail = chapters.getTail();
    assert(tail != nullptr && tail->data.id == "ch_3");
    assert(tail->prev->data.id == "ch_2");
    assert(tail->prev->prev->data.id == "ch_1");

    // Delete middle chapter -> verify automatic renumbering
    assert(chapters.deleteById("ch_2") == true);
    assert(chapters.getCount() == 2);
    assert(chapters.findById("ch_3")->data.chapterNumber == 2);
    assert(chapters.getNextChapter("ch_1")->data.id == "ch_3");
    assert(chapters.getPreviousChapter("ch_3")->data.id == "ch_1");

    // Delete head & tail
    assert(chapters.deleteById("ch_1") == true);
    assert(chapters.findById("ch_3")->data.chapterNumber == 1);
    assert(chapters.deleteById("ch_3") == true);
    assert(chapters.getCount() == 0);

    cout << "  [PASS] ChapterList (DLL) passed all tests." << endl;
}

void testCircularLinkedList() {
    cout << "Testing Circular Linked List (IdeaCircularList)..." << endl;
    IdeaCircularList ideas;

    // Empty list
    assert(ideas.getCount() == 0);
    assert(ideas.getNextIdea("idea_1") == nullptr);
    assert(ideas.getPrevIdea("idea_1") == nullptr);

    // Single-node circular check
    Idea i1; i1.id = "idea_1"; i1.title = "Midnight Train"; i1.category = "Scene";
    ideas.insertAtEnd(i1);
    assert(ideas.getCount() == 1);
    assert(ideas.getNextIdea("idea_1")->data.id == "idea_1");
    assert(ideas.getPrevIdea("idea_1")->data.id == "idea_1");

    // Add 2 more ideas
    Idea i2; i2.id = "idea_2"; i2.title = "Forged Will"; i2.category = "Plot Twist";
    Idea i3; i3.id = "idea_3"; i3.title = "Old Clocktower"; i3.category = "Worldbuilding";
    ideas.insertAtEnd(i2);
    ideas.insertAtEnd(i3);
    assert(ideas.getCount() == 3);

    // Verify circular wrap: Last -> First and First -> Last
    assert(ideas.getTail()->next == ideas.getHead());
    assert(ideas.getNextIdea("idea_3")->data.id == "idea_1"); // Last -> First
    assert(ideas.getPrevIdea("idea_1")->data.id == "idea_3"); // First -> Last
    assert(ideas.getNextIdea("idea_1")->data.id == "idea_2");
    assert(ideas.getPrevIdea("idea_2")->data.id == "idea_1");

    // Delete head -> tail->next must point to new head (idea_2)
    assert(ideas.deleteById("idea_1") == true);
    assert(ideas.getCount() == 2);
    assert(ideas.getHead()->data.id == "idea_2");
    assert(ideas.getTail()->next == ideas.getHead());
    assert(ideas.getNextIdea("idea_3")->data.id == "idea_2");
    assert(ideas.getPrevIdea("idea_2")->data.id == "idea_3");

    // Delete remaining
    assert(ideas.deleteById("idea_3") == true);
    assert(ideas.getCount() == 1);
    assert(ideas.getNextIdea("idea_2")->data.id == "idea_2");
    assert(ideas.deleteById("idea_2") == true);
    assert(ideas.getCount() == 0);

    cout << "  [PASS] IdeaCircularList (CLL) passed all tests." << endl;
}

void testAssociationsAndStack() {
    cout << "Testing IdeaAssociationList & Custom Stack..." << endl;
    IdeaAssociationList assoc;
    assert(assoc.addAssociation("idea_1", "nov_1") == true);
    assert(assoc.addAssociation("idea_1", "nov_1") == false); // No duplicates
    assert(assoc.addAssociation("idea_1", "nov_2") == true);
    assert(assoc.getCount() == 2);
    assoc.removeAllForNovel("nov_1");
    assert(assoc.getCount() == 1);
    assert(assoc.exists("idea_1", "nov_2") == true);

    Stack undoStack(3);
    undoStack.push("v1");
    undoStack.push("v2");
    undoStack.push("v3");
    undoStack.push("v4"); // trims v1
    assert(undoStack.size() == 3);
    string out;
    assert(undoStack.pop(out) && out == "v4");
    assert(undoStack.pop(out) && out == "v3");
    assert(undoStack.pop(out) && out == "v2");
    assert(undoStack.isEmpty());

    cout << "  [PASS] IdeaAssociationList & Stack passed all tests." << endl;
}

int main() {
    testSinglyLinkedList();
    testDoublyLinkedList();
    testCircularLinkedList();
    testAssociationsAndStack();
    cout << "ALL C++ DATA STRUCTURE TESTS PASSED!" << endl;
    return 0;
}
