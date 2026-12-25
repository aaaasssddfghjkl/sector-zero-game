// Entry Point (Three.js fallback wait + PWA Install + Auto-Update Version Checker)
let deferredInstallPrompt = null;
const UPDATE_CHECK_URL = 'https://sector-zero-game.onrender.com/version.json';

function compareVersions(a, b) {
  const pa = String(a || '0').split('.').map(Number);
  const pb = String(b || '0').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] || 0, db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

window.SZ_DEVICE = (() => {
  try {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    const touchPts = (typeof navigator !== 'undefined' && navigator.maxTouchPoints) || 0;
    const sw = typeof screen !== 'undefined' ? Math.min(screen.width || 9999, screen.height || 9999) : 9999;
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && touchPts > 1);
    // 触控屏笔记本也有触点、屏幕短边也常小于 900；只要接着鼠标或触控板就按电脑处理
    const hasMouse = typeof matchMedia === 'function' && matchMedia('(any-pointer: fine)').matches;
    const isPC = /Windows NT|CrOS/i.test(ua);
    const isMobile = !isPC && /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|XiaoMi|MIUI|OPPO|vivo|Huawei/i.test(ua) || isIOS || (!isPC && touchPts > 0 && sw <= 900 && !hasMouse);
    const mem = (typeof navigator !== 'undefined' && Number(navigator.deviceMemory)) || 0;
    const cores = (typeof navigator !== 'undefined' && Number(navigator.hardwareConcurrency)) || 0;
    const isOldAndroidOrWV = /Android [5-9]\.|; wv\)/i.test(ua);
    const isLowEnd = isMobile && ((mem > 0 && mem <= 4) || (cores > 0 && cores <= 4) || isOldAndroidOrWV || (isIOS && sw <= 414));
    const isUltraLowEnd = isMobile && (mem > 0 && mem <= 2);
    const isRestrictedWebView = /iPhone|iPad|iPod|MicroMessenger|QQ\/|Quark|UCBrowser|Baidu|; wv\)/i.test(ua);
    return { isMobile, isPC, isIOS, isLowEnd, isUltraLowEnd, isRestrictedWebView, mem, cores, hasMouse, hasTouch: touchPts > 0 || 'ontouchstart' in window };
  } catch {
    return { isMobile: false, isIOS: false, isLowEnd: false, isUltraLowEnd: false, isRestrictedWebView: false, mem: 0, cores: 0 };
  }
})();

// 界面按「正在使用的输入方式」切换：手指触摸才隐藏键名与键盘提示，动鼠标或按键盘立刻恢复
window.SZ_INPUT = (() => {
  const dev = window.SZ_DEVICE || {};
  const phone = !!dev.isMobile || (!dev.isPC && !!dev.hasTouch && !dev.hasMouse);
  const state = {
    phone,
    touch: phone || (!!dev.hasTouch && !dev.hasMouse),
    set(touch) {
      if (phone || state.touch === !!touch) return;
      state.touch = !!touch;
      state.apply();
    },
    apply() { if (document.body) document.body.classList.toggle('is-touch-device', state.touch); }
  };
  if (dev.hasTouch && !phone) {
    window.addEventListener('pointerdown', e => state.set(e.pointerType === 'touch'), { capture: true, passive: true });
    window.addEventListener('keydown', () => state.set(false), true);
    let touchedAt = -9999;
    window.addEventListener('pointerup', e => { if (e.pointerType === 'touch') touchedAt = performance.now(); }, { capture: true, passive: true });
    window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && performance.now() - touchedAt > 500 && (e.movementX || e.movementY)) state.set(false); }, { capture: true, passive: true });
  }
  return state;
})();

window.createSafeWebGLRenderer = function (opts = {}) {
  if (typeof THREE === 'undefined') return null;
  const dev = window.SZ_DEVICE || {};
  const primaryOpts = Object.assign({}, opts);
  if (dev.isLowEnd) {
    primaryOpts.antialias = false;
    primaryOpts.powerPreference = opts.powerPreference || 'low-power';
  } else if (dev.isMobile && primaryOpts.powerPreference === 'high-performance' && opts.antialias == null) {
    primaryOpts.antialias = false;
  }
  try {
    return new THREE.WebGLRenderer(primaryOpts);
  } catch {
    try {
      return new THREE.WebGLRenderer({
        canvas: opts.canvas,
        alpha: !!opts.alpha,
        antialias: false,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
        preserveDrawingBuffer: false
      });
    } catch {
      return null;
    }
  }
};

