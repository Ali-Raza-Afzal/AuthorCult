import os
import time
import json
import subprocess
import tempfile
import requests
from docx import Document

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DATA_FILE = os.path.join(ROOT, "backend", "data", "authorcult_data.json")
BASE_URL = "http://127.0.0.1:18080"

def clean_test_artifacts():
    if os.path.exists(DATA_FILE):
        os.remove(DATA_FILE)
    backups_dir = os.path.join(ROOT, "backups")
    for f in os.listdir(backups_dir):
        if f.endswith(".json"):
            os.remove(os.path.join(backups_dir, f))

def start_server():
    proc = subprocess.Popen(
        [os.path.join(ROOT, "authorcult_server"), ROOT, "18080"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    for _ in range(25):
        try:
            r = requests.get(BASE_URL + "/api/health", timeout=1)
            if r.status_code == 200:
                return proc
        except Exception:
            time.sleep(0.2)
    raise RuntimeError("Server did not start in time.")

def main():
    clean_test_artifacts()
    server_proc = start_server()
    try:
        # 1. Static files served from localhost
        for path in ["/", "/css/style.css", "/css/dashboard.css", "/css/editor.css", "/css/responsive.css",
                     "/js/app.js", "/js/api.js", "/js/dashboard.js", "/js/novels.js", "/js/chapters.js",
                     "/js/ideas.js", "/js/editor.js", "/js/search.js", "/js/export.js", "/js/backup.js",
                     "/vendor/zip_docx.js", "/vendor/simple_pdf_reader.js"]:
            r = requests.get(BASE_URL + path)
            assert r.status_code == 200, f"Failed static {path}"
        # Path traversal protection check
        assert requests.get(BASE_URL + "/../backend/main.cpp").status_code in (403, 404)
        print("[1/6] Static file serving & path traversal protection OK")

        # 2. Empty Dashboard check
        dash0 = requests.get(BASE_URL + "/api/dashboard").json()
        assert dash0["totalNovels"] == 0 and dash0["totalChapters"] == 0 and dash0["totalIdeas"] == 0

        # 3. Novel SLL CRUD + Cover Upload
        n1 = requests.post(BASE_URL + "/api/novels", json={
            "name": "Pachpan Baras",
            "genre": "Literary Fiction",
            "writingStatus": "Currently Writing",
            "description": "A multi-generational family chronicle.",
            "roughIdeas": "Old courtyard, brass key."
        }).json()
        n2 = requests.post(BASE_URL + "/api/novels", json={
            "name": "The Glass Inkwell",
            "genre": "Mystery",
            "writingStatus": "Planning",
            "description": "A missing manuscript."
        }).json()
        requests.post(f"{BASE_URL}/api/novels/{n1['id']}/cover", json={
            "dataUrl": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        }).raise_for_status()
        assert len(requests.get(BASE_URL + "/api/novels").json()) == 2
        print("[2/6] Novel SLL CRUD & Cover Upload OK")

        # 4. Chapter DLL CRUD, Sequential Numbering, Prev/Next Pointers & Page Settings
        c1 = requests.post(f"{BASE_URL}/api/novels/{n1['id']}/chapters", json={
            "title": "The Courtyard",
            "description": "Opening scene",
            "content": "<p><strong>Rain</strong> fell softly across the courtyard.</p>",
            "pageSettings": {"pageSize": "A5", "headerText": "Pachpan Baras", "marginTopMm": 20}
        }).json()
        c2 = requests.post(f"{BASE_URL}/api/novels/{n1['id']}/chapters", json={
            "title": "The Letter",
            "description": "Discovery",
            "content": "<p>An unsigned letter lay on the desk.</p>"
        }).json()
        c3 = requests.post(f"{BASE_URL}/api/novels/{n1['id']}/chapters", json={
            "title": "Departure",
            "description": "Train station",
            "content": "<p>The morning train whistled.</p>"
        }).json()

        c1 = requests.get(f"{BASE_URL}/api/novels/{n1['id']}/chapters/{c1['id']}").json()
        c2 = requests.get(f"{BASE_URL}/api/novels/{n1['id']}/chapters/{c2['id']}").json()
        c3 = requests.get(f"{BASE_URL}/api/novels/{n1['id']}/chapters/{c3['id']}").json()
        assert c1["chapterNumber"] == 1 and c1["prevChapterId"] == "" and c1["nextChapterId"] == c2["id"]
        assert c2["chapterNumber"] == 2 and c2["prevChapterId"] == c1["id"] and c2["nextChapterId"] == c3["id"]
        assert c3["chapterNumber"] == 3 and c3["prevChapterId"] == c2["id"] and c3["nextChapterId"] == ""
        assert c1["wordCount"] == 6
        assert c1["pageSettings"]["pageSize"] == "A5"
        assert c1["pageSettings"]["headerText"] == "Pachpan Baras"

        # Backward traversal check
        rev = requests.get(f"{BASE_URL}/api/novels/{n1['id']}/chapters?order=backward").json()
        assert [x["id"] for x in rev] == [c3["id"], c2["id"], c1["id"]]

        # Delete middle chapter -> verify DLL renumbering
        requests.delete(f"{BASE_URL}/api/novels/{n1['id']}/chapters/{c2['id']}").raise_for_status()
        c3_after = requests.get(f"{BASE_URL}/api/novels/{n1['id']}/chapters/{c3['id']}").json()
        assert c3_after["chapterNumber"] == 2 and c3_after["prevChapterId"] == c1["id"]
        print("[3/6] Chapter DLL CRUD, Forward/Backward Traversal & Renumbering OK")

        # 5. Idea Vault CLL & Separate Associations
        i1 = requests.post(BASE_URL + "/api/ideas", json={
            "title": "Brass Key Motif", "category": "Worldbuilding", "tags": "motif,key", "description": "Recurring brass key."
        }).json()
        i2 = requests.post(BASE_URL + "/api/ideas", json={
            "title": "Midnight Train", "category": "Scene", "tags": "train,night", "description": "Foggy platform."
        }).json()
        assert "novelId" not in i1 and "novelIds" not in i1
        assert requests.get(f"{BASE_URL}/api/ideas/{i2['id']}/next").json()["id"] == i1["id"]
        assert requests.get(f"{BASE_URL}/api/ideas/{i1['id']}/prev").json()["id"] == i2["id"]

        requests.post(BASE_URL + "/api/associations", json={"ideaId": i1["id"], "novelId": n1["id"]}).raise_for_status()
        n1_detail = requests.get(f"{BASE_URL}/api/novels/{n1['id']}").json()
        assert len(n1_detail["associatedIdeas"]) == 1 and n1_detail["associatedIdeas"][0]["id"] == i1["id"]

        # Dashboard live stats
        dash1 = requests.get(BASE_URL + "/api/dashboard").json()
        assert dash1["totalNovels"] == 2 and dash1["totalChapters"] == 2
        assert dash1["totalIdeas"] == 2 and dash1["currentlyWriting"] == 1

        # Global search
        assert len(requests.get(BASE_URL + "/api/search?q=courtyard").json()["chapters"]) == 1
        assert len(requests.get(BASE_URL + "/api/search?q=motif").json()["ideas"]) == 1
        print("[4/6] Idea CLL Wrapping, Separate Associations, Dashboard & Global Search OK")

        # 6. Persistence across server restart & Backup/Restore
        b_res = requests.post(BASE_URL + "/api/backups/create").json()
        assert b_res["filename"].endswith(".json")
        lib_export = requests.get(BASE_URL + "/api/library/export").json()

        # Shutdown and restart server
        requests.post(BASE_URL + "/api/shutdown", timeout=2)
        server_proc.wait(timeout=5)
        server_proc = start_server()

        assert len(requests.get(BASE_URL + "/api/novels").json()) == 2
        assert len(requests.get(BASE_URL + "/api/ideas").json()) == 2

        # Delete a novel, then restore backup
        requests.delete(f"{BASE_URL}/api/novels/{n2['id']}").raise_for_status()
        assert len(requests.get(BASE_URL + "/api/novels").json()) == 1
        r_res = requests.post(BASE_URL + "/api/backups/restore", json=lib_export).json()
        assert r_res["restored"] is True and r_res["totalNovels"] == 2 and r_res["totalChapters"] == 2
        print("[5/6] Persistence Across Restart & Backup/Restore OK")

        # 7. Verify JS syntax of all frontend files with node --check
        js_files = [
            "frontend/js/api.js", "frontend/js/app.js", "frontend/js/dashboard.js",
            "frontend/js/novels.js", "frontend/js/chapters.js", "frontend/js/ideas.js",
            "frontend/js/editor.js", "frontend/js/search.js", "frontend/js/export.js",
            "frontend/js/backup.js", "frontend/vendor/zip_docx.js", "frontend/vendor/simple_pdf_reader.js"
        ]
        for jf in js_files:
            subprocess.run(["node", "--check", os.path.join(ROOT, jf)], check=True)
        print("[6/6] All 12 frontend JS & vendor modules passed syntax verification")

        requests.post(BASE_URL + "/api/shutdown", timeout=2)
        server_proc.wait(timeout=5)
        print("ALL INTEGRATION TESTS PASSED!")
    finally:
        if server_proc.poll() is None:
            server_proc.terminate()
            server_proc.wait()
        clean_test_artifacts()

if __name__ == "__main__":
    main()
