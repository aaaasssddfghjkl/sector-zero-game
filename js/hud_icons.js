// 战斗界面图标：把界面文字里的表情符号换成同一套线稿图标，没有对应图标的直接去掉。
// 只处理界面容器，玩家聊天内容原样保留。
window.GameHudIcons = (function () {
  // 24 格线稿，统一 1.8 线宽，颜色跟随文字
  const P = {
    bolt: 'M13 2 5 13h6l-1 9 8-12h-6l1-8z',
    gun: 'M2 8h18v4h-7l-1 3H9l-2 5H3l2-8H2zM20 9h2',
    shield: 'M12 3l8 3v6c0 5-3.5 8-8 9.5C7.5 20 4 17 4 12V6z',
    warn: 'M12 3 22 20H2zM12 10v5M12 17.5v.5',
    bomb: 'M10 9h4v2a6 6 0 1 1-4 0zM12 9V5h4l2 2',
    crown: 'M3 8l5 4 4-7 4 7 5-4-2 11H5z',
    ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10',
    crate: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
    check: 'M4 12l5 6L20 6',
    target: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v5M12 17v5M2 12h5M17 12h5',
    radar: 'M12 12l6-6M12 4a8 8 0 1 0 8 8M12 8a4 4 0 1 0 4 4',
    flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 2 2 2 0-3-1-5 1-8z',
    med: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
    bag: 'M7 8V6a5 5 0 0 1 10 0v2M5 8h14l1 13H4zM9 13h6',
    portal: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11v2',
    burst: 'M12 2l2 6 6-3-3 6 5 2-6 2 2 6-6-4-5 4 1-6-6-2 6-2-3-6 6 3z',
    battery: 'M3 8h15v8H3zM21 11v2M7 11v2M11 11v2',
    helmet: 'M4 15a8 8 0 0 1 16 0v3H4zM12 15h8',
    bot: 'M5 8h14v11H5zM12 8V4M9 13h.5M14.5 13h.5M9 16h6',
    drone: 'M8 10h8v4H8zM8 10 4 6M16 10l4-4M8 14l-4 4M16 14l4 4M2 6h4M18 6h4M2 18h4M18 18h4',
    gem: 'M6 4h12l4 6-10 11L2 10zM2 10h20',
    mag: 'M8 3h8l1 14-9 4L7 7z',
    sword: 'M20 3 9 14M6 11l7 7M8 16l-5 5',
    squad: 'M8 5a3 3 0 1 0 .1 6A3 3 0 0 0 8 5zM2 20c0-5 12-5 12 0M16 6a3 3 0 0 1 0 5M17 15c3 0 5 2 5 5',
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c4 5 4 13 0 18M12 3c-4 5-4 13 0 18',
    pin: 'M12 21s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12zM12 7v4',
    info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7v.5',
    medal: 'M8 3l4 7 4-7M12 10a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
    cloud: 'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10-1 4.5 4.5 0 0 1 0 9z',
    home: 'M3 11l9-7 9 7M6 10v10h12V10',
    list: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
    skull: 'M12 3a8 8 0 0 0-5 14v4h10v-4a8 8 0 0 0-5-14zM9 11v1M15 11v1M12 18v3',
    key: 'M8 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h9v4M17 12v3',
    coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7l4 5-4 5-4-5z',
    gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',
    mic: 'M9 4h6v9H9zM5 11c0 9 14 9 14 0M12 18v3',
    mute: 'M4 9h4l5-5v16l-5-5H4zM17 9l5 6M22 9l-5 6',
    sound: 'M4 9h4l5-5v16l-5-5H4zM17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14',
    turn: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
    drop: 'M3 11a9 8 0 0 1 18 0zM3 11l9 10 9-10M12 11v10',
    scope: 'M3 10l13-5 2 5-13 5zM18 6l3 6M9 14l-3 7M11 13l4 8',
    clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 2',
    signal: 'M4 20v-4M9 20v-8M14 20V8M19 20V4',
    wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7',
    lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
    run: 'M14 3v2M8 9l5-2 3 4 4 1M13 7l-2 7 4 3v5M11 14l-3 4H4',
    map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    chat: 'M4 5h16v11H8l-4 4z',
    car: 'M3 16v-4l3-6h10l5 6v4zM7 16v3M17 16v3M3 12h18',
    door: 'M6 3h12v18H6zM14 12v1',
    eye: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    phone: 'M7 2h10v20H7zM11 19h2',
    keys: 'M2 6h20v12H2zM6 10h.5M10 10h.5M14 10h.5M18 10h.5M7 14h10',
    pause: 'M8 5v14M16 5v14',
    x: 'M5 5l14 14M19 5 5 19',
    star: 'M12 3l3 6 6 1-4.5 4.5 1 6.5-5.5-3-5.5 3 1-6.5L3 10l6-1z'
  };
  const M = {
    bolt: '⚡🔌', gun: '🔫', shield: '🛡🦺🧱', warn: '⚠🚨🆘☣☢', bomb: '💣', crown: '👑🔱', ticket: '🎟', crate: '📦🗄🧰', check: '✅', target: '🎯',
    radar: '📡📟', flame: '🔥', med: '💉🩹💚🧪🩺', bag: '🎒', portal: '🌀🌌⚛', burst: '💥☄✨', battery: '🔋', helmet: '⛑🥽', bot: '🤖🦾', drone: '🛸🚁',
    gem: '💎💠🔷🔶', mag: '📼', sword: '⚔🤺', squad: '👥', globe: '🌐', pin: '📍', info: '💡', medal: '🏆🏅🎖', cloud: '☁🌫', home: '🏛', list: '📋📜🏷',
    skull: '☠💀', key: '🔑🗝', coin: '💰🪙', gear: '⚙🔧🔩', mic: '🎤🎙', mute: '🔇', sound: '🔊🎧📻', turn: '🔄🔁', drop: '🪂', scope: '🔭🔍', clock: '⏳⏱⌚',
    signal: '📶', wind: '💨', lock: '🔐🔒', run: '🏃🦵', map: '🗺🧭', chat: '💬', car: '🚛🏍🚗', door: '🚪', eye: '👁🤫🕵', phone: '📱', keys: '⌨', pause: '⏸', x: '❌', star: '★⭐'
  };
  const DOT = { '🟡': '#ffd038', '🔵': '#38a8ff', '🟢': '#36f6b0', '🟣': '#b86bff', '🔴': '#ff4d66', '🟩': '#36f6b0', '🟥': '#ff4d66' };
  const NAME = new Map();
  for (const k in M) for (const c of M[k]) NAME.set(c, k);
  // 方向箭头是文字的一部分，不当作表情处理
  const RE = /(?![\u2190-\u21ff\u2B05-\u2B07©®™])\p{Extended_Pictographic}(?:[\uFE0F\u{1F3FB}-\u{1F3FF}]|\u200D\p{Extended_Pictographic})*[ \u3000]?/gu;
  const HAS = /(?![\u2190-\u21ff\u2B05-\u2B07©®™])\p{Extended_Pictographic}/u;
  const NS = 'http://www.w3.org/2000/svg';
  const SKIP = '#hud-chat-log, #hud-chat-input, input, textarea, svg, script, style, canvas, [data-raw-text]';

  function icon(name) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', 'hud-ico');
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', P[name]);
    s.appendChild(p);
    return s;
  }

  function paintNode(node) {
    let s = node.nodeValue;
    const host = node.parentElement;
    if (!s || !HAS.test(s) || !host || host.closest(SKIP)) return;
    if (host.tagName === 'OPTION') { node.nodeValue = s.replace(RE, ''); return; }
    if (window.GameI18n && GameI18n.t) s = GameI18n.t(s); // 先整句翻译，拆开后就对不上词条了
    const out = document.createDocumentFragment();
    let at = 0;
    for (const m of s.matchAll(RE)) {
      if (m.index > at) out.append(s.slice(at, m.index));
      at = m.index + m[0].length;
      const ch = String.fromCodePoint(m[0].codePointAt(0));
      if (DOT[ch]) {
        const d = document.createElement('i');
        d.className = 'hud-dot';
        d.style.background = DOT[ch];
        out.append(d);
      } else if (NAME.has(ch)) out.append(icon(NAME.get(ch)));
    }
    if (at < s.length) out.append(s.slice(at));
    node.replaceWith(out);
  }

  function paint(root) {
    if (!root) return;
    if (root.nodeType === 3) return paintNode(root);
    if (root.nodeType !== 1) return;
    const list = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let n;
    while ((n = w.nextNode())) if (HAS.test(n.nodeValue)) list.push(n);
    list.forEach(paintNode);
  }

  function init() {
    if (typeof MutationObserver === 'undefined') return;
    const ob = new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') { if (m.target.isConnected) paintNode(m.target); }
        else for (const n of m.addedNodes) if (n.isConnected) paint(n);
      }
    });
    for (const id of ['hud-screen', 'pause-overlay', 'rotate-landscape-overlay']) {
      const el = document.getElementById(id);
      if (!el) continue;
      paint(el);
      ob.observe(el, { childList: true, subtree: true, characterData: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  return { paint, icon };
})();
