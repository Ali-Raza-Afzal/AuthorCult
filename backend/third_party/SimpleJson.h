#ifndef SIMPLE_JSON_H
#define SIMPLE_JSON_H

#include <string>
#include <sstream>
#include <cctype>
#include <cstdlib>
using namespace std;

// Lightweight, zero-dependency C++11 JSON parser and builder.
// Uses simple linked-list nodes for JSON arrays and objects so no STL containers are required.
namespace SimpleJson {

enum JsonType {
    J_NULL,
    J_BOOL,
    J_NUMBER,
    J_STRING,
    J_ARRAY,
    J_OBJECT
};

struct JsonValue;

struct JsonArrayNode {
    JsonValue* value;
    JsonArrayNode* next;
    JsonArrayNode(JsonValue* v) : value(v), next(nullptr) {}
};

struct JsonObjectNode {
    string key;
    JsonValue* value;
    JsonObjectNode* next;
    JsonObjectNode(const string& k, JsonValue* v) : key(k), value(v), next(nullptr) {}
};

struct JsonValue {
    JsonType type;
    bool boolVal;
    double numVal;
    string strVal;
    JsonArrayNode* arrHead;
    JsonArrayNode* arrTail;
    JsonObjectNode* objHead;
    JsonObjectNode* objTail;

    JsonValue(JsonType t = J_NULL) {
        type = t;
        boolVal = false;
        numVal = 0.0;
        arrHead = nullptr;
        arrTail = nullptr;
        objHead = nullptr;
        objTail = nullptr;
    }

    ~JsonValue() {
        JsonArrayNode* a = arrHead;
        while (a != nullptr) {
            JsonArrayNode* nxt = a->next;
            delete a->value;
            delete a;
            a = nxt;
        }
        JsonObjectNode* o = objHead;
        while (o != nullptr) {
            JsonObjectNode* nxt = o->next;
            delete o->value;
            delete o;
            o = nxt;
        }
    }

    void addArrayItem(JsonValue* v) {
        JsonArrayNode* node = new JsonArrayNode(v);
        if (arrHead == nullptr) {
            arrHead = node;
            arrTail = node;
        } else {
            arrTail->next = node;
            arrTail = node;
        }
    }

    void setObjectField(const string& key, JsonValue* v) {
        JsonObjectNode* curr = objHead;
        while (curr != nullptr) {
            if (curr->key == key) {
                delete curr->value;
                curr->value = v;
                return;
            }
            curr = curr->next;
        }
        JsonObjectNode* node = new JsonObjectNode(key, v);
        if (objHead == nullptr) {
            objHead = node;
            objTail = node;
        } else {
            objTail->next = node;
            objTail = node;
        }
    }

    JsonValue* get(const string& key) const {
        if (type != J_OBJECT) return nullptr;
        JsonObjectNode* curr = objHead;
        while (curr != nullptr) {
            if (curr->key == key) return curr->value;
            curr = curr->next;
        }
        return nullptr;
    }

    string getString(const string& key, const string& def = "") const {
        JsonValue* v = get(key);
        if (v != nullptr && v->type == J_STRING) return v->strVal;
        return def;
    }

    double getNumber(const string& key, double def = 0.0) const {
        JsonValue* v = get(key);
        if (v != nullptr && v->type == J_NUMBER) return v->numVal;
        return def;
    }

    int getInt(const string& key, int def = 0) const {
        JsonValue* v = get(key);
        if (v != nullptr && v->type == J_NUMBER) return (int)(v->numVal);
        return def;
    }

    bool getBool(const string& key, bool def = false) const {
        JsonValue* v = get(key);
        if (v != nullptr && v->type == J_BOOL) return v->boolVal;
        return def;
    }
};

inline string escapeString(const string& s) {
    string out = "\"";
    for (size_t i = 0; i < s.size(); i++) {
        unsigned char c = (unsigned char)s[i];
        if (c == '\"') out += "\\\"";
        else if (c == '\\') out += "\\\\";
        else if (c == '\b') out += "\\b";
        else if (c == '\f') out += "\\f";
        else if (c == '\n') out += "\\n";
        else if (c == '\r') out += "\\r";
        else if (c == '\t') out += "\\t";
        else if (c < 0x20) {
            char buf[8];
            snprintf(buf, sizeof(buf), "\\u%04x", c);
            out += buf;
        } else {
            out += (char)c;
        }
    }
    out += "\"";
    return out;
}

inline string stringify(const JsonValue* v) {
    if (v == nullptr || v->type == J_NULL) return "null";
    if (v->type == J_BOOL) return v->boolVal ? "true" : "false";
    if (v->type == J_NUMBER) {
        ostringstream oss;
        if (v->numVal == (long long)v->numVal) {
            oss << (long long)v->numVal;
        } else {
            oss << v->numVal;
        }
        return oss.str();
    }
    if (v->type == J_STRING) return escapeString(v->strVal);
    if (v->type == J_ARRAY) {
        string out = "[";
        JsonArrayNode* curr = v->arrHead;
        while (curr != nullptr) {
            out += stringify(curr->value);
            if (curr->next != nullptr) out += ",";
            curr = curr->next;
        }
        out += "]";
        return out;
    }
    if (v->type == J_OBJECT) {
        string out = "{";
        JsonObjectNode* curr = v->objHead;
        while (curr != nullptr) {
            out += escapeString(curr->key) + ":" + stringify(curr->value);
            if (curr->next != nullptr) out += ",";
            curr = curr->next;
        }
        out += "}";
        return out;
    }
    return "null";
}

class Parser {
private:
    const string& src;
    size_t pos;

