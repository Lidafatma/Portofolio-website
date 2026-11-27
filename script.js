/* ================= KONFIGURASI & UTILITAS ================= */
const NAME = ['NAMA', 'KAMU'];

const $ = (id) => document.getElementById(id);
const QA = (selector) => [...document.querySelectorAll(selector)];
const rc = (el) => el.getBoundingClientRect();
const R = (min, max) => min + Math.random() * (max - min);

// Set nama dinamis
QA('.n1').forEach((el) => (el.textContent = NAME[0]));
QA('.n2').forEach((el) => (el.textContent = NAME[1]));

/* ================= INTERAKSI UI (TABS & SLIDER) ================= */
// Filter tab karya
QA('#tabs button').forEach((btn) => {
  btn.onclick = () => {
    QA('#tabs button').forEach((x) => x.classList.toggle('on', x === btn));
    QA('.pc').forEach((card) => {
      const isHidden = btn.dataset.f !== 'all' && card.dataset.c !== btn.dataset.f;
      card.classList.toggle('hide', isHidden);
    });
  };
});

// Before/After Slider (RAW vs REAL)
const ba = $('ba');
const setSliderPos = (e) => {
  const r = rc(ba);
  const pct = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
  ba.style.setProperty('--p', pct + '%');
};

ba.addEventListener('pointerdown', (e) => {
  ba.setPointerCapture(e.pointerId);
  setSliderPos(e);
  ba.onpointermove = setSliderPos;
});
ba.addEventListener('pointerup', () => (ba.onpointermove = null));

/* ================= SISTEM AI CURSOR AGENTS ================= */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

let building = !still;
let abort = false;
let mode = 'orbit';
let T = 0;
let lastT = 0;
let done = 0;
let boot = null;
let cam = false;
const t0 = performance.now();

const sleep = (ms) => new Promise((r) => (abort ? r() : setTimeout(r, ms)));

// Kumpulkan elemen yang akan dianimasikan
const tasks = QA('[data-a]').map((el) => ({
  el,
  type: el.dataset.a,
  s: 'todo',
  par: null,
}));

tasks.forEach((t) => {
  const parentEl = t.el.parentElement.closest('[data-a]');
  t.par = parentEl ? tasks.find((x) => x.el === parentEl) : null;
});

// Konfigurasi agen kursor
const isMobile = innerWidth < 800;
const N = isMobile ? 10 : 14;
const ROLES = isMobile
  ? ['text', 'text', 'text', 'box', 'box', 'line', 'scale', 'scale', 'pop', 'pop']
  : ['text', 'text', 'text', 'text', 'box', 'box', 'box', 'line', 'line', 'scale', 'scale', 'scale', 'pop', 'pop'];

const TYPES = {
  text: ['text'],
  box: ['box'],
  line: ['line'],
  scale: ['big', 'img'],
  pop: ['pop'],
};

const cols = ['#ff7eb6', '#7ee8fa', '#ffffff', '#8ab4ff', '#ffd166', '#b8f2a1', '#c3a6ff', '#ff8a8a'];
const clX = (x) => Math.min(Math.max(x, 6), innerWidth - 20);
const clY = (y) => Math.min(Math.max(y, 6), innerHeight - 24);

const ags = still
  ? []
  : Array.from({ length: N }, (_, i) => {
      const el = document.createElement('div');
      const sel = document.createElement('div');
      const color = cols[i % cols.length];

      el.className = 'cur';
      el.style.setProperty('--cc', color);
      el.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 2l7 19 3-8 8-3z"/></svg>';
      $('cursors').appendChild(el);

      sel.className = 'asel';
      document.body.appendChild(sel);

      const x = R(0, innerWidth);
      const y = Math.random() < 0.5 ? -40 : innerHeight + 40;

      return {
        el,
        sel,
        role: ROLES[i],
        x,
        y,
        vx: 0,
        vy: 0,
        tx: x,
        ty: y,
        r: 0,
        tr: 0,
        rate: 6,
        ry: 0.85,
        next: 0,
        follow: null,
        drag: null,
        sr: null,
        task: null,
        selOn: false,
      };
    });

function wander(a) {
  a.tx = R(20, innerWidth - 30);
  a.ty = R(80, innerHeight - 50);
  a.rate = 2.4;
  a.ry = 0.85;
  a.tr = R(-20, 20);
}

