// 进场／撤离／结算离场动画。只负责镜头、特效与字幕；战局状态由 engine.js 掌握。
// 用法：GameCinematics.begin(kind, ctx) → 每帧 update(dt)，返回 true 代表播完 → 自动清理。
window.GameCinematics = (function () {
  const CYAN = 0x2cf4ff, PINK = 0xff2a85, GOLD = 0xffc42e, RED = 0xff3855, GREEN = 0x36f6b0;
  const PI = Math.PI;
  let st = null;
  let glowTex = null;

  // ==================== 数学 ====================
  const clamp01 = v => v < 0 ? 0 : (v > 1 ? 1 : v);
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = k => k * k * k * (k * (k * 6 - 15) + 10);
  const outCubic = k => 1 - Math.pow(1 - k, 3);
  const inCubic = k => k * k * k;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // 以行者为原点的坐标：f 前、r 右、u 上
  function W(f, r, u, out = V()) {
    return out.set(st.o.x + st.F.x * f + st.R.x * r, st.o.y + u, st.o.z + st.F.z * f + st.R.z * r);
  }

  // ==================== 材质 ====================
  const VERT = 'varying vec2 vUv;varying vec3 vN;varying vec3 vE;void main(){vUv=uv;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vE=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}';

  function fxMat(fragment, uniforms, opts = {}) {
    const m = new THREE.ShaderMaterial(Object.assign({
      uniforms, vertexShader: VERT, fragmentShader: fragment,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
    }, opts));
    return m;
  }
  const U = o => {
    const u = { uT: { value: 0 }, uA: { value: 0 } };
    for (const k in o) u[k] = { value: o[k] };
    return u;
  };

  function getGlowTex() {
    if (glowTex) return glowTex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
    return glowTex;
  }

  // ==================== 特效零件 ====================
  function add(obj, parent = null) {
    obj.traverse(o => { o.frustumCulled = false; o.userData.ignoreHit = true; });
    (parent || st.fx).add(obj);
    return obj;
  }

  function glow(color, size, parent = null) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: getGlowTex(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    s.scale.setScalar(size);
    return add(s, parent);
  }

  // 能量光柱：竖向流光＋边缘亮线
  function beam(color, rTop, rBot, height, parent = null) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, height, st.low ? 20 : 36, 1, true),
      fxMat(`varying vec2 vUv;varying vec3 vN;varying vec3 vE;uniform float uT,uA;uniform vec3 uC;
        void main(){float y=vUv.y;
        float band=smoothstep(.55,1.,sin((y*9.-uT*2.4)*6.2832)*.5+.5);
        float line=smoothstep(.88,1.,abs(fract(vUv.x*18.+uT*.12)-.5)*2.);
        float edge=pow(1.-abs(dot(normalize(vN),normalize(vE))),1.6);
        float fade=smoothstep(0.,.03,y)*(1.-smoothstep(.55,1.,y));
        float a=(.16+edge*.55+band*.22+line*.5)*fade*uA;
        gl_FragColor=vec4(mix(uC,vec3(1.),line*.45+band*.2)*a,a);}`, U({ uC: new THREE.Color(color) }))
    );
    m.geometry.translate(0, height / 2, 0);
    return add(m, parent);
  }

  // 贴地冲击波：六角网格由中心向外点亮
  function groundWave(color, size, parent = null) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 2, size * 2),
      fxMat(`varying vec2 vUv;uniform float uT,uA,uR,uS,uW;uniform vec3 uC;
        float hex(vec2 p){p=abs(p);return max(dot(p,vec2(.5,.8660254)),p.x);}
        void main(){vec2 p=(vUv-.5)*2.*uS;float d=length(p);
        vec2 r=vec2(1.,1.7320508),h=r*.5,q=p*.62;vec2 a=mod(q,r)-h,b=mod(q-h,r)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;
        float e=smoothstep(.43,.5,hex(g));
        float body=smoothstep(uR-uW,uR,d)*step(d,uR);
        float rim=exp(-pow((d-uR)*1.6,2.));
        float k=(body*(.10+e*.85)+rim*1.4)*(1.-smoothstep(uS*.72,uS,d))*uA;
        gl_FragColor=vec4(mix(uC,vec3(1.),rim*.5)*k,k);}`, U({ uC: new THREE.Color(color), uR: 0, uS: size, uW: 9 }))
    );
    m.rotation.x = -PI / 2;
    m.position.y = 0.07;
    return add(m, parent);
  }

  // 天空裂隙传送门
  function portal(colorA, colorB, radius) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 64),
      fxMat(`varying vec2 vUv;uniform float uT,uA;uniform vec3 uC,uD;
        void main(){vec2 p=(vUv-.5)*2.;float r=length(p);if(r>1.)discard;float a=atan(p.y,p.x);
        float w=sin(a*4.+log(r+.03)*7.+uT*5.)*.5+.5;float w2=sin(a*9.-log(r+.03)*12.+uT*8.)*.5+.5;
        float rim=exp(-pow((r-.88)*(13.+3.*sin(a*7.+uT*6.)),2.));
        float core=exp(-r*r*14.);
        vec3 c=mix(uD,uC,w)*(.35+w2*.5)*(1.-smoothstep(.35,.95,r))+uC*rim*1.9+vec3(1.)*core*1.4;
        float al=clamp((1.-smoothstep(.6,.98,r))*.8+rim+core,0.,1.)*uA;
        gl_FragColor=vec4(c*uA,al);}`, U({ uC: new THREE.Color(colorA), uD: new THREE.Color(colorB) }),
      { blending: THREE.NormalBlending })
    );
    g.add(m);
    const ringM = new THREE.MeshBasicMaterial({ color: colorA, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const rings = [1.0, 1.1, 1.22].map((k, i) => {
      const seg3 = new THREE.Mesh(new THREE.TorusGeometry(radius * k, radius * (0.012 - i * 0.003), 6, 72, PI * (1.7 - i * 0.35)), ringM);
      g.add(seg3);
      return seg3;
    });
    g.userData.set = (open, t) => {
      g.visible = open > 0.001;
      g.scale.setScalar(Math.max(0.001, open));
      m.material.uniforms.uT.value = t;
      m.material.uniforms.uA.value = Math.min(1, open * 1.4);
      ringM.opacity = 0.85 * open;
      rings.forEach((r, i) => { r.rotation.z = t * (i % 2 ? -1.6 : 1.1) * (1 + i * 0.4); });
    };
    return add(g);
  }

  // 超空间隧道：挂在镜头上，uB=1 时完全遮住战场
  function tunnel(colorA, colorB) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 90, 48, 1, true),
      fxMat(`varying vec2 vUv;uniform float uT,uA,uB;uniform vec3 uC,uD;
        float h(float n){return fract(sin(n*127.1)*43758.5453);}
        void main(){float n=72.;float c=floor(vUv.x*n);float a=h(c),b=h(c+91.);
        float z=fract(vUv.y*(1.2+a*2.2)-uT*(1.3+b*2.4)+b);
        float s=smoothstep(.0,.04,z)*(1.-smoothstep(.04,.22+a*.4,z))*(1.-smoothstep(.08,.5,abs(fract(vUv.x*n)-.5)))*step(.3,b);
        float far=smoothstep(.45,1.,vUv.y);
        vec3 col=mix(uC,uD,step(.62,a))*s*1.7+vec3(1.)*s*s*.7+(vec3(.03,.015,.10)+mix(uD,uC,far)*far*far*1.1)*uB;
        float al=max(s,uB)*uA;gl_FragColor=vec4(col*uA,al);}`,
      U({ uC: new THREE.Color(colorA), uD: new THREE.Color(colorB), uB: 0 }),
      { side: THREE.BackSide, depthTest: false, blending: THREE.NormalBlending })
    );
    m.rotation.x = -PI / 2; // 轴线对准镜头前方
    m.position.z = -43;
    m.renderOrder = 990;
    m.frustumCulled = false;
    m.userData.ignoreHit = true;
    st.camera.add(m);
    st.camFx.push(m);
    return m;
  }

  function seeds(n) {
    const a = new Float32Array(n * 3);
    for (let i = 0; i < a.length; i++) a[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    return g;
  }
  const PT_FRAG = 'uniform vec3 uC,uD;uniform float uA;varying float vA,vM;void main(){float d=length(gl_PointCoord-.5);float a=(1.-smoothstep(.06,.5,d))*vA*uA;gl_FragColor=vec4(mix(uC,uD,vM)*a*1.5,a);}';

  // 上升粒子（循环）
  function embers(colorA, colorB, n, radius, height, parent = null) {
    const p = new THREE.Points(seeds(st.low ? n >> 1 : n), fxMat(PT_FRAG,
      U({ uC: new THREE.Color(colorA), uD: new THREE.Color(colorB), uR: radius, uH: height }), {
        vertexShader: `uniform float uT,uR,uH;varying float vA,vM;void main(){vec3 s=position;float a=s.x*6.2832+uT*(s.z-.5)*1.6;float r=uR*sqrt(s.z);
          float y=fract(s.y+uT*(.18+s.x*.4))*uH;vA=sin(y/uH*3.1416);vM=step(.6,s.x);
          vec4 mv=modelViewMatrix*vec4(cos(a)*r,y,sin(a)*r,1.);gl_PointSize=clamp((5.+s.z*9.)*14./-mv.z,1.5,26.);gl_Position=projectionMatrix*mv;}`
      }));
    return add(p, parent);
  }

  // 一次性爆散：uT 从 0 开始计
  function burst(colorA, colorB, n, speed, parent = null) {
    const p = new THREE.Points(seeds(st.low ? n >> 1 : n), fxMat(PT_FRAG,
      U({ uC: new THREE.Color(colorA), uD: new THREE.Color(colorB), uS: speed }), {
        vertexShader: `uniform float uT,uS;varying float vA,vM;void main(){vec3 s=position;float a=s.x*6.2832,e=s.y*1.25;
          float k=uS*(.35+s.z)*(1.-exp(-3.2*uT))/3.2;vec3 q=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e))*k;q.y=max(.04,q.y+.15-3.2*uT*uT);
          vA=(1.-smoothstep(.25,1.7,uT*(.8+s.z*.6)))*step(.001,uT);vM=step(.55,s.y);
          vec4 mv=modelViewMatrix*vec4(q,1.);gl_PointSize=clamp((7.+s.z*12.)*14./-mv.z,1.5,30.);gl_Position=projectionMatrix*mv;}`
      }));
    return add(p, parent);
  }

  function letterSprite(text, color) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = color; g.lineWidth = 5;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = PI / 6 + i * PI / 3;
      g[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
    }
    g.closePath();
    g.fillStyle = 'rgba(6,10,24,.8)'; g.fill();
    g.fillStyle = color + '40'; g.fill();
    g.shadowColor = color; g.shadowBlur = 12; g.stroke(); g.stroke();
    g.fillStyle = '#ffffff'; g.font = '900 74px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 64, 66);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    s.renderOrder = 900;
    s.userData.ownMap = true;
    s.scale.setScalar(4.6);
    return add(s);
  }

  // ==================== 武装运输舰 ====================
  function dropship() {
    const g = new THREE.Group(), hull = new THREE.Group();
    g.add(hull);
    const metal = new THREE.MeshStandardMaterial({ color: 0x27304a, metalness: 0.82, roughness: 0.38 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0d1220, metalness: 0.7, roughness: 0.5 });
    const plate = new THREE.MeshStandardMaterial({ color: 0x46527a, metalness: 0.78, roughness: 0.32 });
    const cy = new THREE.MeshBasicMaterial({ color: CYAN, fog: false });
    const pk = new THREE.MeshBasicMaterial({ color: PINK, fog: false });
    const glass = new THREE.MeshStandardMaterial({ color: 0x08131f, metalness: 0.95, roughness: 0.08, emissive: 0x0a5a78, emissiveIntensity: 0.9 });
    const box = (w, h, d, m, x, y, z, ry = 0, rz = 0, rx = 0) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z); b.rotation.set(rx, ry, rz); hull.add(b); return b;
    };
    const extrude = (pts, depth, m, bevel) => {
      const s = new THREE.Shape();
      pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
      geo.translate(0, 0, -depth / 2);
      const b = new THREE.Mesh(geo, m); hull.add(b); return b;
    };
    // 机身侧影沿 X 轴（机头 +X），再由外层转成 +Z 朝前
    extrude([[6.6, 0], [5.2, 0.75], [2.4, 1.45], [-4.2, 1.35], [-5.8, 0.7], [-5.4, -0.55], [3.6, -0.8], [5.8, -0.42]], 1.7, metal, 0.32);
    extrude([[5.5, 0.62], [3.1, 1.42], [2.0, 1.72], [1.2, 1.55], [2.6, 0.95]], 1.15, glass, 0.12);
    extrude([[1.8, 1.4], [-4.6, 1.42], [-5.2, 2.05], [-1.2, 2.0]], 0.7, plate, 0.1);
    box(6.4, 0.5, 0.5, plate, -0.6, -0.5, 1.35); box(6.4, 0.5, 0.5, plate, -0.6, -0.5, -1.35);
    box(5.6, 0.07, 0.06, cy, -0.4, -0.2, 1.24); box(5.6, 0.07, 0.06, cy, -0.4, -0.2, -1.24);
    box(1.9, 0.06, 0.05, pk, 4.3, 0.12, 1.02, 0.22); box(1.9, 0.06, 0.05, pk, 4.3, 0.12, -1.02, -0.22);
    box(3.4, 0.08, 1.3, dark, -1, -0.95, 0); box(2.8, 0.05, 0.12, cy, -1, -1.0, 0.45); box(2.8, 0.05, 0.12, cy, -1, -1.0, -0.45);
    const engines = [], flames = [];
    [1, -1].forEach(s => {
      const wing = new THREE.Shape();
      [[1.6, 0], [-2.6, 0], [-3.9, 4.4], [-2.5, 4.4]].forEach((p, i) => wing[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
      const wg = new THREE.Mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }), metal);
      wg.rotation.x = s * PI / 2; wg.position.set(0, 0.45, s * 1.1); hull.add(wg);
      box(3.9, 0.05, 0.07, s > 0 ? pk : cy, -1.75, 0.5, s * 3.3, s * 1.27);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.1, 0.12), plate);
      tail.position.set(-5, 2, s * 1.15); tail.rotation.set(s * 0.42, 0, 0.32); hull.add(tail);
      box(0.9, 0.07, 0.15, pk, -5.35, 2.95, s * 1.62);
      [[1.9, 2.2, 0.86], [-3.2, 5.1, 1.05]].forEach(([x, z, r]) => {
        const e = new THREE.Group();
        e.position.set(x, 0.35, s * z);
        e.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.86, 1.25, 16, 1, true), dark));
        const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 6, 20), plate); rim.rotation.x = PI / 2; rim.position.y = 0.62; e.add(rim);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.8, 0.07, 6, 20), cy); ring.rotation.x = PI / 2; ring.position.y = -0.6; e.add(ring);
        const fan = new THREE.Mesh(new THREE.BoxGeometry(r * 1.7, 0.06, 0.2), plate); fan.position.y = 0.3; e.add(fan);
        const fan2 = fan.clone(); fan2.rotation.y = PI / 2; e.add(fan2);
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, x > 0 ? 1.6 : 0.6), metal); strut.position.z = -s * (x > 0 ? 1.1 : 0.9); e.add(strut);
        hull.add(e);
        const fl = beam(CYAN, r * 0.72, r * 0.18, 4.6, e);
        fl.geometry.translate(0, -5.2, 0);
        const uv = fl.geometry.attributes.uv; // 火焰最亮处在喷口，往下渐隐
        for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - uv.getY(k));
        fl.scale.y = 0.8;
        flames.push(fl);
        const gl = glow(CYAN, r * 4.2, e); gl.position.y = -0.9; flames.push(gl);
        engines.push({ e, fan, fan2 });
      });
    });
    const mains = [0.78, -0.78].map(z => {
      const n = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.66, 1.1, 14, 1, true), dark); n.rotation.z = PI / 2; n.position.set(-6.2, 0.3, z); hull.add(n);
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 6, 20), pk); r.rotation.y = PI / 2; r.position.set(-6.75, 0.3, z); hull.add(r);
      const f = beam(PINK, 0.12, 0.56, 7, hull); f.rotation.z = PI / 2; f.position.set(-6.7, 0.3, z);
      const gl = glow(0xffa6cf, 3.2, hull); gl.position.set(-7, 0.3, z);
      return { f, gl };
    });
    const nav = [glow(RED, 1.6, hull), glow(GREEN, 1.6, hull)];
    nav[0].position.set(-3.2, 0.5, 5.7); nav[1].position.set(-3.2, 0.5, -5.7);
    const head = [0.55, -0.55].map(z => { const h = glow(0xdff8ff, 2.4, hull); h.position.set(6.5, -0.15, z); return h; });
    hull.rotation.y = -PI / 2;
    // thrust 0–1 推力；tilt 引擎后倾（0 悬停、1 巡航）
    g.userData.fly = (t, thrust, tilt, bank) => {
      g.rotateZ(bank || 0);
      engines.forEach(({ e, fan, fan2 }) => { e.rotation.z = -tilt * 1.15; fan.rotation.y = t * 26; fan2.rotation.y = t * 26 + PI / 2; });
      flames.forEach(f => {
        if (f.isSprite) f.material.opacity = 0.35 + thrust * 0.6;
        else { f.material.uniforms.uT.value = t * 2; f.material.uniforms.uA.value = 0.5 + thrust * 0.9; f.scale.y = 0.55 + thrust * 0.7 + Math.sin(t * 60) * 0.05; }
      });
      mains.forEach(({ f, gl }) => {
        f.material.uniforms.uT.value = t * 3; f.material.uniforms.uA.value = thrust * 1.8; f.scale.y = 0.25 + thrust * 1.1;
        gl.material.opacity = 0.2 + thrust * 0.8;
      });
      nav.forEach((n, i) => { n.material.opacity = ((t * 1.6 + i * 0.5) % 1) < 0.18 ? 1 : 0.08; });
      head.forEach(h => { h.material.opacity = 0.9; });
    };
    return add(g);
  }

  // ==================== 空投舱 ====================
  function dropPod() {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x39435f, metalness: 0.8, roughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x10151f, metalness: 0.7, roughness: 0.5 });
    const neon = new THREE.MeshBasicMaterial({ color: GOLD, fog: false });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.7, 0.6, 6), dark); base.position.y = 0.3; g.add(base);
    const panels = [];
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) * PI / 3;
      const hinge = new THREE.Group();
      hinge.position.set(Math.sin(a) * 1.0, 0.6, Math.cos(a) * 1.0); hinge.rotation.y = a;
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.5, 0.12), metal); p.position.y = 1.25; hinge.add(p);
      [0.75, 1.15, 1.55].forEach(y => [-1, 1].forEach(k => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.05), neon);
        bar.position.set(k * 0.15, y, 0.08); bar.rotation.z = k * 0.6; hinge.add(bar);
      }));
      g.add(hinge); panels.push(hinge);
    }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.22, 0.9, 6), dark); cap.position.y = 3.5; g.add(cap);
    const flame = beam(0xff7a28, 1.9, 0.5, 9, g); flame.rotation.x = 0; flame.position.y = -0.4;
    const hot = glow(0xffa040, 7, g); hot.position.y = -0.2;
    g.userData.set = (t, burn, open) => {
      flame.material.uniforms.uT.value = -t * 3; flame.material.uniforms.uA.value = burn * 1.5;
      hot.material.opacity = burn;
      panels.forEach((h, i) => {
        const a = (i + 0.5) * PI / 3, out = open * (7 + (i % 3) * 2);
        h.position.set(Math.sin(a) * (1 + out), 0.6 + Math.sin(open * PI) * (2.4 + (i % 2)), Math.cos(a) * (1 + out));
        h.rotation.x = open * (4.6 + (i % 2)); h.visible = open < 0.98;
      });
      cap.position.y = 3.5 + open * 14; cap.rotation.y = open * 5; cap.visible = open < 0.9;
    };
    return add(g);
  }

  // ==================== 字幕层 ====================
  const GLYPH = '▚▞▙▟░▒<>/\\=+*#01';
  function overlay() {
    let el = document.getElementById('cine-overlay');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'cine-overlay';
    el.innerHTML = `<div class="cine-bar top"></div><div class="cine-bar bottom"></div><div class="cine-scan"></div>
      <div class="cine-frame"><i></i><i></i><i></i><i></i></div>
      <div class="cine-cap"><span class="cine-tag"></span><b class="cine-title"></b><span class="cine-sub"></span></div>
      <button type="button" class="cine-skip"></button><div class="cine-crt"></div><div class="cine-flash"></div>`;
    document.getElementById('hud-screen').appendChild(el);
    el.querySelector('.cine-skip').addEventListener('click', e => { e.stopPropagation(); skip(); });
    return el;
  }

  function caption(c) {
    const box = st.el.querySelector('.cine-cap');
    box.classList.remove('in');
    void box.offsetWidth;
    box.classList.add('in');
    st.capT = 0;
    st.cap = c;
    st.el.querySelector('.cine-tag').textContent = c.tag || '';
    st.el.querySelector('.cine-sub').textContent = c.sub || '';
  }

  // 标题逐字解码
  function tickCaption(dt) {
    if (!st.cap || st.capDone === st.cap) return;
    st.capT += dt;
    const full = String(st.cap.title || ''), n = Math.floor(st.capT / 0.055);
    let s = '';
    for (let i = 0; i < full.length; i++) s += i < n - 2 ? full[i] : (i < n + 3 ? GLYPH[(Math.random() * GLYPH.length) | 0] : '');
    if (n - 2 >= full.length) { s = full; st.capDone = st.cap; }
    const b = st.el.querySelector('.cine-title');
    b.textContent = s;
    b.setAttribute('data-t', s);
  }

  function flash(color = '#dffcff', peak = 0.9, fade = 0.32) {
    st.flash = { color, a: peak, fade };
  }

  function sound(layers) {
    const a = window.GameAudio;
    if (a && a.playLayers) { try { a.playLayers(layers); } catch (_) {} }
  }
  const SFX = {
    fly: [['noise', 1.4, 320, 0.26, 'lowpass', 0, 0.7], ['tone', 62, 96, 1.6, 'triangle', 0.2, 0], ['tone', 180, 90, 1.7, 'sine', 0.1, 0.1]],
    beam: [['tone', 210, 640, 0.9, 'triangle', 0.12, 0], ['noise', 0.8, 1500, 0.08, 'bandpass', 0, 1.6]],
    slam: [['punch', 120, 28, 0.55, 0.5, 0], ['noise', 0.6, 420, 0.36, 'lowpass', 0, 0.8], ['tone', 92, 40, 0.7, 'triangle', 0.2, 0.02]],
    cut: [['noise', 0.12, 2200, 0.16, 'bandpass', 0, 1.8], ['tone', 880, 320, 0.12, 'triangle', 0.09, 0]],
    boot: [['tone', 520, 980, 0.12, 'triangle', 0.1, 0], ['tone', 780, 1320, 0.16, 'sine', 0.09, 0.09]],
    warp: [['punch', 90, 34, 0.9, 0.38, 0], ['tone', 140, 900, 1.3, 'triangle', 0.15, 0], ['noise', 1.3, 760, 0.22, 'lowpass', 0, 0.7]],
    win: [['punch', 135, 48, 0.24, 0.3, 0], ['tone', 392, 494, 0.24, 'triangle', 0.16, 0], ['tone', 494, 587, 0.24, 'triangle', 0.16, 0.18], ['tone', 587, 784, 0.7, 'sine', 0.2, 0.36]],
    lost: [['tone', 420, 60, 1.1, 'triangle', 0.18, 0], ['noise', 0.5, 900, 0.16, 'bandpass', 0, 1.2], ['punch', 90, 30, 0.6, 0.32, 0.1]]
  };

  // ==================== 镜头 ====================
  const _look = V();
  function cam(pos, look, fov = 60, roll = 0) {
    st.camera.position.copy(pos);
    st.camera.up.set(0, 1, 0);
    st.camera.lookAt(look);
    if (roll) st.camera.rotateZ(roll);
    if (st.shake > 0.001) {
      st.camera.position.x += (Math.random() - 0.5) * st.shake;
      st.camera.position.y += (Math.random() - 0.5) * st.shake;
      st.camera.rotateZ((Math.random() - 0.5) * st.shake * 0.06);
    }
    // 手机横屏高度小，焦段放宽一点避免人物被裁
    if (Math.abs(st.camera.fov - fov) > 0.01) { st.camera.fov = fov; st.camera.updateProjectionMatrix(); }
    _look.copy(look);
  }

  // 低空镜头遇墙收近，避免穿进建筑
  function clip(anchor, desired) {
    return st.ctx.clip ? st.ctx.clip(anchor, desired) : desired;
  }

  function finalCam() {
    const eye = W(0, 0, st.eyeH);
    const pos = st.ctx.thirdPerson ? clip(eye, W(-2.35, 0.48, st.eyeH + 0.24)) : eye;
    return { pos, look: pos.clone().addScaledVector(st.F, 12) };
  }

  // 绕行者环拍 a0→a1（角度 0 为正前方，180 为背后），随后俯冲回玩家视角
  // lift：绕到侧面时升高多少，从队友头顶越过去而不是贴着后脑勺
  function orbit(t, t0, t1, a0, a1, r0, r1, u0, u1, fov, lift = 0) {
    const k = smooth(seg(t, t0, t1));
    const a = mix(a0, a1, k) * PI / 180 * st.side, r = mix(r0, r1, k);
    const chest = W(0, 0, 1.25);
    const pos = clip(chest, W(Math.cos(a) * r, Math.sin(a) * r, mix(u0, u1, k) + Math.sin(k * PI) * lift));
    cam(pos, W(0, 0, mix(1.2, 1.4, k)), fov);
    return pos;
  }
  function dive(t, t0, t1, a, r, u, fov) {
    const k = inCubic(seg(t, t0, t1)), rad = a * PI / 180 * st.side, end = finalCam();
    const from = clip(W(0, 0, 1.25), W(Math.cos(rad) * r, Math.sin(rad) * r, u));
    cam(from.lerp(end.pos, k), W(0, 0, 1.4).lerp(end.look, smooth(seg(t, t0, t0 + (t1 - t0) * 0.75))), mix(fov, 75, k));
  }

  function clearerSide() {
    const chest = W(0, 0, 1.25), d = s => clip(chest, W(1.5, 3.2 * s, 1.1)).distanceTo(chest) + clip(chest, W(-1.5, 2.6 * s, 1.6)).distanceTo(chest);
    return d(1) >= d(-1) ? 1 : -1;
  }

  // ==================== 行者与小队 ====================
  function hero(show, f = 0, r = 0, u = 0, turn = 0) {
    const m = st.ctx.hero && st.ctx.hero();
    if (!m) return;
    W(f, r, u, m.position);
    m.rotation.y = st.yaw + PI + turn;
    const near = st.camera.position.distanceTo(W(f, r, u + 1.55)) < 0.85;
    m.visible = show && !near;
    if (m.visible) st.ctx.animate(m, st.dt);
  }

  // 暂借队员站位拍特写，结束时原样归还
  function borrow(list) {
    return list.map(b => {
      const rec = { b, pos: b.mesh.position.clone(), rot: b.mesh.rotation.y, vis: b.mesh.visible };
      st.borrowed.push(rec);
      return rec;
    });
  }
  function place(rec, pos, rotY, show) {
    const m = rec.b.mesh;
    m.position.copy(pos);
    m.rotation.y = rotY;
    m.visible = show;
    if (!show) return;
    hide(m.getObjectByName('hpBarBg')); hide(m.getObjectByName('hpBarFill'));
    if (!rec.b.human) m.children.forEach(c => { if (c.isSprite) hide(c); }); // 人机不挂名牌，真人保留
    st.ctx.animate(m, st.dt);
  }
  // 镜头几乎贴上别人时先把那个人藏起来，下一帧再重新判断
  function showNear() {
    st.near.forEach(b => { if (b.mesh && b.alive) b.mesh.visible = true; });
    st.near.length = 0;
  }
  function hideNear() {
    const c = st.camera.position;
    st.ctx.bots.forEach(b => {
      const m = b.mesh;
      if (!m || !m.visible) return;
      const dx = m.position.x - c.x, dz = m.position.z - c.z, up = c.y - m.position.y;
      if (up < -0.3 || up > 2.4 || dx * dx + dz * dz > 1.7) return;
      m.visible = false;
      st.near.push(b);
    });
  }
  function uncull() {
    st.culled.forEach(o => { o.frustumCulled = true; });
    st.culled.length = 0;
  }
  function hide(o) {
    if (!o || !o.visible) return;
    o.visible = false;
    st.hidden.push(o);
  }
  const slotOf = i => (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 1); // 1,-1,2,-2

  function shock(pos, color, size, at) {
    const w = groundWave(color, size), g = glow(color, size * 0.7), b = burst(color, 0xffffff, 160, 11);
    w.position.set(pos.x, st.o.y + 0.07, pos.z); g.position.set(pos.x, st.o.y + 0.8, pos.z); b.position.set(pos.x, st.o.y, pos.z);
    st.tick.push(t => {
      const e = t - at;
      w.visible = b.visible = g.visible = e > 0 && e < 1.7;
      if (!w.visible) return;
      w.material.uniforms.uR.value = outCubic(clamp01(e / 1.3)) * size;
      w.material.uniforms.uA.value = 1 - clamp01(e / 1.5);
      b.material.uniforms.uT.value = e; b.material.uniforms.uA.value = 1;
      g.material.opacity = Math.max(0, 1 - e * 3.5);
    });
    st.cues.push({ at, fn: () => { st.shake = 0.42; sound(SFX.slam); } });
  }

  // 折跃光柱：先亮成实心，再散去露出人物
  function warpIn(posFn, color, at) {
    const b = beam(color, 0.75, 0.75, 9), core = beam(0xffffff, 0.42, 0.5, 5), w = groundWave(color, 3.2);
    w.material.uniforms.uW.value = 2;
    st.tick.push(t => {
      const e = t - at, on = e > -0.12 && e < 1.1;
      b.visible = core.visible = w.visible = on;
      if (!on) return;
      const p = posFn();
      [b, core].forEach(m => m.position.copy(p));
      w.position.set(p.x, p.y + 0.06, p.z);
      const a = Math.min(clamp01((e + 0.12) / 0.12), 1 - clamp01((e - 0.12) / 0.8));
      b.material.uniforms.uT.value = t; core.material.uniforms.uT.value = t * 2;
      b.material.uniforms.uA.value = a * 1.4;
      core.material.uniforms.uA.value = e < 0.35 ? 2.6 * (1 - clamp01(e / 0.35)) : 0;
      w.material.uniforms.uR.value = clamp01(e / 0.6) * 3.2; w.material.uniforms.uA.value = 1 - clamp01(e / 0.9);
    });
    st.cues.push({ at: Math.max(0, at - 0.05), fn: () => sound(SFX.cut) });
    return t => t > at + 0.04;
  }

  // ==================== 进场：断层突袭 ====================
  function introRaid(i) {
    const ship = dropship(), bm = beam(CYAN, 1.3, 1.9, 23), em = embers(CYAN, 0xffffff, 150, 1.7, 20);
    const H = 24, from = W(175, -46, 66), mid = W(0, 0, H), prev = V();
    bm.position.copy(W(0, 0, 0)); em.position.copy(bm.position);
    shock(st.o, CYAN, 20, 3.4);
    landSquad(3.85);
    st.cues.push(
      { at: 0, fn: () => { sound(SFX.fly); caption({ tag: '断层突袭 · 空降突入', title: i.map, sub: i.line }); } },
      { at: 2.15, fn: () => { flash('#bff8ff', 0.55, 0.25); sound(SFX.beam); } },
      { at: 3.7, fn: () => sound(SFX.fly) },
      { at: 5.0, fn: () => sound(SFX.boot) }
    );
    st.dur = 5.6;
    st.upd = t => {
      const k = outCubic(seg(t, 0, 2.25)), out = inCubic(seg(t, 3.6, 5.6));
      const p = from.clone().lerp(mid, k); p.y += Math.sin(k * PI) * 5 + Math.sin(t * 2.2) * 0.12;
      p.addScaledVector(st.F, -out * 150); p.y += out * 40;
      ship.position.copy(p);
      prev.copy(p).addScaledVector(st.F, -20); prev.y -= (1 - k) * 2.2 - k * 0.6; prev.addScaledVector(st.R, (1 - k) * 5);
      ship.lookAt(prev);
      ship.userData.fly(t, 0.35 + (1 - k) * 0.65 + out, Math.max(1 - k, out * 1.5), Math.sin(k * PI) * 0.42);
      const on = Math.min(seg(t, 2.1, 2.3), 1 - seg(t, 3.5, 3.95));
      bm.visible = em.visible = on > 0;
      bm.material.uniforms.uT.value = -t; bm.material.uniforms.uA.value = on;
      em.material.uniforms.uT.value = t; em.material.uniforms.uA.value = on;
      const drop = (1 - smooth(seg(t, 2.25, 3.4))) * 20;
      if (t < 2.2) {
        const c = smooth(seg(t, 0, 2.2));
        cam(W(66, -30, 40).lerp(W(17, 9, 17), c), p, mix(46, 64, c), mix(-0.12, 0.05, c));
        hero(false);
      } else if (t < 3.4) {
        const c = seg(t, 2.2, 3.4);
        cam(clip(W(0, 0, 1.25), W(5.4, 2.6 * st.side, 0.55)), W(0, 0, 1.3 + drop).lerp(p, 0.28 * (1 - c)), mix(70, 58, c), 0.04);
        hero(true, 0, 0, drop, (1 - c) * 1.6);
      } else if (t < 5.05) { orbit(t, 3.4, 5.05, 24, 172, 3.5, 2.6, 0.75, 2.0, 54); hero(true); }
      else { dive(t, 5.05, 5.55, 172, 2.6, 2.0, 54); hero(true); }
    };
  }

  // ==================== 进场：星蚀猎场 ====================
  function introBr(i) {
    const H = st.low ? 190 : 250;
    const tn = tunnel(CYAN, PINK), pod = dropPod(), gate = portal(CYAN, 0x7a2cff, 34);
    gate.position.copy(W(0, 0, H + 16)); gate.rotation.x = -PI / 2;
    shock(st.o, 0xff8a3c, 28, 4.0);
    landSquad(5.0);
    const dust = embers(0xff9a4a, GOLD, 130, 6, 7); dust.position.copy(st.o);
    // 其他参赛者的空投轨迹
    const trails = [];
    for (let n = st.low ? 9 : 18, k = 0; k < n; k++) {
      const a = k / n * PI * 2 + Math.random() * 0.4, d = 45 + Math.random() * (st.low ? 110 : 230);
      const b = beam(k % 3 ? CYAN : PINK, 2.6, 0.5, 52), g = glow(k % 3 ? 0xbff8ff : 0xffb0d0, 15);
      trails.push({ b, g, x: st.o.x + Math.cos(a) * d, z: st.o.z + Math.sin(a) * d, at: 0.7 + Math.random() * 2.2, v: 1.7 + Math.random() * 0.7 });
    }
    st.cues.push(
      { at: 0, fn: () => { sound(SFX.warp); caption({ tag: '星蚀猎场 · 轨道空投', title: i.map, sub: i.line }); } },
      { at: 1.15, fn: () => { flash('#d8f4ff', 0.95, 0.4); sound(SFX.fly); } },
      { at: 2.6, fn: () => sound(SFX.fly) },
      { at: 3.45, fn: () => { flash('#ffd9b0', 0.5, 0.2); sound(SFX.cut); } },
      { at: 4.4, fn: () => { st.shake = 0.2; flash('#ffe2b8', 0.75, 0.3); sound(SFX.slam); } },
      { at: 5.6, fn: () => sound(SFX.boot) }
    );
    st.dur = 6.1;
    st.upd = t => {
      const fall = seg(t, 1.15, 3.45), land = seg(t, 3.45, 4.0), open = outCubic(seg(t, 4.4, 4.85));
      const y = t < 3.45 ? mix(H - 12, 46, Math.pow(fall, 1.35)) : mix(95, 0, Math.pow(land, 1.5));
      pod.position.copy(W(0, 0, y)); pod.rotation.y = t < 4 ? t * 0.8 : 3.2;
      pod.visible = t > 1.1 && t < 4.95;
      pod.userData.set(t, 1 - seg(t, 3.98, 4.2), open);
      const sink = seg(t, 4.4, 4.8); if (sink) pod.position.y -= smooth(sink) * 0.75;
      gate.userData.set(1 - seg(t, 1.9, 2.6), t);
      tn.visible = t < 3.5;
      tn.material.uniforms.uT.value = t * (t < 1.2 ? 1.5 : 1.1);
      tn.material.uniforms.uB.value = 1 - seg(t, 1.05, 1.25);
      tn.material.uniforms.uA.value = t < 1.2 ? 1 : 0.5 * (1 - seg(t, 3.0, 3.45));
      trails.forEach(r => {
        const e = (t - r.at) / r.v, on = e > 0 && e < 1.25, ty = mix(H + 30, st.o.y, clamp01(e));
        r.b.visible = r.g.visible = on;
        if (!on) return;
        r.b.position.set(r.x, ty, r.z); r.g.position.set(r.x, ty + 0.8, r.z);
        r.b.material.uniforms.uT.value = -t * 2; r.b.material.uniforms.uA.value = 2.6 * (1 - seg(e, 1, 1.2));
        r.g.material.opacity = 1 - seg(e, 1.05, 1.25); r.g.scale.setScalar(e > 1 ? 15 + (e - 1) * 110 : 15);
      });
      dust.visible = t > 4 && t < 5.9;
      dust.material.uniforms.uT.value = t; dust.material.uniforms.uA.value = 0.8 * (1 - seg(t, 5.0, 5.9));
      if (t < 3.45) {
        const c = smooth(fall);
        cam(W(mix(-7, -11, c), mix(3, 7, c) * st.side, y + mix(13, 9, c)), W(mix(4, 20, c), 0, y - mix(16, 8, c)), mix(92, 78, c), Math.sin(t * 1.4) * 0.14);
        hero(false);
      } else if (t < 4.4) {
        cam(clip(W(0, 0, 1.25), W(mix(13, 9, land), 5 * st.side, 0.7)), W(0, 0, mix(9, 1.9, smooth(seg(t, 3.6, 4.05)))), mix(84, 58, land), -0.05);
        hero(false);
      } else if (t < 5.6) { orbit(t, 4.4, 5.6, 26, 168, 5.6, 3.2, 0.9, 2.0, 56); hero(t > 4.42); }
      else { dive(t, 5.6, 6.05, 168, 3.2, 2.0, 56); hero(true); }
    };
  }

  // ==================== 进场：星核爆破 ====================
  // 正上方有没有顶棚（室内包点），有就回传棚高
  function roofOver(x, z) {
    const solid = [];
    st.scene.traverseVisible(o => { if (o.isMesh && !o.isSkinnedMesh && o.material && !o.material.transparent) solid.push(o); });
    const hit = new THREE.Raycaster(V(x, 40, z), V(0, -1, 0)).intersectObjects(solid, false)[0];
    return hit && hit.point.y > 3 && hit.point.y < 14 ? hit.point.y : 0;
  }
  // 室内包点的低空镜头：找一段 45 度、离墙最远的弧线绕着拍
  function lowArc(s) {
    const far = n => {
      const a = n * PI / 8, from = V(s.x, 1.7, s.z);
      return clip(from, V(s.x + Math.cos(a) * 14, 2.4, s.z + Math.sin(a) * 14)).distanceTo(from);
    };
    const d = Array.from({ length: 16 }, (_, n) => far(n));
    let best = 0, top = -1;
    d.forEach((v, n) => { const m = Math.min(v, d[(n + 1) % 16], d[(n + 2) % 16]); if (m > top) { top = m; best = n; } });
    return { a: best * PI / 8, r: Math.max(5, Math.min(13, top - 0.5)) };
  }

  function introBomb(i) {
    const sites = (st.ctx.map && st.ctx.map.bombSites || []).slice(0, 2);
    const plates = []; // 场上原有的包点牌，侦察镜头里先收起，免得和全息字母叠在一起
    st.scene.traverseVisible(o => { if (o.isSprite && sites.some(s => Math.hypot(o.position.x - s.x, o.position.z - s.z) < 0.5)) plates.push(o); });
    st.hidden.push(...plates);
    const marks = sites.map((s, k) => {
      const c = k ? 0xffc42e : 0xff6b35, b = beam(c, 2.4, 3.4, 26), l = letterSprite(s.id, k ? '#ffc42e' : '#ff7a45'), w = groundWave(c, 22), e = embers(c, 0xffffff, 90, 4, 12);
      [b, w, e].forEach(m => m.position.set(s.x, m === w ? 0.08 : 0.02, s.z));
      const roof = roofOver(s.x, s.z);
      l.position.set(s.x, roof ? roof - 2.1 : 9.5, s.z);
      if (roof) l.scale.setScalar(3.2);
      return { s, b, l, w, e, t0: k * 1.55, arc: roof ? lowArc(s) : null };
    });
    const squad = borrow(st.ctx.bots.filter(b => b.alive && b.mesh && b.team === 'ally').slice(0, 4));
    const T = marks.length === 2 ? 3.1 : 0;
    const posAt = n => W(-0.5 * Math.abs(slotOf(n)), slotOf(n) * 1.3, 0);
    const shown = squad.map((_, n) => warpIn(() => posAt(n), CYAN, T + 0.25 + n * 0.16));
    const heroIn = warpIn(() => W(0, 0, 0), GOLD, T + 0.1);
    if (T) st.cues.push(
      { at: 0, fn: () => { sound(SFX.beam); caption({ tag: '星核爆破 · 全息侦察', title: '目标 ' + sites[0].id, sub: i.line }); } },
      { at: 1.5, fn: () => { flash('#ffd9a8', 0.6, 0.22); sound(SFX.cut); caption({ tag: '星核爆破 · 全息侦察', title: '目标 ' + sites[1].id, sub: i.line }); } }
    );
    st.cues.push(
      { at: T, fn: () => { flash('#dffcff', 0.7, 0.28); sound(SFX.warp); caption({ tag: '攻方小队', title: i.map, sub: i.squad }); } },
      { at: T + 2.0, fn: () => sound(SFX.boot) }
    );
    st.dur = T + 2.7;
    st.upd = t => {
      marks.forEach(m => {
        const e = t - m.t0, on = e > -0.05 && e < 1.7;
        m.b.visible = m.l.visible = m.w.visible = m.e.visible = on;
        if (!on) return;
        const a = clamp01(e / 0.35);
        m.b.material.uniforms.uT.value = t; m.b.material.uniforms.uA.value = a;
        m.e.material.uniforms.uT.value = t; m.e.material.uniforms.uA.value = a;
        m.w.material.uniforms.uR.value = clamp01(e / 1.4) * 22; m.w.material.uniforms.uA.value = 1 - clamp01(e / 1.65);
        m.l.material.opacity = a * (((e * 14) | 0) % 5 === 0 && e < 0.5 ? 0.3 : 1);
      });
      plates.forEach(o => { o.visible = t >= T; });
      if (t < T) {
        const m = marks[t < 1.5 ? 0 : 1], k = smooth(seg(t, m.t0, m.t0 + 1.6)), s = t < 1.5 ? -1 : 1;
        if (m.arc) {
          const a = m.arc.a + (s < 0 ? k : 1 - k) * PI / 4, r = m.arc.r * mix(1, 0.72, k);
          cam(V(m.s.x + Math.cos(a) * r, mix(4.4, 1.5, k), m.s.z + Math.sin(a) * r), V(m.s.x, mix(1.6, 2.7, k), m.s.z), mix(76, 62, k), s * mix(0.14, -0.03, k));
        } else cam(V(m.s.x + s * mix(22, -7, k), mix(24, 13, k), m.s.z + mix(16, 23, k)), V(m.s.x, mix(3, 8, k), m.s.z), mix(74, 54, k), s * mix(0.16, -0.03, k));
        hero(false); squad.forEach(r => { r.b.mesh.visible = false; });
        return;
      }
      const e = t - T;
      squad.forEach((r, n) => place(r, posAt(n), st.yaw + PI, shown[n](t) && e < 2.3));
      if (e < 1.35) {
        const k = smooth(seg(e, 0, 1.35));
        cam(clip(W(0, 0, 1.25), W(mix(5.6, 4.3, k), mix(-2.6, 1.7, k) * st.side, mix(0.7, 1.15, k))), W(0, mix(-0.4, 0.2, k) * st.side, 1.2), mix(66, 56, k), mix(-0.05, 0, k));
      } else if (e < 2.2) orbit(e, 1.35, 2.2, 21.5, 170, 4.6, 2.7, 1.15, 2.1, 56, 1.5);
      else dive(e, 2.2, 2.65, 170, 2.7, 2.1, 56);
      hero(heroIn(t));
    };
  }

  // ==================== 进场：星穹演武 ====================
  // 敌方亮相点：从对面阵地附近挑一处，让每个人和镜头之间都没有遮挡
  function openSpot(points, n) {
    const mean = V();
    points.forEach(p => mean.add(p));
    if (points.length) mean.divideScalar(points.length);
    mean.y = st.o.y;
    if (!n) return mean;
    const list = [mean];
    [0, -6, 6, -12, 12, -18, 18].forEach(r => [134, 126, 142, 118, 110].forEach(f => {
      const p = W(f, r, 0); p.x -= st.o.x; list.push(p);
    }));
    const open = (a, b) => clip(a, b.clone()).distanceTo(a) > a.distanceTo(b) - 0.3 ? 1 : 0;
    let best = mean, top = -1;
    for (const c of list) {
      const at = (f, r, u) => c.clone().addScaledVector(st.F, f).addScaledVector(st.R, r).setY(st.o.y + u);
      const cams = [at(-10, 3.4, 2.4), at(-5.5, -0.2, 1.1)], mid = at(0, 0, 1.3);
      let s = 0;
      for (let k = 0; k < n; k++) {
        const p = at(0, (k - (n - 1) / 2) * 1.5, 1.3);
        s += open(mid, p) + open(p, cams[0]) + open(p, cams[1]);
      }
      if (s > top) { top = s; best = c; }
      if (top === n * 3) break;
    }
    return best;
  }

  // 队友在主角落地后才折跃进场，就站在自己真正的出生位置，动画结束时不会瞬移
  function landSquad(at) {
    borrow(st.ctx.bots.filter(b => b.alive && b.mesh && b.team === 'ally').slice(0, 3)).forEach((r, n) => {
      const on = warpIn(() => r.pos, CYAN, at + n * 0.14);
      st.tick.push(t => place(r, r.pos, r.rot, on(t)));
    });
  }

  function introArena(i) {
    const all = st.ctx.bots.filter(b => b.alive && b.mesh);
    const allies = borrow(all.filter(b => b.team === 'ally').slice(0, 3)), foes = borrow(all.filter(b => b.team === 'enemy').slice(0, 4));
    const posAt = n => W(-0.35 * Math.abs(slotOf(n)), slotOf(n) * 1.35, 0);
    const heroIn = warpIn(() => W(0, 0, 0), CYAN, 0.75);
    const shown = allies.map((_, n) => warpIn(() => posAt(n), CYAN, [1.15, 0.35, 1.5][n]));
    const E = openSpot(foes.map(r => r.pos), foes.length);
    const T = foes.length ? 2.35 : 0, D = T ? 3.75 : 2.35;
    const foeAt = n => E.clone().addScaledVector(st.R, (n - (foes.length - 1) / 2) * 1.5);
    const foeIn = foes.map((_, n) => warpIn(() => foeAt(n), RED, T + 0.12 + n * 0.12));
    const lights = [-1, 1].map(s => { const b = beam(PINK, 0.5, 0.9, 34); b.position.copy(W(-3.5, s * 5.5, 0)); return b; });
    st.cues.push({ at: 0, fn: () => { sound(SFX.warp); caption({ tag: '星穹演武 · 我方小队', title: i.map, sub: i.squad }); } });
    if (T) st.cues.push({ at: T, fn: () => { flash('#ffb3c0', 0.8, 0.26); sound(SFX.slam); st.shake = 0.18; st.el.classList.add('foe'); caption({ tag: '敌方小队', title: '击溃他们', sub: i.line }); } });
    st.cues.push({ at: D, fn: () => { flash('#dffcff', 0.8, 0.28); st.el.classList.remove('foe'); sound(SFX.beam); if (T) caption({ tag: '星穹演武', title: '开战', sub: i.line }); } }, { at: D + 1.3, fn: () => sound(SFX.boot) });
    st.dur = D + 1.75;
    st.upd = t => {
      allies.forEach((r, n) => place(r, posAt(n), st.yaw + PI, shown[n](t) && t < D + 1.2));
      foes.forEach((r, n) => place(r, foeAt(n), st.yaw, T > 0 && foeIn[n](t) && t < D));
      lights.forEach((b, n) => { b.visible = t < D + 1; b.material.uniforms.uT.value = t; b.material.uniforms.uA.value = 0.7; b.rotation.z = Math.sin(t * 1.1 + n * PI) * 0.2; });
      if (T && t >= T && t < D) {
        const k = outCubic(seg(t, T, D)), chest = E.clone().setY(st.o.y + 1.3);
        cam(clip(chest, E.clone().addScaledVector(st.F, -mix(10, 4.6, k)).addScaledVector(st.R, mix(3.4, -0.8, k)).setY(st.o.y + mix(2.4, 0.85, k))), chest, mix(78, 58, k), mix(0.14, -0.04, k));
        hero(false);
        return;
      }
      if (t < D) {
        const k = smooth(seg(t, 0, 2.35));
        cam(clip(W(0, 0, 1.25), W(mix(2.7, 4.6, k), mix(-3.0, 1.0, k) * st.side, mix(0.8, 1.05, k))), W(0, mix(-1.5, 0, k) * st.side, mix(1.35, 1.15, k)), mix(50, 60, k), mix(0.07, 0, k));
        hero(heroIn(t));
      } else {
        const e = t - D;
        if (e < 1.25) orbit(e, 0, 1.25, 30, 172, 4.9, 3.3, 0.9, 2.05, 54, 1.3); else dive(e, 1.25, 1.7, 172, 3.3, 2.05, 54);
        hero(true);
      }
    };
  }

  // ==================== 撤离：运输舰接应 → 冲入裂隙 ====================
  function outroExtract(i) {
    const c0 = st.camera.position.clone(), q0 = st.camera.quaternion.clone(), f0 = st.camera.fov, qa = new THREE.Quaternion();
    const ship = dropship(), bm = beam(CYAN, 1.4, 2.1, 25), core = beam(0xe6ffff, 0.4, 0.7, 25), em = embers(CYAN, GREEN, 190, 2.1, 22);
    const wave = groundWave(CYAN, 16), gate = portal(CYAN, PINK, 30), tn = tunnel(CYAN, PINK);
    [bm, core, em].forEach(m => m.position.copy(st.o)); wave.position.set(st.o.x, st.o.y + 0.07, st.o.z);
    (st.ctx.map && st.ctx.map.extractPoints || []).forEach(e => { hide(e.beam); hide(e.ring); });
    const rings = [CYAN, GREEN, GOLD].map((c, n) => add(new THREE.Mesh(new THREE.TorusGeometry(2.4 + n * 0.45, 0.05, 6, 48, PI * 1.6),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))));
    const H = 25, dock = W(0, 0, H), far = W(st.low ? 150 : 190, 0, st.low ? 70 : 84);
    gate.position.copy(far); gate.lookAt(dock);
    st.cues.push(
      { at: 0, fn: () => { sound(SFX.beam); caption({ tag: '跃迁撤离', title: '正在脱离断层', sub: i.line }); } },
      { at: 0.5, fn: () => sound(SFX.fly) }, { at: 1.25, fn: () => sound(SFX.beam) },
      { at: 2.6, fn: () => { st.shake = 0.3; flash('#bff8ff', 0.6, 0.28); sound(SFX.warp); } },
      { at: 3.75, fn: () => { flash('#ffffff', 1, 0.22); sound(SFX.slam); } }
    );
    st.dur = 4.9;
    st.upd = t => {
      const go = seg(t, 2.6, 3.8), g3 = inCubic(go), lift = inCubic(seg(t, 1.0, 2.6)) * (H - 3), on = Math.min(seg(t, 0.05, 0.35), 1 - seg(t, 2.55, 2.75));
      const p = dock.clone().lerp(far, g3); p.y += (1 - outCubic(seg(t, 0, 0.9))) * 30 + Math.sin(t * 2) * 0.1;
      ship.position.copy(p); ship.lookAt(far.clone().setY(mix(p.y, far.y, smooth(seg(t, 2.2, 3)))));
      ship.userData.fly(t, 0.4 + go, smooth(seg(t, 2.4, 3)), Math.sin(go * PI) * 0.35);
      ship.visible = t < 3.8;
      [bm, core, em].forEach((m, n) => { m.visible = on > 0; m.material.uniforms.uT.value = t * (n === 2 ? 1.8 : 1); m.material.uniforms.uA.value = on * (n === 1 ? 0.8 : 1); });
      const pulse = (t * 0.9) % 1;
      wave.visible = on > 0; wave.material.uniforms.uR.value = (1 - pulse) * 15; wave.material.uniforms.uW.value = 0.01; wave.material.uniforms.uA.value = on * pulse;
      rings.forEach((r, n) => { r.visible = on > 0; r.position.copy(W(0, 0, 0.5 + n * 0.75 + lift)); r.rotation.set(PI / 2 + Math.sin(t * 3 + n) * 0.22, 0, t * (3 + n * 2)); r.scale.setScalar(mix(1.7, 0.7, seg(t, 0, 2.2))); r.material.opacity = 0.9 * on; });
      gate.userData.set(outCubic(seg(t, 1.5, 2.6)), t);
      tn.visible = t > 2.7;
      tn.material.uniforms.uT.value = t * 1.6; tn.material.uniforms.uB.value = seg(t, 3.72, 3.8); tn.material.uniforms.uA.value = t < 3.75 ? go * 0.7 : 1;
      if (t < 0.6) {
        // 从玩家视角抽离，转到正面
        const k = smooth(seg(t, 0, 0.6)), a = mix(180, 30, k) * PI / 180 * st.side, r = mix(0.2, 4.2, k);
        cam(clip(W(0, 0, 1.4), W(Math.cos(a) * r, Math.sin(a) * r, mix(st.eyeH, 0.9, k))), W(0, 0, 1.3), mix(f0, 60, k));
        qa.copy(st.camera.quaternion);
        const h = smooth(seg(t, 0, 0.4)); st.camera.position.lerpVectors(c0, st.camera.position, h); st.camera.quaternion.copy(q0).slerp(qa, h);
      } else if (t < 2.6) {
        const k = smooth(seg(t, 0.6, 2.6)), a = mix(30, -48, k) * PI / 180 * st.side, r = mix(4.2, 7.4, k);
        cam(clip(W(0, 0, 1.3), W(Math.cos(a) * r, Math.sin(a) * r, mix(0.9, 0.5, k))), W(0, 0, 1.3 + lift * 0.94), mix(60, 72, k), mix(0, -0.06, k));
      } else {
        const back = far.clone().sub(dock).normalize();
        cam(p.clone().addScaledVector(back, -mix(17, 12, go)).addScaledVector(st.R, mix(5, 0, go)).add(V(0, mix(4.5, 1.6, go), 0)), p.clone().addScaledVector(back, 14), mix(66, 112, inCubic(go)), Math.sin(go * PI) * 0.16);
      }
      hero(t > 0.12 && t < 2.55, 0, 0, lift, lift * 0.09);
      if (t > 4.55) st.flash = { color: '#dffcff', a: seg(t, 4.55, 4.85), fade: 9 };
    };
  }

  // ==================== 离场：胜利 ====================
  function outroWin(i) {
    const br = st.mode === 'br', c1 = br ? GOLD : CYAN;
    const squad = borrow(st.ctx.bots.filter(b => b.alive && b.mesh && b.team === 'ally').slice(0, 4));
    const posAt = n => W(-0.5 * Math.abs(slotOf(n)), slotOf(n) * 1.35, 0);
    const n1 = squad.length + 1, bs = Array.from({ length: n1 }, () => beam(c1, 0.7, 0.95, 30));
    const pillars = Array.from({ length: st.low ? 6 : 10 }, (_, k) => {
      const b = beam(k % 2 ? PINK : c1, 0.35, 0.6, 46), a = k / (st.low ? 6 : 10) * PI * 2;
      b.position.copy(W(Math.cos(a) * 13, Math.sin(a) * 13, 0)); return b;
    });
    const em = embers(c1, br ? 0xffffff : GOLD, 260, 9, 12), gate = portal(c1, PINK, 13);
    em.position.copy(st.o); gate.position.copy(W(0, 0, 30)); gate.rotation.x = PI / 2;
    const crown = [0, 1, 2].map(n => add(new THREE.Mesh(new THREE.TorusGeometry(1.0 + n * 0.34, 0.035, 6, 48, PI * (1.8 - n * 0.3)),
      new THREE.MeshBasicMaterial({ color: n === 1 ? 0xffffff : c1, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))));
    shock(st.o, c1, 22, 0.32);
    st.cues.push(
      { at: 0, fn: () => { flash('#ffffff', 0.9, 0.4); sound(SFX.win); st.el.classList.add('center'); if (br) st.el.classList.add('gold'); caption({ tag: i.tag, title: i.title, sub: i.line }); } },
      { at: 2.6, fn: () => sound(SFX.warp) }
    );
    st.dur = 4.1;
    st.upd = t => {
      const lift = inCubic(seg(t, 2.6, 4.1)) * 24, a1 = clamp01(t / 0.4);
      squad.forEach((r, n) => { const p = posAt(n); p.y += lift; place(r, p, st.yaw + PI, true); });
      bs.forEach((b, n) => { b.position.copy(n ? posAt(n - 1) : st.o); b.material.uniforms.uT.value = t; b.material.uniforms.uA.value = 0.25 + seg(t, 2.3, 2.8) * 0.9; });
      pillars.forEach((b, n) => { b.material.uniforms.uT.value = t; b.material.uniforms.uA.value = 0.9 * clamp01((t - 0.2 - n * 0.06) / 0.3); });
      em.material.uniforms.uT.value = t; em.material.uniforms.uA.value = a1;
      crown.forEach((r, n) => { r.visible = br; r.position.copy(W(0, 0, 2.35 + n * 0.16 + lift)); r.rotation.set(PI / 2 + Math.sin(t * 2 + n) * 0.14, 0, t * (n % 2 ? -2 : 1.6)); });
      gate.userData.set(outCubic(seg(t, 2.3, 3.2)), t);
      if (t < 2.7) {
        const k = smooth(seg(t, 0, 2.7)), a = mix(-34, 30, k) * PI / 180 * st.side, r = mix(br ? 3.6 : 5.0, br ? 4.6 : 6.0, k);
        cam(clip(W(0, 0, 1.3), W(Math.cos(a) * r, Math.sin(a) * r, mix(0.55, 0.9, k))), W(0, 0, mix(1.15, 1.5, k)), 58, mix(0.05, 0, k));
      } else {
        const k = seg(t, 2.7, 4.1), a = 30 * PI / 180 * st.side, r = br ? 4.6 : 6.0;
        cam(clip(W(0, 0, 1.3), W(Math.cos(a) * r, Math.sin(a) * r, mix(0.9, 0.5, k))), W(0, 0, 1.5 + lift * 0.95), mix(58, 78, k));
      }
      hero(true, 0, 0, lift);
      if (t > 3.7) st.flash = { color: br ? '#fff3cf' : '#dffcff', a: seg(t, 3.7, 4.05), fade: 9 };
    };
  }

  // ==================== 离场：阵亡／落败 ====================
  function outroLose(i) {
    const c0 = st.camera.position.clone(), q0 = st.camera.quaternion.clone(), f0 = st.camera.fov, qa = new THREE.Quaternion();
    const wave = groundWave(RED, 18), bm = beam(RED, 0.5, 1.1, 30), em = embers(RED, PINK, 200, 1.3, 9);
    [bm, em].forEach(m => m.position.copy(st.o)); wave.position.set(st.o.x, st.o.y + 0.07, st.o.z);
    st.cues.push(
      { at: 0, fn: () => { sound(SFX.lost); st.el.classList.add('center', 'foe'); document.body.classList.add('cine-lost'); caption({ tag: i.tag, title: i.title, sub: i.line }); } },
      { at: 1.95, fn: () => { st.el.classList.add('crt'); sound(SFX.cut); } }
    );
    st.dur = 2.4;
    st.upd = t => {
      const k = outCubic(seg(t, 0, 2.2)), h = smooth(seg(t, 0, 0.55));
      wave.material.uniforms.uR.value = outCubic(seg(t, 0.1, 1.9)) * 18; wave.material.uniforms.uA.value = 1 - seg(t, 1.2, 2.3);
      bm.material.uniforms.uT.value = t; bm.material.uniforms.uA.value = seg(t, 0.2, 0.6);
      em.material.uniforms.uT.value = t * 1.5; em.material.uniforms.uA.value = seg(t, 0.1, 0.5);
      const a = mix(150, 205, k) * PI / 180 * st.side;
      cam(clip(W(0, 0, 1), W(Math.cos(a) * mix(1.5, 4.5, k), Math.sin(a) * mix(1.5, 4.5, k), mix(2.2, 9.5, k))), W(0, 0, 0.6), mix(f0, 66, h), 0.1 * k);
      qa.copy(st.camera.quaternion);
      st.camera.position.lerpVectors(c0, st.camera.position, h); st.camera.quaternion.copy(q0).slerp(qa, h);
      hero(false);
    };
  }

  const SCRIPTS = {
    introExtraction: introRaid, introBr, introBomb, introArena,
    outroExtract, outroWin, outroLose
  };

  // ==================== 生命周期 ====================
  function blank(kind, ctx) {
    const yaw = ctx.yaw || 0;
    return {
      kind, ctx, yaw, mode: ctx.mode, t: 0, dt: 0, hold: ctx.hold || 0, wait: 0, ready: 0, clock: 0, frame: -1, dur: 1,
      o: ctx.origin.clone(), eyeH: ctx.eyeHeight || 1.7, low: !!ctx.low,
      F: V(-Math.sin(yaw), 0, -Math.cos(yaw)), R: V(Math.cos(yaw), 0, -Math.sin(yaw)),
      scene: ctx.scene, camera: ctx.camera, fx: new THREE.Group(), camFx: [], borrowed: [], hidden: [], culled: [], near: [], cues: [], tick: [],
      shake: 0, flash: null, side: 1, cap: null, capT: 0, held: new Set(), el: overlay()
    };
  }

  // 等部署遮罩退场。正式角色模型还没到齐就留在黑幕里，最多多等 1.8 秒，免得边播边换模型停顿
  function waitForCast(fresh) {
    const now = performance.now(), real = st.clock ? Math.min(0.25, (now - st.clock) / 1000) : 0; // 载入卡住的长帧不整段算进去
    st.clock = now;
    st.hold -= real;
    st.wait += real;
    if (!(!st.ctx.ready || st.ctx.ready([st.ctx.hero(), ...st.borrowed.map(r => r.b.mesh)]))) st.ready = 0;
    else if (fresh) st.ready++;
    if (st.hold > 0) return;
    if (st.ready < 3 && st.wait < st.ctx.hold + 1.8) {
      st.hold = 0.01;
      st.idle = undefined;
      if (!st.cap) caption({ tag: '神经链接', title: '正在接入战区', sub: '' });
      return;
    }
    // 人到齐后连同全部特效在幕后画一次，等显卡消化完才揭幕，不然开头一秒会停住
    if (st.idle === undefined) {
      st.fx.traverse(o => { o.visible = true; });
      st.camFx.forEach(o => { o.visible = true; });
      st.idle = st.ctx.prime ? st.ctx.prime() : null;
      st.primed = st.wait;
    }
    if (st.idle && !st.idle() && st.wait < st.primed + 1.5) st.hold = 0.01;
    else st.el.classList.remove('wait');
  }

  // 开局时先把离场动画的特效画一次再藏起来，着色器留着备用，结尾才不会先停住编译
  let kept = [];
  function preload(kinds, ctx) {
    release();
    if (!window.THREE || !ctx.scene || !ctx.camera) return;
    const live = st;
    kinds.forEach(kind => {
      const s = st = blank(kind, { ...ctx, bots: [], hold: 0 });
      try { SCRIPTS[kind]({}); } catch (e) { console.warn('[cinematics] 预载略过', e); }
      s.hidden.forEach(o => { o.visible = true; });
      s.fx.traverse(o => { o.visible = true; });
      s.camFx.forEach(o => { o.visible = true; });
      s.scene.add(s.fx);
      kept.push(s);
    });
    st = live;
  }
  function settle() {
    kept.forEach(s => { s.fx.visible = false; s.camFx.forEach(o => { o.visible = false; }); });
  }
  function release() {
    kept.forEach(s => {
      s.scene.remove(s.fx); dispose(s.fx);
      s.camFx.forEach(o => { s.camera.remove(o); dispose(o); });
    });
    kept = [];
  }

  function begin(kind, ctx) {
    cancel();
    if (!SCRIPTS[kind] || !window.THREE || !ctx.scene || !ctx.camera) return false;
    st = blank(kind, ctx);
    try {
      st.side = clearerSide();
      st.scene.add(st.fx);
      st.el.className = ctx.hold ? 'on wait' : 'on';
      st.el.querySelector('.cine-cap').classList.remove('in');
      st.el.querySelector('.cine-title').textContent = '';
      st.el.querySelector('.cine-skip').textContent = ctx.touch ? '跳过 ▶▶' : '空格键 跳过 ▶▶';
      document.body.classList.add('cine-on');
      SCRIPTS[kind](ctx.info || {});
      st.cues.sort((a, b) => a.at - b.at);
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('keyup', onKey, true);
    } catch (e) {
      console.warn('[cinematics] 动画未能开始', e);
      cancel();
      return false;
    }
    return true;
  }

  function onKey(e) {
    if (!st) return;
    if (e.type === 'keyup') { st.held.delete(e.code); return; }
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) skip();
      return;
    }
    st.held.add(e.code);
  }

  // 返回 true：播完（已自动清理）
  function update(dt) {
    if (!st) return true;
    st.dt = dt;
    // 一帧可能补好几步，等人到齐要以真正的帧来算
    const frame = st.ctx.frame ? st.ctx.frame() : st.frame + 1, fresh = frame !== st.frame;
    st.frame = frame;
    if (st.hold > 0) waitForCast(fresh);
    else st.t += dt;
    if (st.t >= st.dur || st.skipped) { end(); return true; }
    while (st.cues.length && st.t >= st.cues[0].at && st.hold <= 0) st.cues.shift().fn();
    st.shake *= Math.exp(-5.5 * dt);
    if (st.hold <= 0) uncull();
    showNear();
    st.upd(st.t);
    st.tick.forEach(f => f(st.t));
    // 正式角色模型开局后才陆续换上，揭幕前那次绘制要包含全部演员，免得现身那一格停顿
    if (st.hold > 0) [st.ctx.hero(), ...st.borrowed.map(r => r.b.mesh)].forEach(m => {
      if (!m) return;
      m.visible = true;
      m.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; st.culled.push(o); } });
    });
    else hideNear();
    tickCaption(dt);
    const fl = st.el.querySelector('.cine-flash');
    if (st.flash) {
      fl.style.background = st.flash.color;
      fl.style.opacity = String(Math.max(0, st.flash.a * (st.ctx.reduced ? 0.35 : 1)).toFixed(3));
      st.flash.a -= dt / st.flash.fade;
      if (st.flash.a <= 0) { fl.style.opacity = '0'; st.flash = null; }
    }
    return false;
  }

  function skip() {
    if (st && (st.hold <= 0 || st.wait > st.ctx.hold)) st.skipped = true;
  }

  function dispose(root) {
    root.traverse(o => {
      if (o.geometry && !o.isSprite) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      mats.forEach(m => { if (o.userData.ownMap && m.map) m.map.dispose(); m.dispose(); });
    });
  }

  function cancel() {
    settle();
    if (!st) return null;
    uncull();
    showNear();
    const s = st;
    st = null;
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
    s.borrowed.forEach(r => {
      if (!r.b.mesh) return;
      r.b.mesh.position.copy(r.pos); r.b.mesh.rotation.y = r.rot; r.b.mesh.visible = r.vis;
    });
    s.hidden.forEach(o => { o.visible = true; });
    s.scene.remove(s.fx);
    dispose(s.fx);
    s.camFx.forEach(o => { s.camera.remove(o); dispose(o); });
    s.el.className = '';
    s.el.querySelector('.cine-flash').style.opacity = '0';
    document.body.classList.remove('cine-on', 'cine-lost');
    return s;
  }

  function end() {
    const s = cancel();
    if (!s) return;
    if (/^intro/.test(s.kind)) {
      document.body.classList.add('cine-boot');
      setTimeout(() => document.body.classList.remove('cine-boot'), 620);
    }
    if (s.ctx.onEnd) s.ctx.onEnd(s.held);
  }

  return { begin, preload, settle, release, update, skip, cancel, active: () => !!st, covered: () => !!st && st.hold > 0, info: () => st && { kind: st.kind, t: st.t, dur: st.dur, hold: st.hold } };
})();
