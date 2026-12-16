// Finitions des armes et couteaux : motifs procéduraux calculés sur la carte graphique (aucune texture à charger).
// Le motif est projeté dans le repère de l'objet (il ne « glisse » pas quand l'arme bouge), garde le relief
// de la texture d'origine, ajoute un reflet métallique, des parties lumineuses animées et des particules.
import * as THREE from 'three';
import { finishOf } from './cosmetics.js';

const PAT = { anodise: 0, camo: 1, digital: 2, carbone: 3, tigre: 4, marbre: 5, sakura: 6, degrade: 7, damas: 8, neon: 9, holo: 10, lave: 11, or: 12, doppler: 13, galaxie: 14, foudre: 15, cristal: 16,
  surcharge: 17, phenix: 18, corruption: 19, abysse: 20, aurore: 21, runes: 22, plasma: 23, hyper: 24 };
export const TIME = { value: 0 };
const tick = () => { TIME.value = (performance.now() / 1000) % 3600; };

const VERT_HEAD = 'uniform mat4 uM;\nvarying vec3 vFP;\nvarying vec3 vFN;\n#ifdef BLADE\nattribute vec3 aBl;\nvarying vec3 vBl;\n#endif\n';
const VERT_BODY = '#include <begin_vertex>\nvFP = (uM * vec4(position, 1.0)).xyz;\nvFN = normalize(mat3(uM) * objectNormal);\n#ifdef BLADE\nvBl = aBl;\n#endif';

