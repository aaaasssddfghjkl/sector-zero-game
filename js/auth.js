// Account Login / Register / Guest & Cloud Save Sync Module
window.GameAuth = (function () {
  const TOKEN_KEY = 'sector_zero_auth_token';
  const USER_KEY = 'sector_zero_auth_user';
  const UID_KEY = 'sector_zero_auth_uid';
  const GUEST_KEY = 'sector_zero_guest_chosen';

  let token = localStorage.getItem(TOKEN_KEY) || '';
  let username = localStorage.getItem(USER_KEY) || '';
  let uid = Number(localStorage.getItem(UID_KEY) || 0) || 0;
  let syncTimer = null;
  let syncInFlight = false;
  let syncDirty = false;
  let syncAttempts = 0;

  function apiBase() {
    if (window.GameNet && GameNet.getFastestHttpOrigin) {
      return GameNet.getFastestHttpOrigin();
    }
    if (location.protocol === 'https:' || location.protocol === 'http:') {
      return location.origin;
    }
    return 'https://eclipse-echo-cn.ryanuu46.workers.dev';
  }

  function getDisplayName() {
    const save = (window.GameStorage && GameStorage.get) ? GameStorage.get() : null;
    const saveNick = (save && save.nickname) || '';
    if (saveNick && window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(saveNick)) {
      const safe = GameData.makeViolationNickname ? GameData.makeViolationNickname() : ('违规昵称' + Math.floor(10000 + Math.random() * 90000));
      save.nickname = safe;
      if (GameStorage.save) GameStorage.save();
      return safe;
    }
    if (saveNick && saveNick !== '特工-001') return saveNick;
    const fb = saveNick || username;
    if (fb && window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(fb)) {
      return GameData.makeViolationNickname ? GameData.makeViolationNickname() : ('违规昵称' + Math.floor(10000 + Math.random() * 90000));
    }
    return fb;
  }

  function updateAccountPill() {
    const btn = document.getElementById('btn-account-pill');
    if (!btn) return;
    if (token && username) {
      const displayName = getDisplayName();
      btn.textContent = uid ? `👤 ${displayName} (UID:${uid})` : `👤 ${displayName} (☁️云存档)`;
      btn.classList.add('logged-in');
    } else {
      btn.textContent = '登录 / 注册';
      btn.classList.remove('logged-in');
    }
  }

  function showAuthModal(mode = 'login') {
    const modal = document.getElementById('auth-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    switchAuthTab(mode);
    const err = document.getElementById('auth-error');
    if (err) err.textContent = '';
  }

  function hideAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) modal.classList.add('hidden');
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function switchAuthTab(mode) {
    const tLogin = document.getElementById('auth-tab-login');
    const tReg = document.getElementById('auth-tab-reg');
    const nickRow = document.getElementById('auth-nick-row');
    const pChk = document.getElementById('auth-privacy-check');
    if (pChk) {
      pChk.checked = localStorage.getItem('eclipse_privacy_accepted') === '1';
    }
    const submitBtn = document.getElementById('btn-auth-submit');
    if (!tLogin || !tReg) return;
    const isReg = mode === 'register';
    tLogin.classList.toggle('active', !isReg);
    tReg.classList.toggle('active', isReg);
    if (nickRow) nickRow.classList.toggle('hidden', !isReg);
    if (submitBtn) {
      submitBtn.textContent = isReg ? '📝 注册并进入游戏' : '🔑 登录并同步云存档';
      submitBtn.dataset.mode = mode;
    }
  }

  async function submitAuth() {
    const submitBtn = document.getElementById('btn-auth-submit');
    const mode = (submitBtn && submitBtn.dataset.mode) || 'login';
    const u = (document.getElementById('auth-username').value || '').trim();
    const p = (document.getElementById('auth-password').value || '').trim();
    const n = (document.getElementById('auth-nickname').value || '').trim();
    const err = document.getElementById('auth-error');

    const pChk = document.getElementById('auth-privacy-check');
    if (pChk && !pChk.checked) {
      if (err) { err.style.color = 'var(--red)'; err.textContent = '请先勾选同意《隐私政策》后再登录或注册。'; }
      return;
    }
    localStorage.setItem('eclipse_privacy_accepted', '1');
    if (!u || !p) {
      if (err) err.textContent = '请输入账号和密码。';
      return;
    }
    const targetNick = n || u;
    if (mode === 'register' && window.GameData && GameData.isBlockedNickname && (GameData.isBlockedNickname(n) || GameData.isBlockedNickname(u) || GameData.isBlockedNickname(targetNick))) {
      const reason = (GameData.getNicknameBlockReason && (GameData.getNicknameBlockReason(n) || GameData.getNicknameBlockReason(u) || GameData.getNicknameBlockReason(targetNick))) || '该昵称或账号包含系统屏蔽词，请更换其他名称。';
      if (err) { err.style.color = 'var(--red)'; err.textContent = reason; }
      return;
    }
    if (err) { err.style.color = 'var(--cyan)'; err.textContent = '正在连接账号服务器…'; }

    try {
      const endpoint = mode === 'register' ? '/api/register' : '/api/login';
      // New registration ALWAYS starts with a fresh clean account (never inherits old local save or allows free rename!)
      const payload = mode === 'register'
        ? { username: u, password: p, nickname: n || u }
        : { username: u, password: p };

      const resp = await fetch(apiBase() + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        if (err) { err.style.color = 'var(--red)'; err.textContent = data.message || '操作失败，请重试。'; }
        return;
      }

      token = data.token;
      username = data.username;
      uid = Number(data.uid) || 0;
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, username);
      if (uid) localStorage.setItem(UID_KEY, String(uid));
      localStorage.removeItem(GUEST_KEY);

      if (mode === 'register') {
        if (GameStorage.resetForNewAccount) GameStorage.resetForNewAccount(data.nickname || username);
        scheduleCloudSync();
      } else if (data.saveData && typeof data.saveData === 'object') {
        GameStorage.applyCloudSave(data.saveData);
      } else if (GameStorage.resetForNewAccount) {
        GameStorage.resetForNewAccount(data.nickname || username);
      }

      updateAccountPill();
      hideAuthModal();
      if (window.GameNet && GameNet.identifyAuth) GameNet.identifyAuth();
      if (window.GameUI) {
        if (GameUI.syncGmPortalVisibility) GameUI.syncGmPortalVisibility();
        GameUI.refreshLobby();
        if (GameUI.refreshFriendsBadge) GameUI.refreshFriendsBadge();
        if (GameUI.openModeGateway) GameUI.openModeGateway(true);
        if (GameUI.promptFirstTimeOnboarding) GameUI.promptFirstTimeOnboarding();
      }
      const nickInput = document.getElementById('mp-nickname');
      if (nickInput) nickInput.value = GameStorage.get().nickname || username;
      GameAudio.extractSuccess();
    } catch (e) {
      if (err) { err.style.color = 'var(--red)'; err.textContent = '无法连接云端账号服务器（可能正在唤醒，请 10 秒后重试或先点游客试玩）。'; }
    }
  }

  function logout() {
    clearTimeout(syncTimer);
    syncTimer = null;
    syncDirty = false;
    syncAttempts = 0;
    token = '';
    username = '';
    uid = 0;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(UID_KEY);
    ['btn-open-gm-admin-page', 'btn-open-gm-grant', 'gm-grant-modal'].forEach(id => {
      const n = document.getElementById(id);
      if (n) n.classList.add('hidden');
    });
    if (window.GameUI && GameUI.syncGmPortalVisibility) GameUI.syncGmPortalVisibility();
    updateAccountPill();
    showAuthModal('login');
  }

  let forceLogoutPending = false;
  function handleForceLogout(reason) {
    if (forceLogoutPending || !token) return;
    forceLogoutPending = true;
    logout();
    if (window.showUiToast) window.showUiToast(reason || '⚠️ 您的账号信息或登录状态已变更，请重新登录！', 'warn');
    forceLogoutPending = false;
  }

  function scheduleCloudSync(delay = 800) {
    if (!token) return;
    syncDirty = true;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(flushCloudSync, delay);
  }

  async function flushCloudSync() {
    if (!token || !syncDirty || syncInFlight) return;
    syncInFlight = true;
    syncDirty = false;
    try {
      const resp = await fetch(apiBase() + '/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, saveData: GameStorage.get() })
      });
      if (resp.status === 401) {
        const d = await resp.json().catch(() => ({}));
        if (d && d.kicked) handleForceLogout(d.message);
        syncDirty = false;
      } else if (!resp.ok) {
        throw new Error(`Cloud save failed (HTTP ${resp.status})`);
      } else {
        syncAttempts = 0;
      }
    } catch (error) {
      syncDirty = true;
      syncAttempts++;
      if (syncAttempts === 3 && window.showUiToast) {
        window.showUiToast('云端存档暂时无法同步，正在自动重试。', 'warn');
      }
    } finally {
      syncInFlight = false;
      if (syncDirty) {
        const retryDelay = Math.min(30000, 1000 * (2 ** Math.min(syncAttempts, 5)));
        scheduleCloudSync(syncAttempts ? retryDelay : 800);
      }
    }
  }

  function startSessionWatchdog() {
    if (startSessionWatchdog._started) return;
    startSessionWatchdog._started = true;
    setInterval(async () => {
      if (!token) return;
      try {
        const resp = await fetch(apiBase() + '/api/me?token=' + encodeURIComponent(token));
        if (resp.status === 401) {
          const d = await resp.json().catch(() => ({}));
          handleForceLogout((d && d.message) || '⚠️ 您的账号 ID 或密码已被管理员修改，请重新登录！');
        } else if (resp.ok) {
          const d = await resp.json().catch(() => null);
          if (d && d.ok) {
            if (d.uid && Number(d.uid) !== uid) {
              uid = Number(d.uid) || 0;
              localStorage.setItem(UID_KEY, String(uid));
              updateAccountPill();
            }
            if (d.nickname) {
              const safeD = (window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(d.nickname))
                ? (GameData.makeViolationNickname ? GameData.makeViolationNickname() : ('违规昵称' + Math.floor(10000 + Math.random() * 90000)))
                : d.nickname;
              if (GameStorage.get().nickname !== safeD) {
                GameStorage.get().nickname = safeD;
                GameStorage.save();
                updateAccountPill();
              }
            }
          }
        }
      } catch { }
    }, 15000);
  }

  async function init() {
    updateAccountPill();

    const pill = document.getElementById('btn-account-pill');
    const accModal = document.getElementById('account-menu-modal');
    const accTitle = document.getElementById('account-menu-title');
    const accSub = document.getElementById('account-menu-sub');
    const accRenameBtn = document.getElementById('btn-acc-rename');
    const accLogoutBtn = document.getElementById('btn-acc-logout');
    const accDeleteBtn = document.getElementById('btn-acc-delete');
    const accCloseBtn = document.getElementById('btn-acc-close');

    if (pill) {
      pill.addEventListener('click', () => {
        GameAudio.uiClick();
        if (token && username && accModal) {
          const displayName = getDisplayName();
          if (accTitle) accTitle.textContent = `👤 ${displayName}`;
          if (accSub) accSub.innerHTML = `UID：<b style="color:var(--cyan);font-family:Consolas,monospace;font-size:14px;">${escHtml(uid || '同步中')}</b> · 登录账号：${escHtml(username)} · 云存档自动同步中`;
          if (window.GameUI && GameUI.syncGmPortalVisibility) GameUI.syncGmPortalVisibility();
          accModal.classList.remove('hidden');
        } else {
          showAuthModal('login');
        }
      });
    }
    if (accRenameBtn) {
      accRenameBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        if (accModal) accModal.classList.add('hidden');
        if (window.GameUI && GameUI.openRenameModal) GameUI.openRenameModal();
      });
    }
    if (accLogoutBtn) {
      accLogoutBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        if (accModal) accModal.classList.add('hidden');
        logout();
      });
    }
    if (accDeleteBtn) {
      accDeleteBtn.addEventListener('click', async () => {
        GameAudio.uiClick();
        if (!token) return;
        const ok1 = window.showUiConfirm
          ? await window.showUiConfirm('⚠️ 危险操作：确定要永久注销并删除你的账号吗？\n删除后所有云端存档、仓库、皮肤与排行榜记录将永久清除且无法找回！', { title: '永久注销账号', confirmText: '确认永久注销', danger: true })
          : false;
        if (!ok1) return;
        try {
          const resp = await fetch(apiBase() + '/api/delete_account', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token })
          });
          const data = await resp.json();
          if (resp.ok && data.ok) {
            if (accModal) accModal.classList.add('hidden');
            localStorage.removeItem('sector_zero_save_v2');
            if (window.showUiToast) window.showUiToast('✅ 你的账号及所有云端数据已永久删除。', 'success');
            logout();
          } else {
            if (window.showUiToast) window.showUiToast(data.message || '注销失败，请稍后重试。', 'error');
          }
        } catch {
          if (window.showUiToast) window.showUiToast('无法连接服务器完成注销，请检查网络。', 'error');
        }
      });
    }
    if (accCloseBtn) {
      accCloseBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        if (accModal) accModal.classList.add('hidden');
      });
    }

    const tLogin = document.getElementById('auth-tab-login');
    const tReg = document.getElementById('auth-tab-reg');
    if (tLogin) tLogin.addEventListener('click', () => switchAuthTab('login'));
    if (tReg) tReg.addEventListener('click', () => switchAuthTab('register'));

    const authNickInp = document.getElementById('auth-nickname');
    if (authNickInp) {
      authNickInp.addEventListener('input', () => {
        if (window.GameData && GameData.getNicknameBlockReason) {
          const reason = GameData.getNicknameBlockReason(authNickInp.value);
          if (err && reason) {
            err.style.color = 'var(--red)';
            err.textContent = reason;
          } else if (err && err.style.color === 'var(--red)') {
            err.textContent = '';
          }
        }
      });
    }

    const pChk = document.getElementById('auth-privacy-check');
    if (pChk) {
      pChk.checked = localStorage.getItem('eclipse_privacy_accepted') === '1';
      window.addEventListener('focus', () => {
        if (localStorage.getItem('eclipse_privacy_accepted') === '1') pChk.checked = true;
      });
    }
    const submitBtn = document.getElementById('btn-auth-submit');
    if (submitBtn) submitBtn.addEventListener('click', submitAuth);

    const guestBtn = document.getElementById('btn-auth-guest');
    if (guestBtn) {
      guestBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        localStorage.setItem(GUEST_KEY, '1');
        hideAuthModal();
        if (window.GameUI && GameUI.promptFirstTimeOnboarding) GameUI.promptFirstTimeOnboarding();
        else if (window.GameUI && GameUI.openTutorialModal) GameUI.openTutorialModal(false);
      });
    }

    startSessionWatchdog();
    // Commercial-game launch flow:
    // - If previously logged in / registered (saved token): auto-verify & jump straight into account!
    // - If never logged in / logged out / token expired: immediately show Login / Register launch screen!
    if (token) {
      try {
        const resp = await fetch(apiBase() + '/api/me?token=' + encodeURIComponent(token));
        const data = await resp.json();
        if (resp.ok && data.ok) {
          username = data.username;
          if (data.uid) { uid = Number(data.uid) || 0; localStorage.setItem(UID_KEY, String(uid)); }
          localStorage.setItem(USER_KEY, username);
          if (data.saveData) GameStorage.applyCloudSave(data.saveData);
          const localNick = GameStorage.get().nickname;
          if (localNick && window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(localNick)) {
            GameStorage.get().nickname = GameData.makeViolationNickname ? GameData.makeViolationNickname() : ('违规昵称' + Math.floor(10000 + Math.random() * 90000));
            GameStorage.save();
            scheduleCloudSync();
          } else if (data.nickname && (!localNick || localNick === '特工-001' || /^行者-\d+$/.test(localNick))) {
            GameStorage.get().nickname = (window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(data.nickname))
              ? (GameData.makeViolationNickname ? GameData.makeViolationNickname() : ('违规昵称' + Math.floor(10000 + Math.random() * 90000)))
              : data.nickname;
            GameStorage.save();
          }
          const nickInput = document.getElementById('mp-nickname');
          if (nickInput) nickInput.value = getDisplayName();
          updateAccountPill();
          hideAuthModal();
          if (window.GameNet && GameNet.identifyAuth) GameNet.identifyAuth();
          if (window.GameUI) {
            if (GameUI.syncGmPortalVisibility) GameUI.syncGmPortalVisibility();
            GameUI.refreshLobby();
            if (GameUI.refreshFriendsBadge) GameUI.refreshFriendsBadge();
            if (GameUI.openModeGateway) GameUI.openModeGateway(false);
            if (GameUI.promptFirstTimeOnboarding) GameUI.promptFirstTimeOnboarding();
          }
          return;
        } else if (resp.status === 401) {
          // Stale, kicked, or deleted account -> prompt if kicked, then force fresh login/register
          const kickedMsg = data && data.kicked ? data.message : '';
          token = '';
          username = '';
          uid = 0;
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          localStorage.removeItem(UID_KEY);
          updateAccountPill();
          showAuthModal('login');
          if (kickedMsg && window.showUiToast) {
            window.showUiToast(kickedMsg, 'warn');
          }
          return;
        }
      } catch {
        // Offline / server cold-start with cached account -> allow direct entry into cached account
        if (username) {
          updateAccountPill();
          hideAuthModal();
          if (window.GameNet && GameNet.identifyAuth) GameNet.identifyAuth();
          if (window.GameUI) {
            if (GameUI.syncGmPortalVisibility) GameUI.syncGmPortalVisibility();
            GameUI.refreshLobby();
            if (GameUI.refreshFriendsBadge) GameUI.refreshFriendsBadge();
            if (GameUI.openModeGateway) GameUI.openModeGateway(false);
            if (GameUI.promptFirstTimeOnboarding) GameUI.promptFirstTimeOnboarding();
          }
          return;
        }
      }
    }
    // No saved account -> always open Login / Register launch screen
    showAuthModal('login');
  }

  return { init, showAuthModal, scheduleCloudSync, updateAccountPill, getToken: () => token, isLoggedIn: () => !!token, getUsername: () => username, getUid: () => uid, getDisplayName };
})();
