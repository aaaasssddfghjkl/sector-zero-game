// High-Detail Sleek Cyberpunk 3D Models (Beveled Extrusions, Curved Cylinders, Capsule Joints & PBR Metal)
window.GameModels = (function () {
  // Procedural diagonal carbon-fiber weave + machined armor panel seam bump texture
  let metalBumpTex = null;
  function getMetalBump() {
    if (metalBumpTex) return metalBumpTex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7e7e7e';
    ctx.fillRect(0, 0, 256, 256);
    // Fine diagonal carbon/brushed twill micro-grain
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const checker = ((x >> 2) + (y >> 2)) & 1;
        ctx.fillStyle = checker ? '#8a8a8a' : '#737373';
        ctx.fillRect(x, y, 4, 2);
      }
    }
    // Machined armor seam lines + corner hex-rivets
    ctx.strokeStyle = '#484848';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, 244, 244);
    ctx.strokeStyle = '#9e9e9e';
    ctx.lineWidth = 1;
    ctx.strokeRect(9, 9, 238, 238);
    ctx.fillStyle = '#555555';
    [[18, 18], [238, 18], [18, 238], [238, 238]].forEach(([rx, ry]) => {
      ctx.beginPath(); ctx.arc(rx, ry, 3.5, 0, Math.PI * 2); ctx.fill();
    });
    metalBumpTex = new THREE.CanvasTexture(c);
    metalBumpTex.wrapS = THREE.RepeatWrapping;
    metalBumpTex.wrapT = THREE.RepeatWrapping;
    metalBumpTex.repeat.set(2, 2);
    return metalBumpTex;
  }

  function mat(color, emissive = 0x000000, rough = 0.36, metal = 0.72) {
    return new THREE.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity: emissive ? 0.78 : 0,
      roughness: rough,
      metalness: metal,
      bumpMap: emissive ? null : getMetalBump(),
      bumpScale: 0.011
    });
  }

  // Procedural PBR Wood Grain Texture (for authentic walnut AK/M870/Revolver stocks & grips)
  let woodTexCache = null;
  function getWoodTex() {
    if (woodTexCache) return woodTexCache;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5a351c';
    ctx.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y += 2) {
      const wave = Math.sin(y * 0.22) * 14 + Math.cos(y * 0.09) * 8;
      const shade = Math.max(25, Math.min(115, 76 + Math.round(wave)));
      ctx.fillStyle = `rgb(${shade + 22},${Math.round(shade * 0.62)},${Math.round(shade * 0.32)})`;
      ctx.fillRect(0, y, 256, 2);
    }
    woodTexCache = new THREE.CanvasTexture(c);
    woodTexCache.wrapS = THREE.RepeatWrapping;
    woodTexCache.wrapT = THREE.RepeatWrapping;
    woodTexCache.userData = { sharedTex: true };
    return woodTexCache;
  }

  // Procedural Fine Brushed Gunmetal Texture (512x256 CNC directional grain + micro bevel wear)
  let brushedGunTex = null;
  function getBrushedGunTex() {
    if (brushedGunTex) return brushedGunTex;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 2) {
      const v = 114 + ((y * 13) % 24);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 512, 1);
    }
    ctx.strokeStyle = 'rgba(210, 210, 210, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 32; x < 512; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
    brushedGunTex = new THREE.CanvasTexture(c);
    brushedGunTex.wrapS = THREE.RepeatWrapping;
    brushedGunTex.wrapT = THREE.RepeatWrapping;
    brushedGunTex.userData = { sharedTex: true };
    return brushedGunTex;
  }

  // Procedural Tactical Polymer Micro-Stipple Bump Map (tactile contrast vs brushed steel)
  let polymerStippleTex = null;
  function getPolymerStippleTex() {
    if (polymerStippleTex) return polymerStippleTex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7b7b7b';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const alt = ((x + y) >> 2) & 1;
        ctx.fillStyle = alt ? '#949494' : '#646464';
        ctx.fillRect(x, y, 2, 2);
      }
    }
    polymerStippleTex = new THREE.CanvasTexture(c);
    polymerStippleTex.wrapS = THREE.RepeatWrapping;
    polymerStippleTex.wrapT = THREE.RepeatWrapping;
    polymerStippleTex.repeat.set(3, 3);
    polymerStippleTex.userData = { sharedTex: true };
    return polymerStippleTex;
  }

  // Procedural Cyberpunk Circuit & Flowing Plasma Emissive Map (gives every gun true flush cyberpunk tech detail & animated skin VFX!)
  const cyberTexCache = {};
  function getCyberEmissiveMap(hexColor, tier) {
    const key = `${hexColor}_${tier}`;
    if (cyberTexCache[key]) return cyberTexCache[key];
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 256, 128);
    const colStr = '#' + (hexColor || 0x2cf4ff).toString(16).padStart(6, '0');
    ctx.strokeStyle = colStr;
    ctx.fillStyle = colStr;
    if (tier === 'red' || tier === 'gold') {
      // Flowing high-tech cyber plasma circuit veins + diagonal energy pulses
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) {
        const y = 14 + i * 20;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(70 + (i % 3) * 24, y);
        ctx.lineTo(92 + (i % 3) * 24, y + 8);
        ctx.lineTo(185, y + 8);
        ctx.lineTo(205, y);
        ctx.lineTo(256, y);
        ctx.stroke();
        ctx.fillRect(110 + i * 18, y + 6, 14, 4);
      }
      ctx.globalAlpha = 0.35;
      for (let x = 0; x < 256; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 28, 128);
        ctx.stroke();
      }
    } else if (tier === 'purple' || tier === 'blue') {
      // Crisp precision cyber trace lines & micro nodes
      ctx.lineWidth = 2;
      [28, 64, 98].forEach((y, i) => {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(90 + i * 22, y);
        ctx.lineTo(110 + i * 22, y + 10);
        ctx.lineTo(256, y + 10);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(90 + i * 22, y, 3, 0, Math.PI * 2); ctx.fill();
      });
    } else {
      // Base / Green: restrained, clean industrial cyberpunk hairline trace + micro status ticks
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 58); ctx.lineTo(160, 58); ctx.lineTo(176, 66); ctx.lineTo(256, 66);
      ctx.stroke();
      for (let t = 0; t < 4; t++) ctx.fillRect(24 + t * 12, 46, 7, 3);
    }
    if (['blue','purple','gold','red'].includes(tier)) {
      ctx.globalAlpha = 1;
      const pulse = ctx.createLinearGradient(48, 0, 192, 0);
      pulse.addColorStop(0, 'transparent');
      pulse.addColorStop(0.88, colStr);
      pulse.addColorStop(0.96, '#ffffff');
      pulse.addColorStop(1, 'transparent');
      ctx.fillStyle = pulse;
      for (let y = 8; y < 128; y += 32) ctx.fillRect(48, y, 144, 7);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.userData = { sharedTex: true };
    cyberTexCache[key] = tex;
    return tex;
  }

  // Clean integrated trigger guard (flush under receiver, zero floating parts)
  function addCleanTrigger(g, z, darkM, steelM) {
    g.add(bevelBox(0.010, 0.006, 0.062, darkM, 0, -0.056, z, 0.0015));
    g.add(bevelBox(0.010, 0.024, 0.006, darkM, 0, -0.044, z - 0.030, 0.0015));
    const trig = bevelBox(0.004, 0.020, 0.006, steelM, 0, -0.044, z + 0.004, 0.001);
    trig.rotation.x = 0.25;
    g.add(trig);
  }

  // Clean low-profile Picatinny rail (sits flush on receiver top)
  function addTopRail(g, startZ, endZ, y, railMat) {
    const len = Math.abs(endZ - startZ);
    const midZ = (startZ + endZ) / 2;
    g.add(bevelBox(0.022, 0.006, len, railMat, 0, y, midZ, 0.001));
  }

  // ==================== 硬表面強化器（Build 246 去抱枕 Anti-Pillow / Hard-Surface Pass） ====================
  // 1) 平滑原型（球／圓柱／圓錐／環／車削／多面體）降為 6・8・12 邊切面並轉非索引 → computeVertexNormals 得逐面硬邊法線；
  // 2) 頂點色烘焙：整體底部與朝下面壓暗（藏污 AO）、各零件下緣壓暗（接縫）、45° 斜切面提亮（Edge Wear）；
  // 3) PBR 二分：金屬 metalness 0.78~0.90／roughness 0.26~0.44；烤漆／工程塑料 0.06~0.14／0.58~0.78。
  // 發光、透明、MeshBasic 與二次元角色材質（szAnime）一律不動；有 onBeforeRender 或共用幾何者只補頂點色、不換幾何。
  const HS_METAL = { mMin: 0.78, mMax: 0.90, rMin: 0.26, rMax: 0.44 };
  const HS_PAINT = { mMin: 0.06, mMax: 0.14, rMin: 0.58, rMax: 0.78 };
  const hsClamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hsSmooth = (a, b, v) => { const t = hsClamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function polyExtent(pts) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return Math.max(1e-4, Math.min(x1 - x0, y1 - y0));
  }
  function hsFacetCount(n) { return n <= 6 ? Math.max(3, n) : (n <= 10 ? n : (n <= 14 ? 10 : 12)); }
  function hsIsHardMaterial(m) {
    if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.transparent) return false;
    if (m.userData && (m.userData.szAnime || m.userData.keepSmooth)) return false;
    if (m.emissiveMap) return false;
    const e = m.emissive ? Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * (m.emissiveIntensity || 0) : 0;
    return e < 0.25;
  }
  function hsTunePBR(m) {
    const z = m.metalness >= 0.6 ? HS_METAL : HS_PAINT;
    m.metalness = hsClamp(m.metalness, z.mMin, z.mMax);
    m.roughness = hsClamp(m.roughness, z.rMin, z.rMax);
    return m;
  }
  // 回傳精簡且自然平滑（保留索引與曲面法線，僅低邊螺帽／晶體維持硬切面）的新幾何；不需處理者回傳 null。
  function hsFacetGeometry(geo, organic) {
    const p = geo.parameters || {};
    let g = null;
    let keepFlat = false;
    switch (geo.type) {
      case 'SphereGeometry': case 'SphereBufferGeometry': {
        if (organic) return null;
        const pl = p.phiLength != null ? p.phiLength : Math.PI * 2, tl = p.thetaLength != null ? p.thetaLength : Math.PI;
        const ws = Math.max(6, Math.min(p.widthSegments || 10, Math.ceil(10 * pl / (Math.PI * 2))));
        const hs = Math.max(4, Math.min(p.heightSegments || 8, Math.ceil(8 * tl / Math.PI)));
        g = new THREE.SphereGeometry(p.radius, ws, hs, p.phiStart || 0, pl, p.thetaStart || 0, tl);
        break;
      }
      case 'CylinderGeometry': case 'CylinderBufferGeometry': {
        const rs = p.radialSegments || 8;
        keepFlat = rs <= 6;
        g = new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, hsFacetCount(rs), 1, !!p.openEnded,
          p.thetaStart || 0, p.thetaLength != null ? p.thetaLength : Math.PI * 2);
        break;
      }
      case 'ConeGeometry': case 'ConeBufferGeometry': {
        const rs = p.radialSegments || 8;
        keepFlat = rs <= 6;
        g = new THREE.ConeGeometry(p.radius, p.height, hsFacetCount(rs), 1, !!p.openEnded,
          p.thetaStart || 0, p.thetaLength != null ? p.thetaLength : Math.PI * 2);
        break;
      }
      case 'TorusGeometry': case 'TorusBufferGeometry':
        g = new THREE.TorusGeometry(p.radius, p.tube, Math.min(6, p.radialSegments || 6), Math.min(14, p.tubularSegments || 14), p.arc != null ? p.arc : Math.PI * 2);
        break;
      case 'LatheGeometry': case 'LatheBufferGeometry':
        if (organic) return null;
        g = new THREE.LatheGeometry(p.points, Math.min(12, p.segments || 12), p.phiStart || 0, p.phiLength != null ? p.phiLength : Math.PI * 2);
        break;
      case 'TubeGeometry': case 'TubeBufferGeometry':
        g = geo.clone();
        break;
      case 'IcosahedronGeometry': case 'OctahedronGeometry': case 'DodecahedronGeometry': case 'TetrahedronGeometry':
      case 'IcosahedronBufferGeometry': case 'OctahedronBufferGeometry':
        if (organic && p.detail > 0) return null;
        keepFlat = (p.detail || 0) === 0;
        g = geo.clone();
        break;
      default:
        return null;
    }
    if (keepFlat && g.index) {
      const flat = g.toNonIndexed();
      g.dispose();
      flat.computeVertexNormals();
      g = flat;
    } else if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    g.userData = Object.assign({}, geo.userData, { hsFaceted: true });
    return g;
  }
  const _hsV = new THREE.Vector3(), _hsN = new THREE.Vector3(), _hsNM = new THREE.Matrix3();
  // 以 root 空間（toRoot 矩陣）判斷整體高度與朝向，寫入灰階頂點色。wear＝是否對 45° 斜切面做磨損提亮（切面化圓體不做，避免雜點）。
  function hsBakeColors(geo, toRoot, rootBox, wear) {
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    if (!pos || !nor) return;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const lb = geo.boundingBox, lh = Math.max(1e-5, lb.max.y - lb.min.y);
    const rh = Math.max(1e-5, rootBox.max.y - rootBox.min.y);
    _hsNM.getNormalMatrix(toRoot);
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      _hsV.fromBufferAttribute(pos, i);
      const hl = (_hsV.y - lb.min.y) / lh;
      _hsV.applyMatrix4(toRoot);
      _hsN.fromBufferAttribute(nor, i).applyMatrix3(_hsNM).normalize();
      const h = (_hsV.y - rootBox.min.y) / rh;
      let c = 0.66 + 0.34 * hsSmooth(0, 0.34, h);          // 整體底部藏污 AO
      c *= 0.84 + 0.16 * hsSmooth(0, 0.22, hl);            // 零件下緣接縫壓暗
      if (_hsN.y < -0.45) c *= 0.74;                         // 朝下底面
      else if (_hsN.y > 0.6) c *= 1.05;                      // 朝天面微亮
      if (wear) {
        const ax = Math.abs(_hsN.x), ay = Math.abs(_hsN.y), az = Math.abs(_hsN.z);
        const mid = ax + ay + az - Math.max(ax, ay, az) - Math.min(ax, ay, az);
        if (mid > 0.32) c *= 1.18;                           // 45° 斜切稜角磨損高光
      }
      c = hsClamp(c, 0.42, 1.24);
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  // 對整組硬表面物件做切面化＋頂點色 AO／磨損＋PBR 二分（就地改，材質均為各建構函式當次新建，不跨物件共用）。
  function hardenSurfaceGroup(root, opts = {}) {
    if (!root) return root;
    const organic = !!opts.organic;
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const list = [], facetCache = new Map();
    const noopRender = THREE.Object3D.prototype.onBeforeRender;
    root.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !hsIsHardMaterial(o.material)) return;
      list.push(o);
    });
    for (const o of list) {
      const src = o.geometry;
      const lock = o.userData.sharedGeo || (src.userData && src.userData.sharedGeo) || o.onBeforeRender !== noopRender || o.userData.keepSmooth;
      if (!lock) {
        if (!facetCache.has(src)) facetCache.set(src, hsFacetGeometry(src, organic));
        const f = facetCache.get(src);
        if (f) o.geometry = f;
      }
    }
    // 同一幾何被多個網格共用時各自複製，避免 root 空間頂點色互相覆寫。
    const seen = new Set();
    for (const o of list) {
      if (o.geometry.attributes.color) continue;
      if (seen.has(o.geometry)) o.geometry = o.geometry.clone();
      seen.add(o.geometry);
    }
    const box = new THREE.Box3(), tmp = new THREE.Box3();
    const toRoot = list.map(o => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    list.forEach((o, i) => {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(tmp.copy(o.geometry.boundingBox).applyMatrix4(toRoot[i]));
    });
    if (box.isEmpty()) box.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 1, 1));
    list.forEach((o, i) => {
      const g = o.geometry;
      if (!g.attributes.color) hsBakeColors(g, toRoot[i], box, !(g.userData && g.userData.hsFaceted) && !/^Tube/.test(g.type));
      const m = o.material;
      if (m.userData.hsHard) return;
      m.vertexColors = true;
      hsTunePBR(m);
      m.userData.hsHard = true;
      m.needsUpdate = true;
    });
    root.userData.hsHardened = true;
    return root;
  }

  // Build 246 硬表面殼體：「內縮 6% 深色骨架 + 外掛斜切面板（縫隙）+ 邊角鐵件 + 加強筋 + 百葉散熱 + 卡扣 + 鉚釘 + 底座法蘭」。
  // (cx, y0) 為底面中心；回傳頂面 y。faces：要掛面板的側面。
  function hardCase(g, w, h, d, cx, y0, M, o = {}) {
    const inset = o.inset || 0.06;
    const flangeH = Math.min(0.06, h * 0.08);
    // 底座法蘭（階梯外擴）＋內縮深色骨架（縫隙底色；openTop 時改為中空凹艙避免實心塊埋沒內艙）
    g.add(bevelBox(w * 1.04, flangeH, d * 1.04, M.metal, cx, y0 + flangeH / 2, 0, 0.012));
    const coreH = h - flangeH;
    const cw = w * (1 - inset), cd = d * (1 - inset);
    const top = y0 + h;
    const wallT = 0.056;
    const cavityDepth = o.openTop ? Math.min(0.22, Math.max(0.15, coreH * 0.32)) : 0;
    const floorY = top - cavityDepth;
    if (o.openTop) {
      const lowerH = Math.max(0.08, floorY - (y0 + flangeH));
      g.add(bevelBox(cw, lowerH, cd, M.dark, cx, y0 + flangeH + lowerH / 2, 0, 0.01));
      const wy = floorY + cavityDepth / 2;
      for (const s of [-1, 1]) {
        g.add(bevelBox(cw, cavityDepth, wallT, M.dark, cx, wy, s * (cd / 2 - wallT / 2), 0.008));
        g.add(bevelBox(wallT, cavityDepth, Math.max(0.08, cd - wallT * 2 - 0.004), M.dark, cx + s * (cw / 2 - wallT / 2), wy, 0, 0.008));
      }
    } else {
      g.add(bevelBox(cw, coreH, cd, M.dark, cx, y0 + flangeH + coreH / 2, 0, 0.01));
    }
    const rows = o.rows || 2, gap = Math.max(0.012, h * 0.022), panT = Math.max(0.018, Math.min(w, d) * 0.03);
    const pH = (coreH - gap * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) {
      const py = y0 + flangeH + gap + pH / 2 + r * (pH + gap);
      // 前後左右外掛面板：內縮後外凸，四周露出深色骨架形成物理接縫
      for (const s of [-1, 1]) {
        if (!o.skipFrontPanel || s < 0) {
          g.add(bevelBox(w * 0.86, pH, panT, M.body, cx, py, s * (cd / 2 + panT * 0.35), 0.01));
        }
        g.add(bevelBox(panT, pH, d * 0.82, M.body, cx + s * (cw / 2 + panT * 0.35), py, 0, 0.01));
      }
    }
    // 頂蓋：兩段階梯（主蓋＋內縮上蓋）＋頂蓋加強筋；若傳入 lidGroup 則直接建於可動掀蓋樞軸上，徹底消除雙層頂蓋穿模畸形
    const lidHost = o.lidGroup || g;
    const lidY0 = o.lidGroup ? 0 : top;
    const lidZ0 = o.lidGroup ? -(o.hingeZ || 0) : 0;
    const lidX0 = o.lidGroup ? 0 : cx;
    lidHost.add(bevelBox(w * 0.99, 0.05, d * 0.99, M.body, lidX0, lidY0 + 0.025, lidZ0, 0.01));
    lidHost.add(bevelBox(w * 0.79, 0.035, d * 0.72, M.accent, lidX0, lidY0 + 0.0675, lidZ0, 0.008));
    const ribN = o.ribs || 3;
    for (let i = 0; i < ribN; i++) {
      const rx = lidX0 + (ribN > 1 ? (i / (ribN - 1) - 0.5) * w * 0.68 : 0);
      lidHost.add(bevelBox(0.035, 0.028, d * 0.74, M.metal, rx, lidY0 + 0.098, lidZ0, 0.006));
    }
    // 邊角加固 L 型鐵件（下角焊於箱體，上角隨可動頂蓋同步掀起，避免開蓋後護角懸空）
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const ex = cx + sx * (w / 2 - 0.02), ez = sz * (d / 2 - 0.02);
      const lowY = y0 + flangeH + 0.05;
      g.add(bevelBox(0.10, 0.10, 0.022, M.metal, ex - sx * 0.035, lowY, ez + sz * 0.012, 0.004));
      g.add(bevelBox(0.022, 0.10, 0.10, M.metal, ex + sx * 0.012, lowY, ez - sz * 0.035, 0.004));
      g.add(cyl(0.011, 0.011, 0.012, 6, M.metal, ex - sx * 0.05, lowY, ez + sz * 0.026, Math.PI / 2));
      const ux = lidX0 + sx * (w / 2 - 0.016), uz = lidZ0 + sz * (d / 2 - 0.016);
      const upY = o.lidGroup ? 0.024 : (top - 0.02);
      const upH = o.lidGroup ? 0.064 : 0.10;
      lidHost.add(bevelBox(0.10, upH, 0.022, M.metal, ux - sx * 0.035, upY, uz + sz * 0.012, 0.004));
      lidHost.add(bevelBox(0.022, upH, 0.10, M.metal, ux + sx * 0.012, upY, uz - sz * 0.035, 0.004));
      lidHost.add(cyl(0.011, 0.011, 0.012, 6, M.metal, ux - sx * 0.05, upY, uz + sz * 0.026, Math.PI / 2));
    }
    // 側面百葉散熱柵（45° 斜片）
    if (o.louver !== false) {
      for (const s of [-1, 1]) {
        const lx = cx + s * (cw / 2 + panT * 0.9);
        for (let i = 0; i < 5; i++) {
          const fin = bevelBox(0.012, 0.022, d * 0.36, M.dark, lx, y0 + flangeH + coreH * 0.46 + i * 0.034, 0, 0.002);
          fin.rotation.z = s * 0.78;
          g.add(fin);
        }
      }
    }
    // 前面卡扣鎖頭（下座固定於箱身，扣舌可掛入 latchGroup 做彈開動畫）
    const latchN = o.latches == null ? 2 : o.latches;
    const lz = cd / 2 + panT;
    for (let i = 0; i < latchN; i++) {
      const lx = cx + (latchN === 1 ? 0 : (i / (latchN - 1) - 0.5) * w * 0.56);
      g.add(bevelBox(0.11, 0.072, 0.03, M.metal, lx, top - 0.062, lz + 0.012, 0.004));
      g.add(cyl(0.009, 0.009, 0.12, 8, M.metal, lx, top - 0.096, lz + 0.028, 0, Math.PI / 2));
      if (o.latchGroup) {
        const tongue = bevelBox(0.07, 0.105, 0.018, M.accent, lx - cx, 0.052, 0.006, 0.003);
        tongue.rotation.x = -0.10;
        o.latchGroup.add(tongue);
      } else {
        const tongue = bevelBox(0.07, 0.11, 0.018, M.accent, lx, top - 0.03, lz + 0.032, 0.003);
        tongue.rotation.x = -0.12;
        g.add(tongue);
      }
    }
    return {
      top: top + 0.112,
      rimY: top,
      floorY,
      cavityW: Math.max(0.2, cw - wallT * 2),
      cavityD: Math.max(0.2, cd - wallT * 2),
      seamY: y0 + flangeH + gap + pH + gap / 2,
      frontZ: cd / 2 + panT * 0.85
    };
  }

  // 三維索引微倒角盒（24 頂點／44 三角面＋面積加權硬表面法線；微小件自動退化為 12 三角面 BoxGeometry，較舊版 ExtrudeGeometry 省 86% 頂點與 27%–80% 面數且無抱枕陰影）。
  function buildChamferBoxGeo(w, h, d, c) {
    const hx = w * 0.5, hy = h * 0.5, hz = d * 0.5;
    const ix = Math.max(1e-4, hx - c), iy = Math.max(1e-4, hy - c), iz = Math.max(1e-4, hz - c);
    const sx = Math.max(1e-4, w), sy = Math.max(1e-4, h), sz = Math.max(1e-4, d);
    const pos = new Float32Array(24 * 3);
    const nor = new Float32Array(24 * 3);
    const uv = new Float32Array(24 * 2);
    const idxMap = new Int16Array(6 * 4);
    let vi = 0;
    const k = 0.135; // 面積加權倒角微傾角：主平面保持平整不鼓包，稜線自然捕捉高光
    const addV = (f, su, sv, px, py, pz, nx, ny, nz, u, v) => {
      const len = Math.hypot(nx, ny, nz) || 1;
      pos[vi * 3] = px; pos[vi * 3 + 1] = py; pos[vi * 3 + 2] = pz;
      nor[vi * 3] = nx / len; nor[vi * 3 + 1] = ny / len; nor[vi * 3 + 2] = nz / len;
      uv[vi * 2] = u; uv[vi * 2 + 1] = v;
      idxMap[f * 4 + (su > 0 ? 2 : 0) + (sv > 0 ? 1 : 0)] = vi;
      vi++;
    };
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) {
        // 0: -X, 1: +X (su -> y, sv -> z)
        addV(0, su, sv, -hx, su * iy, sv * iz, -1, su * k, sv * k, (sv * iz + hz) / sz, (su * iy + hy) / sy);
        addV(1, su, sv,  hx, su * iy, sv * iz,  1, su * k, sv * k, (sv * iz + hz) / sz, (su * iy + hy) / sy);
        // 2: -Y, 3: +Y (su -> x, sv -> z)
        addV(2, su, sv, su * ix, -hy, sv * iz, su * k, -1, sv * k, (su * ix + hx) / sx, (sv * iz + hz) / sz);
        addV(3, su, sv, su * ix,  hy, sv * iz, su * k,  1, sv * k, (su * ix + hx) / sx, (sv * iz + hz) / sz);
        // 4: -Z, 5: +Z (su -> x, sv -> y)
        addV(4, su, sv, su * ix, sv * iy, -hz, su * k, sv * k, -1, (su * ix + hx) / sx, (sv * iy + hy) / sy);
        addV(5, su, sv, su * ix, sv * iy,  hz, su * k, sv * k,  1, (su * ix + hx) / sx, (sv * iy + hy) / sy);
      }
    }
    const vOf = (f, su, sv) => idxMap[f * 4 + (su > 0 ? 2 : 0) + (sv > 0 ? 1 : 0)];
    const indices = [];
    const emitTri = (a, b, cIdx) => {
      const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
      const bx = pos[b * 3] - ax, by = pos[b * 3 + 1] - ay, bz = pos[b * 3 + 2] - az;
      const cx = pos[cIdx * 3] - ax, cy = pos[cIdx * 3 + 1] - ay, cz = pos[cIdx * 3 + 2] - az;
      const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
      const mx = ax + pos[b * 3] + pos[cIdx * 3], my = ay + pos[b * 3 + 1] + pos[cIdx * 3 + 1], mz = az + pos[b * 3 + 2] + pos[cIdx * 3 + 2];
      if (nx * mx + ny * my + nz * mz >= 0) indices.push(a, b, cIdx);
      else indices.push(a, cIdx, b);
    };
    const emitQuad = (a, b, cIdx, dIdx) => { emitTri(a, b, cIdx); emitTri(a, cIdx, dIdx); };
    // 6 主平面
    for (let f = 0; f < 6; f++) emitQuad(vOf(f, -1, -1), vOf(f, 1, -1), vOf(f, 1, 1), vOf(f, -1, 1));
    // 12 稜線斜切面
    for (const s1 of [-1, 1]) {
      for (const s2 of [-1, 1]) {
        const fx = s1 > 0 ? 1 : 0, fy = s2 > 0 ? 3 : 2;
        emitQuad(vOf(fx, s2, -1), vOf(fx, s2, 1), vOf(fy, s1, 1), vOf(fy, s1, -1));
        const fxz = s1 > 0 ? 1 : 0, fz = s2 > 0 ? 5 : 4;
        emitQuad(vOf(fxz, -1, s2), vOf(fxz, 1, s2), vOf(fz, s1, 1), vOf(fz, s1, -1));
        const fyz = s1 > 0 ? 3 : 2, fzy = s2 > 0 ? 5 : 4;
        emitQuad(vOf(fyz, -1, s2), vOf(fyz, 1, s2), vOf(fzy, 1, s1), vOf(fzy, -1, s1));
      }
    }
    // 8 頂角三角面
    for (const sxSign of [-1, 1]) {
      for (const sySign of [-1, 1]) {
        for (const szSign of [-1, 1]) {
          emitTri(
            vOf(sxSign > 0 ? 1 : 0, sySign, szSign),
            vOf(sySign > 0 ? 3 : 2, sxSign, szSign),
            vOf(szSign > 0 ? 5 : 4, sxSign, sySign)
          );
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(indices);
    return geo;
  }

  // 將非索引 ExtrudeGeometry 焊接為緊湊索引 BufferGeometry，並按摺線夾角計算面積加權平滑法線（省 55%~65% 頂點且弧面過渡自然無條紋）。
  function indexAndSmoothExtrude(geo, creaseCos = 0.58) {
    if (!geo || geo.index || !geo.attributes || !geo.attributes.position) return geo;
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const triCount = Math.floor(pos.count / 3);
    if (triCount < 2) return geo;
    const fnx = new Float32Array(triCount), fny = new Float32Array(triCount), fnz = new Float32Array(triCount), fw = new Float32Array(triCount);
    const groups = new Map();
    for (let t = 0; t < triCount; t++) {
      const i0 = t * 3, i1 = i0 + 1, i2 = i0 + 2;
      const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
      const bx = pos.getX(i1) - ax, by = pos.getY(i1) - ay, bz = pos.getZ(i1) - az;
      const cx = pos.getX(i2) - ax, cy = pos.getY(i2) - ay, cz = pos.getZ(i2) - az;
      const rx = by * cz - bz * cy, ry = bz * cx - bx * cz, rz = bx * cy - by * cx;
      const area2 = Math.hypot(rx, ry, rz);
      if (area2 > 1e-10) {
        fnx[t] = rx / area2; fny[t] = ry / area2; fnz[t] = rz / area2; fw[t] = area2;
      } else {
        fnz[t] = 1; fw[t] = 1e-10;
      }
      for (let k = 0; k < 3; k++) {
        const idx = i0 + k;
        const pk = `${Math.round(pos.getX(idx) * 20000)},${Math.round(pos.getY(idx) * 20000)},${Math.round(pos.getZ(idx) * 20000)}`;
        let arr = groups.get(pk);
        if (!arr) { arr = []; groups.set(pk, arr); }
        arr.push(idx);
      }
    }
    const outPos = [], outNor = [], outUv = uv ? [] : null, indices = new Array(triCount * 3);
    const vmap = new Map();
    for (let idx = 0; idx < triCount * 3; idx++) {
      const t = (idx / 3) | 0;
      const nx0 = fnx[t], ny0 = fny[t], nz0 = fnz[t];
      const px = pos.getX(idx), py = pos.getY(idx), pz = pos.getZ(idx);
      const pk = `${Math.round(px * 20000)},${Math.round(py * 20000)},${Math.round(pz * 20000)}`;
      const peers = groups.get(pk);
      let sx = 0, sy = 0, sz = 0;
      for (let p = 0; p < peers.length; p++) {
        const pt = (peers[p] / 3) | 0;
        if (nx0 * fnx[pt] + ny0 * fny[pt] + nz0 * fnz[pt] >= creaseCos) {
          const w = fw[pt];
          sx += fnx[pt] * w; sy += fny[pt] * w; sz += fnz[pt] * w;
        }
      }
      const nl = Math.hypot(sx, sy, sz) || 1;
      sx /= nl; sy /= nl; sz /= nl;
      const u = uv ? uv.getX(idx) : 0, v = uv ? uv.getY(idx) : 0;
      const vk = `${pk}:${Math.round(sx * 128)},${Math.round(sy * 128)},${Math.round(sz * 128)}:${uv ? Math.round(u * 2048) + ',' + Math.round(v * 2048) : 0}`;
      let vi = vmap.get(vk);
      if (vi === undefined) {
        vi = outPos.length / 3;
        vmap.set(vk, vi);
        outPos.push(px, py, pz);
        outNor.push(sx, sy, sz);
        if (outUv) outUv.push(u, v);
      }
      indices[idx] = vi;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(outNor, 3));
    if (outUv) out.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
    out.setIndex(indices);
    geo.dispose();
    return out;
  }

  function bevelBox(w, h, d, material, x = 0, y = 0, z = 0, b = 0.012) {
    const minDim = Math.max(0.0015, Math.min(w, h, d));
    let geo;
    if (minDim <= 0.025 || b <= 0.0032) {
      geo = new THREE.BoxGeometry(w, h, d);
    } else {
      const c = Math.max(0.0004, Math.min(b, minDim * 0.055));
      geo = buildChamferBoxGeo(w, h, d, c);
    }
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    return m;
  }

  function cyl(rTop, rBot, len, segs, material, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, segs), material);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    return m;
  }

  function sphere(r, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), material);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  }

  // Sleek rounded capsule limb with metallic joint spheres
  function makeCapsuleLimb(r, len, mainMat, jointMat, glowMat) {
    const g = new THREE.Group();
    g.add(cyl(r, r * 0.88, len, 10, mainMat, 0, 0, 0));
    g.add(sphere(r * 1.08, jointMat, 0, len / 2, 0));
    g.add(sphere(r * 0.96, jointMat, 0, -len / 2, 0));
    // Glowing servo strip
    g.add(cyl(r * 1.03, r * 1.03, 0.04, 10, glowMat, 0, 0.04, 0));
    return g;
  }

  // Pointed beveled blade profile using ExtrudeGeometry
  function makeBladeMesh(length, height, thickness, material) {
    const s = new THREE.Shape();
    s.moveTo(0, -height / 2);
    s.lineTo(length * 0.82, -height * 0.44);
    s.lineTo(length, 0.008); // razor tip
    s.lineTo(length * 0.85, height * 0.48);
    s.lineTo(0, height / 2);
    s.closePath();

    let geo = new THREE.ExtrudeGeometry(s, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: thickness * 0.45,
      bevelSize: 0.004,
      bevelSegments: 1,
      curveSegments: 1
    });
    geo.center();
    geo = indexAndSmoothExtrude(geo, 0.62);
    const m = new THREE.Mesh(geo, material);
    m.rotation.y = Math.PI / 2; // point along -Z
    return m;
  }

  // Engine-Oriented Procedural Tangent-Space PBR Maps (NormalMap + RoughnessMap for Crates, Tactical Armor, Guns & Arms)
  const hsPbrCache = Object.create(null);
  function getHardSurfacePBRMaps(kind = 'armor') {
    if (hsPbrCache[kind]) return hsPbrCache[kind];
    if (window.SZ_DEVICE?.isLowEnd) return null;
    const w = kind === 'brushed' ? 256 : 128;
    const h = 128;
    const heights = new Float32Array(w * h);
    const roughBytes = new Uint8Array(w * h * 4);
    const normBytes = new Uint8Array(w * h * 4);
    let seed = kind === 'brushed' ? 1337 : (kind === 'polymer' ? 4219 : 7717);
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed & 0xffff) / 65535 - 0.5; };

    if (kind === 'brushed') {
      // 細膩緞面拉絲微紋理（roughnessMap 採 0.86~1.00 微調倍率，讓材質 roughness 自身保留真實 PBR 二分區間）
      const rowNoise = new Float32Array(h);
      for (let y = 0; y < h; y++) rowNoise[y] = rand() * 0.036 + Math.sin(y * 0.35) * 0.008;
      for (let y = 0; y < h; y++) {
        const rn = rowNoise[y] * 0.5 + rowNoise[(y + 1) % h] * 0.25 + rowNoise[(y + h - 1) % h] * 0.25;
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const micro = rand() * 0.016;
          heights[i] = 0.5 + rn + micro;
          const rVal = Math.max(0.86, Math.min(1.00, 0.94 + rn * 0.8 + micro * 0.6));
          const b = Math.round(rVal * 255);
          roughBytes[i * 4] = b; roughBytes[i * 4 + 1] = b; roughBytes[i * 4 + 2] = b; roughBytes[i * 4 + 3] = 255;
        }
      }
    } else if (kind === 'polymer') {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const p = 8;
          const u = Math.abs(((x + y) % p) - p * 0.5) / (p * 0.5);
          const v = Math.abs((((x - y) % p + p) % p) - p * 0.5) / (p * 0.5);
          const bump = Math.max(0, 1 - Math.max(u, v) * 1.15);
          const n = rand() * 0.05;
          heights[i] = 0.42 + bump * 0.18 + n;
          const rVal = Math.max(0.86, Math.min(1.00, 0.96 - bump * 0.08 + n * 0.20));
          const b = Math.round(rVal * 255);
          roughBytes[i * 4] = b; roughBytes[i * 4 + 1] = b; roughBytes[i * 4 + 2] = b; roughBytes[i * 4 + 3] = 255;
        }
      }
    } else {
      // 'armor': machined composite plate seam + countersunk rivets + matte powder-coat micro-grain
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const bx = Math.min(x % 64, 64 - (x % 64));
          const by = Math.min(y % 64, 64 - (y % 64));
          const edge = Math.min(bx, by);
          const seam = edge === 0 ? 1 : (edge === 1 ? 0.55 : 0);
          const lip = (edge === 2 || edge === 3) ? 0.65 : 0;
          const lx = x % 64, ly = y % 64;
          let rivet = 0;
          for (const [rx, ry] of [[8, 8], [56, 8], [8, 56], [56, 56]]) {
            const d = Math.hypot(lx - rx, ly - ry);
            if (d < 3.0) rivet = Math.max(rivet, 1 - d / 3.0);
          }
          const grain = rand() * 0.055;
          heights[i] = 0.54 + grain - seam * 0.28 + lip * 0.06 - rivet * 0.22;
          const rVal = Math.max(0.82, Math.min(1.00, 0.92 + grain * 0.5 + seam * 0.08 - lip * 0.06 + rivet * 0.06));
          const b = Math.round(rVal * 255);
          roughBytes[i * 4] = b; roughBytes[i * 4 + 1] = b; roughBytes[i * 4 + 2] = b; roughBytes[i * 4 + 3] = 255;
        }
      }
    }

    const strength = kind === 'polymer' ? 0.95 : (kind === 'brushed' ? 0.55 : 1.75);
    for (let y = 0; y < h; y++) {
      const ym = (y + h - 1) % h, yp = (y + 1) % h;
      for (let x = 0; x < w; x++) {
        const xm = (x + w - 1) % w, xp = (x + 1) % w;
        const dx = (heights[y * w + xp] - heights[y * w + xm]) * strength;
        const dy = (heights[yp * w + x] - heights[ym * w + x]) * strength;
        const inv = 127.5 / Math.hypot(dx, dy, 1);
        const k = (y * w + x) * 4;
        normBytes[k] = Math.round(127.5 - dx * inv);
        normBytes[k + 1] = Math.round(127.5 - dy * inv);
        normBytes[k + 2] = Math.round(127.5 + inv);
        normBytes[k + 3] = 255;
      }
    }
    const makeTex = (bytes, name, rx, ry) => {
      const t = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
      t.name = name;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      t.userData = { sharedTex: true };
      return t;
    };
    const rep = [1, 1];
    const pack = {
      normalMap: makeTex(normBytes, 'HS_N_' + kind, rep[0], rep[1]),
      roughnessMap: makeTex(roughBytes, 'HS_R_' + kind, rep[0], rep[1])
    };
    hsPbrCache[kind] = pack;
    return pack;
  }

  // ==================== 色彩空間管理共用輔助（Three.js r128 完整成套 sRGB/Linear 管線，禁止僅切單開關） ====================
  function isSrgbPipeline() {
    return !!(typeof window !== 'undefined' && window.SZ_RENDER_SRGB_OUTPUT);
  }
  function configureRendererColorSpace(renderer) {
    if (!renderer || !window.THREE) return renderer;
    const srgb = isSrgbPipeline();
    if (THREE.SRGBColorSpace && 'outputColorSpace' in renderer) {
      renderer.outputColorSpace = srgb ? THREE.SRGBColorSpace : (THREE.LinearSRGBColorSpace || renderer.outputColorSpace);
    } else if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
      renderer.outputEncoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding;
    }
    return renderer;
  }
  function convertSceneColorsToLinear(root) {
    if (!root || !window.THREE || !isSrgbPipeline()) return root;
    const seenMats = new Set();
    const seenTex = new Set();
    const markColorTex = (tex) => {
      if (!tex || seenTex.has(tex) || !THREE.sRGBEncoding) return;
      seenTex.add(tex);
      if (tex.encoding !== THREE.sRGBEncoding) {
        tex.encoding = THREE.sRGBEncoding;
        tex.needsUpdate = true;
      }
    };
    if (root.isScene) {
      // Three.js r128 的 WebGLBackground 直接用 gl.clearColor 寫入幀緩衝，不經 LinearTosRGB 編碼；
      // 因此 scene.background(Color) 必須維持 sRGB，不可 convertSRGBToLinear()，僅 scene.fog.color 需轉線性以對齊著色器輸出！
      if (root.fog && root.fog.color && !root.userData.__szFogLinear) {
        root.fog.color.convertSRGBToLinear();
        root.userData.__szFogLinear = true;
      }
    }
    root.traverse(obj => {
      if (!obj) return;
      if (obj.isLight && !obj.userData.__szLightLinear) {
        if (obj.color && obj.color.isColor) obj.color.convertSRGBToLinear();
        if (obj.groundColor && obj.groundColor.isColor) obj.groundColor.convertSRGBToLinear();
        obj.userData.__szLightLinear = true;
      }
      const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
      for (const m of mats) {
        if (!m || seenMats.has(m)) continue;
        seenMats.add(m);
        if (m.userData && (m.userData.__szColorSpaceManaged || m.userData.__szLinearConverted)) continue;
        if (m.isShaderMaterial) {
          // 區域／大氣天幕 ShaderMaterial：把 sRGB 色彩 uniform 轉線性並補上 tonemapping + encodings_fragment，避免與 scene.fog 斷層
          if (m.uniforms && m.uniforms.uHorizonColor && m.fragmentShader) {
            ['uTopColor', 'uMidColor', 'uHorizonColor', 'uSunColor', 'uDistrict', 'uSignal'].forEach(k => {
              const v = m.uniforms[k] && m.uniforms[k].value;
              if (v && v.isColor) v.convertSRGBToLinear();
            });
            if (!m.fragmentShader.includes('encodings_fragment')) {
              const lastBrace = m.fragmentShader.lastIndexOf('}');
              if (lastBrace > 0) {
                m.fragmentShader = m.fragmentShader.slice(0, lastBrace) + '\n  #include <tonemapping_fragment>\n  #include <encodings_fragment>\n' + m.fragmentShader.slice(lastBrace);
                m.toneMapped = true;
              }
            }
            m.needsUpdate = true;
          }
          if (!m.userData) m.userData = {};
          m.userData.__szLinearConverted = true;
          continue;
        }
        if (m.color && m.color.isColor) m.color.convertSRGBToLinear();
        if (m.emissive && m.emissive.isColor) m.emissive.convertSRGBToLinear();
        // 僅轉換色彩貼圖（map / emissiveMap），嚴禁碰觸 normalMap / bumpMap / roughnessMap / metalnessMap / aoMap 資料貼圖
        if (m.map && !m.map.isDataTexture) markColorTex(m.map);
        if (m.emissiveMap && !m.emissiveMap.isDataTexture) markColorTex(m.emissiveMap);
        if (!m.userData) m.userData = {};
        m.userData.__szLinearConverted = true;
        m.needsUpdate = true;
      }
    });
    return root;
  }

  // Procedural True-HDR Studio & Tactical Sky IBL Environment Map (PMREM, sigma=0 for crisp GGX metallic reflections & dark negative-fill contrast!)
  const envMapWeakCache = new WeakMap();
  function createStudioEnvMap(renderer) {
    if (!renderer || !window.THREE || !THREE.PMREMGenerator) return null;
    if (window.SZ_DEVICE && window.SZ_DEVICE.isLowEnd) return null;
    const srgbMode = isSrgbPipeline();
    const cacheBucket = envMapWeakCache.get(renderer);
    if (cacheBucket && cacheBucket[srgbMode ? 'srgb' : 'linear']) return cacheBucket[srgbMode ? 'srgb' : 'linear'];
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envScene = new THREE.Scene();
      const disposables = [];
      // 高對比戰術天穹漸層（深邃天頂→清晰地平反光帶→深色吸收地面，為高金屬度槍鋼與裝甲切出真實明暗槽）
      const skyCvs = document.createElement('canvas');
      skyCvs.width = 64; skyCvs.height = 128;
      const sCtx = skyCvs.getContext('2d');
      const sGrad = sCtx.createLinearGradient(0, 0, 0, 128);
      sGrad.addColorStop(0.00, '#0c182c');
      sGrad.addColorStop(0.32, '#1d314d');
      sGrad.addColorStop(0.47, '#58697d');
      sGrad.addColorStop(0.51, '#7c8a99');
      sGrad.addColorStop(0.55, '#192130');
      sGrad.addColorStop(0.75, '#0b101a');
      sGrad.addColorStop(1.00, '#05080f');
      sCtx.fillStyle = sGrad;
      sCtx.fillRect(0, 0, 64, 128);
      const skyTex = new THREE.CanvasTexture(skyCvs);
      if (srgbMode && THREE.sRGBEncoding) skyTex.encoding = THREE.sRGBEncoding;
      const skyGeo = new THREE.SphereGeometry(28, 24, 16);
      const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, toneMapped: false });
      envScene.add(new THREE.Mesh(skyGeo, skyMat));
      disposables.push(skyTex, skyGeo, skyMat);
      const addHdrPanel = (r, g, b, x, y, z, w, h, d, ry = 0) => {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mt = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(r, g, b), toneMapped: false });
        const m = new THREE.Mesh(geo, mt);
        m.position.set(x, y, z);
        if (ry) m.rotation.y = ry;
        envScene.add(m);
        disposables.push(geo, mt);
      };
      // 真 HDR 攝影棚主柔光箱（>1.0 能量）+ 冷冰藍與暖琥珀銳利反光條 + 黑旗負補光（切出銳利金屬反射對比）
      addHdrPanel(2.85, 2.75, 2.58, 0.0, 9.2, 1.2, 13.5, 0.25, 8.5);
      addHdrPanel(0.75, 2.25, 3.15, 9.2, 4.0, 2.8, 0.25, 3.6, 12.0);
      addHdrPanel(0.45, 1.85, 2.85, -9.2, 3.6, -2.2, 0.25, 3.2, 11.0);
      addHdrPanel(2.95, 1.78, 0.82, 2.8, 3.0, -9.2, 9.5, 2.2, 0.25);
      addHdrPanel(1.35, 1.48, 1.72, -3.5, 5.4, 8.8, 7.5, 1.8, 0.25);
      // 攝影棚黑旗擋板（Negative Fill）：讓金屬斜面出現乾淨深色反射溝，徹底消除塑膠油光
      addHdrPanel(0.03, 0.04, 0.06, 6.2, 0.2, 6.5, 4.8, 5.2, 0.25, -0.65);
      addHdrPanel(0.03, 0.04, 0.06, -6.5, 0.4, 6.0, 4.8, 5.2, 0.25, 0.65);
      addHdrPanel(0.04, 0.06, 0.10, 0, -6.5, 0, 24, 0.4, 24);
      // sigma = 0.0 保留原生 GGX 多階粗糙度反射銳度，金屬高光不再糊成一片
      const tex = pmrem.fromScene(envScene, 0.0).texture;
      disposables.forEach(d => { try { d.dispose(); } catch {} });
      pmrem.dispose();
      const nextBucket = cacheBucket || {};
      nextBucket[srgbMode ? 'srgb' : 'linear'] = tex;
      envMapWeakCache.set(renderer, nextBucket);
      return tex;
    } catch {
      return null;
    }
  }

  // First-Person 2-Bone Analytic Shoulder-to-Wrist IK Arms & Armored Gloves (Zero severed limbs on sprint/inspect/reload/pickup!)
  // 週期斜紋的高度差分法線。全陣容只建一份，遠距交由 mipmap 降頻。
  const clothTiles = new Map();
  function walkerWeave() {
    if (window.SZ_DEVICE?.isLowEnd) return null;
    const size = window.SZ_DEVICE?.isMobile ? 128 : 256;
    if (clothTiles.has(size)) return clothTiles.get(size);
    const rgb = new Uint8Array(size * size * 4);
    const finish = new Uint8Array(rgb.length);
    const height = (x, y) => {
      const a = Math.cos(Math.PI * (x + y) / 8);
      return Math.cos(Math.PI * x / 4) * (1 + a) + Math.cos(Math.PI * y / 4) * (1 - a);
    };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      const dx = (height(x - 1, y) - height(x + 1, y)) * 0.24;
      const dy = (height(x, y - 1) - height(x, y + 1)) * 0.24;
      const k = 127.5 / Math.hypot(dx, dy, 1);
      rgb[p] = Math.round(127.5 + dx * k);
      rgb[p+1] = Math.round(127.5 + dy * k);
      rgb[p+2] = Math.round(127.5 + k);
      finish[p+1] = 196 - height(x, y) * 18;
      rgb[p+3] = finish[p+3] = 255;
    }
    function tile(bytes, name) {
      const t = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
      t.name = name;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.needsUpdate = true;
      return t;
    }
    const maps = { normalMap: tile(rgb, '行者斜紋法線'), roughnessMap: tile(finish, '袖口斜紋粗糙度') };
    clothTiles.set(size, maps);
    return maps;
  }

  // ==================== 第一人称手部零件 ====================
  // 把同材质的零件合成一个网格：手指再多也只有几次绘制
  function mergeHandParts(parts) {
    let n = 0;
    const list = parts.map(([g, m]) => {
      const geo = g.index ? g.toNonIndexed() : g.clone();
      if (m) geo.applyMatrix4(m);
      n += geo.attributes.position.count;
      return geo;
    });
    const out = new THREE.BufferGeometry();
    for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const arr = new Float32Array(n * size);
      let at = 0;
      for (const g of list) {
        const a = g.attributes[key];
        if (a) arr.set(a.array.subarray(0, g.attributes.position.count * size), at);
        at += g.attributes.position.count * size;
      }
      out.setAttribute(key, new THREE.BufferAttribute(arr, size));
    }
    parts.forEach(([g]) => g.dispose());
    list.forEach(g => g.dispose());
    return out;
  }

  const _hm = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1), up: new THREE.Vector3(0, 1, 0), e: new THREE.Euler() };
  function handMat(x, y, z, rx = 0, ry = 0, rz = 0) {
    return new THREE.Matrix4().compose(_hm.p.set(x, y, z), _hm.q.setFromEuler(_hm.e.set(rx, ry, rz)), _hm.s.set(1, 1, 1));
  }
  // 圆润的肉块：比盒子柔和，比球饱满
  function softBlob(w, h, d, e = 0.62) {
    const geo = new THREE.SphereGeometry(1, 16, 12), p = geo.attributes.position, sg = v => Math.sign(v) * Math.pow(Math.abs(v), e);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, sg(p.getX(i)) * w / 2, sg(p.getY(i)) * h / 2, sg(p.getZ(i)) * d / 2);
    geo.computeVertexNormals();
    return geo;
  }
  // 一节指骨：两端粗细不同的圆柱
  function boneMat(a, b) {
    const d = new THREE.Vector3().subVectors(b, a);
    return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(_hm.up, d.clone().normalize()), new THREE.Vector3(1, 1, 1));
  }
  // 手指：关节处留出布料鼓起，第一节背面加护片，指尖换成橡胶垫
  function addFinger(bins, pts, r0, r1, out, plate = true) {
    const v = pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), n = v.length - 1;
    const rad = i => r0 + (r1 - r0) * i / n;
    for (let i = 0; i < n; i++) {
      const a = v[i], b = v[i + 1], tip = i === n - 1, len = a.distanceTo(b);
      (tip ? bins.pad : bins.glove).push([new THREE.CylinderGeometry(rad(i + 1) * (tip ? 0.94 : 0.95), rad(i) * 0.97, len, 10, 1, true), boneMat(a, b)]);
      bins.glove.push([new THREE.SphereGeometry(rad(i) * 1.07, 10, 7), handMat(a.x, a.y, a.z)]);
      if (tip) {
        bins.pad.push([new THREE.SphereGeometry(rad(n) * 0.95, 10, 7), handMat(b.x, b.y, b.z)]);
        const mid = a.clone().lerp(b, 0.12);
        const cuff = new THREE.CylinderGeometry(rad(i) * 1.06, rad(i) * 1.06, 0.0026, 10, 1, false), m = boneMat(a, b);
        m.setPosition(mid);
        bins.glove.push([cuff, m]);
      }
      if (plate && i < 2 && len > 0.012) {
        // 护片贴在手背一侧，跟着指骨方向
        const y = b.clone().sub(a).normalize(), z = new THREE.Vector3(out[0], out[1], out[2]);
        z.addScaledVector(y, -z.dot(y)).normalize();
        const x = new THREE.Vector3().crossVectors(y, z), m = new THREE.Matrix4().makeBasis(x, y, z);
        const c = a.clone().lerp(b, 0.52).addScaledVector(z, rad(i) * 0.86);
        m.setPosition(c);
        bins.armor.push([buildChamferBoxGeo(rad(i) * 1.5, len * 0.62, 0.0052, 0.0016), m]);
      }
    }
  }
  function finishHand(bins, mats) {
    const g = new THREE.Group();
    for (const k in bins) if (bins[k].length) {
      const mesh = new THREE.Mesh(mergeHandParts(bins[k]), mats[k]);
      mesh.name = 'fpHand_' + k;
      g.add(mesh);
    }
    return g;
  }
  // 握柱手型：握把、前握把、弹匣、刀柄。柱子沿 Y 轴穿过原点；s = 1 为右手
  function buildColumnHand(s, mats, half = 0.019, trigger = false) {
    const bins = { glove: [], pad: [], armor: [], accent: [] }, w = half / 0.019;
    const X = x => s * x * w;
    bins.glove.push(
      [softBlob(0.036, 0.082, 0.062, 0.7), handMat(X(0.029), 0.002, 0.020, 0, s * 0.42, 0)],
      [softBlob(0.052, 0.032, 0.036, 0.8), handMat(X(0.010), 0.030, 0.033)],
      [new THREE.CylinderGeometry(0.029, 0.031, 0.056, 14, 1, true), boneMat(new THREE.Vector3(X(0.024), -0.006, 0.034), new THREE.Vector3(s * 0.030, -0.024, 0.084))]);
    [[0.015, 0.0112], [-0.0065, 0.0108], [-0.0265, 0.0096]].forEach(([y, r]) => addFinger(bins,
      [[X(0.040), y + 0.002, 0.006], [X(0.037), y, -0.024], [X(0.010), y - 0.002, -0.036], [X(-0.019), y - 0.003, -0.029], [X(-0.028), y - 0.004, -0.010]], r, r * 0.82, [s, 0.1, -0.35]));
    addFinger(bins, trigger
      ? [[X(0.039), 0.036, 0.004], [X(0.033), 0.043, -0.026], [X(0.022), 0.045, -0.048], [X(0.007), 0.044, -0.056]]
      : [[X(0.040), 0.036, 0.004], [X(0.036), 0.036, -0.026], [X(0.009), 0.035, -0.037], [X(-0.019), 0.034, -0.029], [X(-0.028), 0.033, -0.010]], 0.0110, 0.0088, [s, 0.25, -0.3]);
    addFinger(bins, [[X(0.017), 0.034, 0.038], [X(-0.013), 0.046, 0.027], [X(-0.028), 0.046, 0.002], [X(-0.029), 0.042, -0.019]], 0.0138, 0.0098, [-s * 0.8, 0.6, 0.3]);
    // 手背护甲：一大两小三片，中间露出布料
    bins.armor.push(
      [buildChamferBoxGeo(0.0075, 0.050, 0.030, 0.0022), handMat(X(0.0475), 0.002, 0.026, 0, s * 0.42, 0)],
      [buildChamferBoxGeo(0.0065, 0.058, 0.010, 0.0020), handMat(X(0.0480), 0.004, 0.004, 0, s * 0.16, 0)]);
    bins.accent.push([buildChamferBoxGeo(0.0022, 0.020, 0.0030, 0.0005), handMat(X(0.0475) + s * 0.0040, 0.002, 0.026, 0, s * 0.42, 0)]);
    // Flexible ridges at the back of each knuckle keep the glove readable in silhouette.
    for (const y of [0.014, -0.007, -0.027]) {
      bins.pad.push([softBlob(0.009, 0.014, 0.021, 0.78), handMat(X(0.048), y, -0.012, 0, -s * 0.14, 0)]);
    }
    const g = finishHand(bins, mats);
    g.userData.anchor = new THREE.Vector3(s * 0.031, -0.026, 0.088);
    return g;
  }
  // 托护木手型：掌心在左下方，四指从底下绕到另一侧，拇指沿近侧朝前。原点是护木底面中心
  function buildCradleHand(s, mats, half = 0.025) {
    const bins = { glove: [], pad: [], armor: [], accent: [] }, h = half;
    bins.glove.push(
      [softBlob(0.066, 0.034, 0.080, 0.7), handMat(s * (h * 0.55), -0.0165, 0.006, 0, 0, s * 0.42)],
      [softBlob(0.034, 0.034, 0.050, 0.8), handMat(s * (h + 0.004), -0.008, 0.026)],
      [new THREE.CylinderGeometry(0.029, 0.031, 0.060, 14, 1, true), boneMat(new THREE.Vector3(s * (h + 0.002), -0.020, 0.030), new THREE.Vector3(s * (h + 0.014), -0.038, 0.084))]);
    [[-0.031, 0.0108], [-0.0095, 0.0114], [0.0120, 0.0110], [0.0325, 0.0098]].forEach(([z, r]) => addFinger(bins,
      [[s * h * 0.35, -0.025, z], [-s * h * 0.70, -0.019, z - 0.005], [-s * (h + 0.0105), 0.002, z - 0.009], [-s * (h + 0.0085), 0.025, z - 0.011]], r, r * 0.82, [-s * 0.5, -1, 0]));
    addFinger(bins, [[s * (h + 0.006), -0.004, 0.022], [s * (h + 0.0135), 0.013, -0.002], [s * (h + 0.0115), 0.025, -0.027], [s * (h + 0.0095), 0.029, -0.046]], 0.0142, 0.0100, [s, 0.35, 0]);
    const rz = s * 0.80;
    bins.armor.push(
      [buildChamferBoxGeo(0.044, 0.0075, 0.036, 0.0022), handMat(s * (h * 0.55 + 0.013), -0.0315, 0.018, 0, 0, rz)],
      [buildChamferBoxGeo(0.046, 0.0065, 0.012, 0.0020), handMat(s * (h * 0.55 + 0.011), -0.0310, -0.010, 0, 0, rz)]);
    bins.accent.push([buildChamferBoxGeo(0.018, 0.0022, 0.0030, 0.0005), handMat(s * (h * 0.55 + 0.016), -0.0350, 0.018, 0, 0, rz)]);
    const g = finishHand(bins, mats);
    g.userData.anchor = new THREE.Vector3(s * (h + 0.015), -0.040, 0.088);
    return g;
  }
  // 手套四种材质：织物、防滑橡胶、金属护甲、阵营色标
  function gloveMaterials(accent, body) {
    const weave = walkerWeave(), brushed = getHardSurfacePBRMaps('brushed');
    const cloth = new THREE.Color(0x2c313c).lerp(new THREE.Color(body ?? 0x2c313c), 0.18);
    return {
      glove: new THREE.MeshStandardMaterial({ name: 'FP_Glove', color: cloth, roughness: 0.90, metalness: 0.02, ...(weave || {}), normalScale: new THREE.Vector2(0.30, 0.30), envMapIntensity: 0.55 }),
      pad: new THREE.MeshStandardMaterial({ name: 'FP_Pad', color: 0x0f1116, roughness: 0.96, metalness: 0, bumpMap: getPolymerStippleTex(), bumpScale: 0.010, envMapIntensity: 0.35 }),
      armor: new THREE.MeshStandardMaterial({ name: 'FP_Armor', color: 0x475361, roughness: 0.45, metalness: 0.78, ...(brushed || {}), normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 1.25 }),
      accent: new THREE.MeshStandardMaterial({ name: 'FP_Accent', color: accent, emissive: accent, emissiveIntensity: 0.21, roughness: 0.35, metalness: 0.2 })
    };
  }

  function createFirstPersonArms(walkerSkin = null, walkerId = 'phantom', weaponId = 'm4a1', weaponData = {}) {
    const walkerPal = {
      vanguard: { body: 0x1b1d24, accent: 0xf97316 },
      phantom:  { body: 0x141522, accent: 0xc048f0 },
      aegis:    { body: 0xdce2ec, accent: 0xe8a838 },
      bastion:  { body: 0x202530, accent: 0xe8a838 },
      nova:     { body: 0x1f3a7a, accent: 0x3ee0ff },
      umbra:    { body: 0xf5f0fa, accent: 0xb8a0e0 },
      solis:    { body: 0xfffdf5, accent: 0xffd96a },
      vulcan:   { body: 0x1a1a22, accent: 0xff4a3a }
    };
    const isDef = !walkerSkin || walkerSkin.id === 'op_default';
    const basePal = walkerPal[walkerId] || walkerPal.phantom;
    const sk = isDef ? basePal : walkerSkin;
    const weave = walkerWeave();
    const sleeveM = new THREE.MeshStandardMaterial({ name: 'Walker_Sleeve', color: sk.body ?? basePal.body,
      roughness: weave ? 0.88 : 0.68, metalness: 0.08, ...weave, normalScale: new THREE.Vector2(0.22,0.22), envMapIntensity: 0.78 });
    const mats = gloveMaterials(sk.accent || basePal.accent, sk.body ?? basePal.body);
    const armorM = mats.armor, accentM = mats.accent, strapM = mats.pad;

    // 各枪握把中心（z、倾角、半宽）与护木底面（y、z、半宽），由模型实测
    const FIT = {
      ak47:        { g: [0.048, -0.22, 0.019], f: [-0.029, -0.30, 0.024] },
      m4a1:        { g: [0.070, -0.32, 0.018], f: [-0.006, -0.30, 0.027] },
      scar:        { g: [0.050, -0.24, 0.019], f: [-0.010, -0.29, 0.026] },
      mp5:         { g: [0.052, -0.28, 0.019], f: [-0.014, -0.23, 0.023] },
      vector:      { g: [0.050, -0.24, 0.019], f: [-0.043, -0.20, 0.026] },
      p90:         { g: [0.046, -0.20, 0.026], f: [-0.030, -0.16, 0.026] },
      m249:        { g: [0.066, -0.24, 0.018], f: [-0.022, -0.35, 0.030] },
      m870:        { g: [0.106, -0.62, 0.021], f: [-0.042, -0.32, 0.028] },
      m24:         { g: [0.094, -0.52, 0.021], f: [-0.007, -0.38, 0.026] },
      revolver357: { g: [0.060, -0.30, 0.020], f: null },
      frostlance:  { g: [0.050, -0.24, 0.019], f: [-0.010, -0.32, 0.026] },
      stormmaw:    { g: [0.106, -0.62, 0.021], f: [-0.039, -0.31, 0.027] },
      starfall:    { g: [0.060, -0.30, 0.020], f: null },
      sunwheel:    { g: [0.066, -0.24, 0.018], f: [-0.036, -0.36, 0.030] },
      stygian:     { g: [0.094, -0.52, 0.021], f: [-0.007, -0.42, 0.026] }
    };
    const fit = FIT[weaponId] || FIT.m4a1;
    const isRev = isPistolWeapon(weaponId);

    // 1. Hand meshes locked directly to weapon grip anchors (parented to gunMesh)
    // 一只手可以带两种手型：平时托枪，换弹时换成握弹匣
    function makeHand(name, poses) {
      const hand = new THREE.Group(), wristAnchor = new THREE.Object3D();
      hand.name = name;
      hand.add(wristAnchor, ...poses);
      hand.userData.wristAnchor = wristAnchor;
      hand.userData.poses = poses;
      setHandPose(hand, 0);
      return hand;
    }

    const gunHandsGroup = new THREE.Group();
    gunHandsGroup.name = 'fpHandsGroup';

    const rHand = makeHand('fpRightHand', [buildColumnHand(1, mats, fit.g[2], true)]);
    rHand.position.set(0, -0.078, fit.g[0] + 0.002);
    rHand.rotation.set(fit.g[1], 0, 0);
    rHand.userData.basePos = rHand.position.clone();
    gunHandsGroup.add(rHand);

    const grip = weaponData.buildMods?.grip;
    const mount = weaponData.mount;
    const onForegrip = !isRev && mount && ['vertical', 'stubby_ergo', 'apex_vert', 'angled'].includes(grip);
    const magPose = buildColumnHand(-1, mats, 0.019);
    magPose.position.set(0.026, 0, -0.014);
    const lHand = makeHand('fpLeftHand', [isRev ? buildColumnHand(-1, mats, 0.030) : onForegrip ? buildColumnHand(-1, mats, 0.018) : buildCradleHand(-1, mats, (fit.f || FIT.m4a1.f)[2]), magPose]);
    if (isRev) {
      // 双手持枪：左手包在右手手指外面
      lHand.position.set(-0.004, -0.084, fit.g[0] - 0.010);
      lHand.rotation.set(fit.g[1], 0, 0);
    } else if (onForegrip) {
      const depth = grip === 'angled' ? 0.039 : grip === 'stubby_ergo' ? 0.046 : 0.058;
      lHand.position.set(0, mount.gripY - depth, mount.gripZ + 0.004);
      lHand.rotation.set(grip === 'angled' ? -0.45 : -0.06, 0, 0);
    } else {
      const f = fit.f || FIT.m4a1.f;
      lHand.position.set(0, f[0] - 0.003, f[1]);
    }
    lHand.userData.basePos = lHand.position.clone();
    gunHandsGroup.add(lHand);

    // 2. Analytic 2-bone IK arm segments (parented to viewmodelGroup in camera space!)
    function buildArmSide(isLeft) {
      const sideGrp = new THREE.Group();
      // 沿 -Z 伸展的衣袖：剖面带褶皱，不是直筒。profile 为 [位置 0~1, 半径]
      const sleeve = (profile, mat) => {
        const geo = new THREE.LatheGeometry(profile.map(([t, r]) => new THREE.Vector2(r, t)), 18);
        geo.rotateX(-Math.PI / 2);
        return new THREE.Mesh(geo, mat);
      };
      // 贴着手臂弯曲的护甲壳：圆弧截面加倒角
      const shell = (r, thick, arc, z0, len, mat, bins, spin = 0) => {
        const sh = new THREE.Shape(), a0 = Math.PI / 2 - arc / 2, a1 = Math.PI / 2 + arc / 2;
        sh.absarc(0, 0, r + thick, a0, a1, false);
        sh.absarc(0, 0, r, a1, a0, true);
        const geo = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.0016, bevelSegments: 1, curveSegments: 9 });
        bins.push([geo, new THREE.Matrix4().makeRotationZ(spin).setPosition(0, 0, -z0 - len)]);
      };
      const side = isLeft ? -1 : 1;

      // Upper arm: origin at shoulder (0,0,0), extends along -Z from 0 to -1 (scaled in Z to L1)
      const upperArm = new THREE.Group();
      upperArm.add(sleeve([[0, 0.054], [0.2, 0.056], [0.34, 0.051], [0.42, 0.054], [0.6, 0.050], [0.68, 0.053], [0.84, 0.047], [0.92, 0.050], [1, 0.044]], sleeveM));
      const uPlates = [];
      shell(0.054, 0.007, 1.9, 0.10, 0.34, armorM, uPlates);
      upperArm.add(new THREE.Mesh(mergeHandParts(uPlates), armorM));

      // Unscaled elbow cap so joints stay perfectly spherical at every bend angle
      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.0455, 14, 10), sleeveM);

      // Forearm: origin at elbow (0,0,0), extends along -Z from 0 to -1 (scaled in Z to L2)
      const forearm = new THREE.Group();
      forearm.add(sleeve([[0, 0.045], [0.07, 0.049], [0.13, 0.046], [0.20, 0.050], [0.27, 0.046], [0.36, 0.047], [0.62, 0.041], [0.80, 0.036], [0.84, 0.038], [0.88, 0.035], [1, 0.032]], sleeveM));
      const plates = [], straps = [], strips = [];
      shell(0.0455, 0.0060, 1.85, 0.30, 0.27, armorM, plates, side * -0.25);
      // Overlapping wrist scales, separated by narrow rubber joints.
      for (const [z, radius] of [[0.59, 0.042], [0.69, 0.040], [0.79, 0.038]]) {
        shell(radius, 0.004, 1.72, z, 0.078, armorM, plates, side * -0.25);
        shell(radius - 0.001, 0.002, 1.60, z + 0.080, 0.018, strapM, straps, side * -0.25);
      }
      shell(0.0515, 0.0035, 0.62, 0.35, 0.16, armorM, plates, side * -0.25);
      // Recessed fasteners and grip ribs are merged into the existing material batches.
      for (const z of [0.33, 0.54]) for (const dir of [-1, 1]) {
        const angle = side * -0.25 + dir * 0.66;
        straps.push([new THREE.CylinderGeometry(0.004, 0.004, 0.0028, 8),
          handMat(-Math.sin(angle)*0.052, Math.cos(angle)*0.052, -z, 0, 0, angle)]);
      }
      for (const [z, r] of [[0.345, 0.0485], [0.525, 0.0455], [0.655, 0.0425]])
        straps.push([new THREE.CylinderGeometry(r, r, 0.030, 18, 1, true), handMat(0, 0, -z, Math.PI / 2)]);
      // 袖口：两圈橡胶收口夹一圈金属环
      for (const [z, r, l] of [[0.885, 0.0365, 0.035], [0.965, 0.0350, 0.030]])
        straps.push([new THREE.CylinderGeometry(r, r, l, 18, 1, false), handMat(0, 0, -z, Math.PI / 2)]);
      plates.push([new THREE.CylinderGeometry(0.0372, 0.0372, 0.028, 18, 1, false), handMat(0, 0, -0.925, Math.PI / 2)]);
      shell(0.0552, 0.0012, 0.10, 0.37, 0.12, accentM, strips, side * -0.25);
      forearm.add(new THREE.Mesh(mergeHandParts(plates), armorM), new THREE.Mesh(mergeHandParts(straps), strapM), new THREE.Mesh(mergeHandParts(strips), accentM));

      // Unscaled wrist cap fusing forearm cleanly into gloved hand
      const wristJoint = new THREE.Mesh(new THREE.SphereGeometry(0.0325, 14, 10), mats.glove);

      sideGrp.add(upperArm, elbowJoint, forearm, wristJoint);
      return { sideGrp, upperArm, elbowJoint, forearm, wristJoint };
    }

    const ikRig = new THREE.Group();
    ikRig.name = 'fpArmsIkRig';
    const leftSide = buildArmSide(true);
    const rightSide = buildArmSide(false);
    ikRig.add(leftSide.sideGrp, rightSide.sideGrp);
    ikRig.userData = {
      left: leftSide,
      right: rightSide,
      gunHandsGroup,
      lHand,
      rHand,
      armMotion: {
        t: null, x: 0, y: 0, yaw: 0, roll: 0, grip: lHand.rotation.clone(),
        support: lHand.position.clone(), armor: armorM
      },
      // Shoulders anchored below/behind eye level; pole vectors pull elbows cleanly downward & outward
      lShoulder: new THREE.Vector3(-0.24, -0.28, -0.02),
      lPole:     new THREE.Vector3(-0.56, -0.64,  0.08),
      rShoulder: new THREE.Vector3( 0.24, -0.28,  0.06),
      rPole:     new THREE.Vector3( 0.56, -0.64,  0.08),
      lUpperLen: 0.36,
      lForeLen:  0.34,
      rUpperLen: 0.36,
      rForeLen:  0.34
    };

    gunHandsGroup.userData.leftArm = lHand;
    gunHandsGroup.userData.rightArm = rHand;
    gunHandsGroup.userData.ikRig = ikRig;
    return { gunHandsGroup, ikRig, lHand, rHand };
  }

  const _ikDir = new THREE.Vector3();
  const _ikDirHat = new THREE.Vector3();
  const _ikPoleDiff = new THREE.Vector3();
  const _ikBendHat = new THREE.Vector3();
  const _ikElbow = new THREE.Vector3();
  const _ikWrist = new THREE.Vector3();
  const _ikUp = new THREE.Vector3(0, 1, 0);
  const _ikMat = new THREE.Matrix4();

  function solveAndOrientArmLimb(limb, shoulder, wrist, pole, baseL1, baseL2) {
    _ikDir.subVectors(wrist, shoulder);
    const rawDist = Math.max(0.08, _ikDir.length());
    _ikDirHat.copy(_ikDir).divideScalar(rawDist);

    // Prevent wrist disconnect on extended poses by extending upper arm cleanly off-screen behind shoulder
    const effL2 = Math.min(baseL2, Math.max(0.18, rawDist * 0.54));
    const effL1 = rawDist > (baseL1 + effL2 - 0.015) ? (rawDist - effL2 + 0.015) : baseL1;
    const d = Math.min(rawDist, effL1 + effL2 - 0.002);

    const cosA = Math.max(-1, Math.min(1, (effL1 * effL1 + d * d - effL2 * effL2) / Math.max(1e-5, 2 * effL1 * d)));
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

    _ikPoleDiff.subVectors(pole, shoulder);
    const proj = _ikPoleDiff.dot(_ikDirHat);
    _ikBendHat.copy(_ikPoleDiff).addScaledVector(_ikDirHat, -proj);
    if (_ikBendHat.lengthSq() < 1e-5) _ikBendHat.set(0, -1, 0);
    _ikBendHat.normalize();

    _ikElbow.copy(shoulder).addScaledVector(_ikDirHat, effL1 * cosA).addScaledVector(_ikBendHat, effL1 * sinA);
    if (_ikElbow.y > -0.17) _ikElbow.y = -0.17; // Never let elbow pop into the reticle line

    // Upper Arm: shoulder -> elbow
    const uLen = Math.max(0.05, shoulder.distanceTo(_ikElbow));
    limb.upperArm.position.copy(shoulder);
    _ikMat.lookAt(shoulder, _ikElbow, _ikUp);
    limb.upperArm.quaternion.setFromRotationMatrix(_ikMat);
    limb.upperArm.scale.set(1, 1, uLen);

    // Elbow cap sphere
    limb.elbowJoint.position.copy(_ikElbow);

    // Forearm: elbow -> wrist
    const fLen = Math.max(0.05, _ikElbow.distanceTo(wrist));
    limb.forearm.position.copy(_ikElbow);
    _ikMat.lookAt(_ikElbow, wrist, _ikUp);
    limb.forearm.quaternion.setFromRotationMatrix(_ikMat);
    limb.forearm.scale.set(1, 1, fLen);

    // Wrist collar cap
    limb.wristJoint.position.copy(wrist);
  }

  // 支撐手與手肘共用時鐘，持握手保持貼合。切換裝備或恢復畫面時重設延遲。
  function followArmMotion(ud, pose) {
    const s = ud.armMotion;
    const now = performance.now() * .001;
    const hand = ud.lHand;
    const reach = Math.min(1, hand.position.distanceTo(hand.userData.basePos) * 4);
    const roll = pose.rotation.z, yaw = pose.rotation.y;
    const weight = Math.min(1, reach + Math.max(0, Math.abs(roll) + Math.abs(yaw) - .15) * 3);
    if (s.t == null) {
      s.left = ud.lPole.clone();
      s.right = ud.rPole.clone();
    }
    const reset = s.t == null || now - s.t > .12;
    const dt = now - s.t;
    s.t = now;
    const k = reset ? 1 : 1 - Math.exp(-16 * dt);
    s.x += (weight * THREE.MathUtils.clamp(.18 * yaw - .09 * roll, -.08, .08) - s.x) * k;
    s.y += (.095 * reach + .055 * weight * roll - s.y) * k;
    ud.lPole.set(s.left.x - s.x - .4 * s.y, s.left.y - s.y, s.left.z);
    ud.rPole.set(s.right.x - s.x, s.right.y + .35 * s.y, s.right.z);
    s.yaw += (yaw - s.yaw) * k;
    s.roll += (roll - s.roll) * k;
    // 弹匣与手使用同一条位移曲线，避免低帧率时二次插值导致手指滞后。
    s.support.lerp(hand.position, reset || hand.userData.onMagazine ? 1 : 1 - Math.exp(-40 * dt));
    hand.position.copy(s.support);
    const twist = THREE.MathUtils.clamp(s.yaw - yaw, -.11, .11);
    const bank = THREE.MathUtils.clamp(s.roll - roll, -.10, .10);
    hand.rotation.set(s.grip.x - reach * .13, s.grip.y + twist, s.grip.z + bank);
    s.armor.roughness = .28 - .07 * weight;
  }

  function setHandPose(hand, i) {
    const poses = hand.userData.poses;
    if (!poses || hand.userData.pose === i) return;
    hand.userData.pose = i;
    poses.forEach((p, k) => { p.visible = k === i; });
    hand.userData.wristAnchor.position.copy(poses[i].userData.anchor).add(poses[i].position);
  }

  function updateFirstPersonArmsIK(ikRig, gunMesh) {
    if (!ikRig || !gunMesh || !ikRig.userData) return;
    const ud = ikRig.userData;
    if (ud.right && ud.right.sideGrp) ud.right.sideGrp.visible = true;
    if (ud.left && ud.left.sideGrp) ud.left.sideGrp.visible = true;
    if (ud.armMotion) followArmMotion(ud, gunMesh);
    // 换弹：手离开护木之后才张开去握弹匣
    if (ud.lHand?.userData.poses) setHandPose(ud.lHand, ud.lHand.userData.onMagazine && ud.lHand.position.distanceTo(ud.lHand.userData.basePos) > 0.055 ? 1 : 0);
    gunMesh.updateMatrix();
    if (ud.gunHandsGroup) ud.gunHandsGroup.updateMatrix();

    if (ud.rHand && ud.rHand.userData && ud.rHand.userData.wristAnchor) {
      const wa = ud.rHand.userData.wristAnchor;
      ud.rHand.updateMatrix();
      _ikWrist.copy(wa.position).applyMatrix4(ud.rHand.matrix).applyMatrix4(gunMesh.matrix);
      solveAndOrientArmLimb(ud.right, ud.rShoulder, _ikWrist, ud.rPole, ud.rUpperLen, ud.rForeLen);
    }
    if (ud.lHand && ud.lHand.userData && ud.lHand.userData.wristAnchor) {
      const wa = ud.lHand.userData.wristAnchor;
      ud.lHand.updateMatrix();
      _ikWrist.copy(wa.position).applyMatrix4(ud.lHand.matrix).applyMatrix4(gunMesh.matrix);
      solveAndOrientArmLimb(ud.left, ud.lShoulder, _ikWrist, ud.lPole, ud.lUpperLen, ud.lForeLen);
    }
  }

  function updateFirstPersonArmsToTargets(ikRig, leftWristPos, rightWristPos) {
    if (!ikRig || !ikRig.userData) return;
    const ud = ikRig.userData;
    if (ud.right && ud.right.sideGrp) {
      if (rightWristPos) {
        ud.right.sideGrp.visible = true;
        solveAndOrientArmLimb(ud.right, ud.rShoulder, rightWristPos, ud.rPole, ud.rUpperLen, ud.rForeLen);
      } else {
        ud.right.sideGrp.visible = false;
      }
    }
    if (ud.left && ud.left.sideGrp) {
      if (leftWristPos) {
        ud.left.sideGrp.visible = true;
        solveAndOrientArmLimb(ud.left, ud.lShoulder, leftWristPos, ud.lPole, ud.lUpperLen, ud.lForeLen);
      } else {
        ud.left.sideGrp.visible = false;
      }
    }
  }

  // ==================== HIGH-DETAIL CYBERPUNK FIREARMS ====================
  // 同材質的刻度、格柵與嵌條合併成一個網格，避免每格單獨繪製。
  function detailBatch(parent, material, pieces) {
    const mesh = new THREE.Mesh(mergeDetailGeometry(pieces), material);
    parent.add(mesh);
    return mesh;
  }

  function mergeDetailGeometry(pieces, joint = null, slots = null) {
    const geo = new THREE.BufferGeometry();
    let vertices = 0, indexCount = 0;
    for (const {geometry} of pieces) {
      vertices += geometry.attributes.position.count;
      indexCount += geometry.index ? geometry.index.count : geometry.attributes.position.count;
    }
    const positions = new Float32Array(vertices * 3);
    const normals = new Float32Array(vertices * 3);
    const uvs = new Float32Array(vertices * 2);
    const hasUv2 = pieces.some(p => p.geometry.attributes.uv2);
    const distinctUv2 = hasUv2 && pieces.some(p => p.geometry.attributes.uv2 && p.geometry.attributes.uv2 !== p.geometry.attributes.uv);
    const uvs2 = distinctUv2 ? new Float32Array(vertices * 2) : null;
    // Build 246：保留硬表面頂點色（AO／磨損）；缺色零件補 1.0。
    const colors = pieces.some(p => p.geometry.attributes.color) ? new Float32Array(vertices * 3).fill(1) : null;
    const surface = slots && new Uint8Array(vertices);
    const indices = vertices >= 65536 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
    let start = 0, cursor = 0;
    for (const [iPart, part] of pieces.entries()) {
      part.updateMatrix();
      // 只烘焙關節以下的局部變換，不帶入角色位置、姿勢或縮放。
      const local = part.matrix.clone();
      if (joint) {
        for (let p = part.parent; p !== joint; p = p.parent) {
          p.updateMatrix();
          local.premultiply(p.matrix);
        }
      }
      // 複製後再烘焙矩陣：避免日後幾何快取共用時原地改寫／誤 dispose 共用幾何。
      const src = part.geometry.clone().applyMatrix4(local);
      if (!src.attributes.normal) src.computeVertexNormals();
      if (surface) surface.fill(slots[iPart], start, start + src.attributes.position.count);
      positions.set(src.attributes.position.array, start * 3);
      normals.set(src.attributes.normal.array, start * 3);
      if (src.attributes.uv) uvs.set(src.attributes.uv.array, start * 2);
      if (uvs2) {
        const u2 = src.attributes.uv2 || src.attributes.uv;
        if (u2) uvs2.set(u2.array, start * 2);
      }
      if (colors && src.attributes.color && src.attributes.color.itemSize === 3) colors.set(src.attributes.color.array, start * 3);
      const count = src.index ? src.index.count : src.attributes.position.count;
      for (let i = 0; i < count; i++) indices[cursor++] = start + (src.index ? src.index.array[i] : i);
      start += src.attributes.position.count;
      src.dispose();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    if (uvs2) geo.setAttribute('uv2', new THREE.BufferAttribute(uvs2, 2));
    else if (hasUv2) geo.setAttribute('uv2', geo.attributes.uv);
    if (colors) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (surface) geo.setAttribute('walkerSurface', new THREE.BufferAttribute(surface, 1));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    return geo;
  }

  function dial(parent, material, radius, count, width, length, height, gap = 0) {
    const marks = [];
    for (let i = 0; i < count - gap; i++) {
      const a = i * Math.PI * 2 / count;
      const mark = new THREE.Mesh(new THREE.BoxGeometry(width, height, length * (i % 3 ? 0.62 : 1)), material);
      mark.rotation.y = a;
      mark.position.set(Math.sin(a) * radius, 0, Math.cos(a) * radius);
      marks.push(mark);
    }
    return detailBatch(parent, material, marks);
  }

  function addSkinEffects(g, skin, mount, map) {
    const rank = ['green','blue','purple','gold','red'].indexOf(skin.tier);
    if (rank < 1) return;
    map.userData = {};
    map.needsUpdate = true;
    const color = skin.emissive || skin.accent || 0x2cf4ff;
    const charge = new THREE.MeshStandardMaterial({color, emissive:color, emissiveMap:map, emissiveIntensity:1.1, metalness:0.48, roughness:0.23});
    const light = new THREE.MeshBasicMaterial({color:rank === 4 ? 0xffd038 : color, transparent:true, opacity:0.84, depthWrite:false});
    const fx = g.userData.skinFxNodes = {rings:[], orbiters:[], emissiveMaps:[map], chargeMats:[charge], auraMeshes:[]};
    const x = mount.hgHalfX + 0.013, z = mount.hgZ, len = mount.hgLen;
    const y = (mount.hgTopY + mount.hgBotY) / 2;
    const fins = [];
    for (const side of [-1,1]) {
      fins.push(bevelBox(0.006,0.012,len,charge,side*x,y,z,0.002));
      for (let i = 0; i < rank + 2; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.005,0.018 + rank*0.003,0.007),charge);
        fin.position.set(side*(x+0.004),y,z+len*(0.39-i*0.11));
        fin.rotation.x = -0.48;
        fins.push(fin);
      }
    }
    detailBatch(g,charge,fins);
    const radius = Math.max(x+0.012,0.046);
    for (let i = 0; i < (rank === 4 ? 2 : 1); i++) {
      const ring = dial(g,light,radius+i*0.008,12+rank*3,0.006,0.009,0.003,3);
      ring.geometry.rotateX(Math.PI/2);
      ring.position.set(0,y,z-len*(0.36-i*0.22));
      fx.rings.push({mesh:ring,speed:i ? 2.8 : 1.2+rank*0.45,axis:'z'});
    }
    const aura = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius*0.86,len*0.68,12,1,true),
      new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.06+rank*0.025,depthWrite:false,blending:THREE.AdditiveBlending}));
    aura.rotation.x = Math.PI/2;
    aura.position.set(0,y,z);
    aura.userData.baseOpacity = aura.material.opacity;
    g.add(aura);
    fx.auraMeshes.push(aura);
    if (rank >= 2) {
      const sparks = [];
      for (let i = 0; i < rank*3; i++) {
        const a = i*2.4;
        const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.0035),light);
        spark.position.set(radius*Math.cos(a),radius*Math.sin(a),len*(i/(rank*3)-0.5));
        spark.scale.z = 2.4;
        sparks.push(spark);
      }
      const cloud = detailBatch(g,light,sparks);
      cloud.position.set(0,y,z);

      fx.orbiters.push(cloud);
    }
  }

  function isPistolWeapon(weaponId) {
    return GameData.WEAPONS[weaponId]?.type === 'REVOLVER';
  }

  // 新槍 GLB 尚未載入（或載入失敗）時沿用的備援外形；配件掛點同步改用該外形的數值。
  const WEAPON_FALLBACK_SHAPE = Object.freeze({
    frostlance: 'scar', stormmaw: 'm870', starfall: 'revolver357', sunwheel: 'm249', stygian: 'm24'
  });

  // 掛點以實際 GLB 外殼射線量測為準：重新匯出模型後配件不會懸空或陷入槍身，量不到才退回表定值。
  const _mountCache = new Map();
  function calibrateWeaponMount(weaponId, gun, table) {
    const cached = _mountCache.get(weaponId);
    if (cached) return cached;
    const out = { ...table, mag: { ...table.mag } };
    const shell = [], mags = [], tips = [], dots = [];
    const visit = (o, inherited) => {
      const name = o.name || inherited;
      if (o.isMesh) {
        if (/^(Mag_|AmmoDrum_)/.test(name)) mags.push(o);
        else if (/^Sight_FrontDot/.test(name)) dots.push(o);
        else if (/^Tip/.test(name)) tips.push(o);
        else if (!/^(Sight_|Stock_|PDW|ShotStock|Grip_|Trig)/.test(name)) shell.push(o);
      }
      o.children.forEach(c => visit(c, name));
    };
    gun.updateMatrixWorld(true);
    visit(gun, '');
    const ray = new THREE.Raycaster();
    const hit = (x, y, z, dx, dy, dz, axis) => {
      ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(dx, dy, dz));
      const h = ray.intersectObjects(shell, false)[0];
      return h ? h.point[axis] : null;
    };
    const pick = (values, fn, fallback, tolerance) => {
      const ok = values.filter(v => v != null && Math.abs(v - fallback) <= tolerance);
      return ok.length ? fn(...ok) : fallback;
    };
    const boxOf = list => list.reduce((b, o) => b.expandByObject(o), new THREE.Box3());
    const around = (z, span) => [-1, -0.5, 0, 0.5, 1].map(k => z + k * span);

    out.railTopY = pick(around(table.opticZ, 0.028).map(z => hit(0, 0.4, z, 0, -1, 0, 'y')), Math.max, table.railTopY, 0.03);
    out.gripY = pick(around(table.gripZ, 0.010).map(z => hit(0, -0.4, z, 0, 1, 0, 'y')), Math.max, table.gripY, 0.03);
    const hgZs = around(table.hgZ, table.hgLen * 0.42);
    out.hgTopY = pick(hgZs.map(z => hit(0, 0.4, z, 0, -1, 0, 'y')), Math.max, table.hgTopY, 0.02);
    out.hgBotY = pick(hgZs.map(z => hit(0, -0.4, z, 0, 1, 0, 'y')), Math.min, table.hgBotY, 0.02);
    const midY = (out.hgTopY + out.hgBotY) / 2;
    out.hgHalfX = pick(hgZs.map(z => hit(0.4, midY, z, -1, 0, 0, 'x')), Math.max, table.hgHalfX, 0.02);
    const rear = pick([hit(0, table.stockY, 0.5, 0, 0, -1, 'z')], Math.max, table.stockZ, 0.05);
    out.stockZ = rear === table.stockZ ? rear : rear + 0.010;
    if (tips.length) {
      const b = boxOf(tips);
      out.barrelY = (b.min.y + b.max.y) / 2;
      out.barrelEndZ = b.min.z;
      // 槍口配件 GLB 原點在尾端、本體往 -Z 延伸；seat 必須取 Tip 最前端（b.min.z）。
      // 舊值 b.max.z - 0.012 落在 Tip 後端（機匣側），會讓消音器整根往後縮 3.3~6cm（俗稱跑歪）。
      // 前端再向後重叠 6mm，確保套筒咬住槍管、不留浮空接縫。
      out.muzzleSeatZ = b.min.z + 0.006;
    }
    if (dots.length) {
      const b = boxOf(dots);
      out.ironY = (b.min.y + b.max.y) / 2;
    }
    if (mags.length && table.mag.hasMag) {
      const b = boxOf(mags), v = new THREE.Vector3();
      // 彈鏈／彈鼓可能高於井口，只取井口高度附近的頂緣。
      const lip = Math.min(b.max.y, table.mag.y + 0.012);
      let near = Infinity, far = -Infinity;
      mags.forEach(o => {
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (v.y < lip - 0.014 || v.y > lip + 0.001) continue;
          near = Math.min(near, v.z);
          far = Math.max(far, v.z);
        }
      });
      const z = (near + far) / 2;
      out.mag.y = lip;
      if (Number.isFinite(z) && Math.abs(z - table.mag.z) < 0.05) out.mag.z = z;
    }
    _mountCache.set(weaponId, out);
    return out;
  }

  // 分清三种手感：钢件亮而利落、聚合物哑光、碳纤维带一层清漆。数值是贴图的倍率
  function weaponSurface(m, name, isDefault) {
    const set = (metal, rough, env, normal) => {
      m.metalness = metal;
      m.roughness = rough;
      m.envMapIntensity = env;
      if (m.normalMap && m.normalScale) m.normalScale.set(normal, normal);
    };
    if (/Steel/.test(name)) { set(1, 0.62, 1.75, 0.55); if (isDefault) m.color.setHex(0xb4bcc6); }
    else if (/Dark/.test(name)) { set(0.05, 1, 0.42, 0.95); if (isDefault) m.color.setHex(0x25282e); }
    else if (/Wood/.test(name)) set(0.15, 0.55, 1.25, 0.75);
    else if (/Accent/.test(name)) set(0.95, 0.72, 1.35, 0.5);
    else if (/Body/.test(name) && isDefault) { set(0.38, 0.92, 0.85, 0.95); }
  }

  // 第一人称近看才需要的小零件：内六角螺丝、销钉、机匣接缝。位置用射线贴到枪身侧面，按枪种缓存
  const gunDetailCache = new Map();
  function addWeaponDetail(gun, weaponId) {
    const mount = gun?.userData.mount;
    if (!mount || !gun.userData.isBlenderWeapon || gun.userData.detailKit || window.SZ_DEVICE?.isLowEnd) return;
    let spots = gunDetailCache.get(weaponId);
    if (!spots) {
      spots = { screws: [], seams: [] };
      gun.updateMatrixWorld(true);
      const meshes = [], rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), inv = gun.matrixWorld.clone().invert();
      gun.traverse(m => {
        if (!m.isMesh || /Glow|Pulse|Signal|Prism/.test(m.material?.name || '')) return;
        for (let q = m; q && q !== gun; q = q.parent) if (!q.visible) return;
        meshes.push(m);
      });
      const side = (s, y, z) => {
        rc.set(o.set(s * 0.4, y, z).applyMatrix4(gun.matrixWorld), d.set(-s, 0, 0).transformDirection(gun.matrixWorld));
        const h = rc.intersectObjects(meshes, false)[0];
        if (!h || !h.face) return null;
        const p = h.point.clone().applyMatrix4(inv);
        return Math.abs(p.x) > 0.008 && Math.abs(p.x) < 0.06 ? p.x : null;
      };
      // 螺丝头底下必须是平的，四周高度一致才放
      const flat = (s, y, z, r) => {
        const x = side(s, y, z);
        if (x == null) return null;
        for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const q = side(s, y + a, z + b); if (q == null || Math.abs(q - x) > 0.0011) return null; }
        return x;
      };
      const front = mount.hgZ - mount.hgLen * 0.42, mid = mount.hgZ + mount.hgLen * 0.5, rear = 0.07;
      for (const s of [-1, 1]) {
        for (const [z0, z1, n, r] of [[rear, mid + 0.02, 6, 0.0040], [mid - 0.015, front, 5, 0.0032]]) for (let i = 0; i < n; i++) {
          const z = z0 + (z1 - z0) * i / (n - 1), up = i % 2 === 0;
          for (const y of up ? [0.040, 0.034, 0.028] : [0.004, 0.010, 0.016]) {
            const x = flat(s, y, z, r * 1.25);
            if (x == null) continue;
            spots.screws.push([x, y, z, r, s]);
            break;
          }
        }
        for (const z of [mid + 0.006, -0.012]) {
          let y0 = null, y1 = null, x0 = null;
          for (let y = -0.006; y <= 0.05; y += 0.004) {
            const x = side(s, y, z);
            if (x == null || (x0 != null && Math.abs(x - x0) > 0.0012)) { if (y0 != null) break; continue; }
            if (y0 == null) { y0 = y; x0 = x; }
            y1 = y;
          }
          if (y0 != null && y1 - y0 > 0.014) spots.seams.push([x0, y0, y1, z, s]);
        }
      }
      gunDetailCache.set(weaponId, spots);
    }
    if (!spots.screws.length && !spots.seams.length) return;
    const steel = [], dark = [];
    for (const [x, y, z, r, s] of spots.screws) {
      steel.push([new THREE.CylinderGeometry(r * 0.86, r, 0.0022, 14), handMat(x + s * 0.0008, y, z, 0, 0, -s * Math.PI / 2)]);
      dark.push([new THREE.CylinderGeometry(r * 0.46, r * 0.46, 0.0004, 6), handMat(x + s * 0.0021, y, z, 0, 0, -s * Math.PI / 2)]);
      dark.push([new THREE.CylinderGeometry(r * 1.28, r * 1.28, 0.0003, 14), handMat(x + s * 0.0003, y, z, 0, 0, -s * Math.PI / 2)]);
    }
    for (const [x, y0, y1, z, s] of spots.seams) {
      dark.push([new THREE.BoxGeometry(0.0006, y1 - y0, 0.0016), handMat(x + s * 0.0002, (y0 + y1) / 2, z)]);
      steel.push([new THREE.BoxGeometry(0.0010, y1 - y0, 0.0007), handMat(x + s * 0.0002, (y0 + y1) / 2, z + 0.0013)]);
    }
    const kit = new THREE.Group();
    kit.name = 'gunDetailKit';
    if (steel.length) kit.add(new THREE.Mesh(mergeHandParts(steel), new THREE.MeshStandardMaterial({ name: 'FP_Screw', color: 0xaab2bd, metalness: 0.95, roughness: 0.34, envMapIntensity: 1.6 })));
    if (dark.length) kit.add(new THREE.Mesh(mergeHandParts(dark), new THREE.MeshStandardMaterial({ name: 'FP_Seam', color: 0x07080a, metalness: 0.1, roughness: 0.95, envMapIntensity: 0.2 })));
    gun.add(kit);
    gun.userData.detailKit = kit;
  }

  function createWeaponModel(weaponId, skinId = 'default', mods = {}) {
    if (weaponId === 'melee_katana') return createKnifeModel(skinId);
    if (window.GameGLB && GameGLB.hasCustom('weapon_' + weaponId)) {
      const customG = GameGLB.getNormalizedClone('weapon_' + weaponId, 0.92);
      if (customG) {
        const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), new THREE.MeshBasicMaterial({ color: 0xffd066, transparent: true, opacity: 0.9, depthWrite: false }));
        flash.position.set(0, 0.02, -0.52);
        flash.visible = false;
        flash.name = 'muzzleFlash';
        customG.add(flash);
        customG.userData.muzzleFlash = flash;
        const customSkin = GameData.SKINS[skinId] || GameData.SKINS.default;
        addSkinEffects(customG, customSkin, {hgHalfX:0.032,hgZ:-0.22,hgLen:0.26,hgTopY:0.05,hgBotY:-0.01},
          getCyberEmissiveMap(customSkin.emissive,customSkin.tier).clone());
        return customG;
      }
    }

    const skin = GameData.SKINS[skinId] || GameData.SKINS.default;
    const g = new THREE.Group();

    const tier = skin.tier || 'green';
    const isHighTier = tier === 'purple' || tier === 'gold' || tier === 'red';
    const template = getCyberEmissiveMap(skin.emissive || 0x2cf4ff, tier);
    const cyberEmMap = tier === 'green' ? template : template.clone();

    const bodyM = new THREE.MeshStandardMaterial({
      color: skin.body,
      roughness: tier === 'red' || tier === 'gold' ? 0.16 : (tier === 'purple' ? 0.22 : 0.28),
      metalness: isHighTier ? 0.90 : 0.80,
      envMapIntensity: isHighTier ? 1.45 : 1.25,
      bumpMap: getBrushedGunTex(),
      bumpScale: 0.008,
      emissive: new THREE.Color(skin.emissive || 0x2cf4ff),
      emissiveMap: cyberEmMap,
      emissiveIntensity: tier === 'red' ? 1.15 : (tier === 'gold' ? 0.92 : (tier === 'purple' ? 0.68 : (tier === 'blue' ? 0.48 : 0.26)))
    });
    const accM = new THREE.MeshStandardMaterial({
      color: skin.accent,
      roughness: isHighTier ? 0.20 : 0.30,
      metalness: isHighTier ? 0.88 : 0.72,
      envMapIntensity: isHighTier ? 1.45 : 1.25,
      bumpMap: getBrushedGunTex(),
      bumpScale: 0.007
    });
    // Next-gen matte forged carbon-titanium composite with subtle cyber panel lines (zero brown wood!)
    const woodM = new THREE.MeshStandardMaterial({
      color: skinId === 'default' ? 0x182232 : (skin.wood || skin.accent),
      roughness: isHighTier ? 0.22 : 0.28,
      metalness: isHighTier ? 0.86 : 0.74,
      envMapIntensity: isHighTier ? 1.35 : 1.15,
      bumpMap: getBrushedGunTex(),
      bumpScale: 0.008,
      emissive: new THREE.Color(skin.emissive || 0x2cf4ff),
      emissiveMap: cyberEmMap,
      emissiveIntensity: isHighTier ? 0.85 : 0.45
    });
    const glowM = new THREE.MeshStandardMaterial({ color: skin.emissive || 0x2cf4ff, emissive: skin.emissive || 0x2cf4ff, emissiveIntensity: isHighTier ? 0.94 : 0.58, roughness: 0.25, metalness: 0.25 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x18202e, roughness: 0.44, metalness: 0.58, envMapIntensity: 0.95, bumpMap: getPolymerStippleTex(), bumpScale: 0.009 });
    const steelM = new THREE.MeshStandardMaterial({ color: 0xb6cae0, roughness: 0.17, metalness: 0.92, envMapIntensity: 1.40, bumpMap: getBrushedGunTex(), bumpScale: 0.004 });
    const brassGunM = new THREE.MeshStandardMaterial({ color: 0xdfb246, roughness: 0.22, metalness: 0.90, envMapIntensity: 1.40 });
    const innerDarkM = new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.92, metalness: 0.15, side: THREE.DoubleSide });
    const boreHoleM = new THREE.MeshBasicMaterial({ color: 0x020306, side: THREE.DoubleSide });
    const extMag = mods && mods.mag === 'extended';
    const mOptic = (mods && mods.optic) || 'none';
    let barrelEndZ = -0.74;

    // Helper: True open-ended hollow tube (NO sealed flat endcaps!) with dark matte interior wall
    function openTube(rTop, rBot, len, segs, matRef, x, y, z) {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, segs, 1, true), matRef);
      outer.rotation.x = Math.PI / 2;
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(0.002, rTop - 0.0028), Math.max(0.002, rBot - 0.0028), len + 0.001, segs, 1, true), innerDarkM);
      inner.rotation.x = Math.PI / 2;
      grp.add(outer, inner);
      return grp;
    }

    // Helper: UE5 Dual-Layer AR Coated Optical Glass + Machined 16-Seg Bezel + Precision Etched Tactical Stadia Reticle
    function addScopeGlassAndReticle(radius, y, zFront, zRear, tintHex = 0x2cf4ff) {
      const glassMat = new THREE.MeshBasicMaterial({ color: tintHex, transparent: true, opacity: 0.065, side: THREE.DoubleSide, depthWrite: false });
      const arCoatMat = new THREE.MeshBasicMaterial({ color: tintHex, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
      const frontGlass = new THREE.Mesh(new THREE.CircleGeometry(Math.max(0.004, radius - 0.002), 16), glassMat);
      frontGlass.position.set(0, y, zFront);
      const arRing = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.003, radius * 0.72), Math.max(0.004, radius - 0.0022), 16), arCoatMat);
      arRing.position.set(0, y, zFront + 0.0004);
      const rearGlass = new THREE.Mesh(new THREE.CircleGeometry(Math.max(0.004, radius * 0.80), 32), glassMat);
      rearGlass.position.set(0, y, zRear);
      // Smooth ultra-slim machined rim bezels at objective & ocular ends
      const frontRim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.0006, 0.0010, 8, 32), steelM);
      frontRim.position.set(0, y, zFront - 0.001);
      const rearRim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.90, 0.00125, 8, 32), darkM);
      rearRim.position.set(0, y, zRear + 0.001);
      // Hairline etched crosshair, BDC stadia ring & crisp pinpoint center dot
      const retMat = new THREE.MeshBasicMaterial({ color: tintHex, transparent: true, opacity: 0.82, depthWrite: false });
      const retZ = (zFront + zRear) * 0.5;
      const retH = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.02, 0.00065), retMat);
      retH.position.set(0, y, retZ);
      const retV = new THREE.Mesh(new THREE.PlaneGeometry(0.00065, radius * 1.02), retMat);
      retV.position.set(0, y, retZ);
      const retCircle = new THREE.Mesh(new THREE.RingGeometry(radius * 0.34, radius * 0.38, 16), retMat);
      retCircle.position.set(0, y, retZ + 0.0002);
      const retDot = new THREE.Mesh(new THREE.CircleGeometry(0.0012, 8), new THREE.MeshBasicMaterial({ color: 0xff2a55, side: THREE.DoubleSide }));
      retDot.position.set(0, y, retZ + 0.0005);
      g.add(frontGlass, arRing, rearGlass, frontRim, rearRim, retH, retV, retCircle, retDot);
    }

    // Helper: True hollow open gun muzzle bore (recessed pitch-black bore cavity + machined muzzle crown!)
    function addHollowMuzzleBore(y, zTip, outerR = 0.015) {
      const boreR = Math.max(0.006, outerR * 0.66);
      // Outer hollow muzzle crown ring
      const crown = new THREE.Mesh(new THREE.TorusGeometry(outerR * 0.86, Math.max(0.0024, outerR * 0.22), 6, 14), steelM);
      crown.position.set(0, y, zTip - 0.002);
      // Recessed hollow dark barrel tube extending inward
      const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(boreR, boreR, 0.045, 10, 1, true), boreHoleM);
      tunnel.rotation.x = Math.PI / 2;
      tunnel.position.set(0, y, zTip + 0.020);
      // Deep black bore opening disc right at the muzzle face (visually unmistakably open!)
      const hole = new THREE.Mesh(new THREE.CircleGeometry(boreR, 12), boreHoleM);
      hole.position.set(0, y, zTip - 0.0032);
      g.add(crown, tunnel, hole);
    }

    // ==================== CAD 2D-TO-3D SIDE-PROFILE EXTRUSION HELPERS (TRUE THROUGH-HOLES & CURVES!) ====================
    function extrudeSideProfile(buildFn, thicknessX, matRef, bev = 0.0028) {
      const s = new THREE.Shape();
      buildFn(s);
      const cb = Math.min(bev, thicknessX * 0.08);
      let geo = new THREE.ExtrudeGeometry(s, { depth: thicknessX, bevelEnabled: true, bevelThickness: cb, bevelSize: cb, bevelSegments: 1, curveSegments: 3 });
      geo.translate(0, 0, -thicknessX / 2);
      geo = indexAndSmoothExtrude(geo, 0.58);
      const m = new THREE.Mesh(geo, matRef);
      m.rotation.y = Math.PI / 2;
      return m;
    }

    function makeErgoGrip(matRef, zCenter = 0.035, yTop = -0.024) {
      const grp = new THREE.Group();
      const f = -zCenter;
      const gMesh = extrudeSideProfile(s => {
        s.moveTo(f + 0.022, yTop + 0.006);
        s.lineTo(f - 0.034, yTop + 0.012);
        s.quadraticCurveTo(f - 0.022, yTop - 0.018, f - 0.044, yTop - 0.068);
        s.quadraticCurveTo(f - 0.056, yTop - 0.098, f - 0.062, yTop - 0.122);
        s.lineTo(f - 0.014, yTop - 0.128);
        s.quadraticCurveTo(f - 0.006, yTop - 0.095, f + 0.004, yTop - 0.068);
        s.quadraticCurveTo(f - 0.001, yTop - 0.045, f + 0.014, yTop - 0.022);
        s.closePath();
      }, 0.030, matRef, 0.0035);
      grp.add(gMesh);
      grp.add(bevelBox(0.035, 0.066, 0.030, darkM, 0, yTop - 0.072, zCenter + 0.022, 0.003));
      const cap = bevelBox(0.034, 0.010, 0.052, steelM, 0, yTop - 0.127, zCenter + 0.038, 0.002);
      cap.rotation.x = 0.14;
      grp.add(cap);
      return grp;
    }

    function makeCTRStock(mainMat, padMat, zStart = 0.075) {
      const stGrp = new THREE.Group();
      const f0 = -zStart;
      stGrp.add(cyl(0.0175, 0.018, 0.24, 14, steelM, 0, 0.012, zStart + 0.11, Math.PI / 2));
      const body = extrudeSideProfile(s => {
        s.moveTo(f0 - 0.05, 0.032);
        s.lineTo(f0 - 0.245, 0.030);
        s.lineTo(f0 - 0.252, -0.094);
        s.lineTo(f0 - 0.215, -0.096);
        s.quadraticCurveTo(f0 - 0.135, -0.055, f0 - 0.055, -0.014);
        s.closePath();
        const hole = new THREE.Path();
        hole.moveTo(f0 - 0.105, 0.004);
        hole.lineTo(f0 - 0.215, 0.002);
        hole.lineTo(f0 - 0.215, -0.064);
        hole.closePath();
        s.holes.push(hole);
      }, 0.034, mainMat, 0.0032);
      stGrp.add(body);
      stGrp.add(cyl(0.023, 0.023, 0.18, 14, padMat, 0, 0.022, zStart + 0.155, Math.PI / 2));
      stGrp.add(bevelBox(0.040, 0.128, 0.018, padMat, 0, -0.032, zStart + 0.256, 0.005));
      stGrp.add(cyl(0.0085, 0.0085, 0.042, 10, steelM, 0, -0.012, zStart + 0.22, 0, Math.PI / 2));
      return stGrp;
    }

    function makeAKSculptedStock(stockMat, padMat, zStart = 0.075) {
      const stGrp = new THREE.Group();
      const f0 = -zStart;
      const body = extrudeSideProfile(s => {
        s.moveTo(f0, 0.024);
        s.lineTo(f0 - 0.045, 0.014);
        s.quadraticCurveTo(f0 - 0.16, 0.010, f0 - 0.265, 0.002);
        s.lineTo(f0 - 0.272, -0.095);
        s.quadraticCurveTo(f0 - 0.16, -0.068, f0, -0.026);
        s.closePath();
      }, 0.034, stockMat, 0.0038);
      stGrp.add(body);
      stGrp.add(bevelBox(0.038, 0.020, 0.14, padMat, 0, -0.024, zStart + 0.165, 0.003));
      stGrp.add(bevelBox(0.040, 0.102, 0.016, padMat, 0, -0.046, zStart + 0.276, 0.004));
      return stGrp;
    }

    function addReceiverDetails(zRec, zMag, recH = 0.074) {
      // Chamfered ejection port + brushed titanium bolt carrier + dust cover
      g.add(bevelBox(0.008, 0.020, 0.072, darkM, 0.023, 0.015, zRec - 0.01, 0.0015));
      g.add(cyl(0.0085, 0.0085, 0.064, 10, steelM, 0.022, 0.015, zRec - 0.01, Math.PI / 2));
      g.add(bevelBox(0.012, 0.018, 0.020, steelM, 0.026, 0.015, zRec + 0.036, 0.002));
      // Angled upper receiver cooling ribs (both sides)
      [-1, 1].forEach(s => {
        g.add(bevelBox(0.005, 0.010, 0.125, accM, s * 0.025, 0.026, zRec - 0.01, 0.0015));
      });
      // Magwell flared collar
      if (zMag !== null) {
        g.add(bevelBox(0.052, 0.026, 0.078, darkM, 0, -recH * 0.5 + 0.002, zMag, 0.004));
        g.add(bevelBox(0.055, 0.006, 0.082, steelM, 0, -recH * 0.5 - 0.009, zMag, 0.0015));
      }
      // Tactical trigger guard + curved trigger
      g.add(bevelBox(0.014, 0.004, 0.046, darkM, 0, -recH * 0.5 - 0.024, 0.008, 0.001));
      g.add(bevelBox(0.012, 0.024, 0.005, darkM, 0, -recH * 0.5 - 0.012, -0.014, 0.001));
      const trig = bevelBox(0.0045, 0.020, 0.006, steelM, 0, -recH * 0.5 - 0.009, 0.010, 0.001);
      trig.rotation.x = 0.28;
      g.add(trig);
      // Fire selector + cross pins
      const selL = bevelBox(0.054, 0.007, 0.024, steelM, 0, -0.012, 0.025, 0.0015);
      selL.rotation.x = -0.35;
      g.add(selL);
      g.add(cyl(0.0055, 0.0055, 0.052, 10, steelM, 0, -0.010, zRec - 0.04, 0, Math.PI / 2));
      // Subtle sci-fi rear telemetry ammo-bar (visible in first-person!)
      g.add(bevelBox(0.026, 0.011, 0.006, darkM, 0, 0.028, 0.072, 0.0015));
      g.add(bevelBox(0.020, 0.0045, 0.004, glowM, 0, 0.028, 0.075, 0.0008));
      // Crisp side energy accent channel
      g.add(bevelBox(0.050, 0.004, 0.145, glowM, 0, 0.024, zRec - 0.02, 0.001));
    }

    function addVentHandguard(zRear, zFront, radius, hgMat) {
      const len = Math.abs(zFront - zRear);
      const zMid = (zRear + zFront) * 0.5;
      const shroud = cyl(radius, radius, len, 8, hgMat, 0, 0.008, zMid, Math.PI / 2);
      shroud.rotation.z = Math.PI / 8;
      g.add(shroud);
      g.add(cyl(0.007, 0.007, len * 0.94, 8, steelM, 0, 0.022, zMid, Math.PI / 2));
      // Precision M-LOK cooling vent slots
      const slots = Math.max(2, Math.floor(len / 0.064));
      for (let i = 0; i < slots; i++) {
        const sz = zRear - 0.040 - i * ((len - 0.06) / slots);
        g.add(bevelBox(radius * 2.04, 0.009, 0.036, darkM, 0, 0.008, sz, 0.0015));
        g.add(bevelBox(radius * 1.98, 0.004, 0.028, steelM, 0, -0.008, sz, 0.001));
      }
      // Compact side-mounted tactical PEQ laser box on right rail
      g.add(bevelBox(0.022, 0.018, 0.066, darkM, radius + 0.009, 0.014, zFront + 0.065, 0.003));
      g.add(cyl(0.0042, 0.0042, 0.008, 8, glowM, radius + 0.011, 0.014, zFront + 0.030, Math.PI / 2));
      // Flip-up tactical front iron sight post (hidden when an optic mod is mounted so sight picture stays unobstructed!)
      if (mOptic === 'none') {
        g.add(bevelBox(0.016, 0.022, 0.014, darkM, 0, 0.018 + radius, zFront + 0.022, 0.002));
        g.add(bevelBox(0.0035, 0.012, 0.004, glowM, 0, 0.026 + radius, zFront + 0.022, 0.0008));
      }
      addTopRail(g, zRear - 0.01, zFront + 0.01, 0.008 + radius, darkM);
    }

    const shapeId = WEAPON_FALLBACK_SHAPE[weaponId] || weaponId;
    const isDefaultSk = (skinId === 'default');
    const cBody = new THREE.Color(skin.body);
    const cAcc = new THREE.Color(skin.accent);
    const cGlow = new THREE.Color(skin.emissive || 0x2cf4ff);
    // 重複套用也只以原色計算一次
    const dimTrim = (m, k) => {
      if (!m.userData.trimBase) m.userData.trimBase = m.color.clone();
      m.color.copy(m.userData.trimBase).multiplyScalar(k);
    };
    // 槍身與配件 GLB 共用同一套材質命名，塗裝一併套用。
    const tintGlb = root => root.traverse(o => {
        if (!o.isMesh || !o.material) return;
        const mn = o.material.name || '';
        if (mn.includes('Mat_Wep_Body')) {
          if (!isDefaultSk) {
            o.material.color.lerp(cBody, 0.85);
            if (isHighTier) { o.material.metalness = 0.88; o.material.roughness = 0.28; } // Build 246：金屬區間 0.26~0.44
          }
          if (o.material.emissiveMap) {
            o.material.emissive.copy(isDefaultSk ? new THREE.Color(0xffffff) : cGlow);
            o.material.emissiveIntensity = isDefaultSk ? 1.35 : (tier === 'red' ? 1.85 : 1.50);
          }
        } else if (!isDefaultSk && mn.includes('Mat_Wep_Accent')) {
          o.material.color.lerp(cAcc, 0.88);
        } else if (mn.includes('Mat_Wep_Wood')) {
          // 保留碳纖維織紋，沿用舊材質識別字讓造型繼續生效。
          if (!isDefaultSk) o.material.color.copy(cAcc).lerp(cBody, 0.35);
        } else if (mn === 'Mat_Wep_Prism') {
          // 遊戲的精簡載入器未處理 GLB 透明混合，只套用於頂置能量窗。
          o.material.transparent = true;
          o.material.opacity = 0.27;
          o.material.depthWrite = false;
          o.material.side = THREE.FrontSide;
        } else if (mn.includes('Mat_Wep_Glow')) {
          if (!isDefaultSk) o.material.color.copy(cGlow);
          if (o.material.emissive) {
            if (!isDefaultSk) o.material.emissive.copy(cGlow);
            o.material.emissiveIntensity = tier === 'red' ? 1.15 : (tier === 'gold' ? 0.95 : 0.72);
          }
          dimTrim(o.material, 0.62);
        } else if (/Mat_Wep_(Pulse|Signal)/.test(mn)) {
          // 大面积的荧光件只当点缀：压低自发光，底色也收暗
          o.material.emissiveIntensity = tier === 'red' ? 0.85 : (tier === 'gold' ? 0.6 : 0.34);
          dimTrim(o.material, 0.36);
        }
        weaponSurface(o.material, mn, isDefaultSk);
    });

    const missingAssets = [];
    const partClone = id => {
      if (!id || id === 'none' || !window.GameGLB?.ensurePartLoaded) return null;
      const clone = GameGLB.getRawClone('part_' + id);
      if (!clone) { missingAssets.push(GameGLB.ensurePartLoaded(id)); return null; }
      tintGlb(clone);
      if (id === 'transparent_45') clone.traverse(o => {
        if (o.isMesh && (o.material.name || '').includes('Mat_Wep_Accent')) {
          o.material.transparent = true;
          o.material.opacity = 0.42;
          o.material.depthWrite = false;
        }
      });
      return clone;
    };
    const blenderGun = (window.GameGLB && GameGLB.getRawClone) ? GameGLB.getRawClone('builtin_weapon_' + weaponId) : null;
    if (!blenderGun && window.GameGLB?.ensureWeaponLoaded) missingAssets.push(GameGLB.ensureWeaponLoaded(weaponId));
    if (blenderGun) {
      blenderGun.traverse(o => {
        // GLB 載入器把名稱放在群組上，子網格本身可能沒有名稱。
        if (mOptic !== 'none' && weaponId !== 'm24' && weaponId !== 'stygian' && /^Sight_/i.test(o.name)) o.visible = false;
      });
      tintGlb(blenderGun);
      g.add(blenderGun);
      // 新外殼已內建準星座、發光條和側面讀數，不再疊加固定座標的舊裝飾。
      g.userData.isBlenderWeapon = true;
    } else if (shapeId === 'revolver357') {
      g.add(extrudeSideProfile(s => {
        s.moveTo(-0.08, 0.038);
        s.lineTo(0.13, 0.038);
        s.lineTo(0.13, -0.036);
        s.lineTo(0.02, -0.038);
        s.quadraticCurveTo(-0.04, -0.042, -0.065, -0.015);
        s.closePath();
      }, 0.034, bodyM, 0.003));
      g.add(cyl(0.034, 0.034, 0.096, 18, steelM, 0, 0.008, -0.068, Math.PI / 2));
      for (let c = 0; c < 6; c++) {
        const ca = (c / 6) * Math.PI * 2;
        g.add(cyl(0.007, 0.007, 0.099, 10, darkM, Math.cos(ca) * 0.019, 0.008 + Math.sin(ca) * 0.019, -0.068, Math.PI / 2));
      }
      g.add(cyl(0.013, 0.015, 0.32, 16, steelM, 0, 0.026, -0.28, Math.PI / 2));
      g.add(bevelBox(0.022, 0.014, 0.30, bodyM, 0, 0.040, -0.28, 0.003));
      for (let v = 0; v < 4; v++) g.add(bevelBox(0.024, 0.006, 0.034, darkM, 0, 0.039, -0.17 - v * 0.062, 0.001));
      g.add(bevelBox(0.024, 0.026, 0.28, accM, 0, 0.004, -0.26, 0.005));
      const hammer = bevelBox(0.010, 0.028, 0.024, steelM, 0, 0.042, 0.078, 0.002);
      hammer.rotation.x = -0.45;
      g.add(hammer);
      g.add(bevelBox(0.005, 0.014, 0.022, glowM, 0, 0.052, -0.425, 0.001));
      g.add(extrudeSideProfile(s => {
        s.moveTo(-0.02, -0.012);
        s.quadraticCurveTo(-0.075, -0.010, -0.095, -0.065);
        s.quadraticCurveTo(-0.112, -0.115, -0.115, -0.152);
        s.lineTo(-0.052, -0.158);
        s.quadraticCurveTo(-0.038, -0.105, -0.018, -0.038);
        s.closePath();
      }, 0.034, woodM, 0.005));
      addCleanTrigger(g, -0.01, darkM, steelM);
      barrelEndZ = -0.46;
    } else if (shapeId === 'mp5') {
      g.add(bevelBox(0.042, 0.064, 0.32, bodyM, 0, -0.004, -0.09, 0.008));
      g.add(cyl(0.022, 0.022, 0.32, 16, bodyM, 0, 0.024, -0.09, Math.PI / 2));
      g.add(cyl(0.014, 0.015, 0.25, 14, accM, 0, 0.036, -0.23, Math.PI / 2));
      g.add(cyl(0.0045, 0.0045, 0.028, 8, steelM, -0.022, 0.038, -0.32, 0, Math.PI / 2));
      addReceiverDetails(-0.08, -0.20, 0.064);
      g.add(cyl(0.026, 0.022, 0.20, 16, darkM, 0, -0.002, -0.32, Math.PI / 2));
      addTopRail(g, 0.04, -0.25, 0.045, darkM);
      g.add(cyl(0.011, 0.011, 0.16, 12, steelM, 0, 0.010, -0.45, Math.PI / 2));
      if (mOptic === 'none') {
        g.add(cyl(0.014, 0.014, 0.022, 12, darkM, 0, 0.010, -0.43, Math.PI / 2));
        g.add(bevelBox(0.014, 0.022, 0.016, darkM, 0, 0.022, -0.43, 0.0015));
        const hood = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.003, 8, 18), darkM);
        hood.position.set(0, 0.040, -0.43);
        g.add(hood);
        g.add(bevelBox(0.004, 0.009, 0.008, glowM, 0, 0.040, -0.43, 0.0005));
      }
      g.add(cyl(0.014, 0.014, 0.022, 12, darkM, 0, 0.036, 0.04));
      const mp5Mag = extrudeSideProfile(s => {
        const ml = extMag ? 0.24 : 0.18, mc = 0.038;
        s.moveTo(0.18, 0.02); s.lineTo(0.216, 0.02);
        s.quadraticCurveTo(0.216 + mc * 0.45, -ml * 0.55, 0.216 + mc, -ml);
        s.lineTo(0.18 + mc, -ml);
        s.quadraticCurveTo(0.18 + mc * 0.45, -ml * 0.55, 0.18, 0.02);
        s.closePath();
      }, 0.021, darkM, 0.0025);
      mp5Mag.name = 'baseMag';
      g.add(mp5Mag);
      g.userData.magWell = { y: -0.018, z: -0.20, rotX: -0.18, hasMag: true };
      g.add(makeErgoGrip(darkM, 0.035, -0.022));
      g.add(cyl(0.0055, 0.0055, 0.23, 8, steelM, 0.022, 0.006, 0.18, Math.PI / 2));
      g.add(cyl(0.0055, 0.0055, 0.23, 8, steelM, -0.022, 0.006, 0.18, Math.PI / 2));
      g.add(extrudeSideProfile(s => {
        s.moveTo(-0.275, 0.032); s.lineTo(-0.305, 0.030);
        s.lineTo(-0.312, -0.078); s.lineTo(-0.285, -0.075);
        s.quadraticCurveTo(-0.282, -0.02, -0.275, 0.032); s.closePath();
      }, 0.038, darkM, 0.003));
      addCleanTrigger(g, -0.03, darkM, steelM);
      barrelEndZ = -0.53;
    } else if (shapeId === 'm870') {
      g.add(bevelBox(0.046, 0.074, 0.31, bodyM, 0, 0, -0.08, 0.008));
      g.add(cyl(0.022, 0.022, 0.31, 14, bodyM, 0, 0.026, -0.08, Math.PI / 2));
      addReceiverDetails(-0.08, null, 0.074);
      const shellRed = new THREE.MeshStandardMaterial({ color: 0xd92638, roughness: 0.38, metalness: 0.2 });
      g.add(bevelBox(0.008, 0.048, 0.13, darkM, -0.026, 0.002, -0.09, 0.002));
      for (let sh = 0; sh < 4; sh++) {
        const sz = -0.042 - sh * 0.031;
        g.add(cyl(0.0075, 0.0075, 0.042, 10, shellRed, -0.032, 0.004, sz));
        g.add(cyl(0.0080, 0.0080, 0.014, 10, brassGunM, -0.032, -0.018, sz));
      }
      g.add(cyl(0.015, 0.016, 0.56, 16, steelM, 0, 0.024, -0.52, Math.PI / 2));
      g.add(cyl(0.018, 0.018, 0.34, 12, darkM, 0, 0.027, -0.41, Math.PI / 2));
      g.add(cyl(0.013, 0.013, 0.49, 14, accM, 0, -0.012, -0.48, Math.PI / 2));
      g.add(bevelBox(0.028, 0.052, 0.024, steelM, 0, 0.006, -0.68, 0.003));
      g.add(cyl(0.027, 0.026, 0.22, 16, woodM, 0, -0.012, -0.41, Math.PI / 2));
      for (let r = 0; r < 6; r++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0025, 6, 16), darkM);
        rib.position.set(0, -0.012, -0.32 - r * 0.034);
        g.add(rib);
      }
      g.add(bevelBox(0.006, 0.014, 0.020, glowM, 0, 0.044, -0.78, 0.001));
      addTopRail(g, 0.05, -0.22, 0.047, darkM);
      g.add(extrudeSideProfile(s => {
        s.moveTo(-0.07, 0.026);
        s.quadraticCurveTo(-0.11, -0.005, -0.14, 0.002);
        s.lineTo(-0.345, -0.012);
        s.lineTo(-0.355, -0.112);
        s.quadraticCurveTo(-0.22, -0.088, -0.13, -0.068);
        s.quadraticCurveTo(-0.105, -0.095, -0.085, -0.098);
        s.quadraticCurveTo(-0.062, -0.055, -0.07, -0.025);
        s.closePath();
      }, 0.036, woodM, 0.004));
      g.add(bevelBox(0.042, 0.104, 0.018, darkM, 0, -0.062, 0.358, 0.004));
      addCleanTrigger(g, 0.01, darkM, steelM);
      barrelEndZ = -0.80;
    } else if (shapeId === 'm24') {
      g.add(bevelBox(0.046, 0.068, 0.48, bodyM, 0, 0, -0.14, 0.007));
      addReceiverDetails(-0.06, -0.14, 0.068);
      g.add(cyl(0.012, 0.017, 0.64, 16, steelM, 0, 0.020, -0.66, Math.PI / 2));
      g.add(bevelBox(0.032, 0.024, 0.076, darkM, 0, 0.020, -1.00, 0.003));
      [-1, 1].forEach(s => {
        g.add(cyl(0.005, 0.0045, 0.19, 8, darkM, s * 0.028, -0.032, -0.45, Math.PI / 2 - 0.12, 0, s * 0.14));
      });
      g.add(cyl(0.005, 0.005, 0.048, 8, steelM, 0.032, 0.014, 0.01, 0, Math.PI / 2));
      g.add(sphere(0.011, darkM, 0.056, 0.008, 0.01));
      addTopRail(g, 0.05, -0.36, 0.038, darkM);
      g.add(extrudeSideProfile(s => {
        s.moveTo(-0.08, 0.024);
        s.lineTo(-0.375, 0.018);
        s.lineTo(-0.382, -0.105);
        s.lineTo(-0.275, -0.105);
        s.lineTo(-0.235, -0.078);
        s.lineTo(-0.115, -0.118);
        s.lineTo(-0.075, -0.118);
        s.lineTo(-0.065, -0.028);
        s.closePath();
        const th = new THREE.Path();
        th.moveTo(-0.122, -0.015);
        th.lineTo(-0.215, -0.015);
        th.lineTo(-0.215, -0.062);
        th.lineTo(-0.122, -0.082);
        th.closePath();
        s.holes.push(th);
      }, 0.036, accM, 0.0035));
      g.add(cyl(0.0045, 0.0045, 0.032, 8, steelM, 0, 0.030, 0.20));
      g.add(cyl(0.0045, 0.0045, 0.032, 8, steelM, 0, 0.030, 0.30));
      g.add(bevelBox(0.040, 0.024, 0.16, darkM, 0, 0.042, 0.25, 0.006));
      g.add(bevelBox(0.042, 0.118, 0.020, darkM, 0, -0.044, 0.388, 0.004));
      const m24Mag = bevelBox(0.030, extMag ? 0.14 : 0.085, 0.078, darkM, 0, -0.068, -0.14, 0.004);
      m24Mag.name = 'baseMag';
      g.add(m24Mag);
      g.userData.magWell = { y: -0.032, z: -0.14, rotX: 0, hasMag: true };
      g.add(bevelBox(0.026, 0.036, 0.018, darkM, 0, 0.062, -0.06, 0.002));
      g.add(bevelBox(0.026, 0.036, 0.018, darkM, 0, 0.062, -0.22, 0.002));
      // True open hollow sniper scope tube + flared objective & ocular + see-through coated lenses!
      g.add(openTube(0.019, 0.019, 0.29, 16, darkM, 0, 0.094, -0.15));
      g.add(cyl(0.011, 0.011, 0.022, 12, steelM, 0, 0.116, -0.14));
      g.add(openTube(0.031, 0.019, 0.10, 16, accM, 0, 0.094, -0.335));
      g.add(openTube(0.019, 0.025, 0.08, 16, accM, 0, 0.094, 0.025));
      addScopeGlassAndReticle(0.030, 0.094, -0.382, 0.062, skin.emissive || 0x2cf4ff);
      addCleanTrigger(g, -0.01, darkM, steelM);
      barrelEndZ = -1.04;
    } else if (shapeId === 'm4a1') {
      g.add(bevelBox(0.044, 0.046, 0.28, bodyM, 0, 0.016, -0.08, 0.006));
      g.add(bevelBox(0.042, 0.042, 0.24, accM, 0, -0.022, -0.07, 0.006));
      g.add(bevelBox(0.026, 0.014, 0.045, steelM, 0, 0.038, 0.055, 0.002));
      addReceiverDetails(-0.08, -0.17, 0.078);
      addVentHandguard(-0.22, -0.52, 0.026, bodyM);
      addTopRail(g, 0.06, -0.22, 0.042, darkM);
      g.add(cyl(0.011, 0.012, 0.24, 14, steelM, 0, 0.010, -0.62, Math.PI / 2));
      g.add(cyl(0.015, 0.014, 0.056, 10, darkM, 0, 0.010, -0.74, Math.PI / 2));
      if (mOptic === 'none') {
        g.add(bevelBox(0.024, 0.024, 0.022, darkM, 0, 0.054, 0.04, 0.002));
        g.add(bevelBox(0.022, 0.028, 0.024, darkM, 0, 0.048, -0.50, 0.002));
        g.add(bevelBox(0.004, 0.009, 0.008, glowM, 0, 0.060, -0.50, 0.0005));
      }
      const m4MagGrp = new THREE.Group(); m4MagGrp.name = 'baseMag';
      const m4Len = extMag ? 0.24 : 0.175, m4Curve = 0.032;
      m4MagGrp.add(extrudeSideProfile(s => {
        s.moveTo(0.142, 0.015); s.lineTo(0.198, 0.015);
        s.quadraticCurveTo(0.198 + m4Curve * 0.45, -m4Len * 0.55, 0.198 + m4Curve, -m4Len);
        s.lineTo(0.142 + m4Curve, -m4Len);
        s.quadraticCurveTo(0.142 + m4Curve * 0.45, -m4Len * 0.55, 0.142, 0.015);
        s.closePath();
      }, 0.026, darkM, 0.0028));
      m4MagGrp.add(bevelBox(0.029, 0.075, 0.016, brassGunM, 0, -0.09, -0.178, 0.002));
      g.add(m4MagGrp);
      g.userData.magWell = { y: -0.036, z: -0.17, rotX: -0.10, hasMag: true };
      g.add(makeErgoGrip(darkM, 0.035, -0.026));
      g.add(makeCTRStock(accM, darkM, 0.068));
      addCleanTrigger(g, -0.03, darkM, steelM);
      barrelEndZ = -0.77;
    } else if (shapeId === 'vector') {
      g.add(bevelBox(0.044, 0.062, 0.30, bodyM, 0, 0.018, -0.11, 0.006));
      g.add(extrudeSideProfile(s => {
        s.moveTo(0.14, 0.015); s.lineTo(0.31, 0.015);
        s.lineTo(0.28, -0.115); s.lineTo(0.17, -0.105); s.closePath();
      }, 0.045, accM, 0.004));
      addReceiverDetails(-0.10, null, 0.062);
      addTopRail(g, 0.04, -0.38, 0.052, darkM);
      g.add(bevelBox(0.042, 0.052, 0.15, darkM, 0, 0.010, -0.35, 0.005));
      g.add(cyl(0.012, 0.013, 0.18, 14, steelM, 0, -0.016, -0.45, Math.PI / 2));
      g.add(bevelBox(0.030, 0.036, 0.055, darkM, 0, -0.016, -0.55, 0.004));
      const vMag = new THREE.Group(); vMag.name = 'baseMag';
      const vBody = bevelBox(0.024, extMag ? 0.28 : 0.21, 0.034, darkM, 0, extMag ? -0.155 : -0.120, -0.235, 0.004);
      vBody.rotation.x = -0.22;
      const vFoot = bevelBox(0.028, 0.016, 0.042, steelM, 0, extMag ? -0.282 : -0.218, -0.265, 0.003);
      vFoot.rotation.x = -0.22;
      vMag.add(vBody, vFoot);
      g.add(vMag);
      g.userData.magWell = { y: -0.032, z: -0.22, rotX: -0.22, hasMag: true };
      g.add(makeErgoGrip(darkM, 0.03, -0.016));
      g.add(extrudeSideProfile(s => {
        s.moveTo(-0.04, 0.038); s.lineTo(-0.305, 0.032);
        s.lineTo(-0.312, -0.075); s.lineTo(-0.282, -0.075);
        s.lineTo(-0.04, -0.005); s.closePath();
        const vh = new THREE.Path();
        vh.moveTo(-0.085, 0.020); vh.lineTo(-0.275, 0.016); vh.lineTo(-0.275, -0.042); vh.closePath();
        s.holes.push(vh);
      }, 0.030, darkM, 0.003));
      addCleanTrigger(g, -0.04, darkM, steelM);
      barrelEndZ = -0.57;
    } else if (shapeId === 'p90') {
      const p90Body = extrudeSideProfile(s => {
        s.moveTo(-0.185, 0.024);
        s.lineTo(0.145, 0.024);
        s.lineTo(0.245, 0.016);
        s.lineTo(0.255, -0.045);
        s.quadraticCurveTo(0.225, -0.125, 0.165, -0.128);
        s.lineTo(-0.185, -0.125);
        s.closePath();
        const h1 = new THREE.Path();
        h1.moveTo(-0.125, -0.022); h1.lineTo(0.035, -0.022);
        h1.lineTo(0.025, -0.098); h1.lineTo(-0.125, -0.098); h1.closePath();
        const h2 = new THREE.Path();
        h2.moveTo(0.085, -0.026); h2.lineTo(0.185, -0.026);
        h2.lineTo(0.172, -0.095); h2.lineTo(0.085, -0.095); h2.closePath();
        s.holes.push(h1, h2);
      }, 0.044, bodyM, 0.0045);
      g.add(p90Body);
      g.add(extrudeSideProfile(s => {
        s.moveTo(0.10, 0.024); s.lineTo(0.13, 0.072);
        s.lineTo(0.245, 0.072); s.lineTo(0.255, 0.016); s.closePath();
      }, 0.042, accM, 0.003));
      addTopRail(g, -0.10, -0.245, 0.075, darkM);
      const pMag = new THREE.Group(); pMag.name = 'baseMag';
      const pShell = bevelBox(0.042, 0.026, 0.28, new THREE.MeshStandardMaterial({ color: 0x26384d, transparent: true, opacity: 0.50, roughness: 0.16, metalness: 0.15 }), 0, 0.038, 0.02, 0.004);
      pMag.add(pShell);
      for (let b = 0; b < 9; b++) {
        pMag.add(cyl(0.0045, 0.0045, 0.034, 8, brassGunM, 0, 0.038, -0.10 + b * 0.028, 0, 0, Math.PI / 2));
      }
      g.add(pMag);
      g.userData.magWell = { y: 0.038, z: 0.02, rotX: 0, hasMag: false };
      g.add(bevelBox(0.048, 0.148, 0.024, darkM, 0, -0.050, 0.192, 0.005));
      g.add(cyl(0.013, 0.013, 0.14, 12, steelM, 0, 0.004, -0.32, Math.PI / 2));
      g.add(cyl(0.018, 0.016, 0.048, 10, darkM, 0, 0.004, -0.40, Math.PI / 2));
      barrelEndZ = -0.43;
    } else if (shapeId === 'scar') {
      g.add(bevelBox(0.048, 0.056, 0.44, bodyM, 0, 0.018, -0.15, 0.006));
      g.add(bevelBox(0.044, 0.044, 0.25, accM, 0, -0.026, -0.06, 0.005));
      addReceiverDetails(-0.08, -0.17, 0.082);
      for (let v = 0; v < 4; v++) g.add(bevelBox(0.051, 0.009, 0.032, darkM, 0, 0.016, -0.24 - v * 0.038, 0.001));
      addTopRail(g, 0.07, -0.37, 0.049, darkM);
      g.add(cyl(0.0055, 0.0055, 0.036, 8, steelM, 0.034, 0.024, -0.21, 0, Math.PI / 2));
      g.add(cyl(0.013, 0.014, 0.34, 14, steelM, 0, 0.012, -0.50, Math.PI / 2));
      g.add(bevelBox(0.022, 0.036, 0.034, darkM, 0, 0.032, -0.42, 0.003));
      g.add(cyl(0.018, 0.017, 0.056, 10, darkM, 0, 0.012, -0.69, Math.PI / 2));
      const sMag = new THREE.Group(); sMag.name = 'baseMag';
      sMag.add(bevelBox(0.030, extMag ? 0.25 : 0.185, 0.068, accM, 0, extMag ? -0.15 : -0.115, -0.17, 0.004));
      for (let r = 0; r < 3; r++) sMag.add(bevelBox(0.033, 0.008, 0.058, darkM, 0, -0.075 - r * 0.042, -0.17, 0.001));
      sMag.add(bevelBox(0.034, 0.016, 0.074, steelM, 0, extMag ? -0.275 : -0.205, -0.17, 0.003));
      g.add(sMag);
      g.userData.magWell = { y: -0.042, z: -0.17, rotX: -0.04, hasMag: true };
      g.add(makeErgoGrip(darkM, 0.035, -0.028));
      g.add(extrudeSideProfile(s => {
        s.moveTo(-0.07, 0.038); s.lineTo(-0.22, 0.048); s.lineTo(-0.325, 0.036);
        s.lineTo(-0.332, -0.096); s.lineTo(-0.275, -0.096);
        s.quadraticCurveTo(-0.24, -0.038, -0.07, -0.022); s.closePath();
      }, 0.040, bodyM, 0.0038));
      g.add(bevelBox(0.044, 0.024, 0.14, accM, 0, 0.046, 0.19, 0.005));
      g.add(bevelBox(0.044, 0.132, 0.020, darkM, 0, -0.030, 0.336, 0.004));
      addCleanTrigger(g, -0.03, darkM, steelM);
      barrelEndZ = -0.72;
    } else if (shapeId === 'm249') {
      g.add(bevelBox(0.064, 0.092, 0.42, bodyM, 0, 0.008, -0.12, 0.006));
      g.add(bevelBox(0.058, 0.028, 0.26, accM, 0, 0.062, -0.08, 0.005));
      addTopRail(g, 0.04, -0.20, 0.078, darkM);
      g.add(cyl(0.007, 0.007, 0.085, 10, darkM, 0.046, 0.068, -0.26, 0, 0, -0.55));
      [-1, 1].forEach(s => g.add(cyl(0.0055, 0.005, 0.24, 8, steelM, s * 0.034, -0.042, -0.44, Math.PI / 2 - 0.08)));
      g.add(bevelBox(0.054, 0.052, 0.28, darkM, 0, 0.004, -0.44, 0.007));
      for (let v = 0; v < 5; v++) {
        g.add(cyl(0.006, 0.006, 0.06, 8, steelM, 0, 0.016, -0.34 - v * 0.048, 0, 0, Math.PI / 2));
      }
      g.add(cyl(0.015, 0.016, 0.36, 14, steelM, 0, 0.008, -0.62, Math.PI / 2));
      g.add(cyl(0.012, 0.012, 0.26, 10, darkM, 0, -0.024, -0.48, Math.PI / 2));
      g.add(cyl(0.020, 0.018, 0.058, 10, darkM, 0, 0.008, -0.82, Math.PI / 2));
      const bMag = new THREE.Group(); bMag.name = 'baseMag';
      bMag.add(bevelBox(0.118, 0.145, 0.11, new THREE.MeshStandardMaterial({ color: 0x28422e, roughness: 0.45, metalness: 0.35 }), 0, -0.115, -0.16, 0.010));
      bMag.add(bevelBox(0.122, 0.022, 0.115, darkM, 0, -0.048, -0.16, 0.004));
      for (let r = 0; r < 5; r++) {
        bMag.add(cyl(0.0052, 0.0052, 0.044, 8, brassGunM, -0.056 + r * 0.003, -0.036 + r * 0.015, -0.16, Math.PI / 2));
      }
      g.add(bMag);
      g.userData.magWell = { y: -0.045, z: -0.16, rotX: 0, hasMag: true };
      g.add(makeErgoGrip(darkM, 0.05, -0.032));
      g.add(extrudeSideProfile(s => {
        s.moveTo(-0.09, 0.035); s.lineTo(-0.345, 0.025);
        s.lineTo(-0.355, -0.095); s.lineTo(-0.275, -0.098);
        s.quadraticCurveTo(-0.18, -0.045, -0.09, -0.032); s.closePath();
      }, 0.044, darkM, 0.004));
      g.add(bevelBox(0.050, 0.122, 0.022, steelM, 0, -0.034, 0.358, 0.004));
      addCleanTrigger(g, -0.02, darkM, steelM);
      barrelEndZ = -0.84;
    } else {
      g.add(bevelBox(0.044, 0.064, 0.34, bodyM, 0, -0.004, -0.09, 0.008));
      g.add(cyl(0.0215, 0.022, 0.32, 16, accM, 0, 0.030, -0.09, Math.PI / 2));
      for (let r = 0; r < 3; r++) g.add(bevelBox(0.046, 0.018, 0.008, bodyM, 0, 0.018, -0.02 - r * 0.065, 0.001));
      g.add(cyl(0.0055, 0.0055, 0.032, 8, steelM, 0.029, 0.020, -0.10, 0, Math.PI / 2));
      addReceiverDetails(-0.09, -0.175, 0.064);
      addTopRail(g, 0.04, -0.23, 0.052, darkM);
      g.add(cyl(0.025, 0.023, 0.22, 16, woodM, 0, -0.004, -0.37, Math.PI / 2));
      g.add(bevelBox(0.052, 0.012, 0.16, darkM, 0, 0.006, -0.37, 0.002));
      g.add(cyl(0.016, 0.016, 0.19, 14, accM, 0, 0.032, -0.37, Math.PI / 2));
      g.add(cyl(0.010, 0.010, 0.23, 10, steelM, 0, 0.032, -0.39, Math.PI / 2));
      g.add(bevelBox(0.022, 0.038, 0.030, darkM, 0, 0.022, -0.49, 0.003));
      g.add(cyl(0.011, 0.012, 0.28, 14, steelM, 0, 0.008, -0.60, Math.PI / 2));
      g.add(cyl(0.006, 0.006, 0.24, 8, darkM, 0, -0.006, -0.58, Math.PI / 2));
      g.add(extrudeSideProfile(s => {
        s.moveTo(0.665, 0.008); s.lineTo(0.705, 0.008);
        s.lineTo(0.698, 0.054); s.lineTo(0.684, 0.054); s.closePath();
      }, 0.014, darkM, 0.0015));
      g.add(bevelBox(0.004, 0.009, 0.008, glowM, 0, 0.050, -0.692, 0.0005));
      g.add(cyl(0.015, 0.014, 0.052, 12, darkM, 0, 0.008, -0.74, Math.PI / 2));
      const akMagShape = new THREE.Shape();
      const akLen = extMag ? 0.275 : 0.215;
      const akCurve = extMag ? 0.082 : 0.056;
      akMagShape.moveTo(-0.028, 0.048);
      akMagShape.lineTo(0.028, 0.048);
      akMagShape.lineTo(0.028, 0);
      akMagShape.quadraticCurveTo(0.028 + akCurve * 0.45, -akLen * 0.55, 0.028 + akCurve, -akLen);
      akMagShape.lineTo(-0.028 + akCurve, -akLen);
      akMagShape.quadraticCurveTo(-0.028 + akCurve * 0.45, -akLen * 0.55, -0.028, 0);
      akMagShape.closePath();
      const akMagGeo = new THREE.ExtrudeGeometry(akMagShape, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 3, curveSegments: 8 });
      akMagGeo.translate(0, 0, -0.013);
      const akMagMesh = new THREE.Mesh(akMagGeo, accM);
      akMagMesh.rotation.y = Math.PI / 2;
      const akMagGrp = new THREE.Group();
      akMagGrp.name = 'baseMag';
      akMagGrp.position.set(0, -0.026, -0.175);
      akMagGrp.add(akMagMesh);
      for (let r = 1; r <= 3; r++) {
        const frac = r / 4;
        akMagGrp.add(bevelBox(0.032, 0.007, 0.059, darkM, 0, -akLen * frac, -akCurve * frac * frac, 0.0018));
      }
      const akFloor = bevelBox(0.034, 0.014, 0.066, steelM, 0, -akLen - 0.005, -akCurve, 0.0025);
      akFloor.rotation.x = -Math.atan2(akCurve, akLen);
      akMagGrp.add(akFloor);
      g.add(akMagGrp);
      g.userData.magWell = { y: -0.026, z: -0.175, rotX: -0.14, hasMag: true };
      g.add(makeErgoGrip(woodM, 0.03, -0.024));
      g.add(makeAKSculptedStock(woodM, darkM, 0.072));
      addCleanTrigger(g, -0.03, darkM, steelM);
      barrelEndZ = -0.76;
    }

    // ==================== CALIBRATED SCI-FI RAIL MOUNTS & 7-SLOT GUNSMITH ATTACHMENTS ====================
    const mMuzzle = (mods && mods.muzzle) || 'none';
    const mBarrel = (mods && mods.barrel) || 'none';
    const mRail   = (mods && mods.rail)   || 'none';
    const mGrip   = (mods && mods.grip)   || 'none';
    const mMag    = (mods && mods.mag)    || 'none';
    const mStock  = (mods && mods.stock)  || 'none';
    const isPistol = isPistolWeapon(weaponId);
    const isBlender = !!g.userData.isBlenderWeapon;

    // Exact per-weapon mount coordinates calibrated directly from Blender GLB + procedural mesh bounds (zero floating!)
    const WEAPON_MOUNTS = {
      ak47:        { railTopY: 0.065, opticZ: -0.05, hgZ: -0.31,  hgLen: 0.20,  hgHalfX: 0.023, hgTopY: 0.032, hgBotY: -0.020, barrelY: 0.022, gripZ: -0.31, gripY: -0.020, stockZ: 0.09, stockY: 0.008, mag: { y: -0.024, z: -0.15,  rotX: -0.12, hasMag: true } },
      m4a1:        { railTopY: 0.061, opticZ: -0.04, hgZ: -0.305, hgLen: 0.25,  hgHalfX: 0.028, hgTopY: 0.052, hgBotY: -0.008, barrelY: 0.022, gripZ: -0.31, gripY: -0.010, stockZ: 0.09, stockY: 0.012, mag: { y: -0.024, z: -0.107, rotX: 0,     hasMag: true } },
      scar:        { railTopY: 0.068, opticZ: -0.04, hgZ: -0.295, hgLen: 0.25,  hgHalfX: 0.026, hgTopY: 0.061, hgBotY: 0.000,  barrelY: 0.024, gripZ: -0.30, gripY: -0.002, stockZ: 0.09, stockY: 0.014, mag: { y: -0.026, z: -0.110, rotX: 0,     hasMag: true } },
      mp5:         { railTopY: 0.054, opticZ: -0.05, hgZ: -0.24,  hgLen: 0.165, hgHalfX: 0.022, hgTopY: 0.035, hgBotY: -0.013, barrelY: 0.020, gripZ: -0.24, gripY: -0.014, stockZ: 0.08, stockY: 0.008, mag: { y: -0.020, z: -0.135, rotX: -0.12, hasMag: true } },
      vector:      { railTopY: 0.063, opticZ: -0.06, hgZ: -0.195, hgLen: 0.14,  hgHalfX: 0.023, hgTopY: 0.056, hgBotY: -0.042, barrelY: 0.024, gripZ: -0.21, gripY: -0.088, stockZ: 0.08, stockY: 0.012, mag: { y: -0.090, z: -0.160, rotX: -0.22, hasMag: true } },
      p90:         { railTopY: 0.092, opticZ: -0.16, hgZ: -0.16,  hgLen: 0.115, hgHalfX: 0.024, hgTopY: 0.046, hgBotY: -0.028, barrelY: 0.022, gripZ: -0.17, gripY: -0.030, stockZ: 0.20, stockY: 0.005, mag: { y: 0.05,   z: -0.02,  rotX: 0,     hasMag: false } },
      m249:        { railTopY: 0.074, opticZ: -0.05, hgZ: -0.365, hgLen: 0.25,  hgHalfX: 0.036, hgTopY: 0.062, hgBotY: -0.010, barrelY: 0.026, gripZ: -0.36, gripY: -0.012, stockZ: 0.10, stockY: 0.014, mag: { y: -0.026, z: -0.120, rotX: 0,     hasMag: true } },
      m870:        { railTopY: 0.058, opticZ: -0.05, hgZ: -0.335, hgLen: 0.18,  hgHalfX: 0.025, hgTopY: 0.050, hgBotY: -0.026, barrelY: 0.034, gripZ: -0.34, gripY: -0.026, stockZ: 0.08, stockY: 0.004, mag: { y: 0,      z: -0.2,   rotX: 0,     hasMag: false } },
      m24:         { railTopY: 0.054, opticZ: -0.08, hgZ: -0.42,  hgLen: 0.20,  hgHalfX: 0.026, hgTopY: 0.048, hgBotY: -0.006, barrelY: 0.024, gripZ: -0.42, gripY: -0.008, stockZ: 0.10, stockY: 0.010, mag: { y: -0.028, z: -0.100, rotX: 0,     hasMag: true } },
      revolver357: { railTopY: 0.048, opticZ: -0.14, hgZ: -0.19,  hgLen: 0.14,  hgHalfX: 0.016, hgTopY: 0.048, hgBotY: 0.002,  barrelY: 0.032, gripZ: -0.18, gripY: 0.000,  stockZ: 0.06, stockY: 0.000, mag: { y: 0,      z: 0,      rotX: 0,     hasMag: false } },
      frostlance:  { railTopY: 0.064, opticZ: -0.05, hgZ: -0.320, hgLen: 0.25,  hgHalfX: 0.027, hgTopY: 0.054, hgBotY: -0.012, barrelY: 0.024, gripZ: -0.33, gripY: -0.014, stockZ: 0.09, stockY: 0.012, mag: { y: -0.026, z: -0.110, rotX: 0,     hasMag: true } },
      stormmaw:    { railTopY: 0.066, opticZ: -0.05, hgZ: -0.310, hgLen: 0.20,  hgHalfX: 0.030, hgTopY: 0.056, hgBotY: -0.022, barrelY: 0.028, gripZ: -0.32, gripY: -0.024, stockZ: 0.09, stockY: 0.010, mag: { y: -0.028, z: -0.115, rotX: 0,     hasMag: true } },
      starfall:    { railTopY: 0.050, opticZ: -0.08, hgZ: -0.160, hgLen: 0.12,  hgHalfX: 0.016, hgTopY: 0.050, hgBotY: 0.000,  barrelY: 0.030, gripZ: -0.15, gripY: 0.000,  stockZ: 0.06, stockY: 0.000, mag: { y: 0,      z: 0,      rotX: 0,     hasMag: false } },
      sunwheel:    { railTopY: 0.074, opticZ: -0.05, hgZ: -0.365, hgLen: 0.25,  hgHalfX: 0.036, hgTopY: 0.062, hgBotY: -0.014, barrelY: 0.024, gripZ: -0.36, gripY: -0.016, stockZ: 0.10, stockY: 0.014, mag: { y: -0.028, z: -0.120, rotX: 0,     hasMag: true } },
      stygian:     { railTopY: 0.056, opticZ: -0.08, hgZ: -0.450, hgLen: 0.20,  hgHalfX: 0.028, hgTopY: 0.050, hgBotY: -0.010, barrelY: 0.026, gripZ: -0.45, gripY: -0.012, stockZ: 0.10, stockY: 0.010, mag: { y: -0.028, z: -0.100, rotX: 0,     hasMag: true } }
    };
    const mountTable = WEAPON_MOUNTS[isBlender ? weaponId : shapeId] || WEAPON_MOUNTS.m4a1;
    const mount = isBlender ? calibrateWeaponMount(weaponId, blenderGun, mountTable) : mountTable;
    if (mount.barrelEndZ != null) barrelEndZ = mount.barrelEndZ;
    g.userData.mount = mount;
    const hasBuiltInScope = weaponId === 'm24' || weaponId === 'stygian';

    // 各配件區段完成後標記所屬槽位，商店／倉庫的配件圖直接取用同一批零件，避免圖與實裝不一致。
    let slotMark = g.children.length;
    const placePart = (id, x, y, z) => {
      const part = partClone(id);
      if (!part) return null;
      part.updateMatrixWorld(true);
      part.userData.partBox = new THREE.Box3().setFromObject(part);
      part.position.set(x, y, z);
      g.add(part);
      return part;
    };
    // 換裝槍管／槍口時拆掉原廠槍口件，新零件直接鎖在槍管座上。
    if (isBlender && mount.muzzleSeatZ != null && (mMuzzle !== 'none' || mBarrel !== 'none')) {
      blenderGun.traverse(o => { if (/^Tip/.test(o.name)) o.visible = false; });
      barrelEndZ = mount.muzzleSeatZ;
    }
    const tagSlot = slot => {
      for (let i = slotMark; i < g.children.length; i++) g.children[i].userData.modSlot = slot;
      slotMark = g.children.length;
    };
    if (isBlender && !g.userData.magWell) g.userData.magWell = mount.mag;

    // Hide Blender sub-meshes cleanly when upgraded Gunsmith hardware replaces them (wood handguard / base mag / base stock)
    if (isBlender && blenderGun) {
      const replaceStock = mStock !== 'none' && !isPistol && weaponId !== 'p90';
      const replaceMag = mMag !== 'none' && mount.mag && mount.mag.hasMag;
      const replaceAkWood = weaponId === 'ak47' && mRail !== 'none';
      if (replaceStock || replaceMag || replaceAkWood) {
        blenderGun.traverse(o => {
          const n = o.name || '';
          if (replaceAkWood && n.startsWith('Handguard_Wood')) o.visible = false;
          if (replaceMag && (n.startsWith('Mag_') || n.startsWith('AmmoDrum_'))) o.visible = false;
          if (replaceStock && /^(Stock_|CraneStock|BufferTube|PDW|CheekRest|CheekRiser|HeavyStock|ShotStock|SniperStock)/.test(n)) o.visible = false;
        });
      }
    }

    // Helper: Full Sci-Fi Magnetic Pulse Rail Segment (chamfered titanium bed + dual glowing plasma veins + superconducting fins, seated flush!)
    function addSciFiRail(parent, len, x, y, z, rotZ = 0, segCount = 8) {
      const rg = new THREE.Group();
      rg.position.set(x, y, z);
      rg.rotation.z = rotZ;
      // Flush chamfered anchor chassis (sinks -0.002 into host surface so zero daylight gap ever shows!)
      rg.add(bevelBox(0.024, 0.006, len, darkM, 0, 0.001, 0, 0.0012));
      rg.add(bevelBox(0.027, 0.003, len - 0.006, accM, 0, 0.004, 0, 0.001));
      // Twin recessed glowing plasma conduit channels along rail edges
      rg.add(bevelBox(0.0032, 0.0026, len - 0.010, glowM,  0.0118, 0.0042, 0, 0.0005));
      rg.add(bevelBox(0.0032, 0.0026, len - 0.010, glowM, -0.0118, 0.0042, 0, 0.0005));
      const step = (len - 0.012) / Math.max(4, segCount);
      for (let i = 0; i < segCount; i++) {
        const tz = -(len - 0.012) / 2 + step * (i + 0.5);
        rg.add(bevelBox(0.021, 0.0038, step * 0.62, steelM, 0, 0.0064, tz, 0.0008));
      }
      parent.add(rg);
    }

    // 1. TOP RAIL POLICY:
    // Blender GLBs & procedural models already include their integrated top rail — never spawn a detached floating bar!
    const hgMidY = (mount.hgTopY + mount.hgBotY) * 0.5;
    const hgH = Math.max(0.036, mount.hgTopY - mount.hgBotY);
    const hgW = mount.hgHalfX * 2;

    // 2. FULL SCI-FI TACTICAL RAIL / QUANTUM SHROUD SYSTEM (导轨系统 — 零悬空 100% 贴合!)
    if (!isPistol) {
      const rlZ = mount.hgZ;
      const rlLen = mount.hgLen;
      const segs = Math.max(5, Math.round(rlLen * 44));
      const railPart = placePart(mRail, 0, hgMidY, rlZ);
      if (railPart) {
        const b = railPart.userData.partBox;
        railPart.scale.set((mount.hgHalfX + 0.006) / 0.029, (hgH / 2 + 0.006) / 0.029, rlLen / Math.max(0.05, b.max.z - b.min.z));
      } else if (mRail === 'picatinny_quad') {
        // 四向磁悬浮脉冲导轨: Twin structural clamping collars + 4 flush glowing superconducting rails
        [-rlLen * 0.34, rlLen * 0.34].forEach(dz => {
          g.add(bevelBox(hgW + 0.007, hgH + 0.007, 0.018, steelM, 0, hgMidY, rlZ + dz, 0.0025));
        });
        addSciFiRail(g, rlLen, 0, mount.hgTopY + 0.001, rlZ, 0, segs);
        addSciFiRail(g, rlLen * 0.92, 0, mount.hgBotY - 0.001, rlZ, Math.PI, Math.max(4, segs - 1));
        addSciFiRail(g, rlLen * 0.88,  mount.hgHalfX + 0.002, hgMidY, rlZ, -Math.PI / 2, Math.max(4, segs - 1));
        addSciFiRail(g, rlLen * 0.88, -mount.hgHalfX - 0.002, hgMidY, rlZ,  Math.PI / 2, Math.max(4, segs - 1));
      } else if (mRail === 'mlok_carbon') {
        // 超导蜂窝光子导轨: Sleek chamfered forged-carbon shroud hugging exact handguard bounds + photon cooling slots
        g.add(bevelBox(hgW + 0.010, hgH + 0.010, rlLen, darkM, 0, hgMidY, rlZ, 0.008));
        const slotN = 4;
        for (let i = 0; i < slotN; i++) {
          const sz = rlZ + rlLen * 0.36 - i * (rlLen * 0.24);
          g.add(bevelBox(hgW + 0.013, 0.010, 0.022, steelM, 0, hgMidY, sz, 0.0018));
          g.add(bevelBox(hgW + 0.014, 0.004, 0.016, glowM, 0, hgMidY + hgH * 0.26, sz, 0.001));
        }
        addSciFiRail(g, rlLen * 0.96, 0, mount.hgTopY + 0.004, rlZ, 0, segs);
        addSciFiRail(g, rlLen * 0.72, 0, mount.hgBotY - 0.004, rlZ, Math.PI, Math.max(4, segs - 2));
      } else if (mRail === 'cyber_chassis') {
        // 星蚀全包量子护甲轨: Full sci-fi armored exo-cage + glowing dual accelerator conduits + front stabilizers
        g.add(bevelBox(hgW + 0.014, hgH + 0.014, rlLen + 0.016, darkM, 0, hgMidY, rlZ, 0.010));
        addSciFiRail(g, rlLen + 0.014, 0, mount.hgTopY + 0.006, rlZ, 0, segs + 1);
        addSciFiRail(g, rlLen * 0.85, 0, mount.hgBotY - 0.006, rlZ, Math.PI, segs);
        g.add(bevelBox(0.005, 0.010, rlLen, glowM,  mount.hgHalfX + 0.008, hgMidY + 0.005, rlZ, 0.001));
        g.add(bevelBox(0.005, 0.010, rlLen, glowM, -mount.hgHalfX - 0.008, hgMidY + 0.005, rlZ, 0.001));
        for (let i = -1; i <= 1; i++) {
          g.add(bevelBox(hgW + 0.018, hgH + 0.018, 0.012, steelM, 0, hgMidY, rlZ + i * (rlLen * 0.34), 0.0025));
        }
        // Front magnetic fork cheeks
        [-1, 1].forEach(s => {
          g.add(bevelBox(0.007, hgH * 0.55, 0.036, accM, s * (mount.hgHalfX + 0.005), hgMidY, rlZ - rlLen * 0.56, 0.0015));
        });
      } else if (mRail === 'tri_laser_rail') {
        // 三束全息矩阵导轨: Sleek quantum shroud + 3 flush-clamped holographic laser emitters + 3 micro beams!
        g.add(bevelBox(hgW + 0.012, hgH + 0.012, rlLen, darkM, 0, hgMidY, rlZ, 0.009));
        addSciFiRail(g, rlLen, 0, mount.hgTopY + 0.005, rlZ, 0, segs);
        const beamMat = new THREE.MeshBasicMaterial({ color: 0x00ffaa, transparent: true, opacity: 0.36, depthWrite: false });
        const pods = [
          [ mount.hgHalfX + 0.009, hgMidY + 0.008],
          [-mount.hgHalfX - 0.009, hgMidY + 0.008],
          [0, mount.hgBotY - 0.009]
        ];
        const frontPodZ = rlZ - rlLen * 0.36;
        pods.forEach(([px, py]) => {
          g.add(bevelBox(0.013, 0.013, 0.044, steelM, px, py, frontPodZ + 0.012, 0.002));
          g.add(cyl(0.0042, 0.0042, 0.006, 8, glowM, px, py, frontPodZ - 0.012, Math.PI / 2));
          const bMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.34, 6), beamMat);
          bMesh.rotation.x = Math.PI / 2;
          bMesh.position.set(px, py, frontPodZ - 0.185);
          g.add(bMesh);
        });
      }
    }

    tagSlot('rail');

    // 3. BARREL ATTACHMENTS (科幻精密枪管系统)
    if (!isPistol) {
      const bY = mount.barrelY;
      // 新槍管套住原槍管後段，只讓 ext 長度伸出槍口，總長維持合理。
      const ext = { short_cqb: 0.03, heavy_fluted: 0.13, carbon_match: 0.20, rail_overdrive: 0.18 }[mBarrel] || 0;
      const barrelPart = placePart(mBarrel, 0, bY, 0);
      if (barrelPart) {
        barrelPart.position.z = barrelEndZ - ext - barrelPart.userData.partBox.min.z;
        barrelEndZ -= ext;
      } else if (mBarrel === 'heavy_fluted') {
        g.add(cyl(0.020, 0.022, 0.16, 14, steelM, 0, bY, barrelEndZ - 0.06, Math.PI / 2));
        g.add(bevelBox(0.030, 0.032, 0.034, darkM, 0, bY, barrelEndZ - 0.01, 0.004));
        barrelEndZ -= 0.13;
      } else if (mBarrel === 'carbon_match') {
        g.add(cyl(0.019, 0.020, 0.24, 16, darkM, 0, bY, barrelEndZ - 0.10, Math.PI / 2));
        g.add(cyl(0.022, 0.022, 0.018, 16, glowM, 0, bY, barrelEndZ - 0.08, Math.PI / 2));
        g.add(cyl(0.021, 0.021, 0.016, 16, steelM, 0, bY, barrelEndZ - 0.21, Math.PI / 2));
        barrelEndZ -= 0.21;
      } else if (mBarrel === 'short_cqb') {
        g.add(cyl(0.022, 0.022, 0.036, 12, steelM, 0, bY, barrelEndZ + 0.01, Math.PI / 2));
      } else if (mBarrel === 'rail_overdrive') {
        // 电磁超频加速管: Twin magnetic accelerator rails + 3 glowing inductive acceleration coils!
        [-1, 1].forEach(s => {
          g.add(bevelBox(0.009, 0.016, 0.25, steelM, s * 0.020, bY, barrelEndZ - 0.11, 0.002));
          g.add(bevelBox(0.004, 0.006, 0.23, glowM,  s * 0.024, bY, barrelEndZ - 0.11, 0.001));
        });
        for (let c = 0; c < 3; c++) {
          g.add(cyl(0.025, 0.025, 0.012, 16, glowM, 0, bY, barrelEndZ - 0.05 - c * 0.065, Math.PI / 2));
        }
        barrelEndZ -= 0.22;
      }
    }

    tagSlot('barrel');

    // 4. OPTICS (全贴合科幻瞄具 — 零间隙卡扣 + 全息镀膜镜片 + 等离子准星 + 精确 ADS 归零坐标)
    const IRON_SIGHT_Y = {
      ak47: 0.072, m4a1: 0.082, scar: 0.088, mp5: 0.068,
      vector: 0.076, p90: 0.104, m249: 0.088, m870: 0.070,
      m24: 0.094, revolver357: 0.060, stygian: 0.098
    };
    let adsSightY = mount.ironY ?? IRON_SIGHT_Y[isBlender ? weaponId : shapeId] ?? (mount.railTopY + 0.018);
    let adsTargetZ = -0.26;
    if (mOptic !== 'none' && !hasBuiltInScope) {
      const optZ = mount.opticZ;
      const optY = mount.railTopY + 0.001;
      // [瞄準軸高, 鏡片半徑, 是否筒鏡]，對應配件模型的光軸。
      const OPTIC_AXIS = {
        reflex_coyote: [0.029, 0.015, false], red_dot: [0.031, 0.013, false], holo_2x: [0.033, 0.018, false], holo_prism_3x: [0.037, 0.020, false],
        acog_4x: [0.039, 0.015, true], lpvo_6x: [0.041, 0.013, true], thermal_8x: [0.045, 0.021, true], smart_target_6x: [0.046, 0.019, true]
      };
      const opticPart = OPTIC_AXIS[mOptic] && placePart(mOptic, 0, optY - 0.0015, optZ);
      if (opticPart) {
        const [axisY, lensR, tube] = OPTIC_AXIS[mOptic];
        const b = opticPart.userData.partBox;
        const eyeY = optY - 0.0015 + axisY;
        if (tube) {
          const warm = mOptic === 'thermal_8x';
          addScopeGlassAndReticle(lensR, eyeY, optZ + b.min.z + 0.004, optZ + b.max.z - 0.004, mOptic === 'smart_target_6x' ? 0x00ffaa : (warm ? 0xff922b : (skin.emissive || 0x2cf4ff)));
          adsTargetZ = Math.min(-0.16, -0.20 - optZ);
        } else {
          const red = mOptic === 'reflex_coyote' || mOptic === 'red_dot';
          const hue = red ? 0xff2244 : 0x2cf4ff;
          const glass = new THREE.Mesh(new THREE.CircleGeometry(lensR, 24), new THREE.MeshBasicMaterial({ color: red ? 0xff6688 : 0x66e8ff, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false }));
          glass.position.set(0, eyeY, optZ);
          const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0013, 10), new THREE.MeshBasicMaterial({ color: hue, side: THREE.DoubleSide }));
          dot.position.set(0, eyeY, optZ + 0.001);
          g.add(glass, dot);
          if (!red) {
            const halo = new THREE.Mesh(new THREE.RingGeometry(0.0082, 0.0093, 28), new THREE.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
            halo.position.set(0, eyeY, optZ + 0.001);
            g.add(halo);
          }
          adsTargetZ = Math.min(-0.14, -(mOptic === 'holo_prism_3x' ? 0.160 : mOptic === 'holo_2x' ? 0.150 : 0.165) - optZ);
          // 全息镜外壳很深，贴眼看时四壁会吃掉大半视野；开镜时由 engine.js 把它压薄成一片窗
          if (!red) g.userData.windowOptic = opticPart;
        }
        adsSightY = eyeY;
      } else if (mOptic === 'reflex_coyote' || mOptic === 'red_dot' || mOptic === 'holo_2x' || mOptic === 'holo_prism_3x') {
        const isHolo = mOptic === 'holo_2x' || mOptic === 'holo_prism_3x';
        const isPrism3 = mOptic === 'holo_prism_3x';
        const isCoyote = mOptic === 'reflex_coyote';
        const retY = isCoyote ? (optY + 0.030) : (optY + 0.036);
        // Ultra-slim Picatinny/rail quick-detach clamp base welded directly onto railTopY
        g.add(bevelBox(0.030, 0.008, 0.064, darkM, 0, optY - 0.0015, optZ, 0.0015));
        g.add(cyl(0.0040, 0.0040, 0.008, 12, steelM, 0.018, optY - 0.0015, optZ, 0, 0, Math.PI / 2));
        if (isCoyote) {
          // Open-top wide curved arch reflex sight (razor-thin bezel + expansive panoramic window)
          g.add(bevelBox(0.052, 0.005, 0.052, darkM, 0, optY + 0.0045, optZ, 0.0015));
          const arch = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0014, 8, 28, Math.PI), darkM);
          arch.position.set(0, optY + 0.028, optZ - 0.004);
          g.add(arch);
          g.add(bevelBox(0.0020, 0.024, 0.008, darkM, -0.025, optY + 0.0165, optZ - 0.004, 0.0008));
          g.add(bevelBox(0.0020, 0.024, 0.008, darkM,  0.025, optY + 0.0165, optZ - 0.004, 0.0008));
          const rGlass = new THREE.Mesh(new THREE.CircleGeometry(0.024, 24), new THREE.MeshBasicMaterial({ color: 0xff6688, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false }));
          rGlass.position.set(0, retY, optZ - 0.004);
          g.add(rGlass);
          const rDot = new THREE.Mesh(new THREE.CircleGeometry(0.0014, 10), new THREE.MeshBasicMaterial({ color: 0xff2244, side: THREE.DoubleSide }));
          rDot.position.set(0, retY, optZ - 0.003);
          g.add(rDot);
        } else if (mOptic === 'red_dot') {
          // Wide-aperture micro red-dot with ultra-thin bezel wall & low-profile skeleton riser
          g.add(bevelBox(0.024, 0.014, 0.036, darkM, 0, optY + 0.009, optZ, 0.0015));
          g.add(openTube(0.022, 0.022, 0.030, 24, darkM, 0, retY, optZ));
          const rdFront = new THREE.Mesh(new THREE.TorusGeometry(0.0218, 0.0010, 8, 24), steelM);
          rdFront.position.set(0, retY, optZ - 0.015);
          const rdRear = new THREE.Mesh(new THREE.TorusGeometry(0.0218, 0.0010, 8, 24), darkM);
          rdRear.position.set(0, retY, optZ + 0.015);
          g.add(rdFront, rdRear);
          g.add(cyl(0.0035, 0.0035, 0.006, 12, steelM, 0, retY + 0.024, optZ));
          g.add(cyl(0.0040, 0.0040, 0.007, 12, steelM, 0.024, retY - 0.004, optZ - 0.004, 0, 0, Math.PI / 2));
          const glass = new THREE.Mesh(new THREE.CircleGeometry(0.021, 24), new THREE.MeshBasicMaterial({ color: 0xff6688, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false }));
          glass.position.set(0, retY, optZ);
          const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0014, 10), new THREE.MeshBasicMaterial({ color: 0xff2244, side: THREE.DoubleSide }));
          dot.position.set(0, retY, optZ + 0.001);
          g.add(glass, dot);
        } else if (isPrism3) {
          // Wide-FOV 24-segment tactical prism optic with razor-slim housing walls
          g.add(bevelBox(0.026, 0.014, 0.048, darkM, 0, optY + 0.009, optZ, 0.0015));
          g.add(openTube(0.025, 0.024, 0.056, 24, darkM, 0, retY, optZ));
          g.add(openTube(0.026, 0.025, 0.020, 24, darkM, 0, retY, optZ + 0.034));
          g.add(bevelBox(0.004, 0.0035, 0.040, glowM, 0, retY + 0.026, optZ - 0.008, 0.0008));
          addScopeGlassAndReticle(0.024, retY, optZ - 0.028, optZ + 0.044, 0x2cf4ff);
        } else {
          // EOTech EXPS3 ultra-thin protective hood (<2.5mm frame) + flush deck bridge & floor
          g.add(bevelBox(0.053, 0.006, 0.060, darkM, 0, optY + 0.0055, optZ, 0.0015));
          g.add(bevelBox(0.053, 0.003, 0.026, darkM, 0, optY + 0.0115, optZ + 0.004, 0.0008));
          g.add(bevelBox(0.0022, 0.048, 0.026, darkM, -0.0255, retY - 0.001, optZ + 0.004, 0.0008));
          g.add(bevelBox(0.0022, 0.048, 0.026, darkM,  0.0255, retY - 0.001, optZ + 0.004, 0.0008));
          g.add(bevelBox(0.053, 0.0024, 0.026, darkM, 0, retY + 0.023, optZ + 0.004, 0.0008));
          const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.044), new THREE.MeshBasicMaterial({ color: 0x2cf4ff, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false }));
          glass.position.set(0, retY, optZ + 0.004);
          const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0013, 10), new THREE.MeshBasicMaterial({ color: 0x2cf4ff, side: THREE.DoubleSide }));
          dot.position.set(0, retY, optZ + 0.005);
          const ring = new THREE.Mesh(new THREE.RingGeometry(0.0092, 0.0104, 28), new THREE.MeshBasicMaterial({ color: 0x2cf4ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
          ring.position.set(0, retY, optZ + 0.005);
          g.add(glass, dot, ring);
        }
        adsSightY = retY;
        const eyeRelief = isPrism3 ? 0.155 : (isCoyote ? 0.185 : 0.165);
        adsTargetZ = Math.min(-0.14, -eyeRelief - optZ);
      } else {
        // Precision Machined Optical Scopes (ACOG 4x / LPVO 1-6x / Thermal 8x / Smart Target 6x — 100% open bore!)
        const isThermal = mOptic === 'thermal_8x' || mOptic === 'smart_target_6x';
        const isSmart = mOptic === 'smart_target_6x';
        const isLpvo = mOptic === 'lpvo_6x';
        const scopeLen = isThermal ? 0.22 : (isLpvo ? 0.21 : 0.165);
        const scopeY = optY + 0.042;
        g.add(bevelBox(0.024, 0.008, 0.11, darkM, 0, optY - 0.0015, optZ, 0.0015));
        const srRear = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.0020, 8, 24), steelM);
        srRear.position.set(0, scopeY, optZ + 0.036);
        const srFront = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.0020, 8, 24), steelM);
        srFront.position.set(0, scopeY, optZ - 0.036);
        g.add(srRear, srFront);
        g.add(bevelBox(0.018, 0.024, 0.012, steelM, 0, optY + 0.013, optZ + 0.036, 0.0015));
        g.add(bevelBox(0.018, 0.024, 0.012, steelM, 0, optY + 0.013, optZ - 0.036, 0.0015));
        // Smooth 24-segment continuous open tube + flared objective & ocular bells
        g.add(openTube(0.018, 0.018, scopeLen * 0.56, 24, darkM, 0, scopeY, optZ));
        g.add(openTube(0.027, 0.018, scopeLen * 0.28, 24, darkM, 0, scopeY, optZ - scopeLen * 0.38));
        g.add(openTube(0.018, 0.023, scopeLen * 0.24, 24, darkM, 0, scopeY, optZ + scopeLen * 0.35));
        g.add(cyl(0.008, 0.009, 0.014, 14, steelM, 0, scopeY + 0.021, optZ));
        g.add(cyl(0.008, 0.009, 0.014, 14, steelM, 0.021, scopeY, optZ, 0, 0, Math.PI / 2));
        addScopeGlassAndReticle(0.026, scopeY, optZ - scopeLen * 0.51, optZ + scopeLen * 0.45, isSmart ? 0x00ffaa : (isThermal ? 0xff922b : (skin.emissive || 0x2cf4ff)));
        if (isThermal) {
          // External top/side laser rangefinder & FLIR sensor pod seated OUTSIDE tube radius so view bore stays unobstructed!
          g.add(bevelBox(0.022, 0.018, 0.088, darkM, 0, scopeY + 0.028, optZ - 0.02, 0.003));
          g.add(bevelBox(0.016, 0.014, 0.056, accM, 0.028, scopeY + 0.004, optZ - 0.02, 0.003));
          g.add(cyl(0.0055, 0.0055, 0.016, 12, glowM, 0.028, scopeY + 0.004, optZ - 0.050, Math.PI / 2));
          if (isSmart) {
            g.add(bevelBox(0.014, 0.006, 0.064, glowM, 0, scopeY + 0.038, optZ - 0.02, 0.001));
          }
        } else if (isLpvo) {
          g.add(bevelBox(0.005, 0.020, 0.007, glowM, -0.020, scopeY + 0.012, optZ + 0.044, 0.001));
        }
        adsSightY = scopeY;
        adsTargetZ = Math.min(-0.16, -0.20 - optZ);
      }
    }

    tagSlot('optic');

    // 5. MUZZLE DEVICES (精确贴合枪口坐标 mount.barrelY)
    {
      const mY = mount.barrelY;
      const muzzlePart = placePart(mMuzzle, 0, mY, barrelEndZ);
      if (muzzlePart) {
        // 防呆：槍口件尾端（本地 partBox.max.z）必須落在 barrelEndZ。
        // 現行 GLB 尾端恰為 z=0；若日後換成原點居中的零件，自動前移避免插入槍身。
        const tailZ = muzzlePart.userData.partBox.max.z;
        if (Math.abs(tailZ) > 1e-4) muzzlePart.position.z -= tailZ;
        barrelEndZ += muzzlePart.userData.partBox.min.z - tailZ;
      } else if (mMuzzle === 'suppressor' || mMuzzle === 'quantum_sil' || mMuzzle === 'void_suppressor') {
        const isQ = mMuzzle === 'quantum_sil' || mMuzzle === 'void_suppressor';
        const isVoid = mMuzzle === 'void_suppressor';
        const sLen = isVoid ? 0.30 : (isQ ? 0.28 : 0.24);
        g.add(cyl(0.022, 0.024, 0.032, 14, steelM, 0, mY, barrelEndZ - 0.012, Math.PI / 2));
        if (isVoid) {
          // Octagonal stealth sci-fi suppressor with recessed glowing plasma cooling ribs
          const bodyHex = cyl(0.027, 0.027, sLen, 8, darkM, 0, mY, barrelEndZ - 0.026 - sLen / 2, Math.PI / 2);
          bodyHex.rotation.z = Math.PI / 8;
          g.add(bodyHex);
          g.add(bevelBox(0.056, 0.006, sLen * 0.78, glowM, 0, mY, barrelEndZ - 0.026 - sLen / 2, 0.001));
        } else {
          g.add(cyl(0.026, 0.026, sLen, 16, darkM, 0, mY, barrelEndZ - 0.026 - sLen / 2, Math.PI / 2));
          for (let i = 0; i < 3; i++) {
            g.add(cyl(0.0285, 0.0285, 0.011, 16, isQ ? glowM : steelM, 0, mY, barrelEndZ - 0.07 - i * 0.07, Math.PI / 2));
          }
        }
        barrelEndZ -= (sLen + 0.025);
      } else if (mMuzzle === 'compensator' || mMuzzle === 'heavy_brake' || mMuzzle === 'titan_brake') {
        const isTitan = mMuzzle === 'titan_brake';
        const isHeavy = mMuzzle === 'heavy_brake' || isTitan;
        const bLen = isTitan ? 0.125 : (isHeavy ? 0.105 : 0.082);
        g.add(bevelBox(isHeavy ? 0.052 : 0.040, 0.032, bLen, steelM, 0, mY, barrelEndZ - bLen * 0.48, 0.004));
        const chambers = isTitan ? 3 : 2;
        for (let c = 0; c < chambers; c++) {
          g.add(bevelBox(isHeavy ? 0.056 : 0.044, 0.014, 0.018, isTitan ? glowM : darkM, 0, mY, barrelEndZ - 0.028 - c * 0.032, 0.001));
        }
        barrelEndZ -= bLen;
      } else if (mMuzzle === 'flash_hider') {
        g.add(cyl(0.019, 0.019, 0.020, 12, steelM, 0, mY, barrelEndZ - 0.01, Math.PI / 2));
        for (let p = 0; p < 3; p++) {
          const ang = (p / 3) * Math.PI * 2;
          g.add(bevelBox(0.007, 0.007, 0.062, steelM, Math.cos(ang) * 0.015, mY + Math.sin(ang) * 0.015, barrelEndZ - 0.044, 0.001));
        }
        barrelEndZ -= 0.075;
      } else if (mMuzzle === 'plasma_amp') {
        g.add(cyl(0.024, 0.024, 0.036, 12, darkM, 0, mY, barrelEndZ - 0.018, Math.PI / 2));
        g.add(bevelBox(0.009, 0.015, 0.12, steelM, -0.022, mY, barrelEndZ - 0.075, 0.002));
        g.add(bevelBox(0.009, 0.015, 0.12, steelM,  0.022, mY, barrelEndZ - 0.075, 0.002));
        g.add(cyl(0.026, 0.026, 0.011, 14, glowM, 0, mY, barrelEndZ - 0.055, Math.PI / 2));
        g.add(cyl(0.026, 0.026, 0.011, 14, glowM, 0, mY, barrelEndZ - 0.10, Math.PI / 2));
        barrelEndZ -= 0.13;
      }
    }

    tagSlot('muzzle');

    // 6. UNDERBARREL GRIPS / LASER / BIPOD (贴合每把枪实际下护木坐标 mount.gripZ / mount.gripY)
    if (!isPistol) {
      const gZ = mount.gripZ;
      const gY = mount.gripY;
      const gripPart = placePart(mGrip, 0, gY + 0.001, gZ);
      if (gripPart) {
        if (mGrip === 'laser') {
          // 鐳射鎖在護木右側；下掛面保留給左手。
          gripPart.rotation.z = Math.PI / 2;
          gripPart.position.set(mount.hgHalfX - 0.002, hgMidY, mount.hgZ - mount.hgLen * 0.15);
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0016, 0.0016, 0.36, 6),
            new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.45, depthWrite: false })
          );
          beam.rotation.x = Math.PI / 2;
          beam.position.set(mount.hgHalfX + 0.024, hgMidY, gripPart.position.z - 0.23);
          g.add(beam);
        }
      } else if (mGrip === 'vertical' || mGrip === 'stubby_ergo' || mGrip === 'apex_vert') {
        const isStub = mGrip === 'stubby_ergo';
        const isApex = mGrip === 'apex_vert';
        const gH = isStub ? 0.088 : 0.132;
        g.add(bevelBox(0.032, 0.015, 0.050, steelM, 0, gY - 0.004, gZ, 0.0025));
        [-0.013, 0.013].forEach(bz => g.add(cyl(0.0042, 0.0042, 0.036, 6, darkM, 0, gY - 0.004, gZ + bz, 0, 0, Math.PI / 2)));
        g.add(cyl(0.015, 0.0185, gH, 14, darkM, 0, gY - 0.010 - gH / 2, gZ));
        const rings = isStub ? 3 : 4;
        for (let r = 0; r < rings; r++) {
          g.add(cyl(0.0195, 0.018, 0.0085, 14, isApex ? glowM : accM, 0, gY - 0.028 - r * 0.022, gZ));
        }
        g.add(cyl(0.020, 0.016, 0.013, 14, steelM, 0, gY - 0.012 - gH, gZ));
      } else if (mGrip === 'angled') {
        g.add(bevelBox(0.032, 0.014, 0.120, steelM, 0, gY - 0.004, gZ, 0.002));
        const afgShape = new THREE.Shape();
        afgShape.moveTo(-0.056, 0);
        afgShape.lineTo(0.056, 0);
        afgShape.lineTo(0.056, -0.034);
        afgShape.lineTo(0.040, -0.039);
        afgShape.lineTo(-0.026, -0.017);
        afgShape.lineTo(-0.056, -0.011);
        afgShape.closePath();
        const afgGeo = new THREE.ExtrudeGeometry(afgShape, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 2 });
        afgGeo.translate(0, 0, -0.013);
        const afgMesh = new THREE.Mesh(afgGeo, darkM);
        afgMesh.rotation.y = Math.PI / 2;
        afgMesh.position.set(0, gY - 0.008, gZ);
        g.add(afgMesh);
        for (let r = 0; r < 4; r++) {
          g.add(bevelBox(0.031, 0.005, 0.006, glowM, 0, gY - 0.022 - r * 0.0045, gZ + 0.022 - r * 0.016, 0.001));
        }
      } else if (mGrip === 'laser') {
        const lx = mount.hgHalfX + 0.015;
        const ly = hgMidY + 0.006;
        const lz = mount.hgZ - mount.hgLen * 0.15;
        g.add(bevelBox(0.028, 0.024, 0.092, darkM, lx, ly, lz, 0.004));
        g.add(cyl(0.008, 0.008, 0.010, 10, steelM, lx, ly + 0.014, lz + 0.008));
        g.add(sphere(0.0065, mat(0x00ff88, 0x00ff88, 0.1, 0.1), lx + 0.005, ly, lz - 0.048));
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0016, 0.0016, 0.36, 6),
          new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.45, depthWrite: false })
        );
        beam.rotation.x = Math.PI / 2;
        beam.position.set(lx + 0.005, ly, lz - 0.23);
        g.add(beam);
      } else if (mGrip === 'bipod_grip') {
        const bz = gZ - 0.04;
        g.add(bevelBox(0.042, 0.020, 0.048, steelM, 0, gY - 0.006, bz, 0.003));
        const legL = cyl(0.0085, 0.010, 0.16, 10, darkM, -0.032, gY - 0.028, bz + 0.08, Math.PI / 2.25);
        const legR = cyl(0.0085, 0.010, 0.16, 10, darkM,  0.032, gY - 0.028, bz + 0.08, Math.PI / 2.25);
        g.add(legL, legR);
        g.add(cyl(0.014, 0.014, 0.014, 10, accM, -0.032, gY - 0.044, bz + 0.16, Math.PI / 2));
        g.add(cyl(0.014, 0.014, 0.014, 10, accM,  0.032, gY - 0.044, bz + 0.16, Math.PI / 2));
      } else if (mGrip === 'gyro_stab') {
        // 磁悬浮陀螺稳枪器 (贴合 gY / gZ 的科幻磁稳阻尼握把)
        g.add(bevelBox(0.034, 0.016, 0.082, steelM, 0, gY - 0.004, gZ, 0.002));
        g.add(bevelBox(0.024, 0.108, 0.034, darkM, 0, gY - 0.064, gZ, 0.004));
        g.add(bevelBox(0.028, 0.022, 0.040, accM, 0, gY - 0.034, gZ, 0.003));
        g.add(bevelBox(0.028, 0.022, 0.040, accM, 0, gY - 0.094, gZ, 0.003));
        g.add(bevelBox(0.029, 0.062, 0.009, glowM, 0, gY - 0.064, gZ, 0.002));
      }
    }

    tagSlot('grip');

    // 7. MAGAZINE UPGRADES — True Curved Extruded Tactical Rifle Magazines (PMAG / Curved Banana / Twin-Drum / Transparent Brass!)
    const mw = g.userData.magWell;
    if (!isPistol && mw && mw.hasMag && mMag !== 'none') {
      for (let i = g.children.length - 1; i >= 0; i--) {
        if (g.children[i].name === 'baseMag') g.remove(g.children[i]);
      }
      const magGrp = new THREE.Group();
      magGrp.name = 'activeMagGroup';
      magGrp.userData.modSlot = 'mag';
      magGrp.position.set(0, mw.y + 0.016, mw.z);
      magGrp.rotation.x = mw.rotX * 0.45;

      function makeCurvedMagShell(len, widthZ, curveForward, thicknessX, matRef, ribs = 4) {
        const s = new THREE.Shape();
        const hz = widthZ / 2;
        s.moveTo(-hz, 0.042);
        s.lineTo(hz, 0.042);
        s.lineTo(hz, 0);
        s.quadraticCurveTo(hz + curveForward * 0.45, -len * 0.55, hz + curveForward, -len);
        s.lineTo(-hz + curveForward, -len);
        s.quadraticCurveTo(-hz + curveForward * 0.45, -len * 0.55, -hz, 0);
        s.closePath();
        const geo = new THREE.ExtrudeGeometry(s, { depth: thicknessX, bevelEnabled: true, bevelThickness: 0.0028, bevelSize: 0.0022, bevelSegments: 3, curveSegments: 8 });
        geo.translate(0, 0, -thicknessX / 2);
        const m = new THREE.Mesh(geo, matRef);
        m.rotation.y = Math.PI / 2;
        const sub = new THREE.Group();
        sub.add(m);
        for (let r = 1; r <= ribs; r++) {
          const frac = r / (ribs + 1);
          const rz = -curveForward * frac * frac;
          sub.add(bevelBox(thicknessX + 0.006, 0.008, widthZ + 0.003, darkM, 0, -len * frac, rz, 0.0018));
        }
        const plate = bevelBox(thicknessX + 0.009, 0.015, widthZ + 0.012, steelM, 0, -len - 0.005, -curveForward, 0.0028);
        plate.rotation.x = -Math.atan2(curveForward, len) * 1.1;
        sub.add(plate);
        return sub;
      }

      const magPart = partClone(mMag);
      if (magPart) {
        // 彈匣模型原點在井口平面，群組已上移 16 mm，這裡扣回並保留 6 mm 入井量。
        magPart.position.y = -0.010;
        magGrp.add(magPart);
      } else if (mMag === 'dual_drum') {
        magGrp.add(bevelBox(0.032, 0.14, 0.056, accM, 0, -0.028, 0, 0.005));
        [-1, 1].forEach(side => {
          const sx = side * 0.058;
          magGrp.add(cyl(0.052, 0.052, 0.058, 20, darkM, sx, -0.105, 0, Math.PI / 2));
          magGrp.add(cyl(0.044, 0.044, 0.064, 18, accM, sx, -0.105, 0, Math.PI / 2));
          magGrp.add(cyl(0.018, 0.018, 0.070, 12, steelM, sx, -0.105, 0, Math.PI / 2));
          for (let b = 0; b < 6; b++) {
            const ba = (b / 6) * Math.PI * 2;
            magGrp.add(cyl(0.0035, 0.0035, 0.068, 6, steelM, sx + Math.cos(ba) * 0.034, -0.105 + Math.sin(ba) * 0.034, 0, Math.PI / 2));
          }
        });
      } else if (mMag === 'fast_pull') {
        magGrp.add(makeCurvedMagShell(0.175, 0.056, 0.034, 0.024, darkM, 4));
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0048, 8, 18, Math.PI), accM);
        loop.position.set(0, -0.184, -0.035);
        loop.rotation.set(Math.PI, Math.PI / 2, 0);
        magGrp.add(loop);
      } else if (mMag === 'transparent_45') {
        const transM = new THREE.MeshStandardMaterial({ color: 0x203248, transparent: true, opacity: 0.40, roughness: 0.20, metalness: 0.12, depthWrite: false });
        magGrp.add(makeCurvedMagShell(0.235, 0.058, 0.056, 0.026, transM, 3));
        const brassM = mat(0xd4a438, 0x332200, 0.28, 0.88);
        const tipM   = mat(0xb85c28, 0x221000, 0.30, 0.82);
        for (let b = 0; b < 7; b++) {
          const f = (b + 0.7) / 8;
          const bz = -0.056 * f * f;
          magGrp.add(cyl(0.0052, 0.0052, 0.030, 8, brassM, 0, -0.235 * f, bz + 0.006, Math.PI / 2));
          magGrp.add(cyl(0.002, 0.005, 0.014, 8, tipM, 0, -0.235 * f, bz - 0.016, Math.PI / 2));
        }
      } else if (mMag === 'star_core_mag') {
        magGrp.add(makeCurvedMagShell(0.22, 0.058, 0.048, 0.026, darkM, 4));
        const bar = bevelBox(0.031, 0.12, 0.010, glowM, 0, -0.105, -0.014, 0.002);
        bar.rotation.x = -0.22;
        magGrp.add(bar);
      } else if (mMag === 'quantum_60_mag') {
        magGrp.add(makeCurvedMagShell(0.24, 0.062, 0.054, 0.038, darkM, 5));
        const qBar = bevelBox(0.042, 0.14, 0.012, glowM, 0, -0.11, -0.018, 0.002);
        qBar.rotation.x = -0.22;
        magGrp.add(qBar);
      } else if (mMag === 'extended') {
        magGrp.add(makeCurvedMagShell(0.23, 0.058, 0.052, 0.026, accM, 5));
      } else {
        magGrp.add(makeCurvedMagShell(0.165, 0.056, 0.026, 0.024, darkM, 3));
      }
      g.add(magGrp);
      g.userData.magObj = magGrp;
      g.userData.magBaseY = magGrp.position.y;
    } else if (!isPistol && mw && mw.hasMag) {
      const stockMagWrap = new THREE.Group();
      stockMagWrap.name = 'activeMagGroup';
      const toWrap = [];
      g.children.forEach(ch => { if (ch.name === 'baseMag') toWrap.push(ch); });
      if (toWrap.length) {
        toWrap.forEach(ch => { g.remove(ch); stockMagWrap.add(ch); });
        g.add(stockMagWrap);
        g.userData.magObj = stockMagWrap;
        g.userData.magBaseY = stockMagWrap.position.y;
      }
    }

    // 無下掛彈匣井的槍種（頂置／管式／手槍）改以側掛供彈模組呈現，避免裝了彈匣配件卻看不到。
    if (mMag !== 'none' && !(mw && mw.hasMag)) {
      const feed = new THREE.Group();
      feed.userData.modSlot = 'mag';
      if (shapeId === 'p90') {
        [-1, 1].forEach(s => {
          feed.add(bevelBox(0.010, 0.024, 0.200, darkM, s * 0.028, 0.061, 0.005, 0.002));
          feed.add(bevelBox(0.004, 0.008, 0.180, glowM, s * 0.034, 0.061, 0.005, 0.001));
        });
      } else if (isPistol) {
        if (shapeId === 'revolver357' && weaponId !== 'starfall') {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0035, 8, 24), glowM);
          ring.position.set(0, 0.018, -0.030);
          feed.add(ring);
        } else {
          feed.add(bevelBox(0.034, 0.030, 0.056, darkM, 0, -0.152, 0.092, 0.004));
          feed.add(bevelBox(0.036, 0.006, 0.050, glowM, 0, -0.152, 0.092, 0.001));
        }
      } else {
        const sx = -(mount.hgHalfX + 0.012);
        feed.add(bevelBox(0.008, 0.046, 0.150, darkM, sx + 0.004, 0.006, -0.075, 0.002));
        for (let i = 0; i < 6; i++) {
          feed.add(cyl(0.0085, 0.0085, 0.046, 12, accM, sx - 0.006, 0.010, -0.016 - i * 0.024));
          feed.add(cyl(0.0088, 0.0088, 0.012, 12, brassGunM, sx - 0.006, -0.016, -0.016 - i * 0.024));
        }
      }
      g.add(feed);
    }

    // 原廠 GLB 彈匣收進同一群組，換彈動畫才能真的抽出與插回（以往只有備援模型會動）。
    if (isBlender && !g.userData.magObj) {
      const parts = [];
      blenderGun.traverse(o => { if (!o.isMesh && /^(Mag_|AmmoDrum_)/.test(o.name) && o.visible) parts.push(o); });
      if (!parts.length) blenderGun.traverse(o => { if (o.isMesh && /^(Mag_|AmmoDrum_)/.test(o.name) && o.visible) parts.push(o); });
      if (parts.length) {
        const wrap = new THREE.Group();
        wrap.name = 'activeMagGroup';
        parts[0].parent.add(wrap);
        parts.forEach(o => wrap.add(o));
        g.userData.magObj = wrap;
        g.userData.magBaseY = 0;
      }
    }

    slotMark = g.children.length;

    // 8. STOCK ATTACHMENTS (贴合每把枪实际枪托基准坐标 mount.stockZ / mount.stockY)
    if (!isPistol && weaponId !== 'p90' && mStock !== 'none') {
      const sZ = mount.stockZ;
      const sY = mount.stockY;
      const stockPart = placePart(mStock, 0, sY, sZ - 0.014);
      if (stockPart) {
        // 槍托模型自帶緩衝管，前端沒入機匣 14 mm。
      } else if (mStock === 'skeleton_fold') {
        g.add(bevelBox(0.042, 0.042, 0.032, steelM, 0, sY, sZ, 0.004));
        g.add(cyl(0.010, 0.010, 0.22, 10, darkM, 0, sY + 0.014, sZ + 0.12, Math.PI / 2));
        g.add(cyl(0.0085, 0.0085, 0.23, 10, steelM, 0, sY - 0.032, sZ + 0.12, Math.PI / 2 - 0.18));
        g.add(bevelBox(0.032, 0.105, 0.020, darkM, 0, sY - 0.016, sZ + 0.24, 0.004));
      } else if (mStock === 'sniper_cheek') {
        g.add(bevelBox(0.040, 0.036, 0.040, steelM, 0, sY, sZ, 0.004));
        g.add(cyl(0.014, 0.014, 0.16, 12, steelM, 0, sY, sZ + 0.06, Math.PI / 2));
        g.add(bevelBox(0.042, 0.024, 0.12, accM, 0, sY + 0.036, sZ + 0.13, 0.007));
        g.add(cyl(0.006, 0.006, 0.034, 8, steelM, 0, sY + 0.016, sZ + 0.10));
        g.add(cyl(0.006, 0.006, 0.034, 8, steelM, 0, sY + 0.016, sZ + 0.16));
        g.add(bevelBox(0.038, 0.085, 0.20, darkM, 0, sY - 0.018, sZ + 0.14, 0.006));
        g.add(bevelBox(0.042, 0.110, 0.022, darkM, 0, sY - 0.020, sZ + 0.25, 0.005));
      } else if (mStock === 'recoil_buffer') {
        g.add(cyl(0.020, 0.020, 0.20, 14, steelM, 0, sY + 0.004, sZ + 0.10, Math.PI / 2));
        g.add(bevelBox(0.046, 0.088, 0.14, darkM, 0, sY - 0.018, sZ + 0.18, 0.008));
        g.add(bevelBox(0.050, 0.012, 0.11, glowM, 0, sY + 0.014, sZ + 0.18, 0.002));
        g.add(bevelBox(0.044, 0.108, 0.024, accM, 0, sY - 0.020, sZ + 0.255, 0.005));
      } else if (mStock === 'carbon_ultralight') {
        // 超轻碳纤突击神托: Sleek sci-fi skeletal carbon struts + glowing stabilizer fin
        g.add(bevelBox(0.038, 0.040, 0.034, steelM, 0, sY, sZ, 0.004));
        g.add(bevelBox(0.024, 0.018, 0.23, darkM, 0, sY + 0.016, sZ + 0.125, 0.003));
        g.add(bevelBox(0.028, 0.006, 0.20, glowM, 0, sY + 0.016, sZ + 0.125, 0.001));
        const strut2 = bevelBox(0.016, 0.014, 0.24, accM, 0, sY - 0.028, sZ + 0.125, 0.002);
        strut2.rotation.x = 0.22;
        g.add(strut2);
        g.add(bevelBox(0.034, 0.105, 0.018, darkM, 0, sY - 0.018, sZ + 0.245, 0.004));
      }
    }

    tagSlot('stock');

    // Exact per-weapon 3D local anchor coordinates for Workshop 3D Callout Leader Lines
    g.userData.slotAnchors = {
      optic:  new THREE.Vector3(0, mount.railTopY + 0.020, mount.opticZ),
      rail:   new THREE.Vector3(0, mount.hgTopY + 0.006,   mount.hgZ),
      barrel: new THREE.Vector3(0, mount.barrelY,          isPistol ? -0.22 : barrelEndZ + 0.12),
      muzzle: new THREE.Vector3(0, mount.barrelY,          barrelEndZ - 0.01),
      grip:   new THREE.Vector3(0, mount.gripY - 0.020,    mount.gripZ),
      mag:    new THREE.Vector3(0, (mount.mag && mount.mag.y ? mount.mag.y - 0.08 : -0.09), (mount.mag && mount.mag.z ? mount.mag.z : -0.14)),
      stock:  new THREE.Vector3(0, mount.stockY,           mount.stockZ + 0.14)
    };

    // True open hollow muzzle bore on EVERY firearm
    const muzzleY = mount.barrelY;
    const muzzleOuterR = (mMuzzle === 'suppressor' || mMuzzle === 'quantum_sil' || mMuzzle === 'void_suppressor') ? 0.024 : (GameData.WEAPONS[weaponId]?.type === 'SHOTGUN' ? 0.018 : 0.014);
    if (!isBlender || mMuzzle !== 'none' || mBarrel !== 'none') {
      addHollowMuzzleBore(muzzleY, barrelEndZ, muzzleOuterR);
    }

    // UE5 Multi-Layered Cross-Star Muzzle Flash + Thermal Shockwave Ring (zero bounding-box pollution)
    const flashMatOuter = new THREE.MeshBasicMaterial({
      color: skin.emissive || 0xffb838, transparent: true, opacity: 0.90,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const flashMatCore = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.96,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), flashMatOuter);
    const flashCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), flashMatCore);
    flashCore.scale.set(0.85, 0.85, 2.2);
    flashCore.name = 'muzzleFlash';
    const finGeoH = new THREE.PlaneGeometry(0.24, 0.048);
    const finH = new THREE.Mesh(finGeoH, flashMatOuter);
    finH.name = 'muzzleFlash';
    const finV = new THREE.Mesh(finGeoH, flashMatOuter);
    finV.rotation.z = Math.PI / 2;
    finV.name = 'muzzleFlash';
    const jetCone = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.19, 8, 1, true), flashMatOuter);
    jetCone.rotation.x = -Math.PI / 2;
    jetCone.position.z = -0.075;
    jetCone.name = 'muzzleFlash';
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.048, 0.072, 16), flashMatOuter);
    shockRing.position.z = -0.015;
    shockRing.name = 'muzzleFlash';
    flash.add(flashCore, finH, finV, jetCone, shockRing);
    flash.position.set(0, muzzleY, barrelEndZ - 0.04);
    flash.visible = false;
    flash.name = 'muzzleFlash';
    flash.scale.setScalar(0.55);
    g.add(flash);
    g.userData.muzzleFlash = flash;

    // ==================== BESPOKE PER-WEAPON × PER-SKIN LUXURY 3D VFX (ESCALATING BY RARITY!) ====================
    g.userData.skinTier = tier;
    g.userData.spinRings = [];
    g.userData.fxEmbers = [];

    addSkinEffects(g, skin, mount, cyberEmMap);

    // Deterministic unique motif hash per (weaponId + skinId) so EVERY gun's EVERY skin has its own signature VFX!
    let motifHash = 0;
    const hashKey = `${weaponId || 'gun'}:${skinId || 'default'}`;
    for (let hi = 0; hi < hashKey.length; hi++) motifHash = ((motifHash << 5) - motifHash + hashKey.charCodeAt(hi)) | 0;
    const motif = Math.abs(motifHash) % 4;
    const secHex = GameData.getSkinEffect(skinId).secondary; // 副色随枪皮，不再按稀有度回流暖色
    const priHex = skin.emissive || 0x2cf4ff;
    const priMat = new THREE.MeshBasicMaterial({ color: priHex, transparent: true, opacity: 0.88, depthWrite: false });
    const secMat = new THREE.MeshBasicMaterial({ color: secHex, transparent: true, opacity: 0.84, depthWrite: false });

    // 只有備用程式模型需要另外加上讀數面板與基礎光條。
    if (!isBlender) {
      const stripLen = isPistol ? 0.14 : 0.24;
      if (motif % 3 === 0) {
        g.add(bevelBox(0.0028, 0.0055, stripLen, glowM, 0.023, 0.024, -0.10, 0.0006));
        g.add(bevelBox(0.0028, 0.0055, stripLen, glowM, -0.023, 0.024, -0.10, 0.0006));
      } else if (motif % 3 === 1) {
        for (let d = 0; d < 4; d++) {
          const dz = -0.04 - d * 0.055;
          g.add(bevelBox(0.003, 0.007, 0.018, glowM, 0.023, 0.022, dz, 0.0006));
          g.add(bevelBox(0.003, 0.007, 0.018, glowM, -0.023, 0.022, dz, 0.0006));
        }
      } else {
        const miniRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0018, 8, 20), priMat);
        miniRing.position.set(0, 0.016, barrelEndZ + 0.06);
        g.add(miniRing);
      }
      // Compact flush left-side holographic ammo bar
      g.add(bevelBox(0.004, 0.015, 0.042, darkM, -0.024, 0.004, -0.04, 0.001));
      g.add(bevelBox(0.002, 0.009, 0.034, glowM, -0.026, 0.004, -0.04, 0.0005));
    }

    // 2. Blue+ (精良级): Distinct Neon Hardware Motifs (Pulse Collar / Aero Coolant Fins / Twin Micro-Coils)
    if (tier === 'blue' || tier === 'purple' || tier === 'gold' || tier === 'red') {
      if (motif === 0 || motif === 2) {
        const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0022, 8, 24), priMat);
        muzzleRing.position.set(0, 0.016, barrelEndZ + 0.045);
        g.add(muzzleRing);
      }
      if (motif === 1 || motif === 3) {
        [-1, 1].forEach(s => {
          const fin = bevelBox(0.004, 0.018, 0.11, glowM, s * 0.028, 0.018, -0.28, 0.001);
          fin.rotation.z = s * 0.35;
          g.add(fin);
        });
      }
      if (motif === 2) {
        for (let ci = 0; ci < 3; ci++) {
          const coil = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0016, 6, 18), secMat);
          coil.position.set(0, 0.016, -0.26 - ci * 0.05);
          g.add(coil);
        }
      }
    }

    // 3. Purple+ (史诗级): Distinct Animated 3D Holographic Motifs (Hex Gyro / Orbiting Prism / Twin Energy Blades / Spiral Ring)
    if (tier === 'purple' || tier === 'gold' || tier === 'red') {
      if (motif === 0) {
        const hexGyro = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0022, 6, 6), priMat);
        hexGyro.position.set(0, 0.016, -0.40);
        g.add(hexGyro);
        g.userData.spinRings.push({ mesh: hexGyro, speed: 3.4, axis: 'z' });
      } else if (motif === 1) {
        const tiltRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0020, 8, 28), priMat);
        tiltRing.position.set(0, 0.016, -0.34);
        tiltRing.rotation.x = 0.45;
        g.add(tiltRing);
        g.userData.spinRings.push({ mesh: tiltRing, speed: -3.6, axis: 'z' });
      } else if (motif === 2) {
        [-1, 1].forEach(s => {
          const blade = bevelBox(0.0035, 0.012, 0.22, priMat, s * 0.034, 0.022, -0.32, 0.001);
          blade.rotation.z = s * 0.42;
          g.add(blade);
        });
        const rOrb = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0018, 8, 24), secMat);
        rOrb.position.set(0, 0.016, -0.44);
        g.add(rOrb);
        g.userData.spinRings.push({ mesh: rOrb, speed: 2.8, axis: 'z' });
      } else {
        for (let k = 0; k < 2; k++) {
          const sp = new THREE.Mesh(new THREE.TorusGeometry(0.032 + k * 0.006, 0.0018, 6, 20), k === 0 ? priMat : secMat);
          sp.position.set(0, 0.016, -0.32 - k * 0.12);
          sp.rotation.y = k === 0 ? 0.22 : -0.22;
          g.add(sp);
          g.userData.spinRings.push({ mesh: sp, speed: k === 0 ? 3.0 : -3.5, axis: 'z' });
        }
      }
    }

    // 4. Gold+ (传说级): Luxurious Counter-Rotating Imperial Rings + Floating Crystal Shards / Dragon Fins / Solar Corona!
    if (tier === 'gold' || tier === 'red') {
      const outerR = motif === 1 ? 0.044 : 0.040;
      const segs = motif === 0 ? 32 : (motif === 2 ? 8 : 24);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(outerR, 0.0022, 8, segs), secMat);
      ring2.position.set(0, 0.016, -0.48);
      ring2.rotation.x = 0.30;
      g.add(ring2);
      g.userData.spinRings.push({ mesh: ring2, speed: -4.4, axis: 'z' });

      // Luxury side wing crests (distinct angles per motif!)
      [-1, 1].forEach(s => {
        const wing = bevelBox(0.0045, 0.022, 0.15, secMat, s * 0.036, 0.026, -0.18, 0.0015);
        wing.rotation.z = s * (0.28 + motif * 0.10);
        wing.rotation.y = -s * 0.12;
        g.add(wing);
      });

      const emberCount = tier === 'red' ? 8 : 5;
      for (let ei = 0; ei < emberCount; ei++) {
        const geo = (motif === 1 || ei % 2 === 0)
          ? new THREE.OctahedronGeometry(tier === 'red' ? 0.0062 : 0.0052, 0)
          : new THREE.TetrahedronGeometry(tier === 'red' ? 0.0068 : 0.0055, 0);
        const em = new THREE.Mesh(geo, (ei % 2 === 0) ? priMat : secMat);
        const phase = (ei / emberCount) * Math.PI * 2;
        const zBase = -0.14 - (ei / emberCount) * 0.44;
        em.position.set(Math.cos(phase) * 0.044, 0.016 + Math.sin(phase) * 0.038, zBase);
        g.add(em);
        g.userData.fxEmbers.push({ mesh: em, baseZ: zBase, phase, rad: 0.044, spd: 2.8 + (ei % 3) * 0.65 });
      }
    }

    // 5. Red (典藏神话级): Ultra-Luxurious Signature Core (Singularity Orb / Triple Crown / Phoenix Wings / Void Rift!)
    if (tier === 'red') {
      const coreZ = isPistol ? -0.18 : -0.28;
      if (motif === 0 || motif === 3) {
        // Floating Eclipse Singularity Micro-Core + Inner White-Gold Orbit Ring
        const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.014, 1), new THREE.MeshBasicMaterial({ color: 0x0b0414 }));
        orb.position.set(0, 0.064, coreZ);
        const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0022, 8, 24), secMat);
        orbRing.position.set(0, 0.064, coreZ);
        orbRing.rotation.x = 0.65;
        g.add(orb, orbRing);
        g.userData.spinRings.push({ mesh: orbRing, speed: 5.5, axis: 'z' });
      } else {
        // Mythic Dual-Tier Imperial Crown Halo + Radiant Star-Fins
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0024, 8, 6), priMat);
        crown.position.set(0, 0.016, barrelEndZ + 0.10);
        crown.rotation.y = 0.25;
        g.add(crown);
        g.userData.spinRings.push({ mesh: crown, speed: 5.2, axis: 'z' });
        [-1, 1].forEach(s => {
          const pWing = bevelBox(0.004, 0.026, 0.19, priMat, s * 0.042, 0.030, -0.24, 0.0015);
          pWing.rotation.z = s * 0.52;
          g.add(pWing);
        });
      }
    }

    

    g.userData.adsEyeOffset = { x: 0, y: -adsSightY, z: adsTargetZ };
    // 仍使用備援外形時，資產全部到位後通知持有者重建。
    g.userData.buildSkin = skinId;
    g.userData.buildMods = mods;
    if (missingAssets.length) g.userData.assetsReady = Promise.all(missingAssets).then(r => r.every(Boolean));

    // 合併槍身與靜態配件的同材質 GLB 子網格（保留彈匣動畫群組、發光旋轉件與透明鏡片），大幅降低單槍 Draw Calls。
    if (isBlender && blenderGun) {
      const skipSet = new Set();
      const markSubtree = node => { if (typeof node?.traverse === 'function') node.traverse(o => skipSet.add(o)); };
      markSubtree(g.userData.magObj);
      markSubtree(g.userData.muzzleFlash);
      (g.userData.spinRings || []).forEach(r => markSubtree(r && r.mesh));
      (g.userData.fxEmbers || []).forEach(e => markSubtree(e && e.mesh));
      const fx = g.userData.skinFxNodes;
      if (fx) {
        const markEffect = item => markSubtree(item?.mesh ?? item);
        (fx.rings || []).forEach(markEffect);
        (fx.orbiters || []).forEach(markEffect);
        (fx.auraMeshes || []).forEach(markSubtree);
      }
      g.updateMatrixWorld(true);
      const wepBatches = new Map();
      g.traverseVisible(o => {
        if (!o.isMesh || !o.userData?.isGlbAsset || skipSet.has(o) || o.children.length) return;
        if (o.isSkinnedMesh || o.morphTargetInfluences) return;
        const m = o.material;
        if (!m || m.transparent || m.alphaMap) return;
        const n = o.name || o.parent?.name || '';
        if (/^(Mag_|AmmoDrum_)/.test(n)) return;
        let top = o;
        while (top.parent && top.parent !== g) top = top.parent;
        const slotTag = top.userData?.modSlot || '';
        const key = [
          slotTag, m.type, m.name || '', m.color?.getHex?.() ?? 0, m.emissive?.getHex?.() ?? 0,
          Math.round((m.emissiveIntensity || 0) * 100), Math.round((m.roughness ?? 0) * 100),
          Math.round((m.metalness ?? 0) * 100), Math.round((m.envMapIntensity ?? 1) * 100),
          Math.round((m.aoMapIntensity ?? 1) * 100), Math.round((m.normalScale?.x ?? 1) * 100),
          m.side, !!m.vertexColors, m.map?.id || 0, m.normalMap?.id || 0,
          m.roughnessMap?.id || 0, m.metalnessMap?.id || 0, m.aoMap?.id || 0, m.emissiveMap?.id || 0
        ].join(':');
        if (!wepBatches.has(key)) wepBatches.set(key, []);
        wepBatches.get(key).push(o);
      });
      for (const parts of wepBatches.values()) {
        if (parts.length < 2) continue;
        const first = parts[0];
        let topFirst = first;
        while (topFirst.parent && topFirst.parent !== g) topFirst = topFirst.parent;
        const slotTag = topFirst.userData?.modSlot || '';
        const geo = mergeDetailGeometry(parts, g, null);
        const merged = new THREE.Mesh(geo, first.material);
        merged.name = 'Weapon_Batch_' + (slotTag ? slotTag + '_' : '') + (first.material.name || 'Static');
        merged.userData = { ...first.userData, isGlbAsset: true, sharedGeo: false };
        if (slotTag) merged.userData.modSlot = slotTag;
        merged.castShadow = first.castShadow;
        merged.receiveShadow = first.receiveShadow;
        g.add(merged);
        for (const part of parts) {
          let node = part;
          while (node && node !== g) {
            const p = node.parent;
            if (!p) break;
            p.remove(node);
            if (p === g || p.children.length || skipSet.has(p) || /^(Socket_|DisplayCenter|activeMagGroup)/.test(p.name || '')) break;
            node = p;
          }
        }
      }
    }

    return g;
  }

  const KNIFE_3P_FIT = Object.freeze({
    knife_default:   { scale: 0.46, handleZ: 0.145 },
    knife_butterfly: { scale: 0.44, handleZ: 0.143 },
    knife_karambit:  { scale: 0.44, handleZ: 0.093 },
    knife_katana:    { scale: 0.56, handleZ: 0.172 }
  });

  function getKnifeModelId(knifeId) {
    const id = GameData.resolveKnifeId(knifeId);
    return Object.hasOwn(KNIFE_3P_FIT, id) ? id : 'knife_default';
  }

  function mountThirdPersonKnife(walker, host, knife, knifeId, x, y, z, pitch) {
    const grip = new THREE.Group();
    grip.name = 'KnifeHandRig';
    grip.position.set(x, y, z);
    const hold = GameData.KNIFE_SKINS[knifeId].motion.third;
    pitch += hold.pitch - 0.42;
    grip.rotation.set(pitch, hold.yaw, hold.roll);
    // 握柄中心對準前臂的掌心錨點，轉動時始終繞掌心。
    knife.rotation.y = Math.PI;
    knife.position.z = KNIFE_3P_FIT[knifeId].handleZ * knife.scale.z;
    grip.add(knife);
    host.add(grip);
    walker.userData.knifeMotion = {
      grip, pitch, hold, wrist: pitch, bladeInertia: knifeId === 'knife_katana' ? 0.62 : 1,
      butterfly: knife.getObjectByName('butterflyHandleR')
    };
    return walker.userData.knifeMotion;
  }

  function updateThirdPersonKnifeMotion(walker, dt, phase, stride, run, sprint, slide, now) {
    const motion = walker.userData.knifeMotion;
    if (!motion) return;
    const { grip, pitch, hold, bladeInertia, butterfly, fallbackArm } = motion;
    const step = Math.cos(phase);
    const impact = Math.sin(phase * 2 - 0.5);
    const swing = run * (0.22 + 0.16 * sprint) * stride;
    const slideRattle = slide * Math.sin(now * 34);

    // 手肘比肩膀晚半拍，滑鏟時向外抬刀，讓刀尖離開大腿。
    const shoulder = -swing - 0.24 * slide;
    const elbow = run * ((0.10 + 0.10 * sprint) * step - 0.06 * stride) - 0.24 * slide;
    if (fallbackArm) {
      fallbackArm.rotation.x = motion.shoulderX + 0.58 * run + shoulder;
      fallbackArm.rotation.z = motion.shoulderZ + 0.18 * run + 0.20 * slide;
      grip.parent.rotation.x = motion.elbowX + elbow;
    } else {
      const parts = walker.userData.animParts;
      if (parts.armR) parts.armR.obj.rotation.x += shoulder;
      if (parts.elbowR) parts.elbowR.obj.rotation.x += elbow;
    }

    const target = pitch + hold.trail * run - 0.34 * slide +
      bladeInertia * (run * ((0.12 + 0.08 * sprint) * step + 0.035 * impact) + 0.045 * slideRattle);
    const follow = 1 - Math.exp(-20 * dt);
    motion.wrist += (target - motion.wrist) * follow;
    grip.rotation.x = motion.wrist;
    grip.rotation.y = hold.yaw + bladeInertia * (run * (0.09 + 0.07 * stride) + 0.28 * slide);
    grip.rotation.z = hold.roll + bladeInertia * (run * 0.10 * step + 0.16 * slide);
    // 左柄維持掌心接觸，右柄僅在轉軸上輕微向外回彈。
    if (butterfly) butterfly.rotation.x = run * (0.014 + 0.014 * impact) + slide * 0.012 * (1 + Math.sin(now * 34));
  }

  // 刀身沿 -Z 延伸。各截面的脊線、刃口與厚度控制側影和研磨面。
  function addKnifeBlade(parent, profile, bodyM, steelM, glowM) {
    const positions = [], uvs = [], brushedIndices = [], steelIndices = [];
    const geometry = new THREE.BufferGeometry();
    const length = profile.at(-1)[0];
    const sections = profile.map(([u, spine, edge, half]) => {
      const shoulder = THREE.MathUtils.lerp(spine, edge, 0.66);
      const edgeHalf = half * 0.1;
      return [
        [half * 0.64, spine], [half, THREE.MathUtils.lerp(spine, edge, 0.14)],
        [half, shoulder], [edgeHalf, edge], [-edgeHalf, edge], [-half, shoulder],
        [-half, THREE.MathUtils.lerp(spine, edge, 0.14)], [-half * 0.64, spine]
      ].map(([x, y]) => [x, y, -u]);
    });

    for (let face = 0; face < 8; face++) {
      const vertex = positions.length / 3;
      const indices = face === 1 || face === 5 ? brushedIndices : steelIndices;
      sections.forEach((section, i) => {
        positions.push(...section[face], ...section[(face + 1) % 8]);
        uvs.push(profile[i][0] / length, 0, profile[i][0] / length, 1);
        if (!i) return;
        const a = vertex + i * 2 - 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      });
    }

    [sections[0], sections.at(-1)].forEach((section, end) => {
      const vertex = positions.length / 3;
      section.forEach(point => { positions.push(...point); uvs.push(0, 0); });
      for (let i = 1; i < 7; i++) {
        if (end) steelIndices.push(vertex, vertex + i, vertex + i + 1);
        else steelIndices.push(vertex, vertex + i + 1, vertex + i);
      }
    });

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(brushedIndices.concat(steelIndices));
    geometry.addGroup(0, brushedIndices.length, 0);
    geometry.addGroup(brushedIndices.length, steelIndices.length, 1);
    geometry.computeVertexNormals();
    const blade = new THREE.Mesh(geometry, [bodyM, steelM]);
    blade.name = 'knifeBlade';
    parent.add(blade);

    // 左右刀面各嵌一條短光紋，刃鋒保留金屬反光。
    const inlay = [], inlayIndices = [];
    for (const side of [-1, 1]) {
      profile.slice(1, -1).forEach(([u, spine, edge, half], i, rows) => {
        const ratio = 0.40 + Math.sin(u / length * Math.PI) * 0.07;
        const center = THREE.MathUtils.lerp(spine, edge, ratio);
        const width = Math.min(0.0017, (spine - edge) * 0.055) * (i === 0 || i === rows.length - 1 ? 0.12 : 1);
        const x = side * (half + 0.00022);
        const a = inlay.length / 3;
        inlay.push(x, center + width, -u, x, center - width, -u);
        if (i) inlayIndices.push(a - 2, a - 1, a, a - 1, a + 1, a);
      });
    }
    const inlayGeo = new THREE.BufferGeometry();
    inlayGeo.setAttribute('position', new THREE.Float32BufferAttribute(inlay, 3));
    inlayGeo.setIndex(inlayIndices);
    inlayGeo.computeVertexNormals();
    parent.add(new THREE.Mesh(inlayGeo, glowM));
  }

  function createKnifeModel(knifeId = 'knife_default', opts = {}) {
    knifeId = getKnifeModelId(knifeId);
    if (window.GameGLB && GameGLB.hasCustom('knife_' + knifeId)) {
      const customK = GameGLB.getNormalizedClone('knife_' + knifeId, 0.68);
      if (customK) return customK;
    }

    const g = new THREE.Group();
    // 正式刀模到貨即用，未到貨先以程序化刀模頂上並於背景下載。
    const asset = window.GameGLB?.hasRaw('builtin_' + knifeId) && GameGLB.getRawClone('builtin_' + knifeId);
    if (!asset && GameData.KNIFE_SKINS[knifeId]?.modelFile) {
      const loading = window.GameGLB?.ensureKnifeLoaded?.(knifeId);
      if (loading) g.userData.assetsReady = loading;
    }
    const k = GameData.KNIFE_SKINS[knifeId] || GameData.KNIFE_SKINS.knife_default;
    const bodyM = new THREE.MeshStandardMaterial({
      color: new THREE.Color(k.body).lerp(new THREE.Color(0x879db3), 0.25),
      roughness: 0.32, metalness: 0.78, envMapIntensity: 1.25,
      bumpMap: getBrushedGunTex(), bumpScale: 0.0007
    });
    const steelM = new THREE.MeshStandardMaterial({
      color: 0xbacbdd, roughness: 0.22, metalness: 0.78, envMapIntensity: 1.4
    });
    const accM = new THREE.MeshStandardMaterial({
      color: k.accent, roughness: 0.31, metalness: 0.58, envMapIntensity: 1.2
    });
    const glowM = new THREE.MeshStandardMaterial({
      color: k.emissive, emissive: k.emissive, emissiveIntensity: 0.72,
      roughness: 0.34, metalness: 0.1, side: THREE.DoubleSide
    });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x202434, roughness: 0.62, metalness: 0.22 });

    function gripPlate(shape, depth, material, bevel = 0.0018) {
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6
      });
      geometry.translate(0, 0, -depth / 2);
      geometry.rotateY(Math.PI / 2);
      return new THREE.Mesh(geometry, material);
    }

    function addGripCore(length, center, oval, material) {
      const radius = 0.018;
      const profile = [
        [0.014, -length / 2], [radius, -0.42 * length], [radius * 0.96, 0],
        [radius * 1.06, length * 0.42], [0.014, length / 2]
      ].map(([radius, y]) => new THREE.Vector2(radius, y));
      const grip = new THREE.Mesh(new THREE.LatheGeometry(profile, 14), material);
      grip.position.z = center;
      grip.rotation.x = Math.PI / 2;
      grip.scale.z = oval;
      g.add(grip);
    }

    if (asset) g.add(asset);
    else if (knifeId === 'knife_butterfly') {
      const shell = new THREE.Shape();
      shell.moveTo(0.014, 0.005);
      shell.quadraticCurveTo(0.016, 0.014, 0.002, 0.014);
      shell.lineTo(-0.246, 0.011);
      shell.quadraticCurveTo(-0.262, 0.008, -0.263, 0);
      shell.quadraticCurveTo(-0.262, -0.008, -0.246, -0.011);
      shell.lineTo(0.002, -0.014);
      shell.quadraticCurveTo(0.016, -0.014, 0.014, -0.005);
      shell.closePath();
      for (const z of [0.061, 0.128, 0.195]) {
        const slot = new THREE.Path();
        slot.absellipse(-z, 0, 0.023, 0.0056, 0, Math.PI * 2, true);
        shell.holes.push(slot);
      }
      for (const side of [-1, 1]) {
        const handle = new THREE.Group();
        handle.name = side > 0 ? 'butterflyHandleL' : 'butterflyHandleR';
        handle.position.set(0, side * 0.016, 0.02);
        handle.add(gripPlate(shell, 0.012, accM, 0.0012));
        handle.add(cyl(0.008, 0.008, 0.023, 10, steelM, 0, 0, 0, 0, Math.PI / 2));
        handle.add(cyl(0.004, 0.004, 0.020, 8, darkM, 0, 0, 0.242, 0, Math.PI / 2));
        handle.add(bevelBox(0.014, 0.004, 0.024, steelM, 0, -side * 0.008, 0.258, 0.001));
        g.add(handle);
      }
      g.add(bevelBox(0.010, 0.035, 0.050, darkM, 0, 0, 0.010, 0.002));
      addKnifeBlade(g, [
        [-0.010, 0.013, -0.013, 0.0046], [0.038, 0.018, -0.024, 0.0052],
        [0.090, 0.024, -0.025, 0.0054], [0.166, 0.029, -0.022, 0.0052],
        [0.235, 0.031, -0.024, 0.0048], [0.301, 0.030, -0.028, 0.0044],
        [0.352, 0.026, -0.026, 0.0037], [0.390, 0.018, -0.018, 0.0027],
        [0.420, 0.010, -0.008, 0.0015], [0.447, 0.002, 0.001, 0.0004]
      ], bodyM, steelM, glowM);
    } else if (knifeId === 'knife_karambit') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.009, 7, 18), accM);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0, -0.014, 0.213);
      const ringRim = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.003, 6, 18), bodyM);
      ringRim.rotation.copy(ring.rotation);
      ringRim.position.copy(ring.position).x = 0.008;
      const ringRimBack = ringRim.clone();
      ringRimBack.position.x = -0.008;

      const grip = new THREE.Shape();
      grip.moveTo(0.012, 0.017);
      grip.quadraticCurveTo(-0.105, 0.037, -0.188, 0.012);
      grip.lineTo(-0.192, -0.019);
      grip.quadraticCurveTo(-0.172, -0.032, -0.145, -0.020);
      grip.quadraticCurveTo(-0.123, -0.016, -0.103, -0.025);
      grip.quadraticCurveTo(-0.077, -0.030, -0.063, -0.021);
      grip.quadraticCurveTo(-0.036, -0.014, -0.020, -0.027);
      grip.quadraticCurveTo(-0.001, -0.032, 0.012, -0.020);
      grip.closePath();
      g.add(ring, ringRim, ringRimBack, gripPlate(grip, 0.023, darkM, 0.0026));
      for (const z of [0.038, 0.141, 0.173]) {
        g.add(cyl(0.0045, 0.0045, 0.031, 8, steelM, 0, 0.004, z, 0, Math.PI / 2));
      }
      addKnifeBlade(g, [
        [-0.006, 0.021, -0.021, 0.0064], [0.028, 0.033, -0.019, 0.0065],
        [0.071, 0.039, -0.020, 0.0062], [0.114, 0.038, -0.026, 0.0057],
        [0.156, 0.030, -0.037, 0.0052], [0.195, 0.014, -0.052, 0.0047],
        [0.233, -0.009, -0.069, 0.0040], [0.266, -0.035, -0.085, 0.0032],
        [0.294, -0.065, -0.102, 0.0026], [0.316, -0.094, -0.117, 0.0018],
        [0.333, -0.123, -0.134, 0.0010], [0.344, -0.145, -0.146, 0.0003]
      ], bodyM, steelM, glowM);
    } else if (knifeId === 'knife_katana') {
      addGripCore(0.300, 0.181, 1.35, accM);
      // 交錯斜帶採橢圓截面，兩側露出菱形底色。
      for (let i = 0; i < 9; i++) {
        for (const angle of [-0.46, 0.46]) {
          const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0038, 4, 12), darkM);
          wrap.scale.y = 1.34;
          wrap.rotation.x = angle;
          wrap.position.z = 0.052 + i * 0.031;
          g.add(wrap);
        }
      }
      const guardShape = new THREE.Shape();
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * (i + 0.5) / 4;
        const x = Math.cos(a) * 0.045, y = Math.sin(a) * 0.057;
        if (i === 0) guardShape.moveTo(x, y);
        else guardShape.lineTo(x, y);
      }
      guardShape.closePath();
      const guard = gripPlate(guardShape, 0.010, accM, 0.0024);
      guard.rotation.y = -Math.PI / 2;
      guard.position.z = 0.025;
      g.add(guard);
      g.add(bevelBox(0.029, 0.064, 0.009, darkM, 0, 0, 0.033, 0.002));
      g.add(bevelBox(0.019, 0.048, 0.039, accM, 0, 0.002, 0.002, 0.002));
      g.add(bevelBox(0.033, 0.047, 0.024, accM, 0, 0, 0.333, 0.002));
      addKnifeBlade(g, [
        [-0.006, 0.024, -0.020, 0.0049], [0.085, 0.024, -0.020, 0.0049],
        [0.179, 0.025, -0.018, 0.0048], [0.286, 0.029, -0.014, 0.0046],
        [0.399, 0.035, -0.008, 0.0043], [0.513, 0.044, 0.001, 0.0040],
        [0.623, 0.055, 0.013, 0.0038], [0.729, 0.067, 0.028, 0.0035],
        [0.816, 0.079, 0.041, 0.0030], [0.863, 0.085, 0.053, 0.0025],
        [0.898, 0.088, 0.066, 0.0019], [0.925, 0.088, 0.078, 0.0012],
        [0.945, 0.086, 0.085, 0.0003]
      ], bodyM, steelM, glowM);
    } else {
      addGripCore(0.245, 0.153, 1.19, darkM);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const tread = bevelBox(0.008, 0.026, 0.010, accM, side * 0.017, 0, 0.065 + 0.033 * i, 0.001);
          tread.rotation.x = side * 0.31;
          g.add(tread);
        }
      }
      const guard = new THREE.Shape();
      guard.moveTo(0.015, 0.031);
      guard.lineTo(0.006, 0.039);
      guard.lineTo(-0.021, 0.028);
      guard.lineTo(-0.032, -0.037);
      guard.lineTo(-0.019, -0.051);
      guard.lineTo(-0.006, -0.040);
      guard.lineTo(0.012, -0.023);
      guard.closePath();
      g.add(gripPlate(guard, 0.031, accM, 0.0028));
      g.add(bevelBox(0.023, 0.045, 0.035, steelM, 0, 0.002, -0.006, 0.002));
      g.add(bevelBox(0.034, 0.044, 0.022, steelM, 0, 0, 0.278, 0.002));
      addKnifeBlade(g, [
        [-0.011, 0.019, -0.018, 0.0062], [0.035, 0.025, -0.023, 0.0061],
        [0.086, 0.031, -0.027, 0.0059], [0.158, 0.033, -0.027, 0.0055],
        [0.252, 0.033, -0.025, 0.0050], [0.352, 0.032, -0.022, 0.0047],
        [0.433, 0.030, -0.017, 0.0044], [0.483, 0.027, -0.010, 0.0037],
        [0.519, 0.022, 0.001, 0.0025], [0.552, 0.014, 0.013, 0.0004]
      ], bodyM, steelM, glowM);
    }

    if (opts && opts.withHand) {
      const gripZ = KNIFE_3P_FIT[knifeId].handleZ;
      const hand = buildColumnHand(1, gloveMaterials(opts.handAccent || 0x38bdf8, opts.handBody), 0.016);
      hand.name = 'knifeGripHand';
      hand.position.set(0, 0, gripZ);
      hand.rotation.set(-Math.PI / 2, 1.35, 0);
      g.add(hand);

      const wristAnchor = new THREE.Object3D();
      hand.updateMatrix();
      wristAnchor.position.copy(hand.userData.anchor).applyMatrix4(hand.matrix);
      g.add(wristAnchor);
      g.userData.wristAnchor = wristAnchor;
    }

    return g;
  }

  // Ejected spent curved tactical rifle magazine for realistic 3D reload VFX
  function createEjectedMag(skinId = 'default') {
    const g = new THREE.Group();
    const darkM = mat(0x161d2b, 0x000000, 0.38, 0.72);
    const steelM = mat(0x7c8ea3, 0x000000, 0.25, 0.88);
    const top = bevelBox(0.028, 0.11, 0.058, darkM, 0, 0.04, 0, 0.004);
    top.rotation.x = -0.14;
    const bot = bevelBox(0.027, 0.10, 0.056, darkM, 0, -0.05, -0.022, 0.004);
    bot.rotation.x = -0.32;
    const plate = bevelBox(0.032, 0.015, 0.064, steelM, 0, -0.10, -0.042, 0.003);
    plate.rotation.x = -0.32;
    g.add(top, bot, plate);
    

    return g;
  }

  // ==================== HIGH-DETAIL AAA CYBERPUNK MECHA EXOSKELETON ====================
  function capturePosePivot(obj) {
    return obj ? { obj, rx: obj.rotation.x, ry: obj.rotation.y, rz: obj.rotation.z, y: obj.position.y } : null;
  }

  function buildCyberHumanoid(primaryColor, accentColor, armorLv, isBoss, loadout, walkerId = null) {
    const g = new THREE.Group();
    g.userData.operatorId = walkerId;
    // Per-Walker signature palette override when using default skin so all 4 Walkers look unmistakably distinct!
    const walkerPalettes = {
      vanguard: { body: 0x242c3c, plate: 0xff6b35, glow: 0xff8c42 },
      phantom:  { body: 0x1a2232, plate: 0x2cf4ff, glow: 0x2cf4ff },
      aegis:    { body: 0xd6e2ee, plate: 0x18ffa8, glow: 0x18ffa8 },
      bastion:  { body: 0x2a3648, plate: 0x56a8ff, glow: 0x38d0ff },
      nova:     { body: 0x1f3a7a, plate: 0xe4e8f2, glow: 0x3ee0ff },
      umbra:    { body: 0xf5f0fa, plate: 0xd4c4e8, glow: 0xb8a0e0 },
      solis:    { body: 0xfffdf5, plate: 0xf5e3a9, glow: 0xffd96a },
      vulcan:   { body: 0x1a1a22, plate: 0xc99a2e, glow: 0xff4a3a }
    };
    const isDefaultBody = (primaryColor === 0x1e2c44 || primaryColor === 0x1c283d || primaryColor === 0x23344d || primaryColor === 0x1e293b);
    const wp = (walkerId && isDefaultBody) ? walkerPalettes[walkerId] : null;
    const useBody = wp ? wp.body : primaryColor;
    const usePlate = wp ? wp.plate : accentColor;
    const useGlow = wp ? wp.glow : accentColor;

    // AAA Matte Satin Tactical PBR Materials (soft sculpted shading, zero tin-foil glare, zero plastic blocks!)
    const bodyM = new THREE.MeshStandardMaterial({ color: useBody, roughness: 0.46, metalness: 0.30, bumpMap: getMetalBump(), bumpScale: 0.006 });
    const plateM = new THREE.MeshStandardMaterial({ color: usePlate, roughness: 0.36, metalness: 0.48, emissive: usePlate, emissiveIntensity: 0.05, bumpMap: getMetalBump(), bumpScale: 0.006 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x121824, roughness: 0.58, metalness: 0.38, bumpMap: getMetalBump(), bumpScale: 0.005 });
    const suitM = new THREE.MeshStandardMaterial({ color: 0x1b2332, roughness: 0.70, metalness: 0.16, bumpMap: getMetalBump(), bumpScale: 0.005 });
    const chromeM = new THREE.MeshStandardMaterial({ color: 0x90a8c0, roughness: 0.25, metalness: 0.85 });
    const glowM = new THREE.MeshStandardMaterial({ color: useGlow, emissive: useGlow, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.2 });
    const visorGlassM = new THREE.MeshStandardMaterial({ color: 0x050e1c, emissive: useGlow, emissiveIntensity: 0.85, roughness: 0.10, metalness: 0.88 });
    const pouchM = new THREE.MeshStandardMaterial({ color: 0x202a38, roughness: 0.80, metalness: 0.10 });

    const isHeavy = walkerId === 'bastion' || walkerId === 'vulcan';
    const isAgile = walkerId === 'vanguard' || walkerId === 'phantom';
    const bulk = isHeavy ? 1.10 : (isAgile ? 0.94 : 1.0);
    const legWidth = isHeavy ? 1.16 : (isAgile ? 1.07 : 1.11);
    const legLength = isHeavy ? 0.94 : 0.96;
    const waistDrop = 0.88 * (1 - legLength);

    function latheSeg(pts, matRef, segs = 12) {
      return new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), Math.min(segs, 14)), matRef);
    }
    function armorPoly(pts, depth, matRef, bevel = 0.012) {
      const sh = new THREE.Shape();
      pts.forEach(([x, y], i) => { if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y); });
      sh.closePath();
      const cb = Math.min(bevel, depth * 0.25, polyExtent(pts) * 0.05);
      let geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: cb > 0, bevelThickness: cb, bevelSize: cb, bevelSegments: 1, curveSegments: 1 });
      geo.center();
      geo = indexAndSmoothExtrude(geo, 0.58);
      return new THREE.Mesh(geo, matRef);
    }
    function shellArc(rTop, rBot, h, aStart, aLen, matRef, x = 0, y = 0, z = 0) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 10, 1, false, aStart, aLen), matRef.clone());
      m.material.side = THREE.DoubleSide;
      m.position.set(x, y, z);
      return m;
    }

    // ---------- 1. ANATOMICAL MUSCULAR LEGS + FITTED ARMOR GREAVES + TACTICAL BOOTS ----------
    function buildTacticalLeg(side) {
      const leg = new THREE.Group();
      // Grounded Tactical Combat Boot (sole at local y = -0.44 -> world y = 0.0)
      leg.add(bevelBox(0.106 * bulk, 0.032, 0.235, darkM, 0, -0.424, 0.038, 0.008));
      leg.add(sphere(0.056 * bulk, bodyM, 0, -0.388, 0.088, 0.92, 0.62, 1.45));
      leg.add(cyl(0.050 * bulk, 0.054 * bulk, 0.09, 10, darkM, 0, -0.35, -0.005));

      // Sculpted Anatomical Calf + Fitted Contoured Greave (zero LEGO bricks!)
      leg.add(latheSeg([
        [0.048 * bulk, -0.31], [0.056 * bulk, -0.21], [0.072 * bulk, -0.08], [0.066 * bulk, 0.02], [0.056 * bulk, 0.08]
      ], suitM, 18));
      leg.add(shellArc(0.073 * bulk, 0.056 * bulk, 0.29, -1.0, 2.0, bodyM, 0, -0.12, 0.006));
      leg.add(shellArc(0.076 * bulk, 0.060 * bulk, 0.16, -0.52, 1.04, plateM, 0, -0.10, 0.010));
      leg.add(bevelBox(0.010, 0.13, 0.014, glowM, side * 0.068 * bulk, -0.11, 0.016, 0.002));

      // Sculpted Rounded-Hex Knee Guard
      leg.add(sphere(0.062 * bulk, darkM, 0, 0.095, 0.004, 0.95, 1.05, 1.05));
      const kneeCap = armorPoly([[-0.042, -0.030], [0.042, -0.030], [0.050, 0.010], [0.028, 0.048], [-0.028, 0.048], [-0.050, 0.010]], 0.026, plateM, 0.008);
      kneeCap.position.set(0, 0.102, 0.062 * bulk);
      kneeCap.rotation.x = -0.14;
      leg.add(kneeCap);

      // Sculpted Athletic Thigh + Fitted Outer Thigh Armor + Tactical Holster
      leg.add(latheSeg([
        [0.062 * bulk, 0.12], [0.086 * bulk, 0.24], [0.096 * bulk, 0.37], [0.088 * bulk, 0.46]
      ], suitM, 18));
      leg.add(shellArc(0.099 * bulk, 0.082 * bulk, 0.26, -1.05, 2.10, bodyM, 0, 0.29, 0.006));
      leg.add(shellArc(0.101 * bulk, 0.088 * bulk, 0.18, side > 0 ? 0.65 : -2.15, 1.5, plateM, 0, 0.30, 0));
      leg.add(cyl(0.098 * bulk, 0.096 * bulk, 0.024, 14, darkM, 0, 0.24, 0));
      if (side > 0) {
        leg.add(bevelBox(0.034, 0.12, 0.068, pouchM, 0.102 * bulk, 0.27, 0.010, 0.007));
      }

      leg.traverse(o => { if (o.isMesh) o.userData.hitbox = 'leg'; });
      leg.scale.set(legWidth, legLength, legWidth);
      return leg;
    }

    // Natural Connected Athletic Stance (hips at ±0.118 so zero awkward crotch gap!)
    const legL = buildTacticalLeg(-1);
    legL.position.set(-0.118, 0.44 * legLength, 0.030);
    legL.rotation.set(-0.04, 0.14, -0.055);
    legL.name = 'legL';
    const legR = buildTacticalLeg(1);
    legR.position.set(0.118, 0.44 * legLength, -0.035);
    legR.rotation.set(0.04, -0.18, 0.055);
    legR.name = 'legR';
    g.add(legL, legR);

    // ---------- 2. SCULPTED PELVIS, BATTLE BELT & WAIST ----------
    const pelvis = latheSeg([
      [0.105 * bulk, 0.80], [0.165 * bulk, 0.87], [0.168 * bulk, 0.95], [0.140 * bulk, 1.01]
    ], darkM, 20);
    pelvis.scale.set(1.06, 1.0, 0.72);
    const hipL = sphere(0.088 * bulk, suitM, -0.118, 0.86, 0.01);
    const hipR = sphere(0.088 * bulk, suitM, 0.118, 0.86, -0.01);
    const codpiece = armorPoly([[-0.055, -0.072], [0.055, -0.072], [0.078, 0.022], [0.062, 0.064], [-0.062, 0.064], [-0.078, 0.022]], 0.046, bodyM, 0.010);
    codpiece.position.set(0, 0.875, 0.102 * bulk);
    const beltRing = cyl(0.168 * bulk, 0.170 * bulk, 0.056, 20, darkM, 0, 0.965, 0);
    beltRing.scale.set(1.06, 1.0, 0.75);
    const beltBuckle = bevelBox(0.072, 0.046, 0.028, plateM, 0, 0.965, 0.128 * bulk, 0.007);
    const beltLed = bevelBox(0.036, 0.014, 0.012, glowM, 0, 0.965, 0.144 * bulk, 0.002);
    const beltPouchL = bevelBox(0.044, 0.082, 0.064, pouchM, -0.178 * bulk, 0.95, 0.035, 0.007);
    const beltPouchR = bevelBox(0.044, 0.082, 0.064, pouchM, 0.178 * bulk, 0.95, 0.015, 0.007);
    [pelvis, hipL, hipR, codpiece, beltRing, beltBuckle, beltLed, beltPouchL, beltPouchR].forEach(m => {
      m.userData.hitbox = 'lower';
      m.position.y -= waistDrop;
    });
    g.add(pelvis, hipL, hipR, codpiece, beltRing, beltBuckle, beltLed, beltPouchL, beltPouchR);
    const lowerPartCount = g.children.length;

    // ---------- 3. ATHLETIC V-TAPER TORSO + CONTOURED BALLISTIC CHEST ARMOR ----------
    const torsoCore = latheSeg([
      [0.138 * bulk, 0.98 - waistDrop], [0.136 * bulk, 1.07], [0.164 * bulk, 1.21], [0.210 * bulk, 1.37], [0.196 * bulk, 1.49], [0.102 * bulk, 1.56]
    ], suitM, 22);
    torsoCore.scale.set(1.08, 1.0, 0.75);
    torsoCore.userData.hitbox = 'upper';
    g.add(torsoCore);

    // Contoured Chest Armor Shell + Angled Pectoral Facets + Sternum Core
    const chestShell = shellArc(0.208 * bulk, 0.168 * bulk, 0.25, -1.22, 2.44, bodyM, 0, 1.36, 0.008);
    chestShell.scale.set(1.06, 1.0, 0.72);
    const backShell = shellArc(0.202 * bulk, 0.162 * bulk, 0.26, Math.PI - 1.1, 2.2, bodyM, 0, 1.36, -0.006);
    backShell.scale.set(1.05, 1.0, 0.72);
    const chestPlate = armorPoly([
      [-0.125, -0.11], [0.125, -0.11], [0.185, 0.025], [0.155, 0.125], [0.068, 0.145], [-0.068, 0.145], [-0.155, 0.125], [-0.185, 0.025]
    ], 0.042, plateM, 0.012);
    chestPlate.position.set(0, 1.375, 0.132 * bulk);
    const sternumFrame = bevelBox(0.068, 0.094, 0.030, darkM, 0, 1.385, 0.154 * bulk, 0.008);
    const sternumCore = cyl(0.024, 0.024, 0.016, 6, glowM, 0, 1.385, 0.170 * bulk, Math.PI / 2);
    // Sculpted collarbone titanium stabilization struts + angled pectoral accents
    [-1, 1].forEach(s => {
      const strut = bevelBox(0.048, 0.024, 0.145, chromeM, s * 0.115 * bulk, 1.525, 0.025, 0.006);
      strut.rotation.z = -s * 0.18;
      strut.userData.hitbox = 'upper';
      const pecSeam = bevelBox(0.068, 0.012, 0.014, glowM, s * 0.092 * bulk, 1.435, 0.152 * bulk, 0.002);
      pecSeam.rotation.z = -s * 0.24;
      pecSeam.userData.hitbox = 'upper';
      g.add(strut, pecSeam);
    });
    // 3 Compact MOLLE Rifle Mag Pouches along lower chest
    for (let mi = -1; mi <= 1; mi++) {
      const magP = bevelBox(0.058, 0.092, 0.036, pouchM, mi * 0.072, 1.225, 0.138 * bulk, 0.006);
      magP.userData.hitbox = 'upper';
      g.add(magP);
    }
    const ab1 = shellArc(0.154 * bulk, 0.145 * bulk, 0.062, -0.88, 1.76, darkM, 0, 1.14, 0.010); ab1.scale.set(1.05, 1.0, 0.72);
    const ab2 = shellArc(0.146 * bulk, 0.140 * bulk, 0.058, -0.82, 1.64, plateM, 0, 1.06, 0.010); ab2.scale.set(1.05, 1.0, 0.72);
    const spinePack = bevelBox(0.175 * bulk, 0.25, 0.076, darkM, 0, 1.36, -0.152 * bulk, 0.018);
    const spineCore = cyl(0.018, 0.018, 0.17, 12, glowM, 0, 1.36, -0.188 * bulk);
    // Layered armored exo-vertebrae along spine pack
    for (let vi = 0; vi < 4; vi++) {
      const vert = bevelBox(0.088 * bulk, 0.032, 0.026, plateM, 0, 1.24 + vi * 0.062, -0.184 * bulk, 0.006);
      vert.userData.hitbox = 'upper';
      g.add(vert);
    }
    [chestShell, backShell, chestPlate, sternumFrame, sternumCore, ab1, ab2, spinePack, spineCore].forEach(m => { m.userData.hitbox = 'upper'; });
    g.add(chestShell, backShell, chestPlate, sternumFrame, sternumCore, ab1, ab2, spinePack, spineCore);

    // ---------- 4. SCULPTED ARTICULATED ARMS & SLEEK TAPERED PAULDRONS ----------
    function buildArticulatedArm(side, elbowBendX, elbowBendY, elbowBendZ) {
      const shoulderGrp = new THREE.Group();
      shoulderGrp.add(sphere(0.062 * bulk, suitM, 0, 0, 0));
      shoulderGrp.add(latheSeg([[0.046 * bulk, -0.22], [0.058 * bulk, -0.11], [0.060 * bulk, 0.0]], suitM, 14));
      shoulderGrp.add(shellArc(0.064 * bulk, 0.053 * bulk, 0.16, side > 0 ? 0.2 : -2.1, 1.9, bodyM, 0, -0.11, 0));

      const elbowGrp = new THREE.Group();
      elbowGrp.name = side > 0 ? 'ProceduralRightForearm' : 'ProceduralLeftForearm';
      elbowGrp.position.set(0, -0.23, 0);
      elbowGrp.rotation.set(elbowBendX, elbowBendY, elbowBendZ);
      elbowGrp.add(sphere(0.046 * bulk, darkM, 0, 0, 0));
      elbowGrp.add(latheSeg([[0.038 * bulk, -0.23], [0.052 * bulk, -0.09], [0.048 * bulk, 0.0]], suitM, 14));
      elbowGrp.add(shellArc(0.056 * bulk, 0.044 * bulk, 0.19, -1.2, 2.4, plateM, 0, -0.115, 0.004));
      elbowGrp.add(bevelBox(0.010, 0.11, 0.014, glowM, side * 0.052 * bulk, -0.115, 0.016, 0.002));
      elbowGrp.add(bevelBox(0.056, 0.070, 0.068, darkM, 0, -0.255, 0.010, 0.015));
      elbowGrp.add(bevelBox(0.058, 0.022, 0.044, bodyM, 0, -0.238, 0.032, 0.006));
      shoulderGrp.add(elbowGrp);

      shoulderGrp.traverse(o => { if (o.isMesh) o.userData.hitbox = 'arm'; });
      return shoulderGrp;
    }

    const hasWeapon = !!(loadout && loadout.weaponId);
    const armR = hasWeapon
      ? buildArticulatedArm(1, -1.04, 0.34, 0.36)
      : buildArticulatedArm(1, -0.32, 0, 0.08);
    armR.position.set(0.235 * bulk, 1.44, 0.012);
    armR.rotation.set(hasWeapon ? -0.34 : -0.10, 0, hasWeapon ? -0.14 : -0.08);

    const armL = hasWeapon
      ? buildArticulatedArm(-1, -0.98, -0.44, -0.46)
      : buildArticulatedArm(-1, -0.28, 0, -0.08);
    armL.position.set(-0.235 * bulk, 1.44, 0.022);
    armL.rotation.set(hasWeapon ? -0.60 : -0.08, hasWeapon ? 0.36 : 0, hasWeapon ? 0.18 : 0.08);
    g.add(armL, armR);

    // Sleek Tapered Layered Shoulder Pauldrons (hugging deltoid, NOT inflated balloons & NOT boxy bricks!)
    function buildSleekPauldron(side) {
      const p = new THREE.Group();
      const cap = shellArc(0.082 * bulk, 0.094 * bulk, 0.135, side > 0 ? -0.15 : -2.65, 2.5, bodyM, 0, -0.01, 0);
      cap.rotation.z = -side * 0.28;
      const trim = shellArc(0.088 * bulk, 0.098 * bulk, 0.052, side > 0 ? -0.1 : -2.5, 2.3, plateM, 0, 0.025, 0);
      trim.rotation.z = -side * 0.34;
      const led = bevelBox(0.010, 0.016, 0.072, glowM, side * 0.088 * bulk, 0.01, 0.005, 0.002);
      led.rotation.z = -side * 0.28;
      p.add(cap, trim, led);
      p.traverse(o => { if (o.isMesh) o.userData.hitbox = 'upper'; });
      return p;
    }
    const pL = buildSleekPauldron(-1); pL.position.set(-0.238 * bulk, 1.465, 0.008);
    const pR = buildSleekPauldron(1);  pR.position.set(0.238 * bulk, 1.465, 0.008);
    g.add(pL, pR);

    if (hasWeapon) {
      if (loadout.weaponId === 'melee_katana') {
        const knifeId = getKnifeModelId(loadout.knifeId);
        const fit = KNIFE_3P_FIT[knifeId];
        const knife = createKnifeModel(knifeId);
        knife.scale.setScalar(fit.scale);
        knife.traverse(o => { if (o.isMesh) o.userData.hitbox = 'arm'; });
        const forearm = armR.getObjectByName('ProceduralRightForearm');
        const motion = mountThirdPersonKnife(g, forearm, knife, knifeId, 0, -0.255, 0.010, 0.72);
        motion.fallbackArm = armR;
        motion.shoulderX = armR.rotation.x;
        motion.shoulderZ = armR.rotation.z;
        motion.elbowX = forearm.rotation.x;
      } else {
        const gun3d = createWeaponModel(loadout.weaponId, loadout.skinId || 'default', loadout.mods || {});
        gun3d.scale.setScalar(0.92);
        gun3d.position.set(0.09, 1.175, 0.238);
        gun3d.rotation.set(0.18, Math.PI + 0.66, -0.22);
        gun3d.traverse(o => { if (o.isMesh) o.userData.hitbox = 'arm'; });
        g.add(gun3d);
      }
    }

    // ---------- 5. NECK & STREAMLINED SCI-FI TACTICAL PILOT HELMET (Sleek Spartan/Apex Look!) ----------
    g.add(latheSeg([[0.076, 1.53], [0.060, 1.59], [0.064, 1.65]], suitM, 14));

    const headGroup = new THREE.Group();
    headGroup.name = 'ProceduralHead';
    headGroup.position.set(0, 1.713, 0.012);
    headGroup.rotation.set(0.03, -0.06, 0);
    const helmetScale = isHeavy ? 0.88 : 0.91;
    headGroup.scale.setScalar(helmetScale);
    // Next-Gen Faceted Tactical Pilot Helmet (Sleek V-Visor + Sculpted Aero-Crest + Twin Respirators!)
    const cranium = sphere(0.124, bodyM, 0, 0.026, -0.012, 0.86, 1.02, 1.16);
    const crownCrest = bevelBox(0.046, 0.032, 0.215, plateM, 0, 0.130, -0.016, 0.010);
    const crownLed = bevelBox(0.014, 0.010, 0.125, glowM, 0, 0.146, -0.010, 0.002);
    // Aggressive Swept Brow Visor Hood + Rear Occipital Guard
    const browHood = shellArc(0.124, 0.129, 0.044, -1.18, 2.36, bodyM, 0, 0.068, 0.014);
    browHood.rotation.x = 0.20;
    const rearGuard = bevelBox(0.145, 0.078, 0.056, darkM, 0, -0.028, -0.115, 0.014);
    // Recessed Curved Obsidian Visor + Sharp Dual-Angle Glowing Tactical Optics
    const visorArc = shellArc(0.119, 0.113, 0.068, -1.08, 2.16, visorGlassM, 0, 0.018, 0.016);
    const visorEyeL = bevelBox(0.056, 0.014, 0.016, glowM, -0.042, 0.022, 0.128, 0.003); visorEyeL.rotation.z = -0.16; visorEyeL.rotation.y = -0.24;
    const visorEyeR = bevelBox(0.056, 0.014, 0.016, glowM, 0.042, 0.022, 0.128, 0.003);  visorEyeR.rotation.z = 0.16;  visorEyeR.rotation.y = 0.24;
    const noseBridge = bevelBox(0.018, 0.042, 0.026, plateM, 0, 0.010, 0.126, 0.004);
    // Sculpted Tapered Jaw / Twin Respirator Pods
    const jawFront = armorPoly([[-0.042, -0.046], [0.042, -0.046], [0.074, 0.014], [0.056, 0.036], [-0.056, 0.036], [-0.074, 0.014]], 0.056, darkM, 0.010);
    jawFront.position.set(0, -0.048, 0.090);
    const chinTrim = bevelBox(0.056, 0.024, 0.032, plateM, 0, -0.066, 0.108, 0.006);
    const respL = cyl(0.018, 0.020, 0.026, 10, chromeM, -0.048, -0.046, 0.102, Math.PI / 2, 0.35);
    const respR = cyl(0.018, 0.020, 0.026, 10, chromeM, 0.048, -0.046, 0.102, Math.PI / 2, -0.35);
    const cheekL = shellArc(0.116, 0.094, 0.076, -1.55, 1.12, darkM, 0, -0.046, 0.012);
    const cheekR = shellArc(0.116, 0.094, 0.076, 0.43, 1.12, darkM, 0, -0.046, 0.012);
    const earL = cyl(0.034, 0.030, 0.028, 14, darkM, -0.110, 0.006, -0.012, 0, 0, Math.PI / 2);
    const earR = cyl(0.034, 0.030, 0.028, 14, darkM, 0.110, 0.006, -0.012, 0, 0, Math.PI / 2);
    const earLedL = cyl(0.010, 0.010, 0.008, 10, glowM, -0.125, 0.006, -0.012, 0, 0, Math.PI / 2);
    const earLedR = cyl(0.010, 0.010, 0.008, 10, glowM, 0.125, 0.006, -0.012, 0, 0, Math.PI / 2);
    const helmAnt = cyl(0.0032, 0.0042, 0.13, 6, chromeM, -0.116, 0.092, -0.032);
    headGroup.add(cranium, crownCrest, crownLed, browHood, rearGuard, visorArc, visorEyeL, visorEyeR, noseBridge, jawFront, chinTrim, respL, respR, cheekL, cheekR, earL, earR, earLedL, earLedR, helmAnt);

    // ==================== FITTED 3D EQUIPPED HELMET / ARMOR / BACKPACK (CYBERPUNK) ====================
    const hideGear = !!(loadout && loadout.hideGear);
    const eqHelmetCfg = (!hideGear && loadout && loadout.helmetId && GameData.HELMETS) ? GameData.HELMETS[loadout.helmetId] : null;
    if (eqHelmetCfg) {
      const hOverlay = buildCyberHelmetGroup(eqHelmetCfg, 0.128);
      hOverlay.position.set(0, 0.012, -0.008);
      hOverlay.rotation.x = -0.05;
      hOverlay.traverse(o => { if (o.isMesh) { o.userData.hitbox = 'head'; o.userData.isEquippedGear = true; } });
      headGroup.add(hOverlay);
    }

    const eqArmorCfg = (!hideGear && loadout && loadout.armorId && GameData.ARMORS) ? GameData.ARMORS[loadout.armorId] : null;
    if (eqArmorCfg) {
      const aGrp = buildCyberArmorGroup(eqArmorCfg, 0.32 * bulk, 0.30, 0.20 * bulk);
      aGrp.position.set(0, 1.31, 0.0);
      aGrp.traverse(o => { if (o.isMesh) { o.userData.hitbox = 'upper'; o.userData.isEquippedGear = true; } });
      g.add(aGrp);
    }

    const eqBagCfg = (!hideGear && loadout && loadout.backpackId && GameData.BACKPACKS) ? GameData.BACKPACKS[loadout.backpackId] : null;
    if (eqBagCfg) {
      const cells = (eqBagCfg.cols || 4) * (eqBagCfg.rows || 4);
      const bScale = cells >= 30 ? 1.08 : (cells >= 20 ? 0.96 : (cells >= 12 ? 0.86 : 0.74));
      const bagGroup = buildCyberBackpackGroup(eqBagCfg, bScale);
      bagGroup.position.set(0, 1.33, -0.102 * bulk - (eqArmorCfg ? 0.016 : 0.002));
      bagGroup.rotation.x = 0.04;
      bagGroup.traverse(o => { if (o.isMesh) { o.userData.hitbox = 'upper'; o.userData.isEquippedGear = true; } });
      g.add(bagGroup);
    }

    headGroup.traverse(o => { if (o.isMesh) o.userData.hitbox = 'head'; });
    g.add(headGroup);

    // Boss Quantum Halo
    if (isBoss && armorLv >= 4) {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.036, 10, 28),
        glowM
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 2.22, 0);
      halo.name = 'BossHalo';
      g.add(halo);
    }

    // Distinct Faceted Tactical Archetype Gear per Rift Walker (NO balloon spheres!)
    if (walkerId === 'vanguard') {
      [-0.085, 0.085].forEach(nx => {
        const pod = bevelBox(0.064, 0.20, 0.078, darkM, nx, 1.35, -0.21, 0.012);
        pod.rotation.x = 0.22;
        const noz = cyl(0.026, 0.034, 0.040, 12, glowM, nx, 1.24, -0.23, 0.22);
        g.add(pod, noz);
      });
      [-1, 1].forEach(s => {
        const fin = bevelBox(0.016, 0.062, 0.145, plateM, s * 0.118, 0.065, -0.045, 0.004);
        fin.rotation.x = 0.32; fin.rotation.y = s * 0.14;
        headGroup.add(fin);
      });
    } else if (walkerId === 'phantom') {
      // Sleek Recon Tactical Cowl + Quad-Lens Panoramic NVG Mount + Long-Range Antenna (NO blocky head cube!)
      const nvgBridge = bevelBox(0.138, 0.024, 0.032, darkM, 0, 0.076, 0.118, 0.006);
      headGroup.add(nvgBridge);
      [-0.052, -0.018, 0.018, 0.052].forEach(lx => {
        headGroup.add(cyl(0.0125, 0.0135, 0.042, 10, chromeM, lx, 0.072, 0.132, Math.PI / 2));
        headGroup.add(cyl(0.0085, 0.0085, 0.008, 10, glowM, lx, 0.072, 0.154, Math.PI / 2));
      });
      const reconCollar = shellArc(0.155, 0.175, 0.072, -2.2, 4.4, darkM, 0, 1.56, -0.01);
      g.add(reconCollar);
      g.add(cyl(0.004, 0.004, 0.30, 6, chromeM, -0.142, 1.66, -0.155));
    } else if (walkerId === 'aegis') {
      [-1, 1].forEach(s => {
        const wing = bevelBox(0.022, 0.28, 0.115, plateM, s * 0.155, 1.42, -0.21, 0.008);
        wing.rotation.z = -s * 0.24; wing.rotation.y = -s * 0.28;
        const tip = bevelBox(0.014, 0.20, 0.024, glowM, s * 0.185, 1.44, -0.24, 0.003);
        tip.rotation.z = -s * 0.24;
        g.add(wing, tip);
      });
      g.add(bevelBox(0.088, 0.024, 0.018, glowM, 0, 1.37, -0.215, 0.003));
      g.add(bevelBox(0.024, 0.088, 0.018, glowM, 0, 1.37, -0.215, 0.003));
    } else if (walkerId === 'bastion') {
      // Heavy Juggernaut Blast Collar + Layered Heavy Angular Shoulder Shields + Forearm Energy Buckler
      const blastCollar = bevelBox(0.32, 0.082, 0.25, plateM, 0, 1.56, 0.005, 0.016);
      g.add(blastCollar);
      [-1, 1].forEach(s => {
        const heavyShield = bevelBox(0.052, 0.195, 0.22, plateM, s * 0.305, 1.47, 0.005, 0.014);
        heavyShield.rotation.z = -s * 0.18;
        const heavyTrim = bevelBox(0.016, 0.16, 0.18, darkM, s * 0.332, 1.46, 0.005, 0.006);
        heavyTrim.rotation.z = -s * 0.18;
        g.add(heavyShield, heavyTrim);
      });
      const buckler = cyl(0.105, 0.105, 0.022, 6, plateM, -0.09, 1.20, 0.26, Math.PI / 2, 0.35);
      const bucklerCore = cyl(0.058, 0.058, 0.026, 6, glowM, -0.09, 1.20, 0.262, Math.PI / 2, 0.35);
      g.add(buckler, bucklerCore);
    }

    const upper = new THREE.Group();
    upper.name = 'ProceduralUpper';
    upper.position.y = 0.98 - waistDrop;
    for (const part of g.children.slice(lowerPartCount)) {
      if (part.name === 'BossHalo') continue;
      part.position.y -= upper.position.y;
      upper.add(part);
    }
    g.add(upper);
    g.userData.animParts = { upper: capturePosePivot(upper), head: capturePosePivot(headGroup) };

    return g;
  }

  // 同一份 GLB 的複本共用來源幾何，換模型後舊快取可隨來源一起回收。
  const walkerGeometryCache = new WeakMap();
  const walkerGearTemplates = new WeakMap();

  // 固定版型的裝備也共用來源幾何，避免每個角色重新擠出整套護甲。
  function cloneWalkerGear(build, config, ...dimensions) {
    let templates = walkerGearTemplates.get(config);
    if (!templates) walkerGearTemplates.set(config, templates = new Map());
    const key = [build.name, !!window.SZ_DEVICE?.isLowEnd, ...dimensions].join(':');
    if (!templates.has(key)) templates.set(key, build(config, ...dimensions));
    const gear = templates.get(key).clone(true);
    gear.traverse(o => {
      if (!o.isMesh) return;
      o.userData.sharedGeo = true;
      o.material = o.material.clone();
    });
    return gear;
  }

  // 按原始零件半徑由大到小排列索引。各距離只換繪製範圍，共用頂點和索引，
  // 不在渲染時修改其他角色正在使用的幾何，也不必每幀重新合批。
  function walkerGeometryLevels(geometry, parts) {
    let offset = 0;
    const spans = parts.map(p => {
      const src = p.geometry;
      if (!src.boundingSphere) src.computeBoundingSphere();
      const radius = src.boundingSphere.radius * p.matrixWorld.getMaxScaleOnAxis();
      const count = src.index ? src.index.count : src.attributes.position.count;
      const span = { radius, offset, count };
      offset += count;
      return span;
    }).sort((a, b) => b.radius - a.radius);
    const index = geometry.index.array;
    const original = index.slice();
    offset = 0;
    for (const span of spans) {
      index.set(original.subarray(span.offset, span.offset + span.count), offset);
      offset += span.count;
    }
    geometry.computeBoundingSphere();
    const views = new Map([[offset, geometry]]);
    return minRadius => {
      let count = 0;
      for (const span of spans) {
        if (span.radius < minRadius) break;
        count += span.count;
      }
      if (!views.has(count)) {
        const view = new THREE.BufferGeometry();
        for (const [key, attr] of Object.entries(geometry.attributes)) view.setAttribute(key, attr);
        view.setIndex(geometry.index);
        view.boundingSphere = geometry.boundingSphere;
        view.setDrawRange(0, count);
        views.set(count, view);
      }
      return views.get(count);
    };
  }

  // 引擎的圖層分級仍負責整個網格。批次內的細件按同樣的水平距離、
  // 開鏡視角及回切緩衝挑選，整隻角色只需一次距離判斷。
  function setupWalkerLod(glb, batches) {
    if (!batches.length) return;
    const parent = glb.parent;
    const lod = new THREE.LOD();
    lod.addLevel(glb, 0);
    parent.add(lod);
    let level = 0;
    const baseTan = Math.tan(THREE.MathUtils.degToRad(37.5));
    lod.update = camera => {
      if (!camera.isPerspectiveCamera) return;
      const a = lod.matrixWorld.elements, b = camera.matrixWorld.elements;
      const zoom = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) / baseTan;
      const distSq = ((a[12] - b[12]) ** 2 + (a[14] - b[14]) ** 2) * zoom * zoom;
      const far = 40 * 40 * (level === 2 ? 0.81 : 1);
      const near = 18 * 18 * (level > 0 ? 0.81 : 1);
      const next = distSq > far ? 2 : distSq > near ? 1 : 0;
      if (next === level) return;
      level = next;
      const limit = (level === 2 ? 0.10 : level === 1 ? 0.06 : 0) / lod.matrixWorld.getMaxScaleOnAxis();
      for (const { mesh, select } of batches) mesh.geometry = select(limit);
    };
  }

  // 將同一貼圖組的標準材質轉成一份調色盤材質。頂點只記索引，
  // 造型色、粗糙度、金屬度和發光值留在各角色自己的著色器參數中。
  function walkerPalette(materials) {
    const mat = materials[0].clone();
    mat.color.setHex(0xffffff);
    mat.userData.__szColorSpaceManaged = true;
    if (mat.isMeshToonMaterial) {
      const palette = new Float32Array(16 * 3);
      // Build 247：clone() 會丟掉三渲二 defines／onBeforeCompile；重新套用並把暗階／邊光／色溫改為逐表面參數（髮、布、甲共用同一張 4 階色階）。
      const toonA = new Float32Array(16 * 3);
      materials.forEach((m, i) => {
        m.color.toArray(palette, 3 * i);
        const a = (m.userData && m.userData.szAnime) || {};
        toonA.set([a.floor != null ? a.floor : 0.4, a.rim != null ? a.rim : 0.3, a.warm || 0], 3 * i);
      });
      const toonBase = mat.userData.szToon && window.GameGLB && GameGLB.applyAnimeLook ? (GameGLB.applyAnimeLook(mat), mat.onBeforeCompile) : null;
      if (toonBase) Object.assign(mat.defines, { SZ_TOON_FLOOR: 'vToonA.x', SZ_TOON_RIM: 'vToonA.y', SZ_TOON_WARM: 'vToonA.z' });
      mat.onBeforeCompile = shader => {
        if (toonBase) toonBase(shader);
        shader.uniforms.walkerTints = { value: palette };
        shader.uniforms.walkerToonA = { value: toonA };
        shader.vertexShader = 'attribute float walkerSurface; uniform vec3 walkerTints[16]; uniform vec3 walkerToonA[16]; varying vec3 vTint; varying vec3 vToonA;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = walkerTints[int(walkerSurface)];\nvToonA = walkerToonA[int(walkerSurface)];');
        shader.fragmentShader = 'varying vec3 vTint; varying vec3 vToonA;\n' +
          shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
      };
      return mat;
    }
    mat.emissive.setHex(0);
    mat.emissiveIntensity = 0.85;
    if (isSrgbPipeline()) mat.defines = Object.assign({}, mat.defines, { SZ_LINEAR_PBR: '' });
    const base = new Float32Array(16 * 4);
    const glow = new Float32Array(16 * 4);
    const power = new Float32Array(16);
    // 合批會換掉各表面原本的 onBeforeCompile，動漫著色（暗部下限／輪廓光／發光補償）改成逐表面參數帶入。
    const anime = new Float32Array(16 * 4);
    materials.forEach((m, i) => {
      const look = m.userData && m.userData.szAnime;
      if (look) anime.set([look.floor, look.rim, look.pop, look.warm || 0], 4 * i);
      m.color.toArray(base, 4 * i);
      base[4 * i + 3] = m.roughness;
      m.emissive.toArray(glow, 4 * i);
      glow[4 * i + 3] = m.metalness;
      power[i] = m.emissiveIntensity;
    });
    mat.onBeforeCompile = shader => {
      shader.uniforms.walkerBase = { value: base };
      shader.uniforms.walkerGlow = { value: glow };
      shader.uniforms.walkerPower = { value: power };
      shader.uniforms.walkerAnime = { value: anime };
      const varyings = 'varying vec4 vWalkerBase;\nvarying vec4 vWalkerGlow;\nvarying vec4 vWalkerAnime;\n';
      // 首領狂暴時由引擎覆寫發光色，仍沿用各表面的原始亮度下限。
      shader.vertexShader = varyings + `
        attribute float walkerSurface;
        uniform vec4 walkerBase[16], walkerGlow[16];
        uniform float walkerPower[16];
        uniform vec4 walkerAnime[16];
        uniform vec3 emissive;
      ` + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        int slot = int(walkerSurface);
        vWalkerBase = walkerBase[slot];
        vWalkerGlow = walkerGlow[slot];
        vWalkerAnime = walkerAnime[slot];
        float power = walkerPower[slot];
        vWalkerGlow.rgb = dot(emissive, emissive) > 0.0
          ? emissive * max(1.0, power / 0.85) : vWalkerGlow.rgb * power;
      `);
      const celGLSL = (window.GameGLB && window.GameGLB.ANIME_CEL_GLSL) || '';
      shader.fragmentShader = varyings + shader.fragmentShader
        .replace('void main() {', celGLSL + '\nvoid main() {')
        .replace('#include <map_fragment>', 'diffuseColor.rgb *= vWalkerBase.rgb;\n#include <map_fragment>')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vWalkerBase.a;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vWalkerGlow.a;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vWalkerGlow.rgb;\n#include <emissivemap_fragment>')
        .replace('#include <tonemapping_fragment>', `
          ${celGLSL ? `if (vWalkerAnime.x > 0.0) {
            gl_FragColor.rgb = szAnimeCel(diffuseColor.rgb, metalnessFactor, roughnessFactor, gl_FragColor.rgb, reflectedLight.directDiffuse,
              reflectedLight.directSpecular, reflectedLight.indirectSpecular, totalEmissiveRadiance,
              normal, geometry.viewDir, vWalkerAnime.x, vWalkerAnime.y, vWalkerAnime.w);
          }` : ''}
          #include <tonemapping_fragment>
          gl_FragColor.rgb += totalEmissiveRadiance * vWalkerAnime.z;
        `);
    };
    return mat;
  }

  function batchWalkerJoints(glb, preview = false) {
    const batches = new Map();
    const lodBatches = [];
    glb.updateMatrixWorld(true);
    glb.traverseVisible(part => {
      const ud = part.userData;
      if (!part.isMesh || ud.walkerWeapon || !(ud.isGlbAsset || ud.isEquippedGear) || !ud.hitbox ||
          part.isSkinnedMesh || part.morphTargetInfluences || part.children.length) return;
      const m = part.material;
      // 分離冰晶在同一關節內互不重疊，可按外殼和翼尖分開合批。
      if (!m || !(m.isMeshStandardMaterial || m.isMeshToonMaterial) ||
          (m.transparent && !/^Mat_Wing(_Tip)?$/.test(m.name)) || m.alphaMap) return;
      // 含法線／粗糙金屬／AO 貼圖或頂點色之 PBR／五階護甲材質不進調色盤著色器，改走「完全同材質」單材質合批。
      const singleMatOnly = !!(m.vertexColors || m.aoMap || (!m.userData.szClothPBR && (m.roughnessMap || m.metalnessMap || m.normalMap)));
      // 只收集固定外殼，保留彈簧、手肘、掛載點及各裝備的獨立座標系。
      let joint = part.parent;
      while (joint && joint !== glb && !/^(Pivot_|Elbow_|Spring_|Walker_|Gear_|Weapon_)/.test(joint.name)) {
        joint = joint.parent;
      }
      if (!joint || joint === glb) return;
      const key = singleMatOnly
        ? ['SINGLE', joint.id, ud.hitbox, m.type, m.name || '', m.color?.getHex?.() ?? 0,
            m.emissive?.getHex?.() ?? 0, Math.round((m.emissiveIntensity || 0) * 100),
            Math.round((m.roughness ?? 0) * 100), Math.round((m.metalness ?? 0) * 100),
            Math.round((m.envMapIntensity ?? 1) * 100), Math.round((m.aoMapIntensity ?? 1) * 100),
            Math.round((m.normalScale?.x ?? 1) * 100), !!m.vertexColors,
            m.transparent ? m.name : null, m.gradientMap?.id, m.side, m.map?.id, m.emissiveMap?.id,
            m.bumpMap?.id, m.bumpScale, m.normalMap?.id, m.roughnessMap?.id, m.metalnessMap?.id, m.aoMap?.id,
            part.layers.mask, !!ud.isGlbAsset].join(':')
        : [joint.id, ud.hitbox, m.type, m.transparent ? m.name : null, m.gradientMap?.id, m.side, m.map?.id, m.emissiveMap?.id,
            m.bumpMap?.id, m.bumpScale, m.normalMap?.id, m.roughnessMap?.id, m.metalnessMap?.id, part.layers.mask, !!ud.isGlbAsset].join(':');
      if (!batches.has(key)) batches.set(key, { joint, parts: [] });
      batches.get(key).parts.push(part);
    });

    for (const { joint, parts } of batches.values()) {
      if (parts.length < 2) continue;
      const first = parts[0];
      const shared = !!first.userData.sharedGeo;
      const surfaces = new Map();
      const materials = [];
      const slots = parts.map(({ material: m }) => {
        // GLB 載入器逐件複製材質，內建模型以材質名稱識別同一表面。
        const key = first.userData.isGlbAsset && m.name ? m.name : m;
        if (!surfaces.has(key)) surfaces.set(key, materials.push(m) - 1);
        return surfaces.get(key);
      });
      if (materials.length > 16) continue;
      const palette = materials.length > 1;
      let geometry, select;
      if (shared) {
        let cache = walkerGeometryCache.get(first.geometry);
        if (!cache) walkerGeometryCache.set(first.geometry, cache = new Map());
        // 選配配件會隱藏部分外殼，僅共用相同的可見零件組合。
        const key = parts.map(p => p.geometry.id).join(',');
        select = cache.get(key);
        if (!select) {
          geometry = mergeDetailGeometry(parts, joint, palette ? slots : null);
          select = walkerGeometryLevels(geometry, parts);
          cache.set(key, select);
        }
        geometry = select(0);
      } else {
        geometry = mergeDetailGeometry(parts, joint, palette ? slots : null);
      }
      let mesh = new THREE.Mesh(geometry, palette ? walkerPalette(materials) : first.material);
      const kneeRig = joint.userData.kneeRig;
      if (kneeRig) {
        const full = select, rigid = new THREE.Matrix4();
        mesh = skinLegMesh(mesh, mesh, kneeRig).skin;
        if (full) select = limit => skinLegGeometry(full(limit), rigid, kneeRig);
      }
      if (select && !preview) lodBatches.push({ mesh, select });
      if (preview) mesh.name = first.parent.name + '_Batch';
      mesh.userData = { ...first.userData, sharedGeo: shared };
      mesh.layers.mask = first.layers.mask;
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      joint.add(mesh);
      for (const part of parts) {
        let node = part;
        do {
          const parent = node.parent;
          parent.remove(node);
          node = parent;
        } while (!preview && node !== joint && !node.children.length);
      }
    }
    setupWalkerLod(glb, lodBatches);
  }

  let _botAnimeIdx = 0;
  // 描邊獨立合批。只對反向殼平均同座標法線，原甲片保留折線。
  const outlineCache = new WeakMap();
  let outlineInk;
  // 髮線取各人髮色的深階，皮膚用暖褐，其餘維持墨色。
  const HAIR_INK = { vanguard: 0x586688, phantom: 0x33194e, aegis: 0x7c5835, bastion: 0x181322,
    nova: 0x56607a, umbra: 0x544a6b, solis: 0x113a42, vulcan: 0x525b6e };
  // 線寬跟著鏡頭距離走：以 720 高畫面約 2 像素為準，遠看不糊成黑塊，近看不變粗條。
  // 外推方向存在 normal，長度即該表面的線寬比例。
  function outlineWidth(shader) {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      {
        float szDepth = max(-(modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z, 0.05);
        if (szDepth > 34.5) {
          transformed = vec3(0.0);
        } else {
          float szFade = 1.0 - smoothstep(26.0, 34.0, szDepth);
          float szWide = clamp(szDepth / projectionMatrix[1][1] * 0.0062, 0.0010, 0.0080) * szFade;
          transformed += normal * szWide / max(length(modelMatrix[1].xyz), 0.001);
        }
      }
    `);
  }
  function addWalkerOutlines(glb) {
    if (!outlineInk) {
      outlineInk = new THREE.MeshBasicMaterial({ name: 'SZ_Outline', vertexColors: true,
        side: THREE.BackSide, toneMapped: false });
      outlineInk.onBeforeCompile = outlineWidth;
    }
    const hairInk = new THREE.Color(HAIR_INK[(glb.parent?.parent?.userData.assetKey || glb.parent?.userData.assetKey || '').slice(7)] ?? 0x181a24);
    const skinInk = new THREE.Color(0x5a3434), bodyInk = new THREE.Color(0x181a24);
    const groups = new Map();
    glb.traverseVisible(o => {
      const m = o.material;
      if (!o.isMesh || o.userData.walkerWeapon || !(m?.isMeshToonMaterial || m?.userData?.szClothPBR) || !o.geometry.attributes.normal ||
          /Lash|Eye|Mouth|Brow|Blush|Skin_Shade|Hair_Band/i.test(m.name) ||
          /Nose|Pins|Halo|Wing|Hand/.test(o.parent.name)) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere && o.geometry.boundingSphere.radius < 0.018) return;
      let pivot = o.parent;
      while (pivot !== glb && !/^(Pivot_|Spring_|Elbow_|Walker_)/.test(pivot.name)) pivot = pivot.parent;
      if (!groups.has(pivot)) groups.set(pivot, []);
      groups.get(pivot).push(o);
    });
    for (const [pivot, parts] of groups) {
      const shared = parts.every(p => p.userData.sharedGeo);
      const key = parts.map(p => p.geometry.id).join(',');
      const first = parts[0].geometry;
      let cache = outlineCache.get(first);
      if (!cache && shared) outlineCache.set(first, cache = new Map());
      let shell = cache?.get(key);
      if (!shell) {
        shell = mergeDetailGeometry(parts, pivot);
        const { position: pos, normal } = shell.attributes;
        const tint = new Float32Array(pos.count * 3);
        let start = 0;
        const v = new THREE.Vector3();
        for (const part of parts) {
          const end = start + part.geometry.attributes.position.count;
          const sums = new Map(), dirs = [];
          for (let i = start; i < end; ++i) {
            const id = [pos.getX(i),pos.getY(i),pos.getZ(i)].map(x => Math.round(x*100000)).join(',');
            if (!sums.has(id)) sums.set(id, new THREE.Vector3());
            const dir = sums.get(id);
            dir.add(v.fromBufferAttribute(normal, i));
            dirs.push(dir);
          }
          const name = part.material.name, skin = /Face|Skin/.test(name);
          const isHair = !skin && (/Hair/.test(name) || /^Head_.*(Hair|Tail|Crown|Bang|Fringe|Nape|Knot)/.test(part.parent.name));
          const ink = skin ? skinInk : isHair ? hairInk : bodyInk;
          const weight = skin ? .62 : isHair ? .56 : .90;
          // 合併方向全部算完再寫回，後面的頂點才不會讀到已改過的法線。
          for (let i = start; i < end; ++i) {
            v.copy(dirs[i-start]).normalize().multiplyScalar(weight);
            normal.setXYZ(i, v.x, v.y, v.z);
            ink.toArray(tint, i * 3);
          }
          start = end;
        }
        shell.deleteAttribute('uv');
        shell.setAttribute('color', new THREE.BufferAttribute(tint, 3));
        cache?.set(key, shell);
      }
      const ink = new THREE.Mesh(shell, outlineInk);
      ink.userData = { szOutline: true, ignoreHit: true, sharedGeo: shared };
      ink.layers.mask = parts[0].layers.mask;
      ink.raycast = () => {};
      pivot.add(ink);
    }
  }

  // 僅展示時補償髖部外展造成的鞋底傾角，原 GLB 與持槍用幾何保持不動。
  const stanceBoots = new WeakMap();
  function levelWalkerBoot(leg) {
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(leg.quaternion.clone().invert());
    const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    leg.traverse(o => {
      if (!o.isMesh || !o.parent.name.startsWith('Lower_Leg')) return;
      const src = o.geometry;
      let leveled = stanceBoots.get(src);
      if (!leveled) {
        leveled = src.clone();
        const {position,normal} = leveled.attributes;
        const p = new THREE.Vector3(), n = new THREE.Vector3();
        for (let i = 0; i < position.count; ++i) {
          p.fromBufferAttribute(position,i);
          const weight = 1 - THREE.MathUtils.smoothstep(p.y + leg.position.y, .12, .32);
          if (!weight) continue;
          position.setY(i, p.y + weight * (p.y - p.dot(up)) / up.y);
          n.fromBufferAttribute(normal,i);
          n.lerp(n.clone().applyQuaternion(rot),weight).normalize();
          normal.setXYZ(i,n.x,n.y,n.z);
        }
        leveled.computeBoundingBox();
        leveled.computeBoundingSphere();
        stanceBoots.set(src,leveled);
      }
      o.geometry = leveled;
    });
  }

  function walkerStance(glb, heavy) {
    const rad = THREE.MathUtils.degToRad;
    for (const [side, sign] of [['L',-1],['R',1]]) {
      const arm = glb.getObjectByName('Pivot_Arm' + side);
      const elbow = glb.getObjectByName('Elbow_' + side);
      // 先抵銷綁定姿勢自帶的外展和前臂前傾，再設定肩臂夾角。
      const delta = sign * rad(15) - Math.atan2(elbow.position.x, -elbow.position.y);
      arm.rotation.z = delta;
      const palm = new THREE.Vector3(side === 'L' ? (heavy ? -.010 : -.011) : (heavy ? -.012 : -.010),
        heavy ? -.283 : -.268, side === 'L' ? (heavy ? .080 : .078) : (heavy ? .120 : .118));
      const target = new THREE.Vector3(sign * Math.sin(rad(15)), -Math.cos(rad(15)), Math.tan(rad(10)));
      target.applyAxisAngle(new THREE.Vector3(0,0,1), -delta);
      elbow.quaternion.setFromUnitVectors(palm.normalize(), target.normalize());
      const leg = glb.getObjectByName('Pivot_Leg' + side);
      if (leg) {
        const spread = (heavy ? .194 : .134) - Math.abs(leg.position.x) - .015;
        leg.rotation.set(0,sign * rad(9),sign * Math.atan2(spread,leg.position.y),'ZXY');
        levelWalkerBoot(leg);
      }
    }
  }

  // 膝踝骨架：GLB 的腿是整段網格，依高度權重切成大腿／小腿／足三節，供引擎用兩段 IK 驅動。
  function insertWalkerKnee(leg) {
    const box = new THREE.Box3();
    leg.updateWorldMatrix(true, true);
    const inverse = leg.matrixWorld.clone().invert(), local = new THREE.Matrix4();
    const meshes = [];
    leg.traverse(o => {
      if (!o.isMesh || !(/^Lower_Leg/.test(o.name) || /^Lower_Leg/.test(o.parent.name))) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox.clone().applyMatrix4(local.multiplyMatrices(inverse, o.matrixWorld)));
      meshes.push(o);
    });
    if (!meshes.length) return null;
    const len = -box.min.y, kneeY = -0.475 * len, ankleY = 0.10 - len;
    const side = leg.name.slice(-1);
    const knee = new THREE.Bone(), ankle = new THREE.Bone();
    knee.name = 'Knee_' + side;
    ankle.name = 'Ankle_' + side;
    knee.position.y = kneeY;
    ankle.position.y = ankleY - kneeY;
    knee.add(ankle);
    leg.add(knee);
    const rig = {
      knee, ankle, kneeY, ankleY,
      thigh: -kneeY, shin: kneeY - ankleY, sole: len + ankleY,
      toe: box.max.z, heel: box.min.z,
      skeleton: new THREE.Skeleton([leg, knee, ankle], [
        new THREE.Matrix4(),
        new THREE.Matrix4().makeTranslation(0, -kneeY, 0),
        new THREE.Matrix4().makeTranslation(0, -ankleY, 0)
      ])
    };
    leg.userData.kneeRig = rig;
    return rig;
  }

  function skinLegGeometry(geometry, matrix, rig) {
    if (geometry.attributes.skinIndex) return geometry;
    const pos = geometry.attributes.position, e = matrix.elements;
    const index = new Uint8Array(pos.count * 4), weight = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const y = e[1] * pos.getX(i) + e[5] * pos.getY(i) + e[9] * pos.getZ(i) + e[13];
      const shin = 1 - THREE.MathUtils.smoothstep(y, rig.kneeY - 0.055, rig.kneeY + 0.055);
      const foot = 1 - THREE.MathUtils.smoothstep(y, rig.ankleY - 0.04, rig.ankleY + 0.04);
      index.set([0, 1, 2, 0], i * 4);
      weight.set([1 - shin, shin - foot, foot, 0], i * 4);
    }
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    return geometry;
  }

  let skinnedInk;
  function skinLegMesh(mesh, leg, rig) {
    const bind = new THREE.Matrix4();
    for (let o = mesh; o !== leg; o = o.parent) { o.updateMatrix(); bind.premultiply(o.matrix); }
    let material = mesh.material;
    if (mesh.userData.szOutline) {
      // 描邊墨色全角色共用，腿部另留一份蒙皮版本，避免著色器來回重編。
      if (!skinnedInk) { skinnedInk = material.clone(); skinnedInk.skinning = true; skinnedInk.onBeforeCompile = material.onBeforeCompile; }
      material = skinnedInk;
    } else material.skinning = true;
    const skin = new THREE.SkinnedMesh(skinLegGeometry(mesh.geometry, bind, rig), material);
    skin.name = mesh.name;
    skin.userData = mesh.userData;
    skin.layers.mask = mesh.layers.mask;
    skin.castShadow = mesh.castShadow;
    skin.receiveShadow = mesh.receiveShadow;
    skin.position.copy(mesh.position);
    skin.quaternion.copy(mesh.quaternion);
    skin.scale.copy(mesh.scale);
    if (mesh.userData.szOutline) skin.raycast = mesh.raycast;
    skin.normalizeSkinWeights = () => {}; // 權重已正規化且幾何共用
    skin.bind(rig.skeleton, bind);
    return { skin, bind };
  }

  // 合批後仍留在大腿樞軸下的單件與描邊改為蒙皮；小腿以下的護具改掛小腿骨。
  function skinWalkerLegs(glb) {
    for (const side of ['L', 'R']) {
      const leg = glb.getObjectByName('Pivot_Leg' + side), rig = leg?.userData.kneeRig;
      if (!rig) continue;
      leg.updateWorldMatrix(true, true);
      const plain = [], center = new THREE.Vector3();
      leg.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) plain.push(o); });
      for (const mesh of plain) {
        let gear = mesh;
        while (gear.parent !== leg && !/^Gear_/.test(gear.name)) gear = gear.parent;
        if (/^Gear_/.test(gear.name)) {
          if (gear.parent !== leg) continue;
          new THREE.Box3().setFromObject(gear).getCenter(center);
          if (leg.worldToLocal(center).y < rig.kneeY) rig.knee.attach(gear);
          continue;
        }
        const { skin } = skinLegMesh(mesh, leg, rig);
        const parent = mesh.parent;
        parent.add(skin);
        for (const child of mesh.children.slice()) skin.add(child);
        parent.remove(mesh);
      }
    }
  }

  const walkerSoles = new WeakMap();
  function captureWalkerSole(leg) {
    const sole = [];
    const inverse = leg.matrixWorld.clone().invert();
    const point = new THREE.Vector3();
    leg.traverse(part => {
      if (!part.isMesh || !(/^Lower_Leg/.test(part.name) || /^Lower_Leg/.test(part.parent.name))) return;
      const position = part.geometry.attributes.position;
      let points = walkerSoles.get(position);
      if (!points) {
        if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
        const bootTop = part.geometry.boundingBox.min.y + 0.4;
        points = [];
        const seen = new Set();
        for (let i = 0; i < position.count; i++) {
          const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
          // 腿部各材質會重複鞋底頂點，只保留可能支撐地面的下段。
          if (y > bootTop) continue;
          const key = [x, y, z].join(',');
          if (seen.has(key)) continue;
          seen.add(key);
          points.push(x, y, z);
        }
        walkerSoles.set(position, points);
      }
      const local = new THREE.Matrix4().multiplyMatrices(inverse, part.matrixWorld);
      for (let i = 0; i < points.length; i += 3) {
        point.fromArray(points, i).applyMatrix4(local);
        sole.push(point.x, point.y, point.z);
      }
    });
    return sole;
  }

  function buildBlenderAnimeWalker(walkerId, bodyHex, accentHex, visorHex, tier, equippedLoadout, isDefaultSkin = true, teamRingHex = null, poseMode = 'combat', opSkinId = null) {
    if (!window.GameGLB || !GameGLB.getRawClone) return null;
    const allIds = (GameData.WALKER_IDS || ['vanguard', 'phantom', 'aegis', 'bastion']);
    const opId = allIds.includes(walkerId) ? walkerId : 'vanguard';
    const reqSkinId = opSkinId || (equippedLoadout && equippedLoadout.opSkinId) || null;
    const reqSkinCfg = (reqSkinId && GameData.OPERATOR_SKINS && GameData.OPERATOR_SKINS[reqSkinId]) || null;
    const hasCustomSkinDef = !!(reqSkinCfg && reqSkinCfg.modelFile && (reqSkinCfg.walkerId === 'all' || reqSkinCfg.walkerId === opId));
    const desiredSkinKey = hasCustomSkinDef ? (reqSkinCfg.modelKey || ('walker_skin_' + reqSkinCfg.id)) : null;

    // 優先載入該行者皮膚專屬獨立重製 GLB；尚未就緒時先非同步排隊載入，並暫以行者基底模型兜底。
    let wId = opId;
    let glb = null;
    let usedCustomSkinModel = false;
    if (desiredSkinKey) {
      glb = GameGLB.getRawClone(desiredSkinKey);
      if (glb) usedCustomSkinModel = true;
      else GameGLB.ensureOperatorSkinLoaded?.(reqSkinCfg.id);
    }
    if (!glb) {
      glb = GameGLB.getRawClone('walker_' + wId);
      if (!glb) GameGLB.ensureWalkerLoaded?.(opId);
    }
    let lookTint = null;
    if (!glb && GameData.WALKER_BASE && GameData.WALKER_BASE[opId]) {
      wId = GameData.WALKER_BASE[opId];
      glb = GameGLB.getRawClone('walker_' + wId);
      const L = GameData.WALKER_LOOKS && GameData.WALKER_LOOKS[opId];
      if (glb && L) lookTint = { hair: new THREE.Color(L.hair), body: new THREE.Color(L.body), glow: new THREE.Color(L.glow), iris: new THREE.Color(L.iris) };
    }
    if (!glb) return null;
    const loadedId = wId;
    // 正式 GLB 上線時 wId 為新行者 ID；握持／重裝判定／頭部縮放／護具貼合一律以骨架基準為準
    if (GameData.WALKER_BASE && GameData.WALKER_BASE[wId]) wId = GameData.WALKER_BASE[wId];

    const g = new THREE.Group();
    g.userData.isBlenderAnime = true;
    g.userData.assetKey = usedCustomSkinModel ? desiredSkinKey : ('walker_' + loadedId);
    g.userData.expectedAssetKey = desiredSkinKey || ('walker_' + opId);
    g.userData.isCustomSkinModel = usedCustomSkinModel;
    if (reqSkinId) g.userData.opSkinId = reqSkinId;
    g.userData.walkerId = wId;     // 实际骨架（握持／挂点／护具贴合表以此为准）
    g.userData.operatorId = opId;   // 玩家选择的行者

    // Build 307：行者皮膚固定本體配色、僅改 3D 建模，徹底停用舊版整身染色濾鏡（含非同步載入兜底）。
    const applyLegacyTint = false;
    const tintPrimary = applyLegacyTint && bodyHex != null ? new THREE.Color(bodyHex) : null;
    const tintAccent = applyLegacyTint && accentHex != null ? new THREE.Color(accentHex) : null;
    const tintGlow = applyLegacyTint && (visorHex != null || accentHex != null) ? new THREE.Color(visorHex != null ? visorHex : accentHex) : null;

    const tinted = new Set();
    glb.traverse(o => {
      if (!o.isMesh) return;
      const n = (o.name || (o.parent && o.parent.name) || '');
      if (/^Head_/i.test(n)) o.userData.hitbox = 'head';
      else if (/^Lower_/i.test(n)) o.userData.hitbox = 'lower';
      else o.userData.hitbox = 'upper';

      const m = o.material;
      if (!m) return;
      if (tinted.has(m)) return;
      tinted.add(m);
      const mn = m.name || '';
      if (m.userData.szClothPBR) {
        const weave = walkerWeave();
        if (weave && !m.normalMap) {
          m.normalMap = weave.normalMap;
          m.normalScale.setScalar(0.19);
          m.defines.SZ_WEAVE = '8.0';
        }
        if (tintPrimary) {
          m.defines.SZ_DYED = 1;
          m.color.copy(tintPrimary);
          m.roughness *= tier === 'gold' ? 0.84 : 0.93;
        }
        return;
      }
      if (mn.includes('Mat_Face') || mn.includes('Mat_Skin') || mn.includes('Mat_Hair') || mn.includes('Mat_Eye') || mn.includes('Mat_Lash') || mn.includes('Mat_Blush') || mn.includes('Mat_Mouth')) {
        if (mn.includes('Mat_Face')) {
          m.roughness = 0.84;
          m.metalness = 0.0;
          if (m.emissiveMap) m.emissiveIntensity = 0.65;
          // Build 245：賽璐璐臉膚已由暖粉寬柔階（floor 0.72）補暗部，不再疊暖棕自發光（會浮成灰霧）。
          else if (m.emissive) { m.emissive.setHex(m.userData.szAnime ? 0 : 0x3a241d); m.emissiveIntensity = m.userData.szAnime ? 0 : 0.14; }
        }
        if (mn.includes('Mat_Skin')) {
          m.roughness = 0.84;
          m.metalness = 0.0;
          if (m.emissive) {
            m.emissive.setHex(m.userData.szAnime ? 0 : 0x3a241d);
            m.emissiveIntensity = m.userData.szAnime ? 0 : 0.14;
          }
        }
        if (mn.includes('Mat_Hair')) {
          // 賽璐璐髮檔：粗糙度 0.5 → 硬切高光半強度，留天使環但不出全頭閃粉。
          m.roughness = m.userData.szAnime ? 0.5 : 0.36; m.metalness = m.userData.szAnime ? 0.0 : 0.04;
          if (lookTint) { m.color.copy(lookTint.hair); if (m.map) m.color.multiplyScalar(1.15); }
        }
        if (lookTint && mn.includes('Mat_Eye') && !m.map) m.color.lerp(lookTint.iris, 0.85);
        return;
      }
      if (lookTint && !tintPrimary) {
        // 借用基底模型时的原生色票
        if (mn.includes('Mat_Outfit_Primary')) { m.color.lerp(lookTint.body, 0.82); return; }
        if (mn.includes('Mat_Outfit_Accent') || /^Mat_(Outfit_)?(Glow|Pulse)$/.test(mn)) {
          m.color.lerp(lookTint.glow, 0.8);
          if (/Glow|Pulse/.test(mn) && m.emissive) { m.emissive.copy(lookTint.glow); m.emissiveIntensity = 1.15; }
          return;
        }
      }
      if (tintPrimary && mn.includes('Mat_Outfit_Primary')) {
        m.color.lerp(tintPrimary, 0.78);
      } else if (tintPrimary && /^Mat_(Lining|Inset|Armor)$/.test(mn)) {
        m.color.lerp(tintPrimary, mn === 'Mat_Armor' ? 0.68 : 0.38);
      } else if (tintAccent && /^Mat_(Outfit_Accent|Edge|Gold|Wing_Tip)$/.test(mn)) {
        m.color.lerp(tintAccent, 0.88);
        if (m.isMeshStandardMaterial && !m.transparent) {
          m.metalness = 0.68;
          m.roughness = 0.32;
        }
      } else if (tintGlow && /^Mat_((Outfit_)?(Glow|Pulse)|Wing|Gem)$/.test(mn)) {
        m.color.copy(tintGlow);
        if (m.emissive) {
          m.emissive.copy(tintGlow);
          m.emissiveIntensity = tier === 'red' ? 1.7 : (tier === 'gold' ? 1.45 : 1.15);
        }
      }
    });
    const displayPose = poseMode === 'apose';
    // 位移層承接引擎的下蹲／落地曲線，GLB 自身只施加足底補償。
    const motionRoot = poseMode === 'combat' ? new THREE.Group() : null;
    if (motionRoot) {
      g.add(motionRoot);
      motionRoot.add(glb);
    } else {
      g.add(glb);
    }

    // Insert articulated Elbow_L / Elbow_R pivots inside Pivot_ArmL / Pivot_ArmR so two-handed gun grips bend naturally!
    const armLObj = glb.getObjectByName('Pivot_ArmL');
    const armRObj = glb.getObjectByName('Pivot_ArmR');
    const upperObj = glb.getObjectByName('Pivot_Upper');
    const isHeavy = wId === 'bastion' || wId === 'vulcan';
    function insertElbowPivot(armObj, pivotName, ex, ey, ez, re) {
      if (!armObj) return null;
      const elb = new THREE.Group();
      elb.name = pivotName;
      elb.position.set(ex, ey, ez);
      const moveChildren = armObj.children.filter(ch => re.test(ch.name || ''));
      moveChildren.forEach(ch => {
        ch.position.x -= ex;
        ch.position.y -= ey;
        ch.position.z -= ez;
        elb.add(ch);
      });
      armObj.add(elb);
      return elb;
    }
    const elbowRObj = insertElbowPivot(armRObj, 'Elbow_R', isHeavy ? 0.060 : 0.045, isHeavy ? -0.245 : -0.225, 0, /^Upper_(Forearm|Hand|SleeveBand|WristGlow)_1/);
    const elbowLObj = insertElbowPivot(armLObj, 'Elbow_L', isHeavy ? -0.070 : -0.055, isHeavy ? -0.245 : -0.225, 0, /^Upper_(Forearm|Hand|SleeveBand|WristGlow)_-1/);

    const wKey = (equippedLoadout && equippedLoadout.weaponId) || 'm4a1';
    const sKey = (equippedLoadout && equippedLoadout.skinId) || 'default';
    const wMods = (equippedLoadout && equippedLoadout.mods) || null;
    const isKatana = wKey === 'melee_katana';
    g.userData.twoHandedGun = !isKatana && !displayPose;

    const headObj = glb.getObjectByName('Pivot_Head');
    if (armRObj && armLObj && elbowRObj && elbowLObj && upperObj) {
      if (displayPose) {
        walkerStance(glb, isHeavy);
      } else if (isKatana) {
        // Natural relaxed low-ready side grip (looks athletic in 3P & remote views!)
        armRObj.rotation.set(-0.14, 0.08, 0.14);
        elbowRObj.rotation.set(-0.42, 0.10, 0);
        armLObj.rotation.set(0.06, 0.12, 0.08);
        elbowLObj.rotation.set(-0.28, 0.10, 0);
      } else if (poseMode === 'lobby') {
        // Realistic tactical diagonal low-ready across chest (~30° downward slant + subtle contrapposto twist, eyes forward)
        upperObj.rotation.y = 0.14;
        if (headObj) headObj.rotation.y = -0.14;
        armRObj.rotation.set(-0.04, isHeavy ? -0.24 : -0.16, isHeavy ? -0.08 : -0.06);
        elbowRObj.rotation.set(-1.36, isHeavy ? -0.24 : -0.18, 0.06);
        armLObj.rotation.set(-0.14, isHeavy ? 0.34 : 0.24, isHeavy ? 0.10 : 0.08);
        elbowLObj.rotation.set(-0.94, isHeavy ? 0.28 : 0.22, -0.04);
      } else {
        // Combat Two-Handed Forward-Biased Diagonal Low-Ready (~15° slight cant, stock seated on right shoulder)
        armRObj.rotation.set(0.10, isHeavy ? -0.26 : -0.18, isHeavy ? -0.09 : -0.07);
        elbowRObj.rotation.set(-1.52, isHeavy ? -0.14 : -0.10, 0.05);
        armLObj.rotation.set(-0.74, isHeavy ? 0.54 : 0.44, isHeavy ? 0.14 : 0.12);
        elbowLObj.rotation.set(-0.40, isHeavy ? 0.22 : 0.18, -0.04);
      }
      // 沿原槍軸反解左肩與左肘，掌距依護木位置及槍身縮放調整，保留右手與瞄準方向。
      const shortGrip = isPistolWeapon(wKey) ? 0 : (wKey === 'vector' || wKey === 'p90') ? 1 : wKey === 'mp5' ? 2 : -1;
      if (!displayPose && shortGrip >= 0) {
        const poses = poseMode === 'lobby' ? (isHeavy ? [
          [-.6584,.5625,.5128,-.8124,.3887,.1134], [-.3388,.5254,.2803,-.978,.3326,.0458], [-.2114,.4401,.186,-.9945,.3083,.0044]
        ] : [
          [-.4098,.4979,.3284,-1.0558,.3015,.0929], [-.2092,.3798,.1939,-1.0758,.264,.027], [-.1519,.298,.1276,-1.0201,.2417,-.0112]
        ]) : (isHeavy ? [
          [-.7882,.6904,.5265,-.8146,.2953,.1232], [-.6553,.6409,.2969,-.7868,.2741,.0556], [-.6474,.5829,.2061,-.6768,.2604,.016]
        ] : [
          [-.4889,.6095,.3087,-1.069,.2336,.094], [-.5244,.495,.1901,-.8706,.2302,.03], [-.613,.451,.1392,-.6597,.2132,-.0067]
        ]);
        const [ax,ay,az,ex,ey,ez] = poses[shortGrip];
        armLObj.rotation.set(ax,ay,az);
        elbowLObj.rotation.set(ex,ey,ez);
      }
    }

    // Capture articulated Blender joint pivots AFTER applying default stance
    const animParts = {
      upper:  capturePosePivot(upperObj),
      head:   capturePosePivot(headObj),
      armL:   capturePosePivot(armLObj),
      armR:   capturePosePivot(armRObj),
      elbowL: capturePosePivot(elbowLObj),
      elbowR: capturePosePivot(elbowRObj),
      legL:   capturePosePivot(glb.getObjectByName('Pivot_LegL')),
      legR:   capturePosePivot(glb.getObjectByName('Pivot_LegR'))
    };
    g.userData.animParts = animParts;
    if (motionRoot) {
      glb.updateWorldMatrix(true, true);
      const feet = [animParts.legL, animParts.legR].filter(Boolean).flatMap(part => {
        const sole = captureWalkerSole(part.obj);
        const rig = part.rig = insertWalkerKnee(part.obj);
        if (!rig) return [{ joint: part.obj, sole }];
        const foot = [], shin = [];
        for (let i = 0; i < sole.length; i += 3) {
          const low = sole[i + 1] < rig.ankleY;
          (low ? foot : shin).push(sole[i], sole[i + 1] - (low ? rig.ankleY : rig.kneeY), sole[i + 2]);
        }
        return [{ joint: rig.ankle, sole: foot }, { joint: rig.knee, sole: shin }];
      }).filter(foot => foot.sole.length);
      if (feet.length) g.userData.walkerGrounding = {
        glb, feet, rest: glb.position.clone(), inverse: new THREE.Matrix3(), up: new THREE.Vector3(), offset: 0
      };
    }

    // Attach equipped 3D weapon aligned cleanly between RightHand (pistol grip) and LeftHand (foregrip), or tactical Knife in right hand!
    if (!displayPose) try {
      const kId = getKnifeModelId(equippedLoadout?.knifeId);
      const kFit = KNIFE_3P_FIT[kId];
      const gun = isKatana ? createKnifeModel(kId) : createWeaponModel(wKey, sKey, wMods);
      const gunScale = isKatana ? (kFit.scale * (isHeavy ? 1.10 : 1.0)) : (isHeavy ? 0.78 : 0.68);
      gun.scale.setScalar(gunScale);
      // 武器自行合批；若併入上身，彈匣與槍身零件會留在持槍的基準位置。
      gun.traverse(o => {
        if (!o.isMesh) return;
        o.userData.hitbox = 'upper';
        o.userData.walkerWeapon = true;
      });

      if (!isKatana && upperObj && elbowRObj && elbowLObj) {
        const palmRLocal = isHeavy ? new THREE.Vector3(-0.012, -0.283, 0.120) : new THREE.Vector3(-0.010, -0.268, 0.118);
        const palmLLocal = isHeavy ? new THREE.Vector3(-0.010, -0.283, 0.080) : new THREE.Vector3(-0.011, -0.268, 0.078);
        glb.updateMatrixWorld(true);
        const pR = elbowRObj.localToWorld(palmRLocal.clone());
        const pL = elbowLObj.localToWorld(palmLLocal.clone());
        upperObj.worldToLocal(pR);
        upperObj.worldToLocal(pL);

        const gunDir = pL.clone().sub(pR);
        if (gunDir.lengthSq() < 0.002) gunDir.set(0, 0, 1);
        gunDir.normalize();

        const gunRig = new THREE.Group();
        gunRig.name = 'TwoHandGunRig';
        gunRig.position.copy(pR);
        // Orient local -Z (weapon barrel axis) along pR -> pL while keeping magazine/optics strictly upright (+Y up, zero barrel roll!)
        gunRig.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(pR, pL, new THREE.Vector3(0, 1, 0)));
        gun.position.set(0, 0.055 * gunScale, -0.025 * gunScale);
        gunRig.add(gun);
        upperObj.add(gunRig);
        // 直接提供前臂局部掌心給引擎，避免從首幀姿勢反推握點。
        animParts.gunRig = { ...capturePosePivot(gunRig), palm: palmRLocal, leftPalm: palmLLocal };
      } else if (isKatana && (elbowRObj || armRObj)) {
        if (elbowRObj) {
          mountThirdPersonKnife(g, elbowRObj, gun, kId,
            isHeavy ? -0.012 : -0.010, isHeavy ? -0.283 : -0.268, isHeavy ? 0.120 : 0.118, 0.42);
        } else {
          mountThirdPersonKnife(g, armRObj, gun, kId, isHeavy ? 0.045 : 0.035, -0.46, 0.14, 0.42);
        }
      } else if (armRObj) {
        const hs = wId === 'bastion' ? 1.07 : (wId === 'phantom' ? 1.02 : (wId === 'aegis' ? 0.99 : 1.0));
        gun.position.set(isHeavy ? 0.095 : 0.085, -0.44 * hs, 0.22);
        gun.rotation.set(0.20, Math.PI - 0.14, 0.06);
        armRObj.add(gun);
      } else {
        gun.position.set(isHeavy ? 0.30 : 0.22, isHeavy ? 0.92 : 0.86, 0.24);
        gun.rotation.set(0.18, Math.PI - 0.14, 0.06);
        g.add(gun);
      }
    } catch {}

    // Subtle ground tactical ring in combat so allies/enemies/boss are instantly readable without ruining outfits!
    if (teamRingHex != null) {
      const ringM = new THREE.MeshBasicMaterial({ color: teamRingHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      const tRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.50, 28), ringM);
      tRing.rotation.x = -Math.PI / 2;
      tRing.position.y = 0.025;
      tRing.userData.ignoreHit = true;
      g.add(tRing);
    }

    

    setupSecondarySpringParts(g, glb);
    attachEquippedGearToWalker(g, glb, headObj, upperObj, equippedLoadout, isHeavy, wId, teamRingHex != null);
    if (teamRingHex == null && !window.SZ_DEVICE?.isLowEnd) addWalkerOutlines(glb);
    batchWalkerJoints(glb, teamRingHex == null);
    skinWalkerLegs(glb);

    return g;
  }

  // ==================== SHARED FORM-FITTING CYBERPUNK 3D GEAR BUILDERS ====================
  function makeBeveledPoly(pts, depth, material, bevel = 0.004) {
    const sh = new THREE.Shape();
    pts.forEach(([x, y], i) => { if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y); });
    sh.closePath();
    const lowEndPoly = !!(typeof window !== 'undefined' && window.SZ_DEVICE && window.SZ_DEVICE.isLowEnd);
    const cb = Math.min(bevel, depth * 0.25, polyExtent(pts) * 0.05);
    const useBevel = !lowEndPoly && cb > 0.0002;
    let geo = new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: useBevel,
      bevelThickness: useBevel ? cb : 0,
      bevelSize: useBevel ? cb : 0,
      bevelSegments: 1,
      curveSegments: 1
    });
    geo.translate(0, 0, -depth * 0.5);
    geo = indexAndSmoothExtrude(geo, 0.58);
    return new THREE.Mesh(geo, material);
  }

  // 僅用於剛建好的裝備和物資箱，各零件獨佔幾何體。保留透明排序與具名互動節點。
  function mergeDirectStaticMeshes(parent) {
    const batches = new Map();
    for (const part of parent.children) {
      if (!part.isMesh || part.name || !part.visible || part.material.transparent) continue;
      if (!batches.has(part.material)) batches.set(part.material, []);
      batches.get(part.material).push(part);
    }
    for (const [material, parts] of batches) {
      if (parts.length < 2) continue;
      parent.remove(...parts);
      detailBatch(parent, material, parts);
    }
  }

  function batchStaticGear(group, opts) {
    hardenSurfaceGroup(group, opts);
    mergeDirectStaticMeshes(group);
    group.traverse(sub => {
      if (sub !== group && sub.isGroup && sub.userData && sub.userData.batchStatic) {
        mergeDirectStaticMeshes(sub);
      }
    });
    return group;
  }

  function makeCyberGearPalette(hexColor) {
    const col = hexColor || 0x2cf4ff;
    return {
      // Build 246 PBR 二分：碳纖／工程塑料（啞光）對比 陽極合金／鈦件（金屬）。
      carbonM: new THREE.MeshStandardMaterial({ color: 0x151c2a, roughness: 0.68, metalness: 0.10, bumpMap: getMetalBump(), bumpScale: 0.008 }),
      alloyM: new THREE.MeshStandardMaterial({ color: col, roughness: 0.36, metalness: 0.80, bumpMap: getMetalBump(), bumpScale: 0.008 }),
      titaniumM: new THREE.MeshStandardMaterial({ color: 0x9db2c8, roughness: 0.30, metalness: 0.86 }),
      neonM: new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.25, roughness: 0.16, metalness: 0.20 }),
      visorM: new THREE.MeshStandardMaterial({ color: 0x0b1626, roughness: 0.12, metalness: 0.90, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    };
  }

  // 裝備自發光強度統一查表（Lv1 為 0）；背包無 lv 欄位，依格數換算
  const gearGlow = lv => window.EquipmentVisuals?.getLevelFx(lv).emissive ?? (lv > 1 ? 0.35 * (lv - 1) : 0);
  const backpackLv = cfg => {
    if (cfg && cfg.lv) return Math.max(1, Math.min(5, cfg.lv));
    const c = ((cfg && cfg.cols) || 4) * ((cfg && cfg.rows) || 4);
    return c >= 36 ? 5 : (c >= 30 ? 4 : (c >= 24 ? 3 : (c >= 18 ? 2 : 1)));
  };

  function buildCyberHelmetGroup(hCfg, baseR, styleId) {
    const st = window.EquipmentVisuals?.getStyle(styleId) || { shell: true, visor: true, cheek: true, antenna: true, crest: true };
    const hLv = (hCfg && hCfg.lv) || 1;
    const pal = makeCyberGearPalette((hCfg && hCfg.color) || 0x38a8ff);
    const grp = new THREE.Group();
    grp.name = 'Gear_Helmet';

    // 1) Build 246 去抱枕：10 折面階梯頭殼（下殼＋上蓋分件）＋內縮 6% 深色碳纖骨架露出環形接縫，取代 20×14 平滑球殼。
    const R = baseR;
    const shellPhi = Math.PI / 10; // 正前方落在平面中央，不是稜線
    const lowerShell = new THREE.Mesh(new THREE.LatheGeometry(
      [[R * 0.99, -R * 0.13], [R * 1.01, R * 0.06], [R * 0.985, R * 0.30], [R * 0.95, R * 0.36]].map(([r, y]) => new THREE.Vector2(r, y)), 10, shellPhi), pal.alloyM);
    const upperShell = new THREE.Mesh(new THREE.LatheGeometry(
      [[R * 0.925, R * 0.41], [R * 0.90, R * 0.47], [R * 0.76, R * 0.71], [R * 0.50, R * 0.90], [R * 0.20, R * 0.985], [0.0001, R * 1.0]].map(([r, y]) => new THREE.Vector2(r, y)), 10, shellPhi), pal.alloyM);
    const seamCore = new THREE.Mesh(new THREE.LatheGeometry(
      [[R * 0.94, R * 0.20], [R * 0.90, R * 0.46], [R * 0.80, R * 0.62]].map(([r, y]) => new THREE.Vector2(r, y)), 10, shellPhi), pal.carbonM);
    if (st.shell) for (const part of [lowerShell, upperShell, seamCore]) { part.scale.set(1.01, 0.87, 1.13); grp.add(part); }
    // 頭頂縱向加強筋 + 兩側鉚釘
    if (st.shell) grp.add(bevelBox(0.014, 0.010, R * 1.30, pal.titaniumM, 0, R * 0.87, -0.004, 0.002));
    if (st.shell) [-1, 1].forEach(s => {
      for (let i = 0; i < 3; i++) {
        const a = -0.55 + i * 0.55;
        grp.add(cyl(0.0042, 0.0042, 0.004, 6, pal.titaniumM, s * R * 0.99 * Math.cos(a) * 1.01, R * 0.13, R * 0.99 * Math.sin(a) * 1.13, 0, Math.PI / 2));
      }
    });

    const rim = new THREE.Mesh(new THREE.TorusGeometry(baseR * 0.99, 0.008, 6, 16), pal.carbonM);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(st.shell ? 1.01 : 1.10, 1.12, 1.0); // 額冠款外擴，避免埋進髮片
    rim.position.y = -0.002;
    grp.add(rim);

    // 2) Swept dorsal aero-spine + recessed neon optic crest
    const spine = makeBeveledPoly(
      [[-baseR * 0.82, 0], [-baseR * 0.55, baseR * 0.20], [baseR * 0.52, baseR * 0.16], [baseR * 0.88, -baseR * 0.02], [baseR * 0.40, -baseR * 0.05], [-baseR * 0.60, -baseR * 0.04]],
      0.020, pal.carbonM, 0.003
    );
    spine.rotation.y = Math.PI / 2;
    spine.position.set(0, baseR * 0.80, -0.004);
    if (st.shell) grp.add(spine);

    const crestOptic = bevelBox(0.009, 0.008, baseR * 1.10, pal.neonM, 0, baseR * 0.90, -0.002, 0.002);
    if (st.shell) grp.add(crestOptic);
    else grp.add(bevelBox(0.022, 0.030, 0.008, pal.neonM, 0, 0.012, baseR * 1.13, 0.002));

    // 3) Cyber temple hexagonal ear-pods with neon neural rings
    [-1, 1].forEach(s => {
      const pod = cyl(0.025, 0.028, 0.014, 6, pal.carbonM, s * (baseR * 0.99), -0.022, -0.004, 0, Math.PI / 2);
      grp.add(pod);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0028, 5, 12), pal.neonM);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(s * (baseR * 1.05), -0.022, -0.004);
      grp.add(ring);
    });

    // Swept neural micro-antenna on left temple (Lv2+)
    if (hLv >= 2) {
      const ant = cyl(0.0022, 0.0036, 0.088, 6, pal.titaniumM, -baseR * 1.03, 0.036, -0.018, -0.38, 0.12);
      if (st.antenna) grp.add(ant, sphere(0.0042, pal.neonM, -baseR * 1.06, 0.075, -0.048));

      // Curved wrap-around smoked-glass brow visor + neon trim arc
      const visorArc = new THREE.Mesh(
        new THREE.CylinderGeometry(baseR * 1.045, baseR * 1.025, 0.028, 12, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
        pal.visorM
      );
      visorArc.scale.set(1.01, 1.0, 1.11);
      visorArc.position.set(0, -0.004, 0.008);
      visorArc.rotation.x = 0.08;
      if (st.visor) grp.add(visorArc);

      const browArc = new THREE.Mesh(new THREE.TorusGeometry(baseR * 1.07, 0.0058, 5, 12, Math.PI * 0.64), pal.neonM);
      browArc.rotation.x = Math.PI / 2 + 0.08;
      browArc.rotation.z = Math.PI / 2 - Math.PI * 0.32; // 弧心朝 +Z（正面）
      browArc.scale.set(1.01, 1.11, 1.0);
      browArc.position.set(0, 0.008, 0.008);
      grp.add(browArc);
    }

    // Lv3+ 面罩款：貼著下半臉的弧形護板
    if (st.mask && hLv >= 3) {
      const mask = new THREE.Mesh(
        new THREE.CylinderGeometry(baseR * 1.0, baseR * 0.82, 0.040, 12, 1, true, -Math.PI * 0.26, Math.PI * 0.52),
        pal.carbonM
      );
      mask.material.side = THREE.DoubleSide;
      mask.scale.set(0.95, 1.0, 0.93);
      mask.position.set(0, -0.108, 0.004);
      grp.add(mask, bevelBox(0.040, 0.005, 0.004, pal.neonM, 0, -0.104, baseR * 0.88, 0.001));
    }

    // Lv3+: Swept angled cheek-fin guards hugging the jaw
    if (st.cheek && hLv >= 3) {
      [-1, 1].forEach(s => {
        const cheek = makeBeveledPoly([[0, 0], [0.056, -0.010], [0.068, -0.034], [0.018, -0.042], [-0.012, -0.016]], 0.010, pal.alloyM, 0.002);
        cheek.rotation.y = s * (Math.PI * 0.42);
        cheek.position.set(s * (baseR * 0.88), -0.026, baseR * 0.56);
        grp.add(cheek);
      });
    }

    // Lv4+: Low-profile tri-lens curved cyber-optic sensor array
    if (hLv >= 4) {
      const housing = makeBeveledPoly([[-0.044, -0.010], [0.044, -0.010], [0.036, 0.014], [-0.036, 0.014]], 0.022, pal.carbonM, 0.003);
      housing.position.set(0, 0.026, baseR * 1.06);
      housing.rotation.x = -0.18;
      grp.add(housing);
      [-0.024, 0, 0.024].forEach((ox, idx) => {
        const lens = cyl(idx === 1 ? 0.0085 : 0.0068, idx === 1 ? 0.0085 : 0.0068, 0.010, 10, pal.neonM, ox, 0.026, baseR * 1.085, Math.PI / 2);
        grp.add(lens);
      });
    }

    // Lv5: Swept V-chevron holographic wing-crest fins + upper halo arc
    if (hLv >= 5) {
      [-1, 1].forEach(s => {
        const wing = makeBeveledPoly([[0, 0], [-0.075, 0.042], [-0.105, 0.054], [-0.042, 0.012]], 0.007, pal.neonM, 0.0015);
        wing.rotation.y = s * (Math.PI * 0.46);
        wing.rotation.z = s * 0.14;
        wing.position.set(s * (baseR * 0.96), 0.032, -0.020);
        grp.add(wing);
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(baseR * 1.09, 0.005, 8, 22, Math.PI * 0.9), pal.neonM);
      halo.rotation.z = Math.PI * 0.05;
      halo.position.set(0, 0.024, -0.006);
      if (st.crest) grp.add(halo);
    }
    pal.neonM.emissiveIntensity = gearGlow(hLv);
    for (const side of [-1,1]) {
      const ear = dial(grp,pal.titaniumM,0.029,12,0.005,0.009,0.004,3);
      ear.rotation.z = Math.PI/2;
      ear.position.set(side*(baseR+0.021),-0.012,-0.008);
      for (let i = 0; i < 2; i++) {
        const guard = makeBeveledPoly([[0,0],[0.046*side,0.011],[0.038*side,-0.006],[0.008*side,-0.014]],0.008,pal.titaniumM,0.001);
        guard.position.set(side*baseR*0.46,-0.023-i*0.017,baseR*0.99);
        guard.rotation.y = side*0.64;
        grp.add(guard);
      }
      for (let i = 0; i < hLv; i++) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.005,0.009,0.004),pal.neonM);
        led.position.set(side*(0.016+i*0.008),0.024,baseR*1.115-i*0.002);
        led.rotation.z = -side*0.32;
        grp.add(led);
      }
    }
    return batchStaticGear(grp);
  }

  function buildCyberArmorGroup(aCfg, tW, tH, tDepth) {
    const aLv = (aCfg && aCfg.lv) || 1;
    const pal = makeCyberGearPalette((aCfg && aCfg.color) || 0x38a8ff);
    const grp = new THREE.Group();
    grp.name = 'Gear_Armor';

    const fZ = tDepth * 0.5 + 0.006;
    const bZ = -tDepth * 0.5 - 0.006;

    // 1) Contoured V-taper dual pectoral chest plates wrapping around front curve
    [-1, 1].forEach(s => {
      const pec = makeBeveledPoly(
        [[0.008 * s, tH * 0.34], [tW * 0.45 * s, tH * 0.38], [tW * 0.47 * s, tH * 0.06], [tW * 0.32 * s, -tH * 0.06], [0.010 * s, -tH * 0.03]],
        0.018, pal.alloyM, 0.004
      );
      pec.rotation.y = s * 0.18;
      pec.position.set(0, 0, fZ);
      grp.add(pec);
      // Build 246：胸板下方內縮深色底層（外擴 6%）露出接縫陰影＋四角六角鉚釘
      const pecPts = [[0.008 * s, tH * 0.34], [tW * 0.45 * s, tH * 0.38], [tW * 0.47 * s, tH * 0.06], [tW * 0.32 * s, -tH * 0.06], [0.010 * s, -tH * 0.03]];
      const cxp = tW * 0.25 * s, cyp = tH * 0.16;
      const under = makeBeveledPoly(pecPts.map(([x, y]) => [cxp + (x - cxp) * 1.06, cyp + (y - cyp) * 1.08]), 0.010, pal.carbonM, 0.002);
      under.rotation.y = s * 0.18;
      under.position.set(0, 0, fZ - 0.008);
      grp.add(under);
      [[tW * 0.40 * s, tH * 0.33], [tW * 0.42 * s, tH * 0.08], [tW * 0.06 * s, tH * 0.30]].forEach(([rx, ry]) => {
        const rv = cyl(0.0045, 0.0045, 0.004, 6, pal.titaniumM, rx, ry, fZ + 0.011 + Math.abs(rx) * Math.sin(0.18) * -1, Math.PI / 2);
        grp.add(rv);
      });
    });

    // Central hexagonal sternum plate + slim neon V-chevron
    const sternum = makeBeveledPoly(
      [[0, tH * 0.28], [tW * 0.14, tH * 0.16], [tW * 0.11, -tH * 0.06], [0, -tH * 0.12], [-tW * 0.11, -tH * 0.06], [-tW * 0.14, tH * 0.16]],
      0.022, pal.carbonM, 0.003
    );
    sternum.position.set(0, 0, fZ + 0.006);
    grp.add(sternum);

    // 2) Tapered abdominal chevron plates hugging V-waist
    [0, 1].forEach(ri => {
      const wScale = ri === 0 ? 0.33 : 0.25;
      const yOff = -tH * (0.14 + ri * 0.14);
      const ab = makeBeveledPoly(
        [[-tW * wScale, 0.034], [0, 0.016], [tW * wScale, 0.034], [tW * (wScale - 0.06), -0.026], [0, -0.044], [-tW * (wScale - 0.06), -0.026]],
        0.016, ri === 0 ? pal.alloyM : pal.carbonM, 0.003
      );
      ab.position.set(0, yOff, fZ - 0.002);
      grp.add(ab);
    });

    // 3) Curved side rib-wrap bands bridging chest & back without floating gaps
    [-1, 1].forEach(s => {
      const sideRib = makeBeveledPoly(
        [[-tDepth * 0.38, tH * 0.16], [tDepth * 0.38, tH * 0.18], [tDepth * 0.34, -tH * 0.22], [-tDepth * 0.34, -tH * 0.20]],
        0.014, pal.carbonM, 0.003
      );
      sideRib.rotation.y = Math.PI / 2;
      sideRib.rotation.z = s * 0.08;
      sideRib.position.set(s * (tW * 0.465), -tH * 0.04, 0);
      grp.add(sideRib);
    });

    // 4) Articulated rear exo-spine + angled scapular wing-plates
    for (let si = 0; si < 4; si++) {
      const vw = tW * (0.13 - si * 0.014);
      const vert = makeBeveledPoly(
        [[-vw, 0.026], [0, 0.014], [vw, 0.026], [vw * 0.72, -0.024], [0, -0.034], [-vw * 0.72, -0.024]],
        0.018, pal.carbonM, 0.003
      );
      vert.position.set(0, tH * (0.28 - si * 0.15), bZ - 0.006);
      grp.add(vert);
    }
    [-1, 1].forEach(s => {
      const scap = makeBeveledPoly(
        [[0.025 * s, tH * 0.35], [tW * 0.40 * s, tH * 0.38], [tW * 0.34 * s, tH * 0.02], [0.030 * s, tH * 0.06]],
        0.016, pal.alloyM, 0.004
      );
      scap.rotation.y = -s * 0.16;
      scap.position.set(0, 0, bZ);
      grp.add(scap);

      // Slim contoured collarbone shoulder straps
      const strap = bevelBox(0.038, 0.014, tDepth * 0.86, pal.carbonM, s * (tW * 0.29), tH * 0.41, 0, 0.003);
      strap.rotation.z = -s * 0.10;
      grp.add(strap);
    });

    // Lv3+: Cyberpunk Split-Tech Collar + Aerodynamic Teardrop Shoulder Shells
    if (aLv >= 3) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(tW * 0.25, 0.011, 8, 18, Math.PI * 1.45), pal.alloyM);
      collar.rotation.x = Math.PI / 2 - 0.22;
      collar.rotation.z = Math.PI * 0.78;
      collar.position.set(0, tH * 0.45, 0.012);
      grp.add(collar);

      const collarGlow = new THREE.Mesh(new THREE.TorusGeometry(tW * 0.236, 0.0032, 6, 18, Math.PI * 1.35), pal.neonM);
      collarGlow.rotation.x = Math.PI / 2 - 0.22;
      collarGlow.rotation.z = Math.PI * 0.82;
      collarGlow.position.set(0, tH * 0.456, 0.016);
      grp.add(collarGlow);

      // Build 246：六角錐台雙層階梯肩甲（外殼＋內縮深色底層），取代平滑球面殼。
      [-1, 1].forEach(s => {
        const a0 = s > 0 ? Math.PI * 0.5 - Math.PI * 0.40 : -Math.PI * 0.5 - Math.PI * 0.40;
        const under = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.064, 0.050, 6, 1, true, a0, Math.PI * 0.80), pal.carbonM);
        const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.070, 0.040, 6, 1, true, a0, Math.PI * 0.80), pal.alloyM);
        for (const [m, yOff] of [[under, -0.012], [outer, 0.006]]) {
          m.scale.set(0.82, 1.0, 1.16);
          m.rotation.z = -s * 0.24;
          m.position.set(s * (tW * 0.50), tH * 0.32 + yOff, 0);
          grp.add(m);
        }
        grp.add(bevelBox(0.040, 0.006, 0.060, pal.titaniumM, s * (tW * 0.50 + 0.012), tH * 0.32 + 0.024, 0, 0.0015));
      });
    }

    // Lv4+: Glowing collarbone & ribcage neon fiber trims
    if (aLv >= 4) {
      [-1, 1].forEach(s => {
        const chestLed = bevelBox(tW * 0.26, 0.009, 0.008, pal.neonM, s * (tW * 0.24), tH * 0.25, fZ + 0.012, 0.002);
        chestLed.rotation.z = -s * 0.24;
        chestLed.rotation.y = s * 0.18;
        grp.add(chestLed);

        const backLed = bevelBox(tW * 0.20, 0.008, 0.008, pal.neonM, s * (tW * 0.22), tH * 0.22, bZ - 0.010, 0.002);
        backLed.rotation.z = s * 0.28;
        backLed.rotation.y = -s * 0.16;
        grp.add(backLed);
      });
    }

    // Lv5: Faceted cyber-crystal sternum core + twin mini dorsal exo-fins
    if (aLv >= 5) {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), pal.neonM);
      core.scale.set(1.1, 1.35, 0.42);
      core.position.set(0, tH * 0.08, fZ + 0.020);
      grp.add(core);

      [-1, 1].forEach(s => {
        const fin = makeBeveledPoly([[0, 0], [0.055 * s, 0.070], [0.030 * s, -0.020]], 0.008, pal.neonM, 0.002);
        fin.rotation.y = s * 0.42;
        fin.position.set(s * (tW * 0.16), tH * 0.30, bZ - 0.022);
        grp.add(fin);
      });
    }
    // Lv2+：胸腹導線（等級越高越長），讓胸甲從 Lv2 起就有可見導光
    if (aLv >= 2) for (const side of [-1,1]) grp.add(bevelBox(0.005, tH*(0.08 + aLv*0.03), 0.006, pal.neonM, side*tW*0.17, -tH*0.02, fZ+0.014, 0.001));
    pal.neonM.emissiveIntensity = gearGlow(aLv);
    for (const side of [-1,1]) {
      for (let i = 0; i < 2; i++) {
        const shield = makeBeveledPoly([[0,0],[0.12,0.04],[0.22,-0.06],[0.19,-0.16],[0.04,-0.11]]
          .map(([x,y]) => [x*tW*side,y*tH]),tDepth*0.42,pal.alloyM,0.003);
        shield.position.set(side*tW*(0.35+i*0.035),tH*(0.43-i*0.12),0.014);
        grp.add(shield);
      }
      for (let i = 0; i < 7; i++) {
        const stitch = new THREE.Mesh(new THREE.BoxGeometry(tW*0.026,0.004,0.004),pal.titaniumM);
        const x = tW*(0.16+i*0.04);
        stitch.position.set(side*x,tH*(0.10+i*0.024),fZ+0.014-x*0.18);
        stitch.rotation.z = side*0.44;
        grp.add(stitch);
      }
    }
    return batchStaticGear(grp);
  }

  function buildCyberBackpackGroup(bCfg, bScale) {
    const id = (bCfg && bCfg.id) || '';
    const cells = ((bCfg && bCfg.cols) || 4) * ((bCfg && bCfg.rows) || 4);
    const bCol = (bCfg && bCfg.color) || (cells >= 30 ? 0xffd038 : (cells >= 20 ? 0x2cf4ff : (cells >= 12 ? 0x38bdf8 : 0x38d986)));
    const pal = makeCyberGearPalette(bCol);
    const grp = new THREE.Group();
    grp.name = 'Gear_Backpack';

    const s = bScale;
    const depth = 0.082 * s;
    const shellZ = -depth * 0.5;
    const addHooks = (spreadX, yPos) => {
      [-1, 1].forEach(side => {
        const latch = bevelBox(0.026 * s, 0.016 * s, 0.044 * s, pal.titaniumM, side * spreadX * s, yPos * s, 0.014 * s, 0.003);
        latch.rotation.x = 0.25;
        grp.add(latch);
      });
    };

    if (id === 'bag_scout') {
      // 掠影斜挎战术包 (4×3): 紧凑横置斜挎腰/胸包 + 对角斜挎背带 + 快开斜拉链前袋
      const bodyD = 0.068 * s;
      const bodyZ = -bodyD * 0.5;
      const slingBody = makeBeveledPoly(
        [[-0.125 * s, 0.068 * s], [0.125 * s, 0.068 * s], [0.145 * s, -0.015 * s], [0.112 * s, -0.085 * s], [-0.112 * s, -0.085 * s], [-0.145 * s, -0.015 * s]],
        bodyD, pal.carbonM, 0.010 * s
      );
      slingBody.position.set(0, -0.008 * s, bodyZ);
      slingBody.rotation.z = -0.10;
      grp.add(slingBody);
      // 对角斜挎主背带（左上→右下）
      const strap = bevelBox(0.036 * s, 0.30 * s, 0.014 * s, pal.alloyM, 0, 0.02 * s, 0.004 * s, 0.003);
      strap.rotation.z = -0.62;
      grp.add(strap);
      // 快取斜置前袋 + 金属扣具 + 霓虹快拉条
      const frontPouch = bevelBox(0.165 * s, 0.068 * s, 0.026 * s, pal.alloyM, -0.006 * s, 0.018 * s, -bodyD - 0.008 * s, 0.006 * s);
      frontPouch.rotation.z = -0.10;
      grp.add(frontPouch);
      const lowZip = bevelBox(0.125 * s, 0.038 * s, 0.020 * s, pal.titaniumM, 0.008 * s, -0.044 * s, -bodyD - 0.006 * s, 0.004 * s);
      lowZip.rotation.z = -0.10;
      grp.add(lowZip);
      const bar = bevelBox(0.132 * s, 0.009 * s, 0.010 * s, pal.neonM, -0.006 * s, 0.018 * s, -bodyD - 0.020 * s, 0.002);
      bar.rotation.z = -0.10;
      grp.add(bar);
      grp.add(bevelBox(0.032 * s, 0.028 * s, 0.018 * s, pal.titaniumM, -0.118 * s, 0.060 * s, bodyZ, 0.003));
      grp.add(bevelBox(0.028 * s, 0.024 * s, 0.018 * s, pal.neonM, 0.118 * s, -0.062 * s, bodyZ, 0.003));
      addHooks(0.060, 0.072);
    } else if (id === 'bag_lv1') {
      // 星旅轻囊 (4×4): 圆角轻便双肩日常背包 + 顶提环 + 双竖向压缩织带 + 弧形下腹袋
      const d1 = 0.076 * s;
      const z1 = -d1 * 0.5;
      grp.add(bevelBox(0.195 * s, 0.255 * s, d1, pal.carbonM, 0, -0.005 * s, z1, 0.028 * s));
      // 顶部弧形提手环
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.036 * s, 0.008 * s, 6, 12, Math.PI), pal.titaniumM);
      handle.position.set(0, 0.122 * s, z1);
      grp.add(handle);
      // 上前袋与下圆弧腹袋
      grp.add(bevelBox(0.148 * s, 0.074 * s, 0.024 * s, pal.alloyM, 0, 0.056 * s, -d1 - 0.006 * s, 0.012 * s));
      grp.add(bevelBox(0.152 * s, 0.095 * s, 0.028 * s, pal.alloyM, 0, -0.062 * s, -d1 - 0.008 * s, 0.014 * s));
      // 双竖向压缩织带与发光导光条
      [-0.054, 0.054].forEach(sx => {
        grp.add(bevelBox(0.015 * s, 0.228 * s, 0.010 * s, pal.titaniumM, sx * s, -0.005 * s, -d1 - 0.018 * s, 0.002));
        grp.add(bevelBox(0.007 * s, 0.195 * s, 0.008 * s, pal.neonM, sx * s, -0.005 * s, -d1 - 0.024 * s, 0.002));
      });
      grp.add(bevelBox(0.062 * s, 0.012 * s, 0.010 * s, pal.neonM, 0, 0.056 * s, -d1 - 0.020 * s, 0.002));
      addHooks(0.064, 0.122);
    } else if (id === 'bag_patrol') {
      // 巡界折叠背包 (6×3): 高挑窄身卷口巡逻包 + 折叠收口顶领 + 侧边战术水壶筒
      const dP = 0.070 * s;
      const zP = -dP * 0.5;
      grp.add(bevelBox(0.168 * s, 0.305 * s, dP, pal.carbonM, 0, -0.005 * s, zP, 0.016 * s));
      // 标志性折叠卷口顶领（横向扁卷筒 + 双竖扣）
      grp.add(bevelBox(0.178 * s, 0.044 * s, dP * 1.12, pal.alloyM, 0, 0.158 * s, zP - 0.004 * s, 0.014 * s));
      grp.add(cyl(0.020 * s, 0.020 * s, 0.176 * s, 8, pal.titaniumM, 0, 0.174 * s, zP - 0.004 * s, 0, Math.PI / 2));
      [-0.048, 0.048].forEach(bx => {
        grp.add(bevelBox(0.018 * s, 0.088 * s, 0.012 * s, pal.titaniumM, bx * s, 0.120 * s, -dP - 0.008 * s, 0.002));
        grp.add(bevelBox(0.022 * s, 0.016 * s, 0.016 * s, pal.neonM, bx * s, 0.076 * s, -dP - 0.011 * s, 0.002));
      });
      // 斜切 MOLLE 前翻片
      const flap = makeBeveledPoly(
        [[-0.076 * s, 0.068 * s], [0.076 * s, 0.068 * s], [0.076 * s, -0.045 * s], [-0.076 * s, -0.095 * s]],
        0.018 * s, pal.alloyM, 0.004 * s
      );
      flap.position.set(0, -0.020 * s, -dP - 0.004 * s);
      grp.add(flap);
      // 双侧细长水壶/工具网筒
      [-1, 1].forEach(side => {
        grp.add(cyl(0.024 * s, 0.021 * s, 0.160 * s, 8, pal.titaniumM, side * 0.096 * s, -0.055 * s, zP));
        grp.add(cyl(0.0255 * s, 0.0255 * s, 0.012 * s, 8, pal.neonM, side * 0.096 * s, 0.010 * s, zP));
      });
      grp.add(bevelBox(0.118 * s, 0.008 * s, 0.009 * s, pal.neonM, 0, 0.032 * s, -dP - 0.022 * s, 0.002));
      addHooks(0.058, 0.140);
    } else if (id === 'bag_lv2') {
      // 折跃扩容舱 (5×4): 棱面八角硬壳扩容舱 + 中央圆形折跃核徽章 + 双斜置能量舱
      const d2 = 0.088 * s;
      const z2 = -d2 * 0.5;
      const octa = makeBeveledPoly(
        [[-0.088 * s, 0.155 * s], [0.088 * s, 0.155 * s], [0.130 * s, 0.085 * s], [0.124 * s, -0.105 * s], [0.078 * s, -0.158 * s], [-0.078 * s, -0.158 * s], [-0.124 * s, -0.105 * s], [-0.130 * s, 0.085 * s]],
        d2, pal.carbonM, 0.012 * s
      );
      octa.position.set(0, 0, z2);
      grp.add(octa);
      // 上翻蛤壳装甲盖
      const lid2 = makeBeveledPoly(
        [[-0.082 * s, 0.142 * s], [0.082 * s, 0.142 * s], [0.110 * s, 0.052 * s], [0, 0.022 * s], [-0.110 * s, 0.052 * s]],
        0.022 * s, pal.alloyM, 0.006 * s
      );
      lid2.position.set(0, 0, -d2 - 0.006 * s);
      grp.add(lid2);
      [-1, 1].forEach(side => {
        const chev = bevelBox(0.074 * s, 0.009 * s, 0.010 * s, pal.neonM, side * 0.038 * s, 0.034 * s, -d2 - 0.016 * s, 0.002);
        chev.rotation.z = side * 0.34;
        grp.add(chev);
        // 双斜置能量推进舱
        grp.add(cyl(0.024 * s, 0.018 * s, 0.172 * s, 10, pal.titaniumM, side * 0.122 * s, -0.028 * s, z2 - 0.004 * s, 0.08, -side * 0.16));
        grp.add(cyl(0.026 * s, 0.026 * s, 0.016 * s, 10, pal.neonM, side * 0.115 * s, 0.028 * s, z2 - 0.004 * s, 0.08, -side * 0.16));
      });
      // 中央圆形折跃核心环
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.042 * s, 0.009 * s, 8, 18), pal.neonM);
      ring2.position.set(0, -0.052 * s, -d2 - 0.016 * s);
      grp.add(ring2);
      grp.add(cyl(0.024 * s, 0.024 * s, 0.016 * s, 12, pal.titaniumM, 0, -0.052 * s, -d2 - 0.012 * s, Math.PI / 2));
      addHooks(0.066, 0.145);
    } else if (id === 'bag_tactical') {
      // 裂隙远征行军包 (5×5): 高大军用远征背囊 + 双侧外挂圆筒包 + 三横压缩带 + 底部睡袋卷
      const dT = 0.094 * s;
      const zT = -dT * 0.5;
      grp.add(bevelBox(0.205 * s, 0.295 * s, dT, pal.carbonM, 0, 0.010 * s, zT, 0.016 * s));
      // 厚实顶罩头包
      grp.add(bevelBox(0.218 * s, 0.066 * s, dT * 1.15, pal.alloyM, 0, 0.155 * s, zT - 0.008 * s, 0.014 * s));
      // 双侧大型可拆外挂圆筒副包
      [-1, 1].forEach(side => {
        grp.add(bevelBox(0.056 * s, 0.195 * s, 0.068 * s, pal.alloyM, side * 0.128 * s, -0.015 * s, zT - 0.002 * s, 0.012 * s));
        grp.add(bevelBox(0.060 * s, 0.016 * s, 0.072 * s, pal.neonM, side * 0.128 * s, 0.045 * s, zT - 0.002 * s, 0.003));
      });
      // 三道横向织物压缩带
      [-0.045, 0.012, 0.068].forEach(ty => {
        grp.add(bevelBox(0.188 * s, 0.014 * s, 0.014 * s, pal.titaniumM, 0, ty * s, -dT - 0.008 * s, 0.003));
        grp.add(bevelBox(0.098 * s, 0.006 * s, 0.016 * s, pal.neonM, 0, ty * s, -dT - 0.010 * s, 0.002));
      });
      // 底部外挂睡袋/帐篷卷
      grp.add(cyl(0.040 * s, 0.040 * s, 0.245 * s, 12, pal.titaniumM, 0, -0.158 * s, zT - 0.012 * s, 0, Math.PI / 2));
      [-0.072, 0.072].forEach(rx => {
        grp.add(cyl(0.043 * s, 0.043 * s, 0.014 * s, 10, pal.alloyM, rx * s, -0.158 * s, zT - 0.012 * s, 0, Math.PI / 2));
      });
      addHooks(0.072, 0.152);
    } else if (id === 'bag_lv3') {
      // 虚空重型背匣 (6×5): 宽厚装甲货柜背匣 + 斜角分体顶盖 + 菱形虚空核心 + 右侧长鞭天线
      const d3 = 0.104 * s;
      const z3 = -d3 * 0.5;
      grp.add(bevelBox(0.258 * s, 0.305 * s, d3, pal.carbonM, 0, 0, z3, 0.018 * s));
      grp.add(bevelBox(0.268 * s, 0.074 * s, d3 * 1.12, pal.alloyM, 0, 0.125 * s, z3 - 0.008 * s, 0.012 * s));
      grp.add(bevelBox(0.262 * s, 0.022 * s, d3 * 1.08, pal.titaniumM, 0, -0.152 * s, z3, 0.005 * s));
      // 两侧斜向装甲加强筋与侧推进舱
      [-1, 1].forEach(side => {
        const rib = bevelBox(0.016 * s, 0.220 * s, 0.018 * s, pal.alloyM, side * 0.108 * s, -0.010 * s, -d3 - 0.006 * s, 0.003);
        rib.rotation.z = side * 0.08;
        grp.add(rib);
        grp.add(cyl(0.026 * s, 0.020 * s, 0.180 * s, 8, pal.titaniumM, side * 0.145 * s, -0.020 * s, z3, 0.06, -side * 0.12));
        grp.add(cyl(0.027 * s, 0.027 * s, 0.016 * s, 8, pal.neonM, side * 0.140 * s, 0.042 * s, z3, 0.06, -side * 0.12));
      });
      // 中央菱形虚空核心凹槽
      const diamond = bevelBox(0.078 * s, 0.078 * s, 0.018 * s, pal.neonM, 0, -0.042 * s, -d3 - 0.008 * s, 0.005 * s);
      diamond.rotation.z = Math.PI / 4;
      grp.add(diamond);
      const innerD = bevelBox(0.044 * s, 0.044 * s, 0.022 * s, pal.titaniumM, 0, -0.042 * s, -d3 - 0.010 * s, 0.003);
      innerD.rotation.z = Math.PI / 4;
      grp.add(innerD);
      // 顶盖横灯条与四角铆钉
      grp.add(bevelBox(0.182 * s, 0.012 * s, 0.012 * s, pal.neonM, 0, 0.126 * s, -d3 - 0.020 * s, 0.002));
      [[-0.105, 0.145], [0.105, 0.145], [-0.105, 0.095], [0.105, 0.095]].forEach(([rx, ry]) => {
        grp.add(cyl(0.006 * s, 0.006 * s, 0.008 * s, 6, pal.titaniumM, rx * s, ry * s, -d3 - 0.022 * s, Math.PI / 2));
      });
      // 右上长鞭遥测天线
      grp.add(cyl(0.003 * s, 0.005 * s, 0.24 * s, 6, pal.titaniumM, 0.098 * s, 0.255 * s, z3, -0.10, -0.08));
      grp.add(sphere(0.008 * s, pal.neonM, 0.108 * s, 0.372 * s, z3 - 0.012 * s));
      addHooks(0.080, 0.155);
    } else if (id === 'bag_lv4') {
      // 深域货运远征箱 (6×6): 外骨骼液压货运母箱 + 四角护笼 + 双开对门货舱 + 顶部横梁雷达毂
      const d4 = 0.114 * s;
      const z4 = -d4 * 0.5;
      grp.add(bevelBox(0.268 * s, 0.328 * s, d4, pal.carbonM, 0, 0, z4, 0.016 * s));
      // 双侧液压外骨骼立柱
      [-1, 1].forEach(side => {
        grp.add(bevelBox(0.032 * s, 0.340 * s, d4 * 1.10, pal.titaniumM, side * 0.148 * s, 0, z4, 0.008 * s));
        grp.add(cyl(0.014 * s, 0.014 * s, 0.220 * s, 8, pal.alloyM, side * 0.168 * s, -0.020 * s, z4));
        grp.add(bevelBox(0.010 * s, 0.210 * s, 0.016 * s, pal.neonM, side * 0.148 * s, -0.015 * s, -d4 - 0.008 * s, 0.002));
      });
      // 上部指挥/电源舱 + 顶部重型提梁
      grp.add(bevelBox(0.238 * s, 0.078 * s, 0.028 * s, pal.alloyM, 0, 0.105 * s, -d4 - 0.008 * s, 0.008 * s));
      grp.add(cyl(0.024 * s, 0.028 * s, 0.022 * s, 10, pal.neonM, 0, 0.105 * s, -d4 - 0.022 * s, Math.PI / 2));
      grp.add(bevelBox(0.180 * s, 0.020 * s, 0.024 * s, pal.titaniumM, 0, 0.188 * s, z4, 0.005 * s));
      [-0.080, 0.080].forEach(hx => {
        grp.add(bevelBox(0.020 * s, 0.036 * s, 0.024 * s, pal.titaniumM, hx * s, 0.168 * s, z4, 0.004 * s));
      });
      // 对开双扇装甲货舱门
      [-1, 1].forEach(side => {
        grp.add(bevelBox(0.108 * s, 0.182 * s, 0.024 * s, pal.alloyM, side * 0.060 * s, -0.048 * s, -d4 - 0.006 * s, 0.006 * s));
        grp.add(bevelBox(0.078 * s, 0.012 * s, 0.012 * s, pal.neonM, side * 0.060 * s, -0.048 * s, -d4 - 0.020 * s, 0.002));
      });
      grp.add(bevelBox(0.285 * s, 0.022 * s, d4 * 1.12, pal.titaniumM, 0, -0.168 * s, z4, 0.006 * s));
      addHooks(0.084, 0.164);
    } else {
      // bag_lv5 零号奇点空间舱 (7×6): 旗舰级相位折叠空间舱 + 宽幅折翼护盾 + 悬浮光环奇点核心 + 双天线
      const d5 = 0.118 * s;
      const z5 = -d5 * 0.5;
      const hull5 = makeBeveledPoly(
        [[-0.105 * s, 0.182 * s], [0.105 * s, 0.182 * s], [0.152 * s, 0.098 * s], [0.142 * s, -0.120 * s], [0.095 * s, -0.182 * s], [-0.095 * s, -0.182 * s], [-0.142 * s, -0.120 * s], [-0.152 * s, 0.098 * s]],
        d5, pal.carbonM, 0.016 * s
      );
      hull5.position.set(0, 0, z5);
      grp.add(hull5);
      // 宽幅扫掠翼盾 + 双稳态尾鳍天线
      [-1, 1].forEach(side => {
        const wing = makeBeveledPoly(
          [[0, 0.095 * s], [0.092 * s * side, 0.148 * s], [0.082 * s * side, -0.085 * s], [0, -0.125 * s]],
          0.014 * s, pal.alloyM, 0.004 * s
        );
        wing.rotation.y = side * 0.34;
        wing.position.set(side * 0.122 * s, 0.012 * s, -d5 * 0.72);
        grp.add(wing);
        const wingStrip = bevelBox(0.008 * s, 0.195 * s, 0.012 * s, pal.neonM, side * 0.185 * s, 0.025 * s, -d5 * 0.92, 0.002);
        wingStrip.rotation.z = -side * 0.08;
        grp.add(wingStrip);
        const ant = cyl(0.003 * s, 0.006 * s, 0.25 * s, 6, pal.titaniumM, side * 0.098 * s, 0.268 * s, z5, -0.14, -side * 0.14);
        grp.add(ant);
        grp.add(sphere(0.009 * s, pal.neonM, side * 0.116 * s, 0.390 * s, z5 - 0.018 * s));
      });
      // 上部装甲楣板与散热百叶
      grp.add(bevelBox(0.210 * s, 0.062 * s, 0.028 * s, pal.alloyM, 0, 0.118 * s, -d5 - 0.008 * s, 0.008 * s));
      grp.add(bevelBox(0.168 * s, 0.012 * s, 0.010 * s, pal.neonM, 0, 0.118 * s, -d5 - 0.022 * s, 0.002));
      // 标志性奇点光球 + 双层悬浮外环
      grp.add(sphere(0.056 * s, pal.neonM, 0, -0.025 * s, -d5 - 0.016 * s));
      const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.078 * s, 0.009 * s, 8, 24), pal.neonM);
      halo1.position.set(0, -0.025 * s, -d5 - 0.022 * s);
      grp.add(halo1);
      const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.098 * s, 0.006 * s, 6, 20), pal.titaniumM);
      halo2.position.set(0, -0.025 * s, -d5 - 0.014 * s);
      grp.add(halo2);
      for (let i = 0; i < 3; i++) {
        grp.add(bevelBox(0.105 * s, 0.010 * s, 0.010 * s, pal.titaniumM, 0, (-0.125 - i * 0.018) * s, -d5 - 0.010 * s, 0.002));
      }
      addHooks(0.086, 0.172);
    }

    pal.neonM.emissiveIntensity = gearGlow(backpackLv(bCfg));
    return batchStaticGear(grp);
  }

  function buildCyberRigGroup(rigCfg) {
    const id = (rigCfg && rigCfg.id) || '';
    const lv = (rigCfg && rigCfg.lv) || 1;
    const pal = makeCyberGearPalette((rigCfg && rigCfg.color) || 0x38d986);
    pal.neonM.emissiveIntensity = gearGlow(Math.min(5, lv + 1));
    const grp = new THREE.Group();
    grp.name = 'Gear_TacticalRig';

    if (id === 'rig_lv1' || lv === 1) {
      // Lv1 轻型侦察胸挂 (4×2): 轻便低腰 X-型交叉肩带 + 2个开口快拔弹匣袖 + 1个侧边小拉链包 + 对讲机夹
      const w = 0.29, h = 0.155;
      grp.add(bevelBox(w, h, 0.044, pal.carbonM, 0, -0.01, 0, 0.010));
      grp.add(bevelBox(w * 0.92, 0.008, 0.050, pal.neonM, 0, 0.048, 0.004, 0.002));
      // X-型轻量倾斜肩带 + 左肩通讯夹
      [-1, 1].forEach(side => {
        const strap = bevelBox(0.036, 0.22, 0.022, pal.carbonM, side * 0.102, 0.158, -0.006, 0.005);
        strap.rotation.z = -side * 0.22;
        grp.add(strap);
        grp.add(bevelBox(0.044, 0.018, 0.030, pal.titaniumM, side * 0.095, 0.072, 0.004, 0.003));
      });
      grp.add(bevelBox(0.028, 0.052, 0.022, pal.alloyM, -0.105, 0.140, 0.016, 0.004));
      grp.add(cyl(0.004, 0.004, 0.065, 6, pal.titaniumM, -0.105, 0.188, 0.016));
      // 2个窄开口快拔弹匣袋（露弹匣顶）+ 右侧小工具袋
      [-0.082, -0.018].forEach(px => {
        grp.add(bevelBox(0.050, 0.108, 0.044, pal.alloyM, px, -0.022, 0.040, 0.006));
        grp.add(bevelBox(0.038, 0.028, 0.024, pal.titaniumM, px, 0.042, 0.040, 0.003));
        grp.add(bevelBox(0.036, 0.007, 0.048, pal.neonM, px, -0.020, 0.042, 0.002));
      });
      grp.add(bevelBox(0.082, 0.088, 0.042, pal.alloyM, 0.084, -0.024, 0.038, 0.008));
      grp.add(bevelBox(0.058, 0.007, 0.046, pal.neonM, 0.084, -0.006, 0.040, 0.002));
    } else if (id === 'rig_lv2' || lv === 2) {
      // Lv2 标准突击胸挂 (6×2): 标准 H-型战术背心 + 胸桥织带 + 4个均齐步枪弹匣袋 + 双翼圆柱手雷套
      const w = 0.36, h = 0.195;
      grp.add(bevelBox(w, h, 0.056, pal.carbonM, 0, 0, 0, 0.012));
      grp.add(bevelBox(w * 0.94, 0.016, 0.064, pal.titaniumM, 0, h * 0.34, 0.004, 0.003));
      grp.add(bevelBox(w * 0.92, 0.008, 0.068, pal.neonM, 0, h * 0.19, 0.006, 0.002));
      // H-型直肩带 + 胸骨横桥
      [-1, 1].forEach(side => {
        grp.add(bevelBox(0.050, 0.21, 0.030, pal.carbonM, side * 0.125, h * 0.5 + 0.088, -0.006, 0.005));
        grp.add(bevelBox(0.056, 0.022, 0.040, pal.titaniumM, side * 0.125, h * 0.5 + 0.016, 0.004, 0.004));
      });
      grp.add(bevelBox(0.20, 0.028, 0.022, pal.alloyM, 0, h * 0.5 + 0.068, 0.006, 0.004));
      // 4个标准均齐快拔弹匣袋
      [-0.105, -0.035, 0.035, 0.105].forEach(px => {
        grp.add(bevelBox(0.058, 0.124, 0.052, pal.alloyM, px, -0.022, 0.048, 0.008));
        grp.add(bevelBox(0.046, 0.024, 0.028, pal.titaniumM, px, 0.048, 0.052, 0.004));
        grp.add(bevelBox(0.042, 0.008, 0.056, pal.neonM, px, -0.020, 0.050, 0.002));
      });
      // 双侧翼手雷/烟雾弹挂筒
      [-1, 1].forEach(side => {
        grp.add(cyl(0.024, 0.024, 0.105, 8, pal.titaniumM, side * 0.188, -0.020, 0.020));
        grp.add(cyl(0.026, 0.026, 0.014, 8, pal.neonM, side * 0.188, 0.012, 0.020));
      });
    } else if (id === 'rig_lv3' || lv === 3) {
      // Lv3 重型多联装弹挂 (6×3): 厚重护胸护肩轭 + 中央 2×2 双鼓弹鼓主仓 + 双侧厚重副仓 + 底部圆筒医疗卷
      const w = 0.42, h = 0.255;
      grp.add(bevelBox(w, h, 0.072, pal.carbonM, 0, 0, 0, 0.014));
      // 厚重锁骨护肩轭（一体成型上护领）
      grp.add(bevelBox(w * 0.86, 0.055, 0.068, pal.alloyM, 0, h * 0.5 + 0.022, -0.004, 0.010));
      [-1, 1].forEach(side => {
        grp.add(bevelBox(0.072, 0.21, 0.042, pal.carbonM, side * 0.145, h * 0.5 + 0.098, -0.006, 0.008));
        grp.add(bevelBox(0.082, 0.030, 0.052, pal.titaniumM, side * 0.145, h * 0.5 + 0.030, 0.006, 0.005));
        // 加厚装甲侧翼护板
        grp.add(bevelBox(0.062, h * 0.84, 0.058, pal.titaniumM, side * (w * 0.5 + 0.018), -0.008, -0.004, 0.008));
      });
      // 中央标志性双鼓弹鼓主仓（两个凸起圆鼓仓）
      grp.add(bevelBox(0.168, 0.162, 0.068, pal.alloyM, 0, -0.014, 0.054, 0.012));
      [-0.040, 0.040].forEach(dx => {
        grp.add(cyl(0.038, 0.038, 0.038, 12, pal.titaniumM, dx, -0.022, 0.086, Math.PI / 2));
        grp.add(cyl(0.024, 0.024, 0.042, 10, pal.neonM, dx, -0.022, 0.088, Math.PI / 2));
      });
      grp.add(bevelBox(0.125, 0.018, 0.024, pal.neonM, 0, 0.056, 0.084, 0.004));
      // 双侧厚重多联装副仓
      [-0.146, 0.146].forEach(px => {
        grp.add(bevelBox(0.096, 0.148, 0.064, pal.alloyM, px, -0.014, 0.050, 0.010));
        grp.add(bevelBox(0.076, 0.026, 0.032, pal.titaniumM, px, 0.058, 0.056, 0.004));
        grp.add(bevelBox(0.072, 0.010, 0.068, pal.neonM, px, -0.014, 0.054, 0.002));
      });
      // 底部外挂圆柱止血/医疗卷包
      grp.add(cyl(0.032, 0.032, 0.195, 10, pal.titaniumM, 0, -h * 0.5 - 0.026, 0.046, 0, Math.PI / 2));
      [-0.060, 0.060].forEach(rx => grp.add(cyl(0.035, 0.035, 0.014, 10, pal.neonM, rx, -h * 0.5 - 0.026, 0.046, 0, Math.PI / 2)));
    } else {
      // rig_lv4 高阶战术模组胸挂 (8×3): 星蚀磁轨外骨骼模组胸挂 + 双层矩阵弹仓 + 双翼能量荚 + 菱形核心徽章
      const w = 0.48, h = 0.275;
      grp.add(bevelBox(w, h, 0.074, pal.carbonM, 0, 0, 0, 0.014));
      // 宽幅磁轨外骨骼肩轭与发光导轨
      [-1, 1].forEach(side => {
        grp.add(bevelBox(0.088, 0.062, 0.074, pal.titaniumM, side * 0.160, h * 0.5 + 0.022, 0.002, 0.008));
        grp.add(bevelBox(0.072, 0.22, 0.044, pal.carbonM, side * 0.162, h * 0.5 + 0.105, -0.008, 0.008));
        grp.add(bevelBox(0.012, 0.175, 0.014, pal.neonM, side * 0.162, h * 0.5 + 0.105, 0.018, 0.002));
        // 侧翼能量稳定荚
        const pod = bevelBox(0.048, 0.185, 0.078, pal.alloyM, side * (w * 0.5 + 0.022), -0.005, 0.014, 0.010);
        pod.rotation.z = side * 0.08;
        grp.add(pod);
        grp.add(bevelBox(0.012, 0.135, 0.016, pal.neonM, side * (w * 0.5 + 0.042), -0.005, 0.036, 0.002));
      });
      // 中央菱形磁轨核心徽章
      const badge = bevelBox(0.056, 0.056, 0.028, pal.neonM, 0, h * 0.5 + 0.014, 0.048, 0.005);
      badge.rotation.z = Math.PI / 4;
      grp.add(badge);
      const badgeInner = bevelBox(0.028, 0.028, 0.032, pal.titaniumM, 0, h * 0.5 + 0.014, 0.050, 0.003);
      badgeInner.rotation.z = Math.PI / 4;
      grp.add(badgeInner);
      // 上层：4联装快拔矩阵仓
      [-0.156, -0.052, 0.052, 0.156].forEach(px => {
        grp.add(bevelBox(0.084, 0.102, 0.062, pal.alloyM, px, 0.042, 0.052, 0.008));
        grp.add(bevelBox(0.062, 0.014, 0.024, pal.neonM, px, 0.098, 0.062, 0.003));
      });
      // 下层：3联装加宽战术模组盒
      [-0.145, 0, 0.145].forEach(px => {
        grp.add(bevelBox(0.118, 0.094, 0.068, pal.titaniumM, px, -0.072, 0.056, 0.008));
        grp.add(bevelBox(0.092, 0.012, 0.012, pal.neonM, px, -0.072, 0.092, 0.002));
      });
    }
    return batchStaticGear(grp);
  }

  // 各行者的貼合參數、外觀變體與髮片遮罩統一註冊在 js/equipment_visual_map.js
  const _warnedUnfitWalkers = new Set();

  // 只改發光件顏色；底色仍用裝備等級色，保留稀有度辨識。材質皆為本次專屬副本。
  function tintGearGlow(group, hex) {
    group.traverse(o => {
      const m = o.isMesh && o.material;
      if (!m || !m.emissive || !m.emissive.getHex()) return;
      m.color.setHex(hex);
      m.emissive.setHex(hex);
    });
  }

  // 髮片遮罩：hide 直接移除；press 只把盔緣以上、超出盔殼的頂點收進殼內。來源幾何不改，壓低版按角色快取。
  const pressedHairCache = new WeakMap();
  function maskHairUnderHelmet(headObj, helmet, baseR, rules, cacheKey) {
    if (!headObj || !rules || (!rules.hide && !rules.press)) return;
    headObj.updateWorldMatrix(true, true);
    helmet.updateMatrix();
    const headInv = headObj.matrixWorld.clone().invert();
    const helmInv = helmet.matrix.clone().invert();
    const limit = baseR * 0.88;
    const drop = [], squeeze = [];
    headObj.traverse(o => {
      if (!o.isMesh || !o.geometry) return;
      const n = o.name || (o.parent && o.parent.name) || '';
      if (rules.hide && rules.hide.test(n)) drop.push(o);
      else if (rules.press && rules.press.test(n)) squeeze.push(o);
    });
    drop.forEach(o => o.parent.remove(o));
    const v = new THREE.Vector3();
    squeeze.forEach(o => {
      let byKey = pressedHairCache.get(o.geometry);
      if (!byKey) pressedHairCache.set(o.geometry, byKey = new Map());
      let geo = byKey.get(cacheKey);
      if (!geo) {
        const toHelm = helmInv.clone().multiply(headInv).multiply(o.matrixWorld);
        const back = toHelm.clone().invert();
        const src = o.geometry.attributes.position;
        const out = new Float32Array(src.count * 3);
        for (let i = 0; i < src.count; i++) {
          v.fromBufferAttribute(src, i).applyMatrix4(toHelm);
          // 換算回盔殼剖面座標（殼體縮放 1.01 / 0.87 / 1.13）
          const x = v.x / 1.01, y = v.y / 0.87, z = v.z / 1.13;
          const len = Math.hypot(x, y, z);
          if (y > 0 && len > limit) v.multiplyScalar(limit / len);
          v.applyMatrix4(back);
          out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
        }
        geo = o.geometry.clone();
        geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        byKey.set(cacheKey, geo);
      }
      o.geometry = geo;
    });
  }

  // ==================== 3D EQUIPPED GEAR (HELMET / ARMOR / BACKPACK) ON ANIME WALKERS ====================
  function mountWalkerArmor(glb,id,lv,fit) {
    const kit = GameGLB.getRawClone('armor_' + id);
    if (!kit || !kit.getObjectByName('Armor_' + id)) return null;
    const names = ['Pivot_Upper','Pivot_ArmL','Pivot_ArmR','Elbow_L','Elbow_R'];
    const mounts = names.map(name => [glb.getObjectByName(name),kit.getObjectByName(name)]);
    if (mounts.some(([pivot,src]) => !pivot || !src || !src.children.some(n => n.name === 'Layer_' + lv + '_' + pivot.name))) return null;
    // 穿戴外甲時隱藏重裝原生的肩甲（穹盾並隱藏胸盾），避免雙層疊甲顯突兀。
    if (id === 'bastion' || id === 'vulcan') {
      const hideNames = id === 'bastion'
        ? ['Upper_Aegis', 'Upper_Pauldron_L', 'Upper_Pauldron_R']
        : ['Upper_Pauldron_L', 'Upper_Pauldron_R'];
      for (const name of hideNames) {
        const old = glb.getObjectByName(name);
        if (old) old.visible = false;
      }
    }
    const groups = mounts.map(([pivot,src],index) => {
      const group = new THREE.Group();
      group.name = index ? 'Gear_Armor_' + pivot.name : 'Gear_Armor';
      group.userData.armorLevel = lv;
      group.userData.armorId = id;
      // 粒子原點移至胸前，抵銷子件位移以保留原始關節局部座標。
      if (!index) group.position.set(0,fit?.armor?.y || .31,.07);
      for (const layer of src.children.slice()) {
        const m = /^Layer_([1-5])_/.exec(layer.name);
        if (!m || +m[1] > lv) continue;
        layer.position.sub(group.position);
        layer.traverse(o => {
          if (!o.isMesh) return;
          o.userData.hitbox = 'upper';
          o.userData.isEquippedGear = true;
          if (o.material.name === 'TAC_Trace') o.material.emissiveIntensity = gearGlow(lv);
        });
        group.add(layer);
      }
      if (index) pivot.add(group);
      return group;
    });
    return groups[0];
  }

  // 五階頭盔 GLB（Helmet_<id> / Pivot_Head / Layer_<lv>_Pivot_Head）；缺檔或結構不符回傳 null，沿用程式頭盔。
  function mountWalkerHelmet(id,lv,fit) {
    const kit = window.GameGLB?.getRawClone('helmet_' + id);
    const src = kit?.getObjectByName('Helmet_' + id) && kit.getObjectByName('Pivot_Head');
    if (!src || !src.children.some(n => n.name === 'Layer_' + lv + '_Pivot_Head')) return null;
    const group = new THREE.Group();
    group.name = 'Gear_Helmet';
    // 粒子原點移至頭盔中心，抵銷子件位移以保留關節局部座標。
    group.position.set(fit?.helmet?.x || 0, fit?.helmet?.y || .146, fit?.helmet?.z || 0);
    for (const layer of src.children.slice()) {
      const m = /^Layer_([1-5])_/.exec(layer.name);
      if (!m || +m[1] > lv) continue;
      layer.position.sub(group.position);
      layer.traverse(o => { if (o.isMesh && o.material.name === 'TAC_Trace') o.material.emissiveIntensity = gearGlow(lv); });
      group.add(layer);
    }
    return group;
  }

  // 僅穿 Lv1 裝備時熄滅行者本體飾件自發光（須在掛上裝備與合批之前呼叫；不碰臉部與武器）。
  const WALKER_TRIM_GLOW = /Mat_((Outfit_)?(Glow|Pulse)|Wing|Gem|Hair_Band)/;
  function dimWalkerTrimGlow(glb) {
    glb.traverse(o => {
      const m = o.isMesh && o.material;
      if (m && m.emissive && WALKER_TRIM_GLOW.test(m.name)) m.emissiveIntensity = 0;
    });
  }

  function attachEquippedGearToWalker(rootGroup, glb, headObj, upperObj, loadout, isHeavy = false, walkerId = '', shareGear = false) {
    if (!rootGroup || !glb || !loadout || loadout.hideGear) return;
    const hCfg = (loadout.helmetId && GameData.HELMETS) ? GameData.HELMETS[loadout.helmetId] : null;
    const aCfg = (loadout.armorId && GameData.ARMORS) ? GameData.ARMORS[loadout.armorId] : null;
    const bCfg = (loadout.backpackId && GameData.BACKPACKS) ? GameData.BACKPACKS[loadout.backpackId] : null;
    if (!hCfg && !aCfg && !bCfg) return;
    if (Math.max(hCfg?.lv || 1, aCfg?.lv || 1, bCfg ? backpackLv(bCfg) : 1) === 1) dimWalkerTrimGlow(glb);

    // 外觀以玩家選的行者為準（walkerId 是骨架基準，新四行者會被映射回原四人）
    const lookId = rootGroup.userData.operatorId || walkerId;
    const visual = (lookId && window.EquipmentVisuals?.resolveGear(lookId)) || null;
    const fit = visual ? visual.fit : null;
    const styleId = visual ? visual.variantStyle : '';
    const tintKey = visual ? visual.themeTint : '';
    if (lookId && !visual && !_warnedUnfitWalkers.has(lookId)) {
      _warnedUnfitWalkers.add(lookId);
      console.warn('[GearFit] Missing equipment visual entry for walker:', lookId);
    }

    glb.updateMatrixWorld(true);
    const _v = new THREE.Vector3();
    function measureLocalCoreBox(parentObj, includeRe, excludeRe) {
      if (!parentObj) return null;
      const pInv = parentObj.matrixWorld.clone().invert();
      const box = new THREE.Box3();
      let count = 0;
      parentObj.traverse(ch => {
        if (!ch.isMesh || !ch.geometry) return;
        const n = ch.name || (ch.parent && ch.parent.name) || '';
        if (includeRe && !includeRe.test(n)) return;
        if (excludeRe && excludeRe.test(n)) return;
        if (!ch.geometry.boundingBox) ch.geometry.computeBoundingBox();
        const gb = ch.geometry.boundingBox;
        if (!gb) return;
        const m = ch.matrixWorld.clone().premultiply(pInv);
        const xs = [gb.min.x, gb.max.x], ys = [gb.min.y, gb.max.y], zs = [gb.min.z, gb.max.z];
        for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 2; iy++) for (let iz = 0; iz < 2; iz++) {
          _v.set(xs[ix], ys[iy], zs[iz]).applyMatrix4(m);
          box.expandByPoint(_v);
          count++;
        }
      });
      return count > 0 ? box : null;
    }

    const attached = [];

    // 1) Form-fitting Cyberpunk Helmet attached to Pivot_Head
    if (hCfg) {
      const targetHead = headObj || rootGroup;
      const hLv = hCfg.lv || 1;
      let hGrp = mountWalkerHelmet(lookId, hLv, fit);
      if (hGrp) {
        if (visual?.style.shell) {
          // GLB 五階頭盔共用同一尺寸 L1_0 內殼（外層裝甲向外疊加、內腔不隨等級膨脹），固定以 Lv1 基準半徑 hf.r 收納頂髮，消除高階盔後腦露髮並共用單一快取幾何
          const hf = fit.helmet, probe = new THREE.Object3D();
          const baseR = hf.r;
          probe.position.set(hf.x, hf.y, hf.z);
          probe.rotation.x = hf.rotX != null ? hf.rotX : -0.06;
          probe.scale.set(hf.sx || 1, hf.sy || 1, hf.sz || 1);
          maskHairUnderHelmet(headObj, probe, baseR, fit, lookId + ':' + baseR);
        }
      } else if (fit && fit.helmet) {
        const hf = fit.helmet;
        const baseR = hf.r + (hLv - 1) * (hf.rPerLv || 0.0018);
        hGrp = shareGear ? cloneWalkerGear(buildCyberHelmetGroup, hCfg, baseR, styleId, tintKey) : buildCyberHelmetGroup(hCfg, baseR, styleId);
        hGrp.position.set(hf.x, hf.y, hf.z);
        hGrp.rotation.x = hf.rotX != null ? hf.rotX : -0.06;
        hGrp.scale.set(hf.sx || 1, hf.sy || 1, hf.sz || 1);
        if (visual.style.shell) maskHairUnderHelmet(headObj, hGrp, baseR, fit, lookId + ':' + baseR);
      } else {
        const hBox = measureLocalCoreBox(targetHead, /^Head_AnimeFace$/i) ||
          measureLocalCoreBox(targetHead, /^Head_/i, /Hair|TwinTail|Ponytail|LongHair|NapeHair|Bangs|Ribbon|Ring|Ear|Antenna|Halo|Pin|Mic|Com/i);
        const hCenter = hBox ? hBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, headObj ? 0.12 : 1.72, 0);
        const hSize = hBox ? hBox.getSize(new THREE.Vector3()) : new THREE.Vector3(0.228, 0.240, 0.225);
        const baseR = Math.max(0.115, Math.min(0.138, Math.max(hSize.x, hSize.z) * 0.535 + (hLv - 1) * 0.0018));
        hGrp = buildCyberHelmetGroup(hCfg, baseR);
        hGrp.position.set(hCenter.x, hBox ? (hBox.min.y + hSize.y * 0.615) : (headObj ? 0.148 : 1.72), hCenter.z - 0.008);
        hGrp.rotation.x = -0.06;
        hGrp.scale.set(1.01, 0.94, 1.06);
      }
      hGrp.traverse(o => { if (o.isMesh) { o.userData.hitbox = 'head'; o.userData.isEquippedGear = true; } });
      targetHead.add(hGrp);
      attached.push(hGrp);
    }

    // Strict core torso box fallback (only evaluated when armor or backpack lacks an explicit fit)
    const targetUpper = upperObj || rootGroup;
    let tBox = null, tCenter = null, tSize = null, tFrontZ = 0.11, tBackZ = -0.095;
    if ((aCfg && !(fit && fit.armor)) || (bCfg && !(fit && fit.backpack))) {
      tBox = measureLocalCoreBox(targetUpper, /^Upper_(Torso|MechaChest_Cuirass)$/i) ||
        measureLocalCoreBox(targetUpper, /^Upper_/i, /Arm|Forearm|Hand|Sleeve|Wrist|Cape|Wing|Skirt|Tail|Ribbon|Fin|Feather|Blade|Pauldron|Thruster|Neck|Collar|Choker|Belt|MedCore/i);
      tCenter = tBox ? tBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, upperObj ? 0.24 : 1.24, 0.008);
      tSize = tBox ? tBox.getSize(new THREE.Vector3()) : new THREE.Vector3(0.254, 0.54, 0.205);
      tFrontZ = tBox ? tBox.max.z : (tCenter.z + 0.102);
      tBackZ = tBox ? tBox.min.z : (tCenter.z - 0.102);
    }

    // 2) Form-fitting Cyberpunk Armor Cuirass attached to Pivot_Upper
    if (aCfg) {
      const aLv = aCfg.lv || 1;
      let aGrp = mountWalkerArmor(glb, lookId, aLv, fit);
      if (!aGrp && fit && fit.armor) {
        const af = fit.armor;
        const tW = af.w + (aLv - 1) * (af.wPerLv || 0.004);
        const tH = af.h + (aLv - 1) * (af.hPerLv || 0.003);
        const tDepth = af.d;
        aGrp = shareGear ? cloneWalkerGear(buildCyberArmorGroup, aCfg, tW, tH, tDepth, styleId, tintKey) : buildCyberArmorGroup(aCfg, tW, tH, tDepth);
        aGrp.position.set(af.x, af.y, af.z);
      } else if (!aGrp) {
        const tW = Math.max(0.24, Math.min(0.40, tSize.x * 1.02 + (aLv - 1) * 0.004));
        const tH = Math.max(0.24, Math.min(0.32, tSize.y * 0.56 + (aLv - 1) * 0.003));
        const tDepth = Math.max(0.19, tFrontZ - tBackZ);
        aGrp = buildCyberArmorGroup(aCfg, tW, tH, tDepth);
        aGrp.position.set(tCenter.x, tBox ? (tBox.min.y + tSize.y * 0.63) : 0.28, (tFrontZ + tBackZ) * 0.5);
      }
      aGrp.traverse(o => { if (o.isMesh) { o.userData.hitbox = 'upper'; o.userData.isEquippedGear = true; } });
      targetUpper.add(aGrp);
      attached.push(aGrp);
    }

    // 3) Form-fitting Cyberpunk Hex-Chevron Backpack attached to Pivot_Upper
    if (bCfg) {
      const cells = (bCfg.cols || 4) * (bCfg.rows || 4);
      const capScale = cells >= 30 ? 1.08 : (cells >= 20 ? 0.96 : (cells >= 12 ? 0.86 : 0.76));
      let bGrp;
      if (fit && fit.backpack) {
        const bf = fit.backpack;
        const scale = capScale * (bf.scaleMult || 1.0);
        bGrp = shareGear ? cloneWalkerGear(buildCyberBackpackGroup, bCfg, scale, styleId, tintKey) : buildCyberBackpackGroup(bCfg, scale);
        bGrp.position.set(bf.x, bf.y, aCfg ? bf.zArmor : bf.zNoArmor);
        bGrp.rotation.x = bf.rotX != null ? bf.rotX : 0.04;
      } else {
        bGrp = buildCyberBackpackGroup(bCfg, capScale * (isHeavy ? 1.02 : 0.86));
        const bagZ = aCfg ? (tBackZ - 0.010) : (tBackZ + 0.004);
        bGrp.position.set(tCenter.x, tBox ? (tBox.min.y + tSize.y * 0.58) : 0.26, bagZ);
        bGrp.rotation.x = 0.04;
      }
      bGrp.traverse(o => { if (o.isMesh) { o.userData.hitbox = 'upper'; o.userData.isEquippedGear = true; } });
      targetUpper.add(bGrp);
      attached.push(bGrp);
    }

    if (visual) attached.forEach(grp => tintGearGlow(grp, visual.themeTint));
    if (visual && window.GameCombatFX?.buildGearUpgradeFx) attached.forEach(grp => {
      const piece = grp.name === 'Gear_Helmet' ? 'helmet' : grp.name === 'Gear_Armor' ? 'armor' : 'backpack';
      const lv = piece === 'helmet' ? hCfg.lv : piece === 'armor' ? aCfg.lv : backpackLv(bCfg);
      GameCombatFX.buildGearUpgradeFx(THREE, grp, { walkerId: lookId, lv, piece, lowEnd: !!window.SZ_DEVICE?.isLowEnd });
    });
    rootGroup.userData.equippedGearMeshes = attached;
  }

  // ==================== SECONDARY SPRING PHYSICS (HAIR, TWIN-TAILS, CAPE, WINGS, SKIRT, ACCESSORIES) ====================
  function setupSecondarySpringParts(rootGroup, glb) {
    if (!rootGroup || !glb || typeof THREE === 'undefined') return;
    glb.updateMatrixWorld(true);
    const springParts = [];
    const _v = new THREE.Vector3();

    function computeLocalBox(parentObj, nodes) {
      const parentInv = parentObj.matrixWorld.clone().invert();
      const box = new THREE.Box3();
      let hasAny = false;
      nodes.forEach(n => {
        if (!n) return;
        n.traverse(ch => {
          if (!ch.isMesh || !ch.geometry) return;
          if (!ch.geometry.boundingBox) ch.geometry.computeBoundingBox();
          const gb = ch.geometry.boundingBox;
          if (!gb) return;
          const m = ch.matrixWorld.clone().premultiply(parentInv);
          const xs = [gb.min.x, gb.max.x], ys = [gb.min.y, gb.max.y], zs = [gb.min.z, gb.max.z];
          for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 2; iy++) for (let iz = 0; iz < 2; iz++) {
            _v.set(xs[ix], ys[iy], zs[iz]).applyMatrix4(m);
            box.expandByPoint(_v);
            hasAny = true;
          }
        });
      });
      return hasAny ? box : null;
    }

    function wrapSpringPivot(parentObj, nodes, opts) {
      const list = (nodes || []).filter(n => n && n.parent === parentObj);
      if (!list.length) return;
      const box = computeLocalBox(parentObj, list);
      if (!box) return;
      const center = new THREE.Vector3();
      box.getCenter(center);
      let anchor;
      if (opts.anchorNode && opts.anchorNode.parent === parentObj) {
        anchor = opts.anchorNode.position.clone();
      } else {
        const ay = opts.anchorY === 'mid' ? center.y : (box.max.y - 0.012);
        const az = opts.anchorZ === 'back' ? box.min.z : (opts.anchorZ === 'front' ? box.max.z : center.z);
        anchor = new THREE.Vector3(center.x, ay, az);
      }
      const piv = new THREE.Group();
      piv.name = 'Spring_' + (opts.tag || 'Part');
      piv.position.copy(anchor);
      list.forEach(m => {
        m.position.sub(anchor);
        piv.add(m);
      });
      parentObj.add(piv);
      springParts.push({
        obj: piv,
        kind: opts.kind || 'backHair',
        side: opts.side || 0,
        weight: opts.weight != null ? opts.weight : 1.0,
        phase: opts.phase || (springParts.length * 0.9),
        stiff: opts.stiff || 56,
        damp: opts.damp || 8.8,
        maxX: opts.maxX || 0.45,
        maxZ: opts.maxZ || 0.42,
        contactBox: /^(cape|skirt|backHair|twinTail)$/.test(opts.kind) ? box.translate(anchor.clone().negate()) : null,
        restY: anchor.y,
        rx: 0, ry: 0, rz: 0,
        vx: 0, vy: 0, vz: 0
      });
    }

    const headObj = glb.getObjectByName('Pivot_Head');
    if (headObj) {
      const hc = headObj.children;
      // Twin-tails (Aegis)
      const ttR = hc.filter(n => /^Head_TwinTail_1_/i.test(n.name));
      const ttL = hc.filter(n => /^Head_TwinTail_-1_/i.test(n.name));
      if (ttR.length) wrapSpringPivot(headObj, ttR, { tag: 'TwinTail_R', kind: 'twinTail', side: 1, weight: 1.18, stiff: 52, damp: 8.0, maxX: 0.52, maxZ: 0.48, anchorNode: headObj.getObjectByName('Head_HairRing_1') });
      if (ttL.length) wrapSpringPivot(headObj, ttL, { tag: 'TwinTail_L', kind: 'twinTail', side: -1, weight: 1.18, stiff: 52, damp: 8.0, maxX: 0.52, maxZ: 0.48, anchorNode: headObj.getObjectByName('Head_HairRing_-1') });
      const twinTail = hc.filter(n => /^Head_TwinTail$/i.test(n.name));
      if (twinTail.length) wrapSpringPivot(headObj, twinTail, { tag: 'TwinTail', kind: 'twinTail', weight: 0.92, stiff: 54, damp: 8.6, maxX: 0.42, maxZ: 0.32 });

      // Ponytail (Vanguard)
      const pt = hc.filter(n => /^Head_Ponytail_/i.test(n.name));
      if (pt.length) wrapSpringPivot(headObj, pt, { tag: 'Ponytail', kind: 'backHair', weight: 1.18, stiff: 50, damp: 7.8, maxX: 0.56, maxZ: 0.50, anchorNode: headObj.getObjectByName('Head_PonytailRing') });

      // LongHair (Phantom) / NapeHair (Bastion) split into lateral strands for layered motion
      const backHairs = hc.filter(n => /^Head_(LongHair|NapeHair)_/i.test(n.name));
      if (backHairs.length) {
        const leftS = [], midS = [], rightS = [];
        backHairs.forEach(n => {
          const b = computeLocalBox(headObj, [n]);
          if (!b) return;
          const cx = (b.min.x + b.max.x) * 0.5;
          if (cx < -0.025) leftS.push(n);
          else if (cx > 0.025) rightS.push(n);
          else midS.push(n);
        });
        if (leftS.length) wrapSpringPivot(headObj, leftS, { tag: 'BackHair_L', kind: 'backHair', side: -0.5, weight: 1.05, stiff: 54, damp: 8.4, maxX: 0.48, maxZ: 0.45 });
        if (midS.length) wrapSpringPivot(headObj, midS, { tag: 'BackHair_C', kind: 'backHair', side: 0, weight: 1.0, stiff: 52, damp: 8.2, maxX: 0.48, maxZ: 0.45 });
        if (rightS.length) wrapSpringPivot(headObj, rightS, { tag: 'BackHair_R', kind: 'backHair', side: 0.5, weight: 1.05, stiff: 54, damp: 8.4, maxX: 0.48, maxZ: 0.45 });
      }

      // Bangs (subtle outward/sideways flutter, never clips into face)
      const bangs = hc.filter(n => /^Head_Bang_/i.test(n.name));
      if (bangs.length) wrapSpringPivot(headObj, bangs, { tag: 'Bangs', kind: 'bangs', weight: 0.34, stiff: 82, damp: 11.5, maxX: 0.14, maxZ: 0.18 });

      // Cyber ears / HoloPin
      const earR = hc.filter(n => /^Head_CyberEar(Outer|Inner)_1$/i.test(n.name));
      const earL = hc.filter(n => /^Head_CyberEar(Outer|Inner)_-1$/i.test(n.name));
      if (earR.length) wrapSpringPivot(headObj, earR, { tag: 'CyberEar_R', kind: 'ear', side: 1, weight: 0.65, stiff: 72, damp: 10.0, maxX: 0.22, maxZ: 0.24, anchorY: 'mid' });
      if (earL.length) wrapSpringPivot(headObj, earL, { tag: 'CyberEar_L', kind: 'ear', side: -1, weight: 0.65, stiff: 72, damp: 10.0, maxX: 0.22, maxZ: 0.24, anchorY: 'mid' });
      const holoPin = hc.filter(n => /^Head_HoloPin$/i.test(n.name));
      if (holoPin.length) wrapSpringPivot(headObj, holoPin, { tag: 'HoloPin', kind: 'ear', side: 1, weight: 0.55, stiff: 74, damp: 10.2, maxX: 0.20, maxZ: 0.22, anchorY: 'mid' });
    }

    const upperObj = glb.getObjectByName('Pivot_Upper');
    if (upperObj) {
      const uc = upperObj.children;
      const capeL = uc.filter(n => /^Upper_CapeFlow_L$/i.test(n.name));
      const capeR = uc.filter(n => /^Upper_Cape(?:Flow|Glow)_R$/i.test(n.name));
      if (capeL.length) wrapSpringPivot(upperObj, capeL, { tag: 'Cape_L', kind: 'cape', side: -1, weight: 1.12, stiff: 48, damp: 7.6, maxX: 0.55, maxZ: 0.45 });
      if (capeR.length) wrapSpringPivot(upperObj, capeR, { tag: 'Cape_R', kind: 'cape', side: 1, weight: 1.12, stiff: 48, damp: 7.6, maxX: 0.55, maxZ: 0.45 });

      const bladeR = uc.filter(n => /^Upper_HoloBlade_1$/i.test(n.name));
      const bladeL = uc.filter(n => /^Upper_HoloBlade_-1$/i.test(n.name));
      if (bladeR.length) wrapSpringPivot(upperObj, bladeR, { tag: 'HoloBlade_R', kind: 'wing', side: 1, weight: 0.82, stiff: 64, damp: 9.2, maxX: 0.34, maxZ: 0.36, anchorY: 'mid' });
      if (bladeL.length) wrapSpringPivot(upperObj, bladeL, { tag: 'HoloBlade_L', kind: 'wing', side: -1, weight: 0.82, stiff: 64, damp: 9.2, maxX: 0.34, maxZ: 0.36, anchorY: 'mid' });

      const wingR = uc.filter(n => /^Upper_WingHub_1$/i.test(n.name));
      const wingL = uc.filter(n => /^Upper_WingHub_-1$/i.test(n.name));
      if (wingR.length) wrapSpringPivot(upperObj, wingR, { tag: 'WingHub_R', kind: 'wing', side: 1, weight: 0.85, stiff: 60, damp: 9.0, maxX: 0.36, maxZ: 0.36, anchorNode: wingR[0] });
      if (wingL.length) wrapSpringPivot(upperObj, wingL, { tag: 'WingHub_L', kind: 'wing', side: -1, weight: 0.85, stiff: 60, damp: 9.0, maxX: 0.36, maxZ: 0.36, anchorNode: wingL[0] });
    }

    // Skirts on GLB root
    const glbRoot = glb.children && glb.children.length === 1 && !/^Lower_|^Pivot_/i.test(glb.children[0].name || '') ? glb.children[0] : glb;
    const rc = glbRoot.children || [];
    const skirts = rc.filter(n => /^Lower_.*Skirt/i.test(n.name || ''));
    if (skirts.length) {
      wrapSpringPivot(glbRoot, skirts, { tag: 'Skirt', kind: 'skirt', weight: 0.62, stiff: 68, damp: 10.2, maxX: 0.24, maxZ: 0.22 });
    }

    rootGroup.userData.springParts = springParts;
  }

  // 程式化替身沿用位移步相。GLB 的腿部姿勢由主動畫決定。
  function matchGroundStride(mesh, st, time, speed, velY) {
    const p = mesh.position;
    const dx = p.x - st.x, dy = p.y - st.y, dz = p.z - st.z, elapsed = time - st.stepTime;
    st.x = p.x; st.y = p.y; st.z = p.z; st.stepTime = time;
    const sliding = speed === .95;
    if (!(elapsed > 0 && elapsed < .25) || speed < .08 || sliding || Math.abs(velY) > .05 || Math.abs(dy) > .02) {
      st.swing = null;
      st.speed = 0;
      return;
    }
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > elapsed * 14 + .08) { st.swing = null; st.speed = 0; return; }
    if (!st.legs) st.legs = [mesh.getObjectByName('legL'), mesh.getObjectByName('legR')];
    const [left, right] = st.legs;
    if (!left || !right) return;
    const current = .5 * (left.rotation.x - right.rotation.x);
    const center = .5 * (left.rotation.x + right.rotation.x);
    const k = 1 - Math.exp(-18 * elapsed);
    st.speed += (Math.min(9, dist / elapsed) - st.speed) * k;
    const stride = .82 + Math.min(1, st.speed / 7.5) * 1.44;
    const forward = dx * Math.sin(mesh.rotation.y) + dz * Math.cos(mesh.rotation.y);
    // 橫移時忽略朝向的浮點誤差，倒退才反轉步相。
    const direction = forward < -.2 * dist ? -1 : 1;
    st.phase = (st.phase + direction * dist * 2 * Math.PI / stride) % (2 * Math.PI);
    const amplitude = Math.min(1, st.speed / 1.4) * stride * .24;
    const target = amplitude * Math.sin(st.phase);
    st.swing = st.swing == null ? current : st.swing + (target - st.swing) * k;
    left.rotation.x = center + st.swing;
    right.rotation.x = center - st.swing;
  }

  function fitWalkerSoles(rig, floor, airborne, dt) {
    const { glb, feet, rest, inverse, up } = rig;
    let soleY = Infinity;
    for (const { joint, sole } of feet) {
      joint.updateWorldMatrix(true, false);
      const m = joint.matrixWorld.elements;
      for (let i = 0; i < sole.length; i += 3) {
        soleY = Math.min(soleY, m[1] * sole[i] + m[5] * sole[i + 1] + m[9] * sole[i + 2] + m[13]);
      }
    }
    // 只讓最低的支撐靴接地，保留另一腳的抬腿高度。跳躍保留世界位移。
    const parentMatrix = glb.parent.matrixWorld.elements;
    const applied = parentMatrix[1] * (glb.position.x - rest.x) +
      parentMatrix[5] * (glb.position.y - rest.y) + parentMatrix[9] * (glb.position.z - rest.z);
    const target = floor + 0.003 - soleY + applied;
    const next = rig.offset * Math.exp(-20 * dt);
    rig.offset = airborne ? Math.max(next, target) :
      THREE.MathUtils.clamp(next, target, target + 0.008);
    inverse.setFromMatrix4(glb.parent.matrixWorld).invert();
    up.set(0, 1, 0).applyMatrix3(inverse);
    glb.position.copy(rest).addScaledVector(up, rig.offset);
  }

  function springLowestY(obj, box) {
    obj.updateWorldMatrix(true, false);
    const m = obj.matrixWorld.elements;
    return m[13] + m[1] * (m[1] > 0 ? box.min.x : box.max.x) +
      m[5] * (m[5] > 0 ? box.min.y : box.max.y) + m[9] * (m[9] > 0 ? box.min.z : box.max.z);
  }

  function limitSpringToGround(sp, floor) {
    const { obj, contactBox: box } = sp;
    obj.position.y = sp.restY;
    const clearance = floor + 0.012;
    if (springLowestY(obj, box) >= clearance) return;

    // 優先限制擺角，讓布料與髮束維持原本的附著點。
    obj.rotation.set(0, 0, 0);
    const restMin = springLowestY(obj, box);
    if (restMin >= clearance) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) * 0.5;
        obj.rotation.set(sp.rx * mid, sp.ry * mid, sp.rz * mid);
        if (springLowestY(obj, box) >= clearance) lo = mid;
        else hi = mid;
      }
      sp.rx *= lo;
      sp.ry *= lo;
      sp.rz *= lo;
    } else {
      const up = obj.parent.matrixWorld.elements[5];
      if (up > 0.5) obj.position.y += (clearance - restMin) / up;
      sp.rx = sp.ry = sp.rz = 0;
    }
    obj.rotation.set(sp.rx, sp.ry, sp.rz);
    sp.vx *= 0.5;
    sp.vy *= 0.5;
    sp.vz *= 0.5;
  }

  let _idleInstanceSeq = 1;
  const _IDLE_FIDGET_TYPES = ['scan_around', 'check_weapon', 'shoulder_roll', 'adjust_gear', 'deep_breath_alert'];

  function _idleSmooth(u) {
    const t = Math.max(0, Math.min(1, u));
    return t * t * (3 - 2 * t);
  }

  function _idlePersonality(mesh) {
    const id = String(mesh?.userData?.operatorId || mesh?.userData?.walkerId || 'vanguard');
    if (id === 'bastion' || id === 'vulcan') return { amp: 0.90, rate: 0.88, minGap: 2.8, maxGap: 5.4, weights: [0.22, 0.20, 0.24, 0.18, 0.16] };
    if (id === 'phantom' || id === 'umbra')  return { amp: 0.96, rate: 0.96, minGap: 2.4, maxGap: 4.8, weights: [0.30, 0.24, 0.16, 0.16, 0.14] };
    if (id === 'aegis'   || id === 'solis')  return { amp: 1.04, rate: 0.94, minGap: 2.3, maxGap: 4.5, weights: [0.22, 0.18, 0.22, 0.22, 0.16] };
    return { amp: 1.08, rate: 1.05, minGap: 2.1, maxGap: 4.2, weights: [0.28, 0.26, 0.18, 0.16, 0.12] };
  }

  function computeCharacterIdleOffsets(mesh, opts = {}) {
    const zero = {
      upperRx: 0, upperRy: 0, upperRz: 0,
      headRx: 0, headRy: 0, headRz: 0,
      armPitch: 0, armLAdd: 0, armRAdd: 0, elbowLAdd: 0, elbowRAdd: 0,
      gunRoll: 0, hipX: 0, hipY: 0, kneeDiff: 0, activeFidget: null
    };
    if (!mesh || !mesh.userData) return zero;
    const weight = opts.weight == null ? 1 : Math.max(0, Math.min(1, opts.weight));
    const nowT = opts.time != null ? opts.time : (typeof performance !== 'undefined' ? performance.now() * 0.001 : 0);
    const isLobby = !!opts.isLobby;
    const pers = _idlePersonality(mesh);

    let st = mesh.userData._idleState;
    if (!st) {
      const seed = opts.seed != null ? (Number(opts.seed) + 1) : (_idleInstanceSeq++);
      // 每個行者實例錯開相位與節奏，避免大廳隊友／敵我全員同步僵硬
      const h1 = Math.abs(Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(seed * 39.3468 + 11.135) * 24634.6345) % 1;
      const h3 = Math.abs(Math.sin(seed * 93.9891 + 67.345) * 19283.7465) % 1;
      st = mesh.userData._idleState = {
        seed,
        phase: h1 * Math.PI * 2,
        breathRate: (1.68 + h2 * 0.44) * pers.rate,
        swayRate: (0.58 + h3 * 0.28) * pers.rate,
        rngState: Math.floor((h1 + h2 + h3) * 1e6) + seed * 997,
        nextFidgetAt: nowT + (isLobby ? (0.7 + h2 * 1.5) : (1.6 + h2 * 3.0)),
        fidget: null,
        lastType: ''
      };
    }

    const nextRand = () => {
      st.rngState = (st.rngState * 1664525 + 1013904223) >>> 0;
      return (st.rngState & 0xfffffff) / 0x10000000;
    };

    if (weight <= 0.001 && !opts.forceFidget) {
      // 進入移動／戰鬥後暫停排程，避免站停當下突然卡在半段小動作
      if (st.fidget && nowT > st.fidget.startT + st.fidget.dur) st.fidget = null;
      if (!st.fidget && st.nextFidgetAt < nowT + 1.2) st.nextFidgetAt = nowT + 1.4 + nextRand() * 2.2;
      return zero;
    }

    // 1. 持續有機呼吸與重心微移（自然不對稱節律）
    const tB = nowT * st.breathRate + st.phase;
    const breath = Math.sin(tB) * 0.72 + Math.sin(tB * 2.0 - 0.65) * 0.28;
    const tS = nowT * st.swayRate + st.phase * 1.618;
    const sway = Math.sin(tS) * 0.76 + Math.cos(tS * 0.53 + 0.9) * 0.24;
    const baseAmp = pers.amp * (isLobby ? 1 : 0.62);
    const amp = pers.amp * (isLobby ? 1.12 : 0.72);

    let upperRx = breath * 0.048 * baseAmp;
    let upperRy = sway * 0.065 * baseAmp;
    let upperRz = sway * 0.040 * baseAmp;
    let headRx  = -breath * 0.030 * baseAmp + Math.sin(tS * 1.35 + 0.4) * 0.032 * baseAmp;
    let headRy  = -sway * 0.045 * baseAmp + Math.sin(tS * 0.85 - 0.7) * 0.060 * baseAmp;
    let headRz  = -sway * 0.025 * baseAmp;
    let armPitch = -breath * 0.018 * amp;
    let armLAdd = breath * 0.024 * amp;
    let armRAdd = -breath * 0.020 * amp;
    let elbowLAdd = -breath * 0.016 * amp;
    let elbowRAdd = breath * 0.014 * amp;
    let gunRoll = sway * 0.016 * amp;
    let hipX = sway * (isLobby ? 0.012 : 0.008) * amp;
    let hipY = (breath * 0.0035 - Math.abs(sway) * 0.0025) * amp;
    let kneeDiff = sway * 0.032 * amp;

    // 2. 自發性小動作狀態機（支援驗證模式 opts.forceFidget）
    let activeFidget = null;
    let fType = null, u = 0, dir = 1;
    if (opts.forceFidget && opts.forceFidget.type) {
      fType = opts.forceFidget.type;
      u = Math.max(0, Math.min(1, opts.forceFidget.u ?? 0.5));
      dir = opts.forceFidget.dir || 1;
      activeFidget = fType;
    } else {
      if (st.fidget && nowT >= st.fidget.startT + st.fidget.dur) {
        st.fidget = null;
        st.nextFidgetAt = nowT + pers.minGap + nextRand() * (pers.maxGap - pers.minGap);
      }
      if (!st.fidget && nowT >= st.nextFidgetAt) {
        // 加權抽樣下一個不重複的小動作
        let chosen = _IDLE_FIDGET_TYPES[0];
        for (let attempt = 0; attempt < 4; attempt++) {
          let r = nextRand(), acc = 0;
          for (let i = 0; i < _IDLE_FIDGET_TYPES.length; i++) {
            acc += pers.weights[i];
            if (r <= acc) { chosen = _IDLE_FIDGET_TYPES[i]; break; }
          }
          if (chosen !== st.lastType) break;
        }
        const durMap = { scan_around: 3.6, check_weapon: 3.3, shoulder_roll: 2.9, adjust_gear: 3.1, deep_breath_alert: 3.5 };
        const dur = (durMap[chosen] || 3.2) * (0.88 + nextRand() * 0.26) / pers.rate;
        st.fidget = { type: chosen, startT: nowT, dur, dir: nextRand() < 0.5 ? -1 : 1 };
        st.lastType = chosen;
      }
      if (st.fidget) {
        fType = st.fidget.type;
        u = Math.max(0, Math.min(1, (nowT - st.fidget.startT) / st.fidget.dur));
        dir = st.fidget.dir;
        activeFidget = fType;
      }
    }

    if (fType) {
      const env = Math.sin(u * Math.PI);
      const env2 = env * env; // 平滑進出零突變
      if (fType === 'scan_around') {
        // 左右警覺張望：先看一側微停，再掃向另一側回正
        const leftPhase = _idleSmooth(u / 0.28) * (1 - _idleSmooth((u - 0.44) / 0.22));
        const rightPhase = _idleSmooth((u - 0.46) / 0.24) * (1 - _idleSmooth((u - 0.78) / 0.22));
        const look = (leftPhase * 1.0 - rightPhase * 0.72) * dir;
        headRy  += look * 0.36 * amp;
        headRx  += (-0.04 * env2 + Math.sin(u * Math.PI * 3) * 0.025 * env) * amp;
        headRz  += -look * 0.08 * amp;
        upperRy += look * 0.11 * amp;
        upperRz += -look * 0.025 * amp;
        armPitch += -0.025 * env2 * amp;
      } else if (fType === 'check_weapon') {
        // 低頭檢視胸前武器：雙臂與槍架同軸微抬傾斜端詳（掌心錨點鎖定 0 脫手）
        const hold = _idleSmooth(u / 0.24) * (1 - _idleSmooth((u - 0.72) / 0.28));
        const inspectWave = Math.sin(Math.max(0, Math.min(1, (u - 0.20) / 0.56)) * Math.PI * 2);
        headRx  += 0.17 * hold * amp;
        headRy  += -0.10 * hold * amp + inspectWave * 0.05 * hold * amp;
        headRz  += 0.06 * hold * amp;
        upperRx += 0.045 * hold * amp;
        upperRy += -0.04 * hold * amp;
        armPitch += -0.15 * hold * amp;
        armRAdd  += -0.22 * hold * amp;
        elbowRAdd += -0.16 * hold * amp;
        armLAdd  += -0.08 * hold * amp;
        gunRoll  += (0.14 + inspectWave * 0.09) * hold * amp;
      } else if (fType === 'shoulder_roll') {
        // 舒展肩頸：歪頭放鬆＋肩背畫圓起伏
        const rollWave = Math.sin(u * Math.PI * 2);
        headRz  += dir * 0.15 * env2 * amp;
        headRx  += 0.055 * env2 * amp;
        headRy  += -dir * 0.09 * env2 * amp;
        upperRz += -dir * 0.048 * env2 * amp;
        upperRx += (-0.042 * env2 + rollWave * 0.018 * env) * amp;
        armPitch += (0.055 * rollWave * env - 0.03 * env2) * amp;
        armLAdd  += dir * 0.09 * env2 * amp;
        armRAdd  += -dir * 0.07 * env2 * amp;
        hipX    += -dir * 0.010 * env2 * amp;
      } else if (fType === 'adjust_gear') {
        // 整理裝備與重心換腳：挺胸微提雙臂、頷首確認裝備狀態
        const pulse = Math.sin(u * Math.PI * 2);
        hipX    += dir * 0.020 * env2 * amp;
        hipY    += -0.007 * env2 * amp;
        kneeDiff += dir * 0.065 * env2 * amp;
        upperRz += -dir * 0.052 * env2 * amp;
        upperRy += dir * 0.095 * env2 * amp;
        upperRx += -0.048 * env2 * amp;
        headRx  += (0.08 * env2 + 0.045 * pulse * env) * amp;
        headRy  += -dir * 0.07 * env2 * amp;
        armPitch += (-0.085 * env2 + 0.035 * pulse * env) * amp;
        armLAdd  += -0.14 * env2 * amp;
        elbowLAdd += -0.14 * env2 * amp;
        gunRoll  += -dir * 0.06 * env2 * amp;
      } else if (fType === 'deep_breath_alert') {
        // 深呼吸蓄勢：緩吸挺胸微抬下巴環視，再自然吐氣沉肩
        const inhale = _idleSmooth(u / 0.42) * (1 - _idleSmooth((u - 0.56) / 0.44));
        upperRx += -0.062 * inhale * amp;
        headRx  += -0.068 * inhale * amp;
        headRy  += dir * 0.14 * Math.sin(u * Math.PI) * amp;
        armPitch += -0.065 * inhale * amp;
        armLAdd  += -0.05 * inhale * amp;
        armRAdd  += -0.05 * inhale * amp;
        hipY    += 0.005 * inhale * amp;
      }
    }

    const w = weight;
    return {
      upperRx: upperRx * w, upperRy: upperRy * w, upperRz: upperRz * w,
      headRx: headRx * w,   headRy: headRy * w,   headRz: headRz * w,
      armPitch: armPitch * w, armLAdd: armLAdd * w, armRAdd: armRAdd * w,
      elbowLAdd: elbowLAdd * w, elbowRAdd: elbowRAdd * w,
      gunRoll: gunRoll * w,
      hipX: hipX * w, hipY: hipY * w, kneeDiff: kneeDiff * w,
      activeFidget
    };
  }

  const idleGripRight = new THREE.Vector3();
  const idleGripLeft = new THREE.Vector3();
  const idleGripUp = new THREE.Vector3(0, 1, 0);
  const idleGripAxis = new THREE.Vector3(0, 0, 1);
  const idleGripMatrix = new THREE.Matrix4();
  const idleGripRotation = new THREE.Quaternion();
  const idleGripRoll = new THREE.Quaternion();

  function alignIdleWeaponToHands(ap, weight, roll) {
    const rig = ap.gunRig;
    const upper = ap.upper.obj;
    const right = ap.elbowR.obj;
    const left = ap.elbowL.obj;
    right.updateWorldMatrix(true, false);
    left.updateWorldMatrix(false, false);
    upper.worldToLocal(right.localToWorld(idleGripRight.copy(rig.palm)));
    upper.worldToLocal(left.localToWorld(idleGripLeft.copy(rig.leftPalm)));
    rig.obj.position.copy(idleGripRight);
    idleGripMatrix.lookAt(idleGripRight, idleGripLeft, idleGripUp);
    idleGripRotation.setFromRotationMatrix(idleGripMatrix).multiply(idleGripRoll.setFromAxisAngle(idleGripAxis, roll));
    rig.obj.quaternion.slerp(idleGripRotation, weight);
  }

  function updateCharacterIdleMotion(mesh, opts = {}) {
    if (!mesh || !mesh.userData) return null;
    const ap = mesh.userData.animParts;
    if (!ap) return null;
    const d = computeCharacterIdleOffsets(mesh, { ...opts, isLobby: opts.isLobby !== false });
    mesh.userData._idleLast = d;

    const rootChild = mesh.children && mesh.children[0];
    if (mesh.userData.isBlenderAnime && rootChild) {
      if (rootChild.userData._idleBaseX == null) {
        rootChild.userData._idleBaseX = rootChild.position.x;
        rootChild.userData._idleBaseY = rootChild.position.y;
      }
      rootChild.position.x = rootChild.userData._idleBaseX + d.hipX;
      rootChild.position.y = rootChild.userData._idleBaseY + d.hipY;
    }

    if (ap.upper && ap.upper.obj) {
      ap.upper.obj.rotation.set(ap.upper.rx + d.upperRx, ap.upper.ry + d.upperRy, ap.upper.rz + d.upperRz);
    }
    if (ap.head && ap.head.obj) {
      ap.head.obj.rotation.set(ap.head.rx + d.headRx, ap.head.ry + d.headRy, ap.head.rz + d.headRz);
    }
    if (ap.legL && ap.legL.obj) {
      ap.legL.obj.rotation.set(ap.legL.rx + d.kneeDiff * 0.45, ap.legL.ry, ap.legL.rz - d.hipX * 0.55);
    }
    if (ap.legR && ap.legR.obj) {
      ap.legR.obj.rotation.set(ap.legR.rx - d.kneeDiff * 0.45, ap.legR.ry, ap.legR.rz - d.hipX * 0.55);
    }

    const twoHanded = !!mesh.userData.twoHandedGun && !!(ap.gunRig && ap.gunRig.obj);
    if (twoHanded) {
      if (ap.armL && ap.armL.obj) ap.armL.obj.rotation.set(ap.armL.rx + d.armPitch, ap.armL.ry, ap.armL.rz);
      if (ap.armR && ap.armR.obj) ap.armR.obj.rotation.set(ap.armR.rx + d.armPitch, ap.armR.ry, ap.armR.rz);
      if (ap.elbowL && ap.elbowL.obj) ap.elbowL.obj.rotation.x = ap.elbowL.rx;
      if (ap.elbowR && ap.elbowR.obj) ap.elbowR.obj.rotation.x = ap.elbowR.rx;
      const rig = ap.gunRig;
      alignIdleWeaponToHands(ap, 1, d.gunRoll);
    } else {
      if (ap.armL && ap.armL.obj) ap.armL.obj.rotation.set(ap.armL.rx + d.armLAdd, ap.armL.ry, ap.armL.rz);
      if (ap.armR && ap.armR.obj) ap.armR.obj.rotation.set(ap.armR.rx + d.armRAdd, ap.armR.ry, ap.armR.rz);
      if (ap.elbowL && ap.elbowL.obj) ap.elbowL.obj.rotation.x = ap.elbowL.rx + d.elbowLAdd;
      if (ap.elbowR && ap.elbowR.obj) ap.elbowR.obj.rotation.x = ap.elbowR.rx + d.elbowRAdd;
    }
    return d;
  }

  function updateCharacterSecondaryMotion(mesh, opts = {}) {
    if (!mesh || !mesh.userData) return;
    const nowT = opts.time != null ? opts.time : (typeof performance !== 'undefined' ? performance.now() * 0.001 : 0);
    const st = mesh.userData._secState || (mesh.userData._secState = {
      lastT: nowT,
      x: mesh.position.x, y: mesh.position.y, z: mesh.position.z, stepTime: nowT,
      phase: 0, speed: 0, swing: null,
      lastYaw: mesh.rotation.y || 0,
      smoothYawVel: 0,
      motionX: mesh.position.x, motionY: mesh.position.y, motionZ: mesh.position.z,
      travelForward: 0, travelSide: 0, travelVertical: 0,
      upperLag: 0
    });
    let dt = opts.dt != null ? opts.dt : (nowT - st.lastT);
    st.lastT = nowT;
    if (!(dt > 0.0005)) dt = 0.016;
    if (dt > 0.04) dt = 0.04;

    let rawYawVel = opts.yawVel;
    if (rawYawVel == null) {
      let dYaw = (mesh.rotation.y || 0) - st.lastYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      rawYawVel = dYaw / dt;
    }
    st.lastYaw = mesh.rotation.y || 0;
    const lerpF = Math.min(1, dt * 14);
    st.smoothYawVel += (rawYawVel - st.smoothYawVel) * lerpF;
    const yv = Math.max(-16, Math.min(16, st.smoothYawVel));
    const absYv = Math.abs(yv);

    const spd = Math.max(0, Math.min(1.2, opts.moveSpeed || 0));
    const velY = Math.max(-18, Math.min(18, opts.velY || 0));
    const isLobby = !!opts.isLobby;
    let forward = spd, side = 0, surge = 0, floor = -Infinity;
    if (!isLobby) {
      const dx = mesh.position.x - st.motionX, dy = mesh.position.y - st.motionY;
      const dz = mesh.position.z - st.motionZ;
      st.motionX = mesh.position.x;
      st.motionY = mesh.position.y;
      st.motionZ = mesh.position.z;
      const validTravel = Math.hypot(dx, dz) <= 18 * dt + 0.08;
      const sin = Math.sin(mesh.rotation.y), cos = Math.cos(mesh.rotation.y);
      const blend = 1 - Math.exp(-12 * dt);
      const lastForward = st.travelForward;
      st.travelForward += ((validTravel ? (dx * sin + dz * cos) / dt : 0) - st.travelForward) * blend;
      st.travelSide += ((validTravel ? (dx * cos - dz * sin) / dt : 0) - st.travelSide) * blend;
      st.travelVertical += (velY - st.travelVertical) * blend;
      forward = THREE.MathUtils.clamp(st.travelForward / 7.5, -1.2, 1.2);
      side = THREE.MathUtils.clamp(st.travelSide / 7.5, -1.2, 1.2);
      surge = THREE.MathUtils.clamp((st.travelForward - lastForward) / (dt * 35), -1, 1);
      const rig = mesh.userData.walkerGrounding;
      if (rig) {
        mesh.updateWorldMatrix(true, false);
        const height = mesh.matrixWorld.elements[13];
        const movingVertically = Math.abs(velY) > 0.25 || Math.abs(dy) > 0.65 * dt;
        st.verticalPause = movingVertically ? 0 : (st.verticalPause || 0) + dt;
        st.airborne = opts.airborne ?? (movingVertically ||
          (st.airborne && height > st.floorY + 0.018 && st.verticalPause < 0.085));
        st.floorY = opts.groundY ?? (st.airborne ? st.floorY : height);
        floor = opts.groundY ?? Math.min(height, st.floorY ?? -Infinity);
        // 明確的離地旗標由已完成本幀主姿勢的動畫呼叫端提供。
        if (opts.airborne != null) fitWalkerSoles(rig, floor + (opts.soleLift || 0), st.airborne, dt);
      } else if (!mesh.userData.isBlenderAnime) {
        matchGroundStride(mesh, st, nowT, spd, velY);
      }
    }

    const springParts = mesh.userData.springParts;
    if (Array.isArray(springParts) && springParts.length) {
      for (let i = 0; i < springParts.length; i++) {
        const sp = springParts[i];
        if (!sp || !sp.obj) continue;
        let tx = 0, ty = 0, tz = 0;
        const w = sp.weight;

        // Ambient living micro-breeze
        tx += (Math.sin(nowT * 1.9 + sp.phase) * 0.024 + 0.012) * w;
        tz += Math.cos(nowT * 1.4 + sp.phase * 1.6) * 0.020 * w;

        // Centrifugal + tangential inertia from rotation/dragging
        if (sp.kind === 'bangs') {
          tx += absYv * 0.010 * w;
          tz += yv * 0.018 * w;
          ty += -yv * 0.012 * w;
        } else {
          // Back hair, capes, skirts, wings, twin-tails, ears
          tx += absYv * 0.032 * w;
          if (sp.side) tz += sp.side * absYv * 0.030 * w;
          tz += yv * 0.055 * w;
          ty += -yv * 0.044 * w;
        }

        // Running / locomotion trail & bounce
        const runTrail = sp.kind === 'bangs' ? 0.06 : (sp.kind === 'skirt' ? 0.16 : 0.34);
        // 模型面向 +Z，位於樞軸下方的拖尾以正俯仰往後擺。
        tx += (forward * runTrail + surge * runTrail * 0.38) * w;
        tz += side * runTrail * 0.72 * w;

        // Vertical jump / fall air drag
        if (!isLobby && sp.kind !== 'bangs') {
          const vertical = st.travelVertical;
          tx += (vertical < 0 ? Math.min(0.30, -vertical * 0.028) : -Math.min(0.14, vertical * 0.018)) * w;
        }

        if (sp.kind === 'bangs' && tx < 0) tx = 0;
        tx = Math.max(-sp.maxX, Math.min(sp.maxX, tx));
        tz = Math.max(-sp.maxZ, Math.min(sp.maxZ, tz));
        ty = Math.max(-0.42, Math.min(0.42, ty));

        const ax = (tx - sp.rx) * sp.stiff - sp.vx * sp.damp;
        const az = (tz - sp.rz) * sp.stiff - sp.vz * sp.damp;
        const ay = (ty - sp.ry) * sp.stiff - sp.vy * sp.damp;
        sp.vx += ax * dt;
        sp.vz += az * dt;
        sp.vy += ay * dt;
        sp.rx = Math.max(-sp.maxX, Math.min(sp.maxX, sp.rx + sp.vx * dt));
        sp.rz = Math.max(-sp.maxZ, Math.min(sp.maxZ, sp.rz + sp.vz * dt));
        sp.ry = Math.max(-0.45, Math.min(0.45, sp.ry + sp.vy * dt));
        sp.obj.rotation.set(sp.rx, sp.ry, sp.rz);
        if (!isLobby && sp.contactBox) limitSpringToGround(sp, floor);
      }
    }

    // Subtle upper-torso & head follow-through in Lobby/Stash/Skins preview (composes cleanly with idle micro-motion!)
    const ap = mesh.userData.animParts;
    if (isLobby && ap) {
      const targetLag = Math.max(-0.18, Math.min(0.18, -yv * 0.026));
      st.upperLag += (targetLag - st.upperLag) * Math.min(1, dt * 10);
      const idl = mesh.userData._idleLast;
      if (ap.upper && ap.upper.obj) {
        if (idl) {
          ap.upper.obj.rotation.y = ap.upper.ry + idl.upperRy + st.upperLag;
          ap.upper.obj.rotation.x = ap.upper.rx + idl.upperRx;
          ap.upper.obj.rotation.z = ap.upper.rz + idl.upperRz;
        } else {
          ap.upper.obj.rotation.y = ap.upper.ry + st.upperLag;
          ap.upper.obj.rotation.x = ap.upper.rx + Math.sin(nowT * 2.1) * 0.018;
        }
      }
      if (ap.head && ap.head.obj) {
        if (idl) {
          ap.head.obj.rotation.x = ap.head.rx + idl.headRx;
          ap.head.obj.rotation.y = ap.head.ry + idl.headRy + st.upperLag * 0.7;
          ap.head.obj.rotation.z = ap.head.rz + idl.headRz - st.upperLag * 0.25;
        } else {
          ap.head.obj.rotation.y = ap.head.ry + st.upperLag * 0.7;
          ap.head.obj.rotation.z = ap.head.rz - st.upperLag * 0.25;
        }
      }
    }

    // Dorsal spinRings / embers smooth spin & subtle inertia tilt (never flips through back!)
    if (Array.isArray(mesh.userData.spinRings)) {
      mesh.userData.spinRings.forEach(sr => {
        if (sr && sr.mesh) {
          if (!isLobby) sr.mesh.rotation.z += (sr.speed || 1.6) * dt;
          sr.mesh.rotation.y = Math.max(-0.16, Math.min(0.16, -yv * 0.015));
          sr.mesh.rotation.x = Math.min(0.14, absYv * 0.012 + spd * 0.08);
        }
      });
    }
    if (!isLobby && Array.isArray(mesh.userData.fxEmbers)) {
      mesh.userData.fxEmbers.forEach(em => {
        if (!em || !em.mesh) return;
        const a = nowT * (em.spd || 1.4) + (em.phase || 0);
        em.mesh.position.x = Math.cos(a) * (em.rad || 0.42);
        em.mesh.position.z = Math.sin(a) * (em.rad || 0.42);
        em.mesh.rotation.y = a * 2;
      });
    }
  }

  function createBotModel(role = 'enemy', isBoss = false, loadout = null) {
    const armorCfg = loadout && loadout.armorId ? GameData.ARMORS[loadout.armorId] : null;
    const armorLv = armorCfg ? armorCfg.lv : (isBoss ? 3 : 1);
    const scale = isBoss ? (1.32 + armorLv * 0.04) : (0.97 + armorLv * 0.02);
    const tierAccent = armorCfg ? armorCfg.color : (isBoss ? 0xe8a838 : 0xf43f5e);
    const ringCol = role === 'ally' ? 0x38bdf8 : (isBoss ? 0xe8a838 : 0xf43f5e);
    const primaryColor = role === 'ally' ? 0x1a56db : (isBoss ? 0x240914 : 0x1c2538);
    // 敌我只看颜色：我方蓝、敌方一律红（首领金）。护甲等级改在名牌上用盾牌图示
    const accentColor = role === 'ally' ? 0x38bdf8 : (isBoss ? tierAccent : 0xff3b4e);
    const plateColor = role === 'ally' ? 0x38bdf8 : 0xff3b4e;

    const animeIds = GameData.WALKER_IDS || ['vanguard', 'phantom', 'aegis', 'bastion'];
    const wId = (loadout && loadout.walkerId) ? loadout.walkerId : (isBoss ? 'bastion' : animeIds[(_botAnimeIdx++) % animeIds.length]);
    const opSkin = (loadout && loadout.opSkinId && GameData.OPERATOR_SKINS && GameData.OPERATOR_SKINS[loadout.opSkinId]) || null;
    const useCustomSkin = !!(opSkin && opSkin.id !== 'op_default');
    const g = buildBlenderAnimeWalker(
      wId,
      useCustomSkin ? opSkin.body : primaryColor,
      useCustomSkin ? opSkin.accent : accentColor,
      useCustomSkin ? (opSkin.visor ?? opSkin.visorHex) : accentColor,
      useCustomSkin ? (opSkin.tier || 'gold') : (isBoss ? 'red' : 'blue'),
      loadout,
      !useCustomSkin,
      ringCol,
      'combat',
      useCustomSkin ? opSkin.id : null
    ) || buildCyberHumanoid(primaryColor, accentColor, armorLv, isBoss, loadout, wId);

    // Floating HP bar (marked ignoreHit so bullets pass right through UI bars!)
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.11),
      new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide })
    );
    hpBg.position.set(0, 2.32, 0);
    hpBg.name = 'hpBarBg';
    hpBg.userData.ignoreHit = true;
    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.075),
      new THREE.MeshBasicMaterial({ color: plateColor, side: THREE.DoubleSide })
    );
    hpFill.position.set(0, 0, 0.005);
    hpFill.name = 'hpBarFill';
    hpFill.userData.ignoreHit = true;
    hpBg.add(hpFill);
    g.add(hpBg);

    if (loadout && loadout.tagText) {
      const c = document.createElement('canvas');
      c.width = 320; c.height = 56;
      const ctx = c.getContext('2d');
      const showLv = !!armorCfg && !loadout.isTargetDummy;
      const raw = showLv ? loadout.tagText.replace(/Lv\d(?:神)?甲(?: · )?/, '').replace(/\s*\(\s*\)/, '').replace(/ · $/, '') : loadout.tagText;
      const label = window.GameI18n && GameI18n.t ? GameI18n.t(raw) : raw;
      ctx.fillStyle = role === 'ally' ? 'rgba(6, 18, 36, 0.86)' : 'rgba(44, 6, 14, 0.88)';
      ctx.fillRect(4, 8, 312, 40);
      ctx.strokeStyle = '#' + plateColor.toString(16).padStart(6, '0');
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 8, 312, 40);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (showLv) {
        // 盾牌图示：颜色与数字都是护甲等级
        ctx.beginPath();
        ctx.moveTo(26, 12); ctx.lineTo(41, 17); ctx.lineTo(40, 30); ctx.quadraticCurveTo(37, 39, 26, 45);
        ctx.quadraticCurveTo(15, 39, 12, 30); ctx.lineTo(11, 17); ctx.closePath();
        ctx.fillStyle = '#' + (armorCfg.color || 0x9fb4c7).toString(16).padStart(6, '0');
        ctx.fill();
        ctx.fillStyle = '#06101c';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText(String(armorLv), 26, 28);
      }
      ctx.fillStyle = isBoss ? '#ffd038' : '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(label, showLv ? 178 : 160, 28, showLv ? 260 : 300);
      const tex = new THREE.CanvasTexture(c);
      const tagSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      tagSprite.position.set(0, 2.62, 0);
      tagSprite.scale.set(1.9, 0.34, 1);
      g.add(tagSprite);
    }

    g.scale.setScalar(scale);
    g.traverse(obj => {
      if (obj && obj.isMesh && !(obj.userData && obj.userData.ignoreHit)) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    return g;
  }

  function createRemotePlayerModel(nickname = '玩家', team = 'rival', walkerId = null, opSkinId = null, weaponId = 'm4a1', skinId = 'default', knifeId = 'knife_default', gear = null) {
    const role = team === 'blue' ? 'ally' : 'enemy';
    const g = createBotModel(role, false, {
      weaponId: weaponId || 'm4a1',
      skinId: skinId || 'default',
      knifeId: knifeId || 'knife_default',
      helmetId: (gear && gear.helmetId) || '',
      armorId: (gear && gear.armorId) || '',
      backpackId: (gear && gear.backpackId) || '',
      walkerId,
      opSkinId
    });
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(6, 12, 26, 0.82)';
    ctx.fillRect(8, 12, 240, 40);
    ctx.strokeStyle = team === 'blue' ? '#00f0ff' : '#ff3855';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 12, 240, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nickname, 128, 32);
    const tex = new THREE.CanvasTexture(c);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    label.position.set(0, 2.6, 0);
    label.scale.set(1.6, 0.4, 1);
    label.name = 'nameLabel';
    g.add(label);
    

    return g;
  }

  function createOperatorPreviewModel(opSkinId = 'op_default', walkerId = 'phantom', equippedLoadout = null) {
    const sk = (GameData.OPERATOR_SKINS && GameData.OPERATOR_SKINS[opSkinId]) || GameData.OPERATOR_SKINS.op_default;
    const wId = (sk.walkerId && sk.walkerId !== 'all') ? sk.walkerId : (walkerId || 'phantom');
    const tier = sk.tier || 'green';
    const lv = tier === 'red' ? 5 : (tier === 'gold' ? 4 : (tier === 'purple' ? 3 : 2));
    const ld = equippedLoadout || { weaponId: 'm4a1', skinId: 'default' };
    const isDefaultSkin = sk.id === 'op_default';
    const poseMode = ld.poseMode || (ld.weaponId ? 'lobby' : 'apose');
    const visor = sk.visor ?? sk.visorHex ?? sk.accent;
    const blenderModel = buildBlenderAnimeWalker(wId, sk.body, sk.accent, visor, tier, ld, isDefaultSkin, null, poseMode, sk.id);
    const g = blenderModel || buildCyberHumanoid(sk.body, sk.accent, lv, tier === 'red', ld, wId);

    // Distinct Skin-Tier Visual Transformation (so every Walker Skin looks unmistakably different, NOT a flat recolor!)
    const trimHex = sk.accent;
    const trimM = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.22, metalness: 0.88, emissive: trimHex, emissiveIntensity: 0.28 });
    const glowM = new THREE.MeshStandardMaterial({ color: visor, emissive: visor, emissiveIntensity: 1.45, roughness: 0.14, metalness: 0.2 });
    const coatM = new THREE.MeshStandardMaterial({ color: sk.body, roughness: 0.42, metalness: 0.48 });

    g.userData.spinRings = [];
    g.userData.fxEmbers = [];

    if (!blenderModel && (tier === 'blue' || tier === 'purple' || tier === 'gold' || tier === 'red')) {
      // Tactical Armored Forearm Bracers + Glowing Knee Guards + Illuminated Chest Core
      g.add(bevelBox(0.11, 0.08, 0.045, trimM, 0, 1.38, 0.155, 0.008));
      g.add(bevelBox(0.06, 0.04, 0.025, glowM, 0, 1.38, 0.175, 0.004));
      [-1, 1].forEach(s => {
        g.add(bevelBox(0.085, 0.11, 0.05, trimM, s * 0.135, 0.56, 0.095, 0.008)); // armored knee guard
        g.add(bevelBox(0.045, 0.024, 0.02, glowM, s * 0.135, 0.56, 0.122, 0.003));
      });
    }

    if (!blenderModel && (tier === 'purple' || tier === 'gold' || tier === 'red')) {
      // Sleek Fitted Cyber Trench Coat-Tails / Tactical Waist-Tassets (cleanly draped around hips!)
      [-1, 1].forEach(s => {
        const tasset = bevelBox(0.032, 0.46, 0.24, coatM, s * 0.215, 0.78, -0.02, 0.006);
        tasset.rotation.z = s * 0.10;
        const tTrim = bevelBox(0.036, 0.025, 0.245, trimM, s * 0.235, 0.56, -0.02, 0.004);
        g.add(tasset, tTrim);
      });
      const backTail = bevelBox(0.32, 0.52, 0.028, coatM, 0, 0.74, -0.175, 0.006);
      backTail.rotation.x = 0.12;
      const backTrim = bevelBox(0.325, 0.028, 0.032, glowM, 0, 0.49, -0.205, 0.004);
      g.add(backTail, backTrim);
      // Sculpted Shoulder Armor Trim Plates
      [-1, 1].forEach(s => {
        const pauldron = bevelBox(0.09, 0.16, 0.20, trimM, s * 0.30, 1.48, 0.01, 0.012);
        pauldron.rotation.z = -s * 0.18;
        g.add(pauldron);
      });
    }

    if (tier === 'gold' || tier === 'red') {
      // Imperial / Mythic Subtle Live-Animated Dorsal Star-Ring & Orbiting Embers!
      if (!blenderModel) {
        g.add(bevelBox(0.032, 0.095, 0.18, trimM, 0, 1.85, 0.01, 0.006));
        g.add(bevelBox(0.016, 0.055, 0.14, glowM, 0, 1.87, 0.03, 0.003));
      }
      const isCustomSkin = !!(blenderModel && blenderModel.userData && blenderModel.userData.isCustomSkinModel);
      const dRing = new THREE.Mesh(
        new THREE.TorusGeometry(isCustomSkin ? 0.21 : 0.24, isCustomSkin ? 0.006 : 0.009, 8, 32),
        new THREE.MeshBasicMaterial({ color: trimHex, transparent: true, opacity: isCustomSkin ? 0.45 : 0.78 })
      );
      // 大廳與工坊跟隨軀幹，舊模型缺少上身關節時沿用根節點；獨立建模皮膚向後退讓避免貫穿背部能源核心與推進器。
      const mount = blenderModel?.getObjectByName('Pivot_Upper') || g;
      const originY = mount === g ? 0 : mount.position.y;
      dRing.name = 'Walker_DorsalRing';
      dRing.userData.ignoreHit = true;
      dRing.position.set(0, 1.37 - originY, isCustomSkin ? -0.35 : -0.24);
      mount.add(dRing);
      g.userData.spinRings.push({ mesh: dRing, speed: tier === 'red' ? 2.4 : 1.4 });
      const emberCount = window.SZ_DEVICE?.isLowEnd ? 2 : tier === 'red' ? 6 : 4;
      for (let i = 0; i < emberCount; i++) {
        const em = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.022, 0),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? trimHex : visor, transparent: true, opacity: 0.9 })
        );
        const phase = i / emberCount * Math.PI * 2, rad = (isCustomSkin ? 0.48 : 0.42) + (i % 2) * 0.12;
        em.name = 'Walker_Ember_' + i;
        em.userData.ignoreHit = true;
        em.position.set(Math.cos(phase) * rad, 1.18 + (i % 3) * 0.21 - originY, Math.sin(phase) * rad);
        mount.add(em);
        g.userData.fxEmbers.push({ mesh: em, rad, spd: 1.4 + i * 0.18, phase });
      }
    }

    g.position.y = -0.68;
    g.scale.setScalar(0.68);
    

    return g;
  }

  // ==================== DISTINCT 3D SKINS FOR EVERY CRATE TIER ====================
  // 光柱和箱體外框共用原本的掃描網格，關閉掃描或清空物品時一起隱藏。
  function createScanBeacon(color, rank, halfW, halfD, top) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 9-top, 8));
    beam.position.y = (9+top)/2;
    beam.geometry.attributes.uv.array.fill(-1);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(2*halfW+.09, top+.04, 2*halfD+.17));
    shell.position.y = top/2+.025;
    const material = new THREE.MeshBasicMaterial({
      color, transparent:true, depthWrite:false, toneMapped:false
    });
    const beacon = new THREE.Mesh(mergeDetailGeometry([beam,shell]), material);
    beam.geometry.dispose();
    shell.geometry.dispose();
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 scanUV;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        scanUV = uv;
      `);
      shader.fragmentShader = 'varying vec2 scanUV;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 edge = abs(scanUV - .5);
        float rim = smoothstep(.455, .495, max(edge.x, edge.y));
        diffuseColor.a *= scanUV.x < 0. ? .48 : rim;
      `);
    };
    beacon.onBeforeRender = () => {
      const pulse = .5 + .5 * Math.sin(performance.now() * (.0025 + rank * .0008));
      material.opacity = .5 + .10 * rank + .2 * pulse;
    };
    beacon.name = 'scanBeacon';
    beacon.visible = false;
    return beacon;
  }

  function createCrateModel(tier = 0, nameHint = '') {
    const g = new THREE.Group();
    const hint = String(nameHint || '');
    const isMed = /医疗|补给|急救/.test(hint);
    const rank = Math.min(3, Math.max(0, tier));
    // Tier 2 與名稱含「保險／金庫」者採用直立前開裝甲金庫門結構，徹底解決過往「保險箱正面門焊死卻從屋頂掀蓋」與雙層頂蓋穿模畸形。
    const isVault = rank === 2 || /保险|金库/.test(hint);
    const styles = [
      { body: isMed ? 0x25445c : 0x24344d, accent: 0x456080, trim: 0x2cf4ff }, // Tier 0: Titanium Supply / Med Case
      { body: 0x1c3d32, accent: 0x2e5e4e, trim: 0x18ffa8 },                    // Tier 1: Military Armory Weapon Case
      { body: 0x3b2c12, accent: 0x8f6b24, trim: 0xffd038 },                    // Tier 2: Gold-Obsidian Vault Safe
      { body: 0x3a0f1c, accent: 0x8c1c36, trim: 0xff3355 }                     // Tier 3: Mythic Crimson Relic Chest
    ];
    const c = styles[rank];
    const armorPbr = getHardSurfacePBRMaps('armor');
    const brushedPbr = getHardSurfacePBRMaps('brushed');
    const polyPbr = getHardSurfacePBRMaps('polymer');
    // 軍規四層材質分區（嚴守 PBR 二分區間）：消光防刮烤漆箱體 / 緞面陽極飾板（防掠射灰白化與門框橫紋） / 咬花聚合物防撞框 / 精工金屬鎖具
    const bodyM = new THREE.MeshStandardMaterial({
      color: c.body, roughness: 0.66, metalness: 0.14,
      ...(armorPbr || { bumpMap: getBrushedGunTex(), bumpScale: 0.008 }),
      normalScale: new THREE.Vector2(0.72, 0.72), envMapIntensity: 0.88
    });
    const accM = new THREE.MeshStandardMaterial({
      color: c.accent, roughness: 0.58, metalness: 0.14,
      ...(brushedPbr || {}), normalScale: new THREE.Vector2(0.14, 0.14), envMapIntensity: 0.78
    });
    const darkM = new THREE.MeshStandardMaterial({
      color: 0x141c28, roughness: 0.78, metalness: 0.08,
      ...(polyPbr || {}), normalScale: new THREE.Vector2(0.12, 0.12), envMapIntensity: 0.62
    });
    const metalM = new THREE.MeshStandardMaterial({
      color: [0x92a1b4, 0x84938a, 0xd4ac4e, 0xc29c50][rank], roughness: 0.44, metalness: 0.80,
      ...(brushedPbr || {}), normalScale: new THREE.Vector2(0.16, 0.16), envMapIntensity: 0.90
    });
    const trimM = new THREE.MeshStandardMaterial({ color: c.trim, emissive: c.trim, emissiveIntensity: 1.15, roughness: 0.18, metalness: 0.14 });
    const sealM = new THREE.MeshStandardMaterial({ color: 0x0a0e14, roughness: 0.92, metalness: 0.03 });
    const innerM = new THREE.MeshStandardMaterial({
      color: [0x14212e, 0x11241c, 0x2a2010, 0x2a0e18][rank], roughness: 0.64, metalness: 0.14,
      ...(brushedPbr || { bumpMap: getBrushedGunTex(), bumpScale: 0.006 }),
      normalScale: new THREE.Vector2(0.22, 0.22), envMapIntensity: 0.75
    });
    const hingeM = new THREE.MeshStandardMaterial({
      color: [0xa5b4c4, 0x94a49a, 0xe4be62, 0xd2a458][rank], roughness: 0.40, metalness: 0.84,
      ...(brushedPbr || {}), normalScale: new THREE.Vector2(0.16, 0.16), envMapIntensity: 1.02
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: c.trim, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const M = { body: bodyM, accent: accM, dark: darkM, metal: metalM };

    // 世界公尺尺度三軸 UV（相容索引微倒角盒、BoxGeometry 與 ExtrudeGeometry；窄邊 <10cm 鎖入平滑無縫中心，消除門框鋸齒橫紋與窄邊雜點）
    const applyCrateWorldUV = (root, tileScale = 1.65) => {
      root.traverse(o => {
        if (!o.isMesh || !o.geometry || o.material === glowMat || o.material === trimM || o.material === sealM || o.name === 'scanBeacon') return;
        const geo = o.geometry;
        if (!geo.attributes || !geo.attributes.position || !geo.attributes.uv || !geo.attributes.normal) return;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const bb = geo.boundingBox;
        const sx = Math.max(0.001, bb.max.x - bb.min.x);
        const sy = Math.max(0.001, bb.max.y - bb.min.y);
        const sz = Math.max(0.001, bb.max.z - bb.min.z);
        const pos = geo.attributes.position;
        const nor = geo.attributes.normal;
        const uv = geo.attributes.uv;
        for (let idx = 0; idx < pos.count; idx++) {
          const ax = Math.abs(nor.getX(idx)), ay = Math.abs(nor.getY(idx)), az = Math.abs(nor.getZ(idx));
          const maxA = Math.max(ax, ay, az);
          let axis = 2, uSpan = sx, vSpan = sy;
          if (ax >= ay && ax >= az) { axis = 0; uSpan = sz; vSpan = sy; }
          else if (ay >= ax && ay >= az) { axis = 1; uSpan = sx; vSpan = sz; }
          const sc = (maxA < 0.85 || Math.min(uSpan, vSpan) < 0.10) ? 0.04 : tileScale;
          const px = pos.getX(idx), py = pos.getY(idx), pz = pos.getZ(idx);
          const cu = axis === 0 ? pz : px;
          const cv = axis === 1 ? pz : py;
          uv.setXY(idx, cu * sc + 0.25, cv * sc + 0.25);
        }
        uv.needsUpdate = true;
      });
    };

    if (isVault) {
      // ==================== 直立前開式裝甲保險箱／數據金庫（無頂蓋穿模、雙階段轉盤退栓＋側開厚門動畫） ====================
      const halfW = 0.59, halfD = 0.48, top = 1.30;
      const bodyTop = top - 0.112; // 1.188
      // 底座法蘭＋四角減震腳墊
      g.add(bevelBox(halfW * 2.08, 0.072, halfD * 2.08, metalM, 0, 0.036, 0, 0.012));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        g.add(bevelBox(0.16, 0.022, 0.16, sealM, sx * 0.48, 0.011, sz * 0.38, 0.004));
      }
      // 中空前開式厚重金庫櫃體（左／右／後／底／頂五面圍出真實內艙，正面完全鏤空不擋視線）
      const cabH = bodyTop - 0.072; // 1.116
      const cabY = 0.072 + cabH / 2; // 0.63
      for (const sx of [-1, 1]) g.add(bevelBox(0.14, cabH, 0.90, darkM, sx * 0.49, cabY, 0, 0.01));
      g.add(bevelBox(0.836, cabH, 0.12, darkM, 0, cabY, -0.39, 0.01)); // 背牆
      g.add(bevelBox(0.836, 0.10, 0.776, darkM, 0, 0.122, 0.06, 0.008)); // 底檻
      g.add(bevelBox(0.836, 0.10, 0.776, darkM, 0, bodyTop - 0.05, 0.06, 0.008)); // 頂楣
      // 左／右／背三面三段式外掛裝甲板（正面留給金庫門）
      const pGap = 0.024, pH = (cabH - pGap * 4) / 3;
      for (let r = 0; r < 3; r++) {
        const py = 0.072 + pGap + pH / 2 + r * (pH + pGap);
        g.add(bevelBox(0.98, pH, 0.028, bodyM, 0, py, -0.46, 0.008));
        for (const sx of [-1, 1]) g.add(bevelBox(0.028, pH, 0.78, bodyM, sx * 0.57, py, 0, 0.008));
      }
      // 頂部裝甲冠蓋＋加強筋＋八角護角鐵件
      g.add(bevelBox(1.16, 0.052, 0.95, bodyM, 0, bodyTop + 0.026, 0, 0.01));
      g.add(bevelBox(0.92, 0.036, 0.74, accM, 0, bodyTop + 0.068, 0, 0.008));
      for (let i = -1; i <= 1; i++) g.add(bevelBox(0.038, 0.026, 0.72, metalM, i * 0.36, bodyTop + 0.098, 0, 0.006));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const yy of [0.13, bodyTop - 0.02]) {
        const ex = sx * 0.57, ez = sz * 0.46;
        g.add(bevelBox(0.11, 0.10, 0.024, metalM, ex - sx * 0.036, yy, ez + sz * 0.012, 0.004));
        g.add(bevelBox(0.024, 0.10, 0.11, metalM, ex + sx * 0.012, yy, ez - sz * 0.036, 0.004));
        g.add(cyl(0.011, 0.011, 0.014, 6, hingeM, ex - sx * 0.05, yy, ez + sz * 0.028, Math.PI / 2));
      }
      // 門框氣密橡膠墊圈＋右側三組鎖舌扣槽＋頂楣狀態燈條
      for (const sx of [-1, 1]) g.add(bevelBox(0.024, 0.92, 0.024, sealM, sx * 0.422, 0.63, 0.435, 0.004));
      for (const yy of [0.178, 1.082]) g.add(bevelBox(0.84, 0.024, 0.024, sealM, 0, yy, 0.435, 0.004));
      for (const dy of [-0.30, 0, 0.30]) g.add(bevelBox(0.028, 0.075, 0.045, metalM, 0.438, 0.63 + dy, 0.425, 0.004));
      g.add(bevelBox(0.76, 0.024, 0.026, trimM, 0, bodyTop - 0.02, 0.462, 0.005));
      for (let i = -5; i <= 5; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.01), trimM);
        bar.position.set(i * 0.036, 0.122, 0.456);
        bar.rotation.z = -0.3;
        g.add(bar);
      }

      // 左側外部重型三節鉸鏈座＋貫穿式不鏽鋼轉軸銷
      const hx = -0.455, hy = 0.63, hz = 0.472;
      g.add(cyl(0.015, 0.015, 0.88, 10, hingeM, hx, hy, hz));
      for (const dy of [-0.34, 0, 0.34]) {
        g.add(cyl(0.032, 0.032, 0.11, 10, hingeM, hx, hy + dy, hz));
        g.add(bevelBox(0.065, 0.095, 0.04, metalM, hx - 0.038, hy + dy, hz - 0.018, 0.005));
      }

      // 金庫三層可視內艙：未開箱時零面數延遲建構（密閉厚門完全遮蔽），玩家觸發 openCrate() 首幀即時生成並合批
      let interior = null, core = null;
      const ensureVaultInterior = () => {
        if (interior) return;
        interior = new THREE.Group();
        interior.name = 'crateInterior';
        interior.userData.batchStatic = true;
        interior.add(bevelBox(0.81, 0.90, 0.016, innerM, 0, 0.63, -0.32, 0.004));
        for (const sx of [-1, 1]) {
          interior.add(bevelBox(0.016, 0.90, 0.68, innerM, sx * 0.408, 0.63, 0.02, 0.004));
          interior.add(bevelBox(0.014, 0.84, 0.014, glowMat, sx * 0.395, 0.63, 0.33, 0.002));
        }
        interior.add(bevelBox(0.78, 0.014, 0.014, glowMat, 0, 1.055, 0.33, 0.002));
        for (const sy of [0.46, 0.78]) {
          interior.add(bevelBox(0.80, 0.024, 0.60, metalM, 0, sy, 0.01, 0.004));
          interior.add(bevelBox(0.76, 0.012, 0.016, glowMat, 0, sy + 0.002, 0.315, 0.002));
        }
        interior.add(bevelBox(0.68, 0.022, 0.46, darkM, 0, 0.184, 0.02, 0.004));
        for (let i = -1; i <= 1; i++) {
          interior.add(bevelBox(0.15, 0.052, 0.30, hingeM, i * 0.19, 0.22, 0.03, 0.008));
        }
        interior.add(bevelBox(0.32, 0.11, 0.36, darkM, -0.17, 0.528, 0.01, 0.008));
        interior.add(bevelBox(0.24, 0.022, 0.018, trimM, -0.17, 0.545, 0.195, 0.003));
        interior.add(cyl(0.085, 0.105, 0.026, 8, metalM, 0.18, 0.485, 0.05));
        core = new THREE.Mesh(new THREE.OctahedronGeometry(0.072), trimM);
        core.name = 'crateCore';
        core.position.set(0.18, 0.60, 0.05);
        interior.add(core);
        interior.add(bevelBox(0.46, 0.085, 0.34, accM, -0.05, 0.835, 0.01, 0.008));
        interior.add(bevelBox(0.18, 0.018, 0.02, trimM, -0.05, 0.84, 0.185, 0.003));
        applyCrateWorldUV(interior, 2.0);
        batchStaticGear(interior);
        g.add(interior);
      };

      const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.80, 0.88), glowMat);
      innerGlow.name = 'crateInnerGlow';
      innerGlow.position.set(0, 0.63, 0.30);
      g.add(innerGlow);

      // 側開式重型裝甲金庫門樞軸（繞左側鉸鏈 Y 軸向外開啟 112°）
      const doorPivot = new THREE.Group();
      doorPivot.name = 'crateLidPivot';
      doorPivot.userData.batchStatic = true;
      doorPivot.position.set(hx, hy, hz);
      const dx = -hx; // +0.455 -> 門板幾何中心對齊世界 X=0
      for (const dy of [-0.17, 0.17]) {
        doorPivot.add(cyl(0.032, 0.032, 0.11, 10, hingeM, 0, dy, 0));
        doorPivot.add(bevelBox(0.11, 0.085, 0.034, metalM, 0.055, dy, 0.006, 0.005));
      }
      // 多層階梯裝甲門板＋內側防爆塞塊＋四周密封膠條＋四角六角螺栓
      doorPivot.add(bevelBox(0.87, 0.94, 0.048, accM, dx, 0, -0.004, 0.012));
      doorPivot.add(bevelBox(0.75, 0.82, 0.024, bodyM, dx + 0.01, 0, 0.028, 0.008));
      doorPivot.add(bevelBox(0.78, 0.85, 0.032, innerM, dx, 0, -0.042, 0.008));
      for (const sx of [-1, 1]) doorPivot.add(bevelBox(0.02, 0.86, 0.018, sealM, dx + sx * 0.395, 0, -0.032, 0.003));
      for (const sy of [-1, 1]) doorPivot.add(bevelBox(0.79, 0.02, 0.018, sealM, dx, sy * 0.43, -0.032, 0.003));
      for (const sy of [-0.22, 0.22]) doorPivot.add(bevelBox(0.70, 0.036, 0.018, metalM, dx, sy, -0.062, 0.004));
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        doorPivot.add(cyl(0.020, 0.020, 0.022, 6, hingeM, dx + 0.01 + sx * 0.32, sy * 0.35, 0.044, Math.PI / 2));
      }
      // 電子密碼讀卡面板＋狀態外環
      doorPivot.add(bevelBox(0.14, 0.22, 0.02, darkM, dx - 0.23, 0.14, 0.044, 0.005));
      doorPivot.add(bevelBox(0.10, 0.045, 0.008, trimM, dx - 0.23, 0.20, 0.055, 0.002));
      const lockRing = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.018, 6, 16), trimM);
      lockRing.name = 'vaultLockRing';
      lockRing.position.set(dx + 0.07, -0.02, 0.048);
      doorPivot.add(lockRing);

      // 可動退栓組：右側三根粗鉻合金門栓於解鎖階段縮回門體
      const boltsPivot = new THREE.Group();
      boltsPivot.name = 'vaultBoltsPivot';
      boltsPivot.userData.batchStatic = true;
      for (const dy of [-0.30, 0, 0.30]) {
        boltsPivot.add(cyl(0.022, 0.022, 0.095, 10, hingeM, dx + 0.425, dy, -0.028, 0, Math.PI / 2));
      }
      doorPivot.add(boltsPivot);

      // 可動四輻金庫轉盤把手組（解鎖階段先旋轉 225° 再推門）
      const wheelPivot = new THREE.Group();
      wheelPivot.name = 'vaultWheelPivot';
      wheelPivot.userData.batchStatic = true;
      wheelPivot.position.set(dx + 0.07, -0.02, 0.068);
      wheelPivot.add(cyl(0.062, 0.072, 0.044, 12, metalM, 0, 0, 0, Math.PI / 2));
      wheelPivot.add(cyl(0.038, 0.038, 0.056, 10, hingeM, 0, 0, 0.006, Math.PI / 2));
      const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.015, 6, 14), hingeM);
      wheelPivot.add(wheelRim);
      wheelPivot.add(bevelBox(0.28, 0.026, 0.024, hingeM, 0, 0, 0.004, 0.004));
      wheelPivot.add(bevelBox(0.026, 0.28, 0.024, hingeM, 0, 0, 0.004, 0.004));
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        wheelPivot.add(cyl(0.014, 0.014, 0.046, 8, hingeM, sx * 0.138, sy * 0.138, 0.024, Math.PI / 2));
      }
      doorPivot.add(wheelPivot);
      g.add(doorPivot);

      g.userData.crateLid = doorPivot;
      g.userData.isVaultSafe = true;
      g.userData.openCrate = function () {
        if (this._lidAnimating || this._lidOpened) return;
        ensureVaultInterior();
        this._lidAnimating = true; this._lidOpened = true;
        const t0 = performance.now(), dur = 780;
        const step = () => {
          const p = Math.min(1, (performance.now() - t0) / dur);
          // 第一階段（0~36%）：四輻轉盤旋轉解鎖＋三根合金鎖栓退入門板
          const pUnlock = Math.min(1, p / 0.36);
          const eUnlock = pUnlock < 0.5 ? 2 * pUnlock * pUnlock : 1 - Math.pow(-2 * pUnlock + 2, 2) / 2;
          wheelPivot.rotation.z = -eUnlock * Math.PI * 1.25;
          boltsPivot.position.x = -eUnlock * 0.052;
          trimM.emissiveIntensity = 1.05 + Math.sin(eUnlock * Math.PI) * 0.95;
          // 第二階段（24%~100%）：厚重裝甲金庫門沿左側鉸鏈向外推開 112°＋內艙金光與核心運轉
          const pSwing = Math.max(0, Math.min(1, (p - 0.24) / 0.76));
          const eSwing = 1 - Math.pow(1 - pSwing, 3);
          doorPivot.rotation.y = -eSwing * 1.95;
          glowMat.opacity = eSwing * 0.52;
          if (core) {
            core.rotation.y = eSwing * Math.PI * 1.75;
            core.rotation.x = eSwing * 0.45;
            core.scale.setScalar(0.72 + eSwing * 0.28);
          }
          if (p < 1) requestAnimationFrame(step); else this._lidAnimating = false;
        };
        requestAnimationFrame(step);
      };
      g.add(createScanBeacon(c.trim, rank, halfW, halfD, top));
      applyCrateWorldUV(g, 2.0);
      const outVault = batchStaticGear(g);
      const castSh = !(window.SZ_DEVICE && (window.SZ_DEVICE.isMobile || window.SZ_DEVICE.isLowEnd));
      outVault.traverse(o => { if (o.isMesh && o.material !== glowMat && o.name !== 'scanBeacon') { o.castShadow = castSh; o.receiveShadow = true; } });
      return outVault;
    }

    // ==================== 上掀式硬表面戰術箱（補給／醫療／軍械／神話遺物箱：單一整合掀蓋＋真實中空凹艙） ====================
    const [halfW, halfD, top] = [[0.5, 0.41, 0.72], [0.67, 0.37, 0.68], [0.59, 0.48, 1.3], [0.64, 0.5, 1.08]][rank];
    const rimY = top - 0.112;
    const hingeZ = -halfD + 0.024, lz = halfD - 0.024;
    const lidPivot = new THREE.Group();
    lidPivot.name = 'crateLidPivot';
    lidPivot.userData.batchStatic = true;
    lidPivot.position.set(0, rimY, hingeZ);

    const latchPivot = new THREE.Group();
    latchPivot.name = 'crateLatchPivot';
    latchPivot.userData.batchStatic = true;

    const spec = [
      { rows: 2, ribs: 3, latches: 2, openTop: true, lidGroup: lidPivot, hingeZ, latchGroup: latchPivot },
      { rows: 2, ribs: 4, latches: 2, openTop: true, lidGroup: lidPivot, hingeZ, latchGroup: latchPivot },
      { rows: 3, ribs: 3, latches: 1, louver: false },
      { rows: 2, ribs: 5, latches: 2, openTop: true, lidGroup: lidPivot, hingeZ, latchGroup: latchPivot }
    ][rank];
    const cs = hardCase(g, halfW * 2, rimY, halfD * 2, 0, 0, M, spec);
    const fz = cs.frontZ;
    latchPivot.position.set(0, rimY - 0.082, fz + 0.032);
    g.add(latchPivot);

    let relicHalo = null;
    if (rank === 0) {
      if (isMed) {
        // 醫療補給箱：正面立體十字徽記＋圓環護框
        g.add(cyl(0.095, 0.105, 0.024, 12, metalM, 0, cs.seamY, fz + 0.01, Math.PI / 2));
        g.add(bevelBox(0.11, 0.034, 0.016, trimM, 0, cs.seamY, fz + 0.024, 0.003));
        g.add(bevelBox(0.034, 0.11, 0.016, trimM, 0, cs.seamY, fz + 0.024, 0.003));
      } else {
        // 鈦金補給箱：八角生物辨識扣鎖＋發光環
        g.add(cyl(0.085, 0.095, 0.03, 8, metalM, 0, cs.seamY, fz + 0.012, Math.PI / 2));
        g.add(cyl(0.060, 0.060, 0.034, 8, trimM, 0, cs.seamY, fz + 0.016, Math.PI / 2));
      }
    } else if (rank === 1) {
      // 長型戰術軍械箱：正面雙道橫向加強筋＋左右折疊式戰術提把
      for (const yy of [0.16, 0.39]) g.add(bevelBox(halfW * 1.68, 0.028, 0.028, metalM, 0, yy, fz + 0.01, 0.006));
      for (const sx of [-1, 1]) {
        const hxSide = sx * (halfW + 0.018);
        g.add(bevelBox(0.024, 0.055, 0.24, metalM, hxSide, 0.34, 0, 0.004));
        g.add(cyl(0.012, 0.012, 0.18, 8, sealM, hxSide + sx * 0.02, 0.31, 0, Math.PI / 2));
      }
    } else {
      // 神話遺物箱：兩側六角直立護甲柱（止於箱口下緣不干涉掀蓋）＋發光封條＋動態懸浮八折全息鎖環
      const pylonH = rimY - 0.04;
      for (const sx of [-1, 1]) {
        g.add(bevelBox(0.12, pylonH, halfD * 2 + 0.05, darkM, sx * (halfW - 0.02), pylonH / 2 + 0.02, 0, 0.012));
        for (const sz of [-1, 1]) g.add(cyl(0.034, 0.034, pylonH + 0.02, 6, metalM, sx * (halfW + 0.028), (pylonH + 0.02) / 2, sz * (halfD + 0.026)));
      }
      g.add(bevelBox(halfW * 2 + 0.035, 0.046, halfD * 2 + 0.035, trimM, 0, cs.seamY, 0, 0.01));
      relicHalo = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.022, 4, 8), trimM);
      relicHalo.name = 'relicHalo';
      relicHalo.position.set(0, top + 0.18, 0);
      relicHalo.rotation.x = Math.PI / 2;
      g.add(relicHalo);
    }

    // 前方接縫發光斜紋警示條
    for (let i = -5; i <= 5; i++) {
      if (rank === 0 && Math.abs(i) <= 3) continue;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.016, 0.008), trimM);
      bar.position.set(i * 0.033, cs.seamY, fz - 0.004);
      bar.rotation.z = -0.3;
      g.add(bar);
    }

    // 後緣不鏽鋼貫穿鉸鏈軸銷＋箱體／頂蓋交錯鉸節＋箱口氣密橡膠封條
    g.add(cyl(0.012, 0.012, halfW * 1.88, 8, hingeM, 0, rimY, hingeZ, 0, Math.PI / 2));
    for (const sx of [-1, 0, 1]) g.add(cyl(0.026, 0.026, 0.13, 10, hingeM, sx * halfW * 0.62, rimY, hingeZ, 0, Math.PI / 2));
    for (const sz of [-1, 1]) g.add(bevelBox(halfW * 1.84, 0.016, 0.024, sealM, 0, rimY + 0.004, sz * (halfD * 0.88), 0.004));
    for (const sx of [-1, 1]) g.add(bevelBox(0.024, 0.016, halfD * 1.72, sealM, sx * (halfW * 0.88), rimY + 0.004, 0, 0.004));

    // 頂蓋內面襯板＋橡膠壓條＋前緣發光封條＋內側導光條＋交錯鉸節（與 hardCase 建於 lidPivot 的雙層裝甲蓋完美一體）
    lidPivot.add(bevelBox(halfW * 1.72, 0.014, halfD * 1.66, innerM, 0, -0.004, lz, 0.004));
    for (const sx of [-1, 1]) lidPivot.add(bevelBox(0.022, 0.014, halfD * 1.72, sealM, sx * halfW * 0.88, -0.006, lz, 0.003));
    for (const sz of [-1, 1]) lidPivot.add(bevelBox(halfW * 1.80, 0.014, 0.022, sealM, 0, -0.006, lz + sz * halfD * 0.88, 0.003));
    lidPivot.add(bevelBox(halfW * 1.24, 0.022, 0.028, trimM, 0, 0.026, lz + halfD * 0.96, 0.005));
    lidPivot.add(bevelBox(halfW * 1.16, 0.012, 0.018, glowMat, 0, -0.014, lz + halfD * 0.66, 0.003));
    for (const sx of [-1, 1]) lidPivot.add(cyl(0.026, 0.026, 0.12, 10, hingeM, sx * halfW * 0.31, 0, 0, 0, Math.PI / 2));
    g.add(lidPivot);

    // 真實中空凹艙內部結構：未掀蓋時零面數延遲建構，觸發 openCrate() 首幀即時生成並合批
    const trayY = cs.floorY + 0.016;
    const iw = cs.cavityW, id = cs.cavityD;
    let interior = null, core = null;
    const ensureCrateInterior = () => {
      if (interior) return;
      interior = new THREE.Group();
      interior.name = 'crateInterior';
      interior.userData.batchStatic = true;
      interior.add(bevelBox(iw, 0.026, id, innerM, 0, trayY, 0, 0.005));
      for (const s of [-1, 1]) {
        interior.add(bevelBox(0.014, 0.014, id * 0.92, glowMat, s * (iw * 0.47), rimY - 0.024, 0, 0.002));
        interior.add(bevelBox(iw * 0.92, 0.014, 0.014, glowMat, 0, rimY - 0.024, s * (id * 0.47), 0.002));
      }
      if (rank === 1) {
        for (const sz of [-1, 1]) interior.add(bevelBox(iw * 0.92, 0.042, 0.045, darkM, 0, trayY + 0.032, sz * id * 0.32, 0.005));
        interior.add(bevelBox(iw * 0.52, 0.056, 0.095, metalM, -0.08, trayY + 0.044, -0.02, 0.008));
        interior.add(cyl(0.018, 0.018, iw * 0.34, 8, hingeM, iw * 0.24, trayY + 0.052, -0.02, 0, Math.PI / 2));
        interior.add(bevelBox(0.11, 0.028, 0.036, trimM, -0.06, trayY + 0.08, -0.02, 0.004));
        for (let i = 0; i < 3; i++) interior.add(bevelBox(0.075, 0.034, 0.14, accM, -0.22 + i * 0.15, trayY + 0.032, id * 0.15, 0.005));
      } else if (rank === 3) {
        interior.add(cyl(0.16, 0.20, 0.038, 8, darkM, 0, trayY + 0.03, 0));
        interior.add(cyl(0.11, 0.13, 0.024, 8, metalM, 0, trayY + 0.056, 0));
        for (const a of [0, Math.PI / 2]) interior.add(bevelBox(a ? 0.03 : iw * 0.78, 0.016, a ? id * 0.78 : 0.03, trimM, 0, trayY + 0.022, 0, 0.003));
        core = new THREE.Mesh(new THREE.OctahedronGeometry(0.078), trimM);
        core.name = 'crateCore';
        core.position.set(0, trayY + 0.125, 0);
        interior.add(core);
      } else if (isMed) {
        for (let i = -1; i <= 1; i++) {
          interior.add(cyl(0.024, 0.024, id * 0.52, 8, trimM, -0.16 + i * 0.075, trayY + 0.038, 0, Math.PI / 2));
          interior.add(cyl(0.027, 0.027, 0.032, 8, metalM, -0.16 + i * 0.075, trayY + 0.038, id * 0.25, Math.PI / 2));
        }
        interior.add(bevelBox(0.24, 0.058, id * 0.58, accM, 0.16, trayY + 0.042, 0, 0.008));
        interior.add(bevelBox(0.08, 0.012, 0.024, trimM, 0.16, trayY + 0.074, 0, 0.002));
      } else {
        for (let i = -1; i <= 1; i++) interior.add(bevelBox(iw * 0.27, 0.034, id * 0.74, darkM, i * iw * 0.31, trayY + 0.028, 0, 0.005));
        for (const sx of [-1, 1]) {
          interior.add(bevelBox(0.14, 0.054, 0.22, accM, sx * iw * 0.22, trayY + 0.046, 0, 0.006));
          interior.add(bevelBox(0.09, 0.014, 0.03, trimM, sx * iw * 0.22, trayY + 0.076, 0.06, 0.002));
        }
      }
      applyCrateWorldUV(interior, 1.65);
      batchStaticGear(interior);
      g.add(interior);
    };

    const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(iw * 0.94, id * 0.92), glowMat);
    innerGlow.name = 'crateInnerGlow';
    innerGlow.rotation.x = -Math.PI / 2;
    innerGlow.position.set(0, rimY - 0.018, 0);
    g.add(innerGlow);

    g.userData.crateLid = lidPivot;
    // 雙階段開箱動畫：前卡扣先彈開脫鉤（0~22%），隨後單一整合裝甲頂蓋向後掀開 70° 並點亮中空內艙（12%~100%）。
    g.userData.openCrate = function () {
      if (this._lidAnimating || this._lidOpened) return;
      ensureCrateInterior();
      this._lidAnimating = true; this._lidOpened = true;
      const t0 = performance.now(), dur = 620;
      const haloBaseY = relicHalo ? relicHalo.position.y : 0;
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / dur);
        const pLatch = Math.min(1, p / 0.22);
        latchPivot.rotation.x = (1 - Math.pow(1 - pLatch, 2)) * 0.52;
        const pLid = Math.max(0, Math.min(1, (p - 0.12) / 0.88));
        const e = 1 - Math.pow(1 - pLid, 3);
        lidPivot.rotation.x = -e * 1.22;
        glowMat.opacity = e * 0.52;
        if (core) {
          core.rotation.y = e * Math.PI * 1.6;
          core.position.y = trayY + 0.125 + e * 0.055;
        }
        if (relicHalo) {
          relicHalo.position.y = haloBaseY + e * 0.24;
          relicHalo.rotation.z = e * Math.PI * 0.75;
        }
        if (p < 1) requestAnimationFrame(step); else this._lidAnimating = false;
      };
      requestAnimationFrame(step);
    };
    g.add(createScanBeacon(c.trim, rank, halfW, halfD, top));
    applyCrateWorldUV(g, 1.65);
    const outCrate = batchStaticGear(g);
    const castSh = !(window.SZ_DEVICE && (window.SZ_DEVICE.isMobile || window.SZ_DEVICE.isLowEnd));
    outCrate.traverse(o => { if (o.isMesh && o.material !== glowMat && o.name !== 'scanBeacon') { o.castShadow = castSh; o.receiveShadow = true; } });
    return outCrate;
  }

  // ==================== 3D THROWABLE SKIN MODELS & DEPLOYED FORMS ====================
  // Build 246：投擲物整組硬表面化（造型皮膚 duck／cat／jelly 保留圓潤球體，僅補 AO 與 PBR 二分）。
  function createThrowableModel(type = 'frag', skinId = 'throw_default') {
    const g = createThrowableModelRaw(type, skinId);
    const sid = (skinId === 'throw_default' && type !== 'frag') ? type + '_default' : skinId;
    const sk = GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[sid];
    return hardenSurfaceGroup(g, { organic: !!(sk && /^(duck|cat|jelly)$/.test(sk.shape || '')) });
  }
  function createThrowableModelRaw(type = 'frag', skinId = 'throw_default') {
    if (skinId === 'throw_default' && type !== 'frag') skinId = type + '_default';
    const sk = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[skinId]) || {
      body: 0x263448, accent: 0x627a96, emissive: 0x2cf4ff, shape: 'canister'
    };
    const gType = sk.gadgetType || type || 'frag';
    const glowHex = sk.emissive || (gType === 'flash' ? 0x66e8ff : (gType === 'smoke' ? 0x9ec5e6 : 0xff6a1a));
    const bodyM  = new THREE.MeshStandardMaterial({ color: sk.body, roughness: 0.28, metalness: 0.78, bumpMap: getBrushedGunTex(), bumpScale: 0.008 });
    const accM   = new THREE.MeshStandardMaterial({ color: sk.accent, roughness: 0.24, metalness: 0.86 });
    const darkM  = new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.42, metalness: 0.65 });
    const steelM = new THREE.MeshStandardMaterial({ color: 0x9eb2c7, roughness: 0.22, metalness: 0.90 });
    const glowM  = new THREE.MeshStandardMaterial({ color: glowHex, emissive: glowHex, emissiveIntensity: 1.45, roughness: 0.15, metalness: 0.2 });
    const g = new THREE.Group();

    // UE5 Precision Military Fuze Assembly: Knurled Threaded Collar + Striker Housing + Stamped Safety Spoon Lever + Cotter Pin + Dual-Turn Split Pull-Ring!
    function addFuzeAssembly(topY, leverLen = 0.17, radiusOffset = 0.088) {
      g.add(cyl(0.036, 0.044, 0.036, 10, accM, 0, topY + 0.018, 0));
      g.add(cyl(0.041, 0.041, 0.008, 10, steelM, 0, topY + 0.032, 0));
      g.add(bevelBox(0.056, 0.038, 0.046, darkM, 0, topY + 0.052, 0, 0.005));
      g.add(bevelBox(0.068, 0.012, 0.032, steelM, 0.036, topY + 0.066, 0, 0.002));
      // Hinge pin & stamped ribbed safety spoon lever
      g.add(cyl(0.0055, 0.0055, 0.038, 8, steelM, 0.062, topY + 0.062, 0, Math.PI / 2));
      const spoonArm = bevelBox(0.012, leverLen, 0.030, steelM, radiusOffset, topY + 0.052 - leverLen * 0.48, 0, 0.0025);
      spoonArm.rotation.z = 0.14;
      g.add(spoonArm);
      const spoonRib = bevelBox(0.005, leverLen * 0.72, 0.012, darkM, radiusOffset + 0.006, topY + 0.052 - leverLen * 0.46, 0, 0.001);
      spoonRib.rotation.z = 0.14;
      g.add(spoonRib);
      // Safety cotter pin + dual-turn split spring pull-ring
      g.add(cyl(0.0045, 0.0045, 0.046, 8, steelM, -0.036, topY + 0.052, 0, 0, 0, Math.PI / 2));
      g.add(sphere(0.0065, steelM, 0.030, topY + 0.052, 0));
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0044, 6, 14), steelM);
      ringA.position.set(-0.075, topY + 0.050, 0.0022);
      ringA.rotation.set(0.18, 0.25, 0);
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0040, 6, 14), steelM);
      ringB.position.set(-0.075, topY + 0.050, -0.0022);
      ringB.rotation.set(-0.12, 0.28, 0);
      const ticks = dial(g,steelM,0.046,12,0.004,0.012,0.005,2);
      ticks.position.y = topY + 0.008;
      const grid = dial(g,darkM,radiusOffset*0.88,10,0.009,0.013,0.046,1);
      grid.position.y = topY-0.042;
      g.add(ringA, ringB);
    }

    const isFlash = gType === 'flash', isSmoke = gType === 'smoke';
    const countdown = dial(g,glowM,isSmoke ? 0.101 : 0.119,isFlash ? 10 : 16,0.012,0.012,0.009,2);
    countdown.position.y = isSmoke ? 0.05 : -0.036;
    countdown.name = 'countdownRing';
    const started = performance.now();
    const duration = gType === 'frag' ? 5000 : sk.behavior === 'drone' ? 1350 : isFlash ? 1250 : 1150;
    countdown.onBeforeRender = () => {
      if (g.parent && g.parent.name === 'itemBody') return;
      const remaining = Math.max(0,1-(performance.now()-started)/duration);
      const count = countdown.geometry.index.count;
      countdown.geometry.setDrawRange(0,36*Math.ceil(count*remaining/36));
    };
    if (gType === 'frag') {
      if (sk.shape === 'duck') {
        // 🐤 TACTICAL CYBER BOMB DUCK (Wearing mini helmet & glowing NVG visor!)
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), bodyM)); // duck body
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 12), bodyM);
        head.position.set(0, 0.105, 0.035);
        g.add(head);
        g.add(bevelBox(0.044, 0.022, 0.048, glowM, 0, 0.095, 0.10, 0.006)); // orange beak
        // Mini tactical helmet + glowing NVG eyes
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.069, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), accM);
        helm.position.set(0, 0.112, 0.034);
        g.add(helm);
        g.add(sphere(0.013, mat(0x00ff9d, 0x00ff9d, 0.1, 0.1), -0.024, 0.118, 0.092));
        g.add(sphere(0.013, mat(0x00ff9d, 0x00ff9d, 0.1, 0.1), 0.024, 0.118, 0.092));
        g.add(bevelBox(0.11, 0.04, 0.09, accM, 0, 0, -0.04, 0.01)); // tactical vest + tail
        

    return g;
      } else if (sk.shape === 'shuriken') {
        // 🌀 QUANTUM 4-BLADE SHURIKEN GRENADE
        g.add(cyl(0.042, 0.042, 0.026, 14, darkM, 0, 0, 0, Math.PI / 2));
        g.add(new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 20), glowM));
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          const bGrp = new THREE.Group();
          bGrp.rotation.z = ang;
          bGrp.add(bevelBox(0.036, 0.13, 0.012, steelM, 0.012, 0.095, 0, 0.002));
          bGrp.add(bevelBox(0.010, 0.12, 0.015, glowM, 0.030, 0.095, 0, 0.001));
          g.add(bGrp);
        }
        

    return g;
      } else if (sk.shape === 'cube') {
        // 🤖 HEAVY ARMORED ASSAULT SPIDER-BOT (Distinct angular dorsal armor, twin glowing optics, mandible pincers & dual rear exhausts)
        g.add(cyl(0.098, 0.082, 0.088, 6, bodyM, 0, 0.015, 0));
        g.add(bevelBox(0.148, 0.056, 0.142, accM, 0, -0.022, 0, 0.010));
        g.add(bevelBox(0.105, 0.028, 0.095, darkM, 0, 0.068, -0.008, 0.006));
        // Twin glowing optics + front mandible pincers
        [-0.032, 0.032].forEach(ex => {
          g.add(sphere(0.016, glowM, ex, 0.026, 0.088));
          const pincer = bevelBox(0.016, 0.016, 0.065, steelM, ex * 1.35, -0.025, 0.098, 0.003);
          pincer.rotation.y = -ex * 6.5;
          g.add(pincer);
        });
        // Dual swept blade antennae + twin rear mini exhausts
        [-0.044, 0.044].forEach(ax => {
          const fin = bevelBox(0.010, 0.095, 0.028, accM, ax, 0.108, -0.035, 0.002);
          fin.rotation.set(-0.35, 0, -ax * 3.5);
          g.add(fin);
          g.add(cyl(0.016, 0.020, 0.045, 8, darkM, ax * 0.9, 0.025, -0.082, -Math.PI / 2.2));
        });
        // 4 heavy spiked mechanical assault legs
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
          const legG = new THREE.Group();
          legG.rotation.y = ang;
          const upper = bevelBox(0.028, 0.028, 0.102, accM, 0, -0.008, 0.102, 0.005);
          upper.rotation.x = -0.40;
          const knee = bevelBox(0.028, 0.034, 0.028, glowM, 0, 0.018, 0.146, 0.005);
          knee.rotation.x = Math.PI / 4;
          const lower = bevelBox(0.022, 0.118, 0.022, darkM, 0, -0.048, 0.168, 0.003);
          lower.rotation.x = 0.28;
          legG.add(upper, knee, lower);
          g.add(legG);
        }
        

    return g;
      } else if (sk.shape === 'orb') {
        // 🤖 MINI TACTICAL SPIDER-BOT GRENADE (4 jointed mechanical legs + armored head + glowing cyclops visor eye + top antenna!)
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), bodyM));
        g.add(bevelBox(0.135, 0.048, 0.135, accM, 0, -0.015, 0, 0.008)); // armored chassis waist
        g.add(bevelBox(0.088, 0.034, 0.032, darkM, 0, 0.022, 0.078, 0.006)); // visor housing
        g.add(bevelBox(0.068, 0.018, 0.016, glowM, 0, 0.022, 0.092, 0.003)); // glowing robot eye!
        g.add(cyl(0.005, 0.005, 0.085, 8, steelM, 0.035, 0.115, -0.02));     // antenna mast
        g.add(sphere(0.013, glowM, 0.035, 0.16, -0.02));                    // blinking antenna tip
        // 4 articulated mechanical spider legs!
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
          const legG = new THREE.Group();
          legG.rotation.y = ang;
          const upper = bevelBox(0.022, 0.022, 0.095, accM, 0, -0.01, 0.095, 0.004);
          upper.rotation.x = -0.35;
          const knee = sphere(0.015, glowM, 0, 0.008, 0.138);
          const lower = bevelBox(0.018, 0.105, 0.018, darkM, 0, -0.045, 0.155, 0.003);
          lower.rotation.x = 0.22;
          legG.add(upper, knee, lower);
          g.add(legG);
        }
        

    return g;
      } else if (sk.shape === 'hex') {
        g.add(cyl(0.088, 0.088, 0.17, 8, bodyM, 0, 0, 0));
        g.add(cyl(0.062, 0.088, 0.042, 8, accM, 0, 0.105, 0));
        g.add(cyl(0.088, 0.062, 0.042, 8, accM, 0, -0.105, 0));
        for (let r = -1; r <= 1; r++) {
          g.add(cyl(0.095, 0.095, 0.020, 8, r === 0 ? glowM : accM, 0, r * 0.048, 0));
        }
        addFuzeAssembly(0.122, 0.18, 0.106);
      } else {
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 14), bodyM));
        for (let r = -1; r <= 1; r++) {
          g.add(cyl(0.102 - Math.abs(r) * 0.012, 0.102 - Math.abs(r) * 0.012, 0.018, 14, r === 0 ? glowM : darkM, 0, r * 0.044, 0));
        }
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          g.add(bevelBox(0.012, 0.13, 0.014, accM, Math.cos(ang) * 0.094, 0, Math.sin(ang) * 0.094, 0.002));
        }
        addFuzeAssembly(0.092, 0.16, 0.112);
      }
    } else if (gType === 'flash') {
      if (sk.shape === 'cat') {
        // 🐱 NEON CYBER CAT-HEAD FLASH BOT (Glowing mechanical cat ears + cute glowing cyber eyes!)
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 14), bodyM));
        [-1, 1].forEach(s => {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.075, 4), accM);
          ear.position.set(s * 0.062, 0.096, 0);
          ear.rotation.z = -s * 0.28;
          g.add(ear);
          g.add(sphere(0.018, glowM, s * 0.034, 0.018, 0.084));
        });
        g.add(bevelBox(0.028, 0.012, 0.014, accM, 0, -0.012, 0.090, 0.003));
        

    return g;
      } else if (sk.shape === 'crystal') {
        // 💎 FLOATING STAR-CRYSTAL CLUSTER FLASH
        g.add(cyl(0.055, 0.068, 0.036, 6, darkM, 0, -0.095, 0));
        g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), glowM));
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 5), accM);
          sp.position.set(Math.cos(ang) * 0.052, -0.015, Math.sin(ang) * 0.052);
          sp.rotation.set(Math.sin(ang) * 0.42, 0, -Math.cos(ang) * 0.42);
          g.add(sp);
        }
        

    return g;
      } else if (sk.shape === 'cube') {
        // 🛸 STEALTH DIAMOND VOID-RECON FLASH DRONE (Sleek diamond fuselage, dual-ring prism optic, 4 ducted shrouded rotors & dorsal tail fin)
        const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), bodyM);
        hull.scale.set(1.18, 0.44, 1.42);
        g.add(hull);
        g.add(cyl(0.030, 0.034, 0.038, 12, darkM, 0, 0, 0.095, Math.PI / 2));
        const irisRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 8, 16), glowM);
        irisRing.position.set(0, 0, 0.115);
        g.add(irisRing);
        g.add(sphere(0.016, glowM, 0, 0, 0.112));
        // Dorsal stealth stabilizer fin + rear thruster ring
        g.add(bevelBox(0.010, 0.068, 0.072, accM, 0, 0.052, -0.072, 0.002));
        const rearThruster = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 16), glowM);
        rearThruster.position.set(0, 0, -0.128);
        g.add(rearThruster);
        // 4 X-angled ducted shrouded rotor pods
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
          const arm = bevelBox(0.024, 0.012, 0.105, accM, Math.cos(ang) * 0.085, 0.005, Math.sin(ang) * 0.085, 0.003);
          arm.rotation.y = -ang + Math.PI / 2;
          g.add(arm);
          const shroud = cyl(0.044, 0.044, 0.022, 16, darkM, Math.cos(ang) * 0.132, 0.012, Math.sin(ang) * 0.132);
          g.add(shroud);
          const rGlow = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 8, 16), glowM);
          rGlow.rotation.x = Math.PI / 2;
          rGlow.position.set(Math.cos(ang) * 0.132, 0.024, Math.sin(ang) * 0.132);
          g.add(rGlow);
        }
        

    return g;
      } else if (sk.shape === 'orb') {
        // 🛸 MINI CYBER FLASH-DRONE (Flying mini-robot with front glowing optical lens eye + 4 swept rotor arms!)
        g.add(bevelBox(0.13, 0.075, 0.13, bodyM, 0, 0, 0, 0.014));
        g.add(cyl(0.036, 0.042, 0.032, 14, darkM, 0, 0, 0.07, Math.PI / 2));  // camera lens barrel
        g.add(sphere(0.026, glowM, 0, 0, 0.084));                             // glowing optical flash eye!
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
          const arm = bevelBox(0.020, 0.014, 0.11, accM, Math.cos(ang) * 0.09, 0.015, Math.sin(ang) * 0.09, 0.003);
          arm.rotation.y = -ang + Math.PI / 2;
          g.add(arm);
          const rotor = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.005, 8, 16), glowM);
          rotor.rotation.x = Math.PI / 2;
          rotor.position.set(Math.cos(ang) * 0.135, 0.026, Math.sin(ang) * 0.135);
          g.add(rotor);
        }
        

    return g;
      }
      const bodyH = 0.22;
      const sides = sk.shape === 'hex' ? 6 : (sk.shape === 'cube' ? 4 : 12);
      g.add(cyl(0.072, 0.072, bodyH, sides, bodyM, 0, 0, 0));
      g.add(cyl(0.082, 0.082, 0.032, sides, accM, 0, bodyH / 2 - 0.01, 0));
      g.add(cyl(0.082, 0.082, 0.032, sides, accM, 0, -bodyH / 2 + 0.01, 0));
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const px = Math.cos(ang) * 0.072;
        const pz = Math.sin(ang) * 0.072;
        g.add(cyl(0.014, 0.014, 0.018, 10, darkM, px, 0.042, pz, 0, 0, Math.PI / 2));
        g.add(sphere(0.010, glowM, px * 1.03, 0.042, pz * 1.03));
        g.add(cyl(0.014, 0.014, 0.018, 10, darkM, px, -0.042, pz, 0, 0, Math.PI / 2));
        g.add(sphere(0.010, glowM, px * 1.03, -0.042, pz * 1.03));
      }
      if (sk.shape === 'orb') {
        const corona = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.008, 8, 24), glowM);
        corona.rotation.x = Math.PI / 2;
        g.add(corona);
      } else if (sk.shape === 'cube') {
        const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.007, 8, 20), glowM);
        r1.rotation.set(0.6, 0.4, 0);
        g.add(r1);
      }
      addFuzeAssembly(bodyH / 2 + 0.006, 0.19, 0.095);
    } else if (gType === 'molotov' || gType === 'incendiary' || gType === 'thermite') {
      // 🔥 UE5 THERMITE-PLASMA INCENDIARY CANISTER (Quartz containment chamber + molten orange-red plasma core + 4 external titanium armor struts + piezo igniter & pull-ring!)
      const incH = 0.24;
      const plasmaM = new THREE.MeshStandardMaterial({ color: 0xff3b08, emissive: 0xff4500, emissiveIntensity: 1.85, roughness: 0.14, metalness: 0.15 });
      const glassChamberM = new THREE.MeshStandardMaterial({ color: 0xffa040, transparent: true, opacity: 0.36, roughness: 0.08, metalness: 0.18 });
      g.add(cyl(0.050, 0.050, incH * 0.84, 18, plasmaM, 0, 0, 0));
      g.add(cyl(0.064, 0.064, incH * 0.88, 20, glassChamberM, 0, 0, 0));
      [-1.5, -0.5, 0.5, 1.5].forEach(rk => {
        g.add(cyl(0.072, 0.072, 0.014, 16, darkM, 0, rk * 0.062, 0));
      });
      g.add(cyl(0.074, 0.074, 0.022, 16, accM, 0, incH / 2 - 0.008, 0));
      g.add(cyl(0.074, 0.074, 0.022, 16, accM, 0, -incH / 2 + 0.008, 0));
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const strut = bevelBox(0.014, incH, 0.016, steelM, Math.cos(ang) * 0.069, 0, Math.sin(ang) * 0.069, 0.003);
        strut.rotation.y = -ang;
        g.add(strut);
      }
      addFuzeAssembly(incH / 2 + 0.005, 0.19, 0.092);
    } else {
      const canH = 0.25;
      const stripeM = new THREE.MeshStandardMaterial({ color: sk.smokeColor || glowHex, emissive: sk.smokeColor || glowHex, emissiveIntensity: 0.75, roughness: 0.35 });
      if (sk.shape === 'lantern') {
        // 🏮 CYBER SKY-LANTERN SMOKE EMITTER
        g.add(cyl(0.082, 0.068, 0.18, 6, stripeM, 0, 0, 0));
        g.add(cyl(0.092, 0.092, 0.024, 6, accM, 0, 0.095, 0));
        g.add(cyl(0.076, 0.076, 0.024, 6, accM, 0, -0.095, 0));
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          g.add(bevelBox(0.010, 0.19, 0.010, darkM, Math.cos(ang) * 0.082, 0, Math.sin(ang) * 0.082, 0.001));
        }
        const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 8, 16), accM);
        handleRing.position.set(0, 0.13, 0);
        g.add(handleRing);
        

    return g;
      } else if (sk.shape === 'jelly') {
        // 🪼 DEEP-SEA HOLO JELLYFISH SMOKE DRONE
        const bellM = new THREE.MeshStandardMaterial({ color: sk.accent, emissive: sk.emissive, emissiveIntensity: 0.9, transparent: true, opacity: 0.72, roughness: 0.15 });
        const bell = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), bellM);
        bell.position.y = 0.03;
        g.add(bell);
        g.add(sphere(0.042, stripeM, 0, 0.045, 0));
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          const tent = cyl(0.007, 0.004, 0.16, 6, stripeM, Math.cos(ang) * 0.048, -0.06, Math.sin(ang) * 0.048);
          tent.rotation.set(Math.sin(ang) * 0.18, 0, -Math.cos(ang) * 0.18);
          g.add(tent);
        }
        

    return g;
      } else if (sk.shape === 'cube') {
        // 🤖 HEAVY ECLIPSE SMOKE TROOPER (Boxy armored hexagonal turret, sweeping visor slit, twin triple-barrel smoke mortar pods & tread skirts)
        g.add(bevelBox(0.165, 0.118, 0.155, bodyM, 0, 0.022, 0, 0.014));
        g.add(bevelBox(0.195, 0.056, 0.180, accM, 0, -0.056, 0, 0.010));
        // Thick armored left/right track skirts
        [-0.095, 0.095].forEach(sx => {
          g.add(bevelBox(0.034, 0.058, 0.195, darkM, sx, -0.068, 0, 0.008));
          g.add(bevelBox(0.010, 0.018, 0.155, stripeM, sx * 1.15, -0.068, 0, 0.002));
        });
        // Single sweeping glowing visor slit
        g.add(bevelBox(0.128, 0.030, 0.024, darkM, 0, 0.032, 0.078, 0.005));
        g.add(bevelBox(0.106, 0.012, 0.016, stripeM, 0, 0.032, 0.086, 0.002));
        // Shoulder-mounted twin triple-barrel smoke mortar pods
        [-0.108, 0.108].forEach(px => {
          g.add(bevelBox(0.052, 0.054, 0.095, accM, px, 0.086, -0.008, 0.006));
          [-0.014, 0.014].forEach(ox => {
            g.add(cyl(0.011, 0.011, 0.075, 8, steelM, px + ox, 0.126, -0.018, -0.35));
            g.add(cyl(0.012, 0.012, 0.012, 8, stripeM, px + ox, 0.158, -0.030, -0.35));
          });
        });
        // Dorsal exhaust core vent
        g.add(cyl(0.032, 0.038, 0.036, 8, darkM, 0, 0.094, -0.025));
        g.add(cyl(0.020, 0.020, 0.016, 8, stripeM, 0, 0.114, -0.025));
        

    return g;
      } else if (sk.shape === 'orb') {
        // 🤖 MINI SMOKE HELPER ROBOT (Cute/Tactical round bot with twin glowing LED eyes, antenna & twin side smoke exhaust pipes!)
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 14), bodyM));
        g.add(cyl(0.086, 0.095, 0.065, 16, accM, 0, -0.072, 0));              // lower drive base
        g.add(bevelBox(0.115, 0.044, 0.036, darkM, 0, 0.025, 0.082, 0.008));  // face screen
        g.add(sphere(0.013, stripeM, -0.028, 0.025, 0.098));                  // left glowing LED eye
        g.add(sphere(0.013, stripeM, 0.028, 0.025, 0.098));                   // right glowing LED eye
        g.add(cyl(0.022, 0.022, 0.12, 10, steelM, -0.105, 0.02, -0.01));      // left smoke chimney
        g.add(cyl(0.022, 0.022, 0.12, 10, steelM, 0.105, 0.02, -0.01));       // right smoke chimney
        g.add(cyl(0.026, 0.026, 0.018, 10, stripeM, -0.105, 0.082, -0.01));   // left glowing exhaust
        g.add(cyl(0.026, 0.026, 0.018, 10, stripeM, 0.105, 0.082, -0.01));    // right glowing exhaust
        g.add(cyl(0.005, 0.005, 0.075, 8, steelM, 0, 0.128, 0));              // head antenna
        g.add(sphere(0.012, stripeM, 0, 0.168, 0));
        

    return g;
      }
      if (sk.shape === 'hex') {
        g.add(cyl(0.048, 0.048, canH, 12, bodyM, -0.044, 0, 0));
        g.add(cyl(0.048, 0.048, canH, 12, bodyM, 0.044, 0, 0));
        g.add(bevelBox(0.15, 0.022, 0.095, accM, 0, 0.06, 0, 0.004));
        g.add(bevelBox(0.15, 0.022, 0.095, accM, 0, -0.06, 0, 0.004));
        g.add(cyl(0.051, 0.051, 0.036, 12, stripeM, -0.044, 0, 0));
        g.add(cyl(0.051, 0.051, 0.036, 12, stripeM, 0.044, 0, 0));
      } else {
        g.add(cyl(0.068, 0.068, canH, 16, bodyM, 0, 0, 0));
        g.add(cyl(0.072, 0.072, 0.045, 16, stripeM, 0, 0.025, 0));
        g.add(cyl(0.073, 0.073, 0.018, 16, accM, 0, canH / 2 - 0.008, 0));
        g.add(cyl(0.073, 0.073, 0.018, 16, accM, 0, -canH / 2 + 0.008, 0));
        for (let v = 0; v < 4; v++) {
          const ang = (v / 4) * Math.PI * 2 + 0.4;
          g.add(cyl(0.012, 0.012, 0.010, 8, darkM, Math.cos(ang) * 0.044, canH / 2 + 0.002, Math.sin(ang) * 0.044));
        }
        if (sk.shape === 'cube' || sk.shape === 'orb') {
          for (let f = 0; f < 4; f++) {
            const ang = (f / 4) * Math.PI * 2;
            const fin = bevelBox(0.012, 0.16, 0.024, accM, Math.cos(ang) * 0.076, -0.01, Math.sin(ang) * 0.076, 0.003);
            fin.rotation.y = -ang;
            g.add(fin);
          }
        }
      }
      addFuzeAssembly(canH / 2 + 0.004, 0.20, 0.088);
    }
    

    return g;
  }

  // Distinct 3D Deployed/Detonated Form when thrown grenade triggers!
  function createThrowableDeployedForm(type = 'frag', skinId = 'throw_default') {
    if (skinId === 'throw_default' && type !== 'frag') skinId = type + '_default';
    const sk = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[skinId]) || { emissive: 0x2cf4ff, smokeColor: 0xbfd8ea, shape: 'canister' };
    const col = type === 'flash' ? (sk.fxColor || 0xffffff) : (type === 'smoke' ? (sk.smokeColor || 0x8ad8ff) : (sk.fxColor || sk.emissive || 0xff6a1a));
    const g = new THREE.Group();

    const wave = dial(g,new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.68,depthWrite:false}),
      type === 'smoke' ? 0.54 : 1.27,type === 'flash' ? 12 : 24,0.028,type === 'flash' ? 0.54 : 0.18,0.024,2);
    wave.position.y = 0.08;
    if (type === 'smoke') {
      const landed = createThrowableModel('smoke', skinId);
      landed.getObjectByName('countdownRing').visible = false;
      landed.rotation.z = Math.PI / 2.2;
      landed.scale.setScalar(1.35);
      g.add(landed);
      const vRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.05, 8, 22),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72 })
      );
      vRing.rotation.x = Math.PI / 2;
      vRing.position.y = 0.22;
      g.add(vRing);
      

    return g;
    }

    if (type === 'flash') {
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.7, 0),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 })
      );
      g.add(core);
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(1.15, 0.055, 8, 28),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.88 })
        );
        if (i === 0) r.rotation.x = Math.PI / 2;
        if (i === 1) r.rotation.y = Math.PI / 2;
        g.add(r);
      }
      

      return g;
    }

    if (type === 'molotov' || type === 'incendiary' || type === 'thermite') {
      const fireCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.35, 0.28, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xff4500, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
      );
      fireCore.position.y = 0.14;
      const lavaRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.08, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.90 })
      );
      lavaRing.rotation.x = Math.PI / 2;
      lavaRing.position.y = 0.06;
      g.add(fireCore, lavaRing);
      return g;
    }

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.85, 1),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.82 })
    );
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.075, 8, 28),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92 })
    );
    ring1.rotation.x = Math.PI / 2;
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.05, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.85 })
    );
    ring2.rotation.set(Math.PI / 3, Math.PI / 4, 0);
    g.add(core, ring1, ring2);
    

    return g;
  }

  // ==================== BESPOKE 3D MODELS FOR EVERY ITEM (21 LOOT + ALL GEAR/SUPPLIES) ====================
  // Build 246：物品／遺物整組硬表面化（spinParts 只換幾何與材質屬性，網格參照不變）。
  function createItem3DModel(item) {
    return hardenSurfaceGroup(createItem3DModelRaw(item));
  }

  function createCollectionShowcase(item) {
    const stand = new THREE.Group();
    const armor = new THREE.MeshStandardMaterial({ color: 0x101b2b, roughness: 0.55, metalness: 0.46 });
    const platform = new THREE.MeshStandardMaterial({ color: 0x233145, roughness: 0.49, metalness: 0.49 });
    const stripe = new THREE.MeshBasicMaterial({ color: 0xffbb63 });
    const projection = new THREE.MeshBasicMaterial({
      color: item ? 0x50e9ff : 0x597b90, transparent: true, opacity: item ? 0.76 : 0.34, depthWrite: false
    });
    stand.add(
      cyl(0.70, 0.80, 0.12, 8, armor, 0, 0.06),
      cyl(0.58, 0.65, 0.15, 8, armor, 0, 0.195),
      cyl(0.68, 0.63, 0.025, 8, stripe, 0, 0.279),
      cyl(0.63, 0.68, 0.09, 8, platform, 0, 0.333),
      cyl(0.43, 0.47, 0.028, 24, armor, 0, 0.387)
    );
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.009, 6, 40), projection);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.44;
    stand.add(halo);
    dial(stand, projection, 0.57, 24, 0.012, 0.045, 0.006).position.y = 0.383;

    const exhibit = new THREE.Group();
    exhibit.name = 'collectionExhibit';
    if (item) {
      const model = createItem3DModel(item);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const scale = Math.min(0.88 / Math.max(0.01, Math.hypot(size.x, size.z)), 0.68 / Math.max(0.01, size.y));
      model.scale.multiplyScalar(scale);
      model.position.multiplyScalar(scale).sub(center.multiplyScalar(scale));
      exhibit.position.y = 0.48 + size.y * scale / 2;
      exhibit.rotation.y = -0.35;
      exhibit.add(model);
    }
    stand.add(exhibit);
    return { stand, exhibit };
  }

  const MAGAZINE_PART = Object.freeze({
    mag_std: 'standard', mag_fast: 'fast_pull', mag_ext: 'extended', mag_drum: 'dual_drum', mag_quantum: 'quantum_60_mag'
  });

  function resolveModPart(item) {
    if (!item) return null;
    const id = String(item.attId || item.gearId || item.id || '').toLowerCase().replace(/^(gear_)?att_/, '').replace(/^gear_/, '');
    if (MAGAZINE_PART[id]) return { slot: 'mag', id: MAGAZINE_PART[id], art: id };
    const slots = GameData.ATTACHMENTS || {};
    const slot = Object.keys(slots).find(k => id !== 'none' && slots[k][id]);
    if (slot) return { slot, id };
    if (item.gearType === 'magazine' || item.gearType === 'mag') return { slot: 'mag', id: 'standard' };
    if (item.gearType === 'attachment') return { slot: 'optic', id: 'red_dot' };
    return null;
  }

  // 從實裝槍枝取出該槽位零件，縮放置中後作為道具模型。
  function createModPartModel(part) {
    const holder = new THREE.Group();
    const glb = window.GameGLB?.getRawClone?.('part_' + (part.art || part.id));
    if (glb) holder.add(glb);
    else window.GameGLB?.ensurePartLoaded?.(part.art || part.id);
    const gun = glb ? new THREE.Group() : createWeaponModel('m4a1', 'default', { [part.slot]: part.id });
    gun.children.filter(c => c.userData.modSlot === part.slot).forEach(c => {
      const isBeam = c.isMesh && c.material.transparent && c.geometry.type === 'CylinderGeometry';
      if (!isBeam) holder.add(c);
    });
    const box = new THREE.Box3().setFromObject(holder);
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    const scale = 0.46 / Math.max(size.x, size.y, size.z, 0.01);
    holder.scale.setScalar(scale);
    holder.position.copy(center).multiplyScalar(-scale);
    holder.position.y += 0.26;
    return holder;
  }

  function createItem3DModelRaw(item) {
    const body = new THREE.Group();
    body.name = 'itemBody';
    const spinParts = [];
    const rColors = { common: 0x9aa7b8, uncommon: 0x38d986, rare: 0x38a8ff, epic: 0xb86bff, gold: 0xffd038, red: 0xff3b4e };
    const rCol = rColors[(item && item.rarity) || 'common'] || 0x2cf4ff;
    const rawId = String((item && (item.id || item.gearId || item.unlockWeaponId)) || '').toLowerCase();
    const idStr = String((item && (item.unlockWeaponId || item.gearId || item.id)) || '').toLowerCase();
    const gType = (item && item.gearType) || '';

    const metalDark = mat(0x1b2433, 0x000000, 0.30, 0.82);
    const metalMid = mat(0x3a4b63, 0x000000, 0.26, 0.80);
    const steel = mat(0x8fa3ba, 0x000000, 0.20, 0.90);
    const obsidianMat = mat(0x10141c, 0x000000, 0.24, 0.72);
    const goldMat = mat(0xe6b428, 0x3a2400, 0.18, 0.94);
    const goldRichMat = mat(0xffcf40, 0x4a3000, 0.16, 0.96);
    const copperMat = mat(0xc86d36, 0x000000, 0.26, 0.88);
    const glowMat = (col, op = 1) => new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: 1.05, roughness: 0.16, metalness: 0.25,
      transparent: op < 1, opacity: op
    });
    const glassMat = (col, op = 0.45) => new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: 0.4, roughness: 0.08, metalness: 0.12,
      transparent: true, opacity: op
    });

    function lathe(pts, segs, material, x = 0, y = 0, z = 0) {
      const vecs = pts.map(([r, py]) => new THREE.Vector2(Math.max(0.001, r), py));
      const geo = new THREE.LatheGeometry(vecs, Math.min(segs || 12, 14));
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      return m;
    }

    function wireCage(size, thickness, material, x = 0, y = 0, z = 0) {
      const grp = new THREE.Group();
      const h = size * 0.5;
      [-h, h].forEach(a => {
        [-h, h].forEach(b => {
          grp.add(bevelBox(size + thickness, thickness, thickness, material, 0, a, b, thickness * 0.2));
          grp.add(bevelBox(thickness, size + thickness, thickness, material, a, 0, b, thickness * 0.2));
          grp.add(bevelBox(thickness, thickness, size + thickness, material, a, b, 0, thickness * 0.2));
        });
      });
      grp.position.set(x, y, z);
      return grp;
    }

    if (item && (item.unlockWeaponId || gType === 'weapon')) {
      const wId = item.unlockWeaponId || item.gearId || 'ak47';
      const skId = item.skinId || 'default';
      const wMesh = createWeaponModel(wId, skId, item.mods || {});
      // 槍管沿 -Z、機匣頂朝 +Y；不得繞槍管軸滾轉，否則所有展示面都會變成側躺。
      wMesh.position.y = 0.24;
      wMesh.scale.setScalar(1.3);
      body.add(wMesh);
    } else if (item && (item.unlockArmorId || gType === 'armor' || idStr.includes('armor_'))) {
      const cfg = GameData.ARMORS[item.unlockArmorId || idStr] || {color:rCol,lv:1};
      body.add(bevelBox(0.38,0.43,0.22,metalDark,0,0.28,0,0.035));
      const vest = buildCyberArmorGroup(cfg,0.44,0.46,0.24);
      vest.position.y = 0.30;
      body.add(vest);
    } else if (gType === 'helmet' || idStr.includes('helmet')) {
      const helmet = buildCyberHelmetGroup(GameData.HELMETS[idStr] || {color:rCol,lv:1},0.128);
      helmet.scale.setScalar(1.9);
      helmet.position.y = 0.21;
      body.add(helmet);
    } else if (gType === 'rig' || idStr.includes('rig_')) {
      const rigCfg = (GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[idStr]) || { color: rCol, lv: 2, cols: 6 };
      const rigMesh = buildCyberRigGroup(rigCfg);
      rigMesh.scale.setScalar(1.35);
      rigMesh.position.y = 0.25;
      body.add(rigMesh);
    } else if (gType === 'backpack' || idStr.includes('bag_')) {
      const bag = buildCyberBackpackGroup(GameData.BACKPACKS[idStr],1.5);
      bag.rotation.y = Math.PI;
      bag.position.y = 0.31;
      body.add(bag);
    } else if (gType === 'ammo' || idStr.includes('ammo')) {
      // Lv1-Lv5 差异化弹药箱外形 + 暴露式 CNC 缩口瓶颈穿甲弹
      const lvMatch = idStr.match(/lv([1-5])/);
      const ammoLv = lvMatch ? Number(lvMatch[1]) : 1;
      const caseBodyM = ammoLv >= 4 ? mat(0xc4cdd8, 0x000000, 0.18, 0.94) : goldMat;
      const tipMat = ammoLv === 1 ? copperMat : glowMat(rCol);
      const crateM = mat(0x162230, 0x000000, 0.34, 0.80);
      const cartGeo = new THREE.LatheGeometry([
        [0.020, 0.000], [0.020, 0.010], [0.016, 0.013], [0.019, 0.018],
        [0.018, 0.105], [0.012, 0.125], [0.012, 0.142]
      ].map(([r, py]) => new THREE.Vector2(r, py)), 10);
      const headGeo = new THREE.LatheGeometry([
        [0.0118, 0.140], [0.0105, 0.168], [0.0058, 0.198], [0.0012, 0.218]
      ].map(([r, py]) => new THREE.Vector2(r, py)), 10);
      const addCartridges = (xs, baseY, zPos, stagger = 0) => {
        xs.forEach((rx, ri) => {
          const yB = baseY + (stagger && ri % 2 === 1 ? stagger : 0);
          const cartridge = new THREE.Mesh(cartGeo, caseBodyM);
          cartridge.position.set(rx, yB, zPos);
          cartridge.userData.sharedGeo = true;
          const warhead = new THREE.Mesh(headGeo, tipMat);
          warhead.position.set(rx, yB, zPos);
          warhead.userData.sharedGeo = true;
          body.add(cartridge, warhead);
        });
      };
      if (ammoLv === 1) {
        // Lv1: 轻便斜角聚合物野战弹盒 + 2发露弹
        body.add(bevelBox(0.32, 0.16, 0.20, mat(0x2a333c, 0, 0.45, 0.38), 0, 0.14, 0.02, 0.014));
        body.add(bevelBox(0.34, 0.032, 0.18, mat(0x3b4652, 0, 0.42, 0.40), 0, 0.23, 0.04, 0.006));
        body.add(bevelBox(0.24, 0.018, 0.208, copperMat, 0, 0.14, 0.02, 0.003));
        body.add(bevelBox(0.18, 0.045, 0.09, obsidianMat, 0, 0.15, -0.075, 0.006));
        addCartridges([-0.048, 0.048], 0.175, -0.088);
      } else if (ammoLv === 2) {
        // Lv2: 经典铰链军规铁皮弹药罐 + 单前锁扣 + 顶提手 + 3发露弹
        body.add(bevelBox(0.42, 0.21, 0.25, crateM, 0, 0.16, 0.02, 0.018));
        body.add(bevelBox(0.44, 0.042, 0.22, mat(0x1e2e40, 0, 0.30, 0.84), 0, 0.275, 0.055, 0.008));
        body.add(bevelBox(0.068, 0.078, 0.032, goldRichMat, 0, 0.195, 0.15, 0.006));
        body.add(bevelBox(0.35, 0.028, 0.26, glowMat(rCol), 0, 0.165, 0.02, 0.004));
        [-0.13, 0.13].forEach(bx => body.add(bevelBox(0.022, 0.048, 0.022, steel, bx, 0.315, 0.055, 0.004)));
        body.add(bevelBox(0.28, 0.020, 0.024, steel, 0, 0.342, 0.055, 0.005));
        body.add(bevelBox(0.26, 0.055, 0.11, obsidianMat, 0, 0.18, -0.095, 0.008));
        addCartridges([-0.072, 0, 0.072], 0.205, -0.105, 0.012);
      } else if (ammoLv === 3) {
        // Lv3: 切角装甲双锁扣战术箱 + 侧握把 + 3发错层穿甲弹
        body.add(bevelBox(0.46, 0.22, 0.26, mat(0x1a2638, 0, 0.30, 0.82), 0, 0.16, 0.02, 0.026));
        body.add(bevelBox(0.42, 0.052, 0.23, mat(0x283850, 0, 0.28, 0.86), 0, 0.285, 0.04, 0.012));
        [-0.12, 0.12].forEach(lx => body.add(bevelBox(0.052, 0.072, 0.030, steel, lx, 0.20, 0.155, 0.006)));
        [-0.245, 0.245].forEach(sx => body.add(bevelBox(0.024, 0.085, 0.10, metalMid, sx, 0.17, 0.02, 0.006)));
        body.add(bevelBox(0.40, 0.024, 0.272, glowMat(rCol), 0, 0.16, 0.02, 0.004));
        body.add(bevelBox(0.28, 0.060, 0.115, obsidianMat, 0, 0.18, -0.098, 0.008));
        addCartridges([-0.082, 0, 0.082], 0.205, -0.110, 0.022);
      } else if (ammoLv === 4) {
        // Lv4: 加强筋合金防撞航空箱 + 四角护块 + 双金扣 + 4发重型穿甲弹
        body.add(bevelBox(0.50, 0.24, 0.28, mat(0x1e2432, 0, 0.24, 0.88), 0, 0.17, 0.02, 0.018));
        [-0.22, -0.08, 0.08, 0.22].forEach(rx => body.add(bevelBox(0.024, 0.255, 0.295, steel, rx, 0.17, 0.02, 0.004)));
        [-0.15, 0.15].forEach(lx => body.add(bevelBox(0.056, 0.084, 0.034, goldRichMat, lx, 0.205, 0.172, 0.006)));
        body.add(bevelBox(0.46, 0.026, 0.302, glowMat(rCol), 0, 0.175, 0.02, 0.004));
        body.add(bevelBox(0.36, 0.062, 0.12, obsidianMat, 0, 0.19, -0.105, 0.008));
        addCartridges([-0.12, -0.04, 0.04, 0.12], 0.215, -0.118, 0.016);
      } else {
        // Lv5: 六角密封奇点弹药穹舱 + 双侧发光导轨护翼 + 弧形顶梁 + 5发阶梯穿甲弹
        body.add(bevelBox(0.56, 0.25, 0.30, obsidianMat, 0, 0.175, 0.02, 0.022));
        [-0.295, 0.295].forEach(sx => {
          const wing = bevelBox(0.048, 0.22, 0.32, metalMid, sx, 0.18, 0.02, 0.010);
          wing.rotation.z = sx > 0 ? -0.12 : 0.12;
          body.add(wing);
          body.add(bevelBox(0.016, 0.18, 0.33, glowMat(rCol), sx * 1.04, 0.18, 0.02, 0.004));
        });
        body.add(bevelBox(0.48, 0.036, 0.24, steel, 0, 0.325, 0.04, 0.008));
        body.add(bevelBox(0.44, 0.028, 0.312, glowMat(rCol), 0, 0.175, 0.02, 0.004));
        body.add(bevelBox(0.44, 0.068, 0.125, metalDark, 0, 0.195, -0.115, 0.008));
        addCartridges([-0.16, -0.08, 0, 0.08, 0.16], 0.22, -0.125, 0.020);
      }
    } else if (rawId === 'molotov' || rawId === 'incendiary' || rawId === 'thermite') {
      const thInc = createThrowableModel('molotov', 'throw_default');
      thInc.position.y = 0.24;
      thInc.scale.setScalar(1.65);
      body.add(thInc);
    } else if (resolveModPart(item)) {
      body.add(createModPartModel(resolveModPart(item)));
      body.userData.sideView = true;
    } else if (rawId === 'medkit') {
      body.add(bevelBox(0.40, 0.15, 0.32, mat(0xeaf2fa, 0x000000, 0.28, 0.25), 0, 0.18, 0, 0.028));
      body.add(bevelBox(0.17, 0.028, 0.055, glowMat(0xff2a44), 0, 0.265, 0, 0.006));
      body.add(bevelBox(0.055, 0.028, 0.17, glowMat(0xff2a44), 0, 0.265, 0, 0.006));
      [-0.13, 0.13].forEach(lx => body.add(bevelBox(0.055, 0.045, 0.035, metalDark, lx, 0.18, 0.17, 0.008)));
    } else if (rawId === 'shield_cell') {
      body.add(cyl(0.14, 0.14, 0.34, 6, metalDark, 0, 0.23, 0));
      for (let k = 0; k < 3; k++) {
        body.add(cyl(0.15, 0.15, 0.04, 6, glowMat(0x2cf4ff), 0, 0.14 + k * 0.095, 0));
      }
      body.add(cyl(0.075, 0.105, 0.055, 12, steel, 0, 0.42, 0));
    } else if (rawId === 'frag' || rawId === 'flash' || rawId === 'smoke') {
      const th = createThrowableModel(rawId, rawId === 'frag' ? 'throw_default' : (rawId === 'flash' ? 'flash_default' : 'smoke_default'));
      th.position.y = 0.24;
      th.scale.setScalar(1.65);
      body.add(th);
    } else if (rawId === 'pcb') {
      // 1. 废旧电路板: Multi-chip circuit wafer with gold edge fingers & vertical capacitors
      body.add(bevelBox(0.42, 0.03, 0.32, mat(0x186638, 0x000000, 0.34, 0.38), 0, 0.16, 0, 0.006));
      body.add(bevelBox(0.12, 0.038, 0.12, metalDark, -0.06, 0.188, -0.02, 0.006));
      body.add(bevelBox(0.08, 0.032, 0.08, metalDark, 0.10, 0.184, 0.06, 0.005));
      for (let i = -3; i <= 3; i++) {
        body.add(bevelBox(0.02, 0.034, 0.05, goldMat, i * 0.044, 0.162, 0.145, 0.002));
      }
      body.add(cyl(0.024, 0.024, 0.07, 12, steel, 0.12, 0.205, -0.09));
      body.add(cyl(0.020, 0.020, 0.06, 12, copperMat, -0.15, 0.20, 0.07));
      body.add(bevelBox(0.28, 0.008, 0.015, copperMat, 0, 0.178, -0.1, 0.002));
    } else if (rawId === 'wire') {
      // 2. 铜芯线束: Coiled copper cables bound cleanly with connector housing
      for (let i = 0; i < 3; i++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.155 - i * 0.01, 0.024, 10, 24), copperMat);
        coil.rotation.x = Math.PI / 2 + (i - 1) * 0.12;
        coil.position.y = 0.16 + i * 0.032;
        body.add(coil);
      }
      [-0.145, 0.145].forEach(tx => body.add(bevelBox(0.05, 0.11, 0.07, metalDark, tx, 0.19, 0, 0.01)));
      body.add(bevelBox(0.07, 0.048, 0.10, mat(0x2864b8, 0, 0.35, 0.35), 0.04, 0.195, 0.18, 0.01));
    } else if (rawId === 'battery') {
      // 3. 旧锂电池: Industrial cell pack with twin terminals & emerald charge strip
      body.add(bevelBox(0.24, 0.16, 0.34, mat(0x2a3a4d, 0, 0.32, 0.62), 0, 0.18, 0, 0.024));
      body.add(bevelBox(0.246, 0.164, 0.11, mat(0x269952, 0, 0.32, 0.35), 0, 0.18, -0.02, 0.01));
      body.add(cyl(0.04, 0.04, 0.045, 14, steel, 0, 0.18, -0.19, Math.PI / 2, 0));
      body.add(bevelBox(0.08, 0.02, 0.03, glowMat(0x38ff8c), 0, 0.27, 0.08, 0.004));
    } else if (rawId === 'ration') {
      // 4. 战术压缩粮: Fluted ration canister with brass label band & pull-tab ring
      body.add(cyl(0.165, 0.165, 0.21, 20, mat(0x475939, 0, 0.38, 0.58), 0, 0.17, 0));
      body.add(cyl(0.172, 0.172, 0.032, 20, steel, 0, 0.27, 0));
      body.add(cyl(0.172, 0.172, 0.028, 20, steel, 0, 0.07, 0));
      body.add(cyl(0.17, 0.17, 0.068, 20, mat(0xc98a2e, 0, 0.42, 0.28), 0, 0.17, 0));
      const tab = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 6, 14), steel);
      tab.rotation.x = Math.PI / 2;
      tab.position.set(0.048, 0.292, 0);
      body.add(tab);
    } else if (rawId === 'lens') {
      // 5. 光学瞄具镜片: Precision anodized optical barrel + cyan coated convex lens
      const barrel = cyl(0.175, 0.155, 0.15, 24, metalDark, 0, 0.22, 0, Math.PI / 2.6, 0);
      body.add(barrel);
      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.14, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.44), glassMat(0x2cf4ff, 0.72));
      glass.rotation.x = Math.PI / 2.6;
      glass.position.set(0, 0.258, 0.028);
      body.add(glass);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 24), glowMat(0x38d986));
      trim.rotation.x = Math.PI / 2.6 + Math.PI / 2;
      trim.position.set(0, 0.24, 0.02);
      body.add(trim);
    } else if (rawId === 'capacitor') {
      // 6. 高能电容组: Twin vertical super-capacitor cylinders wired on a copper busbar
      body.add(bevelBox(0.36, 0.05, 0.20, metalDark, 0, 0.09, 0, 0.01));
      [-0.095, 0.095].forEach(cx => {
        body.add(cyl(0.078, 0.078, 0.32, 18, mat(0x1c4b82, 0, 0.24, 0.74), cx, 0.27, 0));
        body.add(cyl(0.083, 0.083, 0.028, 18, glowMat(0x38ffaa), cx, 0.33, 0));
        body.add(cyl(0.024, 0.024, 0.055, 12, copperMat, cx, 0.45, 0));
      });
      body.add(bevelBox(0.23, 0.02, 0.038, copperMat, 0, 0.47, 0, 0.005));
    } else if (rawId === 'med_gel') {
      // 7. 医用纳米凝胶: Pressurized glass bio-ampoule with glowing emerald nanogel
      body.add(cyl(0.09, 0.09, 0.34, 18, glassMat(0x38ff9c, 0.55), 0, 0.25, 0));
      body.add(cyl(0.062, 0.062, 0.24, 16, glowMat(0x28ff88, 0.92), 0, 0.24, 0));
      body.add(cyl(0.104, 0.104, 0.055, 18, mat(0xeef5ff, 0, 0.22, 0.35), 0, 0.43, 0));
      body.add(cyl(0.10, 0.10, 0.048, 18, metalMid, 0, 0.09, 0));
      body.add(cyl(0.022, 0.038, 0.08, 12, steel, 0, 0.50, 0));
    } else if (rawId === 'shield_mod') {
      // 8. 备用护盾芯: Octagonal energy shield core with rotating cyan crystal
      body.add(cyl(0.145, 0.145, 0.30, 8, metalDark, 0, 0.23, 0));
      const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), glowMat(0x2cf4ff));
      inner.position.y = 0.23;
      body.add(inner);
      spinParts.push({ mesh: inner, sy: 2.6 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.015, 8, 22), glowMat(0x38d986));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.23;
      body.add(ring);
    } else if (rawId === 'usb') {
      // 9. 加密数据U盘: Chamfered titanium flash key with USB-C plug & blue status bar
      body.add(bevelBox(0.135, 0.06, 0.30, mat(0x1e2c42, 0, 0.2, 0.86), 0, 0.18, -0.035, 0.014));
      body.add(bevelBox(0.085, 0.04, 0.11, steel, 0, 0.18, 0.155, 0.006));
      body.add(bevelBox(0.075, 0.016, 0.075, glowMat(0x38a8ff), 0, 0.215, -0.055, 0.004));
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 6, 14), steel);
      loop.rotation.x = Math.PI / 2;
      loop.position.set(0, 0.18, -0.205);
      body.add(loop);
    } else if (rawId === 'neural') {
      // 10. 神经接口模块: Synaptic hub with golden contact pins & rotating cyan core
      body.add(cyl(0.165, 0.185, 0.085, 20, metalDark, 0, 0.17, 0));
      const cpu = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), glowMat(0x2cf4ff));
      cpu.position.y = 0.26;
      body.add(cpu);
      spinParts.push({ mesh: cpu, sy: 2.2, sx: 0.8 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const pin = bevelBox(0.02, 0.02, 0.13, goldMat, Math.cos(a) * 0.175, 0.185, Math.sin(a) * 0.175, 0.004);
        pin.rotation.y = -a + Math.PI / 2;
        body.add(pin);
      }
    } else if (rawId === 'scope_dev') {
      // 11. 便携示波器: Rugged handheld oscilloscope with crisp waveform monitor & knobs
      body.add(bevelBox(0.44, 0.21, 0.28, mat(0x263547, 0, 0.32, 0.58), 0, 0.20, 0, 0.024));
      body.add(bevelBox(0.23, 0.02, 0.17, mat(0x071a12, 0x0a3820, 0.15, 0.2), -0.065, 0.31, 0, 0.005));
      body.add(bevelBox(0.19, 0.008, 0.018, glowMat(0x28ff9c), -0.065, 0.322, 0, 0.002));
      [-0.055, 0.055].forEach(kz => body.add(cyl(0.03, 0.03, 0.038, 12, steel, 0.135, 0.32, kz)));
      body.add(cyl(0.016, 0.016, 0.11, 12, goldMat, -0.145, 0.215, -0.17, Math.PI / 2, 0));
    } else if (rawId === 'radar') {
      // 12. 微型雷达阵列: Clean tripod + parabolic scanning dish
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = cyl(0.016, 0.02, 0.25, 10, metalMid, Math.cos(a) * 0.11, 0.12, Math.sin(a) * 0.11, Math.sin(a) * 0.42, -Math.cos(a) * 0.42);
        body.add(leg);
      }
      const dishGrp = new THREE.Group();
      dishGrp.position.y = 0.27;
      const dish = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.38), mat(0xd8e6f5, 0, 0.24, 0.74));
      dish.rotation.x = Math.PI * 0.68;
      dishGrp.add(dish);
      dishGrp.add(cyl(0.013, 0.013, 0.20, 10, glowMat(0x38a8ff), 0, 0.075, 0.11, Math.PI / 3, 0));
      body.add(dishGrp);
      spinParts.push({ mesh: dishGrp, sy: 2.0 });
    } else if (rawId === 'hdd') {
      // 13. 军用加密硬盘
      body.add(bevelBox(0.32, 0.11, 0.42, metalDark, 0, 0.16, 0, 0.024));
      for (let i = -2; i <= 2; i++) {
        body.add(bevelBox(0.25, 0.028, 0.03, steel, 0, 0.225, i * 0.072, 0.004));
      }
      body.add(bevelBox(0.055, 0.024, 0.055, glowMat(0xb86bff), 0.09, 0.225, 0.15, 0.005));
      body.add(bevelBox(0.34, 0.12, 0.065, mat(0x4a2078, 0, 0.36, 0.42), 0, 0.16, -0.18, 0.014));
    } else if (rawId === 'cyber_eye') {
      // 14. 赛博义眼原型 (Remodeled): Brushed titanium ocular sphere + multi-ring iris + posterior socket & optic nerves
      const eyeGrp = new THREE.Group();
      eyeGrp.position.y = 0.28;
      eyeGrp.add(sphere(0.175, mat(0xdde6f2, 0, 0.18, 0.85), 0, 0, 0));
      eyeGrp.add(cyl(0.14, 0.12, 0.08, 20, metalDark, 0, 0, -0.12, Math.PI / 2, 0));
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 10, 24), steel);
      bezel.position.z = 0.14;
      eyeGrp.add(bezel);
      const iris = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.018, 10, 24), glowMat(0xb86bff));
      iris.position.z = 0.156;
      eyeGrp.add(iris);
      eyeGrp.add(cyl(0.044, 0.044, 0.026, 18, glowMat(0x2cf4ff), 0, 0, 0.168, Math.PI / 2, 0));
      eyeGrp.add(sphere(0.092, glassMat(0xa0f0ff, 0.36), 0, 0, 0.135));
      for (let i = 0; i < 3; i++) {
        eyeGrp.add(cyl(0.012, 0.009, 0.18, 10, copperMat, (i - 1) * 0.048, -0.015, -0.22, Math.PI / 2 + (i - 1) * 0.14, 0));
      }
      body.add(eyeGrp);
      spinParts.push({ mesh: eyeGrp, sy: 1.4 });
    } else if (rawId === 'gpu') {
      // 15. 算力显卡阵列: Dual-fan turbine GPU with copper heatpipe & RGB strip
      body.add(bevelBox(0.54, 0.105, 0.25, metalDark, 0, 0.18, 0, 0.02));
      body.add(bevelBox(0.49, 0.02, 0.026, glowMat(0xb86bff), 0, 0.236, 0.11, 0.005));
      body.add(bevelBox(0.44, 0.018, 0.036, goldMat, 0, 0.124, -0.13, 0.004));
      [-0.135, 0.135].forEach(fx => {
        const fan = new THREE.Group();
        fan.position.set(fx, 0.236, -0.01);
        const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.012, 8, 20), steel);
        shroud.rotation.x = Math.PI / 2;
        fan.add(shroud);
        for (let b = 0; b < 5; b++) {
          const bl = bevelBox(0.072, 0.009, 0.02, metalMid, 0, 0, 0, 0.003);
          bl.rotation.y = (b / 5) * Math.PI * 2;
          fan.add(bl);
        }
        fan.add(cyl(0.024, 0.024, 0.018, 12, glowMat(0x2cf4ff), 0, 0.005, 0));
        body.add(fan);
        spinParts.push({ mesh: fan, sy: 8.5 });
      });
    } else if (rawId === 'gyro') {
      // 16. 量子陀螺仪: Triple spinning gimbal rings orbiting a violet crystal core
      const gCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), glowMat(0xd070ff));
      gCore.position.y = 0.30;
      body.add(gCore);
      spinParts.push({ mesh: gCore, sy: 3.2, sx: 1.8 });
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.015, 8, 24), goldMat);
      r1.position.y = 0.30;
      body.add(r1);
      spinParts.push({ mesh: r1, sx: 2.5, sy: 1.4 });
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.014, 8, 28), glowMat(0xb86bff));
      r2.position.y = 0.30;
      body.add(r2);
      spinParts.push({ mesh: r2, sy: -2.8, sz: 1.9 });
      body.add(cyl(0.135, 0.175, 0.05, 18, metalDark, 0, 0.065, 0));
    } else if (rawId === 'gold_chip') {
      // 17. 黄金协议芯片
      body.add(bevelBox(0.32, 0.06, 0.32, goldMat, 0, 0.20, 0, 0.015));
      body.add(bevelBox(0.18, 0.072, 0.18, obsidianMat, 0, 0.205, 0, 0.01));
      body.add(bevelBox(0.095, 0.08, 0.095, glowMat(0xffe066), 0, 0.21, 0, 0.008));
      for (let i = -2; i <= 2; i++) {
        body.add(bevelBox(0.022, 0.028, 0.38, goldMat, i * 0.055, 0.19, 0, 0.003));
        body.add(bevelBox(0.38, 0.028, 0.022, goldMat, 0, 0.19, i * 0.055, 0.003));
      }
    } else if (rawId === 'blueprint') {
      // 18. 零号机密蓝图: Gilded tactical cylinder scroll + unfurled cyan blueprint sheet
      body.add(cyl(0.072, 0.072, 0.46, 20, mat(0x163868, 0x0a254d, 0.26, 0.45), 0, 0.20, 0, 0, Math.PI / 2));
      [-0.23, 0.23].forEach(ex => body.add(cyl(0.084, 0.084, 0.042, 20, goldMat, ex, 0.20, 0, 0, Math.PI / 2)));
      body.add(bevelBox(0.34, 0.008, 0.22, glowMat(0x2cf4ff, 0.70), 0, 0.15, 0.14, 0.002));
      body.add(bevelBox(0.28, 0.012, 0.024, glowMat(0xffd038), 0, 0.156, 0.14, 0.002));
    } else if (rawId === 'fusion_core') {
      // 19. 聚变微型反应核: Armored reactor vessel with golden containment ribs & plasma sphere
      body.add(cyl(0.175, 0.195, 0.075, 20, metalDark, 0, 0.10, 0));
      body.add(cyl(0.175, 0.175, 0.075, 20, metalDark, 0, 0.44, 0));
      body.add(cyl(0.135, 0.135, 0.29, 20, glassMat(0xffaa22, 0.52), 0, 0.27, 0));
      const plasma = new THREE.Mesh(new THREE.OctahedronGeometry(0.10, 1), glowMat(0xffe066));
      plasma.position.y = 0.27;
      body.add(plasma);
      spinParts.push({ mesh: plasma, sy: 4.0, sx: 1.5 });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        body.add(bevelBox(0.038, 0.37, 0.048, goldMat, Math.cos(a) * 0.16, 0.27, Math.sin(a) * 0.16, 0.006));
      }
      const valve = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.014, 8, 18), goldMat);
      valve.rotation.x = Math.PI / 2;
      valve.position.y = 0.505;
      body.add(valve);
    } else if (rawId === 'skynet_matrix') {
      // 20. 渊网中枢矩阵 (Deluxe Remodel): 阶梯黑金基座 + 四爪托架 + 12棱钛金超立方 + 黑曜正十二面体核心 + 双轴全息数据环
      body.add(cyl(0.19, 0.22, 0.048, 6, obsidianMat, 0, 0.068, 0));
      body.add(cyl(0.15, 0.175, 0.024, 6, goldRichMat, 0, 0.102, 0));
      for (let c = 0; c < 4; c++) {
        const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
        const claw = bevelBox(0.022, 0.11, 0.028, goldMat, Math.cos(a) * 0.145, 0.15, Math.sin(a) * 0.145, 0.004);
        claw.rotation.set(Math.sin(a) * 0.25, -a, -Math.cos(a) * 0.25);
        body.add(claw);
      }
      const frame = wireCage(0.28, 0.016, steel, 0, 0.34, 0);
      [-0.14, 0.14].forEach(cx => [-0.14, 0.14].forEach(cy => [-0.14, 0.14].forEach(cz => {
        frame.add(sphere(0.020, glowMat(0xff2a44), cx, cy, cz));
        frame.add(sphere(0.011, goldRichMat, cx * 0.92, cy * 0.92, cz * 0.92));
      })));
      body.add(frame);
      spinParts.push({ mesh: frame, sx: 0.75, sy: 1.45 });
      const monolith = new THREE.Mesh(new THREE.DodecahedronGeometry(0.115, 0), mat(0x16070c, 0x450816, 0.12, 0.94));
      monolith.position.y = 0.34;
      const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.008, 8, 24), glowMat(0xff3b5c));
      const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.008, 8, 24), goldRichMat);
      band2.rotation.x = Math.PI / 2;
      monolith.add(band1, band2);
      body.add(monolith);
      spinParts.push({ mesh: monolith, sx: -1.3, sy: -2.2 });
      const scanRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.007, 8, 36), glowMat(0xff4d6d, 0.88));
      scanRing.position.y = 0.34;
      scanRing.rotation.x = Math.PI / 2 + 0.35;
      body.add(scanRing);
      spinParts.push({ mesh: scanRing, sy: 2.8, sz: 0.9 });
    } else if (rawId === 'star_heart') {
      // 21. 源初协议·星核 (Deluxe Remodel): 三阶黑金祭坛 + 四爪鎏金托 + 透明晶罩 + 切面红宝石星核 + 三层星蚀光环
      body.add(cyl(0.19, 0.225, 0.052, 6, obsidianMat, 0, 0.072, 0));
      body.add(cyl(0.15, 0.18, 0.030, 6, goldRichMat, 0, 0.112, 0));
      body.add(cyl(0.11, 0.135, 0.022, 6, obsidianMat, 0, 0.138, 0));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const prong = bevelBox(0.020, 0.14, 0.026, goldRichMat, Math.cos(a) * 0.125, 0.20, Math.sin(a) * 0.125, 0.005);
        prong.rotation.z = Math.cos(a) * 0.32;
        prong.rotation.x = -Math.sin(a) * 0.32;
        body.add(prong);
      }
      const shell = new THREE.Mesh(new THREE.OctahedronGeometry(0.185, 1), glassMat(0xff5c7c, 0.24));
      shell.scale.set(1, 1.28, 1);
      shell.position.y = 0.37;
      body.add(shell);
      const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.132, 0), new THREE.MeshStandardMaterial({
        color: 0xff2248, emissive: 0xff163a, emissiveIntensity: 1.45, roughness: 0.06, metalness: 0.42
      }));
      heart.scale.set(1, 1.42, 1);
      heart.position.y = 0.37;
      const innerSpark = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), glowMat(0xfff0d4));
      heart.add(innerSpark);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.011, 10, 28), goldRichMat);
      collar.rotation.x = Math.PI / 2;
      heart.add(collar);
      body.add(heart);
      spinParts.push({ mesh: heart, sy: 2.4 });
      const eRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.013, 10, 36), goldRichMat);
      eRing1.position.y = 0.37; eRing1.rotation.set(0.55, 0.2, 0);
      body.add(eRing1); spinParts.push({ mesh: eRing1, sx: 1.6, sy: 2.9 });
      const eRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.010, 10, 36), glowMat(0xff3b5c));
      eRing2.position.y = 0.37; eRing2.rotation.set(-0.62, -0.35, 0);
      body.add(eRing2); spinParts.push({ mesh: eRing2, sx: -1.9, sy: -2.6 });
      const eRing3 = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.006, 8, 36), glowMat(0xffd038, 0.85));
      eRing3.position.y = 0.37; eRing3.rotation.set(1.1, 0.4, 0.3);
      body.add(eRing3); spinParts.push({ mesh: eRing3, sy: 2.2, sz: -1.8 });
    } else if (rawId === 'bolts') {
      body.add(bevelBox(0.32, 0.08, 0.24, metalDark, 0, 0.14, 0, 0.012));
      [[-0.08, -0.05], [0.08, -0.05], [-0.08, 0.05], [0.08, 0.05]].forEach(([bx, bz]) => {
        body.add(cyl(0.022, 0.022, 0.09, 6, steel, bx, 0.21, bz));
        body.add(cyl(0.034, 0.034, 0.024, 6, steel, bx, 0.25, bz));
      });
    } else if (rawId === 'tape') {
      const outer = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.058, 12, 24), mat(0x2d3748, 0, 0.52, 0.28));
      outer.rotation.x = Math.PI / 2; outer.position.y = 0.16;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.11, 18, 1, true), mat(0xa88a5e, 0, 0.7, 0.1));
      core.position.y = 0.16;
      body.add(outer, core);
    } else if (rawId === 'radio') {
      body.add(bevelBox(0.18, 0.34, 0.10, metalDark, 0, 0.24, 0, 0.018));
      body.add(cyl(0.012, 0.018, 0.26, 8, metalMid, 0.055, 0.52, 0));
      body.add(bevelBox(0.13, 0.10, 0.016, mat(0x0b2418, 0x0f4028, 0.2, 0.2), 0, 0.31, 0.052, 0.004));
      body.add(bevelBox(0.12, 0.09, 0.012, steel, 0, 0.18, 0.052, 0.003));
      body.add(sphere(0.016, glowMat(0x38ff8c), -0.05, 0.38, 0.052));
    } else if (rawId === 'powerbank') {
      body.add(bevelBox(0.22, 0.075, 0.34, metalMid, 0, 0.17, 0, 0.018));
      for (let i = 0; i < 4; i++) body.add(bevelBox(0.032, 0.015, 0.032, glowMat(0x2cf4ff), -0.06 + i * 0.04, 0.212, 0.09, 0.003));
    } else if (rawId === 'fuel_cell') {
      body.add(cyl(0.13, 0.13, 0.36, 16, mat(0x2d4a3e, 0, 0.35, 0.65), 0, 0.25, 0));
      body.add(cyl(0.136, 0.136, 0.07, 16, mat(0xff8c1a, 0, 0.4, 0.3), 0, 0.26, 0));
      body.add(cyl(0.055, 0.08, 0.06, 12, steel, 0, 0.45, 0));
      body.add(cyl(0.045, 0.045, 0.02, 12, glowMat(0x38ffaa), 0, 0.34, 0.13, Math.PI / 2, 0));
    } else if (rawId === 'drone_core') {
      body.add(bevelBox(0.18, 0.07, 0.18, metalDark, 0, 0.22, 0, 0.016));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const arm = bevelBox(0.03, 0.022, 0.18, steel, Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12, 0.004);
        arm.rotation.y = -a + Math.PI / 2;
        body.add(arm);
        const rot = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 6, 16), glowMat(0x38a8ff));
        rot.rotation.x = Math.PI / 2; rot.position.set(Math.cos(a) * 0.19, 0.24, Math.sin(a) * 0.19);
        body.add(rot); spinParts.push({ mesh: rot, sz: 9.0 });
      }
    } else if (rawId === 'thermo_cam') {
      body.add(bevelBox(0.36, 0.16, 0.22, metalDark, 0, 0.22, 0, 0.025));
      body.add(cyl(0.068, 0.068, 0.12, 16, steel, -0.08, 0.22, 0.14, Math.PI / 2, 0));
      body.add(cyl(0.055, 0.055, 0.02, 16, glowMat(0xff922b), -0.08, 0.22, 0.20, Math.PI / 2, 0));
      body.add(cyl(0.042, 0.042, 0.09, 14, steel, 0.09, 0.22, 0.13, Math.PI / 2, 0));
      body.add(cyl(0.032, 0.032, 0.02, 14, glowMat(0x2cf4ff), 0.09, 0.22, 0.18, Math.PI / 2, 0));
    } else if (rawId === 'gold_watch') {
      // 29. 星轨机械腕表 (Remodeled): Machined chronograph dial, gold notched bezel, hands, crown & leather watch cushion
      body.add(bevelBox(0.24, 0.11, 0.26, mat(0x1b1510, 0, 0.65, 0.15), 0, 0.16, 0, 0.04));
      body.add(bevelBox(0.12, 0.025, 0.34, mat(0x2a1c12, 0, 0.55, 0.2), 0, 0.215, 0, 0.01));
      body.add(cyl(0.115, 0.115, 0.042, 24, goldRichMat, 0, 0.255, 0));
      body.add(cyl(0.095, 0.095, 0.045, 24, mat(0x091628, 0x051428, 0.14, 0.45), 0, 0.257, 0));
      body.add(cyl(0.02, 0.02, 0.026, 12, goldMat, 0.125, 0.255, 0, 0, Math.PI / 2));
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        body.add(bevelBox(0.008, 0.01, 0.018, goldRichMat, Math.sin(a) * 0.075, 0.28, Math.cos(a) * 0.075, 0.001));
      }
      const handH = bevelBox(0.012, 0.008, 0.05, glowMat(0x38d9ff), 0.018, 0.284, 0.01, 0.001);
      handH.rotation.y = 0.9;
      const handM = bevelBox(0.009, 0.008, 0.068, goldRichMat, -0.015, 0.285, -0.02, 0.001);
      handM.rotation.y = -0.45;
      body.add(handH, handM);
    } else if (rawId === 'plasma_coil') {
      body.add(cyl(0.075, 0.075, 0.42, 16, glassMat(0x2cf4ff, 0.55), 0, 0.22, 0, 0, Math.PI / 2));
      for (let i = -3; i <= 3; i++) {
        const cRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 8, 20), copperMat);
        cRing.rotation.y = Math.PI / 2; cRing.position.set(i * 0.052, 0.22, 0);
        body.add(cRing);
      }
      body.add(cyl(0.04, 0.04, 0.46, 12, glowMat(0x2cf4ff), 0, 0.22, 0, 0, Math.PI / 2));
    } else if (rawId === 'laptop') {
      body.add(bevelBox(0.42, 0.042, 0.30, metalDark, 0, 0.12, 0.02, 0.008));
      body.add(bevelBox(0.34, 0.012, 0.18, metalMid, 0, 0.145, 0.04, 0.003));
      const lid = new THREE.Group();
      lid.position.set(0, 0.14, -0.12);
      lid.rotation.x = -0.35;
      lid.add(bevelBox(0.42, 0.28, 0.025, metalDark, 0, 0.14, 0, 0.008));
      lid.add(bevelBox(0.36, 0.22, 0.008, glowMat(0xb86bff, 0.88), 0, 0.14, 0.014, 0.002));
      body.add(lid);
    } else if (rawId === 'gold_bar') {
      // 32. 高纯度星金锭 (Remodeled): True tapered trapezoidal cast 24K bullion ingot + dark purity recess plate
      const barBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 0.12, 4, 1), goldRichMat);
      barBase.rotation.y = Math.PI / 4;
      barBase.scale.set(1.55, 1, 0.78);
      barBase.position.y = 0.16;
      body.add(barBase);
      body.add(bevelBox(0.22, 0.015, 0.09, goldMat, 0, 0.222, 0, 0.004));
      body.add(bevelBox(0.14, 0.018, 0.055, obsidianMat, 0, 0.224, 0, 0.003));
      body.add(bevelBox(0.10, 0.020, 0.02, glowMat(0xffe066), 0, 0.226, 0, 0.002));
    } else if (rawId === 'cryo_flask') {
      body.add(cyl(0.13, 0.15, 0.07, 16, metalDark, 0, 0.10, 0));
      body.add(cyl(0.13, 0.13, 0.07, 16, metalDark, 0, 0.44, 0));
      body.add(cyl(0.11, 0.11, 0.28, 16, glassMat(0xc066ff, 0.48), 0, 0.27, 0));
      const dust = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 1), glowMat(0xd475ff));
      dust.position.y = 0.27; body.add(dust); spinParts.push({ mesh: dust, sy: 3.5, sx: 1.2 });
    } else if (rawId === 'server_blade') {
      body.add(bevelBox(0.58, 0.095, 0.26, metalDark, 0, 0.17, 0, 0.014));
      body.add(bevelBox(0.54, 0.02, 0.04, steel, 0, 0.17, 0.132, 0.004));
      for (let i = 0; i < 6; i++) body.add(bevelBox(0.035, 0.018, 0.016, glowMat(i % 2 === 0 ? 0x2cf4ff : 0xb86bff), -0.20 + i * 0.08, 0.17, 0.145, 0.002));
    } else if (rawId === 'wine_bottle') {
      // 35. 星际典藏陈酿 (Remodeled): Smooth LatheGeometry luxury crystal decanter + gold crest collar + luminous amber vintage
      const bottleShell = lathe([
        [0.01, 0.04], [0.115, 0.04], [0.128, 0.09], [0.125, 0.26],
        [0.105, 0.32], [0.048, 0.37], [0.042, 0.49], [0.052, 0.51],
        [0.052, 0.53], [0.01, 0.53]
      ], 26, glassMat(0xffaa22, 0.62), 0, 0.02, 0);
      body.add(bottleShell);
      const innerWine = cyl(0.10, 0.105, 0.22, 20, glowMat(0xff9914, 0.85), 0, 0.19, 0);
      body.add(innerWine);
      body.add(cyl(0.128, 0.128, 0.085, 24, goldRichMat, 0, 0.21, 0));
      body.add(cyl(0.046, 0.046, 0.09, 18, goldMat, 0, 0.47, 0));
      body.add(bevelBox(0.06, 0.06, 0.02, glowMat(0xffe066), 0, 0.21, 0.124, 0.004));
    } else if (rawId === 'gold_lion') {
      // 36. 鎏金星狮雕像 (Remodeled): Sculpted heraldic cyber-lion statue with arched haunches, chest, front paws, layered mane & glowing eyes!
      body.add(bevelBox(0.38, 0.055, 0.24, obsidianMat, 0, 0.07, 0, 0.012));
      body.add(bevelBox(0.33, 0.022, 0.20, goldMat, 0, 0.105, 0, 0.008));
      // Seated rear haunches + arched chest torso
      body.add(bevelBox(0.16, 0.12, 0.14, goldMat, -0.07, 0.175, 0, 0.032));
      const chest = bevelBox(0.15, 0.19, 0.15, goldRichMat, 0.04, 0.225, 0, 0.032);
      chest.rotation.z = -0.35;
      body.add(chest);
      // Front muscular legs & planted paws
      [-0.048, 0.048].forEach(lz => {
        body.add(cyl(0.024, 0.020, 0.13, 12, goldMat, 0.095, 0.175, lz, 0, -0.15));
        body.add(bevelBox(0.052, 0.025, 0.036, goldRichMat, 0.118, 0.122, lz, 0.008));
      });
      // Sculpted layered golden mane & chiseled lion head/snout/ears
      const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.096, 1), goldMat);
      mane.scale.set(0.88, 1.08, 1.05);
      mane.position.set(0.085, 0.345, 0);
      body.add(mane);
      for (let m = 0; m < 8; m++) {
        const ma = (m / 8) * Math.PI * 2;
        const spike = cyl(0.004, 0.026, 0.06, 6, goldRichMat, 0.075, 0.345 + Math.cos(ma) * 0.09, Math.sin(ma) * 0.09, ma, -0.3);
        body.add(spike);
      }
      body.add(bevelBox(0.09, 0.078, 0.082, goldRichMat, 0.125, 0.35, 0, 0.022));
      body.add(bevelBox(0.06, 0.046, 0.058, goldMat, 0.168, 0.335, 0, 0.015));
      [-0.036, 0.036].forEach(ez => {
        body.add(cyl(0.004, 0.018, 0.035, 6, goldRichMat, 0.115, 0.40, ez));
        body.add(sphere(0.012, glowMat(0x2cf4ff), 0.165, 0.365, ez * 0.68));
      });
      // Curved tail wrapping over plinth
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 16, Math.PI * 1.15), goldMat);
      tail.position.set(-0.15, 0.21, 0);
      tail.rotation.z = Math.PI * 0.65;
      body.add(tail);
    } else if (rawId === 'quantum_cpu') {
      body.add(bevelBox(0.36, 0.055, 0.36, goldMat, 0, 0.14, 0, 0.016));
      body.add(bevelBox(0.26, 0.068, 0.26, metalDark, 0, 0.145, 0, 0.012));
      const qCrys = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat(0xffe066));
      qCrys.position.y = 0.32; body.add(qCrys); spinParts.push({ mesh: qCrys, sy: 3.4, sx: 1.2 });
      const qRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.014, 8, 24), goldMat);
      qRing.rotation.x = Math.PI / 2; qRing.position.y = 0.30; body.add(qRing); spinParts.push({ mesh: qRing, sz: 2.5 });
    } else if (rawId === 'eclipse_crown') {
      // 38. 星蚀皇冠遗物 (Deluxe Remodel): 黑曜丝绒展柱 + 双层雕花鎏金冠身 + 8尖塔红宝珠 + 悬浮双环星蚀红钻
      body.add(cyl(0.145, 0.175, 0.08, 24, mat(0x200a14, 0x0a0206, 0.72, 0.18), 0, 0.09, 0));
      body.add(cyl(0.152, 0.152, 0.018, 24, goldRichMat, 0, 0.132, 0));
      const crownBody = lathe([
        [0.146, 0.0], [0.165, 0.014], [0.160, 0.068], [0.194, 0.122], [0.178, 0.130], [0.148, 0.065]
      ], 32, goldRichMat, 0, 0.14, 0);
      body.add(crownBody);
      body.add(cyl(0.168, 0.168, 0.026, 28, obsidianMat, 0, 0.195, 0));
      body.add(cyl(0.171, 0.171, 0.008, 28, glowMat(0xff2a44), 0, 0.195, 0));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const tall = (i % 2 === 0);
        const spireH = tall ? 0.155 : 0.095;
        const sx = Math.cos(a) * 0.176, sz = Math.sin(a) * 0.176;
        body.add(cyl(0.004, 0.026, spireH, 6, goldRichMat, sx, 0.262 + spireH * 0.44, sz));
        body.add(sphere(tall ? 0.016 : 0.011, tall ? glowMat(0xff3b5c) : goldMat, sx, 0.268 + spireH * 0.92, sz));
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(tall ? 0.026 : 0.018, 0), glowMat(tall ? 0xff2a44 : 0xffd038));
        gem.position.set(Math.cos(a) * 0.175, 0.196, Math.sin(a) * 0.175);
        body.add(gem);
      }
      const cCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 0), glowMat(0xff2a4b));
      cCore.scale.set(1, 1.35, 1);
      cCore.position.y = 0.37; body.add(cCore); spinParts.push({ mesh: cCore, sy: 2.6 });
      const cHalo = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.009, 10, 32), goldRichMat);
      cHalo.position.y = 0.37; cHalo.rotation.x = Math.PI / 2 + 0.32;
      body.add(cHalo); spinParts.push({ mesh: cHalo, sy: -2.4, sz: 1.2 });
    } else if (rawId === 'antimatter_orb') {
      // 39. 反物质奇点容器 (Deluxe Remodel): 重装六角磁约束上下盖 + 高压导管与散热鳍 + 玻璃磁罩 + 三轴高速反物质陀螺环
      body.add(cyl(0.195, 0.22, 0.068, 6, metalDark, 0, 0.092, 0));
      body.add(cyl(0.198, 0.198, 0.016, 6, goldRichMat, 0, 0.130, 0));
      body.add(cyl(0.195, 0.195, 0.068, 6, metalDark, 0, 0.565, 0));
      body.add(cyl(0.198, 0.198, 0.016, 6, goldRichMat, 0, 0.528, 0));
      body.add(cyl(0.085, 0.115, 0.042, 12, steel, 0, 0.618, 0));
      body.add(cyl(0.148, 0.148, 0.40, 24, glassMat(0xff2a55, 0.28), 0, 0.33, 0));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * 0.178, pz = Math.sin(a) * 0.178;
        body.add(cyl(0.015, 0.015, 0.42, 8, i % 2 === 0 ? goldRichMat : steel, px, 0.33, pz));
        if (i % 2 === 0) {
          body.add(bevelBox(0.036, 0.028, 0.046, glowMat(0xff3b5c), px, 0.33, pz, 0.005));
        }
      }
      const amOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.105, 1), new THREE.MeshStandardMaterial({ color: 0x0b0314, emissive: 0xc018ff, emissiveIntensity: 1.55, roughness: 0.08, metalness: 0.88 }));
      amOrb.position.y = 0.33; body.add(amOrb); spinParts.push({ mesh: amOrb, sx: 2.2, sy: 3.8 });
      const amInner = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), glowMat(0xff2a44));
      amOrb.add(amInner);
      const amR1 = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.011, 10, 32), glowMat(0xff2a44));
      amR1.position.y = 0.33; body.add(amR1); spinParts.push({ mesh: amR1, sx: 3.4, sy: -2.6 });
      const amR2 = new THREE.Mesh(new THREE.TorusGeometry(0.192, 0.010, 10, 32), goldRichMat);
      amR2.position.y = 0.33; body.add(amR2); spinParts.push({ mesh: amR2, sy: 3.6, sz: 2.2 });
      const amR3 = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.007, 8, 32), glowMat(0xd46bff, 0.85));
      amR3.position.y = 0.33; body.add(amR3); spinParts.push({ mesh: amR3, sx: -2.8, sz: -2.4 });
    } else if (rawId === 'nano_alloy') {
      for (let i = 0; i < 3; i++) {
        body.add(bevelBox(0.38 - i * 0.04, 0.048, 0.28 - i * 0.02, i === 1 ? steel : metalMid, 0, 0.12 + i * 0.055, 0, 0.010));
      }
      body.add(bevelBox(0.24, 0.018, 0.22, glowMat(0x2cf4ff), 0, 0.26, 0, 0.004));
    } else if (rawId === 'fiber_spool') {
      body.add(cyl(0.18, 0.18, 0.04, 20, metalDark, 0, 0.11, 0));
      body.add(cyl(0.18, 0.18, 0.04, 20, metalDark, 0, 0.33, 0));
      body.add(cyl(0.135, 0.135, 0.19, 20, glowMat(0x2cf4ff, 0.78), 0, 0.22, 0));
      body.add(cyl(0.06, 0.06, 0.26, 14, steel, 0, 0.22, 0));
    } else if (rawId === 'coolant_tube') {
      body.add(cyl(0.10, 0.10, 0.42, 16, glassMat(0x60e8ff, 0.72), 0, 0.26, 0));
      body.add(cyl(0.125, 0.125, 0.07, 16, metalDark, 0, 0.09, 0));
      body.add(cyl(0.125, 0.125, 0.07, 16, metalDark, 0, 0.44, 0));
      body.add(cyl(0.05, 0.05, 0.30, 12, glowMat(0x7cf4ff), 0, 0.26, 0));
    } else if (rawId === 'holo_badge') {
      body.add(bevelBox(0.32, 0.036, 0.22, metalDark, 0, 0.13, 0, 0.012));
      body.add(bevelBox(0.24, 0.042, 0.06, glowMat(0x38d986), 0, 0.135, -0.05, 0.006));
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), glowMat(0x38d986, 0.85));
      crest.position.y = 0.27; body.add(crest); spinParts.push({ mesh: crest, sy: 2.2 });
    } else if (rawId === 'nano_injector') {
      body.add(cyl(0.065, 0.065, 0.34, 14, glassMat(0x28ff9a, 0.72), 0, 0.24, 0));
      body.add(cyl(0.085, 0.085, 0.08, 14, metalDark, 0, 0.10, 0));
      body.add(cyl(0.085, 0.085, 0.08, 14, steel, 0, 0.39, 0));
      body.add(cyl(0.022, 0.012, 0.12, 10, steel, 0, 0.48, 0));
    } else if (rawId === 'phase_cell') {
      // 双联装相位护盾电池包（与力场充能芯的单筒六棱瓶区分）
      body.add(bevelBox(0.34, 0.28, 0.17, metalDark, 0, 0.21, 0, 0.024));
      body.add(bevelBox(0.36, 0.055, 0.19, metalMid, 0, 0.09, 0, 0.012));
      body.add(bevelBox(0.36, 0.055, 0.19, metalMid, 0, 0.34, 0, 0.012));
      [-0.088, 0.088].forEach(cx => {
        body.add(cyl(0.052, 0.052, 0.22, 14, glowMat(0x2cf4ff, 0.92), cx, 0.215, 0.022));
        body.add(cyl(0.032, 0.032, 0.055, 10, copperMat, cx, 0.39, 0));
      });
      body.add(bevelBox(0.22, 0.022, 0.044, steel, 0, 0.425, 0, 0.005));
      body.add(bevelBox(0.055, 0.026, 0.028, glowMat(0x38ff8c), 0, 0.28, 0.098, 0.004));
    } else if (rawId === 'servo_arm') {
      // 46. 仿生精密伺服臂 (Remodeled): Connected pedestal mount, dual-piston actuator, glowing joint & 3-prong robotic claw
      body.add(cyl(0.13, 0.16, 0.06, 16, metalDark, -0.04, 0.06, 0));
      body.add(bevelBox(0.12, 0.22, 0.12, metalMid, -0.03, 0.18, 0, 0.022));
      body.add(cyl(0.018, 0.018, 0.20, 10, steel, -0.09, 0.19, 0.05));
      body.add(cyl(0.055, 0.055, 0.15, 16, glowMat(0x38d986), -0.01, 0.30, 0, 0, Math.PI / 2));
      const forearm = bevelBox(0.10, 0.22, 0.10, metalDark, 0.04, 0.41, 0, 0.018);
      forearm.rotation.z = -0.25;
      body.add(forearm);
      for (let c = 0; c < 3; c++) {
        const ca = (c / 3) * Math.PI * 2;
        const finger = bevelBox(0.022, 0.08, 0.022, steel, 0.07 + Math.cos(ca) * 0.045, 0.54, Math.sin(ca) * 0.045, 0.004);
        finger.rotation.z = Math.cos(ca) * 0.28;
        body.add(finger);
      }
    } else if (rawId === 'cyber_visor') {
      body.add(bevelBox(0.44, 0.15, 0.18, metalDark, 0, 0.22, 0, 0.03));
      body.add(bevelBox(0.38, 0.10, 0.04, glowMat(0x38a8ff, 0.85), 0, 0.22, 0.09, 0.01));
      [-0.22, 0.22].forEach(sx => body.add(cyl(0.045, 0.045, 0.04, 12, steel, sx, 0.22, -0.02, 0, Math.PI / 2)));
    } else if (rawId === 'ion_thruster') {
      body.add(cyl(0.13, 0.18, 0.22, 16, metalDark, 0, 0.24, 0));
      body.add(cyl(0.19, 0.14, 0.14, 16, steel, 0, 0.12, 0));
      const fan = new THREE.Mesh(new THREE.OctahedronGeometry(0.10, 0), glowMat(0x38a8ff));
      fan.position.y = 0.36; body.add(fan); spinParts.push({ mesh: fan, sy: 4.5 });
    } else if (rawId === 'data_cube') {
      body.add(bevelBox(0.30, 0.05, 0.30, metalDark, 0, 0.09, 0, 0.01));
      const cube = bevelBox(0.18, 0.18, 0.18, glowMat(0x2cf4ff, 0.86), 0, 0.28, 0, 0.02);
      body.add(cube); spinParts.push({ mesh: cube, sx: 1.4, sy: 2.6 });
    } else if (rawId === 'emp_capacitor') {
      body.add(bevelBox(0.46, 0.09, 0.26, metalDark, 0, 0.11, 0, 0.016));
      [-0.12, 0.12].forEach(cx => {
        body.add(cyl(0.085, 0.085, 0.22, 16, copperMat, cx, 0.25, 0));
        body.add(cyl(0.095, 0.095, 0.04, 16, glowMat(0x38a8ff), cx, 0.31, 0));
      });
    } else if (rawId === 'grav_module') {
      body.add(cyl(0.24, 0.26, 0.06, 18, metalDark, 0, 0.10, 0));
      const disc = cyl(0.16, 0.16, 0.07, 20, glowMat(0xb86bff), 0, 0.28, 0);
      body.add(disc); spinParts.push({ mesh: disc, sy: 3.0 });
      const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.015, 8, 24), steel);
      gRing.position.y = 0.28; body.add(gRing); spinParts.push({ mesh: gRing, sx: 2.4, sz: 1.8 });
    } else if (rawId === 'bio_capsule') {
      // 星穹基因样本舱：四支柱防护笼 + 内部双螺旋 DNA 链 + 三脚基座 + 压力阀顶盖
      body.add(cyl(0.19, 0.22, 0.065, 6, metalDark, 0, 0.075, 0));
      body.add(cyl(0.17, 0.19, 0.055, 6, metalMid, 0, 0.515, 0));
      body.add(cyl(0.065, 0.085, 0.055, 10, steel, 0, 0.568, 0));
      body.add(cyl(0.118, 0.118, 0.38, 16, glassMat(0xc084fc, 0.38), 0, 0.295, 0));
      for (let s = 0; s < 4; s++) {
        const a = (s / 4) * Math.PI * 2 + Math.PI / 4;
        body.add(cyl(0.012, 0.012, 0.42, 8, steel, Math.cos(a) * 0.148, 0.295, Math.sin(a) * 0.148));
      }
      const helixGrp = new THREE.Group();
      helixGrp.position.y = 0.295;
      for (let i = 0; i < 7; i++) {
        const t = (i - 3) * 0.044;
        const a = i * 0.85;
        helixGrp.add(sphere(0.020, glowMat(0xe879f9), Math.cos(a) * 0.056, t, Math.sin(a) * 0.056));
        helixGrp.add(sphere(0.020, glowMat(0x2cf4ff), -Math.cos(a) * 0.056, t, -Math.sin(a) * 0.056));
        const rung = bevelBox(0.112, 0.008, 0.008, steel, 0, t, 0, 0.002);
        rung.rotation.y = -a;
        helixGrp.add(rung);
      }
      body.add(helixGrp);
      spinParts.push({ mesh: helixGrp, sy: 2.8 });
    } else if (rawId === 'chrono_core') {
      body.add(cyl(0.22, 0.24, 0.08, 18, metalDark, 0, 0.10, 0));
      const cDial = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 24), glowMat(0xb86bff));
      cDial.position.y = 0.29; body.add(cDial); spinParts.push({ mesh: cDial, sy: 3.6 });
      const cGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), glowMat(0x2cf4ff));
      cGem.position.y = 0.29; body.add(cGem); spinParts.push({ mesh: cGem, sx: 2.0, sy: -3.2 });
    } else if (rawId === 'mech_heart') {
      body.add(cyl(0.23, 0.25, 0.22, 6, metalMid, 0, 0.19, 0));
      const mCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), glowMat(0xc066ff));
      mCore.position.y = 0.34; body.add(mCore); spinParts.push({ mesh: mCore, sy: 2.8 });
    } else if (rawId === 'solar_prism') {
      // 55. 恒星折射棱镜 (Remodeled): Dual-tier dark/gold cradle + faceted golden crystal prism + refracted light halo
      body.add(cyl(0.19, 0.22, 0.065, 12, obsidianMat, 0, 0.08, 0));
      body.add(cyl(0.15, 0.18, 0.045, 12, goldRichMat, 0, 0.135, 0));
      const prism = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.30, 4), glassMat(0xffd038, 0.85));
      prism.position.y = 0.33; body.add(prism); spinParts.push({ mesh: prism, sy: 2.4 });
      const sCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), glowMat(0xffe57f));
      sCore.position.y = 0.29; body.add(sCore);
    } else if (rawId === 'aegis_relic') {
      // 56. 零号圣盾全息玺 (Remodeled): Sculpted golden ceremonial heater shield with dark carbon plate & cyan emblem
      body.add(cyl(0.14, 0.17, 0.05, 16, obsidianMat, 0, 0.055, 0));
      const shShape = new THREE.Shape();
      shShape.moveTo(-0.17, 0.17); shShape.lineTo(0.17, 0.17);
      shShape.lineTo(0.15, -0.02); shShape.lineTo(0, -0.20); shShape.lineTo(-0.15, -0.02); shShape.closePath();
      const shGeo = new THREE.ExtrudeGeometry(shShape, { depth: 0.055, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
      shGeo.center();
      const shMesh = new THREE.Mesh(shGeo, goldRichMat);
      shMesh.position.y = 0.27;
      body.add(shMesh);
      body.add(bevelBox(0.22, 0.22, 0.085, obsidianMat, 0, 0.29, 0, 0.018));
      const aGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), glowMat(0x2cf4ff));
      aGem.position.set(0, 0.29, 0.065); body.add(aGem); spinParts.push({ mesh: aGem, sz: 2.8 });
    } else if (rawId === 'star_astrolabe') {
      // 57. 星轨鎏金浑天仪 (Remodeled): Pedestal + brass meridian arc holding 3 nested armillary gold rings
      body.add(cyl(0.17, 0.21, 0.065, 18, obsidianMat, 0, 0.08, 0));
      const meridian = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 8, 24, Math.PI * 1.15), metalMid);
      meridian.position.y = 0.31; meridian.rotation.z = -Math.PI * 0.075; body.add(meridian);
      const star = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 14), glowMat(0xffe066));
      star.position.y = 0.31; body.add(star);
      const rA = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.013, 8, 24), goldRichMat);
      rA.position.y = 0.31; body.add(rA); spinParts.push({ mesh: rA, sx: 2.4, sy: 1.7 });
      const rB = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.012, 8, 28), goldMat);
      rB.position.y = 0.31; body.add(rB); spinParts.push({ mesh: rB, sy: -2.2, sz: 2.0 });
    } else if (rawId === 'void_scepter') {
      // 58. 虚空断层权杖 (Deluxe Remodel): 多节雕花权杖杆 + 双层羽翼托冠 + 悬浮长棱红晶尖核 + 双斜角断层光环
      body.add(cyl(0.068, 0.088, 0.045, 8, obsidianMat, 0, 0.065, 0));
      body.add(cyl(0.032, 0.044, 0.42, 16, goldRichMat, 0, 0.27, 0));
      [0.14, 0.24, 0.34, 0.42].forEach((ry, ri) => {
        body.add(cyl(0.046, 0.046, 0.018, 16, ri % 2 === 0 ? obsidianMat : glowMat(0xff3b5c), 0, ry, 0));
      });
      body.add(cyl(0.105, 0.056, 0.085, 8, obsidianMat, 0, 0.485, 0));
      body.add(cyl(0.112, 0.095, 0.022, 8, goldRichMat, 0, 0.525, 0));
      [-1, 1].forEach(side => {
        const outerWing = bevelBox(0.022, 0.18, 0.056, goldRichMat, side * 0.105, 0.59, 0, 0.005);
        outerWing.rotation.z = side * -0.42;
        const innerWing = bevelBox(0.016, 0.12, 0.040, obsidianMat, side * 0.072, 0.56, 0, 0.004);
        innerWing.rotation.z = side * -0.26;
        body.add(outerWing, innerWing);
      });
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.092, 0), glowMat(0xff2244));
      shard.scale.set(0.82, 1.52, 0.82);
      shard.position.y = 0.64; body.add(shard); spinParts.push({ mesh: shard, sy: 3.0 });
      const sHalo1 = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.009, 8, 28), glowMat(0xff4d6d));
      sHalo1.position.y = 0.64; sHalo1.rotation.set(0.55, 0, 0.3);
      body.add(sHalo1); spinParts.push({ mesh: sHalo1, sx: 2.2, sy: -2.8 });
    } else if (rawId === 'nebula_chalice') {
      // 59. 星云圣杯奇物 (Deluxe Remodel): 精雕双层浮雕圣杯 + 镶嵌红宝腰环 + 双龙翼耳柄 + 微缩银河星云球
      const cup = lathe([
        [0.01, 0.0], [0.155, 0.0], [0.155, 0.028], [0.068, 0.072],
        [0.044, 0.145], [0.070, 0.195], [0.046, 0.228],
        [0.162, 0.30], [0.205, 0.405], [0.188, 0.418], [0.132, 0.302], [0.01, 0.28]
      ], 32, goldRichMat, 0, 0.055, 0);
      body.add(cup);
      body.add(cyl(0.074, 0.074, 0.022, 24, obsidianMat, 0, 0.25, 0));
      for (let g = 0; g < 6; g++) {
        const ga = (g / 6) * Math.PI * 2;
        const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), glowMat(0xff2a4b));
        jewel.position.set(Math.cos(ga) * 0.185, 0.39, Math.sin(ga) * 0.185);
        body.add(jewel);
      }
      [-1, 1].forEach(side => {
        const ear = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.013, 10, 22, Math.PI * 1.15), goldRichMat);
        ear.position.set(side * 0.178, 0.365, 0);
        ear.rotation.z = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        body.add(ear);
      });
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.090, 2), new THREE.MeshStandardMaterial({
        color: 0xff2a55, emissive: 0xd81b60, emissiveIntensity: 1.35, roughness: 0.08, metalness: 0.55
      }));
      orb.position.y = 0.50; body.add(orb); spinParts.push({ mesh: orb, sx: 1.8, sy: 3.2 });
      const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.009, 8, 32), glowMat(0xffd038));
      halo1.position.y = 0.50; halo1.rotation.set(0.45, 0.2, 0);
      body.add(halo1); spinParts.push({ mesh: halo1, sx: 2.4, sz: 1.7 });
      const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.007, 8, 32), glowMat(0xff5277, 0.85));
      halo2.position.y = 0.50; halo2.rotation.set(-0.55, 0, -0.35);
      body.add(halo2); spinParts.push({ mesh: halo2, sy: -2.8, sz: 1.5 });
    } else if (rawId === 'solaris_crown') {
      // 60. 日冕永燃王冠 (Deluxe Remodel): 黑金日轮座 + 熔岩刻槽双层冠圈 + 12道耀斑双层尖刺 + 悬浮炽日等离核心
      const fire = glowMat(0xff6b1a);
      const lava = glowMat(0xff2a38);
      body.add(cyl(0.165, 0.195, 0.055, 24, obsidianMat, 0, 0.08, 0));
      body.add(cyl(0.188, 0.162, 0.095, 28, goldRichMat, 0, 0.195, 0));
      body.add(cyl(0.192, 0.192, 0.018, 28, fire, 0, 0.215, 0));
      body.add(cyl(0.172, 0.172, 0.014, 28, obsidianMat, 0, 0.165, 0));
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const major = (i % 3 === 0);
        const hSp = major ? 0.195 : 0.115;
        const flame = new THREE.Mesh(new THREE.OctahedronGeometry(major ? 0.044 : 0.028, 0), major ? fire : goldRichMat);
        flame.position.set(0.176 * Math.sin(angle), 0.245 + hSp * 0.34, 0.176 * Math.cos(angle));
        flame.scale.set(0.75, hSp / 0.058, 0.75);
        flame.rotation.y = angle;
        body.add(flame);
        if (major) {
          body.add(sphere(0.018, lava, 0.188 * Math.sin(angle), 0.195, 0.188 * Math.cos(angle)));
        }
      }
      const sunCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.082, 1), glowMat(0xffaa2b));
      sunCore.position.y = 0.37; body.add(sunCore); spinParts.push({ mesh: sunCore, sx: 1.6, sy: 2.8 });
      const coronaRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.010, 10, 32), fire);
      coronaRing.position.y = 0.37; coronaRing.rotation.x = Math.PI / 2 - 0.35;
      body.add(coronaRing); spinParts.push({ mesh: coronaRing, sy: 3.1, sz: 1.4 });
    } else if (rawId === 'entropy_engine') {
      // 61. 熵增永动引擎 (Deluxe Remodel): 八角重装基座 + 黄铜压缸盖 + 6镀铬导柱 + 3层反转齿轮飞轮 + 永动赤红等离子柱
      const plasma = glowMat(0xff2e58);
      body.add(cyl(0.205, 0.225, 0.065, 8, obsidianMat, 0, 0.088, 0));
      [0.14, 0.50].forEach(y => {
        body.add(cyl(0.192, 0.192, 0.068, 8, metalDark, 0, y, 0));
        body.add(cyl(0.200, 0.200, 0.018, 8, goldRichMat, 0, y + (y < 0.3 ? 0.032 : -0.032), 0));
      });
      body.add(cyl(0.125, 0.125, 0.31, 20, glassMat(0xff3b5c, 0.32), 0, 0.32, 0));
      body.add(cyl(0.072, 0.072, 0.30, 18, plasma, 0, 0.32, 0));
      [0.24, 0.32, 0.40].forEach((gy, gi) => {
        const gear = new THREE.Mesh(new THREE.TorusGeometry(0.112 + (gi === 1 ? 0.022 : 0), 0.014, 8, 24), gi === 1 ? goldRichMat : copperMat);
        gear.rotation.x = Math.PI / 2;
        gear.position.y = gy;
        body.add(gear);
        spinParts.push({ mesh: gear, sy: gi === 1 ? -3.4 : 2.6 });
      });
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        body.add(cyl(0.018, 0.022, 0.34, 10, i % 2 === 0 ? steel : copperMat, 0.165 * Math.cos(angle), 0.32, 0.165 * Math.sin(angle)));
      }
      const topValve = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.014, 8, 24), goldRichMat);
      topValve.rotation.x = Math.PI / 2; topValve.position.y = 0.565;
      body.add(topValve); spinParts.push({ mesh: topValve, sy: 2.0 });
    } else if (rawId === 'chronos_locket') {
      // 62. 时渊封缄锁钥 (Deluxe Remodel): 黑曜时钟底座 + 雕花青铜怀表锁环 + 12刻度时盘 + 流动时间水晶 + 双翼雕花匙齿
      body.add(cyl(0.165, 0.195, 0.052, 16, obsidianMat, 0, 0.076, 0));
      body.add(cyl(0.135, 0.155, 0.020, 16, goldRichMat, 0, 0.11, 0));
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.020, 10, 32), goldRichMat);
      outerRing.position.y = 0.465;
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.009, 8, 28), copperMat);
      innerRing.position.y = 0.465;
      const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), glowMat(0x38e8ff));
      seal.position.set(0, 0.465, 0);
      spinParts.push({ mesh: seal, sy: 3.0, sz: 1.5 });
      const timeHalo = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.007, 8, 32), glowMat(0xff3b5c, 0.85));
      timeHalo.position.y = 0.465;
      spinParts.push({ mesh: timeHalo, sy: -2.6, sx: 1.2 });
      body.add(outerRing, innerRing, seal, timeHalo);
      // 匙杆 + 节环 + 对称羽翼齿片
      body.add(cyl(0.024, 0.030, 0.25, 12, goldRichMat, 0, 0.245, 0));
      body.add(cyl(0.042, 0.042, 0.022, 12, obsidianMat, 0, 0.34, 0));
      body.add(bevelBox(0.145, 0.034, 0.036, goldRichMat, 0.058, 0.19, 0, 0.006));
      body.add(bevelBox(0.110, 0.028, 0.034, copperMat, 0.044, 0.145, 0, 0.005));
      body.add(bevelBox(0.032, 0.064, 0.036, glowMat(0x38e8ff), 0.105, 0.165, 0, 0.005));
    } else if (rawId === 'aether_prism') {
      // 63. 以太虹光棱镜 (Deluxe Remodel): 三阶银金六角座 + 6托爪 + 高透双锥虹光主棱镜 + 4色副晶柱 + 双层极光环
      body.add(cyl(0.165, 0.195, 0.052, 6, obsidianMat, 0, 0.078, 0));
      body.add(cyl(0.135, 0.158, 0.028, 6, steel, 0, 0.116, 0));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const claw = bevelBox(0.016, 0.11, 0.020, goldRichMat, Math.cos(a) * 0.115, 0.175, Math.sin(a) * 0.115, 0.003);
        claw.rotation.z = Math.cos(a) * 0.28;
        claw.rotation.x = -Math.sin(a) * 0.28;
        body.add(claw);
      }
      const mainPrism = new THREE.Mesh(new THREE.OctahedronGeometry(0.128, 0), glassMat(0x41f0ff, 0.78));
      mainPrism.position.y = 0.36; mainPrism.scale.set(0.95, 1.75, 0.95);
      const innerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), glowMat(0xff4d7a));
      mainPrism.add(innerCore);
      body.add(mainPrism); spinParts.push({ mesh: mainPrism, sy: 2.2 });
      const subCols = [0xc875ff, 0xff4d7a, 0x38f2ff, 0xffd038];
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        const sub = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), glowMat(subCols[k], 0.90));
        sub.position.set(Math.cos(a) * 0.132, 0.28 + (k % 2) * 0.05, Math.sin(a) * 0.132);
        sub.scale.set(0.7, 1.65, 0.7);
        sub.rotation.z = -Math.cos(a) * 0.35;
        sub.rotation.x = Math.sin(a) * 0.35;
        body.add(sub);
      }
      const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.008, 8, 36), glowMat(0x52f2ff, 0.85));
      auraRing.position.y = 0.36; auraRing.rotation.set(0.65, 0.2, 0);
      body.add(auraRing); spinParts.push({ mesh: auraRing, sx: 1.9, sy: -2.5 });
    } else if (rawId === 'singularity_seed') {
      // 64. 奇点萌芽之种 (Deluxe Remodel): 四向引力基座 + 磁约束玻璃球罩 + 绝对黑洞视界核 + 金紫吸积盘 + 三层引力波环
      body.add(cyl(0.185, 0.215, 0.054, 12, obsidianMat, 0, 0.078, 0));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const emit = bevelBox(0.028, 0.095, 0.032, goldRichMat, Math.cos(a) * 0.155, 0.14, Math.sin(a) * 0.155, 0.005);
        emit.rotation.z = Math.cos(a) * 0.4;
        emit.rotation.x = -Math.sin(a) * 0.4;
        body.add(emit);
      }
      const cageGlass = new THREE.Mesh(new THREE.SphereGeometry(0.175, 22, 16), glassMat(0xb84dff, 0.22));
      cageGlass.position.y = 0.35;
      body.add(cageGlass);
      const seed = new THREE.Mesh(new THREE.SphereGeometry(0.102, 24, 18), new THREE.MeshStandardMaterial({
        color: 0x05020a, emissive: 0x26003a, emissiveIntensity: 0.65, roughness: 0.05, metalness: 0.95
      }));
      seed.position.y = 0.35;
      body.add(seed);
      const photonRim = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.009, 10, 36), glowMat(0xff427a));
      photonRim.position.y = 0.35; photonRim.rotation.x = Math.PI / 2 - 0.22;
      body.add(photonRim); spinParts.push({ mesh: photonRim, sy: 3.8 });
      const accDisc = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.020, 8, 40), glowMat(0xd466ff, 0.88));
      accDisc.scale.set(1, 1, 0.22);
      accDisc.position.y = 0.35; accDisc.rotation.set(Math.PI / 2 + 0.38, 0.2, 0);
      body.add(accDisc); spinParts.push({ mesh: accDisc, sy: -3.2, sz: 1.1 });
      [0.48, -0.72].forEach((tilt, i) => {
        const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.21 + i * 0.034, 0.009, 8, 36), i === 0 ? goldRichMat : glowMat(0xce6fff));
        orbit.position.y = 0.35;
        orbit.rotation.set(Math.PI / 2 + tilt, 0.42 * i, 0);
        body.add(orbit);
        spinParts.push({ mesh: orbit, sx: (i === 0 ? 2.1 : -2.5), sy: (i === 0 ? -1.8 : 2.9) });
      });
    } else if (rawId === 'rift_tesseract') {
      // 65. 断层四维超立方 (Deluxe Remodel): 黑曜四柱高台 + 外层鎏金超立方 + 中层红晶反框 + 内层高光切面核 + 双轴折叠光环
      body.add(cyl(0.185, 0.225, 0.062, 16, obsidianMat, 0, 0.080, 0));
      body.add(cyl(0.145, 0.175, 0.026, 16, goldRichMat, 0, 0.122, 0));
      const outerCage = wireCage(0.275, 0.015, goldRichMat, 0, 0.35, 0);
      body.add(outerCage); spinParts.push({ mesh: outerCage, sx: 1.2, sy: 2.0 });
      const midCage = wireCage(0.195, 0.011, glowMat(0xff3b5c), 0, 0.35, 0);
      body.add(midCage); spinParts.push({ mesh: midCage, sx: -1.6, sy: -2.4 });
      const innerCube = bevelBox(0.115, 0.115, 0.115, glowMat(0xff2244), 0, 0.35, 0, 0.018);
      body.add(innerCube); spinParts.push({ mesh: innerCube, sx: 2.4, sy: -3.2 });
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.010, 10, 32), glowMat(0xff3b4e));
      ring1.position.y = 0.35; body.add(ring1); spinParts.push({ mesh: ring1, sy: 3.4, sz: 1.8 });
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.007, 8, 32), goldRichMat);
      ring2.position.y = 0.35; ring2.rotation.x = Math.PI / 2;
      body.add(ring2); spinParts.push({ mesh: ring2, sx: -2.2, sy: 2.6 });
    } else {
      // Sleek fallback sculpted sci-fi relic pod
      const sx = 0.26 + (item && item.w ? item.w * 0.08 : 0.08);
      const sz = 0.26 + (item && item.h ? item.h * 0.08 : 0.08);
      body.add(bevelBox(sx, 0.18, sz, metalDark, 0, 0.16, 0, 0.04));
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat(rCol));
      core.position.y = 0.32;
      body.add(core);
      spinParts.push({ mesh: core, sy: 2.5 });
    }

    if (item && (item.rarity === 'gold' || item.rarity === 'red') && !gType && !item.unlockWeaponId) {
      const red = item.rarity === 'red';
      body.add(cyl(0.245, 0.225, 0.036, 8, obsidianMat, 0, 0.018, 0));
      body.add(cyl(0.222, 0.242, 0.014, 8, goldRichMat, 0, 0.043, 0));
      const crown = dial(body, glowMat(rCol), 0.256, red ? 24 : 12, 0.024, 0.052, 0.009, 3);
      crown.position.y = 0.060;
      spinParts.push({ mesh: crown, sy: red ? -1.1 : 0.7 });
      if (red) {
        const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.007, 8, 36), glowMat(0xffd038, 0.85));
        innerHalo.rotation.x = Math.PI / 2;
        innerHalo.position.y = 0.062;
        body.add(innerHalo);
        const sparkles = [];
        for (let sp = 0; sp < 8; sp++) {
          const sa = (sp / 8) * Math.PI * 2;
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), glowMat(sp % 2 === 0 ? 0xff3b5c : 0xffd038));
          gem.position.set(Math.cos(sa) * 0.265, 0.14 + (sp % 4) * 0.095, Math.sin(sa) * 0.265);
          gem.scale.y = 1.65;
          sparkles.push(gem);
        }
        const dustOrbit = detailBatch(body, glowMat(0xff5277, 0.9), sparkles);
        spinParts.push({ mesh: dustOrbit, sy: 0.95 });
      }
    }
    body.userData.spinParts = spinParts;
    return body;
  }

  // ==================== REAL 3D DROPPED WORLD ITEM MODELS ====================
  function createDroppedItemModel(item) {
    const g = new THREE.Group();
    const rColors = { common: 0x9aa7b8, uncommon: 0x38d986, rare: 0x38a8ff, epic: 0xb86bff, gold: 0xffd038, red: 0xff3b4e };
    const rCol = rColors[(item && item.rarity) || 'common'] || 0x2cf4ff;

    // Ground holographic pedestal ring
    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.54, 18),
      new THREE.MeshBasicMaterial({ color: rCol, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.04;
    g.add(glowRing);

    const rank = Math.max(0,['common','uncommon','rare','epic','gold','red'].indexOf(item && item.rarity));
    const markers = dial(g,glowRing.material,0.565,8+rank*2,0.022,0.082,0.012,2);
    markers.position.y = 0.048;
    const motes = [];
    for (let i = 0; i < 3+rank; i++) {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.014+rank*0.002),glowRing.material);
      gem.position.set(Math.cos(i*2.4)*0.42,0.13+i*0.052,Math.sin(i*2.4)*0.42);
      gem.scale.y = 1.8;
      motes.push(gem);
    }
    const dust = detailBatch(g,glowRing.material,motes);
    // 稀有以上依品階增高光柱
    if (rank >= 2) {
      const height = [0,0,0.78,1.35,2.1,3.2][rank];
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.18, height, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: rCol, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
      );
      beam.position.y = height/2;
      beam.material.depthWrite = false;
      beam.material.opacity = 0.035*rank;
      g.add(beam);
    }

    // Bespoke 3D Item Model!
    const itemBody = createItem3DModel(item);
    g.add(itemBody);
    g.userData.itemBody = itemBody;
    g.userData.spinParts = [...itemBody.userData.spinParts,{mesh:dust,sy:1.15},{mesh:markers,sy:-0.45}];
    g.userData.bobPhase = Math.random() * Math.PI * 2;

    // Floating name tag sprite
    const c = document.createElement('canvas');
    c.width = 256; c.height = 56;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(8, 16, 32, 0.84)';
    ctx.fillRect(6, 6, 244, 44);
    ctx.strokeStyle = '#' + rCol.toString(16).padStart(6, '0');
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((item && item.name) ? item.name.slice(0, 12) : '掉落物品', 128, 28);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    sp.position.set(0, 0.92, 0);
    sp.scale.set(1.38, 0.3, 1);
    sp.userData.ignoreHit = true;
    g.add(sp);
    

    return g;
  }

  // ==================== REACTIVE WEAPON KILL-EVOLUTION VFX (Lv.0 ~ Lv.4) ====================
  function applyWeaponReactiveStage(gunMesh, stage, skin) {
    if (!gunMesh) return;
    const prev = gunMesh.getObjectByName('reactiveVfxGroup');
    if (prev) {
      gunMesh.remove(prev);
      const resources = new Set();
      prev.traverse(o => {
        if (o.isMesh) { resources.add(o.geometry); resources.add(o.material); }
      });
      resources.forEach(resource => resource.dispose());
    }
    const nodes = gunMesh.userData.skinFxNodes;
    if (nodes) {
      nodes.chargeMats.forEach(m => m.emissiveIntensity = m.userData._baseEI = 1.1 + (stage || 0)*0.42);
      nodes.auraMeshes.forEach(m => m.material.opacity = m.userData._baseOp = m.userData.baseOpacity + (stage || 0)*0.045);
    }
    if (!gunMesh.userData) gunMesh.userData = {};
    gunMesh.userData.reactiveStage = stage || 0;
    gunMesh.userData.reactiveFx = null;
    if (!stage || stage <= 0) return;

    const sk = skin || {};
    const primaryCol = sk.emissive || sk.accent || 0x2cf4ff;
    const secondaryCol = sk.id ? GameData.getSkinEffect(sk.id).secondary : (sk.accent || primaryCol);

    const grp = new THREE.Group();
    grp.name = 'reactiveVfxGroup';
    grp.scale.setScalar(0.58);
    const fx = { stage, rings: [], embers: [], arcs: [], coreGlows: [], primaryCol, secondaryCol };

    // Stage 1+ (2+ kills): Twin glowing plasma energy side rails + barrel muzzle heat halo
    const railMat = new THREE.MeshBasicMaterial({ color: primaryCol, transparent: true, opacity: 0.55 + stage * 0.1 });
    [-0.036, 0.036].forEach(rx => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.008, 0.34), railMat.clone());
      strip.position.set(rx, 0.02, -0.14);
      grp.add(strip);
      fx.coreGlows.push({ mesh: strip, baseOp: 0.55 + stage * 0.1 });
    });
    const barrelHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.0045, 6, 16),
      new THREE.MeshBasicMaterial({ color: primaryCol, transparent: true, opacity: 0.72 })
    );
    barrelHalo.position.set(0, 0.022, -0.44);
    grp.add(barrelHalo);
    fx.rings.push({ mesh: barrelHalo, sx: 0, sy: 0, sz: 2.2 + stage * 0.8 });

    // Stage 2+ (4+ kills): Hovering tilted holographic gyro ring + orbiting luminous energy embers
    if (stage >= 2) {
      const gyro1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.068, 0.004, 6, 20),
        new THREE.MeshBasicMaterial({ color: primaryCol, transparent: true, opacity: 0.75 })
      );
      gyro1.position.set(0, 0.022, -0.26);
      gyro1.rotation.set(0.32, 0.18, 0);
      grp.add(gyro1);
      fx.rings.push({ mesh: gyro1, sx: 0.3, sy: 0.4, sz: 3.4 });

      const emberCount = stage >= 4 ? 12 : (stage >= 3 ? 8 : 4);
      for (let i = 0; i < emberCount; i++) {
        const isStar = stage >= 4 && (i % 2 === 0);
        const em = new THREE.Mesh(
          new THREE.OctahedronGeometry(isStar ? 0.011 : 0.0075, 0),
          new THREE.MeshBasicMaterial({ color: (i % 3 === 0) ? secondaryCol : primaryCol, transparent: true, opacity: 0.9 })
        );
        grp.add(em);
        fx.embers.push({
          mesh: em,
          baseZ: -0.06 - (i / emberCount) * 0.42,
          rad: 0.055 + (i % 3) * 0.016,
          spd: 2.6 + (i % 4) * 0.7 + stage * 0.4,
          phase: (i / emberCount) * Math.PI * 2,
          lift: stage >= 4 ? 0.035 : 0.018
        });
      }
    }

    // Stage 3+ (6+ kills): Counter-rotating twin energy ring + crackling plasma lightning arcs along receiver
    if (stage >= 3) {
      const gyro2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.082, 0.0038, 6, 20),
        new THREE.MeshBasicMaterial({ color: secondaryCol, transparent: true, opacity: 0.72 })
      );
      gyro2.position.set(0, 0.022, -0.26);
      gyro2.rotation.set(-0.38, -0.24, 0);
      grp.add(gyro2);
      fx.rings.push({ mesh: gyro2, sx: -0.45, sy: 0.3, sz: -4.2 });

      for (let a = 0; a < 3; a++) {
        const pts = [];
        const segs = 6;
        for (let s = 0; s <= segs; s++) {
          const t = s / segs;
          pts.push(new THREE.Vector3(
            (a - 1) * 0.028 + (s > 0 && s < segs ? (Math.random() - 0.5) * 0.022 : 0),
            0.052 + (s > 0 && s < segs ? Math.random() * 0.025 : 0),
            -0.02 - t * 0.42
          ));
        }
        const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const arcMat = new THREE.LineBasicMaterial({ color: a === 1 ? 0xffffff : primaryCol, transparent: true, opacity: 0.85 });
        const arcLine = new THREE.Line(arcGeo, arcMat);
        grp.add(arcLine);
        fx.arcs.push({ line: arcLine, phase: a * 2.1 });
      }
    }

    // Stage 4 (8+ kills — 星蚀觉醒 MAX): Outer prismatic overdrive halo + glowing crystal core crown + blazing barrel core
    if (stage >= 4) {
      const outerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.0045, 6, 22),
        new THREE.MeshBasicMaterial({ color: secondaryCol, transparent: true, opacity: 0.82 })
      );
      outerHalo.position.set(0, 0.022, -0.22);
      outerHalo.rotation.set(Math.PI * 0.42, 0.2, 0);
      grp.add(outerHalo);
      fx.rings.push({ mesh: outerHalo, sx: 0.85, sy: -0.7, sz: 5.0 });

      const barrelCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.024, 0.24, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: primaryCol, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
      );
      barrelCore.rotation.x = Math.PI / 2;
      barrelCore.position.set(0, 0.022, -0.38);
      grp.add(barrelCore);
      fx.coreGlows.push({ mesh: barrelCore, baseOp: 0.45 });
    }

    gunMesh.add(grp);
    gunMesh.userData.reactiveFx = fx;

    // Also boost gun skin's own emissive intensity proportionally with kill evolution stage!
    gunMesh.traverse(ch => {
      if (ch.isMesh && ch.material && ch.material.emissive && ch.material.emissiveIntensity > 0) {
        if (ch.userData._baseEmissive === undefined) ch.userData._baseEmissive = ch.material.emissiveIntensity;
        ch.material.emissiveIntensity = ch.userData._baseEmissive + stage * 0.28;
      }
    });
  }

  // ==================== SHARED OFFSCREEN 3D STUDIO ITEM THUMBNAIL RENDERER ====================
  let _thumbState = null;
  const _thumbCache = new Map();

  function _getThumbKey(item, wCells = 1, hCells = 1) {
    if (!item) return '';
    return `${item.id || ''}|${item.gearType || ''}|${item.gearId || item.unlockWeaponId || ''}|${item.skinId || ''}|${item.rarity || 'common'}|${JSON.stringify(item.mods || '')}|${wCells}x${hCells}`;
  }

  function _ensureThumbRenderer() {
    if (_thumbState) return _thumbState;
    if (typeof document === 'undefined' || typeof THREE === 'undefined') return null;
    if (window.SZ_DEVICE && window.SZ_DEVICE.isLowEnd) return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      const useMobile = !!(window.SZ_DEVICE && window.SZ_DEVICE.isMobile);
      const renderer = window.createSafeWebGLRenderer
        ? window.createSafeWebGLRenderer({ canvas, alpha: true, antialias: !useMobile, preserveDrawingBuffer: true })
        : new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !useMobile, preserveDrawingBuffer: true });
      if (!renderer) return null;
      renderer.setPixelRatio(1);
      if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.28;
      configureRendererColorSpace(renderer);
      renderer.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      if (typeof createStudioEnvMap === 'function') {
        try { scene.environment = createStudioEnvMap(renderer); } catch { }
      }
      const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 40);
      scene.add(new THREE.HemisphereLight(0xf6fbff, 0x203556, 1.55));
      const keyL = new THREE.DirectionalLight(0xfff8ee, 2.05);
      keyL.position.set(2.8, 4.2, 3.4);
      scene.add(keyL);
      const fillL = new THREE.DirectionalLight(0x9dd8ff, 0.95);
      fillL.position.set(-2.4, 2.0, 2.5);
      scene.add(fillL);
      const rimL = new THREE.DirectionalLight(0x2cf4ff, 1.35);
      rimL.position.set(-2.8, 1.6, -2.6);
      scene.add(rimL);
      const amberRim = new THREE.DirectionalLight(0xffcb66, 0.85);
      amberRim.position.set(2.6, -0.8, -2.2);
      scene.add(amberRim);

      _thumbState = { canvas, renderer, scene, cam, broken: false };
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        if (_thumbState && _thumbState.canvas === canvas) _thumbState = null;
      });
      return _thumbState;
    } catch (err) {
      return null;
    }
  }

  function getCachedItemThumb(item, wCells = 1, hCells = 1) {
    const k = _getThumbKey(item, wCells, hCells);
    return k ? (_thumbCache.get(k) || null) : null;
  }

  function renderItemThumb(item, wCells = 1, hCells = 1) {
    if (!item) return null;
    const key = _getThumbKey(item, wCells, hCells);
    if (_thumbCache.has(key)) return _thumbCache.get(key);
    const st = _ensureThumbRenderer();
    if (!st || st.broken) return null;
    try {
      const gl = st.renderer && st.renderer.getContext && st.renderer.getContext();
      if (gl && gl.isContextLost && gl.isContextLost()) {
        _thumbState = null;
        return null;
      }
    } catch { }

    let pivot = null;
    try {
      const cols = Math.max(1, Number(wCells) || 1);
      const rows = Math.max(1, Number(hCells) || 1);
      // 槍枝細節多，以兩倍取樣避免縮圖糊邊。
      const density = (item.unlockWeaponId || item.gearType === 'weapon') ? 2 : 1.5;
      const pxW = Math.min(640, Math.max(192, Math.round(cols * 108 * density)));
      const pxH = Math.min(480, Math.max(192, Math.round(rows * 108 * density)));
      if (st.canvas.width !== pxW || st.canvas.height !== pxH) {
        st.renderer.setSize(pxW, pxH, false);
      }

      const raw = createItem3DModel(item);
      const isLongGun = !!(item.unlockWeaponId || item.gearType === 'weapon');
      if (isLongGun) {
        raw.rotation.set(0.10, Math.PI * 0.46, 0.10);
      } else if (raw.userData.sideView || raw.getObjectByName('itemBody')?.userData.sideView) {
        raw.rotation.set(0.16, Math.PI * 0.34, 0.06);
      } else {
        raw.rotation.set(0.24, -0.56, 0.04);
      }
      raw.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(raw);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      pivot = new THREE.Group();
      raw.position.sub(center);
      pivot.add(raw);
      st.scene.add(pivot);

      const aspect = pxW / pxH;
      const fovRad = (28 * Math.PI) / 180;
      const padMult = isLongGun ? 1.06 : 1.18;
      const halfH = Math.max(size.y * 0.5, (size.x * 0.5) / Math.max(0.4, aspect), 0.05) * padMult;
      const dist = Math.max(0.36, halfH / Math.tan(fovRad * 0.5) + size.z * 0.52);

      st.cam.aspect = aspect;
      st.cam.position.set(0, 0, dist);
      st.cam.lookAt(0, 0, 0);
      st.cam.updateProjectionMatrix();

      st.renderer.clear(true, true, true);
      st.renderer.render(st.scene, st.cam);
      const url = st.canvas.toDataURL('image/png');
      st.scene.remove(pivot);
      pivot = null;

      if (url && url.length > 64) {
        if (_thumbCache.size > 360) {
          const firstKey = _thumbCache.keys().next().value;
          if (firstKey !== undefined) _thumbCache.delete(firstKey);
        }
        _thumbCache.set(key, url);
        return url;
      }
    } catch (e) {
      if (pivot && st.scene) try { st.scene.remove(pivot); } catch { }
      try {
        const gl = st.renderer && st.renderer.getContext && st.renderer.getContext();
        if (gl && gl.isContextLost && gl.isContextLost()) _thumbState = null;
      } catch { }
    }
    return null;
  }

  function hydrateItemThumbs(rootEl, itemLookupFn) {
    if (!rootEl || typeof itemLookupFn !== 'function') return;
    const nodes = Array.from(rootEl.querySelectorAll('.item-3d-wrap[data-thumb-key]'));
    if (!nodes.length) return;

    const batchId = (rootEl._thumbBatchId || 0) + 1;
    rootEl._thumbBatchId = batchId;
    let idx = 0;

    const applyThumb = (wrap, url) => {
      if (!wrap.isConnected) return;
      wrap.classList.remove('asset-loading');
      const img = wrap.querySelector('img.item-3d-thumb');
      if (!url || !img) {
        wrap.classList.add('thumb-fallback');
        return;
      }
      img.onload = () => {
        if (!wrap.isConnected) return;
        if (img.naturalWidth > 0) {
          img.classList.remove('is-broken');
          img.classList.add('loaded');
          wrap.classList.remove('asset-loading', 'thumb-fallback');
          wrap.classList.add('thumb-ready');
        } else {
          img.classList.remove('loaded');
          img.classList.add('is-broken');
          wrap.classList.remove('thumb-ready');
          wrap.classList.add('thumb-fallback');
        }
      };
      img.onerror = () => {
        if (!wrap.isConnected) return;
        img.classList.remove('loaded');
        img.classList.add('is-broken');
        wrap.classList.remove('asset-loading', 'thumb-ready');
        wrap.classList.add('thumb-fallback');
      };
      img.src = url;
    };

    const step = () => {
      if (!rootEl.isConnected || rootEl._thumbBatchId !== batchId) return;
      let count = 0;
      while (idx < nodes.length && count < 8) {
        const wrap = nodes[idx++];
        const item = itemLookupFn(wrap);
        if (!item) continue;
        const wC = Number(wrap.dataset.thumbW) || item.w || 1;
        const hC = Number(wrap.dataset.thumbH) || item.h || 1;
        const cached = getCachedItemThumb(item, wC, hC);
        if (cached) {
          applyThumb(wrap, cached);
          continue;
        }
        // 先等正式槍模與所有已裝配件 GLB 到位再拍縮圖，避免把備援外形永久存進快取。
        const gunId = item.unlockWeaponId || (item.gearType === 'weapon' ? item.gearId : '');
        const modIds = Object.values(item.mods || {}).filter(v => v && v !== 'none');
        const waitTasks = [];
        if (gunId && window.GameGLB?.ensureWeaponLoaded && !GameGLB.hasRaw('builtin_weapon_' + gunId)) {
          waitTasks.push(GameGLB.ensureWeaponLoaded(gunId));
        }
        if (window.GameGLB?.ensurePartLoaded) {
          for (const mid of modIds) {
            if (!GameGLB.hasRaw('part_' + mid)) waitTasks.push(GameGLB.ensurePartLoaded(mid));
          }
        }
        if (waitTasks.length) {
          wrap.classList.add('asset-loading');
          Promise.all(waitTasks).then(results => {
            if (!wrap.isConnected) return;
            const ok = results.every(Boolean);
            const url = ok ? renderItemThumb(item, wC, hC) : null;
            applyThumb(wrap, url);
          }).catch(() => applyThumb(wrap, null));
          continue;
        }
        const url = renderItemThumb(item, wC, hC);
        applyThumb(wrap, url);
        count++;
      }
      if (idx < nodes.length && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(step);
      }
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(step);
    else step();
  }

  // ==================== 6 SCULPTED CYBERPUNK 3D VEHICLES (ATV / LUNAR / TRUCK / MOTO / HELI / JET) ====================
  // Build 246：載具整組硬表面化（輪胎 12 邊、旋翼／艙罩透明件不動）。
  function createCyberVehicleModel(type = 'atv') {
    return hardenSurfaceGroup(createCyberVehicleModelRaw(type));
  }
  function createCyberVehicleModelRaw(type = 'atv') {
    const typeColors = {
      atv: 0x2cf4ff,
      lunar: 0xffd038,
      truck: 0xff7a18,
      moto: 0xff2a85,
      heli: 0x38bdf8,
      jet: 0xa78bfa
    };
    const pal = makeCyberGearPalette(typeColors[type] || 0x2cf4ff);
    const glassM = new THREE.MeshStandardMaterial({ color: 0x0b1626, roughness: 0.10, metalness: 0.92, transparent: true, opacity: 0.78 });
    const tireM = new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.82, metalness: 0.18 });
    const goldFoilM = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.88 });
    const g = new THREE.Group();
    const wheels = [];
    let mainRotor = null;
    let tailRotor = null;
    let dish = null;
    const afterburners = [];

    function addCyberWheel(wx, wy, wz, rad, width, rimMat) {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      const tire = cyl(rad, rad, width, 12, tireM, 0, 0, 0, 0, Math.PI / 2);
      const hub = cyl(rad * 0.56, rad * 0.56, width + 0.02, 8, pal.titaniumM, 0, 0, 0, 0, Math.PI / 2);
      const ringL = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.68, rad * 0.08, 5, 12), rimMat || pal.neonM);
      ringL.rotation.y = Math.PI / 2;
      ringL.position.x = -width * 0.51;
      const ringR = ringL.clone();
      ringR.position.x = width * 0.51;
      wg.add(tire, hub, ringL, ringR);
      g.add(wg);
      wheels.push(wg);
      return wg;
    }

    if (type === 'atv') {
      // Cyber 4x4 Tactical ATV
      const hull = makeBeveledPoly([[-1.05, 0.22], [1.08, 0.26], [1.26, 0.52], [0.65, 0.78], [-0.55, 0.78], [-1.18, 0.50]], 1.05, pal.carbonM, 0.03);
      hull.rotation.y = Math.PI / 2;
      hull.position.set(0, 0.42, 0);
      g.add(hull);
      const cowl = makeBeveledPoly([[-0.45, 0.78], [0.58, 0.78], [1.05, 0.56], [0.35, 0.94], [-0.40, 0.94]], 0.92, pal.alloyM, 0.025);
      cowl.rotation.y = Math.PI / 2;
      cowl.position.set(0, 0.42, 0);
      g.add(cowl);
      // Roll cage bars + headlights + bull-bar
      [-0.42, 0.42].forEach(rx => {
        g.add(cyl(0.03, 0.03, 0.85, 8, pal.titaniumM, rx, 1.32, 0.15, 0.48, 0));
        g.add(cyl(0.03, 0.03, 0.85, 8, pal.titaniumM, rx, 1.32, -0.35, -0.35, 0));
        g.add(bevelBox(0.18, 0.09, 0.08, pal.neonM, rx * 0.75, 0.92, 1.24, 0.01));
      });
      g.add(cyl(0.03, 0.03, 0.88, 8, pal.titaniumM, 0, 1.66, -0.10, 0, Math.PI / 2));
      g.add(bevelBox(1.12, 0.05, 0.06, pal.neonM, 0, 0.70, -1.16, 0.01));
      [[-0.74, 0.92], [0.74, 0.92], [-0.74, -0.92], [0.74, -0.92]].forEach(([wx, wz]) => addCyberWheel(wx, 0.42, wz, 0.42, 0.34, pal.neonM));
    } else if (type === 'lunar') {
      // 6x6 Cyber Lunar Explorer Rover
      const deck = makeBeveledPoly([[-1.45, 0.25], [1.45, 0.25], [1.62, 0.58], [1.20, 0.85], [-1.35, 0.85], [-1.60, 0.55]], 1.48, pal.carbonM, 0.04);
      deck.rotation.y = Math.PI / 2;
      deck.position.set(0, 0.44, 0);
      g.add(deck);
      g.add(bevelBox(1.56, 0.18, 2.55, goldFoilM, 0, 0.78, -0.05, 0.02));
      // Pressurized domed glass cockpit
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), glassM);
      dome.scale.set(0.95, 0.78, 1.15);
      dome.position.set(0, 1.22, 0.52);
      g.add(dome);
      const canopyFrame = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.04, 8, 20), pal.alloyM);
      canopyFrame.rotation.x = Math.PI / 2;
      canopyFrame.scale.set(0.96, 1.16, 1);
      canopyFrame.position.set(0, 1.24, 0.52);
      g.add(canopyFrame);
      // Twin angled solar panels + rotating radar dish
      [-1, 1].forEach(s => {
        const wing = bevelBox(0.95, 0.04, 1.35, pal.alloyM, s * 1.15, 1.22, -0.58, 0.01);
        wing.rotation.z = s * 0.24;
        g.add(wing);
        g.add(bevelBox(0.86, 0.02, 0.06, pal.neonM, s * 1.15, 1.25, -0.58, 0.005));
      });
      const dishGrp = new THREE.Group();
      dishGrp.position.set(0, 1.56, -1.05);
      const para = cyl(0.38, 0.06, 0.18, 14, pal.titaniumM, 0, 0.12, 0, 0.65, 0);
      const dPin = cyl(0.015, 0.015, 0.26, 6, pal.neonM, 0, 0.18, 0.08, 0.65, 0);
      dishGrp.add(para, dPin);
      g.add(dishGrp);
      dish = dishGrp;
      [-0.96, 0.96].forEach(wx => [-1.18, 0, 1.18].forEach(wz => addCyberWheel(wx, 0.44, wz, 0.44, 0.30, pal.neonM)));
    } else if (type === 'truck') {
      // Armored Cyber-Hauler 6x6 Truck
      const cab = makeBeveledPoly([[0.35, 0.45], [1.95, 0.45], [2.25, 0.95], [1.72, 1.92], [0.35, 1.98]], 1.88, pal.alloyM, 0.05);
      cab.rotation.y = Math.PI / 2;
      cab.position.set(0, 0.36, 0);
      g.add(cab);
      const windshield = bevelBox(1.68, 0.55, 0.08, glassM, 0, 1.65, 1.88, 0.01);
      windshield.rotation.x = -0.45;
      g.add(windshield);
      g.add(bevelBox(1.86, 0.10, 0.10, pal.neonM, 0, 1.24, 2.22, 0.01));
      // Reinforced flatbed + glowing energy canisters
      const bed = bevelBox(1.94, 0.62, 2.65, pal.carbonM, 0, 1.06, -0.95, 0.04);
      g.add(bed);
      [-0.52, 0.52].forEach(cx => {
        g.add(cyl(0.24, 0.24, 2.1, 10, pal.titaniumM, cx, 1.56, -0.98, Math.PI / 2, 0));
        g.add(bevelBox(0.10, 0.08, 1.85, pal.neonM, cx, 1.79, -0.98, 0.01));
      });
      [-1.08, 1.08].forEach(wx => [1.55, -0.45, -1.72].forEach(wz => addCyberWheel(wx, 0.52, wz, 0.52, 0.38, pal.neonM)));
    } else if (type === 'moto') {
      // Sleek Cyberpunk Neon-Ring Superbike
      const frame = makeBeveledPoly([[-0.98, 0.30], [0.95, 0.30], [1.18, 0.68], [0.58, 1.04], [-0.15, 0.88], [-0.95, 0.96]], 0.34, pal.carbonM, 0.03);
      frame.rotation.y = Math.PI / 2;
      frame.position.set(0, 0.25, 0);
      g.add(frame);
      const fairing = makeBeveledPoly([[0.15, 0.65], [1.22, 0.65], [0.70, 1.08], [0.05, 0.92]], 0.38, pal.alloyM, 0.03);
      fairing.rotation.y = Math.PI / 2;
      fairing.position.set(0, 0.26, 0);
      g.add(fairing);
      const screen = bevelBox(0.30, 0.32, 0.06, glassM, 0, 1.24, 0.78, 0.01);
      screen.rotation.x = -0.68;
      g.add(screen);
      g.add(cyl(0.022, 0.022, 0.66, 8, pal.titaniumM, 0, 1.15, 0.52, 0, Math.PI / 2));
      [-0.14, 0.14].forEach(ex => g.add(cyl(0.05, 0.065, 0.42, 8, pal.neonM, ex, 0.62, -0.96, Math.PI / 2 + 0.18, 0)));
      addCyberWheel(0, 0.38, 0.86, 0.38, 0.22, pal.neonM);
      addCyberWheel(0, 0.38, -0.84, 0.38, 0.26, pal.neonM);
    } else if (type === 'heli') {
      // Cyber Stealth Attack Helicopter
      const fuse = makeBeveledPoly([[-1.6, 0.35], [1.55, 0.35], [2.25, 0.72], [1.30, 1.48], [-0.95, 1.56], [-1.75, 0.96]], 1.25, pal.carbonM, 0.05);
      fuse.rotation.y = Math.PI / 2;
      fuse.position.set(0, 0.38, 0);
      g.add(fuse);
      const canopy = makeBeveledPoly([[0.65, 0.82], [2.12, 0.72], [1.32, 1.44], [0.60, 1.42]], 1.06, glassM, 0.03);
      canopy.rotation.y = Math.PI / 2;
      canopy.position.set(0, 0.40, 0);
      g.add(canopy);
      // Landing skids + stub missile wings + neon trim
      [-0.82, 0.82].forEach(sx => {
        g.add(cyl(0.04, 0.04, 2.7, 8, pal.titaniumM, sx, 0.10, 0.15, Math.PI / 2, 0));
        g.add(cyl(0.032, 0.032, 0.55, 6, pal.titaniumM, sx * 0.85, 0.32, 0.82, 0, sx > 0 ? -0.35 : 0.35));
        g.add(cyl(0.032, 0.032, 0.55, 6, pal.titaniumM, sx * 0.85, 0.32, -0.58, 0, sx > 0 ? -0.35 : 0.35));
        g.add(bevelBox(1.15, 0.10, 0.65, pal.alloyM, sx * 1.32, 1.26, 0.10, 0.02));
        g.add(cyl(0.14, 0.14, 0.72, 10, pal.neonM, sx * 1.58, 1.18, 0.16, Math.PI / 2, 0));
      });
      // Swept tail boom + ducted Fenestron tail rotor
      g.add(bevelBox(0.34, 0.40, 2.65, pal.alloyM, 0, 1.35, -2.55, 0.03));
      const fin = makeBeveledPoly([[0, 0], [-0.75, 1.05], [-1.15, 1.05], [-0.45, 0]], 0.14, pal.carbonM, 0.02);
      fin.rotation.y = Math.PI / 2;
      fin.position.set(0, 1.45, -3.55);
      g.add(fin);
      const tRotor = new THREE.Group();
      tRotor.position.set(0.16, 1.88, -3.90);
      for (let bi = 0; bi < 4; bi++) {
        const b = bevelBox(0.03, 0.68, 0.09, pal.neonM, 0, 0, 0, 0.005);
        b.rotation.x = bi * (Math.PI / 4);
        tRotor.add(b);
      }
      g.add(tRotor);
      tailRotor = tRotor;
      // 4-blade main rotor
      const mRotor = new THREE.Group();
      mRotor.position.set(0, 2.18, -0.10);
      mRotor.add(cyl(0.16, 0.20, 0.34, 12, pal.titaniumM, 0, -0.12, 0));
      for (let bi = 0; bi < 4; bi++) {
        const arm = new THREE.Group();
        arm.rotation.y = bi * (Math.PI / 2);
        arm.add(bevelBox(0.22, 0.03, 3.35, pal.carbonM, 0, 0, 1.72, 0.005));
        arm.add(bevelBox(0.10, 0.034, 0.42, pal.neonM, 0, 0, 3.15, 0.004));
        mRotor.add(arm);
      }
      g.add(mRotor);
      mainRotor = mRotor;
    } else {
      // Stealth Cyber-Delta Fighter Jet
      const body = makeBeveledPoly([[-2.25, 0.15], [2.45, 0.15], [3.35, 0.42], [1.75, 0.78], [-1.95, 0.72]], 0.96, pal.carbonM, 0.04);
      body.rotation.y = Math.PI / 2;
      body.position.set(0, 0.62, 0);
      g.add(body);
      // Bubble canopy
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), glassM);
      canopy.scale.set(0.86, 0.72, 2.25);
      canopy.position.set(0, 1.26, 1.15);
      g.add(canopy);
      // Swept Delta Wings + Canted V-Tails
      [-1, 1].forEach(s => {
        const wing = makeBeveledPoly([[0, 0], [s * 2.55, -1.65], [s * 2.55, -2.25], [0, -2.15]], 0.09, pal.alloyM, 0.02);
        wing.rotation.x = -Math.PI / 2;
        wing.position.set(s * 0.45, 0.88, 0.75);
        g.add(wing);
        const edge = bevelBox(0.06, 0.05, 1.75, pal.neonM, s * 2.95, 0.88, -1.25, 0.005);
        g.add(edge);
        const vTail = makeBeveledPoly([[0, 0], [-0.95, 0.88], [-1.35, 0.88], [-0.35, 0]], 0.07, pal.alloyM, 0.015);
        vTail.rotation.y = Math.PI / 2;
        vTail.rotation.z = s * 0.42;
        vTail.position.set(s * 0.42, 1.15, -1.45);
        g.add(vTail);
        // Twin afterburner cones
        const cone = cyl(0.24, 0.16, 0.45, 12, pal.titaniumM, s * 0.28, 0.92, -2.35, Math.PI / 2, 0);
        g.add(cone);
        const flame = cyl(0.18, 0.02, 0.78, 10, pal.neonM, s * 0.28, 0.92, -2.82, Math.PI / 2, 0);
        g.add(flame);
        afterburners.push(flame);
      });
      // Nose landing wheel + twin rear wheels (skids retracted cleanly)
      addCyberWheel(0, 0.28, 1.75, 0.24, 0.16, pal.neonM);
      addCyberWheel(-0.68, 0.28, -0.75, 0.26, 0.18, pal.neonM);
      addCyberWheel(0.68, 0.28, -0.75, 0.26, 0.18, pal.neonM);
    }

    g.userData = { vehicleType: type, wheels, mainRotor, tailRotor, afterburners, dish };
    return g;
  }

  return { WALKER_GEAR_FIT: window.EquipmentVisuals?.fitAndMaskRules, configureRendererColorSpace, convertSceneColorsToLinear, createStudioEnvMap, createFirstPersonArms, updateFirstPersonArmsIK, updateFirstPersonArmsToTargets, createWeaponModel, addWeaponDetail, createKnifeModel, createOperatorPreviewModel, computeCharacterIdleOffsets, updateCharacterIdleMotion, alignIdleWeaponToHands, updateCharacterSecondaryMotion, updateThirdPersonKnifeMotion, createEjectedMag, createBotModel, createRemotePlayerModel, createCrateModel, createItem3DModel, createCollectionShowcase, createDroppedItemModel, createThrowableModel, createThrowableDeployedForm, applyWeaponReactiveStage, createCyberVehicleModel, renderItemThumb, getCachedItemThumb, hydrateItemThumbs };
})();
