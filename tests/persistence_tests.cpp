#include <iostream>
#include <cassert>
#include <cstdio>
#include "../backend/server.h"

using namespace std;

int main() {
    cout << "Testing AuthorCult Persistence & Backup/Restore..." << endl;

    // Clean any previous test data file
    remove("backend/data/authorcult_data.json");

    {
        AuthorCultServer s1(".");
        assert(s1.loadData() == true);
        assert(s1.getNovels().getCount() == 0);

        Novel n1;
        n1.id = "nov_1";
        n1.name = "Pachpan Baras";
        n1.genre = "Literary Fiction";
        n1.writingStatus = "Currently Writing";
        n1.lastModified = "2026-12-03T10:00:00";

        NovelNode* addedNovel = s1.getNovels().insertAtEnd(n1);

        Chapter c1;
        c1.id = "ch_1";
        c1.title = "The Old Courtyard";
        c1.content = "<p><strong>Rain</strong> fell softly across the courtyard.</p>";
        c1.wordCount = 6;
        c1.pageSettings.pageSize = "A5";
        c1.pageSettings.headerText = "Pachpan Baras";
        addedNovel->data.chapters->insertAtEnd(c1);

        Idea i1;
        i1.id = "idea_1";
        i1.title = "Brass Key Motif";
        i1.category = "Worldbuilding";
        i1.tags = "motif,mystery";
        i1.dateCreated = "2026-12-03T10:05:00";
        s1.getIdeas().insertAtEnd(i1);

        s1.getAssociations().addAssociation("idea_1", "nov_1");

        assert(s1.saveData() == true);
        string backupName = s1.createBackupFile("test_backup");
        assert(!backupName.empty());
        cout << "  Created backup: " << backupName << endl;
    }

    // Reload into a brand-new server instance to simulate restart
    {
        AuthorCultServer s2(".");
        assert(s2.loadData() == true);
        assert(s2.getNovels().getCount() == 1);
        NovelNode* reloadedNovel = s2.getNovels().findById("nov_1");
        assert(reloadedNovel != nullptr);
        assert(reloadedNovel->data.name == "Pachpan Baras");
        assert(reloadedNovel->data.getChapterCount() == 1);
        ChapterNode* reloadedCh = reloadedNovel->data.chapters->findById("ch_1");
        assert(reloadedCh != nullptr);
        assert(reloadedCh->data.title == "The Old Courtyard");
        assert(reloadedCh->data.wordCount == 6);
        assert(reloadedCh->data.pageSettings.pageSize == "A5");
        assert(reloadedCh->data.pageSettings.headerText == "Pachpan Baras");

        assert(s2.getIdeas().getCount() == 1);
        assert(s2.getIdeas().getHead()->next == s2.getIdeas().getHead());
        assert(s2.getAssociations().exists("idea_1", "nov_1") == true);
    }

    // Clean up test data so real library starts empty
    remove("backend/data/authorcult_data.json");

    cout << "  [PASS] Persistence & linked list reconstruction passed!" << endl;
    return 0;
}
