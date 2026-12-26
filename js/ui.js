// Lobby UI, Stash, Black Market, 3D Skin Workshop, and Tarkov-Style Grid Inventory
window.GameUI = (function () {
  function uiIcon(id, cls = '') {
    return `<svg class="ui-ico${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#${id}"/></svg>`;
  }
  window.uiIcon = uiIcon;

  // ==================== Build 289: 統一圖片/3D 資源載入骨架、零破圖兜底與重試管理器 ====================
  const GameAssetUI = (function () {
    function appendRetryParam(url) {
      const clean = String(url || '').replace(/([?&])r=\d+/g, '$1').replace(/[?&]$/, '');
      if (!clean) return '';
      return clean + (clean.includes('?') ? '&' : '?') + 'r=' + Date.now();
    }

    function clearRetryChip(box) {
      if (!box) return;
      const chip = box.querySelector(':scope > .asset-retry-chip');
      if (chip) chip.remove();
    }

    function ensureRetryChip(box, img) {
      if (!box || !img || box.querySelector(':scope > .asset-retry-chip')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'asset-retry-chip';
      btn.title = '图片加载失败，点击重试';
      btn.setAttribute('aria-label', '重试加载图片');
      btn.textContent = '↻';
      btn.addEventListener('click', e => {
        e.stopPropagation();
        e.preventDefault();
        retryImg(img);
      });
      box.appendChild(btn);
    }

    function onLoad(img) {
      if (!img) return;
      img.dataset.szAssetManaged = '1';
      if (img.naturalWidth <= 0) return onError(img);
      img.classList.remove('is-broken');
      img.classList.add('loaded');
      const box = img.closest('.item-3d-wrap, .asset-media-box');
      if (box) {
        box.classList.remove('asset-loading', 'asset-failed', 'thumb-fallback');
        box.classList.add('thumb-ready');
        clearRetryChip(box);
      }
    }

    function retryImg(img) {
      if (!img) return;
      const orig = img.dataset.origSrc || img.getAttribute('src') || '';
      if (!orig) return;
      delete img.dataset.fbUsed;
      delete img.dataset.retried;
      img.classList.remove('is-broken', 'loaded');
      const box = img.closest('.item-3d-wrap, .asset-media-box');
      if (box) {
        box.classList.remove('asset-failed', 'thumb-fallback', 'thumb-ready');
        box.classList.add('asset-loading');
        clearRetryChip(box);
      }
      img.src = appendRetryParam(orig);
    }

    function onError(img) {
      if (!img) return;
      img.dataset.szAssetManaged = '1';
      const orig = img.dataset.origSrc || img.getAttribute('src') || '';
      if (orig && !img.dataset.origSrc) img.dataset.origSrc = orig;

      // 1. 若有備援靜態圖（例如胸掛 PNG -> SVG），優先切換一次
      const fbSrc = img.dataset.fbSrc || '';
      if (fbSrc && !img.dataset.fbUsed) {
        img.dataset.fbUsed = '1';
        img.src = fbSrc;
        return;
      }

      // 2. 弱網瞬斷自動重試一次（帶 r= 穿透 SW 快取）
      if (orig && !img.dataset.retried && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        img.dataset.retried = '1';
        setTimeout(() => {
          if (!img.isConnected) return;
          if (img.complete && img.naturalWidth > 0) return onLoad(img);
          img.src = appendRetryParam(orig);
        }, 650);
        return;
      }

      // 3. 終極兜底：徹底隱藏破損 <img>，顯露內聯向量圖並視需要提供重試鈕（絕不出現瀏覽器小破圖示）
      img.classList.remove('loaded');
      img.classList.add('is-broken');
      const icoId = img.dataset.iconFallback || '';
      if (icoId && !img.dataset.iconReplaced) {
        img.dataset.iconReplaced = '1';
        const wrap = document.createElement('span');
        wrap.className = img.className.replace(/\bis-broken\b/g, '').trim() + ' zt-ico-fallback';
        wrap.innerHTML = uiIcon(icoId);
        img.insertAdjacentElement('afterend', wrap);
      }
      const box = img.closest('.item-3d-wrap, .asset-media-box');
      if (box) {
        box.classList.remove('asset-loading', 'thumb-ready');
        box.classList.add('asset-failed', 'thumb-fallback');
        if (img.dataset.retryable === '1') ensureRetryChip(box, img);
      }
    }

    function syncStageStatus(hostEl, mode, text, onRetry) {
      if (!hostEl) return;
      let pill = hostEl.querySelector(':scope > .stage-asset-pill');
      if (!mode || mode === 'ready') {
        if (pill) pill.remove();
        hostEl.classList.remove('asset-loading');
        return;
      }
      if (!pill) {
        pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'stage-asset-pill';
        hostEl.appendChild(pill);
      }
      const isErr = mode === 'error';
      pill.classList.toggle('is-error', isErr);
      hostEl.classList.toggle('asset-loading', mode === 'loading');
      pill.innerHTML = `<i class="stage-dot"></i><span>${escHtml(text || (isErr ? '3D 模型加载失败 · 点击重试' : '3D 模型载入中…'))}</span>`;
      pill.onclick = isErr && typeof onRetry === 'function' ? (e => { e.stopPropagation(); onRetry(); }) : null;
    }

    // 全域捕獲層安全網：確保全站任何未手動綁定 onerror 的 <img> 均不會留下原生破圖小圖示
    if (typeof document !== 'undefined' && !window._szImgCaptureBound) {
      window._szImgCaptureBound = true;
      document.addEventListener('load', e => {
        const el = e.target;
        if (!el || el.tagName !== 'IMG') return;
        if (el.dataset.szAssetManaged || el.closest('.item-3d-wrap, .asset-media-box')) onLoad(el);
      }, true);
      document.addEventListener('error', e => {
        const el = e.target;
        if (!el || el.tagName !== 'IMG') return;
        if (el.dataset.szAssetManaged) return;
        const onerrAttr = el.getAttribute('onerror') || '';
        if (onerrAttr.includes('walkerIconFallback') || onerrAttr.includes('GameAssetUI')) return;
        onError(el);
      }, true);
    }

    return { onLoad, onError, retryImg, syncStageStatus, appendRetryParam };
  })();
  window.GameAssetUI = GameAssetUI;

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function showUiToast(msg, tone) {
    try {
      const text = String(msg == null ? '' : msg).trim();
      if (!text) return;
      let stack = document.getElementById('ui-toast-stack');
      if (!stack) {
        stack = document.createElement('div');
        stack.id = 'ui-toast-stack';
        stack.className = 'ui-toast-stack';
        stack.setAttribute('aria-live', 'polite');
        document.body.appendChild(stack);
      }
      let resolvedTone = tone;
      if (resolvedTone === 'warning') resolvedTone = 'warn';
      else if (resolvedTone === 'danger') resolvedTone = 'error';
      if (!resolvedTone) {
        if (/失败|失敗|无法|無法|错误|錯誤|屏蔽|失效|非法|封禁|异常|異常|无效|無效|超时|超時|断开|斷開|拒绝|拒絕|崩溃|崩潰/.test(text)) resolvedTone = 'error';
        else if (/⚠️|🚨|不足|不够|不夠|钱不够|錢不夠|缺少|缺失|暂无|暫無|请先|請先|请输入|請輸入|仅限|僅限|已满|已滿|上限|未配备|未配備|未装备|未裝備|未解锁|未解鎖|未拥有|未擁有|尚未|无权|無權|未登录|未登入|超重|超限|冷却中|冷卻中|已过期|已過期|没有|沒有|至少|不可|不能|禁止/.test(text)) resolvedTone = 'warn';
        else if (/✅|🎉|👑|📥|📮|成功|已装备|已复制|已开启|已保存|已发放|已解锁|恭喜|升级/.test(text)) resolvedTone = 'success';
        else resolvedTone = 'info';
      }
      while (stack.children.length >= 4) {
        if (stack.firstChild && stack.firstChild._dismissNow) stack.firstChild._dismissNow();
        else if (stack.firstChild) stack.firstChild.remove();
        else break;
      }
      const el = document.createElement('div');
      el.className = `ui-toast toast-${resolvedTone}`;
      el.textContent = text;
      let gone = false;
      const removeEl = () => {
        if (gone) return;
        gone = true;
        clearTimeout(timer);
        el.classList.remove('show');
        el.classList.add('leaving');
        setTimeout(() => { try { el.remove(); } catch {} }, 190);
      };
      el._dismissNow = () => {
        if (gone) return;
        gone = true;
        clearTimeout(timer);
        try { el.remove(); } catch {}
      };
      const ttl = text.length > 36 ? 4400 : 3200;
      const timer = setTimeout(removeEl, ttl);
      el.addEventListener('click', removeEl);
      stack.appendChild(el);
      requestAnimationFrame(() => el.classList.add('show'));
    } catch { }
  }
  if (typeof window !== 'undefined') window.showUiToast = showUiToast;
  const showToast = showUiToast;
  const alert = (msg) => showUiToast(msg);
  // 各模式排位分。0 分就是 0 分，不能当成没有资料
  const allRanks = save => Object.fromEntries(['extraction', 'arena', 'bomb', 'br'].map(k => [k, GameStorage.rankOf(k, save)]));
  const pts100 = v => { const n = Number(v ?? 100); return Number.isFinite(n) ? n : 100; };

  let _activeDialogResolver = null;
  let _activeDialogCancelVal = false;
  function showUiDialogInternal(isPrompt, message, defaultVal = '', opts = {}) {
    return new Promise(resolve => {
      const modal = document.getElementById('ui-dialog-modal');
      if (!modal) {
        resolve(isPrompt ? null : false);
        return;
      }
      if (_activeDialogResolver) {
        const prevResolve = _activeDialogResolver;
        const prevVal = _activeDialogCancelVal;
        _activeDialogResolver = null;
        try { prevResolve(prevVal); } catch {}
      }
      const kickerEl = document.getElementById('ui-dialog-kicker');
      const titleEl = document.getElementById('ui-dialog-title');
      const msgEl = document.getElementById('ui-dialog-msg');
      const inpEl = document.getElementById('ui-dialog-input');
      const okBtn = document.getElementById('btn-ui-dialog-ok');
      const cancelBtn = document.getElementById('btn-ui-dialog-cancel');
      if (kickerEl) kickerEl.textContent = opts.kicker || (opts.danger ? 'CRITICAL ACTION // 危险操作' : (isPrompt ? 'TACTICAL INPUT // 输入确认' : 'TACTICAL CONFIRMATION'));
      if (titleEl) titleEl.textContent = opts.title || (isPrompt ? '输入信息' : '确认操作');
      if (msgEl) msgEl.textContent = String(message == null ? '' : message);
      if (okBtn) {
        okBtn.textContent = opts.confirmText || '确认';
        okBtn.classList.toggle('btn-danger-solid', !!opts.danger);
      }
      if (cancelBtn) cancelBtn.textContent = opts.cancelText || '取消';
      if (inpEl) {
        inpEl.classList.toggle('hidden', !isPrompt);
        inpEl.value = isPrompt ? String(defaultVal == null ? '' : defaultVal) : '';
        inpEl.maxLength = opts.maxLength || 32;
        inpEl.placeholder = opts.placeholder || '';
      }
      const cancelVal = isPrompt ? null : false;
      _activeDialogCancelVal = cancelVal;
      let settled = false;
      const finish = (val) => {
        if (settled) return;
        settled = true;
        if (_activeDialogResolver === finish) _activeDialogResolver = null;
        modal.classList.add('hidden');
        okBtn && okBtn.removeEventListener('click', onOk);
        cancelBtn && cancelBtn.removeEventListener('click', onCancel);
        modal.removeEventListener('click', onBackdrop);
        window.removeEventListener('keydown', onKeyDown, true);
        resolve(val);
      };
      _activeDialogResolver = finish;
      const onOk = () => {
        try { GameAudio && GameAudio.uiClick && GameAudio.uiClick(); } catch {}
        finish(isPrompt ? (inpEl ? inpEl.value : '') : true);
      };
      const onCancel = () => {
        try { GameAudio && GameAudio.uiClick && GameAudio.uiClick(); } catch {}
        finish(cancelVal);
      };
      const onBackdrop = (e) => {
        if (e.target === modal) onCancel();
      };
      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        } else if (e.key === 'Enter' && (!isPrompt || document.activeElement === inpEl)) {
          e.preventDefault();
          e.stopPropagation();
          onOk();
        }
      };
      okBtn && okBtn.addEventListener('click', onOk);
      cancelBtn && cancelBtn.addEventListener('click', onCancel);
      modal.addEventListener('click', onBackdrop);
      window.addEventListener('keydown', onKeyDown, true);
      modal.classList.remove('hidden');
      requestAnimationFrame(() => {
        if (isPrompt && inpEl) {
          inpEl.focus();
          inpEl.select();
        } else if (okBtn) {
          okBtn.focus();
        }
      });
    });
  }
  function showUiConfirm(message, opts = {}) {
    return showUiDialogInternal(false, message, '', opts);
  }
  function showUiPrompt(message, defaultVal = '', opts = {}) {
    return showUiDialogInternal(true, message, defaultVal, opts);
  }
  if (typeof window !== 'undefined') {
    window.showUiConfirm = showUiConfirm;
    window.showUiPrompt = showUiPrompt;
  }

  let selectedMode = 'extraction';
  let selectedMapId = 'cargo_bay';
  let selectedExtractDiff = 'stable';
  function ensureValidExtractDiff(mapId) {
    const m = (GameData.MAPS && GameData.MAPS[mapId]) || (GameData.MAPS && GameData.MAPS.cargo_bay) || {};
    const allowed = Array.isArray(m.difficulties) && m.difficulties.length ? m.difficulties : ['stable'];
    if (!allowed.includes(selectedExtractDiff)) selectedExtractDiff = allowed[0];
    return selectedExtractDiff;
  }
  function renderExtractDifficultyUI(mapId) {
    const mId = mapId || ((document.getElementById('mp-create-map') && document.getElementById('mp-create-map').value) || selectedMapId || 'cargo_bay');
    const m = (GameData.MAPS && GameData.MAPS[mId]) || (GameData.MAPS && GameData.MAPS.cargo_bay);
    if (!m) return;
    const diffId = ensureValidExtractDiff(m.id);
    const pillsEl = document.getElementById('mp-diff-pills');
    const intelEl = document.getElementById('mp-boss-intel');
    const diffs = GameData.EXTRACTION_DIFFICULTIES || {};
    const allowed = Array.isArray(m.difficulties) && m.difficulties.length ? m.difficulties : ['stable'];
    renderMapPick(m.id);
    if (pillsEl) {
      pillsEl.innerHTML = allowed.map(dKey => {
        const d = diffs[dKey] || { id: dKey, label: dKey, color: '#38d986' };
        const act = dKey === diffId;
        const st = act ? `border-color:${d.color};background:${d.color}28;color:${d.color};box-shadow:0 0 10px ${d.color}44;` : `border-color:${d.color}44;color:#cbd5e1;`;
        return `<button type="button" class="sq-pill ${act ? 'active' : ''}" data-diff-id="${dKey}" style="${st}">${d.label.split(' ')[0]} ${d.short || ''}</button>`;
      }).join('');
      pillsEl.querySelectorAll('button[data-diff-id]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          GameAudio.uiClick();
          selectedExtractDiff = btn.dataset.diffId || allowed[0];
          renderExtractDifficultyUI(m.id);
          renderMapSelector();
          syncLobbyDeployCorner();
        });
      });
    }
    if (intelEl) {
      const d = diffs[diffId] || {};
      let econHtml = '';
      if (GameStorage.getExtractionEconomyQuote) {
        const q = GameStorage.getExtractionEconomyQuote(diffId);
        const t = q.tier;
        if (t && t.insurable) {
          econHtml = `<br><span class="econ-insure-toggle${q.insured ? ' on' : ''}" data-econ-insure="1" role="button" tabindex="0">🛡️ 高阶战备保险：${q.insured ? '已投保' : '未投保'}（点击切换）</span> · 保费 ✦${q.premium.toLocaleString()} · 阵亡赔付 ✦${q.payout.toLocaleString()} · 磨损 ${Math.round(t.wearGearRate * 100)}%＋遗物回收 ${Math.round(t.haulTaxRate * 100)}%`;
        } else if (t && (t.wearGearRate || t.haulTaxRate)) {
          econHtml = `<br><span style="color:#94a3b8;">🛠️ 撤离磨损回收：装备 ${(t.wearGearRate * 100).toFixed(1)}%＋遗物 ${Math.round(t.haulTaxRate * 100)}%（上限为带出估值 25%）</span>`;
        }
      }
      intelEl.dataset.mapId = m.id;
      intelEl.innerHTML = `<span style="color:${m.bossAccent || '#ffd038'};font-weight:700;">${m.bossName || '首领'}</span> · 战技：<b style="color:#e2e8f0;">${m.bossSkillName || '首领技能'}</b><br><span style="color:${d.color || '#94a3b8'};">[${d.label || diffId}]</span> ${d.desc || ''} · 赏金×${d.rewardMult || 1} / 段位×${d.rankMult || 1}${econHtml}`;
      if (!intelEl.__econBound) {
        intelEl.__econBound = true;
        intelEl.addEventListener('click', e => {
          const tg = e.target && e.target.closest ? e.target.closest('[data-econ-insure]') : null;
          if (!tg || !GameStorage.setHighTierInsurance) return;
          e.stopPropagation();
          GameAudio.uiClick();
          const on = GameStorage.setHighTierInsurance(!GameStorage.getEcon().insureHighTier);
          showToast(on ? '🛡️ 已开启高阶战备保险：Ⅲ/Ⅳ 阶阵亡可获装备理赔，成功撤离时收取保费' : '⚠️ 已关闭高阶战备保险：阵亡将无任何理赔');
          renderExtractDifficultyUI(intelEl.dataset.mapId || undefined);
        });
      }
    }
  }
  let selectedSquadSize = 4;
  let lobbyAutoFill = true;
  let lobbySquadMembers = [];
  let hero3dTeammates = [];
  let hero3dTeammateKey = '';
  function getModeRankPolicy(qMode) {
    const sv = GameStorage.get();
    const rankedOn = sv.rankedEnabled !== false;
    const rkKey = (qMode === 'arena' || qMode === 'bomb' || qMode === 'br')
      ? qMode
      : (qMode === 'duel' ? 'arena' : 'extraction');
    const rp = (sv.stats && sv.stats.rankByMode && typeof sv.stats.rankByMode[rkKey] === 'number')
      ? sv.stats.rankByMode[rkKey]
      : ((sv.stats && typeof sv.stats.rankPoints === 'number') ? sv.stats.rankPoints : 100);
    return GameData.getRankAiPolicy ? GameData.getRankAiPolicy(qMode, rp, rankedOn) : {
      tierName: '微尘行者', tierIcon: '✦', rp, ranked: rankedOn, aiRatio: 1, queueWaitSec: qMode === 'duel' ? 6 : 8, allowAiMatch: true, allowAiTeammates: true
    };
  }
  function tryPeakRankRealMatchLaunch(m) {
    const policy = getModeRankPolicy(m);
    if (!(policy.ranked && !policy.allowAiMatch)) return false;
    const quickBtnMap = { extraction: 'btn-mp-quick-ext', arena: 'btn-mp-quick-arena', bomb: 'btn-mp-quick-bomb', br: 'btn-mp-quick-br' };
    const qBtn = quickBtnMap[m] ? document.getElementById(quickBtnMap[m]) : null;
    if (qBtn && window.GameNet && GameNet.isConnected && GameNet.isConnected()) {
      showToast(`👑 ${policy.tierIcon}${policy.tierName}(${policy.rp}RP) 高段位排位已自动转入纯净真人匹配（不匹人机）！`);
      qBtn.click();
    } else {
      showToast(`👑 ${policy.tierIcon}${policy.tierName}(${policy.rp}RP) 高段位排位不匹人机，请等待联机重连、进真人房或关闭排位开关！`);
    }
    return true;
  }
  function getLobbySquadOptions() {
    const cap = Math.max(0, selectedSquadSize - 1);
    return {
      intro: true, // 播放进场与离场动画
      squadSize: selectedSquadSize,
      autoFill: !!lobbyAutoFill,
      squadMembers: lobbySquadMembers.slice(0, cap)
    };
  }
  function setLobbySquadSize(sz) {
    selectedSquadSize = Math.max(1, Math.min(4, parseInt(sz, 10) || 4));
    const cap = Math.max(0, selectedSquadSize - 1);
    if (lobbySquadMembers.length > cap) lobbySquadMembers = lobbySquadMembers.slice(0, cap);
    document.querySelectorAll('#mp-squad-pills .sq-pill, #lobby-squad-size-pills .sq-pill').forEach(p => {
      p.classList.toggle('active', parseInt(p.dataset.sq, 10) === selectedSquadSize);
    });
    renderLobbySquadDock();
    renderLobbyTeammatesStage();
    renderLobbyHeroShowcase();
    if (typeof syncLobbyDeployCorner === 'function') syncLobbyDeployCorner();
  }
  function toggleLobbyTeammate(cand) {
    if (!cand || !cand.id) return;
    const idx = lobbySquadMembers.findIndex(m => m.id === cand.id);
    if (idx >= 0) {
      lobbySquadMembers.splice(idx, 1);
    } else {
      if (selectedSquadSize <= 1) {
        setLobbySquadSize(2);
      }
      const cap = Math.max(0, selectedSquadSize - 1);
      if (lobbySquadMembers.length >= cap) {
        if (selectedSquadSize < 4) {
          setLobbySquadSize(lobbySquadMembers.length + 2);
        } else {
          showToast(`⚠️ 当前四排小队已满（${selectedSquadSize}/${selectedSquadSize}）`);
          return;
        }
      }
      lobbySquadMembers.push({
        id: cand.id,
        uid: cand.uid || 0,
        name: cand.name,
        walkerId: cand.walkerId || 'phantom',
        skinId: cand.skinId || 'op_default',
        tag: cand.tag || ((GameData.OPERATORS && GameData.OPERATORS[cand.walkerId] && GameData.OPERATORS[cand.walkerId].role) || '战术队友')
      });
      showToast(`✅ 已邀请【${cand.name}】加入大厅小队！`);
    }
    renderLobbySquadDock();
    renderLobbyTeammatesStage();
    renderLobbyHeroShowcase();
    if (typeof syncLobbyDeployCorner === 'function') syncLobbyDeployCorner();
  }
  function renderLobbyTeammatesStage() {
    const stage = document.getElementById('lobby-teammates-stage');
    if (!stage) return;
    const cap = Math.max(0, selectedSquadSize - 1);
    const list = lobbySquadMembers.slice(0, cap);
    if (!list.length) {
      stage.innerHTML = '';
      return;
    }
    stage.innerHTML = list.map(tm => `
      <div class="lobby-tm-slot">
        <img src="${GameData.walkerIconSrc(tm.walkerId || 'phantom')}" alt="${escHtml(tm.name)}" style="width:26px;height:26px;border-radius:4px;object-fit:cover;object-position:center top;flex-shrink:0;" onerror="GameData.walkerIconFallback(this,'${escHtml(tm.walkerId || 'phantom')}')" />
        <div class="lobby-tm-info">
          <span class="lobby-tm-name">${escHtml(tm.name)}</span>
          <span class="lobby-tm-role">${escHtml(tm.tag || '战友')} · 已准备</span>
        </div>
        <button type="button" class="lobby-tm-kick" data-kick-tm="${escHtml(tm.id)}" title="移出小队">✕</button>
      </div>
    `).join('');
    stage.querySelectorAll('button[data-kick-tm]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        GameAudio.uiClick();
        const tid = btn.dataset.kickTm;
        lobbySquadMembers = lobbySquadMembers.filter(m => m.id !== tid);
        renderLobbySquadDock();
        renderLobbyTeammatesStage();
        renderLobbyHeroShowcase();
        if (typeof syncLobbyDeployCorner === 'function') syncLobbyDeployCorner();
      });
    });
  }
  function renderLobbySquadDock() {
    const toggleBtn = document.getElementById('btn-lobby-squad-toggle');
    const sumEl = document.getElementById('lobby-squad-summary');
    const listEl = document.getElementById('lobby-friend-invite-list');
    const cap = Math.max(0, selectedSquadSize - 1);
    const curCnt = 1 + Math.min(cap, lobbySquadMembers.length);
    const fillCnt = lobbyAutoFill ? Math.max(0, selectedSquadSize - curCnt) : 0;
    const sqNames = { 1: '单排', 2: '双排', 3: '三排', 4: '四排' };
    if (toggleBtn) toggleBtn.innerHTML = `${uiIcon('ico-squad')} 组队 ${curCnt}/${selectedSquadSize}`;
    if (sumEl) {
      sumEl.textContent = fillCnt > 0
        ? `${sqNames[selectedSquadSize] || '组队'} · ${curCnt}/${selectedSquadSize} · 补 ${fillCnt} 人`
        : `${sqNames[selectedSquadSize] || '组队'} · ${curCnt}/${selectedSquadSize} · 仅好友`;
    }
    document.querySelectorAll('#lobby-squad-size-pills .sq-pill').forEach(p => {
      p.classList.toggle('active', parseInt(p.dataset.sq, 10) === selectedSquadSize);
    });
    const chkFill = document.getElementById('chk-lobby-autofill');
    if (chkFill && chkFill.checked !== !!lobbyAutoFill) chkFill.checked = !!lobbyAutoFill;
    if (!listEl) return;
    const realFriends = Array.isArray(_friendsCache && _friendsCache.friends) ? _friendsCache.friends.slice() : [];
    realFriends.sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0));
    const walkers = GameData.WALKER_IDS || ['vanguard', 'phantom', 'aegis', 'bastion'];
    const entries = realFriends.map((f, i) => ({
      id: 'fr_' + (f.uid || i),
      uid: f.uid || 0,
      name: f.nickname || ('UID:' + f.uid),
      walkerId: walkers[(f.uid || i) % walkers.length],
      skinId: 'op_default',
      tag: f.online ? '在线' : '离线',
      sub: `UID:${f.uid || '--'} · ${pts100(f.rankPoints)} RP`
    }));
    if (!entries.length) {
      listEl.innerHTML = `<div style="font-size:12px;color:#94a3b8;padding:8px 4px;text-align:center;line-height:1.45;">暂无好友，点右上「+ 管理好友」添加</div>`;
      return;
    }
    listEl.innerHTML = entries.map(item => {
      const joined = lobbySquadMembers.some(m => m.id === item.id);
      return `
        <div class="lobby-friend-item">
          <div class="lobby-friend-info">
            <span class="lobby-friend-name">${escHtml(item.name)}</span>
            <span class="lobby-friend-sub">${escHtml(item.sub)}</span>
          </div>
          <button type="button" class="lobby-invite-btn ${joined ? 'joined' : ''}" data-inv-id="${escHtml(item.id)}">${joined ? '移出' : '+ 邀请'}</button>
        </div>
      `;
    }).join('');
    listEl.querySelectorAll('button[data-inv-id]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        GameAudio.uiClick();
        const found = entries.find(x => x.id === btn.dataset.invId);
        if (found) toggleLobbyTeammate(found);
      });
    });
  }
  function initLobbySquadDock() {
    const dock = document.getElementById('lobby-squad-dock');
    const toggleBtn = document.getElementById('btn-lobby-squad-toggle');
    if (dock && !dock._inited) {
      dock._inited = true;
      if (window.innerWidth <= 900) dock.classList.add('is-collapsed');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', e => {
          e.stopPropagation();
          GameAudio.uiClick();
          dock.classList.toggle('is-collapsed');
        });
      }
      document.querySelectorAll('#lobby-squad-size-pills .sq-pill').forEach(pill => {
        pill.addEventListener('click', e => {
          e.stopPropagation();
          GameAudio.uiClick();
          setLobbySquadSize(pill.dataset.sq);
        });
      });
      const chkFill = document.getElementById('chk-lobby-autofill');
      if (chkFill) {
        chkFill.addEventListener('change', () => {
          lobbyAutoFill = !!chkFill.checked;
          renderLobbySquadDock();
          if (typeof syncLobbyDeployCorner === 'function') syncLobbyDeployCorner();
        });
      }
      const micB = document.getElementById('btn-lobby-mic');
      const chB = document.getElementById('btn-lobby-voice-ch');
      const spkB = document.getElementById('btn-lobby-speaker');
      if (micB) micB.addEventListener('click', () => { GameAudio.uiClick(); if (window.GameVoice) GameVoice.toggleMic(); });
      if (chB) chB.addEventListener('click', () => { GameAudio.uiClick(); if (window.GameVoice) GameVoice.toggleChannel(); });
      if (spkB) spkB.addEventListener('click', () => { GameAudio.uiClick(); if (window.GameVoice) GameVoice.toggleSpeaker(); });
      const mgrBtn = document.getElementById('btn-lobby-open-friends-inline');
      if (mgrBtn) mgrBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const openFr = document.getElementById('btn-open-friends');
        if (openFr) openFr.click();
      });
    }
    renderLobbySquadDock();
    renderLobbyTeammatesStage();
    if (window.GameVoice && GameVoice.refreshVoiceUI) GameVoice.refreshVoiceUI();
  }
  let currentMarketTab = 'all';
  let marketSearchQuery = '';
  let marketSortMode = 'value_desc'; // 'value_desc' | 'rarity_desc' | 'stash_order'
  let currentStashScope = 'multi'; // 'multi' | 'solo' (strictly isolated!)
  let activeHubZone = 'extraction'; // tracks which Mode Zone is selected for independent rank display

  // Raid inventory state
  let curRigGrid = null;
  let curBag = null;
  let curSafe = null;
  let curCrate = null;
  let searchTimerId = null;

  // 3D Skin Preview Renderer
  let skinRenderer = null;
  let skinScene = null;
  let skinCamera = null;
  let skinModel = null;
  let skinAnimId = null;
  let skinWeaponId = 'ak47';
  let skinTierFilter = 'all';
  let workshopSubtab = 'mods';
  let skinDrag = false;
  let skinLastX = 0;
  let skinRotY = Math.PI * 0.42; // 武器預設側面斜角立姿
  let previewKnifeId = null;
  let previewOpSkinId = null;
  let skinRotX = 0.15;

  function syncActive3DStageBadges() {
    if (!window.GameGLB || !window.GameAssetUI) return;
    const save = (window.GameStorage && GameStorage.get && GameStorage.get()) || {};
    const curOp = save.equippedOperator || 'phantom';
    const curOpSk = (save.operatorSkinsByWalker && save.operatorSkinsByWalker[curOp]) || save.equippedOperatorSkin || 'op_default';
    const curOpSkKey = GameGLB.getOperatorSkinAssetKey?.(curOpSk);
    const curWep = save.equippedWeapon || 'ak47';
    const stashActive = !!document.getElementById('tab-stash')?.classList.contains('active');
    const heroHost = stashActive ? document.getElementById('stash-hero-3d') : document.getElementById('lobby-hero-art');
    if (heroHost) {
      const heroKeys = ['walker_' + curOp, ...(curOpSkKey ? [curOpSkKey] : []), 'armor_' + curOp, 'helmet_' + curOp, 'builtin_weapon_' + curWep];
      const hasErr = heroKeys.some(k => GameGLB.getModelState(k) === 'error');
      const isLoad = heroKeys.some(k => GameGLB.getModelState(k) === 'loading');
      if (hasErr) {
        GameAssetUI.syncStageStatus(heroHost, 'error', '3D 模型加载失败 · 点击重试', () => {
          GameAssetUI.syncStageStatus(heroHost, 'loading', '正在重新加载 3D 模型…');
          GameGLB.retryFailed(heroKeys).then(() => { hero3dLastKey = ''; renderLobbyHeroShowcase(); syncActive3DStageBadges(); });
        });
      } else if (isLoad && !GameGLB.hasRaw(curOpSkKey || ('walker_' + curOp))) {
        GameAssetUI.syncStageStatus(heroHost, 'loading', '3D 行者模型载入中…');
      } else {
        GameAssetUI.syncStageStatus(heroHost, 'ready');
      }
    }
    const skinStage = document.getElementById('skin-preview-stage');
    if (skinStage && document.getElementById('tab-skins')?.classList.contains('active')) {
      const activePreviewSk = (previewOpSkinId && GameData.OPERATOR_SKINS?.[previewOpSkinId] && (GameData.OPERATOR_SKINS[previewOpSkinId].walkerId === 'all' || GameData.OPERATOR_SKINS[previewOpSkinId].walkerId === curOp)) ? previewOpSkinId : curOpSk;
      const previewSkKey = GameGLB.getOperatorSkinAssetKey?.(activePreviewSk);
      const wKey = workshopSubtab === 'opskins' ? (previewSkKey || ('walker_' + curOp)) : ('builtin_weapon_' + skinWeaponId);
      const st = GameGLB.getModelState(wKey);
      if (st === 'error') {
        GameAssetUI.syncStageStatus(skinStage, 'error', '3D 预览加载失败 · 点击重试', () => {
          GameAssetUI.syncStageStatus(skinStage, 'loading', '正在重新加载 3D 预览…');
          GameGLB.retryFailed([wKey]).then(() => { updateSkinPreviewModel(); syncActive3DStageBadges(); });
        });
      } else if (st === 'loading') {
        GameAssetUI.syncStageStatus(skinStage, 'loading', '3D 预览模型载入中…');
      } else {
        GameAssetUI.syncStageStatus(skinStage, 'ready');
      }
    }
  }

  if (typeof window !== 'undefined' && !window._blenderAssetsGlobalBound) {
    window._blenderAssetsGlobalBound = true;
    const refreshHeroAndSkin = (refreshOpskins = false, refreshWeapons = false) => {
      hero3dLastKey = '';
      try { renderLobbyHeroShowcase(); } catch {}
      if (skinScene && ((refreshOpskins && workshopSubtab === 'opskins') || (refreshWeapons && (workshopSubtab === 'mods' || workshopSubtab === 'skins' || workshopSubtab === 'compare')))) {
        try { updateSkinPreviewModel(); } catch {}
      }
      syncActive3DStageBadges();
    };
    window.addEventListener('animeWalkersReady', () => refreshHeroAndSkin(true, false));
    window.addEventListener('walkerArmorReady', () => refreshHeroAndSkin(true, false));
    window.addEventListener('blenderWeaponsReady', () => refreshHeroAndSkin(false, true));
    window.addEventListener('glbAssetLoading', () => syncActive3DStageBadges());
    window.addEventListener('glbAssetError', () => syncActive3DStageBadges());
  }

  // 行動按鍵按壓回饋：engine.js 的 touchstart 會 preventDefault，CSS :active 不會觸發，改由指標事件掛 .is-pressed
  function bindMobilePressFeedback() {
    const mc = document.getElementById('mobile-controls');
    if (!mc) return;
    const held = new Map();
    mc.addEventListener('pointerdown', e => {
      const btn = e.target.closest && e.target.closest('.m-btn');
      if (!btn || mc.classList.contains('layout-editing')) return;
      btn.classList.add('is-pressed');
      held.set(e.pointerId, { btn, at: performance.now() });
    }, true);
    const release = e => {
      const h = held.get(e.pointerId);
      if (!h) return;
      held.delete(e.pointerId);
      // 快速點按也至少亮 90ms
      setTimeout(() => {
        if (![...held.values()].some(x => x.btn === h.btn)) h.btn.classList.remove('is-pressed');
      }, Math.max(0, 90 - (performance.now() - h.at)));
    };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
  }

  // 在战术小地图顶端同步显示当前所在区域的中文地名。
  // 地名来源为引擎已更新的 HUD 地标列（引擎以 GameMap.getZoneName 取得），此处仅做显示，不动 engine.js／map.js。
  function initZoneNameOverlay() {
    const wrap = document.getElementById('hud-minimap-wrap');
    if (!wrap || wrap.dataset.zoneOverlayReady) return;
    wrap.dataset.zoneOverlayReady = '1';
    const bar = wrap.querySelector('.minimap-top-bar');
    if (!bar) return;
    const label = document.createElement('span');
    label.id = 'minimap-zone-name';
    label.style.cssText = 'flex:1 1 auto;width:0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#2cf4ff;font-size:10px;font-weight:700;text-shadow:0 0 5px rgba(44,244,255,.45);';
    label.title = '';
    label.style.display = 'none';
    const btn = document.getElementById('btn-minimap-mode');
    if (btn) bar.insertBefore(label, btn); else bar.appendChild(label);
    const hudZone = document.getElementById('hud-zone-name');
    let last = '';
    const sync = () => {
      const running = !!(window.GameEngine && typeof GameEngine.isRunning === 'function' && GameEngine.isRunning());
      const md = running && typeof GameEngine.getMode === 'function' ? GameEngine.getMode() : '';
      // 僅撤離模式的 HUD 地標列由引擎即時更新；其餘模式該列為預設文案，改取當前地圖名避免顯示錯誤地名
      let name = (running && md === 'extraction' && hudZone) ? String(hudZone.textContent || '').trim() : '';
      if (!name && running && typeof GameEngine.getMapId === 'function') {
        const cfg = window.GameData && GameData.MAPS && GameData.MAPS[GameEngine.getMapId()];
        if (cfg && cfg.name) name = String(cfg.name).trim();
      }
      if (name === last) return;
      last = name;
      label.textContent = name ? '📍 ' + name : '';
      label.title = name;
      label.style.display = name ? '' : 'none';
    };
    let zoneTimer = 0;
    const updateZoneTimer = () => {
      const visible = !document.hidden && wrap.getClientRects().length > 0;
      if (visible && !zoneTimer) { sync(); zoneTimer = setInterval(sync, 160); }
      else if (!visible && zoneTimer) { clearInterval(zoneTimer); zoneTimer = 0; }
    };
    const zoneObserver = new MutationObserver(updateZoneTimer);
    for (let el = wrap; el; el = el.parentElement) {
      zoneObserver.observe(el, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    }
    document.addEventListener('visibilitychange', updateZoneTimer);
    updateZoneTimer();
  }

  // 在战术小地图画面内叠加「战区 / 当前位置」标签层，不改动 engine.js／map.js／canvas。
  // 战区名取自地图配置；当前位置取自引擎即时写入的 #hud-zone-name（GameMap.getZoneName 回传的地标/建筑名）。
  function initMinimapLabels() {
    const wrap = document.getElementById('hud-minimap-wrap');
    if (!wrap || wrap.dataset.mmLabelReady) return;
    wrap.dataset.mmLabelReady = '1';

    // 一次性注入样式，保持本模块自包含，避免触碰其它样式档。
    if (!document.getElementById('minimap-label-style')) {
      const style = document.createElement('style');
      style.id = 'minimap-label-style';
      style.textContent = [
        '#minimap-label-layer{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden;border-radius:inherit;}',
        '#mm-zone-pill,#mm-place-pill{position:absolute;left:50%;transform:translateX(-50%);max-width:92%;',
        'padding:2px 7px;border-radius:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;',
        'font-size:9px;font-weight:700;letter-spacing:.3px;opacity:0;transition:opacity .25s ease;',
        'background:linear-gradient(180deg,rgba(6,16,30,.88),rgba(4,10,20,.74));',
        'border:1px solid rgba(44,244,255,.5);box-shadow:0 0 8px rgba(44,244,255,.25),inset 0 0 6px rgba(44,244,255,.08);',
        'color:#bfefff;text-shadow:0 0 4px rgba(44,244,255,.5);}',
        '#mm-zone-pill{top:27px;color:#ffd86b;border-color:rgba(255,216,107,.55);',
        'box-shadow:0 0 8px rgba(255,216,107,.24),inset 0 0 6px rgba(255,216,107,.08);text-shadow:0 0 4px rgba(255,216,107,.5);}',
        '#mm-place-pill{bottom:19px;}',
        '#mm-zone-pill.show,#mm-place-pill.show{opacity:1;}',
        '@media(pointer:coarse){#mm-zone-pill,#mm-place-pill{font-size:8px;}}'
      ].join('');
      document.head.appendChild(style);
    }

    const layer = document.createElement('div');
    layer.id = 'minimap-label-layer';
    const zone = document.createElement('div');
    zone.id = 'mm-zone-pill';
    const place = document.createElement('div');
    place.id = 'mm-place-pill';
    layer.appendChild(zone);
    layer.appendChild(place);
    const canvas = document.getElementById('minimap-canvas');
    const legend = wrap.querySelector('.minimap-legend');
    if (legend) wrap.insertBefore(layer, legend); else if (canvas && canvas.nextSibling) wrap.insertBefore(layer, canvas.nextSibling); else wrap.appendChild(layer);

    const hudZone = document.getElementById('hud-zone-name');
    let lastZone = '', lastPlace = '';
    const sync = () => {
      const running = !!(window.GameEngine && typeof GameEngine.isRunning === 'function' && GameEngine.isRunning());
      let mapName = '';
      if (running && typeof GameEngine.getMapId === 'function') {
        const cfg = window.GameData && GameData.MAPS && GameData.MAPS[GameEngine.getMapId()];
        if (cfg && cfg.name) mapName = String(cfg.name).trim();
      }
      const placeName = (running && hudZone && GameEngine.getMode && GameEngine.getMode() === 'extraction') ? String(hudZone.textContent || '').trim() : '';
      if (mapName !== lastZone) {
        lastZone = mapName;
        zone.textContent = mapName ? '◈ ' + mapName : '';
        zone.title = mapName;
        zone.classList.remove('show'); // 地图名已在小地图标题列，不再叠在图上
      }
      if (placeName !== lastPlace) {
        lastPlace = placeName;
        place.textContent = placeName ? '📍 ' + placeName : '';
        place.title = placeName;
        place.classList.toggle('show', !!placeName);
      }
    };
    sync();
    setInterval(sync, 160);
  }

  // 小地圖 callouts 地名／建築標籤疊繪：由 engine.js 的 drawMinimap 逐幀呼叫，ui.js 僅負責樣式與版面。
  // 只标撤离点；当前区域由小地图下方的位置标签显示。视野内没有撤离点时，把最近的一个贴在边缘指方向。
  window.GameUIOverlayDrawMinimapLabels = function (info) {
    const ctx = info && info.ctx;
    const pts = info && info.mapData && info.mapData.extractPoints;
    if (!ctx || !Array.isArray(pts) || !pts.length) return;
    const W = info.W || ctx.canvas.width;
    const H = info.H || ctx.canvas.height;
    const list = pts.map(ex => ({
      ex, x: info.toMX(ex.x), y: info.toMZ(ex.z),
      d: Math.hypot(ex.x - info.playerX, ex.z - info.playerZ)
    })).sort((a, b) => a.d - b.d);
    let show = list.filter(p => p.x >= 4 && p.x <= W - 4 && p.y >= 4 && p.y <= H - 4);
    if (!show.length) show = [list.find(p => !p.ex.closed) || list[0]];
    const kind = { paid: '付费', lever: '雷达' };
    const placed = [];
    ctx.save();
    ctx.font = 'bold 10px system-ui, "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const p of show) {
      const text = `${p.ex.closed ? '已关' : kind[p.ex.exType] || '撤离'} ${Math.round(p.d)}m`;
      const w = ctx.measureText(text).width + 6, h = 14;
      const x = Math.max(3, Math.min(W - w - 3, p.x - w / 2));
      const y = Math.max(24, Math.min(H - h - 24, p.y + 8));
      if (placed.some(q => x < q.x + q.w && x + w > q.x && y < q.y + h && y + h > q.y)) continue;
      placed.push({ x, y, w });
      ctx.fillStyle = 'rgba(4, 12, 24, 0.78)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = p.ex.closed ? '#a3afbf' : p.ex.exType === 'paid' ? '#ffd038' : (p.ex.exType === 'lever' ? '#d59aff' : '#36f6b0');
      ctx.fillText(text, x + 3, y + h / 2);
    }
    ctx.restore();
  };

  // 轻量滑鼠视差：把归一化指针位置写入 CSS 变量 --px/--py，驱动图片层与覆层的独立 translate。
  // 采用事件委派以自动覆盖动态生成的卡片；触屏与减少动态效果设备直接跳过。
  function initArtTilt() {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
    const sel = '.ee-tab-hero-art,.ee-mc-art,.aaa-card-art,.gw-card-bg,.lobby-qd-img,.zone-visual-img';
    let last = null;
    const reset = el => {
      if (!el) return;
      el.style.setProperty('--px', '0px');
      el.style.setProperty('--py', '0px');
    };
    document.addEventListener('pointermove', e => {
      const el = (e.target && e.target.closest) ? e.target.closest(sel) : null;
      if (el !== last) { reset(last); last = el; }
      if (!el) return;
      const r = el.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
      const ny = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
      el.style.setProperty('--px', (nx * 14).toFixed(2) + 'px');
      el.style.setProperty('--py', (ny * 14).toFixed(2) + 'px');
    }, { passive: true });
    document.addEventListener('pointerleave', () => { reset(last); last = null; });
  }

  function init() {
    window.SZ_INPUT.apply();
    bindMobilePressFeedback();
    // Mobile Unified Function Hub Modal
    const mHubBtn = document.getElementById('btn-mobile-hub-drawer');
    const mHubModal = document.getElementById('mobile-hub-modal');
    const mHubClose = document.getElementById('btn-close-mobile-hub');
    if (mHubBtn && mHubModal) {
      mHubBtn.addEventListener('click', () => { GameAudio.uiClick(); mHubModal.classList.remove('hidden'); });
    }
    if (mHubClose && mHubModal) {
      mHubClose.addEventListener('click', () => { GameAudio.uiClick(); mHubModal.classList.add('hidden'); });
    }
    document.querySelectorAll('.mhub-item[data-mhub-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        if (mHubModal) mHubModal.classList.add('hidden');
        const t = document.querySelector(`.nav-btn[data-tab="${btn.dataset.mhubTab}"]`);
        if (t) t.click();
      });
    });
    const mhubUtils = [
      ['mhub-btn-account', 'btn-account-pill'],
      ['mhub-btn-friends', 'btn-open-friends'],
      ['mhub-btn-mail', 'btn-open-mail'],
      ['mhub-btn-megaphone', 'btn-open-megaphone'],
      ['mhub-btn-tutorial', 'btn-replay-tutorial'],
      ['mhub-btn-settings', 'btn-open-settings']
    ];
    mhubUtils.forEach(([mId, targetId]) => {
      const mb = document.getElementById(mId);
      if (mb) mb.addEventListener('click', () => {
        if (mHubModal) mHubModal.classList.add('hidden');
        const tb = document.getElementById(targetId);
        if (tb) tb.click();
      });
    });
    const mhubForceUpd = document.getElementById('mhub-btn-force-update');
    if (mhubForceUpd) {
      mhubForceUpd.addEventListener('click', () => {
        if (mHubModal) mHubModal.classList.add('hidden');
        if (window.forceRefreshLatestBuild) window.forceRefreshLatestBuild();
      });
    }

    // Mobile Contextual Return Bar wiring
    const subtabBackBar = document.getElementById('mobile-subtab-backbar');
    const subtabTitle = document.getElementById('mobile-subtab-title');
    const btnBackLobby = document.getElementById('btn-mobile-back-lobby');
    const btnSubtabMenu = document.getElementById('btn-mobile-subtab-menu');
    const syncSubtabBackBar = (tabId, titleText) => {
      if (!subtabBackBar) return;
      const isSecondary = tabId && tabId !== 'multi';
      subtabBackBar.classList.toggle('hidden', !isSecondary);
      if (subtabTitle && titleText) subtabTitle.textContent = titleText;
    };
    if (btnBackLobby) {
      btnBackLobby.addEventListener('click', () => {
        GameAudio.uiClick();
        const homeBtn = document.querySelector('.nav-btn[data-tab="multi"]');
        if (homeBtn) homeBtn.click();
        const lb = document.getElementById('lobby-screen');
        if (lb) lb.scrollTop = 0;
      });
    }
    if (btnSubtabMenu && mHubModal) {
      btnSubtabMenu.addEventListener('click', () => {
        GameAudio.uiClick();
        mHubModal.classList.remove('hidden');
      });
    }

    // Backdrop tap-to-close for closable modals on mobile & desktop
    ['settings-modal', 'mobile-hub-modal', 'mail-modal', 'friends-modal', 'hall-cabinet-modal', 'app-download-modal', 'career-stats-modal', 'item-3d-inspect-modal', 'exit-confirm-modal', 'account-menu-modal', 'quick-buy-modal', 'gear-ticket-modal', 'tutorial-modal', 'bomb-buy-modal', 'megaphone-modal', 'rename-modal'].forEach(mid => {
      const mEl = document.getElementById(mid);
      if (!mEl) return;
      mEl.addEventListener('click', e => {
        if (e.target !== mEl) return;
        if (mid === 'item-3d-inspect-modal') {
          const close3d = document.getElementById('btn-item-3d-close');
          if (close3d) close3d.click();
          else mEl.classList.add('hidden');
        } else {
          mEl.classList.add('hidden');
        }
      });
    });

    const initTabsDoneHook = () => initFriendsSystem();
    setTimeout(initTabsDoneHook, 0);
    document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (GameAudio.uiTabSwitch) GameAudio.uiTabSwitch(); else GameAudio.uiClick();
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.dataset.tab;
        document.getElementById('tab-' + tab).classList.add('active');
        syncSubtabBackBar(tab, btn.textContent.trim());
        const lb = document.getElementById('lobby-screen');
        if (lb) lb.scrollTop = 0;
        if (tab === 'leaderboard') fetchAndRenderLeaderboard();
        if (tab === 'exchange') fetchExchangeData();
        if (tab === 'missions') renderMissionsTab();
        if (tab === 'collection') renderCollectionTab();
        if (tab === 'cod-loadout') renderCodLoadoutTab();
        refreshLobby();
        if (tab === 'skins') {
          initSkinPreview();
          requestAnimationFrame(() => initSkinPreview());
        }
      });
    });

    // Mode selection cards
    document.querySelectorAll('.mode-card').forEach(card => {
      card.addEventListener('click', () => {
        GameAudio.uiClick();
        document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedMode = card.dataset.mode;
        syncSoloStart();
      });
    });
    // 会不会丢装备，按钮上直接写清楚
    function syncSoloStart() {
      const btn = document.getElementById('btn-start-game'), note = document.getElementById('solo-start-note');
      const name = { extraction: '开始单人突袭', arena: '开始 4v4 人机演武', duel: '开始 1v1 人机对决', bomb: '开始 5v5 人机爆破' };
      if (btn) btn.textContent = name[selectedMode] || '开始人机对战';
      if (note) note.textContent = selectedMode === 'extraction' ? '⚠️ 会带上当前装备，阵亡就会丢失' : '零损耗，不会丢装备';
    }
    syncSoloStart();

    // Deploy button & 3D Shooting Range buttons
    document.getElementById('btn-start-game').addEventListener('click', () => {
      GameAudio.uiClick();
      if (tryPeakRankRealMatchLaunch(selectedMode)) return;
      const sqOpts = getLobbySquadOptions();
      const go = () => GameEngine.start(selectedMode, null, selectedMapId, selectedMode === 'extraction' ? { difficulty: ensureValidExtractDiff(selectedMapId), ...sqOpts } : sqOpts);
      if (selectedMode === 'extraction' && window.__checkPreDeployAndLaunch) window.__checkPreDeployAndLaunch(selectedMapId, go);
      else go();
    });
    const enterRange = () => {
      GameAudio.uiClick();
      GameEngine.start('range', null, 'shooting_range');
    };
    const rangeBtnTop = document.getElementById('btn-enter-range-top');
    const rangeBtnSolo = document.getElementById('btn-enter-range');
    if (rangeBtnTop) rangeBtnTop.addEventListener('click', enterRange);
    if (rangeBtnSolo) rangeBtnSolo.addEventListener('click', enterRange);

    // Touch controls are now 100% automatic (Phone = ON, Non-touch PC = OFF, Touchscreen PC = seamless auto-switch on touch/mouse)

    // Auto-heal legacy / boss-dropped / exchange-bought stash items so EVERY equippable item can be equipped!
    function normalizeStashGearItem(it) {
      if (!it || typeof it !== 'object') return it;
      if (it.gearType === 'attachment' && it.gearId && !it.attSlot) it.attSlot = GameData.findAttachmentSlot(it.gearId);
      if (it.gearType && it.gearId) return it;
      if (it.unlockWeaponId && GameData.WEAPONS && GameData.WEAPONS[it.unlockWeaponId]) {
        it.gearType = 'weapon'; it.gearId = it.unlockWeaponId; return it;
      }
      if (it.unlockArmorId && GameData.ARMORS && GameData.ARMORS[it.unlockArmorId]) {
        it.gearType = 'armor'; it.gearId = it.unlockArmorId; return it;
      }
      const rawId = String(it.id || '').replace(/^(gear_|drop_|ex_)/, '');
      const rawName = String(it.name || '').replace(/^(满改\s*|极品\s*)/, '').trim();
      const catalogs = [
        ['weapon', GameData.WEAPONS],
        ['helmet', GameData.HELMETS],
        ['armor', GameData.ARMORS],
        ['backpack', GameData.BACKPACKS],
        ['rig', GameData.TACTICAL_RIGS],
        ['magazine', GameData.MAGAZINES],
        ['ammo', GameData.AMMO_TIERS]
      ];
      for (const [gType, mapObj] of catalogs) {
        if (!mapObj) continue;
        if (mapObj[rawId]) {
          it.gearType = gType; it.gearId = rawId; return it;
        }
        const byName = Object.values(mapObj).find(cfg => cfg && cfg.name && (cfg.name === rawName || rawName.includes(cfg.name)));
        if (byName) {
          it.gearType = gType; it.gearId = byName.id; return it;
        }
      }
      // Check Gunsmith attachments (att_*)
      if (GameData.ATTACHMENTS) {
        const cleanAtt = rawId.replace(/^att_/, '');
        for (const slotKey of Object.keys(GameData.ATTACHMENTS)) {
          const slotMap = GameData.ATTACHMENTS[slotKey];
          if (slotMap && slotMap[cleanAtt] && cleanAtt !== 'none') {
            it.gearType = 'attachment'; it.gearId = cleanAtt; it.attSlot = slotKey; return it;
          }
          const byName = Object.values(slotMap || {}).find(a => a && a.id !== 'none' && a.name && (a.name === rawName || rawName.includes(a.name)));
          if (byName) {
            it.gearType = 'attachment'; it.gearId = byName.id; it.attSlot = slotKey; return it;
          }
        }
      }
      return it;
    }

    // Equipment selects (Helmet / Armor / Weapon / Backpack / Magazine)
    // Strict physical gear conservation helpers (1 item = 1 physical entity, zero free-equip or dupe!)
    function unequipSlotToStash(gearType) {
      return GameStorage.unequipToStash(gearType);
    }

    function equipPhysicalItemFromStash(gearType, stashIdx) {
      const s = GameStorage.get();
      if (!Array.isArray(s.stash) || stashIdx < 0 || stashIdx >= s.stash.length) return false;
      const item = normalizeStashGearItem(s.stash[stashIdx]);
      if (!item || !item.gearType || !item.gearId) return false;
      const effType = gearType || item.gearType;
      if (item.gearType !== effType) return false;

      // Ammo Box in Stash -> keep physical box in stash, just select as equipped ammo!
      if (effType === 'ammo') {
        const am = GameData.AMMO_TIERS && GameData.AMMO_TIERS[item.gearId];
        if (!am) return false;
        s.equippedAmmo = am.id;
        showUiToast(`✅ 已设为当前出击弹药：${am.name}（仓库共 ${GameStorage.countStashAmmo(am.id)} 发）`, 'success');
        return true;
      }

      // 倉庫配件：直接裝到身上主武器，被換下的舊配件回倉庫
      if (effType === 'attachment') {
        if (!s.equippedWeapon) {
          showUiToast('请先装备主武器，或点「装到枪上」选择仓库里的枪');
          return false;
        }
        return GameStorage.setMod(s.equippedWeapon, item.attSlot, item.gearId).ok;
      }

      if (!['weapon', 'magazine', 'helmet', 'armor', 'backpack', 'rig', 'knife'].includes(effType)) return false;
      // Remove chosen item from stash first so its grid space is freed for any swapped-out equipped item
      s.stash.splice(stashIdx, 1);
      if (effType !== 'knife') {
        GameStorage.wearGear(effType, item);
      } else {
        if (!Array.isArray(s.ownedKnives)) s.ownedKnives = ['knife_default'];
        if (!s.ownedKnives.includes(item.gearId)) s.ownedKnives.push(item.gearId);
        s.equippedKnife = item.gearId;
      }
      return true;
    }

    initGearBoard();
    window.__equipPhysicalItemFromStash = equipPhysicalItemFromStash;
    window.__normalizeStashGearItem = normalizeStashGearItem;

    // ==================== GEAR TICKET SYSTEM (战备券 · 基础每5小时自动补发1张) ====================
    const BASIC_REFILL_MS = 5 * 3600 * 1000;
    function ensureAndRefillGearTickets(s) {
      if (!s.gearTickets || typeof s.gearTickets !== 'object') {
        s.gearTickets = { basic: 1, elite: 0, legend: 0, lastBasicRefillAt: Date.now() };
      }
      const gt = s.gearTickets;
      if (typeof gt.basic !== 'number') gt.basic = 1;
      if (typeof gt.elite !== 'number') gt.elite = 0;
      if (typeof gt.legend !== 'number') gt.legend = 0;
      if (!gt.lastBasicRefillAt) gt.lastBasicRefillAt = Date.now();
      const maxBasic = (GameData.GEAR_TICKETS && GameData.GEAR_TICKETS.basic.maxHold) || 5;
      const now = Date.now();
      if (gt.basic < maxBasic) {
        const elapsed = Math.max(0, now - gt.lastBasicRefillAt);
        const gained = Math.floor(elapsed / BASIC_REFILL_MS);
        if (gained > 0) {
          gt.basic = Math.min(maxBasic, gt.basic + gained);
          gt.lastBasicRefillAt = gt.basic >= maxBasic ? now : (gt.lastBasicRefillAt + gained * BASIC_REFILL_MS);
          GameStorage.save();
        }
      } else {
        gt.lastBasicRefillAt = now;
      }
      let nextRefillText = `已存满 ${gt.basic}/${maxBasic}`;
      if (gt.basic < maxBasic) {
        const remMs = Math.max(0, BASIC_REFILL_MS - (now - gt.lastBasicRefillAt));
        const hrs = Math.floor(remMs / 3600000);
        const mins = Math.floor((remMs % 3600000) / 60000);
        nextRefillText = `${hrs}h${String(mins).padStart(2, '0')}m后+1`;
      }
      return { basic: gt.basic, elite: gt.elite, legend: gt.legend, nextRefillText };
    }

    const gtModal = document.getElementById('gear-ticket-modal');
    const gtTitle = document.getElementById('gt-modal-title');
    const gtSub = document.getElementById('gt-modal-sub');
    const gtGrid = document.getElementById('gt-options-grid');
    const gtRefreshBtn = document.getElementById('btn-gt-refresh');
    const gtCloseBtn = document.getElementById('btn-gt-close');
    if (gtCloseBtn && gtModal) gtCloseBtn.addEventListener('click', () => { GameAudio.uiClick(); gtModal.classList.add('hidden'); });

    // 把一套战备方案穿到身上（战备券与首局新手装共用），原装备退回仓库
    function applyGearKit(opt, cfg, tier) {
      const curS = GameStorage.get();
      // Return currently worn gear (including rig & its items) safely to unlimited warehouse!
      ['weapon', 'magazine', 'helmet', 'armor', 'backpack', 'rig'].forEach(gt => unequipSlotToStash(gt));
      curS.equippedWeapon = opt.weapon;
      curS.equippedMag = opt.mag;
      curS.equippedRig = opt.rig || (cfg.kit && cfg.kit.rig) || 'rig_lv1';
      curS.equippedArmor = opt.armor;
      curS.equippedHelmet = opt.helmet;
      curS.equippedBackpack = opt.backpack;
      curS.equippedAmmo = opt.ammo;
      if (!Array.isArray(curS.rigItems)) curS.rigItems = [];
      const nextMods = { optic: 'none', muzzle: 'none', barrel: 'none', rail: 'none', grip: 'none', mag: 'none', stock: 'none', ...(opt.mods || {}) };
      if (opt.mods) {
        if (!curS.weaponMods) curS.weaponMods = {};
        GameStorage.detachMods(GameStorage.getWeaponMods(opt.weapon)); // 改槍台上自購的配件先退回倉庫
        curS.weaponMods[opt.weapon] = nextMods;
      }
      // 直接將滿彈備用彈匣與散裝子彈裝入胸掛，胸掛滿格時餘量安全轉入倉庫
      const spareMags = Math.max(1, Number(opt.spareMags) || (tier === 'legend' ? 3 : 2));
      const magCap = GameData.getMagCapacityForWeapon
        ? GameData.getMagCapacityForWeapon(opt.mag, opt.weapon, nextMods)
        : 30;
      const caliber = GameData.getWeaponCaliber ? GameData.getWeaponCaliber(opt.weapon) : '5.56×45mm 通用标准口径';
      let rigMagsPlaced = 0;
      let rigAmmoPlaced = 0;
      let overflowAmmo = 0;
      for (let mi = 0; mi < spareMags; mi++) {
        const magItem = GameData.makeLoadedMagItem
          ? GameData.makeLoadedMagItem(opt.mag, opt.ammo, magCap, magCap, { caliber })
          : {
              id: 'gear_' + opt.mag, gearType: 'magazine', gearId: opt.mag,
              name: (GameData.MAGAZINES && GameData.MAGAZINES[opt.mag] && GameData.MAGAZINES[opt.mag].name) || '标准弹匣',
              w: 1, h: 2, rounds: magCap, maxRounds: magCap, ammoId: opt.ammo, caliber
            };
        const putRes = GameStorage.autoPlaceItemInRig ? GameStorage.autoPlaceItemInRig(magItem) : { ok: false };
        if (putRes && putRes.ok) {
          rigMagsPlaced++;
        } else if (GameStorage.addItemToStash) {
          GameStorage.addItemToStash(magItem);
        }
      }
      const totalLooseAmmo = Math.max(0, Number(opt.ammoAmt) || 90);
      const ammoStacks = GameData.makeAmmoStacks ? GameData.makeAmmoStacks(opt.ammo, totalLooseAmmo) : [];
      if (ammoStacks.length) {
        ammoStacks.forEach(st => {
          st.ammoAmt = st.ammoCount;
          const putRes = GameStorage.autoPlaceItemInRig ? GameStorage.autoPlaceItemInRig(st) : { ok: false };
          if (putRes && putRes.ok) {
            rigAmmoPlaced += Math.max(0, Number(st.ammoCount) || 0);
          } else {
            overflowAmmo += Math.max(0, Number(st.ammoCount) || 0);
          }
        });
      } else {
        overflowAmmo = totalLooseAmmo;
      }
      if (overflowAmmo > 0) {
        GameStorage.addAmmoToStash(opt.ammo, overflowAmmo, { forceEquip: true });
      }
      if (!curS.supplies) curS.supplies = {};
      curS.supplies.medkit = (curS.supplies.medkit || 0) + (opt.medkit || 2);
      curS.supplies.shield_cell = (curS.supplies.shield_cell || 0) + (opt.shield_cell || 2);
      return { rigMagsPlaced, rigAmmoPlaced, overflowAmmo };
    }

    // 首局新手装：没有主武器的新玩家免费领一次，不消耗战备券
    function grantStarterKit() {
      const s = GameStorage.get();
      if (s.starterKitGranted || s.equippedWeapon) return;
      s.starterKitGranted = true;
      const cfg = GameData.GEAR_TICKETS.basic;
      applyGearKit({ ...cfg.kit, weapon: 'm4a1', armor: 'armor_lv1', helmet: 'helmet_lv1', mods: {}, ammoAmt: 120 }, cfg, 'basic');
      GameStorage.save();
      refreshLobby();
      showToast('已免费配好新手装备：步枪、护甲、头盔和 120 发子弹');
    }

    function useGearTicket(tier) {
      const cfg = GameData.GEAR_TICKETS && GameData.GEAR_TICKETS[tier];
      if (!cfg || !gtModal || !gtGrid) return;
      const s = GameStorage.get();
      ensureAndRefillGearTickets(s);
      const count = s.gearTickets[tier] || 0;
      if (!s.gearTickets.rolledPools) s.gearTickets.rolledPools = {};
      if (!Array.isArray(s.gearTickets.rolledPools[tier]) || !s.gearTickets.rolledPools[tier].length) {
        s.gearTickets.rolledPools[tier] = GameData.rollGearTicketOptions ? GameData.rollGearTicketOptions(tier) : [cfg.kit];
        GameStorage.save();
      }
      const options = s.gearTickets.rolledPools[tier];
      const refreshCost = cfg.refreshCost || 2000;

      if (gtTitle) gtTitle.innerHTML = `🎟️ ${cfg.name} · 4 套方案任选 <small style="color:#2cf4ff;font-size:12px;">(剩余 ×${count})</small>`;
      if (gtSub) gtSub.textContent = `${cfg.desc}（当前余额 ✦${(s.credits || 0).toLocaleString()}）`;
      if (gtRefreshBtn) {
        gtRefreshBtn.textContent = `🔄 花钱刷新方案 (✦${refreshCost.toLocaleString()})`;
        gtRefreshBtn.onclick = () => {
          const curS = GameStorage.get();
          if ((curS.credits || 0) < refreshCost) return alert(`断层币不足！刷新方案需要 ✦${refreshCost.toLocaleString()}`);
          curS.credits -= refreshCost;
          if (!curS.gearTickets.rolledPools) curS.gearTickets.rolledPools = {};
          curS.gearTickets.rolledPools[tier] = GameData.rollGearTicketOptions(tier);
          GameStorage.save();
          GameAudio.uiClick();
          refreshLobby();
          useGearTicket(tier);
        };
      }

      gtGrid.innerHTML = options.map((opt, idx) => {
        const wN = (GameData.WEAPONS && GameData.WEAPONS[opt.weapon] && GameData.WEAPONS[opt.weapon].name) || opt.weapon;
        const mN = (GameData.MAGAZINES && GameData.MAGAZINES[opt.mag] && GameData.MAGAZINES[opt.mag].name) || '标准弹匣';
        const rId = opt.rig || (cfg.kit && cfg.kit.rig) || 'rig_lv1';
        const rN = (GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[rId] && GameData.TACTICAL_RIGS[rId].name) || '战术胸挂';
        const aN = (GameData.ARMORS && GameData.ARMORS[opt.armor] && GameData.ARMORS[opt.armor].name) || '护甲';
        const hN = (GameData.HELMETS && GameData.HELMETS[opt.helmet] && GameData.HELMETS[opt.helmet].name) || '头盔';
        const bN = (GameData.BACKPACKS && GameData.BACKPACKS[opt.backpack] && GameData.BACKPACKS[opt.backpack].name) || '背包';
        const amN = (GameData.AMMO_TIERS && GameData.AMMO_TIERS[opt.ammo] && GameData.AMMO_TIERS[opt.ammo].name) || '弹药';
        const spareMags = Math.max(1, Number(opt.spareMags) || (tier === 'legend' ? 3 : 2));
        const modTags = [];
        if (opt.mods && GameData.ATTACHMENTS) {
          Object.entries(opt.mods).forEach(([sk, mid]) => {
            if (mid && mid !== 'none' && GameData.ATTACHMENTS[sk] && GameData.ATTACHMENTS[sk][mid]) {
              modTags.push(GameData.ATTACHMENTS[sk][mid].name);
            }
          });
        }
        return `
          <div style="padding:10px 11px;border-radius:8px;background:rgba(12,22,38,0.95);border:1px solid ${cfg.color}66;display:flex;flex-direction:column;gap:5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <b style="color:${cfg.color};font-size:13px;">${opt.role || ('方案 #' + (idx + 1))}</b>
              <span style="font-size:10.5px;color:#ffd038;font-weight:700;">方案 ${idx + 1}</span>
            </div>
            <div style="font-size:11.5px;color:#e8f6ff;line-height:1.5;">
              <div>🔫 主武器：<b>${wN}</b></div>
              <div>🦺 胸挂：<b>${rN}</b></div>
              <div>📦 备匣直装胸挂：<b>${mN} ×${spareMags}</b>（满弹）</div>
              <div>🛡️ 防护：<b>${aN}</b> + <b>${hN}</b></div>
              <div>🎒 背包：<b>${bN}</b></div>
              <div>🔥 子弹直装胸挂：<b>${amN} ×${opt.ammoAmt}发</b> · 💉×${opt.medkit} 🔋×${opt.shield_cell}</div>
            </div>
            ${modTags.length ? `<div style="font-size:10.5px;color:#2cf4ff;background:rgba(44,244,255,0.08);border:1px solid rgba(44,244,255,0.25);border-radius:4px;padding:3px 6px;">🔧 预装配件：${modTags.join(' / ')}</div>` : ''}
            <button class="btn-primary-glow" data-pick-gt-opt="${idx}" style="margin-top:auto;padding:7px 10px;font-size:12px;" ${count <= 0 ? 'disabled' : ''}>
              ${count > 0 ? '✅ 选择此套并一键配装' : '暂无可用战备券'}
            </button>
          </div>`;
      }).join('');

      gtGrid.querySelectorAll('button[data-pick-gt-opt]:not([disabled])').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.pickGtOpt, 10);
          const opt = options[idx];
          if (!opt) return;
          const curS = GameStorage.get();
          ensureAndRefillGearTickets(curS);
          if ((curS.gearTickets[tier] || 0) <= 0) return alert(`暂无【${cfg.name}】！`);
          const prevFull = curS.gearTickets.basic >= ((GameData.GEAR_TICKETS.basic && GameData.GEAR_TICKETS.basic.maxHold) || 5);
          curS.gearTickets[tier]--;
          if (tier === 'basic' && prevFull) curS.gearTickets.lastBasicRefillAt = Date.now();
          const { rigMagsPlaced, rigAmmoPlaced, overflowAmmo } = applyGearKit(opt, cfg, tier);
          // Roll fresh options for next ticket use!
          curS.gearTickets.rolledPools[tier] = GameData.rollGearTicketOptions ? GameData.rollGearTicketOptions(tier) : [cfg.kit];
          GameStorage.save();
          GameAudio.lootReveal('gold');
          gtModal.classList.add('hidden');
          refreshLobby();
          const overflowNote = overflowAmmo > 0 ? `（其余 ${overflowAmmo} 发已存入仓库）` : '';
          alert(`✅ 已装备【${opt.role}】！已将 ${rigMagsPlaced} 个满弹备匣与 ${rigAmmoPlaced} 发子弹直接装入胸挂${overflowNote}！`);
        });
      });

      gtModal.classList.remove('hidden');
    }

    window.__ensureAndRefillGearTickets = ensureAndRefillGearTickets;
    window.__useGearTicket = useGearTicket;
    window.__grantStarterKit = grantStarterKit;
    // 结算页的两种免费再战：新手基础装备、战备券随机一套
    window.__rearm = {
      kit() {
        GameStorage.get().noviceKitDue = false;
        const cfg = GameData.GEAR_TICKETS.basic;
        applyGearKit({ ...cfg.kit, weapon: 'm4a1', armor: 'armor_lv1', helmet: 'helmet_lv1', mods: {}, ammoAmt: 120 }, cfg, 'basic');
        GameStorage.save();
      },
      ticket() {
        const s = GameStorage.get(), cfg = GameData.GEAR_TICKETS.basic;
        ensureAndRefillGearTickets(s);
        if (!(s.gearTickets.basic > 0)) return { ok: false };
        if (s.gearTickets.basic >= (cfg.maxHold || 5)) s.gearTickets.lastBasicRefillAt = Date.now();
        s.gearTickets.basic--;
        const pool = GameData.rollGearTicketOptions ? GameData.rollGearTicketOptions('basic') : [cfg.kit];
        applyGearKit(pool[0], cfg, 'basic');
        GameStorage.save();
      }
    };

    // Reusable Quick-Buy Modal for Stash & Extraction Lobby (Weapons / Helmets / Armors / Backpacks / Magazines / Ammo / Supplies)
    const qbModal = document.getElementById('quick-buy-modal');
    const qbTitle = document.getElementById('qb-modal-title');
    const qbCredits = document.getElementById('qb-modal-credits');
    const qbList = document.getElementById('qb-modal-list');
    const qbClose = document.getElementById('btn-qb-close');
    if (qbClose && qbModal) qbClose.addEventListener('click', () => { GameAudio.uiClick(); qbModal.classList.add('hidden'); });

    // ==================== 倉庫左側購物籃：買彈匣 → 詢問裝彈 → 扣款／扣彈 → 自動入胸掛 ====================
    const mlcModal = document.getElementById('mag-load-confirm-modal');
    const mlcSummary = document.getElementById('mlc-summary');
    const mlcAmmoSel = document.getElementById('mlc-ammo-select');
    const mlcBreakdown = document.getElementById('mlc-breakdown');
    const mlcBtnLoad = document.getElementById('btn-mlc-load');
    const mlcBtnEmpty = document.getElementById('btn-mlc-empty');
    const mlcBtnCancel = document.getElementById('btn-mlc-cancel');
    const mlcBtnClose = document.getElementById('btn-mlc-close');
    let activeMagLoadId = '';

    function closeMagLoadConfirmModal() {
      activeMagLoadId = '';
      if (mlcModal) mlcModal.classList.add('hidden');
    }

    function showMagCartResultToast(res) {
      if (!res) return;
      if (!res.ok) {
        if (res.reason === 'both_full') {
          showUiToast('胸挂和仓库都没有空位，本次未扣款。请先整理再购买。', 'warn');
        } else if (res.reason === 'insufficient_credits') {
          showUiToast(`断层币不足，还差 ✦${(res.shortage || 0).toLocaleString()}`, 'warn');
        } else {
          showUiToast('购买失败，本次未扣款。', 'warn');
        }
        return;
      }
      if (!res.loaded) {
        showUiToast(`空弹匣已放入${res.destination === 'rig' ? '胸挂' : '仓库'}。`, 'ok');
      } else if (res.destination === 'rig') {
        showUiToast(`已装填 ${res.roundsLoaded} 发，放入胸挂。花费 ✦${res.totalCost.toLocaleString()}`, 'ok');
      } else if (res.fallbackReason === 'no_rig') {
        showUiToast('未装备胸挂。弹匣已装填，存入仓库。', 'warn');
      } else if (res.fallbackReason === 'rig_full') {
        showUiToast(`胸挂放不下（需 ${res.w}×${res.h} 连续空格）。弹匣已装填，存入仓库。`, 'warn');
      } else {
        showUiToast(`弹匣已装填 ${res.roundsLoaded} 发，存入仓库。花费 ✦${res.totalCost.toLocaleString()}`, 'ok');
      }
    }

    function renderMagLoadConfirmQuote() {
      if (!activeMagLoadId || !mlcModal) return;
      const selectedAmmo = (mlcAmmoSel && mlcAmmoSel.value) || '';
      const q = GameStorage.quoteMagCartPurchase(activeMagLoadId, selectedAmmo);
      if (!q) { closeMagLoadConfirmModal(); return; }
      if (mlcSummary) {
        mlcSummary.innerHTML = `<div><b>${q.mag.name}</b> → ${q.weaponName}</div><div style="font-size:11px;color:#8fe9ff;margin-top:2px;">适配口径：<b>${q.caliber}</b> · 满载需装填 <b>${q.needRounds} 发</b></div>`;
      }
      if (mlcBreakdown) {
        const extraLine = q.boxesToBuy > 0
          ? `<div>需补购：<b>${q.boxesToBuy} 盒</b>（✦${q.ammoCost.toLocaleString()}）${q.extraToStock > 0 ? ` · 多余 ${q.extraToStock} 发入库` : ''}</div>`
          : '';
        const destNote = !q.hasRig
          ? `<div style="color:#ffd038;">⚠️ 当前未装备胸挂：装弹完成后将安全退回【仓库】</div>`
          : (q.rigSlot
            ? `<div style="color:#00ff9d;">✅ 自动入格：装弹后自动放入【${q.rigName}】空格 (${q.rigSlot.gx + 1},${q.rigSlot.gy + 1})</div>`
            : `<div style="color:#ffd038;">⚠️ 当前胸挂空间不足（需 ${q.mag.w || 1}×${q.mag.h || 2} 格）：装弹后将安全退回【仓库】</div>`);
        const balCls = q.canAffordWithAmmo ? 'mlc-bal' : 'mlc-bal short';
        mlcBreakdown.innerHTML = `
          <div>弹种：<b>${q.ammoCfg ? q.ammoCfg.name : '—'}</b></div>
          <div>所需子弹：<b>${q.needRounds} 发</b> · 优先扣库存：<b>${q.useStock} 发</b>（现有 ${q.stockAvail} 发）</div>
          ${extraLine}
          <div class="mlc-total">弹匣 ✦${q.magCost.toLocaleString()} + 弹药 ✦${q.ammoCost.toLocaleString()} = 合计 ✦${q.totalWithAmmo.toLocaleString()}</div>
          <div class="${balCls}">余额 ✦${q.creditsBefore.toLocaleString()} → ✦${q.creditsAfterWithAmmo.toLocaleString()}</div>
          ${destNote}
        `;
      }
      if (mlcBtnLoad) {
        if (q.canAffordWithAmmo) {
          mlcBtnLoad.disabled = false;
          mlcBtnLoad.textContent = '装填并放入胸挂';
        } else {
          mlcBtnLoad.disabled = true;
          mlcBtnLoad.textContent = `断层币不足，还差 ✦${(q.totalWithAmmo - q.creditsBefore).toLocaleString()}`;
        }
      }
      if (mlcBtnEmpty) {
        mlcBtnEmpty.disabled = !q.canAffordEmpty;
        mlcBtnEmpty.textContent = q.canAffordEmpty ? `只买空弹匣 (✦${q.magCost.toLocaleString()})` : '余额不足';
      }
    }

    function openMagLoadConfirmModal(magId) {
      const q = GameStorage.quoteMagCartPurchase(magId);
      if (!q) return;
      activeMagLoadId = magId;
      if (mlcAmmoSel && GameData.AMMO_TIERS) {
        const s = GameStorage.get();
        mlcAmmoSel.innerHTML = Object.values(GameData.AMMO_TIERS).map(am => {
          const totalStk = GameStorage.countStashAmmo ? GameStorage.countStashAmmo(am.id, s) : 0;
          return `<option value="${am.id}" ${am.id === q.ammoId ? 'selected' : ''}>${am.name}（仓库 ${totalStk} 发 · ✦${am.price.toLocaleString()}/盒）</option>`;
        }).join('');
      }
      renderMagLoadConfirmQuote();
      if (mlcModal) mlcModal.classList.remove('hidden');
    }

    if (mlcAmmoSel) mlcAmmoSel.addEventListener('change', () => { GameAudio.uiClick(); renderMagLoadConfirmQuote(); });
    if (mlcBtnCancel) mlcBtnCancel.addEventListener('click', () => { GameAudio.uiClick(); closeMagLoadConfirmModal(); });
    if (mlcBtnClose) mlcBtnClose.addEventListener('click', () => { GameAudio.uiClick(); closeMagLoadConfirmModal(); });
    if (mlcModal) {
      mlcModal.addEventListener('click', e => { if (e.target === mlcModal) closeMagLoadConfirmModal(); });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !mlcModal.classList.contains('hidden')) closeMagLoadConfirmModal();
      });
    }
    if (mlcBtnLoad) {
      mlcBtnLoad.addEventListener('click', () => {
        if (!activeMagLoadId) return;
        const ammoId = (mlcAmmoSel && mlcAmmoSel.value) || '';
        const res = GameStorage.purchaseMagFromCart({ magId: activeMagLoadId, loadAmmo: true, ammoId });
        closeMagLoadConfirmModal();
        showMagCartResultToast(res);
        if (res.ok) {
          GameAudio.lootReveal('gold');
          refreshLobby();
          if (qbModal && !qbModal.classList.contains('hidden')) openQuickBuyModal('magazine');
        }
      });
    }
    if (mlcBtnEmpty) {
      mlcBtnEmpty.addEventListener('click', () => {
        if (!activeMagLoadId) return;
        const res = GameStorage.purchaseMagFromCart({ magId: activeMagLoadId, loadAmmo: false });
        closeMagLoadConfirmModal();
        showMagCartResultToast(res);
        if (res.ok) {
          GameAudio.lootReveal('gold');
          refreshLobby();
          if (qbModal && !qbModal.classList.contains('hidden')) openQuickBuyModal('magazine');
        }
      });
    }
    window.__openMagLoadConfirmModal = openMagLoadConfirmModal;

    function openQuickBuyModal(category) {
      if (!qbModal || !qbList) return;
      const s = GameStorage.get();
      const titles = {
        weapon: '购买主战武器',
        helmet: '购买战术头盔',
        armor: '购买战术护甲',
        backpack: '购买战术背包',
        rig: '购买战术胸挂',
        magazine: '购买胸挂备匣',
        ammo: '购买穿甲弹药（60发/盒）',
        supply: '购买补给'
      };
      if (qbTitle) qbTitle.textContent = titles[category] || '快捷军需补给';
      if (qbCredits) qbCredits.textContent = `✦ ${(s.credits || 0).toLocaleString()}`;

      let items = [];
      if (category === 'weapon') {
        const allW = Object.values(GameData.WEAPONS || {});
        const catOrder = (GameData.WEAPON_CATEGORIES || []).map(c => c.id);
        items = allW.slice().sort((a, b) => catOrder.indexOf(a.type) - catOrder.indexOf(b.type));
      }
      else if (category === 'helmet') items = Object.values(GameData.HELMETS || {});
      else if (category === 'armor') items = Object.values(GameData.ARMORS || {});
      else if (category === 'backpack') items = Object.values(GameData.BACKPACKS || {});
      else if (category === 'rig') items = Object.values(GameData.TACTICAL_RIGS || {});
      else if (category === 'magazine') items = Object.values(GameData.MAGAZINES || {});
      else if (category === 'ammo') items = Object.values(GameData.AMMO_TIERS || {});
      else if (category === 'supply') items = Object.values(GameData.SUPPLIES || {});

      qbList.innerHTML = items.map(it => {
        const extra = category === 'ammo'
          ? `仓库 ${GameStorage.countStashAmmo(it.id, s)} 发 · 穿甲 ${Math.round((it.pen || 0) * 100)}%`
          : (category === 'supply'
            ? `库存 ${(s.supplies && s.supplies[it.id]) || 0} 个`
            : (category === 'rig'
              ? `${it.cols}×${it.rows}（${it.cols * it.rows}格）· ${it.layoutLabel || ''} · ${it.desc || ''}`
              : (category === 'backpack'
                ? `${it.cols}×${it.rows}（${it.cols * it.rows}格容量）· ${it.desc || ''}`
                : (it.desc || ''))));
        const wCat = (category === 'weapon' && GameData.getWeaponCategory) ? GameData.getWeaponCategory(it) : null;
        const catPill = wCat ? `<span style="display:inline-block;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:800;margin-right:5px;color:${wCat.color};background:${wCat.color}22;border:1px solid ${wCat.color}66;">${wCat.icon} ${wCat.name}</span>` : '';
        let thumbUrl = '';
        let fallbackSvg = '';
        const ver = (window.GameData && GameData.APP_BUILD) || 289;
        if (category === 'rig' && window.EquipmentVisuals) {
          thumbUrl = EquipmentVisuals.getRigImage(it.id);
          fallbackSvg = `icons/rigs/${it.id}.svg?v=${ver}`;
        } else if (category === 'backpack' && window.EquipmentVisuals) {
          thumbUrl = EquipmentVisuals.getBackpackImage(it.id);
          fallbackSvg = `icons/backpacks/${it.id}.svg?v=${ver}`;
        } else if (category === 'magazine' && window.EquipmentVisuals) {
          thumbUrl = EquipmentVisuals.getPartImage(it.id);
        }
        const vecFallback = (window.GameData && GameData.renderItemGraphicSVG)
          ? GameData.renderItemGraphicSVG({ id: it.id, gearId: it.id, gearType: category, rarity: it.rarity || 'rare' }).replace('grid-item-art', 'asset-fallback-svg')
          : '';
        const thumbHtml = thumbUrl
          ? `<div class="asset-media-box qb-thumb-box asset-loading">${vecFallback}<img class="qb-gear-thumb" src="${thumbUrl}" data-orig-src="${thumbUrl}" ${fallbackSvg ? `data-fb-src="${fallbackSvg}"` : ''} data-retryable="1" alt="${escHtml(it.name)}" loading="lazy" decoding="async" onload="GameAssetUI.onLoad(this)" onerror="GameAssetUI.onError(this)" /></div>`
          : '';
        const price = it.price || 1000;
        const curCredits = (GameStorage.get().credits || 0);
        const canAfford = curCredits >= price;
        const lackCredits = Math.max(0, price - curCredits);
        const btnLabel = category === 'ammo'
          ? '购买 +60发'
          : (category === 'supply' ? '购买 +1' : (category === 'magazine' ? '购买备匣' : '购买并装配'));
        const btnText = canAfford ? btnLabel : `差 ✦${lackCredits.toLocaleString()}`;
        return `
          <div style="padding:9px 10px;border-radius:8px;background:linear-gradient(155deg,rgba(12,18,38,0.95),rgba(24,10,44,0.92));border:1px solid ${canAfford ? 'rgba(0,245,255,0.38)' : 'rgba(248,113,113,0.32)'};display:flex;flex-direction:column;gap:5px;">
            <div style="display:flex;align-items:center;gap:8px;">
              ${thumbHtml}
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12.5px;color:#e8f6ff;">${catPill}${it.name}</div>
                <div style="font-size:11px;color:#8cb2d8;line-height:1.35;margin-top:2px;">${extra}</div>
              </div>
            </div>
            <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;padding-top:4px;">
              <span style="color:${canAfford ? '#ffd038' : '#f87171'};font-weight:800;font-size:12px;">✦ ${price.toLocaleString()}</span>
              <button class="btn-amber" data-qb-buy="${it.id}" ${canAfford ? '' : `disabled title="断层币不足：还差 ${lackCredits.toLocaleString()} 断层币"`} style="padding:3px 10px;font-size:11px;${canAfford ? '' : 'opacity:0.45;cursor:not-allowed;filter:grayscale(0.6);'}">${btnText}</button>
            </div>
          </div>`;
      }).join('');

      qbList.querySelectorAll('button[data-qb-buy]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.qbBuy;
          const it = items.find(x => x.id === id);
          if (!it) return;
          // 購物籃買彈匣 → 走裝彈詢問與原子入胸掛閉環
          if (category === 'magazine') {
            GameAudio.uiClick();
            openMagLoadConfirmModal(id);
            return;
          }
          const save = GameStorage.get();
          const price = it.price || 1000;
          if ((save.credits || 0) < price) return alert(`断层币不足！需要 ✦${price.toLocaleString()}，当前仅有 ✦${(save.credits || 0).toLocaleString()}`);
          save.credits -= price;
          if (category === 'ammo') {
            const addCnt = it.packSize || 60;
            const res = GameStorage.addAmmoToStash(id, addCnt, { forceEquip: true });
            showUiToast(`✅ 已购入【${it.name}】+${addCnt} 发并存入仓库（共 ${res.total} 发）`, 'success');
          } else if (category === 'supply') {
            if (!save.supplies) save.supplies = {};
            save.supplies[id] = (save.supplies[id] || 0) + 1;
          } else if (category === 'rig') {
            GameStorage.wearGear('rig', { gearId: id });
          } else {
            const fieldMap = { weapon: 'equippedWeapon', helmet: 'equippedHelmet', armor: 'equippedArmor', backpack: 'equippedBackpack', magazine: 'equippedMag' };
            const iconMap = { weapon: '🔫', helmet: '⛑️', armor: '🛡️', backpack: '🎒', magazine: '📦' };
            const eqField = fieldMap[category];
            // If slot already has an item, safely move old item to stash and equip new item!
            if (eqField && save[eqField]) unequipSlotToStash(category);
            if (eqField) {
              save[eqField] = id;
              if (category === 'weapon' && !save.ownedWeapons.includes(id)) save.ownedWeapons.push(id);
              if (category === 'helmet' && !save.ownedHelmets.includes(id)) save.ownedHelmets.push(id);
              if (category === 'armor' && !save.ownedArmors.includes(id)) save.ownedArmors.push(id);
              if (category === 'backpack' && !save.ownedBackpacks.includes(id)) save.ownedBackpacks.push(id);
            } else {
              const sz = GameStorage.getItemGridSize ? GameStorage.getItemGridSize(category, id) : { w: 2, h: 2 };
              save.stash.push({ id: 'gear_' + id, name: it.name, icon: iconMap[category] || '📦', w: sz.w, h: sz.h, value: Math.round(price * 0.7), rarity: it.rarity || 'rare', gearType: category, gearId: id, firVerified: true });
            }
          }
          GameStorage.save();
          GameAudio.lootReveal('gold');
          refreshLobby();
          openQuickBuyModal(category);
        });
      });

      qbModal.classList.remove('hidden');
    }
    window.__openQuickBuyModal = openQuickBuyModal;

    document.querySelectorAll('[data-quick-buy]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        GameAudio.uiClick();
        openQuickBuyModal(btn.dataset.quickBuy);
      });
    });

    // Pre-Deploy Combat Readiness & Safety Check Modal helper (supports Force Deploy!)
    let pendingForceLaunch = null;
    const preModal = document.getElementById('predeploy-modal');
    const preCancel = document.getElementById('btn-predeploy-cancel');
    const preStash = document.getElementById('btn-predeploy-stash');
    const preForce = document.getElementById('btn-predeploy-force');
    if (preCancel && preModal) preCancel.addEventListener('click', () => { GameAudio.uiClick(); preModal.classList.add('hidden'); pendingForceLaunch = null; });
    if (preStash && preModal) preStash.addEventListener('click', () => {
      GameAudio.uiClick();
      preModal.classList.add('hidden');
      pendingForceLaunch = null;
      const stBtn = document.querySelector('.nav-btn[data-tab="stash"]');
      if (stBtn) stBtn.click();
    });
    if (preForce && preModal) preForce.addEventListener('click', () => {
      GameAudio.uiClick();
      preModal.classList.add('hidden');
      const fn = pendingForceLaunch;
      pendingForceLaunch = null;
      if (typeof fn === 'function') fn();
    });

    window.__checkPreDeployAndLaunch = function (mapId, launchFn) {
      if (window.__skipPredeployOnce) return launchFn(); // 结算页刚选好整装方式，不再拦一次
      const s = GameStorage.get();
      const rd = GameData.computeCombatReadiness ? GameData.computeCombatReadiness(s) : null;
      const mp = (GameData.MAPS && GameData.MAPS[mapId]) || { name: '浮空转运港', minReadiness: 15000, readinessLv: 1 };
      const warns = [];
      if (rd) {
        if (!rd.hasWeapon) warns.push('🔪 当前未装备主武器（仅持近战刀跑刀）');
        if (rd.hasWeapon && rd.ammoCount <= 0) warns.push('🚨 当前装配弹药库存为 0 发！进图将没有备弹，建议先买子弹或搜刮补给！');
        else if (rd.hasWeapon && rd.ammoCount < 30) warns.push(`⚠️ 当前装配弹药仅剩 ${rd.ammoCount} 发，火力续航极低！`);
        if (rd.hasWeapon && !rd.hasMag) warns.push('📦 未装配枪上弹匣！建议装配扩容/快拔弹匣提升战备与续航。');
        const hasRigEq = !!(s.equippedRig && GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[s.equippedRig]);
        if (!hasRigEq) warns.push('⚡ 未装备战术胸挂！备匣与战术补给将无法快拔取用。');
        const raidPlan = GameStorage.getRaidAmmoPlan ? GameStorage.getRaidAmmoPlan() : null;
        if (rd.hasWeapon && hasRigEq && raidPlan && (raidPlan.rigMagRounds + raidPlan.rigLooseAmmo) <= 0) {
          warns.push('📦 胸挂内没有备弹！可将弹匣或弹药拖入胸挂以备战局换弹。');
        }
        if (!rd.hasArmor || !rd.hasHelmet) warns.push(`🛡️ 防护不全（${!rd.hasArmor ? '缺护甲 ' : ''}${!rd.hasHelmet ? '缺头盔' : ''}），易被 Boss 与高智商人机秒杀！`);
        if (rd.value < (mp.minReadiness || 0)) {
          warns.push(`🎖️ 战备等级不足！进入【${mp.name}】建议战备 Lv.${mp.readinessLv || 1}（≥ ✦${(mp.minReadiness || 0).toLocaleString()}），你当前为 ${rd.tier.name}（✦${rd.value.toLocaleString()}）。`);
        }
      }
      if (!warns.length || !preModal) {
        launchFn();
        return;
      }
      const sumEl = document.getElementById('predeploy-readiness-summary');
      const listEl = document.getElementById('predeploy-warnings-list');
      if (sumEl && rd) {
        sumEl.innerHTML = `当前战备：<b style="color:${rd.tier.color};">${rd.tier.name}（✦${rd.value.toLocaleString()}）</b> · 目标战区：<b>${mp.name}</b>（建议 ≥ ✦${(mp.minReadiness || 0).toLocaleString()}）`;
      }
      if (listEl) {
        listEl.innerHTML = warns.map(w => `<div style="padding:6px 8px;border-radius:6px;background:rgba(255,59,78,0.14);border:1px solid rgba(255,59,78,0.4);font-size:12px;color:#ffd2d8;">${w}</div>`).join('');
      }
      pendingForceLaunch = launchFn;
      preModal.classList.remove('hidden');
    };
    initKitAndParts();
    initLeaderboardUI();
    initMailboxUI();
    initExchangeUI();
    initMissionsAndMegaphoneUI();
    initModeHubZones();

    // Ranked mode toggle (synced across Extraction / 4v4 Arena / 5v5 Bomb; 1v1 Duel has no ranked)
    const rankedChks = [
      document.getElementById('chk-ranked-mode'),
      document.getElementById('chk-ranked-arena'),
      document.getElementById('chk-ranked-bomb')
    ].filter(Boolean);
    const syncRankedChks = (val) => {
      rankedChks.forEach(c => { c.checked = !!val; });
    };
    syncRankedChks(GameStorage.get().rankedEnabled !== false);
    rankedChks.forEach(chk => {
      chk.addEventListener('change', () => {
        const val = !!chk.checked;
        GameStorage.get().rankedEnabled = val;
        syncRankedChks(val);
        GameStorage.save();
        GameAudio.uiClick();
        renderAllModeRankCards();
        if (typeof syncLobbyDeployCorner === 'function') syncLobbyDeployCorner();
      });
    });

    // Clicking top-bar rank pill opens the Ranked & Leaderboard overview
    const rankPillEl = document.getElementById('ui-rank-pill');
    if (rankPillEl) {
      rankPillEl.addEventListener('click', () => {
        GameAudio.uiClick();
        const lbBtn = document.querySelector('.nav-btn[data-tab="leaderboard"]');
        if (lbBtn) lbBtn.click();
      });
    }

    // Expandable Stash Size (Spend credits to grow 10x10 -> 10x20!)
    const expandStashBtn = document.getElementById('btn-expand-stash');
    if (expandStashBtn) {
      expandStashBtn.addEventListener('click', async () => {
        const s = GameStorage.get();
        const curRows = GameStorage.getStashRows ? GameStorage.getStashRows() : 10;
        const cost = GameStorage.getStashExpandCost ? GameStorage.getStashExpandCost() : null;
        if (cost === null || curRows >= 20) return alert('✅ 仓库已扩容至最大规格（10×20 = 200 格）！');
        if (s.credits < cost) return alert(`✦ 断层币不足！本次扩容（+20 格，升级至 10×${curRows + 2}）需要 ✦${cost.toLocaleString()}！`);
        if (!(await showUiConfirm(`确认花费 ✦${cost.toLocaleString()} 断层币，将断层突袭仓库扩容 +20 格（升级至 10×${curRows + 2} = ${(curRows + 2) * 10} 格）？`, { title: '仓库扩容确认', confirmText: '确认扩容' }))) return;
        s.credits -= cost;
        s.stashRows = curRows + 2;
        GameStorage.save();
        GameAudio.lootReveal('gold');
        refreshLobby();
        alert(`🎉 仓库扩容成功！当前容量已升级至 10×${s.stashRows}（${s.stashRows * 10} 格）！`);
      });
    }

    // Unequip all body gear into multiplayer stash (strictly via GameStorage.unequipToStash so rig/bag settle & 7-slot mods stay consistent)
    const unequipAllBtn = document.getElementById('btn-unequip-all');
    if (unequipAllBtn) {
      unequipAllBtn.addEventListener('click', () => {
        const s = GameStorage.get();
        let moved = 0;
        const slots = [
          ['weapon', 'equippedWeapon'],
          ['helmet', 'equippedHelmet'],
          ['armor', 'equippedArmor'],
          ['backpack', 'equippedBackpack'],
          ['rig', 'equippedRig'],
          ['magazine', 'equippedMag']
        ];
        slots.forEach(([type, field]) => {
          if (s[field] && GameStorage.unequipToStash(type)) moved++;
        });
        if (moved === 0) return alert('当前身上没有穿戴装备，或多人仓库格子已满！');
        GameStorage.save();
        GameAudio.uiClick();
        refreshLobby();
        alert(`📥 已将身上 ${moved} 件装备卸下并放入【多人正式仓库】，现在可以去交易行上架或回收至黑市！`);
      });
    }

    // Stash scope tabs (Multiplayer Official vs Solo Isolated Stash)
    document.querySelectorAll('#stash-scope-tabs .subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        document.querySelectorAll('#stash-scope-tabs .subtab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentStashScope = btn.dataset.stashScope || 'multi';
        selectedStashIdx = 0;
        renderStashTab();
      });
    });
    const stashCatBar = document.getElementById('stash-cat-filters');
    if (stashCatBar) {
      stashCatBar.querySelectorAll('button[data-stash-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
          GameAudio.uiClick();
          currentStashCat = btn.dataset.stashCat || 'all';
          stashCatBar.querySelectorAll('button[data-stash-cat]').forEach(b => b.classList.toggle('active', b === btn));
          renderStashTab();
        });
      });
    }
    const sortStashBtn = document.getElementById('btn-sort-stash');
    if (sortStashBtn) {
      sortStashBtn.addEventListener('click', () => {
        if (!GameStorage.sortAndMergeStash) return;
        const cnt = GameStorage.sortAndMergeStash(currentStashScope === 'solo');
        GameAudio.lootReveal('rare');
        showUiToast(`✨ 已整理仓库（${cnt} 格），同类弹药已自动合并`, 'success');
        renderStashTab();
      });
    }
    const goMarketBtn = document.getElementById('btn-go-market-gear');
    if (goMarketBtn) {
      goMarketBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const exTab = document.querySelector('.nav-btn[data-tab="exchange"]');
        if (exTab) exTab.click();
      });
    }

    // Sell all stash
    document.getElementById('btn-sell-all').addEventListener('click', () => {
      handleRecycleAllToBlackMarket([currentStashScope === 'solo' ? 'soloStash' : 'stash']);
    });
    const mkSellAllBtn = document.getElementById('btn-market-sell-all');
    if (mkSellAllBtn) {
      mkSellAllBtn.addEventListener('click', () => {
        handleRecycleAllToBlackMarket();
      });
    }

    // Black Market sell-only category subtabs
    document.querySelectorAll('#market-sell-tabs .subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        document.querySelectorAll('#market-sell-tabs .subtab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentMarketTab = btn.dataset.market || 'all';
        renderMarket();
      });
    });

    const bmSearchInput = document.getElementById('bm-search-input');
    if (bmSearchInput) {
      bmSearchInput.addEventListener('input', () => {
        marketSearchQuery = (bmSearchInput.value || '').trim().toLowerCase();
        renderMarket();
      });
    }
    const bmSortBtn = document.getElementById('bm-sort-btn');
    if (bmSortBtn) {
      const sortOrder = ['value_desc', 'rarity_desc', 'stash_order'];
      const sortLabels = { value_desc: '高价优先', rarity_desc: '品质优先', stash_order: '仓库顺序' };
      bmSortBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const cur = sortOrder.indexOf(marketSortMode);
        marketSortMode = sortOrder[(cur + 1) % sortOrder.length];
        bmSortBtn.textContent = sortLabels[marketSortMode] || '高价优先';
        renderMarket();
      });
    }

    // Skin weapon selector
    document.getElementById('skin-weapon-select').addEventListener('change', e => {
      skinWeaponId = e.target.value;
      updateSkinPreviewModel();
      renderGunsmithMods();
      renderSkinsGrid();
    });

    // Workshop subtabs (Mods vs Weapon Compare vs 5-Tier Skins vs Knife Skins vs Operator Skins)
    const wsModsBtn = document.getElementById('ws-tab-mods');
    const wsCmpBtn = document.getElementById('ws-tab-compare');
    const wsSkinsBtn = document.getElementById('ws-tab-skins');
    const wsKnivesBtn = document.getElementById('ws-tab-knives');
    const wsThrowBtn = document.getElementById('ws-tab-throwskins');
    const wsOpSkinsBtn = document.getElementById('ws-tab-opskins');
    if (wsModsBtn && wsSkinsBtn && wsKnivesBtn && wsOpSkinsBtn) {
      const switchWs = tab => {
        GameAudio.uiClick();
        workshopSubtab = tab;
        wsModsBtn.classList.toggle('active', tab === 'mods');
        if (wsCmpBtn) wsCmpBtn.classList.toggle('active', tab === 'compare');
        wsSkinsBtn.classList.toggle('active', tab === 'skins');
        wsKnivesBtn.classList.toggle('active', tab === 'knives');
        if (wsThrowBtn) wsThrowBtn.classList.toggle('active', tab === 'throwskins');
        wsOpSkinsBtn.classList.toggle('active', tab === 'opskins');
        document.getElementById('workshop-mods-panel').classList.toggle('hidden', tab !== 'mods');
        const cmpP = document.getElementById('workshop-compare-panel');
        if (cmpP) cmpP.classList.toggle('hidden', tab !== 'compare');
        document.getElementById('workshop-skins-panel').classList.toggle('hidden', tab !== 'skins');
        document.getElementById('workshop-knives-panel').classList.toggle('hidden', tab !== 'knives');
        const thP = document.getElementById('workshop-throwskins-panel');
        if (thP) thP.classList.toggle('hidden', tab !== 'throwskins');
        document.getElementById('workshop-opskins-panel').classList.toggle('hidden', tab !== 'opskins');
        if (tab === 'compare') renderWeaponComparePanel();
        if (tab === 'throwskins') renderThrowableSkinsPanel();
        const isGunTab = (tab === 'mods' || tab === 'compare' || tab === 'skins');
        const wSelEl = document.getElementById('skin-weapon-select');
        const catBarEl = document.getElementById('gunsmith-cat-bar');
        const callBtnEl = document.getElementById('btn-toggle-callouts');
        const hintEl = document.getElementById('skin-preview-hint');
        if (wSelEl) wSelEl.classList.toggle('hidden', !isGunTab);
        if (catBarEl) catBarEl.classList.toggle('hidden', !isGunTab);
        if (callBtnEl) callBtnEl.classList.toggle('hidden', tab !== 'mods');
        if (hintEl) hintEl.textContent = tab === 'mods' ? '手动拖拽旋转 · 点击标注选配' : '按住拖拽 360° 旋转观赏 3D 模型';
        updateSkinPreviewModel();
      };
      wsModsBtn.addEventListener('click', () => switchWs('mods'));
      if (wsCmpBtn) wsCmpBtn.addEventListener('click', () => switchWs('compare'));
      wsSkinsBtn.addEventListener('click', () => switchWs('skins'));
      wsKnivesBtn.addEventListener('click', () => switchWs('knives'));
      if (wsThrowBtn) wsThrowBtn.addEventListener('click', () => switchWs('throwskins'));
      wsOpSkinsBtn.addEventListener('click', () => switchWs('opskins'));
    }

    // Redeem Code Handler
    const redeemBtn = document.getElementById('btn-redeem-code');
    if (redeemBtn) {
      redeemBtn.addEventListener('click', handleRedeemCode);
    }

    // Custom Top-up Amount Handler
    initCustomTopup();

    // 5-Tier skin filter buttons
    document.querySelectorAll('#skin-tier-filters .tier-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        GameAudio.uiClick();
        document.querySelectorAll('#skin-tier-filters .tier-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        skinTierFilter = pill.dataset.tier;
        renderSkinsGrid();
      });
    });

    // Pause & Settings sensitivity sliders (sync both Lobby Settings and Pause Menu!)
    initSettingsAndLayoutEditor();

    document.getElementById('btn-resume-game').addEventListener('click', () => GameEngine.resume());
    document.getElementById('btn-abort-raid').addEventListener('click', leaveMatch);

    // Inventory buttons
    document.getElementById('btn-close-inv').addEventListener('click', () => {
      stopSearchTimer();
      GameEngine.closeInventory();
    });
    document.getElementById('btn-loot-all').addEventListener('click', lootAllFromCrate);

    // Result buttons
    document.getElementById('btn-result-lobby').addEventListener('click', () => {
      document.getElementById('result-overlay').classList.add('hidden');
      GameEngine.stopToLobby();
      // 新手前三局阵亡：没点再战也免费补一套，回大厅不会两手空空
      claimNoviceKit();
      offerFirstMatchGateway();
    });
    document.getElementById('btn-result-again').addEventListener('click', () => {
      relaunchLast();
    });

    initMultiplayerUI();
    refreshLobby();
    initZoneNameOverlay();
    initMinimapLabels();
    initArtTilt();
  }

  // ==================== SETTINGS & DRAG-TO-EDIT UNIVERSAL HUD LAYOUT ====================
  const DRAGGABLE_IDS = [
    'hud-minimap-wrap', 'hud-top', 'hud-bottom-left', 'hud-bottom-right',
    'hud-chat-wrap', 'hud-live-ping-pill', 'hud-fps-pill', 'btn-toggle-cam-view',
    'm-btn-pause', 'm-btn-map', 'm-btn-bag', 'm-btn-unstuck', 'm-btn-interact',
    'joy-zone', 'm-btn-fire', 'm-btn-ads', 'm-btn-reload',
    'm-btn-swap', 'm-btn-jump', 'm-btn-slide',
    'm-btn-med', 'm-btn-shield', 'm-btn-frag', 'm-btn-flash', 'm-btn-smoke', 'm-btn-scan', 'm-btn-inspect'
  ];
  const HUD_PANEL_IDS = new Set([
    'hud-minimap-wrap', 'hud-top', 'hud-bottom-left', 'hud-bottom-right',
    'hud-chat-wrap', 'hud-live-ping-pill', 'hud-fps-pill', 'btn-toggle-cam-view'
  ]);

  const HUD_FINGER_PRESETS = {
    '2finger': {
      label: '二指常规',
      desc: '左手拇指移动 + 右拇指开火/开镜/跳铲，单手专注拉枪、新手上手最快',
      positions: {
        'hud-minimap-wrap': { leftPct: 1.5, topPct: 2 },
        'hud-bottom-left': { leftPct: 2, topPct: 21 },
        'hud-chat-wrap': { leftPct: 2, topPct: 37 },
        'hud-bottom-right': { leftPct: 48, topPct: 14 },
        'joy-zone': { leftPct: 2.5, topPct: 53 },
        'm-btn-fire': { leftPct: 84, topPct: 59 },
        'm-btn-ads': { leftPct: 73, topPct: 52 },
        'm-btn-jump': { leftPct: 89, topPct: 39 },
        'm-btn-slide': { leftPct: 74, topPct: 75 },
        'm-btn-reload': { leftPct: 64, topPct: 71 },
        'm-btn-swap': { leftPct: 70, topPct: 33 },
        'm-btn-med': { leftPct: 25, topPct: 70 },
        'm-btn-shield': { leftPct: 34, topPct: 70 },
        'm-btn-scan': { leftPct: 43, topPct: 70 },
        'm-btn-frag': { leftPct: 52, topPct: 70 },
        'm-btn-flash': { leftPct: 25, topPct: 85 },
        'm-btn-smoke': { leftPct: 34, topPct: 85 },
        'm-btn-inspect': { leftPct: 43, topPct: 85 },
        'm-btn-bag': { leftPct: 66.4, topPct: 12.5 },
        'm-btn-map': { leftPct: 74.8, topPct: 12.5 },
        'm-btn-unstuck': { leftPct: 83.2, topPct: 12.5 },
        'm-btn-pause': { leftPct: 91.6, topPct: 12.5 }
      },
      scales: {
        'joy-zone': 0.92, 'm-btn-fire': 1.08, 'm-btn-ads': 1.0,
        'm-btn-jump': 0.94, 'm-btn-slide': 0.94, 'm-btn-reload': 0.94,
        'm-btn-swap': 0.94, 'hud-minimap-wrap': 0.86, 'hud-bottom-left': 0.86,
        'hud-chat-wrap': 0.90, 'hud-bottom-right': 0.88
      }
    },
    '3finger': {
      label: '三指进阶',
      desc: '左上食指专职开火 + 左拇指移动 + 右拇指专心拉枪开镜，主流上分推荐',
      positions: {
        'm-btn-fire': { leftPct: 2.5, topPct: 11 },
        'joy-zone': { leftPct: 2.5, topPct: 52 },
        'hud-minimap-wrap': { leftPct: 18, topPct: 2 },
        'hud-bottom-left': { leftPct: 24, topPct: 50 },
        'hud-chat-wrap': { leftPct: 44, topPct: 50 },
        'hud-bottom-right': { leftPct: 48, topPct: 14 },
        'm-btn-ads': { leftPct: 84, topPct: 53 },
        'm-btn-jump': { leftPct: 89, topPct: 34 },
        'm-btn-slide': { leftPct: 78, topPct: 75 },
        'm-btn-reload': { leftPct: 71, topPct: 52 },
        'm-btn-swap': { leftPct: 67, topPct: 73 },
        'm-btn-med': { leftPct: 25, topPct: 70 },
        'm-btn-shield': { leftPct: 34, topPct: 70 },
        'm-btn-scan': { leftPct: 43, topPct: 70 },
        'm-btn-frag': { leftPct: 52, topPct: 70 },
        'm-btn-flash': { leftPct: 25, topPct: 85 },
        'm-btn-smoke': { leftPct: 34, topPct: 85 },
        'm-btn-inspect': { leftPct: 43, topPct: 85 },
        'm-btn-bag': { leftPct: 66.4, topPct: 12.5 },
        'm-btn-map': { leftPct: 74.8, topPct: 12.5 },
        'm-btn-unstuck': { leftPct: 83.2, topPct: 12.5 },
        'm-btn-pause': { leftPct: 91.6, topPct: 12.5 }
      },
      scales: {
        'joy-zone': 0.92, 'm-btn-fire': 1.14, 'm-btn-ads': 1.06,
        'm-btn-jump': 0.96, 'm-btn-slide': 0.96, 'm-btn-reload': 0.94,
        'm-btn-swap': 0.94, 'hud-minimap-wrap': 0.80, 'hud-bottom-left': 0.82,
        'hud-chat-wrap': 0.88, 'hud-bottom-right': 0.88
      }
    },
    '4finger': {
      label: '四指战神',
      desc: '左上食指开火 + 右上食指开镜/跳铲 + 右拇指 100% 空白拉枪区，硬核竞技满血身法',
      positions: {
        'm-btn-fire': { leftPct: 2.5, topPct: 11 },
        'm-btn-swap': { leftPct: 19, topPct: 33 },
        'joy-zone': { leftPct: 2.5, topPct: 52 },
        'hud-minimap-wrap': { leftPct: 22, topPct: 2 },
        'hud-bottom-left': { leftPct: 24, topPct: 50 },
        'hud-chat-wrap': { leftPct: 44, topPct: 50 },
        'hud-bottom-right': { leftPct: 68, topPct: 84 },
        'm-btn-bag': { leftPct: 38, topPct: 12.5 },
        'm-btn-map': { leftPct: 46.5, topPct: 12.5 },
        'm-btn-unstuck': { leftPct: 55, topPct: 12.5 },
        'm-btn-pause': { leftPct: 63.5, topPct: 12.5 },
        'm-btn-ads': { leftPct: 86, topPct: 11 },
        'm-btn-jump': { leftPct: 76, topPct: 13 },
        'm-btn-slide': { leftPct: 76, topPct: 32 },
        'm-btn-reload': { leftPct: 87, topPct: 34 },
        'm-btn-med': { leftPct: 25, topPct: 70 },
        'm-btn-shield': { leftPct: 34, topPct: 70 },
        'm-btn-scan': { leftPct: 43, topPct: 70 },
        'm-btn-frag': { leftPct: 52, topPct: 70 },
        'm-btn-flash': { leftPct: 25, topPct: 85 },
        'm-btn-smoke': { leftPct: 34, topPct: 85 },
        'm-btn-inspect': { leftPct: 43, topPct: 85 }
      },
      scales: {
        'joy-zone': 0.92, 'm-btn-fire': 1.14, 'm-btn-ads': 1.10,
        'm-btn-jump': 0.95, 'm-btn-slide': 0.95, 'm-btn-reload': 0.94,
        'm-btn-swap': 0.94, 'hud-minimap-wrap': 0.78, 'hud-bottom-left': 0.82,
        'hud-chat-wrap': 0.88, 'hud-bottom-right': 0.88
      }
    }
  };

  function syncHudPresetButtons(presetKey) {
    document.querySelectorAll('.hud-preset-btn[data-hud-preset]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.hudPreset === presetKey);
    });
    const descEl = document.getElementById('set-hud-preset-desc');
    if (descEl) {
      const cfg = HUD_FINGER_PRESETS[presetKey];
      descEl.textContent = cfg ? `当前：${cfg.label} · ${cfg.desc}` : '当前：自定义键位布局（可在下方随时重置或拖拽微调）';
    }
  }

  function applyHudFingerPreset(presetKey) {
    const cfg = HUD_FINGER_PRESETS[presetKey];
    if (!cfg) return;
    const store = GameStorage.get();
    if (!store.mobileLayout) store.mobileLayout = { scale: 1.0, opacity: 0.85, positions: {}, scales: {}, opacities: {} };
    const prevOpacity = store.mobileLayout.opacity != null ? store.mobileLayout.opacity : 0.85;
    const prevScale = store.mobileLayout.scale != null ? store.mobileLayout.scale : 1.0;
    const nextPos = {};
    Object.keys(cfg.positions).forEach(k => { nextPos[k] = { ...cfg.positions[k] }; });
    const nextScales = { ...cfg.scales };
    store.mobileLayout.preset = presetKey;
    store.mobileLayout.scale = prevScale;
    store.mobileLayout.opacity = prevOpacity;
    store.mobileLayout.positions = nextPos;
    store.mobileLayout.scales = nextScales;
    GameStorage.save();
    applyMobileLayout();
  }

  function applyMobileLayout() {
    const layout = GameStorage.get().mobileLayout || { scale: 1.0, opacity: 0.85, positions: {}, scales: {}, opacities: {} };
    if (!layout.scales) layout.scales = {};
    if (!layout.opacities) layout.opacities = {};
    const hasCustomPos = !!(layout.positions && Object.keys(layout.positions).length > 0);
    document.body.classList.toggle('hud-custom-pos', hasCustomPos);
    syncHudPresetButtons(layout.preset || '');
    const mc = document.getElementById('mobile-controls');
    if (mc) mc.style.opacity = '1';

    const globalAlpha = layout.opacity != null ? layout.opacity : 0.85;
    DRAGGABLE_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      const isHudPanel = HUD_PANEL_IDS.has(id);
      const gScale = isHudPanel ? 1.0 : (layout.scale || 1.0);
      const indScale = layout.scales[id] || 1.0;
      const finalScale = Number((gScale * indScale).toFixed(2));
      const pos = layout.positions && layout.positions[id];
      const centeredByCss = (id === 'hud-top' || id === 'm-btn-interact');

      if (pos) {
        el.style.transformOrigin = 'top left';
        el.style.transform = finalScale !== 1 ? `scale(${finalScale})` : '';
        el.style.setProperty('position', 'fixed', 'important');
        el.style.setProperty('left', pos.leftPct + '%', 'important');
        el.style.setProperty('top', pos.topPct + '%', 'important');
        el.style.setProperty('right', 'auto', 'important');
        el.style.setProperty('bottom', 'auto', 'important');
      } else {
        el.style.transformOrigin = '';
        if (centeredByCss) {
          el.style.transform = finalScale !== 1 ? `translateX(-50%) scale(${finalScale})` : '';
        } else {
          el.style.transform = finalScale !== 1 ? `scale(${finalScale})` : '';
        }
        el.style.removeProperty('position');
        el.style.removeProperty('left');
        el.style.removeProperty('top');
        el.style.removeProperty('right');
        el.style.removeProperty('bottom');
      }

      const defaultAlpha = isHudPanel ? 1.0 : globalAlpha;
      const indAlpha = layout.opacities[id] != null ? layout.opacities[id] : defaultAlpha;
      el.style.opacity = String(indAlpha);
    });
    if (hasCustomPos) requestAnimationFrame(() => clampCustomCtrlsToSafeArea(layout));
  }

  // ===== #2 劉海屏／橫屏安全區：自訂拖曳位置的按鍵若落入瀏海或圓角區，自動往內推回 =====
  let _safeProbe = null;
  function readSafeInsets() {
    if (!_safeProbe) {
      _safeProbe = document.createElement('div');
      _safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
        'padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left);';
      document.body.appendChild(_safeProbe);
    }
    const cs = getComputedStyle(_safeProbe);
    return {
      top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0,
      bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0
    };
  }
  function clampCustomCtrlsToSafeArea(layout) {
    const b = document.body;
    if (!b.classList.contains('mobile-mode') || b.classList.contains('virtual-landscape') || b.classList.contains('hud-layout-editing')) return;
    const ins = readSafeInsets();
    const vw = window.innerWidth, vh = window.innerHeight;
    const M = 4; // 與安全區邊緣保留的最小間距（px）
    DRAGGABLE_IDS.forEach(id => {
      const pos = layout.positions && layout.positions[id];
      const el = document.getElementById(id);
      if (!pos || !el || el.offsetParent === null) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      let dx = 0, dy = 0;
      if (r.left < ins.left + M) dx = ins.left + M - r.left;
      else if (r.right > vw - ins.right - M) dx = (vw - ins.right - M) - r.right;
      if (r.top < ins.top + M) dy = ins.top + M - r.top;
      else if (r.bottom > vh - ins.bottom - M) dy = (vh - ins.bottom - M) - r.bottom;
      if (dx) el.style.setProperty('left', `calc(${pos.leftPct}% + ${Math.round(dx)}px)`, 'important');
      if (dy) el.style.setProperty('top', `calc(${pos.topPct}% + ${Math.round(dy)}px)`, 'important');
    });
  }
  (function bindSafeAreaReflow() {
    let t = null;
    const re = () => { clearTimeout(t); t = setTimeout(() => { try { applyMobileLayout(); } catch (e) { } }, 180); };
    window.addEventListener('orientationchange', re);
    window.addEventListener('resize', re);
  })();

  function initSettingsAndLayoutEditor() {
    const save = GameStorage.get();

    function syncSliders() {
      const s = GameStorage.get();
      const pairs = [
        ['sens-slider', 'sens-val', s.sensitivity || 1.0, v => v.toFixed(2)],
        ['ads-sens-slider', 'ads-sens-val', s.adsSensitivity || 0.55, v => v.toFixed(2)],
        ['touch-sens-slider', 'touch-sens-val', s.touchSensitivity || 1.0, v => v.toFixed(1)],
        ['set-sens-slider', 'set-sens-val', s.sensitivity || 1.0, v => v.toFixed(2)],
        ['set-ads-slider', 'set-ads-val', s.adsSensitivity || 0.55, v => v.toFixed(2)],
        ['set-touch-slider', 'set-touch-val', s.touchSensitivity || 1.0, v => v.toFixed(1)],
        ['set-scale-slider', 'set-scale-val', (s.mobileLayout && s.mobileLayout.scale) || 1.0, v => Math.round(v * 100) + '%'],
        ['set-alpha-slider', 'set-alpha-val', (s.mobileLayout && s.mobileLayout.opacity) || 0.85, v => Math.round(v * 100) + '%']
      ];
      pairs.forEach(([sid, vid, val, fmt]) => {
        const sl = document.getElementById(sid);
        const lb = document.getElementById(vid);
        if (sl) sl.value = val;
        if (lb) lb.textContent = fmt(Number(val));
      });
      const invY = document.getElementById('set-invert-y');
      if (invY) invY.checked = !!s.invertY;
      const msSm = document.getElementById('set-mouse-smooth');
      if (msSm) msSm.checked = !!s.mouseSmooth;
      const aimAs = document.getElementById('set-ads-aim-assist');
      if (aimAs) aimAs.checked = s.adsAimAssist !== false;
      const codmBox = document.getElementById('codm-pro-settings-box');
      if (codmBox) codmBox.classList.toggle('hidden', !s.codmProUnlocked);
      const codmAds = document.getElementById('set-codm-auto-ads');
      if (codmAds) codmAds.checked = !!s.codmAutoAdsFire;
      const redeemAim = document.getElementById('set-redeem-auto-aim');
      if (redeemAim) redeemAim.checked = s.redeemAutoAim !== false;
      const ztBox = document.getElementById('zero-track-settings-box');
      if (ztBox) ztBox.classList.toggle('hidden', !s.zeroTrackUnlocked);
      const ztChk = document.getElementById('set-zero-track-enabled');
      if (ztChk) ztChk.checked = !!s.zeroTrackEnabled;
      const zgChk = document.getElementById('set-zero-guide-enabled');
      if (zgChk) zgChk.checked = s.zeroGuideEnabled !== false;
      const sharedBox = document.getElementById('redeem-shared-settings-box');
      if (sharedBox) sharedBox.classList.toggle('hidden', !(s.codmProUnlocked || s.zeroTrackUnlocked));
      const codmNs = document.getElementById('set-codm-no-spread');
      if (codmNs) codmNs.checked = s.codmNoSpread !== false;
      const zeroRec = document.getElementById('set-redeem-zero-recoil');
      if (zeroRec) zeroRec.checked = s.redeemZeroRecoil !== false;
      const infAmmo = document.getElementById('set-redeem-inf-ammo');
      if (infAmmo) infAmmo.checked = s.redeemInfAmmo !== false;
      const espChk = document.getElementById('set-redeem-esp');
      if (espChk) espChk.checked = s.redeemEsp !== false;
    }

    function bindRange(id, onVal) {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => {
        onVal(parseFloat(el.value));
        GameStorage.save();
        syncSliders();
        applyMobileLayout();
      });
    }

    bindRange('sens-slider', v => { GameStorage.get().sensitivity = v; });
    bindRange('set-sens-slider', v => { GameStorage.get().sensitivity = v; });
    bindRange('ads-sens-slider', v => { GameStorage.get().adsSensitivity = v; });
    bindRange('set-ads-slider', v => { GameStorage.get().adsSensitivity = v; });
    bindRange('touch-sens-slider', v => { GameStorage.get().touchSensitivity = v; });
    bindRange('set-touch-slider', v => { GameStorage.get().touchSensitivity = v; });
    bindRange('set-scale-slider', v => { GameStorage.get().mobileLayout.scale = v; });
    bindRange('set-alpha-slider', v => { GameStorage.get().mobileLayout.opacity = v; });

    // Sensitivity Quick Presets & Mouse Options
    document.querySelectorAll('.sens-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        const s = GameStorage.get();
        s.sensitivity = parseFloat(btn.dataset.sensPreset) || 1.0;
        s.adsSensitivity = parseFloat(btn.dataset.adsPreset) || 0.55;
        GameStorage.save();
        syncSliders();
      });
    });
    const invYChk = document.getElementById('set-invert-y');
    if (invYChk) invYChk.addEventListener('change', () => {
      GameStorage.get().invertY = !!invYChk.checked;
      GameStorage.save();
    });
    const msSmoothChk = document.getElementById('set-mouse-smooth');
    if (msSmoothChk) msSmoothChk.addEventListener('change', () => {
      GameStorage.get().mouseSmooth = !!msSmoothChk.checked;
      GameStorage.save();
    });
    const adsAimChk = document.getElementById('set-ads-aim-assist');
    if (adsAimChk) adsAimChk.addEventListener('change', () => {
      GameStorage.get().adsAimAssist = !!adsAimChk.checked;
      GameStorage.save();
    });
    const codmAdsChk = document.getElementById('set-codm-auto-ads');
    if (codmAdsChk) codmAdsChk.addEventListener('change', () => {
      GameStorage.get().codmAutoAdsFire = !!codmAdsChk.checked;
      GameStorage.save();
    });
    const redeemAimChk = document.getElementById('set-redeem-auto-aim');
    if (redeemAimChk) redeemAimChk.addEventListener('change', () => {
      GameStorage.get().redeemAutoAim = !!redeemAimChk.checked;
      GameStorage.save();
    });
    const codmNsChk = document.getElementById('set-codm-no-spread');
    if (codmNsChk) codmNsChk.addEventListener('change', () => {
      GameStorage.get().codmNoSpread = !!codmNsChk.checked;
      GameStorage.save();
    });
    const zeroRecChk = document.getElementById('set-redeem-zero-recoil');
    if (zeroRecChk) zeroRecChk.addEventListener('change', () => {
      GameStorage.get().redeemZeroRecoil = !!zeroRecChk.checked;
      GameStorage.save();
    });
    const infAmmoChk = document.getElementById('set-redeem-inf-ammo');
    if (infAmmoChk) infAmmoChk.addEventListener('change', () => {
      GameStorage.get().redeemInfAmmo = !!infAmmoChk.checked;
      GameStorage.save();
    });
    const espToggleChk = document.getElementById('set-redeem-esp');
    if (espToggleChk) espToggleChk.addEventListener('change', () => {
      GameStorage.get().redeemEsp = !!espToggleChk.checked;
      GameStorage.save();
    });
    const ztEnabledChk = document.getElementById('set-zero-track-enabled');
    if (ztEnabledChk) ztEnabledChk.addEventListener('change', () => {
      GameStorage.get().zeroTrackEnabled = !!ztEnabledChk.checked;
      GameStorage.save();
    });
    const zgEnabledChk = document.getElementById('set-zero-guide-enabled');
    if (zgEnabledChk) zgEnabledChk.addEventListener('change', () => {
      GameStorage.get().zeroGuideEnabled = !!zgEnabledChk.checked;
      GameStorage.save();
    });

    // Settings Modal Sub-Tabs (General / PC+Mouse Keybinds / Crosshair / Mobile)
    document.querySelectorAll('#settings-tabs-bar .set-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        const tab = btn.dataset.setTab;
        document.querySelectorAll('#settings-tabs-bar .set-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
        ['general', 'keybinds', 'crosshair', 'mobile'].forEach(t => {
          const panel = document.getElementById('set-panel-' + t);
          if (panel) {
            panel.classList.toggle('active', t === tab);
            panel.classList.toggle('hidden', t !== tab);
          }
        });
        if (tab === 'keybinds') renderKeybindsGrid();
        if (tab === 'crosshair') syncCrosshairEditor();
      });
    });

    // Custom Crosshair Editor + Live Preview
    function syncCrosshairEditor() {
      const s = GameStorage.get();
      if (!s.crosshair) s.crosshair = { color: '#2cf4ff', length: 12, thickness: 2, gap: 6, dot: true, outline: true, dynamic: true };
      const c = s.crosshair;
      const colIn = document.getElementById('ch-color-input');
      if (colIn) colIn.value = c.color || '#2cf4ff';
      const lenS = document.getElementById('ch-len-slider'), lenV = document.getElementById('ch-len-val');
      if (lenS) lenS.value = c.length; if (lenV) lenV.textContent = c.length;
      const thS = document.getElementById('ch-thick-slider'), thV = document.getElementById('ch-thick-val');
      if (thS) thS.value = c.thickness; if (thV) thV.textContent = c.thickness;
      const gpS = document.getElementById('ch-gap-slider'), gpV = document.getElementById('ch-gap-val');
      if (gpS) gpS.value = c.gap; if (gpV) gpV.textContent = c.gap;
      const dotC = document.getElementById('ch-dot-chk'); if (dotC) dotC.checked = c.dot !== false;
      const outC = document.getElementById('ch-outline-chk'); if (outC) outC.checked = c.outline !== false;
      const dynC = document.getElementById('ch-dynamic-chk'); if (dynC) dynC.checked = c.dynamic !== false;
      const pv = document.getElementById('ch-preview-box');
      if (pv) {
        const shadow = c.outline !== false ? '0 0 2px #000, 0 0 3px #000' : 'none';
        const t = pv.querySelector('.ch-top'), b = pv.querySelector('.ch-bottom');
        const l = pv.querySelector('.ch-left'), r = pv.querySelector('.ch-right');
        const d = pv.querySelector('.ch-dot');
        [t, b].forEach(el => { if (!el) return; el.style.width = c.thickness + 'px'; el.style.height = c.length + 'px'; el.style.background = c.color; el.style.boxShadow = shadow; el.style.left = `calc(50% - ${c.thickness / 2}px)`; });
        if (t) t.style.bottom = `calc(50% + ${c.gap}px)`;
        if (b) b.style.top = `calc(50% + ${c.gap}px)`;
        [l, r].forEach(el => { if (!el) return; el.style.height = c.thickness + 'px'; el.style.width = c.length + 'px'; el.style.background = c.color; el.style.boxShadow = shadow; el.style.top = `calc(50% - ${c.thickness / 2}px)`; });
        if (l) l.style.right = `calc(50% + ${c.gap}px)`;
        if (r) r.style.left = `calc(50% + ${c.gap}px)`;
        if (d) {
          d.style.display = c.dot !== false ? 'block' : 'none';
          const ds = Math.max(2, c.thickness + 1);
          d.style.width = ds + 'px'; d.style.height = ds + 'px'; d.style.background = c.color; d.style.boxShadow = shadow;
        }
      }
      if (window.GameEngine && GameEngine.applyCrosshairStyle) GameEngine.applyCrosshairStyle();
    }
    document.querySelectorAll('.ch-swatch').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        GameStorage.get().crosshair.color = btn.dataset.chCol;
        GameStorage.save();
        syncCrosshairEditor();
      });
    });
    const chColIn = document.getElementById('ch-color-input');
    if (chColIn) chColIn.addEventListener('input', () => { GameStorage.get().crosshair.color = chColIn.value; GameStorage.save(); syncCrosshairEditor(); });
    [['ch-len-slider', 'length'], ['ch-thick-slider', 'thickness'], ['ch-gap-slider', 'gap']].forEach(([id, prop]) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', () => { GameStorage.get().crosshair[prop] = parseInt(el.value, 10) || 0; GameStorage.save(); syncCrosshairEditor(); });
    });
    [['ch-dot-chk', 'dot'], ['ch-outline-chk', 'outline'], ['ch-dynamic-chk', 'dynamic']].forEach(([id, prop]) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => { GameStorage.get().crosshair[prop] = !!el.checked; GameStorage.save(); syncCrosshairEditor(); });
    });
    const resetChBtn = document.getElementById('btn-reset-crosshair');
    if (resetChBtn) resetChBtn.addEventListener('click', () => {
      GameAudio.uiClick();
      GameStorage.get().crosshair = { color: '#2cf4ff', length: 12, thickness: 2, gap: 6, dot: true, outline: true, dynamic: true };
      GameStorage.save();
      syncCrosshairEditor();
    });
    syncCrosshairEditor();

    // Interactive PC + Mouse Side-Button Keybinds Remapper
    const KEYBIND_LABELS = [
      ['moveForward', '⬆️ 向前移动'],
      ['moveBack', '⬇️ 向后移动'],
      ['moveLeft', '⬅️ 向左平移'],
      ['moveRight', '➡️ 向右平移'],
      ['jump', '🦘 跳跃'],
      ['sprint', '🏃 战术疾跑'],
      ['slide', '💨 战术滑铲'],
      ['leanLeft', '↙️ 左探头（掩体侧身）'],
      ['leanRight', '↗️ 右探头（掩体侧身）'],
      ['reload', '🔄 换弹'],
      ['interact', '🖐️ 互动 / 拾取 / 安拆包'],
      ['skill', '⚡ 行者技能'],
      ['stealth', '🤫 静步潜行'],
      ['inspect', '🔍 检视武器'],
      ['inventory', '🎒 背包 / 物资箱'],
      ['map', '🗺️ 战术地图'],
      ['pause', '⏸️ 暂停菜单'],
      ['unstuck', '🆘 紧急脱离卡死'],
      ['slot1', '🔫 切换主武器'],
      ['slot2', '🔪 切换近战刀'],
      ['medkit', '🩹 使用医疗包'],
      ['shield', '🛡️ 使用护盾电池'],
      ['frag', '💣 投掷破片雷'],
      ['flash', '⚡ 投掷闪光弹'],
      ['smoke', '🌫️ 投掷烟雾弹'],
      ['resonance', '🌌 星蚀共鸣模组'],
      ['buyMenu', '🛒 爆破买枪商店']
    ];
    let capturingAction = null;

    function cancelKeyCapture() {
      capturingAction = null;
      window.__keybindCapturing = false;
    }

    function renderKeybindsGrid() {
      const grid = document.getElementById('pc-keybinds-grid');
      if (!grid || !GameStorage.getKeybind) return;
      grid.innerHTML = KEYBIND_LABELS.map(([action, label]) => {
        const code = GameStorage.getKeybind(action);
        const isCap = capturingAction === action;
        return `<div class="kb-row">
          <span class="kb-label">${label}</span>
          <button type="button" class="kb-key-btn ${isCap ? 'capturing' : ''}" data-kb-action="${action}">
            ${isCap ? '按目标键，Esc 取消' : GameStorage.formatKeyCode(code)}
          </button>
        </div>`;
      }).join('');
      grid.querySelectorAll('.kb-key-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          GameAudio.uiClick();
          capturingAction = btn.dataset.kbAction;
          window.__keybindCapturing = true;
          renderKeybindsGrid();
        });
      });
    }

    function finishKeyCapture(code) {
      if (!GameStorage.isKeybindSupported(capturingAction, code)) {
        showUiToast('此按键保留给系统操作，请按其他键。', 'warn');
        return;
      }
      if (!GameStorage.setKeybind(capturingAction, code)) {
        showUiToast('无法交换这两个键位，请改用空闲按键。', 'warn');
        return;
      }
      GameEngine.refreshInputHints();
      GameAudio.uiClick();
      cancelKeyCapture();
      renderKeybindsGrid();
    }

    // 所有弹窗都能用 Esc 关：等于点它自己的关闭／取消按钮
    const ESC_CLOSE = {
      'settings-modal': 'btn-close-settings', 'app-download-modal': 'btn-close-app-dl', 'exit-confirm-modal': 'btn-exit-cancel',
      'mobile-hub-modal': 'btn-close-mobile-hub', 'mail-modal': 'btn-mail-close', 'account-menu-modal': 'btn-acc-close',
      'gm-grant-modal': 'btn-gm-close', 'rename-modal': 'btn-cancel-rename', 'safebox-modal': 'btn-safebox-close',
      'career-stats-modal': 'btn-career-close', 'onboarding-invite-modal': 'btn-onboard-later', 'tutorial-reward-modal': 'btn-tut-reward-ok',
      'friends-modal': 'btn-close-friends', 'hall-cabinet-modal': 'btn-close-hall-cabinets', 'auto-update-modal': 'btn-update-later',
      'gear-ticket-modal': 'btn-gt-close', 'quick-buy-modal': 'btn-qb-close', 'predeploy-modal': 'btn-predeploy-cancel',
      'tutorial-modal': 'btn-tut-modal-skip', 'bomb-buy-modal': 'btn-bomb-buy-close', 'item-3d-inspect-modal': 'btn-item-3d-close',
      'queue-overlay': 'btn-cancel-queue'
    };
    const ESC_IN_MATCH = ['bomb-buy-modal', 'friends-modal', 'hall-cabinet-modal', 'item-3d-inspect-modal']; // 对局中由引擎关，关完要重新捕获鼠标
    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.isComposing || capturingAction) return;
      const zOf = m => Number(getComputedStyle(m).zIndex) || 0;
      const top = [...document.querySelectorAll('.modal-overlay:not(.hidden)')].filter(m => m.getClientRects().length).sort((a, b) => zOf(a) - zOf(b)).pop();
      if (!top || (GameEngine.isRunning() && ESC_IN_MATCH.includes(top.id))) return;
      const btn = ESC_CLOSE[top.id] ? document.getElementById(ESC_CLOSE[top.id]) : top.querySelector('[data-close]');
      if (!btn) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      btn.click();
    }, true);

    window.addEventListener('keydown', e => {
      if (!capturingAction || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Escape') {
        cancelKeyCapture();
        renderKeybindsGrid();
        return;
      }
      finishKeyCapture(e.code);
    }, true);

    window.addEventListener('mousedown', e => {
      if (!capturingAction) return;
      const code = GameStorage.mouseButtonToKeyCode(e.button);
      if (!code) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      finishKeyCapture(code);
    }, true);

    // UID Copy & GM Targeted Item Grant Modal
    const copyUidBtn = document.getElementById('btn-acc-copy-uid');
    if (copyUidBtn) {
      copyUidBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const u = (window.GameAuth && GameAuth.getUid && GameAuth.getUid()) || 0;
        if (!u) return alert('当前为游客模式，登录或注册账号后即可获得永久数字 UID！');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(String(u)).catch(() => {});
        }
        alert(`✅ 已复制你的专属 UID：${u}`);
      });
    }
    const gmModal = document.getElementById('gm-grant-modal');
    const openGmAdminBtn = document.getElementById('btn-open-gm-admin-page');
    const openGmBtn = document.getElementById('btn-open-gm-grant');
    const closeGmBtn = document.getElementById('btn-gm-close');
    const gmTypeSel = document.getElementById('gm-item-type');
    const gmItemSel = document.getElementById('gm-item-id');
    const gmLookupBtn = document.getElementById('btn-gm-lookup');
    const gmSubmitBtn = document.getElementById('btn-gm-submit');
    const gmUserInfo = document.getElementById('gm-user-info');
    const gmResult = document.getElementById('gm-grant-result');

    function populateGmItems() {
      if (!gmTypeSel || !gmItemSel) return;
      const t = gmTypeSel.value;
      let opts = [];
      if (t === 'weapon') opts = Object.values(GameData.WEAPONS || {}).map(x => [x.id, x.name]);
      else if (t === 'skin') opts = Object.values(GameData.SKINS || {}).filter(x => x.id !== 'default' && !x.retired).map(x => [x.id, x.name]);
      else if (t === 'knife') opts = Object.values(GameData.KNIFE_SKINS || {}).filter(x => x.id !== 'knife_default').map(x => [x.id, x.name]);
      else if (t === 'operator_skin') opts = Object.values(GameData.OPERATOR_SKINS || {}).filter(x => x.id !== 'op_default').map(x => [x.id, x.name]);
      else if (t === 'loot') opts = (GameData.LOOT_ITEMS || []).slice().sort((a, b) => (b.value || 0) - (a.value || 0)).map(x => [x.id, `${x.icon || '💎'} ${x.name} (✦${(x.value || 0).toLocaleString()})`]);
      gmItemSel.innerHTML = opts.length
        ? opts.map(([id, name]) => `<option value="${id}">${name}</option>`).join('')
        : '<option value="">-- 请先选择类型 --</option>';
    }
    if (gmTypeSel) gmTypeSel.addEventListener('change', populateGmItems);
    if (openGmAdminBtn) openGmAdminBtn.addEventListener('click', () => {
      if (!(window.GameData && GameData.hasGmBackendAccess && GameData.hasGmBackendAccess(GameStorage.get()))) return;
      GameAudio.uiClick();
      const accM = document.getElementById('account-menu-modal');
      if (accM) accM.classList.add('hidden');
      const adminUrl = ((location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://eclipse-echo-cn.ryanuu46.workers.dev') + '/admin.html';
      window.open(adminUrl, '_blank', 'noopener');
    });
    if (openGmBtn && gmModal) openGmBtn.addEventListener('click', () => {
      if (!(window.GameData && GameData.hasGmBackendAccess && GameData.hasGmBackendAccess(GameStorage.get()))) return;
      GameAudio.uiClick();
      const accM = document.getElementById('account-menu-modal');
      if (accM) accM.classList.add('hidden');
      const myU = (window.GameAuth && GameAuth.getUid && GameAuth.getUid()) || '';
      const uidIn = document.getElementById('gm-uid-input');
      if (uidIn && !uidIn.value && myU) uidIn.value = String(myU);
      populateGmItems();
      gmModal.classList.remove('hidden');
    });
    if (closeGmBtn && gmModal) closeGmBtn.addEventListener('click', () => { GameAudio.uiClick(); gmModal.classList.add('hidden'); });
    const gmBaseUrl = () => (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
    if (gmLookupBtn) gmLookupBtn.addEventListener('click', async () => {
      GameAudio.uiClick();
      const key = (document.getElementById('gm-secret-input')?.value || '').trim();
      const uidVal = (document.getElementById('gm-uid-input')?.value || '').trim();
      if (!uidVal) return;
      if (gmUserInfo) gmUserInfo.textContent = '正在查询该 UID 玩家信息…';
      try {
        const resp = await fetch(gmBaseUrl() + '/api/admin/user?uid=' + encodeURIComponent(uidVal), { headers: { 'x-admin-key': key } });
        const data = await resp.json();
        if (resp.ok && data.ok && data.user) {
          const u = data.user;
          gmUserInfo.innerHTML = `✅ <b>${escHtml(u.nickname)}</b> (UID: <b style="color:var(--cyan);">${escHtml(u.uid)}</b> · 账号: ${escHtml(u.username)})<br>断层币: <b style="color:#ffd038;">✦${Number(u.credits || 0).toLocaleString()}</b> · 蚀晶: <b style="color:#ff80c8;">◈${Number(u.diamonds || 0).toLocaleString()}</b> · 经验卡: <b>${Number(u.weaponXpCards || 0)}</b> · 武器: ${Number(u.ownedWeaponsCount || 0)} 把 · 仓库: ${Number(u.stashCount || 0)} 件`;
        } else {
          gmUserInfo.innerHTML = `<span style="color:#ff5b77;">❌ ${escHtml(data.message || '查询失败')}</span>`;
        }
      } catch {
        if (gmUserInfo) gmUserInfo.innerHTML = `<span style="color:#ff5b77;">❌ 无法连接云端服务器</span>`;
      }
    });
    if (gmSubmitBtn) gmSubmitBtn.addEventListener('click', async () => {
      GameAudio.uiClick();
      const key = (document.getElementById('gm-secret-input')?.value || '').trim();
      const uidVal = (document.getElementById('gm-uid-input')?.value || '').trim();
      if (!uidVal) { if (gmResult) gmResult.innerHTML = '<span style="color:#ff5b77;">请先输入目标玩家 UID！</span>'; return; }
      const selOpt = gmItemSel && gmItemSel.options[gmItemSel.selectedIndex];
      const payload = {
        uid: uidVal,
        credits: Number(document.getElementById('gm-credits-input')?.value) || 0,
        diamonds: Number(document.getElementById('gm-diamonds-input')?.value) || 0,
        weaponXpCards: Number(document.getElementById('gm-xpcards-input')?.value) || 0,
        itemType: gmTypeSel ? gmTypeSel.value : '',
        itemId: gmItemSel ? gmItemSel.value : '',
        itemName: selOpt ? selOpt.textContent : '',
        message: (document.getElementById('gm-msg-input')?.value || '').trim()
      };
      if (gmResult) gmResult.innerHTML = '<span style="color:var(--cyan);">正在定向发放…</span>';
      try {
        const resp = await fetch(gmBaseUrl() + '/api/admin/grant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin-key': key },
          body: JSON.stringify(payload)
        });
        const data = await resp.json();
        if (resp.ok && data.ok) {
          gmResult.innerHTML = `<span style="color:#18ffa8;font-weight:800;">✅ ${escHtml(data.message)}</span>`;
          // If granting to self, pull updated cloud save immediately!
          const myUid = window.GameAuth && GameAuth.getUid && GameAuth.getUid();
          if (myUid && data.user && Number(data.user.uid) === Number(myUid) && GameAuth.getToken()) {
            await GameAuth.refreshCloudSave().catch(() => {});
          }
          if (gmLookupBtn) gmLookupBtn.click();
        } else {
          gmResult.innerHTML = `<span style="color:#ff5b77;">❌ ${escHtml(data.message || '发放失败')}</span>`;
        }
      } catch {
        if (gmResult) gmResult.innerHTML = '<span style="color:#ff5b77;">❌ 无法连接云端服务器</span>';
      }
    });

    const resetKbBtn = document.getElementById('btn-reset-keybinds');
    if (resetKbBtn) resetKbBtn.addEventListener('click', () => {
      GameAudio.uiClick();
      cancelKeyCapture();
      GameStorage.resetKeybinds();
      GameEngine.refreshInputHints();
      renderKeybindsGrid();
    });

    const langSel = document.getElementById('set-lang-select');
    if (langSel) {
      langSel.value = save.language || 'zh-CN';
      langSel.addEventListener('change', () => {
        const s = GameStorage.get();
        s.language = langSel.value;
        GameStorage.save();
        if (window.GameI18n) GameI18n.apply(s.language, !!s.mathMode);
      });
    }
    const mathChk = document.getElementById('set-math-mode');
    if (mathChk) {
      mathChk.checked = !!save.mathMode;
      mathChk.addEventListener('change', () => {
        const s = GameStorage.get();
        s.mathMode = !!mathChk.checked;
        GameStorage.save();
        if (window.GameI18n && GameI18n.setMathMode) GameI18n.setMathMode(s.mathMode);
      });
    }

    // Graphics Quality & Target FPS Controls (Settings Modal + Pause Overlay)
    const syncGraphicsUI = () => {
      const s = GameStorage.get();
      ['set-quality-select', 'pause-quality-select'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const notes = { min: '关阴影、粒子、反射、远景', low: '省电', medium: '无阴影', high: '有阴影', ultra: '精细阴影' };
        const names = { min: '极低', low: '流畅', medium: '高清', high: '超清', ultra: '极致原画' };
        [...el.options].forEach(o => { o.textContent = `${names[o.value]} (${+GameEngine.qualityRatio(o.value).toFixed(2)}× ${notes[o.value]})`; });
        el.value = s.graphicsQuality || 'high';
      });
      ['set-fps-select', 'pause-fps-select'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = String(typeof s.targetFps === 'number' ? s.targetFps : 60);
      });
      const showFpsChk = document.getElementById('set-show-fps');
      if (showFpsChk) showFpsChk.checked = s.showFps !== false;
      document.querySelectorAll('[data-hud-toggle]').forEach(box => { box.checked = s[box.dataset.hudToggle] !== false; });
      const presetEl = document.getElementById('set-visual-preset');
      if (presetEl) presetEl.value = s.visualPreset || 'delta';
    };
    ['set-quality-select', 'pause-quality-select'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => {
        GameStorage.get().graphicsQuality = el.value;
        GameStorage.get().gfxProbed = true;
        GameStorage.get().gfxSuspect = 'done'; // 玩家自己选的，之后不再自动改回
        GameStorage.save();
        syncGraphicsUI();
        if (window.GameEngine && GameEngine.applyGraphicsSettings) GameEngine.applyGraphicsSettings();
      });
    });
    ['set-fps-select', 'pause-fps-select'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => {
        GameStorage.get().targetFps = parseInt(el.value, 10) || 0;
        GameStorage.save();
        syncGraphicsUI();
        if (window.GameEngine && GameEngine.applyGraphicsSettings) GameEngine.applyGraphicsSettings();
      });
    });
    const showFpsChk = document.getElementById('set-show-fps');
    if (showFpsChk) showFpsChk.addEventListener('change', () => {
      GameStorage.get().showFps = !!showFpsChk.checked;
      GameStorage.save();
      if (window.GameEngine && GameEngine.applyGraphicsSettings) GameEngine.applyGraphicsSettings();
    });
    document.querySelectorAll('[data-hud-toggle]').forEach(box => box.addEventListener('change', () => {
      GameStorage.get()[box.dataset.hudToggle] = box.checked;
      GameStorage.save();
      if (window.GameNavHud) GameNavHud.applySettings();
    }));
    const presetEl = document.getElementById('set-visual-preset');
    if (presetEl) presetEl.addEventListener('change', () => {
      GameStorage.get().visualPreset = presetEl.value;
      GameStorage.save();
      syncGraphicsUI();
      if (window.GameEngine && GameEngine.applyGraphicsSettings) GameEngine.applyGraphicsSettings();
    });
    syncGraphicsUI();
    if (window.GameI18n) GameI18n.init();
    initTutorialModal();

    syncSliders();
    applyMobileLayout();

    const setModal = document.getElementById('settings-modal');
    const openBtn = document.getElementById('btn-open-settings');
    const closeBtn = document.getElementById('btn-close-settings');
    if (openBtn) openBtn.addEventListener('click', () => { GameAudio.uiClick(); syncSliders(); renderKeybindsGrid(); setModal.classList.remove('hidden'); });
    if (closeBtn) closeBtn.addEventListener('click', () => { GameAudio.uiClick(); cancelKeyCapture(); setModal.classList.add('hidden'); });

    // Exit Game Confirmation & Double-Back-Press Guard (Mobile & Browser Back Button)
    function performSafeExit() {
      try { GameStorage.save(); } catch { }
      try { if (window.Android && typeof window.Android.exitApp === 'function') { window.Android.exitApp(); return; } } catch { }
      try { window.close(); } catch { }
      document.body.innerHTML = `
        <div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#050b16;color:#e6f4ff;font-family:sans-serif;text-align:center;padding:24px;">
          <div style="font-size:42px;margin-bottom:10px;">🌌</div>
          <h2 style="margin:0 0 8px;color:#2cf4ff;">已安全保存进度并退出《星蚀回响》</h2>
          <p style="font-size:13px;color:#8ba8c8;margin:0 0 20px;">你现在可以放心关闭此页面或返回桌面。</p>
          <button onclick="location.reload()" style="padding:10px 22px;border-radius:8px;border:1px solid #2cf4ff;background:rgba(44,244,255,0.16);color:#fff;font-weight:800;cursor:pointer;">🔄 重新进入游戏</button>
        </div>`;
    }

    function isInGameSession() {
      const hs = document.getElementById('hud-screen');
      return !!(hs && hs.classList.contains('active'));
    }

    function openExitConfirmModal() {
      const m = document.getElementById('exit-confirm-modal');
      if (!m) return;
      const inGame = isInGameSession();
      const toLobbyBtn = document.getElementById('btn-exit-to-lobby');
      if (toLobbyBtn) toLobbyBtn.classList.toggle('hidden', !inGame);
      m.classList.remove('hidden');
    }

    const btnExitSet = document.getElementById('btn-exit-game-settings');
    if (btnExitSet) btnExitSet.addEventListener('click', () => {
      GameAudio.uiClick();
      cancelKeyCapture();
      setModal.classList.add('hidden');
      openExitConfirmModal();
    });
    const btnExitCancel = document.getElementById('btn-exit-cancel');
    if (btnExitCancel) btnExitCancel.addEventListener('click', () => {
      GameAudio.uiClick();
      document.getElementById('exit-confirm-modal').classList.add('hidden');
    });
    const btnExitToLobby = document.getElementById('btn-exit-to-lobby');
    if (btnExitToLobby) btnExitToLobby.addEventListener('click', () => {
      GameAudio.uiClick();
      document.getElementById('exit-confirm-modal').classList.add('hidden');
      leaveMatch();
    });
    const btnExitConfirm = document.getElementById('btn-exit-confirm');
    if (btnExitConfirm) btnExitConfirm.addEventListener('click', () => {
      GameAudio.uiClick();
      performSafeExit();
    });

    // Mobile / Browser Back button: hierarchical unwind (Layout Edit -> Open Modal -> In-Game Overlays/Pause -> Lobby Secondary Tab -> Double-Press Exit)
    let lastBackPressAt = 0;
    let backToastTimer = null;
    try { history.pushState({ szGuard: 1 }, ''); } catch { }
    window.addEventListener('popstate', () => {
      try { history.pushState({ szGuard: 1 }, ''); } catch { }
      const mcEl = document.getElementById('mobile-controls');
      if (mcEl && mcEl.classList.contains('layout-editing')) {
        const saveBtnEl = document.getElementById('btn-layout-save');
        if (saveBtnEl) saveBtnEl.click();
        return;
      }
      const openModalIds = [
        'exit-confirm-modal', 'bomb-buy-modal', 'item-3d-inspect-modal',
        'career-stats-modal', 'tutorial-reward-modal', 'gear-ticket-modal',
        'quick-buy-modal', 'tutorial-modal', 'predeploy-modal',
        'app-download-modal', 'megaphone-modal', 'gm-grant-modal',
        'mode-gateway-modal', 'deploy-prep-overlay', 'mail-modal', 'friends-modal', 'hall-cabinet-modal', 'mobile-hub-modal',
        'rename-modal', 'settings-modal', 'queue-overlay', 'account-menu-modal'
      ];
      for (const mid of openModalIds) {
        const el = document.getElementById(mid);
        if (el && !el.classList.contains('hidden')) {
          if (mid === 'item-3d-inspect-modal') {
            const c3d = document.getElementById('btn-item-3d-close');
            if (c3d) c3d.click();
            else el.classList.add('hidden');
          } else {
            el.classList.add('hidden');
          }
          return;
        }
      }
      if (isInGameSession()) {
        if (document.pointerLockElement && document.exitPointerLock) {
          try { document.exitPointerLock(); } catch { }
        }
        document.body.style.cursor = 'auto';
        const tmapOv = document.getElementById('tactical-map-overlay');
        if (tmapOv && !tmapOv.classList.contains('hidden')) {
          const cMap = document.getElementById('btn-tmap-close');
          if (cMap) cMap.click();
          else tmapOv.classList.add('hidden');
          return;
        }
        const invOv = document.getElementById('inventory-overlay');
        if (invOv && !invOv.classList.contains('hidden')) {
          const cInv = document.getElementById('btn-close-inv');
          if (cInv) cInv.click();
          else invOv.classList.add('hidden');
          return;
        }
        const pauseOv = document.getElementById('pause-overlay');
        if (pauseOv && !pauseOv.classList.contains('hidden')) {
          const rBtn = document.getElementById('btn-resume-game');
          if (rBtn) rBtn.click();
          else pauseOv.classList.add('hidden');
          return;
        }
        const resOv = document.getElementById('result-overlay');
        if (resOv && !resOv.classList.contains('hidden')) {
          if (window.GameEngine && typeof GameEngine.stopToLobby === 'function') GameEngine.stopToLobby();
          resOv.classList.add('hidden');
          return;
        }
        if (window.GameEngine && typeof GameEngine.togglePause === 'function') {
          GameEngine.togglePause();
        } else if (pauseOv) {
          pauseOv.classList.remove('hidden');
        }
        return;
      }
      // In Lobby on a secondary tab -> return cleanly to Main Lobby instead of exiting!
      const multiTab = document.getElementById('tab-multi');
      if (multiTab && !multiTab.classList.contains('active')) {
        const homeNavBtn = document.querySelector('.nav-btn[data-tab="multi"]');
        if (homeNavBtn) homeNavBtn.click();
        return;
      }
      const now = Date.now();
      if (now - lastBackPressAt < 2200) {
        performSafeExit();
      } else {
        lastBackPressAt = now;
        const bt = document.getElementById('back-exit-toast');
        if (bt) {
          bt.classList.remove('hidden');
          clearTimeout(backToastTimer);
          backToastTimer = setTimeout(() => bt.classList.add('hidden'), 2200);
        }
      }
    });

    // Enter interactive Drag-to-Customize Mobile HUD Layout Mode
    let layoutEditing = false;
    let layoutReturnTarget = 'lobby';
    const mc = document.getElementById('mobile-controls');
    const hud = document.getElementById('hud-screen');
    const bar = document.getElementById('layout-editor-bar');

    function startLayoutEdit(from) {
      layoutEditing = true;
      layoutReturnTarget = from;
      if (setModal) setModal.classList.add('hidden');
      document.getElementById('pause-overlay').classList.add('hidden');
      hud.classList.add('active');
      mc.classList.remove('hidden');
      mc.classList.add('layout-editing');
      document.body.classList.add('hud-layout-editing');
      bar.classList.remove('hidden');
      applyMobileLayout();
      selectEditButton(selectedEditBtnId);
    }

    function stopLayoutEdit() {
      layoutEditing = false;
      mc.classList.remove('layout-editing');
      document.body.classList.remove('hud-layout-editing');
      bar.classList.add('hidden');
      GameStorage.save();
      if (layoutReturnTarget === 'lobby') {
        hud.classList.remove('active');
        mc.classList.add('hidden');
      } else {
        document.getElementById('pause-overlay').classList.remove('hidden');
      }
    }

    const editLobbyBtn = document.getElementById('btn-open-layout-editor');
    const editPauseBtn = document.getElementById('btn-pause-edit-layout');
    if (editLobbyBtn) editLobbyBtn.addEventListener('click', () => startLayoutEdit('lobby'));
    if (editPauseBtn) editPauseBtn.addEventListener('click', () => startLayoutEdit('pause'));

    const saveLayoutBtn = document.getElementById('btn-layout-save');
    const resetLayoutBtn = document.getElementById('btn-layout-reset');
    const resetOneBtn = document.getElementById('btn-layout-reset-one');
    const layoutElSelect = document.getElementById('layout-el-select');
    let selectedEditBtnId = 'm-btn-fire';
    const BTN_LABELS = {
      'hud-minimap-wrap': '战术小地图', 'hud-top': '顶部战局信息',
      'hud-bottom-left': '血量护盾栏', 'hud-bottom-right': '弹药武器栏',
      'hud-chat-wrap': '语音文字栏', 'hud-live-ping-pill': '网络延迟',
      'hud-fps-pill': '帧率画质', 'btn-toggle-cam-view': '视角切换',
      'm-btn-pause': '设置/暂停键', 'm-btn-map': '大地图键',
      'm-btn-bag': '背包键', 'm-btn-unstuck': '脱困键', 'm-btn-interact': '交互拾取键',
      'joy-zone': '方向摇杆', 'm-btn-fire': '开火键', 'm-btn-ads': '开镜键',
      'm-btn-reload': '换弹键', 'm-btn-swap': '切枪/切刀', 'm-btn-jump': '跳跃键', 'm-btn-slide': '滑铲键',
      'm-btn-med': '医疗键', 'm-btn-shield': '护盾键', 'm-btn-frag': '手雷键', 'm-btn-flash': '闪光键',
      'm-btn-smoke': '烟雾键', 'm-btn-scan': '技能键', 'm-btn-inspect': '检视键'
    };
    const selNameEl = document.getElementById('layout-sel-name');
    const sizeRange = document.getElementById('layout-btn-size');
    const sizeValEl = document.getElementById('layout-btn-size-val');
    const alphaRange = document.getElementById('layout-btn-alpha');
    const alphaValEl = document.getElementById('layout-btn-alpha-val');

    if (layoutElSelect) {
      layoutElSelect.innerHTML = DRAGGABLE_IDS
        .map(id => `<option value="${id}">${BTN_LABELS[id] || id}</option>`)
        .join('');
      layoutElSelect.value = selectedEditBtnId;
      layoutElSelect.addEventListener('change', () => selectEditButton(layoutElSelect.value));
    }

    function selectEditButton(id) {
      selectedEditBtnId = id;
      DRAGGABLE_IDS.forEach(bid => {
        const b = document.getElementById(bid);
        if (b) b.classList.toggle('layout-selected', bid === id);
      });
      const layout = GameStorage.get().mobileLayout;
      if (!layout.scales) layout.scales = {};
      if (!layout.opacities) layout.opacities = {};
      const defaultAlpha = HUD_PANEL_IDS.has(id) ? 1.0 : (layout.opacity != null ? layout.opacity : 0.85);
      const curScale = layout.scales[id] || 1.0;
      const curAlpha = layout.opacities[id] != null ? layout.opacities[id] : defaultAlpha;
      if (layoutElSelect) layoutElSelect.value = id;
      if (selNameEl) selNameEl.textContent = `已选：${BTN_LABELS[id] || id}`;
      if (sizeRange) sizeRange.value = curScale;
      if (sizeValEl) sizeValEl.textContent = Math.round(curScale * 100) + '%';
      if (alphaRange) alphaRange.value = curAlpha;
      if (alphaValEl) alphaValEl.textContent = Math.round(curAlpha * 100) + '%';
    }

    function setSelectedBtnScale(val) {
      const clamped = Math.max(0.45, Math.min(1.80, Number(val) || 1.0));
      const layout = GameStorage.get().mobileLayout;
      if (!layout.scales) layout.scales = {};
      layout.scales[selectedEditBtnId] = Number(clamped.toFixed(2));
      if (sizeRange) sizeRange.value = layout.scales[selectedEditBtnId];
      if (sizeValEl) sizeValEl.textContent = Math.round(layout.scales[selectedEditBtnId] * 100) + '%';
      applyMobileLayout();
    }

    function setSelectedBtnAlpha(val) {
      const clamped = Math.max(0.15, Math.min(1.00, Number(val) || 0.85));
      const layout = GameStorage.get().mobileLayout;
      if (!layout.opacities) layout.opacities = {};
      layout.opacities[selectedEditBtnId] = Number(clamped.toFixed(2));
      if (alphaRange) alphaRange.value = layout.opacities[selectedEditBtnId];
      if (alphaValEl) alphaValEl.textContent = Math.round(layout.opacities[selectedEditBtnId] * 100) + '%';
      applyMobileLayout();
    }

    if (sizeRange) sizeRange.addEventListener('input', () => setSelectedBtnScale(parseFloat(sizeRange.value)));
    if (alphaRange) alphaRange.addEventListener('input', () => setSelectedBtnAlpha(parseFloat(alphaRange.value)));
    const smallerBtn = document.getElementById('btn-layout-smaller');
    const biggerBtn = document.getElementById('btn-layout-bigger');
    if (smallerBtn) smallerBtn.addEventListener('click', () => {
      const cur = (GameStorage.get().mobileLayout.scales && GameStorage.get().mobileLayout.scales[selectedEditBtnId]) || 1.0;
      setSelectedBtnScale(cur - 0.1);
    });
    if (biggerBtn) biggerBtn.addEventListener('click', () => {
      const cur = (GameStorage.get().mobileLayout.scales && GameStorage.get().mobileLayout.scales[selectedEditBtnId]) || 1.0;
      setSelectedBtnScale(cur + 0.1);
    });

    document.querySelectorAll('.hud-preset-btn[data-hud-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        const key = btn.dataset.hudPreset;
        applyHudFingerPreset(key);
        if (layoutEditing) selectEditButton(selectedEditBtnId);
      });
    });

    if (saveLayoutBtn) saveLayoutBtn.addEventListener('click', () => { GameAudio.uiClick(); stopLayoutEdit(); });
    if (resetOneBtn) {
      resetOneBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const layout = GameStorage.get().mobileLayout;
        if (layout.positions) delete layout.positions[selectedEditBtnId];
        if (layout.scales) delete layout.scales[selectedEditBtnId];
        if (layout.opacities) delete layout.opacities[selectedEditBtnId];
        layout.preset = '';
        GameStorage.save();
        applyMobileLayout();
        selectEditButton(selectedEditBtnId);
      });
    }
    if (resetLayoutBtn) {
      resetLayoutBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        GameStorage.get().mobileLayout = { scale: 1.0, opacity: 0.85, preset: '', positions: {}, scales: {}, opacities: {} };
        GameStorage.save();
        syncSliders();
        applyMobileLayout();
        selectEditButton(selectedEditBtnId);
      });
    }

    // Bind pointer drag & tap-to-select on ALL 27 customizable HUD panels & buttons (supports virtual-landscape 90deg!)
    const getLayoutLocalPt = (ev, isVL) => isVL
      ? { x: ev.clientY, y: window.innerWidth - ev.clientX }
      : { x: ev.clientX, y: ev.clientY };

    DRAGGABLE_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      let dragging = false;
      let offX = 0, offY = 0;

      el.addEventListener('pointerdown', e => {
        if (!layoutEditing) return;
        e.preventDefault();
        e.stopPropagation();
        selectEditButton(id);
        dragging = true;
        const isVL = !!(window.isVirtualLandscape && window.isVirtualLandscape());
        const pt = getLayoutLocalPt(e, isVL);
        const rect = el.getBoundingClientRect();
        const elLeft = isVL ? rect.top : rect.left;
        const elTop = isVL ? (window.innerWidth - rect.right) : rect.top;
        offX = pt.x - elLeft;
        offY = pt.y - elTop;
        try { el.setPointerCapture(e.pointerId); } catch { }
      });

      el.addEventListener('pointermove', e => {
        if (!dragging || !layoutEditing) return;
        e.preventDefault();
        const isVL = !!(window.isVirtualLandscape && window.isVirtualLandscape());
        const vpW = isVL ? window.innerHeight : window.innerWidth;
        const vpH = isVL ? window.innerWidth : window.innerHeight;
        const pt = getLayoutLocalPt(e, isVL);
        const x = Math.max(0, Math.min(vpW - 40, pt.x - offX));
        const y = Math.max(4, Math.min(vpH - 24, pt.y - offY));
        const leftPct = Number((x / vpW * 100).toFixed(2));
        const topPct = Number((y / vpH * 100).toFixed(2));
        el.style.transformOrigin = 'top left';
        const gScale = HUD_PANEL_IDS.has(id) ? 1.0 : ((GameStorage.get().mobileLayout && GameStorage.get().mobileLayout.scale) || 1.0);
        const indScale = (GameStorage.get().mobileLayout.scales && GameStorage.get().mobileLayout.scales[id]) || 1.0;
        const finalScale = Number((gScale * indScale).toFixed(2));
        el.style.transform = finalScale !== 1 ? `scale(${finalScale})` : '';
        el.style.setProperty('position', 'fixed', 'important');
        el.style.setProperty('left', leftPct + '%', 'important');
        el.style.setProperty('top', topPct + '%', 'important');
        el.style.setProperty('right', 'auto', 'important');
        el.style.setProperty('bottom', 'auto', 'important');
        GameStorage.get().mobileLayout.positions[id] = { leftPct, topPct };
        document.body.classList.add('hud-custom-pos');
        GameStorage.get().mobileLayout.preset = '';
        syncHudPresetButtons('');
      });

      const endDrag = () => { dragging = false; };
      el.addEventListener('pointerup', endDrag);
      el.addEventListener('pointercancel', endDrag);
    });
  }

  // ==================== MULTIPLAYER LOBBY UI ====================
  function initMultiplayerUI() {
    if (!window.GameNet) return;
    const nickEl = document.getElementById('mp-nickname');
    const urlEl = document.getElementById('mp-server-url');
    const dotEl = document.getElementById('mp-status-dot');
    const statusTxt = document.getElementById('mp-status-text');
    const pingBadge = document.getElementById('mp-ping-badge');
    const roomsList = document.getElementById('mp-rooms-list');

    if (nickEl) {
      nickEl.value = GameStorage.get().nickname || '特工-001';
    }
    initRenameModal();
    const nodeSel = document.getElementById('mp-node-select');
    if (urlEl) {
      urlEl.value = GameNet.defaultServerUrl();
      if (nodeSel) {
        const curU = urlEl.value.replace(/\/+$/, '');
        if (curU === 'wss://eclipse-echo-cn.ryanuu46.workers.dev') {
          nodeSel.value = 'wss://eclipse-echo-cn.ryanuu46.workers.dev';
        } else if (curU === 'wss://sector-zero-game.onrender.com') {
          nodeSel.value = 'wss://sector-zero-game.onrender.com';
        } else {
          nodeSel.value = 'custom';
          urlEl.classList.remove('hidden');
        }
        nodeSel.addEventListener('change', () => {
          GameAudio.uiClick();
          if (nodeSel.value === 'custom') {
            urlEl.classList.remove('hidden');
            urlEl.focus();
          } else {
            urlEl.classList.add('hidden');
            urlEl.value = nodeSel.value;
            GameNet.connect(nodeSel.value);
          }
        });
      }
    }

    document.getElementById('btn-mp-connect').addEventListener('click', () => {
      GameAudio.uiClick();
      if (nickEl) {
        const cand = nickEl.value.trim() || '行者-001';
        if (window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(cand)) {
          alert('⚠️ ' + ((GameData.getNicknameBlockReason && GameData.getNicknameBlockReason(cand)) || '该昵称包含系统屏蔽词或表情符号，请更换其他昵称！'));
          nickEl.value = GameStorage.get().nickname || '行者-001';
          return;
        }
        GameStorage.get().nickname = cand;
        GameStorage.save();
      }
      GameNet.connect(urlEl.value);
    });

    document.getElementById('btn-mp-refresh').addEventListener('click', () => {
      GameAudio.uiClick();
      if (!GameNet.isConnected()) return alert('请先点击「连接」接入联机服务器！');
      GameNet.refreshRooms();
    });

    // Squad Size Pills (1 / 2 / 3 / 4)
    document.querySelectorAll('#mp-squad-pills .sq-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        GameAudio.uiClick();
        setLobbySquadSize(pill.dataset.sq);
      });
    });

    // Matchmaking Queue UI State (real players first -> auto AI backfill on timeout/shortage)
    let queueTimerId = null;
    let queueStartMs = 0;
    const queueOverlay = document.getElementById('queue-overlay');
    const queueModeLbl = document.getElementById('queue-mode-label');
    const queueCountTxt = document.getElementById('queue-count-text');
    const queueTimerTxt = document.getElementById('queue-timer-text');

    function openQueueOverlay(qMode, qMapId, qSquad) {
      if (!queueOverlay) return;
      const mInfo = (GameData.MAPS && GameData.MAPS[qMapId]) || GameData.MAPS.cargo_bay;
      const modeName = qMode === 'bomb' ? '5v5 星核爆破' : (qMode === 'duel' ? '1v1 单挑' : (qMode === 'arena' ? '4v4 星穹演武' : (qMode === 'br' ? '星蚀大逃杀' : '排位断层突袭')));
      const needCount = qMode === 'bomb' ? 10 : (qMode === 'arena' ? 8 : (qMode === 'duel' ? 2 : (qMode === 'br' ? 16 : ((mInfo.squadCount || 3) * (qSquad || 4)))));
      const suffix = (qMode === 'extraction' || qMode === 'br') ? ` · ${qSquad || 1}排` : '';
      const policy = getModeRankPolicy(qMode);
      const fallbackSec = policy.queueWaitSec || (qMode === 'duel' ? 6 : 8);
      if (queueModeLbl) queueModeLbl.textContent = `${modeName} · ${mInfo.name}${suffix}`;
      if (queueCountTxt) queueCountTxt.textContent = `正在匹配：1 / ${needCount} 玩家`;
      queueStartMs = Date.now();
      if (queueTimerId) clearInterval(queueTimerId);
      queueTimerId = setInterval(() => {
        const sec = Math.floor((Date.now() - queueStartMs) / 1000);
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        if (!policy.allowAiMatch) {
          if (queueTimerTxt) queueTimerTxt.textContent = `已等待 ${mm}:${ss} · ${policy.tierIcon}${policy.tierName}(${policy.rp}RP) 高段位纯净真人匹配（不匹人机，等待真人加入…）`;
          return;
        }
        if (queueTimerTxt) queueTimerTxt.textContent = `已等待 ${mm}:${ss} · ${policy.tierIcon}${policy.tierName}(${policy.rp}RP) 真人优先匹配中…`;
        if (sec >= fallbackSec) {
          GameNet.cancelQueue();
          closeQueueOverlay();
          const sqOpts = getLobbySquadOptions();
          const startOpts = {
            ...sqOpts,
            squadSize: qSquad || sqOpts.squadSize || 1,
            aiBackfill: true,
            ...(qMode === 'extraction' ? { difficulty: ensureValidExtractDiff(qMapId) } : {})
          };
          GameEngine.start(qMode, null, qMapId, startOpts);
        }
      }, 500);
      queueOverlay.classList.remove('hidden');
    }

    function closeQueueOverlay() {
      if (queueTimerId) { clearInterval(queueTimerId); queueTimerId = null; }
      if (queueOverlay) queueOverlay.classList.add('hidden');
    }

    const cancelQueueBtn = document.getElementById('btn-cancel-queue');
    if (cancelQueueBtn) {
      cancelQueueBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        GameNet.cancelQueue();
        closeQueueOverlay();
      });
    }

    document.getElementById('btn-mp-quick-ext').addEventListener('click', () => {
      GameAudio.uiClick();
      const mapEl = document.getElementById('mp-create-map');
      const mId = mapEl ? mapEl.value : selectedMapId;
      const policy = getModeRankPolicy('extraction');
      const go = () => {
        if (!GameNet.isConnected()) {
          if (!policy.allowAiMatch) {
            showToast(`👑 ${policy.tierIcon}${policy.tierName}(${policy.rp}RP) 高段位排位禁止匹人机，请等待联机重连或关闭排位开关！`);
            return;
          }
          GameEngine.start('extraction', null, mId, { ...getLobbySquadOptions(), aiBackfill: true, difficulty: ensureValidExtractDiff(mId) });
          return;
        }
        window.__requestedMatchMode = 'extraction';
        openQueueOverlay('extraction', mId, selectedSquadSize);
        GameNet.startQueue('extraction', mId, selectedSquadSize, { rankPoints: policy.rp, noAiBackfill: !policy.allowAiMatch, difficulty: ensureValidExtractDiff(mId) });
      };
      if (window.__checkPreDeployAndLaunch) window.__checkPreDeployAndLaunch(mId, go);
      else go();
    });

    document.getElementById('btn-mp-quick-arena').addEventListener('click', () => {
      GameAudio.uiClick();
      const mapEl = document.getElementById('mp-create-map');
      const mId = mapEl ? mapEl.value : selectedMapId;
      const policy = getModeRankPolicy('arena');
      if (!GameNet.isConnected()) {
        if (!policy.allowAiMatch) {
          showToast(`👑 ${policy.tierIcon}${policy.tierName}(${policy.rp}RP) 高段位排位禁止匹人机，请等待联机重连或关闭排位开关！`);
          return;
        }
        GameEngine.start('arena', null, mId, { ...getLobbySquadOptions(), aiBackfill: true });
        return;
      }
      openQueueOverlay('arena', mId, 4);
      GameNet.startQueue('arena', mId, 4, { rankPoints: policy.rp, noAiBackfill: !policy.allowAiMatch });
    });

    const duelCreateBtn = document.getElementById('btn-duel-create-room');
    if (duelCreateBtn) {
      duelCreateBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        if (!GameNet.isConnected()) return alert('正在连接云端联机服务器，请稍等 2 秒再试！');
        GameNet.createRoom('duel', (GameStorage.get().nickname || '特工') + '的单挑房', 'cargo_bay', 1);
      });
    }
    const duelJoinBtn = document.getElementById('btn-duel-join-room');
    if (duelJoinBtn) {
      duelJoinBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        if (!GameNet.isConnected()) return alert('请先连接云端联机服务器！');
        const inp = document.getElementById('duel-join-code-inp');
        const code = (inp ? inp.value : '').trim().toUpperCase();
        if (!code) return alert('请输入 4 位单挑房号！');
        GameNet.joinRoom(code, 'duel', 'cargo_bay', 1);
      });
    }
    const bombBtn = document.getElementById('btn-mp-quick-bomb');
    if (bombBtn) {
      bombBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const mapEl = document.getElementById('mp-create-map');
        const mId = mapEl ? mapEl.value : selectedMapId;
        const policy = getModeRankPolicy('bomb');
        if (!GameNet.isConnected()) {
          if (!policy.allowAiMatch) {
            showToast(`👑 ${policy.tierIcon}${policy.tierName}(${policy.rp}RP) 高段位排位禁止匹人机，请等待联机重连或关闭排位开关！`);
            return;
          }
          GameEngine.start('bomb', null, mId, { ...getLobbySquadOptions(), aiBackfill: true });
          return;
        }
        openQueueOverlay('bomb', mId, 5);
        GameNet.startQueue('bomb', mId, 5, { rankPoints: policy.rp, noAiBackfill: !policy.allowAiMatch });
      });
    }
    const brBtn = document.getElementById('btn-mp-quick-br');
    if (brBtn) {
      brBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const mapEl = document.getElementById('mp-create-map');
        const mId = mapEl ? mapEl.value : selectedMapId;
        const policy = getModeRankPolicy('br');
        if (!GameNet.isConnected()) {
          if (!policy.allowAiMatch) {
            showToast(`👑 ${policy.tierIcon}${policy.tierName}(${policy.rp}RP) 高段位排位禁止匹人机，请等待联机重连或关闭排位开关！`);
            return;
          }
          GameEngine.start('br', null, mId, { ...getLobbySquadOptions(), squadSize: selectedSquadSize, aiBackfill: true });
          return;
        }
        openQueueOverlay('br', mId, selectedSquadSize);
        GameNet.startQueue('br', mId, selectedSquadSize, { rankPoints: policy.rp, noAiBackfill: !policy.allowAiMatch });
      });
    }

    document.getElementById('btn-mp-create').addEventListener('click', () => {
      GameAudio.uiClick();
      if (!GameNet.isConnected()) return alert('正在连接云端服务器，请稍等 2 秒再试！');
      const m = document.getElementById('mp-create-mode').value;
      const mapEl = document.getElementById('mp-create-map');
      const mapId = mapEl ? mapEl.value : selectedMapId;
      GameNet.createRoom(m, (GameStorage.get().nickname || '特工') + '的小队', mapId, selectedSquadSize);
    });

    // Auto-connect to 24/7 cloud multiplayer server on lobby open!
    setTimeout(() => {
      if (!GameNet.isConnected() && urlEl && urlEl.value) {
        GameNet.connect(urlEl.value);
      }
    }, 350);

    document.getElementById('btn-mp-join-code').addEventListener('click', () => {
      GameAudio.uiClick();
      if (!GameNet.isConnected()) return alert('请先连接联机服务器！');
      const code = document.getElementById('mp-room-code').value.trim().toUpperCase();
      if (!code) return alert('请输入 4 位房间号！');
      GameNet.joinRoom(code);
    });

    GameNet.on('status', s => {
      if (dotEl) dotEl.className = 'status-dot ' + (s.state === 'connected' ? 'online' : (s.state === 'connecting' ? 'connecting' : 'offline'));
      if (statusTxt) statusTxt.textContent = s.text;
      if (pingBadge) pingBadge.classList.toggle('hidden', s.state !== 'connected');
      const onlineEl = document.getElementById('ui-online-count');
      if (onlineEl && s.state !== 'connected') onlineEl.textContent = '连接中…';
    });

    GameNet.on('online_stats', st => {
      const onlineEl = document.getElementById('ui-online-count');
      if (onlineEl) {
        const total = st.online || 1;
        const extra = st.queuing > 0 ? ` (${st.queuing}人匹配中)` : (st.inMatch > 0 ? ` (${st.inMatch}人对战中)` : '');
        onlineEl.textContent = `${total} 人${extra}`;
      }
    });

    GameNet.on('ping', ms => {
      if (!pingBadge) return;
      pingBadge.textContent = ms + ' ms';
      pingBadge.classList.remove('ping-good', 'ping-mid', 'ping-bad');
      pingBadge.classList.add(ms < 90 ? 'ping-good' : (ms < 170 ? 'ping-mid' : 'ping-bad'));
    });

    GameNet.on('error', msg => {
      console.warn('[GameNet]', msg);
      if (msg && /房间|满员|找不到/.test(String(msg))) {
        alert('⚠️ ' + msg);
      }
    });

    GameNet.on('rooms', rooms => {
      if (roomsList) {
        const publicRooms = (rooms || []).filter(r => r && r.mode !== 'hall');
        if (publicRooms.length === 0) {
          roomsList.innerHTML = `<div style="color:var(--muted);font-size:13px;padding:12px 0;">当前暂无在线房间，点左侧「创建私人房间」或「快速匹配」即可秒开新房！</div>`;
        } else {
          const modeLbl = { extraction: '断层突袭', arena: '4v4 演武', bomb: '5v5 爆破', br: '星蚀猎场', duel: '1v1 单挑' };
          roomsList.innerHTML = publicRooms.map(r => {
            const mInfo = (GameData.MAPS && GameData.MAPS[r.mapId]) || GameData.MAPS.cargo_bay;
            const mTag = modeLbl[r.mode] || '联机';
            const subMeta = r.mode === 'duel' ? '1v1 单挑决斗' : (r.mode === 'br' ? `${mInfo.name} · 16人猎场` : `${mInfo.name} · ${r.squadCount || 3}队/${r.squadSize || 4}排`);
            return `
            <div class="mp-room-item">
              <div class="mp-room-meta">
                <div><b>[${escHtml(r.id)}] [${mTag}] ${escHtml(r.name)}</b></div>
                <div>${escHtml(subMeta)} · ${Number(r.players) || 0}/${Number(r.maxPlayers) || 0} 人</div>
              </div>
              <button class="btn-amber sm" data-join-room="${escHtml(r.id)}">加入</button>
            </div>
          `;
          }).join('');
          roomsList.querySelectorAll('button[data-join-room]').forEach(btn => {
            btn.addEventListener('click', () => {
              GameAudio.uiClick();
              GameNet.joinRoom(btn.dataset.joinRoom);
            });
          });
        }
      }

      const duelListEl = document.getElementById('duel-rooms-list');
      if (duelListEl) {
        const duelRooms = (rooms || []).filter(r => r && r.mode === 'duel');
        if (!duelRooms.length) {
          duelListEl.innerHTML = `<div style="font-size:11.5px;color:var(--muted);padding:4px 0;">暂无在线单挑房 · 点击「⚔️ 创建 1v1 单挑房」把房号发给好友即可！</div>`;
        } else {
          duelListEl.innerHTML = duelRooms.map(r => `
            <div class="mp-room-item" style="padding:5px 8px;">
              <div class="mp-room-meta" style="font-size:12px;">
                <b>[${escHtml(r.id)}] ${escHtml(r.name)}</b> · <span style="color:var(--cyan);">${Number(r.players) || 0}/${Number(r.maxPlayers) || 0} 人</span>
              </div>
              <button class="btn-amber sm" data-join-duel-room="${escHtml(r.id)}" ${r.players >= r.maxPlayers ? 'disabled' : ''}>${r.players >= r.maxPlayers ? '已满' : '加入单挑'}</button>
            </div>
          `).join('');
          duelListEl.querySelectorAll('button[data-join-duel-room]').forEach(btn => {
            btn.addEventListener('click', () => {
              GameAudio.uiClick();
              GameNet.joinRoom(btn.dataset.joinDuelRoom, 'duel', 'cargo_bay', 1);
            });
          });
        }
      }
    });

    GameNet.on('queue_status', msg => {
      if (queueCountTxt) {
        queueCountTxt.textContent = `正在匹配：${msg.count || 1} / ${msg.need || 2} 玩家`;
      }
    });

    GameNet.on('queue_cancelled', () => {
      closeQueueOverlay();
    });

    GameNet.on('joined', data => {
      closeQueueOverlay();
      const isHallJoin = (data && data.room && data.room.mode === 'hall') || window.__requestedMatchMode === 'hall';
      const targetMode = isHallJoin ? 'hall' : ((data && data.room && data.room.mode) || window.__requestedMatchMode || activeHubZone || 'extraction');
      window.__requestedMatchMode = '';
      const targetMap = targetMode === 'hall' ? 'collection_hall' : ((data && data.room && data.room.mapId) || 'cargo_bay');
      const startOpts = targetMode === 'hall'
        ? { hallData: (data && data.room && data.room.hallData) || window.__pendingHallData || buildMyHallData() }
        : {
            ...getLobbySquadOptions(),
            // 以伺服器（主站／亞太 Edge）房間難度為準，確保同房玩家難度一致；舊伺服器無此欄位時回退本地選擇
            ...(targetMode === 'extraction' ? { difficulty: (data && data.room && data.room.difficulty) || ensureValidExtractDiff(targetMap) } : {}),
            aiBackfill: !!(data && data.room && data.room.aiBackfill)
          };
      window.__pendingHallData = null;
      GameEngine.start(targetMode, data, targetMap, startOpts);
      if (targetMode === 'hall' && window.__pendingHallInviteUid && data && data.room && data.room.id) {
        const invUid = window.__pendingHallInviteUid;
        window.__pendingHallInviteUid = 0;
        sendHallInviteToUid(invUid, data.room.id);
      }
    });
  }

  function syncGmPortalVisibility() {
    const allowed = !!(window.GameData && GameData.hasGmBackendAccess && GameData.hasGmBackendAccess(GameStorage.get()));
    const adminBtn = document.getElementById('btn-open-gm-admin-page');
    const grantBtn = document.getElementById('btn-open-gm-grant');
    const grantModal = document.getElementById('gm-grant-modal');
    if (adminBtn) adminBtn.classList.toggle('hidden', !allowed);
    if (grantBtn) grantBtn.classList.toggle('hidden', !allowed);
    if (!allowed && grantModal) grantModal.classList.add('hidden');
  }

  // ==================== LOBBY RENDERING ====================
  // 新玩家先看到核心页签，打过几局再逐步开放；点「更多」可立即全部显示
  const NAV_UNLOCK_AT = { skins: 1, leaderboard: 1, collection: 3, exchange: 3 };
  const FINANCE_UNLOCK_AT = 5;
  function syncNavProgression(save) {
    const ms = (save.stats && save.stats.modeStats) || {};
    const played = Math.max((save.career && save.career.raids) || 0, (ms.extraction && ms.extraction.matches) || 0)
      + ((ms.arena && ms.arena.matches) || 0) + ((ms.bomb && ms.bomb.matches) || 0);
    const locked = n => !save.navShowAll && played < n;
    let any = false;
    Object.entries(NAV_UNLOCK_AT).forEach(([tab, n]) => {
      const lock = locked(n);
      any = any || lock;
      document.querySelectorAll(`.nav-btn[data-tab="${tab}"], [data-mhub-tab="${tab}"], [data-jump-tab="${tab}"]`)
        .forEach(el => el.classList.toggle('nav-locked', lock));
    });
    const fin = document.getElementById('btn-ex-toggle-finance');
    if (fin) fin.classList.toggle('nav-locked', locked(FINANCE_UNLOCK_AT));
    const more = document.getElementById('btn-nav-more');
    if (!more) return;
    more.classList.toggle('nav-locked', !any);
    if (!more._bound) {
      more._bound = true;
      more.addEventListener('click', e => {
        e.stopPropagation();
        GameAudio.uiClick();
        GameStorage.get().navShowAll = true;
        GameStorage.save();
        refreshLobby();
      });
    }
  }

  function refreshLobby() {
    const save = GameStorage.get();
    syncNavProgression(save);
    const raidPending = checkOpenRaid();
    if (!raidPending && document.getElementById('result-overlay').classList.contains('hidden')) claimNoviceKit();
    // 见面礼领过、特训还没做完：入口写「继续特训」
    const tutText = save.tutorialDone ? '新手教程' : '继续特训';
    for (const [id, icon] of [['btn-replay-tutorial', ''], ['mhub-btn-tutorial', '🎓 '], ['btn-replay-tutorial-settings', '📖 ']]) {
      const b = document.getElementById(id);
      if (b && b.textContent !== icon + tutText) b.textContent = icon + tutText;
    }
    if (!raidPending && !(window.GameEngine && GameEngine.isRunning && GameEngine.isRunning())) GameStorage.settleAfterRaid();
    syncGmPortalVisibility();
    document.getElementById('ui-credits').textContent = '✦' + save.credits.toLocaleString();
    const diaEl = document.getElementById('ui-diamonds');
    if (diaEl) diaEl.textContent = (save.diamonds || 0).toLocaleString();
    document.getElementById('ui-stash-value').textContent = '✦' + GameStorage.getStashValue().toLocaleString();
    document.getElementById('ui-career').textContent = `${save.stats.extractions || 0} / ${save.stats.kills || 0}`;
    const rankEl = document.getElementById('ui-rank-val');
    updateMailBadge();
    renderMissionsTab();
    if (rankEl && GameData.getRankInfo) {
      if (activeHubZone === 'duel') {
        rankEl.textContent = '1v1 单挑 · 无排位';
        rankEl.style.color = '#d08cff';
      } else {
        const rMap = allRanks(save);
        const zoneNames = { extraction: '断层突袭', arena: '死斗', bomb: '爆破', br: '星蚀猎场' };
        const rp = rMap[activeHubZone] != null ? rMap[activeHubZone] : 100;
        const rkInfo = GameData.getRankInfo(rp);
        const rk = rkInfo.cur || rkInfo;
        rankEl.textContent = `${rk.name} · ${rp}分`;
        rankEl.style.color = rk.color;
      }
    }

    const safeRun = fn => { try { fn(); } catch (err) { console.error('[refreshLobby]', err); } };
    safeRun(renderAllModeRankCards);
    safeRun(renderCompetitiveLoadoutBars);
    safeRun(renderLobbyLeftRail);
    safeRun(initLobbySquadDock);
    safeRun(syncCodRailCard);
    safeRun(renderDeploySummary);
    safeRun(renderStashTab);
    safeRun(renderLobbyHeroShowcase);
    safeRun(renderMarket);
    safeRun(renderSkinsTabMeta);
    safeRun(renderTopupTab);
    const colTabEl = document.getElementById('tab-collection');
    if (colTabEl && colTabEl.classList.contains('active')) safeRun(renderCollectionTab);
    const codTabEl = document.getElementById('tab-cod-loadout');
    if (codTabEl && codTabEl.classList.contains('active')) safeRun(renderCodLoadoutTab);
    if (typeof syncLobbyDeployCorner === 'function') safeRun(syncLobbyDeployCorner);
  }

  // ==================== TOP-UP (¥0 TEST) & REDEEM CODES ====================
  function renderTopupTab() {
    const grid = document.getElementById('topup-packs-grid');
    if (!grid || !GameData.TOPUP_PACKS) return;
    const got = GameStorage.get().topupClaimed || {};
    grid.innerHTML = GameData.TOPUP_PACKS.map(pk => `
      <div class="topup-card${got[pk.id] ? ' is-claimed' : ''}" data-topup-id="${pk.id}">
        <span class="topup-tag">${pk.tag}</span>
        <div class="topup-amt">◈ ${pk.diamonds}</div>
        <div class="topup-bonus">${pk.bonus > 0 ? `+${pk.bonus} 赠` : '标准'}</div>
        <div class="topup-price">${got[pk.id] ? '已领取' : '免费领取 · 限 1 次'}</div>
      </div>
    `).join('');

    grid.querySelectorAll('.topup-card').forEach(card => {
      card.addEventListener('click', () => {
        const pk = GameData.TOPUP_PACKS.find(p => p.id === card.dataset.topupId);
        if (!pk) return;
        const save = GameStorage.get();
        if (!save.topupClaimed || typeof save.topupClaimed !== 'object') save.topupClaimed = {};
        if (save.topupClaimed[pk.id]) return showUiToast('公测福利每档限领一次，这一档已经领过了', 'warn');
        save.topupClaimed[pk.id] = Date.now();
        const total = pk.diamonds + pk.bonus;
        GameStorage.addMail({
          title: `🎁 蚀晶补给到账（◈ ${total}）`,
          body: `您申请的【${pk.tag}补给包】已发放到账：◈ ${pk.diamonds}${pk.bonus > 0 ? ` + 加赠 ${pk.bonus}` : ''} 蚀晶，请点击领取！`,
          diamonds: total,
          from: '星蚀补给站'
        });
        GameAudio.lootReveal('gold');
        refreshLobby();
        alert(`📮 补给已发送至【战术邮箱】！\n请点击顶部「📮 邮箱」领取 ◈ ${total} 蚀晶！`);
      });
    });

    renderBattlePass();
  }

  function grantBattlePassReward(rw) {
    const save = GameStorage.get();
    const pushPhysicalGear = (gearType, gearId, cfgMap, icon) => {
      const cfg = cfgMap && cfgMap[gearId];
      if (!cfg) return;
      const sz = GameStorage.getItemGridSize ? GameStorage.getItemGridSize(gearType, gearId) : { w: 2, h: 2 };
      save.stash.push({
        id: 'gear_' + gearId, name: cfg.name, icon,
        w: sz.w, h: sz.h, value: Math.round((cfg.price || 4000) * 0.7),
        rarity: (cfg.lv >= 4 ? 'gold' : (cfg.lv >= 3 ? 'epic' : 'rare')),
        gearType, gearId, firVerified: true
      });
    };
    if (rw.type === 'credits') save.credits += rw.amt;
    else if (rw.type === 'diamonds') save.diamonds = (save.diamonds || 0) + rw.amt;
    else if (rw.type === 'rename_card') save.renameCards = (save.renameCards || 0) + rw.amt;
    else if (rw.type === 'supply') save.supplies[rw.id] = (save.supplies[rw.id] || 0) + rw.amt;
    else if (rw.type === 'ticket') {
      if (!save.gearTickets) save.gearTickets = { basic: 1, elite: 0, legend: 0, lastBasicRefillAt: Date.now() };
      save.gearTickets[rw.tier] = (save.gearTickets[rw.tier] || 0) + (rw.amt || 1);
    } else if (rw.type === 'ammo') {
      GameStorage.addAmmoToStash(rw.id, rw.amt, { equip: !save.equippedAmmo });
    } else if (rw.type === 'magazine') {
      pushPhysicalGear('magazine', rw.id, GameData.MAGAZINES, '📦');
    } else if (rw.type === 'helmet') {
      if (!save.ownedHelmets.includes(rw.id)) save.ownedHelmets.push(rw.id);
      pushPhysicalGear('helmet', rw.id, GameData.HELMETS, '⛑️');
    } else if (rw.type === 'armor') {
      if (!save.ownedArmors.includes(rw.id)) save.ownedArmors.push(rw.id);
      pushPhysicalGear('armor', rw.id, GameData.ARMORS, '🛡️');
    } else if (rw.type === 'backpack') {
      if (!save.ownedBackpacks.includes(rw.id)) save.ownedBackpacks.push(rw.id);
      pushPhysicalGear('backpack', rw.id, GameData.BACKPACKS, '🎒');
    } else if (rw.type === 'skin' && !save.ownedSkins.includes(rw.id)) save.ownedSkins.push(rw.id);
    else if (rw.type === 'op_skin' && !save.ownedOperatorSkins.includes(rw.id)) save.ownedOperatorSkins.push(rw.id);
    else if (rw.type === 'bundle_free_50' || rw.type === 'bundle_free_25') {
      if (!save.gearTickets) save.gearTickets = { basic: 1, elite: 0, legend: 0, lastBasicRefillAt: Date.now() };
      save.gearTickets.legend = (save.gearTickets.legend || 0) + 1;
      save.credits += 15000;
    } else if (rw.type === 'bundle_pro_50' || rw.type === 'bundle_pro_25') {
      if (!save.ownedOperatorSkins.includes('op_bastion_gold')) save.ownedOperatorSkins.push('op_bastion_gold');
      if (!save.gearTickets) save.gearTickets = { basic: 1, elite: 0, legend: 0, lastBasicRefillAt: Date.now() };
      save.gearTickets.legend = (save.gearTickets.legend || 0) + 3;
      save.diamonds = (save.diamonds || 0) + 1200;
    }
  }

  let bpButtonsBound = false;
  function renderBattlePass() {
    const listEl = document.getElementById('bp-tiers-list');
    if (!listEl || !GameData.BATTLE_PASS_TIERS) return;
    const save = GameStorage.get();
    if (!save.battlePass) save.battlePass = { xp: 0, premium: false, claimedFree: [], claimedPaid: [] };
    const bp = save.battlePass;
    const prog = GameData.getBattlePassProgress ? GameData.getBattlePassProgress(bp.xp || 0) : { lv: 1, maxLv: 50, curXp: 0, nextNeed: 350 };
    const maxLv = prog.maxLv;
    const curLv = prog.lv;

    const lvEl = document.getElementById('bp-cur-lv');
    const xpEl = document.getElementById('bp-xp-text');
    const proBtn = document.getElementById('btn-bp-unlock-pro');
    const buyLvBtn = document.getElementById('btn-bp-buy-lv');
    if (lvEl) lvEl.textContent = `Lv.${curLv} / ${maxLv}`;
    if (xpEl) xpEl.textContent = curLv >= maxLv ? 'MAX' : `${prog.curXp.toLocaleString()}/${prog.nextNeed.toLocaleString()} XP`;
    if (buyLvBtn) buyLvBtn.textContent = '+1 级 (◈180)';
    if (proBtn) {
      proBtn.textContent = bp.premium ? '进阶已激活' : '开通进阶 (¥0)';
      proBtn.disabled = !!bp.premium;
    }

    if (!bpButtonsBound) {
      bpButtonsBound = true;
      if (proBtn) {
        proBtn.addEventListener('click', () => {
          const s = GameStorage.get();
          if (!s.battlePass) s.battlePass = { xp: 0, premium: false, claimedFree: [], claimedPaid: [] };
          if (s.battlePass.premium) return;
          s.battlePass.premium = true;
          GameStorage.save();
          GameAudio.lootReveal('red');
          refreshLobby();
          alert('👑 恭喜开通 S1 进阶版超长 50 级赛季手册（测试期 ¥0 免费）！现在可领取所有已达等级的豪华进阶奖励！');
        });
      }
      if (buyLvBtn) {
        buyLvBtn.addEventListener('click', () => {
          const s = GameStorage.get();
          if (!s.battlePass) s.battlePass = { xp: 0, premium: false, claimedFree: [], claimedPaid: [] };
          const p = GameData.getBattlePassProgress(s.battlePass.xp || 0);
          if (p.lv >= p.maxLv) return alert(`你的赛季手册已经满级（Lv.${p.maxLv}）啦！`);
          if ((s.diamonds || 0) < 180) return alert('◈ 蚀晶不足（硬核手册升 1 级需 180 蚀晶）！');
          s.diamonds -= 180;
          s.battlePass.xp = (s.battlePass.xp || 0) + (p.nextNeed - p.curXp);
          GameStorage.save();
          GameAudio.lootReveal('gold');
          refreshLobby();
        });
      }
    }

    listEl.innerHTML = GameData.BATTLE_PASS_TIERS.map(t => {
      const unlocked = curLv >= t.lv;
      const freeClaimed = bp.claimedFree.includes(t.lv);
      const paidClaimed = bp.claimedPaid.includes(t.lv);
      return `
        <div class="bp-row ${unlocked ? 'unlocked' : 'locked'}">
          <div class="bp-lv-tag">Lv.${t.lv}</div>
          <div class="bp-cell free">
            <span class="bp-track-lbl">免费</span>
            <span class="bp-rw-name">${t.free.label}</span>
            <button class="bp-claim-btn ${freeClaimed ? 'done' : ''}" data-bp-track="free" data-bp-lv="${t.lv}" ${(!unlocked || freeClaimed) ? 'disabled' : ''}>
              ${freeClaimed ? '已领' : (unlocked ? '领取' : '未达')}
            </button>
          </div>
          <div class="bp-cell paid">
            <span class="bp-track-lbl pro">进阶</span>
            <span class="bp-rw-name">${t.paid.label}</span>
            <button class="bp-claim-btn pro ${paidClaimed ? 'done' : ''}" data-bp-track="paid" data-bp-lv="${t.lv}" ${(!unlocked || !bp.premium || paidClaimed) ? 'disabled' : ''}>
              ${paidClaimed ? '已领' : (!bp.premium ? '需进阶' : (unlocked ? '领取' : '未达'))}
            </button>
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('.bp-claim-btn:not([disabled])').forEach(btn => {
      btn.addEventListener('click', () => {
        const track = btn.dataset.bpTrack;
        const lv = parseInt(btn.dataset.bpLv, 10);
        const tier = GameData.BATTLE_PASS_TIERS.find(x => x.lv === lv);
        if (!tier) return;
        const s = GameStorage.get();
        if (track === 'free') {
          if (s.battlePass.claimedFree.includes(lv)) return;
          grantBattlePassReward(tier.free);
          s.battlePass.claimedFree.push(lv);
          GameAudio.lootReveal('common');
        } else {
          if (!s.battlePass.premium || s.battlePass.claimedPaid.includes(lv)) return;
          grantBattlePassReward(tier.paid);
          s.battlePass.claimedPaid.push(lv);
          GameAudio.lootReveal('gold');
        }
        GameStorage.save();
        refreshLobby();
      });
    });
  }

  function initCustomTopup() {
    const inp = document.getElementById('custom-topup-input');
    const prev = document.getElementById('custom-topup-preview');
    const btn = document.getElementById('btn-custom-topup');
    if (!inp || !btn) return;

    function calcCustom(rmb) {
      const base = Math.max(1, Math.min(99999, Math.floor(rmb || 0))) * 10;
      const bonus = rmb >= 500 ? Math.floor(base * 0.2) : (rmb >= 100 ? Math.floor(base * 0.1) : 0);
      return { base, bonus, total: base + bonus };
    }

    function updatePreview() {
      const val = parseFloat(inp.value);
      if (!val || val < 1) {
        if (prev) prev.textContent = '请输入 1 ~ 99,999 之间的整数金额';
        return;
      }
      const c = calcCustom(val);
      if (prev) {
        prev.textContent = `预计领取：◈ ${c.total.toLocaleString()}${c.bonus > 0 ? ` (含加赠 ${c.bonus})` : ''} · 免费福利`;
      }
    }

    inp.addEventListener('input', updatePreview);
    document.querySelectorAll('.quick-amt-btn').forEach(qb => {
      qb.addEventListener('click', () => {
        GameAudio.uiClick();
        inp.value = qb.dataset.amt;
        updatePreview();
      });
    });

    btn.addEventListener('click', () => {
      const val = parseFloat(inp.value);
      if (!val || val < 1 || val > 99999) {
        return alert('请输入 1 ~ 99,999 之间的有效充值金额！');
      }
      const c = calcCustom(val);
      GameStorage.addMail({
        title: `💳 自定义蚀晶补给（◈ ${c.total.toLocaleString()}）`,
        body: `您领取的自定义蚀晶补给已发放至邮箱：基础 ◈ ${c.base.toLocaleString()}${c.bonus > 0 ? ` + 加赠 ◈ ${c.bonus.toLocaleString()}` : ''}，请及时领取！`,
        diamonds: c.total,
        from: '星蚀补给站'
      });
      GameAudio.lootReveal('gold');
      refreshLobby();
      alert(`📮 补给已发送至【战术邮箱】！请点击右上角「📮 邮箱」查收 ◈ ${c.total.toLocaleString()} 蚀晶！`);
    });

    updatePreview();
  }

  async function handleRedeemCode() {
    const inp = document.getElementById('redeem-code-input');
    const msgEl = document.getElementById('redeem-msg');
    if (!inp) return;
    const code = inp.value.trim();
    if (!code) return;
    const say = (color, text) => { if (msgEl) { msgEl.style.color = `var(--${color})`; msgEl.textContent = text; } };
    if ((GameStorage.get().redeemedCodes || []).includes(code)) return say('amber', '⚠️ 该兑换码已领取过，每人限领一次！');

    // Device-level persistent list + account-level list: every redeem code strictly ONCE per user!
    let deviceRedeemed = [];
    try { deviceRedeemed = JSON.parse(localStorage.getItem('sz_global_redeemed_codes') || '[]'); } catch { deviceRedeemed = []; }
    if (!Array.isArray(deviceRedeemed)) deviceRedeemed = [];
    const token = (window.GameAuth && GameAuth.getToken) ? GameAuth.getToken() : '';
    const accountName = token ? GameAuth.getUsername() : '';
    let deviceRedeemAccounts = {};
    try { deviceRedeemAccounts = JSON.parse(localStorage.getItem('sz_redeem_accounts') || '{}') || {}; } catch { }

    // 码对不对、能领什么，全由服务器回答
    say('cyan', '正在核对…');
    let reward;
    try {
      let d;
      if (token) d = await GameAuth.mutateCloudSave('/api/redeem', { code, prepareOnly: true });
      else {
        const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
        d = await (await fetch(base + '/api/redeem', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })).json();
      }
      if (!d.ok) return say('amber', '⚠️ ' + (d.message || '兑换失败，请稍后再试。'));
      reward = d.reward;
    } catch { }
    if (!reward) return say('amber', '暂时无法连接服务器，请联网后再兑换。');

    const save = GameStorage.get(); // 核对期间可能换过存档
    if (!Array.isArray(save.redeemedCodes)) save.redeemedCodes = [];
    const reusable = reward.type === 'gm_backend' || reward.type === 'dev_unlock_all';
    const usedByOtherAccount = deviceRedeemed.includes(code) && (!accountName || deviceRedeemAccounts[code] !== accountName);
    if (!reusable && usedByOtherAccount) return say('amber', '⚠️ 该兑换码已领取过，每人限领一次！');

    save.redeemedCodes.push(code);
    if (!deviceRedeemed.includes(code)) deviceRedeemed.push(code);
    try {
      if (accountName) deviceRedeemAccounts[code] = accountName;
      localStorage.setItem('sz_global_redeemed_codes', JSON.stringify(deviceRedeemed));
      localStorage.setItem('sz_redeem_accounts', JSON.stringify(deviceRedeemAccounts));
    } catch { }

    if (reward.type === 'zero_track') {
      save.zeroTrackUnlocked = true;
      save.zeroTrackEnabled = true;
      save.zeroGuideEnabled = true;
      if (save.codmNoSpread === undefined) save.codmNoSpread = true;
      if (save.redeemZeroRecoil === undefined) save.redeemZeroRecoil = true;
      if (save.redeemInfAmmo === undefined) save.redeemInfAmmo = true;
      if (save.redeemEsp === undefined) save.redeemEsp = true;
      GameStorage.save();
      GameAudio.extractSuccess();
      inp.value = '';
      if (msgEl) { msgEl.style.color = 'var(--green)'; msgEl.textContent = '✅ 已激活【星蚀零延迟智导协议】：实时跟枪 / 弹道制导 / 零后坐力 / 零散布 / 无限子弹均可在「⚙️ 设置/改键」独立开关！'; }
      return;
    }

    if (reward.type === 'codm_pro') {
      save.codmProUnlocked = true;
      save.codmAutoAdsFire = true;
      save.redeemAutoAim = true;
      if (save.codmNoSpread === undefined) save.codmNoSpread = true;
      if (save.redeemZeroRecoil === undefined) save.redeemZeroRecoil = true;
      if (save.redeemInfAmmo === undefined) save.redeemInfAmmo = true;
      if (save.redeemEsp === undefined) save.redeemEsp = true;
      GameStorage.save();
      GameAudio.extractSuccess();
      inp.value = '';
      if (msgEl) { msgEl.style.color = 'var(--green)'; msgEl.textContent = '✅ 已激活【星蚀超频协议】：瞬镜开火 / 自动锁敌 / 零后坐力 / 零散布 / 无限子弹均可在「⚙️ 设置/改键」独立开关！'; }
      return;
    }

    if (reward.type === 'gm_backend') {
      save.gmBackendUnlocked = true;
      GameStorage.save();
      if (window.GameAuth && GameAuth.scheduleCloudSync) GameAuth.scheduleCloudSync();
      syncGmPortalVisibility();
      GameAudio.extractSuccess();
      inp.value = '';
      if (msgEl) { msgEl.style.color = 'var(--green)'; msgEl.textContent = '✅ GM 后台通行权限已激活：点击账号管理即可进入 GM 完整后台管理系统与定向发奖后台！'; }
      refreshLobby();
      return;
    }

    if (reward.type === 'dev_unlock_all') {
      save.ownedWeapons = Object.keys(GameData.WEAPONS);
      save.ownedHelmets = Object.keys(GameData.HELMETS);
      save.ownedArmors = Object.keys(GameData.ARMORS);
      save.ownedBackpacks = Object.keys(GameData.BACKPACKS);
      save.ownedSkins = Object.keys(GameData.SKINS).filter(id => !GameData.SKINS[id].retired);
      save.ownedKnives = Object.keys(GameData.KNIFE_SKINS);
      save.ownedOperatorSkins = Object.keys(GameData.OPERATOR_SKINS);
      GameData.MOD_SLOTS.forEach(slot => Object.keys(GameData.ATTACHMENTS[slot]).forEach(id => GameStorage.addAttachment(slot, id)));
      save.credits = Math.max(save.credits, 999999);
      save.diamonds = Math.max(save.diamonds || 0, 99999);
      save.supplies.medkit = 99;
      save.supplies.shield_cell = 99;
      save.gmBackendUnlocked = true;
      GameStorage.save();
      if (window.GameAuth && GameAuth.scheduleCloudSync) GameAuth.scheduleCloudSync();
      syncGmPortalVisibility();
      GameAudio.extractSuccess();
      inp.value = '';
      if (msgEl) { msgEl.style.color = 'var(--green)'; msgEl.textContent = '✅ 开发者检修模式已激活：全图鉴已解锁，且账号管理已开放 GM 后台入口！（限领一次）'; }
      refreshLobby();
      return;
    }

    GameStorage.addMail({
      title: `🎁 兑换码礼包：${code}`,
      body: `奖励：${[reward.credits && `✦${reward.credits.toLocaleString()} 断层币`, reward.diamonds && `◈${reward.diamonds.toLocaleString()} 蚀晶`].filter(Boolean).join(' + ')}，请点击领取。`,
      credits: reward.credits || 0,
      diamonds: reward.diamonds || 0,
      from: '活动发奖中心'
    });
    GameAudio.lootReveal('red');
    inp.value = '';
    if (msgEl) { msgEl.style.color = 'var(--green)'; msgEl.textContent = '✅ 兑换成功（每人限领一次）！奖励已发送至右上角「📮 邮箱」查收。'; }
    refreshLobby();
  }

  function renderDeploySummary() {
    renderOperatorSelector();
    renderMapSelector();
    document.getElementById('deploy-loadout-preview').innerHTML = gearIconsHtml();
    hydrateGearIcons(document.getElementById('deploy-loadout-preview'));
  }

  // ==================== LIVE 3D CYBERPUNK MECHA HERO HANGAR STAGE ====================
  let hero3dRenderer = null, hero3dScene = null, hero3dCamera = null;
  let hero3dModel = null, hero3dPedestal = null, hero3dRimLight = null;
  let hero3dEnvGroup = null, hero3dHaloOuter = null, hero3dHaloInner = null, hero3dParticles = null, hero3dBeams = [];
  let hero3dScanRing = null, hero3dScanT = 0;
  let hero3dLastKey = '', hero3dYaw = -0.26, hero3dPitch = 0, hero3dYawVel = 0, hero3dPrevYaw = -0.26, hero3dLastTickT = 0, hero3dDragging = false, hero3dLastX = 0, hero3dLastY = 0, hero3dUserRotated = false;

  function resizeHero3DStage() {
    if (!hero3dRenderer || !hero3dCamera || !hero3dRenderer.domElement) return;
    const host = hero3dRenderer.domElement.parentElement;
    if (!host) return;
    const w = Math.max(60, host.clientWidth || 320);
    const h = Math.max(80, host.clientHeight || 240);
    hero3dRenderer.setSize(w, h, false);
    hero3dCamera.aspect = w / h;
    hero3dCamera.updateProjectionMatrix();
  }

  function ensureHero3DStage(container) {
    if (hero3dRenderer || !window.THREE || !container) return;
    const W = Math.max(160, container.clientWidth || 380);
    const H = Math.max(140, container.clientHeight || 280);
    const dev = window.SZ_DEVICE || {};
    const heroR = window.createSafeWebGLRenderer
      ? window.createSafeWebGLRenderer({ antialias: !dev.isMobile, alpha: true })
      : new THREE.WebGLRenderer({ antialias: !dev.isMobile, alpha: true });
    if (!heroR) {
      const curOp = (window.GameStorage && GameStorage.get && GameStorage.get().equippedOperator) || 'phantom';
      const portraitSrc = (window.GameData && GameData.walkerIconSrc) ? GameData.walkerIconSrc(curOp) : `icons/walker_${curOp}.webp?v=${(window.GameData && GameData.APP_BUILD) || 289}`;
      container.innerHTML = `<div class="stage-fallback-panel"><img class="stage-fb-art" src="${portraitSrc}" alt="${escHtml(curOp)}" onerror="window.GameData&&GameData.walkerIconFallback&&GameData.walkerIconFallback(this,'${curOp}')" /><div style="font-size:11px;color:#93c5fd;">当前为 2D 轻量展示模式</div><button type="button" class="stage-fb-btn" data-retry-hero-3d="1">↻ 重试 3D 展示</button></div>`;
      const rBtn = container.querySelector('[data-retry-hero-3d]');
      if (rBtn) rBtn.onclick = () => { hero3dLastKey = ''; ensureHero3DStage(container); renderLobbyHeroShowcase(); };
      return;
    }
    if (typeof ResizeObserver === 'function') {
      try { new ResizeObserver(() => resizeHero3DStage()).observe(container); } catch { }
    }
    container.innerHTML = `<div style="position:absolute;bottom:6px;left:0;right:0;text-align:center;font-size:10px;font-family:'Microsoft YaHei UI',sans-serif;color:rgba(0,246,255,0.62);pointer-events:none;z-index:2;letter-spacing:1.6px;">拖动 360° 旋转检视</div>`;
    hero3dRenderer = heroR;
    hero3dRenderer.setClearColor(0x000000, 0);
    const heroDpr = dev.isLowEnd ? 1.0 : (dev.isMobile ? Math.min(window.devicePixelRatio || 1, 1.25) : Math.min(window.devicePixelRatio || 1, 2));
    hero3dRenderer.setPixelRatio(heroDpr);
    hero3dRenderer.setSize(W, H, false);
    hero3dRenderer.domElement.style.width = '100%';
    hero3dRenderer.domElement.style.height = '100%';
    hero3dRenderer.domElement.style.display = 'block';
    hero3dRenderer.domElement.addEventListener('webglcontextlost', e => e.preventDefault());
    hero3dRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    hero3dRenderer.toneMappingExposure = 1.05;
    hero3dRenderer.shadowMap.enabled = !dev.isMobile && !dev.isLowEnd;
    hero3dRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(hero3dRenderer.domElement);

    hero3dScene = new THREE.Scene();
    if (!dev.isLowEnd && window.GameModels && GameModels.createStudioEnvMap) {
      hero3dScene.environment = GameModels.createStudioEnvMap(hero3dRenderer);
    }
    hero3dCamera = new THREE.PerspectiveCamera(32, W / H, 0.1, 40);
    hero3dCamera.position.set(0, 0.08, 2.95);
    hero3dCamera.lookAt(0, -0.09, 0);

    // Calibrated 4-Point Cyberpunk Studio Lighting (crisp directional key + shadow + cool/warm tactical rim separation)
    hero3dScene.add(new THREE.HemisphereLight(0xe4dcff, 0x160a28, 0.56));
    const keyLight = new THREE.DirectionalLight(0xfff4e8, 1.24);
    keyLight.position.set(2.0, 3.0, 3.3);
    if (hero3dRenderer.shadowMap.enabled) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0002;
      keyLight.shadow.normalBias = 0.02;
    }
    hero3dScene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x38d9ff, 0.52);
    fillLight.position.set(-2.9, 1.6, 1.5);
    hero3dScene.add(fillLight);
    hero3dRimLight = new THREE.PointLight(0xff2bd6, 2.55, 9);
    hero3dRimLight.position.set(-1.6, 2.2, -1.8);
    hero3dScene.add(hero3dRimLight);
    const rimCyan = new THREE.PointLight(0x00f6ff, 1.75, 8);
    rimCyan.position.set(1.8, 1.6, -2.0);
    hero3dScene.add(rimCyan);

    // Grounded Matte Obsidian & Cyberpunk Neon Pedestal
    hero3dPedestal = new THREE.Group();
    const baseHex = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.64, 0.09, 8),
      new THREE.MeshStandardMaterial({ color: 0x110c1c, roughness: 0.42, metalness: 0.84, envMapIntensity: 1.35 })
    );
    baseHex.position.y = -0.735;
    baseHex.receiveShadow = true;
    const topDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.50, 0.52, 0.015, 24),
      new THREE.MeshStandardMaterial({ color: 0x1a1228, roughness: 0.50, metalness: 0.24, envMapIntensity: 0.92 })
    );
    topDeck.position.y = -0.688;
    topDeck.receiveShadow = true;
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.009, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xff2bd6, transparent: true, opacity: 0.85 })
    );
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = -0.686;
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.006, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0x00f6ff, transparent: true, opacity: 0.72 })
    );
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = -0.678;
    hero3dScanRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.49, 0.008, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x00f6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    hero3dScanRing.rotation.x = Math.PI / 2;
    hero3dScanRing.position.y = -0.68;
    hero3dScanRing.visible = false;
    hero3dScene.add(hero3dScanRing);
    hero3dPedestal.add(baseHex, topDeck, ring1, ring2);
    hero3dPedestal.userData = { ring1, ring2 };
    hero3dPedestal.scale.setScalar(0.86);
    hero3dScene.add(hero3dPedestal);

    // Clean Atmospheric Tactical Dust Motes (no blocky rings/pillars cluttering the background!)
    hero3dEnvGroup = new THREE.Group();
    hero3dHaloOuter = null;
    hero3dHaloInner = null;
    hero3dBeams = [];

    const pCount = 65;
    const pPos = new Float32Array(pCount * 3);
    const pCol = new Float32Array(pCount * 3);
    const cCyan = new THREE.Color(0x00f6ff);
    const cMagenta = new THREE.Color(0xff2bd6);
    const cYellow = new THREE.Color(0xfcee0a);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 4.4;
      pPos[i * 3 + 1] = -0.75 + Math.random() * 2.2;
      pPos[i * 3 + 2] = -2.2 + Math.random() * 1.9;
      const c = i % 5 === 0 ? cYellow : (i % 2 === 0 ? cCyan : cMagenta);
      pCol[i * 3] = c.r;
      pCol[i * 3 + 1] = c.g;
      pCol[i * 3 + 2] = c.b;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    hero3dParticles = new THREE.Points(pGeo, new THREE.PointsMaterial({
      size: 0.022, vertexColors: true, transparent: true, opacity: 0.38,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    hero3dEnvGroup.add(hero3dParticles);
    hero3dScene.add(hero3dEnvGroup);
    startLobbyBackdropLoop();

    // Drag to rotate 360° + slight vertical tilt + rotational inertia + secondary hair/accessory physics!
    const _heroCoord = ev => (window.isVirtualLandscape && window.isVirtualLandscape()) ? ev.clientY : ev.clientX;
    const _heroCoordY = ev => (window.isVirtualLandscape && window.isVirtualLandscape()) ? ev.clientX : ev.clientY;
    container.addEventListener('pointerdown', e => {
      hero3dDragging = true; hero3dUserRotated = true; hero3dYawVel = 0;
      hero3dLastX = _heroCoord(e); hero3dLastY = _heroCoordY(e);
    });
    window.addEventListener('pointermove', e => {
      if (!hero3dDragging) return;
      const curX = _heroCoord(e);
      const curY = _heroCoordY(e);
      const dYaw = (curX - hero3dLastX) * 0.014;
      const dPitch = (curY - hero3dLastY) * 0.0045;
      hero3dYaw += dYaw;
      hero3dPitch = Math.max(-0.22, Math.min(0.28, hero3dPitch + dPitch));
      hero3dYawVel = hero3dYawVel * 0.45 + (dYaw / 0.016) * 0.55;
      hero3dLastX = curX;
      hero3dLastY = curY;
    });
    window.addEventListener('pointerup', () => { hero3dDragging = false; });
    window.addEventListener('pointercancel', () => { hero3dDragging = false; });
    window.addEventListener('resize', resizeHero3DStage);
    requestAnimationFrame(resizeHero3DStage);

    const _heroLobbyEl = document.getElementById('lobby-screen');
    const _heroMultiTab = document.getElementById('tab-multi');
    const _heroStashTab = document.getElementById('tab-stash');
    let heroLastRenderMs = 0;
    let heroFrame = 0;
    const authModal = document.getElementById('auth-modal');
    const heroCanAnimate = () => {
      if (document.hidden || (authModal && !authModal.classList.contains('hidden'))) return false;
      const inv = document.getElementById('inventory-overlay');
      const raidHost = document.getElementById('inv-self-hero-3d');
      return !!((inv && !inv.classList.contains('hidden') && raidHost && hero3dRenderer.domElement.parentElement === raidHost) ||
        (_heroLobbyEl && _heroLobbyEl.classList.contains('active') &&
          ((_heroMultiTab && _heroMultiTab.classList.contains('active')) || (_heroStashTab && _heroStashTab.classList.contains('active')))));
    };
    const updateHeroLoop = () => {
      if (heroCanAnimate()) {
        if (!heroFrame) { hero3dLastTickT = 0; heroFrame = requestAnimationFrame(animateHero3D); }
      } else if (heroFrame) { cancelAnimationFrame(heroFrame); heroFrame = 0; }
    };
    const heroObserver = new MutationObserver(updateHeroLoop);
    [_heroLobbyEl, _heroMultiTab, _heroStashTab, authModal, document.getElementById('inventory-overlay'), document.getElementById('inv-self-hero-3d')].filter(Boolean).forEach(el => {
      heroObserver.observe(el, { attributes: true, attributeFilter: ['class', 'style', 'hidden'], childList: true });
    });
    document.addEventListener('visibilitychange', updateHeroLoop);
    let heroIdleTime = 0;
    function animateHero3D() {
      heroFrame = 0;
      if (!heroCanAnimate()) return;
      heroFrame = requestAnimationFrame(animateHero3D);
      if (!hero3dRenderer || !hero3dScene || !hero3dCamera) return;
      const nowMs = performance.now();
      if (window.SZ_DEVICE && window.SZ_DEVICE.isLowEnd && (nowMs - heroLastRenderMs < 38)) return;
      heroLastRenderMs = nowMs;
      const invOvEl = document.getElementById('inventory-overlay');
      const raidHeroHost = document.getElementById('inv-self-hero-3d');
      const isRaidHeroActive = !!(invOvEl && !invOvEl.classList.contains('hidden') && raidHeroHost && hero3dRenderer.domElement.parentElement === raidHeroHost);
      const lobbyEl = _heroLobbyEl || document.getElementById('lobby-screen');
      const multiTab = _heroMultiTab || document.getElementById('tab-multi');
      const stashTab = _heroStashTab || document.getElementById('tab-stash');
      const heroVisible = isRaidHeroActive || !!(lobbyEl && lobbyEl.classList.contains('active') &&
        ((multiTab && multiTab.classList.contains('active')) || (stashTab && stashTab.classList.contains('active'))));
      if (!heroVisible) return;
      const t = performance.now() * 0.001;
      const dt = hero3dLastTickT > 0 ? Math.min(0.04, Math.max(0.001, t - hero3dLastTickT)) : 0.016;
      hero3dLastTickT = t;
      // 離開大廳或暫停渲染時凍結待機相位，回來可接續原動作。
      heroIdleTime += dt;
      if (hero3dModel) {
        if (!hero3dDragging && hero3dUserRotated && Math.abs(hero3dYawVel) > 0.005) {
          hero3dYaw += hero3dYawVel * dt;
          hero3dYawVel *= Math.exp(-5.2 * dt);
          if (Math.abs(hero3dYawVel) < 0.01) hero3dYawVel = 0;
        }
        const idleYaw = hero3dUserRotated ? hero3dYaw : (-0.24 + Math.sin(heroIdleTime * 0.42) * 0.07);
        const frameYawVel = (idleYaw - hero3dPrevYaw) / dt;
        hero3dPrevYaw = idleYaw;
        hero3dModel.rotation.y = idleYaw;
        hero3dModel.position.y = -0.60;
        hero3dModel.scale.setScalar(0.56);
        if (window.GameModels && GameModels.updateCharacterIdleMotion) {
          GameModels.updateCharacterIdleMotion(hero3dModel, { dt, time: heroIdleTime, isLobby: true, seed: 0 });
        }
        if (window.GameModels && GameModels.updateCharacterSecondaryMotion) {
          GameModels.updateCharacterSecondaryMotion(hero3dModel, { dt, yawVel: frameYawVel, moveSpeed: 0, velY: 0, time: t, isLobby: true });
        }
        if (Array.isArray(hero3dModel.userData.spinRings)) {
          hero3dModel.userData.spinRings.forEach(sr => { if (sr.mesh) sr.mesh.rotation.z = t * (sr.speed || 1.6); });
        }
        if (Array.isArray(hero3dModel.userData.fxEmbers)) {
          hero3dModel.userData.fxEmbers.forEach(em => {
            if (!em.mesh) return;
            const a = t * em.spd + em.phase;
            em.mesh.position.x = Math.cos(a) * em.rad;
            em.mesh.position.z = Math.sin(a) * em.rad;
            em.mesh.rotation.y = a * 2;
          });
        }
      }
      if (hero3dPedestal) {
        hero3dPedestal.rotation.y = t * 0.25;
        const pu = hero3dPedestal.userData;
        if (pu && pu.ring1 && pu.ring1.material) pu.ring1.material.opacity = 0.58 + Math.sin(t * 2.2) * 0.22;
        if (pu && pu.ring2 && pu.ring2.material) pu.ring2.material.opacity = 0.34 + Math.cos(t * 2.8) * 0.16;
      }
      if (hero3dScanRing && hero3dScanT > 0) {
        hero3dScanT += dt * 1.55;
        if (hero3dScanT >= 1) {
          hero3dScanT = 0;
          hero3dScanRing.visible = false;
        } else {
          const ease = 1 - Math.pow(1 - hero3dScanT, 3);
          hero3dScanRing.visible = true;
          hero3dScanRing.position.y = -0.66 + ease * 1.38;
          const sc = 0.88 + Math.sin(hero3dScanT * Math.PI) * 0.22;
          hero3dScanRing.scale.set(sc, sc, 1);
          if (hero3dScanRing.material) {
            hero3dScanRing.material.opacity = Math.sin(hero3dScanT * Math.PI) * 0.78;
          }
        }
      }
      const isStashActive = !!(stashTab && stashTab.classList.contains('active'));
      const isCompactHero = isStashActive || isRaidHeroActive;
      if (hero3dTeammates.length) {
        for (let ti = 0; ti < hero3dTeammates.length; ti++) {
          const tmM = hero3dTeammates[ti];
          tmM.visible = !isCompactHero;
          if (!isCompactHero) {
            tmM.scale.setScalar(0.48);
            if (window.GameModels && GameModels.updateCharacterIdleMotion) {
              GameModels.updateCharacterIdleMotion(tmM, { dt, time: heroIdleTime, isLobby: true, seed: ti + 1 });
            }
            if (window.GameModels && GameModels.updateCharacterSecondaryMotion) {
              GameModels.updateCharacterSecondaryMotion(tmM, { dt, yawVel: 0, moveSpeed: 0, velY: 0, time: t, isLobby: true });
            }
          }
        }
      }
      if (hero3dEnvGroup) {
        hero3dEnvGroup.visible = !isCompactHero;
        if (!isCompactHero) {
          if (hero3dHaloOuter) {
            hero3dHaloOuter.rotation.z = t * 0.18;
            hero3dHaloOuter.rotation.y = Math.sin(t * 0.35) * 0.18;
          }
          if (hero3dHaloInner) {
            hero3dHaloInner.rotation.z = -t * 0.28;
            hero3dHaloInner.rotation.x = 0.25 + Math.cos(t * 0.4) * 0.12;
          }
          if (hero3dParticles && hero3dParticles.geometry && hero3dParticles.geometry.attributes.position) {
            const posAttr = hero3dParticles.geometry.attributes.position;
            const arr = posAttr.array;
            for (let i = 0; i < arr.length; i += 3) {
              arr[i + 1] += 0.0035;
              if (arr[i + 1] > 1.5) arr[i + 1] = -0.8;
              arr[i] += Math.sin(t + i) * 0.0008;
            }
            posAttr.needsUpdate = true;
          }
          hero3dBeams.forEach((b, idx) => {
            if (b && b.material) b.material.opacity = 0.038 + Math.sin(t * 0.9 + idx * 1.7) * 0.014;
          });
          hero3dCamera.position.x = Math.sin(t * 0.28) * 0.075;
          hero3dCamera.position.y = 0.08 + Math.cos(t * 0.36) * 0.024 + hero3dPitch * 0.6;
          hero3dCamera.lookAt(0, -0.09, 0);
        }
      }
      if (isCompactHero) {
        hero3dCamera.position.set(0, 0.08 + hero3dPitch * 0.85, isRaidHeroActive ? 2.75 : 2.95);
        hero3dCamera.lookAt(0, -0.08, 0);
      }
      hero3dRenderer.render(hero3dScene, hero3dCamera);
    }
    updateHeroLoop();
    if (!window._animeWalkersBound) {
      window._animeWalkersBound = true;
      window.addEventListener('animeWalkersReady', () => {
        hero3dLastKey = '';
        try { renderLobbyHeroShowcase(); } catch {}
      });
    }
  }

  let lobbyBgActiveSlot = 'a';
  let lobbyBgSceneIdx = 0;
  let lobbyBgTimer = null;
  function setLobbyBackdropImage(imgUrl) {
    const a = document.getElementById('ldb-art-a');
    const b = document.getElementById('ldb-art-b');
    if (!a || !b || !imgUrl) return;
    const nextSlot = lobbyBgActiveSlot === 'a' ? 'b' : 'a';
    const nextEl = nextSlot === 'a' ? a : b;
    const prevEl = lobbyBgActiveSlot === 'a' ? a : b;
    nextEl.style.backgroundImage = `url('${imgUrl}')`;
    requestAnimationFrame(() => {
      nextEl.classList.add('is-visible');
      prevEl.classList.remove('is-visible');
      lobbyBgActiveSlot = nextSlot;
    });
  }
  function startLobbyBackdropLoop() {
    if (lobbyBgTimer) return;
    const ver = (window.GameData && GameData.APP_BUILD) || 190;
    const scenes = [
      `icons/art_intro_hero.webp?v=${ver}`,
      `icons/art_extraction.webp?v=${ver}`,
      `icons/art_arena.webp?v=${ver}`,
      `icons/art_bomb.webp?v=${ver}`,
      `icons/art_market.webp?v=${ver}`
    ];
    lobbyBgTimer = setInterval(() => {
      const lobbyEl = document.getElementById('lobby-screen');
      const multiTab = document.getElementById('tab-multi');
      if (!lobbyEl || !lobbyEl.classList.contains('active') || !multiTab || !multiTab.classList.contains('active')) return;
      lobbyBgSceneIdx = (lobbyBgSceneIdx + 1) % scenes.length;
      setLobbyBackdropImage(scenes[lobbyBgSceneIdx]);
    }, 9000);
  }

  let lobbyLiveInited = false;
  let lobbyLiveAccentRgb = [56, 189, 248];
  function setLobbyLiveAccent(hex) {
    if (typeof hex === 'string') {
      const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
      if (m) {
        const n = parseInt(m[1], 16);
        lobbyLiveAccentRgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
    }
    const bgEl = document.querySelector('.lobby-dynamic-bg');
    if (bgEl) {
      bgEl.style.setProperty('--ldb-accent', `rgba(${lobbyLiveAccentRgb[0]}, ${lobbyLiveAccentRgb[1]}, ${lobbyLiveAccentRgb[2]}, 0.18)`);
    }
  }

  function initLobbyLiveCanvas() {
    if (lobbyLiveInited) return;
    const canvas = document.getElementById('ldb-live-canvas');
    const lobbyEl = document.getElementById('lobby-screen');
    const multiTab = document.getElementById('tab-multi');
    if (!canvas || !lobbyEl || !multiTab) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    lobbyLiveInited = true;

    const dev = window.SZ_DEVICE || {};
    const isLow = !!dev.isLowEnd;
    const isMob = !!dev.isMobile;
    const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const dprCap = isLow ? 1.0 : (isMob ? 1.2 : 1.5);
    const minStep = isLow ? 42 : (isMob ? 33 : 16);

    let W = 640, H = 360, dpr = 1;
    let px = 0, py = 0, tx = 0, ty = 0;

    function resizeCanvas() {
      const host = canvas.parentElement || lobbyEl;
      W = Math.max(200, host.clientWidth || window.innerWidth || 640);
      H = Math.max(200, host.clientHeight || window.innerHeight || 360);
      dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      const pw = Math.round(W * dpr);
      const ph = Math.round(H * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    if (typeof ResizeObserver === 'function') {
      try { new ResizeObserver(() => resizeCanvas()).observe(canvas.parentElement || lobbyEl); } catch {}
    }

    if (!isMob) {
      lobbyEl.addEventListener('pointermove', e => {
        if (!W || !H) return;
        tx = Math.max(-1, Math.min(1, (e.clientX / W - 0.5) * 2));
        ty = Math.max(-1, Math.min(1, (e.clientY / H - 0.5) * 2));
      }, { passive: true });
    }

    const pCount = isLow ? 22 : (isMob ? 34 : 56);
    const particles = new Array(pCount);
    for (let i = 0; i < pCount; i++) {
      const tier = i % 3;
      particles[i] = {
        x: Math.random(),
        y: Math.random(),
        vy: 0.015 + tier * 0.012 + Math.random() * 0.015,
        r: tier === 0 ? 0.9 : (tier === 1 ? 1.4 : 2.2),
        tier,
        phase: Math.random() * Math.PI * 2,
        drift: 0.6 + Math.random() * 0.8
      };
    }

    const patrolCraft = [
      { x: 0.18, y: 0.19, vx: 0.018, size: 1.0, phase: 0.4 },
      { x: 0.78, y: 0.27, vx: -0.013, size: 0.75, phase: 2.3 }
    ];

    let lastDrawMs = 0;
    let lastTickMs = 0;

    function renderLiveFrame(nowMs) {
      if (!reducedMotion) requestAnimationFrame(renderLiveFrame);
      if (document.hidden || !lobbyEl.classList.contains('active') || !multiTab.classList.contains('active')) return;
      if (nowMs - lastDrawMs < minStep) return;
      const dt = lastTickMs > 0 ? Math.min(0.1, Math.max(0.004, (nowMs - lastTickMs) * 0.001)) : 0.016;
      lastDrawMs = nowMs;
      lastTickMs = nowMs;
      const t = nowMs * 0.001;

      px += (tx - px) * 0.06;
      py += (ty - py) * 0.06;

      const ar = lobbyLiveAccentRgb[0], ag = lobbyLiveAccentRgb[1], ab = lobbyLiveAccentRgb[2];
      ctx.clearRect(0, 0, W, H);

      // 1. Scrolling Perspective Tactical Grid Floor (bottom ~30% of viewport)
      const horizonY = H * 0.70 + py * 5;
      const vpX = W * 0.5 + px * 22;
      const floorH = H - horizonY;
      if (floorH > 10) {
        ctx.save();
        const hGrad = ctx.createLinearGradient(0, horizonY - 2, 0, H);
        hGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.28)`);
        hGrad.addColorStop(0.25, `rgba(${ar}, ${ag}, ${ab}, 0.07)`);
        hGrad.addColorStop(1, 'rgba(6, 10, 18, 0.0)');
        ctx.fillStyle = hGrad;
        ctx.fillRect(0, horizonY, W, floorH);

        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.22)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        ctx.lineTo(W, horizonY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.14)`;
        for (let i = -6; i <= 5; i++) {
          const frac = (i + 0.5) / 5.5;
          const bx = vpX + frac * W * 1.15;
          ctx.beginPath();
          ctx.moveTo(vpX + frac * W * 0.18, horizonY);
          ctx.lineTo(bx, H);
          ctx.stroke();
        }
        const scrollOff = (t * 0.32) % 1;
        for (let j = 0; j < 7; j++) {
          const p = (j + scrollOff) / 7;
          const yLine = horizonY + p * p * floorH;
          ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(0.04 + p * 0.16).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(0, yLine);
          ctx.lineTo(W, yLine);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Volumetric Sweeping Searchlights
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sw1 = Math.sin(t * 0.34) * W * 0.18;
      const b1X = W * 0.18 + px * 14;
      const g1 = ctx.createLinearGradient(b1X, 0, b1X + sw1 + W * 0.12, H * 0.85);
      g1.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.14)`);
      g1.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
      ctx.fillStyle = g1;
      ctx.beginPath();
      ctx.moveTo(b1X - 18, -10);
      ctx.lineTo(b1X + 24, -10);
      ctx.lineTo(b1X + sw1 + W * 0.24, H * 0.88);
      ctx.lineTo(b1X + sw1 - W * 0.04, H * 0.88);
      ctx.closePath();
      ctx.fill();

      const sw2 = Math.cos(t * 0.27) * W * 0.16;
      const b2X = W * 0.82 + px * 10;
      const g2 = ctx.createLinearGradient(b2X, 0, b2X + sw2 - W * 0.12, H * 0.82);
      g2.addColorStop(0, 'rgba(232, 168, 56, 0.11)');
      g2.addColorStop(1, 'rgba(232, 168, 56, 0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.moveTo(b2X - 22, -10);
      ctx.lineTo(b2X + 18, -10);
      ctx.lineTo(b2X + sw2 + W * 0.04, H * 0.85);
      ctx.lineTo(b2X + sw2 - W * 0.24, H * 0.85);
      ctx.closePath();
      ctx.fill();

      // 3. Center Holographic Orbital Eclipse & Radar Arcs
      const cx = W * 0.5 + px * 10;
      const cy = H * 0.47 + py * 6;
      const baseR = Math.min(W, H) * 0.28;
      const corona = ctx.createRadialGradient(cx, cy, baseR * 0.18, cx, cy, baseR * 1.35);
      corona.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.14)`);
      corona.addColorStop(0.55, `rgba(${ar}, ${ag}, ${ab}, 0.045)`);
      corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Subtle rotating radar sweep wedge
      const sweepAng = t * 0.55;
      const wedgeGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseR);
      wedgeGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.01)`);
      wedgeGrad.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0.13)`);
      ctx.fillStyle = wedgeGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, baseR, sweepAng, sweepAng + 0.48);
      ctx.closePath();
      ctx.fill();

      // Counter-rotating segmented tactical HUD arcs
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.28)`;
      for (let s = 0; s < 3; s++) {
        const a0 = t * 0.24 + s * (Math.PI * 2 / 3);
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 0.92, a0, a0 + 1.15);
        ctx.stroke();
      }
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = 'rgba(232, 168, 56, 0.26)';
      for (let s = 0; s < 4; s++) {
        const a1 = -t * 0.36 + s * (Math.PI * 0.5);
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 0.74, a1, a1 + 0.72);
        ctx.stroke();
      }

      // 4. Gliding Distant Dropship / Drone Nav-Lights
      for (let ci = 0; ci < patrolCraft.length; ci++) {
        const cr = patrolCraft[ci];
        cr.x += cr.vx * dt;
        if (cr.x > 1.12) cr.x = -0.12;
        else if (cr.x < -0.12) cr.x = 1.12;
        const sx = cr.x * W + px * (6 * cr.size);
        const sy = cr.y * H + Math.sin(t * 1.1 + cr.phase) * 5 + py * 3;
        const dir = cr.vx >= 0 ? 1 : -1;
        const trailLen = 34 * cr.size;
        const trGrad = ctx.createLinearGradient(sx, sy, sx - dir * trailLen, sy);
        trGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.36)`);
        trGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.strokeStyle = trGrad;
        ctx.lineWidth = 1.6 * cr.size;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - dir * trailLen, sy);
        ctx.stroke();

        ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, 0.85)`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8 * cr.size, 0, Math.PI * 2);
        ctx.fill();

        if (Math.sin(t * 5.2 + cr.phase) > 0.15) {
          ctx.fillStyle = 'rgba(255, 72, 96, 0.85)';
          ctx.beginPath();
          ctx.arc(sx - dir * 5 * cr.size, sy - 1.5, 1.4 * cr.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. 3-Layer Rising Embers & Bokeh Dust Motes
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        pt.y -= pt.vy * dt;
        if (pt.y < -0.04) {
          pt.y = 1.04;
          pt.x = Math.random();
        }
        const xPos = pt.x * W + Math.sin(t * pt.drift + pt.phase) * (8 + pt.tier * 6) + px * (6 + pt.tier * 10);
        const yPos = pt.y * H + py * (4 + pt.tier * 6);
        const tw = 0.38 + 0.52 * (0.5 + 0.5 * Math.sin(t * 2.4 + pt.phase));
        if (pt.tier === 0) ctx.fillStyle = `rgba(226, 232, 240, ${(tw * 0.45).toFixed(3)})`;
        else if (pt.tier === 1) ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${(tw * 0.65).toFixed(3)})`;
        else ctx.fillStyle = `rgba(246, 194, 83, ${(tw * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(xPos, yPos, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (reducedMotion) {
      renderLiveFrame(performance.now());
    } else {
      requestAnimationFrame(renderLiveFrame);
    }
  }

  function renderLobbyLeftRail() {
    const save = GameStorage.get();
    const bpEl = document.getElementById('lobby-left-bp');
    if (bpEl) {
      const xp = (save.battlePass && save.battlePass.xp) || 0;
      const prog = GameData.getBattlePassProgress ? GameData.getBattlePassProgress(xp) : { lv: 1, maxLv: 50, curXp: 0, nextNeed: 350 };
      const pct = Math.min(99, Math.round(((prog.curXp || 0) / Math.max(1, prog.nextNeed || 350)) * 100));
      bpEl.textContent = `Lv.${prog.lv} · ${pct}%`;
    }
    const misEl = document.getElementById('lobby-left-missions');
    if (misEl) {
      const pr = (save.missions && save.missions.progress) || {};
      misEl.textContent = `杀 ${pr.kills || 0} · 局 ${pr.matches || 0} · 撤 ${pr.extractions || 0}`;
    }
    const prBox = document.getElementById('lobby-left-prices');
    if (prBox) {
      if (cachedMarketStocks && cachedMarketStocks.length) {
        const top3 = cachedMarketStocks.slice(0, 3);
        const wIdx = cachedSectorIndices && cachedSectorIndices.IDX_WEAPON;
        prBox.innerHTML = [
          wIdx ? `<div class="aaa-price-row"><span>枪械期货</span><b style="color:${(wIdx.changePct || 0) >= 0 ? '#f87171' : '#34d399'};">✦${wIdx.price} (${(wIdx.changePct || 0) >= 0 ? '+' : ''}${wIdx.changePct || 0}%)</b></div>` : '',
          ...top3.slice(0, 2).map(st => `<div class="aaa-price-row"><span>${st.name.replace(/股$/, '')}</span><b style="color:${(st.changePct || 0) >= 0 ? '#f87171' : '#34d399'};">✦${st.price} (${(st.changePct || 0) >= 0 ? '+' : ''}${st.changePct || 0}%)</b></div>`)
        ].join('');
      } else {
        prBox.innerHTML = `<div class="aaa-price-row"><span>星穹个股</span><b style="color:#38bdf8;">查看 →</b></div>`;
      }
    }
  }

  function getActiveCharacterGear(save, forceExtraction = false) {
    const s = save || GameStorage.get();
    if (!forceExtraction && activeHubZone === 'bomb') {
      const bm = s.bombLoadout || {};
      const wId = (bm.weaponId && GameData.WEAPONS && GameData.WEAPONS[bm.weaponId]) ? bm.weaponId : 'ak47';
      return {
        weaponId: wId,
        skinId: (s.equippedSkins && s.equippedSkins[wId]) || (s.weaponSkins && s.weaponSkins[wId]) || 'default',
        mods: bm.mods || {},
        helmetId: bm.helmetId || 'helmet_lv3',
        armorId: bm.armorId || 'armor_lv3',
        backpackId: ''
      };
    }
    if (!forceExtraction && activeHubZone === 'arena') {
      const ar = s.arenaLoadout || {};
      const wId = (ar.weaponId && GameData.WEAPONS && GameData.WEAPONS[ar.weaponId]) ? ar.weaponId : 'm4a1';
      return {
        weaponId: wId,
        skinId: (s.equippedSkins && s.equippedSkins[wId]) || (s.weaponSkins && s.weaponSkins[wId]) || 'default',
        mods: ar.mods || {},
        helmetId: ar.helmetId || 'helmet_lv2',
        armorId: ar.armorId || 'armor_lv2',
        backpackId: ''
      };
    }
    if (!forceExtraction && activeHubZone === 'br') {
      return {
        weaponId: 'mp5',
        skinId: (s.equippedSkins && s.equippedSkins.mp5) || (s.weaponSkins && s.weaponSkins.mp5) || 'default',
        mods: {},
        helmetId: 'helmet_lv1',
        armorId: 'armor_lv1',
        backpackId: 'bag_lv1'
      };
    }
    if (!forceExtraction && activeHubZone === 'duel') {
      const dl = s.duelLoadout || {};
      const startWid = dl.preset === 'sniper_duel' ? 'm24' : (dl.preset === 'rifle_duel' ? (dl.weaponId || 'ak47') : 'ak47');
      const wId = (GameData.WEAPONS && GameData.WEAPONS[startWid]) ? startWid : 'ak47';
      return {
        weaponId: wId,
        skinId: (s.equippedSkins && s.equippedSkins[wId]) || (s.weaponSkins && s.weaponSkins[wId]) || 'default',
        mods: {},
        helmetId: 'helmet_lv2',
        armorId: 'armor_lv2',
        backpackId: ''
      };
    }
    const eqW = (s.equippedWeapon && GameData.WEAPONS && GameData.WEAPONS[s.equippedWeapon]) ? s.equippedWeapon : '';
    return {
      weaponId: eqW || 'melee_katana',
      skinId: (eqW && ((s.equippedSkins && s.equippedSkins[eqW]) || (s.weaponSkins && s.weaponSkins[eqW]))) || 'default',
      mods: (eqW && s.weaponMods && s.weaponMods[eqW]) || {},
      knifeId: s.equippedKnife || 'knife_default',
      helmetId: s.equippedHelmet || '',
      armorId: s.equippedArmor || '',
      backpackId: s.equippedBackpack || ''
    };
  }

  function renderLobbyHeroShowcase() {
    const invOvEl = document.getElementById('inventory-overlay');
    const raidHeroHost = document.getElementById('inv-self-hero-3d');
    if (invOvEl && !invOvEl.classList.contains('hidden') && raidHeroHost) {
      if (window.GameEngine && GameEngine.getRaidLoadout) {
        mountRaidHero3D(raidHeroHost, GameEngine.getRaidLoadout());
      }
      return;
    }
    const artEl = document.getElementById('lobby-hero-art');
    const stashHost = document.getElementById('stash-hero-3d');
    const stashActive = !!document.getElementById('tab-stash')?.classList.contains('active');
    const mountHost = (stashActive && stashHost) ? stashHost : artEl;
    if (!mountHost) return;
    const save = GameStorage.get();
    const curOpId = save.equippedOperator || 'phantom';
    const op = GameData.OPERATORS[curOpId] || GameData.OPERATORS.phantom;
    const skId = (save.operatorSkinsByWalker && save.operatorSkinsByWalker[curOpId]) || save.equippedOperatorSkin || 'op_default';
    const sk = GameData.OPERATOR_SKINS[skId] || GameData.OPERATOR_SKINS.op_default;

    const gearToggleBtn = document.getElementById('btn-lobby-toggle-gear');
    if (gearToggleBtn && !gearToggleBtn._bound) {
      gearToggleBtn._bound = true;
      gearToggleBtn.addEventListener('click', e => {
        e.stopPropagation();
        GameAudio.uiClick();
        const curSave = GameStorage.get();
        curSave.hideLobbyGear = !curSave.hideLobbyGear;
        GameStorage.save();
        renderLobbyHeroShowcase();
      });
    }

    const hideGear = !stashActive && !!save.hideLobbyGear;
    if (gearToggleBtn) {
      gearToggleBtn.textContent = hideGear ? '🛡️ 显示装备' : '👁️ 隐藏装备';
      gearToggleBtn.classList.toggle('is-hidden-gear', hideGear);
    }

    const gearState = getActiveCharacterGear(save, stashActive);
    const equippedLoadout = {
      ...gearState,
      hideGear
    };

    initLobbyLiveCanvas();
    startLobbyBackdropLoop();
    setLobbyLiveAccent((sk && sk.accentHex) || '#2cf4ff');

    if (window.THREE && window.GameModels && GameModels.createOperatorPreviewModel) {
      ensureHero3DStage(artEl || mountHost);
      // Reparent the live 3D WebGL canvas seamlessly between Lobby and Stash Paper-Doll (0 extra WebGL contexts!)
      if (hero3dRenderer && hero3dRenderer.domElement && hero3dRenderer.domElement.parentElement !== mountHost) {
        mountHost.innerHTML = '';
        mountHost.appendChild(hero3dRenderer.domElement);
        const w = Math.max(60, mountHost.clientWidth || 240);
        const h = Math.max(80, mountHost.clientHeight || 300);
        hero3dRenderer.setSize(w, h, false);
        if (hero3dCamera) { hero3dCamera.aspect = w / h; hero3dCamera.updateProjectionMatrix(); }
        if (!mountHost._heroDragBound) {
          mountHost._heroDragBound = true;
          mountHost.addEventListener('pointerdown', e => {
            hero3dDragging = true; hero3dUserRotated = true; hero3dYawVel = 0;
            const isVL = !!(window.isVirtualLandscape && window.isVirtualLandscape());
            hero3dLastX = isVL ? e.clientY : e.clientX;
            hero3dLastY = isVL ? e.clientX : e.clientY;
          });
          mountHost.addEventListener('dblclick', () => { hero3dYaw = -0.26; hero3dPitch = 0; hero3dYawVel = 0; });
        }
      }
      const evm = window.EquipmentVisualMap;
      const gearVariantKey = (evm && evm.resolveGear)
        ? ['helmet', 'armor', 'backpack'].map(gt => {
            const id = equippedLoadout[gt + 'Id'];
            if (!id) return '';
            const v = evm.resolveGear(gt, id, curOpId);
            return [gt, v.variantMesh || '', v.materialProfile || ''].join(':');
          }).filter(Boolean).join('|')
        : '';
      const modelKey = `${curOpId}_${skId}_${equippedLoadout.weaponId}_${equippedLoadout.skinId}_${equippedLoadout.helmetId}_${equippedLoadout.armorId}_${equippedLoadout.backpackId}_${hideGear ? 'H' : 'S'}_${stashActive ? 'ST' : activeHubZone}_${JSON.stringify(equippedLoadout.mods || {})}_${gearVariantKey}`;
      if (hero3dScene && modelKey !== hero3dLastKey) {
        hero3dLastKey = modelKey;
        if (hero3dModel) hero3dScene.remove(hero3dModel);
        hero3dModel = GameModels.createOperatorPreviewModel(skId, curOpId, equippedLoadout);
        hero3dModel.scale.setScalar(0.56);
        hero3dModel.position.set(0, -0.60, 0);
        hero3dScene.add(hero3dModel);
        if (hero3dScanRing) hero3dScanT = 0.001;
        if (hero3dRimLight && sk.accent) hero3dRimLight.color.setHex(sk.accent);
        resizeHero3DStage();
      }
      const capTm = Math.max(0, selectedSquadSize - 1);
      const visTms = stashActive ? [] : lobbySquadMembers.slice(0, capTm);
      const nextTmKey = visTms.map(m => `${m.id}:${m.walkerId}`).join('|');
      const isLowTm = !!(window.SZ_DEVICE && window.SZ_DEVICE.isLowEnd);
      if (hero3dScene && nextTmKey !== hero3dTeammateKey) {
        hero3dTeammateKey = nextTmKey;
        hero3dTeammates.forEach(m => hero3dScene.remove(m));
        hero3dTeammates = [];
        if (!isLowTm) {
          const slots = [
            { x: -0.84, z: -0.55, yaw: 0.28 },
            { x:  0.84, z: -0.55, yaw: -0.28 },
            { x: -1.36, z: -0.98, yaw: 0.42 }
          ];
          visTms.forEach((tm, idx) => {
            const sl = slots[idx] || slots[0];
            const tmMesh = GameModels.createOperatorPreviewModel(tm.skinId || 'op_default', tm.walkerId || 'phantom', { weaponId: 'm4a1', hideGear: false });
            tmMesh.scale.setScalar(0.48);
            tmMesh.position.set(sl.x, -0.60, sl.z);
            tmMesh.rotation.y = sl.yaw;
            hero3dScene.add(tmMesh);
            hero3dTeammates.push(tmMesh);
          });
        }
      }
      renderLobbyTeammatesStage();
    } else if (GameData.renderAnimeWalkerSVG) {
      mountHost.innerHTML = GameData.renderAnimeWalkerSVG(curOpId, sk, 'idle');
    }

    const roleEl = document.getElementById('lobby-hero-role');
    const nameEl = document.getElementById('lobby-hero-name');
    const skinEl = document.getElementById('lobby-hero-skin');
    const quoteEl = document.getElementById('lobby-hero-quote');
    const quotes = {
      vanguard: '“全速突破，谁也别想挡在星蚀断层之前！”',
      phantom:  '“在阴影锁定你的那一刻，胜负已经分晓。”',
      aegis:    '“放心冲锋吧，圣光力场会一直守护着你！”',
      bastion:  '“有我的重装巨盾在，谁也休想越雷池一步。”',
      nova:     '“耳机音量调到最大——这一局的节拍，由我来打！”',
      umbra:    '“……月亮升起来了。安静点，跟紧我。”',
      solis:    '“天总会亮的。大家，跟着晨光前进吧！”',
      vulcan:   '“挡路的全部烧成灰——跟上我的火！”'
    };
    if (roleEl) roleEl.textContent = `${op.role}`;
    if (nameEl) nameEl.textContent = op.name;
    if (skinEl) { skinEl.textContent = `${sk.name}`; skinEl.style.color = sk.accentHex || '#94a3b8'; }
    if (quoteEl) quoteEl.textContent = quotes[curOpId] || op.personality || '';
  }

  // 將玩家本人的實時 3D 行者（含局內實時穿戴頭盔／裝甲／武器／背包）掛載進局內背包預覽區，支援 360° 拖動旋轉與仰俯檢視
  function mountRaidHero3D(hostEl, loadout) {
    if (!hostEl) return;
    const save = GameStorage.get();
    const opId = (loadout && loadout.operatorId) || save.equippedOperator || 'phantom';
    const skId = (loadout && loadout.operatorSkinId) || (save.operatorSkinsByWalker && save.operatorSkinsByWalker[opId]) || save.equippedOperatorSkin || 'op_default';
    const sk = (GameData.OPERATOR_SKINS && GameData.OPERATOR_SKINS[skId]) || (GameData.OPERATOR_SKINS && GameData.OPERATOR_SKINS.op_default) || {};
    const equippedLoadout = {
      weaponId: (loadout && loadout.weaponId) ? loadout.weaponId : 'melee_katana',
      skinId: (loadout && loadout.weaponSkinId) || 'default',
      mods: (loadout && loadout.weaponMods) || {},
      knifeId: save.equippedKnife || 'knife_default',
      helmetId: (loadout && loadout.helmetId) || '',
      armorId: (loadout && loadout.armorId) || '',
      backpackId: (loadout && loadout.backpackId) || '',
      hideGear: false
    };

    if (window.THREE && window.GameModels && GameModels.createOperatorPreviewModel) {
      ensureHero3DStage(hostEl);
      if (hero3dRenderer && hero3dRenderer.domElement) {
        if (hero3dRenderer.domElement.parentElement !== hostEl) {
          hostEl.innerHTML = '';
          hostEl.appendChild(hero3dRenderer.domElement);
        }
        const w = Math.max(150, hostEl.clientWidth || 180);
        const h = Math.max(200, hostEl.clientHeight || 240);
        hero3dRenderer.setSize(w, h, false);
        if (hero3dCamera) { hero3dCamera.aspect = w / h; hero3dCamera.updateProjectionMatrix(); }
        const stageWrap = hostEl.closest('.raid-hero-viewport') || hostEl;
        if (!stageWrap._raidHeroDragBound) {
          stageWrap._raidHeroDragBound = true;
          stageWrap.addEventListener('pointerdown', e => {
            e.stopPropagation();
            hero3dDragging = true; hero3dUserRotated = true; hero3dYawVel = 0;
            const isVL = !!(window.isVirtualLandscape && window.isVirtualLandscape());
            hero3dLastX = isVL ? e.clientY : e.clientX;
            hero3dLastY = isVL ? e.clientX : e.clientY;
          });
          stageWrap.addEventListener('dblclick', () => { hero3dYaw = -0.26; hero3dPitch = 0; hero3dYawVel = 0; });
        }
        const modelKey = `RAID_${opId}_${skId}_${equippedLoadout.weaponId}_${equippedLoadout.skinId}_${equippedLoadout.helmetId}_${equippedLoadout.armorId}_${equippedLoadout.backpackId}_${JSON.stringify(equippedLoadout.mods || {})}`;
        if (hero3dScene && modelKey !== hero3dLastKey) {
          hero3dLastKey = modelKey;
          if (hero3dModel) hero3dScene.remove(hero3dModel);
          hero3dModel = GameModels.createOperatorPreviewModel(skId, opId, equippedLoadout);
          hero3dModel.scale.setScalar(0.56);
          hero3dModel.position.set(0, -0.60, 0);
          hero3dScene.add(hero3dModel);
          if (hero3dScanRing) hero3dScanT = 0.001;
          if (hero3dRimLight && sk.accent) hero3dRimLight.color.setHex(sk.accent);
        }
        // 立即同步渲染首幀並隱藏大廳背景／隊友，避免開包首幀空白
        if (hero3dTeammates.length) hero3dTeammates.forEach(m => { m.visible = false; });
        if (hero3dEnvGroup) hero3dEnvGroup.visible = false;
        if (hero3dCamera && hero3dScene) {
          hero3dCamera.position.set(0, 0.08 + hero3dPitch * 0.85, 2.75);
          hero3dCamera.lookAt(0, -0.08, 0);
          if (hero3dModel) hero3dModel.rotation.y = hero3dUserRotated ? hero3dYaw : -0.26;
          hero3dRenderer.render(hero3dScene, hero3dCamera);
        }
        requestAnimationFrame(() => resizeHero3DStage());
        return;
      }
    }
    // Graceful visual fallback: player's own walker portrait instead of generic stick figure
    const portraitSrc = (GameData.walkerIconSrc && GameData.walkerIconSrc(opId)) || `icons/walker_${opId}.webp`;
    hostEl.innerHTML = `<img class="raid-hero-fallback-art" src="${portraitSrc}" alt="${opId}" onerror="if(window.GameData&&GameData.walkerIconFallback)GameData.walkerIconFallback(this,'${opId}')" />`;
  }

  function renderOperatorSelector() {
    const row = document.getElementById('operator-selector-row');
    if (!row || !GameData.OPERATORS) return;
    const save = GameStorage.get();
    const curOp = save.equippedOperator || 'phantom';
    row.innerHTML = Object.values(GameData.OPERATORS).map((op, idx) => {
      // 新行者头像 PNG 未上线时自动改用原创 SVG 头像
      const portrait = `<img src="${GameData.walkerIconSrc(op.id)}" class="op-tile-img" alt="${op.name}" loading="lazy" onerror="GameData.walkerIconFallback(this,'${op.id}')" />`;
      return `
      <div class="op-card op-tile-clean ${op.id === curOp ? 'selected' : ''}" data-op-id="${op.id}">
        <div class="op-tile-meta">
          <span class="op-idx-tag">0${idx + 1} // ${op.role}</span>
          <div class="op-tile-name">${op.name}</div>
        </div>
        <div class="op-tile-avatar">${portrait}</div>
      </div>
    `;
    }).join('');
    row.querySelectorAll('.op-card').forEach(card => {
      card.addEventListener('click', () => {
        GameAudio.uiClick();
        save.equippedOperator = card.dataset.opId;
        GameStorage.save();
        renderOperatorSelector();
        renderLobbyHeroShowcase();
      });
    });

    // Minimalist single-row skill pill strip below 4-walker selector (hover tooltip holds full lore/stats)
    const detailEl = document.getElementById('selected-walker-detail');
    const selOp = GameData.OPERATORS[curOp] || Object.values(GameData.OPERATORS)[0];
    if (detailEl && selOp) {
      detailEl.innerHTML = `
        <div class="swd-skills ee-skill-pills">
          <div class="swd-skill-box ee-pill" title="${selOp.skillDesc || ''}">
            <span class="swd-k">${selOp.skillName} <em>[Q]</em></span>
          </div>
          <div class="swd-skill-box ee-pill" title="${selOp.passiveDesc || ''}">
            <span class="swd-k is-passive">专属被动</span>
          </div>
        </div>
      `;
    }
    renderLobbyHeroShowcase();
  }

  function buildItemThumbHtml(item, wCells = 1, hCells = 1, thumbKey = '', hd = false) {
    if (!item) return '';
    const wC = Math.max(1, Number(wCells) || 1);
    const hC = Math.max(1, Number(hCells) || 1);
    const fallbackSvg = (window.GameData && GameData.renderItemGraphicSVG) ? GameData.renderItemGraphicSVG(item) : '';
    const art = window.EquipmentVisuals?.getItemImage?.(item, hd);
    if (art) {
      const ver = (window.GameData && GameData.APP_BUILD) || 289;
      const rawK = String(item.gearId || item.id || '').replace(/^gear_/, '');
      let fbSrc = '';
      if (item.gearType === 'rig') fbSrc = `icons/rigs/${rawK}.svg?v=${ver}`;
      else if (item.gearType === 'backpack') fbSrc = `icons/backpacks/${rawK}.svg?v=${ver}`;
      const fbAttr = fbSrc ? ` data-fb-src="${escHtml(fbSrc)}"` : '';
      return `<div class="item-3d-wrap is-art asset-loading">${fallbackSvg}<img class="item-3d-thumb" src="${escHtml(art)}" data-orig-src="${escHtml(art)}"${fbAttr} data-retryable="1" alt="${escHtml(item.name || '')}" loading="lazy" decoding="async" onload="GameAssetUI.onLoad(this)" onerror="GameAssetUI.onError(this)" /></div>`;
    }
    const cached = (window.GameModels && GameModels.getCachedItemThumb)
      ? GameModels.getCachedItemThumb(item, wC, hC)
      : null;
    if (cached) {
      return `<div class="item-3d-wrap thumb-ready">${fallbackSvg}<img class="item-3d-thumb loaded" src="${cached}" alt="${escHtml(item.name || '')}" onerror="GameAssetUI.onError(this)" /></div>`;
    }
    const keyAttr = thumbKey !== '' ? `data-thumb-key="${String(thumbKey).replace(/"/g, '&quot;')}"` : '';
    return `<div class="item-3d-wrap" ${keyAttr} data-thumb-w="${wC}" data-thumb-h="${hC}">${fallbackSvg}<img class="item-3d-thumb" alt="${escHtml(item.name || '')}" /></div>`;
  }

  function renderMapSelector() {
    const row = document.getElementById('map-selector-row');
    if (!row || !GameData.MAPS) return;
    const diffs = GameData.EXTRACTION_DIFFICULTIES || {};
    const curDiff = ensureValidExtractDiff(selectedMapId);
    row.innerHTML = Object.values(GameData.MAPS).map(m => {
      const on = m.id === selectedMapId, danger = Object.keys(GameData.MAPS).indexOf(m.id) + 1;
      const allowed = Array.isArray(m.difficulties) && m.difficulties.length ? m.difficulties : ['stable'];
      const diffHtml = allowed.map(dKey => {
        const d = diffs[dKey] || { short: dKey, color: '#38d986' };
        const active = (m.id === selectedMapId && dKey === curDiff);
        return `<span class="map-diff-btn" data-map-diff="${dKey}" style="padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;cursor:pointer;border:1px solid ${active ? d.color : d.color + '55'};background:${active ? d.color + '30' : 'transparent'};color:${d.color};">${d.short}</span>`;
      }).join('');
      return `
        <div class="map-card tm-map ${on ? 'selected on' : ''}" data-map-id="${m.id}" style="--c:${m.diffColor}" title="${escHtml(m.desc || '')}">
          <canvas data-tm-mini="${m.id}"></canvas>
          <b>${m.name}</b>
          <span class="tm-danger" title="${escHtml(m.diffLabel)}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= danger ? 'f' : ''}"></i>`).join('')}</span>
          <span class="tm-diffs">${diffHtml}</span>
        </div>
      `;
    }).join('');
    requestAnimationFrame(() => paintMapCanvases(row));
    row.querySelectorAll('.map-card').forEach(card => {
      card.addEventListener('click', e => {
        GameAudio.uiClick();
        selectedMapId = card.dataset.mapId;
        const diffPill = e.target && e.target.closest && e.target.closest('.map-diff-btn');
        if (diffPill && diffPill.dataset.mapDiff) {
          selectedExtractDiff = diffPill.dataset.mapDiff;
        }
        ensureValidExtractDiff(selectedMapId);
        const mapSelEl = document.getElementById('mp-create-map');
        if (mapSelEl && mapSelEl.value !== selectedMapId) mapSelEl.value = selectedMapId;
        renderExtractDifficultyUI(selectedMapId);
        renderMapSelector();
        syncLobbyDeployCorner();
      });
    });
  }

  const ITEM_RARITY_META = {
    red:      { key: 'red',      short: '红', label: '红·传说', full: '传说大红', rank: 6, color: '#ff3b4e' },
    gold:     { key: 'gold',     short: '金', label: '金·史诗', full: '史诗大金', rank: 5, color: '#ffd038' },
    epic:     { key: 'epic',     short: '紫', label: '紫·稀有', full: '稀有紫品', rank: 4, color: '#c070ff' },
    rare:     { key: 'rare',     short: '蓝', label: '蓝·精良', full: '精良蓝品', rank: 3, color: '#38a8ff' },
    uncommon: { key: 'uncommon', short: '绿', label: '绿·优良', full: '优良绿品', rank: 2, color: '#38d986' },
    common:   { key: 'common',   short: '白', label: '白·普通', full: '普通白品', rank: 1, color: '#cbd5e1' }
  };

  function resolveItemRarity(it) {
    if (!it || typeof it !== 'object') return ITEM_RARITY_META.common;
    let rKey = String(it.rarity || '').toLowerCase();
    if (rKey === 'legendary' || rKey === 'mythic') rKey = 'red';
    if (ITEM_RARITY_META[rKey]) return ITEM_RARITY_META[rKey];
    const id = it.gearId || it.unlockWeaponId || it.id || '';
    if (window.GameData) {
      if (Array.isArray(GameData.LOOT_ITEMS)) {
        const l = GameData.LOOT_ITEMS.find(x => x.id === id);
        if (l && ITEM_RARITY_META[l.rarity]) return ITEM_RARITY_META[l.rarity];
      }
      const lv = Number(
        it.lv ||
        (GameData.HELMETS && GameData.HELMETS[id] && GameData.HELMETS[id].lv) ||
        (GameData.ARMORS && GameData.ARMORS[id] && GameData.ARMORS[id].lv) ||
        (GameData.AMMO_TIERS && GameData.AMMO_TIERS[id] && GameData.AMMO_TIERS[id].lv) ||
        (GameData.MAGAZINES && GameData.MAGAZINES[id] && GameData.MAGAZINES[id].lv) ||
        (GameData.BACKPACKS && GameData.BACKPACKS[id] && (GameData.BACKPACKS[id].lv + 1)) ||
        0
      );
      if (lv >= 5) return ITEM_RARITY_META.red;
      if (lv === 4) return ITEM_RARITY_META.gold;
      if (lv === 3) return ITEM_RARITY_META.epic;
      if (lv === 2) return ITEM_RARITY_META.rare;
      if (lv === 1) return ITEM_RARITY_META.uncommon;
      const wCfg = GameData.WEAPONS && GameData.WEAPONS[id];
      const price = Number(it.value || it.currentPrice || it.price || (wCfg && wCfg.price) || 0);
      if (price >= 30000) return ITEM_RARITY_META.red;
      if (price >= 20000) return ITEM_RARITY_META.gold;
      if (price >= 14000) return ITEM_RARITY_META.epic;
      if (price >= 9000) return ITEM_RARITY_META.rare;
      if (price >= 4000) return ITEM_RARITY_META.uncommon;
    }
    return ITEM_RARITY_META.common;
  }

  function rarityTagHtml(meta, compact = true) {
    const m = meta || ITEM_RARITY_META.common;
    return `<span class="rarity-tag r-${m.key}">${compact ? m.short : m.label}</span>`;
  }

  let selectedStashIdx = 0;
  let currentStashCat = 'all';
  let selectedContainerRef = { source: 'stash', index: 0 };
  let _renderStashBar = null;

  // ==================== 装备板：角色两侧的格子，拖放穿戴 ====================
  const GEAR_SLOTS = {
    helmet: { key: 'helmet', field: 'equippedHelmet', ico: 'ico-helmet', name: '头盔', table: () => GameData.HELMETS },
    armor: { key: 'armor', field: 'equippedArmor', ico: 'ico-armor', name: '护甲', table: () => GameData.ARMORS },
    rig: { key: 'rig', field: 'equippedRig', ico: 'ico-rig', name: '胸挂', table: () => GameData.TACTICAL_RIGS },
    backpack: { key: 'bag', field: 'equippedBackpack', ico: 'ico-bag', name: '背包', table: () => GameData.BACKPACKS },
    weapon: { key: 'weapon', field: 'equippedWeapon', ico: 'ico-gun', name: '主武器', table: () => GameData.WEAPONS },
    magazine: { key: 'mag', field: 'equippedMag', ico: 'ico-mag', name: '弹匣', table: () => GameData.MAGAZINES },
    ammo: { key: 'ammo', field: 'equippedAmmo', ico: 'ico-ammo', name: '弹药', table: () => GameData.AMMO_TIERS }
  };

  function equippedSlotItem(type) {
    const def = GEAR_SLOTS[type], s = GameStorage.get();
    const id = def && s[def.field], cfg = id && (def.table() || {})[id];
    if (!cfg) return null;
    const sz = type === 'ammo' ? { w: 1, h: 1 } : GameStorage.getItemGridSize(type, id);
    const it = { id: 'gear_' + id, gearType: type, gearId: id, name: cfg.name, w: sz.w, h: sz.h, lv: cfg.lv, value: cfg.price || 3000 };
    if (type === 'weapon') Object.assign(it, { skinId: (s.weaponSkins && s.weaponSkins[id]) || 'default', mods: GameStorage.getWeaponMods(id) });
    if (type === 'ammo') it.ammoCount = GameStorage.countStashAmmo(id, s);
    return it;
  }

  function takeOffSlot(type) {
    if (type === 'ammo') { GameStorage.get().equippedAmmo = ''; return true; }
    return GameStorage.unequipToStash(type);
  }

  // 选中某个装备格：仓库里能换上的亮起，其它变暗
  function paintSlotMatches(slotType) {
    const grid = document.getElementById('stash-items-grid');
    document.querySelectorAll('#gear-board .gx-slot').forEach(c => c.classList.toggle('selected', !!slotType && c.dataset.equipDrop === slotType));
    if (!grid) return;
    grid.classList.toggle('gx-matching', !!slotType);
    if (!slotType) return;
    const list = GameStorage.get().stash || [];
    let first = null;
    grid.querySelectorAll('[data-stash-select-idx]').forEach(c => {
      const it = currentStashScope === 'solo' ? null : list[parseInt(c.dataset.stashSelectIdx, 10)];
      const ok = !!it && it.gearType === slotType;
      c.classList.toggle('gx-match', ok);
      c.classList.remove('selected');
      if (ok && !first) first = c;
    });
    return first;
  }

  function renderEquipSlotBar(bar, sel) {
    const def = GEAR_SLOTS[sel.slotType], it = sel.item;
    const spare = (GameStorage.get().stash || []).filter(x => x && x.gearType === sel.slotType).length;
    const tip = `${uiIcon('ico-vault')} ×${spare}`;
    const thumb = it ? buildItemThumbHtml(it, it.w, it.h, 'sel_eq') : uiIcon(def.ico, 'gx-empty-ico');
    const act = (id, ico, txt, cls = 'btn-outline') => `<button class="${cls} sm df-act-btn" data-eq-act="${id}">${uiIcon(ico)} <span>${txt}</span></button>`;
    bar.innerHTML = `
      <div class="ssb-info" style="gap:9px;min-width:0;">
        <div class="ssb-thumb" style="width:44px;height:44px;flex-shrink:0;">${thumb}</div>
        <div class="ssb-text-col" style="display:flex;flex-direction:column;gap:3px;min-width:0;">
          <div class="ssb-name">${it ? escHtml(it.name) : def.name + ' · 空'}</div>
          <div class="ssb-meta">${tip}</div>
        </div>
      </div>
      <div class="ssb-actions df-ssb-actions" style="gap:5px;">
        ${it ? act('inspect', 'ico-cube3d', '检视') : ''}
        ${it && sel.slotType === 'weapon' ? act('mod', 'ico-wrench', '改枪') + act('ammo', 'ico-ammo', '补弹') : ''}
        ${it ? act('off', 'ico-stash-in', '卸下') : ''}
        ${act('buy', 'ico-cart', '购买', 'btn-amber')}
      </div>`;
    if (it && window.GameModels && GameModels.hydrateItemThumbs) GameModels.hydrateItemThumbs(bar, () => it);
    bar.querySelectorAll('[data-eq-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.eqAct;
      GameAudio.uiClick();
      if (a === 'inspect') openItem3DInspect(it);
      else if (a === 'mod') openPartsModal(it.gearId);
      else if (a === 'ammo') window.__openQuickBuyModal('ammo');
      else if (a === 'buy') window.__openQuickBuyModal(sel.slotType);
      else if (takeOffSlot(sel.slotType)) { GameStorage.save(); refreshLobby(); }
    }));
  }

  function setGearPane(pane) {
    const lay = document.getElementById('gx-layout');
    if (!lay || lay.dataset.pane === pane) return;
    lay.dataset.pane = pane;
    document.querySelectorAll('.gx-pane-tabs [data-gx-pane]').forEach(b => b.classList.toggle('active', b.dataset.gxPane === pane));
  }

  // 整页高度等于大厅可视区，人物与格子固定不动，只有背包和仓库各自滚动
  function syncGearBoardLayout() {
    const lay = document.getElementById('gx-layout'), host = document.querySelector('.lobby-content');
    if (!lay || !host || !host.clientHeight) return;
    const vp = (window.getGameViewportSize && window.getGameViewportSize()) || { width: innerWidth, height: innerHeight };
    const form = vp.height <= 500 && vp.width > vp.height ? 'phone-wide' : (vp.width <= 700 ? 'phone-tall' : (vp.width < 1200 ? (vp.height > vp.width ? 'tablet-tall' : 'tablet') : 'desk'));
    const cs = getComputedStyle(host), pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    lay.dataset.form = form;
    lay.style.setProperty('--gx-h', Math.max(form === 'phone-wide' ? 230 : 460, Math.floor(host.clientHeight - pad - 4)) + 'px');
    if (typeof resizeHero3DStage === 'function' && document.getElementById('tab-stash').classList.contains('active')) resizeHero3DStage();
  }

  function initGearBoard() {
    const board = document.getElementById('gear-board');
    if (!board) return;
    board.querySelectorAll('.gx-slot').forEach(card => {
      const type = card.dataset.equipDrop;
      attachRigPointerDragSource(card, () => {
        const item = equippedSlotItem(type);
        return item ? { source: 'lobby-equip', slotType: type, item, instant: true } : null;
      });
      const pick = () => {
        GameAudio.uiClick();
        selectedContainerRef = { source: 'equip', slotType: type };
        document.querySelectorAll('#tab-stash .zt-grid-item.selected').forEach(n => n.classList.remove('selected'));
        setGearPane('stash');
        if (currentStashCat !== 'all' || currentStashScope === 'solo') {
          currentStashCat = 'all';
          const multi = document.querySelector('#stash-scope-tabs [data-stash-scope="multi"]');
          if (currentStashScope === 'solo' && multi) multi.click();
          selectedContainerRef = { source: 'equip', slotType: type };
          renderStashTab();
        } else if (_renderStashBar) _renderStashBar();
        const first = document.querySelector('#stash-items-grid .gx-match');
        if (first) first.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      card.addEventListener('click', e => { if (!e.target.closest('button')) pick(); });
      card.addEventListener('keydown', e => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(); } });
      card.addEventListener('dblclick', e => {
        if (e.target.closest('button') || !equippedSlotItem(type)) return;
        if (takeOffSlot(type)) { GameStorage.save(); refreshLobby(); }
      });
    });
    document.querySelectorAll('.gx-pane-tabs [data-gx-pane]').forEach(b => b.addEventListener('click', () => { GameAudio.uiClick(); setGearPane(b.dataset.gxPane); renderStashTab(); }));
    // 触屏长按拿起后，手指移动只拖物品，不带着页面滚
    window.addEventListener('touchmove', e => { if (rigDragState && rigDragState.active && e.cancelable) e.preventDefault(); }, { passive: false });
    initRotatedSwipeScroll();
  }

  // 强制横屏是把整页转 90 度，浏览器自带的滑动不认这个方向，这里自己换算后滚
  function initRotatedSwipeScroll() {
    let sw = null;
    const canScroll = (el, ax) => {
      const o = getComputedStyle(el)[ax === 'y' ? 'overflowY' : 'overflowX'];
      return (o === 'auto' || o === 'scroll') && (ax === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth) > 2;
    };
    const find = (el, ax) => { while (el && el !== document.body) { if (canScroll(el, ax)) return el; el = el.parentElement; } return null; };
    const push = (el, ax, d) => { if (ax === 'y') el.scrollTop += d; else el.scrollLeft += d; };
    window.addEventListener('touchstart', e => {
      sw = null;
      if (e.touches.length !== 1 || !window.isVirtualLandscape || !window.isVirtualLandscape()) return;
      const t = e.touches[0], el = e.target;
      if (!el || !el.closest || !el.closest('#lobby-screen, .modal-overlay') || el.closest('canvas, input, select, textarea, #hud-screen, #stash-hero-3d, .gx-slot')) return;
      sw = { el, x: t.clientX, y: t.clientY, ax: '', box: null, v: 0, at: performance.now() };
    }, { passive: true });
    window.addEventListener('touchmove', e => {
      if (!sw || (rigDragState && rigDragState.active)) return;
      // 屏幕向右 = 页面向上，屏幕向下 = 页面向右
      const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
      if (!sw.ax) {
        if (Math.hypot(dx, dy) < 8) return;
        sw.ax = Math.abs(dx) >= Math.abs(dy) ? 'y' : 'x';
        sw.box = find(sw.el, sw.ax);
      }
      if (!sw.box) return;
      if (e.cancelable) e.preventDefault();
      const d = sw.ax === 'y' ? dx : -dy, now = performance.now();
      push(sw.box, sw.ax, d);
      sw.v = d / Math.max(8, now - sw.at) * 16;
      sw.at = now; sw.x = t.clientX; sw.y = t.clientY;
    }, { passive: false });
    window.addEventListener('touchend', () => {
      const g = sw;
      sw = null;
      if (!g || !g.box || performance.now() - g.at > 60) return;
      const glide = () => { if (sw || Math.abs(g.v) < 0.5) return; push(g.box, g.ax, g.v); g.v *= 0.94; requestAnimationFrame(glide); };
      glide();
    }, { passive: true });
  }

  // 拖到上下边缘自动滚动；手机直屏碰到分页标签就切过去
  function tickDragScroll(drag) {
    if (rigDragState !== drag || !drag.active) return;
    const vl = !!(window.isVirtualLandscape && window.isVirtualLandscape());
    const hit = document.elementFromPoint(drag.lastX, drag.lastY);
    const tab = hit && hit.closest('.gx-pane-tabs [data-gx-pane]');
    // 停留一会儿才切页，路过不算
    if (!tab) drag.tabAt = 0;
    else if (!drag.tabAt) drag.tabAt = performance.now();
    else if (performance.now() - drag.tabAt > 320) setGearPane(tab.dataset.gxPane);
    const pane = hit && hit.closest('[data-gx-scroll]');
    if (pane) {
      const r = pane.getBoundingClientRect(), edge = 38;
      const near = vl ? r.right - drag.lastX : drag.lastY - r.top, far = vl ? drag.lastX - r.left : r.bottom - drag.lastY;
      const v = near < edge ? near - edge : (far < edge ? edge - far : 0), before = pane.scrollTop;
      if (v) {
        pane.scrollTop += v * 0.35;
        if (pane.scrollTop !== before) paintRigDropFeedback(evalRigDropAtPoint(drag.lastX, drag.lastY, drag), drag);
      }
    }
    requestAnimationFrame(() => tickDragScroll(drag));
  }

  // 强制横屏时整页转了 90 度，拖影坐标要跟着换算
  function placeDragGhost(drag, x, y) {
    if (!drag.ghost) return;
    const vl = !!(window.isVirtualLandscape && window.isVirtualLandscape());
    const lx = vl ? y : x, ly = vl ? window.getGameViewportSize().height - x : y;
    drag.ghost.style.left = lx + 'px';
    drag.ghost.style.top = (ly + (drag.isTouch ? -40 : 0)) + 'px';
  }

  // 拿起时点亮能放的格子
  function markDragTargets(item) {
    const lay = document.getElementById('gx-layout');
    if (!lay) return;
    lay.classList.toggle('gx-dragging', !!item);
    const type = item ? (item.gearType || '') : '';
    lay.querySelectorAll('.gx-slot').forEach(c => c.classList.toggle('gx-can', !!type && (c.dataset.equipDrop === type || (/^(attachment|magazine|ammo)$/.test(type) && c.dataset.equipDrop === 'weapon'))));
  }
  let stashDragPart = null; // 正在拖曳的倉庫配件

  function getStashItemCategory(it) {
    if (!it) return 'loot';
    const t = String(it.gearType || '').toLowerCase();
    if (t === 'weapon') return 'weapon';
    if (t === 'helmet' || t === 'armor' || t === 'rig' || t === 'backpack') return 'armor';
    if (t === 'ammo') return 'ammo';
    if (t === 'magazine' || t === 'attachment') return 'parts';
    return 'loot';
  }

  function formatCompactVal(val) {
    const n = Math.max(0, Number(val) || 0);
    if (n >= 1000000) return (n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1) + 'M';
    if (n >= 10000) return Math.round(n / 1000) + 'k';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(Math.round(n));
  }

  // ==================== DELTA-FORCE STYLE TACTICAL ITEM CARD HELPERS ====================
  function getCompactCardTag(it) {
    if (!it) return '';
    const kind = String(it.gearType || '').toLowerCase();
    const rawId = String(it.gearId || it.unlockWeaponId || it.id || '').replace(/^gear_/, '').replace(/^att_/, '');
    if (kind === 'helmet' || GameData.HELMETS?.[rawId]) {
      const lv = it.lv || GameData.HELMETS?.[rawId]?.lv || 1;
      return `${lv}级盔`;
    }
    if (kind === 'armor' || GameData.ARMORS?.[rawId]) {
      const lv = it.lv || GameData.ARMORS?.[rawId]?.lv || 1;
      return `${lv}级甲`;
    }
    if (kind === 'rig' || GameData.TACTICAL_RIGS?.[rawId]) {
      const lv = it.lv || GameData.TACTICAL_RIGS?.[rawId]?.lv || 1;
      return `${lv}级挂`;
    }
    if (kind === 'backpack' || GameData.BACKPACKS?.[rawId]) {
      const lv = it.lv || GameData.BACKPACKS?.[rawId]?.lv || 1;
      return `${lv}级包`;
    }
    if (kind === 'weapon' || GameData.WEAPONS?.[rawId]) {
      const wp = GameData.WEAPONS?.[rawId];
      return wp ? String(wp.name || rawId).split(' ')[0].slice(0, 6) : (rawId ? rawId.toUpperCase() : '武器');
    }
    if (kind === 'magazine') return '弹匣';
    if (kind === 'ammo') {
      const am = GameData.AMMO_TIERS?.[rawId];
      const lv = it.lv || am?.lv || 1;
      const shortNames = { 1: '制式', 2: '钢芯', 3: '钨金', 4: '离子', 5: '星蚀' };
      return `L${lv} ${shortNames[lv] || '弹'}`;
    }
    if (kind === 'attachment') return '配件';
    if (it.usable === 'heal') return '医疗';
    if (it.usable === 'shield') return '护盾';
    const nm = String(it.name || '').replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '');
    return nm.slice(0, 5);
  }

  function buildZeroTextCardInner(it, wCells = 1, hCells = 1, thumbKey = '') {
    if (!it) return '';
    const thumbHtml = buildItemThumbHtml(it, wCells, hCells, thumbKey);
    const kind = String(it.gearType || '').toLowerCase();
    const rawId = String(it.gearId || it.id || '').replace(/^gear_/, '');
    const tagTxt = getCompactCardTag(it);
    const tagHtml = tagTxt ? `<span class="zt-card-tag">${tagTxt}</span>` : '';
    let topRightHtml = '';
    let badgeHtml = '';
    let valHtml = '';
    let barHtml = '';
    if (kind === 'weapon' && it.mods) {
      const modCnt = (GameData.MOD_SLOTS || []).filter(sl => it.mods[sl] && it.mods[sl] !== 'none').length;
      if (modCnt > 0) topRightHtml = `<span class="df-card-top-right mod-dots">•×${modCnt}</span>`;
    } else if (kind === 'ammo') {
      const am = GameData.AMMO_TIERS?.[rawId];
      if (am && am.pen) topRightHtml = `<span class="df-card-top-right pen-tag">${Math.round(am.pen * 100)}%</span>`;
    } else if (wCells >= 2 && hCells >= 2) {
      topRightHtml = `<span class="df-card-top-right dim-tag">${wCells}×${hCells}</span>`;
    }
    if (kind === 'magazine') {
      const rounds = Math.max(0, Number(it.rounds ?? it.loadedRounds ?? it.ammoCount ?? 0) || 0);
      const maxR = Math.max(1, Number(it.maxRounds) || rounds || 30);
      const pct = Math.max(0, Math.min(100, Math.round((rounds / maxR) * 100)));
      const cls = rounds <= 0 ? 'mag-empty' : (rounds >= maxR ? 'mag-full' : '');
      const barCol = rounds <= 0 ? '#ff5067' : (pct >= 80 ? '#a5ff3d' : '#26e8ff');
      badgeHtml = `<span class="zt-num-badge rig-item-rounds ${rounds <= 0 ? 'empty ' : ''}${cls}">${rounds}</span>`;
      barHtml = `<span class="zt-micro-bar" style="--bar-c:${barCol}"><i style="width:${pct}%"></i></span>`;
    } else if (kind === 'ammo' || (Number(it.ammoCount || it.ammoAmt) || 0) > 0) {
      const cnt = Math.max(0, Number(it.ammoCount || it.ammoAmt) || 0);
      badgeHtml = `<span class="zt-num-badge rig-item-rounds ammo-count-badge">×${cnt}</span>`;
    } else if (Number(it.count) > 1) {
      badgeHtml = `<span class="zt-num-badge">×${it.count}</span>`;
    } else if (Number.isFinite(Number(it.durability)) && Number(it.maxDurability) > 0) {
      const dur = Math.max(0, Number(it.durability));
      const maxD = Math.max(1, Number(it.maxDurability));
      const pct = Math.max(0, Math.min(100, Math.round((dur / maxD) * 100)));
      const barCol = pct < 35 ? '#ff5067' : (pct < 70 ? '#ffd038' : '#42ffce');
      barHtml = `<span class="zt-micro-bar" style="--bar-c:${barCol}"><i style="width:${pct}%"></i></span>`;
      if (pct < 100) badgeHtml = `<span class="zt-num-badge">${pct}%</span>`;
    } else if ((wCells * hCells >= 2) && (Number(it.value) || 0) > 0) {
      valHtml = `<span class="df-val-badge">✦${formatCompactVal(it.value)}</span>`;
    }
    return `${tagHtml}${topRightHtml}${thumbHtml}${badgeHtml}${valHtml}${barHtml}`;
  }

  function buildZeroTextTooltipHtml(it) {
    if (!it) return '';
    const rMeta = resolveItemRarity(it);
    const w = Math.max(1, it.w || 1), h = Math.max(1, it.h || 1);
    const rawId = String(it.gearId || it.unlockWeaponId || it.unlockArmorId || it.id || '').replace(/^gear_/, '').replace(/^att_/, '');
    const kind = String(it.gearType || '').toLowerCase();
    const pairs = [];
    const tierLv = it.lv || (GameData.HELMETS?.[rawId]?.lv) || (GameData.ARMORS?.[rawId]?.lv) || (GameData.TACTICAL_RIGS?.[rawId]?.lv) || (GameData.BACKPACKS?.[rawId]?.lv) || (GameData.AMMO_TIERS?.[rawId]?.lv) || rMeta.rank;
    pairs.push(`<span class="zt-tt-pair" style="color:${rMeta.color};">L${tierLv}</span>`);
    const asciiCode = /^[a-z0-9_]+$/i.test(rawId) && (GameData.WEAPONS?.[rawId] || GameData.MAGAZINES?.[rawId] || GameData.AMMO_TIERS?.[rawId] || GameData.TACTICAL_RIGS?.[rawId] || GameData.BACKPACKS?.[rawId])
      ? rawId.replace(/^(ammo_|mag_|rig_|bag_|helmet_|armor_)/i, '').toUpperCase()
      : '';
    if (asciiCode && /^[A-Z0-9.-]{2,10}$/.test(asciiCode) && !/^LV\d+$/i.test(asciiCode)) {
      pairs.push(`<span class="zt-tt-pair" style="color:#c8f6ff;">${asciiCode}</span>`);
    }
    const isWearableArmor = kind === 'helmet' || kind === 'armor' || !!GameData.HELMETS?.[rawId] || !!GameData.ARMORS?.[rawId];
    if (!isWearableArmor) {
      pairs.push(`<span class="zt-tt-pair">${uiIcon('ico-grid')} ${w}×${h}</span>`);
    }
    if (kind === 'magazine') {
      const rounds = Math.max(0, Number(it.rounds ?? it.loadedRounds ?? it.ammoCount ?? 0) || 0);
      const maxR = Math.max(rounds, Number(it.maxRounds) || 30);
      pairs.push(`<span class="zt-tt-pair" style="color:#a5ff3d;">${uiIcon('ico-ammo')} ${rounds}/${maxR}</span>`);
    } else if (kind === 'ammo' || GameData.AMMO_TIERS?.[rawId]) {
      const cnt = Math.max(0, Number(it.ammoCount || it.ammoAmt) || 0);
      const am = GameData.AMMO_TIERS?.[rawId];
      if (cnt > 0) pairs.push(`<span class="zt-tt-pair" style="color:#ffb347;">${uiIcon('ico-ammo')} ${cnt}</span>`);
      if (am) pairs.push(`<span class="zt-tt-pair" style="color:#26e8ff;">${uiIcon('ico-target')} ${Math.round((am.pen || 0) * 100)}%</span>`);
    } else if (kind === 'weapon' || GameData.WEAPONS?.[rawId]) {
      const wp = GameData.WEAPONS?.[rawId];
      if (wp) {
        pairs.push(`<span class="zt-tt-pair" style="color:#ff6b7d;">${uiIcon('ico-target')} ${wp.damage}${wp.pellets > 1 ? '×' + wp.pellets : ''}</span>`);
        pairs.push(`<span class="zt-tt-pair" style="color:#26e8ff;">${uiIcon('ico-bolt')} ${wp.rpm}</span>`);
      }
    } else if (kind === 'helmet' || GameData.HELMETS?.[rawId]) {
      const hm = GameData.HELMETS?.[rawId];
      if (hm) pairs.push(`<span class="zt-tt-pair" style="color:#2cf4ff;">${uiIcon('ico-shield')} +${hm.shield} · ${Math.round((hm.headDr || 0) * 100)}%</span>`);
    } else if (kind === 'armor' || GameData.ARMORS?.[rawId]) {
      const ar = GameData.ARMORS?.[rawId];
      if (ar) pairs.push(`<span class="zt-tt-pair" style="color:#2cf4ff;">${uiIcon('ico-shield')} +${ar.shield} · ${Math.round((ar.dr || 0) * 100)}%</span>`);
    } else if (kind === 'rig' || GameData.TACTICAL_RIGS?.[rawId]) {
      const rg = GameData.TACTICAL_RIGS?.[rawId];
      if (rg) pairs.push(`<span class="zt-tt-pair" style="color:#26e8ff;">${uiIcon('ico-rig')} ${rg.cols}×${rg.rows}</span>`);
    } else if (kind === 'backpack' || GameData.BACKPACKS?.[rawId]) {
      const bg = GameData.BACKPACKS?.[rawId];
      if (bg) pairs.push(`<span class="zt-tt-pair" style="color:#26e8ff;">${uiIcon('ico-bag')} ${bg.cols}×${bg.rows}</span>`);
    } else if (it.usable === 'heal' || it.usable === 'shield') {
      pairs.push(`<span class="zt-tt-pair" style="color:#18ffa8;">${uiIcon(it.usable === 'shield' ? 'ico-shield' : 'ico-med')} +65</span>`);
    }
    pairs.push(`<span class="zt-tt-pair" style="color:#ffd038;">✦${(it.value || 0).toLocaleString()}</span>`);
    return { html: pairs.join(''), color: rMeta.color };
  }

  function showZeroTextTooltip(it, clientX, clientY) {
    const tt = document.getElementById('zero-text-tooltip');
    if (!tt || !it || (rigDragState && rigDragState.active)) return;
    const info = buildZeroTextTooltipHtml(it);
    if (!info || !info.html) return;
    tt.innerHTML = info.html;
    tt.style.setProperty('--tt-c', info.color || '#26e8ff');
    tt.classList.remove('hidden');
    const vw = window.innerWidth || 1280, vh = window.innerHeight || 720;
    const rect = tt.getBoundingClientRect();
    const left = Math.max(8, Math.min(vw - (rect.width || 180) - 8, clientX + 14));
    const top = Math.max(8, Math.min(vh - (rect.height || 36) - 8, clientY - 38));
    tt.style.left = `${left}px`;
    tt.style.top = `${top}px`;
  }

  function hideZeroTextTooltip() {
    const tt = document.getElementById('zero-text-tooltip');
    if (tt) tt.classList.add('hidden');
  }

  let _ztTouchDismissBound = false;
  function bindZeroTextTooltip(el, getItem) {
    if (!el || el.dataset.ztTtBound === '1') return;
    el.dataset.ztTtBound = '1';
    el.removeAttribute('title');
    if (!_ztTouchDismissBound) {
      _ztTouchDismissBound = true;
      window.addEventListener('pointerdown', ev => {
        if (!ev.target || !ev.target.closest || !ev.target.closest('[data-zt-tt-bound="1"]')) {
          hideZeroTextTooltip();
        }
      }, { passive: true });
      window.addEventListener('scroll', hideZeroTextTooltip, { passive: true, capture: true });
    }
    el.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      const it = getItem();
      if (it) showZeroTextTooltip(it, e.clientX, Math.max(44, e.clientY - 16));
    }, { passive: true });
    el.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      const it = getItem();
      if (it) showZeroTextTooltip(it, e.clientX, e.clientY);
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const tt = document.getElementById('zero-text-tooltip');
      if (tt && !tt.classList.contains('hidden')) {
        const it = getItem();
        if (it) showZeroTextTooltip(it, e.clientX, e.clientY);
      }
    });
    el.addEventListener('pointerleave', hideZeroTextTooltip);
  }

  function renderStashTab() {
    const save = GameStorage.get();
    // Auto-heal every item in stash so boss-dropped / exchange-bought gear & ammo ALWAYS show up as equippable!
    if (window.__normalizeStashGearItem && Array.isArray(save.stash)) {
      save.stash.forEach(it => window.__normalizeStashGearItem(it));
    }

    function syncPaperDollSlot(key, hasItem, badgeText, statText, rarityMeta) {
      const cls = hasItem ? 'equipped' : 'missing';
      ['line', 'dot', 'zone', 'card'].forEach(part => {
        const el = document.getElementById(`pd-${part}-${key}`);
        if (!el) return;
        el.classList.remove('equipped', 'missing');
        el.classList.add(cls);
        if (part === 'card') {
          if (hasItem && rarityMeta) el.setAttribute('data-rarity', rarityMeta.key);
          else el.removeAttribute('data-rarity');
        }
      });
      const badge = document.getElementById(`pd-badge-${key}`);
      if (badge) {
        badge.textContent = badgeText;
        badge.classList.toggle('ok', hasItem);
        badge.style.color = (hasItem && rarityMeta) ? rarityMeta.color : '';
        badge.style.borderColor = (hasItem && rarityMeta) ? rarityMeta.color + '88' : '';
      }
      const statBox = document.getElementById(key === 'bag' ? 'bag-stats-box' : `${key}-stats-box`);
      if (statBox) statBox.innerHTML = statText;
    }

    const curH = save.equippedHelmet ? GameData.HELMETS[save.equippedHelmet] : null;
    const rMetaH = curH ? resolveItemRarity({ gearId: curH.id, lv: curH.lv, value: curH.price }) : null;
    syncPaperDollSlot('helmet', !!curH, curH ? `L${curH.lv}` : '—', curH ? `${uiIcon('ico-shield')}+${curH.shield} · ${Math.round(curH.headDr * 100)}%` : '未装备', rMetaH);

    const curW = save.equippedWeapon ? GameData.WEAPONS[save.equippedWeapon] : null;
    const rMetaW = curW ? resolveItemRarity({ gearId: curW.id, value: curW.price }) : null;
    syncPaperDollSlot('weapon', !!curW, curW ? String(curW.id).toUpperCase() : '—', curW ? `${uiIcon('ico-target')}${curW.damage}${curW.pellets > 1 ? '×' + curW.pellets : ''} · ${curW.rpm}` : '未装备', rMetaW);

    const curA = save.equippedArmor ? GameData.ARMORS[save.equippedArmor] : null;
    const rMetaA = curA ? resolveItemRarity({ gearId: curA.id, lv: curA.lv, value: curA.price }) : null;
    syncPaperDollSlot('armor', !!curA, curA ? `L${curA.lv}` : '—', curA ? `${uiIcon('ico-shield')}+${curA.shield} · ${Math.round(curA.dr * 100)}%` : '未装备', rMetaA);

    const curB = save.equippedBackpack ? GameData.BACKPACKS[save.equippedBackpack] : null;
    const rMetaB = curB ? resolveItemRarity({ gearId: curB.id, lv: (curB.lv || 1) + 1, value: curB.price }) : null;
    syncPaperDollSlot('bag', !!curB, curB ? `${curB.cols}×${curB.rows}` : '2×2', curB ? `${uiIcon('ico-grid')} ${curB.cols * curB.rows}格` : `${uiIcon('ico-grid')} 4格`, rMetaB);

    const curRig = (save.equippedRig && GameData.TACTICAL_RIGS) ? GameData.TACTICAL_RIGS[save.equippedRig] : null;
    syncPaperDollSlot('rig', !!curRig, curRig ? `L${curRig.lv}` : '—', curRig ? `${uiIcon('ico-grid')} ${curRig.cols * curRig.rows}格` : '未装备', curRig ? resolveItemRarity({ gearId: curRig.id, lv: curRig.lv, rarity: curRig.rarity, value: curRig.price }) : null);
    const curM = (save.equippedMag && GameData.MAGAZINES) ? GameData.MAGAZINES[save.equippedMag] : null;
    syncPaperDollSlot('mag', !!curM, curM ? `×${+Number(curM.magMult || 1).toFixed(2)}` : '—', curM ? `换弹 ${Math.round(curM.reloadMult * 100)}%` : '未装备', curM ? resolveItemRarity({ gearId: curM.id, lv: curM.lv, value: curM.price }) : null);
    const curAmmo = (save.equippedAmmo && GameData.AMMO_TIERS) ? GameData.AMMO_TIERS[save.equippedAmmo] : null;
    const ammoLeft = curAmmo && GameStorage.countStashAmmo ? GameStorage.countStashAmmo(curAmmo.id, save) : 0;
    syncPaperDollSlot('ammo', !!curAmmo, curAmmo ? `L${curAmmo.lv}` : '—', curAmmo ? `×${ammoLeft} · 穿 ${Math.round(curAmmo.pen * 100)}%` : '未装备', curAmmo ? { key: ['common', 'uncommon', 'rare', 'epic', 'gold'][Math.max(0, curAmmo.lv - 1)] || 'red', color: '' } : null);

    // 装备格缩图；整格可拖出卸下，点一下看能换什么
    const boardThumbs = {};
    Object.keys(GEAR_SLOTS).forEach(type => {
      const def = GEAR_SLOTS[type];
      const tEl = document.getElementById(`pd-thumb-${def.key}`);
      if (!tEl) return;
      const it = equippedSlotItem(type);
      if (it) {
        boardThumbs['pd_' + def.key] = it;
        tEl.innerHTML = buildItemThumbHtml(it, it.w, it.h, 'pd_' + def.key);
      } else {
        tEl.innerHTML = uiIcon(def.ico, 'gx-empty-ico');
      }
    });
    const boardEl = document.getElementById('gear-board');
    if (boardEl && window.GameModels && GameModels.hydrateItemThumbs) {
      GameModels.hydrateItemThumbs(boardEl, wrap => boardThumbs[wrap.dataset.thumbKey] || null);
    }
    // 弹匣与弹药不占格子，枪上只在没子弹时亮红
    document.getElementById('pd-card-weapon')?.classList.toggle('gx-no-ammo', !!curW && ammoLeft <= 0);
    renderQuickKits();
    syncGearBoardLayout();

    const rdBox = document.getElementById('stash-readiness-box');
    if (rdBox && GameData.computeCombatReadiness) {
      const rd = GameData.computeCombatReadiness(save);
      const gt = window.__ensureAndRefillGearTickets ? window.__ensureAndRefillGearTickets(save) : { basic: 1, elite: 0, legend: 0 };
      rdBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="zt-num-chip" style="border-color:${rd.tier.color}88;color:${rd.tier.color};">${uiIcon('ico-shield')} <b>✦${rd.value.toLocaleString()}</b></span>
          <div style="display:flex;gap:4px;align-items:center;">
            <button class="btn-outline zt-icon-pill" data-use-ticket="basic" style="border-color:#38d98688;color:#38d986;" aria-label="基础战备券">${uiIcon('ico-bolt')}×${gt.basic}</button>
            <button class="btn-outline zt-icon-pill" data-use-ticket="elite" style="border-color:#38a8ff88;color:#38a8ff;" aria-label="精锐战备券">${uiIcon('ico-bolt')}×${gt.elite}</button>
            <button class="btn-outline zt-icon-pill" data-use-ticket="legend" style="border-color:#ffd03888;color:#ffd038;" aria-label="至尊战备券">${uiIcon('ico-bolt')}×${gt.legend}</button>
          </div>
        </div>`;
      rdBox.querySelectorAll('button[data-use-ticket]').forEach(b => {
        b.addEventListener('click', () => window.__useGearTicket && window.__useGearTicket(b.dataset.useTicket));
      });
    }

    // Seasonal Safe Container Row (Zero-Text Icon + Dimensions)
    const sbRow = document.getElementById('stash-safebox-row');
    if (sbRow && GameData.SAFE_CONTAINERS) {
      const curSb = GameData.getActiveSafeContainer ? GameData.getActiveSafeContainer(save) : (GameData.SAFE_CONTAINERS[save.safeContainerId || 'safe_2x2'] || GameData.SAFE_CONTAINERS.safe_2x2);
      const curModId = save.resonanceModule || 'pulse_scan';
      const resIcons = { pulse_scan: 'ico-radar', emergency_shield: 'ico-shield' };
      const modBtns = GameData.RESONANCE_MODULES ? Object.values(GameData.RESONANCE_MODULES).map(m => `
        <button data-res-mod="${m.id}" class="zt-icon-btn" style="background:${curModId === m.id ? m.color + '33' : 'rgba(10,18,32,0.85)'};border:1px solid ${curModId === m.id ? m.color : 'rgba(255,255,255,0.16)'};color:${curModId === m.id ? '#fff' : '#8cb2d8'};" aria-label="${m.id}">${uiIcon(resIcons[m.id] || 'ico-bolt')}</button>
      `).join('') : '';
      sbRow.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;">
          <span class="zt-num-chip" style="border-color:${curSb.color}88;color:${curSb.color};">${uiIcon('ico-lock')} <b>${curSb.cols}×${curSb.rows}</b></span>
          <div style="display:flex;align-items:center;gap:4px;">
            ${modBtns}
            <button id="btn-open-safebox-modal" class="btn-amber sm zt-icon-btn" aria-label="安全箱升级">${uiIcon(curSb.id === 'safe_3x3' ? 'ico-vault' : 'ico-plus')}</button>
          </div>
        </div>
      `;
      sbRow.querySelectorAll('button[data-res-mod]').forEach(btn => {
        btn.addEventListener('click', () => {
          const s2 = GameStorage.get();
          s2.resonanceModule = btn.dataset.resMod;
          GameStorage.save();
          GameAudio.uiClick();
          renderStashTab();
        });
      });
      const openSbBtn = sbRow.querySelector('#btn-open-safebox-modal');
      if (openSbBtn) {
        openSbBtn.addEventListener('click', () => {
          GameAudio.uiClick();
          openSafeboxModal();
        });
      }
    }

    // Apply Equipped Rift Walker Skin visual colors to the Center Paper-Doll Silhouette!
    const curOpId = save.equippedOperator || 'phantom';
    const opObj = GameData.OPERATORS[curOpId] || GameData.OPERATORS.phantom;
    const skId = (save.operatorSkinsByWalker && save.operatorSkinsByWalker[curOpId]) || save.equippedOperatorSkin || 'op_default';
    const skObj = GameData.OPERATOR_SKINS[skId] || GameData.OPERATOR_SKINS.op_default;
    const bannerEl = document.getElementById('pd-skin-banner');
    if (bannerEl) {
      bannerEl.textContent = `${opObj.name} · ${skObj.name}`;
      bannerEl.style.borderColor = skObj.accentHex || '#2cf4ff';
      bannerEl.style.color = skObj.accentHex || '#2cf4ff';
    }

    document.getElementById('stash-medkits').textContent = save.supplies.medkit || 0;
    document.getElementById('stash-shields').textContent = save.supplies.shield_cell || 0;

    // Live unified Player Combat Stats bar in Stash (HP / Shield / Armor / Weight / Speed)
    const statsBarEl = document.getElementById('stash-player-stats-bar');
    if (statsBarEl) {
      const eqW = save.equippedWeapon && GameData.WEAPONS ? GameData.WEAPONS[save.equippedWeapon] : null;
      const eqH = save.equippedHelmet && GameData.HELMETS ? GameData.HELMETS[save.equippedHelmet] : null;
      const eqA = save.equippedArmor && GameData.ARMORS ? GameData.ARMORS[save.equippedArmor] : null;
      const eqB = save.equippedBackpack && GameData.BACKPACKS ? GameData.BACKPACKS[save.equippedBackpack] : null;
      const isBastion = (save.equippedOperator === 'bastion');
      const totalShield = 50 + (eqA ? (eqA.shield || eqA.maxShield || eqA.lv * 25) : 0) + (eqH ? (eqH.shield || eqH.lv * 10) : 0) + (isBastion ? 30 : 0);
      const gearKg = (eqW ? 3.8 : 0) + (eqA ? (2.2 + eqA.lv * 1.1) : 0) + (eqH ? (0.8 + eqH.lv * 0.3) : 0) + (eqB ? (1.0 + eqB.lv * 0.4) : 0)
        + (save.backpackItems || []).reduce((s, it) => s + Math.max(0.4, ((it.w || 1) * (it.h || 1)) * 0.6), 0);
      const maxKg = 34 + (eqB ? eqB.lv * 4 : 0);
      const speedPct = gearKg > maxKg ? 80 : (gearKg > maxKg * 0.75 ? 92 : 100);
      statsBarEl.innerHTML = `
        <span title="生命">${uiIcon('ico-hp', 'stash-stat-ico ico-hp')} <b>100</b></span>
        <span title="护盾">${uiIcon('ico-shield', 'stash-stat-ico ico-shield')} <b>${totalShield}</b></span>
        <span title="头/甲等级">${uiIcon('ico-helmet', 'stash-stat-ico ico-helmet')} <b>${eqH ? 'L' + eqH.lv : '-'}/${eqA ? 'L' + eqA.lv : '-'}</b></span>
        <span title="负重">${uiIcon('ico-weight', 'stash-stat-ico ico-weight')} <b>${gearKg.toFixed(1)}/${maxKg}kg</b></span>
        <span title="移速">${uiIcon('ico-speed', 'stash-stat-ico ico-speed')} <b style="color:${speedPct < 95 ? '#ffd038' : '#18ffa8'};">${speedPct}%</b></span>
      `;
    }

    renderRigBox();

    const grid = document.getElementById('stash-items-grid');
    const isSoloView = currentStashScope === 'solo';
    if (!Array.isArray(save.soloStash)) save.soloStash = [];
    const activeList = isSoloView ? save.soloStash : save.stash;
    const usedCells = GameStorage.getStashUsedCells ? GameStorage.getStashUsedCells(isSoloView) : 0;
    const COLS = 10;
    const ROWS = GameStorage.getStashRows ? GameStorage.getStashRows() : 10;
    const maxCells = COLS * ROWS;
    const expandBtn = document.getElementById('btn-expand-stash');
    if (expandBtn) {
      expandBtn.classList.add('hidden');
      expandBtn.disabled = true;
    }
    const whCapEl = document.getElementById('stash-vault-cap-num');
    if (whCapEl) whCapEl.textContent = `${usedCells}/${maxCells}`;
    const whValEl = document.getElementById('stash-vault-val');
    if (whValEl) {
      const totalVal = activeList.reduce((sum, it) => sum + Math.max(0, Number(it && it.value) || 0), 0);
      whValEl.textContent = `✦${formatCompactVal(totalVal)}`;
      whValEl.title = `当前仓库物品总估值 ✦${Math.round(totalVal).toLocaleString()}`;
    }
    const catBarEl = document.getElementById('stash-cat-filters');
    if (catBarEl) {
      const counts = { all: activeList.length, weapon: 0, armor: 0, ammo: 0, parts: 0, loot: 0 };
      let totalAmmoRounds = 0;
      activeList.forEach(it => {
        const c = getStashItemCategory(it);
        if (counts[c] !== undefined) counts[c]++;
        if (c === 'ammo') totalAmmoRounds += Math.max(0, Number(it && (it.ammoCount ?? it.ammoAmt)) || 0);
      });
      catBarEl.querySelectorAll('button[data-stash-cat]').forEach(btn => {
        const c = btn.dataset.stashCat || 'all';
        btn.classList.toggle('active', c === currentStashCat);
        const cntEl = btn.querySelector('.df-cat-cnt');
        if (cntEl) cntEl.textContent = c === 'ammo' && totalAmmoRounds > 0 ? `${totalAmmoRounds}发` : String(counts[c] || 0);
      });
    }

    // Fit 10-column warehouse grid cleanly across Portrait (32px), Landscape Phone (40px), and Desktop (56px)
    const vp = (window.getGameViewportSize && window.getGameViewportSize()) || { width: window.innerWidth, height: window.innerHeight };
    const isLandscapePhone = (window.isVirtualLandscape && window.isVirtualLandscape()) || (vp.height <= 500 && vp.width > vp.height);
    const isNarrowPhone = !isLandscapePhone && vp.width <= 640;
    const GAP = (isNarrowPhone || isLandscapePhone) ? 2 : 3;
    const PAD = (isNarrowPhone || isLandscapePhone) ? 4 : 8;
    const vaultCol = grid.parentElement;
    const vaultW = vaultCol ? vaultCol.clientWidth - 2 * (parseFloat(getComputedStyle(vaultCol).paddingLeft) || 0) : 0;
    const CELL = vaultW > 200 ? Math.max(28, Math.min(74, Math.floor((vaultW - 2 * PAD - 2 - 9 * GAP) / 10))) : (isNarrowPhone ? 32 : (isLandscapePhone ? 34 : 56));
    grid.style.setProperty('--gx-cell', CELL + 'px');
    grid.style.setProperty('--gx-gap', GAP + 'px');
    grid.style.setProperty('--gx-pad', PAD + 'px');
    if (!renderStashTab._resizeHooked) {
      renderStashTab._resizeHooked = true;
      let _stTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(_stTimer);
        _stTimer = setTimeout(() => {
          const stashTab = document.getElementById('tab-stash');
          if (stashTab && stashTab.classList.contains('active')) renderStashTab();
        }, 120);
      });
    }
    grid.style.gridTemplateColumns = `repeat(${COLS}, ${CELL}px)`;
    grid.style.gridTemplateRows = `repeat(${ROWS}, ${CELL}px)`;
    let bgCellsHtml = '';
    for (let i = 0; i < COLS * ROWS; i++) bgCellsHtml += `<div class="stash-bg-cell"></div>`;

    // Real 2D Tetris Bin-Packing placement on 10xROWS matrix (auto-grows display rows if overflow so ZERO items are ever hidden!)
    let displayRows = ROWS;
    const occ = Array.from({ length: displayRows }, () => Array(COLS).fill(false));
    function ensureOccRows(needed) {
      while (occ.length < needed) {
        occ.push(Array(COLS).fill(false));
        displayRows = occ.length;
      }
    }
    function placeInStashMatrix(w, h, prefGx = null, prefGy = null) {
      if (Number.isInteger(prefGx) && Number.isInteger(prefGy) && prefGx >= 0 && prefGy >= 0 && prefGx + w <= COLS) {
        ensureOccRows(prefGy + h);
        let okPref = true;
        for (let dr = 0; dr < h && okPref; dr++) {
          for (let dc = 0; dc < w; dc++) {
            if (occ[prefGy + dr][prefGx + dc]) { okPref = false; break; }
          }
        }
        if (okPref) {
          for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) occ[prefGy + dr][prefGx + dc] = true;
          return { gx: prefGx, gy: prefGy, w, h };
        }
      }
      const tryFit = (tw, th) => {
        for (let r = 0; r <= displayRows - th; r++) {
          for (let c = 0; c <= COLS - tw; c++) {
            let ok = true;
            for (let dr = 0; dr < th && ok; dr++) {
              for (let dc = 0; dc < tw; dc++) {
                if (occ[r + dr][c + dc]) { ok = false; break; }
              }
            }
            if (ok) {
              for (let dr = 0; dr < th; dr++) for (let dc = 0; dc < tw; dc++) occ[r + dr][c + dc] = true;
              return { gx: c, gy: r, w: tw, h: th };
            }
          }
        }
        return null;
      };
      let res = tryFit(w, h) || (w !== h ? tryFit(h, w) : null);
      if (!res) {
        const startR = displayRows;
        ensureOccRows(startR + h);
        for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) occ[startR + dr][dc] = true;
        res = { gx: 0, gy: startR, w, h };
      }
      return res;
    }

    if (activeList.length === 0) selectedStashIdx = 0;
    else selectedStashIdx = Math.max(0, Math.min(activeList.length - 1, selectedStashIdx));
    if (selectedContainerRef.source === 'stash') selectedContainerRef.index = selectedStashIdx;

    // Filter visible indices by category while preserving real indices in activeList
    const visibleEntries = [];
    activeList.forEach((it, realIdx) => {
      if (!it) return;
      if (currentStashCat === 'all' || getStashItemCategory(it) === currentStashCat) {
        visibleEntries.push({ it, realIdx });
      }
    });
    const isFiltered = currentStashCat !== 'all';

    // Prioritize items with user-placed (stashGx, stashGy) first when viewing 'all'
    const orderedEntries = visibleEntries.slice().sort((a, b) => {
      if (isFiltered) return a.realIdx - b.realIdx;
      const ha = Number.isInteger(a.it?.stashGx) ? 0 : 1;
      const hb = Number.isInteger(b.it?.stashGx) ? 0 : 1;
      return ha - hb || a.realIdx - b.realIdx;
    });
    const stashPosByIdx = new Map();
    orderedEntries.forEach(({ it, realIdx }) => {
      const rawW = Math.max(1, Math.min(COLS, it.w || 1));
      const rawH = Math.max(1, Math.min(ROWS, it.h || 1));
      const pos = isFiltered
        ? placeInStashMatrix(rawW, rawH, null, null)
        : placeInStashMatrix(rawW, rawH, it.stashGx, it.stashGy);
      if (!isFiltered) {
        it._stashGx = pos.gx;
        it._stashGy = pos.gy;
        it.w = pos.w;
        it.h = pos.h;
      }
      stashPosByIdx.set(realIdx, pos);
    });

    const placedItemsHtml = visibleEntries.map(({ it, realIdx }) => {
      const pos = stashPosByIdx.get(realIdx);
      const left = PAD + pos.gx * (CELL + GAP);
      const top = PAD + pos.gy * (CELL + GAP);
      const width = pos.w * CELL + (pos.w - 1) * GAP;
      const height = pos.h * CELL + (pos.h - 1) * GAP;
      const rMeta = resolveItemRarity(it);
      const isSel = selectedContainerRef.source === 'stash' && realIdx === selectedStashIdx;
      return `
        <div class="stash-grid-item zt-grid-item rarity-${rMeta.key} ${it.rotated ? 'is-rotated' : ''} ${isSel ? 'selected' : ''}" data-tier="${rMeta.key}" data-stash-select-idx="${realIdx}" data-gx="${pos.gx}" data-gy="${pos.gy}" style="left:${left}px;top:${top}px;width:${width}px;height:${height}px;">
          ${buildZeroTextCardInner(it, pos.w, pos.h, String(realIdx))}
        </div>
      `;
    }).join('');

    grid.dataset.cols = String(COLS);
    grid.dataset.rows = String(displayRows);
    grid.dataset.cell = String(CELL);
    grid.dataset.gap = String(GAP);
    grid.dataset.pad = String(PAD);
    grid.style.gridTemplateRows = `repeat(${displayRows}, ${CELL}px)`;
    bgCellsHtml = '';
    for (let i = 0; i < COLS * displayRows; i++) {
      const cx = i % COLS, cy = Math.floor(i / COLS);
      bgCellsHtml += `<div class="stash-bg-cell" data-gx="${cx}" data-gy="${cy}"></div>`;
    }
    grid.innerHTML = bgCellsHtml + placedItemsHtml;
    if (window.GameModels && GameModels.hydrateItemThumbs) {
      GameModels.hydrateItemThumbs(grid, wrap => {
        const i = parseInt(wrap.dataset.thumbKey, 10);
        return Number.isFinite(i) ? activeList[i] : null;
      });
    }

    // ==================== 2D SPATIAL BACKPACK GRID (Simultaneous Visibility + Free (x,y) Placement) ====================
    if (!Array.isArray(save.backpackItems)) save.backpackItems = [];
    if (GameStorage.settleBackpack) GameStorage.settleBackpack(save);
    const bagBox = document.getElementById('stash-backpack-box');
    const bagCapEl = document.getElementById('stash-backpack-cap');
    const bagDimsEl = document.getElementById('stash-backpack-dims');
    const bagAmmoBar = document.getElementById('stash-backpack-ammo-bar');
    const bagGridEl = document.getElementById('stash-backpack-grid');
    const bagAllBtn = document.getElementById('btn-bag-to-stash-all');
    const eqBagCfg = (save.equippedBackpack && GameData.BACKPACKS) ? GameData.BACKPACKS[save.equippedBackpack] : null;
    const bagCols = eqBagCfg ? eqBagCfg.cols : 2;
    const bagRows = eqBagCfg ? eqBagCfg.rows : 2;
    const maxBagCells = bagCols * bagRows;
    const usedBagCells = save.backpackItems.reduce((s, it) => s + Math.max(1, (it.w || 1) * (it.h || 1)), 0);
    if (bagBox) bagBox.classList.remove('hidden');
    if (bagCapEl) bagCapEl.textContent = `${usedBagCells}/${maxBagCells}`;
    if (bagDimsEl) bagDimsEl.textContent = `${bagCols}×${bagRows}`;

    if (bagAmmoBar) {
      const stockEntries = Object.values(GameData.AMMO_TIERS || {})
        .map(am => [am.id, GameStorage.countStashAmmo ? GameStorage.countStashAmmo(am.id, save) : 0])
        .filter(([, cnt]) => cnt > 0);
      bagAmmoBar.innerHTML = stockEntries.map(([aid, cnt]) => {
        const am = GameData.AMMO_TIERS[aid];
        const packAmt = Math.min(GameData.getAmmoStackMax(aid), cnt);
        const rKey = ['common', 'uncommon', 'rare', 'epic', 'gold'][Math.max(0, (am.lv || 1) - 1)] || 'common';
        const col = (ITEM_RARITY_META[rKey] || ITEM_RARITY_META.common).color;
        return `<button type="button" class="btn-outline zt-icon-pill" data-pack-ammo-id="${aid}" style="border-color:${col}88;color:${col};" aria-label="装入 L${am.lv} +${packAmt}">${uiIcon('ico-ammo')}L${am.lv}+${packAmt}</button>`;
      }).join('');
      bagAmmoBar.querySelectorAll('button[data-pack-ammo-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          const aid = btn.dataset.packAmmoId;
          const am = GameData.AMMO_TIERS && GameData.AMMO_TIERS[aid];
          if (!am) return;
          const curStock = GameStorage.countStashAmmo ? GameStorage.countStashAmmo(aid, save) : 0;
          if (curStock <= 0) return;
          const stack = GameData.makeAmmoStacks(aid, Math.min(GameData.getAmmoStackMax(aid), curStock), { fromStock: true })[0];
          const res = GameStorage.autoPlaceItemInBackpack ? GameStorage.autoPlaceItemInBackpack(stack) : { ok: false };
          if (!res.ok) {
            showUiToast(`背包已满（${bagCols}×${bagRows}）`, 'warn');
            return;
          }
          GameStorage.takeAmmoFromStash(aid, stack.ammoCount, save);
          if (!save.equippedAmmo) save.equippedAmmo = aid;
          GameStorage.save();
          GameAudio.uiClick();
          refreshLobby();
        });
      });
    }

    if (bagGridEl) {
      const bCellPx = isNarrowPhone ? 38 : (isLandscapePhone ? 30 : 40);
      bagGridEl.dataset.cols = String(bagCols);
      bagGridEl.dataset.rows = String(bagRows);
      bagGridEl.style.gridTemplateColumns = `repeat(${bagCols}, ${bCellPx}px)`;
      bagGridEl.style.gridTemplateRows = `repeat(${bagRows}, ${bCellPx}px)`;
      let cellsHtml = '';
      for (let i = 0; i < maxBagCells; i++) {
        const gx = i % bagCols, gy = Math.floor(i / bagCols);
        cellsHtml += `<i class="bag-cell rig-art-slot" data-gx="${gx}" data-gy="${gy}" style="grid-column:${gx + 1};grid-row:${gy + 1};"></i>`;
      }
      const itemsHtml = save.backpackItems.map((it, bIdx) => {
        const rMeta = resolveItemRarity(it);
        const w = Math.max(1, it.w || 1), h = Math.max(1, it.h || 1);
        const isSel = selectedContainerRef.source === 'backpack' && selectedContainerRef.index === bIdx;
        return `<div class="bag-item zt-grid-item rarity-${rMeta.key} ${it.rotated ? 'is-rotated' : ''} ${isSel ? 'selected' : ''}" data-tier="${rMeta.key}" data-bag-idx="${bIdx}" data-gx="${it.gx || 0}" data-gy="${it.gy || 0}" style="grid-column:${(it.gx || 0) + 1}/span ${w};grid-row:${(it.gy || 0) + 1}/span ${h};">
          ${buildZeroTextCardInner(it, w, h, 'bag_' + bIdx)}
        </div>`;
      }).join('');
      bagGridEl.innerHTML = cellsHtml + itemsHtml;
      if (window.GameModels && GameModels.hydrateItemThumbs) {
        GameModels.hydrateItemThumbs(bagGridEl, wrap => {
          const k = String(wrap.dataset.thumbKey || '');
          const i = k.startsWith('bag_') ? parseInt(k.slice(4), 10) : parseInt(k, 10);
          return Number.isFinite(i) ? save.backpackItems[i] : null;
        });
      }
      bagGridEl.querySelectorAll('.bag-item[data-bag-idx]').forEach(el => {
        const bIdx = parseInt(el.dataset.bagIdx, 10);
        bindZeroTextTooltip(el, () => save.backpackItems[bIdx]);
        attachRigPointerDragSource(el, () => ({ source: 'backpack', index: bIdx, item: GameStorage.get().backpackItems[bIdx] }));
        el.addEventListener('click', () => {
          selectedContainerRef = { source: 'backpack', index: bIdx };
          document.querySelectorAll('#tab-stash .zt-grid-item.selected').forEach(n => n.classList.remove('selected'));
          el.classList.add('selected');
          GameAudio.uiClick();
          renderStashSelectedBar();
        });
        el.addEventListener('dblclick', () => {
          const it = save.backpackItems[bIdx];
          if (it) openItem3DInspect(it);
        });
      });
    }

    if (bagAllBtn) {
      bagAllBtn.onclick = () => {
        if (!save.backpackItems.length) return;
        save.backpackItems.forEach(it => {
          const clean = { ...it };
          delete clean.gx; delete clean.gy;
          if (clean.gearType === 'ammo' && clean.gearId) {
            GameStorage.addAmmoToStash(clean.gearId, clean.ammoCount || clean.ammoAmt || 60, { equip: false });
          } else {
            save.stash.push(clean);
          }
        });
        save.backpackItems = [];
        selectedContainerRef = { source: 'stash', index: 0 };
        GameStorage.save();
        GameAudio.uiClick();
        refreshLobby();
      };
    }

    // ==================== ZERO-TEXT ICON ACTION BAR (#stash-selected-bar) ====================
    const selBarEl = document.getElementById('stash-selected-bar');
    function resolveSelectedRefItem() {
      const src = selectedContainerRef.source;
      const idx = selectedContainerRef.index;
      if (src === 'equip') return { source: 'equip', index: 0, list: [], item: equippedSlotItem(selectedContainerRef.slotType), slotType: selectedContainerRef.slotType };
      if (src === 'backpack' && save.backpackItems[idx]) return { source: 'backpack', index: idx, list: save.backpackItems, item: save.backpackItems[idx] };
      if (src === 'rig' && (save.rigItems || [])[idx]) return { source: 'rig', index: idx, list: save.rigItems, item: save.rigItems[idx] };
      if (activeList[selectedStashIdx]) return { source: 'stash', index: selectedStashIdx, list: activeList, item: activeList[selectedStashIdx] };
      return null;
    }

    function renderStashSelectedBar() {
      if (!selBarEl) return;
      const sel = resolveSelectedRefItem();
      paintSlotMatches(sel && sel.source === 'equip' ? sel.slotType : '');
      if (sel && sel.source === 'equip') { renderEquipSlotBar(selBarEl, sel); return; }
      if (!sel || !sel.item) {
        selBarEl.innerHTML = `<span class="zt-num-chip" style="opacity:0.55;">${uiIcon('ico-grid')} 0</span>`;
        return;
      }
      const { source, index, item: it } = sel;
      const rMeta = resolveItemRarity(it);
      const isGear = !!it.gearType && !isSoloView;
      const canRotate = (it.w || 1) !== (it.h || 1);
      const isLootCollectible = !isSoloView && source === 'stash' && !isGear && rMeta.key === 'red' && GameData.LOOT_ITEMS && GameData.LOOT_ITEMS.some(l => l.id === it.id && l.rarity === 'red');
      const thumbHtml = buildItemThumbHtml(it, Math.max(1, it.w || 1), Math.max(1, it.h || 1), 'sel_' + index);
      const info = buildZeroTextTooltipHtml(it);
      selBarEl.innerHTML = `
        <div class="ssb-info" style="gap:9px;min-width:0;">
          <div class="ssb-thumb zt-grid-item rarity-${rMeta.key} ${it.rotated ? 'is-rotated' : ''}" data-tier="${rMeta.key}" style="width:44px;height:44px;flex-shrink:0;">${thumbHtml}</div>
          <div class="ssb-text-col" style="display:flex;flex-direction:column;gap:3px;min-width:0;">
            <div class="ssb-name" style="color:${rMeta.color};">${escHtml(it.name || '未命名物品')}</div>
            <div class="ssb-meta" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${info.html}
            </div>
          </div>
        </div>
        <div class="ssb-actions df-ssb-actions" style="gap:5px;">
          <button class="btn-outline sm df-act-btn" data-zt-act="inspect" aria-label="3D">${uiIcon('ico-cube3d')} <span>检视</span></button>
          ${canRotate ? `<button class="btn-outline sm df-act-btn" data-zt-act="rotate" aria-label="Rotate">${uiIcon('ico-rotate')} <span>旋转</span></button>` : ''}
          ${isLootCollectible ? `<button class="btn-outline sm df-act-btn" data-zt-act="collect" style="border-color:rgba(255,59,78,0.75);color:#ff6b7d;" aria-label="Vault">${uiIcon('ico-vault')} <span>入藏</span></button>` : ''}
          ${isGear && source === 'stash' && it.gearType === 'weapon' ? `<button class="btn-outline sm df-act-btn" data-zt-act="mod" aria-label="Mod">${uiIcon('ico-wrench')} <span>改枪</span></button>` : ''}
          ${isGear && source === 'stash' && it.gearType === 'attachment' ? `<button class="btn-amber sm df-act-btn" data-zt-act="mount" aria-label="Mount">${uiIcon('ico-wrench')} <span>装枪</span></button>` : ''}
          ${isGear && source === 'stash' && it.gearType !== 'attachment' ? `<button class="btn-amber sm df-act-btn" data-zt-act="equip" aria-label="Equip">${uiIcon('ico-use')} <span>${it.gearType === 'ammo' ? '主弹' : '装备'}</span></button>` : ''}
          ${!isSoloView && source === 'stash' ? `<button class="btn-outline sm df-act-btn" data-zt-act="to-bag" aria-label="To Backpack">${uiIcon('ico-bag')} <span>进包</span></button>` : ''}
          ${!isSoloView && source !== 'stash' ? `<button class="btn-outline sm df-act-btn" data-zt-act="to-stash" aria-label="To Stash">${uiIcon('ico-stash-in')} <span>回仓</span></button>` : ''}
          <button class="btn-outline sm df-act-btn danger" data-zt-act="sell" ${it.bound ? 'disabled' : ''} aria-label="Recycle">${uiIcon('ico-trash')} <span>回收</span></button>
        </div>
      `;
      if (window.GameModels && GameModels.hydrateItemThumbs) {
        GameModels.hydrateItemThumbs(selBarEl, () => it);
      }
      selBarEl.querySelectorAll('button[data-zt-act]').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.dataset.ztAct;
          if (act === 'inspect') {
            openItem3DInspect(it);
          } else if (act === 'rotate') {
            const nw = Math.max(1, it.h || 1), nh = Math.max(1, it.w || 1);
            if (source === 'rig') {
              const probe = { ...it, w: nw, h: nh, rotated: !it.rotated };
              if (GameStorage.canPlaceInRigAt(probe, it.gx || 0, it.gy || 0, it)) {
                it.w = nw; it.h = nh; it.rotated = !it.rotated;
                GameStorage.save(); GameAudio.uiClick(); refreshLobby();
              } else showUiToast('⊘', 'warn');
            } else if (source === 'backpack') {
              const probe = { ...it, w: nw, h: nh, rotated: !it.rotated };
              if (GameStorage.canPlaceInBackpackAt(probe, it.gx || 0, it.gy || 0, it)) {
                it.w = nw; it.h = nh; it.rotated = !it.rotated;
                GameStorage.save(); GameAudio.uiClick(); refreshLobby();
              } else showUiToast('⊘', 'warn');
            } else {
              it.w = nw; it.h = nh; it.rotated = !it.rotated;
              GameStorage.save(); GameAudio.uiClick(); refreshLobby();
            }
          } else if (act === 'mod') {
            GameAudio.uiClick();
            openPartsModal(save.stash[index]);
          } else if (act === 'mount') {
            GameAudio.uiClick();
            openPartGunPicker(save.stash[index]);
          } else if (act === 'collect') {
            if (isSoloView || resolveItemRarity(it).key !== 'red') return;
            if (!save.lootCollection || typeof save.lootCollection !== 'object') save.lootCollection = {};
            if (!save.lootCollection[it.id]) save.lootCollection[it.id] = { count: 1, deposited: 0, firstAt: Date.now(), pinned: false };
            save.lootCollection[it.id].deposited = (save.lootCollection[it.id].deposited || 0) + 1;
            save.stash.splice(index, 1);
            GameStorage.save();
            GameAudio.lootReveal(it.rarity || 'gold');
            refreshLobby();
          } else if (act === 'equip') {
            if (!isSoloView && window.__equipPhysicalItemFromStash && window.__equipPhysicalItemFromStash(it.gearType, index)) {
              GameStorage.save(); GameAudio.uiClick(); refreshLobby();
            }
          } else if (act === 'to-bag') {
            if (isSoloView) return;
            const res = GameStorage.autoPlaceItemInBackpack ? GameStorage.autoPlaceItemInBackpack(it) : { ok: false };
            if (!res.ok) { showUiToast('⊘', 'warn'); return; }
            save.stash.splice(index, 1);
            selectedContainerRef = { source: 'backpack', index: save.backpackItems.length - 1 };
            GameStorage.save(); GameAudio.uiClick(); refreshLobby();
          } else if (act === 'to-stash') {
            const removed = source === 'rig'
              ? GameStorage.removeItemFromRig(it.uid || index)
              : GameStorage.removeItemFromBackpack(it.uid || index);
            if (removed) {
              if (removed.gearType === 'ammo' && removed.gearId) {
                GameStorage.addAmmoToStash(removed.gearId, removed.ammoCount || removed.ammoAmt || 60, { equip: false });
              } else {
                GameStorage.addItemToStash(removed);
              }
              selectedContainerRef = { source: 'stash', index: Math.max(0, save.stash.length - 1) };
              GameStorage.save(); GameAudio.uiClick(); refreshLobby();
            }
          } else if (act === 'sell') {
            if (isSoloView && source === 'stash') {
              // 以前这里只删不付钱
              const sold = save.soloStash.splice(index, 1)[0], pay = sold ? Math.max(100, Math.round((sold.value || 0) * 0.75)) : 0;
              if (sold) stripPartsBeforeSale(sold);
              save.credits = (save.credits || 0) + pay;
              selectedContainerRef = { source: 'stash', index: 0 };
              GameStorage.save(); GameAudio.uiClick(); refreshLobby();
              if (sold) showUiToast(`♻️ ${sold.name} 已回收 · +✦${pay.toLocaleString()} 断层币`, 'success');
              return;
            }
            const item = source === 'rig'
              ? GameStorage.removeItemFromRig(it.uid || index)
              : (source === 'backpack' ? GameStorage.removeItemFromBackpack(it.uid || index) : save.stash.splice(index, 1)[0]);
            if (item) {
              stripPartsBeforeSale(item);
              pruneOwnedIfGone(save, item);
              const val = Math.round((item.value || 0) * 0.75);
              if (source === 'backpack') {
                save.credits = (save.credits || 0) + Math.max(100, val);
              } else {
                GameStorage.addMail({
                  title: `♻️ 黑市回收回款：${item.name}`,
                  body: `您将【${item.name}】回收至黑市（75% 回收价），货款 ✦${val.toLocaleString()} 断层币已结算至邮箱！物品已永久回收。`,
                  credits: val,
                  from: '黑市回收商'
                });
              }
              selectedContainerRef = { source: 'stash', index: 0 };
              GameStorage.save(); GameAudio.uiClick(); refreshLobby();
            }
          }
        });
      });
    }
    _renderStashBar = renderStashSelectedBar;
    renderStashSelectedBar();

    grid.querySelectorAll('.stash-grid-item[data-stash-select-idx]').forEach(card => {
      const sIdx = parseInt(card.dataset.stashSelectIdx, 10);
      bindZeroTextTooltip(card, () => activeList[sIdx]);
      card.addEventListener('click', () => {
        if (isNaN(sIdx)) return;
        selectedStashIdx = sIdx;
        selectedContainerRef = { source: 'stash', index: sIdx };
        document.querySelectorAll('#tab-stash .zt-grid-item.selected').forEach(el => el.classList.remove('selected'));
        card.classList.add('selected');
        GameAudio.uiClick();
        renderStashSelectedBar();
      });
      const cardItem = activeList[sIdx];
      if (!isSoloView && cardItem) {
        if (GameStorage.ensureItemUid) GameStorage.ensureItemUid(cardItem, 'st_');
        card.classList.add('rig-draggable');
        attachRigPointerDragSource(card, () => {
          const curIdx = parseInt(card.dataset.stashSelectIdx, 10);
          return { source: 'stash', index: curIdx, item: GameStorage.get().stash[curIdx] };
        });
      }
      card.addEventListener('dblclick', () => {
        const idx = parseInt(card.dataset.stashSelectIdx, 10);
        const item = activeList[idx];
        if (!item) return;
        // 双击装备直接穿上，其它物品看 3D
        if (!isSoloView && GEAR_SLOTS[item.gearType] && window.__equipPhysicalItemFromStash(item.gearType, idx)) {
          GameStorage.save(); GameAudio.uiClick(); refreshLobby();
        } else openItem3DInspect(item);
      });
    });
  }

  function buildSupplyVisualSvg(spId) {
    if (spId === 'medkit') {
      return `<svg class="bm-supply-svg is-med" viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="11" width="34" height="28" rx="6" fill="rgba(24,255,168,0.14)" stroke="#18ffa8" stroke-width="2"/><path d="M18 11V8a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3" fill="none" stroke="#18ffa8" stroke-width="2"/><path d="M24 18v14M17 25h14" stroke="#18ffa8" stroke-width="3.2" stroke-linecap="round"/></svg>`;
    }
    if (spId === 'shield_cell') {
      return `<svg class="bm-supply-svg is-shield" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6 10 12v11c0 9 6 16 14 19 8-3 14-10 14-19V12L24 6Z" fill="rgba(0,240,255,0.14)" stroke="#00f0ff" stroke-width="2"/><path d="M25.5 15 18 26h6l-1.5 8 7.5-11h-6l1.5-8Z" fill="#00f0ff"/></svg>`;
    }
    if (spId === 'frag') {
      return `<svg class="bm-supply-svg is-frag" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="27" r="13" fill="rgba(255,51,85,0.16)" stroke="#ff3b5c" stroke-width="2"/><path d="M20 14h8v-4h-8zM28 11h5l3 4" fill="none" stroke="#ffd026" stroke-width="2" stroke-linecap="round"/><path d="M14 27h20M24 17v20" stroke="rgba(255,90,118,0.5)" stroke-width="1.5"/></svg>`;
    }
    if (spId === 'flash') {
      return `<svg class="bm-supply-svg is-flash" viewBox="0 0 48 48" aria-hidden="true"><rect x="16" y="13" width="16" height="26" rx="4" fill="rgba(255,208,38,0.14)" stroke="#ffd026" stroke-width="2"/><path d="M25 18 19 27h5l-1 7 6-9h-5l1-7Z" fill="#ffd026"/><path d="M20 13V9h8v4" fill="none" stroke="#ffd026" stroke-width="2"/></svg>`;
    }
    return `<svg class="bm-supply-svg is-smoke" viewBox="0 0 48 48" aria-hidden="true"><rect x="16" y="14" width="16" height="25" rx="4" fill="rgba(148,171,199,0.16)" stroke="#94abc7" stroke-width="2"/><path d="M16 22h16M16 30h16M21 14v-4h6v4" fill="none" stroke="#cbd5e1" stroke-width="2"/><circle cx="34" cy="11" r="3" fill="rgba(203,213,225,0.45)"/></svg>`;
  }

  function renderMarket() {
    const save = GameStorage.get();
    const list = document.getElementById('market-list');
    if (!list) return;

    const stash = Array.isArray(save.stash) ? save.stash : [];
    const tab = currentMarketTab || 'all';
    const q = marketSearchQuery || '';
    const rarityRank = { red: 6, gold: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
    const gearTypeLabel = {
      weapon: '武器', magazine: '弹匣', helmet: '头盔', armor: '护甲',
      backpack: '背包', rig: '胸挂', ammo: '弹药', attachment: '配件'
    };

    // Build full sellable inventory for accurate tab counts & KPI telemetry
    const allStashEntries = [];
    const addSellable = (list, solo) => list.forEach((it, idx) => {
      if (!it || it.bound) return;
      const gType = it.gearType || '';
      const isAmmo = gType === 'ammo';
      const isGear = ['weapon', 'magazine', 'helmet', 'armor', 'backpack', 'rig', 'attachment'].includes(gType);
      const isLoot = !gType;
      const sellPrice = Math.max(100, Math.round(it.value || 1000));
      const rMeta = resolveItemRarity(it);
      allStashEntries.push({ kind: 'stash', solo, idx, item: it, sellPrice, rMeta, gType, isAmmo, isGear, isLoot });
    });
    addSellable(stash, false);
    addSellable(Array.isArray(save.soloStash) ? save.soloStash : [], true);

    const allSupplyEntries = [];
    if (GameData.SUPPLIES) {
      Object.values(GameData.SUPPLIES).forEach(sp => {
        const count = (save.supplies && save.supplies[sp.id]) || 0;
        if (count <= 0) return;
        const unitSell = Math.max(200, Math.round((sp.price || 1000) * 0.75));
        const cleanName = String(sp.name || '').replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]+\s*/u, '');
        allSupplyEntries.push({ kind: 'supply', sp, cleanName, count, unitSell, totalSell: unitSell * count });
      });
    }

    const cntLoot = allStashEntries.filter(e => e.isLoot).length;
    const cntGear = allStashEntries.filter(e => e.isGear).length;
    const cntAmmo = allStashEntries.filter(e => e.isAmmo).length + allSupplyEntries.length;
    const cntAll = allStashEntries.length + allSupplyEntries.length;
    const grandVal = allStashEntries.reduce((s, e) => s + e.sellPrice, 0)
      + allSupplyEntries.reduce((s, e) => s + e.totalSell, 0);

    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setTxt('bm-cnt-all', String(cntAll));
    setTxt('bm-cnt-loot', String(cntLoot));
    setTxt('bm-cnt-gear', String(cntGear));
    setTxt('bm-cnt-ammo', String(cntAmmo));
    setTxt('bm-kpi-total-count', `${cntAll} 件`);
    setTxt('bm-kpi-total-val', `✦ ${grandVal.toLocaleString()}`);

    // Filter by active category & search query
    let sellEntries = allStashEntries.filter(e => {
      if (tab === 'loot' && !e.isLoot) return false;
      if (tab === 'gear' && !e.isGear) return false;
      if (tab === 'ammo' && !e.isAmmo) return false;
      if (q && !String(e.item.name || '').toLowerCase().includes(q)) return false;
      return true;
    });

    const supplyEntries = (tab === 'all' || tab === 'ammo')
      ? allSupplyEntries.filter(e => !q || e.cleanName.toLowerCase().includes(q))
      : [];

    // Sort stash entries
    if (marketSortMode === 'value_desc') {
      sellEntries.sort((a, b) => (b.sellPrice - a.sellPrice) || (rarityRank[b.rMeta.key] || 0) - (rarityRank[a.rMeta.key] || 0));
    } else if (marketSortMode === 'rarity_desc') {
      sellEntries.sort((a, b) => ((rarityRank[b.rMeta.key] || 0) - (rarityRank[a.rMeta.key] || 0)) || (b.sellPrice - a.sellPrice));
    }

    const shownCount = sellEntries.length + supplyEntries.length;
    const shownVal = sellEntries.reduce((s, e) => s + e.sellPrice, 0)
      + supplyEntries.reduce((s, e) => s + e.totalSell, 0);
    setTxt('bm-kpi-tab-summary', `当前列表 ${shownCount} 件 · 小计 ✦ ${shownVal.toLocaleString()}`);

    const thumbMap = {};
    let html = '';

    sellEntries.forEach(entry => {
      const it = entry.item;
      const rMeta = entry.rMeta;
      const thumbKey = `bm_${entry.solo ? 's' : ''}${entry.idx}`;
      thumbMap[thumbKey] = it;
      const catTag = gearTypeLabel[entry.gType] || (rMeta.key === 'red' ? '大红收藏' : (rMeta.key === 'gold' ? '大金物资' : '战利品'));
      const metaChips = [`<span class="bm-meta-chip">${catTag}</span>`];
      if (entry.solo) metaChips.push('<span class="bm-meta-chip" style="color:#7df9ff;border-color:rgba(44,244,255,.5);">单人仓</span>');
      if (entry.gType === 'ammo' && it.count) {
        metaChips.push(`<span class="bm-meta-chip is-qty">×${it.count} 发</span>`);
      } else if (entry.gType === 'magazine' && typeof it.loaded === 'number') {
        metaChips.push(`<span class="bm-meta-chip is-qty">${it.loaded}/${it.capacity || it.loaded} 发</span>`);
      } else {
        metaChips.push(`<span class="bm-meta-chip">${it.w || 1}×${it.h || 1}</span>`);
      }
      const isWideVisual = entry.gType === 'weapon' || (it.w || 1) >= 3;
      html += `
        <article class="market-card bm-card rarity-${rMeta.key}" style="--bm-rarity:${rMeta.color};">
          <div class="bm-card-top">
            <div class="bm-card-visual${isWideVisual ? ' is-wide' : ''}" data-bm-inspect-idx="${entry.idx}"${entry.solo ? ' data-solo="1"' : ''} title="点击 3D 检视">
              ${buildItemThumbHtml(it, it.w || 1, it.h || 1, thumbKey)}
              <span class="bm-inspect-badge" aria-hidden="true"><svg class="ui-ico"><use href="#ico-cube3d"/></svg></span>
            </div>
            <div class="bm-card-info">
              <div class="bm-card-head">
                ${rarityTagHtml(rMeta, true)}
                <h4 class="bm-card-name" title="${escHtml(it.name || '')}">${escHtml(it.name || '')}</h4>
              </div>
              <div class="bm-card-meta">${metaChips.join('')}</div>
            </div>
          </div>
          <div class="price-row bm-card-foot">
            <div class="bm-price-stack">
              <span class="bm-price-label">即时回款</span>
              <span class="price bm-price">+✦${entry.sellPrice.toLocaleString()}</span>
            </div>
            <button class="btn-buy bm-sell-btn" type="button" data-sell-stash-idx="${entry.idx}"${entry.solo ? ' data-solo="1"' : ''}>出售</button>
          </div>
        </article>`;
    });

    supplyEntries.forEach(entry => {
      const sp = entry.sp;
      html += `
        <article class="market-card bm-card rarity-supply" style="--bm-rarity:#18ffa8;">
          <div class="bm-card-top">
            <div class="bm-card-visual is-supply">
              ${buildSupplyVisualSvg(sp.id)}
            </div>
            <div class="bm-card-info">
              <div class="bm-card-head">
                <span class="rarity-tag" style="color:#18ffa8;border-color:rgba(24,255,168,0.5);background:rgba(24,255,168,0.12);">补给</span>
                <h4 class="bm-card-name" title="${escHtml(entry.cleanName)}">${escHtml(entry.cleanName)}</h4>
              </div>
              <div class="bm-card-meta">
                <span class="bm-meta-chip">战术医疗</span>
                <span class="bm-meta-chip is-qty">库存 ×${entry.count}</span>
              </div>
            </div>
          </div>
          <div class="price-row bm-card-foot">
            <div class="bm-price-stack">
              <span class="bm-price-label">单件 75% 回收</span>
              <span class="price bm-price">+✦${entry.unitSell.toLocaleString()}</span>
            </div>
            <div class="bm-btn-group">
              <button class="btn-buy bm-sell-btn" type="button" data-sell-supply-id="${sp.id}" data-sell-price="${entry.unitSell}">卖 ×1</button>
              ${entry.count > 1 ? `<button class="bm-sell-all-sp" type="button" data-sell-supply-all="${sp.id}" data-sell-price="${entry.unitSell}" title="全部出售 (+✦${entry.totalSell.toLocaleString()})">全卖</button>` : ''}
            </div>
          </div>
        </article>`;
    });

    if (!html) {
      html = `
        <div class="bm-empty">
          <div class="bm-empty-ico"><svg class="ui-ico" aria-hidden="true"><use href="#ico-crate"/></svg></div>
          <h4>${q ? '未找到匹配的可售物品' : '当前分类暂无可售物品'}</h4>
          <p>${q ? '请尝试更换筛选关键词，或切回「全部可卖」分类。' : '撤离带回的战利品、大红收藏与闲置装备会显示在这里（多人仓和单人仓都算），也可前往 24H 交易行实时挂单交易。'}</p>
          <button class="btn-amber" id="btn-mk-empty-goto-ex" type="button">前往 24H 交易行</button>
        </div>`;
    }

    list.innerHTML = html;

    if (list.offsetParent && window.GameModels && GameModels.hydrateItemThumbs) {
      GameModels.hydrateItemThumbs(list, wrap => thumbMap[wrap.dataset.thumbKey] || null);
    }

    const gotoEx = document.getElementById('btn-mk-empty-goto-ex');
    if (gotoEx) {
      gotoEx.addEventListener('click', () => {
        GameAudio.uiClick();
        const exTab = document.querySelector('.nav-btn[data-tab="exchange"]');
        if (exTab) exTab.click();
      });
    }

    list.querySelectorAll('[data-bm-inspect-idx]').forEach(box => {
      box.addEventListener('click', () => {
        const idx = parseInt(box.dataset.bmInspectIdx, 10);
        const s = GameStorage.get();
        const item = (s[box.dataset.solo ? 'soloStash' : 'stash'] || [])[idx];
        if (item && typeof openItem3DInspect === 'function') {
          GameAudio.uiClick();
          openItem3DInspect(item);
        }
      });
    });

    list.querySelectorAll('button[data-sell-stash-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.sellStashIdx, 10);
        const s = GameStorage.get();
        const from = s[btn.dataset.solo ? 'soloStash' : 'stash'] || [], item = from[idx];
        if (!item) return;
        const payout = Math.max(100, Math.round(item.value || 1000));
        from.splice(idx, 1);
        stripPartsBeforeSale(item);
        s.credits = (s.credits || 0) + payout;
        GameStorage.save();
        if (window.GameAudio && GameAudio.uiClick) GameAudio.uiClick();
        refreshLobby();
      });
    });

    list.querySelectorAll('button[data-sell-supply-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const spId = btn.dataset.sellSupplyId;
        const unitSell = parseInt(btn.dataset.sellPrice, 10) || 500;
        const s = GameStorage.get();
        if (!s.supplies || (s.supplies[spId] || 0) <= 0) return;
        s.supplies[spId] -= 1;
        s.credits = (s.credits || 0) + unitSell;
        GameStorage.save();
        if (window.GameAudio && GameAudio.uiClick) GameAudio.uiClick();
        refreshLobby();
      });
    });

    list.querySelectorAll('button[data-sell-supply-all]').forEach(btn => {
      btn.addEventListener('click', () => {
        const spId = btn.dataset.sellSupplyAll;
        const unitSell = parseInt(btn.dataset.sellPrice, 10) || 500;
        const s = GameStorage.get();
        const cnt = (s.supplies && s.supplies[spId]) || 0;
        if (cnt <= 0) return;
        s.supplies[spId] = 0;
        s.credits = (s.credits || 0) + unitSell * cnt;
        GameStorage.save();
        if (window.GameAudio && GameAudio.uiClick) GameAudio.uiClick();
        refreshLobby();
      });
    });
  }

  const RENAME_CARD_DIAMONDS = 15; // 约 ¥1.5

  function openRenameModal() {
    const modal = document.getElementById('rename-modal');
    const stEl = document.getElementById('rename-status-text');
    const inp = document.getElementById('rename-new-input');
    const confirmBtn = document.getElementById('btn-confirm-rename');
    if (!modal) return;
    const save = GameStorage.get();
    const cards = save.renameCards || 0;
    if (stEl) {
      stEl.innerHTML = cards > 0
        ? `当前拥有改名卡：<b style="color:var(--green)">${cards} 张</b>（本次将消耗 1 张）`
        : `当前拥有改名卡：<b>0 张</b> · 可直接支付 <b style="color:var(--cyan)">💎 ${RENAME_CARD_DIAMONDS} 点券 (约¥1.5)</b> 购买并立即改名`;
    }
    if (confirmBtn) {
      confirmBtn.textContent = cards > 0 ? '🏷️ 消耗 1 张改名卡修改' : `💎 支付 ${RENAME_CARD_DIAMONDS} 点券立即改名`;
    }
    if (inp) {
      inp.value = save.nickname || '';
      setTimeout(() => inp.focus(), 50);
    }
    modal.classList.remove('hidden');
  }

  function initRenameModal() {
    const cancelBtn = document.getElementById('btn-cancel-rename');
    const confirmBtn = document.getElementById('btn-confirm-rename');
    const modal = document.getElementById('rename-modal');
    const inp = document.getElementById('rename-new-input');

    if (cancelBtn) cancelBtn.addEventListener('click', () => modal.classList.add('hidden'));
    if (confirmBtn) {
      confirmBtn.addEventListener('click', async () => {
        const newName = (inp ? inp.value : '').trim().slice(0, 14);
        if (!newName) return alert('请输入有效的新昵称（1~14个字符）！');
        if (window.GameData && GameData.isBlockedNickname && GameData.isBlockedNickname(newName)) {
          return alert('⚠️ ' + ((GameData.getNicknameBlockReason && GameData.getNicknameBlockReason(newName)) || '该昵称包含系统屏蔽词，请更换其他昵称！'));
        }
        const save = GameStorage.get();
        if (newName === save.nickname) return alert('新昵称与当前昵称相同，无需修改！');

        const useRenameCard = (save.renameCards || 0) > 0;
        if (!useRenameCard) {
          if ((save.diamonds || 0) < RENAME_CARD_DIAMONDS) {
            return alert(`你当前没有改名卡，且蚀晶点券不足（需要 💎 ${RENAME_CARD_DIAMONDS} 点券，约¥1.5）。\n可前往「💳 充值与手册」领取测试点券！`);
          }
          const ok = await showUiConfirm(`你当前没有改名卡，是否花费 💎 ${RENAME_CARD_DIAMONDS} 蚀晶点券（约 ¥1.5）购买并立即改名为「${newName}」？`, { title: '购买改名卡并改名', confirmText: '确认购买' });
          if (!ok || save !== GameStorage.get() || (save.diamonds || 0) < RENAME_CARD_DIAMONDS) return;
        }

        // Strictly check server-wide nickname uniqueness before charging rename card / diamonds!
        if (window.GameAuth && GameAuth.getToken && GameAuth.getToken()) {
          try {
            const data = await GameAuth.mutateCloudSave('/api/rename', {
              nickname: newName, payment: useRenameCard ? 'card' : 'diamonds'
            });
            if (!data.ok) {
              return alert('⚠️ ' + (data.message || '该昵称已被其他玩家使用，全服昵称不可重复！'));
            }
          } catch {
            return alert('⚠️ 无法连接服务器校验昵称唯一性，请稍后重试。');
          }
        }

        if (useRenameCard) {
          save.renameCards -= 1;
        } else {
          save.diamonds -= RENAME_CARD_DIAMONDS;
        }

        save.nickname = newName;
        GameStorage.save();
        const nickEl = document.getElementById('mp-nickname');
        if (nickEl) nickEl.value = newName;
        if (window.GameAuth && GameAuth.updateAccountPill) GameAuth.updateAccountPill();
        if (modal) modal.classList.add('hidden');
        GameAudio.lootReveal('gold');
        refreshLobby();
        alert(`🎉 改名成功！你的新特工昵称已更新为：${newName}`);
      });
    }
  }

  async function buyItem(type, id) {
    const save = GameStorage.get();
    if (type === 'rename_card') {
      if ((save.diamonds || 0) < RENAME_CARD_DIAMONDS) {
        return alert(`蚀晶点券不足！特工改名卡需 💎 ${RENAME_CARD_DIAMONDS} 点券（约¥1.5），可前往「💳 充值与手册」领取。`);
      }
      save.diamonds -= RENAME_CARD_DIAMONDS;
      save.renameCards = (save.renameCards || 0) + 1;
      GameStorage.save();
      GameAudio.lootReveal('gold');
      refreshLobby();
      alert(`✅ 购买成功！已获得 🏷️ 特工改名卡 ×1（当前库存：${save.renameCards} 张）`);
      return;
    }
    if (type === 'weapon') {
      const w = GameData.WEAPONS[id];
      const sz = GameStorage.getItemGridSize('weapon', id);
      if (save.credits < w.price) return alert('断层币不足！去断层突袭赚取资金吧。');
      if (!GameStorage.canFitInStash(sz.w, sz.h)) return alert(`⚠️ 仓库空间不足！该武器占 ${sz.w}×${sz.h} (${sz.w * sz.h} 格)，请先清理仓库！`);
      if (!(await showUiConfirm(`确认花费 ✦${w.price.toLocaleString()} 断层币购买【${w.name}】存入断层突袭仓库？`, { title: '黑市购买确认', confirmText: '确认购买' }))) return;
      save.credits -= w.price;
      GameStorage.addItemToStash({
        id: 'gear_' + id, name: w.name, icon: '🔫', w: sz.w, h: sz.h,
        value: Math.round(w.price * 0.65), rarity: w.price >= 20000 ? 'gold' : (w.price >= 10000 ? 'purple' : 'rare'),
        gearType: 'weapon', gearId: id, mods: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' }, firVerified: true
      });
    } else if (type === 'helmet') {
      const h = GameData.HELMETS[id];
      const sz = GameStorage.getItemGridSize('helmet', id);
      if (save.credits < h.price) return alert('断层币不足！');
      if (!GameStorage.canFitInStash(sz.w, sz.h)) return alert(`⚠️ 仓库空间不足！该头盔占 ${sz.w}×${sz.h} 格，请先清理仓库！`);
      if (!(await showUiConfirm(`确认花费 ✦${h.price.toLocaleString()} 断层币购买【${h.name}】存入断层突袭仓库？`, { title: '黑市购买确认', confirmText: '确认购买' }))) return;
      save.credits -= h.price;
      const rByLv = ['common', 'uncommon', 'rare', 'epic', 'gold', 'red'];
      GameStorage.addItemToStash({
        id: 'gear_' + id, name: h.name, icon: '⛑️', w: sz.w, h: sz.h,
        value: Math.round(h.price * 0.65), rarity: rByLv[Math.min(5, h.lv)],
        gearType: 'helmet', gearId: id, firVerified: true
      });
    } else if (type === 'armor') {
      const a = GameData.ARMORS[id];
      const sz = GameStorage.getItemGridSize('armor', id);
      if (save.credits < a.price) return alert('断层币不足！');
      if (!GameStorage.canFitInStash(sz.w, sz.h)) return alert(`⚠️ 仓库空间不足！该护甲占 ${sz.w}×${sz.h} 格，请先清理仓库！`);
      if (!(await showUiConfirm(`确认花费 ✦${a.price.toLocaleString()} 断层币购买【${a.name}】存入断层突袭仓库？`, { title: '黑市购买确认', confirmText: '确认购买' }))) return;
      save.credits -= a.price;
      const rByLv = ['common', 'uncommon', 'rare', 'epic', 'gold', 'red'];
      GameStorage.addItemToStash({
        id: 'gear_' + id, name: a.name, icon: '🛡️', w: sz.w, h: sz.h,
        value: Math.round(a.price * 0.65), rarity: rByLv[Math.min(5, a.lv)],
        gearType: 'armor', gearId: id, firVerified: true
      });
    } else if (type === 'backpack') {
      const b = GameData.BACKPACKS[id];
      const sz = GameStorage.getItemGridSize('backpack', id);
      if (save.credits < b.price) return alert('断层币不足！');
      if (!GameStorage.canFitInStash(sz.w, sz.h)) return alert(`⚠️ 仓库空间不足！该背包占 ${sz.w}×${sz.h} 格，请先清理仓库！`);
      if (!(await showUiConfirm(`确认花费 ✦${b.price.toLocaleString()} 断层币购买【${b.name}】存入断层突袭仓库？`, { title: '黑市购买确认', confirmText: '确认购买' }))) return;
      save.credits -= b.price;
      const rByLv = ['common', 'uncommon', 'rare', 'epic', 'gold', 'red'];
      GameStorage.addItemToStash({
        id: 'gear_' + id, name: b.name, icon: '🎒', w: sz.w, h: sz.h,
        value: Math.round(b.price * 0.65), rarity: rByLv[Math.min(5, b.lv || 1)],
        gearType: 'backpack', gearId: id, firVerified: true
      });
    } else if (type === 'ammo') {
      const am = GameData.AMMO_TIERS[id];
      if (!am) return;
      if (save.credits < am.price) return alert('断层币不足，无法购买该等级弹药！');
      if (!GameStorage.canFitInStash(1, 1)) return alert('⚠️ 仓库空间不足（弹药箱占 1×1 格），请先扩容或清理仓库！');
      save.credits -= am.price;
      const res = GameStorage.addAmmoToStash(id, am.packSize, { forceEquip: true });
      showUiToast(`✅ 已购入【${am.name}】+${am.packSize} 发并存入仓库（共 ${res.total} 发）`, 'success');
    } else if (type === 'supply') {
      const sp = GameData.SUPPLIES[id];
      if (save.credits < sp.price) return alert('信用点不足！');
      save.credits -= sp.price;
      save.supplies[id] = (save.supplies[id] || 0) + 1;
    }
    GameStorage.save();
    GameAudio.lootReveal('gold');
    refreshLobby();
  }

  // ==================== 3D GUNSMITH & 5-TIER SKINS WORKSHOP ====================
  let currentGunsmithCat = 'all';
  function renderSkinsTabMeta() {
    const sel = document.getElementById('skin-weapon-select');
    const catBar = document.getElementById('gunsmith-cat-bar');
    if (catBar && GameData.WEAPON_CATEGORIES) {
      const allW = Object.values(GameData.WEAPONS || {});
      catBar.innerHTML = `<button class="gcat-pill ${currentGunsmithCat === 'all' ? 'active' : ''}" data-gcat="all">全部 (${allW.length})</button>` +
        GameData.WEAPON_CATEGORIES.map(c => {
          const cnt = allW.filter(w => w.type === c.id).length;
          return `<button class="gcat-pill ${currentGunsmithCat === c.id ? 'active' : ''}" data-gcat="${c.id}" style="--cat-col:${c.color};">${c.name} (${cnt})</button>`;
        }).join('');
      catBar.querySelectorAll('button[data-gcat]').forEach(btn => {
        btn.onclick = () => {
          GameAudio.uiClick();
          currentGunsmithCat = btn.dataset.gcat || 'all';
          if (currentGunsmithCat !== 'all') {
            const firstMatch = allW.find(w => w.type === currentGunsmithCat);
            if (firstMatch && (!GameData.WEAPONS[skinWeaponId] || GameData.WEAPONS[skinWeaponId].type !== currentGunsmithCat)) {
              skinWeaponId = firstMatch.id;
            }
          }
          renderSkinsTabMeta();
          updateSkinPreviewModel();
        };
      });
    }
    if (!GameData.WEAPONS[skinWeaponId]) skinWeaponId = 'ak47';
    if (sel) {
      sel.innerHTML = GameData.buildWeaponOptgroupsHtml
        ? GameData.buildWeaponOptgroupsHtml(skinWeaponId, currentGunsmithCat)
        : Object.values(GameData.WEAPONS).map(w => `<option value="${w.id}">${w.name}</option>`).join('');
      sel.value = skinWeaponId;
    }
    renderGunsmithMods();
    renderSkinsGrid();
    renderKnivesGrid();
    renderOpSkinsGrid();
  }

  function renderOpSkinsGrid() {
    const grid = document.getElementById('opskins-grid');
    if (!grid || !GameData.OPERATOR_SKINS) return;
    const save = GameStorage.get();
    const curOpId = save.equippedOperator || 'phantom';
    const curOp = GameData.OPERATORS[curOpId] || GameData.OPERATORS.phantom;
    const curSk = (save.operatorSkinsByWalker && save.operatorSkinsByWalker[curOpId]) || save.equippedOperatorSkin || 'op_default';

    const walkerSwitcherHtml = `
      <div style="grid-column:1/-1;display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;align-items:center;">
        <span style="font-size:12px;color:var(--muted);">切换行者形态：</span>
        ${Object.values(GameData.OPERATORS).map(op => `
          <button class="subtab-btn ${op.id === curOpId ? 'active' : ''}" data-pick-walker="${op.id}" style="padding:4px 10px;font-size:12px;">
            ${op.icon} ${op.name}
          </button>
        `).join('')}
      </div>
      <div style="grid-column:1/-1;font-size:11.5px;color:var(--cyan);margin-bottom:4px;">
        当前【${curOp.icon} ${curOp.name}】拥有独立 3D 形态与专属双皮肤：🟡 黄色皮肤由赛季手册免费/进阶解锁 · 🔴 红色典藏皮肤商店直购
      </div>
    `;

    const list = Object.values(GameData.OPERATOR_SKINS).filter(sk => sk.walkerId === 'all' || sk.walkerId === curOpId);
    const activePrevSk = (previewOpSkinId && list.some(x => x.id === previewOpSkinId)) ? previewOpSkinId : curSk;
    grid.innerHTML = walkerSwitcherHtml +
      list.map(sk => {
        const owned = (save.ownedOperatorSkins || ['op_default']).includes(sk.id);
        const isEq = curSk === sk.id;
        const isPrev = activePrevSk === sk.id;
        const tInfo = GameData.SKIN_TIERS[sk.tier] || GameData.SKIN_TIERS.green;
        const modelTag = sk.modelFile ? `<span style="margin-left:5px;font-size:10px;padding:1px 5px;border-radius:4px;color:#ffe066;background:rgba(255,208,56,0.16);border:1px solid rgba(255,208,56,0.5);">独立建模</span>` : '';
        const priceLabel = owned
          ? (isEq ? '已穿戴' : '已解锁')
          : (sk.battlePassOnly ? `📖 手册 Lv.${sk.bpLv}` : ('◈ ' + sk.diamondPrice));
        const btnLabel = isEq
          ? '使用中'
          : (owned ? '穿戴' : (sk.battlePassOnly ? '去手册解锁' : '购买'));
        return `
          <div class="skin-card ${tInfo.css} ${isEq ? 'equipped' : ''} ${isPrev ? 'previewing' : ''}" data-preview-opskin="${sk.id}" style="cursor:pointer;${isPrev && !isEq ? 'box-shadow:0 0 0 1.5px rgba(255,208,56,0.75);' : ''}">
            <div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px;">
              <span class="skin-tier-badge" style="color:${tInfo.color};background:${tInfo.color}22;border:1px solid ${tInfo.color}66;">${tInfo.name}</span>${modelTag}
            </div>
            <div class="skin-swatch" style="background:${sk.swatch}"></div>
            <div style="font-weight:800;font-size:13.5px;">${sk.name}</div>
            <div style="font-size:10.5px;color:var(--muted);">${sk.desc}</div>
            <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;">
              <span style="color:${sk.battlePassOnly && !owned ? 'var(--amber)' : '#ff5ca8'};font-size:12px;font-weight:800;">
                ${priceLabel}
              </span>
              <button class="btn-buy ${isEq ? 'owned' : ''}" data-opskin-action="${sk.id}">
                ${btnLabel}
              </button>
            </div>
          </div>
        `;
      }).join('');

    grid.querySelectorAll('button[data-pick-walker]').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        const wid = btn.dataset.pickWalker;
        save.equippedOperator = wid;
        if (!save.operatorSkinsByWalker) save.operatorSkinsByWalker = {};
        save.equippedOperatorSkin = save.operatorSkinsByWalker[wid] || 'op_default';
        previewOpSkinId = null;
        GameStorage.save();
        updateSkinPreviewModel();
        refreshLobby();
      });
    });

    grid.querySelectorAll('.skin-card[data-preview-opskin]').forEach(card => {
      card.addEventListener('click', () => {
        const oid = card.dataset.previewOpskin;
        if (!oid) return;
        previewOpSkinId = oid;
        window.GameGLB?.ensureOperatorSkinLoaded?.(oid);
        GameAudio.uiClick();
        updateSkinPreviewModel();
        renderOpSkinsGrid();
        syncActive3DStageBadges();
      });
    });

    grid.querySelectorAll('button[data-opskin-action]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const oid = btn.dataset.opskinAction;
        const sk = GameData.OPERATOR_SKINS[oid];
        if (!save.ownedOperatorSkins.includes(oid)) {
          if (sk.battlePassOnly) {
            GameAudio.uiClick();
            const bpNav = document.querySelector('.nav-btn[data-tab="topup"]');
            if (bpNav) bpNav.click();
            return;
          }
          if ((save.diamonds || 0) < sk.diamondPrice) return alert('◈ 蚀晶不足！请先去「💳 充值与手册」领取。');
          save.diamonds -= sk.diamondPrice;
          save.ownedOperatorSkins.push(oid);
          GameAudio.lootReveal('red');
        } else {
          GameAudio.uiClick();
        }
        save.equippedOperatorSkin = oid;
        if (!save.operatorSkinsByWalker) save.operatorSkinsByWalker = {};
        save.operatorSkinsByWalker[curOpId] = oid;
        previewOpSkinId = oid;
        window.GameGLB?.ensureOperatorSkinLoaded?.(oid);
        GameStorage.save();
        updateSkinPreviewModel();
        refreshLobby();
      });
    });
  }

  // ==================== PER-MODE INDEPENDENT RANKED CARDS & LEADERBOARD ====================
  function buildModeRankCardHTML(modeKey, save, compact) {
    const rMap = allRanks(save);
    const msAll = (save.stats && save.stats.modeStats) || {};
    const rp = rMap[modeKey] != null ? rMap[modeKey] : 100;
    const info = GameData.getRankInfo ? GameData.getRankInfo(rp) : { cur: { icon: '✦', name: '微尘行者', minRp: 0, color: '#2cf4ff' }, next: { name: '星辉斥候', minRp: 300 }, rp };
    const cur = info.cur;
    const next = info.next;
    const pct = next ? Math.max(0, Math.min(100, Math.round(((rp - cur.minRp) / Math.max(1, next.minRp - cur.minRp)) * 100))) : 100;
    const nextTxt = next ? `距 ${next.icon || ''} ${next.name} 还差 ${Math.max(0, next.minRp - rp)} 分` : '已达最高段位！';

    const meta = {
      extraction: {
        title: '断层突袭排位',
        accent: '#e8a838',
        ms: msAll.extraction || { kills: save.stats.kills || 0, extractions: save.stats.extractions || 0, matches: save.stats.raids || 0 },
        statHtml: (m) => `
          <span>撤离 <b>${m.extractions || 0}</b></span>
          <span>击杀 <b>${m.kills || 0}</b></span>
          <span>场次 <b>${m.matches || 0}</b></span>`
      },
      arena: {
        title: '4v4 演武排位',
        accent: '#38bdf8',
        ms: msAll.arena || { kills: 0, wins: save.stats.arenaWins || 0, matches: save.stats.arenaWins || 0 },
        statHtml: (m) => `
          <span>击杀 <b>${m.kills || 0}</b></span>
          <span>胜场 <b>${m.wins || 0}</b></span>
          <span>场次 <b>${m.matches || 0}</b></span>`
      },
      bomb: {
        title: '5v5 爆破排位',
        accent: '#e8a838',
        ms: msAll.bomb || { kills: 0, wins: 0, matches: 0 },
        statHtml: (m) => `
          <span>击杀 <b>${m.kills || 0}</b></span>
          <span>胜场 <b>${m.wins || 0}</b></span>
          <span>场次 <b>${m.matches || 0}</b></span>`
      },
      br: {
        title: '星蚀猎场排位',
        accent: '#f59e0b',
        ms: msAll.br || { kills: 0, wins: 0, matches: 0 },
        statHtml: (m) => `
          <span>击杀 <b>${m.kills || 0}</b></span>
          <span>夺冠 <b>${m.wins || 0}</b></span>
          <span>场次 <b>${m.matches || 0}</b></span>`
      }
    }[modeKey];
    if (!meta) return '';
    const rankedOn = save.rankedEnabled !== false;
    return `
      <div class="stitch-rank-card" style="background:#0d0e12;border:1px solid rgba(255,255,255,0.08);border-radius:4px;padding:${compact ? '7px 10px' : '11px 13px'};">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:11.5px;font-weight:800;color:#f1f5f9;">${rkNameFallback(cur)}</span>
            <span style="font-size:10px;font-family:'JetBrains Mono',monospace;color:#71717a;">${meta.title}</span>
          </div>
          <span style="font-size:12px;font-family:'JetBrains Mono',monospace;font-weight:700;color:#e8a838;">${rp} RP</span>
        </div>
        <div style="margin:5px 0 4px;height:3px;background:rgba(255,255,255,0.08);border-radius:2px;overflow:hidden;">
          <div style="height:100%;width:${pct}%;background:#e8a838;transition:width .3s;"></div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10px;color:#94a3b8;font-family:'JetBrains Mono',monospace;white-space:nowrap;overflow:hidden;">
          <div style="display:flex;gap:8px;flex-shrink:0;">${meta.statHtml(meta.ms)}</div>
          <span style="color:${rankedOn ? '#e8a838' : '#71717a'};">${rankedOn ? '● 排位' : '○ 娱乐'}</span>
        </div>
      </div>`;
    function rkNameFallback(r) { return `${r.name}`; }
  }

  function renderAllModeRankCards() {
    const save = GameStorage.get();
    const rMap = allRanks(save);
    ['extraction', 'arena', 'bomb', 'br'].forEach(mk => {
      const rp = rMap[mk] != null ? rMap[mk] : 100;
      const rk = GameData.getRankInfo ? GameData.getRankInfo(rp).cur : { icon: '✦', name: '微尘行者', color: '#2cf4ff' };
      const pill = document.getElementById('mz-rank-' + mk);
      if (pill) {
        pill.textContent = `${rk.icon} ${rk.name} · ${rp} 分`;
        pill.style.color = rk.color;
      }
      const card = document.getElementById('rank-card-' + mk);
      if (card) card.innerHTML = buildModeRankCardHTML(mk, save, true);
    });
    const ov = document.getElementById('my-ranks-overview');
    if (ov) {
      ov.innerHTML = ['extraction', 'arena', 'bomb', 'br'].map(mk => buildModeRankCardHTML(mk, save, false)).join('');
    }
  }

  let currentLbTab = 'extraction';
  let cachedLbData = null;

  function initLeaderboardUI() {
    document.querySelectorAll('#lb-subtabs .subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        document.querySelectorAll('#lb-subtabs .subtab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentLbTab = btn.dataset.lb;
        renderLeaderboardTable();
      });
    });
    const refBtn = document.getElementById('btn-lb-refresh');
    if (refBtn) refBtn.addEventListener('click', () => { GameAudio.uiClick(); fetchAndRenderLeaderboard(); });
  }

  async function fetchAndRenderLeaderboard() {
    renderAllModeRankCards();
    const wrap = document.getElementById('lb-table-wrap');
    if (wrap) wrap.innerHTML = `<div style="color:var(--muted);padding:20px;text-align:center;">正在拉取全服最新排位榜单…</div>`;
    const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
    try {
      const resp = await fetch(base + '/api/leaderboard');
      const data = await resp.json();
      GameData.sanitizePayload(data);
      if (resp.ok && data.ok) cachedLbData = data;
    } catch { }
    renderLeaderboardTable();
  }

  function renderLeaderboardTable() {
    renderAllModeRankCards();
    const wrap = document.getElementById('lb-table-wrap');
    const podiumWrap = document.getElementById('lb-podium-wrap');
    const myBar = document.getElementById('lb-my-rank-bar');
    if (!wrap) return;
    const save = GameStorage.get();
    if (currentLbTab === 'weapons') {
      const wList = Object.values(GameData.WEAPONS || {});
      const selW = (window.__lbWeaponFilter && GameData.WEAPONS[window.__lbWeaponFilter]) ? window.__lbWeaponFilter : (wList[0] ? wList[0].id : 'ak47');
      window.__lbWeaponFilter = selW;
      const curGun = GameData.WEAPONS[selW] || wList[0];
      const myNickW = save.nickname || '行者';
      const myUid = (window.GameAuth && GameAuth.getUid && GameAuth.getUid()) || 0;

      // 100% REAL PLAYERS ONLY (Zero fake NPC holders! Each gun has its own dedicated board!)
      const serverBoard = (cachedLbData && cachedLbData.weaponBoards && Array.isArray(cachedLbData.weaponBoards[selW]))
        ? cachedLbData.weaponBoards[selW]
        : [];
      const entries = [];
      const seenKeys = new Set();

      serverBoard.forEach(r => {
        const isMe = (myUid && Number(r.uid) === Number(myUid)) || (!myUid && r.nickname === myNickW);
        const key = r.uid ? ('u_' + r.uid) : ('n_' + r.nickname);
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        const wN = (curGun && curGun.name) || selW;
        const gunLabel = r.customName ? `${r.customName} (${wN.split(' ')[0]})` : wN;
        entries.push({
          uid: r.uid || 0,
          nick: r.nickname || '行者',
          wid: selW,
          gunLabel,
          lv: r.lv || 1,
          score: r.score || 0,
          kills: r.kills || 0,
          isMe
        });
      });

      // Merge current player's local real stats for this gun if they have kills or XP
      const myKills = (save.weaponKills && Number(save.weaponKills[selW])) || 0;
      const myXp = (save.weaponXp && Number(save.weaponXp[selW])) || 0;
      if (myKills > 0 || myXp > 0) {
        const pInfo = GameData.getWeaponPowerScore ? GameData.getWeaponPowerScore(selW, save) : { score: Math.round(myKills * 18 + myXp * 0.6), lv: Math.min(10, Math.floor(myXp / 180) + 1), kills: myKills };
        const disp = GameData.getWeaponDisplayName ? GameData.getWeaponDisplayName(selW, save) : curGun.name;
        const customTag = (save.weaponCustomNames && save.weaponCustomNames[selW]) ? `${disp} (${curGun.name.split(' ')[0]})` : curGun.name;
        const meIdx = entries.findIndex(e => e.isMe);
        const meRow = { uid: myUid, nick: myNickW, wid: selW, gunLabel: customTag, lv: pInfo.lv, score: pInfo.score, kills: pInfo.kills, isMe: true };
        if (meIdx >= 0) {
          if (meRow.score >= entries[meIdx].score) entries[meIdx] = meRow;
        } else {
          entries.push(meRow);
        }
      }

      entries.sort((a, b) => (b.score - a.score) || (b.kills - a.kills));
      const myIdx = entries.findIndex(e => e.isMe);
      const myEntry = myIdx >= 0 ? entries[myIdx] : null;

      if (myBar) {
        myBar.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:8px;background:rgba(44,244,255,0.07);border:1px solid rgba(44,244,255,0.32);border-radius:9px;padding:9px 12px;font-size:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
              <div>🔫 <b>${curGun.name}</b> 专属真实榜（共 <b>${entries.length}</b> 位真实上榜行者 · 零虚假人机）</div>
              <div>我的排名：<b style="color:#ffd038;">${myIdx >= 0 ? ('#' + (myIdx + 1)) : '未上榜'}</b> ${myEntry ? `· Lv.${myEntry.lv} · 战力 <b style="color:#2cf4ff;">${myEntry.score}</b> · 🎯 ${myEntry.kills}杀` : '（使用该枪实战击杀即可上榜）'}</div>
            </div>
            <div class="lb-gun-pills" id="lb-gun-pills" style="display:flex;flex-wrap:wrap;gap:5px;">
              ${wList.map(w => {
                const cnt = (cachedLbData && cachedLbData.weaponBoards && cachedLbData.weaponBoards[w.id]) ? cachedLbData.weaponBoards[w.id].length : 0;
                const active = w.id === selW;
                return `<button type="button" class="gcat-pill ${active ? 'active' : ''}" data-lb-gun="${w.id}" style="font-size:11px;padding:4px 9px;">${w.name.split(' ')[0]} <span style="opacity:0.7;">(${cnt})</span></button>`;
              }).join('')}
            </div>
          </div>`;
        myBar.querySelectorAll('[data-lb-gun]').forEach(btn => {
          btn.addEventListener('click', () => {
            GameAudio.uiClick();
            window.__lbWeaponFilter = btn.dataset.lbGun;
            renderLeaderboardTable();
          });
        });
      }
      if (podiumWrap) {
        const top3 = entries.slice(0, 3);
        const medals = ['🥇', '🥈', '🥉'];
        podiumWrap.innerHTML = top3.length > 0 ? top3.map((e, i) => `
          <div style="padding:10px 12px;border-radius:10px;background:linear-gradient(135deg,rgba(20,32,56,0.92),rgba(10,16,30,0.95));border:1px solid ${e.isMe ? '#18ffa8' : 'rgba(255,208,56,0.4)'};">
            <div style="font-size:13px;font-weight:900;color:#ffd038;">${medals[i]} #${i + 1} ${escHtml(e.nick)}${e.isMe ? ' (我)' : ''} ${e.uid ? `<span style="font-size:10px;color:var(--muted);">UID:${escHtml(e.uid)}</span>` : ''}</div>
            <div style="font-size:12px;color:#2cf4ff;margin-top:3px;font-weight:800;">🔫 ${escHtml(e.gunLabel)}</div>
            <div style="font-size:11.5px;color:#cfe4ff;margin-top:4px;">战力分 <b style="color:#ff5ca8;">${e.score}</b> · Lv.${e.lv} · 击杀 ${e.kills}</div>
          </div>`).join('') : `<div style="grid-column:1/-1;text-align:center;padding:14px;color:var(--muted);font-size:12.5px;background:rgba(10,18,34,0.65);border-radius:10px;border:1px dashed rgba(44,244,255,0.28);">🏆 【${escHtml(curGun.name)}】专属榜虚位以待！携带该枪械进入对局拿下击杀，即可成为全服真实榜一！</div>`;
      }
      wrap.innerHTML = entries.length > 0 ? `
        <table class="lb-table">
          <thead><tr><th>排名</th><th>真实持有行者</th><th>武器名称（含专属冠名）</th><th>枪械战力分 / 等级 / 击杀</th></tr></thead>
          <tbody>
            ${entries.slice(0, 30).map((e, i) => {
              const tCol = e.score >= 4500 ? '#ff3b4e' : (e.score >= 2600 ? '#ffd038' : (e.score >= 1400 ? '#c066ff' : '#2cf4ff'));
              return `<tr class="${e.isMe ? 'me-row' : ''}">
                <td><b>#${i + 1}</b></td>
                <td>${escHtml(e.nick)}${e.isMe ? ' <span style="color:#18ffa8;font-size:10px;">(我)</span>' : ''}${e.uid ? ` <span style="font-size:10px;color:var(--muted);">UID:${escHtml(e.uid)}</span>` : ''}</td>
                <td style="color:#e6f4ff;font-weight:700;">🔫 ${escHtml(e.gunLabel)}</td>
                <td><b style="color:${tCol};font-size:13.5px;">${e.score} 分</b> · Lv.${e.lv} · 🎯 ${e.kills} 杀</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>` : `<div style="text-align:center;padding:24px;color:var(--muted);font-size:13px;">暂无真实玩家使用「${escHtml(curGun.name)}」取得击杀记录。快去实战抢占该枪械专属榜一吧！</div>`;
      return;
    }
    const rbm = allRanks(save);
    const ms = (save.stats && save.stats.modeStats) || {};
    const myNick = save.nickname || '行者';
    const myNetWorth = Math.round((save.credits || 0) + (GameStorage.getStashValue ? GameStorage.getStashValue() : 0));
    const myRow = {
      nickname: myNick,
      extRank: rbm.extraction,
      arenaRank: rbm.arena,
      bombRank: rbm.bomb,
      brRank: rbm.br,
      extractions: (ms.extraction && ms.extraction.extractions) != null ? ms.extraction.extractions : (save.stats.extractions || 0),
      extKills: (ms.extraction && ms.extraction.kills) != null ? ms.extraction.kills : (save.stats.kills || 0),
      extMatches: (ms.extraction && ms.extraction.matches) || (save.stats.raids || 0),
      arenaWins: (ms.arena && ms.arena.wins) != null ? ms.arena.wins : (save.stats.arenaWins || 0),
      arenaKills: (ms.arena && ms.arena.kills) || 0,
      arenaMatches: (ms.arena && ms.arena.matches) || 0,
      bombWins: (ms.bomb && ms.bomb.wins) || 0,
      bombKills: (ms.bomb && ms.bomb.kills) || 0,
      bombMatches: (ms.bomb && ms.bomb.matches) || 0,
      brWins: (ms.br && ms.br.wins) || 0,
      brKills: (ms.br && ms.br.kills) || 0,
      brMatches: (ms.br && ms.br.matches) || 0,
      kills: save.stats.kills || 0,
      netWorth: myNetWorth,
      isSelf: true
    };

    const sortKeyFn = {
      extraction: r => pts100(r.extRank) * 10000 + (r.extractions || 0) * 100 + (r.extKills || 0),
      arena: r => pts100(r.arenaRank) * 10000 + (r.arenaKills || 0) * 100 + (r.arenaWins || 0),
      bomb: r => pts100(r.bombRank) * 10000 + (r.bombWins || 0) * 100 + (r.bombKills || 0),
      br: r => pts100(r.brRank) * 10000 + (r.brWins || 0) * 100 + (r.brKills || 0),
      kills: r => (r.kills || 0) * 1000 + (r.extractions || 0),
      wealth: r => (r.netWorth || 0)
    }[currentLbTab] || (r => pts100(r.extRank));

    let rows = (cachedLbData && Array.isArray(cachedLbData[currentLbTab])) ? cachedLbData[currentLbTab].map(r => Object.assign({}, r)) : [];
    const selfIdxInCloud = rows.findIndex(r => String(r.nickname || '').trim() === myNick);
    if (selfIdxInCloud !== -1) {
      rows[selfIdxInCloud] = Object.assign(rows[selfIdxInCloud], myRow);
    } else {
      rows.push(myRow);
    }
    rows.sort((a, b) => sortKeyFn(b) - sortKeyFn(a));

    const myRankPos = rows.findIndex(r => r.isSelf) + 1;
    const totalCount = Math.max(rows.length, (cachedLbData && cachedLbData.totalPlayers) || rows.length);

    const fmtRk = (pts) => {
      const rk = GameData.getRankInfo ? GameData.getRankInfo(pts100(pts)).cur : { icon: '✦', name: '微尘行者', color: '#2cf4ff' };
      return `<span style="color:${rk.color};font-weight:800;">${rk.icon} ${rk.name} · ${pts || 100} 分</span>`;
    };
    const fmtMain = (r) => {
      if (currentLbTab === 'arena') return fmtRk(r.arenaRank);
      if (currentLbTab === 'bomb') return fmtRk(r.bombRank);
      if (currentLbTab === 'br') return fmtRk(r.brRank);
      if (currentLbTab === 'kills') return `<b style="color:#ff8a65;font-size:14px;">🎯 ${r.kills || 0} 击杀</b>`;
      if (currentLbTab === 'wealth') return `<b style="color:#ffd038;font-size:14px;">✦ ${(r.netWorth || 0).toLocaleString()}</b>`;
      return fmtRk(r.extRank != null ? r.extRank : r.rankPoints);
    };
    const fmtSub = (r) => {
      if (currentLbTab === 'arena') return `<b style="color:var(--cyan)">${r.arenaWins || 0} 胜场</b> · 击杀 ${r.arenaKills || 0}`;
      if (currentLbTab === 'bomb') return `<b style="color:#ff5ca8">${r.bombWins || 0} 胜场</b> · 击杀 ${r.bombKills || 0}`;
      if (currentLbTab === 'br') return `<b style="color:#f59e0b">${r.brWins || 0} 夺冠</b> · 击杀 ${r.brKills || 0}`;
      if (currentLbTab === 'kills') return `<b style="color:var(--green)">${r.extractions || 0} 次撤离</b> · 胜场 ${(r.arenaWins || 0) + (r.bombWins || 0) + (r.brWins || 0)}`;
      if (currentLbTab === 'wealth') return `断层突袭 ${fmtRk(r.extRank)}`;
      return `<b style="color:var(--green)">${r.extractions || 0} 次撤离</b> · 击杀 ${r.extKills != null ? r.extKills : (r.kills || 0)}`;
    };

    if (myBar) {
      myBar.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;background:rgba(44,244,255,0.08);border:1px solid rgba(44,244,255,0.35);border-radius:9px;padding:8px 12px;font-size:12px;">
          <div>🏅 我的当前排名：<b style="color:#ffd038;font-size:14px;">#${myRankPos}</b> <span style="color:var(--muted);">/ 共 ${totalCount} 位云端行者</span></div>
          <div>${fmtMain(myRow)} &nbsp;|&nbsp; ${fmtSub(myRow)}</div>
        </div>`;
    }

    if (podiumWrap) {
      const top3 = rows.slice(0, 3);
      const podiumColors = [
        { medal: '🥇 榜首', border: '#ffd038', bg: 'rgba(255,208,56,0.12)' },
        { medal: '🥈 亚军', border: '#c4d4e8', bg: 'rgba(196,212,232,0.09)' },
        { medal: '🥉 季军', border: '#e08b4f', bg: 'rgba(224,139,79,0.09)' }
      ];
      podiumWrap.innerHTML = top3.map((r, idx) => {
        const pc = podiumColors[idx];
        const safeNick = String(r.nickname || '行者').replace(/</g, '&lt;') + (r.isSelf ? ' (你)' : '');
        return `
          <div style="background:${pc.bg};border:1px solid ${pc.border}88;border-radius:10px;padding:10px 12px;text-align:center;">
            <div style="font-size:12px;font-weight:900;color:${pc.border};margin-bottom:3px;">${pc.medal}</div>
            <div style="font-size:14px;font-weight:800;color:#fff;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${safeNick}</div>
            <div style="font-size:12px;margin-bottom:2px;">${fmtMain(r)}</div>
            <div style="font-size:11px;color:#b8cbe0;">${fmtSub(r)}</div>
          </div>`;
      }).join('');
    }

    const col2Label = {
      extraction: '断层突袭段位 / 积分',
      arena: '4v4 死斗段位 / 积分',
      bomb: '5v5 爆破段位 / 积分',
      kills: '全模式总击杀',
      wealth: '总资产 (断层币+仓库)'
    }[currentLbTab] || '核心战绩';
    const col3Label = {
      extraction: '撤离次数 / 击杀数',
      arena: '死斗胜场 / 击杀数',
      bomb: '爆破胜场 / 击杀数',
      kills: '撤离 / 胜场',
      wealth: '断层突袭段位'
    }[currentLbTab] || '详细数据';

    wrap.innerHTML = `
      <table class="lb-table">
        <thead>
          <tr><th>排名</th><th>行者代号</th><th>${col2Label}</th><th>${col3Label}</th></tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => {
            const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `#${i + 1}`));
            const safeNick = String(r.nickname || '行者').replace(/</g, '&lt;') + (r.isSelf ? ' <span style="color:var(--cyan);font-size:10px;">(你)</span>' : '');
            return `<tr class="${r.isSelf ? 'lb-self' : ''}"><td><b>${medal}</b></td><td>${safeNick}</td><td>${fmtMain(r)}</td><td>${fmtSub(r)}</td></tr>`;
          }).join('')}
        </tbody>
      </table>`;
  }

  function renderKnivesGrid() {
    const grid = document.getElementById('knives-grid');
    if (!grid || !GameData.KNIFE_SKINS) return;
    const save = GameStorage.get();
    const curK = save.equippedKnife || 'knife_default';

    grid.innerHTML = Object.values(GameData.KNIFE_SKINS).map(k => {
      const owned = (save.ownedKnives || ['knife_default']).includes(k.id);
      const isEq = curK === k.id;
      const isPrev = (previewKnifeId || curK) === k.id;
      const tInfo = GameData.SKIN_TIERS[k.tier] || GameData.SKIN_TIERS.green;
      return `
        <div class="skin-card ${tInfo.css} ${isEq ? 'equipped' : ''}" data-preview-knife="${k.id}" style="cursor:pointer;${isPrev && !isEq ? 'outline:1.5px solid var(--cyan);' : ''}">
          <span class="skin-tier-badge" style="color:${tInfo.color};background:${tInfo.color}22;border:1px solid ${tInfo.color}66;">${tInfo.name} · 伤害 ${k.damage}</span>
          <div class="skin-swatch asset-media-box asset-loading" style="background:${k.swatch};height:72px;"><img src="icons/knives/${k.id}.webp?v=${GameData.APP_BUILD}" data-orig-src="icons/knives/${k.id}.webp?v=${GameData.APP_BUILD}" alt="" loading="lazy" decoding="async" onload="GameAssetUI.onLoad(this)" onerror="GameAssetUI.onError(this)" style="width:100%;height:100%;object-fit:contain;display:block;"></div>
          <div style="font-weight:800;font-size:13.5px;">${k.name}</div>
          <div style="font-size:11px;color:var(--cyan);">✨ F键检视：${k.inspectName}</div>
          <div style="font-size:10.5px;color:var(--muted);">${k.desc}</div>
          <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;">
            <span style="color:#ff5ca8;font-size:12px;font-weight:800;">
              ${owned ? (isEq ? '已装备' : '已解锁') : '◈ ' + k.diamondPrice}
            </span>
            <button class="btn-buy ${isEq ? 'owned' : ''}" data-knife-action="${k.id}">
              ${isEq ? '使用中' : (owned ? '装备' : '购买')}
            </button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.skin-card[data-preview-knife]').forEach(card => {
      card.addEventListener('click', () => {
        previewKnifeId = card.dataset.previewKnife;
        GameAudio.uiClick();
        updateSkinPreviewModel();
        renderKnivesGrid();
      });
    });

    grid.querySelectorAll('button[data-knife-action]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const kid = btn.dataset.knifeAction;
        const k = GameData.KNIFE_SKINS[GameData.resolveKnifeId(kid)] || GameData.KNIFE_SKINS.knife_default;
        if (!save.ownedKnives.includes(kid)) {
          if ((save.diamonds || 0) < k.diamondPrice) return alert('◈ 蚀晶不足！请先去「🎁 补给与手册」免费领取蚀晶。');
          save.diamonds -= k.diamondPrice;
          save.ownedKnives.push(kid);
          GameAudio.lootReveal('red');
        } else {
          GameAudio.inspectKnife(k.inspectType);
        }
        save.equippedKnife = kid;
        previewKnifeId = kid;
        GameStorage.save();
        updateSkinPreviewModel();
        refreshLobby();
      });
    });
  }

  function partTag(slot, id) {
    if (id === 'none') return '拆下';
    const n = GameStorage.countAttachment(slot, id);
    return n ? `库存 ×${n}` : `✦${GameData.ATTACHMENTS[slot][id].price.toLocaleString()}`;
  }

  // 裝卸配件：倉庫有就直接用，沒有則確認後扣款購入。target 見 GameStorage.setMod
  async function installPart(target, slot, modId) {
    let r = GameStorage.setMod(target, slot, modId);
    if (r.reason === 'missing') {
      const att = GameData.getAttachment(slot, modId);
      const credits = GameStorage.get().credits || 0;
      if (credits < att.price) {
        alert(`✦ 断层币不足！【${att.name}】需 ✦${att.price.toLocaleString()}，当前仅有 ✦${credits.toLocaleString()}。`);
        return false;
      }
      if (!(await showUiConfirm(`仓库没有【${att.name}】。\n花费 ✦${att.price.toLocaleString()} 购买并立即装配？`, { title: '购买配件', confirmText: `支付 ✦${att.price.toLocaleString()}` }))) return false;
      r = GameStorage.setMod(target, slot, modId, { buy: true });
    }
    if (!r.ok) return false;
    GameAudio.uiClick();
    return true;
  }

  // ---------- 倉庫直接改裝：身上的槍（target 為槍 id）或倉庫裡的槍（target 為物品） ----------
  let partsTarget = null, partsSlot = 'muzzle';

  function openPartsModal(target, slot) {
    partsTarget = target;
    if (slot) partsSlot = slot;
    document.getElementById('parts-modal').classList.remove('hidden');
    renderPartsModal();
  }

  function renderPartsModal() {
    const modal = document.getElementById('parts-modal');
    const save = GameStorage.get();
    const worn = typeof partsTarget === 'string';
    const gone = worn ? save.equippedWeapon !== partsTarget : !save.stash.includes(partsTarget);
    if (gone) { modal.classList.add('hidden'); return; }
    const wid = worn ? partsTarget : partsTarget.gearId;
    const mods = worn ? GameStorage.getWeaponMods(wid) : { ...GameData.emptyMods(), ...(partsTarget.mods || {}) };
    const eff = GameData.getModifiedWeapon(wid, mods), base = GameData.WEAPONS[wid];
    const gun = { gearType: 'weapon', gearId: wid, name: base.name, mods: { ...mods }, skinId: worn ? save.weaponSkins[wid] : partsTarget.skinId };
    const stat = (label, val, orig, lowerBetter) => {
      const cls = val === orig ? '' : ((val > orig) !== !!lowerBetter ? 'up' : 'down');
      return `<span>${label}<b class="${cls}">${val}</b></span>`;
    };
    const owned = a => GameStorage.countAttachment(partsSlot, a.id);
    const parts = Object.values(GameData.ATTACHMENTS[partsSlot]).sort((a, b) => owned(b) - owned(a));
    document.getElementById('parts-modal-title').textContent = `🔧 ${worn ? '身上' : '仓库'} · ${base.name}`;
    document.getElementById('parts-modal-credits').textContent = `✦ ${(save.credits || 0).toLocaleString()}`;
    const body = document.getElementById('parts-modal-body');
    body.innerHTML = `
      <div class="parts-preview">${buildItemThumbHtml(gun, 5, 2, 'gun', true)}</div>
      <div class="parts-stats">
        ${stat(eff.type === 'SHOTGUN' ? '单粒伤害' : '伤害', eff.damage, base.damage)}${stat('射程', eff.range, base.range)}${stat('弹容', eff.magSize, base.magSize)}
        ${stat('换弹', eff.reloadTime, base.reloadTime, true)}${stat('后坐', +(eff.recoil * 1000).toFixed(1), +(base.recoil * 1000).toFixed(1), true)}<span>消音<b>${eff.silenced ? '是' : '否'}</b></span>
      </div>
      <div class="parts-slots">${GameData.MOD_SLOTS.map(sl => {
        const att = GameData.getAttachment(sl, mods[sl]);
        return `<button data-parts-slot="${sl}" class="${sl === partsSlot ? 'active' : ''} ${att ? 'filled' : ''}"><small>${GameData.MOD_SLOT_NAMES[sl]}</small>${att ? att.name : '原厂'}</button>`;
      }).join('')}</div>
      <div class="parts-list">${parts.map(a => {
        const on = (mods[partsSlot] || 'none') === a.id;
        const img = window.EquipmentVisuals?.getPartImage?.(a.id);
        const vecFb = (window.GameData && GameData.renderItemGraphicSVG)
          ? GameData.renderItemGraphicSVG({ id: a.id, gearId: a.id, gearType: partsSlot === 'mag' ? 'magazine' : 'attachment', rarity: 'rare' }).replace('grid-item-art', 'asset-fallback-svg')
          : '';
        return `<button data-parts-mod="${a.id}" class="${on ? 'active' : ''}" ${on ? 'disabled' : ''}>
          ${img ? `<span class="asset-media-box part-row-box asset-loading">${vecFb}<img src="${escHtml(img)}" data-orig-src="${escHtml(img)}" alt="" loading="lazy" decoding="async" onload="GameAssetUI.onLoad(this)" onerror="GameAssetUI.onError(this)" /></span>` : '<i></i>'}
          <span><b>${a.name}</b><small>${String(a.desc || '').replace(/^【[^】]*】/, '')}</small></span>
          <em class="${owned(a) ? 'owned' : ''}">${on ? '✓ 已装' : partTag(partsSlot, a.id)}</em>
        </button>`;
      }).join('')}</div>`;
    if (window.GameModels && GameModels.hydrateItemThumbs) GameModels.hydrateItemThumbs(body, () => gun);
    body.querySelectorAll('[data-parts-slot]').forEach(b => b.addEventListener('click', () => { partsSlot = b.dataset.partsSlot; GameAudio.uiClick(); renderPartsModal(); }));
    body.querySelectorAll('[data-parts-mod]').forEach(b => b.addEventListener('click', async () => {
      if (await installPart(partsTarget, partsSlot, b.dataset.partsMod)) {
        refreshLobby();
        renderPartsModal();
      }
    }));
  }

  // 把倉庫配件裝到某把槍（拖曳或選槍後呼叫）
  async function mountPartOn(target, item) {
    if (!(await installPart(target, item.attSlot, item.gearId))) return;
    showUiToast(`✅ 【${item.name}】已装上 ${GameData.WEAPONS[typeof target === 'string' ? target : target.gearId].name}`, 'success');
    refreshLobby();
  }

  // 選一把槍來裝這件配件
  function openPartGunPicker(item) {
    const save = GameStorage.get();
    const guns = save.stash.filter(it => it && it.gearType === 'weapon' && GameData.WEAPONS[it.gearId]);
    if (save.equippedWeapon) guns.unshift(save.equippedWeapon);
    if (!guns.length) return alert('身上和仓库都没有枪，请先购买一把主武器。');
    const modal = document.getElementById('parts-modal');
    document.getElementById('parts-modal-title').textContent = `🔧 【${item.name}】装到哪把枪？`;
    document.getElementById('parts-modal-credits').textContent = '';
    const body = document.getElementById('parts-modal-body');
    body.innerHTML = `<div class="parts-list">${guns.map((g, i) => {
      const worn = typeof g === 'string', wid = worn ? g : g.gearId;
      const cur = GameData.getAttachment(item.attSlot, (worn ? GameStorage.getWeaponMods(wid) : g.mods || {})[item.attSlot]);
      const wImg = window.EquipmentVisuals?.getWeaponImage?.(wid) || '';
      const wFb = (window.GameData && GameData.renderItemGraphicSVG)
        ? GameData.renderItemGraphicSVG({ id: wid, gearId: wid, gearType: 'weapon', rarity: 'rare' }).replace('grid-item-art', 'asset-fallback-svg')
        : '';
      return `<button data-pick-gun="${i}"><span class="asset-media-box part-row-box${wImg ? ' asset-loading' : ' asset-failed'}">${wFb}${wImg ? `<img src="${escHtml(wImg)}" data-orig-src="${escHtml(wImg)}" alt="" loading="lazy" decoding="async" onload="GameAssetUI.onLoad(this)" onerror="GameAssetUI.onError(this)" />` : ''}</span>
        <span><b>${GameData.WEAPONS[wid].name}</b><small>${GameData.MOD_SLOT_NAMES[item.attSlot]}：${cur ? cur.name + '（换下后回仓库）' : '原厂'}</small></span><em>${worn ? '身上' : '仓库'}</em></button>`;
    }).join('')}</div>`;
    body.querySelectorAll('[data-pick-gun]').forEach(b => b.addEventListener('click', () => {
      modal.classList.add('hidden');
      mountPartOn(guns[+b.dataset.pickGun], item);
    }));
    modal.classList.remove('hidden');
  }

  // ---------- 一鍵整裝 ----------
  let kitSel = 0;

  // 上次出击、自存方案、系统方案的统一清单
  function kitList() {
    const s = GameStorage.get(), last = s.lastRaidKit ? [{ kit: s.lastRaidKit, ico: 'ico-rotate', name: '上次' }] : [];
    const own = (s.loadoutKits || []).map((kit, i) => ({ kit, ico: 'ico-list', name: kit.name, own: i }));
    const sys = GameData.DEFAULT_KITS.map((kit, i) => ({ kit, ico: ['ico-speed', 'ico-gun', 'ico-armor'][i] || 'ico-bolt', name: kit.name.slice(0, 2) }));
    return last.concat(own, sys);
  }

  // 快速配装：上次 + 自己的五套 + 推荐。有存的点一下就换，空格点一下就存；要花钱的先打开明细确认
  const OWN_KIT_MAX = 5;
  let kitBusy = false;

  function kitLimitWarning(kits) {
    const n = kits.length;
    if (n < OWN_KIT_MAX) return '';
    if (n === OWN_KIT_MAX) return `方案已满（${OWN_KIT_MAX}/${OWN_KIT_MAX}），先删除或覆盖一套`;
    return `已有 ${n} 套，超出上限 ${OWN_KIT_MAX} 套，请先删除多余方案`;
  }

  // 雲端可能替換整份存檔，同一份存檔內的方案也可能在對話期間被改動。
  function kitGuard(watchGear = false) {
    const save = GameStorage.get();
    const snapshot = () => JSON.stringify([save.lastRaidKit, save.loadoutKits, watchGear && GameStorage.captureKit('')]);
    const before = snapshot();
    return (message = '配装数据已更新，请重新选择') => {
      if (save === GameStorage.get() && before === snapshot()) return true;
      renderQuickKits();
      if (!document.getElementById('kit-modal').classList.contains('hidden')) renderKitModal();
      showUiToast(message, 'warn');
      return false;
    };
  }

  let quickKitsCurrent;
  function renderQuickKits() {
    quickKitsCurrent = kitGuard();
    const list = kitList(), own = list.filter(k => k.own !== undefined);
    const btn = (k, face, cls, key) => {
      const plan = GameStorage.planKit(k.kit);
      const cost = plan.cost >= 10000 ? (plan.cost / 10000).toFixed(1).replace(/\.0$/, '') + '万' : plan.cost.toLocaleString();
      const status = !plan.rows.length ? '无装备' : plan.ready ? '✓' : plan.matched ? '已存项一致' : plan.cost ? '✦' + cost : '免费';
      return `<button type="button" data-qk="${key}" class="${cls} ${plan.ready ? 'on' : ''}" title="${escHtml(k.name)}">${face}<small>${status}</small></button>`;
    };
    const last = list.find(k => k.name === '上次' && k.own === undefined);
    const lastFace = `${uiIcon('ico-rotate')}<b>上次</b>`;
    let html = last ? btn(last, lastFace, 'qk-last', 'last') : `<button type="button" class="qk-last" disabled title="还没有出击记录">${lastFace}<small>暂无记录</small></button>`;
    for (let i = 0; i < OWN_KIT_MAX; i++) {
      html += own[i] ? btn(own[i], `<i>${i + 1}</i><b>${escHtml(own[i].name)}</b>`, 'qk-own', 'own:' + own[i].own)
        : `<button type="button" data-qk="save" class="qk-empty" title="把身上这一套存到这里" aria-label="空位 ${i + 1}，保存身上这一套"><i>${i + 1}</i>${uiIcon('ico-plus')}</button>`;
    }
    html += `<button type="button" data-qk="sys" class="qk-sys" title="推荐配装" aria-label="推荐配装">${uiIcon('ico-list')}<b>推荐</b></button>`;
    document.querySelectorAll('[data-quick-kits]').forEach(box => { box.innerHTML = html; });
  }

  // 把身上这一套存成方案；at 有值就覆盖那一套。雲端換新存檔時保留已輸入名字，目標方案被改動才中止
  async function saveOwnKit(at) {
    if (kitBusy) return false;
    const save0 = GameStorage.get(), kits0 = save0.loadoutKits || [], old0 = at != null ? kits0[at] : null;
    if (at != null && !old0) return false;
    const oldJson = old0 ? JSON.stringify(old0) : null;
    const limit = !old0 && kitLimitWarning(kits0);
    if (limit) { showUiToast(limit, 'warn'); return false; }
    if (!save0.equippedWeapon) { showUiToast('先装上主武器再保存', 'warn'); return false; }
    kitBusy = true;
    try {
      if (old0 && !(await showUiConfirm(`用身上这一套覆盖「${old0.name}」？`, { title: '覆盖方案', confirmText: '覆盖' }))) return false;
      const name = old0 ? old0.name : await showUiPrompt('给这一套起个名字：', `配装 ${kits0.length + 1}`, { title: '保存这一套', maxLength: 10 });
      if (!name || !name.trim()) return false;
      const liveSave = GameStorage.get(), liveKits = liveSave.loadoutKits || (liveSave.loadoutKits = []);
      let targetIdx = -1;
      if (old0) {
        targetIdx = liveKits.findIndex(k => k && JSON.stringify(k) === oldJson);
        if (targetIdx < 0) {
          renderQuickKits();
          if (!document.getElementById('kit-modal').classList.contains('hidden')) renderKitModal();
          showUiToast('方案已在其他设备变更，请重新选择', 'warn');
          return false;
        }
      } else {
        const liveLimit = kitLimitWarning(liveKits);
        if (liveLimit) { showUiToast(liveLimit, 'warn'); return false; }
      }
      if (!liveSave.equippedWeapon) { showUiToast('先装上主武器再保存', 'warn'); return false; }
      const kit = GameStorage.captureKit(name.trim().slice(0, 10));
      kit.ammoAmt = Math.max(kit.ammoAmt, 60);
      if (!kit.ammo) kit.ammo = 'ammo_lv1';
      if (old0) liveKits[targetIdx] = kit; else liveKits.push(kit);
      if (GameStorage.save() === false) {
        if (old0) liveKits[targetIdx] = old0; else liveKits.pop();
        showUiToast('保存失败，请稍后再试', 'warn');
        return false;
      }
      renderQuickKits();
      showUiToast(`✅ 已保存「${kit.name}」`, 'success');
      return true;
    } finally {
      kitBusy = false;
    }
  }

  function initQuickKits() {
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-qk]');
      if (!b || !quickKitsCurrent()) return;
      GameAudio.uiClick();
      const qk = b.dataset.qk;
      if (qk === 'save') return saveOwnKit();
      if (qk === 'sys') return openKitModal(kitList().length - GameData.DEFAULT_KITS.length);
      const list = kitList();
      const i = qk === 'last' ? list.findIndex(x => x.own === undefined && x.name === '上次')
        : qk.startsWith('own:') ? list.findIndex(x => x.own === +qk.slice(4)) : -1;
      const k = list[i];
      if (!k) return;
      const plan = GameStorage.planKit(k.kit);
      if (!plan.rows.length) return showUiToast('这套方案没有可用装备', 'warn');
      if (plan.matched) return plan.ready ? showUiToast('已经是这一套了', 'success') : showUiToast('已保存的装备一致，未保存的部位保持原样', 'info');
      if (plan.cost) return openKitModal(i);
      const result = GameStorage.applyKit(k.kit, false);
      refreshLobby();
      if (result.skipped) return showUiToast(`仍缺 ${result.skipped} 件装备`, 'warn');
      if (plan.retained) return showUiToast('已换上保存的装备，未保存的部位保持原样', 'info');
      showUiToast('✅ 已换上「' + k.name + '」', 'success');
    });
  }

  // 身上五件的图标列
  function gearIconsHtml() {
    return '<div class="gear-icons">' + ['weapon', 'helmet', 'armor', 'rig', 'backpack'].map(t => {
      const it = equippedSlotItem(t);
      return `<span class="gi gi-${t} ${it ? '' : 'none'}" title="${it ? escHtml(it.name) : GEAR_SLOTS[t].name + ' · 空'}" ${it ? `style="--t:${resolveItemRarity({ ...it, lv: t === 'backpack' ? (it.lv || 1) + 1 : it.lv }).color}"` : ''}>${it ? buildItemThumbHtml(it, it.w, it.h, 'gi_' + t) : uiIcon(GEAR_SLOTS[t].ico)}</span>`;
    }).join('') + '</div>';
  }
  function hydrateGearIcons(box) {
    if (box && window.GameModels && GameModels.hydrateItemThumbs) GameModels.hydrateItemThumbs(box, w => equippedSlotItem(String(w.dataset.thumbKey || '').replace('gi_', '')));
  }

  // 出战选图：左边挑地图，中间看哪里是什么，右边配装出击
  function mapCardHtml(m, on) {
    const rd = GameData.computeCombatReadiness ? GameData.computeCombatReadiness(GameStorage.get()).value : Infinity;
    const danger = Object.keys(GameData.MAPS).indexOf(m.id) + 1;
    return `<button type="button" role="option" aria-selected="${on}" class="tm-map ${on ? 'on' : ''}" data-map-id="${m.id}" style="--c:${m.diffColor}"><canvas data-tm-mini="${m.id}"></canvas><b>${m.name}</b><span class="tm-danger" title="${escHtml(m.diffLabel)}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= danger ? 'f' : ''}"></i>`).join('')}</span>${rd < (m.minReadiness || 0) ? `<em title="建议战备">${uiIcon('ico-shield')}${m.minReadiness / 10000}万</em>` : ''}</button>`;
  }
  function paintMapCanvases(root) {
    if (!window.GameTacMap || !root) return;
    root.querySelectorAll('canvas[data-tm-mini]').forEach(c => GameTacMap.preview(c, c.dataset.tmMini, { mini: true }));
  }
  function renderMapPick(mapId) {
    const list = document.getElementById('tm-maps'), ov = document.getElementById('deploy-prep-overlay');
    if (!list || !window.GameTacMap) return;
    syncPickForm();
    list.innerHTML = Object.values(GameData.MAPS).map(m => mapCardHtml(m, m.id === mapId)).join('');
    const gear = document.getElementById('tm-gear');
    gear.innerHTML = gearIconsHtml();
    hydrateGearIcons(gear);
    renderQuickKits();
    if (ov && !ov.classList.contains('hidden')) requestAnimationFrame(() => { paintMapCanvases(list); GameTacMap.preview(document.getElementById('tm-preview'), mapId); });
  }
  function syncPickForm() {
    const vp = (window.getGameViewportSize && window.getGameViewportSize()) || { width: innerWidth, height: innerHeight };
    document.body.dataset.tmf = vp.height <= 520 && vp.width > vp.height ? 'wide' : (vp.width <= 700 ? 'tall' : 'full');
    document.body.style.setProperty('--tm-vh', vp.height + 'px');
  }
  function initMapPick() {
    syncPickForm();
    window.addEventListener('resize', () => setTimeout(syncPickForm, 120));
    document.querySelectorAll('[data-tm-ico]').forEach(s => { if (window.GameTacMap) s.insertAdjacentHTML('afterbegin', GameTacMap.svg(s.dataset.tmIco)); });
    const list = document.getElementById('tm-maps'), sel = document.getElementById('mp-create-map');
    if (!list || !sel) return;
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-map-id]');
      if (!b || b.dataset.mapId === sel.value) return;
      GameAudio.uiClick();
      sel.value = b.dataset.mapId;
      sel.dispatchEvent(new Event('change'));
    });
    if (window.ResizeObserver) new ResizeObserver(() => { if (sel.value) GameTacMap.preview(document.getElementById('tm-preview'), sel.value); }).observe(document.querySelector('.tm-stage'));
  }

  function openKitModal(sel = 0) {
    kitSel = sel;
    document.getElementById('kit-modal').classList.remove('hidden');
    renderKitModal();
  }

  function renderKitModal() {
    const save = GameStorage.get();
    const current = kitGuard();
    const last = save.lastRaidKit ? [save.lastRaidKit] : [];
    const all = kitList(), kits = all.map(k => k.kit);
    const ownFrom = last.length, ownTo = ownFrom + save.loadoutKits.length;
    kitSel = Math.max(0, Math.min(kits.length - 1, kitSel));
    const kit = kits[kitSel], plan = GameStorage.planKit(kit);
    const credits = save.credits || 0, short = plan.cost > credits;
    const applyLabel = !plan.rows.length ? '无可用装备' : plan.ready ? '✓ 已整装完毕' : plan.matched ? '已存装备一致' : short ? '断层币不足' : plan.cost ? `换上 ✦${plan.cost.toLocaleString()}` : '换上';
    const hasStash = plan.rows.some(r => r.status === 'stash');
    // 弹匣和弹药并成一格「弹药」，不逐项列
    const isAmmo = r => r.kind === 'ammo' || r.slot === 'magazine', feed = plan.rows.filter(isAmmo);
    const worst = feed.some(r => r.status === 'buy') ? 'buy' : (feed.some(r => r.status === 'stash') ? 'stash' : 'ok');
    const tiles = plan.rows.filter(r => !isAmmo(r)).concat(feed.length ? [{ kind: 'feed', name: feed.map(r => r.name).join('、'), status: worst, cost: feed.reduce((n, r) => n + r.cost, 0) }] : []);
    const thumbs = {};
    const art = (r, i) => {
      if (r.kind === 'feed') return uiIcon('ico-ammo');
      if (r.kind === 'supply') return uiIcon(r.id === 'medkit' ? 'ico-med' : 'ico-shield');
      const sz = r.kind === 'gear' ? GameStorage.getItemGridSize(r.slot, r.id) : { w: 1, h: 1 };
      const it = thumbs['kit_' + i] = { id: 'gear_' + r.id, gearId: r.id, name: r.name, w: sz.w, h: sz.h, gearType: r.kind === 'mod' ? 'attachment' : r.slot, attSlot: r.kind === 'mod' ? r.slot : undefined };
      return buildItemThumbHtml(it, it.w, it.h, 'kit_' + i);
    };
    const tag = r => r.status === 'ok' ? '✓' : (r.status === 'stash' ? uiIcon('ico-vault') : `✦${r.cost.toLocaleString()}`);
    const body = document.getElementById('kit-modal-body');
    body.innerHTML = `
      <div class="kit-tabs">${all.map((k, i) => `<button data-kit="${i}" class="${i === kitSel ? 'active' : ''}">${uiIcon(k.ico)}${escHtml(k.name)}</button>`).join('')}
        <button id="btn-kit-save" class="kit-save" ${save.equippedWeapon ? '' : 'disabled'} title="${escHtml(kitLimitWarning(save.loadoutKits) || '保存身上这一套')}">${uiIcon('ico-plus')}${save.loadoutKits.length > OWN_KIT_MAX ? `已超出 ${save.loadoutKits.length}/${OWN_KIT_MAX}，请先删除` : save.loadoutKits.length === OWN_KIT_MAX ? `已满 ${OWN_KIT_MAX}/${OWN_KIT_MAX}` : `存这套 ${save.loadoutKits.length}/${OWN_KIT_MAX}`}</button></div>
      ${kitLimitWarning(save.loadoutKits) ? `<div class="kit-limit-note" style="flex-basis:100%;font-size:12px;color:#ffb86b;line-height:1.4">${escHtml(kitLimitWarning(save.loadoutKits))}</div>` : ''}
      <div class="kit-tiles">${tiles.map((r, i) => `<div class="kit-tile ${r.status} k-${r.kind === 'gear' ? r.slot : r.kind}" title="${escHtml(r.name)}">${art(r, i)}<b>${tag(r)}</b></div>`).join('')}</div>
      <div class="kit-foot">
        <span>余额 ✦${credits.toLocaleString()}${short ? ` · <b class="bad">差 ✦${(plan.cost - credits).toLocaleString()}</b>` : ''}</span>
        ${kitSel >= ownFrom && kitSel < ownTo ? `<button id="btn-kit-over" class="btn-outline sm" title="用身上这一套覆盖" ${save.equippedWeapon ? '' : 'disabled'}>${uiIcon('ico-rotate')} 覆盖</button><button id="btn-kit-del" class="btn-outline sm" title="删除方案" aria-label="删除方案">${uiIcon('ico-trash')}</button>` : ''}
        <button id="btn-kit-stash" class="btn-outline sm" ${hasStash ? '' : 'disabled'}>${uiIcon('ico-vault')} 只用仓库</button>
        <button id="btn-kit-apply" class="btn-primary-glow" ${!plan.rows.length || plan.matched || short ? 'disabled' : ''}>${applyLabel}</button>
      </div>`;
    if (window.GameModels && GameModels.hydrateItemThumbs) GameModels.hydrateItemThumbs(body, w => thumbs[w.dataset.thumbKey] || null);
    const apply = buy => {
      if (!current()) return;
      const live = GameStorage.planKit(kit);
      if (buy && live.cost !== plan.cost) {
        renderKitModal();
        return showUiToast('所需费用已更新，请重新确认', 'warn');
      }
      const r = GameStorage.applyKit(kit, buy);
      if (!r.ok) {
        renderKitModal();
        return showUiToast(`断层币不足，还差 ✦${(r.cost - (save.credits || 0)).toLocaleString()}`, 'warn');
      }
      GameAudio.lootReveal('gold');
      refreshLobby();
      const done = live.retained ? '已换上保存的装备，未保存的部位保持原样' : '✅ 整装完成';
      showUiToast(r.skipped ? `已装上仓库现有装备，仍缺 ${r.skipped} 件` : done + (r.cost ? `，花费 ✦${r.cost.toLocaleString()}` : ''), r.skipped ? 'warn' : 'success');
      if (r.skipped) renderKitModal(); else document.getElementById('kit-modal').classList.add('hidden');
    };
    body.querySelectorAll('[data-kit]').forEach(b => b.addEventListener('click', () => { if (!current()) return; kitSel = +b.dataset.kit; GameAudio.uiClick(); renderKitModal(); }));
    body.querySelector('#btn-kit-apply').addEventListener('click', () => apply(true));
    body.querySelector('#btn-kit-stash').addEventListener('click', () => apply(false));
    body.querySelector('#btn-kit-save').addEventListener('click', async () => {
      if (current() && await saveOwnKit()) { kitSel = ownTo; renderKitModal(); }
    });
    const over = body.querySelector('#btn-kit-over');
    if (over) over.addEventListener('click', async () => { if (current() && await saveOwnKit(kitSel - ownFrom)) renderKitModal(); });
    const del = body.querySelector('#btn-kit-del');
    if (del) del.addEventListener('click', async () => {
      if (kitBusy || !current()) return;
      kitBusy = true;
      try {
        const at0 = kitSel - ownFrom, target0 = save.loadoutKits[at0];
        if (!target0) return;
        const targetJson = JSON.stringify(target0);
        if (!(await showUiConfirm(`删除「${target0.name}」？`, { title: '删除方案', confirmText: '删除' }))) return;
        const liveKits = GameStorage.get().loadoutKits || [];
        const at = liveKits.findIndex(k => k && JSON.stringify(k) === targetJson);
        if (at < 0) {
          renderQuickKits(); renderKitModal();
          showUiToast('方案已在其他设备变更，请重新选择', 'warn');
          return;
        }
        const [removed] = liveKits.splice(at, 1);
        if (GameStorage.save() === false) {
          liveKits.splice(at, 0, removed);
          renderKitModal();
          showUiToast('保存失败，请稍后再试', 'warn');
          return;
        }
        renderQuickKits();
        renderKitModal();
      } finally {
        kitBusy = false;
      }
    });
  }

  function initKitAndParts() {
    initQuickKits();
    initMapPick();
    ['parts-modal', 'kit-modal'].forEach(id => {
      const modal = document.getElementById(id);
      modal.addEventListener('click', e => {
        if (e.target === modal || e.target.closest('[data-close]')) { GameAudio.uiClick(); modal.classList.add('hidden'); }
      });
    });
    document.querySelectorAll('[data-open-kit]').forEach(b => b.addEventListener('click', () => {
      GameAudio.uiClick();
      document.getElementById('predeploy-modal').classList.add('hidden');
      if (b.id === 'btn-result-kit') {
        document.getElementById('result-overlay').classList.add('hidden');
        GameEngine.stopToLobby();
      }
      openKitModal();
    }));
    document.getElementById('btn-mod-equipped').addEventListener('click', () => {
      const wid = GameStorage.get().equippedWeapon;
      if (!wid) return showUiToast('请先装备主武器');
      GameAudio.uiClick();
      openPartsModal(wid);
    });
    // 出擊前整理彈藥與背包（只影響斷層突襲）
    const rawStart = GameEngine.start;
    GameEngine.start = function (mode, ...args) {
      if (mode === 'extraction' && !(args[2] && args[2].isTutorial)) {
        // 上一局还没结算就想开新局：先补结算，看清楚损失再出击
        if (GameStorage.openRaidState() !== 'none') return showLeftRaid(GameStorage.settleOpenRaid());
        const { movedItems } = GameStorage.prepareRaid();
        if (movedItems) showUiToast(`🎒 背包摆不下的 ${movedItems} 件物品已退回仓库`, 'warn');
      }
      return rawStart.call(GameEngine, mode, ...args);
    };
  }

  // ==================== 統一原子跨容器自由空間拖曳引擎（胸掛 ↔ 背包 ↔ 裝備方格 ↔ 倉庫／箱子／地面，滑鼠＋觸控雙適配） ====================
  let rigDragState = null;
  let _suppressClickUntil = 0;
  let _raidRerenderDeferred = false;
  let selectedRaidRef = null;

  function ensureRaidGridUids(grid, prefix = 'rd_') {
    if (!grid || !Array.isArray(grid.items)) return;
    const seen = new Set();
    grid.items.forEach(it => {
      if (!it || typeof it !== 'object') return;
      if (GameStorage && GameStorage.ensureItemUid) GameStorage.ensureItemUid(it, prefix, seen);
      else {
        if (!it.uid || seen.has(it.uid)) it.uid = prefix + Date.now().toString(36).slice(-4) + '_' + Math.random().toString(36).slice(2, 8);
        seen.add(it.uid);
      }
    });
  }

  function findRaidItemIdx(list, item) {
    if (!Array.isArray(list) || !item) return -1;
    let idx = list.indexOf(item);
    if (idx >= 0) return idx;
    if (item.uid) idx = list.findIndex(x => x && x.uid === item.uid);
    return idx;
  }

  function setRaidDropZoneVisual(armed, hot) {
    const dz = document.getElementById('inv-drop-zone');
    if (!dz) return;
    dz.classList.toggle('drag-armed', !!armed);
    dz.classList.toggle('drop-hot', !!hot);
    const txt = dz.querySelector('.inv-drop-zone-txt');
    if (txt) {
      txt.textContent = hot
        ? '放开立即丢弃到地面'
        : (armed ? '拖曳至此或移出窗口外 · 丢弃到地面' : '拖曳物品或装备至此 · 丢弃到地面');
    }
  }

  function cancelActiveSpatialDrag() {
    const drag = rigDragState;
    if (!drag) {
      setRaidDropZoneVisual(false, false);
      return;
    }
    rigDragState = null;
    if (drag.cleanupListeners) drag.cleanupListeners();
    if (drag.timer) clearTimeout(drag.timer);
    if (drag.srcEl) drag.srcEl.classList.remove('rig-dragging-src', 'rig-item-dragging', 'dragging');
    if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    const fab = document.getElementById('zt-drag-rotate-fab');
    if (fab) fab.classList.add('hidden');
    markDragTargets(null);
    clearRigDropHighlight();
    setRaidDropZoneVisual(false, false);
    if (_raidRerenderDeferred) {
      _raidRerenderDeferred = false;
      const invOv = document.getElementById('inventory-overlay');
      if (invOv && !invOv.classList.contains('hidden')) renderRaidGrids();
    }
  }

  function buildRigDragGhost(item, wOverride = null, hOverride = null, rotOverride = null) {
    const ghost = document.createElement('div');
    ghost.className = 'rig-drag-ghost rig-art-drag-preview';
    const w = Math.max(1, Number(wOverride) || item.w || 1);
    const h = Math.max(1, Number(hOverride) || item.h || 1);
    const isRot = rotOverride != null ? !!rotOverride : !!item.rotated;
    const thumbHtml = buildItemThumbHtml(item, w, h, 'ghost_' + (item.uid || item.id || 'item'));
    const numTxt = item.gearType === 'magazine'
      ? `${item.rounds ?? item.loadedRounds ?? 0}/${item.maxRounds || 30}`
      : (item.gearType === 'ammo' ? `${item.ammoCount || 0}` : `${w}×${h}`);
    const labelTxt = getCompactCardTag(item) || item.name || '';
    ghost.innerHTML = `<div class="zt-ghost-thumb ${isRot ? 'is-rotated' : ''}" style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;${isRot ? 'transform:rotate(90deg);' : ''}">${thumbHtml}</div><small style="color:#42ffce;font-family:'JetBrains Mono',monospace;font-size:10.5px;font-weight:900;">${labelTxt ? labelTxt + ' · ' : ''}${numTxt}</small>`;
    document.body.appendChild(ghost);
    if (window.GameModels && GameModels.hydrateItemThumbs) {
      GameModels.hydrateItemThumbs(ghost, () => item);
    }
    return ghost;
  }

  function rotateActiveSpatialDrag() {
    const drag = rigDragState;
    if (!drag || !drag.active || !drag.item) return;
    if (drag.curW === drag.curH) return;
    const tmp = drag.curW;
    drag.curW = drag.curH;
    drag.curH = tmp;
    drag.curRotated = !drag.curRotated;
    if (drag.ghost) {
      if (drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
      drag.ghost = buildRigDragGhost(drag.item, drag.curW, drag.curH, drag.curRotated);
      placeDragGhost(drag, drag.lastX, drag.lastY);
    }
    if (window.GameAudio && GameAudio.uiClick) GameAudio.uiClick();
    paintRigDropFeedback(evalRigDropAtPoint(drag.lastX, drag.lastY, drag), drag);
  }

  function bindGlobalSpatialRotateControls() {
    if (bindGlobalSpatialRotateControls._bound) return;
    bindGlobalSpatialRotateControls._bound = true;
    // 全域捕獲層：拖曳結束後僅吞掉該次放開殘留的單一 click（80ms 內且遇新 pointerdown 立刻解鎖），絕不誤擋玩家下一次正常點擊
    window.addEventListener('pointerdown', () => { _suppressClickUntil = 0; }, true);
    window.addEventListener('click', e => {
      if (performance.now() < _suppressClickUntil) {
        _suppressClickUntil = 0;
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    window.addEventListener('keydown', e => {
      if (!rigDragState || !rigDragState.active) return;
      if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        rotateActiveSpatialDrag();
      } else if (e.code === 'Escape') {
        cancelActiveSpatialDrag();
      }
    });
    window.addEventListener('blur', cancelActiveSpatialDrag);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelActiveSpatialDrag(); });
    const fab = document.getElementById('zt-drag-rotate-fab');
    if (fab) {
      fab.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        rotateActiveSpatialDrag();
      });
    }
  }

  function clearRigDropHighlight() {
    ['stash-rig-box', 'stash-backpack-box'].forEach(id => {
      const box = document.getElementById(id);
      if (!box) return;
      box.classList.remove('rig-drag-active', 'stash-drop-target-active');
      box.querySelectorAll('.rig-drop-valid, .rig-drop-invalid, .rig-art-drop-valid, .rig-art-drop-invalid, .bag-drop-valid, .bag-drop-invalid, .zt-drop-merge').forEach(c => {
        c.classList.remove('rig-drop-valid', 'rig-drop-invalid', 'rig-art-drop-valid', 'rig-art-drop-invalid', 'bag-drop-valid', 'bag-drop-invalid', 'zt-drop-merge');
      });
      const reasonEl = box.querySelector('#rig-drop-reason');
      if (reasonEl) { reasonEl.innerHTML = ''; reasonEl.classList.add('hidden'); }
    });
    const stashGrid = document.getElementById('stash-items-grid');
    if (stashGrid) {
      stashGrid.classList.remove('stash-drop-target-active');
      stashGrid.querySelectorAll('.zt-drop-valid, .zt-drop-invalid, .zt-drop-merge, .part-drop').forEach(c => {
        c.classList.remove('zt-drop-valid', 'zt-drop-invalid', 'zt-drop-merge', 'part-drop');
      });
    }
    document.querySelectorAll('.zt-equip-slot.zt-drop-hover, .zt-equip-slot.zt-drop-deny, .zt-equip-slot.part-drop, .tactical-eq-tile.drop-target, .tactical-eq-tile.zt-drop-deny, .mini-pd-slot.drop-target').forEach(el => {
      el.classList.remove('zt-drop-hover', 'zt-drop-deny', 'part-drop', 'drop-target');
    });
    document.querySelectorAll('#inventory-overlay .raid-spatial-cell').forEach(c => {
      c.classList.remove('zt-drop-valid', 'zt-drop-invalid', 'zt-drop-merge');
    });
    const dz = document.getElementById('inv-drop-zone');
    if (dz) dz.classList.remove('drop-hot');
  }

  function findOverlappingGridItems(list, gx, gy, w, h, ignoreItem, ignoreItem2 = null) {
    return (list || []).filter(ex => {
      if (!ex) return false;
      if (ignoreItem && (ex === ignoreItem || (ignoreItem.uid && ex.uid === ignoreItem.uid))) return false;
      if (ignoreItem2 && (ex === ignoreItem2 || (ignoreItem2.uid && ex.uid === ignoreItem2.uid))) return false;
      const exGx = Number.isInteger(ex.gx) ? ex.gx : ex._stashGx;
      const exGy = Number.isInteger(ex.gy) ? ex.gy : ex._stashGy;
      if (!Number.isInteger(exGx) || !Number.isInteger(exGy)) return false;
      const ew = Math.max(1, ex.w || 1), eh = Math.max(1, ex.h || 1);
      return gx < exGx + ew && gx + w > exGx && gy < exGy + eh && gy + h > exGy;
    });
  }

  function resolveCellCoordsFromGrid(gridEl, cellSelector, clientX, clientY, cols, rows) {
    let gx = -1, gy = -1;
    if (document.elementsFromPoint) {
      const hitCell = document.elementsFromPoint(clientX, clientY).find(el => el && el.matches && el.matches(cellSelector));
      if (hitCell) {
        gx = parseInt(hitCell.dataset.gx, 10);
        gy = parseInt(hitCell.dataset.gy, 10);
      }
    }
    if (!Number.isInteger(gx) || gx < 0 || !Number.isInteger(gy) || gy < 0) {
      const rect = gridEl.getBoundingClientRect();
      const cellW = rect.width / Math.max(1, cols);
      const cellH = rect.height / Math.max(1, rows);
      gx = Math.floor((clientX - rect.left) / Math.max(1, cellW));
      gy = Math.floor((clientY - rect.top) / Math.max(1, cellH));
    }
    return {
      gx: Math.max(0, Math.min(Math.max(0, cols - 1), gx)),
      gy: Math.max(0, Math.min(Math.max(0, rows - 1), gy))
    };
  }

  function canSwapBackToOrigin(drag, targetItem) {
    if (!targetItem || !drag || !drag.item) return false;
    if (targetItem === drag.item || (targetItem.uid && targetItem.uid === drag.item.uid)) return false;
    const origSrc = drag.source;
    if (origSrc === 'raid-equip' || origSrc === 'lobby-equip') return false;
    if (origSrc === 'rig' || origSrc === 'raid-rig') {
      if (GameData.canItemGoInRig && !GameData.canItemGoInRig(targetItem)) return false;
    }
    const tw = Math.max(1, targetItem.w || 1), th = Math.max(1, targetItem.h || 1);
    const s = GameStorage.get();
    if (origSrc === 'rig') {
      const { cols, rows } = GameStorage.rigSize(s);
      const pockets = GameStorage.rigPockets ? GameStorage.rigPockets(s) : [{ startCol: 0, endCol: cols, cols, rows }];
      const igx = Number.isInteger(drag.item.gx) ? drag.item.gx : 0;
      const igy = Number.isInteger(drag.item.gy) ? drag.item.gy : 0;
      return igx + tw <= cols && igy + th <= rows
        && (!GameStorage.pocketSpanValid || GameStorage.pocketSpanValid(pockets, igx, igy, tw, th))
        && findOverlappingGridItems(s.rigItems, igx, igy, tw, th, drag.item, targetItem).length === 0;
    }
    if (origSrc === 'backpack') {
      const { cols, rows } = GameStorage.backpackSize(s);
      const igx = Number.isInteger(drag.item.gx) ? drag.item.gx : 0;
      const igy = Number.isInteger(drag.item.gy) ? drag.item.gy : 0;
      return igx + tw <= cols && igy + th <= rows && findOverlappingGridItems(s.backpackItems, igx, igy, tw, th, drag.item, targetItem).length === 0;
    }
    if (origSrc === 'stash') return true;
    if (origSrc.startsWith('raid-')) {
      const g = raidGridRef(origSrc.slice(5));
      if (!g) return false;
      const igx = Number.isInteger(drag.item.gx) ? drag.item.gx : 0;
      const igy = Number.isInteger(drag.item.gy) ? drag.item.gy : 0;
      if (origSrc === 'raid-rig' && g.pockets && g.pockets.length) {
        let cx = 0;
        const pSegs = g.pockets.map(p => { const seg = { startCol: cx, endCol: cx + p.cols, rows: p.rows }; cx += p.cols; return seg; });
        if (!pSegs.some(p => igx >= p.startCol && igx + tw <= p.endCol && igy + th <= p.rows)) return false;
      }
      return igx + tw <= g.cols && igy + th <= g.rows && findOverlappingGridItems(g.items, igx, igy, tw, th, drag.item, targetItem).length === 0;
    }
    return false;
  }

  function evalRigDropAtPoint(clientX, clientY, drag) {
    const probeItem = { ...drag.item, w: drag.curW, h: drag.curH, rotated: drag.curRotated };
    const w = drag.curW, h = drag.curH;

    // A. In-Raid Inventory Overlay Mode
    const invOv = document.getElementById('inventory-overlay');
    if (invOv && !invOv.classList.contains('hidden')) {
      // 1. Dedicated Ground Drop Zone (#inv-drop-zone) — always reachable on every viewport!
      const dropZone = document.getElementById('inv-drop-zone');
      if (dropZone) {
        const dr = dropZone.getBoundingClientRect();
        if (clientX >= dr.left && clientX <= dr.right && clientY >= dr.top && clientY <= dr.bottom) {
          return { zone: 'raid-ground', viaZone: true, valid: true };
        }
      }
      // 2. Outside .inv-window -> Ground Drop
      const win = invOv.querySelector('.inv-window');
      if (win) {
        const wr = win.getBoundingClientRect();
        if (clientX < wr.left || clientX > wr.right || clientY < wr.top || clientY > wr.bottom) {
          return { zone: 'raid-ground', viaOutside: true, valid: true };
        }
      }
      // 3. Self Equipment Square Tiles (#inv-self-paperdoll [data-pd-slot])
      const pdSlots = invOv.querySelectorAll('#inv-self-paperdoll [data-pd-slot]');
      for (const sl of pdSlots) {
        const sr = sl.getBoundingClientRect();
        if (clientX >= sr.left && clientX <= sr.right && clientY >= sr.top && clientY <= sr.bottom) {
          const st = sl.dataset.pdSlot;
          if (drag.source === 'raid-equip' && drag.slotType === st) {
            return { zone: 'none' };
          }
          const kind = getGearKind(probeItem);
          const liveL = (window.GameEngine && GameEngine.getRaidLoadout) ? (GameEngine.getRaidLoadout() || {}) : {};
          const okDirect = kind === st;
          const okAttOnGun = st === 'weapon' && kind === 'attachment' && !!liveL.weaponId;
          const okAmmoOnGun = (st === 'weapon' || st === 'magazine') && kind === 'ammo' && !probeItem._rigPreloaded;
          return {
            zone: 'raid-equip',
            slotEl: sl,
            slotType: okAttOnGun ? 'attachment' : (okAmmoOnGun ? 'ammo' : st),
            visualSlot: st,
            valid: okDirect || okAttOnGun || okAmmoOnGun
          };
        }
      }
      // 4. Raid 2D Spatial Grids: rig, bag, safe, crate
      const raidTargets = [
        { type: 'rig', el: document.getElementById('grid-rig') },
        { type: 'bag', el: document.getElementById('grid-backpack') },
        { type: 'safe', el: document.getElementById('grid-safe') },
        { type: 'crate', el: document.getElementById('grid-container') }
      ];
      for (const rt of raidTargets) {
        const gEl = rt.el;
        const g = raidGridRef(rt.type);
        if (!gEl || !g || g.cols <= 0 || g.rows <= 0) continue;
        const gr = gEl.getBoundingClientRect();
        if (clientX < gr.left || clientX > gr.right || clientY < gr.top || clientY > gr.bottom) continue;
        const { gx, gy } = resolveCellCoordsFromGrid(gEl, '.raid-spatial-cell', clientX, clientY, g.cols, g.rows);
        if (rt.type === 'rig' && GameData.canItemGoInRig && !GameData.canItemGoInRig(probeItem)) {
          return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: false };
        }
        // Self-equipped gear can be dragged directly into bag or crate (or rig if magazine)
        if (drag.source === 'raid-equip') {
          if (rt.type === 'safe') return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: false };
          if (gx + w > g.cols || gy + h > g.rows) return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: false };
          const hitsEq = findOverlappingGridItems(g.items, gx, gy, w, h, null);
          return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: hitsEq.length === 0, mode: 'unequip-place' };
        }
        if (gx + w > g.cols || gy + h > g.rows) {
          return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: false };
        }
        if (rt.type === 'rig' && Array.isArray(g.pockets) && g.pockets.length) {
          let cx = 0;
          const pSegs = g.pockets.map(p => { const seg = { startCol: cx, endCol: cx + p.cols, rows: p.rows }; cx += p.cols; return seg; });
          if (!pSegs.some(p => gx >= p.startCol && gx + w <= p.endCol && gy + h <= p.rows)) {
            return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: false };
          }
        }
        const ignore = drag.source === ('raid-' + rt.type) ? drag.item : null;
        const hits = findOverlappingGridItems(g.items, gx, gy, w, h, ignore);
        if (hits.length === 0) return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: true, mode: 'place' };
        if (hits.length === 1 && hits[0] !== drag.item && GameStorage.tryMergeStackItems && GameStorage.tryMergeStackItems(hits[0], probeItem, true).ok) {
          return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: true, mode: 'merge', targetItem: hits[0] };
        }
        if (hits.length === 1 && canSwapBackToOrigin(drag, hits[0])) {
          return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: true, mode: 'swap', targetItem: hits[0] };
        }
        return { zone: 'raid-grid', raidType: rt.type, gridEl: gEl, gx, gy, w, h, valid: false };
      }
      return { zone: 'none' };
    }

    // B. Lobby Stash / Loadout Mode (#tab-stash)
    const s = GameStorage.get();

    const inside = el => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
    };

    // 0. 从身上拖下来：放进仓库任何位置都算卸下，头盔／护甲／枪可直接塞进背包
    if (drag.source === 'lobby-equip') {
      const bagGrid = document.getElementById('stash-backpack-grid');
      if (inside(bagGrid) && ['helmet', 'armor', 'weapon', 'magazine'].includes(drag.slotType)) {
        const { gx, gy } = resolveCellCoordsFromGrid(bagGrid, '.bag-cell', clientX, clientY, parseInt(bagGrid.dataset.cols, 10) || 2, parseInt(bagGrid.dataset.rows, 10) || 2);
        const ok = GameStorage.canPlaceInBackpackAt(probeItem, gx, gy, null);
        return { zone: 'backpack', unequip: true, gx, gy, w, h, valid: ok, mode: 'place', reason: ok ? '' : '放不下' };
      }
      if (inside(document.querySelector('#tab-stash .gx-vault-col'))) return { zone: 'lobby-unequip', target: 'stash', valid: true };
      return { zone: 'none' };
    }

    // 装备板：放在对应格子、别的格子或人物身上都会穿到正确位置；配件则装到主武器
    const board = document.getElementById('gear-board');
    if (inside(board)) {
      const norm = window.__normalizeStashGearItem ? window.__normalizeStashGearItem({ ...probeItem }) : probeItem;
      const itemType = norm.gearType || getGearKind(norm);
      if (itemType === 'attachment' && s.equippedWeapon && drag.source === 'stash') {
        return { zone: 'lobby-mount-part', slotEl: document.getElementById('pd-card-weapon'), target: s.equippedWeapon, valid: true };
      }
      const def = GEAR_SLOTS[itemType];
      if (def && norm.gearId) return { zone: 'equip', slotEl: document.getElementById('pd-card-' + def.key), slotType: itemType, valid: true };
      const over = [...board.querySelectorAll('.gx-slot')].find(inside);
      return over ? { zone: 'equip', slotEl: over, slotType: over.dataset.equipDrop, valid: false } : { zone: 'none' };
    }

    // 1. Tactical Chest Rig (#stash-rig-box)
    const rigBox = document.getElementById('stash-rig-box');
    const rigGridEl = rigBox && rigBox.querySelector('.rig-grid');
    if (rigBox && rigGridEl) {
      const rr = rigGridEl.getBoundingClientRect();
      if (clientX >= rr.left && clientX <= rr.right && clientY >= rr.top && clientY <= rr.bottom) {
        const cols = parseInt(rigGridEl.dataset.cols, 10) || 0;
        const rows = parseInt(rigGridEl.dataset.rows, 10) || 0;
        if (cols <= 0 || rows <= 0) return { zone: 'rig', valid: false, reason: '未装备胸挂' };
        const { gx, gy } = resolveCellCoordsFromGrid(rigGridEl, '.rig-cell', clientX, clientY, cols, rows);
        if (GameData.canItemGoInRig && !GameData.canItemGoInRig(probeItem)) {
          return { zone: 'rig', gx, gy, w, h, valid: false, reason: '胸挂只收弹匣、弹药和战术消耗品' };
        }
        const ignoreItem = drag.source === 'rig' ? drag.item : null;
        if (gx + w > cols || gy + h > rows) {
          return { zone: 'rig', gx, gy, w, h, valid: false, reason: '空间不足' };
        }
        if (GameStorage.pocketSpanValid && GameStorage.rigPockets && !GameStorage.pocketSpanValid(GameStorage.rigPockets(s), gx, gy, w, h)) {
          return { zone: 'rig', gx, gy, w, h, valid: false, reason: '跨隔层不可放' };
        }
        if (GameStorage.canPlaceInRigAt(probeItem, gx, gy, ignoreItem)) {
          return { zone: 'rig', gx, gy, w, h, valid: true, mode: 'place', reason: '' };
        }
        const hits = findOverlappingGridItems(s.rigItems, gx, gy, w, h, ignoreItem);
        if (hits.length === 1 && hits[0] !== drag.item && GameStorage.tryMergeStackItems && GameStorage.tryMergeStackItems(hits[0], probeItem, true).ok) {
          return { zone: 'rig', gx, gy, w, h, valid: true, mode: 'merge', targetItem: hits[0], reason: '' };
        }
        if (hits.length === 1 && canSwapBackToOrigin(drag, hits[0])) {
          return { zone: 'rig', gx, gy, w, h, valid: true, mode: 'swap', targetItem: hits[0], reason: '' };
        }
        return { zone: 'rig', gx, gy, w, h, valid: false, reason: '格子已占用' };
      }
    }

    // 2. Tactical Backpack 2D Grid (#stash-backpack-grid)
    const bagBox = document.getElementById('stash-backpack-box');
    const bagGridEl = document.getElementById('stash-backpack-grid');
    if (bagBox && bagGridEl) {
      const br = bagGridEl.getBoundingClientRect();
      if (clientX >= br.left && clientX <= br.right && clientY >= br.top && clientY <= br.bottom) {
        const cols = parseInt(bagGridEl.dataset.cols, 10) || 2;
        const rows = parseInt(bagGridEl.dataset.rows, 10) || 2;
        const { gx, gy } = resolveCellCoordsFromGrid(bagGridEl, '.bag-cell', clientX, clientY, cols, rows);
        const ignoreItem = drag.source === 'backpack' ? drag.item : null;
        if (gx + w > cols || gy + h > rows) {
          return { zone: 'backpack', gx, gy, w, h, valid: false, reason: '背包空间不足' };
        }
        if (GameStorage.canPlaceInBackpackAt(probeItem, gx, gy, ignoreItem)) {
          return { zone: 'backpack', gx, gy, w, h, valid: true, mode: 'place', reason: '' };
        }
        const hits = findOverlappingGridItems(s.backpackItems, gx, gy, w, h, ignoreItem);
        if (hits.length === 1 && hits[0] !== drag.item && GameStorage.tryMergeStackItems && GameStorage.tryMergeStackItems(hits[0], probeItem, true).ok) {
          return { zone: 'backpack', gx, gy, w, h, valid: true, mode: 'merge', targetItem: hits[0], reason: '' };
        }
        if (hits.length === 1 && canSwapBackToOrigin(drag, hits[0])) {
          return { zone: 'backpack', gx, gy, w, h, valid: true, mode: 'swap', targetItem: hits[0], reason: '' };
        }
        return { zone: 'backpack', gx, gy, w, h, valid: false, reason: '格子已占用' };
      }
    }

    // 4. Warehouse 2D Grid (#stash-items-grid) + Attachment-to-Stash-Weapon Mounting
    const stashGrid = document.getElementById('stash-items-grid');
    if (stashGrid) {
      const sr = stashGrid.getBoundingClientRect();
      if (clientX >= sr.left && clientX <= sr.right && clientY >= sr.top && clientY <= sr.bottom) {
        if (drag.source === 'stash' && probeItem.gearType === 'attachment' && document.elementsFromPoint) {
          const hitCard = document.elementsFromPoint(clientX, clientY).find(el => el && el.matches && el.matches('.stash-grid-item[data-stash-select-idx]') && el !== drag.srcEl);
          if (hitCard) {
            const wIdx = parseInt(hitCard.dataset.stashSelectIdx, 10);
            const wIt = s.stash[wIdx];
            if (wIt && wIt.gearType === 'weapon') {
              return { zone: 'lobby-mount-part', slotEl: hitCard, target: wIt, valid: true };
            }
          }
        }
        const cols = parseInt(stashGrid.dataset.cols, 10) || 10;
        const rows = parseInt(stashGrid.dataset.rows, 10) || 10;
        const { gx, gy } = resolveCellCoordsFromGrid(stashGrid, '.stash-bg-cell', clientX, clientY, cols, rows);
        const ignoreItem = drag.source === 'stash' ? drag.item : null;
        const inBounds = gx + w <= cols && gy + h <= rows;
        const hits = inBounds ? findOverlappingGridItems(s.stash, gx, gy, w, h, ignoreItem) : [];
        if (inBounds && hits.length === 0) {
          return { zone: 'stash', gx, gy, w, h, valid: true, mode: 'place' };
        }
        if (inBounds && hits.length === 1 && hits[0] !== drag.item && GameStorage.tryMergeStackItems && GameStorage.tryMergeStackItems(hits[0], probeItem, true).ok) {
          return { zone: 'stash', gx, gy, w, h, valid: true, mode: 'merge', targetItem: hits[0] };
        }
        if (drag.source !== 'stash') {
          return { zone: 'stash', gx, gy, w, h, valid: true, mode: 'auto' };
        }
        return { zone: 'stash', gx, gy, w, h, valid: false };
      }
    }

    return { zone: 'none' };
  }

  function paintRigDropFeedback(res, drag) {
    clearRigDropHighlight();
    const isRaidDrag = drag && (drag.source.startsWith('raid-') || drag.source === 'raid-equip');
    setRaidDropZoneVisual(isRaidDrag, res.zone === 'raid-ground');
    const rigBox = document.getElementById('stash-rig-box');
    const bagBox = document.getElementById('stash-backpack-box');
    if (rigBox && res.zone === 'rig') rigBox.classList.add('rig-drag-active');
    if (bagBox && res.zone === 'backpack') bagBox.classList.add('rig-drag-active');
    if (drag.ghost) {
      drag.ghost.classList.remove('valid', 'invalid');
      if (res.zone !== 'none') drag.ghost.classList.add(res.valid ? 'valid' : 'invalid');
    }
    if (res.zone === 'rig' && rigBox) {
      const gridEl = rigBox.querySelector('.rig-grid');
      const cols = parseInt((gridEl && gridEl.dataset.cols) || '0', 10);
      const rows = parseInt((gridEl && gridEl.dataset.rows) || '0', 10);
      if (gridEl && Number.isInteger(res.gx) && Number.isInteger(res.gy)) {
        const cls = res.valid ? 'rig-drop-valid' : 'rig-drop-invalid';
        const artCls = res.valid ? 'rig-art-drop-valid' : 'rig-art-drop-invalid';
        for (let y = 0; y < (res.h || 1); y++) {
          for (let x = 0; x < (res.w || 1); x++) {
            const cx = res.gx + x, cy = res.gy + y;
            if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
            const cell = gridEl.querySelector(`.rig-cell[data-gx="${cx}"][data-gy="${cy}"]`);
            if (cell) {
              cell.classList.add(cls, artCls);
              if (res.mode === 'merge' || res.mode === 'swap') cell.classList.add('zt-drop-merge');
            }
          }
        }
      }
      const reasonEl = rigBox.querySelector('#rig-drop-reason');
      if (reasonEl && !res.valid && res.reason) {
        reasonEl.innerHTML = `${uiIcon('ico-mag')}${uiIcon('ico-ammo')}${uiIcon('ico-med')}<span class="sr-only">${res.reason}</span>`;
        reasonEl.classList.remove('hidden');
      }
    } else if (res.zone === 'backpack' && bagBox) {
      const gridEl = document.getElementById('stash-backpack-grid');
      const cols = parseInt((gridEl && gridEl.dataset.cols) || '2', 10);
      const rows = parseInt((gridEl && gridEl.dataset.rows) || '2', 10);
      if (gridEl && Number.isInteger(res.gx) && Number.isInteger(res.gy)) {
        const cls = res.valid ? 'bag-drop-valid' : 'bag-drop-invalid';
        for (let y = 0; y < (res.h || 1); y++) {
          for (let x = 0; x < (res.w || 1); x++) {
            const cx = res.gx + x, cy = res.gy + y;
            if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
            const cell = gridEl.querySelector(`.bag-cell[data-gx="${cx}"][data-gy="${cy}"]`);
            if (cell) {
              cell.classList.add(cls);
              if (res.mode === 'merge' || res.mode === 'swap') cell.classList.add('zt-drop-merge');
            }
          }
        }
      }
    } else if (res.zone === 'stash' || res.zone === 'lobby-unequip') {
      const stashGrid = document.getElementById('stash-items-grid');
      if (stashGrid) {
        if (res.zone === 'lobby-unequip' || res.mode === 'auto') {
          stashGrid.classList.add('stash-drop-target-active');
        } else if (Number.isInteger(res.gx) && Number.isInteger(res.gy)) {
          const cols = parseInt(stashGrid.dataset.cols || '10', 10);
          const rows = parseInt(stashGrid.dataset.rows || '10', 10);
          const cls = res.valid ? 'zt-drop-valid' : 'zt-drop-invalid';
          for (let y = 0; y < (res.h || 1); y++) {
            for (let x = 0; x < (res.w || 1); x++) {
              const cx = res.gx + x, cy = res.gy + y;
              if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
              const cell = stashGrid.querySelector(`.stash-bg-cell[data-gx="${cx}"][data-gy="${cy}"]`);
              if (cell) {
                cell.classList.add(cls);
                if (res.mode === 'merge') cell.classList.add('zt-drop-merge');
              }
            }
          }
        }
      }
    } else if ((res.zone === 'equip' || res.zone === 'lobby-mount-part') && res.slotEl) {
      res.slotEl.classList.add(res.valid ? 'zt-drop-hover' : 'zt-drop-deny');
      if (res.zone === 'lobby-mount-part') res.slotEl.classList.add('part-drop');
    } else if (res.zone === 'raid-equip' && res.slotEl) {
      res.slotEl.classList.add(res.valid ? 'drop-target' : 'zt-drop-deny');
    } else if (res.zone === 'raid-grid' && res.gridEl) {
      const g = raidGridRef(res.raidType);
      if (g && Number.isInteger(res.gx) && Number.isInteger(res.gy)) {
        const cls = res.valid ? 'zt-drop-valid' : 'zt-drop-invalid';
        for (let y = 0; y < (res.h || 1); y++) {
          for (let x = 0; x < (res.w || 1); x++) {
            const cx = res.gx + x, cy = res.gy + y;
            if (cx < 0 || cy < 0 || cx >= g.cols || cy >= g.rows) continue;
            const cell = res.gridEl.querySelector(`.raid-spatial-cell[data-gx="${cx}"][data-gy="${cy}"]`);
            if (cell) {
              cell.classList.add(cls);
              if (res.mode === 'merge' || res.mode === 'swap') cell.classList.add('zt-drop-merge');
            }
          }
        }
      }
    }
  }

  function removeItemFromLobbySource(s, source, item) {
    const list = source === 'rig' ? s.rigItems : (source === 'backpack' ? s.backpackItems : (source === 'stash' ? s.stash : null));
    if (!Array.isArray(list) || !item) return null;
    const idx = GameStorage.findItemIdxByRefOrUid ? GameStorage.findItemIdxByRefOrUid(list, item) : list.indexOf(item);
    if (idx < 0) return null;
    return list.splice(idx, 1)[0];
  }

  function finishRigDrag(clientX, clientY) {
    const drag = rigDragState;
    if (!drag) return;
    rigDragState = null;
    if (drag.timer) clearTimeout(drag.timer);
    if (drag.srcEl) drag.srcEl.classList.remove('rig-dragging-src', 'rig-item-dragging', 'dragging');
    if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    const fab = document.getElementById('zt-drag-rotate-fab');
    if (fab) fab.classList.add('hidden');
    markDragTargets(null);
    clearRigDropHighlight();
    setRaidDropZoneVisual(false, false);
    const wasActive = !!drag.active;
    if (wasActive) _suppressClickUntil = performance.now() + 80;
    if (!wasActive) {
      if (_raidRerenderDeferred) { _raidRerenderDeferred = false; renderRaidGrids(); }
      return;
    }

    const res = evalRigDropAtPoint(clientX, clientY, drag);
    const s = GameStorage.get();
    const movedItem = { ...drag.item, w: drag.curW, h: drag.curH, rotated: drag.curRotated };
    const origPos = {
      gx: Number.isInteger(drag.item.gx) ? drag.item.gx : (Number.isInteger(drag.item._stashGx) ? drag.item._stashGx : 0),
      gy: Number.isInteger(drag.item.gy) ? drag.item.gy : (Number.isInteger(drag.item._stashGy) ? drag.item._stashGy : 0)
    };

    // ==================== 1. IN-RAID ATOMIC DROPS ====================
    if (drag.source === 'raid-equip') {
      if (res.zone === 'raid-ground') {
        if (window.GameEngine && GameEngine.unequipRaidGear && GameEngine.unequipRaidGear(drag.slotType, true)) {
          selectedRaidRef = null;
          if (GameAudio.uiClick) GameAudio.uiClick();
          renderRaidGrids();
        }
        return;
      }
      if (res.zone === 'raid-grid' && res.valid) {
        const dstGrid = raidGridRef(res.raidType);
        if (dstGrid && window.GameEngine && GameEngine.unequipRaidGear) {
          const ok = GameEngine.unequipRaidGear(drag.slotType, false, {
            targetGridRef: dstGrid, gx: res.gx, gy: res.gy, w: drag.curW, h: drag.curH, rotated: drag.curRotated
          });
          if (ok !== false) {
            selectedRaidRef = null;
            if (GameAudio.uiClick) GameAudio.uiClick();
            renderRaidGrids();
          }
        }
        return;
      }
      if (_raidRerenderDeferred) { _raidRerenderDeferred = false; renderRaidGrids(); }
      return;
    }

    if (drag.source.startsWith('raid-')) {
      const srcType = drag.source.slice(5);
      const srcGrid = raidGridRef(srcType);
      const srcItems = srcGrid ? srcGrid.items : null;

      if (res.zone === 'raid-ground') {
        if (!srcItems) return;
        if (srcType === 'crate' && curCrate && curCrate.isDroppedItem) {
          showDropBanner('📦 该物品已经在地面上');
          return;
        }
        const idx = findRaidItemIdx(srcItems, drag.item);
        if (idx < 0) { renderRaidGrids(); return; } // 嚴防來源不存在卻複製丟地
        const [removed] = srcItems.splice(idx, 1);
        const dropObj = { ...removed, w: drag.curW, h: drag.curH, rotated: drag.curRotated };
        if (window.GameEngine && GameEngine.dropItemToWorld) GameEngine.dropItemToWorld(dropObj);
        selectedRaidRef = null;
        if (srcType === 'crate' && curCrate && curCrate.isDroppedItem && curCrate.items.length === 0) {
          curCrate = null;
          if (window.GameEngine && GameEngine.cleanupEmptyDroppedCrates) GameEngine.cleanupEmptyDroppedCrates();
        }
        showDropBanner(`🗑️ 已将【${dropObj.name || '物品'}】丢弃到地面`);
        renderRaidGrids();
        return;
      }

      if (res.zone === 'raid-equip') {
        if (!res.valid || !srcItems) {
          if (_raidRerenderDeferred) { _raidRerenderDeferred = false; renderRaidGrids(); }
          return;
        }
        const idx = findRaidItemIdx(srcItems, drag.item);
        if (idx < 0) { renderRaidGrids(); return; }
        const realItem = srcItems[idx];
        const gearId = String(realItem.attId || realItem.gearId || realItem.unlockWeaponId || realItem.id || '').replace(/^gear_/, '').replace(/^att_/, '');
        if (!gearId || !window.GameEngine || !GameEngine.equipRaidGear) return;
        const extra = {
          forceEquip: true,
          skinId: realItem.skinId,
          mods: realItem.mods,
          name: realItem.name,
          carried: !!realItem.carried, fromRoom: !!realItem.fromRoom,
          modCarried: realItem.modCarried,
          attSlot: realItem.attSlot || (GameData.findAttachmentSlot ? GameData.findAttachmentSlot(gearId) : ''),
          rounds: realItem.rounds,
          ammoCount: realItem.ammoCount ?? realItem.ammoAmt,
          ammoAmt: realItem.ammoAmt ?? realItem.ammoCount,
          _rigPreloaded: !!realItem._rigPreloaded
        };
        const [removed] = srcItems.splice(idx, 1);
        const ok = GameEngine.equipRaidGear(res.slotType, gearId, extra);
        if (!ok) {
          srcItems.splice(idx, 0, removed);
        } else {
          selectedRaidRef = null;
          if (srcType === 'crate' && curCrate && curCrate.isDroppedItem && curCrate.items.length === 0) {
            curCrate = null;
            if (GameEngine.cleanupEmptyDroppedCrates) GameEngine.cleanupEmptyDroppedCrates();
          }
          if (GameAudio.lootReveal) GameAudio.lootReveal('gold');
          else if (GameAudio.uiClick) GameAudio.uiClick();
        }
        renderRaidGrids();
        return;
      }

      if (res.zone === 'raid-grid') {
        if (!res.valid || !srcGrid) {
          if (_raidRerenderDeferred) { _raidRerenderDeferred = false; renderRaidGrids(); }
          return;
        }
        const dstGrid = raidGridRef(res.raidType);
        if (!dstGrid) return;

        // 同格原位未旋轉 → no-op
        if (srcGrid === dstGrid && res.mode === 'place' && res.gx === origPos.gx && res.gy === origPos.gy && drag.curW === drag.item.w && drag.curH === drag.item.h && !!drag.curRotated === !!drag.item.rotated) {
          if (_raidRerenderDeferred) { _raidRerenderDeferred = false; renderRaidGrids(); }
          return;
        }

        if (res.mode === 'merge' && res.targetItem) {
          const sIdx = findRaidItemIdx(srcGrid.items, drag.item);
          const tIdx = findRaidItemIdx(dstGrid.items, res.targetItem);
          if (sIdx < 0 || tIdx < 0) { renderRaidGrids(); return; }
          const realSrc = srcGrid.items[sIdx];
          const realDst = dstGrid.items[tIdx];
          if (realSrc === realDst || (realSrc.uid && realSrc.uid === realDst.uid)) { renderRaidGrids(); return; }
          const mr = GameStorage.tryMergeStackItems(realDst, realSrc, false);
          if (mr && mr.ok && mr.consumedAll) {
            const curS = findRaidItemIdx(srcGrid.items, realSrc);
            if (curS >= 0) srcGrid.items.splice(curS, 1);
          }
        } else if (res.mode === 'swap' && res.targetItem) {
          const sIdx = findRaidItemIdx(srcGrid.items, drag.item);
          const tIdx = findRaidItemIdx(dstGrid.items, res.targetItem);
          if (sIdx < 0 || tIdx < 0) { renderRaidGrids(); return; }
          const realSrc = srcGrid.items[sIdx];
          const realDst = dstGrid.items[tIdx];
          if (realSrc === realDst || (realSrc.uid && realSrc.uid === realDst.uid)) { renderRaidGrids(); return; }
          // 二次確認交換後無與第三方重疊，保證嚴格守恆
          const dstConflict = findOverlappingGridItems(dstGrid.items, res.gx, res.gy, drag.curW, drag.curH, realSrc, realDst);
          const srcConflict = findOverlappingGridItems(srcGrid.items, origPos.gx, origPos.gy, Math.max(1, realDst.w || 1), Math.max(1, realDst.h || 1), realSrc, realDst);
          if (dstConflict.length || srcConflict.length) { renderRaidGrids(); return; }
          srcGrid.items.splice(sIdx, 1);
          const tIdx2 = findRaidItemIdx(dstGrid.items, realDst);
          if (tIdx2 < 0) { srcGrid.items.splice(sIdx, 0, realSrc); renderRaidGrids(); return; }
          dstGrid.items.splice(tIdx2, 1);
          srcGrid.items.push({ ...realDst, gx: origPos.gx, gy: origPos.gy, searched: true });
          dstGrid.items.push({ ...realSrc, w: drag.curW, h: drag.curH, rotated: drag.curRotated, gx: res.gx, gy: res.gy, searched: true });
        } else {
          const sIdx = findRaidItemIdx(srcGrid.items, drag.item);
          if (sIdx < 0) { renderRaidGrids(); return; }
          const realSrc = srcGrid.items[sIdx];
          const conflict = findOverlappingGridItems(dstGrid.items, res.gx, res.gy, drag.curW, drag.curH, srcGrid === dstGrid ? realSrc : null);
          if (conflict.length) { renderRaidGrids(); return; }
          srcGrid.items.splice(sIdx, 1);
          dstGrid.items.push({ ...realSrc, w: drag.curW, h: drag.curH, rotated: drag.curRotated, gx: res.gx, gy: res.gy, searched: true });
        }
        if (srcType === 'crate' && curCrate && curCrate.isDroppedItem && curCrate.items.length === 0) {
          curCrate = null;
          if (window.GameEngine && GameEngine.cleanupEmptyDroppedCrates) GameEngine.cleanupEmptyDroppedCrates();
        }
        if (GameAudio.uiClick) GameAudio.uiClick();
        renderRaidGrids();
        return;
      }

      if (_raidRerenderDeferred) { _raidRerenderDeferred = false; renderRaidGrids(); }
      return;
    }

    // ==================== 2. LOBBY ATOMIC DROPS ====================
    if (res.zone === 'lobby-unequip' && drag.source === 'lobby-equip') {
      if (takeOffSlot(drag.slotType)) {
        GameStorage.save(); GameAudio.uiClick(); refreshLobby();
      }
      return;
    }
    if (drag.source === 'lobby-equip') {
      if (res.zone !== 'backpack' || !res.valid || !GameStorage.unequipToStash(drag.slotType)) return;
      // 刚卸下的那件一定在仓库末尾，再搬进背包；搬不进就留在仓库
      GameStorage.atomicMoveLobbyItem({ source: 'stash', item: s.stash[s.stash.length - 1], targetZone: 'backpack', gx: res.gx, gy: res.gy, w: drag.curW, h: drag.curH, rotated: drag.curRotated, mode: 'place' });
      GameStorage.save(); GameAudio.uiClick(); refreshLobby();
      return;
    }
    if (res.zone === 'lobby-mount-part' && res.valid && res.target) {
      mountPartOn(res.target, drag.item);
      return;
    }
    if ((res.zone === 'rig' || res.zone === 'backpack' || res.zone === 'stash') && res.valid) {
      if (GameStorage.atomicMoveLobbyItem) {
        const mv = GameStorage.atomicMoveLobbyItem({
          source: drag.source,
          item: drag.item,
          targetZone: res.zone,
          gx: res.gx,
          gy: res.gy,
          w: drag.curW,
          h: drag.curH,
          rotated: drag.curRotated,
          mode: res.mode || 'place',
          targetItem: res.targetItem || null
        });
        if (mv && mv.ok && !mv.noop) {
          GameStorage.save(); GameAudio.uiClick(); refreshLobby();
        }
      }
      return;
    }
    if (res.zone === 'equip' && res.valid) {
      if (drag.source === 'stash') {
        const sIdx = GameStorage.findItemIdxByRefOrUid ? GameStorage.findItemIdxByRefOrUid(s.stash, drag.item) : s.stash.indexOf(drag.item);
        if (sIdx >= 0 && window.__equipPhysicalItemFromStash && window.__equipPhysicalItemFromStash(res.slotType, sIdx)) {
          GameStorage.save(); GameAudio.uiClick(); refreshLobby();
        }
      } else if (res.slotType === 'ammo') {
        // 弹药留在原处，只是设为出击用弹
        s.equippedAmmo = drag.item.gearId;
        GameStorage.save(); GameAudio.uiClick(); refreshLobby();
      } else {
        const removed = removeItemFromLobbySource(s, drag.source, drag.item);
        if (removed) {
          const norm = window.__normalizeStashGearItem ? window.__normalizeStashGearItem(removed) : removed;
          if (norm.gearId && norm.gearType === res.slotType) {
            // 弹匣格只记型号，匣里剩的子弹先退回仓库
            const left = Number(norm.rounds) || 0, aid = norm.loadedAmmoId || norm.ammoId;
            if (norm.gearType === 'magazine' && left > 0 && aid) GameStorage.addAmmoToStash(aid, left, { equip: false });
            GameStorage.wearGear(res.slotType, norm);
            GameStorage.save(); GameAudio.uiClick(); refreshLobby();
          } else {
            // 異常不合規時退回倉庫，絕不丟失
            GameStorage.addItemToStash(removed);
            GameStorage.save(); refreshLobby();
          }
        }
      }
    }
  }

  function attachRigPointerDragSource(el, getPayload) {
    if (!el || el.dataset.rigDragBound === '1') return;
    el.dataset.rigDragBound = '1';
    bindGlobalSpatialRotateControls();
    el.draggable = false;
    el.addEventListener('dragstart', ev => { ev.preventDefault(); });
    el.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
        if (e.button === 2 && rigDragState && rigDragState.active) {
          e.preventDefault();
          rotateActiveSpatialDrag();
        }
        return;
      }
      if (e.target && e.target.closest && e.target.closest('button, select, input, option')) return;
      // 若已有未清理拖曳殘留，立刻先終止再起新拖曳
      if (rigDragState) cancelActiveSpatialDrag();
      const payload = getPayload();
      if (!payload || !payload.item) return;
      const isTouch = e.pointerType === 'touch';
      if (!isTouch) e.preventDefault();
      const drag = {
        ...payload,
        srcEl: el,
        pointerId: e.pointerId,
        isTouch,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        curW: Math.max(1, payload.item.w || 1),
        curH: Math.max(1, payload.item.h || 1),
        curRotated: !!payload.item.rotated,
        active: false,
        ghost: null,
        timer: null,
        cleanupListeners: null
      };
      rigDragState = drag;

      const activate = (cx, cy) => {
        if (rigDragState !== drag || drag.active) return;
        hideZeroTextTooltip();
        drag.active = true;
        drag.lastX = cx;
        drag.lastY = cy;
        el.classList.add(drag.source === 'rig' ? 'rig-item-dragging' : 'rig-dragging-src');
        drag.ghost = buildRigDragGhost(drag.item, drag.curW, drag.curH, drag.curRotated);
        placeDragGhost(drag, cx, cy);
        markDragTargets(drag.item);
        if (drag.isTouch && navigator.vibrate) { try { navigator.vibrate(12); } catch {} }
        if (el.closest('#tab-stash')) requestAnimationFrame(() => tickDragScroll(drag));
        if (drag.curW !== drag.curH) {
          const fab = document.getElementById('zt-drag-rotate-fab');
          if (fab) fab.classList.remove('hidden');
        }
        paintRigDropFeedback(evalRigDropAtPoint(cx, cy, drag), drag);
      };

      if (isTouch) {
        drag.timer = setTimeout(() => activate(drag.startX, drag.startY), 190);
      }

      const onMove = ev => {
        if (rigDragState !== drag || ev.pointerId !== drag.pointerId) return;
        const dx = ev.clientX - drag.startX;
        const dy = ev.clientY - drag.startY;
        if (!drag.active) {
          if (drag.isTouch && !drag.instant) {
            if (Math.hypot(dx, dy) > 10) {
              if (drag.timer) clearTimeout(drag.timer);
              cleanupListeners();
              rigDragState = null;
            }
            return;
          }
          if (Math.hypot(dx, dy) >= 5) activate(ev.clientX, ev.clientY);
          else return;
        }
        ev.preventDefault();
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
        placeDragGhost(drag, ev.clientX, ev.clientY);
        paintRigDropFeedback(evalRigDropAtPoint(ev.clientX, ev.clientY, drag), drag);
      };

      const cleanupListeners = () => {
        window.removeEventListener('pointermove', onMove, { passive: false });
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
      };
      drag.cleanupListeners = cleanupListeners;
      const onUp = ev => {
        if (ev.pointerId !== drag.pointerId) return;
        cleanupListeners();
        finishRigDrag(ev.clientX, ev.clientY);
      };
      const onCancel = ev => {
        if (ev.pointerId !== drag.pointerId) return;
        cancelActiveSpatialDrag();
      };

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    });
  }

  function renderRigBox() {
    const box = document.getElementById('stash-rig-box');
    if (!box) return;
    const s = GameStorage.get();
    if (GameStorage.settleRig) GameStorage.settleRig(s);
    const curRig = (s.equippedRig && GameData.TACTICAL_RIGS) ? GameData.TACTICAL_RIGS[s.equippedRig] : null;
    const p = GameStorage.getRaidAmmoPlan();
    const rigItems = Array.isArray(s.rigItems) ? s.rigItems : [];
    const magCount = rigItems.filter(it => it && it.gearType === 'magazine').length;
    const rigRounds = (p.rigMagRounds || 0) + (p.rigLooseAmmo || 0);
    const ver = GameData.APP_BUILD || 284;

    if (!curRig) {
      box.innerHTML = `
        <div class="zt-container-head">
          <span class="zt-head-icon-wrap">
            <img class="zt-svg-mark" src="icons/戰術物資/胸掛.svg?v=${ver}" alt="" data-icon-fallback="ico-rig" onerror="window.GameAssetUI&&GameAssetUI.onError(this)" />
            <b class="zt-cap-num">0/0</b>
          </span>
          <span class="zt-head-actions">
            <button type="button" class="btn-amber zt-icon-btn" data-quick-buy="rig" aria-label="购买胸挂">${uiIcon('ico-plus')}</button>
            <b class="zt-dim-badge">0×0</b>
          </span>
        </div>
        <div class="rig-grid rig-pockets-deck rig-art-grid" data-cols="0" data-rows="0" style="min-height:48px;align-items:center;justify-content:center;opacity:0.55;">
          ${uiIcon('ico-rig')}
        </div>
        <div id="rig-drop-reason" class="rig-drop-reason hidden"></div>`;
    } else {
      const cols = curRig.cols;
      const rows = curRig.rows;
      const totalCells = cols * rows;
      const usedCells = rigItems.reduce((sum, it) => sum + Math.max(1, (it.w || 1) * (it.h || 1)), 0);
      const pockets = GameStorage.rigPockets ? GameStorage.rigPockets(s) : [{ index: 0, startCol: 0, endCol: cols, cols, rows }];
      const vp = (window.getGameViewportSize && window.getGameViewportSize()) || { width: window.innerWidth, height: window.innerHeight };
      const rCellPx = vp.width <= 640 ? 38 : (vp.height <= 500 ? 30 : 38);

      const pocketsHtml = pockets.map(pk => {
        let pkCells = '';
        for (let r = 0; r < pk.rows; r++) {
          for (let c = 0; c < pk.cols; c++) {
            const gx = pk.startCol + c, gy = r;
            pkCells += `<i class="rig-cell rig-art-slot" data-gx="${gx}" data-gy="${gy}" data-pocket="${pk.index}" style="grid-column:${c + 1};grid-row:${r + 1};"></i>`;
          }
        }
        const pkItems = rigItems.map((it, idx) => ({ it, idx }))
          .filter(({ it }) => it && (it.gx || 0) >= pk.startCol && (it.gx || 0) < pk.endCol)
          .map(({ it, idx }) => {
            const rMeta = resolveItemRarity(it);
            const localX = (it.gx || 0) - pk.startCol;
            const w = Math.max(1, it.w || 1), h = Math.max(1, it.h || 1);
            const isSel = selectedContainerRef.source === 'rig' && selectedContainerRef.index === idx;
            return `<div class="rig-item zt-grid-item ${it.gearType || ''} rarity-${rMeta.key} ${it.rotated ? 'is-rotated' : ''} ${isSel ? 'selected' : ''}" data-tier="${rMeta.key}" data-rig-idx="${idx}" data-rig-uid="${it.uid || ''}" style="grid-column:${localX + 1}/span ${w};grid-row:${(it.gy || 0) + 1}/span ${h};">
              ${buildZeroTextCardInner(it, w, h, 'rig_' + idx)}
            </div>`;
          }).join('');
        return `<div class="rig-pocket-group" data-pocket-idx="${pk.index}" style="grid-template-columns:repeat(${pk.cols},${rCellPx}px);grid-template-rows:repeat(${pk.rows},${rCellPx}px);">${pkCells}${pkItems}</div>`;
      }).join('');

      box.innerHTML = `
        <div class="zt-container-head">
          <span class="zt-head-icon-wrap">
            <img class="zt-svg-mark" src="icons/戰術物資/胸掛.svg?v=${ver}" alt="" data-icon-fallback="ico-rig" onerror="window.GameAssetUI&&GameAssetUI.onError(this)" />
            <b class="zt-cap-num">${usedCells}/${totalCells}</b>
          </span>
          <span class="zt-head-actions">
            <span class="zt-num-chip">${uiIcon('ico-mag')}<b>${magCount}</b></span>
            <span class="zt-num-chip">${uiIcon('ico-ammo')}<b>${rigRounds}</b></span>
            <b class="zt-dim-badge">${cols}×${rows}</b>
          </span>
        </div>
        <div class="rig-grid rig-pockets-deck rig-art-grid" data-cols="${cols}" data-rows="${rows}">
          ${pocketsHtml}
        </div>
        <div id="rig-drop-reason" class="rig-drop-reason hidden"></div>`;

      if (window.GameModels && GameModels.hydrateItemThumbs) {
        GameModels.hydrateItemThumbs(box, wrap => {
          const k = String(wrap.dataset.thumbKey || '');
          const i = k.startsWith('rig_') ? parseInt(k.slice(4), 10) : parseInt(k, 10);
          return Number.isFinite(i) ? rigItems[i] : null;
        });
      }

      box.querySelectorAll('.rig-item[data-rig-idx]').forEach(el => {
        const idx = parseInt(el.dataset.rigIdx, 10);
        bindZeroTextTooltip(el, () => (GameStorage.get().rigItems || [])[idx]);
        attachRigPointerDragSource(el, () => ({ source: 'rig', index: idx, item: GameStorage.get().rigItems[idx] }));
        el.addEventListener('click', () => {
          selectedContainerRef = { source: 'rig', index: idx };
          document.querySelectorAll('#tab-stash .zt-grid-item.selected').forEach(n => n.classList.remove('selected'));
          el.classList.add('selected');
          GameAudio.uiClick();
          const bar = document.getElementById('stash-selected-bar');
          if (bar) renderStashTab();
        });
        el.addEventListener('dblclick', () => {
          const it = (GameStorage.get().rigItems || [])[idx];
          if (it) openItem3DInspect(it);
        });
      });
    }
  }

  const GUNSMITH_PRESET_MAX = 12;
  const gunsmithDrafts = {};
  let gunsmithBuyNewMode = false;

  function gsEscapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getGunsmithEquippedMods(wid) {
    return { ...GameData.emptyMods(), ...GameStorage.getWeaponMods(wid) };
  }

  function getGunsmithActiveMods(wid) {
    if (gunsmithDrafts[wid]) return { ...GameData.emptyMods(), ...gunsmithDrafts[wid] };
    return getGunsmithEquippedMods(wid);
  }

  function isGunsmithDraftDirty(wid) {
    if (!gunsmithDrafts[wid]) return false;
    const eq = getGunsmithEquippedMods(wid);
    const dr = getGunsmithActiveMods(wid);
    return GameData.MOD_SLOTS.some(sl => (dr[sl] || 'none') !== (eq[sl] || 'none'));
  }

  function setGunsmithDraftSlot(wid, slotKey, modId) {
    const base = gunsmithDrafts[wid] ? { ...gunsmithDrafts[wid] } : getGunsmithEquippedMods(wid);
    base[slotKey] = modId || 'none';
    const eq = getGunsmithEquippedMods(wid);
    const dirty = GameData.MOD_SLOTS.some(sl => (base[sl] || 'none') !== (eq[sl] || 'none'));
    if (dirty) gunsmithDrafts[wid] = base;
    else delete gunsmithDrafts[wid];
  }

  function applyGunsmithDraftObject(wid, modsObj) {
    const next = GameData.emptyMods();
    GameData.MOD_SLOTS.forEach(sl => {
      const mid = (modsObj && modsObj[sl]) || 'none';
      next[sl] = GameData.getAttachment(sl, mid) ? mid : 'none';
    });
    const eq = getGunsmithEquippedMods(wid);
    const dirty = GameData.MOD_SLOTS.some(sl => (next[sl] || 'none') !== (eq[sl] || 'none'));
    if (dirty) gunsmithDrafts[wid] = next;
    else delete gunsmithDrafts[wid];
  }

  function clearGunsmithDraft(wid) {
    delete gunsmithDrafts[wid];
  }

  function encodeGunsmithCode(preset) {
    if (!preset || !GameData.WEAPONS[preset.weaponId]) return '';
    const nonNone = {};
    GameData.MOD_SLOTS.forEach(sl => {
      const mid = preset.mods && preset.mods[sl];
      if (mid && mid !== 'none' && GameData.getAttachment(sl, mid)) nonNone[sl] = mid;
    });
    const payload = { n: String(preset.name || '').slice(0, 14), w: preset.weaponId, m: nonNone };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'EEGS1-' + b64;
  }

  function decodeGunsmithCode(codeStr) {
    try {
      const raw = String(codeStr || '').trim();
      if (!raw.startsWith('EEGS1-')) return null;
      let b64 = raw.slice(6).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const jsonStr = decodeURIComponent(escape(atob(b64)));
      const data = JSON.parse(jsonStr);
      if (!data || typeof data !== 'object' || !data.w || !GameData.WEAPONS[data.w]) return null;
      const mods = GameData.emptyMods();
      if (data.m && typeof data.m === 'object') {
        GameData.MOD_SLOTS.forEach(sl => {
          const mid = data.m[sl];
          if (mid && mid !== 'none' && GameData.getAttachment(sl, mid)) mods[sl] = mid;
        });
      }
      const wShort = (GameData.WEAPONS[data.w].name || data.w).split(' ')[0];
      let name = String(data.n || `${wShort} 导入方案`).trim().slice(0, 14) || `${wShort} 导入方案`;
      if (window.GameData && ((GameData.isBlockedNickname && GameData.isBlockedNickname(name)) || (GameData.containsSensitiveWord && GameData.containsSensitiveWord(name)))) {
        name = `${wShort} 导入方案`;
      }
      return { name, weaponId: data.w, mods };
    } catch {
      return null;
    }
  }

  function filterPresetModsForZone(weaponId, rawMods, isBombZone, save) {
    const curLv = GameData.getWeaponLevelInfo ? GameData.getWeaponLevelInfo((save.weaponXp && save.weaponXp[weaponId]) || 0).lv : 1;
    const appliedMods = GameData.emptyMods();
    const skippedLocked = [];
    GameData.MOD_SLOTS.forEach(sk => {
      const mid = rawMods && rawMods[sk];
      if (!mid || mid === 'none') return;
      const att = GameData.ATTACHMENTS && GameData.ATTACHMENTS[sk] && GameData.ATTACHMENTS[sk][mid];
      if (!att) return;
      if (isBombZone && att.reqLv && curLv < att.reqLv) {
        skippedLocked.push(`${att.name}(需Lv.${att.reqLv})`);
        return;
      }
      appliedMods[sk] = mid;
    });
    return { appliedMods, skippedLocked };
  }

  function formatGunsmithBillText(quote) {
    const lines = [];
    if (quote.weaponSource === 'buy' && quote.weaponPrice > 0) {
      lines.push(`· 裸枪：${quote.weaponName} ✦${quote.weaponPrice.toLocaleString()}`);
    } else if (quote.weaponSource === 'stash') {
      lines.push(`· 裸枪：从仓库调出 ${quote.weaponName}（免费）`);
    }
    quote.missingParts.forEach(m => {
      lines.push(`· 配件：${m.name} ✦${m.price.toLocaleString()}`);
    });
    if (quote.stashParts.length) {
      lines.push(`· 复用仓库库存配件 ×${quote.stashParts.length}（免费）`);
    }
    return lines.join('\n');
  }

  function renderGunsmithMods() {
    const panel = document.getElementById('workshop-mods-panel');
    if (!panel) return;
    const save = GameStorage.get();
    const curMods = getGunsmithEquippedMods(skinWeaponId);
    const draftMods = getGunsmithActiveMods(skinWeaponId);
    const dirty = isGunsmithDraftDirty(skinWeaponId);
    const slotLabels = {
      optic:  '瞄具',
      rail:   '战术磁轨',
      barrel: '枪管',
      muzzle: '枪口',
      grip:   '下挂握把',
      mag:    '弹匣',
      stock:  '枪托'
    };

    const isBombZone = (activeHubZone === 'bomb');
    const presets = Array.isArray(save.gunsmithPresets) ? save.gunsmithPresets : [];
    const wXpMap = save.weaponXp || {};
    const wLvInfo = GameData.getWeaponLevelInfo ? GameData.getWeaponLevelInfo(wXpMap[skinWeaponId] || 0) : { lv: 1, curXp: 0, nextNeed: 100, maxLv: 10 };
    const wDispName = GameData.getWeaponDisplayName ? GameData.getWeaponDisplayName(skinWeaponId, save) : skinWeaponId;
    const freeRenameUsed = !!(save.weaponFreeRenameUsed && save.weaponFreeRenameUsed[skinWeaponId]);
    const xpCards = save.weaponXpCards != null ? save.weaponXpCards : 0;
    const hasCustomGlb = window.GameGLB && GameGLB.hasCustom('weapon_' + skinWeaponId);
    const lvPct = wLvInfo.nextNeed > 0 ? Math.min(100, Math.round((wLvInfo.curXp / wLvInfo.nextNeed) * 100)) : 100;
    const renameBtnLabel = wLvInfo.lv < 5
      ? 'Lv.5 改名'
      : (!freeRenameUsed ? '免费改名' : '改名 (✦8,000)');

    const autoQuote = GameStorage.quoteGunsmithBuild(skinWeaponId, draftMods, { mode: isBombZone ? 'mods_only' : 'auto' });
    const hasExistingGun = !isBombZone && autoQuote && autoQuote.weaponSource !== 'buy';
    if (!hasExistingGun && gunsmithBuyNewMode) gunsmithBuyNewMode = false;
    const quote = GameStorage.quoteGunsmithBuild(skinWeaponId, draftMods, {
      mode: isBombZone ? 'mods_only' : (gunsmithBuyNewMode ? 'buy_new' : 'auto')
    }) || { weaponId: skinWeaponId, weaponName: wDispName, weaponSource: 'equipped', weaponPrice: 0, parts: [], missingParts: [], stashParts: [], modsCost: 0, totalCost: 0, hasChanges: false };
    const buyNewQuote = isBombZone ? null : GameStorage.quoteGunsmithBuild(skinWeaponId, draftMods, { mode: 'buy_new' });
    const credits = save.credits || 0;
    const canAfford = credits >= quote.totalCost;
    const ownBadgeCls = quote.weaponSource === 'equipped' ? 'equipped' : (quote.weaponSource === 'stash' ? 'stash' : 'buy');
    const ownBadgeTxt = isBombZone
      ? '5v5 爆破改枪'
      : (quote.weaponSource === 'equipped' ? '已装配在身' : (quote.weaponSource === 'stash' ? '仓库有现货' : (gunsmithBuyNewMode ? '另购全新枪' : '未持有 · 需购裸枪')));

    const xpMasteryHtml = isBombZone ? `
      <div class="mod-group stitch-preset-group">
        <div class="mod-group-title" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;color:#f1f5f9;">
          <span>5v5 爆破专属 · <b>${gsEscapeHtml(wDispName)}</b> · <b style="color:#e8a838;">Lv.${wLvInfo.lv}/${wLvInfo.maxLv}</b> · 经验卡 <b>${xpCards}</b></span>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button id="btn-use-wxp-card" class="btn-amber sm" style="padding:3px 8px;font-size:10.5px;">+100XP</button>
            <button id="btn-buy-wxp-card" class="btn-outline sm" style="padding:3px 7px;font-size:10.5px;">买卡 ✦3,500</button>
            <button id="btn-rename-weapon" class="btn-outline sm" style="padding:3px 7px;font-size:10.5px;">${renameBtnLabel}</button>
            <button id="btn-open-weapon-lb" class="btn-outline sm" style="padding:3px 7px;font-size:10.5px;">枪械榜</button>
            <button id="btn-import-glb" class="btn-outline sm" style="padding:3px 7px;font-size:10.5px;" title="导入本地自定义枪械模型（.glb）">${hasCustomGlb ? '更换模型' : '自定义模型'}</button>
            ${hasCustomGlb ? '<button id="btn-reset-glb" class="btn-outline sm" style="padding:3px 7px;font-size:10.5px;color:#f87171;">还原</button>' : ''}
          </div>
        </div>
        <div style="height:3px;border-radius:2px;background:rgba(255,255,255,0.08);overflow:hidden;margin:4px 0;">
          <div style="height:100%;width:${lvPct}%;background:#e8a838;"></div>
        </div>
        <input id="inp-glb-file" type="file" accept=".glb" style="display:none;" />
      </div>` : `<input id="inp-glb-file" type="file" accept=".glb" style="display:none;" />`;

    const billChips = [];
    if (quote.weaponSource === 'buy' && quote.weaponPrice > 0) {
      billChips.push(`<span class="gs-bill-chip buy">🔫 裸枪 ✦${quote.weaponPrice.toLocaleString()}</span>`);
    } else if (quote.weaponSource === 'stash') {
      billChips.push(`<span class="gs-bill-chip stash">📦 调取仓库现货（免枪钱）</span>`);
    }
    quote.missingParts.forEach(m => {
      billChips.push(`<span class="gs-bill-chip buy">${gsEscapeHtml(m.name)} ✦${m.price.toLocaleString()}</span>`);
    });
    if (quote.stashParts.length) {
      billChips.push(`<span class="gs-bill-chip stash">仓库免费复用 ×${quote.stashParts.length}</span>`);
    }
    const billHtml = billChips.length
      ? billChips.join('')
      : `<span class="gs-bill-chip ok">自由点击下方配件即可免费 3D 试配预览 · 改完一键买下</span>`;

    const canApplyEquip = quote.hasChanges || (quote.weaponSource !== 'equipped' && !isBombZone);
    const buyEquipLabel = !canApplyEquip
      ? '✓ 已装配当前配置'
      : (quote.totalCost > 0
        ? `🛒 一键买下并装配 · ✦${quote.totalCost.toLocaleString()}`
        : '✅ 免费应用并装配');

    const checkoutHtml = `
      <div class="gs-checkout-bar ${dirty ? 'dirty' : ''}">
        <div class="gs-checkout-head">
          <div class="gs-checkout-head-left">
            <b>${gsEscapeHtml(wDispName)}</b>
            <span class="gs-own-badge ${ownBadgeCls}">${ownBadgeTxt}</span>
            ${dirty ? '<span class="gs-draft-badge">试配未结账</span>' : ''}
          </div>
          <div class="gs-checkout-head-right">
            ${hasExistingGun ? `<button id="btn-gs-toggle-buynew" class="btn-outline sm" style="padding:2px 7px;font-size:10px;">${gunsmithBuyNewMode ? '切回改现有枪' : '切换买全新枪'}</button>` : ''}
            <span style="color:#fbbf24;font-weight:700;">✦${credits.toLocaleString()}</span>
          </div>
        </div>
        <div class="gs-bill-items">${billHtml}</div>
        <div class="gs-checkout-actions">
          <button id="btn-gs-buy-equip" class="btn-amber sm gs-buy-btn ${quote.totalCost > 0 && !canAfford ? 'insufficient' : ''}" ${!canApplyEquip ? 'disabled' : ''}>${buyEquipLabel}</button>
          ${buyNewQuote ? `<button id="btn-gs-buy-stash" class="btn-outline sm" style="padding:5px 9px;font-size:10.5px;" title="不覆盖身上现有武器，直接买一把全新改装枪放入仓库">📦 买新枪入库 ✦${buyNewQuote.totalCost.toLocaleString()}</button>` : ''}
          <button id="btn-save-gs-preset" class="btn-outline sm" style="padding:5px 9px;font-size:10.5px;">💾 存为方案</button>
          <button id="btn-gs-reset-draft" class="btn-outline sm" style="padding:5px 8px;font-size:10.5px;" ${!dirty ? 'disabled' : ''}>↺ 还原</button>
          <button id="btn-gs-strip-draft" class="btn-outline sm" style="padding:5px 8px;font-size:10.5px;">🧹 裸枪</button>
        </div>
      </div>`;

    const presetsHtml = xpMasteryHtml + checkoutHtml + `
      <div class="mod-group stitch-preset-group">
        <div class="mod-group-title" style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;color:#e8a838;">
          <span>改枪方案 (${presets.length}/${GUNSMITH_PRESET_MAX})</span>
          <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
            ${!isBombZone ? `<button id="btn-import-glb" class="btn-outline sm" style="padding:3px 8px;font-size:10.5px;" title="导入本地自定义枪械模型（.glb）">${hasCustomGlb ? '更换模型' : '自定义模型'}</button>${hasCustomGlb ? '<button id="btn-reset-glb" class="btn-outline sm" style="padding:3px 7px;font-size:10.5px;color:#f87171;">还原</button>' : ''}` : ''}
            <button id="btn-import-gs-code" class="btn-outline sm" style="padding:3px 8px;font-size:10.5px;">📥 导入方案码</button>
          </div>
        </div>
        <div class="gs-preset-list">
          ${presets.length ? presets.map((p, i) => {
            const wObj = GameData.WEAPONS && GameData.WEAPONS[p.weaponId];
            const wShort = wObj ? wObj.name.split(' ')[0] : p.weaponId;
            return `
            <div class="gs-preset-card">
              <span class="gs-preset-wtag">${gsEscapeHtml(wShort)}</span>
              <button class="gs-preset-name" data-preview-preset="${i}" title="点击载入 3D 试配预览（不扣款）">${gsEscapeHtml(p.name)}</button>
              <div class="gs-preset-ops">
                <button class="gs-preset-op buy" data-buy-preset="${i}" title="一键结账并装配此方案">买/装</button>
                <button class="gs-preset-op" data-share-preset="${i}" title="复制改枪分享码">码</button>
                <button class="gs-preset-op" data-rename-preset="${i}" title="重命名方案">改</button>
                <button class="gs-preset-op del" data-del-preset="${i}" title="删除方案">✕</button>
              </div>
            </div>`;
          }).join('') : '<span style="font-size:10.5px;color:#71717a;">暂无方案 · 未买也能自由试配后点击「存为方案」，或导入改枪码</span>'}
        </div>
      </div>`;

    panel.innerHTML = presetsHtml + Object.keys(slotLabels).map(slotKey => {
      const optsHtml = Object.values(GameData.ATTACHMENTS[slotKey] || {}).map(att => {
        const isEq = (curMods[slotKey] || 'none') === att.id;
        const isDraftSel = (draftMods[slotKey] || 'none') === att.id;
        const lockedByLv = isBombZone && att.reqLv && wLvInfo.lv < att.reqLv;
        const cleanDesc = isBombZone ? att.desc : String(att.desc || '').replace(/^【枪械\s*Lv\.\d+\s*解锁】/, '');
        const art = att.id === 'none' ? window.EquipmentVisuals?.getWeaponImage?.(skinWeaponId) : window.EquipmentVisuals?.getPartImage?.(att.id);
        let badgeTxt = '';
        if (isEq && isDraftSel) badgeTxt = '已装配';
        else if (isDraftSel && !isEq) {
          badgeTxt = att.id === 'none' ? '试配·拆下' : (GameStorage.countAttachment(slotKey, att.id) ? '试配·库存' : `试配·✦${att.price.toLocaleString()}`);
        } else if (isEq && !isDraftSel) {
          badgeTxt = '当前已装';
        } else if (lockedByLv) {
          badgeTxt = `Lv.${att.reqLv}`;
        } else {
          badgeTxt = partTag(slotKey, att.id);
        }
        const modFb = (window.GameData && GameData.renderItemGraphicSVG)
          ? GameData.renderItemGraphicSVG(att.id === 'none'
            ? { id: skinWeaponId, gearId: skinWeaponId, gearType: 'weapon', rarity: 'common' }
            : { id: att.id, gearId: att.id, gearType: slotKey === 'mag' ? 'magazine' : 'attachment', rarity: 'rare' }
          ).replace('grid-item-art', 'asset-fallback-svg')
          : '';
        return `
          <button class="mod-btn has-art ${isEq ? 'equipped' : ''} ${isDraftSel && !isEq ? 'draft-selected' : ''}" data-mod-slot="${slotKey}" data-mod-id="${att.id}" title="${gsEscapeHtml(cleanDesc)}" style="${lockedByLv ? 'opacity:0.6;' : ''}">
            <span class="asset-media-box mod-art-box${art ? ' asset-loading' : ' asset-failed'}">${modFb}${art ? `<img class="mod-art" src="${escHtml(art)}" data-orig-src="${escHtml(art)}" alt="" loading="lazy" decoding="async" onload="GameAssetUI.onLoad(this)" onerror="GameAssetUI.onError(this)" />` : ''}</span>
            <div class="mod-btn-top">
              <b>${gsEscapeHtml(att.name)}</b>
              <span class="m-price" style="${lockedByLv ? 'color:#f87171;' : ''}">${badgeTxt}</span>
            </div>
            <span class="m-desc">${gsEscapeHtml(cleanDesc)}</span>
          </button>
        `;
      }).join('');
      return `<div class="mod-group" data-slot-group="${slotKey}"><div class="mod-group-title">${slotLabels[slotKey]}</div><div class="mod-options">${optsHtml}</div></div>`;
    }).join('');

    const useXpBtn = panel.querySelector('#btn-use-wxp-card');
    if (useXpBtn) {
      useXpBtn.addEventListener('click', () => {
        const s = GameStorage.get();
        if (!s.weaponXp) s.weaponXp = {};
        if ((s.weaponXpCards || 0) <= 0) return alert('🎟️ 武器经验卡不足！可通过「5v5 爆破模式」获胜/完赛获取，或使用该枪实战击杀慢慢累积经验，也可以点击右侧直接购买。');
        const infoBefore = GameData.getWeaponLevelInfo(s.weaponXp[skinWeaponId] || 0);
        if (infoBefore.lv >= infoBefore.maxLv) return alert('该枪械已达满级 Lv.10！');
        s.weaponXpCards--;
        s.weaponXp[skinWeaponId] = (s.weaponXp[skinWeaponId] || 0) + 100;
        GameStorage.save();
        const infoAfter = GameData.getWeaponLevelInfo(s.weaponXp[skinWeaponId]);
        GameAudio.lootReveal(infoAfter.lv > infoBefore.lv ? 'gold' : 'rare');
        renderGunsmithMods();
        updateSkinPreviewModel();
      });
    }
    const buyXpBtn = panel.querySelector('#btn-buy-wxp-card');
    if (buyXpBtn) {
      buyXpBtn.addEventListener('click', () => {
        const s = GameStorage.get();
        if ((s.credits || 0) < 3500) return alert('✦ 断层币不足（需要 ✦3,500）！');
        s.credits -= 3500;
        s.weaponXpCards = (s.weaponXpCards || 0) + 1;
        GameStorage.save();
        GameAudio.uiClick();
        refreshLobby();
        renderGunsmithMods();
      });
    }
    const renameWBtn = panel.querySelector('#btn-rename-weapon');
    if (renameWBtn) {
      renameWBtn.addEventListener('click', async () => {
        const s = GameStorage.get();
        const lv = GameData.getWeaponLevelInfo ? GameData.getWeaponLevelInfo((s.weaponXp && s.weaponXp[skinWeaponId]) || 0).lv : 1;
        if (lv < 5) return alert('🔒 请先将该枪械升级至 Lv.5，即可解锁 1 次免费专属冠名！');
        if (!s.weaponCustomNames) s.weaponCustomNames = {};
        if (!s.weaponFreeRenameUsed) s.weaponFreeRenameUsed = {};
        const usedFree = !!s.weaponFreeRenameUsed[skinWeaponId];
        if (usedFree) {
          if ((s.credits || 0) < 8000) return alert('✦ 断层币不足！该枪的免费改名已使用，再次改名需 ✦8,000 断层币。');
          if (!(await showUiConfirm('该枪械的 1 次免费改名已用完，再次改名将花费 ✦8,000 断层币，确认继续？', { title: '枪械再次改名', confirmText: '确认花费 ✦8,000' }))) return;
        }
        const curN = GameData.getWeaponDisplayName ? GameData.getWeaponDisplayName(skinWeaponId, s) : skinWeaponId;
        const nextN = await showUiPrompt(usedFree ? '输入新的枪械专属名称（最多 12 字，花费 ✦8,000）：' : '🎁 Lv.5 免费专属冠名（仅此 1 次！最多 12 字）：', curN, { title: '枪械专属冠名', maxLength: 12 });
        if (!nextN || !nextN.trim()) return;
        const cleanWeaponName = nextN.trim().slice(0, 12);
        if (window.GameData && ((GameData.isBlockedNickname && GameData.isBlockedNickname(cleanWeaponName)) || (GameData.containsSensitiveWord && GameData.containsSensitiveWord(cleanWeaponName)))) {
          return alert('⚠️ 枪械名称包含系统敏感或违规词汇，请更换其他名称！（本次未扣除任何货币或改名机会）');
        }
        if (usedFree) s.credits -= 8000;
        else s.weaponFreeRenameUsed[skinWeaponId] = true;
        s.weaponCustomNames[skinWeaponId] = cleanWeaponName;
        GameStorage.save();
        GameAudio.lootReveal('gold');
        refreshLobby();
        renderGunsmithMods();
        updateSkinPreviewModel();
      });
    }
    const openWLbBtn = panel.querySelector('#btn-open-weapon-lb');
    if (openWLbBtn) {
      openWLbBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        window.__lbWeaponFilter = skinWeaponId;
        currentLbTab = 'weapons';
        const lbNavBtn = document.querySelector('[data-tab="leaderboard"]');
        if (lbNavBtn) lbNavBtn.click();
        document.querySelectorAll('#lb-subtabs .subtab-btn').forEach(b => b.classList.toggle('active', b.dataset.lb === 'weapons'));
        renderLeaderboardTable();
      });
    }

    const impGlbBtn = panel.querySelector('#btn-import-glb');
    const inpGlb = panel.querySelector('#inp-glb-file');
    if (impGlbBtn && inpGlb) {
      impGlbBtn.addEventListener('click', () => inpGlb.click());
      inpGlb.addEventListener('change', async () => {
        const file = inpGlb.files && inpGlb.files[0];
        if (!file || !window.GameGLB) return;
        try {
          await GameGLB.importFile('weapon_' + skinWeaponId, file);
          GameAudio.lootReveal('gold');
          renderGunsmithMods();
          updateSkinPreviewModel();
          alert(`✅ 已成功导入自定义 3D 模型「${file.name}」并持久化保存！进靶场/战局即刻生效。`);
        } catch (err) {
          alert('❌ 导入 .glb 失败：' + (err && err.message ? err.message : err));
        }
      });
    }
    const rstGlbBtn = panel.querySelector('#btn-reset-glb');
    if (rstGlbBtn) {
      rstGlbBtn.addEventListener('click', async () => {
        if (window.GameGLB) await GameGLB.deleteRaw('weapon_' + skinWeaponId);
        GameAudio.uiClick();
        renderGunsmithMods();
        updateSkinPreviewModel();
      });
    }

    const toggleBuyNewBtn = panel.querySelector('#btn-gs-toggle-buynew');
    if (toggleBuyNewBtn) {
      toggleBuyNewBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        gunsmithBuyNewMode = !gunsmithBuyNewMode;
        renderGunsmithMods();
      });
    }

    const buyEquipBtn = panel.querySelector('#btn-gs-buy-equip');
    if (buyEquipBtn) {
      buyEquipBtn.addEventListener('click', async () => {
        const s = GameStorage.get();
        const mode = isBombZone ? 'mods_only' : (gunsmithBuyNewMode ? 'buy_new' : 'auto');
        const q = GameStorage.quoteGunsmithBuild(skinWeaponId, draftMods, { mode });
        if (!q) return;
        if (q.totalCost > (s.credits || 0)) {
          return alert(`✦ 断层币不足！本次结账共需 ✦${q.totalCost.toLocaleString()}，当前仅有 ✦${(s.credits || 0).toLocaleString()}。\n你可以先点击「💾 存为方案」保留这套改枪！`);
        }
        if (q.totalCost > 0) {
          const billDesc = formatGunsmithBillText(q);
          const ok = await showUiConfirm(`确认结账并装配【${q.weaponName}】？\n${billDesc}\n\n合计：✦${q.totalCost.toLocaleString()}`, {
            title: '改枪一键结账',
            confirmText: `支付 ✦${q.totalCost.toLocaleString()} 并装配`
          });
          if (!ok) return;
        }
        const res = GameStorage.purchaseGunsmithBuild(skinWeaponId, draftMods, { mode, destination: 'equip' });
        if (!res.ok) {
          if (res.reason === 'stash_full') return alert('仓库空间不足，无法卸下当前武器！');
          if (res.reason === 'credits') return alert(`✦ 断层币不足！需要 ✦${(res.cost || 0).toLocaleString()}。`);
          return alert('装配失败，请稍后重试。');
        }
        clearGunsmithDraft(skinWeaponId);
        gunsmithBuyNewMode = false;
        GameAudio.lootReveal(res.spent > 0 ? 'gold' : 'rare');
        showUiToast(res.spent > 0 ? `✅ 已购入并装配【${res.weaponName}】(-✦${res.spent.toLocaleString()})` : `✅ 已应用【${res.weaponName}】改枪配置`, 'success');
        updateSkinPreviewModel();
        renderGunsmithMods();
        refreshLobby();
      });
    }

    const buyStashBtn = panel.querySelector('#btn-gs-buy-stash');
    if (buyStashBtn) {
      buyStashBtn.addEventListener('click', async () => {
        const s = GameStorage.get();
        const q = GameStorage.quoteGunsmithBuild(skinWeaponId, draftMods, { mode: 'buy_new' });
        if (!q) return;
        if (q.totalCost > (s.credits || 0)) {
          return alert(`✦ 断层币不足！买新枪入库共需 ✦${q.totalCost.toLocaleString()}，当前仅有 ✦${(s.credits || 0).toLocaleString()}。\n你可以先点击「💾 存为方案」保留！`);
        }
        const billDesc = formatGunsmithBillText(q);
        const ok = await showUiConfirm(`确认购买全新改装【${q.weaponName}】并放入仓库？（不会替换身上武器）\n${billDesc}\n\n合计：✦${q.totalCost.toLocaleString()}`, {
          title: '购买新枪入库',
          confirmText: `支付 ✦${q.totalCost.toLocaleString()} 入库`
        });
        if (!ok) return;
        const res = GameStorage.purchaseGunsmithBuild(skinWeaponId, draftMods, { mode: 'buy_new', destination: 'stash' });
        if (!res.ok) {
          if (res.reason === 'stash_full') return alert('仓库空间不足，请先清理后再入库！');
          return alert(`✦ 断层币不足！需要 ✦${(res.cost || 0).toLocaleString()}。`);
        }
        GameAudio.lootReveal('gold');
        showUiToast(`📦 全新改装【${res.weaponName}】已放入仓库 (-✦${res.spent.toLocaleString()})`, 'success');
        renderGunsmithMods();
        refreshLobby();
      });
    }

    const resetDraftBtn = panel.querySelector('#btn-gs-reset-draft');
    if (resetDraftBtn) {
      resetDraftBtn.addEventListener('click', () => {
        clearGunsmithDraft(skinWeaponId);
        GameAudio.uiClick();
        renderGunsmithMods();
        updateSkinPreviewModel();
      });
    }

    const stripDraftBtn = panel.querySelector('#btn-gs-strip-draft');
    if (stripDraftBtn) {
      stripDraftBtn.addEventListener('click', () => {
        applyGunsmithDraftObject(skinWeaponId, GameData.emptyMods());
        GameAudio.uiClick();
        renderGunsmithMods();
        updateSkinPreviewModel();
      });
    }

    const savePreBtn = panel.querySelector('#btn-save-gs-preset');
    if (savePreBtn) {
      savePreBtn.addEventListener('click', async () => {
        const s = GameStorage.get();
        if (!Array.isArray(s.gunsmithPresets)) s.gunsmithPresets = [];
        const wN = (GameData.WEAPONS && GameData.WEAPONS[skinWeaponId] && GameData.WEAPONS[skinWeaponId].name.split(' ')[0]) || skinWeaponId;
        const defName = `${wN} 方案#${s.gunsmithPresets.length + 1}`;
        const pName = await showUiPrompt('为当前改枪（含未购买的试配）起个名字：', defName, { title: '保存改枪方案', maxLength: 14 });
        if (!pName || !pName.trim()) return;
        const cleanName = pName.trim().slice(0, 14);
        if (window.GameData && ((GameData.isBlockedNickname && GameData.isBlockedNickname(cleanName)) || (GameData.containsSensitiveWord && GameData.containsSensitiveWord(cleanName)))) {
          return alert('⚠️ 方案名称包含敏感或违规词汇，请换一个名称！');
        }
        const dupIdx = s.gunsmithPresets.findIndex(p => p && p.name === cleanName);
        if (dupIdx >= 0) {
          if (!(await showUiConfirm(`已存在同名方案【${cleanName}】，是否覆盖更新？`, { title: '覆盖方案', confirmText: '覆盖保存' }))) return;
          s.gunsmithPresets[dupIdx] = { name: cleanName, weaponId: skinWeaponId, mods: { ...draftMods }, updatedAt: Date.now() };
        } else {
          if (s.gunsmithPresets.length >= GUNSMITH_PRESET_MAX) {
            return alert(`最多保存 ${GUNSMITH_PRESET_MAX} 套改枪方案，请先删除旧方案或覆盖同名方案！`);
          }
          s.gunsmithPresets.push({ name: cleanName, weaponId: skinWeaponId, mods: { ...draftMods }, updatedAt: Date.now() });
        }
        GameStorage.save();
        GameAudio.lootReveal('gold');
        showUiToast(`💾 已保存改枪方案【${cleanName}】`, 'success');
        renderGunsmithMods();
      });
    }

    const importCodeBtn = panel.querySelector('#btn-import-gs-code');
    if (importCodeBtn) {
      importCodeBtn.addEventListener('click', async () => {
        const code = await showUiPrompt('粘贴以 EEGS1- 开头的改枪分享码：', '', { title: '导入改枪方案码', maxLength: 512 });
        if (!code || !code.trim()) return;
        const parsed = decodeGunsmithCode(code);
        if (!parsed) return alert('❌ 改枪码格式无效或已损坏（需以 EEGS1- 开头）。');
        const s = GameStorage.get();
        const { appliedMods, skippedLocked } = filterPresetModsForZone(parsed.weaponId, parsed.mods, isBombZone, s);
        skinWeaponId = parsed.weaponId;
        const wSel = document.getElementById('skin-weapon-select');
        if (wSel) wSel.value = skinWeaponId;
        applyGunsmithDraftObject(skinWeaponId, appliedMods);
        updateSkinPreviewModel();
        renderGunsmithMods();
        renderSkinsGrid();
        showUiToast(`📥 已导入【${parsed.name}】到 3D 试配预览${skippedLocked.length ? `（跳过未解锁 ${skippedLocked.length} 件）` : ''}`, 'success');
        if (await showUiConfirm(`已将【${parsed.name}】载入 3D 试配预览！\n是否同时保存到你的方案列表？`, { title: '保存导入方案', confirmText: '存为方案' })) {
          if (!Array.isArray(s.gunsmithPresets)) s.gunsmithPresets = [];
          if (s.gunsmithPresets.length < GUNSMITH_PRESET_MAX) {
            s.gunsmithPresets.push({ name: parsed.name, weaponId: parsed.weaponId, mods: { ...appliedMods }, updatedAt: Date.now() });
            GameStorage.save();
            renderGunsmithMods();
          } else {
            alert(`方案已满（${GUNSMITH_PRESET_MAX}/${GUNSMITH_PRESET_MAX}），请先删除旧方案后再保存。`);
          }
        }
      });
    }

    panel.querySelectorAll('button[data-del-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.delPreset, 10);
        const s = GameStorage.get();
        if (Array.isArray(s.gunsmithPresets)) s.gunsmithPresets.splice(idx, 1);
        GameStorage.save();
        GameAudio.uiClick();
        renderGunsmithMods();
      });
    });

    panel.querySelectorAll('button[data-rename-preset]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = parseInt(btn.dataset.renamePreset, 10);
        const s = GameStorage.get();
        const pre = s.gunsmithPresets && s.gunsmithPresets[idx];
        if (!pre) return;
        const nextN = await showUiPrompt('输入新的方案名称：', pre.name, { title: '重命名方案', maxLength: 14 });
        if (!nextN || !nextN.trim()) return;
        const cleanName = nextN.trim().slice(0, 14);
        if (window.GameData && ((GameData.isBlockedNickname && GameData.isBlockedNickname(cleanName)) || (GameData.containsSensitiveWord && GameData.containsSensitiveWord(cleanName)))) {
          return alert('⚠️ 方案名称包含敏感或违规词汇，请换一个名称！');
        }
        pre.name = cleanName;
        pre.updatedAt = Date.now();
        GameStorage.save();
        GameAudio.uiClick();
        renderGunsmithMods();
      });
    });

    panel.querySelectorAll('button[data-share-preset]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = parseInt(btn.dataset.sharePreset, 10);
        const s = GameStorage.get();
        const pre = s.gunsmithPresets && s.gunsmithPresets[idx];
        if (!pre) return;
        const code = encodeGunsmithCode(pre);
        if (!code) return alert('生成分享码失败。');
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(code);
            copied = true;
          }
        } catch {}
        GameAudio.uiClick();
        if (copied) {
          showUiToast(`📋 已复制【${pre.name}】改枪码`, 'success');
        } else {
          await showUiPrompt(`方案【${pre.name}】的分享码（全选复制）：`, code, { title: '改枪分享码', maxLength: 512 });
        }
      });
    });

    panel.querySelectorAll('button[data-preview-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.previewPreset, 10);
        const s = GameStorage.get();
        const pre = s.gunsmithPresets && s.gunsmithPresets[idx];
        if (!pre || !GameData.WEAPONS[pre.weaponId]) return;
        const { appliedMods, skippedLocked } = filterPresetModsForZone(pre.weaponId, pre.mods, isBombZone, s);
        skinWeaponId = pre.weaponId;
        const wSel = document.getElementById('skin-weapon-select');
        if (wSel) wSel.value = skinWeaponId;
        applyGunsmithDraftObject(skinWeaponId, appliedMods);
        GameAudio.uiClick();
        updateSkinPreviewModel();
        renderGunsmithMods();
        renderSkinsGrid();
        showUiToast(skippedLocked.length
          ? `👁 已载入【${pre.name}】试配（爆破跳过未解锁：${skippedLocked.length} 件）`
          : `👁 已载入【${pre.name}】3D 试配预览，可微调或一键买下`, 'info');
      });
    });

    panel.querySelectorAll('button[data-buy-preset]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = parseInt(btn.dataset.buyPreset, 10);
        const s = GameStorage.get();
        const pre = s.gunsmithPresets && s.gunsmithPresets[idx];
        if (!pre || !GameData.WEAPONS[pre.weaponId]) return;
        const { appliedMods, skippedLocked } = filterPresetModsForZone(pre.weaponId, pre.mods, isBombZone, s);
        const mode = isBombZone ? 'mods_only' : 'auto';
        const q = GameStorage.quoteGunsmithBuild(pre.weaponId, appliedMods, { mode });
        if (!q) return;
        if (q.totalCost > (s.credits || 0)) {
          return alert(`✦ 断层币不足！方案【${pre.name}】共需 ✦${q.totalCost.toLocaleString()}，当前仅有 ✦${(s.credits || 0).toLocaleString()}。`);
        }
        if (q.totalCost > 0) {
          const billDesc = formatGunsmithBillText(q);
          if (!(await showUiConfirm(`方案【${pre.name}】结账明细：\n${billDesc}\n\n合计 ✦${q.totalCost.toLocaleString()}，确认一键买下并装配？`, { title: '方案一键购买', confirmText: `支付 ✦${q.totalCost.toLocaleString()}` }))) return;
        }
        const res = GameStorage.purchaseGunsmithBuild(pre.weaponId, appliedMods, { mode, destination: 'equip' });
        if (!res.ok) {
          if (res.reason === 'stash_full') return alert('仓库空间不足，无法卸下当前武器！');
          return alert(`购买失败：需要 ✦${(res.cost || 0).toLocaleString()}。`);
        }
        skinWeaponId = pre.weaponId;
        const wSel = document.getElementById('skin-weapon-select');
        if (wSel) wSel.value = skinWeaponId;
        clearGunsmithDraft(skinWeaponId);
        gunsmithBuyNewMode = false;
        GameAudio.lootReveal('gold');
        updateSkinPreviewModel();
        renderGunsmithMods();
        renderSkinsGrid();
        refreshLobby();
        showUiToast(skippedLocked.length
          ? `✅ 已装配【${pre.name}】（爆破跳过未解锁 ${skippedLocked.length} 件）`
          : `✅ 已一键复刻并装配【${pre.name}】！`, 'success');
      });
    });

    panel.querySelectorAll('button[data-mod-slot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const slotKey = btn.dataset.modSlot;
        const modId = btn.dataset.modId;
        const att = GameData.ATTACHMENTS[slotKey][modId];
        if (isBombZone) {
          const curLv = GameData.getWeaponLevelInfo ? GameData.getWeaponLevelInfo((save.weaponXp && save.weaponXp[skinWeaponId]) || 0).lv : 1;
          if (att && att.reqLv && curLv < att.reqLv) {
            return alert(`🔒【${att.name}】在 5v5 爆破模式中需要将该枪械升级至 Lv.${att.reqLv} 解锁！\n请点击上方「⬆️ 吃经验卡 (+100XP)」或使用该枪实战升级。`);
          }
        }
        setGunsmithDraftSlot(skinWeaponId, slotKey, modId);
        GameAudio.uiClick();
        renderGunsmithMods();
        updateSkinPreviewModel();
      });
    });
  }

  function initSkinPreview() {
    const canvas = document.getElementById('skin-preview-canvas');
    if (!canvas) return;
    const dev = window.SZ_DEVICE || {};
    if (!skinRenderer) {
      skinRenderer = window.createSafeWebGLRenderer
        ? window.createSafeWebGLRenderer({ canvas, antialias: !dev.isMobile, alpha: true })
        : new THREE.WebGLRenderer({ canvas, antialias: !dev.isMobile, alpha: true });
      if (!skinRenderer) {
        const stage = document.getElementById('skin-preview-stage');
        if (stage && !stage.querySelector('.stage-fallback-panel')) {
          const wArt = window.EquipmentVisuals?.getWeaponImage?.(skinWeaponId, true) || '';
          const fbSvg = (window.GameData && GameData.renderItemGraphicSVG) ? GameData.renderItemGraphicSVG({ id: skinWeaponId, gearId: skinWeaponId, gearType: 'weapon', rarity: 'gold' }) : '';
          const panel = document.createElement('div');
          panel.className = 'stage-fallback-panel';
          panel.innerHTML = `<div class="asset-media-box${wArt ? ' asset-loading' : ' asset-failed'}" style="width:220px;height:110px;">${fbSvg.replace('grid-item-art', 'asset-fallback-svg')}${wArt ? `<img class="stage-fb-art" src="${escHtml(wArt)}" data-orig-src="${escHtml(wArt)}" alt="" onload="GameAssetUI.onLoad(this)" onerror="GameAssetUI.onError(this)" />` : ''}</div><div style="font-size:11px;color:#93c5fd;">3D 预览初始化受限，已切换 2D 展示</div><button type="button" class="stage-fb-btn" data-retry-skin-3d="1">↻ 重试 3D 预览</button>`;
          panel.querySelector('[data-retry-skin-3d]').onclick = () => { panel.remove(); initSkinPreview(); };
          stage.appendChild(panel);
        }
        return;
      }
      canvas.addEventListener('webglcontextlost', e => e.preventDefault());
      skinRenderer.setPixelRatio(dev.isLowEnd ? 1.0 : (dev.isMobile ? Math.min(window.devicePixelRatio || 1, 1.25) : Math.min(window.devicePixelRatio || 1, 2)));
      skinRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      skinRenderer.toneMappingExposure = 1.04;
      skinScene = new THREE.Scene();
      if (!dev.isLowEnd && GameModels.createStudioEnvMap) skinScene.environment = GameModels.createStudioEnvMap(skinRenderer);
      skinCamera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
      skinCamera.position.set(0, 0.25, 1.35);

      const hemi = new THREE.HemisphereLight(0xeef5ff, 0x1a2436, 0.78);
      const key = new THREE.DirectionalLight(0xfff8f0, 1.48);
      key.position.set(2.6, 3.8, 3.6);
      const rim = new THREE.DirectionalLight(0x7fd8ff, 0.96);
      rim.position.set(-3.2, 1.6, -2.6);
      const fill = new THREE.DirectionalLight(0xffdcb8, 0.40);
      fill.position.set(1.2, -2.0, 2.2);
      skinScene.add(hemi, key, rim, fill);

      let skinLastY = 0;
      canvas.style.touchAction = 'none';
      const rotatePreviewByDelta = (rawDx, rawDy, scale) => {
        const isVL = !!(window.isVirtualLandscape && window.isVirtualLandscape());
        const dx = isVL ? rawDy : rawDx;
        const dy = isVL ? -rawDx : rawDy;
        skinRotY += dx * scale;
        skinRotX = Math.max(-0.65, Math.min(0.65, skinRotX + dy * scale * 0.68));
      };
      canvas.addEventListener('mousedown', e => { skinDrag = true; skinLastX = e.clientX; skinLastY = e.clientY; canvas.style.cursor = 'grabbing'; });
      window.addEventListener('mouseup', () => { skinDrag = false; if (canvas) canvas.style.cursor = 'grab'; });
      window.addEventListener('mousemove', e => {
        if (!skinDrag) return;
        rotatePreviewByDelta(e.clientX - skinLastX, e.clientY - skinLastY, 0.012);
        skinLastX = e.clientX;
        skinLastY = e.clientY;
      });
      canvas.addEventListener('touchstart', e => {
        if (e.touches.length !== 1) return;
        e.preventDefault();
        skinDrag = true;
        skinLastX = e.touches[0].clientX;
        skinLastY = e.touches[0].clientY;
      }, { passive: false });
      canvas.addEventListener('touchmove', e => {
        if (!skinDrag || e.touches.length !== 1) return;
        e.preventDefault();
        rotatePreviewByDelta(e.touches[0].clientX - skinLastX, e.touches[0].clientY - skinLastY, 0.014);
        skinLastX = e.touches[0].clientX;
        skinLastY = e.touches[0].clientY;
      }, { passive: false });
      canvas.addEventListener('touchend', () => { skinDrag = false; });
      skinRotY = Math.PI * 0.5;
    }

    const stage = document.getElementById('skin-preview-stage') || canvas;
    const rect = stage.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 420));
    const h = Math.max(260, Math.round(rect.height || 280));
    skinRenderer.setSize(w, h, false);
    skinCamera.aspect = w / h;
    skinCamera.updateProjectionMatrix();

    updateSkinPreviewModel();

    if (!window._blenderGunsmithBound) {
      window._blenderGunsmithBound = true;
      for (const ready of ['blenderWeaponsReady', 'knifeModelReady']) window.addEventListener(ready, () => {
        if (skinScene) {
          try { updateSkinPreviewModel(); } catch {}
        }
      });
    }

    if (!skinAnimId) {
      let lastCW = w, lastCH = h, skinLastT = performance.now() * 0.001, skinPrevYaw = skinRotY;
      const renderLoop = () => {
        skinAnimId = requestAnimationFrame(renderLoop);
        const lobbyEl = document.getElementById('lobby-screen');
        const skinsTab = document.getElementById('tab-skins');
        if (document.hidden || !lobbyEl || !lobbyEl.classList.contains('active') || !skinsTab || !skinsTab.classList.contains('active')) return;
        const stEl = document.getElementById('skin-preview-stage');
        if (stEl && stEl.clientWidth > 50 && stEl.clientHeight > 50) {
          const nw = Math.round(stEl.clientWidth), nh = Math.round(stEl.clientHeight);
          if (Math.abs(nw - lastCW) > 2 || Math.abs(nh - lastCH) > 2) {
            lastCW = nw; lastCH = nh;
            skinRenderer.setSize(nw, nh, false);
            skinCamera.aspect = nw / nh;
            skinCamera.updateProjectionMatrix();
          }
        }
        const nowT = performance.now() * 0.001;
        const skinDt = Math.min(0.04, Math.max(0.001, nowT - skinLastT));
        skinLastT = nowT;
        if (skinModel) {
          // NEVER auto-spin on weapon attachments/mods tab — user rotates manually at will!
          if (!skinDrag && workshopSubtab !== 'mods') skinRotY += 0.006;
          const skinYawVel = (skinRotY - skinPrevYaw) / skinDt;
          skinPrevYaw = skinRotY;
          skinModel.rotation.y = skinRotY;
          skinModel.rotation.x = skinRotX;
          if (workshopSubtab === 'opskins' && window.GameModels) {
            if (GameModels.updateCharacterIdleMotion) {
              GameModels.updateCharacterIdleMotion(skinModel, { dt: skinDt, time: nowT, isLobby: true, seed: 7 });
            }
            if (GameModels.updateCharacterSecondaryMotion) {
              GameModels.updateCharacterSecondaryMotion(skinModel, { dt: skinDt, yawVel: skinYawVel, moveSpeed: 0, velY: 0, time: nowT, isLobby: true });
            }
          }
          if (skinModel.userData) {
            if (skinModel.userData.flowTex) {
              skinModel.userData.flowTex.offset.x = (nowT * 0.28) % 1;
            }
            if (Array.isArray(skinModel.userData.spinRings)) {
              skinModel.userData.spinRings.forEach(sr => {
                if (sr && sr.mesh) sr.mesh.rotation.z += sr.speed * 0.016;
              });
            }
            if (Array.isArray(skinModel.userData.fxEmbers)) {
              skinModel.userData.fxEmbers.forEach(em => {
                if (!em || !em.mesh) return;
                const a = em.phase + nowT * em.spd;
                em.mesh.position.x = Math.cos(a) * em.rad;
                if (workshopSubtab === 'opskins') em.mesh.position.z = Math.sin(a) * em.rad;
                else em.mesh.position.y = 0.016 + Math.sin(a) * (em.rad * 0.85);
                em.mesh.rotation.y = a * 2;
              });
            }
          }
        }
        skinRenderer.render(skinScene, skinCamera);
        updateGunsmithCallouts();
      };
      renderLoop();
    }
  }

  let _calloutPillsKey = '';
  let _calloutsEnabled = true;
  let _calloutToggleBound = false;
  function updateGunsmithCallouts() {
    const svg = document.getElementById('gunsmith-callout-svg');
    const layer = document.getElementById('gunsmith-callout-layer');
    const canvas = document.getElementById('skin-preview-canvas');
    if (!svg || !layer || !canvas) return;

    if (!_calloutToggleBound) {
      const tBtn = document.getElementById('btn-toggle-callouts');
      if (tBtn) {
        _calloutToggleBound = true;
        tBtn.addEventListener('click', () => {
          GameAudio.uiClick();
          _calloutsEnabled = !_calloutsEnabled;
          tBtn.textContent = _calloutsEnabled ? '标注线：开' : '标注线：关';
          if (!_calloutsEnabled) {
            svg.innerHTML = '';
            layer.innerHTML = '';
            _calloutPillsKey = '';
          }
        });
      }
    }

    // ONLY show callouts on 'mods' tab, NEVER on rotating skin preview, and HIDE cleanly while dragging!
    const show = _calloutsEnabled && !skinDrag && !!(skinModel && skinModel.userData && skinModel.userData.slotAnchors && workshopSubtab === 'mods');
    if (!show) {
      if (svg.innerHTML !== '') svg.innerHTML = '';
      if (layer.style.opacity !== '0') layer.style.opacity = '0';
      layer.style.pointerEvents = 'none';
      return;
    }
    layer.style.opacity = '1';

    const w = canvas.clientWidth || 420;
    const h = canvas.clientHeight || 280;
    const curMods = getGunsmithActiveMods(skinWeaponId);
    const eqMods = getGunsmithEquippedMods(skinWeaponId);
    const anchors = skinModel.userData.slotAnchors;
    skinModel.updateMatrixWorld(true);

    // Project every anchor FIRST, then sort top/bottom groups left-to-right by actual screen X so lines NEVER cross!
    const projectSlot = (key, label, side) => {
      const aLocal = anchors[key];
      if (!aLocal) return null;
      const wp = aLocal.clone().applyMatrix4(skinModel.matrixWorld);
      wp.project(skinCamera);
      const ax = (wp.x * 0.5 + 0.5) * w;
      const ay = (-wp.y * 0.5 + 0.5) * h;
      if (!Number.isFinite(ax) || !Number.isFinite(ay)) return null;
      return {
        key, label, side,
        ax: Math.max(8, Math.min(w - 8, ax)),
        ay: Math.max(8, Math.min(h - 8, ay))
      };
    };

    const topSlots = [
      projectSlot('stock',  '枪托', 'top'),
      projectSlot('optic',  '瞄具', 'top'),
      projectSlot('rail',   '导轨', 'top'),
      projectSlot('muzzle', '枪口', 'top')
    ].filter(Boolean).sort((a, b) => a.ax - b.ax);

    const botSlots = [
      projectSlot('mag',    '弹匣', 'bot'),
      projectSlot('grip',   '下挂', 'bot'),
      projectSlot('barrel', '枪管', 'bot')
    ].filter(Boolean).sort((a, b) => a.ax - b.ax);

    const topXs = [0.13, 0.37, 0.63, 0.87];
    const botXs = [0.20, 0.50, 0.80];
    topSlots.forEach((s, i) => { s.px = topXs[i] || 0.5; s.py = 0.09; });
    botSlots.forEach((s, i) => { s.px = botXs[i] || 0.5; s.py = 0.91; });
    const allSlots = topSlots.concat(botSlots);

    const keySig = skinWeaponId + ':' + allSlots.map(s => `${s.key}@${Math.round(s.px * 100)}:${curMods[s.key] || 'none'}:${eqMods[s.key] || 'none'}`).join('|');
    if (_calloutPillsKey !== keySig) {
      _calloutPillsKey = keySig;
      layer.innerHTML = allSlots.map(m => {
        const mId = curMods[m.key] || 'none';
        const isDraftDiff = mId !== (eqMods[m.key] || 'none');
        const att = (GameData.ATTACHMENTS[m.key] && GameData.ATTACHMENTS[m.key][mId]) || { name: '原厂' };
        const isUp = mId !== 'none';
        const borderCol = isDraftDiff ? 'rgba(251,191,36,0.92)' : (isUp ? 'rgba(44,244,255,0.85)' : 'rgba(130,160,195,0.45)');
        const lblCol = isDraftDiff ? '#fbbf24' : (isUp ? '#2cf4ff' : '#cbd5e1');
        return `<button data-callout-slot="${m.key}" style="position:absolute;left:${m.px * 100}%;top:${m.py * 100}%;transform:translate(-50%,-50%);pointer-events:auto;cursor:pointer;padding:2px 7px;border-radius:4px;font-size:10.5px;line-height:1.25;white-space:nowrap;background:rgba(8,16,30,0.9);border:1px solid ${borderCol};color:${isDraftDiff ? '#fef3c7' : (isUp ? '#e8fbff' : '#9eb7d8')};"><b style="color:${lblCol};">${isDraftDiff ? '试·' : ''}${m.label}</b>·${gsEscapeHtml(att.name.slice(0, 6))}</button>`;
      }).join('');
      layer.querySelectorAll('button[data-callout-slot]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const sk = btn.dataset.calloutSlot;
          openGunsmithSlotPopover(sk);
          const grp = document.querySelector(`#workshop-mods-panel [data-slot-group="${sk}"]`);
          if (grp) {
            grp.scrollIntoView({ behavior: 'smooth', block: 'center' });
            grp.style.outline = '2px solid #2cf4ff';
            setTimeout(() => { grp.style.outline = ''; }, 1100);
          }
        });
      });
    }

    let linesSvg = '';
    for (const m of allSlots) {
      const lx = m.px * w;
      const ly = m.py * h + (m.side === 'top' ? 12 : -12);
      const isDraftDiff = (curMods[m.key] || 'none') !== (eqMods[m.key] || 'none');
      const isUp = (curMods[m.key] || 'none') !== 'none';
      const stroke = isDraftDiff ? '#fbbf24' : (isUp ? '#2cf4ff' : 'rgba(148,176,208,0.55)');
      linesSvg += `<line x1="${m.ax.toFixed(1)}" y1="${m.ay.toFixed(1)}" x2="${lx.toFixed(1)}" y2="${ly.toFixed(1)}" stroke="${stroke}" stroke-width="${isUp || isDraftDiff ? 1.25 : 0.9}" stroke-dasharray="${isUp || isDraftDiff ? '' : '3 2'}" />`;
      linesSvg += `<circle cx="${m.ax.toFixed(1)}" cy="${m.ay.toFixed(1)}" r="${isUp || isDraftDiff ? 3.2 : 2.4}" fill="${stroke}" stroke="#06101f" stroke-width="1" />`;
    }
    svg.innerHTML = linesSvg;
  }

  function openGunsmithSlotPopover(slotKey) {
    const pop = document.getElementById('gunsmith-slot-popover');
    if (!pop || !GameData.ATTACHMENTS || !GameData.ATTACHMENTS[slotKey]) return;
    const save = GameStorage.get();
    const isBombZone = (activeHubZone === 'bomb');
    const curLv = GameData.getWeaponLevelInfo ? GameData.getWeaponLevelInfo((save.weaponXp && save.weaponXp[skinWeaponId]) || 0).lv : 1;
    const curMods = getGunsmithEquippedMods(skinWeaponId);
    const draftMods = getGunsmithActiveMods(skinWeaponId);
    const names = { optic: '🎯 瞄具', rail: '🛤️ 战术导轨', barrel: '📏 枪管', muzzle: '🔇 枪口', grip: '✊ 下挂/镭射', mag: '🔋 弹匣', stock: '📐 枪托' };
    const opts = Object.values(GameData.ATTACHMENTS[slotKey]);
    pop.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <b style="color:#2cf4ff;font-size:12px;">${names[slotKey] || slotKey} · 点击试配（右侧一键结账）</b>
        <button id="btn-pop-close" class="btn-outline" style="padding:1px 7px;font-size:10.5px;">✕</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;">
        ${opts.map(att => {
          const isEq = (curMods[slotKey] || 'none') === att.id;
          const isDraftSel = (draftMods[slotKey] || 'none') === att.id;
          const lockedByLv = isBombZone && att.reqLv && curLv < att.reqLv;
          const tagTxt = (isEq && isDraftSel) ? '✓已装'
            : (isDraftSel && !isEq) ? (att.id === 'none' ? '试·拆下' : (GameStorage.countAttachment(slotKey, att.id) ? '试·库存' : `试·✦${att.price.toLocaleString()}`))
            : (lockedByLv ? `🔒Lv.${att.reqLv}` : partTag(slotKey, att.id));
          return `<button data-pop-mod="${att.id}" style="padding:4px 8px;border-radius:5px;cursor:pointer;font-size:11px;opacity:${lockedByLv ? '0.6' : '1'};background:${isDraftSel && !isEq ? 'rgba(245,158,11,0.22)' : (isDraftSel ? 'rgba(44,244,255,0.22)' : 'rgba(18,32,54,0.92)')};border:1px solid ${isDraftSel && !isEq ? '#fbbf24' : (isDraftSel ? '#2cf4ff' : (lockedByLv ? 'rgba(255,92,114,0.5)' : 'rgba(120,155,195,0.4)'))};color:#e6f4ff;">
            <b>${gsEscapeHtml(att.name)}</b> <small style="color:${isEq && isDraftSel ? '#18ffa8' : (isDraftSel && !isEq ? '#fde68a' : (lockedByLv ? '#ff7b8e' : '#ffd038'))};">${tagTxt}</small>
          </button>`;
        }).join('')}
      </div>`;
    pop.classList.remove('hidden');
    const cBtn = pop.querySelector('#btn-pop-close');
    if (cBtn) cBtn.addEventListener('click', () => pop.classList.add('hidden'));
    pop.querySelectorAll('button[data-pop-mod]').forEach(b => {
      b.addEventListener('click', () => {
        const modId = b.dataset.popMod;
        const att = GameData.ATTACHMENTS[slotKey][modId];
        if (isBombZone && att && att.reqLv && curLv < att.reqLv) {
          return alert(`🔒【${att.name}】在 5v5 爆破模式中需要将该枪械升级至 Lv.${att.reqLv} 解锁！`);
        }
        setGunsmithDraftSlot(skinWeaponId, slotKey, modId);
        GameAudio.uiClick();
        renderGunsmithMods();
        updateSkinPreviewModel();
        openGunsmithSlotPopover(slotKey);
      });
    });
  }

  function updateSkinPreviewModel() {
    if (!skinScene) return;
    if (skinModel) skinScene.remove(skinModel);
    const save = GameStorage.get();

    if (workshopSubtab === 'opskins') {
      const rBox = document.getElementById('weapon-radar-box');
      if (rBox) rBox.classList.add('hidden');
      const curOpId = save.equippedOperator || 'phantom';
      const curOp = GameData.OPERATORS[curOpId] || GameData.OPERATORS.phantom;
      const eqOId = (save.operatorSkinsByWalker && save.operatorSkinsByWalker[curOpId]) || save.equippedOperatorSkin || 'op_default';
      const prevCand = previewOpSkinId && GameData.OPERATOR_SKINS[previewOpSkinId];
      const oId = (prevCand && (prevCand.walkerId === 'all' || prevCand.walkerId === curOpId)) ? previewOpSkinId : eqOId;
      const sk = GameData.OPERATOR_SKINS[oId] || GameData.OPERATOR_SKINS.op_default;
      if (sk.modelFile) window.GameGLB?.ensureOperatorSkinLoaded?.(sk.id);
      const tInfo = GameData.SKIN_TIERS[sk.tier] || GameData.SKIN_TIERS.green;
      skinModel = GameModels.createOperatorPreviewModel(oId, curOpId, { ...getActiveCharacterGear(save, true), hideGear: false });
      skinRotY = 0;
      skinModel.rotation.y = 0;
      skinModel.position.set(0, -0.78, 0);
      skinModel.scale.setScalar(0.82);
      if (skinCamera) {
        skinCamera.position.set(0, 0.14, 2.55);
        skinCamera.lookAt(0, -0.02, 0);
      }
      skinScene.add(skinModel);
      document.getElementById('skin-preview-info').innerHTML =
        `<b>${curOp.icon} ${curOp.name} · ${sk.name}</b> · <span style="color:${tInfo.color}">[${tInfo.name}]</span>${sk.modelFile ? ' · <span style="color:#ffe066">[独立3D建模]</span>' : ''} — ${sk.desc}`;
      const statsEl = document.getElementById('gunsmith-live-stats');
      if (statsEl) {
        const srcText = sk.battlePassOnly ? `赛季手册 Lv.${sk.bpLv}` : (sk.diamondPrice > 0 ? `◈ ${sk.diamondPrice}` : '默认免费');
        statsEl.innerHTML = `<span>品质：<b>${tInfo.name}</b></span><span>获取：<b>${srcText}</b></span><span>建模：<b>${sk.modelFile ? '独立重制 3D 形态' : curOp.name + '基础骨架'}</b></span>`;
      }
      return;
    }

    if (workshopSubtab === 'throwskins') {
      const rBox = document.getElementById('weapon-radar-box');
      if (rBox) rBox.classList.add('hidden');
      const gType = window.__currentThrowSkinType || 'frag';
      const defMap = { frag: 'throw_default', flash: 'flash_default', smoke: 'smoke_default' };
      const typeNames = { frag: '💣 高爆手雷', flash: '⚡ 致盲闪光弹', smoke: '☁️ 战术烟雾弹' };
      const tId = (save.equippedThrowableSkins && save.equippedThrowableSkins[gType]) || (gType === 'frag' ? save.equippedThrowableSkin : null) || defMap[gType];
      const sk = (GameData.THROWABLE_SKINS && GameData.THROWABLE_SKINS[tId]) || GameData.THROWABLE_SKINS[defMap[gType]];
      const tInfo = GameData.SKIN_TIERS[sk.tier] || GameData.SKIN_TIERS.green;
      skinModel = GameModels.createThrowableModel(gType, tId);
      skinModel.scale.setScalar(2.4);
      skinScene.add(skinModel);
      document.getElementById('skin-preview-info').innerHTML =
        `<b>${typeNames[gType]} · ${sk.name}</b> · <span style="color:${tInfo.color}">[${tInfo.name}]</span> — ${sk.desc}`;
      const statsEl = document.getElementById('gunsmith-live-stats');
      if (statsEl) {
        statsEl.innerHTML = `<span>专属投掷物：<b>${typeNames[gType]}</b></span><span>品质：<b>${tInfo.name}</b></span><span>形态：<b>专属3D投出与引爆/烟幕形态</b></span>`;
      }
      return;
    }

    if (workshopSubtab === 'knives') {
      const rBox = document.getElementById('weapon-radar-box');
      if (rBox) rBox.classList.add('hidden');
      const kId = previewKnifeId || save.equippedKnife || 'knife_default';
      const k = GameData.KNIFE_SKINS[GameData.resolveKnifeId(kId)] || GameData.KNIFE_SKINS.knife_default;
      const tInfo = GameData.SKIN_TIERS[k.tier] || GameData.SKIN_TIERS.green;
      if (skinCamera) {
        skinCamera.position.set(0, 0.22, 1.55);
        skinCamera.lookAt(0, 0, 0);
      }
      skinModel = GameModels.createKnifeModel(kId);
      skinModel.scale.setScalar(1.25);
      skinScene.add(skinModel);
      document.getElementById('skin-preview-info').innerHTML =
        `<b>${k.name}</b> · <span style="color:${tInfo.color}">[${tInfo.name}]</span> · F键检视：<b>${k.inspectName}</b>`;
      const statsEl = document.getElementById('gunsmith-live-stats');
      if (statsEl) {
        statsEl.innerHTML = `
          <span>近战伤害：<b>${k.damage}</b></span>
          <span>攻击距离：<b>${k.range}m</b></span>
          <span>检视特效：<b>${k.inspectName}</b></span>
        `;
      }
      return;
    }

    const skinId = save.weaponSkins[skinWeaponId] || 'default';
    const isModsDraftView = workshopSubtab === 'mods';
    const mods = isModsDraftView ? getGunsmithActiveMods(skinWeaponId) : GameStorage.getWeaponMods(skinWeaponId);
    const draftDirty = isModsDraftView && isGunsmithDraftDirty(skinWeaponId);
    const rawWep = GameModels.createWeaponModel(skinWeaponId, skinId, mods);
    const box = new THREE.Box3().setFromObject(rawWep);
    const sz = new THREE.Vector3();
    const ct = new THREE.Vector3();
    box.getSize(sz);
    box.getCenter(ct);
    const maxSpan = Math.max(0.35, sz.x, sz.y, sz.z);
    const fitScale = 1.08 / maxSpan;
    rawWep.scale.setScalar(fitScale);
    rawWep.position.set(-ct.x * fitScale, -ct.y * fitScale, -ct.z * fitScale);
    const holder = new THREE.Group();
    holder.add(rawWep);
    if (rawWep.userData.slotAnchors) {
      const scaledAnchors = {};
      for (const [k, v] of Object.entries(rawWep.userData.slotAnchors)) {
        scaledAnchors[k] = v.clone().multiplyScalar(fitScale).add(rawWep.position);
      }
      holder.userData.slotAnchors = scaledAnchors;
    }
    holder.userData.flowTex = rawWep.userData.flowTex;
    holder.userData.spinRings = rawWep.userData.spinRings;
    holder.userData.fxEmbers = rawWep.userData.fxEmbers;
    skinModel = holder;
    if (skinCamera) {
      skinCamera.position.set(0, 0.10, 1.36);
      skinCamera.lookAt(0, 0.01, 0);
    }
    skinScene.add(skinModel);

    const eff = GameData.getModifiedWeapon(skinWeaponId, mods);
    const baseEff = draftDirty ? GameData.getModifiedWeapon(skinWeaponId, getGunsmithEquippedMods(skinWeaponId)) : eff;
    const fmtDelta = (val, baseVal, lowerBetter = false, digits = 0) => {
      if (!draftDirty) return '';
      const diff = Number((val - baseVal).toFixed(digits));
      if (!diff) return '';
      const good = lowerBetter ? diff < 0 : diff > 0;
      const txt = diff > 0 ? `+${diff.toFixed(digits)}` : `${diff.toFixed(digits)}`;
      return `<em class="${good ? 'gs-delta-up' : 'gs-delta-down'}">(${txt})</em>`;
    };
    const s = GameData.SKINS[skinId] || GameData.SKINS.default;
    const tInfo = GameData.SKIN_TIERS[s.tier] || GameData.SKIN_TIERS.green;
    document.getElementById('skin-preview-info').innerHTML =
      `<b>${gsEscapeHtml(eff.name)}</b> · 涂装：<span style="color:${tInfo.color}">[${tInfo.name}] ${s.name}</span>${draftDirty ? '<span class="gs-draft-badge">试配预览中</span>' : ''}`;

    const statsEl = document.getElementById('gunsmith-live-stats');
    if (statsEl) {
      statsEl.innerHTML = `
        <div class="gs-metric"><span class="gs-m-lbl">伤害</span><b class="gs-m-val">${eff.damage}${eff.pellets > 1 ? '×' + eff.pellets : ''}${fmtDelta(eff.damage, baseEff.damage, false, 0)}</b></div>
        <div class="gs-metric"><span class="gs-m-lbl">射速</span><b class="gs-m-val">${eff.rpm}${fmtDelta(eff.rpm, baseEff.rpm, false, 0)}</b><span class="gs-m-sub">RPM</span></div>
        <div class="gs-metric"><span class="gs-m-lbl">弹匣</span><b class="gs-m-val">${eff.magSize}${fmtDelta(eff.magSize, baseEff.magSize, false, 0)}</b><span class="gs-m-sub">发</span></div>
        <div class="gs-metric"><span class="gs-m-lbl">换弹</span><b class="gs-m-val">${eff.reloadTime}s${fmtDelta(eff.reloadTime, baseEff.reloadTime, true, 2)}</b></div>
        <div class="gs-metric"><span class="gs-m-lbl">后坐力</span><b class="gs-m-val" style="color:#38bdf8;">${(eff.recoil * 1000).toFixed(1)}${fmtDelta(eff.recoil * 1000, baseEff.recoil * 1000, true, 1)}</b></div>
        <div class="gs-metric"><span class="gs-m-lbl">消音</span><b class="gs-m-val" style="color:${eff.silenced ? '#e8a838' : '#71717a'};">${eff.silenced ? '开启' : '关闭'}</b></div>
      `;
    }
    renderWeaponHexRadar(skinWeaponId, mods);
  }

  function renderWeaponHexRadar(weaponId, mods) {
    const box = document.getElementById('weapon-radar-box');
    if (!box || !GameData.getWeaponRadarStats) return;
    box.classList.remove('hidden');
    const st = GameData.getWeaponRadarStats(weaponId, mods);
    const weapon = GameData.getModifiedWeapon(weaponId, mods);
    const magnification = GameData.ATTACHMENTS.optic[weapon.mods.optic].magnification;
    const falloffStart = GameData.damageFalloffStart(weapon);
    const endDamage = Math.max(1, Math.round(weapon.damage * GameData.distanceMultiplier(weapon, weapon.range)));
    const axes = [
      { key: 'damage',   label: '伤害', val: st.damage },
      { key: 'fireRate', label: '射速', val: st.fireRate },
      { key: 'stability',label: '稳定', val: st.stability },
      { key: 'range',    label: '射程', val: st.range },
      { key: 'mobility', label: '机动', val: st.mobility },
      { key: 'capacity', label: '续航', val: st.capacity }
    ];
    const cx = 86, cy = 78, R = 48;
    const pt = (i, r) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    const ringPoly = frac => axes.map((_, i) => pt(i, R * frac).map(n => n.toFixed(1)).join(',')).join(' ');
    const dataPoly = axes.map((ax, i) => pt(i, R * (ax.val / 100)).map(n => n.toFixed(1)).join(',')).join(' ');
    const linesHtml = axes.map((_, i) => {
      const [x, y] = pt(i, R);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>`;
    }).join('');
    const dotsHtml = axes.map((ax, i) => {
      const [x, y] = pt(i, R * (ax.val / 100));
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.8" fill="#e8a838"/>`;
    }).join('');
    const labelsHtml = axes.map((ax, i) => {
      const [x, y] = pt(i, R + 17);
      return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" fill="#94a3b8" font-size="9.5" font-weight="700" text-anchor="middle">${ax.label}${ax.val}</text>`;
    }).join('');

    box.innerHTML = `
      <svg viewBox="0 0 172 156" width="152" height="138">
        <polygon points="${ringPoly(1)}" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
        <polygon points="${ringPoly(0.66)}" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>
        <polygon points="${ringPoly(0.33)}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
        ${linesHtml}
        <polygon points="${dataPoly}" fill="rgba(232,168,56,0.22)" stroke="#e8a838" stroke-width="1.8"/>
        ${dotsHtml}
        ${labelsHtml}
      </svg>
      <div>最大射程 ${weapon.range} 米${magnification ? ` · 瞄具 ${magnification}` : ''}</div>
      ${weapon.type === 'SHOTGUN' ? `<div>单粒 ${weapon.damage} 伤害 · 每发 ${weapon.pellets} 粒<br>约 ${falloffStart.toFixed(1)} 米后衰减 · 最远单粒 ${endDamage} 伤害</div>` : ''}
    `;
  }

  // ==================== MAINSTREAM 4-ZONE INDEPENDENT GEAR / WEAPON / AMMO SYSTEMS ====================
  // ---- 免费配装图示格：下拉框仍是数据来源，只把它换成「图片格＋图片选单」 ----
  const LB_ICON = { vampire_ammo: 'ico-hp', fast_reload: 'ico-rotate', overcharge: 'ico-bolt', defuse_kit: 'ico-wrench', heavy_shield: 'ico-shield', utility_pack: 'ico-rig', evolution: 'ico-switch', rifle_duel: 'ico-gun', sniper_duel: 'ico-target' };
  const LB_SLOT = { weapon: '枪械', ammo: '弹药', armor: '护甲', helmet: '头盔', optic: '瞄具', muzzle: '枪口', grip: '握把', mag: '弹匣', perk: '专精', kit: '套件', preset: '规则' };
  const lbKind = sel => sel.dataset.slot || (/(?:sel-)(weapon|ammo|armor|helmet|perk|kit|preset)/.exec(sel.id + ' ' + sel.className) || [])[1] || '';
  function lbArt(kind, id) {
    if (LB_ICON[id]) return uiIcon(LB_ICON[id]);
    if (!id || id === 'none') return uiIcon('ico-close', 'off');
    const EV = window.EquipmentVisuals;
    const src = kind === 'weapon' ? EV?.getWeaponImage?.(id) : ['optic', 'muzzle', 'grip', 'mag'].includes(kind) ? EV?.getPartImage?.(id) : '';
    if (src) return `<img src="${escHtml(src)}" alt="" loading="lazy" />`;
    const cfg = { ammo: GameData.AMMO_TIERS, armor: GameData.ARMORS, helmet: GameData.HELMETS }[kind]?.[id] || {};
    return GameData.renderItemGraphicSVG({ id, gearId: id, gearType: kind, rarity: cfg.rarity || 'rare' });
  }
  function lbInfo(kind, id, text) {
    const cfg = { weapon: GameData.WEAPONS, ammo: GameData.AMMO_TIERS, armor: GameData.ARMORS, helmet: GameData.HELMETS }[kind]?.[id];
    const [, bare, note = ''] = /^[^\p{L}\p{N}]*(.*?)\s*(?:[（(]([^）)]*)[）)])?\s*$/u.exec(text) || [0, text];
    const lv = ['ammo', 'armor', 'helmet'].includes(kind) ? Number(cfg?.lv || (/lv(\d)/.exec(id) || [])[1] || 0) : 0;
    const name = id === 'none' ? '原厂' : kind === 'weapon' && cfg ? cfg.name.split(' ')[0] : bare.replace(/^Lv\d\s*/i, '');
    return { name, lv, note: kind === 'weapon' && cfg ? `${cfg.damage}${cfg.pellets > 1 ? '×' + cfg.pellets : ''} · ${cfg.rpm}` : note };
  }
  function closeLbPick() {
    document.querySelector('.lb-pick')?.remove();
    document.removeEventListener('keydown', lbEsc, true);
  }
  function lbEsc(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation();
    closeLbPick();
  }
  function openLbPick(sel, kind, done) {
    closeLbPick();
    const wrap = document.createElement('div');
    wrap.className = 'lb-pick';
    wrap.innerHTML = `<div class="lb-pick-card" role="dialog" aria-modal="true" aria-label="${LB_SLOT[kind]}">
      <div class="lb-pick-head"><span>${LB_SLOT[kind]}</span><button type="button" data-lb-close aria-label="关闭">${uiIcon('ico-close')}</button></div>
      <div class="lb-pick-grid${kind === 'weapon' || LB_ICON[sel.value] ? ' wide' : ''}">${[...sel.options].map(o => {
        const i = lbInfo(kind, o.value, o.textContent.trim());
        return `<button type="button" class="lb-opt${o.value === sel.value ? ' on' : ''}" data-v="${escHtml(o.value)}" title="${escHtml(o.textContent.trim())}">${i.lv ? `<i class="lb-lv">${i.lv}</i>` : ''}<span class="lb-art">${lbArt(kind, o.value)}</span><b>${escHtml(i.name)}</b>${i.note ? `<small>${escHtml(i.note)}</small>` : ''}</button>`;
      }).join('')}</div></div>`;
    wrap.addEventListener('click', e => {
      const opt = e.target.closest('.lb-opt');
      if (opt) {
        closeLbPick();
        if (sel.value === opt.dataset.v) return;
        sel.value = opt.dataset.v;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        done();
      } else if (e.target === wrap || e.target.closest('[data-lb-close]')) closeLbPick();
    });
    document.body.appendChild(wrap);
    document.addEventListener('keydown', lbEsc, true);
    wrap.querySelector('.lb-opt.on')?.scrollIntoView({ block: 'nearest' });
  }
  function tileLoadout(box) {
    if (!box) return;
    box.classList.add('lb-on');
    const draw = () => {
      // 单挑只有「自选」规则才用得到枪械格
      const preset = box.querySelector('.dl-sel-preset');
      box.querySelectorAll('select').forEach(sel => {
        const kind = lbKind(sel), label = sel.closest('label');
        if (!kind || !label) return;
        const text = sel.selectedOptions[0]?.textContent.trim() || '', i = lbInfo(kind, sel.value, text);
        let tile = label.querySelector('.lb-tile');
        if (!tile) {
          tile = document.createElement('button');
          tile.type = 'button';
          tile.addEventListener('click', e => { e.preventDefault(); GameAudio.uiClick(); openLbPick(sel, kind, draw); });
          [...label.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); });
          label.appendChild(tile);
        }
        tile.className = 'lb-tile' + (kind === 'weapon' ? ' lb-gun' : '');
        tile.hidden = !!preset && kind === 'weapon' && preset.value !== 'rifle_duel';
        tile.style.display = tile.hidden ? 'none' : '';
        tile.title = LB_SLOT[kind] + ' · ' + text;
        tile.setAttribute('aria-label', tile.title);
        tile.innerHTML = `${i.lv ? `<i class="lb-lv">${i.lv}</i>` : ''}<span class="lb-art">${lbArt(kind, sel.value)}</span><b>${escHtml(i.name)}</b>`;
      });
    };
    draw();
  }

  function renderCompetitiveLoadoutBars() {
    const save = GameStorage.get();
    if (!save.arenaLoadout) save.arenaLoadout = { weaponId: 'm4a1', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', perk: 'vampire_ammo' };
    if (!save.bombLoadout) save.bombLoadout = { weaponId: 'ak47', mods: { optic: 'holo_2x', muzzle: 'suppressor', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv3', helmetId: 'helmet_lv3', bombKit: 'defuse_kit' };
    if (!save.duelLoadout) save.duelLoadout = { preset: 'evolution', weaponId: 'ak47', ammoId: 'ammo_lv2' };

    const allWeapons = Object.values(GameData.WEAPONS || {});
    const allAmmo = Object.values(GameData.AMMO_TIERS || {});
    const allArmors = Object.values(GameData.ARMORS || {});
    const allHelmets = Object.values(GameData.HELMETS || {});

    const mkWeaponOpts = (curId) => GameData.buildWeaponOptgroupsHtml
      ? GameData.buildWeaponOptgroupsHtml(curId, 'all')
      : allWeapons.map(w => `<option value="${w.id}" ${w.id === curId ? 'selected' : ''}>${w.name}</option>`).join('');
    const mkModOpts = (slot, curId) => Object.values((GameData.ATTACHMENTS && GameData.ATTACHMENTS[slot]) || {}).map(a => `<option value="${a.id}" ${a.id === (curId || 'none') ? 'selected' : ''}>${a.name}</option>`).join('');
    const mkAmmoOpts = (curId) => allAmmo.map(a => `<option value="${a.id}" ${a.id === curId ? 'selected' : ''}>${a.name} (穿甲 ${Math.round((a.pen || 0.2) * 100)}%)</option>`).join('');
    const mkArmorOpts = (curId) => allArmors.map(a => `<option value="${a.id}" ${a.id === curId ? 'selected' : ''}>${a.name} (盾 ${a.shield})</option>`).join('');
    const mkHelmetOpts = (curId) => allHelmets.map(h => `<option value="${h.id}" ${h.id === curId ? 'selected' : ''}>${h.name} (盾 ${h.shield})</option>`).join('');

    // 0) 战备等级与战备券一键配装条（Stitch 极简双行面板）
    const rdBanner = document.getElementById('ext-readiness-banner');
    if (rdBanner && GameData.computeCombatReadiness) {
      const rd = GameData.computeCombatReadiness(save);
      const gt = window.__ensureAndRefillGearTickets ? window.__ensureAndRefillGearTickets(save) : { basic: 1, elite: 0, legend: 0, nextRefillText: '' };
      rdBanner.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px;">
          <span style="font-size:11px;color:#94a3b8;">战备等级 <b style="color:${rd.tier.color};">${rd.tier.name}</b> <small style="color:#e8a838;font-family:'JetBrains Mono',monospace;">✦${rd.value.toLocaleString()}</small></span>
          <span style="font-size:10.5px;font-family:'JetBrains Mono',monospace;color:${rd.ammoCount <= 0 ? '#f87171' : '#38bdf8'};">${rd.ammoCount <= 0 ? '库存 0 发' : `备弹 ${rd.ammoCount} 发`}</span>
        </div>
        <div style="display:flex;gap:5px;align-items:center;padding-top:5px;border-top:1px solid rgba(255,255,255,0.07);">
          <span style="font-size:10.5px;color:#71717a;flex-shrink:0;">战备券</span>
          <button class="btn-outline" data-use-ticket="basic" style="flex:1;padding:3px 6px;font-size:10.5px;color:#34d399;">基础×${gt.basic}</button>
          <button class="btn-outline" data-use-ticket="elite" style="flex:1;padding:3px 6px;font-size:10.5px;color:#38bdf8;">精锐×${gt.elite}</button>
          <button class="btn-outline" data-use-ticket="legend" style="flex:1;padding:3px 6px;font-size:10.5px;color:#e8a838;">至尊×${gt.legend}</button>
        </div>`;
      rdBanner.querySelectorAll('button[data-use-ticket]').forEach(b => {
        b.addEventListener('click', () => window.__useGearTicket && window.__useGearTicket(b.dataset.useTicket));
      });
    }

    // 1) 断层突袭专属出战配置摘要（Stitch ACTIVE LOADOUT 单屏简洁布局）
    const extBox = document.getElementById('ext-loadout-summary');
    if (extBox) {
      const wCfg = save.equippedWeapon && GameData.WEAPONS[save.equippedWeapon];
      const mCfg = save.equippedMag && GameData.MAGAZINES && GameData.MAGAZINES[save.equippedMag];
      const aCfg = save.equippedArmor && GameData.ARMORS[save.equippedArmor];
      const hCfg = save.equippedHelmet && GameData.HELMETS[save.equippedHelmet];
      const bCfg = save.equippedBackpack && GameData.BACKPACKS[save.equippedBackpack];
      const eqAmmoId = save.equippedAmmo || 'ammo_lv1';
      // 弹药早已改成仓库里的实体格，ammoStock 只是旧缓冲池；只读它会永远显示「余 0」
      const stockOf = id => GameStorage.countStashAmmo ? GameStorage.countStashAmmo(id, save) : ((save.ammoStock || {})[id] || 0);
      const extAmmoOpts = allAmmo.map(a => `<option value="${a.id}" ${a.id === eqAmmoId ? 'selected' : ''}>${a.name}（余 ${stockOf(a.id)}）</option>`).join('');
      extBox.innerHTML = `
        <div style="width:100%;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;font-family:'JetBrains Mono',monospace;color:#71717a;letter-spacing:0.06em;">
            <span>ACTIVE LOADOUT</span>
            <span style="color:#38bdf8;">仓 ${(save.stash || []).length} / 单 ${(save.soloStash || []).length}</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11px;color:#cbd5e1;">
            <span>主枪 <b style="color:${wCfg ? '#f8fafc' : '#f87171'}">${wCfg ? wCfg.name.split(' ')[0] : '无'}</b></span>
            <span>弹匣 <b style="color:${mCfg ? '#38bdf8' : '#e8a838'}">${mCfg ? mCfg.name : '无'}</b></span>
            <span>甲 <b>${aCfg ? aCfg.name : '无'}</b></span>
            <span>盔 <b>${hCfg ? hCfg.name : '无'}</b></span>
            <span>包 <b>${bCfg ? bCfg.name : '无'}</b></span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;width:100%;">
            <select id="ext-sel-ammo" class="cyber-select" style="flex:1;min-width:130px;height:30px;padding:3px 8px;font-size:11px;">${extAmmoOpts}</select>
            <button id="btn-ext-quick-buy-cur-ammo" class="btn-amber sm" style="height:30px;padding:0 9px;font-size:11px;white-space:nowrap;">买60发 ✦${((GameData.AMMO_TIERS && GameData.AMMO_TIERS[eqAmmoId] && GameData.AMMO_TIERS[eqAmmoId].price) || 1200).toLocaleString()}</button>
            <button id="btn-ext-open-kit" class="btn-amber sm" style="height:30px;padding:0 9px;font-size:11px;white-space:nowrap;">一键整装</button>
            <button id="btn-ext-quick-buy-all-ammo" class="btn-outline sm" style="height:30px;padding:0 9px;font-size:11px;white-space:nowrap;">补给</button>
          </div>
        </div>`;
      const extAmmoSel = extBox.querySelector('#ext-sel-ammo');
      if (extAmmoSel) {
        extAmmoSel.addEventListener('change', () => {
          GameStorage.get().equippedAmmo = extAmmoSel.value;
          GameStorage.save();
          GameAudio.uiClick();
          refreshLobby();
        });
      }
      const extBuyCurBtn = extBox.querySelector('#btn-ext-quick-buy-cur-ammo');
      if (extBuyCurBtn) {
        extBuyCurBtn.addEventListener('click', () => {
          const s = GameStorage.get();
          const aId = (extAmmoSel && extAmmoSel.value) || s.equippedAmmo || 'ammo_lv1';
          const am = GameData.AMMO_TIERS && GameData.AMMO_TIERS[aId];
          if (!am) return;
          if ((s.credits || 0) < am.price) return alert(`断层币不足！购买 60 发【${am.name}】需要 ✦${am.price.toLocaleString()}`);
          s.credits -= am.price;
          if (GameStorage.addAmmoToStash) GameStorage.addAmmoToStash(aId, am.packSize || 60, { forceEquip: true });
          else {
            if (!s.ammoStock) s.ammoStock = {};
            s.ammoStock[aId] = (s.ammoStock[aId] || 0) + (am.packSize || 60);
          }
          s.equippedAmmo = aId;
          GameStorage.save();
          GameAudio.lootReveal('gold');
          refreshLobby();
        });
      }
      extBox.querySelector('#btn-ext-open-kit').addEventListener('click', () => { GameAudio.uiClick(); openKitModal(); });
      const extBuyAllBtn = extBox.querySelector('#btn-ext-quick-buy-all-ammo');
      if (extBuyAllBtn) {
        extBuyAllBtn.addEventListener('click', () => {
          GameAudio.uiClick();
          if (window.__openQuickBuyModal) window.__openQuickBuyModal('ammo');
        });
      }
    }

    // 2) 4v4 死斗独立枪械 + 弹药 + 护甲 + 专精系统
    const arenaBox = document.getElementById('comp-loadout-arena');
    if (arenaBox) {
      const ar = save.arenaLoadout;
      if (!ar.mods) ar.mods = { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' };
      arenaBox.innerHTML = `

        <label>🔫 死斗主战枪械<select class="cyber-select ar-sel-weapon">${mkWeaponOpts(ar.weaponId)}</select></label>
        <label>🔥 死斗弹药系统<select class="cyber-select ar-sel-ammo">${mkAmmoOpts(ar.ammoId || 'ammo_lv3')}</select></label>
        <label>🎯 瞄具<select class="cyber-select ar-sel-mod" data-slot="optic">${mkModOpts('optic', ar.mods.optic)}</select></label>
        <label>🔇 枪口<select class="cyber-select ar-sel-mod" data-slot="muzzle">${mkModOpts('muzzle', ar.mods.muzzle)}</select></label>
        <label>✊ 握把<select class="cyber-select ar-sel-mod" data-slot="grip">${mkModOpts('grip', ar.mods.grip)}</select></label>
        <label>🔋 弹匣<select class="cyber-select ar-sel-mod" data-slot="mag">${mkModOpts('mag', ar.mods.mag)}</select></label>
        <label>🛡️ 死斗护甲<select class="cyber-select ar-sel-armor">${mkArmorOpts(ar.armorId || 'armor_lv2')}</select></label>
        <label>⚡ 死斗战术专精
          <select class="cyber-select ar-sel-perk">
            <option value="vampire_ammo" ${(ar.perk || 'vampire_ammo') === 'vampire_ammo' ? 'selected' : ''}>🩸 击杀回盾（+20 护盾）</option>
            <option value="fast_reload" ${ar.perk === 'fast_reload' ? 'selected' : ''}>⚡ 极速换弹（换弹 +25%）</option>
            <option value="overcharge" ${ar.perk === 'overcharge' ? 'selected' : ''}>🔥 火力过载（伤害 +10%）</option>
          </select>
        </label>`;
      const bind = (sel, fn) => { const el = arenaBox.querySelector(sel); if (el) el.addEventListener('change', () => { const s = GameStorage.get(); fn(el.value); mirrorLegacyToActiveCodSlot(s, 'arena'); GameStorage.save(); GameAudio.uiClick(); syncCodRailCard(); }); };
      bind('.ar-sel-weapon', v => { GameStorage.get().arenaLoadout.weaponId = v; });
      bind('.ar-sel-ammo', v => { GameStorage.get().arenaLoadout.ammoId = v; });
      bind('.ar-sel-armor', v => { GameStorage.get().arenaLoadout.armorId = v; });
      bind('.ar-sel-perk', v => { GameStorage.get().arenaLoadout.perk = v; });
      arenaBox.querySelectorAll('.ar-sel-mod').forEach(ms => {
        ms.addEventListener('change', () => { const s = GameStorage.get(); s.arenaLoadout.mods[ms.dataset.slot] = ms.value; mirrorLegacyToActiveCodSlot(s, 'arena'); GameStorage.save(); GameAudio.uiClick(); syncCodRailCard(); });
      });
    }

    // 3) 5v5 爆破独立装备系统（枪械 + 配件 + 弹药 + 防爆头甲 + 爆破专属套件）
    const bombBox = document.getElementById('comp-loadout-bomb');
    if (bombBox) {
      const bm = save.bombLoadout;
      if (!bm.mods) bm.mods = { optic: 'holo_2x', muzzle: 'suppressor', grip: 'angled', mag: 'extended' };
      bombBox.innerHTML = `

        <label>🔫 爆破主战枪械<select class="cyber-select bm-sel-weapon">${mkWeaponOpts(bm.weaponId)}</select></label>
        <label>🔥 爆破穿甲弹药<select class="cyber-select bm-sel-ammo">${mkAmmoOpts(bm.ammoId || 'ammo_lv3')}</select></label>
        <label>🎯 瞄具<select class="cyber-select bm-sel-mod" data-slot="optic">${mkModOpts('optic', bm.mods.optic)}</select></label>
        <label>🔇 枪口<select class="cyber-select bm-sel-mod" data-slot="muzzle">${mkModOpts('muzzle', bm.mods.muzzle)}</select></label>
        <label>✊ 握把<select class="cyber-select bm-sel-mod" data-slot="grip">${mkModOpts('grip', bm.mods.grip)}</select></label>
        <label>🔋 弹匣<select class="cyber-select bm-sel-mod" data-slot="mag">${mkModOpts('mag', bm.mods.mag)}</select></label>
        <label>⛑️ 防爆头盔<select class="cyber-select bm-sel-helmet">${mkHelmetOpts(bm.helmetId || 'helmet_lv3')}</select></label>
        <label>🛡️ 防爆护甲<select class="cyber-select bm-sel-armor">${mkArmorOpts(bm.armorId || 'armor_lv3')}</select></label>
        <label>🧰 爆破专属套件
          <select class="cyber-select bm-sel-kit">
            <option value="defuse_kit" ${(bm.bombKit || 'defuse_kit') === 'defuse_kit' ? 'selected' : ''}>🔧 疾速装拆包器（装包耗时 -40%）</option>
            <option value="heavy_shield" ${bm.bombKit === 'heavy_shield' ? 'selected' : ''}>🛡️ 重型防爆盾（额外 +35 护盾）</option>
            <option value="utility_pack" ${bm.bombKit === 'utility_pack' ? 'selected' : ''}>💣 战术投掷包（雷/闪/烟各 3 枚）</option>
          </select>
        </label>`;
      const bind = (sel, fn) => { const el = bombBox.querySelector(sel); if (el) el.addEventListener('change', () => { const s = GameStorage.get(); fn(el.value); mirrorLegacyToActiveCodSlot(s, 'bomb'); GameStorage.save(); GameAudio.uiClick(); syncCodRailCard(); }); };
      bind('.bm-sel-weapon', v => { GameStorage.get().bombLoadout.weaponId = v; });
      bind('.bm-sel-ammo', v => { GameStorage.get().bombLoadout.ammoId = v; });
      bind('.bm-sel-helmet', v => { GameStorage.get().bombLoadout.helmetId = v; });
      bind('.bm-sel-armor', v => { GameStorage.get().bombLoadout.armorId = v; });
      bind('.bm-sel-kit', v => { GameStorage.get().bombLoadout.bombKit = v; });
      bombBox.querySelectorAll('.bm-sel-mod').forEach(ms => {
        ms.addEventListener('change', () => { const s = GameStorage.get(); s.bombLoadout.mods[ms.dataset.slot] = ms.value; mirrorLegacyToActiveCodSlot(s, 'bomb'); GameStorage.save(); GameAudio.uiClick(); syncCodRailCard(); });
      });
    }

    // 4) 1v1 单挑独立枪械与弹药配置（无排位）
    const duelBox = document.getElementById('comp-loadout-duel');
    if (duelBox) {
      const dl = save.duelLoadout;
      duelBox.innerHTML = `

        <label>⚔️ 单挑武器规则
          <select class="cyber-select dl-sel-preset">
            <option value="evolution" ${(dl.preset || 'evolution') === 'evolution' ? 'selected' : ''}>🔄 经典 5 阶进化（碎星→蛰影→裂空→断罪→天璇）</option>
            <option value="rifle_duel" ${dl.preset === 'rifle_duel' ? 'selected' : ''}>🔫 全程自选枪械对枪</option>
            <option value="sniper_duel" ${dl.preset === 'sniper_duel' ? 'selected' : ''}>🎯 狙霰硬核决斗（天璇-99 / 裂空-12）</option>
          </select>
        </label>
        <label>🔫 单挑自选枪械<select class="cyber-select dl-sel-weapon">${mkWeaponOpts(dl.weaponId || 'ak47')}</select></label>
        <label>🔥 单挑弹药系统<select class="cyber-select dl-sel-ammo">${mkAmmoOpts(dl.ammoId || 'ammo_lv2')}</select></label>`;
      const bind = (sel, fn) => { const el = duelBox.querySelector(sel); if (el) el.addEventListener('change', () => { const s = GameStorage.get(); fn(el.value); mirrorLegacyToActiveCodSlot(s, 'duel'); GameStorage.save(); GameAudio.uiClick(); syncCodRailCard(); }); };
      bind('.dl-sel-preset', v => { GameStorage.get().duelLoadout.preset = v; });
      bind('.dl-sel-weapon', v => { GameStorage.get().duelLoadout.weaponId = v; });
      bind('.dl-sel-ammo', v => { GameStorage.get().duelLoadout.ammoId = v; });
    }
    [arenaBox, bombBox, duelBox].forEach(tileLoadout);
  }

  // ==================== COD-STYLE MODE BACKPACKS & ARMORY ====================
  const COD_MODE_META = {
    bomb: {
      hall: '爆破大厅',
      loadoutNav: '爆破背包',
      lbNav: '爆破排行',
      kicker: 'TACTICAL ARMORY // 5V5 STARCORE BOMB',
      title: '爆破仓库与战术背包',
      sub: '5 组战术背包随时切换 · 全枪械配件、防爆头甲与装拆包套件免费自由配装',
      art: `icons/art_bomb.webp?v=${(window.GameData && GameData.APP_BUILD) || 289}`,
      railTitle: '爆破背包 · 仓库'
    },
    arena: {
      hall: '演武大厅',
      loadoutNav: '演武背包',
      lbNav: '演武排行',
      kicker: 'TACTICAL ARMORY // 4V4 STAR ARENA',
      title: '演武仓库与战术背包',
      sub: '5 组战术背包随时切换 · 全枪械配件、穿甲弹药与死斗战术专精免费自由配装',
      art: `icons/art_arena.webp?v=${(window.GameData && GameData.APP_BUILD) || 289}`,
      railTitle: '演武背包 · 仓库'
    },
    duel: {
      hall: '单挑大厅',
      loadoutNav: '单挑背包',
      lbNav: '排行',
      kicker: 'TACTICAL ARMORY // 1V1 FATE DUEL',
      title: '单挑仓库与战术背包',
      sub: '5 组切磋预设自由切换 · 武器规则、自选主枪与穿甲弹药即选即用',
      art: `icons/art_duel.webp?v=${(window.GameData && GameData.APP_BUILD) || 289}`,
      railTitle: '单挑背包 · 仓库'
    }
  };

  let codCatFilter = 'all';

  function validModId(slot, id, fallback) {
    const tbl = (GameData.ATTACHMENTS && GameData.ATTACHMENTS[slot]) || {};
    const alias = id === 'holo' ? 'holo_2x' : (id === 'silencer' ? 'suppressor' : id);
    if (tbl[alias]) return alias;
    if (tbl[fallback]) return fallback;
    return 'none';
  }

  function validateCodSlot(raw, fallback) {
    const wMap = GameData.WEAPONS || {};
    const aMap = GameData.AMMO_TIERS || {};
    const arMap = GameData.ARMORS || {};
    const hMap = GameData.HELMETS || {};
    const src = raw || {};
    const fb = fallback || {};
    const wId = wMap[src.weaponId] ? src.weaponId : (wMap[fb.weaponId] ? fb.weaponId : 'ak47');
    const rm = src.mods || {};
    const fm = fb.mods || {};
    return {
      name: src.name || fb.name || '战术背包',
      weaponId: wId,
      mods: {
        optic: validModId('optic', rm.optic, fm.optic || 'red_dot'),
        muzzle: validModId('muzzle', rm.muzzle, fm.muzzle || 'compensator'),
        grip: validModId('grip', rm.grip, fm.grip || 'vertical'),
        mag: validModId('mag', rm.mag, fm.mag || 'extended')
      },
      ammoId: aMap[src.ammoId] ? src.ammoId : (aMap[fb.ammoId] ? fb.ammoId : 'ammo_lv3'),
      armorId: arMap[src.armorId] ? src.armorId : (arMap[fb.armorId] ? fb.armorId : 'armor_lv3'),
      helmetId: hMap[src.helmetId] ? src.helmetId : (hMap[fb.helmetId] ? fb.helmetId : 'helmet_lv3'),
      bombKit: src.bombKit || fb.bombKit || 'defuse_kit',
      perk: src.perk || fb.perk || 'vampire_ammo',
      preset: src.preset || fb.preset || 'evolution'
    };
  }

  function getCodDefaultPresets(mode) {
    if (mode === 'bomb') {
      return [
        { name: '破点突击', weaponId: 'ak47', mods: { optic: 'holo_2x', muzzle: 'suppressor', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv3', helmetId: 'helmet_lv3', bombKit: 'defuse_kit' },
        { name: '静音潜行', weaponId: 'mp5', mods: { optic: 'red_dot', muzzle: 'suppressor', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv3', helmetId: 'helmet_lv3', bombKit: 'utility_pack' },
        { name: '重盾防爆', weaponId: 'm4a1', mods: { optic: 'holo_2x', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv4', armorId: 'armor_lv4', helmetId: 'helmet_lv3', bombKit: 'heavy_shield' },
        { name: '架点狙击', weaponId: 'm24', mods: { optic: 'acog_4x', muzzle: 'suppressor', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv4', armorId: 'armor_lv3', helmetId: 'helmet_lv3', bombKit: 'defuse_kit' },
        { name: '巷战冲锋', weaponId: 'm870', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv3', helmetId: 'helmet_lv3', bombKit: 'utility_pack' }
      ];
    }
    if (mode === 'arena') {
      return [
        { name: '全能突击', weaponId: 'm4a1', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', perk: 'vampire_ammo' },
        { name: '极速腰射', weaponId: 'vector', mods: { optic: 'reflex_coyote', muzzle: 'flash_hider', grip: 'laser', mag: 'fast_pull' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', perk: 'fast_reload' },
        { name: '重火压制', weaponId: 'm249', mods: { optic: 'holo_2x', muzzle: 'heavy_brake', grip: 'bipod_grip', mag: 'dual_drum' }, ammoId: 'ammo_lv3', armorId: 'armor_lv3', helmetId: 'helmet_lv2', perk: 'overcharge' },
        { name: '远距秒杀', weaponId: 'm24', mods: { optic: 'lpvo_6x', muzzle: 'compensator', grip: 'angled', mag: 'fast_pull' }, ammoId: 'ammo_lv4', armorId: 'armor_lv2', helmetId: 'helmet_lv2', perk: 'vampire_ammo' },
        { name: '高伤点射', weaponId: 'scar', mods: { optic: 'holo_2x', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv4', armorId: 'armor_lv3', helmetId: 'helmet_lv2', perk: 'overcharge' }
      ];
    }
    return [
      { name: '5阶进化', weaponId: 'ak47', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv2', armorId: 'armor_lv2', helmetId: 'helmet_lv2', preset: 'evolution' },
      { name: '步枪对决', weaponId: 'm4a1', mods: { optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', preset: 'rifle_duel' },
      { name: '光束瞬狙', weaponId: 'm24', mods: { optic: 'acog_4x', muzzle: 'compensator', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', preset: 'sniper_duel' },
      { name: '近身霰弹', weaponId: 'm870', mods: { optic: 'reflex_coyote', muzzle: 'compensator', grip: 'angled', mag: 'extended' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', preset: 'sniper_duel' },
      { name: '左轮决斗', weaponId: 'revolver357', mods: { optic: 'none', muzzle: 'none', grip: 'none', mag: 'none' }, ammoId: 'ammo_lv3', armorId: 'armor_lv2', helmetId: 'helmet_lv2', preset: 'rifle_duel' }
    ];
  }

  function ensureCodBackpacks(save) {
    if (!save.codBackpacks) save.codBackpacks = {};
    if (!save.codActiveSlot) save.codActiveSlot = {};
    ['bomb', 'arena', 'duel'].forEach(m => {
      const defs = getCodDefaultPresets(m);
      if (!Array.isArray(save.codBackpacks[m]) || save.codBackpacks[m].length !== 5) {
        const legacy = m === 'bomb' ? save.bombLoadout : (m === 'arena' ? save.arenaLoadout : save.duelLoadout);
        save.codBackpacks[m] = defs.map((d, idx) => validateCodSlot(idx === 0 && legacy ? Object.assign({}, d, legacy) : d, d));
      } else {
        save.codBackpacks[m] = defs.map((d, idx) => validateCodSlot(save.codBackpacks[m][idx], d));
      }
      const idx = Number(save.codActiveSlot[m]);
      save.codActiveSlot[m] = (idx >= 0 && idx < 5) ? idx : 0;
    });
  }

  function syncActiveCodSlotToLegacy(save, mode) {
    if (!['bomb', 'arena', 'duel'].includes(mode)) return;
    ensureCodBackpacks(save);
    const idx = save.codActiveSlot[mode] || 0;
    const slot = save.codBackpacks[mode][idx];
    if (!slot) return;
    const copyMods = Object.assign({ optic: 'red_dot', muzzle: 'compensator', grip: 'vertical', mag: 'extended' }, slot.mods || {});
    if (mode === 'bomb') {
      save.bombLoadout = { weaponId: slot.weaponId, mods: copyMods, ammoId: slot.ammoId, armorId: slot.armorId, helmetId: slot.helmetId, bombKit: slot.bombKit || 'defuse_kit' };
    } else if (mode === 'arena') {
      save.arenaLoadout = { weaponId: slot.weaponId, mods: copyMods, ammoId: slot.ammoId, armorId: slot.armorId, helmetId: slot.helmetId || 'helmet_lv2', perk: slot.perk || 'vampire_ammo' };
    } else {
      save.duelLoadout = { preset: slot.preset || 'evolution', weaponId: slot.weaponId, ammoId: slot.ammoId };
    }
  }

  function mirrorLegacyToActiveCodSlot(save, mode) {
    if (!['bomb', 'arena', 'duel'].includes(mode)) return;
    ensureCodBackpacks(save);
    const idx = save.codActiveSlot[mode] || 0;
    const slot = save.codBackpacks[mode][idx];
    const leg = mode === 'bomb' ? save.bombLoadout : (mode === 'arena' ? save.arenaLoadout : save.duelLoadout);
    if (!slot || !leg) return;
    Object.assign(slot, leg, leg.mods ? { mods: Object.assign({}, leg.mods) } : {});
  }

  function syncCodRailCard() {
    if (activeHubZone === 'extraction') return;
    const meta = COD_MODE_META[activeHubZone];
    if (!meta) return;
    const save = GameStorage.get();
    ensureCodBackpacks(save);
    const idx = save.codActiveSlot[activeHubZone] || 0;
    const slot = save.codBackpacks[activeHubZone][idx];
    const wCfg = (GameData.WEAPONS && GameData.WEAPONS[slot.weaponId]) || { name: slot.weaponId };
    const wShort = String(wCfg.name || '').split(' ')[0];
    const tagEl = document.getElementById('lobby-cod-loadout-tag');
    const titleEl = document.getElementById('lobby-cod-loadout-title');
    const subEl = document.getElementById('lobby-cod-loadout-sub');
    if (tagEl) tagEl.textContent = `LOADOUT // 0${idx + 1}`;
    if (titleEl) titleEl.textContent = meta.railTitle;
    if (subEl) subEl.textContent = `背包 ${idx + 1} · ${slot.name} · ${wShort}`;
  }

  function renderCodLoadoutTab() {
    const mode = ['bomb', 'arena', 'duel'].includes(activeHubZone) ? activeHubZone : 'bomb';
    const meta = COD_MODE_META[mode];
    const save = GameStorage.get();
    ensureCodBackpacks(save);
    if (!save.weaponSkins) save.weaponSkins = {};
    const activeIdx = save.codActiveSlot[mode] || 0;
    const slot = save.codBackpacks[mode][activeIdx];

    const heroArt = document.getElementById('cod-hero-art');
    const kickerEl = document.getElementById('cod-loadout-kicker');
    const titleEl = document.getElementById('cod-loadout-title');
    const subEl = document.getElementById('cod-loadout-sub');
    if (heroArt) heroArt.style.backgroundImage = `url('${meta.art}')`;
    if (kickerEl) kickerEl.textContent = meta.kicker;
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.sub;

    const slotsBar = document.getElementById('cod-backpack-slots');
    if (slotsBar) {
      slotsBar.innerHTML = save.codBackpacks[mode].map((bp, i) => {
        const w = (GameData.WEAPONS && GameData.WEAPONS[bp.weaponId]) || { name: bp.weaponId };
        const wShort = String(w.name || '').split(' ')[0];
        return `
          <button type="button" class="cod-slot-btn ${i === activeIdx ? 'active' : ''}" data-cod-slot="${i}">
            <div class="cod-slot-num">0${i + 1}</div>
            <div class="cod-slot-info">
              <div class="cod-slot-name">${bp.name}</div>
              <div class="cod-slot-weapon">${wShort}</div>
            </div>
          </button>`;
      }).join('');
      slotsBar.querySelectorAll('[data-cod-slot]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.codSlot);
          const s = GameStorage.get();
          s.codActiveSlot[mode] = idx;
          syncActiveCodSlotToLegacy(s, mode);
          GameStorage.save();
          GameAudio.uiClick();
          syncCodRailCard();
          renderCompetitiveLoadoutBars();
          renderCodLoadoutTab();
        });
      });
    }

    const bodyEl = document.getElementById('cod-loadout-body');
    if (!bodyEl) return;

    const allWeapons = Object.values(GameData.WEAPONS || {});
    const cats = GameData.WEAPON_CATEGORIES || [];
    const filteredWeapons = codCatFilter === 'all' ? allWeapons : allWeapons.filter(w => w.type === codCatFilter);
    const curWeapon = (GameData.WEAPONS && GameData.WEAPONS[slot.weaponId]) || allWeapons[0] || { id: 'ak47', name: 'AK47', damage: 30, rpm: 600, magSize: 30 };
    const mkModOpts = (slotName, curId) => Object.values((GameData.ATTACHMENTS && GameData.ATTACHMENTS[slotName]) || {}).map(a => `<option value="${a.id}" ${a.id === (curId || 'none') ? 'selected' : ''}>${a.name}</option>`).join('');
    const allAmmo = Object.values(GameData.AMMO_TIERS || {});
    const allArmors = Object.values(GameData.ARMORS || {});
    const allHelmets = Object.values(GameData.HELMETS || {});

    const ownedSkins = Array.isArray(save.ownedSkins) && save.ownedSkins.length ? save.ownedSkins : ['default'];
    const curSkinId = save.weaponSkins[slot.weaponId] || 'default';
    const skinChipsHtml = ownedSkins.map(sid => {
      const sk = (GameData.SKINS && GameData.SKINS[sid]) || { id: sid, name: sid === 'default' ? '原厂涂装' : sid, swatch: '#475569' };
      return `
        <button type="button" class="cod-skin-chip ${curSkinId === sid ? 'active' : ''}" data-cod-skin="${sid}">
          <span class="cod-skin-dot" style="background:${sk.swatch || '#475569'}"></span>
          <span>${sk.name}</span>
        </button>`;
    }).join('');

    const specialtyMap = {
      bomb: {
        title: '爆破专属套件',
        field: 'bombKit',
        items: [
          { id: 'defuse_kit', name: `${uiIcon('wrench')} 疾速装拆包器`, desc: '安装与拆除星核爆破弹耗时 -40%' },
          { id: 'heavy_shield', name: `${uiIcon('shield')} 重型防爆盾`, desc: '每回合开局额外提供 +35 点防爆护盾' },
          { id: 'utility_pack', name: `${uiIcon('rig')} 战术投掷包`, desc: '手雷 / 闪光弹 / 烟雾弹各携带 3 枚' }
        ]
      },
      arena: {
        title: '演武战术专精',
        field: 'perk',
        items: [
          { id: 'vampire_ammo', name: `${uiIcon('hp')} 击杀回盾`, desc: '每次击杀敌人立刻恢复 +20 点护盾' },
          { id: 'fast_reload', name: `${uiIcon('bolt')} 极速换弹`, desc: '全武器换弹速度提升 +25%' },
          { id: 'overcharge', name: `${uiIcon('target')} 火力过载`, desc: '全武器基础伤害提升 +10%' }
        ]
      },
      duel: {
        title: '1v1 单挑规则',
        field: 'preset',
        items: [
          { id: 'evolution', name: `${uiIcon('switch')} 经典 5 阶进化`, desc: '每击杀自动换枪：步枪→冲锋→霰弹→左轮→狙击' },
          { id: 'rifle_duel', name: `${uiIcon('target')} 全程自选对枪`, desc: '始终使用下方选定的主战武器与弹药决斗' },
          { id: 'sniper_duel', name: `${uiIcon('radar')} 狙霰硬核决斗`, desc: '天璇-99 光束狙 / 裂空-12 霰弹硬核对决' }
        ]
      }
    };
    const spCfg = specialtyMap[mode];
    const curSpVal = slot[spCfg.field];

    const ammoObj = GameData.AMMO_TIERS && GameData.AMMO_TIERS[slot.ammoId];
    const armorObj = GameData.ARMORS && GameData.ARMORS[slot.armorId];
    const helmetObj = GameData.HELMETS && GameData.HELMETS[slot.helmetId];
    const totalShield = (mode === 'bomb' ? ((armorObj ? armorObj.shield : 0) + (helmetObj ? helmetObj.shield : 0) + (slot.bombKit === 'heavy_shield' ? 35 : 0)) : (mode === 'arena' ? (armorObj ? armorObj.shield : 0) : 0));

    bodyEl.innerHTML = `
      <div class="cod-panel">
        <div class="cod-panel-head">
          <span>${uiIcon('target')} 主战枪械仓库（免费全解锁）</span>
          <span class="cod-panel-sub">${curWeapon.name}</span>
        </div>
        <div class="cod-cat-bar">
          <button type="button" class="cod-cat-btn ${codCatFilter === 'all' ? 'active' : ''}" data-cod-cat="all">全部 (${allWeapons.length})</button>
          ${cats.map(c => `<button type="button" class="cod-cat-btn ${codCatFilter === c.id ? 'active' : ''}" data-cod-cat="${c.id}">${c.short}</button>`).join('')}
        </div>
        <div class="cod-weapon-grid">
          ${filteredWeapons.map(w => {
            const cat = GameData.getWeaponCategory ? GameData.getWeaponCategory(w) : { short: w.type || '枪械', color: '#38bdf8' };
            const isSel = w.id === slot.weaponId;
            return `
              <button type="button" class="cod-weapon-card ${isSel ? 'active' : ''}" data-cod-weapon="${w.id}">
                <div class="cod-wc-top">
                  <span class="cod-wc-tag" style="color:${cat.color};">${cat.short}</span>
                  ${isSel ? '<span class="cod-wc-eq">装备中</span>' : ''}
                </div>
                <div class="cod-wc-art asset-media-box${window.EquipmentVisuals?.getWeaponImage?.(w.id) ? ' asset-loading' : ' asset-failed'}">${(window.GameData && GameData.renderItemGraphicSVG) ? GameData.renderItemGraphicSVG({ id: w.id, gearId: w.id, gearType: 'weapon', rarity: 'rare' }).replace('grid-item-art', 'asset-fallback-svg') : ''}${window.EquipmentVisuals?.getWeaponImage?.(w.id) ? `<img src="${escHtml(EquipmentVisuals.getWeaponImage(w.id))}" data-orig-src="${escHtml(EquipmentVisuals.getWeaponImage(w.id))}" alt="" loading="lazy" decoding="async" onload="GameAssetUI.onLoad(this)" onerror="GameAssetUI.onError(this)" />` : ''}</div>
                <div class="cod-wc-name">${w.name}</div>
                <div class="cod-wc-stats">伤 ${w.damage}${w.pellets > 1 ? '×' + w.pellets : ''} · ${w.rpm} RPM · ${w.magSize}发</div>
              </button>`;
          }).join('')}
        </div>
        ${mode !== 'duel' ? `
          <div class="cod-panel-head" style="margin-top:12px;">
            <span>${uiIcon('wrench')} 战术配件工坊</span>
            <span class="cod-panel-sub">瞄具 · 枪口 · 握把 · 弹匣</span>
          </div>
          ${mode === 'bomb' ? (() => {
            const wXp = (save.weaponXp && save.weaponXp[slot.weaponId]) || 0;
            const wLv = GameData.getWeaponLevelInfo ? GameData.getWeaponLevelInfo(wXp) : { lv: 1, maxLv: 10, curXp: 0, needXp: 100 };
            const xpCards = save.weaponXpCards || 0;
            const isMax = wLv.lv >= wLv.maxLv;
            return `<div class="cod-wxp-bar" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;margin-bottom:8px;border-radius:8px;background:rgba(15,23,42,0.72);border:1px solid rgba(232,168,56,0.38);font-size:12px;">
              <span><b>${curWeapon.name.split(' ')[0]}</b> · <b style="color:#e8a838;">Lv.${wLv.lv}/${wLv.maxLv}</b> · 经验卡 <b>${xpCards}</b></span>
              <div style="display:flex;gap:6px;">
                <button type="button" id="btn-cod-use-wxp" class="btn-amber" style="padding:3px 9px;font-size:11px;${(xpCards <= 0 || isMax) ? 'opacity:0.45;cursor:not-allowed;' : ''}" ${(xpCards <= 0 || isMax) ? 'disabled' : ''}>吃经验卡 (+100XP)</button>
                <button type="button" id="btn-cod-buy-wxp" class="btn-outline sm" style="padding:3px 9px;font-size:11px;${(save.credits || 0) < 3500 ? 'opacity:0.45;cursor:not-allowed;' : ''}" ${(save.credits || 0) < 3500 ? 'disabled' : ''}>购买经验卡 (✦3,500)</button>
              </div>
            </div>`;
          })() : ''}
          <div class="cod-mods-grid">
            <label>${uiIcon('target')} 瞄具<select class="cyber-select cod-mod-sel" data-slot="optic">${mkModOpts('optic', slot.mods.optic)}</select></label>
            <label>${uiIcon('gear')} 枪口<select class="cyber-select cod-mod-sel" data-slot="muzzle">${mkModOpts('muzzle', slot.mods.muzzle)}</select></label>
            <label>${uiIcon('wrench')} 握把<select class="cyber-select cod-mod-sel" data-slot="grip">${mkModOpts('grip', slot.mods.grip)}</select></label>
            <label>${uiIcon('rig')} 弹匣<select class="cyber-select cod-mod-sel" data-slot="mag">${mkModOpts('mag', slot.mods.mag)}</select></label>
          </div>` : ''}
        <div class="cod-panel-head" style="margin-top:12px;">
          <span>${uiIcon('vault')} 武器涂装（已解锁）</span>
          <span class="cod-panel-sub">${curWeapon.name.split(' ')[0]}</span>
        </div>
        <div class="cod-skin-strip">${skinChipsHtml}</div>
      </div>

      <div class="cod-panel">
        <div class="cod-panel-head">
          <span>${uiIcon('bag')} ${spCfg.title}</span>
          <span class="cod-panel-sub">${slot.name}</span>
        </div>
        <div class="cod-specialty-grid">
          ${spCfg.items.map(it => `
            <button type="button" class="cod-spec-card ${curSpVal === it.id ? 'active' : ''}" data-cod-spec="${it.id}">
              <div class="cod-spec-name">${it.name}</div>
              <div class="cod-spec-desc">${it.desc}</div>
            </button>`).join('')}
        </div>

        <div class="cod-panel-head" style="margin-top:12px;">
          <span>${uiIcon('shield')} 防护与穿甲弹药</span>
          <span class="cod-panel-sub">零损耗免费配置</span>
        </div>
        <div class="cod-gear-stack">
          ${mode === 'bomb' ? `<label>${uiIcon('helmet')} 防爆头盔<select id="cod-sel-helmet" class="cyber-select">${allHelmets.map(h => `<option value="${h.id}" ${h.id === slot.helmetId ? 'selected' : ''}>${h.name} (盾 ${h.shield})</option>`).join('')}</select></label>` : ''}
          ${mode !== 'duel' ? `<label>${uiIcon('shield')} 战术护甲<select id="cod-sel-armor" class="cyber-select">${allArmors.map(a => `<option value="${a.id}" ${a.id === slot.armorId ? 'selected' : ''}>${a.name} (盾 ${a.shield})</option>`).join('')}</select></label>` : ''}
          <label>${uiIcon('bolt')} 穿甲弹药<select id="cod-sel-ammo" class="cyber-select">${allAmmo.map(a => `<option value="${a.id}" ${a.id === slot.ammoId ? 'selected' : ''}>${a.name} (穿甲 ${Math.round((a.pen || 0.2) * 100)}%)</option>`).join('')}</select></label>
        </div>

        <div class="cod-summary-box">
          <div class="cod-sum-row"><span>当前背包</span><b>0${activeIdx + 1} · ${slot.name}</b></div>
          <div class="cod-sum-row"><span>主战武器</span><b>${curWeapon.name}</b></div>
          <div class="cod-sum-row"><span>弹药穿透</span><b>${Math.round(((ammoObj && ammoObj.pen) || 0.2) * 100)}%</b></div>
          ${mode !== 'duel' ? `<div class="cod-sum-row"><span>开局护盾加成</span><b>+${totalShield}</b></div>` : ''}
        </div>
      </div>`;

    bodyEl.querySelectorAll('.cod-mods-grid, .cod-gear-stack').forEach(tileLoadout);

    const applyEdit = (fn) => {
      const s = GameStorage.get();
      ensureCodBackpacks(s);
      fn(s.codBackpacks[mode][activeIdx], s);
      syncActiveCodSlotToLegacy(s, mode);
      GameStorage.save();
      GameAudio.uiClick();
      syncCodRailCard();
      renderCompetitiveLoadoutBars();
      renderCodLoadoutTab();
    };

    bodyEl.querySelectorAll('[data-cod-cat]').forEach(b => {
      b.addEventListener('click', () => { codCatFilter = b.dataset.codCat || 'all'; GameAudio.uiClick(); renderCodLoadoutTab(); });
    });
    bodyEl.querySelectorAll('[data-cod-weapon]').forEach(b => {
      b.addEventListener('click', () => applyEdit(sl => { sl.weaponId = b.dataset.codWeapon; }));
    });
    bodyEl.querySelectorAll('.cod-mod-sel').forEach(sel => {
      sel.addEventListener('change', () => applyEdit(sl => { sl.mods[sel.dataset.slot] = sel.value; }));
    });
    const codUseXpBtn = bodyEl.querySelector('#btn-cod-use-wxp');
    if (codUseXpBtn) {
      codUseXpBtn.addEventListener('click', () => {
        const s = GameStorage.get();
        if (!s.weaponXp) s.weaponXp = {};
        if ((s.weaponXpCards || 0) <= 0) return alert('武器经验卡不足！可通过「5v5 爆破模式」获胜/完赛获取，或使用该枪实战击杀累积经验，也可在右侧直接购买。');
        const infoBefore = GameData.getWeaponLevelInfo(s.weaponXp[slot.weaponId] || 0);
        if (infoBefore.lv >= infoBefore.maxLv) return alert('该枪械已达满级 Lv.10！');
        s.weaponXpCards--;
        s.weaponXp[slot.weaponId] = (s.weaponXp[slot.weaponId] || 0) + 100;
        GameStorage.save();
        const infoAfter = GameData.getWeaponLevelInfo(s.weaponXp[slot.weaponId]);
        GameAudio.lootReveal(infoAfter.lv > infoBefore.lv ? 'gold' : 'rare');
        renderCodLoadoutTab();
      });
    }
    const codBuyXpBtn = bodyEl.querySelector('#btn-cod-buy-wxp');
    if (codBuyXpBtn) {
      codBuyXpBtn.addEventListener('click', () => {
        const s = GameStorage.get();
        if ((s.credits || 0) < 3500) return alert('断层币不足：还差 ' + (3500 - (s.credits || 0)).toLocaleString() + ' 断层币');
        s.credits -= 3500;
        s.weaponXpCards = (s.weaponXpCards || 0) + 1;
        GameStorage.save();
        GameAudio.uiClick();
        refreshLobby();
        renderCodLoadoutTab();
      });
    }
    bodyEl.querySelectorAll('[data-cod-skin]').forEach(b => {
      b.addEventListener('click', () => applyEdit((sl, s) => { if (!s.weaponSkins) s.weaponSkins = {}; s.weaponSkins[sl.weaponId] = b.dataset.codSkin; }));
    });
    bodyEl.querySelectorAll('[data-cod-spec]').forEach(b => {
      b.addEventListener('click', () => applyEdit(sl => { sl[spCfg.field] = b.dataset.codSpec; }));
    });
    const hSel = bodyEl.querySelector('#cod-sel-helmet');
    if (hSel) hSel.addEventListener('change', () => applyEdit(sl => { sl.helmetId = hSel.value; }));
    const arSel = bodyEl.querySelector('#cod-sel-armor');
    if (arSel) arSel.addEventListener('change', () => applyEdit(sl => { sl.armorId = arSel.value; }));
    const amSel = bodyEl.querySelector('#cod-sel-ammo');
    if (amSel) amSel.addEventListener('change', () => applyEdit(sl => { sl.ammoId = amSel.value; }));

    const resetBtn = document.getElementById('btn-cod-reset-slot');
    if (resetBtn) {
      resetBtn.onclick = () => applyEdit((_sl, s) => {
        const defs = getCodDefaultPresets(mode);
        s.codBackpacks[mode][activeIdx] = validateCodSlot(defs[activeIdx], defs[activeIdx]);
      });
    }
    const goMatchBtn = document.getElementById('btn-cod-go-match');
    if (goMatchBtn) {
      goMatchBtn.onclick = () => {
        GameAudio.uiClick();
        const homeBtn = document.querySelector('.nav-btn[data-tab="multi"]');
        if (homeBtn) homeBtn.click();
        openDeployPrepHub();
      };
    }
  }

  function applyLockedMode(zone) {
    const validZones = ['extraction', 'arena', 'bomb', 'duel', 'br'];
    const z = validZones.includes(zone) ? zone : 'extraction';
    activeHubZone = z;
    try { sessionStorage.setItem('sz_locked_mode', z); } catch { }

    // 1. 模式按钮亮框跟着当前模式走
    document.querySelectorAll('#mode-hub-switcher .mode-zone-card').forEach(card => {
      const on = card.dataset.zone === z;
      card.classList.toggle('active', on);
      card.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    // 2. Show ONLY the chosen mode's dedicated matching/lobby panel
    validZones.forEach(m => {
      const p = document.getElementById('zone-panel-' + m);
      if (p) {
        p.classList.toggle('hidden', m !== z);
        p.classList.toggle('active', m === z);
      }
    });

    // 3. Lock Friend Room creator mode selector strictly to the current mode
    const cm = document.getElementById('mp-create-mode');
    if (cm) {
      cm.value = z;
      Array.from(cm.options).forEach(opt => { opt.hidden = (opt.value !== z); opt.disabled = (opt.value !== z); });
    }

    // 4. Rename primary lobby tab & strictly show ONLY mode-appropriate tabs & economy pills
    const isExt = (z === 'extraction');
    const isBr = (z === 'br');
    const isDuel = (z === 'duel');
    const hasCodBackpack = !isExt && !isBr;
    const mainTabLabels = {
      extraction: '突袭大厅',
      arena: '演武大厅',
      bomb: '爆破大厅',
      br: '猎场大厅',
      duel: '单挑大厅'
    };
    const multiBtn = document.querySelector('.nav-btn[data-tab="multi"]');
    if (multiBtn) multiBtn.textContent = mainTabLabels[z] || '模式大厅';
    const mhubMultiBtn = document.getElementById('mhub-btn-multi');
    if (mhubMultiBtn) mhubMultiBtn.textContent = `🎮 ${mainTabLabels[z] || '对局大厅'}`;

    const codNavBtn = document.getElementById('nav-btn-cod-loadout');
    const codMhubBtn = document.getElementById('mhub-btn-cod-loadout');
    const codMeta = COD_MODE_META[z];
    if (codNavBtn) {
      codNavBtn.classList.toggle('hidden', !hasCodBackpack);
      if (codMeta) codNavBtn.textContent = codMeta.loadoutNav;
    }
    if (codMhubBtn) {
      codMhubBtn.classList.toggle('hidden', !hasCodBackpack);
      if (codMeta) codMhubBtn.innerHTML = `${uiIcon('bag')} ${codMeta.loadoutNav}`;
    }

    // Sync Right-Rail Image-Led Mode Visual Hero
    const heroBox = document.getElementById('zone-visual-hero');
    const heroImg = document.getElementById('zone-visual-img');
    const heroTag = document.getElementById('zone-visual-tag');
    const heroTitle = document.getElementById('zone-visual-title');
    const heroTutBtn = document.getElementById('btn-zone-visual-tut');
    const vBuild = (window.GameData && GameData.APP_BUILD) || 289;
    const zoneVisualMeta = {
      extraction: { tag: '搜物资 · 活着撤离', title: '断层突袭', img: `icons/art_extraction.webp?v=${vBuild}` },
      arena:      { tag: '4v4 团队竞技',   title: '4v4 星穹演武', img: `icons/art_arena.webp?v=${vBuild}` },
      bomb:       { tag: '5v5 爆破攻防',  title: '5v5 星核爆破', img: `icons/art_bomb.webp?v=${vBuild}` },
      br:         { tag: '大型战区 · 生存', title: '星蚀猎场', img: `icons/art_arena.webp?v=${vBuild}` },
      duel:       { tag: '1v1 宿命对决', title: '1v1 宿命单挑', img: `icons/art_duel.webp?v=${vBuild}` }
    }[z];
    if (zoneVisualMeta && heroBox) {
      heroBox.dataset.zone = z;
      if (heroTag) heroTag.textContent = zoneVisualMeta.tag;
      if (heroTitle) heroTitle.textContent = zoneVisualMeta.title;
      if (heroImg && heroImg.getAttribute('src') !== zoneVisualMeta.img) {
        heroImg.classList.add('is-swapping');
        heroImg.src = zoneVisualMeta.img;
        setTimeout(() => heroImg.classList.remove('is-swapping'), 45);
      }
      if (heroTutBtn) {
        heroTutBtn.onclick = () => {
          const proxy = document.querySelector(`#zone-panel-${z} [data-open-mode-tut]`);
          if (proxy) proxy.click();
        };
      }
    }
    const createSel = document.getElementById('mp-create-mode');
    if (createSel && typeof activeHubZone === 'string' && createSel.value !== activeHubZone) createSel.value = activeHubZone;
    syncLobbyDeployCorner();

    // Extraction-only tabs & left-rail/dock cards: 仓库 / 收藏馆 / 黑市 / 交易行 / 任务 / 改枪涂装 / 手册补给
    ['stash', 'collection', 'market', 'exchange', 'missions', 'skins', 'topup'].forEach(t => {
      const btn = document.querySelector(`.nav-btn[data-tab="${t}"]`);
      if (btn) btn.classList.toggle('hidden', !isExt);
    });
    document.querySelectorAll('[data-ext-only="1"]').forEach(el => {
      el.classList.toggle('hidden', !isExt);
    });
    document.querySelectorAll('[data-comp-only="1"]').forEach(el => {
      el.classList.toggle('hidden', !hasCodBackpack);
    });
    // Duel has no ranked leaderboard; Bomb/Arena/BR show mode-named Leaderboard tab
    const lbBtn = document.querySelector('.nav-btn[data-tab="leaderboard"]');
    const mhubLbBtn = document.getElementById('mhub-btn-leaderboard');
    const lbLabels = { extraction: '排行', bomb: '爆破排行', arena: '演武排行', br: '猎场排行', duel: '排行' };
    if (lbBtn) {
      lbBtn.classList.toggle('hidden', isDuel);
      lbBtn.textContent = lbLabels[z] || '排行';
    }
    if (mhubLbBtn) {
      mhubLbBtn.classList.toggle('hidden', isDuel);
      mhubLbBtn.textContent = `🏆 ${lbLabels[z] || '全服排行'}`;
    }
    if (z === 'extraction' || z === 'arena' || z === 'bomb' || z === 'br') {
      currentLbTab = z;
      document.querySelectorAll('#lb-subtabs .subtab-btn').forEach(b => b.classList.toggle('active', b.dataset.lb === z));
    }

    if (hasCodBackpack) {
      syncActiveCodSlotToLegacy(GameStorage.get(), z);
      syncCodRailCard();
      renderCodLoadoutTab();
    }

    // Hide Extraction-only top-bar currency & stash value pills outside Extraction mode!
    document.querySelectorAll('.stat-pill.credits, .stat-pill.stash-val').forEach(el => {
      el.classList.toggle('hidden', !isExt);
    });
    // Hide rank pill in 1v1 Duel
    const rankPill = document.getElementById('ui-rank-pill');
    if (rankPill) rankPill.classList.toggle('hidden', isDuel);

    // Ensure user lands on the dedicated mode lobby hall
    if (multiBtn) multiBtn.click();
    refreshLobby();
  }

  function syncLobbyDeployCorner() {
    const z = activeHubZone || 'extraction';
    const vBuild = (window.GameData && GameData.APP_BUILD) || 289;
    const metaMap = {
      extraction: { tag: '搜物资 · 活着撤离', title: '断层突袭', img: `icons/art_extraction.webp?v=${vBuild}` },
      arena:      { tag: '4v4 团队竞技',   title: '4v4 星穹演武', img: `icons/art_arena.webp?v=${vBuild}` },
      bomb:       { tag: '5v5 爆破攻防',  title: '5v5 星核爆破', img: `icons/art_bomb.webp?v=${vBuild}` },
      br:         { tag: '大型战区 · 生存', title: '星蚀猎场', img: `icons/art_arena.webp?v=${vBuild}` },
      duel:       { tag: '1v1 宿命对决', title: '1v1 宿命单挑', img: `icons/art_duel.webp?v=${vBuild}` }
    };
    const m = metaMap[z] || metaMap.extraction;
    setLobbyBackdropImage(m.img);
    const qdImg = document.getElementById('lobby-qd-img');
    const qdTag = document.getElementById('lobby-qd-tag');
    const qdTitle = document.getElementById('lobby-qd-title');
    const qdRank = document.getElementById('lobby-qd-rank');
    const qdMeta = document.getElementById('lobby-qd-meta');
    const prepTitle = document.getElementById('deploy-prep-title');

    if (qdImg && qdImg.getAttribute('src') !== m.img) qdImg.src = m.img;
    if (qdTag) qdTag.textContent = m.tag;
    if (qdTitle) qdTitle.textContent = m.title;
    if (prepTitle) prepTitle.textContent = `${m.title}`;

    const save = GameStorage.get();
    const rMap = allRanks(save);
    if (qdRank) {
      if (z === 'duel') qdRank.textContent = '纯娱乐';
      else qdRank.textContent = `✦ ${rMap[z] != null ? rMap[z] : 100} RP`;
    }
    if (qdMeta) {
      if (z === 'extraction') {
        const mapSel = document.getElementById('mp-create-map');
        const mapIdNow = (mapSel && mapSel.value) || selectedMapId || 'cargo_bay';
        const mapOpt = mapSel && mapSel.options[mapSel.selectedIndex];
        const mapShort = mapOpt ? mapOpt.text.replace(/^\[.*?\]\s*/, '').split('·')[0].trim() : '浮空转运港';
        const dId = ensureValidExtractDiff(mapIdNow);
        const dShort = (GameData.EXTRACTION_DIFFICULTIES && GameData.EXTRACTION_DIFFICULTIES[dId] && GameData.EXTRACTION_DIFFICULTIES[dId].short) || '浅层';
        const sqBtn = document.querySelector('#mp-squad-pills .sq-pill.active');
        const sqLblBase = sqBtn ? sqBtn.textContent.trim() : '四排';
        const capD = Math.max(0, selectedSquadSize - 1);
        const curCntD = 1 + Math.min(capD, lobbySquadMembers.length);
        const sqLbl = `${sqLblBase}(${curCntD}/${selectedSquadSize})`;
        const rkLbl = (save.rankedEnabled !== false) ? '排位' : '匹配';
        qdMeta.textContent = `${mapShort} · ${dShort} · ${sqLbl} · ${rkLbl}`;
      } else if (z === 'duel') {
        qdMeta.textContent = '仅限开房 / 进房 · 零奖励切磋';
      } else if (z === 'bomb') {
        const rkLbl = (save.rankedEnabled !== false) ? '排位' : '匹配';
        qdMeta.textContent = `BO9 攻防爆破 · 免费配装 · ${rkLbl}`;
      } else if (z === 'br') {
        const rkLbl = (save.rankedEnabled !== false) ? '排位' : '匹配';
        qdMeta.textContent = `1800×1800m 超大正方形 · 专属第三人称 · ${rkLbl}`;
      } else {
        const rkLbl = (save.rankedEnabled !== false) ? '排位' : '匹配';
        qdMeta.textContent = `击杀超频 · 免费配装 · ${rkLbl}`;
      }
    }
    const startBtn = document.getElementById('btn-open-deploy-hub');
    const soloBtn = document.getElementById('btn-quick-solo-home');
    if (startBtn) startBtn.innerHTML = z === 'duel' ? '⚔️ 创建 / 进房单挑' : '▶ 出战准备';
    if (soloBtn) soloBtn.classList.toggle('hidden', z === 'duel');
  }

  function openDeployPrepHub() {
    const ov = document.getElementById('deploy-prep-overlay');
    if (!ov) return;
    const createSel = document.getElementById('mp-create-mode');
    if (createSel && typeof activeHubZone === 'string' && createSel.value !== activeHubZone) createSel.value = activeHubZone;
    renderExtractDifficultyUI(createSel ? createSel.value : selectedMapId);
    syncLobbyDeployCorner();
    renderAllModeRankCards();
    renderCompetitiveLoadoutBars();
    ov.classList.remove('hidden');
    renderMapPick((document.getElementById('mp-create-map') || {}).value || selectedMapId);
  }

  function closeDeployPrepHub() {
    const ov = document.getElementById('deploy-prep-overlay');
    if (ov) ov.classList.add('hidden');
  }

  function openModeGateway(forceOpen = false) {
    const modal = document.getElementById('mode-gateway-modal');
    if (!modal) return;
    if (!forceOpen && !document.getElementById('result-overlay').classList.contains('hidden')) return; // 正在看补结算，别盖住
    let savedMode = null;
    try { savedMode = sessionStorage.getItem('sz_locked_mode'); } catch { }
    if (!forceOpen && savedMode && ['extraction', 'arena', 'bomb', 'duel', 'br'].includes(savedMode)) {
      applyLockedMode(savedMode);
      return;
    }
    modal.classList.remove('hidden');
  }

  function offerFirstMatchGateway() {
    const save = GameStorage.get();
    if (!save.firstMatchCompleted || save.modeGatewayIntroduced) return;
    if (!document.getElementById('mode-gateway-modal')) return;
    save.modeGatewayIntroduced = true;
    GameStorage.save();
    openModeGateway(true);
  }

  function promptFirstTimeOnboarding({ showModeGateway = false, force = false } = {}) {
    const save = GameStorage.get();
    const invite = document.getElementById('onboarding-invite-modal');
    if (!save.tutorialDone && !save.tutorialRewardClaimed) {
      document.getElementById('mode-gateway-modal')?.classList.add('hidden');
      applyLockedMode('extraction');
      if (invite) invite.classList.remove('hidden');
      return;
    }
    if (invite) invite.classList.add('hidden');
    if (!document.getElementById('result-overlay').classList.contains('hidden')) return; // 正在看补结算，关掉后才介绍模式
    if (save.firstMatchCompleted && !save.modeGatewayIntroduced) {
      offerFirstMatchGateway();
    } else if (showModeGateway && (save.modeGatewayIntroduced || save.missions.progress.matches > 0 || save.stats.raids > 0 || save.stats.duelWins > 0)) {
      openModeGateway(force);
    }
  }

  function initModeHubZones() {
    // Bind login mode gateway cards + dismiss controls (X, backdrop, Escape)
    const gwModal = document.getElementById('mode-gateway-modal');
    const gwCloseBtn = document.getElementById('btn-mode-gateway-close');
    const closeGw = () => {
      if (gwModal) gwModal.classList.add('hidden');
    };
    if (gwCloseBtn) {
      gwCloseBtn.addEventListener('click', () => { GameAudio.uiClick(); closeGw(); });
    }
    if (gwModal) {
      gwModal.addEventListener('click', e => {
        if (e.target === gwModal) { GameAudio.uiClick(); closeGw(); }
      });
    }
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && gwModal && !gwModal.classList.contains('hidden')) {
        e.preventDefault();
        closeGw();
      }
    });
    document.querySelectorAll('#mode-gateway-modal .gw-mode-card').forEach(card => {
      card.addEventListener('click', () => {
        GameAudio.uiClick();
        const mode = card.dataset.gwMode || 'extraction';
        closeGw();
        applyLockedMode(mode);
      });
    });

    // Discreet mode switch button inside Settings modal
    const swModeBtn = document.getElementById('btn-switch-game-mode');
    if (swModeBtn) {
      swModeBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const sm = document.getElementById('settings-modal');
        if (sm) sm.classList.add('hidden');
        openModeGateway(true);
      });
    }

    document.querySelectorAll('#mode-hub-switcher .mode-zone-card').forEach(card => {
      card.addEventListener('click', () => {
        GameAudio.uiClick();
        applyLockedMode(card.dataset.zone || 'extraction');
      });
    });

    // Apply locked mode on initial boot (hides switcher immediately)
    let initLocked = null;
    try { initLocked = sessionStorage.getItem('sz_locked_mode'); } catch { }
    applyLockedMode(initLocked || 'extraction');

    document.querySelectorAll('[data-jump-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        const t = document.querySelector(`.nav-btn[data-tab="${btn.dataset.jumpTab}"]`);
        if (t) t.click();
      });
    });

    const getMap = () => {
      const el = document.getElementById('mp-create-map');
      return (el && el.value) || selectedMapId || 'cargo_bay';
    };
    const bindSolo = (id, m) => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', () => {
        GameAudio.uiClick();
        if (tryPeakRankRealMatchLaunch(m)) return;
        const mp = getMap();
        const sqOpts = getLobbySquadOptions();
        const go = () => GameEngine.start(m, null, mp, m === 'extraction' ? { difficulty: ensureValidExtractDiff(mp), ...sqOpts } : sqOpts);
        if (m === 'extraction' && window.__checkPreDeployAndLaunch) window.__checkPreDeployAndLaunch(mp, go);
        else go();
      });
    };
    bindSolo('btn-zone-solo-ext', 'extraction');
    bindSolo('btn-zone-solo-arena', 'arena');
    bindSolo('btn-zone-solo-bomb', 'bomb');
    bindSolo('btn-zone-solo-br', 'br');
    bindSolo('btn-zone-solo-duel', 'duel');

    // AAA Clean Home <-> Step-2 Tactical Deployment Prep Hub bindings
    const openHubBtn = document.getElementById('btn-open-deploy-hub');
    const qdCard = document.getElementById('lobby-qd-card');
    const closeHubBtn = document.getElementById('btn-close-deploy-prep');
    const hubBackdrop = document.getElementById('deploy-prep-backdrop');
    const quickSoloHome = document.getElementById('btn-quick-solo-home');
    const quickSwHome = document.getElementById('btn-quick-switch-mode');
    const prepSwMode = document.getElementById('btn-deploy-prep-switch-mode');
    const mapSel = document.getElementById('mp-create-map');

    if (openHubBtn) openHubBtn.addEventListener('click', () => { GameAudio.uiClick(); openDeployPrepHub(); });
    if (qdCard) {
      qdCard.addEventListener('click', () => { GameAudio.uiClick(); openDeployPrepHub(); });
      qdCard.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); GameAudio.uiClick(); openDeployPrepHub(); }
      });
    }
    if (closeHubBtn) closeHubBtn.addEventListener('click', () => { GameAudio.uiClick(); closeDeployPrepHub(); });
    if (hubBackdrop) hubBackdrop.addEventListener('click', () => closeDeployPrepHub());
    if (quickSwHome) quickSwHome.addEventListener('click', () => { GameAudio.uiClick(); closeDeployPrepHub(); openModeGateway(true); });
    if (prepSwMode) prepSwMode.addEventListener('click', () => { GameAudio.uiClick(); closeDeployPrepHub(); openModeGateway(true); });
    if (quickSoloHome) {
      quickSoloHome.addEventListener('click', () => {
        if (activeHubZone === 'duel') {
          GameAudio.uiClick();
          openDeployPrepHub();
          showToast('1v1 单挑仅限创建房间或输入房号加入');
          return;
        }
        const soloIdMap = { extraction: 'btn-zone-solo-ext', arena: 'btn-zone-solo-arena', bomb: 'btn-zone-solo-bomb', br: 'btn-zone-solo-br' };
        const soloBtn = document.getElementById(soloIdMap[activeHubZone] || 'btn-zone-solo-ext');
        if (soloBtn) soloBtn.click();
      });
    }
    if (mapSel) mapSel.addEventListener('change', () => {
      selectedMapId = mapSel.value || selectedMapId;
      renderExtractDifficultyUI(selectedMapId);
      renderMapSelector();
      syncLobbyDeployCorner();
    });
    renderExtractDifficultyUI(mapSel ? mapSel.value : selectedMapId);
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const ov = document.getElementById('deploy-prep-overlay');
        if (ov && !ov.classList.contains('hidden')) closeDeployPrepHub();
      }
    });
    ['btn-mp-quick-ext', 'btn-mp-quick-arena', 'btn-mp-quick-bomb', 'btn-mp-quick-br', 'btn-mp-quick-duel', 'btn-zone-solo-ext', 'btn-zone-solo-arena', 'btn-zone-solo-bomb', 'btn-zone-solo-br', 'btn-zone-solo-duel', 'btn-mp-create', 'btn-mp-join-code'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', () => closeDeployPrepHub());
    });

    const createSel = document.getElementById('mp-create-mode');
    if (createSel && typeof activeHubZone === 'string' && createSel.value !== activeHubZone) createSel.value = activeHubZone;
    syncLobbyDeployCorner();
    renderCompetitiveLoadoutBars();
  }

  // ==================== NPC MISSIONS, BP TASKS & CYBERPUNK STATIC MEGAPHONE ====================
  let megaphoneBannerTimer = null;
  function showCyberMegaphoneBanner(sender, text) {
    const el = document.getElementById('cyber-megaphone-banner');
    const sEl = document.getElementById('mega-banner-sender');
    const tEl = document.getElementById('mega-banner-text');
    if (!el) return;
    if (sEl) sEl.textContent = `[${sender || '行者'}]`;
    const safeMegaText = (window.GameData && GameData.filterSensitiveText) ? GameData.filterSensitiveText(text) : text;
    if (tEl) tEl.textContent = safeMegaText;
    el.classList.remove('hidden');
    if (window.GameAudio && GameAudio.cyberMegaphone) GameAudio.cyberMegaphone();
    clearTimeout(megaphoneBannerTimer);
    megaphoneBannerTimer = setTimeout(() => el.classList.add('hidden'), 6500);
  }

  function initMissionsAndMegaphoneUI() {
    const refreshVisibleMissions = () => {
      if (!document.hidden && document.getElementById('missions-list')?.offsetParent && GameStorage.refreshMissionPeriods()) {
        renderMissionsTab();
      }
    };
    document.addEventListener('visibilitychange', refreshVisibleMissions);
    setInterval(refreshVisibleMissions, 30000);
    const topBtn = document.getElementById('btn-open-megaphone');
    if (topBtn) {
      topBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const mTab = document.querySelector('.nav-btn[data-tab="missions"]');
        if (mTab) mTab.click();
      });
    }
    if (window.GameNet && GameNet.on) {
      GameNet.on('megaphone', msg => {
        showCyberMegaphoneBanner(msg.from, msg.text);
      });
    }
  }

  let _missionsActiveCat = 'all';
  // 断层档案：听过的留着重看，没听过的只写去哪找
  function storyCards() {
    return Object.entries(GameData.STORY).map(([mapId, ch]) => {
      const n = GameRift.storyRead(mapId), done = n >= ch.logs.length;
      const logs = ch.logs.map((l, i) => {
        if (i > n) return '<div class="story-log locked">听完前一段才知道在哪</div>';
        if (i === n) return `<div class="story-log next">下一段：【${l.at}】的记录仪</div>`;
        const t = GameRift.logText(l);
        return `<div class="story-log"><i>${escHtml(t.by)}</i><p>${escHtml(t.text)}</p></div>`;
      }).join('');
      return `<div class="mission-card story-card${done ? ' done' : ''}">
        <div class="story-head"><b>${ch.no} · ${ch.title}</b><span>${GameData.MAPS[mapId].name} · ${n}/${ch.logs.length}</span></div>
        ${logs}
        <div class="mission-rw-chips"><span class="rw-chip">每段 ✦3,000</span><span class="rw-chip">${done ? '已寄出' : '听完'} ✦15,000 · ◈40</span></div>
      </div>`;
    }).join('');
  }

  function renderMissionsTab() {
    const listEl = document.getElementById('missions-list');
    const megaEl = document.getElementById('megaphone-panel-body');
    const bpPill = document.getElementById('missions-bp-pill');
    if (!listEl || !GameData.MISSIONS) return;
    const save = GameStorage.get();
    const now = Date.now();

    // 分類篩選導覽列（全部／主线／每日／每周／悬赏委托，統一使用戰術 SVG 圖示零 Emoji）
    const mCatIcon = id => uiIcon(id === 'main' ? 'ico-target' : id === 'daily' ? 'ico-bolt' : id === 'weekly' ? 'ico-radar' : id === 'bounty' ? 'ico-vault' : 'ico-list');
    const filterEl = document.getElementById('missions-filter');
    if (filterEl) {
      filterEl.innerHTML = (GameData.MISSION_CATEGORIES || []).map(c =>
        `<button class="mission-filter-btn ${c.id === _missionsActiveCat ? 'active' : ''}" data-mcat="${c.id}" type="button">${mCatIcon(c.id)} ${c.name}</button>`
      ).join('');
      filterEl.querySelectorAll('button[data-mcat]').forEach(b => {
        b.addEventListener('click', () => {
          _missionsActiveCat = b.dataset.mcat;
          renderMissionsTab();
        });
      });
    }

    if (bpPill && save.battlePass) {
      const p = GameData.getBattlePassProgress ? GameData.getBattlePassProgress(save.battlePass.xp || 0) : { lv: 1, maxLv: 50, curXp: 0, nextNeed: 350 };
      bpPill.textContent = p.lv >= p.maxLv ? `手册 Lv.${p.maxLv} MAX` : `手册 Lv.${p.lv}/${p.maxLv} · ${p.curXp}/${p.nextNeed} XP`;
    }

    const zeroKnows = GameRift.storyRead('void_citadel') >= GameData.STORY.void_citadel.logs.length;
    const visible = GameData.MISSIONS.filter(m =>
      _missionsActiveCat === 'all' || (m.category || 'npc') === _missionsActiveCat
    );
    listEl.innerHTML = _missionsActiveCat === 'story' ? storyCards() : visible.map(m => {
      const npc = (GameData.NPCS && GameData.NPCS[m.npcId]) || { icon: '', name: '战术指挥部', role: '任务', color: '#2cf4ff', quote: '' };
      const cat = (GameData.MISSION_CATEGORIES || []).find(c => c.id === (m.category || 'npc')) || { id: 'all', name: '委托' };
      const { progress: cur, claimed: isClaimed, claimable } = GameStorage.getMissionStatus(m, now);
      const pct = Math.round((cur / m.target) * 100);
      const status = isClaimed ? '已领取' : claimable ? '可领取' : cur < m.target ? `尚需 ${m.target - cur}` : '等待当前周期';
      const starN = m.stars || 1;
      const stars = '★'.repeat(starN) + '☆'.repeat(Math.max(0, 5 - starN));
      const npcOpId = (npc.avatar && (npc.avatar.match(/portrait_([a-z]+)\./i) || [])[1]) || 'phantom';
      const ava = npc.avatar ? `<img src="${escHtml(npc.avatar)}?v=${GameData.APP_BUILD}" alt="${escHtml(npc.name)}" onerror="if(window.GameData&&GameData.walkerIconFallback)GameData.walkerIconFallback(this,'${npcOpId}')">` : `<span>${uiIcon('ico-solo')}</span>`;
      const rwChips = [];
      if (m.reward.ticket && GameData.GEAR_TICKETS && GameData.GEAR_TICKETS[m.reward.ticket.tier]) {
        rwChips.push(`<span class="rw-chip">${GameData.GEAR_TICKETS[m.reward.ticket.tier].name}×${m.reward.ticket.amt}</span>`);
      }
      if (m.reward.bpXp) rwChips.push(`<span class="rw-chip">+${m.reward.bpXp} 积分</span>`);
      if (m.reward.credits) rwChips.push(`<span class="rw-chip">✦${m.reward.credits.toLocaleString()}</span>`);
      if (m.reward.diamonds) rwChips.push(`<span class="rw-chip">◈${m.reward.diamonds}</span>`);
      return `
        <div class="mission-card ${m.group === 'bp' ? 'bp-task' : ''} ${isClaimed ? 'claimed' : ''} cat-${m.category || 'npc'}">
          <div class="mission-npc-row">
            <div class="mission-npc-ava" style="border-color:${npc.color}66;background:${npc.color}1f;">${ava}</div>
            <div style="flex:1;min-width:0;">
              <div style="font-size:12px;font-weight:800;color:${npc.color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${npc.name}</div>
              <div style="font-size:10px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${npc.role}</div>
            </div>
            <span class="mission-cat-tag">${mCatIcon(cat.id)} ${cat.name}</span>
          </div>
          <div class="mission-quote">${m.npcId === 'zero' && zeroKnows ? '“……那段录音你也听过了？别告诉别人。”' : npc.quote || ''}</div>
          <div style="font-weight:800;font-size:13.5px;">${m.title} <span class="mission-stars">${stars}</span></div>
          <div style="font-size:11.5px;color:var(--muted);">${m.desc}</div>
          <div class="mission-prog-bar"><div class="mission-prog-fill" style="width:${pct}%"></div></div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:11px;color:var(--cyan);font-weight:800;font-family:'JetBrains Mono',monospace;">${cur}/${m.target}</span>
            <span style="font-size:10px;color:var(--muted);">${status}</span>
          </div>
          <div class="mission-rw-chips">${rwChips.join('')}</div>
          <button class="${claimable ? 'btn-primary-glow sm-btn' : 'btn-outline'}" style="width:100%;margin-top:4px;" data-claim-mission="${m.id}" ${claimable ? '' : 'disabled'}>
            ${isClaimed ? '已领取' : (claimable ? '领取奖励' : '进行中')}
          </button>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('button[data-claim-mission]:not([disabled])').forEach(btn => {
      btn.addEventListener('click', () => {
        const mid = btn.dataset.claimMission;
        const m = GameData.MISSIONS.find(x => x.id === mid);
        if (!m) return;
        const s = GameStorage.get();
        if (!GameStorage.getMissionStatus(m).claimable) {
          renderMissionsTab();
          return;
        }
        grantMission(m);
        let ticketMsg = '';
        if (m.reward.ticket) {
          const tkName = (GameData.GEAR_TICKETS && GameData.GEAR_TICKETS[m.reward.ticket.tier]) ? GameData.GEAR_TICKETS[m.reward.ticket.tier].name : '战备券';
          ticketMsg = `\n🎟️ 获得 ${tkName} ×${m.reward.ticket.amt || 1}（可在大厅/仓库直接一键配装）！`;
        }
        GameStorage.save();
        GameAudio.lootReveal('gold');
        refreshLobby();
        alert(`🎉 任务【${m.title}】奖励已领取！${ticketMsg}${m.reward.bpXp ? `\n👑 手册积分 +${m.reward.bpXp} XP！` : ''}${(m.reward.credits || m.reward.diamonds) ? '\n📮 货币奖励已发至右上角「📮 邮箱」查收！' : ''}`);
      });
    });

    // Render Cyberpunk Static-Noise Megaphone Unlock / Broadcast Console
    if (megaEl && GameData.CYBER_MEGAPHONE) {
      const cfg = GameData.CYBER_MEGAPHONE;
      if (!save.ownedMegaphone) {
        megaEl.innerHTML = `
          <div style="background:rgba(8,12,26,0.8);border:1px solid rgba(255,92,168,0.35);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:12.5px;color:#ff99cc;font-weight:800;">未解锁</div>
            <button id="btn-unlock-mega-dia" class="btn-primary-glow" style="width:100%;">◈ ${cfg.diamondPrice} 解锁</button>
            <button id="btn-unlock-mega-crd" class="btn-amber" style="width:100%;">✦ ${cfg.creditsPrice.toLocaleString()} 解锁</button>
          </div>
        `;
        const bDia = document.getElementById('btn-unlock-mega-dia');
        const bCrd = document.getElementById('btn-unlock-mega-crd');
        if (bDia) bDia.addEventListener('click', () => {
          const s = GameStorage.get();
          if ((s.diamonds || 0) < cfg.diamondPrice) return alert(`◈ 蚀晶不足（需要 ${cfg.diamondPrice} 蚀晶）！`);
          s.diamonds -= cfg.diamondPrice;
          s.ownedMegaphone = true;
          GameStorage.save();
          if (window.GameAudio && GameAudio.cyberMegaphone) GameAudio.cyberMegaphone();
          refreshLobby();
          alert('📢 恭喜解锁【赛博朋克 · 故障杂音喇叭】！现在可以随时向全服发广播啦！');
        });
        if (bCrd) bCrd.addEventListener('click', () => {
          const s = GameStorage.get();
          if ((s.credits || 0) < cfg.creditsPrice) return alert(`✦ 断层币不足（需要 ${cfg.creditsPrice.toLocaleString()} 断层币）！`);
          s.credits -= cfg.creditsPrice;
          s.ownedMegaphone = true;
          GameStorage.save();
          if (window.GameAudio && GameAudio.cyberMegaphone) GameAudio.cyberMegaphone();
          refreshLobby();
          alert('📢 恭喜使用断层币解锁【赛博朋克 · 故障杂音喇叭】！现在可以随时向全服发广播啦！');
        });
      } else {
        megaEl.innerHTML = `
          <div style="background:rgba(8,14,28,0.85);border:1px solid rgba(44,244,255,0.45);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:12px;color:#18ffa8;font-weight:800;">✅ 已解锁 · 频道信号满格</div>
            <input id="mega-msg-input" class="cyber-input" maxlength="64" placeholder="输入全服赛博广播内容（最多64字）…" />
            <button id="btn-send-megaphone" class="btn-primary-glow" style="width:100%;">📡 发送全服杂音广播</button>
            <button id="btn-test-mega-sfx" class="btn-outline" style="width:100%;font-size:11.5px;">🔊 试听赛博电流杂音特效</button>
          </div>
        `;
        const sendBtn = document.getElementById('btn-send-megaphone');
        const testBtn = document.getElementById('btn-test-mega-sfx');
        if (sendBtn) sendBtn.addEventListener('click', () => {
          const inp = document.getElementById('mega-msg-input');
          const txt = inp ? inp.value.trim() : '';
          if (!txt) return alert('请输入要广播的内容！');
          if (window.GameData && GameData.containsSensitiveWord && GameData.containsSensitiveWord(txt)) {
            return alert('⚠️ 全服广播包含敏感或违规词汇，请修改后再发送！');
          }
          const sender = (window.GameAuth && GameAuth.getDisplayName) ? GameAuth.getDisplayName() : (GameStorage.get().nickname || '行者');
          const sent = (window.GameNet && GameNet.sendMegaphone) ? GameNet.sendMegaphone(txt, sender) : false;
          if (!sent) showCyberMegaphoneBanner(sender, txt);
          if (inp) inp.value = '';
        });
        if (testBtn) testBtn.addEventListener('click', () => {
          showCyberMegaphoneBanner(GameStorage.get().nickname || '行者', '⚡ 信号接入测试：全频段赛博电台已上线！');
        });
      }
    }
  }

  // ==================== TACTICAL MAILBOX SYSTEM ====================
  function updateMailBadge() {
    const badge = document.getElementById('mail-unread-badge');
    if (!badge || !GameStorage.getUnreadMailCount) return;
    const cnt = GameStorage.getUnreadMailCount();
    badge.textContent = cnt > 99 ? '99+' : String(cnt);
    badge.classList.toggle('hidden', cnt <= 0);
  }

  async function syncServerMail() {
    const token = (window.GameAuth && GameAuth.getToken) ? GameAuth.getToken() : '';
    if (!token) return;
    try {
      const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
      const r = await fetch(base + '/api/mail?token=' + encodeURIComponent(token));
      const d = await r.json();
      GameData.sanitizePayload(d);
      if (r.ok && d.ok && Array.isArray(d.mailbox)) {
        if (GameAuth.getToken() !== token) return;
        if (d.rev !== GameAuth.getCloudRev()) {
          await GameAuth.refreshCloudSave();
          return;
        }
        const s = GameStorage.get();
        if (!Array.isArray(s.mailbox)) s.mailbox = [];
        const localIds = new Set(s.mailbox.map(m => m.id));
        const clearedIds = new Set(s.clearedClaimedMailIds || []);
        let added = false;
        d.mailbox.forEach(m => {
          if (m && m.id && !localIds.has(m.id) && !clearedIds.has(m.id)) {
            s.mailbox.unshift(m);
            localIds.add(m.id);
            added = true;
          }
        });
        if (added) {
          GameStorage.save(false);
          updateMailBadge();
    renderMissionsTab();
        }
      }
    } catch { }
  }

  function renderMailbox() {
    const listEl = document.getElementById('mail-list');
    if (!listEl) return;
    const s = GameStorage.get();
    const mails = Array.isArray(s.mailbox) ? s.mailbox : [];
    if (mails.length === 0) {
      listEl.innerHTML = `<div style="text-align:center;color:var(--muted);padding:32px 12px;">📮 邮箱空空如也，充值补给、兑换礼包与交易行售出回款都会发到这里！</div>`;
      return;
    }
    listEl.innerHTML = mails.map(m => {
      const dt = new Date(m.createdAt || Date.now());
      const timeStr = `${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      return `
        <div class="mail-item ${m.claimed ? 'claimed' : ''}">
          <div style="flex:1;min-width:0;">
            <div style="font-weight:800;font-size:13.5px;color:${m.claimed ? 'var(--muted)' : '#fff'};">${escHtml(m.title)}</div>
            <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${escHtml(m.body)}</div>
            <div class="mail-attach">
              ${m.credits ? `<span style="color:#ffd038;">✦ ${Number(m.credits).toLocaleString()} 断层币</span>` : ''}
              ${m.diamonds ? `<span style="color:#ff5ca8;">◈ ${Number(m.diamonds).toLocaleString()} 蚀晶</span>` : ''}
              ${m.item ? `<span style="color:var(--cyan);">📦 ${escHtml(m.item.name)}</span>` : ''}
              <span style="color:var(--muted);font-weight:400;margin-left:auto;">${escHtml(m.from || '系统')} · ${timeStr}</span>
            </div>
          </div>
          <button class="${m.claimed ? 'btn-outline' : 'btn-primary-glow sm-btn'}" data-claim-mail="${escHtml(m.id)}" ${m.claimed ? 'disabled' : ''}>
            ${m.claimed ? '已领取' : '领取'}
          </button>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('button[data-claim-mail]:not([disabled])').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = GameStorage.claimMail(btn.dataset.claimMail);
        if (res && res.error) return alert(res.error);
        GameAudio.lootReveal('gold');
        renderMailbox();
        refreshLobby();
      });
    });
  }

  function initMailboxUI() {
    const openBtn = document.getElementById('btn-open-mail');
    const modal = document.getElementById('mail-modal');
    const closeBtn = document.getElementById('btn-mail-close');
    const claimAllBtn = document.getElementById('btn-mail-claim-all');
    const clearBtn = document.getElementById('btn-mail-clear');
    if (openBtn && modal) {
      openBtn.addEventListener('click', async () => {
        GameAudio.uiClick();
        modal.classList.remove('hidden');
        renderMailbox();
        await syncServerMail();
        renderMailbox();
      });
    }
    if (closeBtn && modal) closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
    if (claimAllBtn) {
      claimAllBtn.addEventListener('click', () => {
        const res = GameStorage.claimAllMail();
        if (res.count === 0) return alert('当前没有未领取的邮件附件。');
        GameAudio.lootReveal('gold');
        renderMailbox();
        refreshLobby();
        alert(`✨ 已一键领取 ${res.count} 封邮件！共获得 ✦${res.credits.toLocaleString()} 断层币、◈${res.diamonds.toLocaleString()} 蚀晶！`);
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        GameStorage.clearClaimedMail();
        renderMailbox();
        updateMailBadge();
    renderMissionsTab();
      });
    }
    // Periodically pull any new cloud exchange payouts every 25s
    setInterval(() => { syncServerMail(); }, 25000);
  }

  // ==================== REAL-TIME EXCHANGE (K-LINE + FUTURES + ATTACHMENTS + BATCH LIST + RECYCLE) ====================
  let currentExchangeCat = 'all';
  let exchangeSearchQuery = '';
  let cachedExchangeItems = [];
  let cachedMyListings = [];
  let selectedKlineItemId = 'ak47';
  const EXCHANGE_COMM = 0.08;

  // 賣槍只賣槍身：槍上的配件自動拆回倉庫
  function stripPartsBeforeSale(item) {
    if (!item || item.gearType !== 'weapon') return;
    const n = GameStorage.detachMods(item.mods);
    if (n) showUiToast(`🔧 ${item.name} 上的 ${n} 件配件已拆回仓库`);
  }

  function pruneOwnedIfGone(save, stItem) {
    if (!stItem || !stItem.gearType || !stItem.gearId) return;
    const gid = stItem.gearId;
    const stillInStash = (save.stash || []).some(x => x.gearType === stItem.gearType && x.gearId === gid);
    if (stItem.gearType === 'weapon' && !stillInStash && save.equippedWeapon !== gid) {
      save.ownedWeapons = (save.ownedWeapons || []).filter(id => id !== gid);
    } else if (stItem.gearType === 'helmet' && !stillInStash && save.equippedHelmet !== gid) {
      save.ownedHelmets = (save.ownedHelmets || []).filter(id => id !== gid);
    } else if (stItem.gearType === 'armor' && !stillInStash && save.equippedArmor !== gid) {
      save.ownedArmors = (save.ownedArmors || []).filter(id => id !== gid);
    } else if (stItem.gearType === 'backpack' && !stillInStash && save.equippedBackpack !== gid) {
      save.ownedBackpacks = (save.ownedBackpacks || []).filter(id => id !== gid);
    } else if (stItem.gearType === 'rig' && !stillInStash && save.equippedRig !== gid) {
      save.ownedRigs = (save.ownedRigs || []).filter(id => id !== gid);
    }
  }

  function initExchangeUI() {
    document.querySelectorAll('#exchange-cat-tabs .subtab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        document.querySelectorAll('#exchange-cat-tabs .subtab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentExchangeCat = btn.dataset.excat || 'all';
        renderExchangeBoard();
      });
    });
    const refBtn = document.getElementById('btn-exchange-refresh');
    if (refBtn) refBtn.addEventListener('click', () => { GameAudio.uiClick(); fetchExchangeData(); });
    const searchInp = document.getElementById('ex-search-input');
    const detailModal = document.getElementById('ex-detail-modal');
    if (detailModal) {
      detailModal.addEventListener('click', e => {
        if (e.target === detailModal || e.target.closest('#btn-ex-detail-close')) { GameAudio.uiClick(); closeExchangeDetail(); }
      });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && exDetailOpen) closeExchangeDetail(); });
    }
    const finBtn = document.getElementById('btn-ex-toggle-finance');
    const finBar = document.getElementById('ex-finance-bar');
    if (finBtn && finBar) {
      finBtn.addEventListener('click', () => {
        GameAudio.uiClick();
        const open = !finBar.classList.toggle('hidden');
        finBtn.classList.toggle('active', open);
        finBtn.setAttribute('aria-expanded', String(open));
      });
    }
    if (searchInp) {
      searchInp.addEventListener('input', () => {
        exchangeSearchQuery = String(searchInp.value || '').trim().toLowerCase();
        renderExchangeBoard();
      });
    }

    const sellSel = document.getElementById('ex-sell-select');
    const priceInp = document.getElementById('ex-sell-price-input');
    const submitBtn = document.getElementById('btn-ex-submit-sell');
    const batchBtn = document.getElementById('btn-ex-batch-list');
    const recycleBtn = document.getElementById('btn-ex-recycle-all');
    const longBtn = document.getElementById('btn-futures-long');
    const shortBtn = document.getElementById('btn-futures-short');

    if (sellSel) sellSel.addEventListener('change', updateExchangeSellPreview);
    if (priceInp) priceInp.addEventListener('input', updateExchangeSellPreview);
    if (submitBtn) submitBtn.addEventListener('click', handleExchangeSellSubmit);
    if (batchBtn) batchBtn.addEventListener('click', handleBatchListExchange);
    if (recycleBtn) recycleBtn.addEventListener('click', handleRecycleAllToBlackMarket);
    if (longBtn) longBtn.addEventListener('click', () => openFuturesPosition('long'));
    if (shortBtn) shortBtn.addEventListener('click', () => openFuturesPosition('short'));

    // Quick margin preset buttons
    document.querySelectorAll('.ex-m-preset').forEach(pb => {
      pb.addEventListener('click', () => {
        const inp = document.getElementById('ex-futures-margin');
        if (inp) inp.value = pb.dataset.m;
      });
    });

    // Switch between Futures Desk, Sector Stocks Desk, Options Desk, Banks Desk, and Top-3 / Experts Column
    const fDeskBtn = document.getElementById('btn-ex-desk-futures');
    const sDeskBtn = document.getElementById('btn-ex-desk-stocks');
    const oDeskBtn = document.getElementById('btn-ex-desk-options');
    const bDeskBtn = document.getElementById('btn-ex-desk-banks');
    const cDeskBtn = document.getElementById('btn-ex-desk-column');
    const fPanel = document.getElementById('ex-desk-futures-panel');
    const sPanel = document.getElementById('ex-desk-stocks-panel');
    const oPanel = document.getElementById('ex-desk-options-panel');
    const bPanel = document.getElementById('ex-desk-banks-panel');
    const cPanel = document.getElementById('ex-desk-column-panel');
    const switchDesk = (which) => {
      [fDeskBtn, sDeskBtn, oDeskBtn, bDeskBtn, cDeskBtn].forEach(b => b && b.classList.remove('active'));
      [fPanel, sPanel, oPanel, bPanel, cPanel].forEach(p => p && p.classList.add('hidden'));
      if (which === 'futures') { fDeskBtn && fDeskBtn.classList.add('active'); fPanel && fPanel.classList.remove('hidden'); renderFuturesList(); }
      else if (which === 'stocks') { sDeskBtn && sDeskBtn.classList.add('active'); sPanel && sPanel.classList.remove('hidden'); renderSectorStocksList(); }
      else if (which === 'options') { oDeskBtn && oDeskBtn.classList.add('active'); oPanel && oPanel.classList.remove('hidden'); renderOptionsList(); }
      else if (which === 'banks') { bDeskBtn && bDeskBtn.classList.add('active'); bPanel && bPanel.classList.remove('hidden'); renderBanksDesk(); }
      else if (which === 'column') { cDeskBtn && cDeskBtn.classList.add('active'); cPanel && cPanel.classList.remove('hidden'); fetchAndRenderMarketColumn(); }
    };
    if (fDeskBtn) fDeskBtn.addEventListener('click', () => { GameAudio.uiClick(); switchDesk('futures'); });
    if (sDeskBtn) sDeskBtn.addEventListener('click', () => { GameAudio.uiClick(); switchDesk('stocks'); });
    if (oDeskBtn) oDeskBtn.addEventListener('click', () => { GameAudio.uiClick(); switchDesk('options'); });
    if (bDeskBtn) bDeskBtn.addEventListener('click', () => { GameAudio.uiClick(); switchDesk('banks'); });
    if (cDeskBtn) cDeskBtn.addEventListener('click', () => { GameAudio.uiClick(); switchDesk('column'); });

    // Options buy/sell buttons
    const bOptCall = document.getElementById('btn-opt-buy-call');
    const bOptPut = document.getElementById('btn-opt-buy-put');
    const sOptCall = document.getElementById('btn-opt-sell-call');
    const sOptPut = document.getElementById('btn-opt-sell-put');
    if (bOptCall) bOptCall.addEventListener('click', () => openOptionContract('buy', 'call'));
    if (bOptPut) bOptPut.addEventListener('click', () => openOptionContract('buy', 'put'));
    if (sOptCall) sOptCall.addEventListener('click', () => openOptionContract('sell', 'call'));
    if (sOptPut) sOptPut.addEventListener('click', () => openOptionContract('sell', 'put'));
  }

  function buildLocalFallbackExchange() {
    const out = [];
    const mk = (id, name, category, icon, rarity, basePrice, extra = {}) => {
      const candles = [];
      let p = basePrice || 2000;
      for (let i = 0; i < 16; i++) {
        const o = p, c = Math.max(50, Math.round(o * (1 + (Math.random() - 0.5) * 0.04)));
        candles.push({ o, h: Math.max(o, c) + 60, l: Math.max(40, Math.min(o, c) - 60), c });
        p = c;
      }
      const sysListings = [
        { id: 'sys_' + id + '_1', itemId: id, name, price: Math.round(p * 0.98), sellerName: '断层做市商' },
        { id: 'sys_' + id + '_2', itemId: id, name, price: Math.round(p * 1.04), sellerName: '天枢商行' }
      ];
      out.push({ id, name, category, icon, rarity: rarity || 'common', w: 1, h: 1, basePrice: basePrice || 2000, currentPrice: p, minPrice: Math.max(80, Math.round(p * 0.8)), maxPrice: Math.round(p * 1.25), changePct: 0, lowestPrice: sysListings[0].price, listingsCount: sysListings.length, topListings: sysListings, candles, ...extra });
    };
    const lvRar = { 1: 'common', 2: 'uncommon', 3: 'rare', 4: 'epic', 5: 'gold' };
    const tierRar = { green: 'common', blue: 'rare', purple: 'epic', gold: 'gold', red: 'red' };
    Object.values(GameData.WEAPONS || {}).forEach(w => mk(w.id, w.name, 'weapon', w.type === 'SNIPER' ? '🎯' : '🔫', 'epic', w.price, { gearType: 'weapon', gearId: w.id, w: 4, h: 2 }));
    Object.values(GameData.KNIFE_SKINS || {}).forEach(k => { if (k.id !== 'knife_default') mk(k.id, k.name, 'weapon', '🗡️', tierRar[k.tier] || 'epic', Math.max(8000, (k.diamondPrice || 400) * 42), { gearType: 'knife', gearId: k.id, w: 2, h: 1 }); });
    Object.values(GameData.HELMETS || {}).forEach(h => mk(h.id, h.name, 'armor', '⛑️', lvRar[h.lv] || 'rare', h.price, { gearType: 'helmet', gearId: h.id, w: 2, h: 2 }));
    Object.values(GameData.ARMORS || {}).forEach(a => mk(a.id, a.name, 'armor', '🛡️', lvRar[a.lv] || 'rare', a.price, { gearType: 'armor', gearId: a.id, w: 3, h: 3 }));
    Object.values(GameData.TACTICAL_RIGS || {}).forEach(rg => mk(rg.id, rg.name, 'rig', '🦺', rg.rarity || lvRar[rg.lv] || 'rare', rg.price, { gearType: 'rig', gearId: rg.id, w: rg.w || 3, h: rg.h || 2 }));
    Object.values(GameData.BACKPACKS || {}).forEach(b => mk(b.id, b.name, 'backpack', '🎒', b.rarity || lvRar[b.lv] || 'rare', b.price, { gearType: 'backpack', gearId: b.id, w: b.w || 3, h: b.h || 3 }));
    Object.values(GameData.MAGAZINES || {}).forEach(m => mk(m.id, m.name, 'magazine', '📦', m.rarity || 'rare', m.price, { gearType: 'magazine', gearId: m.id, w: m.w || 1, h: m.h || 2 }));
    Object.values(GameData.AMMO_TIERS || {}).forEach(am => mk(am.id, am.name + ' (60发)', 'ammo', '🔥', lvRar[am.lv] || 'common', am.price, { gearType: 'ammo', gearId: am.id, ammoCount: am.packSize || 60 }));
    Object.values(GameData.SUPPLIES || {}).forEach(s => mk(s.id, s.name, 'supply', '💉', 'uncommon', s.price, { gearType: 'supply', gearId: s.id }));
    Object.entries(GameData.ATTACHMENTS || {}).forEach(([slot, obj]) => {
      Object.entries(obj).forEach(([id, a]) => { if (id !== 'none') mk('att_' + id, a.name, 'attachment', '🔧', 'rare', a.price, { attSlot: slot, attId: id }); });
    });
    (GameData.LOOT_ITEMS || []).forEach(l => mk(l.id, l.name, 'loot', l.icon || '💎', l.rarity || 'common', l.value, { w: l.w || 1, h: l.h || 1 }));
    return out;
  }

  function fmtHaltRem(haltedUntil) {
    const rem = Math.max(0, Math.ceil(((haltedUntil || 0) - Date.now()) / 1000));
    if (rem <= 0) return '';
    const mm = String(Math.floor(rem / 60)).padStart(2, '0');
    const ss = String(rem % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function populateFuturesTargetSelect() {
    const sel = document.getElementById('ex-futures-target');
    if (!sel) return;
    const prevVal = sel.value;
    patchHTML(sel, SECTOR_INDEX_DEFS.map(d => {
      const info = getFuturesTargetPrice(d.id);
      const chg = info.changePct != null ? ` ${info.changePct >= 0 ? '+' : ''}${info.changePct}%` : '';
      const circ = info.totalCirculation ? ` · 存量${info.totalCirculation}` : '';
      const hRem = fmtHaltRem(info.haltedUntil);
      const haltTag = hRem ? ` [⛔熔断 ${hRem}]` : '';
      return `<option value="${d.id}">${d.idxName} (指数 ✦${info.price.toLocaleString()}${chg}${circ})${haltTag}</option>`;
    }).join(''));
    const valid = SECTOR_INDEX_DEFS.some(d => d.id === prevVal);
    sel.value = valid ? prevVal : 'IDX_WEAPON';
  }

  let cachedMarketNews = [];
  let cachedMarketStocks = [];
  let cachedMarketBanks = [];
  let cachedSectorIndices = {};
  let activeStockSectorFilter = 'all';
  let exchangeCycleResetAt = Date.now() + 24 * 60 * 60 * 1000;
  let exTimerInterval = null;

  function updateExchange24HTimer() {
    const el = document.getElementById('ex-24h-timer');
    if (!el) return;
    const rem = Math.max(0, exchangeCycleResetAt - Date.now());
    const hh = String(Math.floor(rem / 3600000)).padStart(2, '0');
    const mm = String(Math.floor((rem % 3600000) / 60000)).padStart(2, '0');
    const ss = String(Math.floor((rem % 60000) / 1000)).padStart(2, '0');
    el.textContent = `刷新 ${hh}:${mm}:${ss}`;
  }

  // 定时刷新只改动有变化的节点：避免整块 innerHTML 重建造成的闪烁、滚动跳动与下拉框复位
  function morphChildren(from, to) {
    const olds = Array.from(from.childNodes), news = Array.from(to.childNodes);
    news.forEach((n, i) => {
      const o = olds[i];
      if (!o) from.appendChild(n);
      else if (o.nodeName !== n.nodeName) from.replaceChild(n, o);
      else if (o.nodeType === 1) {
        Array.from(o.attributes).forEach(a => { if (!n.hasAttribute(a.name)) o.removeAttribute(a.name); });
        Array.from(n.attributes).forEach(a => { if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value); });
        morphChildren(o, n);
      } else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
    });
    olds.slice(news.length).forEach(o => from.removeChild(o));
  }

  function patchHTML(el, html) {
    if (el.__html === html) return;
    const isSelect = el.tagName === 'SELECT';
    if (isSelect && document.activeElement === el) return; // 下拉展开/聚焦中不打断玩家
    const keep = isSelect ? el.value : null;
    el.__html = html;
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    morphChildren(el, tpl.content);
    if (keep && Array.from(el.options).some(o => o.value === keep)) el.value = keep;
  }

  function renderMarketNewsTicker() {
    const box = document.getElementById('ex-news-ticker');
    if (!box) return;
    if (!cachedMarketNews.length) {
      patchHTML(box, `<span style="color:#ffd038;font-weight:700;">${uiIcon('ico-radar')} 快报同步中</span>`);
      return;
    }
    const n0 = cachedMarketNews[0];
    const col0 = n0.type === 'buff' ? '#ff6b81' : '#18ffa8';
    const ts0 = new Date(n0.time || Date.now()).toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' });
    patchHTML(box, `<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;"><span style="color:${col0};font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${n0.title}</span><span style="color:var(--muted);font-size:10px;white-space:nowrap;">${ts0}</span></div>`);
  }

  let exFetchInFlight = false;
  async function fetchExchangeData() {
    if (exFetchInFlight) return;
    exFetchInFlight = true;
    const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
    const token = (window.GameAuth && GameAuth.getToken) ? GameAuth.getToken() : '';
    const qTok = token ? `?token=${encodeURIComponent(token)}` : '';
    try {
      const r = await fetch(base + '/api/exchange' + qTok);
      const d = await r.json();
      GameData.sanitizePayload(d);
      if (r.ok && d.ok && Array.isArray(d.items)) {
        cachedExchangeItems = d.items;
        if (Array.isArray(d.myListings)) cachedMyListings = d.myListings;
        if (Array.isArray(d.marketNews)) cachedMarketNews = d.marketNews;
        if (Array.isArray(d.stocks)) cachedMarketStocks = d.stocks;
        if (Array.isArray(d.banks)) cachedMarketBanks = d.banks;
        if (d.sectorIndices && typeof d.sectorIndices === 'object') cachedSectorIndices = d.sectorIndices;
        if (d.cycleResetAt) exchangeCycleResetAt = d.cycleResetAt;
      }
    } catch {
      if (!cachedExchangeItems.length) cachedExchangeItems = buildLocalFallbackExchange();
    } finally {
      exFetchInFlight = false;
    }
    if (!exTimerInterval) {
      exTimerInterval = setInterval(() => {
        updateExchange24HTimer();
        // Continuous real-time auto-update every 2 seconds (no manual refresh button!)
        const exTab = document.getElementById('tab-exchange');
        if (exTab && exTab.classList.contains('active') && (Math.floor(Date.now() / 1000) % 2 === 0)) {
          fetchExchangeData();
        }
      }, 1000);
    }
    runRiskAndLiquidationEngine();
    updateExchange24HTimer();
    renderMarketNewsTicker();
    populateFuturesTargetSelect();
    renderExchangeBoard();
    renderMyExchangeListings();
    renderExchangeSellSelect();
    drawExchangeKline(selectedKlineItemId);
    renderFuturesList();
    renderSectorStocksList();
    renderOptionsList();
    renderBanksDesk();
    renderLobbyLeftRail();
  }

  function drawExchangeKline(itemId) {
    const c = document.getElementById('ex-kline-canvas');
    if (!c || !cachedExchangeItems.length) return;
    const item = cachedExchangeItems.find(x => x.id === itemId) || cachedExchangeItems[0];
    if (!item) return;
    selectedKlineItemId = item.id;
    const candles = Array.isArray(item.candles) && item.candles.length ? item.candles : [{ o: item.basePrice, h: item.currentPrice, l: item.basePrice, c: item.currentPrice }];

    const titleEl = document.getElementById('ex-kline-title');
    const ohlcEl = document.getElementById('ex-kline-ohlc');
    const last = candles[candles.length - 1];
    if (titleEl) titleEl.textContent = `📈 ${item.icon || ''} ${item.name} · 实时 K 线 (✦${item.currentPrice.toLocaleString()})`;
    if (ohlcEl) ohlcEl.textContent = `开 ${last.o}  高 ${last.h}  低 ${last.l}  收 ${last.c}`;

    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    ctx.fillStyle = '#040812';
    ctx.fillRect(0, 0, W, H);

    let minP = Infinity, maxP = -Infinity;
    candles.forEach(cd => { if (cd.l < minP) minP = cd.l; if (cd.h > maxP) maxP = cd.h; });
    const padP = Math.max(20, (maxP - minP) * 0.15);
    minP = Math.max(0, minP - padP);
    maxP = maxP + padP;
    const spanP = Math.max(1, maxP - minP);

    const padL = 8, padR = 52, padT = 10, padB = 12;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const yOf = p => padT + (1 - (p - minP) / spanP) * plotH;

    // Horizontal grid lines & price axis
    ctx.strokeStyle = 'rgba(44, 244, 255, 0.1)';
    ctx.fillStyle = 'rgba(150, 185, 225, 0.75)';
    ctx.font = '10px monospace';
    for (let i = 0; i <= 3; i++) {
      const y = padT + (plotH * i) / 3;
      const pv = Math.round(maxP - (spanP * i) / 3);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillText(String(pv), W - padR + 4, y + 3);
    }

    // Draw OHLC Candlesticks (Red = Up / Bullish, Green = Down / Bearish)
    const step = plotW / Math.max(1, candles.length);
    const bodyW = Math.max(4, Math.min(12, step * 0.62));
    candles.forEach((cd, i) => {
      const cx = padL + i * step + step / 2;
      const up = cd.c >= cd.o;
      const col = up ? '#ff4d66' : '#18ffa8';
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 1.4;
      // High-Low Wick
      ctx.beginPath();
      ctx.moveTo(cx, yOf(cd.h));
      ctx.lineTo(cx, yOf(cd.l));
      ctx.stroke();
      // Open-Close Body
      const topY = yOf(Math.max(cd.o, cd.c));
      const botY = yOf(Math.min(cd.o, cd.c));
      ctx.fillRect(cx - bodyW / 2, topY, bodyW, Math.max(2, botY - topY));
    });

    // Current price dashed line
    const curY = yOf(item.currentPrice);
    ctx.strokeStyle = 'rgba(255, 208, 56, 0.8)';
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(padL, curY); ctx.lineTo(W - padR, curY); ctx.stroke();
    ctx.setLineDash([]);
  }

  const SECTOR_INDEX_DEFS = [
    { id: 'IDX_WEAPON', stockId: 'STK_ARM', stockName: '碎星军工 (枪械股)', idxName: '🔫 枪械指数期货', cat: 'weapon' },
    { id: 'IDX_ARMOR',  stockId: 'STK_DEF', stockName: '磐岳重工 (护甲股)', idxName: '🛡️ 护甲指数期货', cat: 'armor' },
    { id: 'IDX_ATT',    stockId: 'STK_MOD', stockName: '光轨精工 (配件股)', idxName: '🔧 配件指数期货', cat: 'attachment' },
    { id: 'IDX_BAG',    stockId: 'STK_LOG', stockName: '虚空物流 (背包股)', idxName: '🎒 背包指数期货', cat: 'backpack' },
    { id: 'IDX_LOOT',   stockId: 'STK_REL', stockName: '星蚀矿业 (遗物股)', idxName: '💎 战利品指数期货', cat: 'loot' },
    { id: 'IDX_AMMO',   stockId: 'STK_AMMO_LV3', stockName: '穿甲弹药板块', idxName: '🔥 弹药指数期货', cat: 'ammo' },
    { id: 'IDX_MAG',    stockId: 'STK_MAG_EXT',  stockName: '战术弹匣板块', idxName: '📦 弹匣指数期货', cat: 'magazine' },
    { id: 'IDX_SUP',    stockId: 'STK_MEDKIT',   stockName: '补给投掷板块', idxName: '💉 补给指数期货', cat: 'supply' },
    { id: 'IDX_BANK',   stockId: 'STK_BANK_NOVA', stockName: '银行金融板块', idxName: '🏦 银行指数期货', cat: 'bank' }
  ];

  function getFuturesTargetPrice(targetId) {
    // Pure Sector Index Futures: DIRECTLY driven by the sector's constituent stocks!
    if (cachedSectorIndices && cachedSectorIndices[targetId]) {
      const si = cachedSectorIndices[targetId];
      return {
        name: si.name,
        price: si.price || 5000,
        changePct: si.changePct || 0,
        totalCirculation: si.totalCirculation || 0,
        avgKd: si.avgKd || 1.0,
        haltedUntil: si.haltedUntil || 0,
        haltReason: si.haltReason || ''
      };
    }
    const idxDef = SECTOR_INDEX_DEFS.find(x => x.id === targetId) || SECTOR_INDEX_DEFS[0];
    const catStocks = cachedMarketStocks.filter(st => st.sector === idxDef.cat);
    if (catStocks.length) {
      const avg = Math.round(catStocks.reduce((s, x) => s + x.price, 0) / catStocks.length * 3.5);
      return { name: idxDef.idxName, price: avg, changePct: 0, totalCirculation: catStocks.reduce((s, x) => s + (x.circulation || 0), 0) };
    }
    const catItems = cachedExchangeItems.filter(it => it.category === idxDef.cat);
    if (!catItems.length) return { name: idxDef.idxName, price: 5000, changePct: 0 };
    const avg = Math.round(catItems.reduce((s, x) => s + x.currentPrice, 0) / catItems.length);
    return { name: idxDef.idxName, price: avg, changePct: 0 };
  }

  function calcFuturesInterest(pos) {
    const mins = Math.max(0, (Date.now() - (pos.openedAt || Date.now())) / 60000);
    return Math.round(pos.margin * (pos.leverage || 5) * 0.0015 * mins);
  }

  function openFuturesPosition(side) {
    const targetSel = document.getElementById('ex-futures-target');
    const levSel = document.getElementById('ex-futures-leverage');
    const marginInp = document.getElementById('ex-futures-margin');
    const rawTarget = (targetSel && SECTOR_INDEX_DEFS.some(d => d.id === targetSel.value)) ? targetSel.value : 'IDX_WEAPON';
    const tInfo = getFuturesTargetPrice(rawTarget);
    const haltRem = fmtHaltRem(tInfo.haltedUntil);
    if (haltRem) {
      return alert(`🚨【${tInfo.haltReason || '熔断停牌'}】${tInfo.name} 涨跌幅过大触发熔断机制！\n当前暂停交易（剩余 ${haltRem}），复牌后即可继续开仓！`);
    }
    const leverage = Math.max(1, Math.min(20, parseInt(levSel ? levSel.value : '5', 10) || 5));
    const margin = Math.round(Number(marginInp ? marginInp.value : 5000) || 0);
    if (margin < 1) return alert('请输入大于 0 的保证金金额！');

    const save = GameStorage.get();
    if (save.credits < margin) return alert(`✦ 断层币不足（需冻结保证金 ✦${margin.toLocaleString()}）！`);
    save.credits -= margin;
    if (!Array.isArray(save.futuresPositions)) save.futuresPositions = [];
    save.futuresPositions.unshift({
      id: 'fut_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      itemId: rawTarget,
      itemName: tInfo.name,
      side,
      entryPrice: tInfo.price,
      margin,
      leverage,
      openedAt: Date.now()
    });
    GameStorage.save();
    GameAudio.uiClick();
    refreshLobby();
    renderFuturesList();
    alert(`📊 期货开仓成功！\n标的：【${tInfo.name}】· ${side === 'long' ? '📈 做多(看涨)' : '📉 做空(看跌)'} · ${leverage}×杠杆\n冻结保证金：✦${margin.toLocaleString()}（名义合约价值 ✦${(margin * leverage).toLocaleString()}）\n资金利息：0.15%/分钟（平仓时自动扣除并结算至邮箱）`);
  }

  function renderFuturesList() {
    const listEl = document.getElementById('ex-futures-list');
    if (!listEl) return;
    const save = GameStorage.get();
    const posList = Array.isArray(save.futuresPositions) ? save.futuresPositions : [];
    if (!posList.length) {
      patchHTML(listEl, `<div style="font-size:10.5px;color:var(--muted);padding:6px 2px;">暂无持仓 · 选择指数与杠杆开仓</div>`);
      return;
    }
    patchHTML(listEl, posList.map(p => {
      const curP = getFuturesTargetPrice(p.itemId).price || p.entryPrice;
      const lev = p.leverage || 5;
      const pct = (curP - p.entryPrice) / Math.max(1, p.entryPrice);
      const rawPnl = Math.round(p.margin * lev * pct * (p.side === 'long' ? 1 : -1));
      const interest = calcFuturesInterest(p);
      const netPnl = rawPnl - interest;
      const pnlCol = netPnl >= 0 ? '#ff5c72' : '#18ffa8';
      const liqMove = 0.85 / Math.max(1, lev);
      const liqPrice = Math.max(1, Math.round(p.entryPrice * (p.side === 'long' ? (1 - liqMove) : (1 + liqMove))));
      const healthPct = Math.max(0, Math.round(((p.margin + netPnl) / Math.max(1, p.margin)) * 100));
      const dangerCls = healthPct <= 35 ? 'border-color:rgba(255,59,78,0.75);background:rgba(70,12,24,0.4);' : '';
      return `
        <div class="ex-fut-row" style="${dangerCls}">
          <div style="min-width:0;flex:1;">
            <b style="color:${p.side === 'long' ? '#ff6b81' : '#18ffa8'};">${p.side === 'long' ? '多' : '空'}${lev}×</b> ${p.itemName} <small style="color:var(--muted);">保✦${p.margin}</small>
            <div style="font-size:9.5px;color:var(--muted);">开 ${p.entryPrice}→现 ${curP} · <span style="color:#ff8fa3;">强平价 ${liqPrice}</span> · 净 <b style="color:${pnlCol};">${netPnl >= 0 ? '+' : ''}${netPnl}</b> (息-${interest})</div>
          </div>
          <button class="btn-outline" style="padding:2px 7px;font-size:10px;border-color:#ffd038;color:#ffd038;" data-close-fut="${p.id}">平仓</button>
        </div>
      `;
    }).join(''));

    listEl.querySelectorAll('button[data-close-fut]').forEach(btn => {
      btn.onclick = () => {
        const fid = btn.dataset.closeFut;
        const s = GameStorage.get();
        const idx = (s.futuresPositions || []).findIndex(x => x.id === fid);
        if (idx === -1) return;
        const pChk = s.futuresPositions[idx];
        const futInfo = getFuturesTargetPrice(pChk.itemId);
        const hRem = fmtHaltRem(futInfo.haltedUntil);
        if (hRem) {
          return alert(`🚨【${futInfo.haltReason || '熔断停牌'}】${futInfo.name} 正在熔断停牌中（剩余 ${hRem}），暂无法平仓，请等待复牌！`);
        }
        const p = s.futuresPositions.splice(idx, 1)[0];
        const curP = getFuturesTargetPrice(p.itemId).price || p.entryPrice;
        const pct = (curP - p.entryPrice) / Math.max(1, p.entryPrice);
        const rawPnl = Math.round(p.margin * (p.leverage || 5) * pct * (p.side === 'long' ? 1 : -1));
        const interest = calcFuturesInterest(p);
        const netPnl = rawPnl - interest;
        const equity = p.margin + netPnl;
        let clawback = 0;
        if (equity < 0) {
          // Cross-margin clawback: negative equity eats into player's base credits!
          clawback = Math.min(s.credits || 0, Math.abs(equity));
          s.credits = Math.max(0, (s.credits || 0) - clawback);
        }
        const payout = Math.max(0, equity);
        if (payout > 0) {
          GameStorage.addMail({
            title: `📊 期货平仓结算：${p.itemName}`,
            body: `【${p.itemName}】${p.leverage || 5}×${p.side === 'long' ? '做多' : '做空'}已平仓（开 ${p.entryPrice} → 平 ${curP}），毛盈亏 ${rawPnl >= 0 ? '+' : ''}✦${rawPnl}，扣除持仓利息 ✦${interest}，返还 ✦${payout.toLocaleString()} 断层币！`,
            credits: payout,
            from: '断层期货交易所'
          });
        }
        GameStorage.save();
        if (netPnl > 0) reportTradingProfit(netPnl);
        GameAudio.lootReveal(netPnl >= 0 ? 'gold' : 'common');
        refreshLobby();
        renderFuturesList();
        if (clawback > 0) {
          alert(`💥 期货平仓穿仓反噬！\n保证金已全部亏光，超出亏损已直接从你账户本金中反噬扣除 ✦${clawback.toLocaleString()} 断层币！`);
        } else {
          alert(`📊 期货已平仓！\n毛盈亏：${rawPnl >= 0 ? '+' : ''}✦${rawPnl} · 持仓利息：-✦${interest}\n最终结算 ✦${payout.toLocaleString()} 已发往「📮 邮箱」！`);
        }
      };
    });
  }

  // ==================== OPTIONS DESK (CALL / PUT BUY & SELL) + FORCED LIQUIDATION ENGINE ====================
  function openOptionContract(role, optType) {
    const targetSel = document.getElementById('ex-opt-target');
    const expSel = document.getElementById('ex-opt-expiry');
    const strikeSel = document.getElementById('ex-opt-strike-mode');
    const amtInp = document.getElementById('ex-opt-notional');
    const targetId = (targetSel && targetSel.value) || 'IDX_WEAPON';
    const tInfo = getFuturesTargetPrice(targetId);
    const hRem = fmtHaltRem(tInfo.haltedUntil);
    if (hRem) return alert(`🚨【熔断停牌】${tInfo.name} 正在停牌中（剩余 ${hRem}），暂无法开仓期权！`);

    const expirySec = Math.max(60, parseInt(expSel ? expSel.value : '180', 10) || 180);
    const strikeMode = (strikeSel && strikeSel.value) || 'atm';
    const cost = Math.round(Number(amtInp ? amtInp.value : 5000) || 0);
    if (cost < 1) return alert('请输入大于 0 的投入金额！');

    const save = GameStorage.get();
    if (save.credits < cost) return alert(`✦ 断层币不足（需要 ✦${cost.toLocaleString()}）！`);

    const offsetPct = strikeMode === 'otm8' ? 0.08 : (strikeMode === 'otm3' ? 0.03 : 0);
    const strikePrice = Math.round(tInfo.price * (optType === 'call' ? (1 + offsetPct) : (1 - offsetPct)));
    // Higher OTM = higher leverage payoff multiplier for buyer!
    const mult = strikeMode === 'otm8' ? 28 : (strikeMode === 'otm3' ? 16 : 10);
    const sellerPremium = Math.round(cost * (strikeMode === 'atm' ? 0.14 : (strikeMode === 'otm3' ? 0.09 : 0.05)));

    save.credits -= cost;
    if (role === 'sell') {
      // Option seller receives upfront premium immediately, while cost is frozen as margin (unlimited downside risk!)
      save.credits += sellerPremium;
    }
    if (!Array.isArray(save.optionsPositions)) save.optionsPositions = [];
    save.optionsPositions.unshift({
      id: 'opt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      role, // 'buy' | 'sell'
      optType, // 'call' | 'put'
      itemId: targetId,
      itemName: tInfo.name,
      entryPrice: tInfo.price,
      strikePrice,
      cost, // buyer premium OR seller frozen margin
      sellerPremium,
      mult,
      openedAt: Date.now(),
      expiresAt: Date.now() + expirySec * 1000
    });
    GameStorage.save();
    GameAudio.uiClick();
    refreshLobby();
    renderOptionsList();
    const roleTxt = role === 'buy'
      ? `买入${optType === 'call' ? '看涨(Call)' : '看跌(Put)'} · 支付权利金 ✦${cost.toLocaleString()}（行权倍数 ${mult}×）`
      : `卖出${optType === 'call' ? '看涨(Call)' : '看跌(Put)'} · 冻结保证金 ✦${cost.toLocaleString()}，立收权利金 +✦${sellerPremium.toLocaleString()}（⚠️ 剧烈逆向波动将触发强平并反噬本金！）`;
    alert(`🎯 期权合约已成交！\n标的：${tInfo.name} · 行权价 ✦${strikePrice}\n${roleTxt}`);
  }

  function calcOptionValue(o, curP) {
    const intrinsicPct = o.optType === 'call'
      ? Math.max(0, (curP - o.strikePrice) / Math.max(1, o.strikePrice))
      : Math.max(0, (o.strikePrice - curP) / Math.max(1, o.strikePrice));
    const payoff = Math.round(o.cost * (o.mult || 10) * intrinsicPct);
    if (o.role === 'buy') {
      return { payoff, netPnl: payoff - o.cost, equity: payoff };
    } else {
      // Option Seller: keeps margin minus buyer's payoff (can go negative & claw back base credits!)
      const equity = o.cost - payoff;
      return { payoff, netPnl: (o.sellerPremium || 0) - payoff, equity };
    }
  }

  function renderOptionsList() {
    const listEl = document.getElementById('ex-options-list');
    if (!listEl) return;
    const save = GameStorage.get();
    const list = Array.isArray(save.optionsPositions) ? save.optionsPositions : [];
    if (!list.length) {
      patchHTML(listEl, `<div style="font-size:10px;color:var(--muted);padding:5px 2px;">暂无期权持仓。买方风险有限收益暴击；卖方赚权利金但逆向大波动将触发强平并反噬本金！</div>`);
      return;
    }
    const now = Date.now();
    patchHTML(listEl, list.map(o => {
      const curP = getFuturesTargetPrice(o.itemId).price || o.entryPrice;
      const v = calcOptionValue(o, curP);
      const remSec = Math.max(0, Math.ceil((o.expiresAt - now) / 1000));
      const tagCol = o.optType === 'call' ? '#ff6b81' : '#18ffa8';
      const pnlCol = v.netPnl >= 0 ? '#ff5c72' : '#18ffa8';
      return `
        <div class="ex-fut-row">
          <div style="min-width:0;flex:1;">
            <b style="color:${tagCol};">${o.role === 'buy' ? '买' : '卖'}${o.optType === 'call' ? '看涨' : '看跌'}</b> ${o.itemName} <small style="color:#ffd038;">剩${remSec}s</small>
            <div style="font-size:9.5px;color:var(--muted);">行权 ${o.strikePrice} / 现 ${curP} · 盈亏 <b style="color:${pnlCol};">${v.netPnl >= 0 ? '+' : ''}${v.netPnl}</b></div>
          </div>
          <button class="btn-outline" style="padding:2px 6px;font-size:10px;border-color:var(--cyan);color:var(--cyan);" data-ex-opt-close="${o.id}">${o.role === 'buy' ? '行权' : '平仓'}</button>
        </div>
      `;
    }).join(''));

    listEl.querySelectorAll('button[data-ex-opt-close]').forEach(btn => {
      btn.onclick = () => {
        const oid = btn.dataset.exOptClose;
        const s = GameStorage.get();
        const idx = (s.optionsPositions || []).findIndex(x => x.id === oid);
        if (idx === -1) return;
        const o = s.optionsPositions.splice(idx, 1)[0];
        const curP = getFuturesTargetPrice(o.itemId).price || o.entryPrice;
        const v = calcOptionValue(o, curP);
        let clawback = 0;
        if (o.role === 'sell' && v.equity < 0) {
          clawback = Math.min(s.credits || 0, Math.abs(v.equity));
          s.credits = Math.max(0, (s.credits || 0) - clawback);
        }
        const payout = Math.max(0, v.equity);
        if (payout > 0) {
          GameStorage.addMail({
            title: `🎯 期权提前结算：${o.itemName}`,
            body: `期权（${o.role === 'buy' ? '买方' : '卖方'}${o.optType === 'call' ? '看涨' : '看跌'}，行权价 ${o.strikePrice} / 现价 ${curP}）已平仓，返还 ✦${payout.toLocaleString()} 断层币！`,
            credits: payout,
            from: '断层期权清算所'
          });
        }
        GameStorage.save();
        refreshLobby();
        renderOptionsList();
        if (clawback > 0) alert(`💥 期权卖方穿仓反噬！额外从账户本金扣除 ✦${clawback.toLocaleString()} 断层币！`);
      };
    });
  }

  function runRiskAndLiquidationEngine() {
    const s = GameStorage.get();
    let changed = false;
    const alerts = [];

    // 1. Futures Forced Liquidation (维持保证金跌破 15% 即强平，穿仓+5%清算费反噬账户本金！)
    if (Array.isArray(s.futuresPositions) && s.futuresPositions.length) {
      for (let i = s.futuresPositions.length - 1; i >= 0; i--) {
        const p = s.futuresPositions[i];
        const curP = getFuturesTargetPrice(p.itemId).price || p.entryPrice;
        const pct = (curP - p.entryPrice) / Math.max(1, p.entryPrice);
        const rawPnl = Math.round(p.margin * (p.leverage || 5) * pct * (p.side === 'long' ? 1 : -1));
        const interest = calcFuturesInterest(p);
        const netPnl = rawPnl - interest;
        if (netPnl <= -Math.round(p.margin * 0.85)) {
          s.futuresPositions.splice(i, 1);
          const liqPenalty = Math.round(p.margin * 0.05);
          const equity = p.margin + netPnl - liqPenalty;
          let clawback = 0;
          if (equity < 0) {
            clawback = Math.min(s.credits || 0, Math.abs(equity));
            s.credits = Math.max(0, (s.credits || 0) - clawback);
          }
          GameStorage.addMail({
            title: `💥 期货强制平仓通知：${p.itemName}`,
            body: `您持有的【${p.itemName}】${p.leverage || 5}×${p.side === 'long' ? '多单' : '空单'}（开 ${p.entryPrice}→现 ${curP}）因保证金率跌破强平线被强制清算！保证金 ✦${p.margin.toLocaleString()} 归零${clawback > 0 ? `，且因高杠杆穿仓反噬，额外扣除账户本金 ✦${clawback.toLocaleString()} 断层币！` : '。'}`,
            credits: Math.max(0, equity),
            from: '断层风控清算中心'
          });
          alerts.push(`💥【期货强平】${p.itemName} ${p.leverage || 5}× 已强平！${clawback > 0 ? `杠杆穿仓反噬扣除本金 ✦${clawback.toLocaleString()}！` : '保证金已亏光。'}`);
          changed = true;
        }
      }
    }

    // 2. Financed Stock Forced Liquidation (融资维持担保比 < 115% 触发强平，穿仓反噬本金！)
    if (s.stockHoldings && typeof s.stockHoldings === 'object') {
      Object.keys(s.stockHoldings).forEach(sid => {
        const h = s.stockHoldings[sid];
        if (!h || h.shares <= 0 || !h.borrowed || h.borrowed <= 0) return;
        const stObj = cachedMarketStocks.find(x => x.id === sid);
        if (!stObj) return;
        const gross = Math.round((stObj.price || h.avgPrice) * h.shares);
        const interest = calcStockFinancingInterest(h);
        const totalDebt = h.borrowed + interest;
        const ratio = gross / Math.max(1, totalDebt);
        if (ratio < 1.15) {
          const sellFee = Math.max(5, Math.round(gross * 0.005));
          const netEquity = gross - sellFee - totalDebt;
          let clawback = 0;
          if (netEquity < 0) {
            clawback = Math.min(s.credits || 0, Math.abs(netEquity));
            s.credits = Math.max(0, (s.credits || 0) - clawback);
          }
          delete s.stockHoldings[sid];
          GameStorage.addMail({
            title: `💥 融资股票强平通知：${stObj.name}`,
            body: `您融资持有的【${stObj.name}】${h.shares} 股维持担保比例跌至 ${Math.round(ratio * 100)}%（低于 115% 强平线），已被系统强制平仓归还融资 ✦${h.borrowed.toLocaleString()} 及利息 ✦${interest}！${clawback > 0 ? `穿仓缺口已直接反噬扣除本金 ✦${clawback.toLocaleString()}！` : `剩余 ✦${Math.max(0, netEquity).toLocaleString()} 已退回。`}`,
            credits: Math.max(0, netEquity),
            from: '星蚀证券风控中心'
          });
          alerts.push(`💥【融资强平】${stObj.name} 担保比跌破 115% 已强平！${clawback > 0 ? `反噬本金 -✦${clawback.toLocaleString()}！` : ''}`);
          changed = true;
        }
      });
    }

    // 3. Options Auto-Expiry Settlement & Seller Forced Liquidation
    if (Array.isArray(s.optionsPositions) && s.optionsPositions.length) {
      const now = Date.now();
      for (let i = s.optionsPositions.length - 1; i >= 0; i--) {
        const o = s.optionsPositions[i];
        const curP = getFuturesTargetPrice(o.itemId).price || o.entryPrice;
        const v = calcOptionValue(o, curP);
        const isExpired = now >= o.expiresAt;
        const isSellerLiq = (o.role === 'sell' && v.equity <= Math.round(o.cost * 0.15));
        if (isExpired || isSellerLiq) {
          s.optionsPositions.splice(i, 1);
          let clawback = 0;
          if (o.role === 'sell' && v.equity < 0) {
            clawback = Math.min(s.credits || 0, Math.abs(v.equity));
            s.credits = Math.max(0, (s.credits || 0) - clawback);
          }
          const payout = Math.max(0, v.equity);
          GameStorage.addMail({
            title: isSellerLiq ? `💥 期权卖方强平：${o.itemName}` : `🎯 期权到期结算：${o.itemName}`,
            body: `期权（${o.role === 'buy' ? '买方' : '卖方'}${o.optType === 'call' ? '看涨' : '看跌'}，行权价 ${o.strikePrice} / 结算价 ${curP}）已${isSellerLiq ? '触发强平清算' : '到期自动行权结算'}，返还 ✦${payout.toLocaleString()} 断层币${clawback > 0 ? `，卖方穿仓反噬扣除本金 ✦${clawback.toLocaleString()}！` : '。'}`,
            credits: payout,
            from: '断层期权清算所'
          });
          if (isSellerLiq) alerts.push(`💥【期权卖方强平】${o.itemName} 已被强平！${clawback > 0 ? `反噬本金 -✦${clawback.toLocaleString()}！` : ''}`);
          changed = true;
        }
      }
    }

    // 4. Multi-Bank Bankruptcy Liquidation & Bank Merger Transfer Check!
    if (s.bankDeposits && typeof s.bankDeposits === 'object' && Array.isArray(cachedMarketBanks) && cachedMarketBanks.length) {
      Object.keys(s.bankDeposits).forEach(bkId => {
        const dep = s.bankDeposits[bkId];
        if (!dep || dep.principal <= 0) return;
        const bk = cachedMarketBanks.find(b => b.id === bkId);
        if (!bk || bk.status === 'bankrupt') {
          const bkName = bk ? bk.name : bkId;
          const insured = Math.round(dep.principal * 0.10);
          delete s.bankDeposits[bkId];
          GameStorage.addMail({
            title: `💥 银行倒闭存款清算：${bkName}`,
            body: `您存款所在的【${bkName}】突发挤兑破产倒闭！原存款本金 ✦${dep.principal.toLocaleString()} 已清算，按星蚀存款保险条款赔付 10%（✦${insured.toLocaleString()} 断层币），新竞争银行即将入场！`,
            credits: insured,
            from: '星蚀存款保险局'
          });
          alerts.push(`💥【银行倒闭】${bkName} 已破产！您的 ✦${dep.principal.toLocaleString()} 存款仅获 10% 保险赔付（✦${insured.toLocaleString()}）！`);
          changed = true;
        } else if (bk.status === 'merged' && bk.mergedInto) {
          const mins = Math.max(0, (Date.now() - (dep.depositedAt || Date.now())) / 60000);
          const interest = Math.floor(dep.principal * (bk.ratePerMin || 0.002) * mins);
          const transferAmt = dep.principal + interest;
          delete s.bankDeposits[bkId];
          const destPrev = s.bankDeposits[bk.mergedInto] || { principal: 0, depositedAt: Date.now() };
          s.bankDeposits[bk.mergedInto] = {
            principal: (destPrev.principal || 0) + transferAmt,
            depositedAt: Date.now()
          };
          GameStorage.addMail({
            title: `🤝 银行吞并转存通知：${bk.name} → ${bk.mergedIntoName || bk.mergedInto}`,
            body: `您存款的【${bk.name}】已被【${bk.mergedIntoName || bk.mergedInto}】正式吞并！您的本金与利息共 ✦${transferAmt.toLocaleString()} 断层币已全额安全转入收购方账户继续计息！`,
            credits: 0,
            from: '断层金融监管局'
          });
          alerts.push(`🤝【银行吞并】${bk.name} 已被 ${bk.mergedIntoName || bk.mergedInto} 吞并，您的 ✦${transferAmt.toLocaleString()} 存款已自动转入新账户！`);
          changed = true;
        }
      });
    }

    if (changed) {
      GameStorage.save();
      refreshLobby();
      if (alerts.length) alert(alerts.join('\n'));
    }
  }

  // ==================== MULTI-BANK DEPOSIT DESK (INTEREST + BANKRUPTCY RISK) ====================
  function renderBanksDesk() {
    const listEl = document.getElementById('ex-banks-list');
    if (!listEl) return;
    const save = GameStorage.get();
    if (!save.bankDeposits) save.bankDeposits = {};
    const banks = (cachedMarketBanks && cachedMarketBanks.length) ? cachedMarketBanks : [
      { id: 'BANK_NOVA', name: '🏛️ 星穹中央银行', ratePerMin: 0.0012, riskLabel: '极低风险', health: 95, status: 'active' },
      { id: 'BANK_ORBIT', name: '🏦 轨域商业银行', ratePerMin: 0.0028, riskLabel: '中低风险', health: 80, status: 'active' },
      { id: 'BANK_RIFT', name: '💎 断层信托银行', ratePerMin: 0.0055, riskLabel: '中高风险', health: 62, status: 'active' },
      { id: 'BANK_VOID', name: '⚡ 虚空高利钱庄', ratePerMin: 0.0110, riskLabel: '极高风险', health: 44, status: 'active' }
    ];

    patchHTML(listEl, banks.map(bk => {
      const dep = save.bankDeposits[bk.id] || { principal: 0, depositedAt: Date.now() };
      const mins = dep.principal > 0 ? Math.max(0, (Date.now() - (dep.depositedAt || Date.now())) / 60000) : 0;
      const interest = dep.principal > 0 ? Math.floor(dep.principal * (bk.ratePerMin || 0.002) * mins) : 0;
      const isDead = bk.status === 'bankrupt';
      const isMerged = bk.status === 'merged';
      const hCol = bk.health >= 70 ? '#18ffa8' : (bk.health >= 35 ? '#ffd038' : '#ff4d66');
      const maTag = (bk.mergedCount || 0) > 0 ? ` <span style="font-size:9px;color:#ffd038;background:rgba(255,208,56,0.16);padding:1px 4px;border-radius:3px;">吞并×${bk.mergedCount}</span>` : '';
      const subLine = isDead
        ? '💥 已破产清算（新竞争银行即将获批开业）'
        : (isMerged
            ? `🤝 已被 ${bk.mergedIntoName || '强行'} 吞并（新竞争银行即将入场）`
            : (dep.principal > 0 ? `已存 ✦${dep.principal.toLocaleString()} · 累计利息 <b style="color:#18ffa8;">+✦${interest.toLocaleString()}</b>` : `${bk.riskLabel} · 存入实时生息`));
      return `
        <div class="ex-fut-row" style="${isDead ? 'border-color:rgba(255,59,78,0.65);background:rgba(70,12,24,0.4);' : (isMerged ? 'border-color:rgba(255,208,56,0.5);background:rgba(52,38,12,0.35);' : '')}">
          <div style="min-width:0;flex:1;">
            <b style="color:${isDead ? '#ff6b81' : (isMerged ? '#ffd038' : 'var(--cyan)')};">${bk.name}</b>${maTag} · <span style="color:#ffd038;font-weight:800;">${(bk.ratePerMin * 100).toFixed(2)}%/分</span> <small style="color:${hCol};">健康 ${Math.round(bk.health)}%</small>
            <div style="font-size:9.5px;color:var(--muted);">${subLine}</div>
          </div>
          <div style="display:flex;gap:3px;">
            ${isDead
              ? `<span style="font-size:10px;color:#ff6b81;font-weight:800;">已倒闭</span>`
              : (isMerged
                  ? `<span style="font-size:10px;color:#ffd038;font-weight:800;">已吞并</span>`
                  : `<button class="btn-outline" style="padding:2px 6px;font-size:10px;border-color:#ffd038;color:#ffd038;" data-bk-dep="${bk.id}">存入</button>
                     ${dep.principal > 0 ? `<button class="btn-outline" style="padding:2px 6px;font-size:10px;border-color:#18ffa8;color:#18ffa8;" data-bk-wd="${bk.id}">全取</button>` : ''}`)}
          </div>
        </div>`;
    }).join(''));

    listEl.querySelectorAll('button[data-bk-dep]').forEach(btn => {
      btn.onclick = () => {
        const bkId = btn.dataset.bkDep;
        const bk = banks.find(b => b.id === bkId);
        if (!bk || bk.status === 'bankrupt') return alert('该银行已倒闭重组中，无法存款！');
        const amt = Math.round(Number(document.getElementById('ex-bank-amount')?.value || 10000) || 0);
        if (amt < 1) return alert('请输入大于 0 的存款金额！');
        const s = GameStorage.get();
        if (s.credits < amt) return alert(`✦ 断层币不足（需 ✦${amt.toLocaleString()}）！`);
        s.credits -= amt;
        if (!s.bankDeposits) s.bankDeposits = {};
        const prev = s.bankDeposits[bkId] || { principal: 0, depositedAt: Date.now() };
        const prevMins = prev.principal > 0 ? Math.max(0, (Date.now() - (prev.depositedAt || Date.now())) / 60000) : 0;
        const prevInt = prev.principal > 0 ? Math.floor(prev.principal * bk.ratePerMin * prevMins) : 0;
        s.bankDeposits[bkId] = { principal: prev.principal + prevInt + amt, depositedAt: Date.now() };
        GameStorage.save();
        GameAudio.uiClick();
        refreshLobby();
        renderBanksDesk();
      };
    });

    listEl.querySelectorAll('button[data-bk-wd]').forEach(btn => {
      btn.onclick = () => {
        const bkId = btn.dataset.bkWd;
        const bk = banks.find(b => b.id === bkId);
        const s = GameStorage.get();
        const dep = s.bankDeposits && s.bankDeposits[bkId];
        if (!dep || dep.principal <= 0) return;
        const mins = Math.max(0, (Date.now() - (dep.depositedAt || Date.now())) / 60000);
        const interest = Math.floor(dep.principal * (bk ? bk.ratePerMin : 0.002) * mins);
        const total = dep.principal + interest;
        delete s.bankDeposits[bkId];
        s.credits += total;
        if (interest > 0) reportTradingProfit(interest);
        GameStorage.save();
        GameAudio.lootReveal('gold');
        refreshLobby();
        renderBanksDesk();
        alert(`🏦 取款成功！从【${bk ? bk.name : bkId}】取出本金 ✦${dep.principal.toLocaleString()} + 利息 ✦${interest.toLocaleString()} = 共 ✦${total.toLocaleString()} 断层币！`);
      };
    });
  }

  // ==================== DAILY TOP-3 EARNERS AFTERNOON COLUMN & INVESTMENT EXPERTS ====================
  function reportTradingProfit(delta) {
    if (!delta || delta <= 0) return;
    try {
      const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
      const save = GameStorage.get();
      const token = (window.GameAuth && GameAuth.getToken) ? GameAuth.getToken() : '';
      fetch(base + '/api/market/profit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, nickname: save.nickname || '行者', delta: Math.round(delta) })
      }).catch(() => {});
    } catch { }
  }

  async function fetchAndRenderMarketColumn() {
    const box = document.getElementById('ex-column-content');
    if (!box) return;
    const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
    let data = null;
    try {
      const r = await fetch(base + '/api/market/column');
      const d = await r.json();
      GameData.sanitizePayload(d);
      if (r.ok && d.ok) data = d;
    } catch { }
    if (!data) {
      box.innerHTML = `<div style="font-size:10.5px;color:var(--muted);padding:8px;">暂时无法连接午后财经专栏，请稍后重试。</div>`;
      return;
    }
    const save = GameStorage.get();
    const myNick = (save.nickname || '行者').trim();
    const top3 = data.top3 || [];
    const myRankIdx = top3.findIndex(x => x.nickname === myNick);
    const canPost = (myRankIdx !== -1 && data.isAfternoon);
    const medals = ['🥇', '🥈', '🥉'];

    box.innerHTML = `
      <div style="background:rgba(255,208,56,0.08);border:1px solid rgba(255,208,56,0.35);border-radius:7px;padding:6px 8px;margin-bottom:6px;">
        <div style="font-size:10.5px;font-weight:900;color:#ffd038;margin-bottom:3px;">🏆 今日交易盈利 Top 3（下午 12:00 后可发表全服财经文章）</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:10px;">
          ${top3.map((t, i) => `<span>${medals[i]} <b style="color:#fff;">${String(t.nickname).replace(/</g, '&lt;')}</b> <span style="color:#ff6b81;">+✦${(t.profit || 0).toLocaleString()}</span></span>`).join('')}
        </div>
      </div>

      ${canPost ? `
        <div style="background:rgba(44,244,255,0.08);border:1px solid rgba(44,244,255,0.45);border-radius:7px;padding:6px 8px;margin-bottom:6px;">
          <div style="font-size:10.5px;font-weight:800;color:var(--cyan);margin-bottom:4px;">✍️ 恭喜跻身今日盈利 #${myRankIdx + 1}！发表你的午后市场文章（影响板块情绪）</div>
          <div style="display:flex;gap:4px;margin-bottom:4px;">
            <input id="col-art-title" class="cyber-input" style="flex:1;padding:3px 6px;font-size:10.5px;" placeholder="文章标题（如：午后全力看多枪械板块！）" maxlength="48" />
            <select id="col-art-sector" class="cyber-select" style="width:76px;padding:2px 4px;font-size:10px;">
              <option value="weapon">🔫 枪械</option><option value="armor">🛡️ 护甲</option>
              <option value="attachment">🔧 配件</option><option value="backpack">🎒 背包</option><option value="loot">💎 遗物</option>
            </select>
            <select id="col-art-stance" class="cyber-select" style="width:66px;padding:2px 4px;font-size:10px;">
              <option value="bull">📈 看多</option><option value="bear">📉 看空</option>
            </select>
          </div>
          <div style="display:flex;gap:4px;">
            <input id="col-art-body" class="cyber-input" style="flex:1;padding:3px 6px;font-size:10.5px;" placeholder="输入你的分析观点与操作建议..." maxlength="240" />
            <button id="btn-col-publish" class="btn-primary-glow sm-btn" style="padding:3px 9px;font-size:10.5px;">发布文章</button>
          </div>
        </div>
      ` : `<div style="font-size:9.5px;color:var(--muted);margin-bottom:5px;">💡 赚进今日收益榜前 3 名后，即可在每天下午 12:00 后解锁「发表全服财经文章」特权（当前北京时间 ${data.bjHour}:00）。</div>`}

      <div style="font-size:10.5px;font-weight:800;color:#2cf4ff;margin:4px 0;">🧠 断层四大投资专家 · 实时午后研报</div>
      ${(data.experts || []).map(ex => `
        <div class="ex-fut-row" style="flex-direction:column;align-items:flex-start;gap:2px;">
          <div style="display:flex;justify-content:space-between;width:100%;font-size:10.5px;">
            <b style="color:${ex.color};">${ex.title} · ${ex.name}</b>
            <span style="font-size:9.5px;color:#ffd038;background:rgba(255,208,56,0.12);padding:0 5px;border-radius:4px;">${ex.stance}</span>
          </div>
          <div style="font-size:10px;color:#d6e4f2;line-height:1.4;">${ex.comment}</div>
        </div>
      `).join('')}

      <div style="font-size:10.5px;font-weight:800;color:#ffd038;margin:6px 0 3px;">📰 今日 Top 3 玩家午后专栏文章</div>
      ${(data.articles || []).map(a => `
        <div class="ex-fut-row" style="flex-direction:column;align-items:flex-start;gap:2px;border-color:rgba(255,208,56,0.35);">
          <div style="display:flex;justify-content:space-between;width:100%;font-size:10.5px;">
            <b style="color:#fff;">${String(a.title).replace(/</g, '&lt;')}</b>
            <span style="font-size:9.5px;color:${a.stance === 'bull' ? '#ff6b81' : '#18ffa8'};font-weight:800;">${a.rankBadge} · ${String(a.author).replace(/</g, '&lt;')}</span>
          </div>
          <div style="font-size:10px;color:#b8cbe0;line-height:1.4;">${String(a.content).replace(/</g, '&lt;')}</div>
        </div>
      `).join('')}
    `;

    const pubBtn = document.getElementById('btn-col-publish');
    if (pubBtn) {
      pubBtn.addEventListener('click', async () => {
        const title = (document.getElementById('col-art-title')?.value || '').trim();
        const content = (document.getElementById('col-art-body')?.value || '').trim();
        const sector = document.getElementById('col-art-sector')?.value || 'weapon';
        const stance = document.getElementById('col-art-stance')?.value || 'bull';
        if (!title || !content) return alert('请填写文章标题和正文内容！');
        if (window.GameData && GameData.containsSensitiveWord && (GameData.containsSensitiveWord(title) || GameData.containsSensitiveWord(content))) {
          return alert('⚠️ 文章标题或正文包含敏感词汇，请修改后再发布！');
        }
        try {
          const r = await fetch(base + '/api/market/article', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nickname: myNick, title, content, sector, stance })
          });
          const d = await r.json();
          if (!r.ok || !d.ok) return alert(d.message || '发布失败！');
          GameAudio.lootReveal('gold');
          alert('📰 你的午后财经专栏文章已全服发布！板块市场情绪已同步响应！');
          fetchAndRenderMarketColumn();
        } catch { alert('网络异常，发布失败。'); }
      });
    }
  }

  // ==================== PRO GUNSMITH WEAPON COMPARISON & 20m RECOIL PATTERN INSPECTOR ====================
  let cmpWeaponA = 'm4a1';
  let cmpWeaponB = 'ak47';

  function computeWeaponDetailedMetrics(wId) {
    const mods = GameStorage.getWeaponMods ? GameStorage.getWeaponMods(wId) : {};
    const w = GameData.getModifiedWeapon ? GameData.getModifiedWeapon(wId, mods) : (GameData.WEAPONS[wId] || GameData.WEAPONS.m4a1);
    const codeHash = (wId + JSON.stringify(mods)).split('').reduce((a, c) => ((a * 31 + c.charCodeAt(0)) & 0xffffffff), 7);
    const buildCode = Math.abs(codeHash).toString(16).toUpperCase().padStart(8, '0').slice(0, 8) + '8B';
    const intervalMs = Math.round(60000 / w.rpm);
    const emptyReload = +(w.reloadTime * (w.type === 'SHOTGUN' ? w.magSize : 1)).toFixed(2);
    const headMult = GameData.hitMultiplier(w, 'head');
    const distances = [0, 0.28, 0.64, 1].map(f => Math.round(w.range * f));
    const damage = distances.map(d => Math.max(1, Math.round(w.damage * GameData.distanceMultiplier(w, d))));
    const radiusCm = (ads, bloom) => +(2000 * GameData.weaponSpread(w, ads, bloom)).toFixed(1);
    const maxBloom = w.maxBloom || 0.068;
    return { w, buildCode, intervalMs, emptyReload, distances, damage, headMult,
      adsSpread: radiusCm(true, maxBloom * 0.82), adsInitSpread: radiusCm(true, 0),
      hipSpread: radiusCm(false, maxBloom * 1.25), hipInitSpread: radiusCm(false, 0) };
  }

  function renderBodyHeatSVG(headMult) {
    return `
      <svg viewBox="-5 0 125 120" style="width:120px;height:110px;flex-shrink:0;">
        <circle cx="55" cy="18" r="10" fill="#ff3b4e"/>
        <path d="M38 32 L72 32 L68 62 L42 62 Z" fill="#ff8c24"/>
        <path d="M42 63 L68 63 L65 82 L45 82 Z" fill="#ffd038"/>
        <path d="M36 33 L26 68 L34 70 L41 44 Z" fill="#2cf4ff"/>
        <path d="M74 33 L84 68 L76 70 L69 44 Z" fill="#2cf4ff"/>
        <path d="M45 83 L54 83 L52 114 L42 114 Z" fill="#7c4dff"/>
        <path d="M56 83 L65 83 L68 114 L58 114 Z" fill="#7c4dff"/>
        <text x="86" y="21" fill="#ff6b81" font-size="10" font-weight="800">${headMult}×</text>
        <line x1="65" y1="18" x2="83" y2="18" stroke="#ff6b81" stroke-width="1"/>
        <text x="4" y="54" fill="#2cf4ff" font-size="9.5" font-weight="700">${GameData.hitMultipliers.arm}×</text>
        <text x="85" y="54" fill="#ffb74d" font-size="9.5" font-weight="700">${GameData.hitMultipliers.upper}×</text>
        <text x="85" y="75" fill="#ffd038" font-size="9.5" font-weight="700">${GameData.hitMultipliers.lower}×</text>
        <text x="4" y="100" fill="#b388ff" font-size="9.5" font-weight="700">${GameData.hitMultipliers.leg}×</text>
      </svg>`;
  }

  function renderWeaponComparePanel() {
    const panel = document.getElementById('workshop-compare-panel');
    if (!panel || !GameData.WEAPONS) return;
    const allW = Object.values(GameData.WEAPONS);
    if (!GameData.WEAPONS[cmpWeaponA]) cmpWeaponA = allW[0].id;
    if (!GameData.WEAPONS[cmpWeaponB]) cmpWeaponB = (allW[1] || allW[0]).id;

    const mA = computeWeaponDetailedMetrics(cmpWeaponA);
    const mB = computeWeaponDetailedMetrics(cmpWeaponB);
    const mkOpts = cur => GameData.buildWeaponOptgroupsHtml
      ? GameData.buildWeaponOptgroupsHtml(cur, 'all')
      : allW.map(w => `<option value="${w.id}" ${w.id === cur ? 'selected' : ''}>${w.name}</option>`).join('');

    const buildCard = (slotTag, m, accent, selId) => `
      <div style="background:rgba(10,18,32,0.92);border:1px solid ${accent}66;border-radius:10px;padding:10px 12px;">
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
          <div style="width:150px;display:flex;flex-direction:column;gap:5px;align-items:center;">
            <select id="${selId}" class="cyber-select" style="width:100%;font-weight:800;color:${accent};border-color:${accent}88;">${mkOpts(m.w.id)}</select>
            <div style="width:100%;display:flex;align-items:center;gap:4px;background:${accent}22;border:1px solid ${accent}88;border-radius:5px;padding:2px 6px;font-size:10.5px;">
              <span style="background:${accent};color:#08101c;font-weight:900;padding:0 4px;border-radius:3px;">NO.</span>
              <b style="color:${accent};letter-spacing:0.6px;flex:1;">${m.buildCode}</b>
              <button class="btn-outline wc-copy-code" data-code="${m.buildCode}" style="padding:0 4px;font-size:9.5px;border-color:${accent};color:${accent};">复制</button>
            </div>
            ${renderBodyHeatSVG(m.headMult)}
          </div>
          <div style="flex:1;min-width:min(100%,230px);">
            <div style="font-size:11px;color:var(--muted);margin-bottom:3px;display:flex;justify-content:space-between;">
              <span>无甲胸部伤害 · ${m.w.pellets > 1 ? '每颗弹丸' : '每发'}</span><span>按距离取样</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);border-radius:4px;overflow:hidden;font-size:11px;text-align:center;margin-bottom:8px;">
              ${m.distances.map((dist,i) => `<div>
                <div style="background:${['#ff4d66','#ff9436','#ffd038','#2de38a'][i]};color:#081810;font-weight:900;line-height:20px;">${m.damage[i]}</div>
                <div style="color:#9db4cc;padding-top:2px;">${dist}m</div>
              </div>`).join('')}
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(106px,1fr));gap:4px 10px;font-size:11px;color:#c9d8ea;">
              ${[
                ['射击间隔', m.intervalMs + 'ms'], ['射速', m.w.rpm + ' RPM'],
                ['开火模式', m.w.auto ? '自动' : '单发'], ['每发弹丸', m.w.pellets || 1],
                [m.w.type === 'SHOTGUN' ? '单粒爆头' : '近距爆头', Math.round(m.w.damage * m.headMult)], ['备弹', m.w.reserve],
                ['弹匣容量', m.w.magSize], [m.w.type === 'SHOTGUN' ? '装填一发' : '换弹时间', m.w.reloadTime + 's'],
                ['空仓装满', m.emptyReload + 's'], ['消音', m.w.silenced ? '是' : '否']
              ].map(([label,value]) => `<div style="display:flex;justify-content:space-between;gap:4px;"><span>${label}</span><b>${value}</b></div>`).join('')}
            </div>
          </div>
        </div>
      </div>`;

    const maxAds = Math.max(25, mA.adsSpread, mB.adsSpread);
    const maxHip = Math.max(300, mA.hipSpread, mB.hipSpread);

    panel.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start;">
        <div style="display:flex;flex:1 1 396px;min-width:0;flex-direction:column;gap:8px;">
          <div style="font-size:11px;color:#b7c6d8;">按当前枪械配件计算，未计入战术弹匣、弹药等级和技能加成。</div>
          ${buildCard('A', mA, '#ffd038', 'wc-sel-a')}
          ${buildCard('B', mB, '#2cf4ff', 'wc-sel-b')}
        </div>
        <div style="flex:1 1 200px;min-width:0;background:rgba(10,18,32,0.92);border:1px solid rgba(44,244,255,0.35);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:12px;font-weight:900;color:#ffd038;">20m 静止散布半径 · cm</div>
          <div style="font-size:10.5px;color:#c9d8ea;">
            <div>开镜 · 上限（首发）</div>
            <div style="display:flex;align-items:center;gap:5px;margin:2px 0;"><div style="height:4px;width:${Math.round((mA.adsSpread / maxAds) * 100)}px;background:#ffd038;border-radius:2px;"></div><span style="color:#ffd038;">${mA.adsSpread}(${mA.adsInitSpread})</span></div>
            <div style="display:flex;align-items:center;gap:5px;margin:2px 0;"><div style="height:4px;width:${Math.round((mB.adsSpread / maxAds) * 100)}px;background:#2cf4ff;border-radius:2px;"></div><span style="color:#2cf4ff;">${mB.adsSpread}(${mB.adsInitSpread})</span></div>
            <div style="margin-top:5px;">腰射 · 上限（首发）</div>
            <div style="display:flex;align-items:center;gap:5px;margin:2px 0;"><div style="height:4px;width:${Math.round((mA.hipSpread / maxHip) * 100)}px;background:#ffd038;border-radius:2px;"></div><span style="color:#ffd038;">${mA.hipSpread}(${mA.hipInitSpread})</span></div>
            <div style="display:flex;align-items:center;gap:5px;margin:2px 0;"><div style="height:4px;width:${Math.round((mB.hipSpread / maxHip) * 100)}px;background:#2cf4ff;border-radius:2px;"></div><span style="color:#2cf4ff;">${mB.hipSpread}(${mB.hipInitSpread})</span></div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--muted);border-top:1px solid rgba(255,255,255,0.08);padding-top:6px;">
            <span>后坐示意</span><span>黄 A / 青 B</span>
          </div>
          <canvas id="wc-recoil-canvas" width="200" height="220" style="width:100%;max-width:220px;height:auto;align-self:center;border-radius:6px;background:#070d18;border:1px solid rgba(255,255,255,0.08);"></canvas>
        </div>
      </div>`;

    const selA = document.getElementById('wc-sel-a');
    const selB = document.getElementById('wc-sel-b');
    if (selA) selA.addEventListener('change', () => { cmpWeaponA = selA.value; renderWeaponComparePanel(); });
    if (selB) selB.addEventListener('change', () => { cmpWeaponB = selB.value; renderWeaponComparePanel(); });
    panel.querySelectorAll('.wc-copy-code').forEach(b => {
      b.addEventListener('click', () => {
        const code = b.dataset.code;
        if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
        alert(`✅ 已复制改枪配装码：NO. ${code}`);
      });
    });

    // Draw 20m Dual Recoil Trajectory Scatter Canvas (Yellow = A, Cyan = B)
    const cv = document.getElementById('wc-recoil-canvas');
    if (cv) {
      const ctx = cv.getContext('2d');
      const W = cv.width, H = cv.height;
      ctx.fillStyle = '#070e1a';
      ctx.fillRect(0, 0, W, H);
      // Grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 20; gx < W; gx += 20) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 20; gy < H; gy += 20) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      // Faint human silhouettes at x=56 and x=144
      const drawSil = (cx) => {
        ctx.fillStyle = 'rgba(180,210,240,0.09)';
        ctx.beginPath(); ctx.arc(cx, 124, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(cx - 14, 136, 28, 48);
        ctx.fillRect(cx - 12, 185, 10, 32);
        ctx.fillRect(cx + 2, 185, 10, 32);
      };
      drawSil(56); drawSil(144);
      const drawPattern = (m, baseX, col) => {
        const rec = m.w.recoil || 0.02;
        const spr = m.w.spread || 0.02;
        let px = baseX, py = H - 14;
        for (let i = 0; i < 16; i++) {
          const driftX = Math.sin(i * 0.55 + (m.w.id.length % 3)) * (spr * 260 + 2.2);
          const climbY = (rec * 210 + 5.5);
          px = Math.max(12, Math.min(W - 12, px + driftX * 0.45));
          py = Math.max(12, py - climbY);
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = i < 10 ? col : 'transparent';
          ctx.fill();
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      };
      drawPattern(mA, 56, '#ffd038');
      drawPattern(mB, 144, '#2cf4ff');
    }
  }

  function calcStockFinancingInterest(hold) {
    if (!hold || !hold.borrowed || hold.borrowed <= 0) return 0;
    const mins = Math.max(0, (Date.now() - (hold.openedAt || Date.now())) / 60000);
    return Math.round(hold.borrowed * 0.0008 * mins);
  }

  function renderSectorStocksList() {
    const listEl = document.getElementById('ex-stocks-list');
    if (!listEl) return;
    const save = GameStorage.get();
    if (!save.stockHoldings) save.stockHoldings = {};

    const stocksSource = (cachedMarketStocks && cachedMarketStocks.length)
      ? cachedMarketStocks
      : SECTOR_INDEX_DEFS.map(sd => ({
          id: sd.stockId, name: sd.stockName, sector: sd.cat, unit: '件',
          price: 1200, openPrice: 1200, changePct: 0, circulation: 120, kills: 300, deaths: 260, kd: 1.15
        }));

    const filterBtns = [
      { id: 'all', label: '全部' },
      { id: 'weapon', label: '🔫枪械' },
      { id: 'ammo', label: '🔥子弹' },
      { id: 'magazine', label: '📦弹匣' },
      { id: 'supply', label: '💉补给' },
      { id: 'bank', label: '🏦银行' },
      { id: 'armor', label: '🛡️护甲' },
      { id: 'attachment', label: '🔧配件' },
      { id: 'backpack', label: '🎒背包' },
      { id: 'loot', label: '💎遗物' }
    ].map(f => `<button class="btn-outline stk-sec-filter" data-sec="${f.id}" style="padding:1px 5px;font-size:9.5px;${activeStockSectorFilter === f.id ? 'border-color:var(--cyan);color:var(--cyan);background:rgba(44,244,255,0.14);' : ''}">${f.label}</button>`).join('');

    const visibleStocks = activeStockSectorFilter === 'all'
      ? stocksSource
      : stocksSource.filter(st => st.sector === activeStockSectorFilter);

    patchHTML(listEl, `
      <div style="display:flex;gap:3px;flex-wrap:wrap;margin-bottom:4px;">${filterBtns}</div>
      ${visibleStocks.map(st => {
        const sharePrice = Math.max(100, Math.round(st.price || 1000));
        const chg = st.changePct || 0;
        const chgCol = chg >= 0 ? '#ff5c72' : '#18ffa8';
        const kdVal = st.kd != null ? st.kd : (st.deaths > 0 ? +(st.kills / st.deaths).toFixed(2) : 1.0);
        const kdCol = kdVal >= 1.3 ? '#ffd038' : (kdVal < 0.95 ? '#18ffa8' : '#b8d4ee');
        const hold = save.stockHoldings[st.id] || { shares: 0, avgPrice: 0, borrowed: 0, openedAt: Date.now() };
        const interest = calcStockFinancingInterest(hold);
        const rawPnl = hold.shares > 0 ? Math.round((sharePrice - hold.avgPrice) * hold.shares) : 0;
        const netPnl = rawPnl - interest;
        const debtTxt = (hold.borrowed || 0) > 0 ? ` · 融✦${hold.borrowed.toLocaleString()}(息-${interest})` : '';
        const kdTxt = st.sector !== 'loot' ? ` · <span style="color:${kdCol};">K/D ${kdVal} (${st.kills || 0}/${st.deaths || 0})</span>` : '';
        const sharesWan = Math.round((st.totalShares || 1000000) / 10000);
        const capYi = (((st.marketCap || ((st.totalShares || 1000000) * sharePrice)) / 100000000)).toFixed(1);
        const hRem = fmtHaltRem(st.haltedUntil);
        const haltBadge = hRem ? ` <span style="background:rgba(255,59,78,0.22);border:1px solid #ff3b4e;color:#ff8fa3;padding:0 4px;border-radius:4px;font-size:9px;font-weight:800;">⛔${st.haltReason || '熔断'} ${hRem}</span>` : '';
        return `
          <div class="ex-fut-row" style="${hRem ? 'border-color:rgba(255,59,78,0.55);background:rgba(60,12,24,0.35);' : ''}">
            <div style="min-width:0;flex:1;">
              <b style="color:var(--cyan);">${st.name}</b> · <span style="color:#ffd038;font-weight:800;">✦${sharePrice}</span> <span style="color:${chgCol};font-size:10px;font-weight:800;">${chg >= 0 ? '+' : ''}${chg}%</span>${haltBadge}
              <div style="font-size:9.5px;color:#9db4cc;">股本 <b>${sharesWan}万股</b> · 市值 <b>✦${capYi}亿</b> · 存量 <b>${st.circulation || 100}</b>${st.unit || '件'}${kdTxt}</div>
              <div style="font-size:9.5px;color:var(--muted);">持仓 ${hold.shares} 股${hold.shares > 0 ? ` · 均${hold.avgPrice}${debtTxt} · 净 <b style="color:${netPnl >= 0 ? '#ff5c72' : '#18ffa8'}">${netPnl >= 0 ? '+' : ''}${netPnl}</b>` : '（涨跌≥±30%触发熔断停牌）'}</div>
            </div>
            <div style="display:flex;gap:3px;flex-wrap:wrap;">
              ${hRem
                ? `<span style="font-size:10px;color:#ff6b81;font-weight:800;padding:3px 6px;">⛔ 停牌中</span>`
                : `<button class="btn-outline" style="padding:2px 5px;font-size:10px;border-color:#ff5c72;color:#ff8fa3;" data-stk-buy="${st.id}" data-stk-qty="1" data-stk-price="${sharePrice}">买1</button>
                   <button class="btn-outline" style="padding:2px 5px;font-size:10px;border-color:#ffd038;color:#ffd038;" data-stk-buy="${st.id}" data-stk-qty="10" data-stk-price="${sharePrice}">买10</button>
                   ${hold.shares > 0 ? `<button class="btn-outline" style="padding:2px 6px;font-size:10px;border-color:#18ffa8;color:#18ffa8;" data-stk-sell="${st.id}" data-stk-price="${sharePrice}">全卖</button>` : ''}`}
            </div>
          </div>
        `;
      }).join('')}
    `);

    listEl.querySelectorAll('.stk-sec-filter').forEach(b => {
      b.onclick = () => {
        GameAudio.uiClick();
        activeStockSectorFilter = b.dataset.sec || 'all';
        renderSectorStocksList();
      };
    });

    listEl.querySelectorAll('button[data-stk-buy]').forEach(btn => {
      btn.onclick = () => {
        const sid = btn.dataset.stkBuy;
        const qty = parseInt(btn.dataset.stkQty, 10) || 1;
        const p = parseInt(btn.dataset.stkPrice, 10) || 1000;
        const levSel = document.getElementById('ex-stock-margin-lev');
        const lev = Math.max(1, Math.min(5, parseInt(levSel ? levSel.value : '1', 10) || 1));
        const gross = p * qty;
        const buyFee = Math.max(5, Math.round(gross * 0.003));
        const selfMargin = Math.ceil(gross / lev);
        const borrowAmt = Math.max(0, gross - selfMargin);
        const totalNeed = selfMargin + buyFee;

        const s = GameStorage.get();
        if (s.credits < totalNeed) {
          return alert(`✦ 断层币不足！\n${lev > 1 ? `${lev}× 融资` : '现金'}买入 ${qty} 股需自有资金 ✦${selfMargin.toLocaleString()} + 0.3% 手续费 ✦${buyFee} = 共 ✦${totalNeed.toLocaleString()}`);
        }
        s.credits -= totalNeed;
        if (!s.stockHoldings) s.stockHoldings = {};
        const h = s.stockHoldings[sid] || { shares: 0, avgPrice: 0, borrowed: 0, openedAt: Date.now() };
        const newTotal = h.shares * h.avgPrice + gross;
        h.shares += qty;
        h.avgPrice = Math.round(newTotal / h.shares);
        h.borrowed = (h.borrowed || 0) + borrowAmt;
        if (!h.openedAt || h.shares === qty) h.openedAt = Date.now();
        s.stockHoldings[sid] = h;
        GameStorage.save();
        GameAudio.uiClick();
        refreshLobby();
        renderSectorStocksList();
      };
    });

    listEl.querySelectorAll('button[data-stk-sell]').forEach(btn => {
      btn.onclick = () => {
        const sid = btn.dataset.stkSell;
        const p = parseInt(btn.dataset.stkPrice, 10) || 1000;
        const s = GameStorage.get();
        const h = s.stockHoldings && s.stockHoldings[sid];
        if (!h || h.shares <= 0) return;
        const gross = p * h.shares;
        const sellFee = Math.max(5, Math.round(gross * 0.005));
        const borrowed = h.borrowed || 0;
        const interest = calcStockFinancingInterest(h);
        const net = Math.max(0, gross - sellFee - borrowed - interest);
        const stObj = stocksSource.find(x => x.id === sid);
        const soldShares = h.shares;
        delete s.stockHoldings[sid];
        if (net > 0) {
          GameStorage.addMail({
            title: `🏛️ 股票卖出结算：${stObj ? stObj.name : sid}`,
            body: `以 ✦${p}/股 卖出 ${soldShares} 股，成交额 ✦${gross.toLocaleString()}，扣除手续费 ✦${sellFee}${borrowed > 0 ? `、归还融资 ✦${borrowed.toLocaleString()} 及融资利息 ✦${interest}` : ''}，实得 ✦${net.toLocaleString()} 断层币！`,
            credits: net,
            from: '星蚀证券交易所'
          });
        }
        GameStorage.save();
        const stkProfit = net - Math.max(0, (h.avgPrice * soldShares) - borrowed);
        if (stkProfit > 0) reportTradingProfit(stkProfit);
        GameAudio.lootReveal(net > 0 ? 'gold' : 'common');
        refreshLobby();
        renderSectorStocksList();
        alert(`🏛️ 股票已全部平仓卖出！\n成交额：✦${gross.toLocaleString()} · 手续费：-✦${sellFee}${borrowed > 0 ? `\n归还融资：-✦${borrowed.toLocaleString()} · 融资利息：-✦${interest}` : ''}\n最终结算 ✦${net.toLocaleString()} 已发往「📮 邮箱」！`);
      };
    });
  }

  let exDetailOpen = false;

  function exTrendInfo(it) {
    return {
      cls: it.changePct > 0.2 ? 'up' : (it.changePct < -0.2 ? 'down' : 'flat'),
      txt: it.changePct > 0 ? `▲ ${it.changePct}%` : (it.changePct < 0 ? `▼ ${Math.abs(it.changePct)}%` : '0.0%')
    };
  }

  // 缩图渲染有成本：只在画面实际可见时补图
  function hydrateExchangeThumbs(rootEl) {
    if (!rootEl || !rootEl.offsetParent || !window.GameModels || !GameModels.hydrateItemThumbs) return;
    GameModels.hydrateItemThumbs(rootEl, wrap => cachedExchangeItems.find(x => x.id === wrap.dataset.thumbKey));
  }

  function renderExchangeBoard() {
    const listEl = document.getElementById('exchange-items-list');
    if (!listEl) return;
    const q = exchangeSearchQuery || '';
    const filtered = cachedExchangeItems.filter(it => {
      const catOk = currentExchangeCat === 'all' || it.category === currentExchangeCat;
      if (!catOk) return false;
      if (!q) return true;
      return String(it.name || '').toLowerCase().includes(q) || String(it.id || '').toLowerCase().includes(q);
    });
    const cntEl = document.getElementById('ex-items-count');
    if (cntEl) cntEl.textContent = `${filtered.length} 件`;
    if (!filtered.length) {
      patchHTML(listEl, `<div style="color:var(--muted);padding:20px;grid-column:1/-1;">${cachedExchangeItems.length ? '无匹配商品' : '行情同步中…'}</div>`);
    } else {
      patchHTML(listEl, filtered.map(it => {
        const rMeta = resolveItemRarity(it);
        const buyPrice = it.lowestPrice || it.currentPrice;
        return `
          <div class="ex-card ex-card-simple rarity-${rMeta.key}" data-ex-open="${escHtml(it.id)}" role="button" tabindex="0">
            <div class="ex-card-art${it.gearType === 'weapon' ? ' is-gun' : ''}">${buildItemThumbHtml(it, it.w || 1, it.h || 1, it.id)}</div>
            <div class="ex-card-name">${rarityTagHtml(rMeta, true)}<span>${it.name}</span></div>
            <div class="ex-card-foot">
              <span class="ex-cur-price">✦ ${buyPrice.toLocaleString()}</span>
              <span class="ex-card-stock">×${Math.max(1, it.listingsCount)}</span>
            </div>
          </div>
        `;
      }).join(''));
      listEl.querySelectorAll('[data-ex-open]').forEach(card => {
        card.onclick = () => { GameAudio.uiClick(); openExchangeDetail(card.dataset.exOpen); };
        card.onkeydown = e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
        };
      });
      hydrateExchangeThumbs(listEl);
    }
    if (exDetailOpen) renderExchangeDetail();
  }

  function openExchangeDetail(itemId) {
    const modal = document.getElementById('ex-detail-modal');
    if (!modal) return;
    selectedKlineItemId = itemId;
    exDetailOpen = true;
    modal.classList.remove('hidden');
    renderExchangeDetail();
    drawExchangeKline(itemId);
  }

  function closeExchangeDetail() {
    exDetailOpen = false;
    const modal = document.getElementById('ex-detail-modal');
    if (modal) modal.classList.add('hidden');
  }

  function renderExchangeDetail() {
    const it = cachedExchangeItems.find(x => x.id === selectedKlineItemId);
    const artEl = document.getElementById('ex-detail-art');
    const infoEl = document.getElementById('ex-detail-info');
    const listEl = document.getElementById('ex-detail-listings');
    if (!it || !artEl || !infoEl || !listEl) return closeExchangeDetail();
    const rMeta = resolveItemRarity(it);
    const trend = exTrendInfo(it);
    const buyPrice = it.lowestPrice || it.currentPrice;
    const cells = (it.w || 1) * (it.h || 1);

    artEl.classList.toggle('is-gun', it.gearType === 'weapon');
    patchHTML(artEl, buildItemThumbHtml(it, it.w || 1, it.h || 1, it.id, true));
    patchHTML(infoEl, `
      <div class="ex-detail-name" style="color:${rMeta.color};">${rarityTagHtml(rMeta, true)}<span>${it.name}</span><small>${cells}格</small></div>
      <div class="ex-price-row"><span>均价</span><span class="ex-cur-price">✦ ${it.currentPrice.toLocaleString()}</span><span class="ex-trend ${trend.cls}">${trend.txt}</span></div>
      <div class="ex-band">在售 ${Math.max(1, it.listingsCount)} 笔 · 价格区间 ✦${it.minPrice.toLocaleString()} ~ ✦${it.maxPrice.toLocaleString()}</div>
      <button class="btn-primary-glow ex-detail-buy" data-ex-buy="${escHtml(it.id)}" data-ex-price="${buyPrice}">买入 ✦${buyPrice.toLocaleString()}</button>
    `);
    const listings = (it.topListings || []).slice(0, 8);
    patchHTML(listEl, listings.length ? listings.map(l => {
      const remH = l.expiresAt ? Math.max(1, Math.ceil((l.expiresAt - Date.now()) / 3600000)) : null;
      return `
        <div class="ex-listing-row">
          <span class="ex-listing-seller">${escHtml(l.sellerName || '匿名行者')}${remH ? ` <small>· ${remH}h</small>` : ''}</span>
          <span class="ex-listing-price">✦${Number(l.price || 0).toLocaleString()}</span>
          <button class="btn-outline ex-listing-buy" data-ex-buy="${escHtml(it.id)}" data-ex-listing="${escHtml(l.id)}" data-ex-price="${Number(l.price || 0)}">买</button>
        </div>
      `;
    }).join('') : '<div class="ex-band">暂无挂单</div>');
    bindExchangeBuyButtons(document.getElementById('ex-detail-modal'));
    hydrateExchangeThumbs(artEl);
  }

  function bindExchangeBuyButtons(listEl) {
    listEl.querySelectorAll('button[data-ex-buy]').forEach(btn => {
      btn.onclick = async () => {
        const itemId = btn.dataset.exBuy;
        const listingId = btn.dataset.exListing || null;
        const estPrice = parseInt(btn.dataset.exPrice, 10) || 0;
        let save = GameStorage.get();
        if (save.credits < estPrice) return alert('✦ 断层币不足，无法在交易行购买！');
        const exItem = cachedExchangeItems.find(x => x.id === itemId);
        if (!exItem) return;

        const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
        let paidPrice = estPrice;
        let newPrice = exItem.currentPrice;
        let boughtItem = {
          id: exItem.id, name: exItem.name, icon: exItem.icon, rarity: exItem.rarity,
          value: exItem.currentPrice, gearType: exItem.gearType || null, gearId: exItem.gearId || null,
          attSlot: exItem.attSlot || null, attId: exItem.attId || null,
          w: exItem.w || 1, h: exItem.h || 1
        };

        btn.disabled = true;
        try {
          const order = { itemId, listingId, maxPrice: estPrice };
          const d = window.GameAuth && GameAuth.getToken()
            ? await GameAuth.mutateCloudSave('/api/exchange/buy', order)
            : await (await fetch(base + '/api/exchange/buy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) })).json();
          if (!d.ok) return alert(d.message || '购买失败，请重试。');
          paidPrice = d.paidPrice;
          newPrice = d.newPrice;
          boughtItem = d.item;
        } catch {
          return alert('无法连接交易行服务器，请稍后再试。');
        } finally { btn.disabled = false; }

        save = GameStorage.get();
        save.credits = Math.max(0, save.credits - paidPrice);
        let deliveryMsg = '已直接放入 10×10 多人仓库';
        if (boughtItem.attSlot && boughtItem.attId) {
          GameStorage.addAttachment(boughtItem.attSlot, boughtItem.attId);
          deliveryMsg = '配件已存入多人仓库，可直接装枪';
        } else if (boughtItem.gearType === 'ammo' && boughtItem.gearId) {
          const addAmmo = boughtItem.ammoCount || 60;
          GameStorage.addAmmoToStash(boughtItem.gearId, addAmmo, { equip: true });
          deliveryMsg = `已放入多人仓库格子 (+${addAmmo} 发)`;
        } else if (boughtItem.gearType === 'supply' && boughtItem.gearId) {
          if (!save.supplies) save.supplies = {};
          save.supplies[boughtItem.gearId] = (save.supplies[boughtItem.gearId] || 0) + 1;
          deliveryMsg = '已存入战术补给库 (+1)';
        } else {
          if (boughtItem.gearType === 'weapon' && !save.ownedWeapons.includes(boughtItem.gearId)) save.ownedWeapons.push(boughtItem.gearId);
          if (boughtItem.gearType === 'knife') {
            if (!Array.isArray(save.ownedKnives)) save.ownedKnives = ['knife_default'];
            if (!save.ownedKnives.includes(boughtItem.gearId)) save.ownedKnives.push(boughtItem.gearId);
          }
          if (boughtItem.gearType === 'helmet' && !save.ownedHelmets.includes(boughtItem.gearId)) save.ownedHelmets.push(boughtItem.gearId);
          if (boughtItem.gearType === 'armor' && !save.ownedArmors.includes(boughtItem.gearId)) save.ownedArmors.push(boughtItem.gearId);
          if (boughtItem.gearType === 'backpack' && !save.ownedBackpacks.includes(boughtItem.gearId)) save.ownedBackpacks.push(boughtItem.gearId);
          const taggedBoughtItem = { ...boughtItem, exchangeBought: true, firVerified: false };
          if (GameStorage.canFitInStash(taggedBoughtItem.w || 1, taggedBoughtItem.h || 1, false)) {
            GameStorage.addItemToStash(taggedBoughtItem, false);
          } else {
            GameStorage.addMail({
              title: `📦 交易行购入物品：${taggedBoughtItem.name}`,
              body: `由于仓库已满，您在交易行以 ✦${paidPrice.toLocaleString()} 购入的【${taggedBoughtItem.name}】已暂存至邮箱！`,
              item: taggedBoughtItem,
              from: '断层交易行'
            });
            deliveryMsg = '仓库已满，已自动发送至「📮 邮箱」查收';
          }
        }

        GameStorage.save();
        if (GameStorage.recordMissionProgress) GameStorage.recordMissionProgress({ trades: 1 });
        GameAudio.lootReveal('gold');
        refreshLobby();
        await fetchExchangeData();
        alert(`✅ 购买成功！以 ✦${paidPrice.toLocaleString()} 购入【${boughtItem.name}】（${deliveryMsg}）！\n当前实时均价：✦${newPrice.toLocaleString()}`);
      };
    });
  }

  function matchStashItemToExchangeId(stItem) {
    if (!stItem) return null;
    // 交易所弹药按整盒（packSize）计价，散装不足整盒的弹药不按整盒匹配
    if (stItem.gearType === 'ammo') {
      const am = GameData.AMMO_TIERS && GameData.AMMO_TIERS[stItem.gearId];
      const pack = (am && am.packSize) || 60;
      const cnt = Number(stItem.ammoCount ?? stItem.ammoAmt) || 0;
      if (cnt < pack) return null;
    }
    if (stItem.gearId && cachedExchangeItems.some(x => x.id === stItem.gearId)) return stItem.gearId;
    if (stItem.id && cachedExchangeItems.some(x => x.id === stItem.id)) return stItem.id;
    const byName = cachedExchangeItems.find(x => x.name === stItem.name);
    return byName ? byName.id : null;
  }

  function getSellableList() {
    const save = GameStorage.get();
    const list = [];
    // 1. ALL Multiplayer warehouse items can be sold freely (equipped body gear is NOT in save.stash and must be unequipped first!)
    // Even items not in the fixed server catalog are now sellable via direct Exchange settlement!
    (save.stash || []).forEach((it, idx) => {
      if (it.bound) return; // 舊版免費配件不可出售
      const exId = matchStashItemToExchangeId(it);
      if (exId) {
        list.push({ kind: 'stash', idx, exId, label: `${it.icon || '📦'} [仓库] ${it.name}` });
      } else {
        list.push({ kind: 'custom_stash', idx, exId: 'custom_' + idx, customItem: it, label: `${it.icon || '📦'} [仓库直售] ${it.name} (估价 ✦${(it.value || 1000).toLocaleString()})` });
      }
    });
    // 3. Ammo packs (>= 60 rounds) & Tactical supplies (>= 1 unit)
    Object.entries(save.ammoStock || {}).forEach(([ammoId, cnt]) => {
      const amCfg = GameData.AMMO_TIERS && GameData.AMMO_TIERS[ammoId];
      const pack = (amCfg && amCfg.packSize) || 60;
      if ((cnt || 0) >= pack) {
        const exObj = cachedExchangeItems.find(x => x.id === ammoId);
        if (exObj) list.push({ kind: 'ammo', ammoId, exId: ammoId, label: `${exObj.icon} [弹药×${pack}] ${exObj.name} (余${cnt})` });
      }
    });
    Object.entries(save.supplies || {}).forEach(([supId, cnt]) => {
      if ((cnt || 0) >= 1) {
        const exObj = cachedExchangeItems.find(x => x.id === supId);
        if (exObj) list.push({ kind: 'supply', supId, exId: supId, label: `${exObj.icon} [补给] ${exObj.name} (余${cnt})` });
      }
    });
    return list;
  }

  function renderMyExchangeListings() {
    const box = document.getElementById('ex-my-listings-box');
    if (!box) return;
    if (!cachedMyListings.length) {
      patchHTML(box, `<div style="padding:4px 0;color:var(--muted);">暂无进行中的挂单（登录后上架可在此管理撤单与倒计时）</div>`);
      return;
    }
    const now = Date.now();
    patchHTML(box, cachedMyListings.map(l => {
      const remMs = Math.max(0, (l.expiresAt || (l.createdAt + 86400000)) - now);
      const remMins = Math.floor(remMs / 60000);
      const remStr = remMins >= 60 ? `剩 ${Math.floor(remMins / 60)}h ${remMins % 60}m` : (remMins > 0 ? `剩 ${remMins}m` : '<1m');
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;background:rgba(5,12,26,0.72);border:1px solid rgba(44,244,255,0.16);border-radius:6px;">
          <div style="min-width:0;flex:1;">
            <div style="color:#e6f4ff;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${l.name}</div>
            <div style="font-size:10px;color:#ffd038;">✦${(l.price || 0).toLocaleString()} · <span style="color:var(--cyan);">${remStr}</span></div>
          </div>
          <button class="btn-outline" style="padding:2px 7px;font-size:10px;border-color:#ff8fa3;color:#ff8fa3;flex-shrink:0;" data-ex-cancel="${l.id}">撤单</button>
        </div>
      `;
    }).join(''));
    box.querySelectorAll('button[data-ex-cancel]').forEach(btn => {
      btn.onclick = async () => {
        const lid = btn.dataset.exCancel;
        const base = (location.protocol === 'https:' || location.protocol === 'http:') ? location.origin : 'https://sector-zero-game.onrender.com';
        const token = (window.GameAuth && GameAuth.getToken) ? GameAuth.getToken() : '';
        try {
          const r = await fetch(base + '/api/exchange/cancel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, listingId: lid })
          });
          const d = await r.json();
          if (!r.ok || !d.ok) return alert(d.message || '撤单失败');
          const save = GameStorage.get();
          const it = d.item;
          if (it) {
            if (it.attSlot && it.attId) {
              GameStorage.addAttachment(it.attSlot, it.attId);
            } else if (it.gearType === 'ammo' && it.gearId) {
              GameStorage.addAmmoToStash(it.gearId, it.ammoCount || 60, { equip: false });
            } else if (it.gearType === 'supply' && it.gearId) {
              if (!save.supplies) save.supplies = {};
              save.supplies[it.gearId] = (save.supplies[it.gearId] || 0) + 1;
            } else {
              if (it.gearType === 'weapon' && it.gearId && !save.ownedWeapons.includes(it.gearId)) save.ownedWeapons.push(it.gearId);
              if (it.gearType === 'helmet' && it.gearId && !save.ownedHelmets.includes(it.gearId)) save.ownedHelmets.push(it.gearId);
              if (it.gearType === 'armor' && it.gearId && !save.ownedArmors.includes(it.gearId)) save.ownedArmors.push(it.gearId);
              if (it.gearType === 'backpack' && it.gearId && !save.ownedBackpacks.includes(it.gearId)) save.ownedBackpacks.push(it.gearId);
              if (!GameStorage.addItemToStash(it, false)) {
                GameStorage.addMail({
                  title: `📦 交易行撤单退回：${it.name}`,
                  body: `由于仓库已满，您撤单的【${it.name}】已退回至邮箱！`,
                  item: it,
                  from: '断层交易行'
                });
              }
            }
          }
          GameStorage.save();
          GameAudio.uiClick();
          refreshLobby();
          await fetchExchangeData();
          if (it) alert(`✅ 已撤单退回：${it.name}`);
        } catch {
          alert('撤单请求失败，请稍后重试。');
        }
      };
    });
  }

  function renderExchangeSellSelect() {
    const sel = document.getElementById('ex-sell-select');
    if (!sel) return;
    const tradables = getSellableList();
    if (!tradables.length) {
      patchHTML(sel, `<option value="">-- 多人仓库与闲置配件库暂无可售物品（身上装备请先卸下入仓） --</option>`);
    } else {
      patchHTML(sel, tradables.map(t => {
        let key = '';
        if (t.kind === 'stash') key = `stash|${t.idx}|${t.exId}`;
        else if (t.kind === 'custom_stash') key = `custom_stash|${t.idx}|${t.exId}`;
        else if (t.kind === 'ammo') key = `ammo|${t.ammoId}|${t.exId}`;
        else if (t.kind === 'supply') key = `supply|${t.supId}|${t.exId}`;
        return `<option value="${key}">${t.label}</option>`;
      }).join(''));
    }
    updateExchangeSellPreview();
  }

  function updateExchangeSellPreview() {
    const sel = document.getElementById('ex-sell-select');
    const guide = document.getElementById('ex-sell-price-guide');
    const inp = document.getElementById('ex-sell-price-input');
    const feeEl = document.getElementById('ex-sell-fee-preview');
    if (!sel || !guide || !inp) return;
    const val = sel.value;
    if (!val) {
      guide.textContent = '身上穿戴或手上的装备不可直接卖！请先在「🎒 整备仓库」点「📥 卸下入仓」后再来交易行上架。';
      if (feeEl) feeEl.textContent = '';
      return;
    }
    const [kind, ref, exId] = val.split('|');
    let exItem = cachedExchangeItems.find(x => x.id === exId);
    if (!exItem && kind === 'custom_stash') {
      const s = GameStorage.get();
      const it = s.stash && s.stash[parseInt(ref, 10)];
      if (!it) return;
      const baseV = Math.max(200, Math.round(it.value || 1000));
      exItem = { id: exId, name: it.name, currentPrice: baseV, minPrice: Math.round(baseV * 0.8), maxPrice: Math.round(baseV * 1.25) };
    }
    if (!exItem) return;
    guide.innerHTML = `当前实时均价：<b style="color:#ffd038;">✦${exItem.currentPrice.toLocaleString()}</b><br>允许定价区间：<b style="color:var(--cyan);">✦${exItem.minPrice.toLocaleString()} ~ ✦${exItem.maxPrice.toLocaleString()}</b>（80% ~ 125%）`;
    if (document.activeElement !== inp && (!inp.value || Number(inp.value) < exItem.minPrice || Number(inp.value) > exItem.maxPrice)) {
      inp.value = exItem.currentPrice;
    }
    const ask = Math.round(Number(inp.value) || 0);
    const fee = Math.round(ask * EXCHANGE_COMM);
    const net = Math.max(0, ask - fee);
    if (feeEl) {
      const valid = ask >= exItem.minPrice && ask <= exItem.maxPrice;
      feeEl.style.color = valid ? 'var(--amber)' : 'var(--red)';
      feeEl.textContent = valid
        ? `交易行佣金 (8%)：✦${fee.toLocaleString()} · 有人买走后邮箱实收：✦${net.toLocaleString()}`
        : `⚠️ 售价必须在 ✦${exItem.minPrice.toLocaleString()} ~ ✦${exItem.maxPrice.toLocaleString()} 之间！`;
    }
  }

  async function handleExchangeSellSubmit() {
    const sel = document.getElementById('ex-sell-select');
    const inp = document.getElementById('ex-sell-price-input');
    if (!sel || !sel.value) return alert('请先选择一件仓库物品或闲置配件！');
    const [kind, ref, exId] = sel.value.split('|');
    if (kind === 'custom_stash') {
      const save = GameStorage.get();
      const idx = parseInt(ref, 10);
      const it = save.stash && save.stash[idx];
      if (!it) return alert('该物品已不在仓库中！');
      const baseV = Math.max(200, Math.round(it.value || 1000));
      const minP = Math.round(baseV * 0.8), maxP = Math.round(baseV * 1.25);
      const askPrice = Math.round(Number(inp.value) || baseV);
      if (askPrice < minP || askPrice > maxP) return alert(`定价超出保护区间！允许范围：✦${minP.toLocaleString()} ~ ✦${maxP.toLocaleString()}`);
      const removed = save.stash.splice(idx, 1)[0];
      stripPartsBeforeSale(removed);
      pruneOwnedIfGone(save, removed);
      const fee = Math.round(askPrice * EXCHANGE_COMM);
      const net = Math.max(100, askPrice - fee);
      GameStorage.addMail({
        title: `📤 交易行直售成交：${removed.name}`,
        body: `您在交易行出售的【${removed.name}】已由系统做市商即时撮合成交！成交价 ✦${askPrice.toLocaleString()}，扣除 8% 佣金（✦${fee.toLocaleString()}），实收 ✦${net.toLocaleString()} 断层币！`,
        credits: net,
        from: '断层交易行'
      });
      GameStorage.save();
      if (GameStorage.recordMissionProgress) GameStorage.recordMissionProgress({ trades: 1 });
      GameAudio.lootReveal('gold');
      refreshLobby();
      renderExchangeSellSelect();
      alert(`✅ 出售成功！【${removed.name}】已在交易行即时成交，扣除 8% 佣金后实收 ✦${net.toLocaleString()} 断层币已发往「📮 邮箱」！`);
      return;
    }
    const exItem = cachedExchangeItems.find(x => x.id === exId);
    if (!exItem) return;
    const askPrice = Math.round(Number(inp.value) || 0);
    if (askPrice < exItem.minPrice || askPrice > exItem.maxPrice) {
      return alert(`定价超出保护区间！允许范围：✦${exItem.minPrice.toLocaleString()} ~ ✦${exItem.maxPrice.toLocaleString()}`);
    }
    const save = GameStorage.get();
    const token = (window.GameAuth && GameAuth.getToken) ? GameAuth.getToken() : '';
    const durEl = document.getElementById('ex-sell-duration');
    const durationHours = durEl ? (Number(durEl.value) || 24) : 24;

    try {
      if (!token) return alert('请先登录账号再上架。');
      const d = await GameAuth.mutateCloudSave('/api/exchange/list', { itemId: exId, price: askPrice, durationHours });
      if (!d.ok) return alert(d.message || '挂单失败');

      // Permanently remove sold/listed item so it NEVER returns to stash or hand!
      if (kind === 'stash') {
        const idx = parseInt(ref, 10);
        const removed = save.stash.splice(idx, 1)[0];
        stripPartsBeforeSale(removed);
        pruneOwnedIfGone(save, removed);
      } else if (kind === 'ammo') {
        const pack = (GameData.AMMO_TIERS && GameData.AMMO_TIERS[ref] && GameData.AMMO_TIERS[ref].packSize) || 60;
        save.ammoStock[ref] = Math.max(0, (save.ammoStock[ref] || 0) - pack);
      } else if (kind === 'supply') {
        save.supplies[ref] = Math.max(0, (save.supplies[ref] || 0) - 1);
      }

      GameStorage.save();
      if (GameStorage.recordMissionProgress) GameStorage.recordMissionProgress({ trades: 1 });
      GameAudio.uiClick();
      refreshLobby();
      await fetchExchangeData();
      alert(`📤 挂单成功！【${exItem.name}】已按 ✦${askPrice.toLocaleString()} 挂上全服交易行（上架时长 ${durationHours} 小时）！\n未成交到期后将自动退回「📮 邮箱」；成交后扣除 8% 佣金（✦${d.fee.toLocaleString()}），实收 ✦${d.net.toLocaleString()} 发至邮箱！`);
    } catch {
      alert('无法连接交易行服务器，请稍后再试。');
    }
  }

  async function handleBatchListExchange() {
    const tradables = getSellableList();
    if (!tradables.length) return alert('多人仓库与闲置配件库中暂无可一键上架的物品！');
    if (!(await showUiConfirm(`确定要将全部 ${tradables.length} 件仓库物品与闲置配件按当前实时均价一键上架交易行吗？\n上架后将永久移出仓库，等待买家购买成交后回款至邮箱！`, { title: '一键上架交易行', confirmText: '确认全部上架' }))) return;

    const save = GameStorage.get();
    const token = (window.GameAuth && GameAuth.getToken) ? GameAuth.getToken() : '';
    const durEl = document.getElementById('ex-sell-duration');
    const durationHours = durEl ? (Number(durEl.value) || 24) : 24;
    let listed = 0;

    // Process from back to front for stash indices
    for (let i = tradables.length - 1; i >= 0; i--) {
      const t = tradables[i];
      if (t.kind === 'custom_stash') {
        const removed = save.stash.splice(t.idx, 1)[0];
        stripPartsBeforeSale(removed);
        pruneOwnedIfGone(save, removed);
        const askP = Math.max(200, Math.round(removed.value || 1000));
        const fee = Math.round(askP * EXCHANGE_COMM);
        const net = Math.max(100, askP - fee);
        GameStorage.addMail({
          title: `📤 交易行直售成交：${removed.name}`,
          body: `您在交易行一键出售的【${removed.name}】已由系统做市商即时撮合成交！实收 ✦${net.toLocaleString()} 断层币！`,
          credits: net,
          from: '断层交易行'
        });
        listed++;
        continue;
      }
      const exItem = cachedExchangeItems.find(x => x.id === t.exId);
      if (!exItem) continue;
      try {
        if (!token) break; // 游客不能上架给别人买
        const d = await GameAuth.mutateCloudSave('/api/exchange/list', { itemId: t.exId, price: exItem.currentPrice, durationHours });
        if (d.ok) {
          if (t.kind === 'stash') {
            const removed = save.stash.splice(t.idx, 1)[0];
            stripPartsBeforeSale(removed);
            pruneOwnedIfGone(save, removed);
          } else if (t.kind === 'ammo') {
            const pack = (GameData.AMMO_TIERS && GameData.AMMO_TIERS[t.ammoId] && GameData.AMMO_TIERS[t.ammoId].packSize) || 60;
            save.ammoStock[t.ammoId] = Math.max(0, (save.ammoStock[t.ammoId] || 0) - pack);
          } else if (t.kind === 'supply') {
            save.supplies[t.supId] = Math.max(0, (save.supplies[t.supId] || 0) - 1);
          }
          listed++;
        }
      } catch { }
    }
    GameStorage.save();
    if (listed > 0 && GameStorage.recordMissionProgress) GameStorage.recordMissionProgress({ trades: listed });
    GameAudio.lootReveal('gold');
    refreshLobby();
    await fetchExchangeData();
    alert(`⚡ 一键上架完成！共将 ${listed} 件物品/配件挂上交易行，等待买家购买成交后回款自动发往「📮 邮箱」！`);
  }

  async function handleRecycleAllToBlackMarket(boxes = ['stash', 'soloStash']) {
    const save = GameStorage.get();
    const sellable = boxes.flatMap(k => (save[k] || []).filter(it => it && !it.bound));
    const where = boxes.map(k => `${k === 'stash' ? '多人仓' : '单人仓'} ${(save[k] || []).filter(it => it && !it.bound).length} 件`).join('、');
    if (!sellable.length) return alert('仓库里没有可以卖给黑市的物品。');
    const partsValue = it => it.gearType !== 'weapon' ? 0 : GameData.MOD_SLOTS.reduce((n, sl) => {
      const key = sl + ':' + (it.mods || {})[sl], att = GameData.getAttachment(sl, (it.mods || {})[sl]);
      return n + (att && !(save.boundParts[key] > 0) ? Math.round(att.price * 0.65) : 0);
    }, 0);
    const rawTotal = sellable.reduce((sum, it) => sum + (it.value || 0) + partsValue(it), 0);
    const recycleVal = Math.round(rawTotal * 0.75);
    if (!(await showUiConfirm(`♻️ 一键回收至黑市：\n将回收${where}（身上穿戴的装备不受影响），黑市按 75% 回收价结算 ✦${recycleVal.toLocaleString()} 断层币发往邮箱。\n确定回收吗？`, { title: '一键回收至黑市', confirmText: '确认全部回收', danger: true }))) return;
    for (const k of boxes) save[k] = (save[k] || []).filter(it => it && it.bound);
    const removedItems = sellable;
    removedItems.forEach(it => pruneOwnedIfGone(save, it));
    GameStorage.addMail({
      title: `♻️ 黑市一键回收结算（${removedItems.length} 件）`,
      body: `您一键回收了 ${where}闲置装备与物资至黑市，回收款 ✦${recycleVal.toLocaleString()} 断层币已到账，请查收！`,
      credits: recycleVal,
      from: '黑市回收商'
    });
    GameStorage.save();
    GameAudio.lootReveal('gold');
    refreshLobby();
    renderExchangeSellSelect();
    alert(`♻️ 回收成功！${removedItems.length} 件物品已永久回收至黑市，✦${recycleVal.toLocaleString()} 断层币已发至右上角「📮 邮箱」！`);
  }

  function renderThrowableSkinsPanel() {
    const grid = document.getElementById('workshop-throwskins-panel');
    if (!grid || !GameData.THROWABLE_SKINS) return;
    const save = GameStorage.get();
    if (!Array.isArray(save.ownedThrowableSkins)) save.ownedThrowableSkins = ['throw_default', 'flash_default', 'smoke_default'];
    if (!save.equippedThrowableSkins) save.equippedThrowableSkins = { frag: save.equippedThrowableSkin || 'throw_default', flash: 'flash_default', smoke: 'smoke_default' };
    const gType = window.__currentThrowSkinType || 'frag';
    window.__currentThrowSkinType = gType;
    const defMap = { frag: 'throw_default', flash: 'flash_default', smoke: 'smoke_default' };
    const curId = save.equippedThrowableSkins[gType] || defMap[gType];
    const icons = { frag: '💣', flash: '⚡', smoke: '☁️' };

    const tabBar = `
      <div style="grid-column:1 / -1;display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
        <button class="subtab-btn ${gType === 'frag' ? 'active' : ''}" data-th-type="frag">💣 高爆手雷皮肤</button>
        <button class="subtab-btn ${gType === 'flash' ? 'active' : ''}" data-th-type="flash">⚡ 致盲闪光弹皮肤</button>
        <button class="subtab-btn ${gType === 'smoke' ? 'active' : ''}" data-th-type="smoke">☁️ 战术烟雾弹皮肤</button>
      </div>`;

    const list = Object.values(GameData.THROWABLE_SKINS).filter(sk => (sk.gadgetType || 'frag') === gType);
    grid.innerHTML = tabBar + list.map(sk => {
      const owned = save.ownedThrowableSkins.includes(sk.id) || sk.diamondPrice === 0;
      const isEq = curId === sk.id;
      const tInfo = GameData.SKIN_TIERS[sk.tier] || GameData.SKIN_TIERS.green;
      return `
        <div class="skin-card ${tInfo.css} ${isEq ? 'equipped' : ''}">
          <span class="skin-tier-badge" style="color:${tInfo.color};background:${tInfo.color}22;border:1px solid ${tInfo.color}66;">${tInfo.name}</span>
          <div class="skin-swatch" style="background:${sk.swatch}"></div>
          <div style="font-weight:800;font-size:13px;">${icons[gType] || '💣'} ${sk.name}</div>
          <div style="font-size:11px;color:var(--muted);">${sk.desc}</div>
          <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;">
            <span style="color:#ff5ca8;font-size:12px;font-weight:800;">${owned ? (isEq ? '使用中' : '已拥有') : '💎 ' + sk.diamondPrice}</span>
            <button class="btn-buy ${isEq ? 'owned' : ''}" data-th-skin="${sk.id}">${isEq ? '已装备' : (owned ? '装备' : '购买')}</button>
          </div>
        </div>`;
    }).join('');

    grid.querySelectorAll('button[data-th-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        window.__currentThrowSkinType = btn.dataset.thType;
        renderThrowableSkinsPanel();
        updateSkinPreviewModel();
      });
    });

    grid.querySelectorAll('button[data-th-skin]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.thSkin;
        const sk = GameData.THROWABLE_SKINS[id];
        if (!sk) return;
        const s = GameStorage.get();
        if (!Array.isArray(s.ownedThrowableSkins)) s.ownedThrowableSkins = ['throw_default', 'flash_default', 'smoke_default'];
        if (!s.equippedThrowableSkins) s.equippedThrowableSkins = { frag: 'throw_default', flash: 'flash_default', smoke: 'smoke_default' };
        if (!s.ownedThrowableSkins.includes(id) && sk.diamondPrice > 0) {
          if ((s.diamonds || 0) < sk.diamondPrice) return alert(`蚀晶不足！需要 💎 ${sk.diamondPrice}`);
          s.diamonds -= sk.diamondPrice;
          s.ownedThrowableSkins.push(id);
        }
        const t = sk.gadgetType || 'frag';
        s.equippedThrowableSkins[t] = id;
        if (t === 'frag') s.equippedThrowableSkin = id;
        GameStorage.save();
        GameAudio.lootReveal('gold');
        renderThrowableSkinsPanel();
        updateSkinPreviewModel();
        refreshLobby();
      });
    });
  }

  function renderSkinsGrid() {
    const save = GameStorage.get();
    const equippedSkin = save.weaponSkins[skinWeaponId] || 'default';
    const grid = document.getElementById('skins-grid');

    const skinsList = Object.values(GameData.SKINS).filter(sk =>
      !sk.retired && (skinTierFilter === 'all' || sk.tier === skinTierFilter)
    );

    grid.innerHTML = skinsList.map(sk => {
      const owned = save.ownedSkins.includes(sk.id);
      const isEq = equippedSkin === sk.id;
      const tInfo = GameData.SKIN_TIERS[sk.tier] || GameData.SKIN_TIERS.green;
      return `
        <div class="skin-card ${tInfo.css} ${isEq ? 'equipped' : ''}" data-skin-id="${sk.id}">
          <span class="skin-tier-badge" style="color:${tInfo.color};background:${tInfo.color}22;border:1px solid ${tInfo.color}66;">${tInfo.name}</span>
          <div class="skin-swatch" style="background:${sk.swatch}"></div>
          <div style="font-weight:800;font-size:13.5px;">${sk.name}</div>
          <div style="font-size:11px;color:var(--muted);">${sk.desc}</div>
          <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;">
            <span style="color:#ff5ca8;font-size:12px;font-weight:800;">
              ${owned ? (isEq ? '已装备' : '已解锁') : '💎 ' + sk.diamondPrice}
            </span>
            <button class="btn-buy ${isEq ? 'owned' : ''}" data-skin-action="${sk.id}">
              ${isEq ? '使用中' : (owned ? '装备' : '购买')}
            </button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('button[data-skin-action]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const sid = btn.dataset.skinAction;
        const sk = GameData.SKINS[sid];
        if (!save.ownedSkins.includes(sid)) {
          if ((save.diamonds || 0) < sk.diamondPrice) return alert('💎 蚀晶点券不足！请先去「💳 充值与手册」免费领取点券。');
          save.diamonds -= sk.diamondPrice;
          save.ownedSkins.push(sid);
          GameAudio.lootReveal('gold');
        } else {
          GameAudio.uiClick();
        }
        save.weaponSkins[skinWeaponId] = sid;
        GameStorage.save();
        updateSkinPreviewModel();
        refreshLobby();
      });
    });
  }

  // ==================== TARKOV 2D GRID INVENTORY ====================
  function findFreeSlot(grid, w, h, item = null) {
    if (!grid || grid.cols <= 0 || grid.rows <= 0) return null;
    const isRig = Array.isArray(grid.pockets) && grid.pockets.length > 0;
    if (isRig && item && GameData.canItemGoInRig && !GameData.canItemGoInRig(item)) return null;
    let pSegs = null;
    if (isRig) {
      let cx = 0;
      pSegs = grid.pockets.map(p => {
        const seg = { startCol: cx, endCol: cx + p.cols, rows: p.rows };
        cx += p.cols;
        return seg;
      });
    }
    const occ = Array.from({ length: grid.rows }, () => Array(grid.cols).fill(false));
    (grid.items || []).forEach(it => {
      if (!it) return;
      const iw = Math.max(1, it.w || 1), ih = Math.max(1, it.h || 1);
      for (let dy = 0; dy < ih; dy++) {
        for (let dx = 0; dx < iw; dx++) {
          if ((it.gy || 0) + dy < grid.rows && (it.gx || 0) + dx < grid.cols) {
            occ[(it.gy || 0) + dy][(it.gx || 0) + dx] = true;
          }
        }
      }
    });
    const bw = Math.max(1, w || 1), bh = Math.max(1, h || 1);
    const dims = bw !== bh ? [[bw, bh, false], [bh, bw, true]] : [[bw, bh, false]];
    for (const [tw, th, flipped] of dims) {
      for (let r = 0; r <= grid.rows - th; r++) {
        for (let c = 0; c <= grid.cols - tw; c++) {
          if (pSegs && !pSegs.some(p => c >= p.startCol && c + tw <= p.endCol && r + th <= p.rows)) continue;
          let ok = true;
          for (let dy = 0; dy < th && ok; dy++) {
            for (let dx = 0; dx < tw; dx++) {
              if (occ[r + dy][c + dx]) { ok = false; break; }
            }
          }
          if (ok) return { gx: c, gy: r, w: tw, h: th, rotated: item ? (flipped ? !item.rotated : !!item.rotated) : flipped };
        }
      }
    }
    return null;
  }

  // ============ 戰利品／裝備方格化與統一 Pointer 拖曳（單一狀態機，零複製零丟不掉） ============
  const RAID_GEAR_SLOTS = ['helmet', 'armor', 'rig', 'weapon', 'backpack', 'magazine', 'knife'];
  const RAID_SLOT_FIELD = { helmet: 'helmetId', armor: 'armorId', rig: 'rigId', weapon: 'weaponId', backpack: 'backpackId' };
  let dropBannerTimer = null;

  function getGearKind(it) {
    if (!it || typeof it !== 'object') return '';
    const raw = String(it.gearType || it.type || '').toLowerCase();
    if (RAID_GEAR_SLOTS.includes(raw)) return raw;
    const id = String(it.gearId || it.unlockWeaponId || it.unlockArmorId || it.id || '').replace(/^gear_/, '');
    if (GameData.HELMETS && GameData.HELMETS[id]) return 'helmet';
    if (GameData.ARMORS && GameData.ARMORS[id]) return 'armor';
    if (GameData.TACTICAL_RIGS && GameData.TACTICAL_RIGS[id]) return 'rig';
    if (GameData.BACKPACKS && GameData.BACKPACKS[id]) return 'backpack';
    if (GameData.MAGAZINES && GameData.MAGAZINES[id]) return 'magazine';
    if (it.gearType === 'attachment' || it.attSlot || (id && typeof GameData.findAttachmentSlot === 'function' && GameData.findAttachmentSlot(id))) return 'attachment';
    if (id && GameData.WEAPONS && GameData.WEAPONS[id]) return 'weapon';
    if (GameData.AMMO_TIERS && GameData.AMMO_TIERS[id]) return 'ammo';
    if (raw === 'ammo' || (Number(it.ammoCount) || 0) > 0) return 'ammo';
    if (/刀|knife/i.test(String(it.name || ''))) return 'knife';
    return '';
  }

  function showDropBanner(msg) {
    const el = document.getElementById('loot-drop-banner');
    if (!el) { showToast(msg); return; }
    el.textContent = msg;
    el.classList.remove('hidden');
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(dropBannerTimer);
    dropBannerTimer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.classList.add('hidden'), 200);
    }, 2800);
  }

  function raidGridRef(type) {
    if (type === 'rig') return curRigGrid;
    if (type === 'bag') return curBag;
    if (type === 'safe') return curSafe;
    if (type === 'crate' && curCrate) return curCrate;
    return null;
  }
  function raidGridItems(type) {
    const g = raidGridRef(type);
    return g ? g.items : [];
  }
  function raidGridCanAccept(type, item) {
    const g = raidGridRef(type);
    if (!g) return false;
    return !!findFreeSlot(g, Math.max(1, item.w || 1), Math.max(1, item.h || 1));
  }

  function unequipRaidSlotToBag(slotType, dropToGround = false) {
    if (window.GameEngine && typeof GameEngine.unequipRaidGear === 'function') {
      const ok = GameEngine.unequipRaidGear(slotType, dropToGround);
      if (ok !== false) {
        selectedRaidRef = null;
        renderRaidGrids();
      }
      return ok;
    }
    return false;
  }

  function previewEquipOverflow(slotType) {
    if (!window.GameEngine || !GameEngine.getRaidLoadout || !curBag) return false;
    const field = RAID_SLOT_FIELD[slotType];
    if (!field) return false;
    const oldId = GameEngine.getRaidLoadout()[field];
    if (!oldId) return false;
    const sz = (window.GameStorage && GameStorage.getItemGridSize)
      ? GameStorage.getItemGridSize(slotType, oldId) : { w: 2, h: 2 };
    return !findFreeSlot(curBag, Math.max(1, sz.w || 1), Math.max(1, sz.h || 1));
  }

  // 構建單個方格裝備槽 HTML（塔科夫／三角洲／暗區風格：頂部類型標頭＋等級角標＋視覺縮圖＋底部屬性與耐久條）
  function buildTacticalEquipTileHtml({ slotType, label, iconId, cfg, fakeItem, lvText, footText, barPct, tierColor, cmpHtml = '', isSelected = false, isBotLoot = false, thumbKey = '' }) {
    const equipped = !!cfg;
    const cls = `tactical-eq-tile ${equipped ? (isBotLoot ? 'equipped lootable' : 'equipped') : 'missing'} ${isSelected ? 'selected' : ''}`;
    const artHtml = equipped && fakeItem
      ? buildItemThumbHtml(fakeItem, 2, 2, thumbKey)
      : uiIcon(iconId, 'tactical-eq-empty-ico');
    const styleVar = equipped && tierColor ? `style="--tile-tier:${tierColor};"` : '';
    return `
      <div class="${cls}" data-pd-slot="${slotType}" data-pd-id="${cfg ? cfg.id : ''}" ${styleVar}>
        <div class="tactical-eq-head">
          <span class="tactical-eq-type">${uiIcon(iconId)}<span>${label}</span></span>
          ${cmpHtml || `<span class="tactical-eq-lv">${lvText}</span>`}
        </div>
        <div class="tactical-eq-art">${artHtml}</div>
        <div class="tactical-eq-foot">
          <span class="tactical-eq-name" title="${equipped ? cfg.name || '' : ''}">${equipped ? cfg.name || '' : '未装备'}</span>
          <span>${footText}</span>
        </div>
        ${equipped && barPct > 0 ? `<div class="tactical-eq-bar"><i style="width:${Math.max(0, Math.min(100, barPct))}%"></i></div>` : ''}
      </div>`;
  }

  function renderMiniPaperDoll(containerEl, loadout, isBotLoot = false) {
    if (!containerEl) return;
    if (!loadout) {
      containerEl.classList.add('hidden');
      containerEl.innerHTML = '';
      return;
    }
    containerEl.classList.remove('hidden');
    const h = loadout.helmetId ? GameData.HELMETS[loadout.helmetId] : null;
    const a = loadout.armorId ? GameData.ARMORS[loadout.armorId] : null;
    const r = (loadout.rigId && GameData.TACTICAL_RIGS) ? GameData.TACTICAL_RIGS[loadout.rigId] : null;
    const w = loadout.weaponId ? GameData.WEAPONS[loadout.weaponId] : null;
    const b = loadout.backpackId ? GameData.BACKPACKS[loadout.backpackId] : null;
    const m = (loadout.magId && GameData.MAGAZINES) ? GameData.MAGAZINES[loadout.magId] : null;

    const thumbItemMap = {};
    const makePreviewObj = (type, cfg) => {
      if (!cfg) return null;
      const sz = GameStorage.getItemGridSize ? GameStorage.getItemGridSize(type, cfg.id) : { w: 2, h: 2 };
      const obj = {
        id: 'gear_' + cfg.id,
        gearType: type,
        gearId: cfg.id,
        name: cfg.name,
        w: sz.w,
        h: sz.h,
        lv: cfg.lv,
        value: cfg.price || 3000
      };
      if (type === 'weapon') {
        obj.skinId = loadout.weaponSkinId || 'default';
        obj.mods = loadout.weaponMods || {};
      }
      return obj;
    };

    const selfL = isBotLoot && window.GameEngine && GameEngine.getRaidLoadout ? (GameEngine.getRaidLoadout() || {}) : {};
    const slotScore = (st, id) => {
      if (!id) return -1;
      if (st === 'helmet' && GameData.HELMETS[id]) return (GameData.HELMETS[id].lv || 1) * 100000 + (GameData.HELMETS[id].price || 0);
      if (st === 'armor' && GameData.ARMORS[id]) return (GameData.ARMORS[id].lv || 1) * 100000 + (GameData.ARMORS[id].price || 0);
      if (st === 'backpack' && GameData.BACKPACKS[id]) { const bk = GameData.BACKPACKS[id]; return (bk.cols * bk.rows) * 100000 + (bk.price || 0); }
      if (st === 'weapon' && GameData.WEAPONS[id]) { const wp = GameData.WEAPONS[id]; return (wp.price || 0) + (wp.damage || 0) * (wp.rpm || 600) * 0.1; }
      return -1;
    };
    const cmpTag = (st, hisObj) => {
      if (!isBotLoot || !hisObj) return '';
      const myId = st === 'helmet' ? selfL.helmetId : (st === 'armor' ? selfL.armorId : (st === 'backpack' ? selfL.backpackId : selfL.weaponId));
      const mySc = slotScore(st, myId);
      const hisSc = slotScore(st, hisObj.id);
      if (!myId || hisSc > mySc) return `<span class="tactical-eq-cmp" style="color:#18ffa8;">↑ 换上</span>`;
      return `<span class="tactical-eq-cmp" style="color:#ffd038;">↓ 入包</span>`;
    };

    const hItem = makePreviewObj('helmet', h);
    const aItem = makePreviewObj('armor', a);
    const rItem = makePreviewObj('rig', r);
    const wItem = makePreviewObj('weapon', w);
    const bItem = makePreviewObj('backpack', b);
    const mItem = makePreviewObj('magazine', m);
    const prefix = isBotLoot ? 'bot_' : 'self_';
    if (hItem) thumbItemMap[prefix + 'helmet'] = hItem;
    if (aItem) thumbItemMap[prefix + 'armor'] = aItem;
    if (rItem) thumbItemMap[prefix + 'rig'] = rItem;
    if (wItem) thumbItemMap[prefix + 'weapon'] = wItem;
    if (bItem) thumbItemMap[prefix + 'backpack'] = bItem;
    if (mItem) thumbItemMap[prefix + 'magazine'] = mItem;

    const tierCol = (it, cfg) => cfg ? resolveItemRarity(it || { gearId: cfg.id, lv: cfg.lv, value: cfg.price }).color : '';
    const isSel = st => !isBotLoot && selectedRaidRef && selectedRaidRef.source === 'raid-equip' && selectedRaidRef.slotType === st;

    if (isBotLoot) {
      containerEl.innerHTML = `
        <div class="bot-loot-grid">
          ${buildTacticalEquipTileHtml({ slotType: 'helmet', label: '头盔', iconId: 'ico-helmet', cfg: h, fakeItem: hItem, lvText: h ? 'L' + h.lv : '—', footText: h ? '+' + h.shield : '—', barPct: h ? 100 : 0, tierColor: tierCol(hItem, h), cmpHtml: cmpTag('helmet', h), isBotLoot: true, thumbKey: prefix + 'helmet' })}
          ${buildTacticalEquipTileHtml({ slotType: 'armor', label: '装甲', iconId: 'ico-armor', cfg: a, fakeItem: aItem, lvText: a ? 'L' + a.lv : '—', footText: a ? '+' + a.shield : '—', barPct: a ? 100 : 0, tierColor: tierCol(aItem, a), cmpHtml: cmpTag('armor', a), isBotLoot: true, thumbKey: prefix + 'armor' })}
          ${buildTacticalEquipTileHtml({ slotType: 'weapon', label: '主武', iconId: 'ico-gun', cfg: w, fakeItem: wItem, lvText: w ? String(w.id).toUpperCase() : '—', footText: w ? `${w.damage}/${w.rpm}` : '—', barPct: w ? 100 : 0, tierColor: tierCol(wItem, w), cmpHtml: cmpTag('weapon', w), isBotLoot: true, thumbKey: prefix + 'weapon' })}
          ${buildTacticalEquipTileHtml({ slotType: 'backpack', label: '背包', iconId: 'ico-bag', cfg: b, fakeItem: bItem, lvText: b ? `${b.cols}×${b.rows}` : '—', footText: b ? `${b.cols * b.rows}格` : '—', barPct: b ? 100 : 0, tierColor: tierCol(bItem, b), cmpHtml: cmpTag('backpack', b), isBotLoot: true, thumbKey: prefix + 'backpack' })}
        </div>`;
    } else {
      const opId = loadout.operatorId || GameStorage.get().equippedOperator || 'phantom';
      const opObj = (GameData.OPERATORS && GameData.OPERATORS[opId]) || { name: '行者' };
      const hp = Math.max(0, Number(loadout.hp) || 100);
      const maxHp = Math.max(1, Number(loadout.maxHp) || 100);
      const arm = Math.max(0, Number(loadout.armor) || 0);
      const maxArm = Math.max(1, Number(loadout.maxArmor) || 50);
      const hpPct = Math.round((hp / maxHp) * 100);
      const armPct = Math.round((arm / maxArm) * 100);
      let mods = loadout.weaponMods || {};
      if (loadout.weaponId && mods[loadout.weaponId] && !mods.optic && !mods.muzzle) mods = mods[loadout.weaponId] || {};
      const modCount = (GameData.MOD_SLOTS || []).filter(s => mods[s] && mods[s] !== 'none').length;

      containerEl.innerHTML = `
        <div class="raid-tactical-rig-panel">
          <div class="raid-eq-col">
            ${buildTacticalEquipTileHtml({ slotType: 'helmet', label: '头盔', iconId: 'ico-helmet', cfg: h, fakeItem: hItem, lvText: h ? 'L' + h.lv : '—', footText: h ? `+${h.shield}` : '0', barPct: h ? Math.min(100, armPct || 100) : 0, tierColor: tierCol(hItem, h), isSelected: isSel('helmet'), thumbKey: prefix + 'helmet' })}
            ${buildTacticalEquipTileHtml({ slotType: 'armor', label: '装甲', iconId: 'ico-armor', cfg: a, fakeItem: aItem, lvText: a ? 'L' + a.lv : '—', footText: a ? `+${a.shield}` : '0', barPct: a ? Math.min(100, armPct || 100) : 0, tierColor: tierCol(aItem, a), isSelected: isSel('armor'), thumbKey: prefix + 'armor' })}
            ${buildTacticalEquipTileHtml({ slotType: 'rig', label: '胸挂', iconId: 'ico-rig', cfg: r, fakeItem: rItem, lvText: r ? `${r.cols}×${r.rows}` : '—', footText: r ? `${r.cols * r.rows}格` : '0格', barPct: r ? 100 : 0, tierColor: tierCol(rItem, r), isSelected: isSel('rig'), thumbKey: prefix + 'rig' })}
          </div>
          <div class="raid-hero-viewport" id="inv-self-hero-stage" title="按住拖动 360° 旋转 · 双击复位">
            <div class="raid-hero-top-hud">
              <div class="raid-hero-name-row">
                <span>${opObj.name}</span>
                <span style="font-family:'JetBrains Mono',monospace;font-size:10px;color:#2cf4ff;">HP ${hp} · SH ${arm}</span>
              </div>
              <div class="raid-hero-bars">
                <span class="raid-hero-bar hp"><i style="width:${hpPct}%"></i></span>
                <span class="raid-hero-bar sh"><i style="width:${armPct}%"></i></span>
              </div>
            </div>
            <div id="inv-self-hero-3d" class="raid-hero-3d-host"></div>
            <div class="raid-hero-drag-hint">↔ 拖动 360° 旋转检视</div>
          </div>
          <div class="raid-eq-col">
            ${buildTacticalEquipTileHtml({ slotType: 'weapon', label: '主武', iconId: 'ico-gun', cfg: w, fakeItem: wItem, lvText: w ? String(w.id).toUpperCase() : '—', footText: w ? `🔧${modCount}` : '—', barPct: w ? 100 : 0, tierColor: tierCol(wItem, w), isSelected: isSel('weapon'), thumbKey: prefix + 'weapon' })}
            ${buildTacticalEquipTileHtml({ slotType: 'backpack', label: '背包', iconId: 'ico-bag', cfg: b, fakeItem: bItem, lvText: b ? `${b.cols}×${b.rows}` : '2×2', footText: b ? `${b.cols * b.rows}格` : '4格', barPct: b ? 100 : 0, tierColor: tierCol(bItem, b), isSelected: isSel('backpack'), thumbKey: prefix + 'backpack' })}
            ${buildTacticalEquipTileHtml({ slotType: 'magazine', label: '弹匣', iconId: 'ico-mag', cfg: m, fakeItem: mItem, lvText: m ? 'L' + (m.lv || 1) : '—', footText: m ? `×${Number(m.magMult || 1).toFixed(1)}` : '—', barPct: m ? 100 : 0, tierColor: tierCol(mItem, m), isSelected: isSel('magazine'), thumbKey: prefix + 'magazine' })}
          </div>
        </div>`;

      // 立即掛載玩家本人的實時 3D 模型（含實時穿戴裝備，0 額外 WebGL 上下文，支援 360° 拖動旋轉）
      const heroHost = containerEl.querySelector('#inv-self-hero-3d');
      if (heroHost) mountRaidHero3D(heroHost, loadout);
    }

    if (window.GameModels && GameModels.hydrateItemThumbs) {
      GameModels.hydrateItemThumbs(containerEl, wrap => thumbItemMap[wrap.dataset.thumbKey] || null);
    }

    containerEl.querySelectorAll('.tactical-eq-tile[data-pd-slot]').forEach(slotEl => {
      const st = slotEl.dataset.pdSlot;
      const id = slotEl.dataset.pdId;
      if (!st) return;
      const previewObj = thumbItemMap[prefix + st];

      if (!isBotLoot && id && previewObj) {
        // 統一 Pointer Drag：拖到背包/箱子精準卸下，拖到丟棄區/視窗外直接丟到地面
        attachRigPointerDragSource(slotEl, () => ({
          source: 'raid-equip',
          slotType: st,
          item: { ...previewObj }
        }));
        slotEl.addEventListener('click', () => {
          selectedRaidRef = { source: 'raid-equip', slotType: st, item: previewObj };
          document.querySelectorAll('#inventory-overlay .tactical-eq-tile.selected, #inventory-overlay .zt-grid-item.selected').forEach(n => n.classList.remove('selected'));
          slotEl.classList.add('selected');
          renderRaidItemDetail(selectedRaidRef);
        });
        slotEl.addEventListener('dblclick', () => {
          unequipRaidSlotToBag(st, false);
        });
      } else if (isBotLoot && id) {
        slotEl.addEventListener('click', () => {
          if (slotEl.dataset.looted === '1') return;
          if (!window.GameEngine || !GameEngine.equipRaidGear) return;
          slotEl.dataset.looted = '1';
          const willOverflow = previewEquipOverflow(st);
          if (GameEngine.equipRaidGear(st, id, { forceEquip: false })) {
            if (st === 'helmet') loadout.helmetId = '';
            else if (st === 'armor') loadout.armorId = '';
            else if (st === 'weapon') loadout.weaponId = '';
            else if (st === 'backpack') loadout.backpackId = '';
            if (willOverflow) showDropBanner('⚠️ 背包已满，替换下来的旧装备已被丢到地面！');
            GameAudio.lootReveal('gold');
            renderRaidGrids();
          } else {
            slotEl.dataset.looted = '';
          }
        });
      }
    });
  }

  function renderRaidItemDetail(ref) {
    const det = document.getElementById('inv-item-detail');
    if (!det) return;
    if (!ref || !ref.item) {
      det.innerHTML = `<span style="opacity:0.65;">点击物品查看属性 · 拖入右侧红色丢弃区或点击按钮丢弃</span>`;
      return;
    }
    const it = ref.item;
    const info = buildZeroTextTooltipHtml(it);
    const titleHtml = `<b style="color:${(info && info.color) || '#e6fcff'};">${escHtml(it.name || getCompactCardTag(it))}</b>`;
    const statHtml = info ? info.html : '';

    if (ref.source === 'raid-equip') {
      det.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">${titleHtml}${statHtml}</div>
        <div class="inv-detail-actions">
          <button type="button" class="inv-act-btn" data-raid-act="unequip-bag">卸下入包</button>
          <button type="button" class="inv-act-btn danger" data-raid-act="unequip-drop">丢弃至地面</button>
        </div>`;
      const b1 = det.querySelector('[data-raid-act="unequip-bag"]');
      const b2 = det.querySelector('[data-raid-act="unequip-drop"]');
      if (b1) b1.addEventListener('click', () => unequipRaidSlotToBag(ref.slotType, false));
      if (b2) b2.addEventListener('click', () => unequipRaidSlotToBag(ref.slotType, true));
      return;
    }

    const src = ref.source;
    const g = raidGridRef(src);
    const idx = g ? findRaidItemIdx(g.items, it) : -1;
    if (!g || idx < 0) {
      det.innerHTML = '';
      return;
    }
    const kind = getGearKind(it);
    const isEquipable = (RAID_GEAR_SLOTS.includes(kind) && kind !== 'knife') || kind === 'attachment' || (kind === 'ammo' && !it._rigPreloaded);
    const isUsable = it.usable === 'heal' || it.usable === 'shield';
    const canRot = (it.w || 1) !== (it.h || 1) && src !== 'crate';
    const isOwned = src === 'bag' || src === 'rig' || src === 'safe';

    det.innerHTML = `
      <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">${titleHtml}${statHtml}</div>
      <div class="inv-detail-actions">
        ${isEquipable ? `<button type="button" class="inv-act-btn" data-raid-act="equip">${kind === 'ammo' ? '装填备弹' : '穿戴/装配'}</button>` : ''}
        ${isUsable && isOwned ? `<button type="button" class="inv-act-btn" data-raid-act="use">使用</button>` : ''}
        ${canRot ? `<button type="button" class="inv-act-btn" data-raid-act="rotate">旋转</button>` : ''}
        ${(src === 'bag' || src === 'rig') ? `<button type="button" class="inv-act-btn" data-raid-act="to-safe">存安全箱</button>` : ''}
        ${src === 'safe' ? `<button type="button" class="inv-act-btn" data-raid-act="to-bag">移入背包</button>` : ''}
        ${src === 'crate' ? `<button type="button" class="inv-act-btn" data-raid-act="loot">拾取</button>` : ''}
        ${isOwned ? `<button type="button" class="inv-act-btn danger" data-raid-act="drop">丢弃至地面</button>` : ''}
      </div>`;

    det.querySelectorAll('[data-raid-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.raidAct;
        const curG = raidGridRef(src);
        const curIdx = curG ? findRaidItemIdx(curG.items, it) : -1;
        if (!curG || curIdx < 0) { selectedRaidRef = null; renderRaidGrids(); return; }
        const curIt = curG.items[curIdx];
        if (act === 'drop') {
          curG.items.splice(curIdx, 1);
          if (window.GameEngine && GameEngine.dropItemToWorld) GameEngine.dropItemToWorld(curIt);
          selectedRaidRef = null;
          showDropBanner(`🗑️ 已将【${curIt.name || '物品'}】丢弃到地面`);
          renderRaidGrids();
        } else if (act === 'use') {
          curG.items.splice(curIdx, 1);
          if (curIt.usable === 'heal') GameEngine.healDirect(50);
          else if (curIt.usable === 'shield') GameEngine.shieldDirect(50);
          selectedRaidRef = null;
          renderRaidGrids();
        } else if (act === 'equip') {
          if (kind === 'attachment' || kind === 'magazine' || kind === 'ammo') {
            if (quickUseRaidItem(src, curIdx)) selectedRaidRef = null;
          } else if (window.GameEngine && GameEngine.equipRaidGear) {
            const gearId = String(curIt.gearId || curIt.unlockWeaponId || curIt.id || '').replace(/^gear_/, '');
            const extra = { forceEquip: true, skinId: curIt.skinId, mods: curIt.mods, name: curIt.name, carried: !!curIt.carried, fromRoom: !!curIt.fromRoom, modCarried: curIt.modCarried };
            curG.items.splice(curIdx, 1);
            if (!GameEngine.equipRaidGear(kind, gearId, extra)) {
              curG.items.splice(curIdx, 0, curIt);
            } else {
              selectedRaidRef = null;
              if (GameAudio.lootReveal) GameAudio.lootReveal('gold');
            }
            renderRaidGrids();
          }
        } else if (act === 'rotate') {
          const nw = Math.max(1, curIt.h || 1), nh = Math.max(1, curIt.w || 1);
          const gx = curIt.gx || 0, gy = curIt.gy || 0;
          let ok = gx + nw <= curG.cols && gy + nh <= curG.rows && findOverlappingGridItems(curG.items, gx, gy, nw, nh, curIt).length === 0;
          if (ok && src === 'rig' && Array.isArray(curG.pockets) && curG.pockets.length) {
            let cx = 0;
            const pSegs = curG.pockets.map(p => { const seg = { startCol: cx, endCol: cx + p.cols, rows: p.rows }; cx += p.cols; return seg; });
            ok = pSegs.some(p => gx >= p.startCol && gx + nw <= p.endCol && gy + nh <= p.rows);
          }
          if (ok) {
            curIt.w = nw; curIt.h = nh; curIt.rotated = !curIt.rotated;
            if (GameAudio.uiClick) GameAudio.uiClick();
            renderRaidGrids();
          } else {
            showDropBanner('⚠️ 周围空间不足，无法原地旋转（拖曳时按 R 可自由旋转放置）');
          }
        } else if (act === 'to-safe') {
          const slot = findFreeSlot(curSafe, curIt.w, curIt.h, curIt);
          if (slot) {
            curG.items.splice(curIdx, 1);
            const moved = { ...curIt, gx: slot.gx, gy: slot.gy, w: slot.w || curIt.w, h: slot.h || curIt.h, rotated: slot.rotated ?? !!curIt.rotated };
            curSafe.items.push(moved);
            selectedRaidRef = { source: 'safe', item: moved };
            if (GameAudio.uiClick) GameAudio.uiClick();
            renderRaidGrids();
          } else showDropBanner('🔒 安全箱空间不足');
        } else if (act === 'to-bag') {
          const slot = findFreeSlot(curBag, curIt.w, curIt.h, curIt);
          if (slot) {
            curG.items.splice(curIdx, 1);
            const moved = { ...curIt, gx: slot.gx, gy: slot.gy, w: slot.w || curIt.w, h: slot.h || curIt.h, rotated: slot.rotated ?? !!curIt.rotated };
            curBag.items.push(moved);
            selectedRaidRef = { source: 'bag', item: moved };
            if (GameAudio.uiClick) GameAudio.uiClick();
            renderRaidGrids();
          } else showDropBanner('🎒 背包空间不足');
        } else if (act === 'loot') {
          handleItemClick('crate', curIdx);
        }
      });
    });
  }

  function openRaidInventory(bag, safe, crate, rig = null) {
    cancelActiveSpatialDrag();
    curBag = bag;
    curSafe = safe;
    curCrate = crate;
    curRigGrid = rig || (window.GameEngine && GameEngine.getRaidRigGrid ? GameEngine.getRaidRigGrid() : null);
    selectedRaidRef = null;

    ensureRaidGridUids(curBag, 'rbag_');
    ensureRaidGridUids(curSafe, 'rsaf_');
    ensureRaidGridUids(curRigGrid, 'rrig_');
    if (curCrate) ensureRaidGridUids(curCrate, 'rcrt_');

    document.getElementById('inventory-overlay').classList.remove('hidden');
    const bagSz = document.getElementById('inv-bag-size');
    if (bagSz) bagSz.textContent = `${bag.cols}×${bag.rows}`;
    const cTitle = document.getElementById('inv-container-title');
    if (cTitle) {
      const label = crate ? (crate.isDroppedItem ? '地面物品' : (crate.botLoadout ? '阵亡装备箱' : '物资箱')) : '周边容器';
      cTitle.innerHTML = `${uiIcon('ico-crate')} <span class="zt-sec-label">${label}</span> <b class="zt-cap-num">${crate ? (crate.items || []).length : 0}</b>`;
    }
    const lootAllBtn = document.getElementById('btn-loot-all');
    if (lootAllBtn) lootAllBtn.classList.toggle('hidden', !crate);
    renderRaidItemDetail(null);

    renderRaidGrids();
    startSearchTimer();
  }

  function stopSearchTimer() {
    if (searchTimerId) {
      clearInterval(searchTimerId);
      searchTimerId = null;
    }
  }

  function startSearchTimer() {
    stopSearchTimer();
    if (!curCrate) return;
    // Progressively decrypt/reveal items one by one
    searchTimerId = setInterval(() => {
      if (!curCrate) { stopSearchTimer(); return; }
      const next = curCrate.items.find(it => !it.searched);
      if (!next) { stopSearchTimer(); return; }
      const need = (GameData.RARITIES[next.rarity] || {}).searchTime || 0.5;
      next.searchProgress = (next.searchProgress || 0) + 0.1;
      if (next.searchProgress >= need) {
        next.searched = true;
        GameAudio.lootReveal(next.rarity);
        if (window.GameCombatFX && GameCombatFX.showLootReveal && (next.rarity === 'gold' || next.rarity === 'red')) {
          GameCombatFX.showLootReveal({ name: next.name, rarity: next.rarity, value: next.value });
        }
        renderRaidGrids();
      }
    }, 100);
  }

  function renderGridElement(el, grid, sourceType) {
    if (!el || !grid) return;
    ensureRaidGridUids(grid, 'r' + sourceType.slice(0, 2) + '_');
    const CELL = window.innerWidth <= 900 ? 34 : 38, GAP = 2, PAD = 4;

    // Multi-pouch rendering for In-Raid Chest Rig
    if (sourceType === 'rig' && Array.isArray(grid.pockets) && grid.pockets.length) {
      el.style.display = 'flex';
      el.style.flexWrap = 'wrap';
      el.style.gap = '6px';
      el.style.gridTemplateColumns = '';
      el.style.gridTemplateRows = '';
      let curX = 0;
      const pSegs = grid.pockets.map((p, idx) => {
        const seg = { index: idx, startCol: curX, endCol: curX + p.cols, cols: p.cols, rows: p.rows };
        curX += p.cols;
        return seg;
      });
      el.innerHTML = pSegs.map(pk => {
        let cells = '';
        for (let r = 0; r < pk.rows; r++) {
          for (let c = 0; c < pk.cols; c++) {
            cells += `<i class="raid-spatial-cell rig-art-slot" data-gx="${pk.startCol + c}" data-gy="${r}" style="grid-column:${c + 1};grid-row:${r + 1};"></i>`;
          }
        }
        const items = (grid.items || []).map((it, idx) => ({ it, idx }))
          .filter(({ it }) => it && (it.gx || 0) >= pk.startCol && (it.gx || 0) < pk.endCol)
          .map(({ it, idx }) => {
            const rMeta = resolveItemRarity(it);
            const kind = getGearKind(it);
            const canQuick = kind === 'attachment' || kind === 'magazine' || (kind === 'ammo' && !it._rigPreloaded);
            const lx = (it.gx || 0) - pk.startCol;
            const w = Math.max(1, it.w || 1), h = Math.max(1, it.h || 1);
            const isSel = selectedRaidRef && selectedRaidRef.source === sourceType && selectedRaidRef.item && (selectedRaidRef.item === it || (it.uid && selectedRaidRef.item.uid === it.uid));
            return `<div class="grid-item zt-grid-item rarity-${rMeta.key} ${it.rotated ? 'is-rotated' : ''} ${isSel ? 'selected' : ''}" data-tier="${rMeta.key}" data-raid-idx="${idx}" style="position:relative;left:auto;top:auto;width:auto;height:auto;grid-column:${lx + 1}/span ${w};grid-row:${(it.gy || 0) + 1}/span ${h};">
              ${buildZeroTextCardInner(it, w, h, String(idx))}
              ${canQuick ? `<button type="button" class="gi-quick-use" data-quick-use="1" aria-label="Use" style="position:absolute;top:2px;right:2px;z-index:6;">${uiIcon('ico-bolt')}</button>` : ''}
            </div>`;
          }).join('');
        return `<div class="rig-pocket-group" style="grid-template-columns:repeat(${pk.cols},${CELL}px);grid-template-rows:repeat(${pk.rows},${CELL}px);">${cells}${items}</div>`;
      }).join('');
    } else {
      el.style.display = 'grid';
      el.style.gridTemplateColumns = `repeat(${grid.cols}, ${CELL}px)`;
      el.style.gridTemplateRows = `repeat(${grid.rows}, ${CELL}px)`;
      el.style.gap = `${GAP}px`;
      el.style.padding = `${PAD}px`;
      el.innerHTML = '';

      for (let i = 0; i < grid.cols * grid.rows; i++) {
        const gx = i % grid.cols, gy = Math.floor(i / grid.cols);
        const cell = document.createElement('div');
        cell.className = 'grid-cell raid-spatial-cell';
        cell.dataset.gx = String(gx);
        cell.dataset.gy = String(gy);
        el.appendChild(cell);
      }

      (grid.items || []).forEach((it, idx) => {
        const div = document.createElement('div');
        const left = PAD + (it.gx || 0) * (CELL + GAP);
        const top = PAD + (it.gy || 0) * (CELL + GAP);
        const width = (it.w || 1) * CELL + ((it.w || 1) - 1) * GAP;
        const height = (it.h || 1) * CELL + ((it.h || 1) - 1) * GAP;

        div.style.left = left + 'px';
        div.style.top = top + 'px';
        div.style.width = width + 'px';
        div.style.height = height + 'px';
        div.dataset.raidIdx = String(idx);

        if (sourceType === 'crate' && !it.searched) {
          div.className = 'grid-item searching';
          div.innerHTML = `${uiIcon('ico-radar')}`;
        } else {
          const rMeta = resolveItemRarity(it);
          const kind = getGearKind(it);
          const isSel = selectedRaidRef && selectedRaidRef.source === sourceType && selectedRaidRef.item && (selectedRaidRef.item === it || (it.uid && selectedRaidRef.item.uid === it.uid));
          div.className = `grid-item zt-grid-item rarity-${rMeta.key} ${it.rotated ? 'is-rotated' : ''} ${isSel ? 'selected' : ''}`;
          div.dataset.tier = rMeta.key;
          div.innerHTML = `
            ${buildZeroTextCardInner(it, it.w || 1, it.h || 1, String(idx))}
            ${(kind === 'attachment' || kind === 'magazine' || (kind === 'ammo' && !it._rigPreloaded)) ? `<button type="button" class="gi-quick-use" data-quick-use="1" aria-label="Use" style="position:absolute;top:2px;right:2px;z-index:6;">${uiIcon('ico-bolt')}</button>` : ''}
          `;
        }
        el.appendChild(div);
      });
    }

    el.querySelectorAll('.grid-item[data-raid-idx]').forEach(div => {
      const idx = parseInt(div.dataset.raidIdx, 10);
      const it = grid.items[idx];
      if (!it || (sourceType === 'crate' && !it.searched)) return;
      bindZeroTextTooltip(div, () => grid.items[idx]);
      attachRigPointerDragSource(div, () => ({ source: 'raid-' + sourceType, index: idx, item: grid.items[idx] }));
      const quickBtn = div.querySelector('.gi-quick-use');
      if (quickBtn) quickBtn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        quickUseRaidItem(sourceType, idx);
      });
      div.addEventListener('click', () => handleItemClick(sourceType, idx));
      div.addEventListener('dblclick', () => handleItemDblClick(sourceType, idx));
      div.addEventListener('contextmenu', e => {
        e.preventDefault();
        handleItemRightClick(sourceType, idx, e);
      });
    });

    if (window.GameModels && GameModels.hydrateItemThumbs) {
      GameModels.hydrateItemThumbs(el, wrap => {
        const i = parseInt(wrap.dataset.thumbKey, 10);
        return Number.isFinite(i) ? grid.items[i] : null;
      });
    }
  }

  function tryAutoLootIntoPlayerGrids(it) {
    if (!it) return false;
    const isRigEligible = !!(curRigGrid && curRigGrid.cols > 0 && GameData.canItemGoInRig && GameData.canItemGoInRig(it));
    // 1. 同類散彈優先自動堆疊合併（避免佔用新格子，不合併入入場已預載之 _rigPreloaded 堆疊）
    if (getGearKind(it) === 'ammo' && GameStorage.tryMergeStackItems) {
      const mergePools = isRigEligible ? [curRigGrid, curBag] : [curBag];
      for (const g of mergePools) {
        if (!g || !Array.isArray(g.items)) continue;
        for (const target of g.items) {
          if (!target || target._rigPreloaded) continue;
          const mr = GameStorage.tryMergeStackItems(target, it, false);
          if (mr && mr.ok && mr.consumedAll) return true;
        }
      }
    }
    // 2. 彈匣／彈藥／戰術補給優先進戰術胸掛（嚴守隔層邊界），一般戰利品優先進背包，滿格時自動回退胸掛／安全箱
    const order = isRigEligible ? [curRigGrid, curBag, curSafe] : [curBag, curSafe];
    for (const g of order) {
      if (!g || g.cols <= 0 || g.rows <= 0) continue;
      const slot = findFreeSlot(g, it.w || 1, it.h || 1, it);
      if (slot) {
        g.items.push({
          ...it,
          gx: slot.gx,
          gy: slot.gy,
          w: slot.w || Math.max(1, it.w || 1),
          h: slot.h || Math.max(1, it.h || 1),
          rotated: slot.rotated !== undefined ? slot.rotated : !!it.rotated,
          searched: true
        });
        return true;
      }
    }
    return false;
  }

  function handleItemClick(source, idx) {
    const grid = raidGridRef(source);
    if (!grid) return;
    const it = grid.items[idx];
    if (!it) return;
    if (source === 'crate' && !it.searched) return;
    // 箱子內點擊＝快速拾取；自身背包／胸掛／安全箱點擊＝選中並展開底部「丟棄／穿戴／存安全箱／旋轉」操作列
    if (source === 'crate') {
      if (tryAutoLootIntoPlayerGrids(it)) {
        curCrate.items.splice(idx, 1);
        if (curCrate.isDroppedItem && curCrate.items.length === 0) {
          curCrate = null;
          if (window.GameEngine && GameEngine.cleanupEmptyDroppedCrates) GameEngine.cleanupEmptyDroppedCrates();
        }
        GameAudio.uiClick();
        renderRaidGrids();
      } else {
        showDropBanner(`🎒 胸挂、背包与安全箱都已满，【${it.name}】无法拾取！请先清理空间，或直接拖到身上穿戴。`);
      }
      return;
    }
    selectedRaidRef = { source, item: it };
    document.querySelectorAll('#inventory-overlay .tactical-eq-tile.selected, #inventory-overlay .zt-grid-item.selected').forEach(n => n.classList.remove('selected'));
    const containerId = source === 'rig' ? 'grid-rig' : (source === 'safe' ? 'grid-safe' : 'grid-backpack');
    const cardEl = document.querySelector(`#${containerId} .grid-item[data-raid-idx="${idx}"]`);
    if (cardEl) cardEl.classList.add('selected');
    GameAudio.uiClick();
    renderRaidItemDetail(selectedRaidRef);
  }

  function handleItemDblClick(source, idx) {
    const grid = raidGridRef(source);
    if (!grid) return;
    const it = grid.items[idx];
    if (!it || source === 'crate') return;
    const quickKind = getGearKind(it);
    if (quickKind === 'attachment' || quickKind === 'ammo' || quickKind === 'magazine') {
      if (quickUseRaidItem(source, idx)) { selectedRaidRef = null; return; }
    }
    if (source === 'bag' || source === 'rig') {
      const slot = findFreeSlot(curSafe, it.w, it.h, it);
      if (slot) {
        grid.items.splice(idx, 1);
        curSafe.items.push({ ...it, gx: slot.gx, gy: slot.gy, w: slot.w || it.w, h: slot.h || it.h, rotated: slot.rotated ?? !!it.rotated });
        GameAudio.uiClick();
        renderRaidGrids();
      }
    } else if (source === 'safe') {
      const rigSlot = (curRigGrid && curRigGrid.cols > 0 && GameData.canItemGoInRig && GameData.canItemGoInRig(it)) ? findFreeSlot(curRigGrid, it.w, it.h, it) : null;
      const dst = rigSlot ? { g: curRigGrid, s: rigSlot } : { g: curBag, s: findFreeSlot(curBag, it.w, it.h, it) };
      if (dst.s) {
        curSafe.items.splice(idx, 1);
        dst.g.items.push({ ...it, gx: dst.s.gx, gy: dst.s.gy, w: dst.s.w || it.w, h: dst.s.h || it.h, rotated: dst.s.rotated ?? !!it.rotated });
        GameAudio.uiClick();
        renderRaidGrids();
      }
    }
  }

  // 配件／彈匣／散裝子彈「點選即裝」：桌機右鍵、手機單擊、⚡ 快捷鈕共用同一入口
  function quickUseRaidItem(source, idx) {
    const grid = raidGridRef(source);
    if (!grid) return false;
    const it = grid.items[idx];
    if (!it || (source === 'crate' && !it.searched)) return false;
    if (!window.GameEngine || typeof GameEngine.equipRaidGear !== 'function') return false;
    const kind = getGearKind(it);

    if (kind === 'attachment') {
      const gearId = String(it.attId || it.gearId || it.id || '').replace(/^gear_/, '');
      const slot = it.attSlot || (typeof GameData.findAttachmentSlot === 'function' ? GameData.findAttachmentSlot(gearId) : '');
      if (!gearId || !slot) return false;
      grid.items.splice(idx, 1);
      if (GameEngine.equipRaidGear('attachment', gearId, { attSlot: slot, name: it.name, carried: !!it.carried, fromRoom: !!it.fromRoom }) !== false) {
        const slotName = (GameData.MOD_SLOT_NAMES || {})[slot] || '配件';
        showDropBanner(`✅ 已把【${it.name}】装上主武器「${slotName}」槽`);
        if (GameAudio.lootReveal) GameAudio.lootReveal(it.rarity || 'gold');
        renderRaidGrids();
        return true;
      }
      grid.items.splice(idx, 0, it);
      showDropBanner(`⚠️ 无法装配【${it.name}】，物品已保留`);
      return false;
    }

    if (kind === 'magazine') {
      const magId = String(it.gearId || it.id || '').replace(/^gear_/, '');
      if (!magId || !(GameData.MAGAZINES || {})[magId]) return false;
      grid.items.splice(idx, 1);
      if (GameEngine.equipRaidGear('magazine', magId, { name: it.name, rounds: it.rounds, ammoCount: it.rounds, carried: !!it.carried, fromRoom: !!it.fromRoom }) !== false) {
        showDropBanner(`✅ 已装上【${it.name}】`);
        if (GameAudio.uiClick) GameAudio.uiClick();
        renderRaidGrids();
        return true;
      }
      grid.items.splice(idx, 0, it);
      showDropBanner(`⚠️ 无法装上【${it.name}】，物品已保留`);
      return false;
    }

    if (kind === 'ammo') {
      if (it._rigPreloaded) {
        showDropBanner('⚡ 该胸挂弹药已计入当前备弹池，按 R 即可直接换弹');
        return false;
      }
      const ammoId = String(it.gearId || it.id || '').replace(/^gear_/, '');
      const cnt = Math.max(0, Number(it.ammoCount || it.ammoAmt) || 0);
      if (!ammoId || cnt <= 0) return false;
      grid.items.splice(idx, 1);
      if (GameEngine.equipRaidGear('ammo', ammoId, { ammoCount: cnt, ammoAmt: cnt, name: it.name, carried: !!it.carried, fromRoom: !!it.fromRoom, _rigPreloaded: !!it._rigPreloaded }) !== false) {
        showDropBanner(`🔥 已把【${it.name}】${cnt} 发并入备弹`);
        if (GameAudio.uiClick) GameAudio.uiClick();
        renderRaidGrids();
        return true;
      }
      grid.items.splice(idx, 0, it);
      showDropBanner('⚠️ 无法并入备弹，物品已保留');
      return false;
    }
    return false;
  }

  function handleItemRightClick(source, idx, ev = null) {
    const grid = raidGridRef(source);
    if (!grid) return;
    const it = grid.items[idx];
    if (!it) return;

    // Shift + 右鍵＝無條件直接丟棄到地面（含安全箱／子彈／裝備，100% 必能丟掉）
    if (ev && ev.shiftKey && source !== 'crate') {
      grid.items.splice(idx, 1);
      if (window.GameEngine && GameEngine.dropItemToWorld) GameEngine.dropItemToWorld(it);
      selectedRaidRef = null;
      showDropBanner(`🗑️ 已将【${it.name}】丢弃到地面`);
      renderRaidGrids();
      return;
    }

    // 配件／彈匣／子彈：右鍵即裝；若已預載或裝不下則提示
    const quickKind = getGearKind(it);
    if (quickKind === 'attachment' || quickKind === 'ammo' || quickKind === 'magazine') {
      quickUseRaidItem(source, idx);
      return;
    }

    // 裝備類物品：右鍵直接強制穿戴（尊重玩家選擇，不因分數低而拒穿）
    const kind = getGearKind(it);
    if (RAID_GEAR_SLOTS.includes(kind) && kind !== 'knife' && window.GameEngine && GameEngine.equipRaidGear) {
      const gearId = String(it.gearId || it.unlockWeaponId || it.id || '').replace(/^gear_/, '');
      if (gearId) {
        const willOverflow = previewEquipOverflow(kind);
        const extra = { forceEquip: true, skinId: it.skinId, mods: it.mods, name: it.name, carried: !!it.carried, fromRoom: !!it.fromRoom, modCarried: it.modCarried };
        grid.items.splice(idx, 1);
        if (GameEngine.equipRaidGear(kind, gearId, extra)) {
          if (willOverflow) showDropBanner('⚠️ 背包已满，替换下来的旧装备已被丢到地面！');
          else showDropBanner(`✅ 已穿戴【${it.name}】`);
          GameAudio.lootReveal('gold');
          selectedRaidRef = null;
          renderRaidGrids();
          return;
        }
        grid.items.splice(idx, 0, it);
      }
    }

    if (source !== 'bag' && source !== 'rig' && source !== 'safe') return;
    if (it.usable === 'heal') {
      grid.items.splice(idx, 1);
      GameEngine.healDirect(50);
      selectedRaidRef = null;
      renderRaidGrids();
      return;
    }
    if (it.usable === 'shield') {
      grid.items.splice(idx, 1);
      GameEngine.shieldDirect(50);
      selectedRaidRef = null;
      renderRaidGrids();
      return;
    }
    // 直接丟棄到真實 3D 地面（絕不被箱子吞回或卡住丟不掉）
    grid.items.splice(idx, 1);
    if (window.GameEngine && GameEngine.dropItemToWorld) {
      GameEngine.dropItemToWorld(it);
    }
    selectedRaidRef = null;
    showDropBanner(`🗑️ 已将【${it.name}】丢弃到地面`);
    GameAudio.uiClick();
    renderRaidGrids();
  }

  function lootAllFromCrate() {
    if (!curCrate) return;
    let leftBehind = 0;
    for (let i = curCrate.items.length - 1; i >= 0; i--) {
      const it = curCrate.items[i];
      if (!it.searched) continue;
      if (tryAutoLootIntoPlayerGrids(it)) {
        curCrate.items.splice(i, 1);
      } else {
        leftBehind++;
      }
    }
    if (curCrate.isDroppedItem && curCrate.items.length === 0) {
      curCrate = null;
      if (window.GameEngine && GameEngine.cleanupEmptyDroppedCrates) GameEngine.cleanupEmptyDroppedCrates();
    }
    GameAudio.uiClick();
    if (leftBehind > 0) showDropBanner(`⚠️ 胸挂、背包与安全箱已满，尚有 ${leftBehind} 件物品留在箱内！拖到身上可穿戴或先清理空间。`);
    renderRaidGrids();
  }

  function renderRaidGrids() {
    // 拖曳進行中暫緩重建 DOM，避免搜尋計時器打斷拖曳或產生幽靈物件
    if (rigDragState && rigDragState.active) {
      _raidRerenderDeferred = true;
      return;
    }
    _raidRerenderDeferred = false;

    if (window.GameEngine && GameEngine.getRaidLoadout) {
      renderMiniPaperDoll(document.getElementById('inv-self-paperdoll'), GameEngine.getRaidLoadout(), false);
    }
    renderMiniPaperDoll(document.getElementById('inv-bot-paperdoll'), (curCrate && curCrate.botLoadout) ? curCrate.botLoadout : null, true);

    curRigGrid = curRigGrid || (window.GameEngine && GameEngine.getRaidRigGrid ? GameEngine.getRaidRigGrid() : null);
    const rigEl = document.getElementById('grid-rig');
    const rigCapEl = document.getElementById('inv-rig-cap');
    const rigSzEl = document.getElementById('inv-rig-size');
    if (rigEl) {
      if (curRigGrid && curRigGrid.cols > 0 && curRigGrid.rows > 0) {
        const usedR = (curRigGrid.items || []).reduce((s, it) => s + Math.max(1, (it.w || 1) * (it.h || 1)), 0);
        if (rigCapEl) rigCapEl.textContent = `${usedR}/${curRigGrid.cols * curRigGrid.rows}`;
        if (rigSzEl) rigSzEl.textContent = `${curRigGrid.cols}×${curRigGrid.rows}`;
        renderGridElement(rigEl, curRigGrid, 'rig');
      } else {
        if (rigCapEl) rigCapEl.textContent = '0/0';
        if (rigSzEl) rigSzEl.textContent = '0×0';
        rigEl.innerHTML = `<div style="opacity:0.45;padding:10px;font-size:11px;">${uiIcon('ico-rig')} 未装备胸挂</div>`;
      }
    }

    const usedB = (curBag.items || []).reduce((s, it) => s + Math.max(1, (it.w || 1) * (it.h || 1)), 0);
    const bagCapEl = document.getElementById('inv-bag-cap');
    const bagSzEl = document.getElementById('inv-bag-size');
    if (bagCapEl) bagCapEl.textContent = `${usedB}/${curBag.cols * curBag.rows}`;
    if (bagSzEl) bagSzEl.textContent = `${curBag.cols}×${curBag.rows}`;
    renderGridElement(document.getElementById('grid-backpack'), curBag, 'bag');

    const usedS = (curSafe.items || []).reduce((s, it) => s + Math.max(1, (it.w || 1) * (it.h || 1)), 0);
    const safeCapEl = document.getElementById('inv-safe-cap');
    const safeSzEl = document.getElementById('inv-safe-size');
    if (safeCapEl) safeCapEl.textContent = `${usedS}/${curSafe.cols * curSafe.rows}`;
    if (safeSzEl) safeSzEl.textContent = `${curSafe.cols}×${curSafe.rows}`;
    renderGridElement(document.getElementById('grid-safe'), curSafe, 'safe');

    const crateEl = document.getElementById('grid-container');
    const cTitle = document.getElementById('inv-container-title');
    if (cTitle) {
      const label = curCrate ? (curCrate.isDroppedItem ? '地面物品' : (curCrate.botLoadout ? '阵亡装备箱' : '物资箱')) : '周边容器';
      cTitle.innerHTML = `${uiIcon('ico-crate')} <span class="zt-sec-label">${label}</span> <b class="zt-cap-num">${curCrate ? (curCrate.items || []).length : 0}</b>`;
    }
    const lootAllBtn = document.getElementById('btn-loot-all');
    if (lootAllBtn) lootAllBtn.classList.toggle('hidden', !curCrate || !(curCrate.items && curCrate.items.length));
    if (curCrate) {
      renderGridElement(crateEl, { cols: curCrate.cols || 4, rows: curCrate.rows || 4, items: curCrate.items }, 'crate');
    } else if (crateEl) {
      crateEl.innerHTML = `<div style="grid-column:1/-1;white-space:nowrap;opacity:0.4;padding:14px;font-size:11.5px;">${uiIcon('ico-crate')} 暂无打开容器</div>`;
    }

    renderRaidItemDetail(selectedRaidRef);

    let total = 0;
    if (curRigGrid && curRigGrid.items) curRigGrid.items.forEach(i => total += (i.value || 0));
    curBag.items.forEach(i => total += (i.value || 0));
    curSafe.items.forEach(i => total += (i.value || 0));
    document.getElementById('inv-bag-value').textContent = total.toLocaleString();
    const wValEl = document.getElementById('inv-weight-val');
    if (wValEl && window.GameEngine && GameEngine.getWeightInfo) {
      const wi = GameEngine.getWeightInfo();
      const spdPct = Math.round(wi.speedMult * 100);
      wValEl.textContent = `${wi.weight}/${wi.maxWeight}kg · ${spdPct}%`;
      wValEl.style.color = wi.state === 'heavy' ? '#ff4d66' : (wi.state === 'medium' ? '#ffc42e' : '#18ffa8');
    }
  }

  // ==================== 中途离开与补结算 ====================
  // 突袭中途离开等于阵亡：先把代价讲清楚再问一次；刚进场没动过手可以直接走
  async function leaveMatch() {
    const t = GameEngine.leaveTerms();
    if (t.kind === 'lost') {
      const text = [
        '现在离开按阵亡结算：',
        t.gear.length ? `· 失去装备：${t.gear.join('、')}` : '· 身上没有装备可失去',
        t.loot ? `· 失去本局战利品 ✦${t.loot.toLocaleString()}` : '',
        t.rp ? `· 排位分 ${t.rp}` : (t.novice ? '· 新手保护，不扣排位分' : ''),
        t.safe ? `· 安全箱里的 ${t.safe} 件会保留` : ''
      ].filter(Boolean).join('\n');
      if (!await showUiConfirm(text, { title: '中途离开突袭？', confirmText: '离开并结算', cancelText: '继续战斗', danger: true })) return;
    }
    GameEngine.leaveRaid();
  }

  let openRaidTimer = null;
  // 存档里还有没结算的突袭：确定已经中断才补结算；可能还在别的分页或设备上进行就先等
  // 新手保护局阵亡后欠的那套装备，只补一次，也不动战备券
  function claimNoviceKit() {
    const s = GameStorage.get();
    if (!s.noviceKitDue || !window.__rearm || (GameEngine.isRunning && GameEngine.isRunning())) return;
    s.noviceKitDue = false;
    if (s.equippedWeapon) return GameStorage.save();
    window.__rearm.kit();
    showUiToast('新手保护：已免费补上一套基础装备', 'success');
  }
  function checkOpenRaid() {
    if (GameEngine.isRunning && GameEngine.isRunning()) return false;
    const state = GameStorage.openRaidState();
    if (state === 'none') return false;
    if (state === 'wait') {
      clearTimeout(openRaidTimer);
      openRaidTimer = setTimeout(refreshLobby, 13000);
      return true;
    }
    showLeftRaid(GameStorage.settleOpenRaid());
    return false;
  }
  function showLeftRaid(r) {
    if (!r) return;
    if (r.kind === 'free') return showUiToast('上次突袭刚进场就中断了，装备没有损失', 'success');
    setTimeout(() => {
      document.getElementById('mode-gateway-modal').classList.add('hidden');
      applyLockedMode('extraction');
      refreshLobby();
      showResult({
        success: false, badge: '突袭中断', title: '上次突袭没有打完，按阵亡结算', modeKey: 'extraction',
        stats: [
          { label: '损失装备', value: (r.lost.length ? r.lost.join('、') : '无') + (r.lostItems ? `，另有 ${r.lostItems} 件物品` : '') },
          { label: '安全箱保全', value: r.kept.length + ' 件' },
          { label: '断层突袭排位分', value: r.rp ? `${r.rp} 分` : '不扣分' },
          ...r.lines
        ],
        items: r.kept.filter(i => i && i.name)
      });
    }, 0);
  }

  // ==================== 结算页：再战与领奖 ====================
  function relaunchLast(skipCheck = false) {
    document.getElementById('result-overlay').classList.add('hidden');
    const meta = (GameEngine.getLastMatchMeta && GameEngine.getLastMatchMeta()) || {};
    const m = meta.mode || 'extraction';
    GameEngine.stopToLobby();
    window.__skipPredeployOnce = skipCheck;
    try {
      // 保留玩家上一局的單人／多人選擇：單人局重開仍走單人（不誤丟進連線佇列），斷層突襲必經戰備核查防止陣亡後裸裝進場
      if (!meta.wasMultiplayer && m !== 'duel') {
        const sBtn = document.getElementById({ extraction: 'btn-zone-solo-ext', arena: 'btn-zone-solo-arena', bomb: 'btn-zone-solo-bomb', br: 'btn-zone-solo-br' }[m] || 'btn-zone-solo-ext');
        if (sBtn) { sBtn.click(); return; }
      }
      const qBtn = document.getElementById({ extraction: 'btn-mp-quick-ext', arena: 'btn-mp-quick-arena', bomb: 'btn-mp-quick-bomb', br: 'btn-mp-quick-br', duel: 'btn-duel-create-room' }[m] || 'btn-mp-quick-ext');
      if (qBtn && GameNet && GameNet.isConnected && GameNet.isConnected()) { qBtn.click(); return; }
      const policy = getModeRankPolicy(m);
      if (!policy.allowAiMatch) return showToast(`👑 ${policy.tierIcon}${policy.tierName}(${policy.rp}RP) 高段位排位禁止匹人机，请等待联机重连或关闭排位开关！`);
      const sqOpts = getLobbySquadOptions();
      const mp = document.getElementById('mp-create-map') ? document.getElementById('mp-create-map').value : (selectedMapId || 'cargo_bay');
      const go = () => GameEngine.start(m, null, mp, { ...sqOpts, aiBackfill: true, ...(m === 'extraction' ? { difficulty: ensureValidExtractDiff(mp) } : {}) });
      if (m === 'extraction' && window.__checkPreDeployAndLaunch) window.__checkPreDeployAndLaunch(mp, go);
      else go();
    } finally {
      window.__skipPredeployOnce = false;
    }
  }

  // 阵亡后点一下就配好装备并直接开下一局
  function renderRearm(show) {
    const box = document.getElementById('result-rearm');
    box.classList.toggle('hidden', !show);
    if (!show) { box.innerHTML = ''; return; }
    const s = GameStorage.get(), money = s.credits || 0;
    const tk = window.__ensureAndRefillGearTickets(s), novice = GameEngine.noviceRaidsLeft();
    const light = GameData.DEFAULT_KITS[0], last = s.lastRaidKit;
    const lightCost = GameStorage.planKit(light).cost, lastCost = last ? GameStorage.planKit(last).cost : 0;
    const stash = GameStorage.wearFromStash(false);
    const own = Object.values(stash);
    const coin = n => n ? '✦' + n.toLocaleString() : '免费';
    const rows = [
      s.noviceKitDue
        ? { free: true, title: '免费基础装备再战', price: '免费', sub: `新手保护${novice ? `还有 ${novice} 局` : '最后一局的补装'}：步枪、护甲、头盔`, run: () => window.__rearm.kit() }
        : { free: true, title: '免费战备券再战', price: '免费', sub: tk.basic ? `剩 ${tk.basic} 张，自动配一套` : `战备券用完了，${tk.nextRefillText}`, off: !tk.basic, run: () => window.__rearm.ticket() },
      { free: true, title: '仅用仓库现有装备', price: '免费', sub: stash.weapon ? own.slice(0, 3).join('、') : (own.length ? `没有枪，只有${own.slice(0, 2).join('、')}` : '仓库没有装备，只能带刀进场'), run: () => GameStorage.wearFromStash() },
      { title: '轻装整备', price: coin(lightCost), sub: money < lightCost ? `断层币不足，差 ✦${(lightCost - money).toLocaleString()}` : '步枪、一级护甲、120 发', off: money < lightCost, run: () => GameStorage.applyKit(light) },
      { title: '恢复上次装备', price: last ? coin(lastCost) : '—', sub: !last ? '还没有出击记录' : money < lastCost ? `断层币不足，差 ✦${(lastCost - money).toLocaleString()}` : ((GameData.WEAPONS[last.weapon] || {}).name || '上次配置'), off: !last || money < lastCost, run: () => GameStorage.applyKit(last) }
    ];
    box.innerHTML = '<b>点一下就配好装备，直接开下一局</b>' + rows.map((r, i) =>
      `<button type="button" data-rearm="${i}" class="${r.free ? 'free' : ''}" ${r.off ? 'disabled' : ''}>${r.title}<em>${r.price}</em><small>${escHtml(r.sub)}</small></button>`).join('');
    box.querySelectorAll('[data-rearm]').forEach(b => b.addEventListener('click', () => {
      GameAudio.uiClick();
      const res = rows[+b.dataset.rearm].run();
      if (res && res.ok === false) return renderRearm(true);
      GameStorage.get().noviceKitDue = false;
      relaunchLast(true);
    }));
  }

  // 发放一项委托奖励。direct＝货币直接到账，不经过邮箱
  function grantMission(m, direct = false) {
    const s = GameStorage.get();
    if (!GameStorage.getMissionStatus(m).claimable) return null;
    s.missions.claimed.push(m.id);
    if (m.reward.bpXp) {
      if (!s.battlePass) s.battlePass = { xp: 0, premium: false, claimedFree: [], claimedPaid: [] };
      s.battlePass.xp = (s.battlePass.xp || 0) + m.reward.bpXp;
    }
    if (m.reward.ticket) {
      if (!s.gearTickets) s.gearTickets = { basic: 1, elite: 0, legend: 0, lastBasicRefillAt: Date.now() };
      s.gearTickets[m.reward.ticket.tier] = (s.gearTickets[m.reward.ticket.tier] || 0) + (m.reward.ticket.amt || 1);
    }
    if (direct) {
      s.credits += m.reward.credits || 0;
      s.diamonds = (s.diamonds || 0) + (m.reward.diamonds || 0);
    } else if (m.reward.credits || m.reward.diamonds) {
      GameStorage.addMail({
        title: `📋 任务完成奖励：${m.title}`,
        body: `您完成了任务【${m.title}】！断层币与蚀晶奖励已送达邮箱，战备券与手册积分已直接到账！`,
        credits: m.reward.credits || 0,
        diamonds: m.reward.diamonds || 0,
        from: (GameData.NPCS[m.npcId] && GameData.NPCS[m.npcId].name) || '任务中心'
      });
    }
    return m.reward;
  }
  function grantPassTier(tier, track) {
    const bp = GameStorage.get().battlePass, list = track === 'free' ? bp.claimedFree : bp.claimedPaid;
    if (list.includes(tier.lv) || (track !== 'free' && !bp.premium)) return false;
    grantBattlePassReward(tier[track === 'free' ? 'free' : 'paid']);
    list.push(tier.lv);
    return true;
  }
  function claimableRewards() {
    const s = GameStorage.get(), now = Date.now(), bp = s.battlePass || {};
    const lv = GameData.getBattlePassProgress ? GameData.getBattlePassProgress(bp.xp || 0).lv : 1;
    const tiers = (GameData.BATTLE_PASS_TIERS || []).filter(t => t.lv <= lv);
    return {
      missions: (GameData.MISSIONS || []).filter(m => GameStorage.getMissionStatus(m, now).claimable),
      free: tiers.filter(t => !(bp.claimedFree || []).includes(t.lv)),
      paid: bp.premium ? tiers.filter(t => !(bp.claimedPaid || []).includes(t.lv)) : []
    };
  }
  // 结算页一键领取：委托给的手册积分可能再升一级，所以手册奖励后算
  function claimAllRewards() {
    const s = GameStorage.get(), before = { c: s.credits, d: s.diamonds || 0 };
    let n = claimableRewards().missions.filter(m => grantMission(m, true)).length;
    const again = claimableRewards();
    n += again.free.filter(t => grantPassTier(t, 'free')).length + again.paid.filter(t => grantPassTier(t, 'paid')).length;
    GameStorage.save();
    GameAudio.lootReveal('gold');
    return { n, credits: s.credits - before.c, diamonds: (s.diamonds || 0) - before.d };
  }

  // ==================== RESULT MODAL ====================
  // 阵亡复盘：左边俯视图，右边写清楚从哪打来、伤害怎么组成
  function renderRecap(r) {
    const box = document.getElementById('result-recap');
    box.classList.toggle('hidden', !r);
    if (!r) return box.replaceChildren();
    const row = (k, v) => v ? `<dt>${k}</dt><dd>${escHtml(v)}</dd>` : '';
    box.innerHTML = `
      <div class="recap-map"></div>
      <div class="recap-info">
        <b>死亡复盘</b>
        <dl>
          ${row('击败你的人', [r.by, r.weapon, r.head && '爆头'].filter(Boolean).join(' · '))}
          ${row('最后一击来自', r.from)}
          ${row('对手当时在', r.where)}
          ${row('你受到的伤害', `${r.sec} 秒内共 ${r.total}`)}
        </dl>
        <ul>${r.parts.map(p => `<li><span>${escHtml(p.by)} · ${p.kind} ×${p.hits}</span><em>${p.dmg}</em><i style="width:${p.pct}%"></i></li>`).join('')}</ul>
      </div>`;
    box.firstElementChild.appendChild(r.canvas());
  }

  function showResult(data) {
    const profile = GameStorage.get();
    if ((profile.tutorialDone || profile.tutorialRewardClaimed) && !profile.firstMatchCompleted && !GameEngine.getLastMatchMeta().isTutorial) {
      profile.firstMatchCompleted = true;
      if (profile.missions.progress.matches > 1 || profile.stats.raids > 1 || profile.stats.duelWins > 1) profile.modeGatewayIntroduced = true;
      GameStorage.save();
    }
    stopSearchTimer();
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch { }
    }
    document.body.style.cursor = 'auto';
    const gc = document.getElementById('game-canvas');
    if (gc) gc.style.cursor = 'auto';
    // Force-close scope & in-match overlays so nothing ever blocks clicking the result screen!
    ['scope-overlay', 'pause-overlay', 'inventory-overlay', 'tactical-map-overlay', 'mobile-controls'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
    const badge = document.getElementById('result-badge');
    badge.textContent = data.badge;
    badge.className = 'result-badge ' + (data.success ? 'success' : 'fail');
    document.getElementById('result-title').textContent = data.title;

    // 只摆重点数字；累计、来源说明等收进「更多数据」
    const minor = /累计|怎么来的|安全箱保全|手册积分|物品去向|房间奖励/;
    const RES_ICON = [[/估值|保住|仓库/, 'vault'], [/排位|排名/, 'chart'], [/敌人|对手|击败|淘汰|比分/, 'target'], [/损失|磨损/, 'trash'], [/保险/, 'shield'], [/奖励|券/, 'stash-in']];
    const main = [], more = [];
    data.stats.forEach(s => {
      if (minor.test(s.label)) return more.push(s);
      const rank = /排位/.test(s.label) && /^([+-]?\d+ 分) \((.+)\)$/.exec(String(s.value));
      if (rank) { more.push(s); main.push({ label: /未开/.test(s.label) ? '排位（未开）' : '排位分', value: rank[1] }); }
      else main.push(s);
    });
    document.getElementById('result-stats').innerHTML = main.map(s => {
      const ico = RES_ICON.find(([re]) => re.test(s.label));
      return `<div class="res-stat-box${String(s.value).length > 22 ? ' long' : ''}"><span>${ico ? uiIcon('ico-' + ico[1]) : ''}${s.label}</span><b>${s.value}</b></div>`;
    }).join('') + (more.length ? `<details class="res-more"><summary>更多数据 ${uiIcon('ico-down')}</summary><dl>${more.map(s => `<dt>${s.label}</dt><dd>${s.value}</dd>`).join('')}</dl></details>` : '');

    renderRecap(data.recap);

    // 結算成長感知：段位升階差距＋S1手冊升階差距＋可領取獎勵直達入口
    const progBox = document.getElementById('result-progression-box');
    if (progBox) {
      const save = GameStorage.get();
      const mKey = data.modeKey || (GameEngine.getMode ? GameEngine.getMode() : 'extraction');
      const rows = [];
      if (mKey !== 'duel' && GameData.getRankInfo) {
        const curRp = GameStorage.rankOf(mKey, save);
        const rInfo = GameData.getRankInfo(curRp);
        if (rInfo && rInfo.cur) {
          const needRp = rInfo.next ? Math.max(0, rInfo.next.minRp - curRp) : 0;
          const span = rInfo.next ? Math.max(1, rInfo.next.minRp - rInfo.cur.minRp) : 1;
          const pct = rInfo.next ? Math.max(4, Math.min(100, Math.round(((curRp - rInfo.cur.minRp) / span) * 100))) : 100;
          const sub = rInfo.next ? `距离【${rInfo.next.icon} ${rInfo.next.name}】还差 ${needRp} RP` : '👑 已达最高段位';
          rows.push(`<div class="res-prog-row"><div class="res-prog-head"><b>${rInfo.cur.icon} ${rInfo.cur.name}（${curRp} RP）</b><span class="res-prog-sub">${sub}</span></div><div class="res-prog-track"><div class="res-prog-fill" style="width:${pct}%"></div></div></div>`);
        }
      }
      if (mKey !== 'duel' && GameData.getBattlePassProgress) {
        const bpXp = (save.battlePass && save.battlePass.xp) || 0;
        const bp = GameData.getBattlePassProgress(bpXp);
        const needXp = bp.nextNeed > 0 ? Math.max(0, bp.nextNeed - bp.curXp) : 0;
        const pct = bp.nextNeed > 0 ? Math.max(4, Math.min(100, Math.round((bp.curXp / bp.nextNeed) * 100))) : 100;
        const sub = bp.nextNeed > 0 ? `距离 Lv.${bp.lv + 1} 领奖还差 ${needXp} XP` : '🎖️ 手册已满级';
        rows.push(`<div class="res-prog-row"><div class="res-prog-head"><b>🎖️ S1 赛季手册 Lv.${bp.lv}/${bp.maxLv}</b><span class="res-prog-sub">${sub}</span></div><div class="res-prog-track"><div class="res-prog-fill" style="width:${pct}%"></div></div></div>`);
      }
      if (rows.length > 0) {
        progBox.innerHTML = rows.join('');
        progBox.classList.remove('hidden');
      } else {
        progBox.innerHTML = '';
        progBox.classList.add('hidden');
      }
    }

    // 可领的委托与手册奖励：按钮固定在底部，不用滚动也不用回大厅
    const cj = document.getElementById('btn-result-claim-jump'), ready = claimableRewards();
    const readyN = ready.missions.length + ready.free.length + ready.paid.length;
    cj.classList.toggle('hidden', !readyN);
    cj.disabled = false;
    cj.textContent = `🎁 领取 ${readyN} 项${[ready.missions.length && '委托', (ready.free.length || ready.paid.length) && '赛季手册'].filter(Boolean).join('与')}奖励`;
    cj.onclick = () => {
      const got = claimAllRewards();
      cj.disabled = true;
      cj.textContent = `✅ 已领取 ${got.n} 项${got.credits ? ` · ✦${got.credits.toLocaleString()}` : ''}${got.diamonds ? ` · ◈${got.diamonds.toLocaleString()}` : ''}`;
      if (!document.getElementById('result-rearm').classList.contains('hidden')) renderRearm(true);
    };

    // 斷層突襲陣亡才掉裝備：直接給四種再戰方式，不用回大廳整裝
    const lostRaid = !data.success && (data.modeKey || GameEngine.getMode()) === 'extraction';
    document.getElementById('btn-result-kit').classList.toggle('hidden', !lostRaid);
    document.getElementById('btn-result-again').classList.toggle('hidden', lostRaid);
    renderRearm(lostRaid);

    const lootList = document.getElementById('result-loot-list');
    if (data.items && data.items.length > 0) {
      lootList.innerHTML = data.items.map(it =>
        `<span class="res-loot-chip rarity-${it.rarity}">${it.icon} ${it.name} (✦${it.value.toLocaleString()})</span>`
      ).join('');
    } else {
      lootList.textContent = data.success && data.modeKey === 'extraction' ? '这局没有带出战利品，下次记得先搜箱子' : '';
    }

    const resOv = document.getElementById('result-overlay');
    if (resOv) {
      resOv.style.pointerEvents = 'auto';
      resOv.style.cursor = 'auto';
      resOv.classList.remove('hidden');
    }
  }

  function closeRaidInventoryUI() {
    hideZeroTextTooltip();
    cancelActiveSpatialDrag();
    stopSearchTimer();
    selectedRaidRef = null;
    curCrate = null;
  }

  // ==================== MODE GUIDES ====================
  const MODE_TUTORIAL_ORDER = ['extraction', 'arena', 'bomb', 'duel', 'controls'];
  let tutModeKey = 'extraction';

  function getModeTutorialContent(modeKey) {
    const k = act => GameStorage.formatKeyCode(GameStorage.getKeybind(act));
    const mobile = document.body.classList.contains('mobile-mode') || window.SZ_DEVICE?.isMobile;
    const controls = (act, touchLabel) => mobile ? touchLabel : `[${k(act)}]`;
    const interact = controls('interact', '互动键');
    const inventory = controls('inventory', '背包键');
    const buy = controls('buyMenu', '商店键');
    const guides = {
      extraction: {
        badge: '🌌 断层突袭 · 撤离教程',
        title: '🌌 断层突袭（搜物资 · 专属经济）',
        body: `
          <ul>
            <li>按 <b>${interact}</b> 搜箱，按 <b>${inventory}</b> 打开背包。</li>
            <li>贵重物放进安全箱，阵亡也能带走。出击前可在「仓库」检查装备，或去「黑市」购买。</li>
            <li>进入撤离光柱，等倒计时结束再离开。带出的战利品可到「交易行」出售。</li>
            <li>撤离点会随时间开关，地图上写着时间，免费的至少留一个。</li>
            <li>风暴区会改变重力或视线：可以绕开，也可以拿来躲人。</li>
            <li>用传送门会留下信号，带着红色遗物会定时暴露大致位置。</li>
          </ul>`
      },
      arena: {
        badge: '4v4 星穹演武',
        title: '装备全免费，先到 25 杀',
        body: `
          <ul>
            <li>武器与改装免费，出击不耗仓库装备。</li>
            <li>击杀后超频 8 秒，移速和伤害提升。</li>
            <li>先到 25 杀的小队获胜。按 <b>${interact}</b> 可拾取掉落武器。</li>
          </ul>`
      },
      bomb: {
        badge: '5v5 星核爆破',
        title: '攻守交替，先赢 5 回合',
        body: `
          <ul>
            <li>回合开始按 <b>${buy}</b> 购买装备。</li>
            <li>到 α 或 β 点按 <b>${interact}</b> 安包或拆包。</li>
            <li>安包后每击杀 1 人，引爆倒数提前 4 秒。</li>
          </ul>`
      },
      duel: {
        badge: '1v1 宿命单挑',
        title: '缩圈对决，先到 5 杀',
        body: `
          <ul>
            <li>对战场地持续缩小。</li>
            <li>可自选武器，或开启进化玩法，每次击杀自动换枪。</li>
            <li>率先击败对手 5 次获胜。</li>
          </ul>`
      },
      controls: {
        badge: '⌨️ 键鼠操作 / 探头 / 3D 靶场速查',
        title: '⌨️ 当前实时键位与进阶操作技巧',
        body: `
          <div style="display:flex;flex-direction:column;gap:7px;">
            <div>• <b>移动 / 跳跃 / 疾跑：</b><code>${k('moveForward')}/${k('moveLeft')}/${k('moveBack')}/${k('moveRight')}</code> 移动 · <code>${k('jump')}</code> 跳跃 · <code>${k('sprint')}</code> 疾跑 · <code>${k('stealth')}</code> 静步静音</div>
            <div>• <b>进阶身法（滑铲 & 探头）：</b>按 <code>${k('slide')}</code> 触发 <b>战术滑铲</b>（可边滑边开枪）；按住 <code>${k('leanLeft')}</code> / <code>${k('leanRight')}</code> <b>左右侧身探头</b>，掩体后安全架枪！</div>
            <div>• <b>战斗与互动：</b>左键开火 · 右键开镜 · <code>${k('reload')}</code> 换弹 · <code>${k('interact')}</code> 互动/拾取/安拆包 · <code>${k('skill')}</code> 行者技能 · <code>${k('inspect')}</code> 检视武器（检视中按开火可直接打断射击）</div>
            <div>• <b>补给与投掷物：</b><code>${k('medkit')}</code> 急救包 · <code>${k('shield')}</code> 护盾电池 · <code>${k('frag')}</code> 手雷（5秒引爆）· <code>${k('flash')}</code> 闪光弹 · <code>${k('smoke')}</code> 烟雾弹</div>
            <div>• <b>自定义改键与准星：</b>右上角「⚙️ 设置/改键」支持修改全部 27 项键位（<b>支持绑定鼠标中键与侧键1/侧键2</b>）及自定义准星样式！</div>
          </div>`
      }
    };
    return guides[modeKey] || guides.extraction;
  }

  function openTutorialModal(force = false, modeKey = null) {
    const save = GameStorage.get();
    if (!force && (save.tutorialDone || save.tutorialRewardClaimed)) return;
    const modal = document.getElementById('tutorial-modal');
    if (!modal) return;
    const lockedMode = (typeof lockedGameMode !== 'undefined') ? lockedGameMode : null;
    if (modeKey && MODE_TUTORIAL_ORDER.includes(modeKey)) {
      tutModeKey = modeKey;
    } else if (lockedMode && MODE_TUTORIAL_ORDER.includes(lockedMode)) {
      tutModeKey = lockedMode;
    } else if (typeof selectedMode !== 'undefined' && MODE_TUTORIAL_ORDER.includes(selectedMode)) {
      tutModeKey = selectedMode;
    } else {
      tutModeKey = 'extraction';
    }
    renderTutorialStep();
    modal.classList.remove('hidden');
  }

  function renderTutorialStep() {
    const info = getModeTutorialContent(tutModeKey);
    const badge = document.getElementById('tut-modal-step-badge');
    const title = document.getElementById('tut-title');
    const body = document.getElementById('tut-body');
    const prevBtn = document.getElementById('btn-tut-prev');
    const nextBtn = document.getElementById('btn-tut-next');
    const idx = MODE_TUTORIAL_ORDER.indexOf(tutModeKey);
    if (badge) badge.textContent = info.badge;
    if (title) title.textContent = info.title;
    if (body) {
      body.innerHTML = info.body;
      body.scrollTop = 0;
    }
    document.querySelectorAll('#tut-mode-tabs .set-tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tutMode === tutModeKey);
    });
    if (prevBtn) prevBtn.classList.toggle('hidden', idx <= 0);
    if (nextBtn) nextBtn.textContent = idx >= MODE_TUTORIAL_ORDER.length - 1 ? '✅ 我知道了' : '下一模式 →';
  }

  function closeTutorialModal() {
    // 關閉玩法文字百科不應誤標記 3D 實戰特訓已完成，避免新手錯失 25,000 幣與戰備券獎勵
    const modal = document.getElementById('tutorial-modal');
    if (modal) modal.classList.add('hidden');
  }

  function initTutorialModal() {
    const skipBtn = document.getElementById('btn-tut-modal-skip');
    const prevBtn = document.getElementById('btn-tut-prev');
    const nextBtn = document.getElementById('btn-tut-next');
    const rangeBtn = document.getElementById('btn-tut-range');
    const replayBtn = document.getElementById('btn-replay-tutorial-settings');

    document.querySelectorAll('#tut-mode-tabs .set-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        tutModeKey = btn.dataset.tutMode || 'extraction';
        renderTutorialStep();
      });
    });
    document.querySelectorAll('[data-open-mode-tut]').forEach(btn => {
      btn.addEventListener('click', () => {
        GameAudio.uiClick();
        openTutorialModal(true, btn.dataset.openModeTut);
      });
    });

    if (skipBtn) skipBtn.addEventListener('click', () => { GameAudio.uiClick(); closeTutorialModal(); });
    if (prevBtn) prevBtn.addEventListener('click', () => {
      GameAudio.uiClick();
      const idx = MODE_TUTORIAL_ORDER.indexOf(tutModeKey);
      if (idx > 0) { tutModeKey = MODE_TUTORIAL_ORDER[idx - 1]; renderTutorialStep(); }
    });
    if (nextBtn) nextBtn.addEventListener('click', () => {
      GameAudio.uiClick();
      const idx = MODE_TUTORIAL_ORDER.indexOf(tutModeKey);
      if (idx < MODE_TUTORIAL_ORDER.length - 1) {
        tutModeKey = MODE_TUTORIAL_ORDER[idx + 1];
        renderTutorialStep();
      } else {
        closeTutorialModal();
      }
    });
    if (rangeBtn) rangeBtn.addEventListener('click', () => {
      GameAudio.uiClick();
      closeTutorialModal();
      GameEngine.start('range', null, 'shooting_range');
    });
    const liveBootBtn = document.getElementById('btn-tut-live-bootcamp');
    if (liveBootBtn) liveBootBtn.addEventListener('click', () => {
      GameAudio.uiClick();
      closeTutorialModal();
      if (GameEngine.startTutorial) GameEngine.startTutorial();
    });
    if (replayBtn) replayBtn.addEventListener('click', () => {
      GameAudio.uiClick();
      const setModal = document.getElementById('settings-modal');
      if (setModal) setModal.classList.add('hidden');
      if (GameEngine.startTutorial) GameEngine.startTutorial();
      else openTutorialModal(true);
    });
  }

    // ==================== v216: RED-ONLY COLLECTION HALL (仅收录最高级大红典藏) ====================
    let currentCollectionFilter = 'all';
    let selectedHallRelicId = null;

    const collectionMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let collectionPreview = null;
    let collectionPreviewUnavailable = false;

    function renderCollectionShowcase(stage, item) {
      if (collectionPreviewUnavailable || !window.createSafeWebGLRenderer || !window.GameModels?.createCollectionShowcase) return;
      if (!collectionPreview) {
        const canvas = document.createElement('canvas');
        canvas.className = 'chs-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        const device = window.SZ_DEVICE || {};
        const renderer = window.createSafeWebGLRenderer({ canvas, alpha: true, antialias: !device.isMobile });
        if (!renderer) {
          collectionPreviewUnavailable = true;
          return;
        }
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.setSize(device.isLowEnd ? 192 : 320, device.isLowEnd ? 192 : 320, false);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 12);
        camera.position.set(1.36, 1.34, 2.95);
        camera.lookAt(0, 0.46, 0);
        const key = new THREE.DirectionalLight(0xffecce, 2.35);
        key.position.set(2, 4, 3);
        const fill = new THREE.DirectionalLight(0x66ddff, 1.65);
        fill.position.set(-3, 2, -1);
        scene.add(new THREE.HemisphereLight(0xdbefff, 0x505369, 1.75), key, fill);

        const preview = { canvas, scene, showcase: null, itemId: '', frame: 0, last: 0, visible: false };
        const draw = now => {
          preview.frame = 0;
          if (!preview.visible || !preview.showcase || renderer.getContext().isContextLost()) return;
          const interval = device.isLowEnd ? 1000 / 24 : 1000 / 30;
          const elapsed = now - preview.last;
          if (!preview.last || elapsed >= interval - 1) {
            if (preview.last && !collectionMotion?.matches) {
              preview.showcase.exhibit.rotation.y += Math.min(elapsed / 1000, 0.08) * 0.20;
            }
            preview.last = now;
            renderer.render(scene, camera);
            canvas.classList.add('chs-rendered');
          }
          if (!collectionMotion?.matches) preview.frame = requestAnimationFrame(draw);
        };
        preview.refresh = () => {
          cancelAnimationFrame(preview.frame);
          preview.last = 0;
          preview.frame = preview.visible ? requestAnimationFrame(draw) : 0;
        };
        canvas.addEventListener('webglcontextlost', event => {
          event.preventDefault();
          canvas.classList.remove('chs-rendered');
        });
        canvas.addEventListener('webglcontextrestored', preview.refresh);
        collectionMotion?.addEventListener?.('change', preview.refresh);
        new IntersectionObserver(([entry]) => {
          preview.visible = entry.isIntersecting;
          preview.refresh();
        }).observe(canvas);
        collectionPreview = preview;
      }

      const preview = collectionPreview;
      if (preview.itemId !== item.id) {
        if (preview.showcase) {
          const oldStand = preview.showcase.stand;
          const ownedResources = new Set();
          oldStand.traverse(node => {
            if (node.geometry && !node.userData.sharedGeo && !node.geometry.userData.sharedGeo) ownedResources.add(node.geometry);
            if (node.material) [].concat(node.material).forEach(material => ownedResources.add(material));
          });
          preview.scene.remove(oldStand);
          ownedResources.forEach(resource => resource.dispose());
        }
        preview.showcase = GameModels.createCollectionShowcase(item);
        preview.scene.add(preview.showcase.stand);
        preview.itemId = item.id;
        preview.canvas.classList.remove('chs-rendered');
      }
      stage.prepend(preview.canvas);
      preview.refresh();
    }

    function renderCollectionTab() {
      const grid = document.getElementById('collection-grid');
      const pedRow = document.getElementById('collection-pedestals-row');
      const spotlightEl = document.getElementById('collection-hall-spotlight');
      if (!grid || !window.GameData || !Array.isArray(GameData.LOOT_ITEMS)) return;

      const save = GameStorage.get();
      if (!save.lootCollection || typeof save.lootCollection !== 'object') save.lootCollection = {};
      if (!Array.isArray(save.stash)) save.stash = [];

      // Only Supreme Red (传说大红) items can be exhibited & stored in the Red Collection Hall
      const redLoot = GameData.LOOT_ITEMS
        .filter(it => it.rarity === 'red')
        .sort((a, b) => (b.value || 0) - (a.value || 0));

      const stashCountMap = {};
      save.stash.forEach(st => {
        if (st && st.id && !st.gearType && resolveItemRarity(st).key === 'red') {
          stashCountMap[st.id] = (stashCountMap[st.id] || 0) + 1;
        }
      });

      const totalCount = redLoot.length;
      let unlockedCount = 0;
      let totalDeposited = 0;
      let totalVaultValue = 0;

      redLoot.forEach(item => {
        const rec = save.lootCollection[item.id];
        if (rec && ((rec.count || 0) > 0 || (rec.deposited || 0) > 0)) {
          unlockedCount++;
          const dep = rec.deposited || 0;
          totalDeposited += dep;
          totalVaultValue += dep * (item.value || 0);
        }
      });

      const pct = totalCount ? Math.round((unlockedCount / totalCount) * 100) : 0;
      const progText = document.getElementById('col-progress-text');
      const progFill = document.getElementById('col-progress-fill');
      const vaultStats = document.getElementById('col-vault-stats');
      const subBadge = document.querySelector('#tab-collection .col-sub-badge');
      const allFilterBtn = document.querySelector('#collection-filter-bar button[data-col-filter="all"]');
      if (subBadge) subBadge.textContent = `仅收录最高级大红 · ${totalCount} 件传说典藏`;
      if (allFilterBtn) allFilterBtn.textContent = `全部大红 (${totalCount})`;
      if (progText) progText.textContent = `大红典藏：${unlockedCount} / ${totalCount} (${pct}%)`;
      if (progFill) progFill.style.width = `${pct}%`;
      if (vaultStats) vaultStats.textContent = `馆藏大红：${totalDeposited} 件 · 馆藏总估值：✦${totalVaultValue.toLocaleString()}`;

      // Actions shared across Hall Spotlight, Alcoves & Cards
      const depositRedById = (id) => {
        const itemDef = redLoot.find(it => it.id === id);
        if (!itemDef) return;
        const sIdx = save.stash.findIndex(st => st && st.id === id && !st.gearType && resolveItemRarity(st).key === 'red');
        if (sIdx === -1) return;
        save.stash.splice(sIdx, 1);
        if (!save.lootCollection[id]) {
          save.lootCollection[id] = { count: 1, deposited: 0, firstAt: Date.now(), pinned: false };
        }
        save.lootCollection[id].deposited = (save.lootCollection[id].deposited || 0) + 1;
        selectedHallRelicId = id;
        GameStorage.save();
        GameAudio.lootReveal('red');
        refreshLobby();
        renderCollectionTab();
      };

      const withdrawRedById = (id) => {
        const rec = save.lootCollection[id];
        const itemDef = redLoot.find(it => it.id === id);
        if (!rec || (rec.deposited || 0) <= 0 || !itemDef) return;
        rec.deposited -= 1;
        selectedHallRelicId = id;
        GameStorage.addItemToStash({
          id: itemDef.id,
          name: itemDef.name,
          icon: itemDef.icon,
          w: itemDef.w || 1,
          h: itemDef.h || 1,
          value: itemDef.value || 100000,
          rarity: 'red',
          firVerified: true,
          exchangeBought: false
        }, false);
        GameStorage.save();
        GameAudio.uiClick();
        refreshLobby();
        renderCollectionTab();
      };

      // Enter 3D Collection Hall & Visitor Bar Buttons
      const enterHallBtn = document.getElementById('btn-enter-3d-hall');
      if (enterHallBtn) {
        enterHallBtn.onclick = () => {
          GameAudio.uiClick();
          enterMy3DCollectionHall();
        };
      }
      const arrCabBtn = document.getElementById('btn-col-arrange-cabinets');
      if (arrCabBtn) {
        arrCabBtn.onclick = () => {
          GameAudio.uiClick();
          openHallCabinetModal(-1);
        };
      }
      const colFriendsBtn = document.getElementById('btn-col-open-friends');
      if (colFriendsBtn) {
        colFriendsBtn.onclick = () => {
          GameAudio.uiClick();
          openFriendsModal();
        };
      }
      const visitBtn = document.getElementById('btn-visit-hall-code');
      const visitInp = document.getElementById('hall-visit-code');
      if (visitBtn) {
        visitBtn.onclick = () => {
          GameAudio.uiClick();
          visitCollectionHallByCode(visitInp ? visitInp.value : '');
        };
      }

      // One-click deposit Red Relics from stash
      const depAllBtn = document.getElementById('btn-col-deposit-all');
      if (depAllBtn) {
        depAllBtn.onclick = () => {
          let moved = 0;
          const newlyDeposited = [];
          redLoot.forEach(item => {
            const sIdx = save.stash.findIndex(st => st && st.id === item.id && !st.gearType && resolveItemRarity(st).key === 'red');
            if (sIdx !== -1) {
              save.stash.splice(sIdx, 1);
              if (!save.lootCollection[item.id]) {
                save.lootCollection[item.id] = { count: 1, deposited: 0, firstAt: Date.now(), pinned: false };
              }
              save.lootCollection[item.id].deposited = (save.lootCollection[item.id].deposited || 0) + 1;
              moved++;
              newlyDeposited.push(item.name);
            }
          });
          if (moved === 0) {
            GameAudio.uiClick();
            return alert('仓库中没有可入藏的【红·传说大红】珍宝！本收藏大厅仅收录最高级红色典藏。');
          }
          GameStorage.save();
          GameAudio.lootReveal('red');
          refreshLobby();
          renderCollectionTab();
          alert(`🏛️ 已将 ${moved} 件传说大红典藏迎入收藏大厅：${newlyDeposited.join('、')}！`);
        };
      }

      // Grand Hall Spotlight Console
      if (!selectedHallRelicId || !redLoot.some(it => it.id === selectedHallRelicId)) {
        const firstLit = redLoot.find(it => save.lootCollection[it.id] && ((save.lootCollection[it.id].deposited || 0) > 0 || (save.lootCollection[it.id].count || 0) > 0));
        const crown = redLoot.find(it => it.id === 'eclipse_crown');
        selectedHallRelicId = (firstLit || crown || redLoot[0])?.id || null;
      }
      if (spotlightEl && selectedHallRelicId) {
        const spItem = redLoot.find(it => it.id === selectedHallRelicId) || redLoot[0];
        if (spItem) {
          const spRec = save.lootCollection[spItem.id];
          const spDep = (spRec && spRec.deposited) || 0;
          const spCnt = (spRec && spRec.count) || 0;
          const spStash = stashCountMap[spItem.id] || 0;
          const spUnlocked = spDep > 0 || spCnt > 0;
          const spThumb = buildItemThumbHtml(spItem, spItem.w || 2, spItem.h || 2, 'spot_' + spItem.id);
          spotlightEl.innerHTML = `
            <div class="chs-stage ${spUnlocked ? 'lit' : 'locked'}">
              <div class="chs-fallback-base" aria-hidden="true"></div>
              <div class="chs-icon">${spThumb}</div>
            </div>
            <div class="chs-info">
              <div class="chs-title">
                <span class="rarity-tag r-red">红 · 最高级传说</span>
                <span>${spItem.name}</span>
              </div>
              <div class="chs-desc">${escHtml(spItem.desc || '这件传说大红尚未留下任何收藏记录，等待行者从断层战区中带出它的传奇。')}</div>
              <div class="chs-metrics">
                <span>占格 <b>${spItem.w || 1}×${spItem.h || 1}</b></span>
                <span>单件估值 <b style="color:#ffd038;">✦${(spItem.value || 0).toLocaleString()}</b></span>
                <span>大厅馆藏 <b style="color:#ff3b4e;">×${spDep}</b></span>
                <span>仓库待入藏 <b style="color:#00f0ff;">×${spStash}</b></span>
              </div>
              <div class="chs-actions">
                <button id="btn-hall-3d" class="btn-amber sm">🔍 360° 3D 检视大红</button>
                ${spStash > 0 ? `<button id="btn-hall-deposit" class="btn-outline sm" style="border-color:#ff3b4e;color:#ff6b7d;">📥 入藏大厅 (余 ${spStash})</button>` : ''}
                ${spDep > 0 ? `<button id="btn-hall-withdraw" class="btn-outline sm">📤 取回仓库</button>` : ''}
              </div>
            </div>`;
          renderCollectionShowcase(spotlightEl.querySelector('.chs-stage'), spItem);
          const b3d = spotlightEl.querySelector('#btn-hall-3d');
          if (b3d) b3d.onclick = () => openItem3DInspect(spItem);
          const bDep = spotlightEl.querySelector('#btn-hall-deposit');
          if (bDep) bDep.onclick = () => depositRedById(spItem.id);
          const bWit = spotlightEl.querySelector('#btn-hall-withdraw');
          if (bWit) bWit.onclick = () => withdrawRedById(spItem.id);
        }
      }

      // Render ALL Red Relics as illuminated Museum Alcove Pedestals
      if (pedRow) {
        pedRow.innerHTML = redLoot.map((item, idx) => {
          const rec = save.lootCollection[item.id];
          const dep = (rec && rec.deposited) || 0;
          const cnt = (rec && rec.count) || 0;
          const isLit = dep > 0 || cnt > 0;
          const isFocus = item.id === selectedHallRelicId;
          const thumbHtml = buildItemThumbHtml(item, item.w || 1, item.h || 1, 'ped_' + item.id);
          return `
            <div class="pedestal-card rarity-red ${isLit ? 'hall-lit' : 'hall-locked'} ${isFocus ? 'hall-focus' : ''}" data-ped-id="${item.id}" title="点击聚焦大厅展台 · 再次点击 3D 观赏">
              <span class="pedestal-slot-tag">${isLit ? `🏛️ 展台 #${idx + 1}` : `🔒 未解锁 #${idx + 1}`}</span>
              <div class="pedestal-icon">${thumbHtml}</div>
              <div class="pedestal-name">${item.name}</div>
              <div class="pedestal-val" style="color:#ff3b4e;"><span class="rarity-tag r-red">红</span> ✦${(item.value || 0).toLocaleString()}</div>
              <div style="font-size:10.5px;color:${isLit ? '#ffd0d8' : '#64748b'};">${dep > 0 ? `大厅馆藏 ×${dep}` : (isLit ? `已解锁 · 累获 ×${cnt}` : '待断层突袭发掘')}</div>
              <div class="pedestal-base-ring"></div>
            </div>`;
        }).join('');
        if (window.GameModels && GameModels.hydrateItemThumbs) {
          GameModels.hydrateItemThumbs(pedRow, wrap => {
            const rawKey = String(wrap.dataset.thumbKey || '').replace(/^ped_/, '');
            return redLoot.find(it => it.id === rawKey);
          });
        }
        pedRow.querySelectorAll('.pedestal-card[data-ped-id]').forEach(card => {
          card.addEventListener('click', () => {
            const pid = card.dataset.pedId;
            const item = redLoot.find(it => it.id === pid);
            if (!item) return;
            if (selectedHallRelicId === pid) {
              openItem3DInspect(item);
            } else {
              selectedHallRelicId = pid;
              GameAudio.uiClick();
              renderCollectionTab();
            }
          });
        });
      }

      // Bind Red Hall Filter Bar
      const filterBar = document.getElementById('collection-filter-bar');
      if (filterBar) {
        if (!['all', 'deposited', 'stash', 'locked'].includes(currentCollectionFilter)) currentCollectionFilter = 'all';
        filterBar.querySelectorAll('.col-filter-btn').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.colFilter === currentCollectionFilter);
          btn.onclick = () => {
            GameAudio.uiClick();
            currentCollectionFilter = btn.dataset.colFilter || 'all';
            renderCollectionTab();
          };
        });
      }

      const filtered = redLoot.filter(item => {
        const rec = save.lootCollection[item.id];
        const inSt = stashCountMap[item.id] || 0;
        if (currentCollectionFilter === 'deposited') return rec && (rec.deposited || 0) > 0;
        if (currentCollectionFilter === 'stash') return inSt > 0;
        if (currentCollectionFilter === 'locked') return !rec && inSt === 0;
        return true;
      });

      if (!filtered.length) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:36px 12px;color:var(--muted);font-size:13px;">当前筛选下暂无大红珍宝，快去「🌌 断层突袭」摸大红充实红色收藏大厅吧！</div>`;
        return;
      }

      grid.innerHTML = filtered.map(item => {
        const rec = save.lootCollection[item.id];
        const deposited = (rec && rec.deposited) || 0;
        const count = (rec && rec.count) || 0;
        const unlocked = deposited > 0 || count > 0;
        const inStash = stashCountMap[item.id] || 0;
        const colThumbHtml = buildItemThumbHtml(item, item.w || 1, item.h || 1, item.id);
        return `
          <div class="col-item-card rarity-red ${unlocked ? '' : 'locked'} ${item.id === selectedHallRelicId ? 'hall-focus' : ''}">
            <div class="col-item-top">
              <div class="col-item-icon">${colThumbHtml}</div>
                <div class="col-item-meta">
                <div class="col-item-name" title="${item.name}">${item.name}</div>
                <div class="col-item-desc" title="${escHtml(item.desc || '')}">${escHtml((item.desc || '').slice(0, 42))}${(item.desc || '').length > 42 ? '…' : ''}</div>
                <div class="col-item-sub">
                  <span class="rarity-tag r-red">红 · 传说</span>
                  <span>${item.w || 1}×${item.h || 1}</span>
                  <span style="color:#ffd038;">✦${(item.value || 0).toLocaleString()}</span>
                </div>
              </div>
            </div>
            <div class="col-item-badges">
              ${unlocked ? `<span class="col-pill">累获 ×${Math.max(count, deposited)}</span>` : ''}
              ${deposited > 0 ? `<span class="col-pill vault">大厅 ×${deposited}</span>` : ''}
              ${inStash > 0 ? `<span class="col-pill stash-avail">仓库可入藏 ×${inStash}</span>` : ''}
              ${!unlocked && inStash === 0 ? `<span class="col-pill locked-pill">🔒 未获取</span>` : ''}
            </div>
            <div class="col-item-actions">
              <button data-col-3d="${item.id}" title="360° 观赏 3D 模型">3D</button>
              <button data-col-focus="${item.id}">展台聚焦</button>
              ${inStash > 0 ? `<button class="btn-deposit" data-col-deposit="${item.id}">入藏大厅</button>` : ''}
              ${deposited > 0 ? `<button class="btn-withdraw" data-col-withdraw="${item.id}">取回</button>` : ''}
            </div>
          </div>`;
      }).join('');
      if (window.GameModels && GameModels.hydrateItemThumbs) {
        GameModels.hydrateItemThumbs(grid, wrap => redLoot.find(it => it.id === wrap.dataset.thumbKey));
      }

      grid.querySelectorAll('button[data-col-3d]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = redLoot.find(it => it.id === btn.getAttribute('data-col-3d'));
          if (item) openItem3DInspect(item);
        });
      });
      grid.querySelectorAll('button[data-col-focus]').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedHallRelicId = btn.dataset.colFocus;
          GameAudio.uiClick();
          renderCollectionTab();
        });
      });
      grid.querySelectorAll('button[data-col-deposit]').forEach(btn => {
        btn.addEventListener('click', () => depositRedById(btn.dataset.colDeposit));
      });
      grid.querySelectorAll('button[data-col-withdraw]').forEach(btn => {
        btn.addEventListener('click', () => withdrawRedById(btn.dataset.colWithdraw));
      });
    }

    // 3D Item Inspect Showcase Modal (360° interactive turntable for every item!)
    let item3DRenderer = null, item3DScene = null, item3DCamera = null, item3DMesh = null, item3DRaf = 0;
    let item3DDragging = false, item3DLastX = 0, item3DLastY = 0;
    function openItem3DInspect(item) {
      if (!item || !window.THREE || !window.GameModels || !GameModels.createItem3DModel) return;
      const modal = document.getElementById('item-3d-inspect-modal');
      const canvas = document.getElementById('item-3d-canvas');
      const titleEl = document.getElementById('item-3d-title');
      const metaEl = document.getElementById('item-3d-meta');
      if (!modal || !canvas) return;
      const rInfo = (GameData.RARITIES && GameData.RARITIES[item.rarity]) || { name: '物品', color: '#2cf4ff' };
      if (titleEl) titleEl.innerHTML = `<span style="color:${rInfo.color};">[${rInfo.name}]</span> ${item.name}`;
      if (metaEl) metaEl.textContent = `占格 ${item.w || 1}×${item.h || 1} · 估值 ✦${(item.value || 0).toLocaleString()}`;
      modal.classList.remove('hidden');
      GameAudio.uiClick();

      if (!item3DRenderer) {
        const dev = window.SZ_DEVICE || {};
        item3DRenderer = window.createSafeWebGLRenderer
          ? window.createSafeWebGLRenderer({ canvas, alpha: true, antialias: !dev.isMobile })
          : new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !dev.isMobile });
        if (!item3DRenderer) return;
        canvas.addEventListener('webglcontextlost', e => e.preventDefault());
        item3DRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        item3DRenderer.toneMappingExposure = 1.04;
        item3DRenderer.setPixelRatio(dev.isLowEnd ? 1.0 : (dev.isMobile ? Math.min(window.devicePixelRatio || 1, 1.25) : Math.min(window.devicePixelRatio || 1, 2)));
        item3DScene = new THREE.Scene();
        if (!dev.isLowEnd && GameModels.createStudioEnvMap) item3DScene.environment = GameModels.createStudioEnvMap(item3DRenderer);
        item3DCamera = new THREE.PerspectiveCamera(36, 1.5, 0.05, 30);
        item3DCamera.position.set(0.55, 0.58, 1.55);
        item3DCamera.lookAt(0, 0.24, 0);
        item3DScene.add(new THREE.HemisphereLight(0xf0f8ff, 0x2a4066, 1.55));
        const keyL = new THREE.DirectionalLight(0xffffff, 1.65);
        keyL.position.set(2.4, 3.8, 3.0);
        item3DScene.add(keyL);
        const fillL = new THREE.DirectionalLight(0x88ccff, 0.95);
        fillL.position.set(-2.2, 1.8, 2.2);
        item3DScene.add(fillL);
        const rimL = new THREE.DirectionalLight(0x2cf4ff, 1.15);
        rimL.position.set(-2.5, 1.4, -2.0);
        item3DScene.add(rimL);
        const ped = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.44, 32),
          new THREE.MeshBasicMaterial({ color: 0x2cf4ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
        );
        ped.rotation.x = -Math.PI / 2;
        ped.position.y = 0.02;
        item3DScene.add(ped);

        const stage = document.getElementById('item-3d-stage');
        if (stage) {
          stage.style.touchAction = 'none';
          stage.addEventListener('pointerdown', e => { item3DDragging = true; item3DLastX = e.clientX; item3DLastY = e.clientY; });
          window.addEventListener('pointerup', () => { item3DDragging = false; });
          window.addEventListener('pointermove', e => {
            if (!item3DDragging || !item3DMesh) return;
            const isVL = !!(window.isVirtualLandscape && window.isVirtualLandscape());
            const rawDx = e.clientX - item3DLastX;
            const rawDy = e.clientY - item3DLastY;
            const dx = isVL ? rawDy : rawDx;
            const dy = isVL ? -rawDx : rawDy;
            item3DMesh.rotation.y += dx * 0.015;
            item3DMesh.rotation.x = Math.max(-0.8, Math.min(0.8, item3DMesh.rotation.x + dy * 0.012));
            item3DLastX = e.clientX; item3DLastY = e.clientY;
          });
        }
      }
      const rect = canvas.parentElement.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width || 380));
      const h = Math.max(200, Math.round(rect.height || 260));
      item3DRenderer.setSize(w, h, false);
      item3DCamera.aspect = w / h;
      item3DCamera.updateProjectionMatrix();

      if (item3DMesh) item3DScene.remove(item3DMesh);
      const rawModel = GameModels.createItem3DModel(item);
      const isLongGun = !!(item.unlockWeaponId || item.gearType === 'weapon');
      if (isLongGun) rawModel.rotation.y = Math.PI * 0.44;
      rawModel.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(rawModel);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.01);
      const fitScale = (isLongGun ? 0.88 : 0.74) / maxDim;
      rawModel.scale.multiplyScalar(fitScale);
      rawModel.position.set(-center.x * fitScale, -center.y * fitScale + 0.30, -center.z * fitScale);
      const pivot = new THREE.Group();
      pivot.add(rawModel);
      pivot.userData.spinParts = (rawModel.userData && rawModel.userData.spinParts) || [];
      item3DMesh = pivot;
      item3DScene.add(item3DMesh);

      cancelAnimationFrame(item3DRaf);
      let lastT = performance.now();
      const tick = now => {
        if (modal.classList.contains('hidden')) return;
        const dt = Math.min(0.05, (now - lastT) / 1000);
        lastT = now;
        if (item3DMesh) {
          if (!item3DDragging) item3DMesh.rotation.y += dt * 0.9;
          const sp = item3DMesh.userData && item3DMesh.userData.spinParts;
          if (Array.isArray(sp)) {
            sp.forEach(p => {
              if (!p || !p.mesh) return;
              if (p.sx) p.mesh.rotation.x += dt * p.sx;
              if (p.sy) p.mesh.rotation.y += dt * p.sy;
              if (p.sz) p.mesh.rotation.z += dt * p.sz;
            });
          }
        }
        item3DRenderer.render(item3DScene, item3DCamera);
        item3DRaf = requestAnimationFrame(tick);
      };
      item3DRaf = requestAnimationFrame(tick);
    }

    // S1 Seasonal Safe Container Protocol Modal
    function openSafeboxModal() {
      const modal = document.getElementById('safebox-modal');
      if (!modal) return;
      renderSafeboxModal();
      modal.classList.remove('hidden');
    }

    function renderSafeboxModal() {
      const grid = document.getElementById('safebox-tiers-grid');
      if (!grid || !GameData.SAFE_CONTAINERS || !GameData.getSafeBoxProgress) return;
      const save = GameStorage.get();
      const p = GameData.getSafeBoxProgress(save);
      const seasonId = GameData.CURRENT_SEASON || 'S1';
      const tiers = ['safe_2x2', 'safe_2x3', 'safe_3x3'];
      const orderRank = { safe_2x2: 0, safe_2x3: 1, safe_3x3: 2 };
      const curRank = orderRank[p.ownedTier] || 0;

      grid.innerHTML = tiers.map((tid, idx) => {
        const cfg = GameData.SAFE_CONTAINERS[tid];
        const owned = curRank >= idx;
        const active = p.ownedTier === tid;
        let milestoneHtml = '<div class="sb-prog-line ok">默认配备 · 全赛季有效</div>';
        let canClaim = false;
        if (tid === 'safe_2x3') {
          canClaim = p.canClaim2x3;
          milestoneHtml = `
            <div class="sb-prog-line ${p.bpLv >= 10 ? 'ok' : ''}">手册 Lv.${p.bpLv}/10</div>
            <div class="sb-prog-line ${p.extRp >= 300 ? 'ok' : ''}">或 突袭 ${p.extRp}/300 RP</div>`;
        } else if (tid === 'safe_3x3') {
          canClaim = p.canClaim3x3;
          const freeOk = (p.extCount >= 8 && p.kills >= 25 && p.codexCount >= 15);
          milestoneHtml = `
            <div class="sb-prog-line ${freeOk ? 'ok' : ''}">撤离 ${p.extCount}/8 · 击杀 ${p.kills}/25 · 图鉴 ${p.codexCount}/15</div>
            <div class="sb-prog-line ${(p.bpPro && p.bpLv >= 25) ? 'ok' : ''}">或 进阶手册 Lv.${p.bpLv}/25</div>`;
        }
        const slots = cfg.cols * cfg.rows;
        const cellsHtml = Array.from({ length: slots }, () => '<span></span>').join('');
        let actionsHtml = `<div class="sb-owned-badge">${active ? '✓ 当前穿戴' : '✓ 已解锁'}</div>`;
        if (!owned) {
          actionsHtml = `
            <div class="sb-card-btns">
              <button class="btn-outline sm" data-sb-claim="${tid}" ${canClaim ? '' : 'disabled'} style="${canClaim ? 'border-color:#18ffa8;color:#18ffa8;' : 'opacity:0.48;'}">${canClaim ? '🎁 达标免费领' : '未达条件'}</button>
              <button class="btn-amber sm" data-sb-buy="${tid}">${seasonId} 开通 (◈${cfg.seasonDiamonds})</button>
            </div>`;
        }
        return `
          <div class="sb-tier-card ${active ? 'active' : ''}" style="border-color:${active ? cfg.color : 'rgba(255,255,255,0.1)'};">
            <div class="sb-card-head">
              <b style="color:${cfg.color};">${cfg.name}</b>
              <span class="sb-slot-count">${slots}格</span>
            </div>
            <div class="sb-mini-grid" style="grid-template-columns:repeat(${cfg.cols}, 18px);">${cellsHtml}</div>
            <div class="sb-milestones">${milestoneHtml}</div>
            ${actionsHtml}
          </div>`;
      }).join('');

      grid.querySelectorAll('button[data-sb-claim]').forEach(btn => {
        btn.addEventListener('click', () => {
          const tid = btn.dataset.sbClaim;
          const s = GameStorage.get();
          const prog = GameData.getSafeBoxProgress(s);
          if (tid === 'safe_2x3' && !prog.canClaim2x3) return;
          if (tid === 'safe_3x3' && !prog.canClaim3x3) return;
          s.safeContainerId = tid;
          s.safeBoxSeason = GameData.CURRENT_SEASON || 'S1';
          GameStorage.save();
          GameAudio.lootReveal(tid === 'safe_3x3' ? 'red' : 'gold');
          renderSafeboxModal();
          refreshLobby();
        });
      });
      grid.querySelectorAll('button[data-sb-buy]').forEach(btn => {
        btn.addEventListener('click', () => {
          const tid = btn.dataset.sbBuy;
          const cfg = GameData.SAFE_CONTAINERS[tid];
          if (!cfg) return;
          const s = GameStorage.get();
          if ((s.diamonds || 0) < cfg.seasonDiamonds) {
            return alert(`◈ 蚀晶不足！开通 ${GameData.CURRENT_SEASON || 'S1'} 赛季【${cfg.name}】需 ◈${cfg.seasonDiamonds} 蚀晶。`);
          }
          s.diamonds -= cfg.seasonDiamonds;
          s.safeContainerId = tid;
          s.safeBoxSeason = GameData.CURRENT_SEASON || 'S1';
          GameStorage.save();
          GameAudio.lootReveal(tid === 'safe_3x3' ? 'red' : 'gold');
          renderSafeboxModal();
          refreshLobby();
        });
      });
    }

    // Tutorial replay button, reward modal, first-launch live 3D tutorial & mobile auto-update!
    window.addEventListener('DOMContentLoaded', () => {
      const sbClose = document.getElementById('btn-safebox-close');
      const sbModal = document.getElementById('safebox-modal');
      if (sbClose && sbModal) sbClose.addEventListener('click', () => sbModal.classList.add('hidden'));
      const i3Close = document.getElementById('btn-item-3d-close');
      const i3Modal = document.getElementById('item-3d-inspect-modal');
      if (i3Close && i3Modal) i3Close.addEventListener('click', () => { i3Modal.classList.add('hidden'); cancelAnimationFrame(item3DRaf); });
      const openCareerBtn = document.getElementById('btn-open-career');
      const careerModal = document.getElementById('career-stats-modal');
      const careerClose = document.getElementById('btn-career-close');
      const careerGrid = document.getElementById('career-stats-grid');
      if (careerClose && careerModal) careerClose.addEventListener('click', () => careerModal.classList.add('hidden'));
      if (openCareerBtn && careerModal && careerGrid) {
        openCareerBtn.addEventListener('click', () => {
          GameAudio.uiClick();
          const s = GameStorage.get();
          const c = s.career || { kills: 0, deaths: 0, raids: 0, extractions: 0, bestLootValue: 0 };
          const kd = c.deaths > 0 ? (c.kills / c.deaths).toFixed(2) : (c.kills || 0).toFixed(2);
          const extRate = c.raids > 0 ? Math.round((c.extractions / c.raids) * 100) + '%' : '0%';
          const sb = (GameData.getActiveSafeContainer ? GameData.getActiveSafeContainer(s) : (GameData.SAFE_CONTAINERS && GameData.SAFE_CONTAINERS[s.safeContainerId || 'safe_2x2'])) || { name: '2×2 基础安全箱' };
          const cards = [
            { t: '⚔️ 生涯总击杀 / 阵亡', v: `${c.kills || 0} / ${c.deaths || 0}`, c: '#2cf4ff' },
            { t: '🎯 综合 K/D 比率', v: kd, c: '#18ffa8' },
            { t: '🌌 断层突袭撤离率', v: `${extRate} (${c.extractions || 0}/${c.raids || 0})`, c: '#ffd038' },
            { t: '💎 历史最肥一局带出', v: `✦ ${(c.bestLootValue || 0).toLocaleString()}`, c: '#ff5ca8' },
            { t: '🔐 当前安全箱等级', v: sb.name, c: '#c070ff' },
            { t: '🎖️ 赛季手册等级', v: `Lv.${(GameData.getBattlePassProgress ? GameData.getBattlePassProgress((s.battlePass && s.battlePass.xp) || 0).lv : 1)} / 50`, c: '#38a8ff' }
          ];
          careerGrid.innerHTML = cards.map(x => `
            <div style="padding:10px;border-radius:8px;background:rgba(12,24,42,0.92);border:1px solid ${x.c}44;">
              <div style="font-size:11px;color:#8cb2d8;margin-bottom:4px;">${x.t}</div>
              <div style="font-size:15px;font-weight:900;color:${x.c};">${x.v}</div>
            </div>`).join('');
          careerModal.classList.remove('hidden');
        });
      }

      const replayTutBtn = document.getElementById('btn-replay-tutorial');
      if (replayTutBtn) {
        replayTutBtn.addEventListener('click', () => {
          GameAudio.uiClick();
          if (GameEngine.startTutorial) GameEngine.startTutorial();
          else openTutorialModal(true);
        });
      }
      const tutOkBtn = document.getElementById('btn-tut-reward-ok');
      const tutPlayFirstBtn = document.getElementById('btn-tut-play-first');
      const tutModal = document.getElementById('tutorial-reward-modal');
      if (tutOkBtn && tutModal) {
        tutOkBtn.addEventListener('click', () => {
          GameAudio.uiClick();
          tutModal.classList.add('hidden');
          refreshLobby();
        });
      }
      if (tutPlayFirstBtn && tutModal) {
        tutPlayFirstBtn.addEventListener('click', () => {
          GameAudio.uiClick();
          tutModal.classList.add('hidden');
          if (activeHubZone === 'duel') applyLockedMode('extraction');
          refreshLobby();
          if (window.__grantStarterKit) window.__grantStarterKit();
          const quickBtn = document.getElementById('btn-quick-solo-home');
          if (quickBtn) quickBtn.click();
        });
      }
      const onboardModal = document.getElementById('onboarding-invite-modal');
      const onboardStartBtn = document.getElementById('btn-onboard-start');
      const onboardLaterBtn = document.getElementById('btn-onboard-later');
      if (onboardStartBtn && onboardModal) {
        onboardStartBtn.addEventListener('click', () => {
          GameAudio.uiClick();
          onboardModal.classList.add('hidden');
          if (window.GameEngine && GameEngine.startTutorial) GameEngine.startTutorial();
        });
      }
      if (onboardLaterBtn && onboardModal) {
        onboardLaterBtn.addEventListener('click', () => {
          GameAudio.uiClick();
          const reward = GameStorage.awardTutorialRewards(true);
          onboardModal.classList.add('hidden');
          refreshLobby();
          if (reward.basic) showUiToast('见面礼已到账：25,000 断层币和三张战备券。大厅「继续特训」随时能回来练', 'success');
        });
      }

      // Mobile / APK / PWA Automatic Overwrite & OTA Hot-Update Engine (Zero Uninstall Required!)
      // 僅在「已有舊版 SW 控制中（hadSwController === true）」且新 SW 接管時才重整，避免新玩家首次進站安裝 SW 時被強制刷白屏打斷登入
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker) {
        const hadSwController = !!navigator.serviceWorker.controller;
        let reloaded = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!hadSwController || reloaded) return;
          reloaded = true;
          // 对局中不强制重整，回到大厅再更新
          const go = () => (GameEngine.isRunning() ? setTimeout(go, 4000) : window.location.reload());
          go();
        });
      }
      const localBuild = (GameData && GameData.APP_BUILD) || 1;
      const verCheckUrl = (location.protocol === 'https:' || location.protocol === 'http:')
        ? './version.json?t=' + Date.now()
        : 'https://eclipse-echo-cn.ryanuu46.workers.dev/version.json?t=' + Date.now();
      fetch(verCheckUrl, { cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then(info => {
          if (!info || !info.build || info.build <= localBuild) return;
          const modal = document.getElementById('auto-update-modal');
          const notesEl = document.getElementById('auto-update-notes');
          const otaBtn = document.getElementById('btn-update-ota');
          const apkBtn = document.getElementById('btn-update-apk');
          const laterBtn = document.getElementById('btn-update-later');
          if (!modal) return;
          if (notesEl) notesEl.textContent = `检测到最新云端版本 Build #${info.build}（当前 #${localBuild}）！\n${info.notes || '已优化性能与新增玩法，直接覆盖更新无需删除旧版！'}`;
          if (otaBtn) otaBtn.onclick = () => {
            if (window.forceRefreshLatestBuild) window.forceRefreshLatestBuild(info.build);
            else window.location.replace((info.liveUrl || 'https://sector-zero-game.onrender.com/') + '?v=' + info.build + '&t=' + Date.now());
          };
          if (apkBtn) apkBtn.onclick = () => {
            window.open(info.apkUrl || 'https://sector-zero-game.onrender.com/SectorZero.apk', '_blank');
          };
          if (laterBtn) laterBtn.onclick = () => modal.classList.add('hidden');
          modal.classList.remove('hidden');
        })
        .catch(() => {});
    });

  // ==================== 3D COLLECTION HALL ENTRY & FRIENDS SYSTEM ====================
  let _friendsActiveTab = 'friends';
  let _friendsCache = { friends: [], incoming: [], outgoing: [], hallInvites: [] };
  let _activeHallInviteToast = null;

  function _apiOrigin() {
    if (window.GameNet && GameNet.getFastestHttpOrigin) return GameNet.getFastestHttpOrigin();
    if (location.protocol === 'https:' || location.protocol === 'http:') return location.origin;
    return 'https://eclipse-echo-cn.ryanuu46.workers.dev';
  }

  const HALL_CABINET_LABELS = [
    '👑 中央核心展柜',
    '左翼玻璃展柜 #1', '左翼玻璃展柜 #2', '左翼玻璃展柜 #3',
    '右翼玻璃展柜 #4', '右翼玻璃展柜 #5', '右翼玻璃展柜 #6'
  ];

  function getNormalizedHallSlots(save) {
    const redLoot = (window.GameData && Array.isArray(GameData.LOOT_ITEMS) ? GameData.LOOT_ITEMS : [])
      .filter(it => it && it.rarity === 'red')
      .sort((a, b) => (b.value || 0) - (a.value || 0));
    if (save && Array.isArray(save.hallSlots) && save.hallSlots.length === 7) {
      return save.hallSlots.map(id => String(id || ''));
    }
    return HALL_CABINET_LABELS.map((_, idx) => (redLoot[idx] ? redLoot[idx].id : ''));
  }

  function buildMyHallData() {
    const save = GameStorage.get();
    const redLoot = (window.GameData && Array.isArray(GameData.LOOT_ITEMS) ? GameData.LOOT_ITEMS : [])
      .filter(it => it && it.rarity === 'red');
    const col = (save && save.lootCollection) || {};
    return {
      hostUid: (window.GameAuth && GameAuth.getUid && GameAuth.getUid()) || 0,
      hostName: (save && save.nickname) || '星蚀行者',
      slotItems: getNormalizedHallSlots(save),
      redItems: redLoot.map(it => ({
        id: it.id,
        deposited: Number((col[it.id] && col[it.id].deposited) || 0)
      }))
    };
  }

  let _pendingHallCabDraft = [];
  let _hallCabFocusIdx = -1;

  function renderHallCabinetModalGrid() {
    const grid = document.getElementById('hall-cabinet-slots-grid');
    if (!grid) return;
    const save = GameStorage.get();
    const col = (save && save.lootCollection) || {};
    const redLoot = (window.GameData && Array.isArray(GameData.LOOT_ITEMS) ? GameData.LOOT_ITEMS : [])
      .filter(it => it && it.rarity === 'red')
      .sort((a, b) => (b.value || 0) - (a.value || 0));

    grid.innerHTML = HALL_CABINET_LABELS.map((label, idx) => {
      const curId = _pendingHallCabDraft[idx] || '';
      const optsHtml = `<option value="">-- 空置展柜 --</option>` + redLoot.map(it => {
        const dep = Number((col[it.id] && col[it.id].deposited) || 0);
        const tag = dep > 0 ? `【红·已藏×${dep}】` : '【未入藏】';
        return `<option value="${it.id}" ${curId === it.id ? 'selected' : ''}>${tag} ${it.name} (✦${(it.value || 0).toLocaleString()})</option>`;
      }).join('');
      const cls = `hall-cab-slot${idx === 0 ? ' is-hero' : ''}${idx === _hallCabFocusIdx ? ' is-focus' : ''}`;
      return `
        <div class="${cls}">
          <div class="hall-cab-title"><span>${label}</span><span style="font-size:10.5px;color:#94a3b8;">槽位 #${idx + 1}</span></div>
          <select class="cyber-select" data-hall-cab-idx="${idx}">${optsHtml}</select>
        </div>`;
    }).join('');

    grid.querySelectorAll('select[data-hall-cab-idx]').forEach(sel => {
      sel.addEventListener('change', () => {
        const i = Number(sel.dataset.hallCabIdx);
        _pendingHallCabDraft[i] = sel.value || '';
      });
    });
  }

  function openHallCabinetModal(focusIdx = -1) {
    const modal = document.getElementById('hall-cabinet-modal');
    if (!modal) return;
    const save = GameStorage.get();
    _pendingHallCabDraft = getNormalizedHallSlots(save);
    _hallCabFocusIdx = Number.isInteger(focusIdx) ? focusIdx : -1;
    renderHallCabinetModalGrid();
    modal.classList.remove('hidden');
  }

  // 突袭还没打完就去参观会按阵亡结算，所以先挡下来；邀请会留在好友列表里
  function canLeaveForHall() {
    if (!GameEngine.isRunning()) return true;
    if (GameEngine.leaveTerms().kind === 'lost') {
      showUiToast('突袭还没打完，现在离开会丢装备。结束后到「好友 → 大厅邀请」进入', 'warn');
      return false;
    }
    GameEngine.stopToLobby();
    return true;
  }

  function enterMy3DCollectionHall(inviteUidAfter = 0) {
    if (!canLeaveForHall()) return;
    const hallData = buildMyHallData();
    const fModal = document.getElementById('friends-modal');
    if (fModal) fModal.classList.add('hidden');
    if (window.GameNet && GameNet.isConnected && GameNet.isConnected()) {
      window.__pendingHallInviteUid = Number(inviteUidAfter) || 0;
      window.__requestedMatchMode = 'hall';
      window.__pendingHallData = hallData;
      GameNet.createRoom('hall', `${hallData.hostName}的收藏展示室`, 'collection_hall', 8, { hallData });
    } else {
      if (inviteUidAfter) {
        showUiToast('⚠️ 当前未连接联机服务器，已先为你开启单人离线 3D 收藏展示室。', 'warn');
      }
      GameEngine.start('hall', null, 'collection_hall', { hallData });
    }
  }

  function visitCollectionHallByCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return alert('请输入 4 位好友收藏大厅房号！');
    if (!window.GameNet || !GameNet.isConnected || !GameNet.isConnected()) {
      return alert('⚠️ 请先确保已连接联机服务器再前往好友收藏大厅！');
    }
    if (!canLeaveForHall()) return;
    const fModal = document.getElementById('friends-modal');
    if (fModal) fModal.classList.add('hidden');
    window.__requestedMatchMode = 'hall';
    GameNet.joinRoom(code, 'hall', 'collection_hall', 8);
  }

  async function sendHallInviteToUid(targetUid, roomIdOverride = '') {
    const tok = window.GameAuth && GameAuth.getToken ? GameAuth.getToken() : '';
    if (!tok) return alert('请先登录后再邀请好友！');
    const activeInfo = window.GameEngine && GameEngine.getActiveHallInfo ? GameEngine.getActiveHallInfo() : null;
    const roomId = roomIdOverride || (activeInfo && activeInfo.roomId) || '';
    if (!roomId) {
      return enterMy3DCollectionHall(targetUid);
    }
    try {
      const resp = await fetch(_apiOrigin() + '/api/friends/invite-hall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tok, targetUid, roomId })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok) {
        showUiToast('✅ ' + (data.message || '已发送收藏大厅参观邀请！'), 'success');
      } else {
        showUiToast('⚠️ ' + (data.message || '发送邀请失败'), 'warn');
      }
    } catch {
      showUiToast('⚠️ 网络请求失败，无法发送大厅邀请', 'warn');
    }
  }

  async function refreshFriendsData(renderNow = false) {
    const tok = window.GameAuth && GameAuth.getToken ? GameAuth.getToken() : '';
    const badge = document.getElementById('friends-badge');
    if (!tok) {
      if (badge) badge.classList.add('hidden');
      if (renderNow) renderFriendsModalBody();
      return;
    }
    try {
      const resp = await fetch(_apiOrigin() + '/api/friends/list?token=' + encodeURIComponent(tok));
      const data = await resp.json().catch(() => null);
      GameData.sanitizePayload(data);
      if (resp.ok && data && data.ok) {
        _friendsCache = {
          myUid: data.myUid,
          myNickname: data.myNickname,
          friends: data.friends || [],
          incoming: data.incoming || [],
          outgoing: data.outgoing || [],
          hallInvites: data.hallInvites || []
        };
        const totalAlerts = _friendsCache.incoming.length + _friendsCache.hallInvites.length;
        if (badge) {
          badge.textContent = String(totalAlerts);
          badge.classList.toggle('hidden', totalAlerts <= 0);
        }
        if (renderNow) renderFriendsModalBody();
        if (typeof renderLobbySquadDock === 'function') renderLobbySquadDock();
      }
    } catch { }
  }

  function renderUserSearchCard(u) {
    const onlineDot = `<span class="friend-online-dot ${u.online ? 'on' : ''}"></span>`;
    let actionBtn = '';
    if (u.relation === 'friend') {
      actionBtn = `<span style="font-size:11px;color:#18ffa8;font-weight:800;">✓ 已是好友</span>`;
    } else if (u.relation === 'out') {
      actionBtn = `<span style="font-size:11px;color:#ffd038;">已发送申请</span>`;
    } else {
      actionBtn = `<button class="btn-amber sm" data-add-uid="${u.uid}">➕ 加好友</button>`;
    }
    return `
      <div class="friend-row">
        <div class="friend-row-info">
          <div class="friend-row-name">${onlineDot} <span>${escHtml(u.nickname)}</span> <span class="friend-uid-pill">UID:${escHtml(u.uid)}</span></div>
          <div class="friend-row-meta">${u.online ? '🟢 在线' : '⚪ 离线'} · 大红馆藏 ${u.redCount || 0}/7 · 排位 ${pts100(u.rankPoints)}</div>
        </div>
        <div class="friend-row-actions">${actionBtn}</div>
      </div>`;
  }

  function renderFriendsModalBody() {
    const nickEl = document.getElementById('friends-my-nick');
    const uidEl = document.getElementById('friends-my-uid');
    const cFr = document.getElementById('ftab-cnt-friends');
    const cReq = document.getElementById('ftab-cnt-req');
    const cInv = document.getElementById('ftab-cnt-inv');
    const cont = document.getElementById('friends-list-container');
    const save = GameStorage.get();
    const myUid = (window.GameAuth && GameAuth.getUid && GameAuth.getUid()) || _friendsCache.myUid || 0;
    if (nickEl) nickEl.textContent = (save && save.nickname) || _friendsCache.myNickname || '未登录';
    if (uidEl) uidEl.textContent = myUid ? `UID:${myUid}` : '游客模式';
    if (cFr) cFr.textContent = String(_friendsCache.friends.length);
    if (cReq) cReq.textContent = String(_friendsCache.incoming.length);
    if (cInv) cInv.textContent = String(_friendsCache.hallInvites.length);

    document.querySelectorAll('#friends-modal .friends-tabs .subtab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.ftab === _friendsActiveTab);
    });
    if (!cont) return;

    const tok = window.GameAuth && GameAuth.getToken ? GameAuth.getToken() : '';
    if (!tok) {
      cont.innerHTML = `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:13px;">请先登录账号，即可通过 UID 或唯一昵称添加好友并互访 3D 红色收藏大厅！</div>`;
      return;
    }

    if (_friendsActiveTab === 'friends') {
      if (!_friendsCache.friends.length) {
        cont.innerHTML = `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:13px;">暂无好友，请在上方输入好友 UID 或昵称搜索添加！</div>`;
        return;
      }
      cont.innerHTML = _friendsCache.friends.map(f => `
        <div class="friend-row">
          <div class="friend-row-info">
            <div class="friend-row-name">
              <span class="friend-online-dot ${f.online ? 'on' : ''}"></span>
              <span>${escHtml(f.nickname)}</span>
              <span class="friend-uid-pill">UID:${escHtml(f.uid)}</span>
            </div>
            <div class="friend-row-meta">${f.inHallRoomId ? `🏛️ 正在收藏大厅 [${escHtml(f.inHallRoomId)}]` : (f.online ? '🟢 在线' : '⚪ 离线')} · 大红馆藏 ${f.redCount || 0}/7</div>
          </div>
          <div class="friend-row-actions">
            ${f.inHallRoomId ? `<button class="btn-primary-glow sm-btn" data-visit-room="${escHtml(f.inHallRoomId)}">🚪 去参观</button>` : ''}
            <button class="btn-amber sm" data-invite-hall-uid="${escHtml(f.uid)}">🏛️ 邀进大厅</button>
            <button class="btn-outline sm" data-remove-uid="${escHtml(f.uid)}" style="color:#ff8a9b;border-color:rgba(255,77,102,0.4);">删除</button>
          </div>
        </div>`).join('');
    } else if (_friendsActiveTab === 'requests') {
      const inList = _friendsCache.incoming || [];
      const outList = _friendsCache.outgoing || [];
      if (!inList.length && !outList.length) {
        cont.innerHTML = `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:13px;">暂无待处理的好友申请</div>`;
        return;
      }
      cont.innerHTML = inList.map(u => `
        <div class="friend-row">
          <div class="friend-row-info">
            <div class="friend-row-name"><span>${escHtml(u.nickname)}</span> <span class="friend-uid-pill">UID:${escHtml(u.uid)}</span></div>
            <div class="friend-row-meta">请求添加你为好友 · 大红 ${u.redCount || 0}/7</div>
          </div>
          <div class="friend-row-actions">
            <button class="btn-amber sm" data-resp-uid="${escHtml(u.uid)}" data-resp-act="accept">✅ 同意</button>
            <button class="btn-outline sm" data-resp-uid="${escHtml(u.uid)}" data-resp-act="reject">拒绝</button>
          </div>
        </div>`).join('') + outList.map(u => `
        <div class="friend-row" style="opacity:0.75;">
          <div class="friend-row-info">
            <div class="friend-row-name"><span>${escHtml(u.nickname)}</span> <span class="friend-uid-pill">UID:${escHtml(u.uid)}</span></div>
            <div class="friend-row-meta">⏳ 已发出申请，等待对方通过</div>
          </div>
        </div>`).join('');
    } else {
      const invs = _friendsCache.hallInvites || [];
      if (!invs.length) {
        cont.innerHTML = `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:13px;">暂无收藏大厅邀请</div>`;
        return;
      }
      cont.innerHTML = invs.map(inv => `
        <div class="friend-row">
          <div class="friend-row-info">
            <div class="friend-row-name">🏛️ <span>${escHtml(inv.hostName)}</span> <span class="friend-uid-pill">UID:${escHtml(inv.hostUid)}</span></div>
            <div class="friend-row-meta">邀请参观红色收藏大厅 [房号 ${escHtml(inv.roomId)}] · 大红 ${inv.redCount || 0}/${inv.totalRed || 7}</div>
          </div>
          <div class="friend-row-actions">
            <button class="btn-primary-glow sm-btn" data-visit-room="${escHtml(inv.roomId)}">🚪 立即参观</button>
          </div>
        </div>`).join('');
    }

    cont.querySelectorAll('button[data-visit-room]').forEach(b => {
      b.onclick = () => {
        GameAudio.uiClick();
        visitCollectionHallByCode(b.dataset.visitRoom);
      };
    });
    cont.querySelectorAll('button[data-invite-hall-uid]').forEach(b => {
      b.onclick = () => {
        GameAudio.uiClick();
        sendHallInviteToUid(Number(b.dataset.inviteHallUid));
      };
    });
    cont.querySelectorAll('button[data-remove-uid]').forEach(b => {
      b.onclick = async () => {
        const uid = Number(b.dataset.removeUid);
        const ok = await showUiConfirm(`确定要移除 UID:${uid} 的好友关系吗？`, { title: '移除好友', danger: true });
        if (!ok) return;
        await fetch(_apiOrigin() + '/api/friends/remove', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: tok, targetUid: uid })
        }).catch(() => {});
        refreshFriendsData(true);
      };
    });
    cont.querySelectorAll('button[data-resp-uid]').forEach(b => {
      b.onclick = async () => {
        const fromUid = Number(b.dataset.respUid);
        const action = b.dataset.respAct;
        const r = await fetch(_apiOrigin() + '/api/friends/respond', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: tok, fromUid, action })
        }).catch(() => null);
        const d = r ? await r.json().catch(() => ({})) : {};
        if (d.message) showUiToast(d.message, action === 'accept' ? 'success' : 'info');
        refreshFriendsData(true);
      };
    });
  }

  function openFriendsModal() {
    const modal = document.getElementById('friends-modal');
    if (!modal) return;
    const sr = document.getElementById('friends-search-results');
    if (sr) sr.classList.add('hidden');
    modal.classList.remove('hidden');
    refreshFriendsData(true);
  }

  function refreshFriendsBadge() {
    refreshFriendsData(false);
  }

  function initFriendsSystem() {
    if (initFriendsSystem._bound) return;
    initFriendsSystem._bound = true;
    const openBtn = document.getElementById('btn-open-friends');
    const closeBtn = document.getElementById('btn-close-friends');
    const modal = document.getElementById('friends-modal');
    const searchInp = document.getElementById('friends-search-input');
    const searchBtn = document.getElementById('btn-friends-search');
    const searchRes = document.getElementById('friends-search-results');
    const enterHallBtn = document.getElementById('btn-friends-enter-hall');
    const myUidPill = document.getElementById('friends-my-uid');

    if (openBtn) openBtn.addEventListener('click', () => { GameAudio.uiClick(); openFriendsModal(); });
    if (closeBtn && modal) closeBtn.addEventListener('click', () => { GameAudio.uiClick(); modal.classList.add('hidden'); });
    if (enterHallBtn) enterHallBtn.addEventListener('click', () => { GameAudio.uiClick(); enterMy3DCollectionHall(); });

    const cabModal = document.getElementById('hall-cabinet-modal');
    const cabClose = document.getElementById('btn-close-hall-cabinets');
    const cabAuto = document.getElementById('btn-cab-auto-fill');
    const cabClear = document.getElementById('btn-cab-clear-all');
    const cabSave = document.getElementById('btn-cab-save');
    if (cabClose && cabModal) cabClose.addEventListener('click', () => { GameAudio.uiClick(); cabModal.classList.add('hidden'); });
    if (cabAuto) cabAuto.addEventListener('click', () => {
      GameAudio.uiClick();
      const save = GameStorage.get();
      const col = (save && save.lootCollection) || {};
      const ownedRed = (window.GameData && Array.isArray(GameData.LOOT_ITEMS) ? GameData.LOOT_ITEMS : [])
        .filter(it => it && it.rarity === 'red' && Number((col[it.id] && col[it.id].deposited) || 0) > 0)
        .sort((a, b) => (b.value || 0) - (a.value || 0));
      _pendingHallCabDraft = HALL_CABINET_LABELS.map((_, idx) => (ownedRed[idx] ? ownedRed[idx].id : ''));
      renderHallCabinetModalGrid();
    });
    if (cabClear) cabClear.addEventListener('click', () => {
      GameAudio.uiClick();
      _pendingHallCabDraft = HALL_CABINET_LABELS.map(() => '');
      renderHallCabinetModalGrid();
    });
    if (cabSave) cabSave.addEventListener('click', () => {
      GameAudio.uiClick();
      const save = GameStorage.get();
      save.hallSlots = _pendingHallCabDraft.slice(0, 7);
      GameStorage.save();
      if (cabModal) cabModal.classList.add('hidden');
      if (window.GameEngine && GameEngine.getMode && GameEngine.getMode() === 'hall' && GameEngine.refreshHallShowcase) {
        GameEngine.refreshHallShowcase(buildMyHallData());
      } else if (document.getElementById('tab-collection')?.classList.contains('active')) {
        refreshLobby();
      }
      showUiToast('✅ 展示柜陈列已更新！', 'success');
    });
    if (myUidPill) {
      myUidPill.addEventListener('click', () => {
        const uid = window.GameAuth && GameAuth.getUid ? GameAuth.getUid() : 0;
        if (uid && navigator.clipboard) {
          navigator.clipboard.writeText(String(uid)).catch(() => {});
          showUiToast(`📋 已复制我的 UID：${uid}`, 'success');
        }
      });
    }

    document.querySelectorAll('#friends-modal .friends-tabs .subtab-btn').forEach(b => {
      b.addEventListener('click', () => {
        GameAudio.uiClick();
        _friendsActiveTab = b.dataset.ftab || 'friends';
        renderFriendsModalBody();
      });
    });

    const doSearch = async () => {
      const tok = window.GameAuth && GameAuth.getToken ? GameAuth.getToken() : '';
      if (!tok) return alert('请先登录后再搜索添加好友！');
      const q = (searchInp ? searchInp.value : '').trim();
      if (!q || !searchRes) return;
      searchRes.classList.remove('hidden');
      searchRes.innerHTML = `<div style="font-size:12px;color:var(--cyan);">🔍 正在检索 UID / 全服唯一昵称...</div>`;
      try {
        const resp = await fetch(_apiOrigin() + `/api/friends/search?token=${encodeURIComponent(tok)}&q=${encodeURIComponent(q)}`);
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok || !Array.isArray(data.results) || data.results.length === 0) {
          searchRes.innerHTML = `<div style="font-size:12px;color:#94a3b8;">未找到匹配「${escHtml(q)}」的玩家，请核对 UID 或昵称。</div>`;
          return;
        }
        searchRes.innerHTML = data.results.map(renderUserSearchCard).join('');
        searchRes.querySelectorAll('button[data-add-uid]').forEach(btn => {
          btn.onclick = async () => {
            const uid = btn.dataset.addUid;
            const r = await fetch(_apiOrigin() + '/api/friends/request', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: tok, query: uid })
            }).catch(() => null);
            const d = r ? await r.json().catch(() => ({})) : {};
            showUiToast(d.message || '已处理', (r && r.ok) ? 'success' : 'warn');
            doSearch();
            refreshFriendsData(true);
          };
        });
      } catch {
        searchRes.innerHTML = `<div style="font-size:12px;color:var(--red);">搜索失败，请检查网络连接。</div>`;
      }
    };
    if (searchBtn) searchBtn.addEventListener('click', doSearch);
    if (searchInp) searchInp.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

    const toastEl = document.getElementById('hall-invite-toast');
    const toastTxt = document.getElementById('hall-invite-toast-text');
    const acceptBtn = document.getElementById('btn-hall-invite-accept');
    const dismissBtn = document.getElementById('btn-hall-invite-dismiss');
    if (acceptBtn) {
      acceptBtn.addEventListener('click', () => {
        if (toastEl) toastEl.classList.add('hidden');
        if (_activeHallInviteToast && _activeHallInviteToast.roomId) visitCollectionHallByCode(_activeHallInviteToast.roomId);
      });
    }
    if (dismissBtn && toastEl) {
      dismissBtn.addEventListener('click', () => toastEl.classList.add('hidden'));
    }

    if (window.GameNet && GameNet.on) {
      GameNet.on('friend_event', ev => {
        if (ev && ev.event === 'request') {
          showUiToast(`👋 「${ev.fromNickname}」(UID:${ev.fromUid}) 请求添加你为好友！`, 'info');
        } else if (ev && ev.event === 'accepted') {
          showUiToast(`🎉 「${ev.byNickname}」已同意你的好友申请！`, 'success');
        }
        refreshFriendsData(true);
      });
      GameNet.on('hall_invite', inv => {
        _activeHallInviteToast = inv;
        if (toastTxt) {
          toastTxt.textContent = `🏛️ 好友「${inv.hostName}」(UID:${inv.hostUid}) 邀请你参观红色收藏大厅 [房号 ${inv.roomId} · 大红 ${inv.redCount || 0}/${inv.totalRed || 7}]`;
        }
        if (toastEl) toastEl.classList.remove('hidden');
        refreshFriendsData(true);
      });
    }
    refreshFriendsData(false);
  }

  return { init, refreshLobby, syncGmPortalVisibility, applyMobileLayout, openRenameModal, openTutorialModal, promptFirstTimeOnboarding, openModeGateway, applyLockedMode, openRaidInventory, closeRaidInventoryUI, openItem3DInspect, openFriendsModal, openHallCabinetModal, refreshFriendsBadge, showResult, showLeftRaid, toast: showUiToast, confirm: showUiConfirm, prompt: showUiPrompt };
})();
