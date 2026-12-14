// AuthorCult Fetch API Client — communicates with local C++11 server
const Api = {
    async request(url, options = {}) {
        const res = await fetch(url, {
            headers: { 'Content-Type': 'application/json' },
            ...options
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || ('Request failed with status ' + res.status));
        }
        return data;
    },

    getDashboard() {
        return this.request('/api/dashboard');
    },

    // Novels (SLL)
    getNovels() {
        return this.request('/api/novels');
    },
    getNovel(id) {
        return this.request('/api/novels/' + encodeURIComponent(id));
    },
    createNovel(payload) {
        return this.request('/api/novels', { method: 'POST', body: JSON.stringify(payload) });
    },
    updateNovel(id, payload) {
        return this.request('/api/novels/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) });
    },
    deleteNovel(id) {
        return this.request('/api/novels/' + encodeURIComponent(id), { method: 'DELETE' });
    },
    uploadCover(id, dataUrl) {
        return this.request('/api/novels/' + encodeURIComponent(id) + '/cover', {
            method: 'POST',
            body: JSON.stringify({ dataUrl })
        });
    },

    // Chapters (DLL)
    getChapters(novelId, order = 'forward') {
        return this.request('/api/novels/' + encodeURIComponent(novelId) + '/chapters?order=' + order);
    },
    getChapter(novelId, chapterId) {
        return this.request('/api/novels/' + encodeURIComponent(novelId) + '/chapters/' + encodeURIComponent(chapterId));
    },
    createChapter(novelId, payload) {
        return this.request('/api/novels/' + encodeURIComponent(novelId) + '/chapters', {
            method: 'POST',
            body: JSON.stringify(payload)
        });
    },
    updateChapter(novelId, chapterId, payload) {
        return this.request('/api/novels/' + encodeURIComponent(novelId) + '/chapters/' + encodeURIComponent(chapterId), {
            method: 'PUT',
            body: JSON.stringify(payload)
        });
    },
    deleteChapter(novelId, chapterId) {
        return this.request('/api/novels/' + encodeURIComponent(novelId) + '/chapters/' + encodeURIComponent(chapterId), {
            method: 'DELETE'
        });
    },

    // Chapter PDF Attachments
    async uploadChapterPdf(novelId, chapterId, file) {
        const url = '/api/novels/' + encodeURIComponent(novelId) +
            '/chapters/' + encodeURIComponent(chapterId) +
            '/pdf?filename=' + encodeURIComponent(file.name || 'document.pdf');
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/pdf' },
            body: file
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || ('PDF upload failed with status ' + res.status));
        }
        return data;
    },
    getChapterPdfUrl(novelId, chapterId, download = false) {
        return '/api/novels/' + encodeURIComponent(novelId) +
            '/chapters/' + encodeURIComponent(chapterId) +
            '/pdf' + (download ? '?download=1' : '');
    },

    // Ideas (CLL)
    getIdeas() {
        return this.request('/api/ideas');
    },
    createIdea(payload) {
        return this.request('/api/ideas', { method: 'POST', body: JSON.stringify(payload) });
    },
    updateIdea(id, payload) {
        return this.request('/api/ideas/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) });
    },
    deleteIdea(id) {
        return this.request('/api/ideas/' + encodeURIComponent(id), { method: 'DELETE' });
    },
    getNextIdea(id) {
        return this.request('/api/ideas/' + encodeURIComponent(id) + '/next');
    },
    getPrevIdea(id) {
        return this.request('/api/ideas/' + encodeURIComponent(id) + '/prev');
    },

    // Associations
    getAssociations() {
        return this.request('/api/associations');
    },
    associateIdea(ideaId, novelId) {
        return this.request('/api/associations', {
            method: 'POST',
            body: JSON.stringify({ ideaId, novelId })
        });
    },
    dissociateIdea(ideaId, novelId) {
        return this.request('/api/associations', {
            method: 'DELETE',
            body: JSON.stringify({ ideaId, novelId })
        });
    },

    // Search
    search(query) {
        return this.request('/api/search?q=' + encodeURIComponent(query));
    },

    // Backup & Restore
    listBackups() {
        return this.request('/api/backups');
    },
    createBackup() {
        return this.request('/api/backups/create', { method: 'POST' });
    },
    restoreBackup(jsonObject) {
        return this.request('/api/backups/restore', {
            method: 'POST',
            body: JSON.stringify(jsonObject)
        });
    },
    async restoreBackupFile(relPath, bytes) {
        const res = await fetch('/api/backups/restore-file?path=' + encodeURIComponent(relPath), {
            method: 'POST',
            headers: { 'Content-Type': 'application/pdf' },
            body: bytes
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || ('Failed to restore attachment ' + relPath));
        }
        return data;
    },
    verifyAttachments() {
        return this.request('/api/backups/verify-attachments');
    },
    exportLibrary() {
        return this.request('/api/library/export');
    }
};
