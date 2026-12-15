(() => {
  const canvas = document.getElementById('bg-grid-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;

  const pointer = {
    x: window.innerWidth * 0.62,
    y: window.innerHeight * 0.34,
    tx: window.innerWidth * 0.62,
    ty: window.innerHeight * 0.34,
    hasMoved: false
  };

  let scrollY = window.scrollY || 0;
  let smoothScroll = scrollY;

  const GRID_STEP = 64;

  // Mist lobes for slow organic breathing & damped cursor parallax
  const lobes = [
    {
      ax: 0.24,
      ay: 0.24,
      rx: 0.42,
      speedX: 0.20,
      speedY: 0.15,
      ampX: 65,
      ampY: 45,
      pull: 0.08,
      scrollFactor: 0.05,
      phase: 0.0,
      light: ['rgba(134, 150, 126, 0.20)', 'rgba(134, 150, 126, 0.07)'],
      dark: ['rgba(112, 134, 102, 0.22)', 'rgba(112, 134, 102, 0.07)']
    },
    {
      ax: 0.78,
      ay: 0.36,
      rx: 0.40,
      speedX: 0.16,
      speedY: 0.22,
      ampX: 72,
      ampY: 50,
      pull: 0.11,
      scrollFactor: -0.04,
      phase: 1.7,
      light: ['rgba(196, 194, 178, 0.24)', 'rgba(196, 194, 178, 0.08)'],
      dark: ['rgba(86, 104, 82, 0.20)', 'rgba(86, 104, 82, 0.06)']
    },
    {
      ax: 0.52,
      ay: 0.78,
      rx: 0.44,
      speedX: 0.14,
      speedY: 0.18,
      ampX: 60,
      ampY: 42,
      pull: 0.06,
      scrollFactor: -0.06,
      phase: 3.1,
      light: ['rgba(162, 176, 154, 0.18)', 'rgba(162, 176, 154, 0.06)'],
      dark: ['rgba(132, 138, 122, 0.14)', 'rgba(132, 138, 122, 0.04)']
    }
  ];

  // Drifting architectural registration marks
  const marks = [];
  function seedMarks() {
    marks.length = 0;
    const cols = Math.max(4, Math.ceil(width / GRID_STEP) + 2);
    const rows = Math.max(4, Math.ceil(height / GRID_STEP) + 2);
    const targetCount = Math.min(28, Math.max(14, Math.round((cols * rows) / 11)));

    for (let i = 0; i < targetCount; i++) {
      const col = Math.floor((i * 7 + 3) % cols);
      const row = Math.floor((i * 5 + 2) % rows);
      marks.push({
        baseX: col * GRID_STEP,
        baseY: row * GRID_STEP,
        vx: (i % 2 === 0 ? 1 : -1) * (3.2 + (i % 5) * 1.1),
        vy: ((i % 3) - 1) * 2.8 - 2.0,
        phase: i * 0.9,
        kind: i % 5 === 0 ? 'bracket' : i % 3 === 0 ? 'circle-cross' : 'cross',
        size: i % 5 === 0 ? 8 : 5.8,
        baseAlpha: 0.095 + (i % 4) * 0.028
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!pointer.hasMoved) {
      pointer.x = pointer.tx = width * 0.62;
      pointer.y = pointer.ty = height * 0.34;
    }
    seedMarks();
  }

  function wrap(val, max, pad) {
    const span = max + pad * 2;
    return ((((val + pad) % span) + span) % span) - pad;
  }

  function drawMistLobe(cx, cy, radius, inner, mid) {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.5, mid);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFrame(nowMs) {
    const t = nowMs * 0.001;
    const reduced = reducedMotionQuery.matches;
    const isDark = document.documentElement.dataset.theme === 'dark';

    smoothScroll += (scrollY - smoothScroll) * 0.08;

    if (!pointer.hasMoved && !reduced) {
      pointer.tx = width * (0.56 + Math.sin(t * 0.24) * 0.14);
      pointer.ty = height * (0.34 + Math.cos(t * 0.20) * 0.12);
    }
    pointer.x += (pointer.tx - pointer.x) * 0.055;
    pointer.y += (pointer.ty - pointer.y) * 0.055;

    ctx.clearRect(0, 0, width, height);

    // Layer 1: Cursor-Responsive Mist & Soft Light Wash
    const baseDim = Math.max(width, height);
    const dxCenter = pointer.x - width * 0.5;
    const dyCenter = pointer.y - height * 0.5;

    for (const lobe of lobes) {
      const driftX = reduced ? 0 : Math.sin(t * lobe.speedX + lobe.phase) * lobe.ampX;
      const driftY = reduced ? 0 : Math.cos(t * lobe.speedY + lobe.phase * 1.3) * lobe.ampY;
      const breathe = reduced ? 1 : 1 + Math.sin(t * 0.35 + lobe.phase) * 0.06;

      const cx = lobe.ax * width + driftX + dxCenter * lobe.pull;
      const cy = lobe.ay * height + driftY + dyCenter * lobe.pull + (smoothScroll * lobe.scrollFactor) % (height * 0.35);
      const radius = baseDim * lobe.rx * breathe;
      const [inner, mid] = isDark ? lobe.dark : lobe.light;

      drawMistLobe(cx, cy, radius, inner, mid);
    }

    // Damped cursor-following soft light wash
    const washRadius = Math.max(280, baseDim * 0.28);
    if (isDark) {
      drawMistLobe(pointer.x, pointer.y, washRadius, 'rgba(154, 176, 142, 0.15)', 'rgba(120, 140, 110, 0.06)');
      drawMistLobe(pointer.x, pointer.y, washRadius * 0.46, 'rgba(220, 230, 212, 0.08)', 'rgba(220, 230, 212, 0.02)');
    } else {
      drawMistLobe(pointer.x, pointer.y, washRadius, 'rgba(126, 146, 118, 0.16)', 'rgba(176, 190, 168, 0.07)');
      drawMistLobe(pointer.x, pointer.y, washRadius * 0.46, 'rgba(252, 252, 248, 0.26)', 'rgba(252, 252, 248, 0.08)');
    }

    // Layer 2: Blended UI Grid & Major Column Guides
    const driftX = reduced ? 0 : (t * 2.8) % GRID_STEP;
    const driftY = reduced ? 0 : (t * 1.8 - smoothScroll * 0.15) % GRID_STEP;

    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark ? 'rgba(236, 238, 232, 0.036)' : 'rgba(38, 40, 37, 0.026)';
    ctx.beginPath();
    for (let x = ((driftX % GRID_STEP) + GRID_STEP) % GRID_STEP - GRID_STEP; x < width + GRID_STEP; x += GRID_STEP) {
      const px = Math.round(x) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
    }
    for (let y = ((driftY % GRID_STEP) + GRID_STEP) % GRID_STEP - GRID_STEP; y < height + GRID_STEP; y += GRID_STEP) {
      const py = Math.round(y) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
    }
    ctx.stroke();

    const majorStep = GRID_STEP * 4;
    const mDriftX = reduced ? 0 : (t * 2.8) % majorStep;
    const mDriftY = reduced ? 0 : (t * 1.8 - smoothScroll * 0.15) % majorStep;
    ctx.strokeStyle = isDark ? 'rgba(142, 161, 132, 0.068)' : 'rgba(107, 120, 101, 0.044)';
    ctx.beginPath();
    for (let x = ((mDriftX % majorStep) + majorStep) % majorStep - majorStep; x < width + majorStep; x += majorStep) {
      const px = Math.round(x) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
    }
    for (let y = ((mDriftY % majorStep) + majorStep) % majorStep - majorStep; y < height + majorStep; y += majorStep) {
      const py = Math.round(y) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
    }
    ctx.stroke();

    // Layer 3: Drifting Registration Marks illuminated near cursor light wash
    for (const m of marks) {
      const x = wrap(m.baseX + (reduced ? 0 : t * m.vx), width, 40);
      const y = wrap(m.baseY + (reduced ? 0 : t * m.vy - smoothScroll * 0.22), height, 40);

      const pulse = reduced ? 0 : Math.sin(t * 0.8 + m.phase) * 0.045;
      let proximityBoost = 0;
      const dist = Math.hypot(x - pointer.x, y - pointer.y);
      if (dist < 190) {
        proximityBoost = (1 - dist / 190) * 0.16;
      }

      const alpha = Math.max(0.05, Math.min(0.34, m.baseAlpha + pulse + proximityBoost));
      ctx.strokeStyle = isDark
        ? `rgba(164, 184, 154, ${alpha.toFixed(3)})`
        : `rgba(98, 112, 92, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.95;

      const s = m.size;
      if (m.kind === 'cross') {
        ctx.beginPath();
        ctx.moveTo(x - s, y);
        ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s);
        ctx.lineTo(x, y + s);
        ctx.stroke();
      } else if (m.kind === 'circle-cross') {
        ctx.beginPath();
        ctx.arc(x, y, s * 0.85, 0, Math.PI * 2);
        ctx.moveTo(x - s * 1.25, y);
        ctx.lineTo(x - s * 0.45, y);
        ctx.moveTo(x + s * 0.45, y);
        ctx.lineTo(x + s * 1.25, y);
        ctx.moveTo(x, y - s * 1.25);
        ctx.lineTo(x, y - s * 0.45);
        ctx.moveTo(x, y + s * 0.45);
        ctx.lineTo(x, y + s * 1.25);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x - s, y - s * 0.35);
        ctx.lineTo(x - s, y - s);
        ctx.lineTo(x - s * 0.35, y - s);
        ctx.moveTo(x + s * 0.35, y + s);
        ctx.lineTo(x + s, y + s);
        ctx.lineTo(x + s, y + s * 0.35);
        ctx.stroke();
      }
    }
  }

  function loop(now) {
    drawFrame(now);
    if (!reducedMotionQuery.matches && !document.hidden) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  function start() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    drawFrame(performance.now());
    if (!reducedMotionQuery.matches && !document.hidden) {
      rafId = requestAnimationFrame(loop);
    }
  }

  window.addEventListener('resize', () => {
    resize();
    start();
  });

  window.addEventListener('scroll', () => {
    scrollY = window.scrollY || 0;
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    pointer.tx = e.clientX;
    pointer.ty = e.clientY;
    pointer.hasMoved = true;
  }, { passive: true });

  window.addEventListener('pointerleave', () => {
    pointer.hasMoved = false;
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) start();
  });

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', start);
  }

  resize();
  start();
})();
