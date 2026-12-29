/* Regras e geração da torre. Sem 3D aqui: roda também no Node para testes. */
(function (root) {
  const TAU = Math.PI * 2;
  const H = 0.42;            // altura de cada piso
  const FRONT = -Math.PI / 2; // ângulo da bola (de frente para a câmera)
  const GRACE = 0.075;       // folga na borda dos pedaços pretos, a favor de quem joga

  function rngFrom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clampTo = (r, m) => m - Math.log(1 + Math.exp((m - r) * 9)) / 9; // corta quinas com suavidade
  // Cada forma é o raio externo r(a) de UM pedaço, com a entre -PI/S e PI/S.
  const SHAPES = [
    { id: 'disco', S: 6, r: () => 2.3 },
    { id: 'flor', S: 6, r: a => 2.0 + 0.42 * Math.pow(Math.cos(3 * a), 0.7) },
    { id: 'quadrado', S: 4, r: a => clampTo(2.02 / Math.cos(a), 2.62) },
    { id: 'catavento', S: 6, r: a => 1.98 + 0.62 * (a / (TAU / 6) + 0.5) },
    { id: 'engrenagem', S: 8, r: a => 2.06 + 0.36 / (1 + Math.exp((Math.abs(a) - 0.2) * 40)) },
    { id: 'estrela', S: 5, r: a => 1.98 + 0.66 * Math.pow(1 - Math.abs(a) / (TAU / 10), 1.3) },
    { id: 'hexágono', S: 6, r: a => 2.1 / Math.cos(a) },
    { id: 'triângulo', S: 3, r: a => clampTo(1.92 / Math.cos(a), 2.75) },
  ];

  function buildTower(level) {
    const rng = rngFrom(level * 6151 + 77);
    const bonus = level % 6 === 0;
    const shape = SHAPES[level === 1 ? 0 : level <= SHAPES.length ? level - 1 : Math.floor(rng() * SHAPES.length)];
    const S = shape.S, arc = TAU / S;
    const n = Math.min(130, 34 + level * 5);
    const hard = Math.min(1, (level - 1) / 22);
    const speed = (1.25 + hard * 0.8) * (rng() < 0.5 ? 1 : -1);
    const twist = (0.045 + rng() * 0.06) * (rng() < 0.5 ? 1 : -1);
    const minSafe = Math.max(1, Math.ceil((1.25 - 0.2 * hard) / arc));
    const layers = [];
    const calm = level === 1 ? 10 : 5;
    let i = 0;
    const push = (mask, kind) => { layers.push({ mask, kind: kind || 0, ang: 0 }); i++; };
    while (i < calm) push(0);
    while (i < n) {
      const roll = rng();
      if (bonus ? roll < 0.45 : roll < 0.2 - hard * 0.08) {             // trecho livre: bom para carregar o fogo
        const len = 3 + Math.floor(rng() * 6);
        for (let k = 0; k < len && i < n; k++) push(0, bonus && rng() < 0.6 ? 1 : 0);
        continue;
      }
      const len = 4 + Math.floor(rng() * (6 + hard * 5));
      // blocos pretos: sempre sobra um vão contínuo de pelo menos minSafe pedaços
      const maxDanger = S - minSafe;
      const want = Math.max(1, Math.min(maxDanger, Math.round(maxDanger * (0.25 + hard * 0.6 + rng() * 0.3))));
      const at = Math.floor(rng() * S);
      const split = want > 1 && S - want >= minSafe * 2 && rng() < 0.5;
      let mask = 0;
      for (let k = 0; k < want; k++) {
        const off = split && k >= want >> 1 ? k + minSafe : k;
        mask |= 1 << ((at + off) % S);
      }
      const style = rng(), stepEvery = 2 + Math.floor(rng() * 2), dir = rng() < 0.5 ? 1 : S - 1;
      for (let k = 0; k < len && i < n; k++) {
        let m = mask;
        if (level > 3 && style < 0.25) { const s = (Math.floor(k / stepEvery) * dir) % S; m = ((mask << s) | (mask >> (S - s))) & ((1 << S) - 1); }
        else if (style > 0.8 && k % 2) m = 0;                            // grade: um sim, um não
        push(m);
      }
    }
    layers.length = n;
    // ouro (moedas) e cristal (enche o fogo na hora)
    const spots = c => { for (let k = 0; k < c; k++) { const j = calm + Math.floor(rng() * (n - calm - 4)); if (!layers[j].kind) layers[j].kind = 1; } };
    spots(3 + Math.floor(n / 22));
    if (level >= 3) { const j = Math.floor(n * (0.35 + rng() * 0.35)); layers[j].kind = 2; }
    if (level >= 12) { const j = Math.floor(n * (0.1 + rng() * 0.2)); layers[j].kind = 2; }
    let a = 0, t = twist;
    for (let k = 0; k < n; k++) { layers[k].ang = a; a += t; if (level > 6 && k % 34 === 33) t = -t; }
    return {
      level, bonus, shape, S, arc, n, layers, speed, twist,
      flip: level >= 5 && !bonus ? 7 - hard * 2.5 : 0,        // de quanto em quanto tempo a torre inverte o giro
      depth: n * H,
    };
  }

  // Pedaço do piso i que está sob a bola quando a torre está girada em `rot`.
  function under(t, i, rot) {
    let a = FRONT - rot - t.layers[i].ang + t.arc / 2;
    a = ((a % TAU) + TAU) % TAU;
    const k = Math.floor(a / t.arc) % t.S;
    return { k, edge: Math.min(a - k * t.arc, (k + 1) * t.arc - a) };
  }
  function deadly(t, i, rot) {
    const m = t.layers[i].mask;
    if (!m) return false;
    const u = under(t, i, rot);
    return !!(m >> u.k & 1) && u.edge > GRACE;
  }

  root.Tower = { H, TAU, FRONT, SHAPES, rngFrom, buildTower, under, deadly };
  if (typeof module !== 'undefined') module.exports = root.Tower;
})(typeof window !== 'undefined' ? window : globalThis);
