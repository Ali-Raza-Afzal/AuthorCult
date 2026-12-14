// Backup, Restore & Export Center View
const BackupView = {
    async downloadCompleteZipBackup() {
        const statusEl = document.getElementById('backup-status-area');
        try {
            statusEl.innerHTML = '<div class="status-banner">Packaging complete library &amp; PDF attachments...</div>';
            const library = await Api.exportLibrary();
            const jsonText = JSON.stringify(library, null, 2);
            const zipFiles = [
                { name: 'authorcult_data.json', content: jsonText }
            ];

            const seenUrls = new Set();
            let pdfCount = 0;
            for (const nov of (library.novels || [])) {
                for (const ch of (nov.chapters || [])) {
                    if (ch.pdfUrl && ch.pdfUrl.startsWith('/uploads/chapters/') && !seenUrls.has(ch.pdfUrl)) {
                        seenUrls.add(ch.pdfUrl);
                        const res = await fetch(Api.getChapterPdfUrl(nov.id, ch.id, false));
                        if (!res.ok) {
                            throw new Error(`Missing PDF attachment for chapter "${ch.title}" (${ch.pdfFileName || ch.pdfUrl}).`);
                        }
                        const buf = await res.arrayBuffer();
                        zipFiles.push({
                            name: ch.pdfUrl.replace(/^\/+/, ''), // "uploads/chapters/..."
                            content: new Uint8Array(buf)
                        });
                        pdfCount++;
                    }
                }
            }

            const blob = AuthorCultZip.createZipBlob(zipFiles);
            const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `AuthorCult_Complete_Backup_${stamp}.zip`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 5000);

            statusEl.innerHTML = `<div class="status-banner">Complete backup downloaded (.zip) with ${pdfCount} attached PDF(s).</div>`;
        } catch (err) {
            statusEl.innerHTML = `<div class="status-banner error">Complete backup failed: ${App.escapeHtml(err.message)}</div>`;
        }
    },

    async render() {
        const container = document.getElementById('page-content');
        try {
            const backups = await Api.listBackups();
            container.innerHTML = `
                <div class="view-header">
                    <div>
                        <h2>Backup &amp; Export</h2>
                        <p class="view-subtitle">Complete local backups (metadata + original PDF attachments), restoration, and DOCX / PDF manuscript exports.</p>
                    </div>
                </div>

                <div class="panel">
                    <h3>Complete Library Backup &amp; Local Snapshots</h3>
                    <p style="color:var(--text-chocolate); font-size:0.9rem;">
                        Complete backups preserve all novels (SLL), chapters (DLL), ideas (CLL), associations, rich-text formatting, page settings, cover references, <strong>and all original chapter PDF files</strong>.
                    </p>
                    <div style="display:flex; flex-wrap:wrap; gap:10px; margin-bottom:18px;">
                        <button class="btn btn-primary" id="download-zip-backup-btn">Download Complete Backup (.zip with PDFs)</button>
                        <button class="btn" id="create-backup-btn">Create Timestamped Snapshot in backups/</button>
                        <a class="btn" href="/api/library/export" download="AuthorCult_Metadata_Only.json">Download Metadata Only (.json)</a>
                    </div>
                    <div id="backup-status-area"></div>

                    <h4>Saved Snapshots in <code>backups/</code> (${backups.length})</h4>
                    ${backups.length === 0 ? '<p style="color:var(--text-muted);">No manual backups created yet.</p>' : `
                        <ul class="recent-list">
                            ${backups.map(b => `
                                <li class="recent-item">
                                    <span><code>${App.escapeHtml(b.filename)}</code></span>
                                    <a class="btn btn-sm" href="/api/backups/download/${encodeURIComponent(b.filename)}" download>Download JSON</a>
                                </li>
                            `).join('')}
                        </ul>
                    `}
                </div>

                <div class="panel">
                    <h3>Restore from Backup (.zip or .json)</h3>
                    <p style="color:var(--text-chocolate); font-size:0.9rem;">
                        Restoring validates the backup, automatically saves a safety backup of your current data &amp; PDFs first, restores all attached PDFs to <code>uploads/chapters/</code>, and reconstructs all C++ linked lists.
                    </p>
                    <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
                        <input type="file" id="restore-file-input" accept=".zip,.json" class="form-control" style="max-width:340px;">
                        <button class="btn btn-danger" id="restore-backup-btn">Validate &amp; Restore Backup</button>
                    </div>
                    <div id="restore-status-area" style="margin-top:12px;"></div>
                </div>

                <div class="panel">
                    <h3>Complete Library Export (DOCX &amp; PDF)</h3>
                    <p style="color:var(--text-chocolate); font-size:0.9rem;">
                        For PDF export, your browser print dialog will open — select <strong>Save as PDF</strong> as the destination.
                    </p>
                    <div style="display:flex; flex-wrap:wrap; gap:10px;">
                        <button class="btn btn-primary" onclick="ExportManager.exportLibraryDocx()">Export Complete Library (.docx)</button>
                        <button class="btn" onclick="ExportManager.exportLibraryPdf()">Export Complete Library (Save as PDF)</button>
                        <button class="btn" onclick="ExportManager.exportIdeasDocx()">Export All Ideas (.docx)</button>
                        <button class="btn" onclick="ExportManager.exportIdeasPdf()">Export All Ideas (PDF)</button>
                    </div>
                </div>
            `;

            document.getElementById('download-zip-backup-btn').addEventListener('click', () => {
                this.downloadCompleteZipBackup();
            });

            document.getElementById('create-backup-btn').addEventListener('click', async () => {
                const res = await Api.createBackup();
                document.getElementById('backup-status-area').innerHTML =
                    `<div class="status-banner">Snapshot created in backups/: <strong>${App.escapeHtml(res.filename)}</strong> (with attached PDFs copied to matching <code>_uploads/</code> folder).</div>`;
                setTimeout(() => this.render(), 800);
            });

            document.getElementById('restore-backup-btn').addEventListener('click', async () => {
                const fileInput = document.getElementById('restore-file-input');
                const statusEl = document.getElementById('restore-status-area');
                const file = fileInput.files[0];
                if (!file) {
                    statusEl.innerHTML = `<div class="status-banner error">Please choose a .zip or .json backup file first.</div>`;
                    return;
                }
                const ext = (file.name.split('.').pop() || '').toLowerCase();

                try {
                    let parsed = null;
                    let zipEntries = null;
                    let pdfEntries = [];

                    if (ext === 'zip') {
                        statusEl.innerHTML = '<div class="status-banner">Validating .zip backup archive...</div>';
                        const buf = await file.arrayBuffer();
                        zipEntries = await AuthorCultZip.unzipAllBytes(buf);
                        const jsonBytes = zipEntries['authorcult_data.json'];
                        if (!jsonBytes) {
                            statusEl.innerHTML = `<div class="status-banner error">Validation failed: authorcult_data.json missing from .zip backup.</div>`;
                            return;
                        }
                        const text = new TextDecoder('utf-8').decode(jsonBytes);
                        parsed = JSON.parse(text);
                        pdfEntries = Object.keys(zipEntries).filter(k => k.startsWith('uploads/chapters/') && k.toLowerCase().endsWith('.pdf'));
                    } else if (ext === 'json') {
                        const text = await file.text();
                        parsed = JSON.parse(text);
                    } else {
                        statusEl.innerHTML = `<div class="status-banner error">Unsupported backup format (.${App.escapeHtml(ext)}). Use .zip or .json.</div>`;
                        return;
                    }

                    if (!parsed || !Array.isArray(parsed.novels) || !Array.isArray(parsed.ideas)) {
                        statusEl.innerHTML = `<div class="status-banner error">Validation failed: Not a valid AuthorCult backup file.</div>`;
                        return;
                    }

                    const ok = confirm(
                        `Restore backup containing ${parsed.novels.length} novel(s), ${parsed.ideas.length} idea(s), and ${pdfEntries.length} PDF attachment(s)?\n` +
                        `Your current library will be backed up automatically before replacement.`
                    );
                    if (!ok) return;

                    statusEl.innerHTML = '<div class="status-banner">Restoring library metadata &amp; creating safety backup...</div>';
                    const res = await Api.restoreBackup(parsed);

                    // Restore PDF files from ZIP into uploads/chapters/
                    if (zipEntries && pdfEntries.length > 0) {
                        statusEl.innerHTML = `<div class="status-banner">Restoring ${pdfEntries.length} PDF attachment(s)...</div>`;
                        for (const entryPath of pdfEntries) {
                            await Api.restoreBackupFile('/' + entryPath, zipEntries[entryPath]);
                        }
                    }

                    // Verify every chapter's PDF attachment points to an existing file on disk
                    const verification = await Api.verifyAttachments();
                    let verifyMsg = '';
                    if (verification.totalWithPdf > 0) {
                        if (verification.missing && verification.missing.length > 0) {
                            const names = verification.missing.map(m => m.pdfFileName || m.chapterTitle).join(', ');
                            verifyMsg = `<br><strong style="color:var(--accent-burgundy);">Warning:</strong> ${verification.verified}/${verification.totalWithPdf} PDF(s) verified on disk. Missing: ${App.escapeHtml(names)}.`;
                        } else {
                            verifyMsg = `<br>Verified all <strong>${verification.verified}</strong> PDF attachment(s) on disk.`;
                        }
                    }

                    statusEl.innerHTML = `<div class="status-banner">
                        Restored ${res.totalNovels} novel(s), ${res.totalChapters} chapter(s), and ${res.totalIdeas} idea(s).
                        Safety backup saved as <code>${App.escapeHtml(res.safetyBackup)}</code>.${verifyMsg}
                    </div>`;
                } catch (err) {
                    statusEl.innerHTML = `<div class="status-banner error">Restore failed: ${App.escapeHtml(err.message)}</div>`;
                }
            });
        } catch (err) {
            container.innerHTML = `<div class="status-banner error">Failed to load backup center: ${App.escapeHtml(err.message)}</div>`;
        }
    }
};
