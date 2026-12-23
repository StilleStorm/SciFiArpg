// Plays the same short fight on a real phone in several ways of drawing it and measures each: where do the lag and the flicker come from?
//
//   adb forward tcp:9222 localabstract:chrome_devtools_remote      (the game open in Chrome or as the installed app, screen on, held sideways)
//   node scripts/phone-probe.mjs [--port 9222] [--url https://stillestorm.github.io/SciFiArpg/] [--seconds 8] [--only easel,drawings] [--out probe.json]
//
// Needs Node 22 and nothing installed. It touches only the game's own tab, and puts the game's saved progress back when it is done.
// The name of the running variant stands at the top of the screen, so a screen recording made at the same time can be read later.
import { writeFileSync } from 'node:fs';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : or; };
const PORT = arg('port', '9222');
const URL_ = arg('url', 'https://stillestorm.github.io/SciFiArpg/');
const SECONDS = Number(arg('seconds', '8'));
const ONLY = arg('only', '')?.split(',').filter(Boolean);
const OUT = arg('out', '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * The same fight (one seed, one hero, the same script of moves) in several ways of drawing it: the part of the address that picks the
 * way (src/render/easel/setup.ts), and what is changed about the page. `easel` is what a player gets, `drawings` the way before it,
 * `empty` the floor and the form alone: what is left when the figures cost nothing.
 */
const VARIANTS = {
  easel: { hash: '#plotno', css: '' },
  drawings: { hash: '#rysunki', css: '' },
  empty: { hash: '#rysunki', css: '#stage { display: none !important; }' },
  'no-hud': { hash: '#plotno', css: '#ui { display: none !important; }' },
};

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error(`cannot open ${wsUrl}`)); });
  let id = 0;
  const waiting = new Map();
  const heard = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = waiting.get(d.id); waiting.delete(d.id); if (d.error) w?.no(new Error(d.error.message)); else w?.ok(d.result); return; }
    for (const fn of heard.get(d.method) ?? []) fn(d.params);
  };
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  const on = (method, fn) => heard.set(method, [...(heard.get(method) ?? []), fn]);
  const run = async (fn, ...args) => {
    const r = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return { send, on, run, close: () => ws.close() };
}

async function findPage() {
  const base = `http://127.0.0.1:${PORT}`;
  const version = await (await fetch(`${base}/json/version`)).json();
  const list = await (await fetch(`${base}/json/list`)).json();
  let page = list.find((t) => t.type === 'page' && t.url.startsWith(URL_));
  if (!page) { page = await (await fetch(`${base}/json/new?${URL_}`, { method: 'PUT' })).json(); await sleep(4000); }
  return { page, version };
}

const { page, version } = await findPage();
const c = await connect(page.webSocketDebuggerUrl);
const ready = async () => { for (let i = 0; i < 40; i++) { if (await c.run(() => !!window.__game).catch(() => false)) return; await sleep(250); } throw new Error('the game did not start'); };
await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('LayerTree.enable'); await ready();

