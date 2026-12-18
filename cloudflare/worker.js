// Cloudflare Workers Asia-Pacific Edge Accelerator & Low-Latency Game Hub for 《星蚀回响：断层协议》
// Terminates WebSocket rooms/pong directly inside APAC Edge Durable Objects (eliminating trans-Pacific Render hops)
// and caches static GLB/JS/CSS assets at APAC edge PoPs while keeping API/HTML/version fresh!
import { DurableObject } from 'cloudflare:workers';
const GameSensitiveWord = globalThis.GameSensitiveWord || null;

const ORIGIN = 'https://sector-zero-game.onrender.com';
const MAP_SQUAD_COUNTS = { cargo_bay: 3, frost_harbor: 4, red_reactor: 4, sand_citadel: 5, void_citadel: 5, ice_station: 4, solar_forge: 4, eclipse_island: 16, collection_hall: 1 };
Object.setPrototypeOf(MAP_SQUAD_COUNTS, null); // 防 "constructor"/"__proto__" 地圖名繞過白名單
// 撤離四階難度白名單（需與 server/server.js、js/data.js 保持一致）
const EXTRACT_DIFFS = new Set(['stable', 'surge', 'overdrive', 'eclipse']);
function normExtractDiff(v) { return EXTRACT_DIFFS.has(v) ? v : 'stable'; }

