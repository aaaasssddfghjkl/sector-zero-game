// Game Data v1.0.0: Original IP 《星蚀回响：断层协议》 (ECLIPSE ECHO: RIFT PROTOCOL)
window.GameData = {
  APP_VERSION: '1.0.0',
  APP_BUILD: 318,
  CURRENT_SEASON: 'S1',

  makeViolationNickname() {
    return '违规昵称' + Math.floor(10000 + Math.random() * 90000);
  },

  stripEmoji(str) {
    return String(str == null ? '' : str).replace(
      /[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3\u{1F000}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u3297\u3299]/gu,
      ''
    );
  },

  getNicknameBlockReason(name) {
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
    if (typeof window !== 'undefined' && window.GameSensitiveWord && GameSensitiveWord.validateNickname) {
      const swRes = GameSensitiveWord.validateNickname(trimmed);
      if (swRes && swRes.blocked) return swRes.reason || '昵称包含系统禁用的敏感词，请更换其他名称。';
    }
    return '';
  },

  isBlockedNickname(name) {
    return !!this.getNicknameBlockReason(name);
  },

  hasGmBackendAccess(save) {
    return !!save && save.gmBackendUnlocked === true;
  },

  filterSensitiveText(text, replaceChar = '*') {
    const raw = String(text == null ? '' : text);
    if (!raw) return raw;
    if (typeof window !== 'undefined' && window.GameSensitiveWord && GameSensitiveWord.replace) {
      return GameSensitiveWord.replace(raw, replaceChar);
    }
    return raw;
  },

  containsSensitiveWord(text) {
    const raw = String(text == null ? '' : text);
    if (!raw) return false;
    if (typeof window !== 'undefined' && window.GameSensitiveWord && GameSensitiveWord.contains) {
      return GameSensitiveWord.contains(raw);
    }
    return false;
  },

  // 顯示端清洗：他人/雲端舊資料進入 UI 前就地過濾（暱稱類嚴格替換，其餘打 *）
  sanitizePayload(obj, depth = 0) {
    if (!obj || typeof obj !== 'object' || depth > 7) return obj;
    for (const key of Object.keys(obj)) {
      const v = obj[key];
      if (v && typeof v === 'object') { this.sanitizePayload(v, depth + 1); continue; }
      if (typeof v !== 'string' || !v) continue;
      const strict = /^(nickname|myNickname|hostName|sellerName|ownerName)$/.test(key);
      if (!strict && !/^(name|roomName|customName|author|title|content|body|text|from|fromName|killerName|victimName)$/.test(key)) continue;
      const cacheKey = (strict ? '1' : '0') + v;
      let out = this._safeTextCache.get(cacheKey);
      if (out === undefined) {
        out = (strict && this.isBlockedNickname(v)) ? '违规昵称' : this.filterSensitiveText(v);
        if (this._safeTextCache.size > 800) this._safeTextCache.clear();
        this._safeTextCache.set(cacheKey, out);
      }
      if (out !== v) obj[key] = out;
    }
    return obj;
  },
  _safeTextCache: new Map(),

  // Seasonal Safe Container Tiers (Dual Path: Free Season Milestones OR Season 蚀晶 Pass Lease)
  SAFE_CONTAINERS: {
    safe_2x2: { id: 'safe_2x2', name: '2×2 基础安全箱', cols: 2, rows: 2, seasonDiamonds: 0, color: '#38d986', freeDesc: '永久免费' },
    safe_2x3: { id: 'safe_2x3', name: '2×3 进阶安全箱', cols: 3, rows: 2, seasonDiamonds: 380, color: '#38a8ff', reqBpLv: 10, reqRp: 300, freeDesc: 'S1 手册 Lv.10 或 排位 300RP' },
    safe_3x3: { id: 'safe_3x3', name: '3×3 星蚀安全箱', cols: 3, rows: 3, seasonDiamonds: 980, color: '#ffd038', reqBpProLv: 25, reqExt: 8, reqKills: 25, reqCodex: 15, freeDesc: 'S1 试炼(撤离8/击杀25/图鉴15) 或 进阶手册 Lv.25' }
  },

  getSafeBoxProgress(save) {
    const s = save || {};
    const bpXp = (s.battlePass && s.battlePass.xp) || 0;
    const bpInfo = this.getBattlePassProgress ? this.getBattlePassProgress(bpXp) : { lv: 1 };
    const bpLv = bpInfo.lv || 1;
    const bpPro = !!(s.battlePass && s.battlePass.premium);
    const extRp = (s.stats && (s.stats.rankByMode?.extraction ?? s.stats.rankPoints)) ?? 100;
    const extCount = (s.career && s.career.extractions) || 0;
    const kills = (s.career && s.career.kills) || 0;
    const codexCount = s.lootCollection ? Object.keys(s.lootCollection).length : 0;
    const seasonMatch = !s.safeBoxSeason || s.safeBoxSeason === this.CURRENT_SEASON;
    const ownedTier = (seasonMatch && this.SAFE_CONTAINERS[s.safeContainerId]) ? s.safeContainerId : 'safe_2x2';
    const canClaim2x3 = (bpLv >= 10 || extRp >= 300);
    const canClaim3x3 = ((bpPro && bpLv >= 25) || (extCount >= 8 && kills >= 25 && codexCount >= 15));
    return { bpLv, bpPro, extRp, extCount, kills, codexCount, ownedTier, canClaim2x3, canClaim3x3 };
  },

  getActiveSafeContainer(save) {
    const prog = this.getSafeBoxProgress(save);
    return this.SAFE_CONTAINERS[prog.ownedTier] || this.SAFE_CONTAINERS.safe_2x2;
  },

  // Crisp Multi-Layer Shaded Tactical Weapon & Gear Illustrations (Delta Force / Tarkov Arsenal Quality!)
  renderItemGraphicSVG(item) {
    if (!item) return '';
    const rColors = { common: '#9db4cc', uncommon: '#38d986', rare: '#38a8ff', epic: '#c070ff', gold: '#ffd038', red: '#ff3b5c' };
    const col = rColors[item.rarity || 'common'] || '#2cf4ff';
    const idStr = String(item.gearId || item.unlockWeaponId || item.id || '').toLowerCase();
    const gType = item.gearType || '';
    const metalD = '#182232';
    const metalM = '#2d3d54';
    const metalL = '#5c7391';
    const steel  = '#8fa7c4';

    if (gType === 'weapon' || item.unlockWeaponId || /m24|ak47|m4a1|mp5|m870|revolver/.test(idStr)) {
      let body = '';
      if (idStr.includes('m24')) {
        body = `
          <rect x="90" y="29" width="48" height="4.5" rx="1.2" fill="${metalL}" stroke="#0b1220" stroke-width="0.9"/>
          <rect x="134" y="28" width="6" height="6.5" rx="1" fill="${steel}"/>
          <path d="M8,40 L28,36 L34,27 L94,27 L96,35 L72,36 L68,48 L59,48 L62,36 L43,36 L38,49 L29,49 L32,39 L8,46 Z" fill="${metalD}" stroke="${steel}" stroke-width="1.2"/>
          <rect x="38" y="27" width="52" height="5" fill="${metalM}"/>
          <rect x="44" y="13" width="38" height="9" rx="2.5" fill="${metalD}" stroke="${steel}" stroke-width="1.1"/>
          <rect x="78" y="12" width="7" height="11" rx="1.5" fill="${metalL}"/>
          <line x1="84.5" y1="13" x2="84.5" y2="22" stroke="${col}" stroke-width="2"/>
          <rect x="52" y="22" width="4" height="5" fill="${metalL}"/><rect x="70" y="22" width="4" height="5" fill="${metalL}"/>
          <line x1="106" y1="33.5" x2="116" y2="49" stroke="${steel}" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="106" y1="33.5" x2="98" y2="49" stroke="${metalL}" stroke-width="1.8" stroke-linecap="round"/>
          <rect x="12" y="34" width="16" height="4" rx="1.5" fill="${metalL}"/>
          <line x1="42" y1="31" x2="88" y2="31" stroke="${col}" stroke-width="1.6"/>`;
      } else if (idStr.includes('revolver')) {
        body = `
          <rect x="52" y="18" width="50" height="10" rx="2" fill="${metalM}" stroke="${steel}" stroke-width="1.2"/>
          <rect x="56" y="16" width="42" height="3" rx="1" fill="${metalL}"/>
          <rect x="100" y="19" width="5" height="8" rx="1" fill="${col}"/>
          <rect x="34" y="20" width="22" height="15" rx="3" fill="${metalD}" stroke="${steel}" stroke-width="1.2"/>
          <circle cx="45" cy="27.5" r="6.5" fill="${metalL}" stroke="#0b1220" stroke-width="1"/>
          <line x1="40" y1="27.5" x2="50" y2="27.5" stroke="${col}" stroke-width="1.4"/>
          <path d="M36,33 L24,52 L14,49 L25,28 Z" fill="#2a1e17" stroke="${steel}" stroke-width="1.1"/>
          <path d="M44,35 Q50,43 56,35" fill="none" stroke="${steel}" stroke-width="1.5"/>`;
      } else if (idStr.includes('mp5')) {
        body = `
          <rect x="92" y="24" width="24" height="7" rx="2" fill="${metalD}" stroke="${steel}" stroke-width="1.1"/>
          <path d="M14,26 L34,23 L94,23 L94,35 L42,35 L35,51 L26,50 L31,36 L14,36 Z" fill="${metalD}" stroke="${steel}" stroke-width="1.2"/>
          <rect x="38" y="23" width="52" height="6" fill="${metalM}"/>
          <path d="M68,35 L77,35 L82,56 L72,56 Z" fill="${metalM}" stroke="${steel}" stroke-width="1"/>
          <rect x="48" y="15" width="20" height="7" rx="1.5" fill="${metalD}" stroke="${col}" stroke-width="1.2"/>
          <circle cx="58" cy="18.5" r="2" fill="${col}"/>
          <rect x="6" y="25" width="9" height="12" rx="1.5" fill="${metalL}"/>
          <line x1="42" y1="29" x2="88" y2="29" stroke="${col}" stroke-width="1.6"/>`;
      } else if (idStr.includes('m870')) {
        body = `
          <rect x="52" y="21" width="78" height="5.5" rx="1.2" fill="${metalL}" stroke="#0b1220" stroke-width="0.9"/>
          <rect x="58" y="27" width="66" height="5" rx="1.2" fill="${metalM}" stroke="#0b1220" stroke-width="0.9"/>
          <rect x="76" y="26.5" width="32" height="8.5" rx="2" fill="${metalD}" stroke="${steel}" stroke-width="1.1"/>
          <path d="M8,38 L34,27 L66,26 L66,36 L44,36 L34,47 L8,48 Z" fill="${metalD}" stroke="${steel}" stroke-width="1.2"/>
          <rect x="44" y="28" width="4" height="7" rx="0.8" fill="#ff4d5a"/>
          <rect x="50" y="28" width="4" height="7" rx="0.8" fill="#ff4d5a"/>
          <rect x="56" y="28" width="4" height="7" rx="0.8" fill="#ff4d5a"/>
          <line x1="80" y1="30.5" x2="104" y2="30.5" stroke="${col}" stroke-width="1.5"/>`;
      } else if (idStr.includes('ak47')) {
        body = `
          <rect x="96" y="26" width="36" height="4.5" rx="1" fill="${metalL}" stroke="#0b1220" stroke-width="0.9"/>
          <rect x="96" y="22" width="20" height="3.5" rx="1" fill="${metalM}"/>
          <path d="M8,36 L32,30 L38,22 L98,22 L98,35 L46,35 L39,50 L30,49 L35,36 L8,45 Z" fill="${metalD}" stroke="${steel}" stroke-width="1.2"/>
          <rect x="72" y="23" width="24" height="11" rx="1.5" fill="#263449" stroke="${steel}" stroke-width="0.9"/>
          <line x1="74" y1="26" x2="94" y2="26" stroke="${col}" stroke-width="1.5"/>
          <path d="M68,35 L78,35 L84,56 L72,57 Z" fill="${metalM}" stroke="${steel}" stroke-width="1.1"/>
          <rect x="46" y="15" width="20" height="6.5" rx="1.5" fill="${metalD}" stroke="${col}" stroke-width="1.1"/>
          <line x1="42" y1="28" x2="94" y2="28" stroke="${col}" stroke-width="1.6"/>`;
      } else {
        body = `
          <rect x="96" y="26" width="36" height="4.5" rx="1" fill="${metalL}" stroke="#0b1220" stroke-width="0.9"/>
          <rect x="128" y="25" width="6" height="6.5" rx="1" fill="${steel}"/>
          <path d="M10,27 L34,25 L38,22 L98,22 L98,35 L46,35 L40,50 L31,49 L35,36 L10,41 Z" fill="${metalD}" stroke="${steel}" stroke-width="1.2"/>
          <rect x="72" y="22" width="26" height="12" rx="1.5" fill="${metalM}" stroke="${steel}" stroke-width="1"/>
          <rect x="86" y="35" width="7" height="13" rx="1.5" fill="${metalD}" stroke="${steel}" stroke-width="0.9"/>
          <path d="M64,35 L74,35 L76,54 L66,54 Z" fill="${metalM}" stroke="${steel}" stroke-width="1.1"/>
          <rect x="46" y="14" width="22" height="7.5" rx="1.5" fill="${metalD}" stroke="${col}" stroke-width="1.2"/>
          <rect x="52" y="16" width="10" height="3.5" rx="1" fill="${col}88"/>
          <line x1="42" y1="27.5" x2="96" y2="27.5" stroke="${col}" stroke-width="1.6"/>`;
      }
      return `<svg class="grid-item-art" viewBox="0 0 144 64" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
    }
    if (gType === 'armor' || idStr.includes('armor')) {
      return `<svg class="grid-item-art" viewBox="0 0 120 110" preserveAspectRatio="xMidYMid meet">
        <path d="M28,10 L46,10 L50,22 L70,22 L74,10 L92,10 L105,28 L98,46 L102,98 L18,98 L22,46 L15,28 Z" fill="${metalD}" stroke="${steel}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M34,30 L86,30 L82,60 L38,60 Z" fill="${metalM}" stroke="${col}" stroke-width="1.8"/>
        <rect x="30" y="66" width="18" height="24" rx="2.5" fill="${metalM}" stroke="${steel}" stroke-width="1.4"/>
        <rect x="51" y="66" width="18" height="24" rx="2.5" fill="${metalM}" stroke="${steel}" stroke-width="1.4"/>
        <rect x="72" y="66" width="18" height="24" rx="2.5" fill="${metalM}" stroke="${steel}" stroke-width="1.4"/>
        <line x1="42" y1="45" x2="78" y2="45" stroke="${col}" stroke-width="2.6"/>
      </svg>`;
    }
    if (gType === 'helmet' || idStr.includes('helmet')) {
      return `<svg class="grid-item-art" viewBox="0 0 120 96" preserveAspectRatio="xMidYMid meet">
        <path d="M20,66 C20,24 40,12 60,12 C80,12 100,24 100,66 L88,80 L32,80 Z" fill="${metalD}" stroke="${steel}" stroke-width="2.2"/>
        <path d="M30,44 L90,44 L83,64 L37,64 Z" fill="${col}99" stroke="${col}" stroke-width="1.8"/>
        <rect x="50" y="16" width="20" height="14" rx="3" fill="${metalL}" stroke="${steel}" stroke-width="1.2"/>
        <circle cx="60" cy="23" r="3" fill="${col}"/>
      </svg>`;
    }
    if (gType === 'magazine' || idStr.includes('mag_')) {
      return `<svg class="grid-item-art" viewBox="0 0 112 110" preserveAspectRatio="xMidYMid meet">
        <rect x="44" y="10" width="30" height="7" rx="2" fill="#d4a438"/>
        <path d="M38,16 L82,16 L76,92 L32,96 Z" fill="${metalD}" stroke="${steel}" stroke-width="2.2"/>
        <line x1="42" y1="36" x2="78" y2="36" stroke="${col}" stroke-width="2"/>
        <line x1="40" y1="56" x2="76" y2="56" stroke="${steel}" stroke-width="1.5"/>
        <line x1="38" y1="76" x2="74" y2="76" stroke="${steel}" stroke-width="1.5"/>
        <rect x="28" y="92" width="52" height="10" rx="2" fill="${metalL}" stroke="${col}" stroke-width="1.4"/>
      </svg>`;
    }
    if (gType === 'ammo' || idStr.includes('ammo')) {
      return `<svg class="grid-item-art" viewBox="0 0 120 96" preserveAspectRatio="xMidYMid meet">
        <rect x="16" y="24" width="88" height="58" rx="6" fill="${metalD}" stroke="${col}" stroke-width="2.2"/>
        <rect x="26" y="16" width="68" height="10" rx="3" fill="${metalL}"/>
        <path d="M40,68 L40,42 L45,34 L50,42 L50,68 Z" fill="#d4a438"/>
        <path d="M55,68 L55,42 L60,34 L65,42 L65,68 Z" fill="#d4a438"/>
        <path d="M70,68 L70,42 L75,34 L80,42 L80,68 Z" fill="#d4a438"/>
      </svg>`;
    }
    if (gType === 'rig' || idStr.includes('rig_')) {
      const isHeavyRig = idStr.includes('lv3') || idStr.includes('lv4');
      return `<svg class="grid-item-art" viewBox="0 0 128 112" preserveAspectRatio="xMidYMid meet">
        <path d="M30,10 L48,10 L54,36 L34,38 Z M98,10 L80,10 L74,36 L94,38 Z" fill="${metalD}" stroke="${steel}" stroke-width="2"/>
        <path d="M16,38 L112,38 L116,96 L102,104 L26,104 L12,96 Z" fill="${metalD}" stroke="${col}" stroke-width="2.3"/>
        <rect x="22" y="50" width="22" height="42" rx="3" fill="${metalM}" stroke="${col}" stroke-width="1.6"/>
        <rect x="48" y="50" width="32" height="42" rx="4" fill="${metalM}" stroke="${isHeavyRig ? '#ffd038' : col}" stroke-width="1.8"/>
        <rect x="84" y="50" width="22" height="42" rx="3" fill="${metalM}" stroke="${col}" stroke-width="1.6"/>
        <line x1="24" y1="70" x2="104" y2="70" stroke="${col}" stroke-width="2"/>
      </svg>`;
    }
    if (gType === 'backpack' || idStr.includes('bag')) {
      const isMega = idStr.includes('lv4') || idStr.includes('lv5');
      return `<svg class="grid-item-art" viewBox="0 0 120 110" preserveAspectRatio="xMidYMid meet">
        <rect x="22" y="18" width="76" height="82" rx="${isMega ? 6 : 12}" fill="${metalD}" stroke="${isMega ? col : steel}" stroke-width="2.2"/>
        <path d="M42,18 L42,9 L78,9 L78,18" fill="none" stroke="${steel}" stroke-width="3"/>
        <rect x="32" y="30" width="56" height="24" rx="4" fill="${metalM}" stroke="${col}" stroke-width="1.6"/>
        <rect x="32" y="62" width="56" height="28" rx="4" fill="${metalM}" stroke="${steel}" stroke-width="1.5"/>
        <line x1="44" y1="30" x2="44" y2="90" stroke="${col}" stroke-width="2"/><line x1="76" y1="30" x2="76" y2="90" stroke="${col}" stroke-width="2"/>
      </svg>`;
    }
    if (idStr === 'medkit') {
      return `<svg class="grid-item-art" viewBox="0 0 100 90" preserveAspectRatio="xMidYMid meet">
        <rect x="16" y="20" width="68" height="52" rx="8" fill="#dfe8f2" stroke="${steel}" stroke-width="2.2"/>
        <rect x="38" y="12" width="24" height="8" rx="3" fill="${metalM}"/>
        <rect x="44" y="30" width="12" height="32" rx="2" fill="#ff2a44"/>
        <rect x="34" y="40" width="32" height="12" rx="2" fill="#ff2a44"/>
      </svg>`;
    }
    if (idStr === 'shield_cell' || idStr === 'shield_mod' || idStr === 'phase_cell') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <polygon points="48,10 74,24 74,72 48,86 22,72 22,24" fill="${metalD}" stroke="${col}" stroke-width="2.2"/>
        <rect x="30" y="32" width="36" height="8" rx="3" fill="#2cf4ff"/>
        <rect x="30" y="46" width="36" height="8" rx="3" fill="#2cf4ff"/>
        <rect x="30" y="60" width="36" height="8" rx="3" fill="${col}"/>
      </svg>`;
    }
    if (idStr === 'frag' || idStr === 'flash' || idStr === 'smoke') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="38" y="12" width="20" height="12" rx="3" fill="${metalL}"/>
        <ellipse cx="48" cy="54" rx="22" ry="28" fill="${metalD}" stroke="${col}" stroke-width="2.2"/>
        <line x1="28" y1="46" x2="68" y2="46" stroke="${col}" stroke-width="2.4"/>
        <line x1="28" y1="60" x2="68" y2="60" stroke="${steel}" stroke-width="1.8"/>
      </svg>`;
    }
    if (idStr === 'pcb') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="14" y="16" width="68" height="64" rx="5" fill="#174d2c" stroke="${col}" stroke-width="2"/>
        <rect x="32" y="30" width="24" height="24" rx="3" fill="${metalD}" stroke="${steel}" stroke-width="1.4"/>
        <line x1="18" y1="26" x2="32" y2="26" stroke="#d4a438" stroke-width="2"/><line x1="56" y1="42" x2="78" y2="42" stroke="#d4a438" stroke-width="2"/>
        <rect x="24" y="70" width="48" height="7" rx="1.5" fill="#ffd038"/>
      </svg>`;
    }
    if (idStr === 'wire' || idStr === 'fiber_spool' || idStr === 'tape') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <circle cx="48" cy="48" r="30" fill="none" stroke="${idStr === 'wire' ? '#d47c38' : col}" stroke-width="10"/>
        <circle cx="48" cy="48" r="16" fill="${metalD}" stroke="${steel}" stroke-width="2"/>
        <rect x="18" y="42" width="12" height="12" rx="2" fill="${metalL}"/><rect x="66" y="42" width="12" height="12" rx="2" fill="${metalL}"/>
      </svg>`;
    }
    if (idStr === 'battery' || idStr === 'powerbank') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="24" y="18" width="48" height="62" rx="6" fill="${metalD}" stroke="${steel}" stroke-width="2.2"/>
        <rect x="38" y="10" width="20" height="8" rx="2" fill="${metalL}"/>
        <rect x="32" y="30" width="32" height="10" rx="2" fill="${col}"/>
        <rect x="32" y="46" width="32" height="10" rx="2" fill="${col}99"/>
        <rect x="32" y="62" width="32" height="10" rx="2" fill="${col}55"/>
      </svg>`;
    }
    if (idStr === 'ration') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="22" y="20" width="52" height="58" rx="10" fill="#3a4c32" stroke="${steel}" stroke-width="2"/>
        <rect x="22" y="38" width="52" height="18" fill="#c98a2e"/>
        <ellipse cx="48" cy="20" rx="26" ry="7" fill="${metalL}" stroke="${steel}" stroke-width="1.5"/>
      </svg>`;
    }
    if (idStr === 'lens' || idStr === 'thermo_cam') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <circle cx="48" cy="48" r="32" fill="${metalD}" stroke="${steel}" stroke-width="2.4"/>
        <circle cx="48" cy="48" r="22" fill="${col}33" stroke="${col}" stroke-width="2"/>
        <path d="M36,36 A16,16 0 0,1 58,34" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`;
    }
    if (idStr === 'capacitor' || idStr === 'emp_capacitor' || idStr === 'plasma_coil') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="20" y="22" width="22" height="56" rx="5" fill="#1c4b82" stroke="${col}" stroke-width="2"/>
        <rect x="54" y="22" width="22" height="56" rx="5" fill="#1c4b82" stroke="${col}" stroke-width="2"/>
        <rect x="16" y="14" width="64" height="9" rx="2" fill="#c86d36"/>
        <line x1="20" y1="50" x2="76" y2="50" stroke="${col}" stroke-width="2.6"/>
      </svg>`;
    }
    if (idStr === 'med_gel' || idStr === 'nano_injector' || idStr === 'coolant_tube' || idStr === 'cryo_flask' || idStr === 'bio_capsule' || idStr === 'fuel_cell') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="30" y="12" width="36" height="10" rx="3" fill="${metalL}"/>
        <rect x="30" y="74" width="36" height="10" rx="3" fill="${metalL}"/>
        <rect x="32" y="22" width="32" height="52" rx="4" fill="${col}28" stroke="${steel}" stroke-width="2"/>
        <rect x="38" y="30" width="20" height="36" rx="3" fill="${col}"/>
      </svg>`;
    }
    if (idStr === 'usb' || idStr === 'holo_badge') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="20" y="26" width="56" height="44" rx="6" fill="${metalD}" stroke="${col}" stroke-width="2.2"/>
        <rect x="28" y="36" width="24" height="10" rx="2" fill="${col}"/>
        <rect x="60" y="36" width="10" height="24" rx="2" fill="${steel}"/>
      </svg>`;
    }
    if (idStr === 'neural' || idStr === 'drone_core') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <circle cx="48" cy="48" r="18" fill="${metalD}" stroke="${col}" stroke-width="2.4"/>
        <circle cx="48" cy="48" r="8" fill="${col}"/>
        <line x1="48" y1="12" x2="48" y2="30" stroke="#ffd038" stroke-width="2.4"/><line x1="48" y1="66" x2="48" y2="84" stroke="#ffd038" stroke-width="2.4"/>
        <line x1="12" y1="48" x2="30" y2="48" stroke="#ffd038" stroke-width="2.4"/><line x1="66" y1="48" x2="84" y2="48" stroke="#ffd038" stroke-width="2.4"/>
      </svg>`;
    }
    if (idStr === 'scope_dev' || idStr === 'laptop') {
      return `<svg class="grid-item-art" viewBox="0 0 112 88" preserveAspectRatio="xMidYMid meet">
        <rect x="12" y="14" width="88" height="58" rx="6" fill="${metalD}" stroke="${steel}" stroke-width="2.2"/>
        <rect x="20" y="22" width="50" height="42" rx="3" fill="#081a18" stroke="${col}" stroke-width="1.6"/>
        <polyline points="24,44 34,30 44,54 54,36 66,44" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="84" cy="34" r="6" fill="${metalL}"/><circle cx="84" cy="54" r="6" fill="${metalL}"/>
      </svg>`;
    }
    if (idStr === 'radar') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <path d="M22,34 Q48,68 76,34 Z" fill="${metalM}" stroke="${col}" stroke-width="2.2"/>
        <line x1="49" y1="50" x2="66" y2="20" stroke="${col}" stroke-width="2.4"/>
        <circle cx="66" cy="20" r="4" fill="${col}"/>
        <line x1="48" y1="56" x2="28" y2="82" stroke="${steel}" stroke-width="3"/><line x1="48" y1="56" x2="68" y2="82" stroke="${steel}" stroke-width="3"/>
      </svg>`;
    }
    if (idStr === 'hdd' || idStr === 'server_blade') {
      return `<svg class="grid-item-art" viewBox="0 0 120 76" preserveAspectRatio="xMidYMid meet">
        <rect x="10" y="16" width="100" height="44" rx="5" fill="${metalD}" stroke="${steel}" stroke-width="2.2"/>
        <line x1="20" y1="28" x2="72" y2="28" stroke="${steel}" stroke-width="3"/><line x1="20" y1="40" x2="72" y2="40" stroke="${steel}" stroke-width="3"/>
        <circle cx="88" cy="38" r="5" fill="${col}"/><circle cx="100" cy="38" r="5" fill="#2cf4ff"/>
      </svg>`;
    }
    if (idStr === 'cyber_eye') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <circle cx="48" cy="48" r="30" fill="#cbd5e1" stroke="${steel}" stroke-width="2.4"/>
        <circle cx="48" cy="48" r="16" fill="${metalD}" stroke="${col}" stroke-width="3"/>
        <circle cx="48" cy="48" r="7" fill="#2cf4ff"/>
      </svg>`;
    }
    if (idStr === 'gpu') {
      return `<svg class="grid-item-art" viewBox="0 0 120 72" preserveAspectRatio="xMidYMid meet">
        <rect x="8" y="14" width="104" height="44" rx="5" fill="${metalD}" stroke="${col}" stroke-width="2"/>
        <circle cx="38" cy="36" r="14" fill="${metalM}" stroke="${steel}" stroke-width="1.8"/>
        <circle cx="82" cy="36" r="14" fill="${metalM}" stroke="${steel}" stroke-width="1.8"/>
        <circle cx="38" cy="36" r="4" fill="${col}"/><circle cx="82" cy="36" r="4" fill="${col}"/>
      </svg>`;
    }
    if (idStr === 'gyro' || idStr === 'star_astrolabe' || idStr === 'grav_module' || idStr === 'chrono_core') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <ellipse cx="48" cy="48" rx="34" ry="15" transform="rotate(32 48 48)" fill="none" stroke="${col}" stroke-width="2.6"/>
        <ellipse cx="48" cy="48" rx="34" ry="15" transform="rotate(-32 48 48)" fill="none" stroke="#ffd038" stroke-width="2.4"/>
        <circle cx="48" cy="48" r="10" fill="${col}"/>
      </svg>`;
    }
    if (idStr === 'gold_chip' || idStr === 'quantum_cpu') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="20" y="20" width="56" height="56" rx="6" fill="#d4a438" stroke="#ffe066" stroke-width="2.2"/>
        <rect x="32" y="32" width="32" height="32" rx="3" fill="${metalD}" stroke="#ffe066" stroke-width="1.5"/>
        <rect x="41" y="41" width="14" height="14" rx="2" fill="#ffe066"/>
      </svg>`;
    }
    if (idStr === 'blueprint') {
      return `<svg class="grid-item-art" viewBox="0 0 112 76" preserveAspectRatio="xMidYMid meet">
        <rect x="12" y="16" width="88" height="44" rx="5" fill="#12305a" stroke="#2cf4ff" stroke-width="2"/>
        <rect x="12" y="16" width="12" height="44" rx="3" fill="#ffd038"/>
        <rect x="88" y="16" width="12" height="44" rx="3" fill="#ffd038"/>
        <line x1="32" y1="30" x2="78" y2="30" stroke="#2cf4ff" stroke-width="2"/><line x1="32" y1="44" x2="66" y2="44" stroke="#ffd038" stroke-width="2"/>
      </svg>`;
    }
    if (idStr === 'fusion_core' || idStr === 'mech_heart') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <polygon points="48,12 78,28 78,68 48,84 18,68 18,28" fill="${metalD}" stroke="${col}" stroke-width="2.4"/>
        <circle cx="48" cy="48" r="16" fill="${col}55" stroke="${col}" stroke-width="2.2"/>
        <circle cx="48" cy="48" r="8" fill="#ffe066"/>
      </svg>`;
    }
    if (idStr === 'gold_bar') {
      return `<svg class="grid-item-art" viewBox="0 0 112 72" preserveAspectRatio="xMidYMid meet">
        <polygon points="22,22 90,22 102,54 10,54" fill="#d4a438" stroke="#ffe57f" stroke-width="2.2"/>
        <polygon points="26,24 86,24 92,36 20,36" fill="#ffdf66"/>
        <rect x="42" y="27" width="28" height="6" rx="1.5" fill="#161b24"/>
      </svg>`;
    }
    if (idStr === 'gold_watch') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="38" y="10" width="20" height="76" rx="4" fill="#3a2818" stroke="${steel}" stroke-width="1.4"/>
        <circle cx="48" cy="48" r="22" fill="#0d1a2d" stroke="#ffd038" stroke-width="3.2"/>
        <polyline points="48,34 48,48 58,54" fill="none" stroke="#2cf4ff" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`;
    }
    if (idStr === 'wine_bottle') {
      return `<svg class="grid-item-art" viewBox="0 0 80 112" preserveAspectRatio="xMidYMid meet">
        <rect x="33" y="10" width="14" height="24" rx="2" fill="#ffd038"/>
        <path d="M33,34 L47,34 L56,50 L56,100 L24,100 L24,50 Z" fill="#9a4e08" stroke="#ffd038" stroke-width="2.2"/>
        <rect x="25" y="60" width="30" height="20" fill="#ffd038"/>
      </svg>`;
    }
    if (idStr === 'gold_lion') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="16" y="72" width="64" height="10" rx="2" fill="${metalD}" stroke="#ffd038" stroke-width="1.6"/>
        <path d="M26,72 L30,48 L44,38 L52,20 L68,26 L74,38 L66,46 L68,72 Z" fill="#e6b428" stroke="#ffe57f" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="62" cy="30" r="3" fill="#2cf4ff"/>
      </svg>`;
    }
    if (idStr === 'eclipse_crown') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <polygon points="18,68 18,30 34,46 48,20 62,46 78,30 78,68" fill="#e6b428" stroke="#ffe57f" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="18" y="62" width="60" height="12" rx="2" fill="#161b24" stroke="#ffd038" stroke-width="1.6"/>
        <polygon points="48,38 54,48 48,58 42,48" fill="#ff2a44"/>
      </svg>`;
    }
    if (idStr === 'nebula_chalice') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <path d="M24,26 L72,26 L62,52 L34,52 Z" fill="#e6b428" stroke="#ffe57f" stroke-width="2.2"/>
        <rect x="43" y="52" width="10" height="20" fill="#d4a438"/>
        <rect x="28" y="72" width="40" height="9" rx="3" fill="#ffd038"/>
        <circle cx="48" cy="18" r="8" fill="#ff2a44" stroke="#ffd038" stroke-width="1.8"/>
      </svg>`;
    }
    if (idStr === 'void_scepter') {
      return `<svg class="grid-item-art" viewBox="0 0 76 112" preserveAspectRatio="xMidYMid meet">
        <rect x="34" y="34" width="8" height="68" rx="3" fill="#ffd038"/>
        <path d="M20,24 L38,38 L56,24 L38,10 Z" fill="#ff2a44" stroke="#ffe57f" stroke-width="2"/>
      </svg>`;
    }
    if (idStr === 'star_heart' || idStr === 'solar_prism') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <ellipse cx="48" cy="48" rx="34" ry="13" transform="rotate(-24 48 48)" fill="none" stroke="#ffd038" stroke-width="2.4"/>
        <polygon points="48,14 70,48 48,82 26,48" fill="${col}" stroke="#ffffff" stroke-width="1.6"/>
      </svg>`;
    }
    if (idStr === 'rift_tesseract' || idStr === 'skynet_matrix' || idStr === 'data_cube') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="18" y="18" width="60" height="60" rx="5" fill="${metalD}" stroke="${col === '#ff3b5c' ? '#ffd038' : col}" stroke-width="2.6"/>
        <rect x="33" y="33" width="30" height="30" rx="3" fill="${col}" stroke="#ffffff" stroke-width="1.4"/>
      </svg>`;
    }
    if (idStr === 'antimatter_orb') {
      return `<svg class="grid-item-art" viewBox="0 0 96 108" preserveAspectRatio="xMidYMid meet">
        <rect x="24" y="12" width="48" height="12" rx="3" fill="${metalL}"/><rect x="24" y="84" width="48" height="12" rx="3" fill="${metalL}"/>
        <rect x="28" y="24" width="40" height="60" fill="#160a14" stroke="#ffd038" stroke-width="2"/>
        <circle cx="48" cy="54" r="15" fill="#ff2a44" stroke="#ffe066" stroke-width="2"/>
      </svg>`;
    }
    if (idStr === 'aegis_relic') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <path d="M20,16 L76,16 L72,56 L48,84 L24,56 Z" fill="${metalD}" stroke="#ffd038" stroke-width="2.6"/>
        <polygon points="48,30 60,46 48,62 36,46" fill="#2cf4ff"/>
      </svg>`;
    }
    if (idStr === 'bolts' || idStr === 'nano_alloy') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <polygon points="32,20 56,20 68,40 56,60 32,60 20,40" fill="${steel}" stroke="#0b1220" stroke-width="2"/>
        <circle cx="44" cy="40" r="8" fill="${metalD}"/>
        <rect x="26" y="66" width="44" height="14" rx="3" fill="${metalM}" stroke="${col}" stroke-width="1.6"/>
      </svg>`;
    }
    if (idStr === 'radio' || idStr === 'cyber_visor' || idStr === 'servo_arm' || idStr === 'ion_thruster') {
      return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
        <rect x="24" y="24" width="48" height="54" rx="8" fill="${metalD}" stroke="${steel}" stroke-width="2.2"/>
        <rect x="56" y="10" width="6" height="16" rx="2" fill="${steel}"/>
        <rect x="32" y="34" width="32" height="16" rx="3" fill="#0d2a22" stroke="${col}" stroke-width="1.8"/>
      </svg>`;
    }
    return `<svg class="grid-item-art" viewBox="0 0 96 96" preserveAspectRatio="xMidYMid meet">
      <polygon points="48,10 82,30 82,66 48,86 14,66 14,30" fill="${metalD}" stroke="${col}" stroke-width="2.2"/>
      <polygon points="48,22 70,35 70,61 48,74 26,61 26,35" fill="${col}33" stroke="${steel}" stroke-width="1.2"/>
      <circle cx="48" cy="48" r="7" fill="${col}"/>
    </svg>`;
  },

  // 《星蝕迴響》原創四行者外觀總表（HUD／大廳頭像／3D 模型／立繪共用的人設紅線色票與記號；依 uploads 四立繪同步）。
  WALKER_LOOKS: {
    vanguard: { name: '熾弧', hair: '#e4e8f2', hairDark: '#b8c0d4', hairTip: '#f8faff', iris: '#3cc8ff', skin: '#fff1ea', skinShade: '#f6ddd2', body: '#1f3a7a', glow: '#3ee0ff',
      marks: '銀白雙馬尾＋碎瀏海、青粉雙色耳機與粉色天線、額前青色四芒星髮飾、水藍星芒瞳、靛藍立領戰術短外套＋百褶裙、背部冰青六翼光刃' },
    phantom: { name: '聆淵', hair: '#7d4bd6', hairDark: '#5a2fa8', hairTip: '#b58cff', iris: '#ff3fae', skin: '#fbeee9', skinShade: '#efdcd6', body: '#16121f', glow: '#ff3fae',
      marks: '紫羅蘭長直姬髮（齊瀏海＋鬢角側髮）、雙側淡紫四芒星髮飾與垂墜、耳側青色通訊件、玫紅細瞳、黑紫高領戰術衣＋玫紅導線' },
    aegis: { name: '織光', hair: '#f2d58a', hairDark: '#d9b25e', hairTip: '#fff1c4', iris: '#39d47a', skin: '#fff2ea', skinShade: '#f5dfd3', body: '#f3f1ea', glow: '#5fe3c0',
      marks: '淺金短鮑伯＋蓬鬆碎瀏海、雙側青碧菱形髮夾、翠綠圓瞳、白金立領戰服＋金色菱形領扣、青碧肩帶與醫療護盾配件' },
    bastion: { name: '穹盾', hair: '#1c1c24', hairDark: '#0e0e14', hairTip: '#3a3a48', iris: '#ffc21e', skin: '#f4d6c0', skinShade: '#e4c0a8', body: '#1a1a22', glow: '#ff4a3a',
      marks: '黑色刺蝟短髮＋赤紅挑染、雙側赤紅彎角飾、黑金額帶（金鉚釘＋中央四芒星）、金色銳瞳＋下壓濃眉、黑金重裝高領＋肩甲' },
    // —— 第二梯隊四行者（依 uploads/四人臉部原稿.png 擴編）——
    nova: { name: '星瀾', hair: '#e4e8f2', hairDark: '#b8c0d4', hairTip: '#f8faff', iris: '#3cc8ff', skin: '#fff1ea', skinShade: '#f6ddd2', body: '#1f3a7a', glow: '#3ee0ff',
      marks: '銀白雙馬尾＋碎瀏海、青粉雙色耳機（粉色天線）、額前青色四芒星髮飾、水藍大圓瞳、靛藍立領外套＋青色滾邊與四芒星徽、白色內高領' },
    umbra: { name: '月绒', hair: '#d4c4e8', hairDark: '#a894c4', hairTip: '#ebe4f5', iris: '#7b68ee', skin: '#fff1ea', skinShade: '#f6ddd2', body: '#f5f0fa', glow: '#b8a0e0',
      marks: '柔霧紫蓬鬆短髮＋微翹呆毛、大圓紫羅蘭眼＋溫順下垂眉、淺粉唇溫和笑、奶白高領戰術衣＋淡紫導線、右耳絨毛通訊件' },
    solis: { name: '阳绒', hair: '#f5e3a9', hairDark: '#d9c070', hairTip: '#fff5d0', iris: '#5ac8fa', skin: '#fff2ea', skinShade: '#f5dfd3', body: '#fffdf5', glow: '#ffd96a',
      marks: '蜂蜜金蓬鬆短髮＋微翹呆毛、大圓水藍眼＋溫暖彎眉、淺橘腮紅開朗笑、米白立領戰服＋淡金肩帶、左耳絨毛通訊件' },
    vulcan: { name: '玄燼', hair: '#1c1c24', hairDark: '#0e0e14', hairTip: '#3a3a48', iris: '#ffc21e', skin: '#f4d6c0', skinShade: '#e4c0a8', body: '#1a1a22', glow: '#ff4a3a',
      marks: '黑色刺蝟短髮＋一縷赤紅挑染、雙側赤紅彎角飾、黑金額帶（金鉚釘＋中央四芒星）、金色銳瞳＋下壓濃眉、黑金重裝高領＋肩甲' }
  },
  // 全部可玩行者 ID（順序＝大廳選角順序）；新模型尚未上線時 3D 暫借同骨架基底並套原生色票。
  WALKER_IDS: ['vanguard', 'phantom', 'aegis', 'bastion', 'nova', 'umbra', 'solis', 'vulcan'],
  // 骨架基準：對齊 blender/匯出檢查/新行者/模型驗收.json
  WALKER_BASE: { nova: 'vanguard', umbra: 'phantom', solis: 'aegis', vulcan: 'bastion' },

  // 大廳／HUD 頭像：icons/walker_<id>.png（版號隨 APP_BUILD 防快取）
  walkerIconSrc(id) {
    const wid = this.WALKER_IDS.includes(id) ? id : 'phantom';
    return `icons/walker_${wid}.webp?v=${this.APP_BUILD}`;
  },
  // 頭像載入失敗：新行者先退回同骨架基底 PNG，仍失敗才用 SVG 備援
  walkerIconFallback(img, id) {
    const base = this.WALKER_BASE[id];
    if (base && !img.dataset.baseTried) {
      img.dataset.baseTried = '1';
      img.src = this.walkerIconSrc(base);
      return;
    }
    img.onerror = null;
    const wrap = document.createElement('span');
    wrap.className = img.className;
    wrap.style.cssText = img.style.cssText + ';display:inline-block;';
    wrap.innerHTML = this.renderAnimeWalkerSVG(this.WALKER_IDS.includes(id) ? id : 'phantom', null, 'idle');
    img.replaceWith(wrap);
  },

  // 原創四行者 HUD／大廳 2D 頭像與動態姿勢 SVG（idle/run/slide/jump/fire/hurt），支援皮膚換色。
  renderAnimeWalkerSVG(walkerId = 'phantom', skinObj = null, pose = 'idle') {
    const sk = skinObj || this.OPERATOR_SKINS.op_default;
    const ac = (sk && sk.accentHex) || '#2cf4ff';
    const bd = (sk && sk.bodyHex) || '#253b5e';
    const vs = (sk && sk.visorHex) || '#2cf4ff';

    // Pose transforms & kinetic VFX layers
    let bodyTransform = '';
    let fxBack = '';
    let fxFront = '';
    if (pose === 'run') {
      bodyTransform = 'transform="translate(8, 2) rotate(9 110 130)"';
      fxBack = `<g stroke="${ac}" stroke-width="2.5" opacity="0.65"><line x1="12" y1="54" x2="62" y2="54"/><line x1="4" y1="88" x2="54" y2="88"/><line x1="18" y1="138" x2="72" y2="138"/><line x1="8" y1="180" x2="58" y2="180"/></g>`;
    } else if (pose === 'slide') {
      bodyTransform = 'transform="translate(10, 26) rotate(-22 110 150) scale(0.96, 0.92)"';
      fxBack = `<g stroke="#ffd038" stroke-width="3" opacity="0.85"><line x1="10" y1="212" x2="195" y2="188"/><line x1="25" y1="226" x2="210" y2="205"/></g>`;
      fxFront = `<g fill="#ffd038"><circle cx="42" cy="212" r="4"/><circle cx="78" cy="204" r="3"/><circle cx="155" cy="195" r="3.5"/><polygon points="28,220 56,208 48,224" fill="${ac}" opacity="0.8"/></g>`;
    } else if (pose === 'jump') {
      bodyTransform = 'transform="translate(0, -14)"';
      fxBack = `<g stroke="${ac}" stroke-width="2.5" opacity="0.6"><line x1="58" y1="228" x2="58" y2="184"/><line x1="110" y1="234" x2="110" y2="178"/><line x1="162" y1="228" x2="162" y2="184"/></g>`;
    } else if (pose === 'fire') {
      bodyTransform = 'transform="translate(-4, 2) rotate(-3 110 130)"';
      fxFront = `<polygon points="188,118 214,104 202,126 218,142 184,136" fill="#ffd038" opacity="0.9"/><circle cx="192" cy="126" r="10" fill="#fff" opacity="0.85"/>`;
    } else if (pose === 'hurt') {
      bodyTransform = 'transform="translate(-6, 6) rotate(-7 110 130)"';
      fxFront = `<rect x="0" y="0" width="220" height="240" fill="rgba(255,30,65,0.22)"/><path d="M22,26 L48,54 M194,30 L166,58" stroke="#ff3855" stroke-width="3.5"/>`;
    }

    // 《星蝕迴響》原創四行者（左右以角色自身為準：角色左＝畫面右）。母題：日蝕環＋迴響聲波。
    // 髮型、瞳色、瞳紋、面部記號屬人設紅線，不隨皮膚變色；預設戰服用原生配色，換皮膚時僅戰服主色／霓虹滾邊跟皮膚走。
    // 外觀總表集中在 GameData.WALKER_LOOKS，3D 模型／立繪／HUD 三端以該表為準。
    const native = !skinObj || sk.id === 'op_default';
    const starPts = (cx, cy, R, r, n = 5, rot = -Math.PI / 2) => {
      const s = [];
      for (let i = 0; i < n * 2; i++) {
        const a = rot + i * Math.PI / n, d = i % 2 ? r : R;
        s.push((cx + Math.cos(a) * d).toFixed(1) + ',' + (cy + Math.sin(a) * d).toFixed(1));
      }
      return s.join(' ');
    };
    const hexPts = (cx, cy, r, rot = -Math.PI / 2) => Array.from({ length: 6 }, (_, i) =>
      (cx + Math.cos(rot + i * Math.PI / 3) * r).toFixed(1) + ',' + (cy + Math.sin(rot + i * Math.PI / 3) * r).toFixed(1)).join(' ');
    const pair = g => `${g}<g transform="matrix(-1 0 0 1 220 0)">${g}</g>`;
    const intense = (pose === 'run' || pose === 'slide' || pose === 'fire' || pose === 'hurt');
    const poseMouth = pose === 'hurt' ? 'M102,108 Q110,102 118,108'
      : ((pose === 'fire' || pose === 'slide') ? 'M101,105 Q110,114 119,105 Z' : '');
    const mouth = (idle, stroke, w = 2) => poseMouth
      ? `<path d="${poseMouth}" fill="${pose === 'hurt' ? 'none' : '#fff'}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
      : idle;
    const L = (this.WALKER_LOOKS && this.WALKER_LOOKS[walkerId]) || this.WALKER_LOOKS.phantom;

    let charSvg = '';
    let glow = ac;
    if (walkerId === 'vanguard') {
      // ⚡ 熾弧 — 赤銅橘不對稱狼尾＋角色左側金尾長鬢｜額上推日蝕環護目鏡｜上挑銳眼＋琥珀日蝕環瞳｜角色左眉斷眉｜咧嘴笑｜炭黑飛行夾克＋背部雙推進翼
      const body = native ? L.body : bd;
      glow = native ? L.glow : ac;
      const eye = `
        <path d="M85,90 Q92,82 105,84 L104,94 Q95,96.5 88,94 Z" fill="#fff"/>
        <circle cx="96" cy="89.5" r="5.6" fill="#c46a06"/>
        <circle cx="96" cy="89.5" r="4.3" fill="${L.iris}"/>
        <circle cx="96" cy="89.5" r="2.4" fill="#2a1300"/>
        <circle cx="96" cy="89.5" r="2.5" fill="none" stroke="#fff3c2" stroke-width="0.9"/>
        <circle cx="98.4" cy="86.6" r="1.3" fill="#fff"/>
        <path d="M83,88 Q91,80 106,82.5 L106,85 Q93,82.5 85.5,90 Z" fill="#1f1612"/>
        <path d="M85,88 L80,83.6 L87,86 Z" fill="#1f1612"/>`;
      const brows = intense
        ? '<path d="M86,78.5 L104,81 M116,81 L122.6,79.9 M126.2,79.3 L134,78.5"/>'
        : '<path d="M87,78 Q95,74 104,77 M116,77 Q120,75.6 123,75.2 M126.6,75.1 Q130,75.7 133,78"/>';
      charSvg = `
        <!-- 背部雙推進翼＋尾焰 -->
        ${pair(`<polygon points="74,136 54,96 44,102 60,152" fill="#3a4152" stroke="${glow}" stroke-width="1.6"/><path d="M52,106 L64,134" stroke="${glow}" stroke-width="1.3" opacity="0.8"/><polygon points="51,192 63,192 57,${intense ? 226 : 210}" fill="${glow}" opacity="0.8"/><rect x="48" y="166" width="16" height="27" rx="4" fill="#3a4152" stroke="${glow}" stroke-width="1.5"/>`)}
        <!-- 後髮：短狼尾，頸後外翹 -->
        <path d="M78,70 Q74,108 70,128 L84,120 L82,134 L96,122 L110,128 L124,122 L138,134 L136,120 L150,128 Q146,108 142,70 Q140,38 110,38 Q80,38 78,70 Z" fill="${L.hairDark}" stroke="#7a2e14" stroke-width="1.3"/>
        <!-- 炭黑飛行夾克＋迴響聲波紋＋拉鍊 -->
        <path d="M58,236 L70,138 L96,126 L124,126 L150,138 L162,236 Z" fill="${body}" stroke="${glow}" stroke-width="2"/>
        <path d="M110,142 L110,236" stroke="#11141c" stroke-width="2"/>
        <path d="M76,180 L86,180 L90,170 L95,190 L100,164 L105,196 L110,172 L115,186 L120,176 L124,180 L144,180" fill="none" stroke="${glow}" stroke-width="2" stroke-linejoin="round"/>
        <!-- 頸部＋橘色高領 -->
        <rect x="101" y="110" width="18" height="18" rx="6" fill="${L.skinShade}"/>
        <path d="M93,120 L93,134 Q110,142 127,134 L127,120 Q110,128 93,120 Z" fill="${glow}" stroke="#7a2e14" stroke-width="1"/>
        <!-- 微尖臉 -->
        <path d="M82,72 Q82,104 110,122 Q138,104 138,72 Q138,44 110,44 Q82,44 82,72 Z" fill="${L.skin}"/>
        ${pair(eye)}
        <g stroke="#a5461f" stroke-width="2.2" fill="none" stroke-linecap="round">${brows}</g>
        ${pair('<ellipse cx="91" cy="100" rx="4" ry="1.8" fill="#ff9a7a" opacity="0.4"/>')}
        ${mouth('<path d="M99,104 Q110,115 121,104 Q110,108 99,104 Z" fill="#fff" stroke="#8a3b2b" stroke-width="1.8" stroke-linejoin="round"/>', '#8a3b2b')}
        <!-- 不對稱前髮（向角色左側掃）＋角色左側長鬢金色髮尾 -->
        <path d="M76,86 Q70,40 110,36 Q150,40 144,80 L140,70 L134,82 L128,64 L118,76 L112,58 L100,74 L92,62 L86,78 Z" fill="${L.hair}" stroke="#7a2e14" stroke-width="1.4"/>
        <path d="M136,62 Q150,80 146,112 Q144,124 138,132 Q140,112 134,96 Q130,82 134,66 Z" fill="${L.hair}" stroke="#7a2e14" stroke-width="1.2"/>
        <path d="M146,106 Q144,124 138,132 Q140,118 140.6,104 Z" fill="${L.hairTip}"/>
        <path d="M90,50 Q108,42 128,48" stroke="#ff9d66" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <!-- 額上推日蝕環護目鏡 -->
        <path d="M76,58 Q110,46 144,58" stroke="#2a2f3d" stroke-width="5" fill="none"/>
        ${pair(`<circle cx="98" cy="52" r="8.5" fill="#1b1f2a" stroke="#8d96aa" stroke-width="1.6"/><circle cx="98" cy="52" r="5" fill="#0b0d12"/><circle cx="98" cy="52" r="5.8" fill="none" stroke="${glow}" stroke-width="1.6"/>`)}
      `;
    } else if (walkerId === 'phantom') {
      // 📡 聆淵 — 冰銀側削短髮＋遮角色左眼長斜瀏海｜角色右眼單片聲納目鏡｜半闔冷靜眼＋冰青同心聲納瞳｜耳側聲納鰭｜下拉半臉面罩｜深海藍連帽斗篷
      const body = native ? L.body : bd;
      glow = native ? L.glow : ac;
      const look = intense ? 0 : 1.6; // 冷靜側視
      const eye = `
        <path d="M85,90 Q94,86 105,87 Q101,94 89,93.5 Z" fill="#fff"/>
        <circle cx="${96 + look}" cy="90" r="4.6" fill="#0f6f73"/>
        <circle cx="${96 + look}" cy="90" r="3.4" fill="${L.iris}"/>
        <circle cx="${96 + look}" cy="90" r="2.2" fill="none" stroke="#e6fffb" stroke-width="0.7"/>
        <circle cx="${96 + look}" cy="90" r="1" fill="#06302e"/>
        <circle cx="${97.8 + look}" cy="88.2" r="0.9" fill="#fff"/>
        <path d="M82,89.5 Q93,84.5 107,86 L107,88.6 Q94,87.2 84.5,91.6 Z" fill="#141b28"/>
        <path d="M90,93.6 Q96,95 102,93.6" stroke="#5d6a80" stroke-width="0.7" fill="none"/>
        <path d="${intense ? 'M87,80.5 L104,83' : 'M86,81 Q95,79.6 105,81.4'}" stroke="#8a97ad" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
      charSvg = `
        <!-- 深海藍斗篷＋放下的兜帽 -->
        <path d="M64,132 Q32,182 26,236 L194,236 Q188,182 156,132 Z" fill="#1b2f4a" stroke="${glow}" stroke-width="1.3"/>
        <path d="M70,130 Q110,150 150,130 Q146,108 110,108 Q74,108 70,130 Z" fill="#22385a" stroke="#3d5a80" stroke-width="1.4"/>
        <!-- 後髮：側削短髮 -->
        <path d="M80,74 Q78,100 84,112 L136,112 Q142,100 140,74 Q138,40 110,40 Q82,40 80,74 Z" fill="${L.hairDark}" stroke="#5a667c" stroke-width="1.2"/>
        <!-- 貼身偵察服＋聲納導線 -->
        <path d="M62,236 L74,136 L98,126 L122,126 L146,136 L158,236 Z" fill="${body}" stroke="#3d5a80" stroke-width="1.8"/>
        ${pair(`<path d="M86,142 L86,200 L97,212" stroke="${glow}" stroke-width="1.6" fill="none"/><circle cx="97" cy="212" r="2.2" fill="${glow}"/>`)}
        <!-- 頸部＋耳側聲納鰭 -->
        <rect x="102" y="108" width="16" height="20" rx="5" fill="${L.skinShade}"/>
        ${pair(`<path d="M83,76 L66,64 L70,80 L62,86 L83,90 Z" fill="#2a3e5c" stroke="${glow}" stroke-width="1.3"/><path d="M70,72 L81,80 M68,83 L81,86" stroke="${glow}" stroke-width="1"/>`)}
        <!-- 鵝蛋臉 -->
        <path d="M84,72 Q83,109 110,121 Q137,109 136,72 Q136,44 110,44 Q84,44 84,72 Z" fill="${L.skin}"/>
        ${pair(eye)}
        ${mouth('<path d="M104,107.5 L116,107.5" stroke="#9b6670" stroke-width="1.6" stroke-linecap="round"/>', '#9b6670', 1.6)}
        <!-- 下拉半臉面罩（立領＋聲波散熱孔） -->
        <path d="M88,114 Q110,128 132,114 L136,130 Q110,142 84,130 Z" fill="#26344c" stroke="${glow}" stroke-width="1.4"/>
        <path d="M97,125 h4 M105,127 h4 M113,127 h4 M121,125 h4" stroke="${glow}" stroke-width="1.4"/>
        <!-- 冰銀長斜瀏海（遮住角色左眼外側） -->
        <path d="M80,80 Q76,42 110,38 Q146,40 142,74 Q146,92 140,104 L134,98 Q132,90 126,86 Q120,82 114,76 Q100,70 92,62 Q86,70 84,82 Z" fill="${L.hair}" stroke="#5a667c" stroke-width="1.3"/>
        <path d="M100,46 Q126,58 138,96" stroke="#eef3fa" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <!-- 角色右眼（畫面左）單片聲納目鏡 -->
        <circle cx="96" cy="89.5" r="9.5" fill="${glow}" fill-opacity="0.12" stroke="${glow}" stroke-width="1.6"/>
        <path d="M86.5,89.5 L80,89.5 L74,82" stroke="${glow}" stroke-width="1.3" fill="none"/>
        <path d="M88,${intense ? 86 : 92} h16" stroke="${glow}" stroke-width="0.8" opacity="0.8"/>
      `;
    } else if (walkerId === 'aegis') {
      // 💉 織光 — 深紫羅蘭長捲髮＋角色右肩單側編辮｜紡錘髮夾＋三枚懸浮紡錘無人機與光纖織線｜圓潤溫柔眼＋珊瑚經緯網格瞳｜鼻樑雀斑｜張口暖笑｜奶白醫療風衣
      const body = native ? L.body : bd;
      glow = native ? L.glow : ac;
      const spindle = (x, y, rot, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><polygon points="0,-12 4,-3 4,3 0,12 -4,3 -4,-3" fill="#fff6ee" stroke="${glow}" stroke-width="1.4"/><rect x="-4" y="-1.2" width="8" height="2.4" fill="${glow}"/></g>`;
      const eye = `
        <path d="M85,87 Q95,80 105,85 L104.5,95 Q95,98.5 87,94.5 Z" fill="#fff"/>
        <ellipse cx="96" cy="90" rx="5.8" ry="6.6" fill="#c23a62"/>
        <ellipse cx="96" cy="90.4" rx="4.4" ry="5" fill="${L.iris}"/>
        <g stroke="#ffe6ee" stroke-width="0.6" opacity="0.9"><path d="M93.6,87.4 V93.4 M96,86.6 V94.2 M98.4,87.4 V93.4 M92.8,89 H99.2 M92.8,91.8 H99.2"/></g>
        <circle cx="98.8" cy="86.8" r="1.6" fill="#fff"/>
        <circle cx="93.6" cy="93.2" r="0.8" fill="#fff"/>
        <path d="M84,87 Q95,79.5 106,84 L106,86 Q95,82 86,90 Z" fill="#3b2458"/>
        <path d="${intense ? 'M88,77 Q96,75.5 104,78' : 'M87,77.5 Q96,72.5 104,76'}" stroke="${L.hairDark}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
      charSvg = `
        <!-- 三枚懸浮紡錘無人機＋光纖織線 -->
        <path d="M28,138 Q60,172 110,150 Q160,128 192,124 Q192,80 170,38" stroke="${glow}" stroke-width="1.2" fill="none" opacity="0.7" stroke-dasharray="${intense ? '2 3' : '0'}"/>
        ${spindle(28, 138, -20)}${spindle(192, 124, 15)}${spindle(170, 38, 40, 0.85)}
        <!-- 後髮：深紫羅蘭長捲髮 -->
        <path d="M74,74 Q70,40 110,36 Q150,40 146,74 Q154,120 150,170 Q140,180 134,168 Q138,130 132,112 L88,112 Q82,130 86,168 Q80,180 70,170 Q66,120 74,74 Z" fill="${L.hairDark}" stroke="#3a2470" stroke-width="1.3"/>
        <!-- 奶白醫療風衣＋珊瑚內襯＋織結徽記＋縫線 -->
        <path d="M60,236 L74,136 L110,126 L146,136 L160,236 Z" fill="${body}" stroke="${native ? '#d9a9bf' : glow}" stroke-width="2"/>
        <path d="M98,128 L110,160 L122,128 Z" fill="${glow}" opacity="0.85"/>
        <g transform="translate(110 186)" fill="none" stroke="${glow}" stroke-width="2"><circle r="9"/><path d="M-9,0 Q0,-12 9,0 Q0,12 -9,0 Z M0,-9 Q12,0 0,9 Q-12,0 0,-9 Z"/></g>
        <path d="M76,150 L80,236 M144,150 L140,236" stroke="#d9a9bf" stroke-width="1.2" stroke-dasharray="3 3"/>
        <!-- 柔和圓臉 -->
        <rect x="103" y="110" width="14" height="18" rx="5" fill="${L.skinShade}"/>
        <path d="M80,76 Q80,114 110,121 Q140,114 140,76 Q140,46 110,46 Q80,46 80,76 Z" fill="${L.skin}"/>
        ${pair(eye)}
        ${pair('<ellipse cx="87" cy="101" rx="4.4" ry="2" fill="#ff9fb6" opacity="0.45"/><g fill="#c98a6e"><circle cx="101" cy="98.6" r="0.8"/><circle cx="98" cy="100.4" r="0.7"/><circle cx="102.6" cy="101.2" r="0.65"/></g>')}
        ${mouth('<path d="M103,105.5 Q110,112.5 117,105.5 Q110,107.5 103,105.5 Z" fill="#e0607a" stroke="#a24a5c" stroke-width="1.2" stroke-linejoin="round"/>', '#a24a5c', 1.8)}
        <!-- 中分柔波前髮 -->
        <path d="M76,88 Q70,42 110,40 Q150,42 144,88 Q140,72 132,66 Q124,60 114,52 L110,57 L106,52 Q96,60 88,66 Q80,72 76,88 Z" fill="${L.hair}" stroke="#3a2470" stroke-width="1.3"/>
        <path d="M90,52 Q100,46 107,48 M113,48 Q122,46 130,52" stroke="#b49bf0" stroke-width="2" fill="none" stroke-linecap="round"/>
        <!-- 角色右肩（畫面左）單側編辮＋珊瑚髮繩 -->
        <g fill="${L.hair}" stroke="#3a2470" stroke-width="1.1"><ellipse cx="80" cy="112" rx="7" ry="9"/><ellipse cx="78" cy="128" rx="7" ry="9"/><ellipse cx="76" cy="144" rx="6.5" ry="8.5"/><ellipse cx="74" cy="159" rx="6" ry="8"/></g>
        <rect x="68" y="165" width="12" height="5" rx="2" fill="${glow}"/>
        <path d="M74,170 L70,184 M74,170 L78,184" stroke="${L.hair}" stroke-width="3" stroke-linecap="round"/>
        <!-- 角色左側（畫面右）紡錘髮夾 -->
        ${spindle(136, 60, 35, 0.7)}
      `;
    } else if (walkerId === 'nova') {
      // 🎧 星瀾 — 銀白雙馬尾＋碎瀏海｜青粉雙色耳機＋粉色天線｜額前青色四芒星｜水藍大圓瞳｜靛藍立領外套＋白內高領
      const body = native ? L.body : bd;
      glow = native ? L.glow : ac;
      const eye = `
        <path d="M84,88 Q95,79 106,85 L105,96 Q95,99.5 86.5,95.5 Z" fill="#fff"/>
        <ellipse cx="96" cy="90.5" rx="5.8" ry="6.8" fill="#1a6fd0"/>
        <ellipse cx="96" cy="91" rx="4.4" ry="5.2" fill="${L.iris}"/>
        <ellipse cx="96" cy="93" rx="2.8" ry="2.2" fill="#c8f6ff" opacity="0.75"/>
        <circle cx="96" cy="90" r="1.8" fill="#0b2a55"/>
        <circle cx="98.6" cy="87.2" r="1.7" fill="#fff"/>
        <circle cx="93.8" cy="93.6" r="0.8" fill="#fff"/>
        <path d="M83,87.5 Q95,78.5 107,84 L107,86.2 Q95,81.5 85.5,90 Z" fill="#2a3150"/>
        <path d="${intense ? 'M88,79 Q96,77 104,79' : 'M88,77.5 Q96,73.5 104,76.5'}" stroke="#9aa4bc" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
      charSvg = `
        <!-- 銀白雙馬尾（耳機後方垂下） -->
        ${pair(`<path d="M72,66 Q48,78 46,128 Q44,170 58,200 Q60,172 64,152 Q70,118 80,94 Z" fill="${L.hairDark}" stroke="#8a93ab" stroke-width="1.2"/><path d="M60,96 Q54,140 58,182" stroke="${L.hairTip}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`)}
        <path d="M78,74 Q76,104 82,116 L138,116 Q144,104 142,74 Q140,40 110,40 Q80,40 78,74 Z" fill="${L.hairDark}" stroke="#8a93ab" stroke-width="1.2"/>
        <!-- 靛藍立領外套＋青色滾邊＋四芒星徽 -->
        <path d="M60,236 L72,136 L98,126 L122,126 L148,136 L160,236 Z" fill="${body}" stroke="${glow}" stroke-width="2"/>
        <path d="M98,122 L98,150 L110,158 L122,150 L122,122 Z" fill="#e8eef8" stroke="#9fb0c8" stroke-width="1.2"/>
        ${pair(`<polygon points="70,138 98,126 97,152 80,162" fill="${body}" stroke="${glow}" stroke-width="2"/><polygon points="${starPts(84, 184, 6, 2.2, 4)}" fill="${glow}"/>`)}
        <rect x="102" y="108" width="16" height="18" rx="5" fill="${L.skinShade}"/>
        <!-- 圓潤臉 -->
        <path d="M81,76 Q81,112 110,121 Q139,112 139,76 Q139,46 110,46 Q81,46 81,76 Z" fill="${L.skin}"/>
        ${pair(eye)}
        ${pair('<ellipse cx="88" cy="101" rx="4.4" ry="1.9" fill="#ff9fb6" opacity="0.45"/>')}
        ${mouth('<path d="M105,106 Q110,109.5 115,106" stroke="#c0707a" stroke-width="1.6" fill="none" stroke-linecap="round"/>', '#c0707a', 1.8)}
        <!-- 碎瀏海＋鬢髮 -->
        <path d="M76,90 Q70,40 110,38 Q150,40 144,90 L138,74 L132,80 L126,66 L118,78 L112,60 L104,78 L96,64 L90,80 L84,72 Z" fill="${L.hair}" stroke="#8a93ab" stroke-width="1.3"/>
        ${pair(`<path d="M80,70 Q73,96 78,120 Q84,106 86,84 Z" fill="${L.hair}" stroke="#8a93ab" stroke-width="1"/>`)}
        <path d="M92,50 Q108,42 128,50" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.85"/>
        <!-- 青粉雙色耳機＋粉色天線 -->
        <path d="M74,78 Q72,34 110,32 Q148,34 146,78" stroke="#2b3450" stroke-width="3" fill="none"/>
        ${pair(`<polygon points="70,64 62,44 76,58" fill="#ff6fc8" stroke="#a83a86" stroke-width="0.8"/><rect x="64" y="72" width="15" height="28" rx="6" fill="#2b3450" stroke="${glow}" stroke-width="1.6"/><circle cx="71.5" cy="86" r="5.4" fill="#ff6fc8"/><circle cx="71.5" cy="86" r="2.4" fill="#fff" opacity="0.7"/>`)}
        <!-- 額前青色四芒星 -->
        <polygon points="${starPts(110, 56, 7, 2.2, 4)}" fill="${glow}" stroke="#fff" stroke-width="0.8"/>
      `;
    } else if (walkerId === 'umbra') {
      // 🐾 月絨 — 柔霧紫蓬鬆短髮＋微翹呆毛｜大圓紫羅蘭眼＋溫順下垂眉｜淺粉唇溫和笑｜奶白高領戰術衣＋淡紫導線｜絨毛通訊件
      const body = native ? L.body : bd;
      glow = native ? L.glow : ac;
      const eye = `
        <path d="M84,88 Q95,80 106,85.5 L105,95.5 Q95,98.5 86.5,95 Z" fill="#fff"/>
        <ellipse cx="96" cy="90.5" rx="5.8" ry="6.6" fill="#6a5acd"/>
        <ellipse cx="96" cy="91" rx="4.4" ry="5" fill="${L.iris}"/>
        <ellipse cx="96" cy="92.8" rx="2.6" ry="2" fill="#e6e0ff" opacity="0.7"/>
        <circle cx="96" cy="90.4" r="1.7" fill="#2a2050"/>
        <circle cx="98.5" cy="87.6" r="1.6" fill="#fff"/>
        <path d="M83,88 Q95,79.5 107,84.5 L107,86.6 Q95,82.4 85.5,90.4 Z" fill="#5a4ab0"/>
        <path d="${intense ? 'M88,80.5 L104,82' : 'M88,79.5 Q96,78 104,79.5'}" stroke="#8a7ab0" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
      charSvg = `
        <!-- 柔霧紫蓬鬆短髮（後髮） -->
        <path d="M76,78 Q70,36 110,34 Q150,36 144,78 Q148,110 138,124 L82,124 Q72,110 76,78 Z" fill="${L.hairDark}" stroke="#8a7ab0" stroke-width="1.2"/>
        <!-- 奶白高領戰術衣＋淡紫導線 -->
        <path d="M60,236 L72,138 L98,128 L122,128 L148,138 L160,236 Z" fill="${body}" stroke="#c4b8dc" stroke-width="2"/>
        ${pair(`<path d="M84,150 L88,236" stroke="${glow}" stroke-width="1.6" fill="none"/><path d="M100,142 L104,200" stroke="${glow}" stroke-width="1" opacity="0.6"/>`)}
        <rect x="102" y="110" width="16" height="18" rx="5" fill="${L.skinShade}"/>
        <path d="M95,116 L95,140 Q110,148 125,140 L125,116 Q110,124 95,116 Z" fill="#fbfaff" stroke="${glow}" stroke-width="1.4"/>
        <!-- 柔和圓臉 -->
        <path d="M81,76 Q81,112 110,121 Q139,112 139,76 Q139,46 110,46 Q81,46 81,76 Z" fill="${L.skin}"/>
        ${pair(eye)}
        ${pair('<ellipse cx="88" cy="101" rx="4.4" ry="1.9" fill="#ff9fb6" opacity="0.4"/>')}
        ${mouth('<path d="M104.5,106 Q110,110.5 115.5,106" stroke="#c0707a" stroke-width="1.6" fill="none" stroke-linecap="round"/>', '#c0707a', 1.8)}
        <!-- 蓬鬆碎瀏海＋微翹呆毛 -->
        <path d="M74,90 Q68,38 110,36 Q152,38 146,90 L140,78 L134,80 L128,68 L120,78 L114,62 L108,76 L100,62 L94,78 L88,70 L82,82 Z" fill="${L.hair}" stroke="#8a7ab0" stroke-width="1.3"/>
        <path d="M102,38 Q108,20 118,24 Q112,34 110,38" fill="${L.hair}" stroke="#8a7ab0" stroke-width="1"/>
        ${pair(`<path d="M86,86 L82,112 L92,108 L94,88 Z" fill="${L.hair}" stroke="#8a7ab0" stroke-width="1.1"/>`)}
        <path d="M90,50 Q108,42 130,50" stroke="${L.hairTip}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <!-- 絨毛通訊件 -->
        ${pair(`<circle cx="82" cy="92" r="6" fill="${L.hairTip}" stroke="#8a7ab0" stroke-width="0.8"/><circle cx="82" cy="92" r="2.5" fill="#fff" opacity="0.7"/>`)}
      `;
    } else if (walkerId === 'solis') {
      // 🐾 陽絨 — 蜂蜜金蓬鬆短髮＋微翹呆毛｜大圓水藍眼＋溫暖彎眉｜淺橘腮紅開朗笑｜米白立領戰服＋淡金肩帶｜絨毛通訊件
      const body = native ? L.body : bd;
      glow = native ? L.glow : ac;
      const eye = `
        <path d="M84,88 Q95,80 106,85.5 L105,95.5 Q95,98.5 86.5,95 Z" fill="#fff"/>
        <ellipse cx="96" cy="90.5" rx="5.8" ry="6.6" fill="#2a8db0"/>
        <ellipse cx="96" cy="91" rx="4.4" ry="5" fill="${L.iris}"/>
        <ellipse cx="96" cy="92.8" rx="2.6" ry="2" fill="#c8f0ff" opacity="0.7"/>
        <circle cx="96" cy="90.4" r="1.7" fill="#0a3048"/>
        <circle cx="98.5" cy="87.6" r="1.6" fill="#fff"/>
        <path d="M83,88 Q95,79.5 107,84.5 L107,86.6 Q95,82.4 85.5,90.4 Z" fill="#5a3e1a"/>
        <path d="${intense ? 'M88,79.5 Q96,78 104,79.5' : 'M88,78 Q96,74.5 104,77'}" stroke="#c49a4a" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
      charSvg = `
        <!-- 蜂蜜金蓬鬆短髮（後髮） -->
        <path d="M76,78 Q70,36 110,34 Q150,36 144,78 Q148,110 138,124 L82,124 Q72,110 76,78 Z" fill="${L.hairDark}" stroke="#bfa050" stroke-width="1.2"/>
        <!-- 米白立領戰服＋淡金肩帶 -->
        <path d="M60,236 L72,138 L98,128 L122,128 L148,138 L160,236 Z" fill="${body}" stroke="#d9c070" stroke-width="2"/>
        <path d="M74,142 Q100,164 118,236" stroke="${glow}" stroke-width="5" fill="none" opacity="0.85"/>
        ${pair(`<path d="M80,150 L84,236" stroke="#e8d08a" stroke-width="1.2" stroke-dasharray="4 3"/>`)}
        <rect x="102" y="110" width="16" height="18" rx="5" fill="${L.skinShade}"/>
        <path d="M95,116 L95,140 Q110,148 125,140 L125,116 Q110,124 95,116 Z" fill="#fffdf8" stroke="#d9c070" stroke-width="1.4"/>
        <!-- 柔和圓臉 -->
        <path d="M81,76 Q81,112 110,121 Q139,112 139,76 Q139,46 110,46 Q81,46 81,76 Z" fill="${L.skin}"/>
        ${pair(eye)}
        ${pair('<ellipse cx="88" cy="101" rx="4.4" ry="1.9" fill="#ffab9a" opacity="0.42"/>')}
        ${mouth('<path d="M104.5,106 Q110,110.5 115.5,106" stroke="#c0706a" stroke-width="1.6" fill="none" stroke-linecap="round"/>', '#c0706a', 1.8)}
        <!-- 蓬鬆碎瀏海＋微翹呆毛 -->
        <path d="M74,90 Q68,38 110,36 Q152,38 146,90 L140,78 L134,80 L128,68 L120,78 L114,62 L108,76 L100,62 L94,78 L88,70 L82,82 Z" fill="${L.hair}" stroke="#bfa050" stroke-width="1.3"/>
        <path d="M102,38 Q108,20 118,24 Q112,34 110,38" fill="${L.hair}" stroke="#bfa050" stroke-width="1"/>
        ${pair(`<path d="M86,86 L82,112 L92,108 L94,88 Z" fill="${L.hair}" stroke="#bfa050" stroke-width="1.1"/>`)}
        <path d="M90,50 Q108,42 130,50" stroke="${L.hairTip}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <!-- 絨毛通訊件 -->
        ${pair(`<circle cx="82" cy="92" r="6" fill="${L.hairTip}" stroke="#bfa050" stroke-width="0.8"/><circle cx="82" cy="92" r="2.5" fill="#fff" opacity="0.7"/>`)}
      `;
    } else if (walkerId === 'vulcan') {
      // 🔥 玄燼 — 黑色刺蝟短髮＋赤紅挑染｜雙側赤紅彎角飾｜黑金額帶（金鉚釘＋四芒星）｜金色銳瞳＋下壓濃眉｜黑金重裝高領＋肩甲
      const body = native ? L.body : bd;
      glow = native ? L.glow : ac;
      const eye = `
        <path d="M85,90 Q95,85 106,87.5 L105,94 Q95,95.5 87.5,93.5 Z" fill="#fff"/>
        <circle cx="96.5" cy="90.4" r="4.4" fill="#b07a06"/>
        <circle cx="96.5" cy="90.4" r="3.3" fill="${L.iris}"/>
        <circle cx="96.5" cy="90.4" r="1.5" fill="#2a1800"/>
        <circle cx="98.2" cy="88.6" r="1" fill="#fff"/>
        <path d="M83,89 Q95,83.5 107,86.5 L107,88.6 Q95,86.4 85.5,91.4 Z" fill="#0e0e14"/>`;
      const brow = `<polygon points="${intense ? '84,79 106,85 106,88.4 85,82.6' : '84,80 106,84.6 106,87.6 85,83.4'}" fill="#0e0e14"/>`;
      charSvg = `
        <!-- 雙側赤紅彎角飾＋刺蝟後髮 -->
        ${pair(`<path d="M78,62 Q54,52 46,26 Q64,42 84,50 Z" fill="#e0283a" stroke="#7a0e18" stroke-width="1.2"/>`)}
        <path d="M72,82 L52,64 L72,62 L58,36 L84,46 L86,22 L102,40 L114,18 L122,40 L142,24 L140,48 L164,42 L150,64 L170,80 L148,82 Q142,40 110,40 Q78,40 72,82 Z" fill="${L.hairDark}" stroke="#000" stroke-width="1.2"/>
        <!-- 黑金重裝高領＋肩甲＋燼核導線 -->
        <path d="M54,236 L66,134 L98,124 L122,124 L154,134 L166,236 Z" fill="${body}" stroke="#c99a2e" stroke-width="2"/>
        ${pair(`<path d="M38,154 Q42,126 78,126 L84,156 Q62,150 40,164 Z" fill="#2a2a34" stroke="#c99a2e" stroke-width="2"/><path d="M46,142 L74,134" stroke="${glow}" stroke-width="1.6"/>`)}
        <path d="M110,150 L110,236" stroke="${glow}" stroke-width="2.2"/>
        <polygon points="${starPts(110, 176, 8, 3, 4)}" fill="#e8b830" stroke="#7a5a10" stroke-width="0.8"/>
        <rect x="100" y="106" width="20" height="20" rx="5" fill="${L.skinShade}"/>
        <path d="M91,112 L89,140 L110,147 L131,140 L129,112 Q110,121 91,112 Z" fill="#14141a" stroke="#c99a2e" stroke-width="1.4"/>
        <!-- 俐落下顎 -->
        <path d="M80,70 L81,100 L98,118 L122,118 L139,100 L140,70 Q140,42 110,42 Q80,42 80,70 Z" fill="${L.skin}"/>
        ${pair(eye)}
        ${mouth('<path d="M104,108 L116,108" stroke="#7a4a3a" stroke-width="1.8" stroke-linecap="round"/>', '#7a4a3a', 2)}
        <!-- 刺蝟前髮（中線分岔，不遮眼） -->
        <path d="M76,70 L70,90 L84,76 L86,82 L96,72 L96,82 L106,72 L110,88 L114,72 L124,82 L124,72 L134,82 L136,76 L150,90 L144,70 Q148,36 110,34 Q72,36 76,70 Z" fill="${L.hair}" stroke="#000" stroke-width="1.1"/>
        ${pair(brow)}
        <!-- 黑金額帶＋金鉚釘＋中央四芒星 -->
        <path d="M74,60 Q110,48 146,60 L146,70 Q110,58 74,70 Z" fill="#1a1a22" stroke="#c99a2e" stroke-width="1.3"/>
        ${pair('<rect x="82" y="60.5" width="6" height="5" rx="1" fill="#e8b830"/><rect x="94" y="57" width="6" height="5" rx="1" fill="#e8b830"/>')}
        <polygon points="${starPts(110, 58.5, 6.5, 2, 4)}" fill="#ffd34a" stroke="#7a5a10" stroke-width="0.6"/>
        <!-- 一縷赤紅挑染 -->
        <path d="M118,24 Q130,40 124,60" stroke="#e0283a" stroke-width="5" fill="none" stroke-linecap="round"/>
      `;
    } else {
      // 🛡️ 穹盾 — 栗棕後梳短髮＋角色左側雙剃線｜角色右眉戰地膠布｜濃平眉＋橄欖綠六角蜂巢瞳｜角色左頰戰術頜甲｜下巴鬍渣｜單側上揚笑｜墨綠重甲＋背掛六角塔盾
      const body = native ? L.body : bd;
      glow = native ? L.glow : ac;
      const eye = `
        <path d="M86,89 Q95,85.5 105,87 L104,93 Q95,94.5 88,93 Z" fill="#fff"/>
        <circle cx="96.5" cy="90" r="4" fill="#4f7d1e"/>
        <circle cx="96.5" cy="90" r="2.9" fill="${L.iris}"/>
        <polygon points="${hexPts(96.5, 90, 1.9)}" fill="none" stroke="#1d2a08" stroke-width="0.8"/>
        <circle cx="96.5" cy="90" r="0.8" fill="#1d2a08"/>
        <circle cx="98.2" cy="88" r="0.9" fill="#fff"/>
        <path d="M84,88.8 Q95,84 106,86 L106,88.2 Q95,86.6 86,90.8 Z" fill="#2a1a10"/>
        <polygon points="${intense ? '84,80.5 106,84 106,87.4 85,84.5' : '84,81.5 106,82 106,85.6 85,85'}" fill="#3a2414"/>`;
      charSvg = `
        <!-- 背掛六角塔盾 -->
        <polygon points="${hexPts(110, 150, 84)}" fill="#2a3326" stroke="#8a9a6e" stroke-width="2.4"/>
        <polygon points="${hexPts(110, 150, 70)}" fill="none" stroke="${glow}" stroke-width="1.4" opacity="0.7"/>
        <!-- 墨綠重裝甲 -->
        <path d="M52,236 L64,130 L156,130 L168,236 Z" fill="#20261c" stroke="#3b4632" stroke-width="2"/>
        <path d="M70,236 L76,142 L110,134 L144,142 L150,236 Z" fill="${body}" stroke="#8a9a6e" stroke-width="2"/>
        <path d="M80,180 L140,180 M82,208 L138,208" stroke="#8a9a6e" stroke-width="2"/>
        ${pair(`<path d="M38,150 Q42,124 78,124 L82,152 Q60,150 40,162 Z" fill="${body}" stroke="${native ? '#c9b37a' : glow}" stroke-width="2.2"/><path d="M46,140 L72,134" stroke="${glow}" stroke-width="1.6"/>`)}
        <polygon points="${hexPts(110, 160, 10)}" fill="#c9b37a" stroke="#f0e6c0" stroke-width="1.3"/>
        <polygon points="${hexPts(110, 160, 5.5)}" fill="${glow}"/>
        <!-- 硬朗下顎（小麥膚） -->
        <rect x="97" y="108" width="26" height="22" rx="5" fill="${L.skinShade}"/>
        <path d="M79,68 L80,100 L97,118 L123,118 L140,100 L141,68 Q141,40 110,40 Q79,40 79,68 Z" fill="${L.skin}"/>
        <g fill="#8a5a3e" opacity="0.5"><circle cx="102" cy="114.5" r="0.7"/><circle cx="106" cy="116.5" r="0.7"/><circle cx="110" cy="117" r="0.7"/><circle cx="114" cy="116.5" r="0.7"/><circle cx="104" cy="112" r="0.6"/><circle cx="116" cy="112" r="0.6"/><circle cx="110" cy="113.5" r="0.6"/></g>
        ${pair(eye)}
        <!-- 角色右眉（畫面左）戰地膠布 -->
        <g transform="rotate(-18 94 76)"><rect x="87" y="72.5" width="14" height="7" rx="1.5" fill="#eadcc2" stroke="#b8a582" stroke-width="0.8"/><path d="M92,74 v4 M96,74 v4" stroke="#b8a582" stroke-width="0.6"/></g>
        ${mouth('<path d="M101,108 Q110,111 119,105.5" fill="none" stroke="#6e3f2c" stroke-width="2.2" stroke-linecap="round"/>', '#6e3f2c', 2.2)}
        <!-- 角色左頰（畫面右）戰術頜甲 -->
        <path d="M140,84 L144,104 L126,122 L118,122 L120,116 L136,100 L136,84 Z" fill="#59654a" stroke="${glow}" stroke-width="1.3"/>
        <!-- 栗棕後梳短髮＋角色左側雙剃線 -->
        <path d="M76,78 Q72,44 96,34 Q118,26 138,38 Q148,48 144,78 L140,64 Q130,52 110,50 Q90,52 82,64 Z" fill="${L.hair}" stroke="#3e2414" stroke-width="1.4"/>
        <path d="M88,46 Q106,36 132,42 M92,54 Q112,44 136,52" stroke="${L.hairTip}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <path d="M136,62 L143,58 M137,68 L144,64" stroke="${L.skin}" stroke-width="1.4"/>
      `;
    }

    return `
      <svg viewBox="0 0 220 240" class="anime-walker-svg pose-${pose}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="awBg_${walkerId}_${pose}" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="${glow}" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#060c1a" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="110" cy="120" r="105" fill="url(#awBg_${walkerId}_${pose})"/>
        ${fxBack}
        <g ${bodyTransform}>
          ${charSvg}
        </g>
        ${fxFront}
      </svg>
    `;
  },

  // Cyberpunk NPC Mission Givers & Battle Pass Tasks
  NPCS: {
    zero:  { id: 'zero',  name: '情报官 · 零点', role: '断层侦察部', icon: '👩‍💻', color: '#2cf4ff', quote: '“断层里每多消灭一名敌对目标，我们的信号就更清晰一分。”' },
    anvil: { id: 'anvil', name: '军械商 · 铁砧', role: '黑市军工坊', icon: '🧔‍♂️', color: '#ffd038', quote: '“别光顾着打架，去交易行倒腾几笔好货，断层币才会滚滚来！”' },
    orbit: { id: 'orbit', name: '赛季特使 · 辰枢', role: 'S1 手册总署', icon: '🕵️‍♀️', color: '#ff5ca8', quote: '“完成手册专属任务可拿海量手册积分，免费肝满 25 级拿全套金色皮肤！”' },
    striker:  { id: 'striker',  name: '突击队长 · 烈弧', role: '前线突击营', icon: '🔥', avatar: 'icons/portrait_vanguard.webp', color: '#ff6b3d', quote: '“怕了就别进断层——跟着我，杀出一条血路！”' },
    medic:    { id: 'medic',    name: '战地医官 · 白鸦', role: '战术医疗组', icon: '🩺', avatar: 'icons/portrait_aegis.webp',   color: '#4dffb8', quote: '“活着撤离才算数，我的药箱永远给你留着。”' },
    runner:   { id: 'runner',   name: '情报掮客 · 夜莺', role: '地下情报网', icon: '🕊️', avatar: 'icons/portrait_phantom.webp', color: '#b07bff', quote: '“消息就是筹码，替我跑腿，情报与子弹都好说。”' },
    engineer: { id: 'engineer', name: '装备工程师 · 齿轮', role: '装备改造局', icon: '⚙️', avatar: 'icons/portrait_bastion.webp', color: '#ffd038', quote: '“给我材料，我让你手上的家伙脱胎换骨。”' }
  },
  // Gear Ticket System (战备券: 基础每5小时自动补发1张，精锐/至尊靠任务与赛季手册获得；每次提供4套不同枪械方案并支持花钱刷新！)
  GEAR_TICKETS: {
    basic: {
      id: 'basic', name: '🟢 基础战备券', color: '#38d986',
      refillHours: 5, maxHold: 5, refreshCost: 1500,
      desc: '每 5 小时自动补发 1 张（上限 5 张）。提供 4 套 Lv.1~Lv.2 轻装方案任选，可花 ✦1,500 刷新！',
      kit: { weapon: 'mp5', mag: 'mag_std', spareMags: 2, rig: 'rig_lv1', armor: 'armor_lv1', helmet: 'helmet_lv1', backpack: 'bag_lv1', ammo: 'ammo_lv1', ammoAmt: 90, medkit: 2, shield_cell: 2 }
    },
    elite: {
      id: 'elite', name: '🔵 精锐战备券', color: '#38a8ff',
      refillHours: 0, maxHold: 99, refreshCost: 4000,
      desc: '通过任务或赛季手册获得。提供 4 套 Lv.2~Lv.3 精锐突击方案任选，可花 ✦4,000 刷新！',
      kit: { weapon: 'm4a1', mag: 'mag_ext', spareMags: 3, rig: 'rig_lv2', armor: 'armor_lv3', helmet: 'helmet_lv3', backpack: 'bag_lv2', ammo: 'ammo_lv3', ammoAmt: 120, medkit: 3, shield_cell: 3 }
    },
    legend: {
      id: 'legend', name: '🟡 至尊战备券', color: '#ffd038',
      refillHours: 0, maxHold: 99, refreshCost: 8000,
      desc: '通过高难任务或赛季手册获得。提供 4 套 Lv.4~Lv.5 满改神装方案任选，可花 ✦8,000 刷新！',
      kit: { weapon: 'm4a1', mag: 'mag_quantum', spareMags: 3, rig: 'rig_lv4', armor: 'armor_lv4', helmet: 'helmet_lv4', backpack: 'bag_lv4', ammo: 'ammo_lv4', ammoAmt: 180, medkit: 4, shield_cell: 4 }
    }
  },

  rollGearTicketOptions(tier = 'basic') {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const pools = {
      basic: [
        { role: '⚡ 巷战冲锋套', weapons: ['mp5', 'revolver357'], mags: ['mag_std', 'mag_fast'], rigs: ['rig_lv1'], armors: ['armor_lv1', 'armor_lv2'], helmets: ['helmet_lv1', 'helmet_lv2'], bags: ['bag_scout', 'bag_lv1'], ammos: ['ammo_lv1', 'ammo_lv2'], ammoAmt: 90, med: 2, sh: 2, modLv: 1 },
        { role: '🔫 均衡突击套', weapons: ['ak47', 'm4a1'],       mags: ['mag_std', 'mag_fast'], rigs: ['rig_lv1', 'rig_lv2'], armors: ['armor_lv1', 'armor_lv2'], helmets: ['helmet_lv1'],              bags: ['bag_lv1'], ammos: ['ammo_lv1', 'ammo_lv2'], ammoAmt: 90, med: 2, sh: 2, modLv: 1 },
        { role: '💥 破点霰弹套', weapons: ['m870'],               mags: ['mag_std', 'mag_ext'],  rigs: ['rig_lv1', 'rig_lv2'], armors: ['armor_lv2', 'armor_lv1'], helmets: ['helmet_lv1', 'helmet_lv2'], bags: ['bag_lv1', 'bag_lv2'], ammos: ['ammo_lv1', 'ammo_lv2'], ammoAmt: 75, med: 3, sh: 2, modLv: 1 },
        { role: '🎯 轻装侦察套', weapons: ['m24', 'ak47'],        mags: ['mag_std', 'mag_fast'], rigs: ['rig_lv1'], armors: ['armor_lv1'],              helmets: ['helmet_lv2', 'helmet_lv1'], bags: ['bag_lv2', 'bag_lv1'], ammos: ['ammo_lv2', 'ammo_lv1'], ammoAmt: 60, med: 2, sh: 2, modLv: 1 }
      ],
      elite: [
        { role: '🔥 满配突击步枪套', weapons: ['m4a1', 'ak47'],   mags: ['mag_ext', 'mag_fast'],    rigs: ['rig_lv2', 'rig_lv3'], armors: ['armor_lv3', 'armor_lv2'], helmets: ['helmet_lv3', 'helmet_lv2'], bags: ['bag_lv2', 'bag_tactical'], ammos: ['ammo_lv3', 'ammo_lv2'], ammoAmt: 120, med: 3, sh: 3, modLv: 2 },
        { role: '⚡ 极速清楼冲锋套', weapons: ['mp5', 'm870'],    mags: ['mag_drum', 'mag_ext'],    rigs: ['rig_lv3', 'rig_lv2'], armors: ['armor_lv3'],              helmets: ['helmet_lv3'],               bags: ['bag_tactical', 'bag_lv3'], ammos: ['ammo_lv3'],             ammoAmt: 140, med: 3, sh: 3, modLv: 2 },
        { role: '🎯 精准狙击压制套', weapons: ['m24', 'm4a1'],    mags: ['mag_fast', 'mag_ext'],    rigs: ['rig_lv2'],            armors: ['armor_lv2', 'armor_lv3'], helmets: ['helmet_lv3'],               bags: ['bag_lv2', 'bag_tactical'], ammos: ['ammo_lv3', 'ammo_lv4'], ammoAmt: 90,  med: 3, sh: 3, modLv: 2 },
        { role: '🛡️ 重甲破门突击套', weapons: ['ak47', 'm870'],   mags: ['mag_ext', 'mag_drum'],    rigs: ['rig_lv3'],            armors: ['armor_lv3', 'armor_lv4'], helmets: ['helmet_lv2', 'helmet_lv3'], bags: ['bag_tactical', 'bag_lv3'], ammos: ['ammo_lv3'],             ammoAmt: 120, med: 4, sh: 3, modLv: 2 }
      ],
      legend: [
        { role: '👑 满改星蚀步枪神装', weapons: ['m4a1', 'ak47'], mags: ['mag_quantum', 'mag_drum'], rigs: ['rig_lv4', 'rig_lv3'], armors: ['armor_lv4', 'armor_lv5'], helmets: ['helmet_lv4', 'helmet_lv5'], bags: ['bag_lv4', 'bag_lv5'], ammos: ['ammo_lv4', 'ammo_lv5'], ammoAmt: 180, med: 4, sh: 4, modLv: 3 },
        { role: '☄️ 天璇光束狙神套',   weapons: ['m24'],          mags: ['mag_quantum', 'mag_fast'], rigs: ['rig_lv3', 'rig_lv4'], armors: ['armor_lv4', 'armor_lv5'], helmets: ['helmet_lv5', 'helmet_lv4'], bags: ['bag_lv3', 'bag_lv4'], ammos: ['ammo_lv5', 'ammo_lv4'], ammoAmt: 120, med: 4, sh: 4, modLv: 3 },
        { role: '⚡ 裂空重火弹鼓套',   weapons: ['mp5', 'm870'],  mags: ['mag_drum', 'mag_quantum'], rigs: ['rig_lv4'],            armors: ['armor_lv5', 'armor_lv4'], helmets: ['helmet_lv4', 'helmet_lv5'], bags: ['bag_lv4', 'bag_lv5'], ammos: ['ammo_lv4', 'ammo_lv5'], ammoAmt: 200, med: 5, sh: 4, modLv: 3 },
        { role: '🔥 断层全能特战套',   weapons: ['ak47', 'm4a1'], mags: ['mag_quantum', 'mag_ext'],  rigs: ['rig_lv4', 'rig_lv3'], armors: ['armor_lv4', 'armor_lv5'], helmets: ['helmet_lv4', 'helmet_lv5'], bags: ['bag_lv3', 'bag_lv4'], ammos: ['ammo_lv4', 'ammo_lv5'], ammoAmt: 180, med: 4, sh: 5, modLv: 3 }
      ]
    };
    const modPools = {
      1: { optic: ['none', 'reflex_coyote', 'red_dot'], muzzle: ['none', 'flash_hider'], barrel: ['none', 'short_cqb'], rail: ['none', 'picatinny_quad'], grip: ['none', 'stubby_ergo', 'angled'], mag: ['none', 'fast_pull'], stock: ['none', 'skeleton_fold'] },
      2: { optic: ['red_dot', 'holo_2x', 'acog_4x'], muzzle: ['suppressor', 'compensator', 'flash_hider'], barrel: ['short_cqb', 'heavy_fluted'], rail: ['picatinny_quad', 'mlok_carbon'], grip: ['vertical', 'angled', 'laser'], mag: ['extended', 'fast_pull', 'transparent_45'], stock: ['skeleton_fold', 'sniper_cheek'] },
      3: { optic: ['holo_2x', 'acog_4x', 'lpvo_6x', 'thermal_8x'], muzzle: ['heavy_brake', 'plasma_amp', 'quantum_sil'], barrel: ['heavy_fluted', 'carbon_match'], rail: ['mlok_carbon', 'cyber_chassis'], grip: ['laser', 'bipod_grip', 'gyro_stab'], mag: ['dual_drum', 'star_core_mag', 'transparent_45'], stock: ['sniper_cheek', 'recoil_buffer'] }
    };
    const templates = pools[tier] || pools.basic;
    return templates.map((t, idx) => {
      const mp = modPools[t.modLv] || modPools[1];
      return {
        uid: `opt_${tier}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        role: t.role,
        weapon: pick(t.weapons),
        mag: pick(t.mags),
        spareMags: t.modLv >= 3 ? 3 : 2,
        rig: pick(t.rigs || ['rig_lv1']),
        armor: pick(t.armors),
        helmet: pick(t.helmets),
        backpack: pick(t.bags),
        ammo: pick(t.ammos),
        ammoAmt: t.ammoAmt,
        medkit: t.med,
        shield_cell: t.sh,
        mods: {
          optic: pick(mp.optic),
          muzzle: pick(mp.muzzle),
          barrel: pick(mp.barrel),
          rail: pick(mp.rail),
          grip: pick(mp.grip),
          mag: pick(mp.mag),
          stock: pick(mp.stock)
        }
      };
    });
  },

  // 断层档案：每张突袭地图一章三段，按顺序在各区域找到记录仪才会解锁下一段
  STORY: {
    cargo_bay: { no: '第一章', title: '靠岸的货', logs: [
      { poi: 'dock', at: '南湾海堤转运站', by: '码头调度员 · 老秦', text: '“0417 号货柜，提单写的是玻璃制品。过磅的时候指针一直往回走，越吊越轻。船东让我别问，卸完就走。今晚港里的路灯，全朝它那边歪。”',
        en: ['Old Qin, dock dispatcher', '"Container 0417. The manifest says glassware. On the scale the needle kept running backwards; the higher we hoisted it, the lighter it got. The owner said don\'t ask, just unload. Tonight every lamp in the harbor leans toward it."'] },
      { poi: 'apartments', at: '西湾星港公寓区', by: '星港公寓 · 留言机', text: '“妈，我没事，就是今天天黑得早。才下午三点，楼下的浪停在半空，没掉下来。邻居说是演习。电话要是打不通，你别过来找我。”',
        en: ['Answering machine, Starport Apartments', '"Mom, I\'m fine, it just got dark early. It\'s only three in the afternoon and the waves downstairs have stopped in mid-air. The neighbors say it\'s a drill. If you can\'t get through to me, don\'t come looking."'] },
      { poi: 'core', at: '中央量子金库', by: '港湾守望者 · 铁穹', text: '“守卫日志，最后一条。柜子里装的是一颗压扁的星星，它跳了一下，半座城就没了。我从里面把闸门焊死，谁也别想再运它出去。”',
        en: ['Harbor Warden Iron Dome', '"Guard log, last entry. What\'s in the container is a star, crushed flat. It beat once and half the city was gone. I\'ve welded the gate shut from the inside. Nobody is shipping it out again."'] }
    ] },
    frost_harbor: { no: '第二章', title: '停不下来的心跳', logs: [
      { poi: 'dorm', at: '西南科考宿舍', by: '研究员 · 沈昼', text: '“我们叫它星核。它不是矿，是一次失败的跃迁剩下的：有人想把船送到恒星背面，结果把恒星的心压成了拳头大。它还在跳，每 4.17 秒一下。宿舍里的钟现在都跟着它走。”',
        en: ['Shen Zhou, researcher', '"We call it a star core. It isn\'t ore. It\'s what a failed jump left behind: someone tried to send a ship behind a star and squeezed the star\'s heart down to the size of a fist. It still beats, once every 4.17 seconds. Every clock in the dorm keeps its time now."'] },
      { poi: 'biolab', at: '西北低温科研院', by: '研究员 · 沈昼', text: '“降到零下 270 度，它睡了十一天。第十二天醒来，冰面上多了一圈脚印，是我们所有人的，包括下周才来报到的那位。断层也许不是空间裂开了，是时间没对齐。”',
        en: ['Shen Zhou, researcher', '"At 270 below it slept for eleven days. On the twelfth it woke, and there was a ring of footprints on the ice. They were ours, all of us, including the one who doesn\'t start until next week. Maybe the rift isn\'t a tear in space. Maybe it\'s time out of line."'] },
      { poi: 'aurora', at: '东南极光雷达阵', by: '极地破冰官 · 霜陨', text: '“撤离命令收到，我不走。得有人留下给它降温。转告局里：每点亮一次撤离信标，它的心跳就快一点。别再点了。……算了，他们不会听的。”',
        en: ['Icebreaker Frostfall', '"Evacuation order received. I\'m staying. Someone has to keep it cold. Tell the Bureau that every time a beacon is lit, its heart beats a little faster. Stop lighting them. ...Never mind. They won\'t listen."'] }
    ] },
    red_reactor: { no: '第三章', title: '烧不掉的回响', logs: [
      { poi: 'hazmat', at: '西南应急抢险站', by: '抢险队 · 现场录音', text: '“第三次清点。进去六个，出来七个。多的那个长得跟小周一样，枪法也一样，就是不说话。小周现在就站在我旁边。谁都没敢开灯。”',
        en: ['Rescue team, field recording', '"Third head count. Six went in, seven came out. The extra one looks like Zhou and shoots like Zhou, but never speaks. Zhou is standing right next to me. Nobody dares turn on the lights."'] },
      { poi: 'ctrl', at: '东南工业控制塔', by: '工程师 · 齿轮（十一年前）', text: '“数据我对了三遍。每有一个人从信标撤走，断层里就多一份回响：记得怎么走位，怎么开枪，不记得自己是谁。你们在里面交手的那些小队，以前都是自己人。”',
        en: ['Gear, engineer, eleven years ago', '"I\'ve checked the data three times. Each time someone leaves through a beacon, the rift keeps an echo of them. It remembers how to move and how to shoot. It doesn\'t remember who it is. Those squads you fight in there used to be our own."'] },
      { poi: 'core', at: '赤红反应堆核心', by: '熔炉执行官 · 烬灭', text: '“上面让我把回响全烧掉。炉子四十天没停过。昨天推进去的那个，抬手挡了一下脸，跟我女儿一个习惯。从今天起，这座炉子不再点火。谁要来点，先过我这关。”',
        en: ['Furnace Executor Cinder', '"They told me to burn every echo. The furnace hasn\'t stopped in forty days. The one we pushed in yesterday raised a hand to cover its face, the way my daughter does. From today this furnace stays cold. Anyone who wants it lit goes through me."'] }
    ] },
    sand_citadel: { no: '第四章', title: '出价的人', logs: [
      { poi: 'bazaar', at: '中南黄金穹顶集市', by: '情报掮客 · 夜莺', text: '“有人在收星核，多高的价都接。我顺着钱往回查，转了九道手，最后的收货地址写着：星蚀观测局。派我们进来捡东西的，和花钱收东西的，是同一拨人。”',
        en: ['Nightingale, broker', '"Someone is buying star cores at any price. I followed the money back through nine pairs of hands. The last delivery address was the Eclipse Observation Bureau. The people sending us in to find them are the people paying for them."'] },
      { poi: 'ruins', at: '西北古代断层遗址', by: '考古队 · 现场记录', text: '“挖到第九层，是一面刻着撤离路线的墙。和我们手里的战术地图一比，一个点都不差。测年结果是一万两千年。墙角还有一行小字：第 4170 次，仍未成功。”',
        en: ['Dig team, field notes', '"Level nine is a wall carved with extraction routes. Lay our tactical map over it and every point matches. It dates back twelve thousand years. In the corner, in small letters: attempt 4170, still no success."'] },
      { poi: 'core', at: '太阳方尖圣殿', by: '沙海督军 · 赤隼', text: '“观测局不想关上断层。他们要把它撑大，大到那颗星星能重新亮起来，代价是这边的黄昏再也不会结束。我带三百人来拆这座方尖碑，现在剩我一个。来的人都以为我在守宝藏。”',
        en: ['Desert Warlord Red Falcon', '"The Bureau doesn\'t want the rift closed. It wants it wide enough for that star to light up again, and the price is a dusk on this side that never ends. I brought three hundred people to tear this obelisk down. There\'s one left. Everyone who comes here thinks I\'m guarding treasure."'] }
    ] },
    void_citadel: { no: '第五章', title: '断层协议', logs: [
      { poi: 'darknet', at: '东内环暗网中枢', by: '渊网中枢', text: '“你好，行者。断层协议第一条：演算所有撤离路径，直到有一条能让所有人回家。当前进度 4170 次，成功 0 次。你每次活着离开，都替我排除了一个错误答案。”',
        en: ['Abyssnet Core', '"Hello, operator. Rift Protocol, article one: compute every extraction path until one of them brings everyone home. Progress: 4170 attempts, 0 successes. Each time you leave alive, you rule out one wrong answer for me."'] },
      { poi: 'oracle', at: '北内环星蚀神谕殿', by: '战地医官 · 白鸦', text: '“从断层出来的人都归我体检。脉搏、体温、记忆都对得上，只有一件事对不上：他们的心跳，每隔 4.17 秒漏一拍。我自己也是。零点，这份报告我没有交上去。”',
        en: ['White Crow, field medic', '"Everyone who comes out of the rift is examined by me. Pulse, temperature, memory, all in order. One thing isn\'t: every 4.17 seconds their hearts skip a beat. So does mine. Zero, I never handed in this report."'] },
      { poi: 'core', at: '虚空黑塔内殿', by: '情报官 · 零点（十一年前）', text: '“我是零点。进塔的只有我，出去的也只会有一个。你要是听见这段录音，替我问问大厅里跟你说话的那位，她还怕不怕黑。塔里那个东西从不回答，我们才叫它冥寂。今天，它用我的声音跟我打了招呼。”',
        en: ['Zero, intelligence officer, eleven years ago', '"This is Zero. I went into the tower alone, and only one of me is coming out. If you\'re hearing this, ask the one who talks to you in the lobby whether she\'s still afraid of the dark. The thing in here never answers. That\'s why we named it Silence. Today it said hello to me in my own voice."'] }
    ] }
  },

  MISSIONS: [
    // ===== 主线委托：联络官剧情线，阶梯大奖 =====
    { id: 'm_main_01', group: 'npc', category: 'main', npcId: 'striker',  stars: 2, title: '主线 · 断层序章：清除障碍', desc: '跟随烈弧累计击败 10 名敌对目标',       stat: 'kills',       target: 10, reward: { credits: 12000, bpXp: 400, diamonds: 30, ticket: { tier: 'elite', amt: 1 } } },
    { id: 'm_main_02', group: 'npc', category: 'main', npcId: 'medic',    stars: 2, title: '主线 · 生命线：全员撤离',     desc: '听从白鸦指示成功撤离 3 次',           stat: 'extractions', target: 3,  reward: { credits: 14000, bpXp: 450, diamonds: 35, ticket: { tier: 'elite', amt: 1 } } },
    { id: 'm_main_03', group: 'npc', category: 'main', npcId: 'runner',   stars: 3, title: '主线 · 情报网：百战磨砺',     desc: '为夜莺完成 8 场任意模式对局',         stat: 'matches',     target: 8,  reward: { credits: 18000, bpXp: 600, diamonds: 50, ticket: { tier: 'elite', amt: 2 } } },
    { id: 'm_main_04', group: 'npc', category: 'main', npcId: 'engineer', stars: 3, title: '主线 · 军械革新：后勤脉络',   desc: '协助齿轮在交易行成交/上架 6 次',     stat: 'trades',      target: 6,  reward: { credits: 20000, bpXp: 650, diamonds: 55, ticket: { tier: 'legend', amt: 1 } } },
    // ===== 每日委托：低门槛、快速结算 =====
    { id: 'm_npc_kill5',  group: 'npc', category: 'daily', npcId: 'zero',     stars: 1, title: '前线清扫 I',         desc: '任意模式累计击败 5 名敌人',             stat: 'kills',       target: 5,  reward: { credits: 6000,  bpXp: 160, ticket: { tier: 'basic', amt: 1 } } },
    { id: 'm_npc_ext1',   group: 'npc', category: 'daily', npcId: 'zero',     stars: 1, title: '安全折跃撤离',       desc: '在「断层突袭」成功撤离 1 次',           stat: 'extractions', target: 1,  reward: { credits: 10000, bpXp: 240, ticket: { tier: 'elite', amt: 1 } } },
    { id: 'm_npc_trade1', group: 'npc', category: 'daily', npcId: 'anvil',    stars: 1, title: '断层商人的第一步',   desc: '在「交易行」买入或挂单出售 1 次',      stat: 'trades',      target: 1,  reward: { credits: 8000,  bpXp: 180, ticket: { tier: 'basic', amt: 1 } } },
    { id: 'm_bp_match3',  group: 'bp',  category: 'daily', npcId: 'orbit',    stars: 1, title: '手册日常 · 投入战局', desc: '任意模式累计完成 3 场对局',            stat: 'matches',     target: 3,  reward: { bpXp: 300, credits: 5000,  ticket: { tier: 'basic', amt: 1 } } },
    { id: 'm_d_kill3',    group: 'npc', category: 'daily', npcId: 'striker',  stars: 1, title: '每日 · 热身射击',     desc: '任意模式累计击败 3 名敌人',             stat: 'kills',       target: 3,  reward: { credits: 5000,  bpXp: 120, ticket: { tier: 'basic', amt: 1 } } },
    { id: 'm_d_match1',   group: 'npc', category: 'daily', npcId: 'runner',   stars: 1, title: '每日 · 每日一战',     desc: '完成 1 场任意模式对局',                 stat: 'matches',     target: 1,  reward: { credits: 4500,  bpXp: 100 } },
    { id: 'm_d_win1',     group: 'npc', category: 'daily', npcId: 'striker',  stars: 1, title: '每日 · 开门红',       desc: '在竞技模式累计获胜 1 场',               stat: 'wins',        target: 1,  reward: { credits: 6000,  bpXp: 150, ticket: { tier: 'basic', amt: 1 } } },
    { id: 'm_d_trade2',   group: 'npc', category: 'daily', npcId: 'engineer', stars: 1, title: '每日 · 军械补给',     desc: '在交易行成交/上架 2 次',               stat: 'trades',      target: 2,  reward: { credits: 5500,  bpXp: 140 } },
    // ===== 每周委托：中阶门槛、稳定收益 =====
    { id: 'm_npc_win2',   group: 'npc', category: 'weekly', npcId: 'anvil',  stars: 2, title: '演武场统治者',         desc: '在 4v4 / 5v5 / 1v1 中获胜 2 场',       stat: 'wins',        target: 2,  reward: { credits: 15000, bpXp: 320, diamonds: 40, ticket: { tier: 'elite', amt: 1 } } },
    { id: 'm_bp_kill15',  group: 'bp',  category: 'weekly', npcId: 'orbit',  stars: 2, title: '手册周常 · 猎手狂潮', desc: '任意模式累计击败 15 名敌人',           stat: 'kills',       target: 15, reward: { bpXp: 550, credits: 12000, ticket: { tier: 'elite', amt: 1 } } },
    { id: 'm_bp_ext3',    group: 'bp',  category: 'weekly', npcId: 'orbit',  stars: 2, title: '手册周常 · 满载而归', desc: '在「断层突袭」累计成功撤离 3 次',       stat: 'extractions', target: 3,  reward: { bpXp: 700, credits: 18000, ticket: { tier: 'elite', amt: 2 } } },
    { id: 'm_w_kill20',   group: 'npc', category: 'weekly', npcId: 'striker',stars: 3, title: '每周 · 清剿行动',     desc: '任意模式累计击败 20 名敌人',           stat: 'kills',       target: 20, reward: { credits: 22000, bpXp: 800, ticket: { tier: 'legend', amt: 1 } } },
    { id: 'm_w_win5',     group: 'npc', category: 'weekly', npcId: 'runner', stars: 3, title: '每周 · 常胜将军',     desc: '在竞技模式累计获胜 5 场',               stat: 'wins',        target: 5,  reward: { credits: 24000, bpXp: 850, diamonds: 60, ticket: { tier: 'legend', amt: 1 } } },
    { id: 'm_w_ext4',     group: 'npc', category: 'weekly', npcId: 'medic',  stars: 3, title: '每周 · 物资回收',     desc: '在「断层突袭」累计成功撤离 4 次',       stat: 'extractions', target: 4,  reward: { credits: 20000, bpXp: 750, ticket: { tier: 'elite', amt: 2 } } },
    // ===== 悬赏委托：高难度、阶梯顶级大奖 =====
    { id: 'm_bp_match10', group: 'bp',  category: 'bounty', npcId: 'orbit',    stars: 4, title: '赛季进阶 · 百战行者', desc: '任意模式累计完成 10 场对局',           stat: 'matches',     target: 10, reward: { bpXp: 1100, credits: 30000, diamonds: 100, ticket: { tier: 'legend', amt: 1 } } },
    { id: 'm_bp_kill40',  group: 'bp',  category: 'bounty', npcId: 'zero',     stars: 5, title: '硬核试炼 · 断层收割者', desc: '任意模式累计击败 40 名敌人',           stat: 'kills',       target: 40, reward: { bpXp: 1600, credits: 45000, diamonds: 120, ticket: { tier: 'legend', amt: 1 } } },
    { id: 'm_bp_ext8',    group: 'bp',  category: 'bounty', npcId: 'orbit',    stars: 5, title: '硬核试炼 · 黄金撤离专家', desc: '在「断层突袭」累计成功撤离 8 次',      stat: 'extractions', target: 8,  reward: { bpXp: 2200, credits: 65000, diamonds: 180, ticket: { tier: 'legend', amt: 2 } } },
    { id: 'm_bp_trade8',  group: 'bp',  category: 'bounty', npcId: 'anvil',    stars: 4, title: '硬核商道 · 断层大亨',   desc: '在「交易行」累计成交/上架 8 次',      stat: 'trades',      target: 8,  reward: { bpXp: 1400, credits: 40000, ticket: { tier: 'elite', amt: 2 } } },
    { id: 'm_bp_win10',   group: 'bp',  category: 'bounty', npcId: 'orbit',    stars: 5, title: '终极挑战 · 星蚀常胜军', desc: '在竞技模式累计获胜 10 场',             stat: 'wins',        target: 10, reward: { bpXp: 2600, credits: 80000, diamonds: 260, ticket: { tier: 'legend', amt: 2 } } },
    { id: 'm_b_kill30',   group: 'npc', category: 'bounty', npcId: 'striker',  stars: 5, title: '悬赏 · 焦土执行',       desc: '为烈弧累计击败 30 名敌人',               stat: 'kills',       target: 30, reward: { credits: 52000, bpXp: 1800, diamonds: 150, ticket: { tier: 'legend', amt: 2 } } },
    { id: 'm_b_trade12',  group: 'npc', category: 'bounty', npcId: 'engineer', stars: 4, title: '悬赏 · 断层物流王',     desc: '替齿轮累计成交/上架 12 次',             stat: 'trades',      target: 12, reward: { credits: 46000, bpXp: 1500, diamonds: 120, ticket: { tier: 'legend', amt: 1 } } },
    { id: 'm_b_win8',     group: 'npc', category: 'bounty', npcId: 'runner',   stars: 5, title: '悬赏 · 巅峰对决',       desc: '替夜莺在竞技模式累计获胜 8 场',         stat: 'wins',        target: 8,  reward: { credits: 60000, bpXp: 2000, diamonds: 200, ticket: { tier: 'legend', amt: 2 } } },
    { id: 'm_b_match15',  group: 'npc', category: 'bounty', npcId: 'medic',    stars: 4, title: '悬赏 · 铁血征程',       desc: '为白鸦完成 15 场任意模式对局',           stat: 'matches',     target: 15, reward: { credits: 44000, bpXp: 1450, diamonds: 110, ticket: { tier: 'legend', amt: 1 } } }
  ],

  // 任务分类导览（主线／断层档案／每日／每周／悬赏委托）
  MISSION_CATEGORIES: [
    { id: 'all',    name: '全部',     icon: '' },
    { id: 'main',   name: '主线',     icon: '' },
    { id: 'story',  name: '断层档案', icon: '' },
    { id: 'daily',  name: '每日',     icon: '' },
    { id: 'weekly', name: '每周',     icon: '' },
    { id: 'bounty', name: '悬赏委托', icon: '' }
  ],

  // Cyberpunk Static-Noise Global Megaphone (Unlock via Diamonds OR High Credits!)
  CYBER_MEGAPHONE: {
    name: '赛博朋克 · 故障杂音喇叭',
    diamondPrice: 680,
    creditsPrice: 120000,
    desc: '解锁后可随时向全服玩家发送带霓虹故障横幅与赛博无线电电流杂音的全服广播！'
  },

  // 8 Original Competitive Rift Tiers
  RANKS: [
    { name: '微尘行者', icon: '✦', minRp: 0,    color: '#9db4cc' },
    { name: '星辉斥候', icon: '✧', minRp: 300,  color: '#4de8a8' },
    { name: '裂隙猎手', icon: '🔷', minRp: 700,  color: '#38c8ff' },
    { name: '玄岩卫士', icon: '🛡️', minRp: 1200, color: '#6b8cff' },
    { name: '天穹裁决', icon: '⚔️', minRp: 1800, color: '#c070ff' },
    { name: '星蚀统帅', icon: '👑', minRp: 2600, color: '#ffd038' },
    { name: '虚界执政', icon: '☄️', minRp: 3600, color: '#ff6b35' },
    { name: '永恒星尊', icon: '🌌', minRp: 5000, color: '#ff3b6b' }
  ],

  getRankInfo(rp = 0) {
    let cur = this.RANKS[0];
    let next = this.RANKS[1];
    for (let i = 0; i < this.RANKS.length; i++) {
      if (rp >= this.RANKS[i].minRp) {
        cur = this.RANKS[i];
        next = this.RANKS[i + 1] || null;
      }
    }
    return { cur, next, rp };
  },

  // Unified Rank-Aware AI Policy across all competitive modes:
  // Higher rank => fewer bots, longer human wait, and at Peak Ranks (>=3600 RP Ranked) NO AI matchmaking backfill!
  RANK_AI_TIERS: [
    { minRp: 0,    aiRatio: 1.00, queueWaitSec: 7,  allowAiMatch: true,  allowAiTeammates: true,  brPc: 36, brMobile: 22, brLow: 14, dmgMult: 0.78, armors: ['armor_lv1', 'armor_lv1', 'armor_lv2'] },
    { minRp: 300,  aiRatio: 0.85, queueWaitSec: 8,  allowAiMatch: true,  allowAiTeammates: true,  brPc: 30, brMobile: 19, brLow: 12, dmgMult: 0.85, armors: ['armor_lv1', 'armor_lv2', 'armor_lv2'] },
    { minRp: 700,  aiRatio: 0.68, queueWaitSec: 10, allowAiMatch: true,  allowAiTeammates: true,  brPc: 24, brMobile: 15, brLow: 10, dmgMult: 0.92, armors: ['armor_lv1', 'armor_lv2', 'armor_lv2', 'armor_lv3'] },
    { minRp: 1200, aiRatio: 0.50, queueWaitSec: 12, allowAiMatch: true,  allowAiTeammates: true,  brPc: 18, brMobile: 12, brLow: 8,  dmgMult: 1.00, armors: ['armor_lv2', 'armor_lv2', 'armor_lv3'] },
    { minRp: 1800, aiRatio: 0.32, queueWaitSec: 15, allowAiMatch: true,  allowAiTeammates: true,  brPc: 12, brMobile: 8,  brLow: 5,  dmgMult: 1.08, armors: ['armor_lv2', 'armor_lv3', 'armor_lv3'] },
    { minRp: 2600, aiRatio: 0.16, queueWaitSec: 22, allowAiMatch: true,  allowAiTeammates: false, brPc: 6,  brMobile: 4,  brLow: 3,  dmgMult: 1.18, armors: ['armor_lv2', 'armor_lv3', 'armor_lv4'] },
    { minRp: 3600, aiRatio: 0.06, queueWaitSec: 0,  allowAiMatch: false, allowAiTeammates: false, brPc: 2,  brMobile: 2,  brLow: 1,  dmgMult: 1.26, armors: ['armor_lv3', 'armor_lv3', 'armor_lv4'] },
    { minRp: 5000, aiRatio: 0.00, queueWaitSec: 0,  allowAiMatch: false, allowAiTeammates: false, brPc: 0,  brMobile: 0,  brLow: 0,  dmgMult: 1.35, armors: ['armor_lv3', 'armor_lv4', 'armor_lv4'] }
  ],

  getRankAiPolicy(mode = 'br', rp = 100, rankedEnabled = true) {
    const safeRp = Math.max(0, Number(rp) || 0);
    let idx = 0;
    for (let i = 0; i < this.RANK_AI_TIERS.length; i++) {
      if (safeRp >= this.RANK_AI_TIERS[i].minRp) idx = i;
    }
    const t = this.RANK_AI_TIERS[idx];
    const rankObj = this.RANKS[idx] || this.RANKS[0];
    if (!rankedEnabled) {
      return {
        tierIndex: idx,
        tierName: rankObj.name,
        tierIcon: rankObj.icon,
        rp: safeRp,
        ranked: false,
        aiRatio: Math.max(0.5, t.aiRatio),
        queueWaitSec: mode === 'duel' ? 6 : 8,
        allowAiMatch: true,
        allowAiTeammates: true,
        brPc: Math.max(18, t.brPc),
        brMobile: Math.max(12, t.brMobile),
        brLow: Math.max(8, t.brLow),
        dmgMult: t.dmgMult,
        armors: t.armors
      };
    }
    const qWait = mode === 'duel' && t.allowAiMatch ? Math.min(t.queueWaitSec, 12) : t.queueWaitSec;
    return {
      tierIndex: idx,
      tierName: rankObj.name,
      tierIcon: rankObj.icon,
      rp: safeRp,
      ranked: true,
      aiRatio: t.aiRatio,
      queueWaitSec: qWait,
      allowAiMatch: t.allowAiMatch,
      allowAiTeammates: t.allowAiTeammates,
      brPc: t.brPc,
      brMobile: t.brMobile,
      brLow: t.brLow,
      dmgMult: t.dmgMult,
      armors: t.armors
    };
  },

  // Progressive Hard Battle Pass XP Curve (50 Tiers! Lv.1->2 needs 350 XP, scaling +45 XP every tier -> ~71,000 XP to max Lv.50!)
  getBpXpForNext(lv) {
    return 350 + Math.max(0, lv - 1) * 45;
  },
  getBattlePassProgress(totalXp = 0) {
    const maxLv = (this.BATTLE_PASS_TIERS && this.BATTLE_PASS_TIERS.length) || 50;
    let rem = Math.max(0, Math.floor(totalXp || 0));
    let lv = 1;
    while (lv < maxLv) {
      const need = this.getBpXpForNext(lv);
      if (rem >= need) {
        rem -= need;
        lv++;
      } else {
        break;
      }
    }
    const nextNeed = lv >= maxLv ? 0 : this.getBpXpForNext(lv);
    return { lv, maxLv, curXp: rem, nextNeed };
  },

  // 50-Level Extended Hardcore Season Battle Pass (Packed with Gear Tickets, High-Tier Gear, Magazines, Ammo, Skins & Diamonds!)
  BATTLE_PASS_TIERS: [
    { lv: 1,  free: { label: '🎟️ 基础战备券 ×1', type: 'ticket', tier: 'basic', amt: 1 },        paid: { label: '🎟️ 精锐战备券 ×1', type: 'ticket', tier: 'elite', amt: 1 } },
    { lv: 2,  free: { label: '✦ 1,000 断层币', type: 'credits', amt: 1000 },                     paid: { label: '🔫 Lv2 钢芯穿甲弹 ×60', type: 'ammo', id: 'ammo_lv2', amt: 60 } },
    { lv: 3,  free: { label: '💉 星能愈合剂 ×2', type: 'supply', id: 'medkit', amt: 2 },         paid: { label: '📦 Lv2 碳纤快拔弹匣', type: 'magazine', id: 'mag_fast' } },
    { lv: 4,  free: { label: '🔫 Lv1 动能弹 ×45', type: 'ammo', id: 'ammo_lv1', amt: 45 },       paid: { label: '⛑️ Lv2 折光战术盔', type: 'helmet', id: 'helmet_lv2' } },
    { lv: 5,  free: { label: '🟢 枪皮 · 丛林迷彩', type: 'skin', id: 'green_jungle' },           paid: { label: '🟡 行者皮肤 · 炽弧·耀金流光', type: 'op_skin', id: 'op_vanguard_gold' } },
    { lv: 6,  free: { label: '🔋 力场充能芯 ×2', type: 'supply', id: 'shield_cell', amt: 2 },    paid: { label: '◈ 120 蚀晶', type: 'diamonds', amt: 120 } },
    { lv: 7,  free: { label: '🎟️ 基础战备券 ×1', type: 'ticket', tier: 'basic', amt: 1 },        paid: { label: '🔫 Lv3 钨金破甲弹 ×60', type: 'ammo', id: 'ammo_lv3', amt: 60 } },
    { lv: 8,  free: { label: '✦ 1,500 断层币', type: 'credits', amt: 1500 },                     paid: { label: '🏷️ 改名卡 ×1', type: 'rename_card', amt: 1 } },
    { lv: 9,  free: { label: '💣 高爆手雷 ×2', type: 'supply', id: 'frag', amt: 2 },             paid: { label: '✦ 8,000 断层币', type: 'credits', amt: 8000 } },
    { lv: 10, free: { label: '🎟️ 精锐战备券 ×1', type: 'ticket', tier: 'elite', amt: 1 },        paid: { label: '🟡 行者皮肤 · 聆渊·暗金辰轨', type: 'op_skin', id: 'op_phantom_gold' } },
    { lv: 11, free: { label: '☁️ 战术烟雾弹 ×2', type: 'supply', id: 'smoke', amt: 2 },          paid: { label: '🎒 折跃扩容舱 (5×4)', type: 'backpack', id: 'bag_lv2' } },
    { lv: 12, free: { label: '🔫 Lv2 穿甲弹 ×45', type: 'ammo', id: 'ammo_lv2', amt: 45 },       paid: { label: '◈ 150 蚀晶', type: 'diamonds', amt: 150 } },
    { lv: 13, free: { label: '✦ 2,000 断层币', type: 'credits', amt: 2000 },                     paid: { label: '📦 Lv3 战术扩容弹匣', type: 'magazine', id: 'mag_ext' } },
    { lv: 14, free: { label: '⚡ 致盲闪光弹 ×2', type: 'supply', id: 'flash', amt: 2 },          paid: { label: '⛑️ Lv3 穹幕面罩盔', type: 'helmet', id: 'helmet_lv3' } },
    { lv: 15, free: { label: '◈ 100 蚀晶', type: 'diamonds', amt: 100 },           paid: { label: '🎟️ 精锐战备券 ×2', type: 'ticket', tier: 'elite', amt: 2 } },
    { lv: 16, free: { label: '💉 星能愈合剂 ×2', type: 'supply', id: 'medkit', amt: 2 },         paid: { label: '🛡️ Lv3 断层重甲', type: 'armor', id: 'armor_lv3' } },
    { lv: 17, free: { label: '🎟️ 基础战备券 ×1', type: 'ticket', tier: 'basic', amt: 1 },        paid: { label: '🔫 Lv4 等离子弹 ×60', type: 'ammo', id: 'ammo_lv4', amt: 60 } },
    { lv: 18, free: { label: '✦ 2,500 断层币', type: 'credits', amt: 2500 },                     paid: { label: '◈ 180 蚀晶', type: 'diamonds', amt: 180 } },
    { lv: 19, free: { label: '🔫 Lv2 穿甲弹 ×60', type: 'ammo', id: 'ammo_lv2', amt: 60 },       paid: { label: '✦ 12,000 断层币', type: 'credits', amt: 12000 } },
    { lv: 20, free: { label: '🎟️ 精锐战备券 ×1', type: 'ticket', tier: 'elite', amt: 1 },        paid: { label: '🟡 行者皮肤 · 织光·辉金圣愈', type: 'op_skin', id: 'op_aegis_gold' } },
    { lv: 21, free: { label: '🔋 力场充能芯 ×2', type: 'supply', id: 'shield_cell', amt: 2 },    paid: { label: '📦 Lv4 重型双鼓弹鼓', type: 'magazine', id: 'mag_drum' } },
    { lv: 22, free: { label: '✦ 3,000 断层币', type: 'credits', amt: 3000 },                     paid: { label: '🔫 Lv4 等离子弹 ×90', type: 'ammo', id: 'ammo_lv4', amt: 90 } },
    { lv: 23, free: { label: '💣 高爆手雷 ×3', type: 'supply', id: 'frag', amt: 3 },             paid: { label: '◈ 200 蚀晶', type: 'diamonds', amt: 200 } },
    { lv: 24, free: { label: '🔫 Lv3 钨金弹 ×45', type: 'ammo', id: 'ammo_lv3', amt: 45 },       paid: { label: '🛡️ Lv4 磐岳动力甲', type: 'armor', id: 'armor_lv4' } },
    { lv: 25, free: { label: '🔵 枪皮 · 深海电弧', type: 'skin', id: 'blue_arc' },            paid: { label: '🎟️ 至尊战备券 ×1', type: 'ticket', tier: 'legend', amt: 1 } },
    { lv: 26, free: { label: '✦ 3,500 断层币', type: 'credits', amt: 3500 },                     paid: { label: '🎒 虚空重型背匣 (6×5)', type: 'backpack', id: 'bag_lv3' } },
    { lv: 27, free: { label: '🎟️ 基础战备券 ×2', type: 'ticket', tier: 'basic', amt: 2 },        paid: { label: '✦ 18,000 断层币', type: 'credits', amt: 18000 } },
    { lv: 28, free: { label: '💉 星能愈合剂 ×3', type: 'supply', id: 'medkit', amt: 3 },         paid: { label: '🔫 Lv5 星蚀裂界弹 ×60', type: 'ammo', id: 'ammo_lv5', amt: 60 } },
    { lv: 29, free: { label: '🔫 Lv3 钨金弹 ×60', type: 'ammo', id: 'ammo_lv3', amt: 60 },       paid: { label: '◈ 220 蚀晶', type: 'diamonds', amt: 220 } },
    { lv: 30, free: { label: '🎟️ 精锐战备券 ×1', type: 'ticket', tier: 'elite', amt: 1 },        paid: { label: '🎟️ 至尊战备券 ×1 + ✦20,000', type: 'ticket', tier: 'legend', amt: 1 } },
    { lv: 31, free: { label: '✦ 4,000 断层币', type: 'credits', amt: 4000 },                     paid: { label: '⛑️ Lv4 幽影战术盔', type: 'helmet', id: 'helmet_lv4' } },
    { lv: 32, free: { label: '☁️ 战术烟雾弹 ×3', type: 'supply', id: 'smoke', amt: 3 },          paid: { label: '🔫 Lv4 等离子弹 ×120', type: 'ammo', id: 'ammo_lv4', amt: 120 } },
    { lv: 33, free: { label: '📦 Lv2 碳纤快拔弹匣', type: 'magazine', id: 'mag_fast' },          paid: { label: '◈ 240 蚀晶', type: 'diamonds', amt: 240 } },
    { lv: 34, free: { label: '🔋 力场充能芯 ×3', type: 'supply', id: 'shield_cell', amt: 3 },    paid: { label: '✦ 25,000 断层币', type: 'credits', amt: 25000 } },
    { lv: 35, free: { label: '🔵 枪皮 · 苍蓝电弧', type: 'skin', id: 'blue_arc' },               paid: { label: '🎟️ 精锐战备券 ×2', type: 'ticket', tier: 'elite', amt: 2 } },
    { lv: 36, free: { label: '✦ 4,500 断层币', type: 'credits', amt: 4500 },                     paid: { label: '🔫 Lv5 星蚀裂界弹 ×90', type: 'ammo', id: 'ammo_lv5', amt: 90 } },
    { lv: 37, free: { label: '🎟️ 基础战备券 ×2', type: 'ticket', tier: 'basic', amt: 2 },        paid: { label: '📦 Lv5 星蚀磁轨量子匣', type: 'magazine', id: 'mag_quantum' } },
    { lv: 38, free: { label: '🔫 Lv3 钨金弹 ×60', type: 'ammo', id: 'ammo_lv3', amt: 60 },       paid: { label: '◈ 260 蚀晶', type: 'diamonds', amt: 260 } },
    { lv: 39, free: { label: '💣 高爆手雷 ×4', type: 'supply', id: 'frag', amt: 4 },             paid: { label: '✦ 30,000 断层币', type: 'credits', amt: 30000 } },
    { lv: 40, free: { label: '🎟️ 至尊战备券 ×1', type: 'ticket', tier: 'legend', amt: 1 },       paid: { label: '🟣 枪皮 · 霓虹紫电', type: 'skin', id: 'purple_neon' } },
    { lv: 41, free: { label: '✦ 5,000 断层币', type: 'credits', amt: 5000 },                     paid: { label: '🛡️ Lv5 星蚀外骨骼甲', type: 'armor', id: 'armor_lv5' } },
    { lv: 42, free: { label: '💉 星能愈合剂 ×4', type: 'supply', id: 'medkit', amt: 4 },         paid: { label: '🔫 Lv5 星蚀裂界弹 ×120', type: 'ammo', id: 'ammo_lv5', amt: 120 } },
    { lv: 43, free: { label: '📦 Lv3 战术扩容弹匣', type: 'magazine', id: 'mag_ext' },           paid: { label: '◈ 300 蚀晶', type: 'diamonds', amt: 300 } },
    { lv: 44, free: { label: '🔫 Lv4 等离子弹 ×60', type: 'ammo', id: 'ammo_lv4', amt: 60 },     paid: { label: '✦ 40,000 断层币', type: 'credits', amt: 40000 } },
    { lv: 45, free: { label: '🎟️ 精锐战备券 ×2', type: 'ticket', tier: 'elite', amt: 2 },        paid: { label: '🎟️ 至尊战备券 ×2', type: 'ticket', tier: 'legend', amt: 2 } },
    { lv: 46, free: { label: '✦ 6,000 断层币', type: 'credits', amt: 6000 },                     paid: { label: '⛑️ Lv5 蚀冕神谕盔', type: 'helmet', id: 'helmet_lv5' } },
    { lv: 47, free: { label: '🔋 力场充能芯 ×4', type: 'supply', id: 'shield_cell', amt: 4 },    paid: { label: '◈ 350 蚀晶', type: 'diamonds', amt: 350 } },
    { lv: 48, free: { label: '🔫 Lv4 等离子弹 ×90', type: 'ammo', id: 'ammo_lv4', amt: 90 },     paid: { label: '✦ 55,000 断层币', type: 'credits', amt: 55000 } },
    { lv: 49, free: { label: '✦ 8,000 断层币', type: 'credits', amt: 8000 },                     paid: { label: '🔫 Lv5 星蚀裂界弹 ×180', type: 'ammo', id: 'ammo_lv5', amt: 180 } },
    { lv: 50, free: { label: '🟡 至尊战备券×1 + ✦15,000币', type: 'bundle_free_50' },            paid: { label: '👑 穹盾·鎏金统帅 + 至尊战备券×3 + ◈1,200蚀晶', type: 'bundle_pro_50' } }
  ],

  // Top-up Diamond Packs (All set to ¥0 for testing / pre-launch; ready for future store IAP!)
  TOPUP_PACKS: [
    { id: 'pack_60',   diamonds: 60,   bonus: 0,    realPrice: 6,   curPrice: 0, tag: '入门' },
    { id: 'pack_300',  diamonds: 300,  bonus: 30,   realPrice: 30,  curPrice: 0, tag: '超值' },
    { id: 'pack_680',  diamonds: 680,  bonus: 80,   realPrice: 68,  curPrice: 0, tag: '热门' },
    { id: 'pack_1280', diamonds: 1280, bonus: 180,  realPrice: 128, curPrice: 0, tag: '推荐' },
    { id: 'pack_3280', diamonds: 3280, bonus: 520,  realPrice: 328, curPrice: 0, tag: '豪华' },
    { id: 'pack_6480', diamonds: 6480, bonus: 1280, realPrice: 648, curPrice: 0, tag: '典藏' }
  ],

  // Character-Specific Rift Walker Skins (Each walker has 1 Gold Battle-Pass skin + 1 Red Shop skin!)
  OPERATOR_SKINS: {
    op_default: {
      id: 'op_default', walkerId: 'all', tier: 'green', name: '断层制式战服', diamondPrice: 0,
      body: 0x1e2b42, accent: 0x2cf4ff, bodyHex: '#253b5e', accentHex: '#2cf4ff', visorHex: '#2cf4ff',
      swatch: 'linear-gradient(135deg, #253b5e, #2cf4ff)',
      desc: '通用星蚀观测局制式作战服。'
    },
    // ⚡ 炽弧 (vanguard) — 疾风双翼突击形态（固定靛蓝雪白冰青配色，纯改独立3D建模）
    op_vanguard_gold: {
      id: 'op_vanguard_gold', walkerId: 'vanguard', tier: 'gold', name: '耀金流光', battlePassOnly: true, bpLv: 5, diamondPrice: 0,
      modelFile: 'walker_vanguard_gold.glb', modelKey: 'walker_vanguard_gold', customModel: true,
      body: 0x24468c, accent: 0x3ee0ff, bodyHex: '#24468c', accentHex: '#3ee0ff', visorHex: '#9bf4ff',
      swatch: 'linear-gradient(135deg, #24468c, #3ee0ff)',
      desc: '【炽弧 · 赛季手册 Lv.5 专属 · 固定本色独立3D建模】沿用炽弧靛蓝雪白冰青固定配色，皇冠双尖立领、双弧镂空日蚀背环、四联掠翼与不对称垂坠羽裙。'
    },
    op_vanguard_red: {
      id: 'op_vanguard_red', walkerId: 'vanguard', tier: 'red', name: '赤曜超新星', diamondPrice: 2280,
      modelFile: 'walker_vanguard_red.glb', modelKey: 'walker_vanguard_red', customModel: true,
      body: 0x24468c, accent: 0x3ee0ff, bodyHex: '#24468c', accentHex: '#3ee0ff', visorHex: '#9bf4ff',
      swatch: 'linear-gradient(135deg, #1b3164, #3ee0ff)',
      desc: '【炽弧 · 典藏形态 · 固定本色独立3D建模】沿用炽弧靛蓝雪白冰青固定配色，X型超新星磁约束双环、四联剪刀刃翼与双侧喷射分叉裙翼！'
    },
    // 📡 聆渊 (phantom) — 幽影双刃刺客形态（固定黑紫薰紫玫红配色，纯改独立3D建模）
    op_phantom_gold: {
      id: 'op_phantom_gold', walkerId: 'phantom', tier: 'gold', name: '暗金辰轨', battlePassOnly: true, bpLv: 10, diamondPrice: 0,
      modelFile: 'walker_phantom_gold.glb', modelKey: 'walker_phantom_gold', customModel: true,
      body: 0x241c38, accent: 0xff3fae, bodyHex: '#241c38', accentHex: '#ff3fae', visorHex: '#ff8cd1',
      swatch: 'linear-gradient(135deg, #241c38, #ff3fae)',
      desc: '【聆渊 · 赛季手册 Lv.10 专属 · 固定本色独立3D建模】沿用聆渊黑紫薰紫玫红固定配色，双轴浑天星轨三环、实心辐射轴与双侧燕尾长披肩。'
    },
    op_phantom_red: {
      id: 'op_phantom_red', walkerId: 'phantom', tier: 'red', name: '绯红蚀影', diamondPrice: 2380,
      modelFile: 'walker_phantom_red.glb', modelKey: 'walker_phantom_red', customModel: true,
      body: 0x241c38, accent: 0xff3fae, bodyHex: '#241c38', accentHex: '#ff3fae', visorHex: '#ff8cd1',
      swatch: 'linear-gradient(135deg, #1d172e, #d65aff)',
      desc: '【聆渊 · 典藏形态 · 固定本色独立3D建模】沿用聆渊黑紫薰紫玫红固定配色，肩颈悬浮半环与高耸双冠领翼、绕发扇形蚀刃阵与双刀鞘战裙！'
    },
    // 💉 织光 (aegis) — 圣光浮翼医疗形态（固定瓷白暖金翡翠青配色，纯改独立3D建模）
    op_aegis_gold: {
      id: 'op_aegis_gold', walkerId: 'aegis', tier: 'gold', name: '辉金圣愈', battlePassOnly: true, bpLv: 18, diamondPrice: 0,
      modelFile: 'walker_aegis_gold.glb', modelKey: 'walker_aegis_gold', customModel: true,
      body: 0xf2efe7, accent: 0x5fe3c0, bodyHex: '#f2efe7', accentHex: '#5fe3c0', visorHex: '#b8ffec',
      swatch: 'linear-gradient(135deg, #e8e4d8, #5fe3c0)',
      desc: '【织光 · 赛季手册 Lv.18 专属 · 固定本色独立3D建模】沿用织光瓷白暖金翡翠青固定配色，三层十二棘桂冠光轮、六翼双层天使圣羽阵与法典腰匣。'
    },
    op_aegis_red: {
      id: 'op_aegis_red', walkerId: 'aegis', tier: 'red', name: '猩红圣域', diamondPrice: 2480,
      modelFile: 'walker_aegis_red.glb', modelKey: 'walker_aegis_red', customModel: true,
      body: 0xf2efe7, accent: 0x5fe3c0, bodyHex: '#f2efe7', accentHex: '#5fe3c0', visorHex: '#b8ffec',
      swatch: 'linear-gradient(135deg, #e5be5c, #5fe3c0)',
      desc: '【织光 · 典藏形态 · 固定本色独立3D建模】沿用织光瓷白暖金翡翠青固定配色，日蚀三尖王冠、大型弯弧女武神镰翼与多节圣裁胸骨甲！'
    },
    // 🛡️ 穹盾 (bastion) — 泰坦重盾堡垒形态（固定银钢灰蓝琥珀光配色，纯改独立3D建模）
    op_bastion_gold: {
      id: 'op_bastion_gold', walkerId: 'bastion', tier: 'gold', name: '鎏金统帅', battlePassOnly: true, bpLv: 25, diamondPrice: 0,
      modelFile: 'walker_bastion_gold.glb', modelKey: 'walker_bastion_gold', customModel: true,
      body: 0x252c3e, accent: 0xffa228, bodyHex: '#252c3e', accentHex: '#ffa228', visorHex: '#ffd67a',
      swatch: 'linear-gradient(135deg, #252c3e, #bbc3d2)',
      desc: '【穹盾 · 赛季手册 Lv.25 终极奖励 · 固定本色独立3D建模】沿用穹盾银钢灰蓝琥珀光固定配色，宫殿拱门叠层巨肩盾、三联拱门背塔与大圣环弧冠。'
    },
    op_bastion_red: {
      id: 'op_bastion_red', walkerId: 'bastion', tier: 'red', name: '血焰星皇', diamondPrice: 2880,
      modelFile: 'walker_bastion_red.glb', modelKey: 'walker_bastion_red', customModel: true,
      body: 0x252c3e, accent: 0xffa228, bodyHex: '#252c3e', accentHex: '#ffa228', visorHex: '#ffd67a',
      swatch: 'linear-gradient(135deg, #252c3e, #ffa228)',
      desc: '【穹盾 · 典藏形态 · 固定本色独立3D建模】沿用穹盾银钢灰蓝琥珀光固定配色，裂变核心肋骨重铠、双层龙翼巨肩、四联超频翼塔与攻城爪靴！'
    }
  },

  // Original Melee Star-Blades (星刃)
  // motion：每把刀獨立的持刀個性。pos／rot＝第一人稱握姿相對基準的偏移；cadence＝步頻；sway／flick／bob＝左右擺、腕部翻轉、上下起伏；
  // swing＝揮擊動畫速率；third＝第三人稱（pitch／yaw／roll 靜止刀向、trail 奔跑時刀身後拖、sweep 手臂後掠、elbow 屈肘、reach 前擺）
  KNIFE_SKINS: {
    knife_default: {
      id: 'knife_default',
      tier: 'green',
      name: '星钢短刃 · 制式',
      diamondPrice: 0,
      damage: 85,
      range: 2.5,
      combo: [
        { name: '左斜斩', style: 'slash_r', dmgMult: 0.90, rangeMult: 1.00, cd: 0.34 },
        { name: '右反切', style: 'slash_l', dmgMult: 0.96, rangeMult: 1.02, cd: 0.36 },
        { name: '直刺突袭', style: 'thrust', dmgMult: 1.28, rangeMult: 1.12, cd: 0.48 }
      ],
      heavy: { name: '重击劈砍', style: 'overhead', dmgMult: 1.45, rangeMult: 1.15, cd: 0.62 },
      motion: { pos: [-0.05, 0.02, -0.02], rot: [0.10, 0.88, -0.10], cadence: 1, sway: 1, flick: 0.8, bob: 1, swing: 1,
        third: { pitch: 0.42, yaw: -0.14, roll: -0.06, trail: 0.15, sweep: 0.12, elbow: -0.75, reach: 0.75 } },
      inspectType: 'tilt',
      inspectName: '侧翻刃锋检视',
      body: 0x263145,
      accent: 0x161d2b,
      emissive: 0x00f0ff,
      swatch: 'linear-gradient(135deg, #263145, #00f0ff)',
      desc: '断层行者制式星钢近战短刃，2.5m 精准刺距 · 三段连击（斜斩→反切→直刺）+ 右键重击。'
    },
    knife_butterfly: {
      id: 'knife_butterfly',
      tier: 'purple',
      name: '双翼折光刃 · 蝶影',
      diamondPrice: 680,
      damage: 115,
      range: 2.95,
      combo: [
        { name: '蝶翼快切', style: 'slash_r', dmgMult: 0.90, rangeMult: 1.00, cd: 0.25 },
        { name: '折光反撩', style: 'slash_l', dmgMult: 0.96, rangeMult: 1.02, cd: 0.26 },
        { name: '旋翼交叉斩', style: 'slash_r', dmgMult: 1.04, rangeMult: 1.05, cd: 0.26 },
        { name: '蝶影穿刺', style: 'thrust', dmgMult: 1.38, rangeMult: 1.15, cd: 0.42 }
      ],
      heavy: { name: '蝶翼重劈', style: 'overhead', dmgMult: 1.50, rangeMult: 1.16, cd: 0.58 },
      motion: { pos: [-0.02, -0.01, 0], rot: [0.85, 0.60, 0.65], cadence: 1.16, sway: 0.8, flick: 1.9, bob: 0.75, swing: 1.22,
        third: { pitch: 0.85, yaw: 0.10, roll: 0.35, trail: 0.55, sweep: 0.45, elbow: -0.55, reach: 0.45 } },
      inspectType: 'butterfly',
      inspectName: '360° 双翼折光旋舞',
      body: 0x22103b,
      accent: 0xff2a75,
      emissive: 0x00f0ff,
      swatch: 'linear-gradient(135deg, #9d4edd, #ff2a75)',
      desc: '原创折叠光翼双刃，2.95m 斩距 · 灵动四段连击（长按连挥）+ 右键重劈！按 F 触发 360° 旋舞。'
    },
    knife_karambit: {
      id: 'knife_karambit',
      tier: 'gold',
      name: '新月弧刃 · 蚀月',
      diamondPrice: 1480,
      damage: 145,
      range: 3.15,
      combo: [
        { name: '新月勾切', style: 'slash_r', dmgMult: 0.92, rangeMult: 1.00, cd: 0.26 },
        { name: '逆弧横掠', style: 'slash_l', dmgMult: 0.98, rangeMult: 1.03, cd: 0.27 },
        { name: '回旋反勾', style: 'slash_r', dmgMult: 1.06, rangeMult: 1.06, cd: 0.27 },
        { name: '蚀月终结', style: 'overhead', dmgMult: 1.40, rangeMult: 1.14, cd: 0.45 }
      ],
      heavy: { name: '蚀月断腕重击', style: 'overhead', dmgMult: 1.55, rangeMult: 1.16, cd: 0.58 },
      motion: { pos: [-0.07, 0.045, 0.05], rot: [0.10, 0.62, -0.62], cadence: 1.08, sway: 1.15, flick: 1.25, bob: 0.6, swing: 1.12,
        third: { pitch: 1.75, yaw: 0.30, roll: -0.45, trail: 0.25, sweep: 0.05, elbow: -1.15, reach: 0.35 } },
      inspectType: 'karambit',
      inspectName: '蚀月弧环高速回旋',
      body: 0xd4a024,
      accent: 0x1a1510,
      emissive: 0xffdd55,
      swatch: 'linear-gradient(135deg, #ffd700, #3a2200)',
      desc: '鎏金星月弧形能量刃，3.15m 斩距 · 疾速四段连击（长按连挥）+ 右键重击！按 F 触发弧环高速回旋。'
    },
    knife_katana: {
      id: 'knife_katana',
      tier: 'purple',
      name: '星蚀打刀 · 居合',
      diamondPrice: 880,
      damage: 128,
      range: 3.6,
      combo: [
        { name: '居合一闪', style: 'slash_r', dmgMult: 1.02, rangeMult: 1.02, cd: 0.36 },
        { name: '逆袈裟纵劈', style: 'overhead', dmgMult: 1.38, rangeMult: 1.14, cd: 0.52 }
      ],
      heavy: { name: '星蚀天翔重劈', style: 'overhead', dmgMult: 1.58, rangeMult: 1.18, cd: 0.66 },
      motion: { pos: [0.02, -0.05, 0], rot: [0.20, 1.05, -0.05], cadence: 0.86, sway: 0.7, flick: 0.45, bob: 1.35, swing: 0.88,
        third: { pitch: 0.42, yaw: -0.14, roll: -0.06, trail: 1.55, sweep: 1, elbow: 0.07, reach: 0.12 } },
      inspectType: 'katana',
      inspectName: '居合拂刃 · 紫电弧光',
      body: 0x1a1230,
      accent: 0xd4a024,
      emissive: 0xb86bff,
      swatch: 'linear-gradient(135deg, #2b1452, #b86bff, #ffd038)',
      desc: '修长弧面星蚀长打刀，3.6m 居合长距 · 刚猛二段连击（长按连挥）+ 右键重击！'
    },
  },

  // 退役刀款向下相容映射：舊存檔中的已下架刀款自動導向相近的核心刀款
  KNIFE_ALIASES: {
    knife_dragon: 'knife_karambit',
    knife_tanto: 'knife_default',
    knife_kunai: 'knife_karambit',
    knife_scythe: 'knife_katana'
  },

  // 解析刀款 ID：舊 ID 先經映射，無效 ID 回退至制式短刃
  resolveKnifeId(id) {
    if (!id) return 'knife_default';
    const mapped = this.KNIFE_ALIASES[id] || id;
    return this.KNIFE_SKINS[mapped] ? mapped : 'knife_default';
  },

  // 4 Original Rift Walkers (断层行者)
  OPERATORS: {
    vanguard: {
      id: 'vanguard',
      name: '炽弧',
      codename: 'SOLAR-ARC',
      role: '突击',
      icon: '⚡',
      color: '#ff6b35',
      personality: '狂热突击 · 热血张扬',
      quotes: {
        start: '「别躲在掩体后面发抖了，让断层见识一下什么叫速度！」',
        kill: ['「太慢了！下一个！」', '「这波冲锋，够不够燃？」', '「连我尾灯都摸不到！」'],
        skill: '「引擎过载——全速突击！」'
      },
      passiveDesc: '冲刺移速 +12%，每次击败目标立即恢复 25 护盾',
      skillName: '过载折跃',
      skillCd: 14,
      skillDesc: '6 秒内移速 +35%、换弹提速，高速突入断层！'
    },
    phantom: {
      id: 'phantom',
      name: '聆渊',
      codename: 'ECHO-GAZE',
      role: '侦察',
      icon: '📡',
      color: '#00f0ff',
      personality: '冷酷黑客 · 毒舌精密',
      quotes: {
        start: '「你的心跳和藏身点，已经全部上传到我的屏幕里了。」',
        kill: ['「数据早已算出你的死期。」', '「毫无悬念的清理。」', '「躲？在我眼里你是透明的。」'],
        skill: '「星穹声呐展开——无处可逃。」'
      },
      passiveDesc: '雷达侦测范围 +45%，提前感知断层内敌方动向',
      skillName: '星穹声呐',
      skillCd: 13,
      skillDesc: '释放 3D 声呐脉冲，6 秒内透视附近星核箱与敌方信号！'
    },
    aegis: {
      id: 'aegis',
      name: '织光',
      codename: 'LUMEN-WEAVE',
      role: '支援',
      icon: '💉',
      color: '#00ff9d',
      personality: '温柔腹黑 · 护短医者',
      quotes: {
        start: '「我会保护好每一位队友……至于敌人嘛，请乖乖躺好哦~」',
        kill: ['「哎呀，不小心把你治成盒子了呢~」', '「温柔地送你回港吧♪」', '「不听医嘱可是会痛的哦。」'],
        skill: '「星光愈合光幕！大家撑住！」'
      },
      passiveDesc: '自带额外 +1 星能愈合剂，医疗回复效率 +25%',
      skillName: '愈合光幕',
      skillCd: 16,
      skillDesc: '立即恢复自身 55 生命与 40 护盾，并同步治疗附近队友！'
    },
    bastion: {
      id: 'bastion',
      name: '穹盾',
      codename: 'AEGIS-CORE',
      role: '重装',
      icon: '🛡️',
      color: '#ffd038',
      personality: '铁血老兵 · 沉稳霸气',
      quotes: {
        start: '「站在我身后，正面火力全由我一个人吃下。」',
        kill: ['「就这点火力，连我的盾都刮不花。」', '「钢铁防线，寸步不让！」', '「回去再练十年再来敲我的门。」'],
        skill: '「力场壁垒全开！尽管放马过来！」'
      },
      passiveDesc: '护盾上限 +30，全额伤害减免额外 +8%',
      skillName: '力场壁垒',
      skillCd: 18,
      skillDesc: '瞬间叠加 +100 过载力场护盾，硬抗首领与敌方小队！'
    },
    // —— 第二梯队四行者（机制与前四人不重叠；数值可由 engine.js triggerScan / 被动钩子调整）——
    nova: {
      id: 'nova',
      name: '星澜',
      codename: 'STAR-TIDE',
      role: '狙控',
      icon: '🎧',
      color: '#3ee0ff',
      personality: '元气电波 · 节奏狂热',
      quotes: {
        start: '「耳机音量调到最大——这一局的节拍，由我来打！」',
        kill: ['「拍子踩空了哦~」', '「爆头，完美卡点！」', '「这首歌，你听不到副歌了。」'],
        skill: '「星潮共振，全频段放大！」'
      },
      passiveDesc: '爆头伤害 +15%，开镜移动速度提升 15%',
      skillName: '星潮共振',
      skillCd: 15,
      skillDesc: '6 秒内武器伤害 +20%，并标记周围敌人 3 秒（透视）！'
    },
    umbra: {
      id: 'umbra',
      name: '月绒',
      codename: 'VIOLET-PUP',
      role: '潜袭',
      icon: '🐾',
      color: '#b8a0e0',
      personality: '寡言绒耳 · 黏人潜行',
      quotes: {
        start: '「……我会悄悄跟在后面，别走太快哦。」',
        kill: ['「……结束了。」', '「脚步太轻，你听不见的。」', '「安静点，乖。」'],
        skill: '「绒影潜伏——你碰不到我。」'
      },
      passiveDesc: '近战伤害 +30%，击败目标后 2 秒移速 +15%',
      skillName: '绒影潜伏',
      skillCd: 16,
      skillDesc: '5 秒进入相位虚化：受到伤害 -50%、移速 +20%！'
    },
    solis: {
      id: 'solis',
      name: '阳绒',
      codename: 'HONEY-PUP',
      role: '复苏',
      icon: '🐾',
      color: '#ffd96a',
      personality: '暖阳绒毛 · 撒娇守护',
      quotes: {
        start: '「阳光刚好，我们一起出发吧！」',
        kill: ['「对不起哦，要守护大家才行。」', '「好好休息一下吧。」', '「下次再一起玩？」'],
        skill: '「阳绒疗愈——再坚持一下！」'
      },
      passiveDesc: '脱离战斗 4 秒后，每秒自动回复 3 生命',
      skillName: '阳绒疗愈',
      skillCd: 17,
      skillDesc: '8 秒内每秒回复 8 生命与 5 护盾，并同步治疗附近队友！'
    },
    vulcan: {
      id: 'vulcan',
      name: '玄烬',
      codename: 'EMBER-HORN',
      role: '爆破',
      icon: '🔥',
      color: '#ff4a3a',
      personality: '桀骜战鬼 · 热血硬派',
      quotes: {
        start: '「挡路的全部烧成灰——跟上我的火！」',
        kill: ['「烧干净了。」', '「就这点能耐？」', '「下一个，过来受死！」'],
        skill: '「烬核——给我爆！」'
      },
      passiveDesc: '弹药穿甲 +20%，对护甲目标伤害显著提升',
      skillName: '烬核爆裂',
      skillCd: 18,
      skillDesc: '以自身为中心引爆烬核，8 米内敌人受到最高 110 点爆炸伤害！'
    }
  },

  // In-Raid Original Rift Objectives
  CONTRACTS: [
    { id: 'loot_3', title: '遗物回收：开启 3 个星核补给箱', type: 'crates', target: 3, reward: 12000 },
    { id: 'kill_3', title: '断层清扫：击败 3 名敌方行者/守卫', type: 'kills', target: 3, reward: 16000 },
    { id: 'value_35k', title: '高能采集：背包遗物估值达到 ✦35,000', type: 'value', target: 35000, reward: 18000 },
    { id: 'boss_hunt', title: '斩首协议：击败当前断层守望首领', type: 'boss', target: 1, reward: 32000 }
  ],

  // Original 4-Tier Rift Protocol Difficulties (2-4 tiers per zone!)
  EXTRACTION_DIFFICULTIES: {
    stable: {
      id: 'stable', label: 'Ⅰ 浅层巡逻', short: '浅层', color: '#38d986',
      hpMult: 0.85, dmgMult: 0.82, armorDelta: 0, tierBoostDelta: 0,
      rankMult: 0.80, rewardMult: 1.0, readinessMult: 0.65, bossSkillRate: 0.85,
      desc: '断层外缘低危区 · 敌军火力温和 · 适合稳健摸金'
    },
    surge: {
      id: 'surge', label: 'Ⅱ 潮汐突袭', short: '潮汐', color: '#38bdf8',
      hpMult: 1.12, dmgMult: 1.08, armorDelta: 1, tierBoostDelta: 1,
      rankMult: 1.20, rewardMult: 1.40, readinessMult: 1.15, bossSkillRate: 1.05,
      desc: '能量潮汐活跃 · 敌军+1级甲 · 蓝/紫高产'
    },
    overdrive: {
      id: 'overdrive', label: 'Ⅲ 过载强攻', short: '过载', color: '#f59e0b',
      hpMult: 1.42, dmgMult: 1.32, armorDelta: 1, tierBoostDelta: 2,
      rankMult: 1.65, rewardMult: 1.95, readinessMult: 1.65, bossSkillRate: 1.28,
      desc: '高危过载战区 · 精锐护卫密集 · 金/红高爆率'
    },
    eclipse: {
      id: 'eclipse', label: 'Ⅳ 终焉星蚀', short: '星蚀', color: '#ff2a55',
      hpMult: 1.80, dmgMult: 1.60, armorDelta: 2, tierBoostDelta: 2,
      rankMult: 2.35, rewardMult: 2.80, readinessMult: 2.30, bossSkillRate: 1.55,
      desc: '终极星蚀异变 · 满甲死斗首领 · 传说大红狂飙'
    }
  },

  // 撤離經濟閉環：高階戰備保險 / 磨損回收（信用點回收口，抑制Ⅲ/Ⅳ階 ×1.95～×2.8 帶來的後期通膨）＋新手低資保底券
  // gearRate＝依出擊裝備總價計；haulRate＝依帶出遺物估值計；premium/payout 僅在開啟保險且難度 insurable 時生效
  EXTRACTION_ECONOMY: {
    tiers: {
      stable:    { insurable: false, premiumRate: 0,    payoutRate: 0,    payoutCap: 0,      wearGearRate: 0,     haulTaxRate: 0 },
      surge:     { insurable: false, premiumRate: 0,    payoutRate: 0,    payoutCap: 0,      wearGearRate: 0.015, haulTaxRate: 0.01 },
      overdrive: { insurable: true,  premiumRate: 0.10, payoutRate: 0.40, payoutCap: 90000,  wearGearRate: 0.04,  haulTaxRate: 0.03 },
      eclipse:   { insurable: true,  premiumRate: 0.14, payoutRate: 0.45, payoutCap: 160000, wearGearRate: 0.07,  haulTaxRate: 0.05 }
    },
    // 成功撤離時「磨損＋保費」合計上限＝帶出估值的 25%（保證成功撤離仍有淨利），且不會把信用點扣成負數
    successFeeHaulCap: 0.25,
    // 新手低資保底券：信用點與倉庫總估值都過低時，以郵件發放一次性救濟（可領取後重新購裝）
    lowFundVoucher: {
      creditsBelow: 8000,      // 結算後信用點低於此值
      stashValueBelow: 25000,  // 且倉庫遺物估值低於此值
      maxRaids: 80,            // 僅限累計出擊 ≤ 80 場的新手
      cooldownHours: 20,       // 兩次發放間隔
      maxTotal: 6,             // 每帳號最多 6 張
      credits: 12000
    }
  },

  // 3 Original Floating Rift Zones
  MAPS: {
    cargo_bay: {
      id: 'cargo_bay',
      name: '浮空转运港',
      shapeLabel: '横向海港矩形',
      shapeDims: '960×520m',
      diffLabel: '浅层断层 · 3支小队',
      diffColor: '#38d986',
      difficulties: ['stable', 'surge'],
      minReadiness: 15000,
      readinessLv: 1,
      squadCount: 3,
      tierBoost: 0,
      rankMult: 0.4,
      lootLabel: '低爆率 (白/绿/蓝)',
      rankLabel: '段位分 ×0.4 (极少)',
      desc: '东西长港的双臂吊机横跨中央金库。沿青色高架轨可前往转运站与海堤。',
      district: { number: '01', sign: '转运枢纽', advert: '浮空货运' },
      soldierArmor: 'armor_lv1',
      soldierWeapons: ['mp5', 'ak47'],
      soldierSkins: ['default', 'green_jungle'],
      soldierMods: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      bossName: '👑 首领 · 港湾守望者「铁穹」',
      bossArchetype: 'iron_bastion',
      bossSkillName: '量子铁幕护盾',
      bossAccent: '#38d986',
      bossArmor: 'armor_lv4',
      bossWeapon: 'm4a1',
      bossSkin: 'purple_neon',
      bossMods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' },
      bossHp: 950
    },
    frost_harbor: {
      id: 'frost_harbor',
      name: '极地冰原科研港',
      shapeLabel: 'L型冰原半岛',
      shapeDims: '860×760m · L型',
      diffLabel: '中浅层 · 4支小队',
      diffColor: '#38bdf8',
      difficulties: ['stable', 'surge', 'overdrive'],
      minReadiness: 30000,
      readinessLv: 1,
      squadCount: 4,
      tierBoost: 1,
      rankMult: 0.75,
      lootLabel: '中低爆率 (绿/蓝/紫)',
      rankLabel: '段位分 ×0.75',
      desc: '极光下的冰晶阵列标示破冰核心馆。沿半岛前往船坞时留意东北冰裂谷。',
      district: { number: '02', sign: '极光中继', advert: '低温研究' },
      soldierArmor: 'armor_lv2',
      soldierWeapons: ['mp5', 'ak47', 'm4a1'],
      soldierSkins: ['blue_arc', 'green_jungle'],
      soldierMods: { optic: 'red_dot', muzzle: 'none', grip: 'none', mag: 'none' },
      bossName: '👑 首领 · 极地破冰官「霜陨」',
      bossArchetype: 'cryo_warden',
      bossSkillName: '绝对零度寒霜场',
      bossAccent: '#38bdf8',
      bossArmor: 'armor_lv4',
      bossWeapon: 'scar',
      bossSkin: 'blue_arc',
      bossMods: { optic: 'holo_2x', muzzle: 'compensator', grip: 'vertical', mag: 'extended' },
      bossHp: 1250
    },
    red_reactor: {
      id: 'red_reactor',
      name: '炽核熔炉区',
      shapeLabel: '纵向工业峡谷',
      shapeDims: '520×960m',
      diffLabel: '中层断层 · 4支小队',
      diffColor: '#ffb800',
      difficulties: ['stable', 'surge', 'overdrive', 'eclipse'],
      minReadiness: 55000,
      readinessLv: 2,
      squadCount: 4,
      tierBoost: 1,
      rankMult: 1.0,
      lootLabel: '中爆率 (蓝/紫/少量金)',
      rankLabel: '段位分 ×1.0 (标准)',
      desc: '熔炉磁环悬在四座冷却塔之间。穿过纵向工业峡谷，可抵达变电站和精炼厂。',
      district: { number: '03', sign: '聚变炉心', advert: '热能输送' },
      soldierArmor: 'armor_lv2',
      soldierWeapons: ['ak47', 'm4a1', 'm870'],
      soldierSkins: ['blue_arc', 'purple_neon'],
      soldierMods: { optic: 'red_dot', muzzle: 'none', grip: 'vertical', mag: 'none' },
      bossName: '👑 首领 · 熔炉执行官「烬灭」',
      bossArchetype: 'pyro_exec',
      bossSkillName: '熔核三联轰炸',
      bossAccent: '#ff6b2b',
      bossArmor: 'armor_lv5',
      bossWeapon: 'm4a1',
      bossSkin: 'gold_protocol',
      bossMods: { optic: 'acog_4x', muzzle: 'compensator', grip: 'laser', mag: 'extended' },
      bossHp: 1650
    },
    sand_citadel: {
      id: 'sand_citadel',
      name: '沙海断层要塞',
      shapeLabel: 'T型断层要塞',
      shapeDims: '880×740m · T型',
      diffLabel: '中高层 · 5支小队',
      diffColor: '#f59e0b',
      difficulties: ['surge', 'overdrive', 'eclipse'],
      minReadiness: 85000,
      readinessLv: 2,
      squadCount: 5,
      tierBoost: 2,
      rankMult: 1.4,
      lootLabel: '高爆率 (紫/金频出)',
      rankLabel: '段位分 ×1.4',
      desc: '日轮与阶梯塔俯瞰方尖圣殿。北部高台向南收窄，通往绿洲和荒漠空港。',
      district: { number: '04', sign: '日冕阵列', advert: '储光电站' },
      soldierArmor: 'armor_lv3',
      soldierWeapons: ['m4a1', 'scar', 'm870'],
      soldierSkins: ['gold_protocol', 'purple_amethyst'],
      soldierMods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'none' },
      bossName: '👑 首领 · 沙海督军「赤隼」',
      bossArchetype: 'sand_warlord',
      bossSkillName: '沙暴烟幕急袭',
      bossAccent: '#f59e0b',
      bossArmor: 'armor_lv5',
      bossWeapon: 'm249',
      bossSkin: 'gold_protocol',
      bossMods: { optic: 'acog_4x', muzzle: 'compensator', grip: 'vertical', mag: 'extended' },
      bossHp: 2100
    },
    void_citadel: {
      id: 'void_citadel',
      name: '星蚀观测塔',
      shapeLabel: '十字浮空裂隙岛',
      shapeDims: '860×860m · 十字',
      diffLabel: '深层断层 · 5支小队',
      diffColor: '#ff3b4e',
      difficulties: ['overdrive', 'eclipse'],
      minReadiness: 120000,
      readinessLv: 3,
      squadCount: 5,
      tierBoost: 2,
      rankMult: 1.8,
      lootLabel: '超高爆率 (紫/金/红频出)',
      rankLabel: '段位分 ×1.8 (暴涨)',
      desc: '观测塔的悬空黑晶连接四翼平台。穿过洋红光门可抵达中央金库，四角为深渊。',
      district: { number: '05', sign: '裂隙观测', advert: '深空讯号' },
      soldierArmor: 'armor_lv3',
      soldierWeapons: ['m4a1', 'm870', 'm24'],
      soldierSkins: ['purple_amethyst', 'purple_neon'],
      soldierMods: { optic: 'red_dot', muzzle: 'suppressor', grip: 'laser', mag: 'extended' },
      bossName: '👑 首领 · 断层主宰「冥寂」',
      bossArchetype: 'void_sovereign',
      bossSkillName: '星蚀瞬移+虚空EMP',
      bossAccent: '#c066ff',
      bossArmor: 'armor_lv5',
      bossWeapon: 'm24',
      bossSkin: 'red_skynet',
      bossMods: { optic: 'acog_4x', muzzle: 'compensator', grip: 'laser', mag: 'extended' },
      bossHp: 2800
    }
  },

  // 6 Original Sci-Fi Energy/Rail Firearms
  WEAPONS: {
    ak47: {
      id: 'ak47',
      name: '碎星-07 脉冲步枪',
      type: 'AR',
      price: 4500,
      damage: 32,
      headMult: 1.9,
      rpm: 570,
      magSize: 30,
      reserve: 180,
      reloadTime: 1.95,
      spread: 0.022,
      adsSpread: 0.0145,
      bloomPerShot: 0.0145,
      maxBloom: 0.086,
      bloomRecover: 0.16,
      moveSpreadMult: 1.15,
      recoilH: 0.0085,
      recoil: 0.021,
      mobility: 74,
      auto: true,
      pellets: 1,
      range: 132,
      adsFov: 52,
      desc: '重型动能脉冲步枪，单发穿透力强劲，后坐偏大，中近距离重火力压制利器。'
    },
    m4a1: {
      id: 'm4a1',
      name: '流光-19 磁轨卡宾',
      type: 'AR',
      price: 9500,
      damage: 24,
      headMult: 1.75,
      rpm: 750,
      magSize: 32,
      reserve: 192,
      reloadTime: 1.55,
      spread: 0.013,
      adsSpread: 0.0085,
      bloomPerShot: 0.0082,
      maxBloom: 0.048,
      bloomRecover: 0.24,
      moveSpreadMult: 0.85,
      recoilH: 0.0032,
      recoil: 0.0095,
      mobility: 84,
      auto: true,
      pellets: 1,
      range: 158,
      adsFov: 49,
      desc: '高射速高稳定度磁轨卡宾枪，弹道极其柔和，中远点射与全配件改装之王。'
    },
    mp5: {
      id: 'mp5',
      name: '蛰影-X7 粒子冲锋',
      type: 'SMG',
      price: 8000,
      damage: 19,
      headMult: 1.55,
      rpm: 940,
      magSize: 38,
      reserve: 266,
      reloadTime: 1.22,
      spread: 0.016,
      adsSpread: 0.0185,
      bloomPerShot: 0.0092,
      maxBloom: 0.058,
      bloomRecover: 0.28,
      moveSpreadMult: 0.55,
      recoilH: 0.0045,
      recoil: 0.0072,
      mobility: 96,
      auto: true,
      pellets: 1,
      range: 78,
      adsFov: 56,
      desc: '极限射速与顶级机动微粒子冲锋枪，贴脸爆发与高速游走突袭首选。'
    },
    revolver357: {
      id: 'revolver357',
      name: '断罪-VI 磁爆左轮',
      type: 'REVOLVER',
      price: 11500,
      damage: 78,
      headMult: 2.4,
      rpm: 230,
      magSize: 6,
      reserve: 60,
      reloadTime: 1.65,
      spread: 0.008,
      adsSpread: 0.0065,
      bloomPerShot: 0.028,
      maxBloom: 0.078,
      bloomRecover: 0.30,
      moveSpreadMult: 0.90,
      recoilH: 0.0020,
      recoil: 0.034,
      mobility: 92,
      auto: false,
      pellets: 1,
      range: 138,
      adsFov: 50,
      desc: '六发大口径磁爆转轮手炮，高机动 + 2.4× 爆头倍率；中键 / N 扇射打空弹巢（手机长按开火）。'
    },
    m870: {
      id: 'm870',
      name: '裂空-12 霰弹炮',
      type: 'SHOTGUN',
      price: 15000,
      damage: 18,
      headMult: 1.45,
      rpm: 88,
      magSize: 8,
      reserve: 48,
      reloadTime: 0.40,
      spread: 0.068,
      adsSpread: 0.026,
      bloomPerShot: 0.016,
      maxBloom: 0.052,
      bloomRecover: 0.22,
      moveSpreadMult: 0.50,
      recoilH: 0.0050,
      recoil: 0.046,
      mobility: 82,
      auto: false,
      pellets: 8,
      range: 42,
      adsFov: 56,
      desc: '8 枚高能鹿弹（总伤 144），支持 COD 式单发逐颗装填与开火即时打断装填，开镜精准收束！'
    },
    m24: {
      id: 'm24',
      name: '天璇-99 光束狙击',
      type: 'SNIPER',
      price: 25000,
      damage: 102,
      headMult: 2.6,
      rpm: 52,
      magSize: 5,
      reserve: 35,
      reloadTime: 2.35,
      spread: 0.082,
      adsSpread: 0.0018,
      bloomPerShot: 0.032,
      maxBloom: 0.092,
      bloomRecover: 0.22,
      moveSpreadMult: 1.80,
      recoilH: 0.0025,
      recoil: 0.058,
      mobility: 60,
      auto: false,
      pellets: 1,
      range: 245,
      adsFov: 22,
      hasScope: true,
      desc: '超远程高精度电磁光束狙击枪，内置高倍星穹瞄准镜，百米开外一击定音。'
    },
    vector: {
      id: 'vector',
      name: '疾电-V8 矢量冲锋',
      type: 'SMG',
      price: 11500,
      damage: 19,
      headMult: 1.75,
      rpm: 1080,
      magSize: 33,
      reserve: 165,
      reloadTime: 1.55,
      spread: 0.014,
      adsSpread: 0.015,
      bloomPerShot: 0.0088,
      maxBloom: 0.072,
      bloomRecover: 0.25,
      moveSpreadMult: 0.48,
      recoilH: 0.0052,
      recoil: 0.011,
      mobility: 90,
      auto: true,
      pellets: 1,
      range: 88,
      adsFov: 56,
      desc: '1080 RPM 极速下置反冲矢量冲锋枪，近距离倾泻弹幕瞬间蒸发对手。'
    },
    p90: {
      id: 'p90',
      name: '旋穹-50 顶置冲锋',
      type: 'SMG',
      price: 15800,
      damage: 23,
      headMult: 1.8,
      rpm: 900,
      magSize: 50,
      reserve: 200,
      reloadTime: 1.85,
      spread: 0.019,
      adsSpread: 0.0165,
      bloomPerShot: 0.0072,
      maxBloom: 0.056,
      bloomRecover: 0.26,
      moveSpreadMult: 0.35,
      recoilH: 0.0040,
      recoil: 0.013,
      mobility: 86,
      auto: true,
      pellets: 1,
      range: 102,
      adsFov: 54,
      desc: '50 发顶置半透明水平弹匣无托冲锋枪，高穿透高续航，移动跑打极稳。'
    },
    scar: {
      id: 'scar',
      name: '焚城-H2 重型战步',
      type: 'AR',
      price: 21500,
      damage: 40,
      headMult: 2.1,
      rpm: 500,
      magSize: 25,
      reserve: 125,
      reloadTime: 1.92,
      spread: 0.028,
      adsSpread: 0.0105,
      bloomPerShot: 0.0165,
      maxBloom: 0.088,
      bloomRecover: 0.15,
      moveSpreadMult: 1.30,
      recoilH: 0.0075,
      recoil: 0.024,
      mobility: 74,
      auto: true,
      pellets: 1,
      range: 168,
      adsFov: 48,
      desc: '大口径 7.62 重型战斗步枪，单发 40 高伤与极佳中远距点射精度。'
    },
    m249: {
      id: 'm249',
      name: '巨阙-L6 聚变机枪',
      type: 'LMG',
      price: 32000,
      damage: 26,
      headMult: 1.75,
      rpm: 780,
      magSize: 100,
      reserve: 300,
      reloadTime: 3.15,
      spread: 0.048,
      adsSpread: 0.0260,
      bloomPerShot: 0.0078,
      maxBloom: 0.076,
      bloomRecover: 0.14,
      moveSpreadMult: 1.55,
      recoilH: 0.0095,
      recoil: 0.020,
      mobility: 58,
      auto: true,
      pellets: 1,
      range: 155,
      adsFov: 52,
      desc: '100 发超大弹鼓链式轻机枪，强力火力压制与守点利器，全队推进核心。'
    },
    frostlance: {
      id: 'frostlance',
      name: '霜棱-S5 精确步枪',
      type: 'AR',
      price: 18500,
      damage: 46,
      headMult: 2.2,
      rpm: 360,
      magSize: 20,
      reserve: 120,
      reloadTime: 1.85,
      spread: 0.024,
      adsSpread: 0.0046,
      bloomPerShot: 0.017,
      maxBloom: 0.07,
      bloomRecover: 0.22,
      moveSpreadMult: 1.2,
      recoilH: 0.004,
      recoil: 0.026,
      mobility: 76,
      auto: false,
      pellets: 1,
      range: 205,
      adsFov: 38,
      desc: '半自动长管精确步枪，46 单发高伤 + 2.2× 爆头倍率，补足步枪与狙击之间的中远距离点杀。'
    },
    stormmaw: {
      id: 'stormmaw',
      name: '雷殛-24 连发霰弹',
      type: 'SHOTGUN',
      price: 19800,
      damage: 12,
      headMult: 1.35,
      rpm: 200,
      magSize: 12,
      reserve: 60,
      reloadTime: 0.34,
      spread: 0.076,
      adsSpread: 0.034,
      bloomPerShot: 0.013,
      maxBloom: 0.06,
      bloomRecover: 0.24,
      moveSpreadMult: 0.55,
      recoilH: 0.006,
      recoil: 0.032,
      mobility: 78,
      auto: true,
      pellets: 7,
      range: 34,
      adsFov: 58,
      desc: '全自动 7 枚弹丸霰弹枪（总伤 84），以射速换单发威力，适合破门与连续清房。'
    },
    starfall: {
      id: 'starfall',
      name: '星坠-P2 连发手枪',
      type: 'REVOLVER',
      price: 7200,
      damage: 21,
      headMult: 1.6,
      rpm: 720,
      magSize: 20,
      reserve: 160,
      reloadTime: 1.15,
      spread: 0.018,
      adsSpread: 0.0165,
      bloomPerShot: 0.0105,
      maxBloom: 0.066,
      bloomRecover: 0.3,
      moveSpreadMult: 0.45,
      recoilH: 0.005,
      recoil: 0.012,
      mobility: 98,
      auto: true,
      pellets: 1,
      range: 64,
      adsFov: 57,
      desc: '全自动轻型手枪，机动 98 为全武器最高，换弹仅 1.15 秒，低价跑图与残局补枪首选。'
    },
    sunwheel: {
      id: 'sunwheel',
      name: '曜轮-H9 旋管机枪',
      type: 'LMG',
      price: 36000,
      damage: 19,
      headMult: 1.5,
      rpm: 1020,
      magSize: 120,
      reserve: 360,
      reloadTime: 3.6,
      spread: 0.056,
      adsSpread: 0.03,
      bloomPerShot: 0.0058,
      maxBloom: 0.082,
      bloomRecover: 0.13,
      moveSpreadMult: 1.7,
      recoilH: 0.0075,
      recoil: 0.0125,
      mobility: 50,
      auto: true,
      pellets: 1,
      range: 138,
      adsFov: 54,
      desc: '三管旋转轻机枪，120 发弹鼓与 1020 RPM 持续倾泻，代价是全武器最低机动与最长换弹。'
    },
    stygian: {
      id: 'stygian',
      name: '冥河-Z1 磁轨重狙',
      type: 'SNIPER',
      price: 39000,
      damage: 128,
      headMult: 2.4,
      rpm: 38,
      magSize: 4,
      reserve: 24,
      reloadTime: 2.9,
      spread: 0.095,
      adsSpread: 0.0014,
      bloomPerShot: 0.04,
      maxBloom: 0.105,
      bloomRecover: 0.18,
      moveSpreadMult: 2.0,
      recoilH: 0.003,
      recoil: 0.072,
      mobility: 48,
      auto: false,
      pellets: 1,
      range: 290,
      adsFov: 18,
      hasScope: true,
      desc: '双轨加速反器材狙击枪，单发 128 伤害与 290 米最远射程，每一发都要慎重。'
    }
  },

  // Weapon Categories Registry (突击步枪 / 冲锋枪 / 轻机枪 / 狙击步枪 / 霰弹枪 / 手枪左轮)
  WEAPON_CATEGORIES: [
    { id: 'AR',       name: '突击步枪', short: '步枪',   tag: '步', icon: '🔫', color: '#2cf4ff' },
    { id: 'SMG',      name: '冲锋枪',   short: '冲锋枪', tag: '冲', icon: '⚡', color: '#38d986' },
    { id: 'LMG',      name: '轻机枪',   short: '机枪',   tag: '机', icon: '🔥', color: '#ffd038' },
    { id: 'SNIPER',   name: '狙击步枪', short: '狙击枪', tag: '狙', icon: '🎯', color: '#ff5ca8' },
    { id: 'SHOTGUN',  name: '霰弹枪',   short: '霰弹枪', tag: '霰', icon: '💥', color: '#ff922b' },
    { id: 'REVOLVER', name: '手枪/左轮', short: '手枪',   tag: '手', icon: '🤠', color: '#c070ff' }
  ],

  getWeaponCategory(wOrId) {
    const w = typeof wOrId === 'string' ? (this.WEAPONS[wOrId] || { type: wOrId }) : (wOrId || {});
    return this.WEAPON_CATEGORIES.find(c => c.id === w.type) || this.WEAPON_CATEGORIES[0];
  },

  buildWeaponOptgroupsHtml(selectedId, catFilter = 'all') {
    const allW = Object.values(this.WEAPONS || {});
    if (catFilter && catFilter !== 'all') {
      const cat = this.WEAPON_CATEGORIES.find(c => c.id === catFilter);
      const list = allW.filter(w => w.type === catFilter);
      return list.map(w => `<option value="${w.id}" ${w.id === selectedId ? 'selected' : ''}>[${cat ? cat.short : w.type}] ${w.name}</option>`).join('');
    }
    return this.WEAPON_CATEGORIES.map(cat => {
      const list = allW.filter(w => w.type === cat.id);
      if (!list.length) return '';
      return `<optgroup label="${cat.icon} ${cat.name} (${list.length})">` +
        list.map(w => `<option value="${w.id}" ${w.id === selectedId ? 'selected' : ''}>[${cat.short}] ${w.name}</option>`).join('') +
        `</optgroup>`;
    }).join('');
  },

  // Compute 6-axis Hexagon Radar stats (0..100) for any weapon + equipped attachments (7 Slots!)
  getWeaponRadarStats(weaponId, mods = {}) {
    const w = this.getModifiedWeapon(weaponId, mods);
    const barrel = this.ATTACHMENTS.barrel[w.mods.barrel];
    const rail = this.ATTACHMENTS.rail[w.mods.rail];
    const grip = this.ATTACHMENTS.grip[w.mods.grip];
    const mag = this.ATTACHMENTS.mag[w.mods.mag];
    const stock = this.ATTACHMENTS.stock[w.mods.stock];

    const mobDelta = (barrel.mobilityDelta || 0) + (rail.mobilityDelta || 0) + (stock.mobilityDelta || 0) + (grip.mobilityDelta || 0) - (mag.magMult > 1.3 ? 4 : 0);
    const clamp = v => Math.max(12, Math.min(100, Math.round(v)));
    return {
      damage: clamp((w.damage * (w.pellets || 1) / 115) * 100),
      fireRate: clamp((w.rpm / 960) * 100),
      stability: clamp(100 - (w.recoil / 0.062) * 82),
      range: clamp((w.range / 250) * 100),
      mobility: clamp((w.mobility || 75) + mobDelta),
      capacity: clamp((w.magSize / 46) * 100)
    };
  },

  // Expanded 7-Slot AAA Gunsmith Attachments System (Optic / Muzzle / Barrel / Tactical Rail / Grip / Mag / Stock)
  ATTACHMENTS: {
    optic: {
      none: { id: 'none', name: '原厂机械瞄具', price: 0, adsSpreadMult: 1.0, adsFovDelta: 0, desc: '标准机械照门准星。' },
      reflex_coyote: { id: 'reflex_coyote', magnification: '1×', name: '鹰眼开放式反射镜', price: 2600, adsSpreadMult: 0.78, adsFovDelta: -3, desc: '超宽无框视野，开镜散射 -22%。' },
      red_dot: { id: 'red_dot', magnification: '1×', name: '全息红点瞄具', price: 3200, adsSpreadMult: 0.72, adsFovDelta: -5, desc: '开镜散射 -28%，近战视野清晰。' },
      holo_2x: { id: 'holo_2x', magnification: '2×', name: '2倍衍射全息镜', price: 4800, adsSpreadMult: 0.60, adsFovDelta: -10, desc: '开镜散射 -40%，中距点射稳健。' },
      acog_4x: { id: 'acog_4x', magnification: '4×', name: '4倍星穹光学镜', price: 6800, adsSpreadMult: 0.48, adsFovDelta: -16, hasScope: true, desc: '高倍精准缩放，开镜散射 -52%。' },
      lpvo_6x: { id: 'lpvo_6x', magnification: '1–6×', name: '1-6x 可变倍战术镜', price: 8900, adsSpreadMult: 0.40, adsFovDelta: -21, hasScope: true, desc: '中远距通吃光学管，开镜散射 -60%。' },
      thermal_8x: { id: 'thermal_8x', magnification: '8×', name: '8倍星蚀热感镜', price: 11500, adsSpreadMult: 0.32, adsFovDelta: -26, hasScope: true, desc: '顶级远距高倍镜，开镜散射 -68%！' },
      holo_prism_3x: { id: 'holo_prism_3x', magnification: '3×', name: '3倍晶格全息镜', price: 7600, reqLv: 3, adsSpreadMult: 0.44, adsFovDelta: -13, desc: '【枪械 Lv.3 解锁】广角晶格红点，开镜散射 -56%！' },
      smart_target_6x: { id: 'smart_target_6x', magnification: '6×', name: '智能锁敌热感镜', price: 14800, reqLv: 6, adsSpreadMult: 0.28, adsFovDelta: -24, hasScope: true, desc: '【枪械 Lv.6 解锁】AI 辅助热成像，开镜散射 -72%！' }
    },
    muzzle: {
      none: { id: 'none', name: '标准枪口', price: 0, recoilMult: 1.0, dmgMult: 1.0, silenced: false, desc: '原厂枪口配置。' },
      flash_hider: { id: 'flash_hider', name: '三叉战术消焰器', price: 2900, recoilMult: 0.88, dmgMult: 1.02, silenced: false, desc: '抑制枪口火光，后坐力 -12%。' },
      suppressor: { id: 'suppressor', name: '战术消音器', price: 4500, recoilMult: 0.80, dmgMult: 1.0, silenced: true, desc: '隐藏火光、低沉消音、后坐力 -20%。' },
      compensator: { id: 'compensator', name: '重型制退补偿器', price: 5200, recoilMult: 0.65, dmgMult: 1.08, silenced: false, desc: '后坐力 -35%，单发伤害 +8%。' },
      heavy_brake: { id: 'heavy_brake', name: '双室坦克制退器', price: 6800, recoilMult: 0.56, dmgMult: 1.06, silenced: false, desc: '双侧泄压室，后坐力暴降 -44%！' },
      plasma_amp: { id: 'plasma_amp', name: '星能增压枪口', price: 8200, recoilMult: 0.72, dmgMult: 1.16, silenced: false, desc: '单发伤害 +16%，后坐力 -28%！' },
      quantum_sil: { id: 'quantum_sil', name: '量子消音穿甲管', price: 12000, recoilMult: 0.58, dmgMult: 1.14, silenced: true, desc: '满级神管！消音 + 后坐力 -42% + 伤害 +14%。' },
      titan_brake: { id: 'titan_brake', name: '巨锤三室稳压制退', price: 9600, reqLv: 2, recoilMult: 0.50, dmgMult: 1.10, silenced: false, desc: '【枪械 Lv.2 解锁】后坐力暴降 -50% + 伤害 +10%！' },
      void_suppressor: { id: 'void_suppressor', name: '虚空零噪消音管', price: 15500, reqLv: 5, recoilMult: 0.52, dmgMult: 1.18, silenced: true, desc: '【枪械 Lv.5 解锁】完全消音 + 伤害 +18% + 后坐力 -48%！' }
    },
    barrel: {
      none: { id: 'none', name: '原厂标准枪管', price: 0, dmgMult: 1.0, rangeMult: 1.0, recoilMult: 1.0, mobilityDelta: 0, desc: '均衡标准长度枪管。' },
      short_cqb: { id: 'short_cqb', name: '近战短突击枪管', price: 3800, dmgMult: 0.98, rangeMult: 0.88, recoilMult: 0.94, mobilityDelta: 12, desc: '机动性 +12，巷战极速举枪。' },
      heavy_fluted: { id: 'heavy_fluted', name: '重型凹槽精密管', price: 6400, dmgMult: 1.05, rangeMult: 1.18, recoilMult: 0.84, mobilityDelta: -4, desc: '射程 +18% · 后坐力 -16% · 伤害 +5%。' },
      carbon_match: { id: 'carbon_match', name: '碳纤维竞赛长管', price: 9800, dmgMult: 1.09, rangeMult: 1.26, recoilMult: 0.80, mobilityDelta: 6, desc: '伤害 +9% · 射程 +26% · 轻量机动 +6！' },
      rail_overdrive: { id: 'rail_overdrive', name: '电磁超频加速管', price: 16200, reqLv: 7, dmgMult: 1.16, rangeMult: 1.35, recoilMult: 0.74, mobilityDelta: 4, desc: '【枪械 Lv.7 解锁】伤害 +16% · 射程 +35% · 后坐力 -26%！' }
    },
    rail: {
      none: { id: 'none', name: '原厂磁轨护套', price: 0, recoilMult: 1.0, spreadMult: 1.0, mobilityDelta: 0, desc: '标准基础碳钛科幻护套（含机身一体顶部磁轨）。' },
      picatinny_quad: { id: 'picatinny_quad', name: '四向磁悬浮脉冲导轨', price: 4200, recoilMult: 0.88, spreadMult: 0.88, mobilityDelta: -2, desc: '全贴合四向钛合金电磁导轨，稳定 +12% · 散射 -12%。' },
      mlok_carbon: { id: 'mlok_carbon', name: '超导蜂窝光子导轨', price: 6800, recoilMult: 0.86, spreadMult: 0.82, mobilityDelta: 8, desc: '轻量散热超导护罩与光子导轨，机动 +8 · 散射 -18%。' },
      cyber_chassis: { id: 'cyber_chassis', name: '星蚀全包量子护甲轨', price: 10800, recoilMult: 0.78, spreadMult: 0.76, mobilityDelta: 4, desc: '顶级全包裹科幻量子护甲导轨笼！后坐力 -22% · 散射 -24%！' },
      tri_laser_rail: { id: 'tri_laser_rail', name: '三束全息矩阵导轨', price: 13800, reqLv: 4, recoilMult: 0.74, spreadMult: 0.66, mobilityDelta: 6, desc: '【枪械 Lv.4 解锁】三点全息激光矩阵校准！散射 -34% · 后坐力 -26%！' }
    },
    grip: {
      none: { id: 'none', name: '无下挂配件', price: 0, spreadMult: 1.0, recoilMult: 1.0, mobilityDelta: 0, desc: '无额外握把。' },
      stubby_ergo: { id: 'stubby_ergo', name: '短直人体工学握把', price: 3200, spreadMult: 0.84, recoilMult: 0.86, mobilityDelta: 5, desc: '短小精悍，机动 +5 · 后坐力 -14%。' },
      vertical: { id: 'vertical', name: '垂直战术握把', price: 3800, spreadMult: 0.78, recoilMult: 0.80, mobilityDelta: 0, desc: '后坐力 -20%，腰射散射 -22%。' },
      angled: { id: 'angled', name: '轻量化斜握把', price: 4200, spreadMult: 0.70, recoilMult: 0.85, mobilityDelta: 6, desc: '极速举枪，腰射散射 -30%。' },
      laser: { id: 'laser', name: '侧挂绿芒战术镭射', price: 5200, spreadMult: 0.52, recoilMult: 0.90, mobilityDelta: 2, desc: '安装于侧导轨！腰射散射 -48%。' },
      bipod_grip: { id: 'bipod_grip', name: '折叠战术两脚架', price: 6900, spreadMult: 0.68, recoilMult: 0.68, mobilityDelta: -3, desc: '重型架枪支架，后坐力暴降 -32%！' },
      gyro_stab: { id: 'gyro_stab', name: '磁悬浮陀螺稳枪器', price: 9600, spreadMult: 0.45, recoilMult: 0.62, mobilityDelta: 2, desc: '顶级稳枪器！后坐力 -38%，散射 -55%。' },
      apex_vert: { id: 'apex_vert', name: '极峰碳纤防滑垂握', price: 11800, reqLv: 5, spreadMult: 0.42, recoilMult: 0.56, mobilityDelta: 6, desc: '【枪械 Lv.5 解锁】后坐力 -44% · 散射 -58% · 机动 +6！' }
    },
    mag: {
      none: { id: 'none', name: '标准弹匣', price: 0, magMult: 1.0, reloadMult: 1.0, desc: '原厂标准弹匣容量。' },
      fast_pull: { id: 'fast_pull', name: '快拔环碳纤弹匣', price: 4200, magMult: 1.15, reloadMult: 0.74, desc: '带底部快拔环，换弹提速 26% · 弹容 +15%。' },
      extended: { id: 'extended', name: '快速扩容弹匣', price: 5500, magMult: 1.4, reloadMult: 0.85, desc: '弹匣 +40%，换弹提速 15%。' },
      transparent_45: { id: 'transparent_45', name: '透明可视45发长匣', price: 7200, magMult: 1.55, reloadMult: 0.88, desc: '半透明余弹可视窗，弹容 +55%。' },
      dual_drum: { id: 'dual_drum', name: '钛合金双联弹鼓', price: 9200, magMult: 1.85, reloadMult: 0.95, desc: '左右双鼓供弹！容量暴增 +85%！' },
      star_core_mag: { id: 'star_core_mag', name: '星核超容快换匣', price: 13500, magMult: 2.0, reloadMult: 0.72, desc: '顶级弹匣！容量翻倍 + 换弹提速 28%！' },
      quantum_60_mag: { id: 'quantum_60_mag', name: '量子四排60发神匣', price: 17500, reqLv: 8, magMult: 2.35, reloadMult: 0.66, desc: '【枪械 Lv.8 解锁】容量 +135% + 换弹提速 34%！' }
    },
    stock: {
      none: { id: 'none', name: '原厂标准枪托', price: 0, recoilMult: 1.0, adsSpreadMult: 1.0, mobilityDelta: 0, desc: '标准原厂枪托。' },
      skeleton_fold: { id: 'skeleton_fold', name: '镂空金属折叠托', price: 3600, recoilMult: 0.92, adsSpreadMult: 0.94, mobilityDelta: 14, desc: '轻量化金属架，机动性 +14 · 后坐力 -8%。' },
      sniper_cheek: { id: 'sniper_cheek', name: '精密可调贴腮托', price: 6800, recoilMult: 0.78, adsSpreadMult: 0.82, mobilityDelta: -2, desc: '后坐力 -22% · 开镜精准度 +18%！' },
      recoil_buffer: { id: 'recoil_buffer', name: '液压缓冲重型托', price: 9400, recoilMult: 0.72, adsSpreadMult: 0.86, mobilityDelta: -4, desc: '顶级减震缓冲托，后坐力狂降 -28%！' },
      carbon_ultralight: { id: 'carbon_ultralight', name: '超轻碳纤突击神托', price: 12800, reqLv: 6, recoilMult: 0.68, adsSpreadMult: 0.76, mobilityDelta: 12, desc: '【枪械 Lv.6 解锁】后坐力 -32% · 开镜精准 +24% · 机动 +12！' }
    }
  },

  // Original 《星蚀回响》 Single-Slot Tactical Resonance Module (Replaces CoD 3-slot perks & 3-tier streaks!)
  RESONANCE_MODULES: {
    pulse_scan: { id: 'pulse_scan', icon: '📡', name: '局部脉冲扫描', desc: '共鸣满 100% 后按 [9] 触发：10秒局部雷达脉冲突显敌军方位。', color: '#2cf4ff' },
    emergency_shield: { id: 'emergency_shield', icon: '🛡️', name: '瞬发应急护盾', desc: '共鸣满 100% 后按 [9] 触发：瞬间回复 +90 护盾与 +35 生命，绝境反打！', color: '#18ffa8' }
  },

  // Original 《星蚀回响》 Bomb-Mode Per-Round Rift Anomalies (Equal for both teams, announced every round!)
  RIFT_ANOMALIES: [
    { id: 'standard',      icon: '⚖️', name: '标准观测协议', color: '#2cf4ff', desc: '纯净硬核对枪回合，无环境异常。' },
    { id: 'low_grav',      icon: '🌀', name: '低重力裂隙',   color: '#c066ff', desc: '全图重力降低 45%，立体高跳架枪！' },
    { id: 'emp_surge',     icon: '⚡', name: '电磁过载潮',   color: '#ffd038', desc: '全员换弹与切枪速度 +30%，快节奏对拼！' },
    { id: 'star_fog',      icon: '🌫️', name: '星雾弥漫',     color: '#7dd3fc', desc: '断层浓雾降临，近战冲锋/霰弹/热成像主场！' },
    { id: 'fast_detonate', icon: '💥', name: '极速引爆协议', color: '#ff3b4e', desc: '星核爆破弹倒计时缩至 22 秒，极限回防！' }
  ],

  // Weapon Mastery Level Helper (Lv.1 ~ Lv.10, upgraded via combat kills or 5v5 Bomb 武器经验卡!)
  getWeaponLevelInfo(xp = 0) {
    let lv = 1;
    let rem = Math.max(0, Math.floor(xp || 0));
    while (lv < 10) {
      const need = 100 + (lv - 1) * 50;
      if (rem >= need) { rem -= need; lv++; } else break;
    }
    const nextNeed = lv >= 10 ? 0 : (100 + (lv - 1) * 50);
    return { lv, curXp: rem, nextNeed, maxLv: 10, dmgBonus: 1 + (lv - 1) * 0.015, recoilBonus: Math.max(0.82, 1 - (lv - 1) * 0.015) };
  },

  getWeaponDisplayName(weaponId, save = null) {
    const custom = save && save.weaponCustomNames && save.weaponCustomNames[weaponId];
    if (custom && String(custom).trim()) return this.filterSensitiveText(String(custom).trim());
    return (this.WEAPONS && this.WEAPONS[weaponId] && this.WEAPONS[weaponId].name) || weaponId;
  },

  getWeaponPowerScore(weaponId, save = null) {
    const xp = (save && save.weaponXp && save.weaponXp[weaponId]) || 0;
    const kills = (save && save.weaponKills && save.weaponKills[weaponId]) || 0;
    const info = this.getWeaponLevelInfo(xp);
    const mods = (save && save.weaponMods && save.weaponMods[weaponId]) || {};
    const equippedMods = Object.values(mods).filter(v => v && v !== 'none').length;
    const score = 100 + (info.lv - 1) * 450 + Math.floor(xp * 0.8) + kills * 35 + equippedMods * 120;
    let tierName = '✦ 新晋射手', tierColor = '#9aa7b8';
    if (score >= 4500) { tierName = '👑 传奇枪王'; tierColor = '#ff3b4e'; }
    else if (score >= 2600) { tierName = '💎 宗师枪手'; tierColor = '#ffd038'; }
    else if (score >= 1400) { tierName = '🔥 战区专家'; tierColor = '#c066ff'; }
    else if (score >= 600)  { tierName = '⚡ 精锐熟手'; tierColor = '#2cf4ff'; }
    return { score, lv: info.lv, xp, kills, tierName, tierColor };
  },

  // Tactical Detachable Magazine System (Physical Stash / Loadout Gear!)
  MAGAZINES: {
    mag_std:     { id: 'mag_std',     lv: 1, name: 'Lv1 制式标准弹匣',   price: 3500,  magMult: 1.00, reloadMult: 1.00, extraMags: 0, rarity: 'common',   w: 1, h: 2, color: '#9aa7b8', desc: '原厂标准容量弹匣（战备 +✦3,500）。' },
    mag_fast:    { id: 'mag_fast',    lv: 2, name: 'Lv2 碳纤快拔弹匣',   price: 12000, magMult: 1.15, reloadMult: 0.75, extraMags: 1, rarity: 'uncommon', w: 1, h: 2, color: '#38d986', desc: '弹容 +15% · 换弹提速 25% · 备弹 +1 匣。' },
    mag_ext:     { id: 'mag_ext',     lv: 3, name: 'Lv3 战术扩容弹匣',   price: 26000, magMult: 1.40, reloadMult: 0.90, extraMags: 2, rarity: 'rare',     w: 1, h: 2, color: '#38a8ff', desc: '弹容 +40% · 换弹提速 10% · 备弹 +2 匣。' },
    mag_drum:    { id: 'mag_drum',    lv: 4, name: 'Lv4 重型双鼓弹鼓',   price: 52000, magMult: 1.80, reloadMult: 1.08, extraMags: 3, rarity: 'epic',     w: 2, h: 2, color: '#c070ff', desc: '弹容暴增 +80% · 备弹 +3 匣 · 压制火力核心。' },
    mag_quantum: { id: 'mag_quantum', lv: 5, name: 'Lv5 星蚀磁轨量子匣', price: 98000, magMult: 1.60, reloadMult: 0.70, extraMags: 4, rarity: 'gold',     w: 1, h: 2, color: '#ffd038', desc: '顶级量子供弹！弹容 +60% · 换弹提速 30% · 备弹 +4 匣！' }
  },

  READINESS_TIERS: [
    { lv: 0, name: 'Lv.0 裸装跑刀',   minVal: 0,      color: '#ff5c72', mapsLabel: '仅建议低危或强制进入' },
    { lv: 1, name: 'Lv.1 轻装侦察',   minVal: 15000,  color: '#38d986', mapsLabel: '可进：浮空转运港' },
    { lv: 2, name: 'Lv.2 常规突击',   minVal: 55000,  color: '#38a8ff', mapsLabel: '可进：浮空转运港 / 炽核熔炉区' },
    { lv: 3, name: 'Lv.3 重装精锐',   minVal: 120000, color: '#c070ff', mapsLabel: '全图畅通（含星蚀观测塔）' },
    { lv: 4, name: 'Lv.4 星蚀满编',   minVal: 220000, color: '#ffd038', mapsLabel: '全图战神级战备' }
  ],

  computeCombatReadiness(save) {
    if (!save) return { value: 0, lv: 0, tier: this.READINESS_TIERS[0], ammoCount: 0, hasMag: false, hasWeapon: false, hasArmor: false, hasHelmet: false, unlockedMaps: [] };
    let val = 0;
    const w = save.equippedWeapon && this.WEAPONS[save.equippedWeapon];
    const m = save.equippedMag && this.MAGAZINES[save.equippedMag];
    const a = save.equippedArmor && this.ARMORS[save.equippedArmor];
    const h = save.equippedHelmet && this.HELMETS[save.equippedHelmet];
    const b = save.equippedBackpack && this.BACKPACKS[save.equippedBackpack];
    const rg = save.equippedRig && this.TACTICAL_RIGS && this.TACTICAL_RIGS[save.equippedRig];
    const am = save.equippedAmmo && this.AMMO_TIERS[save.equippedAmmo];
    const rigMagRounds = Array.isArray(save.rigItems)
      ? save.rigItems.reduce((sum, it) => sum + (it && it.gearType === 'magazine' ? (Number(it.rounds ?? it.ammoCount) || 0) : 0), 0)
      : 0;
    const rigLooseAmmoRounds = Array.isArray(save.rigItems)
      ? save.rigItems.reduce((sum, it) => sum + (it && it.gearType === 'ammo' && (!am || it.gearId === am.id) ? (Number(it.ammoCount ?? it.ammoAmt) || 0) : 0), 0)
      : 0;
    const stashAmmoRounds = (am && Array.isArray(save.stash))
      ? save.stash.reduce((sum, it) => sum + (it && it.gearType === 'ammo' && it.gearId === am.id ? Math.max(0, Number(it.ammoCount ?? it.ammoAmt) || 0) : 0), 0)
      : 0;
    const ammoCount = ((am && save.ammoStock && save.ammoStock[am.id]) ? save.ammoStock[am.id] : 0) + stashAmmoRounds + rigLooseAmmoRounds + rigMagRounds;

    if (w) val += (w.price || 8000);
    if (m) val += (m.price || 3500);
    if (a) val += (a.price || 5000);
    if (h) val += (h.price || 4000);
    if (b) val += (b.price || 3500);
    if (rg) val += (rg.price || 4200);
    if (Array.isArray(save.rigItems)) {
      val += save.rigItems.reduce((sum, it) => sum + Math.max(0, Number(it && it.value) || 0), 0);
    }
    if (am && ammoCount > 0) val += Math.round((am.price / (am.packSize || 60)) * Math.min(300, ammoCount));
    // 没有主武器时补给品不计入，避免空手也显示达标
    const sup = w ? (save.supplies || {}) : {};
    val += Math.min(6, sup.medkit || 0) * 900 + Math.min(6, sup.shield_cell || 0) * 1100;
    val += (Math.min(4, sup.frag || 0) + Math.min(4, sup.flash || 0) + Math.min(4, sup.smoke || 0)) * 700;

    let tier = this.READINESS_TIERS[0];
    for (const t of this.READINESS_TIERS) {
      if (val >= t.minVal) tier = t;
    }
    if (!w) tier = { ...this.READINESS_TIERS[0], lv: 0, name: '未达标 · 缺主武器', color: '#f87171' };
    const unlockedMaps = Object.values(this.MAPS || {}).filter(mp => mp.minReadiness !== undefined && val >= mp.minReadiness).map(mp => mp.id);
    return {
      value: Math.round(val),
      lv: tier.lv,
      tier,
      ammoCount,
      hasMag: !!m,
      hasWeapon: !!w,
      hasArmor: !!a,
      hasHelmet: !!h,
      unlockedMaps
    };
  },

  // 5-Tier Armor-Piercing Ammo System (Bought with Credits, 60 rounds/box)
  AMMO_TIERS: {
    ammo_lv1: { id: 'ammo_lv1', lv: 1, name: 'Lv1 制式动能弹', pen: 0.15, dmgMult: 1.00, packSize: 60, price: 1200, color: '#9aa7b8', desc: '基础穿透 15%，每盒 60 发。' },
    ammo_lv2: { id: 'ammo_lv2', lv: 2, name: 'Lv2 钢芯穿甲弹', pen: 0.35, dmgMult: 1.08, packSize: 60, price: 2800, color: '#38d986', desc: '护甲穿透 35%，伤害 +8%，每盒 60 发。' },
    ammo_lv3: { id: 'ammo_lv3', lv: 3, name: 'Lv3 钨金破甲弹', pen: 0.55, dmgMult: 1.16, packSize: 60, price: 5600, color: '#38a8ff', desc: '护甲穿透 55%，伤害 +16%，专克中级护甲。' },
    ammo_lv4: { id: 'ammo_lv4', lv: 4, name: 'Lv4 等离子穿甲弹', pen: 0.78, dmgMult: 1.25, packSize: 60, price: 10500, color: '#b86bff', desc: '护甲穿透 78%，伤害 +25%，撕碎重甲防线！' },
    ammo_lv5: { id: 'ammo_lv5', lv: 5, name: 'Lv5 星蚀裂界弹', pen: 0.96, dmgMult: 1.38, packSize: 60, price: 18000, color: '#ff3b4e', desc: '顶级红弹！96% 无视护甲穿透 + 38% 伤害增幅！' }
  },

  // 管式霰彈槍的時間單位為每發，其他武器為整個彈匣。
  modifiedReloadTime(weapon, multiplier = 1) {
    const seconds = weapon.reloadTime * multiplier;
    return Number((weapon.type === 'SHOTGUN'
      ? Math.max(0.28, Math.min(0.45, seconds))
      : Math.max(0.65, seconds)).toFixed(2));
  },

  hitMultipliers: { upper: 1, lower: 0.85, arm: 0.70, leg: 0.55 },
  hitMultiplier(weapon, zone) {
    return zone === 'head' ? (weapon.headMult || 1.8) : (this.hitMultipliers[zone] || 1);
  },

  // 回傳散布錐半徑與射距的比值，供實戰射線與改槍台共用。
  weaponSpread(w, ads, bloom = 0, movement = 0, steady = false, leaning = false) {
    const shotgun = w.type === 'SHOTGUN';
    let base = ads ? (w.adsSpread ?? 0.014) * (w.type === 'SNIPER' ? 1.4 : shotgun ? 1.05 : 2.15)
      : (w.spread ?? 0.024) * 2.25;
    if (!ads && w.type === 'SNIPER') base = Math.max(base, 0.13);
    let total = base + movement + bloom * (ads ? 1.15 : 1.55);
    if (steady) total *= 0.85;
    if (leaning && ads) total *= 0.90;
    if (ads) total *= 0.67;
    const adsCap = (shotgun ? Math.max(0.11, (w.adsSpread || 0.056) * 2.1)
      : Math.max(0.068, (w.adsSpread || 0.014) * 2.4 + (w.maxBloom || 0.065) * 1.15)) * 0.67;
    return Math.min(ads ? adsCap : 0.28, Math.max(0.0015, total));
  },

  damageFalloffStart(weapon) {
    return weapon.range * 0.28;
  },

  distanceMultiplier(weapon, dist) {
    const dropStart = this.damageFalloffStart(weapon);
    if (dist <= dropStart) return 1;
    const min = weapon.type === 'SNIPER' ? 0.75 : (weapon.type === 'SHOTGUN' ? 0.30 : 0.45);
    const t = Math.min(1, (dist - dropStart) / Math.max(1, weapon.range - dropStart));
    return 1 - t * (1 - min);
  },

  // Calculate effective weapon stats with equipped 7-Slot Gunsmith attachments
  getModifiedWeapon(weaponId, mods = {}) {
    const base = this.WEAPONS[weaponId] || this.WEAPONS.ak47;
    const opt = this.ATTACHMENTS.optic[mods.optic || 'none'] || this.ATTACHMENTS.optic.none;
    const muz = this.ATTACHMENTS.muzzle[mods.muzzle || 'none'] || this.ATTACHMENTS.muzzle.none;
    const bar = this.ATTACHMENTS.barrel[mods.barrel || 'none'] || this.ATTACHMENTS.barrel.none;
    const rl  = this.ATTACHMENTS.rail[mods.rail || 'none'] || this.ATTACHMENTS.rail.none;
    const grp = this.ATTACHMENTS.grip[mods.grip || 'none'] || this.ATTACHMENTS.grip.none;
    const mag = this.ATTACHMENTS.mag[mods.mag || 'none'] || this.ATTACHMENTS.mag.none;
    const stk = this.ATTACHMENTS.stock[mods.stock || 'none'] || this.ATTACHMENTS.stock.none;

    return {
      ...base,
      damage: Math.round(base.damage * (muz.dmgMult || 1) * (bar.dmgMult || 1)),
      range: Math.round(base.range * (bar.rangeMult || 1)),
      magSize: Math.max(base.magSize, Math.round(base.magSize * (mag.magMult || 1))),
      reloadTime: this.modifiedReloadTime(base, mag.reloadMult || 1),
      spread: base.spread * (grp.spreadMult || 1) * (rl.spreadMult || 1),
      adsSpread: base.adsSpread * (opt.adsSpreadMult || 1) * (stk.adsSpreadMult || 1),
      recoil: base.recoil * (muz.recoilMult || 1) * (bar.recoilMult || 1) * (rl.recoilMult || 1) * (grp.recoilMult || 1) * (stk.recoilMult || 1),
      adsFov: Math.max(18, base.adsFov + (opt.adsFovDelta || 0)),
      hasScope: !!(base.hasScope || opt.hasScope),
      silenced: !!muz.silenced,
      mods: {
        optic: opt.id,
        muzzle: muz.id,
        barrel: bar.id,
        rail: rl.id,
        grip: grp.id,
        mag: mag.id,
        stock: stk.id
      }
    };
  },

  // 5-Tier Skin Rarity Tiers (Green -> Blue -> Purple -> Gold -> Red)
  SKIN_TIERS: {
    green:  { name: '绿色·军规', color: '#38d986', css: 'tier-green',  order: 1 },
    blue:   { name: '蓝色·受限', color: '#38a8ff', css: 'tier-blue',   order: 2 },
    purple: { name: '紫色·保密', color: '#b86bff', css: 'tier-purple', order: 3 },
    gold:   { name: '黄色·隐秘', color: '#ffd038', css: 'tier-gold',   order: 4 },
    red:    { name: '红色·典藏', color: '#ff3b4e', css: 'tier-red',    order: 5 }
  },

  SKINS: {
    // 🟢 GREEN (军规级)
    default: {
      id: 'default', tier: 'green', name: '原厂军规', diamondPrice: 0,
      body: 0x202e3d, accent: 0x526c80, wood: 0x1b2638, emissive: 0x6cdeca,
      legacyPalette: { body: 0x2b3340, accent: 0x1b2029, wood: 0x1b2638, emissive: 0x38d986 },
      swatch: 'linear-gradient(135deg, #202e3d, #6cdeca)',
      desc: '标准科幻碳钛哑光灰钢涂装。'
    },
    green_jungle: {
      id: 'green_jungle', tier: 'green', name: '丛林迷彩', diamondPrice: 80,
      body: 0x102e29, accent: 0x24654f, wood: 0x102e29, emissive: 0x65e6a1,
      legacyPalette: { body: 0x2e4a34, accent: 0x1e2e20, wood: 0x1c2c24, emissive: 0x4de088 },
      swatch: 'linear-gradient(135deg, #102e29, #65e6a1)',
      desc: '林地作战军绿色科幻复合涂装。'
    },
    green_desert: {
      id: 'green_desert', tier: 'green', name: '荒漠沙暴', diamondPrice: 100, retired: true, replacedBy: 'green_jungle',
      body: 0x9c8259, accent: 0x4d3f2b, wood: 0x2a313d, emissive: 0x80d696,
      swatch: 'linear-gradient(135deg, #a88f63, #52432c)',
      desc: '经典沙色钛金耐磨科幻涂层。'
    },

    // 🔵 BLUE (受限级)
    blue_cobalt: {
      id: 'blue_cobalt', tier: 'blue', name: '钴蓝冰锋', diamondPrice: 220, retired: true, replacedBy: 'blue_arc',
      body: 0x1d4e89, accent: 0x0f2544, wood: 0x17365e, emissive: 0x38c0ff,
      swatch: 'linear-gradient(135deg, #1d4e89, #38c0ff)',
      desc: '深蓝金属拉丝配冰蓝战术导轨。'
    },
    blue_arctic: {
      id: 'blue_arctic', tier: 'blue', name: '极地雪狐', diamondPrice: 260, retired: true, replacedBy: 'blue_arc',
      body: 0xdbe7f5, accent: 0x3874b8, wood: 0x8faac7, emissive: 0x00d9ff,
      swatch: 'linear-gradient(135deg, #eef5ff, #3874b8)',
      desc: '纯白雪地迷彩配冷蓝合金件。'
    },
    blue_arc: {
      id: 'blue_arc', tier: 'blue', name: '深海电弧', diamondPrice: 300,
      body: 0x081d36, accent: 0x14649d, wood: 0x081d36, emissive: 0x33deff,
      legacyPalette: { body: 0x0d213d, accent: 0x0088cc, wood: 0x102847, emissive: 0x00f0ff },
      swatch: 'linear-gradient(135deg, #081d36, #33deff)',
      desc: '深海蓝黑枪身镶嵌高频青蓝光带。'
    },

    // 🟣 PURPLE (保密级)
    purple_neon: {
      id: 'purple_neon', tier: 'purple', name: '霓虹赛博', diamondPrice: 520,
      body: 0x201638, accent: 0x5240c6, wood: 0x201638, emissive: 0xaf81ff,
      legacyPalette: { body: 0x241442, accent: 0xff2a75, wood: 0x3a1c5e, emissive: 0xc066ff },
      swatch: 'linear-gradient(135deg, #5240c6, #af81ff)',
      desc: '电离蓝紫像素阶梯流光涂装。'
    },
    purple_sakura: {
      id: 'purple_sakura', tier: 'purple', name: '樱落绯紫', diamondPrice: 580, retired: true, replacedBy: 'purple_amethyst',
      body: 0xf4e4f2, accent: 0xd966b8, wood: 0xe8a0cf, emissive: 0xff66cc,
      swatch: 'linear-gradient(135deg, #fff0fa, #c855e0)',
      desc: '珍珠粉白与绯紫渐变涂装，优雅凌厉。'
    },
    purple_amethyst: {
      id: 'purple_amethyst', tier: 'purple', name: '暗夜紫晶', diamondPrice: 640,
      body: 0x180e2d, accent: 0x6638a0, wood: 0x180e2d, emissive: 0xcf96ff,
      legacyPalette: { body: 0x190d2e, accent: 0x7b2cbf, wood: 0x2c1452, emissive: 0xd175ff },
      swatch: 'linear-gradient(135deg, #180e2d, #cf96ff)',
      desc: '暗黑紫水晶阳极氧化工艺。'
    },

    // 🟡 GOLD / YELLOW (隐秘级)
    gold_protocol: {
      id: 'gold_protocol', tier: 'gold', name: '鎏金圣约', diamondPrice: 1180,
      body: 0x1b2940, accent: 0x6783b7, wood: 0x1b2940, emissive: 0xe8f5ff,
      legacyPalette: { body: 0xd4a024, accent: 0x18181f, wood: 0x996d10, emissive: 0xffe066 },
      swatch: 'linear-gradient(135deg, #1b2940, #e8f5ff)',
      desc: '黑曜碳纤维与冷白金细工拼接，尊贵象征。'
    },
    gold_lava: {
      id: 'gold_lava', tier: 'gold', name: '熔岩流金', diamondPrice: 1380, retired: true, replacedBy: 'gold_protocol',
      body: 0x291c0d, accent: 0xff9900, wood: 0x4a2c0c, emissive: 0xffcc22,
      swatch: 'linear-gradient(135deg, #ffae00, #5c2800)',
      desc: '炽热金橙熔岩纹路在枪身导轨间流淌。'
    },

    // 🔴 RED (典藏级)
    red_skynet: {
      id: 'red_skynet', tier: 'red', name: '猩红渊网', diamondPrice: 2180,
      body: 0x160f27, accent: 0x523079, wood: 0x160f27, emissive: 0x9f72e9,
      legacyPalette: { body: 0x1c080e, accent: 0xd90429, wood: 0x3b0a14, emissive: 0xff2a44 },
      swatch: 'linear-gradient(135deg, #160f27, #9f72e9 82%, #ff375c)',
      desc: '腐化深紫网孔机匣，仅故障瞬间闪现一线猩红。'
    },
    red_dragon: {
      id: 'red_dragon', tier: 'red', name: '赤焰神罚', diamondPrice: 2880, retired: true, replacedBy: 'red_skynet',
      body: 0x9e0b1c, accent: 0xffc83d, wood: 0x5c0712, emissive: 0xff4433,
      swatch: 'linear-gradient(135deg, #ff2a3c, #ffd038)',
      desc: '至臻红金典藏！绯红龙鳞机匣配鎏金能量纹路，全服焦点。'
    }
  },


  // ==================== 枪皮 → 特效 数据驱动映射（切换皮肤即切换，无需额外配置） ====================
  // tracer.shape: needle | vine | arc | pixel | shard | seal | net　|　音效层：['tone',f0,f1,dur,波形,音量,延迟] / ['noise',dur,频率,音量,滤波,延迟,Q] / ['punch',f0,f1,dur,音量,延迟]
  SKIN_EFFECTS: {
    default: {
      color: 0x6cdeca, secondary: 0x526c80, core: 0xc4f2ea,
      tracer: { shape: 'needle', radius: 1, life: 1 },
      muzzle: { color: 0x6cdeca, scale: 0.9, light: 2.0 },
      impact: { geo: 'octa', size: 0.08, count: 1, grow: 1.3, life: 0.14 },
      hit: { color: '#c4f2ea', head: '#6cdeca', sound: [['noise', 0.02, 2600, 0.07, 'bandpass', 0, 2.0]] },
      shotSound: [['noise', 0.018, 3000, 0.04, 'bandpass', 0.012, 2.2]],
      kill: { type: 'zero_bite', name: '归零咬合', life: 0.42, colors: [0x6cdeca, 0x526c80, 0x202e3d],
        sound: [['noise', 0.035, 2400, 0.14, 'bandpass', 0, 2.4], ['tone', 300, 290, 0.05, 'triangle', 0.12, 0.09]] }
    },
    green_jungle: {
      color: 0x65e6a1, secondary: 0x24654f, core: 0xc9f7da,
      tracer: { shape: 'vine', radius: 1.05, life: 1.1 },
      muzzle: { color: 0x65e6a1, scale: 1.0, light: 2.1 },
      impact: { geo: 'tetra', size: 0.075, count: 3, grow: 1.5, life: 0.2 },
      hit: { color: '#65e6a1', head: '#c9f7da', sound: [['tone', 420, 260, 0.05, 'triangle', 0.07, 0]] },
      shotSound: [['tone', 240, 130, 0.05, 'triangle', 0.05, 0.008]],
      kill: { type: 'vein_creep', name: '蚀脉蔓延', life: 0.96, colors: [0x65e6a1, 0x24654f, 0x102e29],
        sound: [['noise', 0.12, 420, 0.14, 'lowpass', 0, 0.8], ['tone', 520, 500, 0.06, 'triangle', 0.11, 0.14], ['tone', 440, 420, 0.06, 'triangle', 0.09, 0.3], ['tone', 370, 350, 0.08, 'triangle', 0.07, 0.48]] }
    },
    blue_arc: {
      color: 0x33deff, secondary: 0x14649d, core: 0xc8f5ff,
      tracer: { shape: 'arc', radius: 0.9, life: 0.95 },
      muzzle: { color: 0x33deff, scale: 1.1, light: 2.5 },
      impact: { geo: 'tetra', size: 0.07, count: 4, grow: 1.9, life: 0.12 },
      hit: { color: '#33deff', head: '#c8f5ff', sound: [['tone', 1900, 700, 0.04, 'sawtooth', 0.045, 0]] },
      shotSound: [['tone', 2100, 600, 0.045, 'sawtooth', 0.03, 0.006]],
      kill: { type: 'deep_breaker', name: '深压跳闸', life: 0.68, colors: [0x33deff, 0x14649d, 0x081d36],
        sound: [['punch', 120, 42, 0.12, 0.15, 0], ['noise', 0.03, 2800, 0.13, 'bandpass', 0.065, 3], ['noise', 0.03, 2300, 0.11, 'bandpass', 0.13, 3], ['noise', 0.04, 3200, 0.12, 'bandpass', 0.2, 3]] }
    },
    purple_neon: {
      color: 0xaf81ff, secondary: 0x5240c6, core: 0xe2d4ff,
      tracer: { shape: 'pixel', radius: 1.15, life: 1 },
      muzzle: { color: 0xaf81ff, scale: 1.05, light: 2.3 },
      impact: { geo: 'box', size: 0.055, count: 4, grow: 1.6, life: 0.16 },
      hit: { color: '#af81ff', head: '#e2d4ff', sound: [['tone', 880, 880, 0.022, 'square', 0.04, 0], ['tone', 1320, 1320, 0.022, 'square', 0.03, 0.025]] },
      shotSound: [['tone', 990, 660, 0.028, 'square', 0.022, 0.006]],
      kill: { type: 'phase_shear', name: '相位错行', life: 0.6, colors: [0xaf81ff, 0x5240c6, 0x201638],
        sound: [['noise', 0.09, 1800, 0.14, 'bandpass', 0, 1.6], ['tone', 700, 180, 0.1, 'square', 0.07, 0], ['tone', 740, 190, 0.1, 'square', 0.07, 0.035]] }
    },
    purple_amethyst: {
      color: 0xcf96ff, secondary: 0x6638a0, core: 0xf0ddff,
      tracer: { shape: 'shard', radius: 1.1, life: 1.15 },
      muzzle: { color: 0xcf96ff, scale: 1.15, light: 2.3 },
      impact: { geo: 'octa', size: 0.085, count: 3, grow: 1.6, life: 0.2 },
      hit: { color: '#cf96ff', head: '#f0ddff', sound: [['tone', 1560, 1540, 0.07, 'sine', 0.06, 0]] },
      shotSound: [['tone', 1760, 1700, 0.06, 'sine', 0.028, 0.01]],
      kill: { type: 'crystal_rise', name: '紫晶逆坠', life: 1.04, colors: [0x6638a0, 0xcf96ff, 0x180e2d],
        sound: [['tone', 660, 660, 0.1, 'sine', 0.09, 0], ['tone', 784, 784, 0.1, 'sine', 0.09, 0.07], ['tone', 932, 932, 0.1, 'sine', 0.09, 0.14], ['tone', 1108, 1108, 0.1, 'sine', 0.08, 0.21], ['tone', 1318, 1318, 0.1, 'sine', 0.08, 0.28], ['tone', 1568, 1568, 0.16, 'sine', 0.08, 0.35]] }
    },
    gold_protocol: {
      color: 0xe8f5ff, secondary: 0x6783b7, core: 0xe8f5ff,
      tracer: { shape: 'seal', radius: 0.75, life: 1.05 },
      muzzle: { color: 0xc4d8ff, scale: 0.95, light: 2.0 },
      impact: { geo: 'ring', size: 0.075, count: 1, grow: 1.4, life: 0.18 },
      hit: { color: '#e8f5ff', head: '#9bb8f0', sound: [['tone', 2100, 2080, 0.05, 'sine', 0.05, 0]] },
      shotSound: [['tone', 2300, 2260, 0.035, 'sine', 0.024, 0.012]],
      kill: { type: 'covenant_seal', name: '圣约封缄', life: 0.88, colors: [0x6783b7, 0xe8f5ff, 0x1b2940],
        sound: [['punch', 190, 90, 0.1, 0.14, 0], ['tone', 520, 500, 0.14, 'triangle', 0.09, 0.02], ['tone', 2200, 2180, 0.09, 'sine', 0.11, 0.48]] }
    },
    red_skynet: {
      color: 0x9f72e9, secondary: 0x523079, core: 0xd9c4ff, glitch: 0xff375c, glitchMinGapMs: 350,
      tracer: { shape: 'net', radius: 1.1, life: 1.15 },
      muzzle: { color: 0x9f72e9, scale: 1.2, light: 2.5 },
      impact: { geo: 'ring', size: 0.07, count: 2, grow: 1.9, life: 0.18 },
      hit: { color: '#9f72e9', head: '#ff375c', sound: [['tone', 150, 90, 0.07, 'sawtooth', 0.07, 0]] },
      shotSound: [['tone', 130, 70, 0.07, 'sawtooth', 0.045, 0.006]],
      kill: { type: 'net_unmoor', name: '渊网断锚', life: 1.12, colors: [0x523079, 0x9f72e9, 0x160f27], glitch: 0xff375c,
        sound: [['tone', 110, 82, 0.5, 'sawtooth', 0.1, 0], ['noise', 0.03, 900, 0.12, 'bandpass', 0.52, 4], ['noise', 0.03, 850, 0.11, 'bandpass', 0.57, 4], ['noise', 0.03, 800, 0.1, 'bandpass', 0.63, 4], ['noise', 0.03, 750, 0.09, 'bandpass', 0.72, 4], ['noise', 0.03, 700, 0.08, 'bandpass', 0.83, 4], ['noise', 0.04, 650, 0.07, 'bandpass', 0.96, 4]] }
    }
  },

  // 下架款一律沿用替代款；未知款回退原厂（若 SKINS 有配色则套用该色）。皮肤可自带 effect 字段覆盖。
  resolveSkinId(skinId) {
    const sk = skinId && Object.prototype.hasOwnProperty.call(this.SKINS, skinId) ? this.SKINS[skinId] : null;
    if (!sk) return 'default';
    return sk.retired && this.SKINS[sk.replacedBy] ? sk.replacedBy : skinId;
  },

  getSkinEffect(skinId) {
    const id = this.resolveSkinId(skinId);
    if (!this._skinFxCache) this._skinFxCache = {};
    if (this._skinFxCache[id]) return this._skinFxCache[id];
    const sk = this.SKINS[id] || {};
    let base = this.SKIN_EFFECTS[id];
    if (!base) {
      const d = this.SKIN_EFFECTS.default;
      const color = Number.isFinite(sk.emissive) ? sk.emissive : d.color;
      base = Object.assign({}, d, { color, muzzle: Object.assign({}, d.muzzle, { color }) });
    }
    const fx = Object.assign({ id }, base, sk.effect || {});
    this._skinFxCache[id] = fx;
    return fx;
  },

  // ==================== 枪皮下架 · 转换补偿 ====================
  // 时程：随 build 260 起生效，无领取期限；离线玩家在下次读档／云端同步时自动补发（直接入账 + 邮件通知）。
  SKIN_COMPENSATION: {
    id: 'skin_trim_b260',
    fromBuild: 260,
    goodwillRate: 0.1,          // 慰问蚀晶 = 原价 10%
    creditsPerDiamond: 10,      // 慰问断层币 = 原价 × 10
    maxDiamonds: 6000,          // 单账号终身上限
    maxCredits: 60000,
    maxBalance: 999999999,
    tutorialGifted: ['green_desert'] // 新手引导赠送款：完成过引导者不退原价，仅发慰问
  },

  // 纯函数（直接修改传入的存档对象）；可重复执行，同一下架款终身只结算一次。
  applySkinCompensation(save, now = Date.now()) {
    const result = { changed: false, settled: [], diamonds: 0, credits: 0 };
    if (!save || typeof save !== 'object') return result;
    const cfg = this.SKIN_COMPENSATION;
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const retiredTo = id => (typeof id === 'string' && has(this.SKINS, id) && this.SKINS[id].retired) ? this.SKINS[id].replacedBy : null;
    const nonNeg = v => (Number.isFinite(Number(v)) ? Math.max(0, Math.trunc(Number(v))) : 0);
    // 入账：非法余额视为 0；不超过上限；原余额已超限或为负时只增不减、不抹账
    const credit = (balance, grant) => {
      const base = Number.isFinite(Number(balance)) ? Math.trunc(Number(balance)) : 0;
      return Math.max(base, Math.min(cfg.maxBalance, base + grant));
    };

    const owned = Array.isArray(save.ownedSkins) ? save.ownedSkins.filter(x => typeof x === 'string') : ['default'];
    const retiredOwned = [...new Set(owned.filter(id => retiredTo(id)))];
    if (retiredOwned.length) {
      const prev = (save.skinCompensation && typeof save.skinCompensation === 'object') ? save.skinCompensation : {};
      const ledger = {
        campaign: cfg.id,
        settled: Object.assign({}, prev.settled),
        totalDiamonds: nonNeg(prev.totalDiamonds),
        totalCredits: nonNeg(prev.totalCredits)
      };
      const keep = new Set(owned.filter(id => !retiredTo(id)));
      keep.add('default');
      // 贵的先结算，使「已拥有替代款」判定与遍历顺序无关
      retiredOwned.sort((x, y) => nonNeg(this.SKINS[y].diamondPrice) - nonNeg(this.SKINS[x].diamondPrice) || (x < y ? -1 : 1));
      for (const id of retiredOwned) {
        const to = retiredTo(id);
        const hadReplacement = keep.has(to);
        keep.add(to);
        if (has(ledger.settled, id)) continue; // 已结算：只清除，不再发放
        const price = nonNeg(this.SKINS[id].diamondPrice);
        const gifted = !!save.tutorialDone && cfg.tutorialGifted.includes(id);
        const refund = gifted ? 0 : (hadReplacement ? price : Math.max(0, price - nonNeg(this.SKINS[to].diamondPrice)));
        const diamonds = Math.min(refund + Math.ceil(price * cfg.goodwillRate), Math.max(0, cfg.maxDiamonds - ledger.totalDiamonds));
        const credits = Math.min(price * cfg.creditsPerDiamond, Math.max(0, cfg.maxCredits - ledger.totalCredits));
        ledger.settled[id] = { at: now, replacedBy: to, diamonds, credits, hadReplacement };
        ledger.totalDiamonds += diamonds;
        ledger.totalCredits += credits;
        result.settled.push({ id, replacedBy: to, diamonds, credits });
        result.diamonds += diamonds;
        result.credits += credits;
      }
      save.skinCompensation = ledger;
      save.ownedSkins = [...keep];
      if (result.diamonds) save.diamonds = credit(save.diamonds, result.diamonds);
      if (result.credits) save.credits = credit(save.credits, result.credits);
      result.changed = true;
    }

    // 装备中与仓库／背包／邮件附件里的旧皮肤引用 → 替代款
    const swap = (obj, key) => {
      const to = obj && retiredTo(obj[key]);
      if (to) { obj[key] = to; result.changed = true; }
    };
    for (const map of [save.weaponSkins, save.equippedSkins]) {
      if (map && typeof map === 'object') Object.keys(map).forEach(k => swap(map, k));
    }
    for (const list of [save.stash, save.soloStash, save.backpackItems, save.rigItems, save.safeBoxItems]) {
      if (Array.isArray(list)) list.forEach(it => swap(it, 'skinId'));
    }
    if (Array.isArray(save.mailbox)) save.mailbox.forEach(m => m && swap(m.item, 'skinId'));

    if (result.settled.length) this._pushSkinCompMail(save, result, now);
    return result;
  },

  _pushSkinCompMail(save, result, now) {
    if (!Array.isArray(save.mailbox)) save.mailbox = [];
    const id = 'mail_' + this.SKIN_COMPENSATION.id + '_' + result.settled.map(x => x.id).sort().join('-');
    if (save.mailbox.some(m => m && m.id === id)) return;
    if (save.mailbox.length >= 60) { // 只淘汰已领取邮件，绝不挤掉未领附件
      let i = save.mailbox.length - 1;
      while (i >= 0 && !(save.mailbox[i] && save.mailbox[i].claimed)) i--;
      if (i < 0) return;
      save.mailbox.splice(i, 1);
    }
    const lines = result.settled.map(x => '· ' + this.SKINS[x.id].name + ' → ' + this.SKINS[x.replacedBy].name + '（💎' + x.diamonds + '／✦' + x.credits + '）');
    save.mailbox.unshift({
      id, title: '枪皮图鉴精简 · 转换补偿已到账', from: '星蚀观测局', createdAt: now,
      body: '以下枪皮已下架并自动转换，补偿已直接入账（本邮件无需领取附件）：\n' + lines.join('\n') + '\n合计：💎' + result.diamonds + '　✦' + result.credits,
      credits: 0, diamonds: 0, item: null, claimed: false
    });
  },

  HELMETS: {
    helmet_lv1: { id: 'helmet_lv1', lv: 1, name: 'Lv1 轻型星钢盔', shield: 25, headDr: 0.20, price: 2500, color: 0x38d986, desc: '头部减伤 20%，额外提供 +25 护盾。' },
    helmet_lv2: { id: 'helmet_lv2', lv: 2, name: 'Lv2 折光战术盔', shield: 45, headDr: 0.34, price: 7500, color: 0x38a8ff, desc: '头部减伤 34%，额外提供 +45 护盾。' },
    helmet_lv3: { id: 'helmet_lv3', lv: 3, name: 'Lv3 穹幕面罩盔', shield: 70, headDr: 0.48, price: 16500, color: 0xb86bff, desc: '头部减伤 48%，额外提供 +70 护盾。' },
    helmet_lv4: { id: 'helmet_lv4', lv: 4, name: 'Lv4 玄武重装盔', shield: 100, headDr: 0.62, price: 34000, color: 0xffd038, desc: '头部减伤 62%，额外提供 +100 护盾，有效抵御爆头。' },
    helmet_lv5: { id: 'helmet_lv5', lv: 5, name: 'Lv5 蚀冕神谕盔', shield: 140, headDr: 0.74, price: 62000, color: 0xff3b4e, desc: '顶级 5 级防爆头神盔！头部减伤 74% + 140 护盾。' }
  },

  ARMORS: {
    armor_lv1: { id: 'armor_lv1', lv: 1, name: 'Lv1 织维轻甲', shield: 50, dr: 0.15, price: 3500, color: 0x38d986, desc: '提供 50 点护盾与 15% 躯干减伤。' },
    armor_lv2: { id: 'armor_lv2', lv: 2, name: 'Lv2 磁偏防弹甲', shield: 95, dr: 0.25, price: 11000, color: 0x38a8ff, desc: '提供 95 点护盾与 25% 躯干减伤。' },
    armor_lv3: { id: 'armor_lv3', lv: 3, name: 'Lv3 断层重甲', shield: 145, dr: 0.35, price: 26000, color: 0xb86bff, desc: '提供 145 点护盾与 35% 躯干减伤。' },
    armor_lv4: { id: 'armor_lv4', lv: 4, name: 'Lv4 磐岳动力甲', shield: 210, dr: 0.45, price: 54000, color: 0xffd038, desc: '提供 210 点护盾与 45% 躯干减伤，中深层断层主力护甲。' },
    armor_lv5: { id: 'armor_lv5', lv: 5, name: 'Lv5 蚀日圣甲', shield: 290, dr: 0.55, price: 98000, color: 0xff3b4e, desc: '最高级 5 级圣甲！提供 290 点护盾与 55% 躯干减伤，亦可击败观测塔首领摸取！' }
  },

  TACTICAL_RIGS: {
    rig_lv1: {
      id: 'rig_lv1', lv: 1, rarity: 'uncommon', color: 0x38d986, w: 2, h: 2,
      name: 'Lv1 轻型侦察胸挂 (4×2)', shortName: '轻型侦察胸挂', cols: 4, rows: 2, price: 4200,
      layoutLabel: '2×双格匣仓 + 4×杂物袋',
      pockets: [{ label: '快拔匣仓', cols: 2, rows: 2 }, { label: '战术副袋', cols: 2, rows: 2 }],
      desc: '8 格轻量化交叉肩带侦察胸挂（4×2），可收纳标准步枪弹匣、备弹与基础医疗补给。'
    },
    rig_lv2: {
      id: 'rig_lv2', lv: 2, rarity: 'rare', color: 0x38a8ff, w: 3, h: 2,
      name: 'Lv2 标准突击胸挂 (6×2)', shortName: '标准突击胸挂', cols: 6, rows: 2, price: 11500,
      layoutLabel: '4×快拔匣仓 + 4×投掷医疗袋',
      pockets: [{ label: '四联主匣阵列', cols: 4, rows: 2 }, { label: '侧翼快取袋', cols: 2, rows: 2 }],
      desc: '12 格 H 型战术快拔胸挂（6×2），配备四联装步枪快拔仓与侧翼投掷物挂点。'
    },
    rig_lv3: {
      id: 'rig_lv3', lv: 3, rarity: 'epic', color: 0xc070ff, w: 3, h: 3,
      name: 'Lv3 重型多联装弹挂 (6×3)', shortName: '重型多联装弹挂', cols: 6, rows: 3, price: 26500,
      layoutLabel: '2×2双鼓主仓 + 多联装副仓',
      pockets: [{ label: '左翼弹匣仓', cols: 2, rows: 3 }, { label: '重型双鼓主仓', cols: 2, rows: 3 }, { label: '右翼补给仓', cols: 2, rows: 3 }],
      desc: '18 格重装护胸多联装弹挂（6×3），中央加宽主仓可收纳 2×2 重型双鼓弹鼓与多组高阶备弹。'
    },
    rig_lv4: {
      id: 'rig_lv4', lv: 4, rarity: 'gold', color: 0xffd038, w: 4, h: 3,
      name: 'Lv4 高阶战术模组胸挂 (8×3)', shortName: '高阶战术模组胸挂', cols: 8, rows: 3, price: 54000,
      layoutLabel: '星蚀磁轨全通矩阵 · 24格满编',
      pockets: [{ label: '左翼快拔矩阵', cols: 3, rows: 3 }, { label: '磁轨核心主仓', cols: 2, rows: 3 }, { label: '右翼战术矩阵', cols: 3, rows: 3 }],
      desc: '24 格星蚀磁轨模组化顶配胸挂（8×3），超大容量支持多组双鼓弹鼓、五阶穿甲弹与全套医疗投掷物！'
    }
  },

  BACKPACKS: {
    bag_scout:    { id: 'bag_scout',    lv: 1, rarity: 'common',   color: 0xcbd5e1, w: 2, h: 2, name: '掠影斜挎战术包 (4×3)', cols: 4, rows: 3, price: 1200,  desc: '12 格紧凑斜挎战术腰包，快进快出机动搜刮首选。' },
    bag_lv1:      { id: 'bag_lv1',      lv: 1, rarity: 'uncommon', color: 0x38d986, w: 2, h: 3, name: '星旅轻囊 (4×4)',       cols: 4, rows: 4, price: 2000,  desc: '16 格基础战术双肩包，均衡轻便。' },
    bag_patrol:   { id: 'bag_patrol',   lv: 2, rarity: 'uncommon', color: 0x2ee6b8, w: 2, h: 3, name: '巡界折叠背包 (6×3)',   cols: 6, rows: 3, price: 5800,  desc: '18 格窄型卷口折叠包，适合收纳长条武器与战术配件。' },
    bag_lv2:      { id: 'bag_lv2',      lv: 2, rarity: 'rare',     color: 0x38a8ff, w: 3, h: 3, name: '折跃扩容舱 (5×4)',     cols: 5, rows: 4, price: 9500,  desc: '20 格硬壳棱面扩容背包，能装下更多星核遗物。' },
    bag_tactical: { id: 'bag_tactical', lv: 3, rarity: 'epic',     color: 0x00f0ff, w: 3, h: 3, name: '裂隙远征行军包 (5×5)', cols: 5, rows: 5, price: 16800, desc: '25 格多层织物外挂远征包，适合一次搜刮多个物资点。' },
    bag_lv3:      { id: 'bag_lv3',      lv: 4, rarity: 'epic',     color: 0xc070ff, w: 3, h: 4, name: '虚空重型背匣 (6×5)',   cols: 6, rows: 5, price: 24000, desc: '30 格重装装甲货柜背匣，满载星核归航！' },
    bag_lv4:      { id: 'bag_lv4',      lv: 5, rarity: 'gold',     color: 0xffd038, w: 4, h: 4, name: '深域货运远征箱 (6×6)', cols: 6, rows: 6, price: 46000, desc: '36 格石墨硬壳外骨骼货运母箱，高价值遗物一网打尽！' },
    bag_lv5:      { id: 'bag_lv5',      lv: 5, rarity: 'red',      color: 0xff3b4e, w: 4, h: 4, name: '零号奇点空间舱 (7×6)', cols: 7, rows: 6, price: 78000, desc: '42 格顶配相位折叠大红级空间背舱，全服最高随身容量！' }
  },

  SUPPLIES: {
    medkit: { id: 'medkit', name: '星能愈合剂', price: 1800, desc: '战局中按 4 立即恢复 65 点生命值。' },
    shield_cell: { id: 'shield_cell', name: '力场充能芯', price: 1600, desc: '战局中按 5 立即恢复 65 点护盾值。' },
    frag: { id: 'frag', name: '💣 高爆脉冲手雷', price: 2200, desc: '按 6 投掷，1.6 秒引爆，11米范围最高 135 爆炸伤害！' },
    flash: { id: 'flash', name: '⚡ 致盲闪光弹', price: 1500, desc: '按 7 投掷，1.1 秒爆闪，使附近敌军致盲停火 4 秒！' },
    smoke: { id: 'smoke', name: '☁️ 战术烟雾弹', price: 1400, desc: '按 8 投掷，释放 10 秒浓密烟雾阻断敌方视线，掩护撤离！' }
  },

  RARITIES: {
    common: { name: '普通', color: '#9aa7b8', searchTime: 0.25 },
    uncommon: { name: '精良', color: '#38d986', searchTime: 0.35 },
    rare: { name: '稀有', color: '#38a8ff', searchTime: 0.5 },
    epic: { name: '史诗', color: '#b86bff', searchTime: 0.65 },
    gold: { name: '大金', color: '#ffd038', searchTime: 0.85 },
    red: { name: '大红', color: '#ff3b4e', searchTime: 1.15 }
  },

  LOOT_ITEMS: [
    { id: 'pcb', name: '废旧电路板', icon: '🟩', w: 1, h: 1, value: 950, rarity: 'common', weight: 28 },
    { id: 'wire', name: '铜芯线束', icon: '🔌', w: 1, h: 1, value: 1100, rarity: 'common', weight: 26 },
    { id: 'battery', name: '旧锂电池', icon: '🔋', w: 1, h: 1, value: 1350, rarity: 'common', weight: 24 },
    { id: 'ration', name: '战术压缩粮', icon: '🥫', w: 1, h: 1, value: 1500, rarity: 'common', weight: 22 },
    { id: 'lens', name: '光学瞄具镜片', icon: '🔍', w: 1, h: 1, value: 2600, rarity: 'uncommon', weight: 20 },
    { id: 'capacitor', name: '高能电容组', icon: '⚡', w: 1, h: 2, value: 3800, rarity: 'uncommon', weight: 18 },
    { id: 'med_gel', name: '医用纳米凝胶', icon: '🧪', w: 1, h: 1, value: 3200, rarity: 'uncommon', weight: 18, usable: 'heal' },
    { id: 'shield_mod', name: '备用护盾芯', icon: '💠', w: 1, h: 1, value: 3000, rarity: 'uncommon', weight: 16, usable: 'shield' },
    { id: 'usb', name: '加密数据U盘', icon: '💾', w: 1, h: 1, value: 6400, rarity: 'rare', weight: 14 },
    { id: 'neural', name: '神经接口模块', icon: '🧠', w: 1, h: 1, value: 7800, rarity: 'rare', weight: 12 },
    { id: 'scope_dev', name: '便携示波器', icon: '📟', w: 2, h: 1, value: 9600, rarity: 'rare', weight: 11 },
    { id: 'radar', name: '微型雷达阵列', icon: '📡', w: 2, h: 2, value: 13500, rarity: 'rare', weight: 9 },
    { id: 'hdd', name: '军用加密硬盘', icon: '💽', w: 1, h: 2, value: 16800, rarity: 'epic', weight: 8 },
    { id: 'cyber_eye', name: '赛博义眼原型', icon: '👁️', w: 1, h: 1, value: 19500, rarity: 'epic', weight: 7 },
    { id: 'gpu', name: '算力显卡阵列', icon: '🖥️', w: 2, h: 1, value: 24000, rarity: 'epic', weight: 6 },
    { id: 'gyro', name: '量子陀螺仪', icon: '🧭', w: 2, h: 2, value: 28500, rarity: 'epic', weight: 5 },
    { id: 'gold_chip', name: '金辉密钥芯片', icon: '🪙', w: 1, h: 1, value: 36000, rarity: 'gold', weight: 3.5 },
    { id: 'blueprint', name: '断层绝密蓝图', icon: '📜', w: 2, h: 1, value: 48000, rarity: 'gold', weight: 2.8 },
    { id: 'fusion_core', name: '聚变微型反应核', icon: '☢️', w: 2, h: 2, value: 65000, rarity: 'gold', weight: 2.2 },
    { id: 'skynet_matrix', name: '渊网中枢矩阵', icon: '🟥', w: 2, h: 2, value: 118000, rarity: 'red', weight: 1.0, desc: '一座自星蚀断层深处浮出的黑色正十二面体，内部封装着旧文明 AI 的残响。每一面都在以不同频率低语，像是在同时演算过去、现在与所有未发生的撤离路径。' },
    { id: 'star_heart', name: '源初协议·星核', icon: '💎', w: 2, h: 2, value: 168000, rarity: 'red', weight: 0.6, desc: '被封存在零重力水晶中的第一颗星核样本。它并非天然矿物，而是某次失败的跃迁实验将恒星内核压缩成的固态火种，至今仍以肉眼不可见的节律脉动。' },
    // 18 Brand-New Extraction Loot Items (Common -> Red Jackpots, each with bespoke 3D model!)
    { id: 'bolts',          name: '高强钛螺栓盒',   icon: '🔩', w: 1, h: 1, value: 1250,   rarity: 'common',   weight: 24 },
    { id: 'tape',           name: '军规绝缘胶卷',   icon: '🎞️', w: 1, h: 1, value: 1600,   rarity: 'common',   weight: 22 },
    { id: 'radio',          name: '加密对讲机',     icon: '📻', w: 1, h: 2, value: 3400,   rarity: 'uncommon', weight: 18 },
    { id: 'powerbank',      name: '核能充电宝',     icon: '🔋', w: 1, h: 1, value: 4200,   rarity: 'uncommon', weight: 17 },
    { id: 'fuel_cell',      name: '高能氢燃料罐',   icon: '⛽', w: 1, h: 2, value: 4900,   rarity: 'uncommon', weight: 16 },
    { id: 'drone_core',     name: '侦察机飞控芯',   icon: '🛸', w: 1, h: 1, value: 8200,   rarity: 'rare',     weight: 12 },
    { id: 'thermo_cam',     name: '微型热成像仪',   icon: '📷', w: 2, h: 1, value: 11200,  rarity: 'rare',     weight: 10 },
    { id: 'gold_watch',     name: '寰宇陀飞轮腕表',   icon: '⌚', w: 1, h: 1, value: 14500,  rarity: 'rare',     weight: 9 },
    { id: 'plasma_coil',    name: '磁轨加速线圈',   icon: '🌀', w: 2, h: 1, value: 15800,  rarity: 'rare',     weight: 8.5 },
    { id: 'laptop',         name: '军用战术笔记本', icon: '💻', w: 2, h: 2, value: 22500,  rarity: 'epic',     weight: 6.5 },
    { id: 'gold_bar',       name: '高纯度星金锭',   icon: '🧱', w: 2, h: 1, value: 27000,  rarity: 'epic',     weight: 5.5 },
    { id: 'cryo_flask',     name: '液氮星尘提纯瓶', icon: '🧪', w: 1, h: 2, value: 31500,  rarity: 'epic',     weight: 4.8 },
    { id: 'server_blade',   name: '量子刀片服务器', icon: '🗄️', w: 3, h: 1, value: 34000,  rarity: 'epic',     weight: 4.2 },
    { id: 'wine_bottle',    name: '星际典藏陈酿',   icon: '🍾', w: 1, h: 2, value: 46000,  rarity: 'gold',     weight: 2.8 },
    { id: 'gold_lion',      name: '鎏金星狮雕像',   icon: '🦁', w: 2, h: 2, value: 58000,  rarity: 'gold',     weight: 2.2 },
    { id: 'quantum_cpu',    name: '源初量子处理器', icon: '💠', w: 2, h: 2, value: 74000,  rarity: 'gold',     weight: 1.8 },
    { id: 'eclipse_crown',  name: '星蚀皇冠遗物',   icon: '👑', w: 2, h: 2, value: 148000, rarity: 'red',      weight: 0.75, desc: '一顶悬浮在真空中的暗金冠冕，由断层潮汐反复冲刷而成。它不归属于任何已知的王，却被无数行者奉为“出金之王”的图腾，据说靠近它时保险匣的锁会微微发烫。' },
    { id: 'antimatter_orb', name: '反物质奇点容器', icon: '⚛️', w: 2, h: 3, value: 228000, rarity: 'red',      weight: 0.45, desc: '一只以强磁场囚禁反物质微粒的球形容器，外壳蚀刻着警告铭文。它在灯光下会折射出不属于这个光谱的幽紫反光，是大红收藏者证明胆识与实力的终极展品。' },
    // 21 Brand-New Sci-Fi Extraction Loot Items (Total 60 Items, Common -> Red!)
    { id: 'nano_alloy',     name: '纳米钛合金片',   icon: '🔩', w: 1, h: 1, value: 1150,   rarity: 'common',   weight: 25 },
    { id: 'fiber_spool',    name: '超导光纤卷轴',   icon: '🧵', w: 1, h: 1, value: 1400,   rarity: 'common',   weight: 23 },
    { id: 'coolant_tube',   name: '低温液冷导管',   icon: '🧪', w: 1, h: 2, value: 1750,   rarity: 'common',   weight: 20 },
    { id: 'holo_badge',     name: '断层通行全息卡', icon: '🪪', w: 1, h: 1, value: 2900,   rarity: 'uncommon', weight: 19 },
    { id: 'nano_injector',  name: '纳米修复针剂',   icon: '💉', w: 1, h: 1, value: 3600,   rarity: 'uncommon', weight: 17, usable: 'heal' },
    { id: 'phase_cell',     name: '相位护盾电池',   icon: '🔋', w: 1, h: 1, value: 3500,   rarity: 'uncommon', weight: 16, usable: 'shield' },
    { id: 'servo_arm',      name: '仿生精密伺服臂', icon: '🦾', w: 1, h: 2, value: 4600,   rarity: 'uncommon', weight: 15 },
    { id: 'cyber_visor',    name: '全息战术目镜',   icon: '🥽', w: 2, h: 1, value: 8900,   rarity: 'rare',     weight: 12 },
    { id: 'ion_thruster',   name: '微型离子推进芯', icon: '🚀', w: 1, h: 2, value: 10800,  rarity: 'rare',     weight: 10.5 },
    { id: 'data_cube',      name: '量子加密魔方',   icon: '🧊', w: 1, h: 1, value: 12400,  rarity: 'rare',     weight: 9.5 },
    { id: 'emp_capacitor',  name: '脉冲电磁核心',   icon: '⚡', w: 2, h: 1, value: 14900,  rarity: 'rare',     weight: 8.5 },
    { id: 'grav_module',    name: '反重力悬浮模组', icon: '🛸', w: 2, h: 2, value: 21500,  rarity: 'epic',     weight: 6.8 },
    { id: 'bio_capsule',    name: '星穹基因样本舱', icon: '🧬', w: 1, h: 2, value: 25800,  rarity: 'epic',     weight: 5.8 },
    { id: 'chrono_core',    name: '时空校准谐振器', icon: '⏱️', w: 2, h: 1, value: 29500,  rarity: 'epic',     weight: 5.0 },
    { id: 'mech_heart',     name: '机甲钛能动力炉', icon: '⚙️', w: 2, h: 2, value: 33500,  rarity: 'epic',     weight: 4.3 },
    { id: 'solar_prism',    name: '恒星折射棱镜',   icon: '🔶', w: 2, h: 2, value: 52000,  rarity: 'gold',     weight: 2.6 },
    { id: 'aegis_relic',    name: '圣御全息玉玺', icon: '🛡️', w: 2, h: 2, value: 64000,  rarity: 'gold',     weight: 2.1 },
    { id: 'star_astrolabe', name: '天枢鎏金浑天仪', icon: '🌐', w: 2, h: 2, value: 79000,  rarity: 'gold',     weight: 1.7 },
    { id: 'void_scepter',   name: '虚空断层权杖',   icon: '🔱', w: 1, h: 3, value: 138000, rarity: 'red',      weight: 0.85, desc: '一柄由凝固的断层能量浇筑而成的长杖，杖尖永远指向最近一处未探明的撤离点。握着它的人常会在梦中听见无数个自己在不同时间线里同时呼吸。' },
    { id: 'nebula_chalice', name: '星云圣杯奇物',   icon: '🏆', w: 2, h: 2, value: 186000, rarity: 'red',      weight: 0.60, desc: '杯壁由星云尘埃烧结而成，倒入任何液体都会映射出一片微缩银河。在收藏大厅的聚光灯下，杯中星云会缓慢旋转，仿佛整座宇宙都在等待被饮尽。' },
    { id: 'rift_tesseract', name: '断层四维超立方', icon: '💠', w: 2, h: 2, value: 268000, rarity: 'red',      weight: 0.40, desc: '一枚在三维空间不断自我翻转的四维超立方投影。它的每一面都同时存在又不存在，直视过久的人会短暂窥见断层另一端的城市残骸与永恒黄昏。' },
    // 5 件全新红色传说典藏（大红图鉴扩编至 12 件）
    { id: 'solaris_crown',   name: '日冕永燃王冠',   icon: '🔥', w: 2, h: 2, value: 158000, rarity: 'red',      weight: 0.68, desc: '以捕获的日冕物质浇铸的炽烈冠冕，悬空自转时会在空气中留下细小的等离子残影。它不需要燃料，却能让整个展台始终保持恒星表面般的灼热光辉。' },
    { id: 'entropy_engine',  name: '熵增永动引擎',   icon: '⚙️', w: 2, h: 3, value: 198000, rarity: 'red',      weight: 0.52, desc: '一台违反热力学第二定律的古老引擎，外壳布满被时间啃噬的齿痕。它持续不断地输出着微弱却永恒的功率，仿佛宇宙熵增在它面前也需要绕道而行。' },
    { id: 'chronos_locket',  name: '时渊封缄锁钥',   icon: '🗝️', w: 1, h: 2, value: 178000, rarity: 'red',      weight: 0.58, desc: '一把没有钥匙孔的青铜锁钥，表面流淌着液态的时间铭文。据传它能锁住某一秒钟的战利品价值，让收藏者在市场崩盘时依然保有此刻的辉煌。' },
    { id: 'aether_prism',    name: '以太虹光棱镜',   icon: '🔷', w: 1, h: 2, value: 128000, rarity: 'red',      weight: 0.78, desc: '一块从断层边缘采集的以太结晶，能将任何光源拆分成超越可见光谱的彩虹洪流。它在展台中缓慢漂浮，像一颗被捕获的微型极光心脏。' },
    { id: 'singularity_seed',name: '奇点萌芽之种',   icon: '🌑', w: 2, h: 2, value: 248000, rarity: 'red',      weight: 0.42, desc: '一枚被封印在透明磁场中的黑洞种子，质量却轻如羽毛。它吞噬着周围微弱的光线，偶尔吐出几缕被压缩成可见形态的引力波涟漪。' }
  ],

  pickRandomLoot(tierBoost = 0, mapTier = 0) {
    // Worse map (mapTier 0) -> strictly worse loot (common/uncommon/rare only, lower value)
    // Better map (mapTier 2) -> much richer loot (rare/epic/gold/red, higher value)
    const effTier = Math.max(0, Math.min(3, tierBoost + (mapTier - 1)));
    let pool = this.LOOT_ITEMS.filter(item => {
      if (mapTier <= 0) {
        // Low-tier map: mostly common/uncommon, small chance of rare in safes, NO gold/red!
        return tierBoost >= 2 ? ['common', 'uncommon', 'rare'].includes(item.rarity) : ['common', 'uncommon'].includes(item.rarity);
      }
      if (effTier >= 3) return ['epic', 'gold', 'red'].includes(item.rarity);
      if (effTier === 2) return ['rare', 'epic', 'gold', 'red'].includes(item.rarity);
      if (effTier === 1) return ['uncommon', 'rare', 'epic', 'gold'].includes(item.rarity);
      return ['common', 'uncommon', 'rare'].includes(item.rarity);
    });
    if (!pool.length) pool = this.LOOT_ITEMS;
    const rMult = item => {
      // 减少普通杂物爆量，提升中高价值物品集中度，保留开箱爽感
      if (item.rarity === 'red') return 0.55;
      if (item.rarity === 'gold') return 0.82;
      if (item.rarity === 'epic') return 1.05;
      if (item.rarity === 'rare') return 1.15;
      if (item.rarity === 'uncommon') return 1.08;
      return 0.72;
    };
    const totalW = pool.reduce((s, i) => s + i.weight * rMult(i), 0);
    let r = Math.random() * totalW;
    const valMult = mapTier <= 0 ? 0.75 : (mapTier >= 2 ? 1.25 : 1.0);
    for (const item of pool) {
      r -= item.weight * rMult(item);
      if (r <= 0) return { ...item, value: Math.round(item.value * valMult), uid: 'it_' + Math.random().toString(36).slice(2, 9) };
    }
    const last = pool[pool.length - 1];
    return { ...last, value: Math.round(last.value * valMult), uid: 'it_' + Math.random().toString(36).slice(2, 9) };
  },

  // Dedicated 3D Skins for EACH Throwable (Frag / Flash / Smoke — 12 Distinct Skins!)
  THROWABLE_SKINS: {
    // 💣 高爆手雷 (frag)
    throw_default: {
      id: 'throw_default', gadgetType: 'frag', name: '断层破片手雷', tier: 'green', diamondPrice: 0,
      body: 0x263448, accent: 0x627a96, emissive: 0xff6a1a, fxColor: 0xff6a1a, shape: 'canister',
      swatch: 'linear-gradient(135deg,#263448,#ff6a1a)',
      desc: '标准暗钛破片手雷，引爆展开炽橙冲击环。'
    },
    throw_plasma: {
      id: 'throw_plasma', gadgetType: 'frag', name: '🤖 星蚀蜘蛛爆破机器人', tier: 'purple', diamondPrice: 120,
      body: 0x1d1438, accent: 0x7b3fe4, emissive: 0xc070ff, fxColor: 0xc070ff, shape: 'orb', behavior: 'spider',
      swatch: 'linear-gradient(135deg,#1d1438,#c070ff)',
      desc: '落地后四足高速奔向附近敌人自爆！展开全息等离子光环。'
    },
    throw_gold: {
      id: 'throw_gold', gadgetType: 'frag', name: '耀金星穹破片', tier: 'gold', diamondPrice: 280,
      body: 0x3b2c0c, accent: 0xd4a428, emissive: 0xffd038, fxColor: 0xffd038, shape: 'hex', behavior: 'standard',
      swatch: 'linear-gradient(135deg,#5a4010,#ffd038)',
      desc: '精工八棱鎏金手雷，落地展开黄金几何力场穹顶。'
    },
    throw_crimson: {
      id: 'throw_crimson', gadgetType: 'frag', name: '🤖 赤红蜘蛛爆破机器人', tier: 'red', diamondPrice: 520,
      body: 0x2a0912, accent: 0xb81d38, emissive: 0xff2a44, fxColor: 0xff2a44, shape: 'cube', behavior: 'spider',
      swatch: 'linear-gradient(135deg,#3d0c18,#ff2a44,#ffd038)',
      desc: '神话级迷你四足爆破蜘蛛机器人，落地自动追踪冲向敌人引爆！'
    },
    frag_duck: {
      id: 'frag_duck', gadgetType: 'frag', name: '🐤 战术赛博爆破鸭', tier: 'gold', diamondPrice: 320,
      body: 0xffcf24, accent: 0x243447, emissive: 0xff8800, fxColor: 0xffd038, shape: 'duck', behavior: 'duck',
      swatch: 'linear-gradient(135deg,#ffcf24,#ff8800,#243447)',
      desc: '高弹性机械小黄鸭，落地一路活蹦乱跳弹射进掩体引爆！'
    },
    frag_shuriken: {
      id: 'frag_shuriken', gadgetType: 'frag', name: '🌀 量子手里剑雷', tier: 'purple', diamondPrice: 180,
      body: 0x1b2638, accent: 0x627a96, emissive: 0x2cf4ff, fxColor: 0x2cf4ff, shape: 'shuriken', behavior: 'shuriken',
      swatch: 'linear-gradient(135deg,#1b2638,#2cf4ff)',
      desc: '超高速直线平飞手里剑！极速旋转切入目标、撞敌瞬爆！'
    },
    // ⚡ 致盲闪光弹 (flash)
    flash_default: {
      id: 'flash_default', gadgetType: 'flash', name: '制式强光闪光弹', tier: 'green', diamondPrice: 0,
      body: 0x2b3c4e, accent: 0x8ea8c3, emissive: 0x66e8ff, fxColor: 0xe0faff, shape: 'canister', behavior: 'standard',
      swatch: 'linear-gradient(135deg,#2b3c4e,#66e8ff)',
      desc: '军规银灰闪光柱，引爆释放冰蓝强光脉冲。'
    },
    flash_prism: {
      id: 'flash_prism', gadgetType: 'flash', name: '晶虹霓光闪光弹', tier: 'blue', diamondPrice: 100,
      body: 0x162b44, accent: 0x2cf4ff, emissive: 0x18ffa8, fxColor: 0x2cf4ff, shape: 'hex', behavior: 'standard',
      swatch: 'linear-gradient(135deg,#162b44,#2cf4ff,#18ffa8)',
      desc: '六棱光学晶体柱，展开青碧折射星环致盲强光。'
    },
    flash_solar: {
      id: 'flash_solar', gadgetType: 'flash', name: '🛸 炽阳闪光无人机', tier: 'gold', diamondPrice: 260,
      body: 0x452d0a, accent: 0xffb800, emissive: 0xfff0a0, fxColor: 0xffdf6b, shape: 'orb', behavior: 'drone',
      swatch: 'linear-gradient(135deg,#523108,#ffd038,#fff6c2)',
      desc: '零重力高速直线巡航飞向目标！贴近敌人自动引爆超新星闪光！'
    },
    flash_void: {
      id: 'flash_void', gadgetType: 'flash', name: '🛸 虚空侦察闪光机', tier: 'red', diamondPrice: 460,
      body: 0x1e0a2e, accent: 0x9b2cff, emissive: 0xff429e, fxColor: 0xff5ca8, shape: 'cube', behavior: 'drone',
      swatch: 'linear-gradient(135deg,#1e0a2e,#9b2cff,#ff429e)',
      desc: '高速自主巡航闪光无人机！直线突进敌阵绽放双层虚空光棱！'
    },
    flash_cat: {
      id: 'flash_cat', gadgetType: 'flash', name: '🐱 霓虹机械猫头闪弹', tier: 'gold', diamondPrice: 300,
      body: 0x1e293b, accent: 0xff7eb6, emissive: 0x2cf4ff, fxColor: 0xffa6d0, shape: 'cat', behavior: 'hover_flash',
      swatch: 'linear-gradient(135deg,#1e293b,#ff7eb6,#2cf4ff)',
      desc: '抛至半空短暂悬停转头放电眼，瞬间闪瞎全场！'
    },
    flash_crystal: {
      id: 'flash_crystal', gadgetType: 'flash', name: '💎 星穹悬浮水晶簇', tier: 'purple', diamondPrice: 180,
      body: 0x1a3554, accent: 0x7dd3fc, emissive: 0x38bdf8, fxColor: 0x7dd3fc, shape: 'crystal', behavior: 'hover_flash',
      swatch: 'linear-gradient(135deg,#1a3554,#38bdf8,#e0f2fe)',
      desc: '半空自旋悬浮星穹水晶簇，绽放冰晶星环致盲！'
    },
    // ☁️ 战术烟雾弹 (smoke)
    smoke_default: {
      id: 'smoke_default', gadgetType: 'smoke', name: '制式战术烟雾罐', tier: 'green', diamondPrice: 0,
      body: 0x2a3542, accent: 0x6f859c, emissive: 0x9ec5e6, smokeColor: 0xbfd8ea, shape: 'canister', behavior: 'standard',
      swatch: 'linear-gradient(135deg,#2a3542,#9ec5e6)',
      desc: '标准军灰烟罐，释放经典冰蓝浓厚掩护烟幕。'
    },
    smoke_cyber: {
      id: 'smoke_cyber', gadgetType: 'smoke', name: '霓虹赛博双联烟罐', tier: 'purple', diamondPrice: 140,
      body: 0x102838, accent: 0x00f0ff, emissive: 0x18ffa8, smokeColor: 0x63f5d8, shape: 'hex', behavior: 'standard',
      swatch: 'linear-gradient(135deg,#102838,#00f0ff,#18ffa8)',
      desc: '双阀赛博霓虹罐，落地释放高辨识度青绿赛博烟幕！'
    },
    smoke_sakura: {
      id: 'smoke_sakura', gadgetType: 'smoke', name: '🤖 绯樱喷烟助手机器人', tier: 'gold', diamondPrice: 280,
      body: 0x3b182e, accent: 0xff7eb6, emissive: 0xffb3d9, smokeColor: 0xffa6d0, shape: 'orb', behavior: 'roller',
      swatch: 'linear-gradient(135deg,#4d1b3a,#ff7eb6,#ffd6eb)',
      desc: '落地后向前滑行突进并旋转喷洒大片绯樱烟幕！'
    },
    smoke_eclipse: {
      id: 'smoke_eclipse', gadgetType: 'smoke', name: '🤖 星蚀黑核烟雾机兵', tier: 'red', diamondPrice: 480,
      body: 0x1c0810, accent: 0xff2a55, emissive: 0xffb800, smokeColor: 0x5c2238, shape: 'cube', behavior: 'roller',
      swatch: 'linear-gradient(135deg,#1c0810,#ff2a55,#ffb800)',
      desc: '神话级滑行烟雾机兵，向前高速推进释放暗红星蚀迷雾！'
    },
    smoke_lantern: {
      id: 'smoke_lantern', gadgetType: 'smoke', name: '🏮 赛博孔明烟雾灯', tier: 'gold', diamondPrice: 260,
      body: 0x5c141c, accent: 0xffc838, emissive: 0xff922b, smokeColor: 0xffc078, shape: 'lantern', behavior: 'float',
      swatch: 'linear-gradient(135deg,#5c141c,#ff922b,#ffd038)',
      desc: '飞出后平稳漂浮在半空缓缓升腾，释放暖金星火烟幕！'
    },
    smoke_jelly: {
      id: 'smoke_jelly', gadgetType: 'smoke', name: '🪼 深海全息水母弹', tier: 'purple', diamondPrice: 200,
      body: 0x102a4c, accent: 0x38bdf8, emissive: 0x818cf8, smokeColor: 0x7dd3fc, shape: 'jelly', behavior: 'float',
      swatch: 'linear-gradient(135deg,#102a4c,#38bdf8,#818cf8)',
      desc: '在半空如水母般律动游弋前飞，释放深海幽蓝烟幕！'
    }
  }
};

