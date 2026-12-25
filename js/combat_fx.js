// Modular Delta Force / COD DMZ Combat VFX & Tactical Telemetry Overlay (Zero-GC Pooled DOM)
window.GameCombatFX = (function () {
  const POOL_SIZE = 14;
  let layer = null;
  let pool = [];
  let poolIdx = 0;
  let lowHpEl = null;
  let dirArcEl = null;
  let bossEl = null;
  let breathEl = null;
  let breathFillEl = null;
  let reconnectEl = null;
  let armorBreakEl = null;
  let killPulseEl = null;

  let arcTimer = null;
  let bossTimer = null;
  let armorBreakTimer = null;
  let killPulseTimer = null;
  let lastLowHpState = false;
  let lastLowHpBucket = -1;
  let lastBreathActive = false;
  let lastBreathPct = -1;

  function ensureLayer() {
    if (layer && layer.isConnected) return true;
    const hud = document.getElementById('hud-screen');
    if (!hud) return false;

    layer = document.getElementById('combat-fx-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'combat-fx-layer';
      layer.className = 'combat-fx-layer';
      hud.appendChild(layer);
    }

    lowHpEl = document.createElement('div');
    lowHpEl.id = 'combat-lowhp-vignette';
    lowHpEl.className = 'combat-lowhp-vignette';

    dirArcEl = document.createElement('div');
    dirArcEl.id = 'combat-dir-arc';
    dirArcEl.className = 'combat-dir-arc';
    dirArcEl.innerHTML = '<div class="cfx-arc-wedge"></div>';

    bossEl = document.createElement('div');
    bossEl.id = 'combat-boss-telegraph';
    bossEl.className = 'combat-boss-telegraph hidden';

    breathEl = document.createElement('div');
    breathEl.id = 'combat-breath-pill';
    breathEl.className = 'combat-breath-pill hidden';
    breathEl.innerHTML = '<span>🫁 屏息稳镜</span><div class="cfx-breath-track"><div class="cfx-breath-fill"></div></div>';
    breathFillEl = breathEl.querySelector('.cfx-breath-fill');

    reconnectEl = document.createElement('div');
    reconnectEl.id = 'combat-reconnect-banner';
    reconnectEl.className = 'combat-reconnect-banner hidden';

    armorBreakEl = document.createElement('div');
    armorBreakEl.id = 'combat-armor-break';
    armorBreakEl.className = 'combat-armor-break';
    armorBreakEl.innerHTML = '<div class="cfx-armor-break-pill">🛡️ 护甲击碎 · 迅速掩蔽</div>';

    killPulseEl = document.createElement('div');
    killPulseEl.id = 'combat-kill-pulse';
    killPulseEl.className = 'combat-kill-pulse';

    layer.innerHTML = '';
    layer.appendChild(lowHpEl);
    layer.appendChild(dirArcEl);
    layer.appendChild(bossEl);
    layer.appendChild(breathEl);
    layer.appendChild(reconnectEl);
    layer.appendChild(armorBreakEl);
    layer.appendChild(killPulseEl);

    pool = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      const span = document.createElement('span');
      span.className = 'cfx-dmg';
      layer.appendChild(span);
      pool.push(span);
    }
    poolIdx = 0;
    return true;
  }

  function init() {
    ensureLayer();
    reset();
  }

  function reset() {
    lastLowHpState = false;
    lastLowHpBucket = -1;
    lastBreathActive = false;
    lastBreathPct = -1;
    if (arcTimer) { clearTimeout(arcTimer); arcTimer = null; }
    if (bossTimer) { clearTimeout(bossTimer); bossTimer = null; }
    if (armorBreakTimer) { clearTimeout(armorBreakTimer); armorBreakTimer = null; }
    if (killPulseTimer) { clearTimeout(killPulseTimer); killPulseTimer = null; }
    if (lowHpEl) {
      lowHpEl.classList.remove('low-hp');
      lowHpEl.style.removeProperty('--lowhp-alpha');
    }
    if (dirArcEl) dirArcEl.classList.remove('active', 'heavy');
    if (bossEl) bossEl.classList.add('hidden');
    if (breathEl) breathEl.classList.add('hidden');
    if (reconnectEl) reconnectEl.classList.add('hidden');
    if (armorBreakEl) armorBreakEl.classList.remove('active');
    if (killPulseEl) killPulseEl.className = 'combat-kill-pulse';
    for (const k in laneState) { laneState[k].n = 0; laneState[k].t = 0; }
    poolIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      pool[i].className = 'cfx-dmg';
      pool[i].textContent = '';
    }
  }

  // ===== #4 戰鬥回饋分層：色溫＋錨點分流，飄字永不壓在準星上 =====
  // 致命類（爆頭）＝暖色、右上；防禦類（破甲／護甲）＝冷色、左上／右側；肉傷＝中性白、右下
  const HIT_ANCHORS = {
    head:  { ox: 28,  oy: -32, lane: -15 },
    break: { ox: -36, oy: -26, lane: -15 },
    armor: { ox: 32,  oy: -6,  lane: -13 },
    flesh: { ox: 22,  oy: 14,  lane: 13 }
  };
  const laneState = { head: { n: 0, t: 0 }, break: { n: 0, t: 0 }, armor: { n: 0, t: 0 }, flesh: { n: 0, t: 0 } };
  const LANE_WINDOW_MS = 480;  // 連續命中在此時間窗內依序錯開車道，避免疊字
  const LANE_COUNT = 3;

  function getViewport() {
    const vp = window.getGameViewportSize ? window.getGameViewportSize() : null;
    return { w: (vp && vp.width) || window.innerWidth || 1280, h: (vp && vp.height) || window.innerHeight || 720 };
  }

  function showHit({ dmg = 0, isHead = false, armorHit = false, armorBroken = false, x = null, y = null } = {}) {
    if (!ensureLayer() || !pool.length) return;
    const node = pool[poolIdx];
    poolIdx = (poolIdx + 1) % pool.length;

    let kind = 'flesh';
    let text = `-${Math.round(dmg)}`;
    if (armorBroken) {
      kind = 'break';
      text = `💥 破甲 -${Math.round(dmg)}`;
    } else if (isHead) {
      kind = 'head';
      text = `☠️ -${Math.round(dmg)}`;
    } else if (armorHit) {
      kind = 'armor';
      text = `🛡️ -${Math.round(dmg)}`;
    }
    const cls = 'cfx-dmg ' + kind;

    const { w: vw, h: vh } = getViewport();
    const cx = vw * 0.5, cy = vh * 0.5;
    const hasPt = typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y);
    const a = HIT_ANCHORS[kind];
    const now = performance.now();
    const ls = laneState[kind];
    ls.n = (now - ls.t) < LANE_WINDOW_MS ? (ls.n + 1) % LANE_COUNT : 0;
    ls.t = now;
    const jx = (Math.random() - 0.5) * 8;
    const jy = (Math.random() - 0.5) * 6;
    let px = (hasPt ? x : cx) + a.ox + jx;
    let py = (hasPt ? y : cy) + a.oy + a.lane * ls.n + jy;

    // 準星淨空區：落在半徑內就沿錨點方向推出圈外（手機準星較小，半徑略縮）
    const R = vw <= 900 ? 50 : 62;
    let dx = px - cx, dy = py - cy;
    let d = Math.hypot(dx, dy);
    if (d < R) {
      if (d < 1) { dx = a.ox; dy = a.oy; d = Math.hypot(dx, dy) || 1; }
      px = cx + (dx / d) * R;
      py = cy + (dy / d) * R;
    }
    px = Math.max(40, Math.min(vw - 40, px));
    py = Math.max(40, Math.min(vh - 40, py));

    node.style.left = `${px.toFixed(1)}px`;
    node.style.top = `${py.toFixed(1)}px`;
    node.textContent = text;
    node.className = 'cfx-dmg';
    requestAnimationFrame(() => {
      if (node && node.isConnected) node.className = cls + ' show';
    });
  }

  function showIncomingArc(relAngleRad, heavy = false) {
    if (!ensureLayer() || !dirArcEl) return;
    const deg = (relAngleRad * 180) / Math.PI;
    dirArcEl.style.transform = `translate(-50%, -50%) rotate(${deg.toFixed(1)}deg)`;
    dirArcEl.classList.remove('active', 'heavy');
    requestAnimationFrame(() => {
      if (!dirArcEl || !dirArcEl.isConnected) return;
      dirArcEl.classList.add('active');
      if (heavy) dirArcEl.classList.add('heavy');
    });
    if (arcTimer) clearTimeout(arcTimer);
    arcTimer = setTimeout(() => {
      if (dirArcEl) dirArcEl.classList.remove('active', 'heavy');
    }, 680);
  }

  function updateVitals(hp, maxHp = 100) {
    if (!lowHpEl) return;
    const ratio = maxHp > 0 ? hp / maxHp : 0;
    const isLow = hp > 0 && (hp <= 35 || ratio <= 0.35);
    if (isLow !== lastLowHpState) {
      lastLowHpState = isLow;
      lowHpEl.classList.toggle('low-hp', isLow);
      if (!isLow) {
        lastLowHpBucket = -1;
        lowHpEl.style.removeProperty('--lowhp-alpha');
      }
    }
    if (isLow) {
      const bucket = Math.max(1, Math.min(10, Math.round((1 - Math.min(1, hp / 35)) * 10)));
      if (bucket !== lastLowHpBucket) {
        lastLowHpBucket = bucket;
        const alpha = (0.28 + bucket * 0.045).toFixed(2);
        lowHpEl.style.setProperty('--lowhp-alpha', alpha);
      }
    }
  }

  function showBossTelegraph(name = 'BOSS', text = '高能火力锁定 · 寻找掩体') {
    if (!ensureLayer() || !bossEl) return;
    bossEl.textContent = `⚠️ ${name} · ${text}`;
    bossEl.classList.remove('hidden');
    if (bossTimer) clearTimeout(bossTimer);
    bossTimer = setTimeout(() => {
      if (bossEl) bossEl.classList.add('hidden');
    }, 1800);
  }

  function setHoldBreath(active, ratio = 1) {
    if (!breathEl) return;
    const nextActive = !!active;
    if (nextActive !== lastBreathActive) {
      lastBreathActive = nextActive;
      breathEl.classList.toggle('hidden', !nextActive);
    }
    if (nextActive && breathFillEl) {
      const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
      if (pct !== lastBreathPct) {
        lastBreathPct = pct;
        breathFillEl.style.width = `${pct}%`;
      }
    }
  }

  function setReconnectState(visible, text = '🔄 网络波动 · 正在无损重连回战局...') {
    if (!ensureLayer() || !reconnectEl) return;
    reconnectEl.textContent = text;
    reconnectEl.classList.toggle('hidden', !visible);
  }

  function showPlayerArmorBreak() {
    if (!ensureLayer() || !armorBreakEl) return;
    armorBreakEl.classList.remove('active');
    requestAnimationFrame(() => {
      if (armorBreakEl && armorBreakEl.isConnected) armorBreakEl.classList.add('active');
    });
    if (armorBreakTimer) clearTimeout(armorBreakTimer);
    armorBreakTimer = setTimeout(() => {
      if (armorBreakEl) armorBreakEl.classList.remove('active');
    }, 1150);
  }

  function showKillPulse(streak = 1, isHead = false) {
    if (!ensureLayer() || !killPulseEl) return;
    const cls = streak >= 2 ? 'combat-kill-pulse mega' : (isHead ? 'combat-kill-pulse head' : 'combat-kill-pulse norm');
    killPulseEl.className = 'combat-kill-pulse';
    requestAnimationFrame(() => {
      if (killPulseEl && killPulseEl.isConnected) killPulseEl.className = cls + ' active';
    });
    if (killPulseTimer) clearTimeout(killPulseTimer);
    killPulseTimer = setTimeout(() => {
      if (killPulseEl) killPulseEl.className = 'combat-kill-pulse';
    }, 440);
  }

  // 摸金高價值物提示：固定錨在畫面下方中央（背包/搜刮面板之上、遠離準星與頂部破甲警示），暖金／熱紅色溫
  let lootEl = null;
  let lootTimer = null;
  const LOOT_TIER_LABEL = { epic: '史诗', gold: '大金', red: '大红' };
  function showLootReveal({ name = '', rarity = 'gold', value = 0 } = {}) {
    const tier = (rarity === 'legendary' || rarity === 'mythic') ? 'red' : rarity;
    if (!LOOT_TIER_LABEL[tier]) return;
    if (!lootEl || !lootEl.isConnected) {
      lootEl = document.createElement('div');
      lootEl.id = 'cfx-loot-reveal';
      lootEl.className = 'cfx-loot-reveal';
      lootEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(lootEl);
    }
    lootEl.textContent = `● ${LOOT_TIER_LABEL[tier]} · ${name}${value ? `  ✦${Math.round(value).toLocaleString()}` : ''}`;
    lootEl.className = 'cfx-loot-reveal';
    requestAnimationFrame(() => {
      if (lootEl && lootEl.isConnected) lootEl.className = `cfx-loot-reveal t-${tier} show`;
    });
    if (lootTimer) clearTimeout(lootTimer);
    lootTimer = setTimeout(() => { if (lootEl) lootEl.className = 'cfx-loot-reveal'; }, tier === 'red' ? 2200 : 1700);
  }

  // ===== 枪皮专属击杀终结（3D）：每款独立几何与时间曲线，局部 +Z 朝向玩家、X 为横向 =====
  let killGeo = null;
  function getKillGeo(THREE) {
    // 索引平滑球體取代舊版非索引 IcosahedronGeometry(r, 2)（單顆微粒 320 面/960 頂點 → 56 面/36 頂點，省 82% 面與 96% 頂點且更圓潤）
    if (!killGeo) killGeo = { box: new THREE.BoxGeometry(1, 1, 1), octa: new THREE.SphereGeometry(0.85, 7, 5), tetra: new THREE.SphereGeometry(0.8, 6, 4) };
    return killGeo;
  }

  function buildSkinKill(THREE, cfg, { isHead = false, lite = false, scale = 1 } = {}) {
    const G = getKillGeo(THREE);
    const grp = new THREE.Group();
    const root = new THREE.Group();
    root.scale.setScalar(scale);
    grp.add(root);
    const mats = [];
    const life = cfg.life;
    const [c1, c2, c3] = cfg.colors;
    const mat = (color, peak = 0.9) => {
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: peak, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      m.userData.peak = peak;
      mats.push(m);
      return m;
    };
    const mesh = (geo, m, parent = root) => {
      const o = new THREE.Mesh(geo, m);
      o.userData.sharedGeo = true;
      parent.add(o);
      return o;
    };
    const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
    const zAxis = V(0, 0, 1);
    // 以 a→b 拉一根细条；k 为生长比例
    const bar = (m, a, b, th, parent = root) => {
      const o = mesh(G.box, m, parent);
      const d = b.clone().sub(a);
      const len = d.length() || 0.001;
      o.quaternion.setFromUnitVectors(zAxis, d.normalize());
      o.userData.set = (k = 1) => {
        const l = Math.max(0.001, len * k);
        o.visible = k > 0.001;
        o.scale.set(th, th, l);
        o.position.copy(a).addScaledVector(d, l / 2);
      };
      o.userData.set(1);
      return o;
    };
    const clamp = v => Math.max(0, Math.min(1, v));
    const ease = v => 1 - Math.pow(1 - clamp(v), 3);
    const span = (t, a, b) => clamp((t - a) / (b - a));
    const headAt = isHead ? 0.02 : 0;
    const y = isHead ? 1.55 : 1.18;
    const headDot = isHead ? mesh(G.octa, mat(c1, 1)) : null;
    if (headDot) headDot.position.set(0, 1.72, 0);
    let step;

    switch (cfg.type) {
      case 'zero_bite': { // 两枚不等长直角量规扣成缺角方印
        const m = mat(c1), dim = mat(c2);
        const half = (w, h, sx) => {
          const g = new THREE.Group(); root.add(g);
          const a = bar(m, V(0, 0), V(-sx * w, 0), 0.028, g), b = bar(m, V(0, 0), V(0, -sx * h), 0.028, g);
          return { g, a, b };
        };
        const L = half(0.34, 0.22, -1), R = half(0.24, 0.30, 1);
        const dot = mesh(G.box, dim); dot.position.set(0, y, 0); dot.scale.setScalar(0.04);
        step = t => {
          const k = ease(span(t, 0.09 - headAt, 0.22 - headAt)), off = 0.36 - 0.18 * k;
          L.g.position.set(-off, y + off * 0.7, 0); R.g.position.set(off, y - off * 0.7, 0);
          const e = 1 - span(t, 0.22, life * 0.95);
          for (const h of [L, R]) { h.a.userData.set(e); h.b.userData.set(e); }
        };
        break;
      }
      case 'vein_creep': { // 贴地三条折枝分叉，再自外端逆向腐蚀
        const m = mat(c1), dim = mat(c2);
        const seed = mesh(G.octa, m); seed.position.set(0, 0.07, 0.1); seed.scale.setScalar(0.07);
        const bars = [];
        const branches = lite ? [0.3, 2.4, 4.4] : [0.2, 2.3, 4.3];
        branches.forEach((ang, bi) => {
          let p = V(0, 0.05, 0);
          for (let s = 0; s < 3; s++) {
            const a2 = ang + (s % 2 ? -0.55 : 0.4) + bi * 0.05;
            const q = p.clone().add(V(Math.cos(a2) * 0.29, 0, Math.sin(a2) * 0.29));
            bars.push({ o: bar(s ? dim : m, p, q, 0.035 - s * 0.008), s });
            if (!lite && s === 1) bars.push({ o: bar(dim, q, q.clone().add(V(Math.cos(a2 + 1.1) * 0.18, 0, Math.sin(a2 + 1.1) * 0.18)), 0.012), s: 2 });
            p = q;
          }
        });
        step = t => {
          for (const b of bars) {
            const grow = span(t, 0.14 - headAt + b.s * 0.12, 0.26 - headAt + b.s * 0.12);
            const rot = span(t, 0.54 + (2 - b.s) * 0.12, 0.68 + (2 - b.s) * 0.12);
            b.o.userData.set(grow * (1 - rot));
          }
        };
        break;
      }
      case 'deep_breaker': { // 错高电极、三跳折线、骤灭后水珠上浮
        const m = mat(c1), dim = mat(c2);
        const ends = [V(-0.45, y + 0.14), V(0.45, y - 0.14)];
        const poles = ends.map(p => { const o = mesh(G.box, dim); o.position.copy(p); o.scale.set(0.05, 0.2, 0.05); return o; });
        const hops = [];
        const n = lite ? 2 : 3;
        for (let h = 0; h < n; h++) {
          const segs = [];
          let p = ends[0].clone();
          for (let i = 1; i <= 4; i++) {
            const q = ends[0].clone().lerp(ends[1], i / 4);
            if (i < 4) q.y += (i % 2 ? 1 : -1) * (0.1 + h * 0.05) * (h % 2 ? -1 : 1);
            segs.push(bar(m, p, q, 0.018));
            p = q;
          }
          hops.push(segs);
        }
        const drops = [];
        for (let i = 0; i < (lite ? 4 : 8); i++) {
          const o = mesh(G.octa, dim); o.scale.setScalar(0.022);
          drops.push({ o, x: -0.4 + i * 0.11, y: y - 0.1 + (i % 3) * 0.08 });
        }
        step = t => {
          hops.forEach((segs, h) => segs.forEach(o => { o.visible = t >= 0.065 - headAt + h * 0.065 && t < 0.26; }));
          poles.forEach(o => { o.visible = t < 0.26; });
          drops.forEach((d, i) => { d.o.visible = t >= 0.26; d.o.position.set(d.x, d.y + (t - 0.26) * (0.35 + (i % 3) * 0.12), 0); });
        };
        break;
      }
      case 'phase_shear': { // 五条平行细带，奇偶行反向切移后逐格消隐
        const m = mat(c1), dim = mat(c2);
        const rows = [];
        const cells = lite ? 4 : 6, w = 0.7 / cells;
        for (let r = 0; r < 5; r++) {
          const list = [];
          for (let c = 0; c < cells; c++) {
            const o = mesh(G.box, r % 2 ? dim : m);
            o.scale.set(w * 0.94, 0.03, 0.012);
            list.push({ o, x: -0.35 + w * (c + 0.5), y: y + 0.3 - r * 0.15 });
          }
          rows.push(list);
        }
        step = t => {
          const shift = 0.38 * ease(span(t, 0.08 - headAt, 0.22 - headAt));
          rows.forEach((list, r) => list.forEach(c => {
            c.o.position.set(c.x + (r % 2 ? shift : -shift), c.y, 0);
            const inner = 1 - Math.abs(c.x) / 0.35; // 靠内端者先消隐
            c.o.visible = t < 0.29 + (1 - inner) * 0.22 || (Math.abs(c.x) > 0.26 && c.x * (r % 2 ? 1 : -1) > 0);
          }));
        };
        break;
      }
      case 'crystal_rise': { // 斜裂线 → 六片晶面自下逆坠拼成中空菱晶 → 翻侧刃、星尘垂落
        const m = mat(c2, 0.7), deep = mat(c1, 0.65);
        const slash = bar(m, V(-0.22, y + 0.26), V(0.22, y - 0.26), 0.014);
        const gem = new THREE.Group(); gem.position.y = y; root.add(gem);
        const slots = [V(-0.14, 0.2), V(0.14, 0.2), V(-0.24, 0), V(0.24, 0), V(-0.14, -0.2), V(0.14, -0.2)];
        const shards = slots.map((s, i) => {
          const o = mesh(G.tetra, i % 2 ? deep : m, gem);
          o.scale.set(0.07 + (i % 3) * 0.012, 0.12, 0.035);
          o.rotation.z = Math.atan2(s.y, s.x) + 0.4;
          return { o, s };
        });
        const dust = [];
        for (let i = 0; i < (lite ? 4 : 10); i++) { const o = mesh(G.octa, m); o.scale.setScalar(0.016); dust.push(o); }
        step = t => {
          slash.userData.set(t < 0.3 ? span(t, 0, 0.06) : 1 - span(t, 0.3, 0.45));
          shards.forEach(({ o, s }, i) => {
            const k = ease(span(t, 0.1 - headAt + i * 0.025, 0.3 - headAt + i * 0.025));
            o.visible = t >= 0.1 - headAt;
            o.position.set(s.x, s.y - (1 - k) * (1.0 + i * 0.05), 0);
          });
          gem.rotation.y = (Math.PI / 2) * ease(span(t, 0.61, 0.82));
          dust.forEach((o, i) => {
            const f = t - 0.7 - i * 0.015;
            o.visible = f > 0;
            o.position.set((i % 3 - 1) * 0.04, y - Math.max(0, f) * (0.9 + (i % 4) * 0.2), 0);
          });
        };
        break;
      }
      case 'covenant_seal': { // 书页刻版沿中轴合页 → 细缝 → 菱印封缄，自上而下退光
        const m = mat(c1), white = mat(c2, 0.95);
        const pages = [-1, 1].map(side => {
          const hinge = new THREE.Group(); hinge.position.y = y; root.add(hinge);
          const frame = [];
          for (const yy of [0.28, 0.09, -0.09, -0.28]) frame.push({ o: bar(m, V(0, yy), V(side * 0.3, yy), 0.016, hinge), yy });
          frame.push({ o: bar(m, V(side * 0.3, -0.28), V(side * 0.3, 0.28), 0.022, hinge), yy: 0 });
          return { hinge, side, frame };
        });
        const seam = bar(white, V(0, y - 0.3), V(0, y + 0.3), 0.014);
        const stamp = mesh(G.octa, white);
        step = t => {
          const close = ease(span(t, 0.24 - headAt, 0.48 - headAt));
          pages.forEach(p => {
            p.hinge.rotation.y = -p.side * (Math.PI / 2) * close;
            p.frame.forEach(f => { f.o.visible = t < 0.55 + (0.3 - f.yy) * 0.45; });
          });
          seam.userData.set(span(t, 0.4, 0.48));
          const s = ease(span(t, 0.48, 0.56));
          stamp.visible = t >= 0.48;
          stamp.position.set(0, y + 0.34 - 0.04 * s, 0);
          stamp.scale.setScalar(0.09 - 0.03 * s);
        };
        break;
      }
      case 'net_unmoor': { // 六锚斜张索网 → 单节猩红故障下陷 → 逆序脱钩甩离
        const m = mat(c2), dim = mat(c1), red = mat(cfg.glitch || 0xff375c, 0.95);
        const net = new THREE.Group(); net.position.y = y; net.rotation.x = -0.5; root.add(net);
        const anchors = [];
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + 0.3;
          const g = new THREE.Group(); net.add(g);
          const p = V(Math.cos(a) * 0.6, Math.sin(a) * 0.45);
          const q = V(Math.cos(a + Math.PI / 3) * 0.6, Math.sin(a + Math.PI / 3) * 0.45);
          const spoke = bar(dim, V(p.x * 0.2, p.y * 0.2), p, 0.012, g);
          const rim = bar(m, p, q, 0.01, g);
          const inner = lite ? null : bar(dim, V(p.x * 0.55, p.y * 0.55), V(q.x * 0.55, q.y * 0.55), 0.006, g);
          const hook = mesh(G.tetra, m, g); hook.position.copy(p); hook.scale.setScalar(0.05);
          anchors.push({ g, spoke, rim, inner, tan: V(-Math.sin(a), Math.cos(a)) });
        }
        const flash = bar(red, anchors[1].spoke.position.clone().multiplyScalar(0.35), anchors[1].spoke.position.clone().multiplyScalar(1.6), 0.02, net);
        step = t => {
          const glitch = t >= 0.18 - headAt && t < 0.235 - headAt;
          flash.visible = glitch;
          const sink = 0.14 * ease(span(t, 0.18, 0.4));
          net.position.y = y - sink;
          anchors.forEach((an, i) => {
            const f = Math.max(0, t - 0.52 - (5 - i) * 0.05);
            an.g.position.set(an.tan.x * f * 1.8, an.tan.y * f * 1.8 - f * f * 1.5, 0);
            an.g.visible = f < 0.34;
            an.spoke.visible = f === 0;
            if (an.inner) an.inner.visible = f === 0;
          });
        };
        break;
      }
      default:
        throw new Error('未知终结类型: ' + cfg.type);
    }

    const update = t => {
      step(t);
      const fade = 1 - span(t, life * 0.72, life);
      for (const m of mats) m.opacity = m.userData.peak * fade;
      if (headDot) { headDot.visible = t < 0.2; headDot.scale.setScalar(0.05 + 0.08 * ease(span(t, 0, 0.12))); }
    };
    update(0);
    return { grp, mats, update, color: c1, fadeColor: c3 };
  }

  // ===== 裝備升階特效：輪廓光外殼＋行者專屬粒子。幾何與材質全部快取共用，不隨角色數增生 =====
  const rimGeoCache = new WeakMap();
  const rimMatCache = new Map();
  const moteCache = new Map();
  let moteMap = null;
  const noRaycast = () => {}; // 特效不得擋子彈

  const frac = v => v - Math.floor(v);
  // 軌跡一律回傳裝備群組局部座標；r 為包圍半徑，i/n 為粒子序號，t 為秒
  const MOTES = {
    ember:    (i, n, t, r) => { const k = frac(t * 0.45 + i * 0.618), a = i * 2.4; return [Math.cos(a) * r * (1 - k * 0.3), -r + k * r * 2.2, Math.sin(a) * r * 0.8]; },
    orbit:    (i, n, t, r) => { const a = i / n * 6.283 + t * 0.9, tilt = (i & 1) ? 0.35 : -0.35; return [Math.cos(a) * r * 1.15, Math.sin(a) * r * tilt, Math.sin(a) * r * 0.95]; },
    ripple:   (i, n, t, r) => { const w = i % 3, k = frac(t * 0.5 + w / 3), a = i / n * 6.283 * 3, d = r * (0.7 + k * 0.75); return [Math.cos(a) * d, (w - 1) * r * 0.25, Math.sin(a) * d * 0.8]; },
    hex:      (i, n, t, r) => { const a = i / n * 6.283 + t * 0.35, s = 6.283 / 6, m = Math.cos(Math.PI / 6) / Math.cos(((a % s) + s) % s - s / 2); return [Math.cos(a) * r * 1.15 * m, ((i % 3) - 1) * r * 0.42, Math.sin(a) * r * m]; },
    twinkle:  (i, n, t, r) => { const a = i * 2.399, y = 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - y * y), d = r * (1.05 + 0.2 * Math.sin(t * 3 + i * 1.7)); return [Math.cos(a) * q * d, y * d, Math.sin(a) * q * d]; },
    crescent: (i, n, t, r) => { const a = i / n * 3.6 + t * 0.55, d = r * (1.0 + 0.18 * Math.sin(i / n * Math.PI)); return [Math.cos(a) * d, Math.sin(a) * d * 0.75, -r * 0.55 + Math.sin(a * 2) * r * 0.12]; },
    rays:     (i, n, t, r) => { const a = (i % 8) / 8 * 6.283 + t * 0.15, k = frac(t * 0.55 + i * 0.137), d = r * (0.75 + k * 0.8); return [Math.cos(a) * d, Math.sin(a) * d, -r * 0.45]; },
    ash:      (i, n, t, r) => { const k = frac(t * 0.3 + i * 0.618), a = i * 2.4 + t * 1.2 + k * 2; return [Math.cos(a) * r * (0.8 + k * 0.4), r - k * r * 2.2, Math.sin(a) * r * 0.8]; }
  };

  function getMoteMap(THREE) {
    if (moteMap || typeof document === 'undefined') return moteMap;
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
    moteMap = new THREE.CanvasTexture(c);
    return moteMap;
  }

  function buildMotes(THREE, motion, n, radius, color, accent, size) {
    const key = [motion, n, radius, color, accent, size].join(':');
    let c = moteCache.get(key);
    if (!c) {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      const base = new THREE.Color(color), alt = new THREE.Color(accent || color);
      for (let i = 0; i < n; i++) (accent && i % 3 === 2 ? alt : base).toArray(col, i * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius * 2.5);
      const mat = new THREE.PointsMaterial({ size, map: getMoteMap(THREE), vertexColors: true, transparent: true,
        opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      let last = -1;
      const tick = (t = performance.now() / 1000) => {
        if (t - last < 0.012) return;
        last = t;
        for (let i = 0; i < n; i++) pos.set(MOTES[motion](i, n, t, radius), i * 3);
        geo.attributes.position.needsUpdate = true;
      };
      tick(0);
      last = -1;
      moteCache.set(key, c = { geo, mat, tick });
    }
    const pts = new THREE.Points(c.geo, c.mat);
    pts.name = 'GearFx_Motes';
    pts.userData.isGearFx = true;
    pts.userData.sharedGeo = true;
    pts.raycast = noRaycast;
    pts.onBeforeRender = () => c.tick();
    return pts;
  }

  function getRimMaterial(THREE, color, strength, pulse, speed) {
    const key = [color, strength, pulse, speed].join(':');
    let m = rimMatCache.get(key);
    if (!m) {
      const uniforms = { rimColor: { value: new THREE.Color(color) }, strength: { value: strength },
        pulse: { value: pulse }, speed: { value: speed }, time: { value: 0 } };
      m = new THREE.ShaderMaterial({
        name: 'SZ_GearRim', uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform vec3 rimColor; uniform float strength, pulse, speed, time; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); float a = f * strength * (1.0 + pulse * sin(time * speed * 3.0)); gl_FragColor = vec4(rimColor, a); }'
      });
      rimMatCache.set(key, m);
    }
    return m;
  }

  // 把裝備的不透明非發光外殼併成一份幾何，作為輪廓光外殼（每件裝備只多一次繪製）
  function buildRimShell(THREE, group, material) {
    group.updateMatrixWorld(true);
    const parts = [];
    group.traverse(o => {
      const m = o.isMesh && o.material;
      if (m && !m.transparent && !(m.emissive && m.emissive.getHex()) && o.geometry.attributes.normal) parts.push(o);
    });
    if (!parts.length) return null;
    const key = parts.map(p => p.geometry.id).join(',');
    let byKey = rimGeoCache.get(parts[0].geometry);
    if (!byKey) rimGeoCache.set(parts[0].geometry, byKey = new Map());
    let geo = byKey.get(key);
    if (!geo) {
      const inv = group.matrixWorld.clone().invert();
      const pos = [], nor = [];
      for (const p of parts) {
        const g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone();
        g.applyMatrix4(inv.clone().multiply(p.matrixWorld));
        for (const v of g.attributes.position.array) pos.push(v);
        for (const v of g.attributes.normal.array) nor.push(v);
      }
      geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.computeBoundingSphere();
      byKey.set(key, geo);
    }
    const shell = new THREE.Mesh(geo, material);
    shell.name = 'GearFx_Rim';
    shell.userData.isGearFx = true;
    shell.userData.ignoreHit = true; // 受擊閃紅不改特效材質
    shell.userData.sharedGeo = parts.every(p => p.userData.sharedGeo);
    shell.raycast = noRaycast;
    shell.onBeforeRender = () => { material.uniforms.time.value = performance.now() / 1000; };
    return shell;
  }

  // piece: 'helmet' | 'armor' | 'backpack'；Lv1 或未註冊行者不加任何特效
  function buildGearUpgradeFx(THREE, group, { walkerId, lv = 1, piece = 'armor', color, lowEnd = false } = {}) {
    const ev = window.EquipmentVisuals;
    const theme = ev?.upgradeThemes?.[walkerId];
    const fx = ev?.getLevelFx?.(lv);
    if (!theme || !fx || !fx.rim) return [];
    const tint = color || ev.characterVariants[walkerId].themeTint;
    const added = [];
    if (!lowEnd) {
      const shell = buildRimShell(THREE, group, getRimMaterial(THREE, tint, fx.rim, fx.pulse, theme.speed));
      if (shell) added.push(shell);
    }
    // 背包只給輪廓光；頭盔粒子減半，避免遮臉
    if (piece !== 'backpack') {
      const share = piece === 'helmet' ? 0.5 : 1;
      const n = Math.round(fx.particles * share * (lowEnd ? 0.5 : 1));
      if (n > 0) added.push(buildMotes(THREE, theme.motion, n, piece === 'helmet' ? 0.21 : 0.36, tint, lv >= 4 ? theme.accent : null, fx.size));
    }
    if (added.length) group.add(...added);
    return added;
  }

  // ==================== 高階槍械第一人稱分階特效 ====================
  // rank 3 紫：流光 + 能量粒子；rank 4 金：再加槍口能量環與星芒；rank 5 紅：再加檢視展開光環
  // 掛在槍身之下隨槍一起銷毀；update 僅改既有物件，不在每幀配置記憶體
  let gunRingGeo = null;
  function buildGunTierFx(THREE, gun, { rank = 1, color = 0x2cf4ff, accent = 0xffd038, lite = false } = {}) {
    if (!gun || rank < 3) return null;
    const flash = gun.userData.muzzleFlash || gun.getObjectByName('muzzleFlash');
    const inv = 1 / (gun.scale.x || 1);
    const mz = flash && flash.parent === gun ? flash.position.z : -0.5 * inv;
    const my = flash && flash.parent === gun ? flash.position.y : 0.02 * inv;
    const rear = 0.1 * inv, span = rear - mz;
    const map = getMoteMap(THREE);
    const add = (obj) => { obj.name = 'GunTierFx'; obj.raycast = noRaycast; obj.frustumCulled = false; gun.add(obj); return obj; };
    const glowMat = (c, opacity) => new THREE.SpriteMaterial({ map, color: c, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const sprite = (c, opacity, size) => { const s = add(new THREE.Sprite(glowMat(c, opacity))); s.scale.setScalar(size * inv); return s; };

    // 槍身兩側流光：從槍托掃向槍口
    const streaks = [];
    const nStreak = lite ? 2 : (rank - 2) * 2 + 2;
    for (let i = 0; i < nStreak; i++) {
      const s = sprite(i % 4 < 2 ? color : accent, 0.8, 0.02);
      streaks.push({ s, side: i % 2 ? 1 : -1, phase: Math.floor(i / 2) / Math.ceil(nStreak / 2) });
    }
    // 環繞槍管的能量粒子
    const n = lite ? 8 : (rank - 2) * 10;
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    add(new THREE.Points(geo, new THREE.PointsMaterial({ map, color, size: 0.014 + (rank - 3) * 0.004, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));

    let muzzleRing = null, star = null;
    const halos = [];
    if (rank >= 4) {
      if (!gunRingGeo) gunRingGeo = new THREE.TorusGeometry(1, 0.07, 5, 20);
      const ringMesh = (c) => {
        const m = add(new THREE.Mesh(gunRingGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
        m.userData.sharedGeo = true;
        return m;
      };
      muzzleRing = ringMesh(accent);
      muzzleRing.position.set(0, my, mz);
      star = sprite(accent, 0, 0.14);
      star.position.set(0, my, mz);
      if (rank >= 5) for (let i = 0; i < 3; i++) halos.push(ringMesh(i === 1 ? accent : color));
    }

    let shown = 0; // 檢視展開程度（平滑）
    return {
      rank,
      update(dt, t, fire = 0, inspect = false, kill = 0, ads = false) {
        shown += ((inspect ? 1 : 0) - shown) * Math.min(1, dt * 6);
        const heat = fire + kill * 1.5 + shown;
        const dim = ads ? 0.25 : 1; // 開鏡時壓低亮度，避免遮擋準星
        const flow = t * (0.55 + rank * 0.08);
        for (let i = 0; i < streaks.length; i++) {
          const k = streaks[i], u = (flow + k.phase) % 1;
          k.s.position.set(k.side * 0.05 * inv, my + 0.004 * inv, rear - span * u);
          k.s.material.opacity = Math.min(1, (0.55 + heat * 0.35) * Math.sin(u * Math.PI)) * dim;
          k.s.scale.setScalar((0.026 + (rank - 3) * 0.008 + heat * 0.014) * inv);
        }
        const radius = (0.055 + shown * 0.035 + kill * 0.03) * inv;
        for (let i = 0; i < n; i++) {
          const u = (i / n + t * 0.11) % 1;
          const a = i * 2.4 + t * (2.2 + heat * 2);
          pos[i * 3] = Math.cos(a) * radius;
          pos[i * 3 + 1] = my + Math.sin(a) * radius;
          pos[i * 3 + 2] = rear - span * u;
        }
        geo.attributes.position.needsUpdate = true;
        if (muzzleRing) {
          const pulse = Math.min(1, fire + kill);
          muzzleRing.material.opacity = (0.22 + pulse * 0.7) * dim;
          muzzleRing.scale.setScalar((0.028 + pulse * 0.035) * inv);
          muzzleRing.rotation.z = t * 3;
          star.material.opacity = pulse * 0.85 * dim;
          star.material.rotation = t * 5;
        }
        for (let i = 0; i < halos.length; i++) {
          const h = halos[i], u = (t * 0.5 + i / 3) % 1;
          h.position.set(0, my, rear - span * u);
          h.scale.setScalar((0.06 + 0.04 * Math.sin(u * Math.PI)) * inv);
          h.material.opacity = Math.max(shown, Math.min(1, kill)) * Math.sin(u * Math.PI) * 0.85;
          h.rotation.z = t * (i % 2 ? -2 : 2);
        }
      }
    };
  }

  return {
    buildGunTierFx,
    buildGearUpgradeFx,
    buildSkinKill,
    init,
    reset,
    showHit,
    showIncomingArc,
    updateVitals,
    showBossTelegraph,
    setHoldBreath,
    setReconnectState,
    showPlayerArmorBreak,
    showKillPulse,
    showLootReveal
  };
})();
