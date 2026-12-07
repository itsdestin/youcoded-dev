// Take 4, "Purple is the new orange": photographs the REAL youcoded app (the practice build of this worktree's
// renderer, the same one every campaign recording uses) once per colour change of the film, each time wearing
// that colour's look and with that change's AI model named in the app's own model chip.
// WHY new photographs and not the stills already in public/: every existing still names the same local model
// ("Qwen3 Coder 30b A3b Instruct") and none is orange, green or blue; the take needs the app in each company's
// colour with its model in the picker. Nothing of the app is drawn or restyled (brand guide section 8): each look
// is a theme pack in the app's own manifest format, read by the app's own theme engine, exactly the route
// take1b-themes.mjs established; the model is the practice app's own `model=` switch (the r2 scenes use it too).
// Nothing in the app repo is changed: the packs are handed to the page as it loads (INJECT below).
//   node src/round2/take4-stills.mjs            (from the film folder; writes public/stills/take4/NN-<look>.png)
//   node src/round2/take4-stills.mjs --only 0,26 (just those cues, for a quick look)
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { ensureBuild, openBrowser } from '../../../../shoot/engine.mjs';

const FILM = resolve(import.meta.dirname, '..', '..');
const WORKTREE = resolve(FILM, '..', '..', '..');
const OUT = process.argv.includes('--out') ? resolve(process.argv[process.argv.indexOf('--out') + 1]) : join(FILM, 'public', 'stills', 'take4');
// WHY --cues (round 16, take4x): the rebuilt film needs the app in its OWN purple with many different models, plus
// a few real community themes, so it photographs from its own table; without the flag nothing changes.
const CUES_FILE = process.argv.includes('--cues') ? resolve(process.argv[process.argv.indexOf('--cues') + 1]) : join(import.meta.dirname, 'take4-cues.json');
const CUES = JSON.parse(readFileSync(CUES_FILE, 'utf8')).cues;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- colour arithmetic for the packs ----------
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// WHY darken the accent until white text on it passes 4.5:1: the user's bubble and send button are white-on-accent
// in the app, so a pale colour (mint, cream) would make the app's own text unreadable in the picture.
const deepen = (h) => { let a = h; for (let i = 0; i < 40 && contrast(a, '#FFFFFF') < 4.5; i++) a = mix(a, '#000000', 0.06); return a; };

