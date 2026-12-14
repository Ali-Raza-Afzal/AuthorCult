#include "server.h"
#include <fstream>
#include <sstream>
#include <ctime>
#include <cctype>
#include <cstdio>
#include <cerrno>

#ifdef _WIN32
    #include <windows.h>
    #include <direct.h>
#else
    #include <dirent.h>
    #include <sys/stat.h>
#endif

AuthorCultServer::AuthorCultServer(const string& rootPath) {
    baseDir = rootPath;
    if (!baseDir.empty() && (baseDir[baseDir.size() - 1] == '/' || baseDir[baseDir.size() - 1] == '\\')) {
        baseDir = baseDir.substr(0, baseDir.size() - 1);
    }
    dataFilePath = baseDir + "/backend/data/authorcult_data.json";
    backupsDir   = baseDir + "/backups";
    uploadsDir   = baseDir + "/uploads";
    frontendDir  = baseDir + "/frontend";

    nextNovelSeq = 1;
    nextChapterSeq = 1;
    nextIdeaSeq = 1;
    nextUploadSeq = 1;

    ensureAppDirs();
}

AuthorCultServer::~AuthorCultServer() {
    // Lists clean themselves up via their destructors
}

string AuthorCultServer::getCurrentIsoTime() const {
    time_t now = time(nullptr);
    struct tm* tmInfo = localtime(&now);
    char buf[32];
    strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%S", tmInfo);
    return string(buf);
}

string AuthorCultServer::getTimestampForFilename() const {
    time_t now = time(nullptr);
    struct tm* tmInfo = localtime(&now);
    char buf[32];
    strftime(buf, sizeof(buf), "%Y%m%d_%H%M%S", tmInfo);
    return string(buf);
}

string AuthorCultServer::stripHtmlTags(const string& html) const {
    string out;
    bool inTag = false;
    bool inEntity = false;
    string entity;

    for (size_t i = 0; i < html.size(); i++) {
        char c = html[i];
        if (c == '<') {
            inTag = true;
            // Add space for block boundaries so words don't merge
            out += ' ';
        } else if (c == '>') {
            inTag = false;
        } else if (!inTag) {
            if (c == '&') {
                inEntity = true;
                entity = "&";
            } else if (inEntity) {
                entity += c;
                if (c == ';') {
                    inEntity = false;
                    if (entity == "&nbsp;") out += ' ';
                    else if (entity == "&amp;") out += '&';
                    else if (entity == "&lt;") out += '<';
                    else if (entity == "&gt;") out += '>';
                    else if (entity == "&quot;") out += '\"';
                    else out += ' ';
                } else if (entity.size() > 10) {
                    inEntity = false;
                    out += entity;
                }
            } else {
                out += c;
            }
        }
    }
    return out;
}

int AuthorCultServer::calculateWordCount(const string& htmlContent) const {
    string plain = stripHtmlTags(htmlContent);
    int words = 0;
    bool inWord = false;
    for (size_t i = 0; i < plain.size(); i++) {
        unsigned char c = (unsigned char)plain[i];
        if (isspace(c)) {
            inWord = false;
        } else {
            if (!inWord) {
                words = words + 1;
                inWord = true;
            }
        }
    }
    return words;
}

string AuthorCultServer::toLowerStr(const string& s) const {
    string out = s;
    for (size_t i = 0; i < out.size(); i++) {
        out[i] = (char)tolower((unsigned char)out[i]);
    }
    return out;
}

bool AuthorCultServer::containsIgnoreCase(const string& haystack, const string& needle) const {
    if (needle.empty()) return false;
    string h = toLowerStr(haystack);
    string n = toLowerStr(needle);
    return h.find(n) != string::npos;
}

string AuthorCultServer::urlDecode(const string& s) const {
    string out;
    for (size_t i = 0; i < s.size(); i++) {
        if (s[i] == '+') {
            out += ' ';
        } else if (s[i] == '%' && i + 2 < s.size()) {
            int val = 0;
            istringstream iss(s.substr(i + 1, 2));
            if (iss >> hex >> val) {
                out += (char)val;
                i += 2;
            } else {
                out += s[i];
            }
        } else {
            out += s[i];
        }
    }
    return out;
}

string AuthorCultServer::getQueryParam(const string& query, const string& key) const {
    size_t pos = 0;
    while (pos < query.size()) {
        size_t amp = query.find('&', pos);
        string pair = (amp == string::npos) ? query.substr(pos) : query.substr(pos, amp - pos);
        size_t eq = pair.find('=');
        if (eq != string::npos) {
            string k = urlDecode(pair.substr(0, eq));
            if (k == key) {
                return urlDecode(pair.substr(eq + 1));
            }
        }
        if (amp == string::npos) break;
        pos = amp + 1;
    }
    return "";
}

bool AuthorCultServer::isSafeRelativePath(const string& path) const {
    if (path.find("..") != string::npos) return false;
    if (path.find('\\') != string::npos) return false;
    if (path.find('\0') != string::npos) return false;
    return true;
}

string AuthorCultServer::getMimeType(const string& filePath) const {
    string lower = toLowerStr(filePath);
    if (lower.size() >= 5 && lower.substr(lower.size() - 5) == ".html") return "text/html; charset=utf-8";
    if (lower.size() >= 4 && lower.substr(lower.size() - 4) == ".css") return "text/css; charset=utf-8";
    if (lower.size() >= 3 && lower.substr(lower.size() - 3) == ".js") return "application/javascript; charset=utf-8";
    if (lower.size() >= 5 && lower.substr(lower.size() - 5) == ".json") return "application/json; charset=utf-8";
    if (lower.size() >= 4 && lower.substr(lower.size() - 4) == ".pdf") return "application/pdf";
    if (lower.size() >= 4 && lower.substr(lower.size() - 4) == ".png") return "image/png";
    if (lower.size() >= 4 && (lower.substr(lower.size() - 4) == ".jpg" || (lower.size() >= 5 && lower.substr(lower.size() - 5) == ".jpeg"))) return "image/jpeg";
    if (lower.size() >= 4 && lower.substr(lower.size() - 4) == ".svg") return "image/svg+xml";
    if (lower.size() >= 5 && lower.substr(lower.size() - 5) == ".webp") return "image/webp";
    return "application/octet-stream";
}

bool AuthorCultServer::readFileToString(const string& path, string& outContent) const {
    ifstream ifs(path.c_str(), ios::binary);
    if (!ifs.is_open()) return false;
    ostringstream oss;
    oss << ifs.rdbuf();
    outContent = oss.str();
    ifs.close();
    return true;
}

bool AuthorCultServer::writeStringToFile(const string& path, const string& content) const {
    ofstream ofs(path.c_str(), ios::binary | ios::trunc);
    if (!ofs.is_open()) return false;
    ofs.write(content.c_str(), (streamsize)content.size());
    bool ok = !ofs.fail();
    ofs.close();
    return ok;
}

bool AuthorCultServer::fileExists(const string& path) const {
    ifstream ifs(path.c_str(), ios::binary);
    return ifs.is_open();
}

bool AuthorCultServer::ensureDir(const string& path) const {
    if (path.empty()) return false;
#ifdef _WIN32
    if (_mkdir(path.c_str()) == 0) return true;
    return errno == EEXIST;
#else
    if (mkdir(path.c_str(), 0755) == 0) return true;
    return errno == EEXIST;
#endif
}

void AuthorCultServer::ensureAppDirs() const {
    ensureDir(baseDir + "/backend");
    ensureDir(baseDir + "/backend/data");
    ensureDir(backupsDir);
    ensureDir(uploadsDir);
    ensureDir(uploadsDir + "/covers");
    ensureDir(uploadsDir + "/chapters");
}

