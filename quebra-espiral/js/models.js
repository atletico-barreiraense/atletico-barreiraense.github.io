/* Geometrias e texturas, todas feitas por código. */
(function () {
  const T = THREE, TAU = Math.PI * 2;
  const col = c => new T.Color(c);

  /* Junta peças [geometria, cor, posição, rotação, escala] numa só, com a cor em cada vértice. */
  function merge(parts) {
    const P = [], N = [], C = [], m = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3();
    for (const [geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo, sc = Array.isArray(s) ? s : [s, s, s];
      m.compose(v.set(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...sc));
      nm.getNormalMatrix(m);
      const pos = g.attributes.position, nor = g.attributes.normal, own = g.attributes.color, base = col(color);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m); P.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
        if (own) C.push(own.getX(i) * base.r, own.getY(i) * base.g, own.getZ(i) * base.b); else C.push(base.r, base.g, base.b);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    return g;
  }

  // Alisa as normais só onde a dobra é suave, para manter as quinas vivas.
  function crease(g, deg) {
    const pos = g.attributes.position, n = pos.count, lim = Math.cos(deg * Math.PI / 180);
    const f = [], map = new Map(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), out = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
      f.push(b.clone().sub(a).cross(c.clone().sub(a)));
    }
    const key = i => [pos.getX(i), pos.getY(i), pos.getZ(i)].map(x => Math.round(x * 2000)).join();
    for (let i = 0; i < n; i++) { const k = key(i); if (!map.has(k)) map.set(k, []); map.get(k).push((i / 3) | 0); }
    for (let i = 0; i < n; i++) {
      const me = f[(i / 3) | 0], u = me.clone().normalize(), s = new T.Vector3();
      for (const j of map.get(key(i))) if (f[j].lengthSq() > 1e-14 && u.dot(b.copy(f[j]).normalize()) > lim) s.add(f[j]);
      if (s.lengthSq() < 1e-14) s.copy(u);
      s.normalize().toArray(out, i * 3);
    }
    g.setAttribute('normal', new T.BufferAttribute(out, 3));
    return g;
  }

  /* Um pedaço de piso: bordas chanfradas, friso no topo e sombra assada perto do eixo. */
  function sector(shape, h, danger) {
    const half = Math.PI / shape.S, r0 = 0.62, bev = 0.045, gap = 0.028;
    const sh = new T.Shape(), n = Math.max(6, Math.round(half * 2 / 0.1));
    const lim = r => half - (gap + bev) / r;
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1, R = shape.r(u * half) - bev, a = u * lim(R);
      sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R);
    }
    const m = Math.max(3, n >> 1);
    for (let i = 0; i <= m; i++) { const a = (1 - i / m * 2) * lim(r0 + bev), R = r0 + bev; sh.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
    let g = new T.ExtrudeGeometry(sh, { depth: h - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, steps: 1 });
    g.rotateX(-Math.PI / 2); g.translate(0, -h + bev, 0);
    g = crease(g.index ? g.toNonIndexed() : g, 34);
    const pos = g.attributes.position, c = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getZ(i)), y = pos.getY(i);
      const k = (0.62 + 0.38 * Math.min(1, (r - r0) / 0.75)) * (y > -0.06 ? 1 : 0.8 + 0.2 * (y + h) / h);
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    if (!danger) return merge([[g, '#ffffff'], [frieze(shape, half), '#ffffff']]);
    // cravos metálicos nos pedaços pretos
    const stud = new T.ConeGeometry(0.075, 0.13, 6), parts = [[g, '#2a2533'], [frieze(shape, half), '#c22a45']];
    const cnt = Math.max(2, Math.round(half * 2 / 0.36));
    for (let i = 0; i < cnt; i++) for (const R of [1.12, 1.86]) {
      const a = ((i + 0.5) / cnt * 2 - 1) * half * 0.86;
      parts.push([stud, '#ff5a5a', [Math.cos(a) * R, 0.055, -Math.sin(a) * R]]);
    }
    return merge(parts);
  }
  function frieze(shape, half) { // friso claro que acompanha a borda
    const n = 14, P = [], w = 0.05, at = (u, off) => { const a = u * (half - 0.1), R = shape.r(u * half) - 0.2 - off; return [Math.cos(a) * R, 0.004, -Math.sin(a) * R]; };
    for (let i = 0; i < n; i++) {
      const u = i / n * 2 - 1, v = (i + 1) / n * 2 - 1, a = at(u, 0), b = at(v, 0), c = at(u, w), d = at(v, w);
      P.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); }
    const c = new Float32Array(P.length).fill(1.35);
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    return g;
  }

  /* ---------- Bolas: cada textura é uma função da direção na esfera ---------- */
  const PHI = (1 + Math.sqrt(5)) / 2, ico = [];
  for (const a of [-1, 1]) for (const b of [-PHI, PHI]) ico.push([0, a, b], [a, b, 0], [b, 0, a]);
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const PENT = ico.map(norm), HEX = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    if (d(PENT[i], PENT[j]) > 0.4 && d(PENT[i], PENT[k]) > 0.4 && d(PENT[j], PENT[k]) > 0.4) HEX.push(norm([0, 1, 2].map(q => PENT[i][q] + PENT[j][q] + PENT[k][q])));
  }
  const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
    const L = (a, b, t) => a + (b - a) * t, h = (i, j, k) => hash(X + i, Y + j, Z + k);
    return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
  }
  const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;
  const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
  const football = (pent, hexa, seam) => (x, y, z) => {
    let a = -9, b = -9, kind = 0;
    PENT.forEach(p => { const s = dot(p, x, y, z) / 2.327; if (s > a) { b = a; a = s; kind = 1; } else if (s > b) b = s; });
    HEX.forEach(p => { const s = dot(p, x, y, z) / 2.267; if (s > a) { b = a; a = s; kind = 0; } else if (s > b) b = s; });
    return mix(seam, kind ? pent : hexa, (a - b) * 160 - 0.6);
  };
  const SKINS = [
    { id: 'atletico', name: 'Atlético', price: 0, main: '#3fb4ee', fn: football(hex('#2aa5e6'), hex('#ffffff'), hex('#0d3a55')), rough: 0.32 },
    { id: 'classica', name: 'Pelada', price: 80, main: '#f4f4f4', fn: football(hex('#1c1c22'), hex('#ffffff'), hex('#6c6c74')), rough: 0.4 },
    { id: 'basquete', name: 'Basquete', price: 150, main: '#f07a22', rough: 0.75,
      fn: (x, y, z) => { const l = Math.min(Math.abs(x), Math.abs(y), Math.abs(Math.hypot(x - 0.95 * Math.sign(x), y) - 0.62)); return mix([38, 20, 14], mix(hex('#e8691a'), hex('#ff8f35'), noise(x * 40, y * 40, z * 40)), (l - 0.018) * 70); } },
    { id: 'melancia', name: 'Melancia', price: 250, main: '#4cb944', rough: 0.35,
      fn: (x, y, z) => { const a = Math.atan2(z, x), s = Math.sin(a * 8 + (fbm(x * 4, y * 4, z * 4) - 0.5) * 7); return mix(hex('#8bdc5c'), hex('#1c6b2e'), s * 2.4 + 0.3); } },
    { id: 'olho', name: 'Olhão', price: 400, main: '#ffffff', rough: 0.12, face: true,
      fn: (x, y, z) => { const r = Math.acos(Math.max(-1, Math.min(1, z))); if (r < 0.27) return [16, 12, 24]; if (r < 0.62) return mix(hex('#7b2ff2'), hex('#ff5fb0'), (r - 0.27) * 2.2 + noise(Math.atan2(y, x) * 7, 1, 3) * 0.5); const v = Math.abs(fbm(x * 3 + 5, y * 3, z * 3) - 0.5); return mix([235, 90, 90], [255, 250, 245], v * 45 - (r - 1) * 1.4 + 0.4); } },
    { id: 'planeta', name: 'Planeta', price: 600, main: '#2f7fe0', rough: 0.5,
      fn: (x, y, z) => { const n = fbm(x * 2.3 + 9, y * 2.3, z * 2.3), c = fbm(x * 3 + 2, y * 6, z * 3 + 7); let o = n > 0.52 ? mix(hex('#58b84a'), hex('#d9b36a'), (n - 0.55) * 9) : mix(hex('#1550b0'), hex('#35a7ef'), n * 1.9); if (Math.abs(y) > 0.86) o = [245, 250, 255]; return mix(o, [255, 255, 255], (c - 0.56) * 9); } },
    { id: 'globo', name: 'Discoteca', price: 900, main: '#dfe6f5', rough: 0.14, metal: 1,
      fn: (x, y, z) => { const la = Math.asin(y) / Math.PI * 16, rows = Math.max(3, Math.round(Math.cos(Math.floor(la + 0.5) / 16 * Math.PI) * 30)), lo = (Math.atan2(z, x) / TAU + 0.5) * rows; const e = Math.min(0.5 - Math.abs(la - Math.round(la)), 0.5 - Math.abs(lo - Math.floor(lo) - 0.5)); const k = hash(Math.round(la), Math.floor(lo), 1); return e < 0.07 ? [40, 44, 60] : mix(mix([150, 165, 200], [255, 255, 255], k), k > 0.7 ? [255, 130, 210] : [110, 220, 255], k > 0.7 || k < 0.2 ? 0.55 : 0); } },
    { id: 'magma', name: 'Magma', price: 1400, main: '#ff6a1a', rough: 0.8, glow: true,
      fn: (x, y, z) => { const n = Math.abs(fbm(x * 3.2, y * 3.2, z * 3.2) - 0.48) * 14; return mix(mix([255, 235, 120], [255, 90, 10], n * 1.6), [34, 22, 26], n - 0.35); } },
  ];
  const texCache = {};
  function ballTexture(s) {
    if (texCache[s.id]) return texCache[s.id];
    const W = 512, Hh = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    const cx = cv.getContext('2d'), im = cx.createImageData(W, Hh);
    for (let j = 0; j < Hh; j++) {
      const th = (j + 0.5) / Hh * Math.PI, y = Math.cos(th), st = Math.sin(th);
      for (let i = 0; i < W; i++) {
        const ph = (i + 0.5) / W * TAU, c = s.fn(-Math.cos(ph) * st, y, Math.sin(ph) * st), k = (j * W + i) * 4;
        im.data[k] = c[0]; im.data[k + 1] = c[1]; im.data[k + 2] = c[2]; im.data[k + 3] = 255;
      }
    }
    cx.putImageData(im, 0, 0);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.wrapS = T.RepeatWrapping;
    return texCache[s.id] = t;
  }
  function ballMaterial(s) {
    const map = ballTexture(s);
    return new T.MeshStandardMaterial({ map, roughness: s.rough, metalness: s.metal || 0, envMapIntensity: s.metal ? 1.6 : 0.7,
      emissive: s.glow ? '#ffffff' : '#000000', emissiveMap: s.glow ? map : null, emissiveIntensity: s.glow ? 0.75 : 0 });
  }

  /* ---------- Cenário ---------- */
  const cyl = (a, b, h, n = 8) => new T.CylinderGeometry(a, b, h, n), cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n), sph = (r, a = 12, b = 9) => new T.SphereGeometry(r, a, b);
  function rock(seed, det = 1) {
    const g = new T.IcosahedronGeometry(1, det), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.72 + noise(x * 1.7 + seed, y * 1.7, z * 1.7) * 0.6; p.setXYZ(i, x * k, y * k * 0.8, z * k); }
    g.computeVertexNormals(); return g;
  }
  function leaf(len, wid, drop) {
    const P = [], n = 7, at = i => { const u = i / n, w = wid * Math.sin(Math.PI * Math.pow(u, 0.6)) + 0.012; return [u * len, Math.sin(u * 2.3) * len * 0.26 - u * u * drop, w]; };
    for (let i = 0; i < n; i++) for (const s of [1, -1]) {
      const [x, y, w] = at(i), [X, Y, V] = at(i + 1), a = [x, y, 0], b = [X, Y, 0], c = [x, y - w * 0.55, w * s], d = [X - V * 0.3, Y - V * 0.55, V * s];
      const q = [a, c, b, b, c, d]; P.push(...q.flat());
      P.push(...[a, b, c, b, d, c].flat()); // verso
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
  }
  const PROPS = {
    palm() {
      const p = []; let x = 0, y = 0;
      for (let i = 0; i < 9; i++) { const l = 0.42, a = 0.05 + i * 0.035; p.push([cyl(0.13 - i * 0.006, 0.17 - i * 0.007, l * 1.08), i % 2 ? '#a9774a' : '#8f6240', [x + Math.sin(a) * l / 2, y + Math.cos(a) * l / 2, 0], [0, 0, -a]]); x += Math.sin(a) * l; y += Math.cos(a) * l; }
      const L = leaf(1.9, 0.24, 1.15);
      for (let i = 0; i < 9; i++) p.push([L, ['#3f9e3f', '#57b84a', '#2f8a45'][i % 3], [x, y, 0], [0, i / 9 * TAU + (i % 2) * 0.2, i % 2 ? 0.22 : -0.02]]);
      for (let i = 0; i < 4; i++) p.push([sph(0.13, 8, 6), '#7a4a26', [x + Math.cos(i * 1.6) * 0.16, y - 0.12, Math.sin(i * 1.6) * 0.16]]);
      return merge(p);
    },
    bush: () => merge([[rock(3), '#3f9a45', [0, 0.32, 0], [0, 0, 0], 0.55], [rock(5), '#58b552', [0.45, 0.24, 0.12], [0, 1, 0], 0.4], [rock(8), '#2f8241', [-0.4, 0.2, 0.2], [0, 2, 0], 0.38], ...[0, 1, 2, 3, 4].map(i => [sph(0.06, 6, 5), i % 2 ? '#ff6f91' : '#fff2b0', [Math.cos(i * 1.3) * 0.42, 0.52 + (i % 3) * 0.1, Math.sin(i * 1.3) * 0.36 + 0.12]])]),
    pine() {
      const p = [[cyl(0.13, 0.18, 0.7), '#7a5238', [0, 0.35, 0]]];
      for (let i = 0; i < 4; i++) { const r = 1.02 - i * 0.22, y = 0.95 + i * 0.52; p.push([cone(r, 0.95, 9), '#2f7f6d', [0, y, 0], [0, i, 0]], [cone(r * 0.78, 0.62, 9), '#f4fbff', [0, y + 0.19, 0], [0, i + 0.3, 0]]); }
      return merge(p);
    },
    cactus: () => merge([[new T.CapsuleGeometry(0.27, 1.7, 4, 9), '#4a9a5a', [0, 1.05, 0]], [new T.CapsuleGeometry(0.16, 0.45, 4, 8), '#57aa66', [0.42, 0.95, 0], [0, 0, 1.57]], [new T.CapsuleGeometry(0.16, 0.6, 4, 8), '#57aa66', [0.68, 1.3, 0]], [new T.CapsuleGeometry(0.14, 0.3, 4, 8), '#4a9a5a', [-0.38, 1.25, 0], [0, 0, 1.57]], [new T.CapsuleGeometry(0.14, 0.45, 4, 8), '#4a9a5a', [-0.56, 1.52, 0]], ...[0, 1, 2, 3, 4].map(i => [sph(0.09, 7, 5), '#ff6fa5', [Math.cos(i * TAU / 5) * 0.1, 2.2, Math.sin(i * TAU / 5) * 0.1]])]),
    dead() {
      const p = [[cyl(0.09, 0.2, 1.7, 7), '#3a2a30', [0, 0.85, 0], [0, 0, 0.08]]];
      [[0.7, 0.9, 1.1], [2.4, 1.25, 0.9], [4.4, 1.5, 0.75], [5.5, 0.8, 0.6]].forEach(([a, y, l]) => p.push([cyl(0.03, 0.075, l, 6), '#47333a', [Math.cos(a) * l * 0.34, y + l * 0.36, Math.sin(a) * l * 0.34], [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8]]));
      return merge(p);
    },
    crystal: c => merge([[0, 0, 1.5, 0], [0.42, 0.1, 0.95, -0.4], [-0.36, 0.16, 0.8, 0.45], [0.05, -0.4, 0.7, 0.1]].flatMap(([x, z, h, r]) => { const w = 0.16 + h * 0.08; return [[cyl(w, w * 0.8, h * 0.7, 6), c, [x, h * 0.35, z], [0, 0, r]], [cone(w, h * 0.32, 6), '#ffffff', [x - Math.sin(r) * h * 0.51, h * 0.35 + Math.cos(r) * h * 0.51, z], [0, 0, r]]]; })),
    lolly: c => merge([[cyl(0.06, 0.06, 2, 8), '#ffffff', [0, 1, 0]], [new T.TorusGeometry(0.44, 0.17, 9, 26), c, [0, 2.25, 0]], [new T.TorusGeometry(0.2, 0.15, 9, 20), '#ffffff', [0, 2.25, 0]], [sph(0.13), c, [0, 2.25, 0], [0, 0, 0], [1, 1, 1.1]]]),
    cane() { const p = []; let x = 0, y = 0, a = 0; for (let i = 0; i < 17; i++) { if (i > 7) a += 0.34; p.push([cyl(0.13, 0.13, 0.21, 10), i % 2 ? '#ffffff' : '#ff4d6d', [x + Math.sin(a) * 0.1, y + Math.cos(a) * 0.1, 0], [0, 0, -a]]); x += Math.sin(a) * 0.2; y += Math.cos(a) * 0.2; } return merge(p); },
    rock: c => merge([[rock(1), c, [0, 0.3, 0], [0, 0, 0], 0.62], [rock(7), c, [0.6, 0.15, 0.25], [0, 1, 0], 0.33]]),
    cloud: () => merge([[0, 0, 0, 1], [1.05, -0.12, 0.1, 0.76], [-1.1, -0.15, 0, 0.72], [0.45, 0.42, -0.2, 0.74], [-0.5, 0.36, 0.1, 0.66], [1.85, -0.3, 0, 0.46], [-1.85, -0.32, 0.1, 0.42]].map(([x, y, z, s]) => [sph(1, 14, 10), '#ffffff', [x, y, z], [0, 0, 0], [s, s * 0.8, s]])),
    boat: () => merge([[new T.CylinderGeometry(0.55, 0.32, 0.5, 14, 1), '#c94f3d', [0, 0.15, 0], [0, 0, 0], [2.1, 1, 1]], [cyl(0.57, 0.55, 0.09, 14), '#fff3da', [0, 0.42, 0], [0, 0, 0], [2.1, 1, 1]], [cyl(0.045, 0.055, 2.3, 7), '#7b5133', [0.1, 1.5, 0]], [cone(0.8, 1.9, 3), '#ffffff', [-0.32, 1.6, 0], [0, 0.52, 0], [1, 1, 0.14]], [cone(0.42, 1.2, 3), '#3fb4ee', [0.58, 1.25, 0], [0, 0.52, 0], [1, 1, 0.14]]]),
    trophy: () => merge([[new T.LatheGeometry([[0, 0], [0.42, 0], [0.42, 0.12], [0.3, 0.16], [0.12, 0.3], [0.1, 0.48], [0.2, 0.56], [0.44, 0.78], [0.52, 1.12], [0.54, 1.38], [0.47, 1.38], [0.42, 0.98], [0.2, 0.68], [0, 0.64]].map(p => new T.Vector2(...p)), 26), '#ffcf33'], [new T.TorusGeometry(0.24, 0.05, 8, 18, Math.PI * 1.15), '#ffc21a', [0.5, 1.06, 0], [0, 0, -1.8]], [new T.TorusGeometry(0.24, 0.05, 8, 18, Math.PI * 1.15), '#ffc21a', [-0.5, 1.06, 0], [0, 0, 1.35]], [new T.BoxGeometry(0.98, 0.16, 0.98), '#3a2a22', [0, -0.08, 0]]]),
  };

  /* Ilha em relevo sob a torre. */
  function island(th, seed, R = 15) {
    const g = new T.PlaneGeometry(R * 2.4, R * 2.4, 74, 74).toNonIndexed(); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, C = new Float32Array(p.count * 3), sand = col(th.sand), grass = col(th.grass), grass2 = col(th.grass2), stone = col(th.stone), c = new T.Color();
    const hgt = (x, z) => heightAt(x, z, seed, R);
    for (let i = 0; i < p.count; i++) p.setY(i, hgt(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const nor = g.attributes.normal;
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, x = p.getX(i), z = p.getZ(i), ny = nor.getY(i);
      if (y < 0.34) c.copy(sand); else c.copy(grass).lerp(grass2, noise(x * 0.9, 2, z * 0.9));
      if (ny < 0.8 && y > 0.5) c.copy(stone);
      const k = 0.94 + hash(x, y, z) * 0.1;
      for (let j = 0; j < 3; j++) { C[(i + j) * 3] = c.r * k; C[(i + j) * 3 + 1] = c.g * k; C[(i + j) * 3 + 2] = c.b * k; }
    }
    g.setAttribute('color', new T.BufferAttribute(C, 3));
    return g;
  }
  function heightAt(x, z, seed, R = 15) {
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    const edge = R * (0.8 + 0.2 * noise(Math.cos(a) * 1.6 + seed, Math.sin(a) * 1.6, 1));
    let h = (1 - Math.pow(r / edge, 2.2)) * 1.05;
    if (r > 5) h += Math.max(0, noise(x * 0.24 + seed, 0, z * 0.24) - 0.42) * 7 * Math.min(1, (r - 5) / 4) * Math.max(0, 1 - r / edge) * 1.7;
    if (r < 5) h = 0.72 + (h - 0.72) * Math.max(0, r - 3.6) / 1.4;
    return Math.max(-1.6, h);
  }

  window.Models = { merge, sector, SKINS, ballMaterial, PROPS, island, heightAt, noise, hash };
})();
