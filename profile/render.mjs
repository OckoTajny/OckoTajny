// Draws every profile card twice (light and dark) into profile/cards/ and writes README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(dir);
const config = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
const dataPath = path.join(dir, 'data', 'github.json');
const isSample = !fs.existsSync(dataPath);
const real = isSample ? null : JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const contribPath = path.join(dir, 'contributions.json');
const contrib = real ? null : (fs.existsSync(contribPath) ? JSON.parse(fs.readFileSync(contribPath, 'utf8')) : null);

const fontPath = fs.existsSync(path.join(root, 'fonts', 'JetBrainsMono-Regular.ttf'))
  ? path.join(root, 'fonts', 'JetBrainsMono-Regular.ttf')
  : path.join(dir, '..', 'fonts', 'JetBrainsMono-Regular.ttf');
const fontRegular = fs.readFileSync(fontPath);
const cardsDir = path.join(dir, 'cards');
fs.mkdirSync(cardsDir, { recursive: true });

const T = 12;
const THEMES = {
  light: {
    card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', muted: '#7A5E5A', tile: '#F5E6E0', empty: '#F1E2DD',
    levels: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    photo: ['#F7C6BF', '#F2A9A1', '#EE8A83', '#E86A65', '#E1141A', '#B00E14', '#7C090E'],
    accent: '#E1141A', accentSoft: '#F08A80'
  },
  dark: {
    card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', muted: '#A98F8B', tile: '#1E1011', empty: '#24100F',
    levels: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    photo: ['#3A0A0D', '#5A0D12', '#8A1015', '#C11218', '#E1141A', '#FF5A5E', '#FFB4B1'],
    accent: '#FF5A5E', accentSoft: '#9A1218'
  }
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (n) => Math.round(n * 10) / 10;
const fmtDate = (s) => s ? `${s.slice(0, 4)}-${s.slice(5, 7)}-${s.slice(8, 10)}` : '';

function fontCss(b64) {
  return `@font-face{font-family:'JBM';src:url(data:font/woff2;base64,${b64}) format('woff2');font-weight:100 900;font-style:normal}text{font-family:'JBM',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}`;
}
const POP = `@keyframes pop{0%{opacity:0;transform:scale(.4)}2%{opacity:1;transform:scale(1)}74%{opacity:1;transform:scale(1)}82%{opacity:0;transform:scale(.6)}100%{opacity:0;transform:scale(.6)}}.p{transform-box:fill-box;transform-origin:center;animation:pop ${T}s linear infinite both}@media (prefers-reduced-motion:reduce){.p,.mv{animation:none!important}.p{opacity:1!important;transform:none!important}}`;
const FADE = `.f{animation:fade ${T}s linear infinite both}@keyframes fade{0%{opacity:0}2%{opacity:1}74%{opacity:1}82%{opacity:0}100%{opacity:0}}@media (prefers-reduced-motion:reduce){.f{animation:none!important;opacity:1!important}}`;

async function subset(text) {
  try {
    const out = await subsetFont(fontRegular, text || ' ', { targetFormat: 'woff2' });
    return out.toString('base64');
  } catch (e) {
    const out = await subsetFont(fontRegular, text || ' ', { targetFormat: 'truetype' });
    return out.toString('base64');
  }
}

function shell(w, h, theme, label, title, body, style, fontB64) {
  const head = title ? `<text x="40" y="46" font-size="15" fill="${theme.muted}" letter-spacing="1.5">${esc(title)}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}"><style>${fontCss(fontB64)}${POP}${FADE}${style}</style><rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="${theme.card}" stroke="${theme.border}"/>${head}${body}</svg>`;
}

async function writeCard(name, light, dark) {
  for (const mode of ['light', 'dark']) {
    const c = mode === 'light' ? light : dark;
    const theme = THEMES[mode];
    const b64 = await subset(c.text);
    const svg = shell(c.w, c.h, theme, c.label, c.title, c.body, c.style || '', b64);
    fs.writeFileSync(path.join(cardsDir, `${name}-${mode}.svg`), svg);
  }
}

function dataLabel(theme) {
  if (!isSample) return { text: '', svg: '' };
  const t = 'Sample data';
  return { text: t, svg: `<text x="590" y="46" text-anchor="end" font-size="13" fill="${theme.muted}">${t}</text>` };
}

const days = (real && real.calendar.days) || (contrib && contrib.days) || [];
const totalContrib = (real && real.calendar.total) || (contrib && contrib.total) || 0;
const stats = (real && real.stats) || { commits: 1240, prs: 86, issues: 42, stars: 37, repos: 21 };
const languages = (real && real.languages) || [
  { name: 'TypeScript', percent: 38, color: '#3178C6' },
  { name: 'Rust', percent: 21, color: '#CE422B' },
  { name: 'Go', percent: 15, color: '#00ADD8' },
  { name: 'Python', percent: 10, color: '#3776AB' },
  { name: 'HTML', percent: 7, color: '#E34F26' },
  { name: 'JavaScript', percent: 5, color: '#F7DF1E' },
  { name: 'QML', percent: 4, color: '#41CD52' }
];

function computeStreaks() {
  if (real && real.streak) return { current: real.streak.current, longest: real.streak.longest };
  let best = { length: 0, start: null, end: null };
  let cur = { length: 0, start: null, end: null };
  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    const prev = i > 0 ? new Date(days[i - 1].date) : null;
    const next = prev && new Date(d.date) - prev === 86400000;
    if (d.count > 0) {
      if (cur.length > 0 && next) { cur.length++; cur.end = d.date; } else cur = { length: 1, start: d.date, end: d.date };
      if (cur.length > best.length) best = { ...cur };
    } else cur = { length: 0, start: null, end: null };
  }
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) { if (days[i].count > 0) current++; else break; }
  return { current, longest: best };
}
const streaks = computeStreaks();

