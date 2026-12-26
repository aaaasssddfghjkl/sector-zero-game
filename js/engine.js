// Core 3D FPS Engine: Movement, Shooting, Melee, Scanner, AI, Boss, Extraction & Arena
window.GameEngine = (function () {
  let renderer, scene, camera, viewmodelGroup;
  let mapData = null;
  let running = false;
  let paused = false;
  let invOpen = false;
  let mapOpen = false;
  let mapWaypoint = null; // { x, z } tactical pin placed by clicking big map
  let minimapLocalMode = true; // true = local zoomed neighborhood, false = full map
  let tmapZoom = 1.0;
  let tmapPanX = 0;
  let tmapPanZ = 0;
  let lastWalkerPose = '';
  let lastWalkerSkinKey = '';
  let cursorFree = false;
  let thirdPerson = false;
  let player3pMesh = null;
  let player3pWalkPhase = 0;
  let player3pLandDip = 0;
  let player3pStepTimer = 0;
  let player3pSlideTimerVfx = 0;

  function spawnFootVfx(x, y, z, kind = 'dust') {
    if (!scene || gfxQ === 'min' || activeExplosions.length >= (mobileMode ? 16 : 34)) return;
    if (mobileMode && kind === 'dust') return;
    const vfx = getSharedVfx();
    if (kind === 'land') {
      const ring = new THREE.Mesh(vfx.groundRingGeo, new THREE.MeshBasicMaterial({ color: 0x6ce8ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
      ring.userData.sharedGeo = true;
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, y + 0.04, z);
      ring.scale.setScalar(0.32);
      scene.add(ring);
      activeExplosions.push({ mesh: ring, life: 0.28, maxLife: 0.28, baseScale: 0.32, maxScale: 2.4 });
      return;
    }
    const isSlide = kind === 'slide';
    const col = isSlide ? 0x2cf4ff : 0x9fb8d4;
    const puff = new THREE.Mesh(vfx.octaGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: isSlide ? 0.72 : 0.36 }));
    puff.userData.sharedGeo = true;
    puff.position.set(x + (Math.random() - 0.5) * 0.28, y + (isSlide ? 0.08 : 0.05), z + (Math.random() - 0.5) * 0.28);
    puff.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    puff.scale.setScalar(isSlide ? 0.055 : 0.065);
    scene.add(puff);
    activeExplosions.push({ mesh: puff, life: isSlide ? 0.16 : 0.24, maxLife: isSlide ? 0.16 : 0.24, baseScale: isSlide ? 0.055 : 0.065, maxScale: isSlide ? 1.8 : 2.1 });
  }
  let mode = 'extraction'; // 'extraction' | 'arena'
  let currentMapId = 'cargo_bay';
  let currentExtractDiff = 'stable';
  let currentSquadOptions = { squadSize: 1, autoFill: true, squadMembers: [] };
  function getExtractDiffCfg() {
    return (mode === 'extraction' && GameData.EXTRACTION_DIFFICULTIES && GameData.EXTRACTION_DIFFICULTIES[currentExtractDiff]) || null;
  }

  // Shared immutable VFX geometries & invisible anatomical hitbox collider material (eliminates shooting/kill frame hitches!)
  let _sharedVfx = null;
  function getSharedVfx() {
    if (_sharedVfx) return _sharedVfx;
    const tCyl = new THREE.CylinderGeometry(1, 0.45, 1, 6, 1, true);
    tCyl.rotateX(Math.PI / 2);
    // UE5 Precision CNC Bottleneck Brass Cartridge Casing (extractor rim + groove + body + shoulder + neck)
    const shellPts = [
      [0.0062, -0.022], [0.0062, -0.019], [0.0048, -0.017], [0.0060, -0.014],
      [0.0058,  0.009], [0.0040,  0.015], [0.0040,  0.022]
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const bottleneckShellGeo = new THREE.LatheGeometry(shellPts, 10);
    _sharedVfx = {
      shellGeo: bottleneckShellGeo,
      shellMat: new THREE.MeshStandardMaterial({ color: 0xf0c24b, emissive: 0x3b2504, emissiveIntensity: 0.35, roughness: 0.20, metalness: 0.92 }),
      tracerCylGeo: tCyl,
      decalOuterGeo: new THREE.CircleGeometry(0.068, 12),
      decalCoreGeo: new THREE.CircleGeometry(0.026, 10),
      decalRingGeo: new THREE.RingGeometry(0.026, 0.046, 12),
      sparkStreakGeo: new THREE.ConeGeometry(0.012, 0.14, 5),
      ringGeo: new THREE.TorusGeometry(1, 0.09, 6, 14),
      octaGeo: new THREE.OctahedronGeometry(1, 0),
      tetraGeo: new THREE.TetrahedronGeometry(1, 0),
      boxGeo: new THREE.BoxGeometry(1, 1, 1),
      pillarGeo: new THREE.CylinderGeometry(0.6, 1.0, 1, 12, 1, true),
      groundRingGeo: new THREE.RingGeometry(0.45, 1.0, 18),
      sphereGeo: new THREE.SphereGeometry(1, 10, 8),
      trailShurikenGeo: new THREE.TorusGeometry(0.16, 0.025, 5, 10),
      trailRingGeo: new THREE.TorusGeometry(0.11, 0.028, 6, 12),
      trailCrystalGeo: new THREE.OctahedronGeometry(0.11, 0),
      trailFlashGeo: new THREE.OctahedronGeometry(0.09, 0),
      trailConeGeo: new THREE.ConeGeometry(0.08, 0.16, 5),
      trailSmokeGeo: new THREE.SphereGeometry(0.16, 6, 6),
      trailBoxGeo: new THREE.BoxGeometry(0.09, 0.09, 0.09),
      hitProxyMat: new THREE.MeshBasicMaterial({ visible: false })
    };
    return _sharedVfx;
  }

  function disposeTransientObject(obj) {
    if (!obj) return;
    const disposeMesh = m => {
      if (m.isSkinnedMesh) m.skeleton.dispose();
      if (m.geometry && !m.userData?.sharedGeo) {
        try { m.geometry.dispose(); } catch {}
      }
      if (m.material && !m.userData?.sharedMat) {
        if (Array.isArray(m.material)) m.material.forEach(mt => { try { if (mt && mt.dispose) mt.dispose(); } catch {} });
        else { try { if (m.material.dispose) m.material.dispose(); } catch {} }
      }
    };
    if (typeof obj.traverse === 'function') obj.traverse(ch => { if (ch.isMesh || ch.isLine || ch.isPoints || ch.isSprite) disposeMesh(ch); });
    else disposeMesh(obj);
  }

  function disposeSceneResources(targetScene) {
    if (!targetScene) return;
    const seenGeo = new Set();
    const seenMat = new Set();
    const seenTex = new Set();
    const skipTex = tex => !tex || (tex.userData && tex.userData.sharedTex) || tex === targetScene.environment;
    const disposeTexProp = (mat, prop) => {
      const tx = mat && mat[prop];
      if (!tx || skipTex(tx) || seenTex.has(tx)) return;
      seenTex.add(tx);
      try { tx.dispose && tx.dispose(); } catch {}
    };
    const disposeSingleMat = (mat, skipGlbTextures) => {
      if (!mat || seenMat.has(mat)) return;
      seenMat.add(mat);
      if (!skipGlbTextures) {
        disposeTexProp(mat, 'map');
        disposeTexProp(mat, 'emissiveMap');
        disposeTexProp(mat, 'roughnessMap');
        disposeTexProp(mat, 'metalnessMap');
        disposeTexProp(mat, 'normalMap');
        disposeTexProp(mat, 'bumpMap');
        disposeTexProp(mat, 'alphaMap');
      }
      try { mat.dispose && mat.dispose(); } catch {}
    };
    targetScene.traverse(ch => {
      const ud = ch.userData || {};
      const isGlb = !!ud.isGlbAsset;
      if (ch.isSkinnedMesh) ch.skeleton.dispose();
      if ((ch.isMesh || ch.isLine || ch.isPoints) && ch.geometry && !ud.sharedGeo && !isGlb) {
        if (!seenGeo.has(ch.geometry)) {
          seenGeo.add(ch.geometry);
          try { ch.geometry.dispose && ch.geometry.dispose(); } catch {}
        }
      }
      if ((ch.isMesh || ch.isLine || ch.isPoints || ch.isSprite) && ch.material && !ud.sharedMat) {
        if (Array.isArray(ch.material)) ch.material.forEach(m => disposeSingleMat(m, isGlb));
        else disposeSingleMat(ch.material, isGlb);
      }
    });
  }

  // Lightweight 6-box anatomical hitbox collider (~72 tris vs 48,000-tri SubD GLB — zero raycast frame freeze!)
  function attachHitboxProxies(rootMesh, ownerData) {
    const vfx = getSharedVfx();
    const specs = [
      ['head',  0,     1.66, 0,    0.34, 0.36, 0.34],
      ['upper', 0,     1.24, 0,    0.42, 0.56, 0.30],
      ['lower', 0,     0.84, 0,    0.38, 0.30, 0.28],
      ['arm',  -0.28,  1.22, 0.10, 0.20, 0.56, 0.22],
      ['arm',   0.28,  1.22, 0.10, 0.20, 0.56, 0.22],
      ['leg',   0,     0.36, 0,    0.38, 0.70, 0.30]
    ];
    const proxies = [];
    for (const [zone, px, py, pz, sx, sy, sz] of specs) {
      const hm = new THREE.Mesh(vfx.boxGeo, vfx.hitProxyMat);
      hm.position.set(px, py, pz);
      hm.scale.set(sx, sy, sz);
      hm.userData = Object.assign({}, ownerData, { hitbox: zone, standY: py, standZ: pz, standHeight: sy, standDepth: sz, isHitProxy: true, sharedGeo: true, sharedMat: true });
      if (zone === 'upper') rootMesh._chestProxy = hm;
      if (zone === 'head') rootMesh._headProxy = hm;
      rootMesh.add(hm);
      proxies.push(hm);
    }
    rootMesh._hitProxies = proxies;
    rootMesh._crouchDrop = 0;
    rootMesh._slideWeight = 0;
    return proxies;
  }

  // 滑鏟時骨盆落到 0.27m，上身向後仰，前腿沿本地 +Z 伸出。
  // 命中區與動作使用同一條進出滑鏟曲線，起身時從站姿基準還原，避免累積偏移。
  const slideCenters = {
    head: [0.88, -0.24], upper: [0.56, -0.14], lower: [0.28, 0],
    arm: [0.58, 0.03], leg: [0.18, 0.43]
  };
  function syncPoseHitboxes(mesh, drop, slide = 0) {
    if (!mesh._hitProxies || (mesh._crouchDrop === drop && mesh._slideWeight === slide)) return;
    mesh._crouchDrop = drop;
    mesh._slideWeight = slide;
    for (const part of mesh._hitProxies) {
      const data = part.userData;
      const leg = data.hitbox === 'leg';
      const [y,z] = slideCenters[data.hitbox];
      part.position.y = data.standY + (y - data.standY) * slide - (leg ? drop * 0.5 : drop);
      part.position.z = data.standZ + (z - data.standZ) * slide;
      if (leg) {
        part.scale.y = data.standHeight + (0.34 - data.standHeight) * slide - drop;
        part.scale.z = data.standDepth + (1.02 - data.standDepth) * slide;
      }
    }
  }

  // 命中代理盒直接掛在角色根節點。用本幀的位置和朝向，不依賴上一幀的繪製矩陣。
  function hitboxCenter(actor, out, head = false) {
    const mesh = actor.mesh, part = head ? mesh?._headProxy : mesh?._chestProxy;
    if (!part) return out.copy(actor.pos).setY(actor.pos.y + (head ? 1.66 : 1.24) + (actor.jumpY || 0));
    return out.copy(part.position).multiply(mesh.scale).applyQuaternion(mesh.quaternion).add(mesh.position);
  }

  let fpArmsIkRig = null;
  let adsBlend = 0;
  let _lastScopeKey = '';

  function clearMuzzleFlash() {
    const flash = gunMesh?.userData.muzzleFlash;
    if (flash) flash.visible = false;
    if (vmMuzzleLight) vmMuzzleLight.intensity = 0;
    muzzleTimer = 0;
  }

  function setFirstPersonGun(next, weaponId) {
    clearMuzzleFlash();
    gunSkinFirePulse = 0;
    gunSkinEvolvePulse = 0;
    gunSkinWasReloading = false;
    if (gunMesh) {
      gunMesh.parent?.remove(gunMesh);
      disposeTransientObject(gunMesh);
    }
    if (fpArmsIkRig) {
      fpArmsIkRig.parent?.remove(fpArmsIkRig);
      disposeTransientObject(fpArmsIkRig);
      fpArmsIkRig = null;
    }
    gunMesh = next;
    next.visible = player.slot === 1;
    viewmodelGroup.add(next);
    attachFPArms(next, weaponId);
  }

  function attachFPArms(targetGun, weaponId) {
    if (!GameModels.createFirstPersonArms) return;
    GameModels.addWeaponDetail?.(targetGun, weaponId);
    const curS = GameStorage.get();
    const opId = (player.operator && player.operator.id) || curS.equippedOperator || 'phantom';
    const skId = (curS.operatorSkinsByWalker && curS.operatorSkinsByWalker[opId]) || curS.equippedOperatorSkin || 'op_default';
    const opSkin = (GameData.OPERATOR_SKINS && GameData.OPERATOR_SKINS[skId]) || null;
    const arms = GameModels.createFirstPersonArms(opSkin, opId, weaponId || player.weaponId || 'm4a1', targetGun.userData);
    if (arms && arms.gunHandsGroup) {
      targetGun.add(arms.gunHandsGroup);
      if (arms.ikRig) {
        viewmodelGroup.add(arms.ikRig);
        fpArmsIkRig = arms.ikRig;
        fpArmsIkRig.visible = targetGun.visible;
      }
      if (!targetGun.userData) targetGun.userData = {};
      targetGun.userData.fpLeftHand = arms.lHand;
      targetGun.userData.fpLeftArm = arms.lHand;
      targetGun.userData.fpIkRig = arms.ikRig;
      // 開局或撿槍時模型尚在下載：到位後就地換成正式槍模，不必等下次切槍。
      const rebuild = targetGun.userData.assetsReady;
      if (rebuild) {
        targetGun.userData.assetsReady = null;
        rebuild.then(ok => {
          if (!ok || !scene || gunMesh !== targetGun || targetGun.parent !== viewmodelGroup) return;
          const mods = targetGun.userData.buildMods;
          const next = GameModels.createWeaponModel(weaponId, targetGun.userData.buildSkin || 'default', mods);
          next.position.copy(targetGun.position);
          next.rotation.copy(targetGun.rotation);
          const visible = targetGun.visible;
          setFirstPersonGun(next, weaponId);
          next.visible = visible;
          if (fpArmsIkRig) fpArmsIkRig.visible = visible;
          syncGunReactiveStage(false);
        });
      }
      if (GameModels.updateFirstPersonArmsIK && arms.ikRig) {
        GameModels.updateFirstPersonArmsIK(arms.ikRig, targetGun);
      }
    }
  }

  let _combatSaveTimer = null;
  function scheduleCombatSave() {
    if (_combatSaveTimer) return;
    _combatSaveTimer = setTimeout(() => {
      _combatSaveTimer = null;
      if (window.GameStorage && GameStorage.save) GameStorage.save();
    }, 350);
  }
  function flushCombatSave() {
    if (_combatSaveTimer) {
      clearTimeout(_combatSaveTimer);
      _combatSaveTimer = null;
      if (window.GameStorage && GameStorage.save) GameStorage.save();
    }
  }

  // Player state
  const player = {
    pos: new THREE.Vector3(0, 1.7, 50),
    vel: new THREE.Vector3(),
    pushVelocity: new THREE.Vector3(),
    climbing: null,
    yaw: 0,
    pitch: 0,
    onGround: true,
    hp: 100,
    maxHp: 100,
    armor: 50,
    maxArmor: 50,
    dr: 0.15,
    slot: 1, // 1 = primary gun, 2 = melee knife
    weaponId: 'ak47',
    weaponCfg: null,
    get weaponMods() { return (this.weaponCfg && this.weaponCfg.mods) || GameData.emptyMods(); },
    magId: '', // 實際裝著的戰術彈匣；magCfg 在未裝備時退回制式數值
    knifeCfg: null,
    mag: 30,
    reserve: 180,
    reloading: false,
    reloadTimer: 0,
    reloadTotal: 1.7,
    reloadStage: 0,
    fireCooldown: 0,
    ads: false,
    medkits: 2,
    shields: 2,
    frags: 2,
    flashes: 2,
    smokes: 2,
    operator: null,
    scanCd: 0,
    scanActive: 0,
    speedBoostTimer: 0,
    slideTimer: 0,
    slideCd: 0,
    slideDir: new THREE.Vector3(),
    eyeHeight: 1.7,
    recoilPitch: 0,
    walkBob: 0,
    kills: 0,
    deaths: 0,
    killStreak: 0,
    lastKillTime: 0,
    respawnTimer: 0,
    spawnGuard: 0 // 断层突袭开局保护剩余秒数
  };

  // In-Raid Tactical Contract ("挑战搜索搞定就撤")
  let activeContract = null;
  let openedCrateIds = new Set();
  let bossKilledInRaid = false;

  // In-raid inventory grids (Chest Rig + Backpack + 2x2 Safe Container)
  let rigGrid = { cols: 0, rows: 0, rigId: '', pockets: [], items: [] };
  let bagGrid = { cols: 4, rows: 4, items: [] };
  let safeGrid = { cols: 2, rows: 2, items: [] };
  // 本局帳目：entry＝入場帶走的槍與彈藥；boundOut＝舊版綁定配件是否已從槍上拆下；gunsWithAmmo＝不再附送彈匣的槍；
  // slotCarried／modCarried／carriedRounds＝記錄身上各裝備槽、槍上配件與隨身子彈的來源（true=自帶 carried，false=局內 raid）
  let noviceRaid = false; // 本局是否在新手保护内
  let raidLedger = {
    entry: {}, boundOut: {}, gunsWithAmmo: new Set(), infAmmo: false,
    slotCarried: { helmet: false, armor: false, backpack: false, weapon: false, magazine: false },
    modCarried: {}, carriedRounds: 0
  };
  let activeCrate = null;
  let nearbyCrate = null;
  let nearbyTerminal = null;
  let activeVehicle = null;
  let nearbyVehicle = null;
  let mobileClimbUp = false;
  let mobileClimbDown = false;
  let currentHallData = null;
  const hallReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let nearbyHallPedestal = null;
  let activeHallRoomId = '';

  // Match / Raid state
  let raidTimeLeft = 600;
  let extractTimer = 0;
  let extractTickAccum = 0;
  let currentExtractPoint = null;
  let extractingAnim = false;
  let matchCinematics = false; // 从界面开局才播动画；测试脚本直接 start 不受影响
  let outroRaf = 0;
  let heldToast = '';
  let blueScore = 0;
  let redScore = 0;
  let arenaTarget = 25;

  // 5v5 Bomb / Demolition Mode State (First to 5 rounds wins!)
  let bombState = {
    round: 1,
    planted: false,
    site: null,
    plantProgress: 0,
    planting: false,
    detonateTimer: 30.0,
    beepAccum: 0,
    roundResetTimer: 0,
    bombMesh: null
  };

  // 3D Shooting Range Timed Challenges
  let rangeChallenge = { active: false, type: '', timeLeft: 0, hits: 0, headshots: 0, shots: 0 };

  // UNIQUE IP TWISTS:
  // 1) Extraction: rift storms that bend gravity and visibility in one district (js/rift_events.js)
  // 2) Arena: Kill-streak "Star Overclock" (星穹超频)
  // 3) 1v1 Duel: 5-Stage Weapon Evolution (宿命武器轮换)
  let overclockTimer = 0;
  let portalCd = 0;
  let starOverlordTimer = 0;
  let duelRingBurnAccum = 0;
  let brRingBurnAccum = 0;
  let brAirdropTimer = 36;
  let brTotalContestants = 16;
  const DUEL_ARSENAL = ['ak47', 'mp5', 'm870', 'revolver357', 'm24'];

  // Entities & FX
  let bots = [];
  let remotePlayers = {}; // id -> { id, name, team, mesh, pos, targetPos, targetYaw, hp, alive }
  let isMultiplayer = false;
  let lastMatchMeta = { mode: 'extraction', mapId: 'cargo_bay', wasMultiplayer: false, difficulty: 'stable', isTutorial: false };
  let stuckAccumSec = 0;
  let lastStuckHintAt = 0;
  let lastSkillCdWarnAt = 0;
  let chatOpen = false;
  let tracers = [];
  let impactDecals = [];
  let droppedMags = [];
  let throwables = [];
  let activeExplosions = [];
  let activeFinishers = [];
  let reactiveKillStage = 0;
  let resonanceCharge = 0; // 0..100 single-slot Resonance Module charge
  let pulseScanTimer = 0;
  let bombCash = 2400; // 5v5 Bomb Round Economy
  let bombAnomaly = null; // Per-round Rift Anomaly
  let bombPhaseRing = null; // 12m Post-Plant 3D Phase Field
  let camShake = 0;
  let camLandDip = 0;
  let lastHurtTime = 0;
  let smokeClouds = [];
  let arenaDrops = [];
  let nearbyArenaDrop = null;
  let scanRing = null;
  let gunMesh = null;
  let katanaMesh = null;
  let muzzleTimer = 0;
  // 槍械皮膚實戰特效脈衝（開火／換彈完成／擊殺進化），驅動 gunMesh.userData.skinFxNodes
  let gunSkinFirePulse = 0;
  let gunSkinEvolvePulse = 0;
  let gunSkinWasReloading = false;
  let slashAnim = 0;
  let meleeComboStep = 0;
  let meleeComboTimer = 0;
  let meleeHoldDone = false;
  let activeSlashStyle = 'slash_r';
  let knifeDrawAnim = 0;
  let knifeDrawDuration = 0.50;
  let knifeDrawClip = 'Draw_Katana';
  let gunDrawAnim = 0;
  const gunDrawDuration = 0.28;
  const _knifeRightTmp = new THREE.Vector3();
  const _knifeLeftTmp = new THREE.Vector3();
  const _camEulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');
  const _espCamFwd = new THREE.Vector3();
  const _espFeet = new THREE.Vector3();
  const _espHead = new THREE.Vector3();
  const _espMid = new THREE.Vector3();
  const _espToT = new THREE.Vector3();
  let _lastEspMs = 0;
  let _lastEspHtml = '';
  const _shellRotVel = new THREE.Vector3(18, 22, 14);
  const _shootMuzzleTmp = new THREE.Vector3();
  const _shortTracerStart = new THREE.Vector3();
  const _shootDirTmp = new THREE.Vector3();
  const shotTargets = [];
  const shotIntersections = [];
  const _shootEndTmp = new THREE.Vector3();
  const _tracerDirTmp = new THREE.Vector3();
  const _tracerNormTmp = new THREE.Vector3();
  const _losSegTmp = new THREE.Vector3();
  const _losDiffTmp = new THREE.Vector3();
  const _losClosestTmp = new THREE.Vector3();
  const _losDirTmp = new THREE.Vector3();
  const _botEyeFrom = new THREE.Vector3();
  const _botEyeTo = new THREE.Vector3();
  const _botAway = new THREE.Vector3();
  const _botDir = new THREE.Vector3();
  const _botPerp = new THREE.Vector3();
  const _botMove = new THREE.Vector3();
  const _botMuzzle = new THREE.Vector3();
  const _botAim = new THREE.Vector3();
  const _botToLast = new THREE.Vector3();
  const _botFlank = new THREE.Vector3();
  const _botToWp = new THREE.Vector3();
  const _BOT_STEER_ANGLES = [0.55, -0.55, 1.08, -1.08, 1.68, -1.68, 2.35, -2.35];
  let _hudEls = null;
  let _hudCache = Object.create(null);
  let _mmCanvas = null;
  let _mmCtx = null;
  let _mmStaticCanvas = null;
  let _mmStaticMapRef = null;
  let _soundRadarEl = null;
  let _lastSoundRadarHtml = '';
  const _colBufA = [];
  const _colBufB = [];
  const _colBufC = [];
  const _vehPosTmp = new THREE.Vector3();
  const _vehCamTmp = new THREE.Vector3();
  const _horizonTintTmp = new THREE.Color();
  let dynamicPixelScale = 1.0;
  let lowFpsStreak = 0;
  let thermalTier = 0;
  let gfxQ = 'high'; // 当前生效的画质档，min 时关掉阴影、粒子、反射与远景
  let studioEnv = null;
  let probeFps = [], probePass = 0;
  let goodFpsStreak = 0;
  // 防畫質來回抽動：升檔後短時間內又掉幀，下次升檔所需穩定時間加倍（4s→8s→…→32s）。
  let upgradeStreakNeed = 10;
  let lastQualityUpgradeAt = -Infinity;
  let vmMuzzleLight = null;
  let vmRimLight = null;
  let holdBreathTimer = 0;
  let breathCooldown = 0;
  let breathPhase = 0;
  let recoilVisualRecover = 0;
  let mpEventsBound = false;
  const _cfxProj = new THREE.Vector3();
  let inspectAnim = 0;
  let inspectDuration = 1.4;
  let gunInspectAnim = 0;
  let gunInspectDuration = 2.55;
  let botReinforceTimer = 65;

  function cancelInspect() {
    gunInspectAnim = 0;
    inspectAnim = 0;
  }

  // 第一人稱持刀動態：步伐擺動＋彈簧慣性（轉視角／橫移／起跳／落地回彈），疊加在各動畫基準姿勢上
  const knifeLoco = { init: false };
  const vmStride = { w: 0, bank: 0 };
  function applyKnifeLocomotion(mesh, dt) {
    const s = knifeLoco;
    const m = (player.knifeCfg || GameData.KNIFE_SKINS.knife_default).motion;
    const vy = player.vel.y;
    if (!s.init) {
      Object.assign(s, {
        init: true, phase: 0, t: 0, move: 0, sprint: 0, strafe: 0, air: 0, slide: 0, act: 0,
        x: 0, y: 0, vx: 0, vy: 0, px: player.pos.x, pz: player.pos.z,
        yaw: player.yaw, pitch: player.pitch, velY: vy, ground: player.onGround
      });
    }
    const h = Math.max(0.001, Math.min(dt, 1 / 30));
    const blend = (cur, to, rate) => cur + (to - cur) * (1 - Math.exp(-rate * h));
    const clamp = (v, m) => Math.max(-m, Math.min(m, v));
    let dx = player.pos.x - s.px, dz = player.pos.z - s.pz;
    if (dx * dx + dz * dz > 4) { dx = 0; dz = 0; } // 重生／傳送不算速度
    const spd = Math.hypot(dx, dz) / Math.max(0.001, dt);
    const lat = (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / Math.max(0.001, dt);
    const sliding = player.slideTimer > 0;
    const grounded = player.onGround && !player.climbing;
    const moving = grounded && !sliding && spd > 0.8;
    const sprinting = moving && !!(keys[kb('sprint')] || joyInput.sprint) && spd > 6;

    s.t += h;
    s.move = blend(s.move, moving ? Math.min(1, spd / 7) : 0, 10);
    s.sprint = blend(s.sprint, sprinting ? 1 : 0, 8);
    s.strafe = blend(s.strafe, clamp(lat / 10, 1), 9);
    s.air = blend(s.air, grounded ? 0 : clamp(-vy * 0.007, 0.055), 12);
    s.slide = blend(s.slide, sliding ? 1 : 0, 12);
    if (moving) s.phase += h * (10.5 + 3.5 * s.sprint) * m.cadence;

    // 彈簧慣性：刀身落後視角與橫移，停下後過衝回彈
    const yawD = Math.atan2(Math.sin(player.yaw - s.yaw), Math.cos(player.yaw - s.yaw));
    const tx = clamp(yawD / h * 0.010, 0.06) - s.strafe * 0.028;
    const ty = clamp(-(player.pitch - s.pitch) / h * 0.008, 0.045);
    if (!s.ground && grounded && s.velY < -3) s.vy -= Math.min(0.85, -s.velY * 0.075); // 落地下沉
    else if (s.ground && !grounded && vy > 3) s.vy -= 0.28; // 起跳瞬間刀身滯後
    s.vx += ((tx - s.x) * 140 - s.vx * 13) * h;
    s.vy += ((ty - s.y) * 140 - s.vy * 13) * h;
    s.x = clamp(s.x + s.vx * h, 0.09);
    s.y = clamp(s.y + s.vy * h, 0.09);
    Object.assign(s, { px: player.pos.x, pz: player.pos.z, yaw: player.yaw, pitch: player.pitch, velY: vy, ground: grounded });

    // 出刀時讓位給揮砍曲線，切刀／檢視時減弱，避免跳格
    const actTo = slashAnim > 0 ? 0 : (knifeDrawAnim > 0 ? 0.35 : (inspectAnim > 0 ? 0.15 : 1));
    s.act = blend(s.act, actTo, actTo < s.act ? 22 : 9);
    const w = s.act;

    const sn = Math.sin(s.phase), sn2 = Math.sin(s.phase * 2), dip = Math.abs(Math.cos(s.phase)) - 0.6;
    const walk = s.move * (1 - s.sprint), run = s.move * s.sprint;
    const idle = (1 - s.move) * (1 - s.slide);
    const breath = Math.sin(s.t * 1.7);
    const tremor = Math.sin(s.t * 38) * s.slide;

    // 各刀自有握姿與擺幅；出刀時隨 w 歸零，讓位給揮砍曲線
    mesh.position.x += w * (m.pos[0] + s.x + sn * (0.022 * walk + 0.048 * run) * m.sway - 0.035 * run + s.strafe * 0.012 - 0.04 * s.slide);
    mesh.position.y += w * (m.pos[1] + s.y + s.air + dip * (0.030 * walk + 0.050 * run) * m.bob - 0.018 * run + breath * 0.005 * idle + 0.02 * s.slide + tremor * 0.0035);
    mesh.position.z += w * (m.pos[2] + sn * (0.018 * walk - 0.085 * run) * m.sway - Math.abs(s.x) * 0.2);
    mesh.rotation.x += w * (m.rot[0] + sn2 * 0.06 * walk * m.bob + (0.20 + sn * 0.30 * m.sway) * run - s.y * 2.2 - s.air * 2.4 + breath * 0.012 * idle);
    mesh.rotation.y += w * (m.rot[1] + sn * (0.10 * walk + 0.17 * run) * m.sway + s.x * 2.4);
    mesh.rotation.z += w * (m.rot[2] + sn * (0.09 * walk + 0.16 * run) * m.flick - 0.22 * run - s.strafe * 0.14 + s.x * 2.0 + 0.35 * s.slide + tremor * 0.012 + Math.sin(s.t * 1.1) * 0.014 * m.flick * idle);
  }

  function equipKnifeMesh() {
    const last = katanaMesh && katanaMesh.parent === viewmodelGroup ? katanaMesh : null;
    if (last) viewmodelGroup.remove(last);
    const mesh = katanaMesh = GameModels.createKnifeModel(player.knifeCfg.id, { withHand: true });
    mesh.position.set(0.32, -0.25, -0.45);
    mesh.rotation.set(0.15, -0.3, 0.25);
    mesh.visible = last ? last.visible : player.slot === 2;
    viewmodelGroup.add(mesh);
    // 開局時刀模尚在下載：到位後就地換上，不必等下一局
    mesh.userData.assetsReady?.then(ok => { if (ok && katanaMesh === mesh && mesh.parent === viewmodelGroup) equipKnifeMesh(); });
  }

  function startKnifeDrawAnim() {
    knifeLoco.init = false;
    const kType = (player.knifeCfg && player.knifeCfg.inspectType) || 'tilt';
    if (kType === 'butterfly') {
      knifeDrawClip = 'Draw_Butterfly';
      knifeDrawDuration = 0.56;
    } else if (kType === 'karambit' || kType === 'kunai') {
      knifeDrawClip = 'Draw_Karambit';
      knifeDrawDuration = 0.48;
    } else {
      knifeDrawClip = 'Draw_Katana';
      knifeDrawDuration = 0.50;
    }
    knifeDrawAnim = knifeDrawDuration;
    slashAnim = 0;
    inspectAnim = 0;
    if (window.GameAudio && GameAudio.knifeDraw) GameAudio.knifeDraw(kType);
  }

  // Automatic Device Input Detection:
  // - Phone / Tablet: Touch controls ON automatically
  // - Non-touch PC: Touch controls OFF
  // - Touchscreen PC ("点击型电脑"): Automatically enables touch controls on touch input & switches back on mouse/keyboard!
  // main.js 在本文件之后载入，这里先用同一套规则：接着鼠标或触控板的触控屏电脑按键鼠处理
  const hasFinePointer = !!(window.matchMedia && window.matchMedia('(any-pointer: fine)').matches);
  const isTouchCapableDevice = (navigator.maxTouchPoints > 0) || ('ontouchstart' in window);
  // Windows／ChromeOS 触控屏电脑永远可以换回鼠标：有些机器的浏览器不会回报「有鼠标」
  const isDesktopOS = /Windows NT|CrOS/i.test(navigator.userAgent);
  const isDedicatedMobileDevice = !isDesktopOS && (/Android|iPhone|iPad|iPod|HarmonyOS/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || (isTouchCapableDevice && !hasFinePointer));
  let mobileMode = isDedicatedMobileDevice || (isTouchCapableDevice && !hasFinePointer);
  let mobileControlsBound = false;
  if (isTouchCapableDevice && !isDedicatedMobileDevice) {
    let lastTouchAt = -9999, mouseTravel = 0;
    // 手指点了「开始」之后改用鼠标：真的移动一小段就换回键鼠，不必先点一下
    window.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') { lastTouchAt = performance.now(); return; }
      if (e.pointerType !== 'mouse' || !mobileMode || performance.now() - lastTouchAt < 500) { mouseTravel = 0; return; }
      mouseTravel += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
      if (mouseTravel < 12) return;
      mouseTravel = 0;
      setMobileMode(false);
    }, { capture: true, passive: true });
    window.addEventListener('pointerup', e => { if (e.pointerType === 'touch') lastTouchAt = performance.now(); }, { capture: true, passive: true });
    window.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') lastTouchAt = performance.now();
      if (e.pointerType === 'touch' && !mobileMode) {
        if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
        setMobileMode(true);
      } else if (e.pointerType === 'mouse' && mobileMode) {
        setMobileMode(false);
      }
    }, { passive: true });
    window.addEventListener('keydown', e => {
      if (mobileMode && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(e.code)) {
        setMobileMode(false);
      }
    });
  }
  const joyInput = { active: false, touchId: null, x: 0, y: 0, sprint: false };
  const lookTouch = { active: false, touchId: null, lastX: 0, lastY: 0 };

  // Input state
  const keys = {};
  let mouseDown = false;
  let lastTime = 0;
  let animId = null;

  const raycaster = new THREE.Raycaster();
  const BOT_NAMES = ['哨兵-01', '猎手-X9', '幽灵协议', '铁卫-04', '叛乱核心', '暗影机兵', '霓虹佣兵', '数据收割者'];
  const ALLY_NAMES = ['回收员-A', '特工-零', '霓虹游侠'];

  function initRenderer() {
    if (renderer) return renderer;
    const canvas = document.getElementById('game-canvas');
    const getVp = () => (window.getGameViewportSize ? window.getGameViewportSize() : { width: window.innerWidth, height: window.innerHeight });
    const dev = window.SZ_DEVICE || {};
    const wantAA = !mobileMode && !dev.isLowEnd;
    const pwrPref = dev.isLowEnd ? 'low-power' : 'high-performance';
    renderer = window.createSafeWebGLRenderer
      ? window.createSafeWebGLRenderer({ canvas, antialias: wantAA, powerPreference: pwrPref })
      : new THREE.WebGLRenderer({ canvas, antialias: wantAA, powerPreference: pwrPref });
    if (!renderer) {
      if (window.showUiToast) window.showUiToast('⚠️ 设备 GPU 内存不足或 WebGL 不可用，请关闭后台应用后重试。', 'error');
      return null;
    }
    window.__szMainRenderer = renderer;
    if (canvas && !canvas._glLossBound) {
      canvas._glLossBound = true;
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        if (window.showUiToast) window.showUiToast('⚠️ 图形上下文受系统回收，正在恢复 3D 画面...', 'warning');
      });
      canvas.addEventListener('webglcontextrestored', () => {
        try {
          const vpR = getVp();
          if (renderer && camera) {
            camera.aspect = vpR.width / Math.max(1, vpR.height);
            camera.updateProjectionMatrix();
            renderer.setSize(vpR.width, vpR.height);
          }
        } catch { }
      });
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const dprCap = dev.isLowEnd ? 1.0 : (mobileMode ? 1.25 : 1.5);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    const vp0 = getVp();
    renderer.setSize(vp0.width, vp0.height);
    applyGraphicsSettings();

    window.addEventListener('resize', () => {
      if (!renderer || !camera) return;
      const vp = getVp();
      camera.aspect = vp.width / vp.height;
      camera.updateProjectionMatrix();
      renderer.setSize(vp.width, vp.height);
    });

    bindInputs();
  }

  function formatBindLabel(action, fallback) {
    const code = kb(action);
    if (window.GameStorage && GameStorage.formatKeyCode && code) return GameStorage.formatKeyCode(code);
    return fallback || code || '?';
  }

  function showInteractPrompt(icon, text) {
    const E = _getHudEls();
    if (!E.ipPrompt) return;
    _hudTxt('ipIco', E.ipIcon, icon || '📦');
    _hudTxt('ipKbd', E.ipKbd, formatBindLabel('interact', 'E'));
    _hudTxt('ipName', E.ipName, text || '');
    if (_hudCache.ipVis !== true) {
      _hudCache.ipVis = true;
      E.ipPrompt.classList.remove('hidden');
    }
  }
  function hideInteractPrompt() {
    const E = _getHudEls();
    if (E.ipPrompt && _hudCache.ipVis !== false) {
      _hudCache.ipVis = false;
      E.ipPrompt.classList.add('hidden');
    }
  }
  function setMobileInteractBtn(visible, text) {
    const E = _getHudEls();
    if (!E.mInteract) return;
    if (visible) {
      if (_hudCache.mIntV !== true) {
        _hudCache.mIntV = true;
        E.mInteract.classList.remove('hidden');
      }
      _hudTxt('mIntT', E.mInteract, text || '');
    } else if (_hudCache.mIntV !== false) {
      _hudCache.mIntV = false;
      E.mInteract.classList.add('hidden');
    }
  }
  function showExtractBox(pct, text, blocked = false, heading = '') {
    const E = _getHudEls();
    if (!E.exBox) return;
    if (_hudCache.exVis !== true) {
      _hudCache.exVis = true;
      E.exBox.classList.remove('hidden');
    }
    const title = heading || (blocked ? '暂时无法撤离' : '撤离中 · 请留在信标范围内');
    _hudTxt('exTitle', E.exTitle, title);
    E.exBox.classList.toggle('blocked', blocked);
    _hudWidth('exW', E.exFill, pct);
    _hudTxt('exCd', E.exCd, text);
  }
  function hideExtractBox() {
    const E = _getHudEls();
    if (E.exBox && _hudCache.exVis !== false) {
      _hudCache.exVis = false;
      E.exBox.classList.add('hidden');
    }
  }

  function renderHudKeyGuide() {
    const primaryKey = formatBindLabel('slot1', '1');
    const meleeKey = formatBindLabel('slot2', '2');
    const primarySlot = document.getElementById('slot-ind-1');
    const meleeSlot = document.getElementById('slot-ind-2');
    if (primarySlot) primarySlot.textContent = `[${primaryKey}] 主武器`;
    if (meleeSlot) meleeSlot.textContent = `[${meleeKey}] 近战武器`;
    const box = document.getElementById('hud-keyguide-box');
    const list = document.getElementById('hud-keyguide-list');
    const toggleBtn = document.getElementById('btn-toggle-keyguide');
    if (!box || !list) return;
    const f = (act, fb) => formatBindLabel(act, fb);
    const chatButton = document.getElementById('btn-hud-chat-open');
    if (chatButton) chatButton.title = `按 ${GameStorage.formatKeyCode(chatOpenKey())} 打开文字聊天`;
    const moveKeys = ['moveForward', 'moveLeft', 'moveBack', 'moveRight'].map(k => f(k)).join(' / ');
    const rows = [
      [moveKeys, '前后左右移动'],
      ['左键 / 右键', '开火 / 开镜瞄准'],
      [f('interact', 'E'), '打开补给站 / 宝箱 / 互动'],
      [f('inventory', 'Tab'), '打开战利品背包'],
      [f('reload', 'R'), '更换弹匣'],
      [f('jump', 'Space'), '跳跃 / 低障攀爬'],
      [f('sprint', 'Shift'), '战术冲刺'],
      [f('slide', 'C'), '战术滑铲'],
      [`${f('leanLeft', 'Z')} / ${f('leanRight', 'X')}`, '左 / 右侧身探头'],
      [f('stealth', 'V'), '静步潜行'],
      [`${primaryKey} / ${meleeKey}`, '主武器 / 近战武器'],
      [f('inspect', 'F'), '武器 3D 检视'],
      [f('skill', 'Q'), '行者战术技能'],
      [`${f('medkit', '4')} / ${f('shield', '5')}`, '急救包 / 护盾充能'],
      [`${f('frag', '6')}/${f('flash', '7')}/${f('smoke', '8')}`, '手雷 / 闪光 / 烟雾'],
      [f('resonance', '9'), '星蚀共鸣大招'],
      [f('map', 'M'), '战术星图'],
      [f('buyMenu', 'B'), '爆破回合商店'],
      ['T', '开麦 / 闭麦语音'],
      [GameStorage.formatKeyCode(chatOpenKey()), '文字聊天'],
      canUseThirdPerson() ? ['K / F5', '切换 第一/第三人称 (猎场)'] : null,
      [f('unstuck', 'U'), '紧急脱困传送'],
      [f('pause', 'P'), '暂停菜单'],
      ['ESC', '关闭背包 / 弹窗']
    ];
    let mini = document.getElementById('hud-keyguide-mini');
    if (!mini) {
      mini = document.createElement('div');
      mini.id = 'hud-keyguide-mini';
      mini.className = 'hud-keys-mini';
      list.before(mini);
    }
    const heal = [`${f('medkit', '4')} ${f('shield', '5')}`, '治疗 / 护盾', 'medkit'];
    const act = mode === 'bomb' ? '安包 / 拆包' : mode === 'br' ? '搜索 / 上车' : mode === 'extraction' ? '搜索物资' : mode === 'range' ? '换枪台' : '捡起武器';
    const second = mode === 'extraction' || mode === 'br' ? [f('inventory', 'Tab'), '打开背包', 'inventory'] : mode === 'bomb' ? [f('buyMenu', 'B'), '买装备', 'buyMenu'] : [f('reload', 'R'), '换弹', 'reload'];
    const known = GameStorage.get().keysLearned || {};
    const left = [[f('interact', 'E'), act, 'interact'], second, [f('skill', 'Q'), '释放技能', 'skill'], heal, [f('map', 'M'), '战术地图', 'map'], [f('pause', 'P'), '暂停', 'pause']].filter(r => !known[r[2]]);
    box.classList.toggle('all-learned', !left.length);
    mini.innerHTML = left.slice(0, 3).map(([k, d]) => `<span><kbd>${k}</kbd>${d}</span>`).join('');
    list.innerHTML = rows.filter(Boolean).map(([k, desc]) =>
      `<div class="hkg-row"><span>${desc}</span><kbd>${k}</kbd></div>`
    ).join('');
    if (toggleBtn && !toggleBtn._bound) {
      toggleBtn._bound = true;
      toggleBtn.addEventListener('click', e => {
        e.stopPropagation();
        const collapsed = box.classList.toggle('collapsed');
        toggleBtn.textContent = collapsed ? '展开' : '收起';
      });
    }
  }

  function kb(action) {
    return (window.GameStorage && GameStorage.getKeybind) ? GameStorage.getKeybind(action) : '';
  }

  let smoothMouseDx = 0;
  let smoothMouseDy = 0;
  let lastRawDx = 0, lastRawDy = 0, lastMouseAt = 0;

  function chatOpenKey() {
    return Object.values(GameStorage.get().keybinds).includes('Enter') ? 'NumpadEnter' : 'Enter';
  }

  function handleBoundOverlayPress(code, repeat = false) {
    if (code === kb('inventory') || code === kb('map') || code === kb('pause')) learnKey(code);
    if (player.down && (code === kb('inventory') || code === kb('map'))) return true;
    if (code === kb('inventory') && !paused && !mapOpen && !chatOpen) {
      if (!repeat && player.hp > 0 && (mode === 'extraction' || mode === 'br' || tutRaid())) {
        if (invOpen) closeInventory();
        else openInventory(null);
      }
      return true;
    }
    if (code === kb('map') && !paused && !invOpen && !chatOpen) {
      if (!repeat && player.hp > 0) toggleTacticalMap();
      return true;
    }
    if (code === kb('pause') && !invOpen && !mapOpen && !chatOpen) {
      if (!repeat && player.hp > 0) {
        if (paused) resume();
        else openPauseMenu();
      }
      return true;
    }
    return false;
  }

  // 按键提示只教没用过的：用过一次就从列表里拿掉
  const KEY_TIPS = ['interact', 'inventory', 'reload', 'buyMenu', 'skill', 'medkit', 'shield', 'map', 'pause'];
  function learnKey(code) {
    if (!code || !running || tutorialActive) return;
    const s = GameStorage.get(), act = KEY_TIPS.find(a => kb(a) === code);
    if (!act || s.keysLearned[act]) return;
    // 只有真的能用的时候按才算学会
    if (act === 'interact' && !nearbyCrate && !nearbyTerminal && !nearbyVehicle && !nearbyArenaDrop && mode !== 'bomb') return;
    s.keysLearned[act] = 1;
    if (act === 'medkit') s.keysLearned.shield = 1;
    if (act === 'shield') s.keysLearned.medkit = 1;
    GameStorage.save();
    renderHudKeyGuide();
  }

  function handleBoundGameplayPress(code) {
    if (!code || paused || invOpen || mapOpen || chatOpen || player.hp <= 0) return false;
    learnKey(code);
    if (player.down) { if (code === kb('interact')) bleedOut(); return true; }
    if (code === kb('interact') && startRescue()) return true;
    let matched = false;
    if (code === kb('stealth') || (kb('stealth') === 'KeyV' && code === 'CapsLock')) {
      player.stealth = !player.stealth;
      const badge = document.getElementById('hud-stealth-badge');
      if (badge) badge.classList.toggle('hidden', !player.stealth);
      showToast(player.stealth ? '🤫 已开启【静步潜行】：脚步静音 · 敌人察觉距离 -40%' : '🏃 已关闭静步潜行');
      return true;
    }
    if (code === kb('unstuck')) {
      triggerEmergencyUnstuck();
      return true;
    }
    if (code === kb('slot1')) { switchSlot(1); matched = true; }
    if (code === kb('slot2')) { switchSlot(2); matched = true; }
    if (code === kb('inspect')) { triggerWeaponInspect(); matched = true; }
    if (code === kb('slide') || (kb('slide') === 'KeyC' && code === 'ControlLeft')) { triggerSlide(); matched = true; }
    if (code === kb('reload')) { startReload(); matched = true; }
    if (code === kb('skill')) { triggerScan(); matched = true; }
    if (code === kb('medkit')) { useMedkit(); matched = true; }
    if (code === kb('shield')) { useShieldCell(); matched = true; }
    if (code === kb('frag')) { throwGadget('frag'); matched = true; }
    if (code === kb('flash')) { throwGadget('flash'); matched = true; }
    if (code === kb('smoke')) { throwGadget('smoke'); matched = true; }
    if (code === kb('interact')) {
      matched = true;
      if (mode === 'hall' && nearbyHallPedestal) {
        cursorFree = true;
        mouseDown = false;
        exitLock();
        if (nearbyHallPedestal.item && nearbyHallPedestal.deposited > 0) {
          if (window.GameUI && GameUI.openItem3DInspect) GameUI.openItem3DInspect(nearbyHallPedestal.item);
        } else if (window.GameUI && GameUI.openHallCabinetModal) {
          GameUI.openHallCabinetModal(nearbyHallPedestal.slotIndex);
        }
      } else if (activeVehicle) {
        exitVehicle();
      } else if (nearbyVehicle && !invOpen) {
        enterVehicle(nearbyVehicle);
      } else if (nearbyTerminal && !nearbyTerminal.used) operateBuildingTerminal(nearbyTerminal);
      else if ((mode === 'extraction' || mode === 'br' || tutRaid()) && nearbyCrate) { if (nearbyCrate.items.length || !unpaidExit()) openInventory(nearbyCrate); }
      else if ((mode === 'arena' || mode === 'duel' || mode === 'bomb') && nearbyArenaDrop) pickupArenaDrop(nearbyArenaDrop);
      else if (mode === 'bomb') tryStartPlantBomb();
    }
    if (mode === 'range') {
      if (code === 'KeyG') { startRangeChallenge('flick'); matched = true; }
      if (code === 'KeyH') { startRangeChallenge('track'); matched = true; }
      if (code === 'KeyJ') { startRangeChallenge('sniper'); matched = true; }
    }
    if (code === kb('resonance')) { activateResonanceModule(); matched = true; }
    if (code === kb('buyMenu') && mode === 'bomb') { toggleBombBuyModal(); matched = true; }
    // 左轮扇射：中键或 N（玩家若已把该键绑给其他动作则让位）
    if (!matched && (code === 'KeyN' || code === 'Mouse2') && !Object.values(GameStorage.get().keybinds).includes(code) && canFanFire()) { startFanFire(); matched = true; }
    return matched;
  }

  function bindInputs() {
    document.getElementById('btn-range-free')?.addEventListener('click', () => finishRangeChallenge(true));
    for (const id of ['range-quick-bar', 'range-challenge-bar']) {
      document.getElementById(id)?.addEventListener('wheel', event => {
        const bar = event.currentTarget;
        if (event.ctrlKey || event.deltaX || bar.scrollWidth <= bar.clientWidth) return;
        event.preventDefault();
        bar.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 18 : 1);
      }, { passive: false });
    }
    window.addEventListener('keydown', e => {
      if (!running) return;
      if (window.__keybindCapturing) return;
      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      if (!chatOpen && (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT')) return;
      const code = e.code;
      if (e.isComposing || e.keyCode === 229) return;
      const chatEnter = code === 'Enter' || code === 'NumpadEnter';
      if (chatOpen && code !== 'Escape' && !chatEnter) return;
      if (handleBoundOverlayPress(code, e.repeat)) { e.preventDefault(); return; }
      if ((paused || mapOpen || invOpen) && code !== 'Escape') return;
      if (!chatOpen && (code === 'Space' || code === 'Tab' || code === kb('jump') || code.startsWith('Arrow'))) {
        e.preventDefault();
      }
      if (!chatOpen) keys[code] = true;

      if (code === 'Backquote' || code === 'AltLeft' || code === 'AltRight') {
        e.preventDefault();
        if (!paused && !invOpen && !chatOpen) {
          if (!cursorFree) {
            cursorFree = true;
            mouseDown = false;
            forceExitAds();
            exitLock();
          } else {
            cursorFree = false;
            requestLock();
          }
        }
        return;
      }

      if (code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        forceExitAds();
        mouseDown = false;
        // Close any open in-game modal/overlay cleanly on ESC!
        if (invOpen) {
          closeInventory();
          return;
        }
        if (mapOpen) {
          closeTacticalMap();
          return;
        }
        if (chatOpen) {
          closeChat();
          return;
        }
        const buyOv = document.getElementById('bomb-buy-modal');
        if (buyOv && !buyOv.classList.contains('hidden')) {
          buyOv.classList.add('hidden');
          requestLock();
          return;
        }
        const friendsOv = document.getElementById('friends-modal');
        if (friendsOv && !friendsOv.classList.contains('hidden')) {
          friendsOv.classList.add('hidden');
          return;
        }
        const cabOv = document.getElementById('hall-cabinet-modal');
        if (cabOv && !cabOv.classList.contains('hidden')) {
          cabOv.classList.add('hidden');
          return;
        }
        const inspOv = document.getElementById('item-3d-inspect-modal');
        if (inspOv && !inspOv.classList.contains('hidden')) {
          const close3d = document.getElementById('btn-item-3d-close');
          if (close3d) close3d.click();
          else inspOv.classList.add('hidden');
          return;
        }
        const guideOv = document.getElementById('mode-guide-modal');
        if (guideOv && !guideOv.classList.contains('hidden')) {
          guideOv.classList.add('hidden');
          if (running && !paused) requestLock();
          return;
        }
        if (paused) {
          resume();
          return;
        }
        if (!invOpen && !chatOpen && !mapOpen && player.hp > 0) {
          openPauseMenu();
        }
        return;
      }

      // If browser natively released pointer lock on ESC, auto-relock on next gameplay keypress without showing cursor
      const modalBlocking = document.querySelector('#friends-modal:not(.hidden), #item-3d-inspect-modal:not(.hidden), #hall-cabinet-modal:not(.hidden)');
      if (!mobileMode && !paused && !invOpen && !chatOpen && !cursorFree && !modalBlocking && document.pointerLockElement !== renderer.domElement) {
        if (code === kb('moveForward') || code === kb('moveLeft') || code === kb('moveBack') || code === kb('moveRight') || code === kb('jump') || code === kb('reload')) {
          requestLock();
        }
      }

      if (code === 'KeyT' && !paused && !invOpen && !mapOpen && !chatOpen && player.hp > 0) {
        e.preventDefault();
        if (window.GameVoice) {
          GameVoice.toggleMic().then(on => {
            showToast(on ? `🎤 语音麦克风已开启（${GameVoice.getChannel() === 'team' ? '👥 队伍频道' : '🌐 全部频道'}）` : '🔇 语音麦克风已关闭');
          });
        }
        return;
      }

      if ((code === 'KeyK' || code === 'F5') && !paused && !invOpen && !mapOpen && !chatOpen && player.hp > 0) {
        e.preventDefault();
        toggleThirdPersonView();
        return;
      }

      if (chatEnter && (chatOpen || code === chatOpenKey()) && !paused && !invOpen) {
        e.preventDefault();
        if (e.repeat) return;
        const chatInput = document.getElementById('hud-chat-input');
        if (!chatInput) return;
        if (!chatOpen) {
          chatOpen = true;
          mouseDown = false;
          forceExitAds();
          chatInput.classList.remove('hidden');
          chatInput.focus();
          exitLock();
        } else {
          const txt = chatInput.value.trim();
          if (txt) {
            const safeTxt = (window.GameData && GameData.filterSensitiveText) ? GameData.filterSensitiveText(txt) : txt;
            if (safeTxt !== txt) showToast('⚠️ 发言含敏感词，已自动过滤为 *');
            const ch = (window.GameVoice && GameVoice.getChannel) ? GameVoice.getChannel() : 'team';
            if (isMultiplayer && window.GameNet && GameNet.isInRoom()) {
              GameNet.sendChat(safeTxt, ch);
            } else {
              const myName = (GameStorage.get().nickname || '我');
              addChatLine(myName, safeTxt, ch);
            }
          }
          chatInput.value = '';
          closeChat();
        }
        return;
      }

      if (paused || invOpen || mapOpen || chatOpen || player.hp <= 0) return;
      if (e.repeat) return;
      if (handleBoundGameplayPress(code)) e.preventDefault();
    });

    window.addEventListener('keyup', e => {
      keys[e.code] = false;
    });

    window.addEventListener('blur', resetGameplayInput);
    document.addEventListener('mouseleave', () => {
      if (document.pointerLockElement) return;
      resetFreeMouse();
      mouseDown = false;
      if (running && lockBroken && !player._windowedAdsToggle) forceExitAds();
    });
    // 单人局切走页面就暂停；联机局停不下来，只清掉按住的键
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || !running) return;
      resetGameplayInput();
      if (isMultiplayer || extractingAnim || mode === 'hall') return;
      if (invOpen) closeInventory();
      if (mapOpen) closeTacticalMap();
      if (chatOpen) closeChat();
      openPauseMenu();
    });

    window.addEventListener('mousedown', e => {
      if (window.__keybindCapturing || !running || extractingAnim) return;
      // Never fire through HUD actions, including while using a free pointer.
      if (e.target.closest?.('button,input,select,textarea,.modal-overlay,.result-card,#hud-minimap-wrap,.skill-chip') || e.sourceCapabilities?.firesTouchEvents) return;
      const mCode = GameStorage.mouseButtonToKeyCode(e.button);
      if (mCode) {
        e.preventDefault();
        if (handleBoundOverlayPress(mCode) || paused || invOpen || mapOpen || chatOpen) return;
        keys[mCode] = true;
        const consumed = handleBoundGameplayPress(mCode);
        if (!consumed && e.button === 1 && !Object.values(GameStorage.get().keybinds).includes(mCode)) {
          switchSlot(player.slot === 1 ? 2 : 1);
        }
        return;
      }
      if (paused || invOpen || mapOpen || chatOpen) return;
      if (!mouseLive()) {
        // If clicking an interactive UI button while cursorFree, let the button handle it!
        if (e.target && e.target.closest && e.target.closest('button, input, select, .modal-card, .modal-overlay, .result-card')) return;
        // Windowed / iframe / non-PointerLock fallback: right-click toggles ADS or triggers Melee Heavy!
        if (e.button === 2) {
          if (player.slot === 2) {
            if (player.fireCooldown <= 0) performMelee(true);
            return;
          }
          if (player.slot === 1 && (!player.reloading || player.ads)) {
            if (player.ads) {
              forceExitAds();
            } else {
              cancelInspect();
              player.ads = true;
              player._windowedAdsToggle = true;
            }
          }
          return;
        }
        cursorFree = false;
        requestLock(true);
        if (e.button === 0 && e.target === renderer.domElement && player.slot === 2) {
          meleeHoldDone = false;
          mouseDown = true;
          if (player.fireCooldown <= 0) performMelee(false);
        }
        return;
      }
      if (lockBroken && !embedded && renderer.domElement.requestPointerLock && performance.now() - lockTriedAt > 5000) requestLock(true); // 备用操作期间顺手重试，能捕获就恢复
      if (e.button === 0) {
        const s = moduleSave();
        if (s.codmProUnlocked && s.codmAutoAdsFire && player.slot === 1 && !player.reloading && gunInspectAnim <= 0 && inspectAnim <= 0) {
          player.ads = true;
          player._codmAutoAds = true;
        }
        meleeHoldDone = false;
        mouseDown = true;
        tryAttack();
      } else if (e.button === 2) {
        if (player.slot === 2) {
          if (player.fireCooldown <= 0) performMelee(true);
        } else if (player.slot === 1) {
          if (player.ads) forceExitAds();
          else if (!player.reloading) { cancelInspect(); player.ads = true; }
        }
      }
    });

    window.addEventListener('mouseup', e => {
      if (running && (e.button === 3 || e.button === 4)) e.preventDefault();
      const mCode = GameStorage.mouseButtonToKeyCode(e.button);
      if (mCode) keys[mCode] = false;
      if (e.button === 0) {
        mouseDown = false;
        meleeHoldDone = false;
        if (player._codmAutoAds) {
          forceExitAds();
        }
      }
      if (e.button === 2 && !player._windowedAdsToggle) forceExitAds();
    });

    window.addEventListener('auxclick', e => {
      if (running && (e.button === 1 || e.button === 3 || e.button === 4)) e.preventDefault();
    });

    window.addEventListener('contextmenu', e => {
      if (running) e.preventDefault();
    });

    window.addEventListener('mousemove', e => {
      if (!running || mobileMode || paused || invOpen || mapOpen || chatOpen || cursorFree || e.sourceCapabilities?.firesTouchEvents) return;
      if (lockBroken && e.target.closest?.('button,input,select,.modal-overlay,#hud-minimap-wrap,.skill-chip')) {
        resetFreeMouse();
        return;
      }
      // Moving to the capture prompt should not change the initial aim.
      if (!mouseLive()) return;
      const free = document.pointerLockElement !== renderer.domElement && trackFreeMouse(e);
      const rawX = free ? free[0] : e.movementX || 0, rawY = free ? free[1] : e.movementY || 0;
      // 快速甩枪只限制单次最大值，不丢弃。只有「上一下还在往另一边移动，突然反向跳出一大段」
      // 才是 Windows 浏览器捕获鼠标时的假信号，手做不出来，这种才忽略
      const glitch = (raw, prev) => Math.abs(raw) > 150 && raw * prev < 0;
      const fake = e.timeStamp - lastMouseAt < 40 && (glitch(rawX, lastRawDx) || glitch(rawY, lastRawDy));
      lastMouseAt = e.timeStamp;
      if (fake) return;
      lastRawDx = rawX;
      lastRawDy = rawY;
      let dx = Math.max(-150, Math.min(150, rawX));
      let dy = Math.max(-150, Math.min(150, rawY));

      const save = GameStorage.get();
      if (save.mouseSmooth) {
        smoothMouseDx = smoothMouseDx * 0.18 + dx * 0.82;
        smoothMouseDy = smoothMouseDy * 0.18 + dy * 0.82;
        dx = smoothMouseDx;
        dy = smoothMouseDy;
      }
      const baseSens = Math.max(0.1, Math.min(3.0, Number(save.sensitivity) || 1.0));
      const adsMult = player.ads ? Math.max(0.1, Math.min(2, Number(save.adsSensitivity) || 0.55)) : 1.0;
      // Calibrated FPS sensitivity curve (0.00175 rad/px @ 1.0 feels crisp & controlled)
      const sens = baseSens * adsMult * 0.00175;
      const ySign = save.invertY ? -1 : 1;
      player.yaw -= dx * sens;
      player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - dy * sens * ySign));
    });

    document.addEventListener('pointerlockerror', () => onLockFail({ name: 'pointerlockerror' }));
    document.addEventListener('pointerlockchange', () => {
      smoothMouseDx = 0;
      smoothMouseDy = 0;
      if (mobileMode) return;
      if (!running) {
        forceExitAds();
        mouseDown = false;
        restoreCursor();
        return;
      }
      const locked = document.pointerLockElement === renderer.domElement;
      if (locked) {
        cursorFree = false;
        lockFail = '';
        lockCounted = true;
        lockBroken = false;
        clearTimeout(lockRetry);
        clearTimeout(lockWatch);
        edgeX = edgeY = 0;
        lastCX = lastCY = null;
        document.body.style.cursor = 'none';
        if (renderer && renderer.domElement) renderer.domElement.style.cursor = 'none';
      } else {
        // Mouse cursor is ALWAYS visible whenever pointer lock is not active (lobby, pause, bag, map, result, etc.)!
        forceExitAds();
        mouseDown = false;
        restoreCursor();
        // When ESC natively exits Pointer Lock during active gameplay, open pause menu & keep mouse visible!
        if (running && !paused && !invOpen && !mapOpen && !chatOpen && !extractingAnim && !cursorFree && player.hp > 0) {
          openPauseMenu();
        }
      }
    });

    const pauseCloseX = document.getElementById('btn-pause-close-x');
    if (pauseCloseX) {
      pauseCloseX.addEventListener('click', e => {
        e.stopPropagation();
        if (paused) resume();
      });
    }

    bindMobileControls();
  }

  function bindMobileControls() {
    if (mobileControlsBound) return;
    mobileControlsBound = true;

    const joyZone = document.getElementById('joy-zone');
    const joyKnob = document.getElementById('joy-knob');
    const lookZone = document.getElementById('look-zone');

    function updateJoy(clientX, clientY) {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = 48;
      const rawDx = clientX - cx;
      const rawDy = clientY - cy;
      const isVL = window.isVirtualLandscape && window.isVirtualLandscape();
      let dx = isVL ? rawDy : rawDx;
      let dy = isVL ? -rawDx : rawDy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      joyInput.x = dx / maxR;
      joyInput.y = dy / maxR;
      joyInput.sprint = dist > maxR * 0.78 && dy < -10;
    }

    joyZone.addEventListener('touchstart', e => {
      if (!running || paused || invOpen) return;
      e.preventDefault();
      if (joyInput.touchId !== null) return;
      const t = e.changedTouches[0];
      joyInput.active = true;
      joyInput.touchId = t.identifier;
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    joyZone.addEventListener('touchmove', e => {
      if (!running || paused || invOpen) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyInput.touchId) updateJoy(t.clientX, t.clientY);
      }
    }, { passive: false });

    const endJoy = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyInput.touchId) {
          joyInput.active = false;
          joyInput.touchId = null;
          joyInput.x = 0;
          joyInput.y = 0;
          joyInput.sprint = false;
          joyKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    joyZone.addEventListener('touchend', endJoy);
    joyZone.addEventListener('touchcancel', endJoy);

    // Right-half touch look
    lookZone.addEventListener('touchstart', e => {
      if (!running || paused || invOpen) return;
      e.preventDefault();
      if (lookTouch.touchId !== null) return;
      const t = e.changedTouches[0];
      lookTouch.active = true;
      lookTouch.touchId = t.identifier;
      lookTouch.lastX = t.clientX;
      lookTouch.lastY = t.clientY;
    }, { passive: false });

    lookZone.addEventListener('touchmove', e => {
      if (!running || paused || invOpen) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouch.touchId) {
          const rawDx = t.clientX - lookTouch.lastX;
          const rawDy = t.clientY - lookTouch.lastY;
          lookTouch.lastX = t.clientX;
          lookTouch.lastY = t.clientY;
          const isVL = window.isVirtualLandscape && window.isVirtualLandscape();
          const dx = isVL ? rawDy : rawDx;
          const dy = isVL ? -rawDx : rawDy;
          const save = GameStorage.get();
          const touchBase = save.touchSensitivity || 1.0;
          const adsMult = player.ads ? Math.max(0.1, Math.min(2, Number(save.adsSensitivity) || 0.55)) : 1.0;
          const sens = touchBase * adsMult * 0.0052;
          player.yaw -= dx * sens;
          player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - dy * sens));
        }
      }
    }, { passive: false });

    const endLook = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouch.touchId) {
          lookTouch.active = false;
          lookTouch.touchId = null;
        }
      }
    };
    lookZone.addEventListener('touchend', endLook);
    lookZone.addEventListener('touchcancel', endLook);

    // Combat & Tactical Touch Buttons
    const isEditingMobileLayout = () => {
      const mcEl = document.getElementById('mobile-controls');
      return !!((mcEl && mcEl.classList.contains('layout-editing')) || document.body.classList.contains('hud-layout-editing'));
    };

    const fireBtn = document.getElementById('m-btn-fire');
    fireBtn.addEventListener('touchstart', e => {
      if (isEditingMobileLayout()) return;
      e.preventDefault();
      e.stopPropagation();
      if (!running || paused || invOpen) return;
      meleeHoldDone = false;
      mouseDown = true;
      tryAttack();
      // 手机：左轮长按开火键触发扇射
      clearTimeout(fanHoldTimer);
      fanHoldTimer = setTimeout(startFanFire, 320);
    }, { passive: false });
    let fanHoldTimer = null;
    const stopFire = () => { mouseDown = false; meleeHoldDone = false; clearTimeout(fanHoldTimer); };
    fireBtn.addEventListener('touchend', stopFire);
    fireBtn.addEventListener('touchcancel', stopFire);
    fireBtn.addEventListener('mousedown', () => { if (!isEditingMobileLayout() && running && !paused && !invOpen) { meleeHoldDone = false; mouseDown = true; tryAttack(); } });
    fireBtn.addEventListener('mouseup', stopFire);

    const bindTap = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      let lastTouchTs = 0;
      el.addEventListener('touchstart', e => {
        if (isEditingMobileLayout()) return;
        e.preventDefault();
        e.stopPropagation();
        lastTouchTs = performance.now();
        fn(el);
      }, { passive: false });
      el.addEventListener('click', e => {
        if (isEditingMobileLayout()) return;
        e.preventDefault();
        e.stopPropagation();
        if (performance.now() - lastTouchTs < 350) return;
        fn(el);
      });
    };

    bindTap('m-btn-ads', el => {
      if (player.slot === 1 && (!player.reloading || player.ads)) {
        player.ads = !player.ads;
        if (player.ads) cancelInspect();
        el.classList.toggle('active-toggle', player.ads);
      }
    });
    bindTap('m-btn-reload', () => startReload());
    bindTap('m-btn-jump', () => {
      if (activeVehicle) return;
      if (!paused && !invOpen && player.hp > 0) {
        jumpOrClimb(getWeightInfo().jumpMult);
      }
    });
    bindTap('m-btn-slide', () => {
      if (activeVehicle) return;
      triggerSlide();
    });
    const mJumpHoldEl = document.getElementById('m-btn-jump');
    if (mJumpHoldEl) {
      mJumpHoldEl.addEventListener('pointerdown', () => { if (activeVehicle) mobileClimbUp = true; }, { passive: true });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => mJumpHoldEl.addEventListener(ev, () => { mobileClimbUp = false; }, { passive: true }));
    }
    const mSlideHoldEl = document.getElementById('m-btn-slide');
    if (mSlideHoldEl) {
      mSlideHoldEl.addEventListener('pointerdown', () => { if (activeVehicle) mobileClimbDown = true; }, { passive: true });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => mSlideHoldEl.addEventListener(ev, () => { mobileClimbDown = false; }, { passive: true }));
    }
    bindTap('m-btn-swap', () => switchSlot(player.slot === 1 ? 2 : 1));
    bindTap('m-btn-inspect', () => triggerWeaponInspect());
    bindTap('m-btn-chat', () => {
      if (paused || invOpen) return;
      const chatInput = document.getElementById('hud-chat-input');
      if (!chatInput) return;
      if (!chatOpen) {
        chatOpen = true;
        mouseDown = false;
        forceExitAds();
        chatInput.classList.remove('hidden');
        chatInput.focus();
      } else {
        closeChat();
      }
    });
    bindTap('m-btn-scan', () => triggerScan());
    bindTap('m-btn-med', () => useMedkit());
    bindTap('m-btn-shield', () => useShieldCell());
    bindTap('m-btn-frag', () => throwGadget('frag'));
    bindTap('m-btn-flash', () => throwGadget('flash'));
    bindTap('m-btn-smoke', () => throwGadget('smoke'));
    bindTap('m-btn-interact', () => {
      if (player.down) { bleedOut(); return; }
      if (!paused && !invOpen && startRescue()) return;
      if (mode === 'hall' && nearbyHallPedestal && !invOpen) {
        if (nearbyHallPedestal.item && nearbyHallPedestal.deposited > 0) {
          if (window.GameUI && GameUI.openItem3DInspect) GameUI.openItem3DInspect(nearbyHallPedestal.item);
        } else if (window.GameUI && GameUI.openHallCabinetModal) {
          GameUI.openHallCabinetModal(nearbyHallPedestal.slotIndex);
        }
      } else if (activeVehicle) {
        exitVehicle();
      } else if (nearbyVehicle && !invOpen) {
        enterVehicle(nearbyVehicle);
      } else if (nearbyTerminal && !nearbyTerminal.used && !invOpen) operateBuildingTerminal(nearbyTerminal);
      else if ((mode === 'extraction' || mode === 'br' || tutRaid()) && nearbyCrate && !invOpen) { if (nearbyCrate.items.length || !unpaidExit()) openInventory(nearbyCrate); }
      else if ((mode === 'arena' || mode === 'duel') && nearbyArenaDrop) pickupArenaDrop(nearbyArenaDrop);
      else if (mode === 'bomb') tryStartPlantBomb();
    });
    const holdBtn = document.getElementById('m-btn-interact');
    if (holdBtn) {
      ['touchstart', 'mousedown'].forEach(ev => holdBtn.addEventListener(ev, () => { interactHeld = true; }, { passive: true }));
      ['touchend', 'touchcancel', 'mouseup', 'mouseleave'].forEach(ev => holdBtn.addEventListener(ev, () => { interactHeld = false; }));
    }
    bindTap('m-btn-map', () => {
      if (!paused && !invOpen && player.hp > 0) toggleTacticalMap();
    });
    bindTap('m-btn-unstuck', () => {
      if (!paused && !invOpen && player.hp > 0) triggerEmergencyUnstuck();
    });
    const mmModeBtn = document.getElementById('btn-minimap-mode');
    if (mmModeBtn) {
      mmModeBtn.addEventListener('click', e => {
        if (isEditingMobileLayout()) return;
        e.stopPropagation();
        minimapLocalMode = !minimapLocalMode;
        const tag = document.getElementById('minimap-mode-tag');
        if (tag) tag.textContent = minimapLocalMode ? '局部雷达' : '全图雷达';
        mmModeBtn.textContent = minimapLocalMode ? '切换全图' : '切换局部';
        if (window.GameAudio && GameAudio.uiClick) GameAudio.uiClick();
        drawMinimap();
      });
    }
    const mmWrap = document.getElementById('hud-minimap-wrap');
    if (mmWrap) {
      mmWrap.addEventListener('click', e => {
        if (isEditingMobileLayout()) return;
        if (e.target && e.target.id === 'btn-minimap-mode') return;
        e.stopPropagation();
        if (running && !paused && !invOpen && player.hp > 0) toggleTacticalMap();
      });
    }
    const tmapCloseBtn = document.getElementById('btn-tmap-close');
    if (tmapCloseBtn) tmapCloseBtn.addEventListener('click', () => closeTacticalMap());
    const tmapClearBtn = document.getElementById('btn-tmap-clear');
    if (tmapClearBtn) {
      tmapClearBtn.addEventListener('click', () => {
        mapWaypoint = null;
        drawTacticalMap();
        showToast('📍 已清除战术标点');
      });
    }
    const setTmapZoom = z => {
      tmapZoom = Math.max(1.0, Math.min(3.2, Number(z.toFixed(1))));
      const maxPan = tacticalHalf() * (1 - 1 / tmapZoom);
      tmapPanX = Math.max(-maxPan, Math.min(maxPan, tmapPanX));
      tmapPanZ = Math.max(-maxPan, Math.min(maxPan, tmapPanZ));
      const lbl = document.getElementById('tmap-zoom-lbl');
      if (lbl) lbl.textContent = tmapZoom.toFixed(1) + '×';
      drawTacticalMap();
    };
    const zIn = document.getElementById('btn-tmap-zoom-in');
    const zOut = document.getElementById('btn-tmap-zoom-out');
    const zReset = document.getElementById('btn-tmap-reset');
    const radarBtn = document.getElementById('btn-tmap-radar');
    radarBtn?.addEventListener('click', () => {
      const dest = mapWaypoint?.extract;
      if (!mapOpen || dest?.exType !== 'lever' || window.__leverExtractUnlocked) return;
      let radar = null, nearest = Infinity;
      for (const term of mapData.terminals) {
        if (term.type !== 'radar' || term.used) continue;
        const d = Math.hypot(player.pos.x - term.x, player.pos.z - term.z);
        if (d < nearest) { radar = term; nearest = d; }
      }
      if (radar) {
        mapWaypoint = { x: radar.x, z: radar.z, returnTo: dest };
        setTmapZoom(1);
      }
    });
    if (zIn) zIn.addEventListener('click', () => setTmapZoom(tmapZoom + 0.5));
    if (zOut) zOut.addEventListener('click', () => setTmapZoom(tmapZoom - 0.5));
    if (zReset) zReset.addEventListener('click', () => { tmapPanX = 0; tmapPanZ = 0; setTmapZoom(1.0); });

    const tmapCanvas = document.getElementById('tactical-map-canvas');
    if (tmapCanvas) {
      let dragStart = null;
      let dragged = false;
      tmapCanvas.addEventListener('wheel', e => {
        e.preventDefault();
        setTmapZoom(tmapZoom + (e.deltaY < 0 ? 0.3 : -0.3));
      }, { passive: false });
      tmapCanvas.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return;
        tmapCanvas.setPointerCapture(e.pointerId);
        dragStart = { id: e.pointerId, x: e.clientX, y: e.clientY, px: tmapPanX, pz: tmapPanZ };
        dragged = false;
      });
      tmapCanvas.addEventListener('lostpointercapture', e => {
        if (dragStart?.id === e.pointerId) dragStart = null;
      });
      tmapCanvas.addEventListener('pointermove', e => {
        if (!dragStart || e.pointerId !== dragStart.id || !mapData) return;
        const isVL = window.isVirtualLandscape && window.isVirtualLandscape();
        const rawDx = e.clientX - dragStart.x;
        const rawDy = e.clientY - dragStart.y;
        const dx = isVL ? rawDy : rawDx;
        const dy = isVL ? -rawDx : rawDy;
        if (Math.hypot(dx, dy) > 6) dragged = true;
        if (dragged && tmapZoom > 1) {
          const rect = tmapCanvas.getBoundingClientRect();
          const logW = Math.max(1, isVL ? rect.height : rect.width);
          const logH = Math.max(1, isVL ? rect.width : rect.height);
          const half = tacticalHalf();
          const worldSpan = (half * 2) / tmapZoom;
          const maxPan = half - worldSpan / 2;
          tmapPanX = Math.max(-maxPan, Math.min(maxPan, dragStart.px - (dx / logW) * worldSpan));
          tmapPanZ = Math.max(-maxPan, Math.min(maxPan, dragStart.pz - (dy / logH) * worldSpan));
          drawTacticalMap();
        }
      });
      tmapCanvas.addEventListener('pointerup', e => {
        if (!dragStart || e.pointerId !== dragStart.id || !mapData || !mapOpen) return;
        if (!dragged) {
          const rect = tmapCanvas.getBoundingClientRect();
          const isVL = window.isVirtualLandscape && window.isVirtualLandscape();
          const nx = isVL
            ? (e.clientY - rect.top) / Math.max(1, rect.height)
            : (e.clientX - rect.left) / Math.max(1, rect.width);
          const ny = isVL
            ? (rect.right - e.clientX) / Math.max(1, rect.width)
            : (e.clientY - rect.top) / Math.max(1, rect.height);
          if (nx < 0 || nx > 1 || ny < 0 || ny > 1) { dragStart = null; return; }
          mapWaypoint = tacticalPin(nx, ny, Math.max(1, isVL ? rect.height : rect.width));
          if (window.GameAudio && GameAudio.uiClick) GameAudio.uiClick();
          drawTacticalMap();
        }
        dragStart = null;
      });
    }
    bindTap('m-btn-bag', () => {
      if ((mode === 'extraction' || mode === 'br' || tutRaid()) && !paused && player.hp > 0) {
        if (invOpen) closeInventory();
        else openInventory(null);
      }
    });
    const triggerPauseMenu = () => {
      if (!running) return;
      if (mapOpen) { closeTacticalMap(); return; }
      if (invOpen) { closeInventory(); return; }
      openPauseMenu();
    };
    bindTap('m-btn-pause', triggerPauseMenu);
    bindTap('btn-hud-quick-pause', triggerPauseMenu);
  }

  function applyMobileModeUI() {
    document.body.classList.toggle('mobile-mode', mobileMode);
    const mc = document.getElementById('mobile-controls');
    if (mc) mc.classList.toggle('hidden', !mobileMode || !running);
    const micBtn = document.getElementById('btn-hud-mic');
    if (micBtn && mobileMode) micBtn.textContent = micBtn.textContent.replace(/\s*\[T\]/g, '');
  }

  function setMobileMode(val) {
    mobileMode = !!val;
    applyMobileModeUI();
    if (tutorialActive) renderTutorialHUD();
  }

  let lockFail = '', lockRetry = 0, lockByClick = false, lockTriedAt = 0;
  // 浏览器彻底不允许锁定鼠标时（内嵌页面、旧浏览器），改用未锁定的移动量操作，保证还能打
  let lockBroken = false;
  // byClick：玩家点了画面才请求的。只有这种连续失败才算浏览器真的不允许
  let lockWatch = 0, lockCounted = true, edgeX = 0, edgeY = 0, lastCX = null, lastCY = null;
  const embedded = (() => { try { return window.self !== window.top; } catch { return true; } })();
  function requestLock(byClick = false) {
    if (mobileMode || (lockBroken && !byClick)) return;
    // Repeated movement keys must not cancel a pending click watchdog.
    if (!byClick && lockByClick && !lockCounted && performance.now() - lockTriedAt < 1000) return;
    const el = renderer && renderer.domElement;
    if (!el) return;
    lockByClick = byClick === true;
    lockTriedAt = performance.now();
    lockCounted = false;
    clearTimeout(lockWatch);
    if (!el.requestPointerLock) { useFreeMouse(); return; }
    // 有些内嵌浏览器既不成功也不报错，等一会儿没动静就当作失败
    if (byClick) lockWatch = setTimeout(() => {
      if (needsLock() && document.hasFocus()) useFreeMouse();
      else lockCounted = true;
    }, 900);
    try {
      const res = el.requestPointerLock();
      if (res && typeof res.catch === 'function') res.catch(onLockFail);
    } catch (e) { onLockFail(e); }
  }
  function useFreeMouse() {
    clearTimeout(lockWatch);
    clearTimeout(lockRetry);
    lockCounted = true;
    if (lockBroken) return;
    lockBroken = true;
    resetFreeMouse();
    lockHintUntil = performance.now() + 3200;
  }
  function onLockFail(err) {
    if (!running || document.pointerLockElement === renderer.domElement) return;
    const msg = String((err && (err.name + ' ' + err.message)) || '');
    clearTimeout(lockRetry);
    if (!document.hasFocus()) { lockCounted = true; return; }
    if (/exited the lock|before this request/i.test(msg) && !lockByClick) {
      // 按 Esc 后浏览器会冷却约 1 秒才允许再次捕获：到点自动再试一次
      lockFail = '浏览器刚释放了鼠标，约 1 秒后会自动重试，也可以再点一次画面';
      lockRetry = setTimeout(() => { if (needsLock()) requestLock(); }, 1250);
      return;
    }
    // 同一次请求可能同时触发事件、异常和超时，只算一次
    if (!lockByClick || lockCounted) return;
    useFreeMouse();
  }
  // 备用操作：鼠标没有被捕获，碰到窗口边缘就停住，所以靠边时持续转动
  function trackFreeMouse(e) {
    const W = window.innerWidth, H = window.innerHeight, zone = (p, size) => {
      const band = Math.max(28, size * 0.07);
      return p < band ? -Math.min(1, 1 - p / band) : p > size - band ? Math.min(1, 1 - (size - p) / band) : 0;
    };
    edgeX = zone(e.clientX, W);
    edgeY = zone(e.clientY, H) * 0.6;
    const mv = [lastCX == null ? 0 : e.clientX - lastCX, lastCY == null ? 0 : e.clientY - lastCY];
    lastCX = e.clientX;
    lastCY = e.clientY;
    return mv;
  }
  function edgeTurn(dt) {
    if (!lockBroken || (!edgeX && !edgeY)) return;
    if (!document.hasFocus() || !needsLock()) { resetFreeMouse(); return; }
    const s = GameStorage.get(), k = Math.max(0.4, Math.min(2, Number(s.sensitivity) || 1)) * (player.ads ? 0.4 : 1) * 2.6 * Math.min(dt, 0.05);
    player.yaw -= edgeX * k;
    player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - edgeY * k * (s.invertY ? -1 : 1)));
  }
  const mouseLive = () => lockBroken || document.pointerLockElement === renderer.domElement;
  // 正在战斗却没有捕获到鼠标
  function needsLock() {
    return running && !mobileMode && !paused && !invOpen && !mapOpen && !chatOpen && !cursorFree && !extractingAnim &&
      player.hp > 0 && document.pointerLockElement !== renderer.domElement &&
      !document.querySelector('.modal-overlay:not(.hidden)') && !document.body.classList.contains('hud-layout-editing');
  }
  function syncLockHint() {
    if (!window.GameNavHud) return;
    const need = needsLock();
    document.body.classList.toggle('mouse-fallback', need && lockBroken);
    if (!need || (lockBroken && performance.now() > lockHintUntil)) return GameNavHud.lockHint('');
    if (lockBroken) GameNavHud.lockHint('备用操作已启用', '移动鼠标转向，靠近边缘持续转动');
    else GameNavHud.lockHint('点击画面启用鼠标', lockFail);
  }
  let lockHintUntil = 0;

  // 兑换码给的战斗辅助只在没有真人的局里生效，用过的那一局不计排位分
  let assistUsed = false;
  function moduleSave() {
    if (isMultiplayer) return {};
    const s = (window.GameStorage && GameStorage.get) ? GameStorage.get() : {};
    if (running && (s.codmProUnlocked || s.zeroTrackUnlocked) &&
      (s.redeemZeroRecoil !== false || s.redeemInfAmmo !== false || s.codmNoSpread !== false || s.redeemEsp !== false ||
       (s.codmProUnlocked && (s.redeemAutoAim !== false || s.codmAutoAdsFire)) || (s.zeroTrackUnlocked && (s.zeroTrackEnabled || s.zeroGuideEnabled !== false)))) assistUsed = true;
    return s;
  }
  // 普通的开镜轻微跟随：排位局里电脑端一律不生效，手机端只对人机生效
  function adsAssistAllowed(s) {
    if (s.adsAimAssist === false) return false;
    if (s.rankedEnabled === false || mode === 'range' || mode === 'duel' || tutorialActive) return true;
    return mobileMode && !isMultiplayer;
  }
  function aimAssistOn() {
    moduleSave();
    return assistUsed || (!mobileMode && GameStorage.get().adsAimAssist !== false);
  }

  function hasAnyRedeemCode() {
    const s = moduleSave();
    return !!(s.codmProUnlocked || s.zeroTrackUnlocked);
  }

  function isRedeemZeroRecoilOn() {
    const s = moduleSave();
    return !!(s.codmProUnlocked || s.zeroTrackUnlocked) && s.redeemZeroRecoil !== false;
  }

  function isRedeemInfAmmoOn() {
    const s = moduleSave();
    return !!(s.codmProUnlocked || s.zeroTrackUnlocked) && s.redeemInfAmmo !== false;
  }

  function isRedeemNoSpreadOn() {
    const s = moduleSave();
    return !!(s.codmProUnlocked || s.zeroTrackUnlocked) && s.codmNoSpread !== false;
  }

  function isRedeemEspOn() {
    const s = moduleSave();
    return !!(s.codmProUnlocked || s.zeroTrackUnlocked) && s.redeemEsp !== false;
  }

  function clearEspOverlay() {
    const layer = document.getElementById('hud-esp-layer');
    if (layer && layer.childElementCount > 0) layer.innerHTML = '';
  }

  function updateRedeemEspOverlay() {
    const layer = document.getElementById('hud-esp-layer');
    if (!layer) return;
    if (!running || paused || invOpen || extractingAnim || !camera || !isRedeemEspOn()) {
      if (layer.childElementCount > 0 || _lastEspHtml) {
        layer.innerHTML = '';
        _lastEspHtml = '';
      }
      return;
    }
    const nowEsp = performance.now();
    if (nowEsp - _lastEspMs < 33) return;
    _lastEspMs = nowEsp;
    const vpEsp = window.getGameViewportSize ? window.getGameViewportSize() : { width: window.innerWidth, height: window.innerHeight };
    const w = vpEsp.width;
    const h = vpEsp.height;
    const camPos = camera.position;
    _espCamFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const htmlParts = [];
    const appendTarget = (name, hp, maxHp, tx, ty, tz) => {
      _espMid.set(tx, ty + 1.25, tz);
      _espToT.subVectors(_espMid, camPos);
      const dist = _espToT.length();
      if (dist < 0.8 || dist > 180) return;
      if (_espCamFwd.dot(_espToT) / dist <= 0.05) return;
      _espFeet.set(tx, ty, tz).project(camera);
      _espHead.set(tx, ty + 1.85, tz).project(camera);
      if (_espFeet.z > 1 || _espHead.z > 1) return;
      const sx = (_espHead.x * 0.5 + 0.5) * w;
      const syTop = (-_espHead.y * 0.5 + 0.5) * h;
      const syBot = (-_espFeet.y * 0.5 + 0.5) * h;
      const boxH = Math.max(20, Math.min(h * 0.8, syBot - syTop));
      const boxW = Math.max(14, boxH * 0.52);
      const left = sx - boxW * 0.5;
      const top = syTop;
      if (left + boxW < 0 || left > w || top + boxH < 0 || top > h) return;
      const hpPct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)));
      const vis = hasLineOfSight(camPos, _espMid);
      const safeName = String(name || '敌方').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      htmlParts.push(
        `<div class="esp-box${vis ? ' visible' : ''}" style="left:${left.toFixed(1)}px;top:${top.toFixed(1)}px;width:${boxW.toFixed(1)}px;height:${boxH.toFixed(1)}px;">` +
        `<div class="esp-label">${safeName} · ${Math.round(dist)}m</div>` +
        `<div class="esp-hp-bg"><div class="esp-hp-fill" style="width:${hpPct}%;"></div></div>` +
        `</div>`
      );
    };
    for (const b of bots) {
      if (!b.alive || b.team === 'ally') continue;
      const bp = b.mesh ? b.mesh.position : b.pos;
      appendTarget(b.name || '敌方行者', b.hp || 0, b.maxHp || 100, bp.x, bp.y, bp.z);
    }
    if (isMultiplayer) {
      for (const rp of Object.values(remotePlayers)) {
        if (!rp.alive || rp.friendly) continue;
        const rpp = rp.mesh ? rp.mesh.position : rp.pos;
        appendTarget(rp.name || '敌方玩家', rp.hp || 100, 100, rpp.x, rpp.y, rpp.z);
      }
    }
    const nextHtml = htmlParts.join('');
    if (nextHtml !== _lastEspHtml) {
      _lastEspHtml = nextHtml;
      layer.innerHTML = nextHtml;
    }
  }

  function forceExitAds() {
    player.ads = false;
    player._codmAutoAds = false;
    player._windowedAdsToggle = false;
    adsBlend = 0;
    const scopeOv = document.getElementById('scope-overlay');
    if (scopeOv) {
      scopeOv.classList.add('hidden');
      scopeOv.classList.remove('active');
      scopeOv.style.background = '';
    }
    const ch = document.getElementById('crosshair');
    if (ch) {
      ch.classList.remove('hidden');
      ch.classList.remove('ads');
    }
    if (gunMesh && player.slot === 1) gunMesh.visible = true;
    const mAds = document.getElementById('m-btn-ads');
    if (mAds) mAds.classList.remove('active-toggle');
  }

  function restoreCursor() {
    document.body.style.cursor = '';
    if (renderer && renderer.domElement) renderer.domElement.style.cursor = '';
  }

  function exitLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch { }
    }
    restoreCursor();
  }

  // ==================== START & STOP ====================
  function closeChat() {
    chatOpen = false;
    const chatInput = document.getElementById('hud-chat-input');
    if (chatInput) { chatInput.classList.add('hidden'); chatInput.blur(); }
    requestLock();
  }

  function toggleTacticalMap() {
    if (mapOpen) closeTacticalMap();
    else openTacticalMap();
  }

  function openTacticalMap() {
    if (!running || !mapData || paused || invOpen || chatOpen) return;
    cancelInspect();
    mapOpen = true;
    resetGameplayInput();
    clearEspOverlay();
    exitLock();
    const ov = document.getElementById('tactical-map-overlay');
    if (ov) ov.classList.remove('hidden');
    const titleEl = document.getElementById('tmap-title');
    document.getElementById('tmap-extract-legend')?.classList.toggle('hidden', !mapData.extractPoints.length);
    if (titleEl) {
      const mInfo = (GameData.MAPS && GameData.MAPS[currentMapId]) || {};
      titleEl.textContent = mInfo.name || '断层战区';
    }
    drawTacticalMap();
  }

  function closeTacticalMap() {
    mapOpen = false;
    const ov = document.getElementById('tactical-map-overlay');
    if (ov) ov.classList.add('hidden');
    if (running && !paused && !invOpen && !chatOpen && !cursorFree) requestLock();
  }

  function addChatLine(from, text, channel = 'all') {
    const log = document.getElementById('hud-chat-log');
    if (!log) return;
    const div = document.createElement('div');
    div.className = 'chat-line';
    const tag = channel === 'team'
      ? '<span style="color:#18ffa8;font-weight:800;">[队伍]</span> '
      : '<span style="color:#2cf4ff;font-weight:800;">[全部]</span> ';
    const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const safeText = (from !== '系统' && window.GameData && GameData.filterSensitiveText) ? GameData.filterSensitiveText(text) : text;
    div.innerHTML = `${tag}<b style="color:#ffd038;">${esc(from || '玩家')}:</b> ${esc(safeText)}`;
    log.appendChild(div);
    while (log.children.length > 7) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function bindCommsButtons() {
    const micBtn = document.getElementById('btn-hud-mic');
    const spkBtn = document.getElementById('btn-hud-spk');
    const chBtn = document.getElementById('btn-hud-channel');
    const chatBtn = document.getElementById('btn-hud-chat-open');
    if (micBtn && !micBtn._bound) {
      micBtn._bound = true;
      micBtn.addEventListener('click', e => {
        if (document.body.classList.contains('hud-layout-editing')) return;
        e.stopPropagation();
        if (window.GameVoice) {
          GameVoice.toggleMic().then(on => {
            showToast(on ? `🎤 语音麦克风已开启（${GameVoice.getChannel() === 'team' ? '👥 队伍频道' : '🌐 全部频道'}）` : '🔇 语音麦克风已关闭');
          });
        }
      });
    }
    if (spkBtn && !spkBtn._bound) {
      spkBtn._bound = true;
      spkBtn.addEventListener('click', e => {
        if (document.body.classList.contains('hud-layout-editing')) return;
        e.stopPropagation();
        if (window.GameVoice) {
          const on = GameVoice.toggleSpeaker();
          showToast(on ? '🔊 已开启队友语音听筒' : '🔇 已静音队友语音');
        }
      });
    }
    if (chBtn && !chBtn._bound) {
      chBtn._bound = true;
      chBtn.addEventListener('click', e => {
        if (document.body.classList.contains('hud-layout-editing')) return;
        e.stopPropagation();
        if (window.GameVoice) {
          const ch = GameVoice.toggleChannel();
          showToast(ch === 'team' ? '👥 已切换至【仅队友语音/文字】' : '🌐 已切换至【全部频道语音/文字】');
        }
      });
    }
    if (chatBtn && !chatBtn._bound) {
      chatBtn._bound = true;
      chatBtn.addEventListener('click', e => {
        if (document.body.classList.contains('hud-layout-editing')) return;
        e.stopPropagation();
        const chatInput = document.getElementById('hud-chat-input');
        if (!chatInput) return;
        if (!chatOpen) {
          chatOpen = true;
          mouseDown = false;
          forceExitAds();
          chatInput.classList.remove('hidden');
          chatInput.focus();
          exitLock();
        } else {
          closeChat();
        }
      });
    }
    if (window.GameVoice) GameVoice.refreshVoiceUI();
  }

  // ── 第三人称移动动画：跑步／跳跃／滑铲（以旁观者观感为准）──
  // 雙腿為「髖—膝—踝」三節，以兩段 IK 追蹤腳踝目標；步相只由實測位移推進，支撐腳不打滑。
  const _locoE = new THREE.Euler(), _locoQ = new THREE.Quaternion(), _locoP = new THREE.Quaternion();
  const locoSmooth = t => { t = t < 0 ? 0 : (t > 1 ? 1 : t); return t * t * (3 - 2 * t); };
  const locoClamp = (v, a, b) => v < a ? a : (v > b ? b : v);
  const locoRamp = (v, on, dt, inT, outT) => on ? Math.min(1, v + dt / inT) : Math.max(0, v - dt / outT);

  // 單腿步態（相對髖部的腳底軌跡）：支撐期與實際位移等速後移，由腳跟滾到腳尖離地；擺動期收腿、提膝、前送。
  // 回傳 z＝腳掌前後位置、lift＝離地淨高、pitch＝腳掌俯仰（正值為腳尖朝下）
  function locoStep(p, g) {
    if (p < g.beta) {
      const u = p / g.beta;
      return {
        z: g.front - (g.front + g.rear) * u, lift: 0,
        pitch: g.strike * (1 - locoSmooth(u / 0.22)) + g.push * Math.pow(locoSmooth((u - 0.5) / 0.5), 1.3)
      };
    }
    const v = (p - g.beta) / (1 - g.beta);
    return {
      z: -g.rear + (g.front + g.rear) * (1 - Math.cos(Math.PI * v)) / 2 + 0.05 * g.run * Math.sin(Math.PI * v) * v,
      lift: g.lift * Math.pow(Math.sin(Math.PI * v), 0.9),
      pitch: g.push * (1 - locoSmooth(v / 0.75)) + 0.35 * g.run * Math.sin(Math.PI * Math.min(1, v / 0.6))
        + g.strike * locoSmooth((v - 0.6) / 0.4)
    };
  }

  // 兩段 IK：foot 為腳掌相對髖樞軸的目標（y 為地面高度），以腳尖或腳跟為支點換算腳踝，再反解髖、膝、踝角度
  function locoLeg(rig, foot) {
    const { x, z, pitch } = foot, sin = Math.sin(pitch), cos = Math.cos(pitch);
    const tip = pitch > 0 ? rig.toe : rig.heel;
    const az = z + tip * (1 - cos) + rig.sole * sin;
    let h = Math.hypot(x, Math.min(-0.05, foot.y + rig.sole * cos + tip * sin));
    const max = (rig.thigh + rig.shin) * 0.998, min = Math.abs(rig.thigh - rig.shin) + 0.10;
    // 搆不到時保留前後位置、抬高腳踝，支撐腳才不會被身體拖著滑
    if (Math.hypot(h, az) > max) h = Math.sqrt(Math.max(max * max - az * az, 0.04));
    const d = locoClamp(Math.hypot(h, az), min, max);
    const knee = Math.PI - Math.acos(locoClamp((rig.thigh ** 2 + rig.shin ** 2 - d * d) / (2 * rig.thigh * rig.shin), -1, 1));
    const hip = -Math.atan2(az, h) - Math.acos(locoClamp((rig.thigh ** 2 + d * d - rig.shin ** 2) / (2 * rig.thigh * d), -1, 1));
    return { hip, out: Math.atan2(x, h), knee, ankle: pitch - hip - knee };
  }

  function updateLocoState(mesh, isCrouching, animExtra) {
    const now = performance.now() * 0.001;
    const p = mesh.position, ry = mesh.rotation.y;
    let st = mesh.userData._loco;
    const elapsed = st ? now - st.t : 0;
    const sliding = !!animExtra.sliding, airborne = !!animExtra.airborne && !sliding;
    if (!st || elapsed > 0.25) {
      // 首帧或长时间未更新（隐藏／远距剔除）：直接对齐当前状态，避免从旧姿势补间
      st = mesh.userData._loco = {
        t: now, x: p.x, y: p.y, z: p.z, yaw: ry, yawVel: 0, vf: 0, vs: 0, dist: 0, dt: 0.016,
        phase: st ? st.phase : 0, moveW: 0, hipYaw: 0, bank: 0, dir: 1, tilt: null,
        slideP: sliding ? 1 : 0, crouchP: isCrouching && !sliding ? 1 : 0, airP: airborne ? 1 : 0,
        air: airborne, airT: 0, minVy: 0, landT: 9, landS: 0, takeT: 9, lead: 0,
        knifeW: st && animExtra.melee ? 1 : 0, fwdW: 1, slashW: 0, aim: animExtra.pitch || 0
      };
      return st;
    }
    st.dist = 0;
    if (!(elapsed > 0.001)) { st.dt = 0; return st; }
    const dt = st.dt = Math.min(elapsed, 0.1);
    const sc = mesh.scale.x || 1;
    let dx = p.x - st.x, dz = p.z - st.z, dy = p.y - st.y;
    if (Math.hypot(dx, dz) > elapsed * 30 + 0.1) { dx = 0; dz = 0; dy = 0; }
    st.x = p.x; st.y = p.y; st.z = p.z; st.t = now;
    const k = 1 - Math.exp(-14 * dt);
    const c = Math.cos(ry), s = Math.sin(ry);
    st.vf += ((dx * s + dz * c) / elapsed / sc - st.vf) * k;
    st.vs += ((dx * c - dz * s) / elapsed / sc - st.vs) * k;
    st.dist = Math.hypot(dx, dz) / sc;
    let dYaw = ry - st.yaw;
    dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
    st.yaw = ry;
    st.yawVel += (locoClamp(dYaw / elapsed, -10, 10) - st.yawVel) * (1 - Math.exp(-9 * dt));

    const velY = animExtra.velY || dy / elapsed;
    if (airborne) {
      if (!st.air) {
        st.airT = 0; st.minVy = 0; st.lead = st.phase < 0.5 ? 0 : 1;
        if (velY > 1) st.takeT = 0;
      }
      st.airT += dt;
      st.minVy = Math.min(st.minVy, velY);
    } else if (st.air && !sliding && st.airT > 0.12) {
      st.landT = 0;
      st.landS = locoClamp(Math.max(-st.minVy / 11, (animExtra.landDip || 0) / 0.24), 0.3, 1);
    }
    st.air = airborne;
    st.takeT += dt;
    st.landT += dt;
    st.slideP = locoRamp(st.slideP, sliding, dt, 0.14, 0.28);
    st.crouchP = locoRamp(st.crouchP, isCrouching && !sliding && !airborne, dt, 0.16, 0.2);
    st.airP = locoRamp(st.airP, airborne, dt, 0.12, 0.07);
    st.knifeW = locoRamp(st.knifeW, !!animExtra.melee && !sliding, dt, 0.18, 0.14);
    return st;
  }

  function animateBlenderWalker(mesh, speedRatio, walkPhase, isAiming = false, isCrouching = false, animExtra = {}) {
    if (!mesh) return;
    const sw = Math.min(1.0, Math.max(0.0, speedRatio));
    const nowT = performance.now() * 0.001;
    const idleBreath = Math.sin(nowT * 2.3);
    const idleSway = Math.cos(nowT * 1.25);
    const isSliding = !!animExtra.sliding;
    const isInspecting = !!animExtra.inspecting;
    const isReloading = !!animExtra.reloading;
    const isMelee = !!animExtra.melee;
    const slashVal = Math.max(0, Math.min(1, animExtra.slash || 0));
    const recoil = Math.max(0, Math.min(1, animExtra.recoil || 0));
    const ap = mesh.userData && mesh.userData.animParts;
    const twoHanded = !!(mesh.userData && mesh.userData.twoHandedGun) && !isMelee;
    const st = updateLocoState(mesh, isCrouching, animExtra);
    const knifeSpeed = Math.hypot(st.vf, st.vs);
    const knifeSprint = locoSmooth((knifeSpeed - 8.2) / 3);
    const idleEligible = st.moveW < 0.06 && !isSliding && !st.air && !isCrouching &&
      !isAiming && !isReloading && !isInspecting && recoil < 0.015 && slashVal <= 0;
    st.idleW = (st.idleW || 0) + ((idleEligible ? 1 : 0) - (st.idleW || 0)) *
      (1 - Math.exp(-(idleEligible ? 2.4 : 14) * st.dt));

    // 二次物理（发丝／披风／靴底贴地）须读取本帧最终骨架，故在主姿势写完后调用
    const runSecondary = (airborne, soleLift = 0) => {
      if (window.GameModels && GameModels.updateCharacterSecondaryMotion) {
        GameModels.updateCharacterSecondaryMotion(mesh, {
          dt: animExtra.dt,
          yawVel: animExtra.yawVel,
          moveSpeed: isSliding ? 0.95 : (sw >= 0.08 ? sw : 0),
          velY: animExtra.velY || 0,
          airborne,
          soleLift,
          time: nowT,
          isLobby: false
        });
      }
    };

    const rootChild = mesh.children && mesh.children[0];
    if (!ap || !ap.legL?.rig || !ap.legR?.rig || !rootChild) {
      // 完整模型載入前，暫用角色也必須在滑鏟結束後恢復命中區。
      const slide = locoSmooth(st.slideP);
      syncPoseHitboxes(mesh, 0.30 * locoSmooth(st.crouchP) * (1 - slide), slide);
      GameModels.updateCharacterIdleMotion(mesh, { time: nowT, isLobby: false, weight: st.idleW });
      // 旧版程序化人形：仅保留基础摆腿（二次物理的步幅先算，再由下面覆盖）
      if (mesh.userData.knifeMotion) {
        const free = isMelee && !slashVal && !isAiming && !isInspecting ? 1 : 0;
        const stride = Math.sin(walkPhase);
        const run = locoSmooth(st.knifeW) * sw * (1 - slide) * (1 - locoSmooth(st.airP)) * free;
        GameModels.updateThirdPersonKnifeMotion(mesh, st.dt, walkPhase, stride, run, knifeSprint, slide * free, nowT);
      }
      runSecondary(st.air);
      const legL = mesh.getObjectByName('legL');
      const legR = mesh.getObjectByName('legR');
      if (legL && legR) {
        const sn = sw >= 0.08 ? Math.sin(walkPhase) * 0.55 * sw : idleSway * 0.03;
        legL.rotation.x = isSliding ? -1.0 : sn;
        legR.rotation.x = isSliding ? 0.6 : -sn;
      }
      return;
    }
    const base = rootChild.userData;
    if (base._baseY == null) {
      base._baseX = rootChild.position.x;
      base._baseY = rootChild.position.y;
      base._baseRY = rootChild.rotation.y;
      base._baseRZ = rootChild.rotation.z;
    }
    const dt = st.dt;
    const legs = [ap.legL, ap.legR];
    const H = ap.legL.y, size = H / 0.91;

    // ── 状态权重 ──
    const slide = locoSmooth(st.slideP);
    const air = locoSmooth(st.airP) * (1 - slide);
    const crouch = locoSmooth(st.crouchP) * (1 - slide);
    // 跟隨實際下蹲過渡，腿部代理盒底端維持在腳底。
    syncPoseHitboxes(mesh, 0.30 * crouch, slide);
    const getUp = (!isSliding && st.slideP > 0) ? Math.sin(Math.PI * (1 - st.slideP)) : 0;
    const take = st.takeT < 0.2 ? Math.sin(Math.PI * st.takeT / 0.2) : 0;
    let land = 0;
    if (st.landT < 0.08) land = st.landS * Math.sin(st.landT / 0.08 * Math.PI / 2);
    else if (st.landT < 0.42) {
      const u = (st.landT - 0.08) / 0.34;
      land = st.landS * (1 - locoSmooth(u / 0.8)) - (u > 0.8 ? st.landS * 0.07 * Math.sin((u - 0.8) / 0.2 * Math.PI) : 0);
    }
    land *= (1 - slide) * (1 - air);
    const vyN = locoClamp((animExtra.velY || 0) / 6, -1, 1);
    const up = Math.max(0, vyN), fall = Math.max(0, -vyN), apex = 1 - Math.abs(vyN);

    // ── 步态（相位由实测位移推进）──
    const speed = knifeSpeed;
    st.moveW += (locoSmooth((speed - 0.25) / 1.6) - st.moveW) * (1 - Math.exp(-11 * dt));
    if (speed > 0.3) st.dir = st.vf < -0.35 * speed ? -1 : 1;
    const dirAng = speed > 0.3 ? Math.atan2(st.vs * st.dir, st.vf * st.dir) : 0;
    st.hipYaw += (locoClamp(dirAng, -0.85, 0.85) * st.moveW - st.hipYaw) * (1 - Math.exp(-10 * dt));
    const res = locoClamp(dirAng - st.hipYaw, -1.2, 1.2);
    const kSpd = locoSmooth((speed - 1.5) / 7);
    // 持刀奔跑：仅前进／横移时压低重心、反手后掠；后退维持身前戒备。出刀／格挡时持刀臂让位
    st.fwdW += ((st.dir > 0 ? 1 : 0) - st.fwdW) * (1 - Math.exp(-9 * dt));
    st.slashW = slashVal > 0 ? 1 : locoRamp(st.slashW, isAiming || isInspecting, dt, 0.08, 0.2);
    const knife = locoSmooth(st.knifeW) * st.fwdW * st.moveW * (1 - slide);
    const knifeArm = knife * (1 - locoSmooth(st.slashW));
    const back = 1 - st.fwdW;
    const kSpr = locoSmooth((speed - 8.5) / 4);
    const side = size * (1 - 0.22 * Math.abs(Math.sin(res)));
    const stride = {
      beta: 0.60 - 0.35 * kSpd - 0.05 * kSpr, run: kSpd,
      front: side * (0.30 - 0.03 * kSpd + 0.10 * back),
      rear: side * (0.40 + 0.14 * kSpd + 0.06 * kSpr - 0.16 * back),
      lift: 0.05 + 0.15 * kSpd + 0.03 * kSpr,
      strike: -0.24 + 0.17 * kSpd, push: (0.62 + 0.20 * kSpd) * (1 - 0.45 * back)
    };
    if (!st.air && !isSliding && st.moveW > 0.02) {
      st.phase = ((st.phase + st.dir * st.dist * stride.beta / (stride.front + stride.rear)) % 1 + 1) % 1;
    }
    const steps = [locoStep(st.phase, stride), locoStep((st.phase + 0.5) % 1, stride)];
    const gait = st.moveW * (1 - slide) * (1 - air);
    const sLeg = locoClamp((steps[0].z - steps[1].z) / (stride.front + stride.rear), -1, 1);

    // 重心：走路在支撐中段最高，跑步則在支撐中段壓縮、離地時上浮
    const q = (st.phase * 2) % 1, duty = Math.min(0.96, stride.beta * 2);
    const bounce = q < duty ? -Math.sin(Math.PI * q / duty) : 0.7 * Math.sin(Math.PI * (q - duty) / (1 - duty));
    const drop = gait * (-0.020 - 0.030 * kSpd + bounce * (-0.010 + 0.040 * kSpd))
      - 0.04 * knife * (1 - air) - 0.30 * crouch - (H - 0.27) * slide - 0.22 * land - 0.14 * take;

    // ── 双腿 ──
    const bankT = locoClamp(-st.yawVel * speed * 0.004 - st.vs * 0.016, -0.17, 0.17) * st.moveW * (1 - 0.5 * air);
    st.bank += (bankT - st.bank) * (1 - Math.exp(-9 * dt));
    const hip = st.hipYaw * (1 - slide) * (1 - 0.6 * air) + 0.48 * slide;
    const roll = st.bank * (1 - slide);
    const hipTwist = (0.10 * gait + 0.05 * knife * (1 - air)) * sLeg;
    const mixT = (a, b, w) => a + (b - a) * w;
    for (let i = 0; i < 2; i++) {
      const leg = legs[i], rig = leg.rig, out = i === 0 ? -1 : 1, step = steps[i], w = st.moveW;
      // 站姿前後微錯，蹲下時轉為一前一後的半跪
      const restZ = -out * (0.045 + (i === 0 ? 0.17 : 0.20) * crouch);
      const restPitch = i === 1 ? 0.55 * crouch : 0;
      const p = locoLeg(rig, {
        x: mixT(out * (0.025 + 0.03 * crouch), step.z * Math.sin(res) - out * 0.022 * kSpd, w) + out * 0.07 * land,
        y: mixT(0, step.lift, w) - (H + drop) + (leg.obj.position.x * Math.sin(roll)),
        z: mixT(restZ, step.z * Math.cos(res), w) + (i === 0 ? 0.10 : -0.10) * land,
        pitch: mixT(restPitch, step.pitch, w)
      });
      // 滑铲：前腿贴地伸直，后腿屈膝立起
      const slidePose = i === 0 ? { hip: -1.40, out: -0.05, knee: 0.10, ankle: 0.05 } : { hip: -1.88, out: 0.16, knee: 1.82, ankle: 0.12 };
      // 跳跃：领先腿提膝，后腿蹬直后收拢；下落时双脚前探备地
      const lead = i === st.lead;
      const airPose = lead
        ? { hip: -(1.00 * up + 0.95 * apex + 0.55 * fall), out: out * 0.05, knee: 1.45 * up + 1.35 * apex + 0.55 * fall }
        : { hip: 0.32 * up - 0.10 * apex - 0.22 * fall, out: out * 0.08, knee: 0.45 * up + 1.15 * apex + 0.42 * fall };
      airPose.ankle = (lead ? 0.10 : 0.55) * up + 0.35 * apex + 0.10 * fall - 0.35 * (airPose.hip + airPose.knee);
      for (const k of ['hip', 'out', 'knee', 'ankle']) p[k] = mixT(mixT(p[k], slidePose[k], slide), airPose[k], air);
      leg.obj.rotation.set(leg.rx + p.hip, leg.ry, leg.rz + p.out);
      rig.knee.rotation.x = p.knee;
      rig.ankle.rotation.set(p.ankle, 0, -p.out - roll);
    }
    const soleLift = gait * Math.min(steps[0].lift, steps[1].lift);

    // ── 自發性待機小動作權重（站定且非瞄準／射擊／換彈／檢視／出刀時平滑淡入，不干擾任何戰鬥與掌距）──
    const idl = (window.GameModels && GameModels.computeCharacterIdleOffsets)
      ? GameModels.computeCharacterIdleOffsets(mesh, { dt, time: nowT, isLobby: false, weight: st.idleW })
      : null;

    rootChild.position.x = (base._baseX || 0) + (idl ? idl.hipX : 0);
    rootChild.position.y = base._baseY + drop + (idl ? idl.hipY : 0);
    rootChild.rotation.order = 'ZXY';
    rootChild.rotation.y = base._baseRY + hip + hipTwist;
    rootChild.rotation.z = base._baseRZ + roll;

    // ── 躯干与头部 ──
    const lean = gait * (0.08 + 0.15 * kSpd) * (st.dir > 0 ? 1 : -0.35) + 0.18 * crouch
      + air * (0.16 * up + 0.04 * apex + 0.18 * fall) + 0.40 * land + 0.24 * take + 0.30 * getUp
      - 0.56 * slide + (idl ? idl.upperRx : idleBreath * 0.022 * (1 - st.moveW)) + knife * (0.16 + 0.12 * kSpd);
    const stDir = (animExtra.slashStyle === 'slash_l') ? -1 : 1;
    const slashYaw = slashVal > 0 ? Math.sin(slashVal * Math.PI) * 0.52 * stDir : 0;
    // 肩胯反扭：肩线随步伐对向扭转，持刀肩略后收
    const chestYaw = 0.14 * knifeArm * (mesh.userData.knifeMotion?.hold.sweep || 0) - ((twoHanded ? 0.07 : 0.13) * gait + 0.09 * knife * (1 - air)) * sLeg;
    // 抬頭／低頭由腰、肩、頸分攤，槍口與視線都跟著準星走
    st.aim += (locoClamp(animExtra.pitch || 0, -1.2, 1.2) * (1 - slide) - st.aim) * (1 - Math.exp(-16 * dt));
    if (ap.upper && ap.upper.obj) {
      ap.upper.obj.rotation.order = 'YXZ';
      ap.upper.obj.rotation.set(
        ap.upper.rx + lean - 0.36 * st.aim - recoil * 0.09 - (animExtra.flinch || 0) * 0.065,
        ap.upper.ry - hip - hipTwist + 0.10 * slide + slashYaw + chestYaw + air * 0.12 * (st.lead === 0 ? -1 : 1) + (idl ? idl.upperRy : 0),
        ap.upper.rz + 0.15 * slide + gait * 0.028 * sLeg + (idl ? idl.upperRz : idleSway * 0.016 * (1 - st.moveW))
      );
    }
    if (ap.head && ap.head.obj && ap.upper && ap.upper.obj) {
      // 視線穩定：先抵銷骨盆與胸腔的晃動，再把臉對準前進視線，待機時疊加自發張望／微頷／歪頭
      _locoE.set(-0.62 * st.aim + 0.10 * lean + (isInspecting ? 0.14 : 0) + (idl ? idl.headRx : 0),
        idl ? idl.headRy : 0,
        0.35 * st.bank + (isInspecting ? Math.sin(nowT * 1.9) * 0.10 : 0) + (idl ? idl.headRz : 0), 'YXZ');
      _locoQ.setFromEuler(_locoE);
      const rest = st.headRest || (st.headRest = new THREE.Quaternion()
        .setFromEuler(_locoE.set(rootChild.rotation.x, base._baseRY, base._baseRZ, 'ZXY'))
        .multiply(_locoP.setFromEuler(_locoE.set(ap.upper.rx, ap.upper.ry, ap.upper.rz, 'YXZ')))
        .multiply(_locoP.setFromEuler(_locoE.set(ap.head.rx, ap.head.ry, ap.head.rz, 'XYZ'))));
      _locoP.copy(rootChild.quaternion).multiply(ap.upper.obj.quaternion).invert();
      ap.head.obj.quaternion.copy(_locoP).multiply(_locoQ).multiply(rest);
    }

    // ── 手臂与武器 ──
    const tiltT = (isInspecting ? -0.26 : (isReloading ? 0.14 : (isAiming ? -0.14 : -0.05 * st.moveW))) - recoil * 0.08;
    st.tilt = st.tilt == null ? tiltT : st.tilt + (tiltT - st.tilt) * (1 - Math.exp(-18 * dt));
    const elbowL = ap.elbowL, elbowR = ap.elbowR;
    if (twoHanded) {
      const rig = ap.gunRig, elbow = elbowR && elbowR.obj;
      // 首帧（手臂仍为默认站姿）记录右掌在前臂局部座标的锚点
      if (rig && rig.obj && elbow && ap.upper && !rig.palm) {
        ap.upper.obj.updateWorldMatrix(true, true);
        rig.palm = elbow.worldToLocal(ap.upper.obj.localToWorld(rig.obj.position.clone()));
      }
      // 双臂与枪架同量俯仰（绕同一肩轴刚体旋转），双手始终扣住握把与护木
      const idleArm = idl ? idl.armPitch : 0;
      const move = gait * 0.035 * Math.cos(st.phase * Math.PI * 4) + 0.48 * slide
        + air * (0.14 * fall - 0.20 * up) + 0.18 * land + 0.14 * take
        - 0.60 * gait * lean - 0.44 * st.aim + idleArm;
      if (ap.armL && ap.armL.obj) ap.armL.obj.rotation.set(ap.armL.rx + st.tilt + move + (isReloading ? 0.34 : (isInspecting ? -0.18 : 0)), ap.armL.ry, ap.armL.rz);
      if (ap.armR && ap.armR.obj) ap.armR.obj.rotation.set(ap.armR.rx + st.tilt + move + (isInspecting ? -0.36 : 0), ap.armR.ry, ap.armR.rz);
      if (elbowL && elbowL.obj) elbowL.obj.rotation.x = elbowL.rx;
      if (elbow) elbow.rotation.x = elbowR.rx;
      if (rig && rig.obj) {
        const inspTwist = isInspecting ? Math.sin(nowT * 2.4) * 0.48 : 0;
        const inspRoll = isInspecting ? 0.42 : (isReloading ? -0.32 : 0);
        rig.obj.rotation.x = rig.rx + st.tilt + move + (isReloading ? 0.22 : 0) + recoil * 0.10;
        rig.obj.rotation.y = rig.ry + inspTwist;
        rig.obj.rotation.z = rig.rz + inspRoll;
        if (rig.leftPalm && idl && st.idleW > 0.002) {
          GameModels.alignIdleWeaponToHands(ap, st.idleW, idl.gunRoll);
          rig.obj.position.z -= recoil * 0.008;
        } else if (rig.palm) {
          // 槍架原點＝右掌握把：跟隨手掌，僅保留 ≤8 mm 後座位移
          elbow.updateWorldMatrix(true, false);
          ap.upper.obj.updateWorldMatrix(true, false);
          ap.upper.obj.worldToLocal(elbow.localToWorld(rig.obj.position.copy(rig.palm)));
          rig.obj.position.z -= recoil * 0.008;
        }
      }
    } else {
      const slashSwing = slashVal > 0 ? Math.sin(slashVal * Math.PI) : 0;
      const stStyle = animExtra.slashStyle || 'slash_r';
      let rSlashOff = 0, rSlashYaw = 0;
      if (slashSwing > 0) {
        if (stStyle === 'thrust') { rSlashOff = -0.35 - slashSwing * 0.55; }
        else if (stStyle === 'overhead') { rSlashOff = -1.25 + slashSwing * 1.45; }
        else if (stStyle === 'slash_l') { rSlashOff = -0.55 - slashSwing * 0.65; rSlashYaw = 0.65 * slashSwing; }
        else { rSlashOff = -0.65 - slashSwing * 0.85; rSlashYaw = -0.65 * slashSwing; }
      }
      const swing = gait * (0.55 + 0.40 * kSpd) * sLeg;
      const airArm = air * (-0.55 * up - 0.35 * apex - 0.15 * fall);
      const extra = airArm + 0.55 * take - 0.35 * land;
      const spread = 0.55 * air * (apex + fall) + 0.30 * air * up + 0.22 * land;
      const mix = (v, to, w) => v + (to - v) * w;
      const pump = gait * sLeg;
      const carry = mesh.userData.knifeMotion?.hold || GameData.KNIFE_SKINS.knife_default.motion.third;
      if (ap.armL && ap.armL.obj) {
        // 副手：大幅前后摆动保持平衡，待機時疊加微呼吸／整理動作
        ap.armL.obj.rotation.set(
          mix(ap.armL.rx + swing + extra + 0.95 * slide + (idl ? idl.armLAdd : idleBreath * 0.03 * (1 - st.moveW)) + (isInspecting ? -0.25 : 0),
            ap.armL.rx - 0.20 + (0.80 + 0.30 * kSpd) * pump + 0.6 * airArm, knife),
          ap.armL.ry,
          mix(ap.armL.rz - spread - 0.60 * slide, ap.armL.rz - 0.30 - 0.5 * spread, knife)
        );
      }
      if (ap.armR && ap.armR.obj) {
        // 持刀臂：后掠侧收，随步频小幅起伏，待機時疊加小動作
        ap.armR.obj.rotation.set(
          mix(ap.armR.rx + (slashSwing ? rSlashOff : (isInspecting ? -0.45 : (isAiming ? -0.58 : -swing * 0.65 + extra - 0.25 * slide + (idl ? idl.armRAdd : -idleBreath * 0.025 * (1 - st.moveW))))),
            ap.armR.rx + (0.72 + 0.10 * kSpd) * carry.sweep - carry.reach * pump, knifeArm),
          ap.armR.ry + rSlashYaw,
          mix(ap.armR.rz + (slashSwing ? 0 : spread * 0.7 + 0.25 * slide), ap.armR.rz + 0.20, knifeArm)
        );
      }
      const bend = gait * (0.35 + 0.55 * kSpd) + 0.35 * air;
      if (elbowL && elbowL.obj) elbowL.obj.rotation.x = mix(elbowL.rx - bend + (idl ? idl.elbowLAdd : 0), elbowL.rx - 0.80 - 0.35 * Math.max(0, -pump), knife);
      if (elbowR && elbowR.obj) elbowR.obj.rotation.x = mix(elbowR.rx - (slashSwing ? 0 : bend * 0.6) + (idl ? idl.elbowRAdd : 0), elbowR.rx + carry.elbow - 0.25 * carry.reach * Math.max(0, pump), knifeArm);
      if (mesh.userData.knifeMotion) {
        const knifeSlide = isMelee ? slide * (1 - locoSmooth(st.slashW)) : 0;
        GameModels.updateThirdPersonKnifeMotion(mesh, dt, st.phase * Math.PI * 2, sLeg,
          knifeArm * (1 - air), knifeSprint, knifeSlide, nowT);
      }
    }
    runSecondary(st.air, soleLift);
  }

  function canUseThirdPerson() {
    return mode === 'br';
  }

  function syncCamViewButton() {
    const btn = document.getElementById('btn-toggle-cam-view');
    if (btn) {
      const allowed = canUseThirdPerson();
      btn.classList.toggle('hidden', !allowed);
      btn.textContent = thirdPerson ? '视角: 3P [K]' : '视角: 1P [K]';
      btn.classList.toggle('is-3p', thirdPerson && allowed);
    }
  }

  function toggleThirdPersonView() {
    if (!canUseThirdPerson()) {
      thirdPerson = false;
      syncCamViewButton();
      return;
    }
    thirdPerson = !thirdPerson;
    syncCamViewButton();
    if (thirdPerson) rebuildPlayer3pMesh();
    showToast(thirdPerson ? '已切换第三人称视角（开镜自动切一称 · 按 K 切回）' : '已切回第一人称战术视角');
  }

  function carryWalkerMotion(previous, next) {
    const state = previous?.userData._loco;
    if (state) next.userData._loco = { ...state, headRest: null };
    if (previous?._hitProxies) {
      syncPoseHitboxes(next, previous._crouchDrop, previous._slideWeight);
      refreshHitMatrices(next);
    }
  }

  function refreshHitMatrices(mesh) {
    // 換裝或重生後，下一次繪製之前也可能收到開火輸入。
    mesh.updateWorldMatrix(true, false);
    for (const proxy of mesh._hitProxies) proxy.updateWorldMatrix(false, false);
  }

  function rebuildPlayer3pMesh() {
    if (!scene || !window.GameModels || !GameModels.createOperatorPreviewModel) return;
    const previous = player3pMesh;
    if (player3pMesh) {
      scene.remove(player3pMesh);
      player3pMesh = null;
    }
    const curS = GameStorage.get();
    const opId = (player.operator && player.operator.id) || curS.equippedOperator || 'phantom';
    const skId = (curS.operatorSkinsByWalker && curS.operatorSkinsByWalker[opId]) || curS.equippedOperatorSkin || 'op_default';
    const wId = player.slot === 2 ? 'melee_katana' : (player.weaponId || 'm4a1');
    const sId = player.activeSkinId || 'default';
    const kId = (player.knifeCfg && player.knifeCfg.id) || curS.equippedKnife || 'knife_default';
    const mods = (player.weaponCfg && player.weaponCfg.mods) || GameStorage.getWeaponMods(wId);
    const hId = player.helmetCfg ? player.helmetCfg.id : '';
    const aId = player.armorCfg ? player.armorCfg.id : '';
    const bId = player.backpackCfg ? player.backpackCfg.id : '';
    const m = GameModels.createOperatorPreviewModel(skId, opId, {
      weaponId: wId,
      skinId: sId,
      knifeId: kId,
      mods,
      helmetId: hId,
      armorId: aId,
      backpackId: bId,
      poseMode: 'combat'
    });
    if (m) {
      carryWalkerMotion(previous, m);
      m.scale.setScalar(1); // 预览模型自带 0.68 展示缩放，实战须与队友／敌人同身高
      m.traverse(o => { if (o.isMesh) o.userData.ignoreHit = true; });
      m.userData._wKey = wId;
      m.userData._sKey = sId;
      m.userData._kKey = kId;
      m.userData._hKey = hId;
      m.userData._aKey = aId;
      m.userData._bKey = bId;
      m.visible = !!thirdPerson;
      scene.add(m);
      player3pMesh = m;
    }
  }

  // 程式化模型，或借骨架替身／專屬皮膚獨立 GLB 已到貨 → 需要重建
  function needsWalkerRebuild(mesh) {
    const u = mesh.userData;
    if (!u.isBlenderAnime) return true;
    const targetKey = u.expectedAssetKey || (u.operatorId ? 'walker_' + u.operatorId : null);
    return !!(u.assetKey && targetKey && u.assetKey !== targetKey
      && window.GameGLB?.hasRaw?.(targetKey));
  }

  if (typeof window !== 'undefined') {
    // 正式刀模晚到：第三人稱與隊友手上的同款刀一併換新
    window.addEventListener('knifeModelReady', e => {
      if (!running || !scene) return;
      const id = e.detail.key.slice(8);
      if (player3pMesh && player3pMesh.userData._kKey === id) player3pMesh.userData._kKey = null;
      for (const rp of Object.values(remotePlayers)) if (rp.slot === 2 && rp.knifeId === id) rp.effWeapon = null;
    });
    window.addEventListener('walkerArmorReady', () => {
      if (!running || !scene) return;
      if (player3pMesh && player && (player.helmetCfg || player.armorCfg)) rebuildPlayer3pMesh();
    });
    window.addEventListener('animeWalkersReady', () => {
      if (!running || !scene) return;
      if (player3pMesh && needsWalkerRebuild(player3pMesh)) rebuildPlayer3pMesh();
      for (const b of bots) {
        if (!b || !b.alive || !b.mesh || !needsWalkerRebuild(b.mesh)) continue;
        const pos = b.mesh.position.clone();
        const rotY = b.mesh.rotation.y;
        const previous = b.mesh;
        scene.remove(b.mesh);
        b.mesh = GameModels.createBotModel(b.team, b.isBoss, { ...b.loadout, walkerId: b.mesh.userData.operatorId || b.loadout?.walkerId });
        if (b === tutTarget) addTutBracket(b);
        b.mesh.position.copy(pos);
        b.mesh.rotation.y = rotY;
        b.hitMeshes = attachHitboxProxies(b.mesh, { botRef: b });
        carryWalkerMotion(previous, b.mesh);
        b.hpBgMesh = b.mesh.getObjectByName('hpBarBg') || null;
        b.hpFillMesh = b.hpBarFill = b.mesh.getObjectByName('hpBarFill') || null;
        scene.add(b.mesh);
      }
      for (const rp of Object.values(remotePlayers)) {
        if (!rp || !rp.mesh || !needsWalkerRebuild(rp.mesh)) continue;
        const pos = rp.mesh.position.clone();
        const rotY = rp.mesh.rotation.y;
        const previous = rp.mesh;
        scene.remove(rp.mesh);
        rp.mesh = GameModels.createRemotePlayerModel(rp.tagName || rp.name || '玩家', rp.friendly ? 'blue' : 'rival', rp.walkerId, rp.opSkinId, rp.effWeapon, rp.skinId, rp.knifeId, { helmetId: rp.helmetId, armorId: rp.armorId, backpackId: rp.backpackId });
        rp.mesh.position.copy(pos);
        rp.mesh.rotation.y = rotY;
        rp.hitMeshes = attachHitboxProxies(rp.mesh, { remoteId: rp.id });
        carryWalkerMotion(previous, rp.mesh);
        rp._hpBarBg = rp._hpBarFill = undefined;
        scene.add(rp.mesh);
      }
    });
  }

  function remoteFeetY(p) {
    const eye = Number.isFinite(p.eyeHeight) ? Math.max(0.85, Math.min(1.7, p.eyeHeight))
      : (p.sliding ? 0.85 : 1.7);
    return Math.max(0, Math.round(((p.y ?? eye) - eye) * 100) / 100);
  }

  function upsertRemotePlayer(p) {
    if (!scene || !p || p.id === GameNet.getSelfId()) return;
    let rp = remotePlayers[p.id];
    const arriving = !rp;
    const pSlot = p.slot || 1;
    const pWeapon = p.weaponId || 'm4a1';
    const pSkin = p.skinId || 'default';
    const pKnife = p.knifeId || 'knife_default';
    const pHelmet = p.helmetId || '';
    const pArmor = p.armorId || '';
    const pBag = p.backpackId || '';
    const effWeapon = pSlot === 2 ? 'melee_katana' : pWeapon;
    if (arriving) {
      const mySquad = GameNet.getSelfSquadId();
      const pSquad = p.squadId || 2;
      const isFriendly = pSquad === mySquad;
      const tagPrefix = isFriendly ? '[队友] ' : `[${pSquad}号队] `;
      const tagName = tagPrefix + (p.name || '玩家');
      const walkerId = p.walkerId || p.operatorId || null;
      const mesh = GameModels.createRemotePlayerModel(tagName, isFriendly ? 'blue' : 'rival', walkerId, p.opSkinId, effWeapon, pSkin, pKnife, { helmetId: pHelmet, armorId: pArmor, backpackId: pBag });
      mesh.position.set(p.x || 0, remoteFeetY(p), p.z || 0);
      mesh.rotation.y = (p.yaw || 0) + Math.PI;
      const hitMeshes = attachHitboxProxies(mesh, { remoteId: p.id });
      scene.add(mesh);
      rp = {
        id: p.id,
        name: p.name || '玩家',
        tagName,
        walkerId,
        opSkinId: p.opSkinId || 'op_default',
        weaponId: pWeapon,
        skinId: pSkin,
        knifeId: pKnife,
        helmetId: pHelmet,
        armorId: pArmor,
        backpackId: pBag,
        effWeapon,
        slot: pSlot,
        squadId: pSquad,
        team: p.team || ('squad_' + pSquad),
        friendly: isFriendly,
        mesh,
        hitMeshes,
        pos: mesh.position.clone(),
        targetPos: mesh.position.clone(),
        targetYaw: p.yaw || 0,
        hp: p.hp != null ? p.hp : 100,
        alive: p.alive !== false,
        down: !!p.down,
        walkPhase: 0
      };
      remotePlayers[p.id] = rp;
    } else {
      if (p.down && !rp.down && rp.friendly && p.alive !== false) showToast(`🩹 队友 ${rp.name} 倒地了，靠近扶他起来`, true);
      rp.down = !!p.down;
      const nextWalker = p.walkerId || p.operatorId || rp.walkerId;
      const nextOpSkin = p.opSkinId || rp.opSkinId;
      const nextWeapon = p.weaponId || rp.weaponId || 'm4a1';
      const nextSkin = p.skinId || rp.skinId || 'default';
      const nextKnife = p.knifeId || rp.knifeId || 'knife_default';
      const nextHelmet = p.helmetId !== undefined ? (p.helmetId || '') : (rp.helmetId || '');
      const nextArmor = p.armorId !== undefined ? (p.armorId || '') : (rp.armorId || '');
      const nextBag = p.backpackId !== undefined ? (p.backpackId || '') : (rp.backpackId || '');
      const nextSlot = p.slot != null ? p.slot : (rp.slot || 1);
      const nextEff = nextSlot === 2 ? 'melee_katana' : nextWeapon;
      if (nextWalker !== rp.walkerId || nextOpSkin !== rp.opSkinId || nextEff !== rp.effWeapon || nextSkin !== rp.skinId || nextKnife !== rp.knifeId || nextHelmet !== rp.helmetId || nextArmor !== rp.armorId || nextBag !== rp.backpackId) {
        if (rp.deathAnim) finishBotDeathAnim(rp);
        rp.walkerId = nextWalker;
        rp.opSkinId = nextOpSkin;
        rp.weaponId = nextWeapon;
        rp.skinId = nextSkin;
        rp.knifeId = nextKnife;
        rp.helmetId = nextHelmet;
        rp.armorId = nextArmor;
        rp.backpackId = nextBag;
        rp.effWeapon = nextEff;
        const previous = rp.mesh;
        scene.remove(rp.mesh);
        rp.mesh = GameModels.createRemotePlayerModel(rp.tagName || rp.name, rp.friendly ? 'blue' : 'rival', rp.walkerId, rp.opSkinId, rp.effWeapon, rp.skinId, rp.knifeId, { helmetId: rp.helmetId, armorId: rp.armorId, backpackId: rp.backpackId });
        rp.mesh.position.copy(rp.pos);
        rp.mesh.rotation.y = previous.rotation.y;
        rp.hitMeshes = attachHitboxProxies(rp.mesh, { remoteId: rp.id });
        carryWalkerMotion(previous, rp.mesh);
        rp._hpBarBg = rp._hpBarFill = undefined;
        scene.add(rp.mesh);
      }
      rp.weaponId = nextWeapon;
      rp.targetPos.set(p.x ?? rp.targetPos.x, p.y == null ? rp.targetPos.y : remoteFeetY(p), p.z ?? rp.targetPos.z);
      rp.targetYaw = p.yaw ?? rp.targetYaw;
    }
    applyRemoteState(rp, p, arriving);
  }

  function applyRemoteState(rp, p, arriving) {
    rp.pitch = Number(p.pitch ?? rp.pitch) || 0;
    rp.hp = p.hp != null ? p.hp : rp.hp;
    const wasAlive = rp.alive;
    if (p.alive != null) rp.alive = !!p.alive;
    rp.netSpeed = p.spd != null ? Number(p.spd) : rp.netSpeed;
    rp.crouching = p.crouching != null ? !!p.crouching : rp.crouching;
    rp.ads = p.ads != null ? !!p.ads : rp.ads;
    rp.sliding = p.sliding != null ? !!p.sliding : rp.sliding;
    rp.inspecting = p.inspecting != null ? !!p.inspecting : rp.inspecting;
    rp.reloading = p.reloading != null ? !!p.reloading : rp.reloading;
    rp.airborne = p.airborne != null ? !!p.airborne : rp.airborne;
    rp.slot = p.slot != null ? p.slot : rp.slot;
    rp.slash = p.slash != null ? Number(p.slash) : rp.slash;
    rp.velY = p.velY != null ? Number(p.velY) : rp.velY;
    if (rp.alive) {
      if (rp.deathAnim) finishBotDeathAnim(rp);
      if (arriving || !wasAlive) {
        rp.shotPulse = 0;
        rp.mesh.userData._loco = null;
        const crouched = rp.crouching && !rp.sliding && !rp.airborne;
        syncPoseHitboxes(rp.mesh, crouched ? 0.3 : 0, rp.sliding ? 1 : 0);
        rp.pos.copy(rp.targetPos);
        rp.mesh.position.copy(rp.pos);
        rp.mesh.rotation.set(0, rp.targetYaw + Math.PI, 0);
        refreshHitMatrices(rp.mesh);
      }
      if (rp._hpBarBg === undefined) rp._hpBarBg = rp.mesh.getObjectByName('hpBarBg') || null;
      if (rp._hpBarBg) rp._hpBarBg.visible = true;
      rp.mesh.visible = true;
    } else {
      if (wasAlive && !rp.deathAnim) startBotDeathAnim(rp, false, false);
      if (!rp.deathAnim) rp.mesh.visible = false;
    }
    if (rp._hpBarFill === undefined) rp._hpBarFill = rp.mesh.getObjectByName('hpBarFill') || null;
    const fill = rp._hpBarFill;
    if (fill) {
      const ratio = Math.max(0, Math.min(1, rp.hp / 100));
      fill.scale.x = ratio;
      fill.position.x = -(1 - ratio) * 0.43;
    }
  }

  function removeRemotePlayer(id) {
    const rp = remotePlayers[id];
    if (rp) rp.deathAnim = null;
    if (rp && scene) scene.remove(rp.mesh);
    delete remotePlayers[id];
  }

  function bindMultiplayerEvents() {
    if (!window.GameNet || mpEventsBound) return;
    mpEventsBound = true;
    GameNet.on('in_match_reconnecting', () => {
      if (!running || !isMultiplayer) return;
      if (window.GameCombatFX) GameCombatFX.setReconnectState(true, '🔄 网络波动 · 正在无损重连回战局...');
    });
    GameNet.on('in_match_reconnected', msg => {
      if (!running || !isMultiplayer) return;
      if (window.GameCombatFX) GameCombatFX.setReconnectState(false);
      Object.keys(remotePlayers).forEach(rid => removeRemotePlayer(rid));
      const peerList = (msg && (msg.peers || msg.players)) || [];
      const selfNetId = GameNet.getSelfId ? GameNet.getSelfId() : null;
      peerList.forEach(p => { if (p && p.id !== selfNetId) upsertRemotePlayer(p); });
      GameNet.sendState(localPlayerState(), true);
      showToast('✅ 已无损重连回战局 · 装备与进度已保留！');
    });
    GameNet.on('in_match_lost', () => {
      if (!running || !isMultiplayer) return;
      if (window.GameCombatFX) GameCombatFX.setReconnectState(false);
      Object.keys(remotePlayers).forEach(rid => removeRemotePlayer(rid));
      goSoloMidRaid();
      showToast(mode === 'extraction' ? '原来的房间已满员或结束，改为单机继续：手上的物资仍算联机所得，之后拿到的进单人仓库' : '原来的房间已满员或结束，这一局改为单机继续，进度照常结算', true);
    });
    GameNet.on('player_joined', p => {
      if (!running || !isMultiplayer) return;
      if (mode === 'duel' && bots.length > 0) {
        bots.forEach(b => { if (b.mesh && scene) scene.remove(b.mesh); });
        bots.length = 0;
        showToast('⚔️ 真实对手已进入单挑房，人机对手已自动退场！');
      }
      upsertRemotePlayer(p);
      const rp = remotePlayers[p.id];
      if (rp) yieldBotSlot(rp.friendly);
      addChatLine('系统', `${p.name} ${p.back ? '重新连上了' : '加入了战局'}`);
    });
    GameNet.on('player_left', msg => {
      if (!running || !isMultiplayer) return;
      removeRemotePlayer(msg.id);
      addChatLine('系统', `${msg.name || '一名玩家'} ${msg.dropped ? '断线了，位置保留一分钟' : '离开了战局'}`);
    });
    GameNet.on('player_state', msg => {
      if (!running || !isMultiplayer) return;
      upsertRemotePlayer(msg);
    });
    GameNet.on('remote_shoot', msg => {
      if (!running || !isMultiplayer || !msg.from || !msg.to) return;
      if (remotePlayers[msg.id]) remotePlayers[msg.id].shotPulse = 0.16;
      spawnTracer(
        new THREE.Vector3(msg.from[0], msg.from[1], msg.from[2]),
        new THREE.Vector3(msg.to[0], msg.to[1], msg.to[2]),
        msg.color || 0xff2a75,
        'green', (remotePlayers[msg.id] && remotePlayers[msg.id].effWeapon) || '', true,
        remotePlayers[msg.id] ? (remotePlayers[msg.id].skinId || 'default') : null
      );
    });
    GameNet.on('take_damage', msg => {
      if (!running || !isMultiplayer) return;
      const foe = remotePlayers[msg.fromId];
      damagePlayer(msg.dmg, msg.fromName || '敌方玩家', msg.fromId, msg.headshot, foe ? foe.pos : null);
    });
    GameNet.on('kill_event', msg => {
      if (!running || !isMultiplayer) return;
      addKillFeed(`${msg.killerName} ${msg.headshot ? '🎯爆头击败' : '击败了'} ${msg.victimName}`);
      const killedByMe = msg.killerId === GameNet.getSelfId();
      const victimRp = msg.victimId ? remotePlayers[msg.victimId] : null;
      if (victimRp && victimRp.mesh) {
        victimRp.alive = false;
        if (!victimRp.deathAnim || (victimRp.deathAnim.t < 0.14 && (killedByMe || msg.headshot))) {
          startBotDeathAnim(victimRp, !!msg.headshot, killedByMe);
        }
      }
      if (killedByMe) {
        player.kills++;
        const eqSkin = player.slot === 2
          ? (player.knifeCfg || GameData.KNIFE_SKINS.knife_default)
          : (player.weaponId ? GameData.SKINS[player.activeSkinId || GameStorage.get().weaponSkins[player.weaponId] || 'default'] : null);
        syncGunReactiveStage(true);
        const finPos = victimRp ? victimRp.pos : ((msg.x != null && msg.z != null) ? new THREE.Vector3(msg.x, 0, msg.z) : null);
        if (finPos) spawnSkinKillFinisher(finPos, eqSkin, !!msg.headshot, reactiveKillStage, player.weaponId);
        GameAudio.kill();
        showKillIcon(msg.victimName, msg.headshot);
        if (mode === 'arena') {
          blueScore++;
          GameStorage.get().credits += 1000;
          GameStorage.save();
          showToast('+✦1,000 真人击杀赏金！');
          checkArenaWin();
        }
      }
      if (mode === 'extraction' && msg.x != null && msg.z != null) {
        mapData.addDynamicCrate(msg.x, msg.z, `🎒 ${msg.victimName} 的遗落盒子`, 2);
      } else if ((mode === 'arena' || mode === 'duel') && msg.x != null && msg.z != null) {
        spawnArenaDeathDrops(msg.x, msg.z, 'm4a1', msg.victimName);
      }
    });
    GameNet.on('chat', msg => {
      if (!running) return;
      addChatLine(msg.from, msg.text, msg.channel || 'all');
    });
    GameNet.on('raid_signal', msg => {
      if (running && isMultiplayer) GameRift.heard(msg, msg.squadId === (GameNet.getSelfSquadId ? GameNet.getSelfSquadId() : 0));
    });
    GameNet.on('receive_revive', msg => { if (running && isMultiplayer) standUp(msg.fromName || '队友'); });
    GameNet.on('receive_heal', msg => {
      if (!running || !isMultiplayer || player.hp <= 0 || player.down) return;
      player.hp = Math.min(player.maxHp, player.hp + (msg.hp || 45));
      player.armor = Math.min(player.maxArmor + 50, player.armor + (msg.armor || 30));
      GameAudio.heal();
      showToast(`💉 队友 ${msg.fromName} 为你释放了纳米治疗波！`);
    });
  }

  let _deployLoadStageTimer = null;
  let _deployLoadFadeTimer = null;
  let _deployLoadHideTimer = null;

  function clearDeployLoaderTimers() {
    if (_deployLoadStageTimer) { clearTimeout(_deployLoadStageTimer); _deployLoadStageTimer = null; }
    if (_deployLoadFadeTimer) { clearTimeout(_deployLoadFadeTimer); _deployLoadFadeTimer = null; }
    if (_deployLoadHideTimer) { clearTimeout(_deployLoadHideTimer); _deployLoadHideTimer = null; }
  }

  function showDeployLoader(selectedMode, isTut = false) {
    const ov = document.getElementById('deploy-loading-overlay');
    if (!ov) return;
    clearDeployLoaderTimers();
    const bg = document.getElementById('deploy-load-bg');
    const tag = document.getElementById('deploy-load-tag');
    const title = document.getElementById('deploy-load-title');
    const fill = document.getElementById('deploy-load-fill');
    const st = document.getElementById('deploy-load-status');
    const ver = (window.GameData && GameData.APP_BUILD) || 194;
    const meta = isTut
      ? { img: `icons/art_missions.webp?v=${ver}`, tag: 'LIVE BOOTCAMP // 3D 实战教学', title: '新手实战特训' }
      : ({
          extraction: { img: `icons/art_extraction.webp?v=${ver}`, tag: 'RIFT EXTRACTION // 搜打撤', title: '断层突袭' },
          arena:      { img: `icons/art_arena.webp?v=${ver}`,      tag: '4V4 OVERCLOCK // 团队竞技', title: '4v4 星穹演武' },
          bomb:       { img: `icons/art_bomb.webp?v=${ver}`,       tag: '5V5 DEMOLITION // 战术爆破', title: '5v5 星核爆破' },
          duel:       { img: `icons/art_duel.webp?v=${ver}`,       tag: '1V1 DUEL BRIDGE // 宿命单挑', title: '1v1 宿命单挑' },
          range:      { img: `icons/art_skins_promo.webp?v=${ver}`,tag: 'TACTICAL RANGE // 战术靶场', title: '3D 战术靶场' }
        }[selectedMode] || { img: `icons/art_intro_hero.webp?v=${ver}`, tag: 'RIFT PROTOCOL', title: '战区部署中' });
    const tips = [
      '战术提示：霰弹枪支持 COD 式逐颗装填，装填中开火可瞬间打断装弹',
      '战术提示：按 [F] 检视星刃，按 [K] 随时切换第一/第三人称视角',
      '战术提示：开镜可大幅收束霰弹散射，近距离一枪制敌'
    ];
    if (bg) bg.style.backgroundImage = `url('${meta.img}')`;
    if (tag) tag.textContent = meta.tag;
    if (title) title.textContent = meta.title;
    if (fill) fill.style.width = '28%';
    if (st) st.textContent = '构建 3D 战区与物理掩体 · 28%';
    ov.classList.remove('hidden', 'leaving');
    requestAnimationFrame(() => ov.classList.add('active'));
    _deployLoadStageTimer = setTimeout(() => {
      if (fill) fill.style.width = '76%';
      if (st) st.textContent = tips[Math.floor(Math.random() * tips.length)];
    }, 180);
  }

  function hideDeployLoader(immediate = false) {
    const ov = document.getElementById('deploy-loading-overlay');
    if (!ov) return;
    clearDeployLoaderTimers();
    if (immediate) {
      ov.classList.add('hidden');
      ov.classList.remove('active', 'leaving');
      return;
    }
    const fill = document.getElementById('deploy-load-fill');
    const st = document.getElementById('deploy-load-status');
    setTimeout(() => {
      if (fill) fill.style.width = '100%';
      if (st) st.textContent = '部署就绪 · 祝你行动顺利 (100%)';
      _deployLoadFadeTimer = setTimeout(() => {
        ov.classList.add('leaving');
        ov.classList.remove('active');
        _deployLoadHideTimer = setTimeout(() => {
          ov.classList.add('hidden');
          ov.classList.remove('leaving');
        }, 340);
      }, 360);
    }, 320);
  }

  function start(selectedMode, mpJoinData = null, selectedMapId = 'cargo_bay', options = null) {
    clearBombFinishTimer();
    stopCinematic();
    heldToast = '';
    const isTutRun = !!(options && options.isTutorial);
    matchCinematics = !!(options && options.intro) && !isTutRun && !!INTRO_KIND[selectedMode];
    if (!isTutRun && typeof syncTutorialHighlights === 'function') syncTutorialHighlights(false, -1);
    showDeployLoader(selectedMode, isTutRun);
    initRenderer();
    if (!renderer) {
      running = false;
      const ov = document.getElementById('deploy-loading-overlay');
      if (ov) ov.classList.add('hidden');
      return;
    }
    bindMultiplayerEvents();
    mode = selectedMode;
    currentMapId = (mode === 'hall')
      ? 'collection_hall'
      : ((mpJoinData && mpJoinData.room && mpJoinData.room.mapId) || selectedMapId || 'cargo_bay');
    const _extMapCfg = (GameData.MAPS && GameData.MAPS[currentMapId]) || (GameData.MAPS && GameData.MAPS.cargo_bay) || {};
    const _reqDiff = (options && options.difficulty) || (mpJoinData && mpJoinData.room && mpJoinData.room.difficulty) || 'stable';
    const _allowedDiffs = Array.isArray(_extMapCfg.difficulties) && _extMapCfg.difficulties.length ? _extMapCfg.difficulties : ['stable'];
    currentExtractDiff = _allowedDiffs.includes(_reqDiff) ? _reqDiff : _allowedDiffs[0];
    currentSquadOptions = {
      squadSize: Math.max(1, Math.min(4, Number(options && options.squadSize) || 1)),
      autoFill: options && options.autoFill === false ? false : true,
      squadMembers: Array.isArray(options && options.squadMembers) ? options.squadMembers.slice(0, 3) : [],
      aiBackfill: !!(options && options.aiBackfill) || !!(mpJoinData && mpJoinData.room && mpJoinData.room.aiBackfill)
    };
    syncMobileVehicleButtons(null);
    isMultiplayer = !!mpJoinData;
    stuckAccumSec = 0;
    lastMatchMeta = {
      mode,
      mapId: currentMapId,
      wasMultiplayer: isMultiplayer,
      difficulty: currentExtractDiff,
      isTutorial: !!(options && options.isTutorial)
    };
    remotePlayers = {};
    chatOpen = false;
    running = true;
    paused = false;
    invOpen = false;
    mapOpen = false;
    mapWaypoint = null;
    tmapZoom = 1;
    tmapPanX = tmapPanZ = 0;
    document.getElementById('tmap-zoom-lbl').textContent = '1.0×';
    cursorFree = false;
    activeCrate = null;
    nearbyCrate = null;
    nearbyHallPedestal = null;
    activeVehicle = null;
    nearbyVehicle = null;
    mobileClimbUp = false;
    mobileClimbDown = false;
    mouseDown = false;
    Object.keys(keys).forEach(k => keys[k] = false);

    // Dispose previous transient VFX and scene GPU VRAM before building fresh scene
    if (scene) {
      tracers.forEach(t => { if (t && t.line) { scene.remove(t.line); disposeTransientObject(t.line); } });
      droppedMags.forEach(m => { if (m && m.mesh) { scene.remove(m.mesh); disposeTransientObject(m.mesh); } });
      throwables.forEach(th => { if (th && th.mesh) { scene.remove(th.mesh); disposeTransientObject(th.mesh); } });
      activeExplosions.forEach(ex => { if (ex && ex.mesh) { scene.remove(ex.mesh); disposeTransientObject(ex.mesh); } });
      activeFinishers.forEach(fin => {
        if (fin && fin.grp) scene.remove(fin.grp);
        if (fin && fin.mats) fin.mats.forEach(mt => { try { if (mt && mt.dispose) mt.dispose(); } catch {} });
      });
      smokeClouds.forEach(sm => { if (sm && sm.grp) { scene.remove(sm.grp); disposeTransientObject(sm.grp); } });
      impactDecals.forEach(dc => { if (dc && dc.grp) { scene.remove(dc.grp); disposeTransientObject(dc.grp); } });
      tracers = [];
      impactDecals = [];
      droppedMags = [];
      throwables = [];
      activeExplosions = [];
      activeFinishers = [];
      smokeClouds = [];
      disposeSceneResources(scene);
    }
    scene = new THREE.Scene();
    studioEnv = GameModels.createStudioEnvMap ? GameModels.createStudioEnvMap(renderer) : null;
    scene.environment = studioEnv;
    probeFps = [];
    probePass = 0;
    assistUsed = false;
    dynamicPixelScale = 1.0;
    lowFpsStreak = 0;
    thermalTier = 0;
    goodFpsStreak = 0;
    upgradeStreakNeed = 10;
    lastQualityUpgradeAt = -Infinity;
    holdBreathTimer = 0;
    breathCooldown = 0;
    breathPhase = 0;
    recoilVisualRecover = 0;
    if (window.GameCombatFX) GameCombatFX.init();
    _hudEls = null;
    _hudCache = Object.create(null);
    _mmCanvas = null;
    _mmCtx = null;
    _mmStaticMapRef = null;
    _soundRadarEl = null;
    _lastSoundRadarHtml = '';
    const vpStart = window.getGameViewportSize ? window.getGameViewportSize() : { width: window.innerWidth, height: window.innerHeight };
    const camFar = mode === 'br' ? (mobileMode ? 420 : 950) : (mobileMode ? 320 : 620);
    camera = new THREE.PerspectiveCamera(75, vpStart.width / vpStart.height, 0.04, camFar);
    scene.add(camera);

    const savePre = GameStorage.get();
    currentHallData = (mode === 'hall')
      ? ((mpJoinData && mpJoinData.room && mpJoinData.room.hallData) || (options && options.hallData) || {
          hostUid: (window.GameAuth && GameAuth.getUid && GameAuth.getUid()) || 0,
          hostName: savePre.nickname || '星蚀行者',
          redItems: []
        })
      : null;
    activeHallRoomId = (mode === 'hall' && mpJoinData && mpJoinData.room && mpJoinData.room.id) ? mpJoinData.room.id : '';

    mapData = GameMap.build(
      scene,
      mode,
      currentMapId,
      renderer,
      mode === 'hall' ? { hallData: currentHallData } : (mode === 'extraction' ? { difficulty: currentExtractDiff } : null)
    );
    applyGraphicsSettings();
    enhanceSkyAtmosphere();

    // Load player gear + Operator passives + Gunsmith modified stats
    // Hardcore Rule: System NEVER gives free weapons/helmets/armors/backpacks!
    renderHudKeyGuide();
    bindCommsButtons();
    const chatWrap = document.getElementById('hud-chat-wrap');
    if (chatWrap) chatWrap.classList.remove('hidden');
    const save = GameStorage.get();
    const opCfg = (GameData.OPERATORS && GameData.OPERATORS[save.equippedOperator]) || GameData.OPERATORS.phantom;
    const isExtMode = (mode === 'extraction');
    let hasGun, wMods, wCfg, hCfg, aCfg, bCfg, ammoCfg;
    let modeBombKit = null;
    let modeArenaPerk = null;
    if (isExtMode) {
      // 1) Extraction mode: strictly uses Extraction warehouse gear & Extraction currency/ammo!
      hasGun = !!(save.equippedWeapon && GameData.WEAPONS[save.equippedWeapon]);
      wMods = hasGun ? GameStorage.getWeaponMods(save.equippedWeapon) : {};
      wCfg = hasGun ? GameData.getModifiedWeapon(save.equippedWeapon, wMods) : null;
      hCfg = (save.equippedHelmet && GameData.HELMETS && GameData.HELMETS[save.equippedHelmet]) || null;
      aCfg = (save.equippedArmor && GameData.ARMORS && GameData.ARMORS[save.equippedArmor]) || null;
      bCfg = (save.equippedBackpack && GameData.BACKPACKS[save.equippedBackpack]) || null;
      const ammoId = save.equippedAmmo || '';
      ammoCfg = (ammoId && GameData.AMMO_TIERS && GameData.AMMO_TIERS[ammoId]) || null;
    } else if (mode === 'bomb') {
      // 2) 5v5 Bomb: Independent Bomb Equipment System (weapon, mods, ammo, anti-blast helmet/armor, bomb kit)
      const bm = save.bombLoadout || { weaponId: 'ak47', mods: { optic: 'holo_2x', muzzle: 'suppressor', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv3', helmetId: 'helmet_lv3', bombKit: 'defuse_kit' };
      const cWid = (bm.weaponId && GameData.WEAPONS[bm.weaponId]) ? bm.weaponId : 'ak47';
      hasGun = true;
      wMods = bm.mods || { optic: 'holo_2x', muzzle: 'none', grip: 'none', mag: 'none' };
      wCfg = GameData.getModifiedWeapon(cWid, wMods);
      hCfg = (GameData.HELMETS && GameData.HELMETS[bm.helmetId || 'helmet_lv3']) || (GameData.HELMETS && GameData.HELMETS.helmet_lv3) || null;
      aCfg = (GameData.ARMORS && GameData.ARMORS[bm.armorId || 'armor_lv3']) || (GameData.ARMORS && GameData.ARMORS.armor_lv3) || null;
      bCfg = null;
      ammoCfg = (GameData.AMMO_TIERS && GameData.AMMO_TIERS[bm.ammoId || 'ammo_lv3']) || (GameData.AMMO_TIERS && GameData.AMMO_TIERS.ammo_lv3) || null;
      modeBombKit = bm.bombKit || 'defuse_kit';
    } else if (mode === 'arena') {
      // 3) 4v4 Deathmatch: Independent Arena Weapon, Ammo & Perk System
      const ar = save.arenaLoadout || { weaponId: 'm4a1', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', perk: 'vampire_ammo' };
      const cWid = (ar.weaponId && GameData.WEAPONS[ar.weaponId]) ? ar.weaponId : 'm4a1';
      hasGun = true;
      wMods = ar.mods || { optic: 'red_dot', muzzle: 'none', grip: 'none', mag: 'none' };
      wCfg = GameData.getModifiedWeapon(cWid, wMods);
      if (ar.perk === 'fast_reload' && wCfg) wCfg = Object.assign({}, wCfg, { reloadTime: +(wCfg.reloadTime * 0.75).toFixed(2) });
      if (ar.perk === 'overcharge' && wCfg) wCfg = Object.assign({}, wCfg, { damage: Math.round(wCfg.damage * 1.10) });
      hCfg = (GameData.HELMETS && GameData.HELMETS[ar.helmetId || 'helmet_lv2']) || (GameData.HELMETS && GameData.HELMETS.helmet_lv2) || null;
      aCfg = (GameData.ARMORS && GameData.ARMORS[ar.armorId || 'armor_lv2']) || (GameData.ARMORS && GameData.ARMORS.armor_lv2) || null;
      bCfg = null;
      ammoCfg = (GameData.AMMO_TIERS && GameData.AMMO_TIERS[ar.ammoId || 'ammo_lv3']) || (GameData.AMMO_TIERS && GameData.AMMO_TIERS.ammo_lv3) || null;
      modeArenaPerk = ar.perk || 'vampire_ammo';
    } else if (mode === 'duel') {
      // 4) 1v1 Duel: Independent Duel Preset & Ammo System (Unranked)
      const dl = save.duelLoadout || { preset: 'evolution', weaponId: 'ak47', ammoId: 'ammo_lv2' };
      const startWid = dl.preset === 'sniper_duel' ? 'm24' : (dl.preset === 'rifle_duel' ? (dl.weaponId || 'ak47') : 'ak47');
      const cWid = GameData.WEAPONS[startWid] ? startWid : 'ak47';
      hasGun = true;
      wMods = { optic: 'red_dot', muzzle: 'none', grip: 'none', mag: 'none' };
      wCfg = GameData.getModifiedWeapon(cWid, wMods);
      hCfg = (GameData.HELMETS && GameData.HELMETS.helmet_lv2) || null;
      aCfg = (GameData.ARMORS && GameData.ARMORS.armor_lv2) || null;
      bCfg = null;
      ammoCfg = (GameData.AMMO_TIERS && GameData.AMMO_TIERS[dl.ammoId || 'ammo_lv2']) || (GameData.AMMO_TIERS && GameData.AMMO_TIERS.ammo_lv2) || null;
    } else if (mode === 'br') {
      // Battle Royale: fair starter drop kit + loot crates & air-drops across the map
      hasGun = true;
      wMods = { optic: 'red_dot', muzzle: 'none', grip: 'none', mag: 'none' };
      wCfg = GameData.getModifiedWeapon('mp5', wMods);
      hCfg = (GameData.HELMETS && GameData.HELMETS.helmet_lv1) || null;
      aCfg = (GameData.ARMORS && GameData.ARMORS.armor_lv1) || null;
      bCfg = (GameData.BACKPACKS && GameData.BACKPACKS.bag_lv1) || null;
      ammoCfg = (GameData.AMMO_TIERS && GameData.AMMO_TIERS.ammo_lv2) || null;
    } else if (mode === 'hall') {
      hasGun = false;
      wMods = {};
      wCfg = null;
      hCfg = (save.equippedHelmet && GameData.HELMETS && GameData.HELMETS[save.equippedHelmet]) || null;
      aCfg = (save.equippedArmor && GameData.ARMORS && GameData.ARMORS[save.equippedArmor]) || null;
      bCfg = (save.equippedBackpack && GameData.BACKPACKS && GameData.BACKPACKS[save.equippedBackpack]) || null;
      ammoCfg = null;
    } else {
      // Shooting Range: prefer the weapon currently equipped in Stash/Lobby!
      const ar = save.arenaLoadout || save.competitiveLoadout || { weaponId: 'm4a1', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' } };
      const cWid = (save.equippedWeapon && GameData.WEAPONS[save.equippedWeapon])
        ? save.equippedWeapon
        : ((ar.weaponId && GameData.WEAPONS[ar.weaponId]) ? ar.weaponId : 'm4a1');
      hasGun = true;
      wMods = (save.weaponMods && save.weaponMods[cWid]) || ar.mods || { optic: 'red_dot', muzzle: 'none', grip: 'none', mag: 'none' };
      wCfg = GameData.getModifiedWeapon(cWid, wMods);
      hCfg = (GameData.HELMETS && GameData.HELMETS[save.equippedHelmet || 'helmet_lv2']) || null;
      aCfg = (GameData.ARMORS && GameData.ARMORS[save.equippedArmor || 'armor_lv2']) || null;
      bCfg = null;
      ammoCfg = (GameData.AMMO_TIERS && GameData.AMMO_TIERS[ar.ammoId || 'ammo_lv3']) || (GameData.AMMO_TIERS && GameData.AMMO_TIERS.ammo_lv3) || null;
    }
    player.bombKit = modeBombKit;
    player.arenaPerk = modeArenaPerk;
    const skinId = hasGun ? (save.weaponSkins[wCfg.id] || 'default') : 'default';

    player.operator = opCfg;
    player.weaponId = hasGun ? wCfg.id : '';
    // Apply equipped Tactical Magazine (弹匣系统) stats!
    setPlayerMagazine(mode === 'extraction' ? save.equippedMag : '');
    if (wCfg) wCfg = finalizeWeaponCfg(wCfg);
    noviceRaid = mode === 'extraction' && !(options && options.isTutorial) && noviceRaidsLeft() > 0;
    raidLedger = {
      entry: {}, boundOut: {}, gunsWithAmmo: new Set(), infAmmo: isRedeemInfAmmoOn(),
      slotCarried: {
        helmet: !!hCfg,
        armor: !!aCfg,
        backpack: !!bCfg,
        weapon: !!hasGun,
        magazine: !!player.magId
      },
      modCarried: buildModCarried(wCfg && wCfg.mods, !!hasGun),
      carriedRounds: 0
    };
    player.weaponCfg = wCfg;
    player.activeSkinId = skinId;
    player.ammoCfg = ammoCfg;
    player.helmetCfg = hCfg;
    player.armorCfg = aCfg;
    player.backpackCfg = bCfg;
    player.knifeCfg = (GameData.KNIFE_SKINS && GameData.KNIFE_SKINS[save.equippedKnife]) || GameData.KNIFE_SKINS.knife_default;
    inspectAnim = 0;
    gunInspectAnim = 0;

    if (mode === 'extraction') {
      const rigItems = Array.isArray(save.rigItems) ? save.rigItems : [];
      if (!ammoCfg && rigItems.length && GameData.AMMO_TIERS) {
        const firstLoadedMag = rigItems.find(it => it && it.gearType === 'magazine' && (it.ammoId || it.loadedAmmoId) && (Number(it.rounds ?? it.loadedRounds) || 0) > 0);
        const fbAid = firstLoadedMag ? (firstLoadedMag.ammoId || firstLoadedMag.loadedAmmoId) : '';
        if (fbAid && GameData.AMMO_TIERS[fbAid]) {
          ammoCfg = GameData.AMMO_TIERS[fbAid];
          player.ammoCfg = ammoCfg;
        }
      }
      const rigEntryRounds = rigItems.reduce((sum, it) => {
        if (!it) return sum;
        if (it.gearType === 'magazine') {
          const mAid = it.ammoId || it.loadedAmmoId || '';
          if (!ammoCfg || !mAid || mAid === ammoCfg.id) return sum + Math.max(0, Number(it.rounds ?? it.loadedRounds ?? 0) || 0);
        } else if (it.gearType === 'ammo' && ammoCfg && it.gearId === ammoCfg.id) {
          return sum + Math.max(0, Number(it.ammoCount ?? it.ammoAmt ?? 0) || 0);
        }
        return sum;
      }, 0);
      const stock = (ammoCfg && save.ammoStock && save.ammoStock[ammoCfg.id]) || 0;
      const fromStock = wCfg ? Math.min(stock, Math.max(0, wCfg.magSize + wCfg.reserve - rigEntryRounds)) : 0;
      raidLedger.rigEntryRounds = rigEntryRounds;
      raidLedger.entry = {
        weaponId: player.weaponId,
        ammoId: ammoCfg ? ammoCfg.id : '',
        rounds: fromStock
      };
      Object.entries(wMods || {}).forEach(([slot, id]) => {
        const key = slot + ':' + id;
        if ((save.boundParts || {})[key] > 0) raidLedger.boundOut[key] = false;
      });
      [{ gearType: 'weapon', gearId: player.weaponId }].concat(save.backpackItems || []).forEach(it => {
        if (it && it.gearType === 'weapon' && it.gearId) raidLedger.gunsWithAmmo.add(it.gearId);
      });
    }
    if (wCfg) {
      if (isRedeemInfAmmoOn()) {
        player.mag = wCfg.magSize;
        player.reserve = 9999;
      } else if (mode === 'extraction') {
        const stock = (ammoCfg && save.ammoStock && save.ammoStock[ammoCfg.id]) ? save.ammoStock[ammoCfg.id] : 0;
        const totalAvail = stock + (raidLedger.rigEntryRounds || 0);
        const loadMag = Math.min(wCfg.magSize, totalAvail);
        const loadRes = Math.min(wCfg.reserve + (raidLedger.rigEntryRounds || 0), Math.max(0, totalAvail - loadMag));
        player.mag = loadMag;
        player.reserve = loadRes;
        raidLedger.carriedRounds = loadMag + loadRes;
        if (totalAvail <= 0) {
          setTimeout(() => showToast(isMobileTouchUI() ? '🚨 子弹打光了！点「切刀」换近战' : '🚨 子弹打光了！按 2 换刀'), 600);
        } else if (totalAvail < 30) {
          setTimeout(() => showToast(`⚠️ 只剩 ${totalAvail} 发，省着打`), 600);
        }
      } else {
        player.mag = wCfg.magSize;
        player.reserve = mode === 'range' ? 9999 : wCfg.reserve;
      }
    } else {
      player.mag = 0;
      player.reserve = 0;
    }
    if (mode === 'extraction' && !options?.isTutorial) {
      if (!save.raidHintsSeen || typeof save.raidHintsSeen !== 'object') save.raidHintsSeen = {};
      if (!save.raidHintsSeen.start) {
        save.raidHintsSeen.start = true;
        GameStorage.save();
        setTimeout(() => {
          if (running && mode === 'extraction' && !tutorialActive) {
            showToast(isMobileTouchUI() ? '💡 找物资箱，靠近点「打开物资箱」搜索' : `💡 找物资箱，靠近按 ${formatBindLabel('interact')} 搜索`);
          }
        }, 1800);
      }
    }
    cancelReload();
    player.reloading = false;
    player.reloadTimer = 0;
    player.fanShots = 0;
    player.fireCooldown = 0;
    player.ads = false;
    player.slot = hasGun ? 1 : 2;
    player.hp = 100;
    player.maxHp = 100;
    player.down = null;
    player.downs = 0;
    rescue = nearbyDowned = null;
    const extraArmor = (opCfg.id === 'bastion' ? 30 : 0) + (mode === 'bomb' && player.bombKit === 'heavy_shield' ? 35 : 0);
    const baseShield = (aCfg ? aCfg.shield : 0) + (hCfg ? hCfg.shield : 0) + extraArmor;
    player.armor = baseShield;
    player.maxArmor = baseShield;
    player.dr = Math.min(0.75, (aCfg ? aCfg.dr : 0) + (opCfg.id === 'bastion' ? 0.08 : 0));
    player.headDr = hCfg ? hCfg.headDr : 0;
    player.scanCd = 0;
    player.scanActive = 0;
    player.speedBoostTimer = 0;
    player.opBuffTimer = 0;     // 星澜·星潮共振 伤害增幅
    player.phaseTimer = 0;      // 月絨·絨影潛伏 减伤
    player.umbraRushTimer = 0;  // 月絨·被动 击杀后加速
    player.regenTimer = 0;      // 陽絨·陽絨療癒 持续回复
    player.cryoSlowTimer = 0;
    resetPlayerMotion();
    player.kills = 0;
    player.deaths = 0;
    player.killStreak = 0;
    player.respawnTimer = 0;

    // Supplies carried into raid (Aegis operator gets +1 bonus medkit!)
    const bonusMed = opCfg.id === 'aegis' ? 1 : 0;
    if (mode === 'extraction') {
      player.medkits = Math.min(3, save.supplies.medkit || 0) + bonusMed;
      player.shields = Math.min(3, save.supplies.shield_cell || 0);
      player.frags = Math.min(3, save.supplies.frag || 0);
      player.flashes = Math.min(3, save.supplies.flash || 0);
      player.smokes = Math.min(3, save.supplies.smoke || 0);
      save.stats.raids = (save.stats.raids || 0) + 1;
      save.noviceKitDue = false; // 已经带着别的装备再出击，不再补发
      GameStorage.save();
    } else if (mode === 'bomb' && player.bombKit === 'utility_pack') {
      player.medkits = 2 + bonusMed;
      player.shields = 2;
      player.frags = 3;
      player.flashes = 3;
      player.smokes = 3;
    } else {
      player.medkits = 2 + bonusMed;
      player.shields = 2;
      player.frags = 3;
      player.flashes = 3;
      player.smokes = 3;
    }

    // Initialize In-Raid Tactical Contract
    openedCrateIds = new Set();
    bossKilledInRaid = false;
    botReinforceTimer = 65;
    if (mode === 'extraction' && GameData.CONTRACTS) {
      const pick = GameData.CONTRACTS[Math.floor(Math.random() * GameData.CONTRACTS.length)];
      activeContract = { ...pick, progress: 0, done: false };
    } else {
      activeContract = null;
    }

    // Inventory grids (Chest Rig + Backpack; preserve exact 2D coordinates arranged in lobby!)
    const rCfg = (mode === 'extraction' && save.equippedRig && GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[save.equippedRig]) || null;
    player.rigCfg = rCfg;
    if (rCfg) raidLedger.slotCarried.rig = true;
    rigGrid = {
      cols: rCfg ? rCfg.cols : 0,
      rows: rCfg ? rCfg.rows : 0,
      rigId: rCfg ? rCfg.id : '',
      pockets: rCfg && Array.isArray(rCfg.pockets) ? rCfg.pockets : [],
      items: []
    };
    if (mode === 'extraction' && rCfg && Array.isArray(save.rigItems) && save.rigItems.length) {
      if (GameStorage && GameStorage.settleRig) GameStorage.settleRig(save);
      save.rigItems.forEach(it => {
        if (!it) return;
        const mAid = it.ammoId || it.loadedAmmoId || '';
        const preloadedMag = it.gearType === 'magazine' && (!ammoCfg || !mAid || mAid === ammoCfg.id) && (Number(it.rounds ?? it.loadedRounds ?? 0) || 0) > 0;
        const preloadedAmmo = it.gearType === 'ammo' && ammoCfg && it.gearId === ammoCfg.id && (Number(it.ammoCount ?? it.ammoAmt ?? 0) || 0) > 0;
        rigGrid.items.push({
          ...it,
          gx: Number.isInteger(it.gx) ? it.gx : 0,
          gy: Number.isInteger(it.gy) ? it.gy : 0,
          w: Math.max(1, it.w || 1),
          h: Math.max(1, it.h || 1),
          rotated: !!it.rotated,
          searched: true,
          carried: true,
          _rigPreloaded: !!(preloadedMag || preloadedAmmo)
        });
      });
    }
    bagGrid = { cols: bCfg ? bCfg.cols : 2, rows: bCfg ? bCfg.rows : 2, items: [] };
    if (mode === 'extraction' && Array.isArray(save.backpackItems) && save.backpackItems.length) {
      if (GameStorage && GameStorage.settleBackpack) GameStorage.settleBackpack(save);
      const occ = Array.from({ length: bagGrid.rows }, () => Array(bagGrid.cols).fill(false));
      const canOcc = (gx, gy, w, h) => {
        if (!Number.isInteger(gx) || !Number.isInteger(gy) || gx < 0 || gy < 0 || gx + w > bagGrid.cols || gy + h > bagGrid.rows) return false;
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) if (occ[gy + dy][gx + dx]) return false;
        return true;
      };
      const markOcc = (gx, gy, w, h) => {
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) occ[gy + dy][gx + dx] = true;
      };
      const fitBag = (w, h) => {
        for (let r = 0; r <= bagGrid.rows - h; r++) {
          for (let c = 0; c <= bagGrid.cols - w; c++) {
            if (canOcc(c, r, w, h)) {
              markOcc(c, r, w, h);
              return { gx: c, gy: r, w, h };
            }
          }
        }
        return null;
      };
      const pendingFit = [];
      save.backpackItems.forEach(it => {
        const iw = Math.min(bagGrid.cols, Math.max(1, it.w || 1));
        const ih = Math.min(bagGrid.rows, Math.max(1, it.h || 1));
        if (canOcc(it.gx, it.gy, iw, ih)) {
          markOcc(it.gx, it.gy, iw, ih);
          bagGrid.items.push({ ...it, gx: it.gx, gy: it.gy, w: iw, h: ih, rotated: !!it.rotated, searched: true, carried: true });
        } else {
          pendingFit.push({ it, iw, ih });
        }
      });
      pendingFit.forEach(({ it, iw, ih }) => {
        const pos = fitBag(iw, ih) || (iw !== ih ? fitBag(ih, iw) : null);
        if (pos) bagGrid.items.push({ ...it, gx: pos.gx, gy: pos.gy, w: pos.w, h: pos.h, rotated: pos.w !== iw ? !it.rotated : !!it.rotated, searched: true, carried: true });
      });
      // 身上一發都沒有時，把背包裡的子彈上膛；其餘留在格子裡，換彈不足時才取用
      if (wCfg && player.mag + player.reserve <= 0 && topUpReserve(wCfg.magSize + wCfg.reserve)) {
        player.mag = Math.min(wCfg.magSize, player.reserve);
        player.reserve -= player.mag;
      }
    }
    const scCfg = (GameData.getActiveSafeContainer ? GameData.getActiveSafeContainer(save) : (GameData.SAFE_CONTAINERS && GameData.SAFE_CONTAINERS[save.safeContainerId || 'safe_2x2'])) || { cols: 2, rows: 2 };
    safeGrid = { cols: scCfg.cols, rows: scCfg.rows, items: [] };
    player.stealth = false;
    const sbEl = document.getElementById('hud-stealth-badge');
    if (sbEl) sbEl.classList.add('hidden');
    window.__leverExtractUnlocked = false;
    window.__airdropTimer = 45;
    window.__airdropCount = 0;
    renderRangeQuickBar();

    // Spawn Position (Expanded 220x220 map corners + 1v1 Duel + Collection Hall!)
    assignTeamSpawn(mpJoinData);
    if (mode === 'hall') {
      player.pos.set(0, 1.7, 11.5);
      player.yaw = 0;
    } else if (mode === 'range') {
      player.pos.set(0, 1.7, 16);
      player.yaw = 0;
    } else if (mode === 'duel') {
      placeAtTeamBase(34);
    } else if (mode === 'bomb') {
      placeAtTeamBase(68);
    } else if (mode === 'extraction') {
      const isMega = !!(mapData && mapData.mapHalfSize >= 260);
      const spawns = (mapData && Array.isArray(mapData.playerSpawns) && mapData.playerSpawns.length)
        ? mapData.playerSpawns
        : (isMega
          ? [[-255, 255], [255, 255], [-255, -255], [255, -255], [0, 285], [-285, 0]]
          : [[-88, 84], [88, 84], [-88, -84], [88, -84]]);
      const rawSp = spawns[Math.floor(Math.random() * spawns.length)];
      const safeSp = findClearPos(rawSp[0], rawSp[1], 1.1);
      player.pos.set(safeSp.x, 1.7, safeSp.z);
      player.yaw = Math.atan2(safeSp.x, safeSp.z);
    } else if (mode === 'br') {
      const ang = Math.random() * Math.PI * 2;
      const dist = 340 + Math.random() * 380;
      const lim = (mapData && mapData.mapHalfSize ? mapData.mapHalfSize : 900) - 60;
      const rx = Math.max(-lim, Math.min(lim, Math.cos(ang) * dist));
      const rz = Math.max(-lim, Math.min(lim, Math.sin(ang) * dist));
      const safeSp = findClearPos(rx, rz, 1.1);
      player.pos.set(safeSp.x, 1.7, safeSp.z);
      player.yaw = Math.atan2(safeSp.x, safeSp.z);
      if (mapData && typeof mapData.spawnVehicleAt === 'function') {
        const nearbyVehTypes = ['moto', 'atv', Math.random() < 0.5 ? 'heli' : 'jet'];
        nearbyVehTypes.forEach((vt, vi) => {
          const va = ang + (vi - 1) * 0.85;
          const vd = 34 + vi * 14;
          const vSp = findClearPos(
            Math.max(-lim, Math.min(lim, safeSp.x + Math.cos(va) * vd)),
            Math.max(-lim, Math.min(lim, safeSp.z + Math.sin(va) * vd)),
            2.2
          );
          mapData.spawnVehicleAt(vt, vSp.x, vSp.z, va);
        });
      }
    } else {
      placeAtTeamBase(86);
    }
    player.pitch = 0;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();

    // Viewmodels attached to camera
    fpArmsIkRig = null;
    gunMesh = null;
    adsBlend = 0;
    _lastScopeKey = '';
    viewmodelGroup = new THREE.Group();
    // 灯挂在镜头上，不随手持武器一起隐藏：灯数一变，全场材质都要重新编译，第一次阵亡、上车或切第三人称时画面会停住
    vmRimLight = new THREE.PointLight(0xffe8cc, 0.45, 2.2);
    vmRimLight.position.set(0.35, 0.28, -0.15);
    vmMuzzleLight = new THREE.PointLight(0xffb454, 0, 5.5);
    vmMuzzleLight.position.set(0.15, -0.05, -0.95);
    viewmodelGroup.visible = (mode !== 'hall');
    camera.add(vmRimLight, vmMuzzleLight);
    camera.add(viewmodelGroup);

    if (wCfg) {
      const next = GameModels.createWeaponModel(wCfg.id, skinId, wMods);
      next.position.set(0.24, -0.22, -0.44);
      setFirstPersonGun(next, wCfg.id);
    } else {
      if (window.GameModels && GameModels.createFirstPersonArms) {
        const curS = GameStorage.get();
        const opId = (player.operator && player.operator.id) || curS.equippedOperator || 'phantom';
        const skId = (curS.operatorSkinsByWalker && curS.operatorSkinsByWalker[opId]) || curS.equippedOperatorSkin || 'op_default';
        const opSkin = (GameData.OPERATOR_SKINS && GameData.OPERATOR_SKINS[skId]) || null;
        const arms = GameModels.createFirstPersonArms(opSkin, opId, 'm4a1');
        if (arms && arms.ikRig) {
          viewmodelGroup.add(arms.ikRig);
          fpArmsIkRig = arms.ikRig;
        }
      }
    }

    equipKnifeMesh();
    document.getElementById('slot-ind-1').classList.toggle('active', player.slot === 1);
    document.getElementById('slot-ind-2').classList.toggle('active', player.slot === 2);
    if (!wCfg && mode !== 'hall') showToast('⚠️ 未配备主武器！当前仅携带近战刀，可去击杀敌方摸取枪械与护甲！');

    // Match counters
    raidTimeLeft = 600;
    extractTimer = 0;
    hideExtractBox(); // 上一局在撤离圈里离开时，说明框还开着
    extractTickAccum = 0;
    currentExtractPoint = null;
    extractingAnim = false;
    const wf = document.getElementById('warp-flash-overlay');
    if (wf) { wf.classList.remove('active'); wf.style.opacity = '0'; }
    blueScore = 0;
    redScore = 0;
    arenaTarget = (mode === 'duel' || mode === 'bomb') ? 5 : 25;
    bombState = {
      round: 1, planted: false, site: null, plantProgress: 0,
      planting: false, detonateTimer: 30.0, beepAccum: 0, roundResetTimer: 0, bombMesh: null
    };
    tracers = [];
    droppedMags = [];
    throwables = [];
    activeExplosions = [];
    activeFinishers = [];
    reactiveKillStage = 0;
    resonanceCharge = 0;
    pulseScanTimer = 0;
    bombCash = 2400;
    bombAnomaly = null;
    bombPhaseRing = null;
    camShake = 0;
    camLandDip = 0;
    lastHurtTime = 0;
    if (mode === 'bomb') rollBombAnomaly();
    else {
      const ap = document.getElementById('hud-anomaly-pill');
      if (ap) ap.classList.add('hidden');
    }
    renderResonanceBar();
    smokeClouds = [];
    arenaDrops = [];
    nearbyArenaDrop = null;
    overclockTimer = 0;
    portalCd = 0;
    starOverlordTimer = 0;
    duelRingBurnAccum = 0;
    brRingBurnAccum = 0;
    brAirdropTimer = 36;
    brTotalContestants = 16;
    scanRing = null;

    player.spawnGuard = (mode === 'extraction' || mode === 'br') ? SPAWN_GUARD_SEC : 0;
    syncMinimapLegend();
    renderSpawnGuard();
    lastHit = null;
    hurtLog = [];
    deadBannerFor = -1;
    // 先登记房里的真人，补位人机的数量才算得对
    if (isMultiplayer && mpJoinData && Array.isArray(mpJoinData.peers)) {
      mpJoinData.peers.forEach(p => upsertRemotePlayer(p));
    }
    spawnBots();
    placeNoviceCrate();
    buildRegionSigns();
    startRift(!!(options && options.isTutorial));
    if (mode === 'extraction') {
      const _dCfgToast = getExtractDiffCfg();
      const _mCfgToast = (GameData.MAPS && GameData.MAPS[currentMapId]) || {};
      if (_dCfgToast && _mCfgToast.bossName) {
        setTimeout(() => {
          if (running && mode === 'extraction') {
            showToast(`🎯【${_dCfgToast.short} · ${_mCfgToast.name}】首领：${_mCfgToast.bossName}（${_mCfgToast.bossSkillName || '首领战技'}）· 赏金×${_dCfgToast.rewardMult}`);
          }
        }, 1200);
      }
    }
    thirdPerson = canUseThirdPerson();
    player3pWalkPhase = 0;
    rebuildPlayer3pMesh();
    syncCamViewButton();
    const camToggleBtn = document.getElementById('btn-toggle-cam-view');
    if (camToggleBtn && !camToggleBtn._bound) {
      camToggleBtn._bound = true;
      camToggleBtn.addEventListener('click', e => {
        if (document.body.classList.contains('hud-layout-editing')) return;
        e.stopPropagation();
        toggleThirdPersonView();
      });
    }

    // UI Toggle
    document.getElementById('lobby-screen').classList.remove('active');
    document.getElementById('hud-screen').classList.add('active');
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('inventory-overlay').classList.add('hidden');
    document.getElementById('result-overlay').classList.add('hidden');
    document.getElementById('reload-ring-wrap').classList.add('hidden');
    hideBossBar();
    document.getElementById('hud-extraction-bar').classList.toggle('hidden', mode !== 'extraction');
    document.getElementById('hud-arena-bar').classList.toggle('hidden', isTutRun || (mode !== 'arena' && mode !== 'duel' && mode !== 'bomb'));
    const brBar = document.getElementById('hud-br-bar');
    if (brBar) brBar.classList.toggle('hidden', mode !== 'br');
    const isHallMode = (mode === 'hall');
    const hallHud = document.getElementById('hall-hud-bar');
    if (hallHud) {
      hallHud.classList.toggle('hidden', !isHallMode);
      if (isHallMode && currentHallData) {
        const hTitle = document.getElementById('hall-hud-title');
        const hCode = document.getElementById('hall-hud-room-code');
        const hVis = document.getElementById('hall-hud-visitors');
        const redDep = Array.isArray(currentHallData.redItems) ? currentHallData.redItems.filter(it => (it.deposited || 0) > 0).length : 0;
        if (hTitle) hTitle.textContent = `🏛️ ${currentHallData.hostName || '星蚀行者'} 的红色收藏大厅 · 大红 ${redDep}/7`;
        if (hCode) {
          hCode.textContent = activeHallRoomId ? `房号 ${activeHallRoomId}` : '单人离线参观';
          hCode.dataset.code = activeHallRoomId || '';
        }
        if (hVis) hVis.textContent = `👥 ${1 + Object.keys(remotePlayers).length} 人`;
        if (!hallHud._wired) {
          hallHud._wired = true;
          const invBtn = document.getElementById('btn-hall-invite-friend');
          const arrBtn = document.getElementById('btn-hall-arrange-cabinets');
          const exitBtn = document.getElementById('btn-hall-exit');
          if (invBtn) invBtn.addEventListener('click', e => {
            e.stopPropagation();
            cursorFree = true;
            mouseDown = false;
            exitLock();
            if (window.GameUI && GameUI.openFriendsModal) GameUI.openFriendsModal();
          });
          if (arrBtn) arrBtn.addEventListener('click', e => {
            e.stopPropagation();
            cursorFree = true;
            mouseDown = false;
            exitLock();
            if (window.GameUI && GameUI.openHallCabinetModal) GameUI.openHallCabinetModal(-1);
          });
          if (exitBtn) exitBtn.addEventListener('click', e => {
            e.stopPropagation();
            stopToLobby();
            document.getElementById('hud-screen').classList.remove('active');
            document.getElementById('lobby-screen').classList.add('active');
            if (window.GameUI && GameUI.refreshLobby) GameUI.refreshLobby();
          });
          if (hCode) hCode.addEventListener('click', e => {
            e.stopPropagation();
            const c = hCode.dataset.code || '';
            if (c && navigator.clipboard) {
              navigator.clipboard.writeText(c).catch(() => {});
              showToast(`📋 已复制收藏大厅房号：${c}`);
            }
          });
        }
      }
    }
    ['hud-bottom-left', 'hud-bottom-right', 'crosshair', 'hud-minimap-wrap'].forEach(hid => {
      const el = document.getElementById(hid);
      if (el) el.classList.toggle('hidden', isHallMode);
    });
    ['m-btn-ads', 'm-btn-reload', 'm-btn-swap', 'm-btn-fire'].forEach(mid => {
      const el = document.getElementById(mid);
      if (el) el.classList.toggle('hidden', isHallMode);
    });
    const mCons = document.querySelector('#mobile-controls .mobile-consumables');
    if (mCons) mCons.classList.toggle('hidden', isHallMode);
    const rcBar = document.getElementById('range-challenge-bar');
    if (rcBar) rcBar.classList.toggle('hidden', mode !== 'range');
    if (rcBar && mode === 'range') {
      rcBar.classList.remove('in-challenge');
      document.getElementById('range-challenge-status').textContent = '🎯 靶场';
      rcBar.scrollLeft = 0;
    }
    rangeChallenge = { active: false, type: '', timeLeft: 0, hits: 0, headshots: 0, shots: 0 };
    document.getElementById('hud-killfeed').innerHTML = '';
    clearCombatBanners();
    lockFail = '';
    resetFreeMouse();
    lockHintUntil = performance.now() + 5000;
    if (window.GameNavHud) { GameNavHud.mount(); GameNavHud.clear(); }
    document.getElementById('hud-chat-log').innerHTML = '';
    document.getElementById('hud-mp-bar').classList.toggle('hidden', !isMultiplayer);
    document.getElementById('hud-chat-wrap').classList.toggle('hidden', !isMultiplayer);
    const contractEl = document.getElementById('hud-contract-box');
    if (contractEl) contractEl.classList.toggle('hidden', !activeContract);
    const skillNameEl = document.getElementById('skill-scan-name');
    if (skillNameEl && player.operator) skillNameEl.textContent = player.operator.icon + ' ' + player.operator.skillName;
    if (isMultiplayer && mpJoinData && mpJoinData.room) {
      if (isHallMode) {
        document.getElementById('hud-room-code').textContent = `${mpJoinData.room.id} (红色收藏大厅)`;
        addChatLine('系统', `已进入 ${currentHallData ? currentHallData.hostName : ''} 的红色收藏大厅 [${mpJoinData.room.id}]，靠近展台按 ${formatBindLabel('interact')} 观赏！`);
      } else {
        const sqTxt = `${mpJoinData.room.squadCount || 3}队 · ${mpJoinData.room.squadSize || 4}排 · 你在${mpJoinData.yourSquadId || 1}号队`;
        document.getElementById('hud-room-code').textContent = `${mpJoinData.room.id} (${sqTxt})`;
        addChatLine('系统', `已进入房间 ${mpJoinData.room.id} [${sqTxt}]，按 ${GameStorage.formatKeyCode(chatOpenKey())} 聊天！`);
      }
    }
    document.getElementById('m-btn-bag').classList.toggle('hidden', mode !== 'extraction' && mode !== 'br');
    const mChatBtn = document.getElementById('m-btn-chat');
    if (mChatBtn) mChatBtn.classList.toggle('hidden', !isMultiplayer);

    applyMobileModeUI();
    if (window.GameUI && GameUI.applyMobileLayout) GameUI.applyMobileLayout();
    updateHudStatic();
    requestLock();
    if (isHallMode) {
      setTimeout(() => showToast(`🏛️ 欢迎来到星蚀红色收藏大厅！靠近展台按 ${formatBindLabel('interact')} 观赏典藏`), 500);
    } else if (player.operator && player.operator.quotes && player.operator.quotes.start) {
      setTimeout(() => showToast(`${player.operator.icon} ${player.operator.name}：${player.operator.quotes.start}`), 700);
    }

    lastTime = performance.now();
    if (tutorialActive && !(options && options.isTutorial)) {
      tutorialActive = false;
      const tb = document.getElementById('tutorial-hud-banner');
      if (tb) tb.classList.add('hidden');
    }
    const rqb = document.getElementById('range-quick-bar');
    if (rqb && mode !== 'range') rqb.classList.add('hidden');
    const sr = document.getElementById('hud-sound-radar');
    if (sr) sr.innerHTML = '';
    if (animId) cancelAnimationFrame(animId);
    lastRenderTime = -Infinity;
    fpsFrameCount = 0;
    fpsLastSample = lastTime;
    if (window.GameCinematics && (matchCinematics || tutorialActive)) {
      GameCinematics.preload(tutorialActive ? ['outroExtract'] : [mode === 'extraction' ? 'outroExtract' : 'outroWin', 'outroLose'], cineContext());
    }
    openRaidMark();
    if (matchCinematics) beginIntro();
    keepEffectShaders();
    // 有进场动画就先在背后编译，等角色模型到齐再一次画好；没有动画的模式现在就画
    if (extractingAnim) sendShaders();
    else primeScene();
    loop(lastTime);
    hideDeployLoader(false);
  }

  function endMatchInput() {
    clearTimeout(lockRetry);
    if (window.GameNavHud) GameNavHud.clear();
    GameRift.stop();
    running = false;
    player.down = rescue = nearbyDowned = rescueBot = null;
    renderDown();
    paused = false;
    const blind = document.getElementById('flash-blind-overlay');
    if (blind) {
      clearTimeout(blind._t);
      blind.classList.remove('active');
    }
    rangeChallenge.active = false;
    document.getElementById('pause-overlay')?.classList.add('hidden');
    closeTacticalMap();
    closeInventory();
    cursorFree = false;
    chatOpen = false;
    const input = document.getElementById('hud-chat-input');
    if (input) {
      input.blur();
      input.value = '';
      input.classList.add('hidden');
    }
    resetGameplayInput();
    cancelReload();
    cancelInspect();
    clearEspOverlay();
    exitLock();
  }

  // 首领血条只在突袭里刷新，换模式或离场时要主动收起
  function hideBossBar() {
    const bar = document.getElementById('hud-boss-bar');
    if (bar) bar.classList.add('hidden');
    _hudCache.bsV = false;
  }

  function stopToLobby() {
    // 没走结算就离开突袭：无损期内直接清掉记录，过了就按阵亡补结算
    if (raidMark) {
      if (running) beatRaidMark(true);
      raidMark = null;
      const left = GameStorage.settleOpenRaid();
      if (left && left.kind === 'lost' && window.GameUI && GameUI.showLeftRaid) setTimeout(() => GameUI.showLeftRaid(left), 60);
    }
    clearBombFinishTimer();
    stopCinematic();
    hideBossBar();
    extractingAnim = false;
    hideDeployLoader(true);
    endMatchInput();
    if (isMultiplayer && window.GameNet) GameNet.leaveRoom();
    isMultiplayer = false;
    currentHallData = null;
    nearbyHallPedestal = null;
    activeHallRoomId = '';
    const hallHud = document.getElementById('hall-hud-bar');
    if (hallHud) hallHud.classList.add('hidden');
    const htStop = document.getElementById('hud-toast');
    if (htStop) {
      clearTimeout(htStop._t);
      htStop.classList.remove('show');
      htStop.textContent = '';
    }
    activeVehicle = null;
    nearbyVehicle = null;
    mobileClimbUp = false;
    mobileClimbDown = false;
    const vehBarStop = document.getElementById('hud-vehicle-bar');
    if (vehBarStop) vehBarStop.classList.add('hidden');
    const brBarStop = document.getElementById('hud-br-bar');
    if (brBarStop) brBarStop.classList.add('hidden');
    ['hud-bottom-left', 'hud-bottom-right', 'crosshair', 'hud-minimap-wrap'].forEach(hid => {
      const el = document.getElementById(hid);
      if (el) el.classList.remove('hidden');
    });
    ['m-btn-ads', 'm-btn-reload', 'm-btn-swap', 'm-btn-fire'].forEach(mid => {
      const el = document.getElementById(mid);
      if (el) el.classList.remove('hidden');
    });
    const mCons = document.querySelector('#mobile-controls .mobile-consumables');
    if (mCons) mCons.classList.remove('hidden');
    if (viewmodelGroup) viewmodelGroup.visible = true;
    applyMobileModeUI();
    const mc = document.getElementById('mobile-controls');
    if (mc) mc.classList.add('hidden');
    if (tutorialActive) {
      tutorialActive = false;
      const tb = document.getElementById('tutorial-hud-banner');
      if (tb) tb.classList.add('hidden');
    }
    if (typeof syncTutorialHighlights === 'function') syncTutorialHighlights(false, -1);
    const rqb = document.getElementById('range-quick-bar');
    if (rqb) rqb.classList.add('hidden');
    const supBar = document.getElementById('hud-support-bar');
    if (supBar) supBar.classList.add('hidden');
    const ap = document.getElementById('hud-anomaly-pill');
    if (ap) ap.classList.add('hidden');
    const bbm = document.getElementById('bomb-buy-modal');
    if (bbm) bbm.classList.add('hidden');
    const sr = document.getElementById('hud-sound-radar');
    if (sr) sr.innerHTML = '';
    if (scene) {
      tracers.forEach(t => { if (t && t.line) { scene.remove(t.line); disposeTransientObject(t.line); } });
      droppedMags.forEach(m => { if (m && m.mesh) { scene.remove(m.mesh); disposeTransientObject(m.mesh); } });
      throwables.forEach(th => { if (th && th.mesh) { scene.remove(th.mesh); disposeTransientObject(th.mesh); } });
      activeExplosions.forEach(ex => { if (ex && ex.mesh) { scene.remove(ex.mesh); disposeTransientObject(ex.mesh); } });
      activeFinishers.forEach(fin => {
        if (fin && fin.grp) scene.remove(fin.grp);
        if (fin && fin.mats) fin.mats.forEach(mt => { try { if (mt && mt.dispose) mt.dispose(); } catch {} });
      });
      smokeClouds.forEach(sm => { if (sm && sm.grp) { scene.remove(sm.grp); disposeTransientObject(sm.grp); } });
      impactDecals.forEach(dc => { if (dc && dc.grp) { scene.remove(dc.grp); disposeTransientObject(dc.grp); } });
    }
    tracers = [];
    impactDecals = [];
    droppedMags = [];
    throwables = [];
    activeExplosions = [];
    activeFinishers = [];
    smokeClouds = [];
    if (scene) {
      disposeSceneResources(scene);
      scene = null;
    }
    if (animId) cancelAnimationFrame(animId);
    document.getElementById('hud-screen').classList.remove('active');
    const lobby = document.getElementById('lobby-screen');
    if (lobby) {
      lobby.classList.add('active');
      lobby.style.overflowY = 'auto';
      lobby.style.touchAction = 'pan-y';
    }
    if (window.GameUI) GameUI.refreshLobby();
  }

  function resetFreeMouse() {
    edgeX = edgeY = 0;
    lastCX = lastCY = null;
  }

  function resetGameplayInput() {
    resetFreeMouse();
    clearTimeout(lockWatch);
    clearTimeout(lockRetry);
    lockCounted = true;
    Object.keys(keys).forEach(k => keys[k] = false);
    mouseDown = false;
    smoothMouseDx = smoothMouseDy = 0;
    Object.assign(joyInput, {active: false, touchId: null, x: 0, y: 0, sprint: false});
    lookTouch.active = false;
    lookTouch.touchId = null;
    mobileClimbUp = mobileClimbDown = interactHeld = false;
    const knob = document.getElementById('joy-knob');
    if (knob) knob.style.transform = 'translate(0px, 0px)';
    forceExitAds();
  }

  function openPauseMenu() {
    if (!running || paused || invOpen || mapOpen || chatOpen) return;
    paused = true;
    resetGameplayInput();
    exitLock();
    restoreCursor();
    const po = document.getElementById('pause-overlay');
    if (po) po.classList.remove('hidden');
    // 离开的代价先写在暂停菜单上，不用按下去才知道
    const note = document.getElementById('pause-leave-note'), t = leaveTerms();
    if (note) {
      note.classList.toggle('hidden', t.kind === 'none');
      note.classList.toggle('lost', t.kind === 'lost');
      note.textContent = t.kind === 'free' ? `现在离开没有损失，还剩 ${t.left} 秒${inRoom() ? '' : '（暂停时不倒数）'}` : t.kind === 'lost' ? '离开将按阵亡结算' : '';
    }
  }

  function resume() {
    if (!running || !paused) return;
    resetGameplayInput();
    if (rangeChallenge.active) rangeChallenge.lastTick = performance.now();
    paused = false;
    document.getElementById('pause-overlay').classList.add('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    requestLock();
  }

  // ==================== NAVIGATION & ANTI-WALL CLEARANCE HELPERS ====================
  function isPointBlocked(x, z, r = 0.72) {
    if (!mapData) return false;
    const limX = (mapData.mapHalfX || mapData.mapHalfSize || 158) - 2.0;
    const limZ = (mapData.mapHalfZ || mapData.mapHalfSize || 158) - 2.0;
    if (x < -limX || x > limX || z < -limZ || z > limZ) return true;
    if (Array.isArray(mapData.cutouts)) {
      for (const ct of mapData.cutouts) {
        if (x >= ct.minX - r && x <= ct.maxX + r && z >= ct.minZ - r && z <= ct.maxZ + r) return true;
      }
    }
    const cols = mapData.queryColliders ? mapData.queryColliders(x, z, r, _colBufB) : mapData.colliders;
    for (let ci = 0; ci < cols.length; ci++) {
      const c = cols[ci];
      if (c.active === false) continue;
      if (c.maxY != null && c.maxY <= 0.35) continue;
      const cx = Math.max(c.minX, Math.min(x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  function findClearPos(tx, tz, r = 1.0) {
    if (!isPointBlocked(tx, tz, r)) return { x: tx, z: tz };
    for (const ring of [4, 8, 14, 22, 32]) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const px = tx + Math.cos(a) * ring;
        const pz = tz + Math.sin(a) * ring;
        if (!isPointBlocked(px, pz, r)) return { x: px, z: pz };
      }
    }
    return { x: tx, z: tz };
  }

  // 联机对战出生位置：两队分在地图南北两端，同队按加入先后并排，否则真人会全部叠在同一点
  let teamSide = 1; // 1 南端，-1 北端
  let teamSlot = 0;
  let squadSpawn = null; // 断层突袭同队的集合点：at 队友已在场上的位置；pick 排位同时开局，按房号算出同一点
  function assignTeamSpawn(joinData) {
    teamSide = 1;
    teamSlot = 0;
    squadSpawn = null;
    if (!joinData) return;
    const squad = joinData.yourSquadId || 1, room = joinData.room || {};
    const mates = (joinData.peers || []).filter(p => (p.squadId || 2) === squad);
    teamSlot = mates.length;
    if (mode === 'arena' || mode === 'duel' || mode === 'bomb') {
      if (squad % 2 === 0) teamSide = -1;
    } else if (mode === 'extraction') {
      if (/^排位匹配/.test(room.name || '')) {
        let pick = squad;
        for (const c of String(room.id || '')) pick = (pick * 31 + c.charCodeAt(0)) >>> 0;
        squadSpawn = { pick };
      } else {
        // (0, 50) 是服务器的初始值，代表对方还没回报过位置
        const mate = mates.find(p => p.alive !== false && Number.isFinite(p.x) && Number.isFinite(p.z) && (p.x !== 0 || p.z !== 50));
        if (mate) squadSpawn = { at: [mate.x, mate.z] };
      }
    }
  }
  // 演武基地正前方是一道 10 米宽的掩体，队员分站两侧缺口，开局视野才不会被挡住
  const ARENA_SLOT_X = [7, -7, 9.2, -9.2, 8.1];
  function placeAtTeamBase(z) {
    const n = teamSlot % 5;
    const x = mode === 'arena' ? ARENA_SLOT_X[n] : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 2.4;
    const sp = n || teamSide < 0 || mode === 'arena' ? findClearPos(x, z * teamSide, 1.0) : { x: 0, z };
    player.pos.set(sp.x, 1.7, sp.z);
    player.yaw = teamSide < 0 ? Math.PI : 0;
  }

  // 断层突袭出生点：离所有敌人至少 SPAWN_SAFE_DIST 米；原定点太近时向外圈找空地，全都不够远则取最远者
  const SPAWN_SAFE_DIST = 90;
  const SPAWN_GUARD_SEC = 8;
  let spawnKeepout = null; // 开局后一段时间内敌人巡逻点不进入的出生区 { x, z, r, until }
  function relocatePlayerToSafeSpawn() {
    const foes = bots.filter(b => b.alive && b.team !== 'ally');
    let spawns = (mapData && Array.isArray(mapData.playerSpawns)) ? mapData.playerSpawns.slice() : [];
    if (!spawns.length || (!foes.length && !squadSpawn)) return;
    let rings = [0, 15, 30, 45, 60, 75], safe = SPAWN_SAFE_DIST;
    if (squadSpawn) {
      // 联机同队落在一起；队友已经在场上就贴着他，不再为了避开敌人跑到远处
      spawns = [squadSpawn.at || spawns[squadSpawn.pick % spawns.length]];
      if (squadSpawn.at || teamSlot) rings = [4.5, 8, 12, 18, 26];
      if (squadSpawn.at) safe = 40;
    }
    for (let i = spawns.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [spawns[i], spawns[j]] = [spawns[j], spawns[i]];
    }
    const foeDist = (x, z) => foes.reduce((m, b) => Math.min(m, Math.hypot(b.pos.x - x, b.pos.z - z)), Infinity);
    let best = null;
    search:
    for (const [sx, sz] of spawns) {
      for (const ring of rings) {
        const steps = ring ? 12 : 1;
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2 + teamSlot * 2.1;
          const x = sx + Math.cos(a) * ring, z = sz + Math.sin(a) * ring;
          if (mapData.isInsidePlayable && !mapData.isInsidePlayable(x, z, 8)) continue;
          if (isPointBlocked(x, z, 1.1)) continue;
          if ((mapData.extractPoints || []).some(ex => Math.hypot(ex.x - x, ex.z - z) < 25)) continue;
          const d = foeDist(x, z);
          if (!best || d > best.d) best = { x, z, d };
          if (d >= safe) { best = { x, z, d }; break search; }
        }
      }
    }
    if (!best) return;
    player.pos.set(best.x, 1.7, best.z);
    player.yaw = Math.atan2(best.x, best.z);
  }

  // 画面上的字可能已经翻译过，所以跟自己上次写的原文比，不跟画面上的字比
  function setText(el, s) {
    if (el && el._src !== s) { el._src = s; el.textContent = s; }
  }
  function renderSpawnGuard() {
    let el = document.getElementById('hud-spawn-guard');
    const on = running && player.spawnGuard > 0;
    if (!el) {
      if (!on) return;
      el = document.createElement('div');
      el.id = 'hud-spawn-guard';
      document.getElementById('hud-screen').appendChild(el);
    }
    el.classList.toggle('hidden', !on);
    if (!on) return;
    const txt = `${player.downs ? '起身保护' : '开局保护'} ${Math.ceil(player.spawnGuard)} 秒 · 开火即解除`;
    setText(el, txt);
  }

  let deadBannerFor = -1, deadBannerWhy = '';
  // 阵亡后仍留在场内的模式（爆破／演武／单挑）：说明被谁击败、怎么被打倒、还要等多久
  function renderDeadBanner() {
    let el = document.getElementById('hud-dead-banner');
    const on = running && !tutorialActive && player.hp <= 0 && (mode === 'bomb' || mode === 'arena' || mode === 'duel');
    if (!el) {
      if (!on) return;
      el = document.createElement('div');
      el.id = 'hud-dead-banner';
      document.getElementById('hud-screen').appendChild(el);
    }
    el.classList.toggle('hidden', !on);
    if (!on) return;
    const by = lastHit ? ['被 ' + lastHit.name + ' 击败', lastHit.weapon, lastHit.dist ? lastHit.dist + ' 米' : ''].filter(Boolean).join(' · ') : '';
    if (deadBannerFor !== player.deaths) {
      deadBannerFor = player.deaths;
      const r = deathRecap();
      deadBannerWhy = r ? [r.from && `最后一击来自 ${r.from}`, r.people.length > 1 && '伤害 ' + r.people.slice(0, 3).map(p => p.by + ' ' + p.dmg).join('、')].filter(Boolean).join(' · ') : '';
    }
    const alive = countTeamsAlive();
    const wait = mode === 'bomb'
      ? `我方剩 ${alive.ally} 人 · 敌方剩 ${alive.enemy} 人 · 下回合复活`
      : `${Math.max(1, Math.ceil(player.respawnTimer || 0))} 秒后复活`;
    setText(el, ['你已阵亡', by, deadBannerWhy, wait].filter(Boolean).join('\n'));
  }

  function countTeamsAlive() {
    const remotes = isMultiplayer ? Object.values(remotePlayers).filter(r => r && r.alive) : [];
    return {
      ally: bots.filter(b => b.alive && b.team === 'ally').length + remotes.filter(r => r.friendly).length + (player.hp > 0 ? 1 : 0),
      enemy: bots.filter(b => b.alive && b.team === 'enemy').length + remotes.filter(r => !r.friendly).length
    };
  }

  // 顶部比分中间的说明：各模式显示自己的目标
  function arenaGoalText(mob) {
    if (mode === 'duel') return mob ? `先到 ${arenaTarget}` : `1v1 单挑 · 先到 ${arenaTarget}`;
    if (mode !== 'bomb') return mob ? `先到 ${arenaTarget}` : `4v4 演武 · 先到 ${arenaTarget}`;
    if (bombState.planted) return `💣 ${bombState.site ? bombState.site.id : ''} 点 ${Math.ceil(Math.max(0, bombState.detonateTimer))} 秒引爆`;
    const n = countTeamsAlive();
    return mob
      ? `第${bombState.round}回合 ${n.ally}v${n.enemy}`
      : `第 ${bombState.round} 回合 · 去 α / β 点按 ${formatBindLabel('interact')} 安包 · ${n.ally} v ${n.enemy}`;
  }

  function syncMinimapLegend() {
    const lg = document.querySelector('.minimap-legend');
    if (!lg) return;
    const dot = (color, text) => `<span class="dot" style="background:${color}"></span>${text}`;
    const red = dot('#ff3855', '敌方'), blue = dot('#38b6ff', '队友');
    const items = mode === 'bomb' ? [dot('#ffc42e', '包点'), blue, red]
      : (mode === 'arena' ? [blue, red]
        : (mode === 'duel' ? [red]
          : (mode === 'br' ? [dot('#ffd038', '物资'), red]
            : [dot('#36f6b0', '撤离'), dot('#ffd038', '高危'), red])));
    lg.innerHTML = items.join('') + '<span style="margin-left:auto;color:var(--cyan);font-weight:700;">[M]放大</span>';
  }

  function endSpawnGuard() {
    if (player.spawnGuard <= 0) return;
    player.spawnGuard = 0;
    renderSpawnGuard();
  }

  function isRayClear(x, z, dirX, dirZ, dist, r = 0.70) {
    return !isPointBlocked(x + dirX * dist * 0.38, z + dirZ * dist * 0.38, r) &&
           !isPointBlocked(x + dirX * dist * 0.72, z + dirZ * dist * 0.72, r) &&
           !isPointBlocked(x + dirX * dist, z + dirZ * dist, r);
  }

  function pickClearPatrolPoint(bot) {
    const limX = (mapData && (mapData.mapHalfX || mapData.mapHalfSize)) ? ((mapData.mapHalfX || mapData.mapHalfSize) - 14) : 120;
    const limZ = (mapData && (mapData.mapHalfZ || mapData.mapHalfSize)) ? ((mapData.mapHalfZ || mapData.mapHalfSize) - 14) : 120;
    const roam = bot.isBoss ? 22 : (mapData && mapData.mapHalfSize >= 260 ? 52 : 34);
    // 出生点只保证离敌人「家」90 米，巡逻半径却有 52 米：开局一段时间内不许巡逻点走进玩家出生区
    const keep = spawnKeepout && bot.team !== 'ally' && performance.now() < spawnKeepout.until ? spawnKeepout : null;
    for (let attempt = 0; attempt < 14; attempt++) {
      const tx = Math.max(-limX, Math.min(limX, bot.home.x + (Math.random() - 0.5) * roam * 2));
      const tz = Math.max(-limZ, Math.min(limZ, bot.home.z + (Math.random() - 0.5) * roam * 2));
      if (keep && Math.hypot(tx - keep.x, tz - keep.z) < keep.r) continue;
      if (!isPointBlocked(tx, tz, 1.1)) return { x: tx, z: tz };
    }
    return findClearPos(bot.home.x, bot.home.z, 1.0);
  }

  // ==================== BOTS (TIERED BY MAP DIFFICULTY & UNIFIED RANK AI POLICY) ====================
  function getActiveRankAiPolicy(targetMode) {
    const sv = (window.GameStorage && GameStorage.get) ? GameStorage.get() : null;
    const rankedOn = !(sv && sv.rankedEnabled === false);
    const rkKey = (targetMode === 'arena' || targetMode === 'bomb' || targetMode === 'br')
      ? targetMode
      : (targetMode === 'duel' ? 'arena' : 'extraction');
    const rp = (sv && sv.stats && sv.stats.rankByMode && typeof sv.stats.rankByMode[rkKey] === 'number')
      ? sv.stats.rankByMode[rkKey]
      : ((sv && sv.stats && typeof sv.stats.rankPoints === 'number') ? sv.stats.rankPoints : 100);
    return (GameData && GameData.getRankAiPolicy)
      ? GameData.getRankAiPolicy(targetMode, rp, rankedOn)
      : { tierIndex: 0, tierName: '微尘行者', tierIcon: '✦', rp, ranked: rankedOn, aiRatio: 1, allowAiMatch: true, allowAiTeammates: true, brPc: 36, brMobile: 22, brLow: 14, dmgMult: 0.78, armors: ['armor_lv1', 'armor_lv2'] };
  }
  function getBrRankAiConfig(brRp = 100, mpAlive = 0, isLowEnd = false, isMobile = false, rankedOn = true) {
    const pol = (GameData && GameData.getRankAiPolicy)
      ? GameData.getRankAiPolicy('br', brRp, rankedOn)
      : { tierIndex: 0, tierName: '微尘行者', tierIcon: '✦', rp: brRp, ranked: rankedOn, allowAiMatch: true, brPc: 36, brMobile: 22, brLow: 14, dmgMult: 0.78, armors: ['armor_lv1', 'armor_lv2'] };
    const baseTarget = isLowEnd ? pol.brLow : (isMobile ? pol.brMobile : pol.brPc);
    let count;
    if (baseTarget <= 0) {
      count = 0; // 永恒星尊 (5000+ RP): ZERO bots! Pure human lobby.
    } else if (!pol.allowAiMatch) {
      // 虚界执政 (3600+ RP Ranked): 0 bots once >=2 real players exist, else <=1-2
      count = mpAlive >= 2 ? 0 : Math.max(0, baseTarget - mpAlive);
    } else if (pol.tierIndex >= 5) {
      // 星蚀统帅 (2600+ RP): very few bots, drops to 0 when >=4 real players join
      count = mpAlive >= 4 ? 0 : Math.max(0, baseTarget - mpAlive);
    } else {
      const minFloor = mpAlive >= 6 ? 0 : Math.min(4, baseTarget);
      count = Math.max(minFloor, baseTarget - Math.max(0, mpAlive));
    }
    return { count, baseTarget, dmgMult: pol.dmgMult, armors: pol.armors, policy: pol };
  }
  function getExtractionRivalSquadCount(baseSquads = 4, mpPeers = 0, pol = null) {
    const p = pol || { ranked: false, aiRatio: 1, allowAiMatch: true, tierIndex: 0 };
    const raw = Math.max(0, baseSquads - Math.floor(Math.max(0, mpPeers) / 2));
    if (!p.ranked) return Math.max(mpPeers > 0 ? 2 : 3, raw);
    if (!p.allowAiMatch) return 0; // Peak Ranked (3600+ / 5000+): 0 rival AI operator squads
    if (p.tierIndex >= 5) return mpPeers >= 2 ? 0 : Math.min(1, Math.max(0, raw));
    const scaled = Math.round(raw * p.aiRatio);
    return Math.max(mpPeers >= 4 ? 0 : 1, scaled);
  }
  function getTeamModeAiCounts(maxAllies, maxEnemies, mpCount = 0, isMp = false, pol = null) {
    const p = pol || { ranked: false, aiRatio: 1, allowAiMatch: true, allowAiTeammates: true, tierIndex: 0 };
    const friends = isMp ? Object.values(remotePlayers).filter(r => r && r.friendly).length : 0;
    const rawAllies = Math.max(0, maxAllies - friends);
    const rawEnemies = Math.max(0, maxEnemies - (mpCount - friends));
    if (!p.ranked) {
      return {
        needAllies: rawAllies,
        needEnemies: rawEnemies
      };
    }
    if (!p.allowAiMatch) {
      return { needAllies: 0, needEnemies: 0 }; // Peak Ranked (3600+ / 5000+): ZERO bots
    }
    const needAllies = !p.allowAiTeammates ? 0 : Math.round(rawAllies * p.aiRatio);
    let needEnemies = Math.round(rawEnemies * p.aiRatio);
    if (p.tierIndex >= 5) {
      needEnemies = mpCount >= 2 ? 0 : Math.min(1, Math.max(0, needEnemies));
    } else if (!isMp && needEnemies < 1) {
      needEnemies = 1;
    }
    return { needAllies, needEnemies };
  }

  // 真人中途加入：同阵营让出一名补位人机，人数维持 4v4／5v5／小队上限
  function yieldBotSlot(friendly) {
    const cap = { arena: 4, bomb: 5, extraction: Number(currentSquadOptions && currentSquadOptions.squadSize) || 4 }[mode];
    if (!cap || (mode === 'extraction' && !friendly)) return;
    const team = friendly ? 'ally' : 'enemy';
    const pool = bots.filter(b => b.team === team && !b.isBoss);
    const humans = Object.values(remotePlayers).filter(r => r && r.friendly === friendly).length + (friendly ? 1 : 0);
    if (!pool.length || pool.length + humans <= cap) return;
    // 先让已阵亡的退场，再来是离玩家最远的，避免眼前的人突然消失
    const far = b => (b.alive ? 0 : 1e6) + Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z);
    const out = pool.reduce((a, b) => far(b) > far(a) ? b : a);
    if (out.mesh && scene) scene.remove(out.mesh);
    bots = bots.filter(b => b !== out);
  }

  function spawnMatchBackfillAllies() {
    if (mode !== 'extraction' && mode !== 'br') return;
    const pol = getActiveRankAiPolicy(mode);
    if (!pol.allowAiTeammates) return; // High rank (>=2600 RP Ranked) does not match AI teammates
    if (!currentSquadOptions || !currentSquadOptions.aiBackfill || currentSquadOptions.autoFill === false) return;
    const sqSize = Math.max(1, Math.min(4, Number(currentSquadOptions.squadSize) || 1));
    if (sqSize <= 1) return;
    const humanAllies = isMultiplayer ? Object.values(remotePlayers).filter(r => r && r.friendly).length : 0;
    const fillNeed = Math.max(0, sqSize - 1 - humanAllies);
    if (fillNeed <= 0) return;
    const fillWalkers = ['vanguard', 'aegis', 'bastion', 'phantom', 'solis', 'nova', 'vulcan', 'umbra'];
    const fillNames = ['协战体·辰枢', '协战体·霜澈', '协战体·铁壁'];
    for (let i = 0; i < fillNeed; i++) {
      const ang = (i / Math.max(1, fillNeed)) * Math.PI * 2 + 0.6;
      const sp = findClearPos(player.pos.x + Math.cos(ang) * 4.5, player.pos.z + Math.sin(ang) * 4.5, 0.9);
      const nm = fillNames[i % fillNames.length];
      createBot('ally', false, nm, sp.x, sp.z, {
        walkerId: fillWalkers[i % fillWalkers.length],
        armorId: 'armor_lv3',
        weaponId: i % 2 === 0 ? 'm4a1' : 'scar',
        skinId: 'blue_arc',
        mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' },
        isElite: true,
        tagText: `🤖 ${nm}`
      });
    }
  }

  function spawnBots() {
    bots = [];
    spawnKeepout = null;
    if (tutorialActive) return; // 特训的靶子与敌人由教程步骤自己安排
    if (mode === 'hall' || currentMapId === 'collection_hall') return;
    const mapCfg = (GameData.MAPS && GameData.MAPS[currentMapId]) || GameData.MAPS.cargo_bay;

    if (mode === 'range') {
      // 3D Shooting Range: Static & Moving Humanoid Targets at 10m / 25m / 45m / 70m
      const rangeTargets = [
        { x: -4.5, z: 6, name: '10m 静止靶 (无甲)', armorId: '', hp: 100, moving: false },
        { x: 4.5, z: 6, name: '10m 护甲靶 (Lv3甲)', armorId: 'armor_lv3', hp: 160, moving: false },
        { x: -5, z: -9, name: '25m 移动靶', armorId: 'armor_lv2', hp: 120, moving: true, amp: 5.5, speed: 1.5, phase: 0 },
        { x: 5, z: -9, name: '25m 静止靶', armorId: 'armor_lv2', hp: 120, moving: false },
        { x: 0, z: -29, name: '45m 中远移动靶', armorId: 'armor_lv3', hp: 150, moving: true, amp: 8.5, speed: 1.2, phase: 1.8 },
        { x: 0, z: -54, name: '70m 狙击远距靶', armorId: 'armor_lv4', hp: 180, moving: false }
      ];
      rangeTargets.forEach(t => {
        const bot = createBot('enemy', false, t.name, t.x, t.z, {
          armorId: t.armorId,
          weaponId: 'm4a1',
          skinId: 'default',
          mods: {},
          hpOverride: t.hp,
          tagText: t.name
        });
        bot.isTargetDummy = true;
        bot.moving = !!t.moving;
        bot.moveAmp = t.amp || 0;
        bot.moveSpeed = t.speed || 1;
        bot.movePhase = t.phase || 0;
      });
      return;
    }

    if (mode === 'extraction') {
      // Spawn dense multi-squad guards across ALL outer POI districts + inner compounds + Boss guards + Rival AI squads!
      const isMega = !!(mapData && mapData.poiZones && mapData.poiZones.length > 1);
      const patrolSpots = [];
      if (isMega) {
        mapData.poiZones.slice(1).forEach(pz => {
          const baseName = pz.name.replace(/^[^\s]+\s/, '');
          const p1 = findClearPos(pz.x + 20, pz.z + 16, 1.0);
          const p2 = findClearPos(pz.x - 18, pz.z - 14, 1.0);
          patrolSpots.push(
            { x: p1.x, z: p1.z, name: `${baseName}巡卫` },
            { x: p2.x, z: p2.z, name: `${baseName}精锐`, isElite: true }
          );
        });
        [
          [-110, -100, '内环科研哨兵'],
          [110, -100, '内环数据哨兵'],
          [-110, 100, '内环武装哨兵'],
          [110, 100, '内环指挥哨兵']
        ].forEach(([ix, iz, lbl]) => {
          const p = findClearPos(ix, iz, 1.0);
          if (!mapData.isInsidePlayable || mapData.isInsidePlayable(p.x, p.z, 6)) {
            patrolSpots.push({ x: p.x, z: p.z, name: lbl, isElite: true });
          }
        });
      } else {
        patrolSpots.push(
          { x: -34, z: -22, name: '北翼守卫' },
          { x: 34, z: -22, name: '东翼守卫' },
          { x: -32, z: 24, name: '西区突击兵' },
          { x: 32, z: 24, name: '东区突击兵' },
          { x: -16, z: -36, name: '北道哨兵' },
          { x: 16, z: 36, name: '南道哨兵' },
          { x: -46, z: 4, name: '外围侦察兵' },
          { x: 46, z: -4, name: '外围侦察兵' }
        );
      }
      const dCfgExt = getExtractDiffCfg();
      const dArmDelta = dCfgExt ? (dCfgExt.armorDelta || 0) : 0;
      const dHpMult = dCfgExt ? (dCfgExt.hpMult || 1.0) : 1.0;
      const dDmgMult = dCfgExt ? (dCfgExt.dmgMult || 1.0) : 1.0;
      const guardList = isMultiplayer ? patrolSpots.slice(0, isMega ? 14 : 6) : patrolSpots;
      guardList.forEach((p, idx) => {
        const sp = findClearPos(p.x, p.z, 0.9);
        const wId = mapCfg.soldierWeapons[idx % mapCfg.soldierWeapons.length];
        const skId = mapCfg.soldierSkins[idx % mapCfg.soldierSkins.length];
        const baseLv = GameData.ARMORS[mapCfg.soldierArmor] ? GameData.ARMORS[mapCfg.soldierArmor].lv : 1;
        const useArmorId = 'armor_lv' + Math.min(5, baseLv + (p.isElite ? 1 : 0) + dArmDelta);
        const aCfg = GameData.ARMORS[useArmorId] || GameData.ARMORS.armor_lv1;
        const wCfg = GameData.WEAPONS[wId] || GameData.WEAPONS.ak47;
        createBot('enemy', false, p.name + '-' + (idx + 1), sp.x, sp.z, {
          armorId: aCfg.id,
          weaponId: wId,
          skinId: skId,
          mods: p.isElite ? { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'none' } : mapCfg.soldierMods,
          isElite: !!p.isElite,
          hpMult: dHpMult,
          dmgMult: dDmgMult,
          tagText: `${p.isElite ? '★精锐 ' : ''}Lv${aCfg.lv}甲 · ${wCfg.name.split(' ')[0]}`
        });
      });

      // Rival AI Operator Squads (rank-aware: higher rank => fewer AI operator squads, 0 at 3600+ RP!)
      const extPol = getActiveRankAiPolicy('extraction');
      const mpPeers = isMultiplayer ? Object.keys(remotePlayers || {}).length : 0;
      const baseRivalSq = Math.max(3, (mapCfg.squadCount || 4));
      const rivalSquadCount = getExtractionRivalSquadCount(baseRivalSq, mpPeers, extPol);
      const squadSpawns = isMega && mapData.poiZones.length >= 5
        ? [1, 3, 5, 7, 2].map(i => {
            const p = mapData.poiZones[i % mapData.poiZones.length];
            return findClearPos(p.x + 14, p.z + 12, 1.1);
          })
        : (isMega
          ? [{ x: -195, z: 0 }, { x: 195, z: 0 }, { x: 0, z: -195 }, { x: 0, z: 195 }]
          : [{ x: -50, z: -48 }, { x: 50, z: -48 }, { x: -50, z: 48 }, { x: 50, z: 48 }]);
      const rivalNames = ['夜澜_07', '烬羽K', '暮影游猎', '林雾白鸮', '涡流V9', '阿泽锁头', '霜刃澈', '零点狙影', '天璇猎手', '绯焰幽影', '暗潮领主', '破壁行者'];
      for (let sq = 2; sq <= rivalSquadCount + 1; sq++) {
        const rawSp = squadSpawns[(sq - 2) % squadSpawns.length];
        const squadMembers = isMega ? (isMultiplayer ? 2 : 3) : 2;
        for (let m = 0; m < squadMembers; m++) {
          const sp = findClearPos(rawSp.x + m * 5, rawSp.z + (m % 2) * 4, 0.9);
          const wId = mapCfg.soldierWeapons[(sq + m) % mapCfg.soldierWeapons.length];
          const skId = mapCfg.soldierSkins[m % mapCfg.soldierSkins.length];
          const baseLv = GameData.ARMORS[mapCfg.soldierArmor] ? GameData.ARMORS[mapCfg.soldierArmor].lv : 1;
          const sqArmorId = 'armor_lv' + Math.min(5, baseLv + (m === 0 ? 1 : 0) + dArmDelta);
          const aCfg = GameData.ARMORS[sqArmorId] || GameData.ARMORS.armor_lv2;
          const wCfg = GameData.WEAPONS[wId] || GameData.WEAPONS.ak47;
          const rName = isMultiplayer ? rivalNames[(sq * 3 + m) % rivalNames.length] : `[${sq}号敌队] 行者-${m + 1}`;
          createBot('squad_' + sq, false, rName, sp.x, sp.z, {
            armorId: aCfg.id,
            weaponId: wId,
            skinId: skId,
            mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' },
            isElite: true,
            hpMult: dHpMult,
            dmgMult: dDmgMult * (extPol.dmgMult || 1),
            tagText: `${rName} · Lv${aCfg.lv}甲`
          });
        }
      }

      // Map Boss + 2 Flanking Elite Bodyguards in Center Citadel
      const bArmBase = GameData.ARMORS[mapCfg.bossArmor] ? GameData.ARMORS[mapCfg.bossArmor].lv : 4;
      const bArmor = GameData.ARMORS['armor_lv' + Math.min(5, bArmBase + dArmDelta)] || GameData.ARMORS.armor_lv4;
      const bWeapon = GameData.WEAPONS[mapCfg.bossWeapon] || GameData.WEAPONS.m4a1;
      const bossSp = findClearPos(0, -14, 1.1);
      createBot('enemy', true, mapCfg.bossName, bossSp.x, bossSp.z, {
        armorId: bArmor.id,
        weaponId: bWeapon.id,
        skinId: mapCfg.bossSkin,
        mods: mapCfg.bossMods,
        hpOverride: Math.round((mapCfg.bossHp || 1250) * dHpMult),
        dmgMult: dDmgMult,
        bossArchetype: mapCfg.bossArchetype || 'void_sovereign',
        bossSkillName: mapCfg.bossSkillName || 'EMP脉冲',
        bossSkillRate: dCfgExt ? (dCfgExt.bossSkillRate || 1.0) : 1.0,
        tagText: `👑 Lv${bArmor.lv}神甲 · ${mapCfg.bossSkillName || bWeapon.name.split(' ')[0]}`
      });
      const guardArmorId = 'armor_lv' + Math.max(3, bArmor.lv - 1);
      const guardArmor = GameData.ARMORS[guardArmorId] || GameData.ARMORS.armor_lv3;
      [[-14, -18], [14, -18]].forEach(([gx, gz], gi) => {
        const gSp = findClearPos(gx, gz, 1.0);
        createBot('enemy', false, `🛡️ 首领亲卫-${gi + 1}`, gSp.x, gSp.z, {
          armorId: guardArmor.id,
          weaponId: mapCfg.soldierWeapons[gi % mapCfg.soldierWeapons.length] || 'm4a1',
          skinId: mapCfg.bossSkin,
          mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' },
          isElite: true,
          hpOverride: Math.round((240 + guardArmor.lv * 65) * dHpMult),
          dmgMult: dDmgMult,
          tagText: `🛡️ 首领亲卫 · Lv${guardArmor.lv}甲`
        });
      });
      relocatePlayerToSafeSpawn();
      if (!isMultiplayer) spawnKeepout = { x: player.pos.x, z: player.pos.z, r: noviceRaid ? 80 : 60, until: performance.now() + (noviceRaid ? 150 : 75) * 1000 };
      spawnMatchBackfillAllies();
      if (rivalSquadCount === 0) {
        showToast(`👑 断层突袭 · ${extPol.tierIcon}${extPol.tierName}(${extPol.rp}RP) · 纯净真人局（0 人机敌队，仅保留地图守卫与首领）`);
      } else if (extPol.ranked && extPol.tierIndex >= 2) {
        showToast(`⚔️ 断层突袭 · ${extPol.tierIcon}${extPol.tierName}(${extPol.rp}RP) · 人机敌队 ${rivalSquadCount} 支（排位越高人机越少）`);
      }
    } else if (mode === 'bomb') {
      // 5v5 Bomb Demolition: rank-aware scaling (higher rank => fewer bots, 0 when peak ranked)
      const mpCount = isMultiplayer ? Object.keys(remotePlayers).length : 0;
      const bombPol = getActiveRankAiPolicy('bomb');
      const { needAllies, needEnemies } = getTeamModeAiCounts(4, 5, mpCount, isMultiplayer, bombPol);
      const allyPool = ['青锋_11', '寒鸦渡', '星火不熄', '北辰岚'];
      const enemyPool = ['赤蝎_X', '断弦狙客', '裂影99', '残月行者', '虚脉冲'];
      for (let i = 0; i < needAllies; i++) {
        const bArm = (bombPol.armors && bombPol.armors[i % bombPol.armors.length]) || 'armor_lv2';
        createBot('ally', false, allyPool[i % allyPool.length], -15 + i * 10, 64 * teamSide, {
          armorId: bArm, weaponId: i % 2 === 0 ? 'm4a1' : 'ak47', skinId: 'blue_arc', mods: {}, dmgMult: bombPol.dmgMult || 1
        });
      }
      const defSpots = [
        { x: -42, z: -24 },
        { x: -34, z: -34 },
        { x: 0,   z: -32 },
        { x: 34,  z: -34 },
        { x: 42,  z: -24 }
      ];
      for (let i = 0; i < needEnemies; i++) {
        const sp = defSpots[i % defSpots.length];
        const bArm = (bombPol.armors && bombPol.armors[i % bombPol.armors.length]) || 'armor_lv2';
        createBot('enemy', false, enemyPool[i % enemyPool.length], sp.x, sp.z * teamSide, {
          armorId: bArm,
          weaponId: i === 2 ? 'm24' : (i % 2 === 0 ? 'ak47' : 'mp5'),
          skinId: 'purple_neon',
          mods: { optic: 'red_dot' },
          dmgMult: bombPol.dmgMult || 1
        });
      }
      if (needAllies === 0 && needEnemies === 0) {
        showToast(`👑 5v5 星核爆破 · ${bombPol.tierIcon}${bombPol.tierName}(${bombPol.rp}RP) · 纯净真人局（0 人机）`);
      } else if (bombPol.ranked && bombPol.tierIndex >= 2) {
        showToast(`💣 5v5 星核爆破 · ${bombPol.tierIcon}${bombPol.tierName}(${bombPol.rp}RP) · 本局补位AI：我方 ${needAllies} / 敌方 ${needEnemies}`);
      }
    } else if (mode === 'duel') {
      // Pure 1v1 Room Duel: peak rank forbids AI opponent; lower ranks can backfill 1v1 bot if solo
      const duelPol = getActiveRankAiPolicy('duel');
      const curRm = (window.GameNet && GameNet.getRoom) ? GameNet.getRoom() : null;
      if (!isMultiplayer) {
        if (duelPol.ranked && !duelPol.allowAiMatch) {
          showToast('👑 高段位单挑不匹人机，请创建或加入真人单挑房！');
        } else {
          const pick = { name: '孤鸿_09', weaponId: 'm4a1', skinId: 'purple_neon' };
          createBot('enemy', false, pick.name, 0, -34, {
            armorId: 'armor_lv3', weaponId: pick.weaponId, skinId: pick.skinId, mods: { optic: 'red_dot', grip: 'vertical' },
            hpOverride: 130, tagText: `${pick.name} · 1v1`
          });
        }
      } else if (Object.keys(remotePlayers).length < 1 && curRm) {
        showToast(`⚔️ 1v1 单挑房【${curRm.id}】已开启！等待对手输入房号加入…`);
      }
    } else if (mode === 'br') {
      const mpAlive = isMultiplayer ? Object.values(remotePlayers).filter(r => r.alive).length : 0;
      const devBots = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
      const brSave = (window.GameStorage && GameStorage.get) ? GameStorage.get() : null;
      const brRankedOn = !(brSave && brSave.rankedEnabled === false);
      const brRp = (brSave && brSave.stats && brSave.stats.rankByMode && typeof brSave.stats.rankByMode.br === 'number')
        ? brSave.stats.rankByMode.br
        : ((brSave && brSave.stats && typeof brSave.stats.rankPoints === 'number') ? brSave.stats.rankPoints : 100);
      const brAiCfg = getBrRankAiConfig(brRp, mpAlive, !!devBots.isLowEnd, !!mobileMode, brRankedOn);
      const needBots = brAiCfg.count;
      const brNames = [
        '荒星猎手', '幽影Seven', '裂隙追猎', '夜枭_S1', '寒霜零度',
        '脉冲先驱', '天璇神射', '影猫Nine', '战术王牌', '苍隼X',
        '圣盾先锋', '孤狼十一', '蚀日09', '新星突袭', '断层浪客',
        '极点三角', '高能离子', '幻影_88', '赛博苍狼', '女武神V',
        '猎户_99', '星核重装', '炽焰小队', '蜃楼特工',
        '电弧_V8', '幽灵航线', '铁牙猎人', '日冕Seven', '虚空漫步',
        '红隼_04', '霓虹毒蛇', '极地银狐', '钴蓝锋刃', '碎星破阵',
        '以太行者', '夜鹰突击', '折光_02', '天顶精英'
      ];
      const brWeapons = ['ak47', 'm4a1', 'mp5', 'scar', 'p90', 'vector', 'm870', 'm24', 'frostlance', 'stormmaw', 'starfall'];
      const lim = (mapData && mapData.mapHalfSize ? mapData.mapHalfSize : 900) - 55;
      for (let i = 0; i < needBots; i++) {
        let bx, bz;
        if (i < 4) {
          // Spawn 4 nearby challengers (150m-260m from player) for lively early action on the 1800m map
          const ang = (i / 4) * Math.PI * 2 + Math.random() * 0.9;
          const d = 150 + Math.random() * 110;
          bx = Math.max(-lim, Math.min(lim, player.pos.x + Math.cos(ang) * d));
          bz = Math.max(-lim, Math.min(lim, player.pos.z + Math.sin(ang) * d));
        } else {
          const ang = (i / needBots) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
          const ringBand = i % 3;
          const dist = ringBand === 0 ? (140 + Math.random() * 160) : (ringBand === 1 ? (340 + Math.random() * 200) : (580 + Math.random() * 200));
          bx = Math.max(-lim, Math.min(lim, Math.cos(ang) * dist));
          bz = Math.max(-lim, Math.min(lim, Math.sin(ang) * dist));
          // 别一落地就贴脸：离玩家不到 120 米的往外推，推到场外就换到另一侧
          if (Math.hypot(bx - player.pos.x, bz - player.pos.z) < 120) {
            const away = Math.atan2(bz - player.pos.z, bx - player.pos.x), d = 130 + Math.random() * 60;
            for (const side of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
              bx = player.pos.x + Math.cos(away + side) * d;
              bz = player.pos.z + Math.sin(away + side) * d;
              if (Math.abs(bx) <= lim && Math.abs(bz) <= lim) break;
            }
          }
        }
        const sp = findClearPos(bx, bz, 1.2);
        const wId = brWeapons[i % brWeapons.length];
        const aId = brAiCfg.armors[i % brAiCfg.armors.length];
        const nm = brNames[i % brNames.length];
        createBot('br_rival_' + i, false, nm, sp.x, sp.z, {
          armorId: aId,
          weaponId: wId,
          skinId: 'default',
          mods: { optic: 'red_dot' },
          hpOverride: 105 + (i % 3) * 15,
          dmgMult: brAiCfg.dmgMult,
          tagText: nm
        });
      }
      spawnMatchBackfillAllies();
      brTotalContestants = 1 + bots.length + mpAlive;
      const brRk = (GameData.getRankInfo ? GameData.getRankInfo(brRp).cur : null) || { icon: '✦', name: '微尘行者' };
      if (needBots === 0) {
        showToast(`👑 星蚀猎场 · ${brRk.icon}${brRk.name}(${brRp}RP) · 纯净真人局（0 人机 / 真人 ${1 + mpAlive}）`);
      } else {
        showToast(`🪂 星蚀猎场 · ${brRk.icon}${brRk.name}(${brRp}RP) · 共 ${brTotalContestants} 人（真人 ${1 + mpAlive} / AI ${needBots}）`);
      }
    } else {
      // Arena 4v4: rank-aware scaling (higher rank => fewer bots, 0 when peak ranked)
      const mpCount = isMultiplayer ? Object.keys(remotePlayers).length : 0;
      const arenaPol = getActiveRankAiPolicy('arena');
      const { needAllies, needEnemies } = getTeamModeAiCounts(3, 4, mpCount, isMultiplayer, arenaPol);
      const allyPool = ['银翼_03', '听风客', '追光者'];
      const enemyPool = ['黑曜枭', '碎星客', '霓虹猎犬', '深渊渡鸦'];
      for (let i = 0; i < needAllies; i++) {
        const aArm = (arenaPol.armors && arenaPol.armors[i % arenaPol.armors.length]) || 'armor_lv2';
        createBot('ally', false, allyPool[i % allyPool.length], -12 + i * 12, 52 * teamSide, {
          armorId: aArm, weaponId: 'm4a1', skinId: 'blue_arc', mods: {}, dmgMult: arenaPol.dmgMult || 1
        });
      }
      for (let i = 0; i < needEnemies; i++) {
        const aArm = (arenaPol.armors && arenaPol.armors[i % arenaPol.armors.length]) || mapCfg.soldierArmor;
        createBot('enemy', false, enemyPool[i % enemyPool.length], -18 + i * 12, -52 * teamSide, {
          armorId: aArm,
          weaponId: mapCfg.soldierWeapons[i % mapCfg.soldierWeapons.length],
          skinId: mapCfg.soldierSkins[0],
          mods: mapCfg.soldierMods,
          dmgMult: arenaPol.dmgMult || 1
        });
      }
      if (needAllies === 0 && needEnemies === 0) {
        showToast(`👑 4v4 星穹演武 · ${arenaPol.tierIcon}${arenaPol.tierName}(${arenaPol.rp}RP) · 纯净真人局（0 人机）`);
      } else if (arenaPol.ranked && arenaPol.tierIndex >= 2) {
        showToast(`⚔️ 4v4 星穹演武 · ${arenaPol.tierIcon}${arenaPol.tierName}(${arenaPol.rp}RP) · 本局补位AI：我方 ${needAllies} / 敌方 ${needEnemies}`);
      }
    }
  }

  const BOT_WALKERS = ((window.GameData && GameData.WALKER_IDS) || ['vanguard', 'phantom', 'aegis', 'bastion']).slice();
  const BOT_WALKER_NAMES = { vanguard: '⚡炽弧', phantom: '📡聆渊', aegis: '💉织光', bastion: '🛡️穹盾', nova: '🎧星澜', umbra: '🐾月绒', solis: '🐾阳绒', vulcan: '🔥玄烬' };

  // 敌方人机强度调校（队友不受影响）。回退原版：倍率全改 1、reaction 全改 0、sight 改 0。
  const BOT_TUNE = {
    hp: 0.88,        // 血量
    acc: 0.80,       // 命中率
    dmg: 0.90,       // 枪械伤害
    head: 0.65,      // 爆头率
    speed: 0.92,     // 移速
    fireGap: 1.10,   // 连发间隔
    pauseGap: 1.20,  // 点射停顿
    heal: 0.75,      // 打药回复量
    grenadeCd: 1.30, // 手雷冷却
    sight: 4,        // 索敌距离缩减（米）
    reaction: { normal: 0.55, elite: 0.40, boss: 0.28 } // 发现目标后的开火延迟（秒）
  };

  // 4v4 演武里人机互打的伤害倍率：压低后胜负更取决于玩家
  const ARENA_BOT_VS_BOT = { ally: 0.18, foe: 0.42 };

  function createBot(team, isBoss, name, x, z, loadout = null) {
    if (mode === 'hall' || currentMapId === 'collection_hall') return null;
    const useLoadout = Object.assign({}, loadout || {});
    if (!useLoadout.walkerId && !useLoadout.isTargetDummy) {
      useLoadout.walkerId = BOT_WALKERS[Math.floor(Math.random() * BOT_WALKERS.length)];
    }
    const mesh = GameModels.createBotModel(team, isBoss, useLoadout);
    mesh.position.set(x, 0, z);
    scene.add(mesh);

    const aCfg = (useLoadout.armorId && GameData.ARMORS[useLoadout.armorId]) || GameData.ARMORS.armor_lv1;
    const unarmored = mode === 'range' && useLoadout.armorId === '';
    const armorHp = unarmored || useLoadout.isTargetDummy ? 0 : Math.round((aCfg.shield || 40) * (isBoss ? 1.8 : 1));
    const wCfg = (useLoadout.weaponId && GameData.WEAPONS[useLoadout.weaponId]) || GameData.WEAPONS.ak47;
    const isElite = !!useLoadout.isElite;
    const baseHpRaw = useLoadout.hpOverride
      ? useLoadout.hpOverride
      : (isBoss ? 1250 : (mode === 'arena' ? 125 : (isElite ? (185 + aCfg.lv * 52) : (150 + aCfg.lv * 44))));
    const foeHpMult = (team !== 'ally' && !useLoadout.isTargetDummy) ? BOT_TUNE.hp : 1;
    const baseHp = useLoadout.hpOverride ? baseHpRaw : Math.round(baseHpRaw * (useLoadout.hpMult || 1.0) * foeHpMult);

    const bot = {
      id: 'bot_' + Math.random().toString(36).slice(2, 8),
      team,
      isBoss,
      isElite,
      bossArchetype: useLoadout.bossArchetype || 'void_sovereign',
      bossSkillName: useLoadout.bossSkillName || 'EMP脉冲',
      bossSkillRate: useLoadout.bossSkillRate || 1.0,
      dmgMult: useLoadout.dmgMult || 1.0,
      enraged: false,
      alertTimer: 0,
      lastDamagedByPlayerAt: 0,
      name,
      walkerId: useLoadout.walkerId || null,
      medkits: isBoss ? 3 : (isElite ? 2 : 1),
      skillCd: isBoss ? (4 + Math.random() * 3) : (6 + Math.random() * 5),
      skillActiveTimer: 0,
      grenadeCd: isBoss ? 6.5 : (isElite ? 10 : 14),
      loadout: useLoadout,
      armorCfg: unarmored ? null : aCfg,
      weaponCfg: wCfg,
      armorDR: unarmored ? 0 : isBoss ? Math.max(0.66, aCfg.dr) : (isElite ? Math.min(0.62, aCfg.dr * 0.92) : aCfg.dr * 0.85),
      armorHp,
      maxArmorHp: armorHp,
      mesh,
      pos: new THREE.Vector3(x, 0, z),
      home: new THREE.Vector3(x, 0, z),
      targetPos: new THREE.Vector3(x + (Math.random() - 0.5) * 16, 0, z + (Math.random() - 0.5) * 16),
      hp: baseHp,
      maxHp: baseHp,
      alive: true,
      respawnTimer: 0,
      fireCd: 0.8 + Math.random() * 0.8,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.5,
      walkCycle: 0
    };
    bot.baseArmorDR = bot.armorDR;
    bot.hitMeshes = attachHitboxProxies(mesh, { botRef: bot });
    bot.hpBarFill = mesh.getObjectByName('hpBarFill');
    bots.push(bot);
    return bot;
  }

  // ==================== WEAPONS & COMBAT ====================
  function syncMobileWeaponButtons() {
    const swapBtn = document.getElementById('m-btn-swap');
    const fireBtn = document.getElementById('m-btn-fire');
    const holdingKnife = (player.slot === 2);
    if (swapBtn) {
      swapBtn.classList.toggle('holding-knife', holdingKnife);
      if (holdingKnife) {
        // Holding knife -> show Rifle SVG icon + "切枪"
        swapBtn.innerHTML = `<svg class="tac-ico" viewBox="0 0 24 24"><path d="M2 11h14l2-2h4v3h-3l-2 2h-4l-1 4H9l1-4H6l-2 2H2v-5z"/></svg><span class="tac-lbl">切枪</span>`;
      } else {
        // Holding gun -> show Tactical Knife SVG icon + "切刀"
        swapBtn.innerHTML = `<svg class="tac-ico" viewBox="0 0 24 24"><path d="M19 5L9 15l-2 4 4-2L21 7l-2-2zM13 9l2 2"/></svg><span class="tac-lbl">切刀</span>`;
      }
    }
    if (fireBtn) {
      if (holdingKnife) {
        fireBtn.innerHTML = `<svg class="tac-ico fire-ico" viewBox="0 0 24 24"><path d="M19 4L8 15l-3 5 5-3L21 6l-2-2zM4 19c4-1 8-4 12-9"/></svg><span class="tac-lbl fire-lbl">挥砍</span>`;
      } else {
        fireBtn.innerHTML = `<svg class="tac-ico fire-ico" viewBox="0 0 24 24"><path d="M6 15h9l4-3-4-3H6v6zm-3-5h2v4H3v-4z"/></svg><span class="tac-lbl fire-lbl">开火</span>`;
      }
    }
  }

  function switchSlot(slot) {
    if (player.slot === slot) return;
    if (slot === 1 && !player.weaponCfg) {
      showToast('⚠️ 未配备主武器！请先去黑市购买或从敌方身上摸取枪械');
      return;
    }
    cancelInspect();
    meleeComboStep = 0;
    meleeComboTimer = 0;
    meleeHoldDone = false;
    cancelReload();
    player.fanShots = 0;
    player.slot = slot;
    forceExitAds();
    clearMuzzleFlash();
    if (gunMesh) gunMesh.visible = slot === 1;
    if (katanaMesh) katanaMesh.visible = slot === 2;
    if (slot === 2) {
      gunDrawAnim = 0;
      startKnifeDrawAnim();
    } else {
      knifeDrawAnim = 0;
      gunDrawAnim = gunDrawDuration;
      if (window.GameAudio && GameAudio.uiClick) GameAudio.uiClick();
    }
    document.getElementById('slot-ind-1').classList.toggle('active', slot === 1);
    document.getElementById('slot-ind-2').classList.toggle('active', slot === 2);
    syncMobileWeaponButtons();
    updateHudStatic();
  }

  let lastEmptyWarnAt = 0;
  let lastUnstuckAt = 0;
  // ==================== LIVE 6-STEP INTERACTIVE 3D TUTORIAL ====================
  let tutorialActive = false;
  let tutorialStep = 0;
  let tutKillBaseline = 0;
  let tutPrevPos = null;
  let tutMovedDist = 0;
  let tutAdsDone = false;
  let tutReloadDone = false;
  let tutSkillDone = false;
  let tutLastLiveSyncAt = 0;

  const TUT_STEPS = [
    { badge: '实战教学 · 1/9', title: '先动起来', desc: () => `按 ${['moveForward', 'moveLeft', 'moveBack', 'moveRight'].map(k => formatBindLabel(k)).join(' / ')} 走 5 米`, mDesc: '拖动左摇杆走 5 米', pct: 11 },
    { badge: '实战教学 · 2/9', title: '开镜瞄准', desc: '按右键开镜，瞄准黄框内的训练靶', mDesc: '正前方红色训练靶，点开镜键对准它', mShort: '点开镜键，瞄准黄框内的靶子', pct: 22 },
    { badge: '实战教学 · 3/9', title: '打倒训练靶', desc: '瞄准胸口，按左键短点射击倒训练靶', mDesc: '按住开火键，打倒正前方的红色训练靶', mShort: '瞄准胸口，点射击倒靶子', pct: 33 },
    { badge: '实战教学 · 4/9', title: '换弹', desc: () => `按 ${formatBindLabel('reload')}，等装填走完`, mDesc: '点换弹键，等装填走完', pct: 44 },
    { badge: '实战教学 · 5/9', title: '放技能', desc: () => `按 ${formatBindLabel('skill')} 放出角色技能`, mDesc: '点技能键放出角色技能', mShort: '点技能键', pct: 55 },
    { badge: '实战教学 · 6/9', title: '击败敌人', desc: '击倒黄框内的敌人，出视野后跟随箭头', mDesc: '跟着箭头找到红色名牌的敌人，打倒他。他伤害很低，放心打', mShort: '跟着箭头，打倒红名敌人', pct: 66 },
    { badge: '实战教学 · 7/9', title: '搜物资箱', desc: () => `走到金色光柱下，按 ${formatBindLabel('interact')} 打开箱子，点「全拾」`, mDesc: '走到金色光柱下，打开箱子，点「全拾」', mShort: '去金色光柱开箱，点「全拾」', pct: 77 },
    { badge: '实战教学 · 8/9', title: '放进安全箱', desc: () => `按 ${formatBindLabel('inventory')} 打开背包，点战利品，再点「存安全箱」。里面的东西阵亡也不丢`, mDesc: '打开背包，点战利品，再点「存安全箱」。里面的东西阵亡也不丢', mShort: '开背包，把战利品存进安全箱', pct: 88 },
    { badge: '实战教学 · 9/9', title: '撤离', desc: '走进绿色光柱，站满 3 秒。撤出去，东西才算你的', mDesc: '走进绿色光柱，站满 3 秒。撤出去，东西才算你的', mShort: '走进绿色光柱站满 3 秒', pct: 97 }
  ];

  // 特训后三步（搜箱→安全箱→撤离）在演武场内进行，物品只属于特训，不进存档
  const tutRaid = () => tutorialActive && tutorialStep >= 6;
  let tutCrate = null, tutExtract = null, tutTarget = null;
  // 出生在开阔的直线场地上：正前方至少二十几米没有遮挡，左右也走得开
  function tutLane() {
    const eye = new THREE.Vector3(), to = new THREE.Vector3(), ox = player.pos.x, oz = player.pos.z;
    let best = null;
    for (let r = 0; r <= 56 && !(best && best.len >= 30); r += 8) {
      for (let i = 0; i < (r ? 10 : 1); i++) {
        const a = i / 10 * Math.PI * 2, x = ox + Math.cos(a) * r, z = oz + Math.sin(a) * r;
        if (isPointBlocked(x, z, 1.6)) continue;
        for (let k = 0; k < 12; k++) {
          const yaw = k * Math.PI / 6, dx = -Math.sin(yaw), dz = -Math.cos(yaw);
          let len = 0;
          for (const d of [8, 14, 20, 26, 32]) {
            if (isPointBlocked(x + dx * d, z + dz * d, 1.6)) break;
            if ([-2.4, 0, 2.4].some(o => wallBetween(eye.set(x - dz * o, 1, z + dx * o), to.set(x + dx * d - dz * o, 1, z + dz * d + dx * o)))) break;
            len = d;
          }
          const score = len - r * 0.12;
          if (len && (!best || score > best.score)) best = { x, z, yaw, len, score };
        }
      }
    }
    return best;
  }
  // 训练目标外框：四角括号，隔着掩体也看得到，跟着目标一起消失
  let tutBracketTex = null;
  function addTutBracket(bot) {
    if (!bot.mesh) return;
    if (!tutBracketTex) {
      const cv = document.createElement('canvas'), c = cv.getContext('2d');
      cv.width = 128;
      cv.height = 256;
      for (const [w, col] of [[15, 'rgba(0,0,0,.65)'], [8, '#ffd038']]) {
        c.lineWidth = w;
        c.strokeStyle = col;
        for (const [x, y, dx, dy] of [[10, 10, 1, 1], [118, 10, -1, 1], [10, 246, 1, -1], [118, 246, -1, -1]]) { c.beginPath(); c.moveTo(x + dx * 34, y); c.lineTo(x, y); c.lineTo(x, y + dy * 48); c.stroke(); }
      }
      tutBracketTex = new THREE.CanvasTexture(cv);
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tutBracketTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    s.name = 'tutBracket';
    s.scale.set(1.25, 2.3, 1);
    s.position.y = 1.0;
    s.renderOrder = 60;
    s.raycast = () => {};
    s.onBeforeRender = () => { s.material.opacity = 0.88 + 0.12 * Math.sin(performance.now() * 0.006); };
    bot.mesh.add(s);
  }
  function tutSpawn(name, x, z, hp, extra) {
    const bot = createBot('enemy', false, name, x, z, { armorId: 'armor_lv1', weaponId: 'mp5', skinId: 'default', mods: {}, hpOverride: hp, tagText: name, ...extra });
    bot.armorHp = bot.maxArmorHp = 0;
    bot.armorDR = bot.baseArmorDR = 0;
    bot.medkits = 0;
    bot.skillCd = bot.grenadeCd = Infinity;
    tutTarget = bot;
    addTutBracket(bot);
    mapWaypoint = { x, z, label: name };
    return bot;
  }
  // Cosmetic only: a 5 m strip in the tested clear lane, no collision or hit tests.
  function addTrainingLane() {
    const canvas = document.createElement('canvas');
    canvas.width = 384; canvas.height = 768;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffc65b';
    for (const x of [12, 348]) {
      for (let i = 0; i < 5; i++) ctx.fillRect(x, 60 + i * 144, 24, 75);
    }
    ctx.fillRect(12, 24, 360, 9);
    ctx.textAlign = 'center';
    ctx.font = 'bold 50px monospace';
    ctx.fillText('05 M', 192, 92);
    for (const y of [178, 336, 494]) {
      ctx.beginPath();
      ctx.moveTo(132, y + 40); ctx.lineTo(192, y); ctx.lineTo(252, y + 40);
      ctx.strokeStyle = '#fff4cc'; ctx.lineWidth = 13; ctx.stroke();
    }
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 5),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true,
        depthWrite: false, opacity: 0.82, polygonOffset: true, polygonOffsetFactor: -2 }));
    lane.rotation.set(-Math.PI / 2, player.yaw, 0, 'YXZ');
    lane.position.set(player.pos.x - Math.sin(player.yaw) * 2.5, 0.014, player.pos.z - Math.cos(player.yaw) * 2.5);
    lane.raycast = () => {};
    lane.name = 'tutorialStartLane';
    scene.add(lane);
  }
  function beginTutorialLane() {
    const lane = tutLane();
    if (lane) {
      player.pos.x = lane.x;
      player.pos.z = lane.z;
      player.yaw = lane.yaw;
      if (lane.len >= 5) addTrainingLane();
    }
    // Start just below eye level so walking toward the target keeps the chest in view.
    player.pitch = -0.042;
    const d = Math.min(13, (lane ? lane.len : 14) - 1);
    const dummy = tutSpawn('训练靶', player.pos.x - Math.sin(player.yaw) * d, player.pos.z - Math.cos(player.yaw) * d, 60, { isTargetDummy: true });
    dummy.isTargetDummy = true;
    dummy.faceYaw = Math.atan2(player.pos.x - dummy.pos.x, player.pos.z - dummy.pos.z);
  }
  // 第一步按住前进很容易直接穿过训练靶，提示却写「正前方」：靶子不在视野正前方就搬回玩家面前
  function placeTutDummyAhead(loose = false) {
    const dummy = tutTarget;
    if (!dummy || !dummy.isTargetDummy || !dummy.alive) return;
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const dx = dummy.pos.x - player.pos.x, dz = dummy.pos.z - player.pos.z, dist = Math.hypot(dx, dz) || 0.001;
    const facing = (dx * fx + dz * fz) / dist;
    // 进入本步时要求靶子在正前方且看得到；之后只在玩家走过头（靶子跑到身后或贴脸）时才搬
    if (loose) { if (dist >= 3.5 && facing > 0) return; }
    else if (dist >= 6 && dist <= 24 && facing > 0.9 && !wallBetween(player.pos, new THREE.Vector3(dummy.pos.x, 0.8, dummy.pos.z))) return;
    const p = tutSpot(12);
    dummy.pos.set(p.x, 0, p.z);
    if (dummy.home) dummy.home.copy(dummy.pos);
    dummy.mesh.position.copy(dummy.pos);
    dummy.faceYaw = Math.atan2(player.pos.x - p.x, player.pos.z - p.z);
    dummy.mesh.rotation.y = dummy.faceYaw;
    if (mapWaypoint) { mapWaypoint.x = p.x; mapWaypoint.z = p.z; }
  }
  function beginTutorialFoe() {
    const p = tutSpot(17);
    tutSpawn('见习敌兵', p.x, p.z, 70, { dmgMult: 0.4 }).fireCd = 2.2;
  }
  function tutBeam(x, z, col, r) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, 40, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.set(x, 20, z);
    scene.add(beam);
    return beam;
  }
  // 在玩家附近找一块看得到、走得到的空地
  function tutSpot(dist) {
    let fallback = null;
    for (const d of [dist, dist * 0.7, dist * 1.4]) {
      for (let i = 0; i < 16; i++) {
        const a = player.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
        const x = player.pos.x - Math.sin(a) * d, z = player.pos.z - Math.cos(a) * d;
        // 特训场只有中间 ±90 米可走；突袭地图大得多，边界交给地图自己判断
        if (tutorialActive ? Math.abs(x) > 90 || Math.abs(z) > 90 : mapData.isInsidePlayable && !mapData.isInsidePlayable(x, z, 4)) continue;
        if (isPointBlocked(x, z, 1.6)) continue;
        if (!fallback) fallback = { x, z };
        if (!wallBetween(player.pos, new THREE.Vector3(x, 0.8, z))) return { x, z };
      }
    }
    return fallback || findClearPos(player.pos.x, player.pos.z, 1.2);
  }
  function tutLootItem() {
    const it = GameData.LOOT_ITEMS.find(i => i.id === 'gold_chip') || GameData.pickRandomLoot(0, 1); // 第一件就给金色战利品
    return { ...it, w: 1, h: 1, gx: 0, gy: 0, uid: 'tut_loot', searched: false, searchProgress: 0 };
  }
  // ---------- 认路：每个区域一个独有的高空标志，撤离点升起信号烟柱 ----------
  let regionSigns = [], signalSmoke = [], smokeTex = null;
  const SIGN_SHAPES = [
    () => new THREE.OctahedronGeometry(4.8),
    () => new THREE.TorusGeometry(4.4, 0.6, 6, 26),
    () => new THREE.ConeGeometry(4.4, 8, 4),
    () => new THREE.CylinderGeometry(0.9, 4.8, 7, 3),
    () => new THREE.TorusGeometry(4.2, 1.2, 4, 6),
    () => new THREE.BoxGeometry(6, 6, 6),
    () => new THREE.IcosahedronGeometry(4.8),
    () => new THREE.TorusKnotGeometry(3.1, 0.6, 40, 5),
    () => new THREE.CylinderGeometry(4.6, 4.6, 1.4, 5)
  ];
  function signLabel(text, color) {
    const c = document.createElement('canvas'), ctx = c.getContext('2d');
    c.width = 512; c.height = 96;
    ctx.font = '900 56px "Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(4,8,18,.9)';
    ctx.strokeText(text, 256, 50, 500);
    ctx.fillStyle = color;
    ctx.fillText(text, 256, 50, 500);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }));
    s.scale.set(26, 4.9, 1);
    return s;
  }
  function buildRegionSigns() {
    regionSigns = [];
    signalSmoke = [];
    if (mode !== 'extraction' || !mapData) return;
    const rich = gfxQ !== 'min', band = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 0.42, 4, 1, true).rotateY(Math.PI / 4);
    (mapData.poiZones || []).forEach((pz, i) => {
      const color = pz.color || '#2cf4ff', g = new THREE.Group();
      const core = new THREE.Mesh(SIGN_SHAPES[i % SIGN_SHAPES.length](), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false, fog: false }));
      core.add(new THREE.LineSegments(new THREE.EdgesGeometry(core.geometry), new THREE.LineBasicMaterial({ color, fog: false })));
      core.position.y = 36;
      const label = signLabel(window.GameI18n && GameI18n.t ? GameI18n.t(pz.name.replace(/^[^\s]+\s/, '')) : pz.name.replace(/^[^\s]+\s/, ''), color);
      label.position.y = 45;
      g.add(core, label);
      if (rich) {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.5, 18, 6, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }));
        mast.position.y = 23;
        g.add(mast);
        // 建筑外墙的区域色灯带
        if (i) for (const y of [3.6, 10.8]) {
          const b = new THREE.Mesh(band, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
          b.scale.set(34.7, 1, 26.7);
          b.position.y = y;
          g.add(b);
        }
      }
      g.position.set(pz.x, 0, pz.z);
      scene.add(g);
      regionSigns.push(core);
    });
    if (!smokeTex) {
      const c = document.createElement('canvas'), ctx = c.getContext('2d');
      c.width = 128; c.height = 256;
      for (let n = 0; n < 90; n++) {
        const x = Math.random() * 128, y = Math.random() * 256, r = 12 + Math.random() * 26;
        for (const [ox, oy] of [[0, 0], [128, 0], [-128, 0], [0, 256], [0, -256]]) {
          const gr = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          gr.addColorStop(0, 'rgba(255,255,255,.2)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = gr;
          ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
      }
      smokeTex = new THREE.CanvasTexture(c);
      smokeTex.wrapS = smokeTex.wrapT = THREE.RepeatWrapping;
    }
    for (const ex of mapData.extractPoints || []) {
      const map = smokeTex.clone();
      map.needsUpdate = true;
      map.repeat.set(2, 2);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(7, 1.7, 58, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: ex.ringCol || 0x18ffa8, map, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.position.set(ex.x, 29, ex.z);
      scene.add(m);
      ex.smoke = m;
      signalSmoke.push(m);
    }
  }
  // 把场景和几个查询函数交给 js/rift_events.js；联机按房间种子与开房时间走，大家看到的一样
  function startRift(tutorial) {
    if (mode !== 'extraction' || tutorial || !smokeTex) return GameRift.stop();
    const room = isMultiplayer ? GameNet.getRoom() : null, online = !!(room && room.seed);
    const opened = online ? room.at - (Number(room.elapsed) || 0) * 1000 : 0;
    GameRift.start({
      scene, map: mapData, mapId: currentMapId, player, online, novice: noviceRaid && !isMultiplayer, gentle: noviceRaid, rich: gfxQ !== 'min', smoke: smokeTex,
      seed: online ? room.seed : Math.floor(Math.random() * 4294967296),
      clock: () => online ? (performance.now() - opened) / 1000 : 600 - raidTimeLeft,
      bots: () => bots,
      held: () => bagGrid.items.concat((rigGrid && rigGrid.items) || [], (safeGrid && safeGrid.items) || []),
      using: ex => currentExtractPoint === ex && extractTimer > 0,
      clear: findClearPos,
      toast: text => showToast(text, true),
      send: (kind, x, z, name) => { if (isMultiplayer && GameNet.sendRaidSignal) GameNet.sendRaidSignal(kind, x, z, name); }
    });
  }
  function updateRegionSigns(dt) {
    for (const s of regionSigns) s.rotation.y += dt * 0.35;
    for (const m of signalSmoke) { m.material.map.offset.y -= dt * 0.11; m.material.map.offset.x += dt * 0.012; }
  }

  // 新手前三局：出生点旁边放一只看得见的补给箱
  function placeNoviceCrate() {
    if (!noviceRaid || isMultiplayer) return;
    const p = tutSpot(9), mesh = GameModels.createCrateModel(1, '新手补给箱');
    mesh.position.set(p.x, 0, p.z);
    scene.add(mesh);
    const items = ['drone_core', 'usb'].map((id, i) => ({ ...GameData.LOOT_ITEMS.find(l => l.id === id), w: 1, h: 1, gx: i, gy: 0, uid: 'nov_' + id, searched: false, searchProgress: 0 }));
    mapData.crates.push({ id: 'novice_crate', name: '新手补给箱', tier: 1, cols: 4, rows: 4, x: p.x, z: p.z, mesh, items, beam: tutBeam(p.x, p.z, 0xffd038, 0.7) });
    mapWaypoint = { x: p.x, z: p.z, label: '新手补给箱' };
  }

  function beginTutorialRaid() {
    bots.forEach(b => { b.alive = false; b.respawnTimer = Infinity; b.deathAnim = null; b.mesh.visible = false; });
    rigGrid = { cols: 0, rows: 0, rigId: '', pockets: [], items: [] };
    bagGrid = { cols: 4, rows: 4, items: [] };
    safeGrid = { cols: 2, rows: 2, items: [] };
    const p = tutSpot(9);
    const mesh = GameModels.createCrateModel(1, '特训补给箱');
    mesh.position.set(p.x, 0, p.z);
    scene.add(mesh);
    tutCrate = { id: 'tut_crate', name: '特训补给箱', tier: 1, cols: 4, rows: 4, x: p.x, z: p.z, mesh, items: [tutLootItem()], beam: tutBeam(p.x, p.z, 0xffd038, 0.9) };
    mapData.crates.push(tutCrate);
    mapWaypoint = { x: p.x, z: p.z };
    const bagBtn = document.getElementById('m-btn-bag');
    if (bagBtn) bagBtn.classList.remove('hidden');
  }
  function beginTutorialExtract() {
    if (tutCrate && tutCrate.beam) { scene.remove(tutCrate.beam); disposeTransientObject(tutCrate.beam); tutCrate.beam = null; }
    const p = tutSpot(16);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.2, 24), new THREE.MeshBasicMaterial({ color: 0x18ffa8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, 0.08, p.z);
    scene.add(ring);
    tutExtract = { name: '特训撤离点', x: p.x, z: p.z, exType: 'free', duration: 3, radius: 4.2, paidDone: false, ring, beam: tutBeam(p.x, p.z, 0x18ffa8, 4) };
    mapData.extractPoints.push(tutExtract);
    mapWaypoint = { x: p.x, z: p.z };
  }

  function computeTutLiveText() {
    if (tutorialStep === 6) return bagGrid.items.length + safeGrid.items.length ? '已拿到战利品' : '还没拿到战利品';
    if (tutorialStep === 7) return safeGrid.items.length ? '已放进安全箱' : '安全箱 0 件';
    if (tutorialStep === 8 && tutExtract) return `距离撤离点 ${Math.round(Math.hypot(player.pos.x - tutExtract.x, player.pos.z - tutExtract.z))} 米`;
    if (tutorialStep === 0) return `已移动 ${Math.min(5, tutMovedDist).toFixed(1)} / 5.0 米`;
    if (tutorialStep === 1) return tutAdsDone ? '已开启瞄准镜！' : (isMobileTouchUI() ? '点开镜键' : '按鼠标右键');
    if (tutorialStep === 3) return player.reloading ? '装填中，请稍候' : (isMobileTouchUI() ? '点换弹键' : `按 ${formatBindLabel('reload')} 换弹`);
    if (tutorialStep === 4) return tutSkillDone ? '技能已释放！' : (isMobileTouchUI() ? '点技能键' : `按 ${formatBindLabel('skill')} 放技能`);
    return `本步击倒 ${Math.min(1, player.kills - tutKillBaseline)} / 1`;
  }

  const TUT_PULSE_IDS = ['m-btn-bag', 'm-btn-ads', 'm-btn-fire', 'm-btn-reload', 'm-btn-scan', 'skill-scan', 'joy-zone'];
  function syncTutorialHighlights(active, step) {
    TUT_PULSE_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('tut-key-pulse');
    });
    document.body.dataset.tutStep = active ? step : '';
    if (!active) return;
    const targets = step === 0 ? ['joy-zone']
      : (step === 1 ? ['m-btn-ads']
      : ((step === 2 || step === 5) ? ['m-btn-fire']
      : (step === 3 ? ['m-btn-reload']
      : (step === 4 ? ['m-btn-scan', 'skill-scan'] : (step === 7 ? ['m-btn-bag'] : [])))));
    targets.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('tut-key-pulse');
    });
  }

  function renderTutorialHUD(flashAdvance = false) {
    const b = document.getElementById('tutorial-hud-banner');
    if (!b) return;
    if (!tutorialActive) { b.classList.add('hidden'); syncTutorialHighlights(false, -1); return; }
    b.classList.remove('hidden');
    if (flashAdvance) {
      b.classList.remove('tut-step-flash');
      void b.offsetWidth;
      b.classList.add('tut-step-flash');
    }
    const earlyKill = tutorialStep === 1 && player.kills > tutKillBaseline;
    const st = earlyKill ? { ...TUT_STEPS[1], desc: '已击倒训练靶，按右键练习开镜', mShort: '靶子已击倒，点开镜键' }
      : TUT_STEPS[Math.min(TUT_STEPS.length - 1, tutorialStep)];
    const badge = document.getElementById('tut-step-badge');
    const title = document.getElementById('tut-step-title');
    const live  = document.getElementById('tut-step-live');
    const desc  = document.getElementById('tut-step-desc');
    const fill  = document.getElementById('tut-prog-fill');
    const dots  = document.querySelectorAll('#tut-step-dots .tut-dot');
    const touch = isMobileTouchUI();
    b.classList.toggle('tut-touch', touch); // 手机只留一行「1/9 做什么」加进度条和跳过
    if (badge) badge.textContent = touch ? st.badge.split(' · ')[1] : st.badge;
    if (title) title.textContent = touch ? st.mShort || st.mDesc : st.title;
    if (live) {
      live.textContent = computeTutLiveText();
      live.classList.toggle('hidden', [1, 4].includes(tutorialStep));
    }
    if (desc) desc.textContent = isMobileTouchUI() ? st.mDesc : (typeof st.desc === 'function' ? st.desc() : st.desc);
    if (fill)  fill.style.width = st.pct + '%';
    dots.forEach((d, idx) => {
      d.classList.toggle('done', idx < tutorialStep);
      d.classList.toggle('active', idx === tutorialStep);
    });
    syncTutorialHighlights(true, tutorialStep);
  }

  function completeTutorial(skipped = false) {
    if (!tutorialActive) return;
    tutorialActive = false;
    syncTutorialHighlights(false, -1);
    const b = document.getElementById('tutorial-hud-banner');
    if (b) b.classList.add('hidden');
    const reward = GameStorage.awardTutorialRewards(skipped);
    if (reward.basic || reward.camo || reward.chip) GameAudio.lootReveal('gold');
    stopToLobby();
    const rm = document.getElementById('tutorial-reward-modal');
    if (!rm) return;
    rm.querySelector('h2').textContent = skipped ? '已跳过实战特训' : '实战特训完成';
    let message = '本次没有新奖励。';
    if (reward.basic || reward.camo || reward.chip) message = '奖励已到账。试试「断层突袭」，成功撤离就能带走物资。';
    if (skipped) message = GameStorage.get().tutorialDone ? '可从大厅重新进入特训。' : (reward.basic ? '见面礼已到账。' : '') + '首次完成特训可带出金辉密钥芯片，大厅「继续特训」随时能回来。';
    document.getElementById('tut-reward-message').textContent = message;
    const rewardItems = document.getElementById('tut-reward-items');
    rewardItems.replaceChildren();
    const items = [
      reward.basic && '断层币 +25,000',
      reward.camo && '枪械涂装：丛林迷彩',
      reward.chip && '带出的战利品：金辉密钥芯片（在单人仓库）',
      reward.basic && '战备券：基础、精锐、至尊各 1 张'
    ].filter(Boolean);
    for (const item of items) {
      const row = document.createElement('div');
      row.textContent = item;
      rewardItems.appendChild(row);
    }
    rewardItems.classList.toggle('hidden', items.length === 0);
    rm.classList.remove('hidden');
  }

  function startTutorial() {
    tutorialActive = true;
    tutorialStep = 0;
    tutMovedDist = 0;
    tutAdsDone = false;
    tutReloadDone = false;
    tutSkillDone = false;
    tutLastLiveSyncAt = 0;
    start('arena', null, 'cargo_bay', { isTutorial: true });
    if (!running) {
      tutorialActive = false;
      if (window.GameUI) GameUI.promptFirstTimeOnboarding();
      return;
    }
    player.hp = player.maxHp;
    player.armor = player.maxArmor;
    player.scanCd = 0;
    tutKillBaseline = player.kills;
    beginTutorialLane();
    tutPrevPos = player.pos.clone();
    renderTutorialHUD(false);
    const skipBtn = document.getElementById('btn-tut-skip');
    if (skipBtn) {
      const again = GameStorage.get().tutorialDone;
      skipBtn.title = again ? '结束重练' : '跳过特训，见面礼照领';
      skipBtn.textContent = again ? '结束' : '跳过';
      skipBtn.onclick = () => completeTutorial(true);
    }
  }

  function updateTutorial() {
    if (!tutorialActive || !running) return;
    const now = performance.now();
    if (tutTarget && tutorialStep < 6) {
      if (tutTarget.alive) {
        if (mapWaypoint) { mapWaypoint.x = tutTarget.pos.x; mapWaypoint.z = tutTarget.pos.z; }
      } else {
        tutTarget.respawnTimer = Infinity;
        tutTarget = mapWaypoint = null;
        if (tutorialStep === 1) renderTutorialHUD();
      }
    }
    if (tutorialStep === 0 && tutPrevPos) {
      const stepDist = Math.hypot(player.pos.x - tutPrevPos.x, player.pos.z - tutPrevPos.z);
      if (stepDist > 0 && stepDist < 2.5) tutMovedDist += stepDist;
      tutPrevPos.copy(player.pos);
      if (now - tutLastLiveSyncAt >= 90) {
        tutLastLiveSyncAt = now;
        const liveEl = document.getElementById('tut-step-live');
        if (liveEl) liveEl.textContent = computeTutLiveText();
      }
      if (tutMovedDist >= 5.0) {
        tutorialStep = 1;
        const lane = scene.getObjectByName('tutorialStartLane');
        if (lane) lane.visible = false;
        placeTutDummyAhead();
        GameAudio.lootReveal('common');
        renderTutorialHUD(true);
      }
    } else if (tutorialStep === 1) {
      if (!player.ads) placeTutDummyAhead(true);
      if (player.ads) tutAdsDone = true;
      if (tutAdsDone) {
        tutorialStep = 2;
        // Keep the baseline from spawn: a hip-fire kill before ADS also counts.
        if (player.kills <= tutKillBaseline) {
          GameAudio.lootReveal('common');
          renderTutorialHUD(true);
        }
      }
    } else if (tutorialStep === 2) {
      if (!player.ads) placeTutDummyAhead(true);
      if (player.kills > tutKillBaseline) {
        tutorialStep = 3;
        tutReloadDone = false;
        if (player.weaponCfg && player.mag >= player.weaponCfg.magSize) {
          player.mag = Math.max(0, player.weaponCfg.magSize - 1);
          updateHudStatic();
        }
        GameAudio.lootReveal('common');
        renderTutorialHUD(true);
      }
    } else if (tutorialStep === 3) {
      setText(document.getElementById('tut-step-live'), computeTutLiveText());
      if (tutReloadDone) {
        tutorialStep = 4;
        tutSkillDone = false;
        player.scanCd = 0;
        GameAudio.lootReveal('common');
        renderTutorialHUD(true);
      }
    } else if (tutorialStep === 4) {
      if (tutSkillDone) {
        tutorialStep = 5;
        tutKillBaseline = player.kills;
        beginTutorialFoe();
        GameAudio.lootReveal('common');
        renderTutorialHUD(true);
      }
    } else if (tutorialStep === 5) {
      if (player.kills > tutKillBaseline) {
        tutorialStep = 6;
        beginTutorialRaid();
        GameAudio.lootReveal('common');
        showToast('✅ 枪法过关。去金色光柱搜箱子');
        renderTutorialHUD(true);
      }
    } else {
      if (now - tutLastLiveSyncAt >= 120) {
        tutLastLiveSyncAt = now;
        const liveEl = document.getElementById('tut-step-live');
        if (liveEl) liveEl.textContent = computeTutLiveText();
      }
      const got = bagGrid.items.length + safeGrid.items.length;
      if (tutorialStep === 6 && got) {
        tutorialStep = 7;
        GameAudio.lootReveal('common');
        showToast(safeGrid.items.length ? '✅ 拿到了' : invOpen ? '✅ 拿到了。点战利品，再点「存安全箱」' : '✅ 拿到了。把它放进安全箱');
        renderTutorialHUD(true);
      } else if (tutorialStep === 7 && safeGrid.items.length && !invOpen) {
        tutorialStep = 8;
        beginTutorialExtract();
        GameAudio.lootReveal('common');
        showToast('✅ 稳了。去绿色光柱撤离');
        renderTutorialHUD(true);
      } else if (tutorialStep === 7 && !got && !invOpen) {
        // 战利品被丢掉或用掉：回到搜箱，避免卡关
        tutorialStep = 6;
        tutCrate.items = [tutLootItem()];
        renderTutorialHUD(true);
      }
    }
  }

  function triggerEmergencyUnstuck() {
    const now = performance.now();
    if (now - lastUnstuckAt < 8000) {
      const rem = Math.ceil((8000 - (now - lastUnstuckAt)) / 1000);
      showToast(`🆘 脱困冷却中，请等待 ${rem} 秒后再试`);
      return;
    }
    lastUnstuckAt = now;
    // Pick nearest guaranteed open avenue spot outside all colliders
    const safeSpots = [
      [0, 32], [0, -32], [32, 0], [-32, 0],
      [-72, 72], [72, 72], [-72, -72], [72, -72],
      [0, 88], [0, -88], [88, 0], [-88, 0]
    ];
    let best = safeSpots[0];
    let bestD = Infinity;
    for (const [sx, sz] of safeSpots) {
      let blocked = false;
      if (mapData && mapData.colliders) {
        for (const c of mapData.colliders) {
          if (c.active === false) continue;
          if (sx >= c.minX - 1.2 && sx <= c.maxX + 1.2 && sz >= c.minZ - 1.2 && sz <= c.maxZ + 1.2) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) continue;
      const d = Math.hypot(player.pos.x - sx, player.pos.z - sz);
      if (d < bestD) { bestD = d; best = [sx, sz]; }
    }
    player.pos.set(best[0], 1.7, best[1]);
    resetPlayerMotion();
    GameAudio.scan();
    showToast('🆘 已执行紧急空间脱困，成功传送至附近安全开阔坐标！');
  }

  let pumpTimer = 0;
  function cancelReload() {
    pumpTimer = 0;
    player.fanShots = 0; // 换枪路径共用：未打完的扇射一并中止
    if (!player.reloading) return;
    gunSkinWasReloading = false;
    const data = gunMesh?.userData;
    if (data?.magObj) {
      data.magObj.visible = true;
      data.magObj.position.y = data.magBaseY ?? 0;
    }
    const hand = data?.fpLeftHand || data?.fpLeftArm;
    if (hand) {
      hand.userData.onMagazine = false;
      if (hand.userData.basePos) hand.position.copy(hand.userData.basePos);
    }
    clearReloadState();
  }

  function clearReloadState() {
    player.reloading = false;
    player.isShellReload = false;
    player.reloadTimer = 0;
    player.reloadStage = 0;
    const hint = document.getElementById('hud-reload-hint');
    const ring = document.getElementById('reload-ring-wrap');
    const rb = document.getElementById('hud-reload-bar');
    if (hint) hint.classList.add('hidden');
    if (ring) ring.classList.add('hidden');
    if (rb) rb.classList.add('hidden');
  }

  function startReload() {
    if (player.slot !== 1 || player.reloading || !player.weaponCfg || player.hp <= 0) return;
    if (tutorialActive && tutorialStep === 3) {
      player.mag = Math.min(player.mag, player.weaponCfg.magSize - 1);
      player.reserve = Math.max(1, player.reserve);
    }
    if (player.mag >= player.weaponCfg.magSize) return;
    topUpReserve(player.weaponCfg.magSize - player.mag);
    if (player.reserve <= 0) {
      const now = performance.now();
      if (now - lastEmptyWarnAt > 2500) {
        lastEmptyWarnAt = now;
        showToast(isMobileTouchUI() ? '🚨 子弹打光了！点「切刀」换近战' : '🚨 子弹打光了！按 2 换刀');
      }
      return;
    }
    cancelInspect();
    pumpTimer = 0;
    player.reloading = true;
    const isShell = player.weaponCfg.type === 'SHOTGUN';
    player.isShellReload = isShell;
    const empMult = (mode === 'bomb' && bombAnomaly && bombAnomaly.id === 'emp_surge') ? 0.70 : 1.0;
    const baseTime = player.weaponCfg.reloadTime;
    const effReload = +(Math.max(0.28, baseTime * empMult)).toFixed(2);
    player.reloadTotal = effReload;
    player.reloadTimer = effReload;
    player.reloadStage = 0;
    if (!isShell) forceExitAds();
    document.getElementById('hud-reload-hint').classList.remove('hidden');
    document.getElementById('reload-ring-wrap').classList.remove('hidden');
    if (!isShell) GameAudio.reload();
  }

  const _vTmpA = new THREE.Vector3();
  const _vTmpB = new THREE.Vector3();
  const _vTmpC = new THREE.Vector3();

  function spawnShellCasing() {
    if (!camera || !scene || thermalTier >= 1 || gfxQ === 'min') return;
    if (mobileMode && GameStorage.get && (GameStorage.get().graphicsQuality === 'low')) return;
    const shellCap = mobileMode ? 6 : 16;
    while (droppedMags.length >= shellCap) {
      const oldest = droppedMags.shift();
      if (oldest && oldest.mesh) {
        scene.remove(oldest.mesh);
        disposeTransientObject(oldest.mesh);
      }
    }
    const vfx = getSharedVfx();
    const brass = new THREE.Mesh(vfx.shellGeo, vfx.shellMat);
    brass.userData.sharedGeo = true;
    brass.userData.sharedMat = true;
    _vTmpA.set(0.24, -0.14, -0.42).applyMatrix4(camera.matrixWorld);
    brass.position.copy(_vTmpA);
    _vTmpB.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _vTmpC.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const vel = new THREE.Vector3().copy(_vTmpB).multiplyScalar(2.4 + Math.random() * 0.9).addScaledVector(_vTmpC, 1.3 + Math.random() * 0.6);
    scene.add(brass);
    droppedMags.push({ mesh: brass, vel, rotVel: _shellRotVel, life: 0.72 });
  }

  function triggerKillBanner(streak, isHead, victimName) {
    // Audio chime + subtle edge neon pulse — top-center #kill-banner-wrap handles elimination crests without blocking center view!
    if (GameAudio.killChime) GameAudio.killChime(streak, isHead);
    if (window.GameCombatFX && GameCombatFX.showKillPulse) GameCombatFX.showKillPulse(streak, isHead);
    if (gunMesh && (gunMesh.userData.tierRank || 1) >= 3) gunSkinEvolvePulse = Math.max(gunSkinEvolvePulse, 0.8);
  }

  let dmgArcTimer = null;
  function showDamageDirection(srcPos, heavy = false) {
    if (!srcPos) return;
    const dx = srcPos.x - player.pos.x;
    const dz = srcPos.z - player.pos.z;
    const worldAngle = Math.atan2(dx, -dz);
    const relRad = worldAngle + player.yaw;
    if (window.GameNavHud) GameNavHud.hurt(relRad, Math.round(Math.hypot(dx, dz)), heavy, invOpen);
    if (window.GameCombatFX) GameCombatFX.showIncomingArc(relRad, heavy);
    const arc = document.getElementById('hud-damage-arc');
    if (!arc) return;
    const relDeg = (relRad * 180) / Math.PI;
    arc.style.transform = `rotate(${relDeg.toFixed(1)}deg)`;
    arc.style.opacity = '1';
    clearTimeout(dmgArcTimer);
    dmgArcTimer = setTimeout(() => { arc.style.opacity = '0'; }, 480);
  }

  function spawnOrbitalAirdrop() {
    if (!mapData || !scene || (mode !== 'extraction' && mode !== 'br')) return;
    let ax = 0, az = 0;
    if (mode === 'br' && mapData.brRing) {
      const br = mapData.brRing;
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * Math.max(12, br.radius * 0.65);
      const lim = (mapData.mapHalfSize || 900) - 60;
      ax = Math.round(Math.max(-lim, Math.min(lim, br.cx + Math.cos(ang) * r)));
      az = Math.round(Math.max(-lim, Math.min(lim, br.cz + Math.sin(ang) * r)));
    } else {
      const spots = [[0, -45], [0, 45], [-45, 0], [45, 0], [-65, -65], [65, 65]];
      [ax, az] = spots[Math.floor(Math.random() * spots.length)];
    }
    const pod = mapData.addDynamicCrate(ax, az, '🛸 轨道高价值空投舱', 3);
    pod.isAirdrop = true;
    pod.airdropY = mode === 'br' ? 92 : 52;
    pod.airdropLanded = false;
    pod.airdropPhase = Math.random() * 6.28;
    if (pod.mesh) {
      pod.mesh.position.set(ax, pod.airdropY, az);
      const chuteGrp = new THREE.Group();
      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.48),
        new THREE.MeshBasicMaterial({ color: 0xff3855, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
      );
      canopy.position.y = 4.6;
      const chuteRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.06, 6, 18),
        new THREE.MeshBasicMaterial({ color: 0x2cf4ff, transparent: true, opacity: 0.85 })
      );
      chuteRing.rotation.x = Math.PI / 2;
      chuteRing.position.y = 4.6;
      chuteGrp.add(canopy, chuteRing);
      const riserMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.65 });
      const riserGeo = new THREE.BoxGeometry(0.03, 4.1, 0.03);
      [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]].forEach(([rx, rz]) => {
        const rMesh = new THREE.Mesh(riserGeo, riserMat);
        rMesh.position.set(rx * 0.55, 2.55, rz * 0.55);
        rMesh.rotation.z = rx > 0 ? -0.22 : 0.22;
        rMesh.rotation.x = rz > 0 ? 0.22 : -0.22;
        chuteGrp.add(rMesh);
      });
      pod.mesh.add(chuteGrp);
      pod._chuteGrp = chuteGrp;
    }
    // Tall pulsing crimson airdrop beacon beam!
    const beamH = mode === 'br' ? 110 : 55;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.95, beamH, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff2a44, transparent: true, opacity: 0.44, side: THREE.DoubleSide })
    );
    beam.position.set(ax, beamH * 0.5, az);
    scene.add(beam);
    pod._airdropBeam = beam;
    if (GameAudio.airdropSiren) GameAudio.airdropSiren();
    const dAir = Math.round(Math.hypot(ax - player.pos.x, az - player.pos.z));
    showToast(`🛸【轨道空投舱正在空降】距你约 ${dAir}m · 抬头可见降落伞与红色信标！`);
    // Alert nearby bots to converge on airdrop!
    bots.forEach(b => {
      if (b.alive && Math.random() < 0.55) {
        b.targetPos.set(ax + (Math.random() - 0.5) * 12, 0, az + (Math.random() - 0.5) * 12);
      }
    });
    return pod;
  }

  function renderRangeQuickBar() {
    const bar = document.getElementById('range-quick-bar');
    if (!bar) return;
    if (mode !== 'range') { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    const catOrder = (GameData.WEAPON_CATEGORIES || []).map(c => c.id);
    const weapons = Object.values(GameData.WEAPONS || {}).slice().sort((a, b) => catOrder.indexOf(a.type) - catOrder.indexOf(b.type));
    bar.scrollLeft = 0;
    bar.innerHTML = `<span style="font-size:11px;color:#ffd038;font-weight:800;align-self:center;margin-right:4px;">Alt 释放鼠标 · 滚轮浏览</span>` +
      weapons.map(w => {
        const cat = GameData.getWeaponCategory ? GameData.getWeaponCategory(w) : { tag: '', color: '#2cf4ff' };
        return `<button data-range-w="${w.id}" aria-pressed="${player.weaponId === w.id}"><small style="color:${cat.color};font-weight:800;margin-right:2px;">[${cat.tag}]</small>${w.name.split(' ')[0]}</button>`;
      }).join('');
    bar.querySelectorAll('button[data-range-w]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const wid = btn.dataset.rangeW;
        const save = GameStorage.get();
        const wMods = GameStorage.getWeaponMods(wid);
        const skinId = (save.weaponSkins && save.weaponSkins[wid]) || 'default';
        const wCfg = GameData.getModifiedWeapon(wid, wMods);
        if (mode !== 'range' || !wCfg) return;
        cancelReload();
        cancelInspect();
        forceExitAds();
        player.fireCooldown = 0;
        player.weaponId = wid;
        player.weaponCfg = wCfg;
        player.activeSkinId = skinId;
        player.mag = wCfg.magSize;
        player.reserve = 9999;
        if (player.slot !== 1) switchSlot(1);
        const next = GameModels.createWeaponModel(wid, skinId, wMods);
        next.position.set(0.22, -0.34, -0.44);
        setFirstPersonGun(next, wid);
        syncGunReactiveStage(false);
        if (katanaMesh) katanaMesh.visible = false;
        GameAudio.uiClick();
        updateHudStatic();
        // 保留横向滚动位置和键盘焦点，切换时只更新选中状态。
        bar.querySelectorAll('[data-range-w]').forEach(item =>
          item.setAttribute('aria-pressed', String(item.dataset.rangeW === wid)));
        showToast(`🔫 靶场已切换至【${wCfg.name}】（自动应用工坊当前 7 槽位配件）`);
      });
    });
  }

  function updateSoundRadar() {
    if (!_soundRadarEl) _soundRadarEl = document.getElementById('hud-sound-radar');
    const svg = _soundRadarEl;
    if (!svg || !running || player.hp <= 0) return;
    let html = '';
    for (let bi = 0; bi < bots.length; bi++) {
      const b = bots[bi];
      if (!b.alive || b.team === 'ally') continue;
      const dx = b.pos.x - player.pos.x;
      const dz = b.pos.z - player.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 44 || dist < 1.5) continue;
      const firing = b.shotPulse > 0 && dist < 44;
      const runningStep = dist < 24 && b.moveSpeed > 1.5 && !(b.jumpY > 0.02);
      if (!firing && !runningStep) continue;
      const worldAng = Math.atan2(dx, -dz);
      const rel = worldAng + player.yaw;
      const r = 104;
      const cx = 130 + Math.sin(rel) * r;
      const cy = 130 - Math.cos(rel) * r;
      const col = firing ? '#ff6a1a' : '#2cf4ff';
      const op = Math.max(0.25, 1 - dist / 46).toFixed(2);
      html += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${firing ? 6 : 4}" fill="${col}" opacity="${op}" />`;
    }
    if (html !== _lastSoundRadarHtml) {
      _lastSoundRadarHtml = html;
      svg.innerHTML = html;
    }
  }

  const reloadMagBounds = new THREE.Box3();

  function spawnEjectedMag(source) {
    const skinId = player.activeSkinId || GameStorage.get().weaponSkins[player.weaponId] || 'default';
    const mag = GameModels.createEjectedMag(skinId);
    reloadMagBounds.setFromObject(source).getCenter(mag.position);
    gunMesh.getWorldQuaternion(mag.quaternion);
    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const vel = rightVec.multiplyScalar(1.3 + Math.random() * 0.5).add(new THREE.Vector3(0, 1.4, 0));
    scene.add(mag);
    droppedMags.push({
      mesh: mag,
      vel,
      rotVel: new THREE.Vector3(7, 9, 5),
      life: 1.5
    });
  }

  function tryAttack() {
    if (player.down) return;
    if (mode === 'hall' || player.hp <= 0) return;
    endSpawnGuard();
    // Pressing fire during inspect immediately cancels inspect AND fires right away!
    if (gunInspectAnim > 0 || inspectAnim > 0) {
      gunInspectAnim = 0;
      inspectAnim = 0;
    }
    if (player.fireCooldown > 0) return;
    if (player.reloading) {
      if (player.slot === 1 && player.weaponCfg && player.weaponCfg.type === 'SHOTGUN' && player.mag > 0) {
        cancelReload(); // COD-style shotgun: firing immediately interrupts shell-by-shell reload!
      } else {
        return;
      }
    }
    if (player.slot === 2) {
      if (meleeHoldDone) return;
      performMelee();
      return;
    }
    const w = player.weaponCfg;
    if (!w || !gunMesh) return;
    const infAmmoOn = isRedeemInfAmmoOn();
    const zeroRecoilOn = isRedeemZeroRecoilOn();
    if (infAmmoOn) {
      if (player.mag <= 0) player.mag = w.magSize || 30;
      player.reserve = Math.max(player.reserve || 0, 9999);
      raidLedger.infAmmo = true;
    } else if (player.mag <= 0) {
      topUpReserve(w.magSize);
      if (player.reserve > 0) {
        startReload();
      } else {
        const now = performance.now();
        if (now - lastEmptyWarnAt > 2200) {
          lastEmptyWarnAt = now;
          GameAudio.uiClick();
          showToast(isMobileTouchUI() ? '🚨 子弹打光了！点「切刀」换近战' : '🚨 子弹打光了！按 2 换刀');
        }
      }
      updateHudStatic();
      return;
    }

    if (!infAmmoOn) player.mag--;
    if (w.type === 'SHOTGUN') pumpTimer = 0.18;
    if (raidMark) raidMark.shots = (raidMark.shots || 0) + 1;
    if (mode === 'range' && rangeChallenge.active) rangeChallenge.shots++;
    player.fireCooldown += 60 / w.rpm;
    if (!zeroRecoilOn) {
      player.recoilPitch += w.recoil;
      player.pitch = Math.min(1.45, player.pitch + w.recoil * 0.7);
      camShake = Math.min(0.032, camShake + (w.recoil || 0.015) * 0.42);
    }

    // Muzzle flash + 3D Brass Shell Casing Ejection!
    spawnShellCasing();
    const flash = gunMesh.userData.muzzleFlash;
    const shoulderView = thirdPerson && player3pMesh?.visible;
    // 在後座動畫前取得實際槍口，長槍管與消音器的長度也會影響掩體判斷。
    const muzzleWorld = _shootMuzzleTmp;
    if (shoulderView) muzzleWorld.copy(player.pos);
    else if (flash) flash.getWorldPosition(muzzleWorld);
    else muzzleWorld.set(0.18, -0.14, -0.7).applyQuaternion(camera.quaternion).add(camera.position);
    const muzzleDistance = camera.position.distanceTo(muzzleWorld);
    const barrelBlock = !shoulderView && firstWallHit(camera.position, muzzleWorld);
    if (barrelBlock && flash) flash.visible = false;
    if (flash && !w.silenced && !barrelBlock) {
      flash.visible = true;
      flash.rotation.z = Math.random() * Math.PI;
      const muzzleFx = GameData.getSkinEffect(player.activeSkinId || (GameStorage.get().weaponSkins || {})[w.id]).muzzle;
      const wFlashColor = muzzleFx.color;
      if (flash.userData._bs === undefined) flash.userData._bs = flash.scale.x || 1;
      flash.scale.setScalar(flash.userData._bs * muzzleFx.scale * (1 + Math.max(0, (gunMesh.userData.tierRank || 1) - 2) * 0.14));
      gunSkinFirePulse = 1;
      if (wFlashColor && flash.traverse) {
        flash.traverse(o => { if (o.isMesh && o.material && o.material.color) o.material.color.setHex(wFlashColor); });
      }
      muzzleTimer = 0.045;
      const gQual = (GameStorage.get && GameStorage.get().graphicsQuality) || 'high';
      if (vmMuzzleLight && !mobileMode && (gQual === 'high' || gQual === 'ultra')) {
        vmMuzzleLight.color.setHex(wFlashColor);
        vmMuzzleLight.intensity = muzzleFx.light;
      }
    }
    if (!zeroRecoilOn) {
      gunMesh.position.z += 0.055;
      recoilVisualRecover = Math.min(0.18, recoilVisualRecover + (w.recoil || 0.015) * 0.45);
    }

    player._hipfireLockTimer = 0.24;
    GameAudio.shoot(w.type, w.silenced, w.id);
    if (GameAudio.skinShot) GameAudio.skinShot(GameData.getSkinEffect(player.activeSkinId || (GameStorage.get().weaponSkins || {})[w.id]).shotSound, w.silenced);

    const activeSpread = (player.fanShots > 0 && !isRedeemNoSpreadOn())
      ? Math.max(0.075, computeActiveSpread()) : computeActiveSpread();
    // Per-weapon unique sustained-fire bloom (only cleared when Zero Spread is ON!) & horizontal recoil (only cleared when Zero Recoil is ON!)
    if (!isRedeemNoSpreadOn()) {
      const wBloom = (w.bloomPerShot != null ? w.bloomPerShot : (w.recoil || 0.016) * 0.65);
      const bloomAdd = wBloom * (player.ads ? 0.72 : 1.15);
      const maxBloom = (w.maxBloom != null ? w.maxBloom : 0.068) * (player.ads ? 0.82 : 1.25);
      player.spreadBloom = Math.min(maxBloom, (player.spreadBloom || 0) + bloomAdd);
    } else {
      player.spreadBloom = 0;
    }
    if (!zeroRecoilOn && w.recoilH) {
      player.yaw += (Math.random() - 0.5) * w.recoilH * (player.ads ? 0.62 : 1.0);
    }
    shotTargets.length = 0;
    for (let bi = 0; bi < bots.length; bi++) {
      const b = bots[bi];
      if (!b.alive || b.team === 'ally') continue;
      if (b.hitMeshes) {
        for (let hi = 0; hi < b.hitMeshes.length; hi++) shotTargets.push(b.hitMeshes[hi]);
      }
    }
    if (isMultiplayer) {
      const rps = Object.values(remotePlayers);
      for (let ri = 0; ri < rps.length; ri++) {
        const rp = rps[ri];
        if (!rp.alive || rp.friendly) continue;
        if (rp.hitMeshes) {
          for (let hi = 0; hi < rp.hitMeshes.length; hi++) shotTargets.push(rp.hitMeshes[hi]);
        }
      }
    }
    // 准星和枪口射线共用一份候选集，所有弹丸共用交点数组。
    for (const wall of mapData.wallMeshes) shotTargets.push(wall);

    let hitSomething = false;
    let wasHeadshot = false;
    let impacts = null;
    let totalPopupDmg = 0;
    let bestZone = 'upper';
    let bestDist = 0;

    // CRITICAL: set raycaster.camera & run NON-RECURSIVE raycast against 6-box hit proxies + flat wall meshes (0 GLB triangle stall!)
    raycaster.camera = camera;

    const skinObj = GameData.SKINS[player.activeSkinId || GameStorage.get().weaponSkins[w.id] || 'default'] || GameData.SKINS.default;
    const tracerSkinId = GameData.resolveSkinId(skinObj.id);
    const tracerColor = GameData.getSkinEffect(tracerSkinId).color;
    const skinTier = skinObj.tier || 'green';

    const sFire = moduleSave();
    const zeroGuideActive = !!(sFire.zeroTrackUnlocked && sFire.zeroGuideEnabled !== false && adsLockedPos && hasLineOfSight(camera.position, adsLockedPos));

    for (let p = 0; p < w.pellets; p++) {
      const dir = _shootDirTmp;
      if (zeroGuideActive) {
        // Zero-Lag Smart Guidance (Code #2): every bullet homes directly onto the locked visible enemy's exact live position!
        dir.subVectors(adsLockedPos, camera.position).normalize();
      } else {
        // Polar circular cone bullet spread (realistic radial dispersion, never square corners!)
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * activeSpread;
        dir.set(
          Math.cos(ang) * rad,
          Math.sin(ang) * rad,
          -1
        ).normalize().applyQuaternion(camera.quaternion);
      }

      raycaster.set(camera.position, dir);
      raycaster.far = w.range + (shoulderView ? muzzleDistance : 0);

      // Non-recursive intersection against lightweight hitbox proxies + flat walls
      let h = firstShotIntersection();
      if (shoulderView) {
        // 准星选定目标，实际弹道从角色处复查掩体和射程，防止隔墙开火。
        const inFront = h && _shootEndTmp.subVectors(h.point, player.pos).dot(dir) > 0;
        const aim = inFront ? h.point : _shootEndTmp.copy(camera.position).addScaledVector(dir, raycaster.far);
        dir.subVectors(aim, player.pos).normalize();
        raycaster.set(player.pos, dir);
        raycaster.far = w.range;
        h = firstShotIntersection();
      } else if (barrelBlock && (!h || barrelBlock.distance < h.distance)) {
        h = barrelBlock;
      } else if (h && h.distance > muzzleDistance && (h.object.userData.isHitProxy || h.object.userData.genObj)) {
        // 準星能越過矮牆時，仍要確認槍口到目標之間確實暢通。
        h = firstWallHit(muzzleWorld, h.point) || h;
      }
      let endPt = _shootEndTmp.copy(shoulderView ? player.pos : camera.position).addScaledVector(dir, w.range);

      if (h) {
        endPt = h.point;
        const bot = h.object.userData.botRef;
        const remoteId = h.object.userData.remoteId;
        const zone = h.object.userData.hitbox || 'upper';
        const isHead = zone === 'head';
        const zMult = GameData.hitMultiplier(w, zone);
        const dMult = GameData.distanceMultiplier(w, h.distance);
        const ammoMult = player.ammoCfg ? (player.ammoCfg.dmgMult || 1.0) : 1.0;
        const ammoPen = player.ammoCfg ? (player.ammoCfg.pen || 0.15) : 0.15;
        const ocMult = overclockTimer > 0 ? 1.15 : 1.0;
        const dmg = Math.max(1, Math.round(w.damage * zMult * dMult * ammoMult * ocMult));

        if (remoteId && remotePlayers[remoteId] && remotePlayers[remoteId].alive && !remotePlayers[remoteId].friendly) {
          GameNet.sendHitPlayer(remoteId, dmg, isHead);
          hitSomething = true;
          totalPopupDmg += dmg;
          bestDist = h.distance;
          if (isHead || bestZone !== 'head') bestZone = zone;
          if (isHead) wasHeadshot = true;
        } else if (h.object.userData && h.object.userData.genObj && h.object.userData.genObj.alive) {
          // 5v5 Bomb Mode: Shoot the glowing Generator Node to shatter the 3D Energy Barrier!
          const gObj = h.object.userData.genObj;
          gObj.hp -= dmg;
          hitSomething = true;
          totalPopupDmg += dmg;
          bestDist = h.distance;
          if (gObj.hp <= 0) {
            gObj.alive = false;
            gObj.col.active = false;
            gObj.wall.visible = false;
            gObj.gen.visible = false;
            GameAudio.explode();
            showToast(`💥 ${gObj.site} 裂隙塔能量护盾已被击碎！突击通道开启！`);
          }
        } else if (bot && bot.alive && bot.team !== 'ally') {
          if (!impacts) impacts = new Map();
          const dealt = damageBot(bot, dmg, isHead, '你', zone, ammoPen, impacts);
          hitSomething = true;
          totalPopupDmg += dealt;
          bestDist = h.distance;
          if (isHead || bestZone !== 'head') bestZone = zone;
          if (isHead) wasHeadshot = true;
          if (p === 0) spawnSurfaceImpactFx(endPt, h.face ? h.face.normal : null, h.object, true, isHead ? 0xff3b5c : 0x38e8ff);
        } else if (!bot && !remoteId && p < 3) {
          // 命中掩體／牆體／地面：生成池化灼熱彈孔貼花（Scorched Bullet Decal）與法線跳彈火花（Ricochet Sparks）
          spawnSurfaceImpactFx(endPt, h.face ? h.face.normal : null, h.object, false, tracerColor);
        }
      }

      // 近處命中點若在槍口前端以內，曳光從牆內側起始，避免反向穿牆。
      const origin = !shoulderView && h && camera.position.distanceToSquared(endPt) <= muzzleDistance * muzzleDistance
        ? _shortTracerStart.lerpVectors(camera.position, endPt, 0.35) : muzzleWorld;
      spawnTracer(origin, endPt, tracerColor, skinTier, w.id, p === 0, tracerSkinId);
      if (p === 0) spawnTierShotFx(origin, endPt, tracerColor, gunMesh.userData.tierRank || 1);
      if (isMultiplayer && p === 0) GameNet.sendShoot(origin, endPt, tracerColor);
    }

    shotTargets.length = shotIntersections.length = 0;
    if (hitSomething) {
      let armorHit = false, armorBroken = false;
      if (impacts) {
        for (const [bot, impact] of impacts) {
          reportBotImpact(bot, impact);
          armorHit ||= impact.armorHit;
          armorBroken ||= impact.armorBroken;
        }
      }
      showHitmarker(wasHeadshot, armorHit, armorBroken);
      showDamagePopup(totalPopupDmg, bestZone, Math.round(bestDist));
    }
    updateHudStatic();
  }

  function firstShotIntersection() {
    shotIntersections.length = 0;
    raycaster.intersectObjects(shotTargets, false, shotIntersections);
    return shotIntersections.find(isActiveHit);
  }

  function canFanFire() {
    return running && !paused && !invOpen && !mapOpen && !chatOpen && mode !== 'hall' && player.hp > 0 &&
      player.slot === 1 && !!player.weaponCfg && player.weaponId === 'revolver357';
  }

  // 左轮扇射：连续打空弹巢，高散布近战爆发，打完附带后摇
  function startFanFire() {
    if (!canFanFire() || player.fanShots > 0 || player.reloading || player.mag <= 0) return;
    cancelInspect();
    forceExitAds();
    player.fanShots = player.mag;
    player.fanTimer = 0;
  }

  function updateFanFire(dt) {
    if (!(player.fanShots > 0)) return;
    if (!canFanFire() || player.reloading || player.mag <= 0) { player.fanShots = 0; return; }
    player.fanTimer -= dt;
    if (player.fanTimer > 0) return;
    player.fireCooldown = 0;
    tryAttack();
    player.fanShots--;
    player.fanTimer = 0.09;
    if (player.fanShots <= 0 || player.mag <= 0) {
      player.fanShots = 0;
      player.fireCooldown += 0.35;
    }
  }

  function stickStrength() {
    if (!joyInput.active) return 0;
    return Math.max(0, Math.min(1, (Math.hypot(joyInput.x, joyInput.y) - 0.08) / 0.92));
  }

  function readMovement(move, forward, right) {
    move.set(0, 0, 0);
    if (keys[kb('moveForward')] || keys['ArrowUp']) move.add(forward);
    if (keys[kb('moveBack')] || keys['ArrowDown']) move.sub(forward);
    if (keys[kb('moveRight')] || keys['ArrowRight']) move.add(right);
    if (keys[kb('moveLeft')] || keys['ArrowLeft']) move.sub(right);
    const strength = stickStrength();
    if (strength) {
      const scale = strength / Math.hypot(joyInput.x, joyInput.y);
      move.addScaledVector(forward, -joyInput.y * scale);
      move.addScaledVector(right, joyInput.x * scale);
    }
    return move.lengthSq() > 1 ? move.normalize() : move;
  }

  function triggerSlide() {
    if (!running || paused || invOpen || chatOpen || player.hp <= 0 || player.down) return;
    if (!player.onGround || player.slideTimer > 0 || player.slideCd > 0) return;
    _vTmpA.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    _vTmpB.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    readMovement(_vTmpC, _vTmpA, _vTmpB);
    if (_vTmpC.lengthSq() < 1e-10) _vTmpC.copy(_vTmpA);
    player.slideDir.copy(_vTmpC.normalize());
    player.slideTimer = 0.62;
    player.slideCd = 1.35;
    GameAudio.slide();
  }

  function triggerWeaponInspect() {
    if (player.hp <= 0 || player.reloading) return;
    if (player.slot === 1 && player.weaponCfg) {
      player.ads = false;
      gunInspectDuration = 1.85;
      gunInspectAnim = gunInspectDuration;
      const skinId = player.activeSkinId || GameStorage.get().weaponSkins[player.weaponId] || 'default';
      const sk = (GameData.SKINS && GameData.SKINS[skinId]) || GameData.SKINS.default;
      GameAudio.inspectKnife(sk.tier === 'red' || sk.tier === 'gold' ? 'dragon' : 'tilt');
      showToast(`✨ 检视枪皮：${player.weaponCfg.name} · ${sk.name}`);
      return;
    }
    triggerKnifeInspect();
  }

  function triggerKnifeInspect() {
    if (player.hp <= 0 || player.reloading) return;
    if (player.slot !== 2) switchSlot(2);
    const k = player.knifeCfg || GameData.KNIFE_SKINS.knife_default;
    inspectDuration = k.inspectType === 'dragon' ? 1.8 : 1.45;
    inspectAnim = inspectDuration;
    GameAudio.inspectKnife(k.inspectType);
    showToast(`✨ 检视：${k.name} · ${k.inspectName}`);
  }

  function performMelee(isHeavy = false) {
    if (mode === 'hall') return;
    const k = player.knifeCfg || GameData.KNIFE_SKINS.knife_default;
    const comboArr = Array.isArray(k.combo) && k.combo.length ? k.combo : [
      { name: '左斜斩', style: 'slash_r', dmgMult: 0.92, rangeMult: 1.0, cd: 0.34 },
      { name: '右反切', style: 'slash_l', dmgMult: 1.00, rangeMult: 1.04, cd: 0.36 },
      { name: '直刺突袭', style: 'thrust', dmgMult: 1.30, rangeMult: 1.14, cd: 0.48 }
    ];
    let stage;
    let stageLabel;
    if (isHeavy) {
      stage = k.heavy || { name: '重击劈砍', style: 'overhead', dmgMult: 1.48, rangeMult: 1.16, cd: 0.62 };
      stageLabel = `⚡ ${stage.name}`;
      meleeComboStep = 0;
      meleeComboTimer = 0;
    } else {
      const idx = meleeComboStep % comboArr.length;
      stage = comboArr[idx];
      stageLabel = `${idx + 1}/${comboArr.length}段 · ${stage.name}`;
      meleeComboStep = (idx + 1) % comboArr.length;
      meleeComboTimer = 1.15;
      if (idx === comboArr.length - 1 && mouseDown) {
        meleeHoldDone = true;
      }
    }

    player.fireCooldown = stage.cd || 0.36;
    activeSlashStyle = stage.style || 'slash_r';
    slashAnim = 1.0;
    knifeDrawAnim = 0;
    inspectAnim = 0;
    GameAudio.slash();

    const dmg = Math.round((k.damage || 85) * (stage.dmgMult || 1.0));
    const range = (k.range || 2.5) * (stage.rangeMult || 1.0);
    const subEl = document.getElementById('hud-mag-tag');
    if (subEl && player.slot === 2) {
      subEl.textContent = `${stageLabel} · ${range.toFixed(1)}m`;
    }

    // Strict Delta Force crosshair-only hit detection (raycast first, fallback to tight ~15° crosshair cone — NEVER circular!)
    _vTmpA.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const shoulderView = thirdPerson && player3pMesh?.visible;
    const meleeOrigin = shoulderView ? player.pos : camera.position;
    const targets = [];
    bots.forEach(b => {
      if (b.alive && b.team !== 'ally' && Array.isArray(b.hitMeshes)) targets.push(...b.hitMeshes);
    });
    if (isMultiplayer) {
      Object.values(remotePlayers).forEach(rp => {
        if (rp.alive && !rp.friendly && Array.isArray(rp.hitMeshes)) targets.push(...rp.hitMeshes);
      });
    }
    // 肩後鏡頭有橫向偏移。先用準星找落點，再從玩家位置判斷刀距與遮擋。
    if (shoulderView && targets.length) {
      raycaster.set(camera.position, _vTmpA);
      raycaster.far = camera.position.distanceTo(meleeOrigin) + range;
      const aimed = raycaster.intersectObjects(targets, false).find(h =>
        _vTmpB.subVectors(h.point, meleeOrigin).dot(_vTmpA) > 0);
      if (aimed && !wallBetween(camera.position, aimed.point)) {
        _vTmpA.subVectors(aimed.point, meleeOrigin).normalize();
      }
    }
    raycaster.set(meleeOrigin, _vTmpA);
    raycaster.far = range;
    const rayHits = targets.length ? raycaster.intersectObjects(targets, false) : [];
    let hit = false, meleeHeadshot = false;
    if (rayHits.length > 0 && !wallBetween(meleeOrigin, rayHits[0].point)) {
      const hObj = rayHits[0].object;
      const hbZone = (hObj.userData && hObj.userData.hitbox) || 'upper';
      const isHead = hbZone === 'head';
      meleeHeadshot = isHead;
      const hitDmg = isHead ? Math.round(dmg * 1.35) : dmg;
      if (hObj.userData && hObj.userData.botRef) {
        damageBot(hObj.userData.botRef, hitDmg, isHead, `你 [${k.name}]`);
        hit = true;
      } else if (hObj.userData && hObj.userData.remoteId && isMultiplayer) {
        GameNet.sendHitPlayer(hObj.userData.remoteId, hitDmg, isHead);
        hit = true;
      }
    } else {
      // Narrow crosshair-aligned fallback cone (~14° half-angle) hitting only the single closest aligned target in front of crosshair
      let bestTarget = null;
      let bestScore = -1;
      bots.forEach(b => {
        if (!b.alive || b.team === 'ally') return;
        hitboxCenter(b, _vTmpC);
        _vTmpB.subVectors(_vTmpC, meleeOrigin);
        const dist = _vTmpB.length();
        if (dist <= range && dist > 0.01) {
          const dot = _vTmpA.dot(_vTmpB.divideScalar(dist));
          if (dot > 0.968 && dot > bestScore && !wallBetween(meleeOrigin, _vTmpC)) { bestScore = dot; bestTarget = { kind: 'bot', ref: b }; }
        }
      });
      if (isMultiplayer) {
        Object.values(remotePlayers).forEach(rp => {
          if (!rp.alive || rp.friendly) return;
          hitboxCenter(rp, _vTmpC);
          _vTmpB.subVectors(_vTmpC, meleeOrigin);
          const dist = _vTmpB.length();
          if (dist <= range && dist > 0.01) {
            const dot = _vTmpA.dot(_vTmpB.divideScalar(dist));
            if (dot > 0.968 && dot > bestScore && !wallBetween(meleeOrigin, _vTmpC)) { bestScore = dot; bestTarget = { kind: 'remote', ref: rp }; }
          }
        });
      }
      if (bestTarget) {
        if (bestTarget.kind === 'bot') {
          damageBot(bestTarget.ref, dmg, false, `你 [${k.name}]`);
          hit = true;
        } else if (bestTarget.kind === 'remote') {
          GameNet.sendHitPlayer(bestTarget.ref.id, dmg, false);
          hit = true;
        }
      }
    }
    if (hit) showHitmarker(meleeHeadshot);
  }

  function reportBotImpact(bot, impact) {
    if (impact.armorHit && GameAudio.armorHit) GameAudio.armorHit(impact.armorBroken);
    if (!window.GameCombatFX || !camera || !bot.pos) return;
    const height = 1.48 - botCrouchDrop(bot) + (bot.jumpY || 0);
    _cfxProj.set(bot.pos.x, bot.pos.y + height, bot.pos.z).project(camera);
    if (_cfxProj.z >= -1 && _cfxProj.z <= 1) {
      const vp = window.getGameViewportSize?.();
      impact.x = (_cfxProj.x * 0.5 + 0.5) * (vp?.width || window.innerWidth);
      impact.y = (-_cfxProj.y * 0.5 + 0.5) * (vp?.height || window.innerHeight);
    }
    GameCombatFX.showHit(impact);
  }

  function damageBot(bot, dmg, isHead, attackerName, zone = 'upper', ammoPen = 0.15, impacts = null) {
    // 第二梯队行者被动／技能增伤（仅玩家本人造成的伤害）
    const opId = (attackerName && attackerName.startsWith('你') && player.operator) ? player.operator.id : '';
    if (opId === 'nova') {
      if (isHead) dmg *= 1.15;
      if (player.opBuffTimer > 0) dmg *= 1.20;
    } else if (opId === 'umbra') {
      if (player.slot === 2 && !attackerName.includes('手雷')) dmg *= 1.30;
    } else if (opId === 'vulcan') {
      ammoPen = Math.max(ammoPen || 0, Math.min(0.96, (ammoPen || 0) + 0.20));
    }
    // Armor reduces torso/pelvis shots; high-tier ammo penetrates enemy armor DR & breaks armor plates!
    const armorFactor = isHead ? 0.3 : (zone === 'arm' || zone === 'leg' ? 0.2 : 1.0);
    const dr = (bot.armorDR || 0) * armorFactor * Math.max(0.04, 1 - ammoPen);
    const ironShieldMult = (bot.ironShieldTimer > 0 && !isHead) ? 0.55 : 1.0;
    const finalDmg = Math.max(1, Math.round(dmg * (1 - dr) * ironShieldMult));
    let absorbedArmor = 0;
    let armorBroken = false;
    if (!isHead && bot.armorHp > 0 && zone !== 'arm' && zone !== 'leg') {
      absorbedArmor = Math.min(bot.armorHp, Math.max(1, Math.round(finalDmg * 0.65)));
      bot.armorHp -= absorbedArmor;
      if (bot.armorHp <= 0) {
        bot.armorHp = 0;
        armorBroken = true;
        bot.armorDR = (bot.armorDR || 0) * 0.28;
      }
    }
    bot.hp -= finalDmg;
    if (rangeChallenge.active && !impacts?.get(bot)) rangeChallenge.landed = (rangeChallenge.landed || 0) + 1;
    if (bot.hp > 0 && !bot.isTargetDummy) {
      bot.hitPulse = Math.min(1, (bot.hitPulse || 0) + (isHead ? 0.9 : armorBroken ? 0.7 : 0.38));
    }
    const repeatPellet = impacts?.get(bot);
    if (attackerName && attackerName.startsWith('你')) {
      // 逐顆計算傷害與破甲，只合併同一槍對同一目標的音效和跳字。
      if (repeatPellet) {
        repeatPellet.dmg += finalDmg;
        repeatPellet.isHead ||= isHead;
        repeatPellet.armorHit ||= absorbedArmor > 0;
        repeatPellet.armorBroken ||= armorBroken;
      } else {
        const next = { dmg: finalDmg, isHead, armorHit: absorbedArmor > 0, armorBroken };
        if (impacts) impacts.set(bot, next);
        else reportBotImpact(bot, next);
      }
      if (armorBroken) {
        camShake = Math.min(0.055, camShake + 0.022);
        if (activeExplosions.length < (mobileMode ? 18 : 34) && bot.pos) {
          const vfxSh = getSharedVfx();
          for (let si = 0; si < 2; si++) {
            const spk = new THREE.Mesh(vfxSh.tetraGeo, new THREE.MeshBasicMaterial({ color: 0xffd038, transparent: true, opacity: 0.9 }));
            spk.userData.sharedGeo = true;
            spk.position.set(bot.pos.x + (si === 0 ? -0.18 : 0.18), bot.pos.y + 1.35, bot.pos.z);
            spk.rotation.set(si * 1.4, si * 2.1, 0);
            spk.scale.setScalar(0.14);
            scene.add(spk);
            activeExplosions.push({ mesh: spk, life: 0.28, maxLife: 0.28, baseScale: 0.14, maxScale: 2.1, spinRate: 8 });
          }
        }
      }
      if (isHead && bot.hp <= 0) {
        camShake = Math.min(0.045, camShake + 0.016);
        if (activeExplosions.length < (mobileMode ? 18 : 34) && bot.pos) {
          const vfxHs = getSharedVfx();
          const hRing = new THREE.Mesh(vfxHs.ringGeo, new THREE.MeshBasicMaterial({ color: 0xff2a55, transparent: true, opacity: 0.88 }));
          hRing.userData.sharedGeo = true;
          hRing.position.set(bot.pos.x, bot.pos.y + 1.65, bot.pos.z);
          hRing.lookAt(camera.position);
          hRing.scale.setScalar(0.16);
          scene.add(hRing);
          activeExplosions.push({ mesh: hRing, life: 0.26, maxLife: 0.26, baseScale: 0.16, maxScale: 2.3 });
        }
      }
    }

    // Immediate Alert + 48m Coordinated Squad Flank Backup when engaged by player!
    if (!repeatPellet && attackerName && attackerName.startsWith('你') && !bot.isTargetDummy && bot.hp > 0) {
      (bot.lastKnownPos ||= new THREE.Vector3()).copy(player.pos);
      bot.huntTimer = Math.max(bot.huntTimer || 0, 12);
      bot.alertTimer = 14;
      bot.lastDamagedByPlayerAt = performance.now();
      let flankIdx = 0;
      for (const mate of bots) {
        if (mate !== bot && mate.alive && mate.team === bot.team && !mate.isTargetDummy) {
          if (mate.pos.distanceTo(bot.pos) <= 48) {
            (mate.lastKnownPos ||= new THREE.Vector3()).copy(player.pos);
            mate.huntTimer = Math.max(mate.huntTimer || 0, 10);
            mate.alertTimer = 12;
            const side = (flankIdx++ % 2 === 0) ? 1 : -1;
            mate.strafeDir = side;
            mate.avoidSide = side;
          }
        }
      }
    }

    // Boss Phase II Enrage at <= 50% HP: +30% Overdrive Shield, Crimson Aura, Guard Summon & Twin-Frag Barrage!
    if (bot.isBoss && !bot.enraged && bot.hp > 0 && bot.hp <= bot.maxHp * 0.5) {
      bot.enraged = true;
      bot.hp = Math.min(bot.maxHp, bot.hp + Math.round(bot.maxHp * 0.30));
      if (bot.mesh) {
        bot.mesh.traverse(o => {
          if (o.isMesh && o.material && o.material.color && !o.userData.ignoreHit) {
            if (o.material.emissive) {
              o.material.emissive.setHex(0xff2a44);
              o.material.emissiveIntensity = Math.max(o.material.emissiveIntensity || 0, 0.85);
            }
          }
        });
      }
      if ((mode === 'extraction' || mode === 'br') && !bot.guardsSummoned) {
        bot.guardsSummoned = true;
        for (let gi = 0; gi < 2; gi++) {
          const sp = findClearPos(bot.pos.x + (gi === 0 ? -5 : 5), bot.pos.z + 4, 1.0);
          const gb = createBot(bot.team || 'enemy', false, `${bot.name}·亲卫${gi + 1}`, sp.x, sp.z, {
            armorId: 'armor_lv3',
            weaponId: gi === 0 ? 'mp5' : 'ak47',
            isElite: true,
            tagText: '★BOSS亲卫'
          });
          gb.lastKnownPos = player.pos.clone();
          gb.huntTimer = 14;
          gb.alertTimer = 14;
        }
      }
      if (player.hp > 0 && bot.pos.distanceTo(player.pos) <= 42) {
        spawnEnemyFrag(bot, player.pos.clone());
        spawnEnemyFrag(bot, player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)));
      }
      if (GameAudio.bossWarning) GameAudio.bossWarning();
      if (window.GameCombatFX) GameCombatFX.showBossTelegraph(bot.name, '二阶段狂暴 · 榴弹齐射 + 亲卫增援');
      showToast(`🔥 ${bot.name} 触发【二阶段狂暴】！护盾过载 + 亲卫增援！`);
    }

    const fill = bot.hpBarFill || (bot.hpBarFill = bot.mesh.getObjectByName('hpBarFill'));
    if (fill) {
      const ratio = Math.max(0, bot.hp / bot.maxHp);
      fill.scale.x = ratio;
      fill.position.x = -(1 - ratio) * 0.43;
    }

    if (bot.hp <= 0 && bot.alive && botGoDown(bot)) return finalDmg;
    if (bot.hp <= 0 && bot.alive) {
      bot.alive = false;
      if (bot.down) { bot.down = null; bot.mesh.rotation.z = 0; }
      startBotDeathAnim(bot, isHead, attackerName.startsWith('你') || mode === 'range');

      if (mode === 'range') {
        bot.respawnTimer = rangeChallenge.active ? 0.35 : 1.5;
        player.kills = (player.kills || 0) + 1;
        const activeSkinObj = player.slot === 2
          ? (player.knifeCfg || GameData.KNIFE_SKINS.knife_default)
          : (player.weaponId ? GameData.SKINS[player.activeSkinId || GameStorage.get().weaponSkins[player.weaponId] || 'default'] : null);
        syncGunReactiveStage(true);
        spawnSkinKillFinisher(bot.pos, activeSkinObj, isHead, reactiveKillStage, player.weaponId);
        GameAudio.kill();
        showKillIcon(bot.name, isHead);
        updateHudStatic();
        if (rangeChallenge.active) {
          rangeChallenge.hits++;
          rangeChallenge.times.push(+(30 - rangeChallenge.timeLeft).toFixed(2));
          if (isHead) rangeChallenge.headshots++;
          // Reposition target immediately on respawn for flick/sniper challenges
          if (rangeChallenge.type === 'flick') {
            bot.home.set((Math.random() - 0.5) * 26, 0, 2 - Math.random() * 28);
          } else if (rangeChallenge.type === 'sniper') {
            bot.home.set((Math.random() - 0.5) * 24, 0, -28 - Math.random() * 30);
          }
        } else {
          addKillFeed(`🎯 靶标击倒：${bot.name} (1.5秒后复位)`);
        }
        return finalDmg;
      }

      addKillFeed(`${attackerName} ${isHead ? '🎯爆头击败' : '击败了'} ${bot.name}`);

      if (attackerName.startsWith('你')) {
        player.kills++;
        // Combat Weapon Mastery XP: ONLY in 5v5 Bomb mode!
        if (mode === 'bomb' && player.slot === 1 && player.weaponId) {
          const wSave = GameStorage.get();
          if (!wSave.weaponXp) wSave.weaponXp = {};
          if (!wSave.weaponKills) wSave.weaponKills = {};
          const prevLv = GameData.getWeaponLevelInfo ? GameData.getWeaponLevelInfo(wSave.weaponXp[player.weaponId] || 0).lv : 1;
          wSave.weaponXp[player.weaponId] = (wSave.weaponXp[player.weaponId] || 0) + 25;
          wSave.weaponKills[player.weaponId] = (wSave.weaponKills[player.weaponId] || 0) + 1;
          const nextLv = GameData.getWeaponLevelInfo ? GameData.getWeaponLevelInfo(wSave.weaponXp[player.weaponId]).lv : 1;
          scheduleCombatSave();
          if (nextLv > prevLv) {
            const wDisp = GameData.getWeaponDisplayName ? GameData.getWeaponDisplayName(player.weaponId, wSave) : player.weaponId;
            GameAudio.lootReveal('gold');
            showToast(`🎖️ 枪械升级！【${wDisp}】升至 Lv.${nextLv}${nextLv === 5 ? '（已解锁免费专属冠名！）' : '（已解锁更多高级配件！）'}`);
          }
        }
        // Clean Sci-Fi Combat Medals + Resonance Charge + Bomb Round Economy & Phase Field!
        const killDist = Math.round(player.pos.distanceTo(bot.pos));
        if (isMobileTouchUI()) {
          if (isHead) showCombatMedal('🎯', '精准爆头', '+15%', '#ffd038');
          else if (killDist >= 42) showCombatMedal('🔭', '远距狙杀', '+15%', '#c066ff');
        } else {
          showCombatMedal('☠️', '击杀确认', mode === 'bomb' ? '+⚡400' : '+35%共鸣', '#2cf4ff');
          if (isHead) showCombatMedal('🎯', '精准爆头', '+15%共鸣', '#ffd038');
          if (killDist >= 42) showCombatMedal('🔭', '远距狙杀', '+15%共鸣', '#c066ff');
        }
        addResonanceCharge(35 + (isHead ? 15 : 0) + (killDist >= 42 ? 15 : 0));
        if (mode === 'bomb') {
          bombCash += 400;
          renderAnomalyAndEconomyPill();
          if (bombState.planted && bombState.bombMesh) {
            const dSite = Math.hypot(bot.pos.x - bombState.bombMesh.position.x, bot.pos.z - bombState.bombMesh.position.z);
            if (dSite <= 12.5) {
              bombState.detonateTimer = Math.max(2, bombState.detonateTimer - 3.0);
              showToast('⚡ 【星蚀相位场】包点内击杀！引爆 -3 秒！');
            }
          }
        }
        const cSave = GameStorage.get();
        if (!cSave.career) cSave.career = { kills: 0, deaths: 0, raids: 0, extractions: 0, bestLootValue: 0 };
        cSave.career.kills = (cSave.career.kills || 0) + 1;
        if (bot.isBoss) bossKilledInRaid = true;
        const eqSkin = player.slot === 2
          ? (player.knifeCfg || GameData.KNIFE_SKINS.knife_default)
          : (player.weaponId ? GameData.SKINS[player.activeSkinId || GameStorage.get().weaponSkins[player.weaponId] || 'default'] : null);
        syncGunReactiveStage(true);
        spawnSkinKillFinisher(bot.pos, eqSkin, isHead, reactiveKillStage, player.weaponId);
        if (!isMobileTouchUI() && player.operator && player.operator.quotes && Array.isArray(player.operator.quotes.kill)) {
          const qs = player.operator.quotes.kill;
          const q = qs[Math.floor(Math.random() * qs.length)];
          showToast(`${player.operator.icon} ${player.operator.name}：${q}`);
        }
        if (player.operator && player.operator.id === 'vanguard') {
          player.armor = Math.min(player.maxArmor + 40, player.armor + 25);
        } else if (player.operator && player.operator.id === 'umbra') {
          player.umbraRushTimer = 2.0;
        }
        GameAudio.kill();
        showKillIcon(bot.name, isHead);
        const save = GameStorage.get();
        save.stats.kills = (save.stats.kills || 0) + 1;
        if (mode === 'arena') {
          overclockTimer = 8.0;
          const shieldBonus = player.arenaPerk === 'vampire_ammo' ? 50 : 30;
          player.armor = Math.min(player.maxArmor + 30, player.armor + shieldBonus);
          player.reserve = (player.reserve || 0) + 30;
          updateHudStatic();
          showToast(isMobileTouchUI() ? '⚡ 超频8s · 弹药+30' : `⚡ 【星穹超频】8秒移速+20% / 伤害+15% / 护盾+${shieldBonus} · 夺取敌方弹药 +30发！`);
        } else if (mode === 'duel') {
          const dl = (GameStorage.get().duelLoadout) || { preset: 'evolution' };
          if (dl.preset !== 'rifle_duel') {
            const seq = dl.preset === 'sniper_duel' ? ['m24', 'm870', 'm24', 'm870', 'm24'] : DUEL_ARSENAL;
            const nextWId = seq[Math.min(seq.length - 1, player.kills)];
            if (nextWId && GameData.WEAPONS[nextWId]) {
              let wCfg = GameData.getModifiedWeapon(nextWId, { optic: 'red_dot', muzzle: 'none', grip: 'none', mag: 'none' });
              cancelReload(); // 进化换枪：清掉上一把的换弹进度圈与状态
              player.weaponId = nextWId;
              if (mode === 'bomb' && wCfg && GameData.getWeaponLevelInfo) {
      const wLv = GameData.getWeaponLevelInfo((save.weaponXp && save.weaponXp[wCfg.id]) || 0);
      wCfg = {
        ...wCfg,
        damage: Math.round(wCfg.damage * wLv.dmgBonus),
        recoil: +(wCfg.recoil * wLv.recoilBonus).toFixed(4)
      };
    }
    player.weaponCfg = wCfg;
              player.mag = wCfg.magSize;
              player.reserve = wCfg.reserve;
              const next = GameModels.createWeaponModel(nextWId, GameStorage.get().weaponSkins[nextWId] || 'default', wCfg.mods);
              next.position.set(0.24, -0.22, -0.44);
              setFirstPersonGun(next, nextWId);
              syncGunReactiveStage(false);
              updateHudStatic();
              showToast(`🤺 武器进化！下一阶段：${wCfg.name}`);
            }
          }
        } else if (mode === 'bomb') {
          player.reserve = (player.reserve || 0) + 30;
          updateHudStatic();
          if (bombState.planted) {
            bombState.detonateTimer = Math.max(1.5, bombState.detonateTimer - 4.0);
            showToast('⚡ 击杀充能 -4秒！并从敌人身上夺取 +30 发弹药！');
          } else {
            showToast('🔫 击败敌军！已从敌人身上夺取 +30 发弹药！');
          }
        }
        scheduleCombatSave();
        updateContractProgress();
      }

      if (mode === 'bomb') {
        if (bot.team === 'enemy') {
          spawnArenaDeathDrops(bot.pos.x, bot.pos.z, bot.weaponCfg ? bot.weaponCfg.id : 'm4a1', bot.name);
        }
        checkBombRoundEnd();
        return finalDmg;
      }

      if (mode === 'extraction') {
        // Drop a lootable tactical box containing the enemy's actual Armor & Weapon!
        const extraGear = [];
        const tier = bot.isBoss ? 3 : (bot.isElite ? 2 : Math.min(2, (bot.armorCfg ? bot.armorCfg.lv - 1 : 0) + 1));
        if (bot.isBoss && GameData.pickRandomLoot) {
          extraGear.push(GameData.pickRandomLoot(3, 2));
          extraGear.push(GameData.pickRandomLoot(3, 1));
        }
        const label = bot.isBoss ? `${bot.name} 的神装战利品箱` : `${bot.name} 的装备盒子`;
        const bLv = bot.armorCfg ? bot.armorCfg.lv : 1;
        if (bot.isBoss || (bLv >= 3 && Math.random() < 0.45)) {
          const dropRigId = bot.isBoss ? 'rig_lv4' : (bLv >= 4 ? 'rig_lv3' : 'rig_lv2');
          const rCfg = GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[dropRigId];
          if (rCfg) {
            extraGear.push({
              id: 'gear_' + rCfg.id, uid: 'rig_' + Math.random().toString(36).slice(2, 9),
              name: rCfg.name, icon: '🦺', w: rCfg.w || 3, h: rCfg.h || 2,
              value: Math.round((rCfg.price || 11500) * 0.7), rarity: rCfg.rarity || 'rare',
              gearType: 'rig', gearId: rCfg.id
            });
          }
        }
        const botLoadout = {
          name: bot.name,
          helmetId: 'helmet_lv' + Math.min(5, Math.max(1, bLv)),
          armorId: bot.armorCfg ? bot.armorCfg.id : 'armor_lv1',
          weaponId: bot.weaponCfg ? bot.weaponCfg.id : 'ak47',
          backpackId: bot.isBoss ? 'bag_lv4' : (bLv >= 4 ? 'bag_lv3' : (bLv === 3 ? 'bag_tactical' : (bLv === 2 ? 'bag_lv2' : 'bag_lv1')))
        };
        mapData.addDynamicCrate(bot.pos.x, bot.pos.z, label, tier, extraGear, botLoadout);
        if (bot.isBoss) showToast('🔥 BOSS 已击败！快去摸取他的高级神甲与满改枪械！');
      } else if (mode === 'br') {
        const bLv = bot.armorCfg ? bot.armorCfg.lv : 1;
        const botLoadout = {
          name: bot.name,
          helmetId: 'helmet_lv' + Math.min(5, Math.max(1, bLv)),
          armorId: bot.armorCfg ? bot.armorCfg.id : 'armor_lv1',
          weaponId: bot.weaponCfg ? bot.weaponCfg.id : 'ak47',
          backpackId: bLv >= 3 ? 'bag_lv2' : 'bag_lv1'
        };
        mapData.addDynamicCrate(bot.pos.x, bot.pos.z, `📦 ${bot.name} 的淘汰盒子`, Math.min(3, bLv), [], botLoadout);
        checkBattleRoyaleWin();
      } else {
        if (bot.team === 'enemy') blueScore += (mode === 'arena' && starOverlordTimer > 0) ? 2 : 1;
        else redScore++;
        bot.respawnTimer = tutorialActive ? Infinity : 3.0;
        // The fixed training dummy should not cover the next enemy with two pickup labels.
        if ((mode === 'arena' || mode === 'duel') && !(tutorialActive && bot.isTargetDummy)) {
          spawnArenaDeathDrops(bot.pos.x, bot.pos.z, bot.weaponCfg ? bot.weaponCfg.id : 'm4a1', bot.name);
        }
        checkArenaWin();
      }
    }
    return finalDmg;
  }

  let lastHit = null; // 最近一次受击来源，供阵亡结算显示
  let hurtLog = [];   // 这条命受过的伤，供阵亡复盘
  function noteHurt(by, id, head, src, dmg) {
    if (dmg <= 0) return;
    const [, skill] = /( \[[^\]]+\]| · (?:极寒霜爆|虚空EMP))$/.exec(by) || [];
    const kind = skill ? '爆炸与技能' : /毒圈|力场/.test(by) ? '毒圈' : head ? '爆头' : '身体';
    hurtLog.push({ by: skill ? by.slice(0, -skill.length) : by, id, kind, dmg, src: src && { x: src.x, z: src.z }, t: performance.now() });
    if (hurtLog.length > 80) hurtLog.shift();
  }
  // 最后 20 秒：致命一击从哪来、伤害由什么组成、敌人当时在哪
  function deathRecap() {
    const last = hurtLog[hurtLog.length - 1];
    if (!last || player.hp > 0 || !mapData) return null;
    const recent = hurtLog.filter(h => last.t - h.t < 20000), total = recent.reduce((n, h) => n + h.dmg, 0), parts = [], foes = [], people = [];
    for (const h of recent) {
      const one = people.find(x => x.by === h.by);
      if (one) one.dmg += h.dmg;
      else people.push({ by: h.by, dmg: h.dmg });
      let p = parts.find(x => x.by === h.by && x.kind === h.kind);
      if (!p) parts.push(p = { by: h.by, kind: h.kind, dmg: 0, hits: 0 });
      p.dmg += h.dmg;
      p.hits++;
      if (!h.src || foes.some(f => f.name === h.by)) continue;
      const who = h.id ? remotePlayers[h.id] : bots.find(b => b.name === h.by), at = (who && who.pos) || h.src;
      foes.push({ name: h.by, x: at.x, z: at.z });
    }
    const killer = foes.find(f => f.name === last.by), me = { x: player.pos.x, z: player.pos.z, yaw: player.yaw };
    for (const list of [parts, people]) list.sort((a, b) => b.dmg - a.dmg);
    return {
      by: last.by, weapon: (lastHit && lastHit.weapon) || '', head: last.kind === '爆头', total, sec: Math.max(1, Math.round((last.t - recent[0].t) / 1000)),
      from: last.src ? formatRelativeBearing(last.src.x, last.src.z) : '',
      where: killer ? `${formatRelativeBearing(killer.x, killer.z)} ${Math.round(Math.hypot(killer.x - me.x, killer.z - me.z))} 米` : '',
      people,
      parts: parts.slice(0, 5).map(p => ({ ...p, pct: Math.round(p.dmg / total * 100) })),
      canvas: () => GameRift.recapCanvas({ me, foes, killer, colliders: mapData.colliders })
    };
  }
  // ==================== 倒地救援（突袭与猎场的小队） ====================
  // 小队里还有人站着时，血量归零先倒地；队友靠近 4 秒扶起来。AI 队友会自己跑来救，也可以由玩家去救
  const DOWN_SEC = 40, RESCUE_SEC = 4, MAX_DOWNS = 2;
  let nearbyDowned = null, rescue = null, rescueBot = null, bleedHit = null;
  const squadMode = () => mode === 'extraction' || mode === 'br';
  function rescuers() {
    return bots.filter(b => b.alive && !b.down && b.team === 'ally')
      .concat(isMultiplayer ? Object.values(remotePlayers).filter(r => r.alive && r.friendly && !r.down) : []);
  }
  function goDown() {
    if (!squadMode() || tutorialActive || player.downs >= MAX_DOWNS || !rescuers().length) return false;
    if (activeVehicle) exitVehicle();
    if (invOpen) closeInventory();
    if (mapOpen) toggleTacticalMap();
    player.downs++;
    player.hp = 1;
    player.down = { left: DOWN_SEC, hp: 90, help: 0, hit: lastHit };
    rescue = null;
    cancelReload();
    player.fanShots = 0;
    forceExitAds();
    addKillFeed('你倒地了，等队友救援');
    if (GameAudio.bossWarning) GameAudio.bossWarning();
    return true;
  }
  function standUp(name) {
    if (!player.down) return;
    player.down = null;
    player.hp = Math.round(player.maxHp * 0.4);
    hurtLog = [];
    player.spawnGuard = Math.max(player.spawnGuard, 2);
    GameAudio.heal();
    showToast(`💚 ${name} 把你扶起来了`, true);
  }
  // 倒地后撑不住或主动放弃：按原来那一枪结算阵亡
  function bleedOut() {
    const h = player.down.hit || lastHit;
    player.down.hp = 0;
    bleedHit = h;
    player.spawnGuard = 0;
    damagePlayer(9999, h ? h.name : '失血过多');
    bleedHit = null;
  }
  function updateDown(dt) {
    const d = player.down;
    rescueBot = null;
    if (d) {
      mouseDown = false;
      player.slideTimer = 0;
      if (player.ads) forceExitAds();
      let best = Infinity;
      for (const b of bots) {
        if (!b.alive || b.down || b.team !== 'ally') continue;
        const q = b.pos.distanceToSquared(player.pos);
        if (q < best) { best = q; rescueBot = b; }
      }
      const helping = rescueBot && Math.hypot(rescueBot.pos.x - player.pos.x, rescueBot.pos.z - player.pos.z) < 2.6;
      d.help = helping ? d.help + dt / RESCUE_SEC : Math.max(0, d.help - dt * 0.4);
      if (!helping) d.left -= dt;
      if (d.help >= 1) standUp(rescueBot.name);
      else if (d.left <= 0 || !rescuers().length) bleedOut();
    }
    updateRescue(dt);
    renderDown();
  }
  // 玩家去扶倒地的队友：按一次互动键开始，走开或开火就中断
  function updateRescue(dt) {
    nearbyDowned = null;
    if (!player.down && player.hp > 0 && squadMode()) {
      let best = 2.8;
      for (const t of bots.concat(isMultiplayer ? Object.values(remotePlayers) : [])) {
        if (!t.down || !t.alive || !(t.team === 'ally' || t.friendly)) continue;
        const q = Math.hypot(t.pos.x - player.pos.x, t.pos.z - player.pos.z);
        if (q < best) { best = q; nearbyDowned = t; }
      }
    }
    if (!rescue) return;
    if (rescue.target !== nearbyDowned || mouseDown) { rescue = null; showToast('救援中断'); return; }
    rescue.t += dt / RESCUE_SEC;
    if (rescue.t < 1) return;
    const t = rescue.target;
    rescue = null;
    if (t.team === 'ally' && t.mesh && bots.includes(t)) {
      t.down = null;
      t.hp = Math.round(t.maxHp * 0.5);
      t.mesh.rotation.z = 0;
    } else if (GameNet.sendRevive) GameNet.sendRevive(t.id);
    GameAudio.heal();
    showToast(`💚 已扶起 ${t.name}`, true);
  }
  function startRescue() {
    if (!nearbyDowned) return false;
    if (!rescue) rescue = { target: nearbyDowned, t: 0 };
    return true;
  }
  function renderDown() {
    let el = document.getElementById('hud-down');
    const d = player.down, on = running && !!(d || rescue);
    if (!el) {
      if (!on) return;
      el = document.createElement('div');
      el.id = 'hud-down';
      el.innerHTML = '<b></b><span></span><i><u></u></i>';
      document.getElementById('hud-screen').appendChild(el);
    }
    el.classList.toggle('hidden', !on);
    document.body.classList.toggle('is-down', !!(on && d));
    if (!on) return;
    const [title, sub, bar] = el.children, near = rescueBot && Math.round(rescueBot.pos.distanceTo(player.pos));
    const t1 = d ? '你倒地了' : `正在扶起 ${rescue.target.name}`;
    const t2 = !d ? '别走开，也别开火'
      : d.help > 0 ? `${rescueBot ? rescueBot.name : '队友'} 正在扶你`
        : `还能撑 ${Math.ceil(d.left)} 秒 · ${rescueBot ? `${rescueBot.name} 离你 ${near} 米` : '等队友过来'} · ${isMobileTouchUI() ? '点互动键' : `按 ${formatBindLabel('interact')}`}放弃`;
    setText(title, t1);
    setText(sub, t2);
    bar.firstChild.style.width = Math.round((d ? (d.help > 0 ? d.help : d.left / DOWN_SEC) : rescue.t) * 100) + '%';
    el.classList.toggle('helping', !d || d.help > 0);
  }
  // AI 队友中弹归零：第一次先倒地，等玩家来扶
  function botGoDown(bot) {
    if (bot.team !== 'ally' || !squadMode() || bot.downs) return false;
    bot.downs = 1;
    bot.hp = 1;
    bot.down = { left: 45 };
    bot.focus = bot.aimTarget = null;
    bot.healTimer = 0;
    addKillFeed(`队友 ${bot.name} 倒地了`);
    showToast(`🩹 ${bot.name} 倒地了，靠近${isMobileTouchUI() ? '点互动键' : `按 ${formatBindLabel('interact')}`}扶他起来`, true);
    return true;
  }
  function updateBotDown(bot, dt) {
    bot.down.left -= dt;
    bot.mesh.position.set(bot.pos.x, bot.pos.y + 0.3, bot.pos.z);
    bot.mesh.rotation.z = 1.25;
    if (bot.down.left > 0) return;
    bot.down = null;
    bot.hp = 0;
    bot.alive = false;
    bot.mesh.rotation.z = 0;
    startBotDeathAnim(bot, false, false);
    addKillFeed(`队友 ${bot.name} 没能撑住`);
  }
  // 没有敌情时跟着玩家走，太远或卡住就直接归队
  function followPlayer(bot, speed, dt) {
    if (bot.followSlot === undefined) bot.followSlot = bots.filter(b => b.team === 'ally').indexOf(bot);
    const a = player.yaw + Math.PI + (bot.followSlot - 1) * 0.85, r = 4.2 + bot.followSlot * 0.8;
    const dx = player.pos.x - Math.sin(a) * r - bot.pos.x, dz = player.pos.z - Math.cos(a) * r - bot.pos.z, d = Math.hypot(dx, dz);
    const sx = bot.pos.x, sz = bot.pos.z;
    if (d < 1.8) { turnWalker(bot.mesh, player.yaw + Math.PI, dt, 4); bot.lostT = 0; return; }
    turnWalker(bot.mesh, Math.atan2(dx, dz), dt);
    moveBotSmart(bot, dx, dz, speed * (d > 9 ? 1.75 : d > 4 ? 1.25 : 0.8), dt);
    bot.lostT = d > 16 && Math.hypot(bot.pos.x - sx, bot.pos.z - sz) < speed * dt * 0.4 ? (bot.lostT || 0) + dt : Math.max(0, (bot.lostT || 0) - dt);
    if (d > 70 || bot.lostT > 2.5) {
      const p = findClearPos(player.pos.x + Math.sin(player.yaw) * 7, player.pos.z + Math.cos(player.yaw) * 7, 0.9);
      bot.pos.set(p.x, 0, p.z);
      bot.lostT = 0;
    }
  }

  function damagePlayer(rawDmg, attackerName, attackerId = null, wasHead = false, srcPos = null) {
    if (mode === 'hall' || player.hp <= 0 || !running || extractingAnim) return;
    if (player.spawnGuard > 0 && !attackerId) return; // 保护只挡人机，不影响真人对战
    if (player.down) {
      player.down.hp -= rawDmg;
      if (player.down.hp > 0) {
        GameAudio.damage();
        if (srcPos) showDamageDirection(srcPos, false);
        return;
      }
      player.down = null;
      player.downs = MAX_DOWNS;
      player.armor = 0;
      rawDmg = 9999;
    }
    const hitBot = attackerId ? null : bots.find(b => b.name === attackerName);
    lastHit = {
      name: String(attackerName || '未知敌人'),
      weapon: (hitBot ? hitBot.weaponCfg && hitBot.weaponCfg.name : attackerId && remotePlayers[attackerId] && (GameData.WEAPONS[remotePlayers[attackerId].effWeapon] || {}).name) || '',
      dist: srcPos ? Math.round(Math.hypot(srcPos.x - player.pos.x, srcPos.z - player.pos.z)) : 0,
      head: !!wasHead
    };
    if (bleedHit) lastHit = bleedHit;
    lastHurtTime = performance.now();
    camShake = Math.min(0.08, camShake + 0.025);
    if (srcPos) showDamageDirection(srcPos, rawDmg >= 28);
    if (activeVehicle && activeVehicle.hp > 0 && !String(attackerName || '').includes('毒圈') && !String(attackerName || '').includes('力场')) {
      const vehAbs = Math.round(rawDmg * 0.60);
      activeVehicle.hp = Math.max(0, activeVehicle.hp - vehAbs);
      rawDmg = Math.max(1, rawDmg - vehAbs);
      if (activeVehicle.hp <= 0) {
        const vfxW = getSharedVfx();
        const boom = new THREE.Mesh(
          vfxW.sphereGeo,
          new THREE.MeshBasicMaterial({ color: 0xff5a22, transparent: true, opacity: 0.88 })
        );
        boom.userData.sharedGeo = true;
        boom.position.set(activeVehicle.x, activeVehicle.y + 1.2, activeVehicle.z);
        boom.scale.setScalar(1.2);
        scene.add(boom);
        activeExplosions.push({ mesh: boom, life: 0.45, maxLife: 0.45, baseScale: 1.2, maxScale: 4.5 });
        if (GameAudio.explode) GameAudio.explode();
        if (activeVehicle.mesh) activeVehicle.mesh.visible = false;
        exitVehicle();
        showToast('💥 载具已被击毁，已紧急弹射逃生！');
      }
    }
    const pool = player.hp + player.armor;
    const activeDr = wasHead ? (player.headDr || 0) : (player.dr || 0);
    const phaseMult = player.phaseTimer > 0 ? 0.5 : 1; // 月絨·絨影潛伏
    let dmg = Math.round(rawDmg * (1 - activeDr) * phaseMult * (tutorialActive ? 0.45 : 1));
    const hadArmor = player.armor > 0;
    if (hadArmor) {
      const absorbed = Math.min(player.armor, Math.ceil(dmg * 0.65));
      player.armor -= absorbed;
      dmg -= absorbed;
      if (player.armor <= 0) {
        if (GameAudio.armorHit) GameAudio.armorHit(true);
        if (window.GameCombatFX && GameCombatFX.showPlayerArmorBreak) GameCombatFX.showPlayerArmorBreak();
      }
    }
    player.hp = tutorialActive ? Math.max(15, player.hp - dmg) : Math.max(0, player.hp - dmg);
    if (!bleedHit) noteHurt(String(attackerName || '未知敌人'), attackerId, wasHead, srcPos, Math.round(pool - player.hp - player.armor));
    GameAudio.damage();

    const vig = document.getElementById('damage-vignette');
    vig.classList.add('hit');
    setTimeout(() => vig.classList.remove('hit'), 160);

    if (player.hp <= 0) {
      if (goDown()) return;
      cancelReload();
      player.fanShots = 0;
      player.deaths++;
      player.killStreak = 0;
      const cSave = GameStorage.get();
      if (!cSave.career) cSave.career = { kills: 0, deaths: 0, raids: 0, extractions: 0, bestLootValue: 0 };
      cSave.career.deaths = (cSave.career.deaths || 0) + 1;
      if (isMultiplayer && attackerId) {
        GameNet.sendKilled(attackerId, attackerName, wasHead);
      } else {
        addKillFeed(`${attackerName} 击败了 你`);
      }
      if (mode === 'extraction') {
        finishExtraction(false, '行动阵亡 (KIA)');
      } else if (mode === 'br') {
        const aliveRivals = bots.filter(b => b.alive && b.team !== 'ally').length + (isMultiplayer ? Object.values(remotePlayers).filter(r => r.alive && !r.friendly).length : 0);
        finishBattleRoyale(false, 1 + aliveRivals);
      } else if (mode === 'bomb') {
        checkBombRoundEnd();
      } else {
        redScore++;
        player.respawnTimer = 3.0;
        checkArenaWin();
      }
    }
  }

  function checkArenaWin() {
    if (tutorialActive) return;
    if (player.weaponId) {
      const rSave = GameStorage.get();
      if (!rSave.weaponXp) rSave.weaponXp = {};
      rSave.weaponXp[player.weaponId] = (rSave.weaponXp[player.weaponId] || 0) + 15;
      GameStorage.save();
    }
    if (blueScore >= arenaTarget) {
      finishArena(true);
    } else if (redScore >= arenaTarget) {
      finishArena(false);
    }
  }

  // ==================== OPERATOR ACTIVE Q SKILLS & CONSUMABLES ====================
  function triggerScan() {
    if (mode === 'hall' || !player.operator || player.down) return;
    const op = player.operator;
    if (player.scanCd > 0) {
      const now = performance.now();
      if (now - lastSkillCdWarnAt >= 1100) {
        lastSkillCdWarnAt = now;
        if (GameAudio.uiClick) GameAudio.uiClick();
        const chip = document.getElementById('skill-scan');
        if (chip) {
          chip.classList.add('cd-deny');
          setTimeout(() => chip.classList.remove('cd-deny'), 260);
        }
        showToast(`⏳ 【${op.skillName || '核心技能'}】冷却中（还需 ${Math.ceil(player.scanCd)}s）`);
      }
      return;
    }
    if (tutorialActive && tutorialStep === 4) tutSkillDone = true;
    player.scanCd = op.skillCd || 15;
    const scanChipEl = document.getElementById('skill-scan');
    const scanCdEl = document.getElementById('skill-scan-cd');
    if (scanChipEl) scanChipEl.classList.remove('ready');
    if (scanCdEl) scanCdEl.textContent = Math.ceil(player.scanCd) + 's';
    _hudCache.scanR = false;
    _hudCache.scanT = Math.ceil(player.scanCd) + 's';

    if (op.id === 'vanguard') {
      // 超频冲刺
      player.speedBoostTimer = 6.0;
      GameAudio.scan();
      showToast('⚡ 【炽弧 · 过载折跃】6秒移速 +35%！');
    } else if (op.id === 'aegis') {
      // 愈合光幕
      player.hp = Math.min(player.maxHp, player.hp + 55);
      player.armor = Math.min(player.maxArmor + 40, player.armor + 40);
      if (isMultiplayer) GameNet.sendSquadHeal();
      GameAudio.heal();
      showToast('💉 【织光 · 愈合光幕】恢复 55 生命 + 40 护盾（已同步队友）！');
    } else if (op.id === 'bastion') {
      // 力场壁垒
      player.armor = Math.min(player.maxArmor + 100, player.armor + 100);
      GameAudio.heal();
      showToast('🛡️ 【穹盾 · 力场壁垒】瞬间叠加 +100 过载护盾！');
    } else if (op.id === 'nova') {
      // 星澜 · 星潮共振：6 秒增伤 20% + 3 秒透视标记
      player.opBuffTimer = 6.0;
      player.scanActive = Math.max(player.scanActive || 0, 3.0);
      GameAudio.scan();
      showToast('🎧 【星澜 · 星潮共振】6秒伤害 +20%，周围敌人已标记！');
    } else if (op.id === 'umbra') {
      // 月絨 · 絨影潛伏：5 秒减伤 50% + 移速 20%
      player.phaseTimer = 5.0;
      GameAudio.scan();
      showToast('🐾 【月绒 · 绒影潜伏】5秒受伤 -50%、移速 +20%！');
    } else if (op.id === 'solis') {
      // 陽絨 · 陽絨療癒：8 秒持续回复 + 同步队友治疗
      player.regenTimer = 8.0;
      if (isMultiplayer) GameNet.sendSquadHeal();
      GameAudio.heal();
      showToast('🐾 【阳绒 · 阳绒疗愈】8秒每秒 +8 生命 / +5 护盾（已同步队友）！');
    } else if (op.id === 'vulcan') {
      // 玄烬 · 烬核爆裂：8 米 AOE，最高 110 伤害
      const blastPos = player.pos.clone();
      const vfxV = getSharedVfx();
      const boomV = new THREE.Mesh(vfxV.sphereGeo, new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.85 }));
      boomV.userData.sharedGeo = true;
      boomV.position.set(blastPos.x, blastPos.y + 1.0, blastPos.z);
      boomV.scale.setScalar(1.0);
      scene.add(boomV);
      activeExplosions.push({ mesh: boomV, life: 0.5, maxLife: 0.5, baseScale: 1.0, maxScale: 8.0 });
      camShake = Math.min(0.08, camShake + 0.04);
      if (GameAudio.explode) GameAudio.explode();
      let hitV = false;
      bots.forEach(b => {
        if (!b.alive || b.team === 'ally') return;
        const d = b.pos.distanceTo(blastPos);
        if (d <= 8) {
          damageBot(b, Math.max(25, Math.round(110 * (1 - d / 9.5))), false, '你 [烬核爆裂]', 'upper', 0.5);
          hitV = true;
        }
      });
      if (isMultiplayer) {
        Object.values(remotePlayers).forEach(rp => {
          if (!rp.alive || rp.friendly) return;
          const d = rp.pos.distanceTo(blastPos);
          if (d <= 8) {
            GameNet.sendHitPlayer(rp.id, Math.max(25, Math.round(110 * (1 - d / 9.5))), false);
            hitV = true;
          }
        });
      }
      if (hitV) showHitmarker(false);
      showToast('🔥 【玄烬 · 烬核爆裂】引爆烬核，8 米内敌人遭受重创！');
    } else {
      // 聆渊 · 星穹声呐
      player.scanActive = 6.0;
      GameAudio.scan();
      showToast('📡 【聆渊 · 星穹声呐】透视附近宝箱光柱与敌方小队！');

      const ov = document.getElementById('scanner-overlay');
      ov.classList.add('active');
      setTimeout(() => ov.classList.remove('active'), 1200);

      if (scanRing) {
        scene.remove(scanRing);
        disposeTransientObject(scanRing);
      }
      scanRing = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 1.3, 40),
        new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
      );
      scanRing.rotation.x = -Math.PI / 2;
      scanRing.position.set(player.pos.x, 0.25, player.pos.z);
      scanRing.userData.radius = 1;
      scene.add(scanRing);
    }
  }

  function updateContractProgress() {
    if (!activeContract || activeContract.done) return;
    if (activeContract.type === 'crates') activeContract.progress = openedCrateIds.size;
    else if (activeContract.type === 'kills') activeContract.progress = player.kills;
    else if (activeContract.type === 'value') activeContract.progress = getTotalRaidValue();
    else if (activeContract.type === 'boss') activeContract.progress = bossKilledInRaid ? 1 : 0;

    if (activeContract.progress >= activeContract.target) {
      const stage = activeContract.stage || 1;
      const dCfgC = getExtractDiffCfg();
      const doneReward = Math.round((activeContract.reward || 10000) * (dCfgC ? (dCfgC.rewardMult || 1.0) : 1.0));
      const save = GameStorage.get();
      save.credits += doneReward;
      GameStorage.save();
      GameAudio.extractSuccess();
      player.medkits = Math.min(6, (player.medkits || 0) + 1);
      player.shields = Math.min(6, (player.shields || 0) + 1);
      if (stage < 3) {
        const nextStage = stage + 1;
        if (nextStage === 2) {
          activeContract = (activeContract.type === 'kills')
            ? { type: 'crates', title: '二阶契约：再搜寻 3 个物资箱', target: openedCrateIds.size + 3, reward: 18000, stage: 2, progress: openedCrateIds.size, done: false }
            : { type: 'kills', title: '二阶契约：再消灭 4 名敌军', target: player.kills + 4, reward: 18000, stage: 2, progress: player.kills, done: false };
        } else {
          const valNow = getTotalRaidValue();
          activeContract = { type: 'value', title: '终阶契约：携高价值物资突破', target: Math.ceil((valNow + 45000) / 1000) * 1000, reward: 35000, stage: 3, progress: valNow, done: false };
        }
        showToast(`✅ 第 ${stage} 阶契约完成 (+✦${doneReward.toLocaleString()} + 急救/护盾各+1)！已解锁【${activeContract.title}】！`);
      } else {
        activeContract.done = true;
        spawnOrbitalAirdrop();
        showToast(`🏆 终阶连环契约全部完成 (+✦${doneReward.toLocaleString()})！已呼叫专属轨道空投奖励！`);
      }
    }
  }

  function useMedkit() {
    if (player.down) return;
    if (player.medkits <= 0 || player.hp >= player.maxHp) return;
    cancelInspect();
    player.medkits--;
    const mult = (player.operator && player.operator.id === 'aegis') ? 1.25 : 1.0;
    const amt = Math.round(65 * mult);
    player.hp = Math.min(player.maxHp, player.hp + amt);
    if (mode === 'extraction') {
      const save = GameStorage.get();
      save.supplies.medkit = Math.max(0, (save.supplies.medkit || 0) - 1);
      GameStorage.save();
    }
    GameAudio.heal();
    showToast(`💉 使用纳米急救包 (+${amt} HP)`);
  }

  function useShieldCell() {
    if (player.down) return;
    if (player.shields <= 0 || player.armor >= player.maxArmor) return;
    cancelInspect();
    player.shields--;
    player.armor = Math.min(player.maxArmor, player.armor + 65);
    if (mode === 'extraction') {
      const save = GameStorage.get();
      save.supplies.shield_cell = Math.max(0, (save.supplies.shield_cell || 0) - 1);
      GameStorage.save();
    }
    GameAudio.heal();
    showToast('🔋 护盾充能完毕 (+65 护盾)');
  }

  // ==================== ARENA / DUEL WEAPON & AMMO GROUND DROPS ====================
  function spawnArenaDeathDrops(x, z, weaponId, victimName, skinId = null, mods = null) {
    if (!scene) return;
    const wObj = GameData.WEAPONS[weaponId] || GameData.WEAPONS.m4a1;
    // Preserve the victim's actual weapon skin (or assign a distinct skin if none) so picking up uses THEIR skin, not yours!
    const allSkinKeys = Object.keys(GameData.SKINS || { default: 1 }).filter(k => !(GameData.SKINS[k] && GameData.SKINS[k].retired));
    const dropSkinId = (skinId && GameData.SKINS && GameData.SKINS[skinId])
      ? skinId
      : allSkinKeys[Math.floor(Math.random() * allSkinKeys.length)];
    const dropMods = mods ? { ...mods } : { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' };
    // 1. Real 3D Dropped Weapon (Press E to pick up & equip!)
    const wMesh = GameModels.createDroppedItemModel({
      name: wObj.name,
      rarity: wObj.price >= 20000 ? 'gold' : (wObj.price >= 10000 ? 'purple' : 'rare'),
      gearType: 'weapon',
      gearId: wObj.id
    });
    wMesh.position.set(x - 0.6, 0, z);
    scene.add(wMesh);
    arenaDrops.push({ kind: 'weapon', weaponId: wObj.id, skinId: dropSkinId, mods: dropMods, ownerName: victimName || '敌方', name: wObj.name, mesh: wMesh, x: x - 0.6, z, life: 26 });

    // 2. Glowing Ammo Pack (Auto-pickup on walk-over -> +60 rounds!)
    const aMesh = GameModels.createDroppedItemModel({
      name: '弹药补给 +60发',
      rarity: 'uncommon',
      w: 1, h: 1
    });
    aMesh.position.set(x + 0.7, 0, z);
    scene.add(aMesh);
    arenaDrops.push({ kind: 'ammo', amt: 60, name: '弹药补给', mesh: aMesh, x: x + 0.7, z, life: 26 });
  }

  function pickupArenaDrop(drop) {
    if (!drop) return;
    const idx = arenaDrops.indexOf(drop);
    if (idx !== -1) arenaDrops.splice(idx, 1);
    if (drop.mesh && scene) scene.remove(drop.mesh);
    nearbyArenaDrop = null;

    if (drop.kind === 'ammo') {
      player.reserve = (player.reserve || 0) + (drop.amt || 60);
      GameAudio.reloadComplete();
      showToast(`🔫 拾取敌方弹药补给 +${drop.amt || 60} 发！`);
      updateHudStatic();
    } else if (drop.kind === 'weapon' && GameData.WEAPONS[drop.weaponId]) {
      const save = GameStorage.get();
      const dropMods = drop.mods || { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' };
      let wCfg = GameData.getModifiedWeapon(drop.weaponId, dropMods);
      cancelReload();
      player.weaponId = drop.weaponId;
      if (mode === 'bomb' && wCfg && GameData.getWeaponLevelInfo) {
        const wLv = GameData.getWeaponLevelInfo((save.weaponXp && save.weaponXp[wCfg.id]) || 0);
        wCfg = {
          ...wCfg,
          damage: Math.round(wCfg.damage * wLv.dmgBonus),
          recoil: +(wCfg.recoil * wLv.recoilBonus).toFixed(4)
        };
      }
      player.weaponCfg = wCfg;
      player.activeSkinId = drop.skinId || 'default'; // Keeps the previous owner's gun skin!
      player.mag = wCfg.magSize;
      player.reserve = Math.max(player.reserve || 0, wCfg.reserve);
      player.slot = 1;
      const next = GameModels.createWeaponModel(drop.weaponId, player.activeSkinId, dropMods);
      next.position.set(0.22, -0.34, -0.42);
      setFirstPersonGun(next, drop.weaponId);
      syncGunReactiveStage(false);
      if (katanaMesh) katanaMesh.visible = false;
      document.getElementById('slot-ind-1').classList.add('active');
      document.getElementById('slot-ind-2').classList.remove('active');
      GameAudio.lootReveal('gold');
      const skName = (GameData.SKINS[player.activeSkinId] && GameData.SKINS[player.activeSkinId].name) || '原厂';
      showToast(`🔫 已捡起 ${drop.ownerName || '敌方'} 的 ${wCfg.name}（保留原主皮肤：${skName}）！`);
      updateHudStatic();
    }
  }

  // ==================== TACTICAL THROWABLES (FRAG / FLASH / SMOKE) ====================
  function throwGadget(type) {
    if (player.down) return;
    if (mode === 'hall' || !running || paused || invOpen || chatOpen || mapOpen || extractingAnim || player.hp <= 0) return;
    endSpawnGuard();
    cancelInspect();
    const keyMap = { frag: 'frags', flash: 'flashes', smoke: 'smokes' };
    const prop = keyMap[type];
    if (!prop || (player[prop] || 0) <= 0) {
      showToast(`⚠️ 没有剩余的${type === 'frag' ? '手雷' : (type === 'flash' ? '闪光弹' : '烟雾弹')}！可在黑市购买`);
      return;
    }
    player[prop]--;
    if (mode === 'extraction') {
      const save = GameStorage.get();
      save.supplies[type] = Math.max(0, (save.supplies[type] || 0) - 1);
      GameStorage.save();
    }

    const saveNow = GameStorage.get();
    const defByType = { frag: 'throw_default', flash: 'flash_default', smoke: 'smoke_default' };
    const tSkinId = (saveNow && saveNow.equippedThrowableSkins && saveNow.equippedThrowableSkins[type])
      || (type === 'frag' && saveNow && saveNow.equippedThrowableSkin)
      || defByType[type] || 'throw_default';
    const mesh = (GameModels && GameModels.createThrowableModel)
      ? GameModels.createThrowableModel(type, tSkinId)
      : new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.09, 0.24, 10),
          new THREE.MeshStandardMaterial({ color: type === 'frag' ? 0xff4d2a : (type === 'flash' ? 0xe0faff : 0x7a9bb5), emissive: 0x00f0ff, emissiveIntensity: 0.7, roughness: 0.35 })
        );
    const startPos = player.pos.clone();
    startPos.y -= 0.15;
    mesh.position.copy(startPos);
    scene.add(mesh);

    const skCfg = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[tSkinId]) || {};
    const behavior = skCfg.behavior || 'standard';
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    if (thirdPerson && player3pMesh?.visible) {
      raycaster.set(camera.position, dir);
      raycaster.far = 60;
      const hit = raycaster.intersectObjects(mapData.wallMeshes, false).find(isActiveHit);
      const aim = raycaster.ray.at(hit?.distance ?? 60, new THREE.Vector3());
      if (aim.sub(startPos).dot(dir) > 0.1) dir.copy(aim).normalize();
    }
    let vel;
    if (behavior === 'drone') {
      // Fast straight-flying mini drone (zero gravity, snappy 26 m/s cruise!)
      vel = dir.clone().multiplyScalar(26);
    } else if (behavior === 'shuriken') {
      // Ultra-fast flat-flying razor shuriken!
      vel = dir.clone().multiplyScalar(32).add(new THREE.Vector3(0, 0.8, 0));
    } else if (behavior === 'float') {
      // Swift launch then buoyant mid-air float!
      vel = dir.clone().multiplyScalar(17).add(new THREE.Vector3(0, 1.8, 0));
    } else {
      vel = dir.clone().multiplyScalar(21).add(new THREE.Vector3(0, 5.2, 0));
    }
    const fuse = type === 'frag' ? 5.0 : (behavior === 'drone' ? 1.35 : (type === 'flash' ? 1.25 : 1.15));
    throwables.push({ type, mesh, vel, fuse, maxFuse: fuse, skinId: tSkinId, behavior, age: 0, trailCd: 0, grounded: false, isEnemy: false });
    GameAudio.uiClick();
    const skinLbl = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[tSkinId] && tSkinId !== 'throw_default')
      ? `【${GameData.THROWABLE_SKINS[tSkinId].name}】` : '';
    showToast(type === 'frag' ? `💣 已投出${skinLbl}高爆手雷（5 秒后引爆）！` : (type === 'flash' ? `⚡ 已投出${skinLbl}致盲闪光弹！` : `☁️ 已投出${skinLbl}战术烟雾弹！`));
  }

  function spawnEnemyFrag(bot, targetPos) {
    const startPos = bot.pos.clone().add(new THREE.Vector3(0, 1.55, 0));
    const mesh = (GameModels && GameModels.createThrowableModel)
      ? GameModels.createThrowableModel('frag', bot.isBoss ? 'throw_crimson' : 'throw_default')
      : new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff2a55 }));
    mesh.position.copy(startPos);
    scene.add(mesh);
    const toT = targetPos.clone().sub(startPos);
    const flatDist = Math.max(4, Math.hypot(toT.x, toT.z));
    const flightT = Math.min(1.45, Math.max(0.75, flatDist / 16));
    const vel = new THREE.Vector3(
      toT.x / flightT,
      Math.max(4.5, (toT.y + 0.5 * 18 * flightT * flightT) / flightT),
      toT.z / flightT
    );
    throwables.push({
      type: 'frag',
      mesh,
      vel,
      fuse: 5.0,
      maxFuse: 5.0,
      trailCd: 0,
      skinId: bot.isBoss ? 'throw_crimson' : 'throw_default',
      isEnemy: true,
      throwerName: bot.name
    });
    if (player.pos.distanceTo(targetPos) < 22) {
      showToast(`⚠️ 警惕！【${bot.name}】向你掩体投掷了高爆手雷！`);
    }
  }

  function tryPlaceInGrid(grid, item) {
    if (!grid || grid.cols <= 0 || grid.rows <= 0 || !item) return false;
    const isRig = Array.isArray(grid.pockets) && grid.pockets.length > 0;
    if (isRig && GameData.canItemGoInRig && !GameData.canItemGoInRig(item)) return false;
    let pSegs = null;
    if (isRig) {
      let cx = 0;
      pSegs = grid.pockets.map(p => {
        const seg = { startCol: cx, endCol: cx + p.cols, rows: p.rows };
        cx += p.cols;
        return seg;
      });
    }
    const baseW = Math.max(1, item.w || 1), baseH = Math.max(1, item.h || 1);
    const dims = baseW !== baseH ? [[baseW, baseH, !!item.rotated], [baseH, baseW, !item.rotated]] : [[baseW, baseH, !!item.rotated]];
    for (const [w, h, rot] of dims) {
      for (let y = 0; y <= grid.rows - h; y++) {
        for (let x = 0; x <= grid.cols - w; x++) {
          if (pSegs && !pSegs.some(p => x >= p.startCol && x + w <= p.endCol && y + h <= p.rows)) continue;
          if (grid.items.some(other => x < other.gx + (other.w || 1) && x + w > other.gx &&
              y < other.gy + (other.h || 1) && y + h > other.gy)) continue;
          grid.items.push({ ...item, w, h, rotated: rot, gx: x, gy: y, searched: true });
          return true;
        }
      }
    }
    return false;
  }

  // ---------- 局內彈藥：每一發只存在於 槍內(mag)／彈掛(reserve)／胸掛新撿格／背包格 其中一處 ----------
  function stackRounds(it) {
    const am = GameData.AMMO_TIERS[it.gearId || it.ammoId];
    return Math.max(0, Math.floor(Number(it.ammoCount || it.ammoAmt) || (am ? am.packSize : 0)));
  }

  // 優先從戰術胸掛（非入場已併入備彈池之新撿散彈）再從背包格取出子彈並扣減堆疊；保險匣內的不動用
  function consumeAmmoFromGrid(ammoId, count) {
    let left = count;
    const pools = [rigGrid && Array.isArray(rigGrid.items) ? rigGrid.items : null, bagGrid.items].filter(Boolean);
    for (const items of pools) {
      for (let i = items.length - 1; i >= 0 && left > 0; i--) {
        const it = items[i];
        if (!it || it._rigPreloaded || it.gearType !== 'ammo' || (it.gearId || it.ammoId) !== ammoId) continue;
        const have = stackRounds(it);
        const take = Math.min(left, have);
        left -= take;
        if (it.carried) raidLedger.carriedRounds = (raidLedger.carriedRounds || 0) + take;
        else if (it.fromRoom) raidLedger.roomRounds = (raidLedger.roomRounds || 0) + take;
        if (take === have) items.splice(i, 1);
        else {
          it.gearId = ammoId;
          delete it.ammoAmt;
          GameData.setAmmoCount(it, have - take);
        }
      }
    }
    return count - left;
  }

  // 彈掛不足 need 發時由胸掛／背包同階子彈補上；全身打空則改用最低階子彈（不動貴彈）
  function topUpReserve(need) {
    if (player.reserve >= need || raidLedger.infAmmo) return 0;
    raidLedger.carriedRounds = Math.min(raidLedger.carriedRounds || 0, Math.max(0, player.mag + player.reserve));
    raidLedger.roomRounds = Math.min(raidLedger.roomRounds || 0, lootRounds());
    const rigAmmo = (rigGrid && Array.isArray(rigGrid.items))
      ? rigGrid.items.filter(it => it && !it._rigPreloaded && it.gearType === 'ammo')
      : [];
    const inGrids = rigAmmo.concat(bagGrid.items.filter(it => it && it.gearType === 'ammo'))
      .map(it => GameData.AMMO_TIERS[it.gearId || it.ammoId]).filter(Boolean);
    if (!inGrids.length) return 0;
    if (player.mag + player.reserve <= 0 && !inGrids.includes(player.ammoCfg)) {
      player.ammoCfg = inGrids.reduce((a, b) => (b.lv < a.lv ? b : a));
      raidLedger.carriedRounds = 0;
    }
    const got = player.ammoCfg ? consumeAmmoFromGrid(player.ammoCfg.id, need - player.reserve) : 0;
    player.reserve += got;
    return got;
  }

  // 彈掛最多能收幾發（扣掉彈匣占格）；只有斷層突襲受此限制
  function rigCapacity() {
    if (mode !== 'extraction' || !player.ammoCfg) return Infinity;
    const eqRig = GameStorage && GameStorage.get ? GameStorage.get().equippedRig : '';
    return GameData.planRig(player.magId, player.ammoCfg.id, 0, eqRig || undefined).capacity + (raidLedger.rigEntryRounds || 0);
  }

  function storeInBagOrDrop(item, toGround = false) {
    if (!toGround && tryPlaceInGrid(bagGrid, item)) return 'bag';
    window.GameEngine.dropItemToWorld(item);
    return 'dropped';
  }

  // 依裝備槽來源決定換下／卸下物品是否標記 carried（true＝入場自帶歸還原處；false＝局內搜得撤離進單人隔離倉）
  // fromRoom＝斷線轉單機之前在聯機房取得，結算時仍歸聯機倉庫
  function stowGear(item, toGround = false, isCarried = false, fromRoom = false) {
    if (!item) return '';
    const next = { ...item };
    if (isCarried) next.carried = true;
    else delete next.carried;
    if (fromRoom && !isCarried) next.fromRoom = true;
    else delete next.fromRoom;
    return storeInBagOrDrop(next, toGround);
  }

  function stowRounds(ammoId, count, carriedCount = 0) {
    const total = Math.max(0, Math.floor(count || 0));
    if (!total) return 'bag';
    const c = Math.min(total, Math.max(0, Math.floor(carriedCount || 0)));
    const room = Math.min(total - c, raidLedger.roomRounds || 0);
    const r = total - c - room;
    const res = [];
    if (c > 0) GameData.makeAmmoStacks(ammoId, c).forEach(it => res.push(stowGear(it, false, true)));
    if (room > 0) {
      raidLedger.roomRounds -= room;
      GameData.makeAmmoStacks(ammoId, room).forEach(it => res.push(stowGear(it, false, false, true)));
    }
    if (r > 0) GameData.makeAmmoStacks(ammoId, r).forEach(it => res.push(stowGear(it, false, false)));
    return res.includes('dropped') ? 'dropped' : 'bag';
  }

  // 彈匣容量或彈掛空間變小後：槍內多的退回彈掛，彈掛放不下的退回背包或丟地
  function settleRounds() {
    const cap = player.weaponCfg ? player.weaponCfg.magSize : 0;
    if (player.mag > cap) {
      player.reserve += player.mag - cap;
      player.mag = cap;
    }
    const total = Math.max(0, player.mag + player.reserve);
    raidLedger.carriedRounds = Math.min(raidLedger.carriedRounds || 0, total);
    if (raidLedger.infAmmo || player.reserve <= rigCapacity()) return;
    const extra = player.reserve - rigCapacity();
    player.reserve -= extra;
    const remain = Math.max(0, player.mag + player.reserve);
    const extraCarried = Math.max(0, (raidLedger.carriedRounds || 0) - remain);
    raidLedger.carriedRounds = Math.max(0, (raidLedger.carriedRounds || 0) - extraCarried);
    stowRounds(player.ammoCfg.id, extra, extraCarried);
  }

  function buildModCarried(mods, incomingCarried, savedMap) {
    const map = {};
    Object.entries(mods || {}).forEach(([slot, id]) => {
      if (id && id !== 'none') {
        map[slot] = savedMap && slot in savedMap ? !!savedMap[slot] : !!incomingCarried;
      }
    });
    return map;
  }

  // ---------- 局內裝備 ----------
  function setPlayerMagazine(id) {
    player.magId = GameData.MAGAZINES[id] ? id : '';
    player.magCfg = GameData.MAGAZINES[player.magId || 'mag_std'];
  }

  // 改裝數值 → 疊上戰術彈匣與爆破模式槍械等級；入場與局內換裝共用
  function finalizeWeaponCfg(wCfg) {
    const m = player.magCfg;
    const out = {
      ...wCfg,
      magSize: Math.max(1, Math.round(wCfg.magSize * (m.magMult || 1))),
      reloadTime: GameData.modifiedReloadTime(wCfg, m.reloadMult || 1),
      reserve: wCfg.reserve + Math.round(wCfg.magSize * (m.extraMags || 0))
    };
    if (mode === 'bomb' && GameData.getWeaponLevelInfo) {
      const xp = GameStorage.get().weaponXp || {};
      const wLv = GameData.getWeaponLevelInfo(xp[wCfg.id] || 0);
      out.damage = Math.round(out.damage * wLv.dmgBonus);
      out.recoil = +(out.recoil * wLv.recoilBonus).toFixed(4);
    }
    return out;
  }

  function applyWeaponMods(weaponId, mods) {
    player.weaponCfg = finalizeWeaponCfg(GameData.getModifiedWeapon(weaponId, mods));
  }

  // 依目前武器／塗裝／配件重建第一人稱槍模與手臂
  function remountGunMesh() {
    const old = gunMesh;
    const next = GameModels.createWeaponModel(player.weaponId, player.activeSkinId || 'default', player.weaponMods);
    if (old) {
      next.position.copy(old.position);
      next.rotation.copy(old.rotation);
    } else next.position.set(0.22, -0.34, -0.42);
    setFirstPersonGun(next, player.weaponId);
    syncGunReactiveStage(false);
  }

  function makeRaidGearItem(type, id, { skinId, mods } = {}) {
    const table = { helmet: GameData.HELMETS, armor: GameData.ARMORS, backpack: GameData.BACKPACKS, rig: GameData.TACTICAL_RIGS, weapon: GameData.WEAPONS, magazine: GameData.MAGAZINES }[type];
    const cfg = table && table[id];
    if (!cfg) return null;
    const meta = {
      helmet: ['hlm_', '⛑️', 2500, 4000], armor: ['arm_', '🛡️', 3500, 6000], backpack: ['bag_', '🎒', 2000, 3500],
      rig: ['rig_', '🦺', 2200, 4000], weapon: ['wpn_', '🔫', 4500, 8000], magazine: ['mag_', '📦', 0, 3500]
    }[type];
    const price = cfg.price || meta[3];
    const byLv = ['common', 'uncommon', 'rare', 'epic', 'gold', 'red'][Math.min(5, cfg.lv || 1)];
    const sz = type === 'magazine' ? cfg : GameStorage.getItemGridSize(type, id);
    const item = {
      id: 'gear_' + id, uid: meta[0] + Date.now().toString(36).slice(-4) + '_' + Math.random().toString(36).slice(2, 8), name: cfg.name, icon: meta[1], w: sz.w, h: sz.h,
      value: Math.max(meta[2], Math.round(price * 0.7)), rarity: cfg.rarity || byLv, gearType: type, gearId: id
    };
    if (type === 'magazine') item.rarity = cfg.rarity;
    if (type === 'backpack') item.rarity = cfg.cols * cfg.rows >= 25 ? 'gold' : (cfg.cols * cfg.rows >= 16 ? 'epic' : 'rare');
    if (type === 'armor') item.unlockArmorId = id;
    if (type === 'weapon') {
      item.rarity = price >= 20000 ? 'gold' : (price >= 10000 ? 'epic' : 'rare');
      item.unlockWeaponId = id;
      item.skinId = skinId || 'default';
      item.mods = { ...GameData.emptyMods(), ...(mods || {}) };
    }
    return item;
  }

  // 拆下的配件：舊版綁定件維持不可出售，避免在局內拆裝洗成可賣品
  function takeOffPart(slot) {
    const id = player.weaponMods[slot];
    const key = slot + ':' + id;
    const bound = key in raidLedger.boundOut;
    if (bound) raidLedger.boundOut[key] = true;
    return GameData.makeAttachmentItem(slot, id, bound ? { bound: true, value: 0 } : {});
  }

  function mountPart(slot, id, toGround, incomingCarried = false, fromRoom = false) {
    const oldCarried = !!(raidLedger.modCarried && raidLedger.modCarried[slot]), oldRoom = !!(raidLedger.modRoom || {})[slot];
    const old = takeOffPart(slot);
    if (slot + ':' + id in raidLedger.boundOut) raidLedger.boundOut[slot + ':' + id] = false;
    cancelReload();
    cancelInspect();
    forceExitAds();
    _lastScopeKey = '';
    applyWeaponMods(player.weaponId, { ...player.weaponMods, [slot]: id });
    if (!raidLedger.modCarried) raidLedger.modCarried = {};
    if (id && id !== 'none') raidLedger.modCarried[slot] = !!incomingCarried;
    else delete raidLedger.modCarried[slot];
    (raidLedger.modRoom ||= {})[slot] = !!(fromRoom && id && id !== 'none');
    const dest = stowGear(old, toGround, oldCarried, oldRoom);
    settleRounds();
    remountGunMesh();
    rebuildPlayer3pMesh();
    updateHudStatic();
    return { old, dest };
  }

  function swapMagazine(id, toGround, incomingCarried = false, fromRoom = false) {
    const oldCarried = !!(raidLedger.slotCarried && raidLedger.slotCarried.magazine), oldRoom = !!(raidLedger.slotRoom || {}).magazine;
    const old = makeRaidGearItem('magazine', player.magId);
    cancelReload();
    setPlayerMagazine(id);
    if (!raidLedger.slotCarried) raidLedger.slotCarried = {};
    raidLedger.slotCarried.magazine = !!(player.magId && incomingCarried);
    if (player.weaponId) applyWeaponMods(player.weaponId, player.weaponMods);
    (raidLedger.slotRoom ||= {}).magazine = !!(player.magId && fromRoom);
    const dest = stowGear(old, toGround, oldCarried, oldRoom);
    settleRounds();
    updateHudStatic();
    return { old, dest };
  }

  const destNote = ({ old, dest }) => (old ? `（原 ${old.name} ${dest === 'dropped' ? '已丢到地上' : '已放入背包'}）` : '');

  function equipRaidAttachment(id, extra) {
    const slot = (extra && extra.attSlot) || GameData.findAttachmentSlot(id);
    const att = GameData.getAttachment(slot, id);
    if (!att) return false;
    if (!player.weaponId) return showToast('⚠️ 手上没有主武器，无法装配配件'), false;
    if (player.weaponMods[slot] === id) return showToast(`⚠️ 主武器已装有【${att.name}】`), false;
    showToast(`🔧 已装上 ${att.name}${destNote(mountPart(slot, id, false, !!(extra && extra.carried), !!(extra && extra.fromRoom)))}`);
    return true;
  }

  function equipRaidMagazine(id, extra) {
    const mag = GameData.MAGAZINES[id];
    if (!mag) return false;
    if (player.magId === id) return showToast(`⚠️ 已装有同款【${mag.name}】`), false;
    showToast(`📦 已换上 ${mag.name}${destNote(swapMagazine(id, false, !!(extra && extra.carried), !!(extra && extra.fromRoom)))}`);
    return true;
  }

  // 同階併入彈掛；不同階則整組換彈（原子彈退回背包或丟地），絕不混算成另一階
  function loadRaidAmmo(id, extra) {
    if (extra && extra._rigPreloaded) return showToast(`⚡ 该胸挂弹药已计入备弹，${isMobileTouchUI() ? '点换弹键' : `按 ${formatBindLabel('reload')} 换弹`}`), false;
    const am = GameData.AMMO_TIERS[id];
    const count = am ? Math.max(0, Math.floor(Number(extra && (extra.ammoCount || extra.ammoAmt)) || 0)) : 0;
    if (!count) return false;
    if (raidLedger.infAmmo || isRedeemInfAmmoOn()) return showToast('♾️ 无限弹药已开启，无需装填'), false;
    const incomingCarried = !!(extra && extra.carried);
    const old = player.ammoCfg;
    const swap = old !== am;
    const room = swap ? Infinity : rigCapacity() - player.reserve;
    if (room <= 0) return showToast('⚠️ 弹挂已满，子弹保留在背包'), false;
    cancelReload();
    let dropped = false;
    raidLedger.carriedRounds = Math.min(raidLedger.carriedRounds || 0, Math.max(0, player.mag + player.reserve));
    raidLedger.roomRounds = Math.min(raidLedger.roomRounds || 0, lootRounds());
    if (swap) {
      const rounds = player.mag + player.reserve;
      const oldCarried = raidLedger.carriedRounds || 0;
      player.mag = 0;
      player.reserve = 0;
      raidLedger.carriedRounds = 0;
      player.ammoCfg = am;
      if (old && rounds > 0) dropped = stowRounds(old.id, rounds, oldCarried) === 'dropped';
    }
    const take = Math.min(count, rigCapacity() - player.reserve);
    player.reserve += take;
    if (incomingCarried) raidLedger.carriedRounds = (raidLedger.carriedRounds || 0) + take;
    else if (extra && extra.fromRoom) raidLedger.roomRounds = (raidLedger.roomRounds || 0) + count;
    if (count > take) dropped = stowRounds(id, count - take, incomingCarried ? count - take : 0) === 'dropped' || dropped;
    updateHudStatic();
    showToast(`🔥 ${swap ? `已改用 ${am.name}，请换弹上膛` : '备弹'} +${take} 发${dropped ? '（背包已满，部分子弹丢在地上）' : ''}`);
    return true;
  }

  // 丟棄到地面時從格子移除（同時支援 uid 與物件參考），避免物品同時存在於背包與地面（重疊／複製）。
  function removeItemFromGrids(uidOrItem) {
    if (!uidOrItem) return false;
    const targetRef = typeof uidOrItem === 'object' ? uidOrItem : null;
    const uid = targetRef ? targetRef.uid : uidOrItem;
    let removed = false;
    for (const grid of [rigGrid, bagGrid, safeGrid]) {
      if (!grid || !Array.isArray(grid.items)) continue;
      const i = grid.items.findIndex(it => (targetRef && it === targetRef) || (uid && it && it.uid === uid));
      if (i >= 0) { grid.items.splice(i, 1); removed = true; }
    }
    return removed;
  }

  // 清除已被撿空的地面掉落物 3D 模型，避免原地殘留幽靈「(已空)」物件
  function cleanupEmptyDroppedCrates() {
    if (!mapData || !Array.isArray(mapData.crates)) return;
    for (let i = mapData.crates.length - 1; i >= 0; i--) {
      const c = mapData.crates[i];
      if (!c || !c.isDroppedItem) continue;
      if (Array.isArray(c.items) && c.items.length > 0) continue;
      if (c.mesh && scene) {
        scene.remove(c.mesh);
        try { disposeTransientObject(c.mesh); } catch (_) {}
      }
      if (nearbyCrate === c) nearbyCrate = null;
      mapData.crates.splice(i, 1);
    }
  }

  function operateBuildingTerminal(term) {
    if (!term || term.used) return;
    if (term.type === 'log') return GameRift.readLog();
    if (term.type === 'radar') {
      player.scanActive = Math.max(player.scanActive, 18.0);
      window.__leverExtractUnlocked = true;
      if (mapWaypoint?.returnTo) {
        const dest = mapWaypoint.returnTo;
        mapWaypoint = { x: dest.x, z: dest.z, extract: dest };
      }
      showToast('📡 雷达终端已启动 · 全图侦察 18 秒 · 雷达撤离点已解锁', true);
    } else if (term.type === 'heal') {
      player.hp = player.maxHp;
      player.armor = player.maxArmor;
      showToast('⚡ 充能完成 · 生命与护甲已恢复至 100%', true);
    } else if (term.type === 'vault') {
      const loot = GameData.pickRandomLoot(0.82);
      const dest = tryPlaceInGrid(bagGrid, loot) ? '背包' : (tryPlaceInGrid(rigGrid, loot) ? '胸挂' : (tryPlaceInGrid(safeGrid, loot) ? '安全箱' : ''));
      if (dest) {
        showToast(`🔐 ${loot.name} 已放入${dest}`, true);
      } else {
        const save = GameStorage.get();
        save.credits += loot.value;
        GameStorage.save();
        showToast(`🔐 背包和安全箱已满 · 折现 +${loot.value.toLocaleString()} 断层币`, true);
      }
    } else return;
    term.used = true;
    GameAudio.scan();
    if (term.beacon) {
      term.beacon.material.color.setHex(0x475569);
      term.beacon.material.opacity = 0.25;
    }
    if (term.screen) {
      const mat = term.screen.material;
      mat.color.setHex(0x1e293b);
      if (mat.emissive) {
        mat.emissive.setHex(0x0f172a);
        mat.emissiveIntensity = 0.2;
      }
    }
    updateHudStatic();
  }

  function detonateGadget(th) {
    const pos = th.mesh.position.clone();
    scene.remove(th.mesh);
    disposeTransientObject(th.mesh);

    // Spawn distinct 3D deployed / detonated skin form!
    if (GameModels && GameModels.createThrowableDeployedForm) {
      const deployedForm = GameModels.createThrowableDeployedForm(th.type, th.skinId || 'throw_default');
      deployedForm.position.set(pos.x, Math.max(0.18, pos.y), pos.z);
      scene.add(deployedForm);
      activeExplosions.push({
        mesh: deployedForm,
        isDeployedForm: true,
        life: th.type === 'smoke' ? 8.5 : (th.type === 'frag' ? 1.15 : 0.85),
        maxLife: th.type === 'smoke' ? 8.5 : (th.type === 'frag' ? 1.15 : 0.85),
        maxScale: th.type === 'smoke' ? 0.55 : (th.type === 'frag' ? 2.4 : 2.0),
        spinRate: th.type === 'smoke' ? 1.6 : 4.2
      });
    }

    // Spawn distinct per-type + per-skin detonation shockwave ring & geometric burst!
    const skFxCfg = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[th.skinId || 'throw_default']) || {};
    const fxCol = th.isEnemy ? 0xff2a55 : (skFxCfg.fxColor || skFxCfg.emissive || skFxCfg.smokeColor || (th.type === 'frag' ? 0xff6a1a : (th.type === 'flash' ? 0x66e8ff : 0xbfd8ea)));
    const fxShape = skFxCfg.shape || 'standard';
    const waveRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, th.type === 'frag' ? 0.14 : 0.08, 6, fxShape === 'hex' ? 6 : (fxShape === 'cube' ? 4 : 16)),
      new THREE.MeshBasicMaterial({ color: fxCol, transparent: true, opacity: 0.92 })
    );
    waveRing.rotation.x = Math.PI / 2;
    waveRing.position.set(pos.x, Math.max(0.22, pos.y), pos.z);
    scene.add(waveRing);
    activeExplosions.push({ mesh: waveRing, life: 0.55, maxLife: 0.55, maxScale: th.type === 'frag' ? 9.5 : (th.type === 'flash' ? 8.0 : 6.2), spinRate: fxShape === 'shuriken' ? 12 : 3.5 });

    if (fxShape === 'crystal' || fxShape === 'shuriken' || fxShape === 'cat' || fxShape === 'duck' || fxShape === 'lantern') {
      const burstGrp = new THREE.Group();
      burstGrp.position.set(pos.x, Math.max(0.35, pos.y), pos.z);
      const pCount = fxShape === 'crystal' ? 8 : 6;
      for (let pi = 0; pi < pCount; pi++) {
        const ang = (pi / pCount) * Math.PI * 2;
        const pGeo = fxShape === 'crystal'
          ? new THREE.OctahedronGeometry(0.24, 0)
          : (fxShape === 'shuriken' ? new THREE.BoxGeometry(0.55, 0.06, 0.14) : (fxShape === 'cat' || fxShape === 'duck' ? new THREE.TorusGeometry(0.22, 0.05, 6, 12) : new THREE.ConeGeometry(0.18, 0.42, 5)));
        const pMesh = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: pi % 2 === 0 ? fxCol : 0xffffff, transparent: true, opacity: 0.9 }));
        pMesh.position.set(Math.cos(ang) * 0.75, 0.25 + (pi % 2) * 0.35, Math.sin(ang) * 0.75);
        pMesh.rotation.set(ang, ang * 1.3, 0.4);
        burstGrp.add(pMesh);
      }
      scene.add(burstGrp);
      activeExplosions.push({ mesh: burstGrp, life: 0.65, maxLife: 0.65, maxScale: 5.5, spinRate: 7.5 });
    }

    if (th.type === 'frag') {
      GameAudio.explode();
      const skinCfg = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[th.skinId || 'throw_default']) || { fxColor: 0xff6a1a };
      // UE5 Multi-Stage Frag Detonation: White-hot inner flash + fiery blast sphere + flying hot shrapnel streaks!
      const innerCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 9, 7),
        new THREE.MeshBasicMaterial({ color: 0xfff4d2, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      innerCore.position.copy(pos);
      scene.add(innerCore);
      activeExplosions.push({ mesh: innerCore, life: 0.22, maxLife: 0.22, maxScale: 4.8 });
      const vfxShrap = getSharedVfx();
      const shrapN = mobileMode ? 6 : 12;
      for (let si = 0; si < shrapN; si++) {
        const az = (si / shrapN) * Math.PI * 2 + Math.random() * 0.35;
        const elv = 0.18 + Math.random() * 0.55;
        const sMesh = new THREE.Mesh(
          vfxShrap.sparkStreakGeo,
          new THREE.MeshBasicMaterial({ color: si % 2 === 0 ? 0xffb838 : (th.isEnemy ? 0xff2a55 : 0xff6a1a), transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        sMesh.userData.sharedGeo = true;
        sMesh.position.set(pos.x + Math.cos(az) * 0.65, Math.max(0.25, pos.y + Math.sin(elv) * 0.55), pos.z + Math.sin(az) * 0.65);
        sMesh.lookAt(pos.x + Math.cos(az) * 4, pos.y + Math.sin(elv) * 3.5, pos.z + Math.sin(az) * 4);
        sMesh.rotateX(Math.PI / 2);
        scene.add(sMesh);
        activeExplosions.push({ mesh: sMesh, life: 0.36, maxLife: 0.36, maxScale: 3.4 });
      }

      if (th.isEnemy) {
        const dp = player.pos.distanceTo(pos);
        if (dp <= 9.5 && player.hp > 0 && !wallBetween(pos, player.pos)) {
          const dmgP = Math.max(12, Math.round(62 * (1 - dp / 10.5)));
          damagePlayer(dmgP, `${th.throwerName || '敌方行者'} [手雷]`, null, false, pos);
        }
        return;
      }

      let hitAny = false;
      bots.forEach(b => {
        if (!b.alive || b.team === 'ally') return;
        const d = b.pos.distanceTo(pos);
        if (d <= 11.5 && !wallBetween(pos, hitboxCenter(b, coverTarget))) {
          const dmg = Math.round(135 * (1 - d / 12.5));
          damageBot(b, Math.max(15, dmg), false, '你 [手雷]', 'upper', 0.6);
          hitAny = true;
        }
      });
      if (isMultiplayer) {
        Object.values(remotePlayers).forEach(rp => {
          if (!rp.alive || rp.friendly) return;
          const d = rp.pos.distanceTo(pos);
          if (d <= 11.5 && !wallBetween(pos, hitboxCenter(rp, coverTarget))) {
            GameNet.sendHitPlayer(rp.id, Math.max(15, Math.round(135 * (1 - d / 12.5))), false);
            hitAny = true;
          }
        });
      }
      if (hitAny) showHitmarker(false);
    } else if (th.type === 'flash') {
      GameAudio.flashbang();
      const skinCfg = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[th.skinId || 'throw_default']) || { fxColor: 0xffffff };
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 10, 8),
        new THREE.MeshBasicMaterial({ color: skinCfg.fxColor || 0xffffff, transparent: true, opacity: 0.95 })
      );
      sphere.position.copy(pos);
      scene.add(sphere);
      activeExplosions.push({ mesh: sphere, life: 0.3, maxLife: 0.3, maxScale: 6.2 });

      let stunned = 0;
      bots.forEach(b => {
        if (!b.alive || b.team === 'ally') return;
        if (b.pos.distanceTo(pos) <= 16 && !wallBetween(pos, hitboxCenter(b, coverTarget, true))) {
          b.blindTimer = 4.2;
          stunned++;
        }
      });
      if (stunned > 0) showToast(`⚡ 闪光弹致盲了 ${stunned} 名敌人（4 秒停火）！`);

      // Brief self-flash if staring directly at flashbang within 11m
      const toFlash = pos.clone().sub(player.pos);
      const distP = toFlash.length();
      const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      if (distP < 11 && lookDir.dot(toFlash.normalize()) > 0.55 && !wallBetween(pos, player.pos)) {
        const ov = document.getElementById('flash-blind-overlay');
        if (ov) {
          ov.classList.add('active');
          clearTimeout(ov._t);
          ov._t = setTimeout(() => ov.classList.remove('active'), 1150);
        }
      }
    } else if (th.type === 'smoke') {
      GameAudio.smokeHiss();
      const smSkin = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[th.skinId || 'smoke_default']) || {};
      addSmokeCloud(pos.x, pos.z, smSkin.smokeColor || 0xbfd8ea, 5.5, 10.5);
    }
  }

  // 玩家的烟雾弹与敌人撤退、首领的烟团共用：柔边烟絮从中心涨开，不再是看得出棱角的圆球
  let puffTex = null;
  function smokePuffTex() {
    if (puffTex) return puffTex;
    const c = document.createElement('canvas'), ctx = c.getContext('2d');
    c.width = c.height = 128;
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 34, r = 14 + Math.random() * 15;
      const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, v = 205 + Math.floor(Math.random() * 50);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${v},${v},${v},.3)`);
      g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    puffTex = new THREE.CanvasTexture(c);
    puffTex.userData = { sharedTex: true };
    return puffTex;
  }
  function addSmokeCloud(x, z, color, radius, life) {
    const grp = new THREE.Group();
    grp.position.set(x, 1.4, z);
    const n = gfxQ === 'min' ? 12 : 24, puffs = [];
    // 三种转角与明暗：低处暗、高处亮，烟才有体积；图是夜景，整体压暗才不会像在发光
    const mats = [[0, 0.3], [2.1, 0.46], [4.2, 0.68]].map(([rotation, lit]) => new THREE.SpriteMaterial({
      map: smokePuffTex(), color: new THREE.Color(color).multiplyScalar(lit), transparent: true, opacity: 0.95, depthWrite: false, rotation
    }));
    for (let i = 0; i < n; i++) {
      const tier = i % 3, puff = new THREE.Sprite(mats[tier]), a = i * 2.4, d = radius * (0.7 - tier * 0.1) * Math.sqrt((i + 1) / n);
      puff.userData.sharedGeo = true;
      puff.userData.ignoreHit = true;
      puff.userData.size = radius * (0.5 + Math.random() * 0.32);
      puff.position.set(Math.cos(a) * d, tier * 1.15 - 0.6 + Math.random() * 0.7, Math.sin(a) * d);
      puff.userData.at = puff.position.clone();
      puff.scale.setScalar(0.01);
      grp.add(puff);
      puffs.push(puff);
    }
    scene.add(grp);
    smokeClouds.push({ grp, puffs, mats, pos: new THREE.Vector3(x, 1.5, z), radius, life, age: 0 });
  }

  // ==================== ORIGINAL 《星蚀回响》 RESONANCE MODULE, RIFT ANOMALIES & BOMB ROUND ECONOMY ====================
  function showCombatMedal() {
    // Silenced to keep top-center combat view unobstructed (kill feed & emblem handle kill feedback)
    return;
  }

  function addResonanceCharge(delta) {
    if (mode === 'range' || !delta) return;
    const prev = resonanceCharge;
    resonanceCharge = Math.min(100, resonanceCharge + delta);
    if (prev < 100 && resonanceCharge >= 100) {
      const mId = (GameStorage.get().resonanceModule) || 'pulse_scan';
      const mod = (GameData.RESONANCE_MODULES && GameData.RESONANCE_MODULES[mId]) || { icon: '📡', name: '局部脉冲扫描' };
      if (GameAudio.lootReveal) GameAudio.lootReveal('gold');
      showToast(`🌌 星蚀共鸣 100% 就绪！${isMobileTouchUI() ? '点击' : '按 [9] 触发'}「${mod.icon} ${mod.name}」！`);
    }
    renderResonanceBar();
  }

  function renderResonanceBar() {
    const bar = document.getElementById('hud-support-bar');
    if (!bar) return;
    if (!running || mode === 'range' || mode === 'hall' || tutorialActive) { bar.classList.add('hidden'); return; }
    const mId = (GameStorage.get().resonanceModule) || 'pulse_scan';
    const mod = (GameData.RESONANCE_MODULES && GameData.RESONANCE_MODULES[mId]) || { icon: '📡', name: '局部脉冲扫描', color: '#2cf4ff' };
    const ready = resonanceCharge >= 100;
    const mob = isMobileTouchUI();
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <button id="btn-trigger-resonance" style="display:flex;align-items:center;gap:${mob ? 5 : 7}px;padding:${mob ? '4px 8px' : '6px 11px'};border-radius:9px;background:${ready ? 'rgba(14,34,58,0.95)' : 'rgba(8,14,26,0.8)'};border:1.5px solid ${ready ? mod.color : 'rgba(255,255,255,0.18)'};color:#fff;cursor:${ready ? 'pointer' : 'default'};box-shadow:${ready ? `0 0 16px ${mod.color}88` : 'none'};min-width:${mob ? 108 : 146}px;text-align:left;">
        <span style="font-size:${mob ? 14 : 17}px;">${mod.icon}</span>
        <div style="flex:1;">
          <div style="font-size:${mob ? 10 : 11}px;font-weight:900;color:${ready ? mod.color : '#b8cce8'};">${mob ? mod.name : `[9] ${mod.name}`}</div>
          <div style="height:4px;border-radius:3px;background:rgba(255,255,255,0.12);overflow:hidden;margin-top:3px;">
            <div style="height:100%;width:${resonanceCharge}%;background:${mod.color};"></div>
          </div>
        </div>
        <span style="font-size:10.5px;font-weight:900;color:${ready ? '#18ffa8' : '#8cb2d8'};">${ready ? '就绪' : `${resonanceCharge}%`}</span>
      </button>`;
    const btn = bar.querySelector('#btn-trigger-resonance');
    if (btn) btn.addEventListener('click', e => { e.stopPropagation(); activateResonanceModule(); });
  }

  function activateResonanceModule() {
    if (!running || paused || player.hp <= 0 || mode === 'range' || mode === 'hall' || resonanceCharge < 100) return;
    resonanceCharge = 0;
    renderResonanceBar();
    const mId = (GameStorage.get().resonanceModule) || 'pulse_scan';
    if (mId === 'emergency_shield') {
      player.armor = Math.min(player.maxArmor + 50, player.armor + 90);
      player.hp = Math.min(player.maxHp, player.hp + 35);
      if (GameAudio.heal) GameAudio.heal();
      showToast('🛡️ 【瞬发应急护盾】已激活！+90 护盾 · +35 生命！');
    } else {
      pulseScanTimer = 10.0;
      if (GameAudio.scan) GameAudio.scan();
      showToast('📡 【局部脉冲扫描】已释放！10 秒内透视标记附近敌军方位！');
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.4, 36), new THREE.MeshBasicMaterial({ color: 0x2cf4ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(player.pos.x, 0.2, player.pos.z);
      scene.add(ring);
      activeExplosions.push({ mesh: ring, life: 1.3, maxLife: 1.3, maxScale: 55 });
    }
  }

  function rollBombAnomaly() {
    const list = GameData.RIFT_ANOMALIES || [{ id: 'standard', icon: '⚖️', name: '标准观测协议', color: '#2cf4ff', desc: '纯净硬核对枪回合。' }];
    bombAnomaly = list[Math.floor(Math.random() * list.length)];
    if (scene) {
      if (bombAnomaly.id === 'star_fog') {
        scene.fog = new THREE.FogExp2(0x0c1a30, 0.028);
      } else {
        scene.fog = new THREE.FogExp2(0x0e1d36, 0.0045);
      }
    }
    renderAnomalyAndEconomyPill();
    showToast(`🌌 本回合断层法则：【${bombAnomaly.icon} ${bombAnomaly.name}】— ${bombAnomaly.desc}`);
  }

  function renderAnomalyAndEconomyPill() {
    const pill = document.getElementById('hud-anomaly-pill');
    if (!pill) return;
    if (!running || mode !== 'bomb') { pill.classList.add('hidden'); return; }
    pill.classList.remove('hidden');
    pill.style.borderColor = 'rgba(0, 240, 255, 0.45)';
    pill.innerHTML = `
      <span style="color:#ffd038;">⚡ ${bombCash.toLocaleString()}</span>
      <button id="btn-hud-open-bbuy" class="btn-outline sm" style="padding:1px 7px;font-size:10.5px;border-color:#00f0ff;color:#00f0ff;">🛒 ${isMobileTouchUI() ? '' : '[B] '}买枪/甲</button>`;
    const b = pill.querySelector('#btn-hud-open-bbuy');
    if (b) b.addEventListener('click', e => { e.stopPropagation(); toggleBombBuyModal(); });
  }

  function toggleBombBuyModal() {
    if (!running || mode !== 'bomb') return;
    const modal = document.getElementById('bomb-buy-modal');
    if (!modal) return;
    const open = modal.classList.contains('hidden');
    modal.classList.toggle('hidden', !open);
    if (open) {
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
      const cashEl = document.getElementById('bomb-buy-cash');
      const grid = document.getElementById('bomb-buy-grid');
      if (cashEl) cashEl.textContent = `⚡ ${bombCash.toLocaleString()}`;
      const buyItems = [
        { kind: 'armor', id: 'full_armor', name: '🛡️ 满额战术护甲补满', cost: 600, desc: '立即补满护盾与生命' },
        { kind: 'util',  id: 'util_pack',  name: '💣 全套战术道具包',   cost: 450, desc: '手雷/闪光/烟雾各 +1' },
        ...Object.values(GameData.WEAPONS || {}).map(w => ({
          kind: 'weapon', id: w.id, name: `🔫 ${w.name}`, cost: Math.max(900, Math.min(3400, Math.round((w.price || 8000) * 0.14))), desc: `伤害 ${w.damage} · 射速 ${w.rpm}`
        }))
      ];
      if (grid) {
        grid.innerHTML = buyItems.map(it => `
          <button data-bb-kind="${it.kind}" data-bb-id="${it.id}" data-bb-cost="${it.cost}" style="padding:8px;border-radius:7px;background:rgba(12,24,42,0.92);border:1px solid ${bombCash >= it.cost ? 'rgba(44,244,255,0.45)' : 'rgba(255,255,255,0.12)'};color:#fff;text-align:left;cursor:pointer;opacity:${bombCash >= it.cost ? 1 : 0.5};">
            <div style="font-size:12px;font-weight:800;">${it.name}</div>
            <div style="font-size:10px;color:#8cb2d8;margin:2px 0;">${it.desc}</div>
            <div style="font-size:11.5px;font-weight:900;color:#ffd038;">⚡ ${it.cost}</div>
          </button>`).join('');
        grid.querySelectorAll('button[data-bb-kind]').forEach(btn => {
          btn.addEventListener('click', () => {
            const cost = parseInt(btn.dataset.bbCost, 10);
            if (bombCash < cost) return showToast('⚡ 本回合算力不足！');
            bombCash -= cost;
            const kind = btn.dataset.bbKind, id = btn.dataset.bbId;
            if (kind === 'armor') {
              player.hp = player.maxHp; player.armor = player.maxArmor;
              showToast('🛡️ 已补满护甲与生命！');
            } else if (kind === 'util') {
              player.fragCount = (player.fragCount || 0) + 1;
              player.flashCount = (player.flashCount || 0) + 1;
              player.smokeCount = (player.smokeCount || 0) + 1;
              showToast('💣 已购入全套手雷/闪光/烟雾！');
            } else if (kind === 'weapon' && GameData.WEAPONS[id]) {
              const s = GameStorage.get();
              const wMods = (s.weaponMods && s.weaponMods[id]) || { optic: 'red_dot', muzzle: 'none', grip: 'none', mag: 'none' };
              const skId = (s.weaponSkins && s.weaponSkins[id]) || 'default';
              const wCfg = GameData.getModifiedWeapon(id, wMods);
              cancelReload();
              player.weaponId = id; player.weaponCfg = wCfg; player.activeSkinId = skId;
              player.mag = wCfg.magSize; player.reserve = wCfg.reserve; player.slot = 1;
              const next = GameModels.createWeaponModel(id, skId, wMods);
              next.position.set(0.22, -0.34, -0.44);
              setFirstPersonGun(next, id);
              if (katanaMesh) katanaMesh.visible = false;
              syncGunReactiveStage(false);
              showToast(`🔫 回合商店已购买【${wCfg.name}】！`);
            }
            GameAudio.uiClick();
            updateHudStatic();
            renderAnomalyAndEconomyPill();
            modal.classList.add('hidden');
            requestLock();
          });
        });
      }
      const closeB = document.getElementById('btn-bomb-buy-close');
      if (closeB) closeB.onclick = () => { modal.classList.add('hidden'); requestLock(); };
    }
  }

  // ==================== REACTIVE WEAPON EVOLUTION & TIERED SKIN KILL FINISHERS ====================
  const REACTIVE_STAGE_META = [
    { name: '标准态', color: '#8ea8cc' },
    { name: '能量充能', color: '#2cf4ff' },
    { name: '脉冲过载', color: '#c066ff' },
    { name: '裂隙共鸣', color: '#ffd038' },
    { name: '星蚀觉醒 MAX', color: '#ff2a6d' }
  ];

  function getReactiveStage(kills) {
    if (kills >= 8) return 4;
    if (kills >= 6) return 3;
    if (kills >= 4) return 2;
    if (kills >= 2) return 1;
    return 0;
  }

  // ==================== 槍械皮膚實戰特效驅動（零 GC：純 for 迴圈、不建立新物件） ====================
  // 約定結構：{ rings, orbiters, emissiveMaps, chargeMats, auraMeshes }（各欄位皆可缺省）
  function animateGunSkinFx(fx, dt, tNow, rStage) {
    // 脈衝衰減與換彈完成偵測放在最前，即使當前皮膚無特效節點也要正確歸零
    const reloading = !!player.reloading;
    if (gunSkinWasReloading && !reloading && player.mag > 0) gunSkinFirePulse = Math.max(gunSkinFirePulse, 1.25);
    gunSkinWasReloading = reloading;
    const fire = gunSkinFirePulse;
    const evolve = gunSkinEvolvePulse;
    gunSkinFirePulse = Math.max(0, gunSkinFirePulse - dt * 7.5);
    gunSkinEvolvePulse = Math.max(0, gunSkinEvolvePulse - dt * 0.9);
    if (!fx) return;
    const charge = reloading
      ? Math.max(0, Math.min(1, 1 - player.reloadTimer / Math.max(0.1, player.reloadTotal || 0.1)))
      : 0;
    const boost = 1 + rStage * 0.3 + fire * 1.6 + charge * 1.2 + evolve * 2.2;

    const maps = fx.emissiveMaps;
    if (maps && maps.length) {
      const sp = (0.35 + rStage * 0.15) * (1 + fire * 2 + charge * 3);
      for (let i = 0; i < maps.length; i++) {
        const t = maps[i];
        if (t && t.offset) t.offset.x = (t.offset.x + dt * sp) % 1;
      }
    }
    const rings = fx.rings;
    if (rings && rings.length) {
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        if (!r) continue;
        const m = r.isObject3D ? r : r.mesh;
        if (!m) continue;
        const spd = (r.isObject3D ? 1.6 : (r.speed || 1.6)) * boost;
        const ax = r.isObject3D ? 'z' : (r.axis || 'z');
        m.rotation[ax] += dt * spd * (i % 2 ? -1 : 1);
      }
    }
    const orb = fx.orbiters;
    if (orb && orb.length) {
      for (let i = 0; i < orb.length; i++) {
        const o = orb[i];
        if (!o) continue;
        const m = o.isObject3D ? o : o.mesh;
        if (!m) continue;
        if (o.isObject3D) {
          // 單純網格：以原位做呼吸式上下浮動與自轉
          if (m.userData._baseY === undefined) m.userData._baseY = m.position.y;
          m.position.y = m.userData._baseY + Math.sin(tNow * 3 + i) * 0.006 * boost;
          m.rotation.y += dt * 2.4 * boost;
        } else {
          const a = (o.phase || i * 1.3) + tNow * (o.spd || 2.2) * (1 + rStage * 0.25 + fire * 1.5);
          const rad = (o.rad || 0.04) * (1 + fire * 0.25 + evolve * 0.4);
          m.position.x = Math.cos(a) * rad;
          m.position.y = (o.baseY || 0.02) + Math.sin(a) * rad * 0.8;
          if (o.baseZ !== undefined) m.position.z = o.baseZ + Math.sin(a * 0.7) * 0.025;
          if (m.userData._bs === undefined) m.userData._bs = m.scale.x || 1;
          const s = m.userData._bs * (1 + Math.sin(tNow * 6 + i) * 0.18 + fire * 0.4);
          m.scale.set(s, s, s);
        }
      }
    }
    const mats = fx.chargeMats;
    if (mats && mats.length) {
      const glow = 0.85 + 0.15 * Math.sin(tNow * (4 + rStage)) + fire * 1.4 + charge * 1.8 + evolve * 2.5;
      for (let i = 0; i < mats.length; i++) {
        const mt = mats[i];
        if (!mt) continue;
        const ud = mt.userData || (mt.userData = {});
        if (mt.emissiveIntensity !== undefined && mt.emissive) {
          if (ud._baseEI === undefined) ud._baseEI = mt.emissiveIntensity || 1;
          mt.emissiveIntensity = ud._baseEI * glow;
        } else if (mt.transparent) {
          if (ud._baseOp === undefined) ud._baseOp = mt.opacity;
          mt.opacity = Math.min(1, ud._baseOp * glow);
        }
      }
    }
    const aura = fx.auraMeshes;
    if (aura && aura.length) {
      for (let i = 0; i < aura.length; i++) {
        const m = aura[i];
        if (!m || !m.material) continue;
        const ud = m.userData;
        if (ud._baseOp === undefined) ud._baseOp = m.material.opacity != null ? m.material.opacity : 0.4;
        m.material.opacity = Math.min(0.95, ud._baseOp * (0.7 + 0.3 * Math.sin(tNow * 3.2 + i) + fire * 0.9 + charge * 1.1 + evolve * 1.5));
        if (ud._bs === undefined) ud._bs = m.scale.x || 1;
        const s = ud._bs * (1 + 0.04 * Math.sin(tNow * 2.4 + i) + evolve * 0.25 + charge * 0.12);
        m.scale.set(s, s, s);
      }
    }
  }

  function syncGunReactiveStage(announce = false) {
    const newStage = getReactiveStage(player.kills || 0);
    const prevStage = reactiveKillStage;
    reactiveKillStage = newStage;
    const eqSkin = player.weaponId
      ? GameData.SKINS[player.activeSkinId || (GameStorage.get().weaponSkins && GameStorage.get().weaponSkins[player.weaponId]) || 'default']
      : null;
    if (gunMesh && GameModels.applyWeaponReactiveStage) {
      GameModels.applyWeaponReactiveStage(gunMesh, newStage, eqSkin);
    }
    if (newStage > prevStage) gunSkinEvolvePulse = 1;
    if (announce && newStage > prevStage) {
      const meta = REACTIVE_STAGE_META[newStage] || REACTIVE_STAGE_META[1];
      if (GameAudio.weaponEvolve) GameAudio.weaponEvolve(newStage);
      showToast(`⚡ 武器进化 Lv.${newStage}【${meta.name}】· 击杀 ${player.kills} 人，枪身特效全面升级！`);
    }
  }

  const SKIN_TIER_RANK = { green: 1, blue: 2, purple: 3, gold: 4, red: 5 };

  // 槍械特效階級：取枪皮品质与枪械本身价位的较高者
  function getGunTierRank() {
    const w = player.weaponCfg;
    const skinId = player.activeSkinId || (w && (GameStorage.get().weaponSkins || {})[w.id]) || 'default';
    const sk = (GameData.SKINS && GameData.SKINS[skinId]) || null;
    const priceRank = w && w.price >= 20000 ? 3 : 1;
    return { rank: Math.max((sk && SKIN_TIER_RANK[sk.tier]) || 1, priceRank), skin: sk };
  }

  function updateGunTierFx(dt, tNow) {
    const ud = gunMesh.userData;
    if (ud.tierFx === undefined) {
      const { rank, skin } = getGunTierRank();
      ud.tierRank = rank;
      ud.tierFx = (window.GameCombatFX && GameCombatFX.buildGunTierFx)
        ? GameCombatFX.buildGunTierFx(THREE, gunMesh, {
          rank,
          color: (skin && (skin.emissive || skin.accent)) || 0xc066ff,
          accent: rank >= 5 ? 0xffd038 : (rank >= 4 ? 0xfff0b0 : 0x2cf4ff),
          lite: !!mobileMode
        })
        : null;
    }
    if (ud.tierFx) ud.tierFx.update(dt, tNow, gunSkinFirePulse, gunInspectAnim > 0, gunSkinEvolvePulse, !!player.ads);
  }

  // 高阶枪械开火附加弹道光环与命中爆点（沿用共享几何与 activeExplosions 生命周期）
  function spawnTierShotFx(from, to, colorHex, rank) {
    if (rank < 4 || !scene || activeExplosions.length >= (mobileMode ? 12 : 26)) return;
    const vfx = getSharedVfx();
    const col = rank >= 5 ? 0xffd038 : colorHex;
    const add = (geo, pos, size, grow, life, look) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.userData.sharedGeo = true;
      m.scale.setScalar(size);
      m.position.copy(pos);
      if (look) m.lookAt(look);
      scene.add(m);
      activeExplosions.push({ mesh: m, life, maxLife: life, baseScale: size, maxScale: grow });
    };
    const len = from.distanceTo(to);
    const rings = mobileMode ? 1 : rank - 2;
    for (let i = 1; i <= rings; i++) {
      _tierFxPos.lerpVectors(from, to, Math.min(0.9, (i * 2.2) / Math.max(1, len)));
      add(vfx.ringGeo, _tierFxPos, 0.05, 2.4, 0.1 + i * 0.04, to);
    }
    add(vfx.octaGeo, to, rank >= 5 ? 0.16 : 0.12, 2.2, 0.2);
  }
  const _tierFxPos = new THREE.Vector3();
  function getEquippedWalkerSkin() {
    const save = (typeof GameStorage !== 'undefined' && GameStorage.get) ? GameStorage.get() : {};
    const curOp = save.equippedOperator || 'phantom';
    const opSkId = (save.operatorSkinsByWalker && save.operatorSkinsByWalker[curOp]) || save.equippedOperatorSkin || 'op_default';
    return (GameData.OPERATOR_SKINS && GameData.OPERATOR_SKINS[opSkId])
      || (GameData.OPERATOR_SKINS && GameData.OPERATOR_SKINS.op_default)
      || { name: '断层制式战服', tier: 'green', accent: 0x2cf4ff, accentHex: '#2cf4ff' };
  }

  // 10 Distinct Per-Weapon Signature Kill Finishers (combined with Skin Rarity Tier!)
  const GUN_KILL_STYLES = {
    ak47:        { col: 0xff7b1c, col2: 0xffd038, shape: 'lava_x' },      // 熔岩裂地交叉爆裂
    m4a1:        { col: 0x2cf4ff, col2: 0xffffff, shape: 'pulse_beam' },  // 苍穹双环脉冲光柱
    scar:        { col: 0xffc824, col2: 0xfff0a0, shape: 'gold_core' },   // 黄金重力十二面体塌缩
    mp5:         { col: 0xb058ff, col2: 0x38e8ff, shape: 'volt_helix' },  // 紫电雷链双环漩涡
    vector:      { col: 0x18ffa8, col2: 0x80ffdb, shape: 'voxel_diss' },  // 翡翠赛博数据方块解体
    p90:         { col: 0x48d6ff, col2: 0xd8f8ff, shape: 'ice_prism' },   // 冰晶六角棱柱碎裂
    m249:        { col: 0xff5a1f, col2: 0xffb830, shape: 'fire_pillar' }, // 泰坦烈焰火柱
    m870:        { col: 0xff4518, col2: 0xffcc44, shape: 'blast_rings' }, // 裂空双重同心冲击环
    m24:         { col: 0x60e8ff, col2: 0xffffff, shape: 'orbital_ray' }, // 星穹磁轨天降光柱
    revolver357: { col: 0xff2a55, col2: 0xffd038, shape: 'supernova' },   // 裁决红金超新星星爆
    frostlance:  { col: 0x9fe8ff, col2: 0xffffff, shape: 'ice_prism' },   // 霜棱冰晶贯穿
    stormmaw:    { col: 0xc6ff3d, col2: 0x38e8ff, shape: 'volt_helix' },  // 雷殛电弧缠卷
    starfall:    { col: 0xff8ad8, col2: 0xffe08a, shape: 'supernova' },   // 星坠流星爆散
    sunwheel:    { col: 0xffb020, col2: 0xff5a1f, shape: 'fire_pillar' }, // 曜轮日冕火柱
    stygian:     { col: 0x8a5cff, col2: 0x38e8ff, shape: 'orbital_ray' }  // 冥河暗紫光柱
  };

  // ==================== 機器人死亡演出：受擊後仰倒地 → 沉入地面消散（只動整體變換，不改材質、不釋放共用幾何） ====================
  const _deathQ = new THREE.Quaternion();
  function startBotDeathAnim(bot, isHead, byPlayer) {
    if (!bot || !bot.mesh) return;
    if (bot.deathAnim) finishBotDeathAnim(bot);
    const m = bot.mesh;
    let dx = bot.pos.x - player.pos.x, dz = bot.pos.z - player.pos.z;
    if (!byPlayer || (dx * dx + dz * dz) < 0.01) { const a = Math.random() * Math.PI * 2; dx = Math.cos(a); dz = Math.sin(a); }
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    const quick = !!bot.isTargetDummy;
    bot.deathAnim = {
      t: 0,
      fall: quick ? 0.24 : 0.36,
      dur: quick ? 0.52 : 0.90,
      axis: new THREE.Vector3(dz, 0, -dx), // 繞此軸轉正角度 → 身體朝「遠離擊殺者」方向倒下
      dirX: dx, dirZ: dz,
      tilt: (isHead ? 1.45 : 1.34) + Math.random() * 0.1,
      slide: isHead ? 0.75 : 0.5,
      baseQ: m.quaternion.clone(),
      baseScale: m.scale.clone(),
      x0: m.position.x, y0: m.position.y, z0: m.position.z
    };
    const bg = bot.hpBgMesh || bot._hpBarBg || m.getObjectByName('hpBarBg');
    if (bg) bg.visible = false;
    m.visible = true;
  }
  function updateBotDeathAnim(bot, dt) {
    const d = bot.deathAnim, m = bot.mesh;
    if (!m) { bot.deathAnim = null; return; }
    d.t += dt;
    const f = Math.min(1, d.t / d.fall);
    const e = 1 - Math.pow(1 - f, 3);
    const settle = f >= 1 ? Math.sin(Math.min(1, (d.t - d.fall) / 0.16) * Math.PI) * 0.07 : 0;
    _deathQ.setFromAxisAngle(d.axis, d.tilt * e - settle);
    m.quaternion.copy(_deathQ).multiply(d.baseQ);
    const sinkStart = d.fall + 0.16;
    const s = d.t <= sinkStart ? 0 : Math.min(1, (d.t - sinkStart) / Math.max(0.05, d.dur - sinkStart));
    m.position.set(d.x0 + d.dirX * d.slide * e, d.y0 - s * s * 0.95, d.z0 + d.dirZ * d.slide * e);
    const k = 1 - s * 0.3;
    m.scale.set(d.baseScale.x * k, d.baseScale.y * k, d.baseScale.z * k);
    if (d.t >= d.dur) finishBotDeathAnim(bot);
  }
  function finishBotDeathAnim(bot) {
    const d = bot.deathAnim, m = bot.mesh;
    bot.deathAnim = null;
    if (!d || !m) return;
    m.visible = false;
    m.quaternion.copy(d.baseQ);
    m.scale.copy(d.baseScale);
    m.position.set(d.x0, d.y0, d.z0);
  }

  // ==================== 擊殺終結特效 v3：羽化柔光紋理＋星芒瞬爆＋流光衝擊環＋方向性曳光火花＋數位解體 ====================
  // 幾何與柔光紋理皆全程單例共用（sharedGeo / sharedTex），不留硬邊柱體、不遮擋準星與頂部 HUD
  let _finGeo = null;
  let _finTex = null;
  function getFinisherTextures() {
    if (_finTex) return _finTex;
    const mkTex = (w, h, draw) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      t.userData = { sharedTex: true };
      return t;
    };
    const glow = mkTex(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0.0, 'rgba(255,255,255,1)');
      g.addColorStop(0.18, 'rgba(255,255,255,0.82)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.24)');
      g.addColorStop(0.78, 'rgba(255,255,255,0.04)');
      g.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const ring = mkTex(256, 256, (ctx, w, h) => {
      const r = w / 2;
      const g = ctx.createRadialGradient(r, r, r * 0.42, r, r, r);
      g.addColorStop(0.0, 'rgba(255,255,255,0)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.06)');
      g.addColorStop(0.80, 'rgba(255,255,255,0.48)');
      g.addColorStop(0.89, 'rgba(255,255,255,1.0)');
      g.addColorStop(0.95, 'rgba(255,255,255,0.35)');
      g.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a0 = i * Math.PI / 2 + 0.18;
        ctx.beginPath();
        ctx.arc(r, r, r * 0.89, a0, a0 + 0.36);
        ctx.stroke();
      }
    });
    const veil = mkTex(128, 256, (ctx, w, h) => {
      const gx = ctx.createLinearGradient(0, 0, w, 0);
      gx.addColorStop(0.0, 'rgba(255,255,255,0)');
      gx.addColorStop(0.32, 'rgba(255,255,255,0.22)');
      gx.addColorStop(0.50, 'rgba(255,255,255,0.92)');
      gx.addColorStop(0.68, 'rgba(255,255,255,0.22)');
      gx.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = gx;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'destination-in';
      const gy = ctx.createLinearGradient(0, h, 0, 0);
      gy.addColorStop(0.0, 'rgba(255,255,255,0)');
      gy.addColorStop(0.14, 'rgba(255,255,255,0.85)');
      gy.addColorStop(0.45, 'rgba(255,255,255,0.55)');
      gy.addColorStop(0.82, 'rgba(255,255,255,0.12)');
      gy.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = gy;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    });
    const star = mkTex(128, 128, (ctx, w, h) => {
      const c = w / 2;
      const g = ctx.createRadialGradient(c, c, 0, c, c, c * 0.42);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (const ang of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate(ang);
        const len = (ang === 0 || ang === Math.PI / 2) ? c * 0.96 : c * 0.56;
        const thick = (ang === 0 || ang === Math.PI / 2) ? 3.2 : 1.8;
        const lg = ctx.createLinearGradient(-len, 0, len, 0);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.5, 'rgba(255,255,255,0.95)');
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(-len, -thick / 2, len * 2, thick);
        ctx.restore();
      }
    });
    _finTex = { glow, ring, veil, star };
    return _finTex;
  }

  function getFinisherGeo() {
    if (_finGeo) return _finGeo;
    const flatRing = new THREE.PlaneGeometry(2, 2);
    flatRing.rotateX(-Math.PI / 2);
    const veilQuad = new THREE.PlaneGeometry(1, 1);
    veilQuad.translate(0, 0.5, 0);
    const spark = new THREE.BoxGeometry(1, 1, 1);
    spark.translate(0, 0, -0.5); // 尾端在原點、往 -Z 拖尾，lookAt 速度方向即可形成細長曳光火花
    _finGeo = {
      flatRing,
      veilQuad,
      spark,
      bit: new THREE.BoxGeometry(1, 1, 1),
      prism: new THREE.OctahedronGeometry(1, 0)
    };
    return _finGeo;
  }
  const _finTmpV = new THREE.Vector3();

  function spawnSkinKillFinisher(pos, skin, isHead, rStage = 0, weaponId = '') {
    if (!scene || !pos) return;
    if (activeFinishers.length >= 6) {
      const oldest = activeFinishers.shift();
      if (oldest) {
        if (oldest.grp) scene.remove(oldest.grp);
        if (oldest.mats) oldest.mats.forEach(m => m && m.dispose && m.dispose());
      }
    }
    // 枪械外观：专属终结特效（近战/刀皮沿用下方旧分流）
    if (skin && GameData.SKINS[skin.id] === skin && window.GameCombatFX && GameCombatFX.buildSkinKill) {
      const kfx = GameData.getSkinEffect(skin.id).kill;
      const kx = pos.x - player.pos.x, kz = pos.z - player.pos.z;
      const built = GameCombatFX.buildSkinKill(THREE, kfx, {
        isHead, lite: !!mobileMode, scale: Math.hypot(kx, kz) < 3 ? 0.6 : 1
      });
      built.grp.position.set(pos.x, Math.max(0.02, pos.y || 0), pos.z);
      built.grp.rotation.y = Math.atan2(-kx, -kz); // 局部 +Z 朝向玩家
      scene.add(built.grp);
      activeFinishers.push({ grp: built.grp, mats: built.mats, tier: skin.tier || 'green', skinId: skin.id, killType: kfx.type,
        life: kfx.life, maxLife: kfx.life, t: 0, update: built.update });
      if (GameAudio.playLayers) GameAudio.playLayers(kfx.sound);
      return;
    }
    const G = getFinisherGeo();
    const T = getFinisherTextures();
    const wepSk = skin || { tier: 'green', emissive: 0x38d986, accent: 0x2cf4ff };
    const opSk = getEquippedWalkerSkin();
    const wepRank = SKIN_TIER_RANK[wepSk.tier] || 1;
    const opRank = SKIN_TIER_RANK[opSk.tier] || 1;
    const gunStyle = GUN_KILL_STYLES[weaponId || player.weaponId] || null;
    const useWalkerVisual = opRank >= wepRank && opRank >= 3;
    const tier = useWalkerVisual ? (opSk.tier || 'green') : (wepSk.tier || 'green');
    const rank = SKIN_TIER_RANK[tier] || 1;
    const col1 = (gunStyle && tier === 'green')
      ? gunStyle.col
      : (useWalkerVisual ? (opSk.accent || wepSk.emissive || 0x2cf4ff) : (wepSk.emissive || (gunStyle ? gunStyle.col : 0x2cf4ff)));
    let col2 = gunStyle ? gunStyle.col2 : (tier === 'red' ? 0xffd038 : (tier === 'gold' ? 0xfff3c4 : 0xe8fdff));
    if (isHead) col2 = 0xffd84a; // 爆頭：金白高光火花與星芒
    const boost = 1 + Math.min(0.32, (rStage || 0) * 0.08) + (opRank >= 4 ? 0.08 : 0);
    const lite = !!mobileMode;

    const mkMeshMat = (color, peak, map = null) => {
      const m = new THREE.MeshBasicMaterial({
        color, map, transparent: true, opacity: peak,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
      });
      m.userData.peak = peak;
      return m;
    };
    const mkSpriteMat = (color, peak, map) => {
      const m = new THREE.SpriteMaterial({
        color, map, transparent: true, opacity: peak,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      });
      m.userData.peak = peak;
      return m;
    };

    const matCore = mkSpriteMat(isHead ? 0xfff5c8 : 0xffffff, 0.95, T.glow);
    const matStar = mkSpriteMat(isHead ? 0xffdf66 : col2, isHead ? 1.0 : 0.78, T.star);
    const matRing = mkMeshMat(col1, 0.85, T.ring);
    const matSpark = mkMeshMat(col2, 0.95);
    const mats = [matCore, matStar, matRing, matSpark];

    let matVeil = null;
    if (rank >= 3 || (gunStyle && /orbital_ray|fire_pillar/.test(gunStyle.shape))) {
      // 柔和四邊羽化能量流光幕（絕不疊成實心刺眼大圓柱）
      matVeil = mkMeshMat(col1, rank >= 5 ? 0.42 : (rank >= 4 ? 0.34 : 0.24), T.veil);
      mats.push(matVeil);
    }

    const life = [0, 0.78, 0.88, 1.02, 1.18, 1.38][rank] || 0.8;
    const grp = new THREE.Group();
    const baseY = Math.max(0.02, pos.y || 0);
    grp.position.set(pos.x, baseY, pos.z);
    let dx = pos.x - player.pos.x, dz = pos.z - player.pos.z;
    const dl = Math.hypot(dx, dz);
    if (dl < 0.01) { dx = 0; dz = 1; } else { dx /= dl; dz /= dl; }
    const hitY = isHead ? 1.62 : 1.12;

    const fx = { grp, mats, tier, life, maxLife: life, t: 0, parts: [], matCurves: [] };
    const add = (mesh, part) => { grp.add(mesh); part.mesh = mesh; fx.parts.push(part); return mesh; };

    fx.matCurves.push({ mat: matCore, start: 0.02, dur: 0.24, pow: 1.8 });
    fx.matCurves.push({ mat: matStar, start: 0.04, dur: isHead ? 0.34 : 0.22, pow: 1.5 });
    fx.matCurves.push({ mat: matRing, start: 0.06, dur: life * 0.82, pow: 1.4 });
    fx.matCurves.push({ mat: matSpark, start: life * 0.32, dur: life * 0.68, pow: 1.15 });
    if (matVeil) fx.matCurves.push({ mat: matVeil, start: 0.10, dur: Math.min(0.68, life * 0.58), pow: 1.35 });

    // 1. 柔光核心瞬爆＋銳利星芒閃裂（無硬邊球殼、不擋準星）
    const core = new THREE.Sprite(matCore);
    core.position.set(0, hitY, 0);
    add(core, { kind: 'grow', s0: 0.22 * boost, s1: (isHead ? 1.55 : 1.15) * boost, dur: 0.22 });

    const star = new THREE.Sprite(matStar);
    star.position.set(0, hitY, 0);
    add(star, { kind: 'grow', s0: 0.18 * boost, s1: (isHead ? 1.85 : 1.1) * boost, dur: isHead ? 0.30 : 0.20 });

    // 2. 地面賽博衝擊波光環（羽化科技光環＋慢旋刻度）
    const ring = new THREE.Mesh(G.flatRing, matRing);
    ring.position.y = 0.06;
    add(ring, { kind: 'grow', s0: 0.28, s1: (1.55 + rank * 0.42) * boost, dur: life * 0.72, spinY: 1.2 });
    if (rank >= 3 || isHead || (gunStyle && /blast_rings|volt_helix|lava_x|ice_prism/.test(gunStyle.shape))) {
      const ring2 = new THREE.Mesh(G.flatRing, matRing);
      ring2.position.y = 0.08;
      ring2.rotation.y = Math.PI / 4;
      add(ring2, { kind: 'grow', s0: 0.18, s1: (1.1 + rank * 0.32) * boost, dur: life * 0.78, delay: 0.09, spinY: -1.6 });
    }

    // 3. 貼身全息掃描解體環（由腳底輕掃而上，收束於胸口高度）
    const scan = new THREE.Mesh(G.flatRing, matRing);
    scan.position.y = 0.12;
    add(scan, { kind: 'scan', y0: 0.12, y1: 1.95, r0: 0.72, r1: 0.28, dur: 0.52, delay: 0.05 });

    // 4. 方向性高速曳光火花（沿射擊動量噴射＋地面輕微彈跳）
    const sparkN = Math.round(([0, 9, 11, 13, 15, 18][rank] || 9) * (isHead ? 1.3 : 1) * (lite ? 0.55 : 1));
    const voxelStyle = gunStyle && gunStyle.shape === 'voxel_diss';
    const prismStyle = gunStyle && gunStyle.shape === 'ice_prism';
    for (let i = 0; i < sparkN; i++) {
      const geo = voxelStyle ? G.bit : (prismStyle ? G.prism : G.spark);
      const sp = new THREE.Mesh(geo, matSpark);
      sp.position.set(0, hitY, 0);
      const spread = 1.05;
      const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * spread * 2;
      const spd = (3.8 + Math.random() * 5.8) * boost;
      const up = (isHead ? 2.6 : 1.3) + Math.random() * 3.4;
      add(sp, {
        kind: voxelStyle || prismStyle ? 'chunk' : 'spark',
        vx: Math.cos(a) * spd, vy: up, vz: Math.sin(a) * spd,
        w: (voxelStyle ? 0.085 : (prismStyle ? 0.068 : 0.018)) * boost,
        len: 0.38 * boost,
        g: voxelStyle ? 2.6 : 11.5,
        drag: 2.3
      });
    }

    // 5. 全息數位解體方塊粒子（隨倒地身軀飄散升空）
    const bitN = Math.round(([0, 7, 9, 11, 14, 18][rank] || 7) * (lite ? 0.5 : 1));
    for (let i = 0; i < bitN; i++) {
      const b = new THREE.Mesh(G.bit, i % 3 === 0 ? matRing : matSpark);
      const ang = Math.random() * Math.PI * 2, rr = 0.14 + Math.random() * 0.48;
      b.position.set(Math.cos(ang) * rr, 0.18 + Math.random() * 1.5, Math.sin(ang) * rr);
      const s = (0.032 + Math.random() * 0.044) * boost;
      b.scale.setScalar(s);
      add(b, { kind: 'bit', vy: 0.85 + Math.random() * 1.35, drift: (Math.random() - 0.5) * 0.65, s, delay: 0.06 + Math.random() * 0.34, spin: 4 + Math.random() * 4.5 });
    }

    // 6. 紫階以上 / 光束系槍：交叉柔光能量羽幕（限高 2.4~4.6m、上下左右全羽化，絕不捅穿頂部 HUD）
    if (matVeil) {
      const veilH = ([0, 2.4, 2.6, 3.0, 3.8, 4.6][rank] || 2.8) * boost;
      const veilW = ([0, 0.9, 1.0, 1.25, 1.5, 1.85][rank] || 1.1) * boost;
      const planes = lite ? 2 : 3;
      for (let p = 0; p < planes; p++) {
        const vMesh = new THREE.Mesh(G.veilQuad, matVeil);
        vMesh.rotation.y = (p / planes) * Math.PI;
        vMesh.scale.set(veilW, 0.01, 1);
        add(vMesh, { kind: 'veil', h: veilH, w: veilW, rise: 0.14, spinY: (p % 2 ? -0.9 : 0.9) });
      }
    }

    // 7. 金階以上：螺旋上升菱晶星點；紅階加雙層傾斜反旋科技星環
    if (rank >= 4) {
      const orbN = lite ? 4 : (rank >= 5 ? 8 : 6);
      for (let i = 0; i < orbN; i++) {
        const o = new THREE.Mesh(G.prism, i % 2 ? matRing : matSpark);
        o.scale.setScalar(0.055 * boost);
        add(o, { kind: 'orbit', a0: (i / orbN) * Math.PI * 2, r0: 0.95 * boost, r1: 0.18, y0: 0.2, y1: 2.5 + (rank - 4) * 0.6, spin: 5.2, dur: life * 0.88 });
      }
    }
    if (rank >= 5) {
      for (let k = 0; k < 2; k++) {
        const orb = new THREE.Mesh(G.flatRing, matRing);
        orb.position.y = 1.35;
        orb.rotation.set(k ? -0.58 : 0.58, 0, k ? 0.36 : -0.36);
        add(orb, { kind: 'grow', s0: 0.38, s1: 1.28 * boost, dur: life * 0.78, spinY: k ? -2.8 : 2.8 });
      }
    }

    grp.traverse(ch => { if (ch.isMesh) ch.userData.sharedGeo = true; });
    for (let i = 0; i < fx.parts.length; i++) {
      const pt = fx.parts[i];
      if (pt.delay) pt.mesh.visible = false;
      if (pt.kind === 'grow') pt.mesh.scale.setScalar(pt.s0);
    }
    scene.add(grp);
    activeFinishers.push(fx);
    if (GameAudio.skinFinisher) GameAudio.skinFinisher(tier);
  }

  function updateKillFinishers(dt) {
    for (let i = activeFinishers.length - 1; i >= 0; i--) {
      const fin = activeFinishers[i];
      fin.life -= dt;
      fin.t = (fin.t || 0) + dt;
      const t = fin.t;
      if (fin.update) fin.update(t);
      if (fin.parts) {
        for (let j = 0; j < fin.parts.length; j++) {
          const pt = fin.parts[j], m = pt.mesh;
          const lt = t - (pt.delay || 0);
          if (lt < 0) continue;
          if (!m.visible) m.visible = true;
          switch (pt.kind) {
            case 'grow': {
              const f = Math.min(1, lt / pt.dur), e = 1 - Math.pow(1 - f, 3);
              m.scale.setScalar(pt.s0 + (pt.s1 - pt.s0) * e);
              if (pt.spinY) m.rotation.y += dt * pt.spinY;
              break;
            }
            case 'scan': {
              const f = Math.min(1, lt / pt.dur), e = 1 - Math.pow(1 - f, 2);
              m.position.y = pt.y0 + (pt.y1 - pt.y0) * e;
              const r = pt.r0 + (pt.r1 - pt.r0) * e;
              m.scale.set(r, 1, r);
              if (f >= 1) m.visible = false;
              break;
            }
            case 'spark':
            case 'chunk': {
              const k = Math.max(0, 1 - pt.drag * dt);
              pt.vx *= k; pt.vz *= k; pt.vy = pt.vy * k - pt.g * dt;
              m.position.x += pt.vx * dt; m.position.y += pt.vy * dt; m.position.z += pt.vz * dt;
              if (m.position.y < 0.03) { m.position.y = 0.03; pt.vy = Math.abs(pt.vy) * 0.25; pt.vx *= 0.5; pt.vz *= 0.5; }
              if (pt.kind === 'spark') {
                const sp = Math.hypot(pt.vx, pt.vy, pt.vz);
                _finTmpV.set(m.position.x + pt.vx, m.position.y + pt.vy, m.position.z + pt.vz);
                m.lookAt(_finTmpV.add(fin.grp.position));
                m.scale.set(pt.w, pt.w, Math.max(0.04, pt.len * Math.min(1.4, sp / 6)));
              } else {
                m.scale.setScalar(pt.w * Math.max(0.2, 1 - lt / fin.maxLife));
                m.rotation.x += dt * 6; m.rotation.y += dt * 7;
              }
              break;
            }
            case 'bit': {
              m.position.y += pt.vy * dt;
              m.position.x += pt.drift * dt;
              m.rotation.y += dt * pt.spin;
              m.scale.setScalar(pt.s * Math.max(0.1, 1 - lt / Math.max(0.2, fin.maxLife - pt.delay)));
              break;
            }
            case 'veil': {
              const up = Math.min(1, lt / pt.rise);
              const shrink = Math.max(0.18, 1 - Math.max(0, lt - pt.rise) / 0.58);
              m.scale.set(pt.w * shrink, pt.h * (1 - Math.pow(1 - up, 3)), 1);
              if (pt.spinY) m.rotation.y += dt * pt.spinY;
              break;
            }
            case 'orbit': {
              const f = Math.min(1, lt / pt.dur), e = 1 - Math.pow(1 - f, 2);
              const a = pt.a0 + lt * pt.spin, r = pt.r0 + (pt.r1 - pt.r0) * e;
              m.position.set(Math.cos(a) * r, pt.y0 + (pt.y1 - pt.y0) * e, Math.sin(a) * r);
              m.rotation.y += dt * 6;
              break;
            }
          }
        }
      }
      if (fin.matCurves) {
        for (let j = 0; j < fin.matCurves.length; j++) {
          const c = fin.matCurves[j];
          const f = t <= c.start ? 0 : Math.min(1, (t - c.start) / Math.max(0.01, c.dur));
          c.mat.opacity = (c.mat.userData.peak || 1) * Math.pow(1 - f, c.pow);
        }
      }
      if (fin.life <= 0) {
        scene.remove(fin.grp);
        if (fin.mats) fin.mats.forEach(m => m && m.dispose && m.dispose());
        activeFinishers.splice(i, 1);
      }
    }
  }

  // ==================== 10 DISTINCT PER-GUN TRACER & MUZZLE/IMPACT VFX ====================
  const GUN_VFX_PROFILES = {
    ak47:        { col: 0xff9436, r: 0.011, life: 0.10, shape: 'ember',   impact: 'cross' },
    m4a1:        { col: 0x38e8ff, r: 0.008, life: 0.09, shape: 'needle',  impact: 'diamond' },
    scar:        { col: 0xffd038, r: 0.014, life: 0.11, shape: 'slug',    impact: 'ring' },
    mp5:         { col: 0xb068ff, r: 0.008, life: 0.08, shape: 'pulse',   impact: 'dot' },
    vector:      { col: 0x18ffa8, r: 0.006, life: 0.07, shape: 'twin',    impact: 'dot' },
    p90:         { col: 0x4ad8ff, r: 0.009, life: 0.085,shape: 'ribbon',  impact: 'hex' },
    m249:        { col: 0xff6e2e, r: 0.013, life: 0.105,shape: 'heavy',   impact: 'burst' },
    m870:        { col: 0xff5a22, r: 0.010, life: 0.095,shape: 'pellet',  impact: 'blast' },
    m24:         { col: 0x80f0ff, r: 0.017, life: 0.22, shape: 'railgun', impact: 'star' },
    revolver357: { col: 0xffc838, r: 0.015, life: 0.14, shape: 'comet',   impact: 'star' },
    frostlance:  { col: 0x9fe8ff, r: 0.012, life: 0.13, shape: 'needle',  impact: 'diamond' },
    stormmaw:    { col: 0xc6ff3d, r: 0.009, life: 0.085,shape: 'pellet',  impact: 'blast' },
    starfall:    { col: 0xff8ad8, r: 0.008, life: 0.08, shape: 'comet',   impact: 'dot' },
    sunwheel:    { col: 0xffb020, r: 0.011, life: 0.095,shape: 'heavy',   impact: 'burst' },
    stygian:     { col: 0x8a5cff, r: 0.020, life: 0.26, shape: 'railgun', impact: 'star' }
  };

  // 枪皮弹道：几何与配色全部来自 GameData.SKIN_EFFECTS；枪型只决定弹道粗细与寿命基准
  const SKIN_TRACER_PATHS = {
    needle: null,
    vine:  { seg: 5, amp: 0.035, wave: i => Math.sin(i * 2.1) },
    arc:   { seg: 6, amp: 0.085, wave: () => (Math.random() - 0.5) * 2 },
    pixel: { seg: 7, amp: 0.022, wave: i => (i % 2 ? 1 : -1), dash: 0.55, free: true }
  };
  const _segA = new THREE.Vector3(), _segB = new THREE.Vector3(), _segSide = new THREE.Vector3();
  const _segUp = new THREE.Vector3(0, 1, 0);

  function trimEffectPool() {
    const expCap = mobileMode ? 16 : 32;
    while (activeExplosions.length >= expCap) {
      const oldE = activeExplosions.shift();
      if (oldE && oldE.mesh) {
        scene.remove(oldE.mesh);
        disposeTransientObject(oldE.mesh);
      }
    }
  }

  function addFxMesh(geo, color, pos, size, opacity, life, grow, spin = 0, lookAt = null) {
    trimEffectPool();
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.userData.sharedGeo = true;
    mesh.scale.setScalar(size);
    mesh.position.copy(pos);
    if (lookAt) mesh.lookAt(lookAt);
    scene.add(mesh);
    activeExplosions.push({ mesh, life, maxLife: life, baseScale: size, maxScale: grow, spinRate: spin });
  }

  function spawnSkinTracer(from, to, skinId, weaponId, isPrimaryPellet) {
    const fx = GameData.getSkinEffect(skinId);
    const vfx = getSharedVfx();
    const prof = GUN_VFX_PROFILES[weaponId] || null;
    const dir = _tracerDirTmp.subVectors(to, from);
    const len = Math.max(0.2, dir.length());
    const boost = 1 + Math.min(0.15, (reactiveKillStage || 0) * 0.04); // 击杀进化最多 +15%
    const radius = Math.min(0.022, (prof ? prof.r : 0.011) * fx.tracer.radius * boost);
    const life = (prof ? prof.life : 0.11) * fx.tracer.life;
    const mat = new THREE.MeshBasicMaterial({ color: fx.color, transparent: true, opacity: 0.84, blending: THREE.AdditiveBlending, depthWrite: false });
    const group = new THREE.Group();
    group.material = mat; // updateWorld 以 line.material 控制淡出
    const bar = (a, b, r, m = mat) => {
      const c = new THREE.Mesh(vfx.tracerCylGeo, m);
      c.userData.sharedGeo = true;
      c.scale.set(r, r, Math.max(0.01, a.distanceTo(b)));
      c.position.addVectors(a, b).multiplyScalar(0.5);
      group.add(c);
      c.lookAt(b);
    };
    const shape = isPrimaryPellet ? fx.tracer.shape : 'needle';
    const path = SKIN_TRACER_PATHS[shape];
    _segSide.crossVectors(dir, _segUp).normalize();
    if (path) {
      const n = mobileMode ? Math.ceil(path.seg / 2) : path.seg;
      _segA.copy(from);
      for (let i = 1; i <= n; i++) {
        const off = i === n && !path.free ? 0 : path.wave(i) * path.amp;
        _segB.copy(from).addScaledVector(dir, i / n).addScaledVector(_segSide, off);
        if (path.dash) {
          _segA.copy(from).addScaledVector(dir, (i - path.dash) / n).addScaledVector(_segSide, off);
          bar(_segA, _segB, radius);
        } else {
          bar(_segA, _segB, radius);
          _segA.copy(_segB);
        }
      }
    } else if (shape === 'seal') {
      for (const side of [-0.022, 0.022]) {
        _segA.copy(from).addScaledVector(_segSide, side);
        _segB.copy(to).addScaledVector(_segSide, side);
        bar(_segA, _segB, radius * 0.7);
      }
    } else {
      bar(from, to, radius);
    }
    scene.add(group);
    const tracerCap = mobileMode ? 18 : 36;
    tracers.push({ line: group, life, maxLife: life });
    if (!isPrimaryPellet) return;

    if (!mobileMode && shape !== 'pixel' && tracers.length < Math.min(16, tracerCap)) {
      const coreMat = new THREE.MeshBasicMaterial({ color: fx.core, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      const core = new THREE.Mesh(vfx.tracerCylGeo, coreMat);
      core.userData.sharedGeo = true;
      const coreR = Math.max(0.0024, radius * 0.32);
      core.scale.set(coreR, coreR, len);
      core.position.addVectors(from, to).multiplyScalar(0.5);
      scene.add(core);
      core.lookAt(to);
      tracers.push({ line: core, life: life * 0.7, maxLife: life * 0.7 });
    }
    // 沿弹道的专属节点：紫晶碎片 / 渊网索环
    if (shape === 'shard' || shape === 'net') {
      for (const frac of (mobileMode ? [0.3] : [0.18, 0.4, 0.62])) {
        _segA.copy(from).addScaledVector(dir, Math.min(len * frac, 9 * frac + 0.6));
        addFxMesh(shape === 'net' ? vfx.ringGeo : vfx.octaGeo, shape === 'net' ? fx.secondary : fx.color, _segA,
          shape === 'net' ? 0.05 : 0.026, 0.8, 0.2, shape === 'net' ? 1.4 : 0.4, 6, shape === 'net' ? to : null);
      }
    }
    // 命中端回馈
    const imp = fx.impact;
    const geo = { ring: vfx.ringGeo, octa: vfx.octaGeo, tetra: vfx.tetraGeo, box: vfx.boxGeo }[imp.geo] || vfx.octaGeo;
    const n = mobileMode ? Math.ceil(imp.count / 2) : imp.count;
    for (let i = 0; i < n; i++) {
      _segB.copy(to);
      if (i) _segB.addScaledVector(_segSide, (Math.random() - 0.5) * 0.3).addScaledVector(_segUp, (Math.random() - 0.5) * 0.3);
      addFxMesh(geo, i % 2 ? fx.secondary : fx.color, _segB, imp.size * (i ? 0.6 : 1), 0.85, imp.life, imp.grow, imp.geo === 'ring' ? 0 : 5, imp.geo === 'ring' ? from : null);
    }
  }

  const _impNormTmp = new THREE.Vector3();
  const _impLookTmp = new THREE.Vector3();
  function spawnSurfaceImpactFx(hitPt, faceNormal, hitObj, isArmorHit = false, accentHex = 0xffb838) {
    if (!scene || !hitPt || thermalTier >= 2 || gfxQ === 'min') return;
    const vfx = getSharedVfx();
    if (faceNormal && hitObj && hitObj.matrixWorld) {
      _impNormTmp.copy(faceNormal).transformDirection(hitObj.matrixWorld).normalize();
    } else {
      _impNormTmp.subVectors(camera.position, hitPt).normalize();
    }
    // 1. 法線方向飛濺火花粒子（Directional Ricochet / Shield Sparks）
    const sparkCount = mobileMode ? 2 : (isArmorHit ? 4 : 5);
    const expCap = mobileMode ? 18 : 36;
    while (activeExplosions.length > expCap - sparkCount) {
      const oldE = activeExplosions.shift();
      if (oldE && oldE.mesh) { scene.remove(oldE.mesh); disposeTransientObject(oldE.mesh); }
    }
    for (let i = 0; i < sparkCount; i++) {
      const spMat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xffffff : (isArmorHit ? accentHex : (i % 2 === 0 ? 0xffb838 : accentHex)),
        transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false
      });
      const sp = new THREE.Mesh(vfx.sparkStreakGeo, spMat);
      sp.userData.sharedGeo = true;
      const jx = _impNormTmp.x + (Math.random() - 0.5) * 1.15;
      const jy = Math.abs(_impNormTmp.y) * 0.6 + 0.25 + Math.random() * 0.75;
      const jz = _impNormTmp.z + (Math.random() - 0.5) * 1.15;
      sp.position.copy(hitPt).addScaledVector(_impNormTmp, 0.04 + i * 0.02);
      _impLookTmp.set(hitPt.x + jx, hitPt.y + jy, hitPt.z + jz);
      sp.lookAt(_impLookTmp);
      sp.rotateX(Math.PI / 2);
      sp.scale.set(0.75, 0.8 + Math.random() * 1.1, 0.75);
      scene.add(sp);
      activeExplosions.push({ mesh: sp, life: 0.15, maxLife: 0.15, baseScale: 0.85, maxScale: 1.45 });
    }
    if (isArmorHit) return;

    // 2. 物件池化牆面灼熱彈孔貼花（Pooled Scorched Bullet-Hole Decal + Glowing Ember Rim）
    const decalCap = mobileMode ? 10 : 28;
    while (impactDecals.length >= decalCap) {
      const oldest = impactDecals.shift();
      if (oldest && oldest.grp) { scene.remove(oldest.grp); disposeTransientObject(oldest.grp); }
    }
    const dGrp = new THREE.Group();
    dGrp.position.copy(hitPt).addScaledVector(_impNormTmp, 0.012);
    _impLookTmp.copy(dGrp.position).add(_impNormTmp);
    dGrp.lookAt(_impLookTmp);
    const scorchMat = new THREE.MeshBasicMaterial({ color: 0x080b12, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const coreHoleMat = new THREE.MeshBasicMaterial({ color: 0x020305, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    const emberRimMat = new THREE.MeshBasicMaterial({ color: accentHex || 0xff9436, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const mOuter = new THREE.Mesh(vfx.decalOuterGeo, scorchMat);
    const mCore = new THREE.Mesh(vfx.decalCoreGeo, coreHoleMat);
    const mEmber = new THREE.Mesh(vfx.decalRingGeo, emberRimMat);
    mOuter.userData.sharedGeo = mCore.userData.sharedGeo = mEmber.userData.sharedGeo = true;
    dGrp.rotation.z = Math.random() * Math.PI * 2;
    dGrp.add(mOuter, mCore, mEmber);
    scene.add(dGrp);
    impactDecals.push({ grp: dGrp, scorchMat, coreHoleMat, emberRimMat, life: 6.5, maxLife: 6.5 });
  }

  function spawnTracer(from, to, colorHex, tier = 'green', weaponId = '', isPrimaryPellet = true, skinId = null) {
    if (!scene || !from || !to) return;
    const vfx = getSharedVfx();
    const tracerCap = mobileMode ? 18 : 36;
    while (tracers.length >= tracerCap) {
      const oldT = tracers.shift();
      if (oldT && oldT.line) {
        scene.remove(oldT.line);
        disposeTransientObject(oldT.line);
      }
    }
    if (skinId) { spawnSkinTracer(from, to, skinId, weaponId, isPrimaryPellet); return; }
    const prof = GUN_VFX_PROFILES[weaponId] || null;
    const isHigh = tier === 'purple' || tier === 'gold' || tier === 'red';
    const vfxColor = isHigh ? colorHex : (prof ? prof.col : colorHex);
    const dir = _tracerDirTmp.subVectors(to, from);
    const len = Math.max(0.2, dir.length());

    if (prof || isHigh) {
      const tierMult = tier === 'red' ? 1.45 : (tier === 'gold' ? 1.25 : (tier === 'purple' ? 1.10 : 1.0));
      const baseR = prof ? prof.r : 0.011;
      const radius = Math.min(0.024, baseR * tierMult);
      const life = (prof ? prof.life : 0.12) * (tier === 'red' ? 1.25 : 1.0);
      const mat = new THREE.MeshBasicMaterial({
        color: vfxColor,
        transparent: true,
        opacity: isHigh ? 0.86 : 0.74,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const beam = new THREE.Mesh(vfx.tracerCylGeo, mat);
      beam.userData.sharedGeo = true;
      beam.scale.set(radius, radius, len);
      beam.position.copy(from).addScaledVector(dir, 0.5);
      beam.lookAt(to);
      scene.add(beam);
      tracers.push({ line: beam, life, maxLife: life });

      // Hot white-cyan plasma core inner beam for primary shots (throttled under rapid fire to save DrawCalls)
      if (isPrimaryPellet && !mobileMode && tracers.length < 16) {
        const coreMat = new THREE.MeshBasicMaterial({
          color: 0xf4ffff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const coreBeam = new THREE.Mesh(vfx.tracerCylGeo, coreMat);
        coreBeam.userData.sharedGeo = true;
        const coreR = Math.max(0.0028, radius * 0.36);
        coreBeam.scale.set(coreR, coreR, len);
        coreBeam.position.copy(beam.position);
        coreBeam.quaternion.copy(beam.quaternion);
        scene.add(coreBeam);
        tracers.push({ line: coreBeam, life: life * 0.72, maxLife: life * 0.72 });
      }

      if (isPrimaryPellet && prof) {
        const expCap = mobileMode ? 16 : 32;
        while (activeExplosions.length >= expCap) {
          const oldE = activeExplosions.shift();
          if (oldE && oldE.mesh) {
            scene.remove(oldE.mesh);
            disposeTransientObject(oldE.mesh);
          }
        }
        if (prof.shape === 'railgun') {
          [0.08, 0.22].forEach(frac => {
            const ring = new THREE.Mesh(vfx.ringGeo, new THREE.MeshBasicMaterial({ color: vfxColor, transparent: true, opacity: 0.78 }));
            ring.userData.sharedGeo = true;
            ring.scale.setScalar(0.085);
            ring.position.copy(from).addScaledVector(dir, Math.min(len * frac, 4.5));
            ring.lookAt(to);
            scene.add(ring);
            activeExplosions.push({ mesh: ring, life: 0.22, maxLife: 0.22, baseScale: 0.085, maxScale: 1.85 });
          });
        } else if (prof.shape === 'pellet' || prof.shape === 'blast') {
          const mRing = new THREE.Mesh(vfx.ringGeo, new THREE.MeshBasicMaterial({ color: vfxColor, transparent: true, opacity: 0.70 }));
          mRing.userData.sharedGeo = true;
          mRing.scale.setScalar(0.09);
          _tracerNormTmp.copy(dir).normalize();
          mRing.position.copy(from).addScaledVector(_tracerNormTmp, 0.35);
          mRing.lookAt(to);
          scene.add(mRing);
          activeExplosions.push({ mesh: mRing, life: 0.14, maxLife: 0.14, baseScale: 0.09, maxScale: 1.7 });
        } else if (prof.shape === 'twin') {
          const b2 = new THREE.Mesh(vfx.tracerCylGeo, mat);
          b2.userData.sharedGeo = true;
          b2.userData.sharedMat = true;
          b2.scale.set(radius, radius, len);
          b2.position.copy(beam.position);
          b2.position.y += 0.018;
          b2.quaternion.copy(beam.quaternion);
          scene.add(b2);
          tracers.push({ line: b2, life: life * 0.85, maxLife: life * 0.85 });
        }

        const impScale = tier === 'red' ? 1.55 : (tier === 'gold' ? 1.32 : 0.92);
        let impGeo = null;
        let impSize = 0.09 * impScale;
        if (prof.impact === 'ring' || prof.impact === 'blast') {
          impGeo = vfx.ringGeo;
          impSize = 0.08 * impScale;
        } else if (prof.impact === 'star' || prof.impact === 'diamond' || prof.impact === 'burst') {
          impGeo = vfx.octaGeo;
          impSize = 0.095 * impScale;
        } else if (prof.impact === 'cross' || prof.impact === 'hex') {
          impGeo = vfx.tetraGeo;
          impSize = 0.085 * impScale;
        }
        if (impGeo) {
          const spark = new THREE.Mesh(
            impGeo,
            new THREE.MeshBasicMaterial({
              color: tier === 'red' ? 0xffd038 : vfxColor,
              transparent: true,
              opacity: 0.84,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            })
          );
          spark.userData.sharedGeo = true;
          spark.scale.setScalar(impSize);
          spark.position.copy(to);
          if (prof.impact === 'ring' || prof.impact === 'blast') spark.lookAt(from);
          scene.add(spark);
          activeExplosions.push({ mesh: spark, life: 0.16, maxLife: 0.16, baseScale: impSize, maxScale: 1.55 });
        }
      }
      return;
    }
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({ color: vfxColor, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    tracers.push({ line, life: 0.09, maxLife: 0.09 });
  }

  function computeActiveSpread() {
    const w = player.weaponCfg;
    if (!w) return 0.02;
    if (isRedeemNoSpreadOn()) return 0.0001;
    const horizSpd = Math.hypot(player.vel.x, player.vel.z);
    const moveMult = w.moveSpreadMult != null ? w.moveSpreadMult : 1.0;
    let movePen = 0;
    if (horizSpd > 0.45) {
      movePen = Math.min(player.ads ? (0.032 * moveMult) : 0.11, (horizSpd / 9.5) * (player.ads ? 0.018 : 0.068) * moveMult);
      if (keys[kb('sprint')] && !player.stealthWalk && !player.ads) movePen += 0.038 * moveMult;
    }
    const slidePen = player.slideTimer > 0 ? (player.ads ? 0.012 : 0.024) * moveMult : 0;
    return GameData.weaponSpread(w, player.ads, player.spreadBloom || 0, movePen + slidePen,
      player.stealthWalk && player.onGround, Math.abs(player.lean || 0) > 0.25);
  }

  function applyCrosshairStyle() {
    const ch = document.getElementById('crosshair');
    if (!ch) return;
    const s = (window.GameStorage && GameStorage.get) ? GameStorage.get() : {};
    const cfg = Object.assign({ color: '#2cf4ff', length: 12, thickness: 2, gap: 6, dot: true, outline: true, dynamic: true }, s.crosshair || {});
    const t = ch.querySelector('.ch-top');
    const b = ch.querySelector('.ch-bottom');
    const l = ch.querySelector('.ch-left');
    const r = ch.querySelector('.ch-right');
    const d = ch.querySelector('.ch-dot');
    const shadow = cfg.outline ? '0 0 2px #000, 0 0 3px #000' : 'none';
    [t, b].forEach(el => {
      if (!el) return;
      el.style.width = cfg.thickness + 'px';
      el.style.height = cfg.length + 'px';
      el.style.background = cfg.color;
      el.style.boxShadow = shadow;
      el.style.left = `calc(50% - ${cfg.thickness / 2}px)`;
    });
    if (t) t.style.bottom = `calc(50% + ${cfg.gap}px)`;
    if (b) b.style.top = `calc(50% + ${cfg.gap}px)`;
    [l, r].forEach(el => {
      if (!el) return;
      el.style.height = cfg.thickness + 'px';
      el.style.width = cfg.length + 'px';
      el.style.background = cfg.color;
      el.style.boxShadow = shadow;
      el.style.top = `calc(50% - ${cfg.thickness / 2}px)`;
    });
    if (l) l.style.right = `calc(50% + ${cfg.gap}px)`;
    if (r) r.style.left = `calc(50% + ${cfg.gap}px)`;
    if (d) {
      d.style.display = cfg.dot ? 'block' : 'none';
      const ds = Math.max(2, cfg.thickness + 1);
      d.style.width = ds + 'px';
      d.style.height = ds + 'px';
      d.style.background = cfg.color;
      d.style.boxShadow = shadow;
    }
  }

  let chSmoothGap = 0;
  let chPartsRoot = null, chParts = [], chLastGap = null;
  function updateDynamicCrosshair(dt) {
    const w = player.weaponCfg;
    const recRate = (w && w.bloomRecover) ? w.bloomRecover : (player.ads ? 0.16 : 0.20);
    if (player.spreadBloom > 0) {
      player.spreadBloom = Math.max(0, player.spreadBloom - dt * recRate);
    }
    const ch = document.getElementById('crosshair');
    if (!ch || player.slot !== 1) return;
    const s = (window.GameStorage && GameStorage.get) ? GameStorage.get() : {};
    const cfg = (s && s.crosshair) || {};
    const isDyn = cfg.dynamic !== false;
    const sp = computeActiveSpread();
    const targetGap = isDyn ? Math.max(0, Math.min(34, sp * 350)) : 0;
    chSmoothGap += (targetGap - chSmoothGap) * Math.min(1, dt * 18);
    const g = chSmoothGap.toFixed(1);
    if (ch !== chPartsRoot) {
      chPartsRoot = ch;
      chParts = ['.ch-top', '.ch-bottom', '.ch-left', '.ch-right'].map(sel => ch.querySelector(sel));
      chLastGap = null;
    }
    if (g === chLastGap) return;
    chLastGap = g;
    const [t, b, l, r] = chParts;
    if (t) t.style.transform = `translateY(-${g}px)`;
    if (b) b.style.transform = `translateY(${g}px)`;
    if (l) l.style.transform = `translateX(-${g}px)`;
    if (r) r.style.transform = `translateX(${g}px)`;
  }

  // ==================== ADS AUTO-TRACKING AIM ASSIST (SMOOTH OR ZERO-LAG INSTANT LOCK) ====================
  let adsLockedTarget = null;
  let adsLockedPos = null;
  const aimForward = new THREE.Vector3(), aimPoint = new THREE.Vector3();
  const aimVector = new THREE.Vector3(), aimBest = new THREE.Vector3();
  function updateAdsAimAssist(dt) {
    const ch = document.getElementById('crosshair');
    const s = moduleSave();
    const plain = GameStorage.get();
    if (player._hipfireLockTimer > 0) player._hipfireLockTimer = Math.max(0, player._hipfireLockTimer - dt);
    const hasZeroTrack = !!(s.zeroTrackUnlocked && s.zeroTrackEnabled);
    const hasCodmCode = (!!s.codmProUnlocked && s.redeemAutoAim !== false) || hasZeroTrack;
    const redeemHipfireActive = hasCodmCode && (mouseDown || (player._hipfireLockTimer > 0));
    if ((!player.ads && !hasZeroTrack && !redeemHipfireActive) || player.slot !== 1 || paused || invOpen || player.hp <= 0 || (!hasCodmCode && !adsAssistAllowed(plain))) {
      adsLockedTarget = null;
      adsLockedPos = null;
      if (ch) ch.classList.remove('ch-locked');
      return;
    }
    const camPos = camera.position;
    const camForward = aimForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const isCodmPro = !!(s.codmProUnlocked && s.redeemAutoAim !== false);
    // Only redeem-code holders get full weapon range; standard players cap at 22m.
    const weaponRange = (player.weaponCfg && player.weaponCfg.range) ? player.weaponCfg.range : 120;
    const maxRange = hasCodmCode ? weaponRange : Math.min(22, weaponRange);
    let best = null;
    const STD_CONE_RAD = (2.4 * Math.PI) / 180; // Subtle 2.4° micro-assist cone for standard players
    let bestScore = hasCodmCode ? Infinity : STD_CONE_RAD;
    camera.updateMatrixWorld();

    function consider(actor, prefix) {
      hitboxCenter(actor, aimPoint);
      const toT = aimVector.subVectors(aimPoint, camPos);
      const dist = toT.length();
      if (dist < 1.2 || dist > maxRange) return;
      const dot = Math.max(-1, Math.min(1, camForward.dot(toT) / dist));
      if (dot <= 0.05) return;
      let score;
      if (hasCodmCode) {
        const ndc = aimVector.copy(aimPoint).project(camera);
        if (ndc.z < -1 || ndc.z > 1 || Math.abs(ndc.x) > 0.96 || Math.abs(ndc.y) > 0.96) return;
        score = Math.hypot(ndc.x, ndc.y);
        if (score >= bestScore) return;
      } else {
        score = Math.acos(dot);
        if (score > bestScore) return;
      }
      if (!hasLineOfSight(camPos, aimPoint)) return;
      best = prefix + actor.id;
      bestScore = score;
      aimBest.copy(aimPoint);
    }
    for (const b of bots) {
      if (b.alive && b.team !== 'ally') consider(b, 'b_');
    }
    if (isMultiplayer) {
      for (const rp of Object.values(remotePlayers)) {
        if (rp.alive && !rp.friendly) consider(rp, 'rp_');
      }
    }

    if (best) {
      adsLockedTarget = best;
      adsLockedPos = aimBest;
      const dx = aimBest.x - camPos.x;
      const dy = aimBest.y - camPos.y;
      const dz = aimBest.z - camPos.z;
      const horiz = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(-dx, -dz);
      const targetPitch = Math.max(-1.42, Math.min(1.42, Math.atan2(dy, horiz)));
      // Shortest-angle wrap for yaw
      let dYaw = targetYaw - player.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const dPitch = targetPitch - player.pitch;
      // Redeem-code protocols: true 1:1 zero-lag instant lock (0ms lag)! Standard players get subtle light magnetism only.
      if (hasZeroTrack || isCodmPro) {
        player.yaw += dYaw;
        player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch + dPitch));
      } else {
        const trackRate = Math.min(0.18, dt * 2.2);
        const maxStep = 0.008;
        const stepYaw = Math.max(-maxStep, Math.min(maxStep, dYaw * trackRate));
        const stepPitch = Math.max(-maxStep, Math.min(maxStep, dPitch * trackRate));
        player.yaw += stepYaw;
        player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch + stepPitch));
      }
      if (ch) ch.classList.add('ch-locked');
    } else {
      adsLockedTarget = null;
      adsLockedPos = null;
      if (ch) ch.classList.remove('ch-locked');
    }
  }

  function showHitmarker(headshot, armorHit = false, armorBroken = false) {
    GameAudio.hit(headshot);
    const hm = document.getElementById('hitmarker');
    const hitFx = (player.slot !== 2 && player.weaponId) ? GameData.getSkinEffect(player.activeSkinId).hit : null;
    if (hitFx) {
      hm.style.setProperty('--hm-color', hitFx.color);
      hm.style.setProperty('--hm-head', hitFx.head);
      hm.style.setProperty('--hm-glow', headshot ? hitFx.head : hitFx.color);
      if (GameAudio.playLayers) GameAudio.playLayers(hitFx.sound);
    } else {
      ['--hm-color', '--hm-head', '--hm-glow'].forEach(k => hm.style.removeProperty(k));
    }
    if (armorHit && !headshot) {
      const color = armorBroken ? '#ffd058' : '#6cdaff';
      hm.style.setProperty('--hm-color', color);
      hm.style.setProperty('--hm-glow', color);
    }
    hm.classList.toggle('headshot', !!headshot);
    hm.classList.add('show');
    clearTimeout(hm._t);
    hm._t = setTimeout(() => hm.classList.remove('show'), armorBroken ? 175 : 120);
    const ch = document.getElementById('crosshair');
    if (ch) {
      ch.classList.add('ch-hit');
      ch.classList.toggle('ch-headshot', !!headshot);
      clearTimeout(ch._hitT);
      ch._hitT = setTimeout(() => ch.classList.remove('ch-hit', 'ch-headshot'), 95);
    }
  }

  function showDamagePopup(dmg, zone, distM) {
    const el = document.getElementById('dmg-feedback');
    if (!el) return;
    if (isMobileTouchUI()) {
      el.textContent = `${zone === 'head' ? '🎯' : ''}-${dmg}`;
    } else {
      const labels = {
        head: '🎯 爆头',
        upper: '💥 上半身',
        lower: '🛡️ 下半身',
        arm: '💪 手臂',
        leg: '🦵 腿部'
      };
      el.textContent = `${labels[zone] || '命中'} -${dmg} (${distM}m)`;
    }
    el.className = 'dmg-feedback show zone-' + (zone || 'upper');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), isMobileTouchUI() ? 520 : 650);
  }

  // 上一局的击杀横幅、伤害数字和全屏闪光不带进新一局
  function clearCombatBanners() {
    const off = (id, ...cls) => { const el = document.getElementById(id); if (el) { clearTimeout(el._t); el.classList.remove(...cls); } };
    off('kill-banner-wrap', 'show', 'headshot', 'multi', 'comeback');
    off('streak-vfx-overlay', 'active', 'double', 'mega', 'comeback');
    off('dmg-feedback', 'show');
    off('hitmarker', 'show', 'headshot');
    ['kill-tier-tag', 'kill-streak-label', 'kill-victim-label', 'hud-medals-stack'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = '';
    });
    const toast = document.getElementById('hud-toast');
    if (toast) { clearTimeout(toast._t); toast.classList.remove('show'); toast.textContent = ''; }
    player.killStreak = 0;
    player.lastKillTime = -Infinity;
  }

  function showKillIcon(victimName, isHeadshot) {
    const now = performance.now();
    if (now - player.lastKillTime <= 7000) {
      player.killStreak = Math.min(5, player.killStreak + 1);
    } else {
      player.killStreak = 1;
    }
    player.lastKillTime = now;
    if (mode !== 'range') triggerKillBanner(player.killStreak, isHeadshot, victimName);

    const isComeback = player.hp > 0 && player.hp <= 30;
    const wrap = document.getElementById('kill-banner-wrap');
    const tierTagEl = document.getElementById('kill-tier-tag');
    const streakEl = document.getElementById('kill-streak-label');
    const victimEl = document.getElementById('kill-victim-label');
    const vfx = document.getElementById('streak-vfx-overlay');
    if (!wrap) return;

    const opSk = getEquippedWalkerSkin();
    const opTier = opSk.tier || 'green';
    const mob = isMobileTouchUI();
    const tierLabels = {
      green: '',
      blue: `精良 · ${opSk.name}`,
      purple: `史诗 · ${opSk.name}`,
      gold: `传说 · ${opSk.name}`,
      red: `神话 · ${opSk.name}`
    };

    // 簡潔字樣：一眼可讀，不再堆 emoji 與長句
    const streakLabels = mob ? [
      '',
      isComeback ? '反杀' : (isHeadshot ? '爆头' : '击杀'),
      isComeback ? '绝境双杀' : '双杀',
      '三杀',
      '四杀',
      '五杀'
    ] : [
      '',
      isComeback ? '绝境反杀' : (isHeadshot ? '爆头击杀' : '击杀'),
      isComeback ? '绝境双杀' : '双杀',
      '三杀',
      '四杀',
      '五杀 · 超神'
    ];

    if (tierTagEl) {
      const tLabel = mob ? '' : (tierLabels[opTier] || '');
      tierTagEl.textContent = tLabel;
      tierTagEl.classList.toggle('visible', !!tLabel);
    }
    streakEl.textContent = streakLabels[player.killStreak] || streakLabels[1];
    victimEl.textContent = victimName ? String(victimName).slice(0, mob ? 12 : 20) : '';

    wrap.classList.remove('show', 'headshot', 'multi', 'comeback', 'tier-green', 'tier-blue', 'tier-purple', 'tier-gold', 'tier-red');
    wrap.classList.add('tier-' + opTier);
    if (opSk.accentHex && (opTier === 'blue' || opTier === 'purple')) {
      wrap.style.setProperty('--kill-accent', opSk.accentHex);
    } else {
      wrap.style.removeProperty('--kill-accent');
    }
    void wrap.offsetWidth;
    if (isComeback) wrap.classList.add('comeback');
    else if (player.killStreak >= 2) wrap.classList.add('multi');
    else if (isHeadshot) wrap.classList.add('headshot');
    wrap.classList.add('show');

    // Full-screen edge VFX flash for Comeback, 2+ Multi-Kills, or Red Mythic Walker Skin!
    if (vfx && (isComeback || player.killStreak >= 2 || opTier === 'red')) {
      vfx.className = 'streak-vfx-overlay ' + (isComeback ? 'comeback' : (player.killStreak >= 3 || opTier === 'red' ? 'mega' : 'double'));
      void vfx.offsetWidth;
      vfx.classList.add('active');
      clearTimeout(vfx._t);
      vfx._t = setTimeout(() => vfx.classList.remove('active'), 950);
    }
  }

  function addKillFeed(text) {
    const feed = document.getElementById('hud-killfeed');
    if (!feed) return;
    const mob = isMobileTouchUI();
    const div = document.createElement('div');
    div.className = 'kf-item';
    div.textContent = mob
      ? String(text || '').replace(/🎯爆头击败/g, '🎯').replace(/击败了/g, '×').replace(/\s+\(1\.5秒后复位\)/g, '')
      : text;
    feed.prepend(div);
    const cap = mob ? 2 : 5;
    while (feed.children.length > cap) feed.lastChild.remove();
    setTimeout(() => div.remove(), mob ? 2800 : 5000);
  }

  function isMobileTouchUI() {
    return !!mobileMode;
  }

  const ESSENTIAL_TOAST_RE = /子弹|弹药|省着打|未配备主武器|安装|安包|拆包|拆除|引爆|回合|护盾已被击碎|撤离|跃迁|信标|拉闸|终端|重连|断线|WebGL|脱困|首领|BOSS|狂暴|空投|单挑房|真实对手|特训|完成|胜利|失败|获胜|阵亡|禁用|不足|冷却中|物资箱|安全箱|过载折跃|愈合光幕|力场壁垒|星潮共振|絨影潛伏|陽絨療癒|烬核爆裂|星穹声呐/;

  function showToast(msg, force = false) {
    const t = document.getElementById('hud-toast');
    if (!t) return;
    let text = String(msg || '');
    if (!force && !tutorialActive && !ESSENTIAL_TOAST_RE.test(text)) {
      return;
    }
    if (extractingAnim && window.GameCinematics && GameCinematics.active()) {
      heldToast = text; // 动画期间不弹提示，落地后补上最后一条
      return;
    }
    if (isMobileTouchUI()) {
      text = text
        .replace(/再按\s*E\s*/g, '点击下方交互按钮')
        .replace(/可按\s*E\s*/g, '可点击交互按钮')
        .replace(/按\s*E\s*/g, '点击交互按钮')
        .replace(/按\s*F\s*/g, '点击检视按钮')
        .replace(/按\s*Enter\s*/g, '点击💬聊天按钮')
        .replace(/按\s*~\s*\/\s*Option\(Alt\)\s*或点击画面恢复瞄准/g, '点击继续按钮恢复操作');
    }
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.remove('show'), 1750);
  }

  // ==================== INVENTORY HOOKS ====================
  function openInventory(crate) {
    if (player.down) return;
    if (!running || paused || mapOpen || chatOpen) return;
    cancelInspect();
    invOpen = true;
    activeCrate = crate;
    if (crate && crate.id) {
      openedCrateIds.add(crate.id);
      updateContractProgress();
    }
    // Build 286：觸發箱子掀蓋動畫＋內艙光效（models.js 提供 openCrate）
    if (crate && crate.mesh && crate.mesh.userData && typeof crate.mesh.userData.openCrate === 'function') {
      try { crate.mesh.userData.openCrate(); } catch (_) {}
    }
    resetGameplayInput();
    clearEspOverlay();
    exitLock();
    if (window.GameUI) GameUI.openRaidInventory(bagGrid, safeGrid, crate, rigGrid);
    if (tutorialActive && tutorialStep === 7) {
      // 手机上背包格在画面下方，教学时直接卷到眼前
      setTimeout(() => { const g = document.getElementById('grid-backpack'); if (g) g.scrollIntoView({ block: 'center' }); }, 60);
    }
    if (mode === 'extraction' && crate && !tutorialActive) {
      const s = GameStorage.get();
      if (!s.raidHintsSeen || typeof s.raidHintsSeen !== 'object') s.raidHintsSeen = {};
      if (!s.raidHintsSeen.loot) {
        s.raidHintsSeen.loot = true;
        GameStorage.save();
        showToast(isMobileTouchUI() ? '💡 点右上「背包」可随时整理。放进安全箱的东西，阵亡也不丢' : `💡 按 ${formatBindLabel('inventory')} 看背包。放进安全箱的东西，阵亡也不丢`);
      }
    }
  }

  function closeInventory() {
    const hadLoot = (rigGrid && rigGrid.items && rigGrid.items.length > 0) || (bagGrid.items && bagGrid.items.length > 0) || (safeGrid.items && safeGrid.items.length > 0);
    invOpen = false;
    activeCrate = null;
    cleanupEmptyDroppedCrates();
    if (window.GameUI && GameUI.closeRaidInventoryUI) GameUI.closeRaidInventoryUI();
    document.getElementById('inventory-overlay').classList.add('hidden');
    if (running && !paused && !mapOpen && !chatOpen && !cursorFree) requestLock();
    if (mode === 'extraction' && hadLoot && !tutorialActive) {
      const s = GameStorage.get();
      if (!s.raidHintsSeen || typeof s.raidHintsSeen !== 'object') s.raidHintsSeen = {};
      if (!s.raidHintsSeen.extract) {
        s.raidHintsSeen.extract = true;
        GameStorage.save();
        showToast('💡 跟着顶部方位箭头走进撤离点，才能带走战利品');
      }
    }
  }

  // ==================== 本局收获 ====================
  // 身上穿的、枪上装的、弹挂里的、格子里放的一起算。HUD 估值、合约、排位分与结算清单都用这一份，
  // 同一件东西拿在手上或放进背包，估值与去向都一样。来源只有三种：
  // carried＝自己带进场｜联机所得（联机局，或断线转单机之前取得的 fromRoom）｜单人所得
  const HAUL_SLOTS = ['weapon', 'helmet', 'armor', 'backpack', 'rig', 'magazine'];
  const sumValue = list => list.reduce((n, i) => n + (i.value || 0), 0);
  const inRoom = () => isMultiplayer && !raidLedger.solo;
  const isSoloLoot = it => !it.carried && !it.fromRoom && !inRoom();
  function wornId(slot) {
    return slot === 'weapon' ? player.weaponId : slot === 'magazine' ? player.magId : (player[slot + 'Cfg'] || {}).id || '';
  }
  // 弹挂里不是自己带来的子弹数。开枪先消耗搜来的，自带的留到最后
  function lootRounds() {
    if (raidLedger.infAmmo || !player.ammoCfg) return 0;
    const total = Math.max(0, player.mag + player.reserve);
    return total - Math.min(total, raidLedger.carriedRounds || 0);
  }
  // 自带的枪上装了搜来的配件：配件单独算
  function lootPartsOn(gun) {
    if (!gun || gun.gearType !== 'weapon' || !gun.carried) return [];
    return Object.entries(gun.modCarried || {}).filter(([slot, own]) => !own && gun.mods && gun.mods[slot] && gun.mods[slot] !== 'none')
      .map(([slot]) => ({ ...GameData.makeAttachmentItem(slot, gun.mods[slot]), fromRoom: !!(gun.fromRoom || (gun.modRoom || {})[slot]) }));
  }
  function wornGun() {
    const L = raidLedger;
    return player.weaponId ? { ...makeRaidGearItem('weapon', player.weaponId, { skinId: player.activeSkinId, mods: player.weaponMods }), carried: !!L.slotCarried.weapon, fromRoom: !!(L.slotRoom || {}).weapon, modCarried: { ...L.modCarried }, modRoom: { ...L.modRoom } } : null;
  }
  function wornHaul() {
    if (mode !== 'extraction') return [];
    const L = raidLedger, room = L.slotRoom || {}, rounds = lootRounds();
    const key = HAUL_SLOTS.map(s => wornId(s) + (L.slotCarried[s] ? '+' : room[s] ? '~' : '')).join() + rounds + JSON.stringify([player.weaponMods, L.modCarried, L.modRoom, L.roomRounds, player.ammoCfg && player.ammoCfg.id]);
    if (L.wornKey === key) return L.wornList;
    const list = HAUL_SLOTS.filter(s => wornId(s) && !L.slotCarried[s])
      .map(s => s === 'weapon' ? wornGun() : { ...makeRaidGearItem(s, wornId(s)), fromRoom: !!room[s] })
      .concat(lootPartsOn(wornGun()));
    if (rounds > 0) {
      const old = Math.min(rounds, L.roomRounds || 0);
      if (old) list.push(...GameData.makeAmmoStacks(player.ammoCfg.id, old, { fromRoom: true }));
      if (rounds > old) list.push(...GameData.makeAmmoStacks(player.ammoCfg.id, rounds - old));
    }
    L.wornKey = key;
    return L.wornList = list;
  }
  const boxItems = () => ((rigGrid && rigGrid.items) || []).concat(bagGrid.items);
  const lootIn = items => items.flatMap(i => !i ? [] : i.carried ? lootPartsOn(i) : [i]);
  function getTotalRaidValue() {
    return sumValue(lootIn(boxItems().concat(safeGrid.items))) + sumValue(wornHaul());
  }
  // 原来的房间回不去：手上的东西记为联机所得，之后拿到的都算单人所得
  function goSoloMidRaid() {
    if (mode !== 'extraction' || raidLedger.solo) return;
    const L = raidLedger;
    L.roomRounds = lootRounds();
    L.slotRoom = Object.fromEntries(HAUL_SLOTS.map(s => [s, !!wornId(s) && !L.slotCarried[s]]));
    L.modRoom = Object.fromEntries(Object.entries(L.modCarried || {}).map(([s, own]) => [s, !own]));
    for (const it of boxItems().concat(safeGrid.items)) {
      if (!it.carried) it.fromRoom = true;
      else if (it.modCarried) it.modRoom = Object.fromEntries(Object.entries(it.modCarried).map(([s, own]) => [s, !own]));
    }
    L.solo = true;
    if (raidMark) GameStorage.touchRaid(raidMark.id, { multi: false, safe: safeGrid.items.map(i => ({ ...i })) });
  }

  // ==================== ENCUMBRANCE / WEIGHT SYSTEM ====================
  function getWeightInfo() {
    let w = 0;
    if (player.weaponCfg) {
      const wMap = { SMG: 2.8, REVOLVER: 1.9, AR: 4.2, SHOTGUN: 4.6, SNIPER: 6.4 };
      w += wMap[player.weaponCfg.type] || 3.8;
    }
    if (player.helmetCfg) w += 0.8 + player.helmetCfg.lv * 0.35;
    if (player.armorCfg) w += 2.0 + player.armorCfg.lv * 1.3;
    if (player.rigCfg) w += 0.4 + (player.rigCfg.lv || 1) * 0.25;
    if (player.backpackCfg) w += 0.9 + (player.backpackCfg.lv || 1) * 0.55;
    w += (player.medkits || 0) * 0.4 + (player.shields || 0) * 0.4;

    const rarityWeight = { common: 0.4, uncommon: 0.7, rare: 1.1, epic: 1.6, gold: 2.4, red: 3.4 };
    if (rigGrid && Array.isArray(rigGrid.items)) {
      rigGrid.items.forEach(it => {
        w += (it.w || 1) * (it.h || 1) * 0.85 + (rarityWeight[it.rarity] || 0.4) * 0.75;
      });
    }
    bagGrid.items.forEach(it => {
      w += (it.w || 1) * (it.h || 1) * 1.15 + (rarityWeight[it.rarity] || 0.5);
    });
    safeGrid.items.forEach(it => {
      w += (it.w || 1) * (it.h || 1) * 0.6;
    });

    const maxW = 34 + (player.operator && player.operator.id === 'bastion' ? 8 : 0) + (player.backpackCfg && player.backpackCfg.lv >= 3 ? 6 : 0);
    const ratio = w / maxW;
    let speedMult = 1.0;
    let jumpMult = 1.0;
    let state = 'light'; // 'light' | 'medium' | 'heavy'
    if (ratio > 0.45) {
      // Smooth slowdown: 45% -> 100%+ maps 1.0 -> 0.50
      const t = Math.min(1, (ratio - 0.45) / 0.75);
      speedMult = 1.0 - t * 0.50;
      jumpMult = 1.0 - t * 0.22;
      state = ratio >= 0.85 ? 'heavy' : 'medium';
    }
    return { weight: Number(w.toFixed(1)), maxWeight: maxW, ratio, speedMult, jumpMult, state };
  }

  // ==================== 3D WARP-BEAM EXTRACTION CINEMATIC ====================
  function startExtractCinematic() {
    if (extractingAnim) return;
    extractingAnim = true;
    // 撤离已经成立，动画期间关掉网页不算阵亡
    if (raidMark) { GameStorage.touchRaid(raidMark.id, { live: false }); raidMark = null; }
    resetGameplayInput();
    cancelReload();
    cancelInspect();
    if (invOpen) window.GameUI?.closeRaidInventoryUI?.();
    activeCrate = null;
    invOpen = false;
    mapOpen = false;
    document.getElementById('inventory-overlay').classList.add('hidden');
    const tmap = document.getElementById('tactical-map-overlay');
    if (tmap) tmap.classList.add('hidden');
    hideExtractBox();
    const done = () => {
      extractingAnim = false;
      if (tutorialActive) completeTutorial();
      else finishExtraction(true, '星穹跃迁成功 · 遗物已安全入库！');
    };
    const val = getTotalRaidValue();
    if (!playCinematic('outroExtract', { line: val > 0 ? `战利品 ✦${val.toLocaleString()} 已锁定` : '接应舰已就位' }, done)) done();
  }

  // ==================== 进场／撤离／离场动画（画面在 js/cinematics.js） ====================
  const INTRO_KIND = { extraction: 'introExtraction', br: 'introBr', bomb: 'introBomb', arena: 'introArena' };

  // three.js 每建一个着色器就停下来等它编译完，第一次开局会连续停六秒以上。
  // 改成两步：先把全场要用的一次送出去让显卡驱动并行编译，要画第一格之前再等结果、补回 uniform 清单。
  // 依赖 r128 的内部结构，换版本时会自动跳过
  let shadersSent = null;
  function sendShaders() {
    if (!renderer || !scene || !camera || THREE.REVISION !== '128' || !renderer.properties) return;
    const gl = renderer.getContext(), ask = gl.getProgramParameter, known = new Set(renderer.info.programs);
    gl.getProgramInfoLog = gl.getShaderInfoLog = () => '';
    gl.getProgramParameter = (p, key) => key === gl.LINK_STATUS ? true : key === gl.ACTIVE_UNIFORMS ? 0 : ask.call(gl, p, key);
    try {
      renderer.compile(scene, camera);
    } catch (e) {
      console.warn('[engine] 着色器预编译中断，改由首帧逐个编译', e);
    } finally {
      delete gl.getProgramInfoLog;
      delete gl.getShaderInfoLog;
      delete gl.getProgramParameter;
    }
    const sent = shadersSent || { programs: new Set(), materials: new Set() };
    renderer.info.programs.forEach(p => { if (!known.has(p)) sent.programs.add(p); });
    if (!sent.programs.size) return;
    // 材质现在就记下来：等结果的这段时间里模型可能已经换过一轮
    scene.traverse(o => [].concat(o.material || []).forEach(m => {
      if (sent.programs.has(renderer.properties.get(m).currentProgram)) sent.materials.add(m);
    }));
    shadersSent = sent;
  }

  function collectShaders() {
    const sent = shadersSent;
    shadersSent = null;
    if (!sent) return;
    const gl = renderer.getContext(), alive = new Set(renderer.info.programs);
    sent.programs.forEach(p => {
      if (!alive.has(p)) return;
      const cached = p.getUniforms(), real = new cached.constructor(gl, p.program);
      cached.seq = real.seq;
      cached.map = real.map;
      if (!gl.getProgramParameter(p.program, gl.LINK_STATUS) && !gl.isContextLost()) console.error('[engine] 着色器编译失败', p.name, gl.getProgramInfoLog(p.program));
    });
    sent.materials.forEach(m => {
      const mp = renderer.properties.get(m), list = mp.currentProgram && mp.currentProgram.getUniforms();
      if (list && mp.uniforms) mp.uniformsList = list.constructor.seqWithValue(list.seq, mp.uniforms);
    });
  }

  // 曳光、烟雾这类特效材质随用随丢：最后一个消失时 three.js 会把着色器一起删掉，下一枪又得停下来重新编译。
  // 每种藏一份在场景里陪到散场，开局时也跟着全场一起预编译
  function keepEffectShaders() {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    const map = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const side = THREE.DoubleSide, keep = new THREE.Group();
    keep.name = 'effectShaders';
    keep.visible = false;
    keep.add(
      new THREE.Line(geo, new THREE.LineBasicMaterial()),
      new THREE.Mesh(geo, new THREE.MeshLambertMaterial()),
      new THREE.Mesh(geo, new THREE.MeshStandardMaterial()),
      new THREE.Sprite(new THREE.SpriteMaterial({ map })),
      new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false })),
      ...[{}, { side }, { fog: false }, { side, fog: false }, { side, fog: false, map }].map(o => new THREE.Mesh(geo, new THREE.MeshBasicMaterial(o)))
    );
    keep.traverse(o => o.layers.set(31)); // 命中判定的射线不会碰到
    scene.add(keep);
  }

  // 遮罩还盖着时把整张地图和手上的武器先画一格，几何、贴图、着色器都进显卡，开打后转头、切视角才不会停。
  // 回传一个函数，用来问显卡把这些都消化完了没有
  function primeScene() {
    if (!renderer || !scene || !camera) return null;
    sendShaders();
    collectShaders();
    const wide = [], shown = [viewmodelGroup, player3pMesh].filter(o => o && !o.visible), cull = scene.onBeforeRender;
    const foes = new Set(bots.filter(b => b.team !== 'ally').map(b => b.mesh)); // 每个敌人上百个零件，走近再送就好
    const widen = o => {
      if (foes.has(o)) return;
      if (o.frustumCulled) { o.frustumCulled = false; wide.push(o); }
      o.children.forEach(widen);
    };
    widen(scene);
    shown.forEach(o => { o.visible = true; });
    scene.onBeforeRender = () => {}; // 地图的遮挡剔除这一格不动手
    try {
      renderer.render(scene, camera);
    } finally {
      scene.onBeforeRender = cull;
      shown.forEach(o => { o.visible = false; });
      wide.forEach(o => { o.frustumCulled = true; });
      if (window.GameCinematics) GameCinematics.settle();
    }
    const gl = renderer.getContext();
    if (!gl.fenceSync) return null;
    const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return () => gl.getSyncParameter(done, gl.SYNC_STATUS) === gl.SIGNALED;
  }

  // 武器收起时只把灯调暗，不改灯数
  function syncViewmodelLights() {
    const held = !!(viewmodelGroup && viewmodelGroup.visible);
    if (vmRimLight) vmRimLight.intensity = held ? 0.45 : 0;
    if (vmMuzzleLight && !held) vmMuzzleLight.intensity = 0;
  }

  // 真人玩家也站进动画队伍。远端模型会重建，每次都取最新的
  function cineCast() {
    const humans = isMultiplayer ? Object.values(remotePlayers).map(rp => ({
      get mesh() { return rp.mesh; },
      get alive() { return rp.alive; },
      team: rp.friendly ? 'ally' : 'enemy',
      name: rp.name,
      human: true
    })) : [];
    return humans.concat(bots);
  }

  function cineContext() {
    return {
      scene, camera, map: mapData, mode, bots: cineCast(), thirdPerson,
      low: mobileMode || !!window.SZ_DEVICE?.isLowEnd,
      touch: isMobileTouchUI(),
      reduced: !!hallReducedMotion?.matches,
      origin: new THREE.Vector3(player.pos.x, player.pos.y - (player.eyeHeight || 1.7), player.pos.z),
      yaw: player.yaw,
      hero: () => player3pMesh,
      prime: primeScene,
      frame: () => loopTick,
      ready: cast => !window.GameGLB || cast.concat(cineCast().map(b => b.mesh)).every(m => {
        const u = m && m.userData, key = u && (u.expectedAssetKey || (u.operatorId ? 'walker_' + u.operatorId : null));
        return !u || (u.isBlenderAnime && (!u.assetKey || !key || u.assetKey === key));
      }),
      animate: (mesh, dt) => animateBlenderWalker(mesh, 0, 0, false, false, { dt }),
      clip: (anchor, desired) => {
        const goal = desired.clone(), len = goal.distanceTo(anchor);
        const limit = constrainChaseCamera(anchor, goal, mapData);
        return limit < len && len > 0 ? desired.sub(anchor).multiplyScalar(limit / len).add(anchor) : desired;
      }
    };
  }

  function playCinematic(kind, info, onEnd, hold = 0) {
    if (!window.GameCinematics || !scene || !camera) return false;
    if (viewmodelGroup) viewmodelGroup.visible = false;
    const ok = GameCinematics.begin(kind, { ...cineContext(), info, onEnd, hold });
    if (!ok && viewmodelGroup) viewmodelGroup.visible = true;
    return ok;
  }

  // 返回 true：动画结束。画面出错时直接收尾，不能把玩家卡在动画里
  function stepCinematic(dt) {
    try {
      return GameCinematics.update(dt);
    } catch (err) {
      console.warn('[cinematics] 动画中断', err);
      const s = GameCinematics.cancel();
      if (s && s.ctx.onEnd) s.ctx.onEnd(s.held);
      return true;
    }
  }

  function stopCinematic() {
    if (outroRaf) cancelAnimationFrame(outroRaf);
    outroRaf = 0;
    if (window.GameCinematics) { GameCinematics.cancel(); GameCinematics.release(); }
  }

  function beginIntro() {
    const kind = INTRO_KIND[mode];
    if (!kind) return;
    const mapCfg = (GameData.MAPS && GameData.MAPS[currentMapId]) || {};
    const diff = mode === 'extraction' ? getExtractDiffCfg() : null;
    const mates = cineCast().filter(b => b.alive && b.team === 'ally').map(b => b.name);
    const line = {
      extraction: [diff && diff.short, mapCfg.bossName && mapCfg.bossName.replace(/^\P{L}+/u, ''), '10 分钟内活着撤离'].filter(Boolean).join(' · '),
      br: `${brTotalContestants} 人空投 · 只有一人能走出去`,
      bomb: `先赢 ${arenaTarget} 回合 · α / β 任选一点安包`,
      arena: `先拿 ${arenaTarget} 次击败的一方获胜`
    }[mode];
    extractingAnim = playCinematic(kind, { map: mapCfg.name || '断层战区', line, squad: ['你', ...mates].join(' · ') }, held => {
      extractingAnim = false;
      if (viewmodelGroup) viewmodelGroup.visible = true;
      if (player3pMesh) player3pMesh.visible = !!thirdPerson;
      camera.fov = 75;
      camera.updateProjectionMatrix();
      resetShoulderCamera();
      // 动画期间已按住的移动键，落地立即生效
      ['moveForward', 'moveBack', 'moveLeft', 'moveRight', 'sprint'].forEach(k => { const c = kb(k); if (c && held.has(c)) keys[c] = true; });
      if (heldToast) { const msg = heldToast; heldToast = ''; showToast(msg, true); }
    }, 0.7);
  }

  // 结算资料已存档后才播离场动画，播完或跳过再开结算窗
  function presentResult(kind, info, data) {
    const show = () => { outroRaf = 0; GameUI.showResult(data); };
    if (!kind || !matchCinematics || document.hidden) return show();
    rebuildPlayer3pMesh();
    if (!playCinematic(kind, info, show)) return show();
    let last = performance.now();
    const frame = now => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (stepCinematic(dt)) return;
      if (_skyTimeUniform) _skyTimeUniform.value += dt;
      renderer.render(scene, camera);
      outroRaf = requestAnimationFrame(frame);
    };
    outroRaf = requestAnimationFrame(frame);
  }

  function killerLine() {
    return lastHit && player.hp <= 0 ? ['被 ' + lastHit.name + ' 击败', lastHit.weapon].filter(Boolean).join(' · ') : '';
  }

  const escHudText = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  // ==================== 中途离开突袭 ====================
  const FREE_LEAVE_SEC = 30, NOVICE_RAIDS = 3;
  let raidMark = null; // { id, at, live, sig, beatAt }
  // 新手保护：生涯前三局突袭不扣排位分、敌人较弱、阵亡后免费补一套基础装备
  function noviceRaidsLeft() {
    const c = GameStorage.get().career || {};
    return Math.max(0, NOVICE_RAIDS - (c.raids || 0));
  }
  function extractRankMult() {
    const m = (GameData.MAPS && GameData.MAPS[currentMapId]) || {}, d = getExtractDiffCfg();
    return (m.rankMult != null ? m.rankMult : 1) * (d ? (d.rankMult || 1) : 1);
  }
  function openRaidMark() {
    raidMark = null;
    if (mode !== 'extraction' || tutorialActive) return;
    const id = GameStorage.openRaid({
      mapId: currentMapId, diffId: currentExtractDiff, multi: !!isMultiplayer,
      entry: { ...raidLedger.entry }, novice: noviceRaid, rpLoss: noviceRaid ? 0 : Math.round(-20 * extractRankMult())
    });
    raidMark = { id, at: performance.now(), live: false, sig: '', beatAt: 0 };
  }
  // 开场 30 秒内没开枪、没搜东西、没受伤，可以无损离开
  function raidTouched() {
    return player.kills > 0 || raidMark.shots > 0 || (safeGrid && safeGrid.items.length > 0) || (bagGrid && bagGrid.items.some(i => !i.carried)) ||
      (rigGrid && rigGrid.items && rigGrid.items.some(i => !i.carried)) || wornHaul().length > 0 || player.hp < player.maxHp;
  }
  // 单人局跟着行动时间走：开场动画与暂停都不算；联机局停不下来，按真实时间
  function freeLeaveLeft() {
    if (!raidMark) return 0;
    const spent = inRoom() ? (performance.now() - raidMark.at) / 1000 : 600 - raidTimeLeft;
    return Math.max(0, FREE_LEAVE_SEC - spent);
  }
  function beatRaidMark(force = false) {
    if (!raidMark) return;
    const now = performance.now();
    if (!force && now - raidMark.beatAt < 4000) return;
    raidMark.beatAt = now;
    const live = raidMark.live || freeLeaveLeft() <= 0 || raidTouched();
    const safe = safeGrid ? safeGrid.items : [];
    const sig = live + safe.map(i => (i.uid || i.id) + (i.ammoCount || '')).join();
    if (sig === raidMark.sig) return GameStorage.touchRaid(raidMark.id);
    raidMark.live = live;
    raidMark.sig = sig;
    GameStorage.touchRaid(raidMark.id, { live, safe: safe.map(i => ({ ...i })), partsOut: Object.keys(raidLedger.boundOut).filter(k => raidLedger.boundOut[k]) });
  }
  // 离开前给界面看的代价：none 不在突袭｜free 无损｜lost 按阵亡结算
  function leaveTerms() {
    if (!running || !raidMark || extractingAnim || player.hp <= 0) return { kind: 'none' };
    beatRaidMark(true);
    const gear = [player.weaponCfg, player.helmetCfg, player.armorCfg, player.backpackCfg, player.rigCfg].filter(Boolean).map(g => g.name);
    const loot = sumValue(lootIn(boxItems())) + sumValue(wornHaul());
    return { kind: raidMark.live ? 'lost' : 'free', left: Math.ceil(freeLeaveLeft()), gear, loot, novice: noviceRaid, safe: safeGrid ? safeGrid.items.length : 0, rp: noviceRaid || GameStorage.get().rankedEnabled === false ? 0 : Math.round(-20 * extractRankMult()) };
  }
  function leaveRaid() {
    if (leaveTerms().kind !== 'lost') return stopToLobby();
    lastHit = null;
    finishExtraction(false, '中途离开 · 按阵亡结算');
  }
  window.addEventListener('beforeunload', e => {
    if (leaveTerms().kind !== 'lost') return;
    e.preventDefault();
    e.returnValue = '';
  });
  window.addEventListener('pagehide', () => beatRaidMark(true));

  // ==================== END RAID / MATCH ====================
  function finishExtraction(success, title) {
    raidMark = null;
    GameStorage.closeRaid();
    // 撤離經濟：先快照本局出擊裝備（陣亡分支會清空 save.equipped*）
    const _econGear = { weaponId: player.weaponId || '', helmetId: player.helmetCfg ? player.helmetCfg.id : '', armorId: player.armorCfg ? player.armorCfg.id : '', backpackId: player.backpackCfg ? player.backpackCfg.id : '' };
    const _econEligible = mode === 'extraction' && !tutorialActive;
    const lostGear = success ? [] : [player.weaponCfg, player.helmetCfg, player.armorCfg, player.backpackCfg, player.rigCfg].filter(Boolean).map(g => g.name);
    const lostItems = success ? 0 : ((rigGrid && rigGrid.items) || []).length + bagGrid.items.length;
    // 本局收获只算一次：下面的生涯纪录、排位分、经济结算与清单都读 haul
    const haul = success ? lootIn(boxItems().concat(safeGrid.items)).concat(wornHaul()) : lootIn(safeGrid.items);
    const haulVal = sumValue(haul);
    const cSave = GameStorage.get();
    if (!cSave.career) cSave.career = { kills: 0, deaths: 0, raids: 0, extractions: 0, bestLootValue: 0 };
    if (_econEligible) GameStorage.noteNoviceRaid(success, { kills: player.kills, value: success ? haulVal : 0 });
    cSave.career.raids = (cSave.career.raids || 0) + 1;
    const firstOut = success && _econEligible && !(cSave.career.extractions > 0);
    if (firstOut) {
      cSave.credits += 20000;
      if (!cSave.gearTickets) cSave.gearTickets = { basic: 1, elite: 0, legend: 0, lastBasicRefillAt: Date.now() };
      cSave.gearTickets.elite = (cSave.gearTickets.elite || 0) + 1;
    }
    const rigLoot = (rigGrid && Array.isArray(rigGrid.items)) ? rigGrid.items : [];
    if (success) {
      cSave.career.extractions = (cSave.career.extractions || 0) + 1;
      if (haulVal > (cSave.career.bestLootValue || 0)) cSave.career.bestLootValue = haulVal;
    }
    endMatchInput();
    if (tutorialActive) {
      tutorialActive = false;
      const tb = document.getElementById('tutorial-hud-banner');
      if (tb) tb.classList.add('hidden');
    }
    if (typeof syncTutorialHighlights === 'function') syncTutorialHighlights(false, -1);
    const rqb = document.getElementById('range-quick-bar');
    if (rqb && mode !== 'range') rqb.classList.add('hidden');
    const sr = document.getElementById('hud-sound-radar');
    if (sr) sr.innerHTML = '';
    if (animId) cancelAnimationFrame(animId);
    flushCombatSave();

    const save = GameStorage.get();
    const newlyUnlocked = [], online = inRoom(), soloLoot = [];
    // 每件东西照来源决定去向：自己带的回原位，联机所得进联机仓库，单人所得一律进单人仓库
    const pack = ({ carried, fromRoom, modCarried, modRoom, searched, _rigPreloaded, ...it }) => it;
    const loose = it => { const { gx, gy, ...rest } = pack(it); return rest; };
    const toRoom = it => ({ ...it, firVerified: true, exchangeBought: false });
    // 单人局里枪与配件来源不同就拆开：自带枪上搜来的配件进单人仓，搜来的枪上自带的配件退回仓库
    const splitGun = gun => {
      if (online || !gun || gun.gearType !== 'weapon' || gun.fromRoom) return gun;
      const mods = { ...(gun.mods || {}) };
      if (gun.carried) {
        soloLoot.push(...lootPartsOn(gun).filter(isSoloLoot));
        for (const [slot, own] of Object.entries(gun.modCarried || {})) if (!own && !(gun.modRoom || {})[slot]) mods[slot] = 'none';
      } else {
        for (const [slot, own] of Object.entries(gun.modCarried || {})) {
          if (!own || !mods[slot] || mods[slot] === 'none') continue;
          const key = slot + ':' + mods[slot], bound = key in raidLedger.boundOut;
          if (bound) raidLedger.boundOut[key] = true;
          save.stash.push(GameData.makeAttachmentItem(slot, mods[slot], bound ? { bound: true, value: 0 } : {}));
          mods[slot] = 'none';
        }
      }
      return { ...gun, mods };
    };
    const boxes = (success ? [['rig', rigLoot], ['bag', bagGrid.items], ['safe', safeGrid.items]] : [['safe', safeGrid.items]])
      .map(([box, items]) => [box, items.filter(Boolean).map(splitGun)]);
    if (!Array.isArray(save.soloStash)) save.soloStash = [];
    let settleMods = player.weaponMods, settleWeapon = player.weaponId, settleMag = player.magId;
    if (success) {
      const wear = {}, gun = splitGun(wornGun());
      if (gun) settleMods = gun.mods;
      for (const slot of HAUL_SLOTS) {
        const id = wornId(slot), item = slot === 'weapon' ? gun : id && { gearType: slot, gearId: id, carried: !!raidLedger.slotCarried[slot], fromRoom: !!(raidLedger.slotRoom || {})[slot] };
        wear[slot] = id;
        if (!id || !isSoloLoot(item)) continue;
        // 单人局新拿的装备就算还穿在身上也进单人仓；背包里若有原本那件，替玩家换回去
        soloLoot.push(slot === 'weapon' ? gun : makeRaidGearItem(slot, id));
        wear[slot] = '';
        for (const [, items] of boxes) {
          const i = items.findIndex(it => it.carried && it.gearType === slot);
          if (i < 0) continue;
          const [own] = items.splice(i, 1);
          wear[slot] = own.gearId;
          if (slot === 'weapon') settleMods = { ...GameData.emptyMods(), ...(own.mods || {}) };
          break;
        }
      }
      for (const [slot, worn, owned] of [['weapon', 'equippedWeapon', 'ownedWeapons'], ['helmet', 'equippedHelmet', 'ownedHelmets'], ['armor', 'equippedArmor', 'ownedArmors'], ['backpack', 'equippedBackpack', 'ownedBackpacks'], ['rig', 'equippedRig', 'ownedRigs']]) {
        const id = save[worn] = wear[slot];
        if (!Array.isArray(save[owned])) save[owned] = [];
        if (id && !save[owned].includes(id)) save[owned].push(id);
      }
      settleWeapon = wear.weapon;
      settleMag = wear.magazine;
    } else {
      // HARDCORE EXTRACTION LOSS: Equipped gun, attachments, ammo, helmet, armor, backpack are ALL LOST on death!
      GameStorage.dropWornGear();
      if (noviceRaid) save.noviceKitDue = true; // 按开局时的资格补装，第三局阵亡也算
    }
    // 弹挂里剩的子弹：单人所得另外装盒，其余写回自己的弹药
    let settleRoundsLeft = raidLedger.infAmmo ? raidLedger.entry.rounds : (player.mag + player.reserve);
    if (success && !online && !raidLedger.infAmmo) {
      const boxed = wornHaul().filter(it => it.gearType === 'ammo' && !it.fromRoom);
      soloLoot.push(...boxed);
      settleRoundsLeft -= boxed.reduce((n, it) => n + it.ammoCount, 0);
    }
    // 进场时胸挂里的弹匣与子弹已并进备弹。不论现在放在哪一格，都只能用剩下的发数回填；
    // 中途换过弹种的，原来那些子弹早已退回背包，弹匣就是空的
    if (!raidLedger.infAmmo && (raidLedger.rigEntryRounds || 0) > 0) {
      const curAid = player.ammoCfg ? player.ammoCfg.id : '';
      const refill = src => {
        if (!src._rigPreloaded) return src;
        const it = { ...src }, isMag = it.gearType === 'magazine', aid = isMag ? it.ammoId || it.loadedAmmoId || '' : it.gearId;
        const had = Math.max(0, Number(isMag ? it.rounds ?? it.loadedRounds : it.ammoCount ?? it.ammoAmt) || 0);
        const n = !curAid || !aid || aid === curAid ? Math.min(had, settleRoundsLeft) : 0;
        settleRoundsLeft -= n;
        if (isMag) it.rounds = it.loadedRounds = it.ammoCount = n;
        else if (n > 0) GameData.setAmmoCount(it, n);
        return isMag || n > 0 ? it : null;
      };
      for (const box of boxes) box[1] = box[1].map(refill).filter(Boolean);
    }
    GameStorage.settleRaidLoadout({
      success, entry: raidLedger.entry, weaponId: settleWeapon, mods: settleMods, magId: settleMag,
      ammoId: raidLedger.infAmmo ? raidLedger.entry.ammoId : (player.ammoCfg ? player.ammoCfg.id : ''),
      rounds: settleRoundsLeft,
      partsOut: Object.keys(raidLedger.boundOut).filter(k => raidLedger.boundOut[k])
    });
    if (success) {
      save.rigItems = [];
      save.backpackItems = [];
    }
    for (const [box, items] of boxes) {
      const home = box === 'rig' ? save.rigItems : box === 'bag' ? save.backpackItems : save.stash;
      for (const it of items) {
        if (it.carried && !online) home.push(box === 'safe' ? loose(it) : pack(it));
        else if (isSoloLoot(it)) soloLoot.push(it);
        else {
          const v = toRoom(box === 'safe' ? loose(it) : pack(it));
          if (box === 'bag' && v.unlockArmorId && !save.ownedArmors.includes(v.unlockArmorId)) {
            save.ownedArmors.push(v.unlockArmorId);
            newlyUnlocked.push('🛡️ ' + v.name);
          }
          if (box === 'bag' && v.unlockWeaponId && !save.ownedWeapons.includes(v.unlockWeaponId)) {
            save.ownedWeapons.push(v.unlockWeaponId);
            newlyUnlocked.push('🔫 ' + v.name);
          }
          if (v.id && GameStorage.recordLootDiscovery) GameStorage.recordLootDiscovery(v.id, true);
          home.push(v);
        }
      }
    }
    // Solo mode items go STRICTLY into isolated Solo Stash (never shared with Multiplayer!)
    for (const it of soloLoot) {
      const v = toRoom(loose(it));
      if (v.id && GameStorage.recordLootDiscovery) GameStorage.recordLootDiscovery(v.id, true);
      save.soloStash.push(v);
    }
    // 换回原本的背包与胸挂后格子可能变小，放不下的退回仓库
    if (success && save.equippedRig !== wornId('rig') && GameStorage.settleRig) GameStorage.settleRig(save);
    if (success && save.equippedBackpack !== wornId('backpack') && GameStorage.settleBackpack) GameStorage.settleBackpack(save);
    if (success && online && Array.isArray(save.stash)) {
      const carriedIds = new Set([save.equippedWeapon, save.equippedHelmet, save.equippedArmor, save.equippedBackpack].filter(Boolean));
      save.stash.forEach(st => {
        if (st && st.gearId && carriedIds.has(st.gearId)) { st.firVerified = true; st.exchangeBought = false; }
      });
    }

    if (success) {
      save.stats.extractions = (save.stats.extractions || 0) + 1;
      GameAudio.extractSuccess();
    }
    if (!save.stats.modeStats) {
      save.stats.modeStats = {
        extraction: { kills: 0, extractions: 0, matches: 0 },
        arena: { kills: 0, wins: 0, matches: 0 },
        bomb: { kills: 0, wins: 0, matches: 0 }
      };
    }
    if (!save.stats.modeStats.extraction) save.stats.modeStats.extraction = { kills: 0, extractions: 0, matches: 0 };
    save.stats.modeStats.extraction.matches = (save.stats.modeStats.extraction.matches || 0) + 1;
    save.stats.modeStats.extraction.kills = (save.stats.modeStats.extraction.kills || 0) + player.kills;
    if (success) save.stats.modeStats.extraction.extractions = (save.stats.modeStats.extraction.extractions || 0) + 1;
    const extMs = save.stats.modeStats.extraction;

    const mCfg = (GameData.MAPS && GameData.MAPS[currentMapId]) || { rankMult: 1.0, name: '断层战区' };
    const rankMult = extractRankMult();
    const rankedOn = save.rankedEnabled !== false;
    // 排位分跟贡献走：带出价值、击倒、合约、生存时间；什么都没做就撤离不加分
    const rpWhy = [];
    let rpDelta = 0;
    const addRp = (raw, text) => {
      const n = Math.round(raw * rankMult);
      if (n) { rpDelta += n; rpWhy.push(`${text} ${n > 0 ? '+' : ''}${n}`); }
    };
    const contractDone = !!(activeContract && activeContract.done);
    if (!rankedOn) rpWhy.push('排位开关已关闭');
    else if (assistUsed && success) rpWhy.push('本局用过战斗辅助，不计排位分');
    else if (!success) { if (noviceRaid) rpWhy.push('新手保护，不扣分'); else addRp(-20, '阵亡'); }
    else if (haulVal < 2000 && !player.kills && !contractDone) rpWhy.push('没带出战利品也没有击倒，不加分');
    else {
      addRp(18, '撤离');
      addRp(Math.min(40, Math.sqrt(haulVal) / 6), '带出价值');
      addRp(Math.min(96, player.kills * 12), '击倒');
      addRp(contractDone ? 20 : 0, '合约');
      addRp(Math.min(10, Math.floor(Math.max(0, 600 - raidTimeLeft) / 60) * 2), '生存时间');
    }
    const rpBefore = GameStorage.rankOf('extraction', save);
    save.stats.rankByMode.extraction = Math.max(0, rpBefore + rpDelta);
    rpDelta = save.stats.rankByMode.extraction - rpBefore;
    save.stats.rankPoints = save.stats.rankByMode.extraction;
    if (!save.battlePass) save.battlePass = { xp: 0, premium: false, claimedFree: [], claimedPaid: [] };
    const bpGain = (success ? 80 : 35) + player.kills * 15;
    save.battlePass.xp = (save.battlePass.xp || 0) + bpGain;
    if (GameStorage.recordMissionProgress) {
      GameStorage.recordMissionProgress({ matches: 1, kills: player.kills, extractions: success ? 1 : 0 });
    }
    const rankInfo = GameData.getRankInfo ? GameData.getRankInfo(save.stats.rankByMode.extraction).cur : { icon: '✦', name: '微尘行者' };
    let _econRes = { lines: [] };
    if (_econEligible && GameStorage.settleExtractionEconomy) {
      try {
        const _d = getExtractDiffCfg();
        _econRes = GameStorage.settleExtractionEconomy({ success, diffId: (_d && _d.id) || 'stable', gear: _econGear, haulValue: haulVal });
      } catch (e) { console.warn('[撤離經濟] 結算失敗', e); }
    }
    GameStorage.settleAfterRaid(); // 結算頁可直接開一鍵整裝：先併回留庫彈藥
    GameStorage.save();
    try {
      if (player.weaponId) {
        const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
        fetch(base + '/api/market/telemetry', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ weaponId: player.weaponId, kills: player.kills || 0, deaths: success ? 0 : 1 })
        }).catch(() => {});
      }
    } catch { }

    const tally = list => `${list.length} 件 · ✦${sumValue(list).toLocaleString()}`;
    const stashDest = online ? '🌐 多人正式仓库 (已获局内认证可上架交易行)' : '🎯 单人仓库（联机时用另一个仓库）';
    // 中途断线转单机：断线前后的东西分开列
    const roomHaul = haul.filter(i => i.fromRoom), destRows = raidLedger.solo
      ? [{ label: '断线前取得 → 联机仓库', value: tally(roomHaul) }, { label: '转单机后取得 → 单人仓库', value: tally(haul.filter(i => !i.fromRoom)) }]
      : success ? [{ label: '带出物品去向', value: stashDest }] : [];
    const unlockNote = newlyUnlocked.length > 0 ? ` · 永久解锁：${newlyUnlocked.join('、')}` : '';
    if (window.GameUI) {
      const recap = success ? null : deathRecap();
      presentResult(success ? '' : 'outroLose', { tag: '断层突袭', title: '行动失败', line: killerLine() || title }, {
        success,
        badge: success ? '跃迁撤离成功' : '断层阵亡（装备遗失）',
        title: title + unlockNote,
        stats: [
          ...(success
            ? [...(firstOut ? [{ label: '首次撤离奖励', value: '✦20,000 ＋ 精锐券' }] : []), ...destRows]
            : [
              ...(lastHit && player.hp <= 0 && !recap ? [{ label: '击败你的敌人', value: [escHudText(lastHit.name), lastHit.weapon, lastHit.dist ? lastHit.dist + ' 米' : '', lastHit.head ? '爆头' : ''].filter(Boolean).join(' · ') }] : []),
              { label: '损失装备', value: (lostGear.length ? lostGear.join('、') : '无') + (lostItems ? `，另有 ${lostItems} 件物品` : '') }
            ]),
          { label: success ? '带出战利品估值' : '安全箱保住的战利品', value: '✦' + haulVal.toLocaleString() },
          { label: '本局击败', value: player.kills },
          { label: rankedOn ? `断层突袭独立排位分 (×${+rankMult.toFixed(2)})` : '断层突袭排位 (未开排位)', value: `${rpDelta >= 0 ? '+' : ''}${rpDelta} 分 (${rankInfo.icon} ${rankInfo.name} · ${save.stats.rankByMode.extraction} 分)` },
          ...(rpWhy.length ? [{ label: '排位分怎么来的', value: rpWhy.join(' · ') }] : []),
          { label: '断层突袭累计战绩', value: `成功撤离 ${extMs.extractions} 次 · 击杀 ${extMs.kills} 人 · 出击 ${extMs.matches} 场` },
          { label: '安全箱保全', value: safeGrid.items.length + ' 件' },
          { label: '本局手册积分', value: `+${bpGain} BP XP` },
          ...((_econRes && _econRes.lines) || [])
        ],
        items: haul,
        recap,
        modeKey: 'extraction',
        bpGain,
        rpDelta
      });
    }
  }

  // ==================== 5v5 BOMB DEMOLITION LOGIC ====================
  function getNearbyBombSite() {
    if (!mapData || !Array.isArray(mapData.bombSites)) return null;
    for (const s of mapData.bombSites) {
      if (Math.hypot(player.pos.x - s.x, player.pos.z - s.z) <= s.radius) return s;
    }
    return null;
  }

  function tryStartPlantBomb() {
    if (mode !== 'bomb' || bombState.planted || bombState.roundResetTimer > 0 || player.hp <= 0) return;
    const site = getNearbyBombSite();
    if (!site) {
      showToast(`⚠️ 进到 A 点或 B 点光环内，再${isMobileTouchUI() ? '点互动键' : `按 ${formatBindLabel('interact')}`}安包！`);
      return;
    }
    bombState.planting = true;
    bombState.site = site;
    showToast(`💣 正在 ${site.id} 点安装星核爆破弹（3秒，请勿离开光环）...`);
  }

  function checkBombRoundEnd() {
    if (mode !== 'bomb' || bombState.roundResetTimer > 0) return;
    const totalEnemies = bots.filter(b => b.team === 'enemy').length + (isMultiplayer ? Object.values(remotePlayers).filter(r => r && !r.friendly).length : 0);
    if (totalEnemies <= 0) return;
    const humanEnemies = isMultiplayer ? Object.values(remotePlayers).filter(r => r && r.alive && !r.friendly).length : 0;
    const humanAllies = isMultiplayer ? Object.values(remotePlayers).filter(r => r && r.alive && r.friendly).length : 0;
    const aliveEnemies = bots.filter(b => b.alive && b.team === 'enemy').length + humanEnemies;
    const aliveAllies = bots.filter(b => b.alive && b.team === 'ally').length + humanAllies + (player.hp > 0 ? 1 : 0);

    if (aliveEnemies === 0) {
      endBombRound(true, '敌方防守全灭 · 我方拿下本回合！');
    } else if (aliveAllies === 0 && !bombState.planted) {
      endBombRound(false, '我方进攻全灭 · 敌方拿下本回合！');
    }
  }

  let bombFinishTimer = null;
  function clearBombFinishTimer() {
    if (bombFinishTimer !== null) clearTimeout(bombFinishTimer);
    bombFinishTimer = null;
  }
  // 决胜回合：先锁住 roundResetTimer 防止 updateBombMode 每帧重入
  function scheduleBombFinish(win) {
    bombState.roundResetTimer = 3.2;
    clearBombFinishTimer();
    bombFinishTimer = setTimeout(() => { bombFinishTimer = null; finishArena(win); }, 1200);
  }

  function endBombRound(blueWon, reason) {
    if (bombState.roundResetTimer > 0) return;
    if (blueWon) blueScore++;
    else redScore++;
    GameAudio.extractSuccess();
    showToast(`🏆 ${reason}（比分 ${blueScore} : ${redScore}）`);
    if (player.weaponId) {
      const rSave = GameStorage.get();
      if (!rSave.weaponXp) rSave.weaponXp = {};
      rSave.weaponXp[player.weaponId] = (rSave.weaponXp[player.weaponId] || 0) + 15;
      GameStorage.save();
    }
    if (blueScore >= arenaTarget) {
      const bSave = GameStorage.get();
      bSave.weaponXpCards = (bSave.weaponXpCards || 0) + 3;
      GameStorage.save();
      showToast('💣 5v5 爆破胜利奖励：+3 🎟️ 武器经验卡！');
      scheduleBombFinish(true);
      return;
    }
    if (redScore >= arenaTarget) {
      const bSave = GameStorage.get();
      bSave.weaponXpCards = (bSave.weaponXpCards || 0) + 1;
      GameStorage.save();
      showToast('💣 5v5 爆破完赛奖励：+1 🎟️ 武器经验卡！');
      scheduleBombFinish(false);
      return;
    }
    bombState.roundResetTimer = 3.2;
  }

  function resetBombRound() {
    if (bombState.bombMesh && scene) scene.remove(bombState.bombMesh);
    if (bombPhaseRing && scene) { scene.remove(bombPhaseRing); bombPhaseRing = null; }
    bombState.round++;
    bombState.planted = false;
    bombState.site = null;
    bombState.plantProgress = 0;
    bombState.planting = false;
    bombState.detonateTimer = 30.0;
    bombState.beepAccum = 0;
    bombState.bombMesh = null;
    bombCash += 2100;
    rollBombAnomaly();

    player.hp = player.maxHp;
    hurtLog = [];
    player.armor = player.maxArmor;
    placeAtTeamBase(68);
    resetPlayerMotion();
    player.pitch = 0;
    if (player.weaponCfg) {
      player.mag = player.weaponCfg.magSize;
      player.reserve = player.weaponCfg.reserve;
    }

    bots.forEach(b => { if (b.mesh && scene) scene.remove(b.mesh); });
    spawnBots();
    thirdPerson = canUseThirdPerson();
    player3pWalkPhase = 0;
    rebuildPlayer3pMesh();
    syncCamViewButton();
    const camToggleBtn = document.getElementById('btn-toggle-cam-view');
    if (camToggleBtn && !camToggleBtn._bound) {
      camToggleBtn._bound = true;
      camToggleBtn.addEventListener('click', e => {
        if (document.body.classList.contains('hud-layout-editing')) return;
        e.stopPropagation();
        toggleThirdPersonView();
      });
    }
    updateHudStatic();
    showToast(`⚔️ 第 ${bombState.round} 回合开始！进攻 α / β 包点安装星核爆破弹！`);
  }

  function updateBombMode(dt) {
    (mapData.bombSites || []).forEach(s => fadeBeam(s.beam, s.x, s.z, 4.4));
    if (bombState.roundResetTimer > 0) {
      bombState.roundResetTimer -= dt;
      if (bombState.roundResetTimer <= 0) resetBombRound();
      return;
    }

    const site = getNearbyBombSite();

    if (!bombState.planted) {
      if (site && player.hp > 0 && !invOpen) {
        showInteractPrompt('💣', `安装星核爆破弹（${site.id} 点）`);
        setMobileInteractBtn(true, `💣 安装爆破弹 (${site.id} 点)`);
      } else {
        hideInteractPrompt();
        setMobileInteractBtn(false);
      }

      if (bombState.planting) {
        if (!site || player.hp <= 0) {
          bombState.planting = false;
          bombState.plantProgress = 0;
          hideExtractBox();
        } else {
          const plantNeed = player.bombKit === 'defuse_kit' ? 1.8 : 3.0;
          bombState.plantProgress += dt;
          const pct = Math.min(100, (bombState.plantProgress / plantNeed) * 100);
          showExtractBox(pct, `💣 安装中 ${Math.max(0, plantNeed - bombState.plantProgress).toFixed(1)}s`);
          if (bombState.plantProgress >= plantNeed) {
            bombState.planting = false;
            bombState.planted = true;
            bombState.detonateTimer = (bombAnomaly && bombAnomaly.id === 'fast_detonate') ? 22.0 : 30.0;
            hideExtractBox();
            const bm = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.45, 0),
              new THREE.MeshBasicMaterial({ color: 0xff2a44 })
            );
            bm.position.set(player.pos.x, 0.55, player.pos.z);
            scene.add(bm);
            bombState.bombMesh = bm;
            // Spawn Original 12m Post-Plant 3D Gold-Crimson Phase Field!
            if (bombPhaseRing && scene) scene.remove(bombPhaseRing);
            bombPhaseRing = new THREE.Mesh(
              new THREE.RingGeometry(11.6, 12.2, 32),
              new THREE.MeshBasicMaterial({ color: 0xffc838, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
            );
            bombPhaseRing.rotation.x = -Math.PI / 2;
            bombPhaseRing.position.set(player.pos.x, 0.08, player.pos.z);
            scene.add(bombPhaseRing);
            bombCash += 600;
            addResonanceCharge(50);
            renderAnomalyAndEconomyPill();
            GameAudio.scan();
            showToast(`💣 星核包已在 ${site.id} 点安放！12米「星蚀相位场」展开（场内杀敌 -3秒引爆，倒计时 ${bombState.detonateTimer}s）！`);
            bots.forEach(b => {
              if (b.alive && b.team === 'enemy') b.targetPos.set(bm.position.x, 0, bm.position.z);
            });
          }
        }
      }
    } else {
      hideInteractPrompt();
      setMobileInteractBtn(false);
      bombState.detonateTimer -= dt;
      bombState.beepAccum += dt;
      const beepInterval = bombState.detonateTimer < 8 ? 0.35 : 1.0;
      if (bombState.beepAccum >= beepInterval) {
        bombState.beepAccum = 0;
        GameAudio.extractTick();
      }
      if (bombState.bombMesh) {
        bombState.bombMesh.rotation.y += dt * 5;
        bombState.bombMesh.scale.setScalar(1 + Math.sin(performance.now() * 0.015) * 0.2);
      }
      if (bombState.detonateTimer <= 0) {
        GameAudio.explode();
        if (bombState.bombMesh) {
          const blast = new THREE.Mesh(
            new THREE.SphereGeometry(1.5, 12, 10),
            new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.92 })
          );
          blast.position.copy(bombState.bombMesh.position);
          scene.add(blast);
          activeExplosions.push({ mesh: blast, life: 0.9, maxLife: 0.9, maxScale: 16 });
        }
        endBombRound(true, '💥 星核爆破弹成功引爆！我方赢得本回合！');
      }
    }
  }

  function checkBattleRoyaleWin() {
    if (mode !== 'br' || !running || player.hp <= 0) return;
    if (brTotalContestants < 2) return;
    const aliveBots = bots.filter(b => b.alive && b.team !== 'ally').length;
    const alivePeers = isMultiplayer ? Object.values(remotePlayers).filter(r => r.alive && !r.friendly).length : 0;
    if (aliveBots + alivePeers === 0) {
      finishBattleRoyale(true, 1);
    }
  }

  function finishBattleRoyale(win, placement = 1) {
    if (!running) return;
    endMatchInput();
    const rqb = document.getElementById('range-quick-bar');
    if (rqb) rqb.classList.add('hidden');
    const sr = document.getElementById('hud-sound-radar');
    if (sr) sr.innerHTML = '';
    if (animId) cancelAnimationFrame(animId);
    flushCombatSave();

    const save = GameStorage.get();
    if (!save.stats.modeStats) save.stats.modeStats = {};
    if (!save.stats.modeStats.br) save.stats.modeStats.br = { kills: 0, wins: 0, matches: 0 };
    const ms = save.stats.modeStats.br;
    ms.matches = (ms.matches || 0) + 1;
    ms.kills = (ms.kills || 0) + player.kills;
    if (win) ms.wins = (ms.wins || 0) + 1;

    const rankedOn = save.rankedEnabled !== false && !(assistUsed && win);
    const rawRp = win ? (65 + player.kills * 6) : (placement <= 5 ? (20 + player.kills * 4) : (-12 + player.kills * 3));
    const rpDelta = rankedOn ? rawRp : 0;
    save.stats.rankByMode.br = Math.max(0, GameStorage.rankOf('br', save) + rpDelta);
    if (!save.battlePass) save.battlePass = { xp: 0, premium: false, claimedFree: [], claimedPaid: [] };
    const bpGain = (win ? 95 : 40) + player.kills * 15;
    save.battlePass.xp = (save.battlePass.xp || 0) + bpGain;
    if (GameStorage.recordMissionProgress) {
      GameStorage.recordMissionProgress({ matches: 1, kills: player.kills, wins: win ? 1 : 0 });
    }
    const rankInfo = GameData.getRankInfo ? GameData.getRankInfo(save.stats.rankByMode.br).cur : { icon: '✦', name: '微尘行者' };
    GameStorage.save();
    if (win) GameAudio.extractSuccess();

    if (window.GameUI) {
      presentResult(win ? 'outroWin' : 'outroLose', win
        ? { tag: '星蚀猎场', title: '终环冠军', line: `${brTotalContestants} 人中最后的幸存者 · 淘汰 ${player.kills}` }
        : { tag: '星蚀猎场', title: `第 ${placement} 名`, line: killerLine() }, {
        success: win,
        badge: win ? '🏆 星蚀猎场冠军 (#1)' : `🪂 猎场淘汰 · 第 #${placement} 名`,
        title: win ? '制霸终环 · 独掌星冕！' : `本局名次：#${placement} / ${brTotalContestants}`,
        stats: [
          win || !lastHit || player.hp <= 0
            ? { label: '最终排名', value: `#${placement} / ${brTotalContestants}` }
            : { label: '淘汰你的对手', value: [escHudText(lastHit.name), lastHit.weapon, lastHit.dist ? lastHit.dist + ' 米' : '', lastHit.head ? '爆头' : ''].filter(Boolean).join(' · ') },
          { label: '本局淘汰', value: player.kills },
          { label: rankedOn ? '猎场独立排位分' : '猎场排位 (未开排位)', value: `${rpDelta >= 0 ? '+' : ''}${rpDelta} 分 (${rankInfo.icon} ${rankInfo.name} · ${save.stats.rankByMode.br} 分)` },
          { label: '猎场累计战绩', value: `夺冠 ${ms.wins} 次 · 淘汰 ${ms.kills} 人 · 共 ${ms.matches} 场` },
          { label: '本局手册积分', value: `+${bpGain} BP XP` }
        ],
        recap: win ? null : deathRecap(),
        items: []
      });
    }
  }

  function finishArena(win) {
    if (!running) return; // 防重入：同一局只结算一次
    endMatchInput();
    if (tutorialActive) {
      tutorialActive = false;
      const tb = document.getElementById('tutorial-hud-banner');
      if (tb) tb.classList.add('hidden');
    }
    if (typeof syncTutorialHighlights === 'function') syncTutorialHighlights(false, -1);
    const rqb = document.getElementById('range-quick-bar');
    if (rqb && mode !== 'range') rqb.classList.add('hidden');
    const sr = document.getElementById('hud-sound-radar');
    if (sr) sr.innerHTML = '';
    if (animId) cancelAnimationFrame(animId);
    flushCombatSave();

    const save = GameStorage.get();
    const isDuel = mode === 'duel';
    const isBomb = mode === 'bomb';
    // Non-extraction modes (Deathmatch / Bomb / Duel) NEVER award Extraction credits! They ONLY award their own independent Rank Points!
    if (win && !isDuel) {
      save.stats.arenaWins = (save.stats.arenaWins || 0) + 1;
      GameAudio.extractSuccess();
    } else if (win) {
      GameAudio.extractSuccess();
    }
    const mCfg = (GameData.MAPS && GameData.MAPS[currentMapId]) || { rankMult: 1.0 };
    const rankMult = mCfg.rankMult != null ? mCfg.rankMult : 1.0;
    const rankedOn = !isDuel && (save.rankedEnabled !== false) && !(assistUsed && win); // 1v1 Duel has NO Ranked system!
    const rawRp = win ? (isBomb ? 50 : (45 + player.kills * 5)) : -15;
    const rpDelta = rankedOn ? Math.round(rawRp * rankMult) : 0;
    const modeKey = isBomb ? 'bomb' : (isDuel ? 'duel' : 'arena');
    const modeRankLabel = isDuel ? '1v1 单挑 (无排位系统)' : (isBomb ? '5v5 爆破独立排位分' : '4v4 死斗独立排位分');
    if (!save.stats.modeStats) {
      save.stats.modeStats = {
        extraction: { kills: 0, extractions: 0, matches: 0 },
        arena: { kills: 0, wins: 0, matches: 0 },
        bomb: { kills: 0, wins: 0, matches: 0 }
      };
    }
    let modeRecordStr = '';
    if (!isDuel) {
      save.stats.rankByMode[modeKey] = Math.max(0, GameStorage.rankOf(modeKey, save) + rpDelta);
      if (!save.stats.modeStats[modeKey]) save.stats.modeStats[modeKey] = { kills: 0, wins: 0, matches: 0 };
      const ms = save.stats.modeStats[modeKey];
      ms.matches = (ms.matches || 0) + 1;
      ms.kills = (ms.kills || 0) + player.kills;
      if (win) ms.wins = (ms.wins || 0) + 1;
      modeRecordStr = `击杀 ${ms.kills} 人 · 胜 ${ms.wins} 场 / 共 ${ms.matches} 场`;
    }
    let bpGain = 0;
    if (!isDuel) {
      if (!save.battlePass) save.battlePass = { xp: 0, premium: false, claimedFree: [], claimedPaid: [] };
      bpGain = (win ? 80 : 40) + player.kills * 15;
      save.battlePass.xp = (save.battlePass.xp || 0) + bpGain;
      if (GameStorage.recordMissionProgress) {
        GameStorage.recordMissionProgress({ matches: 1, kills: player.kills, wins: win ? 1 : 0 });
      }
    }
    const rankInfo = (!isDuel && GameData.getRankInfo) ? GameData.getRankInfo(GameStorage.rankOf(modeKey, save)).cur : { icon: '✦', name: '微尘行者' };
    GameStorage.save();
    try {
      if (player.weaponId) {
        const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
        fetch(base + '/api/market/telemetry', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ weaponId: player.weaponId, kills: player.kills || 0, deaths: player.deaths || 0 })
        }).catch(() => {});
      }
    } catch { }

    const resStats = [
      { label: '最终比分', value: `${blueScore} : ${redScore}` },
      { label: '你的击败 / 阵亡', value: `${player.kills} / ${player.deaths}` },
      { label: modeRankLabel, value: isDuel ? '纯娱乐单挑（无排位系统）' : `${rpDelta >= 0 ? '+' : ''}${rpDelta} 分 (${rankInfo.icon} ${rankInfo.name} · ${save.stats.rankByMode[modeKey]} 分)` }
    ];
    if (!isDuel) {
      resStats.push({ label: isBomb ? '5v5 爆破累计战绩' : '4v4 死斗累计战绩', value: modeRecordStr });
    }
    resStats.push(isDuel
      ? { label: '房间奖励', value: '纯切磋单挑房（不产出任何经验 / 货币 / 段位）' }
      : { label: '本局手册积分', value: `+${bpGain} BP XP（断层币仅在断层突袭产出）` }
    );

    if (window.GameUI) {
      presentResult(isDuel ? '' : (win ? 'outroWin' : 'outroLose'), {
        tag: isBomb ? '星核爆破' : '星穹演武', title: win ? '我方胜利' : '敌方胜利', line: `比分 ${blueScore} : ${redScore}`
      }, {
        success: win,
        badge: win ? (isBomb ? '5v5 爆破胜利' : (isDuel ? '单挑胜利' : '我方胜利')) : (isBomb ? '爆破惜败' : (isDuel ? '单挑惜败' : '敌方胜利')),
        title: win ? (isBomb ? '5v5 星核爆破获胜！' : (isDuel ? '1v1 单挑获胜！实力碾压！' : '星穹演武获胜！')) : '虽败犹荣，再战一局！',
        stats: resStats,
        recap: win ? null : deathRecap(),
        items: []
      });
    }
  }

  // ==================== 天空大氣增強（運行時注入，不改動 map.js） ====================
  // 在 map.js 建立好的 skyDome 材質上，非破壞性地補上動態體積雲、雙層太陽光暈
  // 與地平線階次。若 map.js 的 shader 結構改變而找不到注入點，會靜默降級不影響遊戲。
  let _skyTimeUniform = null;
  const _skyFogTmp = new THREE.Color();
  const SKY_ENHANCE_GLSL = [
    '  // ==== 星蝕大氣增強 v2：動態體積雲 + 雙層日暈 + 地平線階次 ====',
    '  float _h = clamp(d.y, 0.0, 1.0);',
    '  vec2 _skyUv = d.xz / max(0.14, d.y + 0.42);',
    '  float _ft = uTime * 0.010;',
    '  float _fbm = 0.0;',
    '  float _amp = 0.55;',
    '  for (int _i = 0; _i < 4; _i++) {',
    '    float _fi = float(_i);',
    '    vec2 _p = _skyUv * (1.6 + _fi * 2.1) + vec2(_ft * (1.0 + _fi * 0.35), _ft * 0.55);',
    '    _fbm += _amp * (0.5 + 0.5 * sin(_p.x * 1.7 + sin(_p.y * 1.3)) * cos(_p.y * 1.9 - _p.x * 0.7));',
    '    _amp *= 0.5;',
    '  }',
    '  float _cloud = smoothstep(0.52, 0.92, _fbm)',
    '                 * smoothstep(0.015, 0.24, _h)',
    '                 * (1.0 - smoothstep(0.52, 0.90, _h));',
    '  float _sunAmt = max(dot(d, normalize(uSunDir)), 0.0);',
    '  vec3 _cloudLit = mix(uHorizonColor, uSunColor, 0.30 + 0.45 * _sunAmt);',
    '  sky = mix(sky, _cloudLit * 1.06, _cloud * 0.40);',
    '  sky += uSunColor * pow(_sunAmt, 220.0) * 0.42;',
    '  sky += uSunColor * pow(_sunAmt, 26.0) * 0.11 * (0.86 + 0.14 * sin(uTime * 0.7));',
    '  sky += uHorizonColor * 0.06 * exp(-abs(_h - 0.06) * 14.0);',
    '  // ==== end ===='
  ].join('\n');

  function enhanceSkyAtmosphere() {
    _skyTimeUniform = null;
    const dome = mapData && mapData.skyDome;
    const mat = dome && dome.material;
    if (!mat || !mat.fragmentShader || !mat.uniforms) return;
    try {
      const u = mat.uniforms;
      if (!u.uTime) u.uTime = { value: 0 };
      _skyTimeUniform = u.uTime;
      // 同一材質只注入一次；換地圖會產生新材質，因此可重新注入。
      if (mat.userData && mat.userData.__eclipseSkyEnhanced) return;
      let fs = mat.fragmentShader;
      if (fs.indexOf('uniform float uTime;') < 0) fs = 'uniform float uTime;\n' + fs;
      const markers = [
        'gl_FragColor = vec4(sky, 1.0);',
        'gl_FragColor=vec4(sky,1.);',
        'gl_FragColor = vec4(sky,1.0);'
      ];
      let inserted = false;
      for (const m of markers) {
        if (fs.indexOf(m) >= 0) {
          fs = fs.replace(m, SKY_ENHANCE_GLSL + '\n' + m);
          inserted = true;
          break;
        }
      }
      if (!inserted) {
        const idx = fs.lastIndexOf('}');
        if (idx > 0) {
          fs = fs.slice(0, idx) + SKY_ENHANCE_GLSL + '\n' + fs.slice(idx);
          inserted = true;
        }
      }
      if (!inserted) return;
      mat.fragmentShader = fs;
      mat.needsUpdate = true;
      if (!mat.userData) mat.userData = {};
      mat.userData.__eclipseSkyEnhanced = true;
    } catch (e) {
      // 天空增強失敗時靜默降級，保留 map.js 原始天空。
      _skyTimeUniform = null;
    }
  }

  const VISUAL_PRESETS = {
    // 壓低過平環境光、提高平行主光與冷暖邊光對比，搭配新版真 HDR PMREM IBL 與 ACES Filmic 色調映射強化立體感與材質分層。
    delta: { exposure: 1.03, sunColor: 0xfff4e6, sunMult: 1.24, fillColor: 0x62beff, fillMult: 0.58, hemiMult: 0.78, horizonTint: 0x6fa8d8, sunGlow: 0xffe2b0 },
    dmz:   { exposure: 1.05, sunColor: 0xffddb0, sunMult: 1.34, fillColor: 0x82a4c2, fillMult: 0.48, hemiMult: 0.76, horizonTint: 0xc99c6b, sunGlow: 0xffc878 },
    cyber: { exposure: 1.00, sunColor: 0xdcf0ff, sunMult: 1.08, fillColor: 0x38bdf8, fillMult: 0.68, hemiMult: 0.74, horizonTint: 0x2b6cb0, sunGlow: 0x7dd3fc }
  };

  function applyVisualPipelinePreset() {
    const s = (window.GameStorage && GameStorage.get) ? GameStorage.get() : {};
    const p = VISUAL_PRESETS[s.visualPreset || 'delta'] || VISUAL_PRESETS.delta;
    if (renderer) renderer.toneMappingExposure = p.exposure;
    // 霧色溫跟隨場景 preset，強化遠景與天空的色階一致性（保留 anomaly 自訂的密度）。
    if (scene && scene.fog && scene.fog.isFogExp2 && p.horizonTint != null) {
      scene.fog.color.lerp(_skyFogTmp.set(p.horizonTint), 0.28);
    }
    if (mapData) {
      if (mapData.sunLight) {
        mapData.sunLight.color.setHex(p.sunColor);
        mapData.sunLight.intensity = (mapData.baseSunIntensity || 1.05) * p.sunMult;
      }
      if (mapData.fillLight) {
        mapData.fillLight.color.setHex(p.fillColor);
        mapData.fillLight.intensity = (mapData.baseFillIntensity || 0.62) * p.fillMult;
      }
      if (mapData.hemiLight && mapData.baseHemiIntensity != null) {
        // 极低画质没有环境反射，金属面会发黑，用天光补回来
        mapData.hemiLight.intensity = mapData.baseHemiIntensity * p.hemiMult * ((s.graphicsQuality || 'high') === 'min' ? 1.7 : 1);
      }
      if (mapData.skyDome && mapData.skyDome.material && mapData.skyDome.material.uniforms) {
        const u = mapData.skyDome.material.uniforms;
        if (u.uHorizonColor && mapData.baseHorizonColor) {
          u.uHorizonColor.value.copy(mapData.baseHorizonColor).lerp(_horizonTintTmp.set(p.horizonTint), 0.38);
        }
        if (u.uSunColor) u.uSunColor.value.setHex(p.sunGlow);
      }
    }
  }

  function isPhoneGfx() {
    return !!mobileMode || (typeof window.screen !== 'undefined' && Math.min(window.screen.width || 999, window.screen.height || 999) <= 520);
  }
  // 各档实际使用的渲染倍率。设置菜单的文字也读这里，标多少就是多少
  function qualityRatio(q) {
    const dpr = window.devicePixelRatio || 1;
    const map = isPhoneGfx()
      ? { min: Math.min(dpr, 0.70), low: Math.min(dpr, 0.90), medium: Math.min(dpr, 1.05), high: Math.min(dpr, 1.25), ultra: Math.min(dpr, 1.50) }
      : { min: 0.70, low: 0.90, medium: Math.min(1.10, Math.max(1, dpr)), high: Math.min(dpr, 1.5), ultra: Math.min(dpr, 2.0) };
    return map[q] || map.high;
  }

  function applyGraphicsSettings() {
    const s = (window.GameStorage && GameStorage.get) ? GameStorage.get() : {};
    const q = gfxQ = s.graphicsQuality || 'high';
    const dpr = window.devicePixelRatio || 1;
    const isMobGfx = isPhoneGfx();
    const devGfx = (typeof window !== 'undefined' && window.SZ_DEVICE) || {};
    let baseRatio = qualityRatio(q);
    if (devGfx.isLowEnd) baseRatio = Math.min(baseRatio, Math.min(dpr, 0.90));
    const enableShadows = !isMobGfx && (q === 'high' || q === 'ultra');
    if (renderer) {
      const vpGfx = window.getGameViewportSize ? window.getGameViewportSize() : { width: window.innerWidth, height: window.innerHeight };
      renderer.shadowMap.enabled = enableShadows;
      // 陰影維持每幀自動更新：機器人／車輛／全息投影會動，節流會讓陰影滯後。
      renderer.shadowMap.autoUpdate = true;
      // 手機允許動態解析度降到 0.70，桌機維持 0.85 保遠景辨識度。
      renderer.setPixelRatio(Math.max(q === 'min' ? 0.58 : (isMobGfx ? 0.70 : 0.85), baseRatio * dynamicPixelScale));
      renderer.setSize(vpGfx.width, vpGfx.height);
    }
    if (scene) scene.environment = q === 'min' ? null : studioEnv;
    if (camera) {
      const isBrFar = (mode === 'br');
      const baseFar = q === 'min' ? (isBrFar ? (isMobGfx ? 240 : 360) : (isMobGfx ? 170 : 240)) : isBrFar
        ? (isMobGfx ? (q === 'low' ? 300 : 420) : (q === 'low' ? 680 : 950))
        : (isMobGfx ? (q === 'low' ? 210 : 320) : (q === 'low' ? 380 : 620));
      const thArr = isBrFar
        ? (isMobGfx ? [420, 320, 240] : [950, 720, 520])
        : (isMobGfx ? [320, 235, 180] : [620, 460, 340]);
      const thFar = thermalTier > 0 ? thArr[thermalTier] : baseFar;
      const targetFar = Math.min(baseFar, thFar);
      if (Math.abs(camera.far - targetFar) > 1) {
        camera.far = targetFar;
        camera.updateProjectionMatrix();
      }
      // 极低画质不画远处楼群，用雾把裁切边缘盖住
      const fog = scene && scene.fog;
      if (fog && fog.isFogExp2) {
        if (fog.baseDensity == null) fog.baseDensity = fog.density;
        fog.density = fog.calm = q === 'min' ? Math.max(fog.baseDensity, 1.5 / targetFar) : fog.baseDensity;
      }
    }
    if (mapData && mapData.sunLight) {
      const sun = mapData.sunLight;
      sun.castShadow = enableShadows;
      const targetSize = q === 'ultra' ? 4096 : (q === 'high' ? 2048 : 1024);
      if (sun.shadow && (sun.shadow.mapSize.x !== targetSize || sun.shadow.mapSize.y !== targetSize)) {
        sun.shadow.mapSize.set(targetSize, targetSize);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
      // 抑制陰影痘與彼得潘效應，讓建築／地板立體感乾淨不破面。
      sun.shadow.bias = -0.00012;
      sun.shadow.normalBias = 0.025;
    }
    applyVisualPipelinePreset();
    // 自动换过画质后，暂停菜单与设置里的选项要跟着变
    for (const id of ['set-quality-select', 'pause-quality-select']) {
      const el = document.getElementById(id);
      if (el && el.value !== q) el.value = q;
    }
    const fpsEl = document.getElementById('hud-fps-pill');
    if (fpsEl) fpsEl.classList.toggle('hidden', s.showFps === false);
    document.getElementById('hud-live-ping-pill')?.classList.toggle('hidden', s.showFps === false);
    applyCrosshairStyle();
  }

  // ==================== MAIN UPDATE LOOP ====================
  let fpsFrameCount = 0;
  let fpsLastSample = 0;
  let lastRenderTime = -Infinity;

  const GFX_NAMES = { min: '极低', low: '流畅', medium: '高清', high: '超清', ultra: '极致原画' };
  // 第一次打真实对局时量几秒帧率，跑不动就换到合适的画质；玩家自己选过画质就不再动
  function probeGraphics(fps, s) {
    if (paused || document.hidden || mode === 'hall') return false;
    // 视窗被别的程序盖住时，浏览器会把画面压到每秒一两帧，那不是设备的能力
    if (!document.hasFocus()) { probeFps = []; return true; }
    if (s.gfxProbed) return recoverGraphics(fps, s);
    if (s.targetFps > 0 && s.targetFps < 50) return false;
    probeFps.push(fps);
    if (probeFps.length < 9) return true; // 开场头几次读数不算
    const mid = probeFps.slice(3).sort((a, b) => a - b)[3];
    const steps = Object.keys(GFX_NAMES), cur = steps.indexOf(s.graphicsQuality || 'high');
    const want = Math.min(cur, probePass ? (mid < 34 ? cur - 1 : cur) : mid < 18 ? 0 : mid < 30 ? 1 : mid < 48 ? 2 : cur);
    probeFps = [];
    if (want >= cur || want < 0) {
      s.gfxProbed = true;
      GameStorage.save();
      return true;
    }
    probePass++;
    if (mid <= 3 && !s.gfxSuspect) s.gfxSuspect = steps[cur];
    s.graphicsQuality = steps[want];
    if (want === 0 || probePass > 1) s.gfxProbed = true;
    GameStorage.save();
    dynamicPixelScale = 1;
    thermalTier = 0;
    applyGraphicsSettings();
    showToast(`这台设备约 ${mid} 帧，已换成「${GFX_NAMES[steps[want]]}」画质，暂停菜单可以改`);
    return true;
  }

  // 量到每秒两三帧多半是视窗被盖住，不是真的跑不动。之后若能稳定流畅，就换回原画质重新量一次（只重试一次）
  let steadyFps = 0;
  function recoverGraphics(fps, s) {
    if (!s.gfxSuspect || s.gfxSuspect === 'done') return false;
    steadyFps = fps >= 50 ? steadyFps + 1 : 0;
    if (steadyFps < 10) return false;
    steadyFps = 0;
    s.graphicsQuality = s.gfxSuspect;
    s.gfxSuspect = 'done';
    s.gfxProbed = false;
    probeFps = [];
    probePass = 0;
    GameStorage.save();
    applyGraphicsSettings();
    showToast(`帧率恢复了，画质改回「${GFX_NAMES[s.graphicsQuality] || '超清'}」`, true);
    return true;
  }

  let loopTick = 0;
  let simLast = true; // 长帧拆成多步时，是否为这一帧的最后一步
  function loop(now) {
    if (!running) return;
    animId = requestAnimationFrame(loop);
    loopTick++;

    const s = (window.GameStorage && GameStorage.get) ? GameStorage.get() : {};
    const cap = typeof s.targetFps === 'number' ? s.targetFps : 0;
    if (cap > 0) {
      const minInterval = 1000 / cap;
      const elapsed = now - lastRenderTime;
      // 容許瀏覽器時間戳微小誤差，提早到達的幀也必須推進排程。
      const steps = Math.floor((elapsed + 0.8) / minInterval);
      if (steps < 1) return;
      lastRenderTime = elapsed > 250 ? now : lastRenderTime + steps * minInterval;
    } else {
      lastRenderTime = now;
    }

    // Update live FPS readout every 400ms (+ mobile adaptive resolution guard)
    fpsFrameCount++;
    if (!fpsLastSample) fpsLastSample = now;
    if (now - fpsLastSample >= 400) {
      const fps = Math.round((fpsFrameCount * 1000) / (now - fpsLastSample));
      fpsFrameCount = 0;
      fpsLastSample = now;
      // 主動鎖幀時，以設定上限為準，避免穩定的 30 幀觸發降畫質。
      const lowThreshold = Math.min(mobileMode ? 28 : 34, cap > 0 ? cap * 0.85 : Infinity);
      const goodThreshold = Math.min(mobileMode ? 48 : 55, cap > 0 ? cap * 0.92 : Infinity);
      if (extractingAnim || probeGraphics(fps, s)) {
        // 动画与开局载入期间的帧率不代表设备能力，不据此调画质
        lowFpsStreak = 0;
        goodFpsStreak = 0;
      } else if (fps > 0 && fps < lowThreshold) {
        goodFpsStreak = 0;
        lowFpsStreak++;
        if (lowFpsStreak >= 3) {
          lowFpsStreak = 0;
          let changed = false;
          if (thermalTier < 2) {
            thermalTier++;
            changed = true;
          }
          const dpsFloor = mobileMode ? 0.76 : 0.85;
          if (dynamicPixelScale > dpsFloor) {
            dynamicPixelScale = Math.max(dpsFloor, +(dynamicPixelScale - 0.08).toFixed(2));
            changed = true;
          }
          if (changed) {
            if (now - lastQualityUpgradeAt < 8000) upgradeStreakNeed = Math.min(80, upgradeStreakNeed * 2);
            applyGraphicsSettings();
          }
        }
      } else {
        lowFpsStreak = 0;
        if (fps >= goodThreshold && (thermalTier > 0 || dynamicPixelScale < 1)) {
          goodFpsStreak++;
          if (goodFpsStreak >= upgradeStreakNeed) {
            goodFpsStreak = 0;
            lastQualityUpgradeAt = now;
            thermalTier = Math.max(0, thermalTier - 1);
            dynamicPixelScale = Math.min(1, +(dynamicPixelScale + 0.08).toFixed(2));
            applyGraphicsSettings();
          }
        } else {
          goodFpsStreak = 0;
        }
      }
      const fpsEl = document.getElementById('hud-fps-pill');
      if (fpsEl && s.showFps !== false) {
        const qLbl = GFX_NAMES[s.graphicsQuality || 'high'] || '超清';
        const thTag = thermalTier > 0 ? ' · 温控' : '';
        fpsEl.textContent = mobileMode ? `${fps} FPS${thTag}` : `${fps} FPS · ${qLbl}${thTag}`;
        fpsEl.classList.toggle('fps-mid', fps >= 30 && fps < 50);
        fpsEl.classList.toggle('fps-low', fps < 30);
      }
      const livePingEl = document.getElementById('hud-live-ping-pill');
      if (livePingEl && window.GameNet && GameNet.getPing) {
        const pMs = GameNet.getPing();
        livePingEl.textContent = pMs > 0 ? `📶 ${pMs} ms` : '📶 -- ms';
        livePingEl.classList.remove('ping-good', 'ping-mid', 'ping-bad');
        if (pMs > 0) livePingEl.classList.add(pMs < 90 ? 'ping-good' : (pMs < 170 ? 'ping-mid' : 'ping-bad'));
      }
    }

    const frameDt = Math.max(0, (now - lastTime) / 1000);
    lastTime = now;
    beatRaidMark();
    const fixedStep = 1 / 60;
    // 慢到每秒只有几帧时也要走满真实时间：一帧最多补 0.5 秒；更久的空档是切走页面，不追
    const dt = Math.min(frameDt, 0.5);
    // 补不完的部分不再推演战斗，但行动倒计时仍按真实时间走
    if (frameDt > dt && frameDt < 5 && !paused && !extractingAnim && mode === 'extraction' && !tutorialActive) raidTimeLeft = Math.max(0.05, raidTimeLeft - (frameDt - dt));

    if (!paused) {
      if (!extractingAnim && rangeChallenge.active) {
        const tick = performance.now();
        rangeChallenge.timeLeft -= (tick - rangeChallenge.lastTick) / 1000;
        rangeChallenge.lastTick = tick;
        if (rangeChallenge.timeLeft <= 0) finishRangeChallenge();
      }

      // 正常帧维持原更新频率。长帧拆成小步，每步 1/60～1/20 秒，步数控制在六到十步，慢机器也追得上
      const step = dt > 0.05 ? Math.min(0.05, Math.max(fixedStep, dt / 6)) : dt;
      let updatedWorld = false;
      for (let remaining = dt; remaining > 0.000001 && !paused; remaining -= step) {
        const elapsed = Math.min(remaining, step);
        simLast = remaining - step <= 0.000001;
        if (extractingAnim) {
          if (isMultiplayer) updateRemotePlayers(elapsed);
          stepCinematic(elapsed);
        } else {
          updateCombatSimulation(elapsed);
          updatedWorld = true;
        }
        if (!running || !scene) return;
      }

      if (updatedWorld && !extractingAnim) {
        const nowMs = performance.now();
        const hudInterval = mobileMode ? 66 : 33;
        const miniInterval = mobileMode ? 100 : 50;
        if (nowMs - (window.__lastHudMs || 0) >= hudInterval) {
          window.__lastHudMs = nowMs;
          updateHudDynamic();
        }
        if (nowMs - (window.__lastMiniMs || 0) >= miniInterval) {
          window.__lastMiniMs = nowMs;
          drawMinimap();
        }
      }
    }

    if (mapData) {
      // 推進天空大氣時間軸，驅動動態雲層與日暈呼吸。
      if (_skyTimeUniform) _skyTimeUniform.value += dt;
      if (mapData.skyDome) {
        mapData.skyDome.position.set(player.pos.x, 0, player.pos.z);
      }
      if (renderer.shadowMap.enabled && mapData.sunLight && mapData.sunLight.castShadow) {
        const sx = Math.round(player.pos.x * 0.5) * 2;
        const sz = Math.round(player.pos.z * 0.5) * 2;
        mapData.sunLight.target.position.set(sx, 0, sz);
        mapData.sunLight.position.set(sx + 42, 68, sz + 32);
        mapData.sunLight.target.updateMatrixWorld();
      }
    }

    syncViewmodelLights();
    // 进场动画的黑幕还盖着就不画：没人看得到，还会拖慢角色模型载入
    if (!(extractingAnim && window.GameCinematics && GameCinematics.covered())) {
      collectShaders();
      renderer.render(scene, camera);
    }
    if (window.GameNavHud && !extractingAnim) GameNavHud.frame(camera, player.pos.x, player.pos.z, invOpen || mapOpen || adsBlend > 0.5);
    updateRedeemEspOverlay();
  }

  function updateCombatSimulation(dt) {
    updatePlayer(dt);
    updateBots(dt);
    updateRemotePlayers(dt);
    updateAdsAimAssist(dt);
    // 辅助瞄准调整后同步镜头，保留侧倾与滑铲角度。
    const lean = -(player.lean || 0) * 0.165;
    const slide = player.slideTimer > 0 ? -0.085 * Math.sin((player.slideTimer / 0.62) * Math.PI) : 0;
    _camEulerTmp.set(player.pitch, player.yaw, slide + vmStride.bank + lean);
    camera.quaternion.setFromEuler(_camEulerTmp);
    updateWorld(dt);
  }

  const WALK_RADIUS = 0.78;
  const STEP_HEIGHT = 0.18;
  const HEAD_CLEARANCE = 0.12;
  function resetPlayerMotion() {
    player.climbing = null;
    player.slideTimer = player.slideCd = player.lean = player._lastHorizSpd = 0;
    player.eyeHeight = 1.7;
    player.onGround = true;
    player.vel.set(0, 0, 0);
    player.pushVelocity.set(0, 0, 0);
    camLandDip = player3pLandDip = 0;
    resetShoulderCamera();
  }

  // 用上幀腳底和本幀預計位置找支撐面，快速下落時不能跳過整個平台。
  function resolveVerticalMotion(dt) {
    const wasAir = !player.onGround;
    const gravity = mode === 'bomb' && bombAnomaly?.id === 'low_grav' ? 10.8 : GameRift.gravity(20);
    const pos = player.pos, feet = pos.y - player.eyeHeight;
    player.vel.y -= gravity * dt;
    let nextY = pos.y + player.vel.y * dt;
    let floor = 0, ceiling = Infinity;
    const cols = mapData.queryColliders ? mapData.queryColliders(pos.x, pos.z, 0.36, _colBufC, true) : mapData.colliders;
    for (const c of cols) {
      if (c.active === false || c.isCutout || c.maxY == null) continue;
      const dx = Math.max(c.minX - pos.x, 0, pos.x - c.maxX);
      const dz = Math.max(c.minZ - pos.z, 0, pos.z - c.maxZ);
      if (dx * dx + dz * dz > 0.36 * 0.36) continue;
      if (c.maxY <= feet + STEP_HEIGHT) floor = Math.max(floor, c.maxY);
      if (c.minY > feet + 0.85) ceiling = Math.min(ceiling, c.minY - HEAD_CLEARANCE);
    }
    if (nextY > ceiling && player.vel.y > 0) {
      nextY = ceiling;
      player.vel.y = 0;
    }
    const floorEye = floor + player.eyeHeight;
    player.onGround = nextY <= floorEye + 1e-6;
    if (player.onGround) {
      if (wasAir && player.vel.y < -3) {
        camLandDip = Math.min(0.14, Math.abs(player.vel.y) * 0.015);
        player3pLandDip = Math.min(0.24, Math.abs(player.vel.y) * 0.026);
        if (thirdPerson) spawnFootVfx(pos.x, floor, pos.z, 'land');
      }
      nextY = floorEye;
      player.vel.y = 0;
    }
    pos.y = nextY;
  }

  function jumpOrClimb(jumpMult) {
    if (player.climbing) return;
    const sliding = player.slideTimer > 0;
    if (!sliding && tryStartClimb()) {
      keys[kb('jump')] = false;
      return;
    }
    if (!player.onGround) return;
    player.slideTimer = 0;
    player.vel.y = (sliding ? 7.8 : 7.4) * jumpMult;
    player.onGround = false;
  }

  const climbRay = new THREE.Ray(), climbBox = new THREE.Box3(), climbPoint = new THREE.Vector3();
  function tryStartClimb() {
    if (!running || paused || invOpen || player.hp <= 0 || player.climbing || !mapData?.colliders) return false;
    const feetY = Math.max(0, player.pos.y - player.eyeHeight);
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const reach = 1.67;
    const cols = mapData.queryColliders
      ? mapData.queryColliders(player.pos.x, player.pos.z, reach + 0.4 + WALK_RADIUS, _colBufC, true)
      : mapData.colliders;
    climbRay.origin.set(player.pos.x, 0, player.pos.z);
    climbRay.direction.set(fx, 0, fz);
    let target = null, nearest = Infinity;
    for (const c of cols) {
      if (c.active === false || c.overhead || c.isCutout || c.maxY == null) continue;
      const delta = c.maxY - feetY;
      if (delta < 0.24 || delta > 1.12) continue;
      climbBox.min.set(c.minX, -1, c.minZ);
      climbBox.max.set(c.maxX, 1, c.maxZ);
      if (climbBox.containsPoint(climbRay.origin) || !climbRay.intersectBox(climbBox, climbPoint)) continue;
      const distance = climbPoint.distanceTo(climbRay.origin);
      if (distance <= reach && distance < nearest) { nearest = distance; target = c; }
    }
    if (!target) return false;
    // 沿實際交點向內移，薄箱取中點，確保雙腳落在頂面範圍。
    const exitX = fx > 0 ? (target.maxX - player.pos.x) / fx : fx < 0 ? (target.minX - player.pos.x) / fx : Infinity;
    const exitZ = fz > 0 ? (target.maxZ - player.pos.z) / fz : fz < 0 ? (target.minZ - player.pos.z) / fz : Infinity;
    const travel = Math.min(nearest + 0.4, (nearest + Math.min(exitX, exitZ)) * 0.5);
    const endX = player.pos.x + fx * travel, endZ = player.pos.z + fz * travel;
    const bestTop = target.maxY;
    // 整段路線都要留出身體與起身弧線的空間，不能穿過薄牆或門楣。
    for (const c of cols) {
      if (c === target || c.active === false || c.maxY <= bestTop + STEP_HEIGHT ||
          c.minY >= bestTop + 1.7 + HEAD_CLEARANCE + 0.22) continue;
      const pad = WALK_RADIUS - 0.001;
      climbBox.min.set(c.minX - pad, -1, c.minZ - pad);
      climbBox.max.set(c.maxX + pad, 1, c.maxZ + pad);
      if (climbBox.containsPoint(climbRay.origin) || (climbRay.intersectBox(climbBox, climbPoint) &&
          climbPoint.distanceTo(climbRay.origin) <= travel)) return false;
    }
    player.slideTimer = 0;
    cancelInspect();
    forceExitAds();
    player.climbing = {
      t: 0,
      dur: 0.30,
      sx: player.pos.x, sy: feetY + 1.7, sz: player.pos.z,
      ex: endX, ey: bestTop + 1.7, ez: endZ
    };
    player.vel.set(0, 0, 0);
    player.pushVelocity.set(0, 0, 0);
    player.eyeHeight = 1.7;
    player.onGround = false;
    if (GameAudio.slide) GameAudio.slide();
    return true;
  }

  // 镜头沿视线收回到第一面墙前。只检查终点会越过薄墙，角色碰撞还会误推高处镜头。
  const cameraRay = new THREE.Ray();
  const cameraBox = new THREE.Box3();
  const cameraHit = new THREE.Vector3();
  const cameraColliders = [];
  const eyeTarget = new THREE.Vector3(), shoulderTarget = new THREE.Vector3();
  let shoulderDistance = Infinity, shoulderBlocked = false;
  function resetShoulderCamera() {
    shoulderDistance = Infinity;
    shoulderBlocked = false;
  }

  function placeShoulderCamera(anchor, desired, dt) {
    const limit = constrainChaseCamera(anchor, desired, mapData);
    // 遇到遮擋立即收回，解除時才平滑拉遠。兩道切換距離避免在牆角反覆切換視角。
    if (limit <= shoulderDistance) shoulderDistance = limit;
    else shoulderDistance += (limit - shoulderDistance) * (1 - Math.exp(-12 * dt));
    shoulderBlocked = shoulderDistance < (shoulderBlocked ? 0.82 : 0.62);
    if (shoulderBlocked) return false;
    if (limit > shoulderDistance) desired.sub(anchor).multiplyScalar(shoulderDistance / limit).add(anchor);
    return true;
  }

  function constrainChaseCamera(anchor, desired, world) {
    return constrainSegment(anchor, desired, world, 0.16);
  }

  // 沿單幀完整位移找最近接觸面，避免高速投擲物從薄牆一側直接跳到另一側。
  function constrainSegment(anchor, desired, world, padding, normal = null) {
    if (normal) normal.set(0, 0, 0);
    const dir = cameraRay.direction.subVectors(desired, anchor);
    const length = dir.length();
    if (!length || !world?.colliders) return length;
    cameraRay.origin.copy(anchor);
    dir.divideScalar(length);
    const radius = Math.max(Math.abs(desired.x - anchor.x), Math.abs(desired.z - anchor.z)) / 2 + padding;
    const cols = world.queryColliders
      ? world.queryColliders((anchor.x + desired.x) / 2, (anchor.z + desired.z) / 2, radius, cameraColliders, true)
      : world.colliders;
    let nearest = length;
    for (const c of cols) {
      if (c.active === false || c.isCutout) continue;
      cameraBox.min.set(c.minX - padding, (c.minY ?? 0) - padding, c.minZ - padding);
      cameraBox.max.set(c.maxX + padding, (c.maxY ?? Infinity) + padding, c.maxZ + padding);
      if (cameraBox.containsPoint(anchor)) {
        if (normal) {
          // 起點剛好貼牆或落入碰撞餘量時，允許離開，朝牆內移動則推回最近的外側。
          const { min, max } = cameraBox;
          const depth = Math.min(anchor.x - min.x, max.x - anchor.x, anchor.y - min.y,
            max.y - anchor.y, anchor.z - min.z, max.z - anchor.z);
          if (depth === anchor.x - min.x) cameraHit.set(-1, 0, 0);
          else if (depth === max.x - anchor.x) cameraHit.set(1, 0, 0);
          else if (depth === anchor.y - min.y) cameraHit.set(0, -1, 0);
          else if (depth === max.y - anchor.y) cameraHit.set(0, 1, 0);
          else if (depth === anchor.z - min.z) cameraHit.set(0, 0, -1);
          else cameraHit.set(0, 0, 1);
          if (dir.dot(cameraHit) >= 0) continue;
          normal.copy(cameraHit);
          desired.copy(anchor).addScaledVector(normal, depth);
          return 0;
        }
        // 只碰到鏡頭的安全邊距且向外離開時，不要把相機卡在原點。
        if ((anchor.x < c.minX && dir.x < 0) || (anchor.x > c.maxX && dir.x > 0) ||
            (anchor.z < c.minZ && dir.z < 0) || (anchor.z > c.maxZ && dir.z > 0) ||
            (anchor.y < (c.minY ?? 0) && dir.y < 0) || (anchor.y > c.maxY && dir.y > 0)) continue;
        nearest = 0;
        break;
      }
      if (cameraRay.intersectBox(cameraBox, cameraHit)) {
        const distance = anchor.distanceTo(cameraHit);
        if (distance > nearest) continue;
        nearest = distance;
        if (normal) {
          const { min, max } = cameraBox;
          const dx = Math.min(Math.abs(cameraHit.x - min.x), Math.abs(cameraHit.x - max.x));
          const dy = Math.min(Math.abs(cameraHit.y - min.y), Math.abs(cameraHit.y - max.y));
          const dz = Math.min(Math.abs(cameraHit.z - min.z), Math.abs(cameraHit.z - max.z));
          if (dx <= dy && dx <= dz) normal.set(-Math.sign(dir.x), 0, 0);
          else if (dy <= dz) normal.set(0, -Math.sign(dir.y), 0);
          else normal.set(0, 0, -Math.sign(dir.z));
        }
      }
    }
    if (nearest < length) cameraRay.at(nearest, desired);
    return nearest;
  }

  const flightStart = new THREE.Vector3();
  const flightNormal = new THREE.Vector3();
  function bounceOffCover(pos, vel, radius, restitution, friction) {
    const n = flightNormal;
    constrainSegment(flightStart, pos, mapData, radius, n);
    if (!n.lengthSq()) return;
    pos.addScaledVector(n, 0.002);
    const speed = vel.x * n.x + vel.y * n.y + vel.z * n.z;
    if (speed >= 0) return;
    vel.x = (vel.x - speed * n.x) * friction - speed * n.x * restitution;
    vel.y = (vel.y - speed * n.y) * friction - speed * n.y * restitution;
    vel.z = (vel.z - speed * n.z) * friction - speed * n.z * restitution;
  }

  function resolveCollision(pos, radius) {
    const feetY = Math.max(0, (pos.y || 1.7) - (player.eyeHeight || 1.7));
    const rSq = radius * radius;
    // Run up to 3 passes (with early-exit!) + spatial-grid lookup + inside-AABB ejection
    for (let pass = 0; pass < 3; pass++) {
      let pushed = false;
      const isPlayer = pos === player.pos;
      const cols = mapData.queryColliders ? mapData.queryColliders(pos.x, pos.z, radius, _colBufA, isPlayer) : mapData.colliders;
      for (let ci = 0; ci < cols.length; ci++) {
        const c = cols[ci];
        if (c.active === false) continue;
        // Allow standing/walking smoothly on top of low obstacles climbed onto!
        if (c.maxY != null && c.maxY <= feetY + STEP_HEIGHT) continue;
        if (isPlayer && c.minY >= pos.y + HEAD_CLEARANCE - 1e-6) continue;
        const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq === 0) {
          // Center is inside the box: eject along the shallowest face!
          const dLeft = Math.abs(pos.x - c.minX);
          const dRight = Math.abs(c.maxX - pos.x);
          const dFront = Math.abs(pos.z - c.minZ);
          const dBack = Math.abs(c.maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dFront, dBack);
          if (m === dLeft) pos.x = c.minX - radius;
          else if (m === dRight) pos.x = c.maxX + radius;
          else if (m === dFront) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
          pushed = true;
        } else if (distSq < rSq) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
          pushed = true;
        }
      }
      if (!pushed) break;
    }
    const limX = (mapData && (mapData.mapHalfX || mapData.mapHalfSize)) ? (mapData.mapHalfX || mapData.mapHalfSize) - 2 : 156;
    const limZ = (mapData && (mapData.mapHalfZ || mapData.mapHalfSize)) ? (mapData.mapHalfZ || mapData.mapHalfSize) - 2 : 156;
    pos.x = Math.max(-limX, Math.min(limX, pos.x));
    pos.z = Math.max(-limZ, Math.min(limZ, pos.z));
  }

  function movePlayerWithSubsteps(dx, dz) {
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / 0.2));
    const sx = dx / steps, sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      player.pos.x += sx;
      resolveCollision(player.pos, WALK_RADIUS);
      player.pos.z += sz;
      resolveCollision(player.pos, WALK_RADIUS);
    }
  }

  const VEHICLE_SPECS = {
    atv:   { name: '🏍️ 赛博山地车', isAir: false, maxSpd: 28, accel: 26, turnRate: 2.3, hp: 320, camDist: 5.4, camH: 2.4 },
    lunar: { name: '🌙 赛博月球车', isAir: false, maxSpd: 24, accel: 22, turnRate: 1.9, hp: 460, camDist: 6.2, camH: 2.8, weapon: { name: '脉冲炮', fireRate: 0.16, dmg: 28, color: 0x38bdf8, splash: 2.0, twin: false } },
    truck: { name: '🚛 赛博重装卡车', isAir: false, maxSpd: 22, accel: 18, turnRate: 1.5, hp: 680, camDist: 7.4, camH: 3.4, weapon: { name: '重机枪', fireRate: 0.18, dmg: 32, color: 0xffd038, splash: 2.0, twin: false } },
    moto:  { name: '⚡ 赛博霓虹摩托', isAir: false, maxSpd: 38, accel: 36, turnRate: 2.8, hp: 240, camDist: 4.8, camH: 2.1 },
    heli:  { name: '🚁 赛博武装直升机', isAir: true, maxSpd: 34, accel: 24, turnRate: 2.1, climbSpd: 15, hp: 520, camDist: 9.6, camH: 4.2, weapon: { name: '30mm机炮', fireRate: 0.14, dmg: 38, color: 0xff9f43, splash: 3.4, twin: true } },
    jet:   { name: '✈️ 赛博隐身战斗机', isAir: true, maxSpd: 56, accel: 38, turnRate: 2.2, climbSpd: 22, hp: 480, camDist: 10.8, camH: 4.4, weapon: { name: '等离子航炮', fireRate: 0.11, dmg: 46, color: 0x2cf4ff, splash: 4.2, twin: true } }
  };

  function syncMobileVehicleButtons(spec) {
    const jLbl = document.querySelector('#m-btn-jump .tac-lbl');
    const sLbl = document.querySelector('#m-btn-slide .tac-lbl');
    const fLbl = document.querySelector('#m-btn-fire .tac-lbl');
    if (jLbl) jLbl.textContent = (spec && spec.isAir) ? '爬升' : '跳跃';
    if (sLbl) sLbl.textContent = (spec && spec.isAir) ? '下降' : '滑铲';
    if (fLbl) fLbl.textContent = (spec && spec.weapon) ? '机炮' : '开火';
  }

  function enterVehicle(v) {
    if (!v || v.hp <= 0 || invOpen) return;
    resetPlayerMotion();
    if (player.ads) forceExitAds();
    activeVehicle = v;
    v._occupied = true;
    if (viewmodelGroup) viewmodelGroup.visible = false;
    if (player3pMesh) player3pMesh.visible = false;
    const spec = VEHICLE_SPECS[v.type] || VEHICLE_SPECS.atv;
    syncMobileVehicleButtons(spec);
    const bar = document.getElementById('hud-vehicle-bar');
    if (bar) bar.classList.remove('hidden');
    const nEl = document.getElementById('hud-veh-name');
    if (nEl) nEl.textContent = spec.name;
    GameAudio.uiClick();
    const wepHint = spec.weapon ? ` · 左键/开火 ${spec.weapon.name}` : '';
    showToast(`⚡ 已登乘【${spec.name}】· W/S油门 · A/D转向 · Shift加速 · Space/C升降${wepHint} · E下车`);
  }

  function exitVehicle() {
    if (!activeVehicle) return;
    const v = activeVehicle;
    v._occupied = false;
    v.speed *= 0.25;
    activeVehicle = null;
    mobileClimbUp = false;
    mobileClimbDown = false;
    syncMobileVehicleButtons(null);
    if (camera && Math.abs(camera.fov - 75) > 0.1) {
      camera.fov = 75;
      camera.updateProjectionMatrix();
    }
    const lim = (mapData && (mapData.mapHalfX || mapData.mapHalfSize)) ? (mapData.mapHalfX || mapData.mapHalfSize) - 3 : 895;
    const exitX = Math.max(-lim, Math.min(lim, v.x - Math.cos(v.yaw) * 3.0));
    const exitZ = Math.max(-lim, Math.min(lim, v.z + Math.sin(v.yaw) * 3.0));
    player.pos.set(exitX, Math.max(1.7, v.y + 1.7), exitZ);
    resetPlayerMotion();
    resolveCollision(player.pos, WALK_RADIUS);
    player.onGround = (v.y <= 0.2);
    const bar = document.getElementById('hud-vehicle-bar');
    if (bar) bar.classList.add('hidden');
    if (viewmodelGroup) viewmodelGroup.visible = !thirdPerson;
    if (player3pMesh) player3pMesh.visible = !!thirdPerson;
    GameAudio.uiClick();
  }

  function updateActiveVehicle(dt) {
    const v = activeVehicle;
    if (!v || !v.mesh) return;
    const spec = VEHICLE_SPECS[v.type] || VEHICLE_SPECS.atv;
    if (viewmodelGroup) viewmodelGroup.visible = false;
    if (player3pMesh) player3pMesh.visible = false;

    let fwdIn = (keys[kb('moveForward')] || keys['ArrowUp'] ? 1 : 0) - (keys[kb('moveBack')] || keys['ArrowDown'] ? 1 : 0);
    let turnIn = (keys[kb('moveLeft')] || keys['ArrowLeft'] ? 1 : 0) - (keys[kb('moveRight')] || keys['ArrowRight'] ? 1 : 0);
    if (joyInput.active) {
      fwdIn = Math.max(-1, Math.min(1, fwdIn - joyInput.y));
      turnIn = Math.max(-1, Math.min(1, turnIn - joyInput.x));
    }
    const boosting = !!(keys[kb('sprint')] || joyInput.sprint);
    const maxS = spec.maxSpd * (boosting ? 1.32 : 1.0);
    if (Math.abs(fwdIn) > 0.05) {
      v.speed += fwdIn * spec.accel * (boosting ? 1.25 : 1.0) * dt;
    } else if (spec.isAir && v.type === 'jet' && v.y > 2.5) {
      v.speed += (spec.maxSpd * 0.42 - v.speed) * Math.min(1, dt * 1.4);
    } else {
      v.speed *= Math.exp(-3.6 * dt);
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }
    v.speed = Math.max(-spec.maxSpd * 0.45, Math.min(maxS, v.speed));

    const turnMult = spec.isAir ? 1.0 : (v.speed >= -0.2 ? 1.0 : -1.0) * (Math.min(1, Math.abs(v.speed) / 4 + 0.35));
    v.yaw += turnIn * spec.turnRate * turnMult * dt;

    const dirX = Math.sin(v.yaw);
    const dirZ = Math.cos(v.yaw);
    const lim = (mapData && (mapData.mapHalfX || mapData.mapHalfSize)) ? (mapData.mapHalfX || mapData.mapHalfSize) - 6 : 890;

    if (spec.isAir) {
      const climbIn = ((keys[kb('jump')] || keys['Space'] || mobileClimbUp) ? 1 : 0) - ((keys[kb('crouch')] || keys['KeyC'] || keys['ControlLeft'] || mobileClimbDown) ? 1 : 0);
      v.y = Math.max(0, Math.min(135, v.y + climbIn * (spec.climbSpd || 16) * dt));
      v.x = Math.max(-lim, Math.min(lim, v.x + dirX * v.speed * dt));
      v.z = Math.max(-lim, Math.min(lim, v.z + dirZ * v.speed * dt));
      if (v.y < 2.2) {
        _vehPosTmp.set(v.x, 1.7, v.z);
        resolveCollision(_vehPosTmp, 1.4);
        v.x = _vehPosTmp.x; v.z = _vehPosTmp.z;
      }
      v.mesh.rotation.set(Math.max(-0.22, Math.min(0.22, v.speed * 0.005)), v.yaw, turnIn * 0.28);
    } else {
      v.y = 0;
      _vehPosTmp.set(
        Math.max(-lim, Math.min(lim, v.x + dirX * v.speed * dt)),
        1.7,
        Math.max(-lim, Math.min(lim, v.z + dirZ * v.speed * dt))
      );
      resolveCollision(_vehPosTmp, v.type === 'truck' ? 1.45 : 1.05);
      v.x = _vehPosTmp.x; v.z = _vehPosTmp.z;
      const leanZ = v.type === 'moto' ? turnIn * 0.34 : turnIn * 0.05;
      v.mesh.rotation.set(0, v.yaw, leanZ);
    }
    v.mesh.position.set(v.x, v.y, v.z);

    // Animate vehicle parts (wheels / rotors / afterburners / lunar dish)
    const ud = v.mesh.userData || {};
    if (ud.wheels) ud.wheels.forEach(w => { w.rotation.x += v.speed * dt * 2.2; });
    if (ud.mainRotor) ud.mainRotor.rotation.y += dt * (v.y > 0.5 || Math.abs(v.speed) > 1 ? 24 : 7);
    if (ud.tailRotor) ud.tailRotor.rotation.x += dt * (v.y > 0.5 || Math.abs(v.speed) > 1 ? 32 : 9);
    if (ud.dish) ud.dish.rotation.y += dt * 1.8;
    if (ud.afterburners) {
      const th = 0.7 + Math.min(1.2, Math.abs(v.speed) / Math.max(1, spec.maxSpd)) + (boosting ? 0.55 : 0);
      ud.afterburners.forEach(ab => ab.scale.set(1, th, 1));
    }

    // Ramming enemy bots at high speed
    if (Math.abs(v.speed) > 14 && v.y < 3.0) {
      for (const b of bots) {
        if (!b.alive || b.team === 'ally') continue;
        if (Math.hypot(b.pos.x - v.x, b.pos.z - v.z) < 2.6) {
          damageBot(b, 65, false);
          b.pos.x += dirX * 2.5;
          b.pos.z += dirZ * 2.5;
        }
      }
    }

    player.pos.set(v.x, v.y + 1.8, v.z);
    player.yaw = v.yaw + Math.PI;
    const camPitch = Math.max(-0.22, Math.min(0.68, -player.pitch + 0.16));
    const horizDist = spec.camDist * Math.cos(camPitch);
    _vehCamTmp.set(
      v.x - dirX * horizDist,
      Math.max(1.2, v.y + spec.camH + Math.sin(camPitch) * spec.camDist),
      v.z - dirZ * horizDist
    );
    constrainChaseCamera(player.pos, _vehCamTmp, mapData);
    camera.position.copy(_vehCamTmp);
    camera.lookAt(v.x + dirX * 4.5, v.y + 1.3, v.z + dirZ * 4.5);

    // Nitro Boost FOV & Exhaust Trail
    const isBoostFast = boosting && Math.abs(v.speed) > 10;
    const targetFov = isBoostFast ? 86 : 75;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-8 * dt));
      camera.updateProjectionMatrix();
    }
    if (isBoostFast) {
      v._trailCd = (v._trailCd || 0) - dt;
      if (v._trailCd <= 0 && activeExplosions.length < (mobileMode ? 18 : 34)) {
        v._trailCd = 0.06;
        const vfxB = getSharedVfx();
        const puff = new THREE.Mesh(
          vfxB.octaGeo,
          new THREE.MeshBasicMaterial({ color: spec.isAir ? 0x2cf4ff : 0xff9f43, transparent: true, opacity: 0.78 })
        );
        puff.userData.sharedGeo = true;
        puff.position.set(v.x - dirX * 1.9, v.y + (spec.isAir ? 0.65 : 0.42), v.z - dirZ * 1.9);
        puff.scale.setScalar(0.18);
        scene.add(puff);
        activeExplosions.push({ mesh: puff, life: 0.24, maxLife: 0.24, baseScale: 0.18, maxScale: 1.9, spinRate: 6 });
      }
    }

    // Onboard Vehicle Cannons (Heli / Jet / Truck / Lunar)
    if (v._fireCd > 0) v._fireCd -= dt;
    if (mouseDown && !paused && !invOpen && spec.weapon && (v._fireCd || 0) <= 0) {
      const wep = spec.weapon;
      v._fireCd = wep.fireRate;
      const aimPitch = spec.isAir
        ? Math.max(-0.55, Math.min(0.18, player.pitch - 0.12))
        : Math.max(-0.18, Math.min(0.18, player.pitch));
      const cp = Math.cos(aimPitch);
      _shootDirTmp.set(dirX * cp, Math.sin(aimPitch), dirZ * cp).normalize();
      const perpX = dirZ, perpZ = -dirX;
      const sideOffsets = wep.twin ? [-1.15, 1.15] : [0];
      let anyHit = false;
      for (let si = 0; si < sideOffsets.length; si++) {
        const off = sideOffsets[si];
        _shootMuzzleTmp.set(v.x + dirX * 2.1 + perpX * off, v.y + (spec.isAir ? 0.9 : 1.7), v.z + dirZ * 2.1 + perpZ * off);
        let travel = 140;
        if (_shootDirTmp.y < -0.02 && _shootMuzzleTmp.y > 0.2) {
          travel = Math.min(140, (_shootMuzzleTmp.y - 0.2) / -_shootDirTmp.y);
        }
        _shootEndTmp.copy(_shootMuzzleTmp).addScaledVector(_shootDirTmp, travel);
        spawnTracer(_shootMuzzleTmp, _shootEndTmp, wep.color, 'purple', '', si === 0);
      }
      _shootMuzzleTmp.set(v.x + dirX * 2.1, v.y + (spec.isAir ? 0.9 : 1.7), v.z + dirZ * 2.1);
      let mainTravel = 140;
      if (_shootDirTmp.y < -0.02 && _shootMuzzleTmp.y > 0.2) {
        mainTravel = Math.min(140, (_shootMuzzleTmp.y - 0.2) / -_shootDirTmp.y);
      }
      _shootEndTmp.copy(_shootMuzzleTmp).addScaledVector(_shootDirTmp, mainTravel);
      const hitRad = Math.max(1.6, wep.splash || 2.0);
      const hitRadSq = hitRad * hitRad;
      for (let bi = 0; bi < bots.length; bi++) {
        const b = bots[bi];
        if (!b.alive || b.team === 'ally') continue;
        _losDiffTmp.set(b.pos.x - _shootMuzzleTmp.x, (b.pos.y + 1.0) - _shootMuzzleTmp.y, b.pos.z - _shootMuzzleTmp.z);
        const proj = Math.max(0, Math.min(mainTravel, _losDiffTmp.dot(_shootDirTmp)));
        _losClosestTmp.copy(_shootMuzzleTmp).addScaledVector(_shootDirTmp, proj);
        const dx = b.pos.x - _losClosestTmp.x, dy = (b.pos.y + 1.0) - _losClosestTmp.y, dz = b.pos.z - _losClosestTmp.z;
        if (dx * dx + dy * dy + dz * dz <= hitRadSq) {
          damageBot(b, wep.dmg, false, spec.name);
          anyHit = true;
        }
      }
      if (anyHit) showHitmarker(false);
      if (_shootEndTmp.y <= 0.45 && activeExplosions.length < (mobileMode ? 18 : 34)) {
        const vfxI = getSharedVfx();
        const sRing = new THREE.Mesh(
          vfxI.ringGeo,
          new THREE.MeshBasicMaterial({ color: wep.color, transparent: true, opacity: 0.78 })
        );
        sRing.userData.sharedGeo = true;
        sRing.rotation.x = -Math.PI / 2;
        sRing.position.set(_shootEndTmp.x, 0.22, _shootEndTmp.z);
        sRing.scale.setScalar(0.35);
        scene.add(sRing);
        activeExplosions.push({ mesh: sRing, life: 0.22, maxLife: 0.22, baseScale: 0.35, maxScale: 2.2 });
      }
      if (GameAudio.shoot) GameAudio.shoot('ak47');
      camShake = Math.min(0.04, camShake + 0.012);
    }

    const Ev = _getHudEls();
    _hudTxt('vehS', Ev.vehSpd, Math.round(Math.abs(v.speed) * 3.6) + ' km/h');
    _hudTxt('vehA', Ev.vehAlt, 'ALT ' + Math.round(v.y) + 'm');
    _hudTxt('vehH', Ev.vehHp, 'HP ' + Math.max(0, Math.round(v.hp)));
  }

  function updateReload(dt) {
    if (pumpTimer > 0) {
      pumpTimer -= dt;
      if (pumpTimer <= 0 && player.slot === 1 && player.weaponCfg?.type === 'SHOTGUN') GameAudio.reloadInsert();
    }
    if (!player.reloading) return;
    player.reloadTimer -= dt;
    const prog = Math.max(0, Math.min(1, 1 - player.reloadTimer / Math.max(0.1, player.reloadTotal)));

    // Update circular HUD reload ring
    const ringFg = document.getElementById('reload-ring-progress');
    const ringTxt = document.getElementById('reload-ring-text');
    if (ringFg) ringFg.style.strokeDashoffset = (163.36 * (1 - prog)).toFixed(2);
    if (ringTxt) ringTxt.textContent = Math.max(0, player.reloadTimer).toFixed(1) + 's';

    if (!player.isShellReload) {
      // 抽出到位時，手上舊彈匣與場景中的掉落彈匣在同一階段交接。
      if (player.reloadStage === 0 && prog >= 0.48) {
        player.reloadStage = 1;
        const mag = gunMesh?.userData.magObj;
        if (mag && gunMesh.userData.magWell?.hasMag && gunMesh.visible && viewmodelGroup.visible) spawnEjectedMag(mag);
      }
      // Stage 2 -> Magnetic insert & energy surge at 68%
      if (player.reloadStage === 1 && prog >= 0.68) {
        player.reloadStage = 2;
        GameAudio.reloadInsert();
      }
    }

    if (player.reloadTimer <= 1e-8) {
      if (player.isShellReload) {
        // COD-style single-shell loading loop
        if (player.mag < player.weaponCfg.magSize && (mode === 'range' || player.reserve > 0)) {
          player.mag += 1;
          if (mode !== 'range') player.reserve -= 1;
          GameAudio.reloadInsert();
        }
        if (player.mag < player.weaponCfg.magSize && (mode === 'range' || player.reserve > 0)) {
          // 保留跨幀餘量，避免低幀率時每裝一發都多等一幀。
          player.reloadTimer += player.reloadTotal;
          player.reloadStage = 0;
          updateHudStatic();
          return;
        }
      } else {
        const need = player.weaponCfg.magSize - player.mag;
        const take = mode === 'range' ? need : Math.min(need, player.reserve);
        player.mag += take;
        if (mode !== 'range') player.reserve -= take;
      }
      clearReloadState();
      GameAudio.reloadComplete();
      updateHudStatic();
      if (tutorialActive && tutorialStep === 3) tutReloadDone = true;
    }
  }

  const moveForward = new THREE.Vector3(), moveRight = new THREE.Vector3(), movement = new THREE.Vector3();
  function updateMovement(dt) {
    // Movement (Tactical Slide OR Keyboard + Mobile Virtual Joystick, scaled by Encumbrance Weight!)
    const wInfo = getWeightInfo();
    const _prevPx = player.pos.x, _prevPz = player.pos.z;
    if (!invOpen && !player.climbing) {
      if (player.slideTimer > 0) {
        const elapsed = Math.min(dt, player.slideTimer);
        const distance = (10.5 + ((player.slideTimer - elapsed / 2) / 0.62) * 9.5) * wInfo.speedMult * elapsed;
        movePlayerWithSubsteps(player.slideDir.x * distance, player.slideDir.z * distance);
        if (keys[kb('jump')]) jumpOrClimb(wInfo.jumpMult);
        // 正面受阻便起身，斜向擦牆仍可沿牆滑動。
        const moved = Math.hypot(player.pos.x - _prevPx, player.pos.z - _prevPz);
        player.slideTimer = moved < distance * 0.1 ? 0 : Math.max(0, player.slideTimer - elapsed);
      } else {
        const forward = moveForward.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
        const right = moveRight.set(-forward.z, 0, forward.x);
        const move = readMovement(movement, forward, right);

        const sprinting = (keys[kb('sprint')] || joyInput.sprint) && !player.ads;
        let speed = sprinting ? 12.4 : (player.ads ? 5.2 : 8.2);
        if (player.slot === 2) speed *= 1.18;
        if (sprinting && player.operator && player.operator.id === 'vanguard') speed *= 1.12;
        if (player.ads && player.operator && player.operator.id === 'nova') speed *= 1.15;
        if (player.phaseTimer > 0) speed *= 1.20;
        else if (player.umbraRushTimer > 0) speed *= 1.15;
        if (player.speedBoostTimer > 0) speed *= 1.35;
        if (player.cryoSlowTimer > 0) speed *= 0.58;
        if (overclockTimer > 0) speed *= 1.20;
        speed *= wInfo.speedMult;
        if (player.down) speed = 1.3;

        if (move.lengthSq() > 0) {
          const stride = move.length();
          move.multiplyScalar(speed * dt);
          movePlayerWithSubsteps(move.x, move.z);
          player.walkBob += dt * stride * (sprinting ? 13 : 9) * wInfo.speedMult;
        }

        if (keys[kb('jump')] && !player.down) jumpOrClimb(wInfo.jumpMult);
      }
    }

    // Active Kinetic Climb / Vault Arc (smoothly lifts player onto <=60% height obstacle!)
    if (player.climbing) {
      const cl = player.climbing;
      cl.t += dt;
      const p = Math.min(1, cl.t / cl.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const forward = p * p * (3 - 2 * p);
      player.pos.x = cl.sx + (cl.ex - cl.sx) * forward;
      player.pos.z = cl.sz + (cl.ez - cl.sz) * forward;
      player.pos.y = cl.sy + (cl.ey - cl.sy) * ease + Math.sin(p * Math.PI) * 0.22;
      player.vel.set(0, 0, 0);
      if (p >= 1) {
        player.climbing = null;
        player.onGround = true;
      }
    }

    // Smooth Eye Height (1.7 standing -> 0.85 tactical slide!)
    const targetEye = player.slideTimer > 0 || player.down ? 0.85 : 1.7;
    const _prevEye = player.eyeHeight;
    player.eyeHeight += (targetEye - player.eyeHeight) * (1 - Math.exp(-18 * dt));

    if (!player.climbing) {
      // 起跳與滑鏟起身同時發生時，也要讓眼點跟隨眼高，保留腳底上升量。
      player.pos.y += player.eyeHeight - _prevEye;
      const push = player.pushVelocity;
      if (push.lengthSq() > 0.001) {
        const decay = Math.exp(-8 * dt);
        movePlayerWithSubsteps(push.x * (1 - decay) / 8, push.z * (1 - decay) / 8);
        push.multiplyScalar(decay);
      } else push.set(0, 0, 0);
      resolveVerticalMotion(dt);
    }

    // 由碰撞解算後的位移推算速度。貼牆原地踏步時，瞄準與 AI 預判都要視為靜止。
    const invDt = 1 / Math.max(0.001, dt);
    player.vel.x = (player.pos.x - _prevPx) * invDt;
    player.vel.z = (player.pos.z - _prevPz) * invDt;
    player._lastHorizSpd = Math.hypot(player.vel.x, player.vel.z);
    const tryingMove = !invOpen && !paused && !player.climbing && player.slideTimer <= 0 &&
      (keys[kb('moveForward')] || keys['ArrowUp'] || keys[kb('moveBack')] || keys['ArrowDown'] ||
       keys[kb('moveRight')] || keys['ArrowRight'] || keys[kb('moveLeft')] || keys['ArrowLeft'] || stickStrength() > 0);
    if (tryingMove && player._lastHorizSpd < 0.22) {
      stuckAccumSec += dt;
      if (stuckAccumSec >= 2.4) {
        stuckAccumSec = 0;
        const nowSt = performance.now();
        if (nowSt - lastStuckHintAt > 20000) {
          lastStuckHintAt = nowSt;
          showToast(isMobileTouchUI() ? '🆘 卡住了？点顶部「脱困」即可安全脱离' : '🆘 卡住了？按 U 脱困');
        }
      }
    } else {
      stuckAccumSec = 0;
    }
  }

  function updatePlayer(dt) {
    // Arena / 1v1 Duel respawn countdown
    if (player.hp <= 0) {
      if (activeVehicle) exitVehicle();
      if (mode === 'arena' || mode === 'duel') {
        player.respawnTimer -= dt;
        if (player.respawnTimer <= 0) {
          player.hp = player.maxHp;
          hurtLog = [];
          player.armor = player.maxArmor;
          const back = findClearPos((Math.random() - 0.5) * 16, (mode === 'duel' ? 34 : 56) * teamSide, 1.0);
          player.pos.set(back.x, 1.7, back.z);
          resetPlayerMotion();
          if (player.weaponCfg) player.mag = player.weaponCfg.magSize;
          showToast('⚡ 已重新部署！');
        }
      }
      return;
    }
    if (activeVehicle) {
      updateActiveVehicle(dt);
      return;
    }

    // Cooldowns
    if (player.fireCooldown > 0) player.fireCooldown -= dt;
    // 連射中保留負值餘量維持射速；鬆開扳機才歸零，避免下一輪第二發偏早
    if (player.fireCooldown < 0 && !mouseDown) player.fireCooldown = 0;
    updateDynamicCrosshair(dt);
    updateDown(dt);
    if (player.hp <= 0 || !running) return;
    if (player.scanCd > 0) player.scanCd = Math.max(0, player.scanCd - dt);
    if (player.scanActive > 0) player.scanActive = Math.max(0, player.scanActive - dt);
    if (player.speedBoostTimer > 0) player.speedBoostTimer = Math.max(0, player.speedBoostTimer - dt);
    if (player.opBuffTimer > 0) player.opBuffTimer = Math.max(0, player.opBuffTimer - dt);
    if (player.phaseTimer > 0) player.phaseTimer = Math.max(0, player.phaseTimer - dt);
    if (player.umbraRushTimer > 0) player.umbraRushTimer = Math.max(0, player.umbraRushTimer - dt);
    if (player.hp > 0 && player.operator) {
      if (player.regenTimer > 0) {
        // 陽絨·陽絨療癒：每秒 +8 生命 / +5 护盾
        player.regenTimer = Math.max(0, player.regenTimer - dt);
        player.hp = Math.min(player.maxHp, player.hp + 8 * dt);
        player.armor = Math.min(player.maxArmor + 20, player.armor + 5 * dt);
      } else if (player.operator.id === 'solis' && player.hp < player.maxHp && performance.now() - lastHurtTime > 4000) {
        // 陽絨·被动：脱战 4 秒后每秒 +3 生命
        player.hp = Math.min(player.maxHp, player.hp + 3 * dt);
      }
    }
    if (player.cryoSlowTimer > 0) player.cryoSlowTimer = Math.max(0, player.cryoSlowTimer - dt);
    if (overclockTimer > 0) overclockTimer = Math.max(0, overclockTimer - dt);
    if (player.slideCd > 0) player.slideCd = Math.max(0, player.slideCd - dt);

    if (meleeComboTimer > 0) {
      meleeComboTimer = Math.max(0, meleeComboTimer - dt);
      if (meleeComboTimer <= 0) meleeComboStep = 0;
    }
    updateReload(dt);
    updateFanFire(dt);

    // Auto-fire & Hold-to-Combo Melee
    if (!invOpen && mouseDown && ((player.slot === 1 && player.weaponCfg && player.weaponCfg.auto) || (player.slot === 2 && !meleeHoldDone))) {
      tryAttack();
    }

    updateMovement(dt);
    if (pulseScanTimer > 0) pulseScanTimer = Math.max(0, pulseScanTimer - dt);
    if (bombPhaseRing) bombPhaseRing.rotation.z += dt * 0.5;

    // Apply kinetic camera transform + Tactical Lean/Peek (Z/X or Mouse Side Buttons!) + ADS Auto-Track!
    const leanTarget = (keys[kb('leanRight')] ? 1 : 0) - (keys[kb('leanLeft')] ? 1 : 0);
    player.lean = (player.lean || 0) + (leanTarget - (player.lean || 0)) * Math.min(1, dt * 13);
    const yawCos = Math.cos(player.yaw), yawSin = Math.sin(player.yaw);
    const camTarget = eyeTarget.set(
      player.pos.x + yawCos * player.lean * 0.42,
      player.pos.y - Math.abs(player.lean) * 0.06,
      player.pos.z - yawSin * player.lean * 0.42
    );
    if (Math.abs(player.lean) > 0.02) constrainSegment(player.pos, camTarget, mapData, 0.16);

    camShake = Math.max(0, camShake - dt * 0.24);
    camLandDip = Math.max(0, camLandDip - dt * 0.55);
    player3pLandDip = Math.max(0, player3pLandDip - dt * 1.45);
    if (vmMuzzleLight && vmMuzzleLight.intensity > 0.01) {
      vmMuzzleLight.intensity *= Math.exp(-38 * dt);
      if (vmMuzzleLight.intensity < 0.02) vmMuzzleLight.intensity = 0;
    }
    if (recoilVisualRecover > 0.0002 && !mouseDown) {
      const recStep = recoilVisualRecover * (1 - Math.exp(-10 * dt));
      recoilVisualRecover = Math.max(0, recoilVisualRecover - recStep);
      player.pitch = Math.max(-1.45, player.pitch - recStep * 0.856); // 回正约 55% 上抬量 (0.45*0.856/0.7)
    }
    edgeTurn(dt);
    let swayPitch = 0;
    let swayYaw = 0;
    const isHighScopeActive = !mobileMode && !!(player.ads && player.slot === 1 && player.weaponCfg && player.weaponCfg.hasScope && adsBlend >= 0.45);
    if (breathCooldown > 0) breathCooldown = Math.max(0, breathCooldown - dt);
    if (isHighScopeActive) {
      const shiftHeld = !!(keys['ShiftLeft'] || keys['ShiftRight']);
      if (shiftHeld && breathCooldown <= 0 && holdBreathTimer < 3.5) {
        holdBreathTimer += dt;
        if (holdBreathTimer >= 3.5) breathCooldown = 2.5;
        if (window.GameCombatFX) GameCombatFX.setHoldBreath(true, Math.max(0, 1 - holdBreathTimer / 3.5));
      } else {
        if (!shiftHeld && holdBreathTimer > 0) holdBreathTimer = Math.max(0, holdBreathTimer - dt * 1.4);
        breathPhase += dt * 1.65;
        swayPitch = Math.sin(breathPhase) * 0.0018;
        swayYaw = Math.sin(breathPhase * 2.0) * 0.0012;
        if (window.GameCombatFX) GameCombatFX.setHoldBreath(false, 0);
      }
    } else {
      holdBreathTimer = Math.max(0, holdBreathTimer - dt * 1.8);
      if (window.GameCombatFX) GameCombatFX.setHoldBreath(false, 0);
    }
    const shakeX = (Math.random() - 0.5) * camShake;
    const shakeY = (Math.random() - 0.5) * camShake;
    camera.position.set(camTarget.x + shakeX, camTarget.y - camLandDip + shakeY, camTarget.z);
    const strafeInput = (keys[kb('moveRight')] || keys['ArrowRight'] ? 1 : 0) - (keys[kb('moveLeft')] || keys['ArrowLeft'] ? 1 : 0);
    // 步伐：起步漸入、停步漸出；側移側傾平滑過渡，視線不再瞬間跳歪
    const strideSpd = player._lastHorizSpd || 0;
    const striding = player.onGround && !player.climbing && player.slideTimer <= 0 && strideSpd > 0.8;
    const strideK = 1 - Math.exp(-9 * dt);
    vmStride.w += ((striding ? Math.min(1, strideSpd / 8) : 0) - vmStride.w) * strideK;
    vmStride.bank += (strafeInput * -0.014 - vmStride.bank) * strideK;
    const strafeBank = vmStride.bank;
    if (!player.ads) camera.position.y -= Math.abs(Math.sin(player.walkBob)) * 0.014 * vmStride.w;
    const leanRoll = -player.lean * 0.165;
    const slideRoll = player.slideTimer > 0 ? -0.085 * Math.sin((player.slideTimer / 0.62) * Math.PI) : 0;
    const reloadRoll = player.reloading ? Math.sin(performance.now() * 0.005) * 0.022 : 0;
    const euler = new THREE.Euler(player.pitch + shakeY * 0.4 + swayPitch, player.yaw + shakeX * 0.4 + swayYaw, slideRoll + strafeBank + leanRoll + reloadRoll, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    // Seamless First-Person / Over-the-Shoulder Third-Person Walker Camera ([K] / [F5])
    const show3P = thirdPerson && !player.ads && player.hp > 0 && !!player3pMesh;
    if (!show3P) resetShoulderCamera();
    if (viewmodelGroup) viewmodelGroup.visible = !show3P;
    if (show3P && player3pMesh) {
      const wantW = player.slot === 2 ? 'melee_katana' : (player.weaponId || 'm4a1');
      const wantS = player.activeSkinId || 'default';
      const wantK = (player.knifeCfg && player.knifeCfg.id) || (GameStorage.get().equippedKnife) || 'knife_default';
      if (player3pMesh.userData._wKey !== wantW || player3pMesh.userData._sKey !== wantS || player3pMesh.userData._kKey !== wantK) {
        rebuildPlayer3pMesh();
      }
    }
    if (player3pMesh) {
      player3pMesh.visible = show3P;
      if (show3P) {
        const feetY = player.pos.y - (player.eyeHeight || 1.7);
        player3pMesh.position.set(player.pos.x, feetY, player.pos.z);
        player3pMesh.rotation.y = player.yaw + Math.PI;
        const hSpd = player._lastHorizSpd || 0;
        if (hSpd > 0.35) player3pWalkPhase += dt * (5.2 + hSpd * 0.78);
        if (player.slideTimer > 0) {
          player3pSlideTimerVfx -= dt;
          if (player3pSlideTimerVfx <= 0) {
            player3pSlideTimerVfx = 0.055;
            spawnFootVfx(player.pos.x, feetY, player.pos.z, 'slide');
          }
        } else if (player.onGround && hSpd > 3.5) {
          player3pStepTimer -= dt;
          if (player3pStepTimer <= 0) {
            player3pStepTimer = 0.28;
            spawnFootVfx(player.pos.x, feetY, player.pos.z, 'dust');
          }
        }
        animateBlenderWalker(player3pMesh, hSpd > 0.35 ? Math.min(1.0, hSpd / 7.5) : 0, player3pWalkPhase, mouseDown, player.crouching || player.slideTimer > 0, {
          dt,
          sliding: player.slideTimer > 0,
          inspecting: gunInspectAnim > 0 || inspectAnim > 0,
          reloading: !!player.reloading,
          airborne: !player.onGround,
          melee: player.slot === 2,
          slash: slashAnim,
          slashStyle: activeSlashStyle,
          velY: player.vel ? player.vel.y : 0,
          pitch: player.pitch,
          landDip: player3pLandDip,
          strafe: strafeInput,
          recoil: Math.min(1, camShake * 4.5)
        });
        const cam3p = shoulderTarget.set(
          camTarget.x + yawSin * 2.35 + yawCos * 0.48,
          camTarget.y + 0.24 - Math.sin(player.pitch) * 0.65,
          camTarget.z + yawCos * 2.35 - yawSin * 0.48
        );
        cam3p.y = Math.max(feetY + 0.45, cam3p.y);
        if (!placeShoulderCamera(camTarget, cam3p, dt)) {
          // 背贴墙时使用已算好的第一人称镜头，避免看到头盔和背包内部。
          player3pMesh.visible = false;
          if (viewmodelGroup) viewmodelGroup.visible = true;
        } else {
          camera.position.copy(cam3p);
        }
      }
    }

    // Kinetic Sprint FOV Rush & ADS FOV smoothing (frame-rate independent exponential curve, zero redundant matrix rebuilds!)
    const isTacticalSprint = (keys[kb('sprint')] || joyInput.sprint) && !player.ads && !player.stealthWalk && (keys[kb('moveForward')] || keys['ArrowUp'] || (joyInput.active && joyInput.sprint));
    const targetFov = (player.ads && player.slot === 1 && player.weaponCfg) ? player.weaponCfg.adsFov : (isTacticalSprint ? 82 : 75);
    if (Math.abs(targetFov - camera.fov) > 0.01) {
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-20 * dt));
      camera.updateProjectionMatrix();
    }

    const isMobileScope = isMobileTouchUI()
      || !!(document.body && document.body.classList.contains('virtual-landscape'));
    const wantsScope = !!(player.ads && player.slot === 1 && player.weaponCfg && player.weaponCfg.hasScope);
    const opticIdCur = (player.weaponCfg && player.weaponCfg.mods && player.weaponCfg.mods.optic) || 'none';
    adsBlend += ((wantsScope ? 1 : 0) - adsBlend) * (1 - Math.exp(-(isMobileScope ? 26 : 20) * dt));
    if (!wantsScope && adsBlend < 0.04) adsBlend = 0;
    const isScoped = wantsScope && adsBlend >= (isMobileScope ? 0.45 : 0.68);

    const scopeOv = document.getElementById('scope-overlay');
    if (scopeOv) {
      scopeOv.classList.toggle('hidden', !isScoped);
      scopeOv.classList.toggle('active', isScoped);
      if (isScoped) {
        const skType = opticIdCur === 'thermal_8x' ? 'thermal'
          : (opticIdCur === 'smart_target_6x' ? 'smart'
          : (opticIdCur === 'acog_4x' ? 'acog'
          : (opticIdCur === 'lpvo_6x' ? 'lpvo'
          : (player.weaponCfg.hasScope ? 'sniper' : 'dot'))));
        const dotColor = skType === 'smart' ? '#00ffaa'
          : (skType === 'thermal' ? '#ffb020'
          : ((opticIdCur === 'holo_2x' || opticIdCur === 'holo_prism_3x') ? '#2cf4ff' : '#ff2a55'));
        const scopeKey = skType + '_' + dotColor;
        if (_lastScopeKey !== scopeKey) {
          _lastScopeKey = scopeKey;
          scopeOv.dataset.scopeType = skType;
          const svgEl = document.getElementById('scope-reticle-svg');
          const hudEl = document.getElementById('scope-hud-readout');
          if (svgEl) {
            if (skType === 'acog') {
              svgEl.innerHTML = `<line x1="-100" y1="0" x2="-10" y2="0" stroke="#94a3b8" stroke-width="0.9"/><line x1="10" y1="0" x2="100" y2="0" stroke="#94a3b8" stroke-width="0.9"/><line x1="0" y1="10" x2="0" y2="95" stroke="#94a3b8" stroke-width="0.9"/><polygon points="0,-5 -4.5,3 -2.2,3 0,-1.5 2.2,3 4.5,3" fill="#ff3b5c"/><line x1="-6" y1="16" x2="6" y2="16" stroke="#cbd5e1" stroke-width="0.8"/><line x1="-4" y1="28" x2="4" y2="28" stroke="#cbd5e1" stroke-width="0.8"/><line x1="-3" y1="40" x2="3" y2="40" stroke="#cbd5e1" stroke-width="0.8"/>`;
            } else if (skType === 'thermal' || skType === 'smart') {
              const col = skType === 'smart' ? '#00ffaa' : '#ffb020';
              svgEl.innerHTML = `<line x1="-95" y1="0" x2="-14" y2="0" stroke="${col}" stroke-width="1.1"/><line x1="14" y1="0" x2="95" y2="0" stroke="${col}" stroke-width="1.1"/><line x1="0" y1="-95" x2="0" y2="-14" stroke="${col}" stroke-width="1.1"/><line x1="0" y1="14" x2="0" y2="95" stroke="${col}" stroke-width="1.1"/><circle cx="0" cy="0" r="14" fill="none" stroke="${col}" stroke-width="0.9" stroke-dasharray="6 4"/><circle cx="0" cy="0" r="1.8" fill="#ff2a55"/><path d="M-24,-24 L-16,-24 M-24,-24 L-24,-16 M24,-24 L16,-24 M24,-24 L24,-16 M-24,24 L-16,24 M-24,24 L-24,16 M24,24 L16,24 M24,24 L24,16" stroke="${col}" stroke-width="1.1" fill="none"/>`;
            } else {
              // Precision Mil-Dot / LPVO fine crosshair
              svgEl.innerHTML = `<line x1="-100" y1="0" x2="-6" y2="0" stroke="rgba(226,232,240,0.85)" stroke-width="0.8"/><line x1="6" y1="0" x2="100" y2="0" stroke="rgba(226,232,240,0.85)" stroke-width="0.8"/><line x1="0" y1="-100" x2="0" y2="-6" stroke="rgba(226,232,240,0.85)" stroke-width="0.8"/><line x1="0" y1="6" x2="0" y2="100" stroke="rgba(226,232,240,0.85)" stroke-width="0.8"/><line x1="-100" y1="0" x2="-46" y2="0" stroke="#0f172a" stroke-width="2.6"/><line x1="46" y1="0" x2="100" y2="0" stroke="#0f172a" stroke-width="2.6"/><line x1="0" y1="46" x2="0" y2="100" stroke="#0f172a" stroke-width="2.6"/>${[-32,-20,-10,10,20,32].map(v => `<circle cx="${v}" cy="0" r="1.0" fill="#e2e8f0"/><circle cx="0" cy="${v}" r="1.0" fill="#e2e8f0"/>`).join('')}<circle cx="0" cy="0" r="1.5" fill="#ff2a55"/>`;
            }
          }
          if (hudEl) {
            const labels = { acog: '4× ACOG · BDC', lpvo: '6× LPVO', thermal: '8× FLIR 热感', smart: '6× AI 追踪', sniper: 'OPTIC 8×' };
            hudEl.textContent = labels[skType] || 'OPTIC';
          }
        }
      }
    }
    const hideCrosshairForOptic = isScoped || (player.ads && player.slot === 1 && opticIdCur !== 'none');
    document.getElementById('crosshair').classList.toggle('hidden', hideCrosshairForOptic);
    document.getElementById('crosshair').classList.toggle('ads', player.ads && !hideCrosshairForOptic);

    if (gunMesh) {
      gunMesh.visible = player.slot === 1 && !isScoped;
      const winOptic = gunMesh.userData && gunMesh.userData.windowOptic;
      if (winOptic) winOptic.scale.z += ((player.ads ? 0.26 : 1) - winOptic.scale.z) * (1 - Math.exp(-18 * dt));
      const opticId = opticIdCur;
      const adsOff = (gunMesh.userData && gunMesh.userData.adsEyeOffset) || { x: 0, y: -0.102, z: -0.18 };
      // 槍身隨步伐走 8 字：左右各一步、每步下沉一次，停步即歸中
      const strideS = Math.sin(player.walkBob) * vmStride.w, strideD = Math.cos(player.walkBob * 2) * vmStride.w;
      let targetX = player.ads ? adsOff.x : 0.22 + strideS * 0.011;
      let targetY = player.ads ? adsOff.y : -0.21 + strideD * 0.007;
      let targetZ = player.ads ? adsOff.z : -0.43;
      let targetRotX = player.ads ? 0 : -0.03 - strideD * 0.010;
      let targetRotY = player.ads ? 0 : 0.09;
      let targetRotZ = player.ads ? 0 : 0.11 - strideS * 0.022;
      // 站定时跟着呼吸轻轻起伏，走动时由步伐接管；开镜只留极小幅度
      const br = performance.now() * 0.001, still = 1 - Math.min(1, vmStride.w || 0), calm = still * (player.ads ? 0.10 : 1);
      targetY += Math.sin(br * 1.55) * 0.0042 * calm;
      targetX += Math.sin(br * 0.78 + 0.6) * 0.0022 * calm;
      targetRotX += Math.sin(br * 1.55 - 0.5) * 0.0075 * calm;
      targetRotZ += Math.sin(br * 0.78) * 0.0060 * calm;
      if (gunDrawAnim > 0) {
        gunDrawAnim = Math.max(0, gunDrawAnim - dt);
        const dp = Math.pow(gunDrawAnim / gunDrawDuration, 2);
        targetY -= 0.14 * dp;
        targetZ += 0.06 * dp;
        targetRotX -= 0.34 * dp;
        targetRotZ += 0.24 * dp;
      }
      if (isTacticalSprint && !player.reloading && gunInspectAnim <= 0) {
        // Ergonomic tactical low-ready diagonal cant across chest with clean stride cadence
        targetX = 0.11 + strideS * 0.020;
        targetY = -0.245 + strideD * 0.012;
        targetZ = -0.40;
        targetRotX = -0.09 - strideD * 0.018;
        targetRotY = 0.34 + strideS * 0.030;
        targetRotZ = 0.14 - strideS * 0.035;
      }

      if (player.ads && gunInspectAnim > 0) gunInspectAnim = 0;
      if (gunInspectAnim > 0 && !player.reloading && !player.ads) {
        gunInspectAnim = Math.max(0, gunInspectAnim - dt);
        const t = 1 - gunInspectAnim / Math.max(0.1, gunInspectDuration);
        const sm = x => x * x * (3 - 2 * x);
        // Smooth CS2/Tarkov Tactical Inspect with bounded ergonomic wrist angles (keeps arms naturally connected)
        if (t < 0.24) {
          const p = sm(t / 0.24);
          targetX = 0.22 - 0.11 * p;
          targetY = -0.21 + 0.05 * p;
          targetZ = -0.43 + 0.04 * p;
          targetRotY = 0.44 * p;
          targetRotZ = 0.18 * p;
          targetRotX = 0.06 * p;
        } else if (t < 0.56) {
          const p = sm((t - 0.24) / 0.32);
          targetX = 0.11 - 0.03 * Math.sin(p * Math.PI);
          targetY = -0.16 + 0.02 * Math.sin(p * Math.PI);
          targetZ = -0.39 - 0.02 * Math.sin(p * Math.PI);
          targetRotY = 0.44 - 0.88 * p;
          targetRotZ = 0.18 - 0.38 * p;
          targetRotX = 0.06 + 0.05 * Math.sin(p * Math.PI);
        } else if (t < 0.80) {
          const p = sm((t - 0.56) / 0.24);
          const breathe = Math.sin(t * 14) * 0.006;
          targetX = 0.11 + 0.04 * p;
          targetY = -0.16 + breathe;
          targetZ = -0.39 - 0.01 * p;
          targetRotY = -0.44 + 0.30 * p;
          targetRotZ = -0.20 + 0.12 * p;
          targetRotX = 0.06 + breathe;
        } else {
          const p = sm((t - 0.80) / 0.20);
          targetX = 0.15 + 0.07 * p;
          targetY = -0.16 - 0.05 * p;
          targetZ = -0.40 - 0.03 * p;
          targetRotY = -0.14 * (1 - p);
          targetRotZ = -0.08 * (1 - p);
          targetRotX = 0.06 * (1 - p);
        }
      }

      // 金/红枪检视追加展示翻腕，与低阶枪区分
      if (gunInspectAnim > 0 && !player.reloading && !player.ads && (gunMesh.userData.tierRank || 1) >= 4) {
        const k = Math.sin(Math.PI * (1 - gunInspectAnim / Math.max(0.1, gunInspectDuration)));
        const extra = gunMesh.userData.tierRank >= 5 ? 1 : 0.6;
        targetRotZ += 0.34 * k * k * extra;
        targetY += 0.035 * k * extra;
      }

      const magObj = gunMesh.userData.magObj;
      const fpLeftHand = gunMesh.userData && (gunMesh.userData.fpLeftHand || gunMesh.userData.fpLeftArm);
      const fpLeftBase = (fpLeftHand && fpLeftHand.userData && fpLeftHand.userData.basePos) || { x: 0, y: 0, z: 0 };
      const magBaseY = (gunMesh.userData && gunMesh.userData.magBaseY != null) ? gunMesh.userData.magBaseY : 0;
      const magWell = gunMesh.userData.magWell;
      const magTravel = player.weaponCfg?.id === 'm4a1' ? 0.205 : 0.34;
      const holdMag = !!(player.reloading && !player.isShellReload && magObj && magWell?.hasMag);
      if (fpLeftHand) fpLeftHand.userData.onMagazine = holdMag;
      if (player.reloading && player.isShellReload) {
        // 逐发装填只向装填口送弹，管式枪不抽出整只弹匣。
        const cycle = 1 - Math.max(0, player.reloadTimer) / Math.max(0.1, player.reloadTotal);
        const reach = Math.sin(Math.PI * cycle) ** 2;
        targetRotZ += 0.19 * reach;
        targetRotX -= 0.08 * reach;
        if (fpLeftHand) fpLeftHand.position.copy(fpLeftBase).lerp(
          _vTmpC.set(-0.026, -0.072, -0.115), reach);
      } else if (player.reloading) {
        const prog = Math.max(0, Math.min(1, 1 - player.reloadTimer / Math.max(0.1, player.reloadTotal)));
        const sm = x => x * x * (3 - 2 * x);
        if (prog < 0.22) {
          const p = sm(prog / 0.22);
          // 枪抬进画面、弹匣井转向自己：手和弹匣的动作全程看得到
          targetX = 0.22 - 0.07 * p;
          targetY += 0.105 * p;
          targetZ -= 0.05 * p;
          targetRotZ = 0.11 - 0.49 * p;
          targetRotY = 0.09 + 0.25 * p;
          targetRotX = -0.03 + 0.21 * p;
          if (magObj) { magObj.visible = true; magObj.position.y = magBaseY; }
          if (fpLeftHand && !holdMag) fpLeftHand.position.set(fpLeftBase.x + 0.02 * p, fpLeftBase.y - 0.04 * p, fpLeftBase.z + 0.12 * p);
        } else if (prog < 0.48) {
          const p = sm((prog - 0.22) / 0.26);
          const tug = Math.sin(Math.min(1, p * 3) * Math.PI);
          targetX = 0.15;
          targetY += 0.105 - 0.018 * tug;
          targetZ -= 0.05;
          targetRotZ = -0.38 - 0.05 * tug;
          targetRotY = 0.34;
          targetRotX = 0.18 - 0.05 * tug;
          if (magObj) {
            magObj.visible = true;
            magObj.position.y = magBaseY - magTravel * p;
          }
          if (fpLeftHand && !holdMag) fpLeftHand.position.set(fpLeftBase.x + 0.02, fpLeftBase.y - 0.04 - 0.22 * p, fpLeftBase.z + 0.12);
        } else if (prog < 0.76) {
          const p = sm((prog - 0.48) / 0.28);
          const seatJolt = p > 0.82 ? Math.sin(((p - 0.82) / 0.18) * Math.PI) * 0.032 : 0;
          targetX = 0.15;
          targetY += 0.105 + seatJolt;
          targetZ -= 0.05;
          targetRotZ = -0.38 + seatJolt * 1.4;
          targetRotY = 0.34;
          targetRotX = 0.18 + seatJolt * 2.0;
          if (magObj) {
            magObj.visible = true;
            magObj.position.y = magBaseY - magTravel * (1 - p);
          }
          if (fpLeftHand && !holdMag) fpLeftHand.position.set(fpLeftBase.x + 0.02, fpLeftBase.y - 0.26 + 0.22 * p + seatJolt, fpLeftBase.z + 0.12);
        } else {
          const p = sm((prog - 0.76) / 0.24);
          const rackKick = p < 0.48 ? Math.sin((p / 0.48) * Math.PI) : 0;
          targetX = 0.15 + 0.07 * p;
          targetY += 0.105 * (1 - p);
          targetZ += -0.05 * (1 - p) + 0.04 * rackKick;
          targetRotZ = -0.38 + 0.49 * p + 0.10 * rackKick;
          targetRotY = 0.34 - 0.25 * p;
          targetRotX = 0.18 - 0.21 * p + 0.08 * rackKick;
          if (magObj) { magObj.visible = true; magObj.position.y = magBaseY; }
          if (fpLeftHand && !holdMag) fpLeftHand.position.set(fpLeftBase.x + 0.02 * (1 - p), fpLeftBase.y - 0.04 * (1 - p) + 0.04 * rackKick, fpLeftBase.z + 0.12 * (1 - p) + 0.07 * rackKick);
        }
        if (holdMag && fpLeftHand) {
          // 依枪型的弹匣井定位，抽出和插入阶段直接跟随弹匣的实际行程。
          const grip = sm(Math.min(1, prog / 0.22, (1 - prog) / 0.24));
          const travel = magObj.position.y - magBaseY;
          const arc = Math.sin(Math.PI * grip);
          fpLeftHand.position.copy(fpLeftBase).lerp(
            _vTmpC.set(-0.026, magWell.y - 0.065 + travel, magWell.z + 0.02), grip);
          fpLeftHand.position.x -= 0.045 * arc;
          fpLeftHand.position.y -= 0.035 * arc;
        }
      } else {
        if (magObj) { magObj.visible = true; magObj.position.y = magBaseY; }
        if (fpLeftHand) fpLeftHand.position.set(fpLeftBase.x, fpLeftBase.y, fpLeftBase.z);
      }

      // Frame-rate independent exponential smoothing for snappy, silky-smooth ADS, sprint & reload motion at 60-240Hz!
      const posK = 1 - Math.exp(-22 * dt);
      const rotK = 1 - Math.exp(-20 * dt);
      gunMesh.position.x += (targetX - gunMesh.position.x) * posK;
      gunMesh.position.y += (targetY - gunMesh.position.y) * posK;
      gunMesh.position.z += (targetZ - gunMesh.position.z) * posK;
      gunMesh.rotation.x += (targetRotX - gunMesh.rotation.x) * rotK;
      gunMesh.rotation.y += (targetRotY - gunMesh.rotation.y) * rotK;
      gunMesh.rotation.z += (targetRotZ - gunMesh.rotation.z) * rotK;

      if (fpArmsIkRig) {
        fpArmsIkRig.visible = gunMesh.visible;
        if (fpArmsIkRig.visible && GameModels.updateFirstPersonArmsIK) {
          GameModels.updateFirstPersonArmsIK(fpArmsIkRig, gunMesh);
        }
      }

      // Animate High-Tier Skin flowing plasma circuit UV, precision gyro rings, orbiting embers & Reactive Kill-Evolution VFX!
      if (gunMesh.userData) {
        const tNow = performance.now() / 1000;
        const rStage = gunMesh.userData.reactiveStage || 0;
        if (gunMesh.userData.flowTex) {
          gunMesh.userData.flowTex.offset.x = (tNow * (0.28 + rStage * 0.18)) % 1;
        }
        if (Array.isArray(gunMesh.userData.spinRings)) {
          gunMesh.userData.spinRings.forEach(item => {
            if (item && item.mesh) item.mesh.rotation.z += dt * item.speed * (1 + rStage * 0.35);
          });
        }
        if (Array.isArray(gunMesh.userData.fxEmbers)) {
          gunMesh.userData.fxEmbers.forEach(em => {
            if (!em || !em.mesh) return;
            const a = em.phase + tNow * em.spd * (1 + rStage * 0.28);
            em.mesh.position.x = Math.cos(a) * em.rad;
            em.mesh.position.y = 0.016 + Math.sin(a) * (em.rad * 0.85);
            em.mesh.rotation.y = a * 2;
          });
        }
        const rfx = gunMesh.userData.reactiveFx;
        if (rfx) {
          rfx.rings.forEach(r => {
            r.mesh.rotation.x += dt * r.sx;
            r.mesh.rotation.y += dt * r.sy;
            r.mesh.rotation.z += dt * r.sz;
          });
          rfx.embers.forEach(em => {
            const a = em.phase + tNow * em.spd;
            em.mesh.position.x = Math.cos(a) * em.rad;
            em.mesh.position.y = 0.022 + Math.sin(a) * (em.rad * 0.72) + ((tNow * 0.4 + em.phase) % 1) * em.lift;
            em.mesh.position.z = em.baseZ + Math.sin(a * 0.6) * 0.03;
            em.mesh.rotation.y = a * 2.5;
            em.mesh.rotation.x = a * 1.4;
          });
          rfx.arcs.forEach(ar => {
            const flicker = Math.sin(tNow * 24 + ar.phase) > -0.15 ? 0.92 : 0.15;
            ar.line.material.opacity = flicker;
            ar.line.position.x = (Math.random() - 0.5) * 0.008;
            ar.line.position.y = (Math.random() - 0.5) * 0.006;
          });
          rfx.coreGlows.forEach(cg => {
            cg.mesh.material.opacity = cg.baseOp * (0.72 + 0.28 * Math.sin(tNow * (5 + rfx.stage * 2)));
          });
        }
        animateGunSkinFx(gunMesh.userData.skinFxNodes, dt, tNow, rStage);
        updateGunTierFx(dt, tNow);
      }
    } else if (fpArmsIkRig && player.slot !== 2) {
      fpArmsIkRig.visible = false;
    }

    if (katanaMesh && player.slot === 2) {
      const aura = katanaMesh.getObjectByName('dragonAura');
      const bL = katanaMesh.getObjectByName('butterflyHandleL');
      const bR = katanaMesh.getObjectByName('butterflyHandleR');
      let leftArmTarget = null;

      if (slashAnim > 0) {
        knifeDrawAnim = 0;
        const slashRate = (activeSlashStyle === 'overhead') ? 3.5 : (activeSlashStyle === 'thrust' ? 5.2 : 4.6);
        slashAnim = Math.max(0, slashAnim - dt * slashRate * (player.knifeCfg?.motion?.swing || 1));
        const swing = Math.sin(slashAnim * Math.PI);
        if (activeSlashStyle === 'slash_l') {
          // Left-to-right reverse slash
          katanaMesh.position.set(-0.20 + swing * 0.55, -0.22 + swing * 0.14, -0.46 - swing * 0.22);
          katanaMesh.rotation.set(0.18 + swing * 0.9, 0.35 - swing * 1.65, -0.35 + swing * 1.15);
        } else if (activeSlashStyle === 'thrust') {
          // Fast Delta-style forward lunge stab
          katanaMesh.position.set(0.24 - swing * 0.18, -0.20 + swing * 0.05, -0.42 - swing * 0.44);
          katanaMesh.rotation.set(-0.08 + swing * 0.22, -0.10, 0.06);
        } else if (activeSlashStyle === 'overhead') {
          // High vertical overhead cleave
          const p = 1 - slashAnim;
          const chop = Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5);
          katanaMesh.position.set(0.22 - swing * 0.12, -0.02 + (1 - chop) * 0.24 - chop * 0.28, -0.44 - swing * 0.30);
          katanaMesh.rotation.set(0.75 - chop * 1.85, -0.15, 0.12);
        } else {
          // Right-to-left diagonal slash
          katanaMesh.position.set(0.32 - swing * 0.54, -0.22 + swing * 0.12, -0.45 - swing * 0.26);
          katanaMesh.rotation.set(0.15 + swing * 1.1, -0.3 + swing * 1.65, 0.25 - swing * 1.2);
        }
      } else if (knifeDrawAnim > 0) {
        knifeDrawAnim = Math.max(0, knifeDrawAnim - dt);
        const elapsed = Math.max(0, knifeDrawDuration - knifeDrawAnim);
        // 先回基準姿勢，避免切刀片段缺軌時持刀動態逐幀累加
        katanaMesh.position.set(0.32, -0.25, -0.45);
        katanaMesh.rotation.set(0.15, -0.3, 0.25);
        const sample = (window.GameGLB && GameGLB.sampleClip)
          ? GameGLB.sampleClip('anim_knife_switch', knifeDrawClip, elapsed * 1.35)
          : null;
        if (sample && sample.nodes && sample.nodes.KnifeRoot) {
          const kr = sample.nodes.KnifeRoot;
          if (kr.pos) katanaMesh.position.set(kr.pos[0], kr.pos[1], kr.pos[2]);
          if (kr.quat) katanaMesh.quaternion.set(kr.quat[0], kr.quat[1], kr.quat[2], kr.quat[3]);
          if (bL && bR) {
            const hl = sample.nodes.ButterflyHandleL;
            const hr = sample.nodes.ButterflyHandleR;
            if (hl && hl.quat) bL.quaternion.set(hl.quat[0], hl.quat[1], hl.quat[2], hl.quat[3]);
            if (hr && hr.quat) bR.quaternion.set(hr.quat[0], hr.quat[1], hr.quat[2], hr.quat[3]);
          }
          const lNode = sample.nodes.LeftHandTarget;
          if (lNode && lNode.pos && knifeDrawClip === 'Draw_Katana' && lNode.pos[1] > -0.48) {
            _knifeLeftTmp.set(lNode.pos[0], lNode.pos[1], lNode.pos[2]);
            leftArmTarget = _knifeLeftTmp;
          }
        } else {
          const u = Math.max(0, Math.min(1, 1 - knifeDrawAnim / Math.max(0.1, knifeDrawDuration)));
          const sm = x => x * x * (3 - 2 * x);
          const p = sm(u);
          const kTypeD = (player.knifeCfg && player.knifeCfg.inspectType) || 'tilt';
          if (kTypeD === 'butterfly') {
            const flip = u < 0.72 ? sm(u / 0.72) : 1;
            const open = Math.sin(Math.min(1, u * 1.4) * Math.PI) * 0.75;
            katanaMesh.position.set(0.42 - 0.10 * p, -0.48 + 0.23 * p, -0.34 - 0.11 * p);
            katanaMesh.rotation.set(0.35 - 0.20 * p, -0.55 + 0.25 * p, 0.25 + (1 - flip) * Math.PI * 2);
            if (bL) bL.rotation.x = open;
            if (bR) bR.rotation.x = -open;
          } else if (kTypeD === 'karambit' || kTypeD === 'kunai') {
            katanaMesh.position.set(0.44 - 0.12 * p, -0.44 + 0.19 * p, -0.36 - 0.09 * p);
            katanaMesh.rotation.set(0.28 - 0.13 * p, -0.42 + 0.12 * p, 0.25 + (1 - p) * Math.PI * 2);
          } else if (kTypeD === 'katana' || kTypeD === 'dragon' || kTypeD === 'scythe') {
            const sweep = Math.sin(u * Math.PI);
            katanaMesh.position.set(-0.08 + 0.40 * p, -0.46 + 0.21 * p + sweep * 0.06, -0.34 - 0.11 * p);
            katanaMesh.rotation.set(0.55 - 0.40 * p, 0.25 - 0.55 * p, -0.45 + 0.70 * p);
            if (aura) aura.material.opacity = sweep * 0.55;
          } else {
            katanaMesh.position.set(0.45 - 0.13 * p, -0.48 + 0.23 * p, -0.35 - 0.10 * p);
            katanaMesh.rotation.set(0.45 - 0.30 * p, -0.45 + 0.15 * p, 0.25 + (1 - p) * 1.6);
          }
        }
      } else if (inspectAnim > 0) {
        inspectAnim = Math.max(0, inspectAnim - dt);
        const t = 1 - inspectAnim / Math.max(0.1, inspectDuration);
        const smooth = x => x * x * (3 - 2 * x);
        const kType = player.knifeCfg ? player.knifeCfg.inspectType : 'tilt';
        if (kType === 'butterfly') {
          // Smooth CS2-style 3-beat Balisong flourish: open handles -> 1 clean spin -> admire side profile -> settle!
          const p1 = smooth(Math.min(1, t / 0.28));
          const p2 = t > 0.28 ? smooth(Math.min(1, (t - 0.28) / 0.44)) : 0;
          const p3 = t > 0.72 ? smooth((t - 0.72) / 0.28) : 0;
          const hold = 1 - p3;
          katanaMesh.position.set(0.32 - 0.18 * p1 * hold, -0.25 + 0.11 * p1 * hold, -0.45 - 0.05 * p1 * hold);
          katanaMesh.rotation.set(0.15 + 0.18 * p1 * hold, -0.3 - 0.85 * p1 * hold + p2 * Math.PI * 2, 0.25 + 0.35 * Math.sin(p2 * Math.PI) * hold);
          if (bL && bR) {
            const spread = Math.sin(t * Math.PI * 2) * 0.55 * hold;
            bL.rotation.x = spread;
            bR.rotation.x = -spread;
          }
        } else if (kType === 'karambit' || kType === 'kunai') {
          // Crisp CS2 Karambit / Kunai finger-ring twirl: raise -> controlled 360° finger spin -> angled blade admire -> settle!
          const raise = t < 0.2 ? smooth(t / 0.2) : (t > 0.8 ? smooth((1 - t) / 0.2) : 1);
          const spin = (t >= 0.18 && t <= 0.64) ? smooth((t - 0.18) / 0.46) : (t > 0.64 ? 1 : 0);
          katanaMesh.position.set(0.32 - 0.17 * raise, -0.25 + 0.10 * raise, -0.45 - 0.04 * raise);
          katanaMesh.rotation.set(0.15 + 0.22 * raise, -0.3 - 0.75 * raise, 0.25 + spin * Math.PI * (kType === 'kunai' ? 4 : 2));
        } else if (kType === 'dragon' || kType === 'katana' || kType === 'scythe') {
          // Regal horizontal katana / war-scythe presentation + light-catching edge flip
          const lift = t < 0.22 ? smooth(t / 0.22) : (t > 0.78 ? smooth((1 - t) / 0.22) : 1);
          const flip = (t >= 0.34 && t <= 0.68) ? smooth((t - 0.34) / 0.34) : (t > 0.68 ? 1 : 0);
          katanaMesh.position.set(0.32 - 0.22 * lift, -0.25 + 0.10 * lift, -0.45 - 0.07 * lift);
          katanaMesh.rotation.set(0.15 + 0.16 * lift, -0.3 - 0.92 * lift, 0.25 + 0.52 * lift + Math.sin(flip * Math.PI) * (kType === 'scythe' ? 1.25 : 0.75));
          if (aura) {
            aura.material.opacity = lift * 0.65;
            aura.scale.setScalar(0.85 + lift * 0.45);
            aura.rotation.z += dt * 4.5;
          }
        } else {
          // Clean tactical blade presentation: raise -> admire left side -> rotate to admire right side -> settle
          const lift = t < 0.2 ? smooth(t / 0.2) : (t > 0.8 ? smooth((1 - t) / 0.2) : 1);
          const turn = (t >= 0.28 && t <= 0.72) ? smooth((t - 0.28) / 0.44) : (t > 0.72 ? 1 : 0);
          katanaMesh.position.set(0.32 - 0.16 * lift, -0.25 + 0.09 * lift, -0.45 - 0.04 * lift);
          katanaMesh.rotation.set(0.15 + 0.16 * lift, -0.3 - 0.78 * lift, 0.25 + Math.sin(turn * Math.PI) * 0.95);
        }
      } else {
        katanaMesh.position.set(0.32, -0.25, -0.45);
        katanaMesh.rotation.set(0.15, -0.3, 0.25);
        if (bL) bL.rotation.x = 0;
        if (bR) bR.rotation.x = 0;
        if (aura) aura.material.opacity = 0;
      }

      // 手臂 IK 於下方讀取刀身矩陣，手腕會一併跟著擺動
      applyKnifeLocomotion(katanaMesh, dt);

      if (fpArmsIkRig && GameModels.updateFirstPersonArmsToTargets) {
        fpArmsIkRig.visible = katanaMesh.visible;
        if (katanaMesh.visible) {
          katanaMesh.updateMatrix();
          if (katanaMesh.userData && katanaMesh.userData.wristAnchor) {
            _knifeRightTmp.copy(katanaMesh.userData.wristAnchor.position).applyMatrix4(katanaMesh.matrix);
          } else {
            _knifeRightTmp.set(0.018, -0.018, 0.16).applyMatrix4(katanaMesh.matrix);
          }
          GameModels.updateFirstPersonArmsToTargets(fpArmsIkRig, leftArmTarget, _knifeRightTmp);
        }
      }
    }

    if (muzzleTimer > 0) {
      muzzleTimer -= dt;
      if (muzzleTimer <= 0 && gunMesh?.userData.muzzleFlash) gunMesh.userData.muzzleFlash.visible = false;
    }
  }

  function hasLineOfSight(from, to) {
    // Check if any active Tactical Smoke Cloud blocks vision!
    for (const sm of smokeClouds) {
      _losSegTmp.subVectors(to, from);
      const lenSq = _losSegTmp.lengthSq() || 1;
      _losDiffTmp.subVectors(sm.pos, from);
      const t = Math.max(0, Math.min(1, _losDiffTmp.dot(_losSegTmp) / lenSq));
      _losClosestTmp.copy(from).addScaledVector(_losSegTmp, t);
      if (_losClosestTmp.distanceTo(sm.pos) < sm.radius) return false;
    }
    return !wallBetween(from, to, 0.12);
  }

  // Three.js 仍會命中已隱藏的護盾。保留隱形角色命中盒，只排除已摧毀的屏障及核心。
  function isActiveHit(hit) {
    const data = hit.object.userData;
    return data.genObj?.alive !== false && data.shieldRef?.alive !== false;
  }

  const coverTarget = new THREE.Vector3();
  function behindCover(from, base, height) {
    return wallBetween(from, coverTarget.set(base.x, (base.y || 0) + height, base.z));
  }

  const wallHits = [];
  function firstWallHit(from, to, margin = 0.001) {
    _losDirTmp.subVectors(to, from);
    const dist = _losDirTmp.length();
    if (dist <= margin) return null;
    raycaster.set(from, _losDirTmp.divideScalar(dist));
    raycaster.far = dist - margin;
    raycaster.intersectObjects(mapData.wallMeshes, false, wallHits);
    const hit = wallHits.find(isActiveHit);
    wallHits.length = 0;
    return hit || null;
  }

  function wallBetween(from, to, margin) {
    return !!firstWallHit(from, to, margin);
  }

  // Hoisted 9-Whisker Committed-Steering Navigator + Anti-Stuck Watchdog (zero per-frame closures!)
  function moveBotSmart(bot, moveX, moveZ, spd, dt) {
    const len = Math.hypot(moveX, moveZ);
    if (len < 0.001) return;
    const dx = moveX / len, dz = moveZ / len;
    let chosenX = dx, chosenZ = dz;
    const probeDist = 2.85;

    if (!isRayClear(bot.pos.x, bot.pos.z, dx, dz, probeDist, 0.72)) {
      const s = bot.avoidSide || 1;
      let found = false;
      for (let ai = 0; ai < _BOT_STEER_ANGLES.length; ai++) {
        const ang = _BOT_STEER_ANGLES[ai] * s;
        const c = Math.cos(ang), sn = Math.sin(ang);
        const wx = dx * c - dz * sn;
        const wz = dx * sn + dz * c;
        if (isRayClear(bot.pos.x, bot.pos.z, wx, wz, 2.5, 0.68)) {
          chosenX = wx; chosenZ = wz;
          if (bot.avoidHold <= 0) {
            bot.avoidSide = ang >= 0 ? 1 : -1;
            bot.avoidHold = 1.1;
          }
          found = true;
          break;
        }
      }
      if (!found) {
        chosenX = -dz * s;
        chosenZ = dx * s;
      }
    }

    if (bot.steerX === undefined) { bot.steerX = chosenX; bot.steerZ = chosenZ; }
    const blend = Math.min(1, dt * 11);
    bot.steerX += (chosenX - bot.steerX) * blend;
    bot.steerZ += (chosenZ - bot.steerZ) * blend;
    const sLen = Math.hypot(bot.steerX, bot.steerZ) || 1;
    bot.steerX /= sLen; bot.steerZ /= sLen;

    const prevX = bot.pos.x, prevZ = bot.pos.z;
    bot.pos.x += bot.steerX * spd * dt;
    bot.pos.z += bot.steerZ * spd * dt;
    resolveCollision(bot.pos, 0.65);

    bot.stuckCheckTimer = (bot.stuckCheckTimer || 0) + dt;
    if (bot.stuckCheckTimer >= 0.65) {
      const moved = Math.hypot(bot.pos.x - (bot.lastCheckX ?? prevX), bot.pos.z - (bot.lastCheckZ ?? prevZ));
      if (moved < 0.45) {
        bot.avoidSide = -(bot.avoidSide || 1);
        bot.avoidHold = 1.3;
        bot.huntTimer = Math.min(bot.huntTimer || 0, 0.5);
        const clearWp = pickClearPatrolPoint(bot);
        bot.targetPos.set(clearWp.x, 0, clearWp.z);
      }
      bot.lastCheckX = bot.pos.x;
      bot.lastCheckZ = bot.pos.z;
      bot.stuckCheckTimer = 0;
    }
  }

  // 機器人渲染 LOD：每隻滿裝機器人約 190 個 Mesh，遠距時把細小零件移到圖層 1（攝影機只畫圖層 0）。
  // 用圖層而非 visible，避免與其他程式切換的可見狀態衝突；命中判定走 isHitProxy 代理盒，不受影響。
  // 四級：18 米收細件、40 米收小件、115 米只留軀幹四肢、260 米（不開鏡約 4 像素高）整隻不畫。
  const BOT_RLOD_SQ = [18 * 18, 40 * 40, 115 * 115, 260 * 260], BOT_RLOD_HYST = 0.81; // 回切需近 10%，防邊界閃爍
  let viewZoomSq = 1; // 开镜放大后的等效距离平方倍率，远处箱子与载具也用它决定画不画
  const CRATE_FAR_SQ = 190 * 190, VEHICLE_FAR_SQ = 420 * 420;
  const farAway = (o, limitSq) => ((o.x - player.pos.x) ** 2 + (o.z - player.pos.z) ** 2) * viewZoomSq > limitSq;
  const _rlodScale = new THREE.Vector3();
  const _rlodTanBase = Math.tan(THREE.MathUtils.degToRad(37.5));
  function buildBotRenderLod(mesh) {
    const parts = [[], [], [], []];
    mesh.updateMatrixWorld(true);
    mesh.traverse(o => {
      if (!o.isMesh || !o.geometry || o.userData.isHitProxy || o.name === 'hpBarBg' || o.name === 'hpBarFill') return;
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingSphere) return;
      o.getWorldScale(_rlodScale);
      const r = g.boundingSphere.radius * Math.max(_rlodScale.x, _rlodScale.y, _rlodScale.z);
      parts[r < 0.06 ? 0 : r < 0.10 ? 1 : r < 0.16 ? 2 : 3].push(o);
    });
    return { mesh, parts, level: 0 };
  }
  function applyBotRenderLod(bot, effDistSq) {
    if (!bot.mesh) return;
    let L = bot._rlod;
    if (!L || L.mesh !== bot.mesh) L = bot._rlod = buildBotRenderLod(bot.mesh);
    const cur = L.level;
    const levelAt = d => { let n = 0; while (n < 4 && d > BOT_RLOD_SQ[n]) n++; return n; };
    let lv = levelAt(effDistSq);
    if (lv < cur) lv = Math.min(cur, levelAt(effDistSq / BOT_RLOD_HYST)); // 往近處切換時加遲滯
    if (lv === cur) return;
    for (let i = Math.min(lv, cur); i < Math.max(lv, cur); i++) {
      for (const o of L.parts[i]) o.layers.set(lv > i ? 1 : 0);
    }
    L.level = lv;
  }

  function botCrouchDrop(bot) {
    return bot.mesh._crouchDrop ?? (bot.healTimer > 0 || (bot.focus && bot.crouchPeek) ? 0.30 : 0);
  }

  function botTargetY(target) {
    return target === player ? target.pos.y : target.pos.y + 1.25 - botCrouchDrop(target) + (target.jumpY || 0);
  }

  function visibleToBot(bot, target, shooting = false) {
    const from = shooting ? _botMuzzle : _botEyeFrom;
    const height = (shooting ? 1.42 : 1.5) - botCrouchDrop(bot);
    from.set(bot.pos.x, bot.pos.y + height + (bot.jumpY || 0), bot.pos.z);
    _botEyeTo.copy(target.pos).setY(botTargetY(target));
    return hasLineOfSight(from, _botEyeTo);
  }

  // 緩存的是一個已確認可見的對象，換目標時不能繼承前一人的視線。
  function acquireBotTarget(bot, range, dt, index) {
    const current = bot.focus;
    const limit = range * range;
    bot.losCd = (bot.losCd || 0) - dt;
    if (bot.losCd > 0) {
      if (!current) return null;
      if ((current === player ? player.hp > 0 && !player.down : current.alive && !current.down) &&
          bot.pos.distanceToSquared(current.pos) < limit) return current;
    }
    const playerDist = bot.team !== 'ally' && player.hp > 0 && player.spawnGuard <= 0 ? bot.pos.distanceToSquared(player.pos) * (player.down ? 9 : 1) : Infinity;
    let first = playerDist < limit ? player : null;
    let firstDist = Math.min(limit, playerDist), second = null, secondDist = limit;
    for (let i = 0; i < bots.length; i++) {
      const other = bots[i];
      if (!other.alive || other.down || other.team === bot.team) continue;
      const d = bot.pos.distanceToSquared(other.pos);
      if (d < firstDist) {
        second = first; secondDist = firstDist;
        first = other; firstDist = d;
      } else if (d < secondDist) {
        second = other; secondDist = d;
      }
    }
    // 避免兩名接近等距的目標讓 AI 每次掃描都換人、無法完成瞄準。
    if (current && current === second && secondDist < firstDist * 1.21) {
      second = first; first = current;
    }
    const near = firstDist < 18 * 18;
    bot.losCd = (near ? 0.09 : mobileMode ? 0.24 : 0.16) + (index % 7) * 0.009;
    if (first && visibleToBot(bot, first)) return first;
    if (second && visibleToBot(bot, second)) return second;
    if (playerDist < limit && first !== player && second !== player && visibleToBot(bot, player)) return player;
    return null;
  }

  function turnWalker(mesh, yaw, dt, maxRate = 9) {
    const delta = yaw - mesh.rotation.y;
    const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
    const step = Math.min(Math.abs(angle), maxRate * dt);
    mesh.rotation.y += Math.sign(angle) * step;
    return Math.abs(angle) - step;
  }

  function updateBotPose(bot, dt, startX, startZ, pitch, distSq, index, low) {
    if (bot.jumpVel || bot.jumpY > 0) {
      bot.jumpVel = (bot.jumpVel || 0) - 18 * dt;
      bot.jumpY = Math.max(0, (bot.jumpY || 0) + bot.jumpVel * dt);
      if (!bot.jumpY) bot.jumpVel = 0;
    }
    bot.mesh.position.copy(bot.pos);
    bot.mesh.position.y += bot.jumpY || 0;
    const distance = Math.hypot(bot.pos.x - startX, bot.pos.z - startZ);
    bot.moveSpeed = distance > 2.5 ? 0 : Math.min(12, distance / Math.max(dt, 0.001));
    bot.walkCycle = (bot.walkCycle || 0) + bot.moveSpeed * dt * 1.4;
    bot.hitPulse = Math.max(0, (bot.hitPulse || 0) - dt * 5);

    // 僅錯開遠處骨架動畫。位移、射擊與命中判定仍按原有頻率更新。
    if (distSq > (mobileMode ? 70 * 70 : 95 * 95)) return;
    const stride = low ? (distSq <= 18 * 18 ? 1 : distSq <= 38 * 38 ? 2 : 4)
      : (distSq <= (mobileMode ? 48 * 48 : 68 * 68) ? 1 : 3);
    bot._poseTick = ((bot._poseTick ?? index) + 1) % stride;
    bot._poseDt = (bot._poseDt || 0) + dt;
    if (bot._poseTick) return;
    const aiming = !!bot.focus && !(bot.healTimer > 0);
    animateBlenderWalker(bot.mesh, Math.min(1, bot.moveSpeed / 6.5), bot.walkCycle,
      aiming, bot.healTimer > 0 || (aiming && !!bot.crouchPeek), {
        dt: Math.min(0.1, bot._poseDt), airborne: bot.jumpY > 0.02, velY: bot.jumpVel || 0,
        pitch, recoil: (bot.shotPulse / 0.16) ** 2, flinch: bot.hitPulse
      });
    bot._poseDt = 0;
  }

  function updateBots(dt) {
    if (mode === 'hall' || currentMapId === 'collection_hall') return;
    if (player.spawnGuard > 0) {
      player.spawnGuard = Math.max(0, player.spawnGuard - dt);
      renderSpawnGuard();
    }
    const nowSec = performance.now() / 1000;
    const px = player.pos.x, pz = player.pos.z;
    // 開鏡放大時等效距離縮短，遠處目標仍保留細節
    const _rlodZoom = camera ? Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) / _rlodTanBase : 1;
    const _rlodZoomSq = viewZoomSq = Math.min(1, _rlodZoom * _rlodZoom);
    const lean = gfxQ === 'min' || thermalTier > 1;
    const patrolLodSq = lean ? 3600 : mobileMode ? 8100 : 13225;   // 60m / 90m / 115m
    const lodEvery = lean ? 5 : 3;
    const low = gfxQ === 'min' || (mobileMode && (window.SZ_DEVICE?.isLowEnd || thermalTier > 0));

    // Mid-Raid Hunter Reinforcement Patrols in 5x Mega Extraction when bots thin out
    if (mode === 'extraction' && mapData && mapData.poiZones && mapData.poiZones.length > 1) {
      botReinforceTimer -= dt;
      if (botReinforceTimer <= 0) {
        botReinforceTimer = 70;
        let aliveEnemies = 0;
        for (let bi = 0; bi < bots.length; bi++) {
          const b = bots[bi];
          if (b.alive && !b.isTargetDummy && b.team !== 'ally') aliveEnemies++;
        }
        if (aliveEnemies < 16) {
          const mapCfg = (GameData.MAPS && GameData.MAPS[currentMapId]) || GameData.MAPS.cargo_bay;
          const candidates = mapData.poiZones.filter(pzItem => Math.hypot(pzItem.x - px, pzItem.z - pz) >= 85);
          const pickPoi = (candidates.length ? candidates : mapData.poiZones)[Math.floor(Math.random() * (candidates.length || mapData.poiZones.length))];
          const baseLv = GameData.ARMORS[mapCfg.soldierArmor] ? GameData.ARMORS[mapCfg.soldierArmor].lv : 2;
          const aCfg = GameData.ARMORS['armor_lv' + Math.min(5, baseLv + 1)] || GameData.ARMORS.armor_lv2;
          for (let h = 0; h < 3; h++) {
            const sp = findClearPos(pickPoi.x + h * 5, pickPoi.z - h * 4, 1.0);
            const wId = mapCfg.soldierWeapons[h % mapCfg.soldierWeapons.length] || 'm4a1';
            const nb = createBot('squad_hunter_' + Math.floor(nowSec), false, `猎手增援-${h + 1}`, sp.x, sp.z, {
              armorId: aCfg.id,
              weaponId: wId,
              skinId: mapCfg.soldierSkins[h % mapCfg.soldierSkins.length],
              mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' },
              isElite: true,
              tagText: `★增援猎手 · Lv${aCfg.lv}甲`
            });
            nb.lastKnownPos = player.pos.clone();
            nb.huntTimer = 14;
            nb.alertTimer = 14;
          }
          showToast('⚠️ 敌方精锐增援猎手小队已空降外围战区！');
        }
      }
    }

    const isMegaMap = !!(mapData && mapData.mapHalfSize >= 260);
    for (let bi = 0; bi < bots.length; bi++) {
      const bot = bots[bi];
      const pDx = bot.pos.x - px, pDz = bot.pos.z - pz;
      const distSqP = pDx * pDx + pDz * pDz;
      const poseDistSq = distSqP * _rlodZoomSq;
      // 倒下的也要算，否则在远处阵亡的敌人走近了仍看不到
      if (!bot.isTargetDummy) applyBotRenderLod(bot, poseDistSq);
      if (!bot.alive) {
        if (bot.deathAnim) updateBotDeathAnim(bot, dt);
        if (mode === 'arena' || mode === 'duel' || bot.isTargetDummy) {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            if (bot.deathAnim) finishBotDeathAnim(bot);
            bot.alive = true;
            bot.hp = bot.maxHp;
            bot.armorHp = bot.maxArmorHp;
            bot.armorDR = bot.baseArmorDR;
            bot.focus = bot.aimTarget = bot.lastKnownPos = null;
            bot.losCd = bot.huntTimer = bot.alertTimer = bot.blindTimer = bot.healTimer = 0;
            bot.shotPulse = bot.hitPulse = bot.jumpY = bot.jumpVel = bot.burstLeft = 0;
            if (!bot.isTargetDummy) bot.moveSpeed = 0;
            bot._poseDt = bot._lodDt = 0;
            bot.crouchPeek = false;
            syncPoseHitboxes(bot.mesh, 0);
            bot.mesh.userData._loco = null;
            if (bot.isTargetDummy) {
              bot.pos.copy(bot.home);
            } else if (mode === 'duel') {
              bot.pos.set((Math.random() - 0.5) * 14, 0, -34);
            } else {
              bot.pos.set((Math.random() - 0.5) * 30, 0, (bot.team === 'ally' ? 52 : -52) * teamSide);
            }
            bot.mesh.position.copy(bot.pos);
            bot.mesh.visible = true;
            if (bot.hpFillMesh === undefined) bot.hpFillMesh = (bot.mesh && bot.mesh.getObjectByName('hpBarFill')) || null;
            if (bot.hpFillMesh) { bot.hpFillMesh.scale.x = 1; bot.hpFillMesh.position.x = 0; }
          }
        }
        continue;
      }
      if (bot.down) { updateBotDown(bot, dt); continue; }

      if (bot.hpBgMesh === undefined) bot.hpBgMesh = (bot.mesh && bot.mesh.getObjectByName('hpBarBg')) || null;
      if (bot.hpBgMesh) {
        const showBar = distSqP < 3025;
        if (bot.hpBgMesh.visible !== showBar) bot.hpBgMesh.visible = showBar;
        if (showBar) bot.hpBgMesh.lookAt(camera.position);
      }

      if (bot.isTargetDummy) {
        if (bot.moving) {
          bot.pos.x = bot.home.x + Math.sin(nowSec * bot.moveSpeed + bot.movePhase) * bot.moveAmp;
          bot.mesh.position.copy(bot.pos);
        }
        bot.mesh.rotation.y = bot.faceYaw || 0;
        continue;
      }

      const bdt = dt + (bot._lodDt || 0);
      bot._lodDt = 0;
      if (!bot.isBoss && bot.alertTimer <= 0 && (bot.huntTimer || 0) <= 0) {
        // 慢机器一帧要补好几步，没发现目标的敌人攒到最后一步一起走
        if (!simLast && bdt < 0.12 && distSqP > 1600 && !bot.focus) { bot._lodDt = bdt; continue; }
        if (distSqP > patrolLodSq) {
          bot._lodTick = ((bot._lodTick ?? bi) + 1) % lodEvery;
          if (bot._lodTick && bdt < 0.12) { bot._lodDt = bdt; continue; }
        }
      }

      bot.shotPulse = Math.max(0, (bot.shotPulse || 0) - bdt);
      if (bot.blindTimer > 0) {
        bot.focus = bot.aimTarget = null;
        bot.losCd = bot.moveSpeed = 0;
        bot.blindTimer -= bdt;
        updateBotPose(bot, bdt, bot.pos.x, bot.pos.z, -0.4, poseDistSq, bi, low);
        continue;
      }

      if (bot.alertTimer > 0) bot.alertTimer = Math.max(0, bot.alertTimer - bdt);
      const alertBonus = bot.alertTimer > 0 ? 25 : 0;
      const isFoe = bot.team !== 'ally';
      const sight = Math.min(GameRift.sightCap(bot.pos, player.pos), (bot.isBoss ? (isMegaMap ? 84 : 60) : (isMegaMap ? (bot.isElite ? 74 : 64) : 46)) + alertBonus - (isFoe ? BOT_TUNE.sight : 0));
      const targetObj = bot.focus = acquireBotTarget(bot, sight, bdt, bi);
      const minDist = targetObj ? bot.pos.distanceTo(targetObj.pos) : Infinity;
      const startX = bot.pos.x, startZ = bot.pos.z;
      let aimPitch = 0;

      const speed = (bot.isBoss ? (bot.enraged ? 6.2 : 5.2) : (bot.isElite ? 6.3 : 5.8)) * (isFoe ? BOT_TUNE.speed : 1);
      if (bot.medkits === undefined) bot.medkits = bot.isBoss ? 2 : 1;
      if (bot.avoidSide === undefined) bot.avoidSide = (Math.random() < 0.5 ? 1 : -1);
      if (bot.avoidHold === undefined) bot.avoidHold = 0;
      bot.avoidHold = Math.max(0, bot.avoidHold - bdt);

      if (bot === rescueBot) {
        // 先救人再打架
        const rx = px - bot.pos.x, rz = pz - bot.pos.z, rd = Math.hypot(rx, rz);
        turnWalker(bot.mesh, Math.atan2(rx, rz), bdt);
        if (rd > 1.8) moveBotSmart(bot, rx, rz, speed * 1.6, bdt);
        bot.saveT = rd > 2.6 ? (bot.saveT || 0) + bdt : 0;
        if (bot.saveT > 11) {
          const p = findClearPos(px + 1.6, pz + 1.2, 0.8);
          bot.pos.set(p.x, 0, p.z);
          bot.saveT = 0;
        }
        bot.crouchPeek = rd < 2.6;
        updateBotPose(bot, bdt, startX, startZ, -0.5, poseDistSq, bi, low);
        continue;
      }

      if (bot.healTimer > 0) {
        bot.healTimer -= bdt;
        if (bot.mesh) bot.mesh.scale.y = bot.mesh.scale.x;
        if (targetObj) {
          _botAway.subVectors(bot.pos, targetObj.pos);
          _botAway.y = 0;
          if (_botAway.lengthSq() > 0.01) moveBotSmart(bot, _botAway.x, _botAway.z, speed * 0.65, bdt);
        }
        if (bot.healTimer <= 0) {
          bot.hp = Math.min(bot.maxHp, bot.hp + Math.round(bot.maxHp * 0.42 * (isFoe ? BOT_TUNE.heal : 1)));
          if (bot.mesh) bot.mesh.scale.y = bot.mesh.scale.x;
          if (bot.hpFillMesh === undefined) bot.hpFillMesh = (bot.mesh && bot.mesh.getObjectByName('hpBarFill')) || null;
          if (bot.hpFillMesh) {
            const r = Math.max(0, Math.min(1, bot.hp / bot.maxHp));
            bot.hpFillMesh.scale.x = r;
            bot.hpFillMesh.position.x = -(1 - r) * 0.46;
          }
        }
        updateBotPose(bot, bdt, startX, startZ, -0.24, poseDistSq, bi, low);
        continue;
      }

      if (targetObj) {
        if (!bot.lastKnownPos) bot.lastKnownPos = targetObj.pos.clone();
        else bot.lastKnownPos.copy(targetObj.pos);
        bot.huntTimer = 8.0;

        // 反应延迟：首次发现或丢失视野超过 0.6 秒后，敌方需先瞄准再开火
        if (isFoe && (bot.aimTarget !== targetObj || nowSec - bot.lastSeenAt > 0.6)) {
          const react = bot.isBoss ? BOT_TUNE.reaction.boss : (bot.isElite ? BOT_TUNE.reaction.elite : BOT_TUNE.reaction.normal);
          bot.fireCd = Math.max(bot.fireCd || 0, react * (noviceRaid ? 1.5 : 1));
          bot.burstLeft = 0;
          bot.wideShots = noviceRaid ? 4 : bot.isBoss ? 1 : bot.isElite ? 2 : 3;
        }
        bot.aimTarget = targetObj;
        bot.lastSeenAt = nowSec;

        if (bot.hp < bot.maxHp * 0.36 && bot.medkits > 0 && !bot.isTargetDummy) {
          bot.medkits -= 1;
          bot.healTimer = 2.4;
          if ((bot.isElite || bot.isBoss) && !bot._smokeUsed && smokeClouds.length < 4) {
            bot._smokeUsed = true;
            addSmokeCloud(bot.pos.x * 0.65 + targetObj.pos.x * 0.35, bot.pos.z * 0.65 + targetObj.pos.z * 0.35, 0x9fb4c7, 4.8, 8.5);
            if (minDist < 32 && !isMobileTouchUI()) showToast(`💨 ${bot.name} 释放战术烟雾掩护撤退打药！`);
          } else if (minDist < 28 && !isMobileTouchUI()) {
            showToast(`💉 ${bot.name} 残血拉扯撤退打药！`);
          }
          updateBotPose(bot, bdt, startX, startZ, -0.24, poseDistSq, bi, low);
          continue;
        }

        if (!bot.isTargetDummy && bot.walkerId) {
          if (bot.skillActiveTimer > 0) {
            bot.skillActiveTimer -= bdt;
            if (bot.skillActiveTimer <= 0 && bot.walkerId === 'phantom' && bot.mesh) {
              bot.mesh.traverse(o => { if (o.isMesh && o.material && o.material.transparent) { o.material.opacity = 1.0; } });
            }
          }
          bot.skillCd = (bot.skillCd || 8) - bdt;
          if (bot.skillCd <= 0 && minDist < 42) {
            bot.skillCd = 13 + Math.random() * 6;
            bot.skillActiveTimer = 4.0;
            const wLbl = BOT_WALKER_NAMES[bot.walkerId] || '行者';
            if (bot.walkerId === 'vanguard') {
              bot.hp = Math.min(bot.maxHp + 20, bot.hp + 20);
              if (minDist < 28 && !isMobileTouchUI()) showToast(`${wLbl} ${bot.name} 开启【极速脉冲】突进！`);
            } else if (bot.walkerId === 'phantom') {
              if (bot.mesh) bot.mesh.traverse(o => { if (o.isMesh && o.material && !o.userData.ignoreHit) { o.material.transparent = true; o.material.opacity = 0.28; } });
              if (minDist < 28 && !isMobileTouchUI()) showToast(`${wLbl} ${bot.name} 释放【光学幽影】隐身突袭！`);
            } else if (bot.walkerId === 'aegis') {
              bot.hp = Math.min(bot.maxHp, bot.hp + 38);
              if (minDist < 28 && !isMobileTouchUI()) showToast(`${wLbl} ${bot.name} 展开【圣光愈合】回复生命！`);
            } else if (bot.walkerId === 'bastion') {
              bot.hp = Math.min(bot.maxHp + 45, bot.hp + 45);
              if (minDist < 28 && !isMobileTouchUI()) showToast(`${wLbl} ${bot.name} 激活【泰坦巨盾】护盾强化！`);
            } else if (bot.walkerId === 'nova') {
              if (minDist < 28 && !isMobileTouchUI()) showToast(`${wLbl} ${bot.name} 启动【星潮共振】火力增幅！`);
            } else if (bot.walkerId === 'umbra') {
              bot.ironShieldTimer = Math.max(bot.ironShieldTimer || 0, 4.0);
              if (minDist < 28 && !isMobileTouchUI()) showToast(`${wLbl} ${bot.name} 进入【曜影相位】虚化突袭！`);
            } else if (bot.walkerId === 'solis') {
              bot.hp = Math.min(bot.maxHp, bot.hp + 30);
              if (minDist < 28 && !isMobileTouchUI()) showToast(`${wLbl} ${bot.name} 吟唱【晨曦颂歌】持续回复！`);
            } else if (bot.walkerId === 'vulcan') {
              const dPl = bot.team === 'ally' ? 99 : bot.pos.distanceTo(player.pos);
              if (dPl < 8 && player.hp > 0 && visibleToBot(bot, player)) damagePlayer(Math.max(12, Math.round(60 * (1 - dPl / 9))), `${bot.name} [烬核爆裂]`, null, false, bot.pos);
              if (minDist < 28 && !isMobileTouchUI()) showToast(`${wLbl} ${bot.name} 引爆【烬核爆裂】！`);
            }
          }
        }

        const dx = targetObj.pos.x - bot.pos.x;
        const dz = targetObj.pos.z - bot.pos.z;
        const turnRemaining = turnWalker(bot.mesh, Math.atan2(dx, dz), bdt, bot.isElite ? 11 : 9);
        const targetY = botTargetY(targetObj);
        aimPitch = Math.atan2(targetY - bot.pos.y - 1.42 + botCrouchDrop(bot) - (bot.jumpY || 0), Math.max(0.8, Math.hypot(dx, dz)));

        bot.strafeTimer -= bdt;
        if (bot.strafeTimer <= 0) {
          bot.strafeDir *= -1;
          bot.strafeTimer = 0.38 + Math.random() * 0.48;
          bot.crouchPeek = Math.random() < 0.38;
          if (!bot.isBoss && Math.random() < 0.16 && (bot.jumpY || 0) <= 0.01) {
            bot.jumpVel = 5.4;
          }
        }
        if (bot.mesh) bot.mesh.scale.y = bot.mesh.scale.x;

        const wType = (bot.weaponCfg && bot.weaponCfg.type) || 'AR';
        const idealMax = wType === 'SNIPER' ? 38 : (wType === 'SMG' || wType === 'SHOTGUN' ? 13 : 22);
        const idealMin = wType === 'SNIPER' ? 22 : (wType === 'SMG' || wType === 'SHOTGUN' ? 5 : 10);
        _botDir.set(dx, 0, dz).normalize();
        _botPerp.set(-_botDir.z, 0, _botDir.x).multiplyScalar(bot.strafeDir);
        _botMove.set(0, 0, 0);
        if (minDist > idealMax) _botMove.add(_botDir);
        else if (minDist < idealMin) _botMove.sub(_botDir);
        _botMove.addScaledVector(_botPerp, 1.15);
        if (bot.ironShieldTimer > 0) bot.ironShieldTimer = Math.max(0, bot.ironShieldTimer - bdt);
        if (bot.sandRushTimer > 0) bot.sandRushTimer = Math.max(0, bot.sandRushTimer - bdt);
        const boostSpd = (bot.sandRushTimer > 0)
          ? speed * 1.45
          : ((bot.walkerId === 'vanguard' && bot.skillActiveTimer > 0) ? speed * 1.38 : speed * 1.08);
        moveBotSmart(bot, _botMove.x, _botMove.z, boostSpd, bdt);

        bot.grenadeCd = Math.max(0, (bot.grenadeCd || 0) - bdt);
        if ((bot.isBoss || bot.isElite) && bot.team !== 'ally' && bot.grenadeCd <= 0 && minDist >= 10 && minDist <= 34 && targetObj === player && turnRemaining < 0.25 && visibleToBot(bot, player)) {
          bot.grenadeCd = (bot.isBoss ? (bot.enraged ? 5.2 : 7.0) : 11.5) * BOT_TUNE.grenadeCd;
          spawnEnemyFrag(bot, player.pos);
        }

        if (bot.isBoss && bot.team !== 'ally' && targetObj === player) {
          const arch = bot.bossArchetype || 'void_sovereign';
          const rate = bot.bossSkillRate || 1.0;
          if (bot.novaCd == null) bot.novaCd = 7.5;
          if (bot.novaWindup > 0) {
            bot.novaWindup -= bdt;
            if (bot.novaWindup <= 0) {
              const vfxNv = getSharedVfx();
              if (arch === 'iron_bastion') {
                bot.ironShieldTimer = 3.5;
                bot.armorHp = Math.min(bot.maxArmorHp || 150, (bot.armorHp || 0) + 140);
                const dome = new THREE.Mesh(
                  vfxNv.sphereGeo,
                  new THREE.MeshBasicMaterial({ color: 0xffd038, transparent: true, opacity: 0.42, wireframe: true })
                );
                dome.userData.sharedGeo = true;
                dome.position.set(bot.pos.x, bot.pos.y + 1.15, bot.pos.z);
                dome.scale.setScalar(1.3);
                scene.add(dome);
                activeExplosions.push({ mesh: dome, life: 1.4, maxLife: 1.4, baseScale: 1.3, maxScale: 1.55, spinRate: 2.2 });
                if (GameAudio.heal) GameAudio.heal();
              } else if (arch === 'cryo_warden') {
                const cryoSph = new THREE.Mesh(
                  vfxNv.sphereGeo,
                  new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.68, wireframe: true })
                );
                cryoSph.userData.sharedGeo = true;
                cryoSph.position.set(bot.pos.x, bot.pos.y + 1.0, bot.pos.z);
                cryoSph.scale.setScalar(1.0);
                scene.add(cryoSph);
                activeExplosions.push({ mesh: cryoSph, life: 0.48, maxLife: 0.48, baseScale: 1.0, maxScale: 15.0 });
                if (GameAudio.explode) GameAudio.explode();
                const dCryo = Math.hypot(player.pos.x - bot.pos.x, player.pos.z - bot.pos.z);
                if (player.hp > 0 && dCryo <= 16.0) {
                  damagePlayer(Math.round((bot.enraged ? 30 : 22) * (bot.dmgMult || 1.0)), `${bot.name} · 极寒霜爆`, null, false, bot.pos);
                  player.cryoSlowTimer = 3.5;
                  showToast('❄️ 受到极寒冻结，移动速度大幅下降 3.5 秒！');
                }
              } else if (arch === 'pyro_exec') {
                const px = player.pos.x, py = player.pos.y, pz = player.pos.z;
                for (let fi = -1; fi <= 1; fi++) {
                  _botAim.set(px + fi * 3.4, py, pz + (fi === 0 ? 0 : 2.2));
                  spawnEnemyFrag(bot, _botAim);
                }
                if (GameAudio.bossWarning) GameAudio.bossWarning();
              } else if (arch === 'sand_warlord') {
                if (smokeClouds.length < 4) {
                  addSmokeCloud(bot.pos.x * 0.55 + player.pos.x * 0.45, bot.pos.z * 0.55 + player.pos.z * 0.45, 0xd4a359, 5.2, 7.5);
                }
                bot.sandRushTimer = 4.0;
                if (GameAudio.scan) GameAudio.scan();
              } else {
                const novaSph = new THREE.Mesh(
                  vfxNv.sphereGeo,
                  new THREE.MeshBasicMaterial({ color: bot.enraged ? 0xff2a55 : 0xc066ff, transparent: true, opacity: 0.72, wireframe: true })
                );
                novaSph.userData.sharedGeo = true;
                novaSph.position.set(bot.pos.x, bot.pos.y + 1.2, bot.pos.z);
                novaSph.scale.setScalar(1.0);
                scene.add(novaSph);
                activeExplosions.push({ mesh: novaSph, life: 0.42, maxLife: 0.42, baseScale: 1.0, maxScale: 13.0 });
                if (GameAudio.explode) GameAudio.explode();
                const dNova = Math.hypot(player.pos.x - bot.pos.x, player.pos.z - bot.pos.z);
                if (player.hp > 0 && dNova <= 14.5) {
                  damagePlayer(Math.round((bot.enraged ? 34 : 24) * (bot.dmgMult || 1.0)), `${bot.name} · 虚空EMP`, null, false, bot.pos);
                  const kLen = Math.max(0.1, dNova);
                  player.pushVelocity.x += ((player.pos.x - bot.pos.x) / kLen) * 9.5;
                  player.pushVelocity.z += ((player.pos.z - bot.pos.z) / kLen) * 9.5;
                }
                const angB = Math.random() * Math.PI * 2;
                const blinkPos = findClearPos(player.pos.x + Math.cos(angB) * 17, player.pos.z + Math.sin(angB) * 17, 1.0);
                bot.pos.set(blinkPos.x, 0, blinkPos.z);
                if (bot.mesh) bot.mesh.position.copy(bot.pos);
                const bRing = new THREE.Mesh(
                  vfxNv.ringGeo,
                  new THREE.MeshBasicMaterial({ color: 0xc066ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
                );
                bRing.userData.sharedGeo = true;
                bRing.rotation.x = Math.PI / 2;
                bRing.position.set(bot.pos.x, 1.1, bot.pos.z);
                bRing.scale.setScalar(0.8);
                scene.add(bRing);
                activeExplosions.push({ mesh: bRing, life: 0.35, maxLife: 0.35, baseScale: 0.8, maxScale: 3.2 });
              }
            }
          } else {
            bot.novaCd -= bdt;
            const triggerDist = arch === 'pyro_exec' ? 36 : (arch === 'sand_warlord' ? 32 : 20);
            if (bot.novaCd <= 0 && minDist <= triggerDist) {
              const baseCd = (bot.enraged ? 9.5 : 13.5) / rate;
              bot.novaCd = baseCd;
              bot.novaWindup = arch === 'pyro_exec' ? 1.1 : (arch === 'iron_bastion' || arch === 'sand_warlord' ? 0.9 : 1.25);
              const warnCol = arch === 'iron_bastion' ? 0xffd038 : (arch === 'cryo_warden' ? 0x38bdf8 : (arch === 'pyro_exec' ? 0xff6b2b : (arch === 'sand_warlord' ? 0xd4a359 : 0xc066ff)));
              const teleMap = {
                iron_bastion: '量子铁幕护盾启动中 · 瞄准头部破防!',
                cryo_warden:  '绝对零度寒霜场蓄力 (1.2s) · 快撤出冰环!',
                pyro_exec:    '熔核三联轰炸锁定 · 注意规避扇形榴弹!',
                sand_warlord: '沙暴烟幕急袭 · 小心首领近身突袭!',
                void_sovereign: '虚空EMP + 星蚀瞬移蓄力 · 准备转向!'
              };
              if (window.GameCombatFX) GameCombatFX.showBossTelegraph(bot.name, teleMap[arch] || '首领战技蓄力中!');
              if (GameAudio.bossWarning) GameAudio.bossWarning();
              const vfxWr = getSharedVfx();
              const warnR = new THREE.Mesh(
                vfxWr.groundRingGeo,
                new THREE.MeshBasicMaterial({ color: warnCol, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
              );
              warnR.userData.sharedGeo = true;
              warnR.rotation.x = -Math.PI / 2;
              warnR.position.set(bot.pos.x, 0.14, bot.pos.z);
              warnR.scale.setScalar(1.5);
              scene.add(warnR);
              activeExplosions.push({ mesh: warnR, life: bot.novaWindup, maxLife: bot.novaWindup, baseScale: 1.5, maxScale: arch === 'cryo_warden' ? 9.5 : 7.5 });
            }
          }
        }

        bot.fireCd -= bdt;
        if (bot.fireCd <= 0 && turnRemaining < 0.2 && !visibleToBot(bot, targetObj, true)) {
          bot.focus = null;
          bot.losCd = 0;
        } else if (bot.fireCd <= 0 && turnRemaining < 0.2) {
          const maxBurst = bot.isBoss ? (bot.enraged ? 7 : 6) : (bot.isElite ? 5 : 4);
          bot.burstLeft = (bot.burstLeft || 0) > 0 ? bot.burstLeft - 1 : maxBurst;
          const fireGap = bot.isBoss ? (bot.enraged ? 0.062 : 0.078) : (bot.isElite ? 0.095 : 0.105);
          const pauseGap = bot.isBoss ? (bot.enraged ? 0.13 : 0.17) : (bot.isElite ? 0.24 : 0.30);
          bot.fireCd = bot.burstLeft > 0 ? fireGap * (isFoe ? BOT_TUNE.fireGap : 1) : pauseGap * (isFoe ? BOT_TUNE.pauseGap : 1);
          bot.shotPulse = 0.16;
          const aimSpread = bot.isBoss ? (bot.enraged ? 0.18 : 0.24) : (bot.isElite ? 0.32 : 0.42);
          const leadX = targetObj === player ? (player.vel.x * 0.14) : 0;
          const leadZ = targetObj === player ? (player.vel.z * 0.14) : 0;
          // 刚发现目标的头几发从身边擦过，让人来得及反应
          const wide = isFoe && bot.wideShots > 0;
          _botAim.set(
            targetObj.pos.x + leadX + (Math.random() - 0.5) * aimSpread,
            _botEyeTo.y,
            targetObj.pos.z + leadZ + (Math.random() - 0.5) * aimSpread
          );
          if (wide) {
            bot.wideShots--;
            _botAim.addScaledVector(_botPerp, 0.8 + Math.random() * 0.7);
            _botAim.y += 0.2 + Math.random() * 0.4;
          }
          spawnTracer(_botMuzzle, _botAim, bot.team === 'ally' ? 0x00f0ff : (bot.isBoss ? (bot.enraged ? 0xff2a55 : 0xffb800) : 0xff2a55));

          const distFactor = 1.22 * Math.exp(-minDist / (wType === 'SNIPER' ? 95 : 52)); // 20 米 0.83｜40 米 0.57｜60 米 0.38
          const peekDodge = (targetObj === player && Math.abs(player.lean || 0) > 0.35) ? 0.78 : 1.0;
          const baseAcc = bot.isBoss ? (bot.enraged ? 0.84 : 0.76) : (bot.isElite ? (0.60 + (bot.armorCfg ? bot.armorCfg.lv * 0.05 : 0)) : (0.52 + (bot.armorCfg ? bot.armorCfg.lv * 0.045 : 0)));
          const hitChance = baseAcc * distFactor * peekDodge * (isFoe ? BOT_TUNE.acc * (noviceRaid ? 0.6 : 1) : 1);
          if (!wide && Math.random() < hitChance) {
            const wScale = bot.weaponCfg ? Math.min(1.85, bot.weaponCfg.damage / 24) : 1;
            const isBotHead = Math.random() < (bot.isBoss ? (bot.enraged ? 0.30 : 0.24) : (bot.isElite ? 0.18 : 0.14)) * (isFoe ? BOT_TUNE.head : 1);
            const baseDmg = bot.isBoss ? (bot.enraged ? 28 : 24) : (bot.isElite ? 17.5 : 14.5);
            const dmg = Math.round(baseDmg * wScale * (isBotHead ? 1.45 : 1.0) * (bot.dmgMult || 1.0) * (isFoe ? BOT_TUNE.dmg : 1));
            if (targetObj === player) damagePlayer(dmg, bot.name, null, isBotHead, bot.pos);
            else damageBot(targetObj, dmg * 1.8 * (mode === 'arena' ? (isFoe ? ARENA_BOT_VS_BOT.foe : ARENA_BOT_VS_BOT.ally) : 1), isBotHead, bot.name);
          }
        }
      } else if (!isFoe && squadMode() && (distSqP > 900 || !(bot.huntTimer > 0))) {
        bot.huntTimer = 0;
        followPlayer(bot, speed, bdt);
      } else if (bot.huntTimer > 0 && bot.lastKnownPos) {
        bot.huntTimer -= bdt;
        bot.grenadeCd = Math.max(0, (bot.grenadeCd || 0) - bdt);
        if (bot.mesh) bot.mesh.scale.y = bot.mesh.scale.x;
        _botToLast.subVectors(bot.lastKnownPos, bot.pos);
        _botToLast.y = 0;
        const distLast = _botToLast.length();
        if (bot.team !== 'ally' && bot.grenadeCd <= 0 && distLast >= 8 && distLast <= 28 && player.hp > 0) {
          bot.grenadeCd = (bot.isBoss ? 10 : 16) * BOT_TUNE.grenadeCd;
          spawnEnemyFrag(bot, bot.lastKnownPos);
        }
        if (distLast > 2.0) {
          turnWalker(bot.mesh, Math.atan2(_botToLast.x, _botToLast.z), bdt);
          _botFlank.set(-_botToLast.z, 0, _botToLast.x).normalize().multiplyScalar((bot.strafeDir || 1) * 0.36);
          _botToLast.normalize().add(_botFlank);
          moveBotSmart(bot, _botToLast.x, _botToLast.z, speed * 0.96, bdt);
        } else {
          bot.huntTimer = 0;
        }
      } else {
        if (bot.mesh) bot.mesh.scale.y = bot.mesh.scale.x;
        _botToWp.subVectors(bot.targetPos, bot.pos);
        _botToWp.y = 0;
        if (_botToWp.lengthSq() < 4.84) {
          if (mode === 'arena') {
            bot.targetPos.set((Math.random() - 0.5) * 55, 0, (Math.random() - 0.5) * 55);
          } else {
            const clearWp = pickClearPatrolPoint(bot);
            bot.targetPos.set(clearWp.x, 0, clearWp.z);
          }
        } else {
          turnWalker(bot.mesh, Math.atan2(_botToWp.x, _botToWp.z), bdt);
          moveBotSmart(bot, _botToWp.x, _botToWp.z, speed * 0.72, bdt);
        }
      }

      updateBotPose(bot, bdt, startX, startZ, aimPitch, poseDistSq, bi, low);
    }
  }

  function localPlayerState() {
    const curS = GameStorage.get();
    const myOpId = (player.operator && player.operator.id) || curS.equippedOperator || 'phantom';
    const mySkId = (curS.operatorSkinsByWalker && curS.operatorSkinsByWalker[myOpId]) || curS.equippedOperatorSkin || 'op_default';
    const myHorizSpd = Math.min(1.0, (player._lastHorizSpd || 0) / 7.5);
    return {
      x: Number(player.pos.x.toFixed(2)),
      y: Number(player.pos.y.toFixed(2)),
      eyeHeight: Number(player.eyeHeight.toFixed(2)),
      z: Number(player.pos.z.toFixed(2)),
      yaw: Number(player.yaw.toFixed(3)),
      pitch: Number(player.pitch.toFixed(3)),
      hp: Math.ceil(player.hp),
      armor: Math.ceil(player.armor),
      alive: player.hp > 0,
      slot: player.slot,
      weaponId: player.weaponId || 'm4a1',
      skinId: player.activeSkinId || 'default',
      knifeId: (player.knifeCfg && player.knifeCfg.id) || curS.equippedKnife || 'knife_default',
      helmetId: player.helmetCfg ? player.helmetCfg.id : '',
      armorId: player.armorCfg ? player.armorCfg.id : '',
      backpackId: player.backpackCfg ? player.backpackCfg.id : '',
      spd: Number(myHorizSpd.toFixed(2)),
      crouching: !!(player.crouching || player.slideTimer > 0 || player.down),
      down: !!player.down,
      ads: !!(player.ads || mouseDown),
      sliding: player.slideTimer > 0,
      inspecting: gunInspectAnim > 0 || inspectAnim > 0,
      reloading: !!player.reloading,
      airborne: !player.onGround,
      slash: Number(slashAnim.toFixed(2)),
      velY: Number((player.vel ? player.vel.y : 0).toFixed(2)),
      walkerId: myOpId,
      opSkinId: mySkId
    };
  }

  function updateRemotePlayers(dt) {
    if (!isMultiplayer) return;
    // 只在 20 Hz 發送時讀取裝備、格式化座標。舊版網路模組仍會在 sendState 內節流。
    if (!GameNet.canSendState || GameNet.canSendState()) GameNet.sendState(localPlayerState());
    const list = Object.values(remotePlayers);
    for (const rp of list) {
      if (!rp.alive) {
        if (rp.deathAnim) updateBotDeathAnim(rp, dt);
        continue;
      }
      if (rp.deathAnim) finishBotDeathAnim(rp);
      // 刚加入或传送时直接就位，不要横穿全场滑过去
      if (rp.pos.distanceToSquared(rp.targetPos) > 225) rp.pos.copy(rp.targetPos);
      const blend = Math.min(1, dt * 14);
      const moveDelta = Math.hypot(rp.pos.x - rp.targetPos.x, rp.pos.z - rp.targetPos.z) * blend;
      rp.pos.lerp(rp.targetPos, blend);
      rp.mesh.position.copy(rp.pos);
      turnWalker(rp.mesh, rp.targetYaw + Math.PI, dt, 12);
      rp.shotPulse = Math.max(0, (rp.shotPulse || 0) - dt);
      const rSpd = Math.min(1, moveDelta / Math.max(0.01, dt * 7.5));
      const animSpd = Math.max(rp.netSpeed || 0, rSpd);
      if (animSpd >= 0.08) rp.walkPhase = (rp.walkPhase || 0) + dt * (6.5 + animSpd * 5.0);
      animateBlenderWalker(rp.mesh, animSpd, rp.walkPhase || 0, !!rp.ads, !!rp.crouching, {
        dt, recoil: (rp.shotPulse / 0.16) ** 2,
        sliding: !!rp.sliding,
        inspecting: !!rp.inspecting,
        reloading: !!rp.reloading,
        airborne: !!rp.airborne,
        melee: rp.slot === 2,
        slash: rp.slash || 0,
        pitch: rp.pitch || 0,
        velY: rp.velY || 0
      });
      if (rp._hpBarBg === undefined) rp._hpBarBg = (rp.mesh && rp.mesh.getObjectByName('hpBarBg')) || null;
      if (rp._hpBarBg) rp._hpBarBg.lookAt(camera.position);
    }

    const pCountEl = document.getElementById('hud-mp-players');
    const pingEl = document.getElementById('hud-mp-ping');
    if (pCountEl) pCountEl.textContent = (list.length + 1) + ' 人在线';
    if (pingEl) {
      const pMs = GameNet.getPing();
      const nextTxt = pMs > 0 ? (pMs + ' ms') : '-- ms';
      if (pingEl.textContent !== nextTxt) {
        pingEl.textContent = nextTxt;
        pingEl.classList.remove('ping-good', 'ping-mid', 'ping-bad');
        if (pMs > 0) pingEl.classList.add(pMs < 90 ? 'ping-good' : (pMs < 170 ? 'ping-mid' : 'ping-bad'));
      }
    }
  }

  function updateWorld(dt) {
    // Update pooled bullet-hole decals (ember cools down fast, scorch mark fades out cleanly)
    for (let i = impactDecals.length - 1; i >= 0; i--) {
      const dc = impactDecals[i];
      dc.life -= dt;
      const elapsed = dc.maxLife - dc.life;
      if (dc.emberRimMat) dc.emberRimMat.opacity = Math.max(0, 0.88 * (1 - elapsed / 0.85));
      if (dc.life < 1.2) {
        const k = Math.max(0, dc.life / 1.2);
        if (dc.scorchMat) dc.scorchMat.opacity = 0.72 * k;
        if (dc.coreHoleMat) dc.coreHoleMat.opacity = 0.92 * k;
      }
      if (dc.life <= 0) {
        scene.remove(dc.grp);
        disposeTransientObject(dc.grp);
        impactDecals.splice(i, 1);
      }
    }

    // Update tracers
    for (let i = tracers.length - 1; i >= 0; i--) {
      tracers[i].life -= dt;
      tracers[i].line.material.opacity = Math.max(0, tracers[i].life / (tracers[i].maxLife || 0.09));
      if (tracers[i].life <= 0) {
        const tl = tracers[i].line;
        scene.remove(tl);
        if (tl.geometry && !(tl.userData && tl.userData.sharedGeo)) tl.geometry.dispose();
        if (tl.material && !(tl.userData && tl.userData.sharedMat)) tl.material.dispose();
        tracers.splice(i, 1);
      }
    }

    // Update ejected reload mags
    for (let i = droppedMags.length - 1; i >= 0; i--) {
      const m = droppedMags[i];
      m.life -= dt;
      m.vel.y -= 14 * dt;
      m.mesh.position.addScaledVector(m.vel, dt);
      if (m.mesh.position.y < 0.08) {
        m.mesh.position.y = 0.08;
        m.vel.y *= -0.35;
        m.vel.x *= 0.7;
        m.vel.z *= 0.7;
      }
      m.mesh.rotation.x += m.rotVel.x * dt;
      m.mesh.rotation.y += m.rotVel.y * dt;
      m.mesh.rotation.z += m.rotVel.z * dt;
      if (m.life <= 0) {
        scene.remove(m.mesh);
        disposeTransientObject(m.mesh);
        droppedMags.splice(i, 1);
      }
    }

    // Update throwables (Skin-Matched Unique Physics: Drone Flight / Spider-Bot Pursuit / Shuriken Spin / Bouncy Duck / Floating Lantern!)
    for (let i = throwables.length - 1; i >= 0; i--) {
      const th = throwables[i];
      th.fuse -= dt;
      th.age = (th.age || 0) + dt;
      const beh = th.behavior || 'standard';
      flightStart.copy(th.mesh.position);

      // Unique Per-Type & Per-Skin Live Flight Trail VFX!
      th.trailCd = (th.trailCd || 0) - dt;
      if (th.trailCd <= 0) {
        th.trailCd = th.type === 'smoke' ? 0.065 : 0.048;
        const skT = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[th.skinId || 'throw_default']) || {};
        const tCol = th.isEnemy ? 0xff2a55 : (skT.fxColor || skT.emissive || skT.smokeColor || (th.type === 'frag' ? 0xff7722 : (th.type === 'flash' ? 0x66f0ff : 0xb8d4e8)));
        const tShape = skT.shape || 'standard';
        const vfxT = getSharedVfx();
        let tGeo;
        if (tShape === 'shuriken') tGeo = vfxT.trailShurikenGeo;
        else if (tShape === 'crystal') tGeo = vfxT.trailCrystalGeo;
        else if (tShape === 'duck' || tShape === 'cat') tGeo = vfxT.trailRingGeo;
        else if (tShape === 'lantern') tGeo = vfxT.trailConeGeo;
        else if (th.type === 'smoke') tGeo = vfxT.trailSmokeGeo;
        else if (th.type === 'flash') tGeo = vfxT.trailFlashGeo;
        else tGeo = vfxT.trailBoxGeo;
        const trailM = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ color: tCol, transparent: true, opacity: th.type === 'smoke' ? 0.45 : 0.85 }));
        trailM.userData.sharedGeo = true;
        trailM.position.copy(th.mesh.position);
        trailM.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        scene.add(trailM);
        activeExplosions.push({ mesh: trailM, life: th.type === 'smoke' ? 0.42 : 0.28, maxLife: th.type === 'smoke' ? 0.42 : 0.28, maxScale: th.type === 'smoke' ? 2.4 : 1.5, spinRate: 5.0 });
      }

      if (beh === 'drone') {
        // 🛸 Guided Fast-Flying Drone: zero gravity, forward pitch, slight hover bob, auto-trigger near enemy!
        th.mesh.position.addScaledVector(th.vel, dt);
        th.mesh.position.y = Math.max(0.6, th.mesh.position.y + Math.sin(th.age * 16) * 0.018);
        th.mesh.rotation.y += dt * 14;
        th.mesh.rotation.x = 0.22;
      } else if (beh === 'shuriken') {
        // 🌀 Laser-Flat Ultra-Fast Buzzsaw Shuriken: instant detonation on enemy impact!
        th.vel.y -= 2.5 * dt;
        th.mesh.position.addScaledVector(th.vel, dt);
        th.mesh.rotation.set(Math.PI / 2, 0, th.age * 34);
      } else if (beh === 'spider') {
        // 🤖 Four-Legged Spider-Bot: lands upright then SCUTTLES FAST toward nearest enemy!
        if (!th.grounded) {
          th.vel.y -= 22 * dt;
          th.mesh.position.addScaledVector(th.vel, dt);
          th.mesh.rotation.y += dt * 6;
          if (th.mesh.position.y <= 0.16) {
            th.mesh.position.y = 0.16;
            th.grounded = true;
            th.vel.y = 0;
            th.mesh.rotation.set(0, th.mesh.rotation.y, 0);
          }
        } else {
          let targetB = null, bestD = 26;
          if (!th.isEnemy) {
            for (const b of bots) {
              if (!b.alive || b.team === 'ally') continue;
              const d = Math.hypot(b.pos.x - th.mesh.position.x, b.pos.z - th.mesh.position.z);
              if (d < bestD && !behindCover(th.mesh.position, b.pos, 0.3)) { bestD = d; targetB = b; }
            }
          }
          if (targetB) {
            const dx = targetB.pos.x - th.mesh.position.x;
            const dz = targetB.pos.z - th.mesh.position.z;
            const dLen = Math.max(0.01, Math.hypot(dx, dz));
            th.mesh.position.x += (dx / dLen) * 13.5 * dt;
            th.mesh.position.z += (dz / dLen) * 13.5 * dt;
            th.mesh.rotation.y = Math.atan2(dx, dz);
            if (dLen < 2.0) th.fuse = 0;
          } else {
            th.mesh.position.x += th.vel.x * 0.55 * dt;
            th.mesh.position.z += th.vel.z * 0.55 * dt;
          }
          th.mesh.position.y = 0.16 + Math.abs(Math.sin(th.age * 28)) * 0.08;
          th.mesh.rotation.z = Math.sin(th.age * 28) * 0.16;
        }
      } else if (beh === 'duck') {
        // 🐤 High-Bounce Tactical Duck: hops upright across the floor!
        th.vel.y -= 18 * dt;
        th.mesh.position.addScaledVector(th.vel, dt);
        th.mesh.rotation.y += dt * 7;
        th.mesh.rotation.z = Math.sin(th.age * 16) * 0.22;
        if (th.mesh.position.y < 0.14) {
          th.mesh.position.y = 0.14;
          th.vel.y = Math.max(4.2, Math.abs(th.vel.y) * 0.78);
          th.vel.x *= 0.85;
          th.vel.z *= 0.85;
        }
      } else if (beh === 'roller') {
        // 🤖 Smoke Helper Bot: glides & spins forward smoothly along ground!
        th.vel.y -= 18 * dt;
        th.mesh.position.addScaledVector(th.vel, dt);
        th.mesh.rotation.y += dt * 10;
        if (th.mesh.position.y < 0.15) {
          th.mesh.position.y = 0.15;
          th.vel.y = 0;
          th.vel.x *= 0.94;
          th.vel.z *= 0.94;
        }
      } else if (beh === 'float') {
        // 🏮 Lantern / 🪼 Jellyfish: swift launch then buoyant bobbing float at eye level!
        th.vel.multiplyScalar(Math.pow(0.28, dt));
        th.mesh.position.addScaledVector(th.vel, dt);
        th.mesh.position.y += (1.55 - th.mesh.position.y) * Math.min(1, dt * 2.5) + Math.sin(th.age * 6) * 0.012;
        th.mesh.rotation.y += dt * 2.6;
      } else if (beh === 'hover_flash') {
        // 🐱 Cat-Bot / 💎 Crystal: quick arc then brief upright hover spin before blinding flash!
        if (th.fuse > 0.38) {
          th.vel.y -= 15 * dt;
          th.mesh.position.addScaledVector(th.vel, dt);
        } else {
          th.mesh.position.y += Math.sin(th.age * 20) * 0.015;
        }
        th.mesh.rotation.y += dt * 11;
      } else {
        th.vel.y -= 18 * dt;
        th.mesh.position.addScaledVector(th.vel, dt);
        th.mesh.rotation.x += dt * 9;
        th.mesh.rotation.z += dt * 7;
      }

      if (th.mesh.position.y < 0.14 && beh !== 'spider' && beh !== 'duck' && beh !== 'roller') {
        th.mesh.position.y = 0.14;
        th.vel.y *= -0.42;
        th.vel.x *= 0.68;
        th.vel.z *= 0.68;
      }
      bounceOffCover(th.mesh.position, th.vel, 0.12, beh === 'duck' ? 0.78 : 0.42, 0.82);
      if (!th.isEnemy && (beh === 'drone' || beh === 'shuriken')) {
        const range = beh === 'drone' ? 4.5 : 2.2;
        for (const b of bots) {
          if (b.alive && b.team !== 'ally' && b.pos.distanceTo(th.mesh.position) < range &&
              !wallBetween(th.mesh.position, hitboxCenter(b, coverTarget))) {
            th.fuse = 0;
            break;
          }
        }
      }
      if (th.fuse <= 0) {
        detonateGadget(th);
        throwables.splice(i, 1);
      }
    }

    if (tutorialActive) {
      updateTutorial();
      if (!running) return;
    }

    // Update explosion shockwave spheres & deployed 3D throwable forms
    for (let i = activeExplosions.length - 1; i >= 0; i--) {
      const ex = activeExplosions[i];
      ex.life -= dt;
      const p = 1 - Math.max(0, ex.life / ex.maxLife);
      if (ex.isDeployedForm) {
        ex.mesh.rotation.y += dt * (ex.spinRate || 3.2);
        ex.mesh.scale.setScalar(0.65 + p * (ex.maxScale || 1.6));
        const op = Math.max(0, 1 - Math.pow(p, 1.6));
        ex.mesh.traverse(ch => {
          if (ch.isMesh && ch.material) {
            ch.material.transparent = true;
            ch.material.opacity = op;
          }
        });
      } else {
        const bs = ex.baseScale || 1;
        ex.mesh.scale.setScalar(bs * (1 + p * ex.maxScale));
        if (ex.spinRate) ex.mesh.rotation.y += dt * ex.spinRate;
        const fadeOp = Math.max(0, (1 - p) * 0.9);
        if (ex.mesh.material) {
          ex.mesh.material.opacity = fadeOp;
        } else if (typeof ex.mesh.traverse === 'function') {
          ex.mesh.traverse(ch => { if (ch.isMesh && ch.material) ch.material.opacity = fadeOp; });
        }
      }
      if (ex.life <= 0) {
        scene.remove(ex.mesh);
        disposeTransientObject(ex.mesh);
        activeExplosions.splice(i, 1);
      }
    }

    // Update Tiered Skin Kill Finisher VFX
    updateKillFinishers(dt);

    // Update tactical smoke clouds
    for (let i = smokeClouds.length - 1; i >= 0; i--) {
      const sm = smokeClouds[i];
      sm.life -= dt;
      sm.age += dt;
      sm.grp.rotation.y += dt * 0.18;
      const grow = 1 - Math.pow(1 - Math.min(1, sm.age / 0.7), 3);
      for (const pf of sm.puffs) {
        pf.position.copy(pf.userData.at).multiplyScalar(grow);
        pf.scale.setScalar(pf.userData.size * grow * (1 + sm.age * 0.012));
      }
      if (sm.life < 2.2) for (const m of sm.mats) m.opacity = Math.max(0, sm.life / 2.2) * 0.95;
      if (sm.life <= 0) {
        scene.remove(sm.grp);
        sm.mats.forEach(m => m.dispose());
        smokeClouds.splice(i, 1);
      }
    }

    // Animate all dropped 3D world items (physical toss arc, hover bob, turntable & inner spinParts!)
    if (mapData && Array.isArray(mapData.crates)) {
      const tDrop = performance.now() / 1000;
      for (let i = 0; i < mapData.crates.length; i++) {
        const cr = mapData.crates[i];
        if (!cr.isDroppedItem || !cr.mesh) continue;
        if (cr.tossVel) {
          flightStart.copy(cr.mesh.position);
          cr.tossVel.y -= 13.5 * dt;
          cr.mesh.position.x += cr.tossVel.x * dt;
          cr.mesh.position.y += cr.tossVel.y * dt;
          cr.mesh.position.z += cr.tossVel.z * dt;
          bounceOffCover(cr.mesh.position, cr.tossVel, 0.13, 0.34, 0.55);
          const floorY = Number.isFinite(cr.dropFloorY) ? cr.dropFloorY : 0;
          if (cr.mesh.position.y <= floorY) {
            cr.mesh.position.y = floorY;
            if (Math.abs(cr.tossVel.y) > 1.35) {
              cr.tossVel.y = -cr.tossVel.y * 0.34;
              cr.tossVel.x *= 0.55;
              cr.tossVel.z *= 0.55;
            } else {
              cr.tossVel = null;
            }
          }
          cr.x = cr.mesh.position.x;
          cr.z = cr.mesh.position.z;
        }
        const ud = cr.mesh.userData;
        if (ud && ud.itemBody) {
          ud.itemBody.rotation.y += dt * 0.95;
          ud.itemBody.position.y = Math.sin(tDrop * 2.4 + (ud.bobPhase || 0)) * 0.045;
          if (Array.isArray(ud.spinParts)) {
            ud.spinParts.forEach(sp => {
              if (!sp || !sp.mesh) return;
              if (sp.sx) sp.mesh.rotation.x += dt * sp.sx;
              if (sp.sy) sp.mesh.rotation.y += dt * sp.sy;
              if (sp.sz) sp.mesh.rotation.z += dt * sp.sz;
            });
          }
        }
      }
    }

    // Update Arena / Duel / Bomb Weapon & Ammo Drops (auto-collect ammo on walk-over, press E to swap weapon!)
    if (mode === 'arena' || mode === 'duel' || mode === 'bomb') {
      nearbyArenaDrop = null;
      let bestD = 3.5;
      for (let i = arenaDrops.length - 1; i >= 0; i--) {
        const dObj = arenaDrops[i];
        dObj.life -= dt;
        dObj.mesh.rotation.y += dt * 1.1;
        const dist = Math.hypot(player.pos.x - dObj.x, player.pos.z - dObj.z);
        // 名牌只在走近时出现，远处一堆叠在一起只会挡住敌人
        if (dObj.tag === undefined) dObj.tag = dObj.mesh.children.find(o => o.isSprite) || null;
        if (dObj.tag) dObj.tag.visible = dist < 9;
        if (dObj.kind === 'ammo' && dist < 2.2 && player.hp > 0) {
          pickupArenaDrop(dObj);
          continue;
        }
        if (dObj.kind === 'weapon' && dist < bestD) {
          bestD = dist;
          nearbyArenaDrop = dObj;
        }
        if (dObj.life <= 0) {
          scene.remove(dObj.mesh);
          disposeTransientObject(dObj.mesh);
          arenaDrops.splice(i, 1);
        }
      }
      if (nearbyArenaDrop && !invOpen) {
        showInteractPrompt('🔫', `拾取【${nearbyArenaDrop.name}】`);
        setMobileInteractBtn(true, `🔫 捡起 ${nearbyArenaDrop.name}`);
      } else {
        hideInteractPrompt();
        setMobileInteractBtn(false);
      }
    }

    // Update Scanner Ring & Crate Beacons
    if (scanRing) {
      scanRing.userData.radius += dt * 48;
      scanRing.scale.setScalar(scanRing.userData.radius);
      scanRing.material.opacity = Math.max(0, 0.85 - scanRing.userData.radius / 65);
      if (scanRing.userData.radius > 65) {
        scene.remove(scanRing);
        disposeTransientObject(scanRing);
        scanRing = null;
      }
    }

    if (mode === 'arena' && mapData.arenaCore) {
      const ac = mapData.arenaCore;
      if (starOverlordTimer > 0) starOverlordTimer -= dt;
      if (ac.active) {
        ac.oct.rotation.y += dt * 3;
        ac.ring.rotation.x += dt * 2.4;
        ac.ring.rotation.y += dt * 1.8;
        if (player.hp > 0 && Math.hypot(player.pos.x, player.pos.z) < 2.6) {
          ac.active = false;
          ac.mesh.visible = false;
          ac.respawnTimer = 25;
          starOverlordTimer = 15;
          player.armor = Math.min(player.maxArmor + 80, player.armor + 80);
          GameAudio.extractSuccess();
          showToast('👑 你夺取了中央【星核核心】！15秒双倍击杀得分 (+2分/杀) + 80护盾！');
        }
      } else {
        ac.respawnTimer -= dt;
        if (ac.respawnTimer <= 0) {
          ac.active = true;
          ac.mesh.visible = true;
          showToast('🌌 中央【星核核心】已重新刷新！快去争夺双倍得分！');
        }
      }
    }

    if (mode === 'duel' && mapData.duelRing) {
      const dr = mapData.duelRing;
      if (dr.radius > dr.minRadius) {
        dr.radius = Math.max(dr.minRadius, dr.radius - dt * 1.2);
        const sc = dr.radius / 48;
        dr.mesh.scale.set(sc, 1, sc);
      }
      if (player.hp > 0 && Math.hypot(player.pos.x, player.pos.z) > dr.radius) {
        duelRingBurnAccum += dt;
        if (duelRingBurnAccum >= 0.5) {
          duelRingBurnAccum = 0;
          damagePlayer(6, '⚡ 星蚀缩圈力场');
        }
      }
    }

    if (mode === 'bomb') {
      updateBombMode(dt);
    }

    if (mode === 'hall' && mapData && Array.isArray(mapData.hallPedestals)) {
      const rotateExhibits = !hallReducedMotion?.matches;
      nearbyHallPedestal = null;
      let bestDist = 3.2;
      for (const ped of mapData.hallPedestals) {
        if (rotateExhibits && ped.mesh) ped.mesh.rotation.y += dt * 0.20;
        const d = Math.hypot(player.pos.x - ped.x, player.pos.z - ped.z);
        if (d < bestDist) {
          bestDist = d;
          nearbyHallPedestal = ped;
        }
      }
      if (nearbyHallPedestal) {
        const hasItem = !!(nearbyHallPedestal.item && nearbyHallPedestal.deposited > 0);
        const msgTxt = hasItem
          ? `360° 观赏【${nearbyHallPedestal.slotName}】${nearbyHallPedestal.item.name} (馆藏 ×${nearbyHallPedestal.deposited})`
          : `布置【${nearbyHallPedestal.slotName}】放入红色藏品`;
        showInteractPrompt(hasItem ? '🏛️' : '🗄️', msgTxt);
        setMobileInteractBtn(true, hasItem ? `🏛️ 观赏 ${nearbyHallPedestal.item.name}` : `🗄️ 布置展柜`);
      } else {
        hideInteractPrompt();
        setMobileInteractBtn(false);
      }
      const hVis = document.getElementById('hall-hud-visitors');
      if (hVis) hVis.textContent = `👥 ${1 + Object.keys(remotePlayers).length} 人参观`;
    }

    if (mode === 'extraction' || mode === 'br' || tutRaid()) {
      if (mode === 'extraction') {
        // 1) Swirling 3D Rift Portals: Walk in to teleport across the 220x220 map!
        if (portalCd > 0) portalCd -= dt;
        if (mapData.portals) {
          for (const p of mapData.portals) {
            p.torus.rotation.z += dt * 2.8;
            if (portalCd <= 0 && player.hp > 0 && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 2.3) {
              player.pos.x = p.tx;
              player.pos.z = p.tz;
              portalCd = 8.0;
              GameAudio.scan();
              GameRift.usedPortal(p);
              const wf = document.getElementById('warp-flash-overlay');
              if (wf) {
                wf.style.opacity = '0.65';
                setTimeout(() => { wf.style.opacity = '0'; }, 240);
              }
              break;
            }
          }
        }

        // 2) 区域风暴、撤离点开关、暴露信号
        GameRift.update(dt);

        // Raid Timer
        raidTimeLeft -= dt;
        if (raidTimeLeft <= 0) {
          finishExtraction(false, '行动超时 · 信号中断');
          return;
        }
      }

      if (mode === 'br') {
        // Multi-Phase Toxic Poison Ring (Wait -> Shrink -> Next Phase) + Airdrops + Zone Burn
        if (mapData.brRing) {
          const br = mapData.brRing;
          if (br.state === 'wait') {
            br.waitTimer -= dt;
            if (br.waitTimer <= 0) {
              br.state = 'shrink';
              br.shrinkElapsed = 0;
              br.startCx = br.cx;
              br.startCz = br.cz;
              br.startRadius = br.radius;
              showToast(`☣️【第 ${br.phase} 阶段毒圈开始收缩】请立即前往白色安全区（可驾乘地面/飞行载具）！`);
            }
          } else if (br.state === 'shrink') {
            br.shrinkElapsed += dt;
            const t = Math.min(1, br.shrinkElapsed / Math.max(1, br.shrinkDuration || 36));
            br.cx = br.startCx + (br.nextCx - br.startCx) * t;
            br.cz = br.startCz + (br.nextCz - br.startCz) * t;
            br.radius = br.startRadius + (br.nextRadius - br.startRadius) * t;
            const sc = br.radius / (br.initialRadius || 1180);
            if (br.mesh) {
              br.mesh.scale.set(sc, 1, sc);
              br.mesh.position.set(br.cx, 70, br.cz);
            }
            if (br.groundRing) {
              br.groundRing.scale.set(sc, sc, 1);
              br.groundRing.position.set(br.cx, 0.16, br.cz);
            }
            if (t >= 1) {
              if (br.phase < (br.maxPhase || 5)) {
                br.phase += 1;
                br.state = 'wait';
                const phaseRadii = [1180, 740, 420, 190, 65, 16];
                const phaseDps = [4, 4, 6, 9, 13, 18];
                br.waitTimer = Math.max(10, 22 - br.phase * 2);
                br.shrinkDuration = Math.max(18, 36 - br.phase * 3);
                br.nextRadius = phaseRadii[Math.min(phaseRadii.length - 1, br.phase)] || 16;
                br.dpsPerTick = phaseDps[Math.min(phaseDps.length - 1, br.phase)] || 14;
                const angN = Math.random() * Math.PI * 2;
                const maxOffset = Math.max(0, br.radius - br.nextRadius - 12);
                const offDist = Math.random() * maxOffset * 0.65;
                br.nextCx = br.cx + Math.cos(angN) * offDist;
                br.nextCz = br.cz + Math.sin(angN) * offDist;
              } else {
                br.state = 'final';
              }
            }
          }
          brRingBurnAccum += dt;
          if (brRingBurnAccum >= 0.75) {
            brRingBurnAccum = 0;
            if (player.hp > 0 && Math.hypot(player.pos.x - br.cx, player.pos.z - br.cz) > br.radius) {
              damagePlayer(br.dpsPerTick || 5, `☣️ 第 ${br.phase} 阶星蚀毒圈`);
            }
            let anyBotKilledByStorm = false;
            for (const b of bots) {
              if (!b.alive) continue;
              const distFromRing = Math.hypot(b.pos.x - br.cx, b.pos.z - br.cz);
              if (distFromRing > br.radius * 0.85 && b.targetPos) {
                const aimCx = br.nextCx != null ? br.nextCx : br.cx;
                const aimCz = br.nextCz != null ? br.nextCz : br.cz;
                const aimR = br.nextRadius != null ? br.nextRadius : br.radius;
                const angIn = Math.random() * Math.PI * 2;
                const rIn = Math.random() * Math.max(8, aimR * 0.55);
                b.targetPos.set(aimCx + Math.cos(angIn) * rIn, 0, aimCz + Math.sin(angIn) * rIn);
              }
              if (distFromRing > br.radius) {
                b.hp -= (br.dpsPerTick || 6) + 3;
                if (b.hp <= 0) {
                  b.alive = false;
                  startBotDeathAnim(b, false, false);
                  anyBotKilledByStorm = true;
                }
              }
            }
            if (anyBotKilledByStorm) checkBattleRoyaleWin();
          }
        }
        brAirdropTimer -= dt;
        if (brAirdropTimer <= 0) {
          brAirdropTimer = 42;
          spawnOrbitalAirdrop();
        }
      }

      // Update idle parked vehicles & nearby boarding prompt
      nearbyVehicle = null;
      if (mapData && mapData.vehicles) {
        for (const v of mapData.vehicles) if (v && v.mesh && v.hp > 0 && v !== activeVehicle) v.mesh.visible = !farAway(v, VEHICLE_FAR_SQ);
      }
      if (mapData && mapData.vehicles && !activeVehicle) {
        let bestVDist = 5.2;
        for (const v of mapData.vehicles) {
          if (!v || !v.mesh || v.hp <= 0) continue;
          const vd = Math.hypot(player.pos.x - v.x, player.pos.z - v.z);
          if (vd < bestVDist && Math.abs(player.pos.y - v.y) < 4.5 && !behindCover(player.pos, v, 1.25)) {
            bestVDist = vd;
            nearbyVehicle = v;
          }
          const ud = v.mesh.userData;
          if (ud && ud.dish) ud.dish.rotation.y += dt * 1.4;
          if (ud && ud.mainRotor && !v._occupied) ud.mainRotor.rotation.y += dt * 2.5;
        }
      }

      // Check nearby interactive indoor building terminal / supply station
      nearbyTerminal = null;
      if (mode === 'extraction' && mapData && mapData.terminals) {
        let bestTDist = 4.8;
        for (const t of mapData.terminals) {
          if (t.beacon && !t.used) {
            t.beacon.rotation.y += dt * 1.6;
          }
          fadeBeam(t.light, t.x, t.z, 0.22);
          if (t.used) continue;
          const td = Math.hypot(player.pos.x - t.x, player.pos.z - t.z, player.pos.y - 1.35);
          if (td < bestTDist && !behindCover(player.pos, t, 1.35)) {
            bestTDist = td;
            nearbyTerminal = t;
          }
        }
      }

      // Check nearby loot crate & animate Sky-Descent Orbital Airdrops
      nearbyCrate = null;
      let bestDist = 3.8;
      const showAllBeacons = player.scanActive > 0 || isRedeemEspOn();
      const tNow = performance.now() * 0.001;
      for (let ci = 0; ci < mapData.crates.length; ci++) {
        const c = mapData.crates[ci];
        if (c.isAirdrop) {
          if (!c.airdropLanded && c.mesh) {
            c.airdropY = Math.max(0, (c.airdropY || 0) - 13.5 * dt);
            c.mesh.position.y = c.airdropY;
            c.mesh.rotation.z = Math.sin(tNow * 2.2 + (c.airdropPhase || 0)) * 0.14;
            c.mesh.rotation.x = Math.cos(tNow * 1.7 + (c.airdropPhase || 0)) * 0.09;
            if (c.airdropY <= 0) {
              c.airdropLanded = true;
              c.mesh.position.y = 0;
              c.mesh.rotation.set(0, 0, 0);
              if (c._chuteGrp) {
                c.mesh.remove(c._chuteGrp);
                disposeTransientObject(c._chuteGrp);
                c._chuteGrp = null;
              }
              const vfxA = getSharedVfx();
              const ringM = new THREE.Mesh(
                vfxA.groundRingGeo,
                new THREE.MeshBasicMaterial({ color: 0xff3855, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
              );
              ringM.userData.sharedGeo = true;
              ringM.rotation.x = -Math.PI / 2;
              ringM.position.set(c.x, 0.16, c.z);
              ringM.scale.setScalar(1.2);
              scene.add(ringM);
              activeExplosions.push({ mesh: ringM, life: 0.55, maxLife: 0.55, baseScale: 1.2, maxScale: 6.5 });
              if (Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < 160 && GameAudio.explode) GameAudio.explode();
            }
          }
          if (c._airdropBeam) {
            if (c.items.length === 0) {
              scene.remove(c._airdropBeam);
              disposeTransientObject(c._airdropBeam);
              c._airdropBeam = null;
            } else if (c._airdropBeam.material) {
              c._airdropBeam.material.opacity = (0.24 + Math.sin(tNow * 4.5 + (c.airdropPhase || 0)) * 0.16) * beamFade(c.x, c.z, 0.95);
            }
          }
        }
        if (c.beam) {
          c.beam.visible = c.items.length > 0;
          fadeBeam(c.beam, c.x, c.z, 0.7);
        }
        if (c._scanBeacon === undefined) c._scanBeacon = (c.mesh && c.mesh.getObjectByName('scanBeacon')) || null;
        if (c._scanBeacon) {
          const vis = showAllBeacons && c.items.length > 0;
          if (c._scanBeacon.visible !== vis) c._scanBeacon.visible = vis;
        }
        if (c.mesh && !c.isAirdrop) c.mesh.visible = (showAllBeacons && c.items.length > 0) || !farAway(c, CRATE_FAR_SQ);
        const pickupY = (c.mesh?.position.y || 0) + (c.isDroppedItem ? 0.18 : 0.65);
        const d = Math.hypot(player.pos.x - c.x, player.pos.z - c.z, player.pos.y - pickupY);
        if (d < bestDist && (!c.isAirdrop || c.airdropLanded) &&
            !wallBetween(player.pos, coverTarget.set(c.x, pickupY, c.z))) {
          bestDist = d;
          nearbyCrate = c;
        }
      }

      if (player.down) {
        hideInteractPrompt();
        setMobileInteractBtn(true, '放弃救援');
      } else if (nearbyDowned && !invOpen) {
        if (rescue) hideInteractPrompt(); else showInteractPrompt('🩹', `扶起【${nearbyDowned.name}】`);
        setMobileInteractBtn(true, '🩹 扶起 ' + nearbyDowned.name);
      } else if (activeVehicle) {
        hideInteractPrompt();
        setMobileInteractBtn(true, '🚪 下车');
      } else if (nearbyVehicle && !invOpen) {
        const vSpec = VEHICLE_SPECS[nearbyVehicle.type] || VEHICLE_SPECS.atv;
        showInteractPrompt('🔑', `驾驶【${vSpec.name}】`);
        setMobileInteractBtn(true, '🔑 驾驶 ' + vSpec.name);
      } else if (nearbyTerminal && !invOpen) {
        const tIcon = nearbyTerminal.type === 'log' ? '📼' : nearbyTerminal.type === 'heal' ? '⚡' : (nearbyTerminal.type === 'radar' ? '📡' : '🔐');
        const tDesc = nearbyTerminal.type === 'log' ? '播放【断层档案】' : nearbyTerminal.type === 'heal'
          ? `打开补给站【${nearbyTerminal.label}】（回复满血满甲）`
          : (nearbyTerminal.type === 'radar'
            ? `启动【${nearbyTerminal.label}】（全图侦察 + 解锁快撤）`
            : `打开【${nearbyTerminal.label}】（破解获取补给）`);
        showInteractPrompt(tIcon, tDesc);
        setMobileInteractBtn(true, `${tIcon} 打开 ${nearbyTerminal.label}`);
      } else if (unpaidExit() && !invOpen && !(nearbyCrate && nearbyCrate.items.length)) {
        const cost = (unpaidExit().cost ?? 5000).toLocaleString();
        showInteractPrompt('💰', `按住不放，支付 ✦${cost} 撤离`);
        setMobileInteractBtn(true, `💰 长按支付 ✦${cost}`);
      } else if (nearbyCrate && !invOpen) {
        showInteractPrompt('📦', `打开【${nearbyCrate.name}】${nearbyCrate.items.length === 0 ? ' (已空)' : ''}`);
        setMobileInteractBtn(true, '📦 打开 ' + nearbyCrate.name);
      } else {
        hideInteractPrompt();
        setMobileInteractBtn(false);
      }

      if (mode === 'extraction') {
        // Dynamic Orbital Airdrop Event (at 45s & 210s!)
        window.__airdropTimer = (window.__airdropTimer || 45) - dt;
        if (window.__airdropTimer <= 0 && (window.__airdropCount || 0) < 2) {
          window.__airdropCount = (window.__airdropCount || 0) + 1;
          window.__airdropTimer = 165;
          spawnOrbitalAirdrop();
        }
      }

      if (mode === 'extraction' || tutRaid()) updateExtractBeacons(dt);
    }
  }

  // 光柱是给远处的人认路的，走近就淡掉，免得糊住准星
  const beamFade = (x, z, r) => Math.min(1, Math.max(0, (Math.hypot(x - camera.position.x, z - camera.position.z) - r - 1) / 8));
  function fadeBeam(mesh, x, z, r) {
    if (!mesh) return;
    const m = mesh.material;
    if (m.fullOpacity == null) m.fullOpacity = m.opacity;
    m.opacity = m.fullOpacity * beamFade(x, z, r);
  }

  const PAY_HOLD_SEC = 0.8;
  let payHold = 0, interactHeld = false;
  // 正站在里面、还没付款、付得起的付费撤离点
  function unpaidExit() {
    const ex = currentExtractPoint;
    return mode === 'extraction' && ex && ex.exType === 'paid' && !ex.paidDone && !ex.closed && exitUsable(ex) ? ex : null;
  }

  function updateExtractBeacons(dt) {
    let active = null;
    updateRegionSigns(dt);
    const inReach = player.hp > 0 && player.pos.y - player.eyeHeight <= 2;
    for (const ex of mapData.extractPoints) {
      ex.ring.rotation.z += dt * 0.8;
      fadeBeam(ex.beam, ex.x, ex.z, 4);
      fadeBeam(ex.smoke, ex.x, ex.z, 4);
      if (inReach && Math.hypot(player.pos.x - ex.x, player.pos.z - ex.z) <= ex.radius) active = ex;
    }
    if (currentExtractPoint !== active) {
      currentExtractPoint = active;
      extractTimer = extractTickAccum = payHold = 0;
    }
    if (!active) return hideExtractBox();
    if (active.closed) {
      extractTimer = extractTickAccum = 0;
      return showExtractBox(0, `撤离点关闭中 · ${GameRift.exitNote(active)}`, true);
    }
    if (active.exType === 'lever' && !window.__leverExtractUnlocked) {
      return showExtractBox(0, '先启动建筑内的雷达终端', true);
    }
    const duration = active.duration || 6;
    if (active.exType === 'paid' && !active.paidDone) {
      const save = GameStorage.get();
      const cost = active.cost ?? 5000;
      const balance = save.credits || 0;
      if (balance < cost) return showExtractBox(0, `还差 ✦${(cost - balance).toLocaleString()} 断层币`, true);
      // 路过不扣钱：按住互动键才付款，付过之后再进来只重新倒数
      const holding = !invOpen && !paused && (keys[kb('interact')] || interactHeld);
      payHold = holding ? payHold + dt : 0;
      if (payHold < PAY_HOLD_SEC) return showExtractBox(payHold / PAY_HOLD_SEC * 100, `等待 ${duration} 秒撤离`, false, `${isMobileTouchUI() ? '长按「支付」键' : `长按 ${formatBindLabel('interact')}`} 支付 ✦${cost.toLocaleString()}`);
      payHold = 0;
      save.credits = balance - cost;
      active.paidDone = true;
      GameStorage.save();
      showToast(`💰 已支付 ${cost.toLocaleString()} 断层币 · ${duration} 秒撤离`, true);
    }
    extractTimer += dt;
    extractTickAccum += dt;
    if (extractTickAccum >= 1) {
      extractTickAccum -= 1;
      GameAudio.extractTick();
    }
    const remaining = duration - extractTimer;
    if (remaining <= 1e-6) return startExtractCinematic();
    showExtractBox(extractTimer / duration * 100, (Math.ceil(remaining * 10) / 10).toFixed(1) + 's');
  }

  // ==================== HUD & MINIMAP ====================
  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function updateHudStatic() {
    const curSave = GameStorage.get();
    const baseWName = (player.slot === 1 && player.weaponCfg)
      ? (GameData.getWeaponDisplayName ? GameData.getWeaponDisplayName(player.weaponId, curSave) : player.weaponCfg.name)
      : (player.knifeCfg ? player.knifeCfg.name : '近战武器');
    const wNameEl = document.getElementById('hud-weapon-name');
    if (wNameEl) {
      if (player.slot === 1 && reactiveKillStage >= 1) {
        const meta = REACTIVE_STAGE_META[reactiveKillStage] || REACTIVE_STAGE_META[1];
        wNameEl.innerHTML = `${baseWName} <span style="font-size:11px;padding:1px 6px;border-radius:4px;background:rgba(0,0,0,0.45);border:1px solid ${meta.color};color:${meta.color};margin-left:4px;font-weight:800;">⚡Lv.${reactiveKillStage} ${meta.name}</span>`;
      } else {
        wNameEl.textContent = baseWName;
      }
    }
    const magTag = document.getElementById('hud-mag-tag');
    if (magTag) {
      const mName = (player.slot === 1 && player.magCfg) ? player.magCfg.name : '近战态';
      magTag.textContent = `📦 ${mName} · ${isMobileTouchUI() ? '顶部可点「脱困」' : '[U] 紧急脱困'}`;
    }
    const isGun = !!(player.slot === 1 && player.weaponCfg);
    const magEl = document.getElementById('hud-ammo-mag');
    if (magEl) {
      magEl.textContent = isGun ? player.mag : (player.knifeCfg ? player.knifeCfg.damage : 85);
      magEl.classList.toggle('ammo-empty', isGun && player.mag <= 0);
      magEl.classList.toggle('ammo-low', isGun && player.mag > 0 && player.mag <= Math.max(3, Math.ceil(player.weaponCfg.magSize * 0.25)));
    }
    document.getElementById('hud-ammo-res').textContent = isGun ? player.reserve : (isMobileTouchUI() ? '近战' : '伤害 · F检视');
    const alertEl = document.getElementById('hud-ammo-alert');
    if (alertEl) {
      const mobAlert = isMobileTouchUI();
      if (player.slot === 1 && player.weaponCfg && player.mag <= 0 && player.reserve <= 0) {
        alertEl.textContent = mobAlert ? '🚨 子弹打光了！点「切刀」换近战' : '🚨 子弹打光了！按 2 换刀';
        alertEl.style.background = 'rgba(255,42,85,0.92)';
        alertEl.classList.remove('hidden');
      } else if (player.slot === 1 && player.weaponCfg && player.mag <= 0 && player.reserve > 0) {
        alertEl.textContent = mobAlert ? '⚠️ 弹匣已空！点「换弹」装填' : `⚠️ 弹匣已空！按 ${formatBindLabel('reload')} 换弹`;
        alertEl.style.background = 'rgba(255,159,28,0.92)';
        alertEl.classList.remove('hidden');
      } else if (player.slot === 1 && player.weaponCfg && player.mag <= Math.max(3, Math.ceil(player.weaponCfg.magSize * 0.2)) && player.reserve === 0) {
        alertEl.textContent = `⚠️ 只剩 ${player.mag} 发且无备弹，省着打`;
        alertEl.style.background = 'rgba(255,159,28,0.85)';
        alertEl.classList.remove('hidden');
      } else {
        alertEl.classList.add('hidden');
      }
    }
    syncMobileWeaponButtons();
  }

  function updateWalkerPoseHUD() {
    const portEl = document.getElementById('hud-walker-portrait');
    const tagEl = document.getElementById('hud-walker-pose-tag');
    const boxEl = document.getElementById('hud-walker-box');
    if (!portEl || !GameData.renderAnimeWalkerSVG) return;

    const save = GameStorage.get();
    const curOpId = (player.operator && player.operator.id) || save.equippedOperator || 'phantom';
    const skId = (save.operatorSkinsByWalker && save.operatorSkinsByWalker[curOpId]) || save.equippedOperatorSkin || 'op_default';
    const sk = GameData.OPERATOR_SKINS[skId] || GameData.OPERATOR_SKINS.op_default;

    const horizSpeed = Math.hypot(player.vel.x, player.vel.z);
    let pose = 'idle';
    let label = '待命';
    if (player.hp < player.maxHp * 0.3) {
      pose = 'hurt'; label = '⚠️ 危急';
    } else if (player.slideTimer > 0) {
      pose = 'slide'; label = '💨 滑铲';
    } else if (!player.onGround) {
      pose = 'jump'; label = '⬆ 腾空';
    } else if (mouseDown || player.fireCooldown > 0.04) {
      pose = 'fire'; label = '🔥 交火';
    } else if (horizSpeed > 3.2) {
      pose = 'run'; label = '⚡ 奔跑';
    }

    // Apply subtle 3D first-person tactical cant when sliding or sprinting
    if (viewmodelGroup && !player.ads) {
      const targetRoll = pose === 'slide' ? 0.36 : (pose === 'run' ? -0.14 : 0);
      viewmodelGroup.rotation.z += (targetRoll - viewmodelGroup.rotation.z) * 0.18;
    }

    const skinKey = curOpId + ':' + skId;
    if (pose !== lastWalkerPose || skinKey !== lastWalkerSkinKey) {
      lastWalkerPose = pose;
      lastWalkerSkinKey = skinKey;
      if (skinKey !== portEl.dataset.renderedWalkerKey) {
        portEl.dataset.renderedWalkerKey = skinKey;
        portEl.innerHTML = `<img src="${GameData.walkerIconSrc(curOpId)}" class="hud-walker-img" alt="${curOpId}" onerror="GameData.walkerIconFallback(this,'${curOpId}')" />`;
      }
      if (tagEl) tagEl.textContent = label;
      if (boxEl) {
        boxEl.className = 'hud-walker-box pose-' + pose;
      }
    }
  }

  function _getHudEls() {
    if (_hudEls) return _hudEls;
    const g = id => document.getElementById(id);
    _hudEls = {
      hpBar: g('hud-hp-bar'), hpTxt: g('hud-hp-text'),
      arBar: g('hud-armor-bar'), arTxt: g('hud-armor-text'),
      med: g('hud-med-count'), shd: g('hud-shield-count'),
      frag: g('hud-frag-count'), flash: g('hud-flash-count'), smoke: g('hud-smoke-count'),
      weight: g('hud-weight-pill'), scan: g('skill-scan'), scanCd: g('skill-scan-cd'),
      contract: g('hud-contract-box'), timer: g('hud-timer'),
      raidVal: g('hud-raid-value'), zone: g('hud-zone-name'),
      compass: g('hud-compass'), arenaGoal: g('hud-arena-goal'), bossBar: g('hud-boss-bar'),
      bossName: g('hud-boss-name'), bossPhase: g('hud-boss-phase'),
      bossHp: g('hud-boss-hp-txt'), bossFill: g('hud-boss-fill'),
      rangeSt: g('range-challenge-status'),
      blueSc: g('hud-blue-score'), redSc: g('hud-red-score'),
      brAlive: g('hud-br-alive'), brKills: g('hud-br-kills'), brRadius: g('hud-br-radius'),
      ipPrompt: g('interact-prompt'), ipIcon: g('interact-action-icon'),
      ipKbd: g('interact-key-kbd'), ipName: g('interact-target-name'),
      mInteract: g('m-btn-interact'),
      exBox: g('extract-progress-box'), exTitle: g('extract-title'), exFill: g('extract-bar-fill'), exCd: g('extract-countdown'),
      vehSpd: g('hud-veh-spd'), vehAlt: g('hud-veh-alt'), vehHp: g('hud-veh-hp')
    };
    return _hudEls;
  }
  const _BEARING_ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  const _BEARING_NAMES  = ['正前', '右前', '右侧', '右后', '身后', '左后', '左侧', '左前'];
  function formatRelativeBearing(tx, tz, mob) {
    const dx = tx - player.pos.x;
    const dz = tz - player.pos.z;
    const rel = Math.atan2(dx, -dz) + player.yaw;
    const norm = Math.atan2(Math.sin(rel), Math.cos(rel));
    const idx = ((Math.round(norm / (Math.PI / 4)) % 8) + 8) % 8;
    return mob ? _BEARING_ARROWS[idx] : `${_BEARING_ARROWS[idx]} ${_BEARING_NAMES[idx]}`;
  }

  function _hudTxt(key, el, val) {
    if (!el) return;
    const s = String(val);
    if (_hudCache[key] !== s) { _hudCache[key] = s; el.textContent = s; }
  }
  function _hudWidth(key, el, pct) {
    if (!el) return;
    const w = pct.toFixed(1) + '%';
    if (_hudCache[key] !== w) { _hudCache[key] = w; el.style.width = w; }
  }

  // 现在就走得了的撤离点：开着、雷达已解锁、付得起钱
  function exitUsable(ex) {
    if (ex.closed) return false;
    if (ex.exType === 'lever') return !!window.__leverExtractUnlocked;
    if (ex.exType === 'paid') return !!ex.paidDone || (GameStorage.get().credits || 0) >= (ex.cost ?? 5000);
    return true;
  }
  // 雷达撤离点还锁着：先带去最近的雷达终端，解锁后自动改指回撤离点
  function radarFirst(ex) {
    if (!ex || ex.closed || ex.exType !== 'lever' || window.__leverExtractUnlocked) return null;
    let best = null, d = Infinity;
    for (const t of mapData.terminals || []) {
      if (t.type !== 'radar' || t.used) continue;
      const n = Math.hypot(t.x - player.pos.x, t.z - player.pos.z);
      if (n < d) { d = n; best = t; }
    }
    return best;
  }
  // 「最近撤离」先挑免费走得了的，再来是付得起的；都不行才退而指向开着的、最后是关着的
  function nearestExit() {
    let best = null, score = Infinity;
    for (const ex of mapData.extractPoints) {
      const d = Math.hypot(ex.x - player.pos.x, ex.z - player.pos.z) + (exitUsable(ex) ? (ex.exType === 'paid' && !ex.paidDone ? 1e5 : 0) : ex.closed ? 2e6 : 1e6);
      if (d < score) { score = d; best = ex; }
    }
    return best;
  }

  // 罗盘与世界航点：标记点优先；没标记时指向最近的撤离点或包点
  function syncNav() {
    if (!window.GameNavHud || !mapData) return;
    const px = player.pos.x, pz = player.pos.z;
    const off = mode === 'range' || mode === 'hall';
    if (_hudCache.navOff !== off) { _hudCache.navOff = off; document.body.classList.toggle('hud-nav-off', off); }
    const list = [];
    if (!off) {
      if (mapWaypoint && !mapWaypoint.extract && !mapWaypoint.returnTo && !tutorialActive && Math.hypot(mapWaypoint.x - px, mapWaypoint.z - pz) < 4) {
        mapWaypoint = null;
        showToast('📍 已到达标记点', true);
      }
      if (mode === 'extraction') {
        const near = mapWaypoint ? null : nearestExit();
        mapData.extractPoints.forEach((ex, i) => {
          if (ex.closed) return;
          list.push({ key: 'ex' + i, x: ex.x, z: ex.z, color: extractColor(ex), label: '最近撤离', world: ex === near && !radarFirst(near) });
        });
        const radar = radarFirst(mapWaypoint ? mapWaypoint.extract : near);
        if (radar) list.push({ key: 'radar', x: radar.x, z: radar.z, color: '#d59aff', label: '先开雷达', world: true });
      } else if (mode === 'bomb' && mapData.bombSites) {
        for (const s of mapData.bombSites) {
          if (bombState.planted && bombState.site && bombState.site.id !== s.id) continue;
          list.push({ key: 'site' + s.id, x: s.x, z: s.z, color: s.id === 'A' ? '#ff8a5c' : '#ffd038', label: bombState.planted ? '爆破弹' : s.id + ' 点', world: true });
        }
      } else if (mode === 'br' && mapData.brRing && Math.hypot(px - mapData.brRing.cx, pz - mapData.brRing.cz) > mapData.brRing.radius) {
        list.push({ key: 'zone', x: mapData.brRing.cx, z: mapData.brRing.cz, color: '#10ff88', label: '安全区', world: true });
      }
      for (const b of bots) if (b.alive && b.team === 'ally') list.push({ key: b.id, x: b.pos.x, z: b.pos.z, color: b.down ? '#ff5a7a' : '#38b6ff', label: b.down ? '倒地' : '', world: !!b.down });
      for (const r of Object.values(remotePlayers)) if (r.alive && r.friendly) list.push({ key: r.id, x: r.pos.x, z: r.pos.z, color: r.down ? '#ff5a7a' : '#00f0ff', label: r.down ? '倒地' : '', world: !!r.down });
      if (mode === 'extraction') list.push(...GameRift.marks());
      if (mapWaypoint) {
        list.push({
          key: 'wp', edgeOnly: tutorialActive && !!tutTarget?.alive && tutorialStep < 6, x: mapWaypoint.x, z: mapWaypoint.z, world: !radarFirst(mapWaypoint.extract),
          color: mapWaypoint.extract ? extractColor(mapWaypoint.extract) : '#2cf4ff',
          label: mapWaypoint.label || (mapWaypoint.extract ? (mapWaypoint.extract.closed ? '撤离点关闭中' : '标记撤离') : mapWaypoint.returnTo ? '雷达终端' : '标记点')
        });
      }
    }
    GameNavHud.setMarks(list);
    GameNavHud.drawTape(player.yaw, px, pz);
    syncLockHint();
  }

  function updateHudDynamic() {
    updateWalkerPoseHUD();
    syncNav();
    if (window.GameCombatFX) GameCombatFX.updateVitals(player.hp, player.maxHp);
    if (mode === 'extraction' || mode === 'br') updateSoundRadar();
    const E = _getHudEls();
    const mob = isMobileTouchUI();
    renderDeadBanner();
    if (mode === 'arena' || mode === 'duel' || mode === 'bomb') _hudTxt('goal', E.arenaGoal, arenaGoalText(mob));
    const hpPct = player.hp / Math.max(1, player.maxHp);
    const isCriticalHp = player.hp > 0 && hpPct <= 0.30;
    if (E.hpBar) {
      _hudWidth('hpW', E.hpBar, Math.max(0, Math.min(100, hpPct * 100)));
      if (_hudCache.hpCrit !== isCriticalHp) {
        _hudCache.hpCrit = isCriticalHp;
        E.hpBar.classList.toggle('hp-critical', isCriticalHp);
        if (E.hpTxt) E.hpTxt.classList.toggle('hp-critical', isCriticalHp);
      }
    }
    _hudTxt('hpT', E.hpTxt, Math.ceil(player.hp));
    _hudWidth('arW', E.arBar, Math.max(0, Math.min(100, player.armor / Math.max(1, player.maxArmor) * 100)));
    _hudTxt('arT', E.arTxt, Math.ceil(player.armor));

    _hudTxt('med', E.med, 'x' + player.medkits);
    _hudTxt('shd', E.shd, 'x' + player.shields);
    _hudTxt('frag', E.frag, 'x' + (player.frags || 0));
    _hudTxt('flash', E.flash, 'x' + (player.flashes || 0));
    _hudTxt('smoke', E.smoke, 'x' + (player.smokes || 0));

    if (E.weight) {
      const wi = getWeightInfo();
      const pctSpd = Math.round(wi.speedMult * 100);
      const wTxt = mob
        ? (pctSpd < 95 ? `${wi.weight}/${wi.maxWeight}kg · ${pctSpd}%` : `${wi.weight}/${wi.maxWeight}kg`)
        : `${wi.weight}/${wi.maxWeight}kg · 移速 ${pctSpd}%`;
      const wtTarget = document.getElementById('hud-weight-val') || E.weight;
      _hudTxt('wtT', wtTarget, wTxt);
      const wCls = 'hud-weight-pill ' + wi.state;
      if (_hudCache.wtC !== wCls) { _hudCache.wtC = wCls; E.weight.className = wCls; }
    }

    if (E.scan && E.scanCd) {
      const ready = player.scanCd <= 0;
      if (_hudCache.scanR !== ready) { _hudCache.scanR = ready; E.scan.classList.toggle('ready', ready); }
      _hudTxt('scanT', E.scanCd, ready ? '就绪' : (Math.ceil(player.scanCd) + 's'));
    }

    if (mode === 'extraction') {
      updateContractProgress();
      if (E.contract && activeContract) {
        if (_hudCache.ctD !== activeContract.done) { _hudCache.ctD = activeContract.done; E.contract.classList.toggle('done', activeContract.done); }
        const ctNum = n => activeContract.type === 'value' ? '✦' + Math.round(n).toLocaleString() : n;
        const wan = n => n >= 10000 ? +(Math.floor(n / 1000) / 10).toFixed(1) + ' 万' : Math.round(n).toLocaleString();
        const ctShort = { crates: '搜箱', kills: '击倒', value: '采集', boss: '首领' }[activeContract.type] || '合约';
        const ctPair = activeContract.type === 'value' ? `${wan(activeContract.progress)}/${wan(activeContract.target)}` : `${activeContract.progress}/${activeContract.target}`;
        const ctHtml = mob
          ? (activeContract.done ? '✅ 合约完成' : `📋 ${ctShort} ${ctPair}`)
          : (activeContract.done
            ? `✅ 挑战已完成 (+✦${activeContract.reward.toLocaleString()}) · 快前往撤离点！`
            : `📋 ${activeContract.title} (<b>${ctNum(activeContract.progress)} / ${ctNum(activeContract.target)}</b>)`);
        if (_hudCache.ctH !== ctHtml) { _hudCache.ctH = ctHtml; E.contract.innerHTML = ctHtml; }
      }

      _hudTxt('tm', E.timer, formatTime(raidTimeLeft));
      _hudTxt('rv', E.raidVal, '✦' + getTotalRaidValue().toLocaleString());
      _hudTxt('zn', E.zone, mapData.getZoneName(player.pos.x, player.pos.z));

      const targetEx = mapWaypoint?.extract || nearestExit();
      const goTo = (o, mTxt, txt) => `${formatRelativeBearing(o.x, o.z, mob)} ${Math.round(Math.hypot(player.pos.x - o.x, player.pos.z - o.z))}m · ${mob ? mTxt : txt}`;
      const radar = mapWaypoint?.returnTo ? mapWaypoint : radarFirst(targetEx);
      if (radar) {
        _hudTxt('cmp', E.compass, goTo(radar, '先开雷达', `先启动雷达终端 · 再去 ${(mapWaypoint?.returnTo || targetEx).name.split(' (')[0]}`));
      } else if (targetEx) {
        const soon = targetEx.closed ? '' : GameRift.exitNote(targetEx), tag = extractLabel(targetEx);
        const mark = !!mapWaypoint?.extract;
        _hudTxt('cmp', E.compass, goTo(targetEx,
          targetEx.closed ? tag : `${mark ? '📍' : ''}${tag === '免费' ? '免费撤离' : tag === '已解锁' ? '雷达撤离' : tag + ' 撤离'}${soon && ' · ' + soon}`,
          `${mark ? '标记撤离' : '最近撤离'} · ${targetEx.name.split(' (')[0]} · ${tag}${soon && ' · ' + soon}`));
      }

      if (E.bossBar) {
        const nowMs = performance.now();
        const activeBoss = bots.find(b => b.alive && b.isBoss && (b.pos.distanceTo(player.pos) <= 72 || (nowMs - (b.lastDamagedByPlayerAt || 0)) < 12000));
        if (activeBoss) {
          if (_hudCache.bsV !== true) { _hudCache.bsV = true; E.bossBar.classList.remove('hidden'); }
          if (_hudCache.bsE !== !!activeBoss.enraged) { _hudCache.bsE = !!activeBoss.enraged; E.bossBar.classList.toggle('enraged', !!activeBoss.enraged); }
          _hudTxt('bsN', E.bossName, activeBoss.name);
          _hudTxt('bsP', E.bossPhase, activeBoss.enraged ? 'PHASE II · 狂暴' : 'PHASE I');
          _hudTxt('bsH', E.bossHp, `${Math.max(0, Math.ceil(activeBoss.hp))} / ${activeBoss.maxHp}`);
          _hudWidth('bsW', E.bossFill, Math.max(0, Math.min(100, (activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100)));
        } else if (_hudCache.bsV !== false) {
          _hudCache.bsV = false;
          E.bossBar.classList.add('hidden');
        }
      }
    } else if (mode === 'range') {
      if (rangeChallenge.active) {
        _hudTxt('rng', E.rangeSt, rangeStatus());
      }
    } else if (mode === 'bomb') {
      _hudTxt('bSc', E.blueSc, blueScore);
      _hudTxt('rSc', E.redSc, redScore);
      const bSite = bombState.site;
      const bBrg = (bombState.planted && bSite)
        ? `${formatRelativeBearing(bSite.x, bSite.z, mob)} ${Math.round(Math.hypot(player.pos.x - bSite.x, player.pos.z - bSite.z))}m · `
        : '';
      _hudTxt('cmp', E.compass, bombState.planted
        ? (mob ? `${bBrg}💣 ${bSite ? bSite.id : ''}点 ${Math.max(0, bombState.detonateTimer).toFixed(0)}s` : `${bBrg}💣 爆破弹已安放 (${bSite ? bSite.id : ''}点) · 倒计时 ${Math.max(0, bombState.detonateTimer).toFixed(1)}s！`)
        : (mapData.bombSites || []).map(s => `${s.id} 点 ${formatRelativeBearing(s.x, s.z, mob)} ${Math.round(Math.hypot(player.pos.x - s.x, player.pos.z - s.z))}m`).join('　'));
    } else if (mode === 'br') {
      let aliveCnt = 1;
      for (let bi = 0; bi < bots.length; bi++) {
        if (bots[bi].alive) aliveCnt++;
      }
      if (isMultiplayer) {
        for (const rk in remotePlayers) {
          if (remotePlayers[rk] && remotePlayers[rk].alive) aliveCnt++;
        }
      }
      const br = mapData && mapData.brRing;
      const rad = br ? Math.round(br.radius) : 1180;
      const outOfZone = br && Math.hypot(player.pos.x - br.cx, player.pos.z - br.cz) > br.radius;
      const phaseTxt = !br ? `${rad}m`
        : (br.state === 'shrink' ? `P${br.phase} 缩圈 ${rad}m` : (br.state === 'wait' ? `P${br.phase} · ${Math.ceil(br.waitTimer)}s后缩圈` : `终极圈 ${rad}m`));
      _hudTxt('brA', E.brAlive, aliveCnt);
      _hudTxt('brK', E.brKills, player.kills || 0);
      _hudTxt('brR', E.brRadius, phaseTxt);
      // 上方横条已有存活数与缩圈时间，这行只说该往哪走
      const zoneDir = br ? `${formatRelativeBearing(br.cx, br.cz, mob)} ${Math.max(1, Math.round(Math.hypot(player.pos.x - br.cx, player.pos.z - br.cz) - br.radius))}m` : '';
      _hudTxt('cmp', E.compass, outOfZone
        ? (mob ? `☣️ 毒圈外 · ${zoneDir}` : `☣️ 你在毒圈外，正在掉血 · 安全区 ${zoneDir}`)
        : (mob ? `存活 ${aliveCnt} · ${phaseTxt}` : `安全区内 · [${formatBindLabel('interact')}] 驾驶载具 · [K] 切换视角`));
    } else {
      _hudTxt('bSc', E.blueSc, blueScore);
      _hudTxt('rSc', E.redSc, redScore);
      _hudTxt('cmp', E.compass, mob ? `击杀 ${player.kills} · 阵亡 ${player.deaths}` : `当前击杀：${player.kills} | 阵亡：${player.deaths}`);
    }
  }

  function ensureMinimapStaticCache(half) {
    if (_mmStaticMapRef === mapData && _mmStaticCanvas) return;
    _mmStaticMapRef = mapData;
    const S = 384;
    if (!_mmStaticCanvas) {
      _mmStaticCanvas = document.createElement('canvas');
      _mmStaticCanvas.width = S;
      _mmStaticCanvas.height = S;
    }
    const sctx = _mmStaticCanvas.getContext('2d');
    if (!sctx) return;
    sctx.fillStyle = '#040812';
    sctx.fillRect(0, 0, S, S);
    const scale = S / (half * 2);
    const toSX = v => (v + half) * scale;
    const toSZ = v => (v + half) * scale;
    if (mapData && Array.isArray(mapData.outlinePoly) && mapData.outlinePoly.length >= 3) {
      sctx.save();
      sctx.beginPath();
      mapData.outlinePoly.forEach(([px, pz], i) => {
        if (i === 0) sctx.moveTo(toSX(px), toSZ(pz));
        else sctx.lineTo(toSX(px), toSZ(pz));
      });
      sctx.closePath();
      sctx.fillStyle = '#0c182c';
      sctx.fill();
      sctx.strokeStyle = 'rgba(44, 244, 255, 0.72)';
      sctx.lineWidth = 2.4;
      sctx.stroke();
      sctx.restore();
    }
    if (mapData && Array.isArray(mapData.colliders)) {
      sctx.fillStyle = 'rgba(0, 240, 255, 0.24)';
      for (let ci = 0; ci < mapData.colliders.length; ci++) {
        const col = mapData.colliders[ci];
        if (col.isCutout) continue;
        const x = toSX(col.minX);
        const y = toSZ(col.minZ);
        const w = (col.maxX - col.minX) * scale;
        const h = (col.maxZ - col.minZ) * scale;
        if (w < S * 0.9 && h < S * 0.9) sctx.fillRect(x, y, Math.max(2, w), Math.max(2, h));
      }
    }
  }

  function drawMinimap() {
    if (!_mmCanvas) {
      _mmCanvas = document.getElementById('minimap-canvas');
      _mmCtx = _mmCanvas ? _mmCanvas.getContext('2d') : null;
    }
    const c = _mmCanvas, ctx = _mmCtx;
    if (!c || !ctx) return;
    const W = c.width, H = c.height;

    const half = (mapData && mapData.mapHalfSize) ? mapData.mapHalfSize + 18 : 112;
    const viewHalf = minimapLocalMode ? (half / 2.35) : half;
    const centerX = minimapLocalMode ? player.pos.x : 0;
    const centerZ = minimapLocalMode ? player.pos.z : 0;
    const scale = W / (viewHalf * 2);
    const toMX = v => (v - centerX + viewHalf) * scale;
    const toMZ = v => (v - centerZ + viewHalf) * scale;

    ensureMinimapStaticCache(half);
    if (!minimapLocalMode) {
      ctx.drawImage(_mmStaticCanvas, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#040812';
      ctx.fillRect(0, 0, W, H);
      const S = _mmStaticCanvas.width;
      const srcScale = S / (half * 2);
      const rawSx0 = (centerX - viewHalf + half) * srcScale;
      const rawSy0 = (centerZ - viewHalf + half) * srcScale;
      const rawSx1 = (centerX + viewHalf + half) * srcScale;
      const rawSy1 = (centerZ + viewHalf + half) * srcScale;
      const sx0 = Math.max(0, rawSx0);
      const sy0 = Math.max(0, rawSy0);
      const sx1 = Math.min(S, rawSx1);
      const sy1 = Math.min(S, rawSy1);
      if (sx1 > sx0 && sy1 > sy0) {
        const rawSpanX = Math.max(0.001, rawSx1 - rawSx0);
        const rawSpanY = Math.max(0.001, rawSy1 - rawSy0);
        const dx0 = ((sx0 - rawSx0) / rawSpanX) * W;
        const dy0 = ((sy0 - rawSy0) / rawSpanY) * H;
        const dw = ((sx1 - sx0) / rawSpanX) * W;
        const dh = ((sy1 - sy0) / rawSpanY) * H;
        ctx.drawImage(_mmStaticCanvas, sx0, sy0, sx1 - sx0, sy1 - sy0, dx0, dy0, dw, dh);
      }
    }

    // Extraction points & 5v5 Bomb Sites (A/B) & Battle Royale Poison Ring + Safe Zone
    if (mode === 'br' && mapData.brRing) {
      const br = mapData.brRing;
      ctx.strokeStyle = '#10ff88';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(toMX(br.cx), toMZ(br.cz), Math.max(4, br.radius * scale), 0, Math.PI * 2);
      ctx.stroke();
      if (br.nextRadius != null && br.state !== 'final') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(toMX(br.nextCx), toMZ(br.nextCz), Math.max(3, br.nextRadius * scale), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (mapData.vehicles && mapData.vehicles.length) {
      for (const v of mapData.vehicles) {
        if (!v || v.hp <= 0) continue;
        const vx = toMX(v.x), vz = toMZ(v.z);
        if (vx < 0 || vx > W || vz < 0 || vz > H) continue;
        ctx.fillStyle = (v.type === 'heli' || v.type === 'jet') ? '#38bdf8' : '#fbbf24';
        ctx.fillRect(vx - 2, vz - 2, 4, 4);
      }
    }
    if (mode === 'extraction') GameRift.drawMap(ctx, toMX, toMZ, scale, false);
    for (const ex of mapData.extractPoints) {
      ctx.fillStyle = extractColor(ex);
      ctx.beginPath();
      ctx.arc(toMX(ex.x), toMZ(ex.z), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (mapData.bombSites) {
      for (const bs of mapData.bombSites) {
        ctx.fillStyle = bs.id === 'A' ? '#ff6b35' : '#ffc42e';
        ctx.beginPath();
        ctx.arc(toMX(bs.x), toMZ(bs.z), 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(bs.id, toMX(bs.x), toMZ(bs.z) + 3);
      }
    }

    // Crates (high value always shown, all shown when scanner active; pulsing crimson ring on active airdrops)
    for (const cr of mapData.crates) {
      if (cr.items.length === 0) continue;
      if (cr.isAirdrop) {
        const ax = toMX(cr.x), az = toMZ(cr.z);
        ctx.strokeStyle = '#ff2a55';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ax, az, 5 + ((performance.now() * 0.006) % 4), 0, Math.PI * 2);
        ctx.stroke();
      }
      if (cr.tier >= 2 || player.scanActive > 0) {
        ctx.fillStyle = cr.tier >= 2 ? '#ffd038' : '#00f0ff';
        ctx.fillRect(toMX(cr.x) - 2, toMZ(cr.z) - 2, 4, 4);
      }
    }

    // Bots (Phantom operator passive: +45% radar detection range!)
    const radarDist = (player.operator && player.operator.id === 'phantom') ? 36 : 24;
    for (const b of bots) {
      if (!b.alive) continue;
      const dist = b.pos.distanceTo(player.pos);
      if (b.team === 'ally' || dist < radarDist || player.scanActive > 0 || b.isBoss) {
        ctx.fillStyle = b.team === 'ally' ? '#38b6ff' : (b.isBoss ? '#ffb800' : '#ff3855');
        ctx.beginPath();
        ctx.arc(toMX(b.pos.x), toMZ(b.pos.z), b.isBoss ? 4.5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Remote Human Players
    if (isMultiplayer) {
      for (const rp of Object.values(remotePlayers)) {
        if (!rp.alive) continue;
        ctx.fillStyle = rp.friendly ? '#00f0ff' : '#ff2a75';
        ctx.beginPath();
        ctx.arc(toMX(rp.pos.x), toMZ(rp.pos.z), 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player tactical waypoint on minimap
    if (mapWaypoint) {
      const wx = toMX(mapWaypoint.x), wy = toMZ(mapWaypoint.z);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(toMX(player.pos.x), toMZ(player.pos.z));
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 交由 ui.js 在小地圖疊繪 callouts 地名／建築標籤（半透明底襯／描邊／簡易防重疊）。
    if (typeof window.GameUIOverlayDrawMinimapLabels === 'function') {
      window.GameUIOverlayDrawMinimapLabels({
        ctx, W, H, mapData, toMX, toMZ,
        playerX: player.pos.x, playerZ: player.pos.z
      });
    }

    // Player arrow
    const px = toMX(player.pos.x);
    const py = toMZ(player.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.yaw);
    const fan = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 34, -Math.PI / 2 - fan, -Math.PI / 2 + fan);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(3.4, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-3.4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (mapOpen) drawTacticalMap();
  }

  function tacticalHalf() {
    return mapData?.mapHalfSize ? mapData.mapHalfSize + 18 : 112;
  }

  function tacticalPin(nx, ny, width) {
    const half = tacticalHalf() / tmapZoom;
    const x = tmapPanX + (nx * 2 - 1) * half;
    const z = tmapPanZ + (ny * 2 - 1) * half;
    let nearest = null, limit = 2 * half * 12 / width;
    for (const ex of mapData.extractPoints) {
      if (Math.abs(ex.x - tmapPanX) > half || Math.abs(ex.z - tmapPanZ) > half) continue;
      const d = Math.hypot(ex.x - x, ex.z - z);
      if (d < limit) { limit = d; nearest = ex; }
    }
    return nearest ? { x: nearest.x, z: nearest.z, extract: nearest } : { x, z };
  }

  function extractLabel(ex) {
    if (ex.closed) return GameRift.exitNote(ex);
    if (ex.exType === 'lever') return window.__leverExtractUnlocked ? '已解锁' : '雷达撤离';
    if (ex.exType !== 'paid') return '免费';
    if (ex.paidDone) return '已支付';
    const cost = ex.cost ?? 5000;
    return ((GameStorage.get().credits || 0) < cost ? '不足 ' : '') + '✦' + cost.toLocaleString();
  }

  function extractColor(ex) {
    if (ex.closed) return '#8794a6';
    if (ex.exType === 'paid' && !ex.paidDone) return '#ffd038';
    if (ex.exType === 'lever' && !window.__leverExtractUnlocked) return '#d59aff';
    return '#36f6b0';
  }

  function drawExtractPoint(ctx, ex, x, y, w, h, labels) {
    if (x < 0 || y < 0 || x > w || y > h) return;
    const color = extractColor(ex);
    const distance = Math.round(Math.hypot(ex.x - player.pos.x, ex.z - player.pos.z));
    const soon = !ex.closed && GameRift.exitNote(ex);
    // 图标已经说明是哪一种撤离点，文字只留价钱、特殊状态和距离
    const kind = extractLabel(ex), plain = !!window.GameTacMap && (kind === '免费' || kind === '雷达撤离');
    const label = [plain ? '' : kind, ex.closed ? '' : soon, distance + 'm'].filter(Boolean).join(' · ');
    ctx.save();
    ctx.font = `bold ${w < 460 ? 11 : 13}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = Math.min(164, Math.ceil(ctx.measureText(label).width) + 14);
    const left = Math.max(4, Math.min(w - width - 4, x - width / 2));
    // 同一側海岸常有兩個相鄰出口，優先上下錯開，不裁掉費用或距離。
    let top = null;
    for (const dy of [-34, 12, -60, 38, -86, 64]) {
      const yy = y + dy;
      if (yy < 3 || yy + 22 > h - 3) continue;
      if (!labels.some(r => left < r.right + 3 && left + width + 3 > r.left && Math.abs(yy - r.top) < 25)) {
        top = yy;
        break;
      }
    }
    top ??= y < 38 ? y + 12 : y - 34;
    labels.push({ left, top, right: left + width });
    // 底框由 index.html 的防重叠层随文字一起画：它挪开文字时，底框才会跟着走
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(label, left + width / 2, top + 16);
    if (window.GameTacMap) { ctx.restore(); GameTacMap.exitMark(ctx, ex.exType, x, y, w < 460 ? 8 : 10, ex.closed); return; }
    ctx.strokeStyle = '#061220';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (ex.exType === 'paid') ctx.rect(x - 6, y - 6, 12, 12);
    else if (ex.exType === 'lever') {
      ctx.moveTo(x, y - 9); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 8, y); ctx.closePath();
    } else ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawTacticalMap() {
    const c = document.getElementById('tactical-map-canvas');
    if (!c || !mapData) return;
    const ctx = c.getContext('2d');
    // 按实际显示大小与屏幕倍率出图，字才不糊；坐标一律用 W 这套逻辑尺寸
    const cssW = Math.round(c.clientWidth) || 520, W = Math.max(400, cssW), H = W;
    const backing = Math.round(cssW * Math.min(2, window.devicePixelRatio || 1));
    if (c.width !== backing || c.height !== backing) { c.width = backing; c.height = backing; }
    c._logW = W;
    ctx.setTransform(backing / W, 0, 0, backing / W, 0, 0);
    ctx.fillStyle = '#040812';
    ctx.fillRect(0, 0, W, H);

    const half = tacticalHalf();
    const viewHalf = half / tmapZoom;
    const scale = W / (viewHalf * 2);
    const toMX = v => (v - tmapPanX + viewHalf) * scale;
    const toMZ = v => (v - tmapPanZ + viewHalf) * scale;

    const tac = mode === 'extraction' && !!window.GameTacMap && GameTacMap.terrain(ctx, currentMapId, toMX, toMZ, scale, W, H, { blocks: false });
    // 没有专属底图的地图仍画简单轮廓
    if (!tac && Array.isArray(mapData.outlinePoly) && mapData.outlinePoly.length >= 3) {
      ctx.save();
      ctx.beginPath();
      mapData.outlinePoly.forEach(([px, pz], i) => {
        if (i === 0) ctx.moveTo(toMX(px), toMZ(pz));
        else ctx.lineTo(toMX(px), toMZ(pz));
      });
      ctx.closePath();
      ctx.fillStyle = '#0d1a30';
      ctx.fill();
      ctx.clip();

      // Tactical Grid strictly inside playable terrain
      const cells = 6;
      const worldStep = (half * 2) / cells;
      ctx.strokeStyle = 'rgba(44, 244, 255, 0.13)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= cells; i++) {
        const wx = -half + i * worldStep;
        const sx = toMX(wx), sy = toMZ(wx);
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke();
      }
      ctx.restore();

      // Glowing Coastline / Cliff Perimeter Border
      ctx.save();
      ctx.beginPath();
      mapData.outlinePoly.forEach(([px, pz], i) => {
        if (i === 0) ctx.moveTo(toMX(px), toMZ(pz));
        else ctx.lineTo(toMX(px), toMZ(pz));
      });
      ctx.closePath();
      ctx.strokeStyle = '#2cf4ff';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = 'rgba(44, 244, 255, 0.65)';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();
    }

    // Label Void / Cliff Cutout Exclusion Chasms
    if (!tac && Array.isArray(mapData.cutouts) && mapData.cutouts.length) {
      ctx.save();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      for (const ct of mapData.cutouts) {
        const cx = toMX((ct.minX + ct.maxX) * 0.5);
        const cy = toMZ((ct.minZ + ct.maxZ) * 0.5);
        ctx.fillText(ct.name || '悬崖禁区', cx, cy);
      }
      ctx.restore();
    }

    // Coordinate Axis Labels (A..F / 1..6)
    const cells = 6;
    const worldStep = (half * 2) / cells;
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = 'rgba(130, 170, 210, 0.55)';
    const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (let i = 0; i < cells; i++) {
      const wx = -half + i * worldStep;
      const sx = toMX(wx), sy = toMZ(wx);
      ctx.fillText(cols[i], Math.max(4, sx + 6), 14);
      ctx.fillText(String(i + 1), 6, Math.max(16, sy + 20));
    }

    // Shape Pill Badge in Top-Right of Tactical Map
    if (mapData.shapeLabel) {
      ctx.save();
      const txt = mapData.shapeLabel;
      ctx.font = 'bold 11px sans-serif';
      const tw = ctx.measureText(txt).width + 16;
      ctx.fillStyle = 'rgba(10, 18, 34, 0.88)';
      ctx.strokeStyle = 'rgba(44, 244, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.fillRect(W - tw - 10, 8, tw, 22);
      ctx.strokeRect(W - tw - 10, 8, tw, 22);
      ctx.fillStyle = '#2cf4ff';
      ctx.textAlign = 'right';
      ctx.fillText(txt, W - 18, 23);
      ctx.restore();
    }

    // Walls & Buildings (skip cutout exclusion zones)
    ctx.fillStyle = tac ? 'rgba(214, 234, 242, 0.24)' : 'rgba(44, 244, 255, 0.24)';
    ctx.strokeStyle = tac ? 'rgba(6, 14, 20, 0.45)' : 'rgba(44, 244, 255, 0.45)';
    ctx.lineWidth = tac ? 0.6 : 1;
    for (const col of mapData.colliders) {
      if (col.isCutout) continue;
      const x = toMX(col.minX);
      const y = toMZ(col.minZ);
      const w = (col.maxX - col.minX) * scale;
      const h = (col.maxZ - col.minZ) * scale;
      if (w < W * 0.9 && h < H * 0.9) {
        const least = tac ? 1.2 : 3;
        ctx.fillRect(x, y, Math.max(least, w), Math.max(least, h));
        ctx.strokeRect(x, y, Math.max(least, w), Math.max(least, h));
      }
    }

    // Crates
    for (const cr of mapData.crates) {
      if (cr.items.length === 0 || ((tac || mode === 'br') && cr.tier < 2 && tmapZoom < 1.8)) continue; // 全图只标好箱子，放大后才显示普通箱
      const x = toMX(cr.x), y = toMZ(cr.z);
      ctx.fillStyle = cr.tier >= 2 ? '#ffd038' : 'rgba(0, 240, 255, 0.55)';
      const sz = (cr.tier >= 2 ? 7 : 4.5) * (tac ? 0.75 : mode === 'br' ? 0.6 : 1);
      ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    }

    // 各区域：图标加短名
    if (window.GameTacMap && mapData.poiZones && mapData.poiZones.length) {
      const crowded = W < 460;
      GameTacMap.places(ctx, currentMapId, mapData.poiZones, toMX, toMZ, W, H, { r: crowded ? 9 : 13, font: crowded ? 10 : 12.5, ranked: !tac });
    } else if (mapData.poiZones && mapData.poiZones.length) {
      for (const pz of mapData.poiZones) {
        const px = toMX(pz.x), py = toMZ(pz.z);
        const rad = Math.max(18, 72 * scale);
        ctx.save();
        ctx.strokeStyle = pz.color || '#2cf4ff';
        ctx.globalAlpha = 0.28;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = pz.color || '#e2e8f0';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pz.name, px, py - rad + 12);
        ctx.restore();
      }
    }

    // 1v1 Duel Shrinking Forcefield Ring
    if (mode === 'duel' && typeof duelRingRadius === 'number') {
      ctx.strokeStyle = 'rgba(255, 45, 85, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(toMX(0), toMZ(0), duelRingRadius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Battle Royale Multi-Phase Poison Ring, Next Safe Zone & Cyberpunk Vehicles
    if (mode === 'br' && mapData.brRing) {
      const br = mapData.brRing;
      ctx.save();
      ctx.strokeStyle = '#10ff88';
      ctx.lineWidth = 2.8;
      ctx.shadowColor = 'rgba(16, 255, 136, 0.78)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(toMX(br.cx), toMZ(br.cz), Math.max(6, br.radius * scale), 0, Math.PI * 2);
      ctx.stroke();
      if (br.nextRadius != null && br.state !== 'final') {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(toMX(br.nextCx), toMZ(br.nextCz), Math.max(4, br.nextRadius * scale), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#10ff88';
      ctx.beginPath();
      ctx.arc(toMX(br.cx), toMZ(br.cz), 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (mapData.vehicles && mapData.vehicles.length) {
      for (const v of mapData.vehicles) {
        if (!v || v.hp <= 0) continue;
        const vx = toMX(v.x), vz = toMZ(v.z);
        ctx.save();
        ctx.fillStyle = (v.type === 'heli' || v.type === 'jet') ? '#38bdf8' : '#fbbf24';
        ctx.fillRect(vx - 3, vz - 3, 6, 6);
        ctx.restore();
      }
    }

    if (mode === 'extraction') GameRift.drawMap(ctx, toMX, toMZ, scale, true);

    // Rift Portals (Extraction)
    if (mapData.portals && mapData.portals.length) {
      for (const pt of mapData.portals) {
        const x = toMX(pt.x), y = toMZ(pt.z);
        if (tac) { GameTacMap.icon(ctx, 'gate', x, y, 15, '#d8a6ff', 2.6); continue; }
        ctx.strokeStyle = '#c070ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e0b3ff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('传送门', x, y - 11);
      }
    }

    // 5v5 Bomb Sites
    if (mapData.bombSites) {
      for (const bs of mapData.bombSites) {
        const x = toMX(bs.x), y = toMZ(bs.z);
        ctx.fillStyle = bs.id === 'A' ? '#ff6b35' : '#ffc42e';
        ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(bs.id, x, y + 4.5);
      }
    }

    // 4v4 Center Star Core
    if (mode === 'arena') {
      const cx = toMX(0), cy = toMZ(0);
      ctx.strokeStyle = '#ffd038';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd038';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★星穹核心', cx, cy - 13);
    }

    // Keep extraction labels above loot icons, while player markers remain visible.
    const exitLabels = [];
    for (const ex of mapData.extractPoints) {
      drawExtractPoint(ctx, ex, toMX(ex.x), toMZ(ex.z), W, H, exitLabels);
    }

    // Bots & Bosses
    const radarDist = (player.operator && player.operator.id === 'phantom') ? 45 : 30;
    for (const b of bots) {
      if (!b.alive) continue;
      const dist = b.pos.distanceTo(player.pos);
      if (b.team === 'ally' || dist < radarDist || player.scanActive > 0 || b.isBoss) {
        const x = toMX(b.pos.x), y = toMZ(b.pos.z);
        ctx.fillStyle = b.team === 'ally' ? '#38b6ff' : (b.isBoss ? '#ffb800' : '#ff3855');
        ctx.beginPath(); ctx.arc(x, y, b.isBoss ? 7 : 5, 0, Math.PI * 2); ctx.fill();
        if (b.isBoss) {
          ctx.fillStyle = '#ffd038';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('👑 BOSS', x, y - 10);
        }
      }
    }

    // Remote Players
    if (isMultiplayer) {
      for (const rp of Object.values(remotePlayers)) {
        if (!rp.alive) continue;
        const x = toMX(rp.pos.x), y = toMZ(rp.pos.z);
        ctx.fillStyle = rp.friendly ? '#00f0ff' : '#ff2a75';
        ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(rp.name || '玩家', x, y - 9);
      }
    }

    // 手机 HUD 只放合约缩写，完整说明写在地图标题下
    const sub = document.getElementById('tmap-subtitle'), ct = mode === 'extraction' && activeContract;
    if (sub) sub.textContent = ct
      ? (ct.done ? '✅ 合约已全部完成，快去撤离' : `📋 ${ct.title} · 目前 ${ct.type === 'value' ? '✦' + Math.round(ct.progress).toLocaleString() : ct.progress} / ${ct.type === 'value' ? '✦' + ct.target.toLocaleString() : ct.target} · 奖励 ✦${ct.reward.toLocaleString()}`)
      : '';
    // Tactical Waypoint & Navigation Line
    const wpInfo = document.getElementById('tmap-waypoint-info');
    const canMarkRadar = mapWaypoint?.extract?.exType === 'lever' && !window.__leverExtractUnlocked &&
      mapData.terminals.some(t => t.type === 'radar' && !t.used);
    document.getElementById('btn-tmap-radar')?.classList.toggle('hidden', !canMarkRadar);
    if (mapWaypoint) {
      const wx = toMX(mapWaypoint.x), wy = toMZ(mapWaypoint.z);
      const px = toMX(player.pos.x), py = toMZ(player.pos.z);
      const distM = Math.round(Math.hypot(mapWaypoint.x - player.pos.x, mapWaypoint.z - player.pos.z));
      const pinLabel = mapWaypoint.extract ? extractLabel(mapWaypoint.extract) : mapWaypoint.returnTo ? '雷达终端' : '标点';
      if (wpInfo) wpInfo.textContent = `📍 ${pinLabel} · ${distM}m`;
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(wx, wy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(wx, wy, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath(); ctx.arc(wx, wy, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      if (!mapWaypoint.extract) ctx.fillText(`📍 ${distM}m`, wx, wy - 13);
    } else if (wpInfo) {
      wpInfo.textContent = '';
    }

    // Player Position + View Cone
    const px = toMX(player.pos.x), py = toMZ(player.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 38, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.textAlign = 'left';
  }

  const rangeNames = { flick: '极速拉枪', track: '移动跟枪', sniper: '远距狙击' };
  function rangeBest(type) {
    return (GameStorage.get().rangeRecords || {})[type] || null;
  }

  // 幽灵对手：与最佳纪录在同一时间点的击倒数相比
  function ghostDeltaText() {
    const { timeLeft, hits, ghost } = rangeChallenge;
    if (!ghost) return '';
    const elapsed = 30 - timeLeft;
    const diff = hits - (ghost.times || []).filter(t => t <= elapsed).length;
    return diff > 0 ? ` · 领先+${diff}` : (diff < 0 ? ` · 落后${diff}` : ' · 持平');
  }

  function showRecordBanner(title, detail) {
    const el = document.createElement('div');
    el.textContent = `${title} ${detail}`;
    el.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:60;pointer-events:none;white-space:nowrap;padding:8px 22px;border-radius:12px;border:1px solid #ffd038;background:rgba(10,14,24,.88);color:#ffd038;font-weight:800;font-size:16px;box-shadow:0 0 18px rgba(255,208,56,.45);';
    (document.getElementById('hud-screen') || document.body).appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function rangeStatus() {
    const { type, timeLeft, hits, headshots } = rangeChallenge;
    const summary = `${rangeNames[type]} · ${timeLeft.toFixed(1)}s · ${hits} 击倒${ghostDeltaText()}`;
    return isMobileTouchUI() ? summary : summary + `（爆头 ${headshots}）`;
  }

  function clearRangeTargets() {
    for (const bot of bots) {
      scene.remove(bot.mesh);
      disposeTransientObject(bot.mesh);
    }
    bots = [];
    delete _hudCache.rng;
    const bar = document.getElementById('range-challenge-bar');
    bar.classList.toggle('in-challenge', rangeChallenge.active);
    bar.scrollLeft = 0;
  }

  function startRangeChallenge(type) {
    if (mode !== 'range' || !running || paused || mapOpen || rangeChallenge.active || !Object.hasOwn(rangeNames, type)) return;
    rangeChallenge = { active: true, type, timeLeft: 30, hits: 0, headshots: 0, shots: 0, times: [], ghost: rangeBest(type) };
    clearRangeTargets();
    const configs = {
      flick: [
        { x: -8, z: -4, name: '拉枪靶-1', hp: 50, moving: false },
        { x: 0, z: -14, name: '拉枪靶-2', hp: 50, moving: false },
        { x: 9, z: -8, name: '拉枪靶-3', hp: 50, moving: false }
      ],
      track: [
        { x: -4, z: -6, name: '高速移动靶-1', hp: 110, moving: true, amp: 10, speed: 2.3, phase: 0 },
        { x: 4, z: -18, name: '高速移动靶-2', hp: 120, moving: true, amp: 11, speed: 2.0, phase: 1.5 },
        { x: 0, z: -30, name: '高速移动靶-3', hp: 130, moving: true, amp: 12, speed: 1.8, phase: 3.1 }
      ],
      sniper: [
        { x: -7, z: -34, name: '50m 狙击靶', hp: 80, moving: false },
        { x: 6, z: -44, name: '60m 狙击靶', hp: 80, moving: true, amp: 6, speed: 1.1, phase: 0.7 },
        { x: 0, z: -54, name: '70m 远距靶', hp: 80, moving: false }
      ]
    }[type];
    (configs || []).forEach(t => {
      const bot = createBot('enemy', false, t.name, t.x, t.z, {
        armorId: 'armor_lv1', weaponId: 'm4a1', skinId: 'default', mods: {}, hpOverride: t.hp, tagText: t.name
      });
      bot.isTargetDummy = true;
      bot.moving = !!t.moving;
      bot.moveAmp = t.amp || 0;
      bot.moveSpeed = t.speed || 1;
      bot.movePhase = t.phase || 0;
    });
    GameAudio.scan();
    rangeChallenge.lastTick = performance.now();
    document.getElementById('range-challenge-status').textContent = rangeStatus();
  }

  // 靶场奖励看击倒、爆头和命中率，单次与每日都有上限；辅助瞄准开着不发
  const RANGE_DAILY_CAP = 3000, RANGE_RUN_CAP = 1200;
  function rangeReward(score, hs, acc) {
    const save = GameStorage.get(), day = new Date().toLocaleDateString('sv');
    if (!save.rangeDaily || save.rangeDaily.day !== day) save.rangeDaily = { day, got: 0 };
    const d = save.rangeDaily;
    if (!score) return { give: 0, got: d.got, why: '没有击倒，不发断层币' };
    if (aimAssistOn()) return { give: 0, got: d.got, why: '开着辅助瞄准，不发断层币' };
    const give = Math.max(0, Math.min(RANGE_RUN_CAP, RANGE_DAILY_CAP - d.got, Math.round((score * 40 + hs * 25) * (0.25 + 0.75 * acc))));
    d.got += give;
    return { give, got: d.got, why: '今日奖励已领满' };
  }

  function finishRangeChallenge(cancelled = false) {
    if (!running || paused || mode !== 'range' || !rangeChallenge.active) return;
    rangeChallenge.active = false;
    clearRangeTargets();
    spawnBots();
    const stEl = document.getElementById('range-challenge-status');
    if (cancelled) {
      stEl.textContent = '🎯 靶场';
      showToast('已回到自由训练，本次挑战不结算。', true);
      return;
    }
    const score = rangeChallenge.hits;
    const hs = rangeChallenge.headshots;
    const grade = score >= 28 ? 'S' : (score >= 18 ? 'A' : (score >= 10 ? 'B' : 'C'));
    const save = GameStorage.get();
    const acc = Math.min(1, (rangeChallenge.landed || 0) / Math.max(1, rangeChallenge.shots));
    const pay = rangeReward(score, hs, acc);
    save.credits += pay.give;
    const { type, times } = rangeChallenge;
    const best = rangeBest(type);
    const isRecord = score > 0 && (!best || score > best.score || (score === best.score && hs > best.hs));
    if (isRecord) {
      save.rangeRecords = Object.assign({}, save.rangeRecords, { [type]: { score, hs, times: times.slice() } });
    }
    GameStorage.save();
    GameAudio.extractSuccess();
    const bestScore = isRecord ? score : (best ? best.score : 0);
    stEl.textContent = `${grade} · ${score} 击倒 · 最佳 ${bestScore}`;
    if (isRecord) showRecordBanner(best ? '🏅 破纪录！' : '🏅 首次纪录！', `${rangeNames[type]} ${score} 击倒`);
    showToast(`🏆 ${grade} 级 · ${score} 击倒 · 命中率 ${Math.round(acc * 100)}% · ${pay.give ? `+${pay.give.toLocaleString()} 断层币` : pay.why}（今日 ${pay.got.toLocaleString()}/${RANGE_DAILY_CAP.toLocaleString()}）`, true);
  }

  return {
    start,
    startTutorial,
    startRangeChallenge,
    stopToLobby,
    leaveTerms,
    leaveRaid,
    noviceRaidsLeft,
    resume,
    closeInventory,
    getMode: () => mode,
    getMapId: () => currentMapId,
    getLastMatchMeta: () => ({ ...lastMatchMeta }),
    getActiveHallInfo: () => (running && mode === 'hall' ? { roomId: activeHallRoomId, hallData: currentHallData } : null),
    refreshHallShowcase: newHallData => {
      if (!running || mode !== 'hall' || !newHallData) return;
      const keepPos = player.pos.clone();
      const keepYaw = player.yaw;
      const keepPitch = player.pitch;
      const netRoom = (isMultiplayer && window.GameNet && GameNet.getRoom) ? GameNet.getRoom() : null;
      const mpJoin = netRoom ? {
        room: { ...netRoom, hallData: newHallData },
        yourId: GameNet.getSelfId ? GameNet.getSelfId() : null,
        yourSquadId: GameNet.getSelfSquadId ? GameNet.getSelfSquadId() : 1,
        yourTeam: GameNet.getSelfTeam ? GameNet.getSelfTeam() : 'squad_1',
        peers: Object.values(remotePlayers).map(r => ({
          id: r.id, name: r.name, squadId: r.squadId, team: r.team,
          walkerId: r.walkerId, opSkinId: r.opSkinId,
          weaponId: r.weaponId, skinId: r.skinId, knifeId: r.knifeId,
          helmetId: r.helmetId, armorId: r.armorId, backpackId: r.backpackId,
          x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.targetYaw, hp: r.hp, alive: true
        }))
      } : null;
      start('hall', mpJoin, 'collection_hall', { hallData: newHallData });
      player.pos.copy(keepPos);
      player.yaw = keepYaw;
      player.pitch = keepPitch;
    },
    setCursorFree: val => {
      cursorFree = !!val;
      if (cursorFree) {
        mouseDown = false;
        exitLock();
      }
    },
    isMobileMode: () => mobileMode,
    setMobileMode,
    getWeightInfo,
    getRaidRigGrid: () => rigGrid,
    cleanupEmptyDroppedCrates,
    getRaidLoadout() {
      const save = (window.GameStorage && GameStorage.get) ? GameStorage.get() : {};
      const opId = (player.operator && player.operator.id) || save.equippedOperator || 'phantom';
      const opSkin = (save.operatorSkinsByWalker && save.operatorSkinsByWalker[opId]) || save.equippedOperatorSkin || 'op_default';
      return {
        operatorId: opId,
        operatorSkinId: opSkin,
        hp: Math.round(player.hp || 0),
        maxHp: Math.round(player.maxHp || 100),
        armor: Math.round(player.armor || 0),
        maxArmor: Math.round(player.maxArmor || 0),
        headDr: player.headDr || 0,
        dr: player.dr || 0,
        helmetId: player.helmetCfg ? player.helmetCfg.id : '',
        armorId: player.armorCfg ? player.armorCfg.id : '',
        weaponId: player.weaponId || '',
        weaponSkinId: player.activeSkinId || 'default',
        backpackId: player.backpackCfg ? player.backpackCfg.id : '',
        rigId: player.rigCfg ? player.rigCfg.id : '',
        magId: player.magId,
        weaponMods: { ...player.weaponMods },
        ammoId: player.ammoCfg ? player.ammoCfg.id : '',
        slotCarried: { ...(raidLedger.slotCarried || {}) },
        modCarried: { ...(raidLedger.modCarried || {}) }
      };
    },
    // slotType：helmet／armor／backpack／rig／weapon／magazine／attachment（extra.attSlot）／ammo（extra.ammoCount）
    equipRaidGear(slotType, itemId, extra = null) {
      if (!itemId) return false;
      if (slotType === 'attachment') return equipRaidAttachment(itemId, extra);
      if (slotType === 'magazine') return equipRaidMagazine(itemId, extra);
      if (slotType === 'ammo') return loadRaidAmmo(itemId, extra);
      const getGearScore = (type, id) => {
        if (!id) return -1;
        if (type === 'helmet' && GameData.HELMETS[id]) return (GameData.HELMETS[id].lv || 1) * 100000 + (GameData.HELMETS[id].price || 0);
        if (type === 'armor' && GameData.ARMORS[id]) return (GameData.ARMORS[id].lv || 1) * 100000 + (GameData.ARMORS[id].price || 0);
        if (type === 'backpack' && GameData.BACKPACKS[id]) {
          const b = GameData.BACKPACKS[id];
          return (b.cols * b.rows) * 100000 + (b.price || 0);
        }
        if (type === 'rig' && GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[id]) {
          const r = GameData.TACTICAL_RIGS[id];
          return (r.cols * r.rows) * 100000 + (r.price || 0);
        }
        if (type === 'weapon' && GameData.WEAPONS[id]) {
          const w = GameData.WEAPONS[id];
          return (w.price || 0) + (w.damage || 0) * (w.rpm || 600) * 0.1;
        }
        return -1;
      };
      const curId = slotType === 'helmet' ? (player.helmetCfg && player.helmetCfg.id)
        : (slotType === 'armor' ? (player.armorCfg && player.armorCfg.id)
        : (slotType === 'backpack' ? (player.backpackCfg && player.backpackCfg.id)
        : (slotType === 'rig' ? (player.rigCfg && player.rigCfg.id)
        : (slotType === 'weapon' ? player.weaponId : ''))));
      const myScore = getGearScore(slotType, curId);
      const hisScore = getGearScore(slotType, itemId);
      if (hisScore < 0) return false;
      const incomingCarried = !!(extra && extra.carried);
      const forceEquip = !!(extra && extra.forceEquip);

      // Bot loot smart-click only: worse/equal gear goes into backpack instead of replacing better worn gear.
      // Manual drag onto self slot (forceEquip=true) ALWAYS respects the player's explicit choice!
      if (!forceEquip && curId && hisScore <= myScore) {
        const hisItem = makeRaidGearItem(slotType, itemId, extra || {});
        if (!hisItem) return false;
        if (incomingCarried) hisItem.carried = true;   // 自帶裝備退回背包時保留標記，單人撤離不誤送隔離倉
        else if (extra && extra.fromRoom) hisItem.fromRoom = true;
        if (slotType === 'weapon' && extra && extra.modCarried) hisItem.modCarried = { ...extra.modCarried };
        const dest = storeInBagOrDrop(hisItem);
        showToast(dest === 'dropped'
          ? `📦 ${hisItem.name} 品质低于当前装备且背包已满，已丢在地上！`
          : `🎒 ${hisItem.name} 品质低于当前装备，已自动收入背包！`);
        return true;
      }

      // Equip incoming gear & safely stow old gear into backpack (or drop on ground if full!)
      if (!raidLedger.slotCarried) raidLedger.slotCarried = {};
      const oldCarried = !!raidLedger.slotCarried[slotType];
      const oldItem = curId ? makeRaidGearItem(slotType, curId, { skinId: player.activeSkinId, mods: player.weaponMods }) : null;
      if (oldItem && slotType === 'weapon') oldItem.modCarried = { ...(raidLedger.modCarried || {}) };
      const oldRoom = !!(raidLedger.slotRoom ||= {})[slotType];
      raidLedger.slotRoom[slotType] = !!(extra && extra.fromRoom);

      if (slotType === 'helmet' && GameData.HELMETS[itemId]) {
        const oldShield = player.helmetCfg ? player.helmetCfg.shield : 0;
        const h = GameData.HELMETS[itemId];
        player.helmetCfg = h;
        player.headDr = h.headDr;
        player.maxArmor = Math.max(0, player.maxArmor - oldShield + h.shield);
        player.armor = Math.min(player.maxArmor, player.armor + h.shield);
        raidLedger.slotCarried.helmet = incomingCarried;
        const dest = stowGear(oldItem, false, oldCarried, oldRoom);
        rebuildPlayer3pMesh();
        showToast(dest === 'dropped'
          ? `⛑️ 已换上 ${h.name}（原 ${oldItem.name} 背包已满，已丢地上）`
          : (oldItem ? `⛑️ 已换上 ${h.name}（原 ${oldItem.name} 已放入背包）` : `⛑️ 已穿戴：${h.name}`));
        return true;
      }
      if (slotType === 'armor' && GameData.ARMORS[itemId]) {
        const oldShield = player.armorCfg ? player.armorCfg.shield : 0;
        const a = GameData.ARMORS[itemId];
        player.armorCfg = a;
        player.dr = Math.min(0.75, a.dr + (player.operator && player.operator.id === 'bastion' ? 0.08 : 0));
        player.maxArmor = Math.max(0, player.maxArmor - oldShield + a.shield);
        player.armor = Math.min(player.maxArmor, player.armor + a.shield);
        raidLedger.slotCarried.armor = incomingCarried;
        const dest = stowGear(oldItem, false, oldCarried, oldRoom);
        rebuildPlayer3pMesh();
        showToast(dest === 'dropped'
          ? `🛡️ 已换上 ${a.name}（原 ${oldItem.name} 背包已满，已丢地上）`
          : (oldItem ? `🛡️ 已换上 ${a.name}（原 ${oldItem.name} 已放入背包）` : `🛡️ 已穿戴：${a.name}`));
        return true;
      }
      if (slotType === 'rig' && GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[itemId]) {
        const rg = GameData.TACTICAL_RIGS[itemId];
        const prevItems = (rigGrid && Array.isArray(rigGrid.items)) ? rigGrid.items.slice() : [];
        player.rigCfg = rg;
        rigGrid.cols = rg.cols;
        rigGrid.rows = rg.rows;
        rigGrid.rigId = rg.id;
        rigGrid.pockets = Array.isArray(rg.pockets) ? rg.pockets.slice() : [{ cols: rg.cols, rows: rg.rows }];
        rigGrid.items = [];
        let spilled = 0;
        prevItems.forEach(it => {
          if (!tryPlaceInGrid(rigGrid, it)) {
            if (!tryPlaceInGrid(bagGrid, it)) {
              this.dropItemToWorld(it);
              spilled++;
            }
          }
        });
        raidLedger.slotCarried.rig = incomingCarried;
        const dest = stowGear(oldItem, false, oldCarried, oldRoom);
        showToast(spilled > 0
          ? `🦺 已换上 ${rg.name}（${spilled} 件溢出物品已转至地面）`
          : (dest === 'dropped'
            ? `🦺 已换上 ${rg.name}（原 ${oldItem.name} 背包已满，已丢地上）`
            : (oldItem ? `🦺 已换上 ${rg.name}（原 ${oldItem.name} 已放入背包）` : `🦺 已穿戴：${rg.name}`)));
        return true;
      }
      if (slotType === 'weapon' && GameData.WEAPONS[itemId]) {
        cancelReload();
        player.weaponId = itemId;
        applyWeaponMods(itemId, (extra && extra.mods) || GameData.emptyMods());
        const wCfg = player.weaponCfg;
        if (mode !== 'extraction') {
          player.mag = wCfg.magSize;
          player.reserve = wCfg.reserve;
        } else if (!raidLedger.infAmmo) {
          // 換槍沿用身上子彈；只有彈盡援絕時，首次撿到的槍才附一匣 Lv1 制式彈
          if (player.mag + player.reserve <= 0 && !raidLedger.gunsWithAmmo.has(itemId)) {
            player.ammoCfg = GameData.AMMO_TIERS.ammo_lv1;
            player.mag = wCfg.magSize;
            raidLedger.carriedRounds = 0;
          } else {
            const rounds = player.mag + player.reserve;
            raidLedger.carriedRounds = Math.min(raidLedger.carriedRounds || 0, Math.max(0, rounds));
            player.mag = Math.min(wCfg.magSize, rounds);
            player.reserve = rounds - player.mag;
          }
        }
        raidLedger.gunsWithAmmo.add(itemId);
        raidLedger.slotCarried.weapon = incomingCarried;
        raidLedger.modCarried = buildModCarried(player.weaponMods, incomingCarried, extra && extra.modCarried);
        raidLedger.modRoom = {};
        player.activeSkinId = (extra && extra.skinId && GameData.SKINS[extra.skinId]) ? extra.skinId : 'default';
        player.slot = 1;
        remountGunMesh();
        if (katanaMesh) katanaMesh.visible = false;
        document.getElementById('slot-ind-1').classList.add('active');
        document.getElementById('slot-ind-2').classList.remove('active');
        const dest = stowGear(oldItem, false, oldCarried, oldRoom);
        settleRounds();
        updateHudStatic();
        rebuildPlayer3pMesh();
        showToast(dest === 'dropped'
          ? `🔫 已换上 ${wCfg.name}（原 ${oldItem.name} 背包已满，已丢地上）`
          : (oldItem ? `🔫 已换上 ${wCfg.name}（原 ${oldItem.name} 已放入背包）` : `🔫 已拾取武器：${wCfg.name}`));
        return true;
      }
      if (slotType === 'backpack' && GameData.BACKPACKS[itemId]) {
        const b = GameData.BACKPACKS[itemId];
        const prevItems = bagGrid.items.slice();
        player.backpackCfg = b;
        bagGrid.cols = b.cols;
        bagGrid.rows = b.rows;
        bagGrid.items = [];
        let spilled = 0;
        prevItems.forEach(it => {
          if (!tryPlaceInGrid(bagGrid, it)) {
            this.dropItemToWorld(it);
            spilled++;
          }
        });
        const szEl = document.getElementById('inv-bag-size');
        if (szEl) szEl.textContent = `${b.cols}×${b.rows}`;
        raidLedger.slotCarried.backpack = incomingCarried;
        const dest = stowGear(oldItem, false, oldCarried, oldRoom);
        rebuildPlayer3pMesh();
        showToast(spilled > 0
          ? `🎒 已换装 ${b.name}（新背包较小，${spilled} 件物品已落到地面）`
          : (dest === 'dropped'
            ? `🎒 已换装 ${b.name}（原 ${oldItem.name} 背包已满，已丢地上）`
            : (oldItem ? `🎒 已换装 ${b.name}（原 ${oldItem.name} 已放入背包）` : `🎒 已换装背包：${b.name}`)));
        return true;
      }
      return false;
    },
    // 配件以 slotType='attachment' + extra.attSlot（或 'attachment:muzzle'）指定槽位；extra 可選傳 { targetGrid, gx, gy, w, h, rotated }
    unequipRaidGear(slotType, dropToGround = false, extra = null) {
      if (String(slotType).startsWith('attachment')) {
        const slot = (extra && extra.attSlot) || slotType.split(':')[1];
        if (!player.weaponId || !GameData.getAttachment(slot, player.weaponMods[slot])) return false;
        showToast(`🔧 已拆下配件${destNote(mountPart(slot, 'none', dropToGround, false))}`);
        return true;
      }
      if (slotType === 'magazine') {
        if (!player.magId) return false;
        showToast(`📦 已卸下弹匣${destNote(swapMagazine('', dropToGround, false))}`);
        return true;
      }
      const curId = slotType === 'helmet' ? (player.helmetCfg && player.helmetCfg.id)
        : (slotType === 'armor' ? (player.armorCfg && player.armorCfg.id)
        : (slotType === 'backpack' ? (player.backpackCfg && player.backpackCfg.id)
        : (slotType === 'rig' ? (player.rigCfg && player.rigCfg.id)
        : (slotType === 'weapon' ? player.weaponId : ''))));
      if (!curId) return false;
      if (!raidLedger.slotCarried) raidLedger.slotCarried = {};
      const wasCarried = !!raidLedger.slotCarried[slotType];
      const item = makeRaidGearItem(slotType, curId, { skinId: player.activeSkinId, mods: player.weaponMods });
      if (!item) return false;
      if (wasCarried) item.carried = true;
      else if ((raidLedger.slotRoom || {})[slotType]) item.fromRoom = true;
      if (raidLedger.slotRoom) raidLedger.slotRoom[slotType] = false;
      if (slotType === 'weapon') item.modCarried = { ...(raidLedger.modCarried || {}) };

      if (slotType === 'helmet') {
        const oldShield = player.helmetCfg ? player.helmetCfg.shield : 0;
        player.helmetCfg = null;
        player.headDr = 0;
        player.maxArmor = Math.max(0, player.maxArmor - oldShield);
        player.armor = Math.min(player.armor, player.maxArmor);
        raidLedger.slotCarried.helmet = false;
      } else if (slotType === 'armor') {
        const oldShield = player.armorCfg ? player.armorCfg.shield : 0;
        player.armorCfg = null;
        player.dr = player.operator && player.operator.id === 'bastion' ? 0.08 : 0;
        player.maxArmor = Math.max(0, player.maxArmor - oldShield);
        player.armor = Math.min(player.armor, player.maxArmor);
        raidLedger.slotCarried.armor = false;
      } else if (slotType === 'rig') {
        const prevRigItems = (rigGrid && Array.isArray(rigGrid.items)) ? rigGrid.items.slice() : [];
        if (!dropToGround && prevRigItems.length > 0) {
          // 試排：看背包能否全部容納胸掛內物品；若容不下則不硬脫避免吞物
          const testBag = { cols: bagGrid.cols, rows: bagGrid.rows, items: bagGrid.items.map(x => ({ ...x })) };
          const allFit = prevRigItems.every(it => tryPlaceInGrid(testBag, it));
          if (!allFit) return showToast('⚠️ 胸挂内仍有物品且背包空间不足，请先清空胸挂再卸下'), false;
          prevRigItems.forEach(it => tryPlaceInGrid(bagGrid, it));
        } else if (dropToGround && prevRigItems.length > 0) {
          prevRigItems.forEach(it => this.dropItemToWorld(it));
        }
        player.rigCfg = null;
        raidLedger.slotCarried.rig = false;
        rigGrid.cols = 0; rigGrid.rows = 0; rigGrid.rigId = ''; rigGrid.pockets = []; rigGrid.items = [];
      } else if (slotType === 'weapon') {
        cancelReload();
        player.weaponId = '';
        player.weaponCfg = null;
        raidLedger.slotCarried.weapon = false;
        raidLedger.modCarried = {};
        if (mode === 'extraction') settleRounds(); // 槍內子彈退回彈掛
        else player.mag = player.reserve = 0;
        if (gunMesh) gunMesh.visible = false;
        player.slot = 2;
        if (katanaMesh) katanaMesh.visible = true;
        const s1 = document.getElementById('slot-ind-1');
        const s2 = document.getElementById('slot-ind-2');
        if (s1) s1.classList.remove('active');
        if (s2) s2.classList.add('active');
        updateHudStatic();
      } else if (slotType === 'backpack') {
        // 無背包只剩 2×2 口袋（與入場一致）；內容物放不下就不給脫（除非直接拖到地面丟棄且確認不吞物）
        const bySize = bagGrid.items.slice().sort((a, b) => b.w * b.h - a.w * a.h);
        const pocket = GameData.packGrid(bySize, 2, 2);
        if (pocket.overflow.length) {
          if (!dropToGround) return showToast('⚠️ 背包内还有物品，口袋只有 2×2，请先清空再卸下'), false;
          pocket.overflow.forEach(ov => this.dropItemToWorld(ov));
        }
        player.backpackCfg = null;
        raidLedger.slotCarried.backpack = false;
        bagGrid.cols = 2;
        bagGrid.rows = 2;
        bagGrid.items = pocket.placed;
        const szEl = document.getElementById('inv-bag-size');
        if (szEl) szEl.textContent = '2×2';
      } else {
        return false;
      }

      // 若玩家直接將裝備拖放到指定格位（背包／箱子），優先精準放入該座標
      let placedExact = false;
      if (!dropToGround && extra && extra.targetGridRef && Number.isInteger(extra.gx) && Number.isInteger(extra.gy)) {
        const tg = extra.targetGridRef;
        const tw = Math.max(1, Number(extra.w) || item.w || 1);
        const th = Math.max(1, Number(extra.h) || item.h || 1);
        const inBounds = extra.gx >= 0 && extra.gy >= 0 && extra.gx + tw <= tg.cols && extra.gy + th <= tg.rows;
        const overlaps = inBounds && (tg.items || []).some(ex => ex && extra.gx < (ex.gx || 0) + (ex.w || 1) && extra.gx + tw > (ex.gx || 0) && extra.gy < (ex.gy || 0) + (ex.h || 1) && extra.gy + th > (ex.gy || 0));
        if (inBounds && !overlaps) {
          tg.items.push({ ...item, gx: extra.gx, gy: extra.gy, w: tw, h: th, rotated: !!extra.rotated, searched: true });
          placedExact = true;
          showToast(`🎒 已卸下 ${item.name}`);
        }
      }
      if (!placedExact) {
        if (dropToGround || !tryPlaceInGrid(bagGrid, item)) {
          this.dropItemToWorld(item);
          showToast(dropToGround
            ? `🗑️ 已将 ${item.name} 丢弃到地面`
            : `📦 背包已满，卸下的 ${item.name} 已自动丢弃到地面`);
        } else {
          showToast(`🎒 已卸下 ${item.name} 并放入背包`);
        }
      }
      rebuildPlayer3pMesh();
      return true;
    },
    dropItemToWorld(item) {
      if (!scene || !mapData || !item) return;
      removeItemFromGrids(item);
      const dropCopy = {
        ...item,
        uid: item.uid || ('drp_' + Date.now().toString(36).slice(-4) + '_' + Math.random().toString(36).slice(2, 8)),
        gx: 0,
        gy: 0,
        searched: true
      };
      if (dropCopy._rigPreloaded) {
        const preCnt = Math.max(0, Math.floor(Number(dropCopy.gearType === 'magazine' ? (dropCopy.rounds ?? dropCopy.loadedRounds) : (dropCopy.ammoCount ?? dropCopy.ammoAmt)) || 0));
        if (preCnt > 0 && !raidLedger.infAmmo) {
          const deduct = Math.min(player.reserve, preCnt);
          player.reserve -= deduct;
          raidLedger.rigEntryRounds = Math.max(0, (raidLedger.rigEntryRounds || 0) - deduct);
          raidLedger.carriedRounds = Math.min(raidLedger.carriedRounds || 0, Math.max(0, player.mag + player.reserve));
          updateHudStatic();
        }
        delete dropCopy._rigPreloaded;
      }
      const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      const mesh = GameModels.createDroppedItemModel(dropCopy);
      const dropFloorY = Math.max(0, (player.pos ? player.pos.y : 1.7) - 1.7);
      mesh.position.copy(player.pos);
      mesh.position.y = Math.max(dropFloorY + 0.35, player.pos.y - 0.45);
      const startX = mesh.position.x, startZ = mesh.position.z;
      scene.add(mesh);
      const dropCrate = {
        id: 'drop_' + Math.random().toString(36).slice(2, 8),
        name: `地面物品：${dropCopy.name}`,
        tier: 1,
        cols: 4,
        rows: 4,
        x: startX,
        z: startZ,
        dropFloorY,
        mesh,
        isDroppedItem: true,
        tossVel: { x: forward.x * 4.6, y: 2.8, z: forward.z * 4.6 },
        items: [dropCopy],
        openedOnce: true
      };
      mapData.crates.push(dropCrate);
      if (GameAudio.uiClick) GameAudio.uiClick();
      showToast(`🗑️ 已将「${item.name}」丢到地面（${isMobileTouchUI() ? '点互动键' : `按 ${formatBindLabel('interact')}`}拾取）`);
    },
    healDirect(amount) {
      player.hp = Math.min(player.maxHp, player.hp + amount);
      GameAudio.heal();
      showToast(`🧪 使用物资恢复 +${amount} HP`);
    },
    shieldDirect(amount) {
      player.armor = Math.min(player.maxArmor, player.armor + amount);
      GameAudio.heal();
      showToast(`💠 使用物资恢复 +${amount} 护盾`);
    },
    applyGraphicsSettings,
    qualityRatio,
    applyCrosshairStyle,
    refreshInputHints() {
      if (running) {
        resetGameplayInput();
        renderHudKeyGuide();
        renderTutorialHUD();
      }
    },
    isRunning: () => running,
    setAds: val => {
      if (!running || player.slot !== 1) return false;
      if (val) {
        if (player.reloading) return player.ads;
        cancelInspect();
        player.ads = true;
      } else {
        forceExitAds();
      }
      return player.ads;
    },
    toggleThirdPersonView,
    isThirdPerson: () => thirdPerson,
    togglePause: () => paused ? resume() : openPauseMenu()
  };
})();
