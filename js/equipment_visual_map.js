// 裝備視覺變體表：只決定外觀，戰鬥數值一律以 GameData（js/data.js）為準，此處不得回寫。
// 新增行者必須在 characterVariants 與 fitAndMaskRules 各註冊一筆。
(function (root) {
  // shell=false 為額冠／護目鏡款（不蓋頭頂）；全角色不配下半臉面罩以完整保留五官
  const defaultVisual = { shell: true, visor: true, cheek: true, antenna: true, crest: true, mask: false };

  const characterVariants = {
    vanguard: { variantStyle: 'half_visor_twintail', themeTint: 0x2ee6ff, cheek: false, antenna: false },
    aegis:    { variantStyle: 'halo_tiara',          themeTint: 0x48ffd2, shell: false, crest: false },
    phantom:  { variantStyle: 'sleek_half_mask',     themeTint: 0xff33a6, cheek: false, mask: false },
    bastion:  { variantStyle: 'heavy_full_helm',     themeTint: 0xffb82e, mask: false },
    nova:     { variantStyle: 'light_goggles',       themeTint: 0x45f0ff, shell: false, cheek: false },
    umbra:    { variantStyle: 'stealth_mask',        themeTint: 0xc4a8ff, antenna: false, mask: false },
    solis:    { variantStyle: 'wing_tiara',          themeTint: 0xffd96a, shell: false, cheek: false, crest: false },
    vulcan:   { variantStyle: 'forge_full_helm',     themeTint: 0xff6a1a, mask: false }
  };

  // hide：戴全罩盔時移除的部件；press：頭盔邊緣以上的頂點壓進盔殼（不整片隱藏，避免露禿）
  const press = /^Head_(Crown|Fringe|Bang_Front)/i;
  const openRules = { hide: null, press: null };

  const vanguardFit = {
    helmet:   { r: 0.125, rPerLv: 0.0018, x: 0, y: 0.146, z: -0.008, rotX: -0.06, sx: 1.01, sy: 0.94, sz: 1.06 },
    armor:    { w: 0.258, h: 0.285, d: 0.206, x: 0, y: 0.282, z: 0.008, wPerLv: 0.004, hPerLv: 0.003 },
    backpack: { x: 0, y: 0.248, zNoArmor: -0.090, zArmor: -0.104, rotX: 0.04, scaleMult: 0.86 }
  };
  const phantomFit = {
    helmet:   { r: 0.125, rPerLv: 0.0018, x: 0, y: 0.149, z: -0.009, rotX: -0.07, sx: 1.01, sy: 0.92, sz: 1.06 },
    armor:    { w: 0.258, h: 0.290, d: 0.206, x: 0, y: 0.288, z: 0.008, wPerLv: 0.004, hPerLv: 0.003 },
    backpack: { x: 0, y: 0.262, zNoArmor: -0.090, zArmor: -0.104, rotX: 0.04, scaleMult: 0.86 }
  };
  const aegisFit = {
    helmet:   { r: 0.124, rPerLv: 0.0018, x: 0, y: 0.145, z: -0.008, rotX: -0.06, sx: 1.01, sy: 0.92, sz: 1.06 },
    armor:    { w: 0.256, h: 0.282, d: 0.206, x: 0, y: 0.278, z: 0.008, wPerLv: 0.004, hPerLv: 0.003 },
    backpack: { x: 0, y: 0.244, zNoArmor: -0.090, zArmor: -0.104, rotX: 0.04, scaleMult: 0.84 }
  };
  const bastionFit = {
    helmet:   { r: 0.128, rPerLv: 0.0020, x: 0, y: 0.158, z: -0.006, rotX: -0.05, sx: 1.02, sy: 0.96, sz: 1.07 },
    armor:    { w: 0.362, h: 0.315, d: 0.258, x: 0, y: 0.338, z: 0.024, wPerLv: 0.005, hPerLv: 0.004 },
    backpack: { x: 0, y: 0.325, zNoArmor: -0.146, zArmor: -0.156, rotX: 0.03, scaleMult: 1.04 }
  };

  const fitAndMaskRules = {
    vanguard: { ...vanguardFit, hide: /^Head_(Aerial|Pins)/i, press },
    aegis:    { ...aegisFit, ...openRules },
    phantom:  { ...phantomFit, hide: /^Head_Pins/i, press },
    bastion:  { ...bastionFit, hide: /^Head_Pins/i, press },
    nova:     { ...vanguardFit, ...openRules },
    umbra:    { ...phantomFit, hide: null, press },
    solis:    { ...aegisFit, ...openRules },
    vulcan:   { ...bastionFit, hide: /^Head_Spikes/i, press }
  };

  const styles = {};
  Object.values(characterVariants).forEach(v => {
    styles[v.variantStyle] = Object.freeze({ ...defaultVisual, ...v });
  });

  // 裝備升階特效強度（索引＝裝備等級）。Lv1 全部為零：不自發光、無輪廓光、無粒子。
  const levelFx = Object.freeze([
    { emissive: 0,    rim: 0,    pulse: 0,    particles: 0,  size: 0 },
    { emissive: 0,    rim: 0,    pulse: 0,    particles: 0,  size: 0 },
    { emissive: 0.35, rim: 0.25, pulse: 0,    particles: 5,  size: 0.028 },
    { emissive: 0.70, rim: 0.50, pulse: 0.12, particles: 14, size: 0.034 },
    { emissive: 1.10, rim: 0.85, pulse: 0.24, particles: 28, size: 0.042 },
    { emissive: 1.60, rim: 1.30, pulse: 0.36, particles: 52, size: 0.050 }
  ].map(Object.freeze));

  // 八行者專屬升階主題：motion 決定粒子軌跡，accent 為第二色（Lv4+ 混入），speed 同時驅動輪廓光脈動。
  const upgradeThemes = Object.freeze({
    vanguard: { name: '熾焰冰弧', motion: 'ember',   accent: 0xff56ca, speed: 1.35 },
    aegis:    { name: '織光環軌', motion: 'orbit',   accent: 0xffe27a, speed: 0.80 },
    phantom:  { name: '聆淵聲紋', motion: 'ripple',  accent: 0x7ce8ff, speed: 1.00 },
    bastion:  { name: '穹盾六角', motion: 'hex',     accent: 0xfff2b2, speed: 0.55 },
    nova:     { name: '星瀾閃爍', motion: 'twinkle', accent: 0xffffff, speed: 1.60 },
    umbra:    { name: '月絨弦月', motion: 'crescent',accent: 0xeee6ff, speed: 0.65 },
    solis:    { name: '陽絨日芒', motion: 'rays',    accent: 0xffffff, speed: 0.90 },
    vulcan:   { name: '玄燼落灰', motion: 'ash',     accent: 0xff2e12, speed: 0.75 }
  });

  // 槍械／配件／彈匣展示圖，路徑依 blender/軍械圖片對接契約.json。
  const weaponArt = new Set([
    'ak47', 'm4a1', 'scar', 'mp5', 'vector', 'p90', 'm870', 'm24', 'm249', 'revolver357',
    'frostlance', 'stormmaw', 'starfall', 'sunwheel', 'stygian'
  ]);
  const magazineArt = new Set(['mag_std', 'mag_fast', 'mag_ext', 'mag_drum', 'mag_quantum']);
  const rigArt = new Set(['rig_lv1', 'rig_lv2', 'rig_lv3', 'rig_lv4']);
  const rigPngMap = {
    rig_lv1: 'assets/戰術胸掛美術/輕型偵察胸掛.png',
    rig_lv2: 'assets/戰術胸掛美術/標準突擊胸掛.png',
    rig_lv3: 'assets/戰術胸掛美術/重型多聯裝彈掛.png',
    rig_lv4: 'assets/戰術胸掛美術/高階戰術模組胸掛.png'
  };
  const backpackArt = new Set(['bag_scout', 'bag_lv1', 'bag_patrol', 'bag_lv2', 'bag_tactical', 'bag_lv3', 'bag_lv4', 'bag_lv5']);
  const backpackPngMap = {
    bag_scout: 'assets/戰術胸掛美術/掠影斜挎戰術包.png',
    bag_patrol: 'assets/戰術胸掛美術/巡界折疊背包.png',
    bag_tactical: 'assets/戰術胸掛美術/裂隙遠征背包.png',
    bag_lv4: 'assets/戰術胸掛美術/深域貨運背包.png'
  };

  // hd=true 取展示大圖（icons/…/hd/），其餘為卡片縮圖。
  function getWeaponImage(id, hd = false) {
    return weaponArt.has(id) ? 'icons/weapons/' + (hd ? 'hd/' : '') + id + '.webp?v=' + (root.GameData?.APP_BUILD || 0) : '';
  }

  function getPartImage(id, hd = false) {
    const key = String(id || '').replace(/^gear_/, '').replace(/^att_/, '');
    const known = magazineArt.has(key) || Object.values(root.GameData?.ATTACHMENTS || {}).some(slot => key !== 'none' && slot[key]);
    return known ? 'icons/attachments/' + (hd ? 'hd/' : '') + key + '.webp?v=' + (root.GameData?.APP_BUILD || 0) : '';
  }

  function getRigImage(id) {
    const key = String(id || '').replace(/^gear_/, '');
    if (rigPngMap[key]) return rigPngMap[key] + '?v=' + (root.GameData?.APP_BUILD || 0);
    return rigArt.has(key) ? 'icons/rigs/' + key + '.svg?v=' + (root.GameData?.APP_BUILD || 0) : '';
  }

  function getBackpackImage(id) {
    const key = String(id || '').replace(/^gear_/, '');
    if (backpackPngMap[key]) return backpackPngMap[key] + '?v=' + (root.GameData?.APP_BUILD || 0);
    return backpackArt.has(key) ? 'icons/backpacks/' + key + '.svg?v=' + (root.GameData?.APP_BUILD || 0) : '';
  }

  // 只有原廠塗裝且未改裝的槍使用靜態圖；帶塗裝或配件者交給即時 3D 縮圖，確保所見即所得。
  function getItemImage(item, hd = false) {
    if (!item) return '';
    if (item.gearType === 'weapon' || item.unlockWeaponId) {
      const modded = Object.values(item.mods || {}).some(v => v && v !== 'none');
      if (modded || (item.skinId && item.skinId !== 'default')) return '';
      return getWeaponImage(item.unlockWeaponId || item.gearId, hd);
    }
    if (item.gearType === 'rig' || rigArt.has(String(item.gearId || item.id || '').replace(/^gear_/, ''))) {
      return getRigImage(item.gearId || item.id);
    }
    if (item.gearType === 'backpack' || backpackArt.has(String(item.gearId || item.id || '').replace(/^gear_/, ''))) {
      return getBackpackImage(item.gearId || item.id);
    }
    if (item.attId || item.gearType === 'attachment') return getPartImage(item.attId || item.gearId || item.id, hd);
    if (item.gearType === 'magazine' || item.gearType === 'mag') return getPartImage(item.gearId || item.id, hd);
    return '';
  }

  root.EquipmentVisuals = Object.freeze({
    getWeaponImage,
    getPartImage,
    getRigImage,
    getBackpackImage,
    getItemImage,
    helmetKits: true, // models/helmet_<id>.glb 全數交付後改 true
    levelFx,
    upgradeThemes,
    getLevelFx: lv => levelFx[Math.max(1, Math.min(5, lv | 0))],
    defaultVisual,
    characterVariants,
    fitAndMaskRules,
    getStyle: id => styles[id] || defaultVisual,
    resolveGear(walkerId) {
      const v = characterVariants[walkerId];
      const rules = fitAndMaskRules[walkerId];
      if (!v || !rules) return null;
      return { variantStyle: v.variantStyle, themeTint: v.themeTint, style: styles[v.variantStyle], fit: rules };
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
