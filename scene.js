/* 3D scenes for the CCHS site. Needs three.js (global THREE).
   CCHS3D.campus(canvas, opts) -> the campus model; CCHS3D.breath(canvas, opts) -> the breathing dove. */
(() => {
const T = window.THREE;
if (!T) return;
let seed = 11;
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const col = x => new T.Color(x);
const mix = (a, b, t) => col(a).lerp(col(b), t);
const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .85, metalness: 0, ...o });
const V = (x, y, z) => new T.Vector3(x, y, z);
const damp = (a, b, l, dt) => b + (a - b) * Math.exp(-l * dt);

function texture(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
  return t;
}
function add(parent, geo, mat, x = 0, y = 0, z = 0, shadow = 3) {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !!(shadow & 1); m.receiveShadow = !!(shadow & 2); parent.add(m); return m;
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d);

/* ---------- The folded-paper dove from the CCHS seal ---------- */
function facets(tris, colours) {
  const p = [], c = [];
  tris.forEach((t, i) => { const k = col(colours[i % colours.length]); t.forEach(v => { p.push(...v); c.push(k.r, k.g, k.b); }); });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  g.computeVertexNormals(); return g;
}
function makeDove() {
  const paper = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .6, flatShading: true, emissive: "#4f6f9c", emissiveIntensity: .5 });
  const gold = new T.LineBasicMaterial({ color: "#e0a63c" });
  const part = (tris, cs) => { const g = facets(tris, cs), o = new T.Group(); const m = new T.Mesh(g, paper); m.castShadow = true; o.add(m, new T.LineSegments(new T.EdgesGeometry(g, 1), gold)); return o; };
  const dove = new T.Group();
  const beak = [0, .16, 1.75], crown = [0, .42, 1.2], chest = [0, -.42, .55], back = [0, .28, .05], sl = [-.32, .06, .55], sr = [.32, .06, .55], rump = [0, .02, -.95], tl = [-.55, .1, -2], tr = [.55, .1, -2], tm = [0, -.02, -1.6];
  dove.add(part([[beak, crown, sl], [beak, sr, crown], [beak, sl, chest], [beak, chest, sr], [crown, back, sl], [crown, sr, back], [sl, rump, chest], [sr, chest, rump], [sl, back, rump], [sr, rump, back], [rump, tl, tm], [rump, tm, tr]],
    ["#ffffff", "#f2f7fd", "#dbe9f7", "#c6dcf1", "#ffffff", "#eaf2fb", "#b9d3ec", "#a9c8e6", "#f7fbff", "#dfebf8", "#ffffff", "#cfe1f3"]));
  const wings = [-1, 1].map(s => {
    const inner = new T.Group(), outer = new T.Group(), q = a => [a[0] * s, a[1], a[2]];
    inner.position.set(.22 * s, .14, 0);
    inner.add(part([[[0, 0, .7], [1.5, .08, .75], [0, 0, -.1]], [[0, 0, -.1], [1.5, .08, .75], [1.35, 0, -.55]], [[0, 0, -.1], [1.35, 0, -.55], [0, 0, -.65]]].map(t => t.map(q)), ["#ffffff", "#dceaf8", "#b7d2ec"]));
    outer.position.set(1.42 * s, .04, 0);
    outer.add(part([[[.08, .04, .75], [1.2, .05, .35], [-.07, -.04, -.55]], [[1.2, .05, .35], [2.1, 0, -.75], [-.07, -.04, -.55]]].map(t => t.map(q)), ["#f4f9ff", "#c3daf0"]));
    inner.add(outer); dove.add(inner); return { s, inner, outer };
  });
  dove.flap = (a, b) => wings.forEach(w => { w.inner.rotation.z = a * w.s; w.outer.rotation.z = b * w.s; });
  return dove;
}

/* ---------- Campus ---------- */
const FH = 3.7, BASE = 1.6;
const ROOMS = {
  249: { block: 2, f: 3, c: 4, floor: "third floor" },
  348: { block: 3, f: 3, c: 6, floor: "third floor" },
  100: { block: 3, f: 3, c: 1, floor: "third floor" },
  79: { block: 3, f: 2, c: 2, floor: "second floor" },
  515: { block: 5, f: 1, c: 5, floor: "first floor" },
  303: { block: 3, f: 0, c: 6, floor: "ground floor", health: true }
};

