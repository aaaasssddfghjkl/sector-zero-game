// 场景细节层：集装箱编号与警示贴花、叉车、货车、托盘、管线设备、暖黄工业灯、红色警报灯、远景飞行器与广告牌。
// 位置只由地图本身推算，不用随机数，同一张图每个玩家看到的完全一样。
window.GameMapDressing = (function () {
  const C = {
    amber: 0xc9851f, red: 0x9c2f2a, steel: 0x535c68, dark: 0x1c2027, rubber: 0x111317, wood: 0x6b5237, wood2: 0x523e29, concrete: 0x5c636d,
    tarp: 0x3f5a50, blue: 0x28506f, white: 0x7c858f, lampA: 0xffc766, lampR: 0xff4636, teal: 0x1f5358
  };
  const hash = (a, b, k = 0) => {
    let h = (Math.imul(Math.round(a * 10) + 7919, 374761393) ^ Math.imul(Math.round(b * 10) + 104729, 668265263) ^ Math.imul(k + 17, 2246822519)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // 贴花图集：每格 256×128，共 4 列 4 行
  function decalAtlas(number, compact) {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 512;
    const x = cv.getContext('2d');
    const cell = (i, fn) => { x.save(); x.translate((i % 4) * 256, Math.floor(i / 4) * 128); x.beginPath(); x.rect(2, 2, 252, 124); x.clip(); fn(); x.restore(); };
    const font = (s, w = 800) => { x.font = `${w} ${s}px "Microsoft YaHei",sans-serif`; };
    ['SE 0417', 'KX 2093', 'HD 7751', 'VR 3380', 'NT 1168', 'QL 9024'].forEach((id, i) => cell(i, () => {
      x.fillStyle = '#e8edf2';
      font(46, 900); x.fillText(id, 12, 52);
      font(20, 700); x.fillText(['星蚀联运 22G1', '断层物流 45R1', '环城货运 22T6'][i % 3], 14, 82);
      x.fillRect(14, 94, 150, 3);
      font(15, 700); x.fillText('毛重 30,480 KG   皮重 2,230 KG', 14, 117);
    }));
    const stripes = (a, b) => { x.fillStyle = a; x.fillRect(0, 0, 256, 128); x.fillStyle = b; for (let k = -2; k < 9; k++) { x.beginPath(); x.moveTo(k * 48, 128); x.lineTo(k * 48 + 24, 128); x.lineTo(k * 48 + 24 + 100, 0); x.lineTo(k * 48 + 100, 0); x.fill(); } };
    cell(6, () => stripes('#e9b02c', '#15171b'));
    cell(7, () => stripes('#c9382f', '#e9e9ea'));
    const warn = (i, text, sub, col, glyph) => cell(i, () => {
      x.fillStyle = col; x.fillRect(8, 8, 240, 112);
      x.fillStyle = '#121418'; x.beginPath(); x.moveTo(62, 22); x.lineTo(106, 102); x.lineTo(18, 102); x.fill();
      x.fillStyle = col; font(52, 900); x.textAlign = 'center'; x.fillText(glyph, 62, 95); x.textAlign = 'left';
      x.fillStyle = '#121418'; font(30, 900); x.fillText(text, 114, 62); font(17, 800); x.fillText(sub, 116, 92);
    });
    warn(8, '高压危险', 'HIGH VOLTAGE', '#f0b429', '!');
    warn(9, '禁止停留', 'KEEP CLEAR', '#e2574a', '×');
    warn(10, '注意叉车', 'FORKLIFT', '#f0b429', '!');
    // 三个阵营标志
    const emblem = (i, name, col, draw) => cell(i, () => { x.strokeStyle = x.fillStyle = col; x.lineWidth = 7; draw(); font(34, 900); x.fillText(name, 118, 62); font(16, 700); x.fillText('SECTOR ' + number, 120, 90); });
    emblem(11, '星蚀', '#53dcff', () => { x.beginPath(); x.arc(62, 64, 38, 0.6, 5.7); x.stroke(); x.beginPath(); x.arc(76, 64, 17, 0, 7); x.fill(); });
    emblem(12, '赤隼', '#ff6a55', () => { x.beginPath(); x.moveTo(20, 34); x.lineTo(62, 60); x.lineTo(104, 34); x.lineTo(76, 78); x.lineTo(62, 104); x.lineTo(48, 78); x.fill(); });
    emblem(13, '环城卫队', '#ffd25e', () => { x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(62 + 40 * Math.cos(k * Math.PI / 3), 64 + 40 * Math.sin(k * Math.PI / 3)); x.closePath(); x.stroke(); x.fillRect(56, 40, 12, 48); });
    cell(14, () => { x.strokeStyle = '#d8dde3'; x.lineWidth = 8; x.strokeRect(12, 12, 232, 104); font(66, 900); x.fillStyle = '#d8dde3'; x.fillText('P-' + number, 44, 88); });
    // 轮胎擦痕与油渍
    cell(15, () => { for (const y of [34, 86]) for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(8,9,12,${0.30 + 0.35 * Math.sin(k * 0.9) ** 2})`; x.fillRect(4 + k * 4, y + 7 * Math.sin(k * 0.06), 3, 13); } });
    // 磨损：让喷漆不那么新
    x.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(0,0,0,${0.25 + 0.5 * hash(k, 3)})`; x.fillRect(hash(k, 1) * 1024, hash(k, 2) * 512, 1 + hash(k, 4) * 5, 1 + hash(k, 5) * 2); }
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = compact ? 1 : 4;
    return tex;
  }

  function adTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 1024;
    const x = cv.getContext('2d');
    [['星蚀能源', '点亮每一座断层城市', '#0b2a4a', '#46e3ff'], ['环城快线', '十二分钟抵达核心区', '#3a0f3a', '#ff6ad5'], ['赤隼安保', '货到，人平安', '#421410', '#ff8a5c'], ['夜班食堂', '热汤整夜供应', '#3b2a08', '#ffd25e']].forEach(([a, b, bg, ink], i) => {
      const y = i * 256, g = x.createLinearGradient(0, y, 512, y + 256);
      g.addColorStop(0, '#05070f'); g.addColorStop(1, bg);
      x.fillStyle = g; x.fillRect(0, y, 512, 256);
      x.strokeStyle = ink; x.lineWidth = 6; x.strokeRect(8, y + 8, 496, 240);
      x.fillStyle = '#fff'; x.font = '900 88px "Microsoft YaHei",sans-serif'; x.fillText(a, 34, y + 122);
      x.fillStyle = ink; x.font = '700 34px "Microsoft YaHei",sans-serif'; x.fillText(b, 38, y + 190);
      for (let k = 0; k < 12; k++) x.fillRect(38 + k * 24, y + 212, 16, 8);
    });
    const t = new THREE.CanvasTexture(cv);
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.y = 0.25;
    return t;
  }

  // ctx 由 map.js 传入：{ buckets, group, colliders, crates, terminals, extractPoints, vehicles, spawns, inside, atlas, number, compact, open, halfX, halfZ }
  function dress(ctx) {
    const { buckets, colliders, compact, inside } = ctx;
    const propMat = new THREE.MeshStandardMaterial({ name: '场景设备', vertexColors: true, roughness: 0.62, metalness: 0.34 });
    const lampMat = new THREE.MeshBasicMaterial({ name: '工业灯', vertexColors: true, toneMapped: false });
    const decalMat = new THREE.MeshStandardMaterial({ name: '喷漆贴花', map: decalAtlas(ctx.number, compact), transparent: true, depthWrite: false, roughness: 0.8, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const glow = c => new THREE.MeshBasicMaterial({ map: ctx.atlas, color: c, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const amberGlow = glow(0xffa53a), redGlow = glow(0xff3a2a);
    const col = new Map(), color = h => { let c = col.get(h); if (!c) { c = new THREE.Color(h); if (h !== C.lampA && h !== C.lampR) c.convertSRGBToLinear().multiplyScalar(1.55); col.set(h, c); } return c; };
    const stats = { decals: 0, props: 0, lamps: 0, alarms: 0 };

    function put(geo, mat, hex, x, z, solid = false, casts = false) {
      const key = `dress_${mat.id}_${+solid}_${Math.round(x / 320)}_${Math.round(z / 320)}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, b = { material: mat, solid, casts, fixed: true, geoms: [], colors: mat.vertexColors ? [] : null });
      b.geoms.push(geo);
      if (b.colors) b.colors.push(color(hex));
    }
    // 以物件中心为原点摆放零件，再整体转向、平移
    function placer(x, z, yaw) {
      const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
      const add = (g, px, py, pz, hex, mat = propMat) => { g.translate(px, py, pz); g.applyMatrix4(m); put(g, mat, hex, x, z, mat === propMat, mat === propMat); };
      return {
        box: (px, py, pz, w, h, d, hex, mat) => add(new THREE.BoxGeometry(w, h, d), px, py, pz, hex, mat),
        wheel: (px, py, pz, r, w) => { add(new THREE.CylinderGeometry(r, r, w, compact ? 10 : 16).rotateZ(Math.PI / 2), px, py, pz, C.rubber); add(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.03, 8).rotateZ(Math.PI / 2), px, py, pz, C.steel); },
        tube: (px, py, pz, r, len, axis, hex) => { const g = new THREE.CylinderGeometry(r, r, len, compact ? 7 : 12); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); add(g, px, py, pz, hex); }
      };
    }
    function decal(i, x, y, z, w, h, yaw, flat = false) {
      const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, cx = (i % 4) * 256 + 3, cy = Math.floor(i / 4) * 128 + 3;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + 250 * uv.getX(k)) / 1024, 1 - (cy + 122 * (1 - uv.getY(k))) / 512);
      if (flat) g.rotateX(-Math.PI / 2);
      g.rotateY(yaw);
      g.translate(x, y, z);
      put(g, decalMat, 0, x, z);
      stats.decals++;
    }
    // 图集右下角的柔光圆
    function pool(mat, x, y, z, w, h, flat, yaw = 0) {
      const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (585 + 366 * uv.getX(k)) / 1024, 1 - (649 + 366 * (1 - uv.getY(k))) / 1024);
      if (flat) g.rotateX(-Math.PI / 2); else g.rotateY(yaw);
      g.translate(x, y, z);
      put(g, mat, 0, x, z);
    }

    const near = (list, x, z, r) => (list || []).some(p => Math.hypot((p.x ?? p[0]) - x, (p.z ?? p[1] ?? p[2]) - z) < r);
    const base = colliders.slice();
    function clear(x, z, hx, hz, gap, host) {
      if (!inside(x, z, 4)) return false;
      if (Math.abs(x) < 10 || Math.abs(z) < 10) return false; // 主干道不放东西
      if (near(ctx.crates, x, z, 4 + Math.max(hx, hz)) || near(ctx.terminals, x, z, 5) || near(ctx.extractPoints, x, z, 13) || near(ctx.spawns, x, z, 10) || near(ctx.vehicles, x, z, 7) || near(ctx.portals, x, z, 8)) return false;
      for (const c of colliders) if (c !== host && x + hx + gap > c.minX && x - hx - gap < c.maxX && z + hz + gap > c.minZ && z - hz - gap < c.maxZ) return false;
      return true;
    }
    const solid = (x, z, hx, hz, h) => colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: 0, maxY: h, prop: true });

    // ---------- 设备。局部坐标：X 为长边，Z 朝外 ----------
    const PROPS = {
      pallet: { hx: 1.5, hz: 0.75, h: 1.25, build(p, k) {
        for (const s of [-0.78, 0.78]) {
          p.box(s, 0.09, 0, 1.3, 0.05, 1.2, C.wood); for (const d of [-0.5, 0, 0.5]) p.box(s, 0.035, d, 1.3, 0.07, 0.12, C.wood2);
          const h = s < 0 ? 1.1 : 0.72;
          p.box(s, 0.12 + h / 2, 0, 1.18, h, 1.08, s < 0 ? (k > 0.5 ? C.tarp : C.blue) : C.wood);
          for (const d of [-0.3, 0.3]) p.box(s + d, 0.12 + h / 2, 0, 0.06, h + 0.02, 1.10, C.dark);
        }
      } },
      forklift: { hx: 1.75, hz: 0.72, h: 2.15, build(p) {
        p.box(-0.35, 0.62, 0, 1.9, 0.62, 1.16, C.amber); p.box(-1.12, 0.74, 0, 0.42, 0.86, 1.20, C.dark);
        p.box(-0.45, 1.02, 0, 0.62, 0.18, 0.62, C.rubber); p.box(-0.76, 1.32, 0, 0.14, 0.55, 0.58, C.rubber);
        for (const x of [-1.05, 0.42]) for (const z of [-0.5, 0.5]) p.box(x, 1.46, z, 0.07, 1.3, 0.07, C.dark);
        p.box(-0.31, 2.12, 0, 1.6, 0.06, 1.12, C.dark);
        for (const z of [-0.33, 0.33]) { p.box(0.74, 1.12, z, 0.10, 2.0, 0.11, C.steel); p.box(1.30, 0.12, z, 1.0, 0.05, 0.13, C.steel); }
        for (const y of [0.35, 0.8, 1.9]) p.box(0.74, y, 0, 0.09, 0.09, 0.7, C.steel);
        for (const x of [-0.98, 0.32]) for (const z of [-0.55, 0.55]) { const g = p; g.tube(x, 0.29, z, 0.29, 0.22, 'z', C.rubber); g.tube(x, 0.29, z, 0.14, 0.25, 'z', C.steel); }
        p.box(-0.31, 2.21, 0, 0.16, 0.13, 0.16, C.lampA, lampMat);
      } },
      truck: { hx: 3.7, hz: 1.2, h: 2.7, build(p) {
        p.box(-0.7, 0.72, 0, 5.8, 0.22, 1.9, C.dark); p.box(2.75, 1.45, 0, 1.65, 1.75, 2.2, C.white); p.box(2.78, 1.9, 0, 1.68, 0.62, 2.04, C.dark);
        p.box(3.4, 0.72, 0, 0.5, 0.5, 2.24, C.dark); p.box(-1.0, 1.75, 0, 5.1, 1.75, 2.26, C.teal);
        for (let i = -5; i <= 5; i++) p.box(-1.0 + i * 0.46, 1.75, 0, 0.07, 1.72, 2.34, C.blue);
        for (const z of [-1.0, 0, 1.0]) p.box(-3.57, 1.75, z, 0.05, 1.6, 0.06, C.steel);
        for (const y of [1.3, 2.1]) p.box(-3.58, y, 0, 0.05, 0.07, 2.0, C.dark);
        p.box(3.6, 1.12, 0, 0.05, 0.22, 1.2, C.dark); p.box(2.75, 2.42, 0, 0.9, 0.2, 1.5, C.steel);
        for (const x of [-3.0, -2.0, 2.65]) for (const z of [-0.98, 0.98]) { p.tube(x, 0.48, z, 0.48, 0.34, 'z', C.rubber); p.tube(x, 0.48, z, 0.22, 0.38, 'z', C.steel); }
        for (const z of [-0.85, 0.85]) { p.box(3.66, 0.86, z, 0.05, 0.16, 0.34, C.lampA, lampMat); p.box(-3.57, 0.86, z, 0.05, 0.14, 0.30, C.lampR, lampMat); }
      } },
      vent: { hx: 1.35, hz: 0.7, h: 1.75, build(p) {
        p.box(0, 0.86, 0, 2.6, 1.5, 1.25, C.steel); p.box(0, 0.06, 0, 2.7, 0.12, 1.35, C.dark); p.box(0, 1.66, 0, 2.7, 0.10, 1.35, C.dark);
        for (const x of [-0.66, 0.66]) { p.tube(x, 0.92, 0.63, 0.48, 0.08, 'z', C.dark); p.tube(x, 0.92, 0.67, 0.15, 0.08, 'z', C.amber); for (const r of [0, 1.05, 2.1]) { const w = 0.86; p.box(x, 0.92 + 0.0 * r, 0.665, r === 0 ? w : 0.09, r === 0 ? 0.09 : r === 1.05 ? w : 0.09, 0.03, C.steel); } }
        p.tube(-1.0, 1.9, -0.35, 0.13, 0.5, 'y', C.steel); p.tube(1.0, 1.9, -0.35, 0.13, 0.5, 'y', C.steel);
      } },
      pipes: { hx: 1.9, hz: 0.62, h: 1.05, build(p) {
        for (const [y, z, h] of [[0.24, -0.36, C.steel], [0.24, 0.10, C.amber], [0.24, 0.42, C.steel], [0.64, -0.14, C.steel], [0.64, 0.26, C.red], [0.94, 0.05, C.steel]]) { p.tube(0, y, z, 0.2, 3.6, 'x', h); p.tube(1.81, y, z, 0.13, 0.02, 'x', C.rubber); p.tube(-1.81, y, z, 0.13, 0.02, 'x', C.rubber); }
        for (const x of [-1.2, 1.2]) p.box(x, 0.5, 0.60, 0.10, 1.0, 0.06, C.dark);
      } },
      reel: { hx: 1.25, hz: 0.65, h: 1.3, build(p) {
        p.tube(-0.45, 0.65, 0, 0.65, 0.08, 'x', C.wood); p.tube(0.35, 0.65, 0, 0.65, 0.08, 'x', C.wood); p.tube(-0.05, 0.65, 0, 0.46, 0.76, 'x', C.rubber);
        for (const x of [-0.25, 0.0, 0.2]) p.tube(x, 0.65, 0, 0.475, 0.05, 'x', C.dark);
        p.tube(0.88, 0.45, 0.1, 0.29, 0.9, 'y', C.red); p.tube(0.88, 0.62, 0.1, 0.30, 0.05, 'y', C.white); p.tube(0.88, 0.28, 0.1, 0.30, 0.05, 'y', C.white);
      } },
      barrier: { hx: 1.9, hz: 0.42, h: 1.05, build(p) {
        p.box(0, 0.16, 0, 3.7, 0.32, 0.78, C.concrete); p.box(0, 0.64, 0, 3.7, 0.80, 0.40, C.concrete);
        for (const x of [-1.2, 0, 1.2]) p.box(x, 0.80, 0, 0.55, 0.18, 0.43, x ? C.amber : C.dark);
      } },
      container: { hx: 3.05, hz: 1.22, h: 2.6, build(p, k) {
        const hex = [C.teal, C.blue, C.red, C.tarp][Math.floor(k * 4)];
        p.box(0, 1.3, 0, 6.0, 2.5, 2.32, hex);
        for (let i = -6; i <= 6; i++) p.box(i * 0.44, 1.3, 0, 0.16, 2.2, 2.42, hex);
        for (const y of [0.09, 2.52]) for (const z of [-1.16, 1.16]) p.box(0, y, z, 6.1, 0.18, 0.14, C.dark);
        for (const x of [-3.0, 3.0]) for (const z of [-1.14, 1.14]) p.box(x, 1.3, z, 0.16, 2.6, 0.16, C.dark);
        for (const z of [-0.75, -0.25, 0.25, 0.75]) p.box(3.04, 1.3, z, 0.05, 2.2, 0.05, C.steel);
      } },
      mast: { hx: 0.45, hz: 0.45, h: 8, build(p) {
        p.box(0, 0.35, 0, 0.9, 0.7, 0.9, C.concrete); p.tube(0, 3.9, 0, 0.11, 7.2, 'y', C.steel); p.box(0, 7.4, 0, 2.6, 0.10, 0.12, C.dark);
        for (const x of [-1.15, -0.4, 0.4, 1.15]) { p.box(x, 7.25, 0, 0.56, 0.18, 0.36, C.dark); p.box(x, 7.14, 0, 0.46, 0.05, 0.28, C.lampA, lampMat); }
      } }
    };
    const ORDER = ['pallet', 'forklift', 'vent', 'pallet', 'pipes', 'reel', 'truck'];

    // ---------- 沿着现有箱体与矮墙布置 ----------
    const cap = compact ? 44 : 96;
    let n = 0;
    for (const c of base) {
      const w = c.maxX - c.minX, d = c.maxZ - c.minZ, h = c.maxY - c.minY;
      if (!Number.isFinite(h) || c.minY > 0.3 || h < 2.2 || h > 5 || Math.max(w, d) < 4.4 || Math.max(w, d) > 13 || Math.min(w, d) < 1.6) continue;
      const cx = (c.minX + c.maxX) / 2, cz = (c.minZ + c.maxZ) / 2, alongX = w >= d, len = Math.max(w, d), r = hash(cx, cz);
      n++;
      for (const s of [-1, 1]) {
        const yaw = alongX ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2, off = 0.05;
        const fx = alongX ? cx : (s > 0 ? c.maxX : c.minX) + s * off, fz = alongX ? (s > 0 ? c.maxZ : c.minZ) + s * off : cz;
        const at = (t, y, i, dw, dh) => decal(i, fx + (alongX ? t * s : 0), y, fz + (alongX ? 0 : -t * s), dw, dh, yaw);
        const k = hash(cx, cz, s + 5), top = c.minY + h;
        at(-len * 0.24, top - 0.78, Math.floor(k * 6), 2.1, 1.05);
        if (k > 0.35) at(len * 0.27, top - 0.80, 11 + Math.floor(hash(cx, cz, s + 9) * 3), 1.9, 0.95);
        if (k < 0.55) at(len * 0.30, c.minY + 0.72, 8 + Math.floor(k * 5.4), 1.3, 0.65);
      }
      // 灯：暖黄作业灯为主，靠近高价值箱子的换成红色警报
      const hot = (ctx.crates || []).some(q => (q.tier || 0) >= 3 && Math.hypot(q.x - cx, q.z - cz) < 16);
      if (hot || r < 0.42) {
        const s = r * 100 % 1 < 0.5 ? -1 : 1, lx = alongX ? cx + len * 0.34 * s : cx, lz = alongX ? cz : cz + len * 0.34 * s, p = placer(lx, lz, alongX ? 0 : Math.PI / 2);
        const top = c.maxY, out = Math.min(w, d) / 2 + 0.55, hex = hot ? C.lampR : C.lampA, mat = hot ? redGlow : amberGlow;
        p.box(0, top + 0.55, 0, 0.10, 1.1, 0.10, C.dark);
        for (const q of [-1, 1]) { p.box(0, top + 1.05, q * out / 2, 0.08, 0.08, out, C.dark); p.box(0, top + 0.95, q * out, 0.46, 0.13, 0.24, C.dark); p.box(0, top + 0.87, q * out, 0.38, 0.05, 0.17, hex, lampMat); }
        for (const q of [-1, 1]) { const gx = lx + (alongX ? 0 : q * (out + 1.3)), gz = lz + (alongX ? q * (out + 1.3) : 0); pool(mat, gx, 0.045, gz, 9, 9, true); pool(mat, lx + (alongX ? 0 : q * out), top + 0.85, lz + (alongX ? q * out : 0), 2.6, 2.6, false, alongX ? 0 : Math.PI / 2); }
        hot ? stats.alarms++ : stats.lamps++;
      }
      if (!ctx.open || stats.props >= cap) continue;
      // 紧贴箱体一侧摆放，不留卡人的窄缝；另一侧至少留出 2.2 米
      for (const s of r < 0.5 ? [1, -1] : [-1, 1]) {
        const kind = ORDER[Math.floor(hash(cx, cz, s + 21) * ORDER.length)], P = PROPS[kind];
        if (P.hx * 2 > len + 1.5) continue;
        const slide = (hash(cx, cz, s + 33) - 0.5) * Math.max(0, len - P.hx * 2), hx = alongX ? P.hx : P.hz, hz = alongX ? P.hz : P.hx;
        const x = alongX ? cx + slide : (s > 0 ? c.maxX : c.minX) + s * (P.hz + 0.08), z = alongX ? (s > 0 ? c.maxZ : c.minZ) + s * (P.hz + 0.08) : cz + slide;
        if (!clear(x, z, hx, hz, 2.2, c)) continue;
        P.build(placer(x, z, alongX ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2), hash(x, z));
        solid(x, z, hx, hz, P.h);
        const ox = alongX ? 0 : s, oz = alongX ? s : 0;
        if (kind === 'forklift' || kind === 'truck') decal(15, x + ox * 1.9, 0.035, z + oz * 1.9, 6.5, 2.4, alongX ? 0 : Math.PI / 2, true);
        else if (hash(x, z, 4) > 0.45) decal(6, x + ox * (P.hz + 0.45), 0.034, z + oz * (P.hz + 0.45), P.hx * 2, 0.42, alongX ? 0 : Math.PI / 2, true);
        stats.props++;
        break;
      }
    }
    // ---------- 空旷地带：每隔一段放一处作业点，高低掩体加一盏灯 ----------
    if (ctx.open) {
      const place = (kind, x, z, turn) => {
        const P = PROPS[kind], hx = turn ? P.hz : P.hx, hz = turn ? P.hx : P.hz;
        P.build(placer(x, z, turn ? Math.PI / 2 : 0), hash(x, z, 7));
        solid(x, z, hx, hz, P.h);
        stats.props++;
        if (kind === 'container') for (const s of [-1, 1]) {
          const yaw = turn ? s * Math.PI / 2 : (s > 0 ? 0 : Math.PI), o = P.hz + 0.03, X = q => x + (turn ? s * o : q * s), Z = q => z + (turn ? -q * s : s * o);
          decal(Math.floor(hash(x, z, 8) * 6), X(-1.5), 1.95, Z(-1.5), 2.1, 1.05, yaw);
          decal(11 + Math.floor(hash(x, z, 9) * 3), X(1.5), 1.9, Z(1.5), 1.9, 0.95, yaw);
        }
      };
      // 组合：主体、两侧掩体，坐标为相对偏移 [类型, x, z, 是否转 90 度]
      const SETS = [
        [['container', 0, 0, 0], ['barrier', -6.4, 2.6, 0], ['pallet', 5.6, 2.4, 1], ['mast', 0, 3.6, 0]],
        [['truck', 0, 0, 0], ['barrier', 2.4, 4.4, 0], ['pallet', -4.0, 4.6, 0], ['mast', -7.2, 0, 0]],
        [['forklift', -2.6, 0, 0], ['pallet', 2.4, 0, 1], ['barrier', 0, -4.2, 0], ['mast', 6.0, -1.5, 0]],
        [['pipes', 0, 0, 0], ['reel', 0, 3.8, 0], ['barrier', 5.6, 1.6, 1], ['mast', -4.6, 2.0, 0]],
        [['container', 0, 0, 1], ['vent', 5.4, -1.0, 1], ['barrier', -5.0, 1.5, 1], ['mast', 0, 5.4, 0]]
      ];
      const step = compact ? 62 : 48, max = compact ? 26 : 64;
      let sites = 0;
      const grid = [];
      for (let gx = -Math.floor(ctx.halfX / step) * step; gx < ctx.halfX; gx += step) for (let gz = -Math.floor(ctx.halfZ / step) * step; gz < ctx.halfZ; gz += step) grid.push([gx, gz]);
      // 打散顺序再取，数量到上限时整张图仍然疏密一致
      grid.sort((a, b) => hash(a[0], a[1], 5) - hash(b[0], b[1], 5));
      for (const [gx, gz] of grid) {
        if (sites >= max) break;
        const x = Math.round((gx + (hash(gx, gz, 1) - 0.5) * step * 0.6) * 10) / 10, z = Math.round((gz + (hash(gx, gz, 2) - 0.5) * step * 0.6) * 10) / 10;
        if (!clear(x, z, 9, 7, 5)) continue;
        for (const [kind, ox, oz, turn] of SETS[Math.floor(hash(gx, gz, 3) * SETS.length)]) {
          place(kind, x + ox, z + oz, turn);
          if (kind === 'mast') { pool(amberGlow, x + ox, 0.045, z + oz, 17, 17, true); pool(amberGlow, x + ox, 7.1, z + oz, 5, 5, false); stats.lamps++; }
        }
        sites++;
      }
      stats.sites = sites;
    }
    // 撤离点四周画停机坪编号
    for (const e of ctx.extractPoints || []) for (const s of [-1, 1]) decal(14, e.x + s * 7.5, 0.036, e.z, 4.4, 2.2, s * Math.PI / 2, true);

    // ---------- 远景：空中货运航线与轮播广告 ----------
    const ships = compact ? 5 : 11, R = Math.max(ctx.halfX, ctx.halfZ);
    const parts = [new THREE.BoxGeometry(9, 1.5, 3.2), new THREE.BoxGeometry(3.2, 1.2, 2.2).translate(5.2, 0.35, 0), new THREE.BoxGeometry(5, 0.3, 9).translate(-1, 0.3, 0), new THREE.CylinderGeometry(0.8, 0.8, 2.4, 8).rotateZ(Math.PI / 2).translate(-2.4, 0.1, 4.2), new THREE.CylinderGeometry(0.8, 0.8, 2.4, 8).rotateZ(Math.PI / 2).translate(-2.4, 0.1, -4.2)];
    const lights = [new THREE.BoxGeometry(0.3, 1.0, 1.0).translate(-3.8, 0.1, 4.2), new THREE.BoxGeometry(0.3, 1.0, 1.0).translate(-3.8, 0.1, -4.2), new THREE.BoxGeometry(7, 0.24, 3.3).translate(0, -0.3, 0)];
    const hull = new THREE.InstancedMesh(ctx.merge(parts, null), new THREE.MeshBasicMaterial({ color: 0x1b2333, fog: false }), ships);
    const trail = new THREE.InstancedMesh(ctx.merge(lights, null), new THREE.MeshBasicMaterial({ color: 0xffc46b, fog: false, toneMapped: false }), ships);
    const mx = new THREE.Matrix4(), eu = new THREE.Euler(), qt = new THREE.Quaternion(), ps = new THREE.Vector3(), sc = new THREE.Vector3();
    const ad = adTexture(), adMat = new THREE.MeshBasicMaterial({ map: ad, fog: false, toneMapped: false });
    const fly = t => {
      for (let i = 0; i < ships; i++) {
        const dir = i % 2 ? 1 : -1, a = dir * (t * (0.010 + 0.004 * hash(i, 2)) + i * 2.399), rad = R * (0.55 + 0.6 * hash(i, 1)), y = 62 + 46 * hash(i, 3) + Math.sin(t * 0.3 + i) * 2;
        ps.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
        qt.setFromEuler(eu.set(0, -a - dir * Math.PI / 2, 0));
        sc.setScalar(1.1 + hash(i, 4) * 1.5);
        mx.compose(ps, qt, sc);
        hull.setMatrixAt(i, mx);
        trail.setMatrixAt(i, mx);
      }
      hull.instanceMatrix.needsUpdate = trail.instanceMatrix.needsUpdate = true;
    };
    let last = -1;
    hull.onBeforeRender = () => {
      const t = performance.now() / 1000;
      if (t - last < 0.016) return;
      last = t;
      fly(t);
      redGlow.opacity = 0.18 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(t * 3.4), 3); // 警报灯缓慢呼吸，不做刺眼的频闪
      const step = t / 6, f = Math.floor(step), m = Math.min(1, (step - f) * 9);
      ad.offset.y = -(f % 4 + m * m * (3 - 2 * m)) * 0.25;
    };
    hull.frustumCulled = trail.frustumCulled = false;
    hull.raycast = trail.raycast = () => {};
    hull.name = '空中货运航线';
    fly(0);
    ctx.group.add(hull, trail);
    const board = new THREE.PlaneGeometry(34, 17), frame = [];
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].slice(0, compact ? 2 : 4)) {
      const x = sx * ctx.halfX * 0.72, z = sz * (ctx.halfZ + 14), m = new THREE.Mesh(board, adMat);
      m.position.set(x, 27, z);
      m.rotation.y = Math.atan2(-x, -z);
      m.userData.sharedGeo = true;
      m.raycast = () => {};
      ctx.group.add(m);
      for (const q of [-13, 13]) frame.push(new THREE.BoxGeometry(1, 22, 1).translate(x + q * Math.cos(m.rotation.y), 9, z - q * Math.sin(m.rotation.y)));
    }
    for (const g of frame) put(g, propMat, C.dark, 0, 0);
    stats.hosts = n;
    return stats;
  }
  return { dress };
})();