const GLYPHS = {
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001']
};

/* 1. header */
async function headerCard() {
  const W = 1280, H = 420;
  const size = 40;
  const photoPath = fs.existsSync(path.join(root, 'profile', 'avatar.png')) ? path.join(root, 'profile', 'avatar.png') : path.join(root, 'source-prepped.png');
  const { data } = await sharp(photoPath)
    .extract({ left: 275, top: 55, width: 260, height: 260 })
    .resize(size, size, { fit: 'cover' })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  const grid = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const isBg = a < 120 || lum > 0.9;
      row.push(isBg ? -1 : Math.max(0, Math.min(6, Math.floor(lum * 7))));
    }
    grid.push(row);
  }

  const cell = 8, gap = 1.5, step = cell + gap;
  const cells = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) cells.push({ x, y, lv: grid[y][x] });
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

  const nameStr = config.name;
  const nameCols = nameStr.length * 6 - 1;
  const ncell = 18, ngap = 3, nstep = ncell + ngap;
  const rightX = 470, nameTop = 96;
  const nameSet = new Set();
  for (let li = 0; li < nameStr.length; li++) {
    const g = GLYPHS[nameStr[li]] || GLYPHS.J;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      if (g[r][c] === '1') nameSet.add(`${li * 6 + c},${r}`);
    }
  }

  const build = (theme) => {
    let b = '';
    for (const c of cells) {
      const px = r1(34 + c.x * step), py = r1(20 + c.y * step);
      if (c.lv < 0) {
        b += `<rect x="${px}" y="${py}" width="${cell}" height="${cell}" rx="1.8" fill="${theme.empty}" opacity="0.8"/>`;
      } else {
        b += `<rect class="p" style="animation-delay:${r1(c.x * 0.012 + c.y * 0.004)}s" x="${px}" y="${py}" width="${cell}" height="${cell}" rx="1.8" fill="${theme.photo[c.lv]}"/>`;
      }
    }
    for (let r = 0; r < 7; r++) for (let c = 0; c < nameCols; c++) {
      const isOn = nameSet.has(`${c},${r}`);
      const px = rightX + c * nstep, py = nameTop + r * nstep;
      if (isOn) {
        const d = 1.0 + c * 0.08 + r * 0.012;
        b += `<rect class="p" style="animation-delay:${r1(d)}s" x="${px}" y="${py}" width="${ncell}" height="${ncell}" rx="3" fill="${theme.accent}"/>`;
      } else {
        const fill = rnd() > 0.6 ? theme.levels[1] : theme.empty;
        b += `<rect x="${px}" y="${py}" width="${ncell}" height="${ncell}" rx="3" fill="${fill}"/>`;
      }
    }
    b += `<defs><linearGradient id="sw" x1="0" x2="1"><stop offset="0" stop-color="${theme.accent}" stop-opacity="0"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="1" stop-color="${theme.accent}" stop-opacity="0"/></linearGradient><clipPath id="nameclip"><rect x="${rightX}" y="${nameTop}" width="${nameCols * nstep - ngap}" height="${7 * nstep - ngap}" rx="6"/></clipPath></defs>`;
    b += `<g clip-path="url(#nameclip)"><rect class="sweep" x="-160" y="${nameTop}" width="160" height="${7 * nstep}" fill="url(#sw)"/></g>`;
    b += `<text x="${rightX}" y="${nameTop + 7 * nstep + 46}" font-size="30" font-weight="700" fill="${theme.text}">${esc(config.role)}</text>`;
    b += `<text x="${rightX}" y="${nameTop + 7 * nstep + 82}" font-size="19" fill="${theme.muted}">${esc(config.location)}  ·  @${esc(config.username)}</text>`;
    return { body: b, w: W, h: H, label: `${config.fullName} profile header`, title: '', text: config.name + config.role + config.location + config.username,
      style: `.sweep{animation:sweep ${T}s linear infinite both}@keyframes sweep{0%,20%{transform:translateX(${rightX - 160}px);opacity:0}23%{opacity:.8}40%{transform:translateX(${rightX + nameCols * nstep - ngap + 20}px);opacity:0}100%{transform:translateX(${rightX + nameCols * nstep - ngap + 20}px);opacity:0}}` };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

/* 2. about */
function fnvHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0').slice(0, 7);
}