function campus(canvas, opts) {
  const reduced = opts.reduced;
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  gl.toneMapping = T.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 900);
  scene.fog = new T.Fog("#27497c", 110, 420);

  /* Sky: evening for Counselling, morning for Health Services */
  const sky = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { m: { value: 0 } },
    vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 p;uniform float m;vec3 g(vec3 a,vec3 b,vec3 c,vec3 d,float h){return h<.055?mix(a,b,smoothstep(0.,.055,h)):h<.15?mix(b,c,smoothstep(.055,.15,h)):mix(c,d,smoothstep(.15,.5,h));}
    void main(){float h=max(p.y,0.);vec3 e=g(vec3(.86,.4,.1),vec3(.34,.2,.23),vec3(.03,.075,.19),vec3(.006,.018,.06),h);
    vec3 d=g(vec3(1.,.9,.74),vec3(.8,.89,.95),vec3(.42,.69,.9),vec3(.13,.4,.72),h);
    float s=max(dot(normalize(p),normalize(vec3(.42,.06,-.9))),0.);e+=vec3(.9,.42,.1)*pow(s,40.)*.45;d+=vec3(1.,.8,.5)*pow(s,30.)*.5;
    gl_FragColor=vec4(mix(e,d,m),1.);
    #include <colorspace_fragment>
    }`
  });
  scene.add(new T.Mesh(new T.SphereGeometry(600, 32, 20), sky));
  const starPos = []; for (let i = 0; i < 420; i++) { const a = rnd(Math.PI * 2), h = rnd(.22, .95), r = Math.sqrt(1 - h * h); starPos.push(Math.cos(a) * r * 560, h * 560, Math.sin(a) * r * 560); }
  const starGeo = new T.BufferGeometry(); starGeo.setAttribute("position", new T.Float32BufferAttribute(starPos, 3));
  const stars = new T.Points(starGeo, new T.PointsMaterial({ color: "#fff3d8", size: 1.6, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })); scene.add(stars);

  const hemi = new T.HemisphereLight("#8fb0ea", "#4a3423", 1), sun = new T.DirectionalLight("#ffb672", 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
  Object.assign(sun.shadow.camera, { left: -68, right: 68, top: 60, bottom: -50, near: 10, far: 230 }); scene.add(hemi, sun);

  /* Ground, podium and steps */
  const world = new T.Group(); scene.add(world);
  const lawn = std("#587a45"), stone = std("#d8c6ab"), cream = std("#efe3cf"), wood = std("#6b4028"), white = std("#f6f1e6");
  add(world, new T.CircleGeometry(430, 64).rotateX(-Math.PI / 2), lawn, 0, 0, 0, 2);
  const pave = texture(256, 256, (g, w) => { g.fillStyle = "#dccbb2"; g.fillRect(0, 0, w, w); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const k = rnd(-9, 9) | 0; g.fillStyle = `rgb(${219 + k},${201 + k},${175 + k})`; g.fillRect(x * 64 + 1, y * 64 + 1, 62, 62); } });
  pave.repeat.set(26, 26);
  const podTop = std("#ffffff", { map: pave });
  add(world, new T.CylinderGeometry(50, 50.5, BASE, 96), [stone, podTop, stone], 0, BASE / 2, -12);
  for (let i = 0; i < 5; i++) add(world, box(26 + i * .9, BASE * (5 - i) / 5, 2.6), i % 2 ? stone : cream, 0, BASE * (5 - i) / 10, 37.4 + i * 1.5);
  [-1, 1].forEach(s => add(world, box(2.4, BASE + .9, 10), std("#b9694a"), s * 15.6, (BASE + .9) / 2, 40));
  add(world, new T.CylinderGeometry(7, 7.3, .5, 48), stone, 0, BASE + .25, 13);
  add(world, new T.CylinderGeometry(6.4, 6.4, .55, 48), std("#4f7a3c"), 0, BASE + .3, 13);
  const path = std("#cdb99a"); add(world, new T.PlaneGeometry(24, 60).rotateX(-Math.PI / 2), path, 0, .03, 73, 2);

  /* Buildings */
  const brickTex = texture(256, 256, (g, w) => { g.fillStyle = "#c98a6a"; g.fillRect(0, 0, w, w); for (let r = 0; r < 16; r++) for (let i = -1; i < 5; i++) { const k = rnd(-14, 14) | 0; g.fillStyle = `rgb(${176 + k},${88 + (k * .7 | 0)},${60 + (k * .5 | 0)})`; g.fillRect(i * 64 + (r % 2 ? 32 : 0) + 1, r * 16 + 1, 61, 13.5); } });
  const brick = (w, h) => { const t = brickTex.clone(); t.needsUpdate = true; t.repeat.set(w / 5, h / 5); return std("#ffffff", { map: t }); };
  const sheen = texture(64, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, "#ffffff"); l.addColorStop(.46, "#e3e3e3"); l.addColorStop(.47, "#f6f6f6"); l.addColorStop(.6, "#d2d2d2"); l.addColorStop(1, "#b4b4b4"); g.fillStyle = l; g.fillRect(0, 0, w, h); });
  const signs = [];
  const sign = (text, w, h, bg, fg) => new T.MeshBasicMaterial({ map: texture(512, Math.round(512 * h / w), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.font = `600 ${H * .62}px "Cormorant Garamond",Georgia,serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, W / 2, H * .53); }) });
  const blocks = {};
  const M = new T.Matrix4(), Q = new T.Quaternion(), UP = V(0, 1, 0);

  function building(n, w, d, cols, x, z, rot, tower) {
    const g = new T.Group(); g.position.set(x, BASE, z); g.rotation.y = rot; world.add(g);
    const H = FH * 4, sp = (w - 2.4) / cols, ww = sp * .66, wh = 2.15, wins = [];
    const fb = brick(w, H), sd = brick(d, H);
    add(g, box(w, H, d), [sd, sd, cream, cream, fb, fb], 0, H / 2, 0);
    for (let f = 0; f <= 4; f++) add(g, box(w + .9, .34, d + .9), cream, 0, f * FH + (f ? 0 : .17), 0);
    [-1, 1].forEach(s => [-1, 1].forEach(k => add(g, box(1.1, H, 1.1), cream, s * (w / 2 - .2), H / 2, k * (d / 2 - .2))));
    add(g, box(w + .9, .9, .35), cream, 0, H + .5, d / 2 + .25); add(g, box(w + .9, .9, .35), cream, 0, H + .5, -d / 2 - .25);
    [-1, 1].forEach(s => add(g, box(.35, .9, d + .8), cream, s * (w / 2 + .25), H + .5, 0));
    add(g, box(w * .3, 2, d * .5), white, w * .18, H + 1, -1);
    const mid = (cols - 1) / 2;
    for (let f = 0; f < 4; f++) {
      for (let c = 0; c < cols; c++) if (f || Math.abs(c - mid) > 1) wins.push({ f, c, p: V(-w / 2 + 1.2 + sp * (c + .5), f * FH + 2, d / 2), r: 0, w: ww });
      const sc = Math.floor((d - 2) / 2.9);
      [-1, 1].forEach(s => { for (let c = 0; c < sc; c++) wins.push({ f, c: -1, p: V(s * w / 2, f * FH + 2, (c - (sc - 1) / 2) * 2.9), r: s * Math.PI / 2, w: 1.8 }); });
    }
    const frames = new T.InstancedMesh(box(1, 1, 1), white, wins.length), glass = new T.InstancedMesh(box(1, 1, 1), new T.MeshBasicMaterial({ map: sheen }), wins.length), mull = new T.InstancedMesh(box(1, 1, 1), white, wins.length);
    frames.castShadow = true; frames.receiveShadow = true;
    wins.forEach(v => {
      const lit = rnd() < .46;
      v.eve = lit ? mix("#ff9d2e", "#ffd791", rnd()).multiplyScalar(rnd(.9, 1.5)) : mix("#0f2140", "#2a4672", rnd());
      v.morn = mix("#6fb1dc", "#e4f3fd", rnd()).multiplyScalar(rnd(.75, 1.05));
    });
    const place = (i, on) => {
      const v = wins[i], k = on ? 1 : 0; Q.setFromAxisAngle(UP, v.r);
      const nrm = V(0, 0, 1).applyQuaternion(Q), at = o => v.p.clone().addScaledVector(nrm, o);
      frames.setMatrixAt(i, M.compose(at(.04), Q, V((v.w + .36) * k, (wh + .36) * k, .3 * k)));
      glass.setMatrixAt(i, M.compose(at(.16), Q, V(v.w * k, wh * k, .14 * k)));
      mull.setMatrixAt(i, M.compose(at(.22), Q, V(.1 * k, wh * k, .12 * k)));
      frames.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = mull.instanceMatrix.needsUpdate = true;
    };
    wins.forEach((v, i) => place(i, true)); g.add(frames, glass, mull);
    /* Entrance */
    const dz = d / 2;
    const door = new T.MeshBasicMaterial({ map: sheen }); signs.push(m => door.color.copy(mix("#ffc56b", "#a9d3ee", m)).multiplyScalar(1.15));
    add(g, box(sp * 2.1, 2.9, .2), door, 0, 1.55, dz + .1, 0);
    [-1.05, -.35, .35, 1.05].forEach(k => add(g, box(.14, 2.9, .2), wood, k * sp, 1.55, dz + .2));
    add(g, box(sp * 2.7, .5, 3.4), white, 0, 3.35, dz + 1.6);
    [-1, 1].forEach(s => add(g, new T.CylinderGeometry(.2, .2, 3.1, 12), white, s * sp * 1.15, 1.6, dz + 2.9));
    const sg = add(g, box(5.6, 1.35, .22), [white, white, white, white, sign("Block " + n, 5.6, 1.35, "#0b1f3a", "#ffffff"), white], 0, 4.3, dz + 3, 1);
    /* Louvred stair tower, after the one behind the campus steps */
    if (tower) {
      const tx = tower * (w / 2 + 1.6), tg = new T.MeshBasicMaterial({ map: sheen }); signs.push(m => tg.color.copy(mix("#f2a23f", "#9fcdea", m)));
      add(g, new T.CylinderGeometry(3.1, 3.1, H + 1.4, 32), tg, tx, H / 2 + .7, 1.6, 1);
      add(g, new T.CylinderGeometry(3.6, 3.6, .5, 32), cream, tx, H + 1.5, 1.6); add(g, new T.CylinderGeometry(3.7, 3.7, .6, 32), cream, tx, .3, 1.6);
      const sl = new T.InstancedMesh(box(.16, H + 1.2, .46), std("#8a6a55"), 30); sl.castShadow = true;
      for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2; Q.setFromAxisAngle(UP, a); sl.setMatrixAt(i, M.compose(V(tx + Math.sin(a) * 3.45, H / 2 + .7, 1.6 + Math.cos(a) * 3.45), Q, V(1, 1, 1))); }
      g.add(sl);
    }
    blocks[n] = { g, w, d, sp, wins, glass, place };
  }
  building(3, 31, 11, 9, 0, -17, 0, -1);
  building(2, 23, 10, 7, -32, 0, .62, -1);
  building(5, 23, 10, 7, 32, 0, -.62, 1);

  /* People, small and simple */
  const skin = ["#8d5a3a", "#a8704a", "#6f442b", "#b98258"], cloth = ["#e48a1f", "#2f6fb5", "#12807c", "#c9305f", "#7db4e0", "#f1ece0", "#5a3a86", "#1f2f4a"];
  function person(parent, x, y, z, ry, c, sit) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
    const m = std(c), sk = std(skin[rnd(4) | 0]);
    if (sit) { add(g, new T.CylinderGeometry(.2, .34, .85, 10), m, 0, .5, 0); add(g, box(.6, .24, .75), m, 0, .16, .4); add(g, box(.52, .55, .2), std("#24324c"), 0, -.18, .72); }
    else { add(g, new T.CylinderGeometry(.2, .36, 1.35, 10), m, 0, .7, 0); }
    const hy = sit ? 1.16 : 1.62; add(g, new T.SphereGeometry(.22, 14, 12), sk, 0, hy, 0); add(g, new T.SphereGeometry(.245, 14, 10, 0, 7, 0, 1.7), std("#1d1310"), 0, hy + .03, -.04); return g;
  }
  for (let i = 0; i < 17; i++) { const r = i % 3; person(world, (i - 8) * 1.36 + rnd(-.25, .25), BASE * (4 - r) / 5 + .06 + (r ? 0 : 0), 38.2 + r * 1.5, rnd(-.3, .3), cloth[i * 3 % 8], true); }
  [[-9, 22, 1], [-8, 22.6, -2], [9, 4, 2.4], [10.2, 4.6, -1], [-16, 10, .5], [17, 18, -2], [18.2, 17.4, 1], [3, 27, 3], [-3.4, -8, 0], [24, 24, -2.2], [-24, 24, 2]].forEach(([x, z, r], i) => person(world, x, BASE, z, r, cloth[i % 8]));

  /* Trees and planting */
  const leaf = [], cone = [], trunk = [];
  const round = (x, z, s, y = 0) => { trunk.push([x, y + 1.3 * s, z, s]); const n = 4; for (let i = 0; i < n; i++) { const a = rnd(7); leaf.push([x + Math.cos(a) * s * (i ? 1.1 : 0), y + s * (i ? rnd(2.6, 3.7) : 4.1), z + Math.sin(a) * s * (i ? 1.1 : 0), s * (i ? rnd(1.1, 1.6) : 1.75)]); } };
  const pine = (x, z, s, y = 0) => { trunk.push([x, y + .9 * s, z, s]); for (let i = 0; i < 5; i++) cone.push([x, y + (1.9 + i * 1.35) * s, z, (2 - i * .34) * s, 1.9 * s]); };
  [[-19, 30, 1.1], [20, 30, 1.1], [-33, 24, 1.3], [34, 24, 1.25], [-18.6, -4, .9], [19, -4, .9]].forEach(t => round(t[0], t[1], t[2], BASE));
  [[-19.6, -14, 1.35], [20.4, -14, 1.35], [23, -22, 1.6], [-25, -24, 1.7]].forEach(t => pine(t[0], t[1], t[2], BASE));
  for (let i = 0; i < 120; i++) { const a = rnd(Math.PI * 2), r = rnd(57, 165), x = Math.sin(a) * r, z = Math.cos(a) * r - 12; if (z > 18 && Math.abs(x) < 34 + (z - 18) * .75) continue; if (x < 0 && z > 4 && r < 105) continue; rnd() < .3 ? pine(x, z, rnd(1.5, 2.8)) : round(x, z, rnd(1.4, 2.7)); }
  const inst = (geo, mat, list, f) => { const m = new T.InstancedMesh(geo, mat, list.length); list.forEach((v, i) => f(m, v, i)); m.castShadow = m.receiveShadow = true; world.add(m); return m; };
  Q.identity();
  inst(new T.CylinderGeometry(.22, .34, 2.8, 8), std("#5b3d2a"), trunk, (m, v, i) => m.setMatrixAt(i, M.compose(V(v[0], v[1], v[2]), Q, V(v[3], v[3], v[3]))));
  inst(new T.IcosahedronGeometry(1, 1), std("#ffffff", { flatShading: true }), leaf, (m, v, i) => { m.setMatrixAt(i, M.compose(V(v[0], v[1], v[2]), Q, V(v[3], v[3] * .9, v[3]))); m.setColorAt(i, mix("#3f6b33", "#86a64d", rnd())); });
  inst(new T.ConeGeometry(1, 1, 9), std("#ffffff", { flatShading: true }), cone, (m, v, i) => { m.setMatrixAt(i, M.compose(V(v[0], v[1], v[2]), Q, V(v[3], v[4], v[3]))); m.setColorAt(i, mix("#274d33", "#46733f", rnd())); });
  const fl = []; for (let i = 0; i < 130; i++) { const a = rnd(7), r = Math.sqrt(rnd()) * 5.9; fl.push([Math.cos(a) * r, BASE + .75, 13 + Math.sin(a) * r, rnd(.22, .42)]); }
  inst(new T.IcosahedronGeometry(1, 0), std("#ffffff", { flatShading: true }), fl, (m, v, i) => { m.setMatrixAt(i, M.compose(V(v[0], v[1], v[2]), Q, V(v[3], v[3], v[3]))); m.setColorAt(i, col(["#f29a1c", "#ffc64a", "#e2711d", "#fff1c9", "#6d9a48"][i % 5])); });
  /* Hills */
  for (let i = 0; i < 26; i++) { const a = -Math.PI * .98 + i / 25 * Math.PI * .96 , r = rnd(290, 380), h = rnd(15, 34); const m = add(world, new T.ConeGeometry(rnd(70, 130), h, 9, 1), std("#4d6b6a", { flatShading: true }), Math.cos(a) * r, h / 2 - 3, Math.sin(a) * r, 0); m.rotation.y = rnd(6); }

  /* Lamps */
  const glowTex = texture(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,214,140,1)"); r.addColorStop(.25, "rgba(255,176,74,.45)"); r.addColorStop(1, "rgba(255,150,40,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const glow = new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), bulb = new T.MeshBasicMaterial({ color: "#ffe2ac" }), iron = std("#22304a");
  [[-11, 31], [11, 31], [-25, 15], [25, 15], [-19.5, 3], [19.5, 3], [-17.5, 45], [17.5, 45]].forEach(([x, z]) => {
    const y = z > 40 ? 0 : BASE; add(world, new T.CylinderGeometry(.09, .13, 4.2, 8), iron, x, y + 2.1, z); add(world, new T.SphereGeometry(.34, 14, 12), bulb, x, y + 4.4, z, 0);
    const s = new T.Sprite(glow); s.position.set(x, y + 4.4, z); s.scale.setScalar(6.5); world.add(s);
  });
  const warm = [[0, -6], [-25, 9], [25, 9]].map(([x, z]) => { const l = new T.PointLight("#ffab52", 0, 34, 1.7); l.position.set(x, BASE + 5.5, z); scene.add(l); return l; });

  /* Rooms that slide out of the building */
  function tray(id, r) {
    const b = blocks[r.block], w = b.sp * 2 - .25, dep = 4.6, h = FH - .5, g = new T.Group(), slide = new T.Group();
    g.position.set(-b.w / 2 + 1.2 + b.sp * (r.c + 1), r.f * FH + .34, b.d / 2); g.add(slide); b.g.add(g);
    const wall = std(r.health ? "#eef6fb" : "#f7e7c8"), fl = std(r.health ? "#dfe8ec" : "#a8744a");
    add(slide, box(w, .22, dep), fl, 0, 0, dep / 2); add(slide, box(w, h, .16), wall, 0, h / 2, .1);
    [-1, 1].forEach(s => add(slide, box(.16, 1, dep), wall, s * (w / 2 - .08), .55, dep / 2)); add(slide, box(w, .5, .16), wall, 0, .3, dep - .08);
    const gold = std("#d98600", { roughness: .4 }); add(slide, box(w + .1, .1, dep + .1), gold, 0, -.14, dep / 2);
    if (r.health) {
      const sheet = std("#f7fbfd"), teal = std("#2a9aa0"), cur = std("#78c4ea", { side: T.DoubleSide }), blue = std("#0c4d8b");
      const cg = new T.PlaneGeometry(1.5, 2.3, 24, 1), p = cg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 13) * .09); cg.computeVertexNormals();
      [-1.6, .5].forEach(x => { add(slide, box(1.05, .34, 2.3), sheet, x, .55, 1.6); add(slide, box(1, .16, 1.5), teal, x, .78, 1.85); add(slide, box(.8, .16, .45), white, x, .82, .72); add(slide, box(1.1, .8, .1), blue, x, .7, .42); const k = add(slide, cg, cur, x - .82, 1.35, 1.2); k.rotation.y = Math.PI / 2; });
      add(slide, box(.5, 1.5, .06), blue, 2.05, 2.05, .2, 0); add(slide, box(1.5, .5, .06), blue, 2.05, 2.05, .21, 0);
      add(slide, box(1.3, .12, .7), wood, 1.95, .95, 2.6); add(slide, box(.1, .8, .6), wood, 1.4, .5, 2.6); add(slide, box(.1, .8, .6), wood, 2.5, .5, 2.6);
      person(slide, 1.95, .1, 1.75, 0, "#c9305f"); person(slide, 1.5, .1, 3.75, Math.PI - .3, "#f1ece0");
    } else {
      add(slide, new T.CylinderGeometry(1.5, 1.5, .05, 32), std("#e3c48e"), 0, .14, 2.5);
      const chair = (x, ry, c) => { const k = new T.Group(), m = std(c); k.position.set(x, .12, 2.5); k.rotation.y = ry; slide.add(k); add(k, box(1.05, .42, 1), m, 0, .3, 0); add(k, box(1.05, .85, .25), m, 0, .78, -.48); [-1, 1].forEach(s => add(k, box(.2, .62, 1), m, s * .56, .45, 0)); return k; };
      const a = chair(-1.45, 1.15, "#0c4d8b"), c = chair(1.45, -1.15, "#d98600");
      person(a, 0, .5, 0, 0, "#e8eef6", true); person(c, 0, .5, 0, 0, "#12807c", true);
      add(slide, new T.CylinderGeometry(.42, .42, .07, 20), wood, 0, .62, 2.3); add(slide, new T.CylinderGeometry(.07, .12, .5, 8), wood, 0, .36, 2.3); add(slide, new T.CylinderGeometry(.09, .07, .16, 10), white, .1, .73, 2.35);
      add(slide, box(1.1, .8, .07), gold, -.9, 2.15, .2, 0); add(slide, box(.95, .65, .08), std("#9cc9e6"), -.9, 2.15, .21, 0);
      add(slide, new T.CylinderGeometry(.05, .05, 2, 8), iron, 2.15, 1.1, .8); add(slide, new T.CylinderGeometry(.22, .42, .45, 16), new T.MeshBasicMaterial({ color: col("#ffc873").multiplyScalar(1.7) }), 2.15, 2.2, .8, 0);
      add(slide, new T.CylinderGeometry(.24, .18, .42, 10), std("#b9694a"), -2.2, .32, .75); for (let i = 0; i < 5; i++) add(slide, new T.IcosahedronGeometry(.3, 0), std("#4f8a3f", { flatShading: true }), -2.2 + rnd(-.22, .22), .85 + i * .13, .75 + rnd(-.2, .2));
    }
    const o = { id, r, b, g, slide, dep, t: 0, want: 0, shut: true, idx: b.wins.map((v, i) => v.f === r.f && (v.c === r.c || v.c === r.c + 1) ? i : -1).filter(i => i >= 0) };
    o.apply = () => { slide.position.z = -(1 - o.t) * (dep + .6); slide.visible = o.t > .002; const shut = o.t < .01; if (shut !== o.shut) { o.shut = shut; o.idx.forEach(i => b.place(i, shut)); } };
    o.apply(); return o;
  }
  const trays = Object.entries(ROOMS).map(([id, r]) => tray(id, r));
  const roomLight = new T.PointLight("#ffd9a0", 0, 13, 1.6); scene.add(roomLight);
  scene.updateMatrixWorld(true);

  /* Doves */
  const flock = [[2.1, 0], [1.5, .05], [1.3, .075]].map(([s, o]) => { const d = makeDove(); d.scale.setScalar(s); d.off = o; scene.add(d); return d; });
  const loop = new T.CatmullRomCurve3([V(-34, 24, 18), V(-12, 20, 30), V(12, 22, 26), V(36, 25, 10), V(34, 28, -24), V(4, 27, -38), V(-34, 29, -26)], true, "centripetal");
  const fly = t => flock.forEach((d, i) => {
    const u = ((reduced ? .17 : t * .016 + .12) + d.off) % 1, p = loop.getPointAt(u), n = loop.getPointAt((u + .012) % 1), n2 = loop.getPointAt((u + .05) % 1);
    d.position.copy(p).add(V(i * 1.4, i * 1.5, i * -1.2)); d.up.set(0, 1, 0); d.lookAt(n.add(V(i * 1.4, i * 1.5, i * -1.2)));
    const turn = Math.atan2(n2.x - p.x, n2.z - p.z) - Math.atan2(d.getWorldDirection(V(0, 0, 0)).x, d.getWorldDirection(V(0, 0, 0)).z); d.rotateZ(-T.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -.5, .5) * 1.4);
    d.visible = d.position.distanceTo(cam.position) > 34; const f = t * 5.2 + i * 1.7; d.flap(reduced ? .72 : Math.sin(f) * .62 + .22, reduced ? -.5 : Math.sin(f - 1.1) * .55 - .16);
  });

  /* Evening to morning */
  let mood = 0, wantMood = 0;
  const setMood = m => {
    sky.uniforms.m.value = m; stars.material.opacity = (1 - m) * .9; scene.fog.color.copy(mix("#31507f", "#d3e5f2", m));
    hemi.color.copy(mix("#8aa9e6", "#e2f1ff", m)); hemi.groundColor.copy(mix("#59402c", "#b7a17c", m)); hemi.intensity = 1.25 + m * .75;
    sun.color.copy(mix("#ffb06a", "#fff0d6", m)); sun.intensity = 1.35 + m * 2; sun.position.set(-62 + m * 104, 40 + m * 34, 66 + m * 4);
    gl.toneMappingExposure = 1.02 + m * .02; glow.opacity = (1 - m) * .95; bulb.color.copy(mix("#ffe2ac", "#f4efe4", m)); warm.forEach(l => l.intensity = (1 - m) * 260); signs.forEach(f => f(m));
    Object.values(blocks).forEach(b => { b.wins.forEach((v, i) => b.glass.setColorAt(i, v.eve.clone().lerp(v.morn, m))); b.glass.instanceColor.needsUpdate = true; });
    gl.shadowMap.needsUpdate = true;
  };
  setMood(0);

  /* Camera */
  let focus = null, yaw = 0, wantYaw = 0, px = 0, py = 0, narrow = false, W = 1, H = 1;
  const eye = V(0, 0, 0), aim = V(0, 0, 0), wEye = V(0, 0, 0), wAim = V(0, 0, 0);
  const goal = () => {
    if (!focus) { wAim.set(narrow ? 0 : 1.5, narrow ? 9 : 9.6, -2); wEye.set(narrow ? 0 : -15, narrow ? 27 : 21, narrow ? 158 : 118); return; }
    const t = trays.find(x => x.id === focus), q = t.b.g.getWorldQuaternion(new T.Quaternion()), n = V(0, 0, 1).applyQuaternion(q), s = V(1, 0, 0).applyQuaternion(q);
    const p = t.g.getWorldPosition(V(0, 0, 0)).addScaledVector(n, t.dep * .5), side = t.r.block === 5 ? -1 : 1, k = narrow ? 1.08 : 1;
    wAim.copy(p).add(V(0, t.r.f ? 2.5 : 1.7, 0)); wEye.copy(p).addScaledVector(n, 18.5 * k).addScaledVector(s, 5.5 * side * k).add(V(0, t.r.f ? 7.6 : 8.4, 0));
  };
  const lookNow = () => { const a = yaw + px * .05, d = eye.clone().sub(aim).applyAxisAngle(UP, a); cam.position.copy(aim).add(d); cam.position.y += py * -1.2; cam.lookAt(aim); };
  const size = () => {
    const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); narrow = opts.narrow();
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, quality)); gl.setSize(W, H, false); cam.aspect = W / H;
    if (narrow) cam.clearViewOffset(); else cam.setViewOffset(W, H, -W * .185, 0, W, H);
    cam.updateProjectionMatrix(); goal(); if (reduced) settle();
  };
  const anchor = V(0, 0, 0);
  const label = () => {
    const t = focus && trays.find(x => x.id === focus); if (!t || t.t < .55) return opts.label(null);
    anchor.set(0, FH - .1, .2); t.slide.localToWorld(anchor).project(cam); opts.label(t.r, t.id, (anchor.x + 1) / 2 * W, (1 - anchor.y) / 2 * H);
  };
  const lightRoom = () => { const t = trays.reduce((a, b) => b.t > a.t ? b : a); t.slide.localToWorld(anchor.set(0, 3.4, 3)); roomLight.position.copy(anchor); roomLight.intensity = t.t * (t.r.health ? 20 : 30); roomLight.color.set(t.r.health ? "#ffffff" : "#ffcf8a"); };
  let quality = 2, time = 0, last = 0, raf = 0, on = true, slow = 0, frames = 0;
  const draw = () => { lookNow(); cam.updateMatrixWorld(); scene.updateMatrixWorld(); label(); gl.render(scene, cam); };
  const settle = () => { goal(); eye.copy(wEye); aim.copy(wAim); yaw = wantYaw; mood = wantMood; trays.forEach(t => { t.t = t.want; t.apply(); }); setMood(mood); scene.updateMatrixWorld(true); lightRoom(); fly(0); draw(); };
  const tick = now => {
    raf = on ? requestAnimationFrame(tick) : 0; const raw = (now - last) / 1000, dt = Math.min(.05, raw || .016); last = now; time += dt;
    if (raw < .5 && ++frames > 30 && frames < 400) { slow = raw > .036 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24 && quality > 1) { quality = quality > 1.5 ? 1.25 : 1; slow = 0; size(); } }
    if (Math.abs(mood - wantMood) > .002) { mood = damp(mood, wantMood, 2.6, dt); if (Math.abs(mood - wantMood) <= .002) mood = wantMood; setMood(mood); }
    let moving = false; trays.forEach(t => { if (Math.abs(t.t - t.want) > .001) { t.t = damp(t.t, t.want, t.want ? 2.6 : 5, dt); if (Math.abs(t.t - t.want) <= .001) t.t = t.want; t.apply(); moving = true; } });
    if (moving) { gl.shadowMap.needsUpdate = true; lightRoom(); }
    const l = 1.9; ["x", "y", "z"].forEach(k => { eye[k] = damp(eye[k], wEye[k], l, dt); aim[k] = damp(aim[k], wAim[k], l * 1.25, dt); });
    if (!drag) wantYaw = damp(wantYaw, focus ? 0 : Math.sin(time * .12) * .09, .5, dt);
    yaw = damp(yaw, wantYaw, 6, dt); fly(time); draw();
  };

  /* Drag to look around; vertical swipes still scroll the page */
  let drag = null; canvas.style.touchAction = "pan-y"; canvas.style.cursor = "grab";
  canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: wantYaw }; canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = "grabbing"; });
  canvas.addEventListener("pointermove", e => { if (!drag) return; const m = focus ? .75 : .6; wantYaw = T.MathUtils.clamp(drag.y - (e.clientX - drag.x) * .0045, -m, m); if (reduced) { yaw = wantYaw; draw(); } });
  ["pointerup", "pointercancel"].forEach(n => canvas.addEventListener(n, () => { drag = null; canvas.style.cursor = "grab"; }));
  if (!reduced) addEventListener("pointermove", e => { if (e.pointerType === "mouse") { px = damp(px, e.clientX / innerWidth * 2 - 1, 5, .016); py = damp(py, e.clientY / innerHeight * 2 - 1, 5, .016); } }, { passive: true });

  new ResizeObserver(size).observe(canvas); size(); goal(); eye.copy(wEye).add(V(-10, 16, 34)); aim.copy(wAim); scene.updateMatrixWorld(true); fly(0);
  const run = v => { on = v && !document.hidden; if (on && !raf && !reduced) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  let seen = true; new IntersectionObserver(x => { seen = x[0].isIntersecting; run(seen); }).observe(canvas); document.addEventListener("visibilitychange", () => run(seen));
  reduced ? settle() : run(true);
  return {
    rooms: ROOMS,
    focus(id) { focus = id && ROOMS[id] ? String(id) : null; trays.forEach(t => t.want = t.id === focus ? 1 : 0); wantYaw = 0; goal(); if (reduced) settle(); },
    mood(m) { wantMood = m; if (reduced) settle(); }
  };
}

