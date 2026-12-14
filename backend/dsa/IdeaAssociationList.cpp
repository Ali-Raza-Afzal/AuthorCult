#include "IdeaAssociationList.h"

IdeaAssociationList::IdeaAssociationList() {
    head = nullptr;
    tail = nullptr;
    count = 0;
}

IdeaAssociationList::~IdeaAssociationList() {
    clear();
}

void IdeaAssociationList::clear() {
    AssociationNode* current = head;
    while (current != nullptr) {
        AssociationNode* nextNode = current->next;
        delete current;
        current = nextNode;
    }
    head = nullptr;
    tail = nullptr;
    count = 0;
}

bool IdeaAssociationList::exists(const string& ideaId, const string& novelId) const {
    AssociationNode* current = head;
    while (current != nullptr) {
        if (current->ideaId == ideaId && current->novelId == novelId) {
            return true;
        }
        current = current->next;
    }
    return false;
}

bool IdeaAssociationList::addAssociation(const string& ideaId, const string& novelId) {
    if (ideaId.empty() || novelId.empty()) {
        return false;
    }
    if (exists(ideaId, novelId)) {
        return false; // Already associated
    }

    AssociationNode* newNode = new AssociationNode(ideaId, novelId);
    if (head == nullptr) {
        head = newNode;
        tail = newNode;
    } else {
        tail->next = newNode;
        tail = newNode;
    }
    count = count + 1;
    return true;
}

bool IdeaAssociationList::removeAssociation(const string& ideaId, const string& novelId) {
    AssociationNode* current = head;
    AssociationNode* previous = nullptr;

    while (current != nullptr) {
        if (current->ideaId == ideaId && current->novelId == novelId) {
            if (head == tail && current == head) {
                head = nullptr;
                tail = nullptr;
            } else if (current == head) {
                head = head->next;
            } else if (current == tail) {
                previous->next = nullptr;
                tail = previous;
            } else {
                previous->next = current->next;
            }
            delete current;
            count = count - 1;
            return true;
        }
        previous = current;
        current = current->next;
    }
    return false;
}

void IdeaAssociationList::removeAllForIdea(const string& ideaId) {
    AssociationNode* current = head;
    AssociationNode* previous = nullptr;

    while (current != nullptr) {
        if (current->ideaId == ideaId) {
            AssociationNode* toDelete = current;
            if (current == head) {
                head = head->next;
                current = head;
                if (head == nullptr) {
                    tail = nullptr;
                }
            } else {
                previous->next = current->next;
                if (current == tail) {
                    tail = previous;
                }
                current = previous->next;
            }
            delete toDelete;
            count = count - 1;
        } else {
            previous = current;
            current = current->next;
        }
    }
}

void IdeaAssociationList::removeAllForNovel(const string& novelId) {
    AssociationNode* current = head;
    AssociationNode* previous = nullptr;

    while (current != nullptr) {
        if (current->novelId == novelId) {
            AssociationNode* toDelete = current;
            if (current == head) {
                head = head->next;
                current = head;
                if (head == nullptr) {
                    tail = nullptr;
                }
            } else {
                previous->next = current->next;
                if (current == tail) {
                    tail = previous;
                }
                current = previous->next;
            }
            delete toDelete;
            count = count - 1;
        } else {
            previous = current;
            current = current->next;
        }
    }
}

int IdeaAssociationList::getCount() const {
    return count;
}

AssociationNode* IdeaAssociationList::getHead() const {
    return head;
}
