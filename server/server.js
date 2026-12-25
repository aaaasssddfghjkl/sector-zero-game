// Sector Zero - Cross-Platform WebSocket Multiplayer + Account & Cloud Save Server
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { isDeepStrictEqual } = require('node:util');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const GAME_ROOT = path.resolve(__dirname, '..');
const GameSensitiveWord = require(path.join(GAME_ROOT, 'js', 'sensitive_word.js'));
const ledger = require('./ledger.js');

// 兑换码只存指纹，原文不进网页也不进仓库。
// 新增：node -e "console.log(require('crypto').createHash('sha256').update('eclipse-echo:' + process.argv[1]).digest('hex'))" 新码
const REDEEM_REWARDS = {
  '010a3a12b85f0374083bfa641841189084ff1899a1a6fe3ca206d6dc204e343c': {"type":"gift","credits":15000,"diamonds":200},
  '5431e2aa54314971ac276b92d89554ca5fe1e7b75d42de2c6e2bfa699394f856': {"type":"codm_pro"},
  '633ae0c2148cf8e030f53dc560f486b956193a29cb6c00b7d29722bef7ea0248': {"type":"zero_track"},
  'dbde8309fbf9449f34e241f181842a75647ae2c13ca3bd4dd377d108bcd0a1bf': {"type":"dev_unlock_all"},
  '5fc125b94fba72d8f2cf96db75b6cd7d38fc3e79affe7c9cb0841865724e7a0c': {"type":"gm_backend"}
};
// 主机的环境变量 REDEEM_EXTRA 可以加新码或停用旧码，不用改代码：{"新码指纹":{"type":"gift","credits":1000},"旧码指纹":null}
try {
  Object.assign(REDEEM_REWARDS, JSON.parse(process.env.REDEEM_EXTRA || '{}'));
} catch {
  console.error('REDEEM_EXTRA 不是正确的 JSON，已忽略。');
}
const redeemKey = code => crypto.createHash('sha256').update('eclipse-echo:' + code).digest('hex');
const redeemMisses = new Map(); // 谁 → 猜错的时间
function redeemBlocked(who, miss) {
  const now = Date.now(), list = (redeemMisses.get(who) || []).filter(t => now - t < 600000);
  if (miss) list.push(now);
  if (list.length) redeemMisses.set(who, list); else redeemMisses.delete(who);
  return list.length > 12;
}
const relicPrice = id => (exchangeItems[id] && exchangeItems[id].basePrice) || 50000;
const DB_FILE = process.env.SECTOR_DB_FILE || path.join(__dirname, 'users_db.json');

// Lightweight persistent user store (Local JSON + Optional Supabase Cloud PostgreSQL Sync!)
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_KEY || '';
const cloudUsersUrl = SUPABASE_URL && SUPABASE_KEY ? SUPABASE_URL + '/rest/v1/eclipse_users' : '';
// Null-prototype map: usernames like "constructor" / "__proto__" must never hit Object.prototype
let usersDb = Object.create(null);
const userWrites = new Map();
const userMetadata = new Map();
const localCommittedUsers = new Map();
const sessions = new Map(); // token -> username
const kickedTokens = new Map(); // token -> { reason, at } (must outlive a single request)
const RESERVED_USERNAMES = new Set(Object.getOwnPropertyNames(Object.prototype));
const RENAME_CARD_DIAMONDS = 15;
let lastReservedUid = 0;

