/* O jogo: bola, quebra dos pisos, modo fogo, telas e loja. */
(function () {
  const T = THREE, $ = id => document.getElementById(id), { H, TAU, FRONT, buildTower, under, deadly } = Tower;
  const BR = 0.37, BX = 1.5;                 // raio da bola e distância dela ao eixo
  const GRAV = 24, HOP = 6.1, DROP = 6.6;    // quique e velocidade de quebra
  const CONT = 40;                           // preço para continuar
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- Progresso salvo neste aparelho ---------- */
  const KEY = 'quebra-espiral-1';
  const save = { level: 1, coins: 0, best: 0, streak: 0, skin: 'atletico', own: ['atletico'], sound: true, tips: {} };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

  /* ---------- Cena ---------- */
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { $('load').textContent = 'Este navegador não conseguiu abrir o 3D (WebGL).'; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(ratio);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(46, 1, 0.1, 420);
  const scenery = new World.Scenery(scene, renderer);
  let dist = 11, halfW = 1;
  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h;
    cam.fov = w < h ? 52 : 44; cam.updateProjectionMatrix();
    const tan = Math.tan(cam.fov * Math.PI / 360); dist = Math.max(9.6, 2.95 / (tan * cam.aspect) + 1.2); halfW = tan * cam.aspect;
  }
  addEventListener('resize', resize); resize();

  const tower = new T.Group(); scene.add(tower);
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, envMapIntensity: 0.55 });
  const dmat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.25, envMapIntensity: 0.8 });
  const pole = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 1, 40, 1, true), new T.MeshStandardMaterial({ roughness: 0.45, envMapIntensity: 0.5 }));
  pole.receiveShadow = true; tower.add(pole);
  const cap = new T.Mesh(new T.SphereGeometry(0.68, 32, 20), new T.MeshStandardMaterial({ color: '#ffcf33', roughness: 0.25, metalness: 0.35 })); cap.castShadow = true; tower.add(cap);
  const trophy = new T.Mesh(Models.PROPS.trophy(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.55, side: T.DoubleSide })); trophy.castShadow = true; scene.add(trophy);

  /* Bola */
  const ball = new T.Group(), spin = new T.Group(), sphere = new T.Mesh(new T.SphereGeometry(BR, 48, 32)); sphere.castShadow = true;
  spin.add(sphere); ball.add(spin); scene.add(ball);
  const add = o => new T.MeshBasicMaterial(Object.assign({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }, o));
  const tailTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); return new T.CanvasTexture(c); })();
  const tail = new T.Mesh(new T.CylinderGeometry(BR * 0.45, BR * 0.96, 1, 24, 1, true).translate(0, 0.5, 0), new T.MeshBasicMaterial({ map: tailTex, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })); ball.add(tail);
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,190,90,.7)'); g.addColorStop(1, 'rgba(255,90,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const halo = new T.Sprite(new T.SpriteMaterial({ map: haloTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); ball.add(halo);
  let skin;
  function wear(id) {
    skin = Models.SKINS.find(s => s.id === id) || Models.SKINS[0];
    if (sphere.material) sphere.material.dispose();
    sphere.material = Models.ballMaterial(skin); tail.material.color.set(skin.main);
    spin.rotation.set(0.25, 0, 0);
  }

  /* ---------- Partículas ---------- */
  const O = new T.Object3D(), Cc = new T.Color();
  class Pool {
    constructor(geo, m, n) { this.im = new T.InstancedMesh(geo, m, n); this.im.frustumCulled = false; this.im.instanceMatrix.setUsage(T.DynamicDrawUsage); this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ l: 0 })); for (let i = 0; i < n; i++) { this.im.setColorAt(i, Cc.set('#fff')); this.hide(i); } scene.add(this.im); }
    hide(i) { O.scale.setScalar(0); O.updateMatrix(); this.im.setMatrixAt(i, O.matrix); }
    add(x, y, z, vx, vy, vz, s, life, color, g = 16) { const i = this.i = (this.i + 1) % this.n; Object.assign(this.p[i], { x, y, z, vx, vy, vz, s, l: life, L: life, g, a: Math.random() * 6, w: (Math.random() - 0.5) * 16 }); this.im.setColorAt(i, Cc.set(color)); this.im.instanceColor.needsUpdate = true; }
    step(dt) {
      for (let i = 0; i < this.n; i++) {
        const p = this.p[i]; if (p.l <= 0) continue; p.l -= dt; if (p.l <= 0) { this.hide(i); continue; }
        p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt;
        O.position.set(p.x, p.y, p.z); O.rotation.set(p.a, p.a * 0.7, 0); O.scale.setScalar(p.s * Math.min(1, p.l / p.L * 1.6)); O.updateMatrix(); this.im.setMatrixAt(i, O.matrix);
      }
      this.im.instanceMatrix.needsUpdate = true;
    }
  }
  const bits = new Pool(new T.BoxGeometry(1, 0.35, 0.7), new T.MeshLambertMaterial({ emissive: '#fff', emissiveIntensity: 0.08 }), 420);
  const flames = new Pool(new T.IcosahedronGeometry(1, 0), add({ opacity: 0.75 }), 160);
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];

  /* Manchas de tinta deixadas pelos quiques */
  const splatTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff';
    const dot = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }; dot(64, 64, 30);
    for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + (i % 3) * 0.2, r = 30 + (i * 37 % 17); dot(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 5 + (i * 23 % 7)); dot(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26, 9); }
    return new T.CanvasTexture(c);
  })();
  const splats = Array.from({ length: 14 }, () => { const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: splatTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.visible = false; tower.add(m); return m; });
  let splatI = 0;

  /* ---------- Estado ---------- */
  let L, good, bad, slots, waste = [], geos = {};
  const S = { mode: 'home', i: 0, y: 0.6, vy: 0, hold: false, rot: 0, dir: 1, flipT: 0, chain: 0, bestChain: 0, heat: 0, fever: 0, score: 0, coins0: 0, used: false, sq: 0, shake: 0, slow: 1, camY: 0, winT: 0, yaw: 0, poleTop: 6 };
  const V = new T.Vector3(), Q = new T.Quaternion(), M4 = new T.Matrix4(), M5 = new T.Matrix4(), ONE = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0);

  function setLevel(n) {
    L = buildTower(n);
    const ti = Math.floor((n - 1) / 4) % World.THEMES.length, th = World.THEMES[ti];
    scenery.build(ti, n, L.depth);
    for (const m of [good, bad]) if (m) { tower.remove(m); m.dispose(); }
    const id = L.shape.id; geos[id] = geos[id] || [Models.sector(L.shape, H * 0.9, false), Models.sector(L.shape, H * 0.9, true)];
    let ng = 0, nb = 0; for (const l of L.layers) for (let k = 0; k < L.S; k++) l.mask >> k & 1 ? nb++ : ng++;
    good = new T.InstancedMesh(geos[id][0], mat, ng); bad = new T.InstancedMesh(geos[id][1], dmat, Math.max(1, nb)); bad.count = nb;
    const pal = th.towers[(n - 1 + Math.floor((n - 1) / 20)) % th.towers.length], a = new T.Color(pal[0]), b = new T.Color(pal[1]), c = new T.Color();
    slots = []; ng = nb = 0;
    L.layers.forEach((l, i) => {
      const row = [];
      for (let k = 0; k < L.S; k++) {
        const ang = l.ang + k * L.arc, dark = l.mask >> k & 1, im = dark ? bad : good, ix = dark ? nb++ : ng++;
        O.position.set(0, -i * H, 0); O.rotation.set(0, ang, 0); O.scale.setScalar(1); O.updateMatrix(); im.setMatrixAt(ix, O.matrix);
        if (!dark) {
          if (l.kind === 1) c.set('#ffc400'); else if (l.kind === 2) c.set('#eafcff'); else { c.copy(a).lerp(b, i / L.n); if (i % 2) c.offsetHSL(0, 0, 0.025); if (k % 2) c.offsetHSL(0, 0, -0.022); }
          im.setColorAt(ix, c);
        }
        row.push([im, ix, ang]);
      }
      slots.push(row); l.color = l.kind === 1 ? '#ffd21f' : l.kind === 2 ? '#c8f4ff' : '#' + c.copy(a).lerp(b, i / L.n).getHexString();
    });
    for (const m of [good, bad]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; tower.add(m); }
    if (pole.material.map) pole.material.map.dispose();
    pole.material.map = World.poleTexture(th.pole[0], th.pole[1]); pole.material.needsUpdate = true;
    waste = []; splats.forEach(s => s.visible = false);
    Object.assign(S, { i: 0, y: 1.4, vy: 0, hold: false, rot: 0, dir: 1, flipT: 0, chain: 0, bestChain: 0, heat: 0, fever: 0, safe: 0, used: false, shake: 0, slow: 1, camY: 0, winT: 0, yaw: 0, poleTop: 6, coins0: save.coins });
    ball.visible = true; ball.scale.setScalar(1); trophy.visible = false; cap.visible = true; setPole(1);
    Sound.key([0, 3, 5, 2, 7][ti]); Sound.fire(false);
    $('lvA').textContent = n; $('lvB').textContent = n + 1; $('world').textContent = L.bonus ? 'Torre de ouro' : th.name;
    document.querySelector('meta[name=theme-color]').content = th.top;
    hud();
  }
  function setPole(k) {
    const top = S.poleTop, h = Math.max(0.01, (top + L.depth) * k); pole.scale.y = h; pole.position.y = -L.depth + h / 2; cap.position.y = -L.depth + h;
    if (pole.material.map) pole.material.map.repeat.set(4, h / 3.2);
  }
  function hud() {
    $('prog').style.width = S.i / L.n * 100 + '%'; $('score').textContent = S.score; $('coins').textContent = save.coins;
    $('best').textContent = save.best ? 'Recorde ' + save.best : '';
  }

  /* ---------- Efeitos na tela ---------- */
  function toScreen(x, y, z) { V.set(x, y, z).project(cam); return [(V.x * 0.5 + 0.5) * innerWidth, (-V.y * 0.5 + 0.5) * innerHeight]; }
  function pop(text, dx = 0, color) {
    const e = document.createElement('div'); e.className = 'pop'; e.textContent = text; if (color) e.style.color = color;
    document.body.appendChild(e); const [x, y] = toScreen(0, S.y + 1.6, BX);
    e.style.left = Math.max(10, Math.min(innerWidth - e.offsetWidth - 10, x + dx - e.offsetWidth / 2)) + 'px'; e.style.top = y - 40 + 'px';
    setTimeout(() => e.remove(), 950);
  }
  let tipT; function tip(text, ms = 2600) { $('tip').textContent = text; $('tip').classList.add('on'); clearTimeout(tipT); tipT = setTimeout(() => $('tip').classList.remove('on'), ms); }
  const once = (k, text) => { if (!save.tips[k]) { save.tips[k] = 1; tip(text, 3200); } };
  const flash = o => { if (!calm) $('flash').animate([{ opacity: o }, { opacity: 0 }], { duration: 260 }); };
  const buzz = ms => { try { navigator.vibrate && save.sound && navigator.vibrate(ms); } catch (e) {} };

  /* ---------- Regras em ação ---------- */
  function smash() {
    const i = S.i, l = L.layers[i], u = under(L, i, S.rot), ty = -i * H;
    slots[i].forEach(([im, ix, ang], k) => {
      const off = ang + S.rot + rnd(-0.12, 0.12), v = rnd(7, 10.5);
      // no giro do mundo: quem voaria na cara da câmera é desviado para os lados
      let wx = Math.cos(off) * v, wz = -Math.sin(off) * v; const front = wz > 0;
      if (front) { wx = (wx < 0 ? -1 : 1) * (Math.abs(wx) + wz) * 1.35; wz *= 0.1; }
      const c = Math.cos(S.rot), s = Math.sin(S.rot);
      waste.push({ im, ix, x: Math.cos(ang) * 1.45, y: ty, z: -Math.sin(ang) * 1.45, vx: wx * c - wz * s, vz: wx * s + wz * c, vy: rnd(2.5, 5.5) + (front ? 3 : 0), q: new T.Quaternion().setFromAxisAngle(UP, ang), ax: new T.Vector3(rnd(-1, 1), rnd(-0.5, 0.5), rnd(-1, 1)).normalize(), w: rnd(5, 11), l: front ? 0.5 : 0.9 });
    });
    for (const s of splats) if (s.userData.i === i) s.visible = false;
    for (let k = 0; k < 5; k++) bits.add(rnd(-0.4, 0.4), ty, BX + rnd(-0.2, 0.3), rnd(-5, 5), rnd(3, 8), rnd(0, 5), rnd(0.07, 0.17), rnd(0.4, 0.8), l.color);
    S.i++; S.chain++; S.bestChain = Math.max(S.bestChain, S.chain);
    S.score += L.level + Math.floor(S.chain / 8); if (S.score > save.best) save.best = S.score;
    if (S.fever <= 0) { S.heat += l.kind === 2 ? 1 : 1 / 21; if (S.heat >= 1) ignite(); }
    if (l.kind === 1) { save.coins += 3; Sound.coin(); pop('+3', 70, '#ffe14a'); for (let k = 0; k < 8; k++) bits.add(0, ty + 0.2, BX, rnd(-4, 4), rnd(5, 10), rnd(-1, 4), 0.16, 0.9, '#ffd21f'); }
    const cheer = { 12: 'Boa!', 24: 'Que pancada!', 38: 'Golaço!', 55: 'Imparável!', 80: 'Lenda!' }[S.chain];
    if (cheer) pop(cheer);
    Sound.smash(S.chain); if (S.chain % 3 === 1) buzz(8);
    S.shake = Math.min(0.09, S.shake + 0.03);
    hud();
    if (S.i >= L.n) win();
    else {
      const ahead = L.layers.slice(S.i, S.i + 9);
      if (ahead.some(a => a.mask)) once('black', 'Solte antes dos pedaços pretos!');
      if (ahead.some(a => a.kind === 2)) once('ice', 'Piso de cristal: enche o fogo na hora');
      else if (ahead.some(a => a.kind === 1)) once('gold', 'Piso dourado vale moedas');
    }
  }
  function ignite() {
    S.fever = 2.4; S.heat = 1; Sound.ignite(); Sound.fire(true); pop('Fogo!', 0, '#ffcf33'); flash(0.5); buzz(40); $('glow').style.opacity = 1;
    once('fire', 'Em chamas você quebra até os pretos!');
  }
  function bounce() {
    S.vy = HOP; S.sq = 1; S.chain = 0; Sound.bounce();
    const s = splats[splatI = (splatI + 1) % splats.length], a = -S.rot - Math.PI / 2;
    s.position.set(Math.cos(a) * BX, -S.i * H + 0.012, -Math.sin(a) * BX); s.rotation.y = rnd(0, 6); s.scale.setScalar(rnd(0.55, 0.85)); s.material.color.set(skin.main); s.material.opacity = 0.85; s.userData.i = S.i; s.visible = true;
    for (let k = 0; k < 4; k++) bits.add(rnd(-0.1, 0.1), S.y + 0.05, BX, rnd(-2.4, 2.4), rnd(1.5, 3.5), rnd(-1, 2.4), rnd(0.05, 0.09), 0.4, skin.main);
  }
  function die() {
    S.mode = 'dead'; S.slow = 0.22; S.hold = false; ball.visible = false; S.shake = 0.35; flash(0.75); buzz([30, 40, 90]); Sound.die(); Sound.fire(false);
    for (let k = 0; k < 90; k++) { const a = rnd(0, TAU), b = rnd(-0.2, 1.4), v = rnd(2, 9); bits.add(0, S.y + BR, BX, Math.cos(a) * Math.cos(b) * v, Math.sin(b) * v + 2, Math.sin(a) * Math.cos(b) * v, rnd(0.07, 0.2), rnd(0.7, 1.5), pick([skin.main, skin.main, '#ffffff'])); }
    store(); setTimeout(() => { S.slow = 1; panel(false); }, 850);
  }
  function win() {
    S.mode = 'win'; S.hold = false; S.winT = 0; S.fever = 0; S.heat = 0; S.vy = 7.5; S.y = Math.max(S.y, -L.depth); Sound.win(); Sound.fire(false); $('glow').style.opacity = 0; buzz([30, 50, 30, 50, 80]);
    const prize = 10 + Math.min(30, L.level) + Math.floor(S.bestChain / 5); save.coins += prize; save.level = L.level + 1; save.streak = Math.max(save.streak, S.bestChain); store(); hud();
    setTimeout(() => panel(true), 1700);
  }
  function panel(ok) {
    if ($('over').classList.contains('on')) return;
    $('oT').textContent = ok ? (L.bonus ? 'Torre de ouro no chão!' : 'Fase ' + L.level + ' vencida!') : 'Bateu no preto!';
    const next = World.THEMES[Math.floor(L.level / 4) % World.THEMES.length].name;
    $('oP').textContent = ok ? (L.level % 4 === 0 ? 'Mundo novo: ' + next : S.score >= save.best && S.score ? 'Pontuação recorde: ' + S.score : 'Pontos: ' + S.score) : S.score >= save.best && S.score ? 'Novo recorde: ' + S.score + ' pontos' : 'Você fez ' + S.score + ' pontos. Recorde: ' + save.best;
    $('n1').textContent = ok ? L.n : Math.floor(S.i / L.n * 100) + '%'; $('l1').textContent = ok ? 'Pisos quebrados' : 'Da torre'; $('n2').textContent = S.bestChain; $('n3').textContent = save.coins - S.coins0;
    $('bGo').textContent = ok ? 'Próxima fase' : 'Tentar de novo';
    $('bCont').hidden = ok || S.used || save.coins < CONT; $('cPrice').textContent = CONT;
    $('over').classList.add('on'); S.panelAt = performance.now();
  }
  function home(keep) {
    $('over').classList.remove('on'); if (!keep) S.score = 0; setLevel(save.level); S.mode = 'home'; $('home').hidden = false; $('bShop').hidden = false;
  }
  function start() { S.mode = 'play'; S.coins0 = save.coins; $('home').hidden = true; $('bShop').hidden = true; if (L.bonus) tip('Torre de ouro: moedas de sobra!'); }
  $('bGo').onclick = () => { if (performance.now() - S.panelAt < 250) return; Sound.tap(); const ok = S.mode === 'win'; home(ok); if (ok) start(); };
  $('bCont').onclick = () => {
    if (save.coins < CONT || S.mode !== 'dead') return; save.coins -= CONT; S.used = true; store(); $('over').classList.remove('on');
    S.mode = 'play'; S.y = -S.i * H + 2.4; S.vy = 0; S.chain = 0; ball.visible = true; Sound.buy(); ignite();
  };

  /* ---------- Loja ---------- */
  const thumbs = {};
  function thumb(s) {
    if (thumbs[s.id]) return thumbs[s.id];
    const sc = new T.Scene(), c = new T.PerspectiveCamera(30, 1, 0.1, 10), m = new T.Mesh(new T.SphereGeometry(1, 48, 32), Models.ballMaterial(s)), k = new T.DirectionalLight('#fff', 2.6);
    k.position.set(-2, 3, 4); sc.add(m, k, new T.HemisphereLight('#fff', '#9cc4dc', 1.6)); sc.environment = scene.environment; m.rotation.set(0.25, 0, 0); c.position.z = 4.15;
    const px = 160, cv = document.createElement('canvas'); cv.width = cv.height = px; const x = cv.getContext('2d');
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(1); renderer.setSize(px, px, false); renderer.render(sc, c);
    x.beginPath(); x.arc(px / 2, px / 2, px * 0.449, 0, 7); x.clip(); x.drawImage(renderer.domElement, 0, 0);
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); m.material.dispose(); m.geometry.dispose();
    return thumbs[s.id] = cv.toDataURL();
  }
  function shop() {
    $('balls').innerHTML = Models.SKINS.map(s => { const own = save.own.includes(s.id), on = save.skin === s.id; return `<button data-id="${s.id}" class="${on ? 'on' : !own && save.coins < s.price ? 'no' : ''}"><img src="${thumb(s)}" alt="">${s.name}<span class="pr">${on ? 'Em uso' : own ? 'Usar' : `<span class="coin"></span>${s.price}`}</span></button>`; }).join('');
    $('coins').textContent = save.coins; renderer.render(scene, cam);
  }
  $('bShop').onclick = () => { Sound.init(); Sound.tap(); shop(); $('shop').classList.add('on'); };
  $('bClose').onclick = () => { Sound.tap(); $('shop').classList.remove('on'); };
  $('shop').onclick = e => { if (e.target === $('shop')) $('shop').classList.remove('on'); };
  $('balls').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const s = Models.SKINS.find(k => k.id === b.dataset.id);
    if (!save.own.includes(s.id)) { if (save.coins < s.price) { b.animate([{ translate: '-5px' }, { translate: '5px' }, { translate: '0' }], { duration: 90, iterations: 3 }); return; } save.coins -= s.price; save.own.push(s.id); Sound.buy(); } else Sound.tap();
    save.skin = s.id; wear(s.id); store(); shop();
  };
  function soundIcon() { $('sOn').toggleAttribute('hidden', !save.sound); $('sOff').toggleAttribute('hidden', save.sound); Sound.set(save.sound); }
  $('bSound').onclick = () => { save.sound = !save.sound; Sound.init(); soundIcon(); store(); };

  /* ---------- Controles: segurar em qualquer lugar, espaço ou seta para baixo ---------- */
  const press = () => { Sound.init(); if ($('shop').classList.contains('on')) return; if (S.mode === 'home') start(); if (S.mode === 'play') { S.hold = true; S.vy = -DROP; } };
  const release = () => { S.hold = false; };
  $('gl').addEventListener('pointerdown', e => { e.preventDefault(); try { $('gl').setPointerCapture(e.pointerId); } catch (_) {} press(); });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, release);
  document.addEventListener('visibilitychange', () => { release(); if (document.hidden) store(); });
  addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('.card')) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') return $('shop').classList.remove('on');
    if (![' ', 'ArrowDown', 'Enter'].includes(e.key) || e.target.closest('button')) return; e.preventDefault(); if (e.repeat) return;
    if ($('over').classList.contains('on')) $('bGo').click(); else press();
  });
  addEventListener('keyup', e => { if ([' ', 'ArrowDown', 'Enter'].includes(e.key)) release(); });

  /* ---------- Simulação ---------- */
  function step(dt) {
    if (L.flip && S.mode === 'play') { S.flipT += dt; if (S.flipT > L.flip) { S.flipT = 0; S.dirTo = -(S.dirTo || 1); } }
    if (S.mode === 'home') { S.dirTo = 1; S.flipT = 0; }
    S.dir += ((S.dirTo || 1) - S.dir) * Math.min(1, dt * 7);
    if (S.mode !== 'win') S.rot += L.speed * S.dir * dt;
    if (S.mode === 'dead') return;
    if (S.fever > 0) { S.fever -= dt; S.heat = Math.max(0, S.fever / 2.4); if (S.fever <= 0) { S.heat = 0; S.safe = 0.4; $('glow').style.opacity = 0; Sound.fire(false); } }
    else if (S.safe > 0) S.safe -= dt;
    if (S.fever <= 0 && !S.hold) S.heat = Math.max(0, S.heat - dt * 0.42);
    if (S.mode === 'win') {
      S.winT += dt; S.vy -= GRAV * dt; S.y += S.vy * dt; if (S.y < -L.depth) { S.y = -L.depth; S.vy = S.winT < 6 ? 6.6 : 5; S.sq = 1; if (S.winT < 1.6) Sound.bounce(); }
      return;
    }
    if (S.hold && S.mode === 'play') {
      S.y -= DROP * (S.fever > 0 ? 1.4 : 1) * dt;
      while (S.mode === 'play' && S.y <= -S.i * H) {
        if (S.fever <= 0 && deadly(L, S.i, S.rot)) {
          S.y = -S.i * H;
          if (S.safe > 0) { S.hold = false; bounce(); return; }   // o fogo acabou de apagar: só quica, não morre
          die(); return;
        }
        smash();
      }
    } else {
      S.vy -= GRAV * dt; S.y += S.vy * dt;
      if (S.y <= -S.i * H && S.vy < 0) { S.y = -S.i * H; bounce(); }
    }
  }
  function debris(dt) {
    let ch = false;
    for (let k = waste.length - 1; k >= 0; k--) {
      const d = waste[k]; ch = true; d.l -= dt;
      if (d.l <= 0) { O.scale.setScalar(0); O.updateMatrix(); d.im.setMatrixAt(d.ix, O.matrix); waste.splice(k, 1); O.scale.setScalar(1); continue; }
      d.vy -= 20 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.q.premultiply(Q.setFromAxisAngle(d.ax, d.w * dt));
      M4.compose(V.set(d.x, d.y, d.z), d.q, ONE); const s = Math.min(1, d.l / 0.4); M5.makeScale(s, s, s).setPosition(-1.45 * s, 0, 0); M4.multiply(M5); d.im.setMatrixAt(d.ix, M4);
    }
    if (ch) { good.instanceMatrix.needsUpdate = true; bad.instanceMatrix.needsUpdate = true; }
  }

  let t = 0, last = 0, slowN = 0, slowT = 0, lowShadow = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const real = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    // celular apertado: baixa a resolução antes de perder fluidez
    slowT += real; if (++slowN === 70) { const ms = slowT / 70 * 1000; if (ms > 25 && !document.hidden) { if (ratio > 1) { ratio = Math.max(1, ratio - 0.35); renderer.setPixelRatio(ratio); resize(); } else if (!lowShadow) { lowShadow = true; const s = scenery.dir.shadow; s.mapSize.set(1024, 1024); if (s.map) { s.map.dispose(); s.map = null; } } } slowN = 0; slowT = 0; }
    if ($('shop').classList.contains('on')) return;
    advance(real); draw(real);
  }
  function advance(real) { const dt = real * S.slow; t += real; let r = dt; while (r > 1e-5) { const h = Math.min(r, 1 / 120); step(h); r -= h; } debris(dt); bits.step(dt); flames.step(real); }
  function draw(dt) {
    tower.rotation.y = S.rot;
    // bola: amassa no quique, estica na queda
    S.sq = Math.max(0, S.sq - dt * 6.5); const fall = S.hold && S.mode === 'play', st = fall ? 1.2 : 1 + Math.min(0.13, Math.abs(S.vy) * 0.016), k = S.sq > 0 ? 1 - Math.sin(S.sq * Math.PI) * 0.3 : st;
    ball.position.set(0, S.y + BR * k, BX); spin.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k));
    spin.rotation.x += dt * (fall ? 0 : 1.1); spin.rotation.y += dt * 0.6; if (skin.face) spin.rotation.set(0.32 + Math.sin(t * 2) * 0.1, Math.sin(t * 0.9) * 0.35, 0);
    const hot = S.fever > 0; tail.visible = fall || hot; tail.scale.y = hot ? 3.2 : 2.1; tail.material.opacity = hot ? 0.9 : 0.55; tail.material.color.set(hot ? '#ff8a1f' : skin.main);
    halo.visible = hot; halo.scale.setScalar(2.1 + Math.sin(t * 30) * 0.18); halo.position.z = -0.1;
    if (hot) for (let q = 0; q < 2; q++) flames.add(rnd(-0.28, 0.28), S.y + rnd(0.1, 0.6), BX + rnd(-0.2, 0.3), rnd(-0.8, 0.8), rnd(3, 7), rnd(-0.4, 0.8), rnd(0.12, 0.26), rnd(0.25, 0.5), pick(['#ff5a10', '#ff8a1f', '#ffc23a']), -4);
    // topo do eixo desce junto com a torre
    const goal = -S.i * H; if (S.mode !== 'win') { S.poleTop += (goal + 6.4 - S.poleTop) * Math.min(1, dt * 3); setPole(1); }
    else {
      const w = Math.max(0, 1 - S.winT / 0.7); setPole(w * w); cap.visible = w > 0; const g = Math.min(1, Math.max(0, S.winT - 0.6) / 0.5), e = g <= 0 ? 0 : 1 + 2.7 * Math.pow(g - 1, 3) + 1.7 * Math.pow(g - 1, 2);
      trophy.visible = e > 0; trophy.scale.setScalar(Math.max(0.001, e * 1.35)); trophy.position.set(0, -L.depth + 0.22, 0); trophy.rotation.y = t * 1.4;
      if (S.winT < 2.6) for (let q = 0; q < 4; q++) { const s = q % 2 ? 1 : -1; bits.add(s * 2.7, -L.depth, 0.5, -s * rnd(0.5, 4), rnd(8, 13), rnd(-2, 3), rnd(0.1, 0.19), rnd(1.4, 2.2), pick(['#2aa5e6', '#ffffff', '#ffcf33', '#ff5a6e', '#58c94a']), 13); }
    }
    // câmera
    S.camY += (goal - S.camY) * Math.min(1, dt * 9); const won = S.mode === 'win' ? Math.min(1, S.winT / 1.6) : 0, e = won * won * (3 - 2 * won);
    S.yaw = Math.sin(Math.max(0, S.winT - 0.3) * 0.5) * 0.5 * e; S.shake = Math.max(0, S.shake - dt * 0.7); const sh = calm ? 0 : S.shake;
    const dd = dist * (1 - 0.05 * e), up = 3.6 + (dist - 9.6) * 0.27 - 0.9 * e, look = -1.0 - (dist - 9.6) * 0.06 + 0.7 * e;
    cam.position.set(Math.sin(S.yaw) * dd + rnd(-sh, sh), S.camY + up + rnd(-sh, sh), Math.cos(S.yaw) * dd); cam.lookAt(0, S.camY + look - (won ? 0.9 * e : 0), 0);
    scenery.update(dt, t, cam, S.camY);
    // medidor de fogo ao lado da bola
    const f = $('fire'), show = S.mode === 'play' && (S.heat > 0.22 || hot); f.style.opacity = show ? 1 : 0;
    if (show) { const [x, y] = toScreen(0, S.camY + 1.7, BX); f.style.transform = `translate(${Math.min(innerWidth - 74, x + Math.min(120, innerWidth * 0.24))}px,${y - 31}px)`; f.style.setProperty('--v', Math.min(1, S.heat)); f.style.setProperty('--c', hot ? '#ff5a10' : '#ffcf33'); }
    renderer.render(scene, cam);
  }

  wear(save.skin); soundIcon(); home(false); draw(0.016);
  $('load').classList.add('off'); requestAnimationFrame(frame);
  if ('serviceWorker' in navigator && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__jogo = { S, save, setLevel, press, release, advance, draw, win, die, get L() { return L; } };
})();
