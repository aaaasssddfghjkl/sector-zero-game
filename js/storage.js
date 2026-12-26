// Persistent Player Profile in localStorage (v1.2.0: Real Firearms + Gunsmith + 5-Tier Skins)
window.GameStorage = (function () {
  const KEY = 'sector_zero_save_v2';

  const DEFAULT_KEYBINDS = {
    moveForward: 'KeyW',
    moveBack: 'KeyS',
    moveLeft: 'KeyA',
    moveRight: 'KeyD',
    jump: 'Space',
    sprint: 'ShiftLeft',
    slide: 'KeyC',
    leanLeft: 'KeyZ',
    leanRight: 'KeyX',
    reload: 'KeyR',
    interact: 'KeyE',
    skill: 'KeyQ',
    stealth: 'KeyV',
    inspect: 'KeyF',
    inventory: 'Tab',
    map: 'KeyM',
    pause: 'KeyP',
    unstuck: 'KeyU',
    slot1: 'Digit1',
    slot2: 'Digit2',
    medkit: 'Digit4',
    shield: 'Digit5',
    frag: 'Digit6',
    flash: 'Digit7',
    smoke: 'Digit8',
    resonance: 'Digit9',
    buyMenu: 'KeyB'
  };

  const MOUSE_BINDINGS = { 1: 'Mouse2', 3: 'Mouse3', 4: 'Mouse4' };
  const FIXED_KEY_ACTIONS = {
    ArrowUp: 'moveForward', ArrowDown: 'moveBack', ArrowLeft: 'moveLeft', ArrowRight: 'moveRight',
    ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump', CapsLock: 'stealth', ControlLeft: 'slide'
  };
  const RESERVED_KEY_CODES = new Set(['KeyT', 'KeyK', 'KeyG', 'KeyH', 'KeyJ']);
  const KEY_BINDING_PATTERN = /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|Enter|Tab|ControlRight|Backspace|Insert|Delete|Home|End|PageUp|PageDown|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash)$/;

  function isKeybindSupported(action, code) {
    if (!Object.hasOwn(DEFAULT_KEYBINDS, action) || typeof code !== 'string') return false;
    if (Object.hasOwn(FIXED_KEY_ACTIONS, code)) return FIXED_KEY_ACTIONS[code] === action;
    return !RESERVED_KEY_CODES.has(code) && (KEY_BINDING_PATTERN.test(code) || Object.values(MOUSE_BINDINGS).includes(code));
  }

  function mouseButtonToKeyCode(button) {
    return MOUSE_BINDINGS[button] || '';
  }

  function normalizeKeybinds(saved = {}) {
    const bindings = {};
    const owners = new Map();
    for (const action of Object.keys(DEFAULT_KEYBINDS)) {
      const code = saved?.[action];
      if (!isKeybindSupported(action, code) || owners.has(code)) continue;
      bindings[action] = code;
      owners.set(code, action);
    }
    // 无效或重复的键恢复默认。若默认键被另一动作占用，一并恢复该动作。
    for (const action of Object.keys(DEFAULT_KEYBINDS)) {
      let missing = bindings[action] ? undefined : action;
      while (missing) {
        const code = DEFAULT_KEYBINDS[missing];
        const previousOwner = owners.get(code);
        bindings[missing] = code;
        owners.set(code, missing);
        missing = previousOwner;
      }
    }
    return bindings;
  }

  const MISSION_STATS = ['kills', 'matches', 'extractions', 'wins', 'trades'];
  const MISSION_PERIODS = { daily: ['dailyKey', 'dailyBase'], weekly: ['weeklyKey', 'weeklyBase'] };
  const MS_PER_DAY = 86400000;
  const emptyMissionProgress = () => Object.fromEntries(MISSION_STATS.map(stat => [stat, 0]));

  const DEFAULT_SAVE = {
    credits: 30000,
    diamonds: 300, // 零号点券（外观货币）
    renameCards: 0, // 特工改名卡数量
    battlePass: {
      xp: 0,
      premium: false,
      claimedFree: [],
      claimedPaid: []
    },
    tutorialDone: false,
    tutorialRewardClaimed: false, // 见面礼：断层币与三张战备券
    tutorialChipClaimed: false, // 首次完成特训带出的金辉密钥芯片
    noviceKitDue: false, // 新手保护局阵亡，还欠一套免费装备
    safeContainerId: 'safe_2x2',
    safeBoxSeason: 'S1',
    gunsmithPresets: [],
    career: {
      kills: 0,
      deaths: 0,
      raids: 0,
      extractions: 0,
      bestLootValue: 0
    },
    gearTickets: {
      basic: 1,
      elite: 1,
      legend: 1,
      lastBasicRefillAt: Date.now()
    },
    redeemedCodes: [],
    gmBackendUnlocked: false,
    mailbox: [],
    missions: {
      progress: emptyMissionProgress(),
      claimed: []
    },
    ownedMegaphone: false,
    ownedWeapons: [],
    ownedHelmets: [],
    ownedArmors: [],
    ownedBackpacks: [],
    ownedRigs: ['rig_lv1'],
    ownedSkins: ['default'],
    ownedKnives: ['knife_default'],
    ownedOperatorSkins: ['op_default'],
    ownedAttachments: {
      optic: ['none'],
      muzzle: ['none'],
      barrel: ['none'],
      rail: ['none'],
      grip: ['none'],
      mag: ['none'],
      stock: ['none']
    },
    equippedWeapon: '',
    equippedMag: 'mag_std',
    equippedHelmet: '',
    equippedArmor: '',
    equippedBackpack: '',
    equippedRig: 'rig_lv1',
    rigItems: [],
    equippedAmmo: '',
    equippedOperator: 'phantom',
    equippedOperatorSkin: 'op_default',
    operatorSkinsByWalker: {
      vanguard: 'op_default',
      phantom: 'op_default',
      aegis: 'op_default',
      bastion: 'op_default',
      nova: 'op_default',
      umbra: 'op_default',
      solis: 'op_default',
      vulcan: 'op_default'
    },
    ammoStock: {
      ammo_lv1: 0,
      ammo_lv2: 0,
      ammo_lv3: 0,
      ammo_lv4: 0,
      ammo_lv5: 0
    },
    equippedKnife: 'knife_default',
    weaponSkins: {
      ak47: 'default',
      m4a1: 'default',
      mp5: 'default',
      revolver357: 'default',
      m870: 'default',
      m24: 'default',
      vector: 'default',
      p90: 'default',
      scar: 'default',
      m249: 'default',
      frostlance: 'default',
      stormmaw: 'default',
      starfall: 'default',
      sunwheel: 'default',
      stygian: 'default'
    },
    weaponXpCards: 3, // 武器经验卡 (5v5 爆破模式获取，用于快速升级枪械解锁高级配件!)
    weaponXp: {},     // { weaponId: totalXp }
    weaponKills: {},  // { weaponId: totalKills }
    weaponCustomNames: {},    // { weaponId: '自定义枪名' }
    weaponFreeRenameUsed: {}, // { weaponId: true } (Lv.5 解锁免费改名1次，之后改名需花断层币)
    resonanceModule: 'pulse_scan',
    weaponMods: {
      ak47: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      m4a1: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      mp5: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      revolver357: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      m870: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      m24: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      vector: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      p90: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      scar: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      m249: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      frostlance: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      stormmaw: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      starfall: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      sunwheel: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' },
      stygian: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' }
    },
    supplies: {
      medkit: 4,
      shield_cell: 4,
      frag: 2,
      flash: 2,
      smoke: 2
    },
    partsPhysicalV1: true,  // 配件已實體化（舊存檔無此旗標者於讀檔時遷移）
    boundParts: {},         // 舊版免費裝上的配件：{ 'slot:id': 件數 }，可用可拆但不可出售
    ammoVault: {},          // 出擊期間留在倉庫、不隨身攜帶的彈藥（回大廳自動併回）
    loadoutKits: [],        // 自存整裝方案（最多 5 套）
    lastRaidKit: null,      // 上次出擊配置（陣亡後一鍵整裝用）
    stash: [],
    soloStash: [], // Strictly isolated solo-mode stash (never shared with multiplayer!)
    lootCollection: {}, // Permanent Trophy Vault: { lootId: { count, deposited, firstAt, pinned } }
    collectionMilestonesClaimed: [], // Claimed codex milestone counts: [5, 12, 20, 30, 39]
    futuresPositions: [], // Live Exchange futures contracts (long / short with multi-leverage, interest & forced liquidation)
    optionsPositions: [], // Live Exchange Call/Put options contracts
    stockHoldings: {},    // Live Exchange sector stock holdings: { STK_AK47: { shares, avgPrice, borrowed, openedAt }, ... }
    bankDeposits: {},     // Bank deposits earning interest (with bankruptcy risk!): { BANK_NOVA: { principal, depositedAt }, ... }
    stashRows: 10,        // Expandable stash grid rows (10x10 = 100 cells up to 10x20 = 200 cells)
    competitiveLoadout: {
      weaponId: 'm4a1',
      mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }
    },
    arenaLoadout: {
      weaponId: 'm4a1',
      mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' },
      ammoId: 'ammo_lv3',
      armorId: 'armor_lv2',
      helmetId: 'helmet_lv2',
      perk: 'vampire_ammo'
    },
    bombLoadout: {
      weaponId: 'ak47',
      mods: { optic: 'holo_2x', muzzle: 'suppressor', grip: 'angled', mag: 'extended' },
      ammoId: 'ammo_lv3',
      armorId: 'armor_lv3',
      helmetId: 'helmet_lv3',
      bombKit: 'defuse_kit'
    },
    duelLoadout: {
      preset: 'evolution',
      weaponId: 'ak47',
      ammoId: 'ammo_lv2'
    },
    rankedEnabled: true,
    stats: {
      extractions: 0,
      kills: 0,
      raids: 0,
      arenaWins: 0,
      duelWins: 0,
      rankPoints: 100,
      rankByMode: { extraction: 100, arena: 100, bomb: 100, br: 100 },
      modeStats: {
        extraction: { kills: 0, extractions: 0, matches: 0 },
        arena: { kills: 0, wins: 0, matches: 0 },
        bomb: { kills: 0, wins: 0, matches: 0 },
        br: { kills: 0, wins: 0, matches: 0 }
      }
    },
    sensitivity: 1.0,
    adsSensitivity: 0.55,
    touchSensitivity: 1.0,
    invertY: false,
    mouseSmooth: false,
    adsAimAssist: false, // 电脑端默认关，手机端在 normalizeState 里打开
    aimAssistV2: false,
    codmProUnlocked: false,
    codmAutoAdsFire: false,
    codmNoSpread: false,
    zeroTrackUnlocked: false,
    zeroTrackEnabled: false,
    keybinds: Object.assign({}, DEFAULT_KEYBINDS),
    crosshair: { color: '#2cf4ff', length: 12, thickness: 2, gap: 6, dot: true, outline: true, dynamic: true },
    graphicsQuality: 'high', // 'low' | 'medium' | 'high' | 'ultra'
    targetFps: 0,            // 0 (unlimited/native max) | 30 | 60 | 90 | 120
    showFps: false,
    hudTidy319: true,
    keysLearned: {},
    gfxProbed: false, // 首局是否已量过帧率并给出画质
    gfxSuspect: '', // 量到不合理的低帧率时，记下原画质，帧率正常后改回；'done' 表示不再自动改
    hudCompass: true,
    hudGoal: true,
    hudKeys: true,
    language: 'zh-CN',
    mobileLayout: {
      scale: 1.0,
      opacity: 0.85,
      positions: {} // elementId -> { leftPct, topPct }
    },
    nickname: '行者-' + Math.floor(100 + Math.random() * 900),
    serverUrl: ''
  };

  let state = null;

  function cloneDefaultSave() {
    return JSON.parse(JSON.stringify(DEFAULT_SAVE));
  }

  function createFreshSave() {
    const fresh = cloneDefaultSave();
    Object.assign(fresh, {
      starterKitGranted: true,
      equippedWeapon: 'm4a1', ownedWeapons: ['m4a1'],
      equippedArmor: 'armor_lv1', ownedArmors: ['armor_lv1'],
      equippedHelmet: 'helmet_lv1', ownedHelmets: ['helmet_lv1'],
      equippedAmmo: 'ammo_lv1'
    });
    fresh.ammoStock.ammo_lv1 = 120;
    if (window.GameData) {
      const reserve = 60;
      fresh.rigItems = GameData.makeAmmoStacks('ammo_lv1', reserve);
      fresh.ammoStock.ammo_lv1 -= reserve;
      settleRig(fresh);
      materializeAmmoStockToStash(fresh);
    }
    return fresh;
  }

  let skinCompDirty = false;

  function normalizeState(raw) {
    const parsed = (raw && typeof raw === 'object') ? raw : {};
    const next = Object.assign(cloneDefaultSave(), parsed);
    next.weaponSkins = Object.assign(cloneDefaultSave().weaponSkins, parsed.weaponSkins || {});
    next.weaponMods = Object.assign(cloneDefaultSave().weaponMods, parsed.weaponMods || {});
    next.ownedAttachments = Object.assign(cloneDefaultSave().ownedAttachments, parsed.ownedAttachments || {});
    next.supplies = Object.assign(cloneDefaultSave().supplies, parsed.supplies || {});
    next.ammoStock = Object.assign(cloneDefaultSave().ammoStock, parsed.ammoStock || {});
    next.operatorSkinsByWalker = Object.assign(cloneDefaultSave().operatorSkinsByWalker, parsed.operatorSkinsByWalker || {});
    next.stats = Object.assign(cloneDefaultSave().stats, parsed.stats || {});
    if (typeof next.stats.rankPoints !== 'number') next.stats.rankPoints = 100;
    if (typeof next.stats.duelWins !== 'number') next.stats.duelWins = 0;
    if (!Array.isArray(next.stash)) next.stash = [];
    if (!Array.isArray(next.soloStash)) next.soloStash = [];
    if (!Array.isArray(next.ownedRigs)) next.ownedRigs = ['rig_lv1'];
    if (!Array.isArray(next.rigItems)) next.rigItems = [];
    if (!next.lootCollection || typeof next.lootCollection !== 'object') next.lootCollection = {};
    if (!Array.isArray(next.collectionMilestonesClaimed)) next.collectionMilestonesClaimed = [];
    if (!Array.isArray(next.futuresPositions)) next.futuresPositions = [];
    if (!Array.isArray(next.optionsPositions)) next.optionsPositions = [];
    if (!next.stockHoldings || typeof next.stockHoldings !== 'object') next.stockHoldings = {};
    if (!next.bankDeposits || typeof next.bankDeposits !== 'object') next.bankDeposits = {};
    if (window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(next.nickname)) {
      next.nickname = GameData.makeViolationNickname ? GameData.makeViolationNickname() : ('违规昵称' + Math.floor(10000 + Math.random() * 90000));
    }
    // 雲端／本機舊存檔的槍械冠名：違規者移除，回到預設槍名
    if (window.GameData && GameData.containsSensitiveWord && next.weaponCustomNames) {
      for (const [wid, nm] of Object.entries(next.weaponCustomNames)) {
        if (GameData.isBlockedNickname(nm) || GameData.containsSensitiveWord(nm)) delete next.weaponCustomNames[wid];
      }
    }
    if (typeof next.stashRows !== 'number' || next.stashRows < 10) next.stashRows = 10;
    if (!next.stats.rankByMode || typeof next.stats.rankByMode !== 'object') {
      next.stats.rankByMode = { extraction: next.stats.rankPoints ?? 100, arena: 100, bomb: 100, br: 100 };
    } else {
      next.stats.rankByMode = Object.assign(
        { extraction: next.stats.rankPoints ?? 100, arena: 100, bomb: 100, br: 100 },
        next.stats.rankByMode
      );
      if (typeof next.stats.rankByMode.extraction !== 'number') next.stats.rankByMode.extraction = next.stats.rankPoints ?? 100;
      if (typeof next.stats.rankByMode.arena !== 'number') next.stats.rankByMode.arena = 100;
      if (typeof next.stats.rankByMode.bomb !== 'number') next.stats.rankByMode.bomb = 100;
      if (typeof next.stats.rankByMode.br !== 'number') next.stats.rankByMode.br = 100;
      delete next.stats.rankByMode.duel; // 1v1 Duel has NO ranked system
    }
    if (!next.stats.modeStats || typeof next.stats.modeStats !== 'object') {
      next.stats.modeStats = {
        extraction: { kills: next.stats.kills || 0, extractions: next.stats.extractions || 0, matches: next.stats.raids || 0 },
        arena: { kills: 0, wins: next.stats.arenaWins || 0, matches: next.stats.arenaWins || 0 },
        bomb: { kills: 0, wins: 0, matches: 0 },
        br: { kills: 0, wins: 0, matches: 0 }
      };
    } else {
      next.stats.modeStats = {
        extraction: Object.assign({ kills: 0, extractions: 0, matches: 0 }, next.stats.modeStats.extraction || {}),
        arena: Object.assign({ kills: 0, wins: 0, matches: 0 }, next.stats.modeStats.arena || {}),
        bomb: Object.assign({ kills: 0, wins: 0, matches: 0 }, next.stats.modeStats.bomb || {}),
        br: Object.assign({ kills: 0, wins: 0, matches: 0 }, next.stats.modeStats.br || {})
      };
    }
    if (!next.competitiveLoadout || !next.competitiveLoadout.weaponId) {
      next.competitiveLoadout = { weaponId: 'm4a1', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' } };
    }
    if (!next.arenaLoadout || !next.arenaLoadout.weaponId) {
      next.arenaLoadout = { weaponId: 'm4a1', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', perk: 'vampire_ammo' };
    }
    if (!next.bombLoadout || !next.bombLoadout.weaponId) {
      next.bombLoadout = { weaponId: 'ak47', mods: { optic: 'holo_2x', muzzle: 'suppressor', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv3', helmetId: 'helmet_lv3', bombKit: 'defuse_kit' };
    }
    // 旧存档里的爆破预设写的是已经不存在的配件代号，进场后瞄具和消音器都没装上
    const bombMods = next.bombLoadout.mods || (next.bombLoadout.mods = {});
    if (bombMods.optic === 'holo') bombMods.optic = 'holo_2x';
    if (bombMods.muzzle === 'silencer') bombMods.muzzle = 'suppressor';
    if (!next.duelLoadout || !next.duelLoadout.preset) {
      next.duelLoadout = { preset: 'evolution', weaponId: 'ak47', ammoId: 'ammo_lv2' };
    }
    if (typeof next.rankedEnabled !== 'boolean') next.rankedEnabled = true;
    if (!Array.isArray(next.ownedWeapons)) next.ownedWeapons = [];
    if (!Array.isArray(next.ownedHelmets)) next.ownedHelmets = [];
    if (!Array.isArray(next.ownedArmors)) next.ownedArmors = [];
    if (!Array.isArray(next.ownedBackpacks)) next.ownedBackpacks = [];
    if (!Array.isArray(next.ownedSkins)) next.ownedSkins = ['default'];
    if (!Array.isArray(next.ownedKnives)) next.ownedKnives = ['knife_default'];
    if (!Array.isArray(next.ownedOperatorSkins)) next.ownedOperatorSkins = ['op_default'];
    if (!Array.isArray(next.redeemedCodes)) next.redeemedCodes = [];
    if (!Array.isArray(next.mailbox)) next.mailbox = [];
    const missions = parsed.missions && typeof parsed.missions === 'object' ? parsed.missions : {};
    next.missions = {
      ...missions,
      progress: copyMissionProgress(missions.progress),
      claimed: Array.isArray(missions.claimed) ? [...missions.claimed] : []
    };
    if (typeof next.ownedMegaphone !== 'boolean') next.ownedMegaphone = false;
    if (typeof next.diamonds !== 'number') next.diamonds = 300;
    if (typeof next.renameCards !== 'number') next.renameCards = 0;
    if (!next.battlePass || typeof next.battlePass !== 'object') next.battlePass = { xp: 0, premium: false, claimedFree: [], claimedPaid: [] };
    if (!Array.isArray(next.battlePass.claimedFree)) next.battlePass.claimedFree = [];
    if (!Array.isArray(next.battlePass.claimedPaid)) next.battlePass.claimedPaid = [];
    if (!next.career || typeof next.career !== 'object') next.career = { kills: 0, deaths: 0, raids: 0, extractions: 0, bestLootValue: 0 };
    if (!next.gearTickets || typeof next.gearTickets !== 'object') next.gearTickets = { basic: 1, elite: 1, legend: 1, lastBasicRefillAt: Date.now() };
    if (typeof next.adsSensitivity !== 'number') next.adsSensitivity = 0.55;
    if (typeof next.touchSensitivity !== 'number') next.touchSensitivity = 1.0;
    if (typeof next.invertY !== 'boolean') next.invertY = false;
    if (typeof next.mouseSmooth !== 'boolean') next.mouseSmooth = false;
    // 旧版所有设备都默认打开；电脑端改为默认关，之后玩家自己开的不再动
    if (!next.aimAssistV2) {
      next.aimAssistV2 = true;
      next.adsAimAssist = !!(window.SZ_DEVICE && window.SZ_DEVICE.isMobile);
    }
    if (typeof next.codmProUnlocked !== 'boolean') next.codmProUnlocked = false;
    if (typeof next.codmAutoAdsFire !== 'boolean') next.codmAutoAdsFire = false;
    if (typeof next.codmNoSpread !== 'boolean') next.codmNoSpread = false;
    if (typeof next.zeroTrackUnlocked !== 'boolean') next.zeroTrackUnlocked = false;
    if (typeof next.zeroTrackEnabled !== 'boolean') next.zeroTrackEnabled = false;
    if (typeof next.gmBackendUnlocked !== 'boolean') next.gmBackendUnlocked = false;
    next.keybinds = normalizeKeybinds(parsed.keybinds);
    next.crosshair = Object.assign({ color: '#2cf4ff', length: 12, thickness: 2, gap: 6, dot: true, outline: true, dynamic: true }, parsed.crosshair || {});
    if (!next.graphicsQuality) {
      const dev = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
      next.graphicsQuality = dev.isLowEnd ? 'low' : (dev.isMobile ? 'medium' : 'high');
    }
    if (typeof next.targetFps !== 'number') next.targetFps = 0;
    if (!next.fpsUnlockedV108) {
      next.targetFps = 0;
      next.fpsUnlockedV108 = true;
    }
    // 319：战斗界面精简，帧率与延迟改为默认隐藏（旧档只收一次，之后以玩家设置为准）
    if (!parsed.hudTidy319) { next.showFps = false; next.hudTidy319 = true; }
    if (!next.keysLearned || typeof next.keysLearned !== 'object') next.keysLearned = {};
    if (!next.language) next.language = 'zh-CN';
    if (typeof next.tutorialDone !== 'boolean') next.tutorialDone = false;
    // 旧版看过说明也会写 tutorialDone。仅在同时有旧赠品时推定领过奖励。
    if (typeof parsed.tutorialRewardClaimed !== 'boolean') {
      next.tutorialRewardClaimed = next.tutorialDone &&
        next.ownedSkins.some(id => id === 'green_jungle' || id === 'green_desert');
    }
    // 旧存档：丛林迷彩只有完成特训（或手册第 5 级）才会送，且当时芯片一起发，视为领过
    if (typeof parsed.tutorialChipClaimed !== 'boolean') next.tutorialChipClaimed = next.tutorialDone && next.ownedSkins.includes('green_jungle');
    if (!next.mobileLayout || typeof next.mobileLayout !== 'object') next.mobileLayout = { scale: 1.0, opacity: 0.85, positions: {} };
    if (!next.mobileLayout.positions || typeof next.mobileLayout.positions !== 'object') next.mobileLayout.positions = {};
    if (window.GameData) {
      if (!next.equippedOperatorSkin || !GameData.OPERATOR_SKINS[next.equippedOperatorSkin]) next.equippedOperatorSkin = 'op_default';
      if (GameData.OPERATORS && !GameData.OPERATORS[next.equippedOperator]) next.equippedOperator = 'phantom';
      next.equippedKnife = GameData.resolveKnifeId(next.equippedKnife);
      if (Array.isArray(next.ownedKnives)) {
        next.ownedKnives = Array.from(new Set(next.ownedKnives.map(id => GameData.resolveKnifeId(id))));
      }
      if (next.equippedWeapon && !GameData.WEAPONS[next.equippedWeapon]) next.equippedWeapon = '';
      if (next.equippedHelmet && !GameData.HELMETS[next.equippedHelmet]) next.equippedHelmet = '';
      if (next.equippedArmor && !GameData.ARMORS[next.equippedArmor]) next.equippedArmor = '';
      if (next.equippedBackpack && !GameData.BACKPACKS[next.equippedBackpack]) next.equippedBackpack = '';
      if (next.equippedRig && (!GameData.TACTICAL_RIGS || !GameData.TACTICAL_RIGS[next.equippedRig])) next.equippedRig = '';
      // 下架枪皮：转换 + 一次性补偿（读档与云端同步共用入口，离线玩家自动补发）
      if (GameData.applySkinCompensation && GameData.applySkinCompensation(next).changed) skinCompDirty = true;
      migrateGear(next, !parsed.partsPhysicalV1);
    }
    return next;
  }

  let preserveBrokenSave = false;
  function storageNotice(message) {
    if (window.showUiToast) window.showUiToast(message, 'warn');
    else window.setTimeout(() => window.showUiToast ? window.showUiToast(message, 'warn') : window.alert(message), 0);
  }

  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = normalizeState(parsed);
      } else {
        state = createFreshSave();
        const dev = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
        state.graphicsQuality = dev.isLowEnd ? 'low' : (dev.isMobile ? 'medium' : 'high');
      }
    } catch (e) {
      if (raw !== null) {
        try {
          const backupKey = KEY + '_bak_' + Date.now();
          localStorage.setItem(backupKey, raw);
          if (localStorage.getItem(backupKey) !== raw) throw new Error('备份校验失败');
          storageNotice('本机存档读取失败，已备份原文件。登录账号可找回云端进度。');
        } catch (backupError) {
          preserveBrokenSave = true;
          storageNotice('本机存档读取失败，备份失败，已保留原存档。请清理浏览器空间后重试。');
        }
      } else {
        preserveBrokenSave = true;
        storageNotice('本机存档读取失败，已暂停写入。请检查浏览器存储权限。');
      }
      state = createFreshSave();
      const dev = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
      state.graphicsQuality = dev.isLowEnd ? 'low' : (dev.isMobile ? 'medium' : 'high');
    }
    syncExistingStashToCollection();
    if (skinCompDirty) { skinCompDirty = false; save(); }
    return state;
  }

  function save(syncCloud = true) {
    if (preserveBrokenSave) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Save failed:', e);
      storageNotice('进度没存上，请清理浏览器空间后重试。');
      return false;
    }
    if (syncCloud && window.GameAuth && GameAuth.scheduleCloudSync) {
      GameAuth.scheduleCloudSync();
    }
    return true;
  }

  function applyCloudSave(cloudData) {
    if (!cloudData || typeof cloudData !== 'object') return;
    state = normalizeState(cloudData);
    syncExistingStashToCollection();
    skinCompDirty = false;
    save(false);
  }

  function get() {
    if (!state) load();
    return state;
  }

  // ===== 實體配件、彈藥占格與整裝方案 =====
  // 配件＝倉庫裡的 1×1 物品；裝上槍後離開倉庫，拆下或被換下時回到倉庫。
  function migrateGear(s, firstTime) {
    if (!s.boundParts || typeof s.boundParts !== 'object') s.boundParts = {};
    if (!Array.isArray(s.backpackItems)) s.backpackItems = [];
    if (!Array.isArray(s.loadoutKits)) s.loadoutKits = [];
    const weaponMods = Object.values(s.weaponMods || {});
    const paidMounted = [];
    // 舊「已解鎖配件庫」→ 倉庫實體；已裝在槍上的那一件不重複發放
    GameData.MOD_SLOTS.forEach(slot => {
      const owned = (s.ownedAttachments && s.ownedAttachments[slot]) || [];
      owned.forEach(id => {
        const it = GameData.makeAttachmentItem(slot, id);
        if (!it) return;
        if (firstTime && weaponMods.some(m => m && m[slot] === id)) paidMounted.push(slot + ':' + id);
        else s.stash.push(it);
      });
      s.ownedAttachments[slot] = ['none'];
    });
    if (firstTime) {
      s.boundParts = countMountedParts(s);
      paidMounted.forEach(k => { s.boundParts[k]--; }); // 花錢買過的那件仍可正常出售
      s.partsPhysicalV1 = true;
    }
    s.stash.forEach(it => {
      const mag = it && it.gearType === 'magazine' && GameData.MAGAZINES[it.gearId];
      if (mag) { it.w = mag.w; it.h = mag.h; }
    });
    s.stash = splitAmmo(s.stash);
    s.backpackItems = splitAmmo(s.backpackItems);
    if (!Array.isArray(s.rigItems)) s.rigItems = [];
    s.rigItems = splitAmmo(s.rigItems);
    settleBackpack(s);
    settleRig(s);
    materializeAmmoStockToStash(s);
  }

  // 超過單格上限的彈藥堆拆成數疊，總發數與總值不變
  function splitAmmo(list) {
    return list.flatMap(it => {
      if (!it || it.gearType !== 'ammo' || !GameData.AMMO_TIERS[it.gearId]) return [it];
      const cnt = Math.floor(Number(it.ammoCount || it.ammoAmt) || GameData.AMMO_TIERS[it.gearId].packSize);
      it.ammoCount = cnt;
      if (cnt <= GameData.getAmmoStackMax(it.gearId)) return [it];
      const { uid, name, w, h, gx, gy, value, ammoAmt, ...extra } = it;
      return GameData.makeAmmoStacks(it.gearId, cnt, extra).map(st => ({ ...st, value: Math.round((value || 0) * st.ammoCount / cnt) }));
    });
  }

  function countStashAmmo(ammoId, s) {
    s = s || get();
    if (!ammoId) return 0;
    const inStash = (s.stash || []).reduce((sum, it) => {
      if (!it || it.gearType !== 'ammo' || it.gearId !== ammoId) return sum;
      return sum + Math.max(0, Math.floor(Number(it.ammoCount ?? it.ammoAmt) || 0));
    }, 0);
    const inPool = Math.max(0, Math.floor(Number((s.ammoStock && s.ammoStock[ammoId]) || 0) || 0));
    return inStash + inPool;
  }

  function addAmmoToStashOnSave(s, ammoId, count, opts = {}) {
    const am = GameData.AMMO_TIERS && GameData.AMMO_TIERS[ammoId];
    if (!am || !s) return { added: 0, total: countStashAmmo(ammoId, s) };
    if (!Array.isArray(s.stash)) s.stash = [];
    const totalAdd = Math.max(0, Math.floor(Number(count) || 0));
    if (totalAdd <= 0) return { added: 0, total: countStashAmmo(ammoId, s) };
    const maxStack = GameData.getAmmoStackMax ? GameData.getAmmoStackMax(ammoId) : (am.packSize || 60);
    let left = totalAdd;
    // 優先填滿倉庫裡未滿組的同類彈藥格
    for (const it of s.stash) {
      if (left <= 0) break;
      if (!it || it.gearType !== 'ammo' || it.gearId !== ammoId) continue;
      const cur = Math.max(0, Math.floor(Number(it.ammoCount ?? it.ammoAmt) || 0));
      if (cur >= maxStack) continue;
      const put = Math.min(maxStack - cur, left);
      if (GameData.setAmmoCount) GameData.setAmmoCount(it, cur + put);
      else it.ammoCount = cur + put;
      it.ammoAmt = it.ammoCount;
      it.w = 1; it.h = 1;
      left -= put;
    }
    if (left > 0) {
      const stacks = GameData.makeAmmoStacks ? GameData.makeAmmoStacks(ammoId, left) : [{
        id: ammoId, name: `${am.name} ×${left}`, icon: '🔥', w: 1, h: 1,
        value: Math.max(1, Math.round(am.price / (am.packSize || 60) * left * 0.7)),
        rarity: ['common', 'uncommon', 'rare', 'epic', 'gold'][(am.lv || 1) - 1] || 'common',
        gearType: 'ammo', gearId: ammoId, ammoCount: left, firVerified: true
      }];
      stacks.forEach(st => {
        st.ammoAmt = st.ammoCount;
        ensureItemUid(st, 'am_');
        s.stash.push(st);
      });
    }
    if (opts.forceEquip || (opts.equip !== false && !s.equippedAmmo)) {
      s.equippedAmmo = ammoId;
    }
    return { added: totalAdd, total: countStashAmmo(ammoId, s) };
  }

  function addAmmoToStash(ammoId, count, opts = {}) {
    return addAmmoToStashOnSave(get(), ammoId, count, opts);
  }

  function takeAmmoFromStash(ammoId, count, s) {
    s = s || get();
    if (!ammoId || !s) return 0;
    let need = Math.max(0, Math.floor(Number(count) || 0));
    if (need <= 0) return 0;
    let taken = 0;
    // 優先消耗數量最少的散堆，讓整疊 60 發保持整齊
    const ammoEntries = [];
    (s.stash || []).forEach((it, idx) => {
      if (it && it.gearType === 'ammo' && it.gearId === ammoId) {
        const cnt = Math.max(0, Math.floor(Number(it.ammoCount ?? it.ammoAmt) || 0));
        if (cnt > 0) ammoEntries.push({ it, idx, cnt });
      }
    });
    ammoEntries.sort((a, b) => a.cnt - b.cnt);
    const removeSet = new Set();
    for (const entry of ammoEntries) {
      if (need <= 0) break;
      const take = Math.min(entry.cnt, need);
      const left = entry.cnt - take;
      need -= take;
      taken += take;
      if (left <= 0) {
        removeSet.add(entry.it);
      } else {
        if (GameData.setAmmoCount) GameData.setAmmoCount(entry.it, left);
        else entry.it.ammoCount = left;
        entry.it.ammoAmt = left;
      }
    }
    if (removeSet.size > 0) {
      s.stash = s.stash.filter(it => !removeSet.has(it));
    }
    if (need > 0 && s.ammoStock && (s.ammoStock[ammoId] || 0) > 0) {
      const fromPool = Math.min(Math.floor(s.ammoStock[ammoId] || 0), need);
      s.ammoStock[ammoId] = Math.max(0, Math.floor(s.ammoStock[ammoId] || 0) - fromPool);
      need -= fromPool;
      taken += fromPool;
    }
    return taken;
  }

  function materializeAmmoStockToStash(s) {
    if (!s) return;
    mergeAmmoVault(s);
    if (!s.ammoStock || typeof s.ammoStock !== 'object') s.ammoStock = {};
    Object.keys(s.ammoStock).forEach(aid => {
      const cnt = Math.floor(Number(s.ammoStock[aid]) || 0);
      if (cnt > 0 && GameData.AMMO_TIERS && GameData.AMMO_TIERS[aid]) {
        addAmmoToStashOnSave(s, aid, cnt, { equip: false });
        s.ammoStock[aid] = 0;
      }
    });
  }

  function sortAndMergeStash(isSolo = false) {
    const s = get();
    if (!Array.isArray(s.soloStash)) s.soloStash = [];
    if (!Array.isArray(s.stash)) s.stash = [];
    if (!isSolo) materializeAmmoStockToStash(s);
    const list = isSolo ? s.soloStash : s.stash;
    const ammoTotals = new Map();
    const ammoFir = new Map();
    const others = [];
    for (const it of list) {
      if (!it) continue;
      if (it.gearType === 'ammo' && it.gearId && GameData.AMMO_TIERS && GameData.AMMO_TIERS[it.gearId]) {
        const cnt = Math.max(0, Math.floor(Number(it.ammoCount ?? it.ammoAmt) || 0));
        if (cnt <= 0) continue;
        ammoTotals.set(it.gearId, (ammoTotals.get(it.gearId) || 0) + cnt);
        if (it.firVerified !== false) ammoFir.set(it.gearId, true);
      } else {
        delete it.stashGx;
        delete it.stashGy;
        others.push(it);
      }
    }
    const mergedAmmo = [];
    ammoTotals.forEach((total, aid) => {
      const stacks = GameData.makeAmmoStacks
        ? GameData.makeAmmoStacks(aid, total, { firVerified: !!ammoFir.get(aid) })
        : [];
      stacks.forEach(st => {
        st.ammoAmt = st.ammoCount;
        ensureItemUid(st, 'am_');
        mergedAmmo.push(st);
      });
    });
    const combined = others.concat(mergedAmmo);
    const typeRank = it => {
      const t = String(it.gearType || '').toLowerCase();
      if (t === 'weapon') return 0;
      if (t === 'helmet') return 1;
      if (t === 'armor') return 2;
      if (t === 'rig') return 3;
      if (t === 'backpack') return 4;
      if (t === 'ammo') return 5;
      if (t === 'magazine') return 6;
      if (t === 'attachment') return 7;
      return 8;
    };
    const rarMap = { red: 6, gold: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
    const rarRank = it => {
      if (it.rarity && rarMap[it.rarity]) return rarMap[it.rarity];
      const am = it.gearType === 'ammo' && GameData.AMMO_TIERS && GameData.AMMO_TIERS[it.gearId];
      if (am) return am.lv || 1;
      return Number(it.lv) || 1;
    };
    combined.sort((a, b) => {
      const ta = typeRank(a), tb = typeRank(b);
      if (ta !== tb) return ta - tb;
      const ra = rarRank(a), rb = rarRank(b);
      if (ra !== rb) return rb - ra;
      const va = Number(a.value) || 0, vb = Number(b.value) || 0;
      if (va !== vb) return vb - va;
      const aa = (a.w || 1) * (a.h || 1), ab = (b.w || 1) * (b.h || 1);
      if (aa !== ab) return ab - aa;
      return String(a.name || '').localeCompare(String(b.name || ''), 'zh-Hans-CN');
    });
    if (isSolo) s.soloStash = combined;
    else s.stash = combined;
    save();
    return combined.length;
  }

  function backpackSize(s) {
    s = s || get();
    const b = s.equippedBackpack && GameData.BACKPACKS && GameData.BACKPACKS[s.equippedBackpack];
    return b ? { cols: b.cols, rows: b.rows } : { cols: 2, rows: 2 };
  }

  function rigPockets(s) {
    s = s || get();
    const rg = s.equippedRig && GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[s.equippedRig];
    if (!rg) return [];
    const list = Array.isArray(rg.pockets) && rg.pockets.length ? rg.pockets : [{ cols: rg.cols, rows: rg.rows }];
    let curX = 0;
    return list.map((p, idx) => {
      const pCols = Math.max(1, Number(p.cols) || rg.cols);
      const pRows = Math.max(1, Number(p.rows) || rg.rows);
      const seg = { index: idx, startCol: curX, endCol: curX + pCols, cols: pCols, rows: pRows };
      curX += pCols;
      return seg;
    });
  }

  function pocketSpanValid(pockets, gx, gy, w, h) {
    if (!Array.isArray(pockets) || !pockets.length) return false;
    return pockets.some(p => gx >= p.startCol && gx + w <= p.endCol && gy >= 0 && gy + h <= p.rows);
  }

  function ensureItemUid(it, prefix = 'it_', usedSet = null) {
    if (!it || typeof it !== 'object') return '';
    let uid = typeof it.uid === 'string' && it.uid.trim() ? it.uid.trim() : '';
    if (!uid || (usedSet && usedSet.has(uid))) {
      do {
        uid = prefix + Date.now().toString(36).slice(-4) + '_' + Math.random().toString(36).slice(2, 8);
      } while (usedSet && usedSet.has(uid));
      it.uid = uid;
    }
    if (usedSet) usedSet.add(uid);
    return uid;
  }

  function findItemIdxByRefOrUid(list, target) {
    if (!Array.isArray(list) || !target) return -1;
    let idx = list.indexOf(target);
    if (idx >= 0) return idx;
    if (target.uid) {
      idx = list.findIndex(x => x && x.uid === target.uid);
    }
    return idx;
  }

  // 背包座標保留與自動防吞物整理：原地保留物件參考（避免拖曳後參考斷裂造成複製），越界／未定位者重新排位，溢出安全退回倉庫
  function settleBackpack(s) {
    s = s || get();
    if (!Array.isArray(s.backpackItems)) s.backpackItems = [];
    if (!s.backpackItems.length) return 0;
    const { cols, rows } = backpackSize(s);
    const occ = Array.from({ length: rows }, () => Array(cols).fill(false));
    const mark = (gx, gy, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) occ[gy + y][gx + x] = true;
    };
    const fitsAt = (gx, gy, w, h) => {
      if (!Number.isInteger(gx) || !Number.isInteger(gy) || gx < 0 || gy < 0 || gx + w > cols || gy + h > rows) return false;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (occ[gy + y][gx + x]) return false;
      return true;
    };
    const seenUids = new Set();
    const kept = [], needRepack = [], rejected = [];
    s.backpackItems.forEach(it => {
      if (!it || typeof it !== 'object') return;
      ensureItemUid(it, 'bg_', seenUids);
      const w = Math.max(1, it.w || 1), h = Math.max(1, it.h || 1);
      it.w = w; it.h = h; it.rotated = !!it.rotated;
      if (fitsAt(it.gx, it.gy, w, h)) {
        mark(it.gx, it.gy, w, h);
        kept.push(it);
      } else {
        needRepack.push(it);
      }
    });
    needRepack.sort((a, b) => (b.w * b.h) - (a.w * a.h));
    needRepack.forEach(it => {
      let placedPos = null;
      const tryDims = [[it.w, it.h, !!it.rotated]];
      if (it.w !== it.h) tryDims.push([it.h, it.w, !it.rotated]);
      for (const [tw, th, trot] of tryDims) {
        for (let r = 0; r <= rows - th && !placedPos; r++) {
          for (let c = 0; c <= cols - tw; c++) {
            if (fitsAt(c, r, tw, th)) {
              mark(c, r, tw, th);
              placedPos = { gx: c, gy: r, w: tw, h: th, rotated: trot };
              break;
            }
          }
        }
        if (placedPos) break;
      }
      if (placedPos) {
        it.gx = placedPos.gx; it.gy = placedPos.gy; it.w = placedPos.w; it.h = placedPos.h; it.rotated = placedPos.rotated;
        kept.push(it);
      } else {
        rejected.push(it);
      }
    });
    rejected.forEach(it => {
      delete it.gx; delete it.gy;
      s.stash.push(it);
    });
    s.backpackItems = kept;
    return rejected.length;
  }

  function canPlaceInBackpackAt(item, gx, gy, ignoreItem = null) {
    const s = get();
    const { cols, rows } = backpackSize(s);
    if (cols <= 0 || rows <= 0 || !item) return false;
    const w = Math.max(1, item.w || 1), h = Math.max(1, item.h || 1);
    if (!Number.isInteger(gx) || !Number.isInteger(gy) || gx < 0 || gy < 0 || gx + w > cols || gy + h > rows) return false;
    for (const ex of (s.backpackItems || [])) {
      if (!ex || ex === ignoreItem || (ignoreItem && ignoreItem.uid && ex.uid === ignoreItem.uid)) continue;
      if (!Number.isInteger(ex.gx) || !Number.isInteger(ex.gy)) continue;
      const ew = Math.max(1, ex.w || 1), eh = Math.max(1, ex.h || 1);
      if (gx < ex.gx + ew && gx + w > ex.gx && gy < ex.gy + eh && gy + h > ex.gy) return false;
    }
    return true;
  }

  function placeItemInBackpackAt(item, gx, gy, ignoreItem = null) {
    const s = get();
    if (!Array.isArray(s.backpackItems)) s.backpackItems = [];
    if (ignoreItem) ensureItemUid(ignoreItem, 'bg_');
    settleBackpack(s);
    if (!canPlaceInBackpackAt(item, gx, gy, ignoreItem)) return false;
    if (ignoreItem) {
      const idx = findItemIdxByRefOrUid(s.backpackItems, ignoreItem);
      if (idx < 0) return false;
      s.backpackItems.splice(idx, 1);
    }
    const w = Math.max(1, item.w || 1), h = Math.max(1, item.h || 1);
    const usedUids = new Set(s.backpackItems.map(x => x && x.uid).filter(Boolean));
    const placed = { ...item, gx, gy, w, h, rotated: !!item.rotated };
    delete placed.stashGx; delete placed.stashGy; delete placed._stashGx; delete placed._stashGy;
    ensureItemUid(placed, 'bg_', usedUids);
    s.backpackItems.push(placed);
    return placed;
  }

  function findFirstBackpackSlot(item, ignoreItem = null) {
    const s = get();
    settleBackpack(s);
    const { cols, rows } = backpackSize(s);
    if (cols <= 0 || rows <= 0 || !item) return null;
    const w = Math.max(1, item.w || 1), h = Math.max(1, item.h || 1);
    const dims = [[w, h, !!item.rotated]];
    if (w !== h) dims.push([h, w, !item.rotated]);
    for (const [tw, th, trot] of dims) {
      const probe = { ...item, w: tw, h: th, rotated: trot };
      for (let r = 0; r <= rows - th; r++) {
        for (let c = 0; c <= cols - tw; c++) {
          if (canPlaceInBackpackAt(probe, c, r, ignoreItem)) return { gx: c, gy: r, w: tw, h: th, rotated: trot };
        }
      }
    }
    return null;
  }

  function autoPlaceItemInBackpack(item) {
    const slot = findFirstBackpackSlot(item);
    if (!slot) return { ok: false, reason: 'bag_full' };
    const placed = placeItemInBackpackAt({ ...item, w: slot.w, h: slot.h, rotated: slot.rotated }, slot.gx, slot.gy);
    return placed ? { ok: true, item: placed, gx: slot.gx, gy: slot.gy } : { ok: false, reason: 'bag_full' };
  }

  function removeItemFromBackpack(uidOrIdx) {
    const s = get();
    if (!Array.isArray(s.backpackItems)) return null;
    let idx = -1;
    if (typeof uidOrIdx === 'number') idx = uidOrIdx;
    else idx = s.backpackItems.findIndex(it => it && it.uid === uidOrIdx);
    if (idx < 0 || idx >= s.backpackItems.length) return null;
    const removed = s.backpackItems.splice(idx, 1)[0];
    if (removed) {
      delete removed.gx;
      delete removed.gy;
    }
    return removed;
  }

  function canFitInBackpack(item) {
    return !!findFirstBackpackSlot(item);
  }

  // 同類可堆疊物品自動合併（同口徑子彈堆疊、散彈補入未滿彈匣、同ID可堆疊消耗品）
  function tryMergeStackItems(targetItem, incomingItem, previewOnly = false) {
    if (!targetItem || !incomingItem || targetItem === incomingItem) return { ok: false };
    // 1. 同彈種子彈堆疊合併
    if (targetItem.gearType === 'ammo' && incomingItem.gearType === 'ammo' && targetItem.gearId && targetItem.gearId === incomingItem.gearId) {
      const max = GameData.getAmmoStackMax ? GameData.getAmmoStackMax(targetItem.gearId) : 60;
      const cur = Math.max(0, Number(targetItem.ammoCount ?? targetItem.ammoAmt) || 0);
      const inc = Math.max(0, Number(incomingItem.ammoCount ?? incomingItem.ammoAmt) || 0);
      if (cur >= max || inc <= 0) return { ok: false };
      const add = Math.min(max - cur, inc);
      if (previewOnly) return { ok: true, kind: 'ammo_stack', added: add, consumedAll: add >= inc };
      if (GameData.setAmmoCount) GameData.setAmmoCount(targetItem, cur + add);
      else targetItem.ammoCount = cur + add;
      if (inc - add > 0) {
        if (GameData.setAmmoCount) GameData.setAmmoCount(incomingItem, inc - add);
        else incomingItem.ammoCount = inc - add;
        return { ok: true, kind: 'ammo_stack', added: add, consumedAll: false };
      }
      return { ok: true, kind: 'ammo_stack', added: add, consumedAll: true };
    }
    // 2. 子彈拖到同彈種或空彈匣上 → 自動壓彈入匣
    if (targetItem.gearType === 'magazine' && incomingItem.gearType === 'ammo' && incomingItem.gearId) {
      const s = get();
      const magId = String(targetItem.gearId || targetItem.id || '').replace(/^gear_/, '');
      const cap = Math.max(1, Number(targetItem.maxRounds) || (GameData.getMagCapacityForWeapon ? GameData.getMagCapacityForWeapon(magId, s.equippedWeapon || '', s.equippedWeapon ? getWeaponMods(s.equippedWeapon) : {}) : 30));
      const curR = Math.max(0, Number(targetItem.rounds ?? targetItem.loadedRounds ?? targetItem.ammoCount) || 0);
      const curAid = targetItem.ammoId || targetItem.loadedAmmoId || '';
      const inc = Math.max(0, Number(incomingItem.ammoCount ?? incomingItem.ammoAmt) || 0);
      if (curR >= cap || inc <= 0) return { ok: false };
      if (curR > 0 && curAid && curAid !== incomingItem.gearId) return { ok: false };
      const add = Math.min(cap - curR, inc);
      if (previewOnly) return { ok: true, kind: 'mag_topup', added: add, consumedAll: add >= inc };
      const am = GameData.AMMO_TIERS && GameData.AMMO_TIERS[incomingItem.gearId];
      targetItem.ammoId = incomingItem.gearId;
      targetItem.loadedAmmoId = incomingItem.gearId;
      targetItem.loadedAmmoName = am ? am.name : '';
      targetItem.rounds = curR + add;
      targetItem.loadedRounds = curR + add;
      targetItem.ammoCount = curR + add;
      targetItem.maxRounds = cap;
      if (inc - add > 0) {
        if (GameData.setAmmoCount) GameData.setAmmoCount(incomingItem, inc - add);
        else incomingItem.ammoCount = inc - add;
        return { ok: true, kind: 'mag_topup', added: add, consumedAll: false };
      }
      return { ok: true, kind: 'mag_topup', added: add, consumedAll: true };
    }
    return { ok: false };
  }

  function rigSize(s) {
    s = s || get();
    const rg = s.equippedRig && GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[s.equippedRig];
    return rg ? { cols: rg.cols, rows: rg.rows } : { cols: 0, rows: 0 };
  }

  // 戰術胸掛容器整理：原地保留物件參考（防拖曳複製），未裝備或換小胸掛時安全退回倉庫（絕不吞物）
  function settleRig(s) {
    s = s || get();
    if (!Array.isArray(s.rigItems)) s.rigItems = [];
    if (!s.rigItems.length) return 0;
    const { cols, rows } = rigSize(s);
    if (cols <= 0 || rows <= 0) {
      const moved = s.rigItems.length;
      s.rigItems.forEach(it => {
        if (!it) return;
        delete it.gx; delete it.gy;
        s.stash.push(it);
      });
      s.rigItems = [];
      return moved;
    }
    const pockets = rigPockets(s);
    const occ = Array.from({ length: rows }, () => Array(cols).fill(false));
    const mark = (gx, gy, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) occ[gy + y][gx + x] = true;
    };
    const fitsAt = (gx, gy, w, h) => {
      if (!Number.isInteger(gx) || !Number.isInteger(gy) || gx < 0 || gy < 0 || gx + w > cols || gy + h > rows) return false;
      if (!pocketSpanValid(pockets, gx, gy, w, h)) return false;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (occ[gy + y][gx + x]) return false;
      return true;
    };
    const seenUids = new Set();
    const kept = [], needRepack = [], rejected = [];
    s.rigItems.forEach(it => {
      if (!it || typeof it !== 'object') return;
      ensureItemUid(it, 'rg_', seenUids);
      if (GameData.canItemGoInRig && !GameData.canItemGoInRig(it)) {
        rejected.push(it);
        return;
      }
      const w = Math.max(1, it.w || 1), h = Math.max(1, it.h || 1);
      it.w = w; it.h = h; it.rotated = !!it.rotated;
      if (fitsAt(it.gx, it.gy, w, h)) {
        mark(it.gx, it.gy, w, h);
        kept.push(it);
      } else {
        needRepack.push(it);
      }
    });
    needRepack.forEach(it => {
      let placedPos = null;
      const tryDims = [[it.w, it.h, !!it.rotated]];
      if (it.w !== it.h) tryDims.push([it.h, it.w, !it.rotated]);
      for (const [tw, th, trot] of tryDims) {
        for (let r = 0; r <= rows - th && !placedPos; r++) {
          for (let c = 0; c <= cols - tw; c++) {
            if (fitsAt(c, r, tw, th)) {
              mark(c, r, tw, th);
              placedPos = { gx: c, gy: r, w: tw, h: th, rotated: trot };
              break;
            }
          }
        }
        if (placedPos) break;
      }
      if (placedPos) {
        it.gx = placedPos.gx; it.gy = placedPos.gy; it.w = placedPos.w; it.h = placedPos.h; it.rotated = placedPos.rotated;
        kept.push(it);
      } else {
        rejected.push(it);
      }
    });
    rejected.forEach(it => {
      delete it.gx; delete it.gy;
      s.stash.push(it);
    });
    s.rigItems = kept;
    return rejected.length;
  }

  function canPlaceInRigAt(item, gx, gy, ignoreItem = null) {
    const s = get();
    const { cols, rows } = rigSize(s);
    if (cols <= 0 || rows <= 0 || !item) return false;
    if (GameData.canItemGoInRig && !GameData.canItemGoInRig(item)) return false;
    const w = Math.max(1, item.w || 1), h = Math.max(1, item.h || 1);
    if (!Number.isInteger(gx) || !Number.isInteger(gy) || gx < 0 || gy < 0 || gx + w > cols || gy + h > rows) return false;
    if (!pocketSpanValid(rigPockets(s), gx, gy, w, h)) return false;
    for (const ex of (s.rigItems || [])) {
      if (!ex || ex === ignoreItem || (ignoreItem && ignoreItem.uid && ex.uid === ignoreItem.uid)) continue;
      const ew = Math.max(1, ex.w || 1), eh = Math.max(1, ex.h || 1);
      if (gx < ex.gx + ew && gx + w > ex.gx && gy < ex.gy + eh && gy + h > ex.gy) return false;
    }
    return true;
  }

  function placeItemInRigAt(item, gx, gy, ignoreItem = null) {
    const s = get();
    if (!Array.isArray(s.rigItems)) s.rigItems = [];
    if (ignoreItem) ensureItemUid(ignoreItem, 'rg_');
    settleRig(s);
    if (!canPlaceInRigAt(item, gx, gy, ignoreItem)) return false;
    if (ignoreItem) {
      const idx = findItemIdxByRefOrUid(s.rigItems, ignoreItem);
      if (idx < 0) return false;
      s.rigItems.splice(idx, 1);
    }
    const w = Math.max(1, item.w || 1), h = Math.max(1, item.h || 1);
    const usedUids = new Set(s.rigItems.map(x => x && x.uid).filter(Boolean));
    const placed = { ...item, gx, gy, w, h, rotated: !!item.rotated };
    delete placed.stashGx; delete placed.stashGy; delete placed._stashGx; delete placed._stashGy;
    ensureItemUid(placed, 'rg_', usedUids);
    s.rigItems.push(placed);
    return placed;
  }

  function findFirstRigSlot(item) {
    const s = get();
    const { cols, rows } = rigSize(s);
    if (cols <= 0 || rows <= 0 || !item) return null;
    if (GameData.canItemGoInRig && !GameData.canItemGoInRig(item)) return null;
    const w = Math.max(1, item.w || 1), h = Math.max(1, item.h || 1);
    const dims = [[w, h]];
    if (w !== h) dims.push([h, w]);
    for (const [tw, th] of dims) {
      const probe = { ...item, w: tw, h: th };
      for (let r = 0; r <= rows - th; r++) {
        for (let c = 0; c <= cols - tw; c++) {
          if (canPlaceInRigAt(probe, c, r)) return { gx: c, gy: r, w: tw, h: th };
        }
      }
    }
    return null;
  }

  function autoPlaceItemInRig(item) {
    const s = get();
    if (!s.equippedRig || !(GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[s.equippedRig])) {
      return { ok: false, reason: 'no_rig' };
    }
    if (GameData.canItemGoInRig && !GameData.canItemGoInRig(item)) {
      return { ok: false, reason: 'invalid_type' };
    }
    const slot = findFirstRigSlot(item);
    if (!slot) return { ok: false, reason: 'rig_full' };
    const placed = placeItemInRigAt({ ...item, w: slot.w, h: slot.h }, slot.gx, slot.gy);
    return placed ? { ok: true, item: placed, gx: slot.gx, gy: slot.gy } : { ok: false, reason: 'rig_full' };
  }

  function removeItemFromRig(uidOrIdx) {
    const s = get();
    if (!Array.isArray(s.rigItems)) return null;
    let idx = -1;
    if (typeof uidOrIdx === 'number') idx = uidOrIdx;
    else idx = s.rigItems.findIndex(it => it && it.uid === uidOrIdx);
    if (idx < 0 || idx >= s.rigItems.length) return null;
    const removed = s.rigItems.splice(idx, 1)[0];
    if (removed) {
      delete removed.gx;
      delete removed.gy;
    }
    return removed;
  }

  // 購物籃買彈匣報價（零副作用，供裝彈確認彈窗預覽；未配主武器時以標準 30 發步槍口徑為基準，確保隨時買彈匣皆可詢問裝彈）
  function quoteMagCartPurchase(magId, ammoId) {
    const s = get();
    const mag = GameData.MAGAZINES && GameData.MAGAZINES[magId];
    if (!mag) return null;
    const hasWeapon = !!(s.equippedWeapon && GameData.WEAPONS && GameData.WEAPONS[s.equippedWeapon]);
    const weapon = hasWeapon ? GameData.WEAPONS[s.equippedWeapon] : null;
    const caliber = GameData.getWeaponCaliber ? GameData.getWeaponCaliber(s.equippedWeapon) : '5.56×45mm 通用标准口径';
    const needRounds = GameData.getMagCapacityForWeapon
      ? GameData.getMagCapacityForWeapon(magId, hasWeapon ? s.equippedWeapon : '', hasWeapon ? getWeaponMods(s.equippedWeapon) : {})
      : Math.max(1, Math.round(30 * (mag.magMult || 1)));
    let defaultAmmo = (s.equippedAmmo && GameData.AMMO_TIERS && GameData.AMMO_TIERS[s.equippedAmmo]) ? s.equippedAmmo : '';
    if (!defaultAmmo && GameData.AMMO_TIERS) {
      const stocked = Object.keys(GameData.AMMO_TIERS).find(k => ((s.ammoStock && s.ammoStock[k]) || 0) > 0);
      defaultAmmo = stocked || 'ammo_lv1';
    }
    const effAmmoId = (ammoId && GameData.AMMO_TIERS && GameData.AMMO_TIERS[ammoId]) ? ammoId : (defaultAmmo || 'ammo_lv1');
    const ammoCfg = GameData.AMMO_TIERS && GameData.AMMO_TIERS[effAmmoId];
    const poolStock = Math.max(0, (s.ammoStock && s.ammoStock[effAmmoId]) || 0);
    const stashBoxesStock = (s.stash || []).reduce((sum, it) => (it && it.gearType === 'ammo' && it.gearId === effAmmoId) ? sum + Math.max(0, Number(it.ammoCount || it.ammoAmt) || 0) : sum, 0);
    const stockAvail = poolStock + stashBoxesStock;
    const useStock = Math.min(stockAvail, needRounds);
    const shortfall = Math.max(0, needRounds - useStock);
    const packSize = (ammoCfg && ammoCfg.packSize) || 60;
    const boxesToBuy = shortfall > 0 ? Math.ceil(shortfall / packSize) : 0;
    const extraToStock = boxesToBuy * packSize - shortfall;
    const ammoCost = ammoCfg ? boxesToBuy * ammoCfg.price : 0;
    const magCost = mag.price || 3500;
    const totalWithAmmo = magCost + ammoCost;
    const creditsBefore = s.credits || 0;
    const hasRig = !!(s.equippedRig && GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[s.equippedRig]);
    const rigCfg = hasRig ? GameData.TACTICAL_RIGS[s.equippedRig] : null;
    const rigSlot = hasRig ? findFirstRigSlot({ gearType: 'magazine', gearId: mag.id, w: mag.w || 1, h: mag.h || 2 }) : null;
    return {
      mag,
      hasWeapon,
      weaponName: weapon ? weapon.name : '通用制式步枪基准',
      caliber,
      needRounds,
      ammoCfg,
      ammoId: effAmmoId,
      poolStock,
      stashBoxesStock,
      stockAvail,
      useStock,
      shortfall,
      packSize,
      boxesToBuy,
      extraToStock,
      magCost,
      ammoCost,
      totalWithAmmo,
      creditsBefore,
      creditsAfterWithAmmo: creditsBefore - totalWithAmmo,
      creditsAfterEmpty: creditsBefore - magCost,
      canAffordWithAmmo: creditsBefore >= totalWithAmmo,
      canAffordEmpty: creditsBefore >= magCost,
      hasRig,
      rigName: rigCfg ? rigCfg.name : '',
      rigSlot
    };
  }

  // 購物籃買彈匣原子交易：先檢查餘額與落點（胸掛 → 倉庫），全部成立才一次性扣款／扣彈／入格／存檔
  function purchaseMagFromCart({ magId, loadAmmo = true, ammoId = '' } = {}) {
    const s = get();
    const q = quoteMagCartPurchase(magId, ammoId);
    if (!q) return { ok: false, reason: 'invalid_mag' };
    const doLoad = !!(loadAmmo && q.ammoCfg && q.needRounds > 0);
    const totalCost = doLoad ? q.totalWithAmmo : q.magCost;
    if ((s.credits || 0) < totalCost) {
      return { ok: false, reason: 'insufficient_credits', shortage: totalCost - (s.credits || 0), totalCost };
    }
    const magItem = GameData.makeLoadedMagItem(
      q.mag.id,
      doLoad ? q.ammoId : '',
      doLoad ? q.needRounds : 0,
      q.needRounds,
      { caliber: q.caliber }
    );
    const hasRig = !!(s.equippedRig && GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[s.equippedRig]);
    let destination = '';
    let fallbackReason = '';
    let rigSlot = null;
    if (hasRig) {
      rigSlot = findFirstRigSlot(magItem);
      if (rigSlot) {
        destination = 'rig';
      } else if (canFitInStash(magItem)) {
        destination = 'stash';
        fallbackReason = 'rig_full';
      } else {
        return { ok: false, reason: 'both_full', w: magItem.w, h: magItem.h };
      }
    } else {
      if (canFitInStash(magItem)) {
        destination = 'stash';
        fallbackReason = 'no_rig';
      } else {
        return { ok: false, reason: 'both_full', w: magItem.w, h: magItem.h };
      }
    }
    // 全部前置條件成立 → 一次性原子扣款、扣彈（優先扣 ammoStock，再扣 stash 散裝彈藥盒）、放置與存檔
    s.credits = (s.credits || 0) - totalCost;
    if (doLoad) {
      if (!s.ammoStock) s.ammoStock = {};
      let remDeduct = q.useStock;
      const fromPool = Math.min(q.poolStock, remDeduct);
      s.ammoStock[q.ammoId] = Math.max(0, q.poolStock - fromPool);
      remDeduct -= fromPool;
      if (remDeduct > 0 && Array.isArray(s.stash)) {
        s.stash = s.stash.filter(it => {
          if (remDeduct <= 0 || !it || it.gearType !== 'ammo' || it.gearId !== q.ammoId) return true;
          const curCnt = Math.max(0, Number(it.ammoCount || it.ammoAmt) || 0);
          const take = Math.min(curCnt, remDeduct);
          remDeduct -= take;
          const left = curCnt - take;
          if (left > 0 && GameData.setAmmoCount) {
            GameData.setAmmoCount(it, left);
            return true;
          }
          return left > 0;
        });
      }
      if (q.extraToStock > 0) {
        addAmmoToStashOnSave(s, q.ammoId, q.extraToStock, { equip: !s.equippedAmmo });
      }
      if (!s.equippedAmmo) s.equippedAmmo = q.ammoId;
    }
    let placedItem = magItem;
    if (destination === 'rig' && rigSlot) {
      placedItem = placeItemInRigAt({ ...magItem, w: rigSlot.w, h: rigSlot.h }, rigSlot.gx, rigSlot.gy) || magItem;
    } else {
      addItemToStash(magItem);
    }
    save();
    return {
      ok: true,
      destination,
      fallbackReason,
      item: placedItem,
      loaded: doLoad,
      caliber: q.caliber,
      roundsLoaded: doLoad ? q.needRounds : 0,
      ammoName: (doLoad && q.ammoCfg) ? q.ammoCfg.name : '',
      totalCost,
      magCost: q.magCost,
      ammoCost: doLoad ? q.ammoCost : 0,
      boxesToBuy: doLoad ? q.boxesToBuy : 0,
      extraToStock: doLoad ? q.extraToStock : 0,
      useStock: doLoad ? q.useStock : 0,
      w: magItem.w,
      h: magItem.h
    };
  }

  function mergeAmmoVault(s) {
    Object.entries(s.ammoVault || {}).forEach(([id, n]) => {
      if (n > 0) s.ammoStock[id] = (s.ammoStock[id] || 0) + n;
    });
    s.ammoVault = {};
  }

  function countMountedParts(s) {
    const out = {};
    const add = mods => Object.entries(mods || {}).forEach(([slot, id]) => {
      if (GameData.getAttachment(slot, id)) out[slot + ':' + id] = (out[slot + ':' + id] || 0) + 1;
    });
    Object.values(s.weaponMods || {}).forEach(add);
    [].concat(s.stash || [], s.backpackItems || []).forEach(it => { if (it && it.gearType === 'weapon') add(it.mods); });
    return out;
  }

  function countAttachment(slot, id) {
    return (get().stash || []).filter(it => it && it.gearType === 'attachment' && it.gearId === id && (it.attSlot || slot) === slot).length;
  }

  function addAttachment(slot, id, extra) {
    const it = GameData.makeAttachmentItem(slot, id, extra);
    if (it) get().stash.push(it);
    return !!it;
  }

  // 從倉庫取出一件配件（優先用不可出售的舊版配件）
  function takeAttachment(slot, id) {
    const s = get();
    const match = it => it && it.gearType === 'attachment' && it.gearId === id && (it.attSlot || slot) === slot;
    let i = s.stash.findIndex(it => match(it) && it.bound);
    if (i < 0) i = s.stash.findIndex(match);
    if (i < 0) return false;
    const it = s.stash.splice(i, 1)[0];
    if (it.bound) s.boundParts[slot + ':' + id] = (s.boundParts[slot + ':' + id] || 0) + 1;
    return true;
  }

  function returnPart(slot, id) {
    const s = get(), key = slot + ':' + id;
    const bound = (s.boundParts[key] || 0) > 0;
    if (addAttachment(slot, id, bound ? { bound: true, value: 0 } : {}) && bound) s.boundParts[key]--;
  }

  // 把一組改裝上的所有配件拆回倉庫，並把該組清空
  function detachMods(mods) {
    let n = 0;
    Object.keys(mods || {}).forEach(slot => {
      if (GameData.getAttachment(slot, mods[slot])) { returnPart(slot, mods[slot]); n++; }
      mods[slot] = 'none';
    });
    return n;
  }

  // 裝卸配件。target：槍械 id（身上／改槍台）或倉庫裡的槍械物品；modId='none' 為拆下。
  // 倉庫沒有該配件時需 opts.buy 才會扣款購入，否則回傳 reason:'missing' 與價格
  function setMod(target, slot, modId, opts = {}) {
    const s = get();
    const mods = typeof target === 'string' ? getWeaponMods(target)
      : (target.mods = { ...GameData.emptyMods(), ...(target.mods || {}) });
    const next = modId || 'none', cur = mods[slot] || 'none';
    if (cur === next) return { ok: true, cost: 0 };
    let cost = 0;
    if (next !== 'none') {
      const att = GameData.getAttachment(slot, next);
      if (!att) return { ok: false, reason: 'invalid' };
      if (!takeAttachment(slot, next)) {
        if (!opts.buy) return { ok: false, reason: 'missing', price: att.price };
        if ((s.credits || 0) < att.price) return { ok: false, reason: 'credits', price: att.price };
        cost = att.price;
        s.credits -= cost;
      }
    }
    if (GameData.getAttachment(slot, cur)) returnPart(slot, cur);
    mods[slot] = next;
    save();
    return { ok: true, cost };
  }

  function buyAttachment(slot, id) {
    const s = get(), att = GameData.getAttachment(slot, id);
    if (!att) return { ok: false, reason: 'invalid' };
    if ((s.credits || 0) < att.price) return { ok: false, reason: 'credits', price: att.price };
    s.credits -= att.price;
    addAttachment(slot, id);
    save();
    return { ok: true, cost: att.price };
  }

  // 一次計算套用整組改裝還缺哪些配件與總價（改槍預設結帳用）
  function quoteMods(weaponId, mods) {
    const cur = getWeaponMods(weaponId);
    const missing = GameData.MOD_SLOTS
      .filter(slot => GameData.getAttachment(slot, (mods || {})[slot]) && cur[slot] !== mods[slot] && !countAttachment(slot, mods[slot]))
      .map(slot => ({ slot, id: mods[slot], name: GameData.getAttachment(slot, mods[slot]).name, price: GameData.getAttachment(slot, mods[slot]).price }));
    return { missing, cost: missing.reduce((n, m) => n + m.price, 0) };
  }

  function makeWeaponStashItem(wid) {
    const s = get();
    const cfg = GameData.WEAPONS && GameData.WEAPONS[wid];
    if (!cfg) return null;
    const price = cfg.price || 3000;
    return {
      id: 'gear_' + wid,
      name: cfg.name,
      icon: '🔫',
      ...getItemGridSize('weapon', wid),
      value: Math.round(price * 0.65),
      rarity: (cfg.lv >= 4 || price >= 20000) ? 'gold' : ((cfg.lv >= 3 || price >= 10000) ? 'epic' : 'rare'),
      gearType: 'weapon',
      gearId: wid,
      firVerified: true,
      mods: GameData.emptyMods(),
      skinId: (s.weaponSkins && s.weaponSkins[wid]) || 'default'
    };
  }

  // 改槍台原子報價：支援「改現有槍（身上/倉庫）」與「買全新改裝槍」
  function quoteGunsmithBuild(weaponId, targetMods = {}, opts = {}) {
    const cfg = GameData.WEAPONS && GameData.WEAPONS[weaponId];
    if (!cfg) return null;
    const s = get();
    const mode = opts.mode || 'auto'; // 'auto' | 'buy_new' | 'mods_only'
    const want = GameData.emptyMods();
    GameData.MOD_SLOTS.forEach(slot => {
      const mid = (targetMods && targetMods[slot]) || 'none';
      want[slot] = GameData.getAttachment(slot, mid) ? mid : 'none';
    });

    let weaponSource = 'buy'; // 'equipped' | 'stash' | 'buy'
    let weaponPrice = 0;
    let stashWeaponItem = null;
    let baseMods = GameData.emptyMods();

    if (mode === 'mods_only') {
      weaponSource = 'equipped';
      weaponPrice = 0;
      baseMods = { ...GameData.emptyMods(), ...getWeaponMods(weaponId) };
    } else if (mode !== 'buy_new' && s.equippedWeapon === weaponId) {
      weaponSource = 'equipped';
      weaponPrice = 0;
      baseMods = { ...GameData.emptyMods(), ...getWeaponMods(weaponId) };
    } else if (mode !== 'buy_new') {
      const matchCount = it => GameData.MOD_SLOTS.filter(sl => ((it.mods || {})[sl] || 'none') === want[sl] && want[sl] !== 'none').length;
      const candidates = (s.stash || []).filter(it => it && it.gearType === 'weapon' && it.gearId === weaponId);
      if (candidates.length) {
        candidates.sort((a, b) => matchCount(b) - matchCount(a));
        stashWeaponItem = candidates[0];
        weaponSource = 'stash';
        weaponPrice = 0;
        const bench = getWeaponMods(weaponId);
        baseMods = { ...GameData.emptyMods(), ...(stashWeaponItem.mods || {}) };
        GameData.MOD_SLOTS.forEach(sl => {
          if (GameData.getAttachment(sl, bench[sl])) baseMods[sl] = bench[sl];
        });
      } else {
        weaponSource = 'buy';
        weaponPrice = cfg.price || 3000;
        baseMods = { ...GameData.emptyMods(), ...getWeaponMods(weaponId) };
      }
    } else {
      weaponSource = 'buy';
      weaponPrice = cfg.price || 3000;
      baseMods = GameData.emptyMods();
    }

    const parts = [];
    const missingParts = [];
    const stashParts = [];
    GameData.MOD_SLOTS.forEach(slot => {
      const nextId = want[slot] || 'none';
      const curId = baseMods[slot] || 'none';
      if (nextId === 'none') {
        if (curId !== 'none' && GameData.getAttachment(slot, curId)) {
          const curAtt = GameData.getAttachment(slot, curId);
          parts.push({ slot, id: 'none', name: curAtt.name, status: 'remove', price: 0 });
        }
        return;
      }
      const att = GameData.getAttachment(slot, nextId);
      if (!att) return;
      if (curId === nextId) {
        parts.push({ slot, id: nextId, name: att.name, status: 'equipped', price: 0 });
      } else if (countAttachment(slot, nextId) > 0) {
        const entry = { slot, id: nextId, name: att.name, status: 'stash', price: 0 };
        parts.push(entry);
        stashParts.push(entry);
      } else {
        const entry = { slot, id: nextId, name: att.name, status: 'buy', price: att.price || 0 };
        parts.push(entry);
        missingParts.push(entry);
      }
    });

    const modsCost = missingParts.reduce((sum, p) => sum + (p.price || 0), 0);
    const totalCost = weaponPrice + modsCost;
    const modsChanged = GameData.MOD_SLOTS.some(sl => (want[sl] || 'none') !== (baseMods[sl] || 'none'));
    const hasChanges = (mode === 'mods_only') ? modsChanged : (weaponSource !== 'equipped' || modsChanged);

    return {
      weaponId,
      weaponName: cfg.name,
      weaponSource,
      weaponPrice,
      stashWeaponItem,
      wantMods: want,
      baseMods,
      parts,
      missingParts,
      stashParts,
      modsCost,
      totalCost,
      hasChanges
    };
  }

  // 改槍台一鍵原子結帳：支援直接裝配身上（equip）或買全新改裝槍放入倉庫（stash）
  function purchaseGunsmithBuild(weaponId, targetMods = {}, opts = {}) {
    const destination = opts.destination === 'stash' ? 'stash' : 'equip';
    const mode = destination === 'stash' ? 'buy_new' : (opts.mode || 'auto');
    const quote = quoteGunsmithBuild(weaponId, targetMods, { mode });
    if (!quote) return { ok: false, reason: 'invalid' };
    const s = get();
    if (!Array.isArray(s.ownedWeapons)) s.ownedWeapons = [];
    if ((s.credits || 0) < quote.totalCost) {
      return { ok: false, reason: 'credits', cost: quote.totalCost, have: s.credits || 0 };
    }

    if (destination === 'stash') {
      if (!canFitInStash(getItemGridSize('weapon', weaponId))) {
        return { ok: false, reason: 'stash_full' };
      }
      const newItem = makeWeaponStashItem(weaponId);
      if (!newItem) return { ok: false, reason: 'invalid' };
      s.credits = (s.credits || 0) - quote.weaponPrice;
      let spent = quote.weaponPrice;
      GameData.MOD_SLOTS.forEach(slot => {
        const res = setMod(newItem, slot, quote.wantMods[slot], { buy: true });
        if (res && res.ok) spent += res.cost || 0;
      });
      addItemToStash(newItem);
      if (!s.ownedWeapons.includes(weaponId)) s.ownedWeapons.push(weaponId);
      save();
      return { ok: true, destination: 'stash', spent, weaponName: quote.weaponName, weaponSource: 'buy', item: newItem };
    }

    // destination === 'equip'
    const needsUnequipCurrent = mode !== 'mods_only' && s.equippedWeapon && (s.equippedWeapon !== weaponId || mode === 'buy_new');
    if (needsUnequipCurrent && quote.weaponSource === 'buy') {
      if (!canFitInStash(getItemGridSize('weapon', s.equippedWeapon))) {
        return { ok: false, reason: 'stash_full' };
      }
    }

    let spent = 0;
    if (quote.weaponSource === 'buy') {
      if (needsUnequipCurrent) {
        if (!unequipToStash('weapon')) return { ok: false, reason: 'stash_full' };
      }
      if (mode === 'buy_new') {
        detachMods(getWeaponMods(weaponId));
      }
      s.credits = (s.credits || 0) - quote.weaponPrice;
      spent += quote.weaponPrice;
      wearGear('weapon', {
        gearId: weaponId,
        mods: GameData.emptyMods(),
        skinId: (s.weaponSkins && s.weaponSkins[weaponId]) || 'default'
      });
      if (!s.ownedWeapons.includes(weaponId)) s.ownedWeapons.push(weaponId);
    } else if (quote.weaponSource === 'stash' && quote.stashWeaponItem) {
      const idx = s.stash.indexOf(quote.stashWeaponItem);
      if (idx >= 0) s.stash.splice(idx, 1);
      if (needsUnequipCurrent && !unequipToStash('weapon')) {
        if (idx >= 0) s.stash.splice(idx, 0, quote.stashWeaponItem);
        return { ok: false, reason: 'stash_full' };
      }
      wearGear('weapon', quote.stashWeaponItem);
      if (!s.ownedWeapons.includes(weaponId)) s.ownedWeapons.push(weaponId);
    } else if (s.equippedWeapon === weaponId && !s.ownedWeapons.includes(weaponId)) {
      s.ownedWeapons.push(weaponId);
    }

    GameData.MOD_SLOTS.forEach(slot => {
      const res = setMod(weaponId, slot, quote.wantMods[slot], { buy: true });
      if (res && res.ok) spent += res.cost || 0;
    });
    save();
    return { ok: true, destination: 'equip', spent, weaponName: quote.weaponName, weaponSource: quote.weaponSource };
  }

  const GEAR_FIELDS = { weapon: 'equippedWeapon', magazine: 'equippedMag', helmet: 'equippedHelmet', armor: 'equippedArmor', backpack: 'equippedBackpack', rig: 'equippedRig' };
  const GEAR_ICONS = { weapon: '🔫', magazine: '📦', helmet: '⛑️', armor: '🛡️', backpack: '🎒', rig: '🦺' };
  const gearTable = type => ({ weapon: GameData.WEAPONS, magazine: GameData.MAGAZINES, helmet: GameData.HELMETS, armor: GameData.ARMORS, backpack: GameData.BACKPACKS, rig: GameData.TACTICAL_RIGS })[type];

  function unequipToStash(type, keepRigContents = false) {
    const s = get(), field = GEAR_FIELDS[type], id = field && s[field];
    if (!id) return true;
    s[field] = '';
    if (type === 'rig' && !keepRigContents) {
      settleRig(s);
    } else if (type === 'backpack' && !keepRigContents) {
      settleBackpack(s);
    }
    const tbl = gearTable(type);
    const cfg = tbl && tbl[id];
    if (!cfg) return true;
    const price = cfg.price || 3000;
    const item = {
      id: 'gear_' + id, name: cfg.name, icon: GEAR_ICONS[type], ...getItemGridSize(type, id),
      value: Math.round(price * 0.65),
      rarity: cfg.rarity || ((cfg.lv >= 4 || price >= 20000) ? 'gold' : ((cfg.lv >= 3 || price >= 10000) ? 'epic' : 'rare')),
      gearType: type, gearId: id, firVerified: true
    };
    if (type === 'weapon') {
      item.mods = { ...GameData.emptyMods(), ...getWeaponMods(id) };
      item.skinId = (s.weaponSkins && s.weaponSkins[id]) || 'default';
      s.weaponMods[id] = GameData.emptyMods();
    }
    return addItemToStash(item);
  }

  // 穿上一件已離開倉庫的裝備；換胸掛／背包時自動保留合法座標物品，溢出者安全退回倉庫
  function wearGear(type, item) {
    const s = get();
    unequipToStash(type, type === 'rig' || type === 'backpack');
    s[GEAR_FIELDS[type]] = item.gearId;
    if (type === 'rig') {
      if (!Array.isArray(s.ownedRigs)) s.ownedRigs = [];
      if (!s.ownedRigs.includes(item.gearId)) s.ownedRigs.push(item.gearId);
      settleRig(s);
      return;
    }
    if (type === 'backpack') {
      if (!Array.isArray(s.ownedBackpacks)) s.ownedBackpacks = [];
      if (!s.ownedBackpacks.includes(item.gearId)) s.ownedBackpacks.push(item.gearId);
      settleBackpack(s);
      return;
    }
    if (type !== 'weapon') return;
    const bench = getWeaponMods(item.gearId);
    const own = { ...GameData.emptyMods(), ...(item.mods || {}) };
    GameData.MOD_SLOTS.forEach(slot => {
      if (!GameData.getAttachment(slot, bench[slot])) return;
      if (GameData.getAttachment(slot, own[slot])) returnPart(slot, own[slot]);
      own[slot] = bench[slot];
    });
    s.weaponMods[item.gearId] = own;
    if (item.skinId && GameData.SKINS[item.skinId]) s.weaponSkins[item.gearId] = item.skinId;
  }

  // 目前配置實際會帶多少彈入場：槍內一匣＋胸掛內彈匣載彈＋胸掛備彈（同時受槍械備彈上限與胸掛格數限制）
  function getRaidAmmoPlan() {
    const s = get();
    const stock = countStashAmmo(s.equippedAmmo, s) + ((s.ammoVault || {})[s.equippedAmmo] || 0);
    const base = GameData.WEAPONS[s.equippedWeapon];
    const mag = GameData.MAGAZINES[s.equippedMag];
    let loaded = 0, reserveCap = 0;
    if (base) {
      const w = GameData.getModifiedWeapon(base.id, getWeaponMods(base.id));
      loaded = Math.min(stock, Math.max(1, Math.round(w.magSize * (mag ? mag.magMult : 1))));
      reserveCap = w.reserve + (mag ? Math.round(w.magSize * mag.extraMags) : 0);
    }
    const rigItems = Array.isArray(s.rigItems) ? s.rigItems : [];
    const rigMagRounds = rigItems.reduce((sum, it) => sum + (it && it.gearType === 'magazine' ? Math.max(0, Number(it.rounds ?? it.loadedRounds ?? it.ammoCount) || 0) : 0), 0);
    const rigLooseAmmo = rigItems.reduce((sum, it) => sum + (it && it.gearType === 'ammo' ? Math.max(0, Number(it.ammoCount ?? it.ammoAmt) || 0) : 0), 0);
    const rigUsedCells = rigItems.reduce((sum, it) => sum + (it ? Math.max(1, (it.w || 1) * (it.h || 1)) : 0), 0);
    const rig = GameData.planRig(s.equippedMag, s.equippedAmmo, Math.min(Math.max(0, stock - loaded), Math.max(0, reserveCap - rigMagRounds - rigLooseAmmo)), s.equippedRig || undefined);
    const stockCarry = loaded + rig.rounds;
    return {
      ...rig,
      equippedRig: s.equippedRig || '',
      rigItems,
      rigUsedCells,
      rigMagRounds,
      rigLooseAmmo,
      stock,
      loaded,
      reserveCap,
      stockCarry,
      carry: stockCarry + rigMagRounds + rigLooseAmmo,
      stay: Math.max(0, stock - stockCarry)
    };
  }

  // 出擊前：先把彈藥實體化進倉庫、退回背包與胸掛溢出物、留存整裝快照、只扣除本次攜帶發數進局（其餘穩留倉庫格子，陣亡不損失）
  function prepareRaid() {
    const s = get();
    materializeAmmoStockToStash(s);
    const movedItems = settleBackpack(s) + settleRig(s);
    if (!s.equippedAmmo && GameData.AMMO_TIERS) {
      const avail = Object.values(GameData.AMMO_TIERS)
        .filter(a => countStashAmmo(a.id, s) > 0)
        .sort((a, b) => (b.lv || 0) - (a.lv || 0));
      if (avail.length) s.equippedAmmo = avail[0].id;
    }
    if (s.equippedWeapon) s.lastRaidKit = captureKit('上次出击配置');
    const plan = getRaidAmmoPlan();
    if (s.equippedAmmo) {
      if (!s.ammoStock) s.ammoStock = {};
      if (plan.stockCarry > 0) {
        s.ammoStock[s.equippedAmmo] = takeAmmoFromStash(s.equippedAmmo, plan.stockCarry, s);
      } else {
        s.ammoStock[s.equippedAmmo] = 0;
      }
      s.ammoVault = {};
    }
    save();
    return { movedItems, plan };
  }

  // 戰局結算身上裝備。entry＝入場帶走的 { weaponId, ammoId, rounds }，一律先扣除，再依結果寫回實際帶出的部分；
  // partsOut＝局內從槍上拆下的舊版綁定配件鍵值（拆下後由物品自身的 bound 標記接手）
  function settleRaidLoadout({ success, entry = {}, weaponId = '', mods, magId = '', ammoId = '', rounds = 0, partsOut = [] }) {
    const s = get();
    partsOut.forEach(k => { s.boundParts[k] = Math.max(0, (s.boundParts[k] || 0) - 1); });
    if (entry.ammoId) s.ammoStock[entry.ammoId] = Math.max(0, (s.ammoStock[entry.ammoId] || 0) - (entry.rounds || 0));
    if (entry.weaponId) s.weaponMods[entry.weaponId] = GameData.emptyMods();
    if (!success) {
      s.equippedMag = '';
      s.equippedAmmo = '';
      s.equippedRig = '';
      s.rigItems = [];
      s.backpackItems = [];
      return;
    }
    s.equippedMag = magId;
    if (ammoId && rounds > 0) {
      addAmmoToStashOnSave(s, ammoId, rounds, { forceEquip: true });
    }
    if (weaponId) {
      detachMods(getWeaponMods(weaponId)); // 改槍台上替同款槍預裝的配件退回倉庫，不被覆蓋
      s.weaponMods[weaponId] = { ...GameData.emptyMods(), ...mods };
    }
  }

  // 排位分可以降到 0，不能把 0 当成没有记录
  function rankOf(key, save = get()) {
    const map = (save.stats && save.stats.rankByMode) || {};
    const v = Number(map[key] ?? (key === 'extraction' ? save.stats && save.stats.rankPoints : null) ?? 100);
    return Number.isFinite(v) ? Math.max(0, v) : 100;
  }

  // 前三局突袭各记一笔，后台据此统计新玩家的撤离率。要在 career.raids 加一之前调用
  function noteNoviceRaid(ok, extra = {}) {
    const s = get(), n = (s.career && s.career.raids) || 0;
    if (n >= 3) return;
    if (!Array.isArray(s.noviceLog)) s.noviceLog = [];
    s.noviceLog[n] = { ok: !!ok, ...extra };
  }

  // 阵亡：身上的枪、头盔、护甲、背包、胸挂全部失去
  function dropWornGear() {
    const s = get();
    [['equippedWeapon', 'ownedWeapons'], ['equippedHelmet', 'ownedHelmets'], ['equippedArmor', 'ownedArmors'],
      ['equippedBackpack', 'ownedBackpacks'], ['equippedRig', 'ownedRigs']].forEach(([worn, owned]) => {
      if (s[worn]) s[owned] = (s[owned] || []).filter(id => id !== s[worn]);
      s[worn] = '';
    });
    s.rigItems = [];
  }

  // ---------- 进行中的突袭 ----------
  // 开局写进存档，正常结算时清掉。刷新、关网页或断电后，下次打开按这份记录补上阵亡结算。
  const RAID_BEAT_KEY = 'sz_raid_beat', RAID_TAB_KEY = 'sz_raid_tab', RAID_MAX_MS = 12 * 60000;
  function beatRaid(id) {
    try { localStorage.setItem(RAID_BEAT_KEY, id + ':' + Date.now()); } catch { }
  }
  function openRaid(info) {
    const s = get();
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    s.openRaid = { id, at: Date.now(), live: false, safe: [], ...info };
    try { sessionStorage.setItem(RAID_TAB_KEY, id); } catch { }
    beatRaid(id);
    save();
    return id;
  }
  // live＝过了可以无损离开的开场时间；safe＝安全箱当下的内容
  function touchRaid(id, patch) {
    const r = get().openRaid;
    if (!r || r.id !== id) return;
    beatRaid(id);
    if (patch) { Object.assign(r, patch); save(); }
  }
  function closeRaid() {
    delete get().openRaid;
    try { localStorage.removeItem(RAID_BEAT_KEY); sessionStorage.removeItem(RAID_TAB_KEY); } catch { }
  }
  // none 没有｜wait 可能还在别的分页或设备上进行｜over 已经中断，可以结算
  function openRaidState() {
    const r = get().openRaid;
    if (!r) return 'none';
    let tab = '', beat = '';
    try { tab = sessionStorage.getItem(RAID_TAB_KEY) || ''; beat = localStorage.getItem(RAID_BEAT_KEY) || ''; } catch { }
    if (tab === r.id) return 'over';
    if (beat.startsWith(r.id + ':')) return Date.now() - Number(beat.slice(r.id.length + 1)) < 12000 ? 'wait' : 'over';
    return Date.now() - r.at < RAID_MAX_MS ? 'wait' : 'over';
  }
  function settleOpenRaid() {
    const s = get(), r = s.openRaid;
    if (!r) return null;
    closeRaid();
    if (!r.live) {
      settleAfterRaid();
      save();
      return { kind: 'free' };
    }
    const worn = { weaponId: s.equippedWeapon, helmetId: s.equippedHelmet, armorId: s.equippedArmor, backpackId: s.equippedBackpack };
    const lost = [[s.equippedWeapon, GameData.WEAPONS], [s.equippedHelmet, GameData.HELMETS], [s.equippedArmor, GameData.ARMORS], [s.equippedBackpack, GameData.BACKPACKS], [s.equippedRig, GameData.TACTICAL_RIGS]]
      .map(([id, table]) => id && table && table[id] && table[id].name).filter(Boolean);
    const lostItems = (s.rigItems || []).length + (s.backpackItems || []).length;
    dropWornGear();
    // 载入存档时留库弹药可能已经并回仓库，这里把入场带走的发数补扣掉
    const en = r.entry || {}, left = en.ammoId ? Math.max(0, (en.rounds || 0) - ((s.ammoStock || {})[en.ammoId] || 0)) : 0;
    if (left > 0) takeAmmoFromStash(en.ammoId, left, s);
    settleRaidLoadout({ success: false, entry: en, partsOut: r.partsOut || [] });
    const kept = (r.safe || []).map(({ carried, fromRoom, modCarried, modRoom, searched, _rigPreloaded, gx, gy, ...it }) => {
      (carried || fromRoom || r.multi ? s.stash : s.soloStash).push(carried ? it : { ...it, firVerified: true, exchangeBought: false });
      return it;
    });
    if (!s.career) s.career = { kills: 0, deaths: 0, raids: 0, extractions: 0, bestLootValue: 0 };
    noteNoviceRaid(false, { left: true });
    if (r.novice) s.noviceKitDue = true;
    s.career.raids = (s.career.raids || 0) + 1;
    s.career.deaths = (s.career.deaths || 0) + 1;
    const ms = (s.stats.modeStats || (s.stats.modeStats = {})).extraction || (s.stats.modeStats.extraction = { kills: 0, extractions: 0, matches: 0 });
    ms.matches = (ms.matches || 0) + 1;
    const rp = s.rankedEnabled === false ? 0 : Math.min(0, Number(r.rpLoss) || 0);
    const before = rankOf('extraction', s);
    s.stats.rankByMode.extraction = s.stats.rankPoints = Math.max(0, before + rp);
    let lines = [];
    try { lines = settleExtractionEconomy({ success: false, diffId: r.diffId || 'stable', gear: worn, haulValue: 0 }).lines; } catch { }
    settleAfterRaid();
    save();
    return { kind: 'lost', lost, lostItems, kept, rp: s.stats.rankPoints - before, lines, multi: !!r.multi, mapId: r.mapId };
  }

  // 回大廳：併回倉庫彈藥並實體化為 1×1 彈藥盒，把戰局帶回的彈藥依堆疊上限整理
  function settleAfterRaid() {
    const s = get();
    materializeAmmoStockToStash(s);
    s.stash = splitAmmo(s.stash);
    s.backpackItems = splitAmmo(s.backpackItems || []);
    const mounted = countMountedParts(s);
    Object.keys(s.boundParts).forEach(k => { s.boundParts[k] = Math.min(s.boundParts[k], mounted[k] || 0); });
  }

  function captureKit(name) {
    const s = get(), sup = s.supplies || {};
    return {
      name, weapon: s.equippedWeapon, mods: s.equippedWeapon ? { ...getWeaponMods(s.equippedWeapon) } : {},
      mag: s.equippedMag, rig: s.equippedRig, helmet: s.equippedHelmet, armor: s.equippedArmor, backpack: s.equippedBackpack,
      ammo: s.equippedAmmo, ammoAmt: getRaidAmmoPlan().carry,
      supplies: { medkit: Math.min(3, sup.medkit || 0), shield_cell: Math.min(3, sup.shield_cell || 0) }
    };
  }

  // 缺件清單。每列 status：ok 已就緒｜stash 倉庫調用｜buy 需補買（cost）
  function planKit(kit) {
    const s = get(), rows = [];
    // 未指定的部位沿用現有裝備，不等於整套完全相同。
    let retained = false;
    const push = (kind, slot, id, name, status, price, extra) =>
      rows.push({ kind, slot, id, name, status, cost: status === 'buy' ? price : 0, ...extra });
    let gunMods = {};
    [['weapon', 'weapon'], ['magazine', 'mag'], ['rig', 'rig'], ['helmet', 'helmet'], ['armor', 'armor'], ['backpack', 'backpack']].forEach(([type, key]) => {
      const id = kit[key], cfg = id && gearTable(type)[id];
      if (!cfg) {
        if (s[GEAR_FIELDS[type]]) retained = true;
        return;
      }
      let status = 'ok', item = null;
      if (s[GEAR_FIELDS[type]] !== id) {
        const match = it => GameData.MOD_SLOTS.filter(sl => (it.mods || {})[sl] === (kit.mods || {})[sl]).length;
        item = s.stash.filter(it => it && it.gearType === type && it.gearId === id).sort((a, b) => match(b) - match(a))[0] || null;
        status = item ? 'stash' : 'buy';
      }
      if (type === 'weapon') {
        const bench = getWeaponMods(id);
        gunMods = { ...((item && item.mods) || {}) };
        GameData.MOD_SLOTS.forEach(sl => { if (GameData.getAttachment(sl, bench[sl])) gunMods[sl] = bench[sl]; });
      }
      push('gear', type, id, cfg.name, status, cfg.price, { item });
    });
    if (GameData.WEAPONS[kit.weapon]) GameData.MOD_SLOTS.forEach(slot => {
      const att = GameData.getAttachment(slot, (kit.mods || {})[slot]);
      if (!att) {
        if (GameData.getAttachment(slot, gunMods[slot])) retained = true;
        return;
      }
      push('mod', slot, att.id, att.name, gunMods[slot] === att.id ? 'ok' : (countAttachment(slot, att.id) ? 'stash' : 'buy'), att.price);
    });
    const am = GameData.AMMO_TIERS[kit.ammo];
    if (am && kit.ammoAmt > 0) {
      const have = countStashAmmo(am.id, s);
      const short = Math.max(0, kit.ammoAmt - have);
      const packs = Math.max(0, Math.ceil(short / am.packSize));
      const status = short > 0 ? 'buy' : (s.equippedAmmo === am.id ? 'ok' : 'stash');
      push('ammo', 'ammo', am.id, `${am.name} ×${kit.ammoAmt}`, status, packs * am.price, { packs });
    } else if (s.equippedAmmo) retained = true;
    Object.entries(kit.supplies || {}).forEach(([id, want]) => {
      const sp = GameData.SUPPLIES[id], lack = want - ((s.supplies || {})[id] || 0);
      if (sp && want > 0) push('supply', id, id, `${sp.name} ×${want}`, lack <= 0 ? 'ok' : 'buy', lack * sp.price, { lack });
    });
    const matched = rows.length > 0 && rows.every(r => r.status === 'ok');
    return { rows, cost: rows.reduce((n, r) => n + r.cost, 0), matched, retained, ready: matched && !retained };
  }

  // 一鍵整裝：優先調用倉庫；buy=true 時扣款補齊缺件，錢不夠則整筆不執行
  function applyKit(kit, buy = true) {
    const s = get(), plan = planKit(kit);
    if (buy && plan.cost > (s.credits || 0)) return { ok: false, reason: 'credits', cost: plan.cost };
    let spent = 0, skipped = 0, gunReady = true;
    const pay = r => { s.credits -= r.cost; spent += r.cost; };
    plan.rows.forEach(r => {
      if (r.kind === 'ammo') {
        if (r.status !== 'ok') {
          if (r.packs && buy) {
            pay(r);
            addAmmoToStashOnSave(s, r.id, r.packs * GameData.AMMO_TIERS[r.id].packSize, { forceEquip: true });
          } else if (r.packs) skipped++;
        }
        if (countStashAmmo(r.id, s) > 0) s.equippedAmmo = r.id;
        return;
      }
      if (r.status === 'ok') return;
      if ((r.status === 'buy' && !buy) || (r.kind === 'mod' && !gunReady)) {
        skipped++;
        if (r.slot === 'weapon') gunReady = false;
        return;
      }
      if (r.kind === 'gear') {
        if (r.item) s.stash.splice(s.stash.indexOf(r.item), 1); else pay(r);
        wearGear(r.slot, r.item || { gearId: r.id });
        const owned = { weapon: 'ownedWeapons', helmet: 'ownedHelmets', armor: 'ownedArmors', backpack: 'ownedBackpacks', rig: 'ownedRigs' }[r.slot];
        if (owned) {
          if (!Array.isArray(s[owned])) s[owned] = [];
          if (!s[owned].includes(r.id)) s[owned].push(r.id);
        }
      } else if (r.kind === 'mod') {
        const res = setMod(kit.weapon, r.slot, r.id, { buy });
        if (res.ok) spent += res.cost; else skipped++;
      } else {
        pay(r);
        s.supplies[r.id] = (s.supplies[r.id] || 0) + r.lack;
      }
    });
    save();
    return { ok: true, cost: spent, skipped };
  }

  // 只用仓库现有的东西：空着的部位各挑最值钱的一件。wear=false 时只看有什么，不动存档
  function wearFromStash(wear = true) {
    const s = get(), names = {};
    ['weapon', 'magazine', 'helmet', 'armor', 'rig', 'backpack'].forEach(type => {
      if (s[GEAR_FIELDS[type]]) return;
      const table = gearTable(type);
      const item = s.stash.filter(it => it && it.gearType === type && table[it.gearId])
        .sort((a, b) => (table[b.gearId].price || 0) - (table[a.gearId].price || 0))[0];
      if (!item) return;
      names[type] = table[item.gearId].name;
      if (!wear) return;
      s.stash.splice(s.stash.indexOf(item), 1);
      wearGear(type, item);
    });
    if (wear) save();
    return names;
  }

  function getWeaponMods(weaponId) {
    const s = get();
    if (!s.weaponMods[weaponId]) {
      s.weaponMods[weaponId] = { optic: 'none', muzzle: 'none', barrel: 'none', rail: 'none', grip: 'none', mag: 'none', stock: 'none' };
    } else {
      const m = s.weaponMods[weaponId];
      if (!m.barrel) m.barrel = 'none';
      if (!m.rail) m.rail = 'none';
      if (!m.stock) m.stock = 'none';
    }
    return s.weaponMods[weaponId];
  }

  const STASH_COLS = 10;
  const STASH_ROWS = 10;

  function getItemGridSize(type, id) {
    if (type === 'weapon') {
      if (id === 'revolver357' || id === 'starfall') return { w: 2, h: 1 }; // 2格
      if (id === 'mp5') return { w: 3, h: 2 };         // 6格
      if (id === 'm24' || id === 'stygian' || id === 'sunwheel') return { w: 5, h: 2 }; // 10格
      return { w: 4, h: 2 };                           // 8格 (步枪/霰弹)
    }
    if (type === 'helmet') return { w: 2, h: 2 };      // 4格
    if (type === 'armor') {
      const lv = (GameData.ARMORS[id] && GameData.ARMORS[id].lv) || 1;
      return lv >= 5 ? { w: 3, h: 4 } : (lv >= 3 ? { w: 3, h: 3 } : { w: 2, h: 3 }); // 6 / 9 / 12格
    }
    if (type === 'backpack') {
      const b = GameData.BACKPACKS && GameData.BACKPACKS[id];
      if (b && b.w && b.h) return { w: b.w, h: b.h };
      const lv = (b && b.lv) || 1;
      return lv >= 3 ? { w: 3, h: 4 } : (lv >= 2 ? { w: 3, h: 3 } : { w: 2, h: 3 });
    }
    if (type === 'rig') {
      const rg = GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[id];
      if (rg && rg.w && rg.h) return { w: rg.w, h: rg.h };
      return { w: 3, h: 2 };
    }
    if (type === 'magazine' && GameData.MAGAZINES[id]) {
      return { w: GameData.MAGAZINES[id].w, h: GameData.MAGAZINES[id].h }; // 2 / 4格
    }
    return { w: 1, h: 1 };
  }

  function getStashUsedCells(isSolo = false) {
    const arr = isSolo ? (get().soloStash || []) : (get().stash || []);
    return arr.reduce((sum, it) => sum + ((it.w || 1) * (it.h || 1)), 0);
  }

  function getStashRows() {
    const s = get();
    return Math.max(10, Math.min(20, Number(s.stashRows) || 10));
  }

  function getStashMaxCells() {
    return 999999; // Unlimited warehouse capacity!
  }

  function getStashExpandCost() {
    return null; // Warehouse is unlimited!
  }

  function canFitInStash() {
    return true;
  }

  function addItemToStash(item, isSolo = false) {
    const w = item.w || 1, h = item.h || 1;
    const s = get();
    if (!Array.isArray(s.soloStash)) s.soloStash = [];
    const target = isSolo ? s.soloStash : s.stash;
    const usedUids = new Set(target.map(x => x && x.uid).filter(Boolean));
    const copy = { ...item, w, h };
    delete copy.gx; delete copy.gy;
    ensureItemUid(copy, 'st_', usedUids);
    target.push(copy);
    return true;
  }

  // 大廳跨容器原子搬移／合併／交換（胸掛 ↔ 背包 ↔ 倉庫）：嚴格守恆、先驗證後提交、失敗零異動零複製
  function atomicMoveLobbyItem({ source, item, targetZone, gx, gy, w, h, rotated, mode = 'place', targetItem = null } = {}) {
    const s = get();
    if (!item || !source || !targetZone) return { ok: false, reason: 'invalid_args' };
    const getList = z => z === 'rig' ? (s.rigItems || (s.rigItems = []))
      : (z === 'backpack' ? (s.backpackItems || (s.backpackItems = []))
      : (z === 'stash' ? (s.stash || (s.stash = [])) : null));
    const srcList = getList(source);
    const dstList = getList(targetZone);
    if (!srcList || !dstList) return { ok: false, reason: 'invalid_container' };

    const srcIdx = findItemIdxByRefOrUid(srcList, item);
    if (srcIdx < 0) return { ok: false, reason: 'source_missing' };
    const realSrc = srcList[srcIdx];
    const nw = Math.max(1, Number(w) || realSrc.w || 1);
    const nh = Math.max(1, Number(h) || realSrc.h || 1);
    const nrot = rotated != null ? !!rotated : !!realSrc.rotated;

    // 1. 堆疊合併（防自我合併）
    if (mode === 'merge') {
      if (!targetItem) return { ok: false, reason: 'target_missing' };
      const dstIdx = findItemIdxByRefOrUid(dstList, targetItem);
      if (dstIdx < 0) return { ok: false, reason: 'target_missing' };
      const realDst = dstList[dstIdx];
      if (realDst === realSrc || (realDst.uid && realDst.uid === realSrc.uid)) return { ok: false, reason: 'self_merge' };
      const mr = tryMergeStackItems(realDst, realSrc, false);
      if (!mr || !mr.ok) return { ok: false, reason: 'merge_rejected' };
      if (mr.consumedAll) {
        const curSrcIdx = findItemIdxByRefOrUid(srcList, realSrc);
        if (curSrcIdx >= 0) srcList.splice(curSrcIdx, 1);
      }
      return { ok: true, mode: 'merge', consumedAll: !!mr.consumedAll };
    }

    // 2. 位置交換（雙方皆存在、非同物、先做快照以便失敗完整回滾）
    if (mode === 'swap') {
      if (!targetItem) return { ok: false, reason: 'target_missing' };
      const dstIdx = findItemIdxByRefOrUid(dstList, targetItem);
      if (dstIdx < 0) return { ok: false, reason: 'target_missing' };
      const realDst = dstList[dstIdx];
      if (realDst === realSrc || (realDst.uid && realDst.uid === realSrc.uid)) return { ok: false, reason: 'self_swap' };

      const origGx = Number.isInteger(realSrc.gx) ? realSrc.gx : (Number.isInteger(realSrc.stashGx) ? realSrc.stashGx : (Number.isInteger(realSrc._stashGx) ? realSrc._stashGx : 0));
      const origGy = Number.isInteger(realSrc.gy) ? realSrc.gy : (Number.isInteger(realSrc.stashGy) ? realSrc.stashGy : (Number.isInteger(realSrc._stashGy) ? realSrc._stashGy : 0));
      const snapRig = s.rigItems.slice();
      const snapBag = s.backpackItems.slice();
      const snapStash = s.stash.slice();
      const rollback = () => { s.rigItems = snapRig; s.backpackItems = snapBag; s.stash = snapStash; };

      // 先同時移出兩物（注意同容器時避免索引漂移）
      srcList.splice(srcIdx, 1);
      const dstIdx2 = findItemIdxByRefOrUid(dstList, realDst);
      if (dstIdx2 < 0) { rollback(); return { ok: false, reason: 'target_missing' }; }
      dstList.splice(dstIdx2, 1);

      const movedSrc = { ...realSrc, w: nw, h: nh, rotated: nrot };
      const movedDst = { ...realDst };
      delete movedSrc.gx; delete movedSrc.gy; delete movedSrc.stashGx; delete movedSrc.stashGy; delete movedSrc._stashGx; delete movedSrc._stashGy;
      delete movedDst.gx; delete movedDst.gy; delete movedDst.stashGx; delete movedDst.stashGy; delete movedDst._stashGx; delete movedDst._stashGy;

      let ok1 = false, ok2 = false;
      if (targetZone === 'rig') ok1 = !!placeItemInRigAt(movedSrc, gx, gy);
      else if (targetZone === 'backpack') ok1 = !!placeItemInBackpackAt(movedSrc, gx, gy);
      else if (targetZone === 'stash') { movedSrc.stashGx = gx; movedSrc.stashGy = gy; ok1 = addItemToStash(movedSrc); }

      if (ok1) {
        if (source === 'rig') ok2 = !!placeItemInRigAt(movedDst, origGx, origGy);
        else if (source === 'backpack') ok2 = !!placeItemInBackpackAt(movedDst, origGx, origGy);
        else if (source === 'stash') { movedDst.stashGx = origGx; movedDst.stashGy = origGy; ok2 = addItemToStash(movedDst); }
      }
      if (!ok1 || !ok2) {
        rollback();
        return { ok: false, reason: 'swap_no_space' };
      }
      return { ok: true, mode: 'swap' };
    }

    // 3. 一般移動／原容器重排
    if (source === targetZone) {
      if (source === 'stash') {
        if (realSrc.stashGx === gx && realSrc.stashGy === gy && realSrc.w === nw && realSrc.h === nh && !!realSrc.rotated === nrot) {
          return { ok: true, noop: true };
        }
        realSrc.w = nw; realSrc.h = nh; realSrc.rotated = nrot;
        realSrc.stashGx = gx; realSrc.stashGy = gy;
        return { ok: true, mode: 'place' };
      }
      if (realSrc.gx === gx && realSrc.gy === gy && realSrc.w === nw && realSrc.h === nh && !!realSrc.rotated === nrot) {
        return { ok: true, noop: true };
      }
      const probe = { ...realSrc, w: nw, h: nh, rotated: nrot };
      const placed = source === 'rig'
        ? placeItemInRigAt(probe, gx, gy, realSrc)
        : placeItemInBackpackAt(probe, gx, gy, realSrc);
      return placed ? { ok: true, mode: 'place', item: placed } : { ok: false, reason: 'place_failed' };
    }

    // 跨容器移動：先檢查目標能否放入，確認成立才從來源移除再寫入目標
    const moved = { ...realSrc, w: nw, h: nh, rotated: nrot };
    delete moved.gx; delete moved.gy; delete moved.stashGx; delete moved.stashGy; delete moved._stashGx; delete moved._stashGy;
    if (targetZone === 'rig') {
      if (!canPlaceInRigAt(moved, gx, gy)) return { ok: false, reason: 'rig_invalid' };
      srcList.splice(srcIdx, 1);
      const placed = placeItemInRigAt(moved, gx, gy);
      if (!placed) { srcList.splice(srcIdx, 0, realSrc); return { ok: false, reason: 'rig_failed' }; }
      return { ok: true, mode: 'place', item: placed };
    }
    if (targetZone === 'backpack') {
      if (!canPlaceInBackpackAt(moved, gx, gy)) return { ok: false, reason: 'bag_invalid' };
      srcList.splice(srcIdx, 1);
      const placed = placeItemInBackpackAt(moved, gx, gy);
      if (!placed) { srcList.splice(srcIdx, 0, realSrc); return { ok: false, reason: 'bag_failed' }; }
      return { ok: true, mode: 'place', item: placed };
    }
    if (targetZone === 'stash') {
      srcList.splice(srcIdx, 1);
      if (mode === 'place' && Number.isInteger(gx) && Number.isInteger(gy)) {
        moved.stashGx = gx; moved.stashGy = gy;
      }
      addItemToStash(moved);
      return { ok: true, mode };
    }
    return { ok: false, reason: 'unsupported' };
  }

  function getStashValue() {
    const s = get();
    let total = (s.stash || []).reduce((sum, it) => sum + (it.value || 0), 0);
    total += (s.backpackItems || []).reduce((sum, it) => sum + (it.value || 0), 0);
    total += (s.rigItems || []).reduce((sum, it) => sum + (it.value || 0), 0);
    // Also include equipped gear value so total asset value never drops to 0 when equipping purchased weapons/armor!
    if (window.GameData) {
      if (s.equippedWeapon && GameData.WEAPONS && GameData.WEAPONS[s.equippedWeapon]) total += (GameData.WEAPONS[s.equippedWeapon].price || 0);
      if (s.equippedHelmet && GameData.HELMETS && GameData.HELMETS[s.equippedHelmet]) total += (GameData.HELMETS[s.equippedHelmet].price || 0);
      if (s.equippedArmor && GameData.ARMORS && GameData.ARMORS[s.equippedArmor]) total += (GameData.ARMORS[s.equippedArmor].price || 0);
      if (s.equippedBackpack && GameData.BACKPACKS && GameData.BACKPACKS[s.equippedBackpack]) total += (GameData.BACKPACKS[s.equippedBackpack].price || 0);
      if (s.equippedRig && GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[s.equippedRig]) total += (GameData.TACTICAL_RIGS[s.equippedRig].price || 0);
    }
    return Math.round(total);
  }

  // ===== 撤離經濟閉環（高階戰備保險／磨損回收／新手低資保底券）=====
  // 舊存檔無 econ 欄位時於此惰性補齊，不影響既有欄位
  function getEcon(s) {
    s = s || get();
    if (!s.econ || typeof s.econ !== 'object') s.econ = {};
    if (typeof s.econ.insureHighTier !== 'boolean') s.econ.insureHighTier = true;
    if (typeof s.econ.voucherCount !== 'number') s.econ.voucherCount = 0;
    if (typeof s.econ.voucherAt !== 'number') s.econ.voucherAt = 0;
    if (typeof s.econ.premiumPaid !== 'number') s.econ.premiumPaid = 0;
    if (typeof s.econ.payoutRecv !== 'number') s.econ.payoutRecv = 0;
    if (typeof s.econ.wearPaid !== 'number') s.econ.wearPaid = 0;
    return s.econ;
  }

  function setHighTierInsurance(on) {
    const s = get();
    getEcon(s).insureHighTier = !!on;
    save();
    return s.econ.insureHighTier;
  }

  function getGearPrice(gear) {
    const D = window.GameData || {};
    const pick = (tbl, id) => (id && tbl && tbl[id] && tbl[id].price) || 0;
    return Math.round(pick(D.WEAPONS, gear.weaponId) + pick(D.HELMETS, gear.helmetId) + pick(D.ARMORS, gear.armorId) + pick(D.BACKPACKS, gear.backpackId));
  }

  // 依難度回傳本局保險／磨損預估（供大廳情報列與結算共用）
  function getExtractionEconomyQuote(diffId, gear) {
    const E = (window.GameData && GameData.EXTRACTION_ECONOMY) || null;
    const t = (E && E.tiers && E.tiers[diffId]) || null;
    const s = get();
    const g = gear || { weaponId: s.equippedWeapon, helmetId: s.equippedHelmet, armorId: s.equippedArmor, backpackId: s.equippedBackpack };
    const gearValue = getGearPrice(g);
    const insured = !!(t && t.insurable && getEcon(s).insureHighTier);
    return {
      tier: t, gearValue, insured,
      premium: insured ? Math.round(gearValue * t.premiumRate) : 0,
      payout: insured ? Math.min(t.payoutCap || 0, Math.round(gearValue * t.payoutRate)) : 0,
      wear: t ? Math.round(gearValue * (t.wearGearRate || 0)) : 0
    };
  }

  // 撤離結算：success＝是否撤離成功；gear＝本局出擊裝備 id；haulValue＝帶出遺物估值
  // 回傳 { creditDelta, lines:[{label,value}] } 供結算面板顯示；全程不讓信用點變負數
  function settleExtractionEconomy({ success, diffId, gear, haulValue = 0 } = {}) {
    const s = get();
    const econ = getEcon(s);
    const E = (window.GameData && GameData.EXTRACTION_ECONOMY) || null;
    const lines = [];
    let creditDelta = 0;
    if (!E) return { creditDelta, lines };
    const q = getExtractionEconomyQuote(diffId, gear);
    const t = q.tier;
    const credits0 = Math.max(0, s.credits || 0);
    if (t) {
      if (success) {
        const haulTax = Math.round(Math.max(0, haulValue) * (t.haulTaxRate || 0));
        let fee = q.wear + haulTax + q.premium;
        fee = Math.min(fee, Math.round(Math.max(0, haulValue) * (E.successFeeHaulCap || 0.25)), credits0);
        if (fee > 0) {
          creditDelta -= fee;
          econ.wearPaid += fee;
          if (q.insured) econ.premiumPaid += Math.min(fee, q.premium);
          lines.push({ label: q.insured ? '🛠️ 磨损回收＋战备保险费' : '🛠️ 装备磨损回收费', value: `-✦${fee.toLocaleString()}` });
        }
      } else if (q.insured && q.payout > 0) {
        const net = Math.max(0, q.payout - q.premium);
        if (net > 0) {
          creditDelta += net;
          econ.payoutRecv += net;
          econ.premiumPaid += q.premium;
          lines.push({ label: '🛡️ 高阶战备保险理赔（已扣保费）', value: `+✦${net.toLocaleString()}（装备 ✦${q.gearValue.toLocaleString()}）` });
        }
      }
    }
    s.credits = Math.max(0, credits0 + creditDelta);

    // 新手低資保底券（郵件發放，避免破產後無法重新出擊）
    const v = E.lowFundVoucher;
    if (v) {
      const raids = (s.career && s.career.raids) || 0;
      const now = Date.now();
      const stashVal = getStashValue();
      if (s.credits < v.creditsBelow && stashVal < v.stashValueBelow && raids <= v.maxRaids
        && econ.voucherCount < v.maxTotal && (now - econ.voucherAt) >= v.cooldownHours * 3600000) {
        econ.voucherCount += 1;
        econ.voucherAt = now;
        addMail({
          title: `🎟️ 新手低资保底券（${econ.voucherCount}/${v.maxTotal}）`,
          body: `检测到你的信用点与仓库估值偏低，观测局发放 ✦${v.credits.toLocaleString()} 重整物资，可用于购买基础枪械与护甲。`,
          credits: v.credits
        });
        lines.push({ label: '🎟️ 新手低资保底券', value: `已寄送邮箱 ✦${v.credits.toLocaleString()}` });
      }
    }
    save();
    return { creditDelta, lines };
  }

  function addMail({ title, body, credits = 0, diamonds = 0, item = null, from = '星蚀观测局' }) {
    const s = get();
    if (!Array.isArray(s.mailbox)) s.mailbox = [];
    const mail = {
      id: 'mail_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: title || '系统邮件',
      body: body || '',
      from,
      credits: Math.max(0, Math.floor(credits || 0)),
      diamonds: Math.max(0, Math.floor(diamonds || 0)),
      item: item || null,
      claimed: false,
      createdAt: Date.now()
    };
    s.mailbox.unshift(mail);
    if (s.mailbox.length > 60) s.mailbox = s.mailbox.slice(0, 60);
    save();
    return mail;
  }

  function deliverMailAttachment(s, item) {
    if (!item) return true;
    if (item.attSlot && item.attId) {
      return addAttachment(item.attSlot, item.attId);
    }
    if (item.gearType === 'ammo' && item.gearId && item.ammoCount > 0) {
      if (!s.ammoStock) s.ammoStock = {};
      s.ammoStock[item.gearId] = (s.ammoStock[item.gearId] || 0) + item.ammoCount;
      return true;
    }
    if (item.gearType === 'supply' && item.gearId) {
      if (!s.supplies) s.supplies = {};
      s.supplies[item.gearId] = (s.supplies[item.gearId] || 0) + 1;
      return true;
    }
    return addItemToStash(item);
  }

  function claimMail(mailId) {
    const s = get();
    if (!Array.isArray(s.mailbox)) return null;
    const m = s.mailbox.find(x => x.id === mailId);
    if (!m || m.claimed) return null;
    if (m.item) {
      const ok = deliverMailAttachment(s, m.item);
      if (!ok) return { error: '仓库空间不足，请先清理仓库格子后再领取物品！' };
    }
    if (m.credits) s.credits = (s.credits || 0) + m.credits;
    if (m.diamonds) s.diamonds = (s.diamonds || 0) + m.diamonds;
    m.claimed = true;
    save();
    return m;
  }

  function claimAllMail() {
    const s = get();
    if (!Array.isArray(s.mailbox)) return { count: 0, credits: 0, diamonds: 0 };
    let count = 0, credits = 0, diamonds = 0, skippedItem = false;
    for (const m of s.mailbox) {
      if (m.claimed) continue;
      if (m.item) {
        if (!deliverMailAttachment(s, m.item)) { skippedItem = true; continue; }
      }
      if (m.credits) { s.credits = (s.credits || 0) + m.credits; credits += m.credits; }
      if (m.diamonds) { s.diamonds = (s.diamonds || 0) + m.diamonds; diamonds += m.diamonds; }
      m.claimed = true;
      count++;
    }
    if (count > 0) save();
    return { count, credits, diamonds, skippedItem };
  }

  function clearClaimedMail() {
    const s = get();
    if (!Array.isArray(s.mailbox)) return;
    const cleared = Array.isArray(s.clearedClaimedMailIds) ? s.clearedClaimedMailIds : [];
    s.clearedClaimedMailIds = [...new Set([...cleared, ...s.mailbox.filter(m => m.claimed).map(m => m.id)])];
    s.mailbox = s.mailbox.filter(m => !m.claimed);
    save();
  }

  function getUnreadMailCount() {
    const s = get();
    if (!Array.isArray(s.mailbox)) return 0;
    return s.mailbox.filter(m => !m.claimed).length;
  }

  function copyMissionProgress(progress) {
    return Object.fromEntries(MISSION_STATS.map(stat => {
      const value = Number(progress?.[stat]);
      return [stat, Number.isFinite(value) ? Math.max(0, value) : 0];
    }));
  }

  function missionPeriodKeys(now) {
    // 以 UTC+8 的日历为准，避免切换系统时区改变委托边界。
    const taipei = new Date(now + 8 * 3600000);
    const monday = taipei.getTime() - ((taipei.getUTCDay() + 6) % 7) * MS_PER_DAY;
    return { daily: taipei.toISOString().slice(0, 10), weekly: new Date(monday).toISOString().slice(0, 10) };
  }

  function rollMissionPeriods(missions, keys) {
    let changed = false;
    for (const [category, [keyField, baseField]] of Object.entries(MISSION_PERIODS)) {
      const previous = missions[keyField];
      const hadKey = typeof previous === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(previous);
      if (hadKey && previous > keys[category]) continue;
      if (hadKey && previous === keys[category] && missions[baseField] && typeof missions[baseField] === 'object') continue;

      // 旧存档无法区分旧领取日期，首个周期保留领取记录，从当前累积值开始。
      if (hadKey && previous < keys[category]) {
        const expired = new Set(GameData.MISSIONS.filter(m => m.category === category).map(m => m.id));
        missions.claimed = missions.claimed.filter(id => !expired.has(id));
      }
      missions[keyField] = keys[category];
      missions[baseField] = copyMissionProgress(missions.progress);
      changed = true;
    }
    return changed;
  }

  function refreshMissionPeriods(now = Date.now()) {
    const changed = rollMissionPeriods(get().missions, missionPeriodKeys(now));
    if (changed) save(false);
    return changed;
  }

  function getMissionStatus(mission, now = Date.now()) {
    const missions = get().missions;
    const keys = missionPeriodKeys(now);
    if (rollMissionPeriods(missions, keys)) save(false);
    const period = Object.hasOwn(MISSION_PERIODS, mission.category) ? MISSION_PERIODS[mission.category] : null;
    const base = period ? missions[period[1]] : null;
    const inPeriod = !period || missions[period[0]] === keys[mission.category];
    const claimed = missions.claimed.includes(mission.id);
    const progress = Math.min(mission.target, Math.max(0, (missions.progress[mission.stat] || 0) - (base?.[mission.stat] || 0)));
    return { progress: claimed ? mission.target : progress, claimed, claimable: inPeriod && !claimed && progress >= mission.target };
  }

  function recordMissionProgress(delta = {}) {
    const missions = get().missions;
    const keys = missionPeriodKeys(Date.now());
    let changed = rollMissionPeriods(missions, keys);
    for (const stat of MISSION_STATS) {
      const increment = Number(delta[stat]);
      if (!Number.isFinite(increment) || increment <= 0) continue;
      for (const [category, [keyField, baseField]] of Object.entries(MISSION_PERIODS)) {
        // 系统时间回拨时仍记录生涯进度，但这部分不计入已经开启的较新周期。
        if (missions[keyField] > keys[category]) {
          const base = missions[baseField] ??= copyMissionProgress(missions.progress);
          base[stat] = (base[stat] || 0) + increment;
        }
      }
      missions.progress[stat] = (missions.progress[stat] || 0) + increment;
      changed = true;
    }
    if (changed) save();
  }

  function awardTutorialRewards(skipped) {
    const s = get();
    const basic = !s.tutorialRewardClaimed;
    const camo = !skipped && !s.ownedSkins.includes('green_jungle');
    if (basic) {
      s.tutorialRewardClaimed = true;
      for (const tier of ['basic', 'elite', 'legend']) {
        s.gearTickets[tier] = (s.gearTickets[tier] || 0) + 1;
      }
      s.credits += 25000;
    }
    if (camo) s.ownedSkins.push('green_jungle');
    // 第一次完成特训：带出来的那件战利品真的归玩家，有没有迷彩都一样，只发一次
    const chip = !skipped && !s.tutorialChipClaimed && (GameData.LOOT_ITEMS || []).find(i => i.id === 'gold_chip');
    if (chip) {
      s.tutorialChipClaimed = true;
      s.soloStash.push({ ...chip, uid: 'tut_' + Date.now().toString(36), firVerified: true, exchangeBought: false });
    }
    if (!skipped) s.tutorialDone = true;
    save();
    return { basic, camo, chip: !!chip };
  }

  function recordLootDiscovery(lootId, incrementCount = true) {
    if (!lootId || !window.GameData || !Array.isArray(GameData.LOOT_ITEMS)) return false;
    const exists = GameData.LOOT_ITEMS.some(it => it.id === lootId);
    if (!exists) return false;
    const s = get();
    if (!s.lootCollection || typeof s.lootCollection !== 'object') s.lootCollection = {};
    let isNew = false;
    if (!s.lootCollection[lootId]) {
      s.lootCollection[lootId] = { count: 0, deposited: 0, firstAt: Date.now(), pinned: false };
      isNew = true;
    }
    if (incrementCount) {
      s.lootCollection[lootId].count = (s.lootCollection[lootId].count || 0) + 1;
    }
    return isNew;
  }

  function syncExistingStashToCollection() {
    if (!state || !window.GameData || !Array.isArray(GameData.LOOT_ITEMS)) return;
    if (!state.lootCollection || typeof state.lootCollection !== 'object') state.lootCollection = {};
    const validIds = new Set(GameData.LOOT_ITEMS.map(it => it.id));
    const scan = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach(it => {
        if (it && it.id && validIds.has(it.id) && !state.lootCollection[it.id]) {
          state.lootCollection[it.id] = { count: 1, deposited: 0, firstAt: Date.now(), pinned: false };
        }
      });
    };
    scan(state.stash);
    scan(state.backpackItems);
  }

  function getKeybind(action) {
    const s = get();
    if (!s.keybinds || typeof s.keybinds !== 'object') {
      s.keybinds = Object.assign({}, DEFAULT_KEYBINDS);
    }
    return s.keybinds[action] || DEFAULT_KEYBINDS[action] || '';
  }

  function setKeybind(action, code) {
    if (!isKeybindSupported(action, code)) return null;
    const s = get();
    const bindings = s.keybinds;
    const other = Object.keys(bindings).find(name => name !== action && bindings[name] === code);
    if (other) {
      const previous = bindings[action];
      if (!isKeybindSupported(other, previous)) return null;
      bindings[other] = previous;
    }
    bindings[action] = code;
    save();
    return bindings;
  }

  function resetKeybinds() {
    const s = get();
    s.keybinds = Object.assign({}, DEFAULT_KEYBINDS);
    save();
    return s.keybinds;
  }

  function formatKeyCode(code) {
    if (!code) return '未绑定';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    const map = {
      Space: 'Space',
      ShiftLeft: 'L-Shift',
      ShiftRight: 'R-Shift',
      ControlLeft: 'L-Ctrl',
      ControlRight: 'R-Ctrl',
      AltLeft: 'L-Alt',
      AltRight: 'R-Alt',
      Tab: 'Tab',
      CapsLock: 'Caps',
      Backquote: '`',
      ArrowUp: '↑',
      ArrowDown: '↓',
      ArrowLeft: '←',
      ArrowRight: '→',
      Enter: 'Enter',
      NumpadEnter: '数字键盘 Enter',
      Backspace: 'Bksp',
      Minus: '-',
      Equal: '=',
      BracketLeft: '[',
      BracketRight: ']',
      Mouse2: '鼠标中键',
      Mouse3: '鼠标侧键1 (后退)',
      Mouse4: '鼠标侧键2 (前进)'
    };
    return map[code] || code;
  }

  function resetForNewAccount(nickname) {
    state = createFreshSave();
    if (nickname) {
      const clean = String(nickname).slice(0, 14);
      state.nickname = (window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(clean))
        ? (GameData.makeViolationNickname ? GameData.makeViolationNickname() : ('违规昵称' + Math.floor(10000 + Math.random() * 90000)))
        : clean;
    }
    save(false);
    return state;
  }

  return {
    load,
    save,
    applyCloudSave,
    resetForNewAccount,
    get,
    DEFAULT_KEYBINDS,
    getKeybind,
    isKeybindSupported,
    mouseButtonToKeyCode,
    setKeybind,
    resetKeybinds,
    formatKeyCode,
    getWeaponMods,
    countAttachment,
    addAttachment,
    buyAttachment,
    setMod,
    detachMods,
    quoteMods,
    quoteGunsmithBuild,
    purchaseGunsmithBuild,
    unequipToStash,
    wearGear,
    backpackSize,
    settleBackpack,
    canPlaceInBackpackAt,
    placeItemInBackpackAt,
    findFirstBackpackSlot,
    autoPlaceItemInBackpack,
    removeItemFromBackpack,
    canFitInBackpack,
    tryMergeStackItems,
    rigSize,
    rigPockets,
    pocketSpanValid,
    settleRig,
    canPlaceInRigAt,
    placeItemInRigAt,
    findFirstRigSlot,
    autoPlaceItemInRig,
    removeItemFromRig,
    quoteMagCartPurchase,
    purchaseMagFromCart,
    getRaidAmmoPlan,
    prepareRaid,
    settleRaidLoadout,
    settleAfterRaid,
    rankOf,
    noteNoviceRaid,
    wearFromStash,
    dropWornGear,
    openRaid,
    touchRaid,
    closeRaid,
    openRaidState,
    settleOpenRaid,
    captureKit,
    planKit,
    applyKit,
    getStashValue,
    addAmmoToStash,
    countStashAmmo,
    takeAmmoFromStash,
    sortAndMergeStash,
    getItemGridSize,
    getStashUsedCells,
    getStashRows,
    getStashMaxCells,
    getStashExpandCost,
    canFitInStash,
    addItemToStash,
    ensureItemUid,
    findItemIdxByRefOrUid,
    atomicMoveLobbyItem,
    addMail,
    getEcon,
    setHighTierInsurance,
    getExtractionEconomyQuote,
    settleExtractionEconomy,
    claimMail,
    claimAllMail,
    clearClaimedMail,
    getUnreadMailCount,
    recordMissionProgress,
    refreshMissionPeriods,
    getMissionStatus,
    awardTutorialRewards,
    recordLootDiscovery,
    STASH_MAX_CELLS: STASH_COLS * STASH_ROWS
  };
})();
