(() => {
  const SPEND_COURT_ORIGIN = 'https://spend-court.cloud.run';
  const REGRET_RADAR_ORIGIN = 'https://regretradar.org';
  const RATES_TO_TWD = { TWD: 1, HKD: 4.15, CNY: 4.45, USD: 32.5, JPY: 0.215 };
  const SKIP_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'TEXTAREA',
    'INPUT',
    'SELECT',
    'OPTION',
    'CODE',
    'PRE',
    'SVG',
  ]);

  const DEFAULT_SETTINGS = {
    enabled: true,
    wageMode: 'monthly',
    wageAmount: 42000,
    wageCurrency: 'TWD',
    hoursPerDay: 8,
    daysPerMonth: 22,
    displayMode: 'append', // 'append' | 'replace'
    checkoutGuard: true,
    checkoutCountdownSec: 5,
    minPriceTwd: 100,
    disabledHosts: [],
    savedTwd: 0,
    savedMinutes: 0,
    savedCount: 0,
  };

  const ROASTS = [
    '冷靜想想：買完拆箱的快樂只有 15 分鐘，但加班的痛苦是一整天。',
    '你確定是「真的需要」，還是純粹今天上班太累想報復性消費？',
    '這東西不買明天地球一樣轉，但你的戶頭會多出一筆安全感。',
    '先放進冷凍庫 24 小時，如果明天睡醒就忘了，代表你根本不需要它！',
    '問問下個月看信用卡帳單的自己，他會感謝你現在踩煞車嗎？',
  ];

  const CHECKOUT_BUTTON_REGEX =
    /^(?:去買單|立即購買|直接購買|馬上購買|前往結帳|去結帳|結帳|確認結帳|提交訂單|下單|加入購物車並結帳|buy\s*now|proceed\s*to\s*checkout|checkout|place\s*(?:your\s*)?order)$/i;

  const CHECKOUT_CONTAINS_REGEX =
    /(?:去買單|立即購買|直接購買|前往結帳|去結帳|確認結帳|提交訂單|proceed\s*to\s*checkout|buy\s*now|place\s*your\s*order)/i;

  const PRICE_REGEX =
    /(?:(NT\$|NTD|TWD|HK\$|US\$|USD|JP¥|JPY|RMB|¥|￥|\$)\s*([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?))|(?:([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]{2,7})\s*(元|塊))/g;

  const SPLIT_SYMBOL_REGEX = /^(NT\$|NTD|TWD|HK\$|US\$|USD|JP¥|JPY|RMB|¥|￥|\$)$/i;
  const SPLIT_NUM_REGEX = /^([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]{2,7}(?:\.[0-9]{1,2})?)$/;

  let settings = { ...DEFAULT_SETTINGS };
  let activePopover = null;
  let activeOverlay = null;
  let scanTimer = null;
  let bypassCheckoutUntil = 0;

  function isHostDisabled() {
    if (!settings.enabled) return true;
    const host = (location.hostname || '').toLowerCase();
    return (settings.disabledHosts || []).some((h) => String(h).toLowerCase() === host);
  }

  function detectCurrency(symbol) {
    const s = String(symbol || '').toUpperCase();
    if (s.includes('HK')) return 'HKD';
    if (s.includes('US')) return 'USD';
    if (s.includes('JP')) return 'JPY';
    if (s === '¥' || s === '￥' || s === 'RMB') return 'CNY';
    if (
      s === '$' &&
      /\.com(\/|$)/.test(location.hostname) &&
      !/shopee|pchome|momo|books|ruten|yahoo|etmall|rakuten|coupang/.test(location.hostname)
    ) {
      return 'USD';
    }
    return 'TWD';
  }

  function getHourlyTwd(cfg) {
    const rate = RATES_TO_TWD[cfg.wageCurrency] || 1;
    const baseTwd = Math.max(1, Number(cfg.wageAmount || 42000) * rate);
    const hpd = Math.max(1, Number(cfg.hoursPerDay || 8));
    const dpm = Math.max(1, Number(cfg.daysPerMonth || 22));
    if (cfg.wageMode === 'hourly') return baseTwd;
    if (cfg.wageMode === 'daily') return baseTwd / hpd;
    return baseTwd / (hpd * dpm);
  }

  function formatWorkTime(priceTwd, cfg) {
    const hourly = getHourlyTwd(cfg);
    const hpd = Math.max(1, Number(cfg.hoursPerDay || 8));
    const dpm = Math.max(1, Number(cfg.daysPerMonth || 22));
    const totalMinutes = Math.max(1, Math.round((priceTwd / hourly) * 60));
    const minsPerDay = hpd * 60;
    const days = Math.floor(totalMinutes / minsPerDay);
    const rem = totalMinutes % minsPerDay;
    const hours = Math.floor(rem / 60);
    const mins = rem % 60;
    let label = '';
    if (days >= 1) {
      label = hours > 0 ? `${days}天${hours}小時` : `${days}天班`;
    } else if (hours >= 1) {
      label = mins >= 10 ? `${hours}h${mins}m` : `${hours}小時`;
    } else {
      label = `${mins}分鐘`;
    }
    const pctOfMonth = Math.min(999, Math.round((totalMinutes / (minsPerDay * dpm)) * 1000) / 10);
    const tenYearEtf = Math.round(priceTwd * Math.pow(1.07, 10));
    return { totalMinutes, label, pctOfMonth, tenYearEtf };
  }

  function getCleanPageTitle() {
    return (
      (document.title || '')
        .replace(/\s*[-|｜_–—].*$/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60) || '購物車猶豫商品'
    );
  }

  function buildCourtUrl(title, price, currency, rawText, workLabel) {
    const params = new URLSearchParams({
      action: 'create',
      title: title || getCleanPageTitle(),
      currency: currency || 'TWD',
      reason: `剛剛逛網站看到 ${rawText}，換算成我的真實薪水要賣命上班 ${workLabel}，拜託各位判官開庭幫我決定買不買！`,
    });
    if (price > 0) params.set('price', String(Math.round(price)));
    return `${SPEND_COURT_ORIGIN}/?${params.toString()}`;
  }

  function recordSavedDecision(title, info) {
    const nextSavedTwd = (Number(settings.savedTwd) || 0) + Math.round(info.priceTwd);
    const nextSavedMinutes = (Number(settings.savedMinutes) || 0) + info.totalMinutes;
    const nextSavedCount = (Number(settings.savedCount) || 0) + 1;
    settings.savedTwd = nextSavedTwd;
    settings.savedMinutes = nextSavedMinutes;
    settings.savedCount = nextSavedCount;
    chrome.storage.sync.set({
      savedTwd: nextSavedTwd,
      savedMinutes: nextSavedMinutes,
      savedCount: nextSavedCount,
    });
    try {
      chrome.runtime.sendMessage({
        type: 'SC_RECORD_SAVED',
        entry: {
          id: `save_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: title || getCleanPageTitle(),
          rawText: info.rawText,
          priceTwd: Math.round(info.priceTwd),
          workMinutes: info.totalMinutes,
          workLabel: info.label,
          host: location.hostname,
          savedAt: Date.now(),
        },
      });
    } catch {
      // Ignore if extension context reloaded
    }
    return nextSavedCount;
  }

  function freezeCurrentItem(title, info, waitHours) {
    const now = Date.now();
    const item = {
      id: `frz_${now}_${Math.random().toString(36).slice(2, 6)}`,
      title: title || getCleanPageTitle(),
      rawText: info.rawText,
      price: info.price,
      currency: info.currency,
      priceTwd: Math.round(info.priceTwd),
      workMinutes: info.totalMinutes,
      workLabel: info.label,
      waitHours,
      createdAt: now,
      unlockAt: now + waitHours * 3600 * 1000,
      pageUrl: location.href,
      host: location.hostname,
      notified: false,
    };
    try {
      chrome.runtime.sendMessage({ type: 'SC_FREEZE_ITEM', item });
    } catch {
      // Ignore
    }
  }

  function closePopover() {
    if (activePopover) {
      activePopover.remove();
      activePopover = null;
    }
  }

  function closeOverlay() {
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
  }

  function openBadgePopover(anchor, info) {
    closePopover();
    const rect = anchor.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'sc-pb-popover';
    const topPos = Math.min(window.innerHeight - 310, Math.max(12, rect.bottom + 8));
    const leftPos = Math.min(window.innerWidth - 300, Math.max(12, rect.left));
    pop.style.top = `${topPos}px`;
    pop.style.left = `${leftPos}px`;

    const pageTitle = getCleanPageTitle();
    const courtUrl = buildCourtUrl(pageTitle, info.price, info.currency, info.rawText, info.label);
    const radarUrl = `${REGRET_RADAR_ORIGIN}/?utm_source=spend_court_ext&q=${encodeURIComponent(pageTitle.slice(0, 30))}`;

    pop.innerHTML = `
      <div class="sc-pb-popover-title">⏱️ 這東西要上班 ${info.label}！</div>
      <div class="sc-pb-popover-meta">標價 ${info.rawText}（約 NT$${Math.round(info.priceTwd).toLocaleString('zh-TW')} · 燃燒本月 ${info.pctOfMonth}% 工時）</div>
      <div class="sc-pb-popover-etf">📈 忍住不買放 7% ETF，10 年滾成 <strong>NT$${info.tenYearEtf.toLocaleString('zh-TW')}</strong></div>
      <div class="sc-pb-popover-actions">
        <button type="button" class="sc-pb-btn sc-pb-btn-save">🛡️ 忍住不買！救回 ${info.label} 生命</button>
        <div class="sc-pb-row">
          <button type="button" class="sc-pb-btn sc-pb-btn-freeze" data-h="24">🧊 冷凍 24h</button>
          <button type="button" class="sc-pb-btn sc-pb-btn-freeze" data-h="72">🧊 冷凍 3 天</button>
        </div>
        <a href="${courtUrl}" target="_blank" rel="noopener noreferrer" class="sc-pb-btn sc-pb-btn-court">⚖️ 丟去「消費法庭」給網友公審 →</a>
        <div class="sc-pb-row">
          <a href="${radarUrl}" target="_blank" rel="noopener noreferrer" class="sc-pb-btn sc-pb-btn-radar">🏝️ 避雷島查評價</a>
          <button type="button" class="sc-pb-btn sc-pb-btn-close">關閉</button>
        </div>
      </div>
    `;

    pop.querySelector('.sc-pb-btn-save').addEventListener('click', (ev) => {
      const count = recordSavedDecision(pageTitle, info);
      ev.currentTarget.textContent = `✅ 已救回！累計忍住 ${count} 筆`;
      ev.currentTarget.disabled = true;
      setTimeout(closePopover, 1200);
    });

    pop.querySelectorAll('.sc-pb-btn-freeze').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        const hrs = Number(ev.currentTarget.getAttribute('data-h')) || 24;
        freezeCurrentItem(pageTitle, info, hrs);
        ev.currentTarget.textContent = `✅ 已冷凍 ${hrs}h`;
        setTimeout(closePopover, 1000);
      });
    });

    pop.querySelector('.sc-pb-btn-close').addEventListener('click', closePopover);
    document.body.appendChild(pop);
    activePopover = pop;
  }

  function findLargestPagePrice() {
    const badges = Array.from(document.querySelectorAll('.sc-pb-badge[data-sc-price-twd]'));
    let best = null;
    for (const b of badges) {
      const priceTwd = Number(b.getAttribute('data-sc-price-twd')) || 0;
      if (priceTwd <= 0) continue;
      if (!best || priceTwd > best.priceTwd) {
        best = {
          rawText: b.getAttribute('data-sc-raw') || `NT$${Math.round(priceTwd).toLocaleString('zh-TW')}`,
          price: Number(b.getAttribute('data-sc-price')) || priceTwd,
          currency: b.getAttribute('data-sc-currency') || 'TWD',
          priceTwd,
        };
      }
    }
    return best;
  }

  function openCheckoutPauseShield(targetEl) {
    closePopover();
    closeOverlay();

    const detected = findLargestPagePrice();
    const fallbackTwd = detected ? detected.priceTwd : 1500;
    const rawText = detected ? detected.rawText : '這筆購物車結帳';
    const price = detected ? detected.price : 1500;
    const currency = detected ? detected.currency : 'TWD';
    const work = formatWorkTime(fallbackTwd, settings);
    const info = { rawText, price, currency, priceTwd: fallbackTwd, ...work };
    const pageTitle = getCleanPageTitle();
    const courtUrl = buildCourtUrl(pageTitle, price, currency, rawText, work.label);
    const roast = ROASTS[Math.floor(Math.random() * ROASTS.length)];

    const overlay = document.createElement('div');
    overlay.className = 'sc-pb-overlay';
    const secTotal = Math.max(3, Math.min(15, Number(settings.checkoutCountdownSec) || 5));

    overlay.innerHTML = `
      <div class="sc-pb-modal" role="dialog" aria-modal="true" aria-label="結帳冷靜盾">
        <span class="sc-pb-modal-badge">✋ 消費法庭 · 結帳冷靜盾</span>
        <h2 class="sc-pb-modal-title">先停 ${secTotal} 秒！你真的需要現在結帳嗎？</h2>
        <div class="sc-pb-modal-hero">
          <div style="font-size:11px;opacity:.85;">${detected ? `偵測本頁最高金額 ${rawText} · 約等於你要賣命上班：` : '提醒你先想想這筆消費要上班多久：'}</div>
          <div class="sc-pb-modal-work">⏱️ ${detected ? work.label : '先深呼吸 5 秒'}</div>
          <div class="sc-pb-modal-sub">${detected ? `燃燒本月 ${work.pctOfMonth}% 工時 ｜ 若放 7% ETF 10 年滾成 NT$${work.tenYearEtf.toLocaleString('zh-TW')}` : '問自己：放進冷凍庫 24 小時後我還會想買嗎？'}</div>
          <div class="sc-pb-modal-roast">⚖️ 判官提醒：${roast}</div>
        </div>
        <div class="sc-pb-popover-actions">
          <button type="button" class="sc-pb-btn sc-pb-btn-save">🛡️ 踩煞車！不買了，救回 ${detected ? work.label : '這筆錢'}</button>
          <button type="button" class="sc-pb-btn sc-pb-btn-freeze">🧊 先冰進冷凍庫 24 小時（到期通知我）</button>
          <a href="${courtUrl}" target="_blank" rel="noopener noreferrer" class="sc-pb-btn sc-pb-btn-court">⚖️ 丟去「消費法庭」給網友公審 →</a>
        </div>
        <button type="button" class="sc-pb-proceed-btn" disabled>冷靜倒數 ${secTotal} 秒後可繼續結帳…</button>
      </div>
    `;

    const proceedBtn = overlay.querySelector('.sc-pb-proceed-btn');
    let left = secTotal;
    const timer = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(timer);
        proceedBtn.disabled = false;
        proceedBtn.textContent = '我已深思熟慮，繼續原本的結帳動作 →';
      } else {
        proceedBtn.textContent = `冷靜倒數 ${left} 秒後可繼續結帳…`;
      }
    }, 1000);

    const cleanup = () => {
      window.clearInterval(timer);
      closeOverlay();
    };

    overlay.querySelector('.sc-pb-btn-save').addEventListener('click', (ev) => {
      const count = recordSavedDecision(pageTitle, info);
      ev.currentTarget.textContent = `🎉 恭喜守住荷包！（累計救回 ${count} 筆）`;
      ev.currentTarget.disabled = true;
      setTimeout(cleanup, 1200);
    });

    overlay.querySelector('.sc-pb-btn-freeze').addEventListener('click', (ev) => {
      freezeCurrentItem(pageTitle, info, 24);
      ev.currentTarget.textContent = '🧊 已冰進冷凍庫 24h！時間到會跳通知提醒你';
      ev.currentTarget.disabled = true;
      setTimeout(cleanup, 1200);
    });

    proceedBtn.addEventListener('click', () => {
      cleanup();
      bypassCheckoutUntil = Date.now() + 8000;
      try {
        targetEl.click();
      } catch {
        // User can click again within 8s bypass window
      }
    });

    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay && left <= 0) {
        cleanup();
      }
    });

    document.body.appendChild(overlay);
    activeOverlay = overlay;
  }

  function createBadgeElement(info) {
    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className =
      settings.displayMode === 'replace' ? 'sc-pb-badge sc-pb-badge--replaced' : 'sc-pb-badge';
    badge.textContent = `⏱️ ${info.label}`;
    badge.title = `原價 ${info.rawText} · 相當於你上班 ${info.label}（點此看 10 年複利／冷凍／送公審）`;
    badge.setAttribute('data-sc-raw', info.rawText);
    badge.setAttribute('data-sc-price', String(info.price));
    badge.setAttribute('data-sc-currency', info.currency);
    badge.setAttribute('data-sc-price-twd', String(Math.round(info.priceTwd)));

    badge.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openBadgePopover(badge, info);
    });
    return badge;
  }

  function attachBadgeToPrice(parent, textNode, rawText, rawSymbol, rawNum) {
    const price = Number(String(rawNum).replaceAll(',', ''));
    if (!Number.isFinite(price) || price <= 0 || price > 10000000) return;

    const currency = detectCurrency(rawSymbol);
    const priceTwd = price * (RATES_TO_TWD[currency] || 1);
    const minPrice = Math.max(10, Number(settings.minPriceTwd) || 100);
    if (priceTwd < minPrice) return;

    const work = formatWorkTime(priceTwd, settings);
    const info = { rawText, price, currency, priceTwd, ...work };

    parent.setAttribute('data-sc-pb-done', '1');
    if (settings.displayMode === 'replace' && textNode) {
      parent.setAttribute('data-sc-pb-orig', textNode.nodeValue || '');
      textNode.nodeValue = (textNode.nodeValue || '').replace(rawText, '');
    }
    const badge = createBadgeElement(info);
    parent.appendChild(badge);
  }

  function processTextNode(textNode) {
    const parent = textNode.parentElement;
    if (!parent || SKIP_TAGS.has(parent.tagName)) return;
    if (parent.closest('.sc-pb-badge, .sc-pb-popover, .sc-pb-overlay, [data-sc-pb-done="1"]')) {
      return;
    }
    if (parent.isContentEditable) return;

    const text = (textNode.nodeValue || '').trim();
    if (!text || text.length > 80) return;

    // 1. Standard inline price match (e.g. "NT$1,290", "$590", "3,990元")
    PRICE_REGEX.lastIndex = 0;
    const match = PRICE_REGEX.exec(text);
    if (match) {
      const rawSymbol = match[1] || match[4] || 'NT$';
      const rawNum = match[2] || match[3] || '';
      attachBadgeToPrice(parent, textNode, match[0], rawSymbol, rawNum);
      return;
    }

    // 2. Split-DOM price match used by Shopee/momo/PChome: <span>NT$</span><span>1,290</span>
    if (SPLIT_SYMBOL_REGEX.test(text)) {
      const nextEl = parent.nextElementSibling;
      if (
        nextEl &&
        !nextEl.hasAttribute('data-sc-pb-done') &&
        !nextEl.querySelector('.sc-pb-badge')
      ) {
        const nextText = (nextEl.textContent || '').trim();
        if (SPLIT_NUM_REGEX.test(nextText)) {
          attachBadgeToPrice(nextEl, null, `${text}${nextText}`, text, nextText);
        }
      }
    }
  }

  function clearInjectedBadges() {
    closePopover();
    document.querySelectorAll('.sc-pb-badge').forEach((el) => el.remove());
    document.querySelectorAll('[data-sc-pb-done="1"]').forEach((el) => {
      const orig = el.getAttribute('data-sc-pb-orig');
      if (orig !== null && el.firstChild && el.firstChild.nodeType === Node.TEXT_NODE) {
        el.firstChild.nodeValue = orig;
      }
      el.removeAttribute('data-sc-pb-done');
      el.removeAttribute('data-sc-pb-orig');
    });
  }

  function scanPage() {
    if (isHostDisabled() || !document.body) return;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let current;
    let count = 0;
    while ((current = walker.nextNode()) && count < 4500) {
      count++;
      const val = current.nodeValue || '';
      if (
        (/[0-9]/.test(val) && /[\$¥￥元塊]|NT|HK|US|TW|JP/i.test(val)) ||
        SPLIT_SYMBOL_REGEX.test(val.trim())
      ) {
        nodes.push(current);
      }
    }
    for (const n of nodes) processTextNode(n);
  }

  function scheduleScan() {
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(scanPage, 420);
  }

  // Capture checkout clicks on shopping sites for the 5-second Pause Shield
  document.addEventListener(
    'click',
    (e) => {
      if (activePopover && !activePopover.contains(e.target)) {
        closePopover();
      }
      if (!settings.checkoutGuard || isHostDisabled() || activeOverlay) return;
      if (Date.now() < bypassCheckoutUntil) return;

      const target = e.target instanceof Element ? e.target.closest('button, a, [role="button"], input[type="submit"]') : null;
      if (!target || target.closest('.sc-pb-popover, .sc-pb-overlay, .sc-pb-badge')) return;

      const label = (
        target.textContent ||
        target.getAttribute('aria-label') ||
        target.getAttribute('value') ||
        ''
      )
        .replace(/\s+/g, ' ')
        .trim();
      if (!label || label.length > 28) return;

      if (CHECKOUT_BUTTON_REGEX.test(label) || CHECKOUT_CONTAINS_REGEX.test(label)) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        openCheckoutPauseShield(target);
      }
    },
    true
  );

  // Live refresh whenever user changes settings in popup (no page reload needed!)
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync') return;
    let shouldRescan = false;
    for (const [k, ch] of Object.entries(changes)) {
      settings[k] = ch.newValue;
      if (
        [
          'enabled',
          'wageMode',
          'wageAmount',
          'wageCurrency',
          'hoursPerDay',
          'daysPerMonth',
          'displayMode',
          'minPriceTwd',
          'disabledHosts',
        ].includes(k)
      ) {
        shouldRescan = true;
      }
    }
    if (shouldRescan) {
      clearInjectedBadges();
      if (!isHostDisabled()) {
        scanPage();
      }
    }
  });

  chrome.storage.sync.get(DEFAULT_SETTINGS, (stored) => {
    settings = { ...DEFAULT_SETTINGS, ...stored };
    scanPage();
    const observer = new MutationObserver(scheduleScan);
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  });
})();
