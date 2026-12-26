// 战斗导航与提示层：顶部罗盘、任务目标、世界航点、受击方向、鼠标捕获提示。
// 只负责显示，数据全部由 engine.js 传入；离开对局时调用 clear()。
window.GameNavHud = (function () {
  const CSS = `
.nav-tape{display:block;width:min(380px,46vw);height:30px;pointer-events:none}
.nav-line{pointer-events:none;max-width:min(560px,58vw);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#hud-screen .nav-marks{position:absolute;inset:0;z-index:18;pointer-events:none;overflow:hidden}
.nav-mark{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;gap:2px;color:var(--c,#36f6b0);font-weight:800;will-change:transform,opacity;text-shadow:0 1px 3px #000,0 0 6px #000}
.nav-mark i{width:13px;height:13px;border:2px solid currentColor;background:rgba(4,12,22,.72);transform:rotate(45deg);box-shadow:0 0 8px currentColor}
.nav-mark b{font-size:12px;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}
.nav-mark small{font-size:10.5px;line-height:1.1;color:#e8f6ff;white-space:nowrap}
.nav-mark u{position:absolute;left:50%;top:7px;width:0;height:0;margin:-6px 0 0 -7px;border:7px solid transparent;border-bottom:11px solid currentColor;text-decoration:none;display:none;filter:drop-shadow(0 0 4px #000)}
.nav-mark.edge i,.nav-mark.edge small{display:none}
.nav-mark.edge u{display:block}
.nav-mark.edge b{margin-top:22px}
.nav-lock{position:absolute;left:50%;top:66%;transform:translateX(-50%);z-index:30;padding:9px 18px;border:1px solid #ffc42e;border-radius:6px;background:rgba(10,14,22,.92);color:#fff;text-align:center;font-size:14px;font-weight:800;pointer-events:none;max-width:min(520px,80vw)}
.nav-lock small{display:block;margin-top:3px;font-size:11.5px;font-weight:600;color:#ffe08a}
.nav-hurt{position:fixed;inset:0;z-index:1300;pointer-events:none;opacity:0;transition:opacity .18s}
.nav-hurt.on{opacity:1;transition:none}
.nav-hurt.bag{box-shadow:inset 0 0 0 5px rgba(255,42,68,.9),inset 0 0 90px 18px rgba(255,20,50,.55)}
.nav-hurt .wedge{position:absolute;left:50%;top:50%;width:0;height:0}
.nav-hurt .wedge::before{content:"";position:absolute;left:-46px;top:-9px;width:92px;height:18px;background:#ff2a44;clip-path:polygon(0 100%,50% 0,100% 100%,50% 58%);filter:drop-shadow(0 0 7px #ff2a44)}
.nav-hurt.heavy .wedge::before{left:-62px;width:124px;height:24px;top:-12px}
.nav-hurt em{position:absolute;left:50%;bottom:21%;transform:translateX(-50%);display:none;padding:5px 14px;border-radius:5px;background:rgba(60,4,14,.94);border:1px solid #ff5a70;color:#fff;font-style:normal;font-size:13px;font-weight:800;white-space:nowrap}
.nav-hurt.bag em{display:block}
body.mobile-mode .nav-tape,body.virtual-landscape .nav-tape{width:200px;height:20px}
body.mobile-mode .nav-mark b,body.virtual-landscape .nav-mark b{font-size:10.5px}
body.mobile-mode .nav-mark small,body.virtual-landscape .nav-mark small{display:none}
@media (prefers-reduced-motion:reduce){.nav-hurt{transition:none}}`;

  const DIRS = [[0, '北'], [45, '东北'], [90, '东'], [135, '东南'], [180, '南'], [225, '西南'], [270, '西'], [315, '西北']];
  const SPAN = 130; // 罗盘一次显示的角度
  let styled = false, tape = null, ctx = null, marksEl = null, lockEl = null, hurtEl = null;
  let marks = [], pool = new Map(), lastTapeKey = '', hurtTimer = 0;
  let v = null;

  const tr = s => (window.GameI18n && GameI18n.t ? GameI18n.t(s) : s);
  const shown = key => !window.GameStorage || GameStorage.get()[key] !== false;

  function mount() {
    if (!styled) {
      styled = true;
      const st = document.createElement('style');
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    const hud = document.getElementById('hud-screen');
    if (!hud) return;
    const line = document.getElementById('hud-compass');
    if (!tape && line) {
      tape = document.createElement('canvas');
      tape.className = 'nav-tape';
      tape.id = 'hud-compass-tape';
      line.before(tape);
      line.classList.add('nav-line');
      ctx = tape.getContext('2d');
    }
    if (!marksEl) {
      marksEl = document.createElement('div');
      marksEl.className = 'nav-marks';
      hud.prepend(marksEl);
    }
    if (!hurtEl) {
      hurtEl = document.createElement('div');
      hurtEl.className = 'nav-hurt';
      hurtEl.innerHTML = '<div class="wedge"></div><em></em>';
      document.body.appendChild(hurtEl);
    }
    applySettings();
  }

  // 设置里的三个开关：罗盘、任务目标、常驻按键
  function applySettings() {
    const cls = document.body.classList;
    cls.toggle('hud-no-compass', !shown('hudCompass'));
    cls.toggle('hud-no-goal', !shown('hudGoal'));
    cls.toggle('hud-no-keys', !shown('hudKeys'));
  }

  // list：[{ key, x, z, y?, label, color, world, shape? }]
  function setMarks(list) {
    marks = list;
    if (!marksEl) return;
    const keep = new Set();
    for (const m of marks) {
      if (!m.world) continue;
      keep.add(m.key);
      if (pool.has(m.key)) continue;
      const el = document.createElement('div');
      el.className = 'nav-mark';
      el.innerHTML = '<u></u><i></i><b></b><small></small>';
      el._dist = el.querySelector('b');
      el._name = el.querySelector('small');
      el._arrow = el.querySelector('u');
      marksEl.appendChild(el);
      pool.set(m.key, el);
    }
    for (const [k, el] of pool) if (!keep.has(k)) { el.remove(); pool.delete(k); }
  }

  function text(el, s) { if (el._t !== s) { el._t = s; el.textContent = s; } }

  // 每个画面帧执行：把目标投影到屏幕；不在画面里时贴边并用箭头指向它
  function frame(camera, px, pz, dim) {
    if (!pool.size || !marksEl) return;
    v = v || new THREE.Vector3();
    const W = marksEl.clientWidth || window.innerWidth, H = marksEl.clientHeight || window.innerHeight;
    // 贴边的箭头留在四周 HUD 面板内侧，不压到小地图、头像和弹药
    const padX = W * 0.2, padT = Math.min(170, H * 0.27), padB = Math.min(170, H * 0.27);
    for (const m of marks) {
      const el = m.world && pool.get(m.key);
      if (!el) continue;
      const dist = Math.round(Math.hypot(m.x - px, m.z - pz));
      v.set(m.x, m.y ?? 2.4, m.z).applyMatrix4(camera.matrixWorldInverse);
      const behind = v.z > -0.1;
      if (behind) v.z = -0.1;
      v.applyMatrix4(camera.projectionMatrix);
      let sx = (v.x * 0.5 + 0.5) * W, sy = (0.5 - v.y * 0.5) * H;
      const out = behind || sx < padX || sx > W - padX || sy < padT || sy > H - padB;
      let rot = 0;
      if (out) {
        const cx = W / 2, cy = H / 2;
        let dx = sx - cx, dy = sy - cy;
        if (behind) dy = Math.max(Math.abs(dy), Math.abs(dx) * 0.15 + 1); // 身后的目标固定贴下缘
        const k = Math.min((W / 2 - padX) / Math.max(1, Math.abs(dx)), (dy < 0 ? cy - padT : H - padB - cy) / Math.max(1, Math.abs(dy)));
        sx = cx + dx * k;
        sy = cy + dy * k;
        rot = Math.atan2(dx, -dy);
      }
      const near = Math.hypot(sx - W / 2, sy - H / 2) < 70;
      el.hidden = !!m.edgeOnly && !out;
      if (el.hidden) continue;
      el.classList.toggle('edge', out);
      if (el._c !== m.color) { el._c = m.color; el.style.setProperty('--c', m.color); }
      text(el._dist, dist + 'm');
      text(el._name, m.label || '');
      el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-7px)`;
      el.style.opacity = dim ? '0.15' : near ? '0.4' : '0.95';
      if (out) el._arrow.style.transform = `rotate(${rot.toFixed(2)}rad)`;
    }
  }

  function drawTape(yaw, px, pz) {
    if (!tape || !ctx || !tape.clientWidth) return;
    const w = tape.clientWidth, h = tape.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    const heading = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
    const key = heading.toFixed(1) + w + marks.map(m => m.key + Math.round(m.x) + Math.round(m.z) + m.color).join() + Math.round(px) + ',' + Math.round(pz);
    if (key === lastTapeKey) return;
    lastTapeKey = key;
    if (tape.width !== Math.round(w * dpr) || tape.height !== Math.round(h * dpr)) {
      tape.width = Math.round(w * dpr);
      tape.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, 'rgba(4,10,20,0)');
    bg.addColorStop(0.16, 'rgba(4,10,20,.78)');
    bg.addColorStop(0.84, 'rgba(4,10,20,.78)');
    bg.addColorStop(1, 'rgba(4,10,20,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const small = h < 26, base = small ? 10 : 12;
    const off = deg => { let d = (deg - heading) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
    const X = d => w / 2 + d / SPAN * w;
    const fade = d => Math.max(0, 1 - Math.pow(Math.abs(d) / (SPAN / 2), 3));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let a = 0; a < 360; a += 15) {
      const d = off(a);
      if (Math.abs(d) > SPAN / 2) continue;
      const name = a % 45 === 0 && DIRS[a / 45][1];
      ctx.globalAlpha = fade(d);
      if (name) {
        ctx.font = `800 ${a % 90 ? base - 2 : base + 1}px "Microsoft YaHei",sans-serif`;
        ctx.fillStyle = a === 0 ? '#ff7088' : a % 90 ? '#a9c6d8' : '#ffffff';
        ctx.fillText(tr(name), X(d), h * 0.42);
      } else {
        ctx.fillStyle = 'rgba(190,220,235,.6)';
        ctx.fillRect(X(d) - 0.5, h * 0.32, 1, h * 0.2);
      }
    }
    for (const m of marks) {
      if (m.compass === false) continue;
      const d0 = off((Math.atan2(m.x - px, -(m.z - pz)) * 180 / Math.PI + 360) % 360);
      const d = Math.max(-SPAN / 2 + 5, Math.min(SPAN / 2 - 5, d0));
      const x = X(d), y = h * 0.83, r = m.world ? (small ? 3.6 : 4.6) : (small ? 2.4 : 3);
      ctx.globalAlpha = d === d0 ? 1 : m.world ? 0.75 : 0;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      if (d !== d0) { // 在罗盘范围外：贴边画成朝外的箭头
        const s = Math.sign(d0);
        ctx.moveTo(x + s * 5, y); ctx.lineTo(x - s * 3, y - 4); ctx.lineTo(x - s * 3, y + 4);
      } else if (m.world) {
        ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
      } else ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffd038';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 4, 0); ctx.lineTo(w / 2 + 4, 0); ctx.lineTo(w / 2, 5);
    ctx.fill();
  }

  // 准星下方的鼠标捕获提示；传空字符串即收起
  function lockHint(title, sub) {
    if (!title) { if (lockEl) { lockEl.remove(); lockEl = null; } return; }
    if (!lockEl) {
      lockEl = document.createElement('div');
      lockEl.className = 'nav-lock';
      lockEl.id = 'hud-lock-hint';
      lockEl.setAttribute('role', 'status');
      lockEl.innerHTML = '<span></span><small></small>';
      document.getElementById('hud-screen').appendChild(lockEl);
    }
    text(lockEl.firstChild, title);
    text(lockEl.lastChild, sub || '');
  }

  const SIDES = ['正前方', '右前方', '右侧', '右后方', '身后', '左后方', '左侧', '左前方'];
  // rel：相对视角的弧度；dist：米。背包打开时整圈闪红并写明方向
  function hurt(rel, dist, heavy, bagOpen) {
    if (!hurtEl) return;
    const W = window.innerWidth, H = window.innerHeight;
    const rx = bagOpen ? W / 2 - 34 : Math.min(W, H) * 0.3, ry = bagOpen ? H / 2 - 30 : Math.min(W, H) * 0.3;
    const wedge = hurtEl.firstChild;
    wedge.style.transform = `translate(${(Math.sin(rel) * rx).toFixed(0)}px,${(-Math.cos(rel) * ry).toFixed(0)}px) rotate(${rel.toFixed(2)}rad)`;
    const idx = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8;
    text(hurtEl.lastChild, `正在被攻击 · ${SIDES[idx]}${dist ? ` ${dist} 米` : ''}`);
    hurtEl.classList.toggle('bag', !!bagOpen);
    hurtEl.classList.toggle('heavy', !!heavy);
    hurtEl.classList.add('on');
    clearTimeout(hurtTimer);
    hurtTimer = setTimeout(() => hurtEl.classList.remove('on'), bagOpen ? 1300 : 900);
  }

  function clear() {
    setMarks([]);
    lockHint('');
    lastTapeKey = '';
    clearTimeout(hurtTimer);
    if (hurtEl) hurtEl.classList.remove('on', 'bag', 'heavy');
  }

  return { mount, applySettings, setMarks, frame, drawTape, lockHint, hurt, clear, info: () => ({ marks: marks.slice(), lock: lockEl ? lockEl.textContent : '' }) };
})();
