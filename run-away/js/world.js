'use strict';
/* World generation: terrain, biomes, voxel structures. Pure data, no rendering. */
const WORLD = 512, CELL = 2, TW = WORLD / CELL, CHUNK = 32, NCH = WORLD / CHUNK, WATER = 2;
const B_CITY = 0, B_SNOW = 1, B_DESERT = 2, B_JUNGLE = 3, B_FARM = 4, B_BEACH = 5;
const BIOME_NAMES = ['Block City', 'Frosty Peaks', 'Dusty Dunes', 'Jumbo Jungle', 'Moo Meadows', 'Sunny Shores'];

let _seed = 20240607;
function rnd() { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; }
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function pick(a) { return a[Math.floor(rnd() * a.length)]; }
function hash2(x, z) { let h = (x * 374761393 + z * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
function fbm(x, z) { return vnoise(x, z) * 0.55 + vnoise(x * 2.1 + 7, z * 2.1 + 3) * 0.3 + vnoise(x * 4.3 + 1, z * 4.3 + 9) * 0.15; }
function sstep(a, b, x) { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }

const H = new Uint8Array(TW * TW), BIO = new Uint8Array(TW * TW), GCOL = new Uint8Array(TW * TW * 3);
const SANDY = new Uint8Array(TW * TW);
const OCC = new Uint16Array(WORLD * WORLD);
const STRUCTS = [];
const CHD = []; for (let i = 0; i < NCH * NCH; i++) CHD.push({ p: [], c: [] });

const SEEDS = [
  [256, 256, B_CITY, 0.62],
  [256, 70, B_SNOW, 1], [140, 85, B_SNOW, 1], [380, 80, B_SNOW, 1],
  [445, 250, B_DESERT, 1], [425, 160, B_DESERT, 1],
  [105, 395, B_JUNGLE, 1], [60, 310, B_JUNGLE, 1],
  [70, 190, B_FARM, 1], [120, 250, B_FARM, 1.1],
  [290, 455, B_BEACH, 1], [420, 395, B_BEACH, 1], [200, 465, B_BEACH, 1.05]
];
function biomeInfo(x, z, jitter) {
  const wx = x + (fbm(x / 55, z / 55) - 0.5) * 60 + jitter * (hash2(x | 0, z | 0) - 0.5) * 8;
  const wz = z + (fbm(x / 55 + 31, z / 55 + 17) - 0.5) * 60 + jitter * (hash2((z | 0) + 99, x | 0) - 0.5) * 8;
  const dmin = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9];
  for (const s of SEEDS) { const d = Math.hypot(wx - s[0], wz - s[1]) * s[3]; if (d < dmin[s[2]]) dmin[s[2]] = d; }
  let best = 0, sum = 0; const w = [];
  for (let b = 0; b < 6; b++) { if (dmin[b] < dmin[best]) best = b; const v = 1 / Math.pow(dmin[b] + 4, 6); w.push(v); sum += v; }
  for (let b = 0; b < 6; b++) w[b] /= sum;
  return { b: best, w };
}
const AMP = [0, 3, 3.5, 3, 1.6, 0.4];
function genTerrain() {
  for (let j = 0; j < TW; j++) for (let i = 0; i < TW; i++) {
    const x = i * CELL + 1, z = j * CELL + 1, k = j * TW + i;
    const bi = biomeInfo(x, z, 1);
    BIO[k] = bi.b;
    const d = Math.hypot((x - 256) / 240, (z - 256) / 240) + (fbm(x / 70 + 9, z / 70 + 3) - 0.5) * 0.22;
    const coast = sstep(1.0, 0.86, d);
    let amp = 0; for (let b = 0; b < 6; b++) amp += bi.w[b] * AMP[b];
    let h = 5 + (fbm(x / 34, z / 34) - 0.45) * 2 * amp;
    h += bi.w[B_SNOW] * sstep(150, 55, z) * (4 + fbm(x / 42 + 5, z / 42) * 24);
    h = Math.round(h * coast); if (coast > 0.97 && h < 4) h = 4; SANDY[k] = coast < 0.8 ? 1 : 0;
    H[k] = Math.max(0, Math.min(40, h));
  }
}
function isRoad(x, z) { return (((x - 234) % 36) + 36) % 36 < 6 || (((z - 234) % 36) + 36) % 36 < 6; }
function colorTerrain() {
  for (let j = 0; j < TW; j++) for (let i = 0; i < TW; i++) {
    const k = j * TW + i, x = i * CELL, z = j * CELL, h = H[k], b = BIO[k];
    let c;
    const n = fbm(x / 9, z / 9);
    if (h <= WATER) c = [196, 178, 120];
    else if (SANDY[k] && h <= 4 && b !== B_SNOW && b !== B_CITY) c = [240, 222, 160];
    else if (b === B_CITY) {
      if (isRoad(x, z)) { c = [70, 72, 80]; const gx = (((x - 234) % 36) + 36) % 36, gz = (((z - 234) % 36) + 36) % 36; if ((gx === 2 && gz >= 6 && (z >> 1) % 3 === 0) || (gz === 2 && gx >= 6 && (x >> 1) % 3 === 0)) c = [240, 210, 70]; }
      else c = [168, 170, 176];
    }
    else if (b === B_SNOW) c = h > 20 && n > 0.55 ? [150, 156, 170] : [244, 248, 255];
    else if (b === B_DESERT) c = n > 0.6 ? [226, 168, 96] : [236, 196, 118];
    else if (b === B_JUNGLE) c = n > 0.55 ? [44, 128, 52] : [58, 150, 60];
    else if (b === B_FARM) { c = [124, 196, 84]; const f = vnoise(x / 26 + 3, z / 26); if (f > 0.62) c = (z >> 1) % 2 ? [214, 180, 80] : [196, 160, 66]; else if (f < 0.3) c = (x >> 1) % 2 ? [128, 92, 58] : [112, 80, 50]; }
    else { c = [244, 226, 164]; }
    const v = 0.94 + hash2(i * 3 + 1, j * 7 + 5) * 0.1;
    GCOL[k * 3] = Math.min(255, c[0] * v); GCOL[k * 3 + 1] = Math.min(255, c[1] * v); GCOL[k * 3 + 2] = Math.min(255, c[2] * v);
  }
}
function hAt(x, z) { const i = x >> 1, j = z >> 1; if (i < 0 || j < 0 || i >= TW || j >= TW) return 0; return H[j * TW + i]; }
function bioAt(x, z) { const i = x >> 1, j = z >> 1; if (i < 0 || j < 0 || i >= TW || j >= TW) return B_BEACH; return BIO[j * TW + i]; }

/* ---------- voxel builder ---------- */
class Bld {
  constructor(sx, sy, sz, name, pts) { this.sx = sx; this.sy = sy; this.sz = sz; this.name = name || ''; this.pts = pts || 0; this.c = new Int32Array(sx * sy * sz).fill(-1); }
  set(x, y, z, col) { if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return; this.c[(y * this.sz + z) * this.sx + x] = col; }
  get(x, y, z) { if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return -1; return this.c[(y * this.sz + z) * this.sx + x]; }
  fill(x0, y0, z0, x1, y1, z1, col) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, typeof col === 'function' ? col(x, y, z) : col); }
  walls(x0, y0, z0, x1, y1, z1, col) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === z1) this.set(x, y, z, typeof col === 'function' ? col(x, y, z) : col); }
  disc(cx, y, cz, r, col, hollow) { for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x - cx, z - cz); if (d <= r && (!hollow || d > r - 1.2)) this.set(x, y, z, typeof col === 'function' ? col(x, y, z) : col); } }
  blob(cx, cy, cz, r, col, thin) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x - cx, (y - cy) * 1.25, z - cz); if (d <= r && d > r - 1.6 && (!thin || rnd() > thin)) this.set(x, y, z, typeof col === 'function' ? col(x, y, z) : col); } }
}
function canPlace(ox, oz, sx, sz, biome, m) {
  m = m === undefined ? 1 : m;
  if (ox - m < 2 || oz - m < 2 || ox + sx + m >= WORLD - 2 || oz + sz + m >= WORLD - 2) return false;
  for (let z = oz - m; z < oz + sz + m; z++) for (let x = ox - m; x < ox + sx + m; x++) if (OCC[z * WORLD + x]) return false;
  const pts = [[ox, oz], [ox + sx - 1, oz], [ox, oz + sz - 1], [ox + sx - 1, oz + sz - 1], [ox + (sx >> 1), oz + (sz >> 1)]];
  let lo = 99, hi = 0;
  for (const p of pts) { const h = hAt(p[0], p[1]); if (h < 4) return false; if (biome >= 0 && bioAt(p[0], p[1]) !== biome) return false; lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return hi - lo <= 5;
}
function place(b, ox, oz) {
  const oy = hAt(ox + (b.sx >> 1), oz + (b.sz >> 1));
  for (let z = oz - 1; z <= oz + b.sz; z++) for (let x = ox - 1; x <= ox + b.sx; x++) { const i = x >> 1, j = z >> 1; if (H[j * TW + i] > WATER) H[j * TW + i] = oy; }
  const id = STRUCTS.length;
  const cx = Math.min(NCH - 1, (ox + (b.sx >> 1)) >> 5), cz = Math.min(NCH - 1, (oz + (b.sz >> 1)) >> 5), chi = cz * NCH + cx, ch = CHD[chi];
  const grid = new Int32Array(b.c.length).fill(-1);
  let count = 0, base = 0;
  for (let y = 0; y < b.sy; y++) for (let z = 0; z < b.sz; z++) for (let x = 0; x < b.sx; x++) {
    const i = (y * b.sz + z) * b.sx + x, col = b.c[i]; if (col < 0) continue;
    grid[i] = ch.c.length; ch.p.push(ox + x + 0.5, oy + y + 0.5, oz + z + 0.5);
    const v = 0.9 + rnd() * 0.16; ch.c.push(0);
    ch.c[ch.c.length - 1] = (Math.min(255, (col >> 16 & 255) * v) << 16) | (Math.min(255, (col >> 8 & 255) * v) << 8) | Math.min(255, (col & 255) * v);
    count++; if (y < 2) base++;
  }
  for (let z = oz; z < oz + b.sz; z++) for (let x = ox; x < ox + b.sx; x++) OCC[z * WORLD + x] = id + 1;
  const s = { id, name: b.name, pts: b.pts, ox, oy, oz, sx: b.sx, sy: b.sy, sz: b.sz, grid, ch: chi, count, total: count, base0: base, baseNow: base, dead: false, fall: null, fi: 0 };
  STRUCTS.push(s); return s;
}
function tryPlace(b, ox, oz, biome, m) { ox |= 0; oz |= 0; if (!canPlace(ox, oz, b.sx, b.sz, biome, m)) return null; return place(b, ox, oz); }
function scatter(biome, n, make, m, tries) {
  let placed = 0; tries = tries || n * 40;
  while (placed < n && tries-- > 0) {
    const x = ri(8, WORLD - 40), z = ri(8, WORLD - 40);
    if (bioAt(x, z) !== biome) continue;
    const b = make(); if (tryPlace(b, x, z, biome, m)) placed++;
  }
}
function placeNear(b, x, z, biome, rad) {
  for (let t = 0; t < 400; t++) { const r = Math.sqrt(t / 400) * (rad || 60), a = rnd() * 6.283; const s = tryPlace(b, x + Math.cos(a) * r - b.sx / 2, z + Math.sin(a) * r - b.sz / 2, biome, 2); if (s) return s; }
  return null;
}

/* ---------- structure templates ---------- */
const GLASS = [0x7fd4ff, 0x9fe8ff, 0x6ec3f0, 0xffe680];
function tower(w, d, h, wall, glass) {
  const top = Math.floor(h * 0.25), b = new Bld(w, h + top + 5, d, 'Skyscraper', 500);
  const skin = (x0, x1, z0, z1) => (x, y, z) => { const e = (x === x0 || x === x1) ? z - z0 : x - x0; const corner = (x === x0 || x === x1) && (z === z0 || z === z1); return (y % 4 === 0 || corner || e % 3 === 0) ? wall : glass; };
  b.walls(0, 0, 0, w - 1, h - 1, d - 1, skin(0, w - 1, 0, d - 1));
  for (let y = 9; y < h; y += 10) b.fill(1, y, 1, w - 2, y, d - 2, 0xc8c8cc);
  b.fill(0, h, 0, w - 1, h, d - 1, wall);
  b.walls(2, h + 1, 2, w - 3, h + top, d - 3, skin(2, w - 3, 2, d - 3));
  b.fill(2, h + top + 1, 2, w - 3, h + top + 1, d - 3, wall);
  b.fill(w >> 1, h + top + 2, d >> 1, w >> 1, h + top + 4, d >> 1, 0xe04040);
  const m = w >> 1; b.fill(m - 1, 0, d - 1, m, 2, d - 1, -1);
  return b;
}
function office(w, d, h, wall, glass) {
  const b = new Bld(w, h + 2, d, 'Office', 150);
  b.walls(0, 0, 0, w - 1, h - 1, d - 1, (x, y, z) => { const e = (x === 0 || x === w - 1) ? z : x; return (y % 3 === 1 || y % 3 === 2) && e % 2 === 1 ? glass : wall; });
  b.fill(0, h, 0, w - 1, h, d - 1, 0x55565e); b.walls(0, h + 1, 0, w - 1, h + 1, d - 1, wall);
  if (h > 8) b.fill(1, (h >> 1), 1, w - 2, (h >> 1), d - 2, 0xc8c8cc);
  b.fill((w >> 1) - 1, 0, d - 1, (w >> 1), 1, d - 1, -1);
  return b;
}
function shop(colA, colB, topper) {
  const b = new Bld(7, 9, 7, 'Shop', 60);
  b.walls(0, 0, 0, 6, 3, 5, colA); b.fill(0, 4, 0, 6, 4, 5, 0xf2f2f2);
  b.fill(2, 0, 5, 3, 1, 5, -1); b.set(5, 1, 5, 0x9fe8ff); b.set(5, 2, 5, 0x9fe8ff); b.set(1, 2, 5, 0x9fe8ff);
  for (let x = 0; x < 7; x++) b.set(x, 3, 6, x % 2 ? colB : 0xffffff);
  if (topper === 'cone') { b.fill(3, 5, 2, 3, 6, 2, 0xd9a55b); b.fill(2, 7, 1, 4, 7, 3, 0xff9ecb); b.set(3, 8, 2, 0xffffff); }
  else { b.fill(1, 5, 2, 5, 6, 2, colB); }
  return b;
}
function car(col) {
  const b = new Bld(5, 3, 3, 'Car', 30);
  b.fill(0, 1, 0, 4, 1, 2, col); b.fill(1, 2, 0, 3, 2, 2, 0x9fe8ff); b.fill(1, 2, 1, 3, 2, 1, col);
  b.set(0, 0, 0, 0x222222); b.set(0, 0, 2, 0x222222); b.set(4, 0, 0, 0x222222); b.set(4, 0, 2, 0x222222); b.fill(1, 0, 1, 3, 0, 1, 0x333333);
  b.set(4, 1, 0, 0xfff27a); b.set(4, 1, 2, 0xfff27a);
  return b;
}
function lamp() { const b = new Bld(1, 5, 1, '', 0); b.fill(0, 0, 0, 0, 3, 0, 0x444a55); b.set(0, 4, 0, 0xfff27a); return b; }
function tree(trunk, leaf, th, r, fruit) {
  const s = Math.ceil(r) * 2 + 1, c = s >> 1, b = new Bld(s, th + Math.ceil(r) + 2, s, '', 0);
  b.fill(c, 0, c, c, th, c, trunk);
  for (let y = th - 1; y <= th + r; y++) { const rr = r - Math.abs(y - th) * 0.6; for (let z = 0; z < s; z++) for (let x = 0; x < s; x++) if (Math.hypot(x - c, z - c) <= rr + 0.3 && !(x === c && z === c && y < th)) b.set(x, y, z, fruit && rnd() < 0.12 ? fruit : leaf); }
  return b;
}
function pine() {
  const th = ri(6, 10), b = new Bld(7, th + 2, 7, '', 0);
  b.fill(3, 0, 3, 3, th - 1, 3, 0x6b4a2b);
  for (let y = 2; y <= th; y++) { const rr = Math.max(0.5, (th - y) * 0.42 + ((y % 2) ? 0.6 : 0)); for (let z = 0; z < 7; z++) for (let x = 0; x < 7; x++) if (Math.abs(x - 3) + Math.abs(z - 3) <= rr && !(x === 3 && z === 3 && y < th)) b.set(x, y, z, 0x1f6b3a); }
  for (let z = 0; z < 7; z++) for (let x = 0; x < 7; x++) for (let y = th + 1; y > 1; y--) if (b.get(x, y, z) < 0 && b.get(x, y - 1, z) === 0x1f6b3a) { if (rnd() < 0.7) b.set(x, y, z, 0xffffff); break; }
  return b;
}
function tvTower() {
  const b = new Bld(13, 56, 13, 'Sky Needle', 1000);
  for (let y = 0; y < 36; y++) { const w = y < 6 ? 2 : 1; b.walls(6 - w, y, 6 - w, 6 + w, y, 6 + w, y % 6 === 5 ? 0xe04040 : 0xe8e8ee); }
  b.disc(6, 36, 6, 6, 0xd0d4dc); b.disc(6, 37, 6, 6, 0x7fd4ff, true); b.disc(6, 38, 6, 6, 0x7fd4ff, true); b.disc(6, 39, 6, 6, 0xd0d4dc); b.disc(6, 40, 6, 4, 0xe04040);
  b.fill(6, 37, 6, 6, 54, 6, 0xe8e8ee); b.set(6, 55, 6, 0xff3030);
  return b;
}
function fountain() { const b = new Bld(7, 5, 7, 'Fountain', 80); b.disc(3, 0, 3, 3.2, 0xb8bcc8, true); b.disc(3, 0, 3, 2, 0x4fb8ff); b.fill(3, 0, 3, 3, 3, 3, 0xb8bcc8); b.disc(3, 3, 3, 1.2, 0x4fb8ff); b.set(3, 4, 3, 0x9fe8ff); return b; }
/* desert */
function adobe() {
  const w = ri(6, 9), d = ri(6, 8), h = ri(4, 5), two = rnd() < 0.4, b = new Bld(w, h + (two ? 5 : 2), d, 'Adobe House', 60), c = pick([0xd9a066, 0xe2b57a, 0xc98d55]);
  b.walls(0, 0, 0, w - 1, h - 1, d - 1, c); b.fill(0, h - 1, 0, w - 1, h - 1, d - 1, c); b.walls(0, h, 0, w - 1, h, d - 1, c);
  for (let x = 1; x < w; x += 2) b.set(x, h - 2, d - 1, 0x6b4a2b);
  b.fill(2, 0, d - 1, 2, 1, d - 1, -1); b.set(w - 2, 1, d - 1, 0x3c2a1a);
  if (two) { b.walls(1, h, 1, w - 3, h + 3, d - 2, c); b.fill(1, h + 3, 1, w - 3, h + 3, d - 2, c); b.set(2, h + 1, d - 2, 0x3c2a1a); }
  return b;
}
function pyramid() {
  const n = 23, b = new Bld(n, 13, n, 'Great Pyramid', 1000);
  for (let y = 0; y < 12; y++) { if (y < 11) b.walls(y, y, y, n - 1 - y, y, n - 1 - y, y % 3 === 2 ? 0xd9b25a : 0xe9c873); else b.fill(y, y, y, n - 1 - y, y, n - 1 - y, 0xffd640); }
  b.set(11, 12, 11, 0xffd640); b.fill(10, 0, n - 1, 12, 2, n - 1, -1);
  return b;
}
function cactus() {
  const h = ri(3, 6), b = new Bld(5, h + 1, 1, '', 0), g = 0x3f9b4b;
  b.fill(2, 0, 0, 2, h, 0, g);
  if (h > 3) { b.set(1, 2, 0, g); b.set(0, 2, 0, g); b.set(0, 3, 0, g); b.set(3, 3, 0, g); b.set(4, 3, 0, g); b.set(4, 4, 0, g); }
  b.set(2, h, 0, 0xff7ab8);
  return b;
}
function mesa() {
  const w = ri(4, 7), h = ri(5, 10), b = new Bld(w, h, w, 'Rock', 40);
  for (let y = 0; y < h; y++) { const i = y > h * 0.6 ? 1 : 0; b.walls(i, y, i, w - 1 - i, y, w - 1 - i, y % 3 === 0 ? 0xb5553a : 0xcf6f45); }
  b.fill(1, h - 1, 1, w - 2, h - 1, w - 2, 0xd98a5a);
  return b;
}
function saloon() {
  const b = new Bld(11, 9, 8, 'Saloon', 150), w = 0x9a6b3f;
  b.walls(0, 0, 0, 10, 4, 6, w); b.fill(0, 5, 0, 10, 5, 6, 0x6b4a2b);
  b.fill(0, 5, 6, 10, 7, 6, 0xb07a48); b.fill(3, 8, 6, 7, 8, 6, 0xb07a48); b.fill(3, 6, 6, 7, 6, 6, 0xfff2c0);
  b.fill(4, 0, 6, 6, 2, 6, -1); b.set(1, 2, 6, 0x9fe8ff); b.set(9, 2, 6, 0x9fe8ff); b.set(2, 2, 6, 0x9fe8ff); b.set(8, 2, 6, 0x9fe8ff);
  for (let x = 0; x < 11; x += 2) b.fill(x, 0, 7, x, 3, 7, 0x6b4a2b); b.fill(0, 4, 7, 10, 4, 7, 0x6b4a2b);
  return b;
}
function waterTower() {
  const b = new Bld(5, 11, 5, 'Water Tower', 80);
  for (const p of [[0, 0], [4, 0], [0, 4], [4, 4]]) b.fill(p[0], 0, p[1], p[0], 5, p[1], 0x6b4a2b);
  b.fill(0, 5, 0, 4, 5, 4, 0x6b4a2b); b.walls(0, 6, 0, 4, 8, 4, 0xa8703c); b.fill(1, 6, 1, 3, 7, 3, 0x4fb8ff); b.fill(0, 9, 0, 4, 9, 4, 0x8a8f99); b.fill(1, 10, 1, 3, 10, 3, 0x8a8f99);
  return b;
}
/* snow */
function cabin(big) {
  const w = big ? 13 : ri(7, 9), d = big ? 10 : 7, b = new Bld(w, 12, d + 2, big ? 'Ski Lodge' : 'Cabin', big ? 200 : 70);
  b.walls(0, 0, 1, w - 1, 3, d, (x, y) => y % 2 ? 0x7a4f2a : 0x8b5a2b);
  b.fill((w >> 1), 0, d, (w >> 1), 1, d, -1); b.set(1, 2, d, 0xffe680); b.set(w - 2, 2, d, 0xffe680);
  const half = Math.ceil(d / 2);
  for (let i = 0; i <= half; i++) { const z0 = i, z1 = d + 1 - i; if (z0 > z1) break; b.fill(0, 4 + i, z0, w - 1, 4 + i, z0, 0xffffff); b.fill(0, 4 + i, z1, w - 1, 4 + i, z1, 0xffffff); if (z1 - z0 > 1) { b.fill(0, 4 + i, z0 + 1, 0, 4 + i, z1 - 1, 0x8b5a2b); b.fill(w - 1, 4 + i, z0 + 1, w - 1, 4 + i, z1 - 1, 0x8b5a2b); } }
  b.fill(w - 3, 4, 3, w - 3, 9, 3, 0x777c88);
  return b;
}
function snowman() {
  const b = new Bld(3, 7, 3, 'Snowman', 30);
  b.fill(0, 0, 0, 2, 1, 2, 0xffffff); b.fill(0, 2, 1, 2, 2, 1, 0xffffff); b.fill(1, 2, 0, 1, 3, 2, 0xffffff); b.set(1, 4, 1, 0xffffff); b.set(1, 3, 1, 0xffffff);
  b.set(1, 4, 2, 0xff8a2a); b.fill(0, 5, 0, 2, 5, 2, 0x222222); b.set(1, 6, 1, 0x222222); b.set(0, 2, 1, 0x6b4a2b); b.set(2, 2, 1, 0x6b4a2b);
  return b;
}
function igloo() { const b = new Bld(9, 5, 9, 'Igloo', 60); b.blob(4, -0.5, 4, 4.6, (x, y, z) => (x + y + z) % 5 ? 0xf2f8ff : 0xcfe6ff); b.fill(4, 0, 7, 4, 1, 8, -1); return b; }
function iceCastle() {
  const b = new Bld(19, 30, 19, 'Ice Castle', 1000), ice = (x, y, z) => (x + y + z) % 4 === 0 ? 0xbfeaff : 0x8fd6ff;
  b.walls(2, 0, 2, 16, 7, 16, ice); for (let x = 2; x <= 16; x += 2) { b.set(x, 8, 2, 0xe8f8ff); b.set(x, 8, 16, 0xe8f8ff); b.set(2, 8, x, 0xe8f8ff); b.set(16, 8, x, 0xe8f8ff); }
  for (const p of [[0, 0], [14, 0], [0, 14], [14, 14]]) { b.walls(p[0], 0, p[1], p[0] + 4, 13, p[1] + 4, ice); b.fill(p[0], 14, p[1], p[0] + 4, 14, p[1] + 4, 0xe8f8ff); b.fill(p[0] + 1, 15, p[1] + 1, p[0] + 3, 16, p[1] + 3, 0x5bb8ff); b.fill(p[0] + 2, 17, p[1] + 2, p[0] + 2, 19, p[1] + 2, 0x5bb8ff); }
  b.walls(6, 0, 6, 12, 19, 12, ice); b.fill(6, 20, 6, 12, 20, 12, 0xe8f8ff); b.walls(7, 21, 7, 11, 23, 11, 0x5bb8ff); b.walls(8, 24, 8, 10, 26, 10, 0x5bb8ff); b.fill(9, 24, 9, 9, 29, 9, 0x3fa0f0);
  b.fill(8, 0, 16, 10, 3, 16, -1); b.fill(8, 0, 12, 10, 3, 12, -1);
  return b;
}
/* jungle */
function treehouse() {
  const b = new Bld(15, 24, 15, 'Treehouse', 300), lf = () => rnd() < 0.5 ? 0x2f9e44 : 0x237a36;
  b.fill(6, 0, 6, 8, 16, 8, (x, y, z) => (x + z + y) % 3 ? 0x6b4a2b : 0x5a3d22);
  b.fill(2, 8, 2, 12, 8, 12, 0xb07a48); b.walls(2, 9, 2, 12, 9, 12, 0x8b5a2b);
  b.walls(3, 9, 9, 8, 12, 12, 0xc99a5b); b.fill(3, 13, 9, 8, 13, 12, 0xd8c060); b.fill(4, 14, 10, 7, 14, 11, 0xd8c060); b.fill(5, 9, 9, 5, 10, 9, -1); b.set(7, 11, 9, 0xffe680);
  b.blob(7, 19, 7, 7, lf, 0.15);
  for (let i = 0; i < 8; i++) { const x = ri(1, 13), z = ri(1, 13); for (let y = 15; y > 15 - ri(2, 6); y--) if (b.get(x, y, z) < 0) b.set(x, y, z, 0x3fbf55); }
  b.fill(9, 0, 7, 9, 8, 7, 0xc99a5b);
  return b;
}
function temple() {
  const n = 17, b = new Bld(n, 14, n, 'Jungle Temple', 1000), st = () => rnd() < 0.25 ? 0x5c8a4a : (rnd() < 0.5 ? 0x8a8f7a : 0x777c6a);
  for (let l = 0; l < 4; l++) { b.walls(l * 2, l * 2, l * 2, n - 1 - l * 2, l * 2 + 1, n - 1 - l * 2, st); b.fill(l * 2, l * 2 + 1, l * 2, n - 1 - l * 2, l * 2 + 1, n - 1 - l * 2, st); }
  for (let y = 0; y < 8; y++) b.fill(7, y, n - 1 - y, 9, y, n - 1 - y, 0xb8bca8);
  b.walls(6, 8, 6, 10, 11, 10, st); b.fill(6, 12, 6, 10, 12, 10, st); b.fill(8, 8, 10, 8, 10, 10, -1); b.fill(8, 8, 8, 8, 9, 8, 0xffd640); b.set(8, 13, 8, 0xffd640);
  return b;
}
function stiltHut() {
  const b = new Bld(7, 10, 7, 'Jungle Hut', 60);
  for (const p of [[0, 0], [6, 0], [0, 6], [6, 6]]) b.fill(p[0], 0, p[1], p[0], 3, p[1], 0x6b4a2b);
  b.fill(0, 3, 0, 6, 3, 6, 0xb07a48); b.walls(1, 4, 1, 5, 6, 5, (x, y, z) => (x + z) % 2 ? 0xc8c060 : 0xb0a850); b.fill(3, 4, 5, 3, 5, 5, -1);
  b.fill(0, 7, 0, 6, 7, 6, 0xd8c060); b.fill(1, 8, 1, 5, 8, 5, 0xd8c060); b.fill(2, 9, 2, 4, 9, 4, 0xc0a848); b.fill(3, 0, 6, 3, 3, 6, 0xc99a5b);
  return b;
}
function mushroom() {
  const h = ri(3, 6), b = new Bld(7, h + 4, 7, 'Giant Mushroom', 40), cap = pick([0xe03a3a, 0xb04ae0, 0xff8a2a]);
  b.fill(3, 0, 3, 3, h, 3, 0xf2ead8); b.disc(3, h, 3, 3.3, (x, y, z) => (x * 3 + z * 5) % 7 === 0 ? 0xffffff : cap); b.disc(3, h + 1, 3, 2.3, (x, y, z) => (x * 5 + z * 3) % 6 === 0 ? 0xffffff : cap); b.disc(3, h + 2, 3, 1, cap);
  return b;
}
/* farm */
function barn() {
  const w = 13, d = 10, b = new Bld(w, 13, d, 'Big Red Barn', 400), red = 0xc0392b;
  b.walls(0, 0, 0, w - 1, 5, d - 1, (x, y, z) => ((x === 0 || x === w - 1) && (z === 0 || z === d - 1)) ? 0xffffff : red);
  for (let i = 0; i < 7; i++) { const x0 = i, x1 = w - 1 - i; if (x0 > x1) break; b.fill(x0, 6 + i, 0, x0, 6 + i, d - 1, 0x4a4f5a); b.fill(x1, 6 + i, 0, x1, 6 + i, d - 1, 0x4a4f5a); if (x1 - x0 > 1) { b.fill(x0 + 1, 6 + i, 0, x1 - 1, 6 + i, 0, red); b.fill(x0 + 1, 6 + i, d - 1, x1 - 1, 6 + i, d - 1, red); } }
  b.fill(5, 0, d - 1, 7, 3, d - 1, -1); b.fill(4, 0, d - 1, 4, 4, d - 1, 0xffffff); b.fill(8, 0, d - 1, 8, 4, d - 1, 0xffffff); b.fill(4, 4, d - 1, 8, 4, d - 1, 0xffffff); b.set(6, 7, d - 1, 0xffffff); b.set(6, 8, d - 1, 0x222222);
  b.fill(1, 0, 1, 3, 1, 3, 0xe8c84a);
  return b;
}
function silo() {
  const h = ri(11, 15), b = new Bld(6, h + 3, 6, 'Silo', 200);
  for (let y = 0; y < h; y++) b.disc(2.5, y, 2.5, 2.9, y % 4 === 3 ? 0x9aa0a8 : 0xcfd4dc, true);
  b.disc(2.5, h, 2.5, 2.9, 0xc0392b); b.disc(2.5, h + 1, 2.5, 2, 0xc0392b); b.disc(2.5, h + 2, 2.5, 1, 0xa02a20);
  return b;
}
function farmhouse() {
  const w = 9, d = 7, b = new Bld(w, 11, d + 2, 'Farmhouse', 100), c = pick([0xfff2c0, 0xffffff, 0xcfe6ff]), rf = pick([0x3a6fd0, 0xc0392b, 0x2f9e44]);
  b.walls(0, 0, 1, w - 1, 4, d, c); b.fill(4, 0, d, 4, 1, d, -1); b.set(1, 2, d, 0x9fe8ff); b.set(2, 2, d, 0x9fe8ff); b.set(6, 2, d, 0x9fe8ff); b.set(7, 2, d, 0x9fe8ff);
  for (let i = 0; i <= 4; i++) { const z0 = i, z1 = d + 1 - i; if (z0 > z1) break; b.fill(0, 5 + i, z0, w - 1, 5 + i, z0, rf); b.fill(0, 5 + i, z1, w - 1, 5 + i, z1, rf); if (z1 - z0 > 1) { b.fill(0, 5 + i, z0 + 1, 0, 5 + i, z1 - 1, c); b.fill(w - 1, 5 + i, z0 + 1, w - 1, 5 + i, z1 - 1, c); } }
  b.fill(1, 5, 3, 1, 9, 3, 0xa04a3a);
  return b;
}
function windmill() {
  const b = new Bld(13, 20, 8, 'Windmill', 300);
  for (let y = 0; y < 12; y++) { const i = y < 4 ? 0 : y < 8 ? 1 : 1; b.walls(4 + i, y, 1 + i, 8 - i, y, 5 - i, y % 4 === 3 ? 0xd8d0c0 : 0xf2ead8); }
  b.fill(4, 12, 1, 8, 12, 5, 0xa04a3a); b.fill(5, 13, 2, 7, 13, 4, 0xa04a3a); b.set(6, 14, 3, 0xa04a3a);
  b.fill(6, 0, 5, 6, 1, 5, -1); b.fill(6, 11, 6, 6, 11, 7, 0x6b4a2b);
  for (let i = 1; i <= 6; i++) { b.set(6 + i, 11, 7, i > 1 ? 0xffffff : 0x6b4a2b); b.set(6 - i, 11, 7, i > 1 ? 0xffffff : 0x6b4a2b); b.set(6, 11 + i, 7, i > 1 ? 0xffffff : 0x6b4a2b); b.set(6, 11 - i, 7, i > 1 ? 0xffffff : 0x6b4a2b); }
  for (let i = 2; i <= 6; i++) { b.set(6 + i, 12, 7, 0xe8e0d0); b.set(6 - i, 10, 7, 0xe8e0d0); b.set(5, 11 + i, 7, 0xe8e0d0); b.set(7, 11 - i, 7, 0xe8e0d0); }
  return b;
}
function hay() { const b = new Bld(2, 2, 3, 'Hay Bale', 15); b.fill(0, 0, 0, 1, 1, 2, (x, y, z) => z === 1 ? 0xc9a23a : 0xe8c84a); return b; }
function scarecrow() { const b = new Bld(3, 5, 1, 'Scarecrow', 20); b.fill(1, 0, 0, 1, 2, 0, 0x6b4a2b); b.fill(0, 2, 0, 2, 2, 0, 0x3a6fd0); b.set(1, 3, 0, 0xe8c84a); b.set(1, 4, 0, 0x8b5a2b); return b; }
function crops() { const b = new Bld(9, 2, 9, 'Crops', 0), pk = rnd() < 0.5; for (let z = 0; z < 9; z += 2) for (let x = 0; x < 9; x++) { if (pk) { if (rnd() < 0.4) b.set(x, 0, z, 0xff8a2a); } else { b.set(x, 0, z, 0xe8c84a); if (rnd() < 0.5) b.set(x, 1, z, 0xf2d870); } } return b; }
function tractor() { const b = car(0x2f9e44); b.name = 'Tractor'; b.set(0, 2, 0, 0x222222); b.set(0, 2, 2, 0x222222); b.fill(1, 2, 0, 1, 2, 2, 0x2f9e44); return b; }
/* beach */
function lighthouse() {
  const b = new Bld(9, 32, 9, 'Lighthouse', 1000);
  for (let y = 0; y < 22; y++) b.disc(4, y, 4, y < 8 ? 3.3 : 2.9, Math.floor(y / 3) % 2 ? 0xffffff : 0xe03a3a, true);
  b.disc(4, 22, 4, 4.3, 0x4a4f5a); b.disc(4, 23, 4, 4.3, 0x4a4f5a, true); b.disc(4, 23, 4, 2.3, 0xffe680, true); b.disc(4, 24, 4, 2.3, 0xffe680, true); b.disc(4, 25, 4, 2.3, 0xffe680, true); b.fill(4, 23, 4, 4, 25, 4, 0xfff9c0);
  b.disc(4, 26, 4, 3.3, 0xe03a3a); b.disc(4, 27, 4, 2.3, 0xe03a3a); b.disc(4, 28, 4, 1, 0xe03a3a); b.fill(4, 29, 4, 4, 31, 4, 0x4a4f5a);
  b.fill(4, 0, 7, 4, 1, 8, -1);
  return b;
}
function beachHut() {
  const b = new Bld(5, 8, 6, 'Beach Hut', 50), c = pick([0xff5a7a, 0x3fb8ff, 0xffc83a, 0x4fd88a, 0xb07af0]);
  b.walls(0, 0, 0, 4, 3, 4, (x, y, z) => (x + z) % 2 ? 0xffffff : c); b.fill(2, 0, 4, 2, 1, 4, -1);
  for (let i = 0; i < 3; i++) { b.fill(i, 4 + i, 0, i, 4 + i, 5, c); b.fill(4 - i, 4 + i, 0, 4 - i, 4 + i, 5, c); if (i < 2) { b.fill(i + 1, 4 + i, 0, 3 - i, 4 + i, 0, 0xffffff); b.fill(i + 1, 4 + i, 4, 3 - i, 4 + i, 4, 0xffffff); } }
  return b;
}
function palm() {
  const h = ri(5, 8), b = new Bld(9, h + 3, 9, '', 0), g = 0x3fbf55;
  for (let y = 0; y <= h; y++) b.set(4 + (y > h * 0.6 ? 1 : 0), y, 4, y % 2 ? 0xa8834a : 0x94713c);
  const cx = 5;
  for (const dxy of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i <= 3; i++) b.set(cx + dxy[0] * i, h + 1 - (i === 3 ? 1 : 0), 4 + dxy[1] * i, g);
  b.set(cx, h + 2, 4, g); b.set(cx + 1, h + 1, 5, g); b.set(cx - 1, h + 1, 3, g); b.set(cx, h, 5, 0x6b4a2b); b.set(cx - 1, h, 4, 0x6b4a2b);
  return b;
}
function umbrella() { const b = new Bld(5, 4, 5, 'Umbrella', 15), c = pick([0xff5a7a, 0x3fb8ff, 0xffc83a, 0x4fd88a]); b.fill(2, 0, 2, 2, 2, 2, 0xf2f2f2); b.disc(2, 3, 2, 2.3, (x, y, z) => (x + z) % 2 ? c : 0xffffff); return b; }
function sandcastle() {
  const b = new Bld(9, 8, 9, 'Sandcastle', 80), s = 0xe8c98a;
  b.walls(1, 0, 1, 7, 2, 7, s); for (let i = 1; i <= 7; i += 2) { b.set(i, 3, 1, s); b.set(i, 3, 7, s); b.set(1, 3, i, s); b.set(7, 3, i, s); }
  for (const p of [[0, 0], [6, 0], [0, 6], [6, 6]]) { b.fill(p[0], 0, p[1], p[0] + 2, 4, p[1] + 2, s); b.set(p[0] + 1, 5, p[1] + 1, s); }
  b.fill(3, 0, 3, 5, 4, 5, s); b.fill(4, 5, 4, 4, 6, 4, 0x8b5a2b); b.set(5, 6, 4, 0xff5a7a); b.fill(4, 0, 7, 4, 1, 7, -1);
  return b;
}
function ferris() {
  const R = 10, n = R * 2 + 5, b = new Bld(n, R * 2 + 6, 5, 'Ferris Wheel', 1000), cx = n >> 1, cy = R + 4;
  const cols = [0xff5a7a, 0x3fb8ff, 0xffc83a, 0x4fd88a, 0xb07af0, 0xff8a2a, 0xffffff, 0x4fe0e0];
  for (let y = 0; y < R * 2 + 6; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - cx, y - cy); if (d <= R + 0.4 && d > R - 0.9) b.set(x, y, 2, 0xe8e8ee); }
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; for (let r = 0; r < R; r++) b.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 2, 0xb8bcc8); const gx = Math.round(cx + Math.cos(a) * R), gy = Math.round(cy + Math.sin(a) * R); b.fill(gx - 1, gy - 2, 1, gx + 1, gy - 1, 3, cols[i]); }
  for (let y = 0; y <= cy; y++) { const off = Math.round((cy - y) * 0.45); for (const z of [0, 4]) { b.set(cx - off, y, z, 0x3a6fd0); b.set(cx + off, y, z, 0x3a6fd0); } }
  b.fill(cx, cy, 0, cx, cy, 4, 0xe03a3a);
  return b;
}
function boardShop() { return shop(pick([0xff9ecb, 0x7fe0d0, 0xffe07a]), pick([0xff5a7a, 0x3fb8ff]), 'cone'); }