// Strip markup characters from player-supplied names/text (clients render them with innerHTML)
function cleanText(value) {
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') return '';
  return String(value).replace(/[<>"`]/g, '');
}
let dbPersistTimer = null;
let dbPersistWaiters = [];
let dbPersistChain = Promise.resolve();

function persistLocalUsers() {
  return new Promise(resolve => {
    dbPersistWaiters.push(resolve);
    clearTimeout(dbPersistTimer);
    dbPersistTimer = setTimeout(() => {
      dbPersistTimer = null;
      const waiters = dbPersistWaiters.splice(0);
      const tempFile = `${DB_FILE}.${process.pid}.tmp`;
      const snapshot = JSON.stringify(cloudUsersUrl ? usersDb : Object.fromEntries(localCommittedUsers));
      dbPersistChain = dbPersistChain.then(async () => {
        await fs.promises.writeFile(tempFile, snapshot, 'utf8');
        await fs.promises.rename(tempFile, DB_FILE);
        waiters.forEach(done => done(true));
      }).catch(async error => {
        console.error('[Local DB] Save failed:', error.message);
        try { await fs.promises.unlink(tempFile); } catch { }
        waiters.forEach(done => done(false));
      });
    }, 100);
  });
}

// Tokens without this prefix were issued while users_db.json was downloadable, so they are rejected.
const TOKEN_PREFIX = 'v2.';
const newSessionToken = () => TOKEN_PREFIX + crypto.randomBytes(24).toString('hex');
const isCurrentToken = token => typeof token === 'string' && token.startsWith(TOKEN_PREFIX);

function resolveSession(token) {
  if (!isCurrentToken(token)) return null;
  if (sessions.has(token)) return sessions.get(token);
  for (const [uname, rec] of Object.entries(usersDb)) {
    if (rec && rec.authToken && rec.authToken === token) {
      sessions.set(token, uname);
      return uname;
    }
  }
  return null;
}

async function resolveCloudSession(token) {
  const username = resolveSession(token);
  if (username || !cloudUsersUrl || typeof token !== 'string' || !/^v2\.[0-9a-f]{48}$/.test(token)) return username;
  const url = new URL(cloudUsersUrl);
  url.searchParams.set('select', 'username,payload');
  url.searchParams.set('payload->>authToken', 'eq.' + token);
  const rows = await cloudUserRequest(url);
  const row = rows?.[0];
  if (!row?.username) return null;
  sessions.set(token, row.username);
  return row.username;
}

try {
  if (fs.existsSync(DB_FILE)) {
    Object.assign(usersDb, JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) || {});
  }
} catch (e) {
  console.error('[Local DB] Load failed:', e.message);
  // Keep the unreadable file for recovery instead of overwriting it on the next save
  try { fs.copyFileSync(DB_FILE, `${DB_FILE}.corrupt-${Date.now()}`); } catch { }
}
for (const [username, rec] of Object.entries(usersDb)) {
  userMetadata.set(username, metadataOf(rec));
  localCommittedUsers.set(username, structuredClone(rec));
}

let lastSupabaseError = '';

function stripEmoji(value) {
  return String(value == null ? '' : value).replace(
    /[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3\u{1F000}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u3297\u3299]/gu,
    ''
  );
}

function getNicknameBlockReason(name) {
  const rawStr = String(name == null ? '' : name);
  if (/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3\u{1F000}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u3297\u3299]/u.test(rawStr)) {
    return '昵称严禁包含任何 Emoji 或表情符号！';
  }
  if (/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202F\u2060-\u206F\uFEFF]/.test(rawStr)) {
    return '昵称包含非法不可见字符，请更换名称。';
  }
  const trimmed = rawStr.trim();
  if (!trimmed) return '';
  if (!/^[\p{Script=Han}A-Za-z0-9_\-· ]+$/u.test(trimmed)) {
    return '昵称仅允许使用中英文、数字及 _ - ·，禁止特殊符号或表情！';
  }
  const norm = trimmed.normalize('NFKC');
  const hanCompact = norm.replace(/[\s0-9`~!@#$%^&*()\-_=+\[\]{}\\|;:'",.<>/?·—…A-Za-z]+/g, '');
  let hanRecomposed = hanCompact;
  const SPLIT_PAIRS = [
    ['月巴', '肥'], ['月半', '胖'], ['米田共', '粪'], ['春虫虫', '蠢'], ['土立土及', '垃圾'],
    ['女表', '婊'], ['女干', '奸'], ['女马', '妈'], ['犭句', '狗'], ['豕者', '猪'],
    ['贝戋', '贱'], ['貝戔', '賤'], ['尸比', '逼'], ['穴比', '逼'], ['口区', '呕'],
    ['歹匕', '死'], ['月卤', '脑'], ['氵衮', '滚'], ['尸匕', '屁'], ['尸尿', '尿']
  ];
  for (let i = 0; i < SPLIT_PAIRS.length; i++) {
    hanRecomposed = hanRecomposed.split(SPLIT_PAIRS[i][0]).join(SPLIT_PAIRS[i][1]);
  }
  const compactNoSep = norm.replace(/[\s`~!@#$%^&*()\-_=+\[\]{}\\|;:'",.<>/?·—…]+/g, '');
  const BAD_HAN_RE = /(?:周.*永.*明|月巴|月半|越巴|粤巴|岳巴|阅巴|月吧|月爸|月霸|越半|粤半|岳半|阅半|月伴|月扮|米田共|春虫虫|土立土及|[肥胖猪豬婊贱賤蠢笨垃圾粪糞妓奸醜丑]|[飞飛费費腓淝][猪豬竹珠株宅]|[庞龐旁螃][子仔猪豬竹逼比]|[傻沙砂纱鲨啥煞厦][逼比笔币哔壁屄批雕屌叼吊鸟Bｂ2]|[脑腦恼惱][残殘蚕蠶惨慘瘫癱痰]|老[残殘瘫癱]|智[障账杖]|治障|滞障|弱[智质制至滞]|若[智质至滞]|白[痴癡吃]|[废廢肺沸][物务雾柴豺伍]|垃[圾级基鸡雞]|拉[圾级基鸡雞]|腊[鸡雞基]|辣[鸡雞基]|[贱賤剑劍建健见見][人货貨逼比婢]|[婊表标標裱][子仔姐]|畜[生牲]|初生|处生|[杂雜砸][种種肿]|[狗苟][屎使死逼比日杂崽腿]|[去趣趋蛆][死四]|死[妈媽全家爹娘鬼狗猪豬胖肥蠢]|[四思私司][妈媽]|全家[死四]|户口本|骨灰盒|[草艹操肏糙曹槽][你尼泥拟][妈媽马馬麻玛瑪]|[尼你泥拟][玛瑪妈媽麻马馬][的逼比哔批死]|操你|干你|日你|[妈媽][的逼比哔批]|[麻马馬]勒[戈个][壁逼比]|麻[痹痺批逼比]|[王忘亡]八|[滚滾棍][蛋淡粗]|娘炮|矮子|瘸子|秃驴|外[挂掛瓜]|歪[挂掛]|作[弊币]|坐弊|开[挂掛])/i;
  if (BAD_HAN_RE.test(hanCompact) || BAD_HAN_RE.test(hanRecomposed) || BAD_HAN_RE.test(compactNoSep)) {
    return '昵称包含系统禁用的负面词汇、拆字或谐音变体，请更换其他名称。';
  }
  const alphaOnly = norm.toLowerCase().replace(/[^a-z]/g, '');
  const leetNorm = norm.toLowerCase().replace(/[^a-z0-9@$]/g, '')
    .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e')
    .replace(/4/g, 'a').replace(/5/g, 's').replace(/@/g, 'a').replace(/\$/g, 's');
  const PINYIN_BAD_RE = /(?:zhou.*yong.*ming|yueba|yueban|feizhu|feizhai|feipo|feilao|feizai|feigou|feibi|pangzi|pangzhu|pangbi|sifei|sipang|chunzhu|benzhu|zhutou|zhunao|choubi|choubaguai|shabi|sabi|dasabi|dashabi|shadiao|sadiao|shadia|shaluan|caonima|chaonima|nimabi|limabi|nimasile|limasi|siquanjia|quanjiasi|simama|naocan|laocan|naozang|naotan|ruozhi|ruozi|zhizhang|zizang|zizhang|feiwu|laji|naji|goushi|gousi|goubi|gouzazhong|zazhong|zaizong|zazong|chusheng|cuseng|chusen|biaozi|jianren|jianreng|jianhuo|jianbi|chunhuo|baichi|biantai|wangbadan|wangbadang|gunnima|gundan|gundang|waigua|zuobi|zhuobi|kaigua|malegobi|malegebi|tulu|nubiao|nmsl|wdnmd|mlgb|cnmd|qnmd|rnmb|fuck|fck|shit|bitch|asshole|bastard|dickhead|pussy|cunt|whore|slut|nigger|faggot|retard|fatso|fatty)/;
  if (PINYIN_BAD_RE.test(alphaOnly) || PINYIN_BAD_RE.test(leetNorm)) {
    return '昵称包含系统禁用的拼音或负面谐音词汇，请更换其他名称。';
  }
  const SHORT_BAD = new Set(['sb', '2b', 'jb', 'cnm', 'nmb', 'tmd', 'nmd', 'mmp', 'fk', 'fuq', 'pig', 'ugly', 'fat', 'scum', 'idiot', 'moron', 'loser', 'nima', 'mabi', 'qusi', 'nmsl', 'mlgb', 'wdnmd', 'fw', 'nc']);
  const tokens = norm.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const alphaTokens = norm.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const alnumWhole = norm.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (SHORT_BAD.has(alnumWhole) || tokens.some(t => SHORT_BAD.has(t)) || alphaTokens.some(t => SHORT_BAD.has(t))) {
    return '昵称包含系统禁用的负面缩写词汇，请更换其他名称。';
  }
  const swRes = GameSensitiveWord.validateNickname(trimmed);
  if (swRes && swRes.blocked) {
    return swRes.reason || '昵称包含系统禁用的敏感词，请更换其他名称。';
  }
  return '';
}

function isBlockedNickname(name) {
  return !!getNicknameBlockReason(name);
}

function makeViolationNickname(excludeUsername = '') {
  for (let i = 0; i < 20; i++) {
    const cand = '违规昵称' + Math.floor(10000 + Math.random() * 90000);
    if (typeof isNicknameTaken !== 'function' || !isNicknameTaken(cand, excludeUsername)) return cand;
  }
  return '违规昵称' + (10000 + (Date.now() % 90000));
}

function ensureSafeUserNickname(uname, rec, shouldPersist = true) {
  if (!rec || typeof rec !== 'object') return false;
  let changed = false;
  if (typeof rec.nickname === 'string' && rec.nickname) {
    const cleaned = cleanText(rec.nickname).trim().slice(0, 14);
    if (!cleaned || isBlockedNickname(cleaned) || cleaned !== rec.nickname) {
      rec.nickname = (!cleaned || isBlockedNickname(cleaned)) ? makeViolationNickname(uname) : cleaned;
      changed = true;
    }
  } else if (isBlockedNickname(uname)) {
    rec.nickname = makeViolationNickname(uname);
    changed = true;
  }
  if (rec.saveData && typeof rec.saveData === 'object') {
    const sn = rec.saveData.nickname;
    if (changed && rec.nickname) {
      rec.saveData.nickname = rec.nickname;
    } else if (typeof sn === 'string' && sn && isBlockedNickname(sn)) {
      const safe = (rec.nickname && !isBlockedNickname(rec.nickname)) ? rec.nickname : makeViolationNickname(uname);
      rec.nickname = safe;
      rec.saveData.nickname = safe;
      changed = true;
    }
  }
  if (changed && shouldPersist) {
    mutateUser(uname, current => ensureSafeUserNickname(uname, current, false))
      .catch(error => console.error('[Nickname cleanup]', error.message));
  }
  return changed;
}

function sanitizeBlockedNicknames() {
  for (const [uname, rec] of Object.entries(usersDb)) {
    ensureSafeUserNickname(uname, rec, true);
  }
}

// 清理 Lv.5 枪械自定义冠名：旧存档或恶意客户端 bypass 前端校验时，后端兜底拦截
function sanitizeWeaponCustomNames(names) {
  if (!names || typeof names !== 'object') return {};
  const out = {};
  for (const [wid, val] of Object.entries(names)) {
    if (!val) continue;
    const s = String(val).trim();
    if (!s) continue;
    if (isBlockedNickname(s)) continue; // 违规冠名直接丢弃，回退默认枪名
    out[wid] = s.slice(0, 18);
  }
  return out;
}

// Auto-hydrate from Supabase if env vars are configured on Render
async function loadFromSupabase() {
  if (!SUPABASE_URL || !SUPABASE_KEY || typeof fetch === 'undefined') {
    sanitizeBlockedNicknames();
    return;
  }
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/eclipse_users?select=username,payload`, {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
    });
    if (!r.ok) {
      lastSupabaseError = `Load HTTP ${r.status}: ${await r.text().catch(() => '')}`;
      console.warn('[Supabase]', lastSupabaseError);
      sanitizeBlockedNicknames();
      return;
    }
    const rows = await r.json();
    if (Array.isArray(rows)) {
      rows.forEach(row => {
        if (row.username && row.payload) cacheUser(row.username, row.payload);
      });
      lastSupabaseError = '';
      console.log(`[Supabase] Hydrated ${rows.length} accounts from cloud DB.`);
    }
  } catch (e) {
    lastSupabaseError = e.message;
    console.warn('[Supabase] Load failed:', e.message);
  }
  sanitizeBlockedNicknames();
}
const supabaseReadyPromise = loadFromSupabase();

async function fetchUserFromSupabase(username) {
  return withUserWrite(username, async () => cacheUser(username, await readUser(username)));
}

// ==================== REAL-TIME GLOBAL EXCHANGE MARKET ENGINE ====================
const EXCHANGE_COMMISSION = 0.08; // 8% 交易行佣金
const exchangeItems = {
  // 🔫 武器枪械与典藏星刃 (10 枪 + 7 星刃 = 17)
  ak47: {"id":"ak47","category":"weapon","name":"碎星-07 脉冲步枪","icon":"🔫","rarity":"rare","gearType":"weapon","gearId":"ak47","w":4,"h":2,"basePrice":4500,"currentPrice":4500},
  m4a1: {"id":"m4a1","category":"weapon","name":"流光-19 磁轨卡宾","icon":"🔫","rarity":"epic","gearType":"weapon","gearId":"m4a1","w":4,"h":2,"basePrice":9500,"currentPrice":9500},
  mp5: {"id":"mp5","category":"weapon","name":"蛰影-X7 粒子冲锋","icon":"🔫","rarity":"rare","gearType":"weapon","gearId":"mp5","w":3,"h":1,"basePrice":8000,"currentPrice":8000},
  revolver357: {"id":"revolver357","category":"weapon","name":"断罪-VI 磁爆左轮","icon":"🔫","rarity":"epic","gearType":"weapon","gearId":"revolver357","w":2,"h":1,"basePrice":11500,"currentPrice":11500},
  m870: {"id":"m870","category":"weapon","name":"裂空-12 霰弹炮","icon":"🔫","rarity":"epic","gearType":"weapon","gearId":"m870","w":4,"h":2,"basePrice":15000,"currentPrice":15000},
  m24: {"id":"m24","category":"weapon","name":"天璇-99 光束狙击","icon":"🎯","rarity":"gold","gearType":"weapon","gearId":"m24","w":5,"h":2,"basePrice":25000,"currentPrice":25000},
  vector: {"id":"vector","category":"weapon","name":"疾电-V8 矢量冲锋","icon":"🔫","rarity":"rare","gearType":"weapon","gearId":"vector","w":3,"h":2,"basePrice":11500,"currentPrice":11500},
  p90: {"id":"p90","category":"weapon","name":"旋穹-50 顶置冲锋","icon":"🔫","rarity":"epic","gearType":"weapon","gearId":"p90","w":3,"h":2,"basePrice":15800,"currentPrice":15800},
  scar: {"id":"scar","category":"weapon","name":"焚城-H2 重型战步","icon":"🔫","rarity":"gold","gearType":"weapon","gearId":"scar","w":4,"h":2,"basePrice":21500,"currentPrice":21500},
  m249: {"id":"m249","category":"weapon","name":"巨阙-L6 聚变机枪","icon":"🔫","rarity":"gold","gearType":"weapon","gearId":"m249","w":5,"h":2,"basePrice":32000,"currentPrice":32000},
  frostlance: {"id":"frostlance","category":"weapon","name":"霜棱-S5 精确步枪","icon":"🎯","rarity":"epic","gearType":"weapon","gearId":"frostlance","w":4,"h":2,"basePrice":18500,"currentPrice":18500},
  stormmaw: {"id":"stormmaw","category":"weapon","name":"雷殛-24 连发霰弹","icon":"🔫","rarity":"epic","gearType":"weapon","gearId":"stormmaw","w":4,"h":2,"basePrice":19800,"currentPrice":19800},
  starfall: {"id":"starfall","category":"weapon","name":"星坠-P2 连发手枪","icon":"🔫","rarity":"rare","gearType":"weapon","gearId":"starfall","w":2,"h":1,"basePrice":7200,"currentPrice":7200},
  sunwheel: {"id":"sunwheel","category":"weapon","name":"曜轮-H9 旋管机枪","icon":"🔫","rarity":"gold","gearType":"weapon","gearId":"sunwheel","w":5,"h":2,"basePrice":36000,"currentPrice":36000},
  stygian: {"id":"stygian","category":"weapon","name":"冥河-Z1 磁轨重狙","icon":"🎯","rarity":"gold","gearType":"weapon","gearId":"stygian","w":5,"h":2,"basePrice":39000,"currentPrice":39000},
  knife_butterfly: {"id":"knife_butterfly","category":"weapon","name":"双翼折光刃 · 蝶影","icon":"🗡️","rarity":"epic","gearType":"knife","gearId":"knife_butterfly","w":2,"h":1,"basePrice":28560,"currentPrice":28560},
  knife_karambit: {"id":"knife_karambit","category":"weapon","name":"新月弧刃 · 蚀月","icon":"🗡️","rarity":"gold","gearType":"knife","gearId":"knife_karambit","w":2,"h":1,"basePrice":62160,"currentPrice":62160},
  knife_katana: {"id":"knife_katana","category":"weapon","name":"星蚀打刀 · 居合","icon":"🗡️","rarity":"epic","gearType":"knife","gearId":"knife_katana","w":3,"h":1,"basePrice":36960,"currentPrice":36960},
  // 🛡️ 全 5 级头盔与全 5 级护甲 (10)
  helmet_lv1: {"id":"helmet_lv1","category":"armor","name":"Lv1 轻型星钢盔","icon":"⛑️","rarity":"common","gearType":"helmet","gearId":"helmet_lv1","w":2,"h":2,"basePrice":2500,"currentPrice":2500},
  helmet_lv2: {"id":"helmet_lv2","category":"armor","name":"Lv2 折光战术盔","icon":"⛑️","rarity":"uncommon","gearType":"helmet","gearId":"helmet_lv2","w":2,"h":2,"basePrice":7500,"currentPrice":7500},
  helmet_lv3: {"id":"helmet_lv3","category":"armor","name":"Lv3 穹幕面罩盔","icon":"⛑️","rarity":"rare","gearType":"helmet","gearId":"helmet_lv3","w":2,"h":2,"basePrice":16500,"currentPrice":16500},
  helmet_lv4: {"id":"helmet_lv4","category":"armor","name":"Lv4 玄武重装盔","icon":"⛑️","rarity":"epic","gearType":"helmet","gearId":"helmet_lv4","w":2,"h":2,"basePrice":34000,"currentPrice":34000},
  helmet_lv5: {"id":"helmet_lv5","category":"armor","name":"Lv5 蚀冕神谕盔","icon":"⛑️","rarity":"gold","gearType":"helmet","gearId":"helmet_lv5","w":2,"h":2,"basePrice":62000,"currentPrice":62000},
  armor_lv1: {"id":"armor_lv1","category":"armor","name":"Lv1 织维轻甲","icon":"🛡️","rarity":"common","gearType":"armor","gearId":"armor_lv1","w":2,"h":2,"basePrice":3500,"currentPrice":3500},
  armor_lv2: {"id":"armor_lv2","category":"armor","name":"Lv2 磁偏防弹甲","icon":"🛡️","rarity":"uncommon","gearType":"armor","gearId":"armor_lv2","w":2,"h":3,"basePrice":11000,"currentPrice":11000},
  armor_lv3: {"id":"armor_lv3","category":"armor","name":"Lv3 断层重甲","icon":"🛡️","rarity":"rare","gearType":"armor","gearId":"armor_lv3","w":3,"h":3,"basePrice":26000,"currentPrice":26000},
  armor_lv4: {"id":"armor_lv4","category":"armor","name":"Lv4 磐岳动力甲","icon":"🛡️","rarity":"epic","gearType":"armor","gearId":"armor_lv4","w":3,"h":3,"basePrice":54000,"currentPrice":54000},
  armor_lv5: {"id":"armor_lv5","category":"armor","name":"Lv5 蚀日圣甲","icon":"🛡️","rarity":"gold","gearType":"armor","gearId":"armor_lv5","w":3,"h":4,"basePrice":98000,"currentPrice":98000},
  // 🦺 全 4 级战术胸挂 (4)
  rig_lv1: {"id":"rig_lv1","category":"rig","name":"Lv1 轻型侦察胸挂 (4×2)","icon":"🦺","rarity":"uncommon","gearType":"rig","gearId":"rig_lv1","w":2,"h":2,"basePrice":4200,"currentPrice":4200},
  rig_lv2: {"id":"rig_lv2","category":"rig","name":"Lv2 标准突击胸挂 (6×2)","icon":"🦺","rarity":"rare","gearType":"rig","gearId":"rig_lv2","w":3,"h":2,"basePrice":11500,"currentPrice":11500},
  rig_lv3: {"id":"rig_lv3","category":"rig","name":"Lv3 重型多联装弹挂 (6×3)","icon":"🦺","rarity":"epic","gearType":"rig","gearId":"rig_lv3","w":3,"h":3,"basePrice":26500,"currentPrice":26500},
  rig_lv4: {"id":"rig_lv4","category":"rig","name":"Lv4 高阶战术模组胸挂 (8×3)","icon":"🦺","rarity":"gold","gearType":"rig","gearId":"rig_lv4","w":4,"h":3,"basePrice":54000,"currentPrice":54000},
  // 🎒 全 8 款阶梯战术背包 (8)
  bag_scout: {"id":"bag_scout","category":"backpack","name":"掠影斜挎战术包 (4×3)","icon":"🎒","rarity":"common","gearType":"backpack","gearId":"bag_scout","w":2,"h":2,"basePrice":1200,"currentPrice":1200},
  bag_lv1: {"id":"bag_lv1","category":"backpack","name":"星旅轻囊 (4×4)","icon":"🎒","rarity":"uncommon","gearType":"backpack","gearId":"bag_lv1","w":2,"h":3,"basePrice":2000,"currentPrice":2000},
  bag_patrol: {"id":"bag_patrol","category":"backpack","name":"巡界折叠背包 (6×3)","icon":"🎒","rarity":"uncommon","gearType":"backpack","gearId":"bag_patrol","w":2,"h":3,"basePrice":5800,"currentPrice":5800},
  bag_lv2: {"id":"bag_lv2","category":"backpack","name":"折跃扩容舱 (5×4)","icon":"🎒","rarity":"rare","gearType":"backpack","gearId":"bag_lv2","w":3,"h":3,"basePrice":9500,"currentPrice":9500},
  bag_tactical: {"id":"bag_tactical","category":"backpack","name":"裂隙远征行军包 (5×5)","icon":"🎒","rarity":"epic","gearType":"backpack","gearId":"bag_tactical","w":3,"h":3,"basePrice":16800,"currentPrice":16800},
  bag_lv3: {"id":"bag_lv3","category":"backpack","name":"虚空重型背匣 (6×5)","icon":"🎒","rarity":"epic","gearType":"backpack","gearId":"bag_lv3","w":3,"h":4,"basePrice":24000,"currentPrice":24000},
  bag_lv4: {"id":"bag_lv4","category":"backpack","name":"深域货运远征箱 (6×6)","icon":"🎒","rarity":"gold","gearType":"backpack","gearId":"bag_lv4","w":4,"h":4,"basePrice":46000,"currentPrice":46000},
  bag_lv5: {"id":"bag_lv5","category":"backpack","name":"零号奇点空间舱 (7×6)","icon":"🎒","rarity":"red","gearType":"backpack","gearId":"bag_lv5","w":4,"h":4,"basePrice":78000,"currentPrice":78000},
  // 📦 全 5 级独立战术弹匣 (5)
  mag_std: {"id":"mag_std","category":"magazine","name":"Lv1 制式标准弹匣","icon":"📦","rarity":"common","gearType":"magazine","gearId":"mag_std","w":1,"h":2,"basePrice":3500,"currentPrice":3500},
  mag_fast: {"id":"mag_fast","category":"magazine","name":"Lv2 碳纤快拔弹匣","icon":"📦","rarity":"uncommon","gearType":"magazine","gearId":"mag_fast","w":1,"h":2,"basePrice":12000,"currentPrice":12000},
  mag_ext: {"id":"mag_ext","category":"magazine","name":"Lv3 战术扩容弹匣","icon":"📦","rarity":"rare","gearType":"magazine","gearId":"mag_ext","w":1,"h":2,"basePrice":26000,"currentPrice":26000},
  mag_drum: {"id":"mag_drum","category":"magazine","name":"Lv4 重型双鼓弹鼓","icon":"📦","rarity":"epic","gearType":"magazine","gearId":"mag_drum","w":2,"h":2,"basePrice":52000,"currentPrice":52000},
  mag_quantum: {"id":"mag_quantum","category":"magazine","name":"Lv5 星蚀磁轨量子匣","icon":"📦","rarity":"gold","gearType":"magazine","gearId":"mag_quantum","w":1,"h":2,"basePrice":98000,"currentPrice":98000},
  // 🔥 全 5 级穿甲弹药 (5)
  ammo_lv1: {"id":"ammo_lv1","category":"ammo","name":"Lv1 制式动能弹 (60发)","icon":"🔥","rarity":"common","gearType":"ammo","gearId":"ammo_lv1","ammoCount":60,"w":1,"h":1,"basePrice":1200,"currentPrice":1200},
  ammo_lv2: {"id":"ammo_lv2","category":"ammo","name":"Lv2 钢芯穿甲弹 (60发)","icon":"🔥","rarity":"uncommon","gearType":"ammo","gearId":"ammo_lv2","ammoCount":60,"w":1,"h":1,"basePrice":2800,"currentPrice":2800},
  ammo_lv3: {"id":"ammo_lv3","category":"ammo","name":"Lv3 钨金破甲弹 (60发)","icon":"🔥","rarity":"rare","gearType":"ammo","gearId":"ammo_lv3","ammoCount":60,"w":1,"h":1,"basePrice":5600,"currentPrice":5600},
  ammo_lv4: {"id":"ammo_lv4","category":"ammo","name":"Lv4 等离子穿甲弹 (60发)","icon":"🔥","rarity":"epic","gearType":"ammo","gearId":"ammo_lv4","ammoCount":60,"w":1,"h":1,"basePrice":10500,"currentPrice":10500},
  ammo_lv5: {"id":"ammo_lv5","category":"ammo","name":"Lv5 星蚀裂界弹 (60发)","icon":"🔥","rarity":"gold","gearType":"ammo","gearId":"ammo_lv5","ammoCount":60,"w":1,"h":1,"basePrice":18000,"currentPrice":18000},
  // 💉 战术补给与投掷物 (5)
  medkit: {"id":"medkit","category":"supply","name":"星能愈合剂","icon":"💉","rarity":"uncommon","gearType":"supply","gearId":"medkit","w":1,"h":1,"basePrice":1800,"currentPrice":1800},
  shield_cell: {"id":"shield_cell","category":"supply","name":"力场充能芯","icon":"🔋","rarity":"uncommon","gearType":"supply","gearId":"shield_cell","w":1,"h":1,"basePrice":1600,"currentPrice":1600},
  frag: {"id":"frag","category":"supply","name":"💣 高爆脉冲手雷","icon":"💣","rarity":"rare","gearType":"supply","gearId":"frag","w":1,"h":1,"basePrice":2200,"currentPrice":2200},
  flash: {"id":"flash","category":"supply","name":"⚡ 致盲闪光弹","icon":"⚡","rarity":"rare","gearType":"supply","gearId":"flash","w":1,"h":1,"basePrice":1500,"currentPrice":1500},
  smoke: {"id":"smoke","category":"supply","name":"☁️ 战术烟雾弹","icon":"☁️","rarity":"uncommon","gearType":"supply","gearId":"smoke","w":1,"h":1,"basePrice":1400,"currentPrice":1400},
  // 🔧 全 7 槽位 41 款改枪配件 (41)
  att_reflex_coyote: {"id":"att_reflex_coyote","category":"attachment","name":"鹰眼开放式反射镜","icon":"🎯","rarity":"uncommon","attSlot":"optic","attId":"reflex_coyote","w":1,"h":1,"basePrice":2600,"currentPrice":2600},
  att_red_dot: {"id":"att_red_dot","category":"attachment","name":"全息红点瞄具","icon":"🎯","rarity":"uncommon","attSlot":"optic","attId":"red_dot","w":1,"h":1,"basePrice":3200,"currentPrice":3200},
  att_holo_2x: {"id":"att_holo_2x","category":"attachment","name":"2倍衍射全息镜","icon":"🎯","rarity":"rare","attSlot":"optic","attId":"holo_2x","w":1,"h":1,"basePrice":4800,"currentPrice":4800},
  att_acog_4x: {"id":"att_acog_4x","category":"attachment","name":"4倍星穹光学镜","icon":"🎯","rarity":"rare","attSlot":"optic","attId":"acog_4x","w":2,"h":1,"basePrice":6800,"currentPrice":6800},
  att_lpvo_6x: {"id":"att_lpvo_6x","category":"attachment","name":"1-6x 可变倍战术镜","icon":"🎯","rarity":"epic","attSlot":"optic","attId":"lpvo_6x","w":2,"h":1,"basePrice":8900,"currentPrice":8900},
  att_thermal_8x: {"id":"att_thermal_8x","category":"attachment","name":"8倍星蚀热感镜","icon":"🎯","rarity":"epic","attSlot":"optic","attId":"thermal_8x","w":2,"h":1,"basePrice":11500,"currentPrice":11500},
  att_holo_prism_3x: {"id":"att_holo_prism_3x","category":"attachment","name":"3倍晶格全息镜","icon":"🎯","rarity":"epic","attSlot":"optic","attId":"holo_prism_3x","w":2,"h":1,"basePrice":7600,"currentPrice":7600},
  att_smart_target_6x: {"id":"att_smart_target_6x","category":"attachment","name":"智能锁敌热感镜","icon":"🎯","rarity":"gold","attSlot":"optic","attId":"smart_target_6x","w":2,"h":1,"basePrice":14800,"currentPrice":14800},
  att_flash_hider: {"id":"att_flash_hider","category":"attachment","name":"三叉战术消焰器","icon":"🔇","rarity":"uncommon","attSlot":"muzzle","attId":"flash_hider","w":1,"h":1,"basePrice":2900,"currentPrice":2900},
  att_suppressor: {"id":"att_suppressor","category":"attachment","name":"战术消音器","icon":"🔇","rarity":"rare","attSlot":"muzzle","attId":"suppressor","w":1,"h":1,"basePrice":4500,"currentPrice":4500},
  att_compensator: {"id":"att_compensator","category":"attachment","name":"重型制退补偿器","icon":"🔇","rarity":"rare","attSlot":"muzzle","attId":"compensator","w":1,"h":1,"basePrice":5200,"currentPrice":5200},
  att_heavy_brake: {"id":"att_heavy_brake","category":"attachment","name":"双室坦克制退器","icon":"🔇","rarity":"rare","attSlot":"muzzle","attId":"heavy_brake","w":2,"h":1,"basePrice":6800,"currentPrice":6800},
  att_plasma_amp: {"id":"att_plasma_amp","category":"attachment","name":"星能增压枪口","icon":"🔇","rarity":"epic","attSlot":"muzzle","attId":"plasma_amp","w":2,"h":1,"basePrice":8200,"currentPrice":8200},
  att_quantum_sil: {"id":"att_quantum_sil","category":"attachment","name":"量子消音穿甲管","icon":"🔇","rarity":"gold","attSlot":"muzzle","attId":"quantum_sil","w":2,"h":1,"basePrice":12000,"currentPrice":12000},
  att_titan_brake: {"id":"att_titan_brake","category":"attachment","name":"巨锤三室稳压制退","icon":"🔇","rarity":"epic","attSlot":"muzzle","attId":"titan_brake","w":2,"h":1,"basePrice":9600,"currentPrice":9600},
  att_void_suppressor: {"id":"att_void_suppressor","category":"attachment","name":"虚空零噪消音管","icon":"🔇","rarity":"gold","attSlot":"muzzle","attId":"void_suppressor","w":2,"h":1,"basePrice":15500,"currentPrice":15500},
  att_short_cqb: {"id":"att_short_cqb","category":"attachment","name":"近战短突击枪管","icon":"🔩","rarity":"uncommon","attSlot":"barrel","attId":"short_cqb","w":1,"h":1,"basePrice":3800,"currentPrice":3800},
  att_heavy_fluted: {"id":"att_heavy_fluted","category":"attachment","name":"重型凹槽精密管","icon":"🔩","rarity":"rare","attSlot":"barrel","attId":"heavy_fluted","w":2,"h":1,"basePrice":6400,"currentPrice":6400},
  att_carbon_match: {"id":"att_carbon_match","category":"attachment","name":"碳纤维竞赛长管","icon":"🔩","rarity":"epic","attSlot":"barrel","attId":"carbon_match","w":2,"h":1,"basePrice":9800,"currentPrice":9800},
  att_rail_overdrive: {"id":"att_rail_overdrive","category":"attachment","name":"电磁超频加速管","icon":"🔩","rarity":"gold","attSlot":"barrel","attId":"rail_overdrive","w":2,"h":1,"basePrice":16200,"currentPrice":16200},
  att_picatinny_quad: {"id":"att_picatinny_quad","category":"attachment","name":"四向磁悬浮脉冲导轨","icon":"🛤️","rarity":"uncommon","attSlot":"rail","attId":"picatinny_quad","w":1,"h":1,"basePrice":4200,"currentPrice":4200},
  att_mlok_carbon: {"id":"att_mlok_carbon","category":"attachment","name":"超导蜂窝光子导轨","icon":"🛤️","rarity":"rare","attSlot":"rail","attId":"mlok_carbon","w":2,"h":1,"basePrice":6800,"currentPrice":6800},
  att_cyber_chassis: {"id":"att_cyber_chassis","category":"attachment","name":"星蚀全包量子护甲轨","icon":"🛤️","rarity":"epic","attSlot":"rail","attId":"cyber_chassis","w":2,"h":1,"basePrice":10800,"currentPrice":10800},
  att_tri_laser_rail: {"id":"att_tri_laser_rail","category":"attachment","name":"三束全息矩阵导轨","icon":"🛤️","rarity":"gold","attSlot":"rail","attId":"tri_laser_rail","w":2,"h":1,"basePrice":13800,"currentPrice":13800},
  att_stubby_ergo: {"id":"att_stubby_ergo","category":"attachment","name":"短直人体工学握把","icon":"✊","rarity":"uncommon","attSlot":"grip","attId":"stubby_ergo","w":1,"h":1,"basePrice":3200,"currentPrice":3200},
  att_vertical: {"id":"att_vertical","category":"attachment","name":"垂直战术握把","icon":"✊","rarity":"uncommon","attSlot":"grip","attId":"vertical","w":1,"h":1,"basePrice":3800,"currentPrice":3800},
  att_angled: {"id":"att_angled","category":"attachment","name":"轻量化斜握把","icon":"✊","rarity":"uncommon","attSlot":"grip","attId":"angled","w":1,"h":1,"basePrice":4200,"currentPrice":4200},
  att_laser: {"id":"att_laser","category":"attachment","name":"侧挂绿芒战术镭射","icon":"✊","rarity":"rare","attSlot":"grip","attId":"laser","w":1,"h":1,"basePrice":5200,"currentPrice":5200},
  att_bipod_grip: {"id":"att_bipod_grip","category":"attachment","name":"折叠战术两脚架","icon":"✊","rarity":"rare","attSlot":"grip","attId":"bipod_grip","w":2,"h":1,"basePrice":6900,"currentPrice":6900},
  att_gyro_stab: {"id":"att_gyro_stab","category":"attachment","name":"磁悬浮陀螺稳枪器","icon":"✊","rarity":"epic","attSlot":"grip","attId":"gyro_stab","w":2,"h":1,"basePrice":9600,"currentPrice":9600},
  att_apex_vert: {"id":"att_apex_vert","category":"attachment","name":"极峰碳纤防滑垂握","icon":"✊","rarity":"epic","attSlot":"grip","attId":"apex_vert","w":2,"h":1,"basePrice":11800,"currentPrice":11800},
  att_fast_pull: {"id":"att_fast_pull","category":"attachment","name":"快拔环碳纤弹匣","icon":"🔋","rarity":"uncommon","attSlot":"mag","attId":"fast_pull","w":1,"h":1,"basePrice":4200,"currentPrice":4200},
  att_extended: {"id":"att_extended","category":"attachment","name":"快速扩容弹匣","icon":"🔋","rarity":"rare","attSlot":"mag","attId":"extended","w":1,"h":1,"basePrice":5500,"currentPrice":5500},
  att_transparent_45: {"id":"att_transparent_45","category":"attachment","name":"透明可视45发长匣","icon":"🔋","rarity":"epic","attSlot":"mag","attId":"transparent_45","w":2,"h":1,"basePrice":7200,"currentPrice":7200},
  att_dual_drum: {"id":"att_dual_drum","category":"attachment","name":"钛合金双联弹鼓","icon":"🔋","rarity":"epic","attSlot":"mag","attId":"dual_drum","w":2,"h":1,"basePrice":9200,"currentPrice":9200},
  att_star_core_mag: {"id":"att_star_core_mag","category":"attachment","name":"星核超容快换匣","icon":"🔋","rarity":"gold","attSlot":"mag","attId":"star_core_mag","w":2,"h":1,"basePrice":13500,"currentPrice":13500},
  att_quantum_60_mag: {"id":"att_quantum_60_mag","category":"attachment","name":"量子四排60发神匣","icon":"🔋","rarity":"gold","attSlot":"mag","attId":"quantum_60_mag","w":2,"h":1,"basePrice":17500,"currentPrice":17500},
  att_skeleton_fold: {"id":"att_skeleton_fold","category":"attachment","name":"镂空金属折叠托","icon":"📐","rarity":"uncommon","attSlot":"stock","attId":"skeleton_fold","w":1,"h":1,"basePrice":3600,"currentPrice":3600},
  att_sniper_cheek: {"id":"att_sniper_cheek","category":"attachment","name":"精密可调贴腮托","icon":"📐","rarity":"rare","attSlot":"stock","attId":"sniper_cheek","w":2,"h":1,"basePrice":6800,"currentPrice":6800},
  att_recoil_buffer: {"id":"att_recoil_buffer","category":"attachment","name":"液压缓冲重型托","icon":"📐","rarity":"epic","attSlot":"stock","attId":"recoil_buffer","w":2,"h":1,"basePrice":9400,"currentPrice":9400},
  att_carbon_ultralight: {"id":"att_carbon_ultralight","category":"attachment","name":"超轻碳纤突击神托","icon":"📐","rarity":"gold","attSlot":"stock","attId":"carbon_ultralight","w":2,"h":1,"basePrice":12800,"currentPrice":12800},
  // 💎 全图鉴 60 款搜索撤离战利品 (60)
  pcb: {"id":"pcb","category":"loot","name":"废旧电路板","icon":"🟩","rarity":"common","w":1,"h":1,"basePrice":950,"currentPrice":950},
  wire: {"id":"wire","category":"loot","name":"铜芯线束","icon":"🔌","rarity":"common","w":1,"h":1,"basePrice":1100,"currentPrice":1100},
  battery: {"id":"battery","category":"loot","name":"旧锂电池","icon":"🔋","rarity":"common","w":1,"h":1,"basePrice":1350,"currentPrice":1350},
  ration: {"id":"ration","category":"loot","name":"战术压缩粮","icon":"🥫","rarity":"common","w":1,"h":1,"basePrice":1500,"currentPrice":1500},
  lens: {"id":"lens","category":"loot","name":"光学瞄具镜片","icon":"🔍","rarity":"uncommon","w":1,"h":1,"basePrice":2600,"currentPrice":2600},
  capacitor: {"id":"capacitor","category":"loot","name":"高能电容组","icon":"⚡","rarity":"uncommon","w":1,"h":2,"basePrice":3800,"currentPrice":3800},
  med_gel: {"id":"med_gel","category":"loot","name":"医用纳米凝胶","icon":"🧪","rarity":"uncommon","w":1,"h":1,"basePrice":3200,"currentPrice":3200},
  shield_mod: {"id":"shield_mod","category":"loot","name":"备用护盾芯","icon":"💠","rarity":"uncommon","w":1,"h":1,"basePrice":3000,"currentPrice":3000},
  usb: {"id":"usb","category":"loot","name":"加密数据U盘","icon":"💾","rarity":"rare","w":1,"h":1,"basePrice":6400,"currentPrice":6400},
  neural: {"id":"neural","category":"loot","name":"神经接口模块","icon":"🧠","rarity":"rare","w":1,"h":1,"basePrice":7800,"currentPrice":7800},
  scope_dev: {"id":"scope_dev","category":"loot","name":"便携示波器","icon":"📟","rarity":"rare","w":2,"h":1,"basePrice":9600,"currentPrice":9600},
  radar: {"id":"radar","category":"loot","name":"微型雷达阵列","icon":"📡","rarity":"rare","w":2,"h":2,"basePrice":13500,"currentPrice":13500},
  hdd: {"id":"hdd","category":"loot","name":"军用加密硬盘","icon":"💽","rarity":"epic","w":1,"h":2,"basePrice":16800,"currentPrice":16800},
  cyber_eye: {"id":"cyber_eye","category":"loot","name":"赛博义眼原型","icon":"👁️","rarity":"epic","w":1,"h":1,"basePrice":19500,"currentPrice":19500},
  gpu: {"id":"gpu","category":"loot","name":"算力显卡阵列","icon":"🖥️","rarity":"epic","w":2,"h":1,"basePrice":24000,"currentPrice":24000},
  gyro: {"id":"gyro","category":"loot","name":"量子陀螺仪","icon":"🧭","rarity":"epic","w":2,"h":2,"basePrice":28500,"currentPrice":28500},
  gold_chip: {"id":"gold_chip","category":"loot","name":"金辉密钥芯片","icon":"🪙","rarity":"gold","w":1,"h":1,"basePrice":36000,"currentPrice":36000},
  blueprint: {"id":"blueprint","category":"loot","name":"断层绝密蓝图","icon":"📜","rarity":"gold","w":2,"h":1,"basePrice":48000,"currentPrice":48000},
  fusion_core: {"id":"fusion_core","category":"loot","name":"聚变微型反应核","icon":"☢️","rarity":"gold","w":2,"h":2,"basePrice":65000,"currentPrice":65000},
  skynet_matrix: {"id":"skynet_matrix","category":"loot","name":"渊网中枢矩阵","icon":"🟥","rarity":"red","w":2,"h":2,"basePrice":118000,"currentPrice":118000},
  star_heart: {"id":"star_heart","category":"loot","name":"源初协议·星核","icon":"💎","rarity":"red","w":2,"h":2,"basePrice":168000,"currentPrice":168000},
  bolts: {"id":"bolts","category":"loot","name":"高强钛螺栓盒","icon":"🔩","rarity":"common","w":1,"h":1,"basePrice":1250,"currentPrice":1250},
  tape: {"id":"tape","category":"loot","name":"军规绝缘胶卷","icon":"🎞️","rarity":"common","w":1,"h":1,"basePrice":1600,"currentPrice":1600},
  radio: {"id":"radio","category":"loot","name":"加密对讲机","icon":"📻","rarity":"uncommon","w":1,"h":2,"basePrice":3400,"currentPrice":3400},
  powerbank: {"id":"powerbank","category":"loot","name":"核能充电宝","icon":"🔋","rarity":"uncommon","w":1,"h":1,"basePrice":4200,"currentPrice":4200},
  fuel_cell: {"id":"fuel_cell","category":"loot","name":"高能氢燃料罐","icon":"⛽","rarity":"uncommon","w":1,"h":2,"basePrice":4900,"currentPrice":4900},
  drone_core: {"id":"drone_core","category":"loot","name":"侦察机飞控芯","icon":"🛸","rarity":"rare","w":1,"h":1,"basePrice":8200,"currentPrice":8200},
  thermo_cam: {"id":"thermo_cam","category":"loot","name":"微型热成像仪","icon":"📷","rarity":"rare","w":2,"h":1,"basePrice":11200,"currentPrice":11200},
  gold_watch: {"id":"gold_watch","category":"loot","name":"寰宇陀飞轮腕表","icon":"⌚","rarity":"rare","w":1,"h":1,"basePrice":14500,"currentPrice":14500},
  plasma_coil: {"id":"plasma_coil","category":"loot","name":"磁轨加速线圈","icon":"🌀","rarity":"rare","w":2,"h":1,"basePrice":15800,"currentPrice":15800},
  laptop: {"id":"laptop","category":"loot","name":"军用战术笔记本","icon":"💻","rarity":"epic","w":2,"h":2,"basePrice":22500,"currentPrice":22500},
  gold_bar: {"id":"gold_bar","category":"loot","name":"高纯度星金锭","icon":"🧱","rarity":"epic","w":2,"h":1,"basePrice":27000,"currentPrice":27000},
  cryo_flask: {"id":"cryo_flask","category":"loot","name":"液氮星尘提纯瓶","icon":"🧪","rarity":"epic","w":1,"h":2,"basePrice":31500,"currentPrice":31500},
  server_blade: {"id":"server_blade","category":"loot","name":"量子刀片服务器","icon":"🗄️","rarity":"epic","w":3,"h":1,"basePrice":34000,"currentPrice":34000},
  wine_bottle: {"id":"wine_bottle","category":"loot","name":"星际典藏陈酿","icon":"🍾","rarity":"gold","w":1,"h":2,"basePrice":46000,"currentPrice":46000},
  gold_lion: {"id":"gold_lion","category":"loot","name":"鎏金星狮雕像","icon":"🦁","rarity":"gold","w":2,"h":2,"basePrice":58000,"currentPrice":58000},
  quantum_cpu: {"id":"quantum_cpu","category":"loot","name":"源初量子处理器","icon":"💠","rarity":"gold","w":2,"h":2,"basePrice":74000,"currentPrice":74000},
  eclipse_crown: {"id":"eclipse_crown","category":"loot","name":"星蚀皇冠遗物","icon":"👑","rarity":"red","w":2,"h":2,"basePrice":148000,"currentPrice":148000},
  antimatter_orb: {"id":"antimatter_orb","category":"loot","name":"反物质奇点容器","icon":"⚛️","rarity":"red","w":2,"h":3,"basePrice":228000,"currentPrice":228000},
  nano_alloy: {"id":"nano_alloy","category":"loot","name":"纳米钛合金片","icon":"🔩","rarity":"common","w":1,"h":1,"basePrice":1150,"currentPrice":1150},
  fiber_spool: {"id":"fiber_spool","category":"loot","name":"超导光纤卷轴","icon":"🧵","rarity":"common","w":1,"h":1,"basePrice":1400,"currentPrice":1400},
  coolant_tube: {"id":"coolant_tube","category":"loot","name":"低温液冷导管","icon":"🧪","rarity":"common","w":1,"h":2,"basePrice":1750,"currentPrice":1750},
  holo_badge: {"id":"holo_badge","category":"loot","name":"断层通行全息卡","icon":"🪪","rarity":"uncommon","w":1,"h":1,"basePrice":2900,"currentPrice":2900},
  nano_injector: {"id":"nano_injector","category":"loot","name":"纳米修复针剂","icon":"💉","rarity":"uncommon","w":1,"h":1,"basePrice":3600,"currentPrice":3600},
  phase_cell: {"id":"phase_cell","category":"loot","name":"相位护盾电池","icon":"🔋","rarity":"uncommon","w":1,"h":1,"basePrice":3500,"currentPrice":3500},
  servo_arm: {"id":"servo_arm","category":"loot","name":"仿生精密伺服臂","icon":"🦾","rarity":"uncommon","w":1,"h":2,"basePrice":4600,"currentPrice":4600},
  cyber_visor: {"id":"cyber_visor","category":"loot","name":"全息战术目镜","icon":"🥽","rarity":"rare","w":2,"h":1,"basePrice":8900,"currentPrice":8900},
  ion_thruster: {"id":"ion_thruster","category":"loot","name":"微型离子推进芯","icon":"🚀","rarity":"rare","w":1,"h":2,"basePrice":10800,"currentPrice":10800},
  data_cube: {"id":"data_cube","category":"loot","name":"量子加密魔方","icon":"🧊","rarity":"rare","w":1,"h":1,"basePrice":12400,"currentPrice":12400},
  emp_capacitor: {"id":"emp_capacitor","category":"loot","name":"脉冲电磁核心","icon":"⚡","rarity":"rare","w":2,"h":1,"basePrice":14900,"currentPrice":14900},
  grav_module: {"id":"grav_module","category":"loot","name":"反重力悬浮模组","icon":"🛸","rarity":"epic","w":2,"h":2,"basePrice":21500,"currentPrice":21500},
  bio_capsule: {"id":"bio_capsule","category":"loot","name":"星穹基因样本舱","icon":"🧬","rarity":"epic","w":1,"h":2,"basePrice":25800,"currentPrice":25800},
  chrono_core: {"id":"chrono_core","category":"loot","name":"时空校准谐振器","icon":"⏱️","rarity":"epic","w":2,"h":1,"basePrice":29500,"currentPrice":29500},
  mech_heart: {"id":"mech_heart","category":"loot","name":"机甲钛能动力炉","icon":"⚙️","rarity":"epic","w":2,"h":2,"basePrice":33500,"currentPrice":33500},
  solar_prism: {"id":"solar_prism","category":"loot","name":"恒星折射棱镜","icon":"🔶","rarity":"gold","w":2,"h":2,"basePrice":52000,"currentPrice":52000},
  aegis_relic: {"id":"aegis_relic","category":"loot","name":"圣御全息玉玺","icon":"🛡️","rarity":"gold","w":2,"h":2,"basePrice":64000,"currentPrice":64000},
  star_astrolabe: {"id":"star_astrolabe","category":"loot","name":"天枢鎏金浑天仪","icon":"🌐","rarity":"gold","w":2,"h":2,"basePrice":79000,"currentPrice":79000},
  void_scepter: {"id":"void_scepter","category":"loot","name":"虚空断层权杖","icon":"🔱","rarity":"red","w":1,"h":3,"basePrice":138000,"currentPrice":138000},
  nebula_chalice: {"id":"nebula_chalice","category":"loot","name":"星云圣杯奇物","icon":"🏆","rarity":"red","w":2,"h":2,"basePrice":186000,"currentPrice":186000},
  rift_tesseract: {"id":"rift_tesseract","category":"loot","name":"断层四维超立方","icon":"💠","rarity":"red","w":2,"h":2,"basePrice":268000,"currentPrice":268000}
};

Object.setPrototypeOf(exchangeItems, null); // client-supplied itemId must only match real items

// Initialize 20 historical OHLC K-line candles per item
function initCandles() {
  for (const it of Object.values(exchangeItems)) {
    it.candles = [];
    let p = Math.round(it.basePrice * (0.94 + Math.random() * 0.12));
    for (let i = 0; i < 20; i++) {
      const o = p;
      const delta = (Math.random() - 0.49) * 0.055;
      const c = Math.max(Math.round(it.basePrice * 0.5), Math.min(Math.round(it.basePrice * 2.5), Math.round(o * (1 + delta))));
      const h = Math.round(Math.max(o, c) * (1 + Math.random() * 0.025));
      const l = Math.max(50, Math.round(Math.min(o, c) * (1 - Math.random() * 0.025)));
      it.candles.push({ o, h, l, c, t: Date.now() - (20 - i) * 20000 });
      p = c;
    }
    it.currentPrice = p;
  }
}
initCandles();

const exchangeListings = [];
const MARKET_SELLERS = [
  '星港行商·陆离', '断层商会·白鸦', '极光货栈·寒川', '熔炉军工·赤铁', '沙海驼铃·金隼', '黑塔秘商·墨渊',
  '折跃物流·青蚨', '磁轨兵坊·重锤', '深空典当·银狐', '霓虹黑匣·紫电', '量子柜台·沈默', '星尘洋行·琥珀',
  '轨道仓栈·铁锚', '晶格工坊·微光', '虚界钱庄·暗星', '裂谷行脚·孤鸿', '霜港贸易·雪鸮', '天枢军需·苍玉'
];

const EXCHANGE_CYCLE_MS = 24 * 60 * 60 * 1000; // 24-hour trading cycle refresh
let exchangeCycleStart = Date.now();
let marketNews = [];

const BALANCE_EVENT_POOL = [
  { type: 'nerf', cat: 'weapon', targetId: 'ak47', delta: -0.055, title: '📉【削弱快讯】碎星-07 脉冲步枪垂直后坐力上调 → 抛压增加，个股回落！' },
  { type: 'buff', cat: 'weapon', targetId: 'm4a1', delta: 0.062, title: '📈【加强快讯】流光-19 磁轨卡宾射速与稳定度加强 → 实战走高，稳步拉升！' },
  { type: 'buff', cat: 'weapon', targetId: 'm24', delta: 0.068, title: '📈【加强快讯】天璇-99 光束狙击穿甲倍率上调 → 高端需求回暖，带动板块上行！' },
  { type: 'nerf', cat: 'weapon', targetId: 'mp5', delta: -0.048, title: '📉【削弱快讯】蛰影-X7 粒子冲锋远距离衰减加大 → 枪械板块承压回调！' },
  { type: 'buff', cat: 'armor', targetId: null, delta: 0.052, title: '📈【加强快讯】重型护甲抗爆系数加强 → 护甲板块个股集体走强！' },
  { type: 'nerf', cat: 'armor', targetId: null, delta: -0.045, title: '📉【削弱快讯】防弹护甲移速惩罚微调 → 护甲板块温和回调！' },
  { type: 'buff', cat: 'attachment', targetId: null, delta: 0.048, title: '📈【加强快讯】战术配件开镜收益提升 → 配件板块稳步上扬！' },
  { type: 'nerf', cat: 'attachment', targetId: null, delta: -0.042, title: '📉【削弱快讯】扩容弹匣换弹时间微调 → 配件板块震荡整理！' },
  { type: 'buff', cat: 'backpack', targetId: null, delta: 0.058, title: '📈【供需紧缺】折跃扩容舱原料偏紧 → 背包板块震荡走高！' },
  { type: 'nerf', cat: 'loot', targetId: null, delta: -0.052, title: '📉【爆率上调】断层高价值遗物产出增加 → 战利品板块获利回吐！' },
  { type: 'buff', cat: 'loot', targetId: null, delta: 0.064, title: '📈【稀缺公告】星蚀核心产出收紧、机构增持 → 遗物板块走强！' }
];

// Auto-generate an individual Large-Cap Listed Stock for EVERY SINGLE product (all 29 products!)
// Large-cap share capital (50万~200万总股本, 市值 ✦5亿~✦30亿) prevents unrealistic micro-cap explosions!
const UNIT_BY_CAT = { weapon: '把', armor: '件', attachment: '套', backpack: '个', loot: '枚', ammo: '箱', magazine: '匣', supply: '份', bank: '座' };

// 4 Original Sci-Fi Banks (Deposit for interest, with Bankruptcy Risk + New Bank Rebirth + Bank M&A + Multi-Bank Competition!)
const marketBanks = [
  { id: 'BANK_NOVA',  stockId: 'STK_BANK_NOVA',  name: '🏛️ 星穹中央银行', ratePerMin: 0.0012, riskLabel: '极低风险', health: 95, baseHealth: 95, status: 'active', replaceAt: 0, mergedCount: 0, mergedInto: null, mergedIntoName: '', baseStockPrice: 2800 },
  { id: 'BANK_ORBIT', stockId: 'STK_BANK_ORBIT', name: '🏦 轨域商业银行', ratePerMin: 0.0028, riskLabel: '中低风险', health: 80, baseHealth: 80, status: 'active', replaceAt: 0, mergedCount: 0, mergedInto: null, mergedIntoName: '', baseStockPrice: 1950 },
  { id: 'BANK_RIFT',  stockId: 'STK_BANK_RIFT',  name: '💎 断层信托银行', ratePerMin: 0.0055, riskLabel: '中高风险', health: 62, baseHealth: 62, status: 'active', replaceAt: 0, mergedCount: 0, mergedInto: null, mergedIntoName: '', baseStockPrice: 1400 },
  { id: 'BANK_VOID',  stockId: 'STK_BANK_VOID',  name: '⚡ 虚空高利钱庄', ratePerMin: 0.0110, riskLabel: '极高风险', health: 44, baseHealth: 44, status: 'active', replaceAt: 0, mergedCount: 0, mergedInto: null, mergedIntoName: '', baseStockPrice: 950 }
];

const CHALLENGER_BANK_POOL = [
  { name: '🏛️ 银汉清算银行', ratePerMin: 0.0022, riskLabel: '低风险',   baseHealth: 86, baseStockPrice: 2250 },
  { name: '⚙️ 脉冲联合金库', ratePerMin: 0.0042, riskLabel: '中等风险', baseHealth: 72, baseStockPrice: 1680 },
  { name: '🔷 玄晶储蓄银行', ratePerMin: 0.0018, riskLabel: '极低风险', baseHealth: 90, baseStockPrice: 2480 },
  { name: '🌐 星环资本银行', ratePerMin: 0.0064, riskLabel: '中高风险', baseHealth: 58, baseStockPrice: 1320 },
  { name: '🛡️ 零点信用金库', ratePerMin: 0.0034, riskLabel: '中低风险', baseHealth: 76, baseStockPrice: 1850 },
  { name: '📡 天穹储备银行', ratePerMin: 0.0015, riskLabel: '极低风险', baseHealth: 92, baseStockPrice: 2620 },
  { name: '💠 量子联邦银行', ratePerMin: 0.0050, riskLabel: '中高风险', baseHealth: 66, baseStockPrice: 1520 },
  { name: '🔥 熔炉高息钱庄', ratePerMin: 0.0095, riskLabel: '极高风险', baseHealth: 48, baseStockPrice: 1060 },
  { name: '⚓ 浮空港银号',   ratePerMin: 0.0038, riskLabel: '中等风险', baseHealth: 74, baseStockPrice: 1740 },
  { name: '🌟 星尘互助银行', ratePerMin: 0.0078, riskLabel: '高风险',   baseHealth: 52, baseStockPrice: 1180 }
];
let nextBankSeq = 1;

function spawnChallengerBank(simNow, reasonText) {
  const existingNames = new Set(marketBanks.map(b => b.name));
  const candidates = CHALLENGER_BANK_POOL.filter(c => !existingNames.has(c.name));
  const tpl = candidates.length
    ? candidates[Math.floor(Math.random() * candidates.length)]
    : CHALLENGER_BANK_POOL[nextBankSeq % CHALLENGER_BANK_POOL.length];
  const id = 'BANK_GEN_' + (nextBankSeq++);
  const stockId = 'STK_' + id;
  const displayName = existingNames.has(tpl.name) ? `${tpl.name}·${nextBankSeq}号` : tpl.name;
  const newBk = {
    id,
    stockId,
    name: displayName,
    ratePerMin: tpl.ratePerMin,
    riskLabel: tpl.riskLabel,
    health: tpl.baseHealth,
    baseHealth: tpl.baseHealth,
    status: 'active',
    replaceAt: 0,
    mergedCount: 0,
    mergedInto: null,
    mergedIntoName: '',
    baseStockPrice: tpl.baseStockPrice
  };
  marketBanks.push(newBk);
  const totalShares = (110 + (nextBankSeq % 6) * 25) * 10000;
  marketStocks.push({
    id: stockId,
    name: `${displayName}股`,
    sector: 'bank',
    itemId: id,
    bankId: id,
    unit: '行',
    price: tpl.baseStockPrice,
    openPrice: tpl.baseStockPrice,
    cbAnchorPrice: tpl.baseStockPrice,
    totalShares,
    marketCap: totalShares * tpl.baseStockPrice,
    haltedUntil: 0,
    haltReason: '',
    pendingResumePrice: null,
    circulation: tpl.baseHealth,
    kills: 0,
    deaths: 0
  });
  marketNews.unshift({
    id: 'bk_new_' + simNow + '_' + nextBankSeq,
    type: 'buff',
    cat: 'bank',
    title: `🏦【新竞争银行开业】${reasonText}全新竞争银行「${displayName}」（${(tpl.ratePerMin * 100).toFixed(2)}%/分）正式获批成立并挂牌上市！`,
    time: simNow
  });
  if (marketNews.length > 6) marketNews.length = 6;
  return newBk;
}

const marketStocks = Object.values(exchangeItems).map((it, i) => {
  const baseP = Math.max(150, Math.round((it.basePrice || 2000) * 0.28));
  const isCombat = it.category !== 'loot';
  const initCirc = Math.max(25, Math.round(240 - Math.min(180, (it.basePrice || 2000) / 140) + ((i * 19) % 45)));
  const initDeaths = isCombat ? (160 + ((i * 37) % 240)) : 0;
  const initKills = isCombat ? Math.round(initDeaths * (0.94 + ((i * 23) % 32) / 100)) : 0;
  // Large-cap total shares: 600,000 ~ 2,000,000 shares
  const totalShares = (60 + ((i * 17) % 140)) * 10000;
  return {
    id: 'STK_' + it.id.toUpperCase(),
    name: `${it.icon || '📦'} ${it.name}股`,
    sector: it.category,
    itemId: it.id,
    unit: UNIT_BY_CAT[it.category] || '件',
    price: baseP,
    openPrice: baseP,
    cbAnchorPrice: baseP,
    totalShares,
    marketCap: totalShares * baseP,
    haltedUntil: 0,
    haltReason: '',
    pendingResumePrice: null,
    circulation: initCirc,
    kills: initKills,
    deaths: initDeaths
  };
});

// Add each Bank's own Listed Stock into marketStocks!
marketBanks.forEach((bk, i) => {
  const totalShares = (120 + i * 35) * 10000;
  marketStocks.push({
    id: bk.stockId,
    name: `${bk.name}股`,
    sector: 'bank',
    itemId: bk.id,
    bankId: bk.id,
    unit: '行',
    price: bk.baseStockPrice,
    openPrice: bk.baseStockPrice,
    cbAnchorPrice: bk.baseStockPrice,
    totalShares,
    marketCap: totalShares * bk.baseStockPrice,
    haltedUntil: 0,
    haltReason: '',
    pendingResumePrice: null,
    circulation: bk.health,
    kills: 0,
    deaths: 0
  });
});

const CIRCUIT_BREAKER_THRESHOLD = 30.0; // ±30% triggers circuit breaker halt
const CIRCUIT_BREAKER_MS = 2 * 60 * 1000; // 2-minute trading halt while server stealth-rebalances price

const SECTOR_IDX_MAP = {
  IDX_WEAPON: { id: 'IDX_WEAPON', name: '🔫 枪械板块指数期货', sector: 'weapon', price: 5000, openPrice: 5000, cbAnchorPrice: 5000, haltedUntil: 0, haltReason: '', pendingResumePrice: null, changePct: 0 },
  IDX_ARMOR:  { id: 'IDX_ARMOR',  name: '🛡️ 护甲板块指数期货', sector: 'armor', price: 5000, openPrice: 5000, cbAnchorPrice: 5000, haltedUntil: 0, haltReason: '', pendingResumePrice: null, changePct: 0 },
  IDX_ATT:    { id: 'IDX_ATT',    name: '🔧 配件板块指数期货', sector: 'attachment', price: 5000, openPrice: 5000, cbAnchorPrice: 5000, haltedUntil: 0, haltReason: '', pendingResumePrice: null, changePct: 0 },
  IDX_BAG:    { id: 'IDX_BAG',    name: '🎒 背包板块指数期货', sector: 'backpack', price: 5000, openPrice: 5000, cbAnchorPrice: 5000, haltedUntil: 0, haltReason: '', pendingResumePrice: null, changePct: 0 },
  IDX_LOOT:   { id: 'IDX_LOOT',   name: '💎 战利品板块指数期货', sector: 'loot', price: 5000, openPrice: 5000, cbAnchorPrice: 5000, haltedUntil: 0, haltReason: '', pendingResumePrice: null, changePct: 0 },
  IDX_AMMO:   { id: 'IDX_AMMO',   name: '🔥 弹药板块指数期货', sector: 'ammo', price: 5000, openPrice: 5000, cbAnchorPrice: 5000, haltedUntil: 0, haltReason: '', pendingResumePrice: null, changePct: 0 },
  IDX_MAG:    { id: 'IDX_MAG',    name: '📦 弹匣板块指数期货', sector: 'magazine', price: 5000, openPrice: 5000, cbAnchorPrice: 5000, haltedUntil: 0, haltReason: '', pendingResumePrice: null, changePct: 0 },
  IDX_SUP:    { id: 'IDX_SUP',    name: '💉 补给板块指数期货', sector: 'supply', price: 5000, openPrice: 5000, cbAnchorPrice: 5000, haltedUntil: 0, haltReason: '', pendingResumePrice: null, changePct: 0 },
  IDX_BANK:   { id: 'IDX_BANK',   name: '🏦 银行板块指数期货', sector: 'bank', price: 5000, openPrice: 5000, cbAnchorPrice: 5000, haltedUntil: 0, haltReason: '', pendingResumePrice: null, changePct: 0 }
};

function checkCircuitBreaker(target, label) {
  const now = Date.now();
  // If currently halted, check if halt expired -> apply stealth-adjusted resume price!
  if (target.haltedUntil && now >= target.haltedUntil) {
    if (target.pendingResumePrice != null) {
      target.price = target.pendingResumePrice;
      target.pendingResumePrice = null;
    }
    target.cbAnchorPrice = target.price;
    target.haltedUntil = 0;
    target.haltReason = '';
    marketNews.unshift({
      id: 'cb_res_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      type: 'buff',
      cat: target.sector || 'market',
      title: `🔔【复牌公告】${label} 熔断结束恢复交易，复牌参考价 ✦${target.price.toLocaleString()}！`,
      time: now
    });
    if (marketNews.length > 6) marketNews.length = 6;
    return false;
  }
  if (target.haltedUntil && now < target.haltedUntil) return true;

  // Check if price deviated >= ±15% from circuit-breaker anchor
  const anchor = target.cbAnchorPrice || target.openPrice || target.price;
  const cbPct = ((target.price - anchor) / Math.max(1, anchor)) * 100;
  if (Math.abs(cbPct) >= CIRCUIT_BREAKER_THRESHOLD) {
    const isUp = cbPct > 0;
    target.haltedUntil = now + CIRCUIT_BREAKER_MS;
    target.haltReason = isUp ? '暴涨熔断' : '暴跌熔断';
    // Behind-the-scenes stealth price adjustment during the halt (pulls extreme spike/crash back 6%~11% + subtle jitter)
    const pullRatio = 0.06 + Math.random() * 0.05;
    const stealthMult = isUp ? (1 - pullRatio) : (1 + pullRatio);
    target.pendingResumePrice = Math.max(150, Math.round(target.price * stealthMult));
    marketNews.unshift({
      id: 'cb_halt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      type: isUp ? 'buff' : 'nerf',
      cat: target.sector || 'market',
      title: `🚨【${target.haltReason}】${label} 波动达 ${cbPct >= 0 ? '+' : ''}${cbPct.toFixed(1)}%，触发熔断停牌 2 分钟！`,
      time: now
    });
    if (marketNews.length > 6) marketNews.length = 6;
    return true;
  }
  return false;
}

function recalcSectorIndices(resetOpen = false) {
  const now = Date.now();
  for (const st of marketStocks) {
    st.kd = st.deaths > 0 ? +(st.kills / st.deaths).toFixed(2) : (st.kills > 0 ? st.kills : 1.0);
    st.marketCap = Math.round((st.totalShares || 1000000) * st.price);
    if (!resetOpen) checkCircuitBreaker(st, st.name);
    else { st.cbAnchorPrice = st.price; st.haltedUntil = 0; st.pendingResumePrice = null; }
    st.changePct = Math.round(((st.price - st.openPrice) / Math.max(1, st.openPrice)) * 1000) / 10;
  }
  for (const idx of Object.values(SECTOR_IDX_MAP)) {
    const members = marketStocks.filter(s => s.sector === idx.sector);
    if (!members.length) continue;
    // Only update live futures index if not currently halted by circuit breaker
    if (!(idx.haltedUntil && now < idx.haltedUntil)) {
      const avgPrice = Math.round(members.reduce((s, m) => s + m.price, 0) / members.length * 3.5);
      idx.price = Math.max(200, avgPrice);
    }
    if (resetOpen) {
      idx.openPrice = idx.price;
      idx.cbAnchorPrice = idx.price;
      idx.haltedUntil = 0;
      idx.pendingResumePrice = null;
    } else {
      checkCircuitBreaker(idx, idx.name);
    }
    const avgOpen = Math.round(members.reduce((s, m) => s + m.openPrice, 0) / members.length * 3.5);
    idx.openPrice = Math.max(200, avgOpen);
    idx.changePct = Math.round(((idx.price - idx.openPrice) / Math.max(1, idx.openPrice)) * 1000) / 10;
    idx.totalCirculation = members.reduce((s, m) => s + (m.circulation || 0), 0);
    const tKills = members.reduce((s, m) => s + (m.kills || 0), 0);
    const tDeaths = members.reduce((s, m) => s + (m.deaths || 0), 0);
    idx.avgKd = tDeaths > 0 ? +(tKills / tDeaths).toFixed(2) : 1.0;
  }
}
recalcSectorIndices(true);

function seedExchangeListings() {
  const countMap = new Map();
  for (let i = 0; i < exchangeListings.length; i++) {
    const id = exchangeListings[i].itemId;
    countMap.set(id, (countMap.get(id) || 0) + 1);
  }
  const now = Date.now();
  for (const it of Object.values(exchangeItems)) {
    const existingCount = countMap.get(it.id) || 0;
    const targetDepth = 4 + (it.id.length % 3); // 4~6 realistic layered sell orders per item
    if (existingCount < targetDepth) {
      const toAdd = targetDepth - existingCount;
      for (let k = 0; k < toAdd; k++) {
        const layer = (existingCount + k) / targetDepth;
        const mult = 0.94 + layer * 0.16 + (Math.random() - 0.5) * 0.025;
        const p = Math.max(100, Math.round(it.currentPrice * mult));
        exchangeListings.push({
          id: 'mkt_' + it.id + '_' + now + '_' + Math.random().toString(36).slice(2, 6),
          itemId: it.id,
          name: it.name,
          price: p,
          sellerUsername: null,
          sellerName: MARKET_SELLERS[Math.floor(Math.random() * MARKET_SELLERS.length)],
          createdAt: now
        });
      }
    }
  }
}

function triggerBalanceNewsEvent() {
  // Disabled: no fake buff/nerf patch news! Only real bank/circuit-breaker/player-column events appear in marketNews.
  return;
}
function _legacyUnusedBalanceNewsEvent() {
  const ev = BALANCE_EVENT_POOL[Math.floor(Math.random() * BALANCE_EVENT_POOL.length)];
  const affected = Object.values(exchangeItems).filter(it => ev.targetId ? it.id === ev.targetId : it.category === ev.cat);
  affected.forEach(it => {
    const shock = ev.delta * (0.85 + Math.random() * 0.3);
    adjustExchangePrice(it, shock, true);
    if (ev.type === 'buff') {
      const cheap = exchangeListings.filter(l => l.itemId === it.id && !l.sellerUsername).sort((a, b) => a.price - b.price).slice(0, 2);
      cheap.forEach(c => {
        const idx = exchangeListings.indexOf(c);
        if (idx !== -1) exchangeListings.splice(idx, 1);
      });
    } else {
      for (let k = 0; k < 2; k++) {
        exchangeListings.push({
          id: 'panic_' + it.id + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          itemId: it.id,
          name: it.name,
          price: Math.max(100, Math.round(it.currentPrice * (0.93 + k * 0.03))),
          sellerUsername: null,
          sellerName: MARKET_SELLERS[Math.floor(Math.random() * MARKET_SELLERS.length)],
          createdAt: Date.now()
        });
      }
    }
  });
  // Also shock matching sector stocks & K/D so individual stocks drive Sector Futures!
  const affectedStocks = marketStocks.filter(st => ev.targetId ? st.itemId === ev.targetId : st.sector === ev.cat);
  affectedStocks.forEach(st => {
    const shock = ev.delta * (0.85 + Math.random() * 0.3);
    st.price = Math.max(150, Math.round(st.price * (1 + shock)));
    if (ev.type === 'buff') {
      st.kills += 18 + Math.floor(Math.random() * 20);
      st.deaths += 6 + Math.floor(Math.random() * 8);
      st.circulation = Math.max(20, st.circulation - Math.floor(3 + Math.random() * 7));
    } else {
      st.kills += 6 + Math.floor(Math.random() * 8);
      st.deaths += 22 + Math.floor(Math.random() * 22);
      st.circulation += Math.floor(5 + Math.random() * 12);
    }
  });
  recalcSectorIndices();
  marketNews.unshift({
    id: 'news_' + Date.now(),
    type: ev.type,
    cat: ev.cat,
    title: ev.title,
    time: Date.now()
  });
  if (marketNews.length > 6) marketNews.length = 6;
}

seedExchangeListings();
triggerBalanceNewsEvent();
triggerBalanceNewsEvent();

function adjustExchangePrice(item, deltaRatio, newCandle = false) {
  const minBound = Math.max(100, Math.round(item.basePrice * 0.45));
  const maxBound = Math.round(item.basePrice * 3.0);
  const prev = item.currentPrice;
  item.currentPrice = Math.max(minBound, Math.min(maxBound, Math.round(item.currentPrice * (1 + deltaRatio))));
  if (!Array.isArray(item.candles) || !item.candles.length) {
    item.candles = [{ o: prev, h: Math.max(prev, item.currentPrice), l: Math.min(prev, item.currentPrice), c: item.currentPrice, t: Date.now() }];
    return;
  }
  if (newCandle) {
    const o = prev;
    const c = item.currentPrice;
    const h = Math.round(Math.max(o, c) * (1 + Math.random() * 0.014));
    const l = Math.max(50, Math.round(Math.min(o, c) * (1 - Math.random() * 0.014)));
    item.candles.push({ o, h, l, c, t: Date.now() });
    if (item.candles.length > 32) item.candles.shift();
  } else {
    const last = item.candles[item.candles.length - 1];
    last.c = item.currentPrice;
    if (item.currentPrice > last.h) last.h = item.currentPrice;
    if (item.currentPrice < last.l) last.l = item.currentPrice;
  }
}

function addServerMail(username, mail) {
  return mutateUser(username, rec => {
    if (rec.claimedMailIds?.includes(mail.id) || rec.saveData?.mailbox?.some(item => item?.id === mail.id)) return false;
    rec.saveData ||= {};
    const mailbox = Array.isArray(rec.saveData.mailbox) ? rec.saveData.mailbox : [];
    ledger.shift(rec, ledger.mailWorth(mail), relicPrice);
    rec.saveData.mailbox = [mail, ...mailbox].slice(0, 60);
  });
}

// 从存档里拿走一件能对上这个商品的东西，回传它的估值；没有就回传 null
function takeTradable(save, catItem) {
  const idOf = it => exchangeItems[it.gearId] ? it.gearId : exchangeItems[it.id] ? it.id : (Object.values(exchangeItems).find(x => x.name === it.name) || {}).id;
  const idx = Array.isArray(save.stash) ? save.stash.findIndex(it => it && !it.bound && idOf(it) === catItem.id) : -1;
  if (idx !== -1) return Math.max(0, Number(save.stash.splice(idx, 1)[0].value) || 0);
  const pack = catItem.ammoCount || 60;
  if (save.ammoStock && save.ammoStock[catItem.id] >= pack) { save.ammoStock[catItem.id] -= pack; return 0; }
  if (save.supplies && save.supplies[catItem.id] >= 1) { save.supplies[catItem.id] -= 1; return 0; }
  return null;
}

async function deliverExchangeSaleMail(listing, catItem) {
  if (!listing.sellerUsername) return;
  const fee = Math.round(listing.price * EXCHANGE_COMMISSION);
  const net = Math.max(1, listing.price - fee);
  await addServerMail(listing.sellerUsername, {
    id: 'mail_ex_' + listing.id,
    title: `📈 交易行售出结算：${catItem.name}`,
    body: `您挂单的【${catItem.name}】已以 ✦${listing.price.toLocaleString()} 成交！扣除 8% 交易行佣金（✦${fee.toLocaleString()}），实得 ✦${net.toLocaleString()} 断层币，请点击领取。`,
    from: '断层交易行',
    credits: net,
    diamonds: 0,
    claimed: false,
    createdAt: Date.now()
  });
}

async function deliverExchangeExpiredMail(listing, catItem) {
  if (!listing?.sellerUsername) return;
  const ci = catItem || { id: listing.itemId, name: listing.name || listing.itemId, icon: '📦', rarity: 'rare', currentPrice: listing.price || 1000, w: 1, h: 1 };
  const returnItem = {
    id: ci.id,
    name: ci.name,
    icon: ci.icon || '📦',
    rarity: ci.rarity || 'rare',
    value: ci.currentPrice || listing.price || 1000,
    gearType: ci.gearType || null,
    gearId: ci.gearId || null,
    ammoCount: ci.ammoCount || 0,
    attSlot: ci.attSlot || null,
    attId: ci.attId || null,
    w: ci.w || 1,
    h: ci.h || 1,
    firVerified: true
  };
  await addServerMail(listing.sellerUsername, {
    id: 'mail_ex_exp_' + listing.id,
    title: `⏳ 交易行挂单过期退回：${ci.name}`,
    body: `您挂单的【${ci.name}】（挂单价 ✦${(listing.price || 0).toLocaleString()} · 时长 ${listing.durationHours || 24} 小时）已到期未售出，系统已自动将物品退回您的邮箱附件，请点击领取入库。`,
    from: '断层交易行',
    credits: 0,
    diamonds: 0,
    item: returnItem,
    claimed: false,
    createdAt: Date.now()
  });
}

function sweepExpiredExchangeListings() {
  const now = Date.now();
  let swept = 0;
  for (let i = exchangeListings.length - 1; i >= 0; i--) {
    const l = exchangeListings[i];
    if (l && l.expiresAt && now >= l.expiresAt) {
      exchangeListings.splice(i, 1);
      if (l.sellerUsername) {
        deliverExchangeExpiredMail(l, exchangeItems[l.itemId]).catch(error => {
          console.error('[Exchange expiry mail]', error.message);
          if (error.status !== 404) exchangeListings.push(l);
        });
      }
      swept++;
    }
  }
  if (swept > 0) seedExchangeListings();
}

// Periodic organic market K-line tick (every 20s) — Player listings ONLY execute when a real buyer buys them!
let simTickCount = 0;
setInterval(() => {
  simTickCount++;
  sweepExpiredExchangeListings();
  // 24-Hour Daily Trading Cycle Refresh (resets daily reference open & refreshes orderbook)
  if (Date.now() - exchangeCycleStart >= EXCHANGE_CYCLE_MS) {
    exchangeCycleStart = Date.now();
    for (const it of Object.values(exchangeItems)) {
      it.basePrice = it.currentPrice;
    }
    for (const st of marketStocks) {
      st.openPrice = st.price;
    }
    recalcSectorIndices(true);
    for (let i = exchangeListings.length - 1; i >= 0; i--) {
      if (!exchangeListings[i].sellerUsername) exchangeListings.splice(i, 1);
    }
    triggerBalanceNewsEvent();
  }
  // Realistic market simulation: organic trading volume, K/D telemetry, circulation & stock->futures linkage
  const simNow = Date.now();
  for (const st of marketStocks) {
    if (st.haltedUntil && simNow < st.haltedUntil) {
      // Behind-the-scenes stealth price adjustment while halted (hidden from live price until resume!)
      if (st.pendingResumePrice != null) {
        st.pendingResumePrice = Math.max(150, Math.round(st.pendingResumePrice * (1 + (Math.random() - 0.5) * 0.015)));
      }
      continue;
    }
    if (st.sector !== 'loot') {
      const kAdd = Math.floor(Math.random() * 7);
      const dAdd = Math.floor(Math.random() * 6);
      st.kills += kAdd;
      st.deaths += dAdd;
    }
    const circDelta = Math.floor((Math.random() - 0.5) * 6);
    st.circulation = Math.max(18, Math.min(600, st.circulation + circDelta));
    const curKd = st.deaths > 0 ? st.kills / st.deaths : 1.08;
    // Large-cap smooth institutional volatility (±0.15%~±0.45% per tick) scaled inversely by totalShares
    const capDamp = 1000000 / Math.max(600000, st.totalShares || 1000000);
    const kdEffect = Math.max(-0.0025, Math.min(0.0025, (curKd - 1.08) * 0.0028));
    const scarcityEffect = st.circulation < 80 ? 0.0012 : (st.circulation > 280 ? -0.001 : 0);
    const meanRev = -((st.price - st.openPrice) / Math.max(1, st.openPrice)) * 0.055;
    const stDrift = ((Math.random() - 0.5) * 0.0065 + kdEffect + scarcityEffect + meanRev) * capDamp;
    st.price = Math.max(150, Math.min(Math.round(st.openPrice * 1.8), Math.round(st.price * (1 + stDrift))));
  }
  // Simulate Bank liquidity health, bankruptcy -> rebirth of brand-new competing bank, AND bank M&A (always keeping >= 3-4 competing banks!)
  for (let bi = marketBanks.length - 1; bi >= 0; bi--) {
    const bk = marketBanks[bi];
    const bkStkIdx = marketStocks.findIndex(s => s.id === bk.stockId);
    const bkStk = bkStkIdx >= 0 ? marketStocks[bkStkIdx] : null;
    if (bk.status === 'bankrupt' || bk.status === 'merged') {
      if (simNow >= (bk.replaceAt || 0)) {
        const wasMerged = bk.status === 'merged';
        marketBanks.splice(bi, 1);
        if (bkStkIdx >= 0) marketStocks.splice(bkStkIdx, 1);
        spawnChallengerBank(simNow, wasMerged ? '为防止行业垄断，' : `${bk.name} 倒闭清算完毕，`);
      }
      continue;
    }
    const riskFactor = bk.ratePerMin * 460;
    const hDelta = (Math.random() - 0.525) * riskFactor * 1.45 + (bk.baseHealth - bk.health) * 0.014;
    bk.health = Math.max(0, Math.min(100, +(bk.health + hDelta).toFixed(1)));
    if (bkStk) bkStk.circulation = Math.round(bk.health);
    if (bk.health <= 0) {
      bk.status = 'bankrupt';
      bk.replaceAt = simNow + 45 * 1000;
      if (bkStk) bkStk.price = Math.max(80, Math.round(bkStk.price * 0.42));
      marketNews.unshift({
        id: 'bk_fail_' + simNow + '_' + bi, type: 'nerf', cat: 'bank',
        title: `💥【银行倒闭公告】${bk.name} 突发流动性挤兑宣布破产！该行股票暴跌并触发10%存款保险清算，稍后将有全新竞争银行入场！`, time: simNow
      });
      if (marketNews.length > 6) marketNews.length = 6;
    }
  }
  // Bank Mergers & Acquisitions: strong bank absorbs a distressed rival while keeping >= 3 competing banks active!
  const activeBanks = marketBanks.filter(b => b.status === 'active');
  if (activeBanks.length >= 3) {
    const acquirer = activeBanks.find(b => b.health >= 78);
    const target = activeBanks.find(b => b.id !== (acquirer && acquirer.id) && b.health <= 36);
    if (acquirer && target && Math.random() < 0.045) {
      target.status = 'merged';
      target.mergedInto = acquirer.id;
      target.mergedIntoName = acquirer.name;
      target.replaceAt = simNow + 30 * 1000;
      acquirer.mergedCount = (acquirer.mergedCount || 0) + 1;
      acquirer.baseHealth = Math.min(96, acquirer.baseHealth + 2);
      const acqStk = marketStocks.find(s => s.id === acquirer.stockId);
      const tgtStk = marketStocks.find(s => s.id === target.stockId);
      if (acqStk) {
        acqStk.totalShares = Math.round((acqStk.totalShares || 1200000) * 1.15);
        acqStk.price = Math.round(acqStk.price * (1.09 + Math.random() * 0.06));
        acqStk.marketCap = acqStk.totalShares * acqStk.price;
      }
      if (tgtStk) tgtStk.price = Math.max(100, Math.round(tgtStk.price * 0.78));
      marketNews.unshift({
        id: 'bk_ma_' + simNow, type: 'buff', cat: 'bank',
        title: `🤝【银行吞并公告】${acquirer.name} 正式吞并濒危的 ${target.name}（累计吞并 ${acquirer.mergedCount} 家）！原储户存款自动转入 ${acquirer.name}，新竞争银行即将获批入场！`, time: simNow
      });
      if (marketNews.length > 6) marketNews.length = 6;
    }
  }
  // Anti-monopoly guarantee: always maintain at least 3 active competing banks on the market
  while (marketBanks.filter(b => b.status === 'active').length < 3 && marketBanks.length < 5) {
    spawnChallengerBank(simNow, '反垄断竞争保障启动，');
  }
  recalcSectorIndices();
  for (const it of Object.values(exchangeItems)) {
    const dev = (it.currentPrice - it.basePrice) / Math.max(1, it.basePrice);
    const meanRevert = -dev * 0.06;
    const drift = (Math.random() - 0.5) * 0.009 + meanRevert;
    adjustExchangePrice(it, drift, true);
    if (Math.random() < 0.35) {
      const npcIdx = exchangeListings.findIndex(l => l.itemId === it.id && !l.sellerUsername);
      if (npcIdx !== -1) exchangeListings.splice(npcIdx, 1);
    }
  }
  // Real-time continuous market tick (every 2 seconds, no 15s wait!)
  if (simTickCount % 30 === 0) triggerBalanceNewsEvent();
  seedExchangeListings();
}, 2000);

function metadataOf(rec) {
  const { saveData, rev, writeId, claimedMailIds, clearedMailIds, lastSaveId, ledger: _ledger, ...metadata } = rec || {};
  return structuredClone(metadata);
}

function cacheUser(username, rec) {
  if (rec) {
    usersDb[username] = structuredClone(rec);
    userMetadata.set(username, metadataOf(rec));
    if (!cloudUsersUrl) localCommittedUsers.set(username, rec);
  } else {
    delete usersDb[username];
    userMetadata.delete(username);
    localCommittedUsers.delete(username);
  }
  return rec;
}

function withUserWrite(username, operation) {
  const pending = (userWrites.get(username) || Promise.resolve()).catch(() => {}).then(operation);
  userWrites.set(username, pending);
  return pending.finally(() => {
    if (userWrites.get(username) === pending) userWrites.delete(username);
  });
}

function userUrl(username) {
  const filter = 'eq.' + username;
  return new URL(cloudUsersUrl + '?' + new URLSearchParams({ username: filter }));
}

class UserStoreError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function cloudUserRequest(url, method = 'GET', body) {
  try {
    const response = await fetch(url, {
      method,
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10000)
    });
    if (response.status === 409) return null;
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('Unexpected user store response');
    lastSupabaseError = '';
    return rows;
  } catch (error) {
    lastSupabaseError = error.message;
    throw new UserStoreError(503, '云端存档暂时无法连接，请稍后重试。');
  }
}

async function readUser(username) {
  if (!cloudUsersUrl) return localCommittedUsers.get(username) || null;
  const url = userUrl(username);
  url.searchParams.set('select', 'payload');
  const rows = await cloudUserRequest(url);
  return rows?.[0]?.payload || null;
}

function validBaseRev(rev) {
  return Number.isSafeInteger(rev) && rev >= 0;
}

function userRev(rec) {
  return validBaseRev(rec.rev) ? rec.rev : 0;
}

function saveEnvelope(rec) {
  let saveData = rec.saveData ?? null;
  // 很早以前兑换过管理码的存档没有权限标记，按指纹认出来补上，网页里就不用写码
  if (saveData && !saveData.gmBackendUnlocked && Array.isArray(saveData.redeemedCodes) &&
    saveData.redeemedCodes.some(c => ['gm_backend', 'dev_unlock_all'].includes(REDEEM_REWARDS[redeemKey(String(c))]?.type))) {
    saveData = { ...saveData, gmBackendUnlocked: true };
  }
  return { rev: userRev(rec), nickname: rec.nickname, saveData };
}

function sendSaveConflict(res, rec) {
  return sendJson(res, 409, { ok: false, code: 'SAVE_CONFLICT', ...saveEnvelope(rec) });
}

function requireCurrentSession(rec, token) {
  if (rec.authToken !== token) throw new UserStoreError(401, '登录已过期，请重新登录。');
}

// The row write ID covers metadata-only changes that leave the save revision unchanged.
async function writeUser(username, current, next, targetUsername = username) {
  if (!cloudUsersUrl) return true;
  if (!current) {
    const rows = await cloudUserRequest(cloudUsersUrl, 'POST', { username, payload: next });
    return !!rows?.length;
  }
  const url = userUrl(username);
  url.searchParams.set('payload->>rev', current.rev == null ? 'is.null' : 'eq.' + current.rev);
  url.searchParams.set('payload->>writeId', current.writeId == null ? 'is.null' : 'eq.' + current.writeId);
  url.searchParams.set('select', 'username');
  const body = targetUsername === username ? { payload: next } : { username: targetUsername, payload: next };
  const rows = await cloudUserRequest(url, next ? 'PATCH' : 'DELETE', next ? body : undefined);
  if (rows === null && targetUsername !== username) throw new UserStoreError(409, '新登录账号已存在。');
  return !!rows?.length;
}

function mutateUser(username, update, options = {}) {
  const { baseRev, saveWrite = false, token, targetUsername = username, remove = false, saveId } = options;
  return withUserWrite(username, async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await readUser(username);
      if (!current) throw new UserStoreError(token ? 401 : 404, '账号不存在或登录已过期。');
      if (token) requireCurrentSession(current, token);
      if (saveId && current.lastSaveId === saveId) return { rec: cacheUser(username, current) };
      if (baseRev !== undefined && baseRev !== userRev(current)) {
        cacheUser(username, current);
        return { conflict: true, rec: current };
      }
      const next = remove ? null : structuredClone(current);
      if (update(next, current) === false) return { rec: cacheUser(username, current) };
      if (next) {
        if (saveWrite || !isDeepStrictEqual(next.saveData, current.saveData)) next.rev = userRev(current) + 1;
        next.writeId = crypto.randomUUID();
        if (saveWrite) next.lastSaveId = saveId;
        else if (next.rev !== current.rev) delete next.lastSaveId;
      }
      if (!await writeUser(username, current, next, targetUsername)) continue;
      if (targetUsername !== username) cacheUser(username, null);
      cacheUser(targetUsername, next);
      if (!await persistLocalUsers() && !cloudUsersUrl) {
        if (targetUsername !== username) cacheUser(targetUsername, null);
        cacheUser(username, current);
        throw new UserStoreError(503, '本机存档暂时无法写入，请稍后重试。');
      }
      return { rec: next };
    }
    throw new UserStoreError(503, '存档正在更新，请稍后重试。');
  });
}

function insertUser(username, rec) {
  return withUserWrite(username, async () => {
    if (usersDb[username] || !await writeUser(username, null, rec)) return false;
    cacheUser(username, rec);
    if (!await persistLocalUsers() && !cloudUsersUrl) {
      cacheUser(username, null);
      throw new UserStoreError(503, '本机存档暂时无法写入，请稍后重试。');
    }
    return true;
  });
}

function persistUsers(username) {
  if (!usersDb[username]) return Promise.resolve();
  const before = userMetadata.get(username) || {};
  const metadata = metadataOf(usersDb[username]);
  const fields = Object.keys(metadata).filter(key => !isDeepStrictEqual(metadata[key], before[key]));
  if (!fields.length) return Promise.resolve();
  userMetadata.set(username, metadata);
  return mutateUser(username, rec => {
    for (const key of fields) {
      const value = metadata[key];
      if (Array.isArray(value) && Array.isArray(rec[key])) {
        const previous = Array.isArray(before[key]) ? before[key] : [];
        const removed = previous.filter(item => !value.some(kept => isDeepStrictEqual(item, kept)));
        const added = value.filter(item => !previous.some(old => isDeepStrictEqual(item, old)));
        rec[key] = rec[key].filter(item => !removed.some(old => isDeepStrictEqual(item, old)));
        for (const item of added) {
          if (!rec[key].some(old => isDeepStrictEqual(item, old))) rec[key].push(item);
        }
      } else {
        rec[key] = value;
      }
    }
  }).catch(error => console.error('[User metadata]', error.message));
}

function mergeSaveMailbox(rec, incomingMailbox, clearedIds) {
  const existing = Array.isArray(rec.saveData?.mailbox) ? rec.saveData.mailbox : [];
  const incoming = Array.isArray(incomingMailbox) ? incomingMailbox : [];
  const claimed = new Set(rec.claimedMailIds || []);
  const requestedClear = new Set(Array.isArray(clearedIds) ? clearedIds : []);
  const cleared = new Set(rec.clearedMailIds || []);
  for (const mail of existing) {
    if (!mail?.id || !requestedClear.has(mail.id)) continue;
    claimed.add(mail.id);
    cleared.add(mail.id);
  }
  const mailbox = new Map();
  for (const mail of [...incoming, ...existing]) {
    if (mail && typeof mail.id === 'string' && mail.id && mail.claimed) claimed.add(mail.id);
  }
  for (const mail of incoming) {
    if (!mail || typeof mail.id !== 'string' || !mail.id || cleared.has(mail.id) || mailbox.has(mail.id)) continue;
    mailbox.set(mail.id, { ...mail, claimed: claimed.has(mail.id) });
  }
  const unreadServerMail = existing.filter(mail => mail?.id && !mailbox.has(mail.id) && !claimed.has(mail.id));
  rec.claimedMailIds = [...claimed].slice(-200);
  rec.clearedMailIds = [...cleared].slice(-200);
  return [...new Map(unreadServerMail.map(mail => [mail.id, mail])).values(), ...mailbox.values()].slice(0, 60);
}

function hashPass(password, salt) {
  return crypto.scryptSync(String(password), salt, 32).toString('hex');
}

function readJsonBody(req) {
  return new Promise(resolve => {
    let body = '';
    req.setEncoding('utf8'); // never split a multi-byte (Chinese) character between chunks
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 512000) req.destroy();
    });
    req.on('end', () => {
      let parsed = null;
      try { parsed = JSON.parse(body || '{}'); } catch { }
      // "null", numbers and arrays are valid JSON but not a request body
      resolve(parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {});
    });
    req.on('error', () => resolve({}));
    req.on('close', () => resolve({})); // destroyed (too large) requests never emit 'end'
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-key, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(obj));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.apk': 'application/vnd.android.package-archive',
  '.dmg': 'application/x-apple-diskimage',
  '.zip': 'application/zip',
  '.exe': 'application/octet-stream',
  '.glb': 'model/gltf-binary'
};

function ensureAllUids() {
  let maxUid = 100000;
  Object.values(usersDb).forEach(u => {
    const n = Number(u && u.uid);
    if (n > maxUid) maxUid = n;
  });
  Object.entries(usersDb)
    .sort((a, b) => ((a[1] && a[1].createdAt) || 0) - ((b[1] && b[1].createdAt) || 0))
    .forEach(([, u]) => {
      if (u && !u.uid) {
        maxUid += 1;
        u.uid = maxUid;
      }
    });
  return maxUid;
}

function ensureUserUid(username) {
  const rec = usersDb[username];
  if (!rec) return null;
  if (!rec.uid) {
    ensureAllUids();
    persistUsers(username);
  }
  return rec.uid;
}

function reserveUserUid() {
  lastReservedUid = Math.max(lastReservedUid, ensureAllUids()) + 1;
  return lastReservedUid;
}

function normalizeUidQuery(q) {
  return String(q || '').trim().replace(/^uid\s*[:：#]?\s*/i, '').replace(/^#/, '').trim();
}

function isNicknameTaken(nick, excludeUsername = '') {
  const norm = String(nick || '').trim().toLowerCase();
  if (!norm) return true;
  const excl = String(excludeUsername || '').trim().toLowerCase();
  for (const [uname, u] of Object.entries(usersDb)) {
    if (!u || uname === excl) continue;
    const existingNick = String(u.nickname || '').trim().toLowerCase();
    if (existingNick && existingNick === norm) return true;
  }
  return false;
}

const RED_RELIC_IDS = ['skynet_matrix', 'star_heart', 'eclipse_crown', 'antimatter_orb', 'void_scepter', 'nebula_chalice', 'rift_tesseract'];

function ensureSocialFields(rec) {
  if (!rec || typeof rec !== 'object') return;
  if (!Array.isArray(rec.friends)) rec.friends = [];
  if (!Array.isArray(rec.friendRequestsIn)) rec.friendRequestsIn = [];
  if (!Array.isArray(rec.friendRequestsOut)) rec.friendRequestsOut = [];
  if (!Array.isArray(rec.hallInvites)) rec.hallInvites = [];
}

function getOnlineSocketsForUser(username) {
  const low = String(username || '').trim().toLowerCase();
  const list = [];
  for (const p of clients.values()) {
    if (p && p.authUsername === low && p.ws && p.ws.readyState === 1) {
      list.push(p);
    }
  }
  return list;
}

function getUserRedCount(rec) {
  const col = rec && rec.saveData && rec.saveData.lootCollection;
  if (!col || typeof col !== 'object') return 0;
  let cnt = 0;
  for (const id of RED_RELIC_IDS) {
    if (col[id] && Number(col[id].deposited) > 0) cnt++;
  }
  return cnt;
}

function summarizeUserCard(uname, rec, viewerRec = null) {
  ensureSafeUserNickname(uname, rec, true);
  ensureSocialFields(rec);
  const livePlayers = getOnlineSocketsForUser(uname);
  let inHallRoomId = '';
  for (const p of livePlayers) {
    if (p.roomId) {
      const r = rooms.get(p.roomId);
      if (r && r.mode === 'hall') { inHallRoomId = r.id; break; }
    }
  }
  let relation = 'none';
  if (viewerRec) {
    ensureSocialFields(viewerRec);
    if (viewerRec.friends.includes(uname)) relation = 'friend';
    else if (viewerRec.friendRequestsOut.includes(uname)) relation = 'out';
    else if (viewerRec.friendRequestsIn.includes(uname)) relation = 'in';
  }
  return {
    uid: ensureUserUid(uname),
    nickname: rec.nickname || uname,
    rankPoints: rankNum(rec.saveData?.stats?.rankPoints ?? rec.saveData?.rankPoints),
    redCount: getUserRedCount(rec),
    online: livePlayers.length > 0,
    inHallRoomId,
    relation
  };
}

function findUserByUidOrName(query) {
  ensureAllUids();
  const q = normalizeUidQuery(query);
  if (!q) return null;
  const num = Number(q);
  if (Number.isInteger(num) && num >= 1) {
    const hit = Object.entries(usersDb).find(([, u]) => u && Number(u.uid) === num);
    if (hit) return { username: hit[0], rec: hit[1] };
  }
  const low = q.toLowerCase();
  if (usersDb[low]) return { username: low, rec: usersDb[low] };
  const byNick = Object.entries(usersDb).find(([, u]) => u && u.nickname && String(u.nickname).trim().toLowerCase() === low);
  if (byNick) return { username: byNick[0], rec: byNick[1] };
  return null;
}

// Only these may be downloaded. server/ (user database, source), tools/, bundles etc. stay private.
const PUBLIC_DIRS = new Set(['css', 'js', 'icons', 'models', 'BigNaiWa']);
const PUBLIC_ASSET_SUBDIRS = new Set(['戰術胸掛美術']);
const PUBLIC_ASSET_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.css']);
const PUBLIC_ROOT_FILES = new Set([
  'index.html', 'admin.html', 'download.html', 'privacy.html', 'EclipseEcho_Client.html', '星蚀回响_直接玩.html',
  'sw.js', 'manifest.json', 'admin-manifest.json', 'version.json',
  'SectorZero.apk', '零号扇区.apk', '星蚀回响.apk', 'EclipseEcho_PC_Setup.zip', 'EclipseEcho_Mac.dmg'
]);

function isPublicPath(rel) {
  const parts = rel.split(/[\\/]+/);
  // No dotfiles / "..", and no Windows aliases (trailing dot or space, NTFS streams)
  if (parts.some(p => p.startsWith('.') || /[. ]$/.test(p) || p.includes(':') || p.includes('\0'))) return false;
  if (parts.length === 1) return PUBLIC_ROOT_FILES.has(parts[0]);
  if (parts[0] === 'assets') {
    const ext = path.extname(parts[parts.length - 1]).toLowerCase();
    return parts.length >= 3 && PUBLIC_ASSET_SUBDIRS.has(parts[1]) && PUBLIC_ASSET_EXTS.has(ext);
  }
  return PUBLIC_DIRS.has(parts[0]);
}

// Serve game static files + Account API + WebSocket on the same port
// 排位分可以是 0；只有没填才算 100
const rankNum = v => { const n = v == null || v === '' ? NaN : Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(99999, Math.round(n))) : 100; };

// 图片、模型的内容指纹：重新部署后文件时间会变、内容不变，指纹也就不变
const staticTags = new Map();
async function staticTag(file, stat) {
  const key = stat.mtimeMs + ':' + stat.size;
  const hit = staticTags.get(file);
  if (hit && hit.key === key) return hit.tag;
  const tag = '"' + crypto.createHash('sha1').update(await fs.promises.readFile(file)).digest('hex').slice(0, 20) + '"';
  staticTags.set(file, { key, tag });
  return tag;
}

const handleRequest = async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, x-admin-key, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
    });
    res.end();
    return;
  }

  const rawPath = (req.url || '/').split('?')[0];
  let urlPath = rawPath;
  try { urlPath = decodeURIComponent(rawPath); } catch { }
  if (urlPath === '/edge-ping') {
    sendJson(res, 200, { ok: true, node: 'render', ts: Date.now() });
    return;
  }
  if (urlPath === '/health') {
    await supabaseReadyPromise;
    sendJson(res, 200, {
      ok: true, rooms: rooms.size, players: clients.size,
      users: Object.keys(usersDb).length,
      supabaseConfigured: !!(SUPABASE_URL && SUPABASE_KEY),
      lastSupabaseError: lastSupabaseError || null
    });
    return;
  }

// ==================== UID & GM ADMIN HELPERS ====================
// Never fall back to a source-controlled admin credential. Admin routes stay
// unavailable until the deployment explicitly provides a secret.
const ADMIN_SECRET = String(process.env.ADMIN_SECRET || '').trim();
const ALL_WEAPON_IDS = ['ak47', 'm4a1', 'mp5', 'revolver357', 'm870', 'm24', 'vector', 'p90', 'scar', 'm249', 'frostlance', 'stormmaw', 'starfall', 'sunwheel', 'stygian'];

function getClientIp(req) {
  const edgeRealIp = String((req.headers && req.headers['x-eclipse-client-ip']) || '').trim();
  const cfIp = String((req.headers && req.headers['cf-connecting-ip']) || '').trim();
  const xff = String((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
  const realIp = String((req.headers && req.headers['x-real-ip']) || '').trim();
  const sockIp = String((req.socket && req.socket.remoteAddress) || '').trim();
  const raw = edgeRealIp || cfIp || xff || realIp || sockIp || 'unknown';
  return raw.replace(/^::ffff:/i, '');
}

function isValidAdminKey(req) {
  const provided = String((req.headers && req.headers['x-admin-key']) || '').trim();
  if (!provided || !ADMIN_SECRET) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(String(ADMIN_SECRET), 'utf8');
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function requireAdminKey(req, res, rejectMsg = 'GM 密钥错误，无权限访问。') {
  if (!ADMIN_SECRET) {
    sendJson(res, 503, { ok: false, message: '服务端尚未在 Render Environment 配置 ADMIN_SECRET 环境变量，请先前往 Render 后台添加 ADMIN_SECRET 后重试。' });
    return false;
  }
  if (!isValidAdminKey(req)) {
    sendJson(res, 403, { ok: false, message: rejectMsg });
    return false;
  }
  return true;
}

function kickUserSessions(username, reason, previousToken) {
  const low = String(username || '').trim().toLowerCase();
  const now = Date.now();
  for (const [k, v] of kickedTokens.entries()) {
    if (now - v.at > 24 * 3600 * 1000) kickedTokens.delete(k);
  }
  if (previousToken) kickedTokens.set(previousToken, { reason, at: now });
  for (const [tok, uname] of sessions.entries()) {
    if (uname === low) {
      kickedTokens.set(tok, { reason, at: now });
      sessions.delete(tok);
    }
  }
}

// ==================== ACCOUNT & CLOUD SAVE API ====================
  if (urlPath === '/api/register' && req.method === 'POST') {
    await supabaseReadyPromise;
    const body = await readJsonBody(req);
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '').trim();
    const nickname = cleanText(body.nickname || username).trim().slice(0, 14);
    if (!/^[a-z0-9_]{3,20}$/.test(username) || RESERVED_USERNAMES.has(username)) {
      return sendJson(res, 400, { ok: false, message: '账号需为 3~20 位英文字母、数字或下划线。' });
    }
    if (!nickname) {
      return sendJson(res, 400, { ok: false, message: '请输入有效的游戏内昵称。' });
    }
    if (isBlockedNickname(nickname) || isBlockedNickname(username)) {
      const reason = getNicknameBlockReason(nickname) || getNicknameBlockReason(username) || '该昵称或账号包含系统屏蔽词，请更换其他名称。';
      return sendJson(res, 400, { ok: false, message: reason });
    }
    if (password.length < 4) {
      return sendJson(res, 400, { ok: false, message: '密码至少需要 4 位字符。' });
    }
    if (!usersDb[username]) await fetchUserFromSupabase(username);
    if (usersDb[username]) {
      return sendJson(res, 409, { ok: false, message: '该账号已被注册，请直接登录或换一个账号名。' });
    }
    if (isNicknameTaken(nickname)) {
      return sendJson(res, 409, { ok: false, message: '该昵称已被其他玩家使用，请更换一个不重复的昵称。' });
    }
    const salt = crypto.randomBytes(12).toString('hex');
    const hash = hashPass(password, salt);
    const token = newSessionToken();
    const nextUid = reserveUserUid();
    const clientIp = getClientIp(req);
    const nowMs = Date.now();
    // Always start fresh on register (never inherit old saveData from another account!)
    const rec = {
      uid: nextUid,
      salt,
      hash,
      nickname,
      authToken: token,
      rev: 0,
      writeId: crypto.randomUUID(),
      saveData: null,
      friends: [],
      friendRequestsIn: [],
      friendRequestsOut: [],
      hallInvites: [],
      registerIp: clientIp,
      lastLoginIp: clientIp,
      createdAt: nowMs,
      lastLoginAt: nowMs
    };
    if (!await insertUser(username, rec)) {
      return sendJson(res, 409, { ok: false, message: '该账号已被注册，请直接登录或换一个账号名。' });
    }
    sessions.set(token, username);
    return sendJson(res, 200, { ok: true, token, username, uid: nextUid, ...saveEnvelope(rec) });
  }

  if (urlPath === '/api/login' && req.method === 'POST') {
    await supabaseReadyPromise;
    const body = await readJsonBody(req);
    let username = String(body.username || '').trim().toLowerCase();
    const rawPass = String(body.password || '');
    const trimPass = rawPass.trim();
    let rec = usersDb[username];
    if (!rec) rec = await fetchUserFromSupabase(username);
    // Fallback: allow logging in if user typed their in-game nickname instead of username
    if (!rec) {
      const byNick = Object.entries(usersDb).find(([, v]) => v && v.nickname && String(v.nickname).trim().toLowerCase() === username);
      if (byNick) { username = byNick[0]; rec = byNick[1]; }
    }
    if (!rec) {
      return sendJson(res, 401, { ok: false, message: '该账号尚未注册，请先切换「注册新账号」或检查账号拼写。' });
    }
    const { rec: updated } = await mutateUser(username, current => {
      const passOk = hashPass(rawPass, current.salt) === current.hash ||
        (trimPass !== rawPass && hashPass(trimPass, current.salt) === current.hash);
      if (!passOk) throw new UserStoreError(401, '密码错误，请检查大小写或是否多输入了空格。');
      if (!isCurrentToken(current.authToken)) current.authToken = newSessionToken();
      current.lastLoginIp = getClientIp(req);
      current.lastLoginAt = Date.now();
      current.uid ||= reserveUserUid();
      ensureSafeUserNickname(username, current, false);
    });
    sessions.set(updated.authToken, username);
    return sendJson(res, 200, { ok: true, token: updated.authToken, username, uid: updated.uid, ...saveEnvelope(updated) });
  }

  if (urlPath === '/api/rename' && req.method === 'POST') {
    await supabaseReadyPromise;
    const body = await readJsonBody(req);
    const uname = await resolveCloudSession(body.token);
    if (!uname) {
      return sendJson(res, 401, { ok: false, message: '请先登录后再修改全服唯一昵称。' });
    }
    const newNick = cleanText(body.nickname || '').trim().slice(0, 14);
    if (!newNick) {
      return sendJson(res, 400, { ok: false, message: '请输入有效的新昵称（1~14个字符）。' });
    }
    if (isBlockedNickname(newNick)) {
      return sendJson(res, 400, { ok: false, message: getNicknameBlockReason(newNick) || '该昵称包含系统屏蔽词，请更换其他昵称。' });
    }
    if (isNicknameTaken(newNick, uname)) {
      return sendJson(res, 409, { ok: false, message: '该昵称已被其他玩家使用，全服昵称不可重复！' });
    }
    const { conflict, rec } = await mutateUser(uname, current => {
      if (body.payment === 'card' || body.payment === 'diamonds') {
        if (body.payment === 'card' && (current.saveData?.renameCards || 0) >= 1) {
          current.saveData.renameCards -= 1;
        } else if (body.payment === 'diamonds' && (current.saveData?.diamonds || 0) >= RENAME_CARD_DIAMONDS) {
          current.saveData.diamonds -= RENAME_CARD_DIAMONDS;
        } else {
          throw new UserStoreError(400, '改名卡或蚀晶不足，请确认当前余额。');
        }
      }
      current.nickname = newNick;
      if (current.saveData) current.saveData.nickname = newNick;
    }, { token: body.token, baseRev: body.baseRev, saveWrite: true });
    if (conflict) return sendSaveConflict(res, rec);
    for (const p of getOnlineSocketsForUser(uname)) {
      p.name = newNick;
    }
    return sendJson(res, 200, { ok: true, nickname: newNick, rev: userRev(rec) });
  }

  if (urlPath === '/api/save' && req.method === 'POST') {
    await supabaseReadyPromise;
    const body = await readJsonBody(req);
    const uname = await resolveCloudSession(body.token);
    if (!uname) {
      const kick = kickedTokens.get(body.token);
      return sendJson(res, 401, { ok: false, kicked: !!kick, message: kick ? kick.reason : '登录已过期，请重新登录。' });
    }
    if (!body.saveData || typeof body.saveData !== 'object' || Array.isArray(body.saveData)) {
      return sendJson(res, 400, { ok: false, message: '存档格式无效。' });
    }
    const baseRev = validBaseRev(body.baseRev) ? body.baseRev : -1;
    const saveId = typeof body.saveId === 'string' && /^[\w-]{16,80}$/.test(body.saveId) ? body.saveId : undefined;
    const { conflict, rec } = await mutateUser(uname, current => {
      const save = structuredClone(body.saveData);
      delete save.rev;
      save.mailbox = mergeSaveMailbox(current, save.mailbox, save.clearedClaimedMailIds);
      delete save.clearedClaimedMailIds;
      save.nickname = current.nickname || uname;
      const previousCodes = Array.isArray(current.saveData?.redeemedCodes) ? current.saveData.redeemedCodes : [];
      const incomingCodes = Array.isArray(save.redeemedCodes) ? save.redeemedCodes : [];
      save.redeemedCodes = [...new Set([...previousCodes, ...incomingCodes])];
      if (save.weaponCustomNames && typeof save.weaponCustomNames === 'object') {
        save.weaponCustomNames = sanitizeWeaponCustomNames(save.weaponCustomNames);
      }
      ledger.settle(current, save, relicPrice);
      current.saveData = save;
    }, { token: body.token, baseRev, saveWrite: true, saveId });
    if (conflict) return sendSaveConflict(res, rec);
    return sendJson(res, 200, { ok: true, ...saveEnvelope(rec) });
  }

  if (urlPath === '/api/me' && req.method === 'GET') {
    await supabaseReadyPromise;
    const q = new URLSearchParams((req.url || '').split('?')[1] || '');
    const tok = q.get('token') || '';
    const uname = await resolveCloudSession(tok);
    if (!uname) {
      const kick = kickedTokens.get(tok);
      return sendJson(res, 401, { ok: false, kicked: !!kick, message: kick ? kick.reason : '登录已过期，请重新登录。' });
    }
    const curIp = getClientIp(req);
    const { rec } = await mutateUser(uname, current => {
      let changed = ensureSafeUserNickname(uname, current, false);
      if (!current.uid) {
        current.uid = reserveUserUid();
        changed = true;
      }
      if (curIp && curIp !== 'unknown' && current.lastLoginIp !== curIp) {
        current.lastLoginIp = curIp;
        current.lastLoginAt = Date.now();
        changed = true;
      }
      return changed;
    }, { token: tok });
    return sendJson(res, 200, { ok: true, username: uname, uid: rec.uid, ...saveEnvelope(rec) });
  }

  // ==================== FRIENDS SYSTEM & COLLECTION HALL INVITES ====================
  if (urlPath === '/api/friends/list' && req.method === 'GET') {
    await supabaseReadyPromise;
    const q = new URLSearchParams((req.url || '').split('?')[1] || '');
    const uname = resolveSession(q.get('token') || '');
    if (!uname || !usersDb[uname]) {
      return sendJson(res, 401, { ok: false, message: '请先登录后使用好友系统。' });
    }
    const me = usersDb[uname];
    ensureSocialFields(me);
    const friends = me.friends
      .filter(f => usersDb[f])
      .map(f => summarizeUserCard(f, usersDb[f], me))
      .sort((a, b) => (b.online - a.online) || (b.redCount - a.redCount));
    const incoming = me.friendRequestsIn
      .filter(f => usersDb[f])
      .map(f => summarizeUserCard(f, usersDb[f], me));
    const outgoing = me.friendRequestsOut
      .filter(f => usersDb[f])
      .map(f => summarizeUserCard(f, usersDb[f], me));
    const liveInvites = me.hallInvites.filter(inv => {
      if (!inv || !inv.roomId) return false;
      const r = rooms.get(inv.roomId);
      return !!(r && r.mode === 'hall');
    });
    if (liveInvites.length !== me.hallInvites.length) {
      me.hallInvites = liveInvites;
      persistUsers(uname);
    }
    return sendJson(res, 200, {
      ok: true,
      myUid: ensureUserUid(uname),
      myNickname: me.nickname || uname,
      friends,
      incoming,
      outgoing,
      hallInvites: liveInvites
    });
  }

  if (urlPath === '/api/friends/search' && req.method === 'GET') {
    await supabaseReadyPromise;
    const q = new URLSearchParams((req.url || '').split('?')[1] || '');
    const uname = resolveSession(q.get('token') || '');
    if (!uname || !usersDb[uname]) {
      return sendJson(res, 401, { ok: false, message: '请先登录后搜索玩家。' });
    }
    const rawQuery = String(q.get('q') || '').trim();
    const normUid = normalizeUidQuery(rawQuery);
    if (!rawQuery) return sendJson(res, 200, { ok: true, results: [] });
    ensureAllUids();
    const me = usersDb[uname];
    ensureSocialFields(me);
    const low = rawQuery.toLowerCase();
    const uidNum = Number(normUid);
    const results = [];
    for (const [targetUname, rec] of Object.entries(usersDb)) {
      if (!rec || targetUname === uname) continue;
      const nickLow = String(rec.nickname || '').trim().toLowerCase();
      const uidMatch = Number.isInteger(uidNum) && uidNum >= 1 && Number(rec.uid) === uidNum;
      const nameMatch = nickLow.includes(low) || targetUname === low;
      if (uidMatch || nameMatch) {
        results.push({ ...summarizeUserCard(targetUname, rec, me), _exact: uidMatch || nickLow === low });
      }
    }
    results.sort((a, b) => (b._exact - a._exact) || (b.online - a.online) || (b.redCount - a.redCount));
    return sendJson(res, 200, {
      ok: true,
      results: results.slice(0, 15).map(({ _exact, ...rest }) => rest)
    });
  }

  if (urlPath === '/api/friends/request' && req.method === 'POST') {
    await supabaseReadyPromise;
    const body = await readJsonBody(req);
    const uname = resolveSession(body.token);
    if (!uname || !usersDb[uname]) {
      return sendJson(res, 401, { ok: false, message: '请先登录后添加好友。' });
    }
    const hit = findUserByUidOrName(body.query || body.target || '');
    if (!hit || !hit.rec) {
      return sendJson(res, 404, { ok: false, message: '未找到该 UID 或昵称对应的玩家。' });
    }
    if (hit.username === uname) {
      return sendJson(res, 400, { ok: false, message: '不能添加自己为好友。' });
    }
    const me = usersDb[uname];
    const target = hit.rec;
    ensureSocialFields(me);
    ensureSocialFields(target);
    if (me.friends.includes(hit.username)) {
      return sendJson(res, 400, { ok: false, message: '你们已经是好友了！' });
    }
    if (me.friendRequestsIn.includes(hit.username)) {
      me.friendRequestsIn = me.friendRequestsIn.filter(x => x !== hit.username);
      target.friendRequestsOut = target.friendRequestsOut.filter(x => x !== uname);
      if (!me.friends.includes(hit.username)) me.friends.push(hit.username);
      if (!target.friends.includes(uname)) target.friends.push(uname);
      await persistUsers(uname);
      await persistUsers(hit.username);
      for (const p of getOnlineSocketsForUser(hit.username)) {
        send(p.ws, { type: 'friend_event', event: 'accepted', byUid: ensureUserUid(uname), byNickname: me.nickname || uname });
      }
      return sendJson(res, 200, { ok: true, autoAccepted: true, message: `已与「${target.nickname || hit.username}」互加为好友！` });
    }
    if (me.friendRequestsOut.includes(hit.username)) {
      return sendJson(res, 400, { ok: false, message: '已向对方发送过好友申请，请等待对方同意。' });
    }
    me.friendRequestsOut.push(hit.username);
    if (!target.friendRequestsIn.includes(uname)) target.friendRequestsIn.push(uname);
    await persistUsers(uname);
    await persistUsers(hit.username);
    for (const p of getOnlineSocketsForUser(hit.username)) {
      send(p.ws, { type: 'friend_event', event: 'request', fromUid: ensureUserUid(uname), fromNickname: me.nickname || uname });
    }
    return sendJson(res, 200, { ok: true, message: `已向「${target.nickname || hit.username}」(UID:${ensureUserUid(hit.username)}) 发送好友申请！` });
  }

  if (urlPath === '/api/friends/respond' && req.method === 'POST') {
    await supabaseReadyPromise;
    const body = await readJsonBody(req);
    const uname = resolveSession(body.token);
    if (!uname || !usersDb[uname]) {
      return sendJson(res, 401, { ok: false, message: '请先登录。' });
    }
    const hit = findUserByUidOrName(body.fromUid || body.target || '');
    if (!hit || !hit.rec) {
      return sendJson(res, 404, { ok: false, message: '申请方账号不存在。' });
    }
    const me = usersDb[uname];
    const sender = hit.rec;
    ensureSocialFields(me);
    ensureSocialFields(sender);
    me.friendRequestsIn = me.friendRequestsIn.filter(x => x !== hit.username);
    sender.friendRequestsOut = sender.friendRequestsOut.filter(x => x !== uname);
    const accept = body.action === 'accept';
    if (accept) {
      if (!me.friends.includes(hit.username)) me.friends.push(hit.username);
      if (!sender.friends.includes(uname)) sender.friends.push(uname);
      for (const p of getOnlineSocketsForUser(hit.username)) {
        send(p.ws, { type: 'friend_event', event: 'accepted', byUid: ensureUserUid(uname), byNickname: me.nickname || uname });
      }
    }
    await persistUsers(uname);
    await persistUsers(hit.username);
    return sendJson(res, 200, { ok: true, message: accept ? `已同意「${sender.nickname || hit.username}」的好友申请！` : '已拒绝该好友申请。' });
  }

  if (urlPath === '/api/friends/remove' && req.method === 'POST') {
    await supabaseReadyPromise;
    const body = await readJsonBody(req);
    const uname = resolveSession(body.token);
    if (!uname || !usersDb[uname]) {
      return sendJson(res, 401, { ok: false, message: '请先登录。' });
    }
    const hit = findUserByUidOrName(body.targetUid || body.target || '');
    if (!hit || !hit.rec) {
      return sendJson(res, 404, { ok: false, message: '好友不存在。' });
    }
    const me = usersDb[uname];
    const target = hit.rec;
    ensureSocialFields(me);
    ensureSocialFields(target);
    me.friends = me.friends.filter(x => x !== hit.username);
    target.friends = target.friends.filter(x => x !== uname);
    await persistUsers(uname);
    await persistUsers(hit.username);
    return sendJson(res, 200, { ok: true, message: `已解除与「${target.nickname || hit.username}」的好友关系。` });
  }

  if (urlPath === '/api/friends/invite-hall' && req.method === 'POST') {
    await supabaseReadyPromise;
    const body = await readJsonBody(req);
    const uname = resolveSession(body.token);
    if (!uname || !usersDb[uname]) {
      return sendJson(res, 401, { ok: false, message: '请先登录后再邀请好友参观收藏大厅。' });
    }
    const roomId = String(body.roomId || '').trim().toUpperCase();
    const room = rooms.get(roomId);
    if (!room || room.mode !== 'hall') {
      return sendJson(res, 404, { ok: false, message: '当前 3D 收藏大厅房间已关闭或不存在，请先进入自己的 3D 收藏大厅。' });
    }
    const hit = findUserByUidOrName(body.targetUid || body.target || '');
    if (!hit || !hit.rec) {
      return sendJson(res, 404, { ok: false, message: '未找到该好友账号。' });
    }
    const me = usersDb[uname];
    const target = hit.rec;
    ensureSocialFields(me);
    ensureSocialFields(target);
    if (!me.friends.includes(hit.username)) {
      return sendJson(res, 400, { ok: false, message: '只能邀请好友列表中的玩家参观，请先加为好友！' });
    }
    const invitePayload = {
      roomId: room.id,
      hostUid: ensureUserUid(uname),
      hostName: me.nickname || uname,
      redCount: getUserRedCount(me),
      totalRed: RED_RELIC_IDS.length,
      at: Date.now()
    };
    target.hallInvites = [invitePayload, ...target.hallInvites.filter(i => i && i.roomId !== room.id)].slice(0, 10);
    await persistUsers(hit.username);
    const targetSockets = getOnlineSocketsForUser(hit.username);
    for (const p of targetSockets) {
      send(p.ws, { type: 'hall_invite', ...invitePayload });
    }
    return sendJson(res, 200, {
      ok: true,
      onlineNotified: targetSockets.length > 0,
      message: targetSockets.length > 0
        ? `已向在线好友「${target.nickname || hit.username}」发送 3D 收藏大厅参观邀请！`
        : `已将 3D 收藏大厅邀请（房号 ${room.id}）留存给好友「${target.nickname || hit.username}」！`
    });
  }

  // ==================== GM ADMIN UID LOOKUP, ACCOUNT DIRECTORY & PASSWORD RESET ====================
  if (urlPath === '/api/admin/user' && req.method === 'GET') {
    await supabaseReadyPromise;
    if (!requireAdminKey(req, res, 'GM 密钥错误，无权限访问。')) return;
    const q = new URLSearchParams((req.url || '').split('?')[1] || '');
    const hit = findUserByUidOrName(q.get('uid') || '');
    if (!hit) return sendJson(res, 404, { ok: false, message: '未找到该 UID 或账号对应的玩家。' });
    const sd = hit.rec.saveData || {};
    return sendJson(res, 200, {
      ok: true,
      user: {
        uid: hit.rec.uid,
        username: hit.username,
        nickname: hit.rec.nickname || hit.username,
        registerIp: hit.rec.registerIp || '旧版未记录',
        lastLoginIp: hit.rec.lastLoginIp || '暂无记录',
        createdAt: Number(hit.rec.createdAt) || 0,
        lastLoginAt: Number(hit.rec.lastLoginAt) || 0,
        passwordProtected: true,
        credits: Number(sd.credits) || 0,
        diamonds: Number(sd.diamonds) || 0,
        weaponXpCards: Number(sd.weaponXpCards) || 0,
        ownedWeaponsCount: Array.isArray(sd.ownedWeapons) ? sd.ownedWeapons.length : 0,
        stashCount: Array.isArray(sd.stash) ? sd.stash.length : 0
      }
    });
  }

  if (urlPath === '/api/admin/users' && req.method === 'GET') {
    await supabaseReadyPromise;
    if (!requireAdminKey(req, res, 'GM 密钥错误，无权限访问。')) return;
    ensureAllUids();
    const q = new URLSearchParams((req.url || '').split('?')[1] || '');
    const filter = String(q.get('q') || '').trim().toLowerCase();
    const allEntries = Object.entries(usersDb);
    const list = allEntries
      .map(([uname, rec]) => {
        if (!rec) return null;
        const sd = rec.saveData || {};
        const career = sd.career || {};
        const row = {
          uid: Number(rec.uid) || 0,
          username: uname,
          nickname: rec.nickname || uname,
          registerIp: rec.registerIp || '旧版未记录',
          lastLoginIp: rec.lastLoginIp || '暂无记录',
          createdAt: Number(rec.createdAt) || 0,
          lastLoginAt: Number(rec.lastLoginAt) || 0,
          passwordStatus: 'scrypt_protected',
          credits: Number(sd.credits) || 0,
          diamonds: Number(sd.diamonds) || 0,
          ownedWeaponsCount: Array.isArray(sd.ownedWeapons) ? sd.ownedWeapons.length : 0,
          stashCount: Array.isArray(sd.stash) ? sd.stash.length : 0,
          extractions: Number(career.extractions) || 0,
          kills: Number(career.kills) || 0,
          overLimit: ledger.excess(rec) // 存档比正常对局多出来的资产，0 = 正常
        };
        if (filter) {
          const hay = `${row.uid} ${row.username} ${row.nickname} ${row.registerIp} ${row.lastLoginIp}`.toLowerCase();
          if (!hay.includes(filter)) return null;
        }
        return row;
      })
      .filter(Boolean)
      .sort((a, b) => (b.createdAt || b.uid) - (a.createdAt || a.uid));

    return sendJson(res, 200, {
      ok: true,
      stats: {
        totalUsers: allEntries.length,
        onlinePlayers: clients.size,
        activeRooms: rooms.size,
        supabaseConfigured: !!(SUPABASE_URL && SUPABASE_KEY),
        novice: [0, 1, 2].map(i => {
          const logs = allEntries.map(([, r]) => r?.saveData?.noviceLog?.[i]).filter(Boolean);
          return { raids: logs.length, out: logs.filter(x => x.ok).length };
        })
      },
      users: list
    });
  }

  if (urlPath === '/api/admin/reset-password' && req.method === 'POST') {
    await supabaseReadyPromise;
    if (!requireAdminKey(req, res, 'GM 密钥错误，拒绝重置密码。')) return;
    const body = await readJsonBody(req);
    const newPassword = String(body.newPassword || '').trim();
    if (newPassword.length < 4) {
      return sendJson(res, 400, { ok: false, message: '新密码至少需要 4 位字符。' });
    }
    const hit = findUserByUidOrName(body.uid || '');
    if (!hit) return sendJson(res, 404, { ok: false, message: '未找到该 UID 或账号对应的玩家。' });

    const salt = crypto.randomBytes(12).toString('hex');
    const hash = hashPass(newPassword, salt);
    let oldToken;
    const { rec } = await mutateUser(hit.username, current => {
      oldToken = current.authToken;
      current.salt = salt;
      current.hash = hash;
      current.authToken = newSessionToken();
    });
    kickUserSessions(hit.username, '⚠️ 管理员已重置您的登录密码，请使用新密码重新登录！', oldToken);

    return sendJson(res, 200, {
      ok: true,
      uid: rec.uid,
      username: hit.username,
      message: `已为 UID ${rec.uid}（${hit.username}）安全重置密码（scrypt 加密保存并失效旧会话）`
    });
  }

  if (urlPath === '/api/admin/rename' && req.method === 'POST') {
    await supabaseReadyPromise;
    if (!requireAdminKey(req, res, 'GM 密钥错误，拒绝修改昵称。')) return;
    const body = await readJsonBody(req);
    const newNickname = cleanText(body.newNickname || '').trim().slice(0, 14);
    if (!newNickname) {
      return sendJson(res, 400, { ok: false, message: '新昵称不能为空（1~14 个字符）。' });
    }
    if (isBlockedNickname(newNickname)) {
      return sendJson(res, 400, { ok: false, message: getNicknameBlockReason(newNickname) || '该昵称包含系统屏蔽词，禁止设置。' });
    }
    const hit = findUserByUidOrName(body.uid || '');
    if (!hit) return sendJson(res, 404, { ok: false, message: '未找到该 UID 或账号对应的玩家。' });
    if (isNicknameTaken(newNickname, hit.username)) {
      return sendJson(res, 409, { ok: false, message: '该昵称已被其他玩家使用，全服昵称不可重复！' });
    }

    let oldNickname;
    const { rec } = await mutateUser(hit.username, current => {
      oldNickname = current.nickname || hit.username;
      current.nickname = newNickname;
      if (current.saveData) current.saveData.nickname = newNickname;
    }, { saveWrite: true });
    for (const p of getOnlineSocketsForUser(hit.username)) {
      p.name = newNickname;
    }
    return sendJson(res, 200, {
      ok: true,
      uid: rec.uid,
      username: hit.username,
      oldNickname,
      nickname: newNickname,
      message: `已将 UID ${rec.uid}（${hit.username}）的昵称从「${oldNickname}」修改为「${newNickname}」`
    });
  }

  if (urlPath === '/api/admin/change-id' && req.method === 'POST') {
    await supabaseReadyPromise;
    if (!requireAdminKey(req, res, 'GM 密钥错误，拒绝修改 ID。')) return;
    const body = await readJsonBody(req);
    const hit = findUserByUidOrName(body.uid || '');
    if (!hit) return sendJson(res, 404, { ok: false, message: '未找到该 UID 或账号对应的玩家。' });

    const oldUsername = hit.username;
    const rec = hit.rec;
    const oldUid = Number(rec.uid) || ensureUserUid(oldUsername);

    const rawNewUid = body.newUid != null && String(body.newUid).trim() !== '' ? Number(String(body.newUid).trim()) : oldUid;
    if (!Number.isInteger(rawNewUid) || rawNewUid < 1 || rawNewUid > 999999999) {
      return sendJson(res, 400, { ok: false, message: '新 UID 必须为 1 ~ 999999999 之间的正整数。' });
    }

    const rawNewUsername = body.newUsername != null && String(body.newUsername).trim() !== ''
      ? String(body.newUsername).trim().toLowerCase()
      : oldUsername;
    if (rawNewUsername.length < 2 || rawNewUsername.length > 24 || /[\s<>"`]/.test(rawNewUsername) || RESERVED_USERNAMES.has(rawNewUsername)) {
      return sendJson(res, 400, { ok: false, message: '新登录账号需为 2~24 位不含空格的字符。' });
    }
    if (isBlockedNickname(rawNewUsername)) {
      return sendJson(res, 400, { ok: false, message: '该账号 ID 包含系统屏蔽词，禁止设置。' });
    }

    if (rawNewUid === oldUid && rawNewUsername === oldUsername) {
      return sendJson(res, 400, { ok: false, message: '新 UID 和新登录账号均未发生变化。' });
    }

    if (rawNewUid !== oldUid) {
      const uidConflict = Object.entries(usersDb).find(([uname, u]) => uname !== oldUsername && u && Number(u.uid) === rawNewUid);
      if (uidConflict) {
        return sendJson(res, 409, { ok: false, message: `UID ${rawNewUid} 已被账号「${uidConflict[0]}」占用！` });
      }
    }
    if (rawNewUsername !== oldUsername && usersDb[rawNewUsername]) {
      return sendJson(res, 409, { ok: false, message: `登录账号「${rawNewUsername}」已存在！` });
    }

    const parts = [];
    if (rawNewUid !== oldUid) parts.push(`UID：${oldUid} → ${rawNewUid}`);
    if (rawNewUsername !== oldUsername) parts.push(`登录账号：${oldUsername} → ${rawNewUsername}`);
    const kickReason = `⚠️ 管理员已修改您的账号 ID（${parts.join('，')}），为保证账号安全请使用新 ID 重新登录！`;

    let oldToken;
    await mutateUser(oldUsername, current => {
      oldToken = current.authToken;
      current.uid = rawNewUid;
      current.authToken = '';
    }, { targetUsername: rawNewUsername });
    kickUserSessions(oldUsername, kickReason, oldToken);

    return sendJson(res, 200, {
      ok: true,
      oldUid,
      uid: rawNewUid,
      oldUsername,
      username: rawNewUsername,
      message: `已修改 ID（${parts.join('，')}），并已通知该玩家下线重登！`
    });
  }

  if (urlPath === '/api/admin/grant' && req.method === 'POST') {
    await supabaseReadyPromise;
    if (!requireAdminKey(req, res, 'GM 密钥错误，拒绝发放。')) return;
    const body = await readJsonBody(req);
    const hit = findUserByUidOrName(body.uid || '');
    if (!hit) return sendJson(res, 404, { ok: false, message: '未找到该 UID 对应的玩家账号。' });

    const addCredits = Math.max(0, Math.round(Number(body.credits) || 0));
    const addDiamonds = Math.max(0, Math.round(Number(body.diamonds) || 0));
    const addXpCards = Math.max(0, Math.round(Number(body.weaponXpCards) || 0));
    const itemType = String(body.itemType || '').trim();
    const itemId = String(body.itemId || '').trim();
    const itemName = String(body.itemName || itemId || '').trim();

    let grantedParts;
    const { rec } = await mutateUser(hit.username, current => {
      current.saveData ||= {};
      const sd = current.saveData;
      ledger.ensure(current, relicPrice);
      const stashBefore = Array.isArray(sd.stash) ? sd.stash.length : 0;
      if (addCredits > 0) sd.credits = (Number(sd.credits) || 0) + addCredits;
      if (addDiamonds > 0) sd.diamonds = (Number(sd.diamonds) || 0) + addDiamonds;
      if (addXpCards > 0) sd.weaponXpCards = (Number(sd.weaponXpCards) || 0) + addXpCards;

      grantedParts = [];
      if (addCredits > 0) grantedParts.push(`✦ ${addCredits.toLocaleString()} 断层币`);
      if (addDiamonds > 0) grantedParts.push(`◈ ${addDiamonds.toLocaleString()} 蚀晶`);
      if (addXpCards > 0) grantedParts.push(`🎫 ${addXpCards} 张武器经验卡`);

      if (itemType && itemId) {
        if (itemType === 'weapon') {
          if (!Array.isArray(sd.ownedWeapons)) sd.ownedWeapons = [];
          if (!sd.ownedWeapons.includes(itemId)) sd.ownedWeapons.push(itemId);
          grantedParts.push(`🔫 武器：${itemName}`);
        } else if (itemType === 'skin') {
          if (!Array.isArray(sd.ownedSkins)) sd.ownedSkins = ['default'];
          if (!sd.ownedSkins.includes(itemId)) sd.ownedSkins.push(itemId);
          grantedParts.push(`🎨 枪皮：${itemName}`);
        } else if (itemType === 'knife') {
          if (!Array.isArray(sd.ownedKnives)) sd.ownedKnives = ['knife_default'];
          if (!sd.ownedKnives.includes(itemId)) sd.ownedKnives.push(itemId);
          grantedParts.push(`🗡️ 近战刀：${itemName}`);
        } else if (itemType === 'operator_skin') {
          if (!Array.isArray(sd.ownedOperatorSkins)) sd.ownedOperatorSkins = ['op_default'];
          if (!sd.ownedOperatorSkins.includes(itemId)) sd.ownedOperatorSkins.push(itemId);
          grantedParts.push(`🦾 行者涂装：${itemName}`);
        } else if (itemType === 'loot') {
          if (!Array.isArray(sd.stash)) sd.stash = [];
          const exItem = exchangeItems[itemId];
          sd.stash.push({
            id: itemId,
            name: itemName || (exItem && exItem.name) || itemId,
            icon: (exItem && exItem.icon) || '💎',
            rarity: (exItem && exItem.rarity) || 'gold',
            value: (exItem && exItem.basePrice) || 50000,
            w: (exItem && exItem.w) || 2,
            h: (exItem && exItem.h) || 2,
            uid: 'gm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)
          });
          grantedParts.push(`💎 仓库物品：${itemName}`);
        }
      }

      if (grantedParts.length === 0) {
        throw new UserStoreError(400, '请至少填写一项要发放的货币或物品！');
      }

      ledger.shift(current, addCredits + (Array.isArray(sd.stash) ? sd.stash.slice(stashBefore).reduce((n, it) => n + (Number(it.value) || 0), 0) : 0), relicPrice);
      if (!Array.isArray(sd.mailbox)) sd.mailbox = [];
      sd.mailbox.unshift({
        id: 'gm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title: String(body.title || '🎁 管理员定向补给发放').slice(0, 40),
        body: (String(body.message || '司令部已向你的 UID 定向发放专属补给，已直接入账！') + '\n发放内容：' + grantedParts.join('、')).slice(0, 260),
        at: Date.now(),
        claimed: true,
        rewards: {}
      });
      sd.mailbox = sd.mailbox.slice(0, 60);
    }, { saveWrite: true });
    const sd = rec.saveData;

    return sendJson(res, 200, {
      ok: true,
      message: `已成功向 UID ${rec.uid}（${rec.nickname || hit.username}）发放：${grantedParts.join('、')}！`,
      user: {
        uid: rec.uid,
        nickname: rec.nickname || hit.username,
        credits: Number(sd.credits) || 0,
        diamonds: Number(sd.diamonds) || 0,
        weaponXpCards: Number(sd.weaponXpCards) || 0
      }
    });
  }

  if (urlPath === '/api/delete_account' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const uname = await resolveCloudSession(body.token);
    if (!uname) return sendJson(res, 401, { ok: false, message: '登录已过期，请重新登录后再试。' });
    await mutateUser(uname, () => {}, { token: body.token, remove: true });
    sessions.delete(body.token);
    return sendJson(res, 200, { ok: true, message: '账号及所有云端存档已永久删除。' });
  }

  if (urlPath === '/api/redeem' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const uname = await resolveCloudSession(body.token);
    const code = String(body.code || '').trim();
    if (!code) return sendJson(res, 400, { ok: false, message: '请输入兑换码。' });
    const who = uname || getClientIp(req) || 'unknown';
    if (redeemBlocked(who, false)) return sendJson(res, 429, { ok: false, message: '输错太多次了，请 10 分钟后再试。' });
    const key = redeemKey(code), reward = Object.prototype.hasOwnProperty.call(REDEEM_REWARDS, key) ? REDEEM_REWARDS[key] : null;
    if (!reward) {
      redeemBlocked(who, true);
      return sendJson(res, 404, { ok: false, message: '无效的口令码，请检查大小写与符号。' });
    }
    if (!uname) {
      // 游客只能领普通礼包，每台设备一次由网页记
      if (!body.token && reward.type === 'gift') return sendJson(res, 200, { ok: true, reward });
      return sendJson(res, 401, { ok: false, message: '请先登录账号后再领取兑换码（每人限领一次）。' });
    }
    const { conflict, rec } = await mutateUser(uname, current => {
      const codes = Array.isArray(current.saveData?.redeemedCodes) ? current.saveData.redeemedCodes : [];
      if (codes.includes(code)) {
        throw new UserStoreError(409, '该兑换码已领取过，每人限领一次！');
      }
      // 奖励和兑换记录由网页一起写进存档；这里另记发过几次，删掉存档里的记录也不能一直领
      const tag = key.slice(0, 12), issued = current.redeemIssued || {};
      if ((issued[tag] || 0) >= 3) throw new UserStoreError(409, '该兑换码已领取过，每人限领一次！');
      current.redeemIssued = { ...issued, [tag]: (issued[tag] || 0) + 1 };
      if (body.prepareOnly === true) return;
      current.saveData ||= {};
      current.saveData.redeemedCodes = [...codes, code];
    }, { token: body.token, baseRev: body.baseRev, saveWrite: body.prepareOnly !== true });
    if (conflict) return sendSaveConflict(res, rec);
    return sendJson(res, 200, { ok: true, rev: userRev(rec), reward });
  }

  // ==================== REAL-TIME EXCHANGE & MAILBOX SYNC ====================
  if (urlPath === '/api/exchange' && req.method === 'GET') {
    sweepExpiredExchangeListings();
    seedExchangeListings(); // System automatically generates orders whenever any item has no active listings!
    const q = new URLSearchParams((req.url || '').split('?')[1] || '');
    const tok = q.get('token') || '';
    const reqUname = tok ? resolveSession(tok) : null;
    const listingsByItem = new Map();
    const myListings = [];
    for (let i = 0; i < exchangeListings.length; i++) {
      const l = exchangeListings[i];
      let arr = listingsByItem.get(l.itemId);
      if (!arr) { arr = []; listingsByItem.set(l.itemId, arr); }
      arr.push(l);
      if (reqUname && l.sellerUsername === reqUname) {
        myListings.push({
          id: l.id, itemId: l.itemId, name: l.name, price: l.price,
          durationHours: l.durationHours || 24,
          expiresAt: l.expiresAt || (l.createdAt + 24 * 3600 * 1000),
          createdAt: l.createdAt
        });
      }
    }
    const items = Object.values(exchangeItems).map(it => {
      const activeListings = (listingsByItem.get(it.id) || []).slice().sort((a, b) => a.price - b.price);
      const minPrice = Math.max(100, Math.round(it.currentPrice * 0.80));
      const maxPrice = Math.round(it.currentPrice * 1.25);
      const changePct = Math.round(((it.currentPrice - it.basePrice) / it.basePrice) * 1000) / 10;
      return {
        id: it.id, name: it.name, category: it.category, icon: it.icon, rarity: it.rarity,
        gearType: it.gearType || null, gearId: it.gearId || null,
        ammoCount: it.ammoCount || 0,
        attSlot: it.attSlot || null, attId: it.attId || null,
        w: it.w || 1, h: it.h || 1,
        basePrice: it.basePrice, currentPrice: it.currentPrice, minPrice, maxPrice, changePct,
        lowestPrice: activeListings.length ? activeListings[0].price : it.currentPrice,
        listingsCount: activeListings.length,
        topListings: activeListings.slice(0, 8),
        candles: (it.candles || []).slice(-26)
      };
    });
    recalcSectorIndices();
    return sendJson(res, 200, {
      ok: true,
      commissionRate: EXCHANGE_COMMISSION,
      cycleStart: exchangeCycleStart,
      cycleResetAt: exchangeCycleStart + EXCHANGE_CYCLE_MS,
      marketNews: marketNews.slice(0, 5),
      stocks: marketStocks,
      banks: marketBanks,
      sectorIndices: SECTOR_IDX_MAP,
      myListings,
      items
    });
  }

  // Real player match K/D telemetry feeds directly into weapon stock K/D & Sector Futures!
  if (urlPath === '/api/market/telemetry' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const wid = String(body.weaponId || '').trim();
    const k = Math.max(0, Math.min(50, parseInt(body.kills, 10) || 0));
    const d = Math.max(0, Math.min(50, parseInt(body.deaths, 10) || 0));
    const st = marketStocks.find(s => s.itemId === wid);
    if (st && (k > 0 || d > 0)) {
      st.kills += k;
      st.deaths += d;
      const kdDelta = (k - d * 1.1) * 0.0018;
      st.price = Math.max(150, Math.round(st.price * (1 + Math.max(-0.02, Math.min(0.02, kdDelta)))));
      recalcSectorIndices();
    }
    return sendJson(res, 200, { ok: true });
  }

  // ==================== DAILY TOP-3 EARNERS AFTERNOON COLUMN & INVESTMENT EXPERTS ====================
  if (!global.__dailyProfits) {
    global.__dailyProfits = {
      __proto__: null,
      'npc_whale_1': { nickname: '星蚀巨鲸_01', profit: 185000, updatedAt: Date.now() },
      'npc_whale_2': { nickname: '量化狙神_K', profit: 112000, updatedAt: Date.now() },
      'npc_whale_3': { nickname: '断层操盘手', profit: 68500, updatedAt: Date.now() }
    };
  }
  if (!global.__columnArticles) {
    global.__columnArticles = [
      {
        id: 'art_seed_1',
        author: '星蚀巨鲸_01',
        rankBadge: '🥇 今日收益 #1',
        sector: 'weapon',
        stance: 'bull',
        title: '午后复盘：高 K/D 枪械蓝筹股逢低吸筹，紧盯枪械期货多头波段！',
        content: '今天上午枪械板块大盘股本稳健，M4A1 与 M24 实战 K/D 持续走强，建议关注 2× 融资温和建仓，顺势把握午后波段行情。',
        createdAt: Date.now() - 1800000
      }
    ];
  }

  if (urlPath === '/api/market/profit' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const nick = cleanText(body.nickname || '匿名行者').trim().slice(0, 14) || '匿名行者';
    if (isBlockedNickname(nick)) {
      return sendJson(res, 400, { ok: false, message: getNicknameBlockReason(nick) || '收益榜昵称包含系统屏蔽词，请更换昵称。' });
    }
    const key = (body.token && resolveSession(body.token)) || ('nick_' + nick);
    let delta = Math.round(Number(body.delta) || 0);
    if (!Number.isFinite(delta)) return sendJson(res, 400, { ok: false, message: '收益数值无效。' });
    if (key.startsWith('nick_')) return sendJson(res, 200, { ok: true, profit: 0, guest: true }); // 游客的收益没法核对，不上榜
    const gates = global.__profitGates || (global.__profitGates = new Map()), gate = gates.get(key) || { room: 2e6, at: Date.now() };
    gate.room = Math.min(4e6, gate.room + (Date.now() - gate.at) / 60000 * 6e4);
    gate.at = Date.now();
    delta = Math.min(delta, Math.round(gate.room));
    gate.room -= Math.max(0, delta);
    gates.set(key, gate);
    if (!global.__dailyProfits[key]) global.__dailyProfits[key] = { nickname: nick, profit: 0, updatedAt: Date.now() };
    global.__dailyProfits[key].nickname = nick;
    global.__dailyProfits[key].profit += delta;
    global.__dailyProfits[key].updatedAt = Date.now();
    return sendJson(res, 200, { ok: true, profit: global.__dailyProfits[key].profit });
  }

  if (urlPath === '/api/market/column' && req.method === 'GET') {
    recalcSectorIndices();
    const sorted = Object.entries(global.__dailyProfits)
      .map(([k, v]) => ({ key: k, nickname: v.nickname, profit: v.profit }))
      .sort((a, b) => b.profit - a.profit);
    const top3 = sorted.slice(0, 3);
    // Compute Beijing Time (UTC+8) hour for afternoon column window (12:00 ~ 23:59)
    const bjHour = (new Date().getUTCHours() + 8) % 24;
    const isAfternoon = bjHour >= 12;

    // 4 Cyberpunk Investment Experts dynamically analyzing LIVE stocks, K/D & sector indices!
    const byGain = marketStocks.slice().sort((a, b) => (b.changePct || 0) - (a.changePct || 0));
    const hotStk = byGain[0] || marketStocks[0];
    const coldStk = byGain[byGain.length - 1] || marketStocks[0];
    const bestKd = marketStocks.filter(s => s.sector === 'weapon').sort((a, b) => (b.kd || 1) - (a.kd || 1))[0] || marketStocks[0];
    const wIdx = SECTOR_IDX_MAP.IDX_WEAPON;

    const experts = [
      {
        name: '星渊·零号',
        title: '🏛️ 价值研判师',
        color: '#ffd038',
        stance: '价值精选',
        comment: `【${bestKd.name}】当前实战 K/D 高达 ${bestKd.kd}、市值 ✦${((bestKd.marketCap || 0) / 1e8).toFixed(1)} 亿，基本面扎实，适合分批布局现货。`
      },
      {
        name: '寒潮·断层',
        title: '⚡ 宏观波段猎手',
        color: '#18ffa8',
        stance: '空头观察',
        comment: `【${coldStk.name}】今日回调 ${coldStk.changePct}%（存量 ${coldStk.circulation}${coldStk.unit}），若板块情绪继续走弱，可在枪械指数（✦${wIdx.price}）附近观察空单机会。`
      },
      {
        name: '霓虹·星轨',
        title: '🧠 成长与期权策略官',
        color: '#ff5ca8',
        stance: '期权策略',
        comment: `【${hotStk.name}】领涨全服（${hotStk.changePct >= 0 ? '+' : ''}${hotStk.changePct}%）！若看好午后延续突破，可关注虚值 3% 看涨期权博取高倍收益。`
      },
      {
        name: '曜影·九号',
        title: '🦅 趋势盘口操盘手',
        color: '#2cf4ff',
        stance: '盘口动量',
        comment: `盘口资金正围绕热门枪械与遗物板块轮动，结合 K/D 变化与全服存量节奏高抛低吸，效率更高。`
      }
    ];

    return sendJson(res, 200, {
      ok: true,
      bjHour,
      isAfternoon,
      top3,
      experts,
      articles: global.__columnArticles.slice(0, 12)
    });
  }

  if (urlPath === '/api/market/article' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const nick = String(body.nickname || '').trim().slice(0, 14) || '匿名行者';
    const title = String(body.title || '').trim().slice(0, 48);
    const content = String(body.content || '').trim().slice(0, 260);
    const sector = ['weapon', 'armor', 'attachment', 'backpack', 'loot'].includes(body.sector) ? body.sector : 'weapon';
    const stance = body.stance === 'bear' ? 'bear' : 'bull';
    if (!title || !content) return sendJson(res, 400, { ok: false, message: '请输入文章标题和正文观点！' });
    if (isBlockedNickname(nick)) {
      return sendJson(res, 400, { ok: false, message: getNicknameBlockReason(nick) || '发文作者昵称包含系统屏蔽词，请修改后再发布！' });
    }
    if (GameSensitiveWord.contains(title) || GameSensitiveWord.contains(content)) {
      return sendJson(res, 400, { ok: false, message: '文章标题或正文包含敏感词，请修改后再发布！' });
    }

    const bjHour = (new Date().getUTCHours() + 8) % 24;
    if (bjHour < 12) {
      return sendJson(res, 403, { ok: false, message: `午后专栏仅在每天下午 12:00 后开放发文（当前北京时间 ${bjHour}:00）！` });
    }
    const sorted = Object.entries(global.__dailyProfits)
      .map(([k, v]) => ({ key: k, nickname: v.nickname, profit: v.profit }))
      .sort((a, b) => b.profit - a.profit);
    const top3 = sorted.slice(0, 3);
    const rankIdx = top3.findIndex(x => x.nickname === nick);
    if (rankIdx === -1) {
      return sendJson(res, 403, { ok: false, message: '只有今日交易收益排名前 3 名的大佬，才有资格在下午发表全服财经专栏文章！' });
    }
    const badges = ['🥇 今日收益 #1', '🥈 今日收益 #2', '🥉 今日收益 #3'];
    const art = {
      id: 'art_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      author: nick,
      rankBadge: badges[rankIdx] || '🏆 Top 3',
      sector,
      stance,
      title,
      content,
      createdAt: Date.now()
    };
    global.__columnArticles.unshift(art);
    if (global.__columnArticles.length > 20) global.__columnArticles.length = 20;
    // Top-3 influencer article gently nudges market sentiment in that sector!
    const nudge = stance === 'bull' ? 0.022 : -0.022;
    marketStocks.filter(s => s.sector === sector).forEach(st => {
      st.price = Math.max(150, Math.round(st.price * (1 + nudge)));
    });
    recalcSectorIndices();
    return sendJson(res, 200, { ok: true, article: art });
  }

  if (urlPath === '/api/exchange/list' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const uname = body.token ? await resolveCloudSession(body.token) : null;
    if (!uname) {
      return sendJson(res, 401, { ok: false, message: '请先登录再使用交易行' });
    }
    const itemId = String(body.itemId || '').trim();
    const askPrice = Math.round(Number(body.price) || 0);
    const catItem = exchangeItems[itemId];
    if (!catItem) return sendJson(res, 400, { ok: false, message: '该物品暂不支持在交易行挂单。' });
    const minPrice = Math.max(100, Math.round(catItem.currentPrice * 0.80));
    const maxPrice = Math.round(catItem.currentPrice * 1.25);
    if (askPrice < minPrice || askPrice > maxPrice) {
      return sendJson(res, 400, {
        ok: false,
        message: `定价超出交易行保护区间！当前允许定价：✦${minPrice.toLocaleString()} ~ ✦${maxPrice.toLocaleString()}（实时均价的 80%~125%）`
      });
    }
    const synced = validBaseRev(body.baseRev); // 旧版网页不带版本号：只核对，不改它的存档
    const { conflict, rec: seller } = await mutateUser(uname, current => {
      const value = takeTradable(current.saveData ||= {}, catItem);
      if (value === null) throw new UserStoreError(409, `云端存档里没有【${catItem.name}】，请等存档同步完成再上架。`);
      if (ledger.excess(current) > 0) throw new UserStoreError(403, '这个存档的资产涨得比正常对局快太多，暂时不能上架，请联系管理员核对。');
      if (!synced) return false;
      ledger.shift(current, -value, relicPrice);
    }, { token: body.token, baseRev: synced ? body.baseRev : undefined, saveWrite: true });
    if (conflict) return sendSaveConflict(res, seller);
    const rawHours = Number(body.durationHours);
    const allowedHours = [6, 12, 24, 48, 72];
    const durationHours = allowedHours.includes(rawHours) ? rawHours : 24;
    const nowMs = Date.now();
    const listing = {
      id: 'ex_' + nowMs + '_' + Math.random().toString(36).slice(2, 6),
      itemId,
      name: catItem.name,
      price: askPrice,
      durationHours,
      expiresAt: nowMs + durationHours * 3600 * 1000,
      sellerUsername: uname || null,
      sellerName: cleanText(seller.nickname || '匿名行者').slice(0, 14),
      createdAt: nowMs
    };
    exchangeListings.push(listing);
    // Low undercut nudges market price down slowly
    if (askPrice <= catItem.currentPrice * 0.88) {
      adjustExchangePrice(catItem, -0.014);
    }
    const fee = Math.round(askPrice * EXCHANGE_COMMISSION);
    const net = askPrice - fee;
    return sendJson(res, 200, { ok: true, rev: userRev(seller), listing, fee, net, currentPrice: catItem.currentPrice });
  }

  if (urlPath === '/api/exchange/buy' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const itemId = String(body.itemId || '').trim();
    const listingId = body.listingId ? String(body.listingId) : null;
    const catItem = exchangeItems[itemId];
    if (!catItem) return sendJson(res, 400, { ok: false, message: '未找到该商品。' });
    const uname = body.token ? await resolveCloudSession(body.token) : null;
    if (body.token && !uname) return sendJson(res, 401, { ok: false, message: '登录已过期，请重新登录。' });

    let chosenIdx = -1;
    if (listingId) {
      chosenIdx = exchangeListings.findIndex(l => l.id === listingId && l.itemId === itemId);
    } else {
      let bestPrice = Infinity;
      exchangeListings.forEach((l, i) => {
        if (l.itemId === itemId && l.price < bestPrice && (uname || !l.sellerUsername)) { bestPrice = l.price; chosenIdx = i; }
      });
    }
    // 游客的余额只在浏览器里，服务器查不到
    if (!uname && exchangeListings[chosenIdx]?.sellerUsername) return sendJson(res, 401, { ok: false, message: '这是玩家的挂单，请先登录账号再购买。' });
    const askNow = chosenIdx !== -1 ? exchangeListings[chosenIdx].price : catItem.currentPrice;
    if (Number(body.maxPrice) > 0 && askNow > Number(body.maxPrice) * 1.05) return sendJson(res, 409, { ok: false, message: `价格已变成 ✦${askNow.toLocaleString()}，请刷新后再买。` });
    let buyerRev;
    const charge = async sign => {
      const { conflict, rec } = await mutateUser(uname, current => {
        if (sign > 0 && ledger.trustedCredits((ledger.ensure(current, relicPrice), current)) < askNow) throw new UserStoreError(402, '✦ 断层币不足（以云端存档为准）。');
        current.saveData.credits = (Number(current.saveData.credits) || 0) - sign * askNow;
        ledger.shift(current, sign * (itemWorth - askNow), relicPrice); // 东西随后由网页放进仓库
      }, { token: body.token, baseRev: sign > 0 && validBaseRev(body.baseRev) ? body.baseRev : undefined, saveWrite: true });
      if (conflict) return rec;
      buyerRev = userRev(rec);
    };
    const itemWorth = catItem.currentPrice;

    let paidPrice = catItem.currentPrice;
    if (chosenIdx !== -1) {
      const listing = exchangeListings.splice(chosenIdx, 1)[0];
      paidPrice = listing.price;
      try {
        const stale = uname && await charge(1);
        if (stale) {
          exchangeListings.push(listing);
          return sendSaveConflict(res, stale);
        }
        await deliverExchangeSaleMail(listing, catItem);
      } catch (error) {
        exchangeListings.push(listing);
        if (buyerRev !== undefined) await charge(-1);
        throw error;
      }
      // Gradually push price up if bought at/above market, or nudge down if bargain
      if (paidPrice >= catItem.currentPrice * 0.97) adjustExchangePrice(catItem, 0.022);
      else adjustExchangePrice(catItem, -0.012);
    } else {
      const stale = uname && await charge(1);
      if (stale) return sendSaveConflict(res, stale);
      // Buy directly from live exchange liquidity -> slowly pushes market price UP!
      adjustExchangePrice(catItem, 0.025);
    }
    seedExchangeListings(); // Immediately replenish system orders if the item's book just emptied!
    return sendJson(res, 200, {
      ok: true,
      ...(buyerRev !== undefined && { rev: buyerRev }),
      paidPrice,
      newPrice: catItem.currentPrice,
      item: {
        id: catItem.id, name: catItem.name, icon: catItem.icon, rarity: catItem.rarity,
        value: catItem.currentPrice, gearType: catItem.gearType || null, gearId: catItem.gearId || null,
        ammoCount: catItem.ammoCount || 0,
        attSlot: catItem.attSlot || null, attId: catItem.attId || null,
        w: catItem.w || 1, h: catItem.h || 1
      }
    });
  }

  if (urlPath === '/api/exchange/cancel' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const uname = body.token ? await resolveCloudSession(body.token) : null;
    const lid = String(body.listingId || '');
    // Owner only. Guest listings use the "ex_" prefix; system (NPC) listings can never be cancelled into free items.
    const idx = exchangeListings.findIndex(l => l.id === lid && !!uname && l.sellerUsername === uname);
    if (idx === -1) return sendJson(res, 404, { ok: false, message: '该挂单已被买走或不存在。' });
    const removed = exchangeListings.splice(idx, 1)[0];
    const ci = exchangeItems[removed.itemId];
    seedExchangeListings();
    if (ci) await mutateUser(uname, current => ledger.shift(current, ci.currentPrice || removed.price || 1000, relicPrice)).catch(() => {});
    const returnItem = ci ? {
      id: ci.id, name: ci.name, icon: ci.icon || '📦', rarity: ci.rarity || 'rare',
      value: ci.currentPrice || removed.price || 1000,
      gearType: ci.gearType || null, gearId: ci.gearId || null,
      ammoCount: ci.ammoCount || 0,
      attSlot: ci.attSlot || null, attId: ci.attId || null,
      w: ci.w || 1, h: ci.h || 1, firVerified: true
    } : null;
    return sendJson(res, 200, { ok: true, item: returnItem });
  }

  if (urlPath === '/api/mail' && req.method === 'GET') {
    sweepExpiredExchangeListings();
    const q = new URLSearchParams((req.url || '').split('?')[1] || '');
    const tok = q.get('token') || '';
    const uname = await resolveCloudSession(tok);
    if (!uname) {
      const kick = kickedTokens.get(tok);
      return sendJson(res, 401, { ok: false, kicked: !!kick, message: kick ? kick.reason : '登录已过期，请重新登录。' });
    }
    const { rec } = await mutateUser(uname, () => false, { token: tok });
    const mb = Array.isArray(rec.saveData?.mailbox) ? rec.saveData.mailbox : [];
    return sendJson(res, 200, { ok: true, rev: userRev(rec), mailbox: mb });
  }

  // ==================== NEW MULTI-BOARD GAME LEADERBOARD API (100% REAL PLAYERS + PER-WEAPON BOARDS!) ====================
  if (urlPath === '/api/leaderboard' && req.method === 'GET') {
    ensureAllUids();
    const weaponBoards = {};
    ALL_WEAPON_IDS.forEach(wid => { weaponBoards[wid] = []; });

    const rows = Object.entries(usersDb).map(([uname, u]) => {
      ensureSafeUserNickname(uname, u, true);
      const sd = u.saveData || {};
      const st = sd.stats || {};
      const rbm = st.rankByMode || {};
      const ms = st.modeStats || {};
      const extSt = ms.extraction || {};
      const arSt = ms.arena || {};
      const bmSt = ms.bomb || {};
      const brSt = ms.br || {};
      const stashVal = Array.isArray(sd.stash) ? sd.stash.reduce((s, it) => s + (Number(it && it.value) || 0), 0) : 0;
      const credits = Number(sd.credits) || 0;
      const wKills = sd.weaponKills || {};
      const wXp = sd.weaponXp || {};
      const wNames = sd.weaponCustomNames || {};
      const ok = (key, v) => ledger.seen(u, key, v); // 存档写多少不算，服务器认的才算

      // Populate REAL per-weapon leaderboard entries (ONLY real players with kills or XP on that gun!)
      ALL_WEAPON_IDS.forEach(wid => {
        const k = ok('wk.' + wid, Number(wKills[wid]) || 0);
        const xp = ok('wx.' + wid, Number(wXp[wid]) || 0);
        if (k > 0 || xp > 0) {
          const lv = Math.min(10, Math.floor(xp / 180) + 1);
          const score = Math.round(k * 18 + lv * 160 + xp * 0.6);
          weaponBoards[wid].push({
            uid: u.uid || 0,
            nickname: u.nickname || '行者',
            wid,
            customName: wNames[wid] ? GameSensitiveWord.replace(String(wNames[wid]).slice(0, 18), '*') : '',
            lv,
            kills: k,
            xp,
            score
          });
        }
      });

      return {
        uid: u.uid || 0,
        nickname: u.nickname || '行者',
        extRank: ok('rank.extraction', rankNum(rbm.extraction ?? st.rankPoints)),
        arenaRank: ok('rank.arena', rankNum(rbm.arena)),
        bombRank: ok('rank.bomb', rankNum(rbm.bomb)),
        brRank: ok('rank.br', rankNum(rbm.br)),
        extractions: ok('wins.extraction', Number(extSt.extractions != null ? extSt.extractions : st.extractions) || 0),
        extKills: ok('kills.extraction', Number(extSt.kills != null ? extSt.kills : st.kills) || 0),
        extMatches: ok('matches.extraction', Number(extSt.matches != null ? extSt.matches : st.raids) || 0),
        arenaWins: ok('wins.arena', Number(arSt.wins != null ? arSt.wins : st.arenaWins) || 0),
        arenaKills: ok('kills.arena', Number(arSt.kills) || 0),
        arenaMatches: ok('matches.arena', Number(arSt.matches) || 0),
        bombWins: ok('wins.bomb', Number(bmSt.wins) || 0),
        bombKills: ok('kills.bomb', Number(bmSt.kills) || 0),
        bombMatches: ok('matches.bomb', Number(bmSt.matches) || 0),
        brWins: ok('wins.br', Number(brSt.wins) || 0),
        brKills: ok('kills.br', Number(brSt.kills) || 0),
        brMatches: ok('matches.br', Number(brSt.matches) || 0),
        kills: ok('kills', Number(st.kills) || 0),
        netWorth: Math.max(0, Math.round(credits + stashVal - ledger.excess(u)))
      };
    });
    ALL_WEAPON_IDS.forEach(wid => {
      weaponBoards[wid].sort((a, b) => (b.score - a.score) || (b.kills - a.kills));
      weaponBoards[wid] = weaponBoards[wid].slice(0, 30);
    });
    const topExtract = rows.slice().sort((a, b) => (b.extRank - a.extRank) || (b.extractions - a.extractions) || (b.extKills - a.extKills)).slice(0, 30);
    const topArena = rows.slice().sort((a, b) => (b.arenaRank - a.arenaRank) || (b.arenaKills - a.arenaKills) || (b.arenaWins - a.arenaWins)).slice(0, 30);
    const topBomb = rows.slice().sort((a, b) => (b.bombRank - a.bombRank) || (b.bombWins - a.bombWins) || (b.bombKills - a.bombKills)).slice(0, 30);
    const topBr = rows.slice().sort((a, b) => (b.brRank - a.brRank) || (b.brWins - a.brWins) || (b.brKills - a.brKills)).slice(0, 30);
    const topKills = rows.slice().sort((a, b) => (b.kills - a.kills) || (b.extractions - a.extractions)).slice(0, 30);
    const topWealth = rows.slice().sort((a, b) => (b.netWorth - a.netWorth) || (b.extRank - a.extRank)).slice(0, 30);
    return sendJson(res, 200, {
      ok: true,
      totalPlayers: rows.length,
      updatedAt: Date.now(),
      extraction: topExtract,
      arena: topArena,
      bomb: topBomb,
      br: topBr,
      kills: topKills,
      wealth: topWealth,
      weaponBoards
    });
  }

  let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  if (rel === '零号扇区.apk' || rel === 'SectorZero.apk') {
    rel = fs.existsSync(path.resolve(GAME_ROOT, 'SectorZero.apk')) ? 'SectorZero.apk' : '零号扇区.apk';
  }
  const fullPath = path.resolve(GAME_ROOT, rel);
  if (!isPublicPath(rel) || !fullPath.startsWith(GAME_ROOT + path.sep) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const stat = fs.statSync(fullPath);
  const ext = path.extname(fullPath).toLowerCase();
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Access-Control-Allow-Origin': '*'
  };
  const isMedia = /^\.(png|jpe?g|webp|svg|ico|glb|mp3|ogg|wav|woff2?)$/.test(ext);
  if (isMedia) {
    headers.ETag = await staticTag(fullPath, stat);
    headers['Cache-Control'] = /[?&]v=/.test(req.url || '') ? 'public, max-age=2592000' : 'no-cache';
    if (String(req.headers['if-none-match'] || '').replace(/W\//g, '').split(/\s*,\s*/).includes(headers.ETag)) {
      delete headers['Content-Length'];
      res.writeHead(304, headers);
      return res.end();
    }
  }
  if (rel === 'version.json') headers['X-Eclipse-Server'] = '1'; // 供 js/net.js 判斷本機是否為遊戲伺服器
  if (ext === '.apk') {
    headers['Content-Disposition'] = 'attachment; filename="SectorZero.apk"';
    headers['Cache-Control'] = 'no-cache';
  } else if (ext === '.zip' || ext === '.dmg') {
    headers['Content-Disposition'] = `attachment; filename="${path.basename(fullPath)}"`;
    headers['Cache-Control'] = 'no-cache';
  }
  if (
    rel === 'version.json' ||
    rel === 'sw.js' ||
    ext === '.html' ||
    ((ext === '.js' || ext === '.css') && !(req.url || '').includes('?v='))
  ) {
    headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0';
    headers['Pragma'] = 'no-cache';
    headers['Expires'] = '0';
    headers['Surrogate-Control'] = 'no-store';
  } else if (ext === '.js' || ext === '.css') {
    headers['Cache-Control'] = 'public, max-age=86400';
  }
  res.writeHead(200, headers);
  fs.createReadStream(fullPath).on('error', () => res.destroy()).pipe(res);
};

