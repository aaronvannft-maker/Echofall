// Dessine un arbre d'interface Roblox exporté par shim.luau (JSON) dans un navigateur, comme le ferait le
// moteur : tailles et positions UDim2, AnchorPoint, UIListLayout, UIGridLayout, UIPadding, UIScale,
// AutomaticSize, UICorner, UIStroke, UIGradient, textes (taille, alignement, retour à la ligne, TextScaled).
// Signale les textes qui débordent de leur cadre et les éléments qui sortent de l'écran.
// Usage : node tools/uishot/render.mjs dump.json sortie.png [--bg image.png] [--assets assets.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const [inFile, outFile] = args;
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const data = JSON.parse(readFileSync(inFile, 'utf8'));
// une table vide de Luau devient {} en JSON : on la remet en liste
const fixLists = (n) => { if (!n || typeof n !== 'object') return; for (const k of ['kids', 'mods', 'roots']) if (k in n && !Array.isArray(n[k])) n[k] = []; for (const k of n.kids || n.roots || []) fixLists(k); };
fixLists(data);
const bg = opt('--bg');
const assets = opt('--assets') ? JSON.parse(readFileSync(opt('--assets'), 'utf8')) : {};
const font = (f) => `file://${join(here, 'fonts', f)}`;

const page = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Fredoka One'; src: url('${font('FredokaOne.woff2')}'); }
@font-face { font-family: 'Londrina Solid'; font-weight: 900; src: url('${font('LondrinaSolid-900.woff2')}'); }
@font-face { font-family: 'Londrina Solid'; font-weight: 400; src: url('${font('LondrinaSolid-400.woff2')}'); }
html, body { margin: 0; padding: 0; overflow: hidden; }
body { width: ${data.screen.w}px; height: ${data.screen.h}px; position: relative;
  background: ${bg ? `url('file://${resolve(bg)}') center/cover` : 'linear-gradient(180deg,#f4a3b5,#7a5ea8 60%,#3d2a6b)'}; }
