// Novel Management Module — backed by C++ Singly Linked List (NovelList)
const NovelsView = {
    cachedNovels: [],

    async renderList() {
        const container = document.getElementById('page-content');
        try {
            const novels = await Api.getNovels();
            this.cachedNovels = novels;

            let gridHtml = '';
            if (novels.length === 0) {
                gridHtml = `
                    <div class="empty-state">
                        <h3>No novels in your studio yet</h3>
                        <p>Add your first novel to initialize a node in the C++ Singly Linked List.</p>
                        <button class="btn btn-primary" style="margin-top:12px;" onclick="NovelsView.openCreateModal()">+ Create First Novel</button>
                    </div>
                `;
            } else {
                gridHtml = `<div class="novels-grid" id="novels-grid">` + novels.map(n => this.renderNovelCard(n)).join('') + `</div>`;
            }

            container.innerHTML = `
                <div class="view-header">
                    <div>
                        <h2>My Novels</h2>
                        <p class="view-subtitle">Managed by a C++ Singly Linked List (${novels.length} novel${novels.length === 1 ? '' : 's'}).</p>
                    </div>
                    <div style="display:flex; gap:10px; align-items:center;">
                        <input type="search" id="novel-filter-input" class="form-control" placeholder="Filter novels..." style="width:200px;">
                        <button class="btn btn-primary" onclick="NovelsView.openCreateModal()">+ New Novel</button>
                    </div>
                </div>
                ${gridHtml}
            `;

            const filterInput = document.getElementById('novel-filter-input');
            if (filterInput) {
                filterInput.addEventListener('input', (e) => {
                    const q = e.target.value.toLowerCase();
                    const filtered = this.cachedNovels.filter(n =>
                        (n.name || '').toLowerCase().includes(q) ||
                        (n.genre || '').toLowerCase().includes(q) ||
                        (n.description || '').toLowerCase().includes(q)
                    );
                    const grid = document.getElementById('novels-grid');
                    if (grid) {
                        grid.innerHTML = filtered.map(n => this.renderNovelCard(n)).join('');
                    }
                });
            }
        } catch (err) {
            container.innerHTML = `<div class="status-banner error">Failed to load novels: ${App.escapeHtml(err.message)}</div>`;
        }
    },

    renderNovelCard(n) {
        const coverHtml = n.coverImage
            ? `<img src="${n.coverImage}" alt="${App.escapeHtml(n.name)} cover">`
            : `<span>No Cover Image</span>`;
        return `
            <article class="novel-card">
                <div class="novel-cover">${coverHtml}</div>
                <div class="novel-card-body">
                    <h3 class="novel-card-title">${App.escapeHtml(n.name)}</h3>
                    <div class="novel-card-meta">
                        <span class="${App.statusBadgeClass(n.writingStatus)}">${App.escapeHtml(n.writingStatus)}</span>
                        <span>${App.escapeHtml(n.genre || 'General')}</span>
                        <span>&middot; ${n.chapterCount} ch.</span>
                    </div>
                    <p class="novel-card-desc">${App.escapeHtml(n.description || 'No synopsis added yet.')}</p>
                </div>
                <div class="novel-card-actions">
                    <button class="btn btn-sm btn-primary" onclick="App.navigate('novel-detail', { novelId: '${App.escapeHtml(n.id)}' })">Open Novel</button>
                    <div style="display:flex; gap:6px;">
                        <button class="btn btn-sm" onclick="NovelsView.openEditModal('${App.escapeHtml(n.id)}')">Edit</button>
                        <button class="btn btn-sm btn-danger" onclick="NovelsView.deleteNovel('${App.escapeHtml(n.id)}', '${App.escapeHtml(n.name)}')">Delete</button>
                    </div>
                </div>
            </article>
        `;
    },

    async renderDetail(novelId) {
        const container = document.getElementById('page-content');
        if (!novelId) {
            this.renderList();
            return;
        }
        App.activeNovelId = novelId;

        try {
            const novel = await Api.getNovel(novelId);
            const chapters = novel.chapters || [];
            const assocIdeas = novel.associatedIdeas || [];

            const coverHtml = novel.coverImage
                ? `<img src="${novel.coverImage}" alt="Cover" style="width:160px; height:220px; object-fit:cover; border:1px solid var(--border-thin); border-radius:4px;">`
                : `<div style="width:160px; height:220px; background:var(--bg-sidebar); border:1px solid var(--border-thin); border-radius:4px; display:flex; align-items:center; justify-content:center; color:var(--text-muted); font-style:italic;">No Cover</div>`;

            const firstChapterId = chapters.length > 0 ? chapters[0].id : null;

            container.innerHTML = `
                <div class="view-header">
                    <div>
                        <button class="btn btn-sm" onclick="App.navigate('novels')" style="margin-bottom:8px;">&larr; Back to My Novels</button>
                        <h2>${App.escapeHtml(novel.name)}</h2>
                        <p class="view-subtitle">
                            <span class="${App.statusBadgeClass(novel.writingStatus)}">${App.escapeHtml(novel.writingStatus)}</span>
                            &middot; ${App.escapeHtml(novel.genre || 'Unspecified Genre')}
                            &middot; ${novel.chapterCount} Chapter${novel.chapterCount === 1 ? '' : 's'}
                            &middot; ${novel.totalWordCount || 0} Words
                        </p>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:8px;">
                        ${firstChapterId ? `<button class="btn btn-primary" onclick="App.navigate('editor', { novelId: '${App.escapeHtml(novel.id)}', chapterId: '${App.escapeHtml(firstChapterId)}' })">Enter Manuscript Editor</button>` : ''}
                        <button class="btn" onclick="ExportManager.previewNovelManuscript('${App.escapeHtml(novel.id)}')">Full Manuscript Preview</button>
                        <button class="btn" onclick="ExportManager.exportNovelDocx('${App.escapeHtml(novel.id)}')">Export DOCX</button>
                        <button class="btn" onclick="ExportManager.exportNovelPdf('${App.escapeHtml(novel.id)}')">Export PDF</button>
                        <button class="btn" onclick="NovelsView.openEditModal('${App.escapeHtml(novel.id)}')">Edit Details</button>
                    </div>
                </div>

                <div class="panel" style="display:flex; flex-wrap:wrap; gap:24px;">
                    <div>
                        ${coverHtml}
                        <div style="margin-top:8px;">
                            <label class="btn btn-sm" style="width:160px; cursor:pointer;">
                                Change Cover
                                <input type="file" id="novel-cover-input" accept="image/*" style="display:none;">
                            </label>
                        </div>
                    </div>
                    <div style="flex:1; min-width:260px;">
                        <p><strong>Description:</strong> ${App.escapeHtml(novel.description || '—')}</p>
                        <p><strong>Start Date:</strong> ${App.escapeHtml(novel.startDate || '—')} &nbsp;|&nbsp; <strong>Completion Date:</strong> ${App.escapeHtml(novel.completionDate || '—')}</p>
                        <p><strong>Rough Ideas / General Notes:</strong></p>
                        <div style="background:var(--bg-parchment); padding:10px 12px; border:1px solid var(--border-delicate); border-radius:4px; white-space:pre-wrap;">${App.escapeHtml(novel.roughIdeas || 'No rough notes yet.')}</div>
                    </div>
                </div>

                <div id="novel-chapters-section" class="panel" style="margin-top:20px;"></div>

                <div class="panel" style="margin-top:20px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                        <h3 style="margin:0;">Associated Ideas (${assocIdeas.length})</h3>
                        <button class="btn btn-sm" onclick="NovelsView.openAssociateIdeaModal('${App.escapeHtml(novel.id)}')">+ Link Idea from Vault</button>
                    </div>
                    ${assocIdeas.length === 0 ? '<p style="color:var(--text-muted);">No ideas linked to this novel yet.</p>' : assocIdeas.map(idea => `
                        <div class="recent-item">
                            <div>
                                <div class="recent-title">${App.escapeHtml(idea.title)} <span class="badge">${App.escapeHtml(idea.category)}</span></div>
                                <div class="recent-meta">${App.escapeHtml(idea.description)}</div>
                            </div>
                            <button class="btn btn-sm btn-danger" onclick="NovelsView.unlinkIdea('${App.escapeHtml(idea.id)}', '${App.escapeHtml(novel.id)}')">Unlink</button>
                        </div>
                    `).join('')}
                </div>
            `;

            // Cover image upload handler
            document.getElementById('novel-cover-input').addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = async () => {
                    await Api.uploadCover(novel.id, reader.result);
                    this.renderDetail(novel.id);
                };
                reader.readAsDataURL(file);
            });

            // Render Chapters DLL section
            ChaptersView.renderInNovel(novel, chapters);
        } catch (err) {
            container.innerHTML = `<div class="status-banner error">Failed to load novel details: ${App.escapeHtml(err.message)}</div>`;
        }
    },

    openCreateModal() {
        this.openNovelFormModal(null);
    },

    async openEditModal(novelId) {
        const novel = await Api.getNovel(novelId);
        this.openNovelFormModal(novel);
    },

    openNovelFormModal(novel) {
        const isEdit = !!novel;
        const n = novel || {
            name: '', genre: '', description: '', startDate: '', completionDate: '',
            writingStatus: 'Planning', roughIdeas: ''
        };
        App.openModal(isEdit ? 'Edit Novel' : 'Add New Novel', `
            <form id="novel-form" class="form-grid">
                <div class="form-group full-width">
                    <label>Novel Name *</label>
                    <input type="text" name="name" class="form-control" required value="${App.escapeHtml(n.name)}">
                </div>
                <div class="form-group">
                    <label>Genre</label>
                    <input type="text" name="genre" class="form-control" value="${App.escapeHtml(n.genre)}" placeholder="e.g., Literary Fiction, Historical">
                </div>
                <div class="form-group">
                    <label>Writing Status</label>
                    <select name="writingStatus" class="form-control">
                        <option value="Planning" ${n.writingStatus === 'Planning' ? 'selected' : ''}>Planning</option>
                        <option value="Currently Writing" ${n.writingStatus === 'Currently Writing' ? 'selected' : ''}>Currently Writing</option>
                        <option value="Completed" ${n.writingStatus === 'Completed' ? 'selected' : ''}>Completed</option>
                        <option value="On Hold" ${n.writingStatus === 'On Hold' ? 'selected' : ''}>On Hold</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Start Date</label>
                    <input type="date" name="startDate" class="form-control" value="${App.escapeHtml(n.startDate)}">
                </div>
                <div class="form-group">
                    <label>Completion Date</label>
                    <input type="date" name="completionDate" class="form-control" value="${App.escapeHtml(n.completionDate)}">
                </div>
                <div class="form-group full-width">
                    <label>Description / Synopsis</label>
                    <textarea name="description" class="form-control">${App.escapeHtml(n.description)}</textarea>
                </div>
                <div class="form-group full-width">
                    <label>Rough Ideas / General Notes</label>
                    <textarea name="roughIdeas" class="form-control">${App.escapeHtml(n.roughIdeas)}</textarea>
                </div>
                <div class="modal-footer full-width">
                    <button type="button" class="btn" onclick="App.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Novel'}</button>
                </div>
            </form>
        `);

        document.getElementById('novel-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = {
                name: fd.get('name').trim(),
                genre: fd.get('genre').trim(),
                writingStatus: fd.get('writingStatus'),
                startDate: fd.get('startDate'),
                completionDate: fd.get('completionDate'),
                description: fd.get('description').trim(),
                roughIdeas: fd.get('roughIdeas').trim()
            };
            if (isEdit) {
                await Api.updateNovel(novel.id, payload);
                App.closeModal();
                if (App.currentView === 'novel-detail') this.renderDetail(novel.id);
                else this.renderList();
            } else {
                const created = await Api.createNovel(payload);
                App.closeModal();
                App.navigate('novel-detail', { novelId: created.id });
            }
        });
    },

    async deleteNovel(novelId, name) {
        if (!confirm(`Delete "${name}" and all of its chapters? This removes the node from the Novel Singly Linked List.`)) {
            return;
        }
        await Api.deleteNovel(novelId);
        this.renderList();
    },

    async openAssociateIdeaModal(novelId) {
        const allIdeas = await Api.getIdeas();
        if (allIdeas.length === 0) {
            App.openModal('Link Idea', `<p>Your Idea Vault is currently empty. Add ideas in the Idea Vault first.</p>`);
            return;
        }
        App.openModal('Link Idea from Idea Vault', `
            <div style="display:flex; flex-direction:column; gap:10px;">
                ${allIdeas.map(i => `
                    <div class="recent-item">
                        <div>
                            <div class="recent-title">${App.escapeHtml(i.title)} <span class="badge">${App.escapeHtml(i.category)}</span></div>
                            <div class="recent-meta">${App.escapeHtml(i.description)}</div>
                        </div>
                        <button class="btn btn-sm btn-primary" onclick="NovelsView.linkIdea('${App.escapeHtml(i.id)}', '${App.escapeHtml(novelId)}')">Associate</button>
                    </div>
                `).join('')}
            </div>
        `);
    },

    async linkIdea(ideaId, novelId) {
        await Api.associateIdea(ideaId, novelId);
        App.closeModal();
        this.renderDetail(novelId);
    },

    async unlinkIdea(ideaId, novelId) {
        await Api.dissociateIdea(ideaId, novelId);
        this.renderDetail(novelId);
    }
};
