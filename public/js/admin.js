(() => {
  const root = document.getElementById('admin-root');
  const toastEl = document.getElementById('toast');

  let state = {
    authenticated: false,
    email: '',
    activeTab: 'projects',
    portfolio: null,
    editingProject: null, // null = list view, object = edit/new
    editingExp: null,
    editingRec: null,
    toastTimer: null
  };

  function currentTheme() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }

  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = resolved;
    try {
      localStorage.setItem('portfolio_theme', resolved);
    } catch {}
  }

  function themeButtonHtml() {
    const isDark = currentTheme() === 'dark';
    return `<button type="button" class="btn" id="admin-theme-toggle" aria-pressed="${isDark}">${isDark ? '☀ Light' : '☾ Dark'}</button>`;
  }

  function bindThemeToggle() {
    const btn = document.getElementById('admin-theme-toggle');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      const isDark = next === 'dark';
      btn.setAttribute('aria-pressed', String(isDark));
      btn.textContent = isDark ? '☀ Light' : '☾ Dark';
    });
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 KB';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      cache: 'no-store',
      ...options
    });
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: text };
    }
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  async function refreshPortfolio() {
    state.portfolio = await api('/api/portfolio');
  }

  async function bootstrap() {
    try {
      const me = await api('/api/auth/me');
      state.authenticated = true;
      state.email = me.email;
      await refreshPortfolio();
      renderDashboard();
    } catch {
      state.authenticated = false;
      renderLogin();
    }
  }

  function renderLogin(errorMsg = '') {
    root.innerHTML = `
      <div class="admin-login-shell">
        <div class="login-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:10px;">
            <p class="login-eyebrow" style="margin:0;">Private Studio Surface</p>
            ${themeButtonHtml()}
          </div>
          <h1 class="login-title">Designer Login</h1>
          <p class="login-sub">Sign in to manage case studies, recommendations, profile copy, and your resume PDF.</p>
          ${errorMsg ? `<div class="error-banner" role="alert">${escapeHtml(errorMsg)}</div>` : ''}
          <form id="login-form">
            <div class="field">
              <label for="login-email">Email</label>
              <input type="email" id="login-email" required autocomplete="username" placeholder="kshitijsahu16@gmail.com">
            </div>
            <div class="field">
              <label for="login-password">Password</label>
              <input type="password" id="login-password" required autocomplete="current-password" placeholder="Enter your password">
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-top:22px;">
              <a href="/" class="btn">← Public Site</a>
              <button type="submit" class="btn btn-solid" id="login-submit-btn">Sign In →</button>
            </div>
          </form>
        </div>
      </div>
    `;

    bindThemeToggle();
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;
      const btn = document.getElementById('login-submit-btn');
      btn.disabled = true;
      btn.textContent = 'Signing in...';
      try {
        const res = await api('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });
        state.authenticated = true;
        state.email = res.email;
        await refreshPortfolio();
        renderDashboard();
      } catch (err) {
        renderLogin(err.message);
      }
    });
  }

  function renderDashboard() {
    const projects = (state.portfolio && state.portfolio.projects) || [];
    const experience = (state.portfolio && state.portfolio.experience) || [];
    const recs = (state.portfolio && state.portfolio.recommendations) || [];

    root.innerHTML = `
      <div class="admin-shell">
        <header class="admin-topbar">
          <div class="admin-topbar-inner">
            <div class="admin-brand">
              <span class="admin-brand-title">Studio Dashboard</span>
              <span class="admin-badge">${escapeHtml(state.email)}</span>
            </div>
            <div class="admin-top-actions">
              ${themeButtonHtml()}
              <a href="/" target="_blank" rel="noopener noreferrer" class="btn">View Live Site ↗</a>
              <button type="button" class="btn" id="logout-btn">Sign Out</button>
            </div>
          </div>
        </header>

        <div class="admin-main">
          <nav class="admin-sidebar" aria-label="Dashboard sections">
            <button type="button" class="tab-btn ${state.activeTab === 'projects' ? 'active' : ''}" data-tab="projects">
              <span>Projects</span>
              <span class="tab-count">${projects.length}</span>
            </button>
            <button type="button" class="tab-btn ${state.activeTab === 'about_experience' ? 'active' : ''}" data-tab="about_experience">
              <span>About & Experience</span>
              <span class="tab-count">${experience.length}</span>
            </button>
            <button type="button" class="tab-btn ${state.activeTab === 'recommendations' ? 'active' : ''}" data-tab="recommendations">
              <span>Recommendations</span>
              <span class="tab-count">${recs.length}</span>
            </button>
            <button type="button" class="tab-btn ${state.activeTab === 'resume' ? 'active' : ''}" data-tab="resume">
              <span>Resume PDF</span>
            </button>
            <button type="button" class="tab-btn ${state.activeTab === 'security' ? 'active' : ''}" data-tab="security">
              <span>Account Security</span>
            </button>
          </nav>

          <section id="tab-content"></section>
        </div>
      </div>
    `;

    bindThemeToggle();
    document.getElementById('logout-btn').addEventListener('click', async () => {
      await api('/api/auth/logout', { method: 'POST' });
      state.authenticated = false;
      renderLogin();
    });

    root.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        state.editingProject = null;
        state.editingExp = null;
        state.editingRec = null;
        renderDashboard();
      });
    });

    const content = document.getElementById('tab-content');
    if (state.activeTab === 'projects') {
      if (state.editingProject) renderProjectEditor(content);
      else renderProjectsList(content);
    } else if (state.activeTab === 'about_experience') {
      if (state.editingExp) {
        renderExperienceEditor(content);
      } else {
        content.innerHTML = '<div class="stack-panels"><div id="about-profile-slot"></div><div id="about-exp-slot"></div></div>';
        renderProfileEditor(document.getElementById('about-profile-slot'));
        renderExperienceList(document.getElementById('about-exp-slot'));
      }
    } else if (state.activeTab === 'recommendations') {
      if (state.editingRec) renderRecommendationEditor(content);
      else renderRecommendationsList(content);
    } else if (state.activeTab === 'resume') {
      renderResumeManager(content);
    } else if (state.activeTab === 'security') {
      renderSecurityPanel(content);
    }
  }

  function renderProjectsList(container) {
    const projects = state.portfolio.projects || [];
    const rows = projects
      .map(
        (p, idx) => `
        <div class="item-row" draggable="true" data-id="${escapeHtml(p.id)}">
          <span class="drag-handle" title="Drag to reorder">⋮⋮</span>
          <img class="item-thumb" src="${escapeHtml(p.coverImage || '')}" alt="">
          <div style="min-width:0;">
            <div class="item-title">${escapeHtml(p.title)}</div>
            <div class="item-meta">${escapeHtml(p.role || '')} · ${escapeHtml(p.year || '')} · ${(p.tags || []).map(escapeHtml).join(', ')}${(p.blocks && p.blocks.length) ? ' · ' + p.blocks.length + ' blocks' : (p.galleryImages && p.galleryImages.length) ? ' · ' + p.galleryImages.length + ' gallery img' : ''}${p.caseStudyPdf && p.caseStudyPdf.url ? ' · PDF' : ''}</div>
          </div>
          <div class="item-actions">
            <button type="button" class="btn btn-sm move-up-btn" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move up">↑</button>
            <button type="button" class="btn btn-sm move-down-btn" data-idx="${idx}" ${idx === projects.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
            <button type="button" class="btn btn-sm edit-proj-btn" data-id="${escapeHtml(p.id)}">Edit</button>
            <button type="button" class="btn btn-sm btn-danger del-proj-btn" data-id="${escapeHtml(p.id)}">Delete</button>
          </div>
        </div>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">Selected Projects</h1>
            <p class="panel-subtitle">Add, edit, delete, or drag & use arrows to reorder case studies on your homepage.</p>
          </div>
          <button type="button" class="btn btn-solid" id="add-project-btn">+ Add Project</button>
        </div>
        <div class="items-list" id="projects-list">
          ${rows || '<p style="color:var(--ink-muted);">No projects yet. Add your first case study.</p>'}
        </div>
      </div>
    `;

    document.getElementById('add-project-btn').addEventListener('click', () => {
      state.editingProject = {
        id: null,
        title: '',
        role: 'Lead Product Designer',
        year: String(new Date().getFullYear()),
        description: '',
        coverImage: '/api/uploads/images/cover-fintech.svg',
        galleryImages: [],
        caseStudyPdf: null,
        blocks: [{ id: 'blk-init', type: 'text', content: '' }],
        tags: [],
        links: [],
        caseStudy: ''
      };
      renderDashboard();
    });

    container.querySelectorAll('.edit-proj-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const proj = projects.find((x) => x.id === btn.dataset.id);
        if (proj) {
          state.editingProject = JSON.parse(JSON.stringify(proj));
          renderDashboard();
        }
      });
    });

    container.querySelectorAll('.del-proj-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const proj = projects.find((x) => x.id === btn.dataset.id);
        if (!confirm(`Delete "${proj ? proj.title : 'this project'}"?`)) return;
        try {
          await api('/api/admin/projects/' + encodeURIComponent(btn.dataset.id), { method: 'DELETE' });
          await refreshPortfolio();
          showToast('Project deleted');
          renderDashboard();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    async function persistOrder(orderedIds) {
      try {
        await api('/api/admin/projects/reorder', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds })
        });
        await refreshPortfolio();
        showToast('Project order updated');
        renderDashboard();
      } catch (err) {
        showToast(err.message);
      }
    }

    container.querySelectorAll('.move-up-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.idx);
        if (i <= 0) return;
        const ids = projects.map((p) => p.id);
        [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
        persistOrder(ids);
      });
    });

    container.querySelectorAll('.move-down-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.idx);
        if (i >= projects.length - 1) return;
        const ids = projects.map((p) => p.id);
        [ids[i], ids[i + 1]] = [ids[i + 1], ids[i]];
        persistOrder(ids);
      });
    });

    // Drag & drop reorder
    const listEl = document.getElementById('projects-list');
    let dragId = null;
    listEl.querySelectorAll('.item-row').forEach((row) => {
      row.addEventListener('dragstart', () => {
        dragId = row.dataset.id;
        row.classList.add('dragging');
      });
      row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
      });
      row.addEventListener('dragover', (e) => e.preventDefault());
      row.addEventListener('drop', (e) => {
        e.preventDefault();
        const targetId = row.dataset.id;
        if (!dragId || dragId === targetId) return;
        const ids = projects.map((p) => p.id);
        const fromIdx = ids.indexOf(dragId);
        const toIdx = ids.indexOf(targetId);
        if (fromIdx < 0 || toIdx < 0) return;
        const [moved] = ids.splice(fromIdx, 1);
        ids.splice(toIdx, 0, moved);
        persistOrder(ids);
      });
    });
  }

  function renderProjectEditor(container) {
    const p = state.editingProject;
    const isNew = !p.id;
    const links = Array.isArray(p.links) ? p.links : [];
    let caseStudyPdf = p.caseStudyPdf && p.caseStudyPdf.url ? { ...p.caseStudyPdf } : null;

    // Initialize ordered composable blocks (supporting legacy caseStudy + galleryImages seamlessly)
    let blocks = [];
    if (Array.isArray(p.blocks) && p.blocks.length > 0) {
      blocks = p.blocks.map((b, i) => ({
        id: b.id || 'blk-' + i,
        type: b.type === 'image' ? 'image' : 'text',
        content: b.content || '',
        url: b.url || '',
        caption: b.caption || ''
      }));
    } else {
      if (String(p.caseStudy || '').trim()) {
        blocks.push({ id: 'blk-text-0', type: 'text', content: p.caseStudy });
      }
      if (Array.isArray(p.galleryImages)) {
        p.galleryImages.forEach((g, i) => {
          const u = typeof g === 'string' ? g : g.url || '';
          const c = typeof g === 'string' ? '' : g.caption || '';
          if (u) blocks.push({ id: 'blk-img-' + i, type: 'image', url: u, caption: c });
        });
      }
    }

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">${isNew ? 'New Project Case Study' : 'Edit Project'}</h1>
            <p class="panel-subtitle">Arrange text blocks and images in any order, or attach a PDF deck.</p>
          </div>
          <button type="button" class="btn" id="cancel-proj-btn">← Back to Projects</button>
        </div>

        <form id="project-form">
          <div class="field-grid">
            <div class="field">
              <label for="proj-title">Project Title *</label>
              <input type="text" id="proj-title" required value="${escapeHtml(p.title)}">
            </div>
            <div class="field">
              <label for="proj-role">Role</label>
              <input type="text" id="proj-role" value="${escapeHtml(p.role || '')}">
            </div>
            <div class="field">
              <label for="proj-year">Year</label>
              <input type="text" id="proj-year" value="${escapeHtml(p.year || '')}">
            </div>
            <div class="field">
              <label for="proj-tags">Tags (comma-separated)</label>
              <input type="text" id="proj-tags" value="${escapeHtml((p.tags || []).join(', '))}" placeholder="Fintech, Design System, Mobile">
            </div>
            <div class="field full">
              <label for="proj-desc">Short Description *</label>
              <textarea id="proj-desc" rows="2" required>${escapeHtml(p.description || '')}</textarea>
            </div>
            <div class="field full">
              <label for="proj-cover">Cover Image (URL or Upload)</label>
              <div class="image-upload-row">
                <img src="${escapeHtml(p.coverImage || '')}" alt="Cover preview" class="cover-preview-thumb" id="proj-cover-preview">
                <div style="flex:1; min-width:240px; display:grid; gap:8px;">
                  <input type="text" id="proj-cover" value="${escapeHtml(p.coverImage || '')}" placeholder="/api/uploads/images/... or https://...">
                  <div>
                    <input type="file" id="proj-cover-file" accept=".png,.jpg,.jpeg,.webp,.gif,.svg" style="display:none;">
                    <button type="button" class="btn btn-sm" id="proj-upload-img-btn">Upload Cover Image File</button>
                  </div>
                </div>
              </div>
            </div>

            <div class="field full">
              <label>Case Study Content Blocks (Arrange Text & Images in Any Order)</label>
              <div class="blocks-toolbar">
                <button type="button" class="btn btn-sm btn-solid" id="add-text-block-btn">+ Add Text Block</button>
                <button type="button" class="btn btn-sm" id="add-image-block-btn">+ Add Image Block</button>
                <input type="file" id="proj-gallery-files" multiple accept=".png,.jpg,.jpeg,.webp,.gif,.svg" style="display:none;">
                <button type="button" class="btn btn-sm" id="proj-gallery-upload-btn">+ Upload Multiple Images</button>
              </div>
              <div class="blocks-editor-list" id="proj-blocks-list"></div>
            </div>

            <div class="field full">
              <label>Project PDF Document (Optional)</label>
              <div id="proj-pdf-status"></div>
              <div class="upload-box" id="proj-pdf-dropzone" style="margin-top:8px;">
                <p style="margin:0 0 10px; font-weight:500;">Upload a PDF case study or presentation deck (max 25 MB)</p>
                <input type="file" id="proj-pdf-file" accept="application/pdf,.pdf" style="display:none;">
                <button type="button" class="btn btn-sm" id="proj-pdf-upload-btn">Select Project PDF</button>
              </div>
            </div>

            <div class="field full">
              <label>External Links</label>
              <div class="repeater-list" id="proj-links-list"></div>
              <div style="margin-top:8px;">
                <button type="button" class="btn btn-sm" id="add-proj-link-btn">+ Add Link</button>
              </div>
            </div>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px;">
            <button type="button" class="btn" id="cancel-proj-btn-2">Cancel</button>
            <button type="submit" class="btn btn-solid" id="save-proj-btn">${isNew ? 'Publish Project' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    `;

    const coverInput = document.getElementById('proj-cover');
    const coverPreview = document.getElementById('proj-cover-preview');
    coverInput.addEventListener('input', () => {
      coverPreview.src = coverInput.value.trim();
    });

    const blocksList = document.getElementById('proj-blocks-list');
    function drawBlocks() {
      if (blocks.length === 0) {
        blocksList.innerHTML = '<p class="field-hint" style="margin:4px 0;">No text or image blocks yet. Add a Text Block, Image Block, or upload images above.</p>';
        return;
      }

      blocksList.innerHTML = blocks
        .map((b, i) => {
          const controls = `
            <div style="display:flex; flex-wrap:wrap; gap:6px;">
              <button type="button" class="btn btn-sm blk-up-btn" data-idx="${i}" ${i === 0 ? 'disabled' : ''} title="Move up">↑</button>
              <button type="button" class="btn btn-sm blk-down-btn" data-idx="${i}" ${i === blocks.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
              ${b.type === 'image' && b.url ? `<button type="button" class="btn btn-sm blk-cover-btn" data-idx="${i}">Set Cover</button>` : ''}
              <button type="button" class="btn btn-sm btn-danger blk-del-btn" data-idx="${i}">Remove</button>
            </div>
          `;
          if (b.type === 'text') {
            return `
              <div class="block-card">
                <div class="block-card-header">
                  <span class="block-type-pill">Text Block · #${i + 1}</span>
                  ${controls}
                </div>
                <div class="markdown-split">
                  <textarea class="blk-text-input" data-idx="${i}" rows="6" placeholder="Write Markdown text (## Heading, bullets, > quote)...">${escapeHtml(b.content || '')}</textarea>
                  <div class="markdown-preview-box blk-md-preview" data-idx="${i}" style="min-height:140px; max-height:240px;"></div>
                </div>
              </div>
            `;
          }
          return `
            <div class="block-card">
              <div class="block-card-header">
                <span class="block-type-pill">Image Block · #${i + 1}</span>
                ${controls}
              </div>
              <div class="image-upload-row">
                <img src="${escapeHtml(b.url || '')}" alt="Block preview" class="cover-preview-thumb blk-img-preview" data-idx="${i}" style="display:${b.url ? 'block' : 'none'};">
                <div style="flex:1; min-width:220px; display:grid; gap:8px;">
                  <input type="text" class="blk-img-url" data-idx="${i}" placeholder="Image URL (/api/uploads/images/... or https://...)" value="${escapeHtml(b.url || '')}">
                  <input type="text" class="blk-img-caption" data-idx="${i}" placeholder="Optional caption..." value="${escapeHtml(b.caption || '')}">
                  <div>
                    <input type="file" class="blk-img-file" data-idx="${i}" accept=".png,.jpg,.jpeg,.webp,.gif,.svg" style="display:none;">
                    <button type="button" class="btn btn-sm blk-img-upload-btn" data-idx="${i}">Upload / Replace Image</button>
                  </div>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      blocksList.querySelectorAll('.blk-text-input').forEach((ta) => {
        const idx = Number(ta.dataset.idx);
        const previewEl = blocksList.querySelector(`.blk-md-preview[data-idx="${idx}"]`);
        const syncPreview = () => {
          previewEl.innerHTML = ta.value.trim()
            ? window.renderSafeMarkdown(ta.value)
            : '<p style="color:var(--ink-muted);">Preview appears here...</p>';
        };
        syncPreview();
        ta.addEventListener('input', () => {
          blocks[idx].content = ta.value;
          syncPreview();
        });
      });

      blocksList.querySelectorAll('.blk-img-url').forEach((inp) => {
        const idx = Number(inp.dataset.idx);
        inp.addEventListener('input', () => {
          blocks[idx].url = inp.value;
          const prev = blocksList.querySelector(`.blk-img-preview[data-idx="${idx}"]`);
          if (prev) {
            prev.src = inp.value.trim();
            prev.style.display = inp.value.trim() ? 'block' : 'none';
          }
        });
      });

      blocksList.querySelectorAll('.blk-img-caption').forEach((inp) => {
        inp.addEventListener('input', () => {
          blocks[Number(inp.dataset.idx)].caption = inp.value;
        });
      });

      blocksList.querySelectorAll('.blk-img-upload-btn').forEach((btn) => {
        const idx = Number(btn.dataset.idx);
        const fileInp = blocksList.querySelector(`.blk-img-file[data-idx="${idx}"]`);
        btn.addEventListener('click', () => fileInp.click());
        fileInp.addEventListener('change', async () => {
          const file = fileInp.files[0];
          if (!file) return;
          const fd = new FormData();
          fd.append('file', file);
          try {
            const res = await api('/api/admin/upload-image', { method: 'POST', body: fd });
            blocks[idx].url = res.url;
            drawBlocks();
            showToast('Image uploaded');
          } catch (err) {
            showToast(err.message);
          }
        });
      });

      blocksList.querySelectorAll('.blk-up-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.idx);
          if (i > 0) {
            [blocks[i - 1], blocks[i]] = [blocks[i], blocks[i - 1]];
            drawBlocks();
          }
        });
      });

      blocksList.querySelectorAll('.blk-down-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.idx);
          if (i < blocks.length - 1) {
            [blocks[i], blocks[i + 1]] = [blocks[i + 1], blocks[i]];
            drawBlocks();
          }
        });
      });

      blocksList.querySelectorAll('.blk-cover-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const url = blocks[Number(btn.dataset.idx)].url;
          if (url) {
            coverInput.value = url;
            coverPreview.src = url;
            showToast('Set as project cover');
          }
        });
      });

      blocksList.querySelectorAll('.blk-del-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          blocks.splice(Number(btn.dataset.idx), 1);
          drawBlocks();
        });
      });
    }

    document.getElementById('add-text-block-btn').addEventListener('click', () => {
      blocks.push({ id: 'blk-' + Date.now(), type: 'text', content: '' });
      drawBlocks();
    });

    document.getElementById('add-image-block-btn').addEventListener('click', () => {
      blocks.push({ id: 'blk-' + Date.now(), type: 'image', url: '', caption: '' });
      drawBlocks();
    });

    const galleryFilesInput = document.getElementById('proj-gallery-files');
    document.getElementById('proj-gallery-upload-btn').addEventListener('click', () => galleryFilesInput.click());
    galleryFilesInput.addEventListener('change', async () => {
      const files = Array.from(galleryFilesInput.files || []);
      if (!files.length) return;
      let count = 0;
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        try {
          const res = await api('/api/admin/upload-image', { method: 'POST', body: fd });
          blocks.push({ id: 'blk-' + Date.now() + '-' + count, type: 'image', url: res.url, caption: '' });
          count++;
        } catch (err) {
          showToast(err.message);
        }
      }
      if (count > 0) {
        drawBlocks();
        showToast(`Added ${count} image block${count > 1 ? 's' : ''}`);
      }
      galleryFilesInput.value = '';
    });

    const pdfStatusEl = document.getElementById('proj-pdf-status');
    function drawPdfStatus() {
      if (!caseStudyPdf || !caseStudyPdf.url) {
        pdfStatusEl.innerHTML = '';
        return;
      }
      pdfStatusEl.innerHTML = `
        <div class="pdf-attached-bar">
          <div>
            <div style="font-weight:600;">${escapeHtml(caseStudyPdf.filename || 'Project.pdf')}</div>
            <div class="field-hint">${formatBytes(caseStudyPdf.sizeBytes)} · Attached to this project</div>
          </div>
          <div style="display:flex; gap:8px;">
            <a href="${escapeHtml(caseStudyPdf.url)}?disposition=inline" target="_blank" rel="noopener noreferrer" class="btn btn-sm">Preview ↗</a>
            <button type="button" class="btn btn-sm btn-danger" id="proj-pdf-remove-btn">Remove PDF</button>
          </div>
        </div>
      `;
      document.getElementById('proj-pdf-remove-btn').addEventListener('click', () => {
        caseStudyPdf = null;
        drawPdfStatus();
      });
    }

    const linksList = document.getElementById('proj-links-list');
    function drawLinks() {
      linksList.innerHTML = links
        .map(
          (l, i) => `
          <div class="repeater-row">
            <input type="text" class="proj-link-label" data-idx="${i}" placeholder="Label (e.g. Figma Prototype)" value="${escapeHtml(l.label || '')}">
            <input type="url" class="proj-link-url" data-idx="${i}" placeholder="https://..." value="${escapeHtml(l.url || '')}">
            <button type="button" class="btn btn-sm btn-danger remove-proj-link" data-idx="${i}">Remove</button>
          </div>
        `
        )
        .join('');

      linksList.querySelectorAll('.proj-link-label').forEach((inp) => {
        inp.addEventListener('input', () => {
          links[Number(inp.dataset.idx)].label = inp.value;
        });
      });
      linksList.querySelectorAll('.proj-link-url').forEach((inp) => {
        inp.addEventListener('input', () => {
          links[Number(inp.dataset.idx)].url = inp.value;
        });
      });
      linksList.querySelectorAll('.remove-proj-link').forEach((btn) => {
        btn.addEventListener('click', () => {
          links.splice(Number(btn.dataset.idx), 1);
          drawLinks();
        });
      });
    }
    drawLinks();
    drawBlocks();
    drawPdfStatus();

    document.getElementById('add-proj-link-btn').addEventListener('click', () => {
      links.push({ label: '', url: '' });
      drawLinks();
    });

    const fileInput = document.getElementById('proj-cover-file');
    document.getElementById('proj-upload-img-btn').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      try {
        const res = await api('/api/admin/upload-image', { method: 'POST', body: fd });
        coverInput.value = res.url;
        coverPreview.src = res.url;
        showToast('Cover image uploaded');
      } catch (err) {
        showToast(err.message);
      }
    });

    // Project PDF upload
    const projPdfInput = document.getElementById('proj-pdf-file');
    const projPdfDropzone = document.getElementById('proj-pdf-dropzone');
    async function uploadProjectPdf(file) {
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      try {
        const meta = await api('/api/admin/upload-pdf', { method: 'POST', body: fd });
        caseStudyPdf = meta;
        drawPdfStatus();
        showToast('Project PDF uploaded');
      } catch (err) {
        showToast(err.message);
      }
      projPdfInput.value = '';
    }
    document.getElementById('proj-pdf-upload-btn').addEventListener('click', () => projPdfInput.click());
    projPdfInput.addEventListener('change', () => uploadProjectPdf(projPdfInput.files[0]));
    projPdfDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      projPdfDropzone.classList.add('dragover');
    });
    projPdfDropzone.addEventListener('dragleave', () => projPdfDropzone.classList.remove('dragover'));
    projPdfDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      projPdfDropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        uploadProjectPdf(e.dataTransfer.files[0]);
      }
    });

    const goBack = () => {
      state.editingProject = null;
      renderDashboard();
    };
    document.getElementById('cancel-proj-btn').addEventListener('click', goBack);
    document.getElementById('cancel-proj-btn-2').addEventListener('click', goBack);

    document.getElementById('project-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const cleanBlocks = blocks.filter((b) =>
        b.type === 'text' ? String(b.content || '').trim() : String(b.url || '').trim()
      );
      const syncedImages = cleanBlocks
        .filter((b) => b.type === 'image')
        .map((b) => ({ url: b.url.trim(), caption: (b.caption || '').trim() }));
      const syncedText = cleanBlocks
        .filter((b) => b.type === 'text')
        .map((b) => b.content.trim())
        .join('\n\n');

      const payload = {
        title: document.getElementById('proj-title').value.trim(),
        role: document.getElementById('proj-role').value.trim(),
        year: document.getElementById('proj-year').value.trim(),
        description: document.getElementById('proj-desc').value.trim(),
        coverImage: coverInput.value.trim(),
        blocks: cleanBlocks,
        galleryImages: syncedImages,
        caseStudyPdf: caseStudyPdf && caseStudyPdf.url ? caseStudyPdf : null,
        tags: document
          .getElementById('proj-tags')
          .value.split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        links: links.filter((l) => l.label.trim() && l.url.trim()),
        caseStudy: syncedText
      };

      try {
        if (isNew) {
          await api('/api/admin/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          showToast('Project published');
        } else {
          await api('/api/admin/projects/' + encodeURIComponent(p.id), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          showToast('Project updated');
        }
        await refreshPortfolio();
        state.editingProject = null;
        renderDashboard();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function renderExperienceList(container) {
    const experience = [...(state.portfolio.experience || [])].sort(
      (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
    );
    const rows = experience
      .map(
        (exp, idx) => `
        <div class="item-row item-row-exp" draggable="true" data-id="${escapeHtml(exp.id)}">
          <span class="drag-handle" title="Drag to reorder">⋮⋮</span>
          <div style="min-width:0;">
            <div class="item-title">${escapeHtml(exp.role)} <span style="font-weight:400; color:var(--ink-muted);">· ${escapeHtml(exp.organization)}</span></div>
            <div class="item-meta">${escapeHtml(exp.dateRange)}${exp.location ? ' · ' + escapeHtml(exp.location) : ''}</div>
          </div>
          <div class="item-actions">
            <button type="button" class="btn btn-sm exp-up-btn" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move up">↑</button>
            <button type="button" class="btn btn-sm exp-down-btn" data-idx="${idx}" ${idx === experience.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
            <button type="button" class="btn btn-sm edit-exp-btn" data-id="${escapeHtml(exp.id)}">Edit</button>
            <button type="button" class="btn btn-sm btn-danger del-exp-btn" data-id="${escapeHtml(exp.id)}">Delete</button>
          </div>
        </div>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">Experience Timeline</h1>
            <p class="panel-subtitle">Add, edit, delete, or reorder roles displayed on your public timeline.</p>
          </div>
          <button type="button" class="btn btn-solid" id="add-exp-btn">+ Add Experience</button>
        </div>
        <div class="items-list" id="experience-list">
          ${rows || '<p style="color:var(--ink-muted);">No experience entries yet.</p>'}
        </div>
      </div>
    `;

    document.getElementById('add-exp-btn').addEventListener('click', () => {
      state.editingExp = {
        id: null,
        role: '',
        organization: '',
        dateRange: '',
        location: '',
        summary: '',
        sortOrder: experience.length
      };
      renderDashboard();
    });

    container.querySelectorAll('.edit-exp-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = experience.find((x) => x.id === btn.dataset.id);
        if (item) {
          state.editingExp = { ...item };
          renderDashboard();
        }
      });
    });

    container.querySelectorAll('.del-exp-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const item = experience.find((x) => x.id === btn.dataset.id);
        if (!confirm(`Delete "${item ? item.role + ' at ' + item.organization : 'this entry'}"?`)) return;
        try {
          await api('/api/admin/experience/' + encodeURIComponent(btn.dataset.id), { method: 'DELETE' });
          await refreshPortfolio();
          showToast('Experience entry deleted');
          renderDashboard();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    async function persistExpOrder(orderedIds) {
      try {
        await api('/api/admin/experience/reorder', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds })
        });
        await refreshPortfolio();
        showToast('Timeline order updated');
        renderDashboard();
      } catch (err) {
        showToast(err.message);
      }
    }

    container.querySelectorAll('.exp-up-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.idx);
        if (i <= 0) return;
        const ids = experience.map((x) => x.id);
        [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
        persistExpOrder(ids);
      });
    });

    container.querySelectorAll('.exp-down-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.idx);
        if (i >= experience.length - 1) return;
        const ids = experience.map((x) => x.id);
        [ids[i], ids[i + 1]] = [ids[i + 1], ids[i]];
        persistExpOrder(ids);
      });
    });

    const listEl = document.getElementById('experience-list');
    let dragId = null;
    listEl.querySelectorAll('.item-row').forEach((row) => {
      row.addEventListener('dragstart', () => {
        dragId = row.dataset.id;
        row.classList.add('dragging');
      });
      row.addEventListener('dragend', () => row.classList.remove('dragging'));
      row.addEventListener('dragover', (e) => e.preventDefault());
      row.addEventListener('drop', (e) => {
        e.preventDefault();
        const targetId = row.dataset.id;
        if (!dragId || dragId === targetId) return;
        const ids = experience.map((x) => x.id);
        const fromIdx = ids.indexOf(dragId);
        const toIdx = ids.indexOf(targetId);
        if (fromIdx < 0 || toIdx < 0) return;
        const [moved] = ids.splice(fromIdx, 1);
        ids.splice(toIdx, 0, moved);
        persistExpOrder(ids);
      });
    });
  }

  function renderExperienceEditor(container) {
    const exp = state.editingExp;
    const isNew = !exp.id;

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">${isNew ? 'Add Experience Entry' : 'Edit Experience Entry'}</h1>
            <p class="panel-subtitle">Displayed chronologically in the Experience Timeline on your homepage.</p>
          </div>
          <button type="button" class="btn" id="cancel-exp-btn">← Back</button>
        </div>

        <form id="exp-form">
          <div class="field-grid">
            <div class="field">
              <label for="exp-role">Role / Title *</label>
              <input type="text" id="exp-role" required value="${escapeHtml(exp.role || '')}" placeholder="Senior Product Designer">
            </div>
            <div class="field">
              <label for="exp-org">Organization *</label>
              <input type="text" id="exp-org" required value="${escapeHtml(exp.organization || '')}" placeholder="Kinetik Treasury">
            </div>
            <div class="field">
              <label for="exp-dates">Date Range *</label>
              <input type="text" id="exp-dates" required value="${escapeHtml(exp.dateRange || '')}" placeholder="2023 — Present">
            </div>
            <div class="field">
              <label for="exp-location">Location</label>
              <input type="text" id="exp-location" value="${escapeHtml(exp.location || '')}" placeholder="San Francisco, CA">
            </div>
            <div class="field full">
              <label for="exp-summary">Summary & Impact</label>
              <textarea id="exp-summary" rows="4" placeholder="Key scope, leadership, and measurable impact...">${escapeHtml(exp.summary || '')}</textarea>
            </div>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
            <button type="button" class="btn" id="cancel-exp-btn-2">Cancel</button>
            <button type="submit" class="btn btn-solid">${isNew ? 'Add to Timeline' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    `;

    const goBack = () => {
      state.editingExp = null;
      renderDashboard();
    };
    document.getElementById('cancel-exp-btn').addEventListener('click', goBack);
    document.getElementById('cancel-exp-btn-2').addEventListener('click', goBack);

    document.getElementById('exp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        role: document.getElementById('exp-role').value.trim(),
        organization: document.getElementById('exp-org').value.trim(),
        dateRange: document.getElementById('exp-dates').value.trim(),
        location: document.getElementById('exp-location').value.trim(),
        summary: document.getElementById('exp-summary').value.trim(),
        sortOrder: exp.sortOrder ?? 0
      };
      try {
        if (isNew) {
          await api('/api/admin/experience', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          showToast('Experience entry added');
        } else {
          await api('/api/admin/experience/' + encodeURIComponent(exp.id), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          showToast('Experience entry updated');
        }
        await refreshPortfolio();
        state.editingExp = null;
        renderDashboard();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function renderRecommendationsList(container) {
    const recs = state.portfolio.recommendations || [];
    const rows = recs
      .map(
        (r) => `
        <div class="item-row item-row-rec">
          <div style="min-width:0;">
            <div class="item-title">${escapeHtml(r.name)} <span style="font-weight:400; color:var(--ink-muted);">· ${escapeHtml(r.role)} at ${escapeHtml(r.company)}</span></div>
            <div class="item-meta" style="white-space:normal; margin-top:4px;">“${escapeHtml(r.comment)}”</div>
          </div>
          <div class="item-actions">
            <button type="button" class="btn btn-sm edit-rec-btn" data-id="${escapeHtml(r.id)}">Edit</button>
            <button type="button" class="btn btn-sm btn-danger del-rec-btn" data-id="${escapeHtml(r.id)}">Delete</button>
          </div>
        </div>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">Recommendations</h1>
            <p class="panel-subtitle">Manage endorsements from friends, colleagues, and mentors.</p>
          </div>
          <button type="button" class="btn btn-solid" id="add-rec-btn">+ Add Recommendation</button>
        </div>
        <div class="items-list">
          ${rows || '<p style="color:var(--ink-muted);">No recommendations yet.</p>'}
        </div>
      </div>
    `;

    document.getElementById('add-rec-btn').addEventListener('click', () => {
      state.editingRec = { id: null, name: '', role: '', company: '', comment: '' };
      renderDashboard();
    });

    container.querySelectorAll('.edit-rec-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = recs.find((x) => x.id === btn.dataset.id);
        if (r) {
          state.editingRec = { ...r };
          renderDashboard();
        }
      });
    });

    container.querySelectorAll('.del-rec-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this recommendation?')) return;
        try {
          await api('/api/admin/recommendations/' + encodeURIComponent(btn.dataset.id), { method: 'DELETE' });
          await refreshPortfolio();
          showToast('Recommendation deleted');
          renderDashboard();
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  function renderRecommendationEditor(container) {
    const r = state.editingRec;
    const isNew = !r.id;

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">${isNew ? 'Add Recommendation' : 'Edit Recommendation'}</h1>
            <p class="panel-subtitle">Displayed in the Kind Words section on your portfolio.</p>
          </div>
          <button type="button" class="btn" id="cancel-rec-btn">← Back</button>
        </div>

        <form id="rec-form">
          <div class="field-grid">
            <div class="field">
              <label for="rec-name">Name *</label>
              <input type="text" id="rec-name" required value="${escapeHtml(r.name)}">
            </div>
            <div class="field">
              <label for="rec-role">Role / Title *</label>
              <input type="text" id="rec-role" required value="${escapeHtml(r.role)}">
            </div>
            <div class="field full">
              <label for="rec-company">Company / Studio *</label>
              <input type="text" id="rec-company" required value="${escapeHtml(r.company)}">
            </div>
            <div class="field full">
              <label for="rec-comment">Comment *</label>
              <textarea id="rec-comment" rows="5" required>${escapeHtml(r.comment)}</textarea>
            </div>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
            <button type="button" class="btn" id="cancel-rec-btn-2">Cancel</button>
            <button type="submit" class="btn btn-solid">${isNew ? 'Add Recommendation' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    `;

    const goBack = () => {
      state.editingRec = null;
      renderDashboard();
    };
    document.getElementById('cancel-rec-btn').addEventListener('click', goBack);
    document.getElementById('cancel-rec-btn-2').addEventListener('click', goBack);

    document.getElementById('rec-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('rec-name').value.trim(),
        role: document.getElementById('rec-role').value.trim(),
        company: document.getElementById('rec-company').value.trim(),
        comment: document.getElementById('rec-comment').value.trim()
      };
      try {
        if (isNew) {
          await api('/api/admin/recommendations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          showToast('Recommendation added');
        } else {
          await api('/api/admin/recommendations/' + encodeURIComponent(r.id), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          showToast('Recommendation updated');
        }
        await refreshPortfolio();
        state.editingRec = null;
        renderDashboard();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function renderProfileEditor(container) {
    const p = state.portfolio.profile || {};
    const socials = JSON.parse(JSON.stringify(p.socialLinks || []));

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">Profile, Intro & Contact</h1>
            <p class="panel-subtitle">Update your homepage story, availability, email, and social links.</p>
          </div>
        </div>

        <form id="profile-form">
          <div class="field-grid">
            <div class="field">
              <label for="prof-name">Designer Name *</label>
              <input type="text" id="prof-name" required value="${escapeHtml(p.name || '')}">
            </div>
            <div class="field">
              <label for="prof-role">Headline Role *</label>
              <input type="text" id="prof-role" required value="${escapeHtml(p.role || '')}">
            </div>
            <div class="field">
              <label for="prof-years">Experience Badge</label>
              <input type="text" id="prof-years" value="${escapeHtml(p.yearsExperience || '')}">
            </div>
            <div class="field">
              <label for="prof-location">Location</label>
              <input type="text" id="prof-location" value="${escapeHtml(p.location || '')}">
            </div>
            <div class="field">
              <label for="prof-email">Contact Email *</label>
              <input type="email" id="prof-email" required value="${escapeHtml(p.email || '')}">
            </div>
            <div class="field">
              <label for="prof-phone">Mobile / Phone Number</label>
              <input type="text" id="prof-phone" value="${escapeHtml(p.phone || '')}" placeholder="+1 (415) 555-0148">
            </div>
            <div class="field full">
              <label for="prof-avail">Availability Note</label>
              <input type="text" id="prof-avail" value="${escapeHtml(p.availability || '')}">
            </div>
            <div class="field full">
              <label for="prof-hero">Hero Intro Statement *</label>
              <textarea id="prof-hero" rows="2" required>${escapeHtml(p.heroStatement || '')}</textarea>
            </div>
            <div class="field full">
              <label for="prof-about">About / Story (separate paragraphs with a blank line)</label>
              <textarea id="prof-about" rows="7">${escapeHtml(p.about || '')}</textarea>
            </div>
            <div class="field full">
              <label>Social Links</label>
              <div class="repeater-list" id="social-links-list"></div>
              <div style="margin-top:8px;">
                <button type="button" class="btn btn-sm" id="add-social-btn">+ Add Social Link</button>
              </div>
            </div>
          </div>

          <div style="display:flex; justify-content:flex-end; margin-top:18px;">
            <button type="submit" class="btn btn-solid">Save Profile & Contact</button>
          </div>
        </form>
      </div>
    `;

    const socialListEl = document.getElementById('social-links-list');
    function drawSocials() {
      socialListEl.innerHTML = socials
        .map(
          (s, i) => `
          <div class="repeater-row">
            <input type="text" class="social-label" data-idx="${i}" placeholder="Label (e.g. LinkedIn)" value="${escapeHtml(s.label || '')}">
            <input type="url" class="social-url" data-idx="${i}" placeholder="https://..." value="${escapeHtml(s.url || '')}">
            <button type="button" class="btn btn-sm btn-danger remove-social-btn" data-idx="${i}">Remove</button>
          </div>
        `
        )
        .join('');

      socialListEl.querySelectorAll('.social-label').forEach((inp) => {
        inp.addEventListener('input', () => {
          socials[Number(inp.dataset.idx)].label = inp.value;
        });
      });
      socialListEl.querySelectorAll('.social-url').forEach((inp) => {
        inp.addEventListener('input', () => {
          socials[Number(inp.dataset.idx)].url = inp.value;
        });
      });
      socialListEl.querySelectorAll('.remove-social-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          socials.splice(Number(btn.dataset.idx), 1);
          drawSocials();
        });
      });
    }
    drawSocials();

    document.getElementById('add-social-btn').addEventListener('click', () => {
      socials.push({ label: '', url: '' });
      drawSocials();
    });

    document.getElementById('profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('prof-name').value.trim(),
        role: document.getElementById('prof-role').value.trim(),
        yearsExperience: document.getElementById('prof-years').value.trim(),
        location: document.getElementById('prof-location').value.trim(),
        email: document.getElementById('prof-email').value.trim(),
        phone: document.getElementById('prof-phone').value.trim(),
        availability: document.getElementById('prof-avail').value.trim(),
        heroStatement: document.getElementById('prof-hero').value.trim(),
        about: document.getElementById('prof-about').value.trim(),
        socialLinks: socials.filter((s) => s.label.trim() && s.url.trim())
      };

      try {
        await api('/api/admin/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        await refreshPortfolio();
        showToast('Profile & contact updated');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function renderResumeManager(container) {
    const r = state.portfolio.resume || {};
    const ver = encodeURIComponent(r.updatedAt || Date.now());
    const updatedStr = r.updatedAt ? new Date(r.updatedAt).toLocaleString() : 'Unknown';

    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">Resume PDF</h1>
            <p class="panel-subtitle">Upload or replace the PDF streamed in the public Resume modal and download link.</p>
          </div>
          <a href="/api/resume?download=1&v=${ver}" class="btn" download="${escapeHtml(r.filename || 'Resume.pdf')}">Download Current PDF ↓</a>
        </div>

        <div style="display:grid; gap:20px;">
          <div style="padding:16px 20px; border-radius:var(--radius-md); background:var(--bg); border:1px solid var(--border); display:flex; flex-wrap:wrap; justify-content:space-between; gap:12px;">
            <div>
              <div style="font-weight:600;">${escapeHtml(r.filename || 'Resume.pdf')}</div>
              <div style="font-size:0.84rem; color:var(--ink-muted);">${formatBytes(r.sizeBytes)} · Last updated ${escapeHtml(updatedStr)}</div>
            </div>
            <a href="/api/resume?disposition=inline&v=${ver}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">Open PDF ↗</a>
          </div>

          <div class="upload-box" id="resume-dropzone">
            <p style="margin:0 0 12px; font-weight:500;">Upload a new PDF file to replace your current resume</p>
            <input type="file" id="resume-file-input" accept="application/pdf,.pdf" style="display:none;">
            <button type="button" class="btn btn-solid" id="choose-pdf-btn">Select PDF File</button>
            <p class="field-hint" style="margin:10px 0 0;">Maximum size 15 MB · PDF format only</p>
          </div>

          <div>
            <label style="display:block; font-size:0.85rem; font-weight:600; margin-bottom:8px;">Live Public Preview</label>
            <iframe src="/api/resume?disposition=inline&v=${ver}" title="Current resume PDF preview" style="width:100%; height:460px; border:1px solid var(--border); border-radius:var(--radius-md); background:var(--bg-frame);"></iframe>
          </div>
        </div>
      </div>
    `;

    const fileInput = document.getElementById('resume-file-input');
    const dropzone = document.getElementById('resume-dropzone');

    async function uploadPdf(file) {
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      try {
        await api('/api/admin/resume', { method: 'POST', body: fd });
        await refreshPortfolio();
        showToast('Resume PDF replaced');
        renderDashboard();
      } catch (err) {
        showToast(err.message);
      }
    }

    document.getElementById('choose-pdf-btn').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => uploadPdf(fileInput.files[0]));

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        uploadPdf(e.dataTransfer.files[0]);
      }
    });
  }

  function renderSecurityPanel(container) {
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">Account Security</h1>
            <p class="panel-subtitle">Single-admin access for ${escapeHtml(state.email)}.</p>
          </div>
        </div>

        <form id="password-form" style="max-width:440px;">
          <div class="field">
            <label for="cur-pw">Current Password</label>
            <input type="password" id="cur-pw" required>
          </div>
          <div class="field">
            <label for="new-pw">New Password (min 8 characters)</label>
            <input type="password" id="new-pw" required minlength="8">
          </div>
          <button type="submit" class="btn btn-solid">Update Password</button>
        </form>
      </div>
    `;

    document.getElementById('password-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('cur-pw').value;
      const newPassword = document.getElementById('new-pw').value;
      try {
        await api('/api/admin/password', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentPassword, newPassword })
        });
        e.target.reset();
        showToast('Admin password updated');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  bootstrap();
})();
