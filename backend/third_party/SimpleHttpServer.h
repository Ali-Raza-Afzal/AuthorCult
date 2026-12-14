#ifndef SIMPLE_HTTP_SERVER_H
#define SIMPLE_HTTP_SERVER_H

#include <string>
#include <iostream>
#include <sstream>
#include <cstring>
#include <cctype>
#include <cstdlib>

#ifdef _WIN32
    #ifndef _WIN32_WINNT
        #define _WIN32_WINNT 0x0600
    #endif
    #include <winsock2.h>
    #include <ws2tcpip.h>
    typedef SOCKET SocketHandle;
    #define INVALID_SOCK INVALID_SOCKET
    #define CLOSE_SOCKET closesocket
#else
    #include <sys/types.h>
    #include <sys/socket.h>
    #include <netinet/in.h>
    #include <arpa/inet.h>
    #include <unistd.h>
    typedef int SocketHandle;
    #define INVALID_SOCK (-1)
    #define CLOSE_SOCKET close
#endif

using namespace std;

// Cross-platform (Windows Winsock2 + Linux POSIX) localhost-only C++11 HTTP/1.1 Server
struct HttpRequest {
    string method;
    string path;
    string query;
    string contentType;
    string body;
};

struct HttpResponse {
    int statusCode;
    string contentType;
    string body;
    string extraHeader;

    HttpResponse() {
        statusCode = 200;
        contentType = "application/json; charset=utf-8";
        body = "";
        extraHeader = "";
    }
};

typedef HttpResponse (*RouteHandler)(const HttpRequest& req, void* context);

class SimpleHttpServer {
private:
    SocketHandle serverSocket;
    bool running;
    RouteHandler handler;
    void* userContext;

    static const size_t MAX_UPLOAD_BYTES = 128ULL * 1024ULL * 1024ULL; // 128 MB

    static string getStatusText(int code) {
        if (code == 200) return "OK";
        if (code == 201) return "Created";
        if (code == 204) return "No Content";
        if (code == 400) return "Bad Request";
        if (code == 403) return "Forbidden";
        if (code == 404) return "Not Found";
        if (code == 405) return "Method Not Allowed";
        if (code == 413) return "Payload Too Large";
        return "Internal Server Error";
    }

    static string toLower(const string& s) {
        string out = s;
        for (size_t i = 0; i < out.size(); i++) {
            out[i] = (char)tolower((unsigned char)out[i]);
        }
        return out;
    }

    bool readHttpRequest(SocketHandle clientSock, HttpRequest& req, int& outErrorStatus, string& outErrorMsg) {
        outErrorStatus = 400;
        outErrorMsg = "";
        string raw;
        char buffer[16384];
        size_t headerEnd = string::npos;

        // 1. Read until end of HTTP headers (\r\n\r\n)
        while (headerEnd == string::npos) {
            int bytes = recv(clientSock, buffer, sizeof(buffer), 0);
            if (bytes <= 0) return false;
            raw.append(buffer, bytes);
            headerEnd = raw.find("\r\n\r\n");
            if (raw.size() > 65536 && headerEnd == string::npos) {
                outErrorStatus = 400;
                outErrorMsg = "HTTP request headers too large.";
                return false;
            }
        }

        string headerBlock = raw.substr(0, headerEnd);
        string bodyPart = raw.substr(headerEnd + 4);

        // Parse request line
        size_t firstLineEnd = headerBlock.find("\r\n");
        string requestLine = (firstLineEnd == string::npos) ? headerBlock : headerBlock.substr(0, firstLineEnd);
        istringstream rlStream(requestLine);
        string fullTarget;
        string version;
        rlStream >> req.method >> fullTarget >> version;

        if (req.method.empty() || fullTarget.empty()) return false;

        size_t qPos = fullTarget.find('?');
        if (qPos != string::npos) {
            req.path = fullTarget.substr(0, qPos);
            req.query = fullTarget.substr(qPos + 1);
        } else {
            req.path = fullTarget;
            req.query = "";
        }

        // Parse Content-Length and Content-Type
        size_t contentLength = 0;
        size_t linePos = (firstLineEnd == string::npos) ? headerBlock.size() : firstLineEnd + 2;
        while (linePos < headerBlock.size()) {
            size_t nextLine = headerBlock.find("\r\n", linePos);
            string line = (nextLine == string::npos)
                ? headerBlock.substr(linePos)
                : headerBlock.substr(linePos, nextLine - linePos);
            size_t colon = line.find(':');
            if (colon != string::npos) {
                string key = toLower(line.substr(0, colon));
                string val = line.substr(colon + 1);
                size_t firstNonSpace = val.find_first_not_of(" \t");
                if (firstNonSpace != string::npos) val = val.substr(firstNonSpace);
                if (key == "content-length") {
                    contentLength = (size_t)strtoull(val.c_str(), nullptr, 10);
                } else if (key == "content-type") {
                    req.contentType = val;
                }
            }
            if (nextLine == string::npos) break;
            linePos = nextLine + 2;
        }

        // Enforce maximum upload size (128 MB) with explicit 413 response
        if (contentLength > MAX_UPLOAD_BYTES) {
            outErrorStatus = 413;
            outErrorMsg = "Uploaded file exceeds maximum allowed size of 128 MB.";
            return false;
        }

        // Read remaining body bytes completely; never silently truncate
        while (bodyPart.size() < contentLength) {
            int bytes = recv(clientSock, buffer, sizeof(buffer), 0);
            if (bytes <= 0) {
                outErrorStatus = 400;
                outErrorMsg = "Incomplete request body received.";
                return false;
            }
            bodyPart.append(buffer, bytes);
        }
        if (bodyPart.size() > contentLength && contentLength > 0) {
            bodyPart = bodyPart.substr(0, contentLength);
        }
        req.body = bodyPart;
        return true;
    }

