// Export Manager — DOCX (via local AuthorCultDocx) and PDF (via styled browser Print / Save as PDF)
const ExportManager = {
    sanitizeFilename(name) {
        return (name || 'AuthorCult_Export').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
    },

    triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    },

    async exportChapterDocx(novelId, chapterId) {
        const [novel, ch] = await Promise.all([Api.getNovel(novelId), Api.getChapter(novelId, chapterId)]);
        const blob = AuthorCultDocx.exportSectionsToDocxBlob([{
            heading: novel.name + ' — Chapter ' + ch.chapterNumber + ': ' + ch.title,
            subheading: ch.description || '',
            html: ch.content || '<p></p>'
        }], ch.pageSettings || App.defaultPageSettings);
        const fname = this.sanitizeFilename(novel.name + '_Ch' + ch.chapterNumber + '_' + ch.title) + '.docx';
        this.triggerDownload(blob, fname);
    },

    async exportNovelDocx(novelId) {
        const novel = await Api.getNovel(novelId);
        const chapters = novel.chapters || [];
        const sections = [{
            heading: novel.name,
            subheading: (novel.genre ? novel.genre + ' | ' : '') + novel.writingStatus,
            html: novel.description ? '<p>' + App.escapeHtml(novel.description) + '</p>' : ''
        }];
        chapters.forEach(ch => {
            sections.push({
                pageBreakBefore: true,
                heading: 'Chapter ' + ch.chapterNumber + ': ' + ch.title,
                subheading: ch.description || '',
                html: ch.content || '<p></p>'
            });
        });
        const ps = chapters.length > 0 ? chapters[0].pageSettings : App.defaultPageSettings;
        const blob = AuthorCultDocx.exportSectionsToDocxBlob(sections, ps);
        this.triggerDownload(blob, this.sanitizeFilename(novel.name) + '.docx');
    },

    async exportIdeasDocx() {
        const ideas = await Api.getIdeas();
        const sections = [{
            heading: 'AuthorCult — Idea Vault',
            subheading: 'Exported from Circular Linked List (' + ideas.length + ' ideas)',
            html: ''
        }];
        ideas.forEach((idea, idx) => {
            sections.push({
                heading: (idx + 1) + '. ' + idea.title,
                subheading: 'Category: ' + idea.category + (idea.tags ? ' | Tags: ' + idea.tags : ''),
                html: '<p>' + App.escapeHtml(idea.description || '') + '</p>'
            });
        });
        const blob = AuthorCultDocx.exportSectionsToDocxBlob(sections, App.defaultPageSettings);
        this.triggerDownload(blob, 'AuthorCult_Ideas.docx');
    },

    async exportLibraryDocx() {
        const lib = await Api.exportLibrary();
        const sections = [{
            heading: 'AuthorCult — Complete Library',
            subheading: 'Exported on ' + App.formatDate(lib.exportedAt),
            html: ''
        }];
        (lib.novels || []).forEach(novel => {
            sections.push({
                pageBreakBefore: true,
                heading: 'Novel: ' + novel.name,
                subheading: (novel.genre || 'General') + ' · ' + novel.writingStatus,
                html: novel.description ? '<p>' + App.escapeHtml(novel.description) + '</p>' : ''
            });
            (novel.chapters || []).forEach(ch => {
                sections.push({
                    pageBreakBefore: true,
                    heading: 'Chapter ' + ch.chapterNumber + ': ' + ch.title,
                    subheading: ch.description || '',
                    html: ch.content || '<p></p>'
                });
            });
        });
        if ((lib.ideas || []).length > 0) {
            sections.push({ pageBreakBefore: true, heading: 'Idea Vault', subheading: '', html: '' });
            lib.ideas.forEach((idea, idx) => {
                sections.push({
                    heading: (idx + 1) + '. ' + idea.title,
                    subheading: 'Category: ' + idea.category + (idea.tags ? ' | Tags: ' + idea.tags : ''),
                    html: '<p>' + App.escapeHtml(idea.description || '') + '</p>'
                });
            });
        }
        const blob = AuthorCultDocx.exportSectionsToDocxBlob(sections, App.defaultPageSettings);
        this.triggerDownload(blob, 'AuthorCult_Complete_Library.docx');
    },

    // Inject @page print rules and trigger browser Save-as-PDF
    printHtmlDocument(title, bodyHtml, ps) {
        const settings = ps || App.defaultPageSettings;
        let sizeCss = settings.pageSize || 'A4';
        if (sizeCss === 'Custom') {
            sizeCss = (settings.customWidthMm || 210) + 'mm ' + (settings.customHeightMm || 297) + 'mm';
        }
        let styleTag = document.getElementById('authorcult-dynamic-page-style');
        if (!styleTag) {
            styleTag = document.createElement('style');
            styleTag.id = 'authorcult-dynamic-page-style';
            document.head.appendChild(styleTag);
        }
        styleTag.textContent = `
            @page {
                size: ${sizeCss};
                margin: ${settings.marginTopMm || 25}mm ${settings.marginRightMm || 25}mm ${settings.marginBottomMm || 25}mm ${settings.marginLeftMm || 25}mm;
            }
        `;

        const printContainer = document.getElementById('print-container');
        const headerHtml = settings.headerText
            ? `<div style="text-align:${settings.headerPosition || 'center'}; font-size:10pt; color:#5C493E; border-bottom:1px solid #DDD; padding-bottom:4px; margin-bottom:16px;">${App.escapeHtml(settings.headerText)}</div>`
            : '';
        const footerHtml = (settings.footerText || settings.showPageNumbers)
            ? `<div style="text-align:${settings.footerPosition || 'center'}; font-size:10pt; color:#5C493E; border-top:1px solid #DDD; padding-top:4px; margin-top:20px;">${App.escapeHtml(settings.footerText || '')}</div>`
            : '';

        printContainer.innerHTML = `
            <div style="font-family:${settings.fontFamily || 'Georgia, serif'}; font-size:${settings.fontSizePx || 16}px; color:${settings.fontColor || '#2C1E16'}; text-align:${settings.textAlign || 'left'};">
                ${headerHtml}
                ${bodyHtml}
                ${footerHtml}
            </div>
        `;

        const prevTitle = document.title;
        document.title = title;
        window.print();
        document.title = prevTitle;
    },

    async exportChapterPdf(novelId, chapterId) {
        const [novel, ch] = await Promise.all([Api.getNovel(novelId), Api.getChapter(novelId, chapterId)]);
        const html = `
            <h1>${App.escapeHtml(novel.name)}</h1>
            <h2>Chapter ${ch.chapterNumber}: ${App.escapeHtml(ch.title)}</h2>
            ${ch.content || '<p></p>'}
        `;
        this.printHtmlDocument(this.sanitizeFilename(novel.name + '_Ch' + ch.chapterNumber), html, ch.pageSettings);
    },

    async exportNovelPdf(novelId) {
        const novel = await Api.getNovel(novelId);
        const chapters = novel.chapters || [];
        const body = `
            <h1>${App.escapeHtml(novel.name)}</h1>
            <p><em>${App.escapeHtml(novel.genre || '')} &middot; ${App.escapeHtml(novel.writingStatus)}</em></p>
            <p>${App.escapeHtml(novel.description || '')}</p>
            ${chapters.map(ch => `
                <div class="print-chapter-break">
                    <h2>Chapter ${ch.chapterNumber}: ${App.escapeHtml(ch.title)}</h2>
                    ${ch.content || '<p></p>'}
                </div>
            `).join('')}
        `;
        const ps = chapters.length > 0 ? chapters[0].pageSettings : App.defaultPageSettings;
        this.printHtmlDocument(this.sanitizeFilename(novel.name), body, ps);
    },

    async exportIdeasPdf() {
        const ideas = await Api.getIdeas();
        const body = `
            <h1>AuthorCult — Idea Vault</h1>
            ${ideas.map((idea, idx) => `
                <div style="margin-bottom:18px; border-bottom:1px solid #DDD; padding-bottom:10px;">
                    <h3>${idx + 1}. ${App.escapeHtml(idea.title)} (${App.escapeHtml(idea.category)})</h3>
                    <p>${App.escapeHtml(idea.description || '')}</p>
                    <small>Tags: ${App.escapeHtml(idea.tags || 'None')} | Created: ${App.formatDate(idea.dateCreated)}</small>
                </div>
            `).join('')}
        `;
        this.printHtmlDocument('AuthorCult_Ideas', body, App.defaultPageSettings);
    },

    async exportLibraryPdf() {
        const lib = await Api.exportLibrary();
        let body = `<h1>AuthorCult — Complete Library</h1>`;
        (lib.novels || []).forEach(novel => {
            body += `<div class="print-chapter-break"><h1>${App.escapeHtml(novel.name)}</h1><p>${App.escapeHtml(novel.description || '')}</p></div>`;
            (novel.chapters || []).forEach(ch => {
                body += `<div class="print-chapter-break"><h2>Chapter ${ch.chapterNumber}: ${App.escapeHtml(ch.title)}</h2>${ch.content || ''}</div>`;
            });
        });
        if ((lib.ideas || []).length > 0) {
            body += `<div class="print-chapter-break"><h1>Idea Vault</h1>` +
                lib.ideas.map((i, idx) => `<h3>${idx + 1}. ${App.escapeHtml(i.title)}</h3><p>${App.escapeHtml(i.description || '')}</p>`).join('') +
                `</div>`;
        }
        this.printHtmlDocument('AuthorCult_Complete_Library', body, App.defaultPageSettings);
    },

    async previewNovelManuscript(novelId) {
        const novel = await Api.getNovel(novelId);
        const chapters = novel.chapters || [];
        const body = chapters.length === 0
            ? '<p>No chapters in this novel yet.</p>'
            : chapters.map(ch => `
                <div style="margin-bottom:32px; padding-bottom:24px; border-bottom:2px dashed var(--border-thin);">
                    <h2>Chapter ${ch.chapterNumber}: ${App.escapeHtml(ch.title)}</h2>
                    <div>${ch.content || '<p><em>Empty chapter</em></p>'}</div>
                </div>
            `).join('');

        App.openModal('Combined Manuscript Preview — ' + novel.name, `
            <div style="max-height:60vh; overflow-y:auto; padding:12px; background:#FFFDF8; border:1px solid var(--border-thin); font-family:Georgia, serif;">
                ${body}
            </div>
            <div class="modal-footer">
                <button class="btn" onclick="ExportManager.exportNovelDocx('${App.escapeHtml(novel.id)}')">Export DOCX</button>
                <button class="btn btn-primary" onclick="ExportManager.exportNovelPdf('${App.escapeHtml(novel.id)}')">Save as PDF</button>
            </div>
        `);
    }
};
