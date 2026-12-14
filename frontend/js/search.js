// Global Search View — queries C++ linear traversal across SLL, DLL, and CLL
const SearchView = {
    async render(query) {
        App.setActiveNav('');
        const container = document.getElementById('page-content');
        container.innerHTML = '<div class="panel">Searching linked lists...</div>';

        try {
            const res = await Api.search(query);
            const novels = res.novels || [];
            const chapters = res.chapters || [];
            const ideas = res.ideas || [];
            const total = novels.length + chapters.length + ideas.length;

            if (total === 0) {
                container.innerHTML = `
                    <div class="view-header">
                        <div>
                            <h2>Search Results for "${App.escapeHtml(query)}"</h2>
                            <p class="view-subtitle">Linear traversal across Novel SLL, Chapter DLLs, and Idea CLL.</p>
                        </div>
                    </div>
                    <div class="empty-state">
                        <h3>No matching records found</h3>
                        <p>Try another keyword from a novel title, chapter prose, or idea tag.</p>
                    </div>
                `;
                return;
            }

            container.innerHTML = `
                <div class="view-header">
                    <div>
                        <h2>Search Results for "${App.escapeHtml(query)}"</h2>
                        <p class="view-subtitle">${total} match${total === 1 ? '' : 'es'} found via C++ linked-list traversal.</p>
                    </div>
                </div>

                <div class="panel">
                    <h3>Novels (${novels.length})</h3>
                    ${novels.length === 0 ? '<p style="color:var(--text-muted);">No matching novels.</p>' : novels.map(n => `
                        <div class="recent-item">
                            <div>
                                <div class="recent-title">${App.escapeHtml(n.name)}</div>
                                <div class="recent-meta">${App.escapeHtml(n.genre || 'Uncategorized')} &middot; ${App.escapeHtml(n.description)}</div>
                            </div>
                            <button class="btn btn-sm" onclick="App.navigate('novel-detail', { novelId: '${App.escapeHtml(n.id)}' })">Open Novel</button>
                        </div>
                    `).join('')}
                </div>

                <div class="panel">
                    <h3>Chapters (${chapters.length})</h3>
                    ${chapters.length === 0 ? '<p style="color:var(--text-muted);">No matching chapters.</p>' : chapters.map(c => `
                        <div class="recent-item">
                            <div>
                                <div class="recent-title">Chapter ${c.chapterNumber}: ${App.escapeHtml(c.title)}</div>
                                <div class="recent-meta">In <em>${App.escapeHtml(c.novelName)}</em> &middot; ${App.escapeHtml(c.description)}</div>
                            </div>
                            <button class="btn btn-sm btn-primary" onclick="App.navigate('editor', { novelId: '${App.escapeHtml(c.novelId)}', chapterId: '${App.escapeHtml(c.chapterId)}' })">Open in Editor</button>
                        </div>
                    `).join('')}
                </div>

                <div class="panel">
                    <h3>Ideas (${ideas.length})</h3>
                    ${ideas.length === 0 ? '<p style="color:var(--text-muted);">No matching ideas.</p>' : ideas.map(i => `
                        <div class="recent-item">
                            <div>
                                <div class="recent-title">${App.escapeHtml(i.title)}</div>
                                <div class="recent-meta">${App.escapeHtml(i.category)} &middot; Tags: ${App.escapeHtml(i.tags || 'none')}</div>
                            </div>
                            <button class="btn btn-sm" onclick="IdeasView.openAt('${App.escapeHtml(i.id)}')">View in Vault</button>
                        </div>
                    `).join('')}
                </div>
            `;
        } catch (err) {
            container.innerHTML = `<div class="status-banner error">Search failed: ${App.escapeHtml(err.message)}</div>`;
        }
    }
};
