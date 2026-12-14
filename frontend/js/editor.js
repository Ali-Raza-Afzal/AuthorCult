// Page-Based Rich-Text Manuscript Editor — backed by C++ ChapterList (DLL)
const EditorView = {
    novel: null,
    chapter: null,
    savedRange: null,
    autoSaveTimer: null,
    undoStack: [],
    redoStack: [],
    pendingNotice: '',

    saveSelection() {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
            const editorEl = document.getElementById('manuscript-editable');
            if (editorEl && editorEl.contains(sel.anchorNode)) {
                this.savedRange = sel.getRangeAt(0).cloneRange();
            }
        }
    },

    restoreSelection() {
        const editorEl = document.getElementById('manuscript-editable');
        if (editorEl) editorEl.focus();
        if (this.savedRange) {
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(this.savedRange);
        }
    },

    countWords(html) {
        const tmp = document.createElement('div');
        tmp.innerHTML = html || '';
        const text = (tmp.textContent || tmp.innerText || '').trim();
        if (!text) return 0;
        return text.split(/\s+/).filter(Boolean).length;
    },

    pushUndoSnapshot(html) {
        if (this.undoStack.length === 0 || this.undoStack[this.undoStack.length - 1] !== html) {
            this.undoStack.push(html);
            if (this.undoStack.length > 60) this.undoStack.shift();
            this.redoStack = [];
        }
    },

    async render(novelId, chapterId) {
        const container = document.getElementById('page-content');
        try {
            const novels = await Api.getNovels();
            if (novels.length === 0) {
                container.innerHTML = `
                    <div class="view-header"><h2>Writing Workspace</h2></div>
                    <div class="empty-state">
                        <h3>No novels available</h3>
                        <p>Create a novel and add a chapter before opening the manuscript editor.</p>
                        <button class="btn btn-primary" onclick="App.navigate('novels')">Go to My Novels</button>
                    </div>
                `;
                return;
            }

            const targetNovelId = novelId || novels[0].id;
            this.novel = await Api.getNovel(targetNovelId);
            App.activeNovelId = this.novel.id;
            const chapters = this.novel.chapters || [];

            if (chapters.length === 0) {
                container.innerHTML = `
                    <div class="view-header">
                        <div>
                            <h2>Writing Workspace — ${App.escapeHtml(this.novel.name)}</h2>
                            <p class="view-subtitle">Select or create a chapter to start writing.</p>
                        </div>
                        <button class="btn btn-primary" onclick="ChaptersView.openCreateModal('${App.escapeHtml(this.novel.id)}')">+ Add First Chapter</button>
                    </div>
                    <div class="empty-state">
                        <h3>This novel has no chapters yet</h3>
                        <p>Add a chapter to open the page-based manuscript workspace.</p>
                    </div>
                `;
                return;
            }

            const targetChId = (chapterId && chapters.find(c => c.id === chapterId))
                ? chapterId
                : chapters[0].id;

            this.chapter = await Api.getChapter(this.novel.id, targetChId);
            App.activeChapterId = this.chapter.id;

            this.undoStack = [this.chapter.content || '<p></p>'];
            this.redoStack = [];

            const ps = Object.assign({}, App.defaultPageSettings, this.chapter.pageSettings || {});
            this.chapter.pageSettings = ps;

            container.innerHTML = `
                <div class="editor-shell">
                    <div class="editor-header-bar">
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:10px;">
                            <select id="editor-novel-select" class="tb-select" title="Switch Novel">
                                ${novels.map(n => `<option value="${App.escapeHtml(n.id)}" ${n.id === this.novel.id ? 'selected' : ''}>${App.escapeHtml(n.name)}</option>`).join('')}
                            </select>
                            <select id="editor-chapter-select" class="tb-select" title="Switch Chapter">
                                ${chapters.map(c => `<option value="${App.escapeHtml(c.id)}" ${c.id === this.chapter.id ? 'selected' : ''}>Ch. ${c.chapterNumber}: ${App.escapeHtml(c.title)}</option>`).join('')}
                            </select>
                            <span class="save-status" id="editor-save-status">Saved</span>
                            <span style="font-size:0.84rem; color:var(--text-chocolate);" id="editor-word-count">Words: ${this.chapter.wordCount}</span>
                        </div>
                        <div class="editor-chapter-nav">
                            <button class="btn btn-sm" id="dll-prev-ch-btn" ${!this.chapter.prevChapterId ? 'disabled' : ''}>&larr; Prev Chapter</button>
                            <button class="btn btn-sm" id="dll-next-ch-btn" ${!this.chapter.nextChapterId ? 'disabled' : ''}>Next Chapter &rarr;</button>
                            ${this.chapter.pdfUrl ? `<button class="btn btn-sm btn-gold" title="Read original uploaded PDF" onclick="App.navigate('pdf-viewer', { novelId: '${App.escapeHtml(this.novel.id)}', chapterId: '${App.escapeHtml(this.chapter.id)}' })">View PDF</button>` : ''}
                            <button class="btn btn-sm" onclick="ExportManager.exportChapterDocx('${App.escapeHtml(this.novel.id)}', '${App.escapeHtml(this.chapter.id)}')">DOCX</button>
                            <button class="btn btn-sm" onclick="ExportManager.exportChapterPdf('${App.escapeHtml(this.novel.id)}', '${App.escapeHtml(this.chapter.id)}')">PDF</button>
                            <button class="btn btn-sm btn-primary" id="editor-manual-save-btn">Save Now</button>
                        </div>
                    </div>

                    ${this.chapter.pdfUrl && (this.pendingNotice || this.chapter.wordCount === 0) ? `
                        <div class="status-banner" style="margin-bottom:10px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;">
                            <span>${App.escapeHtml(this.pendingNotice || ('Original PDF "' + (this.chapter.pdfFileName || 'document.pdf') + '" is attached to this chapter. Editable manuscript content is separate.'))}</span>
                            <button type="button" class="btn btn-sm btn-gold" onclick="App.navigate('pdf-viewer', { novelId: '${App.escapeHtml(this.novel.id)}', chapterId: '${App.escapeHtml(this.chapter.id)}' })">View Original PDF</button>
                        </div>
                    ` : ''}
                    <!-- Rich Text Toolbar -->
                    <div class="editor-toolbar" id="editor-toolbar">
                        <button type="button" class="tb-btn" data-cmd="bold" title="Bold"><strong>B</strong></button>
                        <button type="button" class="tb-btn" data-cmd="italic" title="Italic"><em>I</em></button>
                        <button type="button" class="tb-btn" data-cmd="underline" title="Underline"><u>U</u></button>
                        <span class="tb-sep"></span>

                        <select id="tb-heading-select" class="tb-select" title="Heading / Paragraph">
                            <option value="P">Normal</option>
                            <option value="H1">Heading 1</option>
                            <option value="H2">Heading 2</option>
                            <option value="H3">Heading 3</option>
                        </select>

                        <button type="button" class="tb-btn" id="tb-font-dec" title="Decrease Font Size">A-</button>
                        <select id="tb-font-size" class="tb-select" title="Font Size">
                            ${[12, 14, 16, 18, 20, 24, 28, 32].map(sz => `<option value="${sz}" ${ps.fontSizePx === sz ? 'selected' : ''}>${sz}px</option>`).join('')}
                        </select>
                        <button type="button" class="tb-btn" id="tb-font-inc" title="Increase Font Size">A+</button>
                        <span class="tb-sep"></span>

                        <label class="tb-color-label" title="Text Color">
                            Text <input type="color" id="tb-fore-color" value="${ps.fontColor || '#2C1E16'}">
                        </label>
                        <label class="tb-color-label" title="Highlight Color">
                            Highlight <input type="color" id="tb-hilite-color" value="#FFF3B0">
                        </label>
                        <span class="tb-sep"></span>

                        <button type="button" class="tb-btn" data-cmd="justifyLeft" title="Align Left">Left</button>
                        <button type="button" class="tb-btn" data-cmd="justifyCenter" title="Align Center">Center</button>
                        <button type="button" class="tb-btn" data-cmd="justifyRight" title="Align Right">Right</button>
                        <button type="button" class="tb-btn" data-cmd="justifyFull" title="Justify">Justify</button>
                        <span class="tb-sep"></span>

                        <button type="button" class="tb-btn" data-cmd="insertUnorderedList" title="Bulleted List">&bull; List</button>
                        <button type="button" class="tb-btn" data-cmd="insertOrderedList" title="Numbered List">1. List</button>
                        <span class="tb-sep"></span>

                        <button type="button" class="tb-btn" id="tb-undo-btn" title="Undo">Undo</button>
                        <button type="button" class="tb-btn" id="tb-redo-btn" title="Redo">Redo</button>
                        <button type="button" class="tb-btn" id="tb-pagebreak-btn" title="Insert Page Break">Page Break</button>
                        <button type="button" class="tb-btn" data-cmd="removeFormat" title="Clear Formatting">Clear</button>
                    </div>

                    <!-- Workspace Grid: Page Canvas + Page Settings -->
                    <div class="editor-workspace-grid">
                        <div class="paper-desk">
                            <div id="manuscript-page" class="manuscript-page">
                                <div id="page-header-preview" class="page-header-preview"></div>
                                <div id="manuscript-editable" class="manuscript-editable" contenteditable="true" spellcheck="true"></div>
                                <div id="page-footer-preview" class="page-footer-preview"></div>
                            </div>
                        </div>

                        <aside class="page-settings-panel">
                            <h3>Page &amp; Typography Settings</h3>
                            <div class="settings-row">
                                <label>Paper Size</label>
                                <select id="ps-page-size" class="form-control">
                                    <option value="A5" ${ps.pageSize === 'A5' ? 'selected' : ''}>A5 (148 x 210 mm)</option>
                                    <option value="A4" ${ps.pageSize === 'A4' ? 'selected' : ''}>A4 (210 x 297 mm)</option>
                                    <option value="Letter" ${ps.pageSize === 'Letter' ? 'selected' : ''}>Letter (216 x 279 mm)</option>
                                    <option value="Legal" ${ps.pageSize === 'Legal' ? 'selected' : ''}>Legal (216 x 356 mm)</option>
                                    <option value="Custom" ${ps.pageSize === 'Custom' ? 'selected' : ''}>Custom</option>
                                </select>
                            </div>
                            <div id="ps-custom-dims" class="settings-row ${ps.pageSize === 'Custom' ? '' : 'hidden'}">
                                <label>Custom Width / Height (mm)</label>
                                <div class="margins-grid">
                                    <input type="number" id="ps-custom-w" class="form-control" value="${ps.customWidthMm}" min="80" max="400">
                                    <input type="number" id="ps-custom-h" class="form-control" value="${ps.customHeightMm}" min="100" max="500">
                                </div>
                            </div>
                            <div class="settings-row">
                                <label>Margins (Top / Bottom mm)</label>
                                <div class="margins-grid">
                                    <input type="number" id="ps-m-top" class="form-control" value="${ps.marginTopMm}" min="5" max="80">
                                    <input type="number" id="ps-m-bottom" class="form-control" value="${ps.marginBottomMm}" min="5" max="80">
                                </div>
                            </div>
                            <div class="settings-row">
                                <label>Margins (Left / Right mm)</label>
                                <div class="margins-grid">
                                    <input type="number" id="ps-m-left" class="form-control" value="${ps.marginLeftMm}" min="5" max="80">
                                    <input type="number" id="ps-m-right" class="form-control" value="${ps.marginRightMm}" min="5" max="80">
                                </div>
                            </div>
                            <div class="settings-row">
                                <label>Font Family</label>
                                <select id="ps-font-family" class="form-control">
                                    <option value="Georgia, serif" ${ps.fontFamily.includes('Georgia') ? 'selected' : ''}>Georgia (Serif)</option>
                                    <option value="'Palatino Linotype', 'Book Antiqua', serif" ${ps.fontFamily.includes('Palatino') ? 'selected' : ''}>Palatino Linotype</option>
                                    <option value="'Times New Roman', Times, serif" ${ps.fontFamily.includes('Times') ? 'selected' : ''}>Times New Roman</option>
                                    <option value="'Segoe UI', Arial, sans-serif" ${ps.fontFamily.includes('Segoe') ? 'selected' : ''}>Segoe UI (Sans)</option>
                                    <option value="'Courier New', monospace" ${ps.fontFamily.includes('Courier') ? 'selected' : ''}>Courier New</option>
                                </select>
                            </div>
                            <div class="settings-row">
                                <label>Header Text &amp; Position</label>
                                <input type="text" id="ps-header-text" class="form-control" value="${App.escapeHtml(ps.headerText)}" placeholder="e.g., Novel Title">
                                <select id="ps-header-pos" class="form-control" style="margin-top:4px;">
                                    <option value="left" ${ps.headerPosition === 'left' ? 'selected' : ''}>Left</option>
                                    <option value="center" ${ps.headerPosition === 'center' ? 'selected' : ''}>Center</option>
                                    <option value="right" ${ps.headerPosition === 'right' ? 'selected' : ''}>Right</option>
                                </select>
                            </div>
                            <div class="settings-row">
                                <label>Footer Text &amp; Position</label>
                                <input type="text" id="ps-footer-text" class="form-control" value="${App.escapeHtml(ps.footerText)}" placeholder="e.g., Draft 1">
                                <select id="ps-footer-pos" class="form-control" style="margin-top:4px;">
                                    <option value="left" ${ps.footerPosition === 'left' ? 'selected' : ''}>Left</option>
                                    <option value="center" ${ps.footerPosition === 'center' ? 'selected' : ''}>Center</option>
                                    <option value="right" ${ps.footerPosition === 'right' ? 'selected' : ''}>Right</option>
                                </select>
                            </div>
                            <div class="settings-row">
                                <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
                                    <input type="checkbox" id="ps-page-numbers" ${ps.showPageNumbers ? 'checked' : ''}>
                                    Show Page Numbers
                                </label>
                            </div>
                        </aside>
                    </div>
                </div>
            `;

            const editable = document.getElementById('manuscript-editable');
            editable.innerHTML = this.chapter.content || '<p></p>';
            this.applyPageLayout();
            this.pendingNotice = '';
            this.bindEditorEvents();
        } catch (err) {
            container.innerHTML = `<div class="status-banner error">Failed to load manuscript editor: ${App.escapeHtml(err.message)}</div>`;
        }
    },

    getPageSizeMm(ps) {
        if (ps.pageSize === 'A5') return { w: 148, h: 210 };
        if (ps.pageSize === 'Letter') return { w: 216, h: 279 };
        if (ps.pageSize === 'Legal') return { w: 216, h: 356 };
        if (ps.pageSize === 'Custom') return { w: Number(ps.customWidthMm) || 210, h: Number(ps.customHeightMm) || 297 };
        return { w: 210, h: 297 };
    },

    applyPageLayout() {
        const page = document.getElementById('manuscript-page');
        const editable = document.getElementById('manuscript-editable');
        const headerEl = document.getElementById('page-header-preview');
        const footerEl = document.getElementById('page-footer-preview');
        if (!page || !editable) return;

        const ps = this.chapter.pageSettings;
        const dims = this.getPageSizeMm(ps);
        const pxPerMm = 3.2; // Comfortable screen scale so A4 fits cleanly on laptops

        page.style.width = Math.round(dims.w * pxPerMm) + 'px';
        page.style.minHeight = Math.round(dims.h * pxPerMm) + 'px';
        page.style.paddingTop = Math.round((ps.marginTopMm || 25) * pxPerMm) + 'px';
        page.style.paddingBottom = Math.round((ps.marginBottomMm || 25) * pxPerMm) + 'px';
        page.style.paddingLeft = Math.round((ps.marginLeftMm || 25) * pxPerMm) + 'px';
        page.style.paddingRight = Math.round((ps.marginRightMm || 25) * pxPerMm) + 'px';

        editable.style.fontFamily = ps.fontFamily || 'Georgia, serif';
        editable.style.fontSize = (ps.fontSizePx || 16) + 'px';
        editable.style.color = ps.fontColor || '#2C1E16';

        headerEl.textContent = ps.headerText || '';
        headerEl.style.textAlign = ps.headerPosition || 'center';

        const pageNumText = ps.showPageNumbers ? 'Page 1' : '';
        footerEl.innerHTML = `<span style="flex:1; text-align:${ps.footerPosition || 'center'};">${App.escapeHtml(ps.footerText || '')}${ps.footerText && pageNumText ? ' &middot; ' : ''}${pageNumText}</span>`;
    },

    bindEditorEvents() {
        const editable = document.getElementById('manuscript-editable');

        // Keep selection saved whenever user interacts with the editable area
        ['keyup', 'mouseup', 'input', 'focus'].forEach(evt => {
            editable.addEventListener(evt, () => this.saveSelection());
        });

        editable.addEventListener('input', () => {
            const html = editable.innerHTML;
            this.pushUndoSnapshot(html);
            document.getElementById('editor-word-count').textContent = 'Words: ' + this.countWords(html);
            this.scheduleAutoSave();
        });

        // Prevent toolbar buttons from stealing focus/selection
        document.querySelectorAll('#editor-toolbar .tb-btn[data-cmd]').forEach(btn => {
            btn.addEventListener('mousedown', (e) => {
                e.preventDefault();
                this.restoreSelection();
                document.execCommand(btn.getAttribute('data-cmd'), false, null);
                this.saveSelection();
                this.pushUndoSnapshot(editable.innerHTML);
                this.scheduleAutoSave();
            });
        });

        // Heading selector
        document.getElementById('tb-heading-select').addEventListener('change', (e) => {
            this.restoreSelection();
            document.execCommand('formatBlock', false, '<' + e.target.value + '>');
            this.pushUndoSnapshot(editable.innerHTML);
            this.scheduleAutoSave();
        });

        // Font size controls
        const applyFontSizePx = (px) => {
            this.restoreSelection();
            const sel = window.getSelection();
            if (sel && !sel.isCollapsed) {
                const span = document.createElement('span');
                span.style.fontSize = px + 'px';
                try {
                    const range = sel.getRangeAt(0);
                    span.appendChild(range.extractContents());
                    range.insertNode(span);
                } catch (err) {
                    this.chapter.pageSettings.fontSizePx = px;
                    this.applyPageLayout();
                }
            } else {
                this.chapter.pageSettings.fontSizePx = px;
                this.applyPageLayout();
            }
            document.getElementById('tb-font-size').value = String(px);
            this.scheduleAutoSave();
        };

        document.getElementById('tb-font-size').addEventListener('change', (e) => {
            applyFontSizePx(Number(e.target.value) || 16);
        });
        document.getElementById('tb-font-inc').addEventListener('mousedown', (e) => {
            e.preventDefault();
            const cur = Number(document.getElementById('tb-font-size').value) || 16;
            applyFontSizePx(Math.min(32, cur + 2));
        });
        document.getElementById('tb-font-dec').addEventListener('mousedown', (e) => {
            e.preventDefault();
            const cur = Number(document.getElementById('tb-font-size').value) || 16;
            applyFontSizePx(Math.max(12, cur - 2));
        });

        // Font color & highlight color (preserve selection!)
        const foreInput = document.getElementById('tb-fore-color');
        foreInput.addEventListener('mousedown', () => this.saveSelection());
        foreInput.addEventListener('input', (e) => {
            this.restoreSelection();
            document.execCommand('foreColor', false, e.target.value);
            this.scheduleAutoSave();
        });

        const hiliteInput = document.getElementById('tb-hilite-color');
        hiliteInput.addEventListener('mousedown', () => this.saveSelection());
        hiliteInput.addEventListener('input', (e) => {
            this.restoreSelection();
            if (!document.execCommand('hiliteColor', false, e.target.value)) {
                document.execCommand('backColor', false, e.target.value);
            }
            this.scheduleAutoSave();
        });

        // Undo / Redo using custom JS stacks
        document.getElementById('tb-undo-btn').addEventListener('mousedown', (e) => {
            e.preventDefault();
            if (this.undoStack.length > 1) {
                const current = this.undoStack.pop();
                this.redoStack.push(current);
                editable.innerHTML = this.undoStack[this.undoStack.length - 1];
                document.getElementById('editor-word-count').textContent = 'Words: ' + this.countWords(editable.innerHTML);
                this.scheduleAutoSave();
            }
        });
        document.getElementById('tb-redo-btn').addEventListener('mousedown', (e) => {
            e.preventDefault();
            if (this.redoStack.length > 0) {
                const next = this.redoStack.pop();
                this.undoStack.push(next);
                editable.innerHTML = next;
                document.getElementById('editor-word-count').textContent = 'Words: ' + this.countWords(editable.innerHTML);
                this.scheduleAutoSave();
            }
        });

        // Insert Page Break
        document.getElementById('tb-pagebreak-btn').addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.restoreSelection();
            document.execCommand('insertHTML', false, '<div class="page-break" contenteditable="false">— Page Break —</div><p><br></p>');
            this.pushUndoSnapshot(editable.innerHTML);
            this.scheduleAutoSave();
        });

        // Page Settings live updates (never loses written content!)
        const updateSettingsFromPanel = () => {
            const ps = this.chapter.pageSettings;
            ps.pageSize = document.getElementById('ps-page-size').value;
            document.getElementById('ps-custom-dims').classList.toggle('hidden', ps.pageSize !== 'Custom');
            ps.customWidthMm = Number(document.getElementById('ps-custom-w').value) || 210;
            ps.customHeightMm = Number(document.getElementById('ps-custom-h').value) || 297;
            ps.marginTopMm = Number(document.getElementById('ps-m-top').value) || 25;
            ps.marginBottomMm = Number(document.getElementById('ps-m-bottom').value) || 25;
            ps.marginLeftMm = Number(document.getElementById('ps-m-left').value) || 25;
            ps.marginRightMm = Number(document.getElementById('ps-m-right').value) || 25;
            ps.fontFamily = document.getElementById('ps-font-family').value;
            ps.headerText = document.getElementById('ps-header-text').value;
            ps.headerPosition = document.getElementById('ps-header-pos').value;
            ps.footerText = document.getElementById('ps-footer-text').value;
            ps.footerPosition = document.getElementById('ps-footer-pos').value;
            ps.showPageNumbers = document.getElementById('ps-page-numbers').checked;
            this.applyPageLayout();
            this.scheduleAutoSave();
        };

        [
            'ps-page-size', 'ps-custom-w', 'ps-custom-h',
            'ps-m-top', 'ps-m-bottom', 'ps-m-left', 'ps-m-right',
            'ps-font-family', 'ps-header-text', 'ps-header-pos',
            'ps-footer-text', 'ps-footer-pos', 'ps-page-numbers'
        ].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', updateSettingsFromPanel);
            if (el) el.addEventListener('change', updateSettingsFromPanel);
        });

        // Novel / Chapter selectors & DLL Prev/Next
        document.getElementById('editor-novel-select').addEventListener('change', async (e) => {
            await this.saveNow();
            App.navigate('editor', { novelId: e.target.value, chapterId: null });
        });
        document.getElementById('editor-chapter-select').addEventListener('change', async (e) => {
            await this.saveNow();
            App.navigate('editor', { novelId: this.novel.id, chapterId: e.target.value });
        });
        document.getElementById('dll-prev-ch-btn').addEventListener('click', async () => {
            if (this.chapter.prevChapterId) {
                await this.saveNow();
                App.navigate('editor', { novelId: this.novel.id, chapterId: this.chapter.prevChapterId });
            }
        });
        document.getElementById('dll-next-ch-btn').addEventListener('click', async () => {
            if (this.chapter.nextChapterId) {
                await this.saveNow();
                App.navigate('editor', { novelId: this.novel.id, chapterId: this.chapter.nextChapterId });
            }
        });
        document.getElementById('editor-manual-save-btn').addEventListener('click', () => this.saveNow());
    },

    scheduleAutoSave() {
        const statusEl = document.getElementById('editor-save-status');
        if (statusEl) {
            statusEl.textContent = 'Unsaved changes...';
            statusEl.className = 'save-status saving';
        }
        clearTimeout(this.autoSaveTimer);
        this.autoSaveTimer = setTimeout(() => this.saveNow(), 900);
    },

    async saveNow() {
        clearTimeout(this.autoSaveTimer);
        const editable = document.getElementById('manuscript-editable');
        const statusEl = document.getElementById('editor-save-status');
        if (!editable || !this.novel || !this.chapter) return;

        if (statusEl) {
            statusEl.textContent = 'Saving...';
            statusEl.className = 'save-status saving';
        }

        try {
            const updated = await Api.updateChapter(this.novel.id, this.chapter.id, {
                content: editable.innerHTML,
                pageSettings: this.chapter.pageSettings
            });
            this.chapter = updated;
            document.getElementById('editor-word-count').textContent = 'Words: ' + updated.wordCount;
            if (statusEl) {
                statusEl.textContent = 'Saved';
                statusEl.className = 'save-status';
            }
        } catch (err) {
            if (statusEl) {
                statusEl.textContent = 'Error saving';
                statusEl.className = 'save-status error';
            }
        }
    }
};