const FRAG_HEAD = /* glsl */`
uniform float uTime, uMetal, uGlow, uK;
uniform vec3 uC0, uC1, uC2, uC3, uBmin, uBmax;
varying vec3 vFP; varying vec3 vFN;
#ifdef BLADE
varying vec3 vBl;
#endif
// repère de la lame : x = de la base à la pointe, y = du dos au tranchant, z = facette (0 dos, 1 plat, 2 émouture,
// 3 fil, 4 gouttière ; -1 hors lame). Les motifs « motion design » s'en servent pour couler le long de la lame.
vec3 BL;
float fh(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 fh3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float fn(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fh(i), fh(i + vec3(1, 0, 0)), f.x), mix(fh(i + vec3(0, 1, 0)), fh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(fh(i + vec3(0, 0, 1)), fh(i + vec3(1, 0, 1)), f.x), mix(fh(i + vec3(0, 1, 1)), fh(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * fn(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s / 0.9375; }
// voronoï : x = distance au germe, y = distance au bord de la cellule, z = identifiant
vec3 vor(vec3 p) {
  vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z)), r = g + fh3(i + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = fh(i + g + 7.1); } else if (d < d2) d2 = d;
  }
  return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), id);
}
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
vec3 triW(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
float carb(vec2 uv) { vec2 c = floor(uv), f = fract(uv); float ch = mod(c.x + c.y, 2.0); return ch > 0.5 ? 0.2 + 0.8 * sin(f.x * 3.14159) : 0.15 + 0.65 * sin(f.y * 3.14159); }
float grid(vec2 uv) { vec2 f = abs(fract(uv) - 0.5); return 1.0 - smoothstep(0.02, 0.08, 0.5 - max(f.x, f.y)); }
vec4 flower(vec2 uv) {
  vec2 id = floor(uv), f = fract(uv) - 0.5; vec3 h = fh3(vec3(id, 3.0));
  if (h.x < 0.42) return vec4(0.0);
  f -= (h.yz - 0.5) * 0.3; float r = length(f), a = atan(f.y, f.x) + h.y * 6.0;
  float R = 0.27 * (0.55 + 0.45 * abs(cos(2.5 * a))) * (0.7 + 0.3 * h.z);
  return vec4(1.0 - smoothstep(R - 0.03, R, r), 1.0 - smoothstep(0.035, 0.06, r), 1.0 - r / max(R, 0.01), 0.0);
}
float engr(vec2 uv) {
  vec2 id = floor(uv), g = fract(uv) - 0.5; float fl = mod(id.x + id.y, 2.0) > 0.5 ? 1.0 : -1.0;
  float r = length(g), a = atan(g.y, g.x) * fl;
  float s = abs(fract(r * 4.0 + a / 6.2832) - 0.5);
  float sp = (1.0 - smoothstep(0.05, 0.1, s)) * (1.0 - smoothstep(0.36, 0.46, r));
  float fr = 1.0 - smoothstep(0.0, 0.035, 0.5 - max(abs(g.x), abs(g.y)));
  return max(sp, fr);
}
vec3 finishColor(vec3 p, vec3 n, vec3 pn, float lum, float ndv, inout vec3 nrm, inout vec3 glow, inout float met) {
  float det = clamp(0.55 + lum * 0.8, 0.55, 1.25);
  vec3 c = uC0;
#if PAT == 0
  c = mix(uC1, uC0, smoothstep(0.2, 0.75, lum));
  c *= 0.93 + 0.14 * fn(vec3(p.x * 300.0, p.y * 300.0, p.z * 4.0));
#elif PAT == 1
  float a = fbm(p * 6.0), b = fbm(p * 6.0 + 17.0), e = 0.025;
  c = mix(uC0, uC1, smoothstep(0.5 - e, 0.5 + e, a)); c = mix(c, uC2, smoothstep(0.58 - e, 0.58 + e, b)); c = mix(c, uC3, smoothstep(0.38 + e, 0.38 - e, a));
  c *= det;
#elif PAT == 2
  vec3 q = floor(p * 46.0) / 46.0; float a = fbm(q * 5.0), b = fbm(q * 9.0 + 11.0);
  c = uC0; if (a > 0.52) c = uC1; if (b > 0.6) c = uC2; if (a < 0.36) c = uC3;
  c *= det;
#elif PAT == 3
  vec3 w = triW(n);
  float wv = carb(p.yz * 70.0) * w.x + carb(p.xz * 70.0) * w.y + carb(p.xy * 70.0) * w.z;
  c = mix(uC0, uC1, wv) * det;
  float s = abs(fract(p.z * 3.0 + 0.25) - 0.5), line = 1.0 - smoothstep(0.006, 0.014, s);
  c = mix(c, uC2, line); glow += uC2 * line * 0.8;
#elif PAT == 4
  float s = sin(p.z * 34.0 + p.y * 14.0 + fbm(p * 4.0) * 7.0) + (fbm(p * 9.0) - 0.5) * 0.7;
  c = mix(mix(uC0, uC2, fbm(p * 3.0) * 0.6), uC1, smoothstep(0.45, 0.62, s)) * det;
#elif PAT == 5
  float v = abs(sin(p.x * 7.0 + p.z * 13.0 + p.y * 5.0 + fbm(p * 5.0) * 10.0));
  float v2 = abs(sin(p.z * 9.0 - p.y * 17.0 + fbm(p * 8.0 + 5.0) * 12.0));
  float vein = (1.0 - smoothstep(0.0, 0.16, v)) * (0.55 + 0.45 * fbm(p * 20.0)), gold = 1.0 - smoothstep(0.0, 0.035, v2);
  c = mix(uC0 * (0.92 + 0.08 * fbm(p * 30.0)), uC1 * 0.75, vein) * (0.85 + lum * 0.3);
  c = mix(c, uC2, gold); met = mix(met, 1.0, gold); glow += uC2 * gold * 0.15;
#elif PAT == 6
  c = mix(uC0, mix(uC0, uC3, 0.3), pn.z) * det;
  vec3 w = triW(n);
  vec4 fl = flower(p.yz * 16.0) * w.x + flower(p.xz * 16.0) * w.y + flower(p.xy * 16.0) * w.z;
  float br = abs(sin(p.z * 7.0 + fbm(p * 3.0) * 6.0 + p.y * 5.0));
  c = mix(c, uC3, (1.0 - smoothstep(0.0, 0.05, br)) * (1.0 - fl.x) * 0.85);
  c = mix(c, uC1 * (0.75 + 0.45 * fl.z), fl.x); c = mix(c, uC2, fl.y);
#elif PAT == 7
  float t = clamp(pn.z * 0.8 + pn.y * 0.45 - 0.1 + (fn(p * 20.0) - 0.5) * 0.08, 0.0, 1.0);
  c = t < 0.5 ? mix(uC0, uC1, t * 2.0) : mix(uC1, uC2, t * 2.0 - 1.0);
  c *= 0.75 + lum * 0.45;
#elif PAT == 8
  float d = fbm(p * vec3(10.0, 10.0, 4.0));
  float w = sin(p.y * 90.0 + p.x * 30.0 + d * 16.0 + sin(p.z * 25.0) * 2.0);
  c = mix(uC1, uC0, smoothstep(-0.35, 0.35, w)); c = mix(c, uC2, smoothstep(0.6, 0.95, w) * 0.4);
  c *= 0.8 + lum * 0.35;
#elif PAT == 9
  vec3 w = triW(n);
  float g = grid(p.yz * 28.0) * w.x + grid(p.xz * 28.0) * w.y + grid(p.xy * 28.0) * w.z;
  float sweep = pow(0.5 + 0.5 * sin(p.z * 9.0 - uTime * 3.5), 6.0);
  vec3 lc = mix(uC1, uC2, 0.5 + 0.5 * sin(p.z * 5.0 + p.y * 7.0 + uTime * 0.8));
  c = mix(uC0 * (0.7 + lum * 0.5), lc, g * 0.85);
  glow += lc * g * (0.45 + 1.4 * sweep) * uGlow;
#elif PAT == 10
  float h = fract((1.0 - ndv) * 1.4 + pn.z * 1.6 + pn.y * 0.8 + uTime * 0.12 + fbm(p * 6.0) * 0.4);
  vec3 rb = hue(h);
  c = mix(uC0 * 0.6, rb, 0.75) * (0.7 + lum * 0.4) * (0.88 + 0.12 * (0.5 + 0.5 * sin(p.y * 260.0 + uTime * 6.0)));
  vec3 cell = floor(p * 140.0); float hs = fh(cell);
  float sp = step(0.992, hs) * pow(0.5 + 0.5 * sin(uTime * 5.0 + hs * 60.0), 8.0);
  glow += rb * (0.25 + 0.5 * pow(1.0 - ndv, 2.0)) * uGlow + vec3(sp) * 2.0;
#elif PAT == 11
  vec3 q = p * 9.0 + vec3(0.0, -uTime * 0.12, 0.0);
  vec3 v = vor(q);
  float crack = 1.0 - smoothstep(0.0, 0.14 + 0.06 * fn(q * 0.6), v.y);
  float flow = fbm(p * 5.0 + vec3(0.0, -uTime * 0.35, uTime * 0.1));
  float heat = clamp(crack * (0.65 + 0.6 * flow) + smoothstep(0.62, 0.9, flow) * 0.35, 0.0, 1.0);
  c = uC0 * (0.55 + 0.8 * fbm(p * 18.0)) * (0.8 + lum * 0.4);
  c = mix(c, uC1 * 0.5, heat * 0.6);
  glow += mix(uC1, uC2, heat * heat) * heat * (0.9 + 0.3 * sin(uTime * 3.0 + v.z * 20.0)) * uGlow;
#elif PAT == 12
  vec3 w = triW(n);
  float e = engr(p.yz * 22.0) * w.x + engr(p.xz * 22.0) * w.y + engr(p.xy * 22.0) * w.z;
  c = mix(uC1, uC0, smoothstep(0.15, 0.7, lum)); c = mix(c, uC2, smoothstep(0.75, 1.0, lum) * 0.5);
  c *= 1.0 - e * 0.55;
#elif PAT == 13
  vec3 q = p * 4.5; q += vec3(fbm(q + uTime * 0.04), fbm(q + 3.1), fbm(q + 7.7)) * 1.6;
  float f = fbm(q * 1.4), g = fbm(q * 2.2 + 9.0);
  c = mix(uC3, uC0, smoothstep(0.3, 0.62, f)); c = mix(c, uC1, smoothstep(0.5, 0.78, g) * 0.85);
  c = mix(c, uC2, smoothstep(0.72, 0.86, fn(q * 6.0)) * 0.7);
  c *= 0.8 + lum * 0.35;
#elif PAT == 14
  vec3 q = p * 3.5 + vec3(uTime * 0.03, 0.0, uTime * 0.05);
  float neb = smoothstep(0.42, 0.85, fbm(q)), neb2 = smoothstep(0.5, 0.9, fbm(q * 2.3 - 4.0));
  c = uC0 + uC1 * neb * 0.8 + uC2 * neb2 * 0.6;
  vec3 sc = floor(p * 150.0); float hs = fh(sc);
  float star = step(0.972, hs) * max(0.0, 0.45 + 0.55 * sin(uTime * (2.0 + hs * 4.0) + hs * 90.0)) * (1.0 - smoothstep(0.15, 0.4, length(fract(p * 150.0) - 0.5)));
  glow += (uC1 * neb * 0.35 + uC2 * neb2 * 0.3) * uGlow + uC3 * star * 2.2;
#elif PAT == 15
  float fl = 0.55 + 0.45 * step(0.35, fh(vec3(floor(uTime * 14.0), 1.0, 2.0)));
  vec3 q = p * 5.0 + vec3(0.0, 0.0, uTime * 0.9);
  float r1 = 1.0 - clamp(abs(fbm(q) - 0.5) * 7.0, 0.0, 1.0), r2 = 1.0 - clamp(abs(fbm(q * 1.7 + 5.0) - 0.5) * 9.0, 0.0, 1.0);
  float bolt = pow(r1, 6.0) + pow(r2, 8.0) * 0.6, bc = clamp(bolt, 0.0, 1.0);
  c = uC0 * (0.6 + 0.8 * fbm(p * 12.0)) * (0.8 + lum * 0.4);
  c = mix(c, uC1, bc * 0.6);
  glow += mix(uC2, uC1, bc) * bolt * 1.8 * fl * uGlow + uC2 * 0.035 * uGlow * (0.6 + 0.4 * fn(q * 2.0));
#elif PAT == 16
  vec3 v = vor(p * 14.0);
  vec3 tint = v.z < 0.33 ? uC0 : v.z < 0.66 ? uC1 : uC3;
  float ir = fract(v.z * 3.7 + (1.0 - ndv) * 0.9 + uTime * 0.05);
  c = mix(tint, hue(ir), 0.35) * (0.75 + 0.5 * fh(vec3(v.z * 97.0)));
  float edge = 1.0 - smoothstep(0.0, 0.07, v.y);
  c = mix(c * 1.15, uC2, edge * 0.5);
  nrm = normalize(nrm + (fh3(vec3(v.z * 31.0, 2.0, 5.0)) - 0.5) * 0.7);
  glow += (uC2 * edge * 0.9 + tint * 0.12 + hue(ir) * pow(1.0 - ndv, 3.0) * 0.4) * uGlow;
#elif PAT == 17
  // Surcharge : circuits gravés, impulsions d'énergie qui filent vers la pointe
  vec2 q = vec2(BL.x * 9.0, BL.y * 3.5), id = floor(q), f = fract(q);
  float h = fh(vec3(id, 5.0));
  float hl = 1.0 - smoothstep(0.06, 0.1, abs(f.y - 0.5)), vl = 1.0 - smoothstep(0.06, 0.1, abs(f.x - 0.5));
  float tr = h < 0.45 ? hl : h < 0.7 ? max(hl * step(0.5, f.x), vl * step(f.y, 0.5)) : h < 0.85 ? vl : 0.0;
  float node = (1.0 - smoothstep(0.1, 0.16, length(f - 0.5))) * step(0.55, fh(vec3(id, 9.0)));
  float pulse = pow(fract(BL.x * 2.5 - uTime * 0.9 + h * 0.25), 14.0) + pow(fract(BL.x * 1.3 - uTime * 0.55 + 0.5), 20.0);
  vec3 ec = mix(uC1, uC2, 0.5 + 0.5 * sin(uTime * 1.7 + id.x * 0.7));
  c = uC0 * (0.7 + lum * 0.4) * (0.85 + 0.15 * fn(p * 200.0));
  c = mix(c, ec * 0.35, tr * 0.8);
  glow += ec * (tr * (0.2 + 2.4 * pulse) + node * (0.7 + 0.6 * sin(uTime * 4.0 + h * 30.0))) * uGlow;
  glow += uC1 * step(2.5, BL.z) * step(BL.z, 3.5) * (0.6 + 1.4 * pulse) * uGlow;
#elif PAT == 18
  // Phénix : flammes qui remontent la lame, plumes gravées près du dos
  vec3 q = vec3(BL.x * 5.0 - uTime * 1.6, BL.y * 2.5, uTime * 0.4);
  float fl = fbm(q + vec3(fbm(q * 1.7 + uTime * 0.3) * 1.2, 0.0, 0.0));
  float h = clamp(fl * 1.4 - 0.3 + BL.y * 0.55 - (1.0 - BL.x) * 0.1, 0.0, 1.0);
  vec3 fire = h < 0.33 ? mix(vec3(0.06, 0.0, 0.0), uC1, h * 3.0) : h < 0.66 ? mix(uC1, uC2, h * 3.0 - 1.0) : mix(uC2, uC3, h * 3.0 - 2.0);
  c = mix(uC0 * (0.6 + lum * 0.5), fire * 0.6, smoothstep(0.25, 0.6, h));
  float fe = abs(sin(BL.x * 24.0 - abs(BL.y - 0.3) * 9.0));
  c = mix(c, uC2 * 0.5, (1.0 - smoothstep(0.0, 0.1, fe)) * (1.0 - smoothstep(0.2, 0.55, BL.y)) * 0.7);
  glow += fire * smoothstep(0.3, 1.0, h) * 1.7 * uGlow;
#elif PAT == 19
  // Corruption : blocs qui glitchent, décalages RVB, balayage et flashs
  float tq = floor(uTime * 9.0), band = floor(BL.x * 26.0);
  float sh = (fh(vec3(band, tq, 1.0)) - 0.5) * step(0.72, fh(vec3(band, tq, 2.0))) * 0.35;
  vec2 q = vec2(BL.x + sh * 0.2, BL.y + sh);
  vec2 bid = floor(q * vec2(14.0, 5.0)); float bh = fh(vec3(bid, floor(uTime * 3.0)));
  c = uC0 * (0.8 + lum * 0.4) * (0.92 + 0.08 * step(0.5, fract(q.x * 60.0 + q.y * 3.0)));
  float blk = step(0.8, bh); vec3 gc = bh > 0.93 ? uC1 : bh > 0.86 ? uC2 : uC3;
  c = mix(c, gc * 0.5, blk);
  float scan = pow(0.5 + 0.5 * sin(BL.y * 80.0 + uTime * 12.0), 8.0) * 0.25;
  float flash = step(0.96, fh(vec3(tq, 3.0, 4.0)));
  float rgb = 1.0 - smoothstep(0.0, 0.02, abs(fract(BL.x * 3.0 - uTime * 0.7) - 0.5));
  glow += (gc * blk * (0.6 + 0.7 * step(0.5, fract(uTime * 7.0 + bh * 5.0))) + uC1 * scan + vec3(1.0) * flash * 0.35 + (uC2 + uC3) * rgb * 0.6) * uGlow;
#elif PAT == 20
  // Abysse : encre des profondeurs, filaments vivants, points bioluminescents, caustiques
  vec3 q = vec3(BL.x * 3.0, BL.y * 1.6, uTime * 0.07);
  vec3 w = vec3(fbm(q + vec3(0.0, uTime * 0.12, 0.0)), fbm(q + vec3(5.2, 1.3, 0.0)), 0.0);
  float sw = fbm(q * 2.0 + w * 2.2), ten = 1.0 - smoothstep(0.0, 0.05, abs(sw - 0.5));
  c = mix(uC0, uC1 * 0.5, smoothstep(0.35, 0.75, sw)) * (0.7 + lum * 0.5);
  vec2 dq = vec2(BL.x * 40.0, BL.y * 12.0); float hs = fh(vec3(floor(dq), 1.0));
  float dt = step(0.88, hs) * (1.0 - smoothstep(0.1, 0.35, length(fract(dq) - 0.5))) * (0.5 + 0.5 * sin(uTime * (1.5 + hs * 3.0) + hs * 40.0));
  float ca = pow(abs(sin(fbm(vec3(BL.x * 8.0, BL.y * 4.0, uTime * 0.4)) * 12.0)), 12.0);
  glow += (uC2 * ten * (0.6 + 0.6 * sin(uTime * 2.0 + BL.x * 10.0)) + uC3 * dt * 2.0 + uC1 * ca * 0.3) * uGlow;
#elif PAT == 21
  // Aurore : rideaux de lumière qui ondulent, étoiles
  float b1 = sin(BL.x * 6.0 + fbm(vec3(BL.x * 2.0, BL.y * 2.0, uTime * 0.15)) * 5.0 - uTime * 0.8);
  float b2 = sin(BL.x * 9.0 - BL.y * 4.0 + fbm(vec3(BL.x * 3.0, BL.y, uTime * 0.2 + 4.0)) * 6.0 + uTime * 0.6);
  vec3 au = uC1 * pow(0.5 + 0.5 * b1, 3.0) + uC2 * pow(0.5 + 0.5 * b2, 4.0);
  c = mix(uC0, uC0 * 1.8, BL.y) * (0.7 + lum * 0.4) + au * 0.35;
  float ray = pow(0.5 + 0.5 * sin(BL.x * 120.0 + fn(vec3(BL.x * 20.0, BL.y, uTime)) * 6.0), 6.0) * 0.5;
  float hs = fh(floor(vec3(BL.x * 90.0, BL.y * 30.0, 2.0)));
  glow += (au * (0.8 + ray) + uC3 * step(0.985, hs) * (0.5 + 0.5 * sin(uTime * 3.0 + hs * 50.0)) * 1.5) * uGlow;
#elif PAT == 22
  // Néant runique : obsidienne, runes qui s'allument en vague, faisceau qui balaie la lame
  vec2 q = vec2(BL.x * 11.0, BL.y * 3.0), id = floor(q), f = fract(q) - 0.5;
  float h = fh(vec3(id, 7.0)), g = 0.0;
  for (int i = 0; i < 4; i++) {
    vec3 r = fh3(vec3(id, float(i) * 3.1 + 1.0));
    vec2 a = (floor(r.xy * 3.0) - 1.0) * 0.28, b = (floor(r.yz * 3.0) - 1.0) * 0.28;
    vec2 pa = f - a, ba = b - a; float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    g = max(g, 1.0 - smoothstep(0.035, 0.07, length(pa - ba * t)));
  }
  g = max(g, (1.0 - smoothstep(0.02, 0.05, abs(length(f) - 0.42))) * 0.6);
  float wave = smoothstep(0.0, 0.15, sin(BL.x * 3.0 - uTime * 1.4 + h * 2.0));
  float beam = pow(max(0.0, 1.0 - abs(fract(uTime * 0.35) * 1.4 - 0.2 - BL.x) * 8.0), 2.0);
  c = uC0 * (0.6 + lum * 0.5) * (0.9 + 0.1 * fn(p * 120.0));
  c = mix(c, uC1 * 0.3, g * 0.5);
  glow += (mix(uC1, uC2, h) * g * (0.15 + 1.5 * wave) + uC3 * beam * 0.9) * uGlow;
#elif PAT == 23
  // Plasma : veines électriques qui serpentent, cœur qui pulse
  vec3 q = vec3(BL.x * 4.0, BL.y * 2.0, uTime * 0.5);
  float r1 = 1.0 - abs(fbm(q) * 2.0 - 1.0), r2 = 1.0 - abs(fbm(q * 1.9 + vec3(3.0, 1.0, uTime * 0.3)) * 2.0 - 1.0);
  float v = pow(r1, 10.0) + pow(r2, 14.0) * 0.8;
  c = mix(uC0, uC1 * 0.4, r1 * 0.5) * (0.7 + lum * 0.4);
  glow += (mix(uC1, uC2, r2) * v * 1.5 + uC3 * 0.12 * (0.5 + 0.5 * sin(uTime * 3.0 + BL.x * 8.0))) * uGlow;
#elif PAT == 24
  // Hyperpropulsion : traînées d'étoiles qui filent vers la pointe, anneaux de vitesse
  vec2 q = vec2(BL.x * 3.0 - uTime * 1.8, BL.y * 28.0);
  float hs = fh(vec3(floor(q.y), 4.0, 2.0)), x = fract(q.x * (0.6 + hs) + hs * 7.0);
  float streak = smoothstep(0.0, 0.5, x) * (1.0 - smoothstep(0.5, 0.56, x)) * step(0.5, hs) * (1.0 - smoothstep(0.25, 0.5, abs(fract(q.y) - 0.5)));
  vec3 grad = mix(uC1, uC2, BL.x);
  c = mix(uC0, grad * 0.35, 0.3 + 0.3 * BL.y) * (0.7 + lum * 0.4);
  float ring = pow(0.5 + 0.5 * sin(BL.x * 30.0 - uTime * 6.0), 16.0);
  glow += (grad * streak * 1.8 + uC3 * ring * 0.35) * uGlow;
#endif
  return c;
}
`;
const FRAG_BODY = /* glsl */`#include <emissivemap_fragment>
{
  float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  vec3 vdir = normalize(vViewPosition);
  vec3 glow = vec3(0.0); float met = uMetal;
  vec3 pk = vFP * uK, pn = clamp((vFP - uBmin) / max(uBmax - uBmin, vec3(1e-3)), 0.0, 1.0);
  float ndv = max(dot(normal, vdir), 0.0);
  vec3 ext = uBmax - uBmin;
#ifdef BLADE
  BL = vBl;
#else
  BL = ext.y > ext.z ? vec3(pn.y, pn.z, -1.0) : vec3(1.0 - pn.z, pn.y, -1.0);
#endif
  vec3 col = finishColor(pk, normalize(vFN), pn, lum, ndv, normal, glow, met);
#ifdef BLADE
  // facettes : fil affûté brillant, émouture polie, gouttière et dos plus sombres ; reflet qui balaie la lame
  if (vBl.z > 2.5 && vBl.z < 3.5) { col = mix(col, vec3(1.0), 0.32); met = max(met, 0.9); }
  else if (vBl.z > 1.5 && vBl.z < 2.5) { met = min(1.0, met + 0.15); col *= 1.06; }
  else if (vBl.z > 3.5) col *= 0.8;
  else if (vBl.z < 0.5) col *= 0.86;
  float swp = pow(max(0.0, 1.0 - abs(fract(uTime * 0.22) * 1.6 - 0.3 - vBl.x) * 6.0), 3.0);
  glow += vec3(swp) * 0.3 * max(met, 0.3);
#endif
  diffuseColor.rgb = col;
  // reflet d'environnement simulé (ciel clair en haut, sol sombre en bas, deux sources ponctuelles)
  vec3 rv = reflect(-vdir, normal);
  vec3 env = mix(vec3(0.10, 0.09, 0.14), vec3(1.0, 0.97, 1.05), smoothstep(0.25, 0.85, rv.y * 0.5 + 0.5));
  env += pow(max(dot(rv, normalize(vec3(-0.4, 0.7, 0.6))), 0.0), 48.0) * 2.2 + pow(max(dot(rv, normalize(vec3(0.75, 0.1, 0.65))), 0.0), 22.0) * 0.6;
  float fr = pow(1.0 - max(dot(normal, vdir), 0.0), 3.0);
  totalEmissiveRadiance += col * env * met * 0.55 + fr * 0.18 * met * mix(col, vec3(1.0), 0.5) + glow;
  diffuseColor.rgb *= 1.0 - met * 0.45;
}`;

