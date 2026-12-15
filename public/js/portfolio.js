(() => {
  const appRoot = document.getElementById('app-root');
  const navLinks = document.getElementById('nav-links');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const resumeModal = document.getElementById('resume-modal');
  const resumeFrameWrap = document.getElementById('resume-frame-wrap');
  const resumeMeta = document.getElementById('resume-modal-meta');
  const resumeOpenTabBtn = document.getElementById('resume-open-tab-btn');
  const resumeDownloadBtn = document.getElementById('resume-download-btn');
  const resumeCloseBtn = document.getElementById('resume-close-btn');
  const navResumeBtn = document.getElementById('nav-resume-btn');
  const navBrandName = document.getElementById('nav-brand-name');
  const toastEl = document.getElementById('toast');
  const lightbox = document.getElementById('gallery-lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbCap = document.getElementById('lightbox-caption');
  const lbCounter = document.getElementById('lightbox-counter');
  const lbPrev = document.getElementById('lightbox-prev-btn');
  const lbNext = document.getElementById('lightbox-next-btn');
  const lbClose = document.getElementById('lightbox-close-btn');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  const themeToggleIcon = document.getElementById('theme-toggle-icon');
  const themeToggleLabel = document.getElementById('theme-toggle-label');

  function syncThemeButton(theme) {
    if (themeToggleBtn) {
      const isDark = theme === 'dark';
      themeToggleBtn.setAttribute('aria-pressed', String(isDark));
      themeToggleIcon.textContent = isDark ? '☀' : '☾';
      themeToggleLabel.textContent = isDark ? 'Light' : 'Dark';
    }
  }

  function applyTheme(theme) {
    const resolved = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = resolved;
    try {
      localStorage.setItem('portfolio_theme', resolved);
    } catch {}
    syncThemeButton(resolved);
  }

  syncThemeButton(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }

  let portfolioData = null;
  let isStaticMode = false;
  let toastTimer = null;
  let activeLightboxItems = [];
  let activeLightboxIdx = 0;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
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
    if (!bytes) return 'PDF';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function safeUrl(url) {
    const u = String(url || '').trim();
    if (/^(https?:\/\/|mailto:|tel:|\/)/i.test(u)) {
      if (isStaticMode) {
        if (u.startsWith('/api/uploads/')) {
          return u.replace(/^\/api\/uploads\//, '/uploads/');
        }
        if (u.startsWith('/api/resume')) {
          return '/uploads/resume.pdf';
        }
      }
      return u;
    }
    return '#';
  }

  async function fetchPortfolio() {
    let data = null;
    try {
      const res = await fetch('/api/portfolio', { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        data = await res.json();
        isStaticMode = false;
      }
    } catch {}

    if (!data) {
      const staticRes = await fetch('/data/portfolio.json', { cache: 'no-store' });
      if (!staticRes.ok) throw new Error('Failed to load portfolio');
      data = await staticRes.json();
      isStaticMode = true;
    }

    portfolioData = data;
    if (portfolioData.profile && portfolioData.profile.name) {
      navBrandName.textContent = portfolioData.profile.name;
      document.title = `${portfolioData.profile.name} — ${portfolioData.profile.role || 'Senior UI/UX Designer'}`;
    }
    return portfolioData;
  }

  function observeReveals() {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    els.forEach((el) => io.observe(el));
  }

  function renderHome() {
    const p = portfolioData.profile || {};
    const projects = portfolioData.projects || [];
    const experience = [...(portfolioData.experience || [])].sort(
      (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
    );
    const recs = portfolioData.recommendations || [];

    const aboutParagraphs = String(p.about || '')
      .split(/\n\s*\n/)
      .filter((s) => s.trim())
      .map((para) => `<p>${escapeHtml(para.trim())}</p>`)
      .join('');

    const projectCards = projects
      .map((proj, idx) => {
        const tags = (proj.tags || [])
          .slice(0, 4)
          .map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`)
          .join('');
        const num = String(idx + 1).padStart(2, '0');
        return `
          <article class="project-card reveal" data-slug="${escapeHtml(proj.slug)}" tabindex="0" role="link" aria-label="Open case study ${escapeHtml(proj.title)}">
            <div class="project-cover-wrap">
              <img class="project-cover" src="${escapeHtml(safeUrl(proj.coverImage))}" alt="${escapeHtml(proj.title)} cover preview" loading="eager">
            </div>
            <div class="project-body">
              <div>
                <div class="project-meta">
                  <span>${num} · ${escapeHtml(proj.role || 'Product Design')}</span>
                  <span>${escapeHtml(proj.year || '')}</span>
                </div>
                <h3 class="project-title">${escapeHtml(proj.title)}</h3>
                <p class="project-desc">${escapeHtml(proj.description)}</p>
              </div>
              <div class="project-footer">
                <div class="tags-row">${tags}</div>
                <span class="read-more-arrow">Case Study →</span>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    const timelineItems = experience
      .map(
        (exp) => `
          <article class="timeline-item reveal">
            <span class="timeline-node" aria-hidden="true"></span>
            <div>
              <div class="timeline-date">${escapeHtml(exp.dateRange || '')}</div>
              ${exp.location ? `<div class="timeline-location">${escapeHtml(exp.location)}</div>` : ''}
            </div>
            <div>
              <h3 class="timeline-role">${escapeHtml(exp.role || '')}</h3>
              <div class="timeline-org">${escapeHtml(exp.organization || '')}</div>
              ${exp.summary ? `<p class="timeline-summary">${escapeHtml(exp.summary)}</p>` : ''}
            </div>
          </article>
        `
      )
      .join('');

    const recCards = recs
      .map(
        (r) => `
          <blockquote class="rec-card reveal" style="margin:0;">
            <div>
              <div class="rec-quote-mark" aria-hidden="true">“</div>
              <p class="rec-comment">${escapeHtml(r.comment)}</p>
            </div>
            <footer class="rec-author">
              <div class="rec-name">${escapeHtml(r.name)}</div>
              <div class="rec-meta">${escapeHtml(r.role)}${r.company ? ' · ' + escapeHtml(r.company) : ''}</div>
            </footer>
          </blockquote>
        `
      )
      .join('');

    const socialLinks = (p.socialLinks || [])
      .map(
        (s) => `
          <a href="${escapeHtml(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer" class="social-item">
            <span>${escapeHtml(s.label)}</span>
            <span aria-hidden="true">↗</span>
          </a>
        `
      )
      .join('');

    appRoot.innerHTML = `
      <section class="hero">
        <div class="container">
          <div class="hero-meta-row reveal">
            <span class="pill-badge">
              <span class="pulse-dot" aria-hidden="true"></span>
              <span>${escapeHtml(p.availability || 'Available for select roles')}</span>
            </span>
            <span class="pill-badge">${escapeHtml(p.yearsExperience || '7+ Years')} Experience</span>
          </div>

          <h1 class="hero-title reveal">${escapeHtml(p.heroStatement || '')}</h1>

          <div class="hero-subgrid reveal">
            <p class="hero-role">
              <strong>${escapeHtml(p.name || 'Elena Vance')}</strong> — ${escapeHtml(p.role || 'Senior UI/UX Designer')}${p.location ? ' based in ' + escapeHtml(p.location) : ''}.
            </p>
            <div class="hero-actions">
              <a href="#work" class="btn-primary" id="hero-work-btn">Selected Work ↓</a>
              <button type="button" class="btn-secondary" id="hero-resume-btn">Preview Resume</button>
            </div>
          </div>
        </div>
      </section>

      <section class="section" id="work">
        <div class="container">
          <div class="section-header reveal">
            <div>
              <p class="section-eyebrow">01 / Selected Work</p>
              <h2 class="section-title">Product Case Studies</h2>
            </div>
            <span class="section-count">${String(projects.length).padStart(2, '0')} Projects</span>
          </div>

          <div class="projects-grid">
            ${projectCards || '<p>No projects published yet.</p>'}
          </div>
        </div>
      </section>

      <section class="section" id="about">
        <div class="container">
          <div class="section-header reveal">
            <div>
              <p class="section-eyebrow">02 / About & Experience</p>
              <h2 class="section-title">Practice, Story & Career</h2>
            </div>
          </div>

          <div class="about-grid">
            <aside class="about-facts reveal">
              <div>
                <span class="fact-label">Role</span>
                <span class="fact-value">${escapeHtml(p.role || '')}</span>
              </div>
              <div>
                <span class="fact-label">Experience</span>
                <span class="fact-value">${escapeHtml(p.yearsExperience || '7+ Years')}</span>
              </div>
              <div>
                <span class="fact-label">Location</span>
                <span class="fact-value">${escapeHtml(p.location || 'Remote / San Francisco')}</span>
              </div>
              <div>
                <span class="fact-label">Availability</span>
                <span class="fact-value">${escapeHtml(p.availability || '')}</span>
              </div>
            </aside>
            <div class="about-prose reveal">
              ${aboutParagraphs}
            </div>
          </div>

          <div class="about-experience-block">
            <div class="about-sub-header reveal">
              <h3 class="about-sub-title">Career Timeline</h3>
              <span class="section-count">${String(experience.length).padStart(2, '0')} Roles</span>
            </div>
            <div class="timeline">
              ${timelineItems || '<p>No experience entries added yet.</p>'}
            </div>
          </div>
        </div>
      </section>

      <section class="section" id="recommendations">
        <div class="container">
          <div class="section-header reveal">
            <div>
              <p class="section-eyebrow">03 / Endorsements</p>
              <h2 class="section-title">Kind Words from Mentors & Peers</h2>
            </div>
            <span class="section-count">${String(recs.length).padStart(2, '0')} Notes</span>
          </div>

          <div class="recs-grid">
            ${recCards || '<p>No recommendations added yet.</p>'}
          </div>
        </div>
      </section>

      <footer class="contact-section" id="contact">
        <div class="container">
          <div class="contact-grid reveal">
            <div>
              <p class="section-eyebrow">04 / Contact</p>
              <h2 class="contact-headline">Let's build something calm and enduring.</h2>
              <div class="contact-details-stack">
                <div>
                  <span class="contact-field-label">Email</span>
                  <div class="email-row">
                    <a href="mailto:${escapeHtml(p.email || '')}" class="email-link" id="contact-email-link">${escapeHtml(p.email || '')}</a>
                    <button type="button" class="copy-btn" id="copy-email-btn">Copy Email</button>
                  </div>
                </div>
                ${
                  p.phone
                    ? `
                <div>
                  <span class="contact-field-label">Mobile</span>
                  <div class="email-row">
                    <a href="tel:${escapeHtml(String(p.phone).replace(/[^+\d]/g, ''))}" class="email-link" id="contact-phone-link">${escapeHtml(p.phone)}</a>
                    <button type="button" class="copy-btn" id="copy-phone-btn">Copy Number</button>
                  </div>
                </div>
                `
                    : ''
                }
              </div>
            </div>
            <div class="social-list">
              ${socialLinks}
            </div>
          </div>

          <div class="footer-bar">
            <span>© ${new Date().getFullYear()} ${escapeHtml(p.name || 'Elena Vance')}. Crafted with intention.</span>
            ${isStaticMode ? '' : '<a href="/admin" class="footer-admin-link">Studio Login →</a>'}
          </div>
        </div>
      </footer>
    `;

    document.getElementById('hero-resume-btn').addEventListener('click', openResumeModal);

    document.getElementById('copy-email-btn').addEventListener('click', async () => {
      const email = p.email || '';
      try {
        await navigator.clipboard.writeText(email);
        showToast('Email copied to clipboard');
      } catch {
        showToast(email);
      }
    });

    const copyPhoneBtn = document.getElementById('copy-phone-btn');
    if (copyPhoneBtn) {
      copyPhoneBtn.addEventListener('click', async () => {
        const phone = p.phone || '';
        try {
          await navigator.clipboard.writeText(phone);
          showToast('Mobile number copied to clipboard');
        } catch {
          showToast(phone);
        }
      });
    }

    document.querySelectorAll('.project-card').forEach((card) => {
      const open = () => navigateTo('/project/' + encodeURIComponent(card.dataset.slug));
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });

    observeReveals();
  }

  function renderProjectDetail(slug) {
    const projects = portfolioData.projects || [];
    const idx = projects.findIndex((item) => item.slug === slug || item.id === slug);
    const proj = idx >= 0 ? projects[idx] : null;

    if (!proj) {
      appRoot.innerHTML = `
        <section class="case-study-shell">
          <div class="container">
            <button type="button" class="back-btn" id="back-home-btn">← Back to Portfolio</button>
            <h1 class="case-title">Project not found</h1>
            <p class="case-summary">This case study may have been moved or unpublished.</p>
          </div>
        </section>
      `;
      document.getElementById('back-home-btn').addEventListener('click', () => navigateTo('/'));
      return;
    }

    const nextProj = projects.length > 1 ? projects[(idx + 1) % projects.length] : null;
    const tags = (proj.tags || []).map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('');
    const extLinks = (proj.links || [])
      .map(
        (l) => `
          <a href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer" class="btn-secondary" style="padding: 9px 18px; font-size: 0.88rem;">
            ${escapeHtml(l.label)} ↗
          </a>
        `
      )
      .join('');

    const blocks = Array.isArray(proj.blocks) ? proj.blocks.filter((b) => b && ((b.type === 'text' && String(b.content || '').trim()) || (b.type === 'image' && b.url))) : [];
    const gallery = Array.isArray(proj.galleryImages) ? proj.galleryImages.filter((g) => g && g.url) : [];
    const pdfDoc = proj.caseStudyPdf && proj.caseStudyPdf.url ? proj.caseStudyPdf : null;
    const hasText = Boolean(String(proj.caseStudy || '').trim());

    // Collect all viewable images in display order for fullscreen lightbox navigation
    const lightboxItems = [];
    if (proj.coverImage) {
      lightboxItems.push({ url: proj.coverImage, caption: proj.title + ' — Cover' });
    }

    let contentHtml = '';
    if (blocks.length > 0) {
      contentHtml = `<div class="case-blocks-stack">${blocks
        .map((b) => {
          if (b.type === 'text') {
            return `<div class="markdown-prose reveal">${window.renderSafeMarkdown(b.content)}</div>`;
          }
          const lbIdx = lightboxItems.length;
          lightboxItems.push({ url: b.url, caption: b.caption || '' });
          return `
            <figure class="case-gallery-figure case-block-image reveal" data-lb-idx="${lbIdx}" tabindex="0" role="button" aria-label="View full screen image${b.caption ? ': ' + escapeHtml(b.caption) : ''}">
              <img src="${escapeHtml(safeUrl(b.url))}" alt="${escapeHtml(b.caption || proj.title)}">
              ${b.caption ? `<figcaption class="case-gallery-caption">${escapeHtml(b.caption)}</figcaption>` : ''}
            </figure>
          `;
        })
        .join('')}</div>`;
    } else {
      const galleryHtml = gallery.length
        ? `
          <section class="case-gallery-section reveal">
            <h2 class="case-section-label">Project Screens & Artifacts (${gallery.length})</h2>
            <div class="case-gallery-grid">
              ${gallery
                .map((g, i) => {
                  const lbIdx = lightboxItems.length;
                  lightboxItems.push({ url: g.url, caption: g.caption || '' });
                  return `
                <figure class="case-gallery-figure" data-lb-idx="${lbIdx}" tabindex="0" role="button" aria-label="View full screen image ${i + 1}${g.caption ? ': ' + escapeHtml(g.caption) : ''}">
                  <img src="${escapeHtml(safeUrl(g.url))}" alt="${escapeHtml(g.caption || proj.title + ' screen ' + (i + 1))}">
                  ${g.caption ? `<figcaption class="case-gallery-caption">${escapeHtml(g.caption)}</figcaption>` : ''}
                </figure>
              `;
                })
                .join('')}
            </div>
          </section>
        `
        : '';
      const proseHtml = hasText
        ? `<div class="markdown-prose reveal">${window.renderSafeMarkdown(proj.caseStudy)}</div>`
        : !gallery.length && !pdfDoc
          ? `<div class="markdown-prose reveal"><p>No case study details added yet.</p></div>`
          : '';
      contentHtml = galleryHtml + proseHtml;
    }

    const pdfUrl = pdfDoc ? safeUrl(pdfDoc.url) : '';
    const pdfInlineUrl = pdfUrl ? (isStaticMode ? `${pdfUrl}#view=FitH` : `${pdfUrl}?disposition=inline#view=FitH`) : '';
    const pdfOpenUrl = pdfUrl ? (isStaticMode ? pdfUrl : `${pdfUrl}?disposition=inline`) : '';
    const pdfDownloadUrl = pdfUrl ? (isStaticMode ? pdfUrl : `${pdfUrl}?download=1`) : '';

    const pdfHtml = pdfDoc
      ? `
        <section class="case-pdf-section reveal">
          <div class="case-pdf-header">
            <div>
              <div style="font-weight:600;">${escapeHtml(pdfDoc.filename || 'Case Study Deck.pdf')}</div>
              <div class="resume-modal-meta">${formatBytes(pdfDoc.sizeBytes)} · Embedded PDF Case Study</div>
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <a href="${escapeHtml(pdfOpenUrl)}" target="_blank" rel="noopener noreferrer" class="btn-secondary" style="padding:8px 16px; font-size:0.85rem;">Open Tab ↗</a>
              <a href="${escapeHtml(pdfDownloadUrl)}" download="${escapeHtml(pdfDoc.filename || 'Project.pdf')}" class="btn-primary" style="padding:8px 18px; font-size:0.85rem;">Download PDF ↓</a>
            </div>
          </div>
          <iframe class="case-pdf-frame" src="${escapeHtml(pdfInlineUrl)}" title="${escapeHtml(proj.title)} PDF"></iframe>
        </section>
      `
      : '';

    appRoot.innerHTML = `
      <article class="case-study-shell">
        <div class="container">
          <div class="case-study-inner">
            <button type="button" class="back-btn" id="back-home-btn">← Back to Selected Work</button>

            <header class="case-header reveal">
              <div class="project-meta" style="justify-content:flex-start; gap: 18px;">
                <span>${escapeHtml(proj.role || 'Product Design')}</span>
                <span>·</span>
                <span>${escapeHtml(proj.year || '')}</span>
              </div>
              <h1 class="case-title">${escapeHtml(proj.title)}</h1>
              <p class="case-summary">${escapeHtml(proj.description)}</p>
              <div class="tags-row">${tags}</div>
              ${extLinks ? `<div class="case-links-row">${extLinks}</div>` : ''}
            </header>

            <div class="case-cover-frame reveal" data-lb-idx="0" tabindex="0" role="button" aria-label="View cover image full screen">
              <img src="${escapeHtml(safeUrl(proj.coverImage))}" alt="${escapeHtml(proj.title)} cover image">
            </div>

            ${contentHtml}
            ${pdfHtml}

            ${
              nextProj
                ? `
              <div class="case-next-bar reveal">
                <div>
                  <span class="fact-label">Next Case Study</span>
                  <div style="font-family: var(--font-display); font-size: 1.35rem;">${escapeHtml(nextProj.title)}</div>
                </div>
                <button type="button" class="btn-primary" id="next-project-btn">Read Next →</button>
              </div>
            `
                : ''
            }
          </div>
        </div>
      </article>
    `;

    activeLightboxItems = lightboxItems;
    appRoot.querySelectorAll('[data-lb-idx]').forEach((el) => {
      const open = () => showLightboxAt(Number(el.dataset.lbIdx), proj.title);
      el.addEventListener('click', open);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });

    document.getElementById('back-home-btn').addEventListener('click', () => navigateTo('/'));
    if (nextProj) {
      document.getElementById('next-project-btn').addEventListener('click', () => {
        navigateTo('/project/' + encodeURIComponent(nextProj.slug));
      });
    }
    observeReveals();
  }

  function showLightboxAt(index, fallbackTitle) {
    if (!activeLightboxItems.length) return;
    activeLightboxIdx = ((index % activeLightboxItems.length) + activeLightboxItems.length) % activeLightboxItems.length;
    const item = activeLightboxItems[activeLightboxIdx];
    lbImg.src = safeUrl(item.url);
    lbImg.alt = item.caption || fallbackTitle || 'Project image';
    lbCap.textContent = item.caption || '';
    lbCounter.textContent = `${activeLightboxIdx + 1} / ${activeLightboxItems.length}`;
    const multi = activeLightboxItems.length > 1;
    lbPrev.hidden = !multi;
    lbNext.hidden = !multi;
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
  }

  lbClose.addEventListener('click', closeLightbox);
  lbPrev.addEventListener('click', (e) => {
    e.stopPropagation();
    showLightboxAt(activeLightboxIdx - 1);
  });
  lbNext.addEventListener('click', (e) => {
    e.stopPropagation();
    showLightboxAt(activeLightboxIdx + 1);
  });
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target.classList.contains('lightbox-stage') || e.target.classList.contains('lightbox-img-wrap')) {
      closeLightbox();
    }
  });

  function openResumeModal() {
    const resume = (portfolioData && portfolioData.resume) || {};
    const stamp = resume.updatedAt ? new Date(resume.updatedAt).toLocaleDateString() : 'Current';
    const ver = encodeURIComponent(resume.updatedAt || Date.now());
    const inlineSrc = isStaticMode ? `/uploads/resume.pdf?v=${ver}#view=FitH` : `/api/resume?disposition=inline&v=${ver}#view=FitH`;
    const openHref = isStaticMode ? `/uploads/resume.pdf?v=${ver}` : `/api/resume?disposition=inline&v=${ver}`;
    const dlHref = isStaticMode ? `/uploads/resume.pdf?v=${ver}` : `/api/resume?download=1&v=${ver}`;
    resumeMeta.textContent = `${resume.filename || 'Resume.pdf'} · ${formatBytes(resume.sizeBytes)} · Updated ${stamp}`;
    resumeFrameWrap.innerHTML = '';
    const frame = document.createElement('iframe');
    frame.id = 'resume-iframe';
    frame.className = 'resume-iframe';
    frame.title = 'Resume PDF Preview';
    frame.src = inlineSrc;
    resumeFrameWrap.appendChild(frame);
    if (resumeOpenTabBtn) resumeOpenTabBtn.href = openHref;
    resumeDownloadBtn.href = dlHref;
    resumeDownloadBtn.setAttribute('download', resume.filename || 'Resume.pdf');
    resumeModal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeResumeModal() {
    resumeFrameWrap.innerHTML = '';
    resumeModal.classList.remove('open');
    document.body.style.overflow = '';
  }

  async function renderRoute() {
    await fetchPortfolio();
    const path = window.location.pathname;
    if (path.startsWith('/project/')) {
      const slug = decodeURIComponent(path.slice('/project/'.length));
      renderProjectDetail(slug);
    } else {
      renderHome();
      if (window.location.hash) {
        const target = document.querySelector(window.location.hash);
        if (target) {
          setTimeout(() => target.scrollIntoView({ behavior: 'smooth' }), 60);
        }
      }
    }
  }

  function navigateTo(url) {
    history.pushState({}, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderRoute();
  }

  // Event bindings
  navResumeBtn.addEventListener('click', openResumeModal);
  resumeCloseBtn.addEventListener('click', closeResumeModal);
  resumeModal.addEventListener('click', (e) => {
    if (e.target === resumeModal) closeResumeModal();
  });
  document.addEventListener('keydown', (e) => {
    const lbOpen = lightbox.classList.contains('open');
    if (e.key === 'Escape') {
      if (resumeModal.classList.contains('open')) closeResumeModal();
      if (lbOpen) closeLightbox();
    } else if (lbOpen && e.key === 'ArrowLeft' && !lbPrev.hidden) {
      showLightboxAt(activeLightboxIdx - 1);
    } else if (lbOpen && e.key === 'ArrowRight' && !lbNext.hidden) {
      showLightboxAt(activeLightboxIdx + 1);
    }
  });

  mobileMenuBtn.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
  });

  document.getElementById('brand-home-link').addEventListener('click', (e) => {
    e.preventDefault();
    navLinks.classList.remove('open');
    navigateTo('/');
  });

  navLinks.querySelectorAll('a[data-section]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      navLinks.classList.remove('open');
      const sec = a.dataset.section;
      if (window.location.pathname.startsWith('/project/')) {
        history.pushState({}, '', '/#' + sec);
        renderRoute();
      } else {
        const target = document.getElementById(sec);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  window.addEventListener('popstate', renderRoute);

  renderRoute().catch((err) => {
    appRoot.innerHTML = `<div class="container" style="padding: 80px 24px;"><h2>Unable to load portfolio</h2><p>${escapeHtml(err.message)}</p></div>`;
  });
})();