// 自动更新只清页面与程序；模型和图片按内容指纹核对，没变的不用重新下载。手动点版本号才全部清空
async function purgeCachesAndReload(tag, everything = false) {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => everything || !/^eclipse-echo-(models|media)$/.test(k)).map(k => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
  } catch { }
  const nextUrl = window.location.pathname + '?v=' + encodeURIComponent(tag || Date.now()) + '&t=' + Date.now();
  window.location.replace(nextUrl);
}

window.forceRefreshLatestBuild = (tag) => purgeCachesAndReload(tag || (window.GameData && GameData.APP_BUILD) || Date.now(), true);

async function checkForAppUpdate(manual = false) {
  if (!manual && window.GameEngine && GameEngine.isRunning && GameEngine.isRunning()) return false; // 对局中不更新
  try {
    const url = (location.protocol === 'https:' || location.protocol === 'http:')
      ? './version.json?t=' + Date.now()
      : UPDATE_CHECK_URL + '?t=' + Date.now();
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 4000) : null;
    const resp = await fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
    if (timer) clearTimeout(timer);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const info = await resp.json();
    const localVer = (window.GameData && GameData.APP_VERSION) || '1.0.0';
    const localBuild = Number((window.GameData && GameData.APP_BUILD) || 0);
    const remoteBuild = Number(info.build || 0);
    const hasNewVer = !!(info.version && compareVersions(info.version, localVer) > 0);
    const hasNewBuild = !!(remoteBuild > 0 && remoteBuild > localBuild);
    const isWeb = (location.protocol === 'https:' || location.protocol === 'http:');

    if (hasNewVer || hasNewBuild) {
      const targetKey = `${info.version || localVer}_${remoteBuild || localBuild}`;
      const tryKey = 'sz_reload_tries_' + targetKey;
      const tries = Number(sessionStorage.getItem(tryKey) || 0);
      // On iOS Safari / Web browsers, silently purge stale SW/CacheStorage and reload (up to 2 tries; fall through to prompt if still cached)
      if (isWeb && (manual || tries < 2)) {
        sessionStorage.setItem(tryKey, String(tries + 1));
        await purgeCachesAndReload(remoteBuild || info.version || Date.now(), manual);
        return true;
      }

      const modal = document.getElementById('update-modal');
      const title = document.getElementById('update-modal-title');
      const notes = document.getElementById('update-modal-notes');
      const btnNow = document.getElementById('btn-update-now');
      const btnLocalSkip = document.getElementById('btn-update-local-skip');
      const isLocalFile = location.protocol === 'file:';
      const isApkWebView = isLocalFile && /Android/i.test(navigator.userAgent);

      if (modal && title && notes && btnNow) {
        title.textContent = `发现新版本 v${info.version} #${remoteBuild}（当前 v${localVer} #${localBuild}）`;
        notes.textContent = info.notes || '包含最新玩法、平衡性与联机优化，请立即更新！';
        modal.classList.remove('hidden');

        if (btnLocalSkip) {
          btnLocalSkip.classList.toggle('hidden', !isLocalFile || isApkWebView);
          btnLocalSkip.onclick = () => {
            modal.classList.add('hidden');
            sessionStorage.setItem('sz_reloaded_ver', targetKey);
            if (window._startBootAfterSkip) window._startBootAfterSkip();
          };
        }

        btnNow.onclick = async () => {
          btnNow.disabled = true;
          btnNow.textContent = '⏳ 正在跳转更新...';
          if (isApkWebView) {
            window.location.href = info.apkUrl || 'https://sector-zero-game.onrender.com/download.html';
          } else {
            window.location.href = 'https://eclipse-echo-cn.ryanuu46.workers.dev/?v=' + encodeURIComponent(remoteBuild || info.version);
          }
        };
      }
      return true;
    } else if (manual) {
      if (isWeb) {
        await purgeCachesAndReload(remoteBuild || localBuild || Date.now(), true);
      } else {
        if (window.showUiToast) window.showUiToast(`当前已是最新版本 v${localVer} #${localBuild}！`, 'success');
      }
    }
  } catch (e) {
    if (manual && window.showUiToast) window.showUiToast('检查更新失败，请确认网络已连接。', 'error');
  }
  return false;
}

