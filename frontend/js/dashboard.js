// Dashboard View — live figures computed from C++ SLL, DLL, and CLL
const DashboardView = {
    async render() {
        const container = document.getElementById('page-content');
        try {
            const data = await Api.getDashboard();
            const recent = data.recentlyEditedNovels || [];

            let recentHtml = '';
            if (recent.length === 0) {
                recentHtml = `
                    <div class="empty-state">
                        <h3>Your writing desk is waiting</h3>
                        <p>Create your first novel or capture a creative spark in the Idea Vault to begin.</p>
                        <div style="margin-top: 14px; display:flex; gap:10px; justify-content:center;">
                            <button class="btn btn-primary" onclick="NovelsView.openCreateModal()">+ New Novel</button>
                            <button class="btn" onclick="App.navigate('ideas')">Open Idea Vault</button>
                        </div>
                    </div>
                `;
            } else {
                recentHtml = `<ul class="recent-list">` + recent.map(n => `
                    <li class="recent-item">
                        <div>
                            <div class="recent-title">${App.escapeHtml(n.name)}</div>
                            <div class="recent-meta">
                                <span class="${App.statusBadgeClass(n.writingStatus)}">${App.escapeHtml(n.writingStatus)}</span>
                                &middot; ${n.chapterCount} chapter${n.chapterCount === 1 ? '' : 's'}
                                &middot; ${n.totalWordCount || 0} words
                                &middot; Modified ${App.formatDate(n.lastModified)}
                            </div>
                        </div>
                        <button class="btn btn-sm" onclick="App.navigate('novel-detail', { novelId: '${App.escapeHtml(n.id)}' })">Open</button>
                    </li>
                `).join('') + `</ul>`;
            }

            container.innerHTML = `
                <div class="view-header">
                    <div>
                        <h2>Author Studio Dashboard</h2>
                        <p class="view-subtitle">Live overview from your C++ Singly, Doubly, and Circular Linked Lists.</p>
                    </div>
                    <div style="display:flex; gap:10px;">
                        <button class="btn btn-primary" onclick="NovelsView.openCreateModal()">+ Add Novel</button>
                        <button class="btn" onclick="App.navigate('ideas')">+ Add Idea</button>
                    </div>
                </div>

                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-label">Total Novels (SLL)</div>
                        <div class="stat-value" id="stat-total-novels">${data.totalNovels}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-label">Total Chapters (DLL)</div>
                        <div class="stat-value" id="stat-total-chapters">${data.totalChapters}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-label">Total Ideas (CLL)</div>
                        <div class="stat-value" id="stat-total-ideas">${data.totalIdeas}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-label">Currently Writing</div>
                        <div class="stat-value" id="stat-currently-writing">${data.currentlyWriting}</div>
                    </div>
                </div>

                <div class="dashboard-split">
                    <div class="panel">
                        <h3 style="margin-bottom: 12px;">Recently Edited Novels</h3>
                        ${recentHtml}
                    </div>
                    <div class="panel">
                        <h3 style="margin-bottom: 12px;">Quick Actions</h3>
                        <div style="display:flex; flex-direction:column; gap:10px;">
                            <button class="btn" onclick="App.navigate('novels')">Browse All Novels</button>
                            <button class="btn" onclick="App.navigate('editor')">Open Manuscript Workspace</button>
                            <button class="btn" onclick="App.navigate('ideas')">Cycle Idea Vault (CLL)</button>
                            <button class="btn" onclick="App.navigate('backup')">Backup &amp; Export Library</button>
                        </div>
                    </div>
                </div>
            `;
        } catch (err) {
            container.innerHTML = `<div class="status-banner error">Failed to load dashboard: ${App.escapeHtml(err.message)}</div>`;
        }
    }
};
