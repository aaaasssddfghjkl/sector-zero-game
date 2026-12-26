// Lightweight Zero-Dependency Binary GLB 2.0 Loader + IndexedDB Custom 3D Model Registry
// Lets players & creators drop ANY standard .glb 3D model for guns, knives, or walkers (100% offline/APK compatible!)
window.GameGLB = (function () {
  const DB_NAME = 'eclipse_echo_glb_v1';
  const STORE = 'models';
  const memCache = Object.create(null); // key -> THREE.Group (normalized template)

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  async function saveRaw(key, arrayBuffer) {
    const db = await openDB();
    if (!db) return;
    return new Promise(res => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(arrayBuffer, key);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    });
  }

  async function deleteRaw(key) {
    delete memCache[key];
    const db = await openDB();
    if (!db) return;
    return new Promise(res => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    });
  }

  async function loadAllSaved() {
    const db = await openDB();
    if (!db) return;
    return new Promise(res => {
      const tx = db.transaction(STORE, 'readonly');
      const st = tx.objectStore(STORE);
      const req = st.openCursor();
      req.onsuccess = e => {
        const cur = e.target.result;
        if (cur) {
          try {
            const grp = parseGLB(cur.value);
            if (grp) memCache[cur.key] = grp;
          } catch { }
          cur.continue();
        } else {
          res();
        }
      };
      req.onerror = () => res();
    });
  }

  // Minimal Binary glTF 2.0 (.glb) Parser supporting meshes, normals, UVs, PBR colors & embedded textures
  // 二次元角色賽璐璐著色（Build 243 去抱枕）：以實際受光比例 L 三階硬切色階
  //（亮 1.0／中 0.74／冷暗底 floor），取代舊版「暗部下限＋360° 菲涅爾白邊＋全身自發光」的充氣枕觀感。
  // floor＝冷暗底亮度、rim＝側後 135° 窄邊光強度、pop＝色調映射後補回的霓虹自發光、flat＝臉部法線朝鏡頭柔化比例。
  // Build 245：髮自臉拆出獨立檔位；warm＝暗部色溫（0 冷藍灰、1 暖粉 0.97/0.88/0.90，並放寬臉部明暗交界、減弱側緣壓暗，去臉頰灰黑線）。
  const ANIME_LOOK = {
    face: { floor: 0.60, rim: 0.10, pop: 0.0, flat: 0.68, warm: 1.0 },
    hair: { floor: 0.50, rim: 0.22, pop: 0.0, flat: 0.0, warm: 0.35 },
    outfit: { floor: 0.34, rim: 0.38, pop: 0.30, flat: 0.0, warm: 0.0 },
    glow: { floor: 0.0, rim: 0.0, pop: 0.45, flat: 0.0, warm: 0.0 }
  };
  // 共用 GLSL：models.js 合批材質亦注入同一段，確保單件與合批外觀一致。
  // Build 244：舊版 k＝直射漫射÷底色÷環境光，主光一強即整身 >1 鎖死亮階（95% 面積 band=1.0 → 抱枕感）。
  // 改以「直射漫射÷(底色×主光亮度)」還原真實受光 NdotL·陰影（0~1，與燈光強度無關），三階切在 0.38／0.84；
  // 法線改傳貼圖擾動後 normal（衣褶／硬甲凹凸生效），補回硬切直射高光＋環境反射，側面掠射壓暗至 0.82。
  // 須插在 void main() 前才讀得到燈光 uniform。
  const ANIME_CEL_GLSL = `
    vec3 szAnimeCel(vec3 base, float metal, float rough, vec3 lit, vec3 dDiff, vec3 dSpec, vec3 iSpec, vec3 emis, vec3 N, vec3 V, float floorV, float rimK, float warmK) {
      #ifdef SZ_LINEAR_PBR
        const vec3 SZ_LUMA = vec3(0.2126, 0.7152, 0.0722);
      #else
        const vec3 SZ_LUMA = vec3(0.299, 0.587, 0.114);
      #endif
      vec3 amb = ambientLightColor;
      #if NUM_HEMI_LIGHTS > 0
        for (int i = 0; i < NUM_HEMI_LIGHTS; i++) amb += 0.5 * (hemisphereLights[i].skyColor + hemisphereLights[i].groundColor);
      #endif
      vec3 dirSum = vec3(0.0);
      #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) dirSum += directionalLights[i].color;
      #endif
      float ambL = dot(amb, SZ_LUMA);
      float dirL = dot(dirSum, SZ_LUMA);
      float bl = dot(base, SZ_LUMA) * (1.0 - metal);
      float nl = (bl > 0.01 && dirL > 0.02) ? clamp(dot(dDiff, SZ_LUMA) / (bl * dirL), 0.0, 1.5) : 0.6;
      float mid = smoothstep(0.36 - 0.08 * warmK, 0.40 + 0.04 * warmK, nl);
      float hi = smoothstep(0.82, 0.86, nl);
      #ifdef SZ_LINEAR_PBR
        float fl = pow(max(floorV, 0.01), 2.2);
        float mb = pow(max(0.74, floorV), 2.2);
        float band = mix(fl, mix(mb, 1.0, hi), mid);
        vec3 tintS = mix(mix(vec3(0.80, 0.86, 1.04), vec3(1.00, 0.86, 0.80), warmK), vec3(1.0), mid);
        vec3 tint = pow(max(tintS, vec3(0.0)), vec3(2.2));
        float E = clamp(ambL + 0.55 * dirL, 0.22, 1.15);
      #else
        float band = mix(floorV, mix(max(0.74, floorV), 1.0, hi), mid);
        vec3 tint = mix(mix(vec3(0.80, 0.86, 1.04), vec3(1.00, 0.86, 0.80), warmK), vec3(1.0), mid);
        float E = clamp(ambL + 0.55 * dirL, 0.35, 1.15);
      #endif
      vec3 col = base * band * tint * E;
      col = mix(col, lit - emis, 0.25 * metal);
      float nv = saturate(dot(N, V));
      #ifdef SZ_LINEAR_PBR
        col *= mix(mix(0.65, 0.89, warmK), 1.0, smoothstep(0.16, 0.34, nv));
      #else
        col *= mix(mix(0.82, 0.95, warmK), 1.0, smoothstep(0.16, 0.34, nv));
      #endif
      float sp = dot(dSpec, SZ_LUMA) / max(dirL, 0.05);
      vec3 specTint = mix(vec3(1.0), base, metal);
      // 硬切高光只給硬甲（低粗糙度），布料／髮絲（粗糙）不出亮斑，避免法線細節變成閃粉雜點。
      float hard = 1.0 - smoothstep(0.38, 0.62, rough);
      col += specTint * smoothstep(0.45, 0.52, sp) * (0.30 + 0.45 * metal) * hard * mid * E;
      col += iSpec * 0.6;
      float fres = 1.0 - nv;
      float rimMask = smoothstep(0.62, 0.70, fres) * smoothstep(0.05, 0.35, dot(N, normalize(vec3(0.7071, 0.18, -0.7071))));
      #ifdef SZ_LINEAR_PBR
        col += mix(base, vec3(1.0), 0.35) * rimMask * (rimK * 0.45) * E;
      #else
        col += mix(base, vec3(1.0), 0.4) * rimMask * rimK * E;
      #endif
      return col + emis;
    }
  `;
  function animeLookOf(name, hasEmissiveMap) {
    if (/Mat_Wep_(Glow|Pulse|Signal)/i.test(name) || (/Mat_Wep_Body/i.test(name) && hasEmissiveMap)) return 'glow';
    if (/Mat_Wep_/i.test(name)) return null;
    if (/^Mat_(Outfit_)?(Pulse|Glow)$/i.test(name) || /^Mat_(Core|Wing|Halo_?Glow|Neon)/i.test(name)) return 'glow';
    if (/hair/i.test(name)) return 'hair';
    if (/skin|face|eye|lash|blush|mouth/i.test(name)) return 'face';
    // 角色其餘 Mat_ 表面與五階護甲金屬飾件（TAC_Steel）一律套服裝著色，避免逆光暗處發黑。
    if (/^Mat_/i.test(name) || /^TAC_Steel$/i.test(name)) return 'outfit';
    return null;
  }
  // Build 278→288 引擎導向硬表面分區 PBR（真拉絲金屬 / 陽極鋁 / 軍規消光裝甲 / 戰術聚合物 / 光學鏡片）：
  // 涵蓋武器 Mat_Wep_*、角色硬甲 Mat_* 與五階戰術甲盔 TAC_*，讓有 ORM/Normal 貼圖者吃滿 HDR IBL 反射對比。
  const HARD_PBR = { metal: [0.84, 0.96, 0.18, 0.36], paint: [0.06, 0.16, 0.46, 0.68], polymer: [0.03, 0.10, 0.64, 0.84], optical: [0.10, 0.18, 0.12, 0.22] };
  function hardSurfaceZoneOf(name) {
    if (/Mat_Wep_(Glow|Pulse|Signal|Prism)|TAC_Trace/i.test(name)) return null;
    if (/Mat_Wep_(Steel|Accent|Metal|Barrel|Bolt|Chrome)|^TAC_(Steel|Edge)$/i.test(name)) return 'metal';
    if (/Mat_Wep_Dark|^TAC_(Fiber|Carbon)$/i.test(name)) return 'polymer';
    if (/^TAC_Inlay$/i.test(name)) return 'optical';
    if (/Mat_Wep_Body|^TAC_(Shell|Ceramic)$/i.test(name)) return 'paint';
    if (/Mat_Wep_/i.test(name)) return 'paint';
    if (/^Mat_(Armor|Edge|Gold|Metal|Steel|Plate)$/i.test(name)) return 'metal';
    return null;
  }
  function applyHardSurfacePBR(mat) {
    const mName = mat.name || '';
    if (/^Mat_Wep_/i.test(mName)) {
      if (/Glow|Pulse|Signal/i.test(mName)) mat.envMapIntensity = 1.0;
      else if (/Dark/i.test(mName)) mat.envMapIntensity = 0.68;
      else if (/Wood/i.test(mName)) mat.envMapIntensity = 0.92;
      else mat.envMapIntensity = 1.52;
    } else if (/^TAC_/i.test(mName)) {
      if (/Trace/i.test(mName)) mat.envMapIntensity = 1.0;
      else if (/Steel|Edge/i.test(mName)) mat.envMapIntensity = 1.50;
      else if (/Inlay/i.test(mName)) mat.envMapIntensity = 1.62;
      else if (/Fiber|Carbon/i.test(mName)) mat.envMapIntensity = 0.72;
      else mat.envMapIntensity = 1.02;
    }
    if (mat.aoMap && (/^(Mat_Wep_|TAC_)/i.test(mName))) {
      mat.aoMapIntensity = Math.max(mat.aoMapIntensity || 0.85, 0.92);
    }
    const zone = hardSurfaceZoneOf(mName);
    if (!zone || mat.metalnessMap || mat.roughnessMap) return mat;
    const [m0, m1, r0, r1] = HARD_PBR[zone];
    mat.metalness = Math.max(m0, Math.min(m1, mat.metalness));
    mat.roughness = Math.max(r0, Math.min(r1, mat.roughness));
    mat.userData.hsZone = zone;
    return mat;
  }
  function animeLookCompile(shader) {
    // r128 共用 vUv。僅微織紋平鋪，底圖與金屬／粗糙圖維持原圖集座標。
    if (shader.defines.SZ_WEAVE) {
      // 1024 圖集最外側兩個像素收回幾何法線，避免相鄰裁片切線不同造成亮縫。
      const detail = THREE.ShaderChunk.normal_fragment_maps
        .replace(/texture2D\( normalMap, vUv \)/g, 'texture2D( normalMap, vUv * SZ_WEAVE )')
        .replace('mapN.xy *= normalScale;', `
          vec2 hem = min(vUv, 1.0 - vUv);
          mapN.xy *= normalScale * smoothstep(0.0, 2.0 / 1024.0, min(hem.x, hem.y));
        `) + `
        // 織紋擾動若直接進硬切色階，明暗門檻附近會逐像素翻轉成雜點。
        // 受光改回幾何法線，織紋另存為連續明暗，整片布料都看得到且不閃爍。
        vec3 szThread = normal - geometryNormal;
        normal = geometryNormal;
      `;
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', detail);
    }
    if (shader.defines.SZ_DYED) {
      // 以原圖明度染色，留下縫線與亮褶。深色布料直接乘皮膚色會變成黑塊。
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        vec3 dye = diffuseColor.rgb;
        diffuseColor.rgb = vec3(1.0);
        #include <map_fragment>
        float thread = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114));
        diffuseColor.rgb = mix(diffuseColor.rgb, dye * (0.28 + 1.45 * thread), 0.80)
                         + vec3(0.20 * thread * thread);
      `);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', ANIME_CEL_GLSL + '\nvoid main() {')
      .replace('#include <lights_fragment_begin>', `
        #ifdef SZ_ANIME_FLAT
          normal = normalize(mix(normal, normalize(vViewPosition), SZ_ANIME_FLAT));
        #endif
        #include <lights_fragment_begin>
      `)
      .replace('#include <tonemapping_fragment>', `
        #ifdef SZ_ANIME_CEL
          gl_FragColor.rgb = szAnimeCel(diffuseColor.rgb, metalnessFactor, roughnessFactor, gl_FragColor.rgb, reflectedLight.directDiffuse,
            reflectedLight.directSpecular, reflectedLight.indirectSpecular, totalEmissiveRadiance,
            normal, geometry.viewDir, SZ_ANIME_FLOOR, SZ_ANIME_RIM, SZ_ANIME_WARM);
          #ifdef SZ_WEAVE
            gl_FragColor.rgb *= 1.0 + clamp(dot(szThread, vec3(0.45, 0.80, 0.40)) * 0.75, -0.10, 0.10);
          #endif
        #endif
        #include <tonemapping_fragment>
        gl_FragColor.rgb += totalEmissiveRadiance * SZ_ANIME_POP;
      `);
  }
  // ==================== Build 247 三渲二色階（MeshToonMaterial + 共用 DataTexture gradientMap） ====================
  // 皮膚 3 階、頭髮／布料／硬甲 4 階。色階值落在各自格內（0／.35／.70／1），合成多燈後可再取樣一次「吸附」回乾淨色塊。
  // floor＝最暗階亮度、rim＝側後窄邊光、warm＝暗部色溫（1 暖粉、0 冷藍灰）、flat＝臉部法線朝鏡頭柔化、outline＝反向殼描邊厚度（公尺）。
  const TOON_LOOK = {
    face:  { steps: [0.0, 0.5, 1.0], floor: 0.62, rim: 0.10, warm: 1.0, flat: 0.62, outline: 0.006 },
    hair:  { steps: [0.0, 0.35, 0.70, 1.0], floor: 0.46, rim: 0.24, warm: 0.35, flat: 0.0, outline: 0.012 },
    cloth: { steps: [0.0, 0.35, 0.70, 1.0], floor: 0.40, rim: 0.30, warm: 0.0, flat: 0.0, outline: 0.010 },
    armor: { steps: [0.0, 0.35, 0.70, 1.0], floor: 0.32, rim: 0.40, warm: 0.0, flat: 0.0, outline: 0.011 }
  };
  const toonGradients = new Map();
  function toonGradient(steps) {
    const key = steps.join(',');
    let tex = toonGradients.get(key);
    if (tex) return tex;
    const data = new Uint8Array(steps.length * 4);
    steps.forEach((v, i) => { const b = Math.round(v * 255); data.set([b, b, b, 255], i * 4); });
    tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
    tex.minFilter = tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    tex.name = 'SZ_ToonRamp_' + steps.length;
    toonGradients.set(key, tex);
    return tex;
  }
  // 金屬鑲邊（Gold／Edge／Metal／TAC_Steel）、發光、寶石／光翼維持 MeshStandardMaterial；其餘角色表面與五階護甲殼/襯走 Toon。
  function toonLookOf(name) {
    if (/^TAC_(Shell|Ceramic)$/i.test(name)) return 'armor';
    if (/^TAC_Fiber$/i.test(name)) return 'cloth';
    if (!/^Mat_/i.test(name) || /^Mat_Wep_/i.test(name)) return null;
    if (/glow|pulse|signal|core|wing|gem|neon|halo_?glow|hair_?band/i.test(name)) return null;
    if (/^Mat_(Gold|Edge|Metal|Steel|Chrome)/i.test(name)) return null;
    if (/hair|vermilion|crimson/i.test(name)) return 'hair';
    if (/skin|face|eye|lash|blush|mouth|brow|iris|nose/i.test(name)) return 'face';
    if (/^Mat_(Armor|Plate|Snow|Outfit_Accent|Accent)/i.test(name)) return 'armor';
    return 'cloth';
  }
  // 以「直射漫射÷(底色×主光亮度)」還原受光比例 g（＝各燈 gradient 值加權），再取樣同一張 gradientMap 吸附回 3~4 階，
  // 亮度以環境＋主光總量夾在 0.35~1.15，與場景燈光強度無關（大廳／展示間／戰場同一觀感）；不含高光 → 零塑膠反光。
  const TOON_CEL_GLSL = `
    vec3 szToonCel(vec3 base, vec3 dDiff, vec3 N, vec3 V, float floorV, float rimK, float warmK) {
      #ifdef SZ_LINEAR_PBR
        const vec3 SZ_LU = vec3(0.2126, 0.7152, 0.0722);
      #else
        const vec3 SZ_LU = vec3(0.299, 0.587, 0.114);
      #endif
      vec3 amb = ambientLightColor;
      #if NUM_HEMI_LIGHTS > 0
        for (int i = 0; i < NUM_HEMI_LIGHTS; i++) amb += 0.5 * (hemisphereLights[i].skyColor + hemisphereLights[i].groundColor);
      #endif
      vec3 dirSum = vec3(0.0);
      #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) dirSum += directionalLights[i].color;
      #endif
      float ambL = dot(amb, SZ_LU);
      float dirL = dot(dirSum, SZ_LU);
      float bl = max(dot(base, SZ_LU), 0.005);
      float g = dirL > 0.02 ? clamp(dot(dDiff, SZ_LU) / (bl * dirL), 0.0, 1.0) : 0.7;
      #ifdef USE_GRADIENTMAP
        float shade = texture2D(gradientMap, vec2(g, 0.5)).r;
      #else
        float shade = g < 0.5 ? 0.35 : 1.0;
      #endif
      #ifdef SZ_LINEAR_PBR
        vec3 tintS = mix(mix(vec3(0.80, 0.86, 1.04), vec3(1.00, 0.88, 0.86), warmK), vec3(1.0), shade);
        vec3 tint = pow(max(tintS, vec3(0.0)), vec3(2.2));
        float E = clamp(ambL + 0.55 * dirL, 0.22, 1.15);
        float toneFactor = pow(mix(floorV, 1.0, shade), 2.2);
        vec3 col = base * toneFactor * tint * E;
      #else
        vec3 tint = mix(mix(vec3(0.80, 0.86, 1.04), vec3(1.00, 0.88, 0.86), warmK), vec3(1.0), shade);
        float E = clamp(ambL + 0.55 * dirL, 0.35, 1.15);
        vec3 col = base * mix(floorV, 1.0, shade) * tint * E;
      #endif
      float nv = clamp(dot(N, V), 0.0, 1.0);
      float rimMask = smoothstep(0.62, 0.70, 1.0 - nv) * smoothstep(0.05, 0.35, dot(N, normalize(vec3(0.7071, 0.18, -0.7071))));
      #ifdef SZ_LINEAR_PBR
        return col + mix(base, vec3(1.0), 0.35) * rimMask * (rimK * 0.45) * E;
      #else
        return col + mix(base, vec3(1.0), 0.4) * rimMask * rimK * E;
      #endif
    }
  `;
  function toonCompile(shader) {
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', TOON_CEL_GLSL + '\nvoid main() {')
      .replace('#include <lights_fragment_begin>', `
        #ifdef SZ_TOON_FLAT
          normal = normalize(mix(normal, normalize(vViewPosition), SZ_TOON_FLAT));
        #endif
        #include <lights_fragment_begin>
      `)
      .replace('#include <tonemapping_fragment>', `
        gl_FragColor.rgb = szToonCel(diffuseColor.rgb, reflectedLight.directDiffuse, normal, geometry.viewDir, SZ_TOON_FLOOR, SZ_TOON_RIM, SZ_TOON_WARM);
        #ifdef USE_AOMAP
          gl_FragColor.rgb *= mix(1.0, ambientOcclusion, 0.5);
        #endif
        gl_FragColor.rgb += totalEmissiveRadiance;
        #include <tonemapping_fragment>
      `);
  }
  // 發光核心雙層感：正對鏡頭的中心往高亮白收、掠射邊緣保留主色（胸口核心／光翼／能量條／光環）。
  function glowCoreCompile(shader) {
    animeLookCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      {
        float szNv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float szPeak = max(max(totalEmissiveRadiance.r, totalEmissiveRadiance.g), totalEmissiveRadiance.b);
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(szPeak), smoothstep(0.45, 0.95, szNv) * SZ_GLOW_CORE);
      }
    `);
  }
  function applyToonLook(mat) {
    const t = TOON_LOOK[mat.userData.szToon];
    if (!t) return mat;
    const defs = Object.assign({}, mat.defines, {
      SZ_TOON_FLOOR: t.floor.toFixed(3), SZ_TOON_RIM: t.rim.toFixed(3), SZ_TOON_WARM: t.warm.toFixed(3)
    });
    delete defs.SZ_TOON_FLAT;
    if (t.flat > 0) defs.SZ_TOON_FLAT = t.flat.toFixed(3);
    if (typeof window !== 'undefined' && window.SZ_RENDER_SRGB_OUTPUT) defs.SZ_LINEAR_PBR = '';
    else delete defs.SZ_LINEAR_PBR;
    mat.defines = defs;
    mat.onBeforeCompile = toonCompile;
    mat.needsUpdate = true;
    return mat;
  }

  // 材質 clone() 不會帶走 defines／onBeforeCompile，複製後必須重新套用。
  function applyAnimeLook(mat) {
    if (mat && mat.isMeshToonMaterial && mat.userData && mat.userData.szToon) return applyToonLook(mat);
    const cfg = mat && mat.userData && mat.userData.szAnime;
    if (!cfg || !mat.isMeshStandardMaterial) return mat;
    const defs = Object.assign({}, mat.defines, {
      SZ_ANIME_FLOOR: cfg.floor.toFixed(3),
      SZ_ANIME_RIM: cfg.rim.toFixed(3),
      SZ_ANIME_POP: cfg.pop.toFixed(3),
      SZ_ANIME_WARM: (cfg.warm || 0).toFixed(3)
    });
    delete defs.SZ_ANIME_CEL; delete defs.SZ_ANIME_FLAT;
    if (cfg.floor > 0) defs.SZ_ANIME_CEL = '';
    if (cfg.flat > 0) defs.SZ_ANIME_FLAT = cfg.flat.toFixed(3);
    delete defs.SZ_GLOW_CORE;
    if (cfg.core > 0) defs.SZ_GLOW_CORE = cfg.core.toFixed(3);
    if (typeof window !== 'undefined' && window.SZ_RENDER_SRGB_OUTPUT) defs.SZ_LINEAR_PBR = '';
    else delete defs.SZ_LINEAR_PBR;
    mat.defines = defs;
    mat.onBeforeCompile = cfg.core > 0 ? glowCoreCompile : animeLookCompile;
    mat.needsUpdate = true;
    return mat;
  }

  // 臉部與頭皮的多邊形較大，原法線經三階色階硬切後，下頜與臉頰會出現三角形色塊。
  // 法線大部分改取包覆頭型的橢球，明暗交界成為平順弧線；保留少量原法線維持鼻樑與眼窩。
  function smoothFaceNormals(geo) {
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / 0.0110, y = (pos.getY(i) - 0.118) / 0.0182, z = pos.getZ(i) / 0.0121;
      const k = 0.85 / (Math.hypot(x, y, z) || 1);
      const nx = x * k + nor.getX(i) * 0.15, ny = y * k + nor.getY(i) * 0.15, nz = z * k + nor.getZ(i) * 0.15;
      const l = Math.hypot(nx, ny, nz) || 1;
      nor.setXYZ(i, nx / l, ny / l, nz / l);
    }
  }

  // 多名行者內嵌同一張粗糙金屬度圖。內容與用途相同時只建立一份貼圖，避免重複解碼與佔用顯示記憶體。
  const sharedTextures = new Map();
  function textureKey(bytes, role) {
    let h = 2166136261;
    for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
    return role + ':' + bytes.length + ':' + (h >>> 0);
  }

  function parseGLB(buffer) {
    if (!window.THREE || !buffer || buffer.byteLength < 20) return null;
    const dv = new DataView(buffer);
    const magic = dv.getUint32(0, true);
    if (magic !== 0x46546C67) throw new Error('无效的 .glb 文件头');
    let offset = 12;
    let json = null;
    let binStart = 0;
    while (offset < buffer.byteLength) {
      const chunkLen = dv.getUint32(offset, true);
      const chunkType = dv.getUint32(offset + 4, true);
      offset += 8;
      if (chunkType === 0x4E4F534A) {
        const txt = new TextDecoder('utf-8').decode(new Uint8Array(buffer, offset, chunkLen));
        json = JSON.parse(txt);
      } else if (chunkType === 0x004E4942) {
        binStart = offset;
      }
      offset += chunkLen;
    }
    if (!json || !json.meshes) throw new Error('GLB 文件中未找到 3D 网格');

    const compTypeMap = {
      5120: Int8Array, 5121: Uint8Array, 5122: Int16Array,
      5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array
    };
    const numCompMap = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

    function readAccessor(idx) {
      const acc = json.accessors[idx];
      const bv = json.bufferViews[acc.bufferView];
      const Ctor = compTypeMap[acc.componentType] || Float32Array;
      const nComp = numCompMap[acc.type] || 1;
      const bpe = Ctor.BYTES_PER_ELEMENT;
      const elemBytes = nComp * bpe;
      const stride = bv.byteStride || elemBytes;
      const byteOff = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const count = acc.count * nComp;
      let arr;
      if (stride === elemBytes) {
        // 舊行者更換臉部貼圖後，部分頂點資料偏移未對齊。複製到零偏移再建立型別陣列。
        const bytes = buffer.slice(byteOff, byteOff + count * bpe);
        arr = new Ctor(bytes, 0, count);
      } else {
        const packed = new Uint8Array(acc.count * elemBytes);
        const src = new Uint8Array(buffer);
        for (let i = 0; i < acc.count; i++) {
          const s = byteOff + i * stride;
          packed.set(src.subarray(s, s + elemBytes), i * elemBytes);
        }
        arr = new Ctor(packed.buffer, 0, count);
      }
      if (acc.normalized && acc.componentType !== 5126) {
        const out = new Float32Array(count);
        const ct = acc.componentType;
        if (ct === 5120) { for (let i = 0; i < count; i++) out[i] = Math.max(-1, arr[i] / 127); }
        else if (ct === 5121) { for (let i = 0; i < count; i++) out[i] = arr[i] / 255; }
        else if (ct === 5122) { for (let i = 0; i < count; i++) out[i] = Math.max(-1, arr[i] / 32767); }
        else if (ct === 5123) { for (let i = 0; i < count; i++) out[i] = arr[i] / 65535; }
        else { for (let i = 0; i < count; i++) out[i] = arr[i]; }
        arr = out;
      }
      return { arr, itemSize: nComp };
    }

    // Load embedded textures (PNG/JPEG/WebP via EXT_texture_webp)
    const isMobTex = !!(typeof window !== 'undefined' && window.SZ_DEVICE && (window.SZ_DEVICE.isMobile || window.SZ_DEVICE.isLowEnd));
    const colorTextures = new Set();
    (json.materials || []).forEach(m => [m.pbrMetallicRoughness?.baseColorTexture, m.emissiveTexture]
      .forEach(t => t && colorTextures.add(t.index)));
    const useSrgbOutput = !!(typeof window !== 'undefined' && window.SZ_RENDER_SRGB_OUTPUT);
    const colorEncoding = useSrgbOutput ? THREE.sRGBEncoding : THREE.LinearEncoding;
    const toSRGB = useSrgbOutput ? c => Math.max(0, Math.min(1, c)) : c => Math.pow(Math.max(0, Math.min(1, c)), 1 / 2.2);
    const resolveTexSource = tex => {
      if (!tex) return -1;
      const webpSrc = tex.extensions && tex.extensions.EXT_texture_webp && tex.extensions.EXT_texture_webp.source;
      return webpSrc != null ? webpSrc : (tex.source != null ? tex.source : -1);
    };
    const texPromises = [];
    const textures = (json.textures || []).map((tex, texIdx) => {
      try {
        const srcIdx = resolveTexSource(tex);
        const imgDef = srcIdx >= 0 && json.images && json.images[srcIdx];
        if (!imgDef || imgDef.bufferView == null) return null;
        const bv = json.bufferViews[imgDef.bufferView];
        const bytes = new Uint8Array(buffer, binStart + (bv.byteOffset || 0), bv.byteLength);
        // 色彩與資料貼圖的編碼不同，用途與輸出色彩空間列入鍵值。解碼失敗者移出快取，之後可重試。
        const key = textureKey(bytes, (colorTextures.has(texIdx) ? (useSrgbOutput ? 'colorS' : 'colorL') : 'data') + (isMobTex ? 4 : 8));
        if (sharedTextures.has(key)) {
          const cachedTex = sharedTextures.get(key);
          if (cachedTex?.userData?._readyPromise) texPromises.push(cachedTex.userData._readyPromise);
          return cachedTex;
        }
        const blob = new Blob([bytes], { type: imgDef.mimeType || 'image/png' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.decoding = 'async';
        const t = new THREE.Texture(img);
        t.flipY = false;
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.generateMipmaps = true;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.magFilter = THREE.LinearFilter;
        t.anisotropy = isMobTex ? 4 : 8;
        const readyP = new Promise(resolve => {
          img.onload = () => { t.needsUpdate = true; URL.revokeObjectURL(url); resolve(true); };
          img.onerror = () => { sharedTextures.delete(key); URL.revokeObjectURL(url); resolve(false); };
        });
        t.userData = Object.assign(t.userData || {}, { _readyPromise: readyP });
        texPromises.push(readyP);
        sharedTextures.set(key, t);
        img.src = url;
        return t;
      } catch { return null; }
    });

    const texSource = ti => resolveTexSource(json.textures && json.textures[ti]);
    const materials = (json.materials || []).map(m => {
      const pbr = m.pbrMetallicRoughness || {};
      const hasTex = !!(pbr.baseColorTexture && textures[pbr.baseColorTexture.index]);
      const hasMR = !!(pbr.metallicRoughnessTexture && textures[pbr.metallicRoughnessTexture.index]);
      const bc = pbr.baseColorFactor || (hasTex ? [1, 1, 1, 1] : [0.82, 0.86, 0.92, 1]);
      const opts = {
        color: new THREE.Color(toSRGB(bc[0]), toSRGB(bc[1]), toSRGB(bc[2])),
        metalness: pbr.metallicFactor != null ? pbr.metallicFactor : (hasMR ? 1.0 : 0.25),
        roughness: pbr.roughnessFactor != null ? pbr.roughnessFactor : (hasMR ? 1.0 : 0.45),
        envMapIntensity: 1.15,
        side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide
      };
      // Build 247：解析半透明（冰晶光翼／琺瑯寶石）。BLEND 或 baseColor alpha<0.99 → 透明不寫深度；MASK → alphaTest。
      const alpha = bc[3] != null ? bc[3] : 1;
      if (m.alphaMode === 'BLEND' || (m.alphaMode !== 'MASK' && alpha < 0.99)) {
        opts.transparent = true; opts.opacity = Math.max(0.05, Math.min(1, alpha)); opts.depthWrite = false;
      } else if (m.alphaMode === 'MASK') {
        opts.alphaTest = m.alphaCutoff != null ? m.alphaCutoff : 0.5;
      }
      if (hasTex) {
        const baseTex = textures[pbr.baseColorTexture.index];
        baseTex.encoding = colorEncoding;
        opts.map = baseTex;
      }
      if (hasMR) {
        const mrTex = textures[pbr.metallicRoughnessTexture.index];
        mrTex.encoding = THREE.LinearEncoding;
        opts.metalnessMap = mrTex;
        opts.roughnessMap = mrTex;
      }
      if (m.normalTexture && textures[m.normalTexture.index]) {
        const normTex = textures[m.normalTexture.index];
        normTex.encoding = THREE.LinearEncoding;
        opts.normalMap = normTex;
        if (m.normalTexture.scale != null) {
          opts.normalScale = new THREE.Vector2(m.normalTexture.scale, m.normalTexture.scale);
        }
      }
      if (m.occlusionTexture && textures[m.occlusionTexture.index]) {
        const aoTex = textures[m.occlusionTexture.index];
        aoTex.encoding = THREE.LinearEncoding;
        opts.aoMap = aoTex;
        opts.aoMapIntensity = m.occlusionTexture.strength != null ? m.occlusionTexture.strength : 0.85;
      }
      const emStrength = m.extensions && m.extensions.KHR_materials_emissive_strength && m.extensions.KHR_materials_emissive_strength.emissiveStrength;
      if (m.emissiveTexture && textures[m.emissiveTexture.index]) {
        const emTex = textures[m.emissiveTexture.index];
        emTex.encoding = colorEncoding;
        opts.emissiveMap = emTex;
        const ef = m.emissiveFactor;
        opts.emissive = (ef && (ef[0] > 0 || ef[1] > 0 || ef[2] > 0))
          ? new THREE.Color(toSRGB(ef[0]), toSRGB(ef[1]), toSRGB(ef[2]))
          : new THREE.Color(0xffffff);
        opts.emissiveIntensity = emStrength != null ? emStrength : (ef ? 1.0 : 1.35);
      } else if (m.emissiveFactor && (m.emissiveFactor[0] > 0 || m.emissiveFactor[1] > 0 || m.emissiveFactor[2] > 0)) {
        opts.emissive = new THREE.Color(toSRGB(m.emissiveFactor[0]), toSRGB(m.emissiveFactor[1]), toSRGB(m.emissiveFactor[2]));
        opts.emissiveIntensity = emStrength != null ? emStrength : 1.25;
      }
      // 角色底圖直連 Emission（自發光貼圖與底色貼圖同源）會把明暗整片糊平成抱枕感：臉／服裝直接拔除。
      const preLook = animeLookOf(m.name || '', !!opts.emissiveMap);
      if ((preLook === 'face' || preLook === 'outfit') && opts.emissiveMap && hasTex &&
          texSource(m.emissiveTexture.index) === texSource(pbr.baseColorTexture.index)) {
        delete opts.emissiveMap; delete opts.emissive; delete opts.emissiveIntensity;
      }
      // Build 245：非霓虹純色表面的微弱 emissiveFactor（Skin/Accent/Gold/Snow 0.07~0.22）經 toSRGB×1.25 放大成全身灰霧，線性 <0.35 直接清除。
      if (preLook && preLook !== 'glow' && !opts.emissiveMap && opts.emissive && m.emissiveFactor &&
          Math.max(m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2]) * (emStrength != null ? emStrength : 1) < 0.35) {
        delete opts.emissive; delete opts.emissiveIntensity;
      }
      // Build 247 三渲二：皮膚／頭髮／布料／硬甲（不透明）改 MeshToonMaterial＋共用色階；金屬鑲邊、發光、半透明件留 Standard。
      // 行者主衣料使用 Standard 賽璐璐路徑，保留 GLB 的 G 粗糙度、B 金屬度。
      const clothPBR = m.name === 'Mat_Outfit_Primary' && hasTex && hasMR && !opts.transparent;
      if (clothPBR) {
        for (const tex of [opts.map, opts.roughnessMap]) {
          tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
        }
      }
      const toonLook = opts.transparent || clothPBR ? null : toonLookOf(m.name || '');
      if (toonLook) {
        const t = TOON_LOOK[toonLook];
        const topts = { color: opts.color, side: opts.side, gradientMap: toonGradient(t.steps) };
        ['map', 'normalMap', 'normalScale', 'aoMap', 'aoMapIntensity', 'emissive', 'emissiveMap', 'emissiveIntensity', 'alphaTest']
          .forEach(k => { if (opts[k] !== undefined) topts[k] = opts[k]; });
        if (toonLook === 'face' && topts.normalScale) topts.normalScale.multiplyScalar(0.4);
        if (topts.aoMap) topts.aoMapIntensity = Math.min(topts.aoMapIntensity, toonLook === 'face' ? 0.35 : 0.6);
        const toon = new THREE.MeshToonMaterial(topts);
        toon.name = m.name || '';
        if (toonLook === 'face' && toon.color) {
          const warmTint = new THREE.Color(0xfff0e4);
          if (useSrgbOutput) warmTint.convertSRGBToLinear();
          toon.color.multiply(warmTint);
        }
        toon.userData.__szColorSpaceManaged = true;
        toon.userData.szToon = toonLook;
        // 相容舊判斷（models.js 以 szAnime 判定「不疊暖棕自發光」等）；Toon 不走 Standard 賽璐璐 shader。
        toon.userData.szAnime = { floor: t.floor, rim: t.rim, pop: 0, flat: t.flat, warm: t.warm, toon: 1 };
        toon.userData.szOutlineW = t.outline;
        return applyToonLook(toon);
      }
      const matObj = new THREE.MeshStandardMaterial(opts);
      matObj.name = m.name || '';
      matObj.userData.__szColorSpaceManaged = true;
      const look = animeLookOf(matObj.name, !!matObj.emissiveMap);
      if (/^Mat_Hair_?Band/i.test(matObj.name)) {
        // 天使環高光帶：維持 Standard 髮檔，補微亮自發光讓頭頂一圈在暗部也看得到。
        matObj.metalness = 0.0; matObj.roughness = 0.42;
        matObj.emissive = matObj.color.clone(); matObj.emissiveIntensity = 0.28;
      }
      if (/^Mat_Gem/i.test(matObj.name)) {
        // 薄荷綠琺瑯寶石：低粗糙度半透明＋微自發光，金色包邊由 Mat_Gold 負責。
        matObj.metalness = 0.12; matObj.roughness = 0.16; matObj.envMapIntensity = 1.4;
        if (!matObj.emissive || matObj.emissive.getHex() === 0) { matObj.emissive = matObj.color.clone(); matObj.emissiveIntensity = 0.35; }
      }
      if (look === 'face') {
        matObj.metalness = 0.0;
        matObj.roughness = Math.max(matObj.roughness || 0.62, 0.62);
        matObj.envMapIntensity = 0.35;
        // 臉部法線與 AO 只會在動漫臉上壓出髒斑，大幅減弱。
        if (matObj.normalMap) matObj.normalScale.multiplyScalar(0.4);
        if (matObj.aoMap) matObj.aoMapIntensity = Math.min(matObj.aoMapIntensity, 0.35);
        if (matObj.color) {
          const warmTint = new THREE.Color(0xfff0e4);
          if (useSrgbOutput) warmTint.convertSRGBToLinear();
          matObj.color.multiply(warmTint);
        }
      } else if (look === 'hair') {
        // 髮絲保留法線層次（天使環），粗糙度維持不出硬切高光，避免髮絲閃粉。
        matObj.metalness = 0.0;
        matObj.roughness = Math.max(matObj.roughness || 0.62, 0.62);
        matObj.envMapIntensity = 0.5;
        if (matObj.normalMap) matObj.normalScale.multiplyScalar(0.7);
        if (matObj.aoMap) matObj.aoMapIntensity = Math.min(matObj.aoMapIntensity, 0.5);
      } else if (look === 'outfit') {
        matObj.envMapIntensity = 0.9;
        if (matObj.aoMap) matObj.aoMapIntensity = Math.min(matObj.aoMapIntensity, 0.6);
      } else if (look === 'glow' && /^Mat_/i.test(matObj.name) && !/^Mat_Wep_/i.test(matObj.name)) {
        // Build 247 角色發光核心：亮度拉到 1.8~2.6；Core_White 為純白內芯，光翼帶色外殼。
        if (!matObj.emissive || matObj.emissive.getHex() === 0) matObj.emissive = matObj.color.clone();
        if (/^Mat_Core/i.test(matObj.name)) { matObj.emissive.setHex(0xffffff); matObj.emissiveIntensity = 2.6; }
        else matObj.emissiveIntensity = Math.min(2.6, Math.max(matObj.emissiveIntensity || 0, 1.9));
        matObj.toneMapped = true;
      } else if (look === 'glow' && emStrength == null) {
        matObj.emissiveIntensity = Math.max(matObj.emissiveIntensity, 1.3);
      }
      applyHardSurfacePBR(matObj);
      if (look) {
        const charGlow = look === 'glow' && /^Mat_/i.test(matObj.name) && !/^Mat_Wep_/i.test(matObj.name);
        matObj.userData.szAnime = charGlow ? Object.assign({}, ANIME_LOOK.glow, { core: /^Mat_Core/i.test(matObj.name) ? 0.0 : 0.55 }) : ANIME_LOOK[look];
        if (clothPBR) {
          matObj.userData.szClothPBR = true;
          matObj.userData.szAnime = { ...ANIME_LOOK.outfit, floor: 0.43, rim: 0.24, pop: 0 };
        }
        applyAnimeLook(matObj);
      }
      return matObj;
    });

    const root = new THREE.Group();
    function buildNode(nodeIdx) {
      const nd = json.nodes[nodeIdx];
      const grp = new THREE.Group();
      grp.name = nd.name || '';
      if (nd.translation) grp.position.set(nd.translation[0], nd.translation[1], nd.translation[2]);
      if (nd.rotation) grp.quaternion.set(nd.rotation[0], nd.rotation[1], nd.rotation[2], nd.rotation[3]);
      if (nd.scale) grp.scale.set(nd.scale[0], nd.scale[1], nd.scale[2]);
      if (nd.mesh != null) {
        const meshDef = json.meshes[nd.mesh];
        (meshDef.primitives || []).forEach(prim => {
          const geo = new THREE.BufferGeometry();
          if (prim.attributes.POSITION != null) {
            const p = readAccessor(prim.attributes.POSITION);
            geo.setAttribute('position', new THREE.BufferAttribute(p.arr, p.itemSize));
          }
          if (prim.attributes.NORMAL != null) {
            const n = readAccessor(prim.attributes.NORMAL);
            geo.setAttribute('normal', new THREE.BufferAttribute(n.arr, n.itemSize));
          } else {
            geo.computeVertexNormals();
          }
          if (prim.attributes.TEXCOORD_0 != null) {
            const uv = readAccessor(prim.attributes.TEXCOORD_0);
            const uvAttr = new THREE.BufferAttribute(uv.arr, uv.itemSize);
            geo.setAttribute('uv', uvAttr);
            if (prim.attributes.TEXCOORD_1 == null) {
              geo.setAttribute('uv2', uvAttr);
            }
          }
          if (prim.attributes.TEXCOORD_1 != null) {
            const uv2 = readAccessor(prim.attributes.TEXCOORD_1);
            geo.setAttribute('uv2', new THREE.BufferAttribute(uv2.arr, uv2.itemSize));
          }
          if (prim.attributes.TANGENT != null) {
            const tan = readAccessor(prim.attributes.TANGENT);
            geo.setAttribute('tangent', new THREE.BufferAttribute(tan.arr, tan.itemSize));
          }
          if (prim.attributes.COLOR_0 != null) {
            const cAcc = json.accessors[prim.attributes.COLOR_0];
            const col = readAccessor(prim.attributes.COLOR_0);
            const vCnt = cAcc ? cAcc.count : Math.floor(col.arr.length / col.itemSize);
            const scale = (col.arr instanceof Float32Array) ? 1 : (cAcc && cAcc.componentType === 5121 ? (1 / 255) : (cAcc && cAcc.componentType === 5123 ? (1 / 65535) : 1));
            const rgb = new Float32Array(vCnt * 3);
            const stride = col.itemSize;
            for (let vi = 0; vi < vCnt; vi++) {
              rgb[vi * 3] = col.arr[vi * stride] * scale;
              rgb[vi * 3 + 1] = col.arr[vi * stride + 1] * scale;
              rgb[vi * 3 + 2] = col.arr[vi * stride + 2] * scale;
            }
            geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
          }
          if (prim.indices != null) {
            const ind = readAccessor(prim.indices);
            geo.setIndex(new THREE.BufferAttribute(ind.arr, 1));
          }
          const mat = (prim.material != null && materials[prim.material])
            ? materials[prim.material]
            : new THREE.MeshStandardMaterial({ color: 0xb0c4d8, metalness: 0.72, roughness: 0.28 });
          if (nd.name === 'Head_AnimeFace' && /^Mat_(Face|Skin)$/.test(mat.name)) smoothFaceNormals(geo);
          const mesh = new THREE.Mesh(geo, mat);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          grp.add(mesh);
        });
      }
      (nd.children || []).forEach(cIdx => grp.add(buildNode(cIdx)));
      return grp;
    }

    const sceneDef = (json.scenes && json.scenes[json.scene || 0]) || { nodes: json.nodes.map((_, i) => i) };
    (sceneDef.nodes || []).forEach(nIdx => root.add(buildNode(nIdx)));

    // 啟用頂點色 AO/Edge Wear（僅對非動漫 Toon、非發光的硬表面網格啟用；同材質若有未帶頂點色之子網格則補全白防黑）
    const matMeshes = new Map();
    root.traverse(o => {
      if (!o.isMesh || !o.material) return;
      let list = matMeshes.get(o.material);
      if (!list) { list = []; matMeshes.set(o.material, list); }
      list.push(o);
    });
    matMeshes.forEach((meshes, mat) => {
      if (mat.userData && (mat.userData.szToon || mat.userData.szAnime)) return;
      if (/Glow|Pulse|Signal|Trace|Prism|Core/i.test(mat.name || '')) return;
      const anyColor = meshes.some(m => !!(m.geometry && m.geometry.attributes && m.geometry.attributes.color));
      if (!anyColor) return;
      meshes.forEach(m => {
        if (!m.geometry.attributes.color && m.geometry.attributes.position) {
          const cnt = m.geometry.attributes.position.count;
          const white = new Float32Array(cnt * 3);
          white.fill(1.0);
          m.geometry.setAttribute('color', new THREE.BufferAttribute(white, 3));
        }
      });
      mat.vertexColors = true;
      mat.needsUpdate = true;
    });

    // Parse glTF 2.0 keyframe animations into root.userData.animClips for 60fps skeletal/node playback
    const animClips = {};
    (json.animations || []).forEach((anim, aIdx) => {
      const clipName = anim.name || ('anim_' + aIdx);
      const tracks = {};
      let maxTime = 0;
      const samplers = anim.samplers || [];
      (anim.channels || []).forEach(ch => {
        const tgt = ch && ch.target;
        if (!tgt || tgt.node == null || !tgt.path) return;
        const nodeDef = json.nodes && json.nodes[tgt.node];
        const nodeName = (nodeDef && nodeDef.name) || ('node_' + tgt.node);
        const samp = samplers[ch.sampler];
        if (!samp || samp.input == null || samp.output == null) return;
        const tData = readAccessor(samp.input);
        const vData = readAccessor(samp.output);
        if (!tData || !vData || !tData.arr.length) return;
        const dur = Number(tData.arr[tData.arr.length - 1]) || 0;
        if (dur > maxTime) maxTime = dur;
        if (!tracks[nodeName]) tracks[nodeName] = {};
        tracks[nodeName][tgt.path] = {
          times: tData.arr,
          values: vData.arr,
          itemSize: vData.itemSize || (tgt.path === 'rotation' ? 4 : 3),
          interpolation: samp.interpolation || 'LINEAR'
        };
      });
      animClips[clipName] = { name: clipName, duration: maxTime, tracks };
    });
    root.userData.animClips = animClips;
    root.userData.texturesReady = texPromises.length ? Promise.all(texPromises) : Promise.resolve([]);
    return root;
  }

  const _qA = new THREE.Quaternion();
  const _qB = new THREE.Quaternion();
  const _qOut = new THREE.Quaternion();

  function sampleTrack(track, t) {
    const times = track.times;
    const vals = track.values;
    const n = times.length;
    const k = track.itemSize;
    if (n === 0) return null;
    if (n === 1 || t <= times[0]) return vals.slice(0, k);
    if (t >= times[n - 1]) return vals.slice((n - 1) * k, n * k);

    let lo = 0, hi = n - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= t) lo = mid; else hi = mid;
    }
    const t0 = times[lo], t1 = times[hi];
    const alpha = (t1 > t0) ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0;
    const i0 = lo * k, i1 = hi * k;

    if (k === 4) {
      _qA.set(vals[i0], vals[i0 + 1], vals[i0 + 2], vals[i0 + 3]).normalize();
      _qB.set(vals[i1], vals[i1 + 1], vals[i1 + 2], vals[i1 + 3]).normalize();
      _qOut.copy(_qA).slerp(_qB, alpha).normalize();
      return [_qOut.x, _qOut.y, _qOut.z, _qOut.w];
    }
    const out = new Array(k);
    for (let c = 0; c < k; c++) {
      out[c] = vals[i0 + c] + (vals[i1 + c] - vals[i0 + c]) * alpha;
    }
    return out;
  }

  function sampleClip(key, clipName, timeSec) {
    const root = memCache[key];
    const clips = root && root.userData && root.userData.animClips;
    const clip = clips && clips[clipName];
    if (!clip) return null;
    const t = Math.max(0, Math.min(clip.duration || 0, timeSec || 0));
    const nodes = {};
    const names = Object.keys(clip.tracks);
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const tr = clip.tracks[name];
      nodes[name] = {
        pos: tr.translation ? sampleTrack(tr.translation, t) : null,
        quat: tr.rotation ? sampleTrack(tr.rotation, t) : null,
        scale: tr.scale ? sampleTrack(tr.scale, t) : null
      };
    }
    return { name: clip.name, duration: clip.duration, done: timeSec >= clip.duration, nodes };
  }

  function getNormalizedClone(key, targetLength = 0.85) {
    const tpl = memCache[key];
    if (!tpl) return null;
    const clone = tpl.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const sc = targetLength / maxDim;
    clone.scale.multiplyScalar(sc);
    clone.position.sub(center.multiplyScalar(sc));
    const wrap = new THREE.Group();
    wrap.add(clone);
    wrap.traverse(o => {
      if (o.isMesh || o.isLine || o.isPoints) {
        if (!o.userData) o.userData = {};
        o.userData.isGlbAsset = true;
        o.userData.sharedGeo = true;
        o.userData.sharedMat = true;
      }
    });
    return wrap;
  }

  async function importFile(key, file) {
    const buf = await file.arrayBuffer();
    const grp = parseGLB(buf);
    if (!grp) throw new Error('无法解析该 .glb 文件');
    memCache[key] = grp;
    await saveRaw(key, buf);
    return true;
  }

  function hasCustom(key) {
    return !!memCache[key];
  }

  function getRawClone(key) {
    const tpl = memCache[key];
    if (!tpl) return null;
    const clone = tpl.clone(true);
    clone.traverse(o => {
      if (o.isMesh) {
        if (!o.userData) o.userData = {};
        o.userData.isGlbAsset = true;
        o.userData.sharedGeo = true;
        // clone() 不帶 onBeforeCompile／defines，複製後必須重新套用動漫著色。
        if (o.material) o.material = applyAnimeLook(o.material.clone());
      }
    });
    return clone;
  }

  const ANIME_WALKER_IDS = ['vanguard', 'phantom', 'aegis', 'bastion', 'nova', 'umbra', 'solis', 'vulcan'];
  const BLENDER_WEAPON_IDS = ['ak47', 'm4a1', 'scar', 'mp5', 'vector', 'p90', 'm249', 'm870', 'm24', 'revolver357',
    'frostlance', 'stormmaw', 'starfall', 'sunwheel', 'stygian'];
  const pendingModels = new Map();
  const modelQueue = [];
  const modelStates = Object.create(null); // key -> 'loading' | 'ready' | 'error'
  const failedModels = new Map(); // key -> { fileName, eventName }
  let activeModelLoads = 0;

  function isConstrainedDevice() {
    const dev = window.SZ_DEVICE;
    return !!(dev?.isLowEnd || dev?.isIOS || dev?.isUltraLowEnd);
  }

  function hasRaw(key) {
    return !!memCache[key];
  }

  function getModelState(key) {
    if (hasRaw(key)) return 'ready';
    return modelStates[key] || (pendingModels.has(key) ? 'loading' : 'idle');
  }

  function getFailedKeys() {
    return Array.from(failedModels.keys());
  }

  function getActiveLoadCount() {
    return activeModelLoads + modelQueue.length;
  }

  // 直接双击 index.html 时，Chrome／Edge 不让网页读取本地模型，只放行 <script>；
  // 这时改读 models_local/ 里同一份模型的脚本版（由 tools/產生本機模型包.mjs 产生，只留在本机，不进线上包）
  let localReadBlocked = false;
  const localWaits = {};
  window.GameGLBLocal = (name, hash, b64) => { if (localWaits[name]) localWaits[name](hash, b64); };
  function fetchLocalPack(url) {
    const name = decodeURIComponent(url.split('?')[0].split('/').pop());
    return new Promise(resolve => {
      const tag = document.createElement('script');
      const done = buf => { clearTimeout(timer); delete localWaits[name]; tag.remove(); resolve(buf); };
      const timer = setTimeout(() => done(null), 30000);
      localWaits[name] = (hash, b64) => {
        if (MODEL_HASHES[name] && hash !== MODEL_HASHES[name]) return done(null);
        const bin = atob(b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        done(bytes.buffer);
      };
      tag.onerror = () => done(null);
      tag.src = 'models_local/' + encodeURIComponent(name) + '.js';
      document.head.appendChild(tag);
    });
  }

  async function fetchBuffer(url) {
    const isFile = typeof location !== 'undefined' && location.protocol === 'file:';
    // file:// 下 fetch 會被瀏覽器擋，改用 XHR 讀本地檔（WebView／本機直開皆可）。
    if (isFile && !/^https?:/i.test(url)) {
      const direct = localReadBlocked ? null : await new Promise(resolve => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'arraybuffer';
        xhr.timeout = 30000;
        xhr.onload = () => resolve((xhr.status === 200 || xhr.status === 0) ? xhr.response : null);
        xhr.onerror = xhr.ontimeout = xhr.onabort = () => resolve(null);
        xhr.send();
      });
      if (direct && direct.byteLength) return direct;
      const packed = await fetchLocalPack(url);
      if (packed) localReadBlocked = true;
      return packed;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) return null;
      const ct = (response.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) return null;
      return await response.arrayBuffer();
    } finally {
      clearTimeout(timer);
    }
  }

  // 模型內容雜湊表（由 tools/優化3D模型管線.py 產生）：僅異動檔案會換 ?v= 雜湊，未改動模型跨版號續用 SW 獨立快取。
  const MODEL_HASHES = Object.freeze({
    'armor_aegis.glb': 'd37e0bb9',
    'armor_bastion.glb': '27fcfc75',
    'armor_nova.glb': '21338db9',
    'armor_phantom.glb': '5d534388',
    'armor_solis.glb': '50d8911f',
    'armor_umbra.glb': '256962fe',
    'armor_vanguard.glb': '6a62556f',
    'armor_vulcan.glb': '5092f9f2',
    'attachment_acog_4x.glb': '5b73d8c1',
    'attachment_angled.glb': 'ea768782',
    'attachment_apex_vert.glb': '9cd2051f',
    'attachment_bipod_grip.glb': '206303db',
    'attachment_carbon_match.glb': 'ceb8a694',
    'attachment_carbon_ultralight.glb': '04b9808e',
    'attachment_compensator.glb': 'bdf47870',
    'attachment_cyber_chassis.glb': '969c1ef8',
    'attachment_dual_drum.glb': 'c258b913',
    'attachment_extended.glb': 'e0b23d98',
    'attachment_fast_pull.glb': '99c0493d',
    'attachment_flash_hider.glb': 'fdc234ac',
    'attachment_gyro_stab.glb': 'c5f4ea7e',
    'attachment_heavy_brake.glb': '4c68510f',
    'attachment_heavy_fluted.glb': '9c7f2584',
    'attachment_holo_2x.glb': '82575b5e',
    'attachment_holo_prism_3x.glb': '2f7f3a5d',
    'attachment_laser.glb': '3f52a72b',
    'attachment_lpvo_6x.glb': '71b42f55',
    'attachment_mag_drum.glb': 'c0240be7',
    'attachment_mag_ext.glb': '81761813',
    'attachment_mag_fast.glb': '3d0d0888',
    'attachment_mag_quantum.glb': '7b0b6b00',
    'attachment_mag_std.glb': 'd1e065e4',
    'attachment_mlok_carbon.glb': 'ea999a33',
    'attachment_picatinny_quad.glb': 'c4a3b504',
    'attachment_plasma_amp.glb': '4c4e811e',
    'attachment_quantum_60_mag.glb': '64a47d4f',
    'attachment_quantum_sil.glb': 'bb28834c',
    'attachment_rail_overdrive.glb': 'd33bcbe4',
    'attachment_recoil_buffer.glb': '645fedad',
    'attachment_red_dot.glb': 'd8d6e300',
    'attachment_reflex_coyote.glb': 'ae42d200',
    'attachment_short_cqb.glb': 'd40e89d5',
    'attachment_skeleton_fold.glb': '7fd228e1',
    'attachment_smart_target_6x.glb': 'e8924d0a',
    'attachment_sniper_cheek.glb': '6f5f8a35',
    'attachment_star_core_mag.glb': 'bcfbfd85',
    'attachment_stubby_ergo.glb': '7afcad81',
    'attachment_suppressor.glb': '4358fe05',
    'attachment_thermal_8x.glb': 'd588f5b4',
    'attachment_titan_brake.glb': '348ea07f',
    'attachment_transparent_45.glb': '617981d3',
    'attachment_tri_laser_rail.glb': '6a76699f',
    'attachment_vertical.glb': '80222eb1',
    'attachment_void_suppressor.glb': '359a6dfc',
    'helmet_aegis.glb': '92319bc5',
    'helmet_bastion.glb': '1b12aa94',
    'helmet_nova.glb': 'acb07b93',
    'helmet_phantom.glb': '96dfbcf9',
    'helmet_solis.glb': 'f04ae663',
    'helmet_umbra.glb': '85278aca',
    'helmet_vanguard.glb': 'ec42bfd6',
    'helmet_vulcan.glb': 'a50ccce4',
    'knife_switch_anim.glb': 'bc17492d',
    'walker_aegis.glb': 'cfc45efd',
    'walker_aegis_gold.glb': '647b9208',
    'walker_aegis_red.glb': 'c6aa5126',
    'walker_bastion.glb': '6dbf9637',
    'walker_bastion_gold.glb': 'c6270556',
    'walker_bastion_red.glb': '4004ed22',
    'walker_nova.glb': '52bcbe33',
    'walker_phantom.glb': 'c79b65d3',
    'walker_phantom_gold.glb': 'd9512bf0',
    'walker_phantom_red.glb': 'ba1e9f14',
    'walker_solis.glb': 'b55b2997',
    'walker_umbra.glb': '33c30f54',
    'walker_vanguard.glb': '1e36355d',
    'walker_vanguard_gold.glb': '077f54f4',
    'walker_vanguard_red.glb': '69758e74',
    'walker_vulcan.glb': '3897811c',
    'weapon_ak47.glb': '2f64d391',
    'weapon_frostlance.glb': '7503a302',
    'weapon_m24.glb': '4a701bb8',
    'weapon_m249.glb': '38b8c60f',
    'weapon_m4a1.glb': 'de4ca0a8',
    'weapon_m870.glb': '00cd467f',
    'weapon_mp5.glb': 'f7863683',
    'weapon_p90.glb': 'f113c3d1',
    'weapon_revolver357.glb': '8629dc02',
    'weapon_scar.glb': '9c5d648b',
    'weapon_starfall.glb': 'a071481b',
    'weapon_stormmaw.glb': '45c72f5c',
    'weapon_stygian.glb': '49a8ce84',
    'weapon_sunwheel.glb': 'e8fa8863',
    'weapon_vector.glb': '6291cab4'
  });

  function getModelVersionTag(fileName) {
    return MODEL_HASHES[fileName] || String(window.GameData?.APP_BUILD || 313);
  }

  async function loadModel(key, fileName, eventName, bustCache = false) {
    if (hasRaw(key)) {
      modelStates[key] = 'ready';
      failedModels.delete(key);
      return true;
    }
    modelStates[key] = 'loading';
    window.dispatchEvent(new CustomEvent('glbAssetLoading', { detail: { key, fileName, pending: getActiveLoadCount() } }));
    const fastOrigin = window.GameNet?.getFastestHttpOrigin?.() || 'https://eclipse-echo-cn.ryanuu46.workers.dev';
    const verTag = getModelVersionTag(fileName);
    const retrySuffix = bustCache ? ('&r=' + Date.now()) : '';
    const assetPath = 'models/' + fileName + '?v=' + verTag + retrySuffix;
    // 直開檔案也先使用專案內模型，避免載入雲端舊版。
    const candidates = [assetPath];
    const remoteUrl = fastOrigin.replace(/\/+$/, '') + '/' + assetPath;
    if (typeof location === 'undefined' || !remoteUrl.startsWith(location.origin + '/')) candidates.push(remoteUrl);
    for (const url of candidates) {
      try {
        const buffer = await fetchBuffer(url);
        if (hasRaw(key)) {
          modelStates[key] = 'ready';
          failedModels.delete(key);
          return true;
        }
        const group = buffer && parseGLB(buffer);
        if (!group) continue;
        if (group.userData && group.userData.texturesReady) {
          await Promise.race([group.userData.texturesReady, new Promise(r => setTimeout(r, 1200))]);
        }
        memCache[key] = group;
        modelStates[key] = 'ready';
        failedModels.delete(key);
        window.dispatchEvent(new CustomEvent(eventName, { detail: { key } }));
        window.dispatchEvent(new CustomEvent('blenderAssetsReady', { detail: { key } }));
        return true;
      } catch {}
    }
    modelStates[key] = 'error';
    failedModels.set(key, { fileName, eventName });
    window.dispatchEvent(new CustomEvent('glbAssetError', { detail: { key, fileName } }));
    return false;
  }

  function drainModelQueue() {
    const limit = isConstrainedDevice() ? 2 : 5;
    while (activeModelLoads < limit && modelQueue.length) {
      const { key, fileName, eventName, bustCache, resolve } = modelQueue.shift();
      activeModelLoads++;
      loadModel(key, fileName, eventName, bustCache).catch(() => false).then(loaded => {
        activeModelLoads--;
        pendingModels.delete(key);
        resolve(loaded);
        drainModelQueue();
      });
    }
  }

  function queueModel(key, fileName, eventName, bustCache = false) {
    if (hasRaw(key)) return Promise.resolve(true);
    if (pendingModels.has(key)) return pendingModels.get(key);
    modelStates[key] = 'loading';
    const pending = new Promise(resolve => modelQueue.push({ key, fileName, eventName, bustCache, resolve }));
    pendingModels.set(key, pending);
    drainModelQueue();
    return pending;
  }

  function retryFailed(keys) {
    const targets = Array.isArray(keys) && keys.length
      ? keys.filter(k => failedModels.has(k))
      : Array.from(failedModels.keys());
    if (!targets.length) return Promise.resolve([]);
    return Promise.all(targets.map(key => {
      const meta = failedModels.get(key);
      if (!meta) return Promise.resolve(false);
      failedModels.delete(key);
      return queueModel(key, meta.fileName, meta.eventName, true);
    }));
  }

  function getOperatorSkinAssetKey(skinId) {
    const sk = skinId && window.GameData?.OPERATOR_SKINS?.[skinId];
    if (!sk || !sk.modelFile) return null;
    return sk.modelKey || ('walker_skin_' + sk.id);
  }

  function ensureOperatorSkinLoaded(skinId) {
    const sk = skinId && window.GameData?.OPERATOR_SKINS?.[skinId];
    if (!sk || !sk.modelFile) return Promise.resolve(false);
    return queueModel(getOperatorSkinAssetKey(skinId), sk.modelFile, 'animeWalkersReady');
  }

  function ensureWalkerLoaded(id) {
    if (!ANIME_WALKER_IDS.includes(id)) return Promise.resolve(false);
    return Promise.all([
      // 頭盔 GLB 交付後由 EquipmentVisuals.helmetKits 開啟，避免缺檔時空請求。
      window.EquipmentVisuals?.helmetKits && queueModel('helmet_' + id, 'helmet_' + id + '.glb', 'walkerArmorReady'),
      queueModel('armor_' + id, 'armor_' + id + '.glb', 'walkerArmorReady'),
      queueModel('walker_' + id, 'walker_' + id + '.glb', 'animeWalkersReady')
    ]).then(results => results[2]);
  }

  function ensureWeaponLoaded(id) {
    if (!BLENDER_WEAPON_IDS.includes(id)) return Promise.resolve(false);
    return queueModel('builtin_weapon_' + id, 'weapon_' + id + '.glb', 'blenderWeaponsReady');
  }

  // 配件與獨立彈匣模型：原點即裝配面，鍵名 part_<id>。
  function ensurePartLoaded(id) {
    if (!id || id === 'none' || !/^[a-z0-9_]+$/.test(id)) return Promise.resolve(false);
    return queueModel('part_' + id, 'attachment_' + id + '.glb', 'blenderWeaponsReady');
  }

  // 近戰刀模：保留原尺寸與原點（握把落在各刀 handleZ），鍵名 builtin_<刀款>。
  function ensureKnifeLoaded(id) {
    // 当前刀身由 createKnifeModel 生成。只下载明确配置了独立文件的刀款。
    const file = window.GameData?.KNIFE_SKINS?.[id]?.modelFile;
    if (!file) return Promise.resolve(false);
    return queueModel('builtin_' + id, file, 'knifeModelReady');
  }

  function loadKnifeAnimation() {
    return queueModel('anim_knife_switch', 'knife_switch_anim.glb', 'knifeSwitchAnimReady');
  }

  // 保留完整預載入口供資產驗收使用，遊戲開啟時只先載入當前裝備。
  function preloadAnimeWalkers() {
    return Promise.all([
      ...ANIME_WALKER_IDS.map(ensureWalkerLoaded),
      ...BLENDER_WEAPON_IDS.map(ensureWeaponLoaded),
      ...Object.keys(window.GameData?.KNIFE_SKINS || {}).filter(id => GameData.KNIFE_SKINS[id].modelFile).map(ensureKnifeLoaded),
      loadKnifeAnimation(),
    ]);
  }

  async function preloadEquippedModels() {
    let eqWalker = 'phantom', eqOpSkin = 'op_default', eqWeapon = 'ak47', eqKnife = 'knife_default', eqParts = [];
    try {
      const sv = window.GameStorage && GameStorage.get && GameStorage.get();
      if (sv && sv.equippedOperator && ANIME_WALKER_IDS.includes(sv.equippedOperator)) eqWalker = sv.equippedOperator;
      eqOpSkin = (sv && sv.operatorSkinsByWalker && sv.operatorSkinsByWalker[eqWalker]) || (sv && sv.equippedOperatorSkin) || 'op_default';
      if (sv && sv.equippedWeapon && BLENDER_WEAPON_IDS.includes(sv.equippedWeapon)) eqWeapon = sv.equippedWeapon;
      eqKnife = window.GameData?.resolveKnifeId?.(sv?.equippedKnife) || eqKnife;
      eqParts = Object.values(sv?.weaponMods?.[eqWeapon] || {});
    } catch { }

    const walker = ensureWalkerLoaded(eqWalker).then(loaded => {
      const base = window.GameData?.WALKER_BASE?.[eqWalker];
      if (!loaded && base) return ensureWalkerLoaded(base);
    });
    const skinTask = getOperatorSkinAssetKey(eqOpSkin) ? ensureOperatorSkinLoaded(eqOpSkin) : Promise.resolve(false);
    await Promise.all([walker, skinTask, ensureWeaponLoaded(eqWeapon), loadKnifeAnimation(), ensureKnifeLoaded(eqKnife), ...eqParts.map(ensurePartLoaded)]);
  }

  // Auto-load user-imported .glb models + built-in Blender Anime Walkers on startup
  if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
      loadAllSaved().catch(() => {});
      preloadEquippedModels().catch(() => {});
    });
  }

  function clearCache() {
    for (const k of Object.keys(memCache)) delete memCache[k];
    for (const k of Object.keys(modelStates)) delete modelStates[k];
    pendingModels.clear();
    failedModels.clear();
    sharedTextures.clear();
  }

  return { importFile, deleteRaw, hasCustom, hasRaw, getModelState, getFailedKeys, getActiveLoadCount, retryFailed, getNormalizedClone, getRawClone, loadAllSaved, preloadAnimeWalkers, ensureWalkerLoaded, ensureOperatorSkinLoaded, getOperatorSkinAssetKey, ensureWeaponLoaded, ensurePartLoaded, ensureKnifeLoaded, sampleClip, ANIME_CEL_GLSL, TOON_CEL_GLSL, TOON_LOOK, toonGradient, applyAnimeLook, parseGLB, clearCache, MODEL_HASHES, getModelVersionTag };
})();
