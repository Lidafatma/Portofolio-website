const NAME = ['NODELAB', 'DEV'];

const $ = (id) => document.getElementById(id);
const QA = (s) => [...document.querySelectorAll(s)];
const rc = (e) => e.getBoundingClientRect();
const R = (a, b) => a + Math.random() * (b - a);

QA('.n1').forEach((e) => { e.textContent = NAME[0]; });
QA('.n2').forEach((e) => { e.textContent = NAME[1]; });

/* Filter karya */
QA('#tabs button').forEach((b) => {
  b.onclick = () => {
    QA('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
    QA('.pc').forEach((c) => {
      c.classList.toggle('hide', b.dataset.f !== 'all' && c.dataset.c !== b.dataset.f);
    });
  };
});

/* Slider raw / real */
const ba = $('ba');
const setP = (e) => {
  const r = rc(ba);
  const pct = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
  ba.style.setProperty('--p', `${pct}%`);
};

ba.addEventListener('pointerdown', (e) => {
  ba.setPointerCapture(e.pointerId);
  setP(e);
  ba.onpointermove = setP;
});
ba.onpointerup = () => { ba.onpointermove = null; };

/* ====== AI AGENTS ====== */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
let building = !still;
let abort = false;
let mode = 'orbit';
let T = 0;
let done = 0;
let boot = null;
const t0 = performance.now();

const sleep = (ms) => new Promise((r) => (abort ? r() : setTimeout(r, ms)));

const tasks = QA('[data-a]').map((el) => ({
  el,
  type: el.dataset.a,
  s: 'todo',
  par: null,
}));

tasks.forEach((t) => {
  const p = t.el.parentElement.closest('[data-a]');
  t.par = p ? tasks.find((x) => x.el === p) : null;
});

const mob = innerWidth < 800;
const N = mob ? 10 : 14;
const ROLES = mob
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
      const c = cols[i % cols.length];

      el.className = 'cur';
      el.style.setProperty('--cc', c);
      el.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 2l7 19 3-8 8-3z"/></svg>';
      $('cursors').appendChild(el);

      sel.className = 'asel';
      sel.style.setProperty('--cc', c);
      document.body.appendChild(sel);

      const x = R(0, innerWidth);
      const y = Math.random() < 0.5 ? -40 : innerHeight + 40;

      return {
        el,
        sel,
        role: ROLES[i],
        x,
        y,
        tx: x,
        ty: y,
        r: 0,
        tr: 0,
        k: 0.1,
        next: 0,
        idle: 0,
        follow: null,
        task: null,
        selOn: false,
      };
    });

function wander(a) {
  a.tx = R(20, innerWidth - 30);
  a.ty = R(70, innerHeight - 40);
  a.k = 0.05;
  a.tr = R(-25, 25);
}