// One bad request must never take the whole server (and every live match) down
const server = http.createServer((req, res) => {
  handleRequest(req, res).catch(error => {
    console.error('[HTTP]', req.method, (req.url || '').split('?')[0], error);
    if (!res.headersSent) {
      const expected = error instanceof UserStoreError;
      sendJson(res, expected ? error.status : 500, { ok: false, message: expected ? error.message : '服务器内部错误。' });
    }
    else res.destroy();
  });
});

const wss = new WebSocketServer({ server, perMessageDeflate: false, maxPayload: 1024 * 1024 });
wss.on('error', error => console.error('[WSS]', error.message));

const clients = new Map(); // ws -> playerObj
const rooms = new Map();   // roomId -> roomObj
const matchQueue = [];     // Real players waiting for real-player matchmaking (NO auto-bots!)

// 撤離四階難度白名單（需與 js/data.js EXTRACTION_DIFFICULTIES、cloudflare/worker.js 保持一致）
const EXTRACT_DIFFS = new Set(['stable', 'surge', 'overdrive', 'eclipse']);
function normExtractDiff(v) { return EXTRACT_DIFFS.has(v) ? v : 'stable'; }

function removeFromQueue(player) {
  const idx = matchQueue.indexOf(player);
  if (idx !== -1) matchQueue.splice(idx, 1);
}

