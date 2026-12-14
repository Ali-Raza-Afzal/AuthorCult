// Chapter Management Module — backed by C++ Doubly Linked List (ChapterList)
// Strict chapter ordering rule: sequential insertion only; no drag-and-drop or manual reordering.
const ChaptersView = {
    currentOrder: 'forward',
    lastImportNotice: '',

    formatBytes(bytes) {
        const n = Number(bytes) || 0;
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
        return (n / (1024 * 1024)).toFixed(2) + ' MB';
    },

    renderInNovel(novel, chapters) {
        const host = document.getElementById('novel-chapters-section');
        if (!host) return;

        const list = this.currentOrder === 'backward' ? [...chapters].reverse() : chapters;
        const noticeHtml = this.lastImportNotice
            ? `<div class="status-banner" style="margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
                <span>${App.escapeHtml(this.lastImportNotice)}</span>
                <button type="button" class="btn btn-sm" onclick="ChaptersView.clearImportNotice('${App.escapeHtml(novel.id)}')">Dismiss</button>
               </div>`
            : '';

        let tableHtml = '';
        if (list.length === 0) {
            tableHtml = `
                <div class="empty-state">
                    <h3>No chapters yet</h3>
                    <p>Add your first chapter sequentially or import a .txt, .docx, or .pdf manuscript file.</p>
                </div>
            `;
        } else {
            tableHtml = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Chapter Title</th>
                            <th>Words</th>
                            <th>Last Edited</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${list.map(ch => {
                            const hasPdf = !!(ch.pdfUrl && ch.pdfUrl.trim().length > 0);
                            const pdfBadge = hasPdf
                                ? `<div style="margin-top:4px;"><span class="badge badge-pdf" title="Original PDF attachment preserved">PDF Attached: ${App.escapeHtml(ch.pdfFileName || 'document.pdf')}${ch.pdfFileSize ? ' (' + this.formatBytes(ch.pdfFileSize) + ')' : ''}</span></div>`
                                : '';
                            return `
                                <tr>
                                    <td><strong>${ch.chapterNumber}</strong></td>
                                    <td>
                                        <div><strong>${App.escapeHtml(ch.title)}</strong></div>
                                        <div style="font-size:0.8rem; color:var(--text-muted);">${App.escapeHtml(ch.description || '')}</div>
                                        ${pdfBadge}
                                    </td>
                                    <td>${ch.wordCount}</td>
                                    <td>${App.formatDate(ch.lastEditedDate)}</td>
                                    <td>
                                        <div style="display:flex; flex-wrap:wrap; gap:6px;">
                                            <button class="btn btn-sm btn-primary" onclick="App.navigate('editor', { novelId: '${App.escapeHtml(novel.id)}', chapterId: '${App.escapeHtml(ch.id)}' })">Write</button>
                                            <button class="btn btn-sm" onclick="ChaptersView.openEditModal('${App.escapeHtml(novel.id)}', '${App.escapeHtml(ch.id)}')">Edit Info</button>
                                            ${hasPdf ? `<button class="btn btn-sm btn-gold" title="Read original uploaded PDF" onclick="App.navigate('pdf-viewer', { novelId: '${App.escapeHtml(novel.id)}', chapterId: '${App.escapeHtml(ch.id)}' })">View PDF</button>` : ''}
                                            ${hasPdf ? `<a class="btn btn-sm" title="Download original uploaded PDF" href="${Api.getChapterPdfUrl(novel.id, ch.id, true)}" download="${App.escapeHtml(ch.pdfFileName || 'chapter.pdf')}">Download PDF</a>` : ''}
                                            <button class="btn btn-sm" title="Export editable manuscript as DOCX" onclick="ExportManager.exportChapterDocx('${App.escapeHtml(novel.id)}', '${App.escapeHtml(ch.id)}')">DOCX</button>
                                            <button class="btn btn-sm" title="Export editable manuscript as PDF" onclick="ExportManager.exportChapterPdf('${App.escapeHtml(novel.id)}', '${App.escapeHtml(ch.id)}')">PDF</button>
                                            <button class="btn btn-sm btn-danger" onclick="ChaptersView.deleteChapter('${App.escapeHtml(novel.id)}', '${App.escapeHtml(ch.id)}', '${App.escapeHtml(ch.title)}')">Delete</button>
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            `;
        }

        host.innerHTML = `
            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px;">
                <div>
                    <h3 style="margin:0;">Chapters (Doubly Linked List — ${chapters.length})</h3>
                    <small style="color:var(--text-muted);">Sequential insertion order is enforced by the DLL.</small>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    <button class="btn btn-sm" id="toggle-dll-order-btn">
                        Traversal: ${this.currentOrder === 'forward' ? 'Forward (Head → Tail)' : 'Backward (Tail → Head)'}
                    </button>
                    <button class="btn btn-sm" onclick="ChaptersView.openImportModal('${App.escapeHtml(novel.id)}')">Import Chapter (.txt/.docx/.pdf)</button>
                    <button class="btn btn-sm btn-primary" onclick="ChaptersView.openCreateModal('${App.escapeHtml(novel.id)}')">+ Add Chapter</button>
                </div>
            </div>
            ${noticeHtml}
            ${tableHtml}
        `;

        document.getElementById('toggle-dll-order-btn').addEventListener('click', () => {
            this.currentOrder = (this.currentOrder === 'forward') ? 'backward' : 'forward';
            NovelsView.renderDetail(novel.id);
        });
    },

    clearImportNotice(novelId) {
        this.lastImportNotice = '';
        NovelsView.renderDetail(novelId);
    },

    openCreateModal(novelId) {
        App.openModal('Add New Chapter (Appended to DLL Tail)', `
            <form id="chapter-form" class="form-grid">
                <div class="form-group full-width">
                    <label>Chapter Title *</label>
                    <input type="text" name="title" class="form-control" required placeholder="e.g., The Letter at Dawn">
                </div>
                <div class="form-group full-width">
                    <label>Chapter Description / Summary</label>
                    <textarea name="description" class="form-control" placeholder="Brief summary of this chapter's scene or purpose"></textarea>
                </div>
                <div class="modal-footer full-width">
                    <button type="button" class="btn" onclick="App.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Create &amp; Open in Editor</button>
                </div>
            </form>
        `);

        document.getElementById('chapter-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const created = await Api.createChapter(novelId, {
                title: fd.get('title').trim(),
                description: fd.get('description').trim(),
                content: '<p></p>',
                pageSettings: App.defaultPageSettings
            });
            App.closeModal();
            App.navigate('editor', { novelId, chapterId: created.id });
        });
    },

    async openEditModal(novelId, chapterId) {
        const ch = await Api.getChapter(novelId, chapterId);
        App.openModal('Edit Chapter Info', `
            <form id="chapter-edit-form" class="form-grid">
                <div class="form-group full-width">
                    <label>Chapter Title *</label>
                    <input type="text" name="title" class="form-control" required value="${App.escapeHtml(ch.title)}">
                </div>
                <div class="form-group full-width">
                    <label>Chapter Description</label>
                    <textarea name="description" class="form-control">${App.escapeHtml(ch.description)}</textarea>
                </div>
                <div class="modal-footer full-width">
                    <button type="button" class="btn" onclick="App.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Save Changes</button>
                </div>
            </form>
        `);

        document.getElementById('chapter-edit-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            await Api.updateChapter(novelId, chapterId, {
                title: fd.get('title').trim(),
                description: fd.get('description').trim()
            });
            App.closeModal();
            NovelsView.renderDetail(novelId);
        });
    },

    async deleteChapter(novelId, chapterId, title) {
        if (!confirm(`Delete Chapter "${title}"? Subsequent chapters in the Doubly Linked List will be renumbered.`)) {
            return;
        }
        await Api.deleteChapter(novelId, chapterId);
        NovelsView.renderDetail(novelId);
    },

    openImportModal(novelId) {
        App.openModal('Import Document as New Chapter', `
            <form id="import-chapter-form" class="form-grid">
                <div class="form-group full-width">
                    <label>Chapter Title *</label>
                    <input type="text" name="title" id="import-ch-title" class="form-control" required placeholder="e.g., Imported Chapter">
                </div>
                <div class="form-group full-width">
                    <label>Select File (.txt, .docx, or .pdf — text-based, scanned, or image-only)</label>
                    <input type="file" id="import-ch-file" class="form-control" accept=".txt,.docx,.pdf" required>
                    <small style="color:var(--text-muted); display:block; margin-top:4px;">
                        PDF files are saved in full as original attachments even when no searchable text can be extracted.
                    </small>
                </div>
                <div id="import-status-msg" class="full-width"></div>
                <div class="modal-footer full-width" style="display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px;">
                    <button type="button" class="btn" onclick="App.closeModal()">Cancel</button>
                    <button type="submit" class="btn" data-import-mode="save" id="import-save-only-btn">Save as New Chapter</button>
                    <button type="submit" class="btn btn-primary" data-import-mode="editor" id="import-open-editor-btn">Import &amp; Open in Editor</button>
                </div>
            </form>
        `);

        document.getElementById('import-ch-file').addEventListener('change', (e) => {
            const f = e.target.files[0];
            const titleInput = document.getElementById('import-ch-title');
            if (f && !titleInput.value.trim()) {
                titleInput.value = f.name.replace(/\.[^.]+$/, '');
            }
        });

        document.getElementById('import-chapter-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const file = document.getElementById('import-ch-file').files[0];
            const title = document.getElementById('import-ch-title').value.trim();
            const msgEl = document.getElementById('import-status-msg');
            if (!file) return;

            const submitter = e.submitter;
            const importMode = (submitter && submitter.getAttribute('data-import-mode')) || 'editor';
            const saveBtn = document.getElementById('import-save-only-btn');
            const editorBtn = document.getElementById('import-open-editor-btn');
            if (saveBtn) saveBtn.disabled = true;
            if (editorBtn) editorBtn.disabled = true;

            const ext = (file.name.split('.').pop() || '').toLowerCase();
            msgEl.innerHTML = '<div class="status-banner">Processing file locally...</div>';

            try {
                let htmlContent = '<p></p>';
                let extractionNote = '';

                if (ext === 'txt') {
                    const text = await file.text();
                    const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
                    htmlContent = lines.map(l => '<p>' + App.escapeHtml(l) + '</p>').join('\n') || '<p></p>';
                } else if (ext === 'docx') {
                    const buf = await file.arrayBuffer();
                    htmlContent = await AuthorCultDocx.parseDocxToHtml(buf);
                } else if (ext === 'pdf') {
                    // Text extraction is optional; never block saving a valid PDF
                    try {
                        const buf = await file.arrayBuffer();
                        const result = await AuthorCultPdf.extractTextFromPdf(buf);
                        if (result && !result.isScannedOrEmpty && result.text.trim().length > 0) {
                            const paras = result.text.split(/\n{2,}/).filter(p => p.trim().length > 0);
                            htmlContent = paras.map(p => '<p>' + App.escapeHtml(p.replace(/\n/g, ' ')) + '</p>').join('\n') || '<p></p>';
                        } else {
                            htmlContent = '<p></p>';
                            extractionNote = `Original PDF "${file.name}" saved. No searchable text was extracted (scanned or image-only PDF); you can read and download the original PDF anytime.`;
                        }
                    } catch (extractErr) {
                        // If the PDF uses a header/stream format simple_pdf_reader couldn't parse, still upload & let backend validate
                        htmlContent = '<p></p>';
                        extractionNote = `Original PDF "${file.name}" saved. Searchable text could not be extracted locally; you can read and download the original PDF anytime.`;
                    }
                } else {
                    msgEl.innerHTML = `<div class="status-banner error">Unsupported file type (.${App.escapeHtml(ext)}). Please upload .txt, .docx, or .pdf.</div>`;
                    if (saveBtn) saveBtn.disabled = false;
                    if (editorBtn) editorBtn.disabled = false;
                    return;
                }

                // Create chapter in C++ DLL
                const created = await Api.createChapter(novelId, {
                    title: title || file.name,
                    description: 'Imported from ' + file.name,
                    content: htmlContent,
                    pageSettings: App.defaultPageSettings
                });

                // For PDFs, upload and preserve the original PDF binary on the server
                if (ext === 'pdf') {
                    msgEl.innerHTML = '<div class="status-banner">Saving original PDF attachment...</div>';
                    try {
                        await Api.uploadChapterPdf(novelId, created.id, file);
                    } catch (uploadErr) {
                        // Roll back the empty chapter if the backend rejected the PDF as invalid/corrupted
                        await Api.deleteChapter(novelId, created.id).catch(() => {});
                        throw uploadErr;
                    }
                }

                App.closeModal();
                if (importMode === 'save') {
                    this.lastImportNotice = extractionNote || (ext === 'pdf' ? `Chapter "${created.title}" and original PDF "${file.name}" saved.` : '');
                    App.navigate('novel-detail', { novelId });
                } else {
                    this.lastImportNotice = '';
                    EditorView.pendingNotice = extractionNote;
                    App.navigate('editor', { novelId, chapterId: created.id });
                }
            } catch (err) {
                msgEl.innerHTML = `<div class="status-banner error">Import failed: ${App.escapeHtml(err.message)}</div>`;
                if (saveBtn) saveBtn.disabled = false;
                if (editorBtn) editorBtn.disabled = false;
            }
        });
    },

    async renderPdfViewer(novelId, chapterId) {
        const container = document.getElementById('page-content');
        try {
            const novel = await Api.getNovel(novelId);
            const chapter = await Api.getChapter(novelId, chapterId);
            App.activeNovelId = novel.id;
            App.activeChapterId = chapter.id;

            if (!chapter.pdfUrl) {
                container.innerHTML = `
                    <div class="view-header">
                        <div>
                            <button class="btn btn-sm" onclick="App.navigate('novel-detail', { novelId: '${App.escapeHtml(novel.id)}' })">&larr; Back to Novel</button>
                            <h2 style="margin-top:8px;">${App.escapeHtml(chapter.title)}</h2>
                        </div>
                    </div>
                    <div class="empty-state">
                        <h3>No PDF Attached to This Chapter</h3>
                        <p>This chapter does not have an original PDF attachment.</p>
                        <button class="btn btn-primary" onclick="App.navigate('editor', { novelId: '${App.escapeHtml(novel.id)}', chapterId: '${App.escapeHtml(chapter.id)}' })">Open in Manuscript Editor</button>
                    </div>
                `;
                return;
            }

            const chapters = novel.chapters || [];
            const prevCh = chapter.prevChapterId ? chapters.find(c => c.id === chapter.prevChapterId) : null;
            const nextCh = chapter.nextChapterId ? chapters.find(c => c.id === chapter.nextChapterId) : null;
            const viewUrl = Api.getChapterPdfUrl(novel.id, chapter.id, false);
            const downloadUrl = Api.getChapterPdfUrl(novel.id, chapter.id, true);

            container.innerHTML = `
                <div class="pdf-viewer-shell">
                    <div class="pdf-viewer-bar">
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:10px;">
                            <button class="btn btn-sm" onclick="App.navigate('novel-detail', { novelId: '${App.escapeHtml(novel.id)}' })">&larr; Back to Novel</button>
                            <div>
                                <div style="font-family:var(--font-serif); font-size:1.1rem; font-weight:600; color:var(--text-espresso);">
                                    Ch. ${chapter.chapterNumber}: ${App.escapeHtml(chapter.title)}
                                </div>
                                <div style="font-size:0.8rem; color:var(--text-muted);">
                                    ${App.escapeHtml(novel.name)} &middot; <span class="badge badge-pdf">${App.escapeHtml(chapter.pdfFileName || 'document.pdf')}${chapter.pdfFileSize ? ' · ' + this.formatBytes(chapter.pdfFileSize) : ''}</span>
                                </div>
                            </div>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
                            <button class="btn btn-sm" id="pdf-prev-ch-btn" ${!prevCh ? 'disabled' : ''}>&larr; Prev Chapter</button>
                            <button class="btn btn-sm" id="pdf-next-ch-btn" ${!nextCh ? 'disabled' : ''}>Next Chapter &rarr;</button>
                            <button class="btn btn-sm" onclick="App.navigate('editor', { novelId: '${App.escapeHtml(novel.id)}', chapterId: '${App.escapeHtml(chapter.id)}' })">Open in Editor</button>
                            <a class="btn btn-sm btn-primary" href="${downloadUrl}" download="${App.escapeHtml(chapter.pdfFileName || 'chapter.pdf')}">Download PDF</a>
                            <a class="btn btn-sm" href="${viewUrl}" target="_blank" rel="noopener">Open in Tab</a>
                            <button class="btn btn-sm" id="pdf-fullscreen-btn">Fullscreen</button>
                        </div>
                    </div>
                    <div class="pdf-viewer-stage" id="pdf-viewer-stage">
                        <iframe id="pdf-reader-frame" class="pdf-reader-frame" src="${viewUrl}" title="${App.escapeHtml(chapter.pdfFileName || chapter.title)}"></iframe>
                    </div>
                    <div class="pdf-viewer-footer">
                        <span>Reading original uploaded PDF (${App.escapeHtml(chapter.pdfFileName || 'document.pdf')}). Viewing does not modify the stored file.</span>
                        <span>Use the PDF toolbar to scroll, zoom, print, or navigate pages.</span>
                    </div>
                </div>
            `;

            if (prevCh) {
                document.getElementById('pdf-prev-ch-btn').addEventListener('click', () => {
                    if (prevCh.pdfUrl) {
                        App.navigate('pdf-viewer', { novelId: novel.id, chapterId: prevCh.id });
                    } else {
                        App.navigate('editor', { novelId: novel.id, chapterId: prevCh.id });
                    }
                });
            }
            if (nextCh) {
                document.getElementById('pdf-next-ch-btn').addEventListener('click', () => {
                    if (nextCh.pdfUrl) {
                        App.navigate('pdf-viewer', { novelId: novel.id, chapterId: nextCh.id });
                    } else {
                        App.navigate('editor', { novelId: novel.id, chapterId: nextCh.id });
                    }
                });
            }
            document.getElementById('pdf-fullscreen-btn').addEventListener('click', () => {
                const stage = document.getElementById('pdf-viewer-stage');
                if (stage && stage.requestFullscreen) {
                    stage.requestFullscreen().catch(() => {});
                }
            });
        } catch (err) {
            container.innerHTML = `<div class="status-banner error">Failed to open PDF viewer: ${App.escapeHtml(err.message)}</div>`;
        }
    }
};