function tick(ms) {
  T = ms / 1000;
  const W = innerWidth;
  const H = innerHeight;
  const m = Math.min(W, H);

  ags.forEach((a, i) => {
    if (mode === 'orbit') {
      const ring = i % 3;
      const dir = ring === 1 ? -1 : 1;
      const an = T * (1.5 + ring * 0.35) * dir + i * 2.4;
      const rad = (m * 0.09 + ring * m * 0.07) * (1 + 0.12 * Math.sin(T * 2 + i));
      a.tx = W / 2 + Math.cos(an) * rad * 1.3;
      a.ty = H * 0.46 + Math.sin(an) * rad;
      a.tr = an * 57.3 + (dir > 0 ? 225 : 45);
      a.k = 0.1;
    } else if (a.follow) {
      const p = a.follow();
      a.tx = clX(p[0]);
      a.ty = clY(p[1]);
      a.tr = 0;
    } else if (mode === 'idle' && T > a.next) {
      wander(a);
      a.next = T + R(1.2, 3.5);
    }

    a.x += (a.tx - a.x) * a.k;
    a.y += (a.ty - a.y) * a.k;
    a.r += (((a.tr - a.r + 540) % 360) - 180) * 0.15;
    a.el.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) rotate(${a.r.toFixed(1)}deg)`;

    if (a.selOn && a.task) {
      const r = rc(a.task.el);
      const s = a.sel.style;
      s.opacity = 1;
      s.left = `${r.left - 5}px`;
      s.top = `${r.top - 5}px`;
      s.width = `${r.width + 10}px`;
      s.height = `${r.height + 10}px`;
    } else {
      a.sel.style.opacity = 0;
    }
  });

  requestAnimationFrame(tick);
}

const arrive = (a, x, y, k) => {
  a.tx = clX(x);
  a.ty = clY(y);
  a.k = k || 0.13;
  a.tr = 0;
  return new Promise((r) => {
    const s = performance.now();
    (function w() {
      if (abort || Math.hypot(a.x - a.tx, a.y - a.ty) < 14 || performance.now() - s > 1800) {
        r();
      } else {
        requestAnimationFrame(w);
      }
    })();
  });
};

const prog = (an) => an.effect.getComputedTiming().progress || 0;
const fin = (an) => an.finished.catch(() => {});

const DO = {
  async text(a, t) {
    const el = t.el;
    const b = rc(el);
    const tall = b.height > 70;
    await arrive(a, b.left + 6, b.top + b.height * 0.5);
    el.classList.add('in');
    a.selOn = true;

    const d = tall ? 1200 : Math.min(1100, Math.max(520, b.width * 2));
    const an = el.animate(
      tall
        ? [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }]
        : [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }],
      { duration: d, easing: 'linear' }
    );

    a.follow = () => {
      const p = prog(an);
      const r = rc(el);
      return tall
        ? [r.left + r.width * (0.1 + 0.7 * ((p * 6) % 1)), r.top + r.height * p]
        : [r.left + r.width * p, r.top + r.height * 0.55];
    };
    a.k = 0.4;
    await fin(an);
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
      duration: 1100,
      easing: 'cubic-bezier(.3,.9,.3,1)',
    });

    a.follow = () => {
      const r = rc(el);
      return [r.right, r.bottom];
    };
    a.k = 0.35;
    await fin(an);
    if (el.classList.contains('big')) $('home').classList.add('glow');
  },

  async img(a, t) {
    const el = t.el;
    const b = rc(el);
    el.style.transformOrigin = '50% 50%';
    await arrive(a, b.left + b.width * 0.5, b.top + b.height * 0.5, 0.12);
    el.classList.add('in');
    a.selOn = true;

    const sx = (Math.random() < 0.5 ? -1 : 1) * R(25, 45);
    const an = el.animate(
      [{ transform: `translate(${sx}vw,${R(4, 14)}vh) rotate(${R(-14, 14)}deg) scale(.45)` }, { transform: 'none' }],
      { duration: 1500, easing: 'cubic-bezier(.25,.9,.3,1)' }
    );

    a.follow = () => {
      const r = rc(el);
      return [r.right, r.bottom];
    };
    a.k = 0.35;
    await fin(an);

    if (el.id === 'ba') {
      await demoRawRealSlider(a);
    }
  },

  async box(a, t) {
    const el = t.el;
    const b = rc(el);
    await arrive(a, b.left, b.top);
    el.classList.add('in');
    a.selOn = true;

    const an = el.animate(
      [{ clipPath: 'inset(0 100% 100% 0 round 8px)' }, { clipPath: 'inset(0 0 0 0 round 8px)' }],
      { duration: 900, easing: 'cubic-bezier(.3,.7,.2,1)' }
    );

    a.follow = () => {
      const q = prog(an);
      const r = rc(el);
      return [r.left + r.width * q, r.top + r.height * q];
    };
    a.k = 0.4;
    await fin(an);
  },

  async line(a, t) {
    const el = t.el;
    const v = el.dataset.v;
    const b = rc(el);
    el.style.transformOrigin = v ? '50% 0' : '0 50%';
    await arrive(a, b.left, b.top, 0.14);
    el.classList.add('in');

    const len = v ? b.height : b.width;
    const an = el.animate([{ transform: v ? 'scaleY(0)' : 'scaleX(0)' }, { transform: 'none' }], {
      duration: Math.min(1200, Math.max(500, len * 1.3)),
      easing: 'cubic-bezier(.5,0,.2,1)',
    });

    a.follow = () => {
      const p = prog(an);
      return [b.left + (v ? 0 : b.width * p), b.top + (v ? b.height * p : 0)];
    };
    a.k = 0.4;
    await fin(an);
  },

  async pop(a, t) {
    const el = t.el;
    const b = rc(el);
    await arrive(a, b.left + b.width / 2, b.top + b.height / 2, 0.15);
    el.classList.add('in');
    await fin(
      el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
        duration: 420,
        easing: 'cubic-bezier(.3,1.6,.5,1)',
      })
    );
    await sleep(120);
  },
};

const visible = (t) => {
  const r = rc(t.el);
  return r.top < innerHeight - 30 && r.bottom > 8;
};

function claim(a) {
  const any = a.idle > 1.8;
  const ok = TYPES[a.role];
  const t = tasks.find(
    (item) => item.s === 'todo' && (any || ok.includes(item.type)) && (!item.par || item.par.s === 'done') && visible(item)
  );
  if (t) t.s = 'doing';
  return t;
}

function hud() {
  $('hL').textContent = `${done} / ${tasks.length} layers`;
  $('hBar').style.width = `${(done / tasks.length) * 100}%`;
}

async function runAgent(a) {
  await sleep(R(0, 1400));
  while (!abort) {
    const t = claim(a);
    if (!t) {
      wander(a);
      await sleep(R(500, 1100));
      a.idle += 0.8;
      continue;
    }
    a.idle = 0;
    a.task = t;
    try {
      await (DO[t.type] || DO.pop)(a, t);
    } catch (_) {}
    a.follow = null;
    a.selOn = false;
    a.task = null;
    t.s = 'done';
    t.el.classList.add('in');
    done++;
    hud();
  }
}

let sliderDemoRan = false;

function setSliderPercent(pct) {
  const clamped = Math.min(100, Math.max(0, pct));
  ba.style.setProperty('--p', `${clamped}%`);
}

async function demoRawRealSlider(a) {
  if (sliderDemoRan || abort) return;
  sliderDemoRan = true;

  const r = rc(ba);
  const startPct = 50;
  await arrive(a, r.left + r.width * (startPct / 100), r.top + r.height * 0.5, 0.1);
  if (abort) return;

  for (const targetPct of [22, 78, 50]) {
    if (abort) break;
    const fromPct = parseFloat(getComputedStyle(ba).getPropertyValue('--p')) || startPct;
    const dur = 680;
    const startTime = performance.now();

    await new Promise((resolve) => {
      function step(now) {
        if (abort) return resolve();
        const t = Math.min(1, (now - startTime) / dur);
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const curPct = fromPct + (targetPct - fromPct) * ease;
        setSliderPercent(curPct);

        const rect = rc(ba);
        a.tx = clX(rect.left + rect.width * (curPct / 100));
        a.ty = clY(rect.top + rect.height * 0.5);
        a.k = 0.35;

        if (t < 1) requestAnimationFrame(step);
        else resolve();
      }
      requestAnimationFrame(step);
    });

    await sleep(140);
  }
}

let cam = false;
function camera() {
  if (abort || cam || mode === 'orbit') return;
  if (tasks.every((t) => t.s === 'done')) {
    finish();
    return;
  }
  if (tasks.some((t) => t.s === 'doing')) return;
  if (tasks.some((t) => t.s === 'todo' && (!t.par || t.par.s === 'done') && visible(t))) return;

  const n = tasks.find((t) => t.s === 'todo');
  if (!n) return;
  cam = true;
  scrollTo({ top: Math.max(0, rc(n.el).top + scrollY - innerHeight * 0.28), behavior: 'smooth' });
  setTimeout(() => { cam = false; }, 1000);
}

function finish() {
  if (!building) return;
  building = false;
  abort = true;
  mode = 'idle';

  try {
    document.getAnimations().forEach((x) => x.finish());
  } catch (_) {}

  tasks.forEach((t) => t.el.classList.add('in'));
  ags.forEach((a) => {
    a.follow = null;
    a.selOn = false;
    a.sel.style.opacity = 0;
  });

  root.classList.remove('building');
  $('home').classList.add('glow');
  if (boot) boot.remove();

  $('hL').textContent = `Rebuilt by ${N} agents in ${((performance.now() - t0) / 1000).toFixed(1)}s`;
  $('hBar').parentNode.style.display = 'none';
  $('hBtn').textContent = 'Replay';
  $('hBtn').onclick = () => location.reload();
  scrollTo({ top: 0, behavior: 'smooth' });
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
  ags.forEach(runAgent);
  setInterval(camera, 300);
  setTimeout(finish, 120000);
}

if (still) {
  root.classList.remove('building');
  $('hud').remove();
  tasks.forEach((t) => t.el.classList.add('in'));
  $('home').classList.add('glow');
} else {
  requestAnimationFrame(tick);
  run();
}
