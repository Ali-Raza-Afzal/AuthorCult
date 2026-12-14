#ifndef IDEA_ASSOCIATION_LIST_H
#define IDEA_ASSOCIATION_LIST_H

#include <string>
using namespace std;

// Stores a many-to-many link between an Idea ID and a Novel ID.
// This keeps Idea records independent (without adding novelId/novelIds to Idea).
struct AssociationNode {
    string ideaId;
    string novelId;
    AssociationNode* next;

    AssociationNode(const string& iId, const string& nId) {
        ideaId = iId;
        novelId = nId;
        next = nullptr;
    }
};

// Manually implemented Singly Linked List for Idea-Novel associations.
class IdeaAssociationList {
private:
    AssociationNode* head;
    AssociationNode* tail;
    int count;

public:
    IdeaAssociationList();
    ~IdeaAssociationList();

    bool exists(const string& ideaId, const string& novelId) const;
    bool addAssociation(const string& ideaId, const string& novelId);
    bool removeAssociation(const string& ideaId, const string& novelId);
    void removeAllForIdea(const string& ideaId);
    void removeAllForNovel(const string& novelId);
    void clear();

    int getCount() const;
    AssociationNode* getHead() const;
};

#endif
