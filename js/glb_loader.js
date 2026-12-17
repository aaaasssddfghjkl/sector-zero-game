// Lightweight Zero-Dependency Binary GLB 2.0 Loader + IndexedDB Custom 3D Model Registry
// Lets players & creators drop ANY standard .glb 3D model for guns, knives, or walkers (100% offline/APK compatible!)
window.GameGLB = (function () {
  const DB_NAME = 'eclipse_echo_glb_v1';
  const STORE = 'models';
  const memCache = {}; // key -> THREE.Group (normalized template)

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
  // 二次元角色與霓虹部件的著色調整：floor＝暗部亮度下限（不讓寫實陰影與 AO 把動漫臉打髒）、
  // rim＝柔和輪廓光、pop＝色調映射後補回的自發光，避免 ACES 把光環／浮翼／槍身霓虹壓灰。
  const ANIME_LOOK = {
    face: { floor: 0.56, rim: 0.16, pop: 0.30 },
    outfit: { floor: 0.36, rim: 0.22, pop: 0.38 },
    glow: { floor: 0.0, rim: 0.0, pop: 0.45 }
  };
  function animeLookOf(name, hasEmissiveMap) {
    if (/Mat_Wep_(Glow|Pulse|Signal)/i.test(name) || (/Mat_Wep_Body/i.test(name) && hasEmissiveMap)) return 'glow';
    if (/Mat_Wep_/i.test(name)) return null;
    if (/skin|face|hair|eye|lash|blush|mouth/i.test(name)) return 'face';
    if (/^Mat_(Pulse|Glow)$/i.test(name)) return 'glow';
    // 角色其餘 Mat_ 表面（Gold／Lining／Snow 及原創新配件如護目鏡、目鏡、紡錘、塔盾）一律套服裝著色，避免逆光暗處發黑。
    if (/^Mat_/i.test(name)) return 'outfit';
    return null;
  }
  function animeLookCompile(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>', `
      {
        vec3 szBase = diffuseColor.rgb;
        float szFloor = SZ_ANIME_FLOOR * (1.0 - 0.5 * metalnessFactor);
        gl_FragColor.rgb = max(gl_FragColor.rgb, szBase * szFloor + totalEmissiveRadiance);
        float szRim = pow(1.0 - saturate(dot(geometry.normal, geometry.viewDir)), 3.0);
        gl_FragColor.rgb += szBase * szRim * SZ_ANIME_RIM;
      }
      #include <tonemapping_fragment>
      gl_FragColor.rgb += totalEmissiveRadiance * SZ_ANIME_POP;
    `);
  }
  // 材質 clone() 不會帶走 defines／onBeforeCompile，複製後必須重新套用。
  function applyAnimeLook(mat) {
    const cfg = mat && mat.userData && mat.userData.szAnime;
    if (!cfg || !mat.isMeshStandardMaterial) return mat;
    mat.defines = Object.assign({}, mat.defines, {
      SZ_ANIME_FLOOR: cfg.floor.toFixed(3),
      SZ_ANIME_RIM: cfg.rim.toFixed(3),
      SZ_ANIME_POP: cfg.pop.toFixed(3)
    });
    mat.onBeforeCompile = animeLookCompile;
    mat.needsUpdate = true;
    return mat;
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
      const byteOff = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const count = acc.count * nComp;
      const raw = new Ctor(buffer, byteOff, count);
      return { arr: new Ctor(raw), itemSize: nComp };
    }

    // Load embedded textures (PNG/JPEG)
    const isMobTex = !!(typeof window !== 'undefined' && window.SZ_DEVICE && (window.SZ_DEVICE.isMobile || window.SZ_DEVICE.isLowEnd));
    const textures = (json.textures || []).map(tex => {
      try {
        const imgDef = json.images && json.images[tex.source];
        if (!imgDef || imgDef.bufferView == null) return null;
        const bv = json.bufferViews[imgDef.bufferView];
        const bytes = new Uint8Array(buffer, binStart + (bv.byteOffset || 0), bv.byteLength);
        const blob = new Blob([bytes], { type: imgDef.mimeType || 'image/png' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        const t = new THREE.Texture(img);
        t.flipY = false;
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.generateMipmaps = true;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.magFilter = THREE.LinearFilter;
        t.anisotropy = isMobTex ? 4 : 8;
        img.onload = () => { t.needsUpdate = true; URL.revokeObjectURL(url); };
        img.src = url;
        return t;
      } catch { return null; }
    });

    const useSrgbOutput = !!(typeof window !== 'undefined' && window.SZ_RENDER_SRGB_OUTPUT);
    const colorEncoding = useSrgbOutput ? THREE.sRGBEncoding : THREE.LinearEncoding;
    const toSRGB = c => Math.pow(Math.max(0, Math.min(1, c)), 1 / 2.2);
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
      const matObj = new THREE.MeshStandardMaterial(opts);
      matObj.name = m.name || '';
      const look = animeLookOf(matObj.name, !!matObj.emissiveMap);
      if (look === 'face') {
        matObj.metalness = 0.0;
        matObj.roughness = Math.max(matObj.roughness || 0.62, 0.62);
        matObj.envMapIntensity = 0.35;
        // 臉部法線與 AO 只會在動漫臉上壓出髒斑，大幅減弱。
        if (matObj.normalMap) matObj.normalScale.multiplyScalar(0.4);
        if (matObj.aoMap) matObj.aoMapIntensity = Math.min(matObj.aoMapIntensity, 0.35);
        if (matObj.color) matObj.color.multiply(new THREE.Color(0xfff0e4));
      } else if (look === 'outfit') {
        matObj.envMapIntensity = 0.9;
        if (matObj.aoMap) matObj.aoMapIntensity = Math.min(matObj.aoMapIntensity, 0.6);
        if (matObj.emissiveMap && emStrength == null) matObj.emissiveIntensity = 1.3;
      } else if (look === 'glow' && emStrength == null) {
        matObj.emissiveIntensity = Math.max(matObj.emissiveIntensity, 1.3);
      }
      if (look) {
        matObj.userData.szAnime = ANIME_LOOK[look];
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
          if (prim.indices != null) {
            const ind = readAccessor(prim.indices);
            geo.setIndex(new THREE.BufferAttribute(ind.arr, 1));
          }
          const mat = (prim.material != null && materials[prim.material])
            ? materials[prim.material]
            : new THREE.MeshStandardMaterial({ color: 0xb0c4d8, metalness: 0.72, roughness: 0.28 });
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
  const BLENDER_WEAPON_IDS = ['ak47', 'm4a1', 'scar', 'mp5', 'vector', 'p90', 'm249', 'm870', 'm24', 'revolver357'];
  let walkersPreloaded = false;
  async function preloadAnimeWalkers() {
    if (walkersPreloaded) return;
    walkersPreloaded = true;
    const isFile = typeof location !== 'undefined' && location.protocol === 'file:';
    const fastOrigin = (window.GameNet && GameNet.getFastestHttpOrigin) ? GameNet.getFastestHttpOrigin() : 'https://eclipse-echo-cn.ryanuu46.workers.dev';
    const cloudBase = fastOrigin.replace(/\/+$/, '') + '/models/';

    const verTag = '?v=' + ((window.GameData && GameData.APP_BUILD) || 195);
    async function fetchModel(key, fileName, evtName) {
      if (memCache[key]) return;
      const urls = isFile ? [cloudBase + fileName + verTag] : ['models/' + fileName + verTag, cloudBase + fileName + verTag];
      for (const u of urls) {
        try {
          const resp = await fetch(u, { cache: 'default' });
          if (!resp.ok) continue;
          const buf = await resp.arrayBuffer();
          const grp = parseGLB(buf);
          if (grp) {
            memCache[key] = grp;
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent(evtName, { detail: { key } }));
              window.dispatchEvent(new CustomEvent('blenderAssetsReady', { detail: { key } }));
            }
            break;
          }
        } catch {}
      }
    }

    const dev = (typeof window !== 'undefined' && window.SZ_DEVICE) || { isMobile: false, isLowEnd: false, isUltraLowEnd: false };
    if (!dev.isMobile) {
      // Desktop: fast parallel preload
      await Promise.all([
        ...ANIME_WALKER_IDS.map(id => fetchModel('walker_' + id, 'walker_' + id + '.glb', 'animeWalkersReady')),
        fetchModel('anim_knife_switch', 'knife_switch_anim.glb', 'knifeSwitchAnimReady')
      ]);
      await Promise.all(BLENDER_WEAPON_IDS.map(id => fetchModel('builtin_weapon_' + id, 'weapon_' + id + '.glb', 'blenderWeaponsReady')));
      return;
    }

    // Mobile / Low-End: strictly prioritize equipped walker + weapon first, then stream rest sequentially to avoid OOM spikes!
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    let eqWalker = 'phantom', eqWeapon = 'ak47';
    try {
      const sv = window.GameStorage && GameStorage.get && GameStorage.get();
      if (sv && sv.equippedOperator && ANIME_WALKER_IDS.includes(sv.equippedOperator)) eqWalker = sv.equippedOperator;
      if (sv && sv.equippedWeapon && BLENDER_WEAPON_IDS.includes(sv.equippedWeapon)) eqWeapon = sv.equippedWeapon;
    } catch { }

    await fetchModel('walker_' + eqWalker, 'walker_' + eqWalker + '.glb', 'animeWalkersReady');
    // 第二梯队行者正式模型未上线时，补载其基底骨架（models.js 会套原生色票）
    const eqBase = window.GameData && GameData.WALKER_BASE && GameData.WALKER_BASE[eqWalker];
    if (eqBase && !memCache['walker_' + eqWalker]) await fetchModel('walker_' + eqBase, 'walker_' + eqBase + '.glb', 'animeWalkersReady');
    await sleep(120);
    await fetchModel('anim_knife_switch', 'knife_switch_anim.glb', 'knifeSwitchAnimReady');
    await sleep(120);
    await fetchModel('builtin_weapon_' + eqWeapon, 'weapon_' + eqWeapon + '.glb', 'blenderWeaponsReady');
    await sleep(250);

    const restWeapons = BLENDER_WEAPON_IDS.filter(id => id !== eqWeapon);
    const isConstrained = !!(dev.isLowEnd || dev.isIOS || dev.isUltraLowEnd);
    const coreWeapons = isConstrained ? ['ak47', 'm4a1', 'mp5'] : restWeapons;
    for (const id of coreWeapons) {
      if (id === eqWeapon) continue;
      await fetchModel('builtin_weapon_' + id, 'weapon_' + id + '.glb', 'blenderWeaponsReady');
      await sleep(120);
    }

    if (isConstrained) {
      return;
    }

    for (const id of ANIME_WALKER_IDS) {
      if (id === eqWalker) continue;
      await fetchModel('walker_' + id, 'walker_' + id + '.glb', 'animeWalkersReady');
      await sleep(140);
    }
  }

  // Auto-load user-imported .glb models + built-in Blender Anime Walkers on startup
  if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
      loadAllSaved().catch(() => {});
      preloadAnimeWalkers().catch(() => {});
    });
  }

  return { importFile, deleteRaw, hasCustom, getNormalizedClone, getRawClone, loadAllSaved, preloadAnimeWalkers, sampleClip };
})();
