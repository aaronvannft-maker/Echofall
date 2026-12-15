// Icône du jeu : le logo ECHOFALL (police du jeu) + la version, ex. « V1.6 »
import { VERSION } from './config.js';

export function drawIcon(S = 128, version = VERSION, maskable = false) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), k = S / 128;
  const g = x.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, '#24124f'); g.addColorStop(0.65, '#5b2f9a'); g.addColorStop(1, '#ff8fb0');
  x.fillStyle = g;
  const r = maskable ? 0 : 28 * k;
  x.beginPath(); x.moveTo(r, 0); x.arcTo(S, 0, S, S, r); x.arcTo(S, S, 0, S, r); x.arcTo(0, S, 0, 0, r); x.arcTo(0, 0, S, 0, r); x.closePath(); x.fill();
  // halo derrière le texte
  const h = x.createRadialGradient(S / 2, S * 0.42, 4 * k, S / 2, S * 0.42, 70 * k);
  h.addColorStop(0, 'rgba(159,246,255,.35)'); h.addColorStop(1, 'rgba(159,246,255,0)');
  x.fillStyle = h; x.fillRect(0, 0, S, S);
  const sc = maskable ? 0.78 : 1;
  x.save(); x.translate(S / 2, S / 2); x.scale(sc, sc); x.translate(-S / 2, -S / 2);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  const word = (t, y, size, fill) => {
    x.font = `400 ${size * k}px "Lilita One", "Arial Black", sans-serif`;
    x.lineWidth = 9 * k; x.strokeStyle = '#140829'; x.strokeText(t, S / 2, y * k + 4 * k);
    x.strokeText(t, S / 2, y * k); x.fillStyle = fill; x.fillText(t, S / 2, y * k);
  };
  word('ECHO', 50, 44, '#ffffff');
  word('FALL', 90, 44, '#ffcf3d');
  // pastille de version
  const label = 'V' + version;
  x.font = `400 ${21 * k}px "Lilita One", "Arial Black", sans-serif`;
  const w = x.measureText(label).width + 16 * k, bh = 24 * k, bx = S / 2 - w / 2, by = 99 * k;
  x.fillStyle = '#140829'; x.beginPath(); x.roundRect(bx - 2 * k, by - 2 * k + 3 * k, w + 4 * k, bh + 4 * k, 12 * k); x.fill();
  x.fillStyle = '#5ef2ff'; x.beginPath(); x.roundRect(bx, by, w, bh, 11 * k); x.fill();
  x.fillStyle = '#140829'; x.fillText(label, S / 2, by + 19 * k);
  x.restore();
  return c;
}

export async function applyFavicon() {
  try { await document.fonts.load('44px "Lilita One"'); } catch (e) { /* police système */ }
  const url = drawIcon(128).toDataURL('image/png');
  let l = document.querySelector('link[rel="icon"]');
  if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l); }
  l.type = 'image/png'; l.href = url;
}
