'use strict';
(function () {
  const $ = id => document.getElementById(id);
  const R = Math.random, TAU = Math.PI * 2;
  const TARGET = 10000, LV = [0, 600, 1800, 4000, 7000];

  /* ---------- renderer ---------- */
  const canvas = $('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  const scene = new THREE.Scene(), SKY = 0x8fd3ff;
  scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 95, 215);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 330);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a93b0, 0.78));
  const sun = new THREE.DirectionalLight(0xfff4d8, 0.72); sun.position.set(0.5, 1, 0.35); scene.add(sun);
  function resize() { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  window.addEventListener('resize', resize); resize();

  function pixTex(border) {
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { let v = 222 + R() * 33; if (border && (x === 0 || y === 0 || x === 15 || y === 15)) v *= 0.8; else if (border && (x === 1 || y === 14)) v *= 0.93; g.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ')'; g.fillRect(x, y, 1, 1); }
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  const blockMat = new THREE.MeshLambertMaterial({ map: pixTex(true) });
  /* cutaway: blocks between the camera and the monster are not drawn, so buildings never hide the player */
  const HOLE = { value: new THREE.Vector4(0, 0, -1, -1) }, HOLER = { value: 100 };
  blockMat.onBeforeCompile = sh => { sh.uniforms.uHole = HOLE; sh.uniforms.uHoleR = HOLER; sh.fragmentShader = 'uniform vec4 uHole; uniform float uHoleR;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n vec2 hd = gl_FragCoord.xy - uHole.xy; if (gl_FragCoord.z < uHole.w || (gl_FragCoord.z < uHole.z && dot(hd, hd) < uHoleR * uHoleR)) discard;'); };
  const groundMat = new THREE.MeshLambertMaterial({ map: pixTex(false), vertexColors: true });

  /* ---------- world meshes ---------- */
  genWorld();
  (function buildTerrain() {
    const N = CHUNK / CELL;
    for (let cz = 0; cz < NCH; cz++) for (let cx = 0; cx < NCH; cx++) {
      const pos = [], col = [], uv = [], nor = [], idx = []; let n = 0;
      const quad = (a, b, c, d, r, g, bl, nx, ny, nz, u0, v0, u1, v1) => { pos.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) { col.push(r, g, bl); nor.push(nx, ny, nz); } uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
      for (let j = cz * N; j < cz * N + N; j++) for (let i = cx * N; i < cx * N + N; i++) {
        const k = j * TW + i, h = H[k], x = i * CELL, z = j * CELL, r = GCOL[k * 3] / 255, g = GCOL[k * 3 + 1] / 255, b = GCOL[k * 3 + 2] / 255;
        quad([x, h, z + 2], [x + 2, h, z + 2], [x + 2, h, z], [x, h, z], r, g, b, 0, 1, 0, x, z, x + 2, z + 2);
        const side = (ni, nj, a, bq, nx, nz) => { if (ni < 0 || nj < 0 || ni >= TW || nj >= TW) return; const nh = H[nj * TW + ni]; if (nh >= h) return; quad([a[0], nh, a[1]], [bq[0], nh, bq[1]], [bq[0], h, bq[1]], [a[0], h, a[1]], r * 0.66, g * 0.62, b * 0.6, nx, 0, nz, 0, nh, 2, h); };
        side(i, j + 1, [x, z + 2], [x + 2, z + 2], 0, 1); side(i, j - 1, [x + 2, z], [x, z], 0, -1); side(i + 1, j, [x + 2, z + 2], [x + 2, z], 1, 0); side(i - 1, j, [x, z], [x, z + 2], -1, 0);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
      geo.computeBoundingSphere(); scene.add(new THREE.Mesh(geo, groundMat));
    }
  })();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD * 4, WORLD * 4), new THREE.MeshLambertMaterial({ color: 0x38a8f0, transparent: true, opacity: 0.82 }));
  water.rotation.x = -Math.PI / 2; water.position.set(WORLD / 2, WATER + 0.6, WORLD / 2); scene.add(water);
  const clouds = [];
  for (let i = 0; i < 26; i++) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.9 }); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(BOXG, m); b.scale.set(10 + R() * 14, 3 + R() * 2, 7 + R() * 8); b.position.set(R() * 16 - 8, R() * 2, R() * 10 - 5); g.add(b); } g.position.set(R() * WORLD * 1.4 - 100, 78 + R() * 30, R() * WORLD * 1.4 - 100); scene.add(g); clouds.push(g); }

  const CHM = [], frustum = new THREE.Frustum(), _pm = new THREE.Matrix4();
  CHD.forEach((d, ci) => {
    const n = d.c.length; if (!n) { CHM.push(null); return; }
    const mesh = new THREE.InstancedMesh(BOXG, blockMat, n), a = mesh.instanceMatrix.array, ca = new Float32Array(n * 3);
    let top = 0;
    for (let i = 0; i < n; i++) { const o = i * 16; a[o] = a[o + 5] = a[o + 10] = a[o + 15] = 1; a[o + 12] = d.p[i * 3]; a[o + 13] = d.p[i * 3 + 1]; a[o + 14] = d.p[i * 3 + 2]; if (d.p[i * 3 + 1] > top) top = d.p[i * 3 + 1]; const c = d.c[i]; ca[i * 3] = (c >> 16 & 255) / 255; ca[i * 3 + 1] = (c >> 8 & 255) / 255; ca[i * 3 + 2] = (c & 255) / 255; }
    mesh.instanceColor = new THREE.InstancedBufferAttribute(ca, 3); mesh.frustumCulled = false; scene.add(mesh);
    const cx = ci % NCH, cz = (ci / NCH) | 0;
    CHM.push({ mesh, dirty: false, orig: a.slice(), sphere: new THREE.Sphere(new THREE.Vector3(cx * CHUNK + 16, top / 2, cz * CHUNK + 16), 40 + top / 2) });
  });
  STRUCTS.forEach(s => { s.grid0 = s.grid.slice(); });
  const VIS = new Uint8Array(Math.max.apply(null, STRUCTS.map(s => s.grid.length))), STACK = new Int32Array(VIS.length);
  function resetWorld() {
    CHM.forEach(c => { if (c) { c.mesh.instanceMatrix.array.set(c.orig); c.mesh.instanceMatrix.needsUpdate = true; } });
    STRUCTS.forEach(s => { s.grid.set(s.grid0); s.count = s.total; s.baseNow = s.base0; s.dead = false; s.fall = null; s.fi = 0; });
    collapsing.clear();
  }

  /* ---------- debris ---------- */
  const DN = 2600, deb = new THREE.InstancedMesh(BOXG, blockMat, DN);
  deb.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DN * 3), 3); deb.frustumCulled = false; scene.add(deb);
  const dp = new Float32Array(DN * 8), dl = new Float32Array(DN); let dnext = 0, dBudget = 0;
  const dum = new THREE.Object3D();
  (function () { const a = deb.instanceMatrix.array; a.fill(0); })();
  let pull = null;
  function spawnDebris(x, y, z, r, g, b, mode, size) {
    if (dBudget <= 0 && R() < 0.75) return; dBudget--;
    const i = dnext; dnext = (dnext + 1) % DN; const o = i * 8;
    dp[o] = x; dp[o + 1] = y; dp[o + 2] = z;
    if (pull) { const dx = pull.x - x, dy = pull.y + 1.5 - y, dz = pull.z - z, d = Math.hypot(dx, dy, dz) || 1; dp[o + 3] = dx / d * 16; dp[o + 4] = dy / d * 16 + 5; dp[o + 5] = dz / d * 16; }
    else if (mode === 1) { dp[o + 3] = (R() - 0.5) * 5; dp[o + 4] = R() * 2; dp[o + 5] = (R() - 0.5) * 5; }
    else { const a = R() * TAU, v = 3 + R() * 8; dp[o + 3] = Math.cos(a) * v; dp[o + 4] = 4 + R() * 10; dp[o + 5] = Math.sin(a) * v; }
    dp[o + 6] = size || (0.55 + R() * 0.4); dp[o + 7] = R() * 6; dl[i] = 1.6 + R() * 1.4;
    const c = deb.instanceColor.array; c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; deb.instanceColor.needsUpdate = true;
  }
  function burst(x, y, z, col, n, v) { const c = new THREE.Color(col); const sv = dBudget; dBudget = 999; for (let i = 0; i < n; i++) { spawnDebris(x, y, z, c.r, c.g, c.b, 0, 0.3 + R() * 0.25); const o = ((dnext + DN - 1) % DN) * 8; dp[o + 3] *= v || 1; dp[o + 4] *= v || 1; dp[o + 5] *= v || 1; } dBudget = sv; }
  function updateDebris(dt) {
    const a = deb.instanceMatrix.array;
    for (let i = 0; i < DN; i++) {
      if (dl[i] <= 0) continue; const o = i * 8;
      dl[i] -= dt; if (dl[i] <= 0) { a[i * 16] = a[i * 16 + 5] = a[i * 16 + 10] = 0; continue; }
      dp[o + 4] -= 30 * dt; dp[o] += dp[o + 3] * dt; dp[o + 1] += dp[o + 4] * dt; dp[o + 2] += dp[o + 5] * dt;
      const gh = hAt(dp[o] | 0, dp[o + 2] | 0) + 0.25;
      if (dp[o + 1] < gh) { dp[o + 1] = gh; dp[o + 4] *= -0.35; dp[o + 3] *= 0.6; dp[o + 5] *= 0.6; if (dl[i] > 0.9) dl[i] = 0.9; }
      const s = dp[o + 6] * Math.min(1, dl[i] * 2.5); dp[o + 7] += dt * 5;
      dum.position.set(dp[o], dp[o + 1], dp[o + 2]); dum.rotation.set(dp[o + 7], dp[o + 7] * 0.7, 0); dum.scale.set(s, s, s); dum.updateMatrix(); dum.matrix.toArray(a, i * 16);
    }
    deb.instanceMatrix.needsUpdate = true;
  }

  /* ---------- game state ---------- */
  const S = { mode: 'menu', def: null, lvl: 1, str: 0, blocks: 0, score: 0, people: 0, won: false, time: 0, t: 0 };
  const pl = { x: 255, z: 273, y: 5, face: Math.PI, smashT: 0, specT: 0, lock: 0, rolling: 0, dash: null, jump: null, air: 0, lunge: 0, mv: 0, m: null };
  const cam = { yaw: 0, shake: 0, x: 255, y: 6, z: 273 };
  const fx = [], collapsing = new Set(); let deferSet = null, popAcc = 0, popT = 0, popPos = [0, 0, 0];

  /* ---------- smashing ---------- */
  function removeBlock(s, i, mode) {
    const g = s.grid, inst = g[i]; if (inst < 0) return false;
    const cm = CHM[s.ch], a = cm.mesh.instanceMatrix.array, o = inst * 16, c = cm.mesh.instanceColor.array;
    spawnDebris(a[o + 12], a[o + 13], a[o + 14], c[inst * 3], c[inst * 3 + 1], c[inst * 3 + 2], mode);
    popPos[0] = a[o + 12]; popPos[1] = a[o + 13]; popPos[2] = a[o + 14];
    a[o] = a[o + 5] = a[o + 10] = 0; cm.dirty = true; g[i] = -1; s.count--; if (i < 2 * s.sx * s.sz) s.baseNow--;
    return true;
  }
  function addBlocks(n) {
    if (S.mode !== 'play') return;
    S.blocks += n; S.score += n * 10; popAcc += n * 10; hudDirty = true;
    if (S.lvl < 5 && S.blocks >= LV[S.lvl]) levelUp();
    if (!S.won && S.blocks >= TARGET) win();
  }
  function demolished(s) {
    if (s.dead) return; s.dead = true;
    if (s.pts && S.mode === 'play') { S.score += s.pts; hudDirty = true; popup((s.name + ' SMASHED! +' + s.pts).toUpperCase(), s.ox + s.sx / 2, s.oy + 4, s.oz + s.sz / 2, 'boom'); if (s.pts >= 300) { sfx.cheer(); } }
  }
  function checkSupport(s) {
    if (s.count <= 0) { demolished(s); return; }
    const g = s.grid, n = g.length, sx = s.sx, sz = s.sz, sy = s.sy, layer = sx * sz, q = [];
    if ((sy > 4 && s.baseNow < s.base0 * 0.4) || s.count <= s.total * 0.15) { for (let i = 0; i < n; i++) if (g[i] >= 0) q.push(i); }
    else {
      VIS.fill(0, 0, n); let sp = 0;
      for (let i = 0; i < layer; i++) if (g[i] >= 0) { VIS[i] = 1; STACK[sp++] = i; }
      while (sp) {
        const i = STACK[--sp], x = i % sx, z = ((i / sx) | 0) % sz, y = (i / layer) | 0;
        for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= sy) continue; for (let dz = -1; dz <= 1; dz++) { const zz = z + dz; if (zz < 0 || zz >= sz) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= sx) continue; const j = (yy * sz + zz) * sx + xx; if (g[j] >= 0 && !VIS[j]) { VIS[j] = 1; STACK[sp++] = j; } } } }
      }
      for (let i = 0; i < n; i++) if (g[i] >= 0 && !VIS[i]) q.push(i);
    }
    if (q.length) {
      s.fall = s.fall ? s.fall.slice(s.fi).concat(q) : q; s.fi = 0; s.rate = Math.max(70, s.fall.length / 1.6); s.acc = 0; collapsing.add(s);
      if (q.length > 120) { sfx.rumble(Math.min(2.2, q.length / 900 + 0.6)); cam.shake = Math.max(cam.shake, 0.5); }
    }
  }
  function updateCollapse(dt) {
    collapsing.forEach(s => {
      s.acc += s.rate * dt; let k = s.acc | 0; s.acc -= k; let n = 0;
      while (k > 0 && s.fi < s.fall.length) { if (removeBlock(s, s.fall[s.fi++], 1)) { n++; k--; } }
      if (n) { addBlocks(n); if (dist2(s.ox + s.sx / 2, s.oz + s.sz / 2) < 2500) cam.shake = Math.max(cam.shake, 0.25); }
      if (s.fi >= s.fall.length) { collapsing.delete(s); s.fall = null; if (s.count <= s.total * 0.15) { demolished(s); if (s.count > 0) checkSupport(s); } }
    });
  }
  const _found = [];
  function smashSphere(cx, cy, cz, r, o) {
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(WORLD - 1, Math.floor(cx + r)), z0 = Math.max(0, Math.floor(cz - r)), z1 = Math.min(WORLD - 1, Math.floor(cz + r));
    _found.length = 0;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const id = OCC[z * WORLD + x]; if (id && _found.indexOf(id) < 0) _found.push(id); }
    let total = 0; const r2 = r * r;
    for (let f = 0; f < _found.length; f++) {
      const s = STRUCTS[_found[f] - 1]; if (s.count <= 0) continue;
      const ax = Math.max(0, x0 - s.ox), bx = Math.min(s.sx - 1, x1 - s.ox), az = Math.max(0, z0 - s.oz), bz = Math.min(s.sz - 1, z1 - s.oz), ay = Math.max(0, Math.floor(cy - r) - s.oy), by = Math.min(s.sy - 1, Math.floor(cy + r) - s.oy);
      let n = 0;
      for (let y = ay; y <= by; y++) { const dy = s.oy + y + 0.5 - cy; for (let z = az; z <= bz; z++) { const dz = s.oz + z + 0.5 - cz; for (let x = ax; x <= bx; x++) { const dx = s.ox + x + 0.5 - cx; if (dx * dx + dy * dy + dz * dz <= r2 && removeBlock(s, (y * s.sz + z) * s.sx + x, 0)) n++; } } }
      if (n) { total += n; if (deferSet) deferSet.add(s); else checkSupport(s); }
    }
    if (total) addBlocks(total);
    if (!o || !o.noPeople) hitPeople(cx, cy, cz, r + 0.5, (o && o.dmg) || 1);
    return total;
  }
  function withDefer(fn) { deferSet = new Set(); fn(); const d = deferSet; deferSet = null; d.forEach(checkSupport); }
  function dist2(x, z) { const dx = x - pl.x, dz = z - pl.z; return dx * dx + dz * dz; }

  /* ---------- people ---------- */
  const NAMES = [
    ['Business Bob', 'Taxi Tina', 'Mayor Pickle', 'Hot Dog Hank', 'Selfie Sally', 'Coffee Carl', 'Jogging Jen', 'Pizza Pete', 'Banker Barb', 'Skater Sky', 'Dr. Noodle', 'Mailman Mo'],
    ['Snowy Joe', 'Mitten Mary', 'Skiing Stan', 'Chilly Billy', 'Frosty Fran', 'Yeti Fan Yan', 'Cocoa Coco', 'Sled Ned'],
    ['Sandy Andy', 'Cactus Carl', 'Dusty Rusty', 'Cowgirl Kate', 'Tumbleweed Ted', 'Sunny Bunny', 'Mummy Fan Dan', 'Camel Pam'],
    ['Explorer Ed', 'Banana Anna', 'Vine Vinny', 'Jungle Jim', 'Parrot Patty', 'Mango Margo', 'Monkey Mike', 'Leafy Lee'],
    ['Farmer Fred', 'Chicken Chuck', 'Moo Moo Sue', 'Tractor Tom', 'Piggy Peggy', 'Corn Cob Rob', 'Hay Day Mae', 'Egg Greg'],
    ['Surfer Sam', 'Sunny Sue', 'Lifeguard Lou', 'Ice Cream Jean', 'Crabby Abby', 'Floaty Flo', 'Sandy Mandy', 'Captain Finn']
  ];
  const SHIRTS = [[0x3a4a6a, 0xd0d4dc, 0xe03a3a, 0x3a6fd0, 0xffc83a], [0xe03a3a, 0x3a6fd0, 0x4fd88a, 0xb07af0], [0xd9a066, 0xa04a3a, 0xf2ead8, 0x3a6fd0], [0x8a9a4a, 0xc8b060, 0xff8a2a], [0x3a6fd0, 0xe03a3a, 0xf2ead8], [0xff5a7a, 0x3fb8ff, 0xffc83a, 0x4fd88a, 0xff8a2a]];
  const HATS = [0x33363c, 0xe03a3a, 0xc9a23a, 0x6b4a2b, 0xe8c84a, 0xffffff];
  const SKIN = [0xf2c9a0, 0xd9a070, 0xa8704a, 0x7a4a2a, 0xffdcb8];
  const PN = 150, people = [], PP = 7;
  const pmesh = new THREE.InstancedMesh(BOXG, new THREE.MeshLambertMaterial(), PN * PP); pmesh.frustumCulled = false; pmesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PN * PP * 3), 3); pmesh.instanceMatrix.array.fill(0); scene.add(pmesh);
  function findSpot(b, far) {
    for (let t = 0; t < 3000; t++) { const x = 10 + R() * (WORLD - 20), z = 10 + R() * (WORLD - 20), xi = x | 0, zi = z | 0; if (bioAt(xi, zi) !== b || hAt(xi, zi) < 4 || OCC[zi * WORLD + xi]) continue; if (far && dist2(x, z) < far * far) continue; return [x, z]; }
    return [255, 273];
  }
  function tagTex(p) {
    if (!p.tagC) { p.tagC = document.createElement('canvas'); p.tagC.width = 256; p.tagC.height = 72; p.tagT = new THREE.CanvasTexture(p.tagC); p.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: p.tagT, depthWrite: false, transparent: true })); p.tag.scale.set(3.4, 0.96, 1); p.tag.renderOrder = 3; scene.add(p.tag); }
    const g = p.tagC.getContext('2d'); g.clearRect(0, 0, 256, 72);
    g.font = '900 25px ui-rounded, "Arial Rounded MT Bold", Nunito, "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.min(250, g.measureText(p.name).width + 26);
    g.fillStyle = '#1b1630'; rr(g, 128 - w / 2, 22, w, 40, 10); g.fill(); g.fillStyle = '#fff8e0'; rr(g, 128 - w / 2 + 3, 25, w - 6, 34, 8); g.fill();
    g.fillStyle = '#1b1630'; g.fillText(p.name, 128, 43, 236);
    g.font = '18px sans-serif'; let h = ''; for (let i = 0; i < p.maxhp; i++) h += i < p.hp ? '❤️' : '🖤'; g.fillText(h, 128, 11);
    p.tagT.needsUpdate = true;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function spawnPerson(p, far) {
    const sp = findSpot(p.b, far); p.x = sp[0]; p.z = sp[1]; p.y = hAt(p.x | 0, p.z | 0); p.dir = R() * TAU; p.state = 0; p.maxhp = R() < 0.3 ? 3 : 2; p.hp = p.maxhp; p.t = R() * 5; p.stun = 0; p.frozen = 0; p.vy = 0; p.air = 0; p.spin = 0; p.flee = 0;
    p.name = NAMES[p.b][(R() * NAMES[p.b].length) | 0]; if (p.tagC) tagTex(p);
  }
  for (let i = 0; i < PN; i++) {
    const b = i < 45 ? 0 : 1 + ((i - 45) % 5), p = { i, b, tagC: null, vis: false, cols: [] };
    const sh = SHIRTS[b][(R() * SHIRTS[b].length) | 0], pants = [0x2a3a6a, 0x4a3a2a, 0x33363c, 0x3a6a8a][(R() * 4) | 0], sk = SKIN[(R() * SKIN.length) | 0], hat = HATS[(b + ((R() * 2) | 0)) % HATS.length];
    p.cols = [pants, pants, sh, sk, sh, sh, hat];
    const ca = pmesh.instanceColor.array, c = new THREE.Color(); p.cols.forEach((col, k) => { c.setHex(col); c.toArray(ca, (i * PP + k) * 3); });
    spawnPerson(p, 20); people.push(p);
  }
  const d0 = new THREE.Object3D(), d1 = new THREE.Object3D(), d2 = new THREE.Object3D(); d0.add(d1); d1.add(d2);
  const PART = [[-0.13, 0.6, 0, 0, -0.3, 0, 0.22, 0.6, 0.22], [0.13, 0.6, 0, 0, -0.3, 0, 0.22, 0.6, 0.22], [0, 0.9, 0, 0, 0, 0, 0.5, 0.6, 0.28], [0, 1.4, 0, 0, 0, 0, 0.42, 0.42, 0.42], [-0.34, 1.15, 0, 0, -0.25, 0, 0.16, 0.55, 0.16], [0.34, 1.15, 0, 0, -0.25, 0, 0.16, 0.55, 0.16], [0, 1.66, 0, 0, 0, 0, 0.48, 0.12, 0.48]];
  let sayT = 0;
  function hurtPerson(p, dmg) {
    if (p.state === 2 || p.hurtT > 0) return;
    p.hp -= (S.lvl >= 4 ? 2 : 1) * dmg; p.hurtT = 0.35;
    const dx = p.x - pl.x, dz = p.z - pl.z, d = Math.hypot(dx, dz) || 1;
    if (p.hp <= 0) {
      p.state = 2; p.vy = 26; p.air = 0.1; p.kx = dx / d * 7; p.kz = dz / d * 7; p.frozen = 0;
      sfx.whee(); if (S.mode === 'play') { S.people++; S.str++; S.score += 100; S.blocks += 10; hudDirty = true; popup('+1 💪', p.x, p.y + 2.5, p.z, 'str'); if (!S.won && S.blocks >= TARGET) win(); }
      if (p.tag) p.tag.visible = false;
    } else {
      p.stun = 0.4; p.flee = 6; p.kx = dx / d * 9; p.kz = dz / d * 9; p.vy = 8; p.air = 0.05; sfx.boing(); popup(['OUCH!', 'EEK!', 'YIKES!', 'OOF!', 'HEY!'][(R() * 5) | 0], p.x, p.y + 2.4, p.z, 'say'); if (p.tagC) tagTex(p);
      burst(p.x, p.y + 1.5, p.z, 0xffe680, 5, 0.6);
    }
  }
  function hitPeople(cx, cy, cz, r, dmg) {
    const r2 = r * r;
    for (const p of people) { if (p.state === 2) continue; const dx = p.x - cx, dz = p.z - cz; if (dx * dx + dz * dz < r2 && Math.abs(p.y + 1 - cy) < r + 1.5) hurtPerson(p, dmg); }
  }
  const puddles = [];
  function updatePeople(dt) {
    const a = pmesh.instanceMatrix.array; sayT -= dt;
    for (const p of people) {
      const dd = dist2(p.x, p.z), base = p.i * PP * 16;
      if (p.state === 3) { p.t -= dt; if (p.t <= 0) spawnPerson(p, 75); continue; }
      if (dd > 130 * 130) { if (p.vis) { for (let k = 0; k < PP; k++) a[base + k * 16] = a[base + k * 16 + 5] = a[base + k * 16 + 10] = 0; p.vis = false; if (p.tag) p.tag.visible = false; } continue; }
      p.vis = true; p.t += dt; if (p.hurtT > 0) p.hurtT -= dt;
      let moving = 0, panic = 0;
      if (p.state === 2) {
        p.vy -= 22 * dt; p.air += p.vy * dt; p.x += p.kx * dt; p.z += p.kz * dt; p.spin += dt * 14;
        if (p.vy < -4) { burst(p.x, p.y + p.air, p.z, [0xff5a7a, 0xffd23a, 0x4fd88a, 0x3fb8ff][(R() * 4) | 0], 16, 0.9); sfx.pop(); p.state = 3; p.t = 35 + R() * 20; for (let k = 0; k < PP; k++) a[base + k * 16] = a[base + k * 16 + 5] = a[base + k * 16 + 10] = 0; continue; }
      } else {
        if (p.air > 0 || p.vy > 0) { p.vy -= 30 * dt; p.air += p.vy * dt; p.x += p.kx * dt; p.z += p.kz * dt; if (p.air <= 0) { p.air = 0; p.vy = 0; } }
        if (p.frozen > 0) p.frozen -= dt;
        else if (p.stun > 0) p.stun -= dt;
        else {
          const near = S.mode === 'play' && dd < 17 * 17; if (near) p.flee = 2.5; let sp = 1.6;
          if (p.flee > 0) {
            p.flee -= dt; panic = 1; sp = 5.6; if (near) { const want = Math.atan2(p.x - pl.x, p.z - pl.z) + Math.sin(p.t * 3 + p.i) * 0.5; let df = want - p.dir; while (df > Math.PI) df -= TAU; while (df < -Math.PI) df += TAU; p.dir += df * Math.min(1, dt * 6); }
            if (near && sayT <= 0 && dd < 144 && R() < 0.05) { sayT = 1.6; popup(['RUN AWAY!', 'AAAH!', 'A MONSTER!', 'RUN AWAY!', 'HELP!', 'NOT AGAIN!'][(R() * 6) | 0], p.x, p.y + 2.6, p.z, 'say'); }
          } else if (R() < dt * 0.3) p.dir += (R() - 0.5) * 2.5;
          for (const u of puddles) if ((p.x - u.x) * (p.x - u.x) + (p.z - u.z) * (p.z - u.z) < u.r * u.r) sp *= 0.25;
          const nx = p.x + Math.sin(p.dir) * sp * dt, nz = p.z + Math.cos(p.dir) * sp * dt, fy = Math.round(p.y), lx = (nx + Math.sin(p.dir) * 0.5) | 0, lz = (nz + Math.cos(p.dir) * 0.5) | 0, nh = hAt(lx, lz);
          if (nh < 4 || nh > p.y + 2.5 || solid(lx, fy, lz) || solid(lx, fy + 1, lz) || nx < 6 || nz < 6 || nx > WORLD - 6 || nz > WORLD - 6) p.dir += (R() < 0.5 ? 1 : -1) * (1.2 + R());
          else { p.x = nx; p.z = nz; moving = 1; }
        }
        p.y += (hAt(p.x | 0, p.z | 0) - p.y) * Math.min(1, dt * 12);
      }
      /* draw */
      d0.position.set(p.x, p.y + p.air, p.z); d0.rotation.set(p.state === 2 ? p.spin : 0, p.dir, p.state === 2 ? p.spin * 0.7 : 0); d0.updateMatrix();
      const sw = Math.sin(p.t * (panic ? 16 : 7)) * (moving ? 0.8 : 0);
      for (let k = 0; k < PP; k++) {
        const q = PART[k]; d1.position.set(q[0], q[1], q[2]);
        let rx = 0, rz = 0; if (k < 2) rx = k ? -sw : sw; else if (k === 4 || k === 5) { if (panic || p.state === 2) { rx = Math.PI + Math.sin(p.t * 20 + k) * 0.4; rz = (k === 4 ? -1 : 1) * 0.3; } else rx = k === 4 ? -sw : sw; }
        d1.rotation.set(rx, 0, rz); d1.updateMatrix();
        d2.position.set(q[3], q[4], q[5]); d2.scale.set(q[6], q[7], q[8]); d2.updateMatrix();
        _pm.multiplyMatrices(d0.matrix, d1.matrix).multiply(d2.matrix).toArray(a, base + k * 16);
      }
      if (p.frozen > 0 && !p.ice) { p.ice = true; const ca = pmesh.instanceColor.array; for (let k = 0; k < PP; k++) { ca[(p.i * PP + k) * 3] = 0.6; ca[(p.i * PP + k) * 3 + 1] = 0.85; ca[(p.i * PP + k) * 3 + 2] = 1; } pmesh.instanceColor.needsUpdate = true; }
      else if (p.frozen <= 0 && p.ice) { p.ice = false; const ca = pmesh.instanceColor.array, c = new THREE.Color(); p.cols.forEach((col, k) => { c.setHex(col); c.toArray(ca, (p.i * PP + k) * 3); }); pmesh.instanceColor.needsUpdate = true; }
      if (p.state !== 2) { if (dd < 48 * 48) { if (!p.tagC) tagTex(p); p.tag.visible = true; p.tag.position.set(p.x, p.y + p.air + 2.5, p.z); } else if (p.tag) p.tag.visible = false; }
    }
    pmesh.instanceMatrix.needsUpdate = true;
    for (let i = puddles.length - 1; i >= 0; i--) { const u = puddles[i]; u.t -= dt; u.m.scale.set(u.r * Math.min(1, u.t), 1, u.r * Math.min(1, u.t)); if (u.t <= 0) { scene.remove(u.m); puddles.splice(i, 1); } }
  }

  /* ---------- effects ---------- */
  const ringGeo = new THREE.RingGeometry(0.82, 1, 40); ringGeo.rotateX(-Math.PI / 2);
  function ringFx(x, y, z, r0, r1, dur, col) { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.position.set(x, y + 0.15, z); scene.add(m); let t = 0; fx.push(dt => { t += dt; const k = Math.min(1, t / dur), r = r0 + (r1 - r0) * k; m.scale.set(r, 1, r); m.material.opacity = 1 - k * k; if (k >= 1) { scene.remove(m); m.material.dispose(); return false; } return true; }); }
  function glow(col, w, h, d, op) { const m = new THREE.Mesh(BOXG, new THREE.MeshBasicMaterial({ color: col, transparent: op !== undefined, opacity: op === undefined ? 1 : op })); m.scale.set(w, h, d); scene.add(m); return m; }
  function fade(m, dur) { let t = 0; m.material.transparent = true; fx.push(dt => { t += dt; m.material.opacity = 1 - t / dur; if (t >= dur) { scene.remove(m); m.material.dispose(); return false; } return true; }); }
  function beam(x0, y0, z0, x1, y1, z1, col, w, dur) { const m = glow(col, w, w, Math.hypot(x1 - x0, y1 - y0, z1 - z0)); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.lookAt(x1, y1, z1); fade(m, dur); }
  const pops = [], popsEl = $('pops'), _v = new THREE.Vector3();
  function popup(txt, x, y, z, cls) { if (pops.length > 16) { const o = pops.shift(); o.el.remove(); } const el = document.createElement('div'); el.className = 'pop outline ' + cls; el.textContent = txt; popsEl.appendChild(el); pops.push({ el, x, y, z, t: 0, dur: cls === 'boom' ? 2 : 1.1 }); }
  function updatePops(dt) { const w = window.innerWidth, h = window.innerHeight; for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t > p.dur) { p.el.remove(); pops.splice(i, 1); continue; } _v.set(p.x, p.y + p.t * 2.2, p.z).project(camera); const on = _v.z < 1; p.el.style.transform = 'translate(-50%,-50%) translate(' + ((_v.x * 0.5 + 0.5) * w).toFixed(0) + 'px,' + ((-_v.y * 0.5 + 0.5) * h).toFixed(0) + 'px)'; p.el.style.opacity = on ? Math.min(1, (p.dur - p.t) * 3) : 0; } }

  /* ---------- sound ---------- */
  let ac = null, muted = false, noiseBuf = null;
  function audioOn() { if (ac) { if (ac.state === 'suspended') ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; } catch (e) { ac = null; } }
  function tone(f0, f1, dur, type, vol, delay) { if (!ac || muted) return; const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02); }
  function noise(dur, freq, vol) { if (!ac || muted) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t); s.stop(t + dur + 0.02); }
  let lastSmash = 0;
  const sfx = {
    smash(hit) { const n = performance.now(); if (n - lastSmash < 70) return; lastSmash = n; if (hit) { noise(0.22, 900, 0.5); tone(140, 45, 0.18, 'sine', 0.5); } else tone(300, 120, 0.1, 'triangle', 0.12); },
    rumble(d) { noise(d, 260, 0.7); tone(70, 30, d, 'sine', 0.4); },
    boing() { tone(260, 620, 0.16, 'square', 0.1); }, whee() { tone(400, 1700, 0.55, 'sine', 0.16); }, pop() { tone(900, 300, 0.09, 'triangle', 0.2); noise(0.08, 3000, 0.2); },
    level() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.22, 'square', 0.12, i * 0.09)); },
    cheer() { [784, 988, 1175].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.14, i * 0.07)); },
    win() { [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, f, i === 7 ? 0.8 : 0.2, 'square', 0.13, i * 0.17)); },
    spec() { tone(200, 900, 0.35, 'sawtooth', 0.12); }, zap() { tone(1400, 200, 0.2, 'sawtooth', 0.1); noise(0.15, 5000, 0.15); }, boom() { noise(0.6, 500, 0.8); tone(100, 30, 0.5, 'sine', 0.6); }
  };

  /* ---------- special moves: one per monster ---------- */
  const fwd = () => [Math.sin(pl.face), Math.cos(pl.face)];
  const SPECIAL = {
    magno(k) {
      const T = 2.6; let t = 0, acc = 0, rt = 0; pl.lock = T; pull = pl;
      fx.push(dt => {
        t += dt; acc += dt; rt -= dt; pull = pl;
        if (rt <= 0) { rt = 0.22; ringFx(pl.x, pl.y + 0.5, pl.z, 13 * k, 1, 0.4, 0x35c8ff); tone(160 + t * 120, 240 + t * 120, 0.2, 'sawtooth', 0.07); }
        for (const p of people) { if (p.state > 1) continue; const dx = pl.x - p.x, dz = pl.z - p.z, d = Math.hypot(dx, dz); if (d < 30 * k) { p.stun = 0.3; p.x += dx / d * 15 * dt; p.z += dz / d * 15 * dt; if (d < 2.4) hurtPerson(p, 9); } }
        while (acc > 0.04) { acc -= 0.04; for (let i = 0; i < 3; i++) { const a = R() * TAU, r = 2.5 + R() * 8.5 * k; smashSphere(pl.x + Math.cos(a) * r, pl.y + R() * 13 * k, pl.z + Math.sin(a) * r, 1.6, { noPeople: 1 }); } }
        if (t >= T) { pull = null; ringFx(pl.x, pl.y, pl.z, 1, 9, 0.4, 0xffffff); sfx.boom(); return false; } return true;
      });
    },
    frost(k) {
      pl.lock = 0.5; ringFx(pl.x, pl.y, pl.z, 1, 15 * k, 0.5, 0xbfeaff);
      for (const p of people) if (p.state < 2 && dist2(p.x, p.z) < 225 * k * k) p.frozen = 4.5;
      for (let i = 0; i < 4; i++) {
        const a = pl.face + i * Math.PI / 2, dx = Math.sin(a), dz = Math.cos(a), x0 = pl.x, z0 = pl.z, y0 = pl.y, s = 2.2 * k, m = glow(0xbfeaff, s, s, s * 1.3), m2 = glow(0x7fc4f0, s * 0.6, s * 0.6, s * 3, 0.8); let t = 0; m.rotation.y = m2.rotation.y = a;
        fx.push(dt => { t += dt; const d = 1 + t / 0.6 * 18 * k, x = x0 + dx * d, z = z0 + dz * d; m.position.set(x, y0 + 1.6, z); m2.position.set(x - dx * s * 1.8, y0 + 1.6, z - dz * s * 1.8); smashSphere(x, y0 + 1.7, z, 2.6 * k, { dmg: 9 }); if (t >= 0.6) { scene.remove(m); scene.remove(m2); burst(x, y0 + 1.6, z, 0xbfeaff, 24, 1.2); sfx.pop(); return false; } return true; });
      }
    },
    peepers(k) {
      pl.lock = 1.3; let shots = 0, acc = 0.1; const used = new Set();
      fx.push(dt => {
        acc += dt;
        while (acc >= 0.1 && shots < 13) {
          acc -= 0.1; shots++; let tx, ty, tz, ok = false;
          for (const p of people) { if (p.state < 2 && !used.has(p) && dist2(p.x, p.z) < 900 && used.size < 6) { used.add(p); tx = p.x; ty = p.y + 1; tz = p.z; ok = true; break; } }
          for (let tr = 0; tr < 14 && !ok; tr++) { const a = R() * TAU, r = 4 + R() * 22 * k, x = (pl.x + Math.cos(a) * r) | 0, z = (pl.z + Math.sin(a) * r) | 0; if (x < 0 || z < 0 || x >= WORLD || z >= WORLD) continue; const id = OCC[z * WORLD + x]; if (!id) continue; const s = STRUCTS[id - 1]; if (s.count < 4) continue; for (let q = 0; q < 6; q++) { const y = (R() * Math.min(s.sy, 34)) | 0; if (solid(x, s.oy + y, z)) { tx = x + 0.5; ty = s.oy + y + 0.5; tz = z + 0.5; ok = true; break; } } }
          if (!ok) { const a = R() * TAU, r = 6 + R() * 10; tx = pl.x + Math.cos(a) * r; tz = pl.z + Math.sin(a) * r; ty = hAt(tx | 0, tz | 0) + 1; }
          beam(pl.x, pl.y + 2 * pl.m.scale, pl.z, tx, ty, tz, shots % 2 ? 0xd070ff : 0xfff27a, 0.35, 0.2); smashSphere(tx, ty, tz, 2.7 * k, { dmg: 9 }); burst(tx, ty, tz, 0xd070ff, 8, 1); sfx.zap();
        }
        return shots < 13;
      });
    },
    zap(k) { const f = fwd(); pl.dash = { t: 0.45, dx: f[0], dz: f[1], k }; sfx.zap(); sfx.spec(); },
    chomp(k) { pl.rolling = 4.5; pl.rk = k; },
    cookie(k) {
      const f = fwd(), cx = pl.x + f[0] * 9, cz = pl.z + f[1] * 9;
      for (let i = 0; i < 10; i++) {
        let tx = cx + (R() - 0.5) * 30 * k, tz = cz + (R() - 0.5) * 30 * k;
        for (let tr = 0; tr < 8; tr++) { const x = cx + (R() - 0.5) * 34 * k, z = cz + (R() - 0.5) * 34 * k; if (x > 1 && z > 1 && x < WORLD - 1 && z < WORLD - 1 && OCC[(z | 0) * WORLD + (x | 0)] && STRUCTS[OCC[(z | 0) * WORLD + (x | 0)] - 1].count > 3) { tx = x; tz = z; break; } }
        const gy = hAt(tx | 0, tz | 0), s = 1.9 * k, m = glow(0x4a2a1a, s, s, s), tr = glow(0xff9a30, s * 0.5, s * 3, s * 0.5, 0.6); let t = -i * 0.16, y = gy + 60;
        m.visible = tr.visible = false;
        fx.push(dt => { t += dt; if (t < 0) return true; m.visible = tr.visible = true; y -= 85 * dt; m.position.set(tx, y, tz); m.rotation.x += dt * 6; tr.position.set(tx, y + s * 2, tz); if (y < gy + 45) smashSphere(tx, y, tz, 2.3 * k, { noPeople: 1 }); if (y <= gy + 1) { smashSphere(tx, gy + 1.5, tz, 3.8 * k, { dmg: 9 }); ringFx(tx, gy, tz, 1, 6 * k, 0.4, 0xff9a30); burst(tx, gy + 1, tz, 0x5a3320, 14, 1.2); scene.remove(m); scene.remove(tr); cam.shake = Math.max(cam.shake, 0.4); sfx.boom(); return false; } return true; });
      }
    },
    rune(k) {
      pl.lock = 0.5; const x0 = pl.x, z0 = pl.z, y0 = pl.y, Rm = 18 * k; let t = 0; cam.shake = 1; sfx.rumble(1.4); ringFx(x0, y0, z0, 1, Rm, 1.1, 0x9dff2a); ringFx(x0, y0, z0, 0.5, Rm * 0.8, 1.1, 0xd8ff80);
      fx.push(dt => {
        t += dt; const r = Math.min(1, t / 1.1) * Rm, n = Math.max(6, Math.ceil(TAU * r / 1.7)), off = R();
        withDefer(() => { for (let i = 0; i < n; i++) { const a = (i + off) / n * TAU, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (x < 1 || z < 1 || x > WORLD - 2 || z > WORLD - 2) continue; smashSphere(x, hAt(x | 0, z | 0) + 1.3, z, 1.9, { dmg: 9 }); if (R() < 0.12) burst(x, hAt(x | 0, z | 0) + 0.5, z, 0x9dff2a, 2, 0.8); } });
        cam.shake = Math.max(cam.shake, 0.5); return t < 1.1;
      });
    },
    snap(k) {
      const T = 1.0, L = 12 * k; pl.lock = T; let t = 0; const piv = new THREE.Group(), tg = new THREE.Mesh(BOXG, new THREE.MeshBasicMaterial({ color: 0xff6ab8 })), tip = new THREE.Mesh(BOXG, new THREE.MeshBasicMaterial({ color: 0xd8ff40 }));
      tg.scale.set(0.5, 0.35, L); tg.position.z = L / 2; tip.scale.set(1, 0.7, 1); tip.position.z = L; piv.add(tg); piv.add(tip); scene.add(piv); const a0 = pl.face; sfx.spec();
      fx.push(dt => {
        t += dt; const a = a0 + t / T * TAU * 1.5; piv.position.set(pl.x, pl.y + 1.5 * pl.m.scale, pl.z); piv.rotation.y = a;
        withDefer(() => { for (let d = 2; d <= L; d += 1.5) { const x = pl.x + Math.sin(a) * d, z = pl.z + Math.cos(a) * d; smashSphere(x, pl.y + 1.5, z, 1.8, { dmg: 9 }); if (d > 3) smashSphere(x, pl.y + 4.6, z, 1.7, { noPeople: 1 }); } });
        if (t >= T) { scene.remove(piv); return false; } return true;
      });
    },
    gloop(k) {
      pl.lock = 0.3; sfx.spec();
      for (let i = 0; i < 7; i++) {
        const a = pl.face + (i - 3) * 0.3, d = (9 + (i % 3) * 5) * k, x0 = pl.x, z0 = pl.z, y0 = pl.y + 2, tx = Math.max(3, Math.min(WORLD - 3, x0 + Math.sin(a) * d)), tz = Math.max(3, Math.min(WORLD - 3, z0 + Math.cos(a) * d)), gy = hAt(tx | 0, tz | 0), s = 1.3 * k, m = glow(0x8aff20, s, s, s); let t = -i * 0.07; m.visible = false;
        fx.push(dt => {
          t += dt; if (t < 0) return true; m.visible = true; const u = Math.min(1, t / 0.75); m.position.set(x0 + (tx - x0) * u, y0 + (gy - y0) * u + Math.sin(u * Math.PI) * 9, z0 + (tz - z0) * u); m.rotation.x += dt * 8;
          if (u >= 1) { scene.remove(m); withDefer(() => { smashSphere(tx, gy + 1.6, tz, 3.6 * k, { dmg: 9 }); smashSphere(tx, gy + 5.5, tz, 2.8 * k, { noPeople: 1 }); }); burst(tx, gy + 1, tz, 0x8aff20, 22, 1.1); sfx.pop(); noise(0.3, 700, 0.4);
            const pm = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.12, 14), new THREE.MeshBasicMaterial({ color: 0x7ae018, transparent: true, opacity: 0.75 })); pm.position.set(tx, gy + 0.1, tz); scene.add(pm); puddles.push({ x: tx, z: tz, r: 4 * k, t: 7, m: pm }); return false; }
          return true;
        });
      }
    },
    gate(k) { const f = fwd(); pl.jump = { t: 0, T: 0.95, x0: pl.x, z0: pl.z, dx: f[0] * 10, dz: f[1] * 10, k }; tone(200, 800, 0.5, 'square', 0.1); }
  };
  function doSpecial() {
    if (S.mode !== 'play' || pl.specT > 0 || pl.lock > 0 || pl.dash || pl.jump || pl.rolling > 0) return;
    pl.specT = 5; const k = 1 + 0.12 * (S.lvl - 1); sfx.spec(); popup(S.def.special.toUpperCase() + '!', pl.x, pl.y + 3.5, pl.z, 'boom'); SPECIAL[S.def.id](k);
  }
  function doSmash() {
    if (S.mode !== 'play' || pl.smashT > 0 || pl.lock > 0 || pl.jump || pl.dash) return;
    pl.smashT = 0.26; pl.lunge = 1;
    const r = 1.75 + 0.38 * (S.lvl - 1) + Math.min(S.str, 50) * 0.015, f = fwd(), cx = pl.x + f[0] * (0.7 + r * 0.55), cz = pl.z + f[1] * (0.7 + r * 0.55), cy = pl.y + 0.6 + r * 0.55;
    const n = smashSphere(cx, cy, cz, r); sfx.smash(n > 0);
    if (n) { cam.shake = Math.max(cam.shake, 0.15); burst(cx, cy, cz, 0xffffff, 3, 0.7); }
  }

  /* ---------- player ---------- */
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.8, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; scene.add(shadow); shadow.visible = false;
  function setModel() { if (pl.m) scene.remove(pl.m.root); pl.m = buildMonster(S.def, S.lvl); scene.add(pl.m.root); }
  function walkable(x, z) { return x > 3 && z > 3 && x < WORLD - 3 && z < WORLD - 3 && hAt(x | 0, z | 0) >= WATER; }
  function blocked(x, z) {
    if (!walkable(x, z)) return true;
    const fy = Math.round(pl.y), e = 0.4;
    for (let dy = 0; dy < 2; dy++) if (solid((x - e) | 0, fy + dy, (z - e) | 0) || solid((x + e) | 0, fy + dy, (z - e) | 0) || solid((x - e) | 0, fy + dy, (z + e) | 0) || solid((x + e) | 0, fy + dy, (z + e) | 0)) return true;
    return false;
  }
  const keys = {}, inp = { x: 0, y: 0, smash: false, jx: 0, jy: 0 };
  function updatePlayer(dt) {
    pl.smashT -= dt; pl.specT -= dt; if (pl.lock > 0) pl.lock -= dt; pl.lunge = Math.max(0, pl.lunge - dt * 5);
    let ix = inp.jx + (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), iy = inp.jy + (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
    const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
    if (keys.KeyQ) cam.yaw += dt * 1.8; if (keys.KeyE) cam.yaw -= dt * 1.8;
    const fx_ = -Math.sin(cam.yaw), fz_ = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    let mx = fx_ * iy + rx * ix, mz = fz_ * iy + rz * ix; pl.mv = 0;
    if (pl.dash) {
      const d = pl.dash, ox = pl.x, oz = pl.z; d.t -= dt; const nx = pl.x + d.dx * 72 * dt, nz = pl.z + d.dz * 72 * dt;
      if (walkable(nx, nz)) { pl.x = nx; pl.z = nz; } else d.t = 0;
      pl.y = hAt(pl.x | 0, pl.z | 0); withDefer(() => { smashSphere(pl.x, pl.y + 1.6, pl.z, 2.8 * d.k, { dmg: 9 }); smashSphere((pl.x + ox) / 2, pl.y + 1.6, (pl.z + oz) / 2, 2.8 * d.k, { dmg: 9 }); });
      beam(ox + (R() - 0.5), pl.y + 1 + R() * 1.5, oz + (R() - 0.5), pl.x + (R() - 0.5), pl.y + 1 + R() * 1.5, pl.z + (R() - 0.5), R() < 0.5 ? 0xffd640 : 0xffffff, 0.5, 0.45);
      if (d.t <= 0) { pl.dash = null; ringFx(pl.x, pl.y, pl.z, 1, 7, 0.35, 0xffd640); sfx.boom(); smashSphere(pl.x, pl.y + 1.5, pl.z, 3.6 * d.k, { dmg: 9 }); cam.shake = 0.6; }
    } else if (pl.jump) {
      const j = pl.jump; j.t += dt; const u = Math.min(1, j.t / j.T), nx = j.x0 + j.dx * u, nz = j.z0 + j.dz * u;
      if (walkable(nx, nz)) { pl.x = nx; pl.z = nz; } pl.y = hAt(pl.x | 0, pl.z | 0); pl.air = Math.sin(u * Math.PI) * 17;
      if (u >= 1) { pl.jump = null; pl.air = 0; const k = j.k; withDefer(() => { smashSphere(pl.x, pl.y + 2, pl.z, 6.2 * k, { dmg: 9 }); smashSphere(pl.x, pl.y + 8, pl.z, 4.6 * k, { noPeople: 1 }); }); hitPeople(pl.x, pl.y + 1, pl.z, 11 * k, 9); ringFx(pl.x, pl.y, pl.z, 1, 13 * k, 0.5, 0x7dff3a); ringFx(pl.x, pl.y, pl.z, 1, 8 * k, 0.35, 0xffffff); burst(pl.x, pl.y + 1, pl.z, 0x8a8a70, 30, 1.4); cam.shake = 1.2; sfx.boom(); sfx.rumble(0.8); }
    } else if (pl.lock <= 0 && (mx || mz)) {
      const roll = pl.rolling > 0, sp = (8.6 + S.lvl * 0.5 + Math.min(S.str, 40) * 0.04) * (roll ? 2 : 1);
      pl.face = Math.atan2(mx, mz); pl.mv = Math.min(1, il);
      const nx = pl.x + mx * sp * dt, nz = pl.z + mz * sp * dt;
      if (roll) { if (walkable(nx, pl.z)) pl.x = nx; if (walkable(pl.x, nz)) pl.z = nz; }
      else {
        let hit = false;
        if (!blocked(nx, pl.z)) pl.x = nx; else hit = true;
        if (!blocked(pl.x, nz)) pl.z = nz; else hit = true;
        if (hit && S.lvl >= 4) { const f = fwd(); const n = smashSphere(pl.x + f[0] * 1.2, pl.y + 1.4, pl.z + f[1] * 1.2, 1.9); if (n) sfx.smash(true); }
      }
    }
    if (pl.rolling > 0) { pl.rolling -= dt; const f = fwd(), k = pl.rk; withDefer(() => smashSphere(pl.x + f[0] * 0.8, pl.y + 1.4 * k, pl.z + f[1] * 0.8, 2.5 * k, { dmg: 9 })); if (R() < 0.3) sfx.smash(true); if (pl.rolling <= 0) { /* make sure we are not stuck */ smashSphere(pl.x, pl.y + 1.4, pl.z, 2.6); } }
    if (!pl.jump && !pl.dash) { pl.y += (hAt(pl.x | 0, pl.z | 0) - pl.y) * Math.min(1, dt * 14); if (pl.lock <= 0 && pl.rolling <= 0 && blocked(pl.x, pl.z) && walkable(pl.x, pl.z)) smashSphere(pl.x, pl.y + 1.2, pl.z, 1.6, { noPeople: 1 }); }
    if (inp.smash || keys.Space) doSmash();
    /* model */
    const m = pl.m, t = S.t; m.root.position.set(pl.x, pl.y + pl.air, pl.z);
    let df = pl.face - m.root.rotation.y; while (df > Math.PI) df -= TAU; while (df < -Math.PI) df += TAU; m.root.rotation.y += df * Math.min(1, dt * 16);
    if (pl.dash) m.root.rotation.y = pl.face;
    S.def.anim(m.parts, t, pl.mv, pl);
    const sq = pl.lunge; m.body.position.z = sq * 0.55; m.body.scale.set(1 + sq * 0.18, 1 - sq * 0.18, 1 + sq * 0.18); m.body.rotation.x = sq * 0.35 + (pl.jump ? -pl.jump.t * 7 : 0);
    m.extras.forEach((e, i) => { const a = t * 2.4 + i * TAU / m.extras.length; e.position.set(Math.cos(a) * 1.15, 1 + Math.sin(t * 3 + i) * 0.4, Math.sin(a) * 1.15); e.rotation.y = t * 3; });
    shadow.position.set(pl.x, hAt(pl.x | 0, pl.z | 0) + 0.06, pl.z); const ss = m.scale * Math.max(0.4, 1 - pl.air / 30); shadow.scale.set(ss, ss, ss);
  }
  function levelUp() {
    S.lvl++; setModel(); hudDirty = true; sfx.level(); cam.shake = 0.5;
    banner('LEVEL UP!', TITLES[S.lvl - 1] + S.def.name); ringFx(pl.x, pl.y, pl.z, 1, 10, 0.7, S.def.color); ringFx(pl.x, pl.y + 1, pl.z, 1, 6, 0.5, 0xffffff); burst(pl.x, pl.y + 2, pl.z, S.def.color, 40, 1.3); burst(pl.x, pl.y + 2, pl.z, 0xffd23a, 20, 1.3);
  }
  function win() {
    S.won = true; sfx.win(); banner('YOU WIN!', '5 skyscrapers smashed!'); let t = 0;
    fx.push(dt => { t += dt; if (R() < dt * 9) { const a = R() * TAU, r = 5 + R() * 14; burst(pl.x + Math.cos(a) * r, pl.y + 8 + R() * 12, pl.z + Math.sin(a) * r, [0xff5a7a, 0xffd23a, 0x4fd88a, 0x3fb8ff, 0xb07af0][(R() * 5) | 0], 26, 1.2); sfx.pop(); } return t < 9; });
    setTimeout(() => { if (!S.won || S.mode !== 'play') return; S.mode = 'won'; $('winImg').src = S.def.img; const mins = Math.floor(S.time / 60), secs = Math.floor(S.time % 60); $('winStats').innerHTML = '<b>' + TITLES[S.lvl - 1] + S.def.name + '</b> smashed it all!<br>🧱 ' + S.blocks.toLocaleString() + ' blocks smashed<br>🏃 ' + S.people + ' people sent flying<br>⭐ ' + S.score.toLocaleString() + ' points in ' + mins + ':' + (secs < 10 ? '0' : '') + secs; $('win').classList.add('on'); }, 2600);
  }

  /* ---------- HUD ---------- */
  let hudDirty = true, toastT = 0, lastBio = -1, bioT = 0;
  const towersEl = $('towers'), twFill = []; for (let i = 0; i < 5; i++) { const d = document.createElement('div'); d.className = 'tw'; const f = document.createElement('i'); d.appendChild(f); towersEl.appendChild(d); twFill.push(f); }
  function banner(a, b) { const el = $('banner'); el.innerHTML = a + '<small>' + b + '</small>'; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); toastT = 2.4; }
  function updateHud(dt) {
    if (hudDirty) {
      hudDirty = false; $('scoreN').textContent = S.score.toLocaleString(); $('whoName').textContent = TITLES[S.lvl - 1] + S.def.name; $('whoLvl').innerHTML = '★'.repeat(S.lvl) + '<span style="opacity:.3">' + '★'.repeat(5 - S.lvl) + '</span> LEVEL ' + S.lvl; $('whoStr').textContent = '💪 Strength ' + S.str;
      const per = TARGET / 5; for (let i = 0; i < 5; i++) { const f = Math.max(0, Math.min(1, (S.blocks - i * per) / per)); twFill[i].style.height = (f * 100) + '%'; twFill[i].parentNode.classList.toggle('full', f >= 1); }
      $('meterTxt').textContent = S.won ? 'You did it! Keep smashing!' : 'Smash 5 skyscrapers\' worth!';
    }
    const cd = Math.max(0, pl.specT) / 5; $('specCD').style.transform = 'scaleY(' + cd + ')'; $('bSpec').classList.toggle('ready', cd <= 0);
    $('miniDot').style.left = (pl.x / WORLD * 100) + '%'; $('miniDot').style.top = (pl.z / WORLD * 100) + '%';
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
    const b = bioAt(pl.x | 0, pl.z | 0);
    if (b !== lastBio) { bioT += dt; if (bioT > 0.7) { lastBio = b; bioT = 0; toast(['🏙️ ', '🏔️ ', '🏜️ ', '🌴 ', '🚜 ', '🏖️ '][b] + BIOME_NAMES[b]); } } else bioT = 0;
    popT -= dt; if (popAcc > 0 && popT <= 0) { popup('+' + popAcc, popPos[0], popPos[1] + 1, popPos[2], 'pts'); popAcc = 0; popT = 0.3; }
  }
  (function miniMap() {
    const g = $('miniC').getContext('2d'), im = g.createImageData(256, 256), d = im.data;
    for (let i = 0; i < TW * TW; i++) { const w = H[i] <= WATER; d[i * 4] = w ? 56 : GCOL[i * 3]; d[i * 4 + 1] = w ? 168 : GCOL[i * 3 + 1]; d[i * 4 + 2] = w ? 240 : GCOL[i * 3 + 2]; d[i * 4 + 3] = 255; }
    STRUCTS.forEach(s => { if (s.total < 120) return; for (let z = s.oz >> 1; z <= (s.oz + s.sz) >> 1; z++) for (let x = s.ox >> 1; x <= (s.ox + s.sx) >> 1; x++) { const k = (z * TW + x) * 4; d[k] *= 0.55; d[k + 1] *= 0.55; d[k + 2] *= 0.6; } });
    g.putImageData(im, 0, 0);
    const lab = [[256, 256, 0], [256, 95, 1], [435, 215, 2], [95, 370, 3], [90, 205, 4], [300, 445, 5]]; lab.forEach(l => { const s = document.createElement('span'); s.className = 'outline'; s.textContent = BIOME_NAMES[l[2]]; s.style.left = (l[0] / WORLD * 100) + '%'; s.style.top = (l[1] / WORLD * 100) + '%'; $('mini').appendChild(s); });
    $('mini').addEventListener('pointerdown', e => { e.stopPropagation(); $('mini').classList.toggle('big'); });
  })();

  /* ---------- menu / flow ---------- */
  const grid = $('grid');
  MONSTERS.forEach(def => { const b = document.createElement('button'); b.className = 'card block'; b.innerHTML = '<img src="' + def.img + '" alt="' + def.name + '"><h3>' + def.name + '</h3><div>' + def.icon + ' ' + def.special + '</div>'; b.title = def.blurb; b.addEventListener('click', () => start(def)); grid.appendChild(b); });
  function showMenu() { S.mode = 'menu'; $('menu').classList.add('on'); $('win').classList.remove('on'); $('hud').classList.remove('on'); if (pl.m) pl.m.root.visible = false; shadow.visible = false; $('mini').classList.remove('big'); }
  function start(def) {
    audioOn(); resetWorld(); fx.length = 0; pull = null; puddles.forEach(u => scene.remove(u.m)); puddles.length = 0; pops.forEach(o => o.el.remove()); pops.length = 0; people.forEach(p => spawnPerson(p, 0));
    Object.assign(S, { mode: 'play', def, lvl: 1, str: 0, blocks: 0, score: 0, people: 0, won: false, time: 0 });
    Object.assign(pl, { x: 255, z: 273, y: 5, face: Math.PI, smashT: 0, specT: 1, lock: 0, rolling: 0, dash: null, jump: null, air: 0 });
    people.forEach(p => { if (dist2(p.x, p.z) < 400) spawnPerson(p, 25); });
    cam.yaw = 0; setModel(); shadow.visible = true; lastBio = B_CITY; hudDirty = true; popAcc = 0;
    $('whoImg').src = def.img; $('specIcon').textContent = def.icon; $('specName').textContent = def.special.toUpperCase();
    $('menu').classList.remove('on'); $('win').classList.remove('on'); $('hud').classList.add('on'); $('hint').style.opacity = 1; setTimeout(() => { $('hint').style.opacity = 0; }, 9000);
    banner('SMASH!', def.icon + ' ' + def.blurb); sfx.level();
  }
  $('bKeep').addEventListener('click', () => { S.mode = 'play'; $('win').classList.remove('on'); hudDirty = true; });
  $('bAgain').addEventListener('click', showMenu); $('bHome').addEventListener('click', showMenu);
  $('bSound').addEventListener('click', () => { muted = !muted; $('bSound').textContent = muted ? '🔇' : '🔊'; audioOn(); });

  /* ---------- input ---------- */
  window.addEventListener('keydown', e => { if (e.repeat) { if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault(); return; } keys[e.code] = true; if (S.mode === 'play') { if (e.code === 'KeyF' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Enter' || e.code === 'KeyX') doSpecial(); if (e.code === 'KeyM') $('mini').classList.toggle('big'); if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault(); } });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; inp.smash = false; });
  const joy = $('joy'), joyK = $('joyK'); let joyId = null, joyC = [0, 0], rotId = null, rotX = 0;
  function setTouch() { document.body.classList.add('touch'); }
  canvas.addEventListener('pointerdown', e => {
    audioOn(); if (S.mode !== 'play') return; $('mini').classList.remove('big');
    if (e.pointerType === 'mouse') { if (e.button === 0) inp.smash = true; else if (e.button === 2) { rotId = e.pointerId; rotX = e.clientX; } return; }
    setTouch();
    if (e.clientX < window.innerWidth * 0.5 && joyId === null) { joyId = e.pointerId; joyC = [e.clientX, e.clientY]; joy.style.left = (e.clientX - 68) + 'px'; joy.style.top = (e.clientY - 68) + 'px'; joy.style.bottom = 'auto'; }
    else if (rotId === null) { rotId = e.pointerId; rotX = e.clientX; }
  });
  window.addEventListener('pointermove', e => {
    if (e.pointerId === joyId) { let dx = e.clientX - joyC[0], dy = e.clientY - joyC[1]; const d = Math.hypot(dx, dy), m = 52; if (d > m) { dx *= m / d; dy *= m / d; } joyK.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; inp.jx = dx / m; inp.jy = -dy / m; if (Math.hypot(inp.jx, inp.jy) < 0.18) inp.jx = inp.jy = 0; }
    else if (e.pointerId === rotId) { cam.yaw -= (e.clientX - rotX) * 0.006; rotX = e.clientX; }
  });
  function pup(e) { if (e.pointerId === joyId) { joyId = null; inp.jx = inp.jy = 0; joyK.style.transform = ''; } if (e.pointerId === rotId) rotId = null; if (e.pointerType === 'mouse' && e.button === 0) inp.smash = false; }
  window.addEventListener('pointerup', pup); window.addEventListener('pointercancel', pup);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  const bs = $('bSmash'), bp = $('bSpec');
  bs.addEventListener('pointerdown', e => { e.preventDefault(); audioOn(); inp.smash = true; bs.classList.add('down'); if (e.pointerType !== 'mouse') setTouch(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => bs.addEventListener(n, () => { inp.smash = false; bs.classList.remove('down'); }));
  bp.addEventListener('pointerdown', e => { e.preventDefault(); audioOn(); doSpecial(); if (e.pointerType !== 'mouse') setTouch(); });
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) setTouch();

  /* ---------- main loop ---------- */
  let last = performance.now(), menuA = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000); last = now; S.t += dt; dBudget = 240;
    if (S.mode === 'play') { S.time += dt; updatePlayer(dt); }
    for (let i = fx.length - 1; i >= 0; i--) if (!fx[i](dt)) fx.splice(i, 1);
    updateCollapse(dt); updatePeople(dt); updateDebris(dt);
    CHM.forEach(c => { if (c && c.dirty) { c.dirty = false; c.mesh.instanceMatrix.needsUpdate = true; } });
    /* camera */
    let tx, ty, tz, dist, pitch = 0.82;
    if (S.mode === 'menu') { menuA += dt * 0.07; tx = 255; ty = 22; tz = 255; dist = 95; cam.yaw = menuA; pitch = 0.5; pl.x = 255; pl.z = 255; }
    else { tx = pl.x; ty = pl.y + 1.6 + pl.air * 0.6; tz = pl.z; dist = 15.5 + S.lvl * 1.5 + pl.air * 0.5; }
    const k = Math.min(1, dt * 7); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k;
    cam.shake = Math.max(0, cam.shake - dt * 2.2); const sh = cam.shake * cam.shake * 0.9;
    camera.position.set(cam.x + Math.sin(cam.yaw) * Math.cos(pitch) * dist + (R() - 0.5) * sh, cam.y + Math.sin(pitch) * dist + (R() - 0.5) * sh, cam.z + Math.cos(cam.yaw) * Math.cos(pitch) * dist);
    camera.lookAt(cam.x, cam.y, cam.z); camera.updateMatrixWorld(); _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(_pm);
    if (S.mode === 'menu') HOLE.value.set(0, 0, -1, -1);
    else {
      const bw = renderer.domElement.width, bh = renderer.domElement.height, py = pl.y + 1.3 + pl.air, cp = camera.position, dx = cp.x - pl.x, dy = cp.y - py, dz = cp.z - pl.z, dl = Math.hypot(dx, dy, dz) || 1;
      _v.set(pl.x, py, pl.z).project(camera); const hx = (_v.x * 0.5 + 0.5) * bw, hy = (_v.y * 0.5 + 0.5) * bh;
      _v.set(pl.x + dx / dl * 1.6, py + dy / dl * 1.6, pl.z + dz / dl * 1.6).project(camera); const hz = _v.z * 0.5 + 0.5;
      _v.set(pl.x + dx * 0.55, py + dy * 0.55, pl.z + dz * 0.55).project(camera);
      HOLE.value.set(hx, hy, hz, _v.z * 0.5 + 0.5); HOLER.value = bh * 0.2;
    }
    CHM.forEach(c => { if (c) c.mesh.visible = frustum.intersectsSphere(c.sphere) && Math.hypot(c.sphere.center.x - cam.x, c.sphere.center.z - cam.z) < 270; });
    water.position.y = WATER + 0.6 + Math.sin(S.t * 1.3) * 0.08;
    clouds.forEach(c => { c.position.x += dt * 1.2; if (c.position.x > WORLD + 150) c.position.x = -150; });
    if (S.mode !== 'menu') { updateHud(dt); updatePops(dt); }
    renderer.render(scene, camera);
  }
  showMenu(); $('load').style.display = 'none';
  requestAnimationFrame(frame);
})();
