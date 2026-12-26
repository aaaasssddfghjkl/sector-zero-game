// 星蝕回響：斷層協議 · 五區城市、靶場與收藏室
window.GameMap = (function () {
  // 五张突袭地图的外形、地点、撤离点与传送门；选图预览（tac_map.js）也读这里
  const MEGA_SHAPE_SPECS = {
    cargo_bay: {
      shapeLabel: '',
      halfX: 480,
      halfZ: 260,
      cutouts: [],
      outlinePoly: [[-480, -260], [480, -260], [480, 260], [-480, 260]],
      playerSpawns: [[-410, 175], [410, 185], [-400, -180], [395, -175], [-195, 210], [210, -210]],
      poiRoster: [
        { id: 'core', name: '⚡ 中央量子金库', x: 0, z: 0, color: '#ffd038', tier: 2 },
        { id: 'west_pier', name: '⚓ 西港区货柜码头', x: -355, z: 125, color: '#38d986', tier: 2 },
        { id: 'lab', name: '🧬 西北科研学院', x: -290, z: -155, color: '#38a8ff', tier: 2 },
        { id: 'airfield', name: '✈️ 北翼航空跑道', x: 75, z: -168, color: '#2cf4ff', tier: 2 },
        { id: 'datacenter', name: '💻 东北云端机房', x: 355, z: -135, color: '#c070ff', tier: 2 },
        { id: 'armory', name: '🔫 东区军械兵工厂', x: 385, z: 45, color: '#ff6b81', tier: 2 },
        { id: 'radar', name: '🛰️ 东南深空雷达站', x: 280, z: 185, color: '#ffd038', tier: 2 },
        { id: 'dock', name: '📦 南湾海堤转运站', x: -75, z: 190, color: '#18ffa8', tier: 1 },
        { id: 'apartments', name: '🏢 西湾星港公寓区', x: -390, z: -45, color: '#94a3b8', tier: 1 }
      ],
      extractPoints: [
        { name: '🟢 西湾渔港撤离点 (6s)', x: -442, z: 115, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🟢 东端海运撤离点 (6s)', x: 442, z: -115, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🔐 北跑道雷达撤离 (4s)', x: -18, z: -232, exType: 'lever', duration: 4.0, ringCol: 0xc070ff, beamCol: 0xc070ff },
        { name: '💰 南堤付费专机撤离 (3s · ✦5,000)', x: 140, z: 232, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 },
        { name: '🟢 西北悬崖信标 (6s)', x: -435, z: -215, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '💰 东南游艇快撤 (3s · ✦5,000)', x: 435, z: 215, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 }
      ],
      portals: [
        { a: [-310, -10], b: [310, 10], color: 0x2cf4ff, name: '横跨东西裂隙门' },
        { a: [-160, 155], b: [160, -155], color: 0xd066ff, name: '对角快穿裂隙门' }
      ]
    },
    frost_harbor: {
      shapeLabel: '',
      halfX: 430,
      halfZ: 380,
      cutouts: [
        { minX: 110, maxX: 430, minZ: -380, maxZ: -60, name: '北冰裂渊（悬崖禁区）' }
      ],
      outlinePoly: [[-430, -380], [110, -380], [110, -60], [430, -60], [430, 380], [-430, 380]],
      playerSpawns: [[-360, -305], [45, -310], [-365, 310], [360, 305], [355, 20], [-210, 165]],
      poiRoster: [
        { id: 'core', name: '❄️ 中央破冰核心馆', x: 0, z: 0, color: '#38e8ff', tier: 2 },
        { id: 'shipyard', name: '⛵ 北极破冰船坞', x: -45, z: -285, color: '#38bdf8', tier: 2 },
        { id: 'biolab', name: '🔬 西北低温科研院', x: -305, z: -270, color: '#18ffa8', tier: 2 },
        { id: 'cryo', name: '🧊 西翼冻库仓储', x: -335, z: 15, color: '#a5f3fc', tier: 2 },
        { id: 'dorm', name: '🏠 西南科考宿舍', x: -295, z: 275, color: '#94a3b8', tier: 1 },
        { id: 'rig', name: '🛢️ 南海极地钻井平台', x: -20, z: 295, color: '#ffd038', tier: 2 },
        { id: 'aurora', name: '📡 东南极光雷达阵', x: 315, z: 275, color: '#c070ff', tier: 2 },
        { id: 'outpost', name: '🛡️ 东湾破冰峭壁哨所', x: 325, z: 45, color: '#ff6b81', tier: 2 },
        { id: 'glacier', name: '⛏️ 裂渊冰桥观测点', x: -165, z: -135, color: '#38e8ff', tier: 2 }
      ],
      extractPoints: [
        { name: '🟢 北岬破冰艇撤离 (6s)', x: -215, z: -342, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🟢 西南冰原缆车撤离 (6s)', x: -385, z: 335, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🔐 东半岛雷达雪橇撤离 (4s)', x: 385, z: 15, exType: 'lever', duration: 4.0, ringCol: 0xc070ff, beamCol: 0xc070ff },
        { name: '💰 南极钻井付费直升机 (3s · ✦5,000)', x: 135, z: 342, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 },
        { name: '💰 东南极光站专机快撤 (3s · ✦5,000)', x: 385, z: 335, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 }
      ],
      portals: [
        { a: [-255, -245], b: [255, 225], color: 0x38e8ff, name: 'L型冰原极速裂隙门' },
        { a: [-275, 225], b: [25, -235], color: 0xc070ff, name: '南北科研裂隙门' }
      ]
    },
    red_reactor: {
      shapeLabel: '',
      halfX: 260,
      halfZ: 480,
      cutouts: [],
      outlinePoly: [[-260, -480], [260, -480], [260, 480], [-260, 480]],
      playerSpawns: [[-185, 415], [185, 410], [-180, -415], [185, -410], [-210, 145], [210, -145]],
      poiRoster: [
        { id: 'core', name: '☢️ 赤红反应堆核心', x: 0, z: 0, color: '#ff5500', tier: 3 },
        { id: 'substation', name: '⚡ 北坝聚变变电站', x: -35, z: -385, color: '#ffd038', tier: 2 },
        { id: 'mine', name: '🏗️ 西北深井矿脉区', x: -165, z: -275, color: '#ffb800', tier: 2 },
        { id: 'refinery', name: '🛢️ 东北重油精炼厂', x: 165, z: -245, color: '#ff4d66', tier: 2 },
        { id: 'fuel', name: '🔥 西崖高压燃料库', x: -180, z: -35, color: '#ff6b35', tier: 2 },
        { id: 'turbine', name: '🔧 东谷涡轮机房', x: 175, z: 35, color: '#38a8ff', tier: 2 },
        { id: 'hazmat', name: '🚒 西南应急抢险站', x: -165, z: 245, color: '#18ffa8', tier: 1 },
        { id: 'ctrl', name: '📡 东南工业控制塔', x: 165, z: 275, color: '#c070ff', tier: 2 },
        { id: 'scrap', name: '🏭 南谷废料回收场', x: 25, z: 385, color: '#94a3b8', tier: 2 }
      ],
      extractPoints: [
        { name: '🟢 北大坝顶高速撤离 (6s)', x: -110, z: -442, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🟢 南峡谷货运撤离点 (6s)', x: 110, z: 442, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🔐 西峡谷雷达矿车撤离 (4s)', x: -222, z: 120, exType: 'lever', duration: 4.0, ringCol: 0xc070ff, beamCol: 0xc070ff },
        { name: '💰 东崖付费货运索道 (3s · ✦5,000)', x: 222, z: -120, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 },
        { name: '🟢 东北炼油塔信标 (6s)', x: 210, z: -420, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '💰 西南废料场快撤 (3s · ✦5,000)', x: -210, z: 420, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 }
      ],
      portals: [
        { a: [-90, -335], b: [90, 335], color: 0xff7a18, name: '纵贯南北裂隙门' },
        { a: [130, -165], b: [-130, 165], color: 0xffd038, name: '峡谷中段裂隙门' }
      ]
    },
    sand_citadel: {
      shapeLabel: '',
      halfX: 440,
      halfZ: 370,
      cutouts: [
        { minX: -440, maxX: -160, minZ: 100, maxZ: 370, name: '西南流沙断崖（禁区）' },
        { minX: 160, maxX: 440, minZ: 100, maxZ: 370, name: '东南流沙断崖（禁区）' }
      ],
      outlinePoly: [[-440, -370], [440, -370], [440, 100], [160, 100], [160, 370], [-160, 370], [-160, 100], [-440, 100]],
      playerSpawns: [[-375, -305], [375, -305], [-375, 40], [375, 40], [0, 325], [0, -325]],
      poiRoster: [
        { id: 'core', name: '☀️ 太阳方尖圣殿', x: 0, z: 0, color: '#ffb838', tier: 3 },
        { id: 'ruins', name: '🏰 西北古代断层遗址', x: -335, z: -265, color: '#e8a838', tier: 3 },
        { id: 'airstrip', name: '🛫 沙海北部空港', x: -45, z: -275, color: '#2cf4ff', tier: 2 },
        { id: 'pump', name: '🛢️ 东北沙漠输油泵站', x: 325, z: -265, color: '#ff922b', tier: 2 },
        { id: 'oasis', name: '🌴 西翼绿洲战术旅社', x: -345, z: -30, color: '#18ffa8', tier: 2 },
        { id: 'camp', name: '⚔️ 东翼佣兵要塞营地', x: 345, z: -25, color: '#ff5e3a', tier: 2 },
        { id: 'bazaar', name: '🏛️ 中南黄金穹顶集市', x: -45, z: 165, color: '#ffd038', tier: 2 },
        { id: 'caravan', name: '📦 南峡商队转运关隘', x: 55, z: 295, color: '#94a3b8', tier: 2 },
        { id: 'dune_radar', name: '📡 北高台沙尘哨塔', x: 185, z: -165, color: '#c070ff', tier: 2 }
      ],
      extractPoints: [
        { name: '🟢 西绿洲沙丘撤离 (6s)', x: -395, z: -135, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🟢 东泵站沙海撤离 (6s)', x: 395, z: -135, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🔐 南峡谷T口雷达撤离 (4s)', x: 0, z: 332, exType: 'lever', duration: 4.0, ringCol: 0xc070ff, beamCol: 0xc070ff },
        { name: '💰 北空港付费运输机 (3s · ✦5,000)', x: 120, z: -332, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 },
        { name: '💰 东北崖边快撤信标 (3s · ✦5,000)', x: 385, z: -320, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 }
      ],
      portals: [
        { a: [-310, -145], b: [310, -145], color: 0xffb838, name: '东西高原跃迁门' },
        { a: [0, 265], b: [-140, -250], color: 0x2cf4ff, name: '南峡突入裂隙门' }
      ]
    },
    void_citadel: {
      shapeLabel: '',
      halfX: 430,
      halfZ: 430,
      cutouts: [
        { minX: -430, maxX: -175, minZ: -430, maxZ: -175, name: '西北虚空断渊' },
        { minX: 175, maxX: 430, minZ: -430, maxZ: -175, name: '东北虚空断渊' },
        { minX: -430, maxX: -175, minZ: 175, maxZ: 430, name: '西南虚空断渊' },
        { minX: 175, maxX: 430, minZ: 175, maxZ: 430, name: '东南虚空断渊' }
      ],
      outlinePoly: [
        [-175, -430], [175, -430], [175, -175], [430, -175],
        [430, 175], [175, 175], [175, 430], [-175, 430],
        [-175, 175], [-430, 175], [-430, -175], [-175, -175]
      ],
      playerSpawns: [[0, -375], [0, 375], [-375, 0], [375, 0], [-115, -295], [115, 295]],
      poiRoster: [
        { id: 'core', name: '👑 虚空黑塔内殿', x: 0, z: 0, color: '#ff4287', tier: 3 },
        { id: 'warpport', name: '🚀 北翼轨道跃迁机场', x: 0, z: -325, color: '#2cf4ff', tier: 3 },
        { id: 'shadow', name: '🏢 南翼暗影特工区', x: 0, z: 325, color: '#c070ff', tier: 2 },
        { id: 'biovault', name: '🧪 西翼禁区基因库', x: -325, z: 0, color: '#18ffa8', tier: 3 },
        { id: 'fort', name: '🛡️ 东翼铁幕军备要塞', x: 325, z: 0, color: '#ff4d66', tier: 3 },
        { id: 'oracle', name: '🔮 北内环星蚀神谕殿', x: -85, z: -215, color: '#ffd038', tier: 3 },
        { id: 'darknet', name: '💻 东内环暗网中枢', x: 215, z: -75, color: '#38a8ff', tier: 3 },
        { id: 'plaza', name: '🏛️ 西内环遗迹广场', x: -215, z: 75, color: '#e8a838', tier: 2 },
        { id: 'array', name: '📡 南内环深空阵列', x: 85, z: 215, color: '#d066ff', tier: 2 }
      ],
      extractPoints: [
        { name: '🟢 北翼星门撤离台 (6s)', x: -65, z: -392, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🟢 南翼虚空滑翔撤离 (6s)', x: 65, z: 392, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🔐 西翼基因库雷达撤离 (4s)', x: -392, z: -55, exType: 'lever', duration: 4.0, ringCol: 0xc070ff, beamCol: 0xc070ff },
        { name: '💰 东翼要塞付费折跃机 (3s · ✦5,000)', x: 392, z: 55, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 }
      ],
      portals: [
        { a: [-275, -10], b: [275, 10], color: 0xff4287, name: '十字东西折跃门' },
        { a: [10, -275], b: [-10, 275], color: 0x2cf4ff, name: '十字南北折跃门' }
      ]
    }
  };

  let _surfaceBumpTex = null;
  function getSurfaceBumpTexture() {
    if (_surfaceBumpTex) return _surfaceBumpTex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle machined plate bevels + concrete aggregate grain
    ctx.strokeStyle = '#565656';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.strokeStyle = '#9c9c9c';
    ctx.lineWidth = 1;
    ctx.strokeRect(5, 5, 246, 246);
    for (let i = 0; i < 420; i++) {
      const x = (i * 73) % 252;
      const y = (i * 139) % 252;
      ctx.fillStyle = (i % 2 === 0) ? '#707070' : '#929292';
      ctx.fillRect(x, y, 3, 2);
    }
    _surfaceBumpTex = new THREE.CanvasTexture(c);
    _surfaceBumpTex.userData = { sharedTex: true };
    _surfaceBumpTex.wrapS = THREE.RepeatWrapping;
    _surfaceBumpTex.wrapT = THREE.RepeatWrapping;
    _surfaceBumpTex.repeat.set(2, 2);
    return _surfaceBumpTex;
  }

  let _archNormalTex = null;
  function getArchNormalTexture() {
    if (_archNormalTex) return _archNormalTex;
    if (window.SZ_DEVICE?.isLowEnd) return null;
    const size = 128;
    const heights = new Float32Array(size * size);
    const normals = new Uint8Array(size * size * 4);
    let seed = 9187;
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed & 0xffff) / 65535 - 0.5; };
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const bx = Math.min(x % 64, 64 - (x % 64));
        const by = Math.min(y % 64, 64 - (y % 64));
        const edge = Math.min(bx, by);
        const seam = edge <= 1 ? 1 : 0;
        const chamfer = (edge > 1 && edge <= 3) ? 1 : 0;
        const rib = (y % 16 === 0) ? 0.12 : 0;
        heights[y * size + x] = 0.55 + rand() * 0.14 - seam * 0.48 + chamfer * 0.10 - rib;
      }
    }
    for (let y = 0; y < size; y++) {
      const ym = (y + size - 1) % size, yp = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xm = (x + size - 1) % size, xp = (x + 1) % size;
        const dx = (heights[y * size + xp] - heights[y * size + xm]) * 2.4;
        const dy = (heights[yp * size + x] - heights[ym * size + x]) * 2.4;
        const inv = 127.5 / Math.hypot(dx, dy, 1);
        const k = (y * size + x) * 4;
        normals[k] = Math.round(127.5 - dx * inv);
        normals[k + 1] = Math.round(127.5 - dy * inv);
        normals[k + 2] = Math.round(127.5 + inv);
        normals[k + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(normals, size, size, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    tex.userData = { sharedTex: true };
    _archNormalTex = tex;
    return tex;
  }

  function createAtmosphericSkyDome(th, sunDirNorm, radius) {
    const horizonCol = new THREE.Color(th.sky).lerp(new THREE.Color(th.hemiTop), 0.34);
    const topCol = new THREE.Color(th.sky).multiplyScalar(0.55);
    const midCol = new THREE.Color(th.sky).lerp(new THREE.Color(th.hemiTop), 0.16);
    const sunCol = new THREE.Color(th.accentB || 0xffdf9e).lerp(new THREE.Color(0xfff4de), 0.55);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: topCol },
        uMidColor: { value: midCol },
        uHorizonColor: { value: horizonCol },
        uSunColor: { value: sunCol },
        uSunDir: { value: sunDirNorm.clone() }
      },
      vertexShader: [
        'varying vec3 vWorldDir;',
        'void main() {',
        '  vWorldDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uTopColor;',
        'uniform vec3 uMidColor;',
        'uniform vec3 uHorizonColor;',
        'uniform vec3 uSunColor;',
        'uniform vec3 uSunDir;',
        'varying vec3 vWorldDir;',
        'void main() {',
        '  vec3 d = normalize(vWorldDir);',
        '  float h = clamp(d.y, 0.0, 1.0);',
        '  vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));',
        '  sky = mix(sky, uTopColor, smoothstep(0.22, 0.85, h));',
        '  float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);',
        '  float mieGlow = pow(sunAmt, 8.0) * 0.32 + pow(sunAmt, 64.0) * 0.55;',
        '  float sunDisc = smoothstep(0.9985, 0.9996, sunAmt) * 1.15;',
        '  float cloudBand = sin(d.x * 5.0 + d.z * 3.5) * cos(d.z * 6.0 - d.x * 2.5);',
        '  float haze = smoothstep(0.02, 0.35, h) * (1.0 - smoothstep(0.35, 0.78, h));',
        '  sky += uHorizonColor * max(0.0, cloudBand) * haze * 0.14;',
        '  sky += uSunColor * (mieGlow + sunDisc);',
        '  gl_FragColor = vec4(sky, 1.0);',
        '}'
      ].join('\n')
    });
    if (th.district) {
      // 低畫質縮短遠裁面後，天幕仍需覆蓋視野。
      mat.vertexShader=mat.vertexShader.replace('vec4(position, 1.0);','vec4(position, 1.0); gl_Position.z=gl_Position.w*.999999;');
      mat.uniforms.uDistrict={value:new THREE.Color(th.accentA)};
      mat.uniforms.uSignal={value:new THREE.Color(th.accentB)};
      mat.fragmentShader='uniform vec3 uDistrict, uSignal;\n'+mat.fragmentShader.replace('gl_FragColor = vec4(sky, 1.0);',`
        float az=atan(d.z,d.x);
        float ribbon=sin(az*5.0+.7)+sin(az*9.)*.25;
        vec3 arc=mix(uSignal,uDistrict,.5+.5*sin(az*3.));
        sky=mix(uTopColor*.4,uHorizonColor*.68,exp(-h*4.));
        sky+=arc*.28*exp(-abs(h-.19-.07*ribbon)*9.);
        sky+=arc*.13*exp(-abs(h-.29-.07*ribbon)*38.);
        vec2 stars=floor(vec2(az,h)*430.);
        sky+=vec3(.46)*step(.9993,fract(sin(dot(stars,vec2(73.,97.)))*2354.2))*smoothstep(.1,.6,h);
        for(int i=0;i<2;i++){
          float x=az*(75.+float(i)*40.)+float(i)*8.;
          float seed=fract(sin(floor(x)*74.8)*476.1);
          float roof=.05+.19*seed*seed+float(i)*.04;
          float lit=step(.74,fract(sin(floor(x*8.)+floor(h*260.)*54.)*638.));
          float windowBand=step(.45,fract(h*260.))*step(.25,fract(x*8.));
          vec3 city=uHorizonColor*(.22+.1*float(i))+arc*lit*windowBand*.16;
          sky=mix(sky,city,(1.-smoothstep(roof,roof+.002,h))*.64);
        }
        sky+=uSunColor*(mieGlow*.22+sunDisc);
        gl_FragColor=vec4(sky,1.);
      `);
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 12), mat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    dome.userData.baseHorizonColor = horizonCol.clone();
    // 區域天幕的地平線亮度為 0.68；霧沿用同一色階，遠樓與地面才會融入天空。
    if (th.district) dome.userData.hazeColor = horizonCol.clone().multiplyScalar(.68);
    return dome;
  }

  // 六公尺一組材質。使用獨立亂數，建圖不改變戰利品或出生點序列。
  function createPavement(id, th, compact, maxAniso) {
    const snow = id === 'frost_harbor', mud = id === 'sand_citadel';
    const asphalt = id === 'cargo_bay', natural = snow || mud;
    const size = compact ? 256 : 512, mask = size - 1;
    const color = new Uint8ClampedArray(size * size * 4);
    const normals = new Uint8Array(color.length);
    const heights = new Float32Array(size * size);
    const base = new THREE.Color(th.floorBg).multiplyScalar(255);
    let seed = 4721;
    function noise() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296 - .5;
    }
    // 首尾共用格點，讓積雪風紋、泥土團塊及磨損跨越貼圖邊緣。
    function field(cols, rows) {
      const values = Float32Array.from({length: cols * rows}, noise);
      return (x, y) => {
        const u = x * cols / size, v = y * rows / size;
        const i = u | 0, j = v | 0, k = (i + 1) % cols;
        const a = j * cols, b = ((j + 1) % rows) * cols;
        let dx = u - i, dy = v - j;
        dx *= dx * (3 - 2 * dx);
        dy *= dy * (3 - 2 * dy);
        return (values[a+i] * (1-dx) + values[a+k] * dx) * (1-dy)
          + (values[b+i] * (1-dx) + values[b+k] * dx) * dy;
      };
    }
    const patches = field(5, 6), ridges = field(snow ? 9 : 28, snow ? 54 : 26);
    const chips = field(96, 96);
    const pitch = size / (id === 'red_reactor' ? 2 : 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = y * size + x, k = 4 * p;
      const large = patches(x,y), mid = ridges(x,y), fine = chips(x,y), grain = noise();
      const wear = large + mid * .42 + fine * .23;
      let height, rough, shade, tint = 0;
      if (natural) {
        const crust = Math.min(1, Math.max(0, .54 + wear * 1.65 + grain * .16));
        height = crust * (snow ? 3.4 : 2) + mid * .48 + fine * .16 + grain * .085;
        rough = (snow ? .42 : .36) + crust * .51;
        shade = (snow ? .82 : .65) + grain * .21 + mid * .25;
        tint = crust * (snow ? 64 : 29);
      } else if (asphalt) {
        // 斷續補縫與外露骨材，避免每塊路面都出現規整亮框。
        const seam = Math.max(0, 1 - Math.abs(x / size - .5 + mid * .012 + fine * .004) * 210)
          * Math.min(1, Math.max(0, .42 + large * 2));
        height = grain * .19 + fine * .15 + mid * .17 - seam * .55;
        rough = .59 + wear * .53 + grain * .13;
        shade = .94 + grain * .47 + fine * .23 + wear * .24 - seam * .56;
      } else {
        const u = (x + .5) % pitch, v = (y + .5) % pitch;
        const dist = Math.min(u, v, pitch-u, pitch-v) * 512 / size;
        const joint = Math.max(0, 1 - dist / (2.7 + fine * 1.7));
        const rim = Math.max(0, 1 - Math.abs(dist - 3.3) * .75);
        const slab = ((Math.floor(x/pitch)*7 + Math.floor(y/pitch)*3) % 5 - 2) * .038;
        height = -joint * .96 + rim * .1 + grain * .055 + fine * .06;
        rough = .54 + wear * .37 + joint * .37 + slab;
        shade = 1 + slab + wear * .23 + grain * .12 - joint * .76 + rim * .19;
      }
      heights[p] = height;
      color[k]   = base.r * shade + tint * (snow ? .68 : 1.45) + (mud ? 9 : 0);
      color[k+1] = base.g * shade + tint * (snow ? .92 : .88) + (mud ? 6 : 0);
      color[k+2] = base.b * shade + tint * (snow ? 1.1 : .32);
      color[k+3] = 255 * Math.min(1, Math.max(.27, rough));
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const row = y * size, k = 4 * (row + x);
      const dx = heights[row + ((x-1)&mask)] - heights[row + ((x+1)&mask)];
      const dy = heights[((y-1)&mask)*size+x] - heights[((y+1)&mask)*size+x];
      const scale = 127 / Math.sqrt(1 + dx*dx + dy*dy);
      normals[k] = 128 + dx * scale;
      normals[k+1] = 128 + dy * scale;
      normals[k+2] = 128 + scale;
      normals[k+3] = 255;
    }
    function texture(bytes) {
      const tex = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
      return tex;
    }
    const mat = new THREE.MeshStandardMaterial({
      map: texture(new Uint8Array(color.buffer)), normalMap: texture(normals),
      roughness: 1, metalness: natural ? .025 : asphalt ? .06 : .18,
      envMapIntensity: .55, side: THREE.DoubleSide
    });
    // 底色的 Alpha 存粗糙度。旋轉縮放的第二層打散遠景重複，沿用同一張貼圖。
    mat.onBeforeCompile = shadePavement;
    return mat;
  }

  function shadePavement(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float weather = texture2D(map, mat2(.157,.089,-.089,.157)*vUv).a - .58;
      float surfaceRoughness = clamp(diffuseColor.a + weather*.56, .26, 1.);
      diffuseColor.a = opacity;
      diffuseColor.rgb *= 1. + weather*.54;
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor *= surfaceRoughness;
    `);
  }

  function createWallTexture(baseHex, stripeHex, maxAniso = 4, district = null) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle lower weathering grime gradient for grounded tactical look
    const grad = ctx.createLinearGradient(0, 140, 0, 256);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 140, 256, 116);

    // Composite armor panel seams & corner rivets
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, 244, 244);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.moveTo(128, 6); ctx.lineTo(128, 250); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    [[16, 16], [240, 16], [16, 204], [240, 204], [116, 16], [140, 16]].forEach(([rx, ry]) => {
      ctx.fillRect(rx - 2, ry - 2, 4, 4);
    });

    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, 214, 256, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 222, 256, 3);
    if(district) {
      ctx.fillStyle='#07071b99';
      ctx.fillRect(0,238,256,18);
      ctx.fillRect(10,16,34,183);
      ctx.fillRect(46,16,73,32);
      ctx.fillRect(129,112,125,4);
      for(let j=0;j<16;j++){
        ctx.fillStyle='#8697bc67';
        ctx.fillRect(14,21+j*11,26,3);
        ctx.fillStyle=j%6===0?stripeHex:'#afabb82f';
        ctx.fillRect(136+j*7,187,4,13);
      }
      ctx.fillStyle=stripeHex;
      ctx.font='bold 30px monospace';
      ctx.fillText(district.number,157,69);
      ctx.fillRect(48,20,6,24);
      ctx.fillRect(137,84,68,2);
      ctx.fillRect(137,88,26,2);
      ctx.fillStyle='#eeeeff8c';
      ctx.fillRect(148,121,5,48);
      for(let j=0;j<7;j++)ctx.fillRect(60+8*j,24,5,16);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    return tex;
  }

  // 一個開間、一層樓。用同一張圖烘入遮簷陰影、窗框內緣、玻璃反射與通風格柵。
  function createFacadeTexture(baseHex, windowHex, trimHex, maxAniso = 4) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    function panel(x,y,w,h,paint) {
      ctx.fillStyle = paint;
      ctx.fillRect(x,y,w,h);
    }
    const shell = ctx.createLinearGradient(0,0,0,256);
    shell.addColorStop(0,'#090e1b');
    shell.addColorStop(.17,baseHex);
    shell.addColorStop(.72,baseHex);
    shell.addColorStop(1,'#0b1120');
    panel(0,0,256,256,shell);
    panel(0,7,256,4,'#97baf449');
    panel(0,237,256,19,'#070c18');
    panel(0,241,256,2,'#9ebfe451');
    for (const x of [0,238]) {
      panel(x,0,18,238,'#060918');
      panel(x+2,4,14,224,'#394560');
      panel(x+3,5,2,221,'#8693ad');
      panel(x+6,36,8,140,'#10192c');
    }
    panel(21,36,214,134,'#59677b');
    panel(21,34,214,130,'#050916');
    panel(24,42,208,115,'#111c30');
    const glass = ctx.createLinearGradient(0,51,0,151);
    glass.addColorStop(0,'#050919');
    glass.addColorStop(.35,'#1d3657');
    glass.addColorStop(.64,'#335979');
    glass.addColorStop(.66,'#10213b');
    glass.addColorStop(1,'#091a2d');
    for (let i=0; i<4; i++) {
      const x = 29 + i*51;
      panel(x,51,45,100,glass);
      ctx.globalAlpha = [.14,.53,.39,.065][i];
      panel(x,53,45,97,windowHex);
      ctx.globalAlpha = 1;
      panel(x,54,45,3,'#9ddcff7a');
      panel(x,57,2,92,'#b2ecff4d');
      panel(x,118,45,4,'#091326');
      if (i===1 || i===2) panel(x+3,68,37,4,'#ceffffc9');
      if (i===3) for (let y=61; y<115; y+=7) panel(x,y,45,3,'#081320b0');
    }
    panel(21,169,214,12,'#01051c92');
    panel(23,163,210,3,'#afc6de');
    panel(24,186,127,42,'#ffffff12');
    for (let i=0; i<5; i++) panel(163,187+i*8,68,5,'#080f20');
    panel(29,192,64,4,trimHex);
    panel(29,202,27,2,'#bacfea');
    for (let i=0; i<4; i++) panel(120+i*7,210,4,11,'#b6c8e57a');
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    return tex;
  }

  // 室內建築天花板與樓板紋理：井字格吸音板、結構嵌縫、通風微柵與接縫鉚釘（明度高於柏油地面，室內抬頭清晰辨識）。
  function createCeilingTexture(baseHex, trimHex, maxAniso = 4) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    // 四格井字結構凹框與微斜角高光
    for (let gx = 0; gx < 2; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        const ox = gx * 128, oy = gy * 128;
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(ox + 8, oy + 8, 112, 112);
        ctx.strokeStyle = 'rgba(0,0,0,0.34)';
        ctx.lineWidth = 4;
        ctx.strokeRect(ox + 4, oy + 4, 120, 120);
        ctx.strokeStyle = 'rgba(205,228,255,0.14)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ox + 10, oy + 10, 108, 108);
        // 格內冷氣／通風百葉細條
        ctx.fillStyle = 'rgba(5,10,20,0.22)';
        for (let k = 0; k < 4; k++) ctx.fillRect(ox + 22, oy + 24 + k * 9, 44, 3);
      }
    }
    // 中心十字管線槽與細微科技導光線
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 125, 256, 6);
    ctx.fillRect(125, 0, 6, 256);
    ctx.fillStyle = trimHex;
    ctx.globalAlpha = 0.24;
    ctx.fillRect(0, 127, 256, 2);
    ctx.fillRect(127, 0, 2, 256);
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    return tex;
  }

  // 武器箱／軍火箱專用戰利品表。優先讀取 data.js 對外介面（Claude 預留的 WEAPON_BOX_LOOT_TABLE），
  // 若尚未寫入則用內建後備表，確保舊存檔與並行開發期間都不會出現空箱或報錯。
  const WEAPON_BOX_FALLBACK = {
    weapons: ['mp5', 'm4a1', 'ak47', 'scar', 'vector', 'p90', 'm870', 'm24', 'm249', 'revolver357'],
    attachments: ['red_dot', 'holo_2x', 'acog_4x', 'suppressor', 'compensator', 'flash_hider', 'vertical', 'angled', 'laser'],
    mags: ['mag_std', 'mag_fast', 'mag_ext', 'mag_drum'],
    rigs: ['rig_lv1', 'rig_lv2', 'rig_lv3'],
    backpacks: ['bag_scout', 'bag_lv1', 'bag_patrol', 'bag_lv2', 'bag_tactical'],
    ammo: ['ammo_lv1', 'ammo_lv2', 'ammo_lv3', 'ammo_lv4']
  };
  const WEAPON_BOX_WEIGHT = { weapons: 26, attachments: 24, mags: 16, rigs: 8, backpacks: 6, ammo: 20 };

  function weaponBoxItem(kind, id, mapTier) {
    const D = window.GameData || {};
    const uid = 'wb_' + Math.random().toString(36).slice(2, 9);
    const mult = mapTier <= 0 ? 0.75 : (mapTier >= 2 ? 1.25 : 1);
    const priceRarity = p => p >= 20000 ? 'gold' : (p >= 10000 ? 'purple' : (p >= 5000 ? 'rare' : 'uncommon'));
    const grid = (type, key, fb) => (window.GameStorage && window.GameStorage.getItemGridSize)
      ? (window.GameStorage.getItemGridSize(type, key) || fb) : fb;
    if (kind === 'weapons' || kind === 'weapon') {
      const c = D.WEAPONS?.[id]; if (!c) return null;
      const sz = grid('weapon', id, { w: 2, h: 3 });
      return { id: 'gear_' + id, uid, name: c.name, icon: '🔫', w: sz.w, h: sz.h,
        value: Math.round((c.price || 8000) * 0.7 * mult), rarity: priceRarity(c.price || 8000),
        gearType: 'weapon', gearId: id, unlockWeaponId: id, skinId: 'default' };
    }
    if (kind === 'attachments') {
      let slot = '', c = null;
      for (const [s, list] of Object.entries(D.ATTACHMENTS || {})) {
        if (list?.[id]) { slot = s; c = list[id]; break; }
      }
      if (!c) return null;
      const sz = grid('attachment', id, { w: 1, h: 1 });
      return { id: 'att_' + id, uid, name: c.name, icon: slot === 'optic' ? '🔭' : (slot === 'muzzle' ? '🔧' : '⚙️'),
        w: sz.w, h: sz.h, value: Math.round((c.price || 3000) * 0.7 * mult), rarity: priceRarity(c.price || 3000),
        gearType: 'attachment', attId: id, gearId: id, slot };
    }
    if (kind === 'mags') {
      const c = D.MAGAZINES?.[id]; if (!c) return null;
      const sz = grid('magazine', id, { w: c.w || 1, h: c.h || 2 });
      return { id: 'mag_' + id, uid, name: c.name, icon: '🧱', w: sz.w, h: sz.h,
        value: Math.round((c.price || 3500) * 0.7 * mult), rarity: c.rarity || 'rare',
        gearType: 'magazine', gearId: id };
    }
    if (kind === 'rigs' || kind === 'rig') {
      const c = D.TACTICAL_RIGS?.[id]; if (!c) return null;
      const sz = grid('rig', id, { w: c.w || 3, h: c.h || 2 });
      return { id: 'gear_' + id, uid, name: c.name, icon: '🦺', w: sz.w, h: sz.h,
        value: Math.round((c.price || 4200) * 0.7 * mult), rarity: c.rarity || 'uncommon',
        gearType: 'rig', gearId: id };
    }
    if (kind === 'backpacks' || kind === 'backpack') {
      const c = D.BACKPACKS?.[id]; if (!c) return null;
      const sz = grid('backpack', id, { w: c.w || 3, h: c.h || 3 });
      return { id: 'gear_' + id, uid, name: c.name, icon: '🎒', w: sz.w, h: sz.h,
        value: Math.round((c.price || 3500) * 0.7 * mult), rarity: c.rarity || 'uncommon',
        gearType: 'backpack', gearId: id };
    }
    const c = D.AMMO_TIERS?.[id]; if (!c) return null;
    const sz = grid('ammo', id, { w: 1, h: 1 });
    return { id: 'ammo_' + id, uid, name: c.name + ` ×${c.packSize || 60}`, icon: '🔫', w: sz.w, h: sz.h,
      value: Math.round((c.price || 1200) * 0.7 * mult), rarity: priceRarity(c.price || 1200),
      gearType: 'ammo', ammoId: id, gearId: id, ammoAmt: c.packSize || 60 };
  }

  function weaponBoxItems(tier, mapTier) {
    const table = window.GameData?.WEAPON_BOX_LOOT_TABLE || WEAPON_BOX_FALLBACK;
    const groups = Object.keys(WEAPON_BOX_WEIGHT).filter(k => Array.isArray(table[k]) && table[k].length);
    const out = [];
    // 軍火箱：至少 1 把槍 + 1 件配件，再補 1~2 件隨機軍械物資。
    for (const must of ['weapons', 'attachments']) {
      const pool = table[must]; if (!pool?.length) continue;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const it = weaponBoxItem(must, typeof pick === 'string' ? pick : pick.id, mapTier);
      if (it) out.push(it);
    }
    const n = tier >= 2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const total = groups.reduce((s, k) => s + WEAPON_BOX_WEIGHT[k], 0);
      let r = Math.random() * total, kind = groups[0];
      for (const k of groups) { r -= WEAPON_BOX_WEIGHT[k]; if (r <= 0) { kind = k; break; } }
      const pool = table[kind];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const it = weaponBoxItem(kind, typeof pick === 'string' ? pick : pick.id, mapTier);
      if (it) out.push(it);
    }
    return out;
  }

  function generateCrateItems(tier, extraItems = [], mapTier = 0, kind = 'supply') {
    const cols = 4, rows = 4;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(false));
    const items = [];

    function tryPlace(it) {
      for (let r = 0; r <= rows - it.h; r++) {
        for (let c = 0; c <= cols - it.w; c++) {
          let ok = true;
          for (let dy = 0; dy < it.h; dy++) {
            for (let dx = 0; dx < it.w; dx++) {
              if (grid[r + dy][c + dx]) ok = false;
            }
          }
          if (ok) {
            for (let dy = 0; dy < it.h; dy++) {
              for (let dx = 0; dx < it.w; dx++) {
                grid[r + dy][c + dx] = true;
              }
            }
            items.push({ ...it, gx: c, gy: r, searched: false, searchProgress: 0 });
            return true;
          }
        }
      }
      return false;
    }

    // Place guaranteed gear drops (enemy armor/weapon) first!
    if (Array.isArray(extraItems)) {
      extraItems.forEach(it => tryPlace(it));
    }

    // 武器箱／軍火箱：改走軍械權重表，保證產出槍械、配件、彈匣與彈藥。
    if (kind === 'weapon') {
      weaponBoxItems(tier, mapTier).forEach(it => tryPlace(it));
      tryPlace(GameData.pickRandomLoot(tier, mapTier));
      return items;
    }

    const count = tier >= 2 ? (2 + Math.floor(Math.random() * 2)) : (1 + Math.floor(Math.random() * 2));
    for (let n = 0; n < count; n++) {
      tryPlace(GameData.pickRandomLoot(tier, mapTier));
    }
    return items;
  }

  // 共享圖集。上半為站牌與廣告，下半為燈條、金屬、幕牆和光暈。
  function makeCityKit(th, district, compact, buckets) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const css = n => '#' + n.toString(16).padStart(6,'0');
    const A = css(th.accentA), B = css(th.accentB);
    const palette = [A,B,'#ffce34','#0c0a1e','#29253e','#bbc6ef','#f9f6ff','#ff2b95'];
    const labels = [district.sign,district.advert,'星蚀快线','断层通讯'];
    labels.forEach((label,i)=>{
      ctx.save();
      ctx.translate((i%2)*512,Math.floor(i/2)*256);
      ctx.beginPath(); ctx.rect(0,0,512,256); ctx.clip();
      const ink = i%2 ? B : A;
      const grad = ctx.createLinearGradient(0,0,512,200);
      grad.addColorStop(0,'#090722'); grad.addColorStop(.6,'#201137'); grad.addColorStop(1,ink);
      ctx.fillStyle = grad; ctx.fillRect(0,0,512,256);
      ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.strokeRect(8,8,496,240);
      ctx.fillStyle=ink;
      for(let k=0;k<8;k++) ctx.fillRect(33+k*15,29,9,13);
      ctx.font='bold 26px sans-serif';
      ctx.fillText('第 '+district.number+' 区',164,46);
      ctx.font='900 76px "Microsoft YaHei","Microsoft JhengHei",sans-serif';
      ctx.shadowColor=ink; ctx.shadowBlur=12;
      ctx.fillStyle='#ffffff'; ctx.fillText(label,26,142,310);
      ctx.shadowBlur=0; ctx.lineWidth=12;
      ctx.beginPath(); ctx.arc(421,114,53,.6,5.8); ctx.stroke();
      ctx.fillStyle='#0e0921';ctx.beginPath();ctx.arc(421,114,43,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff';ctx.font='bold 50px sans-serif';ctx.fillText(district.number,393,132);
      ctx.fillStyle=ink;ctx.fillRect(31,170,297,5);
      ctx.font='bold 27px "Microsoft YaHei","Microsoft JhengHei",sans-serif';
      ctx.fillText(['中央站  ▸  转乘月台','新世代能源计划','环城线  ▸  全日运行','连接城市每个角落'][i],30,221);
      ctx.fillStyle='#ffffff';
      for(let k=0;k<18;k++)ctx.fillRect(353+k*7,194,1+(k*7)%5,28);
      ctx.fillStyle='rgba(4,3,26,.23)';
      for(let y=0;y<256;y+=5)ctx.fillRect(0,y,512,2);
      ctx.restore();
    });
    palette.forEach((color,i)=>{ctx.fillStyle=color;ctx.fillRect(i*128,512,128,128);});
    ctx.fillStyle='#100e23';ctx.fillRect(0,640,512,384);
    for(let y=0;y<16;y++)for(let x=0;x<12;x++){
      const q=(x*37+y*73+x*y*11)%17;
      ctx.fillStyle=q<5?'#221938':q<9?'#322a50':q<13?'#403867':q<15?A:B;
      ctx.fillRect(x*43+3,645+y*24,36,13);
      ctx.fillStyle='#060919a1';
      ctx.fillRect(x*43+3,645+y*24,36,3);
      ctx.fillRect(x*43+20,646+y*24,2,12);
      ctx.fillStyle='#95a0cc73';
      ctx.fillRect(x*43,660+y*24,42,2);
      if(x%3===0)ctx.fillRect(x*43,644+y*24,2,24);
    }
    const glow=ctx.createRadialGradient(768,832,0,768,832,185);
    for(const [t,alpha] of [[0,1],[.12,.66],[.37,.26],[.72,.07],[1,0]])
      glow.addColorStop(t,'rgba(255,255,255,'+alpha+')');
    ctx.fillStyle=glow;ctx.fillRect(560,640,420,384);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy=compact?1:4;
    const surfaces = new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
    // 合批後保留方向明暗，避免金屬側面和正面一樣亮。
    surfaces.onBeforeCompile=shader=>{
      shader.vertexShader='varying float facing;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n facing=.7+.3*dot(normal,normalize(vec3(.46,.8,.65)));');
      shader.fragmentShader='varying float facing;\n'+shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb*=facing;');
    };
    const haze = new THREE.MeshBasicMaterial({map:tex,color:th.accentA,transparent:true,opacity:.42,
      blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
    const holo = new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:.89,
      depthWrite:false,toneMapped:false});
    const tiles = [[8,8,496,240],[520,8,496,240],[8,264,496,240],[520,264,496,240],
      [4,644,504,376],[585,649,366,366]];
    function put(g,x,y,z,t,mat=surfaces) {
      const uv=g.attributes.uv;
      const [left,top,w,h] = t<8 ? [64+t*128,576,0,0] : tiles[t-8];
      for(let i=0;i<uv.count;i++) uv.setXY(i,(left+w*uv.getX(i))/1024,1-(top+h*(1-uv.getY(i)))/1024);
      g.translate(x,y,z);
      // 裝飾不參與碰撞，依空間分區與材質加入既有靜態合批。
      const key='district_'+mat.id+'_'+Math.round(x/160)+'_'+Math.round(z/160);
      if(!buckets.has(key)) buckets.set(key,{material:mat,solid:false,casts:false,geoms:[],fixed:mat===surfaces});
      buckets.get(key).geoms.push(g);
    }
    function box(x,y,z,w,h,d,t,angle=0) {
      put(new THREE.BoxGeometry(w,h,d).rotateZ(angle),x,y,z,t);
    }
    function pipe(a,b,r,t,embedded=false) {
      const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
      const geo=new THREE.CylinderGeometry(r,r,v.length(),embedded||compact?6:10,1,embedded);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
      geo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
      put(geo,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,t);
    }
    function ring(x,y,z,r,thickness,t,tilt=0,yaw=0) {
      put(new THREE.TorusGeometry(r,thickness,5,compact?16:22)
        .rotateX(tilt).rotateY(yaw),x,y,z,t);
    }
    function sign(x,y,z,w,h,t,angle=0,floating=false) {
      put(new THREE.PlaneGeometry(w,h).rotateY(angle),x,y,z,8+t,floating?holo:surfaces);
      // 背面獨立旋轉，從街區內側看仍為正字。兩面共用同一透明批次。
      if(floating) put(new THREE.PlaneGeometry(w,h).rotateY(angle+Math.PI),x,y,z,8+t,holo);
    }
    function mist(x,y,z,w,h,angle=0) {
      put(new THREE.PlaneGeometry(w,h).rotateY(angle),x,y,z,13,haze);
    }
    function shaft(x,z,top) {
      const g=new THREE.PlaneGeometry(1,top*1.6);
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(p.getY(i)>0?1.8:14));
      put(g,x,top*.32,z,13,haze);
    }
    function tower(x,z,w,d,base,height) {
      box(x,base+height/2,z,w,height,d,12);
      box(x,base+height,z,w+.3,.6,d+.3,3);
      box(x,base+height+.5,z,w,.24,d,0);
      box(x-w*.16,base+height+2,z,w*.55,3,d*.8,4);
      for(const s of [-1,1]) {
        box(x+s*w*.48,base+height*.5,z,.62,height,d+.3,3);
        box(x+s*w*.48,base+height*.62,z,.17,height*.67,d+.35,s<0?0:1);
        sign(x,base+height*.62,z+s*(d*.5+.05),w*.82,w*.41,s<0?1:2,s<0?Math.PI:0);
      }
      pipe([x,base+height,z],[x,base+height+9,z],.13,4);
      box(x,base+height+9,z,.38,.64,.38,7);
    }
    function station(x,z,w,d,h,opts) {
      const high=Math.abs(x)>150||Math.abs(z)>150;
      const orientation=(x+z)>0?1:-1;
      // 多層可進入建築：屋頂留作實戰天台，不疊無碰撞假高塔；霓虹招牌改掛於女兒牆頂緣與四角立管，避開四向門洞與陽台。
      if (opts && opts.multiStory) {
        const paraTop = h + (opts.roofParapet || 1.15);
        for (const s of [-1, 1]) {
          const face = z + s * (d * 0.5 + 0.24);
          sign(x, paraTop + 0.85, face + s * 0.08, Math.min(w * 0.34, 7.6), 1.18, s === orientation ? 0 : 2, s === 1 ? 0 : Math.PI);
          if (!compact) {
            for (const f of [-1, 1]) {
              const px = x + f * (w * 0.5 - 0.52);
              pipe([px, 0, face], [px, h + 0.1, face], 0.18, 4, true);
              box(px, 0.55, face, 0.42, 0.18, 0.42, 5);
            }
          }
        }
        return false;
      }
      const hasTower=high||w>=16;
      if(hasTower) tower(x,z,w*.68,d*.62,h+.71,high?27:25+Math.abs(x+z)%24);
      for(const s of [-1,1]) {
        const face=z+s*(d*.5+.19);
        // 女兒牆退到原有屋頂燈帶後方，簷口與招牌留出深度。
        box(x,h+.97,face,w+.68,.52,.30,4);
        box(x+s*(w*.5+.19),h+.97,z,.30,.52,d+.08,4);
        box(x,h-.58,face,6.8,1.14,.38,3);
        box(x,h-.09,face+s*.36,7.2,.17,1.18,4);
        sign(x,h-.66,face+s*.22,5.3,.94,s===orientation?0:2,s===1?0:Math.PI);
        sign(x+s*(w*.5+.09),h-.55,z,3.84,.94,s===orientation?2:0,s*Math.PI/2);
        if(!compact) {
          box(x,h-.14,face+s*.96,6.52,.06,.05,s===orientation?0:1);
          // 屋頂管線沿側牆折回，與兩側門口保持距離。
          const px=x+s*(w*.5-.48);
          pipe([px,h+.88,z-d*.5-.1],[px,h+.88,z+d*.5+.1],.16,5,true);
          box(px,h+.88,z,.39,.38,.24,4);
        }
        for(const f of [-1,1]) {
          box(x+f*2.16,(h-1.24)/2,face,.19,h-1.24,.25,f===1?0:1);
          if(!compact) {
            const px=x+f*(w*.5-.48);
            pipe([px,0,face],[px,h+.1,face],.2,4,true);
            box(px,.55,face,.46,.19,.46,5);
          }
        }
        if(!compact || high)sign(x+s*(w*.5+.82),h+3.5,z,10,4.8,high?0:3,s*Math.PI/2,true);
      }
      return hasTower;
    }
    function railway(z) {
      for(const s of [-1,1]){
        box(0,14,z+s*1.65,122,1.2,.85,3);
        box(0,14.12,z+s*2.1,122,.19,.08,s===1?0:1);
        pipe([-58,13.25,z+s*1.4],[58,13.25,z+s*1.4],.22,4);
      }
      for(let x=-55;x<=55;x+=compact?10:5) box(x,13.55,z,.38,.4,4.8,4);
      for(let i=0;i<3;i++){
        const x=(z<0?-1:1)*(13+i*14);
        box(x,16.35,z,13.65,3.2,3.65,4);
        box(x,16.67,z,13,1.36,3.76,3);
        for(let k=-2;k<=2;k++)box(x+2.45*k,16.7,z,1.92,.8,3.84,k===0?1:0);
        box(x,15.33,z,13.55,.14,3.82,2);
      }
    }
    return {atlas:tex,box,pipe,ring,sign,mist,shaft,put,tower,station,railway};
  }

  // 招牌與倒影使用同一組尺寸，兩側預留冷卻塔、冰柱與集光台的淨空。
  const streetSign = { x:14, y:11.5, z:22, w:9, h:4.4 };
  function buildDistrict(id, kit, compact) {
    const {box,pipe,ring,sign,mist,put,railway} = kit;
    const pi=Math.PI;
    for(const s of [-1,1]) {
      railway(s*42);
      // 行車道、反光路釘與停靠線。地貼只在現有地面上方。
      for(const edge of [-1,1]){
        box(edge*8,.018,s*58,.09,.012,86,5);
        box(s*58,.018,edge*8,86,.012,.09,5);
        for(let i=20;i<103;i+=compact?12:6){
          box(edge*7.6,.024,s*i,.24,.018,2.1,edge===1?0:2);
          box(s*i,.024,edge*7.6,2.1,.018,.24,edge===1?0:2);
        }
        mist(edge*14,4,s*60,5,12);
        mist(edge*14,.2,s*60,13,1.3);
      }
      // 高架旁的城區索引，雙面獨立排字避免反向。
      for(const dir of [-1,1]){
        const {x,y,z,w,h}=streetSign;
        sign(s*x,y,dir*z,w,h,s===dir?0:1,dir>0?0:pi,true);
        mist(s*x,y,dir*(z-.12),17,12);
        kit.shaft(s*x,dir*z,y-h*.5);
        if(!compact) {
          sign(s*25,y,dir*8.5,w,h,s===dir?1:0,s*pi/2,true);
          mist(s*25,y,dir*8.5,17,12,pi/2);
        }
      }
    }
    if(id==='cargo_bay') {
      // 門式雙吊機，鋸齒桁架和吊運中的貨櫃。
      for(const s of [-1,1]){
        const z=s*11;
        for(const f of [-1,1]){
          box(f*11,14,z,2,6,2,4);
          box(f*11,11,z+1.06,.27,12,.25,0);
          pipe([f*11,17,z],[f*21,12,z],.27,2);
          pipe([f*11,17,z],[0,12,z],.16,3);
        }
        box(0,12,z,47,1,2.8,3);
        box(0,14.6,z,47,.36,2.8,4);
        for(let j=-7;j<=7;j++)box(j*3,13.4,z,3.68,.28,1.4,2,(j%2?1:-1)*.62);
        box(0,11.56,z,47,.17,2.5,4);
        box(0,11.85,z,47,.13,2.85,0);
        const x=s*5;
        for(const dx of [-3,3])pipe([x+dx,11.6,z],[x+dx,9.7,z],.1,5);
        box(x,8.3,z,8,3,3,4);
        for(let i=-4;i<=4;i++)box(x+i*.86,8.3,z,.13,2.83,3.15,3);
        sign(x,8.3,z+s*1.6,6,2.82,0,s===1?0:pi);
        sign(-x,13.38,z+s*1.58,7,2.2,2,s===1?0:pi);
        mist(x,7.5,z,16,10);
      }
    } else if(id==='frost_harbor'){
      // 低溫共振器與向外綻開的晶簇。
      for(let i=0;i<9;i++){
        const a=i*2*pi/9, r=i?5:0, h=i?9+i%3*2:19;
        const x=r*Math.cos(a),z=r*Math.sin(a);
        const crystal=new THREE.OctahedronGeometry(1).scale(i?2:3,h*.7,2).rotateZ(i?-.36:0).rotateY(-a);
        put(crystal,x,10+h*.48,z,i%3===0?6:1);
        pipe([x,11,z],[x*1.68,10+h,z*1.68],.19,0);
      }
      for(const y of [2,6,10.8,13.4])ring(0,y,0,9.6-y*.11,.19,0,pi/2);
      ring(0,17,0,12,.24,0,.37,.25);
      ring(0,17,0,12.6,.09,6,.37,.25);
      mist(0,16,4,38,37);
      for(const s of [-1,1])for(const f of [-1,1]){
        ring(s*24,12,f*18,3.55,.32,6,pi/2);
        pipe([s*24,12,f*18],[s*24,23,f*18],.28,0);
        mist(s*24,16,f*18,6,34);
      }
    } else if(id==='red_reactor'){
      // 螺旋磁環，熱管從冷卻塔匯入核心。
      for(let i=0;i<6;i++){
        ring(0,3+i*3,0,4.25+i*.41,.55,3,pi/2);
        ring(0,3.32+i*3,0,4.55+i*.41,.18,i%2?2:0,pi/2);
      }
      for(const s of [-1,1])for(const f of [-1,1]){
        // 隨冷卻塔錐度放大，保留多邊形弦與塔壁之間的間距。
        for(const y of [3.6,10.5,14])ring(s*24,y,f*24,5.2*(1+.08*(1-y/14))+.31,.22,0,pi/2);
        for(const offset of [-1,1]) {
          const p=[s*24+offset,16,f*24], q=[s*8+offset,16,f*8];
          pipe([p[0],13,p[2]],p,.65,4);pipe(p,q,.65,4);
          pipe(q,[s*4+offset,10,f*4],.65,4);
          pipe([p[0],15.5,p[2]],[q[0],15.5,q[2]],.26,0);
        }
        mist(s*24,17,f*24,12,33);
      }
      put(new THREE.CylinderGeometry(.33,2.3,31,12),0,30,0,2);
      ring(0,19,0,10,.44,0,1.06,.25);
      mist(0,15,4,26,47);
    } else if(id==='sand_citadel'){
      // 日冕刻度環與四座階梯集光台。
      ring(0,20,0,10.1,.46,2);
      ring(0,20,0,11.8,.13,1);
      for(let k=0;k<32;k++){
        const a=k*pi/16;
        box(Math.cos(a)*11.3,20+Math.sin(a)*11.3,0,k%4?1.3:4.5,.28,.42,2,a);
      }
      for(const s of [-1,1]) {
        pipe([s*3.85,0,0],[0,26,0],.18,0);
        pipe([0,0,s*3.85],[0,26,0],.18,0);
        for(const f of [-1,1]){
          for(let j=0;j<4;j++){
            const w=7.6-j*1.5;
            box(s*18,8+j*1.35,f*18,w,1.32,w,4);
            box(s*18,8.6+j*1.35,f*18,w+.12,.13,w+.12,2);
          }
          put(new THREE.ConeGeometry(1.7,6,4),s*18,16,f*18,2);
        }
      }
      mist(0,20,1,41,43);
    } else if(id==='void_citadel'){
      // 交錯軌道包圍懸空黑晶，四翼門楣構成菱形。
      put(new THREE.OctahedronGeometry(1).scale(5,10,5),0,20,0,3);
      for(const s of [-1,1]){
        ring(0,20,0,9.5,.23,s===1?1:0,.67,s*.66);
        for(const f of [-1,1]){
          pipe([0,20+s*10,0],[f*5,20,0],.14,0);
          pipe([0,20+s*10,0],[0,20,f*5],.14,1);
          pipe([f*6,8,s*18],[0,14,s*18],.46,3);
          pipe([f*6,8,s*18+s*.44],[0,14,s*18+s*.44],.11,1);
          box(f*8,8,s*8,.34,12,3.4,0);
          put(new THREE.OctahedronGeometry(1).scale(1.4,3,1.4),f*8,18,s*8,1);
          mist(f*8,12,s*8,7,31);
        }
        box(0,13,s*18,2.8,2.8,.94,0,pi/4);
        box(0,13,s*18,2.3,2.3,1,3,pi/4);
      }
      mist(0,20,0,45,42);
    }
  }

  // 在合批後的頂點上近似地面與下緣遮蔽，發光燈帶沿用原色。
  function shadeStructureVertices(shader) {
    shader.vertexShader = 'varying float structureAO;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float altitude = (modelMatrix * vec4(position, 1.)).y;
      float ground = 1. - smoothstep(0., 2.4, altitude);
      structureAO = 1. - .32 * ground * (1. - max(normal.y, 0.)) - .15 * max(-normal.y, 0.);
    `);
    shader.fragmentShader = 'varying float structureAO;\n' + shader.fragmentShader.replace('#include <aomap_fragment>', `
      #include <aomap_fragment>
      reflectedLight.indirectDiffuse *= structureAO;
      reflectedLight.indirectSpecular *= structureAO;
    `);
  }

  // 只讓玻璃透光，依樓層及窗格改變明暗。沿用底色取樣，避免重讀自發光貼圖。
  function shadeFacade(shader) {
    shadeStructureVertices(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      vec2 bay = fract(vUv);
      float pane = step(.114,bay.x)*step(bay.x,.886)*step(.41,bay.y)*step(bay.y,.8);
      // 分界落在窗框內，不截斷玻璃反射。
      vec2 room = floor(vUv)*vec2(4.,1.) + vec2(floor((bay.x*256.-26.)/51.),0.);
      float light = fract(dot(room,vec2(.371,.643))+.17*room.x*room.y);
      diffuseColor.rgb *= mix(1., .57+.59*light, pane);
      roughnessFactor = mix(.76,.20,pane);
    `).replace('#include <emissivemap_fragment>', `
      totalEmissiveRadiance *= diffuseColor.rgb * (.12+pane*(.6+light*1.35));
    `);
  }

  // 將週期性 Voronoi 裂紋烘成小貼圖，手機每個像素只需取樣一次。
  function iceCracks() {
    const size = 256, cells = 7;
    const pixels = new Uint8Array(size * size * 4);
    const points = Array.from({length: cells*cells}, (_, i) => [
      .5 + .42 * Math.sin(i * 43.79), .5 + .42 * Math.cos(i * 17.33)
    ]);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x * cells / size, v = y * cells / size;
      let near = 8, next = 8;
      for (let j = Math.floor(v)-1; j <= Math.floor(v)+1; j++) {
        for (let i = Math.floor(u)-1; i <= Math.floor(u)+1; i++) {
          const point = points[(j+cells)%cells*cells + (i+cells)%cells];
          const dx = i + point[0] - u, dy = j + point[1] - v;
          const d = dx*dx + dy*dy;
          if (d < near) { next = near; near = d; }
          else if (d < next) next = d;
        }
      }
      const k = (y*size+x)*4;
      pixels[k] = 255 * Math.max(0, 1 - (Math.sqrt(next)-Math.sqrt(near))*18);
      pixels[k+1] = 255 * Math.min(1, near);
      pixels[k+3] = 255;
    }
    const tex = new THREE.DataTexture(pixels, size, size);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = tex.needsUpdate = true;
    return tex;
  }

  function lightIceDome(mesh, compact) {
    const time = { value: 0 };
    const cracks = iceCracks();
    mesh.material.addEventListener('dispose', () => cracks.dispose());
    mesh.onBeforeRender = () => { time.value = performance.now() * .001; };
    mesh.material.customProgramCacheKey = () => compact ? 'iceLow' : 'ice';
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.iceTime = time;
      shader.uniforms.iceCracks = { value: cracks };
      shader.vertexShader = 'varying vec2 iceUV;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        iceUV = uv * vec2(3., .74);
      `);
      shader.fragmentShader = 'uniform float iceTime; uniform sampler2D iceCracks; varying vec2 iceUV;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float rim = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
        vec2 ice = texture2D(iceCracks, iceUV).rg;
        float glow = abs(fract(iceUV.y - iceTime * .14 + ice.g * .28) - .5);
        float frost = ice.r * (.12 + .45 * (1. - smoothstep(.0, .24, glow))) + ice.g * .09;
        ${compact ? '' : 'frost += texture2D(iceCracks, iceUV.yx * 2. + .37).r * ice.g * .32;'}
        totalEmissiveRadiance += vec3(.14, .78, 1.) * (rim * rim * 1.15 + frost);
      `);
    };
  }

  // 用碰撞輪廓烘焙地面接觸陰影，低畫質關閉即時陰影時仍有落地感。
  function groundOcclusion(colliders,halfX,halfZ,compact,crates) {
    const c=document.createElement('canvas');
    c.width=c.height=compact?512:1024;
    const ctx=c.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
    ctx.translate(c.width/2,c.height/2);
    ctx.scale(c.width/(2*halfX),c.height/(2*halfZ));
    for(const b of colliders){
      if(b.isCutout)continue;
      const w=b.maxX-b.minX, d=b.maxZ-b.minZ;
      for(const pad of [3,1.6,.8,.38]) {
        ctx.fillStyle=pad>1?'rgba(0,0,0,.16)':'rgba(0,0,0,.38)';
        ctx.fillRect(b.minX-pad,b.minZ-pad,w+2*pad,d+2*pad);
      }
    }
    // 固定箱子與牆腳共用同一張遮蔽圖，保留箱體下方的深色核心（高樓層箱子不把陰影烘在一樓地面）。
    for(const cr of crates){
      if ((cr.y || 0) > 0.5) continue;
      const {x, z} = cr;
      ctx.fillStyle='rgba(0,0,0,.22)';
      ctx.fillRect(x-1.06,z-.89,2.12,1.78);
      ctx.fillStyle='rgba(0,0,0,.58)';
      ctx.fillRect(x-.68,z-.55,1.36,1.10);
    }
    const tex=new THREE.CanvasTexture(c);
    tex.flipY=false;
    return tex;
  }

  // 反射射線與兩側招牌平面相交。只取樣同一圖集，不建立第二台鏡頭或額外渲染目標。
  function wetPavement(material, th, atlas, compact, colliders, halfX, halfZ, crates) {
    const occlusion=groundOcclusion(colliders,halfX,halfZ,compact,crates);
    material.addEventListener('dispose',()=>occlusion.dispose());
    const useSrgbWet = !!(typeof window !== 'undefined' && window.SZ_RENDER_SRGB_OUTPUT);
    material.customProgramCacheKey=()=> (compact?'districtWetLow':'districtWet') + (useSrgbWet ? '_srgb' : '');
    material.onBeforeCompile=shader=>{
      shadePavement(shader);
      shader.uniforms.districtAtlas={value:atlas};
      const {x,y,z,w,h}=streetSign;
      shader.uniforms.signCenter={value:new THREE.Vector3(x,y,z)};
      shader.uniforms.signSize={value:new THREE.Vector2(w,h)};
      shader.uniforms.contactMap={value:occlusion};
      shader.uniforms.worldSize={value:new THREE.Vector2(halfX*2,halfZ*2)};
      const neonA = new THREE.Color(th.accentA);
      const neonB = new THREE.Color(th.accentB);
      if (useSrgbWet) { neonA.convertSRGBToLinear(); neonB.convertSRGBToLinear(); }
      shader.uniforms.neonA={value:neonA};
      shader.uniforms.neonB={value:neonB};
      shader.vertexShader='varying vec3 floorWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n floorWorld=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader=`
        varying vec3 floorWorld;
        uniform sampler2D districtAtlas;
        uniform vec3 signCenter;
        uniform vec2 signSize;
        uniform sampler2D contactMap;
        uniform vec2 worldSize;
        uniform vec3 neonA, neonB;
        vec3 wetSign(vec3 p, vec3 ray, float side) {
          float dz=signCenter.z*side-p.z;
          vec3 hit=p+ray*(dz/(abs(ray.z)+.001))*sign(ray.z);
          vec2 q=vec2((hit.x-sign(hit.x)*signCenter.x)*sign(-dz),hit.y-signCenter.y)/signSize;
          float mask=(1.-smoothstep(.39,.57,max(abs(q.x),abs(q.y))))*step(.001,dz*ray.z);
          vec2 uv=clamp(q,vec2(-.47),vec2(.47))*vec2(.48,.23)+vec2(.25,.874);
          if(hit.x*side<0.) uv.x+=.5;
          vec3 rawCol = texture2D(districtAtlas,uv).rgb;
          ${useSrgbWet ? 'rawCol = pow(max(rawCol, vec3(0.0)), vec3(2.2));' : ''}
          return rawCol*mask;
        }
      `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 ray=normalize(floorWorld-cameraPosition);
        ray.y=abs(ray.y);
        float wetness=1.-smoothstep(.36,.92,surfaceRoughness);
        float grain=fract(52.982*fract(dot(floor(floorWorld.xz*vec2(20.,62.)),vec2(.06711,.00584))))-.5;
        ray.y+=grain*.074;
        ray.x+=grain*.024;
        vec2 line=abs(floorWorld.xz)-vec2(8.);
        vec3 lanes=neonA*exp(-abs(line.x)*1.2)+neonB*exp(-abs(line.y)*1.2);
        vec3 reflected=${compact?'wetSign(floorWorld,ray,sign(ray.z))':'wetSign(floorWorld,ray,1.)+wetSign(floorWorld,ray,-1.)'};
        float pool=exp(-abs(length(floorWorld.xz)-12.)*.075);
        vec3 central=neonA*pow(max(0.,dot(normalize(-floorWorld.xz+vec2(.001)),ray.xz)),22.)*pool;
        totalEmissiveRadiance+=(reflected*.66+central*.34+lanes*.22)*(.13+wetness*(.75+grain*.46));
      `).replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
        float contact=texture2D(contactMap,.5+floorWorld.xz/worldSize).r;
        gl_FragColor=vec4(outgoingLight*mix(.15,1.,contact),diffuseColor.a);
      `);
    };
  }

  // 只在同一實心長方體能覆蓋整個目標時剔除。沿視線將包圍盒從眼點放大，
  // 到最後一個軸進入牆內時，另外兩軸也必須完全在牆內。門洞、牆角留縫都保留繪製。
  function wallOccludes(eye, bounds, wall, nearRadius) {
    const a = wall.min, b = wall.max, lo = bounds.min, hi = bounds.max;
    let t = 0;
    for (let axis = 0; axis < 3; axis++) {
      const p = eye.getComponent(axis), l = a.getComponent(axis), h = b.getComponent(axis);
      if (p < l) {
        if (lo.getComponent(axis) <= l) return false;
        t = Math.max(t, (l - p) / (lo.getComponent(axis) - p));
      } else if (p > h) {
        if (hi.getComponent(axis) >= h) return false;
        t = Math.max(t, (h - p) / (hi.getComponent(axis) - p));
      }
    }
    // 牆面可能被近裁切面切開，或相機位於牆內。
    if (!t || wall.distanceToPoint(eye) <= nearRadius) return false;
    const u = 1 - t, eps = 1e-6;
    return u*eye.x + t*lo.x >= a.x-eps && u*eye.x + t*hi.x <= b.x+eps &&
           u*eye.z + t*lo.z >= a.z-eps && u*eye.z + t*hi.z <= b.z+eps &&
           u*eye.y + t*lo.y >= a.y-eps && u*eye.y + t*hi.y <= b.y+eps;
  }

  function installWallCulling(scene, group, walls, objects, volumetricShafts = [], compact = false) {
    // 互動物件保持原階層、碰撞與動畫。主相機繪製期間執行牆體遮擋剔除＋UE5 遠距微細節與體積光束距離 LOD 降載。
    const targets = objects.map(({mesh, x, z}) => ({
      x: x ?? mesh.position.x,
      z: z ?? mesh.position.z,
      parts: mesh.children.filter(o => o.isMesh && !o.name &&
        !o.children.length && !o.castShadow && !o.material.transparent && !Object.keys(o.userData).length)
    }));
    const detailLodSq = (compact ? 65 : 95) ** 2;
    const shaftLodSq = (compact ? 110 : 185) ** 2;
    const hidden = [], bounds = new THREE.Box3(), partBox = new THREE.Box3(), eye = new THREE.Vector3();
    const projection = new THREE.Matrix4(), frustum = new THREE.Frustum(), corner = new THREE.Vector3();
    const identity = new THREE.Matrix4();
    const before = scene.onBeforeRender, after = scene.onAfterRender;
    function restore() {
      for (const part of hidden) part.visible = true;
      hidden.length = 0;
    }
    function cull(renderer, world, camera, target) {
      restore();
      before.call(this, renderer, world, camera, target);
      if (!camera.isPerspectiveCamera || !group.visible || !group.matrixWorld.equals(identity) ||
          scene.overrideMaterial || renderer.clippingPlanes.length || camera.view?.enabled ||
          camera.filmOffset || !(camera.layers.mask & 1)) return;
      eye.setFromMatrixPosition(camera.matrixWorld);
      const nearRadius = corner.set(1, 1, -1).unproject(camera).distanceTo(eye) + .05;
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (let si = 0; si < volumetricShafts.length; si++) {
        const sh = volumetricShafts[si];
        if (!sh.visible) continue;
        const dx = sh.position.x - eye.x, dz = sh.position.z - eye.z;
        if (dx * dx + dz * dz > shaftLodSq) {
          hidden.push(sh);
          sh.visible = false;
        }
      }
      for (const entry of targets) {
        const parts = entry.parts;
        if (!parts.length) continue;
        const dx = entry.x - eye.x, dz = entry.z - eye.z;
        // 超過 LOD 閾值時略過箱體微零件（保留主箱體與碰撞），大幅降低大戰區 Draw Calls
        if (parts.length > 1 && (dx * dx + dz * dz > detailLodSq)) {
          for (let pi = 1; pi < parts.length; pi++) {
            const part = parts[pi];
            if (part.visible && !part.castShadow && !part.material.transparent && part.material.depthTest) {
              hidden.push(part);
              part.visible = false;
            }
          }
          continue;
        }
        if (!walls.length) continue;
        bounds.makeEmpty();
        for (const part of parts) {
          if (!part.visible || !part.parent?.visible) continue;
          if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
          bounds.union(partBox.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld));
        }
        if (bounds.isEmpty() || !frustum.intersectsBox(bounds)) continue;
        for (const wall of walls) {
          if (!wallOccludes(eye, bounds, wall, nearRadius)) continue;
          for (const part of parts) {
            if (!part.visible || part.castShadow || part.material.transparent || !part.material.depthTest) continue;
            hidden.push(part);
            part.visible = false;
          }
          break;
        }
      }
    }
    function finish(renderer, world, camera) {
      restore();
      after.call(this, renderer, world, camera);
    }
    scene.onBeforeRender = cull;
    scene.onAfterRender = finish;
    group.addEventListener('removed', () => {
      restore();
      if (scene.onBeforeRender === cull) scene.onBeforeRender = before;
      if (scene.onAfterRender === finish) scene.onAfterRender = after;
    });
  }

  function build(scene, mode, mapId = 'cargo_bay', renderer = null, mapOptions = null) {
    const maxAniso = (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy)
      ? Math.min(renderer.capabilities.getMaxAnisotropy(), (window.innerWidth <= 900 ? 4 : 8))
      : 4;
    const mapCfg = (GameData.MAPS && GameData.MAPS[mapId]) || GameData.MAPS.cargo_bay;
    const extDiffId = (mapOptions && mapOptions.difficulty) || (mapCfg.difficulties && mapCfg.difficulties[0]) || 'stable';
    const extDiffCfg = (mode === 'extraction' && GameData.EXTRACTION_DIFFICULTIES && GameData.EXTRACTION_DIFFICULTIES[extDiffId]) || null;
    const effTierBoost = (mapCfg.tierBoost || 0) + (extDiffCfg ? (extDiffCfg.tierBoostDelta || 0) : 0);
    const mapGroup = new THREE.Group();
    const colliders = [];
    const wallMeshes = [];
    const overheadColliders = [];
    // 只由固定地面、建築及掩體的建立路徑呼叫，不遍歷場景猜測物件用途。
    function addFixedMesh(mesh) {
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      mapGroup.add(mesh);
    }
    const crates = [];
    const terminals = [];
    const extractPoints = [];
    const hallPedestals = [];
    const vehicles = [];

    // Per-Map Theme Palette (Expanded 320x320 Sci-Fi City with Clear Horizon Visibility)
    const themes = {
      cargo_bay: {
        sky: 0x14122d, fog: 0.0058, hemiTop: 0x9081ba, hemiBot: 0x311c57,
        floorBg: '#12203c', wallBase: '#1b2243', wallStripe: '#00ecff',
        accentA: 0x00ecff, accentB: 0xff237b
      },
      frost_harbor: {
        sky: 0x0e2446, fog: 0.0058, hemiTop: 0xaee6ff, hemiBot: 0x193575,
        floorBg: '#102337', wallBase: '#173454', wallStripe: '#57faff',
        accentA: 0x57faff, accentB: 0x859aff
      },
      red_reactor: {
        sky: 0x300e25, fog: 0.0058, hemiTop: 0xfa9b98, hemiBot: 0x562433,
        floorBg: '#240e21', wallBase: '#38162a', wallStripe: '#ff305d',
        accentA: 0xff305d, accentB: 0xffac18
      },
      sand_citadel: {
        sky: 0x321832, fog: 0.0058, hemiTop: 0xffc383, hemiBot: 0x593152,
        floorBg: '#231328', wallBase: '#422133', wallStripe: '#ffc428',
        accentA: 0xffc428, accentB: 0xff5686
      },
      void_citadel: {
        sky: 0x180932, fog: 0.0058, hemiTop: 0xaf85ff, hemiBot: 0x351859,
        floorBg: '#180e30', wallBase: '#29134d', wallStripe: '#fa1cce',
        accentA: 0xfa1cce, accentB: 0x4beaff
      },
      shooting_range: {
        sky: 0x0b1322, fog: 0.0055, hemiTop: 0x8eb8e5, hemiBot: 0x162030,
        floorBg: '#141c28',
        wallBase: '#1b2638', wallStripe: '#2cf4ff',
        accentA: 0x2cf4ff, accentB: 0xffc838
      },
      collection_hall: {
        sky: 0x16070d, fog: 0.0045, hemiTop: 0xffe4d6, hemiBot: 0x2a0f18,
        floorBg: '#160a10',
        wallBase: '#241019', wallStripe: '#ff4d66',
        accentA: 0xff4d66, accentB: 0xffd038
      }
    };
    const th = themes[mapId] || themes.cargo_bay;
    const district = GameData.MAPS?.[mapId]?.district;
    th.district = district;
    const isMegaExtract = (mode === 'extraction' && mapId !== 'shooting_range' && mapId !== 'collection_hall');
    const isMegaBr = (mode === 'br');

    scene.background = new THREE.Color(th.sky);
    scene.fog = new THREE.FogExp2(th.sky, isMegaBr ? th.fog * 0.28 : (isMegaExtract ? th.fog * 0.45 : th.fog));

    const isRangeLight = mapId === 'shooting_range';
    const baseHemiIntensity = isRangeLight ? 0.76 : 0.96;
    const baseSunIntensity = isRangeLight ? 0.98 : 1.30;
    const baseFillIntensity = isRangeLight ? 0.42 : 0.58;
    const hemiLight = new THREE.HemisphereLight(th.hemiTop, th.hemiBot, baseHemiIntensity);
    mapGroup.add(hemiLight);
    const dir = new THREE.DirectionalLight(isRangeLight ? 0xfff5e8 : 0xf4f9ff, baseSunIntensity);
    dir.position.set(45, 78, 35);
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -52;
    dir.shadow.camera.right = 52;
    dir.shadow.camera.top = 52;
    dir.shadow.camera.bottom = -52;
    dir.shadow.camera.near = 5;
    dir.shadow.camera.far = 185;
    dir.shadow.bias = -0.00018;
    dir.shadow.normalBias = 0.028;
    mapGroup.add(dir);
    mapGroup.add(dir.target);
    const fillDir = new THREE.DirectionalLight(0x6eb8f0, baseFillIntensity);
    fillDir.position.set(-55, 52, -45);
    mapGroup.add(fillDir);
    const isMobSky = (window.innerWidth <= 1024 && (navigator.maxTouchPoints > 0 || window.innerWidth <= 900));
    const compact = isMobSky || !!window.SZ_DEVICE?.isLowEnd || !!window.SZ_DEVICE?.isMobile;
    if (!compact) {
      const rimDir = new THREE.DirectionalLight(0xc8ecff, isRangeLight ? 0.38 : 0.48);
      rimDir.position.set(-38, 28, -56);
      mapGroup.add(rimDir);
      // UE5 Lumen 風格地面霓虹間接反彈補光（由下往上柔和染色暗部垂直面，消除死黑陰影）
      const lumenBounce = new THREE.DirectionalLight(th.accentA || 0x2cf4ff, isRangeLight ? 0.14 : 0.22);
      lumenBounce.position.set(18, -32, -24);
      mapGroup.add(lumenBounce);
    }
    const skyDomeRadius = isMegaBr ? (isMobSky ? 360 : 820) : (isMobSky ? 260 : 500);
    const skyDome = createAtmosphericSkyDome(th, dir.position.clone().normalize(), skyDomeRadius);
    mapGroup.add(skyDome);
    // engine.js 以 scene.background 為霧色基準，兩者需一起設定。
    const haze = skyDome.userData.hazeColor;
    if (haze) {
      scene.background.copy(haze);
      scene.fog.color.copy(haze);
    }

    // Key POI lights
    [
      { pos: [0, 10, 0], color: th.accentB, intensity: isRangeLight ? 0.85 : 1.6, dist: 42 },
      { pos: [-34, 7, -22], color: mapId === 'cargo_bay' ? 0xffb055 : th.accentA, intensity: isRangeLight ? 0.65 : 1.3, dist: 34 },
      { pos: [34, 7, -22], color: mapId === 'cargo_bay' ? 0xff4a38 : th.accentB, intensity: isRangeLight ? 0.65 : 1.3, dist: 34 },
      { pos: [0, 7, -58], color: 0x00ff9d, intensity: isRangeLight ? 0.85 : 1.4, dist: 28 },
      { pos: [0, 7, 58], color: 0x00ff9d, intensity: isRangeLight ? 0.7 : 1.4, dist: 28 }
    ].slice(0,district && compact ? 2 : 5).forEach(l => {
      const pl = new THREE.PointLight(l.color, l.intensity, l.dist);
      pl.position.set(...l.pos);
      mapGroup.add(pl);
    });

    // Non-Square / Rectangular / Irregular 5x Mega Extraction World Specs!
    const isRange = mapId === 'shooting_range';
    const isHall = mapId === 'collection_hall';

    const activeSpec = isMegaExtract ? (MEGA_SHAPE_SPECS[mapId] || MEGA_SHAPE_SPECS.cargo_bay) : null;
    const mapHalfX = isHall ? 17.5 : (isRange ? 71 : (isMegaBr ? 900 : (activeSpec ? activeSpec.halfX : 158)));
    const mapHalfZ = isHall ? 14.5 : (isRange ? 71 : (isMegaBr ? 900 : (activeSpec ? activeSpec.halfZ : 158)));
    const mapHalf = Math.max(mapHalfX, mapHalfZ);
    const mapCutouts = activeSpec ? activeSpec.cutouts : [];
    const outlinePoly = isHall
      ? [[-17.5, -14.5], [17.5, -14.5], [17.5, 14.5], [-17.5, 14.5]]
      : (isRange
        ? [[-71, -71], [71, -71], [71, 71], [-71, 71]]
        : (isMegaBr
          ? [[-900, -900], [900, -900], [900, 900], [-900, 900]]
          : (activeSpec ? activeSpec.outlinePoly : [[-158, -158], [158, -158], [158, 158], [-158, 158]])));

    function isInsidePlayable(x, z, margin = 0) {
      if (Math.abs(x) > mapHalfX - margin || Math.abs(z) > mapHalfZ - margin) return false;
      for (const c of mapCutouts) {
        if (x >= c.minX - margin && x <= c.maxX + margin && z >= c.minZ - margin && z <= c.maxZ + margin) {
          return false;
        }
      }
      return true;
    }

    const surfBump = getSurfaceBumpTexture();
    const floorMat = createPavement(mapId, th, compact, maxAniso);
    if (activeSpec && mapCutouts.length > 0 && outlinePoly.length >= 3) {
      // Irregular L / T / Cross Playable Floor Polygon!
      const shape = new THREE.Shape();
      outlinePoly.forEach(([px, pz], idx) => {
        if (idx === 0) shape.moveTo(px, -pz);
        else shape.lineTo(px, -pz);
      });
      shape.closePath();
      const sGeo = new THREE.ShapeGeometry(shape);
      const uv = sGeo.attributes.uv;
      const pos = sGeo.attributes.position;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, pos.getX(i) / 6, pos.getY(i) / 6);
      }
      uv.needsUpdate = true;
      const floor = new THREE.Mesh(sGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      addFixedMesh(floor);

      // Deep dark void / ocean floor strictly below the playable cliff platform!
      const voidFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(mapHalfX * 2 + 340, mapHalfZ * 2 + 340),
        new THREE.MeshBasicMaterial({ color: 0x050914 })
      );
      voidFloor.rotation.x = -Math.PI / 2;
      voidFloor.position.y = -3.8;
      addFixedMesh(voidFloor);
    } else {
      const fW = isRange ? 144 : mapHalfX * 2;
      const fD = isRange ? 144 : mapHalfZ * 2;
      const plane = new THREE.PlaneGeometry(fW, fD);
      const uv = plane.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*fW/6,uv.getY(i)*fD/6);
      const floor = new THREE.Mesh(plane, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      addFixedMesh(floor);
    }

    // Keep architectural metalness low (0.12~0.22) so faces away from the sun NEVER turn pitch-black!
    const facadeTexA = createFacadeTexture(th.wallBase, th.wallStripe, th.wallStripe, maxAniso);
    // B 棟底色提亮，與 A 棟的深色石材拉開層次。
    const glassBase = district ? '#' + new THREE.Color(th.wallBase).lerp(new THREE.Color(th.hemiTop), .24).getHexString() : '#233652';
    const facadeTexB = createFacadeTexture(glassBase, district ? '#'+th.accentB.toString(16).padStart(6,'0') : '#44e5ff', '#ffc838', maxAniso);
    const archNormal = getArchNormalTexture();
    const archMapOpt = archNormal ? { normalMap: archNormal, normalScale: new THREE.Vector2(0.72, 0.72) } : { bumpMap: surfBump, bumpScale: 0.025 };
    const matWall = new THREE.MeshStandardMaterial({ map: createWallTexture(th.wallBase, th.wallStripe, maxAniso, district), ...archMapOpt, roughness: 0.68, metalness: 0.14, envMapIntensity: 0.82 });
    const matFacadeA = new THREE.MeshStandardMaterial({ map: facadeTexA, ...(archNormal ? { normalMap: archNormal, normalScale: new THREE.Vector2(0.45, 0.45) } : {}), emissive: new THREE.Color(th.accentA), emissiveMap: facadeTexA, emissiveIntensity: 0.28, roughness: 0.56, metalness: 0.20, envMapIntensity: 0.96 });
    const matFacadeB = new THREE.MeshStandardMaterial({ map: facadeTexB, ...(archNormal ? { normalMap: archNormal, normalScale: new THREE.Vector2(0.45, 0.45) } : {}), emissive: new THREE.Color(0x2cf4ff), emissiveMap: facadeTexB, emissiveIntensity: 0.26, roughness: 0.54, metalness: 0.22, envMapIntensity: 1.02 });
    const matRoof = new THREE.MeshStandardMaterial({ color: 0x263854, ...archMapOpt, roughness: 0.64, metalness: 0.16, envMapIntensity: 0.78 });
    const ceilBaseHex = '#' + new THREE.Color(th.wallBase).lerp(new THREE.Color(0xc8dcf0), 0.34).getHexString();
    const ceilEmissive = new THREE.Color(th.hemiTop).lerp(new THREE.Color(0x2d4360), 0.55);
    const matCeiling = new THREE.MeshStandardMaterial({
      map: createCeilingTexture(ceilBaseHex, th.wallStripe, maxAniso),
      emissive: ceilEmissive,
      emissiveIntensity: 0.24,
      bumpMap: surfBump,
      bumpScale: 0.016,
      roughness: 0.66,
      metalness: 0.12,
      envMapIntensity: 0.64
    });
    const matCeilingLight = new THREE.MeshBasicMaterial({ color: 0xe6f6ff });
    const matSubA = new THREE.MeshStandardMaterial({ map: createWallTexture('#183a36', '#00ff9d', maxAniso), ...archMapOpt, roughness: 0.64, metalness: 0.14, envMapIntensity: 0.80 });
    const matSubB = new THREE.MeshStandardMaterial({ map: createWallTexture('#3a1e2e', '#ff2a75', maxAniso), ...archMapOpt, roughness: 0.64, metalness: 0.16, envMapIntensity: 0.80 });
    const matVault = new THREE.MeshStandardMaterial({ map: createWallTexture('#382f1e', '#ffb800', maxAniso), ...archMapOpt, roughness: 0.50, metalness: 0.26, envMapIntensity: 0.94 });
    const matCover = new THREE.MeshStandardMaterial({ color: 0x30425e, ...archMapOpt, roughness: 0.62, metalness: 0.16, envMapIntensity: 0.84 });
    if(district) {
      matRoof.color.setHex(0x161427);
      matCover.map=matWall.map;
      matCover.color.setHex(0xbcb2d9);
      matVault.map=createWallTexture('#292037','#ffbe27',maxAniso,district);
      matFacadeB.emissive.setHex(th.accentB);
      matWall.emissive.setHex(th.accentA);
      matWall.emissiveMap=matWall.map;
      matWall.emissiveIntensity=.14;
      for (const m of [matWall,matCover,matRoof,matSubA,matSubB,matVault]) {
        m.onBeforeCompile = shadeStructureVertices;
      }
      matFacadeA.onBeforeCompile = matFacadeB.onBeforeCompile = shadeFacade;
      matFacadeA.emissiveMap = matFacadeB.emissiveMap = null;
      matFacadeA.color.setHex(0xc2bfd0);
      matFacadeB.metalness = .3;
      // 轉運區橋面與高架公路共用柏油法線，貼圖比例按公尺統一。
      if(mapId==='cargo_bay') {
        matRoof.bumpMap = null;
        matRoof.normalMap = floorMat.normalMap;
        matRoof.normalScale.set(.6,.6);
      }
    }
    const matNeonA = new THREE.MeshBasicMaterial({ color: th.accentA });
    const matNeonB = new THREE.MeshBasicMaterial({ color: th.accentB });

    // World-space planar UV scaling so NO wall, building, or skyscraper ever stretches or squishes its texture!
    function applyWorldBoxUV(geo, w, h, d, tileSize = 6, facade = false) {
      const uv = geo.attributes.uv;
      const pos = geo.attributes.position;
      const norm = geo.attributes.normal;
      if (!uv || !pos || !norm) return;
      // 完整開間貼齊門邊與樓板。厚度一公尺的牆端只取框柱，避免半扇窗。
      const scale = span => span < 2 ? .07 / span : Math.max(1, Math.round(span / 5)) / span;
      const sx = facade ? scale(w) : 1 / tileSize;
      const sz = facade ? scale(d) : 1 / tileSize;
      const sy = facade ? Math.max(1, Math.round(h / 3.15)) / h : 1 / tileSize;
      for (let i = 0; i < uv.count; i++) {
        const nx = norm.getX(i);
        const ny = norm.getY(i);
        const px = pos.getX(i);
        const py = pos.getY(i);
        const pz = pos.getZ(i);
        // 依各面朝外觀看時的右向量展開，避免負 Z 與正 X 牆面反字。
        if (Math.abs(nx) > 0.5) {
          uv.setXY(i, (-nx * pz + d / 2) * sz, (py + h / 2) * sy);
        } else if (Math.abs(ny) > 0.5) {
          uv.setXY(i, (px + w / 2) / tileSize, (-ny * pz + d / 2) / tileSize);
        } else {
          uv.setXY(i, (norm.getZ(i) * px + w / 2) * sx, (py + h / 2) * sy);
        }
      }
      uv.needsUpdate = true;
    }

    // 只接收建圖期間新建、可釋放的幾何，不能傳入模型快取或既有網格。
    function mergeChunkGeometries(geoms, colors, rayParts) {
      let totalVerts = 0;
      let totalIdx = 0;
      for (let i = 0; i < geoms.length; i++) {
        const g = geoms[i];
        totalVerts += g.attributes.position.count;
        totalIdx += g.index ? g.index.count : g.attributes.position.count;
      }
      const posArr = new Float32Array(totalVerts * 3);
      const normArr = new Float32Array(totalVerts * 3);
      const uvArr = new Float32Array(totalVerts * 2);
      const colorArr = colors && new Float32Array(totalVerts * 3);
      const idxArr = totalVerts > 65535 ? new Uint32Array(totalIdx) : new Uint16Array(totalIdx);

      let vOff = 0;
      let iOff = 0;
      for (let i = 0; i < geoms.length; i++) {
        const g = geoms[i];
        const p = g.attributes.position;
        const n = g.attributes.normal;
        const u = g.attributes.uv;
        if (rayParts) {
          g.computeBoundingBox();
          rayParts.push({ box: g.boundingBox.expandByScalar(0.0001), start: iOff, count: g.index ? g.index.count : p.count });
        }
        posArr.set(p.array, vOff * 3);
        if (n) normArr.set(n.array, vOff * 3);
        if (u) uvArr.set(u.array, vOff * 2);
        if (colorArr) {
          for (let j = vOff; j < vOff + p.count; j++) colors[i].toArray(colorArr, j * 3);
        }
        if (g.index) {
          const srcIdx = g.index.array;
          for (let k = 0; k < srcIdx.length; k++) idxArr[iOff + k] = srcIdx[k] + vOff;
          iOff += srcIdx.length;
        } else {
          for (let k = 0; k < p.count; k++) idxArr[iOff + k] = k + vOff;
          iOff += p.count;
        }
        vOff += p.count;
        g.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      if (colorArr) merged.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));
      merged.setIndex(new THREE.BufferAttribute(idxArr, 1));
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      return merged;
    }

    const staticBuckets = new Map();
    const opaqueWalls = [];
    // 每張地圖獨立持有材質。只有兩款純色燈帶可共用頂點色材質，貼圖與著色器按實例隔離。
    const staticMaterialPool = new Map();
    function queueStructure(geo, material, x, z, solid, casts) {
      const trim = material === matNeonA || material === matNeonB;
      const style = trim ? 'trim' : material;
      let pooled = staticMaterialPool.get(style);
      if (!pooled) {
        pooled = trim ? new THREE.MeshBasicMaterial({ vertexColors: true }) : material;
        staticMaterialPool.set(style, pooled);
      }
      // 中央街區跨越原點。大型戰區保留空間剔除，投影與射線檢測使用不同的批次。
      const span = isMegaBr ? 320 : 1024;
      const key = `${pooled.id}_${+solid}_${+casts}_${Math.round(x / span)}_${Math.round(z / span)}`;
      let bucket = staticBuckets.get(key);
      if (!bucket) {
        bucket = { material: pooled, solid, casts, fixed: true, geoms: [], colors: trim ? [] : null };
        staticBuckets.set(key, bucket);
      }
      bucket.geoms.push(geo);
      if (trim) bucket.colors.push(material.color);
    }
    let batchedChunkCount = 0;
    const city = district && makeCityKit(th,district,compact,staticBuckets);
    if(city) {
      buildDistrict(mapId,city,compact);
    }

    // 倒角立方體：6 面＋12 條斜邊＋8 個角三角（平滑法線分面），斜邊可接住高光，消除積木感；仍為索引幾何，可併入批次。
    function createChamferBoxGeometry(w, h, d, c) {
      const hs = [w / 2, h / 2, d / 2];
      const pos = [], nor = [], idx = [];
      const pushPoly = (pts, n) => {
        const a = pts[0], b = pts[1], e = pts[2];
        const cx = (b[1] - a[1]) * (e[2] - a[2]) - (b[2] - a[2]) * (e[1] - a[1]);
        const cy = (b[2] - a[2]) * (e[0] - a[0]) - (b[0] - a[0]) * (e[2] - a[2]);
        const cz = (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]);
        if (cx * n[0] + cy * n[1] + cz * n[2] < 0) pts = pts.slice().reverse();
        const base = pos.length / 3;
        pts.forEach(p => { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); });
        for (let k = 1; k < pts.length - 1; k++) idx.push(base, base + k, base + k + 1);
      };
      const inner = i => hs[i] - c;
      for (let a = 0; a < 3; a++) for (const sa of [-1, 1]) {
        const u = (a + 1) % 3, v = (a + 2) % 3;
        const mk = (su, sv) => { const p = [0, 0, 0]; p[a] = sa * hs[a]; p[u] = su * inner(u); p[v] = sv * inner(v); return p; };
        const n = [0, 0, 0]; n[a] = sa;
        pushPoly([mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)], n);
      }
      for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
        const t = 3 - a - b;
        const mk = (onA, st) => { const p = [0, 0, 0]; p[a] = sa * (onA ? hs[a] : inner(a)); p[b] = sb * (onA ? inner(b) : hs[b]); p[t] = st * inner(t); return p; };
        const n = [0, 0, 0]; n[a] = sa * Math.SQRT1_2; n[b] = sb * Math.SQRT1_2;
        pushPoly([mk(true, -1), mk(true, 1), mk(false, 1), mk(false, -1)], n);
      }
      const k3 = 1 / Math.sqrt(3);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        const s = [sx, sy, sz];
        const pts = [0, 1, 2].map(a => s.map((sv, i) => sv * (i === a ? hs[i] : inner(i))));
        pushPoly(pts, [sx * k3, sy * k3, sz * k3]);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
      geo.setIndex(idx);
      return geo;
    }

    function addBox(x, y, z, w, h, d, material, solid = true) {
      const minDim = Math.min(w, h, d);
      const bevel = material === matCover && minDim >= 0.3 && Math.max(w, h, d) <= 12;
      const geo = bevel ? createChamferBoxGeometry(w, h, d, Math.min(0.07, minDim * 0.12)) : new THREE.BoxGeometry(w, h, d);
      if (bevel) {
        applyWorldBoxUV(geo, w, h, d, 2.6);
      } else if (material && (material.map || material === matRoof || material === matCeiling)) {
        const tile = material === matCeiling ? 3.8 : (material === matCover ? 2.6 : 6);
        applyWorldBoxUV(geo, w, h, d, tile, material === matFacadeA || material === matFacadeB);
      }
      geo.translate(x, y, z);
      const isSolid = solid === true;
      const isUpper = solid === 'upper';
      // 門楣、高層樓板、屋頂、陽台、欄杆與天橋歸入 overheadColliders：
      // 玩家可踩踏站立／受天花板淨空約束／擋子彈與鏡頭，同時不阻塞一樓地面 Bot 路徑與小地圖輪廓。
      const overhead = isUpper || (!isSolid && material === matRoof && y - h / 2 > 2);
      const casts = isSolid ? (h >= 0.8 && h <= 24) : (isUpper && h >= 0.22 && h <= 16);
      queueStructure(geo, material, x, z, isSolid || overhead, casts);
      if (overhead) {
        overheadColliders.push({ minX: x-w/2, maxX: x+w/2, minZ: z-d/2, maxZ: z+d/2,
          minY: y-h/2, maxY: y+h/2, overhead: true });
      }
      if (isSolid) {
        if (mode === 'extraction' && h >= 1 && !material.transparent && material.depthWrite) {
          // 僅使用確實有幾何的實心牆內部，不能拿碰撞代理、圓柱或互動物件當遮擋體。
          opaqueWalls.push(new THREE.Box3(
            new THREE.Vector3(x-w/2, y-h/2, z-d/2),
            new THREE.Vector3(x+w/2, y+h/2, z+d/2)
          ).expandByScalar(-.01));
        }
        colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y - h / 2, maxY: y + h / 2 });
      }
      return null;
    }

    // 建築合批繪製，但射線只需檢查沿途構件。精確命中仍交給 Three.js 處理倒角、圓柱和材質面向。
    const localRay = new THREE.Ray(), inverseWorld = new THREE.Matrix4();
    const rayEnd = new THREE.Vector3(), rayBounds = new THREE.Box3();
    function castStaticBatch(caster, hits) {
      const geo = this.geometry, range = geo.drawRange;
      const cast = THREE.Mesh.prototype.raycast;
      if (!Number.isFinite(caster.far) || range.start !== 0 || range.count !== Infinity) {
        return cast.call(this, caster, hits);
      }
      inverseWorld.copy(this.matrixWorld).invert();
      localRay.copy(caster.ray).applyMatrix4(inverseWorld);
      caster.ray.at(caster.far, rayEnd).applyMatrix4(inverseWorld);
      rayBounds.makeEmpty().expandByPoint(localRay.origin).expandByPoint(rayEnd);
      if (!rayBounds.intersectsBox(geo.boundingBox)) return;
      try {
        for (const part of this._rayParts) {
          if (!rayBounds.intersectsBox(part.box) || !localRay.intersectsBox(part.box)) continue;
          geo.setDrawRange(part.start, part.count);
          cast.call(this, caster, hits);
        }
      } finally {
        geo.setDrawRange(0, Infinity);
      }
    }

    function flushStaticBatches() {
      staticBuckets.forEach(bucket => {
        if (!bucket.geoms.length) return;
        const parts = bucket.solid && bucket.geoms.length >= 8 ? [] : null;
        const mergedGeo = mergeChunkGeometries(bucket.geoms, bucket.colors, parts);
        const mesh = new THREE.Mesh(mergedGeo, bucket.material);
        if (parts) {
          mesh._rayParts = parts;
          mesh.raycast = castStaticBatch;
        }
        mesh.castShadow = bucket.casts;
        mesh.receiveShadow = bucket.casts;
        if (bucket.fixed) addFixedMesh(mesh);
        else mapGroup.add(mesh);
        if (bucket.solid) wallMeshes.push(mesh);
        batchedChunkCount++;
      });
      staticBuckets.clear();
      staticMaterialPool.clear();
    }

    function addCylinderPillar(x, z, radius, height, material, batch = false) {
      const geo = new THREE.CylinderGeometry(radius, radius * 1.08, height, 14);
      if (batch) {
        geo.translate(x, height / 2, z);
        queueStructure(geo, material, x, z, true, true);
      } else {
        // 地標圓柱保留局部座標，避免烘焙後與裝飾交界處產生深度誤差。
        const pillar = new THREE.Mesh(geo, material);
        pillar.position.set(x, height / 2, z);
        pillar.castShadow = pillar.receiveShadow = true;
        addFixedMesh(pillar);
        wallMeshes.push(pillar);
      }
      if (radius >= 2.2) {
        const a = +(radius * 1.02).toFixed(2);
        const b = +(radius * 0.44).toFixed(2);
        const d = +(radius * 0.76).toFixed(2);
        colliders.push(
          { minX: x - a, maxX: x + a, minZ: z - b, maxZ: z + b, maxY: height },
          { minX: x - b, maxX: x + b, minZ: z - a, maxZ: z + a, maxY: height },
          { minX: x - d, maxX: x + d, minZ: z - d, maxZ: z + d, maxY: height }
        );
      } else {
        colliders.push({ minX: x - radius, maxX: x + radius, minZ: z - radius, maxZ: z + radius, maxY: height });
      }
    }

    // Perimeter Boundary Walls Tracing Exact Rectangular / L / T / Cross Outline Polygon!
    for (let i = 0; i < outlinePoly.length; i++) {
      const [x1, z1] = outlinePoly[i];
      const [x2, z2] = outlinePoly[(i + 1) % outlinePoly.length];
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const dx = Math.abs(x2 - x1);
      const dz = Math.abs(z2 - z1);
      if (dx >= dz) {
        addBox(mx, 4.5, mz, dx + 2.2, 9, 2.2, matWall);
        addBox(mx, 9.12, mz, dx + 2.2, 0.24, 2.4, matNeonA, false);
      } else {
        addBox(mx, 4.5, mz, 2.2, 9, dz + 2.2, matWall);
        addBox(mx, 9.12, mz, 2.4, 0.24, dz + 2.2, matNeonB, false);
      }
    }
    // Register cutout chasm boxes as solid impassable colliders (tagged isCutout so Tactical Map renders chasm, not wall!)
    mapCutouts.forEach(c => {
      colliders.push({ minX: c.minX, maxX: c.maxX, minZ: c.minZ, maxZ: c.maxZ, maxY: 32, isCutout: true });
    });

    // ==================== SCI-FI ARCHITECTURAL BUILDING & CITY DISTRICT BUILDERS ====================
    // 程序化立面細節：角柱、豎管、層間腰線、壁柱、屋簷、招牌與屋角警示燈。
    // 一律 solid=false 並沿用既有材質，幾何全數併入靜態合批；按門洞／陽台淨空自動分段，絕不橫切四向出入口。
    function addBuildingDetail(cx, cz, w, d, h, trimMat, opts = null) {
      const cfg = (typeof opts === 'number') ? { doorW: opts } : (opts || {});
      const doorW = cfg.doorW || 0;
      const doorH = cfg.doorH || 3.0;
      const floors = cfg.floors || 1;
      const floorH = cfg.floorH || 0;
      const roofParapet = cfg.roofParapet || 0;
      const balcWNS = cfg.balcWNS || 0;
      const balcWEW = cfg.balcWEW || 0;
      const fx = w / 2, fz = d / 2;

      // 四角結構柱 + 立面豎管 + 屋角警示燈（置於女兒牆頂緣之上，避免被屋頂版遮住）。
      const beaconY = roofParapet > 0 ? (h + roofParapet + 0.24) : (h + 1.08);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addBox(cx + sx * fx, h / 2, cz + sz * fz, 0.64, h, 0.64, matCover, false);
        addBox(cx + sx * (fx - 0.28), h * 0.48, cz + sz * (fz + 0.1), 0.16, h * 0.90, 0.16, matCover, false);
        addBox(cx + sx * (fx + 0.28), beaconY, cz + sz * (fz + 0.28), 0.40, 0.28, 0.40, trimMat, false);
      }

      // 分段腰線輔助：在門洞淨空或高層陽台範圍內自動截斷收邊，塔樓維持連續環繞。
      function addSegmentedBand(x, y, z, width, height, depth, mat, clearSpan) {
        if (!clearSpan || clearSpan <= 0) {
          addBox(x, y, z, width, height, depth, mat, false);
          return;
        }
        const alongX = width > depth;
        const totalSpan = alongX ? width : depth;
        const segLen = (totalSpan - clearSpan) / 2;
        if (segLen <= 0.35) return;
        for (const side of [-1, 1]) {
          const offset = side * (clearSpan + segLen) / 2;
          if (alongX) addBox(x + offset, y, z, segLen, height, depth, mat, false);
          else addBox(x, y, z + offset, width, height, segLen, mat, false);
        }
      }

      // 層間腰線：多層住宅精準對齊每一層真實樓板標高（避開門洞與外挑陽台）；單層建築／塔樓採 0.34h/0.68h 並於門洞截斷。
      const bandYs = (floors >= 2 && floorH > 0)
        ? Array.from({ length: floors - 1 }, (_, i) => (i + 1) * floorH - 0.08)
        : [h * 0.34, h * 0.68];
      for (const y of bandYs) {
        const blocksDoor = doorW > 0 && (y - 0.16 < doorH);
        const clearNS = blocksDoor ? (doorW + 0.24) : (balcWNS > 0 ? balcWNS + 0.2 : 0);
        const clearEW = blocksDoor ? (doorW + 0.24) : (balcWEW > 0 ? balcWEW + 0.2 : 0);
        for (const sz of [-1, 1]) {
          addSegmentedBand(cx, y, cz + sz * (fz + 0.08), w + 0.3, 0.26, 0.18, matRoof, clearNS);
          addSegmentedBand(cx, y + 0.15, cz + sz * (fz + 0.18), w + 0.3, 0.06, 0.06, trimMat, clearNS);
        }
        for (const sx of [-1, 1]) {
          addSegmentedBand(cx + sx * (fx + 0.08), y, cz, 0.18, 0.26, d + 0.3, matRoof, clearEW);
          addSegmentedBand(cx + sx * (fx + 0.18), y + 0.15, cz, 0.06, 0.06, d + 0.3, trimMat, clearEW);
        }
      }

      // 牆面分隔壁柱：置於實體門垛兩側（避開中央門洞與外牆開窗洞口）。
      const pilasterX = doorW > 0 ? (doorW / 2 + 0.32) : w * 0.26;
      const pilasterZ = doorW > 0 ? (doorW / 2 + 0.32) : d * 0.26;
      for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
        if (pilasterX < fx - 0.6) {
          addBox(cx + sx * pilasterX, h * 0.5, cz + sz * (fz + 0.09), 0.24, h - 0.16, 0.18, matCover, false);
        }
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        if (pilasterZ < fz - 0.6) {
          addBox(cx + sx * (fx + 0.09), h * 0.5, cz + sz * pilasterZ, 0.18, h - 0.16, 0.24, matCover, false);
        }
      }

      // 屋簷：多層建築貼齊天台頂板外緣，塔樓維持原有高位挑檐。
      const eaveY = roofParapet > 0 ? (h - 0.04) : (h + 0.78);
      for (const sz of [-1, 1]) {
        addBox(cx, eaveY, cz + sz * (fz + 0.42), w + 1.1, 0.22, 0.46, matRoof, false);
        addBox(cx, eaveY + 0.14, cz + sz * (fz + 0.64), w + 1.1, 0.06, 0.08, trimMat, false);
      }
      for (const sx of [-1, 1]) {
        addBox(cx + sx * (fx + 0.42), eaveY, cz, 0.46, 0.22, d + 1.1, matRoof, false);
        addBox(cx + sx * (fx + 0.64), eaveY + 0.14, cz, 0.08, 0.06, d + 1.1, trimMat, false);
      }

      // 招牌：南向懸挑牌體與發光面板（若城區套件已掛載高空霓虹招牌則不重複堆疊；單層高於門楣，徹底杜絕遮擋門洞）。
      if (!cfg.skipSign) {
        const sw = Math.min(w * 0.42, 8.2);
        const signY = roofParapet > 0 ? (h + roofParapet + 0.72) : (doorW > 0 ? Math.max(h - 0.48, doorH + 0.68) : (h - 0.85));
        addBox(cx, signY, cz + fz + 0.34, sw, 1.05, 0.18, matCover, false);
        addBox(cx, signY, cz + fz + 0.45, sw - 0.55, 0.66, 0.06, trimMat, false);
      }
    }

    // 紀錄多層建築高樓層物資箱生成點（撤離／大逃殺模式自動在 2F~4F／天台投放高價值物資箱）
    const upperCrateDefs = [];

    // 室內井字天花板＋結構樑＋嵌燈輔助（用於多層樓各層與貨櫃港醫療站／軍械庫）
    function addCeilingDetailBand(minX, maxX, minZ, maxZ, ceilUnderY, trimMat) {
      const spanX = maxX - minX;
      const spanZ = maxZ - minZ;
      if (spanX < 2.4 || spanZ < 2.4) return;
      const midX = (minX + maxX) / 2;
      const midZ = (minZ + maxZ) / 2;
      // 橫向結構樑（間距 ~4.8m）
      const ribCountX = Math.max(1, Math.min(4, Math.floor(spanX / 5.2)));
      for (let i = 1; i <= ribCountX; i++) {
        const rx = minX + (spanX * i) / (ribCountX + 1);
        addBox(rx, ceilUnderY - 0.075, midZ, 0.24, 0.15, spanZ - 0.25, matCover, false);
      }
      // 縱向結構樑與內嵌 LED 導光燈帶
      const ribCountZ = Math.max(1, Math.min(3, Math.floor(spanZ / 5.4)));
      for (let j = 1; j <= ribCountZ; j++) {
        const rz = minZ + (spanZ * j) / (ribCountZ + 1);
        addBox(midX, ceilUnderY - 0.065, rz, spanX - 0.25, 0.13, 0.22, matCover, false);
      }
      // 吸頂矩形燈盤（上方深色燈槽底座＋下方外露高亮 LED 柔光燈板，確保室內抬頭清晰可見照明燈帶）
      const stripCols = Math.max(1, Math.min(3, Math.floor(spanX / 6.2)));
      const stripRows = Math.max(1, Math.min(2, Math.floor(spanZ / 6.2)));
      for (let ix = 0; ix < stripCols; ix++) {
        const lx = minX + (spanX * (ix + 0.5)) / stripCols;
        const lLen = Math.min(3.6, (spanX / stripCols) * 0.56);
        for (let iz = 0; iz < stripRows; iz++) {
          const lz = minZ + (spanZ * (iz + 0.5)) / stripRows;
          addBox(lx, ceilUnderY - 0.03, lz, lLen + 0.22, 0.06, 0.44, matCover, false);
          addBox(lx, ceilUnderY - 0.075, lz, lLen, 0.04, 0.30, matCeilingLight, false);
        }
      }
      // 房間邊緣細條霓虹反光槽
      addBox(midX, ceilUnderY - 0.03, minZ + 0.22, spanX - 0.8, 0.04, 0.06, trimMat, false);
      addBox(midX, ceilUnderY - 0.03, maxZ - 0.22, spanX - 0.8, 0.04, 0.06, trimMat, false);
    }

    // 3~4 層大型可進入戰術複合樓（真實天花板、實心樓板、雙向折返樓梯、開窗火線、外挑戰術陽台與可登頂天台）
    function addSciFiHouse(cx, cz, w, d, h, wallMat, trimMat, hasPartition = true, opts = null) {
      const cfg = opts || {};
      const stepRise = 0.16;       // 低於 engine.js STEP_HEIGHT(0.18m)，步行／奔跑全自動平滑上下樓
      const stepsPerFlight = 11;   // 半層 11 階 = 1.76m，一整層 22 階 = 3.52m
      const halfFloorH = stepRise * stepsPerFlight; // 1.76m
      const floorH = halfFloorH * 2;                // 3.52m（扣除 0.26m 樓板後室內淨高 3.26m，第三人稱不頂頭）
      const slabT = 0.26;
      const wallT = 0.85;
      const doorW = 4.0;
      const doorClearH = 2.90;
      const parapetH = 1.15;

      const floors = cfg.floors || (w >= 30 || h >= 7.0 ? 4 : (w >= 20 ? 3 : 2));
      const totalH = floors * floorH;
      const inHX = w / 2 - wallT;
      const inHZ = d / 2 - wallT;
      const hasEWBalcony = d >= 24;
      const balcW = 5.4;
      const balcD = 1.85;

      // 樓梯井佈局：
      // - 中型 3 層樓（22×18m）：西北角寬體折返樓梯井（100% 避開四向 4m 門洞、中庭物資箱與西南終端）
      // - 大型 4 層複合樓（32×26m~36×28m）：西北 + 東南雙對角折返樓梯井（對標塔科夫／三角洲雙路線攻防）
      const dualStairs = (w >= 30 && d >= 24);
      const flightW = w >= 30 ? 2.80 : 2.65;
      const dividerW = 0.22;
      const landingD = w >= 30 ? 2.60 : 2.30;
      const stepD = w >= 30 ? 0.62 : 0.52; // >= 0.52m（遠大於 WALK_RADIUS 0.78 - probe 0.36 = 0.42m，零卡階）
      const flightLen = stepsPerFlight * stepD;
      const stSpanX = landingD + flightLen;
      const stSpanZ = flightW * 2 + dividerW;

      const nwStair = {
        minX: -inHX, maxX: -inHX + stSpanX,
        minZ: -inHZ, maxZ: -inHZ + stSpanZ,
        dir: 1 // 上半段朝 +X 出梯，轉角平台在西側 (-inHX)
      };
      const seStair = dualStairs ? {
        minX: inHX - stSpanX, maxX: inHX,
        minZ: inHZ - stSpanZ, maxZ: inHZ,
        dir: -1 // 180° 鏡像：上半段朝 -X 出梯，轉角平台在東側 (+inHX)
      } : null;

      // 輔助：沿 X 軸或 Z 軸建立帶開窗與門洞的單層外牆
      function addExteriorWallSegment(axis, fixedCoord, spanStart, spanEnd, y0, isGround, allowWindow) {
        const len = spanEnd - spanStart;
        if (len <= 0.2) return;
        const solidMode = isGround ? true : 'upper';
        const mid = (spanStart + spanEnd) / 2;
        const placeWallBox = (uCenter, yCenter, uLen, boxH, thick, mat, sMode) => {
          if (axis === 'x') addBox(cx + uCenter, yCenter, cz + fixedCoord, uLen, boxH, thick, mat, sMode);
          else addBox(cx + fixedCoord, yCenter, cz + uCenter, thick, boxH, uLen, mat, sMode);
        };

        // 寬度足夠時開設實體戰術射擊窗（1.05m 胸牆掩體 + 1.75m 開放射擊口 + 0.72m 上眉牆）
        const minWinSpan = isGround ? 6.8 : 4.2;
        if (allowWindow && len >= minWinSpan) {
          const sillH = 1.05;
          const headH = 0.72;
          const winOpenH = floorH - sillH - headH; // 1.75m
          const winW = Math.min(4.2, Math.max(2.6, len - 2.6));
          const pierW = (len - winW) / 2;
          // 兩側實心結構壁垛
          placeWallBox(spanStart + pierW / 2, y0 + floorH / 2, pierW, floorH, wallT, wallMat, solidMode);
          placeWallBox(spanEnd - pierW / 2, y0 + floorH / 2, pierW, floorH, wallT, wallMat, solidMode);
          // 窗下腰牆（提供站姿對槍與蹲伏全掩護）
          placeWallBox(mid, y0 + sillH / 2, winW + 0.04, sillH, wallT, wallMat, solidMode);
          // 窗台金屬壓頂線
          placeWallBox(mid, y0 + sillH + 0.04, winW + 0.08, 0.08, wallT + 0.14, matCover, false);
          // 窗上過樑
          placeWallBox(mid, y0 + floorH - headH / 2, winW + 0.04, headH, wallT, wallMat, 'upper');
          // 細窄視覺窗欞與外遮陽簷（solid=false，不擋子彈與手雷）
          placeWallBox(mid, y0 + sillH + winOpenH / 2, 0.12, winOpenH, 0.14, matCover, false);
          const outSign = fixedCoord >= 0 ? 1 : -1;
          const hoodCoord = fixedCoord + outSign * (wallT / 2 + 0.18);
          if (axis === 'x') addBox(cx + mid, y0 + floorH - headH + 0.06, cz + hoodCoord, winW + 0.3, 0.12, 0.36, matRoof, false);
          else addBox(cx + hoodCoord, y0 + floorH - headH + 0.06, cz + mid, 0.36, 0.12, winW + 0.3, matRoof, false);
        } else {
          placeWallBox(mid, y0 + floorH / 2, len, floorH, wallT, wallMat, solidMode);
        }
      }

      // 輔助：外挑戰術陽台（可走出去架槍／偵察／翻越轉點，附實體胸高護欄與霓虹緣線）
      function addBalcony(axis, wallSign, y0) {
        const bSlabT = 0.22;
        const railH = 1.05;
        const outBase = (axis === 'x' ? d / 2 : w / 2) + balcD / 2;
        const outEdge = (axis === 'x' ? d / 2 : w / 2) + balcD - 0.10;
        const bx = axis === 'x' ? cx : cx + wallSign * outBase;
        const bz = axis === 'x' ? cz + wallSign * outBase : cz;
        const bw = axis === 'x' ? balcW : balcD;
        const bd = axis === 'x' ? balcD : balcW;
        // 陽台底板（可踩踏 + 底部可視為下層遮雨挑簷）
        addBox(bx, y0 - bSlabT / 2, bz, bw, bSlabT, bd, matRoof, 'upper');
        // 外緣半實心護牆（0.48m 踢腳實體防腳滑 + 頂部扶手橫桿 + 霓虹燈條，開闊視野方便向下壓槍）
        if (axis === 'x') {
          const rz = cz + wallSign * outEdge;
          addBox(cx, y0 + 0.24, rz, balcW, 0.48, 0.18, matCover, 'upper');
          addBox(cx, y0 + railH - 0.05, rz, balcW, 0.10, 0.16, matCover, 'upper');
          addBox(cx, y0 + railH + 0.03, rz, balcW, 0.05, 0.07, trimMat, false);
          // 兩側端頭護欄與立柱
          for (const side of [-1, 1]) {
            const sx = cx + side * (balcW / 2 - 0.09);
            addBox(sx, y0 + 0.24, bz, 0.18, 0.48, balcD, matCover, 'upper');
            addBox(sx, y0 + railH - 0.05, bz, 0.16, 0.10, balcD, matCover, 'upper');
            addBox(sx, y0 + railH / 2, rz, 0.14, railH, 0.14, matCover, false);
            addBox(cx + side * (balcW * 0.22), y0 + railH / 2, rz, 0.10, railH, 0.10, matCover, false);
          }
        } else {
          const rx = cx + wallSign * outEdge;
          addBox(rx, y0 + 0.24, cz, 0.18, 0.48, balcW, matCover, 'upper');
          addBox(rx, y0 + railH - 0.05, cz, 0.16, 0.10, balcW, matCover, 'upper');
          addBox(rx, y0 + railH + 0.03, cz, 0.07, 0.05, balcW, trimMat, false);
          for (const side of [-1, 1]) {
            const sz = cz + side * (balcW / 2 - 0.09);
            addBox(bx, y0 + 0.24, sz, balcD, 0.48, 0.18, matCover, 'upper');
            addBox(bx, y0 + railH - 0.05, sz, balcD, 0.10, 0.16, matCover, 'upper');
            addBox(rx, y0 + railH / 2, sz, 0.14, railH, 0.14, matCover, false);
            addBox(rx, y0 + railH / 2, cz + side * (balcW * 0.22), 0.10, railH, 0.10, matCover, false);
          }
        }
      }

      // 輔助：建立多層折返樓梯井（每層 2×11 階 + 中間轉角平台 + 層間護欄 + 天台梯屋出口）
      function buildStairwell(st) {
        const dir = st.dir; // +1=NW (Flight1往-X、Flight2往+X出梯); -1=SE (Flight1往+X、Flight2往-X出梯)
        const landMinX = dir === 1 ? st.minX : (st.maxX - landingD);
        const landMaxX = dir === 1 ? (st.minX + landingD) : st.maxX;
        const runEdgeX = dir === 1 ? landMaxX : landMinX; // 樓梯接轉角平台側
        const hallEdgeX = dir === 1 ? st.maxX : st.minX;  // 樓梯接大廳樓板側
        const f2CenterZ = dir === 1 ? (st.minZ + flightW / 2) : (st.maxZ - flightW / 2);
        const f1CenterZ = dir === 1 ? (st.maxZ - flightW / 2) : (st.minZ + flightW / 2);
        const divZ = (st.minZ + st.maxZ) / 2;
        const innerGuardZ = dir === 1 ? (st.maxZ + 0.09) : (st.minZ - 0.09);

        for (let f = 0; f < floors; f++) {
          const baseY = f * floorH;
          const midY = baseY + halfFloorH;
          const nextY = (f + 1) * floorH;
          const isGroundFlight = (f === 0);

          // 1) 下半段樓梯 Flight 1（baseY -> midY，從 hallEdgeX 往 runEdgeX 攀升）
          for (let i = 0; i < stepsPerFlight; i++) {
            const topY = baseY + (i + 1) * stepRise;
            const sx = hallEdgeX - dir * ((i + 0.5) * stepD);
            const hStep = isGroundFlight ? topY : 0.26;
            const cyStep = isGroundFlight ? (topY / 2) : (topY - hStep / 2);
            addBox(cx + sx, cyStep, cz + f1CenterZ, stepD + 0.02, hStep, flightW, matRoof, isGroundFlight ? true : 'upper');
            if (i === 0 || i === 5 || i === stepsPerFlight - 1) {
              addBox(cx + sx + dir * (stepD * 0.42), topY + 0.014, cz + f1CenterZ, 0.08, 0.028, flightW - 0.24, trimMat, false);
            }
          }

          // 2) 中間轉角大平台（y = midY，寬度達 5.5~5.8m，180° 轉向極為順暢）
          const landCenterX = (landMinX + landMaxX) / 2;
          const landCenterZ = (st.minZ + st.maxZ) / 2;
          const landH = isGroundFlight ? midY : 0.26;
          const landCy = isGroundFlight ? (midY / 2) : (midY - landH / 2);
          addBox(cx + landCenterX, landCy, cz + landCenterZ, landingD, landH, stSpanZ, matCeiling, isGroundFlight ? true : 'upper');
          addBox(cx + runEdgeX - dir * 0.08, midY + 0.015, cz + landCenterZ, 0.12, 0.03, stSpanZ - 0.2, trimMat, false);

          // 3) 上半段樓梯 Flight 2（midY -> nextY，從 runEdgeX 往 hallEdgeX 攀升並平接上層樓板）
          for (let i = 0; i < stepsPerFlight; i++) {
            const topY = midY + (i + 1) * stepRise;
            const sx = runEdgeX + dir * ((i + 0.5) * stepD);
            // 一樓 Flight 2 前 4 階下方封實為結構基座，防止玩家鑽入低矮斜底卡頭；高階下方留足 >2.1m 淨空
            const solidPlinth = isGroundFlight && i < 4;
            const hStep = solidPlinth ? topY : 0.26;
            const cyStep = solidPlinth ? (topY / 2) : (topY - hStep / 2);
            addBox(cx + sx, cyStep, cz + f2CenterZ, stepD + 0.02, hStep, flightW, matRoof, solidPlinth ? true : 'upper');
            if (i === 0 || i === 5 || i === stepsPerFlight - 1) {
              addBox(cx + sx - dir * (stepD * 0.42), topY + 0.014, cz + f2CenterZ, 0.08, 0.028, flightW - 0.24, trimMat, false);
            }
          }

          // 4) 雙梯道中央分隔欄牆（僅跨樓梯段，不侵入轉角平台）
          const runMidX = (runEdgeX + hallEdgeX) / 2;
          const divTopY = nextY + 0.15;
          const divBaseY = baseY;
          addBox(cx + runMidX, (divBaseY + divTopY) / 2, cz + divZ, flightLen, divTopY - divBaseY, dividerW, matCover, isGroundFlight ? true : 'upper');
          addBox(cx + runMidX, divTopY + 0.04, cz + divZ, flightLen, 0.06, dividerW + 0.04, trimMat, false);

          // 5) 上層樓板梯井口安全護欄（防止在高樓層戰鬥時誤踩掉進梯井）
          if (f < floors - 1) {
            const guardMidX = (st.minX + st.maxX) / 2;
            const guardLen = st.maxX - st.minX;
            addBox(cx + guardMidX, nextY + 0.52, cz + innerGuardZ, guardLen, 1.04, 0.18, matCover, 'upper');
            addBox(cx + guardMidX, nextY + 1.06, cz + innerGuardZ, guardLen, 0.06, 0.20, trimMat, false);
          }
        }

        // 6) 天台樓梯間出入口梯屋（Penthouse Bulkhead：防雨封頂＋寬敞 2.65~2.80m 天台大門＋內部梯井防墜欄）
        const phH = 3.20;
        const phWallT = 0.42;
        const phMidX = (st.minX + st.maxX) / 2;
        const phMidZ = (st.minZ + st.maxZ) / 2;
        const phW = st.maxX - st.minX;
        const phD = st.maxZ - st.minZ;
        // 梯屋頂蓋（含室內照明燈帶）
        addBox(cx + phMidX, totalH + phH + 0.14, cz + phMidZ, phW + 0.5, 0.28, phD + 0.5, matRoof, 'upper');
        addBox(cx + phMidX, totalH + phH - 0.03, cz + phMidZ, phW * 0.65, 0.06, 0.34, matCeilingLight, false);
        addBox(cx + phMidX, totalH + phH + 0.32, cz + phMidZ, phW + 0.56, 0.08, phD + 0.56, trimMat, false);
        // 梯屋背牆（轉角平台外側，採室內裝甲牆材 matWall，避免外牆假窗貼圖出現在室內）
        const backX = dir === 1 ? (st.minX + phWallT / 2) : (st.maxX - phWallT / 2);
        addBox(cx + backX, totalH + phH / 2, cz + phMidZ, phWallT, phH, phD, matWall, 'upper');
        // 梯屋南北雙側牆
        addBox(cx + phMidX, totalH + phH / 2, cz + st.minZ + phWallT / 2, phW, phH, phWallT, matWall, 'upper');
        addBox(cx + phMidX, totalH + phH / 2, cz + st.maxZ - phWallT / 2, phW, phH, phWallT, matWall, 'upper');
        // 梯屋出口側：封閉 Flight1 下行側半幅牆，敞開 Flight2 出口大門（寬度 = flightW）
        addBox(cx + hallEdgeX - dir * (phWallT / 2), totalH + phH / 2, cz + f1CenterZ, phWallT, phH, flightW + dividerW, matWall, 'upper');
        addBox(cx + hallEdgeX - dir * (phWallT / 2), totalH + phH - 0.22, cz + f2CenterZ, phWallT + 0.1, 0.44, flightW + 0.1, matRoof, 'upper');
        addBox(cx + hallEdgeX, totalH + phH - 0.46, cz + f2CenterZ, 0.16, 0.08, flightW, trimMat, false);
      }

      // A. 建立所有樓層外牆、開窗與外挑陽台
      const innerSpanZ = Math.max(doorW + 3.0, d - wallT * 2 - 0.04);
      const halfSpanX = w / 2;
      const halfSpanZ = innerSpanZ / 2;
      for (let f = 0; f < floors; f++) {
        const y0 = f * floorH;
        const isGround = (f === 0);
        const headH = floorH - doorClearH; // 0.62m

        // 南／北向正面外牆（含中央 4.0m 門洞／陽台門 + 兩側開窗牆段）
        for (const sz of [-1, 1]) {
          const zWall = sz * (d / 2 - wallT / 2);
          addExteriorWallSegment('x', zWall, -halfSpanX, -doorW / 2, y0, isGround, true);
          addExteriorWallSegment('x', zWall, doorW / 2, halfSpanX, y0, isGround, true);
          // 中央 4.0m 門楣（一樓大門 / 高層陽台門）
          addBox(cx, y0 + floorH - headH / 2, cz + zWall, doorW + 0.04, headH, wallT + 0.12, matRoof, 'upper');
          addBox(cx, y0 + doorClearH + 0.05, cz + zWall + sz * (wallT / 2 + 0.08), doorW, 0.09, 0.10, trimMat, false);
          if (!isGround) addBalcony('x', sz, y0);
        }

        // 東／西向側立面外牆（避開四角重疊，零 Z-fighting）
        for (const sx of [-1, 1]) {
          const xWall = sx * (w / 2 - wallT / 2);
          addExteriorWallSegment('z', xWall, -halfSpanZ, -doorW / 2, y0, isGround, true);
          addExteriorWallSegment('z', xWall, doorW / 2, halfSpanZ, y0, isGround, true);
          if (isGround || hasEWBalcony) {
            addBox(cx + xWall, y0 + floorH - headH / 2, cz, wallT + 0.12, headH, doorW + 0.04, matRoof, 'upper');
            addBox(cx + xWall + sx * (wallT / 2 + 0.08), y0 + doorClearH + 0.05, cz, 0.10, 0.09, doorW, trimMat, false);
            if (!isGround && hasEWBalcony) addBalcony('z', sx, y0);
          } else {
            // 中型建築高層東西中跨設 4m 全景戰術射擊窗（1.05m 胸牆 + 1.85m 開放視窗）
            addBox(cx + xWall, y0 + 0.525, cz, wallT, 1.05, doorW + 0.04, wallMat, 'upper');
            addBox(cx + xWall, y0 + 1.09, cz, wallT + 0.14, 0.08, doorW + 0.08, matCover, false);
            addBox(cx + xWall, y0 + floorH - headH / 2, cz, wallT + 0.12, headH, doorW + 0.04, matRoof, 'upper');
            addBox(cx + xWall, y0 + 1.98, cz, 0.14, 1.80, 0.12, matCover, false);
          }
        }
      }

      // B. 建立各層實心樓板與井字天花板（含頂層天台地板 + 天花板下飾面，按樓梯井精準挖空零重疊）
      const slabRects = dualStairs
        ? [
          [nwStair.maxX, seStair.minX, -inHZ, inHZ],
          [-inHX, nwStair.maxX, nwStair.maxZ, inHZ],
          [seStair.minX, inHX, -inHZ, seStair.minZ]
        ]
        : [
          [nwStair.maxX, inHX, -inHZ, inHZ],
          [-inHX, nwStair.maxX, nwStair.maxZ, inHZ]
        ];

      for (let f = 1; f <= floors; f++) {
        const slabTopY = f * floorH;
        const isRoof = (f === floors);
        for (const [x0, x1, z0, z1] of slabRects) {
          const rw = x1 - x0;
          const rd = z1 - z0;
          if (rw <= 0.2 || rd <= 0.2) continue;
          const rx = cx + (x0 + x1) / 2;
          const rz = cz + (z0 + z1) / 2;
          if (isRoof) {
            // 頂樓天台：上層深色戰術屋面實心板（承重防彈）+ 下層室內明快井字天花板飾面，零共面閃爍
            addBox(rx, slabTopY - 0.12, rz, rw, 0.24, rd, matRoof, 'upper');
            addBox(rx, slabTopY - 0.27, rz, rw - 0.04, 0.06, rd - 0.04, matCeiling, false);
            addCeilingDetailBand(cx + x0, cx + x1, cz + z0, cz + z1, slabTopY - 0.30, trimMat);
          } else {
            addBox(rx, slabTopY - slabT / 2, rz, rw, slabT, rd, matCeiling, 'upper');
            addCeilingDetailBand(cx + x0, cx + x1, cz + z0, cz + z1, slabTopY - slabT, trimMat);
          }
        }
      }

      // C. 建立樓梯井（1 座或 2 座對角折返梯 + 天台梯屋）
      buildStairwell(nwStair);
      if (seStair) buildStairwell(seStair);

      // D. 各層室內結構柱與多房間戰術隔間／掩體（徹底避開四向門洞軸線、樓梯口、1F 終端與物資箱）
      if (hasPartition) {
        // 一樓戰術掩體（偏離門洞中軸與東北／西南終端位置）
        if (w >= 30) {
          addBox(cx - 5.2, 0.95, cz + 4.8, 3.0, 1.9, 0.9, matCover, true);
          addBox(cx + 5.2, 0.95, cz - 4.8, 3.0, 1.9, 0.9, matCover, true);
        } else {
          addBox(cx + 4.6, 0.95, cz - 3.6, 2.6, 1.9, 0.85, matCover, true);
          addBox(cx + 4.6, 0.95, cz + 3.6, 2.6, 1.9, 0.85, matCover, true);
        }

        // 2F ~ 頂層：真實分房隔牆（預留 3.0m 寬敞室內通道門）＋胸高戰術桌台掩體
        for (let f = 1; f < floors; f++) {
          const y0 = f * floorH;
          const roomWallH = floorH - slabT - 0.02;
          // 室內結構柱（承接天花板樑，營造厚重建築感）
          const colX = Math.min(inHX - 3.4, Math.max(3.6, w * 0.22));
          const colZ = Math.min(inHZ - 2.6, Math.max(3.2, d * 0.20));
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            const px = sx * colX, pz = sz * colZ;
            const inNW = px >= nwStair.minX - 0.8 && px <= nwStair.maxX + 0.8 && pz >= nwStair.minZ - 0.8 && pz <= nwStair.maxZ + 0.8;
            const inSE = seStair && px >= seStair.minX - 0.8 && px <= seStair.maxX + 0.8 && pz >= seStair.minZ - 0.8 && pz <= seStair.maxZ + 0.8;
            if (!inNW && !inSE) {
              addBox(cx + px, y0 + roomWallH / 2, cz + pz, 0.56, roomWallH, 0.56, matCover, 'upper');
            }
          }
          // 高樓層分房短隔牆與低矮掩體（採室內裝甲牆材 matWall，偏離南北／東西陽台主通道，讓動線與對槍兼得）
          if (w >= 30) {
            const sideSign = (f % 2 === 1) ? 1 : -1;
            addBox(cx + sideSign * 4.6, y0 + roomWallH / 2, cz - sideSign * 6.8, 0.42, roomWallH, 5.0, matWall, 'upper');
            addBox(cx - sideSign * 4.6, y0 + roomWallH / 2, cz + sideSign * 6.8, 0.42, roomWallH, 5.0, matWall, 'upper');
            addBox(cx - sideSign * 3.8, y0 + 0.65, cz + sideSign * 3.2, 2.8, 1.3, 0.85, matCover, 'upper');
            addBox(cx + sideSign * 8.4, y0 + 0.65, cz - sideSign * 2.8, 0.9, 1.3, 3.0, matCover, 'upper');
          } else {
            const sideSign = (f % 2 === 1) ? 1 : -1;
            addBox(cx + 4.2, y0 + roomWallH / 2, cz + sideSign * 4.4, 0.38, roomWallH, 4.2, matWall, 'upper');
            addBox(cx + 3.8, y0 + 0.62, cz - sideSign * 3.2, 2.6, 1.24, 0.85, matCover, 'upper');
          }
        }
      }

      // E. 頂樓天台實戰護牆（女兒牆 + 霓虹壓頂 + 實心空調機組與通訊掩體，避開 Z=±42 高架軌道淨空）
      const paraT = 0.52;
      addBox(cx, totalH + parapetH / 2, cz - d / 2 + paraT / 2, w, parapetH, paraT, matRoof, 'upper');
      addBox(cx, totalH + parapetH / 2, cz + d / 2 - paraT / 2, w, parapetH, paraT, matRoof, 'upper');
      addBox(cx - w / 2 + paraT / 2, totalH + parapetH / 2, cz, paraT, parapetH, d - paraT * 2 - 0.04, matRoof, 'upper');
      addBox(cx + w / 2 - paraT / 2, totalH + parapetH / 2, cz, paraT, parapetH, d - paraT * 2 - 0.04, matRoof, 'upper');
      // 霓虹屋頂緣線
      addBox(cx, totalH + parapetH + 0.05, cz - d / 2 + paraT / 2, w + 0.08, 0.10, paraT + 0.08, trimMat, false);
      addBox(cx, totalH + parapetH + 0.05, cz + d / 2 - paraT / 2, w + 0.08, 0.10, paraT + 0.08, trimMat, false);
      addBox(cx - w / 2 + paraT / 2, totalH + parapetH + 0.05, cz, paraT + 0.08, 0.10, d - paraT * 2, trimMat, false);
      addBox(cx + w / 2 - paraT / 2, totalH + parapetH + 0.05, cz, paraT + 0.08, 0.10, d - paraT * 2, trimMat, false);

      // 天台戰術機電掩體（空調機組＋通訊機箱；避開高架鐵道 Z=±42 走廊）
      const nearRail = Math.abs(Math.abs(cz) - 42) < 6 && Math.abs(cx) < 72;
      const hvacX = cx + (dualStairs ? -inHX * 0.42 : inHX * 0.42);
      const hvacZ = cz + (nearRail ? (inHZ - 2.6) : (dualStairs ? inHZ * 0.35 : inHZ * 0.32));
      addBox(hvacX, totalH + 0.80, hvacZ, 3.6, 1.6, 2.2, matCover, 'upper');
      addBox(hvacX, totalH + 1.66, hvacZ, 3.4, 0.12, 2.0, matRoof, false);
      if (!nearRail) {
        const antX = cx + (dualStairs ? inHX * 0.46 : inHX * 0.48);
        const antZ = cz - inHZ * 0.44;
        addBox(antX, totalH + 0.72, antZ, 2.2, 1.44, 1.5, matWall, 'upper');
        addBox(antX, totalH + 3.4, antZ, 0.28, 4.0, 0.28, matCover, false);
        addBox(antX, totalH + 5.55, antZ, 0.62, 0.34, 0.62, trimMat, false);
      }

      // F. 外立面建築細部與城區招牌（與真實樓板標高對齊、門洞／陽台零遮擋）
      if (city) city.station(cx, cz, w, d, totalH, { multiStory: true, roofParapet: parapetH });
      addBuildingDetail(cx, cz, w, d, totalH, trimMat, {
        doorW,
        doorH: doorClearH,
        floors,
        floorH,
        roofParapet: parapetH,
        balcWNS: balcW,
        balcWEW: hasEWBalcony ? balcW : 0,
        skipSign: !!city
      });

      // G. 登記高樓層與天台戰利品箱投放點（確保坐落於實體樓板上且遠離梯井與隔牆）
      const bLabel = cfg.label || '战术大楼';
      const baseTier = cfg.tier != null ? cfg.tier : (floors >= 4 ? 2 : 1);
      upperCrateDefs.push({
        x: cx + (w >= 30 ? 7.8 : 5.6),
        y: floorH,
        z: cz - (d >= 24 ? 5.6 : 4.2),
        tier: Math.max(1, baseTier),
        kind: (floors >= 4) ? 'weapon' : 'supply',
        name: `${bLabel} 2F · 战术补给箱`
      });
      if (floors >= 3) {
        upperCrateDefs.push({
          x: cx + (w >= 30 ? -7.2 : 5.2),
          y: (floors - 1) * floorH,
          z: cz + (d >= 24 ? 5.8 : 4.2),
          tier: Math.min(3, baseTier + 1),
          name: `${bLabel} ${floors}F · 机密保险柜`
        });
      }
      if (floors >= 4) {
        upperCrateDefs.push({
          x: cx + 2.4,
          y: totalH,
          z: cz - (inHZ - 2.6),
          tier: Math.min(3, baseTier + 1),
          kind: 'weapon',
          name: `${bLabel} 天台 · 狙击军火箱`
        });
      }
    }

    // Towering Stepped Cyberpunk Skyscraper (clean non-overlapping stacked tiers!)
    function addSciFiSkyscraper(cx, cz, w, d, h, facadeMat, trimMat) {
      if(city) city.tower(cx,cz,w*.68,d*.68,h+.4,24+Math.abs(cx)%23);
      const h1 = h * 0.66;
      const hTrim = 0.42;
      const h2 = h - h1 - hTrim;
      addBox(cx, h1 / 2, cz, w, h1, d, facadeMat);
      addBox(cx, h1 + hTrim / 2, cz, w + 0.5, hTrim, d + 0.5, trimMat, false);
      if(city) city.box(cx,h1+hTrim+h2/2,cz,w*.76,h2,d*.76,12);
      else addBox(cx, h1 + hTrim + h2 / 2, cz, w * 0.76, h2, d * 0.76, matRoof, false);
      addBox(cx, h + 0.20, cz, w * 0.78, 0.32, d * 0.78, trimMat, false);
      // 塔樓主體階段的立面細節（高樓上半段已有 city.tower 自帶機房與天線）。
      addBuildingDetail(cx, cz, w, d, h1, trimMat);
      if(city) return;
      addBox(cx - w * 0.22, h + 3.38, cz, 0.45, 6.0, 0.45, matCover, false);
      addBox(cx + w * 0.22, h + 2.38, cz, 0.35, 4.0, 0.35, trimMat, false);
    }

    // Elevated Sci-Fi Sky-Bridge Spanning Over Main Avenues (non-blocking underneath!)
    function addSkyBridge(cx, cz, spanW, spanD, y, trimMat) {
      if(city){
        for(const s of [-1,1]) {
          if(spanW>spanD) city.pipe([cx-spanW/2,y-.34,cz+s*2.4],[cx+spanW/2,y-.34,cz+s*2.4],.24,1);
          else city.pipe([cx+s*2.4,y-.34,cz-spanD/2],[cx+s*2.4,y-.34,cz+spanD/2],.24,1);
        }
      }
      addBox(cx, y, cz, spanW, 1.2, spanD, matRoof, false);
      addBox(cx, y + 0.70, cz, spanW + 0.24, 0.16, spanD + 0.24, trimMat, false);
      // 底面只留两条灯带：整片发光板从下面看就是一块青色天花板
      const along = spanW > spanD;
      for (const s of [-1, 1]) {
        addBox(cx + (along ? 0 : s * spanW / 2), y - 0.68, cz + (along ? s * spanD / 2 : 0),
          along ? spanW + 0.24 : 0.3, 0.14, along ? 0.3 : spanD + 0.24, trimMat, false);
      }
    }

    // Sleek Sci-Fi Cyber Streetlamp (solid pole so player cannot walk through it!)
    function addCyberStreetLamp(x, z, trimMat) {
      if(city) {
        city.box(x,4.55,z,.44,2.6,.44,0);
        city.box(x,6.76,z,2.4,.21,.65,4);
        city.mist(x,6.3,z,5.2,3.2);
      }
      addBox(x, 3.2, z, 0.36, 6.4, 0.36, matCover, true);
      addBox(x, 6.52, z, 1.4, 0.20, 0.45, trimMat, false);
    }

    function addLFlankWall(cx, cz, armLen, sx, sz, h, wallMat) {
      // Butt-jointed L-wall (second arm starts cleanly after first arm thickness -> ZERO corner Z-fighting!)
      addBox(cx + sx * armLen / 2, h / 2, cz, armLen, h, 1.1, wallMat);
      const arm2 = Math.max(2, armLen - 1.15);
      addBox(cx + sx * 0.55, h / 2, cz + sz * (0.58 + arm2 / 2), 1.1, h, arm2, wallMat);
      addBox(cx + sx * 0.55, h + 0.14, cz, 1.3, 0.22, 1.3, matNeonA, false);
    }

    const landmarks = [];
    function addLandmark(name, x, z, halfW, halfD, color) {
      // 同一座标只保留先登记的地标，避免小地图两个中心名称叠字
      if (landmarks.some(l => l.x === x && l.z === z)) return;
      landmarks.push({ name, x, z, minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD, color });
    }

    function addFlankTerrace(side, name, trimMat) {
      const x = side * 68;
      const z = side * 19;
      const deckWidth = 10;
      const deckDepth = 8;
      const stepRise = 0.15;
      const stepDepth = 0.95;
      const stepCount = 6;
      const deckHeight = (stepCount + 1) * stepRise;
      addBox(x, deckHeight / 2, z, deckWidth, deckHeight, deckDepth, matRoof);

      // 每級低於角色碰撞的 0.18m 跨步門檻，南北兩側均可步行上下。
      for (const end of [-1, 1]) {
        for (let i = 0; i < stepCount; i++) {
          const height = (stepCount - i) * stepRise;
          const stepZ = z + end * (deckDepth / 2 + (i + 0.5) * stepDepth);
          addBox(x, height / 2, stepZ, deckWidth, height, stepDepth, matRoof);
          addBox(x, height + 0.012, stepZ + end * 0.36, deckWidth - 0.3, 0.024, 0.1, trimMat, false);
        }
      }

      // 內側折角和外側短牆錯位排列，平台兩端與地面側道都有出口。
      addLFlankWall(side * 54, side * 20, 6, side, -side, 2.8, matWall);
      addBox(side * 77, 1.05, side * 12, 1.1, 2.1, 4.8, matCover);
      addBox(side * 77, 2.16, side * 12, 1.2, 0.12, 4.9, trimMat, false);
      const parapetHeight = deckHeight + 0.8;
      addBox(x + side * 4.5, parapetHeight / 2, z, 0.8, parapetHeight, 6.2, matWall);
      addBox(x + side * 4.5, parapetHeight + 0.08, z, 0.9, 0.16, 6.3, trimMat, false);
      addLandmark(name, x, z, 9.5, 10, trimMat.color.getHex());
    }

    if (!isRange && !isHall) {
      const terraceNames = {
        cargo_bay: ['西翼青灯观测台', '东翼绯光转运台'],
        frost_harbor: ['西翼雪线观测台', '东翼融冰转运台'],
        red_reactor: ['西翼冷媒检修台', '东翼熔渣转运台'],
        sand_citadel: ['西翼沙脊瞭望台', '东翼商队转运台'],
        void_citadel: ['西翼星隙观测台', '东翼棱镜转运台']
      };
      const [westTerrace, eastTerrace] = terraceNames[mapId] || terraceNames.cargo_bay;
      addFlankTerrace(-1, westTerrace, matNeonA);
      addFlankTerrace(1, eastTerrace, matNeonB);
      // 1. 4 Outer-District Multi-Room Sci-Fi Complexes (32x26m 4-story enterable complexes + Dual Stairs + Indoor Terminals!)
      const outerTermTypes = [
        { type: 'radar', name: '📡 西北科研楼 · 全图雷达终端', color: 0x2cf4ff },
        { type: 'vault', name: '🔐 东北数据中心 · 加密金库终端', color: 0xffd038 },
        { type: 'heal',  name: '⚡ 西南医疗站 · 生物充能终端', color: 0x18ffa8 },
        { type: 'vault', name: '🔐 东南指挥楼 · 加密金库终端', color: 0xffd038 }
      ];
      [[-108, -104], [108, -104], [-108, 104], [108, 104]].forEach(([ox, oz], idx) => {
        if (!isInsidePlayable(ox, oz, 22)) return;
        const tt = outerTermTypes[idx];
        const bName = tt.name.split(' · ')[0];
        addSciFiHouse(ox, oz, 32, 26, 14.08, idx % 2 === 0 ? matFacadeA : matFacadeB, idx % 2 === 0 ? matNeonA : matNeonB, true, { floors: 4, label: bName, tier: 2 });
        addLandmark(bName, ox, oz, 18, 15, tt.color);
        const tGrp = new THREE.Group();
        const tColM = new THREE.MeshBasicMaterial({ color: tt.color });
        const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.7), matCover);
        baseMesh.position.set(0, 0.75, 0);
        tGrp.add(baseMesh);
        const scr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.08), tColM);
        scr.position.set(0, 1.35, 0.36);
        tGrp.add(scr);
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: tt.color, transparent: true, opacity: 0.9 }));
        beacon.position.set(0, 2.05, 0);
        tGrp.add(beacon);
        tGrp.position.set(ox + 4.5, 0, oz - 3.5);
        mapGroup.add(tGrp);
        colliders.push({ minX: ox + 4.5 - 0.6, maxX: ox + 4.5 + 0.6, minZ: oz - 3.5 - 0.4, maxZ: oz - 3.5 + 0.4, maxY: 1.6 });
        terminals.push({ id: `term_out_${idx}`, type: tt.type, name: tt.name, label: tt.name, x: ox + 4.5, z: oz - 3.5, used: false, screen: scr, beacon, mesh: tGrp });
      });
      // 2. 4 Mid-Ring Enterable 3-Story Tactical Buildings (22x18m, cleanly clears overhead monorail at y=13.25m!)
      const midTermTypes = [
        { type: 'heal',  name: '⚡ 西北战术楼 · 应急治疗终端', color: 0x18ffa8 },
        { type: 'radar', name: '📡 东北战术楼 · 脉冲侦测终端', color: 0x2cf4ff },
        { type: 'radar', name: '📡 西南战术楼 · 脉冲侦测终端', color: 0x2cf4ff },
        { type: 'vault', name: '🔐 东南战术楼 · 加密数据终端', color: 0xffd038 }
      ];
      [[-58, -42], [58, -42], [-58, 42], [58, 42]].forEach(([mx, mz], idx) => {
        const tt = midTermTypes[idx];
        const bName = tt.name.split(' · ')[0];
        addSciFiHouse(mx, mz, 22, 18, 10.56, idx % 2 === 0 ? matFacadeB : matFacadeA, idx % 2 === 0 ? matNeonB : matNeonA, true, { floors: 3, label: bName, tier: 1 });
        addLandmark(bName, mx, mz, 13, 11, tt.color);
        const tGrp = new THREE.Group();
        const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.45, 0.65), matCover);
        baseMesh.position.set(0, 0.72, 0);
        tGrp.add(baseMesh);
        const scr = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.6, 0.08), new THREE.MeshBasicMaterial({ color: tt.color }));
        scr.position.set(0, 1.3, 0.34);
        tGrp.add(scr);
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: tt.color, transparent: true, opacity: 0.9 }));
        beacon.position.set(0, 1.98, 0);
        tGrp.add(beacon);
        tGrp.position.set(mx - 3.5, 0, mz + 2.5);
        mapGroup.add(tGrp);
        colliders.push({ minX: mx - 3.5 - 0.55, maxX: mx - 3.5 + 0.55, minZ: mz + 2.5 - 0.38, maxZ: mz + 2.5 + 0.38, maxY: 1.55 });
        terminals.push({ id: `term_mid_${idx}`, type: tt.type, name: tt.name, label: tt.name, x: mx - 3.5, z: mz + 2.5, used: false, screen: scr, beacon, mesh: tGrp });
      });
      // 3. 4 Outer-Avenue 3-Story Guardhouses / Relay Stations (22x18m, clears ±14 streetlamps!)
      [[0, -112, '北翼中继楼'], [0, 112, '南翼中继楼'], [-112, 0, '西翼警卫楼'], [112, 0, '东翼警卫楼']].forEach(([gx, gz, name]) => {
        addSciFiHouse(gx, gz, 22, 18, 10.56, matFacadeA, matNeonA, true, { floors: 3, label: name, tier: 1 });
        addLandmark(name, gx, gz, 13, 11, th.accentA);
      });
      // 4. 8 Towering Cyberpunk Skyscrapers Framing the Inner Core (guarded against L/T/Cross cutouts!)
      [
        [-136, -68, 16, 16, 26], [136, -68, 16, 16, 30],
        [-136, 68, 16, 16, 28],  [136, 68, 16, 16, 24],
        [-68, -136, 16, 16, 28], [68, -136, 16, 16, 24],
        [-68, 136, 16, 16, 26],  [68, 136, 16, 16, 32]
      ].forEach(([tx, tz, tw, td, thh], idx) => {
        if (!isInsidePlayable(tx, tz, 16)) return;
        const towerName = ['西翼北塔楼', '东翼北塔楼', '西翼南塔楼', '东翼南塔楼', '北区西塔楼', '北区东塔楼', '南区西塔楼', '南区东塔楼'][idx];
        addLandmark(towerName, tx, tz, tw / 2 + 4, td / 2 + 4, th.accentA);
        addSciFiSkyscraper(tx, tz, tw, td, thh, idx % 2 === 0 ? matFacadeA : matFacadeB, idx % 2 === 0 ? matNeonA : matNeonB);
      });
      // 5. 4 Elevated Neon Sky-Bridges Arching Over the Main Boulevards
      addSkyBridge(0, -78, 34, 4.2, 7.2, matNeonA);
      addSkyBridge(0, 78, 34, 4.2, 7.2, matNeonA);
      addSkyBridge(-78, 0, 4.2, 34, 7.2, matNeonB);
      addSkyBridge(78, 0, 4.2, 34, 7.2, matNeonB);
      // 6. Sightline-Breaking L-Shaped Flanking Walls & Alley Cover
      [
        [-30, -56, 1, 1], [30, -56, -1, 1],
        [-30, 56, 1, -1], [30, 56, -1, -1],
        [-84, -22, 1, 1], [84, 22, -1, -1],
        [-84, 22, 1, -1], [84, -22, -1, 1]
      ].forEach(([lx, lz, sx, sz]) => {
        addLFlankWall(lx, lz, 10.5, sx, sz, 3.4, matWall);
      });
      // 7. Boulevard Barricades + 16 Glowing Cyber Streetlamps
      [[0, -78, '北桥大道'], [0, 78, '南桥大道'], [-78, 0, '西桥街口'], [78, 0, '东桥街口']].forEach(([bx, bz, name]) => {
        addCylinderPillar(bx - 13, bz, 2.4, 8.2, matWall, true);
        addCylinderPillar(bx + 13, bz, 2.4, 8.2, matWall, true);
        addBox(bx, 1.2, bz, 10, 2.4, 1.6, matCover);
        addBox(bx, 2.45, bz, 10, 0.12, 1.6, matNeonB, false);
        addLandmark(name, bx, bz, bx === 0 ? 17 : 9, bz === 0 ? 17 : 9, th.accentA);
      });
      const coreName = isMegaBr ? '中央星穹塔' : ({
        cargo_bay: '中央量子金库',
        frost_harbor: '中央破冰核心馆',
        red_reactor: '赤红反应堆核心',
        sand_citadel: '太阳方尖圣殿',
        void_citadel: '虚空黑塔内殿'
      })[mapId];
      if (coreName) addLandmark(coreName, 0, 0, 20, 20, th.accentA);
      [-120, -60, 60, 120].forEach(d => {
        addCyberStreetLamp(-14, d, matNeonA);
        addCyberStreetLamp(14, d, matNeonA);
        addCyberStreetLamp(d, -14, matNeonB);
        addCyberStreetLamp(d, 14, matNeonB);
      });
    }

    let crateDefs = [];
    let indoorZoneName = mapCfg.name;

    if (mapId === 'shooting_range') {
      // ==================== 3D TACTICAL SHOOTING RANGE ====================
      // Clean indoor/cyber range with 10m, 25m, 45m, 70m distance markers!
      addBox(-20, 4, -20, 1.5, 8, 100, matWall);
      addBox(20, 4, -20, 1.5, 8, 100, matWall);
      addBox(0, 4, -70, 42, 8, 1.5, matWall);
      addBox(0, 4, 24, 42, 8, 1.5, matWall);
      // Shooting bench cover
      addBox(-9, 0.7, 12, 8, 1.4, 1.2, matCover);
      addBox(9, 0.7, 12, 8, 1.4, 1.2, matCover);
      // Distance marker lines on floor (player spawns at z=16, looking toward -Z)
      [10, 25, 45, 70].forEach(d => {
        const zPos = 16 - d;
        addBox(0, 0.04, zPos, 36, 0.05, 0.25, matNeonA, false);
        const c = document.createElement('canvas');
        c.width = 128; c.height = 64;
        const ctx = c.getContext('2d');
        ctx.fillStyle = 'rgba(0, 240, 255, 0.9)';
        ctx.font = 'bold 38px Consolas';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d + 'm', 64, 32);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
        sp.position.set(-16, 2.2, zPos);
        sp.scale.set(3.2, 1.6, 1);
        mapGroup.add(sp);
      });
      indoorZoneName = '🎯 零号战术靶场（无限弹药 · 测试部位与距离衰减）';
    } else if (mapId === 'collection_hall') {
      // ==================== COMPACT DELTA-FORCE STYLE 3D GLASS TROPHY ROOM ====================
      const hallData = (mapOptions && mapOptions.hallData) ? mapOptions.hallData : {};
      const hostName = String(hallData.hostName || '星蚀行者').slice(0, 14);
      const depMap = {};
      if (Array.isArray(hallData.redItems)) {
        hallData.redItems.forEach(ri => {
          if (ri && ri.id) depMap[ri.id] = Math.max(0, Number(ri.deposited) || 0);
        });
      }

      const redLoot = (window.GameData && Array.isArray(GameData.LOOT_ITEMS) ? GameData.LOOT_ITEMS : [])
        .filter(it => it && it.rarity === 'red')
        .sort((a, b) => (b.value || 0) - (a.value || 0));
      const redById = {};
      redLoot.forEach(it => { redById[it.id] = it; });

      // 寬敞挑高賽博星蝕藝術展館（34m x 28m，挑高 11m，穹頂天窗全景採光）
      const HALL_HX = 17, HALL_HZ = 14, HALL_H = 11;
      const matHallWall = new THREE.MeshStandardMaterial({ color: 0x1a1622, bumpMap: surfBump, bumpScale: 0.018, roughness: 0.5, metalness: 0.26, envMapIntensity: 0.78 });
      const matHallGold = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.28, metalness: 0.86, envMapIntensity: 0.9 });
      const matHallCyan = new THREE.MeshBasicMaterial({ color: 0x2cf4ff });
      const matHallMagenta = new THREE.MeshBasicMaterial({ color: 0xff2bd6 });
      const matHallRug = new THREE.MeshStandardMaterial({ color: 0x450d1a, roughness: 0.84, metalness: 0.06 });
      const matCabWood = new THREE.MeshStandardMaterial({ color: 0x1c1722, roughness: 0.36, metalness: 0.48, envMapIntensity: 0.75 });
      const matSkylight = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
      const matGlass = new THREE.MeshStandardMaterial({
        color: 0xbfe8ff, roughness: 0.08, metalness: 0.15,
        transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide
      });

      // 外牆（碰撞）
      addBox(-HALL_HX, HALL_H / 2, 0, 0.8, HALL_H, HALL_HZ * 2 + 0.8, matHallWall);
      addBox(HALL_HX, HALL_H / 2, 0, 0.8, HALL_H, HALL_HZ * 2 + 0.8, matHallWall);
      addBox(0, HALL_H / 2, -HALL_HZ, HALL_HX * 2 + 0.8, HALL_H, 0.8, matHallWall);
      addBox(0, HALL_H / 2, HALL_HZ, HALL_HX * 2 + 0.8, HALL_H, 0.8, matHallWall);

      // 天花板外框 + 中央穹頂天窗（不設碰撞，保持挑高通透）
      addBox(0, HALL_H + 0.2, -HALL_HZ + 3.5, HALL_HX * 2, 0.4, 7, matHallWall, false);
      addBox(0, HALL_H + 0.2, HALL_HZ - 3.5, HALL_HX * 2, 0.4, 7, matHallWall, false);
      addBox(-HALL_HX + 4, HALL_H + 0.2, 0, 8, 0.4, HALL_HZ * 2 - 14, matHallWall, false);
      addBox(HALL_HX - 4, HALL_H + 0.2, 0, 8, 0.4, HALL_HZ * 2 - 14, matHallWall, false);
      const skyPane = new THREE.Mesh(new THREE.PlaneGeometry(HALL_HX * 2 - 16, HALL_HZ * 2 - 14), matSkylight);
      skyPane.rotation.x = Math.PI / 2;
      skyPane.position.set(0, HALL_H + 0.05, 0);
      mapGroup.add(skyPane);
      [-6, -2, 2, 6].forEach(sx => addBox(sx, HALL_H - 0.1, 0, 0.22, 0.3, HALL_HZ * 2 - 14, matHallGold, false));
      [-4.5, 0, 4.5].forEach(sz => addBox(0, HALL_H - 0.1, sz, HALL_HX * 2 - 16, 0.3, 0.22, matHallGold, false));

      // 霓虹柱廊（貼牆細柱，不阻擋參觀動線）
      [-10.5, 3, 10.5].forEach(pz => {
        [-HALL_HX + 1.0, HALL_HX - 1.0].forEach(px => {
          addBox(px, HALL_H / 2, pz, 0.9, HALL_H, 0.9, matHallWall);
          addBox(px + (px < 0 ? 0.47 : -0.47), HALL_H / 2, pz, 0.05, HALL_H - 1, 0.12, pz === 3 ? matHallMagenta : matHallCyan, false);
        });
      });

      // 牆面三層腰線（黃銅 x 電光青 x 霓虹洋紅）
      [[1.0, matHallGold], [4.2, matHallCyan], [8.6, matHallMagenta]].forEach(([wy, wm]) => {
        addBox(-HALL_HX + 0.42, wy, 0, 0.06, 0.08, HALL_HZ * 2 - 1, wm, false);
        addBox(HALL_HX - 0.42, wy, 0, 0.06, 0.08, HALL_HZ * 2 - 1, wm, false);
        addBox(0, wy, -HALL_HZ + 0.42, HALL_HX * 2 - 1, 0.08, 0.06, wm, false);
      });

      // 中央長廊紅毯（入口 z=12 -> 中央主展台）
      addBox(0, 0.02, 4.5, 4.6, 0.04, 17, matHallRug, false);
      addBox(-2.35, 0.03, 4.5, 0.10, 0.05, 17, matHallGold, false);
      addBox(2.35, 0.03, 4.5, 0.10, 0.05, 17, matHallGold, false);

      // 主展台外圍的地面導引線。
      const heroRing = new THREE.Mesh(new THREE.RingGeometry(1.89, 1.94, 28), new THREE.MeshBasicMaterial({ color: 0x2cf4ff, transparent: true, opacity: 0.34, depthWrite: false }));
      heroRing.rotation.x = -Math.PI / 2;
      heroRing.position.set(0, 0.05, -4);
      mapGroup.add(heroRing);

      // 分層柔和照明（天窗主光 + 主展台 + 兩翼）
      [
        { pos: [0, 10.2, 0], color: 0xdff4ff, intensity: 1.35, dist: 40 },
        { pos: [0, 6.5, -4], color: 0xffe4b8, intensity: 1.6, dist: 20 },
        { pos: [-11, 7.0, 0], color: 0xff7088, intensity: 1.2, dist: 22 },
        { pos: [11, 7.0, 0], color: 0x7fe9ff, intensity: 1.2, dist: 22 }
      ].forEach(l => {
        const pl = new THREE.PointLight(l.color, l.intensity, l.dist);
        pl.position.set(...l.pos);
        mapGroup.add(pl);
      });

      // 中央展台與兩側展櫃共用原有藏品欄位。
      const cabSlots = [
        { idx: 0, name: '中央核心展台', x: 0, z: -4, hero: true, rotY: 0 },
        { idx: 1, name: '左翼展柜 #1', x: -12.5, z: -7.5, hero: false, rotY: Math.PI / 2 },
        { idx: 2, name: '左翼展柜 #2', x: -12.5, z: -0.5, hero: false, rotY: Math.PI / 2 },
        { idx: 3, name: '左翼展柜 #3', x: -12.5, z: 6.5, hero: false, rotY: Math.PI / 2 },
        { idx: 4, name: '右翼展柜 #4', x: 12.5, z: -7.5, hero: false, rotY: -Math.PI / 2 },
        { idx: 5, name: '右翼展柜 #5', x: 12.5, z: -0.5, hero: false, rotY: -Math.PI / 2 },
        { idx: 6, name: '右翼展柜 #6', x: 12.5, z: 6.5, hero: false, rotY: -Math.PI / 2 }
      ];

      // Determine which Red Relic sits inside each glass cabinet
      const rawSlotIds = Array.isArray(hallData.slotItems) ? hallData.slotItems : null;
      let displayedCount = 0;
      const slotAssignments = cabSlots.map((slot, idx) => {
        let item = null;
        if (rawSlotIds && idx < rawSlotIds.length) {
          const cid = rawSlotIds[idx];
          if (cid && redById[cid]) item = redById[cid];
        } else {
          item = redLoot[idx] || null;
        }
        const dep = item ? (depMap[item.id] || 0) : 0;
        if (item && dep > 0) displayedCount++;
        return { slot, item, dep };
      });

      // North-wall Gallery Header Plaque
      const bannerCanvas = document.createElement('canvas');
      bannerCanvas.width = 1024;
      bannerCanvas.height = 256;
      const bCtx = bannerCanvas.getContext('2d');
      bCtx.fillStyle = '#15080e';
      bCtx.fillRect(0, 0, 1024, 256);
      bCtx.strokeStyle = '#ff4d66';
      bCtx.lineWidth = 6;
      bCtx.strokeRect(8, 8, 1008, 240);
      bCtx.strokeStyle = '#d9a84e';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(18, 18, 988, 220);
      bCtx.fillStyle = '#ffd038';
      bCtx.font = 'bold 26px Segoe UI, Microsoft YaHei, sans-serif';
      bCtx.textAlign = 'center';
      bCtx.fillText('星蚀艺术展馆 // 大红藏品陈列厅', 512, 62);
      bCtx.fillStyle = '#ffffff';
      bCtx.font = 'bold 52px Segoe UI, Microsoft YaHei, sans-serif';
      bCtx.fillText(`🏛️ ${hostName} 的收藏展示室`, 512, 134);
      bCtx.fillStyle = '#ff6b85';
      bCtx.font = 'bold 32px Consolas, Microsoft YaHei, sans-serif';
      bCtx.fillText(`当前陈列大红展品：${displayedCount} / ${cabSlots.length}`, 512, 198);
      const bannerMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(11.6, 2.9),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bannerCanvas) })
      );
      bannerMesh.position.set(0, 6.4, -HALL_HZ + 0.42);
      mapGroup.add(bannerMesh);

      slotAssignments.forEach(({ slot, item, dep }, idx) => {
        const hasRelic = !!(item && dep > 0);
        const heroShowcase = slot.hero && window.GameModels?.createCollectionShowcase
          ? GameModels.createCollectionShowcase(hasRelic ? item : null)
          : null;
        const stageScale = 2.1;
        if (heroShowcase) {
          heroShowcase.stand.position.set(slot.x, 0, slot.z);
          heroShowcase.stand.scale.setScalar(stageScale);
          mapGroup.add(heroShowcase.stand);
        }
        const cabW = slot.hero ? 1.55 : 1.32;
        const cabD = slot.hero ? 1.55 : 1.02;
        const baseH = slot.hero ? 0.96 : 0.92;
        const vitH = slot.hero ? 1.18 : 1.24;
        const capH = 0.14;
        if (!heroShowcase) {
          const cabGrp = new THREE.Group();
          cabGrp.position.set(slot.x, 0, slot.z);
          cabGrp.rotation.y = slot.rotY;

          // 1) Matte dark wood-steel cabinet base & velvet cushion deck
          const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(cabW, baseH, cabD), matCabWood);
          baseMesh.position.y = baseH / 2;
          cabGrp.add(baseMesh);

          const velvetDeck = new THREE.Mesh(
            new THREE.BoxGeometry(cabW - 0.14, 0.04, cabD - 0.14),
            hasRelic ? matHallRug : new THREE.MeshStandardMaterial({ color: 0x221b26, roughness: 0.7 })
          );
          velvetDeck.position.y = baseH + 0.02;
          cabGrp.add(velvetDeck);

          // 2) Illuminated LED rim ring + top display cap
          const rimColor = hasRelic ? 0xff4d66 : 0x5c4650;
          const topRim = new THREE.Mesh(
            new THREE.TorusGeometry(slot.hero ? 0.52 : 0.36, 0.022, 6, 18),
            new THREE.MeshBasicMaterial({ color: rimColor })
          );
          topRim.rotation.x = Math.PI / 2;
          topRim.position.y = baseH + 0.045;
          cabGrp.add(topRim);

          const capMesh = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.04, capH, cabD + 0.04), matCabWood);
          capMesh.position.y = baseH + vitH + capH / 2;
          cabGrp.add(capMesh);

          const topLed = new THREE.Mesh(
            new THREE.PlaneGeometry(cabW - 0.22, cabD - 0.22),
            new THREE.MeshBasicMaterial({ color: hasRelic ? 0xffe4b8 : 0x3b2c38, side: THREE.DoubleSide })
          );
          topLed.rotation.x = Math.PI / 2;
          topLed.position.y = baseH + vitH - 0.01;
          cabGrp.add(topLed);

          // 3) 4 Brushed-Brass Vitrine Corner Mullions + Translucent Glass Box
          const px = cabW / 2 - 0.045;
          const pz = cabD / 2 - 0.045;
          [[-px, -pz], [px, -pz], [-px, pz], [px, pz]].forEach(([mx, mz]) => {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, vitH, 0.055), matHallGold);
            post.position.set(mx, baseH + vitH / 2, mz);
            cabGrp.add(post);
          });
          const glassBox = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.08, vitH, cabD - 0.08), matGlass);
          glassBox.position.y = baseH + vitH / 2;
          cabGrp.add(glassBox);

          // Side wall cabinets have sleek opaque matte back panels for crisp Delta-Force contrast
          if (!slot.hero) {
            const backPanel = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.06, vitH, 0.05), matCabWood);
            backPanel.position.set(0, baseH + vitH / 2, -(cabD / 2 - 0.025));
            cabGrp.add(backPanel);
          }

          mapGroup.add(cabGrp);
        }

        // Collider sized accurately to cabinet footprint (supports rotated side cabinets cleanly)
        const colHalfX = (heroShowcase ? stageScale * 0.80 : (slot.rotY ? cabD : cabW) * 0.5) + 0.22;
        const colHalfZ = (heroShowcase ? stageScale * 0.80 : (slot.rotY ? cabW : cabD) * 0.5) + 0.22;
        colliders.push({
          minX: slot.x - colHalfX, maxX: slot.x + colHalfX,
          minZ: slot.z - colHalfZ, maxZ: slot.z + colHalfZ,
          maxY: heroShowcase ? stageScale * 0.40 : baseH + vitH + capH
        });

        // 4) Mount 3D Red Relic inside Glass Display Chamber
        const baseY = baseH + (vitH * 0.48);
        let relicMesh = heroShowcase && hasRelic ? heroShowcase.exhibit : null;
        if (!heroShowcase && hasRelic && window.GameModels && GameModels.createItem3DModel) {
          try {
            const rawModel = GameModels.createItem3DModel(item);
            if (rawModel) {
              const box = new THREE.Box3().setFromObject(rawModel);
              const size = new THREE.Vector3();
              box.getSize(size);
              const center = new THREE.Vector3();
              box.getCenter(center);
              const maxDim = Math.max(Math.hypot(size.x, size.z), size.y, 0.1);
              const targetSpan = slot.hero ? 0.88 : 0.68;
              const sFactor = targetSpan / maxDim;
              rawModel.scale.multiplyScalar(sFactor);
              rawModel.position.set(-center.x * sFactor, -center.y * sFactor, -center.z * sFactor);
              const pivot = new THREE.Group();
              pivot.add(rawModel);
              pivot.position.set(slot.x, baseY, slot.z);
              mapGroup.add(pivot);
              relicMesh = pivot;
            }
          } catch { }
        }
        // 5) Compact Display Cabinet Plaque Sprite
        const pc = document.createElement('canvas');
        pc.width = 440;
        pc.height = 120;
        const pCtx = pc.getContext('2d');
        pCtx.fillStyle = hasRelic ? 'rgba(28, 10, 16, 0.90)' : 'rgba(18, 14, 22, 0.84)';
        pCtx.fillRect(4, 4, 432, 112);
        pCtx.strokeStyle = hasRelic ? '#ff4d66' : '#64525c';
        pCtx.lineWidth = 4;
        pCtx.strokeRect(4, 4, 432, 112);
        pCtx.fillStyle = hasRelic ? '#ffd038' : '#94a3b8';
        pCtx.font = 'bold 22px Segoe UI, Microsoft YaHei, sans-serif';
        pCtx.textAlign = 'center';
        pCtx.fillText(hasRelic ? `${slot.name} · 馆藏 ×${dep}` : `${slot.name} · 空置展柜`, 220, 36);
        pCtx.fillStyle = hasRelic ? '#ffffff' : '#cbd5e1';
        pCtx.font = 'bold 30px Segoe UI, Microsoft YaHei, sans-serif';
        pCtx.fillText(hasRelic ? item.name : (item ? `${item.name} (未解锁)` : '尚未摆放大红'), 220, 76);
        pCtx.fillStyle = '#ff6b85';
        pCtx.font = 'bold 20px Consolas, Microsoft YaHei, sans-serif';
        pCtx.fillText(hasRelic ? '[E] 360° 观赏展品' : '[E] 布置此展示柜', 220, 106);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(pc), transparent: true }));
        sp.position.set(slot.x, baseH + vitH + capH + 0.42, slot.z);
        sp.scale.set(slot.hero ? 2.15 : 1.75, slot.hero ? 0.59 : 0.48, 1);
        mapGroup.add(sp);

        hallPedestals.push({
          slotIndex: idx,
          slotName: slot.name,
          id: item ? item.id : '',
          x: slot.x,
          z: slot.z,
          item: item || null,
          deposited: dep,
          mesh: relicMesh
        });
      });

      indoorZoneName = `🏛️ ${hostName} 的收藏展示室（陈列 ${displayedCount}/${cabSlots.length}）`;
    } else if (mapId === 'red_reactor') {
      // ==================== MAP 2: RED REACTOR (HARD) ====================
      // Giant Glowing Central Reactor Core + 4 Cooling Towers
      // 實體內核＋半透明能量罩，避免中央反應爐看起來像可穿過的空心透明柱
      const coreInner = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 2.35, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0x3b1208, emissive: 0xff4500, emissiveIntensity: 0.85, roughness: 0.35, metalness: 0.45 })
      );
      coreInner.position.set(0, 8, 0);
      addFixedMesh(coreInner);
      wallMeshes.push(coreInner);
      const coreMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.2, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })
      );
      coreMesh.position.set(0, 8, 0);
      addFixedMesh(coreMesh);
      // 3-box octagonal fit for circular reactor core (eliminates invisible air-wall corners!)
      colliders.push(
        { minX: -3.0, maxX: 3.0, minZ: -1.4, maxZ: 1.4, maxY: 16 },
        { minX: -1.4, maxX: 1.4, minZ: -3.0, maxZ: 3.0, maxY: 16 },
        { minX: -2.3, maxX: 2.3, minZ: -2.3, maxZ: 2.3, maxY: 16 }
      );

      [[-24, -24], [24, -24], [-24, 24], [24, 24]].forEach(([tx, tz]) => {
        addCylinderPillar(tx, tz, 5.2, 14, matWall);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.35, 6, 16), matNeonA);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(tx, 10, tz);
        mapGroup.add(ring);
      });

      // Industrial Bunker Corridors & Pipes
      addBox(0, 1.5, -16, 16, 3, 1.6, matWall);
      addBox(0, 1.5, 16, 16, 3, 1.6, matWall);
      addBox(-16, 1.5, 0, 1.6, 3, 16, matWall);
      addBox(16, 1.5, 0, 1.6, 3, 16, matWall);

      // Fuel Tanks & Cover
      [[-44, -6], [-44, 10], [44, -6], [44, 10]].forEach(([fx, fz]) => {
        addBox(fx, 2.2, fz, 10, 4.4, 4.5, matSubB);
      });
      [[0, -38], [0, 38], [-38, -40], [38, -40], [-38, 40], [38, 40]].forEach(([cx, cz]) => {
        addBox(cx, 1.2, cz, 8, 2.4, 1.6, matCover);
        addBox(cx, 2.45, cz, 8, 0.1, 1.6, matNeonA, false);
      });

      crateDefs = [
        { x: -5.5, z: 0, tier: 2, name: '反应堆核心保险柜 A' },
        { x: 5.5, z: 0, tier: 2, name: '反应堆核心保险柜 B' },
        { x: 0, z: -11, tier: 2, name: '聚变控制室保险柜' },
        { x: -32, z: -24, tier: 1, name: '1号冷却塔补给箱' },
        { x: 32, z: -24, tier: 2, name: '2号冷却塔高危箱' },
        { x: -32, z: 24, tier: 1, name: '3号冷却塔补给箱' },
        { x: 32, z: 24, tier: 1, name: '4号冷却塔补给箱' },
        { x: -44, z: 2, tier: 2, name: '西区燃料库保险柜' },
        { x: 44, z: 2, tier: 2, name: '东区燃料库保险柜' },
        { x: -12, z: -34, tier: 1, name: '北道战术箱' },
        { x: 12, z: 34, tier: 1, name: '南道战术箱' },
        { x: 12, z: -34, tier: 2, name: '北道量子加密箱' },
        { x: -12, z: 34, tier: 2, name: '南道量子加密箱' },
        { x: 0, z: 11, tier: 2, name: '聚变备用金库箱' },
        { x: -48, z: -36, tier: 1, name: '西北工业维护箱' },
        { x: 48, z: 36, tier: 1, name: '东南工业维护箱' }
      ];

      addLandmark('赤红反应炉核心', 0, 0, 16, 16, th.accentB);
      for (const [side, wing] of [[-1, '西'], [1, '东']]) {
        addLandmark(wing + '区燃料库', side * 44, 2, 9, 14, th.accentB);
        addLandmark(wing + '北冷却塔', side * 24, -24, 10, 10, th.accentA);
        addLandmark(wing + '南冷却塔', side * 24, 24, 10, 10, th.accentA);
      }
    } else if (mapId === 'void_citadel') {
      // ==================== MAP 3: VOID CITADEL (EXTREME) ====================
      // Towering Obsidian Monoliths + Inner Fortress Sanctum with 4 Gates
      addBox(-12, 4, -18, 12, 8, 1.8, matWall);
      addBox(12, 4, -18, 12, 8, 1.8, matWall);
      addBox(-12, 4, 18, 12, 8, 1.8, matWall);
      addBox(12, 4, 18, 12, 8, 1.8, matWall);
      addBox(-18, 4, -12, 1.8, 8, 12, matWall);
      addBox(-18, 4, 12, 1.8, 8, 12, matWall);
      addBox(18, 4, -12, 1.8, 8, 12, matWall);
      addBox(18, 4, 12, 1.8, 8, 12, matWall);

      // Glowing Void Obelisks
      [[-8, -8], [8, -8], [-8, 8], [8, 8], [-38, -28], [38, -28], [-38, 28], [38, 28]].forEach(([ox, oz]) => {
        addBox(ox, 7, oz, 3.2, 14, 3.2, matWall);
        addBox(ox, 13.8, oz, 3.5, 0.4, 3.5, matNeonB, false);
      });

      // Outer tactical fortress bastions
      [[-42, 0], [42, 0], [0, -38], [0, 38]].forEach(([bx, bz]) => {
        addBox(bx, 2.5, bz, 12, 5, 3, matSubB);
        addBox(bx, 5.1, bz, 12, 0.15, 3, matNeonA, false);
      });
      [[-28, -10], [28, -10], [-28, 10], [28, 10], [-22, -40], [22, -40], [-22, 40], [22, 40]].forEach(([cx, cz]) => {
        addBox(cx, 1.2, cz, 5, 2.4, 2, matCover);
      });

      crateDefs = [
        { x: 0, z: 0, tier: 3, name: '💎 黑塔圣殿终极金库' },
        { x: -12, z: 0, tier: 2, name: '圣殿西翼保险柜' },
        { x: 12, z: 0, tier: 2, name: '圣殿东翼保险柜' },
        { x: 0, z: -12, tier: 2, name: '圣殿北翼保险柜' },
        { x: 0, z: 12, tier: 2, name: '圣殿南翼保险柜' },
        { x: -38, z: -20, tier: 2, name: '西北黑塔军械箱' },
        { x: 38, z: -20, tier: 2, name: '东北黑塔军械箱' },
        { x: -38, z: 20, tier: 2, name: '西南黑塔加密箱' },
        { x: 38, z: 20, tier: 2, name: '东南黑塔加密箱' },
        { x: -46, z: 3.2, tier: 1, name: '西堡垒补给箱' },
        { x: 46, z: 3.2, tier: 1, name: '东堡垒补给箱' },
        { x: -24, z: -24, tier: 2, name: '西北虚空棱镜箱' },
        { x: 24, z: 24, tier: 2, name: '东南虚空棱镜箱' },
        { x: 0, z: -26, tier: 2, name: '北翼星蚀秘匣' }
      ];

      addLandmark('虚空黑塔内殿', 0, 0, 18, 18, th.accentB);
      for (const [side, wing] of [[-1, '西'], [1, '东']]) {
        addLandmark(wing + '翼外堡', side * 42, 0, 9, 8, th.accentA);
        addLandmark(wing + '北黑曜方碑', side * 38, -28, 9, 10, th.accentB);
        addLandmark(wing + '南黑曜方碑', side * 38, 28, 9, 10, th.accentB);
      }
    } else if (mapId === 'frost_harbor') {
      // ==================== MAP: FROST HARBOR (ARCTIC RESEARCH PORT) ====================
      const iceDome = new THREE.Mesh(
        new THREE.CylinderGeometry(7.5, 9.5, 11, 12),
        new THREE.MeshStandardMaterial({ color: 0x3b6c94, emissive: 0x0e2a44, roughness: 0.25, metalness: 0.45, side: THREE.DoubleSide })
      );
      iceDome.position.set(0, 5.5, 0);
      lightIceDome(iceDome, compact);
      addFixedMesh(iceDome);
      wallMeshes.push(iceDome);
      // 3-box octagonal fit matching eye-level outer shell (~9.2m), prevents clipping inside & eliminates corner air walls
      colliders.push(
        { minX: -9.0, maxX: 9.0, minZ: -4.1, maxZ: 4.1, maxY: 11 },
        { minX: -4.1, maxX: 4.1, minZ: -9.0, maxZ: 9.0, maxY: 11 },
        { minX: -6.9, maxX: 6.9, minZ: -6.9, maxZ: 6.9, maxY: 11 }
      );
      [[-24, -18], [24, -18], [-24, 18], [24, 18]].forEach(([sx, sz]) => {
        addCylinderPillar(sx, sz, 3.6, 12, matSubA);
      });
      [[0, 2.8, -24, 14, 1.5], [0, 2.8, 24, 14, 1.5], [-26, 2.8, 0, 1.5, 14], [26, 2.8, 0, 1.5, 14]].forEach(([x, h, z, w, d]) => {
        addBox(x, h / 2, z, w, h, d, matCover);
      });
      crateDefs = [
        { x: -12, z: 0, tier: 2, name: '极地破冰核加密柜 A' },
        { x: 12, z: 0, tier: 2, name: '极地破冰核加密柜 B' },
        { x: 0, z: -13, tier: 1, name: '低温科考补给箱' },
        { x: 0, z: 13, tier: 1, name: '极地科研备品箱' },
        { x: -32, z: -14, tier: 1, name: '西冻港物资箱' },
        { x: 32, z: 14, tier: 1, name: '东冻港物资箱' }
      ];
      addLandmark('中央破冰核心馆', 0, 0, 15, 15, th.accentA);
      for (const [side, wing] of [[-1, '西'], [1, '东']]) {
        addLandmark(wing + '翼冻港', side * 30, 0, 9, 9, th.accentB);
        addLandmark(wing + '北冰芯采样站', side * 24, -18, 8, 8, th.accentA);
        addLandmark(wing + '南冰芯采样站', side * 24, 18, 8, 8, th.accentA);
      }
    } else if (mapId === 'sand_citadel') {
      // ==================== MAP: SAND CITADEL (CYBER DESERT FORTRESS) ====================
      const obelisk = new THREE.Mesh(
        new THREE.ConeGeometry(5.5, 26, 4),
        new THREE.MeshStandardMaterial({ color: 0x7c5832, emissive: 0x3b2208, roughness: 0.42, metalness: 0.48, side: THREE.DoubleSide })
      );
      obelisk.position.set(0, 13, 0);
      obelisk.rotation.y = Math.PI / 4;
      addFixedMesh(obelisk);
      wallMeshes.push(obelisk);
      colliders.push({ minX: -3.85, maxX: 3.85, minZ: -3.85, maxZ: 3.85, maxY: 26 });
      [[-18, -18], [18, -18], [-18, 18], [18, 18]].forEach(([bx, bz]) => {
        addBox(bx, 3.5, bz, 8, 7, 8, matVault);
        addBox(bx, 7.2, bz, 8.3, 0.3, 8.3, matNeonA, false);
      });
      [[0, 2.6, -28, 16, 1.8], [0, 2.6, 28, 16, 1.8], [-32, 2.6, 0, 1.8, 16], [32, 2.6, 0, 1.8, 16]].forEach(([x, h, z, w, d]) => {
        addBox(x, h / 2, z, w, h, d, matCover);
      });
      crateDefs = [
        { x: -9, z: 0, tier: 2, name: '太阳圣殿军械金库' },
        { x: 9, z: 0, tier: 2, name: '沙海督军机密箱' },
        { x: 0, z: -11, tier: 2, name: '赤隼金库保险柜' },
        { x: 0, z: 11, tier: 1, name: '前庭沙海物资箱' },
        { x: -24, z: -8, tier: 1, name: '西堡垒军备箱' },
        { x: 24, z: 8, tier: 1, name: '东堡垒军备箱' }
      ];
      addLandmark('太阳方尖圣殿', 0, 0, 11, 11, th.accentA);
      for (const [side, wing] of [[-1, '西'], [1, '东']]) {
        addLandmark(wing + '翼砂岩防线', side * 32, 0, 8, 10, th.accentB);
        addLandmark(wing + '北赤隼堡', side * 18, -18, 8, 8, th.accentA);
        addLandmark(wing + '南赤隼堡', side * 18, 18, 8, 8, th.accentA);
      }
    } else {
      // ==================== MAP 1: CARGO BAY (NORMAL) ====================
      const matCargoBlue = new THREE.MeshStandardMaterial({ color: 0x14385b, map: matWall.map, roughness: 0.52, metalness: 0.3 });
      const matCargoOrange = new THREE.MeshStandardMaterial({ color: 0xc26933, map: matSubB.map, roughness: 0.52, metalness: 0.3 });

      [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach(([px, pz]) => {
        addBox(px, 5.5, pz, 3.2, 11, 3.2, matVault);
        addBox(px, 9.5, pz, 3.4, 0.3, 3.4, matNeonB, false);
      });
      addBox(0, 11, -11, 25, 1.2, 2.2, matVault, false);
      addBox(0, 11, 11, 25, 1.2, 2.2, matVault, false);
      addBox(-6, 1.1, 0, 1.2, 2.2, 7, matCover);
      addBox(6, 1.1, 0, 1.2, 2.2, 7, matCover);

      // Med Bay & Armory (補齊實心屋頂＋室內井字天花板＋嵌燈與屋頂女兒牆，徹底告別無頂空殼)
      addBox(-34, 3, -32, 20, 6, 1.4, matSubA);
      addBox(-44, 3, -22, 1.4, 6, 20, matSubA);
      addBox(-24, 3, -27, 1.4, 6, 9, matSubA);
      addBox(-39, 3, -12, 10, 6, 1.4, matSubA);
      addBox(-34, 6.18, -22, 21.4, 0.36, 21.4, matRoof, 'upper');
      addBox(-34, 5.96, -22, 19.6, 0.08, 19.6, matCeiling, false);
      addCeilingDetailBand(-43.2, -24.8, -31.2, -12.8, 5.92, matNeonA);
      addBox(-34, 6.50, -32.4, 21.4, 0.28, 0.42, matNeonA, false);
      addBox(-34, 6.50, -11.6, 21.4, 0.28, 0.42, matNeonA, false);

      addBox(34, 3, -32, 20, 6, 1.4, matSubB);
      addBox(44, 3, -22, 1.4, 6, 20, matSubB);
      addBox(24, 3, -27, 1.4, 6, 9, matSubB);
      addBox(39, 3, -12, 10, 6, 1.4, matSubB);
      addBox(34, 6.18, -22, 21.4, 0.36, 21.4, matRoof, 'upper');
      addBox(34, 5.96, -22, 19.6, 0.08, 19.6, matCeiling, false);
      addCeilingDetailBand(24.8, 43.2, -31.2, -12.8, 5.92, matNeonB);
      addBox(34, 6.50, -32.4, 21.4, 0.28, 0.42, matNeonB, false);
      addBox(34, 6.50, -11.6, 21.4, 0.28, 0.42, matNeonB, false);

      // One shared sheet for both faces of the eight freight containers.
      const codes = document.createElement('canvas');
      codes.width = 256; codes.height = 512;
      const paint = codes.getContext('2d');
      const labels = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(codes), toneMapped: false });
      function markContainer(x, z, w, d, i) {
        const y = 64 * i, west = x < 0;
        paint.fillStyle = '#111c25';
        paint.fillRect(0, y, 256, 64);
        paint.fillStyle = west ? '#ffbc47' : '#8ee8ff';
        paint.fillRect(4, y + 4, 8, 56);
        paint.font = 'bold 42px monospace';
        paint.fillText((west ? 'W' : 'E') + ' - 0' + (i % 4 + 1), 21, y + 47);
        for (let j = 0; j < 3; j++) {
          const u = 188 + j * 17;
          paint.beginPath();
          paint.moveTo(u, y + 49); paint.lineTo(u + 12, y + 15);
          paint.lineTo(u + 22, y + 15); paint.lineTo(u + 10, y + 49); paint.fill();
        }
        for (const side of [-1, 1]) {
          const g = new THREE.PlaneGeometry(3.2, 0.8), uv = g.attributes.uv;
          for (let v = 0; v < uv.count; v++) uv.setY(v, 1 - (i + 0.98 - uv.getY(v) * 0.96) / 8);
          if (w > d) g.rotateY(side < 0 ? Math.PI : 0).translate(x, 2.5, z + side * (d / 2 + 0.012));
          else g.rotateY(side * Math.PI / 2).translate(x + side * (w / 2 + 0.012), 2.5, z);
          queueStructure(g, labels, x, z, false, false);
        }
      }
      // Shipping Containers
      [
        [-36, 1.8, 22, 4, 3.6, 11, matCargoBlue], [-26, 1.8, 30, 10, 3.6, 4, matCargoOrange],
        [-42, 1.8, 36, 10, 3.6, 4, matCargoBlue], [-22, 1.8, 16, 4, 3.6, 8, matCargoOrange],
        [36, 1.8, 22, 4, 3.6, 11, matCargoOrange], [26, 1.8, 30, 10, 3.6, 4, matCargoBlue],
        [42, 1.8, 36, 10, 3.6, 4, matCargoOrange], [22, 1.8, 16, 4, 3.6, 8, matCargoBlue]
      ].forEach((c, i) => {
        addBox(...c);
        markContainer(c[0], c[2], c[3], c[5], i);
      });

      [[0, 1, -26, 8, 2, 1.4], [0, 1, 26, 8, 2, 1.4], [-18, 1, 0, 1.4, 2, 8], [18, 1, 0, 1.4, 2, 8]].forEach(([x, y, z, w, h, d]) => {
        addBox(x, y, z, w, h, d, matCover);
        addBox(x, y + h / 2 + 0.05, z, w, 0.08, d, matNeonA, false);
      });

      crateDefs = [
        { x: -2.2, z: 0, tier: 2, name: '量子金库保险柜 A' },
        { x: 2.2, z: 0, tier: 2, name: '量子金库保险柜 B' },
        { x: 0, z: -9, tier: 1, name: '金库安保补给箱' },
        { x: -39, z: -27, tier: 1, name: '医疗纳米冷藏箱' },
        { x: -38, z: -17, tier: 2, name: '院长加密保险柜' },
        { x: 39, z: -27, tier: 1, name: '军用武器补给箱' },
        { x: 38, z: -17, tier: 2, name: '军械库高级保险柜' },
        { x: -32, z: 22, tier: 0, name: '西港货运集装物资箱' },
        { x: -26, z: 26, tier: 1, name: '走私电子元件箱' },
        { x: 32, z: 22, tier: 0, name: '东港货运集装物资箱' },
        { x: 26, z: 26, tier: 1, name: '高能芯片运输箱' },
        { x: -48, z: -4, tier: 0, name: '西侧外围巡逻物资箱' },
        { x: 48, z: 4, tier: 0, name: '东侧外围巡逻物资箱' },
        { x: 0, z: 9, tier: 2, name: '金库南翼加密箱' },
        { x: -24, z: -4, tier: 1, name: '西广场星蚀物资箱' },
        { x: 24, z: 4, tier: 1, name: '东广场星蚀物资箱' },
        { x: 0, z: 34, tier: 1, name: '南区空投补给箱' }
      ];

      addLandmark(isMegaBr ? '中央星穹塔' : '中央量子金库', 0, 0, 14, 14, th.accentA);
      addLandmark('医疗研究站', -34, -22, 12, 12, th.accentA);
      addLandmark('军械武器库', 34, -22, 12, 12, th.accentB);
      addLandmark('西港货柜场', -34, 26, 14, 13, th.accentA);
      addLandmark('东港货柜场', 34, 26, 14, 13, th.accentB);
    }

    // ==================== 5x MEGA EXTRACTION & 1800x1800m SQUARE BATTLE ROYALE WORLDS ====================
    const poiZones = [];
    const brExtraCrates = [];
    if (isMegaExtract && activeSpec) {
      const roster = activeSpec.poiRoster || [];
      roster.forEach(p => poiZones.push({ ...p }));

      // Build distinct compounds & high-value loot boxes across all outer asymmetric POI districts!
      const extractPoiBeamGeo = new THREE.CylinderGeometry(0.16, 0.48, 22, 6, 1, true);
      roster.slice(1).forEach((d, idx) => {
        if (!isInsidePlayable(d.x, d.z, 24)) return;
        const useAlt = (idx % 2 === 1);
        const fMat = useAlt ? matFacadeB : matFacadeA;
        const nMat = useAlt ? matNeonB : matNeonA;
        // Main enterable 3~4 story landmark complex for the district (34x26m, dual stairs, real ceilings & balconies!)
        const poiFloors = (idx % 2 === 0) ? 4 : 3;
        const dTier = Math.min(3, d.tier + effTierBoost);
        addSciFiHouse(d.x, d.z, 34, 26, poiFloors * 3.52, fMat, nMat, true, { floors: poiFloors, label: d.name, tier: dTier });
        // Landmark pylon & flanking cover bunkers (skip any wing touching a cliff edge; clear of enlarged 34x26 footprint)
        if (isInsidePlayable(d.x - 26, d.z - 18, 5)) addCylinderPillar(d.x - 26, d.z - 18, 2.6, 16, matWall, true);
        if (isInsidePlayable(d.x + 26, d.z - 15, 7)) {
          addBox(d.x + 26, 1.4, d.z - 15, 10, 2.8, 2.0, matCover);
          addBox(d.x + 26, 2.9, d.z - 15, 10, 0.14, 2.0, nMat, false);
        }
        if (isInsidePlayable(d.x - 25, d.z + 19, 7)) {
          addBox(d.x - 25, 1.4, d.z + 19, 9, 2.8, 2.0, matCover);
        }
        // Tactical POI Landmarks: stacked supply containers + chevron barricade + subtle tier-2 sky beacon
        if (isInsidePlayable(d.x + 23, d.z + 18, 7)) {
          addBox(d.x + 23, 1.5, d.z + 18, 6.2, 3.0, 2.8, useAlt ? matSubA : matSubB);
          addBox(d.x + 23, 4.4, d.z + 18, 5.4, 2.8, 2.6, matVault);
          addBox(d.x + 23, 5.88, d.z + 18, 5.6, 0.14, 2.7, nMat, false);
        }
        if (d.tier >= 2) {
          const poiBeam = new THREE.Mesh(
            extractPoiBeamGeo,
            new THREE.MeshBasicMaterial({ color: d.color || th.accentB, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide })
          );
          poiBeam.position.set(d.x, 22, d.z - 18.5);
          mapGroup.add(poiBeam);
        }
        addBox(d.x, 14.5, d.z - 18.5, 2.2, 10, 2.2, nMat, false);

        // 2 High-Value District Loot Crates (inside + exterior cover)
        crateDefs.push(
          { x: d.x - 3.5, z: d.z, tier: dTier, name: `${d.name} · 核心保险柜` },
          { x: d.x + (isInsidePlayable(d.x + 22, d.z + 10, 4) ? 22 : 9), z: d.z + 10, tier: Math.max(0, dTier - 1), name: `${d.name} · 战术补给箱` }
        );

        // Terminal inside alternating districts
        if (idx % 2 === 0) {
          const tKinds = [
            { type: 'radar', name: `${d.name} · 卫星雷达终端`, color: 0x2cf4ff },
            { type: 'vault', name: `${d.name} · 加密金库终端`, color: 0xffd038 },
            { type: 'heal',  name: `${d.name} · 战地医疗终端`, color: 0x18ffa8 },
            { type: 'vault', name: `${d.name} · 秘藏解锁终端`, color: 0xc070ff }
          ];
          const tt = tKinds[idx % 4];
          const tGrp = new THREE.Group();
          const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.7), matCover);
          baseMesh.position.set(0, 0.75, 0);
          tGrp.add(baseMesh);
          const scr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.08), new THREE.MeshBasicMaterial({ color: tt.color }));
          scr.position.set(0, 1.35, 0.36);
          tGrp.add(scr);
          const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshBasicMaterial({ color: tt.color, transparent: true, opacity: 0.9 }));
          beacon.position.set(0, 2.1, 0);
          tGrp.add(beacon);
          tGrp.position.set(d.x + 6, 0, d.z - 5);
          mapGroup.add(tGrp);
          colliders.push({ minX: d.x + 6 - 0.6, maxX: d.x + 6 + 0.6, minZ: d.z - 5 - 0.4, maxZ: d.z - 5 + 0.4, maxY: 1.6 });
          terminals.push({ id: `term_poi_${idx}`, type: tt.type, name: tt.name, label: tt.name, x: d.x + 6, z: d.z - 5, used: false, screen: scr, beacon, mesh: tGrp });
        }
      });

      // Spawn Mid-Ground Tactical Cover Clusters: shipping containers, low barricades & lane markers in forward sightlines
      if (activeSpec && Array.isArray(activeSpec.playerSpawns)) {
        const clearOfPoiAndSpawn = (x, z, pad = 10) => {
          if (!isInsidePlayable(x, z, pad)) return false;
          for (const sp of activeSpec.playerSpawns) {
            if (Math.hypot(x - sp[0], z - sp[1]) < 11) return false;
          }
          for (const pz of poiZones) {
            if (Math.hypot(x - pz.x, z - pz.z) < 28) return false;
          }
          return true;
        };
        activeSpec.playerSpawns.forEach((sp, spIdx) => {
          const sx = sp[0], sz = sp[1];
          const len = Math.hypot(sx, sz) || 1;
          const fx = -sx / len, fz = -sz / len; // forward toward map center
          const rx = -fz, rz = fx;              // perpendicular flank axis
          const alongX = Math.abs(fx) >= Math.abs(fz);
          const cMat = spIdx % 2 === 0 ? matSubA : matSubB;
          const nMat = spIdx % 2 === 0 ? matNeonA : matNeonB;

          // 1. Mid-ground shipping container (left-forward ~24m)
          const c1x = sx + fx * 24 + rx * -9;
          const c1z = sz + fz * 24 + rz * -9;
          if (clearOfPoiAndSpawn(c1x, c1z, 8)) {
            const cw = alongX ? 2.8 : 6.4, cd = alongX ? 6.4 : 2.8;
            addBox(c1x, 1.5, c1z, cw, 3.0, cd, cMat);
            addBox(c1x, 3.08, c1z, cw + 0.08, 0.14, cd + 0.08, nMat, false);
          }

          // 2. Right-forward concrete jersey barricade + tactical flank crate (~18m)
          const b1x = sx + fx * 18 + rx * 7.5;
          const b1z = sz + fz * 18 + rz * 7.5;
          if (clearOfPoiAndSpawn(b1x, b1z, 6)) {
            const bw = alongX ? 1.5 : 4.8, bd = alongX ? 4.8 : 1.5;
            addBox(b1x, 0.72, b1z, bw, 1.44, bd, matCover);
            addBox(b1x, 1.49, b1z, bw + 0.05, 0.1, bd + 0.05, nMat, false);
          }

          // 3. Farther mid-range stacked container checkpoint (~36m)
          const c2x = sx + fx * 36 + rx * 5.5;
          const c2z = sz + fz * 36 + rz * 5.5;
          if (clearOfPoiAndSpawn(c2x, c2z, 8)) {
            const cw2 = alongX ? 6.2 : 2.8, cd2 = alongX ? 2.8 : 6.2;
            addBox(c2x, 1.45, c2z, cw2, 2.9, cd2, matVault);
            addBox(c2x, 4.1, c2z, cw2 * 0.84, 2.4, cd2 * 0.92, cMat);
          }

          // 4. Low tactical waist cover & glowing ground lane strips (~14m forward)
          const l1x = sx + fx * 13.5 + rx * -2.2;
          const l1z = sz + fz * 13.5 + rz * -2.2;
          if (clearOfPoiAndSpawn(l1x, l1z, 5)) {
            const lw = alongX ? 1.2 : 3.6, ld = alongX ? 3.6 : 1.2;
            addBox(l1x, 0.62, l1z, lw, 1.24, ld, matCover);
          }
          const stripX = sx + fx * 22, stripZ = sz + fz * 22;
          if (isInsidePlayable(stripX, stripZ, 6)) {
            addBox(stripX, 0.05, stripZ, alongX ? 14 : 0.45, 0.06, alongX ? 0.45 : 14, nMat, false);
          }
        });
      }

    } else if (isMegaBr) {
      const brPoiRoster = [
        { name: '👑 中央星穹塔', x: 0, z: 0, tier: 3, color: 0xffd038 },
        { name: '🚀 西北航太城', x: -680, z: -680, tier: 3, color: 0x38bdf8 },
        { name: '📡 北极星雷达站', x: 0, z: -720, tier: 2, color: 0x2cf4ff },
        { name: '🏗️ 东北重工港', x: 680, z: -680, tier: 3, color: 0xff9f43 },
        { name: '⛏️ 西翼矿脉基地', x: -720, z: 0, tier: 2, color: 0xa78bfa },
        { name: '⚛️ 东翼量子塔', x: 720, z: 0, tier: 2, color: 0x34d399 },
        { name: '📦 西南物流枢纽', x: -680, z: 680, tier: 3, color: 0xfbbf24 },
        { name: '🌉 南门大桥哨所', x: 0, z: 720, tier: 2, color: 0x2cf4ff },
        { name: '✈️ 东南军事机场', x: 680, z: 680, tier: 3, color: 0xf43f5e },
        { name: '🏭 西北反应炉', x: -360, z: -360, tier: 2, color: 0xff7a18 },
        { name: '🛰️ 北翼通信站', x: 0, z: -370, tier: 1, color: 0x38bdf8 },
        { name: '🏢 东北科研院', x: 360, z: -360, tier: 2, color: 0xc084fc },
        { name: '🛡️ 西区堡垒', x: -370, z: 0, tier: 1, color: 0x2cf4ff },
        { name: '⚡ 东区变电站', x: 370, z: 0, tier: 1, color: 0xfacc15 },
        { name: '🏕️ 西南前哨营', x: -360, z: 360, tier: 2, color: 0x34d399 },
        { name: '🚒 南翼补给站', x: 0, z: 370, tier: 1, color: 0xfb923c },
        { name: '🎯 东南靶训场', x: 360, z: 360, tier: 2, color: 0xff4d66 },
        { name: '🧪 霓虹毒雾炼厂', x: -540, z: -180, tier: 2, color: 0x10ff88 },
        { name: '🏯 赛博旧城区', x: 540, z: -180, tier: 3, color: 0xf43f5e },
        { name: '🛸 坠毁母舰残骸', x: -540, z: 180, tier: 3, color: 0xa78bfa },
        { name: '🏟️ 星穹机甲竞技场', x: 540, z: 180, tier: 2, color: 0xffd038 }
      ];
      brPoiRoster.forEach(p => poiZones.push({ ...p }));

      // Segmented neon highway guide corridors across the 1800x1800m square (chunk-friendly 80m spans)
      for (let s = -820; s <= 820; s += 80) {
        addBox(s, 0.04, 0, 76, 0.08, 14, matRoof, false);
        addBox(s, 0.09, -6.4, 76, 0.06, 0.35, matNeonA, false);
        addBox(s, 0.09, 6.4, 76, 0.06, 0.35, matNeonA, false);
        addBox(0, 0.04, s, 14, 0.08, 76, matRoof, false);
        addBox(-6.4, 0.09, s, 0.35, 0.06, 76, matNeonB, false);
        addBox(6.4, 0.09, s, 0.35, 0.06, 76, matNeonB, false);
      }
      for (let s = -340; s <= 340; s += 80) {
        addBox(s, 0.04, -370, 76, 0.08, 10, matRoof, false);
        addBox(s, 0.04, 370, 76, 0.08, 10, matRoof, false);
        addBox(-370, 0.04, s, 10, 0.08, 76, matRoof, false);
        addBox(370, 0.04, s, 10, 0.08, 76, matRoof, false);
      }

      // Build 16 outer & mid-ring POI compounds with enterable buildings, cover & crates
      const isMobMap = !!(typeof window !== 'undefined' && window.SZ_DEVICE && window.SZ_DEVICE.isMobile);
      const isLowMap = !!(typeof window !== 'undefined' && window.SZ_DEVICE && window.SZ_DEVICE.isLowEnd);
      const brPoiBeamGeo = !isLowMap ? new THREE.CylinderGeometry(0.22, 0.6, 36, 6, 1, true) : null;
      brPoiRoster.slice(1).forEach((d, idx) => {
        const useAlt = (idx % 2 === 1);
        const fMat = useAlt ? matFacadeB : matFacadeA;
        const nMat = useAlt ? matNeonB : matNeonA;
        const brFloors = (idx % 2 === 0) ? 4 : 3;
        addSciFiHouse(d.x, d.z, 36, 28, brFloors * 3.52, fMat, nMat, true, { floors: brFloors, label: d.name, tier: d.tier });
        addBox(d.x + 28, 1.4, d.z - 16, 10, 2.8, 2.0, matCover);
        addBox(d.x - 27, 1.4, d.z + 18, 9, 2.8, 2.0, matCover);
        addBox(d.x + 24, 1.5, d.z + 20, 6.2, 3.0, 2.8, useAlt ? matSubA : matSubB);
        addBox(d.x + 24, 4.4, d.z + 20, 5.4, 2.8, 2.6, matVault);
        if (d.tier >= 2 && brPoiBeamGeo) {
          const poiBeam = new THREE.Mesh(
            brPoiBeamGeo,
            new THREE.MeshBasicMaterial({ color: d.color || th.accentB, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })
          );
          poiBeam.position.set(d.x, 26, d.z - 19.5);
          mapGroup.add(poiBeam);
        }
        addBox(d.x, 14.5, d.z - 19.5, 2.2, 10, 2.2, nMat, false);
        brExtraCrates.push(
          { x: d.x - 3.5, z: d.z, tier: d.tier, name: `${d.name} · 核心战利箱` },
          { x: d.x + 23, z: d.z + 10, tier: Math.max(1, d.tier - 1), name: `${d.name} · 战术补给箱` }
        );
      });

    }

    // 遠景大樓沿用無碰撞、不投影的外牆及燈帶材質。
    if (!isHall) {
      const isLowSky = !!(typeof window !== 'undefined' && window.SZ_DEVICE && window.SZ_DEVICE.isLowEnd);
      const skyCount = isLowSky ? 12 : 24;
      for (let i = 0; i < skyCount; i++) {
        const ang = (i / skyCount) * Math.PI * 2;
        const rx = (isRange ? 112 : (mapHalfX + (isMegaBr ? 95 : 68))) + (i % 3) * 26;
        const rz = (isRange ? 112 : (mapHalfZ + (isMegaBr ? 95 : 68))) + ((i + 1) % 3) * 26;
        const h = ((isMegaExtract || isMegaBr) ? 72 : 38) + (i % 5) * 18;
        const scale = district ? 1 / Math.max(Math.abs(Math.cos(ang)),Math.abs(Math.sin(ang))) : 1;
        const tx = Math.cos(ang) * rx * scale;
        const tz = Math.sin(ang) * rz * scale;
        const tGeo = new THREE.BoxGeometry(16, h, 16);
        applyWorldBoxUV(tGeo, 16, h, 16, 6, true);
        tGeo.translate(tx, h / 2, tz);
        queueStructure(tGeo, i % 2 === 0 ? matFacadeA : matFacadeB, 0, 0, false, false);
        const sGeo = new THREE.BoxGeometry(16.3, 1.0, 16.3);
        sGeo.translate(tx, h - 3, tz);
        queueStructure(sGeo, i % 2 === 0 ? matNeonA : matNeonB, 0, 0, false, false);
      }
    }

    function spawnVehicleAt(type, x, z, yaw = 0) {
      if (!window.GameModels || !GameModels.createCyberVehicleModel) return null;
      const mesh = GameModels.createCyberVehicleModel(type);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = yaw;
      mapGroup.add(mesh);
      const veh = {
        id: 'veh_' + type + '_' + vehicles.length + '_' + Math.random().toString(36).slice(2, 6),
        type,
        x, y: 0, z, yaw,
        speed: 0,
        vy: 0,
        hp: 400,
        maxHp: 400,
        mesh
      };
      vehicles.push(veh);
      return veh;
    }

    // Spawn Crates & Warp Extraction Beacons
    if (mode === 'extraction') {
      // Extra high-value mid-ring outpost crates
      const outerCrates = [
        { x: -76, z: -72, tier: 2, name: '西北星哨加密箱' },
        { x: 76, z: -72, tier: 2, name: '东北星哨加密箱' },
        { x: -76, z: 72, tier: 1, name: '西南星哨补给箱' },
        { x: 76, z: 72, tier: 1, name: '东南星哨补给箱' },
        { x: -76, z: 3.2, tier: 1, name: '西翼前沿空投箱' },
        { x: 76, z: 3.2, tier: 1, name: '东翼前沿空投箱' },
        { x: 0, z: -72, tier: 2, name: '北区星港空投密箱' },
        { x: 0, z: 72, tier: 2, name: '南区星港空投密箱' },
        // 新增：可搜刮武器箱／軍火箱（產出槍械、配件、彈匣、彈藥）
        { x: -40, z: -40, tier: 2, name: '🔫 西北战术军火箱', kind: 'weapon' },
        { x: 40,  z: -40, tier: 2, name: '🔫 东北战术军火箱', kind: 'weapon' },
        { x: -40, z: 40,  tier: 1, name: '🔫 西南军械补给箱', kind: 'weapon' },
        { x: 40,  z: 40,  tier: 1, name: '🔫 东南军械补给箱', kind: 'weapon' }
      ];
      crateDefs.concat(outerCrates, upperCrateDefs).forEach((def, idx) => {
        const effTier = Math.min(3, def.tier + effTierBoost);
        const mesh = GameModels.createCrateModel(effTier, def.name);
        const cy = def.y || 0;
        mesh.position.set(def.x, cy, def.z);
        mesh.userData.kind = def.kind || 'supply';
        mapGroup.add(mesh);
        crates.push({
          id: 'crate_' + idx,
          name: def.name,
          tier: effTier,
          kind: def.kind || 'supply',
          x: def.x,
          y: cy,
          z: def.z,
          mesh,
          items: generateCrateItems(effTier, [], effTierBoost, def.kind),
          openedOnce: false
        });
      });

      // Extra high-value loot crates inside inner ring buildings (skip any clipped by L/T/Cross cutouts!)
      if (!isRange && !isHall) {
        [
          { x: -108, z: -100, tier: 2, name: '🏢 西北内环科研保险柜' },
          { x: 108,  z: -100, tier: 2, name: '🏢 东北内环数据金库' },
          { x: -108, z: 100,  tier: 2, name: '🏢 西南内环战术军械箱' },
          { x: 108,  z: 100,  tier: 2, name: '🏢 东南内环特级补给箱' },
          { x: 0,    z: -112, tier: 1, name: '🛰️ 北翼内环中继箱' },
          { x: 0,    z: 112,  tier: 1, name: '🛰️ 南翼内环中继箱' }
        ].forEach(cd => {
          if (!isInsidePlayable(cd.x, cd.z, 6)) return;
          const mesh = GameModels.createCrateModel(cd.tier, cd.name);
          mesh.position.set(cd.x, 0, cd.z);
          mapGroup.add(mesh);
          const items = generateCrateItems(Math.min(3, cd.tier + (extDiffCfg ? (extDiffCfg.tierBoostDelta || 0) : 0)), [], effTierBoost);
          crates.push({ ...cd, mesh, items, opened: false });
        });
      }

      const exLocs = (activeSpec && activeSpec.extractPoints) ? activeSpec.extractPoints : [
        { name: '🟢 北穹免费撤离信标 (6s)', x: 0, z: -138, exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🟢 南港免费撤离信标 (6s)', x: 0, z: 138,  exType: 'free', duration: 6.0, ringCol: 0x18ffa8, beamCol: 0x2cf4ff },
        { name: '🔐 西翼雷达撤离 (4s · 先启动雷达终端)', x: -138, z: 0, exType: 'lever', duration: 4.0, ringCol: 0xc070ff, beamCol: 0xc070ff },
        { name: '💰 东翼付费极速撤离 (3s · ✦5,000)', x: 138, z: 0, exType: 'paid', cost: 5000, duration: 3.0, ringCol: 0xffd038, beamCol: 0xffd038 }
      ];
      exLocs.forEach(ex => {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(3.8, 4.7, 24),
          new THREE.MeshBasicMaterial({ color: ex.ringCol, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(ex.x, 0.08, ex.z);
        mapGroup.add(ring);

        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(4.0, 4.0, 40, 16, 1, true),
          new THREE.MeshBasicMaterial({ color: ex.beamCol, transparent: true, opacity: 0.17, side: THREE.DoubleSide })
        );
        beam.position.set(ex.x, 20, ex.z);
        mapGroup.add(beam);
        extractPoints.push({ ...ex, radius: 5.0, paidDone: false, ring, beam });
      });
    }

    // 5v5 Bomb Mode: Build A & B Glowing Bomb Sites!
    const bombSites = [];
    if (mode === 'bomb') {
      [
        { id: 'α', name: 'α 裂隙塔 · 西翼枢纽', x: -42, z: -28, color: 0xff6b35 },
        { id: 'β', name: 'β 裂隙塔 · 东翼枢纽', x: 42, z: -28, color: 0xffc42e }
      ].forEach(site => {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(4.2, 5.2, 24),
          new THREE.MeshBasicMaterial({ color: site.color, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(site.x, 0.09, site.z);
        mapGroup.add(ring);

        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(4.4, 4.4, 28, 14, 1, true),
          new THREE.MeshBasicMaterial({ color: site.color, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
        );
        beam.position.set(site.x, 14, site.z);
        mapGroup.add(beam);

        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = 'rgba(12, 18, 32, 0.85)';
        ctx.beginPath(); ctx.arc(64, 64, 54, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#' + site.color.toString(16).padStart(6, '0');
        ctx.lineWidth = 8; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 64px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(site.id, 64, 68);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
        sp.position.set(site.x, 6.5, site.z);
        sp.scale.set(3.4, 3.4, 1);
        sp.userData.ignoreHit = true;
        mapGroup.add(sp);

        bombSites.push({ ...site, radius: 5.5, ring, beam });
      });
    }

    // ==================== UNIQUE 3D INTERACTIVE MODE MECHANICS ====================
    const portals = [];
    const shieldGenerators = [];
    let arenaCore = null;
    let duelRing = null;
    let brRing = null;

    if (mode === 'extraction') {
      // Swirling 3D Space-Time Rift Portals tailored to each non-square / irregular map footprint!
      const pairs = (activeSpec && activeSpec.portals) ? activeSpec.portals : [
        { a: [-64, -56], b: [64, 56], color: 0x2cf4ff, name: '青穹裂隙门' },
        { a: [64, -56],  b: [-64, 56], color: 0xd066ff, name: '紫微裂隙门' }
      ];
      pairs.forEach(pr => {
        const makeGate = (pos, target) => {
          const g = new THREE.Group();
          const torus = new THREE.Mesh(
            new THREE.TorusGeometry(2.2, 0.22, 8, 22),
            new THREE.MeshBasicMaterial({ color: pr.color })
          );
          torus.position.y = 2.4;
          const disc = new THREE.Mesh(
            new THREE.CircleGeometry(2.05, 18),
            new THREE.MeshBasicMaterial({ color: pr.color, transparent: true, opacity: 0.32, side: THREE.DoubleSide })
          );
          disc.position.y = 2.4;
          g.add(torus, disc);
          g.position.set(pos[0], 0, pos[1]);
          mapGroup.add(g);
          portals.push({ x: pos[0], z: pos[1], tx: target[0], tz: target[1], mesh: g, torus, name: pr.name, color: pr.color });
        };
        makeGate(pr.a, pr.b);
        makeGate(pr.b, pr.a);
      });
    } else if (mode === 'bomb') {
      // Destructible 3D Energy Shield Walls guarding α & β Towers (Shoot the glowing generator node to shatter!)
      [
        { x: -42, z: -18, site: 'α', color: 0xff6b35 },
        { x: 42,  z: -18, site: 'β', color: 0xffc42e }
      ].forEach(sh => {
        const sc = document.createElement('canvas');
        sc.width = 256; sc.height = 128;
        const sctx = sc.getContext('2d');
        const hex = '#' + sh.color.toString(16).padStart(6, '0');
        sctx.fillStyle = hex + '55';
        sctx.fillRect(0, 0, 256, 128);
        sctx.strokeStyle = hex;
        sctx.lineWidth = 4;
        sctx.strokeRect(3, 3, 250, 122);
        sctx.lineWidth = 2;
        for (let gx = 24; gx < 256; gx += 24) { sctx.beginPath(); sctx.moveTo(gx, 0); sctx.lineTo(gx, 128); sctx.stroke(); }
        for (let gy = 24; gy < 128; gy += 24) { sctx.beginPath(); sctx.moveTo(0, gy); sctx.lineTo(256, gy); sctx.stroke(); }
        sctx.fillStyle = '#ffffff';
        sctx.font = 'bold 20px sans-serif';
        sctx.textAlign = 'center';
        sctx.fillText('⚡ 能量护盾 · 射击顶部核心击碎', 128, 70);
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(11, 4.2, 0.35),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, opacity: 0.78, side: THREE.DoubleSide })
        );
        wall.position.set(sh.x, 2.1, sh.z);
        mapGroup.add(wall);
        wallMeshes.push(wall);
        const col = { minX: sh.x - 5.5, maxX: sh.x + 5.5, minZ: sh.z - 0.5, maxZ: sh.z + 0.5, maxY: 4.5, active: true };
        colliders.push(col);

        const gen = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.65, 0),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        gen.position.set(sh.x, 4.5, sh.z);
        gen.userData.shieldGenRef = true;
        mapGroup.add(gen);
        wallMeshes.push(gen);
        const genObj = { site: sh.site, hp: 100, alive: true, wall, gen, col };
        wall.userData.shieldRef = genObj;
        gen.userData.genObj = genObj;
        shieldGenerators.push(genObj);
      });
    } else if (mode === 'arena') {
      // Center Dynamic 3D Star Core (Claim to become Star Overlord: +2 pts/kill + 80 shield!)
      const cg = new THREE.Group();
      const oct = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.1, 0),
        new THREE.MeshBasicMaterial({ color: 0xffd038 })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.8, 0.12, 6, 18),
        new THREE.MeshBasicMaterial({ color: 0x2cf4ff })
      );
      cg.add(oct, ring);
      cg.position.set(0, 2.4, 0);
      mapGroup.add(cg);
      arenaCore = { mesh: cg, oct, ring, active: true, respawnTimer: 0 };
    } else if (mode === 'duel') {
      // Shrinking 3D Crimson Forcefield Arena Ring (48m -> 12m!)
      const rMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(48, 48, 12, 32, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xff2a55, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
      );
      rMesh.position.set(0, 6, 0);
      mapGroup.add(rMesh);
      duelRing = { mesh: rMesh, radius: 48, minRadius: 12 };
    } else if (mode === 'br') {
      // Battle Royale Giant 1800x1800m Square Multi-Phase Toxic Poison Ring (1180m -> 740 -> 420 -> 190 -> 65 -> 16m)
      const cx = (Math.random() - 0.5) * 420;
      const cz = (Math.random() - 0.5) * 420;
      const initR = 1180;
      const angNext = Math.random() * Math.PI * 2;
      const distNext = Math.random() * 240;
      const nextCx = Math.max(-520, Math.min(520, cx + Math.cos(angNext) * distNext));
      const nextCz = Math.max(-520, Math.min(520, cz + Math.sin(angNext) * distNext));
      const brMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(initR, initR, 140, 40, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x10ff88, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
      );
      brMesh.position.set(cx, 70, cz);
      mapGroup.add(brMesh);
      const brGround = new THREE.Mesh(
        new THREE.RingGeometry(initR - 2.4, initR + 2.4, 40),
        new THREE.MeshBasicMaterial({ color: 0x10ff88, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
      );
      brGround.rotation.x = -Math.PI / 2;
      brGround.position.set(cx, 0.16, cz);
      mapGroup.add(brGround);
      brRing = {
        mesh: brMesh, groundRing: brGround,
        cx, cz, radius: initR, initialRadius: initR, minRadius: 16,
        phase: 1, maxPhase: 5, state: 'wait',
        waitTimer: 20, shrinkDuration: 36, shrinkElapsed: 0,
        startCx: cx, startCz: cz, startRadius: initR,
        nextCx, nextCz, nextRadius: 740,
        dpsPerTick: 4
      };

      // Spawn Cyberpunk Vehicles (24 on desktop, 12 on mobile — all 6 types: ATV, Lunar, Truck, Moto, Heli, Jet)
      const isMobVeh = !!(typeof window !== 'undefined' && window.SZ_DEVICE && window.SZ_DEVICE.isMobile);
      const vehTypes = ['moto', 'atv', 'lunar', 'truck', 'heli', 'jet'];
      const vehSpots = [
        [24, 24], [-20, -24], [32, -28], [-32, 24],
        [-360, -326], [0, -335], [360, -326], [-335, 0],
        [335, 0], [-360, 326], [0, 335], [360, 326],
        [-645, -645], [0, -685], [645, -645], [-685, 0],
        [685, 0], [-645, 645], [0, 685], [645, 645],
        [-510, -155], [510, -155], [-510, 155], [510, 155]
      ];
      const activeSpots = isMobVeh ? vehSpots.slice(0, 12) : vehSpots;
      activeSpots.forEach(([vx, vz], idx) => {
        spawnVehicleAt(vehTypes[idx % vehTypes.length], vx, vz, (idx * 0.9) % (Math.PI * 2));
      });

      const brCrateDefs = [
        { x: -15, z: -15, tier: 3, name: '👑 中央星穹空投箱' },
        { x: 15,  z: 15,  tier: 3, name: '🔫 核心区军火箱', kind: 'weapon' },
        { x: -15, z: 15,  tier: 2, name: '🔫 西区军械箱', kind: 'weapon' },
        { x: 15,  z: -15, tier: 2, name: '🔫 东区军械箱', kind: 'weapon' },
        { x: -15, z: -15, tier: 1, name: '🔫 北区军械箱', kind: 'weapon' },
        { x: -76, z: -72, tier: 2, name: '📦 西北高阶补给箱' },
        { x: 76,  z: -72, tier: 2, name: '📦 东北高阶补给箱' },
        { x: -76, z: 72,  tier: 2, name: '📦 西南高阶补给箱' },
        { x: 76,  z: 72,  tier: 2, name: '📦 东南高阶补给箱' },
        { x: -76, z: 3.2, tier: 1, name: '🧰 西翼战术补给箱' },
        { x: 76,  z: 3.2, tier: 1, name: '🧰 东翼战术补给箱' },
        { x: 0,   z: -72, tier: 1, name: '🧰 北翼战术补给箱' },
        { x: 0,   z: 72,  tier: 1, name: '🧰 南翼战术补给箱' },
        { x: -38, z: -38, tier: 2, name: '🛡️ 内环西北重甲箱' },
        { x: 38,  z: -38, tier: 2, name: '🛡️ 内环东北重甲箱' },
        { x: -38, z: 40.5, tier: 1, name: '🧰 内环西南战术箱' },
        { x: 38,  z: 40.5, tier: 1, name: '🧰 内环东南战术箱' }
      ].concat(brExtraCrates, upperCrateDefs);
      brCrateDefs.forEach((def, idx) => {
        const mesh = GameModels.createCrateModel(def.tier, def.name);
        const cy = def.y || 0;
        mesh.position.set(def.x, cy, def.z);
        mesh.userData.kind = def.kind || 'supply';
        mapGroup.add(mesh);
        crates.push({
          id: 'br_crate_' + idx,
          name: def.name,
          tier: def.tier,
          kind: def.kind || 'supply',
          cols: 4,
          rows: 4,
          x: def.x,
          y: cy,
          z: def.z,
          mesh,
          items: generateCrateItems(def.tier, [], 1, def.kind),
          openedOnce: false
        });
      });
    }

    const objectives = [...extractPoints, ...bombSites, ...portals].map(point => {
      const radius = point.radius || 5;
      const name = point.name.replace(/ \([^)]*\)$/, '');
      return {
        name, x: point.x, z: point.z, radius,
        minX: point.x - radius, maxX: point.x + radius,
        minZ: point.z - radius, maxZ: point.z + radius,
        color: point.color ?? point.ringCol ?? th.accentA
      };
    });
    const districts = poiZones.slice(1).filter(p => isInsidePlayable(p.x, p.z)).map(p => {
      const radius = isMegaBr ? 160 : 110;
      return {
        ...p, radius,
        minX: p.x - radius, maxX: p.x + radius,
        minZ: p.z - radius, maxZ: p.z + radius
      };
    });
    const localZones = [...objectives, ...landmarks];
    // 小地圖只標示有地標的定位點，區域查詢另涵蓋地標間的街區。
    const callouts = [...localZones, ...districts];

    function findLandmarkZone(x, z) {
      for (const zone of localZones) {
        if (x < zone.minX || x > zone.maxX || z < zone.minZ || z > zone.maxZ) continue;
        if (!zone.radius || (x - zone.x) ** 2 + (z - zone.z) ** 2 <= zone.radius ** 2) return zone;
      }
      let closest = null;
      let bestDistanceSq = Infinity;
      for (const zone of districts) {
        const distanceSq = (x - zone.x) ** 2 + (z - zone.z) ** 2;
        if (distanceSq <= zone.radius ** 2 && distanceSq < bestDistanceSq) {
          closest = zone;
          bestDistanceSq = distanceSq;
        }
      }
      return closest;
    }

    const sectorNames = [
      '西北巡检街区', '北翼联络大道', '东北工务街区',
      '西翼侧廊', '内环交会区', '东翼侧廊',
      '西南后勤街区', '南翼联络大道', '东南转运街区'
    ];
    const sectorX = [-mapHalfX, -mapHalfX / 3, mapHalfX / 3, mapHalfX];
    const sectorZ = [-mapHalfZ, -mapHalfZ / 3, mapHalfZ / 3, mapHalfZ];
    const sectors = isRange || isHall ? [{
      name: indoorZoneName, x: 0, z: 0,
      minX: -mapHalfX, maxX: mapHalfX, minZ: -mapHalfZ, maxZ: mapHalfZ
    }] : sectorNames.map((name, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const [minX, maxX] = [sectorX[col], sectorX[col + 1]];
      const [minZ, maxZ] = [sectorZ[row], sectorZ[row + 1]];
      // 標籤放在本區的公共動線，避開缺口和範圍較小的地標。
      const offsets = [0.5, 0.25, 0.75, 0.05, 0.95];
      for (const u of offsets) {
        for (const v of offsets) {
          const x = minX + (maxX - minX) * u;
          const z = minZ + (maxZ - minZ) * v;
          if (isInsidePlayable(x, z) && !findLandmarkZone(x, z)) return { name, x, z, minX, maxX, minZ, maxZ };
        }
      }
      return { name, x: null, z: null, minX, maxX, minZ, maxZ };
    });
    const zones = [...callouts, ...sectors];

    function getZone(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z) || !isInsidePlayable(x, z)) return null;
      return findLandmarkZone(x, z) || sectors.find(zone => x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) || null;
    }

    let dressing = null;
    if (city && !isRange && !isHall && window.GameMapDressing) {
      dressing = GameMapDressing.dress({
        buckets: staticBuckets, group: mapGroup, colliders, crates, terminals, extractPoints, vehicles, portals,
        spawns: activeSpec && activeSpec.playerSpawns, inside: isInsidePlayable, atlas: city.atlas, number: district.number, compact,
        open: mode === 'extraction' || mode === 'br', halfX: mapHalfX, halfZ: mapHalfZ, merge: mergeChunkGeometries
      });
    }
    if(city) wetPavement(floorMat,th,city.atlas,compact,colliders,mapHalfX,mapHalfZ,crates);
    flushStaticBatches();

    // UE5 Volumetric Tactical Light Cones（Fresnel 邊緣柔化與高度指數衰減體積光束，受距離 LOD 自動裁剪）
    const volumetricShafts = [];
    if (!window.SZ_DEVICE?.isUltraLowEnd) {
      const shaftGeo = new THREE.CylinderGeometry(0.65, 3.6, 18, 16, 1, true);
      const makeVolShaftMat = hex => {
        const m = new THREE.MeshBasicMaterial({
          color: hex, transparent: true, opacity: compact ? 0.075 : 0.11,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        m.customProgramCacheKey = () => 'ue5VolShaftV1';
        m.onBeforeCompile = sh => {
          sh.vertexShader = 'varying vec2 vVolUv;\nvarying vec3 vVolN;\nvarying vec3 vVolV;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            vVolUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vVolN = normalize(mat3(modelMatrix) * normal);
            vVolV = normalize(cameraPosition - wp.xyz);
          `);
          sh.fragmentShader = 'varying vec2 vVolUv;\nvarying vec3 vVolN;\nvarying vec3 vVolV;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
            #include <dithering_fragment>
            float fres = pow(abs(dot(normalize(vVolN), normalize(vVolV))), 1.65);
            float vFade = smoothstep(0.0, 0.22, vVolUv.y) * pow(1.0 - vVolUv.y, 1.35);
            gl_FragColor.a *= fres * vFade;
          `);
        };
        return m;
      };
      const shaftSpots = [
        { x: 0, z: 0, col: th.accentA || 0x00ecff, s: isHall ? 0.7 : 1.15 },
        ...extractPoints.slice(0, compact ? 2 : 5).map(ep => ({ x: ep.x, z: ep.z, col: ep.beamCol || th.accentA || 0x2cf4ff, s: 0.92 }))
      ];
      for (const sp of shaftSpots) {
        const cone = new THREE.Mesh(shaftGeo, makeVolShaftMat(sp.col));
        cone.userData.sharedGeo = true;
        cone.position.set(sp.x, 9.0 * sp.s, sp.z);
        cone.scale.set(sp.s, sp.s, sp.s);
        cone.updateMatrix();
        cone.matrixAutoUpdate = false;
        mapGroup.add(cone);
        volumetricShafts.push(cone);
      }
    }

    scene.add(mapGroup);
    if (opaqueWalls.length || volumetricShafts.length || crates.length) {
      installWallCulling(scene, mapGroup, opaqueWalls, crates.concat(terminals), volumetricShafts, compact);
    }

    // 2D Spatial Hash Grid for O(1) local collider lookup (turns 1800m full-array scans into ~2-6 box checks!)
    const COL_CELL = 24;
    const colGrid = new Map();
    const largeColliders = [];
    for (const c of colliders.concat(overheadColliders)) {
      if ((c.maxX - c.minX) > 96 || (c.maxZ - c.minZ) > 96) {
        largeColliders.push(c);
        continue;
      }
      const minCx = Math.floor(c.minX / COL_CELL);
      const maxCx = Math.floor(c.maxX / COL_CELL);
      const minCz = Math.floor(c.minZ / COL_CELL);
      const maxCz = Math.floor(c.maxZ / COL_CELL);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = (cx + 32768) * 65536 + (cz + 32768);
          let bucket = colGrid.get(key);
          if (!bucket) {
            bucket = [];
            colGrid.set(key, bucket);
          }
          bucket.push(c);
        }
      }
    }
    let _colQueryStamp = 0;
    function queryColliders(x, z, r, out, includeOverhead = false) {
      const res = out || [];
      res.length = 0;
      _colQueryStamp = (_colQueryStamp + 1) | 0;
      if (_colQueryStamp === 0) _colQueryStamp = 1;
      for (let i = 0; i < largeColliders.length; i++) {
        const c = largeColliders[i];
        if (c.overhead && !includeOverhead) continue;
        c._qs = _colQueryStamp;
        res.push(c);
      }
      const minCx = Math.floor((x - r) / COL_CELL);
      const maxCx = Math.floor((x + r) / COL_CELL);
      const minCz = Math.floor((z - r) / COL_CELL);
      const maxCz = Math.floor((z + r) / COL_CELL);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const bucket = colGrid.get((cx + 32768) * 65536 + (cz + 32768));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const c = bucket[i];
            if (c.overhead && !includeOverhead) continue;
            if (c._qs !== _colQueryStamp) {
              c._qs = _colQueryStamp;
              res.push(c);
            }
          }
        }
      }
      return res;
    }

    return {
      group: mapGroup,
      batchedChunkCount,
      dressing,
      sunLight: dir,
      fillLight: fillDir,
      hemiLight,
      skyDome,
      baseSunIntensity,
      baseFillIntensity,
      baseHemiIntensity,
      baseHorizonColor: skyDome.userData.baseHorizonColor,
      colliders,
      queryColliders,
      wallMeshes,
      crates,
      terminals,
      extractPoints,
      hallPedestals,
      bombSites,
      portals,
      shieldGenerators,
      arenaCore,
      duelRing,
      brRing,
      mapHalfSize: mapHalf,
      mapHalfX,
      mapHalfZ,
      shapeLabel: '',
      cutouts: mapCutouts,
      outlinePoly,
      playerSpawns: activeSpec ? activeSpec.playerSpawns : null,
      poiZones,
      zones,
      callouts,
      vehicles,
      spawnVehicleAt,
      isInsidePlayable,
      getZone,
      getZoneName: (x, z) => getZone(x, z)?.name || mapCfg.name,
      addDynamicCrate(x, z, name, tier, extraItems = [], botLoadout = null) {
        const mesh = GameModels.createCrateModel(tier);
        // Make fallen enemy / player death boxes noticeably larger (1.55x) & 6x5 (30 cells)!
        const isDeathBox = !!botLoadout || name.includes('盒子') || name.includes('战利品');
        if (isDeathBox) {
          mesh.scale.setScalar(1.55);
        }
        mesh.position.set(x, 0, z);
        mapGroup.add(mesh);
        const crate = {
          id: 'dyn_' + Math.random().toString(36).slice(2, 8),
          name,
          tier,
          cols: isDeathBox ? 6 : 4,
          rows: isDeathBox ? 5 : 4,
          x,
          z,
          mesh,
          items: generateCrateItems(tier, extraItems),
          botLoadout,
          openedOnce: false
        };
        crates.push(crate);
        return crate;
      }
    };
  }

  return { build, specs: MEGA_SHAPE_SPECS };
})();