function getQueueNeed(qMode, qMap, qSq) {
  if (qMode === 'duel') return 2;
  if (qMode === 'arena') return 8;
  if (qMode === 'bomb') return 10;
  if (qMode === 'br') return 8;
  const sc = MAP_SQUAD_COUNTS[qMap] || 3;
  const sq = Math.max(1, Math.min(4, Number(qSq) || 4));
  return sc * sq;
}

function tryMatchQueue() {
  // Group queued players: 4v4 / 5v5 / 1v1 do NOT split by squadSize!
  const groups = new Map();
  for (const p of matchQueue) {
    if (!p.ws || p.ws.readyState !== 1) continue;
    const key = p.queueMode === 'extraction'
      ? `${p.queueMode}|${p.queueMap}|${p.queueSquadSize}|${normExtractDiff(p.queueDiff)}`
      : `${p.queueMode}|${p.queueMap}|0`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  for (const [key, list] of groups.entries()) {
    const [qMode, qMap, qSq, qDiff] = key.split('|');
    const need = getQueueNeed(qMode, qMap, qSq);
    // Broadcast REAL queue count / required players (e.g. 1/8 for 4v4, 1/10 for 5v5, 1/2 for 1v1)
    list.forEach(p => send(p.ws, { type: 'queue_status', count: list.length, need }));
    const oldestWaitMs = list.length > 0 ? (Date.now() - Math.min(...list.map(p => p.queueJoinedAt || Date.now()))) : 0;
    const anyNoAi = list.some(p => p.queueNoAi);
    const maxRank = list.reduce((mx, p) => Math.max(mx, p.queueRank || 0), 0);
    const waitThresholdMs = anyNoAi ? 18000 : (maxRank >= 1800 ? 12000 : 6000);
    const minStartPlayers = anyNoAi ? 2 : 1;
    if (list.length >= need || (list.length >= minStartPlayers && oldestWaitMs >= waitThresholdMs)) {
      const batch = list.splice(0, Math.min(need, list.length));
      batch.forEach(p => removeFromQueue(p));
      const aiBackfill = !anyNoAi && (batch.length < need);
      const code = makeRoomCode();
      const brSq = Math.max(1, Math.min(4, Number(qSq) || 1));
      const squadSize = qMode === 'duel' ? 1 : (qMode === 'br' ? brSq : (qMode === 'arena' ? 4 : (qMode === 'bomb' ? 5 : (Number(qSq) || 4))));
      const squadCount = qMode === 'br' ? Math.ceil(16 / squadSize) : ((qMode === 'duel' || qMode === 'arena' || qMode === 'bomb') ? 2 : (MAP_SQUAD_COUNTS[qMap] || 3));
      const room = {
        id: code,
        name: `排位匹配 #${code}`,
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
      rooms.set(code, room);
      batch.forEach(p => joinRoom(p, room, false));
    }
  }
}

setInterval(() => {
  if (matchQueue.length > 0) tryMatchQueue();
}, 2000);

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? makeRoomCode() : code;
}

function send(ws, payload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room, payload, excludeWs = null) {
  const msg = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (p.ws !== excludeWs && p.ws.readyState === 1) {
      p.ws.send(msg);
    }
  }
}

