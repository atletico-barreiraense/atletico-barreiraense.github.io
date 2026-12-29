/* Mundos: céu, mar, nuvens e a ilha que aparece lá embaixo. */
(function () {
  const T = THREE, TAU = Math.PI * 2, M = Models, col = c => new T.Color(c);
  const THEMES = [
    { name: 'Praia', top: '#1c86d8', low: '#8fd6ff', sun: '#fff3cf', sunAt: [-1.1, 0.42, -1], light: '#fff0d2', amb: '#e2f2ff', gnd: '#cfd4b4', deep: '#0b84bd', shallow: '#4fe3d2', foam: '#ffffff', sand: '#ffe2a0', grass: '#6cc24a', grass2: '#97d957', stone: '#b99a78', cloud: '#ffffff',
      tall: ['palm', 'palm'], miudos: ['bush', 'rock:#a99a8a', 'bush'], sea: 'boat', pole: ['#ffffff', '#ffd25a'],
      towers: [['#ff7a5c', '#f0457f'], ['#ff5fa0', '#a45cf0'], ['#8ee04a', '#12b59a'], ['#ff8f3c', '#e8456b'], ['#b06cf5', '#ff6f91']] },
    { name: 'Cânion', top: '#e8743a', low: '#ffc178', sun: '#fffbe0', sunAt: [1.0, 0.24, -1], light: '#ffe0b0', amb: '#ffd9b8', gnd: '#c9764a', deep: '#1c8f94', shallow: '#74e0c4', foam: '#fff6e0', sand: '#f3bd78', grass: '#dc8a4c', grass2: '#c96f3e', stone: '#a84f33', cloud: '#fff0dc',
      tall: ['cactus', 'cactus', 'dead'], miudos: ['rock:#b5583a', 'rock:#cf7a4c', 'bush'], sea: 'rock:#b5583a', pole: ['#fff1d6', '#d9552f'],
      towers: [['#19c2ad', '#1b77c9'], ['#8a5be0', '#ff6f91'], ['#24b8d6', '#6d5be0'], ['#ff5d7a', '#8f4fd6'], ['#2fc48d', '#1c86b8']] },
    { name: 'Neve', top: '#3f7fd0', low: '#b9dcff', sun: '#ffffff', sunAt: [-1.1, 0.3, -1], light: '#fff4e6', amb: '#cfe4ff', gnd: '#c2d2e6', deep: '#235f9e', shallow: '#93dcf2', foam: '#ffffff', sand: '#e3f0fa', grass: '#ffffff', grass2: '#e6f2fc', stone: '#7f97b5', cloud: '#ffffff',
      tall: ['pine', 'pine'], miudos: ['rock:#8fa6c2', 'crystal:#8fdcff'], sea: 'rock:#e8f5ff', pole: ['#ffffff', '#ff5a6e'],
      towers: [['#ff5a6e', '#ff9d3d'], ['#ff7ab8', '#8a62f0'], ['#ff8a3d', '#ff5470'], ['#26c1b0', '#7a6cf0'], ['#f0508c', '#ff9a4a']] },
    { name: 'Vulcão', top: '#3b1430', low: '#f0643a', sun: '#ffe08a', sunAt: [0.9, 0.2, -1], light: '#ffd0a0', amb: '#ffb59a', gnd: '#c2452a', deep: '#e23c0c', shallow: '#ffc23a', foam: '#fff0a0', sand: '#6a4a4c', grass: '#54424c', grass2: '#463640', stone: '#33262f', cloud: '#c98a80', lava: 1,
      tall: ['dead', 'dead'], miudos: ['crystal:#ff5fa2', 'rock:#453640', 'crystal:#ffb02e'], sea: 'rock:#33262f', pole: ['#ffe2c0', '#ff7a3a'],
      towers: [['#5fe0b0', '#2fa6d8'], ['#4fe0c0', '#2f9fe0'], ['#ffb3c8', '#ff6f9c'], ['#a4f06a', '#38c48a'], ['#8fd8ff', '#7d8cff']] },
    { name: 'Doceria', top: '#ff8ac0', low: '#ffc4de', sun: '#ffffff', sunAt: [-1.1, 0.36, -1], light: '#fff2e8', amb: '#ffe0ee', gnd: '#ffc2d8', deep: '#22a9b4', shallow: '#a4f0dc', foam: '#ffffff', sand: '#ffe9c8', grass: '#ffb3d2', grass2: '#ffd0e4', stone: '#c98a5a', cloud: '#ffffff',
      tall: ['lolly:#ff5f9a', 'cane', 'lolly:#38bfe0'], miudos: ['rock:#ffffff', 'crystal:#8fe0c8'], sea: 'rock:#fff3e4', pole: ['#ffffff', '#ff5f9a'],
      towers: [['#38c9c0', '#4a8df0'], ['#a06bf0', '#ff7ab0'], ['#5fd08a', '#2fa6d8'], ['#ff9b3d', '#f0508c'], ['#4ab8f0', '#8d6bf0']] },
  ];

  const skyMat = () => new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { top: { value: col('#fff') }, low: { value: col('#fff') }, sun: { value: col('#fff') }, dir: { value: new T.Vector3() } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,low,sun,dir;
      void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(low,top,1.-exp(-h*5.5));
      float s=max(dot(n,normalize(dir)),0.);c+=sun*(pow(s,900.)*1.4+pow(s,60.)*.3+pow(s,9.)*.1);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  });
  const seaMat = () => new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, deep: { value: col('#fff') }, shallow: { value: col('#fff') }, foam: { value: col('#fff') }, fogC: { value: col('#fff') }, sun: { value: col('#fff') }, dir: { value: new T.Vector3() }, lava: { value: 0 }, seed: { value: 0 }, R: { value: 15 } },
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform float t,lava,R;uniform vec3 deep,shallow,foam,fogC,sun,dir;
      vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
      float cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=.5+.42*sin(t*.7+6.28*h2(i+g));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+vec2(1,1)).x,f.x),f.y);}
      void main(){vec2 p=w.xz;float dist=length(w-cameraPosition);
      float d=length(p)-R*.86+(n(p*.35)-.5)*3.2;
      vec3 c=mix(shallow,deep,smoothstep(-1.5,9.,d));
      c=mix(c,deep*.86,n(p*.09+t*.05)*.45);
      float k=cell(p*.62+vec2(n(p*.5+t*.2),n(p*.5-t*.2))*.5);
      float near=exp(-dist*.022);
      float lines=smoothstep(.09,.0,k);
      c=mix(c,mix(shallow,foam,.45),lines*(.5*near)*(lava>.5?1.7:1.));
      float wv=sin(d*2.3-t*1.5+n(p*1.1)*4.);
      c=mix(c,foam,smoothstep(.72,.95,wv)*smoothstep(4.6,.2,d)*.85);
      c=mix(c,foam,smoothstep(1.1,.0,d)*.55);
      vec3 v=normalize(cameraPosition-w);vec3 nn=normalize(vec3(n(p*1.3+t*.6)-.5,2.2,n(p*1.3-t*.5+9.)-.5));
      float sp=pow(max(dot(reflect(-normalize(dir),nn),v),0.),70.);c+=sun*sp*.55;
      float fr=pow(1.-max(v.y,0.),4.);c=mix(c,fogC,fr*.45);
      c=mix(c,fogC,smoothstep(40.,165.,dist));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  });

  function poleTexture(a, b) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const x = c.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, 128, 128);
    x.fillStyle = b; for (let k = -1; k < 2; k++) { x.beginPath(); x.moveTo(0, k * 128 + 128); x.lineTo(128, k * 128); x.lineTo(128, k * 128 + 42); x.lineTo(0, k * 128 + 170); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < 8; i++) x.fillRect(i * 16, 0, 1.5, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }

  class Scenery {
    constructor(scene, renderer) {
      this.scene = scene; this.renderer = renderer;
      this.sky = new T.Mesh(new T.SphereGeometry(200, 32, 24), skyMat()); this.sky.renderOrder = -10; this.sky.frustumCulled = false;
      this.sea = new T.Mesh(new T.PlaneGeometry(460, 460).rotateX(-Math.PI / 2), seaMat());
      this.hemi = new T.HemisphereLight('#fff', '#888', 1.35);
      this.dir = new T.DirectionalLight('#fff', 2.15); this.dir.castShadow = true;
      const s = this.dir.shadow; s.mapSize.set(2048, 2048); s.camera.left = -7; s.camera.right = 7; s.camera.top = 9; s.camera.bottom = -7; s.camera.near = 1; s.camera.far = 40; s.bias = -0.0006; s.normalBias = 0.03; s.radius = 3;
      this.fill = new T.DirectionalLight('#fff', 0.55); this.fill.position.set(5, 1.5, 9);
      scene.add(this.sky, this.sea, this.hemi, this.dir, this.dir.target, this.fill);
      scene.fog = new T.Fog('#fff', 42, 170);
      this.vmat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide, envMapIntensity: 0.35 });
      this.cmat = new T.MeshStandardMaterial({ roughness: 1, emissive: '#fff', emissiveIntensity: 0.3, envMapIntensity: 0.3 });
      this.geo = {}; this.floaters = []; this.clouds = [];
    }
    prop(key) {
      if (this.geo[key]) return this.geo[key];
      const [k, c] = key.split(':'); return this.geo[key] = M.PROPS[k](c);
    }
    // Reflexos do ambiente, tirados do próprio céu do mundo.
    env(th) {
      const s = new T.Scene(), sky = new T.Mesh(new T.SphereGeometry(20, 24, 16), skyMat());
      this.paintSky(sky.material, th); sky.material.uniforms.low.value.set(th.low); s.add(sky);
      const g = new T.Mesh(new T.CircleGeometry(19, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: th.gnd })); g.position.y = -3; s.add(g);
      const box = new T.Mesh(new T.BoxGeometry(6, 0.2, 5), new T.MeshBasicMaterial({ color: new T.Color(5, 5, 5) })); box.position.set(-5, 9, 4); s.add(box);
      const b2 = box.clone(); b2.scale.set(0.3, 1, 1.4); b2.position.set(8, 5, 6); s.add(b2);
      const p = new T.PMREMGenerator(this.renderer), rt = p.fromScene(s, 0.02); p.dispose();
      if (this.envRT) this.envRT.dispose(); this.envRT = rt; return rt.texture;
    }
    paintSky(m, th) { const u = m.uniforms; u.top.value.set(th.top); u.low.value.set(th.low); u.sun.value.set(th.sun); u.dir.value.set(...th.sunAt).normalize(); }

    build(theme, level, depth) {
      const th = this.th = THEMES[theme], rng = Tower.rngFrom(level * 31 + 5);
      this.paintSky(this.sky.material, th);
      const u = this.sea.material.uniforms; u.deep.value.set(th.deep); u.shallow.value.set(th.shallow); u.foam.value.set(th.foam); u.fogC.value.set(th.low); u.sun.value.set(th.sun); u.dir.value.set(...th.sunAt).normalize(); u.lava.value = th.lava ? 1 : 0;
      this.scene.fog.color.set(th.low); this.hemi.color.set(th.amb); this.hemi.groundColor.set(th.gnd); this.dir.color.set(th.light); this.cmat.color.set(th.cloud); this.cmat.emissive.set(th.cloud);
      if (this.envFor !== theme) { this.scene.environment = this.env(th); this.envFor = theme; }
      if (this.group) { this.scene.remove(this.group); this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.geometry.dispose(); }); }
      const g = this.group = new T.Group(); this.floaters = []; this.clouds = []; this.scene.add(g);
      const base = -depth, water = base - 1.22; this.water = water; this.base = base;
      this.sea.position.y = water;
      const seed = 3 + theme * 2.7 + (level % 7), land = new T.Mesh(M.island(th, seed), this.vmat); land.userData.own = 1; land.position.y = water; land.receiveShadow = true; g.add(land);
      // base de pedra
      const plinth = new T.Mesh(M.merge([[new T.CylinderGeometry(3.3, 3.5, 0.34, 48), '#fff6e4', [0, -0.17, 0]], [new T.CylinderGeometry(3.75, 4.0, 0.34, 48), th.stone, [0, -0.44, 0]], [new T.TorusGeometry(3.05, 0.07, 8, 60), th.pole[1], [0, 0.0, 0], [Math.PI / 2, 0, 0]], [new T.TorusGeometry(1.0, 0.05, 8, 40), th.pole[1], [0, 0.0, 0], [Math.PI / 2, 0, 0]],
        ...Array.from({ length: 12 }, (_, i) => [new T.BoxGeometry(0.4, 0.2, 0.34), i % 2 ? th.pole[1] : '#ffffff', [Math.cos(i / 12 * TAU) * 3.86, -0.2, Math.sin(i / 12 * TAU) * 3.86], [0, -i / 12 * TAU, 0]])]), this.vmat);
      plinth.userData.own = 1; plinth.position.y = base; plinth.receiveShadow = true; g.add(plinth);
      const put = (key, list, shadow) => {
        const im = new T.InstancedMesh(this.prop(key), this.vmat, list.length), m = new T.Matrix4(), q = new T.Quaternion();
        list.forEach((o, i) => { q.setFromEuler(new T.Euler(0, o.r, 0)); m.compose(new T.Vector3(o.x, o.y, o.z), q, new T.Vector3(o.s, o.s, o.s)); im.setMatrixAt(i, m); });
        im.castShadow = !!shadow; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); return im;
      };
      const spots = {}, add = (k, o) => (spots[k] = spots[k] || []).push(o), taken = [];
      const place = (keys, n, r0, r1, sc, gap) => {
        for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) {
          const a = rng() * TAU, r = r0 + rng() * (r1 - r0), x = Math.cos(a) * r, z = Math.sin(a) * r;
          if (z > 0 && Math.abs(x) < 3.4 + z * 0.55 && gap > 1) continue;     // deixa livre a frente da câmera
          const h = M.heightAt(x, z, seed); if (h < 0.28 || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < gap)) continue;
          taken.push([x, z]); add(keys[Math.floor(rng() * keys.length)], { x, y: water + h - 0.06, z, r: rng() * TAU, s: sc * (0.8 + rng() * 0.5) }); i++;
        }
      };
      place(th.tall, 20, 5, 13, 1.25, 1.5); place(th.miudos, 34, 4.4, 13.5, 0.85, 0.7);
      const foam = [];
      for (let i = 0; i < 16; i++) { // ilhotas e pedras ao longe
        const a = rng() * TAU, r = 24 + rng() * 60; const s = 2.5 + rng() * 4, x = Math.cos(a) * r, z = Math.sin(a) * r;
        add(th.sea === 'boat' ? 'rock:#a99a8a' : th.sea, { x, y: water - s * 0.14, z, r: rng() * 6, s }); foam.push([x, z, s]);
      }
      const ring = new T.InstancedMesh(this.foamGeo = this.foamGeo || new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2), this.foamMat = this.foamMat || new T.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }), foam.length * 2), fm = new T.Matrix4();
      this.foamMat.color.set(th.foam); // espuma em volta das pedras
      foam.forEach(([x, z, s], i) => [0.95, 1.25].forEach((k, j) => ring.setMatrixAt(i * 2 + j, fm.makeScale(s * k, 1, s * k).setPosition(x, water + 0.05 + j * 0.03, z))));
      ring.frustumCulled = false; g.add(ring);
      for (const k in spots) put(k, spots[k], true);
      if (th.sea === 'boat') for (let i = 0; i < 5; i++) { const b = new T.Mesh(this.prop('boat'), this.vmat), a = 3.5 + i * 0.75 + rng() * 0.3, r = 19 + rng() * 9; b.position.set(Math.cos(a) * r, water, Math.sin(a) * r); b.rotation.y = rng() * 6; b.scale.setScalar(1.3); g.add(b); this.floaters.push(b); }
      // nuvens ao longo da descida: as da frente ficam só nas laterais
      const cg = this.prop('cloud'), n = Math.round(10 + depth * 0.42);
      for (let i = 0; i < n; i++) {
        const c = new T.Mesh(cg, this.cmat), far = 9 + Math.pow(rng(), 1.4) * 60, side = (rng() - 0.5) * (18 + far * 1.5);
        c.position.set(side, 3 - rng() * (depth - 5), -far); c.scale.setScalar(0.7 + rng() * 1.2 + far * 0.035); c.rotation.y = rng() * 0.8 - 0.4;
        c.userData.v = 0.15 + rng() * 0.3; g.add(c); this.clouds.push(c);
      }
    }
    update(dt, t, camera, focusY) {
      this.sky.position.copy(camera.position); this.sea.material.uniforms.t.value = t;
      this.dir.position.set(-4.5, focusY + 13, 6.5); this.dir.target.position.set(0, focusY - 1, 0);
      for (const c of this.clouds) { c.position.x += c.userData.v * dt; const lim = 16 - c.position.z * 0.9; if (c.position.x > lim) c.position.x = -lim; }
      this.floaters.forEach((b, i) => { b.position.y = this.water + Math.sin(t * 1.3 + i) * 0.1; b.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.06; });
    }
  }
  window.World = { THEMES, Scenery, poleTexture };
})();