.n { position: absolute; box-sizing: border-box; isolation: isolate; }
.t { position: absolute; inset: 0; display: flex; box-sizing: border-box; }
.t > span { display: block; max-width: 100%; }
.ph { position: absolute; inset: 0; border: 2px dashed rgba(255,255,255,.55); color: rgba(255,255,255,.8); font: 11px monospace; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.over { outline: 2px solid #ff2050 !important; outline-offset: -1px; }
.topbar { position: absolute; left: 12px; top: 10px; width: 118px; height: 44px; border-radius: 22px; background: rgba(255,255,255,.92); z-index: 99999; opacity: .9; }
</style></head><body><div class="topbar"></div></body></html>`;

// ---------- mise en page, exécutée dans la page ----------
function layoutAll(data, assets) {
  // [police du navigateur, graisse, rapport taille Roblox → taille CSS] : Roblox fait tenir la ligne entière
  // (ascendantes + descendantes) dans TextSize, mesuré avec TextService:GetTextBoundsAsync
  const FONTS = {
    'rbxasset://fonts/families/FredokaOne.json': ['Fredoka One', 400, 0.835],
    'rbxassetid://113086061264643': ['Londrina Solid', 900, 0.852],
  };
  const report = [];
  const ud = (u, pw, ph) => [u[0] * pw + u[1], u[2] * ph + u[3]];
  const mod = (n, c) => (n.mods || []).find((m) => m.c === c);
  const rgba = (hex, t) => { const v = parseInt(hex.slice(1), 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${(1 - t).toFixed(3)})`; };
  const mul = (a, b) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); const c = (s) => Math.round((((x >> s) & 255) * ((y >> s) & 255)) / 255); return '#' + [16, 8, 0].map((s) => c(s).toString(16).padStart(2, '0')).join(''); };
  const isGui = (n) => n.sz !== undefined;
  const textual = (n) => n.t !== undefined;
  const measureEl = document.createElement('span');
  measureEl.style.cssText = 'position:absolute;visibility:hidden;left:-9999px;top:0;';
  document.body.appendChild(measureEl);

  function fontCss(n, size) {
    const f = FONTS[n.f[0]] || ['Fredoka One', 400, 0.835];
    return { family: `'${f[0]}', sans-serif`, weight: f[1] || n.f[1], size: size * f[2] };
  }
  function richHtml(t, rich) {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    if (!rich) return esc(t);
    return t.replace(/<br\s*\/?>/g, '\n')
      .replace(/<font([^>]*)>/g, (_, a) => {
        const col = /color="([^"]+)"/.exec(a), sz = /size="([^"]+)"/.exec(a), tr = /transparency="([^"]+)"/.exec(a);
        let st = '';
        if (col) st += `color:${col[1].startsWith('rgb') ? col[1] : col[1]};`;
        if (sz) st += `font-size:${sz[1]}px;`;
        if (tr) st += `opacity:${1 - +tr[1]};`;
        return `<span style="${st}">`;
      }).replace(/<\/font>/g, '</span>')
      .replace(/<mark([^>]*)>/g, (_, a) => { const col = /color="([^"]+)"/.exec(a); return `<span style="background:${col ? col[1] : '#ff0'};border-radius:5px;">`; })
      .replace(/<\/mark>/g, '</span>')
      .replace(/<stroke([^>]*)>/g, (_, a) => { const col = /color="([^"]+)"/.exec(a), th = /thickness="([^"]+)"/.exec(a); return `<span style="-webkit-text-stroke:${(th ? +th[1] : 1) * 2}px ${col ? col[1] : '#000'};paint-order:stroke fill">`; })
      .replace(/<\/stroke>/g, '</span>')
      .replace(/<(\/?)(b|i|u|s)>/g, '<$1$2>')
      .replace(/<uppercase>|<\/uppercase>|<uc>|<\/uc>/g, '');
  }
  function measure(n, size, wrapW) {
    const f = fontCss(n, size);
    measureEl.style.fontFamily = f.family; measureEl.style.fontWeight = f.weight; measureEl.style.fontSize = f.size + 'px';
    measureEl.style.lineHeight = (n.lh || 1) * size + 'px';
    measureEl.style.whiteSpace = wrapW ? 'pre-wrap' : 'pre';
    measureEl.style.width = wrapW ? wrapW + 'px' : 'auto';
    measureEl.style.wordBreak = 'normal';
    measureEl.innerHTML = richHtml(n.t === '' && n.ph ? n.ph : n.t, n.rich);
    const r = measureEl.getBoundingClientRect();
    return [r.width, r.height];
  }
  function padOf(n, w, h) {
    const p = mod(n, 'UIPadding');
    if (!p) return [0, 0, 0, 0];
    return [p.t[0] * h + p.t[1], p.r[0] * w + p.r[1], p.b[0] * h + p.b[1], p.l[0] * w + p.l[1]];
  }
  function constrain(n, w, h) {
    const ar = mod(n, 'UIAspectRatioConstraint');
    if (ar) {
      if (ar.dom === 'Height') w = h * ar.r; else if (ar.dom === 'Width') h = w / ar.r;
      else { if (w / h > ar.r) w = h * ar.r; else h = w / ar.r; }
    }
    const sc = mod(n, 'UISizeConstraint');
    if (sc) { w = Math.min(Math.max(w, sc.min[0]), sc.max[0]); h = Math.min(Math.max(h, sc.min[1]), sc.max[1]); }
    return [w, h];
  }
  const kidsOf = (n) => (n.kids || []).filter((k) => isGui(k) && k.vis !== false);
  const scaleOf = (n) => { const s = mod(n, 'UIScale'); return s ? s.s : 1; };

  // taille d'un nœud dans une boîte parente (pw, ph) ; renvoie [w, h] (avant UIScale) et pose n._w/_h
  function size(n, pw, ph) {
    let [w, h] = ud(n.sz, pw, ph);
    [w, h] = constrain(n, w, h);
    const as = n.as || 'None';
    n._w = w; n._h = h;
    placeKids(n);
    if (as !== 'None') {
      const pad = padOf(n, w, h);
      let cw = 0, ch = 0;
      if (textual(n)) {
        const tw = n.wrap && as === 'Y' ? w - pad[1] - pad[3] : null;
        [cw, ch] = measure(n, n.ts, tw);
      }
      for (const k of kidsOf(n)) { cw = Math.max(cw, k._x - pad[3] + k._fw); ch = Math.max(ch, k._y - pad[0] + k._fh); }
      if (n._listExtent) { cw = Math.max(cw, n._listExtent[0]); ch = Math.max(ch, n._listExtent[1]); }
      if (as === 'X' || as === 'XY') w = Math.max(w, cw + pad[1] + pad[3]);
      if (as === 'Y' || as === 'XY') h = Math.max(h, ch + pad[0] + pad[2]);
      [w, h] = constrain(n, w, h);
      if (w !== n._w || h !== n._h) { n._w = w; n._h = h; placeKids(n); }
    }
    const s = scaleOf(n);
    n._fw = w * s; n._fh = h * s; // emprise dans le parent
    return [w, h];
  }

  // place les enfants dans le cadre de n (n._w, n._h connus)
  function placeKids(n) {
    const w = n._w, h = n._h;
    const pad = padOf(n, w, h);
    let cw = w - pad[1] - pad[3], ch = h - pad[0] - pad[2];
    if (n.c === 'ScrollingFrame') {
      const cs = ud(n.canvas || [0, 0, 0, 0], w, h);
      if (n.acs && n.acs !== 'None') { /* calculé après coup */ }
      if (cs[1] > 0) ch = Math.max(ch, cs[1] - pad[0] - pad[2]);
    }
    const kids = kidsOf(n);
    for (const k of kids) size(k, cw, ch);
    const list = mod(n, 'UIListLayout'), grid = mod(n, 'UIGridLayout');
    n._listExtent = null;
    if (list) {
      const sorted = kids.slice().sort((a, b) => (list.sort === 'Name' ? a.n.localeCompare(b.n) : (a.lo - b.lo) || (a._i - b._i)));
      const vert = list.dir !== 'Horizontal';
      const gap = vert ? list.pad[0] * ch + list.pad[1] : list.pad[0] * cw + list.pad[1];
      if (!vert && list.wraps) {
        let x = 0, y = 0, lineH = 0; const lines = [[]];
        for (const k of sorted) {
          if (x > 0 && x + k._fw > cw + 0.5) { y += lineH + gap; x = 0; lineH = 0; lines.push([]); }
          k._x = x; k._y = y; x += k._fw + gap; lineH = Math.max(lineH, k._fh); lines[lines.length - 1].push(k);
        }
        let maxW = 0;
        // ItemLineAlignment Stretch : chaque élément prend la hauteur de sa ligne
        if (list.ila === 'Stretch') {
          for (const line of lines) {
            const lh = line.reduce((m, k) => Math.max(m, k._fh), 0);
            for (const k of line) if (k._fh < lh) { const sc = k._fh / k._h || 1; k._h = lh / sc; k._fh = lh; placeKids(k); }
          }
        }
        for (const line of lines) {
          const lw = line.reduce((s, k) => s + k._fw, 0) + gap * Math.max(0, line.length - 1);
          maxW = Math.max(maxW, lw);
          const off = list.ha === 'Center' ? (cw - lw) / 2 : list.ha === 'Right' ? cw - lw : 0;
          for (const k of line) { k._x += pad[3] + off; k._y += pad[0]; }
        }
        n._listExtent = [maxW, y + lineH];
      } else {
        // UIFlexItem Fill / Grow : les éléments flexibles se partagent la place libre de l'axe principal
        const flex = sorted.filter((k) => { const f = mod(k, 'UIFlexItem'); return f && (f.mode === 'Fill' || f.mode === 'Grow'); });
        if (flex.length) {
          const used = sorted.reduce((s, k) => s + (vert ? k._fh : k._fw), 0) + gap * Math.max(0, sorted.length - 1);
          const free = (vert ? ch : cw) - used;
          if (free > 0) for (const k of flex) {
            if (vert) { k._h += free / flex.length; k._fh = k._h * scaleOf(k); } else { k._w += free / flex.length; k._fw = k._w * scaleOf(k); }
            placeKids(k);
          }
        }
        const total = sorted.reduce((s, k) => s + (vert ? k._fh : k._fw), 0) + gap * Math.max(0, sorted.length - 1);
        const cross = sorted.reduce((m, k) => Math.max(m, vert ? k._fw : k._fh), 0);
        const avail = vert ? ch : cw;
        const align = vert ? list.va : list.ha;
        let cur = align === 'Center' ? (avail - total) / 2 : (align === 'Bottom' || align === 'Right') ? avail - total : 0;
        for (const k of sorted) {
          if (vert) {
            k._y = pad[0] + cur;
            k._x = pad[3] + (list.ha === 'Center' ? (cw - k._fw) / 2 : list.ha === 'Right' ? cw - k._fw : 0);
            cur += k._fh + gap;
          } else {
            k._x = pad[3] + cur;
            k._y = pad[0] + (list.va === 'Center' ? (ch - k._fh) / 2 : list.va === 'Bottom' ? ch - k._fh : 0);
            cur += k._fw + gap;
          }
        }
        n._listExtent = vert ? [cross, total] : [total, cross];
      }
    } else if (grid) {
      const [cwid, chei] = ud(grid.cell, cw, ch);
      const [gx, gy] = ud(grid.pad, cw, ch);
      const horiz = grid.dir !== 'Vertical';
      let per = horiz ? Math.max(1, Math.floor((cw + gx + 0.01) / (cwid + gx))) : Math.max(1, Math.floor((ch + gy + 0.01) / (chei + gy)));
      if (grid.max > 0) per = Math.min(per, grid.max);
      const sorted = kids.slice().sort((a, b) => (grid.sort === 'Name' ? a.n.localeCompare(b.n) : (a.lo - b.lo) || (a._i - b._i)));
      const rows = Math.ceil(sorted.length / per);
      const usedW = horiz ? Math.min(per, sorted.length) * (cwid + gx) - gx : rows * (cwid + gx) - gx;
      const usedH = horiz ? rows * (chei + gy) - gy : Math.min(per, sorted.length) * (chei + gy) - gy;
      const ox = grid.ha === 'Center' ? (cw - usedW) / 2 : grid.ha === 'Right' ? cw - usedW : 0;
      const oy = grid.va === 'Center' ? (ch - usedH) / 2 : grid.va === 'Bottom' ? ch - usedH : 0;
      sorted.forEach((k, i) => {
        const a = i % per, b = Math.floor(i / per);
        const col = horiz ? a : b, row = horiz ? b : a;
        k._w = cwid; k._h = chei; k._fw = cwid * scaleOf(k); k._fh = chei * scaleOf(k);
        placeKids(k);
        k._x = pad[3] + ox + col * (cwid + gx); k._y = pad[0] + oy + row * (chei + gy);
      });
      n._listExtent = [Math.max(0, usedW), Math.max(0, usedH)];
    } else {
      for (const k of kids) {
        const [px, py] = ud(k.pos, cw, ch);
        k._x = pad[3] + px - k.ap[0] * k._fw;
        k._y = pad[0] + py - k.ap[1] * k._fh;
      }
    }
  }

  function gradientCss(g, baseHex, baseT) {
    const times = [...new Set([...g.col.map((c) => c[0]), ...g.tr.map((t) => t[0])])].sort((a, b) => a - b);
    const at = (seq, t) => { for (let i = 0; i < seq.length - 1; i++) if (t >= seq[i][0] && t <= seq[i + 1][0]) { const f = (t - seq[i][0]) / ((seq[i + 1][0] - seq[i][0]) || 1); return [seq[i], seq[i + 1], f]; } return [seq[seq.length - 1], seq[seq.length - 1], 0]; };
    const colAt = (t) => { const [a, b, f] = at(g.col, t); const x = parseInt(a[1].slice(1), 16), y = parseInt(b[1].slice(1), 16); const m = (s) => Math.round(((x >> s) & 255) * (1 - f) + ((y >> s) & 255) * f); return '#' + [16, 8, 0].map((s) => m(s).toString(16).padStart(2, '0')).join(''); };
    const trAt = (t) => { const [a, b, f] = at(g.tr, t); return a[1] * (1 - f) + b[1] * f; };
    const shift = g.off ? g.off[0] * Math.cos((g.rot * Math.PI) / 180) + g.off[1] * Math.sin((g.rot * Math.PI) / 180) : 0;
    const stops = times.map((t) => { const c = mul(colAt(t), baseHex); const tr = 1 - (1 - baseT) * (1 - trAt(t)); return `${rgba(c, tr)} ${((t + shift) * 100).toFixed(2)}%`; });
    return `linear-gradient(${g.rot + 90}deg, ${stops.join(', ')})`;
  }

  function render(n, parentEl, path) {
    if (!isGui(n) || n.vis === false) return;
    const el = document.createElement('div');
    el.className = 'n';
    const s = scaleOf(n);
    el.style.left = n._x + 'px'; el.style.top = n._y + 'px';
    el.style.width = n._w + 'px'; el.style.height = n._h + 'px';
    el.style.zIndex = n.z;
    const tf = [];
    if (s !== 1) { tf.push(`scale(${s})`); el.style.transformOrigin = '0 0'; }
    if (n.rot) { tf.push(`rotate(${n.rot}deg)`); if (s === 1) el.style.transformOrigin = '50% 50%'; }
    if (tf.length) el.style.transform = tf.join(' ');
    const corner = mod(n, 'UICorner');
    if (corner) el.style.borderRadius = Math.min(corner.r[0] * Math.min(n._w, n._h) + corner.r[1], Math.min(n._w, n._h) / 2) + 'px';
    const grad = (n.mods || []).find((m) => m.c === 'UIGradient' && m.on !== false);
    const isText = textual(n);
    const bgVisible = n.bgt < 1;
    if (bgVisible) {
      if (grad) el.style.background = gradientCss(grad, n.bg, n.bgt);
      else el.style.background = rgba(n.bg, n.bgt);
    }
    const strokes = (n.mods || []).filter((m) => m.c === 'UIStroke' && m.on !== false);
    const border = strokes.find((m) => m.mode === 'Border' || (!isText && m.mode !== 'Border'));
    // bord du cadre : dehors par défaut, dedans (comme un border CSS) avec BorderStrokePosition Inner
    if (border && (bgVisible || !isText || border.mode === 'Border')) {
      const inner = border.mode === 'Border' && border.pos === 'Inner';
      el.style.boxShadow = `${inner ? 'inset ' : ''}0 0 0 ${border.th}px ${rgba(border.col, border.tr)}`;
    }
    if (n.clip) el.style.overflow = 'hidden';
    if (n.c === 'ScrollingFrame') el.style.overflow = 'hidden';
    parentEl.appendChild(el);
    const myPath = path + '/' + n.n;
    if (isText) {
      const tbox = document.createElement('div'); tbox.className = 't';
      const pad = padOf(n, n._w, n._h);
      tbox.style.padding = `${pad[0]}px ${pad[1]}px ${pad[2]}px ${pad[3]}px`;
      tbox.style.alignItems = n.ya === 'Top' ? 'flex-start' : n.ya === 'Bottom' ? 'flex-end' : 'center';
      tbox.style.justifyContent = n.xa === 'Left' ? 'flex-start' : n.xa === 'Right' ? 'flex-end' : 'center';
      const span = document.createElement('span');
      const empty = n.t === '' && n.ph;
      let col = empty ? n.phc : n.tc;
      if (grad && !bgVisible) col = mul(grad.col[Math.floor(grad.col.length / 2)][1], col);
      span.style.color = rgba(col, n.tt);
      span.style.textAlign = n.xa === 'Left' ? 'left' : n.xa === 'Right' ? 'right' : 'center';
      span.innerHTML = richHtml(empty ? n.ph : n.t, n.rich);
      const availW = n._w - pad[1] - pad[3], availH = n._h - pad[0] - pad[2];
      let ts = n.ts;
      if (n.scaled) {
        const lim = mod(n, 'UITextSizeConstraint');
        let lo = lim ? lim.min : 1, hi = lim ? lim.max : 100;
        hi = Math.min(hi, 100);
        while (hi - lo > 0.5) { const mid = (lo + hi) / 2; const [mw, mh] = measure(n, mid, n.wrap ? availW : null); if (mw <= availW + 0.5 && mh <= availH + 0.5) lo = mid; else hi = mid; }
        ts = Math.floor(lo);
      }
      const f = fontCss(n, ts);
      span.style.fontFamily = f.family; span.style.fontWeight = f.weight; span.style.fontSize = f.size + 'px';
      span.style.lineHeight = (n.lh || 1) * ts + 'px';
      span.style.whiteSpace = n.wrap ? 'pre-wrap' : 'pre';
      if (n.wrap) span.style.width = availW + 'px';
      const tstroke = strokes.find((m) => m.mode === 'Contextual');
      if (tstroke) { span.style.webkitTextStroke = `${tstroke.th * 2}px ${rgba(tstroke.col, tstroke.tr)}`; span.style.paintOrder = 'stroke fill'; }
      else if (n.tst < 1) { const c = rgba(n.tsc, n.tst); span.style.textShadow = `1px 0 ${c}, -1px 0 ${c}, 0 1px ${c}, 0 -1px ${c}, 1px 1px ${c}, -1px -1px ${c}, 1px -1px ${c}, -1px 1px ${c}`; }
      if (n.trunc === 'AtEnd') { span.style.overflow = 'hidden'; span.style.textOverflow = 'ellipsis'; }
      tbox.appendChild(span); el.appendChild(tbox);
      const [mw, mh] = measure(n, ts, n.wrap ? availW : null);
      const text = (n.t || '').replace(/<[^>]+>/g, '');
      if (text.trim() && n.trunc !== 'AtEnd' && (mw > availW + 1.5 || mh > availH + 2)) {
        el.classList.add('over');
        report.push({ kind: 'texte', path: myPath, text, need: [Math.round(mw), Math.round(mh)], box: [Math.round(availW), Math.round(availH)] });
      }
    }
    if (n.c === 'ImageLabel' || n.c === 'ImageButton') {
      const src = assets[n.img];
      if (src) {
        const img = document.createElement('img'); img.src = src;
        img.style.cssText = `position:absolute;inset:0;width:100%;height:100%;object-fit:${n.st === 'Fit' ? 'contain' : n.st === 'Crop' ? 'cover' : 'fill'};opacity:${1 - n.imgt}`;
        el.appendChild(img);
      } else if (n.img) {
        const ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = 'image'; ph.style.opacity = 1 - n.imgt; el.appendChild(ph);
      }
    }
    if (n.c === 'ViewportFrame') { const ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = '3D'; el.appendChild(ph); }
    for (const k of n.kids || []) render(k, el, myPath);
  }

  const W = data.screen.w, H = data.screen.h, inset = data.screen.inset || 0;
  const guis = data.roots.flatMap((r) => (r.c === 'Folder' || r.c === 'PlayerGui' ? r.kids : [r])).filter((g) => g.on !== false);
  guis.sort((a, b) => (a.order || 0) - (b.order || 0));
  for (const g of guis) {
    const top = g.ignoreInset ? 0 : inset;
    const root = { ...g, sz: [0, W, 0, H - top], pos: [0, 0, 0, top], ap: [0, 0], vis: true, mods: g.mods, kids: g.kids };
    // UIScale d'un ScreenGui : chaque enfant direct est agrandi autour de son point d'ancrage
    const gs = mod(g, 'UIScale');
    root.mods = (g.mods || []).filter((m) => m.c !== 'UIScale');
    (root.kids || []).forEach((k, i) => { k._i = i; });
    const walk = (n) => (n.kids || []).forEach((k, i) => { k._i = i; walk(k); });
    walk(root);
    if (gs) for (const k of root.kids || []) if (isGui(k)) k.mods = [...(k.mods || []).filter((m) => m.c !== 'UIScale'), { c: 'UIScale', s: gs.s * scaleOf(k) }];
    root._w = W; root._h = H - top;
    placeKids(root);
    const holder = document.createElement('div');
    holder.className = 'n'; holder.style.left = '0px'; holder.style.top = top + 'px'; holder.style.width = W + 'px'; holder.style.height = H - top + 'px';
    holder.style.zIndex = 1;
    document.body.appendChild(holder);
    for (const k of root.kids || []) {
      render(k, holder, g.n);
      if (isGui(k) && k.vis !== false) {
        const x0 = k._x, y0 = k._y + top, x1 = x0 + k._fw, y1 = y0 + k._fh;
        if (x0 < -1 || y0 < -1 || x1 > W + 1 || y1 > H + 1) report.push({ kind: 'hors écran', path: g.n + '/' + k.n, rect: [Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)] });
      }
    }
  }
  return report;
}

const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: data.screen.w, height: data.screen.h }, deviceScaleFactor: +(opt('--dpr') || 1) });
const htmlFile = outFile.replace(/\.png$/, '.html');
writeFileSync(htmlFile, page);
await pg.goto('file://' + resolve(htmlFile), { waitUntil: 'load' });
await pg.evaluate(() => document.fonts.ready);
await pg.evaluate(async () => { for (const f of ['16px "Fredoka One"', '900 16px "Londrina Solid"', '400 16px "Londrina Solid"']) await document.fonts.load(f); });
const report = await pg.evaluate(`(${layoutAll.toString()})(${JSON.stringify(data)}, ${JSON.stringify(assets)})`);
await pg.screenshot({ path: outFile });
await browser.close();
writeFileSync(outFile.replace(/\.png$/, '.report.json'), JSON.stringify(report, null, 1));
for (const r of report) console.log(r.kind === 'texte' ? `  déborde : ${r.path} « ${r.text.slice(0, 40)} » besoin ${r.need} / cadre ${r.box}` : `  hors écran : ${r.path} ${r.rect}`);
console.log(`${outFile} : ${report.length} problème(s)`);
