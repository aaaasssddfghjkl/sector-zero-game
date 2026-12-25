// Procedural Web Audio API Sound Engine (Warm, Punchy, Zero-Harsh-Synth Tactile FPS Audio)
window.GameAudio = (function () {
  let ctx = null;
  let masterOut = null;
  let masterGain = null;
  const VOL_KEY = 'ee_master_volume';
  const MUTE_KEY = 'ee_master_muted';
  let volume = 1;
  let muted = false;
  try {
    const v = parseFloat(localStorage.getItem(VOL_KEY));
    if (Number.isFinite(v)) volume = Math.max(0, Math.min(1, v));
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch (e) {}

  function applyVolume() {
    if (masterGain) masterGain.gain.value = muted ? 0 : volume;
    try {
      localStorage.setItem(VOL_KEY, String(volume));
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch (e) {}
  }
  function setMasterVolume(v) {
    if (!Number.isFinite(+v)) return;
    volume = Math.max(0, Math.min(1, +v));
    applyVolume();
  }
  function setMuted(b) { muted = !!b; applyVolume(); }
  let sharedNoiseBuf = null;

  function getNoiseBuffer(c) {
    if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === c.sampleRate) return sharedNoiseBuf;
    const len = Math.max(1, Math.floor(c.sampleRate * 1.5));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    sharedNoiseBuf = buf;
    return buf;
  }

  let userGestureUnlocked = false;

  function ensure(fromGesture = false) {
    if (fromGesture) userGestureUnlocked = true;
    if (!ctx) {
      if (!userGestureUnlocked) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try {
          ctx = new AC();
        } catch {
          return null;
        }
        // Master warm low-pass + soft limiter so audio is ALWAYS punchy, clean, and never harsh or clipping!
        const warmLp = ctx.createBiquadFilter();
        warmLp.type = 'lowpass';
        warmLp.frequency.value = 5200;
        warmLp.Q.value = 0.5;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.14;
        warmLp.connect(comp);
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : volume;
        comp.connect(masterGain);
        masterGain.connect(ctx.destination);
        masterOut = warmLp;
      }
    }
    if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted') && userGestureUnlocked) { // interrupted: iOS 来电/切后台
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  // Defer AudioContext creation/resume strictly until the first real user gesture (zero autoplay console warnings)
  function unlockFromGesture() {
    userGestureUnlocked = true;
    ensure(true);
    if (ctx && ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlockFromGesture, true);
      window.removeEventListener('touchstart', unlockFromGesture, true);
      window.removeEventListener('mousedown', unlockFromGesture, true);
      window.removeEventListener('keydown', unlockFromGesture, true);
      window.removeEventListener('click', unlockFromGesture, true);
    }
  }
  window.addEventListener('pointerdown', unlockFromGesture, { capture: true, passive: true });
  window.addEventListener('touchstart', unlockFromGesture, { capture: true, passive: true });
  window.addEventListener('mousedown', unlockFromGesture, { capture: true, passive: true });
  window.addEventListener('keydown', unlockFromGesture, { capture: true, passive: true });
  window.addEventListener('click', unlockFromGesture, { capture: true, passive: true });
  document.addEventListener('WeixinJSBridgeReady', () => unlockFromGesture(), false);

  function playNoise(duration, filterFreq, gainVal, type = 'bandpass', delay = 0, qVal = 0.9) {
    const c = ensure();
    if (!c || !masterOut) return;
    const safeDur = Math.max(0.012, Math.min(1.45, duration));
    const t = c.currentTime + delay;
    const buf = getNoiseBuffer(c);
    const src = c.createBufferSource();
    src.buffer = buf;
    const maxOffset = Math.max(0, buf.duration - safeDur - 0.02);
    const startOffset = maxOffset > 0 ? Math.random() * maxOffset : 0;

    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(Math.max(60, filterFreq), t);
    filter.Q.setValueAtTime(qVal, t);

    const gain = c.createGain();
    const safeGain = Math.min(0.65, Math.max(0.002, gainVal));
    gain.gain.setValueAtTime(safeGain, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + safeDur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterOut);
    src.onended = () => {
      try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch {}
    };
    src.start(t, startOffset, safeDur + 0.015);
  }

  // Warm filtered tone (only smooth sine/triangle — ZERO harsh sawtooth/square synth buzz!)
  function playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.16, delay = 0, lpFreq = 2600) {
    const c = ensure();
    if (!c || !masterOut) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    osc.type = (type === 'triangle') ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(Math.max(24, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lpFreq, t);

    const safeGain = Math.min(0.55, Math.max(0.002, gainVal));
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(safeGain, t + Math.min(0.006, duration * 0.15));
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterOut);
    osc.onended = () => {
      try { osc.disconnect(); filter.disconnect(); gain.disconnect(); } catch {}
    };
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  // Punchy low-end physical thump helper
  function playPunch(startHz, endHz, duration, gainVal = 0.34, delay = 0) {
    playTone(startHz, endHz, duration, 'sine', gainVal, delay, 650);
  }

  // Smooth sci-fi plasma/railgun harmonic tail (zero harsh buzz)
  function playPlasmaLayer(startHz, endHz, duration, gainVal = 0.085, delay = 0.004) {
    playTone(startHz, endHz, duration, 'triangle', gainVal, delay, 2800);
  }

  return {
    setMasterVolume,
    getMasterVolume: () => volume,
    setMuted,
    isMuted: () => muted,
    killChime(streak = 1, isHeadshot = false) {
      // Tactile low-end kill thump + warm resonant confirmation chime (strong feedback, zero harsh buzz!)
      const notes = [392.0, 440.0, 493.88, 587.33, 659.25];
      const base = notes[Math.min(notes.length - 1, Math.max(0, streak - 1))];
      playPunch(135, 42, 0.14, 0.32, 0);
      playTone(base, base * 1.01, 0.20, 'triangle', 0.22, 0.01, 1800);
      playTone(base * 1.5, base * 1.5, 0.24, 'sine', 0.14, 0.04, 2200);
      if (isHeadshot) {
        playNoise(0.045, 2200, 0.24, 'bandpass', 0, 1.8);
        playTone(1080, 740, 0.11, 'triangle', 0.24, 0.005, 2400);
      }
    },
    airdropSiren() {
      playPunch(140, 60, 0.32, 0.24, 0);
      playTone(260, 390, 0.42, 'sine', 0.14, 0, 1200);
      playTone(390, 290, 0.46, 'triangle', 0.13, 0.28, 1200);
    },
    shoot(weaponType, silenced = false, weaponId = '') {
      const id = String(weaponId || '').toLowerCase();
      if (silenced) {
        // Tight suppressed pneumatic thump + crisp per-gun mechanical bolt click (zero screech)
        const fMap = { m24: 155, scar: 170, ak47: 180, m870: 145, vector: 240, mp5: 220, p90: 210, frostlance: 165, stormmaw: 150, starfall: 235, sunwheel: 190, stygian: 140 };
        const pHz = fMap[id] || 195;
        playPunch(pHz, Math.max(40, pHz * 0.30), 0.072, 0.27, 0);
        playNoise(0.048, 1550, 0.14, 'bandpass', 0, 1.3);
        return;
      }
      // 10 Distinct Warm, Punchy Tactile Weapon Signatures (Zero harsh electronic buzz, zero muddy cinematic boom!)
      switch (id) {
        case 'ak47':
          // Heavy 7.62mm metallic bolt clack + deep chest punch + coil discharge tail
          playPunch(168, 42, 0.125, 0.42, 0);
          playNoise(0.105, 1020, 0.32, 'bandpass', 0, 0.85);
          playNoise(0.036, 2050, 0.17, 'bandpass', 0.008, 1.5);
          playPlasmaLayer(680, 220, 0.075, 0.075, 0.005);
          return;
        case 'm4a1':
          // Crisp tight 5.56mm tactical rifle crack + clean plasma-pulse harmonic
          playPunch(208, 56, 0.088, 0.35, 0);
          playNoise(0.078, 1560, 0.28, 'bandpass', 0, 1.0);
          playNoise(0.028, 2350, 0.14, 'bandpass', 0.003, 1.4);
          playPlasmaLayer(920, 340, 0.062, 0.07, 0.004);
          return;
        case 'scar':
          // Commanding heavy battle-rifle thump + heavy rail-coil impulse
          playPunch(148, 36, 0.15, 0.46, 0);
          playNoise(0.125, 840, 0.36, 'lowpass', 0, 0.75);
          playNoise(0.042, 1850, 0.19, 'bandpass', 0.012, 1.35);
          playPlasmaLayer(540, 165, 0.10, 0.09, 0.006);
          return;
        case 'mp5':
          // Tight roller-delayed submachine pop + cyber energy tick
          playPunch(236, 74, 0.056, 0.28, 0);
          playNoise(0.048, 1700, 0.22, 'bandpass', 0, 1.15);
          playPlasmaLayer(1140, 480, 0.045, 0.06, 0.003);
          return;
        case 'vector':
          // Ultra-fast damped KRISS mechanical thwack + high-ROF plasma chirp
          playPunch(268, 88, 0.044, 0.26, 0);
          playNoise(0.036, 2120, 0.20, 'bandpass', 0, 1.45);
          playTone(320, 145, 0.035, 'triangle', 0.12, 0, 1400);
          playPlasmaLayer(1420, 620, 0.038, 0.065, 0.002);
          return;
        case 'p90':
          // Polymer-frame high-velocity 5.7mm punch + bright pulse ribbon
          playPunch(218, 64, 0.064, 0.30, 0);
          playNoise(0.055, 1380, 0.24, 'bandpass', 0, 1.25);
          playNoise(0.026, 2480, 0.13, 'bandpass', 0.004, 1.6);
          playPlasmaLayer(1260, 460, 0.052, 0.072, 0.003);
          return;
        case 'm249':
          // Heavy belt-fed open-bolt sustained chest thud + metallic belt-link & plasma vent
          playPunch(160, 40, 0.118, 0.42, 0);
          playNoise(0.098, 1120, 0.32, 'bandpass', 0, 0.8);
          playTone(880, 520, 0.032, 'triangle', 0.11, 0.018, 1900);
          playPlasmaLayer(620, 210, 0.075, 0.075, 0.006);
          return;
        case 'm870':
          // Authoritative 12-gauge close-quarters punch + arc-plasma blast scatter
          playPunch(146, 30, 0.21, 0.52, 0);
          playNoise(0.18, 640, 0.42, 'lowpass', 0, 0.65);
          playNoise(0.065, 1420, 0.26, 'bandpass', 0.005, 1.0);
          playPlasmaLayer(460, 120, 0.14, 0.10, 0.008);
          return;
        case 'm24':
          // Precision heavy rail-sniper crack + resonant magnetic discharge tail
          playPunch(176, 34, 0.24, 0.50, 0);
          playNoise(0.19, 820, 0.38, 'lowpass', 0, 0.72);
          playNoise(0.085, 1880, 0.28, 'bandpass', 0.004, 1.15);
          playPlasmaLayer(1680, 260, 0.18, 0.115, 0.005);
          playNoise(0.032, 1650, 0.12, 'bandpass', 0.145, 2.0);
          return;
        case 'revolver357':
          // Massive .357 magnum hand-cannon bark + particle core resonance
          playPunch(202, 46, 0.165, 0.45, 0);
          playNoise(0.13, 1180, 0.35, 'bandpass', 0, 0.88);
          playTone(690, 280, 0.065, 'triangle', 0.16, 0.004, 1800);
          playPlasmaLayer(1180, 320, 0.11, 0.095, 0.006);
          return;
        case 'frostlance':
          playPunch(188, 42, 0.14, 0.42, 0);
          playNoise(0.10, 1500, 0.30, 'bandpass', 0, 0.95);
          playPlasmaLayer(1420, 420, 0.12, 0.095, 0.005);
          return;
        case 'stormmaw':
          playPunch(158, 36, 0.13, 0.44, 0);
          playNoise(0.11, 720, 0.36, 'lowpass', 0, 0.7);
          playPlasmaLayer(520, 160, 0.08, 0.08, 0.006);
          return;
        case 'starfall':
          playPunch(238, 78, 0.052, 0.26, 0);
          playNoise(0.046, 1850, 0.22, 'bandpass', 0, 1.15);
          playPlasmaLayer(980, 420, 0.05, 0.06, 0.004);
          return;
        case 'sunwheel':
          playPunch(176, 52, 0.070, 0.32, 0);
          playNoise(0.062, 1240, 0.26, 'bandpass', 0, 0.9);
          playPlasmaLayer(700, 240, 0.06, 0.06, 0.005);
          return;
        case 'stygian':
          playPunch(160, 28, 0.30, 0.54, 0);
          playNoise(0.24, 700, 0.40, 'lowpass', 0, 0.7);
          playPlasmaLayer(1900, 180, 0.24, 0.12, 0.004);
          return;
      }
      // Fallback by weapon type
      if (weaponType === 'SNIPER') {
        playPunch(178, 34, 0.24, 0.48, 0);
        playNoise(0.20, 800, 0.36, 'lowpass', 0, 0.7);
      } else if (weaponType === 'SHOTGUN') {
        playPunch(150, 32, 0.22, 0.50, 0);
        playNoise(0.19, 640, 0.40, 'lowpass', 0, 0.65);
      } else if (weaponType === 'REVOLVER') {
        playPunch(205, 48, 0.16, 0.42, 0);
        playNoise(0.13, 1180, 0.34, 'bandpass', 0, 0.85);
      } else if (weaponType === 'SMG') {
        playPunch(225, 70, 0.058, 0.26, 0);
        playNoise(0.050, 1720, 0.22, 'bandpass', 0, 1.1);
      } else {
        playPunch(185, 48, 0.105, 0.36, 0);
        playNoise(0.090, 1380, 0.28, 'bandpass', 0, 0.9);
      }
    },
    slash() {
      // Clean air whoosh + warm low blade sweep
      playNoise(0.14, 1550, 0.22, 'bandpass', 0, 1.1);
      playTone(340, 110, 0.14, 'sine', 0.18, 0, 1100);
    },
    slide() {
      playNoise(0.38, 760, 0.20, 'bandpass', 0, 0.8);
      playPunch(130, 52, 0.28, 0.16, 0);
    },
    inspectKnife(type) {
      if (type === 'butterfly') {
        playNoise(0.032, 2400, 0.16, 'bandpass', 0, 2.2);
        playNoise(0.032, 2600, 0.16, 'bandpass', 0.14, 2.2);
        playTone(640, 820, 0.06, 'triangle', 0.10, 0.28, 1600);
      } else if (type === 'karambit') {
        playNoise(0.12, 1650, 0.14, 'bandpass', 0, 1.4);
        playTone(420, 660, 0.14, 'sine', 0.10, 0.14, 1500);
      } else if (type === 'dragon') {
        playPunch(160, 65, 0.24, 0.22, 0);
        playNoise(0.18, 1350, 0.16, 'bandpass', 0.08, 1.2);
      } else {
        playNoise(0.08, 1850, 0.12, 'bandpass', 0, 1.6);
      }
    },
    knifeDraw(type) {
      if (type === 'butterfly') {
        playNoise(0.032, 2400, 0.17, 'bandpass', 0, 2.2);
        playNoise(0.030, 2650, 0.17, 'bandpass', 0.16, 2.3);
        playPunch(215, 85, 0.045, 0.16, 0.50);
        playNoise(0.035, 2900, 0.18, 'bandpass', 0.50, 2.0);
      } else if (type === 'karambit' || type === 'kunai') {
        playNoise(0.14, 1750, 0.16, 'bandpass', 0.02, 1.4);
        playTone(540, 820, 0.10, 'triangle', 0.08, 0.18, 1700);
        playNoise(0.035, 2500, 0.15, 'bandpass', 0.44, 1.9);
      } else {
        // Metallic unsheathe slide + crisp blade ring
        playNoise(0.18, 2200, 0.18, 'bandpass', 0, 1.8);
        playTone(620, 960, 0.14, 'sine', 0.09, 0.06, 2100);
        playPunch(180, 72, 0.055, 0.14, 0.42);
      }
    },
    hit(headshot) {
      if (headshot) {
        // Iconic crunchy helmet crack + crisp tactile dink!
        playPunch(190, 68, 0.08, 0.30, 0);
        playNoise(0.042, 2350, 0.26, 'bandpass', 0, 1.9);
        playTone(1120, 860, 0.085, 'triangle', 0.24, 0.008, 2500);
      } else {
        // Strong physical kevlar/flesh impact thud + crisp tick!
        playPunch(165, 58, 0.068, 0.28, 0);
        playNoise(0.032, 1650, 0.22, 'bandpass', 0, 1.5);
      }
    },
    armorHit(broken = false) {
      if (broken) {
        // Ballistic armor shatter crack + high-pitched ceramic break ring
        playPunch(220, 62, 0.11, 0.34, 0);
        playNoise(0.11, 3600, 0.30, 'highpass', 0, 1.2);
        playTone(1680, 620, 0.16, 'sawtooth', 0.14, 0.015, 2600);
      } else {
        // Crisp titanium/kevlar plate deflection ping
        playNoise(0.028, 3100, 0.22, 'bandpass', 0, 2.4);
        playTone(1480, 1180, 0.055, 'triangle', 0.16, 0, 2800);
      }
    },
    bossWarning() {
      playTone(520, 380, 0.14, 'sawtooth', 0.16, 0, 1200);
      playTone(580, 410, 0.14, 'sawtooth', 0.18, 0.18, 1350);
    },
    kill() {
      playPunch(145, 44, 0.13, 0.30, 0);
      playTone(440, 660, 0.14, 'triangle', 0.16, 0.02, 1800);
    },
    reload() {
      // Stage 1: Crisp mechanical mag release click
      playNoise(0.045, 1950, 0.18, 'bandpass', 0, 1.8);
      playPunch(210, 95, 0.06, 0.16, 0.01);
    },
    reloadInsert() {
      // Stage 2: Solid mag lock-in clack
      playPunch(175, 72, 0.075, 0.24, 0);
      playNoise(0.04, 2100, 0.18, 'bandpass', 0.025, 1.9);
    },
    reloadComplete() {
      // Stage 3: Tactile bolt rack snap
      playNoise(0.055, 2250, 0.22, 'bandpass', 0, 1.6);
      playPunch(240, 110, 0.065, 0.20, 0.04);
    },
    scan() {
      // Deep warm sonar ping (no piercing synth!)
      playPunch(180, 90, 0.26, 0.22, 0);
      playTone(360, 540, 0.36, 'sine', 0.15, 0.04, 1400);
    },
    lootReveal(rarity) {
      if (rarity === 'red') {
        playPunch(130, 42, 0.26, 0.34, 0);
        playTone(392, 494, 0.18, 'triangle', 0.20, 0.02, 1800);
        playTone(494, 587, 0.18, 'triangle', 0.20, 0.14, 1800);
        playTone(587, 784, 0.34, 'sine', 0.22, 0.26, 2200);
      } else if (rarity === 'gold') {
        playPunch(150, 54, 0.18, 0.26, 0);
        playTone(440, 587, 0.16, 'triangle', 0.18, 0.02, 1800);
        playTone(587, 784, 0.24, 'sine', 0.18, 0.12, 2000);
      } else {
        playNoise(0.03, 1800, 0.10, 'bandpass', 0, 1.6);
        playTone(480, 620, 0.06, 'sine', 0.10, 0, 1600);
      }
    },
    heal() {
      playNoise(0.16, 1200, 0.12, 'bandpass', 0, 1.0);
      playTone(330, 495, 0.20, 'sine', 0.14, 0.02, 1400);
      playTone(440, 660, 0.22, 'sine', 0.13, 0.14, 1600);
    },
    explode() {
      // Deep cinematic concussion blast!
      playPunch(115, 24, 0.48, 0.54, 0);
      playNoise(0.46, 360, 0.48, 'lowpass', 0, 0.6);
      playNoise(0.22, 950, 0.28, 'bandpass', 0.02, 0.8);
    },
    flashbang() {
      // Concussive tactical pop without ear-piercing screech!
      playPunch(170, 44, 0.16, 0.38, 0);
      playNoise(0.18, 1650, 0.30, 'bandpass', 0, 0.9);
      playTone(980, 620, 0.38, 'sine', 0.08, 0.04, 1400);
    },
    smokeHiss() {
      playNoise(0.55, 880, 0.16, 'bandpass', 0, 0.7);
    },
    damage() {
      // Heavy physical hit-taken armor thud
      playPunch(135, 38, 0.15, 0.38, 0);
      playNoise(0.075, 780, 0.22, 'lowpass', 0, 0.8);
    },
    extractTick() {
      playPunch(240, 140, 0.055, 0.14, 0);
      playTone(580, 620, 0.07, 'sine', 0.10, 0, 1500);
    },
    extractWarp() {
      // Warm deep cinematic warp riser (zero harsh sawtooth!)
      playPunch(110, 45, 0.75, 0.30, 0);
      playTone(180, 520, 1.8, 'sine', 0.16, 0.1, 1400);
      playTone(270, 780, 1.5, 'triangle', 0.14, 0.45, 1600);
      playNoise(1.2, 680, 0.16, 'lowpass', 0.2, 0.7);
    },
    extractSuccess() {
      playPunch(135, 48, 0.22, 0.28, 0);
      playTone(392, 494, 0.18, 'triangle', 0.18, 0, 1800);
      playTone(494, 587, 0.18, 'triangle', 0.18, 0.14, 1800);
      playTone(587, 784, 0.36, 'sine', 0.20, 0.28, 2000);
    },
    uiClick() {
      // Crisp cyber tactile switch click + subtle neon harmonic pip
      playNoise(0.018, 2400, 0.11, 'bandpass', 0, 2.1);
      playTone(640, 440, 0.028, 'triangle', 0.075, 0, 1900);
      playTone(980, 1240, 0.024, 'sine', 0.045, 0.012, 2200);
    },
    uiTabSwitch() {
      // Sleek holographic tab sweep chime
      playNoise(0.022, 2100, 0.09, 'bandpass', 0, 1.8);
      playTone(460, 740, 0.055, 'triangle', 0.08, 0, 2100);
      playTone(740, 1110, 0.07, 'sine', 0.065, 0.028, 2400);
    },
    cyberMegaphone() {
      playNoise(0.16, 1450, 0.16, 'bandpass', 0, 1.5);
      playPunch(180, 95, 0.12, 0.20, 0.04);
      playTone(392, 523, 0.14, 'triangle', 0.14, 0.08, 1600);
      playTone(523, 659, 0.18, 'sine', 0.14, 0.20, 1800);
    },
    // 枪皮数据驱动音层：['tone',f0,f1,dur,波形,音量,延迟] / ['noise',dur,频率,音量,滤波,延迟,Q] / ['punch',f0,f1,dur,音量,延迟]
    playLayers(layers, gainScale = 1) {
      if (!Array.isArray(layers)) return;
      for (const [kind, ...a] of layers) {
        if (kind === 'tone') playTone(a[0], a[1], a[2], a[3], a[4] * gainScale, a[5] || 0);
        else if (kind === 'noise') playNoise(a[0], a[1], a[2] * gainScale, a[3], a[4] || 0, a[5]);
        else if (kind === 'punch') playPunch(a[0], a[1], a[2], a[3] * gainScale, a[4] || 0);
      }
    },
    skinShot(layers, silenced = false) {
      const now = Date.now();
      if (now - (this._lastSkinShot || 0) < 70) return; // 高射速枪节流，避免叠音爆量
      this._lastSkinShot = now;
      this.playLayers(layers, silenced ? 0.4 : 1);
    },
    skinFinisher(tier) {
      if (tier === 'red') {
        playPunch(110, 30, 0.45, 0.44, 0);
        playNoise(0.28, 820, 0.24, 'lowpass', 0.02, 0.8);
        playTone(392, 523, 0.24, 'triangle', 0.18, 0.05, 1800);
        playTone(523, 784, 0.34, 'sine', 0.18, 0.18, 2000);
      } else if (tier === 'gold') {
        playPunch(130, 42, 0.30, 0.34, 0);
        playTone(440, 587, 0.22, 'triangle', 0.18, 0.02, 1800);
        playTone(587, 784, 0.30, 'sine', 0.18, 0.14, 2000);
      } else if (tier === 'purple') {
        playPunch(145, 50, 0.22, 0.28, 0);
        playTone(360, 540, 0.22, 'triangle', 0.15, 0.02, 1600);
      } else if (tier === 'blue') {
        playPunch(165, 62, 0.15, 0.22, 0);
        playTone(460, 620, 0.16, 'sine', 0.12, 0.02, 1600);
      }
    },
    weaponEvolve(stage) {
      const base = 320 + stage * 65;
      playPunch(140, 48, 0.22, 0.28, 0);
      playTone(base, base * 1.25, 0.18, 'triangle', 0.16, 0.02, 1800);
      playTone(base * 1.25, base * 1.5, 0.26, 'sine', 0.18, 0.14, 2000);
    }
  };
})();
