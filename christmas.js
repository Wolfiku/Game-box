// ── Game-Box Weihnachtsdesign (20.–27. Dezember) ─────────────────────────────
(() => {
  const params = new URLSearchParams(window.location.search);
  const override = params.get('christmas') ?? params.get('xmas');
  const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);

  function isChristmasPeriod(now = new Date()) {
    // Dezember hat in JS getMonth() === 11; aktiv vom 20. bis einschließlich 27. Dezember
    return now.getMonth() === 11 && now.getDate() >= 20 && now.getDate() <= 27;
  }

  const active =
    override === '0' || override === 'false'
      ? false
      : override === '1' || override === 'true' || isLocalhost || isChristmasPeriod();

  if (!active) return;

  document.documentElement.classList.add('theme-christmas');

  const ICON_SVG = `
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <line x1="12" y1="2" x2="12" y2="22"/>
      <line x1="4.93" y1="7" x2="19.07" y2="17"/>
      <line x1="19.07" y1="7" x2="4.93" y2="17"/>
      <polyline points="9.5 4.5 12 7 14.5 4.5"/>
      <polyline points="9.5 19.5 12 17 14.5 19.5"/>
      <polyline points="4.5 10.5 7.5 9.5 6.5 6.5"/>
      <polyline points="19.5 13.5 16.5 14.5 17.5 17.5"/>
      <polyline points="17.5 6.5 16.5 9.5 19.5 10.5"/>
      <polyline points="6.5 17.5 7.5 14.5 4.5 13.5"/>
    </svg>`;

  function createBanner(variantClass) {
    const box = document.createElement('div');
    box.className = `xmas-banner ${variantClass}`;
    box.setAttribute('role', 'status');
    box.innerHTML = `
      <span class="xmas-banner-icon">${ICON_SVG}</span>
      <span class="xmas-banner-copy">
        <strong class="xmas-banner-title">Frohe Weihnachten!</strong>
        <span class="xmas-banner-sub">Danke fürs Verwenden von GameBox.</span>
      </span>`;
    return box;
  }

  function mountBanners() {
    const nopwaMinimal = document.querySelector('#screen-nopwa .nopwa-minimal');
    const nopwaInstall = document.getElementById('btn-pwa-install');
    if (nopwaMinimal && nopwaInstall && !nopwaMinimal.querySelector('.xmas-banner')) {
      nopwaMinimal.insertBefore(createBanner('xmas-banner--nopwa'), nopwaInstall);
    }

    const sidebar = document.querySelector('#home-page-start .start-sidebar');
    const allGamesBtn = document.getElementById('btn-all-games');
    if (sidebar && allGamesBtn && !sidebar.querySelector('.xmas-banner')) {
      sidebar.insertBefore(createBanner('xmas-banner--sidebar'), allGamesBtn);
    }

    const authForm = document.getElementById('auth-form');
    const authTitle = document.getElementById('auth-title');
    if (authForm && authTitle && !authForm.querySelector('.xmas-banner')) {
      authForm.insertBefore(createBanner('xmas-banner--auth'), authTitle);
    }
  }

  function mountLights() {
    if (document.querySelector('.xmas-lights')) return;
    const lights = document.createElement('div');
    lights.className = 'xmas-lights';
    lights.setAttribute('aria-hidden', 'true');

    const wire = document.createElement('div');
    wire.className = 'xmas-wire';
    lights.appendChild(wire);

    const palette = [
      { color: '#ffd875', glow: 'rgba(255, 216, 117, 0.6)' },
      { color: '#ef4444', glow: 'rgba(239, 68, 68, 0.55)' },
      { color: '#4ade80', glow: 'rgba(74, 222, 128, 0.5)' },
      { color: '#93c5fd', glow: 'rgba(147, 197, 253, 0.55)' }
    ];

    const count = Math.max(14, Math.min(28, Math.floor(window.innerWidth / 64)));
    for (let i = 0; i < count; i++) {
      const bulb = document.createElement('span');
      const tone = palette[i % palette.length];
      bulb.className = 'xmas-bulb';
      bulb.style.setProperty('--bulb-color', tone.color);
      bulb.style.setProperty('--bulb-glow', tone.glow);
      bulb.style.setProperty('--bulb-dur', `${(2.2 + (i % 5) * 0.45).toFixed(2)}s`);
      bulb.style.setProperty('--bulb-delay', `${((i % 4) * 0.4).toFixed(2)}s`);
      lights.appendChild(bulb);
    }
    document.body.appendChild(lights);
  }

  function mountSnow() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.querySelector('.xmas-snow')) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'xmas-snow';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let flakes = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = Math.max(24, Math.min(70, Math.floor(width / 22)));
      while (flakes.length < targetCount) {
        flakes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 1.1 + Math.random() * 2.4,
          vy: 0.45 + Math.random() * 0.95,
          vx: (Math.random() - 0.5) * 0.35,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.28 + Math.random() * 0.55
        });
      }
      if (flakes.length > targetCount) flakes.length = targetCount;
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });

    let last = performance.now();
    function tick(now) {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;

      const runner = document.getElementById('screen-runner');
      if (!runner || !runner.classList.contains('active')) {
        ctx.clearRect(0, 0, width, height);
        for (const f of flakes) {
          f.phase += 0.015 * dt;
          f.x += (f.vx + Math.sin(f.phase) * 0.25) * dt;
          f.y += f.vy * dt;
          if (f.y > height + 8) {
            f.y = -8;
            f.x = Math.random() * width;
          }
          if (f.x > width + 8) f.x = -8;
          else if (f.x < -8) f.x = width + 8;

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
          ctx.fill();
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function init() {
    mountBanners();
    mountLights();
    mountSnow();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