function isRunningInsideInstalledApp() {
  try {
    if (/[?&]app=(mac|pc|desktop)\b/i.test(location.search || '')) {
      try { sessionStorage.setItem('sz_desktop_app', '1'); } catch { }
      return true;
    }
    try { if (sessionStorage.getItem('sz_desktop_app') === '1') return true; } catch { }
    const isStandalone = (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches)) || window.navigator.standalone === true;
    const ua = navigator.userAgent || '';
    const isAndroidApp = /; wv\)/i.test(ua) || location.protocol === 'file:' || (location.hostname === 'localhost' && /Android/i.test(ua)) || !!window.Capacitor || !!window.cordova || !!window.AndroidBridge || (document.referrer && document.referrer.startsWith('android-app://'));
    return isStandalone || isAndroidApp;
  } catch {
    return false;
  }
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.getElementById('btn-install-pwa');
  if (btn) {
    if (isRunningInsideInstalledApp()) btn.style.display = 'none';
    else btn.textContent = '📲 一键安装 App';
  }
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  const btn = document.getElementById('btn-install-pwa');
  if (btn) btn.style.display = 'none';
});

window.addEventListener('DOMContentLoaded', () => {
  if (window.SZ_DEVICE && window.SZ_DEVICE.isLowEnd) {
    document.body.classList.add('low-end-mobile');
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    if (window.SZ_DEVICE && window.SZ_DEVICE.isIOS) {
      // iOS Safari / iOS PWA aggressively serves stale Service Worker HTML/JS: remove SW + CacheStorage so updates apply immediately
      navigator.serviceWorker.getRegistrations().then(regs => Promise.all(regs.map(r => r.unregister()))).catch(() => {});
      if ('caches' in window) caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).catch(() => {});
    } else {
      const swVer = (window.GameData && GameData.APP_BUILD) || 218;
      navigator.serviceWorker.register('./sw.js?v=' + swVer, { updateViaCache: 'none' }).then(reg => {
        if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
      }).catch(() => {});
    }
  }
  window.addEventListener('pageshow', e => {
    if (e.persisted) checkForAppUpdate(false);
  });

  let _lastVisCheck = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      const now = Date.now();
      if (now - _lastVisCheck > 45000) {
        _lastVisCheck = now;
        checkForAppUpdate(false);
      }
    }
  });

  const verStr = 'v' + ((window.GameData && GameData.APP_VERSION) || '1.0.0') + ' #' + ((window.GameData && GameData.APP_BUILD) || 195);
  const verEl = document.getElementById('ui-app-ver');
  if (verEl) {
    verEl.textContent = verStr;
    verEl.addEventListener('click', () => checkForAppUpdate(true));
  }
  const cornerVer = document.getElementById('corner-version');
  if (cornerVer) {
    cornerVer.textContent = verStr;
    cornerVer.addEventListener('click', () => checkForAppUpdate(true));
  }

  const installBtn = document.getElementById('btn-install-pwa');
  if (installBtn && isRunningInsideInstalledApp()) {
    installBtn.style.display = 'none';
  }

  // Mobile Web 3-Tier Universal Landscape Engine (Native Fullscreen + Orientation Lock + Instant CSS Virtual Landscape Fallback)
  const forceLandBtn = document.getElementById('btn-force-landscape');
  const dismissRotBtn = document.getElementById('btn-dismiss-rotate');
  const toggleLandBtn = document.getElementById('btn-toggle-landscape');
  const rotOv = document.getElementById('rotate-landscape-overlay');
  let _landscapeBusy = false;
  let _toastTimer = null;
  let _vlSyncTimer = null;
  let _cachedPortraitW = Math.min(window.innerWidth || 360, window.innerHeight || 640);
  let _cachedPortraitH = Math.max(window.innerWidth || 360, window.innerHeight || 640);

  function isKeyboardFocused() {
    const ae = document.activeElement;
    if (!ae) return false;
    const tag = ae.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!ae.isContentEditable;
  }

  function isRealHardwareLandscape() {
    if (isKeyboardFocused()) return false;
    try {
      if (screen.orientation && typeof screen.orientation.type === 'string') {
        return screen.orientation.type.startsWith('landscape');
      }
      if (typeof window.orientation === 'number') {
        return Math.abs(window.orientation) === 90;
      }
    } catch { }
    return window.innerWidth > window.innerHeight * 1.08;
  }

  window.isVirtualLandscape = () =>
    document.documentElement.classList.contains('virtual-landscape') ||
    document.body.classList.contains('virtual-landscape');

  function computeVirtualLandscapeDims() {
    const vv = window.visualViewport;
    const rawW = (vv && vv.width) ? Math.round(vv.width) : window.innerWidth;
    const rawH = (vv && vv.height) ? Math.round(vv.height) : window.innerHeight;
    if (!isKeyboardFocused() && rawH > rawW) {
      _cachedPortraitW = rawW;
      _cachedPortraitH = rawH;
    }
    const minDim = Math.max(240, isKeyboardFocused() ? _cachedPortraitW : Math.min(rawW, rawH));
    const maxDim = Math.max(320, isKeyboardFocused() ? _cachedPortraitH : Math.max(rawW, rawH));
    return { width: maxDim, height: minDim };
  }

  function syncVirtualLandscapeMetrics() {
    const rootStyle = document.documentElement.style;
    const dims = window.getGameViewportSize();
    document.body.classList.toggle('compact-landscape', dims.width > dims.height && dims.height <= 500);
    if (!window.isVirtualLandscape()) {
      rootStyle.removeProperty('--vl-w');
      rootStyle.removeProperty('--vl-h');
      return;
    }
    rootStyle.setProperty('--vl-w', dims.width + 'px');
    rootStyle.setProperty('--vl-h', dims.height + 'px');
  }

  window.getGameViewportSize = () => {
    if (window.isVirtualLandscape()) {
      return computeVirtualLandscapeDims();
    }
    return { width: window.innerWidth, height: window.innerHeight };
  };

  function showLandscapeToast(msg) {
    let toast = document.getElementById('landscape-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'landscape-toast';
      toast.className = 'landscape-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  function syncLandscapeToggleBtn() {
    if (!toggleLandBtn) return;
    const active = window.isVirtualLandscape();
    toggleLandBtn.textContent = active ? '退出横屏' : '横屏';
    toggleLandBtn.classList.toggle('active', active);
  }

  function triggerViewportSync() {
    syncVirtualLandscapeMetrics();
    window.dispatchEvent(new Event('resize'));
    requestAnimationFrame(() => {
      syncVirtualLandscapeMetrics();
      window.dispatchEvent(new Event('resize'));
    });
    if (_vlSyncTimer) clearTimeout(_vlSyncTimer);
    _vlSyncTimer = setTimeout(() => {
      syncVirtualLandscapeMetrics();
      window.dispatchEvent(new Event('resize'));
    }, 180);
  }

  async function releaseNativeFullscreenAndLock() {
    try {
      if (screen.orientation && typeof screen.orientation.unlock === 'function') {
        screen.orientation.unlock();
      }
    } catch { }
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        if (document.exitFullscreen) await withTimeout(document.exitFullscreen(), 300);
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch { }
  }

  window.enterVirtualLandscape = () => {
    if (isRealHardwareLandscape()) {
      window.exitVirtualLandscape();
      if (rotOv) rotOv.classList.add('dismissed');
      return;
    }
    document.documentElement.classList.add('virtual-landscape');
    document.body.classList.add('virtual-landscape');
    syncVirtualLandscapeMetrics();
    if (window.GameEngine && typeof GameEngine.setMobileMode === 'function') GameEngine.setMobileMode(true);
    if (rotOv) rotOv.classList.add('dismissed');
    syncLandscapeToggleBtn();
    triggerViewportSync();
    if (window.GameUI && typeof GameUI.refreshLobby === 'function') {
      requestAnimationFrame(() => GameUI.refreshLobby());
    }
  };

  window.exitVirtualLandscape = () => {
    const wasActive = window.isVirtualLandscape();
    document.documentElement.classList.remove('virtual-landscape');
    document.body.classList.remove('virtual-landscape');
    syncVirtualLandscapeMetrics();
    syncLandscapeToggleBtn();
    releaseNativeFullscreenAndLock();
    if (wasActive) {
      triggerViewportSync();
      if (window.GameUI && typeof GameUI.refreshLobby === 'function') {
        requestAnimationFrame(() => GameUI.refreshLobby());
      }
    }
  };

  function withTimeout(promise, ms) {
    if (!promise || typeof promise.then !== 'function') return Promise.resolve(false);
    return Promise.race([
      promise.then(() => true).catch(() => false),
      new Promise(resolve => setTimeout(() => resolve(false), ms))
    ]);
  }

  window.requestOneClickLandscape = async () => {
    if (_landscapeBusy) return;
    _landscapeBusy = true;
    try {
      if (window.isVirtualLandscape()) {
        window.exitVirtualLandscape();
        showLandscapeToast('已退出强制横屏');
        return;
      }

      if (isRealHardwareLandscape()) {
        window.exitVirtualLandscape();
        if (rotOv) rotOv.classList.add('dismissed');
        showLandscapeToast('当前已是横屏视图');
        return;
      }

      const dev = window.SZ_DEVICE || {};
      const canNativeLock = !dev.isRestrictedWebView && !!(screen.orientation && typeof screen.orientation.lock === 'function');
      if (!canNativeLock) {
        window.enterVirtualLandscape();
        showLandscapeToast('已开启通用强制横屏');
        return;
      }

      // Standard mobile browser: try native fullscreen + orientation lock (fast timeout)
      const el = document.documentElement;
      try {
        const fsReq = el.requestFullscreen
          ? el.requestFullscreen()
          : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null);
        if (fsReq) await withTimeout(fsReq, 250);
      } catch { }

      try {
        await withTimeout(screen.orientation.lock('landscape'), 250);
      } catch { }

      await new Promise(resolve => setTimeout(resolve, 90));

      if (isRealHardwareLandscape()) {
        document.documentElement.classList.remove('virtual-landscape');
        document.body.classList.remove('virtual-landscape');
        syncVirtualLandscapeMetrics();
        syncLandscapeToggleBtn();
        if (rotOv) rotOv.classList.add('dismissed');
        triggerViewportSync();
        showLandscapeToast('已切换原生全屏横屏');
      } else {
        // OS Portrait Lock prevented hardware rotation: drop portrait fullscreen so CSS rotation fills screen cleanly
        await releaseNativeFullscreenAndLock();
        window.enterVirtualLandscape();
        showLandscapeToast('已开启通用强制横屏（无视系统竖屏锁定）');
      }
    } finally {
      _landscapeBusy = false;
    }
  };

  if (forceLandBtn) {
    forceLandBtn.addEventListener('click', () => window.requestOneClickLandscape());
  }
  if (dismissRotBtn && rotOv) {
    dismissRotBtn.addEventListener('click', () => {
      rotOv.classList.add('dismissed');
    });
  }
  if (toggleLandBtn) {
    toggleLandBtn.addEventListener('click', () => {
      if (window.isVirtualLandscape()) {
        window.exitVirtualLandscape();
        showLandscapeToast('已退出强制横屏');
      } else {
        window.requestOneClickLandscape();
      }
    });
  }

  const onPhysicalOrientationSync = event => {
    // triggerViewportSync 会派发 resize，处理它时不可再派发同一个事件。
    syncVirtualLandscapeMetrics();
    if (isRealHardwareLandscape()) {
      if (window.isVirtualLandscape()) {
        window.exitVirtualLandscape();
      }
      if (rotOv) rotOv.classList.add('dismissed');
    } else if (window.isVirtualLandscape() && event?.target !== window) {
      triggerViewportSync();
    }
  };
  syncVirtualLandscapeMetrics();
  window.addEventListener('orientationchange', () => setTimeout(onPhysicalOrientationSync, 120));
  window.addEventListener('resize', onPhysicalOrientationSync);
  if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
    window.visualViewport.addEventListener('resize', onPhysicalOrientationSync);
  }
  function downloadWindowsDesktopShortcut() {
    const batLines = [
      '@echo off',
      'chcp 65001 >nul',
      'title 星蚀回响：断层协议 - 独立本地电脑客户端安装程序',
      'echo ==============================================================',
      'echo   星蚀回响：断层协议 (Eclipse Echo) 本地独立客户端安装程序',
      'echo   (下载完整本地客户端至指定磁盘，非网页链接！)',
      'echo ==============================================================',
      'echo.',
      'powershell -NoProfile -ExecutionPolicy Bypass -Command "' +
        '$ErrorActionPreference=\'SilentlyContinue\'; ' +
        '$drives = Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Free -gt 50MB } | Select-Object -ExpandProperty Name; ' +
        'Write-Host (\'检测到可用磁盘：\' + ($drives -join \', \')) -ForegroundColor Cyan; ' +
        '$defDrive = if ($drives -contains \'D\') { \'D\' } elseif ($drives -contains \'E\') { \'E\' } else { \'C\' }; ' +
        '$inp = Read-Host (\'请输入要安装的盘符（如 D、E、F，直接回车默认安装到 \' + $defDrive + \':\\EclipseEcho）\'); ' +
        '$drv = if ([string]::IsNullOrWhiteSpace($inp)) { $defDrive } else { $inp.Trim().Substring(0,1).ToUpper() }; ' +
        'if (-not (Test-Path ($drv + \':\\\'))) { Write-Host \'盘符不存在，已自动改用默认盘符\' -ForegroundColor Yellow; $drv = $defDrive }; ' +
        '$installDir = $drv + \':\\EclipseEcho\'; ' +
        'New-Item -ItemType Directory -Force -Path $installDir | Out-Null; ' +
        'New-Item -ItemType Directory -Force -Path ($installDir + \'\\Profile\') | Out-Null; ' +
        'Write-Host \'正在下载完整本地客户端与专属图标（约 1.9MB）...\' -ForegroundColor Yellow; ' +
        '$clientHtml = $installDir + \'\\EclipseEcho_Client.html\'; ' +
        '$ico = $installDir + \'\\app.ico\'; ' +
        'try { Invoke-WebRequest -Uri \'https://eclipse-echo-cn.ryanuu46.workers.dev/EclipseEcho_Client.html\' -OutFile $clientHtml -UseBasicParsing -TimeoutSec 25 } catch { Invoke-WebRequest -Uri \'https://sector-zero-game.onrender.com/EclipseEcho_Client.html\' -OutFile $clientHtml -UseBasicParsing -TimeoutSec 25 }; ' +
        'try { Invoke-WebRequest -Uri \'https://eclipse-echo-cn.ryanuu46.workers.dev/icons/app.ico\' -OutFile $ico -UseBasicParsing -TimeoutSec 10 } catch {}; ' +
        '$cands = @(' +
          '(Join-Path $env:ProgramFiles \'Google\\Chrome\\Application\\chrome.exe\'),' +
          '(Join-Path ${env:ProgramFiles(x86)} \'Google\\Chrome\\Application\\chrome.exe\'),' +
          '(Join-Path $env:LOCALAPPDATA \'Google\\Chrome\\Application\\chrome.exe\'),' +
          '(Join-Path ${env:ProgramFiles(x86)} \'Microsoft\\Edge\\Application\\msedge.exe\'),' +
          '(Join-Path $env:ProgramFiles \'Microsoft\\Edge\\Application\\msedge.exe\')' +
        '); ' +
        '$browser = $cands | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1; ' +
        '$runPs = $installDir + \'\\LaunchLocal.ps1\'; ' +
        '$psBody = @(\'$f = \"\' + $clientHtml + \'\"\', \'$b = \"\' + $browser + \'\"\', \'$p = \"\' + $installDir + \'\\Profile\"\', \'$l = New-Object System.Net.HttpListener\', \'$port = 41890\', \'while ($port -lt 41920) { try { $l.Prefixes.Clear(); $l.Prefixes.Add(\"http://127.0.0.1:$port/\"); $l.Start(); break } catch { $port++ } }\', \'$bytes = [System.IO.File]::ReadAllBytes($f)\', \'$url = \"http://127.0.0.1:$port/\"\', \'if ($b -and (Test-Path $b)) { $proc = Start-Process -FilePath $b -ArgumentList \"--app=$url --user-data-dir=`\"$p`\" --start-maximized\" -PassThru } else { Start-Process $url }\', \'$sw = [System.Diagnostics.Stopwatch]::StartNew()\', \'while ($l.IsListening) { if ($l.Pending) { } $ar = $l.BeginGetContext($null,$null); while (-not $ar.AsyncWaitHandle.WaitOne(250)) { if ($proc -and $proc.HasExited) { $l.Stop(); break }; if ($sw.Elapsed.TotalHours -gt 8) { $l.Stop(); break } }; if (-not $l.IsListening) { break }; try { $ctx = $l.EndGetContext($ar); $ctx.Response.ContentType = \"text/html; charset=utf-8\"; $ctx.Response.ContentLength64 = $bytes.Length; $ctx.Response.OutputStream.Write($bytes,0,$bytes.Length); $ctx.Response.OutputStream.Close() } catch {} }\') -join [Environment]::NewLine; ' +
        '[System.IO.File]::WriteAllText($runPs, $psBody, [System.Text.UTF8Encoding]::new($false)); ' +
        '$vbsPath = $installDir + \'\\星蚀回响客户端.vbs\'; ' +
        '$vbs = \'Set sh = CreateObject(\"WScript.Shell\")\' + [Environment]::NewLine + \'sh.Run \"powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"\"\' + $runPs + \'\"\"\", 0, False\'; ' +
        '[System.IO.File]::WriteAllText($vbsPath, $vbs, [System.Text.Encoding]::Unicode); ' +
        '$desk = [Environment]::GetFolderPath(\'Desktop\'); ' +
        '$lnkPath = Join-Path $desk \'星蚀回响.lnk\'; ' +
        '$ws = New-Object -ComObject WScript.Shell; ' +
        '$sc = $ws.CreateShortcut($lnkPath); ' +
        '$sc.TargetPath = \'wscript.exe\'; ' +
        '$sc.Arguments = \'\"\' + $vbsPath + \'\"\'; ' +
        '$sc.WorkingDirectory = $installDir; ' +
        'if (Test-Path $ico) { $sc.IconLocation = $ico + \',0\' }; ' +
        '$sc.Description = \'星蚀回响：断层协议 本地独立电脑客户端\'; ' +
        '$sc.Save(); ' +
        'Write-Host (\'✅ 本地独立客户端已安装到：\' + $installDir) -ForegroundColor Green; ' +
        'Write-Host (\'✅ 桌面快捷方式已创建（纯本地启动，非网页链接）：\' + $lnkPath) -ForegroundColor Green; ' +
        'Start-Process -FilePath \'wscript.exe\' -ArgumentList (\'\"\' + $vbsPath + \'\"\'); ' +
        'Start-Sleep -Seconds 2' +
      '"',
      'pause'
    ].join('\r\n');
    const blob = new Blob([batLines], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '安装星蚀回响电脑版.bat';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  if (installBtn) {
    installBtn.addEventListener('click', () => {
      const m = document.getElementById('app-download-modal');
      if (m) {
        const list = document.getElementById('app-dl-list');
        const macCard = document.getElementById('dl-card-mac');
        const isMacDesktop = (/Macintosh|Mac OS X/i.test(navigator.userAgent || '') || navigator.platform === 'MacIntel') && !(navigator.maxTouchPoints > 1);
        if (isMacDesktop && list && macCard && list.firstElementChild !== macCard) {
          list.insertBefore(macCard, list.firstElementChild);
        }
        m.classList.remove('hidden');
        if (window.GameAudio) GameAudio.uiClick();
      } else {
        window.open('download.html', '_blank');
      }
    });
  }
  ['btn-close-app-dl', 'btn-close-app-dl-2'].forEach(id => {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', () => {
      const m = document.getElementById('app-download-modal');
      if (m) m.classList.add('hidden');
    });
  });

  let attempts = 0;
  let _openingAutoTimer = null;
  let _openingLeaveTimer = null;

  window.playOpeningSplash = function (force = false) {
    const splash = document.getElementById('opening-splash');
    if (!splash) {
      document.body.classList.add('ee-lobby-ready');
      return;
    }
    let seen = false;
    try { seen = sessionStorage.getItem('ee_intro_seen') === '1'; } catch {}
    if (!force && seen) {
      splash.classList.add('hidden');
      splash.classList.remove('playing', 'leaving');
      document.body.classList.add('ee-lobby-ready');
      return;
    }
    try { sessionStorage.setItem('ee_intro_seen', '1'); } catch {}
    if (_openingAutoTimer) { clearTimeout(_openingAutoTimer); _openingAutoTimer = null; }
    if (_openingLeaveTimer) { clearTimeout(_openingLeaveTimer); _openingLeaveTimer = null; }

    document.body.classList.remove('ee-lobby-ready');
    splash.classList.remove('hidden', 'leaving', 'playing');
    requestAnimationFrame(() => requestAnimationFrame(() => splash.classList.add('playing')));

    const dismiss = () => {
      if (splash.classList.contains('hidden') || splash.classList.contains('leaving')) return;
      if (_openingAutoTimer) { clearTimeout(_openingAutoTimer); _openingAutoTimer = null; }
      splash.classList.add('leaving');
      document.body.classList.add('ee-lobby-ready');
      window.removeEventListener('keydown', onSkipKey);
      _openingLeaveTimer = setTimeout(() => {
        splash.classList.add('hidden');
        splash.classList.remove('playing', 'leaving');
      }, 480);
    };
    const onSkipKey = (e) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') dismiss();
    };
    splash.onclick = dismiss;
    window.addEventListener('keydown', onSkipKey);
    _openingAutoTimer = setTimeout(dismiss, 2100);
  };

  function finishBoot() {
    if (window._szBootFinished) return;
    window._szBootFinished = true;
    try { GameStorage.load(); } catch (e) { console.error('[boot] storage:', e); }
    try { GameUI.init(); } catch (e) { console.error('[boot] ui:', e); }
    try { if (window.GameAuth) GameAuth.init(); } catch (e) { console.error('[boot] auth:', e); }
    const badge = document.querySelector('.brand-badge');
    if (badge && !badge._replayBound) {
      badge._replayBound = true;
      badge.title = '点击重播极简开场动画';
      badge.style.cursor = 'pointer';
      badge.addEventListener('click', () => window.playOpeningSplash(true));
    }
    try { window.playOpeningSplash(false); } catch { document.body.classList.add('ee-lobby-ready'); }
    setTimeout(() => {
      const sp = document.getElementById('opening-splash');
      if (sp && !sp.classList.contains('hidden')) {
        sp.classList.add('hidden');
        sp.classList.remove('playing', 'leaving');
      }
      document.body.classList.add('ee-lobby-ready');
    }, 3500);
  }
  window._startBootAfterSkip = finishBoot;

  function boot() {
    if (typeof THREE !== 'undefined') {
      finishBoot();
      // Background non-blocking update check so slow mobile networks never hang startup
      setTimeout(() => { checkForAppUpdate(false).catch(() => {}); }, 250);
      return;
    }
    attempts++;
    if (attempts < 35) setTimeout(boot, 120);
    else {
      finishBoot();
      if (window.showUiToast) window.showUiToast('🚨 Three.js 3D 引擎加载较慢，已进入轻量模式。', 'error');
    }
  }
  boot();
});