const _c = (h) => new THREE.Color(h);
// Matériau de finition : clone « Lambert » du matériau d'origine (même texture) + motif
const finOf = (k) => (k && typeof k === 'object' ? k : finishOf(k));
export function finishMaterial(fkey, base, opt = {}) {
  const F = finOf(fkey), cols = F.cols;
  const m = new THREE.MeshLambertMaterial({ color: base && base.color ? base.color : 0xffffff, map: base ? base.map || null : null, side: base ? base.side : THREE.FrontSide });
  if (opt.flat) m.color.set('#c4c4c4');
  const U = {
    uTime: TIME, uMetal: { value: F.metal || 0 }, uGlow: { value: F.glow || 0 }, uK: { value: opt.k || 1 },
    uC0: { value: _c(cols[0]) }, uC1: { value: _c(cols[1] || cols[0]) }, uC2: { value: _c(cols[2] || cols[1] || cols[0]) }, uC3: { value: _c(cols[3] || cols[2] || cols[0]) },
    uM: { value: new THREE.Matrix4() }, uBmin: { value: new THREE.Vector3(-0.5, -0.5, -0.5) }, uBmax: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
  };
  m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.defines = Object.assign(sh.defines || {}, { PAT: PAT[F.pat] ?? 0 }, opt.blade ? { BLADE: 1 } : {});
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', VERT_BODY);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader.replace('#include <emissivemap_fragment>', FRAG_BODY);
  };
  m.customProgramCacheKey = () => 'finish:' + F.pat + (opt.blade ? ':b' : '');
  return m;
}