function safeText(val, maxLen, fallback = '') {
  if (val == null) return fallback;
  const s = (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') ? String(val) : '';
  const cleaned = s.replace(/[<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

const WORKER_BAD_HAN_SOURCE = "(?:周.*永.*明|月巴|月半|越巴|粤巴|岳巴|阅巴|月吧|月爸|月霸|越半|粤半|岳半|阅半|月伴|月扮|米田共|春虫虫|土立土及|[肥胖猪豬婊贱賤蠢笨垃圾粪糞妓奸醜丑]|[飞飛费費腓淝][猪豬竹珠株宅]|[庞龐旁螃][子仔猪豬竹逼比]|[傻沙砂纱鲨啥煞厦][逼比笔币哔壁屄批雕屌叼吊鸟Bｂ2]|[脑腦恼惱][残殘蚕蠶惨慘瘫癱痰]|老[残殘瘫癱]|智[障账杖]|治障|滞障|弱[智质制至滞]|若[智质至滞]|白[痴癡吃]|[废廢肺沸][物务雾柴豺伍]|垃[圾级基鸡雞]|拉[圾级基鸡雞]|腊[鸡雞基]|辣[鸡雞基]|[贱賤剑劍建健见見][人货貨逼比婢]|[婊表标標裱][子仔姐]|畜[生牲]|初生|处生|[杂雜砸][种種肿]|[狗苟][屎使死逼比日杂崽腿]|[去趣趋蛆][死四]|死[妈媽全家爹娘鬼狗猪豬胖肥蠢]|[四思私司][妈媽]|全家[死四]|户口本|骨灰盒|[草艹操肏糙曹槽][你尼泥拟][妈媽马馬麻玛瑪]|[尼你泥拟][玛瑪妈媽麻马馬][的逼比哔批死]|操你|干你|日你|[妈媽][的逼比哔批]|[麻马馬]勒[戈个][壁逼比]|麻[痹痺批逼比]|[王忘亡]八|[滚滾棍][蛋淡粗]|娘炮|矮子|瘸子|秃驴|外[挂掛瓜]|歪[挂掛]|作[弊币]|坐弊|开[挂掛])";
const WORKER_PINYIN_BAD_SOURCE = "(?:zhou.*yong.*ming|yueba|yueban|feizhu|feizhai|feipo|feilao|feizai|feigou|feibi|pangzi|pangzhu|pangbi|sifei|sipang|chunzhu|benzhu|zhutou|zhunao|choubi|choubaguai|shabi|dashabi|shadiao|shadia|shaluan|caonima|nimabi|nimasile|siquanjia|quanjiasi|simama|naocan|naotan|ruozhi|zhizhang|feiwu|laji|goushi|goubi|gouzazhong|zazhong|chusheng|biaozi|jianren|jianhuo|jianbi|chunhuo|baichi|biantai|wangbadan|gunnima|gundan|waigua|zuobi|kaigua|malegobi|malegebi|nmsl|wdnmd|mlgb|cnmd|qnmd|rnmb|fuck|fck|shit|bitch|asshole|bastard|dickhead|pussy|cunt|whore|slut|nigger|faggot|retard|fatso|fatty)";
const WORKER_BAD_HAN_RE = new RegExp(WORKER_BAD_HAN_SOURCE, 'i');
const WORKER_PINYIN_BAD_RE = new RegExp(WORKER_PINYIN_BAD_SOURCE);
const WORKER_BAD_HAN_GLOBAL = new RegExp(WORKER_BAD_HAN_SOURCE, 'gi');
const WORKER_PINYIN_GLOBAL = new RegExp(WORKER_PINYIN_BAD_SOURCE, 'gi');

function isBlockedWorkerNickname(name) {
  const rawStr = String(name == null ? '' : name);
  if (/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3\u{1F000}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u3297\u3299]/u.test(rawStr)) return true;
  if (/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202F\u2060-\u206F\uFEFF]/.test(rawStr)) return true;
  const trimmed = rawStr.trim();
  if (!trimmed) return false;
  if (!/^[\p{Script=Han}A-Za-z0-9_\-· ]+$/u.test(trimmed)) return true;
  const norm = trimmed.normalize('NFKC');
  const hanCompact = norm.replace(/[\s0-9`~!@#$%^&*()\-_=+\[\]{}\\|;:'",.<>/?·—…A-Za-z]+/g, '');
  let hanRecomposed = hanCompact;
  for (const [k, v] of [['月巴','肥'],['月半','胖'],['米田共','粪'],['春虫虫','蠢'],['土立土及','垃圾'],['女表','婊'],['女干','奸'],['女马','妈'],['犭句','狗'],['豕者','猪'],['贝戋','贱'],['貝戔','賤'],['尸比','逼'],['穴比','逼'],['口区','呕'],['歹匕','死'],['月卤','脑'],['氵衮','滚'],['尸匕','屁'],['尸尿','尿']]) {
    hanRecomposed = hanRecomposed.split(k).join(v);
  }
  const compactNoSep = norm.replace(/[\s`~!@#$%^&*()\-_=+\[\]{}\\|;:'",.<>/?·—…]+/g, '');
  const BAD_HAN_RE = WORKER_BAD_HAN_RE;
  if (BAD_HAN_RE.test(hanCompact) || BAD_HAN_RE.test(hanRecomposed) || BAD_HAN_RE.test(compactNoSep)) return true;
  const alphaOnly = norm.toLowerCase().replace(/[^a-z]/g, '');
  const leetNorm = norm.toLowerCase().replace(/[^a-z0-9@$]/g, '').replace(/0/g,'o').replace(/1/g,'i').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/@/g,'a').replace(/\$/g,'s');
  const PINYIN_BAD_RE = WORKER_PINYIN_BAD_RE;
  if (PINYIN_BAD_RE.test(alphaOnly) || PINYIN_BAD_RE.test(leetNorm)) return true;
  const SHORT_BAD = new Set(['sb','2b','jb','cnm','nmb','tmd','nmd','mmp','fk','fuq','pig','ugly','fat','scum','idiot','moron','loser','nima','mabi','qusi','nmsl','mlgb','wdnmd','fw','nc']);
  const tokens = norm.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const alphaTokens = norm.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  if (SHORT_BAD.has(norm.toLowerCase().replace(/[^a-z0-9]/g, '')) || tokens.some(t => SHORT_BAD.has(t)) || alphaTokens.some(t => SHORT_BAD.has(t))) return true;
  return !!(GameSensitiveWord && GameSensitiveWord.validateNickname(trimmed).blocked);
}

function safeNickname(val, fallback = '') {
  const cleaned = safeText(val, 14, '');
  if (!cleaned) return fallback;
  return isBlockedWorkerNickname(cleaned) ? ('违规昵称' + Math.floor(10000 + Math.random() * 90000)) : cleaned;
}

function censorWorkerText(str) {
  const s = String(str == null ? '' : str);
  if (!s) return s;
  if (GameSensitiveWord && GameSensitiveWord.replace) return GameSensitiveWord.replace(s, '*');
  return s
    .replace(WORKER_BAD_HAN_GLOBAL, m => '*'.repeat(m.length))
    .replace(WORKER_PINYIN_GLOBAL, m => '*'.repeat(m.length));
}

function sanitizeWorkerHallData(raw, fallbackPlayer) {
  const redItems = Array.isArray(raw && raw.redItems)
    ? raw.redItems.slice(0, 20).map(it => ({
        id: safeText(it && it.id, 32),
        deposited: Math.max(0, Math.min(999, Number(it && it.deposited) || 0))
      }))
    : [];
  const slotItems = Array.isArray(raw && raw.slotItems)
    ? raw.slotItems.slice(0, 7).map(id => safeText(id, 32))
    : null;
  return {
    hostUid: Number(raw && raw.hostUid) || 0,
    hostName: safeNickname(raw && raw.hostName, safeNickname(fallbackPlayer && fallbackPlayer.name, '行者')),
    redItems,
    slotItems
  };
}

function safeJsonSend(ws, payload) {
  try {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(payload));
  } catch { }
}

export class EclipseGameHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.clients = new Map(); // WebSocket -> playerObj
    this.rooms = new Map();   // roomId -> roomObj
    this.matchQueue = [];
    this.hydrated = false;
  }

  ensureHydrated() {
    if (this.hydrated) return;
    this.hydrated = true;
    const sockets = this.ctx.getWebSockets();
    for (const ws of sockets) {
      let saved = null;
      try { saved = ws.deserializeAttachment(); } catch { }
      const p = Object.assign({
        id: 'p_' + Math.random().toString(36).slice(2, 9),
        name: '行者-' + Math.floor(100 + Math.random() * 900),
        roomId: null,
        roomMeta: null,
        squadId: 1,
        team: 'squad_1',
        operatorId: 'phantom',
        walkerId: 'phantom',
        opSkinId: 'op_default',
        weaponId: 'ak47',
        skinId: 'default',
        x: 0, y: 1.7, z: 50,
        yaw: 0, pitch: 0,
        hp: 100, armor: 50, alive: true, slot: 1
      }, saved || {}, { ws });
      this.clients.set(ws, p);
      if (p.roomId && p.roomMeta) {
        let room = this.rooms.get(p.roomId);
        if (!room) {
          room = { ...p.roomMeta, players: new Map() };
          this.rooms.set(p.roomId, room);
        }
        room.players.set(p.id, p);
      }
      if (p.queueMode) {
        this.matchQueue.push(p);
      }
    }
  }

  persistPlayer(p) {
    if (!p || !p.ws || typeof p.ws.serializeAttachment !== 'function') return;
    try {
      p.ws.serializeAttachment({
        id: p.id,
        name: p.name,
        roomId: p.roomId,
        roomMeta: p.roomMeta,
        squadId: p.squadId,
        team: p.team,
        operatorId: p.operatorId,
        walkerId: p.walkerId,
        opSkinId: p.opSkinId,
        weaponId: p.weaponId,
        skinId: p.skinId,
        queueMode: p.queueMode || null,
        queueMap: p.queueMap || null,
        queueSquadSize: p.queueSquadSize || 0,
        queueJoinedAt: p.queueJoinedAt || 0,
        queueRank: p.queueRank || 0,
        queueNoAi: !!p.queueNoAi,
        queueDiff: p.queueDiff || ''
      });
    } catch { }
  }

  getOnlineStats() {
    let inMatch = 0;
    for (const r of this.rooms.values()) inMatch += r.players.size;
    return { online: this.clients.size, inMatch, queuing: this.matchQueue.length };
  }

  getRoomList() {
    const list = [];
    for (const r of this.rooms.values()) {
      if (r.mode === 'hall') continue;
      list.push({
        id: r.id,
        name: r.name,
        mode: r.mode,
        mapId: r.mapId,
        squadSize: r.squadSize,
        squadCount: r.squadCount,
        players: r.players.size,
        maxPlayers: r.maxPlayers
      });
    }
    return list;
  }

  makeRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 16; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
      if (!this.rooms.has(code)) return code;
    }
    return 'R' + Math.random().toString(36).slice(2, 5).toUpperCase();
  }

  broadcastRoom(room, payload, excludeWs = null) {
    const msg = JSON.stringify(payload);
    for (const p of room.players.values()) {
      if (p.ws !== excludeWs && p.ws && p.ws.readyState === 1) {
        try { p.ws.send(msg); } catch { }
      }
    }
  }

  broadcastOnlineStats() {
    const msg = JSON.stringify({ type: 'online_stats', ...this.getOnlineStats() });
    for (const ws of this.clients.keys()) {
      if (ws.readyState === 1) {
        try { ws.send(msg); } catch { }
      }
    }
  }

  removeFromQueue(player) {
    const idx = this.matchQueue.indexOf(player);
    if (idx !== -1) this.matchQueue.splice(idx, 1);
    const hadQueue = !!(player.queueMode || player.queueMap || player.queueSquadSize || player.queueJoinedAt);
    player.queueMode = null;
    player.queueMap = null;
    player.queueSquadSize = 0;
    player.queueJoinedAt = 0;
    player.queueRank = 0;
    player.queueNoAi = false;
    player.queueDiff = '';
    if (hadQueue) this.persistPlayer(player);
  }

  getQueueNeed(qMode, qMap, qSq) {
    if (qMode === 'duel') return 2;
    if (qMode === 'arena') return 8;
    if (qMode === 'bomb') return 10;
    if (qMode === 'br') return 8;
    const sc = MAP_SQUAD_COUNTS[qMap] || 3;
    const sq = Math.max(1, Math.min(4, Number(qSq) || 4));
    return sc * sq;
  }

  leaveCurrentRoom(player) {
    if (!player.roomId) return;
    const room = this.rooms.get(player.roomId);
    if (room) {
      room.players.delete(player.id);
      this.broadcastRoom(room, { type: 'player_left', id: player.id, name: player.name });
      if (room.players.size === 0) this.rooms.delete(room.id);
    }
    player.roomId = null;
    player.roomMeta = null;
    this.persistPlayer(player);
    this.broadcastOnlineStats();
  }

  joinRoom(player, room, preferFirstSquad = false) {
    const counts = {};
    for (let s = 1; s <= room.squadCount; s++) counts[s] = 0;
    for (const p of room.players.values()) counts[p.squadId] = (counts[p.squadId] || 0) + 1;

    let assignedSquad = 1;
    if (preferFirstSquad && counts[1] < room.squadSize) {
      assignedSquad = 1;
    } else {
      let bestSq = 1, bestCnt = Infinity;
      for (let s = 1; s <= room.squadCount; s++) {
        if (counts[s] < room.squadSize && counts[s] < bestCnt) {
          bestCnt = counts[s];
          bestSq = s;
        }
      }
      assignedSquad = bestSq;
    }

    player.squadId = assignedSquad;
    player.team = 'squad_' + assignedSquad;
    player.roomId = room.id;
    player.roomMeta = {
      id: room.id, name: room.name, mode: room.mode,
      mapId: room.mapId, squadSize: room.squadSize,
      squadCount: room.squadCount, maxPlayers: room.maxPlayers,
      ranked: !!room.ranked, aiBackfill: !!room.aiBackfill,
      matchedHumans: room.matchedHumans || 0, difficulty: room.difficulty || ''
    };
    room.players.set(player.id, player);
    this.persistPlayer(player);

    const peers = [];
    for (const p of room.players.values()) {
      if (p.id !== player.id) {
        peers.push({
          id: p.id, name: p.name, squadId: p.squadId, team: p.team, operatorId: p.operatorId,
          weaponId: p.weaponId, skinId: p.skinId,
          helmetId: p.helmetId || '', armorId: p.armorId || '', backpackId: p.backpackId || '',
          x: p.x, y: p.y, z: p.z, yaw: p.yaw, hp: p.hp, alive: p.alive
        });
      }
    }

    safeJsonSend(player.ws, {
      type: 'joined_room',
      room: {
        id: room.id, name: room.name, mode: room.mode,
        mapId: room.mapId, squadSize: room.squadSize, squadCount: room.squadCount,
        aiBackfill: !!room.aiBackfill,
        matchedHumans: room.matchedHumans || room.players.size,
        difficulty: room.difficulty || '',
        hallData: room.hallData || null
      },
      yourId: player.id,
      yourSquadId: player.squadId,
      yourTeam: player.team,
      peers
    });

    this.broadcastRoom(room, {
      type: 'player_joined',
      player: {
        id: player.id, name: player.name, squadId: player.squadId, team: player.team, operatorId: player.operatorId,
        weaponId: player.weaponId, skinId: player.skinId,
        helmetId: player.helmetId || '', armorId: player.armorId || '', backpackId: player.backpackId || '',
        x: player.x, y: player.y, z: player.z, yaw: player.yaw, hp: player.hp, alive: true
      }
    }, player.ws);
  }

  async tryMatchQueue() {
    const groups = new Map();
    for (const p of this.matchQueue) {
      if (!p.ws || p.ws.readyState !== 1) continue;
      const key = p.queueMode === 'extraction'
        ? (p.queueMode + '|' + p.queueMap + '|' + p.queueSquadSize + '|' + normExtractDiff(p.queueDiff))
        : (p.queueMode + '|' + p.queueMap + '|0');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
    for (const [key, list] of groups.entries()) {
      const [qMode, qMap, qSq, qDiff] = key.split('|');
      const need = this.getQueueNeed(qMode, qMap, qSq);
      list.forEach(p => safeJsonSend(p.ws, { type: 'queue_status', count: list.length, need }));
      const oldestWaitMs = list.length > 0 ? (Date.now() - Math.min(...list.map(p => p.queueJoinedAt || Date.now()))) : 0;
      // 與主站 tryMatchQueue 規則對齊：禁 AI 補位需 ≥2 真人且等 18 秒；高段位（≥1800）等 12 秒；其餘 6 秒
      const anyNoAi = list.some(p => p.queueNoAi);
      const maxRank = list.reduce((mx, p) => Math.max(mx, p.queueRank || 0), 0);
      const waitThresholdMs = anyNoAi ? 18000 : (maxRank >= 1800 ? 12000 : 6000);
      const minStartPlayers = anyNoAi ? 2 : 1;
      if (list.length >= need || (list.length >= minStartPlayers && oldestWaitMs >= waitThresholdMs)) {
        const batch = list.splice(0, Math.min(need, list.length));
        batch.forEach(p => this.removeFromQueue(p));
        const aiBackfill = !anyNoAi && (batch.length < need);
        const code = this.makeRoomCode();
        const brSq = Math.max(1, Math.min(4, Number(qSq) || 1));
        const squadSize = qMode === 'duel' ? 1 : (qMode === 'br' ? brSq : (qMode === 'arena' ? 4 : (qMode === 'bomb' ? 5 : (Number(qSq) || 4))));
        const squadCount = qMode === 'br' ? Math.ceil(16 / squadSize) : ((qMode === 'duel' || qMode === 'arena' || qMode === 'bomb') ? 2 : (MAP_SQUAD_COUNTS[qMap] || 3));
        const room = {
          id: code,
          name: '排位匹配 #' + code,
          mode: qMode,
          mapId: qMap || 'cargo_bay',
          squadSize,
          squadCount,
          maxPlayers: squadSize * squadCount,
          ranked: true,
          aiBackfill,
          matchedHumans: batch.length,
          difficulty: qMode === 'extraction' ? normExtractDiff(qDiff) : '',
          players: new Map()
        };
        this.rooms.set(code, room);
        batch.forEach(p => this.joinRoom(p, room, false));
      }
    }
    if (this.matchQueue.length > 0) {
      try { await this.ctx.storage.setAlarm(Date.now() + 2000); } catch { }
    }
  }

  async alarm() {
    this.ensureHydrated();
    if (this.matchQueue.length > 0) {
      await this.tryMatchQueue();
    }
  }

  async fetch(request) {
    this.ensureHydrated();
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);

    const player = {
      id: 'p_' + Math.random().toString(36).slice(2, 9),
      ws: server,
      name: '行者-' + Math.floor(100 + Math.random() * 900),
      roomId: null,
      roomMeta: null,
      squadId: 1,
      team: 'squad_1',
      operatorId: 'phantom',
      walkerId: 'phantom',
      opSkinId: 'op_default',
      weaponId: 'ak47',
      skinId: 'default',
      x: 0, y: 1.7, z: 50,
      yaw: 0, pitch: 0,
      hp: 100, armor: 50, alive: true, slot: 1
    };
    this.clients.set(server, player);
    this.persistPlayer(player);

    safeJsonSend(server, { type: 'welcome', id: player.id, edge: 'cf-apac', rooms: this.getRoomList(), ...this.getOnlineStats() });
    this.broadcastOnlineStats();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    this.ensureHydrated();
    const player = this.clients.get(ws);
    if (!player) return;
    let msg;
    try { msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)); } catch { return; }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;

    switch (msg.type) {
      case 'ping':
        safeJsonSend(ws, { type: 'pong', t: msg.t, edge: 'cf-apac', ...this.getOnlineStats() });
        break;

      case 'list_rooms':
        safeJsonSend(ws, { type: 'room_list', rooms: this.getRoomList() });
        break;

      case 'queue_match': {
        this.leaveCurrentRoom(player);
        this.removeFromQueue(player);
        const qName = safeNickname(msg.name, '');
        if (qName) player.name = qName;
        player.weaponId = safeText(msg.weaponId, 32, 'ak47');
        player.skinId = safeText(msg.skinId, 32, 'default');
        player.operatorId = safeText(msg.operatorId, 32, 'phantom');
        player.queueMode = (msg.mode === 'arena' || msg.mode === 'duel' || msg.mode === 'bomb' || msg.mode === 'br') ? msg.mode : 'extraction';
        const allowMap = MAP_SQUAD_COUNTS[msg.mapId] || ((player.queueMode === 'br' || player.queueMode === 'arena' || player.queueMode === 'bomb') && typeof msg.mapId === 'string' && msg.mapId.length <= 32);
        player.queueMap = allowMap ? safeText(msg.mapId, 32, 'cargo_bay') : 'cargo_bay';
        player.queueSquadSize = player.queueMode === 'duel' ? 1 : (player.queueMode === 'bomb' ? 5 : (player.queueMode === 'br' ? Math.max(1, Math.min(4, Number(msg.squadSize) || 1)) : Math.max(1, Math.min(4, Number(msg.squadSize) || 4))));
        player.queueRank = Math.max(0, Number(msg.rankPoints) || 100);
        player.queueNoAi = !!msg.noAiBackfill;
        player.queueDiff = player.queueMode === 'extraction' ? normExtractDiff(msg.difficulty) : '';
        player.queueJoinedAt = Date.now();
        this.matchQueue.push(player);
        this.persistPlayer(player);
        await this.tryMatchQueue();
        this.broadcastOnlineStats();
        break;
      }

      case 'cancel_queue':
        this.removeFromQueue(player);
        this.persistPlayer(player);
        safeJsonSend(ws, { type: 'queue_cancelled' });
        await this.tryMatchQueue();
        this.broadcastOnlineStats();
        break;

      case 'create_room': {
        this.leaveCurrentRoom(player);
        this.removeFromQueue(player);
        const cName = safeNickname(msg.name, '');
        if (cName) player.name = cName;
        player.weaponId = safeText(msg.weaponId, 32, 'ak47');
        player.skinId = safeText(msg.skinId, 32, 'default');
        player.operatorId = safeText(msg.operatorId, 32, 'phantom');
        const code = this.makeRoomCode();
        const mode = ['extraction', 'arena', 'bomb', 'duel', 'hall', 'br'].includes(msg.mode) ? msg.mode : 'extraction';
        const isHallMode = mode === 'hall';
        const mapId = isHallMode ? 'collection_hall' : (MAP_SQUAD_COUNTS[msg.mapId] ? msg.mapId : 'cargo_bay');
        const squadSize = isHallMode ? 8 : ((mode === 'duel' || mode === 'br') ? 1 : (mode === 'arena' ? 4 : (mode === 'bomb' ? 5 : Math.max(1, Math.min(4, Number(msg.squadSize) || 4)))));
        const squadCount = isHallMode ? 1 : (mode === 'br' ? 16 : ((mode === 'duel' || mode === 'arena' || mode === 'bomb') ? 2 : (MAP_SQUAD_COUNTS[mapId] || 3)));
        const defaultRoomName = isHallMode ? `${player.name}的收藏展示室` : (mode === 'br' ? `${player.name}的猎场房` : (player.name + (mode === 'duel' ? '的单挑房' : '的小队')));
        const room = {
          id: code,
          name: censorWorkerText(safeText(msg.roomName, 24, defaultRoomName.slice(0, 24))),
          mode,
          mapId,
          squadSize,
          squadCount,
          maxPlayers: squadSize * squadCount,
          hallData: isHallMode ? sanitizeWorkerHallData(msg.hallData, player) : null,
          players: new Map()
        };
        this.rooms.set(code, room);
        this.joinRoom(player, room, true);
        if (!isHallMode) {
          const rMsg = JSON.stringify({ type: 'room_list', rooms: this.getRoomList() });
          for (const cws of this.clients.keys()) { if (cws.readyState === 1) try { cws.send(rMsg); } catch {} }
        }
        break;
      }
      case 'join_room': {
        this.leaveCurrentRoom(player);
        this.removeFromQueue(player);
        const jName = safeNickname(msg.name, '');
        if (jName) player.name = jName;
        player.weaponId = safeText(msg.weaponId, 32, 'ak47');
        player.skinId = safeText(msg.skinId, 32, 'default');
        player.operatorId = safeText(msg.operatorId, 32, 'phantom');
        const reqMode = ['extraction', 'arena', 'bomb', 'duel', 'hall', 'br'].includes(msg.mode) ? msg.mode : 'extraction';
        const reqMap = MAP_SQUAD_COUNTS[msg.mapId] ? msg.mapId : 'cargo_bay';
        const reqSquadSize = (reqMode === 'duel' || reqMode === 'br') ? 1 : (reqMode === 'arena' ? 4 : (reqMode === 'bomb' ? 5 : Math.max(1, Math.min(4, Number(msg.squadSize) || 4))));
        let room = null;
        let isByCode = false;
        const reqRoomId = safeText(msg.roomId, 16).toUpperCase();
        if (reqRoomId) {
          room = this.rooms.get(reqRoomId);
          isByCode = true;
        } else {
          for (const r of this.rooms.values()) {
            if (r.mode === 'hall') continue;
            if (r.mode === reqMode && (reqMode !== 'extraction' || (r.mapId === reqMap && r.squadSize === reqSquadSize)) && r.players.size < r.maxPlayers) {
              room = r;
              break;
            }
          }
          if (!room && reqMode !== 'hall') {
            const code = this.makeRoomCode();
            const squadCount = reqMode === 'br' ? 16 : ((reqMode === 'duel' || reqMode === 'arena' || reqMode === 'bomb') ? 2 : (MAP_SQUAD_COUNTS[reqMap] || 3));
            room = {
              id: code,
              name: (reqMode === 'duel' ? '1v1 单挑房 #' : (reqMode === 'br' ? '星蚀吃鸡 #' : '战区匹配 #')) + code,
              mode: reqMode,
              mapId: reqMap,
              squadSize: reqSquadSize,
              squadCount,
              maxPlayers: reqSquadSize * squadCount,
              hallData: null,
              players: new Map()
            };
            this.rooms.set(code, room);
          }
        }
        if (!room) {
          safeJsonSend(ws, { type: 'error', message: '找不到该房间号，请检查后重试。' });
          return;
        }
        if (room.players.size >= room.maxPlayers) {
          safeJsonSend(ws, { type: 'error', message: '房间已满员。' });
          return;
        }
        this.joinRoom(player, room, isByCode && (room.mode === 'extraction' || room.mode === 'hall'));
        if (room.mode !== 'hall') {
          const rMsg = JSON.stringify({ type: 'room_list', rooms: this.getRoomList() });
          for (const cws of this.clients.keys()) { if (cws.readyState === 1) try { cws.send(rMsg); } catch {} }
        }
        break;
      }

      case 'leave_room':
        this.leaveCurrentRoom(player);
        safeJsonSend(ws, { type: 'room_list', rooms: this.getRoomList() });
        break;

      case 'state': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        player.x = msg.x; player.y = msg.y; player.z = msg.z;
        player.yaw = msg.yaw; player.pitch = msg.pitch;
        player.hp = msg.hp; player.armor = msg.armor;
        player.alive = msg.alive !== false;
        player.slot = msg.slot || 1;
        player.spd = Number(msg.spd) || 0;
        player.crouching = !!msg.crouching;
        player.ads = !!msg.ads;
        player.sliding = !!msg.sliding;
        player.inspecting = !!msg.inspecting;
        player.reloading = !!msg.reloading;
        player.airborne = !!msg.airborne;
        player.slash = Number(msg.slash) || 0;
        player.velY = Number(msg.velY) || 0;
        if (msg.weaponId) player.weaponId = msg.weaponId;
        if (msg.skinId) player.skinId = msg.skinId;
        if (msg.knifeId) player.knifeId = msg.knifeId;
        if (msg.helmetId !== undefined) player.helmetId = String(msg.helmetId || '').slice(0, 32);
        if (msg.armorId !== undefined) player.armorId = String(msg.armorId || '').slice(0, 32);
        if (msg.backpackId !== undefined) player.backpackId = String(msg.backpackId || '').slice(0, 32);
        if (msg.walkerId) { player.walkerId = msg.walkerId; player.operatorId = msg.walkerId; }
        if (msg.opSkinId) player.opSkinId = msg.opSkinId;

        this.broadcastRoom(room, {
          type: 'player_state',
          id: player.id,
          name: player.name,
          squadId: player.squadId,
          team: player.team,
          operatorId: player.operatorId,
          walkerId: player.walkerId || player.operatorId,
          opSkinId: player.opSkinId || 'op_default',
          weaponId: player.weaponId,
          skinId: player.skinId,
          knifeId: player.knifeId || 'knife_default',
          helmetId: player.helmetId || '',
          armorId: player.armorId || '',
          backpackId: player.backpackId || '',
          slot: player.slot,
          x: player.x, y: player.y, z: player.z,
          yaw: player.yaw, pitch: player.pitch,
          hp: player.hp, armor: player.armor,
          alive: player.alive,
          spd: player.spd,
          crouching: player.crouching,
          ads: player.ads,
          sliding: player.sliding,
          inspecting: player.inspecting,
          reloading: player.reloading,
          airborne: player.airborne,
          slash: player.slash,
          velY: player.velY
        }, ws);
        break;
      }

      case 'squad_heal': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        for (const p of room.players.values()) {
          if (p.id !== player.id && p.squadId === player.squadId && p.alive) {
            safeJsonSend(p.ws, { type: 'receive_heal', fromName: player.name, hp: 45, armor: 30 });
          }
        }
        break;
      }

      case 'shoot': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        this.broadcastRoom(room, {
          type: 'remote_shoot',
          id: player.id,
          from: msg.from,
          to: msg.to,
          color: msg.color || 0x00f0ff
        }, ws);
        break;
      }

      case 'hit_player': {
        const room = this.rooms.get(player.roomId);
        if (!room || room.mode === 'hall') return;
        const target = room.players.get(msg.targetId);
        if (!target || !target.alive || target.squadId === player.squadId) return;
        const dmg = Math.min(250, Math.max(1, Number(msg.dmg) || 10));
        safeJsonSend(target.ws, {
          type: 'take_damage',
          fromId: player.id,
          fromName: player.name,
          dmg,
          headshot: !!msg.headshot
        });
        break;
      }

      case 'player_killed': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        this.broadcastRoom(room, {
          type: 'kill_event',
          killerId: msg.killerId,
          killerName: msg.killerName,
          victimId: player.id,
          victimName: player.name,
          headshot: !!msg.headshot,
          x: player.x, z: player.z
        });
        break;
      }

      case 'chat': {
        const room = this.rooms.get(player.roomId);
        const rawChatText = safeText(msg.text, 80);
        const chatText = censorWorkerText(rawChatText);
        if (!room || !chatText) return;
        const ch = msg.channel === 'team' ? 'team' : 'all';
        const payload = {
          type: 'chat',
          fromId: player.id,
          from: player.name,
          channel: ch,
          text: chatText
        };
        if (ch === 'team') {
          for (const p of room.players.values()) {
            const sameSide = (player.squadId && p.squadId && p.squadId === player.squadId)
              || (player.team && p.team && p.team === player.team)
              || p.id === player.id;
            if (sameSide) safeJsonSend(p.ws, payload);
          }
        } else {
          this.broadcastRoom(room, payload);
        }
        break;
      }

      case 'voice_chunk': {
        const room = this.rooms.get(player.roomId);
        if (!room || typeof msg.pcm !== 'string' || !msg.pcm.length || msg.pcm.length > 24000) return;
        const ch = msg.channel === 'all' ? 'all' : 'team';
        const sr = Math.max(8000, Math.min(24000, Number(msg.sr) || 16000));
        const payload = {
          type: 'voice_chunk',
          fromId: player.id,
          from: player.name,
          channel: ch,
          sr,
          pcm: msg.pcm
        };
        for (const p of room.players.values()) {
          if (p.id === player.id) continue;
          if (ch === 'team') {
            const sameSide = (player.squadId && p.squadId && p.squadId === player.squadId)
              || (player.team && p.team && p.team === player.team);
            if (!sameSide) continue;
          }
          safeJsonSend(p.ws, payload);
        }
        break;
      }

      case 'voice_state': {
        const room = this.rooms.get(player.roomId);
        if (!room) return;
        const ch = msg.channel === 'all' ? 'all' : 'team';
        const payload = {
          type: 'voice_state',
          fromId: player.id,
          from: player.name,
          channel: ch,
          talking: !!msg.talking
        };
        for (const p of room.players.values()) {
          if (p.id === player.id) continue;
          if (ch === 'team') {
            const sameSide = (player.squadId && p.squadId && p.squadId === player.squadId)
              || (player.team && p.team && p.team === player.team);
            if (!sameSide) continue;
          }
          safeJsonSend(p.ws, payload);
        }
        break;
      }

      case 'megaphone': {
        const rawMegaText = safeText(msg.text, 64);
        const text = censorWorkerText(rawMegaText);
        if (!text) return;
        const rawMegaSender = safeText(msg.from, 14, safeText(player.name, 14, '行者'));
        const sender = censorWorkerText(rawMegaSender);
        const payload = JSON.stringify({ type: 'megaphone', from: sender, text, ts: Date.now() });
        for (const wsClient of this.clients.keys()) {
          if (wsClient.readyState === 1) {
            try { wsClient.send(payload); } catch { }
          }
        }
        break;
      }
    }
  }

  async handleDisconnect(ws) {
    this.ensureHydrated();
    const player = this.clients.get(ws);
    if (!player) return;
    this.removeFromQueue(player);
    this.leaveCurrentRoom(player);
    this.clients.delete(ws);
    await this.tryMatchQueue();
    this.broadcastOnlineStats();
  }

  async webSocketClose(ws) {
    await this.handleDisconnect(ws);
  }

  async webSocketError(ws) {
    await this.handleDisconnect(ws);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cf = request.cf || {};

    // Instant edge RTT probe (zero upstream Render hop!)
    if (url.pathname === '/edge-ping') {
      return new Response(JSON.stringify({
        ok: true,
        node: 'cf-apac-edge',
        colo: cf.colo || 'EDGE',
        country: cf.country || 'UNKNOWN',
        ts: Date.now()
      }), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'access-control-allow-origin': '*',
          'cache-control': 'no-store'
        }
      });
    }

    // Edge diagnostics endpoint
    if (url.pathname === '/cf-health') {
      return new Response(JSON.stringify({
        ok: true,
        node: 'cloudflare-ap-edge',
        edgeWs: true,
        colo: cf.colo || 'EDGE',
        country: cf.country || 'UNKNOWN',
        origin: ORIGIN,
        ts: Date.now()
      }), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'access-control-allow-origin': '*',
          'cache-control': 'no-store'
        }
      });
    }

    // Handle CORS preflight cleanly
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'access-control-allow-headers': 'Content-Type, Authorization, x-admin-key',
          'access-control-max-age': '86400'
        }
      });
    }

    // Route WebSocket traffic directly to APAC Edge Durable Object (zero trans-Pacific hop!)
    const upgradeHeader = request.headers.get('Upgrade');
    if (upgradeHeader && upgradeHeader.toLowerCase() === 'websocket' && env.GAME_HUB) {
      const id = env.GAME_HUB.idFromName('apac-hub-v1');
      const stub = env.GAME_HUB.get(id, { locationHint: 'apac' });
      return stub.fetch(request);
    }

    const upstreamUrl = new URL(url.pathname + url.search, ORIGIN);

    // Only cache versioned JS/CSS (?v=...) and static media assets; NEVER cache HTML, SW, version.json, or APK/ZIP installers!
    const isMediaOrBin = /\.(png|jpg|jpeg|webp|ico|glb)$/i.test(url.pathname);
    const isVersionedCode = /\.(js|css)$/i.test(url.pathname) && url.searchParams.has('v') && !url.pathname.endsWith('sw.js');
    const isStaticAsset = request.method === 'GET' && !url.pathname.startsWith('/api/') && (isMediaOrBin || isVersionedCode);
    const ttl = url.searchParams.has('v') ? 86400 : 1800;

    const reqHeaders = new Headers(request.headers);
    reqHeaders.set('Host', new URL(ORIGIN).host);
    const visitorIp = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    if (visitorIp) reqHeaders.set('x-eclipse-client-ip', visitorIp);

    const init = {
      method: request.method,
      headers: reqHeaders,
      redirect: 'follow',
      cf: isStaticAsset
        ? { cacheEverything: true, cacheTtl: ttl }
        : { cacheEverything: false, cacheTtl: 0 }
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }

    const upstreamResp = await fetch(upstreamUrl.toString(), init);
    const respHeaders = new Headers(upstreamResp.headers);
    respHeaders.set('access-control-allow-origin', '*');
    respHeaders.set('x-eclipse-edge', cf.colo || 'CF');
    if (isStaticAsset && upstreamResp.ok) {
      respHeaders.set('cache-control', 'public, max-age=' + ttl + ', stale-while-revalidate=3600');
    } else if (request.method === 'GET' && !url.pathname.startsWith('/api/')) {
      respHeaders.set('cache-control', 'no-store, no-cache, must-revalidate, max-age=0');
      respHeaders.set('pragma', 'no-cache');
    }

    return new Response(upstreamResp.body, {
      status: upstreamResp.status,
      statusText: upstreamResp.statusText,
      headers: respHeaders
    });
  }
};
