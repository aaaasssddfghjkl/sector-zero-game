// Client WebSocket Multiplayer Networking Module (Cross-Platform PC + Mobile APK + Web)
window.GameNet = (function () {
  let ws = null;
  let connected = false;
  let selfId = null;
  let selfTeam = 'squad_1';
  let selfSquadId = 1;
  let currentRoom = null;
  let pingMs = 0;
  let pingSamples = [];
  let consecutiveSpikes = 0;
  let lastEmittedPing = -1;
  let pingTimer = null;
  let pendingPingPerf = 0;
  let highPingFailCount = 0;
  let lastAutoFailoverAt = 0;
  let lastStateSend = 0;
  let manualDisconnect = false;
  let reconnectTimer = null;
  let reconnectAttempt = 0;
  let lastConnectUrl = '';
  let lastRoomSession = null;
  let rejoiningMatch = false;
  const RECONNECT_DELAYS = [1500, 3000, 5000, 8000, 12000];
  let silentPings = 0;

  function clearReconnectTimer() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  function scheduleReconnect() {
    if (manualDisconnect || !lastConnectUrl || connected || reconnectTimer) return;
    // 对局进行中一直保持三秒内重试，回到大厅才逐渐放慢
    const delay = RECONNECT_DELAYS[Math.min(reconnectAttempt, rejoiningMatch ? 1 : RECONNECT_DELAYS.length - 1)];
    reconnectAttempt++;
    const secLabel = (delay / 1000).toFixed(1).replace(/\.0$/, '');
    emit('status', { state: 'connecting', text: `连接断开，${secLabel}秒后自动重连...` });
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (!manualDisconnect && !connected && lastConnectUrl) {
        connect(lastConnectUrl, true);
      }
    }, delay);
  }

  function resetPingFilter() {
    pingMs = 0;
    pingSamples = [];
    consecutiveSpikes = 0;
    lastEmittedPing = -1;
    pendingPingPerf = 0;
    highPingFailCount = 0;
    silentPings = 0;
  }

  const handlers = {};

  function on(event, fn) {
    handlers[event] = fn;
  }

  function emit(event, data) {
    if (handlers[event]) handlers[event](data);
  }

  const CLOUD_NODES = [
    { id: 'cf_ap',  name: '亚太极速', http: 'https://eclipse-echo-cn.ryanuu46.workers.dev', ws: 'wss://eclipse-echo-cn.ryanuu46.workers.dev', pingPath: '/edge-ping' },
    { id: 'render', name: '国际主站', http: 'https://sector-zero-game.onrender.com',       ws: 'wss://sector-zero-game.onrender.com',       pingPath: '/edge-ping' }
  ];
  let bestNode = (() => {
    try {
      const savedId = localStorage.getItem('eclipse_best_node');
      const found = CLOUD_NODES.find(n => n.id === savedId);
      if (found) return { ...found, rtt: 0 };
    } catch {}
    return { ...CLOUD_NODES[0], rtt: 0 };
  })();
  let probingNodes = false;

  function updateNodeBadge() {
    const el = document.getElementById('ui-node-badge');
    if (!el || !bestNode) return;
    const msTxt = bestNode.rtt > 0 ? ` ${bestNode.rtt}ms` : '';
    el.textContent = `● ${bestNode.name}${msTxt}`;
    el.title = `当前自动优选最快节点：${bestNode.name}（点击重新测速）`;
  }

  async function measureNodeRtt(node) {
    const pingOnce = async (pathStr) => {
      const t0 = performance.now();
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
      try {
        const res = await fetch(`${node.http}${pathStr}?ping=${Date.now()}`, {
          cache: 'no-store',
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) return { ok: false, status: res.status, rtt: 9999 };
        return { ok: true, status: res.status, rtt: Math.max(1, Math.round(performance.now() - t0)) };
      } catch {
        if (timer) clearTimeout(timer);
        return { ok: false, status: 0, rtt: 9999 };
      }
    };

    const primaryPath = node.pingPath || '/edge-ping';
    let first = await pingOnce(primaryPath);
    let activePath = primaryPath;
    if (!first.ok && first.status === 404) {
      activePath = '/version.json';
      first = await pingOnce(activePath);
    }
    if (!first.ok) return { ...node, rtt: 9999, ok: false };
    // Second warm-TLS sample reflects true sustained latency in Mainland/APAC instead of DNS/TLS handshake cost
    const second = await pingOnce(activePath);
    const finalRtt = second.ok ? Math.min(first.rtt, second.rtt) : first.rtt;
    return { ...node, rtt: finalRtt, ok: true };
  }

  async function probeFastestNode(forceReconnect = false) {
    if (probingNodes) return bestNode;
    probingNodes = true;
    const isLocalHost = (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
    const isLan = /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(location.hostname || '');
    if (isLan) { probingNodes = false; return bestNode; }

    const results = await Promise.all(CLOUD_NODES.map(measureNodeRtt));

    probingNodes = false;
    const healthy = results.filter(r => r.ok).sort((a, b) => a.rtt - b.rtt);
    if (healthy.length > 0) {
      const winner = healthy[0];
      const prevWs = ws ? ws.url : (bestNode ? bestNode.ws : '');
      bestNode = winner;
      try { localStorage.setItem('eclipse_best_node', winner.id); } catch {}
      updateNodeBadge();
      emit('node_selected', winner);
      // If connected to a slower cloud node while still in lobby, switch smoothly to the faster one
      if (!isLocalHost && !currentRoom && (forceReconnect || !connected || (prevWs && !prevWs.startsWith(winner.ws) && (pingMs === 0 || pingMs > winner.rtt + 35)))) {
        const saved = (window.GameStorage && GameStorage.get && GameStorage.get().serverUrl) || '';
        const isCloudSaved = !saved || CLOUD_NODES.some(n => saved.startsWith(n.ws));
        if (isCloudSaved) connect(winner.ws);
      }
    } else {
      updateNodeBadge();
    }
    return bestNode;
  }

  // 网络无声中断时浏览器要很久才发现：连续十二秒没有任何回音就当作断线，马上开始重连
  function dropDeadSocket() {
    const dead = ws;
    if (!dead) return;
    const lost = dead.onclose;
    dead.onclose = dead.onmessage = dead.onerror = null;
    try { dead.close(); } catch { }
    lost();
  }

  function sendWsPing() {
    if (!connected || document.hidden) return;
    if (++silentPings > 6) return dropDeadSocket();
    pendingPingPerf = performance.now();
    send({ type: 'ping', t: Date.now() });
  }

  // 电脑版与安卓版客户端也跑在 localhost，不能只看网址；本机真的是游戏服务器（version.json 带专用标头）才改连本机
  let localDevServer = false;
  if (typeof location !== 'undefined' && typeof fetch === 'function' && location.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname || '')) {
    fetch(location.origin + '/version.json', { cache: 'no-store' })
      .then(r => {
        if (r.headers.get('X-Eclipse-Server') !== '1') return;
        localDevServer = true;
        if (connected && ws && ws.url && !ws.url.includes(location.host) && !currentRoom) connect(getFastestWsUrl());
      })
      .catch(() => {});
  }
  const useOwnOrigin = () => localDevServer
    || (location.protocol === 'http:' && /^(192\.168\.|10\.|172\.)/.test(location.hostname || ''));

  function getFastestHttpOrigin() {
    if (useOwnOrigin()) {
      return location.origin;
    }
    return (bestNode && bestNode.http) || CLOUD_NODES[0].http;
  }

  function getFastestWsUrl() {
    if (useOwnOrigin()) {
      return 'ws://' + location.host;
    }
    return (bestNode && bestNode.ws) || CLOUD_NODES[0].ws;
  }

  function defaultServerUrl() {
    const saved = GameStorage.get().serverUrl;
    const isCustomLan = saved && saved.trim() && !CLOUD_NODES.some(n => saved.trim().startsWith(n.ws));
    if (isCustomLan) return saved.trim();
    return getFastestWsUrl();
  }

  // Kick off automatic fastest-node probe immediately on boot!
  if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
      updateNodeBadge();
      const badge = document.getElementById('ui-node-badge');
      if (badge) badge.addEventListener('click', () => { badge.textContent = '● 测速中...'; probeFastestNode(true); });
      probeFastestNode(false);
    });
    window.addEventListener('online', () => {
      if (!connected && !manualDisconnect && lastConnectUrl && (!ws || ws.readyState > 1)) {
        reconnectAttempt = 0;
        clearReconnectTimer();
        connect(lastConnectUrl, true);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !connected && !manualDisconnect && lastConnectUrl && (!ws || ws.readyState > 1)) {
        reconnectAttempt = 0;
        clearReconnectTimer();
        connect(lastConnectUrl, true);
      }
    });
  }

  function normalizeUrl(raw) {
    let u = (raw || '').trim();
    if (!u) return defaultServerUrl();
    if (u.startsWith('http://')) u = 'ws://' + u.slice(7);
    else if (u.startsWith('https://')) u = 'wss://' + u.slice(8);
    else if (!u.startsWith('ws://') && !u.startsWith('wss://')) u = 'ws://' + u;
    return u;
  }

  function teardownSocket() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    resetPingFilter();
    if (ws) {
      try {
        ws.onclose = null;
        ws.onerror = null;
        ws.close();
      } catch { }
      ws = null;
    }
    connected = false;
    currentRoom = null;
  }

  function connect(rawUrl, isAutoRetry = false) {
    const url = normalizeUrl(rawUrl);
    manualDisconnect = false;
    clearReconnectTimer();
    lastConnectUrl = url;
    teardownSocket();
    if (!isAutoRetry) reconnectAttempt = 0;
    GameStorage.get().serverUrl = url;
    GameStorage.save();

    emit('status', { state: 'connecting', text: isAutoRetry ? '正在自动重连联机服务器...' : '正在连接联机服务器...' });

    try {
      ws = new WebSocket(url);
    } catch (e) {
      emit('status', { state: 'error', text: '服务器地址格式无效' });
      return;
    }

    ws.onopen = () => {
      connected = true;
      reconnectAttempt = 0;
      clearReconnectTimer();
      resetPingFilter();
      emit('status', { state: 'connected', text: '已连接服务器' });
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      setTimeout(() => sendWsPing(), 250);
      pingTimer = setInterval(() => sendWsPing(), 2000);
    };

    ws.onmessage = evt => {
      silentPings = 0;
      let msg;
      try { msg = JSON.parse(evt.data); } catch { return; }
      if (window.GameData && GameData.sanitizePayload) GameData.sanitizePayload(msg);

      switch (msg.type) {
        case 'welcome':
          selfId = msg.id;
          identifyAuth();
          emit('rooms', msg.rooms || []);
          if (msg.online != null) emit('online_stats', msg);
          if (rejoiningMatch && lastRoomSession && window.GameEngine && GameEngine.isRunning && GameEngine.isRunning()) {
            const { id, mode, mapId, squadSize, openedAt, ...resume } = lastRoomSession;
            joinRoom(id, mode, mapId, squadSize, { ...resume, squadSize, elapsed: Math.round((performance.now() - openedAt) / 100) / 10 });
          }
          break;
        case 'pong': {
          const perfRtt = pendingPingPerf > 0 ? Math.round(performance.now() - pendingPingPerf) : 0;
          const wallRtt = Math.max(1, Date.now() - (msg.t || Date.now()));
          const rawRtt = Math.max(1, Math.min(999, perfRtt > 0 ? perfRtt : wallRtt));
          pendingPingPerf = 0;
          if (pingSamples.length >= 3) {
            const sorted = pingSamples.slice().sort((a, b) => a - b);
            const med = sorted[Math.floor(sorted.length / 2)];
            if (rawRtt > med * 2.4 + 60) {
              consecutiveSpikes++;
              if (consecutiveSpikes < 2) {
                if (msg.online != null) emit('online_stats', msg);
                break;
              }
            } else {
              consecutiveSpikes = 0;
            }
          }
          pingSamples.push(rawRtt);
          if (pingSamples.length > 5) pingSamples.shift();
          pingMs = pingMs === 0 ? rawRtt : Math.round(pingMs * 0.72 + rawRtt * 0.28);
          if (lastEmittedPing < 0 || Math.abs(pingMs - lastEmittedPing) >= 2) {
            lastEmittedPing = pingMs;
            emit('ping', pingMs);
          }
          if (msg.online != null) emit('online_stats', msg);

          // Automatic high-ping failover in Lobby: migrate off Render US (>250ms twice) to APAC Edge Hub
          if (!currentRoom && pingMs > 250 && ws && ws.url && ws.url.includes('onrender.com')) {
            highPingFailCount++;
            const nowMs = Date.now();
            if (highPingFailCount >= 2 && nowMs - lastAutoFailoverAt > 30000) {
              lastAutoFailoverAt = nowMs;
              highPingFailCount = 0;
              probeFastestNode(true);
            }
          } else {
            highPingFailCount = 0;
          }
          break;
        }
        case 'online_stats':
          emit('online_stats', msg);
          break;
        case 'room_list':
          emit('rooms', msg.rooms || []);
          break;
        case 'joined_room':
          currentRoom = msg.room;
          if (currentRoom) currentRoom.at = performance.now(); // 与 elapsed 搭配，推算这个房间开了多久
          selfId = msg.yourId;
          selfSquadId = msg.yourSquadId || 1;
          selfTeam = msg.yourTeam || ('squad_' + selfSquadId);
          if (msg.room) {
            lastRoomSession = {
              id: msg.room.id,
              mode: msg.room.mode,
              mapId: msg.room.mapId,
              squadSize: msg.room.squadSize,
              // 重连用：座位凭证，以及房间已经不在时原样重开需要的内容
              seat: msg.seat, squadId: selfSquadId, seed: msg.room.seed, difficulty: msg.room.difficulty,
              aiBackfill: msg.room.aiBackfill, matchedHumans: msg.room.matchedHumans,
              openedAt: performance.now() - (Number(msg.room.elapsed) || 0) * 1000
            };
          }
          if (rejoiningMatch && window.GameEngine && GameEngine.isRunning && GameEngine.isRunning()) {
            rejoiningMatch = false;
            emit('in_match_reconnected', msg);
          } else {
            rejoiningMatch = false;
            emit('joined', msg);
          }
          break;
        case 'receive_revive':
          emit('receive_revive', msg);
          break;
        case 'raid_signal':
          emit('raid_signal', msg);
          break;
        case 'receive_heal':
          emit('receive_heal', msg);
          break;
        case 'queue_status':
          emit('queue_status', msg);
          break;
        case 'queue_cancelled':
          emit('queue_cancelled', msg);
          break;
        case 'player_joined':
          emit('player_joined', msg.player);
          break;
        case 'player_left':
          emit('player_left', msg);
          break;
        case 'player_state':
          emit('player_state', msg);
          break;
        case 'remote_shoot':
          emit('remote_shoot', msg);
          break;
        case 'take_damage':
          emit('take_damage', msg);
          break;
        case 'kill_event':
          emit('kill_event', msg);
          break;
        case 'chat':
          emit('chat', msg);
          break;
        case 'voice_chunk':
          emit('voice_chunk', msg);
          break;
        case 'voice_state':
          emit('voice_state', msg);
          break;
        case 'megaphone':
          emit('megaphone', msg);
          break;
        case 'friend_event':
          emit('friend_event', msg);
          break;
        case 'hall_invite':
          emit('hall_invite', msg);
          break;
        case 'error': {
          const lost = rejoiningMatch && window.GameEngine && GameEngine.isRunning && GameEngine.isRunning();
          rejoiningMatch = false;
          if (lost) { lastRoomSession = null; emit('in_match_lost'); } // 对局中不弹窗，交给引擎转单机继续
          else emit('error', msg.message || '联机操作失败');
          break;
        }
      }
    };

    ws.onerror = () => {
      emit('status', { state: 'error', text: '无法连接到服务器（请确认服务器已启动）' });
    };

    ws.onclose = () => {
      const wasInRoom = currentRoom;
      connected = false;
      currentRoom = null;
      ws = null;
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      if (!manualDisconnect && wasInRoom && window.GameEngine && GameEngine.isRunning && GameEngine.isRunning()) {
        rejoiningMatch = true;
        emit('in_match_reconnecting', { roomId: wasInRoom.id });
      }
      if (!manualDisconnect && lastConnectUrl) {
        scheduleReconnect();
      } else {
        emit('status', { state: 'disconnected', text: '已断开联机' });
      }
    };
  }

  function disconnect() {
    manualDisconnect = true;
    lastRoomSession = null;
    rejoiningMatch = false;
    clearReconnectTimer();
    reconnectAttempt = 0;
    teardownSocket();
  }

  function send(obj) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(obj));
    }
  }

  function refreshRooms() {
    send({ type: 'list_rooms' });
  }

  function identifyAuth() {
    if (ws && ws.readyState === 1 && window.GameAuth && GameAuth.getToken) {
      const tok = GameAuth.getToken();
      if (tok) send({ type: 'auth_identity', token: tok });
    }
  }

  function createRoom(mode, roomName, mapId = 'cargo_bay', squadSize = 4, extra = null) {
    const save = GameStorage.get();
    const safeRoomName = (roomName && window.GameData && GameData.filterSensitiveText)
      ? GameData.filterSensitiveText(String(roomName))
      : roomName;
    send({
      type: 'create_room',
      mode,
      mapId,
      squadSize,
      roomName: safeRoomName,
      name: save.nickname,
      operatorId: save.equippedOperator || 'phantom',
      weaponId: save.equippedWeapon,
      skinId: save.weaponSkins[save.equippedWeapon] || 'default',
      hallData: extra && extra.hallData ? extra.hallData : null
    });
  }

  function joinRoom(roomId, mode, mapId = 'cargo_bay', squadSize = 4, resume = undefined) {
    const save = GameStorage.get();
    send({
      type: 'join_room',
      resume,
      roomId: roomId || '',
      mode: mode || 'extraction',
      mapId,
      squadSize,
      name: save.nickname,
      operatorId: save.equippedOperator || 'phantom',
      weaponId: save.equippedWeapon,
      skinId: save.weaponSkins[save.equippedWeapon] || 'default'
    });
  }

  function startQueue(mode, mapId = 'cargo_bay', squadSize = 4, extra = null) {
    const save = GameStorage.get();
    const rkMode = (mode === 'arena' || mode === 'bomb' || mode === 'br') ? mode : 'extraction';
    const rp = (extra && typeof extra.rankPoints === 'number')
      ? extra.rankPoints
      : ((save.stats && save.stats.rankByMode && typeof save.stats.rankByMode[rkMode] === 'number')
        ? save.stats.rankByMode[rkMode]
        : ((save.stats && typeof save.stats.rankPoints === 'number') ? save.stats.rankPoints : 100));
    send({
      type: 'queue_match',
      mode: mode || 'extraction',
      mapId,
      squadSize,
      rankPoints: rp,
      noAiBackfill: !!(extra && extra.noAiBackfill),
      difficulty: (extra && typeof extra.difficulty === 'string') ? extra.difficulty : '',
      name: save.nickname,
      operatorId: save.equippedOperator || 'phantom',
      weaponId: save.equippedWeapon,
      skinId: save.weaponSkins[save.equippedWeapon] || 'default'
    });
  }

  function cancelQueue() {
    send({ type: 'cancel_queue' });
  }

  function sendRevive(targetId) {
    if (!connected || !currentRoom) return;
    send({ type: 'squad_revive', targetId });
  }

  // 突袭里的暴露信号：传送门出口、随身星核的大致位置
  function sendRaidSignal(kind, x, z, name) {
    if (!connected || !currentRoom) return;
    send({ type: 'raid_signal', kind, x: Math.round(x), z: Math.round(z), name });
  }

  function sendSquadHeal() {
    if (!connected || !currentRoom) return;
    send({ type: 'squad_heal' });
  }

  function leaveRoom() {
    lastRoomSession = null;
    rejoiningMatch = false;
    if (currentRoom) {
      send({ type: 'leave_room' });
      currentRoom = null;
    }
  }

  function canSendState(force = false, now = performance.now()) {
    return connected && !!currentRoom && (force || now - lastStateSend >= 50);
  }

  function sendState(state, force = false) {
    const now = performance.now();
    if (!canSendState(force, now)) return;
    lastStateSend = now;
    send({ type: 'state', ...state });
  }

  function sendShoot(from, to, color) {
    if (!connected || !currentRoom) return;
    send({
      type: 'shoot',
      from: [Number(from.x.toFixed(2)), Number(from.y.toFixed(2)), Number(from.z.toFixed(2))],
      to: [Number(to.x.toFixed(2)), Number(to.y.toFixed(2)), Number(to.z.toFixed(2))],
      color
    });
  }

  function sendHitPlayer(targetId, dmg, headshot) {
    if (!connected || !currentRoom) return;
    send({ type: 'hit_player', targetId, dmg, headshot });
  }

  function sendKilled(killerId, killerName, headshot) {
    if (!connected || !currentRoom) return;
    send({ type: 'player_killed', killerId, killerName, headshot });
  }

  function sendChat(text, channel = 'team') {
    if (!text || !text.trim()) return;
    if (!connected || !currentRoom) return;
    const raw = text.trim().slice(0, 80);
    const safe = (window.GameData && GameData.filterSensitiveText) ? GameData.filterSensitiveText(raw) : raw;
    send({ type: 'chat', text: safe, channel: channel === 'all' ? 'all' : 'team' });
  }

  function sendVoiceChunk(pcm, sr = 16000, channel = 'team') {
    if (!connected || !currentRoom || !pcm) return;
    send({ type: 'voice_chunk', pcm, sr, channel: channel === 'all' ? 'all' : 'team' });
  }

  function sendVoiceState(talking, channel = 'team') {
    if (!connected || !currentRoom) return;
    send({ type: 'voice_state', talking: !!talking, channel: channel === 'all' ? 'all' : 'team' });
  }

  function sendMegaphone(text, fromName) {
    if (!connected || !text || !text.trim()) return false;
    const raw = text.trim().slice(0, 64);
    const safe = (window.GameData && GameData.filterSensitiveText) ? GameData.filterSensitiveText(raw) : raw;
    send({ type: 'megaphone', text: safe, from: String(fromName || '').slice(0, 14) });
    return true;
  }

  return {
    on,
    connect,
    disconnect,
    defaultServerUrl,
    refreshRooms,
    createRoom,
    joinRoom,
    leaveRoom,
    startQueue,
    cancelQueue,
    canSendState,
    sendState,
    sendShoot,
    sendHitPlayer,
    sendKilled,
    sendRevive,
    sendSquadHeal,
    sendRaidSignal,
    sendChat,
    sendVoiceChunk,
    sendVoiceState,
    sendMegaphone,
    isConnected: () => connected,
    isInRoom: () => !!currentRoom,
    getRoom: () => currentRoom,
    getSelfId: () => selfId,
    getSelfTeam: () => selfTeam,
    getSelfSquadId: () => selfSquadId,
    getPing: () => pingMs,
    probeFastestNode,
    getFastestNode: () => bestNode,
    getFastestHttpOrigin,
    getFastestWsUrl,
    identifyAuth
  };
})();