// Applique une finition à tous les maillages de root (ou à ceux que filter accepte). Le motif est calé sur root.
const _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4();
export function applyFinish(root, fkey, opt = {}) {
  root.updateMatrixWorld(true);
  _inv.copy(root.matrixWorld).invert();
  const box = new THREE.Box3(), meshes = [];
  root.traverse((o) => { if (o.isMesh && !o.userData.noFinish && (!opt.filter || opt.filter(o))) meshes.push(o); });
  for (const o of meshes) { _rel.multiplyMatrices(_inv, o.matrixWorld); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(_rel)); }
  for (const o of meshes) {
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const nm = mats.map((b) => {
      const m = finishMaterial(fkey, b, o.geometry.attributes.aBl ? { ...opt, blade: true } : opt);
      m.userData.U.uM.value.multiplyMatrices(_inv, o.matrixWorld);
      m.userData.U.uBmin.value.copy(box.min); m.userData.U.uBmax.value.copy(box.max);
      return m;
    });
    o.material = Array.isArray(o.material) ? nm : nm[0];
    o.onBeforeRender = tick;
  }
  const F = finOf(fkey);
  if (F.fx && opt.fx !== false) addFinishFx(root, F, meshes, opt);
  root.userData.finish = typeof fkey === 'string' ? fkey : F.pat;
  return root;
}

