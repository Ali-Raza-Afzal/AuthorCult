#ifndef SERVER_H
#define SERVER_H

#include <string>
#include "dsa/NovelList.h"
#include "dsa/IdeaCircularList.h"
#include "dsa/IdeaAssociationList.h"
#include "third_party/SimpleHttpServer.h"
#include "third_party/SimpleJson.h"

using namespace std;

class AuthorCultServer {
private:
    NovelList novels;
    IdeaCircularList ideas;
    IdeaAssociationList associations;

    int nextNovelSeq;
    int nextChapterSeq;
    int nextIdeaSeq;
    int nextUploadSeq;

    string baseDir;       // Project root (e.g., "." or "..")
    string dataFilePath;  // backend/data/authorcult_data.json
    string backupsDir;    // backups
    string uploadsDir;    // uploads
    string frontendDir;   // frontend

    SimpleHttpServer httpServer;

    // Internal helpers
    string getCurrentIsoTime() const;
    string getTimestampForFilename() const;
    int calculateWordCount(const string& htmlContent) const;
    string stripHtmlTags(const string& html) const;
    string toLowerStr(const string& s) const;
    bool containsIgnoreCase(const string& haystack, const string& needle) const;
    string urlDecode(const string& s) const;
    string getQueryParam(const string& query, const string& key) const;
    bool isSafeRelativePath(const string& path) const;
    string getMimeType(const string& filePath) const;
    bool readFileToString(const string& path, string& outContent) const;
    bool writeStringToFile(const string& path, const string& content) const;
    bool fileExists(const string& path) const;
    bool ensureDir(const string& path) const;
    void ensureAppDirs() const;
    string sanitizeFilename(const string& rawName, size_t maxLen = 64) const;
    bool isValidPdfBytes(const string& data, string& errMsg) const;
    void deletePdfFileIfUnused(const string& pdfUrl, const string& excludeNovelId, const string& excludeChapterId) const;

    // JSON serialization helpers
    SimpleJson::JsonValue* pageSettingsToJson(const PageSettings& ps) const;
    void jsonToPageSettings(const SimpleJson::JsonValue* obj, PageSettings& ps) const;
    SimpleJson::JsonValue* chapterToJson(const Chapter& ch, const string& prevId, const string& nextId) const;
    SimpleJson::JsonValue* novelToJson(const Novel& nov, bool includeDetails) const;
    SimpleJson::JsonValue* ideaToJson(const Idea& idea) const;
    SimpleJson::JsonValue* exportLibraryToJson() const;
    bool importLibraryFromJson(const SimpleJson::JsonValue* root, string& errMsg);

    // Route handlers
    HttpResponse handleApi(const HttpRequest& req);
    HttpResponse handleStatic(const HttpRequest& req);
    HttpResponse jsonError(int status, const string& msg) const;
    HttpResponse jsonOk(SimpleJson::JsonValue* val, int status = 200) const;

public:
    AuthorCultServer(const string& rootPath);
    ~AuthorCultServer();

    bool loadData();
    bool saveData();
    string createBackupFile(const string& prefix);
    void start(const string& host, int port);
    void stop();

    static HttpResponse routeDispatcher(const HttpRequest& req, void* context);

    // Exposed for persistence unit tests
    NovelList& getNovels() { return novels; }
    IdeaCircularList& getIdeas() { return ideas; }
    IdeaAssociationList& getAssociations() { return associations; }
};

#endif
