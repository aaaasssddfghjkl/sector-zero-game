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
    lootEl.textContent = `◆ ${LOOT_TIER_LABEL[tier]} · ${name}${value ? `  ✦${Math.round(value).toLocaleString()}` : ''}`;
    lootEl.className = 'cfx-loot-reveal';
    requestAnimationFrame(() => {
      if (lootEl && lootEl.isConnected) lootEl.className = `cfx-loot-reveal t-${tier} show`;
    });
    if (lootTimer) clearTimeout(lootTimer);
    lootTimer = setTimeout(() => { if (lootEl) lootEl.className = 'cfx-loot-reveal'; }, tier === 'red' ? 2200 : 1700);
  }

  return {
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