// ==================== REAL-TIME VOICE COMMS ENGINE (16kHz PCM over WebSocket, Zero STUN/TURN needed!) ====================
window.GameVoice = (() => {
  let micOn = false;
  let micStartSeq = 0;
  let speakerMuted = false;
  let channel = 'team'; // 'team' | 'all'
  let audioCtx = null;
  let micStream = null;
  let micSource = null;
  let micProc = null;
  let isTalking = false;
  let silentFrames = 0;
  let pcmAccum = [];
  const TARGET_SR = 16000;
  const CHUNK_SAMPLES = 2048; // ~128ms per chunk
  const speakerNextTime = {};
  const activeSpeakers = new Map(); // id -> { name, timer }

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function int16ToBase64(int16Arr) {
    const bytes = new Uint8Array(int16Arr.buffer, int16Arr.byteOffset, int16Arr.byteLength);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToInt16(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Int16Array(bytes.buffer);
  }

  function refreshVoiceUI() {
    const ico = id => `<svg class="ui-ico" aria-hidden="true"><use href="#${id}"/></svg>`;
    const micBtn = document.getElementById('btn-hud-mic');
    const spkBtn = document.getElementById('btn-hud-spk');
    const chBtn = document.getElementById('btn-hud-channel');
    if (micBtn) {
      const isMobVoice = !!(document.body && (document.body.classList.contains('mobile-mode') || document.body.classList.contains('virtual-landscape')));
      micBtn.innerHTML = micOn
        ? (isTalking ? `${ico('ico-mic')} ${isMobVoice ? '说话中' : '说话中 [T]'}` : `${ico('ico-mic')} ${isMobVoice ? '已开麦' : '已开麦 [T]'}`)
        : `${ico('ico-mic-off')} ${isMobVoice ? '闭麦' : '闭麦 [T]'}`;
      micBtn.classList.toggle('mic-live', micOn);
      micBtn.classList.toggle('mic-talking', micOn && isTalking);
    }
    if (spkBtn) {
      spkBtn.innerHTML = speakerMuted ? `${ico('ico-spk-off')} 听筒关` : `${ico('ico-spk')} 听筒开`;
      spkBtn.classList.toggle('spk-muted', speakerMuted);
    }
    if (chBtn) {
      chBtn.innerHTML = channel === 'team' ? `${ico('ico-squad')} 队伍` : `${ico('ico-globe')} 全部`;
    }
    const lbMic = document.getElementById('btn-lobby-mic');
    const lbSpk = document.getElementById('btn-lobby-speaker');
    const lbCh = document.getElementById('btn-lobby-voice-ch');
    if (lbMic) {
      lbMic.innerHTML = micOn ? (isTalking ? `${ico('ico-mic')} 说话中` : `${ico('ico-mic')} 已开麦`) : `${ico('ico-mic-off')} 闭麦`;
      lbMic.classList.toggle('mic-live', micOn);
      lbMic.classList.toggle('mic-talking', micOn && isTalking);
    }
    if (lbSpk) {
      lbSpk.innerHTML = speakerMuted ? `${ico('ico-spk-off')} 听筒关` : `${ico('ico-spk')} 听筒开`;
      lbSpk.classList.toggle('spk-muted', speakerMuted);
    }
    if (lbCh) {
      lbCh.innerHTML = channel === 'team' ? `${ico('ico-squad')} 组队麦` : `${ico('ico-globe')} 全部麦`;
    }
    const spkBar = document.getElementById('hud-voice-speakers');
    if (spkBar) {
      const names = [];
      if (micOn && isTalking) names.push('你');
      activeSpeakers.forEach(v => names.push(v.name));
      if (names.length) {
        spkBar.innerHTML = `${ico('ico-mic')} 正在语音：${names.join('、')}`;
        spkBar.classList.remove('hidden');
      } else {
        spkBar.classList.add('hidden');
      }
    }
  }

  function markSpeaker(id, name) {
    const prev = activeSpeakers.get(id);
    if (prev && prev.timer) clearTimeout(prev.timer);
    const timer = setTimeout(() => {
      activeSpeakers.delete(id);
      refreshVoiceUI();
    }, 650);
    activeSpeakers.set(id, { name: name || '队友', timer });
    refreshVoiceUI();
  }

  async function startMic() {
    if (micOn) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (window.showUiToast) window.showUiToast('⚠️ 当前浏览器或环境不支持麦克风权限（需使用 HTTPS 或本地客户端）。', 'warn');
      return false;
    }
    const seq = ++micStartSeq;
    try {
      const ctx = ensureAudioCtx();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
      });
      if (seq !== micStartSeq) {
        try { stream.getTracks().forEach(t => t.stop()); } catch { }
        return false;
      }
      micStream = stream;
      micSource = ctx.createMediaStreamSource(micStream);
      micProc = ctx.createScriptProcessor(2048, 1, 1);
      const ratio = ctx.sampleRate / TARGET_SR;
      pcmAccum = [];
      micProc.onaudioprocess = ev => {
        if (!micOn) return;
        const inp = ev.inputBuffer.getChannelData(0);
        // Compute RMS for noise-gate VAD (only sends when actually speaking!)
        let sumSq = 0;
        for (let i = 0; i < inp.length; i++) sumSq += inp[i] * inp[i];
        const rms = Math.sqrt(sumSq / inp.length);
        const speakingNow = rms > 0.012;
        if (speakingNow) {
          silentFrames = 0;
          if (!isTalking) {
            isTalking = true;
            if (window.GameNet) GameNet.sendVoiceState(true, channel);
            refreshVoiceUI();
          }
        } else {
          silentFrames++;
          if (isTalking && silentFrames > 6) {
            isTalking = false;
            if (window.GameNet) GameNet.sendVoiceState(false, channel);
            refreshVoiceUI();
          }
        }
        if (!isTalking) return;

        // Downsample to 16kHz Int16 PCM
        const outLen = Math.floor(inp.length / ratio);
        for (let i = 0; i < outLen; i++) {
          const s = Math.max(-1, Math.min(1, inp[Math.floor(i * ratio)]));
          pcmAccum.push(s < 0 ? s * 0x8000 : s * 0x7fff);
        }
        while (pcmAccum.length >= CHUNK_SAMPLES) {
          const chunk = new Int16Array(pcmAccum.splice(0, CHUNK_SAMPLES));
          if (window.GameNet && GameNet.isInRoom()) {
            GameNet.sendVoiceChunk(int16ToBase64(chunk), TARGET_SR, channel);
          }
        }
      };
      // Connect through muted gain node so local user doesn't hear own echo
      const zeroGain = ctx.createGain();
      zeroGain.gain.value = 0;
      micSource.connect(micProc);
      micProc.connect(zeroGain);
      zeroGain.connect(ctx.destination);
      micOn = true;
      refreshVoiceUI();
      return true;
    } catch (err) {
      console.warn('[GameVoice] Mic permission denied or unavailable:', err);
      micOn = false;
      refreshVoiceUI();
      return false;
    }
  }

  function stopMic() {
    micStartSeq++;
    micOn = false;
    if (isTalking) {
      isTalking = false;
      if (window.GameNet) GameNet.sendVoiceState(false, channel);
    }
    try { if (micProc) micProc.disconnect(); } catch { }
    try { if (micSource) micSource.disconnect(); } catch { }
    try { if (micStream) micStream.getTracks().forEach(t => t.stop()); } catch { }
    micProc = null;
    micSource = null;
    micStream = null;
    pcmAccum = [];
    refreshVoiceUI();
  }

  function playIncomingChunk(msg) {
    if (speakerMuted || !msg || !msg.pcm) return;
    markSpeaker(msg.fromId, msg.from);
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      const int16 = base64ToInt16(msg.pcm);
      const sr = msg.sr || TARGET_SR;
      const buf = ctx.createBuffer(1, int16.length, sr);
      const chData = buf.getChannelData(0);
      for (let i = 0; i < int16.length; i++) chData[i] = int16[i] / 32768;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.02, speakerNextTime[msg.fromId] || now + 0.02);
      src.start(startAt);
      speakerNextTime[msg.fromId] = startAt + buf.duration;
    } catch { }
  }

  // Hook into GameNet events automatically
  if (window.GameNet && GameNet.on) {
    GameNet.on('voice_chunk', playIncomingChunk);
    GameNet.on('voice_state', msg => {
      if (msg && msg.talking) markSpeaker(msg.fromId, msg.from);
    });
  }

  return {
    toggleMic: () => (micOn ? (stopMic(), Promise.resolve(false)) : startMic()),
    stopMic,
    toggleSpeaker: () => { speakerMuted = !speakerMuted; refreshVoiceUI(); return !speakerMuted; },
    toggleChannel: () => { channel = channel === 'team' ? 'all' : 'team'; refreshVoiceUI(); return channel; },
    getChannel: () => channel,
    isMicOn: () => micOn,
    refreshVoiceUI
  };
})();