/* ---------- The breathing dove ---------- */
function breath(canvas, opts) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 100); cam.position.set(0, 2.1, 13.5); cam.lookAt(0, .1, 0);
  scene.add(new T.HemisphereLight("#e4eeff", "#6d7fa6", 1.9)); const k = new T.DirectionalLight("#fff0d8", 2.6); k.position.set(-5, 7, 6); scene.add(k);
  const dove = makeDove(); dove.scale.setScalar(1.2); dove.rotation.set(.5, .32, 0); scene.add(dove);
  const ring = r => { const m = new T.Mesh(new T.TorusGeometry(r, .022, 8, 120), new T.MeshBasicMaterial({ color: "#e0a63c", transparent: true, opacity: .8 })); scene.add(m); return m; }; const rings = [ring(2.5), ring(2.62), ring(2.76)];
  let o = .6, want = .6, yaw = .32, wy = .32, t = 0, raf = 0, last = 0, span = 5;
  const draw = () => { const e = o * o * (3 - 2 * o), bob = opts.reduced ? 0 : Math.sin(t * .9) * .06; dove.flap(-.75 + e * 1.15, -.55 + e * .75); dove.position.y = -.35 + e * .55 + bob; dove.rotation.y = yaw; rings.forEach((r, i) => { r.scale.setScalar(.82 + e * .42 * (1 + i * .1)); r.material.opacity = .75 - i * .22; r.lookAt(cam.position); r.position.z = -2; }); gl.render(scene, cam); };
  const size = () => { const r = canvas.getBoundingClientRect(); gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(Math.max(1, r.width), Math.max(1, r.height), false); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); draw(); };
  const tick = n => { raf = requestAnimationFrame(tick); const dt = Math.min(.05, (n - last) / 1000 || .016); last = n; t += dt; const s = dt / span; o = Math.abs(want - o) < s ? want : o + Math.sign(want - o) * s; yaw = damp(yaw, wy, 3, dt); draw(); };
  canvas.addEventListener("pointermove", e => { const r = canvas.getBoundingClientRect(); wy = .32 + ((e.clientX - r.left) / r.width - .5) * 1.2; }); canvas.addEventListener("pointerleave", () => wy = .32);
  new ResizeObserver(size).observe(canvas); size();
  new IntersectionObserver(x => { cancelAnimationFrame(raf); raf = 0; if (x[0].isIntersecting && !opts.reduced) { last = performance.now(); raf = requestAnimationFrame(tick); } }).observe(canvas);
  return { open(v) { want = v; if (opts.reduced) { o = v; draw(); } } };
}
window.CCHS3D = { campus, breath };
})();
