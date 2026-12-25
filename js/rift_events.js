// 断层突袭的特色玩法：区域风暴、会开关的撤离点、传送门与星核的暴露信号、断层档案、阵亡复盘
// 引擎在开局时用 start(host) 交给它场景和几个查询函数，之后每步调用 update(dt)
window.GameRift = (function () {
  'use strict';
  const STORMS = [
    { name: '失重风暴', tip: '重力减半，跳得更高', grav: 0.5, fog: 0.012, color: '#a56bff' },
    { name: '浓雾风暴', tip: '三十米外谁也看不见谁', grav: 1, fog: 0.042, color: '#9fc4d8' },
    { name: '重压风暴', tip: '重力加倍，跳不高', grav: 1.9, fog: 0.014, color: '#ff5a4a' },
    { name: '混沌风暴', tip: '失重，而且看不远', grav: 0.5, fog: 0.036, color: '#5ff0d0' }
  ];
  const PING = {
    portal: { color: '#c070ff', sec: 12, r: 14, label: '传送信号' },
    relic: { color: '#ff4d6d', sec: 27, r: 30, label: '星核信号' }
  };
  const WARN = 10, FOG_SIGHT = 30, RELIC_EVERY = 25, RELIC_WORTH = 100000;

  let host = null;
  let storms = [], pool = [], nextStorm = 0, lastZone = -1, stormRnd = null, inside = null;
  let mix = 0, tint = null, calm = null, debris = null;
  let exits = [], slowT = 0, taught = false;
  let pings = [], beams = [], relic = null, heardAt = {};
  let log = null, logTimer = 0;

  // 同一个房间用同一个种子，每个人看到的风暴和撤离点开关时间才会一样
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clean = s => String(s || '').split(' (')[0].replace(/^[^\u3400-\u9fffA-Za-z0-9]+/, '');
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  function start(h) {
    stop();
    host = h;
    const T = h.scene;
    stormRnd = rng(h.seed);
    nextStorm = h.novice ? 150 : 45 + stormRnd() * 20;
    lastZone = -1;
    const dome = new THREE.SphereGeometry(1, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const rim = new THREE.RingGeometry(0.985, 1, 72);
    pool = [0, 1, 2].map(() => {
      const map = h.smoke.clone();
      map.needsUpdate = true;
      map.repeat.set(5, 2);
      const mat = o => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false, ...o });
      const cloud = new THREE.Mesh(dome, mat({ map })), ring = new THREE.Mesh(rim, mat({}));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.14;
      cloud.visible = ring.visible = false;
      T.add(cloud, ring);
      return { cloud, ring, free: true };
    });
    const pillar = new THREE.CylinderGeometry(1.1, 1.1, 60, 12, 1, true);
    beams = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(pillar, new THREE.MeshBasicMaterial({ color: PING.portal.color, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.position.y = 30;
      m.visible = false;
      T.add(m);
      return m;
    });
    if (h.rich) {
      const pos = new Float32Array(160 * 3);
      for (let i = 0; i < pos.length; i++) pos[i] = (Math.random() - 0.5) * 36;
      const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
      debris = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.13, transparent: true, opacity: 0, depthWrite: false }));
      debris.frustumCulled = false;
      debris.visible = false;
      T.add(debris);
    }
    planExits(rng(h.seed ^ 0x51ed270b));
    placeLog();
    if (!h.novice && log) setTimeout(() => { if (host === h && log) h.toast(`📼 这张图还有没听过的断层档案：先去【${log.zone}】找记录仪，地图上已标出`); }, 6500);
  }

  function stop() {
    host = null;
    storms = []; pool = []; pings = []; beams = []; exits = [];
    inside = relic = log = debris = calm = tint = null;
    mix = slowT = 0;
    taught = false;
    heardAt = {};
    clearTimeout(logTimer);
    document.getElementById('hud-rift')?.remove();
    document.getElementById('hud-story')?.classList.add('hidden');
  }

  // ==================== 区域风暴：随机改变一片区域的重力和能见度 ====================
  function rollStorm() {
    const zones = host.map.poiZones || [], [a, b, c, d, e, f] = Array.from({ length: 6 }, stormRnd);
    const kind = STORMS[Math.floor(a * STORMS.length)];
    let i = Math.floor(b * zones.length);
    // 单人时一半的风暴落在附近，免得打完一局都没遇到；联机必须大家一致，只按种子
    if (!host.online && f < 0.5) {
      const near = zones.map((z, n) => n).sort((m, n) => flat(zones[m], host.player.pos) - flat(zones[n], host.player.pos)).slice(0, 3);
      i = near[Math.floor(b * near.length)];
    }
    if (i === lastZone) i = (i + 1) % zones.length;
    lastZone = i;
    const from = nextStorm;
    nextStorm += 34 + e * 26;
    if (!zones[i]) return;
    const s = { ...kind, slot: null, x: zones[i].x, z: zones[i].z, zone: clean(zones[i].name), r: 82 + c * 34, from, to: from + 45 + d * 20 };
    s.tint = new THREE.Color(s.color).multiplyScalar(0.34);
    storms.push(s);
  }

  // 显示用的穹顶只有三个，等过期的风暴清掉后才分给还在刮的：中途加入会一口气补算好几场，不能让旧的先占满
  function showStorm(s) {
    const slot = s.slot = pool.find(p => p.free);
    if (!slot) return;
    slot.free = false;
    for (const m of [slot.cloud, slot.ring]) {
      m.material.color.set(s.color);
      m.position.x = s.x;
      m.position.z = s.z;
      m.visible = true;
    }
    slot.cloud.scale.set(s.r, 64, s.r);
    slot.ring.scale.set(s.r, s.r, 1);
  }

  function updateStorms(t, dt) {
    while (nextStorm - WARN <= t) rollStorm();
    const me = host.player.pos;
    let now = null;
    storms = storms.filter(s => {
      if (t < s.to) return true;
      if (!s.slot) return false;
      s.slot.free = true;
      s.slot.cloud.visible = s.slot.ring.visible = false;
      return false;
    });
    for (const s of storms) {
      const d = flat(me, s), live = t >= s.from;
      if (!s.slot) showStorm(s);
      if (!s.told && d < s.r + 130) {
        s.told = true;
        host.toast(live ? `🌀 【${s.zone}】正刮着${s.name}：${s.tip}` : `🌀 ${s.name} · ${Math.ceil(s.from - t)} 秒后落在【${s.zone}】：${s.tip}`);
      }
      if (live && d < s.r) now = s;
      if (!s.slot) continue;
      const { cloud, ring } = s.slot;
      const fade = live ? Math.min(1, (t - s.from) / 3, (s.to - t) / 4) : 0.16 * (0.6 + 0.4 * Math.sin(t * 7));
      cloud.material.opacity = fade * (live && d < s.r ? (s.fog > 0.03 ? 0.62 : 0.3) : 0.5);
      ring.material.opacity = live ? 0.9 * fade : 0.5 + 0.4 * Math.sin(t * 7);
      cloud.material.map.offset.x += dt * 0.022;
      cloud.material.map.offset.y -= dt * 0.03;
      cloud.rotation.y += dt * 0.05;
    }
    if (now !== inside) {
      inside = now;
      if (now) {
        tint = now;
        GameAudio.scan();
        if (!now.entered) host.toast(`🌀 你进入了${now.name}：${now.tip}`);
        now.entered = true;
      }
    }
    blendFog(dt);
    driftDebris(dt);
  }

  function blendFog(dt) {
    const fog = host.scene.fog, bg = host.scene.background;
    if (!fog || !fog.isFogExp2 || (!inside && !mix)) return;
    if (!mix) calm = { density: fog.density, color: fog.color.clone(), bg: bg && bg.isColor ? bg.clone() : null };
    mix = inside ? Math.min(1, mix + dt * 0.8) : Math.max(0, mix - dt * 0.8);
    const k = mix * mix * (3 - 2 * mix);
    const base = fog.calm || calm.density; // 途中换画质时，平时的雾浓度也会跟着变
    fog.density = base + Math.max(0, tint.fog - base) * k;
    fog.color.copy(calm.color).lerp(tint.tint, k * 0.8);
    if (calm.bg) bg.copy(calm.bg).lerp(tint.tint, k * 0.8);
  }

  function driftDebris(dt) {
    if (!debris) return;
    debris.visible = mix > 0.03;
    if (!debris.visible) return;
    debris.material.opacity = mix * 0.85;
    debris.material.color.set(tint.color);
    const p = debris.geometry.attributes.position, me = host.player.pos;
    const vy = tint.grav < 1 ? 1.5 : tint.grav > 1 ? -17 : 0.05, vx = tint.grav === 1 ? 2.4 : 0.25;
    const wrap = (v, c, half) => { const d = v - c; return Math.abs(d) <= half ? v : c + ((((d + half) % (2 * half)) + 2 * half) % (2 * half)) - half; };
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, wrap(p.getX(i) + vx * dt, me.x, 18), wrap(p.getY(i) + vy * dt * (0.6 + (i % 5) * 0.2), me.y + 3, 9), wrap(p.getZ(i), me.z, 18));
    }
    p.needsUpdate = true;
  }

  const gravity = base => inside ? base * inside.grav : base;
  // 浓雾里的人和雾外的人互相看不远，人机也一样
  function sightCap(a, b) {
    for (const s of storms) if (s.fog > 0.03 && host.clock() >= s.from && (flat(a, s) < s.r || flat(b, s) < s.r)) return FOG_SIGHT;
    return Infinity;
  }

  // ==================== 会开关的撤离点：任何时候都至少留一个免费的开着 ====================
  function planExits(rnd) {
    exits = host.map.extractPoints || [];
    for (const ex of exits) { ex.closed = false; ex.shut = []; ex.until = Infinity; }
    if (host.novice) return; // 单人新手前三局全程开放；联机一律照房间时刻表
    const mixed = type => exits.filter(e => e.exType === type).map(e => [rnd(), e]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const free = mixed('free'), paid = mixed('paid');
    const late = free.length > 2 ? free.pop() : paid.pop();
    if (late) late.shut.push([-1, 140 + rnd() * 50]);
    if (free.length > 1) { const a = 230 + rnd() * 50; free.pop().shut.push([a, a + 100 + rnd() * 40]); }
    if (paid.length) paid.pop().shut.push([400 + rnd() * 40, Infinity]);
    for (const ex of exits) switchExit(ex, host.clock(), true);
  }

  function switchExit(ex, t, quiet) {
    const span = ex.shut.find(s => t < s[1]), closed = !!span && t >= span[0];
    if (closed && !ex.closed && !quiet && host.using(ex)) return; // 正在倒计时的人不会被关在门外
    ex.until = span ? (closed ? span[1] : span[0]) : Infinity;
    if (!closed && ex.until - t <= 30 && !span.told) {
      span.told = true;
      host.toast(`⏳ 【${clean(ex.name)}】30 秒后关闭，要从那里撤离就快去`);
    }
    if (closed === ex.closed) return;
    ex.closed = closed;
    ex.ring.material.color.set(closed ? 0x56616f : ex.ringCol);
    ex.beam.visible = !closed;
    if (ex.smoke) ex.smoke.visible = !closed;
    if (quiet) return;
    host.toast(closed ? `🔒 撤离点【${clean(ex.name)}】已关闭${ex.until === Infinity ? '，本局不再开放' : `，${mmss(ex.until - t)} 后重新开放`}` : `✅ 撤离点【${clean(ex.name)}】已开放`);
  }

  // 撤离点名称后面的说明：关着就写什么时候开，快关了也提前写
  function exitNote(ex) {
    if (!host || !ex.shut) return '';
    const left = ex.until - host.clock();
    if (ex.closed) return ex.until === Infinity ? '本局已关闭' : `${mmss(left)} 后开放`;
    return left < 90 ? `${mmss(left)} 后关闭` : '';
  }

  // ==================== 暴露信号：传送门出口与随身星核 ====================
  function addPing(kind, x, z, name, from, precise) {
    const def = PING[kind];
    pings = pings.filter(p => !(p.kind === kind && p.from === from));
    pings.push({ kind, x, z, name, from, until: host.clock() + def.sec });
    if (!precise) return;
    const beam = beams.find(b => !b.visible) || beams[0];
    beam.position.x = x;
    beam.position.z = z;
    beam.visible = true;
    beam.userData.until = host.clock() + def.sec;
  }

  // 附近的敌人放下手上的巡逻，赶去信号位置查看
  function lure(x, z, range, count, jitter) {
    if (host.gentle) return 0;
    const at = { x, z };
    const near = host.bots().filter(b => b.alive && b.team !== 'ally' && !b.isTargetDummy && !b.isBoss && !b.focus && flat(b.pos, at) < range)
      .sort((a, b) => flat(a.pos, at) - flat(b.pos, at)).slice(0, count);
    for (const b of near) {
      const to = host.clear(x + (Math.random() - 0.5) * jitter * 2, z + (Math.random() - 0.5) * jitter * 2, 1);
      (b.lastKnownPos ||= new THREE.Vector3()).set(to.x, b.pos.y, to.z);
      b.huntTimer = Math.max(b.huntTimer || 0, Math.min(48, 6 + flat(b.pos, at) / 4));
      b.alertTimer = Math.max(b.alertTimer || 0, 6);
    }
    return near.length;
  }

  function usedPortal(p) {
    if (!host) return;
    addPing('portal', p.tx, p.tz, p.name, 'me', true);
    lure(p.tx, p.tz, 140, 4, 9);
    host.send('portal', p.tx, p.tz, clean(p.name));
    host.toast(`🌀 已穿过${clean(p.name)} · 出口信号会亮 ${PING.portal.sec} 秒，附近的敌人看得到（冷却 8 秒）`);
  }

  function updateRelic(t) {
    const it = host.held().find(i => i && !i.carried && i.rarity === 'red' && (i.value || 0) >= RELIC_WORTH && !i.gearType);
    if (!it) { relic = null; return; }
    if (!relic || relic.uid !== (it.uid || it.id)) {
      relic = { uid: it.uid || it.id, name: it.name, next: t };
      GameAudio.bossWarning?.();
      host.toast(`🚨 你取得了【${it.name}】：大致位置每 ${RELIC_EVERY} 秒向全图广播一次，尽快撤离`);
    } else if (t < relic.next) return;
    relic.next = t + RELIC_EVERY;
    const me = host.player.pos, off = () => (Math.random() - 0.5) * 40;
    const x = me.x + off(), z = me.z + off();
    addPing('relic', x, z, it.name, 'me');
    lure(x, z, 260, 4, 14);
    host.send('relic', x, z, it.name);
  }

  // 收到同房间其他人的信号
  function heard(m, friendly) {
    if (!host || !PING[m.kind]) return;
    if (friendly) {
      if (m.kind === 'relic' && !heardAt[m.id]) host.toast(`💎 队友取得了【${m.name}】，一起掩护撤离`);
      heardAt[m.id] = 1;
      return;
    }
    addPing(m.kind, m.x, m.z, m.name, m.id, m.kind === 'portal');
    const d = Math.round(flat(host.player.pos, m)), t = host.clock();
    if (m.kind === 'portal' && d < 280) host.toast(`📡 ${d} 米外有人用了传送门，出口已标在地图上`);
    if (m.kind === 'relic' && !(t - heardAt[m.id] < 70)) {
      heardAt[m.id] = t;
      GameAudio.bossWarning?.();
      host.toast(`🚨 有人带着【${m.name}】，大致位置已标在地图上（约 ${d} 米）`);
    }
  }

  // ==================== 断层档案：在各区域找记录仪，一段一段听完这个世界的来历 ====================
  const storyRead = id => Math.max(0, Number((GameStorage.get().story || {})[id]) || 0);

  function placeLog() {
    const ch = (GameData.STORY || {})[host.mapId], n = storyRead(host.mapId);
    const next = ch && ch.logs[n], zone = next && (host.map.poiZones || []).find(z => z.id === next.poi);
    if (!zone) {
      if (log) { log.used = true; log.mesh.visible = false; }
      log = null;
      return;
    }
    if (!log) {
      const g = new THREE.Group(), color = 0xff8ae0;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.5), new THREE.MeshStandardMaterial({ color: 0x2a3346, roughness: 0.6, metalness: 0.4 }));
      base.position.y = 0.45;
      const reel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 14), new THREE.MeshBasicMaterial({ color }));
      reel.position.set(0, 0.62, 0.27);
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
      beacon.position.y = 2.5; // 高过视线，走近播放时不挡准星
      const light = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 26, 8, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      light.position.y = 13;
      g.add(base, reel, beacon, light);
      host.scene.add(g);
      log = { id: 'rift_log', type: 'log', name: '断层档案', label: '断层档案', mesh: g, beacon, light, used: false };
      host.map.terminals.push(log);
    }
    const at = host.clear(zone.x + 6, zone.z + 5, 0.8);
    log.x = at.x;
    log.z = at.z;
    log.zone = clean(zone.name);
    log.mesh.position.set(at.x, 0, at.z);
  }

  function readLog() {
    const ch = GameData.STORY[host.mapId], n = storyRead(host.mapId), entry = ch.logs[n], save = GameStorage.get();
    (save.story ||= {})[host.mapId] = n + 1;
    save.credits += 3000;
    const done = n + 1 === ch.logs.length;
    if (done) GameStorage.addMail({ title: `📼 ${ch.no} · ${ch.title}`, body: '这一章的三段档案都找齐了，辛苦费请收好。', credits: 15000, diamonds: 40, from: '情报官 · 零点' });
    GameStorage.save();
    GameAudio.scan();
    showLog(ch, entry, n);
    placeLog();
    host.toast(done ? `📼 ${ch.no}听完了，奖励已寄到邮箱` : `📼 收录 1 段档案 · ✦3,000 · 下一段在【${log ? log.zone : ''}】`);
  }

  // 英文版有自己的译文，其余语言由语言模块转换
  function logText(entry) {
    const en = window.GameI18n && GameI18n.getLang() === 'en';
    return en ? { by: entry.en[0], text: entry.en[1] } : entry;
  }

  function showLog(ch, entry, n) {
    let el = document.getElementById('hud-story');
    if (!el) {
      el = document.createElement('div');
      el.id = 'hud-story';
      el.innerHTML = '<b></b><i></i><p></p>';
      document.getElementById('hud-screen').appendChild(el);
    }
    const { by, text } = logText(entry), [head, who, body] = el.children;
    head.textContent = `📼 ${ch.no} · ${ch.title}（${n + 1}/${ch.logs.length}）`;
    who.textContent = by;
    body.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(logTimer);
    logTimer = setTimeout(() => el.classList.add('hidden'), 6000 + text.length * (/[\u3400-\u9fff]/.test(text) ? 130 : 45));
  }

  // ==================== 地图标记与左侧状态列 ====================
  function marks() {
    if (!host) return [];
    const list = pings.filter(p => p.from !== 'me').map(p => ({ key: 'sig' + p.kind + p.from, x: p.x, z: p.z, color: PING[p.kind].color, label: PING[p.kind].label, world: false }));
    if (log) list.push({ key: 'log', x: log.x, z: log.z, color: '#ff8ae0', label: '断层档案', world: false });
    return list;
  }

  function drawMap(ctx, X, Z, scale, big) {
    if (!host) return;
    const t = host.clock();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px sans-serif';
    for (const s of storms) {
      const x = X(s.x), y = Z(s.z);
      ctx.globalAlpha = t >= s.from ? 0.2 : 0.09;
      ctx.fillStyle = ctx.strokeStyle = s.color;
      ctx.beginPath();
      ctx.arc(x, y, s.r * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = big ? 1.6 : 1;
      ctx.setLineDash(t >= s.from ? [] : [4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (big) ctx.fillText(t >= s.from ? `${s.name} ${mmss(s.to - t)}` : `${s.name} ${mmss(s.from - t)} 后开始`, x, y + s.r * scale - 6);
    }
    ctx.globalAlpha = 1;
    for (const p of pings) {
      const def = PING[p.kind], x = X(p.x), y = Z(p.z), beat = (performance.now() % 1200) / 1200;
      ctx.strokeStyle = ctx.fillStyle = def.color;
      ctx.lineWidth = big ? 2 : 1.4;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(big ? 9 : 5, def.r * scale) * (0.6 + 0.4 * beat), 0, Math.PI * 2);
      ctx.stroke();
      if (big) ctx.fillText(p.from === 'me' ? '我的' + def.label : p.name || def.label, x, y - Math.max(12, def.r * scale) - 3);
    }
    if (log) {
      const x = X(log.x), y = Z(log.z), r = big ? 6 : 3.5;
      ctx.fillStyle = '#ff8ae0';
      ctx.fillRect(x - r, y - r * 0.7, r * 2, r * 1.4);
      if (big) ctx.fillText('断层档案', x, y + 18);
    }
    ctx.restore();
  }

  function renderStatus(t) {
    const rows = [], me = host.player.pos;
    if (inside) rows.push([inside.color, `🌀 ${inside.name} ${mmss(inside.to - t)}`, inside.tip]);
    else {
      const soon = storms.find(s => t < s.from && flat(me, s) < s.r);
      if (soon) rows.push([soon.color, `🌀 ${soon.name} ${mmss(soon.from - t)} 后开始`, soon.tip]);
    }
    if (relic) rows.push([PING.relic.color, '🚨 位置暴露中', `${Math.max(0, Math.ceil(relic.next - t))} 秒后再次广播`]);
    const mine = pings.find(p => p.kind === 'portal' && p.from === 'me');
    if (mine) rows.push([PING.portal.color, '📡 传送信号', `还会亮 ${Math.ceil(mine.until - t)} 秒`]);
    if (log && !host.novice) rows.push(['#ff8ae0', `📼 断层档案 ${storyRead(host.mapId)}/${GameData.STORY[host.mapId].logs.length}`, `${log.zone} ${Math.round(flat(me, log))}m`]);
    let el = document.getElementById('hud-rift');
    if (!el) {
      if (!rows.length) return;
      el = document.createElement('div');
      el.id = 'hud-rift';
      // 桌面挂在小地图旁；手机的小地图在右上角，改放左侧语音列下方
      document.getElementById(document.body.classList.contains('mobile-mode') ? 'hud-screen' : 'hud-minimap-wrap').appendChild(el);
    }
    el.classList.toggle('hidden', !rows.length);
    while (el.children.length > rows.length) el.lastChild.remove();
    rows.forEach(([color, title, note], i) => {
      let row = el.children[i];
      if (!row) {
        row = document.createElement('div');
        row.innerHTML = '<b></b><span></span>';
        el.appendChild(row);
      }
      if (row._c !== color) { row._c = color; row.style.setProperty('--c', color); }
      if (row._t !== title) { row._t = title; row.children[0].textContent = title; }
      if (row._n !== note) { row._n = note; row.children[1].textContent = note; }
    });
  }

  function update(dt) {
    if (!host) return;
    const t = host.clock();
    updateStorms(t, dt);
    for (const b of beams) if (b.visible) {
      b.material.opacity = 0.28 + 0.16 * Math.sin(t * 6);
      if (t >= b.userData.until) b.visible = false;
    }
    slowT -= dt;
    if (slowT > 0) return;
    slowT = 0.25;
    pings = pings.filter(p => t < p.until);
    for (const ex of exits) switchExit(ex, t);
    if (!taught && !host.novice && t > 14) {
      taught = true;
      host.toast('📡 撤离点会随时间开放和关闭，按地图可以看每个点的时间');
    }
    updateRelic(t);
    renderStatus(t);
  }

  // ==================== 阵亡复盘：俯视图画出自己、敌人和致命一击 ====================
  function recapCanvas({ me, foes, killer, colliders }) {
    const c = document.createElement('canvas'), W = 560, H = 380;
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d'), far = foes.reduce((m, f) => Math.max(m, flat(f, me)), 14);
    const half = Math.min(120, Math.max(22, far * 0.72 + 8)), k = H / 2 / half;
    const cx = killer ? (me.x + killer.x) / 2 : me.x, cz = killer ? (me.z + killer.z) / 2 : me.z;
    const X = v => W / 2 + (v - cx) * k, Z = v => H / 2 + (v - cz) * k;
    ctx.fillStyle = '#071021';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(70, 140, 190, .3)';
    ctx.strokeStyle = 'rgba(110, 200, 240, .45)';
    for (const b of colliders) {
      if (b.isCutout || b.active === false || b.maxX < cx - W / k || b.minX > cx + W / k || b.maxZ < cz - H / k || b.minZ > cz + H / k) continue;
      if (b.minY > 3 || (b.maxY != null && b.maxY < 0.5) || b.maxX - b.minX > 200 || b.maxZ - b.minZ > 200) continue;
      const w = Math.max(2, (b.maxX - b.minX) * k), h = Math.max(2, (b.maxZ - b.minZ) * k);
      ctx.fillRect(X(b.minX), Z(b.minZ), w, h);
      ctx.strokeRect(X(b.minX), Z(b.minZ), w, h);
    }
    if (killer) {
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 6]);
      ctx.beginPath();
      ctx.moveTo(X(killer.x), Z(killer.z));
      ctx.lineTo(X(me.x), Z(me.z));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px sans-serif';
    const placed = [];
    const tag = (text, x, y, color) => {
      const w = ctx.measureText(text).width / 2 + 6, tx = Math.max(w, Math.min(W - w, x));
      // 两个敌人站得近时名牌会叠在一起：依次往上、往下找空位，击败你的人先占
      let ty = 0;
      for (const dy of [0, -28, 28, -56, 56, -84, 84]) {
        ty = Math.max(22, Math.min(H - 8, y + dy));
        if (!placed.some(p => Math.abs(p.x - tx) < p.w + w && Math.abs(p.y - ty) < 27)) break;
      }
      placed.push({ x: tx, y: ty, w });
      ctx.fillStyle = 'rgba(4, 9, 18, .8)';
      ctx.fillRect(tx - w, ty - 19, w * 2, 26);
      ctx.fillStyle = color;
      ctx.fillText(text, tx, ty);
    };
    for (const f of [...foes].sort((a, b) => (b === killer) - (a === killer))) {
      ctx.fillStyle = f === killer ? '#ff4d6d' : '#ffae5c';
      ctx.beginPath();
      ctx.arc(X(f.x), Z(f.z), f === killer ? 10 : 7, 0, Math.PI * 2);
      ctx.fill();
      tag(`${f.name} ${Math.round(flat(f, me))}m`, X(f.x), Z(f.z) - 16, ctx.fillStyle);
    }
    // 自己：箭头指向倒下时面对的方向
    ctx.save();
    ctx.translate(X(me.x), Z(me.z));
    ctx.rotate(-me.yaw);
    ctx.fillStyle = 'rgba(44, 244, 255, .16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 70, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62);
    ctx.fill();
    ctx.fillStyle = '#2cf4ff';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(10, 12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-10, 12);
    ctx.fill();
    ctx.restore();
    tag('你', X(me.x), Z(me.z) + 34, '#2cf4ff');
    return c;
  }

  return {
    start, stop, update, gravity, sightCap, exitNote, usedPortal, heard, readLog, marks, drawMap, recapCanvas, storyRead, logText,
    // 供测试查看目前状态
    state: () => ({ on: !!host, storms, inside, exits, pings, relic, log, mix, next: nextStorm })
  };
})();
