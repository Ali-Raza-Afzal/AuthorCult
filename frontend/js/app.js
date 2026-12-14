// AuthorCult Core Application Router, State & Utilities
const App = {
    currentView: 'dashboard',
    activeNovelId: null,
    activeChapterId: null,
    defaultPageSettings: {
        pageSize: 'A4',
        customWidthMm: 210,
        customHeightMm: 297,
        marginTopMm: 25,
        marginBottomMm: 25,
        marginLeftMm: 25,
        marginRightMm: 25,
        headerText: '',
        footerText: '',
        showPageNumbers: true,
        headerPosition: 'center',
        footerPosition: 'center',
        fontFamily: 'Georgia, serif',
        fontSizePx: 16,
        fontColor: '#2C1E16',
        textAlign: 'left'
    },

    init() {
        // Load locally saved default studio page settings if any
        try {
            const saved = localStorage.getItem('authorcult_default_page_settings');
            if (saved) {
                this.defaultPageSettings = Object.assign({}, this.defaultPageSettings, JSON.parse(saved));
            }
        } catch (e) {}

        // Sidebar navigation
        document.querySelectorAll('.nav-link').forEach(btn => {
            btn.addEventListener('click', () => {
                const view = btn.getAttribute('data-view');
                this.navigate(view);
                document.getElementById('sidebar').classList.remove('open');
            });
        });

        // Mobile menu toggle
        document.getElementById('mobile-menu-btn').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('open');
        });

        // Modal close handlers
        document.getElementById('modal-close-btn').addEventListener('click', () => this.closeModal());
        document.getElementById('modal-backdrop').addEventListener('click', (e) => {
            if (e.target.id === 'modal-backdrop') this.closeModal();
        });

        // Global Search
        document.getElementById('global-search-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const q = document.getElementById('global-search-input').value.trim();
            if (q) {
                SearchView.render(q);
            }
        });

        this.navigate('dashboard');
    },

    setActiveNav(view) {
        document.querySelectorAll('.nav-link').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-view') === view);
        });
    },

    navigate(view, params = {}) {
        this.currentView = view;
        this.setActiveNav(view);
        const container = document.getElementById('page-content');
        container.innerHTML = '<div class="panel">Loading...</div>';

        if (view === 'dashboard') {
            DashboardView.render();
        } else if (view === 'novels') {
            NovelsView.renderList();
        } else if (view === 'novel-detail') {
            this.setActiveNav('novels');
            NovelsView.renderDetail(params.novelId || this.activeNovelId);
        } else if (view === 'ideas') {
            IdeasView.render();
        } else if (view === 'editor') {
            if (params.novelId) this.activeNovelId = params.novelId;
            if (params.chapterId) this.activeChapterId = params.chapterId;
            EditorView.render(this.activeNovelId, this.activeChapterId);
        } else if (view === 'pdf-viewer') {
            this.setActiveNav('novels');
            if (params.novelId) this.activeNovelId = params.novelId;
            if (params.chapterId) this.activeChapterId = params.chapterId;
            ChaptersView.renderPdfViewer(this.activeNovelId, this.activeChapterId);
        } else if (view === 'backup') {
            BackupView.render();
        } else if (view === 'settings') {
            this.renderSettingsView();
        }
    },

    openModal(title, htmlContent) {
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-body').innerHTML = htmlContent;
        document.getElementById('modal-backdrop').classList.remove('hidden');
    },

    closeModal() {
        document.getElementById('modal-backdrop').classList.add('hidden');
        document.getElementById('modal-body').innerHTML = '';
    },

    escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    formatDate(isoStr) {
        if (!isoStr) return '—';
        return isoStr.replace('T', ' ').slice(0, 16);
    },

    statusBadgeClass(status) {
        if (status === 'Currently Writing') return 'badge badge-writing';
        if (status === 'Completed') return 'badge badge-completed';
        if (status === 'On Hold') return 'badge badge-burgundy';
        return 'badge';
    },

    renderSettingsView() {
        const ps = this.defaultPageSettings;
        const container = document.getElementById('page-content');
        container.innerHTML = `
            <div class="view-header">
                <div>
                    <h2>Studio &amp; Default Page Settings</h2>
                    <p class="view-subtitle">Configure default paper dimensions, margins, and typography for new chapters.</p>
                </div>
            </div>
            <div class="panel">
                <form id="default-settings-form" class="form-grid">
                    <div class="form-group">
                        <label>Default Paper Size</label>
                        <select name="pageSize" class="form-control">
                            <option value="A5" ${ps.pageSize === 'A5' ? 'selected' : ''}>A5 (148 x 210 mm)</option>
                            <option value="A4" ${ps.pageSize === 'A4' ? 'selected' : ''}>A4 (210 x 297 mm)</option>
                            <option value="Letter" ${ps.pageSize === 'Letter' ? 'selected' : ''}>Letter (216 x 279 mm)</option>
                            <option value="Legal" ${ps.pageSize === 'Legal' ? 'selected' : ''}>Legal (216 x 356 mm)</option>
                            <option value="Custom" ${ps.pageSize === 'Custom' ? 'selected' : ''}>Custom Dimensions</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Default Font Family</label>
                        <select name="fontFamily" class="form-control">
                            <option value="Georgia, serif" ${ps.fontFamily.includes('Georgia') ? 'selected' : ''}>Georgia (Classic Serif)</option>
                            <option value="'Palatino Linotype', 'Book Antiqua', serif" ${ps.fontFamily.includes('Palatino') ? 'selected' : ''}>Palatino Linotype</option>
                            <option value="'Times New Roman', Times, serif" ${ps.fontFamily.includes('Times') ? 'selected' : ''}>Times New Roman</option>
                            <option value="'Segoe UI', Arial, sans-serif" ${ps.fontFamily.includes('Segoe') ? 'selected' : ''}>Segoe UI (Clean Sans)</option>
                            <option value="'Courier New', monospace" ${ps.fontFamily.includes('Courier') ? 'selected' : ''}>Courier New (Typewriter)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Custom Width (mm)</label>
                        <input type="number" name="customWidthMm" class="form-control" value="${ps.customWidthMm}" min="80" max="400">
                    </div>
                    <div class="form-group">
                        <label>Custom Height (mm)</label>
                        <input type="number" name="customHeightMm" class="form-control" value="${ps.customHeightMm}" min="100" max="500">
                    </div>
                    <div class="form-group">
                        <label>Top / Bottom Margins (mm)</label>
                        <div class="margins-grid">
                            <input type="number" name="marginTopMm" class="form-control" value="${ps.marginTopMm}" min="5" max="80">
                            <input type="number" name="marginBottomMm" class="form-control" value="${ps.marginBottomMm}" min="5" max="80">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Left / Right Margins (mm)</label>
                        <div class="margins-grid">
                            <input type="number" name="marginLeftMm" class="form-control" value="${ps.marginLeftMm}" min="5" max="80">
                            <input type="number" name="marginRightMm" class="form-control" value="${ps.marginRightMm}" min="5" max="80">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Default Font Size (px)</label>
                        <input type="number" name="fontSizePx" class="form-control" value="${ps.fontSizePx}" min="10" max="36">
                    </div>
                    <div class="form-group">
                        <label>Default Text Color</label>
                        <input type="color" name="fontColor" class="form-control" value="${ps.fontColor}" style="height:38px;">
                    </div>
                    <div class="form-group full-width">
                        <button type="submit" class="btn btn-primary">Save Default Studio Settings</button>
                        <span id="settings-saved-msg" style="margin-left:12px; color: var(--accent-burgundy);"></span>
                    </div>
                </form>
            </div>
        `;

        document.getElementById('default-settings-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            this.defaultPageSettings = Object.assign({}, this.defaultPageSettings, {
                pageSize: fd.get('pageSize'),
                fontFamily: fd.get('fontFamily'),
                customWidthMm: Number(fd.get('customWidthMm')) || 210,
                customHeightMm: Number(fd.get('customHeightMm')) || 297,
                marginTopMm: Number(fd.get('marginTopMm')) || 25,
                marginBottomMm: Number(fd.get('marginBottomMm')) || 25,
                marginLeftMm: Number(fd.get('marginLeftMm')) || 25,
                marginRightMm: Number(fd.get('marginRightMm')) || 25,
                fontSizePx: Number(fd.get('fontSizePx')) || 16,
                fontColor: fd.get('fontColor') || '#2C1E16'
            });
            localStorage.setItem('authorcult_default_page_settings', JSON.stringify(this.defaultPageSettings));
            document.getElementById('settings-saved-msg').textContent = 'Default studio settings saved.';
        });
    }
};

document.addEventListener('DOMContentLoaded', () => App.init());