    void sendHttpResponse(SocketHandle clientSock, const HttpResponse& res) {
        ostringstream oss;
        oss << "HTTP/1.1 " << res.statusCode << " " << getStatusText(res.statusCode) << "\r\n";
        oss << "Content-Type: " << res.contentType << "\r\n";
        oss << "Content-Length: " << res.body.size() << "\r\n";
        oss << "Cache-Control: no-store\r\n";
        oss << "Connection: close\r\n";
        if (!res.extraHeader.empty()) {
            oss << res.extraHeader;
        }
        oss << "\r\n";

        string header = oss.str();
        sendAll(clientSock, header.c_str(), header.size());
        if (!res.body.empty()) {
            sendAll(clientSock, res.body.c_str(), res.body.size());
        }
    }

    void sendAll(SocketHandle sock, const char* data, size_t len) {
        size_t totalSent = 0;
        while (totalSent < len) {
            int sent = send(sock, data + totalSent, (int)(len - totalSent), 0);
            if (sent <= 0) break;
            totalSent += (size_t)sent;
        }
    }

public:
    SimpleHttpServer() {
        serverSocket = INVALID_SOCK;
        running = false;
        handler = nullptr;
        userContext = nullptr;
    }

    void stop() {
        running = false;
        if (serverSocket != INVALID_SOCK) {
            CLOSE_SOCKET(serverSocket);
            serverSocket = INVALID_SOCK;
        }
    }

    bool start(const string& host, int port, RouteHandler cb, void* ctx) {
#ifdef _WIN32
        WSADATA wsaData;
        if (WSAStartup(MAKEWORD(2, 2), &wsaData) != 0) {
            cerr << "Failed to initialize Winsock." << endl;
            return false;
        }
#endif
        handler = cb;
        userContext = ctx;

        serverSocket = socket(AF_INET, SOCK_STREAM, 0);
        if (serverSocket == INVALID_SOCK) {
            cerr << "Failed to create socket." << endl;
            return false;
        }

        int opt = 1;
        setsockopt(serverSocket, SOL_SOCKET, SO_REUSEADDR, (const char*)&opt, sizeof(opt));

        sockaddr_in addr;
        memset(&addr, 0, sizeof(addr));
        addr.sin_family = AF_INET;
        addr.sin_port = htons((unsigned short)port);
        // Bind strictly to localhost (127.0.0.1)
        addr.sin_addr.s_addr = inet_addr(host.c_str());

        if (::bind(serverSocket, (struct sockaddr*)&addr, sizeof(addr)) < 0) {
            cerr << "Failed to bind to " << host << ":" << port << " (is another instance already running?)" << endl;
            CLOSE_SOCKET(serverSocket);
            serverSocket = INVALID_SOCK;
            return false;
        }

        if (listen(serverSocket, 32) < 0) {
            cerr << "Failed to listen on port " << port << endl;
            CLOSE_SOCKET(serverSocket);
            serverSocket = INVALID_SOCK;
            return false;
        }

        running = true;
        cout << "AuthorCult local server listening at http://" << host << ":" << port << endl;

        while (running) {
            sockaddr_in clientAddr;
#ifdef _WIN32
            int clientLen = sizeof(clientAddr);
#else
            socklen_t clientLen = sizeof(clientAddr);
#endif
            SocketHandle clientSock = accept(serverSocket, (struct sockaddr*)&clientAddr, &clientLen);
            if (clientSock == INVALID_SOCK) {
                if (!running) break;
                continue;
            }

            HttpRequest req;
            int errStatus = 400;
            string errMsg;
            if (readHttpRequest(clientSock, req, errStatus, errMsg)) {
                HttpResponse res;
                if (handler != nullptr) {
                    res = handler(req, userContext);
                }
                sendHttpResponse(clientSock, res);
            } else if (!errMsg.empty()) {
                HttpResponse errRes;
                errRes.statusCode = errStatus;
                errRes.contentType = "application/json; charset=utf-8";
                errRes.body = "{\"error\":\"" + errMsg + "\"}";
                sendHttpResponse(clientSock, errRes);
            }
            CLOSE_SOCKET(clientSock);
        }

#ifdef _WIN32
        WSACleanup();
#endif
        return true;
    }
};

#endif