// ---------------------------------------------------------------- particules (paillettes, braises, étincelles, étoiles)
const FX_MODE = { glint: 0, ember: 1, spark: 2, star: 3 };
const PV = /* glsl */`
uniform float uTime, uPx, uSize; uniform vec3 uC1, uC2; uniform vec3 uBmin, uBmax;
attribute vec4 aR; varying vec3 vC; varying float vA; varying float vM;
void main() {
  vec3 p = position; float a = 1.0, s = 1.0; vC = uC1; vM = 0.0;
  vec3 ext = uBmax - uBmin;
#if MODE == 0
  float ph = fract(uTime * (0.16 + aR.x * 0.12) + aR.y);
  a = pow(max(0.0, sin(ph * 3.14159)), 30.0); s = 0.4 + a * 1.4; vM = 1.0; vC = mix(uC1, vec3(1.0), 0.6);
#elif MODE == 1
  float life = fract(uTime * (0.35 + aR.x * 0.4) + aR.y);
  p.y += life * (0.06 + aR.z * 0.08) * length(ext);
  p.x += sin(uTime * 3.0 + aR.z * 20.0) * 0.012 * life; p.z += cos(uTime * 2.3 + aR.w * 20.0) * 0.012 * life;
  a = smoothstep(0.0, 0.1, life) * (1.0 - life); s = 1.0 - life * 0.6; vC = mix(uC2, uC1, life);
#elif MODE == 2
  float ph = fract(uTime * (0.9 + aR.x * 1.4) + aR.y);
  a = step(ph, 0.12) * (1.0 - ph / 0.12); s = 0.5 + a;
  p += (vec3(aR.z, aR.w, aR.x) - 0.5) * 0.04 * ph; vC = mix(uC1, uC2, aR.w);
#elif MODE == 3
  float ang = aR.x * 6.2832 + uTime * (0.25 + aR.w * 0.3), rr = (0.5 + aR.y * 0.6) * max(ext.x, ext.y) * 0.9;
  vec3 c = (uBmin + uBmax) * 0.5;
  p = vec3(c.x + cos(ang) * rr, c.y + sin(ang) * rr * 0.8, uBmin.z + aR.z * ext.z);
  a = 0.35 + 0.65 * pow(max(0.0, sin(uTime * (1.5 + aR.w * 3.0) + aR.x * 40.0)), 3.0); s = 0.5 + a * 0.6; vC = mix(uC1, uC2, aR.y); vM = 1.0;
#endif
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float scl = length(modelViewMatrix[0].xyz);
  float persp = projectionMatrix[3][3] > 0.5 ? 1.0 : 1.0 / max(-mv.z, 0.01);
  gl_PointSize = uSize * scl * s * projectionMatrix[1][1] * uPx * persp;
  vA = a;
}`;
const PF = /* glsl */`
varying vec3 vC; varying float vA; varying float vM;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q);
  float core = exp(-d * 9.0);
  float cross = (max(0.0, 1.0 - abs(q.x) * 14.0) * max(0.0, 1.0 - abs(q.y)) + max(0.0, 1.0 - abs(q.y) * 14.0) * max(0.0, 1.0 - abs(q.x)));
  float a = (core + cross * vM * 0.9) * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vC * a * 1.6, a);
}`;
const _v2 = new THREE.Vector2();
function addFinishFx(root, F, meshes, opt) {
  const mode = FX_MODE[F.fx] ?? 0, n = opt.fxN || (mode === 3 ? 26 : mode === 1 ? 34 : 22);
  // points posés sur la surface : sommets tirés au hasard dans les maillages
  const pos = [], v = new THREE.Vector3();
  const pools = meshes.map((o) => ({ o, a: o.geometry.attributes.position, m: new THREE.Matrix4().multiplyMatrices(_inv, o.matrixWorld) })).filter((x) => x.a && x.a.count);
  if (!pools.length) return;
  let s = 1234567;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { const P = pools[Math.floor(rnd() * pools.length)]; v.fromBufferAttribute(P.a, Math.floor(rnd() * P.a.count)).applyMatrix4(P.m); pos.push(v.x, v.y, v.z); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const R = new Float32Array(n * 4); for (let i = 0; i < R.length; i++) R[i] = rnd();
  g.setAttribute('aR', new THREE.BufferAttribute(R, 4));
  const box = new THREE.Box3().setFromArray(pos);
  const cols = F.cols, size = (opt.fxSize || 1) * ({ 0: 0.028, 1: 0.012, 2: 0.014, 3: 0.009 }[mode]);
  const mat = new THREE.ShaderMaterial({
    defines: { MODE: mode }, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uTime: TIME, uPx: { value: 400 }, uSize: { value: size }, uC1: { value: _c(F.fx === 'ember' ? cols[2] : cols[cols.length > 3 ? 3 : 1]) }, uC2: { value: _c(F.fx === 'ember' ? cols[1] : cols[2] || cols[1]) }, uBmin: { value: box.min }, uBmax: { value: box.max } },
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5; pts.userData.noFinish = true;
  pts.onBeforeRender = (r) => { const rt = r.getRenderTarget(); if (rt) _v2.set(rt.width, rt.height); else r.getDrawingBufferSize(_v2); mat.uniforms.uPx.value = _v2.y * 0.5; tick(); };
  root.add(pts);
}
