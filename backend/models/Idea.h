#ifndef IDEA_H
#define IDEA_H

#include <string>
using namespace std;

// Idea data stored inside each node of the Circular Linked List (IdeaCircularList).
// Note: Contains ONLY the 5 required user-facing fields + internal unique ID.
// Novel associations are stored separately in IdeaAssociationList.
struct Idea {
    string id;           // Internal unique identifier
    string title;        // 1. Idea Title
    string description;  // 2. Description
    string category;     // 3. Category (Plot Twist, Character, Dialogue, Scene, Worldbuilding, General Idea, or custom)
    string tags;         // 4. Tags (comma-separated)
    string dateCreated;  // 5. Date Created (auto-assigned)

    Idea() {
        id = "";
        title = "";
        description = "";
        category = "General Idea";
        tags = "";
        dateCreated = "";
    }
};

#endif