string AuthorCultServer::sanitizeFilename(const string& rawName, size_t maxLen) const {
    string name = rawName;
    size_t lastSlash = name.find_last_of("/\\");
    if (lastSlash != string::npos) {
        name = name.substr(lastSlash + 1);
    }

    string cleaned;
    for (size_t i = 0; i < name.size(); i++) {
        unsigned char c = (unsigned char)name[i];
        if (isalnum(c) || c == '.' || c == '_' || c == '-') {
            cleaned += (char)c;
        } else if (c == ' ') {
            cleaned += '_';
        }
    }

    // Prevent ".." traversal sequences
    size_t dd;
    while ((dd = cleaned.find("..")) != string::npos) {
        cleaned.replace(dd, 2, "_");
    }

    // Strip leading dots
    while (!cleaned.empty() && cleaned[0] == '.') {
        cleaned = cleaned.substr(1);
    }

    if (cleaned.empty()) {
        cleaned = "document.pdf";
    }

    if (cleaned.size() > maxLen) {
        string lower = toLowerStr(cleaned);
        if (lower.size() >= 4 && lower.substr(lower.size() - 4) == ".pdf" && maxLen > 8) {
            cleaned = cleaned.substr(0, maxLen - 4) + ".pdf";
        } else {
            cleaned = cleaned.substr(0, maxLen);
        }
    }
    return cleaned;
}

bool AuthorCultServer::isValidPdfBytes(const string& data, string& errMsg) const {
    if (data.empty()) {
        errMsg = "Uploaded PDF file is empty.";
        return false;
    }
    if (data.size() < 32) {
        errMsg = "Uploaded file is too small to be a valid PDF document.";
        return false;
    }

    // PDF signature "%PDF-" must appear within the first 1024 bytes
    size_t headerLimit = data.size() < 1024 ? data.size() : 1024;
    size_t sigPos = data.substr(0, headerLimit).find("%PDF-");
    if (sigPos == string::npos || sigPos + 5 >= data.size() || !isdigit((unsigned char)data[sigPos + 5])) {
        errMsg = "Invalid PDF file: missing %PDF- header signature.";
        return false;
    }

    // Verify basic PDF object and EOF structure so truncated/corrupted files are rejected
    size_t tailStart = (data.size() > 4096) ? (data.size() - 4096) : 0;
    string tail = data.substr(tailStart);
    if (tail.find("%%EOF") == string::npos) {
        errMsg = "Corrupted or incomplete PDF: missing %%EOF end-of-file marker.";
        return false;
    }

    if (data.find("obj") == string::npos) {
        errMsg = "Corrupted or invalid PDF: missing PDF object definitions.";
        return false;
    }

    return true;
}

void AuthorCultServer::deletePdfFileIfUnused(const string& pdfUrl, const string& excludeNovelId, const string& excludeChapterId) const {
    if (pdfUrl.empty()) return;
    if (pdfUrl.compare(0, 18, "/uploads/chapters/") != 0) return;
    if (!isSafeRelativePath(pdfUrl)) return;

    int refs = 0;
    NovelNode* nCurr = novels.getHead();
    while (nCurr != nullptr) {
        if (nCurr->data.chapters != nullptr) {
            ChapterNode* cCurr = nCurr->data.chapters->getHead();
            while (cCurr != nullptr) {
                bool isExcluded = (!excludeNovelId.empty() && nCurr->data.id == excludeNovelId &&
                                   (excludeChapterId.empty() || cCurr->data.id == excludeChapterId));
                if (!isExcluded && cCurr->data.pdfUrl == pdfUrl) {
                    refs++;
                }
                cCurr = cCurr->next;
            }
        }
        nCurr = nCurr->next;
    }

    if (refs == 0) {
        string fullPath = baseDir + pdfUrl;
        remove(fullPath.c_str());
    }
}

SimpleJson::JsonValue* AuthorCultServer::pageSettingsToJson(const PageSettings& ps) const {
    using namespace SimpleJson;
    JsonValue* obj = new JsonValue(J_OBJECT);
    obj->setObjectField("pageSize", makeStr(ps.pageSize));
    obj->setObjectField("customWidthMm", makeNum(ps.customWidthMm));
    obj->setObjectField("customHeightMm", makeNum(ps.customHeightMm));
    obj->setObjectField("marginTopMm", makeNum(ps.marginTopMm));
    obj->setObjectField("marginBottomMm", makeNum(ps.marginBottomMm));
    obj->setObjectField("marginLeftMm", makeNum(ps.marginLeftMm));
    obj->setObjectField("marginRightMm", makeNum(ps.marginRightMm));
    obj->setObjectField("headerText", makeStr(ps.headerText));
    obj->setObjectField("footerText", makeStr(ps.footerText));
    obj->setObjectField("showPageNumbers", makeBool(ps.showPageNumbers));
    obj->setObjectField("headerPosition", makeStr(ps.headerPosition));
    obj->setObjectField("footerPosition", makeStr(ps.footerPosition));
    obj->setObjectField("fontFamily", makeStr(ps.fontFamily));
    obj->setObjectField("fontSizePx", makeNum(ps.fontSizePx));
    obj->setObjectField("fontColor", makeStr(ps.fontColor));
    obj->setObjectField("textAlign", makeStr(ps.textAlign));
    return obj;
}

void AuthorCultServer::jsonToPageSettings(const SimpleJson::JsonValue* obj, PageSettings& ps) const {
    if (obj == nullptr || obj->type != SimpleJson::J_OBJECT) return;
    if (obj->get("pageSize") != nullptr) ps.pageSize = obj->getString("pageSize", ps.pageSize);
    if (obj->get("customWidthMm") != nullptr) ps.customWidthMm = obj->getNumber("customWidthMm", ps.customWidthMm);
    if (obj->get("customHeightMm") != nullptr) ps.customHeightMm = obj->getNumber("customHeightMm", ps.customHeightMm);
    if (obj->get("marginTopMm") != nullptr) ps.marginTopMm = obj->getNumber("marginTopMm", ps.marginTopMm);
    if (obj->get("marginBottomMm") != nullptr) ps.marginBottomMm = obj->getNumber("marginBottomMm", ps.marginBottomMm);
    if (obj->get("marginLeftMm") != nullptr) ps.marginLeftMm = obj->getNumber("marginLeftMm", ps.marginLeftMm);
    if (obj->get("marginRightMm") != nullptr) ps.marginRightMm = obj->getNumber("marginRightMm", ps.marginRightMm);
    if (obj->get("headerText") != nullptr) ps.headerText = obj->getString("headerText", ps.headerText);
    if (obj->get("footerText") != nullptr) ps.footerText = obj->getString("footerText", ps.footerText);
    if (obj->get("showPageNumbers") != nullptr) ps.showPageNumbers = obj->getBool("showPageNumbers", ps.showPageNumbers);
    if (obj->get("headerPosition") != nullptr) ps.headerPosition = obj->getString("headerPosition", ps.headerPosition);
    if (obj->get("footerPosition") != nullptr) ps.footerPosition = obj->getString("footerPosition", ps.footerPosition);
    if (obj->get("fontFamily") != nullptr) ps.fontFamily = obj->getString("fontFamily", ps.fontFamily);
    if (obj->get("fontSizePx") != nullptr) ps.fontSizePx = obj->getInt("fontSizePx", ps.fontSizePx);
    if (obj->get("fontColor") != nullptr) ps.fontColor = obj->getString("fontColor", ps.fontColor);
    if (obj->get("textAlign") != nullptr) ps.textAlign = obj->getString("textAlign", ps.textAlign);
}

