(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const intro = $('#intro');
  const envelope = $('#envelope');
  const hero = $('#hero');
  const video = $('#bgVideo');
  const music = $('#music');
  const sfxOpen = $('#sfxOpen');
  const sfxShimmer = $('#sfxShimmer');
  const musicBtn = $('#musicBtn');
  const locBtn = $('#locBtn');

  /* ---------- Personal guest line:  ?to=الاسم ---------- */
  const guest = (new URLSearchParams(location.search).get('to') || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (guest) $('#introTo').textContent = 'إلى ' + guest;

  /* ---------- Audio (Web Audio gain so the fade also works on iPhone) ---------- */
  let actx = null, gain = null, musicOn = false;
  function initAudio() {
    if (actx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
      const src = actx.createMediaElementSource(music);
      gain = actx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      gain.connect(actx.destination);
    } catch (e) { actx = null; gain = null; }
  }
  function ramp(to, dur) {
    if (gain && actx) {
      const t = actx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(to, t + dur);
    } else {
      music.volume = to;
    }
  }
  function setBtn() {
    musicBtn.classList.toggle('off', !musicOn);
    musicBtn.setAttribute('aria-pressed', String(musicOn));
    musicBtn.setAttribute('aria-label', musicOn ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى');
  }
  function startMusic() {
    if (actx && actx.state === 'suspended') actx.resume();
    musicOn = true; setBtn();
    const p = music.play();
    if (p && p.then) p.then(() => ramp(0.6, 3.5)).catch(() => { musicOn = false; setBtn(); });
    else ramp(0.6, 3.5);
  }
  function stopMusic() {
    musicOn = false; setBtn();
    ramp(0, 0.6);
    setTimeout(() => { if (!musicOn) music.pause(); }, 650);
  }
  musicBtn.addEventListener('click', () => (musicOn ? stopMusic() : startMusic()));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (musicOn) music.pause(); }
    else if (musicOn) music.play().catch(() => {});
  });
  function sfx(el, vol) {
    try { el.currentTime = 0; el.volume = vol; const p = el.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }

  /* ---------- Opening the envelope ---------- */
  let opened = false;
  let heroT0 = 0;
  const block = (e) => { if (!opened || intro.classList.contains('opening')) e.preventDefault(); };
  intro.addEventListener('touchmove', block, { passive: false });
  intro.addEventListener('wheel', block, { passive: false });

  function openInvite() {
    if (opened) return;
    opened = true;
    enableTilt(true);
    initAudio();
    sfx(sfxOpen, 0.9);
    startMusic();
    const vp = video.play(); if (vp && vp.catch) vp.catch(() => {});
    intro.classList.add('opening');

    setTimeout(() => sfx(sfxShimmer, 0.55), 1100);
    setTimeout(() => {
      intro.classList.add('zoom');
      locBtn.classList.add('show');
      hero.classList.add('play');
      heroT0 = performance.now();
    }, 2450);
    setTimeout(() => {
      intro.classList.add('done');
      document.body.classList.remove('locked');
      musicBtn.classList.add('show');
      measure();
    }, 3500);
    setTimeout(() => { intro.remove(); }, 4900);
    setTimeout(() => {
      const r = stage.getBoundingClientRect();
      fx.burst(r.width / 2, r.height * 0.33, 18);
    }, 5600);
  }
  envelope.addEventListener('click', openInvite);

  /* ---------- Stage layers ---------- */
  const stage = $('#stage');
  const bg = $('#bg');
  const dusk = $('#dusk');
  const veil = $('#veil');
  const glow = $('#glow');
  const bL = $('#branchL');
  const bR = $('#branchR');
  const flowers = $('#flowers');
  const ambDusk = $('.ambient-dusk');
  const floats = $$('.float');
  let W = 0, H = 0, centers = [];

  function measure() {
    const r = stage.getBoundingClientRect();
    W = r.width; H = r.height;
    fx.resize(W, H);
    centers = floats.map((el) => { const s = el.parentElement; return s.offsetTop + s.offsetHeight / 2; });
  }

  let sp = 0, lastY = window.scrollY, vel = 0, mx = 0, my = 0, smx = 0, smy = 0;

  if (fine) {
    window.addEventListener('pointermove', (e) => {
      mx = (e.clientX / innerWidth - 0.5) * 2;
      my = (e.clientY / innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  /* ---------- Phone tilt: the garden follows the device like a mouse ---------- */
  let g0 = null, b0 = null, tiltListening = false;
  function onOrient(e) {
    if (e.gamma == null || e.beta == null) return;
    let g = e.gamma, b = e.beta;
    const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    if (ang === 90) { const t = g; g = b; b = -t; }
    else if (ang === -90 || ang === 270) { const t = g; g = -b; b = t; }
    if (g0 === null) { g0 = g; b0 = b; }
    // the resting position slowly becomes "centre", so any way of holding the phone works
    g0 = lerp(g0, g, 0.005); b0 = lerp(b0, b, 0.005);
    mx = clamp((g - g0) / 18, -1, 1);
    my = clamp((b - b0) / 18, -1, 1);
  }
  function listenTilt() {
    if (tiltListening) return;
    tiltListening = true;
    window.addEventListener('deviceorientation', onOrient, { passive: true });
  }
  function enableTilt(fromGesture) {
    if (fine || !('DeviceOrientationEvent' in window)) return;
    // listen right away (Android sends data without asking; elsewhere it simply stays silent)
    listenTilt();
    const D = window.DeviceOrientationEvent;
    if (fromGesture && typeof D.requestPermission === 'function') {
      // iPhone: permission can only be asked from a tap — the envelope tap
      D.requestPermission().catch(() => {});
    }
  }
  enableTilt(false);

  const flights = [
    { el: $('#bird1'), dir: 1, y0: 0.52, y1: 0.12, amp: 0.05, trig: 0.09, dur: 5200, t0: 0, armed: true },
    { el: $('#bird2'), dir: -1, y0: 0.30, y1: 0.08, amp: 0.035, trig: 0.56, dur: 6400, t0: 0, armed: true },
  ];
  function birds(now, p) {
    for (const f of flights) {
      if (f.armed && p > f.trig && p < f.trig + 0.3) { f.armed = false; f.t0 = now; }
      if (!f.armed && p < f.trig - 0.06 && now - f.t0 > f.dur) f.armed = true;
      const t = f.t0 ? (now - f.t0) / f.dur : 2;
      if (t >= 0 && t <= 1) {
        const x = (f.dir > 0 ? lerp(-0.35, 1.15, t) : lerp(1.15, -0.35, t)) * W;
        const y = (lerp(f.y0, f.y1, t) + Math.sin(t * Math.PI * 2.2) * f.amp) * H;
        const rot = (f.dir > 0 ? -1 : 1) * (8 + Math.cos(t * Math.PI * 2.2) * 7);
        f.el.style.opacity = Math.min(1, t * 10, (1 - t) * 10);
        f.el.style.transform = `translate3d(${x}px,${y}px,0) rotate(${rot}deg) scaleX(${f.dir})`;
      } else if (f.el.style.opacity !== '0') {
        f.el.style.opacity = '0';
      }
    }
  }

  function layers(p, hk, now) {
    // background: cinematic pull-back on open, slow push-in while scrolling
    const s = 1.05 + 0.13 * p + (1 - hk) * 0.09;
    bg.style.transform = `translate3d(${smx * -12}px, ${-p * H * 0.035 + smy * -10}px, 0) scale(${s})`;

    // day -> golden evening
    const dk = smooth(0.46, 0.76, p);
    dusk.style.opacity = dk;
    if (ambDusk) ambDusk.style.opacity = dk;
    glow.style.opacity = dk * 0.9;
    veil.style.opacity = 1 - smooth(0.02, 0.14, p);

    // branches arrive, part while reading, return at the end
    const part = smooth(0.03, 0.24, p) - 0.75 * smooth(0.8, 0.98, p);
    const bx = -part * 34 - (1 - hk) * 45;
    const by = -part * 16 - (1 - hk) * 22;
    const br = -part * 9;
    bL.style.transform = `translate3d(${bx}%, ${by}%, 0) rotate(${br + smx * -2}deg) translate(${smx * -26}px, ${smy * -18}px)`;
    bR.style.transform = `translate3d(${-bx}%, ${by}%, 0) rotate(${-br + smx * -2}deg) translate(${smx * -26}px, ${smy * -18}px)`;

    // foreground flowers rise on open, sink while reading, frame the finale
    const fy = 28 + 42 * smooth(0.05, 0.28, p) - 70 * smooth(0.8, 0.98, p) + (1 - hk) * 40;
    flowers.style.transform = `translate3d(-50%, ${fy}%, 0) translate(${smx * -34}px, ${smy * -14}px)`;

    birds(now, p);
  }

  function cardParallax(y) {
    const vh = innerHeight;
    for (let i = 0; i < floats.length; i++) {
      const off = centers[i] - y - vh / 2;
      if (Math.abs(off) < vh * 1.5) floats[i].style.transform = `translate3d(0, ${(off * -0.07).toFixed(2)}px, 0)`;
    }
  }

  /* ---------- Petals, fireflies, sparkles ---------- */
  const fx = (() => {
    const c = $('#fx');
    const ctx = c.getContext('2d');
    const c2 = $('#fxTop');
    const ctx2 = c2.getContext('2d');
    let w = 0, h = 0, last = 0, bursting = false;
    const petals = [], flies = [], sparks = [];

    function petalSprite(c1, c2) {
      const s = 64, cv = document.createElement('canvas');
      cv.width = cv.height = s;
      const g = cv.getContext('2d');
      g.translate(s / 2, s / 2);
      const grd = g.createLinearGradient(0, -s * 0.45, 0, s * 0.45);
      grd.addColorStop(0, c1); grd.addColorStop(1, c2);
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(0, -s * 0.44);
      g.bezierCurveTo(s * 0.38, -s * 0.3, s * 0.3, s * 0.3, 0, s * 0.44);
      g.bezierCurveTo(-s * 0.3, s * 0.3, -s * 0.38, -s * 0.3, 0, -s * 0.44);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(0, -s * 0.3); g.quadraticCurveTo(s * 0.05, 0, 0, s * 0.36); g.stroke();
      return cv;
    }
    function glowSprite(rgb, size) {
      const cv = document.createElement('canvas'); cv.width = cv.height = size;
      const g = cv.getContext('2d');
      const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.25, `rgba(${rgb},.55)`); r.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = r; g.fillRect(0, 0, size, size);
      return cv;
    }
    const sprites = [
      petalSprite('#FCE6E2', '#F1B6B3'),
      petalSprite('#FFFFFF', '#F2E4DC'),
      petalSprite('#F8D3CF', '#E39A9B'),
      petalSprite('#FFF5EE', '#EFD0C2'),
      petalSprite('#F3C6C3', '#C9787F'),
    ];
    const flySprite = glowSprite('255,222,150', 48);
    const sparkSprite = glowSprite('205,160,80', 32);

    function addPetal(x, y, burst) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 4.5;
      petals.push({
        x, y,
        s: 8 + Math.random() * 10,
        vx: burst ? Math.cos(a) * sp : (Math.random() - 0.5) * 0.3,
        vy: burst ? Math.sin(a) * sp - 2 : 0.35 + Math.random() * 0.6,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.05,
        flip: Math.random() * 6.28, vf: 0.02 + Math.random() * 0.045,
        sw: Math.random() * 6.28,
        img: sprites[(Math.random() * sprites.length) | 0],
        burst, life: 1,
      });
    }
    function seedFlies() {
      flies.length = 0;
      const n = reduce ? 0 : 34;
      for (let i = 0; i < n; i++) {
        flies.push({ x: Math.random() * w, y: h * (0.25 + Math.random() * 0.7), r: 6 + Math.random() * 12, ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 1.4, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.25 });
      }
    }

    function resize(nw, nh) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = nw; h = nh;
      c.width = c2.width = Math.round(w * dpr); c.height = c2.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!flies.length) seedFlies();
    }

    function burst(x, y, n = 12) {
      if (reduce) return;
      for (let i = 0; i < n; i++) addPetal(x, y, true);
      for (let i = 0; i < n * 1.4; i++) {
        const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3.5;
        sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1, r: 8 + Math.random() * 14 });
      }
    }

    function step(now, dy, p, velo) {
      const dt = Math.min(2.5, last ? (now - last) / 16.67 : 1);
      last = now;
      ctx.clearRect(0, 0, w, h);
      if (bursting) { ctx2.clearRect(0, 0, w, h); bursting = false; }
      if (!w) return;

      // keep a gentle stream of petals; more when the page is scrolled quickly
      const want = reduce ? 0 : 16 + Math.min(18, Math.abs(velo) * 0.5);
      let ambient = 0;
      for (const q of petals) if (!q.burst) ambient++;
      if (ambient < want && Math.random() < 0.25 * dt) addPetal(Math.random() * w, -20, false);

      const gust = clamp(velo * 0.05, -2.5, 2.5);
      for (let i = petals.length - 1; i >= 0; i--) {
        const q = petals[i];
        q.sw += 0.02 * dt; q.rot += q.vr * dt; q.flip += q.vf * dt;
        if (q.burst) {
          q.vy += 0.07 * dt; q.vx *= 0.985; q.vy *= 0.985; q.life -= 0.006 * dt;
          q.x += q.vx * dt; q.y += q.vy * dt;
        } else {
          q.x += (q.vx + Math.sin(q.sw) * 0.45 + Math.sin(q.sw * 2.3) * Math.abs(gust) * 0.6) * dt;
          q.y += q.vy * dt - dy * 0.28;
          q.rot += gust * 0.01;
        }
        if (q.y > h + 40 || q.y < -80 || q.x < -60 || q.x > w + 60 || q.life <= 0) { petals.splice(i, 1); continue; }
        const sy = Math.abs(Math.cos(q.flip)) * 0.85 + 0.15;
        const g = q.burst ? ctx2 : ctx;
        if (q.burst) bursting = true;
        g.save();
        g.globalAlpha = q.burst ? Math.min(1, q.life * 1.6) : 0.92;
        g.translate(q.x, q.y); g.rotate(q.rot); g.scale(1, sy);
        g.drawImage(q.img, -q.s / 2, -q.s / 2, q.s, q.s);
        g.restore();
      }

      // fireflies fade in with the golden evening
      const fa = smooth(0.5, 0.82, p);
      if (fa > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        for (const f of flies) {
          f.ph += 0.03 * f.sp * dt;
          f.x += (f.vx + Math.sin(f.ph * 0.7) * 0.25) * dt;
          f.y += (f.vy + Math.cos(f.ph * 0.5) * 0.2) * dt - dy * 0.12;
          if (f.x < -20) f.x = w + 20; if (f.x > w + 20) f.x = -20;
          if (f.y < -20) f.y = h + 20; if (f.y > h + 20) f.y = -20;
          ctx.globalAlpha = fa * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(f.ph * 2)));
          ctx.drawImage(flySprite, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      // tap sparkles
      if (sparks.length) {
        bursting = true;
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.vx *= 0.96; s.vy = s.vy * 0.96 + 0.03; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= 0.016 * dt;
          if (s.life <= 0) { sparks.splice(i, 1); continue; }
          ctx2.globalAlpha = s.life;
          const r = s.r * (0.4 + s.life * 0.6);
          ctx2.drawImage(sparkSprite, s.x - r, s.y - r, r * 2, r * 2);
        }
      }
      ctx.globalAlpha = 1; ctx2.globalAlpha = 1;
    }

    return { resize, step, burst };
  })();

  /* ---------- Main loop ---------- */
  function frame(now) {
    const y = window.scrollY;
    const dy = y - lastY;
    lastY = y;
    vel = lerp(vel, dy, 0.2);
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    sp = lerp(sp, clamp(y / max, 0, 1), reduce ? 1 : 0.085);
    const hk = heroT0 ? 1 - Math.pow(1 - clamp((now - heroT0) / 2600, 0, 1), 3) : 0;
    smx = lerp(smx, mx, 0.07); smy = lerp(smy, my, 0.07);
    if (intro.isConnected) {
      intro.style.setProperty('--tx', smx.toFixed(3));
      intro.style.setProperty('--ty', smy.toFixed(3));
    }
    layers(sp, hk, now);
    cardParallax(y);
    fx.step(now, dy, sp, vel);
    requestAnimationFrame(frame);
  }

  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  requestAnimationFrame(frame);

  /* ---------- Touch the garden: petals & sparkles ---------- */
  document.addEventListener('pointerdown', (e) => {
    if (!opened || e.target.closest('a, button')) return;
    const r = stage.getBoundingClientRect();
    fx.burst(e.clientX - r.left, e.clientY - r.top, 10);
  });

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }, { threshold: 0.22, rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]').forEach((el) => io.observe(el));

  /* ---------- Countdown ---------- */
  // Guests gather Tuesday 29 Dec 2026, 4:30 PM Jordan time (UTC+3); entry is at 5:00 PM, the party ends at 7:00 PM
  const EVENT_DAY = new Date('2026-12-29T16:30:00+03:00').getTime();
  const DAY_END = new Date('2026-12-30T00:00:00+03:00').getTime();
  const cd = { D: $('#cdD'), H: $('#cdH'), M: $('#cdM'), S: $('#cdS') };
  const pad = (n) => String(n).padStart(2, '0');
  let cdTimer = 0;
  function tickCountdown() {
    const now = Date.now();
    const d = EVENT_DAY - now;
    if (d <= 0) {
      $('#cdTitle').textContent = now < DAY_END ? 'اليوم يوم الفرح' : 'شكراً لمشاركتكم فرحتنا';
      $('#countdown').classList.add('done');
      clearInterval(cdTimer);
      return;
    }
    cd.D.textContent = pad(Math.floor(d / 864e5));
    cd.H.textContent = pad(Math.floor((d % 864e5) / 36e5));
    cd.M.textContent = pad(Math.floor((d % 36e5) / 6e4));
    cd.S.textContent = pad(Math.floor((d % 6e4) / 1e3));
  }
  tickCountdown();
  cdTimer = setInterval(tickCountdown, 1000);

  /* ---------- Add to calendar ---------- */
  const PAGE = location.origin + location.pathname;
  // a fresh address, so WhatsApp reads the preview again instead of showing an older saved one
  const SHARE_URL = PAGE + '?29-12';
  const MAP = 'https://maps.app.goo.gl/64TyT4hiNnzxsX2H8';
  const EVT = {
    title: 'حفل خطوبة محمد ومريم',
    loc: 'قاعات الرياض للاحتفالات، شارع عمّان، السلط',
    details: 'يسعدنا حضوركم حفل خطوبة محمد ومريم.\nتجمّع الجاهة: الساعة 4:30 عصراً\nالدخول: الساعة 5:00 مساءً\nنهاية الحفل: الساعة 7:00 مساءً\nنرجو الالتزام والحضور بالموعد\nملاحظة: ممنوع اصطحاب الأطفال\nالدعوة: ' + PAGE + '\nالموقع: ' + MAP,
  };
  $('#calBtn').addEventListener('click', () => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios) {
      const esc = (s) => s.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');
      const ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Invitation//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        'UID:mohammad-mariam-20261229@invitation',
        'DTSTAMP:20261211T000000Z',
        'DTSTART:20261229T133000Z',
        'DTEND:20261229T160000Z',
        'SUMMARY:' + esc(EVT.title),
        'LOCATION:' + esc(EVT.loc),
        'DESCRIPTION:' + esc(EVT.details),
        'URL:' + MAP,
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(EVT.title), 'TRIGGER:-P1D', 'END:VALARM',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(EVT.title), 'TRIGGER:-PT2H', 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR',
      ].join('\r\n');
      location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
    } else {
      const u = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
        + '&text=' + encodeURIComponent(EVT.title)
        + '&dates=20261229T133000Z/20261229T160000Z&ctz=Asia/Amman'
        + '&location=' + encodeURIComponent(EVT.loc)
        + '&details=' + encodeURIComponent(EVT.details);
      window.open(u, '_blank', 'noopener');
    }
  });

  /* ---------- Share ---------- */
  let toastT = 0;
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
  }
  $('#shareBtn').addEventListener('click', async () => {
    const text = 'يسعدنا دعوتكم لحضور حفل خطوبة محمد ومريم 🤍\nالثلاثاء 29 كانون الأول 2026\nتجمّع الجاهة 4:30 عصراً · الدخول 5:00 · نهاية الحفل 7:00 مساءً\nقاعات الرياض للاحتفالات – السلط\nنرجو الالتزام والحضور بالموعد\nملاحظة: ممنوع اصطحاب الأطفال';
    if (navigator.share) {
      try { await navigator.share({ title: document.title, text, url: SHARE_URL }); } catch (e) { /* cancelled */ }
    } else if (navigator.clipboard) {
      try { await navigator.clipboard.writeText(text + '\n' + SHARE_URL); toast('تم نسخ رابط الدعوة'); }
      catch (e) { window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + SHARE_URL), '_blank', 'noopener'); }
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + SHARE_URL), '_blank', 'noopener');
    }
  });
})();