// 需與 js/data.js MAPS、cloudflare/worker.js 保持一致（缺項會把撤離排隊強制改成 cargo_bay）
const MAP_SQUAD_COUNTS = {
  cargo_bay: 3,
  frost_harbor: 4,
  red_reactor: 4,
  sand_citadel: 5,
  void_citadel: 5,
  ice_station: 4,
  solar_forge: 4,
  eclipse_island: 16,
  collection_hall: 1
};
Object.setPrototypeOf(MAP_SQUAD_COUNTS, null);

function sanitizeHallData(raw, fallbackPlayer) {
  const redItems = Array.isArray(raw && raw.redItems)
    ? raw.redItems.slice(0, 20).map(it => ({
        id: String((it && it.id) || '').slice(0, 32),
        deposited: Math.max(0, Math.min(999, Number(it && it.deposited) || 0))
      }))
    : [];
  const slotItems = Array.isArray(raw && raw.slotItems)
    ? raw.slotItems.slice(0, 7).map(id => String(id || '').slice(0, 32))
    : null;
  return {
    hostUid: Number(raw && raw.hostUid) || (fallbackPlayer && fallbackPlayer.authUid) || 0,
    hostName: cleanText((raw && raw.hostName) || (fallbackPlayer && fallbackPlayer.name) || '星蚀行者').slice(0, 14),
    redItems,
    slotItems
  };
}