SimpleJson::JsonValue* AuthorCultServer::chapterToJson(const Chapter& ch, const string& prevId, const string& nextId) const {
    using namespace SimpleJson;
    JsonValue* obj = new JsonValue(J_OBJECT);
    obj->setObjectField("id", makeStr(ch.id));
    obj->setObjectField("chapterNumber", makeNum(ch.chapterNumber));
    obj->setObjectField("title", makeStr(ch.title));
    obj->setObjectField("description", makeStr(ch.description));
    obj->setObjectField("content", makeStr(ch.content));
    obj->setObjectField("wordCount", makeNum(ch.wordCount));
    obj->setObjectField("lastEditedDate", makeStr(ch.lastEditedDate));
    obj->setObjectField("pageSettings", pageSettingsToJson(ch.pageSettings));
    obj->setObjectField("prevChapterId", makeStr(prevId));
    obj->setObjectField("nextChapterId", makeStr(nextId));
    obj->setObjectField("pdfUrl", makeStr(ch.pdfUrl));
    obj->setObjectField("pdfFileName", makeStr(ch.pdfFileName));
    obj->setObjectField("pdfFileSize", makeNum((double)ch.pdfFileSize));
    obj->setObjectField("pdfUploadedAt", makeStr(ch.pdfUploadedAt));
    return obj;
}

SimpleJson::JsonValue* AuthorCultServer::novelToJson(const Novel& nov, bool includeDetails) const {
    using namespace SimpleJson;
    JsonValue* obj = new JsonValue(J_OBJECT);
    obj->setObjectField("id", makeStr(nov.id));
    obj->setObjectField("name", makeStr(nov.name));
    obj->setObjectField("coverImage", makeStr(nov.coverImage));
    obj->setObjectField("genre", makeStr(nov.genre));
    obj->setObjectField("description", makeStr(nov.description));
    obj->setObjectField("startDate", makeStr(nov.startDate));
    obj->setObjectField("completionDate", makeStr(nov.completionDate));
    obj->setObjectField("writingStatus", makeStr(nov.writingStatus));
    obj->setObjectField("chapterCount", makeNum(nov.getChapterCount()));
    obj->setObjectField("roughIdeas", makeStr(nov.roughIdeas));
    obj->setObjectField("lastModified", makeStr(nov.lastModified));
    obj->setObjectField("totalWordCount", makeNum(nov.chapters != nullptr ? nov.chapters->getTotalWordCount() : 0));

    if (includeDetails) {
        JsonValue* chArr = new JsonValue(J_ARRAY);
        if (nov.chapters != nullptr) {
            ChapterNode* curr = nov.chapters->getHead();
            while (curr != nullptr) {
                string pId = (curr->prev != nullptr) ? curr->prev->data.id : "";
                string nId = (curr->next != nullptr) ? curr->next->data.id : "";
                chArr->addArrayItem(chapterToJson(curr->data, pId, nId));
                curr = curr->next;
            }
        }
        obj->setObjectField("chapters", chArr);

        // Associated ideas from IdeaAssociationList + IdeaCircularList
        JsonValue* ideaArr = new JsonValue(J_ARRAY);
        AssociationNode* aCurr = associations.getHead();
        while (aCurr != nullptr) {
            if (aCurr->novelId == nov.id) {
                IdeaNode* iNode = ideas.findById(aCurr->ideaId);
                if (iNode != nullptr) {
                    ideaArr->addArrayItem(ideaToJson(iNode->data));
                }
            }
            aCurr = aCurr->next;
        }
        obj->setObjectField("associatedIdeas", ideaArr);
    }
    return obj;
}

SimpleJson::JsonValue* AuthorCultServer::ideaToJson(const Idea& idea) const {
    using namespace SimpleJson;
    JsonValue* obj = new JsonValue(J_OBJECT);
    obj->setObjectField("id", makeStr(idea.id));
    obj->setObjectField("title", makeStr(idea.title));
    obj->setObjectField("description", makeStr(idea.description));
    obj->setObjectField("category", makeStr(idea.category));
    obj->setObjectField("tags", makeStr(idea.tags));
    obj->setObjectField("dateCreated", makeStr(idea.dateCreated));
    return obj;
}

SimpleJson::JsonValue* AuthorCultServer::exportLibraryToJson() const {
    using namespace SimpleJson;
    JsonValue* root = new JsonValue(J_OBJECT);
    root->setObjectField("application", makeStr("AuthorCult"));
    root->setObjectField("version", makeStr("1.1"));
    root->setObjectField("exportedAt", makeStr(getCurrentIsoTime()));

    JsonValue* novelsArr = new JsonValue(J_ARRAY);
    NovelNode* nCurr = novels.getHead();
    while (nCurr != nullptr) {
        novelsArr->addArrayItem(novelToJson(nCurr->data, true));
        nCurr = nCurr->next;
    }
    root->setObjectField("novels", novelsArr);

    JsonValue* ideasArr = new JsonValue(J_ARRAY);
    if (ideas.getHead() != nullptr) {
        IdeaNode* iCurr = ideas.getHead();
        do {
            ideasArr->addArrayItem(ideaToJson(iCurr->data));
            iCurr = iCurr->next;
        } while (iCurr != ideas.getHead());
    }
    root->setObjectField("ideas", ideasArr);

    JsonValue* assocArr = new JsonValue(J_ARRAY);
    AssociationNode* aCurr = associations.getHead();
    while (aCurr != nullptr) {
        JsonValue* aObj = new JsonValue(J_OBJECT);
        aObj->setObjectField("ideaId", makeStr(aCurr->ideaId));
        aObj->setObjectField("novelId", makeStr(aCurr->novelId));
        assocArr->addArrayItem(aObj);
        aCurr = aCurr->next;
    }
    root->setObjectField("associations", assocArr);

    return root;
}