function aboutCard() {
  const W = 1280, lineH = 46, top = 84;
  const lines = config.about;
  const H = top + lines.length * lineH + 26;
  const build = (theme) => {
    const gx = 78, branchBottom = top + (lines.length - 1) * lineH + 6;
    const branchLen = branchBottom - top + 6;
    let b = '';
    b += `<line x1="${gx}" y1="${top - 6}" x2="${gx}" y2="${branchBottom}" stroke="${theme.accent}" stroke-width="2.5" stroke-linecap="round" class="draw"/>`;
    lines.forEach((ln, i) => {
      const y = top + i * lineH;
      const hash = fnvHash(ln.message + ln.date);
      const d = r1(i * 0.5);
      b += `<circle class="p" style="animation-delay:${d}s" cx="${gx}" cy="${y}" r="6" fill="${theme.accent}"/>`;
      b += `<line x1="${gx}" y1="${y}" x2="${gx + 26}" y2="${y}" stroke="${theme.border}" stroke-width="2"/>`;
      b += `<text class="f" style="animation-delay:${r1(d + 0.05)}s" x="${gx + 40}" y="${y + 5}" font-size="17"><tspan fill="${theme.muted}">${hash}</tspan><tspan dx="12" fill="${theme.text}">${esc(ln.message)}</tspan>${i === 0 ? `<tspan dx="6" fill="${theme.accent}" font-weight="700">(HEAD -&gt; main)</tspan>` : ''}</text>`;
      b += `<text class="f" style="animation-delay:${r1(d + 0.05)}s" x="1240" y="${y + 5}" text-anchor="end" font-size="15" fill="${theme.muted}">${fmtDate(ln.date)}</text>`;
    });
    return { body: b, w: W, h: H, label: 'About me as a git log', title: 'git log --graph',
      text: lines.map(l => l.message).join(' ') + 'HEAD -> main 0123456789abcdef' + lines.map(l => l.date).join(''),
      style: `.draw{stroke-dasharray:${branchLen};stroke-dashoffset:0;animation:draw ${T}s linear infinite both}@keyframes draw{0%{stroke-dashoffset:${branchLen}}14%{stroke-dashoffset:0}100%{stroke-dashoffset:0}}@media (prefers-reduced-motion:reduce){.draw{animation:none!important;stroke-dashoffset:0!important}}` };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

/* 3. stack */
function stackCard() {
  const W = 1280, cols = 8, tile = 128, th = 136, gx = 14.4, top = 82, rowGap = 16;
  const stack = config.stack.slice(0, 16);
  const rows = Math.ceil(stack.length / cols);
  const H = top + rows * (th + rowGap) + 20;
  const build = (theme) => {
    let b = '';
    const texts = [];
    stack.forEach((s, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = r1(40 + col * (tile + gx));
      const y = top + row * (th + rowGap);
      const d = r1(i * 0.16);
      b += `<g class="p" style="animation-delay:${d}s"><rect x="${x}" y="${y}" width="${tile}" height="${th}" rx="14" fill="${theme.tile}" stroke="${theme.border}"/>`;
      const ic = icons[s.icon];
      if (ic) {
        b += `<path d="${ic.path}" fill="${s.color}" transform="translate(${r1(x + (tile - 48) / 2)},${y + 20}) scale(2)"/>`;
      } else {
        b += `<rect x="${x + 40}" y="${y + 20}" width="48" height="48" rx="8" fill="none" stroke="${theme.accent}" stroke-width="3"/>`;
      }
      b += `<text x="${x + tile / 2}" y="${y + 100}" text-anchor="middle" font-size="13" fill="${theme.text}">${esc(s.name)}</text></g>`;
      texts.push(s.name);
    });
    return { body: b, w: W, h: H, label: 'Tech stack', title: 'stack', text: texts.join(' ') + 'stack', style: '' };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

/* 4. stats */
function statsCard() {
  const W = 630, H = 380;
  const entries = [['commits', stats.commits], ['PRs', stats.prs], ['issues', stats.issues], ['stars', stats.stars], ['repos', stats.repos]];
  const maxV = Math.max(...entries.map(e => e[1]), 1);
  const build = (theme) => {
    let b = '';
    const lbl = dataLabel(theme);
    b += lbl.svg;
    const baseY = 322, maxH = 205, barW = 58, stepX = 105, x0 = 62;
    entries.forEach(([name, val], i) => {
      const h = Math.max(14, maxH * (Math.log1p(val) / Math.log1p(maxV)));
      const blocks = Math.max(1, Math.round(h / 14));
      const cx = x0 + i * stepX;
      const yTop = baseY - blocks * 14;
      for (let k = 0; k < blocks; k++) {
        const y = baseY - (k + 1) * 14 + 2;
        const d = r1(i * 0.25 + k * 0.045);
        b += `<rect class="p" style="animation-delay:${d}s" x="${cx}" y="${r1(y)}" width="${barW}" height="12" rx="2.5" fill="${k === blocks - 1 ? theme.accent : theme.levels[3]}"/>`;
      }
      b += `<text class="f" style="animation-delay:${r1(i * 0.25 + 0.3)}s" x="${cx + barW / 2}" y="${yTop - 12}" text-anchor="middle" font-size="18" font-weight="700" fill="${theme.text}">${val.toLocaleString('en-US')}</text>`;
      b += `<text x="${cx + barW / 2}" y="${baseY + 30}" text-anchor="middle" font-size="13" fill="${theme.muted}">${name}</text>`;
    });
    return { body: b, w: W, h: H, label: 'GitHub stats' + (isSample ? ' (sample data)' : ''), title: 'stats', text: entries.map(e => e[0] + e[1]).join(' ') + 'stats' + lbl.text, style: '' };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

/* 5. languages */
function languagesCard() {
  const W = 630, H = 380;
  const build = (theme) => {
    let b = '';
    const lbl = dataLabel(theme);
    b += lbl.svg;
    const cells = [];
    for (const l of languages) {
      const n = Math.round(l.percent);
      for (let k = 0; k < n; k++) cells.push(l);
    }
    while (cells.length < 100) cells.push(languages[languages.length - 1]);
    cells.length = 100;
    const size = 22, gap = 5, step = size + gap, x0 = 46, y0 = 88;
    for (let i = 0; i < 100; i++) {
      const c = i % 10, r = Math.floor(i / 10);
      const color = cells[i].color || theme.accent;
      b += `<rect class="p" style="animation-delay:${r1(i * 0.045)}s" x="${x0 + c * step}" y="${y0 + r * step}" width="${size}" height="${size}" rx="3" fill="${color}"/>`;
    }
    const lx = 360;
    languages.forEach((l, i) => {
      const ly = 96 + i * 30;
      b += `<rect x="${lx}" y="${ly - 11}" width="14" height="14" rx="3" fill="${l.color || theme.accent}"/>`;
      b += `<text x="${lx + 24}" y="${ly + 1}" font-size="14" fill="${theme.text}">${esc(l.name)}</text>`;
      b += `<text x="596" y="${ly + 1}" text-anchor="end" font-size="14" fill="${theme.muted}">${Math.round(l.percent)}%</text>`;
    });
    return { body: b, w: W, h: H, label: 'Languages' + (isSample ? ' (sample data)' : ''), title: 'languages', text: languages.map(l => l.name + Math.round(l.percent) + '%').join(' ') + 'languages' + lbl.text, style: '' };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

/* 6. streak */
function streakCard() {
  const W = 1280, H = 360;
  const longest = streaks.longest || { length: 0, start: null, end: null };
  const streakDates = new Set();
  if (longest.start && longest.end) {
    const s = new Date(longest.start + 'T00:00:00Z'), e = new Date(longest.end + 'T00:00:00Z');
    for (let d = new Date(s); d <= e; d.setUTCDate(d.getUTCDate() + 1)) streakDates.add(d.toISOString().slice(0, 10));
  }
  const build = (theme) => {
    let b = '';
    const x0 = 40, y0 = 92, cell = 14, gap = 3, step = cell + gap;
    const levelOf = (count) => count <= 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 9 ? 3 : 4;
    let order = 0;
    days.forEach((d, i) => {
      const col = Math.floor(i / 7), row = i % 7;
      const x = x0 + col * step, y = y0 + row * step;
      if (streakDates.has(d.date)) {
        const delay = r1(2.6 + order * 0.05);
        order++;
        b += `<rect class="p" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.accent}"/>`;
      } else {
        b += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.levels[levelOf(d.count)]}"/>`;
      }
    });
    const px = 975;
    const rows = [
      ['total contributions', String(totalContrib)],
      ['current streak', `${streaks.current} days`],
      ['longest streak', `${longest.length} days`]
    ];
    const subs = ['', 'ongoing', longest.start ? `${longest.start} -> ${longest.end}` : ''];
    rows.forEach(([label, val], i) => {
      const y = 100 + i * 84;
      b += `<text x="${px}" y="${y}" font-size="14" fill="${theme.muted}">${esc(label)}</text>`;
      b += `<text x="${px}" y="${y + 32}" font-size="28" font-weight="700" fill="${theme.text}">${esc(val)}</text>`;
      if (subs[i]) b += `<text x="${px}" y="${y + 52}" font-size="12" fill="${theme.muted}">${esc(subs[i])}</text>`;
    });
    return { body: b, w: W, h: H, label: 'Contribution streak', title: 'streak', text: 'streak total contributions current days longest ongoing -> 0123456789' + rows.map((r, i) => r.join(' ') + ' ' + subs[i]).join(' '), style: '' };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

/* 7. projects */
function langColor(name) {
  const map = { TypeScript: '#3178C6', Rust: '#CE422B', Go: '#00ADD8', Python: '#3776AB', JavaScript: '#F7DF1E', HTML: '#E34F26', CSS: '#663399' };
  return map[name] || '#E1141A';
}

function projectsHeading() {
  const W = 1280, H = 108;
  const build = (theme) => {
    let b = '';
    b += `<text x="40" y="66" font-size="24" font-weight="700" fill="${theme.text}">projects</text>`;
    b += `<text x="1240" y="66" text-anchor="end" font-size="15" fill="${theme.muted}">${config.projects.length} repositories</text>`;
    return { body: b, w: W, h: H, label: 'Projects', title: '', text: 'projects repositories 4', style: '' };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

function projectCard(p, idx) {
  const W = 630, H = 204;
  const build = (theme) => {
    let b = '';
    const lc = langColor(p.language);
    b += `<rect class="p" style="animation-delay:${r1(idx * 0.2)}s" x="40" y="42" width="12" height="12" rx="3" fill="${theme.accent}"/>`;
    b += `<text x="40" y="100" font-size="25" font-weight="700" fill="${theme.text}">${esc(p.name)}</text>`;
    b += `<text x="590" y="100" text-anchor="end" font-size="12" fill="${theme.muted}">${esc(p.repo)}</text>`;
    const words = p.description.split(' ');
    const lines = ['', ''];
    for (const w of words) {
      const cand = lines[0] ? `${lines[0]} ${w}` : w;
      if (cand.length <= 64) lines[0] = cand;
      else lines[1] = lines[1] ? `${lines[1]} ${w}` : w;
    }
    b += `<text x="40" y="132" font-size="14" fill="${theme.muted}">${esc(lines[0])}</text>`;
    b += `<text x="40" y="152" font-size="14" fill="${theme.muted}">${esc(lines[1])}</text>`;
    let tx = 40;
    const metaY = 186;
    b += `<circle cx="${tx + 5}" cy="${metaY - 4}" r="5" fill="${lc}"/><text x="${tx + 18}" y="${metaY}" font-size="12" fill="${theme.text}">${esc(p.language)}</text>`;
    tx += 18 + p.language.length * 7.6 + 22;
    p.tags.forEach((t, i) => {
      const w = 18 + t.length * 7;
      b += `<g class="p" style="animation-delay:${r1(0.3 + idx * 0.2 + i * 0.12)}s"><rect x="${r1(tx)}" y="${metaY - 18}" width="${w}" height="22" rx="11" fill="${theme.tile}" stroke="${theme.border}"/><text x="${r1(tx + w / 2)}" y="${metaY - 3}" text-anchor="middle" font-size="11" fill="${theme.muted}">${esc(t)}</text></g>`;
      tx += w + 8;
    });
    return { body: b, w: W, h: H, label: `${p.name} project card`, title: '', text: p.name + p.repo + p.description + p.language + p.tags.join(' '), style: '' };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

/* 8. links */
function linkCard(link, idx) {
  const W = 300, H = 88;
  const build = (theme) => {
    let b = '';
    b += `<rect class="p" style="animation-delay:${r1(idx * 0.12)}s" x="18" y="24" width="40" height="40" rx="10" fill="${theme.tile}" stroke="${theme.border}"/>`;
    if (link.icon === 'github') {
      b += `<path d="${icons.siGithub.path}" fill="${theme.text}" transform="translate(27,33) scale(0.9167)"/>`;
    } else if (link.icon === 'linkedin') {
      b += `<text x="38" y="51" text-anchor="middle" font-size="21" font-weight="700" fill="#0A66C2">in</text>`;
    } else if (link.icon === 'mail') {
      b += `<rect x="27" y="35" width="22" height="17" rx="3" fill="none" stroke="${theme.accent}" stroke-width="2"/><path d="M28 37 L38 45 L48 37" fill="none" stroke="${theme.accent}" stroke-width="2" stroke-linejoin="round"/>`;
    } else {
      b += `<circle cx="38" cy="44" r="11" fill="none" stroke="${theme.accent}" stroke-width="2"/><path d="M27 44 H49 M38 33 C33 38 33 50 38 55 M38 33 C43 38 43 50 38 55" fill="none" stroke="${theme.accent}" stroke-width="1.8"/>`;
    }
    b += `<text x="72" y="50" font-size="18" font-weight="700" fill="${theme.text}">${esc(link.label)}</text>`;
    return { body: b, w: W, h: H, label: `${link.label} link`, title: '', text: link.label, style: '' };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

/* 9. footer */
function footerCard() {
  const W = 1280, H = 140;
  const squares = 26;
  const build = (theme) => {
    let b = '';
    b += `<text x="40" y="64" font-size="20" fill="${theme.text}"><tspan fill="${theme.muted}">$</tspan> git push origin main</text>`;
    const x0 = 700, y = 48, s = 15, g = 4;
    for (let i = 0; i < squares; i++) {
      const d = r1(0.3 + i * 0.14);
      b += `<rect class="p" style="animation-delay:${d}s" x="${x0 + i * (s + g)}" y="${y}" width="${s}" height="${s}" rx="3" fill="${i < squares - 3 ? theme.accent : theme.levels[2]}"/>`;
    }
    b += `<text class="f" style="animation-delay:5.2s" x="1240" y="112" text-anchor="end" font-size="17" fill="${theme.text}">Everything up-to-date</text>`;
    return { body: b, w: W, h: H, label: 'Footer: everything up-to-date', title: '', text: 'git push origin main Everything up-to-date $', style: '' };
  };
  return { light: build(THEMES.light), dark: build(THEMES.dark) };
}

/* README */
function picture(name, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
}

function buildReadme() {
  const l = [];
  l.push('<div align="center">', '', picture('header', `${config.fullName} header`, '100%'), '', picture('about', 'About me as a git log', '100%'), '', picture('stack', 'Tech stack', '100%'), '', '<table>', '<tr>', `<td width="49%">${picture('stats', 'GitHub stats', '49%')}</td>`, `<td width="49%">${picture('languages', 'Languages', '49%')}</td>`, '</tr>', '</table>', '', picture('streak', 'Contribution streak', '100%'), '', picture('projects-heading', 'Projects', '100%'), '', '<table>');
  for (let i = 0; i < config.projects.length; i += 2) {
    l.push('<tr>');
    for (let j = i; j < i + 2; j++) {
      const p = config.projects[j];
      if (p) l.push(`<td width="49%"><a href="${esc(p.url)}">${picture(`project-${j + 1}`, `${p.name} project card`, '49%')}</a></td>`);
    }
    l.push('</tr>');
  }
  l.push('</table>', '', '<table>', '<tr>');
  config.links.forEach((link, i) => {
    l.push(`<td width="23%"><a href="${esc(link.url)}">${picture(`link-${i + 1}`, `${link.label} link`, '23%')}</a></td>`);
  });
  l.push('</tr>', '</table>', '', picture('footer', 'git push origin main. Everything up-to-date', '100%'), '', '</div>', '');
  return l.join('\n');
}

/* main */
const jobs = [];
const pushJob = async (name, p) => {
  const { light, dark } = await p;
  await writeCard(name, light, dark);
  jobs.push(name);
};
await pushJob('header', headerCard());
await pushJob('about', aboutCard());
await pushJob('stack', stackCard());
await pushJob('stats', statsCard());
await pushJob('languages', languagesCard());
await pushJob('streak', streakCard());
await pushJob('projects-heading', projectsHeading());
for (let i = 0; i < config.projects.length; i++) await pushJob(`project-${i + 1}`, projectCard(config.projects[i], i));
for (let i = 0; i < config.links.length; i++) await pushJob(`link-${i + 1}`, linkCard(config.links[i], i));
await pushJob('footer', footerCard());

fs.writeFileSync(path.join(root, 'README.md'), buildReadme());
console.log(`Rendered ${jobs.length * 2} cards into profile/cards/ and wrote README.md${isSample ? ' (sample data)' : ''}`);
