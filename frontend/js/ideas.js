// Idea Vault Module — backed by C++ Circular Linked List (IdeaCircularList)
// Preserves the exact 5 user-facing fields: Title, Description, Category, Tags, Date Created.
const IdeasView = {
    allIdeas: [],
    novels: [],
    associations: [],
    activeIdeaId: null,

    async openAt(ideaId) {
        this.activeIdeaId = ideaId;
        App.navigate('ideas');
    },

    async render() {
        const container = document.getElementById('page-content');
        try {
            const [ideas, novels, associations] = await Promise.all([
                Api.getIdeas(),
                Api.getNovels(),
                Api.getAssociations()
            ]);
            this.allIdeas = ideas;
            this.novels = novels;
            this.associations = associations;

            if (ideas.length > 0 && (!this.activeIdeaId || !ideas.find(i => i.id === this.activeIdeaId))) {
                this.activeIdeaId = ideas[0].id;
            }
            if (ideas.length === 0) {
                this.activeIdeaId = null;
            }

            const activeIdea = ideas.find(i => i.id === this.activeIdeaId);

            let spotlightHtml = '';
            if (!activeIdea) {
                spotlightHtml = `
                    <div class="empty-state">
                        <h3>Your Idea Vault is empty</h3>
                        <p>Capture plot twists, character sketches, or dialogue sparks in the Circular Linked List.</p>
                        <button class="btn btn-primary" style="margin-top:12px;" onclick="IdeasView.openCreateModal()">+ Add First Idea</button>
                    </div>
                `;
            } else {
                const linkedNovels = this.getLinkedNovels(activeIdea.id);
                const idx = ideas.findIndex(i => i.id === activeIdea.id) + 1;
                spotlightHtml = `
                    <div class="idea-spotlight">
                        <div class="idea-nav-bar">
                            <div>
                                <span class="badge badge-burgundy">Circular Node ${idx} of ${ideas.length}</span>
                                <span class="badge">${App.escapeHtml(activeIdea.category)}</span>
                            </div>
                            <div style="display:flex; gap:8px;">
                                <button class="btn btn-sm" id="cll-prev-btn">&larr; Previous Idea (CLL)</button>
                                <button class="btn btn-sm btn-primary" id="cll-next-btn">Next Idea (CLL) &rarr;</button>
                            </div>
                        </div>
                        <h3 style="font-size:1.35rem; margin-bottom:8px;">${App.escapeHtml(activeIdea.title)}</h3>
                        <p style="white-space:pre-wrap; margin-bottom:12px;">${App.escapeHtml(activeIdea.description || 'No description.')}</p>
                        <div style="font-size:0.84rem; color:var(--text-chocolate); display:flex; flex-wrap:wrap; gap:14px; align-items:center;">
                            <span><strong>Tags:</strong> ${App.escapeHtml(activeIdea.tags || 'None')}</span>
                            <span><strong>Date Created:</strong> ${App.formatDate(activeIdea.dateCreated)}</span>
                            <span><strong>Associated Novels:</strong> ${linkedNovels.length > 0 ? linkedNovels.map(n => App.escapeHtml(n.name)).join(', ') : 'Independent (Unassociated)'}</span>
                        </div>
                        <div style="margin-top:14px; display:flex; gap:8px;">
                            <button class="btn btn-sm" onclick="IdeasView.openAssociateModal('${App.escapeHtml(activeIdea.id)}')">Associate with Novel</button>
                            <button class="btn btn-sm" onclick="IdeasView.openEditModal('${App.escapeHtml(activeIdea.id)}')">Edit Idea</button>
                            <button class="btn btn-sm btn-danger" onclick="IdeasView.deleteIdea('${App.escapeHtml(activeIdea.id)}', '${App.escapeHtml(activeIdea.title)}')">Delete</button>
                        </div>
                    </div>
                `;
            }

            const listHtml = ideas.length === 0 ? '' : `
                <div class="panel">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                        <h3 style="margin:0;">All Ideas in Circular Linked List (${ideas.length})</h3>
                        <input type="search" id="idea-filter-input" class="form-control" placeholder="Filter ideas or tags..." style="width:220px;">
                    </div>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Title</th>
                                <th>Category</th>
                                <th>Tags</th>
                                <th>Date Created</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody id="ideas-table-body">
                            ${this.renderIdeaRows(ideas)}
                        </tbody>
                    </table>
                </div>
            `;

            container.innerHTML = `
                <div class="view-header">
                    <div>
                        <h2>Idea Vault</h2>
                        <p class="view-subtitle">Managed by a C++ Circular Linked List (Last Node &rarr; First Node).</p>
                    </div>
                    <div style="display:flex; gap:8px;">
                        <button class="btn" onclick="ExportManager.exportIdeasDocx()">Export Ideas (DOCX)</button>
                        <button class="btn" onclick="ExportManager.exportIdeasPdf()">Export Ideas (PDF)</button>
                        <button class="btn btn-primary" onclick="IdeasView.openCreateModal()">+ New Idea</button>
                    </div>
                </div>
                ${spotlightHtml}
                ${listHtml}
            `;

            // Bind genuine C++ CLL Next/Prev endpoints
            const prevBtn = document.getElementById('cll-prev-btn');
            const nextBtn = document.getElementById('cll-next-btn');
            if (prevBtn) {
                prevBtn.addEventListener('click', async () => {
                    const prev = await Api.getPrevIdea(this.activeIdeaId);
                    this.activeIdeaId = prev.id;
                    this.render();
                });
            }
            if (nextBtn) {
                nextBtn.addEventListener('click', async () => {
                    const nxt = await Api.getNextIdea(this.activeIdeaId);
                    this.activeIdeaId = nxt.id;
                    this.render();
                });
            }

            const filterEl = document.getElementById('idea-filter-input');
            if (filterEl) {
                filterEl.addEventListener('input', (e) => {
                    const q = e.target.value.toLowerCase();
                    const filtered = this.allIdeas.filter(i =>
                        (i.title || '').toLowerCase().includes(q) ||
                        (i.description || '').toLowerCase().includes(q) ||
                        (i.tags || '').toLowerCase().includes(q) ||
                        (i.category || '').toLowerCase().includes(q)
                    );
                    document.getElementById('ideas-table-body').innerHTML = this.renderIdeaRows(filtered);
                });
            }
        } catch (err) {
            container.innerHTML = `<div class="status-banner error">Failed to load Idea Vault: ${App.escapeHtml(err.message)}</div>`;
        }
    },

    getLinkedNovels(ideaId) {
        const novelIds = this.associations.filter(a => a.ideaId === ideaId).map(a => a.novelId);
        return this.novels.filter(n => novelIds.includes(n.id));
    },

    renderIdeaRows(ideas) {
        return ideas.map(i => `
            <tr>
                <td><strong>${App.escapeHtml(i.title)}</strong></td>
                <td><span class="badge">${App.escapeHtml(i.category)}</span></td>
                <td>${App.escapeHtml(i.tags || '—')}</td>
                <td>${App.formatDate(i.dateCreated)}</td>
                <td>
                    <div style="display:flex; gap:6px;">
                        <button class="btn btn-sm" onclick="IdeasView.openAt('${App.escapeHtml(i.id)}')">Focus</button>
                        <button class="btn btn-sm" onclick="IdeasView.openEditModal('${App.escapeHtml(i.id)}')">Edit</button>
                        <button class="btn btn-sm btn-danger" onclick="IdeasView.deleteIdea('${App.escapeHtml(i.id)}', '${App.escapeHtml(i.title)}')">Delete</button>
                    </div>
                </td>
            </tr>
        `).join('');
    },

    openCreateModal() {
        this.openIdeaFormModal(null);
    },

    openEditModal(ideaId) {
        const idea = this.allIdeas.find(i => i.id === ideaId);
        if (idea) this.openIdeaFormModal(idea);
    },

    openIdeaFormModal(idea) {
        const isEdit = !!idea;
        const it = idea || { title: '', description: '', category: 'General Idea', tags: '' };
        const defaults = ['Plot Twist', 'Character', 'Dialogue', 'Scene', 'Worldbuilding', 'General Idea'];
        const isCustom = !defaults.includes(it.category);

        App.openModal(isEdit ? 'Edit Idea' : 'New Creative Idea', `
            <form id="idea-form" class="form-grid">
                <div class="form-group full-width">
                    <label>Idea Title *</label>
                    <input type="text" name="title" class="form-control" required value="${App.escapeHtml(it.title)}">
                </div>
                <div class="form-group">
                    <label>Category</label>
                    <select name="categorySelect" id="idea-cat-select" class="form-control">
                        ${defaults.map(c => `<option value="${c}" ${it.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                        <option value="__custom__" ${isCustom ? 'selected' : ''}>Custom Category...</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Custom Category (if selected)</label>
                    <input type="text" name="customCategory" id="idea-cat-custom" class="form-control"
                           value="${isCustom ? App.escapeHtml(it.category) : ''}" placeholder="e.g., Symbolism" ${isCustom ? '' : 'disabled'}>
                </div>
                <div class="form-group full-width">
                    <label>Tags (comma-separated)</label>
                    <input type="text" name="tags" class="form-control" value="${App.escapeHtml(it.tags)}" placeholder="e.g., mystery, motif, act-2">
                </div>
                <div class="form-group full-width">
                    <label>Description</label>
                    <textarea name="description" class="form-control">${App.escapeHtml(it.description)}</textarea>
                </div>
                <div class="modal-footer full-width">
                    <button type="button" class="btn" onclick="App.closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add to Idea Vault'}</button>
                </div>
            </form>
        `);

        const sel = document.getElementById('idea-cat-select');
        const customInput = document.getElementById('idea-cat-custom');
        sel.addEventListener('change', () => {
            customInput.disabled = sel.value !== '__custom__';
        });

        document.getElementById('idea-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const cat = sel.value === '__custom__' ? (fd.get('customCategory').trim() || 'General Idea') : sel.value;
            const payload = {
                title: fd.get('title').trim(),
                category: cat,
                tags: fd.get('tags').trim(),
                description: fd.get('description').trim()
            };
            if (isEdit) {
                await Api.updateIdea(idea.id, payload);
            } else {
                const created = await Api.createIdea(payload);
                this.activeIdeaId = created.id;
            }
            App.closeModal();
            this.render();
        });
    },

    openAssociateModal(ideaId) {
        if (this.novels.length === 0) {
            App.openModal('Associate Idea', '<p>No novels exist yet. Create a novel first.</p>');
            return;
        }
        const linkedIds = this.associations.filter(a => a.ideaId === ideaId).map(a => a.novelId);
        App.openModal('Associate Idea with Novels', `
            <p style="font-size:0.88rem; color:var(--text-chocolate);">Associations are stored separately in C++ IdeaAssociationList, keeping the 5-field Idea model pure.</p>
            <div style="display:flex; flex-direction:column; gap:8px;">
                ${this.novels.map(n => {
                    const isLinked = linkedIds.includes(n.id);
                    return `
                        <div class="recent-item">
                            <div><strong>${App.escapeHtml(n.name)}</strong></div>
                            <button class="btn btn-sm ${isLinked ? 'btn-danger' : 'btn-primary'}"
                                    onclick="IdeasView.toggleAssoc('${App.escapeHtml(ideaId)}', '${App.escapeHtml(n.id)}', ${isLinked})">
                                ${isLinked ? 'Unlink' : 'Link to Novel'}
                            </button>
                        </div>
                    `;
                }).join('')}
            </div>
        `);
    },

    async toggleAssoc(ideaId, novelId, isLinked) {
        if (isLinked) await Api.dissociateIdea(ideaId, novelId);
        else await Api.associateIdea(ideaId, novelId);
        App.closeModal();
        this.render();
    },

    async deleteIdea(ideaId, title) {
        if (!confirm(`Delete idea "${title}" from the Circular Linked List?`)) return;
        await Api.deleteIdea(ideaId);
        this.render();
    }
};