bool AuthorCultServer::importLibraryFromJson(const SimpleJson::JsonValue* root, string& errMsg) {
    using namespace SimpleJson;
    if (root == nullptr || root->type != J_OBJECT) {
        errMsg = "Invalid JSON: root must be an object.";
        return false;
    }

    JsonValue* novelsVal = root->get("novels");
    JsonValue* ideasVal = root->get("ideas");
    if (novelsVal == nullptr || novelsVal->type != J_ARRAY || ideasVal == nullptr || ideasVal->type != J_ARRAY) {
        errMsg = "Invalid AuthorCult data: missing 'novels' or 'ideas' array.";
        return false;
    }

    // Clear existing in-memory linked lists safely
    novels.clear();
    ideas.clear();
    associations.clear();

    int maxNov = 0;
    int maxCh = 0;
    int maxIdea = 0;

    // Reconstruct NovelList (SLL) and each novel's ChapterList (DLL)
    JsonArrayNode* nItem = novelsVal->arrHead;
    while (nItem != nullptr) {
        JsonValue* nObj = nItem->value;
        if (nObj != nullptr && nObj->type == J_OBJECT) {
            Novel nov;
            nov.id = nObj->getString("id", "");
            if (nov.id.empty()) {
                ostringstream oss; oss << "nov_" << (++maxNov);
                nov.id = oss.str();
            } else if (nov.id.compare(0, 4, "nov_") == 0) {
                int num = atoi(nov.id.substr(4).c_str());
                if (num > maxNov) maxNov = num;
            }
            nov.name = nObj->getString("name", "Untitled Novel");
            nov.coverImage = nObj->getString("coverImage", "");
            nov.genre = nObj->getString("genre", "");
            nov.description = nObj->getString("description", "");
            nov.startDate = nObj->getString("startDate", "");
            nov.completionDate = nObj->getString("completionDate", "");
            nov.writingStatus = nObj->getString("writingStatus", "Planning");
            nov.roughIdeas = nObj->getString("roughIdeas", "");
            nov.lastModified = nObj->getString("lastModified", getCurrentIsoTime());

            NovelNode* insertedNovel = novels.insertAtEnd(nov);

            JsonValue* chArr = nObj->get("chapters");
            if (chArr != nullptr && chArr->type == J_ARRAY) {
                JsonArrayNode* cItem = chArr->arrHead;
                while (cItem != nullptr) {
                    JsonValue* cObj = cItem->value;
                    if (cObj != nullptr && cObj->type == J_OBJECT) {
                        Chapter ch;
                        ch.id = cObj->getString("id", "");
                        if (ch.id.empty()) {
                            ostringstream oss; oss << "ch_" << (++maxCh);
                            ch.id = oss.str();
                        } else if (ch.id.compare(0, 3, "ch_") == 0) {
                            int num = atoi(ch.id.substr(3).c_str());
                            if (num > maxCh) maxCh = num;
                        }
                        ch.title = cObj->getString("title", "Untitled Chapter");
                        ch.description = cObj->getString("description", "");
                        ch.content = cObj->getString("content", "");
                        ch.wordCount = calculateWordCount(ch.content);
                        ch.lastEditedDate = cObj->getString("lastEditedDate", getCurrentIsoTime());
                        jsonToPageSettings(cObj->get("pageSettings"), ch.pageSettings);

                        ch.pdfUrl = cObj->getString("pdfUrl", "");
                        ch.pdfFileName = cObj->getString("pdfFileName", "");
                        ch.pdfFileSize = (long long)cObj->getNumber("pdfFileSize", 0);
                        ch.pdfUploadedAt = cObj->getString("pdfUploadedAt", "");

                        insertedNovel->data.chapters->insertAtEnd(ch);
                    }
                    cItem = cItem->next;
                }
            }
        }
        nItem = nItem->next;
    }

    // Reconstruct IdeaCircularList (CLL)
    JsonArrayNode* iItem = ideasVal->arrHead;
    while (iItem != nullptr) {
        JsonValue* iObj = iItem->value;
        if (iObj != nullptr && iObj->type == J_OBJECT) {
            Idea idea;
            idea.id = iObj->getString("id", "");
            if (idea.id.empty()) {
                ostringstream oss; oss << "idea_" << (++maxIdea);
                idea.id = oss.str();
            } else if (idea.id.compare(0, 5, "idea_") == 0) {
                int num = atoi(idea.id.substr(5).c_str());
                if (num > maxIdea) maxIdea = num;
            }
            idea.title = iObj->getString("title", "Untitled Idea");
            idea.description = iObj->getString("description", "");
            idea.category = iObj->getString("category", "General Idea");
            idea.tags = iObj->getString("tags", "");
            idea.dateCreated = iObj->getString("dateCreated", getCurrentIsoTime());

            ideas.insertAtEnd(idea);
        }
        iItem = iItem->next;
    }

    // Reconstruct IdeaAssociationList
    JsonValue* assocVal = root->get("associations");
    if (assocVal != nullptr && assocVal->type == J_ARRAY) {
        JsonArrayNode* aItem = assocVal->arrHead;
        while (aItem != nullptr) {
            JsonValue* aObj = aItem->value;
            if (aObj != nullptr && aObj->type == J_OBJECT) {
                string iId = aObj->getString("ideaId", "");
                string nId = aObj->getString("novelId", "");
                if (ideas.findById(iId) != nullptr && novels.findById(nId) != nullptr) {
                    associations.addAssociation(iId, nId);
                }
            }
            aItem = aItem->next;
        }
    }

    nextNovelSeq = maxNov + 1;
    nextChapterSeq = maxCh + 1;
    nextIdeaSeq = maxIdea + 1;
    return true;
}

bool AuthorCultServer::loadData() {
    ensureAppDirs();
    string content;
    if (!readFileToString(dataFilePath, content)) {
        // First run: no data file yet — start cleanly with empty lists
        return true;
    }
    SimpleJson::JsonValue* root = SimpleJson::parse(content);
    if (root == nullptr) {
        cerr << "Warning: Could not parse " << dataFilePath << endl;
        return false;
    }
    string err;
    bool ok = importLibraryFromJson(root, err);
    delete root;
    return ok;
}

bool AuthorCultServer::saveData() {
    ensureAppDirs();
    SimpleJson::JsonValue* root = exportLibraryToJson();
    string jsonText = SimpleJson::stringify(root);
    delete root;
    return writeStringToFile(dataFilePath, jsonText);
}

string AuthorCultServer::createBackupFile(const string& prefix) {
    ensureAppDirs();
    string stamp = getTimestampForFilename();
    string baseName = prefix + "_" + stamp;
    string filename = baseName + ".json";
    string fullPath = backupsDir + "/" + filename;

    SimpleJson::JsonValue* root = exportLibraryToJson();
    string jsonText = SimpleJson::stringify(root);
    delete root;
    if (!writeStringToFile(fullPath, jsonText)) {
        return "";
    }

    // Also copy all attached PDF files into a matching backup folder so local backups are complete
    string filesDir = backupsDir + "/" + baseName + "_uploads";
    string chaptersBackupDir = filesDir + "/chapters";
    bool createdFilesDir = false;

    NovelNode* nCurr = novels.getHead();
    while (nCurr != nullptr) {
        if (nCurr->data.chapters != nullptr) {
            ChapterNode* cCurr = nCurr->data.chapters->getHead();
            while (cCurr != nullptr) {
                const string& pdfUrl = cCurr->data.pdfUrl;
                if (!pdfUrl.empty() && pdfUrl.compare(0, 18, "/uploads/chapters/") == 0 && isSafeRelativePath(pdfUrl)) {
                    string srcPath = baseDir + pdfUrl;
                    string pdfBytes;
                    if (readFileToString(srcPath, pdfBytes)) {
                        if (!createdFilesDir) {
                            ensureDir(filesDir);
                            ensureDir(chaptersBackupDir);
                            createdFilesDir = true;
                        }
                        string storedFileName = pdfUrl.substr(18);
                        writeStringToFile(chaptersBackupDir + "/" + storedFileName, pdfBytes);
                    }
                }
                cCurr = cCurr->next;
            }
        }
        nCurr = nCurr->next;
    }

    return filename;
}

HttpResponse AuthorCultServer::jsonError(int status, const string& msg) const {
    HttpResponse res;
    res.statusCode = status;
    SimpleJson::JsonValue* obj = new SimpleJson::JsonValue(SimpleJson::J_OBJECT);
    obj->setObjectField("error", SimpleJson::makeStr(msg));
    res.body = SimpleJson::stringify(obj);
    delete obj;
    return res;
}

HttpResponse AuthorCultServer::jsonOk(SimpleJson::JsonValue* val, int status) const {
    HttpResponse res;
    res.statusCode = status;
    res.body = SimpleJson::stringify(val);
    delete val;
    return res;
}

HttpResponse AuthorCultServer::handleStatic(const HttpRequest& req) {
    HttpResponse res;
    string relPath = req.path;
    if (relPath == "/") relPath = "/index.html";

    if (!isSafeRelativePath(relPath)) {
        res.statusCode = 403;
        res.contentType = "text/plain";
        res.body = "Forbidden";
        return res;
    }

    string fullPath;
    if (relPath.compare(0, 9, "/uploads/") == 0) {
        fullPath = baseDir + relPath;
    } else {
        fullPath = frontendDir + relPath;
    }

    string fileData;
    if (!readFileToString(fullPath, fileData)) {
        res.statusCode = 404;
        res.contentType = "text/plain";
        res.body = "Not Found";
        return res;
    }

    res.statusCode = 200;
    res.contentType = getMimeType(fullPath);
    if (res.contentType == "application/pdf") {
        string fname = sanitizeFilename(fullPath, 120);
        res.extraHeader = "Content-Disposition: inline; filename=\"" + fname + "\"\r\n";
    }
    res.body = fileData;
    return res;
}