// One look per colour, in the app's own theme-pack format (wecoded-themes). Light looks for most colours; the three
// deep colours (navy, indigo, plum) get dark looks so the set is not all one brightness.
const DARK = new Set(['navy', 'indigo', 'plum']);
const pack = (slug, name, c) => {
  const dark = DARK.has(slug);
  const accent = dark ? mix(c, '#FFFFFF', 0.25) : deepen(c);
  const t = dark
    ? { canvas: mix(c, '#000000', 0.72), panel: mix(c, '#000000', 0.62), inset: mix(c, '#000000', 0.55), well: mix(c, '#000000', 0.8), accent: deepen(accent), 'on-accent': '#FFFFFF',
        fg: mix(c, '#FFFFFF', 0.92), 'fg-2': mix(c, '#FFFFFF', 0.82), 'fg-dim': mix(c, '#FFFFFF', 0.66), 'fg-muted': mix(c, '#FFFFFF', 0.56), 'fg-faint': mix(c, '#FFFFFF', 0.4), edge: mix(c, '#000000', 0.35), 'edge-dim': mix(c, '#000000', 0.35) + '80' }
    : { canvas: mix(c, '#FFFFFF', 0.8), panel: mix(c, '#FFFFFF', 0.94), inset: mix(c, '#FFFFFF', 0.88), well: mix(c, '#FFFFFF', 0.76), accent, 'on-accent': '#FFFFFF',
        fg: mix(c, '#000000', 0.82), 'fg-2': mix(c, '#000000', 0.72), 'fg-dim': mix(c, '#000000', 0.58), 'fg-muted': mix(c, '#000000', 0.5), 'fg-faint': mix(c, '#000000', 0.3), edge: mix(c, '#FFFFFF', 0.6), 'edge-dim': mix(c, '#FFFFFF', 0.6) + '80' };
  const wall = dark ? `linear-gradient(165deg, ${mix(c, '#000000', 0.35)} 0%, ${mix(c, '#000000', 0.7)} 100%)`
    : `linear-gradient(165deg, ${mix(c, '#FFFFFF', 0.35)} 0%, ${mix(c, '#FFFFFF', 0.7)} 100%)`;
  return {
    name, slug: `t4-${slug}`, version: '1.0.0', dark, author: 'a person, by asking', created: '2026-11-28', description: name,
    // WHY the scrollbar pair: the app's validator refuses a pack without both (as take1b-themes.mjs)
    tokens: { 'scrollbar-thumb': t['fg-faint'], 'scrollbar-hover': t.accent, ...t },
    shape: { radius: '10px', 'radius-sm': '8px', 'radius-md': '14px', 'radius-lg': '20px', 'radius-xl': '26px', 'radius-2xl': '30px', 'radius-full': '9999px' },
    background: { type: 'gradient', value: wall, opacity: 1, 'panels-blur': 12, 'panels-opacity': 0.86, 'bubble-blur': 10, 'bubble-opacity': 0.92 },
    layout: { 'input-style': 'floating', 'bubble-style': 'default', 'header-style': 'default', 'statusbar-style': 'default' },
    // WHY a font (review, 2026-11-28): without one the app falls back to its code font, so 25 of the 26 photographs
    // showed a typewriter-looking app and only the ending switched to the brand's Outfit, a font change the viewer
    // would read as a different app. The same font field and values as the app's built-in youcoded theme
    // (themes/builtin/youcoded.json): Outfit for text, the monospaced font kept for code.
    font: { family: "'Outfit', system-ui, sans-serif", mono: "'Cascadia Mono', 'Cascadia Code', 'Fira Code', monospace" },
  };
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// WHY skip cues with `theme`: those name a real theme the practice app already has (e.g. golden-sunbreak), no pack needed
const PACKS = [...new Map(CUES.filter((c) => c.look !== 'youcoded' && !c.theme).map((c) => [c.look, pack(c.look, cap(c.look), c.hex)])).values()];

// As take1b-themes.mjs: wraps the practice app's theme namespace as the page loads, so list() also names these
// packs and readFile() returns them. The theme engine never knows the difference.
const INJECT = (packs) => `(() => {
  const P = ${JSON.stringify(Object.fromEntries(packs.map((p) => [p.slug, JSON.stringify(p)])))};
  let real;
  const wrapTheme = (t) => new Proxy(t, { get(o, k) {
    if (k === 'list') return async () => [...(await o.list()), ...Object.keys(P)];
    if (k === 'readFile') return async (s) => P[s] ?? o.readFile(s);
    return o[k];
  } });
  let themeNs;
  Object.defineProperty(window, 'claude', { configurable: true, get() { return real; }, set(v) {
    real = new Proxy(v, { get(o, k) { if (k === 'theme') return themeNs ??= wrapTheme(o.theme); return o[k]; } });
  } });
})();`;

// The site scenario's friendly "plan my week" conversation (the same one the r4 stills show), on an Android phone.
// WHY 620 tall, not a full 844 phone: the film shows only the phone's lower part, large enough that the model chip
// reads (about 24 px on a 1080-wide frame). At 844 that lower part is empty wallpaper between the last message and
// the box; at 620 the same crop also holds the conversation. Nothing is removed: it is the app in a shorter window.
const BASE = 'mode=workbench&child=1&scenario=site&latency=0&replySpeed=4&replyClock=now&platform=android';
// WHY 540 (review, 2026-11-28): with the brand font the messages are shorter, and at 620 the tall film's crop showed
// only the fragment "block?" over empty wallpaper on the ending frame; 540 brings the last message whole into view.
const PHONE = { w: 390, h: 540, dpr: 3 };
// WHY --dpr / --out (round 14, the pull-back film): its opening is so close on the model chip that the 3x photographs
// would be enlarged about twice and go soft; the same app, the same window size, photographed at a higher pixel
// density into its own folder (layout is unchanged: device scale never changes the page's layout).
const argOf = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
if (argOf('--dpr')) PHONE.dpr = Number(argOf('--dpr'));

const only = process.argv.includes('--only') ? new Set(process.argv[process.argv.indexOf('--only') + 1].split(',').map(Number)) : null;
const dist = await ensureBuild(join(WORKTREE, 'youcoded'), (m) => console.error('[build]', m));
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = resolve(dist, '.' + (path === '/' ? '/index.html' : path));
    if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  } catch (e) { res.writeHead(404); res.end(String(e)); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await openBrowser({ width: 1200, height: 900 });
const report = [];
try {
  for (const [i, cue] of CUES.entries()) {
    if (only && !only.has(i)) continue;
    const theme = cue.theme ?? (cue.look === 'youcoded' ? 'youcoded' : `t4-${cue.look}`);
    const tab = await browser.newTab();
    await tab.send('Emulation.setDeviceMetricsOverride', { width: PHONE.w, height: PHONE.h, deviceScaleFactor: PHONE.dpr, mobile: false });
    await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: INJECT(PACKS) });
    await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('youcoded-theme',${JSON.stringify(theme)})}catch{}` });
    await tab.navigate(`http://127.0.0.1:${port}/?${BASE}&model=${encodeURIComponent(cue.model)}`);
    const ok = async (expr, ms) => { for (let t0 = Date.now(); Date.now() - t0 < ms; await sleep(150)) if (await tab.evaluate(expr).catch(() => false)) return true; return false; };
    if (!(await ok(`!!document.querySelector("[placeholder^='Message']")`, 20000))) throw new Error(`${cue.look}: the app never showed its message box`);
    await sleep(1200);
    await tab.still(4000);
    // WHY read the page back: a pack the validator refused falls back to the default look silently, and a model id
    // the chip could not shorten would show something else. The film's notes record what the picture really shows.
    const seen = await tab.evaluate(`({ theme: document.documentElement.dataset.theme || '', text: document.body.innerText.slice(-400) })`).catch(() => ({}));
    const name = cue.still ?? `${String(i).padStart(2, '0')}-${cue.look}.png`;
    writeFileSync(join(OUT, name), await tab.png());
    report.push({ i, name, theme: seen.theme, tail: (seen.text || '').replace(/\s+/g, ' ').slice(-160), errors: tab.takeErrors() });
    console.log('wrote', name, seen.theme ? `(data-theme=${seen.theme})` : '', '|', (seen.text || '').replace(/\s+/g, ' ').slice(-90));
    await tab.close();
  }
} finally { browser.close(); server.close(); }
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1));
