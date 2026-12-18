// 裝備視覺變體表：只決定外觀，戰鬥數值一律以 GameData（js/data.js）為準，此處不得回寫。
// 新增行者必須在 characterVariants 與 fitAndMaskRules 各註冊一筆。
(function (root) {
  // shell=false 為額冠／護目鏡款（不蓋頭頂）；mask 於 Lv3+ 加下半面罩
  const defaultVisual = { shell: true, visor: true, cheek: true, antenna: true, crest: true, mask: false };

  const characterVariants = {
    vanguard: { variantStyle: 'half_visor_twintail', themeTint: 0xff5a36, cheek: false, antenna: false },
    aegis:    { variantStyle: 'halo_tiara',          themeTint: 0xffe27a, shell: false, crest: false },
    phantom:  { variantStyle: 'sleek_half_mask',     themeTint: 0xa06bff, cheek: false, mask: true },
    bastion:  { variantStyle: 'heavy_full_helm',     themeTint: 0x3cc8ff, mask: true },
    nova:     { variantStyle: 'light_goggles',       themeTint: 0x45f0ff, shell: false, cheek: false },
    umbra:    { variantStyle: 'stealth_mask',        themeTint: 0xb8a0e0, antenna: false, mask: true },
    solis:    { variantStyle: 'wing_tiara',          themeTint: 0xffd96a, shell: false, cheek: false, crest: false },
    vulcan:   { variantStyle: 'forge_full_helm',     themeTint: 0xff6a1a, mask: true }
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

  root.EquipmentVisuals = Object.freeze({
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