    void skipWs() {
        while (pos < src.size() && (src[pos] == ' ' || src[pos] == '\t' || src[pos] == '\n' || src[pos] == '\r')) {
            pos++;
        }
    }

    string parseRawString() {
        pos++; // skip opening quote
        string out;
        while (pos < src.size()) {
            char c = src[pos++];
            if (c == '\"') return out;
            if (c == '\\' && pos < src.size()) {
                char esc = src[pos++];
                if (esc == '\"') out += '\"';
                else if (esc == '\\') out += '\\';
                else if (esc == '/') out += '/';
                else if (esc == 'b') out += '\b';
                else if (esc == 'f') out += '\f';
                else if (esc == 'n') out += '\n';
                else if (esc == 'r') out += '\r';
                else if (esc == 't') out += '\t';
                else if (esc == 'u' && pos + 4 <= src.size()) {
                    unsigned int code = 0;
                    for (int i = 0; i < 4; i++) {
                        char h = src[pos + i];
                        code <<= 4;
                        if (h >= '0' && h <= '9') code |= (h - '0');
                        else if (h >= 'a' && h <= 'f') code |= (h - 'a' + 10);
                        else if (h >= 'A' && h <= 'F') code |= (h - 'A' + 10);
                    }
                    pos += 4;
                    if (code < 0x80) {
                        out += (char)code;
                    } else if (code < 0x800) {
                        out += (char)(0xC0 | (code >> 6));
                        out += (char)(0x80 | (code & 0x3F));
                    } else {
                        out += (char)(0xE0 | (code >> 12));
                        out += (char)(0x80 | ((code >> 6) & 0x3F));
                        out += (char)(0x80 | (code & 0x3F));
                    }
                }
            } else {
                out += c;
            }
        }
        return out;
    }

public:
    Parser(const string& s) : src(s), pos(0) {}

    JsonValue* parseValue() {
        skipWs();
        if (pos >= src.size()) return nullptr;
        char c = src[pos];

        if (c == '{') {
            pos++;
            JsonValue* obj = new JsonValue(J_OBJECT);
            skipWs();
            if (pos < src.size() && src[pos] == '}') {
                pos++;
                return obj;
            }
            while (pos < src.size()) {
                skipWs();
                if (pos >= src.size() || src[pos] != '\"') { delete obj; return nullptr; }
                string key = parseRawString();
                skipWs();
                if (pos >= src.size() || src[pos] != ':') { delete obj; return nullptr; }
                pos++;
                JsonValue* val = parseValue();
                if (val == nullptr) { delete obj; return nullptr; }
                obj->setObjectField(key, val);
                skipWs();
                if (pos < src.size() && src[pos] == ',') {
                    pos++;
                } else if (pos < src.size() && src[pos] == '}') {
                    pos++;
                    return obj;
                } else {
                    delete obj;
                    return nullptr;
                }
            }
            delete obj;
            return nullptr;
        }

        if (c == '[') {
            pos++;
            JsonValue* arr = new JsonValue(J_ARRAY);
            skipWs();
            if (pos < src.size() && src[pos] == ']') {
                pos++;
                return arr;
            }
            while (pos < src.size()) {
                JsonValue* val = parseValue();
                if (val == nullptr) { delete arr; return nullptr; }
                arr->addArrayItem(val);
                skipWs();
                if (pos < src.size() && src[pos] == ',') {
                    pos++;
                } else if (pos < src.size() && src[pos] == ']') {
                    pos++;
                    return arr;
                } else {
                    delete arr;
                    return nullptr;
                }
            }
            delete arr;
            return nullptr;
        }

        if (c == '\"') {
            JsonValue* v = new JsonValue(J_STRING);
            v->strVal = parseRawString();
            return v;
        }

        if (c == 't' && src.compare(pos, 4, "true") == 0) {
            pos += 4;
            JsonValue* v = new JsonValue(J_BOOL);
            v->boolVal = true;
            return v;
        }
        if (c == 'f' && src.compare(pos, 5, "false") == 0) {
            pos += 5;
            JsonValue* v = new JsonValue(J_BOOL);
            v->boolVal = false;
            return v;
        }
        if (c == 'n' && src.compare(pos, 4, "null") == 0) {
            pos += 4;
            return new JsonValue(J_NULL);
        }

        if (c == '-' || isdigit((unsigned char)c)) {
            size_t start = pos;
            if (src[pos] == '-') pos++;
            while (pos < src.size() && (isdigit((unsigned char)src[pos]) || src[pos] == '.' || src[pos] == 'e' || src[pos] == 'E' || src[pos] == '+' || src[pos] == '-')) {
                pos++;
            }
            JsonValue* v = new JsonValue(J_NUMBER);
            v->numVal = atof(src.substr(start, pos - start).c_str());
            return v;
        }

        return nullptr;
    }
};

inline JsonValue* parse(const string& jsonText) {
    Parser p(jsonText);
    return p.parseValue();
}

// Convenience builder helpers
inline JsonValue* makeStr(const string& s) {
    JsonValue* v = new JsonValue(J_STRING);
    v->strVal = s;
    return v;
}

inline JsonValue* makeNum(double n) {
    JsonValue* v = new JsonValue(J_NUMBER);
    v->numVal = n;
    return v;
}

inline JsonValue* makeBool(bool b) {
    JsonValue* v = new JsonValue(J_BOOL);
    v->boolVal = b;
    return v;
}

} // namespace SimpleJson

#endif