// ===== 彈藥／彈匣占格、實體配件、武器箱戰利品（純資料與純函式，引擎／地圖／介面共用）=====
Object.assign(window.GameData, {
  MOD_SLOTS: ['optic', 'muzzle', 'barrel', 'rail', 'grip', 'mag', 'stock'],
  MOD_SLOT_NAMES: { optic: '瞄具', muzzle: '枪口', barrel: '枪管', rail: '导轨', grip: '下挂', mag: '弹匣', stock: '枪托' },

  // 武器口徑對照表（供購物籃購買彈匣自動裝彈與胸掛檢視顯示）
  WEAPON_CALIBERS: {
    ak47: '7.62×39mm 重击口径',
    m4a1: '5.56×45mm 步枪口径',
    scar: '7.62×51mm 全威力口径',
    mp5: '9×19mm 冲锋口径',
    vector: '.45 ACP 高速口径',
    p90: '5.7×28mm 穿甲口径',
    m870: '12 Gauge 霰弹口径',
    m24: '.338 Lapua 狙击口径',
    m249: '5.56×45mm 机枪弹链',
    revolver357: '.357 Magnum 转轮口径',
    frostlance: '5.56mm 极寒电浆口径',
    stormmaw: '7.62mm 裂变电弧口径',
    starfall: '9mm 星落脉冲口径',
    sunwheel: '5.56mm 曜轮聚能口径',
    stygian: '.408 冥河磁轨口径'
  },

  getWeaponCaliber(weaponId) {
    return (weaponId && this.WEAPON_CALIBERS[weaponId]) || '5.56×45mm 通用标准口径';
  },

  getMagCapacityForWeapon(magId, weaponId, mods = {}) {
    const mag = this.MAGAZINES && this.MAGAZINES[magId];
    const baseW = (weaponId && this.WEAPONS && this.WEAPONS[weaponId]) ? this.getModifiedWeapon(weaponId, mods) : null;
    const baseCap = baseW ? (baseW.magSize || 30) : 30;
    return Math.max(1, Math.round(baseCap * ((mag && mag.magMult) || 1)));
  },

  // 戰術胸掛收納白名單：僅允許彈匣、彈藥及戰術消耗品（醫療／護盾／投擲物）放入胸掛
  canItemGoInRig(item) {
    if (!item || typeof item !== 'object') return false;
    const gt = String(item.gearType || '').toLowerCase();
    if (gt === 'magazine' || gt === 'ammo' || gt === 'supply') return true;
    if (item.usable === 'heal' || item.usable === 'shield') return true;
    const rawId = String(item.gearId || item.id || '').toLowerCase().replace(/^gear_/, '');
    if (this.SUPPLIES && this.SUPPLIES[rawId]) return true;
    if (['med_gel', 'shield_mod', 'phase_cell', 'molotov', 'incendiary'].includes(rawId)) return true;
    return false;
  },

  // 單格堆疊上限：Lv1~3 每格 60 發，Lv4~5 高階彈每格 30 發
  AMMO_STACK_MAX: { ammo_lv1: 60, ammo_lv2: 60, ammo_lv3: 60, ammo_lv4: 30, ammo_lv5: 30 },
  // 戰術彈掛預設基準（未指定特定胸掛時之相容回退尺寸）
  RIG_GRID: { cols: 6, rows: 2 },

  // 武器箱戰利品池（重複 id＝權重較高）。箱體為 4×4，故不放 5 格寬的長槍。
  WEAPON_BOX_LOOT_TABLE: {
    weapons: ['ak47', 'ak47', 'ak47', 'mp5', 'mp5', 'mp5', 'm4a1', 'm4a1', 'm4a1', 'revolver357', 'revolver357', 'vector', 'vector', 'starfall', 'm870', 'p90', 'scar', 'm249'],
    attachments: [
      'red_dot', 'red_dot', 'reflex_coyote', 'reflex_coyote', 'holo_2x', 'acog_4x', 'lpvo_6x', 'thermal_8x',
      'flash_hider', 'flash_hider', 'suppressor', 'suppressor', 'compensator', 'heavy_brake', 'plasma_amp', 'quantum_sil',
      'short_cqb', 'short_cqb', 'heavy_fluted', 'carbon_match', 'picatinny_quad', 'picatinny_quad', 'mlok_carbon', 'cyber_chassis',
      'stubby_ergo', 'stubby_ergo', 'vertical', 'vertical', 'angled', 'laser', 'bipod_grip', 'gyro_stab',
      'fast_pull', 'fast_pull', 'extended', 'transparent_45', 'dual_drum', 'skeleton_fold', 'skeleton_fold', 'sniper_cheek', 'recoil_buffer'
    ],
    mags: ['mag_std', 'mag_std', 'mag_std', 'mag_std', 'mag_fast', 'mag_fast', 'mag_fast', 'mag_ext', 'mag_ext', 'mag_drum'],
    rigs: ['rig_lv1', 'rig_lv1', 'rig_lv1', 'rig_lv2', 'rig_lv2', 'rig_lv3', 'rig_lv4'],
    backpacks: ['bag_scout', 'bag_scout', 'bag_lv1', 'bag_patrol', 'bag_lv2', 'bag_tactical', 'bag_lv3', 'bag_lv4'],
    ammo: ['ammo_lv1', 'ammo_lv1', 'ammo_lv1', 'ammo_lv2', 'ammo_lv2', 'ammo_lv2', 'ammo_lv3', 'ammo_lv3', 'ammo_lv4', 'ammo_lv5']
  },

  // 快速整裝的系統預設方案（玩家沒有出擊紀錄時使用）
  DEFAULT_KITS: [
    { id: 'sys_light', name: '轻装侦察', weapon: 'ak47', mag: 'mag_std', rig: 'rig_lv1', helmet: 'helmet_lv1', armor: 'armor_lv1', backpack: 'bag_lv1', ammo: 'ammo_lv1', ammoAmt: 120, mods: {} },
    { id: 'sys_assault', name: '均衡突击', weapon: 'm4a1', mag: 'mag_std', rig: 'rig_lv2', helmet: 'helmet_lv2', armor: 'armor_lv2', backpack: 'bag_lv2', ammo: 'ammo_lv2', ammoAmt: 180, mods: { optic: 'red_dot', grip: 'vertical' } },
    { id: 'sys_heavy', name: '重装攻坚', weapon: 'scar', mag: 'mag_ext', rig: 'rig_lv3', helmet: 'helmet_lv3', armor: 'armor_lv3', backpack: 'bag_tactical', ammo: 'ammo_lv3', ammoAmt: 180, mods: { optic: 'holo_2x', muzzle: 'compensator', grip: 'vertical' } }
  ],

  emptyMods() {
    return { optic: 'none', muzzle: 'none', barrel: 'none', rail: 'none', grip: 'none', mag: 'none', stock: 'none' };
  },

  getAttachment(slot, id) {
    const a = id && id !== 'none' && this.ATTACHMENTS[slot] && this.ATTACHMENTS[slot][id];
    return a || null;
  },

  findAttachmentSlot(id) {
    return this.MOD_SLOTS.find(s => this.getAttachment(s, id)) || '';
  },

  priceToRarity(price) {
    return price >= 20000 ? 'gold' : (price >= 10000 ? 'epic' : (price >= 5000 ? 'rare' : 'uncommon'));
  },

  getAmmoStackMax(ammoId) {
    return this.AMMO_STACK_MAX[ammoId] || 60;
  },

  makeAttachmentItem(slot, id, extra = {}) {
    const a = this.getAttachment(slot, id);
    if (!a) return null;
    return {
      id: 'att_' + id, uid: 'att_' + Math.random().toString(36).slice(2, 10), name: a.name, icon: '🔧', w: 1, h: 1,
      value: Math.round(a.price * 0.65), rarity: this.priceToRarity(a.price),
      gearType: 'attachment', gearId: id, attSlot: slot, attId: id, firVerified: true, ...extra
    };
  },

  // 彈藥依堆疊上限切成數個 1×1 物品；extra 會帶到每一疊
  makeAmmoStacks(ammoId, count, extra = {}) {
    const am = this.AMMO_TIERS[ammoId];
    const out = [];
    if (!am) return out;
    const max = this.getAmmoStackMax(ammoId);
    for (let left = Math.max(0, Math.floor(Number(count) || 0)); left > 0; left -= max) {
      out.push(this.setAmmoCount({
        id: ammoId, uid: 'am_' + Math.random().toString(36).slice(2, 10), icon: '🔥', w: 1, h: 1,
        rarity: ['common', 'uncommon', 'rare', 'epic', 'gold'][am.lv - 1] || 'common',
        gearType: 'ammo', gearId: ammoId, firVerified: true, ...extra
      }, Math.min(max, left)));
    }
    return out;
  },

  setAmmoCount(item, count) {
    const am = this.AMMO_TIERS[item.gearId];
    item.ammoCount = count;
    item.name = `${am.name} ×${count}`;
    item.value = Math.max(1, Math.round(am.price / am.packSize * count * 0.7));
    return item;
  },

  // 建立實體備用彈匣（含各自獨立的裝彈發數、口徑與彈種，避免與庫存重複計算）
  makeLoadedMagItem(magId, ammoId = '', rounds = 0, maxRounds = 0, extra = {}) {
    const mag = this.MAGAZINES && this.MAGAZINES[magId];
    if (!mag) return null;
    const am = ammoId && this.AMMO_TIERS ? this.AMMO_TIERS[ammoId] : null;
    const r = Math.max(0, Math.floor(Number(rounds) || 0));
    const cap = Math.max(r, Math.floor(Number(maxRounds) || 0));
    const ammoVal = (am && r > 0) ? Math.round((am.price / (am.packSize || 60)) * r * 0.7) : 0;
    return {
      id: 'gear_' + mag.id,
      uid: 'mag_' + Math.random().toString(36).slice(2, 10),
      name: mag.name,
      icon: '📦',
      w: mag.w || 1,
      h: mag.h || 2,
      value: Math.round((mag.price || 3500) * 0.65) + ammoVal,
      rarity: mag.rarity || 'common',
      gearType: 'magazine',
      gearId: mag.id,
      ammoId: am ? am.id : '',
      loadedAmmoId: am ? am.id : '',
      loadedAmmoName: am ? am.name : '',
      rounds: r,
      ammoCount: r,
      loadedRounds: r,
      maxRounds: cap,
      firVerified: true,
      ...extra
    };
  },

  // 依序首位擺放（可轉向）；回傳 { placed, overflow }，與引擎入場擺放規則一致
  packGrid(items, cols, rows) {
    const occ = Array.from({ length: rows }, () => Array(cols).fill(false));
    const fit = (w, h) => {
      for (let r = 0; r <= rows - h; r++) {
        for (let c = 0; c <= cols - w; c++) {
          let ok = true;
          for (let y = 0; y < h && ok; y++) for (let x = 0; x < w; x++) if (occ[r + y][c + x]) { ok = false; break; }
          if (!ok) continue;
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) occ[r + y][c + x] = true;
          return { gx: c, gy: r, w, h };
        }
      }
      return null;
    };
    const placed = [], overflow = [];
    (items || []).forEach(it => {
      const w = Math.max(1, it.w || 1), h = Math.max(1, it.h || 1);
      const pos = fit(w, h) || (w !== h ? fit(h, w) : null);
      if (pos) placed.push({ ...it, ...pos }); else overflow.push(it);
    });
    return { placed, overflow };
  },

  // 彈掛擺放：支援依已裝備胸掛（rigId）動態決定網格大小；先放已裝配彈匣，剩餘格放備彈。overflow＝裝不下的發數
  planRig(magId, ammoId, rounds, rigId) {
    const rigCfg = (rigId && this.TACTICAL_RIGS && this.TACTICAL_RIGS[rigId]) || null;
    const cols = rigCfg ? rigCfg.cols : this.RIG_GRID.cols;
    const rows = rigCfg ? rigCfg.rows : this.RIG_GRID.rows;
    const mag = this.MAGAZINES[magId];
    const items = mag ? [{ id: mag.id, name: mag.name, gearType: 'magazine', gearId: mag.id, rarity: mag.rarity, w: mag.w, h: mag.h }] : [];
    const free = Math.max(0, cols * rows - (mag ? mag.w * mag.h : 0));
    const capacity = free * this.getAmmoStackMax(ammoId);
    const total = this.AMMO_TIERS[ammoId] ? Math.max(0, Math.floor(Number(rounds) || 0)) : 0;
    const fit = Math.min(total, capacity);
    const { placed } = this.packGrid(items.concat(this.makeAmmoStacks(ammoId, fit)), cols, rows);
    return { cols, rows, rigId: rigCfg ? rigCfg.id : '', rigName: rigCfg ? rigCfg.name : '基础战术弹袋', items: placed, usedCells: placed.reduce((s, it) => s + it.w * it.h, 0), capacity, rounds: fit, overflow: total - fit };
  },

  // 【引擎介面】把網格內某彈種的總發數同步為 total：增減疊數並保持單格上限。回傳放不下的發數
  syncAmmoToGrid(grid, ammoId, total) {
    if (!grid || !Array.isArray(grid.items) || !this.AMMO_TIERS[ammoId]) return Math.max(0, total || 0);
    const max = this.getAmmoStackMax(ammoId);
    let left = Math.max(0, Math.floor(Number(total) || 0));
    grid.items = grid.items.filter(it => {
      if (it.gearType !== 'ammo' || it.gearId !== ammoId) return true;
      const n = Math.min(max, left);
      left -= n;
      if (n > 0) this.setAmmoCount(it, n);
      return n > 0;
    });
    const used = new Set();
    grid.items.forEach(it => {
      for (let y = 0; y < (it.h || 1); y++) for (let x = 0; x < (it.w || 1); x++) used.add((it.gy + y) * grid.cols + it.gx + x);
    });
    for (let i = 0; i < grid.cols * grid.rows && left > 0; i++) {
      if (used.has(i)) continue;
      const n = Math.min(max, left);
      grid.items.push({ ...this.makeAmmoStacks(ammoId, n)[0], gx: i % grid.cols, gy: Math.floor(i / grid.cols), searched: true });
      left -= n;
    }
    return left;
  }
});