function getRoomList() {
  const list = [];
  for (const r of rooms.values()) {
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

function getOnlineStats() {
  let inMatch = 0;
  for (const r of rooms.values()) inMatch += r.players.size;
  return { online: clients.size, inMatch, queuing: matchQueue.length };
}

function broadcastOnlineStats() {
  const payload = JSON.stringify({ type: 'online_stats', ...getOnlineStats() });
  for (const ws of clients.keys()) {
    if (ws.readyState === 1) ws.send(payload);
  }
}

// ---------- 断线重连 ----------
// 断线不等于离开：座位留一分钟，凭 seat 回来还在原来的小队。改动要同步 cloudflare/worker.js
const SEAT_HOLD_MS = 60000;
const heldSeats = room => (room.seats = (room.seats || []).filter(s => s.until > Date.now()));
const roomLoad = room => room.players.size + heldSeats(room).length;

function resumeRoom(code, back, mode, mapId) {
  const seed = Math.floor(Number(back.seed)), seat = String(back.seat || '');
  let room = rooms.get(code);
  if (room) {
    if (room.seed !== seed) return null; // 同号的另一个房间
    for (const p of [...room.players.values()]) {
      if (p.seat !== seat) continue;
      leaveCurrentRoom(p); // 旧连接还没发现自己断了，先请它离座
      try { p.ws.terminate(); } catch { }
    }
    room.seats = heldSeats(room).filter(s => s.key !== seat);
  } else {
    // 人都掉光、或服务器重启过：按客户端记得的内容把房间原样重开，先后回来的人仍在一起
    if (mode === 'hall' || !/^[A-HJ-NP-Z2-9]{4}$/.test(code) || !(seed > 0 && seed < 4294967296)) return null;
    const squadSize = mode === 'duel' ? 1 : (mode === 'arena' ? 4 : (mode === 'bomb' ? 5 : Math.max(1, Math.min(4, Math.floor(Number(back.squadSize)) || 1))));
    const squadCount = mode === 'br' ? Math.ceil(16 / squadSize) : (mode === 'extraction' ? (MAP_SQUAD_COUNTS[mapId] || 3) : 2);
    room = {
      id: code, name: '重连战局 #' + code, mode, mapId, squadSize, squadCount, maxPlayers: squadSize * squadCount,
      aiBackfill: !!back.aiBackfill, matchedHumans: Math.max(0, Math.min(16, Math.floor(Number(back.matchedHumans)) || 0)),
      difficulty: mode === 'extraction' && back.difficulty ? normExtractDiff(back.difficulty) : '',
      seed, openedAt: Date.now() - Math.max(0, Math.min(3600, Number(back.elapsed) || 0)) * 1000,
      hallData: null, players: new Map()
    };
  }
  rooms.set(code, room);
  return room;
}

function leaveCurrentRoom(player, dropped = false) {
  if (!player.roomId) return;
  const room = rooms.get(player.roomId);
  if (room) {
    room.players.delete(player.id);
    const held = dropped && room.mode !== 'hall';
    if (held) heldSeats(room).push({ key: player.seat, squadId: player.squadId, until: Date.now() + SEAT_HOLD_MS });
    broadcastRoom(room, { type: 'player_left', id: player.id, name: player.name, dropped: held });
    if (room.players.size === 0) {
      rooms.delete(room.id);
    }
  }
  player.roomId = null;
  broadcastOnlineStats();
}

wss.on('connection', (ws, req) => {
  try {
    if (req && req.socket && typeof req.socket.setNoDelay === 'function') {
      req.socket.setNoDelay(true);
    }
  } catch { }
  const player = {
    id: 'p_' + Math.random().toString(36).slice(2, 9),
    ws,
    authUsername: null,
    authUid: 0,
    name: '特工-' + Math.floor(100 + Math.random() * 900),
    roomId: null,
    squadId: 1,
    team: 'blue',
    operatorId: 'phantom',
    weaponId: 'ak47',
    skinId: 'default',
    x: 0, y: 1.7, z: 50,
    yaw: 0, pitch: 0,
    hp: 100, armor: 50, alive: true
  };
  clients.set(ws, player);

  send(ws, { type: 'welcome', id: player.id, rooms: getRoomList(), ...getOnlineStats() });
  broadcastOnlineStats();

  // Without this listener a malformed frame crashes the process
  ws.on('error', error => console.warn('[WS]', error.message));

  const handleMessage = raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;

    switch (msg.type) {
      case 'auth_identity': {
        const uname = resolveSession(msg.token);
        if (uname && usersDb[uname]) {
          player.authUsername = uname;
          player.authUid = ensureUserUid(uname);
          if (ensureSafeUserNickname(uname, usersDb[uname], true)) persistUsers(uname);
          player.name = usersDb[uname].nickname || player.name;
          send(ws, { type: 'auth_identity_ok', uid: player.authUid, nickname: player.name });
        }
        break;
      }

      case 'ping':
        send(ws, { type: 'pong', t: msg.t, ...getOnlineStats() });
        break;

      case 'list_rooms':
        send(ws, { type: 'room_list', rooms: getRoomList() });
        break;

      case 'queue_match': {
        leaveCurrentRoom(player);
        removeFromQueue(player);
        if (msg.name) {
          const qn = cleanText(msg.name).trim().slice(0, 14);
          if (qn) player.name = isBlockedNickname(qn) ? (isBlockedNickname(player.name) ? makeViolationNickname() : player.name) : qn;
        }
        player.weaponId = msg.weaponId || 'ak47';
        player.skinId = msg.skinId || 'default';
        player.operatorId = msg.operatorId || 'phantom';
        player.queueMode = (msg.mode === 'arena' || msg.mode === 'duel' || msg.mode === 'bomb' || msg.mode === 'br') ? msg.mode : 'extraction';
        const allowMap = MAP_SQUAD_COUNTS[msg.mapId] || ((player.queueMode === 'br' || player.queueMode === 'arena' || player.queueMode === 'bomb') && typeof msg.mapId === 'string' && msg.mapId.length <= 32);
        player.queueMap = allowMap ? msg.mapId : 'cargo_bay';
        player.queueSquadSize = player.queueMode === 'duel' ? 1 : (player.queueMode === 'bomb' ? 5 : (player.queueMode === 'br' ? Math.max(1, Math.min(4, Number(msg.squadSize) || 1)) : Math.max(1, Math.min(4, Number(msg.squadSize) || 4))));
        player.queueRank = rankNum(msg.rankPoints);
        player.queueNoAi = !!msg.noAiBackfill;
        player.queueDiff = player.queueMode === 'extraction' ? normExtractDiff(msg.difficulty) : '';
        player.queueJoinedAt = Date.now();
        matchQueue.push(player);
        tryMatchQueue();
        broadcastOnlineStats();
        break;
      }

      case 'cancel_queue':
        removeFromQueue(player);
        send(ws, { type: 'queue_cancelled' });
        tryMatchQueue();
        broadcastOnlineStats();
        break;

      case 'create_room': {
        removeFromQueue(player); // otherwise a later match drags this player into a second room
        leaveCurrentRoom(player);
        if (msg.name) {
          const cn = cleanText(msg.name).trim().slice(0, 14);
          if (cn) player.name = isBlockedNickname(cn) ? (isBlockedNickname(player.name) ? makeViolationNickname() : player.name) : cn;
        }
        player.weaponId = msg.weaponId || 'ak47';
        player.skinId = msg.skinId || 'default';
        player.operatorId = msg.operatorId || 'phantom';

        const code = makeRoomCode();
        const mode = ['extraction', 'arena', 'bomb', 'duel', 'hall', 'br'].includes(msg.mode) ? msg.mode : 'extraction';
        const isHallMode = mode === 'hall';
        const mapId = isHallMode ? 'collection_hall' : (MAP_SQUAD_COUNTS[msg.mapId] ? msg.mapId : 'cargo_bay');
        const squadSize = isHallMode ? 8 : ((mode === 'duel' || mode === 'br') ? 1 : (mode === 'arena' ? 4 : (mode === 'bomb' ? 5 : Math.max(1, Math.min(4, Number(msg.squadSize) || 4)))));
        const squadCount = isHallMode ? 1 : (mode === 'br' ? 16 : ((mode === 'duel' || mode === 'arena' || mode === 'bomb') ? 2 : (MAP_SQUAD_COUNTS[mapId] || 3)));
        const room = {
          id: code,
          name: GameSensitiveWord.replace(cleanText(msg.roomName || (isHallMode ? `${player.name}的红色收藏大厅` : (mode === 'br' ? `${player.name}的猎场房` : `${player.name}${mode === 'duel' ? '的单挑房' : '的小队'}`))).slice(0, 24), '*'),
          mode,
          mapId,
          squadSize,
          squadCount,
          maxPlayers: squadSize * squadCount,
          hallData: isHallMode ? sanitizeHallData(msg.hallData, player) : null,
          players: new Map()
        };
        rooms.set(code, room);
        joinRoom(player, room, true);
        if (!isHallMode) {
          const rMsg = JSON.stringify({ type: 'room_list', rooms: getRoomList() });
          for (const cws of clients.keys()) { if (cws.readyState === 1) try { cws.send(rMsg); } catch {} }
        }
        break;
      }

      case 'join_room': {
        removeFromQueue(player);
        leaveCurrentRoom(player);
        if (msg.name) {
          const jn = cleanText(msg.name).trim().slice(0, 14);
          if (jn) player.name = isBlockedNickname(jn) ? (isBlockedNickname(player.name) ? makeViolationNickname() : player.name) : jn;
        }
        player.weaponId = msg.weaponId || 'ak47';
        player.skinId = msg.skinId || 'default';
        player.operatorId = msg.operatorId || 'phantom';

        const reqMode = ['extraction', 'arena', 'bomb', 'duel', 'hall', 'br'].includes(msg.mode) ? msg.mode : 'extraction';
        const reqMap = MAP_SQUAD_COUNTS[msg.mapId] ? msg.mapId : 'cargo_bay';
        const reqSquadSize = (reqMode === 'duel' || reqMode === 'br') ? 1 : (reqMode === 'arena' ? 4 : (reqMode === 'bomb' ? 5 : Math.max(1, Math.min(4, Number(msg.squadSize) || 4))));
        let room = null;
        let isByCode = false;
        const back = msg.resume && typeof msg.resume === 'object' ? msg.resume : null;
        if (msg.roomId) {
          const code = String(msg.roomId).toUpperCase().trim();
          room = back ? resumeRoom(code, back, reqMode, reqMap) : rooms.get(code);
          isByCode = true;
        } else {
          for (const r of rooms.values()) {
            if (r.mode === 'hall') continue;
            if (r.mode === reqMode && (reqMode !== 'extraction' || (r.mapId === reqMap && r.squadSize === reqSquadSize)) && roomLoad(r) < r.maxPlayers) {
              room = r;
              break;
            }
          }
          if (!room && reqMode !== 'hall') {
            const code = makeRoomCode();
            const squadCount = reqMode === 'br' ? 16 : ((reqMode === 'duel' || reqMode === 'arena' || reqMode === 'bomb') ? 2 : (MAP_SQUAD_COUNTS[reqMap] || 3));
            room = {
              id: code,
              name: `${reqMode === 'duel' ? '1v1 单挑房 #' : (reqMode === 'br' ? '星蚀吃鸡 #' : '战区匹配 #')}${code}`,
              mode: reqMode,
              mapId: reqMap,
              squadSize: reqSquadSize,
              squadCount,
              maxPlayers: reqSquadSize * squadCount,
              hallData: null,
              players: new Map()
            };
            rooms.set(code, room);
          }
        }

        if (!room) {
          send(ws, { type: 'error', message: '找不到该房间号或对方收藏大厅已关闭，请检查后重试。' });
          return;
        }
        if (roomLoad(room) >= room.maxPlayers) {
          send(ws, { type: 'error', message: '房间已满员。' });
          return;
        }
        joinRoom(player, room, isByCode && (room.mode === 'extraction' || room.mode === 'hall'), back);
        if (room.mode !== 'hall') {
          const rMsg = JSON.stringify({ type: 'room_list', rooms: getRoomList() });
          for (const cws of clients.keys()) { if (cws.readyState === 1) try { cws.send(rMsg); } catch {} }
        }
        break;
      }

      case 'leave_room':
        leaveCurrentRoom(player);
        send(ws, { type: 'room_list', rooms: getRoomList() });
        break;

      case 'state': {
        const room = rooms.get(player.roomId);
        if (!room) return;
        player.x = msg.x; player.y = msg.y; player.z = msg.z;
        player.eyeHeight = Number.isFinite(msg.eyeHeight) ? Math.max(0.85, Math.min(1.7, msg.eyeHeight)) : undefined;
        player.yaw = msg.yaw; player.pitch = msg.pitch;
        player.hp = msg.hp; player.armor = msg.armor;
        player.alive = msg.alive !== false;
        player.slot = msg.slot || 1;
        player.spd = Number(msg.spd) || 0;
        player.crouching = !!msg.crouching;
        player.down = !!msg.down;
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

        broadcastRoom(room, {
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
          eyeHeight: player.eyeHeight,
          yaw: player.yaw, pitch: player.pitch,
          hp: player.hp, armor: player.armor,
          alive: player.alive,
          spd: player.spd,
          crouching: player.crouching,
          down: !!player.down,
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

      case 'squad_revive': {
        // 只能扶起同房同队、确实倒地而且就在身边的人
        const room = rooms.get(player.roomId);
        const mate = room && room.players.get(msg.targetId);
        if (!mate || mate.id === player.id || mate.squadId !== player.squadId || !mate.down || !player.alive || player.down) return;
        if (Math.hypot(mate.x - player.x, mate.z - player.z) > 6) return;
        mate.down = false;
        send(mate.ws, { type: 'receive_revive', fromName: player.name });
        break;
      }

      // 突袭里的暴露信号：只转发给同房间的人，位置与频率都限制住
      case 'raid_signal': {
        const room = rooms.get(player.roomId);
        const x = Number(msg.x), z = Number(msg.z), now = Date.now();
        if (!room || room.mode !== 'extraction' || !player.alive || !(Math.abs(x) <= 700 && Math.abs(z) <= 700)) return;
        const kind = msg.kind === 'portal' ? 'portal' : 'relic';
        player.signalAt ||= {};
        if (now - (player.signalAt[kind] || 0) < (kind === 'portal' ? 6000 : 15000)) return;
        player.signalAt[kind] = now;
        broadcastRoom(room, { type: 'raid_signal', kind, x: Math.round(x), z: Math.round(z), name: cleanText(msg.name).slice(0, 20), id: player.id, squadId: player.squadId }, ws);
        break;
      }

      case 'squad_heal': {
        const room = rooms.get(player.roomId);
        if (!room) return;
        for (const p of room.players.values()) {
          if (p.id !== player.id && p.squadId === player.squadId && p.alive) {
            send(p.ws, { type: 'receive_heal', fromName: player.name, hp: 45, armor: 30 });
          }
        }
        break;
      }

      case 'shoot': {
        const room = rooms.get(player.roomId);
        if (!room) return;
        broadcastRoom(room, {
          type: 'remote_shoot',
          id: player.id,
          from: msg.from,
          to: msg.to,
          color: msg.color || 0x00f0ff
        }, ws);
        break;
      }

      case 'hit_player': {
        const room = rooms.get(player.roomId);
        if (!room || room.mode === 'hall') return;
        const target = room.players.get(msg.targetId);
        if (!target || !target.alive) return;
        // Friendly fire protection for same squad!
        if (target.squadId === player.squadId) return;
        const dmg = Math.min(250, Math.max(1, Number(msg.dmg) || 10));
        send(target.ws, {
          type: 'take_damage',
          fromId: player.id,
          fromName: player.name,
          dmg,
          headshot: !!msg.headshot
        });
        break;
      }

      case 'player_killed': {
        const room = rooms.get(player.roomId);
        if (!room) return;
        broadcastRoom(room, {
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
        const room = rooms.get(player.roomId);
        if (!room || !msg.text) return;
        const ch = msg.channel === 'team' ? 'team' : 'all';
        const payload = {
          type: 'chat',
          fromId: player.id,
          from: player.name,
          channel: ch,
          text: GameSensitiveWord.replace(cleanText(msg.text).slice(0, 80), '*')
        };
        if (ch === 'team') {
          for (const p of room.players.values()) {
            const sameSide = (player.squadId && p.squadId && p.squadId === player.squadId)
              || (player.team && p.team && p.team === player.team)
              || p.id === player.id;
            if (sameSide) send(p.ws, payload);
          }
        } else {
          broadcastRoom(room, payload);
        }
        break;
      }

      case 'voice_chunk': {
        const room = rooms.get(player.roomId);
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
          send(p.ws, payload);
        }
        break;
      }

      case 'voice_state': {
        const room = rooms.get(player.roomId);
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
          send(p.ws, payload);
        }
        break;
      }

      case 'megaphone': {
        const text = GameSensitiveWord.replace(cleanText(msg.text || '').trim().slice(0, 64), '*');
        if (!text) return;
        const sender = GameSensitiveWord.replace(cleanText(msg.from || player.name || '行者').slice(0, 14), '*');
        const payload = JSON.stringify({ type: 'megaphone', from: sender, text, ts: Date.now() });
        for (const wsClient of clients.keys()) {
          if (wsClient.readyState === 1) wsClient.send(payload);
        }
        break;
      }
    }
  };

  ws.on('message', raw => {
    try { handleMessage(raw); } catch (error) { console.error('[WS message]', error); }
  });

  ws.on('close', () => {
    removeFromQueue(player);
    leaveCurrentRoom(player, true);
    clients.delete(ws);
    tryMatchQueue();
    broadcastOnlineStats();
  });
});

function joinRoom(player, room, preferFirstSquad = false, back = null) {
  // Assign squadId (1..room.squadCount), max room.squadSize players per squad
  const counts = {};
  for (let s = 1; s <= room.squadCount; s++) counts[s] = 0;
  for (const p of room.players.values()) {
    counts[p.squadId] = (counts[p.squadId] || 0) + 1;
  }
  for (const s of heldSeats(room)) counts[s.squadId]++;

  let assignedSquad = 1;
  if (back && counts[Number(back.squadId)] < room.squadSize) {
    assignedSquad = Number(back.squadId);
  } else if (preferFirstSquad && counts[1] < room.squadSize) {
    assignedSquad = 1;
  } else {
    // Pick squad with fewest members (so solo/random players spread across rival squads)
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
  player.seat = crypto.randomBytes(12).toString('base64url');
  room.players.set(player.id, player);
  room.openedAt ||= Date.now();
  room.seed ||= crypto.randomInt(1, 4294967295); // 风暴与撤离点开关按它推算，全房一致

  const peers = [];
  for (const p of room.players.values()) {
    if (p.id !== player.id) {
      peers.push({
        id: p.id, name: p.name, squadId: p.squadId, team: p.team, operatorId: p.operatorId,
        weaponId: p.weaponId, skinId: p.skinId,
        helmetId: p.helmetId || '', armorId: p.armorId || '', backpackId: p.backpackId || '',
        x: p.x, y: p.y, z: p.z, yaw: p.yaw, hp: p.hp, alive: p.alive,
        eyeHeight: p.eyeHeight, pitch: p.pitch, spd: p.spd, slot: p.slot, knifeId: p.knifeId,
        walkerId: p.walkerId || p.operatorId, opSkinId: p.opSkinId,
        sliding: p.sliding, crouching: p.crouching, airborne: p.airborne, velY: p.velY,
        ads: p.ads, inspecting: p.inspecting, reloading: p.reloading, slash: p.slash
      });
    }
  }

  send(player.ws, {
    type: 'joined_room',
    room: {
      id: room.id, name: room.name, mode: room.mode,
      mapId: room.mapId, squadSize: room.squadSize, squadCount: room.squadCount,
      aiBackfill: !!room.aiBackfill,
      matchedHumans: room.matchedHumans || room.players.size,
      difficulty: room.difficulty || '',
      seed: room.seed,
      elapsed: Math.round((Date.now() - room.openedAt) / 100) / 10,
      hallData: room.hallData || null
    },
    yourId: player.id,
    yourSquadId: player.squadId,
    yourTeam: player.team,
    seat: player.seat,
    peers
  });

  broadcastRoom(room, {
    type: 'player_joined',
    player: {
      id: player.id, name: player.name, squadId: player.squadId, team: player.team, operatorId: player.operatorId,
      weaponId: player.weaponId, skinId: player.skinId,
      helmetId: player.helmetId || '', armorId: player.armorId || '', backpackId: player.backpackId || '',
      x: player.x, y: player.y, z: player.z, yaw: player.yaw, hp: player.hp, alive: true, back: !!back
    }
  }, player.ws);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Sector Zero Server] Running on http://0.0.0.0:${PORT}`);
});
