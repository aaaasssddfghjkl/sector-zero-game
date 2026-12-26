// 战术地图：地形、分区、道路与地点图标。局内大地图与出战选图共用同一套画法
window.GameTacMap = (() => {
  // 24×24 线条图标
  const ICON = {
    port: 'M12 7v14M12 3a2 2 0 1 0 0 4a2 2 0 1 0 0-4M8 11h8M4 13c0 5 4 8 8 8s8-3 8-8M4 13l-1.5 2.5M20 13l1.5 2.5',
    depot: 'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9',
    lab: 'M9 3h6M10 3v6L4.5 19a1.6 1.6 0 0 0 1.5 2h12a1.6 1.6 0 0 0 1.5-2L14 9V3M7.5 15h9',
    air: 'M12 2.5c1 0 1.5 1.2 1.5 3V10l8 5v2l-8-2.5V19l2.5 2v1L12 21l-4 1v-1l2.5-2v-4.5L2.5 17v-2l8-5V5.5c0-1.8.5-3 1.5-3z',
    data: 'M4 4h16v6H4zM4 14h16v6H4zM7 7h.1M7 17h.1M11 7h6M11 17h6',
    armory: 'M2 9h15l1-2h4v4h-6l-2 3h-4l-2 6H4l2-8H2zM10 11v3',
    radar: 'M4 5a11 11 0 0 0 15 15zM11.5 12.5L18 6M15 3a6 6 0 0 1 6 6M10 20l-2 2M6 16l-2 6h7',
    home: 'M5 21V6l7-3v18M12 9l7 2v10M3 21h18M8 9v.1M8 13v.1M8 17v.1M15.5 14v.1M15.5 17.5v.1',
    vault: 'M3 4h18v15H3zM6 19v2M18 19v2M12 7.5a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 9.5v4M10 11.5h4',
    ice: 'M12 2v20M3.5 7l17 10M20.5 7l-17 10M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5',
    power: 'M13 2L5 14h6l-1 8 9-13h-6z',
    mine: 'M4 9c4-6 12-6 16 0M12 5v3M12 8L5 21M9 6.5l6 0',
    oil: 'M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12zM9 15a3 3 0 0 0 3 3',
    fuel: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.5-6.5C10 9 11 6 12 2zM12 20c-2 0-3-1.5-3-3s2-2.5 3-5c1 2.5 3 3.5 3 5s-1 3-3 3z',
    gear: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2L19 19M19 5l-2.8 2.8M7.8 16.2L5 19',
    medic: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    scrap: 'M3 21V11l6 4v-4l6 4V5h5v16zM7 18h2M12 18h2M17 18h.1',
    temple: 'M12 2L3 8h18zM5 8v10M9.7 8v10M14.3 8v10M19 8v10M3 21h18M4 18h16',
    ruins: 'M4 21V5h3v16M10 21V9h3v12M16 21v-7h4v7M2 21h20M3 5h5M9.5 9h4',
    oasis: 'M12 21c0-5 .5-8 1.5-11M13.5 10C11 6 7 6 4 9M13.5 10c-3-1-6 1-7 5M13.5 10c0-4 3-6 7-5M13.5 10c3-1 6 1 7 4M5 21h14',
    market: 'M3 9l2-5h14l2 5M3 9c0 3 4.5 3 4.5 0 0 3 4.5 3 4.5 0 0 3 4.5 3 4.5 0 0 3 4.5 3 4.5 0M5 12v9h14v-9M10 21v-5h4v5',
    fort: 'M4 21V6h3v3h3V6h4v3h3V6h3v15zM10 21v-5a2 2 0 0 1 4 0v5',
    nuke: 'M12 10.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3M9.5 7.700L7 3.400A10 10 0 0 0 2 12h5a5 5 0 0 1 2.5-4.300zM14.5 7.700L17 3.400A10 10 0 0 1 22 12h-5a5 5 0 0 0-2.5-4.300zM9.5 16.300L7 20.600a10 10 0 0 0 10 0l-2.5-4.300a5 5 0 0 1-5 0z',
    crown: 'M3 19h18M4 16L3 6l5 4 4-7 4 7 5-4-1 10z',
    exit: 'M13 4h6v16h-6M3 12h11M10 7.5l4.5 4.5-4.5 4.5',
    coin: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7l1.5 3.5L17 12l-3.5 1.5L12 17l-1.5-3.5L7 12l3.5-1.5z',
    lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
    gate: 'M12 3a6.5 9 0 1 0 0 18a6.5 9 0 1 0 0-18M12 8a3 4 0 1 0 0 8a3 4 0 1 0 0-8',
    skull: 'M12 3a8 8 0 0 0-5 14v4h10v-4a8 8 0 0 0-5-14M9 11v1.5M15 11v1.5M10.5 21v-2M13.5 21v-2'
  };
  // 地点 → [图标, 短名]
  const PLACE = {
    cargo_bay: { core: ['vault', '量子金库'], west_pier: ['port', '货柜码头'], lab: ['lab', '科研学院'], airfield: ['air', '航空跑道'], datacenter: ['data', '云端机房'], armory: ['armory', '兵工厂'], radar: ['radar', '雷达站'], dock: ['depot', '转运站'], apartments: ['home', '公寓区'] },
    frost_harbor: { core: ['ice', '破冰核心'], shipyard: ['port', '破冰船坞'], biolab: ['lab', '低温科研'], cryo: ['depot', '冻库'], dorm: ['home', '科考宿舍'], rig: ['oil', '钻井平台'], aurora: ['radar', '极光雷达'], outpost: ['fort', '峭壁哨所'], glacier: ['mine', '冰桥'] },
    red_reactor: { core: ['nuke', '反应堆'], substation: ['power', '变电站'], mine: ['mine', '深井矿区'], refinery: ['oil', '精炼厂'], fuel: ['fuel', '燃料库'], turbine: ['gear', '涡轮机房'], hazmat: ['medic', '抢险站'], ctrl: ['radar', '控制塔'], scrap: ['scrap', '废料场'] },
    sand_citadel: { core: ['temple', '方尖圣殿'], ruins: ['ruins', '古代遗址'], airstrip: ['air', '北部空港'], pump: ['oil', '输油泵站'], oasis: ['oasis', '绿洲'], camp: ['armory', '佣兵营地'], bazaar: ['market', '黄金集市'], caravan: ['depot', '商队关隘'], dune_radar: ['radar', '沙尘哨塔'] },
    void_citadel: { core: ['crown', '黑塔内殿'], warpport: ['air', '跃迁机场'], shadow: ['home', '特工区'], biovault: ['lab', '基因库'], fort: ['fort', '军备要塞'], oracle: ['temple', '神谕殿'], darknet: ['data', '暗网中枢'], plaza: ['ruins', '遗迹广场'], array: ['radar', '深空阵列'] }
  };
  // 大逃杀等没有专属表的地点，按名称前的符号判断类型
  const BY_MARK = [[/⚓|⛵|🚢/, 'port'], [/📦|🚚/, 'depot'], [/🧬|🔬|🧪/, 'lab'], [/✈|🛫|🚀|🛬/, 'air'], [/💻|🖥/, 'data'], [/🔫|⚔|🎯/, 'armory'], [/🛰|📡/, 'radar'], [/🏢|🏠|🏘|🏙|🏨/, 'home'], [/❄|🧊|🏔/, 'ice'], [/⚡|🔋/, 'power'], [/⛏|🏗/, 'mine'], [/🛢/, 'oil'], [/🔥|🌋/, 'fuel'], [/🔧|⚙/, 'gear'], [/🚒|🏥|➕/, 'medic'], [/🏭|♻/, 'scrap'], [/☀|🔮|⛩/, 'temple'], [/🏛|🗿/, 'ruins'], [/🌴|🌳|🌲|🌾/, 'oasis'], [/🏪|🎪|🎡/, 'market'], [/🛡|🏰/, 'fort'], [/☢/, 'nuke'], [/👑/, 'crown']];
  // 大逃杀地点的短名：地图上只放得下两到四个字
  const BR_SHORT = {
    中央星穹塔: '星穹塔', 西北航太城: '航太城', 北极星雷达站: '雷达站', 东北重工港: '重工港', 西翼矿脉基地: '矿脉', 东翼量子塔: '量子塔', 西南物流枢纽: '物流站',
    南门大桥哨所: '大桥', 东南军事机场: '机场', 西北反应炉: '反应炉', 北翼通信站: '通信站', 东北科研院: '科研院', 西区堡垒: '堡垒', 东区变电站: '变电站',
    西南前哨营: '前哨营', 南翼补给站: '补给站', 东南靶训场: '靶场', 霓虹毒雾炼厂: '毒雾厂', 赛博旧城区: '旧城区', 坠毁母舰残骸: '母舰残骸', 星穹机甲竞技场: '竞技场'
  };
  const THEME = {
    cargo_bay: { void: '#071622', wave: 'rgba(84,170,205,.13)', land: '#1b2830', edge: '#6fb7c9', road: '#33454f', kind: 'sea' },
    frost_harbor: { void: '#0a1d2b', wave: 'rgba(170,225,245,.15)', land: '#273946', edge: '#a9dcec', road: '#435c6b', kind: 'sea' },
    red_reactor: { void: '#150b0b', wave: 'rgba(235,110,60,.12)', land: '#2a201e', edge: '#dd8258', road: '#46342e', kind: 'rock' },
    sand_citadel: { void: '#171107', wave: 'rgba(225,175,90,.12)', land: '#332a1b', edge: '#dcae62', road: '#54462d', kind: 'sand' },
    void_citadel: { void: '#0c0716', wave: 'rgba(190,120,240,.16)', land: '#241b33', edge: '#b98be6', road: '#3c2e54', kind: 'star' }
  };
  const EXIT = { free: ['exit', '#4be3a2'], paid: ['coin', '#f2c14b'], lever: ['radar', '#c79bff'] };
  const paths = {};
  const pathOf = k => paths[k] || (paths[k] = new Path2D(ICON[k] || ICON.depot));
  const spec = id => (window.GameMap && GameMap.specs && GameMap.specs[id]) || null;

  function placeOf(mapId, p) {
    const own = PLACE[mapId] && PLACE[mapId][p.id];
    if (own) return own;
    const raw = String(p.name || ''), hit = BY_MARK.find(([re]) => re.test(raw));
    const bare = raw.replace(/^[^\p{L}\p{N}]+/u, '');
    return [hit ? hit[1] : 'depot', BR_SHORT[bare] || bare.slice(0, 7)];
  }

  function icon(ctx, kind, x, y, size, color, width = 2) {
    ctx.save();
    ctx.translate(x - size / 2, y - size / 2);
    ctx.scale(size / 24, size / 24);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.stroke(pathOf(kind));
    ctx.restore();
  }
  const svg = (kind, cls = '') => `<svg class="tm-ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[kind] || ICON.depot}"/></svg>`;

  function trace(ctx, poly, X, Z) {
    ctx.beginPath();
    poly.forEach(([x, z], i) => i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z)));
    ctx.closePath();
  }

  // 每个地点管辖的范围：与相邻地点的中垂线依次切开
  function cellsOf(sp) {
    if (sp._cells) return sp._cells;
    const hx = sp.halfX, hz = sp.halfZ;
    sp._cells = sp.poiRoster.map(p => {
      let poly = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
      for (const q of sp.poiRoster) {
        if (q === p) continue;
        const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, nx = q.x - p.x, nz = q.z - p.z;
        const side = v => (v[0] - mx) * nx + (v[1] - mz) * nz, out = [];
        poly.forEach((a, i) => {
          const b = poly[(i + 1) % poly.length], da = side(a), db = side(b);
          if (da <= 0) out.push(a);
          if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
        });
        poly = out;
      }
      return poly;
    });
    return sp._cells;
  }

  // 道路：最短连通线，再补回中央的两条近路
  function roadsOf(sp) {
    if (sp._roads) return sp._roads;
    const P = sp.poiRoster, used = [0], roads = [], d = (a, b) => Math.hypot(P[a].x - P[b].x, P[a].z - P[b].z);
    while (used.length < P.length) {
      let best = null;
      for (const a of used) for (let b = 0; b < P.length; b++) if (!used.includes(b) && (!best || d(a, b) < best[2])) best = [a, b, d(a, b)];
      used.push(best[1]); roads.push(best);
    }
    P.map((_, i) => i).slice(1).sort((a, b) => d(0, a) - d(0, b)).filter(i => !roads.some(r => r[0] === 0 && r[1] === i)).slice(0, 2).forEach(i => roads.push([0, i]));
    return (sp._roads = roads.map(([a, b]) => [P[a], P[b]]));
  }

  function backdrop(ctx, t, W, H) {
    ctx.fillStyle = t.void;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = t.wave;
    ctx.lineWidth = 1;
    if (t.kind === 'star') {
      for (let i = 0; i < 90; i++) { const r = (i * 7919) % 997 / 997, q = (i * 6101) % 991 / 991; ctx.fillRect(r * W, q * H, i % 7 ? 1 : 2, i % 7 ? 1 : 2); }
    } else {
      const gap = t.kind === 'sand' ? 16 : 12, amp = t.kind === 'sea' ? 2 : 4;
      for (let y = 6; y < H; y += gap) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8) { const yy = y + Math.sin(x / (t.kind === 'sea' ? 9 : 34) + y) * amp; x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 地形底图：海面／荒漠、陆地、分区着色、道路
  function terrain(ctx, id, X, Z, s, W, H, { blocks = true } = {}) {
    const sp = spec(id), t = THEME[id];
    if (!sp || !t) return false;
    backdrop(ctx, t, W, H);
    ctx.save();
    trace(ctx, sp.outlinePoly, X, Z);
    ctx.shadowColor = '#000'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
    ctx.fillStyle = t.land; ctx.fill();
    ctx.restore();
    ctx.save();
    trace(ctx, sp.outlinePoly, X, Z);
    ctx.clip();
    cellsOf(sp).forEach((poly, i) => {
      trace(ctx, poly, X, Z);
      ctx.fillStyle = sp.poiRoster[i].color;
      ctx.globalAlpha = i ? 0.13 : 0.24;
      ctx.fill();
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = t.edge; ctx.lineWidth = 1; ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    });
    ctx.globalAlpha = 1;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const [color, w] of [[t.road, 15], ['rgba(255,255,255,.13)', 1.6]]) {
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, w * s);
      for (const [a, b] of roadsOf(sp)) {
        ctx.beginPath(); ctx.moveTo(X(a.x), Z(a.z)); ctx.lineTo(X(b.x), Z(b.z)); ctx.stroke();
      }
    }
    if (blocks) {
      sp.poiRoster.forEach((p, i) => {
        ctx.fillStyle = 'rgba(214,234,242,.20)';
        [[0, 0, 36, 28], [-44, -20, 16, 22], [40, -26, 22, 14], [-34, 34, 24, 14], [38, 32, 16, 20]].forEach(([dx, dz, w, h], k) => {
          if (i % 2) dx = -dx;
          if (k && (i + k) % 5 === 0) return;
          ctx.fillRect(X(p.x + dx - w / 2), Z(p.z + dz - h / 2), w * s, h * s);
        });
      });
    }
    ctx.restore();
    ctx.save();
    trace(ctx, sp.outlinePoly, X, Z);
    ctx.strokeStyle = t.edge; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
    return true;
  }

  function badge(ctx, kind, x, y, r, color) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 5;
    ctx.fillStyle = color; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(6,14,20,.9)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    icon(ctx, kind, x, y, r * 1.18, '#0a141b', 2.4);
  }

  // 地点徽章与短名。names=false 只画图标
  function places(ctx, id, list, X, Z, W, H, { r = 13, font = 12, names = true, ranked = false } = {}) {
    // ranked：高价值地点图标大、普通地点小，一眼分得出主次
    const size = (p, i) => ranked ? r * (p.tier >= 3 ? 1.1 : p.tier === 2 ? 0.85 : 0.68) : (i ? r : r * 1.22);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `700 ${font}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.lineJoin = 'round';
    // 名称放徽章下面，挤不下就改放上面，再不行只留图标
    const boxes = list.map((p, i) => { const q = size(p, i); return [X(p.x) - q, Z(p.z) - q, X(p.x) + q, Z(p.z) + q]; });
    const hit = (b, self) => boxes.some((o, k) => k !== self && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
    list.forEach((p, i) => {
      const x = X(p.x), y = Z(p.z), rr = size(p, i);
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
      const [kind, name] = placeOf(id, p);
      badge(ctx, kind, x, y, rr, typeof p.color === 'number' ? '#' + p.color.toString(16).padStart(6, '0') : p.color || '#9fd4e4');
      if (ctx._reserve) ctx._reserve(x - rr, y - rr, rr * 2, rr * 2 + (names ? font + 5 : 0));
      if (!names) return;
      const half = ctx.measureText(name).width / 2 + 3, tx = Math.max(half, Math.min(W - half, x));
      const ty = [y + rr + font, y - rr - 4].find(v => !hit([tx - half + 3, v - font + 2, tx + half - 3, v], i));
      if (ty === undefined) return;
      boxes.push([tx - half + 3, ty - font + 2, tx + half - 3, ty]);
      ctx._plain = true;
      ctx.strokeStyle = 'rgba(4,10,15,.92)'; ctx.lineWidth = 3.5;
      ctx.strokeText(name, tx, ty);
      ctx.fillStyle = '#f0f8fb';
      ctx.fillText(name, tx, ty);
      ctx._plain = false;
    });
    ctx.restore();
  }

  function exitMark(ctx, type, x, y, r, off) {
    const [kind, color] = EXIT[type] || EXIT.free;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#081218'; ctx.fill();
    ctx.strokeStyle = off ? '#8794a6' : color; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    icon(ctx, kind, x, y, r * 1.25, off ? '#8794a6' : color, 2.4);
  }

  // 出战选图用的整张预览；mini 只画地形与小色点
  function preview(canvas, id, { mini = false } = {}) {
    const sp = spec(id), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!sp || w < 8 || h < 8) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pad = mini ? 4 : 26, s = Math.min((w - pad * 2) / (sp.halfX * 2), (h - pad * 2) / (sp.halfZ * 2));
    const X = v => w / 2 + v * s, Z = v => h / 2 + v * s;
    terrain(ctx, id, X, Z, s, w, h, { blocks: !mini });
    if (mini) {
      sp.poiRoster.forEach((p, i) => { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(X(p.x), Z(p.z), i ? 1.8 : 2.8, 0, 7); ctx.fill(); });
      return true;
    }
    const small = Math.min(w, h * 1.4) < 420;
    sp.extractPoints.forEach(e => exitMark(ctx, e.exType, X(e.x), Z(e.z), small ? 8 : 10));
    places(ctx, id, sp.poiRoster, X, Z, w, h, { r: small ? 10 : 14, font: small ? 10 : 12.5 });
    return true;
  }

  return { terrain, places, preview, exitMark, icon, svg, spec, placeOf, EXIT };
})();
