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

  let arcTimer = null;
  let bossTimer = null;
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

    layer.innerHTML = '';
    layer.appendChild(lowHpEl);
    layer.appendChild(dirArcEl);
    layer.appendChild(bossEl);
    layer.appendChild(breathEl);
    layer.appendChild(reconnectEl);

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
    if (lowHpEl) {
      lowHpEl.classList.remove('low-hp');
      lowHpEl.style.removeProperty('--lowhp-alpha');
    }
    if (dirArcEl) dirArcEl.classList.remove('active', 'heavy');
    if (bossEl) bossEl.classList.add('hidden');
    if (breathEl) breathEl.classList.add('hidden');
    if (reconnectEl) reconnectEl.classList.add('hidden');
    poolIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      pool[i].className = 'cfx-dmg';
      pool[i].textContent = '';
    }
  }

  function showHit({ dmg = 0, isHead = false, armorHit = false, armorBroken = false, x = null, y = null } = {}) {
    if (!ensureLayer() || !pool.length) return;
    const node = pool[poolIdx];
    poolIdx = (poolIdx + 1) % pool.length;

    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const jx = (Math.random() - 0.5) * 24;
    const jy = (Math.random() - 0.5) * 16;
    const px = (typeof x === 'number' && Number.isFinite(x)) ? Math.max(40, Math.min(vw - 40, x + jx)) : (vw * 0.5 + jx);
    const py = (typeof y === 'number' && Number.isFinite(y)) ? Math.max(40, Math.min(vh - 40, y - 16 + jy)) : (vh * 0.46 + jy);

    let cls = 'cfx-dmg ';
    let text = `-${Math.round(dmg)}`;
    if (armorBroken) {
      cls += 'break';
      text = `💥 破甲 -${Math.round(dmg)}`;
    } else if (isHead) {
      cls += 'head';
      text = `☠️ -${Math.round(dmg)}`;
    } else if (armorHit) {
      cls += 'armor';
      text = `🛡️ -${Math.round(dmg)}`;
    } else {
      cls += 'flesh';
    }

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

  return {
    init,
    reset,
    showHit,
    showIncomingArc,
    updateVitals,
    showBossTelegraph,
    setHoldBreath,
    setReconnectState
  };
})();
