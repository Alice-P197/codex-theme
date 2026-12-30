'use strict';
(() => {
  const S = window.studio;
  const root = document.documentElement;
  const body = document.body;
  const wallpaper = document.getElementById('wallpaper');
  const decor = document.getElementById('decor');
  const particles = document.getElementById('particles');
  const voice = document.getElementById('voice');
  let lastTheme = '';
  let lastWallpaper = '';
  let lastMotion = null;

  function hexToRgb(hex) {
    const h = String(hex || '#7de3c0').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function buildDecor(id) {
    const corners = '<i class="corner tl"><i></i></i><i class="corner tr"><i></i></i><i class="corner bl"><i></i></i><i class="corner br"><i></i></i>';
    if (id === 'luoxiaohei') {
      const sprig = `<svg class="deco-sprig bl" viewBox="0 0 190 150" fill="none" aria-hidden="true"><path d="M-8 154 C 24 128 58 106 98 84" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".7"/><g fill="currentColor"><path d="M27 126 C 14 109 16 90 38 78 C 52 96 48 114 27 126Z" opacity=".76"/><path d="M54 109 C 68 86 87 76 109 80 C 99 100 79 113 54 109Z" opacity=".7"/><path d="M83 91 C 94 66 115 53 138 59 C 127 81 108 95 83 91Z" opacity=".66"/><path d="M8 143 C -8 130 -8 108 6 94 C 24 108 24 128 8 143Z" opacity=".46"/><path d="M108 78 C 120 58 143 49 164 56 C 151 75 131 86 108 78Z" opacity=".42"/></g><g fill="currentColor"><circle cx="74" cy="66" r="2" opacity=".9"/><circle cx="118" cy="42" r="1.4" opacity=".7"/><circle cx="46" cy="58" r="1.1" opacity=".6"/></g></svg>`;
      const sprig2 = `<svg class="deco-sprig tr" viewBox="0 0 150 130" fill="none" aria-hidden="true"><path d="M-8 134 C 24 110 52 92 88 76" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".7"/><g fill="currentColor"><path d="M24 112 C 12 96 16 78 36 68 C 48 84 43 102 24 112Z" opacity=".8"/><path d="M53 94 C 66 74 84 66 104 70 C 95 88 75 99 53 94Z" opacity=".7"/><path d="M82 78 C 93 57 112 48 132 53 C 122 72 103 83 82 78Z" opacity=".66"/></g></svg>`;
      return corners + '<div class="deco-moon-ring"></div>' + sprig + sprig2;
    }
    if (id === 'gufeng') {
      const lattice = `<svg class="deco-lattice br" viewBox="0 0 112 112" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true"><path d="M112 0 V112 H0"/><path d="M112 14 V98 H14"/><path d="M112 28 V84 H28" opacity=".55"/><path d="M112 80 H92 V112 M92 92 H80 V80 H100 V100"/><rect x="44" y="44" width="18" height="18" transform="rotate(45 53 53)"/><path d="M14 44 V28 H28 M98 14 H84 V28" opacity=".75"/></svg>`;
      const lattice2 = `<svg class="deco-lattice tl" viewBox="0 0 112 112" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true"><path d="M112 0 V112 H0"/><path d="M112 14 V98 H14"/><path d="M112 28 V84 H28" opacity=".55"/><path d="M112 80 H92 V112 M92 92 H80 V80 H100 V100"/><rect x="44" y="44" width="18" height="18" transform="rotate(45 53 53)"/></svg>`;
      const cloud = `<svg class="deco-cloudline" viewBox="0 0 190 16" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" aria-hidden="true"><path d="M8 12 H58 a5 5 0 0 1 0 -10 H40 a4 4 0 0 1 0 8 H26"/><path d="M182 12 H132 a5 5 0 0 0 0 -10 H150 a4 4 0 0 0 0 8 H164"/><circle cx="95" cy="8" r="2.2" fill="currentColor" stroke="none"/></svg>`;
      return corners + lattice + lattice2 + cloud + '<div class="deco-seal">岚</div><div class="deco-inscription">青岚入卷</div>';
    }
    if (id === 'aurora') {
      const compass = `<svg class="deco-compass" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.1" aria-hidden="true"><circle cx="32" cy="32" r="19" opacity=".55"/><circle cx="32" cy="32" r="27" opacity=".22"/><path d="M32 3 V61 M3 32 H61" opacity=".34"/><path d="M32 7 L38 32 L32 57 L26 32 Z" fill="currentColor" stroke="none" opacity=".62"/><circle cx="32" cy="32" r="25" stroke-dasharray="1 7" opacity=".5"/></svg>`;
      return corners + '<div class="deco-aurora-line top"></div><div class="deco-aurora-line bottom"></div>' + compass;
    }
    // sunset
    const arcs = `<svg class="deco-arcs" viewBox="0 0 255 255" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="238" cy="238" r="58"/><circle cx="238" cy="238" r="94" opacity=".72"/><circle cx="238" cy="238" r="134" opacity=".52"/><circle cx="238" cy="238" r="178" opacity=".33"/><path d="M130 238 H255 M238 130 V255" opacity=".5"/><path d="M152 238 V210 H180 V238 M212 238 V184 H238 V238" opacity=".55"/></svg>`;
    const suncorner = `<svg class="deco-suncorner" viewBox="0 0 68 68" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 4 H42 M4 4 V42"/><path d="M12 12 H30 M12 12 V30" opacity=".65"/><circle cx="14" cy="14" r="4" fill="currentColor" stroke="none" opacity=".8"/><path d="M34 8 L46 20 M8 34 L20 46" opacity=".55"/></svg>`;
    return corners + '<div class="deco-sunline"></div><div class="deco-dustline"></div>' + suncorner + arcs;
  }

  function buildParticles(id, motion, seedTheme) {
    particles.innerHTML = '';
    const rnd = mulberry32((seedTheme || 17) + 991);
    const frag = document.createDocumentFragment();
    function el(cls, css) { const s = document.createElement('span'); s.className = 'particle ' + cls; s.style.cssText = css; frag.appendChild(s); return s; }
    if (id === 'luoxiaohei' || id === 'gufeng') {
      const type = id === 'luoxiaohei' ? 'leaf' : 'petal';
      const count = id === 'luoxiaohei' ? 10 : 9;
      for (let i = 0; i < count; i++) {
        const size = 6 + rnd() * 9;
        const left = 2 + rnd() * 96;
        const dur = 17 + rnd() * 17;
        const delay = -rnd() * dur;
        const drift = (rnd() * 2 - 1) * 110;
        const op = 0.18 + rnd() * 0.28;
        el(type, `left:${left.toFixed(1)}%;top:-4%;width:${size.toFixed(1)}px;height:${(size * (0.58 + rnd() * .26)).toFixed(1)}px;--drift:${drift.toFixed(0)}px;--p-op:${op.toFixed(2)};animation-duration:${dur.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s;filter:${rnd() > .55 ? 'blur(.4px) ' : ''}drop-shadow(0 0 5px rgba(var(--glow),.24));`);
      }
    } else if (id === 'aurora') {
      for (let i = 0; i < 28; i++) {
        const size = 1 + rnd() * 2.1;
        const left = rnd() * 100, top = rnd() * 88;
        const dur = 2.4 + rnd() * 4.8;
        el('star', `left:${left.toFixed(1)}%;top:${top.toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;--p-op:${(0.4 + rnd() * .45).toFixed(2)};animation-duration:${dur.toFixed(1)}s;animation-delay:${(-rnd() * dur).toFixed(1)}s;`);
      }
    } else if (id === 'sunset') {
      for (let i = 0; i < 13; i++) {
        const size = 1.8 + rnd() * 3.2;
        el('ember', `left:${(3 + rnd() * 94).toFixed(1)}%;top:102%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;--drift:${((rnd() * 2 - 1) * 70).toFixed(0)}px;--p-op:${(0.28 + rnd() * .4).toFixed(2)};animation-duration:${(13 + rnd() * 14).toFixed(1)}s;animation-delay:${(-rnd() * 20).toFixed(1)}s;`);
      }
    }
    particles.appendChild(frag);
  }

  function applyState(vs) {
    if (!vs || !vs.settings) return;
    const a = vs.settings.appearance;
    const t = (vs.themes && vs.themes[a.theme]) || { accent: '#7de3c0', accent2: '#c8f59a', paper: '#ecf8f0', glow: '125,227,192', name: '玄墨' };
    root.style.setProperty('--accent', t.accent);
    root.style.setProperty('--accent2', t.accent2);
    root.style.setProperty('--paper', t.paper);
    root.style.setProperty('--glow', t.glow || hexToRgb(t.accent));
    root.style.setProperty('--deep', t.deep || '#030b09');
    root.style.setProperty('--opacity', String(a.opacity));
    root.style.setProperty('--veil', String(a.veil));
    body.className = body.className.split(/\s+/).filter(c => !c.startsWith('theme-') && c !== 'appearance-off' && c !== 'no-motion').join(' ');
    body.classList.add('theme-' + a.theme);
    body.classList.toggle('appearance-off', !a.enabled);
    body.classList.toggle('no-motion', !a.motion);
    if (vs.wallpaperUrl && vs.wallpaperUrl !== lastWallpaper) {
      wallpaper.style.backgroundImage = `url("${vs.wallpaperUrl}")`;
      if (lastWallpaper && a.motion && wallpaper.animate) {
        try { wallpaper.animate([{ opacity: 0.03, transform: 'scale(1.075)' }, { opacity: Number(a.opacity), transform: 'scale(1.035)' }], { duration: 650, easing: 'cubic-bezier(.22,.8,.28,1)' }); } catch {}
      }
      lastWallpaper = vs.wallpaperUrl;
    }
    const themeChanged = a.theme !== lastTheme;
    if (themeChanged) { decor.innerHTML = buildDecor(a.theme); lastTheme = a.theme; }
    if (themeChanged || a.motion !== lastMotion || !particles.childElementCount) {
      const seed = ['luoxiaohei', 'gufeng', 'aurora', 'sunset'].indexOf(a.theme) + 3;
      buildParticles(a.theme, a.motion, seed);
      lastMotion = a.motion;
    }
  }
  function applyReading(st) { voice.classList.toggle('show', !!(st && st.speaking)); }

  S.overlay.onState(applyState);
  S.overlay.onReading(applyReading);
  S.getState().then(s => { applyState(s); applyReading(s.reading); }).catch(() => {});
})();