/* ---------- world assembly ---------- */
function genWorld() {
  genTerrain();
  const WALLS = [0x5b6b8a, 0x8a5b5b, 0x4a7a6a, 0x7a6a9a, 0x9a8a6a, 0x556070, 0xb0b4c0, 0x3d5a80, 0xa0563c];
  /* landmarks first so they get good spots */
  place(tvTower(), 255 - 6, 255 - 6); tryPlace(fountain(), 244, 262, B_CITY); tryPlace(fountain(), 262, 244, B_CITY);
  placeNear(iceCastle(), 250, 150, B_SNOW, 50);
  placeNear(pyramid(), 430, 240, B_DESERT, 50);
  placeNear(temple(), 105, 385, B_JUNGLE, 50);
  placeNear(barn(), 85, 200, B_FARM, 40);
  placeNear(lighthouse(), 300, 468, -1, 30) || placeNear(lighthouse(), 290, 450, -1, 60);
  placeNear(ferris(), 285, 430, B_BEACH, 40) || placeNear(ferris(), 285, 430, -1, 70);
  /* city lots */
  for (let lj = -4; lj <= 4; lj++) for (let li = -4; li <= 4; li++) {
    if (!li && !lj) continue;
    const x0 = 240 + li * 36, z0 = 240 + lj * 36;
    let ok = true; for (const p of [[x0, z0], [x0 + 29, z0], [x0, z0 + 29], [x0 + 29, z0 + 29], [x0 + 15, z0 + 15]]) if (bioAt(p[0], p[1]) !== B_CITY || hAt(p[0], p[1]) < 5) ok = false;
    if (!ok) continue;
    const r = rnd(), wall = () => pick(WALLS), gl = () => pick(GLASS);
    if (r < 0.34) { const w = ri(9, 12), d = ri(9, 12), h = ri(26, 44); tryPlace(tower(w, d, h, wall(), gl()), x0 + 15 - (w >> 1), z0 + 14 - (d >> 1), B_CITY); for (const p of [[2, 2], [24, 2], [2, 24], [24, 24]]) tryPlace(tree(0x6b4a2b, 0x3fa34d, 3, 2), x0 + p[0], z0 + p[1], B_CITY, 0); }
    else if (r < 0.46) { const h1 = ri(20, 30), h2 = ri(16, 26); tryPlace(tower(9, 9, h1, wall(), gl()), x0 + 2, z0 + 3, B_CITY); tryPlace(tower(9, 9, h2, wall(), gl()), x0 + 18, z0 + 17, B_CITY); tryPlace(shop(pick([0xff9ecb, 0x7fe0d0, 0xffe07a, 0xb0e07a]), pick([0xe03a3a, 0x3a6fd0])), x0 + 20, z0 + 3, B_CITY); tryPlace(shop(pick([0xff9ecb, 0x7fe0d0, 0xffe07a]), 0xe03a3a, 'cone'), x0 + 3, z0 + 20, B_CITY); }
    else if (r < 0.88) { for (const q of [[1, 1], [16, 1], [1, 16], [16, 16]]) { if (rnd() < 0.3) tryPlace(shop(pick([0xff9ecb, 0x7fe0d0, 0xffe07a, 0xb0e07a]), pick([0xe03a3a, 0x3a6fd0]), rnd() < 0.3 ? 'cone' : ''), x0 + q[0] + 3, z0 + q[1] + 3, B_CITY); else { const w = ri(8, 12), d = ri(8, 11); tryPlace(office(w, d, ri(7, 17), pick([0xb5553a, 0xc9a27a, 0x8a8f99, 0xd9c8a0, 0x7a8aa0, 0xa85a4a]), gl()), x0 + q[0] + 1, z0 + q[1] + 1, B_CITY); } } }
    else { tryPlace(fountain(), x0 + 12, z0 + 12, B_CITY); for (let t = 0; t < 12; t++) tryPlace(tree(0x6b4a2b, pick([0x3fa34d, 0x55b85a, 0xf29ac0]), ri(3, 5), ri(2, 3)), x0 + ri(1, 23), z0 + ri(1, 23), B_CITY, 0); }
    tryPlace(lamp(), x0 - 1, z0 - 1, -1, 0); tryPlace(lamp(), x0 + 30, z0 + 30, -1, 0);
  }
  for (let t = 0; t < 500; t++) { const x = ri(100, 410), z = ri(100, 410); if (bioAt(x, z) !== B_CITY || !isRoad(x, z) || !isRoad(x + 4, z + 2) || !isRoad(x, z + 2) || !isRoad(x + 4, z)) continue; if (Math.hypot(x - 255, z - 273) < 12) continue; tryPlace(car(pick([0xe03a3a, 0x3a6fd0, 0xffc83a, 0x4fd88a, 0xffffff, 0xff8a2a, 0xb07af0])), x, z, B_CITY, 1); }
  /* snow */
  scatter(B_SNOW, 1, () => cabin(true), 2); scatter(B_SNOW, 16, () => cabin(false), 2); scatter(B_SNOW, 6, igloo, 1); scatter(B_SNOW, 14, snowman, 1); scatter(B_SNOW, 110, pine, 0);
  /* desert */
  scatter(B_DESERT, 2, saloon, 2); scatter(B_DESERT, 20, adobe, 2); scatter(B_DESERT, 4, waterTower, 1); scatter(B_DESERT, 16, mesa, 1); scatter(B_DESERT, 70, cactus, 0); scatter(B_DESERT, 8, palm, 0);
  /* jungle */
  scatter(B_JUNGLE, 9, treehouse, 1); scatter(B_JUNGLE, 10, stiltHut, 1); scatter(B_JUNGLE, 22, mushroom, 0);
  scatter(B_JUNGLE, 130, () => tree(0x6b4a2b, rnd() < 0.5 ? 0x2f9e44 : 0x237a36, ri(4, 9), ri(2, 4), rnd() < 0.3 ? 0xffd640 : 0), 0);
  /* farm */
  scatter(B_FARM, 2, barn, 2); scatter(B_FARM, 7, silo, 1); scatter(B_FARM, 8, farmhouse, 2); scatter(B_FARM, 3, windmill, 2); scatter(B_FARM, 10, crops, 1); scatter(B_FARM, 26, hay, 1); scatter(B_FARM, 8, scarecrow, 1); scatter(B_FARM, 5, tractor, 1);
  scatter(B_FARM, 40, () => tree(0x6b4a2b, 0x55b85a, ri(3, 4), ri(2, 3), 0xe03a3a), 0);
  /* beach */
  scatter(B_BEACH, 8, boardShop, 2); scatter(B_BEACH, 24, beachHut, 1); scatter(B_BEACH, 10, sandcastle, 1); scatter(B_BEACH, 40, umbrella, 1); scatter(B_BEACH, 50, palm, 0);
  colorTerrain();
}
function solid(x, y, z) {
  if (x < 0 || z < 0 || x >= WORLD || z >= WORLD) return false;
  const id = OCC[z * WORLD + x]; if (!id) return false;
  const s = STRUCTS[id - 1], ly = y - s.oy; if (ly < 0 || ly >= s.sy) return false;
  return s.grid[(ly * s.sz + (z - s.oz)) * s.sx + (x - s.ox)] >= 0;
}
