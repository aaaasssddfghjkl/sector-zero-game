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
      bastion: 'op_default'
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
    tutorialDone: false,
    mobileLayout: {
      scale: 1.0,
      opacity: 0.85,
      positions: {} // elementId -> { leftPct, topPct }
    },
    nickname: '特工-' + Math.floor(100 + Math.random() * 900),
    serverUrl: ''
  };

  let state = null;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = Object.assign({}, DEFAULT_SAVE, parsed);
        state.weaponSkins = Object.assign({}, DEFAULT_SAVE.weaponSkins, parsed.weaponSkins || {});
        state.weaponMods = Object.assign({}, DEFAULT_SAVE.weaponMods, parsed.weaponMods || {});
        state.ownedAttachments = Object.assign({}, DEFAULT_SAVE.ownedAttachments, parsed.ownedAttachments || {});
        state.supplies = Object.assign({}, DEFAULT_SAVE.supplies, parsed.supplies || {});
        state.ammoStock = Object.assign({}, DEFAULT_SAVE.ammoStock, parsed.ammoStock || {});
        state.operatorSkinsByWalker = Object.assign({}, DEFAULT_SAVE.operatorSkinsByWalker, parsed.operatorSkinsByWalker || {});
        state.stats = Object.assign({}, DEFAULT_SAVE.stats, parsed.stats || {});
        if (typeof state.stats.rankPoints !== 'number') state.stats.rankPoints = 100;
        if (typeof state.stats.duelWins !== 'number') state.stats.duelWins = 0;
        if (!Array.isArray(state.stash)) state.stash = [];
        if (!Array.isArray(state.soloStash)) state.soloStash = [];
        if (!state.lootCollection || typeof state.lootCollection !== 'object') state.lootCollection = {};
        if (!Array.isArray(state.collectionMilestonesClaimed)) state.collectionMilestonesClaimed = [];
        if (!Array.isArray(state.futuresPositions)) state.futuresPositions = [];
        if (!Array.isArray(state.optionsPositions)) state.optionsPositions = [];
        if (!state.stockHoldings || typeof state.stockHoldings !== 'object') state.stockHoldings = {};
        if (!state.bankDeposits || typeof state.bankDeposits !== 'object') state.bankDeposits = {};
        if (window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(state.nickname)) {
          state.nickname = '特工-001';
        }
        if (typeof state.stashRows !== 'number' || state.stashRows < 10) state.stashRows = 10;
        if (!state.stats) state.stats = { extractions: 0, kills: 0, arenaWins: 0, duelWins: 0, rankPoints: 100 };
        if (!state.stats.rankByMode || typeof state.stats.rankByMode !== 'object') {
          state.stats.rankByMode = { extraction: state.stats.rankPoints || 100, arena: 100, bomb: 100, br: 100 };
        } else {
          if (typeof state.stats.rankByMode.extraction !== 'number') state.stats.rankByMode.extraction = state.stats.rankPoints || 100;
          if (typeof state.stats.rankByMode.arena !== 'number') state.stats.rankByMode.arena = 100;
          if (typeof state.stats.rankByMode.bomb !== 'number') state.stats.rankByMode.bomb = 100;
          if (typeof state.stats.rankByMode.br !== 'number') state.stats.rankByMode.br = 100;
          delete state.stats.rankByMode.duel; // 1v1 Duel has NO ranked system
        }
        if (!state.stats.modeStats || typeof state.stats.modeStats !== 'object') {
          state.stats.modeStats = {
            extraction: { kills: state.stats.kills || 0, extractions: state.stats.extractions || 0, matches: state.stats.raids || 0 },
            arena: { kills: 0, wins: state.stats.arenaWins || 0, matches: state.stats.arenaWins || 0 },
            bomb: { kills: 0, wins: 0, matches: 0 },
            br: { kills: 0, wins: 0, matches: 0 }
          };
        } else {
          if (!state.stats.modeStats.extraction) state.stats.modeStats.extraction = { kills: 0, extractions: 0, matches: 0 };
          if (!state.stats.modeStats.arena) state.stats.modeStats.arena = { kills: 0, wins: 0, matches: 0 };
          if (!state.stats.modeStats.bomb) state.stats.modeStats.bomb = { kills: 0, wins: 0, matches: 0 };
          if (!state.stats.modeStats.br) state.stats.modeStats.br = { kills: 0, wins: 0, matches: 0 };
        }
        if (!state.competitiveLoadout || !state.competitiveLoadout.weaponId) {
          state.competitiveLoadout = { weaponId: 'm4a1', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' } };
        }
        if (!state.arenaLoadout || !state.arenaLoadout.weaponId) {
          state.arenaLoadout = { weaponId: 'm4a1', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', perk: 'vampire_ammo' };
        }
        if (!state.bombLoadout || !state.bombLoadout.weaponId) {
          state.bombLoadout = { weaponId: 'ak47', mods: { optic: 'holo', muzzle: 'silencer', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv3', helmetId: 'helmet_lv3', bombKit: 'defuse_kit' };
        }
        if (!state.duelLoadout || !state.duelLoadout.preset) {
          state.duelLoadout = { preset: 'evolution', weaponId: 'ak47', ammoId: 'ammo_lv2' };
        }
        if (typeof state.rankedEnabled !== 'boolean') state.rankedEnabled = true;
        if (!Array.isArray(state.ownedWeapons)) state.ownedWeapons = [];
        if (!Array.isArray(state.ownedHelmets)) state.ownedHelmets = [];
        if (!Array.isArray(state.ownedArmors)) state.ownedArmors = [];
        if (!Array.isArray(state.ownedBackpacks)) state.ownedBackpacks = [];
        if (!Array.isArray(state.ownedKnives)) state.ownedKnives = ['knife_default'];
        if (!Array.isArray(state.ownedOperatorSkins)) state.ownedOperatorSkins = ['op_default'];
        if (!Array.isArray(state.redeemedCodes)) state.redeemedCodes = [];
        if (!Array.isArray(state.mailbox)) state.mailbox = [];
        if (!state.missions || typeof state.missions !== 'object') state.missions = { progress: { kills: 0, matches: 0, extractions: 0, wins: 0, trades: 0 }, claimed: [] };
        if (!state.missions.progress) state.missions.progress = { kills: 0, matches: 0, extractions: 0, wins: 0, trades: 0 };
        if (!Array.isArray(state.missions.claimed)) state.missions.claimed = [];
        if (typeof state.ownedMegaphone !== 'boolean') state.ownedMegaphone = false;
        if (typeof state.diamonds !== 'number') state.diamonds = 300;
        if (typeof state.renameCards !== 'number') state.renameCards = 0;
        if (!state.battlePass) state.battlePass = { xp: 0, premium: false, claimedFree: [], claimedPaid: [] };
        if (!Array.isArray(state.battlePass.claimedFree)) state.battlePass.claimedFree = [];
        if (!Array.isArray(state.battlePass.claimedPaid)) state.battlePass.claimedPaid = [];
        if (typeof state.adsSensitivity !== 'number') state.adsSensitivity = 0.55;
        if (typeof state.touchSensitivity !== 'number') state.touchSensitivity = 1.0;
        if (typeof state.invertY !== 'boolean') state.invertY = false;
        if (typeof state.mouseSmooth !== 'boolean') state.mouseSmooth = false;
        if (typeof state.adsAimAssist !== 'boolean') state.adsAimAssist = true;
        if (typeof state.codmProUnlocked !== 'boolean') state.codmProUnlocked = false;
        if (typeof state.codmAutoAdsFire !== 'boolean') state.codmAutoAdsFire = false;
        if (typeof state.codmNoSpread !== 'boolean') state.codmNoSpread = false;
        if (typeof state.zeroTrackUnlocked !== 'boolean') state.zeroTrackUnlocked = false;
        if (typeof state.zeroTrackEnabled !== 'boolean') state.zeroTrackEnabled = false;
        state.keybinds = Object.assign({}, DEFAULT_KEYBINDS, parsed.keybinds || {});
        state.crosshair = Object.assign({ color: '#2cf4ff', length: 12, thickness: 2, gap: 6, dot: true, outline: true, dynamic: true }, parsed.crosshair || {});
        if (!state.graphicsQuality) {
          const dev = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
          state.graphicsQuality = dev.isLowEnd ? 'low' : (dev.isMobile ? 'medium' : 'high');
        }
        if (typeof state.targetFps !== 'number') state.targetFps = 0;
        if (!state.fpsUnlockedV108) {
          state.targetFps = 0;
          state.fpsUnlockedV108 = true;
        }
        if (typeof state.showFps !== 'boolean') state.showFps = true;
        if (!state.language) state.language = 'zh-CN';
        if (typeof state.tutorialDone !== 'boolean') state.tutorialDone = false;
        if (!state.mobileLayout) state.mobileLayout = { scale: 1.0, opacity: 0.85, positions: {} };
        if (!state.mobileLayout.positions) state.mobileLayout.positions = {};
        if (!state.equippedOperatorSkin || !GameData.OPERATOR_SKINS[state.equippedOperatorSkin]) state.equippedOperatorSkin = 'op_default';
        if (!state.equippedKnife || !GameData.KNIFE_SKINS[state.equippedKnife]) state.equippedKnife = 'knife_default';
        if (state.equippedWeapon && !GameData.WEAPONS[state.equippedWeapon]) state.equippedWeapon = '';
        if (state.equippedHelmet && !GameData.HELMETS[state.equippedHelmet]) state.equippedHelmet = '';
        if (state.equippedArmor && !GameData.ARMORS[state.equippedArmor]) state.equippedArmor = '';
        if (state.equippedBackpack && !GameData.BACKPACKS[state.equippedBackpack]) state.equippedBackpack = '';
      } else {
        state = JSON.parse(JSON.stringify(DEFAULT_SAVE));
        const dev = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
        state.graphicsQuality = dev.isLowEnd ? 'low' : (dev.isMobile ? 'medium' : 'high');
      }
    } catch (e) {
      state = JSON.parse(JSON.stringify(DEFAULT_SAVE));
      const dev = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
      state.graphicsQuality = dev.isLowEnd ? 'low' : (dev.isMobile ? 'medium' : 'high');
    }
    syncExistingStashToCollection();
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
    state = Object.assign({}, DEFAULT_SAVE, cloudData);
    state.weaponSkins = Object.assign({}, DEFAULT_SAVE.weaponSkins, cloudData.weaponSkins || {});
    state.weaponMods = Object.assign({}, DEFAULT_SAVE.weaponMods, cloudData.weaponMods || {});
    state.ownedAttachments = Object.assign({}, DEFAULT_SAVE.ownedAttachments, cloudData.ownedAttachments || {});
    state.supplies = Object.assign({}, DEFAULT_SAVE.supplies, cloudData.supplies || {});
    state.stats = Object.assign({}, DEFAULT_SAVE.stats, cloudData.stats || {});
    state.keybinds = Object.assign({}, DEFAULT_KEYBINDS, cloudData.keybinds || {});
    state.crosshair = Object.assign({ color: '#2cf4ff', length: 12, thickness: 2, gap: 6, dot: true, outline: true, dynamic: true }, cloudData.crosshair || {});
    if (typeof state.invertY !== 'boolean') state.invertY = false;
    if (typeof state.mouseSmooth !== 'boolean') state.mouseSmooth = false;
    if (!Array.isArray(state.stash)) state.stash = [];
    if (!state.lootCollection || typeof state.lootCollection !== 'object') state.lootCollection = {};
    if (!Array.isArray(state.collectionMilestonesClaimed)) state.collectionMilestonesClaimed = [];
    syncExistingStashToCollection();
    if (!Array.isArray(state.ownedKnives)) state.ownedKnives = ['knife_default'];
    if (!Array.isArray(state.ownedOperatorSkins)) state.ownedOperatorSkins = ['op_default'];
    if (!Array.isArray(state.redeemedCodes)) state.redeemedCodes = [];
    if (!Array.isArray(state.mailbox)) state.mailbox = [];
    if (!state.missions || typeof state.missions !== 'object') state.missions = { progress: { kills: 0, matches: 0, extractions: 0, wins: 0, trades: 0 }, claimed: [] };
    if (!state.missions.progress) state.missions.progress = { kills: 0, matches: 0, extractions: 0, wins: 0, trades: 0 };
    if (!Array.isArray(state.missions.claimed)) state.missions.claimed = [];
    if (typeof state.ownedMegaphone !== 'boolean') state.ownedMegaphone = false;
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
    if (nickname) state.nickname = String(nickname).slice(0, 14);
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
    claimMail,
    claimAllMail,
    clearClaimedMail,
    getUnreadMailCount,
    recordMissionProgress,
    recordLootDiscovery,
    STASH_MAX_CELLS: STASH_COLS * STASH_ROWS
  };
})();