// Loop fisika & rendering per-frame
function tick(ms) {
  T = ms / 1000;
  const dt = Math.min(0.033, T - lastT || 0.016);
  lastT = T;
  const W = innerWidth;
  const H = innerHeight;
  const m = Math.min(W, H);

  ags.forEach((a, i) => {
    let wx = a.rate;
    let wy = a.rate * a.ry;

    if (mode === 'orbit') {
      const ring = i % 3;
      const dir = ring === 1 ? -1 : 1;
      const an = T * (1.5 + ring * 0.35) * dir + i * 2.4;
      const rad = (m * 0.09 + ring * m * 0.07) * (1 + 0.12 * Math.sin(T * 2 + i));
      a.tx = W / 2 + Math.cos(an) * rad * 1.3;
      a.ty = H * 0.46 + Math.sin(an) * rad;
      a.tr = an * 57.3 + (dir > 0 ? 225 : 45);
      wx = wy = 9;
    } else if (a.follow) {
      const p = a.follow();
      a.tx = clX(p[0]);
      a.ty = clY(p[1]);
      a.tr = 0;
    } else if (!a.task && T > a.next) {
      wander(a);
      a.next = T + R(1.8, 3.6);
    }

    // Gerak pegas (critically damped)
    a.vx += ((a.tx - a.x) * wx * wx - 2 * wx * a.vx) * dt;
    a.vy += ((a.ty - a.y) * wy * wy - 2 * wy * a.vy) * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.r += (((a.tr - a.r + 540) % 360) - 180) * (1 - Math.exp(-10 * dt));

    a.el.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) rotate(${a.r.toFixed(1)}deg)`;

    const s = a.sel.style;
    if (a.selOn && a.task) {
      let q;
      if (a.drag) {
        q = a.drag();
      } else {
        const r = rc(a.task.el);
        q = { l: r.left - 5, t: r.top - 5, w: r.width + 10, h: r.height + 10 };
      }

      if (!a.sr || a.drag) {
        a.sr = Object.assign({}, q);
      } else {
        const f = 1 - Math.exp(-18 * dt);
        for (const k in q) a.sr[k] += (q[k] - a.sr[k]) * f;
      }

      s.opacity = 1;
      s.left = a.sr.l + 'px';
      s.top = a.sr.t + 'px';
      s.width = a.sr.w + 'px';
      s.height = a.sr.h + 'px';
      a.sel.dataset.s = `${Math.round(a.sr.w)} × ${Math.round(a.sr.h)}`;
    } else {
      s.opacity = 0;
      a.sr = null;
    }
  });

  requestAnimationFrame(tick);
}

/* ================= AKSI MASING-MASING TIPE ELEMEN ================= */
const arrive = (a, x, y, rate) => {
  a.tx = clX(x);
  a.ty = clY(y);
  a.rate = rate || 6;
  a.ry = 0.85;
  a.tr = 0;

  return new Promise((r) => {
    const s = performance.now();
    (function wait() {
      const closeEnough = Math.hypot(a.x - a.tx, a.y - a.ty) < 14 && Math.hypot(a.vx, a.vy) < 140;
      if (abort || closeEnough || performance.now() - s > 2600) r();
      else requestAnimationFrame(wait);
    })();
  });
};

const track = (a, fn, rate) => {
  a.ry = 1;
  a.rate = Math.min(rate || 18, 22);
  a.follow = fn;
};

const prog = (an) => an.effect.getComputedTiming().progress || 0;
const fin = (an) => an.finished.catch(() => {});
const ez = (x) => 1 - Math.pow(1 - x, 3);

async function marq(a, t, d, reveal) {
  const el = t.el;
  const b = rc(el);
  await arrive(a, b.left, b.top);
  a.selOn = true;

  const s = performance.now();
  const q = () => ez(Math.min((performance.now() - s) / d, 1));

  a.drag = () => {
    const p = q();
    return {
      l: b.left,
      t: b.top,
      w: Math.max(b.width * p, 2),
      h: Math.max(b.height * p, 2),
    };
  };

  track(a, () => {
    const p = q();
    return [b.left + b.width * p, b.top + b.height * p];
  }, 20);

  await sleep(d);
  a.follow = null;
  a.drag = null;
  el.classList.add('in');
  await fin(reveal(el));
  await sleep(50);
}

const rvBox = (el) =>
  el.animate(
    [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }],
    { duration: 320, easing: 'ease-out' }
  );

const rvTxt = (el) =>
  el.animate(
    [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
    { duration: 320, easing: 'ease-out' }
  );

const DO = {
  text: (a, t) => {
    const b = rc(t.el);
    return marq(a, t, Math.min(600, Math.max(330, (b.width + b.height) * 0.5)), rvTxt);
  },

  box: (a, t) => {
    const b = rc(t.el);
    return marq(a, t, Math.min(780, Math.max(420, (b.width + b.height) * 0.9)), rvBox);
  },

  async big(a, t) {
    const el = t.el;
    const b = rc(el);
    const o = (el.dataset.o || '0 100%').split(' ').map((v) => parseFloat(v) / 100);
    el.style.transformOrigin = `${o[0] * 100}% ${o[1] * 100}%`;

    const ox = b.left + b.width * o[0];
    const oy = b.top + b.height * o[1];

    await arrive(a, ox + (b.right - ox) * 0.3, oy + (b.bottom - oy) * 0.3);
    el.classList.add('in');
    a.selOn = true;

    const an = el.animate([{ transform: 'scale(.3)' }, { transform: 'none' }], {
      duration: 1200,
      easing: 'cubic-bezier(.45,0,.2,1)',
    });

    track(a, () => {
      const r = rc(el);
      return [r.right, r.bottom];
    }, 16);

    await fin(an);
    if (el.classList.contains('big')) $('home').classList.add('glow');
    await sleep(100);
  },

  async img(a, t) {
    const el = t.el;
    el.style.transformOrigin = '50% 50%';
    const sx = (Math.random() < 0.5 ? -1 : 1) * R(16, 26);
    const start = `translate(${sx}vw,${R(5, 12)}vh) rotate(${R(-10, 10)}deg) scale(.55)`;

    el.style.transform = start;
    el.classList.add('in');
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380 });

    const r0 = rc(el);
    const gx = R(0.35, 0.65);
    const gy = R(0.35, 0.6);

    await arrive(a, r0.left + r0.width * gx, r0.top + r0.height * gy, 6.5);
    a.selOn = true;
    await sleep(160);

    const an = el.animate([{ transform: start }, { transform: 'none' }], {
      duration: 1600,
      easing: 'cubic-bezier(.45,0,.2,1)',
      fill: 'forwards',
    });

    track(a, () => {
      const r = rc(el);
      return [r.left + r.width * gx, r.top + r.height * gy];
    }, 22);

    await fin(an);
    el.style.transform = '';
    an.cancel();

    // Demo geser slider otomatis saat elemen #ba selesai dibuat
    if (el.id === 'ba') {
      const set = (p) => el.style.setProperty('--p', p + '%');
      const r = rc(el);
      let cur = 50;

      await arrive(a, r.left + r.width * 0.5, r.top + r.height * 0.5, 7);
      track(a, () => {
        const rr = rc(el);
        return [rr.left + (rr.width * cur) / 100, rr.top + rr.height * 0.5];
      }, 20);

      const pts = [50, 18, 82, 50];
      const s = performance.now();
      const D = 2600;

      await new Promise((res) => {
        (function f() {
          const u = Math.min((performance.now() - s) / D, 1);
          const sg = u * 3;
          const i = Math.min(2, Math.floor(sg));
          const g = sg - i;
          const e = g < 0.5 ? 2 * g * g : 1 - Math.pow(-2 * g + 2, 2) / 2;
          cur = pts[i] + (pts[i + 1] - pts[i]) * e;
          set(cur);
          if (u < 1 && !abort) requestAnimationFrame(f);
          else res();
        })();
      });
    }
    await sleep(100);
  },

  async line(a, t) {
    const el = t.el;
    const v = el.dataset.v;
    const b = rc(el);
    el.style.transformOrigin = v ? '50% 0' : '0 50%';

    await arrive(a, b.left, b.top);
    el.classList.add('in', 'hl');

    const len = v ? b.height : b.width;
    const an = el.animate(
      [{ transform: v ? 'scaleY(0)' : 'scaleX(0)' }, { transform: 'none' }],
      { duration: Math.min(1000, Math.max(450, len)), easing: 'cubic-bezier(.45,0,.2,1)' }
    );

    track(a, () => {
      const p = prog(an);
      return [b.left + (v ? 0 : b.width * p), b.top + (v ? b.height * p : 0)];
    }, 18);

    await fin(an);
    el.classList.remove('hl');
  },

  async pop(a, t) {
    const el = t.el;
    const b = rc(el);
    await arrive(a, b.left + b.width / 2, b.top + b.height / 2, 6.5);
    el.classList.add('in');
    a.selOn = true;

    await fin(
      el.animate(
        [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' }
      )
    );
    await sleep(60);
  },
};

/* ================= DISPATCHER & KONTROL ALUR ================= */
const visible = (t) => {
  const r = rc(t.el);
  return r.top < innerHeight - 20 && r.bottom > 8;
};

function hud() {
  $('hL').textContent = `${done} / ${tasks.length} layers`;
  $('hBar').style.width = (done / tasks.length) * 100 + '%';
}

function scrollTween(y, d, end) {
  const s = scrollY;
  const dy = y - s;
  root.style.scrollBehavior = 'auto';
  const t = performance.now();

  (function f() {
    const p = Math.min((performance.now() - t) / d, 1);
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    scrollTo(0, s + dy * e);
    if (p < 1) requestAnimationFrame(f);
    else if (end) root.style.scrollBehavior = '';
  })();
}

function start(a, t) {
  t.s = 'doing';
  a.task = t;

  (async () => {
    try {
      await (DO[t.type] || DO.pop)(a, t);
    } catch (e) {}

    a.follow = null;
    a.drag = null;
    a.selOn = false;
    a.task = null;
    t.s = 'done';
    t.el.classList.add('in');
    done++;
    hud();
    a.next = T + R(0.4, 1.2);
    wander(a);
  })();
}

function dispatch() {
  if (abort || mode !== 'agents' || cam) return;
  if (tasks.every((t) => t.s === 'done')) {
    finish();
    return;
  }

  // Ambil semua elemen siap kerja yang terlihat di viewport
  const ready = tasks.filter((t) => t.s === 'todo' && (!t.par || t.par.s === 'done') && visible(t));
  const doing = tasks.filter((t) => t.s === 'doing').length;

  // Scroll ke section berikutnya jika area layar saat ini selesai
  if (ready.length === 0) {
    const nx = tasks.find((t) => t.s === 'todo');
    if (nx && doing === 0) {
      cam = true;
      const y = Math.max(0, rc(nx.el).top + scrollY - innerHeight * 0.2);
      const d = Math.min(900, Math.max(550, Math.abs(y - scrollY) * 0.7));
      scrollTween(y, d);
      setTimeout(() => (cam = false), d + 60);
    }
    return;
  }

  // Bagikan tugas ke semua kursor bebas secara serentak
  let free = ags.filter((a) => !a.task);
  for (const t of ready) {
    if (!free.length) break;
    const b = rc(t.el);

    free.sort((p, q) => Math.hypot(p.x - b.left, p.y - b.top) - Math.hypot(q.x - b.left, q.y - b.top));
    let idx = free.findIndex((x) => TYPES[x.role].includes(t.type));
    if (idx === -1) idx = 0;

    const a = free.splice(idx, 1)[0];
    start(a, t);
  }
}

function finish() {
  if (!building) return;
  building = false;
  abort = true;
  mode = 'idle';

  try {
    document.getAnimations().forEach((x) => x.finish());
  } catch (e) {}

  tasks.forEach((t) => {
    t.el.classList.add('in');
    t.el.classList.remove('hl');
    if (t.type === 'img') t.el.style.transform = '';
  });

  ags.forEach((a) => {
    a.follow = null;
    a.drag = null;
    a.selOn = false;
    a.task = null;
    a.sel.style.opacity = 0;
  });

  root.classList.remove('building');
  $('home').classList.add('glow');
  if (boot) boot.remove();

  $('hL').textContent = `Rebuilt by ${N} agents in ${((performance.now() - t0) / 1000).toFixed(1)}s`;
  $('hBar').parentNode.style.display = 'none';
  $('hBtn').textContent = 'Replay';
  $('hBtn').onclick = () => location.reload();

  scrollTween(0, 1200, true);
}

async function run() {
  $('hAg').textContent = N;
  hud();
  $('hBtn').onclick = finish;

  boot = document.createElement('div');
  boot.className = 'boot';
  boot.textContent = NAME[0][0];
  document.body.appendChild(boot);

  await sleep(2600);
  if (boot) boot.style.opacity = 0;

  mode = 'agents';
  ags.forEach(wander);
  setInterval(dispatch, 35);
  setTimeout(finish, 150000);
}

// Jalankan aplikasi
if (still) {
  root.classList.remove('building');
  $('hud').remove();
  tasks.forEach((t) => t.el.classList.add('in'));
  $('home').classList.add('glow');
} else {
  requestAnimationFrame(tick);
  run();
}
