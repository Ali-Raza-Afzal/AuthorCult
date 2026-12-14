#include <iostream>
#include <string>
#include <cstdlib>
#include "server.h"

using namespace std;

int main(int argc, char* argv[]) {
    string rootDir = ".";
    int port = 8080;

    if (argc >= 2) {
        rootDir = argv[1];
    }
    if (argc >= 3) {
        int p = atoi(argv[2]);
        if (p > 0 && p < 65536) {
            port = p;
        }
    }

    AuthorCultServer server(rootDir);
    cout << "Starting AuthorCult Personal Author & Manuscript Management System..." << endl;
    cout << "Root directory: " << rootDir << endl;
    cout << "Localhost URL : http://127.0.0.1:" << port << endl;

    server.start("127.0.0.1", port);
    return 0;
}
