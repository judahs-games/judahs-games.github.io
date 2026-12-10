'use strict';
/* The 10 monsters: blocky models built from boxes, inspired by Judah and Mike's art. Front of every model faces +Z. */
const BOXG = new THREE.BoxGeometry(1, 1, 1);
const _mats = {};
function mat(col, glow) { const k = col + (glow ? 'g' : ''); return _mats[k] || (_mats[k] = glow ? new THREE.MeshBasicMaterial({ color: col }) : new THREE.MeshLambertMaterial({ color: col })); }
function P(par, w, h, d, col, x, y, z, o) { const m = new THREE.Mesh(BOXG, mat(col, o && o.glow)); m.scale.set(w, h, d); m.position.set(x, y, z); if (o && o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]); par.add(m); return m; }
function Gp(par, x, y, z) { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); par.add(g); return g; }

const MONSTERS = [
  {
    id: 'magno', name: 'Magno-Bot', color: 0x35c8ff, special: 'Mega Magnet', icon: '🧲', blurb: 'Pulls everything in close!',
    build(g) {
      const ball = Gp(g, 0, 0.6, 0); P(ball, 1, 1, 1, 0xb9bec6, 0, 0, 0); P(ball, 1.04, 0.28, 1.04, 0xd32f2f, 0, 0, 0, { rot: [0, 0, 0.6] }); P(ball, 0.3, 0.3, 0.1, 0x35c8ff, 0, 0, 0.5, { glow: 1 });
      P(g, 0.26, 0.3, 0.26, 0x33363c, 0, 1.2, 0);
      const head = Gp(g, 0, 1.68, 0); P(head, 1.3, 0.7, 0.7, 0x9aa0a8, 0, 0, 0); P(head, 0.34, 0.18, 0.06, 0x35c8ff, -0.3, 0.1, 0.36, { glow: 1 }); P(head, 0.34, 0.18, 0.06, 0x35c8ff, 0.3, 0.1, 0.36, { glow: 1 });
      P(head, 0.6, 0.2, 0.06, 0x35c8ff, 0, -0.18, 0.36, { glow: 1 }); for (let i = -1; i <= 1; i++) P(head, 0.05, 0.2, 0.07, 0x33363c, i * 0.15, -0.18, 0.36);
      P(head, 0.5, 0.2, 0.5, 0x33363c, 0, 0.45, 0); P(head, 0.06, 0.3, 0.06, 0x33363c, 0, 0.7, 0); P(head, 0.18, 0.18, 0.18, 0x35c8ff, 0, 0.9, 0, { glow: 1 });
      const mag = (par, x, y, s) => { const m = Gp(par, x, y, 0); P(m, 0.18, 0.56, 0.22, 0xd32f2f, 0, 0, 0); for (const v of [-1, 1]) { P(m, 0.3, 0.18, 0.22, 0xd32f2f, s * 0.2, v * 0.19, 0); P(m, 0.14, 0.18, 0.22, 0xdfe3ea, s * 0.42, v * 0.19, 0); } return m; };
      const mags = [mag(head, -0.85, 0, -1), mag(head, 0.85, 0, 1)];
      for (const s of [-1, 1]) { P(g, 0.5, 0.1, 0.1, 0x33363c, s * 0.75, 0.8, 0); mags.push(mag(g, s * 1.1, 0.8, s)); }
      return { ball, head, mags };
    },
    anim(p, t, mv) { p.ball.rotation.x += mv * 0.2; p.head.rotation.y = Math.sin(t * 2) * 0.15; p.mags.forEach((m, i) => m.rotation.x = Math.sin(t * 5 + i) * 0.3); }
  },
  {
    id: 'frost', name: 'Frostfist', color: 0x7fe0ff, special: 'Four-Fist Fury', icon: '🧊', blurb: 'Four giant ice punches!',
    build(g) {
      const body = Gp(g, 0, 1.15, 0); P(body, 0.95, 0.95, 0.7, 0x9fdcff, 0, 0, 0, { rot: [0, 0, Math.PI / 4] }); P(body, 0.7, 0.7, 0.78, 0xc8eeff, 0, 0.05, 0, { rot: [0, 0, Math.PI / 4] });
      for (let i = -2; i <= 2; i++) P(body, 0.16, 0.5 - Math.abs(i) * 0.08, 0.16, 0xe8f8ff, i * 0.2, 0.62 - Math.abs(i) * 0.1, 0);
      P(body, 0.26, 0.1, 0.06, 0x00d0ff, -0.24, 0.12, 0.4, { glow: 1, rot: [0, 0, -0.35] }); P(body, 0.26, 0.1, 0.06, 0x00d0ff, 0.24, 0.12, 0.4, { glow: 1, rot: [0, 0, 0.35] }); P(body, 0.4, 0.08, 0.06, 0x00d0ff, 0, -0.15, 0.4, { glow: 1, rot: [0, 0, 0.2] });
      const arms = [];
      for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const a = Gp(body, sx * 0.6, sy * 0.3, 0); P(a, 0.5, 0.24, 0.24, 0x7fc4f0, sx * 0.25, 0, 0); P(a, 0.24, 0.5, 0.24, 0x7fc4f0, sx * 0.5, 0.22, 0); P(a, 0.42, 0.42, 0.42, 0xb8e8ff, sx * 0.5, 0.6, 0); arms.push(a); }
      return { body, arms };
    },
    anim(p, t) { p.body.position.y = 1.15 + Math.sin(t * 3) * 0.08; p.arms.forEach((a, i) => a.rotation.z = Math.sin(t * 4 + i * 1.5) * 0.18); }
  },
  {
    id: 'peepers', name: 'Peepers', color: 0xb070e0, special: 'Eyeball Lasers', icon: '👁️', blurb: 'Zaps lasers from every eye!',
    build(g) {
      const top = Gp(g, 0, 1.35, 0); P(top, 1.2, 0.3, 1.1, 0x7a8a3a, 0, 0, 0); P(top, 0.9, 0.3, 0.85, 0x7a4a8a, 0, 0.28, 0); P(top, 0.55, 0.25, 0.5, 0x7a8a3a, 0, 0.52, 0);
      const eye = (x, y, z, s) => { P(top, s, s, s, 0xf2e3a0, x, y, z); P(top, s * 0.45, s * 0.45, 0.05, 0x8a3ad0, x, y, z + s / 2, { glow: 1 }); };
      eye(0, 0.72, 0.1, 0.34); eye(-0.33, 0.42, 0.36, 0.26); eye(0.33, 0.42, 0.36, 0.26); eye(0, 0.34, 0.45, 0.24); eye(-0.55, 0.12, 0.42, 0.24); eye(0.55, 0.12, 0.42, 0.24); eye(-0.2, 0.08, 0.52, 0.2); eye(0.2, 0.08, 0.52, 0.2);
      for (let i = -3; i <= 3; i++) P(top, 0.14, 0.18, 0.14, 0xf2e3a0, i * 0.17, -0.22, 0.48, { rot: [0, 0, Math.PI / 4] });
      const jaw = Gp(g, 0, 0.82, 0); P(jaw, 1.15, 0.26, 1.05, 0x7a4a8a, 0, 0, 0); P(jaw, 0.8, 0.12, 0.5, 0xb05a9a, 0, 0.14, 0.1);
      for (let i = -3; i <= 3; i++) P(jaw, 0.14, 0.18, 0.14, 0xf2e3a0, i * 0.17, 0.16, 0.48, { rot: [0, 0, Math.PI / 4] });
      const legs = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, l = Gp(g, Math.cos(a) * 0.3, 0.7, Math.sin(a) * 0.3); P(l, 0.14, 0.5, 0.14, i % 2 ? 0x7a8a3a : 0x8a5a8a, Math.cos(a) * 0.15, -0.25, Math.sin(a) * 0.15); P(l, 0.2, 0.12, 0.2, 0xf2e3a0, Math.cos(a) * 0.3, -0.58, Math.sin(a) * 0.3); legs.push(l); }
      return { top, jaw, legs };
    },
    anim(p, t, mv) { p.top.position.y = 1.35 + Math.abs(Math.sin(t * 3)) * 0.14; p.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 12 + i * 2) * 0.4 * mv); }
  },
  {
    id: 'zap', name: 'Cool Bolt', color: 0xffd640, special: 'Lightning Dash', icon: '⚡', blurb: 'Zooms through anything!',
    build(g) {
      const b = Gp(g, 0, 0.1, 0), Y = 0xffd640;
      P(b, 0.42, 0.6, 0.3, Y, -0.2, 0.3, 0, { glow: 1, rot: [0, 0, -0.3] }); P(b, 0.7, 0.34, 0.32, Y, 0, 0.7, 0, { glow: 1 }); P(b, 0.9, 0.7, 0.34, 0xffe680, 0.05, 1.15, 0, { glow: 1, rot: [0, 0, -0.25] }); P(b, 0.4, 0.6, 0.3, Y, 0.38, 1.75, 0, { glow: 1, rot: [0, 0, -0.45] });
      P(b, 0.3, 0.14, 0.3, 0xfff2a0, -0.45, 0.75, 0, { glow: 1 }); P(b, 0.3, 0.14, 0.3, 0xfff2a0, 0.5, 0.6, 0, { glow: 1 });
      P(b, 0.36, 0.14, 0.08, 0x222226, -0.14, 1.28, 0.2); P(b, 0.36, 0.14, 0.08, 0x222226, 0.3, 1.24, 0.2); P(b, 0.9, 0.04, 0.06, 0xd0d0d8, 0.08, 1.32, 0.2);
      P(b, 0.4, 0.14, 0.06, 0xffffff, 0.08, 0.96, 0.2); P(b, 0.3, 0.06, 0.07, 0xd0405a, 0.08, 0.92, 0.2);
      return { b };
    },
    anim(p, t) { p.b.position.y = 0.2 + Math.sin(t * 6) * 0.1; p.b.rotation.z = Math.sin(t * 9) * 0.06; }
  },
  {
    id: 'chomp', name: 'Chomp-O', color: 0xd040d0, special: 'Roll and Chomp', icon: '🦷', blurb: 'Rolls like a wheel of teeth!',
    build(g) {
      const spin = Gp(g, 0, 1.05, 0), ring = Gp(spin, 0, 0, 0);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P(ring, 0.5, 0.34, 0.45, i % 2 ? 0xa02ab0 : 0xc23ac8, Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0, { rot: [0, 0, a + Math.PI / 2] }); if (i % 2) P(ring, 0.14, 0.26, 0.14, 0xf2c070, Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0, { rot: [0, 0, a - Math.PI / 2] }); }
      P(ring, 0.5, 0.5, 0.3, 0xf2dca0, 0, 0.5, 0.05); P(ring, 0.5, 0.5, 0.3, 0xf2dca0, 0, -0.5, 0.05);
      for (const s of [-1, 1]) { P(ring, 0.36, 0.36, 0.2, 0xffb020, s * 0.62, 0.6, 0.25, { glow: 1 }); P(ring, 0.07, 0.26, 0.22, 0x301010, s * 0.62, 0.6, 0.27); }
      return { spin, ring };
    },
    anim(p, t, mv, st) { if (st.rolling) { p.spin.rotation.y = Math.PI / 2; p.ring.rotation.z -= 0.45; } else { p.spin.rotation.y = 0; p.ring.rotation.z = Math.sin(t * 3) * 0.12; p.spin.position.y = 1.05 + Math.abs(Math.sin(t * 5)) * 0.15 * mv; } }
  },
  {
    id: 'cookie', name: 'Cookie Comet', color: 0xff9a30, special: 'Choco-Chip Meteors', icon: '🍪', blurb: 'Rains giant chocolate chips!',
    build(g) {
      const b = Gp(g, 0, 0.95, 0), C = 0xd9963a;
      P(b, 1.3, 1.1, 1.2, C, 0, 0, 0); P(b, 1.1, 0.25, 1.0, 0xe8b050, 0, 0.62, 0);
      for (const [x, z] of [[-0.4, 0.3], [0.3, 0.35], [0, -0.2], [0.45, -0.3], [-0.4, -0.35]]) P(b, 0.22, 0.2, 0.22, 0x4a2a1a, x, 0.82, z);
      P(b, 1.36, 0.16, 1.26, 0x5a3320, 0, 0.42, 0); for (let i = -3; i <= 3; i++) P(b, 0.12, 0.2 + ((i * 7 + 21) % 3) * 0.12, 0.08, 0x5a3320, i * 0.19, 0.26, 0.62);
      P(b, 0.6, 0.5, 0.08, 0xffb020, 0, -0.1, 0.62, { glow: 1 }); P(b, 0.1, 0.42, 0.1, 0x301010, 0, -0.1, 0.64);
      const tail = []; for (let i = 0; i < 4; i++) tail.push(P(b, 0.9 - i * 0.2, 0.8 - i * 0.18, 0.25, i % 2 ? 0x8a3ad0 : 0xc050f0, 0, 0, -0.7 - i * 0.28, { glow: 1 }));
      return { b, tail };
    },
    anim(p, t) { p.b.position.y = 1.0 + Math.sin(t * 3.5) * 0.12; p.tail.forEach((m, i) => m.rotation.z = t * 3 + i * 0.6); }
  },
  {
    id: 'rune', name: 'Rune Rock', color: 0x9dff2a, special: 'Earthquake Stomp', icon: '🪨', blurb: 'Shakes the whole ground!',
    build(g) {
      const S = 0x3a5a3a, L = 0x9dff2a;
      P(g, 0.5, 0.8, 0.45, 0x466a46, 0, 0.4, 0);
      const head = Gp(g, 0, 1.4, 0); P(head, 1.5, 1.3, 0.8, S, 0, 0, 0); P(head, 1.3, 1.45, 0.7, 0x2f4a30, 0, 0, 0);
      for (const s of [-1, 1]) { P(head, 0.1, 0.9, 0.06, L, s * 0.52, 0.05, 0.42, { glow: 1 }); P(head, 0.36, 0.08, 0.06, L, s * 0.34, -0.38, 0.42, { glow: 1 }); P(head, 0.3, 0.3, 0.05, L, s * 0.26, -0.12, 0.42, { glow: 1 }); P(head, 0.14, 0.14, 0.06, S, s * 0.26, -0.12, 0.43); P(head, 0.22, 0.08, 0.06, L, s * 0.18, 0.4, 0.42, { glow: 1, rot: [0, 0, s * 0.7] }); }
      for (let i = -2; i <= 2; i++) P(head, 0.16, 0.07, 0.06, L, i * 0.14, -0.52 + (i % 2 ? 0.05 : 0), 0.42, { glow: 1, rot: [0, 0, i % 2 ? 0.6 : -0.6] });
      const arms = []; for (const s of [-1, 1]) { const a = Gp(g, s * 0.3, 0.7, 0); P(a, 0.4, 0.07, 0.07, L, s * 0.25, 0, 0, { glow: 1 }); P(a, 0.07, 0.3, 0.07, L, s * 0.45, 0.15, 0, { glow: 1 }); P(a, 0.4, 0.07, 0.07, L, s * 0.65, 0.3, 0, { glow: 1 }); P(a, 0.24, 0.24, 0.12, L, s * 0.9, 0.42, 0, { glow: 1 }); arms.push(a); }
      return { head, arms };
    },
    anim(p, t, mv) { p.head.rotation.z = Math.sin(t * 4) * 0.06 * (1 + mv); p.arms.forEach((a, i) => a.rotation.z = Math.sin(t * 5 + i * 3) * 0.35); }
  },
  {
    id: 'snap', name: 'Snapdragon', color: 0x7ad63a, special: 'Tongue Twister', icon: '🌱', blurb: 'Whips its tongue all around!',
    build(g) {
      const G1 = 0x4a8a2a, G2 = 0x5fa832;
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; P(g, 0.14, 0.14, 0.6, 0x7a6a2a, Math.cos(a) * 0.3, 0.07, Math.sin(a) * 0.3, { rot: [0, -a + Math.PI / 2, 0] }); }
      const leaves = []; for (const s of [-1, 1]) { leaves.push(P(g, 0.8, 0.08, 0.4, G2, s * 0.55, 0.45, 0, { rot: [0, 0, s * 0.5] })); leaves.push(P(g, 0.6, 0.08, 0.35, 0x6ab83a, s * 0.4, 0.3, -0.3, { rot: [0.3, 0, s * 0.3] })); }
      P(g, 0.3, 0.5, 0.3, G1, 0, 0.35, 0); P(g, 0.3, 0.5, 0.3, G2, 0, 0.75, -0.15); P(g, 0.3, 0.45, 0.3, G1, 0, 1.15, -0.1);
      for (let i = 0; i < 3; i++) P(g, 0.1, 0.1, 0.22, 0xf2c070, 0, 0.45 + i * 0.35, -0.35);
      const head = Gp(g, 0, 1.5, 0.15), up = Gp(head, 0, 0.1, -0.2), lo = Gp(head, 0, -0.08, -0.2);
      P(up, 0.75, 0.38, 1.0, 0xc8323a, 0, 0.19, 0.5); P(up, 0.5, 0.12, 0.6, 0xe05a3a, 0, 0.42, 0.5); P(up, 0.12, 0.12, 0.06, 0xd8ff40, -0.2, 0.3, 1.0, { glow: 1 }); P(up, 0.12, 0.12, 0.06, 0xd8ff40, 0.2, 0.3, 1.0, { glow: 1 });
      P(lo, 0.7, 0.22, 0.95, 0xa82a34, 0, -0.11, 0.48); P(lo, 0.3, 0.08, 0.9, 0xe060b0, 0, 0.03, 0.75);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { P(up, 0.1, 0.2, 0.1, 0xf2e3b0, s * 0.3, -0.08, 0.25 + i * 0.22); P(lo, 0.1, 0.16, 0.1, 0xf2e3b0, s * 0.28, 0.06, 0.36 + i * 0.2); }
      return { head, up, lo, leaves };
    },
    anim(p, t, mv) { p.up.rotation.x = -0.25 - Math.abs(Math.sin(t * 4)) * 0.3; p.lo.rotation.x = 0.1 + Math.abs(Math.sin(t * 4)) * 0.15; p.head.rotation.y = Math.sin(t * 2) * 0.2; }
  },
  {
    id: 'gloop', name: 'Gloop', color: 0x8aff20, special: 'Slime Bombs', icon: '🟢', blurb: 'Throws big gooey slime bombs!',
    build(g) {
      const D = 0x3a5a1a, M = 0x4a7020, L = 0x9dff2a;
      const legs = []; for (const s of [-1, 1]) { const l = Gp(g, s * 0.3, 0.75, 0); P(l, 0.24, 0.75, 0.24, D, 0, -0.38, 0); P(l, 0.3, 0.08, 0.34, L, 0, -0.72, 0.03, { glow: 1 }); legs.push(l); }
      const body = Gp(g, 0, 1.0, 0); P(body, 1.0, 0.5, 0.6, M, 0, 0, 0); P(body, 0.7, 0.2, 0.55, D, 0, -0.3, 0); for (const s of [-1, 1]) { P(body, 0.22, 0.4, 0.5, M, s * 0.5, 0.35, 0); P(body, 0.14, 0.22, 0.4, D, s * 0.54, 0.62, 0); }
      P(body, 0.22, 0.3, 0.22, M, 0, 0.38, 0);
      const head = Gp(body, 0, 0.82, 0); P(head, 0.6, 0.55, 0.5, M, 0, 0, 0); P(head, 1.9, 0.12, 0.7, D, 0, 0.12, -0.05); P(head, 1.5, 0.1, 0.55, M, 0, 0.22, -0.05);
      for (const s of [-1, 1]) { P(head, 0.14, 0.2, 0.14, D, s * 0.25, 0.4, 0); P(head, 0.1, 0.16, 0.08, L, s * 0.85, 0, 0.2, { glow: 1 }); }
      P(head, 0.16, 0.16, 0.06, L, 0, 0.15, 0.26, { glow: 1 }); P(head, 0.16, 0.16, 0.06, L, -0.16, -0.02, 0.26, { glow: 1 }); P(head, 0.16, 0.16, 0.06, L, 0.16, -0.02, 0.26, { glow: 1 }); P(head, 0.34, 0.1, 0.06, L, 0, -0.18, 0.26, { glow: 1 });
      const arms = []; for (const s of [-1, 1]) { const a = Gp(body, s * 0.5, 0.05, 0); P(a, 0.1, 0.6, 0.1, D, s * 0.2, -0.3, 0, { rot: [0, 0, s * 0.4] }); P(a, 0.3, 0.3, 0.3, M, s * 0.34, -0.66, 0); P(a, 0.12, 0.14, 0.12, L, s * 0.34, -0.86, 0, { glow: 1 }); arms.push(a); }
      return { legs, arms, head };
    },
    anim(p, t, mv) { p.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 11 + i * Math.PI) * 0.6 * mv); p.arms.forEach((a, i) => a.rotation.x = Math.sin(t * 11 + i * Math.PI + 1) * 0.5 * mv); p.head.rotation.z = Math.sin(t * 3) * 0.08; }
  },
  {
    id: 'gate', name: 'Stone Gate', color: 0x7dff3a, special: 'Mega Jump Slam', icon: '🗿', blurb: 'Jumps sky-high and SLAMS down!',
    build(g) {
      const S = 0x5a5a4a, S2 = 0x6a6a55, L = 0x7dff3a;
      const legs = []; for (const s of [-1, 1]) { const l = Gp(g, s * 0.35, 0.5, 0); P(l, 0.36, 0.5, 0.4, S, 0, -0.25, 0); legs.push(l); }
      const b = Gp(g, 0, 1.3, 0);
      P(b, 1.4, 0.36, 0.5, S2, 0, 0.62, 0); P(b, 1.4, 0.3, 0.5, S, 0, -0.65, 0); P(b, 0.34, 1.0, 0.5, S, -0.53, 0, 0); P(b, 0.34, 1.0, 0.5, S2, 0.53, 0, 0);
      P(b, 0.74, 0.06, 0.3, L, 0, 0.42, 0, { glow: 1 }); P(b, 0.74, 0.06, 0.3, L, 0, -0.48, 0, { glow: 1 }); P(b, 0.06, 0.9, 0.3, L, -0.35, 0, 0, { glow: 1 }); P(b, 0.06, 0.9, 0.3, L, 0.35, 0, 0, { glow: 1 });
      P(b, 0.2, 0.08, 0.06, L, -0.5, 0.64, 0.26, { glow: 1, rot: [0, 0, -0.5] }); P(b, 0.2, 0.08, 0.06, L, 0.5, 0.64, 0.26, { glow: 1, rot: [0, 0, 0.5] }); P(b, 0.2, 0.3, 0.18, 0x3fbf3a, 0, -0.6, 0.24);
      const arms = []; for (const s of [-1, 1]) { const a = Gp(b, s * 0.7, -0.3, 0); P(a, 0.4, 0.2, 0.3, S, s * 0.2, 0, 0); P(a, 0.2, 0.9, 0.3, S2, s * 0.42, 0.36, 0); P(a, 0.3, 0.2, 0.3, S, s * 0.37, 0.86, 0); P(a, 0.05, 0.7, 0.32, L, s * 0.31, 0.4, 0, { glow: 1 }); arms.push(a); }
      return { legs, arms, b };
    },
    anim(p, t, mv) { p.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 10 + i * Math.PI) * 0.6 * mv); p.arms.forEach((a, i) => a.rotation.x = Math.sin(t * 10 + i * Math.PI) * 0.3 * mv); p.b.position.y = 1.3 + Math.abs(Math.sin(t * 10)) * 0.08 * mv; }
  }
];
MONSTERS.forEach((m, i) => m.img = 'img/m' + (i + 1) + '.jpg');
const TITLES = ['', 'Super ', 'Mega ', 'Ultra ', 'Legendary '];

