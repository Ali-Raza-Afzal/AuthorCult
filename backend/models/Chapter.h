#ifndef CHAPTER_H
#define CHAPTER_H

#include <string>
using namespace std;

// Stores page layout and typography settings for a chapter's manuscript workspace
struct PageSettings {
    string pageSize;        // "A5", "A4", "Letter", "Legal", "Custom"
    double customWidthMm;
    double customHeightMm;
    double marginTopMm;
    double marginBottomMm;
    double marginLeftMm;
    double marginRightMm;
    string headerText;
    string footerText;
    bool showPageNumbers;
    string headerPosition;  // "left", "center", "right"
    string footerPosition;  // "left", "center", "right"
    string fontFamily;
    int fontSizePx;
    string fontColor;
    string textAlign;       // "left", "center", "right", "justify"

    PageSettings() {
        pageSize = "A4";
        customWidthMm = 210.0;
        customHeightMm = 297.0;
        marginTopMm = 25.0;
        marginBottomMm = 25.0;
        marginLeftMm = 25.0;
        marginRightMm = 25.0;
        headerText = "";
        footerText = "";
        showPageNumbers = true;
        headerPosition = "center";
        footerPosition = "center";
        fontFamily = "Georgia, serif";
        fontSizePx = 16;
        fontColor = "#2C1E16";
        textAlign = "left";
    }
};

// Chapter data stored inside each node of the Doubly Linked List (ChapterList)
struct Chapter {
    string id;
    int chapterNumber;      // Position in the DLL (1-based)
    string title;
    string description;
    string content;         // Rich HTML manuscript content (optional when PDF is attached)
    int wordCount;          // Auto-calculated from plain text
    string lastEditedDate;  // Auto-updated timestamp
    PageSettings pageSettings;

    // Original PDF Attachment Metadata (stored separately from editable manuscript content)
    string pdfUrl;          // Local URL path, e.g. "/uploads/chapters/nov_1_ch_3_....pdf"
    string pdfFileName;     // Original uploaded filename, e.g. "Pachpan_Baras.pdf"
    long long pdfFileSize;  // File size in bytes (0 if no PDF attached)
    string pdfUploadedAt;   // ISO timestamp of attachment upload

    Chapter() {
        id = "";
        chapterNumber = 0;
        title = "";
        description = "";
        content = "";
        wordCount = 0;
        lastEditedDate = "";
        pdfUrl = "";
        pdfFileName = "";
        pdfFileSize = 0;
        pdfUploadedAt = "";
    }

    bool hasPdfAttachment() const {
        return !pdfUrl.empty();
    }
};

#endif