HttpResponse AuthorCultServer::handleApi(const HttpRequest& req) {
    using namespace SimpleJson;
    string path = req.path;
    string method = req.method;

    // 1. Health check
    if (path == "/api/health" && method == "GET") {
        JsonValue* obj = new JsonValue(J_OBJECT);
        obj->setObjectField("status", makeStr("ok"));
        obj->setObjectField("app", makeStr("AuthorCult"));
        return jsonOk(obj);
    }

    // 2. Graceful shutdown
    if (path == "/api/shutdown" && method == "POST") {
        saveData();
        httpServer.stop();
        JsonValue* obj = new JsonValue(J_OBJECT);
        obj->setObjectField("status", makeStr("shutting_down"));
        return jsonOk(obj);
    }

    // 3. Dashboard stats (computed directly from SLL, DLL, CLL)
    if (path == "/api/dashboard" && method == "GET") {
        JsonValue* obj = new JsonValue(J_OBJECT);
        obj->setObjectField("totalNovels", makeNum(novels.getCount()));
        obj->setObjectField("totalChapters", makeNum(novels.getTotalChapterCount()));
        obj->setObjectField("totalIdeas", makeNum(ideas.getCount()));
        obj->setObjectField("currentlyWriting", makeNum(novels.getCountByStatus("Currently Writing")));

        // Gather up to 5 most recently modified novels using simple pointer array
        int nCount = novels.getCount();
        JsonValue* recentArr = new JsonValue(J_ARRAY);
        if (nCount > 0) {
            NovelNode** arr = new NovelNode*[nCount];
            NovelNode* curr = novels.getHead();
            int idx = 0;
            while (curr != nullptr && idx < nCount) {
                arr[idx++] = curr;
                curr = curr->next;
            }
            // Simple selection sort by lastModified descending
            for (int i = 0; i < idx - 1; i++) {
                int maxIdx = i;
                for (int j = i + 1; j < idx; j++) {
                    if (arr[j]->data.lastModified > arr[maxIdx]->data.lastModified) {
                        maxIdx = j;
                    }
                }
                if (maxIdx != i) {
                    NovelNode* tmp = arr[i];
                    arr[i] = arr[maxIdx];
                    arr[maxIdx] = tmp;
                }
            }
            int limit = idx < 5 ? idx : 5;
            for (int i = 0; i < limit; i++) {
                recentArr->addArrayItem(novelToJson(arr[i]->data, false));
            }
            delete[] arr;
        }
        obj->setObjectField("recentlyEditedNovels", recentArr);
        return jsonOk(obj);
    }

    // 4. Novels collection: GET /api/novels, POST /api/novels
    if (path == "/api/novels") {
        if (method == "GET") {
            JsonValue* arr = new JsonValue(J_ARRAY);
            NovelNode* curr = novels.getHead();
            while (curr != nullptr) {
                arr->addArrayItem(novelToJson(curr->data, false));
                curr = curr->next;
            }
            return jsonOk(arr);
        }
        if (method == "POST") {
            JsonValue* body = parse(req.body);
            if (body == nullptr || body->type != J_OBJECT) {
                delete body;
                return jsonError(400, "Invalid JSON body.");
            }
            string name = body->getString("name", "");
            if (name.empty()) {
                delete body;
                return jsonError(400, "Novel name is required.");
            }
            Novel nov;
            ostringstream idOss;
            idOss << "nov_" << (nextNovelSeq++);
            nov.id = idOss.str();
            nov.name = name;
            nov.coverImage = body->getString("coverImage", "");
            nov.genre = body->getString("genre", "");
            nov.description = body->getString("description", "");
            nov.startDate = body->getString("startDate", "");
            nov.completionDate = body->getString("completionDate", "");
            nov.writingStatus = body->getString("writingStatus", "Planning");
            nov.roughIdeas = body->getString("roughIdeas", "");
            nov.lastModified = getCurrentIsoTime();
            delete body;

            NovelNode* added = novels.insertAtEnd(nov);
            saveData();
            return jsonOk(novelToJson(added->data, true), 201);
        }
    }

    // 5. Novel & Chapter nested routes: /api/novels/<id>...
    if (path.compare(0, 12, "/api/novels/") == 0) {
        string rest = path.substr(12);
        size_t slash1 = rest.find('/');
        string novelId = (slash1 == string::npos) ? rest : rest.substr(0, slash1);
        string sub = (slash1 == string::npos) ? "" : rest.substr(slash1);

        NovelNode* novNode = novels.findById(novelId);
        if (novNode == nullptr) {
            return jsonError(404, "Novel not found.");
        }

        // /api/novels/:id
        if (sub.empty()) {
            if (method == "GET") {
                return jsonOk(novelToJson(novNode->data, true));
            }
            if (method == "PUT") {
                JsonValue* body = parse(req.body);
                if (body == nullptr || body->type != J_OBJECT) {
                    delete body;
                    return jsonError(400, "Invalid JSON body.");
                }
                Novel updated = novNode->data;
                if (body->get("name") != nullptr) updated.name = body->getString("name", updated.name);
                if (body->get("coverImage") != nullptr) updated.coverImage = body->getString("coverImage", updated.coverImage);
                if (body->get("genre") != nullptr) updated.genre = body->getString("genre", updated.genre);
                if (body->get("description") != nullptr) updated.description = body->getString("description", updated.description);
                if (body->get("startDate") != nullptr) updated.startDate = body->getString("startDate", updated.startDate);
                if (body->get("completionDate") != nullptr) updated.completionDate = body->getString("completionDate", updated.completionDate);
                if (body->get("writingStatus") != nullptr) updated.writingStatus = body->getString("writingStatus", updated.writingStatus);
                if (body->get("roughIdeas") != nullptr) updated.roughIdeas = body->getString("roughIdeas", updated.roughIdeas);
                updated.lastModified = getCurrentIsoTime();
                delete body;

                novels.updateById(novelId, updated);
                saveData();
                return jsonOk(novelToJson(novels.findById(novelId)->data, true));
            }
            if (method == "DELETE") {
                // Clean up chapter PDF attachments that are not shared by any other novel
                if (novNode->data.chapters != nullptr) {
                    ChapterNode* cCurr = novNode->data.chapters->getHead();
                    while (cCurr != nullptr) {
                        if (!cCurr->data.pdfUrl.empty()) {
                            deletePdfFileIfUnused(cCurr->data.pdfUrl, novelId, "");
                        }
                        cCurr = cCurr->next;
                    }
                }
                associations.removeAllForNovel(novelId);
                novels.deleteById(novelId);
                saveData();
                JsonValue* obj = new JsonValue(J_OBJECT);
                obj->setObjectField("deleted", makeBool(true));
                return jsonOk(obj);
            }
        }

        // /api/novels/:id/cover
        if (sub == "/cover" && method == "POST") {
            JsonValue* body = parse(req.body);
            if (body == nullptr || body->type != J_OBJECT) {
                delete body;
                return jsonError(400, "Invalid JSON body.");
            }
            string dataUrl = body->getString("dataUrl", "");
            delete body;
            novNode->data.coverImage = dataUrl;
            novNode->data.lastModified = getCurrentIsoTime();
            saveData();
            return jsonOk(novelToJson(novNode->data, false));
        }

        // /api/novels/:id/chapters
        if (sub == "/chapters") {
            if (method == "GET") {
                string order = getQueryParam(req.query, "order");
                JsonValue* arr = new JsonValue(J_ARRAY);
                if (order == "backward") {
                    ChapterNode* curr = novNode->data.chapters->getTail();
                    while (curr != nullptr) {
                        string pId = (curr->prev != nullptr) ? curr->prev->data.id : "";
                        string nId = (curr->next != nullptr) ? curr->next->data.id : "";
                        arr->addArrayItem(chapterToJson(curr->data, pId, nId));
                        curr = curr->prev;
                    }
                } else {
                    ChapterNode* curr = novNode->data.chapters->getHead();
                    while (curr != nullptr) {
                        string pId = (curr->prev != nullptr) ? curr->prev->data.id : "";
                        string nId = (curr->next != nullptr) ? curr->next->data.id : "";
                        arr->addArrayItem(chapterToJson(curr->data, pId, nId));
                        curr = curr->next;
                    }
                }
                return jsonOk(arr);
            }
            if (method == "POST") {
                JsonValue* body = parse(req.body);
                if (body == nullptr || body->type != J_OBJECT) {
                    delete body;
                    return jsonError(400, "Invalid JSON body.");
                }
                Chapter ch;
                ostringstream chIdOss;
                chIdOss << "ch_" << (nextChapterSeq++);
                ch.id = chIdOss.str();
                ch.title = body->getString("title", "Untitled Chapter");
                ch.description = body->getString("description", "");
                ch.content = body->getString("content", "");
                ch.wordCount = calculateWordCount(ch.content);
                ch.lastEditedDate = getCurrentIsoTime();
                jsonToPageSettings(body->get("pageSettings"), ch.pageSettings);
                ch.pdfUrl = body->getString("pdfUrl", "");
                ch.pdfFileName = body->getString("pdfFileName", "");
                ch.pdfFileSize = (long long)body->getNumber("pdfFileSize", 0);
                ch.pdfUploadedAt = body->getString("pdfUploadedAt", "");
                delete body;

                ChapterNode* added = novNode->data.chapters->insertAtEnd(ch);
                novNode->data.lastModified = getCurrentIsoTime();
                saveData();
                string pId = (added->prev != nullptr) ? added->prev->data.id : "";
                string nId = (added->next != nullptr) ? added->next->data.id : "";
                return jsonOk(chapterToJson(added->data, pId, nId), 201);
            }
        }

        // /api/novels/:id/chapters/:chId and /api/novels/:id/chapters/:chId/pdf
        if (sub.compare(0, 10, "/chapters/") == 0) {
            string chRest = sub.substr(10);
            size_t chSlash = chRest.find('/');
            string chId = (chSlash == string::npos) ? chRest : chRest.substr(0, chSlash);
            string chSub = (chSlash == string::npos) ? "" : chRest.substr(chSlash);

            ChapterNode* chNode = novNode->data.chapters->findById(chId);
            if (chNode == nullptr) {
                return jsonError(404, "Chapter not found.");
            }

            // /api/novels/:id/chapters/:chId/pdf
            if (chSub == "/pdf") {
                if (method == "POST") {
                    string rawFilename = getQueryParam(req.query, "filename");
                    if (!rawFilename.empty()) {
                        string lowerName = toLowerStr(rawFilename);
                        if (lowerName.size() < 4 || lowerName.substr(lowerName.size() - 4) != ".pdf") {
                            return jsonError(400, "Invalid file type. Only .pdf files are accepted.");
                        }
                    }

                    string pdfErr;
                    if (!isValidPdfBytes(req.body, pdfErr)) {
                        return jsonError(400, pdfErr);
                    }

                    ensureAppDirs();
                    string safeOrigName = rawFilename.empty() ? (chId + ".pdf") : sanitizeFilename(rawFilename, 120);
                    ostringstream storedOss;
                    storedOss << novelId << "_" << chId << "_" << getTimestampForFilename() << "_" << (nextUploadSeq++) << ".pdf";
                    string storedName = storedOss.str();
                    string relUrl = "/uploads/chapters/" + storedName;
                    string fullPath = baseDir + relUrl;

                    if (!writeStringToFile(fullPath, req.body)) {
                        return jsonError(500, "Failed to save PDF file to local storage.");
                    }

                    string oldPdfUrl = chNode->data.pdfUrl;
                    chNode->data.pdfUrl = relUrl;
                    chNode->data.pdfFileName = safeOrigName;
                    chNode->data.pdfFileSize = (long long)req.body.size();
                    chNode->data.pdfUploadedAt = getCurrentIsoTime();
                    chNode->data.lastEditedDate = getCurrentIsoTime();
                    novNode->data.lastModified = getCurrentIsoTime();

                    if (!oldPdfUrl.empty() && oldPdfUrl != relUrl) {
                        deletePdfFileIfUnused(oldPdfUrl, novelId, chId);
                    }

                    saveData();

                    string pId = (chNode->prev != nullptr) ? chNode->prev->data.id : "";
                    string nId = (chNode->next != nullptr) ? chNode->next->data.id : "";
                    return jsonOk(chapterToJson(chNode->data, pId, nId), 200);
                }

                if (method == "GET") {
                    if (chNode->data.pdfUrl.empty() || !isSafeRelativePath(chNode->data.pdfUrl)) {
                        return jsonError(404, "No PDF attachment found for this chapter.");
                    }
                    string pdfBytes;
                    if (!readFileToString(baseDir + chNode->data.pdfUrl, pdfBytes)) {
                        return jsonError(404, "Attached PDF file not found on disk.");
                    }
                    string dlParam = getQueryParam(req.query, "download");
                    bool isDownload = (dlParam == "1" || dlParam == "true");
                    string dispName = chNode->data.pdfFileName.empty()
                        ? (chId + ".pdf")
                        : sanitizeFilename(chNode->data.pdfFileName, 120);

                    HttpResponse res;
                    res.statusCode = 200;
                    res.contentType = "application/pdf";
                    res.extraHeader = string("Content-Disposition: ") +
                        (isDownload ? "attachment" : "inline") +
                        "; filename=\"" + dispName + "\"\r\n";
                    res.body = pdfBytes;
                    return res;
                }

                return jsonError(405, "Method not allowed for chapter PDF.");
            }

            if (!chSub.empty()) {
                return jsonError(404, "API endpoint not found.");
            }

            if (method == "GET") {
                ChapterNode* prevNode = novNode->data.chapters->getPreviousChapter(chId);
                ChapterNode* nextNode = novNode->data.chapters->getNextChapter(chId);
                string pId = (prevNode != nullptr) ? prevNode->data.id : "";
                string nId = (nextNode != nullptr) ? nextNode->data.id : "";
                return jsonOk(chapterToJson(chNode->data, pId, nId));
            }
            if (method == "PUT") {
                JsonValue* body = parse(req.body);
                if (body == nullptr || body->type != J_OBJECT) {
                    delete body;
                    return jsonError(400, "Invalid JSON body.");
                }
                Chapter updated = chNode->data;
                if (body->get("title") != nullptr) updated.title = body->getString("title", updated.title);
                if (body->get("description") != nullptr) updated.description = body->getString("description", updated.description);
                if (body->get("content") != nullptr) updated.content = body->getString("content", updated.content);
                updated.wordCount = calculateWordCount(updated.content);
                updated.lastEditedDate = getCurrentIsoTime();
                jsonToPageSettings(body->get("pageSettings"), updated.pageSettings);
                delete body;

                novNode->data.chapters->updateById(chId, updated);
                novNode->data.lastModified = getCurrentIsoTime();
                saveData();

                ChapterNode* reloaded = novNode->data.chapters->findById(chId);
                string pId = (reloaded->prev != nullptr) ? reloaded->prev->data.id : "";
                string nId = (reloaded->next != nullptr) ? reloaded->next->data.id : "";
                return jsonOk(chapterToJson(reloaded->data, pId, nId));
            }
            if (method == "DELETE") {
                string oldPdfUrl = chNode->data.pdfUrl;
                novNode->data.chapters->deleteById(chId);
                deletePdfFileIfUnused(oldPdfUrl, "", "");
                novNode->data.lastModified = getCurrentIsoTime();
                saveData();
                JsonValue* obj = new JsonValue(J_OBJECT);
                obj->setObjectField("deleted", makeBool(true));
                return jsonOk(obj);
            }
        }
    }

    // 6. Idea Vault (CLL): /api/ideas
    if (path == "/api/ideas") {
        if (method == "GET") {
            JsonValue* arr = new JsonValue(J_ARRAY);
            if (ideas.getHead() != nullptr) {
                IdeaNode* curr = ideas.getHead();
                do {
                    arr->addArrayItem(ideaToJson(curr->data));
                    curr = curr->next;
                } while (curr != ideas.getHead());
            }
            return jsonOk(arr);
        }
        if (method == "POST") {
            JsonValue* body = parse(req.body);
            if (body == nullptr || body->type != J_OBJECT) {
                delete body;
                return jsonError(400, "Invalid JSON body.");
            }
            string title = body->getString("title", "");
            if (title.empty()) {
                delete body;
                return jsonError(400, "Idea title is required.");
            }
            Idea idea;
            ostringstream idOss;
            idOss << "idea_" << (nextIdeaSeq++);
            idea.id = idOss.str();
            idea.title = title;
            idea.description = body->getString("description", "");
            idea.category = body->getString("category", "General Idea");
            idea.tags = body->getString("tags", "");
            idea.dateCreated = getCurrentIsoTime();
            delete body;

            IdeaNode* added = ideas.insertAtEnd(idea);
            saveData();
            return jsonOk(ideaToJson(added->data), 201);
        }
    }

    // /api/ideas/:id, /api/ideas/:id/next, /api/ideas/:id/prev
    if (path.compare(0, 11, "/api/ideas/") == 0) {
        string rest = path.substr(11);
        size_t slash = rest.find('/');
        string ideaId = (slash == string::npos) ? rest : rest.substr(0, slash);
        string sub = (slash == string::npos) ? "" : rest.substr(slash);

        IdeaNode* iNode = ideas.findById(ideaId);
        if (iNode == nullptr) {
            return jsonError(404, "Idea not found.");
        }

        if (sub == "/next" && method == "GET") {
            IdeaNode* nxt = ideas.getNextIdea(ideaId);
            return jsonOk(ideaToJson(nxt->data));
        }
        if (sub == "/prev" && method == "GET") {
            IdeaNode* prv = ideas.getPrevIdea(ideaId);
            return jsonOk(ideaToJson(prv->data));
        }
        if (sub.empty()) {
            if (method == "PUT") {
                JsonValue* body = parse(req.body);
                if (body == nullptr || body->type != J_OBJECT) {
                    delete body;
                    return jsonError(400, "Invalid JSON body.");
                }
                Idea updated = iNode->data;
                if (body->get("title") != nullptr) updated.title = body->getString("title", updated.title);
                if (body->get("description") != nullptr) updated.description = body->getString("description", updated.description);
                if (body->get("category") != nullptr) updated.category = body->getString("category", updated.category);
                if (body->get("tags") != nullptr) updated.tags = body->getString("tags", updated.tags);
                delete body;

                ideas.updateById(ideaId, updated);
                saveData();
                return jsonOk(ideaToJson(ideas.findById(ideaId)->data));
            }
            if (method == "DELETE") {
                associations.removeAllForIdea(ideaId);
                ideas.deleteById(ideaId);
                saveData();
                JsonValue* obj = new JsonValue(J_OBJECT);
                obj->setObjectField("deleted", makeBool(true));
                return jsonOk(obj);
            }
        }
    }

    // 7. Idea-Novel Associations: /api/associations
    if (path == "/api/associations") {
        if (method == "GET") {
            JsonValue* arr = new JsonValue(J_ARRAY);
            AssociationNode* curr = associations.getHead();
            while (curr != nullptr) {
                JsonValue* obj = new JsonValue(J_OBJECT);
                obj->setObjectField("ideaId", makeStr(curr->ideaId));
                obj->setObjectField("novelId", makeStr(curr->novelId));
                arr->addArrayItem(obj);
                curr = curr->next;
            }
            return jsonOk(arr);
        }
        if (method == "POST") {
            JsonValue* body = parse(req.body);
            if (body == nullptr || body->type != J_OBJECT) {
                delete body;
                return jsonError(400, "Invalid JSON body.");
            }
            string ideaId = body->getString("ideaId", "");
            string novelId = body->getString("novelId", "");
            delete body;
            if (ideas.findById(ideaId) == nullptr || novels.findById(novelId) == nullptr) {
                return jsonError(404, "Idea or Novel not found.");
            }
            associations.addAssociation(ideaId, novelId);
            saveData();
            JsonValue* obj = new JsonValue(J_OBJECT);
            obj->setObjectField("associated", makeBool(true));
            return jsonOk(obj, 201);
        }
        if (method == "DELETE") {
            JsonValue* body = parse(req.body);
            if (body == nullptr || body->type != J_OBJECT) {
                delete body;
                return jsonError(400, "Invalid JSON body.");
            }
            string ideaId = body->getString("ideaId", "");
            string novelId = body->getString("novelId", "");
            delete body;
            associations.removeAssociation(ideaId, novelId);
            saveData();
            JsonValue* obj = new JsonValue(J_OBJECT);
            obj->setObjectField("removed", makeBool(true));
            return jsonOk(obj);
        }
    }

    // 8. Global Search (Linear traversal across SLL, DLL, CLL): /api/search?q=...
    if (path == "/api/search" && method == "GET") {
        string q = getQueryParam(req.query, "q");
        JsonValue* result = new JsonValue(J_OBJECT);
        JsonValue* novelMatches = new JsonValue(J_ARRAY);
        JsonValue* chapterMatches = new JsonValue(J_ARRAY);
        JsonValue* ideaMatches = new JsonValue(J_ARRAY);

        if (!q.empty()) {
            // Traverse NovelList (SLL) and each novel's ChapterList (DLL)
            NovelNode* nCurr = novels.getHead();
            while (nCurr != nullptr) {
                if (containsIgnoreCase(nCurr->data.name, q) ||
                    containsIgnoreCase(nCurr->data.description, q) ||
                    containsIgnoreCase(nCurr->data.roughIdeas, q)) {
                    novelMatches->addArrayItem(novelToJson(nCurr->data, false));
                }

                if (nCurr->data.chapters != nullptr) {
                    ChapterNode* cCurr = nCurr->data.chapters->getHead();
                    while (cCurr != nullptr) {
                        string plainContent = stripHtmlTags(cCurr->data.content);
                        if (containsIgnoreCase(cCurr->data.title, q) ||
                            containsIgnoreCase(cCurr->data.description, q) ||
                            containsIgnoreCase(cCurr->data.pdfFileName, q) ||
                            containsIgnoreCase(plainContent, q)) {
                            JsonValue* cm = new JsonValue(J_OBJECT);
                            cm->setObjectField("novelId", makeStr(nCurr->data.id));
                            cm->setObjectField("novelName", makeStr(nCurr->data.name));
                            cm->setObjectField("chapterId", makeStr(cCurr->data.id));
                            cm->setObjectField("chapterNumber", makeNum(cCurr->data.chapterNumber));
                            cm->setObjectField("title", makeStr(cCurr->data.title));
                            cm->setObjectField("description", makeStr(cCurr->data.description));
                            chapterMatches->addArrayItem(cm);
                        }
                        cCurr = cCurr->next;
                    }
                }
                nCurr = nCurr->next;
            }

            // Traverse IdeaCircularList (CLL)
            if (ideas.getHead() != nullptr) {
                IdeaNode* iCurr = ideas.getHead();
                do {
                    if (containsIgnoreCase(iCurr->data.title, q) ||
                        containsIgnoreCase(iCurr->data.description, q) ||
                        containsIgnoreCase(iCurr->data.tags, q)) {
                        ideaMatches->addArrayItem(ideaToJson(iCurr->data));
                    }
                    iCurr = iCurr->next;
                } while (iCurr != ideas.getHead());
            }
        }

        result->setObjectField("query", makeStr(q));
        result->setObjectField("novels", novelMatches);
        result->setObjectField("chapters", chapterMatches);
        result->setObjectField("ideas", ideaMatches);
        return jsonOk(result);
    }

    // 9. Backups & Export Library JSON
    if (path == "/api/library/export" && method == "GET") {
        HttpResponse res = jsonOk(exportLibraryToJson());
        res.extraHeader = "Content-Disposition: attachment; filename=\"AuthorCult_Complete_Backup.json\"\r\n";
        return res;
    }

    if (path == "/api/backups" && method == "GET") {
        JsonValue* arr = new JsonValue(J_ARRAY);
#ifdef _WIN32
        string pattern = backupsDir + "\\*.json";
        WIN32_FIND_DATAA fd;
        HANDLE hFind = FindFirstFileA(pattern.c_str(), &fd);
        if (hFind != INVALID_HANDLE_VALUE) {
            do {
                if (!(fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY)) {
                    JsonValue* item = new JsonValue(J_OBJECT);
                    item->setObjectField("filename", makeStr(fd.cFileName));
                    arr->addArrayItem(item);
                }
            } while (FindNextFileA(hFind, &fd));
            FindClose(hFind);
        }
#else
        DIR* dir = opendir(backupsDir.c_str());
        if (dir != nullptr) {
            struct dirent* ent;
            while ((ent = readdir(dir)) != nullptr) {
                string fname(ent->d_name);
                if (fname.size() > 5 && fname.substr(fname.size() - 5) == ".json") {
                    JsonValue* item = new JsonValue(J_OBJECT);
                    item->setObjectField("filename", makeStr(fname));
                    arr->addArrayItem(item);
                }
            }
            closedir(dir);
        }
#endif
        return jsonOk(arr);
    }

    if (path == "/api/backups/create" && method == "POST") {
        string fname = createBackupFile("AuthorCult_Backup");
        if (fname.empty()) {
            return jsonError(500, "Failed to write backup file.");
        }
        JsonValue* obj = new JsonValue(J_OBJECT);
        obj->setObjectField("filename", makeStr(fname));
        return jsonOk(obj, 201);
    }

    if (path.compare(0, 22, "/api/backups/download/") == 0 && method == "GET") {
        string fname = path.substr(22);
        if (!isSafeRelativePath(fname) || fname.find('/') != string::npos) {
            return jsonError(403, "Invalid backup filename.");
        }
        string content;
        if (!readFileToString(backupsDir + "/" + fname, content)) {
            return jsonError(404, "Backup file not found.");
        }
        HttpResponse res;
        res.statusCode = 200;
        res.contentType = "application/json; charset=utf-8";
        res.extraHeader = "Content-Disposition: attachment; filename=\"" + fname + "\"\r\n";
        res.body = content;
        return res;
    }

    if (path == "/api/backups/restore" && method == "POST") {
        JsonValue* root = parse(req.body);
        if (root == nullptr || root->type != J_OBJECT) {
            delete root;
            return jsonError(400, "Invalid JSON backup file.");
        }

        // Create automatic safety backup before replacing existing records
        string safetyFile = createBackupFile("auto_pre_restore");

        string errMsg;
        bool ok = importLibraryFromJson(root, errMsg);
        delete root;
        if (!ok) {
            return jsonError(400, errMsg);
        }
        saveData();

        JsonValue* obj = new JsonValue(J_OBJECT);
        obj->setObjectField("restored", makeBool(true));
        obj->setObjectField("safetyBackup", makeStr(safetyFile));
        obj->setObjectField("totalNovels", makeNum(novels.getCount()));
        obj->setObjectField("totalChapters", makeNum(novels.getTotalChapterCount()));
        obj->setObjectField("totalIdeas", makeNum(ideas.getCount()));
        return jsonOk(obj);
    }

    if (path == "/api/backups/restore-file" && method == "POST") {
        string relPath = getQueryParam(req.query, "path");
        if (relPath.empty() || relPath.compare(0, 18, "/uploads/chapters/") != 0 || !isSafeRelativePath(relPath)) {
            return jsonError(400, "Invalid attachment path for restoration.");
        }
        string pdfErr;
        if (!isValidPdfBytes(req.body, pdfErr)) {
            return jsonError(400, pdfErr);
        }
        ensureAppDirs();
        string fullPath = baseDir + relPath;
        if (!writeStringToFile(fullPath, req.body)) {
            return jsonError(500, "Failed to restore PDF attachment to disk.");
        }
        JsonValue* obj = new JsonValue(J_OBJECT);
        obj->setObjectField("restored", makeBool(true));
        obj->setObjectField("path", makeStr(relPath));
        return jsonOk(obj);
    }

    if (path == "/api/backups/verify-attachments" && method == "GET") {
        int totalWithPdf = 0;
        int verified = 0;
        JsonValue* missingArr = new JsonValue(J_ARRAY);

        NovelNode* nCurr = novels.getHead();
        while (nCurr != nullptr) {
            if (nCurr->data.chapters != nullptr) {
                ChapterNode* cCurr = nCurr->data.chapters->getHead();
                while (cCurr != nullptr) {
                    if (!cCurr->data.pdfUrl.empty()) {
                        totalWithPdf++;
                        if (isSafeRelativePath(cCurr->data.pdfUrl) && fileExists(baseDir + cCurr->data.pdfUrl)) {
                            verified++;
                        } else {
                            JsonValue* miss = new JsonValue(J_OBJECT);
                            miss->setObjectField("novelId", makeStr(nCurr->data.id));
                            miss->setObjectField("chapterId", makeStr(cCurr->data.id));
                            miss->setObjectField("chapterTitle", makeStr(cCurr->data.title));
                            miss->setObjectField("pdfFileName", makeStr(cCurr->data.pdfFileName));
                            miss->setObjectField("pdfUrl", makeStr(cCurr->data.pdfUrl));
                            missingArr->addArrayItem(miss);
                        }
                    }
                    cCurr = cCurr->next;
                }
            }
            nCurr = nCurr->next;
        }

        JsonValue* obj = new JsonValue(J_OBJECT);
        obj->setObjectField("totalWithPdf", makeNum(totalWithPdf));
        obj->setObjectField("verified", makeNum(verified));
        obj->setObjectField("missing", missingArr);
        return jsonOk(obj);
    }

    return jsonError(404, "API endpoint not found.");
}

HttpResponse AuthorCultServer::routeDispatcher(const HttpRequest& req, void* context) {
    AuthorCultServer* self = (AuthorCultServer*)context;
    if (req.path.compare(0, 5, "/api/") == 0) {
        return self->handleApi(req);
    }
    return self->handleStatic(req);
}

void AuthorCultServer::start(const string& host, int port) {
    loadData();
    httpServer.start(host, port, AuthorCultServer::routeDispatcher, this);
}

void AuthorCultServer::stop() {
    saveData();
    httpServer.stop();
}
