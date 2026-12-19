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
      progress: { kills: 0, matches: 0, extractions: 0, wins: 0, trades: 0 },
      claimed: []
    },
    ownedMegaphone: false,
    ownedWeapons: [],
    ownedHelmets: [],
    ownedArmors: [],
    ownedBackpacks: [],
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
      m249: 'default'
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
      m249: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' }
    },
    supplies: {
      medkit: 4,
      shield_cell: 4,
      frag: 2,
      flash: 2,
      smoke: 2
    },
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
      mods: { optic: 'holo', muzzle: 'silencer', grip: 'angled', mag: 'extended' },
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
    adsAimAssist: true,
    codmProUnlocked: false,
    codmAutoAdsFire: false,
    codmNoSpread: false,
    zeroTrackUnlocked: false,
    zeroTrackEnabled: false,
    keybinds: Object.assign({}, DEFAULT_KEYBINDS),
    crosshair: { color: '#2cf4ff', length: 12, thickness: 2, gap: 6, dot: true, outline: true, dynamic: true },
    graphicsQuality: 'high', // 'low' | 'medium' | 'high' | 'ultra'
    targetFps: 0,            // 0 (unlimited/native max) | 30 | 60 | 90 | 120
    showFps: true,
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
      next.stats.rankByMode = { extraction: next.stats.rankPoints || 100, arena: 100, bomb: 100, br: 100 };
    } else {
      next.stats.rankByMode = Object.assign(
        { extraction: next.stats.rankPoints || 100, arena: 100, bomb: 100, br: 100 },
        next.stats.rankByMode
      );
      if (typeof next.stats.rankByMode.extraction !== 'number') next.stats.rankByMode.extraction = next.stats.rankPoints || 100;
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
      next.bombLoadout = { weaponId: 'ak47', mods: { optic: 'holo', muzzle: 'silencer', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv3', helmetId: 'helmet_lv3', bombKit: 'defuse_kit' };
    }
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
    if (!next.missions || typeof next.missions !== 'object') next.missions = { progress: { kills: 0, matches: 0, extractions: 0, wins: 0, trades: 0 }, claimed: [] };
    if (!next.missions.progress) next.missions.progress = { kills: 0, matches: 0, extractions: 0, wins: 0, trades: 0 };
    if (!Array.isArray(next.missions.claimed)) next.missions.claimed = [];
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
    if (typeof next.adsAimAssist !== 'boolean') next.adsAimAssist = true;
    if (typeof next.codmProUnlocked !== 'boolean') next.codmProUnlocked = false;
    if (typeof next.codmAutoAdsFire !== 'boolean') next.codmAutoAdsFire = false;
    if (typeof next.codmNoSpread !== 'boolean') next.codmNoSpread = false;
    if (typeof next.zeroTrackUnlocked !== 'boolean') next.zeroTrackUnlocked = false;
    if (typeof next.zeroTrackEnabled !== 'boolean') next.zeroTrackEnabled = false;
    if (typeof next.gmBackendUnlocked !== 'boolean') next.gmBackendUnlocked = false;
    next.keybinds = Object.assign({}, DEFAULT_KEYBINDS, parsed.keybinds || {});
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
    if (typeof next.showFps !== 'boolean') next.showFps = true;
    if (!next.language) next.language = 'zh-CN';
    if (typeof next.tutorialDone !== 'boolean') next.tutorialDone = false;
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
      // 下架枪皮：转换 + 一次性补偿（读档与云端同步共用入口，离线玩家自动补发）
      if (GameData.applySkinCompensation && GameData.applySkinCompensation(next).changed) skinCompDirty = true;
    }
    return next;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = normalizeState(parsed);
      } else {
        state = cloneDefaultSave();
        const dev = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
        state.graphicsQuality = dev.isLowEnd ? 'low' : (dev.isMobile ? 'medium' : 'high');
      }
    } catch (e) {
      state = cloneDefaultSave();
      const dev = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
      state.graphicsQuality = dev.isLowEnd ? 'low' : (dev.isMobile ? 'medium' : 'high');
    }
    syncExistingStashToCollection();
    if (skinCompDirty) { skinCompDirty = false; save(); }
    return state;
  }

  function save(syncCloud = true) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Save failed:', e);
    }
    if (syncCloud && window.GameAuth && GameAuth.scheduleCloudSync) {
      GameAuth.scheduleCloudSync();
    }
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
      if (id === 'revolver357') return { w: 2, h: 1 }; // 2格
      if (id === 'mp5') return { w: 3, h: 2 };         // 6格
      if (id === 'm24') return { w: 5, h: 2 };         // 10格
      return { w: 4, h: 2 };                           // 8格 (步枪/霰弹)
    }
    if (type === 'helmet') return { w: 2, h: 2 };      // 4格
    if (type === 'armor') {
      const lv = (GameData.ARMORS[id] && GameData.ARMORS[id].lv) || 1;
      return lv >= 5 ? { w: 3, h: 4 } : (lv >= 3 ? { w: 3, h: 3 } : { w: 2, h: 3 }); // 6 / 9 / 12格
    }
    if (type === 'backpack') {
      const lv = (GameData.BACKPACKS[id] && GameData.BACKPACKS[id].lv) || 1;
      return lv >= 3 ? { w: 3, h: 4 } : (lv >= 2 ? { w: 3, h: 3 } : { w: 2, h: 3 }); // 6 / 9 / 12格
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
    target.push({ ...item, w, h, uid: item.uid || ('st_' + Math.random().toString(36).slice(2, 9)) });
    return true;
  }

  function getStashValue() {
    const s = get();
    let total = (s.stash || []).reduce((sum, it) => sum + (it.value || 0), 0);
    total += (s.backpackItems || []).reduce((sum, it) => sum + (it.value || 0), 0);
    // Also include equipped gear value so total asset value never drops to 0 when equipping purchased weapons/armor!
    if (window.GameData) {
      if (s.equippedWeapon && GameData.WEAPONS && GameData.WEAPONS[s.equippedWeapon]) total += (GameData.WEAPONS[s.equippedWeapon].price || 0);
      if (s.equippedHelmet && GameData.HELMETS && GameData.HELMETS[s.equippedHelmet]) total += (GameData.HELMETS[s.equippedHelmet].price || 0);
      if (s.equippedArmor && GameData.ARMORS && GameData.ARMORS[s.equippedArmor]) total += (GameData.ARMORS[s.equippedArmor].price || 0);
      if (s.equippedBackpack && GameData.BACKPACKS && GameData.BACKPACKS[s.equippedBackpack]) total += (GameData.BACKPACKS[s.equippedBackpack].price || 0);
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
      if (!s.ownedAttachments) s.ownedAttachments = {};
      if (!Array.isArray(s.ownedAttachments[item.attSlot])) s.ownedAttachments[item.attSlot] = ['none'];
      if (!s.ownedAttachments[item.attSlot].includes(item.attId)) s.ownedAttachments[item.attSlot].push(item.attId);
      return true;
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
    s.mailbox = s.mailbox.filter(m => !m.claimed);
    save();
  }

  function getUnreadMailCount() {
    const s = get();
    if (!Array.isArray(s.mailbox)) return 0;
    return s.mailbox.filter(m => !m.claimed).length;
  }

  function recordMissionProgress(delta = {}) {
    const s = get();
    if (!s.missions) s.missions = { progress: { kills: 0, matches: 0, extractions: 0, wins: 0, trades: 0 }, claimed: [] };
    if (!s.missions.progress) s.missions.progress = { kills: 0, matches: 0, extractions: 0, wins: 0, trades: 0 };
    let changed = false;
    ['kills', 'matches', 'extractions', 'wins', 'trades'].forEach(k => {
      const v = Number(delta[k]) || 0;
      if (v > 0) {
        s.missions.progress[k] = (s.missions.progress[k] || 0) + v;
        changed = true;
      }
    });
    if (changed) save();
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
    if (!action || !code || !(action in DEFAULT_KEYBINDS)) return null;
    const s = get();
    if (!s.keybinds || typeof s.keybinds !== 'object') {
      s.keybinds = Object.assign({}, DEFAULT_KEYBINDS);
    }
    const prev = s.keybinds[action];
    // Swap if another action already uses this key code
    Object.keys(s.keybinds).forEach(k => {
      if (k !== action && s.keybinds[k] === code) {
        s.keybinds[k] = prev;
      }
    });
    s.keybinds[action] = code;
    save();
    return s.keybinds;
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
    state = JSON.parse(JSON.stringify(DEFAULT_SAVE));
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
    setKeybind,
    resetKeybinds,
    formatKeyCode,
    getWeaponMods,
    getStashValue,
    getItemGridSize,
    getStashUsedCells,
    getStashRows,
    getStashMaxCells,
    getStashExpandCost,
    canFitInStash,
    addItemToStash,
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
    recordLootDiscovery,
    STASH_MAX_CELLS: STASH_COLS * STASH_ROWS
  };
})();
