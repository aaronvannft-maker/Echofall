// Révélation d'un objet à l'ouverture d'une caisse : plus il est rare, plus la mise en scène va loin.
// Palier = rareté (COS_RAR.n) : 0 commun, 1 rare, 2 épique, 3 légendaire, 4 mythique, 5 couteau ★, 6 finition ultra.
// Deux temps :
//  - tension() pendant que la bande ralentit (paliers 3+) : l'écran s'assombrit dans la couleur de la rareté,
//    le cœur bat de plus en plus vite ; la couleur trahit déjà ce qui arrive ;
//  - reveal() quand elle s'arrête : flash, ondes de choc, rayons, particules, secousse, titre qui claque,
//    puis l'objet en grand et « 1 chance sur X caisses ». Couteau et ultra : la carte se fissure de lumière,
//    noir total, vortex de particules aspiré puis expulsé, objet qui tourne en 3D (et arc-en-ciel pour l'ultra).
// Un clic passe directement à la fin. « Moins d'animations » : version courte, sans flash ni secousse.

// réglages de chaque palier (durées en ms)
const TIER = [
  { dur: 0 },
  { dur: 1300, flash: 0.35, rings: 1, sparks: 40, title: 'RARE' },
  { dur: 1900, flash: 0.55, rings: 2, sparks: 90, shake: 6, rays: 1, title: 'ÉPIQUE !' },
  { dur: 3000, flash: 0.85, rings: 3, sparks: 150, confetti: 60, shake: 10, rays: 2, title: 'LÉGENDAIRE !', big: true, count: true },
  { dur: 3800, flash: 1, rings: 4, sparks: 230, confetti: 120, shake: 14, rays: 2, title: 'MYTHIQUE !!', big: true, count: true, black: 550, glitch: true },
  { dur: 6200, flash: 1, rings: 5, sparks: 300, confetti: 160, shake: 16, rays: 3, title: '★ OBJET EXCEPTIONNEL ★', big: true, count: true, black: 650, cracks: 1500, vortex: 1300, spin: true },
  { dur: 7200, flash: 1, rings: 7, sparks: 380, confetti: 220, shake: 20, rays: 3, title: '★ ULTRA ★', big: true, count: true, black: 700, cracks: 1700, vortex: 1500, spin: true, glitch: true, rainbow: true },
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
// « 1 chance sur X caisses » (X arrondi, au moins 1)
export const oddsText = (p) => `1 chance sur ${fmt(Math.max(1, Math.round(1 / p)))} caisse${Math.round(1 / p) > 1 ? 's' : ''}`;

// Tension pendant les dernières secondes de la bande (paliers 3 et plus)
export function tension(ov, tier, color, ms, audio, reduce) {
  if (tier < 3) return;
  ov.style.setProperty('--tc', color);
  ov.classList.add('co-tense', 'co-t' + Math.min(tier, 5));
  if (reduce) return;
  // battements de plus en plus rapprochés
  let t = 0, gap = tier >= 5 ? 520 : 700;
  while (t < ms) { setTimeout(() => ov.classList.contains('on') && audio.play('heartbeat'), t); t += gap; gap = Math.max(260, gap * (tier >= 5 ? 0.8 : 0.88)); }
  if (tier >= 4) setTimeout(() => ov.classList.contains('on') && audio.play('riser', undefined, 1, ms / 1000 * 0.6), ms * 0.4);
}

// Révélation. o = { tier, color, label, name, icon, odds: { cat, item }, card (élément gagnant de la bande) }
export async function reveal(ov, o, audio, reduce) {
  const T = TIER[Math.min(o.tier, 6)];
  ov.classList.remove('co-tense');
  if (!T.dur) return;
  const L = document.createElement('div');
  L.className = `rv rv-t${o.tier}${T.rainbow ? ' rainbow' : ''}${reduce ? ' reduce' : ''}`;
  L.style.setProperty('--rc', o.color);
  const catLine = o.odds ? oddsText(o.odds.cat) : '';
  const itemLine = o.odds && o.odds.item < o.odds.cat * 0.99 ? `Cet objet précis : ${oddsText(o.odds.item).replace('1 chance sur', '1 sur')}` : '';
  L.innerHTML = `<canvas class="rv-fx"></canvas><i class="rv-black"></i><i class="rv-rays r1"></i><i class="rv-rays r2"></i><i class="rv-flash"></i>
    <div class="rv-stage"><b class="rv-title" data-t="${o.title || T.title}">${T.title}</b>
      <div class="rv-item"><i class="rv-halo"></i>${o.icon ? `<img alt="" src="${o.icon}">` : ''}</div>
      <div class="rv-name"><small>${o.label}</small><span>${o.name}</span></div>
      <div class="rv-odds"><b>${catLine}</b>${itemLine ? `<small>${itemLine}</small>` : ''}</div></div>`;
  ov.appendChild(L);
  const fx = new Particles(L.querySelector('.rv-fx'), o.color, o.tier);
  let skip = false; const onSkip = () => { skip = true; }; L.addEventListener('click', onSkip);
  const step = (ms) => (skip || reduce ? Promise.resolve() : wait(ms));
  const shake = (px, ms) => { if (reduce || !px) return; ov.style.setProperty('--sh', px + 'px'); ov.classList.remove('rv-shake'); void ov.offsetWidth; ov.classList.add('rv-shake'); setTimeout(() => ov.classList.remove('rv-shake'), ms); };

  // 1. couteau / ultra : la carte gagnante se fissure de lumière et tremble
  if (T.cracks && o.card) {
    o.card.classList.add('cracking'); audio.play('riser', undefined, 1, T.cracks / 1000);
    await step(T.cracks);
  }
  // la bande s'efface : l'objet prend tout l'écran
  ov.classList.add('revealing');
  // 2. noir total (mythique et plus) : seule la lueur de l'objet perce
  if (T.black) { L.classList.add('dark'); audio.play('heartbeat'); await step(T.black); }
  // 3. vortex : les particules sont aspirées vers le centre…
  if (T.vortex && !reduce) { fx.vortex(T.sparks); L.classList.add('suck'); await step(T.vortex); }
  // 4. explosion
  L.classList.add('boom'); if (o.card) o.card.classList.remove('cracking');
  audio.play(o.tier >= 3 ? 'reveal' : o.tier >= 2 ? 'fusion' : 'pickup');
  if (o.tier >= 3) setTimeout(() => audio.play('sparkle'), 350);
  if (!reduce) {
    L.style.setProperty('--fl', T.flash);
    fx.burst(T.sparks, T.confetti || 0, T.vortex ? 1.6 : 1);
    for (let i = 0; i < T.rings; i++) setTimeout(() => fx.ring(i), i * 140);
    shake(T.shake, 420 + T.shake * 25);
  }
  if (T.count && o.odds) countUp(L.querySelector('.rv-odds b'), Math.round(1 / o.odds.cat), reduce || skip);
  // l'objet reste à l'écran : on attend la fin (ou un clic)
  const end = performance.now() + (reduce ? 500 : T.dur);
  while (!skip && performance.now() < end) await wait(50);
  L.removeEventListener('click', onSkip);
  L.classList.add('done');
  ov.classList.remove('revealing');
  fx.stopAfter(1200);
  return L;
}

// le nombre X de « 1 chance sur X » défile de 1 à sa valeur
function countUp(el, X, now) {
  if (now || X < 4) return;
  const t0 = performance.now(), D = 1000;
  const tick = () => {
    const k = Math.min(1, (performance.now() - t0) / D), v = Math.max(1, Math.round(X * (1 - Math.pow(1 - k, 3))));
    el.textContent = `1 chance sur ${fmt(v)} caisses`;
    if (k < 1) requestAnimationFrame(tick);
  };
  tick();
}

// Particules 2D (étincelles additives, confettis, anneaux, vortex) sur un canvas plein écran
class Particles {
  constructor(cv, color, tier) {
    this.cv = cv; this.c = cv.getContext('2d'); this.color = color; this.tier = tier; this.p = []; this.rings = []; this.alive = true;
    this.pal = tier >= 6 ? ['#ff3df0', '#3ad0ff', '#ffe14d', '#7dffb0', '#ffffff'] : tier >= 5 ? ['#ffd27a', '#fff3c4', '#ffb200', '#ffffff'] : [color, '#ffffff', color];
    const fit = () => { const r = devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; this.c.setTransform(r, 0, 0, r, 0, 0); };
    fit(); this.fit = fit; addEventListener('resize', fit);
    this.last = performance.now();
    const loop = (now) => { if (!this.alive) return; this.step(Math.min(0.05, (now - this.last) / 1000)); this.last = now; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  get cx() { return innerWidth / 2; }
  get cy() { return innerHeight * 0.42; }
  col() { return this.pal[(Math.random() * this.pal.length) | 0]; }
  burst(n, conf, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (200 + Math.random() * 900) * power;
      this.p.push({ x: this.cx, y: this.cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, life: 0.6 + Math.random() * 1.1, t: 0, r: 1.5 + Math.random() * 3, col: this.col(), k: 'spark' });
    }
    for (let i = 0; i < conf; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, s = 400 + Math.random() * 700;
      this.p.push({ x: this.cx, y: this.cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 2.2 + Math.random() * 1.6, t: 0, r: 4 + Math.random() * 5, col: this.col(), k: 'conf', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14 });
    }
  }
  ring(i) { this.rings.push({ t: 0, life: 0.9 + i * 0.12, w: 10 - Math.min(6, i) }); }
  // aspiration : des particules arrivent de tout l'écran en spirale vers le centre
  vortex(n) {
    const R = Math.hypot(innerWidth, innerHeight) * 0.55;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = R * (0.5 + Math.random() * 0.5);
      this.p.push({ a, rr: r, life: 1.1 + Math.random() * 0.5, t: 0, r: 1.5 + Math.random() * 2.5, col: this.col(), k: 'vortex', w: 2 + Math.random() * 2 });
    }
  }
  stopAfter(ms) { setTimeout(() => { this.alive = false; removeEventListener('resize', this.fit); }, ms + 2500); }
  step(dt) {
    const c = this.c, W = innerWidth, H = innerHeight;
    c.clearRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    for (const g of this.rings) {
      g.t += dt; const k = g.t / g.life; if (k >= 1) continue;
      c.strokeStyle = this.color; c.globalAlpha = (1 - k) * 0.9; c.lineWidth = g.w * (1 - k) + 1;
      c.beginPath(); c.arc(this.cx, this.cy, 30 + k * Math.max(W, H) * 0.6, 0, Math.PI * 2); c.stroke();
    }
    this.rings = this.rings.filter((g) => g.t < g.life);
    for (const q of this.p) {
      q.t += dt; const k = q.t / q.life; if (k >= 1) continue;
      if (q.k === 'vortex') {
        const rr = q.rr * Math.pow(1 - k, 1.6); q.a += dt * q.w * (1 + 3 * k);
        q.x = this.cx + Math.cos(q.a) * rr; q.y = this.cy + Math.sin(q.a) * rr;
        c.globalAlpha = Math.min(1, k * 3); c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r * (1 + k), 0, Math.PI * 2); c.fill();
        continue;
      }
      const drag = q.k === 'conf' ? 1.6 : 2.6;
      q.vx -= q.vx * drag * dt; q.vy -= q.vy * drag * dt; q.vy += (q.k === 'conf' ? 420 : 160) * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.k === 'conf') {
        c.globalCompositeOperation = 'source-over'; q.rot += q.vr * dt;
        c.save(); c.translate(q.x, q.y); c.rotate(q.rot); c.scale(1, Math.abs(Math.cos(q.rot * 1.7)) + 0.2);
        c.globalAlpha = Math.min(1, (1 - k) * 2); c.fillStyle = q.col; c.fillRect(-q.r, -q.r * 0.5, q.r * 2, q.r); c.restore();
        c.globalCompositeOperation = 'lighter';
      } else {
        c.globalAlpha = 1 - k; c.strokeStyle = q.col; c.lineWidth = q.r;
        c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); c.stroke();
      }
    }
    this.p = this.p.filter((q) => q.t < q.life);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
}
