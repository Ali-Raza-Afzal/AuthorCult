#ifndef NOVEL_H
#define NOVEL_H

#include <string>
#include "../dsa/ChapterList.h"
using namespace std;

// Novel data stored inside each node of the Singly Linked List (NovelList)
struct Novel {
    string id;
    string name;
    string coverImage;      // File path in uploads/ or base64 data URL
    string genre;
    string description;
    string startDate;
    string completionDate;
    string writingStatus;   // "Planning", "Currently Writing", "Completed", "On Hold"
    string roughIdeas;
    string lastModified;    // Used for "Recently Edited Novels" on Dashboard
    ChapterList* chapters;  // Each novel owns its own Doubly Linked List of chapters

    Novel() {
        id = "";
        name = "";
        coverImage = "";
        genre = "";
        description = "";
        startDate = "";
        completionDate = "";
        writingStatus = "Planning";
        roughIdeas = "";
        lastModified = "";
        chapters = new ChapterList();
    }

    int getChapterCount() const {
        if (chapters == nullptr) {
            return 0;
        }
        return chapters->getCount();
    }
};

#endif