const about = await c.run(() => ({
  agent: navigator.userAgent, width: innerWidth, height: innerHeight, dpr: devicePixelRatio, cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory,
  installed: matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches,
  gpu: (() => { const g = document.createElement('canvas').getContext('webgl'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })(),
}));
console.log(version.Browser, version['Android-Package'] ?? '', JSON.stringify(about));

let layers = []; let layerChanges = 0; let sig = ''; let counts = [];
c.on('LayerTree.layerTreeDidChange', (e) => {
  if (!e.layers) return;
  const s = e.layers.map((l) => `${Math.round(l.width)}x${Math.round(l.height)}`).join();
  layers = e.layers; counts.push(e.layers.length);
  if (s !== sig) { layerChanges++; sig = s; }
});

// the lessons hold the world still, which would measure nothing: scripted browsers do not get them
const hush = await c.send('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => true })" });
const saved = await c.run(() => JSON.stringify({ ...localStorage }));
const restore = (json) => c.run((j) => { localStorage.clear(); for (const [k, v] of Object.entries(JSON.parse(j))) localStorage.setItem(k, v); }, json);

const WATCH = ['RasterTask', 'GPUTask', 'Paint', 'PrePaint', 'Layerize', 'Layout', 'UpdateLayoutTree', 'FunctionCall', 'FireAnimationFrame', 'Commit', 'ImageDecodeTask'];
async function traced(seconds, during) {
  const events = [];
  const collect = (p) => events.push(...p.value.filter((e) => WATCH.includes(e.name) || e.name === 'DroppedFrame' || e.name === 'DrawFrame'));
  c.on('Tracing.dataCollected', collect);
  const over = new Promise((ok) => c.on('Tracing.tracingComplete', ok));
  await c.send('Tracing.start', { transferMode: 'ReportEvents', categories: 'devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame' });
  await during(seconds);
  await c.send('Tracing.end'); await Promise.race([over, sleep(20000)]);
  const sum = {};
  for (const e of events.splice(0)) { const s = (sum[e.name] ??= { n: 0, ms: 0 }); s.n++; s.ms += (e.dur ?? 0) / 1000; }
  return sum;
}

const results = [];
try {
  for (const [name, { hash, css }] of Object.entries(VARIANTS)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    // a new address each time, so that the page is really made anew; the run it left behind is not waited for
    await c.send('Page.navigate', { url: `${URL_}?proba=${name}${hash}` }); await sleep(1500); await ready();
    await c.run(() => localStorage.clear());
    await c.send('Page.navigate', { url: `${URL_}?proba=${name}-2${hash}` }); await sleep(1500); await ready(); await c.send('LayerTree.disable'); await c.send('LayerTree.enable');
    await c.run((name, css) => {
      const s = document.createElement('style'); s.textContent = css; document.head.append(s);
      const l = document.createElement('div'); l.textContent = name;
      l.style.cssText = 'position:fixed;left:50%;top:0;z-index:99;background:#000;color:#fff;font:700 14px monospace;padding:2px 8px;pointer-events:none';
      document.body.append(l);
    }, name, css);
    // a run that stands (a card over it, a tab in the background) would measure nothing: start until its clock goes
    let going = false;
    for (let i = 0; i < 4 && !going; i++) {
      await c.run(() => window.__game.start(5, { heroId: 'pralka', plan: { kind: 'campaign', planet: 0, priority: 'normalny', lawId: 'parzystosc' } }));
      await sleep(2500);
      const [a, foes] = await c.run(() => [window.__game.state()?.time ?? 0, window.__game.state()?.enemies.length ?? 0]);
      await sleep(500);
      const b = await c.run(() => window.__game.state()?.time ?? 0);
      going = b > a && foes > 0;
      if (!going) console.log(`${name}: the run stands`, await c.run(() => JSON.stringify({ hidden: document.hidden, modal: window.__game.state()?.modal ?? null, time: window.__game.state()?.time, open: [...document.querySelectorAll('#ui > *')].map((n) => n.className).join(' | ').slice(0, 300) })));
    }
    await c.run(() => window.__game.enemies.spawnFamily('urzadzenia', 8));
    layerChanges = 0; counts = [];
    const drive = async (seconds) => {
      // the bot lives in the page, so that the cable or the Wi-Fi does not decide the pace of the fight
      await c.run((ms) => {
        document.querySelector('.card-skip')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        const f = (window.__frames = []); const t0 = performance.now(); let last = t0; let k = 0; let next = 0;
        const s0 = window.__game.state(); let at = { x: s0.player.x, y: s0.player.y }; const fought = (window.__fought = { walked: 0, foes: s0.enemies.length, phase: s0.phase });
        const step = (t) => {
          f.push(t - last); last = t;
          const now = window.__game.state(); if (now) { fought.walked += Math.hypot(now.player.x - at.x, now.player.y - at.y); at = { x: now.player.x, y: now.player.y }; fought.left = now.enemies.filter((e) => e.hp > 0).length; }
          if (t - t0 > ms) return;
          if (t > next) {
            next = t + 250;
            const g = window.__game; const s = g.state();
            if (s && !s.modal) {
              const q = s.player; q.hp = q.hpMax;
              const far = (e) => Math.hypot(e.x - q.x, e.y - q.y);
              const e = [...s.enemies].sort((a, b) => far(a) - far(b))[0];
              const to = e && far(e) < 900 ? e : s.page.exit;
              q.target = { x: to.x, y: to.y };
              if (k++ % 4 === 0) g.hero.cast(1 + ((k >> 2) % 3), { kind: 'auto' });
            }
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }, seconds * 1000);
      await sleep(seconds * 1000 + 300);
    };
    const work = await traced(SECONDS, drive);
    const f = (await c.run(() => window.__frames.slice(2))).sort((a, b) => a - b);
    const at = (q) => Number((f[Math.min(f.length - 1, Math.floor(f.length * q))] ?? 0).toFixed(1));
    const per = Object.fromEntries(Object.entries(work).filter(([k]) => WATCH.includes(k)).map(([k, v]) => [k, Number((v.ms / f.length).toFixed(2))]));
    const fight = await c.run(() => ({ ...window.__fought, walked: Math.round(window.__fought.walked) }));
    const row = {
      variant: name, fight, frames: f.length, fps: Number((f.length / SECONDS).toFixed(1)), median: at(0.5), p90: at(0.9), p99: at(0.99), worst: at(1), over34ms: f.filter((x) => x > 34).length,
      dropped: work.DroppedFrame?.n ?? 0, layerChanges, layersMin: counts.length ? Math.min(...counts) : layers.length, layersMax: counts.length ? Math.max(...counts) : layers.length, msPerFrame: per,
    };
    results.push(row); console.log(JSON.stringify(row));
  }
} finally {
  await restore(saved); await c.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: hush.identifier }).catch(() => undefined); await c.send('Page.navigate', { url: URL_ }).catch(() => undefined); await sleep(500); c.close();
}
if (OUT) writeFileSync(OUT, JSON.stringify({ browser: version, about, results }, null, 1));
console.log('done');