/* Build a monster at a given level. Higher levels are bigger and gain power gear. */
function buildMonster(def, lvl) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const parts = def.build(body);
  const box = new THREE.Box3().setFromObject(body), top = box.max.y, extras = [];
  if (lvl >= 2) for (let i = 0; i < (lvl >= 5 ? 6 : 3); i++) { const o = P(root, 0.18, 0.18, 0.18, lvl >= 5 ? 0xffd640 : def.color, 0, 0, 0, { glow: 1 }); extras.push(o); }
  if (lvl >= 3) for (const s of [-1, 1]) { P(body, 0.14, 0.4, 0.14, 0xf2e3b0, s * 0.3, top + 0.12, -0.1, { rot: [0, 0, -s * 0.4] }); P(body, 0.1, 0.22, 0.1, 0xffffff, s * 0.42, top + 0.34, -0.1, { rot: [0, 0, -s * 0.7] }); }
  if (lvl >= 4) { const c = lvl >= 5 ? 0xffd640 : 0xdfe3ea, cr = Gp(body, 0, top + 0.2, 0); P(cr, 0.6, 0.12, 0.6, c, 0, 0, 0, { glow: lvl >= 5 }); for (const [x, z] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24], [0, 0.26]]) P(cr, 0.12, 0.26, 0.12, c, x, 0.16, z, { glow: lvl >= 5 }); P(cr, 0.12, 0.12, 0.12, 0xff3a5a, 0, 0.1, 0.32, { glow: 1 }); }
  /* silhouette that shows through walls so a young player never loses the monster */
  const ghostMat = new THREE.MeshBasicMaterial({ color: def.color, depthFunc: THREE.GreaterDepth, depthWrite: false });
  const ms = []; body.traverse(o => { if (o.isMesh) ms.push(o); });
  ms.forEach(m => { m.renderOrder = 2; const gh = new THREE.Mesh(BOXG, ghostMat); gh.position.copy(m.position); gh.rotation.copy(m.rotation); gh.scale.copy(m.scale); gh.renderOrder = 1; m.parent.add(gh); });
  const s = 1 + 0.17 * (lvl - 1); root.scale.set(s, s, s);
  return { root, body, parts, extras, top, scale: s };
}
