// Rend les sons du web (src/audio.js, tout synthétisé en WebAudio) à l'identique dans Chromium
// (OfflineAudioContext), puis les met bout à bout dans un seul fichier (planche de sons) :
// un seul asset audio à envoyer sur Roblox, chaque son joué comme une portion du fichier.
// Sortie : roblox/build/sounds/sprite.ogg + roblox/build/sounds/sprite.json (début, durée, volume, portée).
// Usage : node roblox/tools/export-sounds.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(here, '..', 'build', 'sounds');
const { chromium } = createRequire(import.meta.url)('playwright');

const SR = 44100;
const GAP = 0.25; // silence entre deux sons (s)
const MUSIC = 40; // boucle de musique d'ambiance (s), une période du LFO = 20 s

// audio.js sans « export », qui rend aussi la table SOUNDS
const src = readFileSync(join(root, 'src', 'audio.js'), 'utf8').replace('export class Audio', 'class Audio') + '\nreturn { Audio, SOUNDS };';

const browser = await chromium.launch();
const page = await browser.newPage();
const rendered = await page.evaluate(async ({ src, SR, MUSIC }) => {
  // hasard reproductible : même planche à chaque export
  let seed = 1234567;
  Math.random = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const { Audio, SOUNDS } = new Function(src)();
  const setup = (ctx) => {
    const a = new Audio({ master: 1, sfx: 1, music: 1 });
    a.ctx = ctx;
    a.master = ctx.createGain(); a.master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    a.sfx = ctx.createGain(); a.sfx.connect(comp); comp.connect(a.master);
    a.music = ctx.createGain(); a.music.connect(a.master); a.music.gain.value = 0.5;
    const len = SR * 1.5; a.noise = ctx.createBuffer(1, len, SR);
    const d = a.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return a;
  };
  const toB64 = (f32) => {
    const i16 = new Int16Array(f32.length);
    for (let i = 0; i < f32.length; i++) i16[i] = Math.max(-1, Math.min(1, f32[i])) * 32767;
    let s = ''; const b = new Uint8Array(i16.buffer);
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const res = {};
  for (const name of Object.keys(SOUNDS)) {
    const S = SOUNDS[name];
    const ctx = new OfflineAudioContext(1, SR * 4.5, SR);
    const a = setup(ctx);
    const o = a._out(S.vol || 1, null, S.maxD || 160);
    S.fn(a, o, 0, undefined);
    const buf = await ctx.startRendering();
    const d = buf.getChannelData(0);
    // fin du son : dernier échantillon au-dessus de -60 dB
    let end = d.length - 1; while (end > 0 && Math.abs(d[end]) < 0.001) end--;
    res[name] = { pcm: toB64(d.subarray(0, end + 1 + Math.floor(SR * 0.02))), maxD: S.maxD || 160 };
  }
  // musique : la nappe du web, sans fondu d'entrée (la boucle doit être continue)
  const ctx = new OfflineAudioContext(1, SR * MUSIC, SR);
  const a = setup(ctx);
  a.ctx.currentTime; a.musicOn = false;
  a.startMusic();
  for (const o of a.pad) { /* déjà lancés */ }
  const buf = await ctx.startRendering();
  res.__music = { pcm: toB64(buf.getChannelData(0)), maxD: 0 };
  return res;
}, { src, SR, MUSIC });
await browser.close();

// planche : chaque son à la suite, avec un court silence entre deux
const parts = [];
const index = {};
let at = 0;
const names = Object.keys(rendered).filter((n) => n !== '__music').sort();
names.push('__music');
for (const name of names) {
  const pcm = Buffer.from(rendered[name].pcm, 'base64');
  const len = pcm.length / 2 / SR;
  index[name === '__music' ? 'music' : name] = { start: +at.toFixed(4), len: +len.toFixed(4), maxD: rendered[name].maxD };
  parts.push(pcm, Buffer.alloc(Math.floor(GAP * SR) * 2));
  at += len + Math.floor(GAP * SR) / SR;
}
const data = Buffer.concat(parts);
const header = Buffer.alloc(44);
header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8);
header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(SR, 24); header.writeUInt32LE(SR * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write('data', 36); header.writeUInt32LE(data.length, 40);
writeFileSync(join(out, 'sprite.wav'), Buffer.concat([header, data]));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(out, 'sprite.wav'), '-c:a', 'libvorbis', '-q:a', '6', join(out, 'sprite.ogg')]);
writeFileSync(join(out, 'sprite.json'), JSON.stringify(index, null, 1) + '\n');
console.log(names.length, 'sons,', at.toFixed(1), 's au total → build/sounds/sprite.ogg');
