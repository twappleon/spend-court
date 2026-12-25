(() => {
  const SPEND_COURT_ORIGIN = 'https://spend-court.cloud.run';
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
    disabledHosts: [],
    savedTwd: 0,
    savedMinutes: 0,
    savedCount: 0,
  };

  let settings = { ...DEFAULT_SETTINGS };
  let activePopover = null;
  let scanTimer = null;

  const PRICE_REGEX =
    /(?:(NT\$|NTD|TWD|HK\$|US\$|USD|JP¥|JPY|RMB|¥|￥|\$)\s*([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?))|(?:([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]{2,7})\s*(元|塊))/g;

  function detectCurrency(symbol) {
    const s = String(symbol || '').toUpperCase();
    if (s.includes('HK')) return 'HKD';
    if (s.includes('US')) return 'USD';
    if (s.includes('JP')) return 'JPY';
    if (s === '¥' || s === '￥' || s === 'RMB') return 'CNY';
    if (s === '$' && /\.com(\/|$)/.test(location.hostname) && !/shopee|pchome|momo|books|ruten/.test(location.hostname)) {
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
    return { totalMinutes, label };
  }

  function closePopover() {
    if (activePopover) {
      activePopover.remove();
      activePopover = null;
    }
  }

  function openBadgePopover(anchor, info) {
    closePopover();
    const rect = anchor.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'sc-pb-popover';
    pop.style.top = `${Math.min(window.innerHeight - 190, Math.max(12, rect.bottom + 8))}px`;
    pop.style.left = `${Math.min(window.innerWidth - 284, Math.max(12, rect.left))}px`;

    const pageTitle = (document.title || '').replace(/\s*[-|｜].*$/, '').trim().slice(0, 60) || '購物車猶豫商品';
    const courtUrl = `${SPEND_COURT_ORIGIN}/?action=create&title=${encodeURIComponent(pageTitle)}&price=${encodeURIComponent(String(info.price))}&currency=${encodeURIComponent(info.currency)}&reason=${encodeURIComponent(`剛剛逛網站看到 ${info.rawText}，換算成我的薪水要賣命上班 ${info.label}，拜託各位判官幫我公審！`)}`;

    pop.innerHTML = `
      <div class="sc-pb-popover-title">⏱️ 這東西要上班 ${info.label}！</div>
      <div class="sc-pb-popover-meta">標價 ${info.rawText}（約 NT$${Math.round(info.priceTwd).toLocaleString('zh-TW')}）<br/>問自己：它值得你賣命上班這麼久嗎？</div>
      <div class="sc-pb-popover-actions">
        <button type="button" class="sc-pb-btn sc-pb-btn-save">🛡️ 忍住不買！救回 ${info.label} 生命</button>
        <a href="${courtUrl}" target="_blank" rel="noopener noreferrer" class="sc-pb-btn sc-pb-btn-court">⚖️ 丟去「消費法庭」給網友公審 →</a>
        <button type="button" class="sc-pb-btn sc-pb-btn-close">關閉</button>
      </div>
    `;

    pop.querySelector('.sc-pb-btn-save').addEventListener('click', () => {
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
      pop.querySelector('.sc-pb-btn-save').textContent = `✅ 已存進救回生命戰績（累計 ${nextSavedCount} 筆）`;
      setTimeout(closePopover, 1200);
    });
    pop.querySelector('.sc-pb-btn-close').addEventListener('click', closePopover);

    document.body.appendChild(pop);
    activePopover = pop;
  }

  function processTextNode(textNode) {
    const parent = textNode.parentElement;
    if (!parent || SKIP_TAGS.has(parent.tagName)) return;
    if (parent.closest('.sc-pb-badge, .sc-pb-popover, [data-sc-pb-done="1"]')) return;
    if (parent.isContentEditable) return;

    const text = textNode.nodeValue;
    if (!text || text.length > 80) return;

    PRICE_REGEX.lastIndex = 0;
    const match = PRICE_REGEX.exec(text);
    if (!match) return;

    const rawSymbol = match[1] || match[4] || 'NT$';
    const rawNum = (match[2] || match[3] || '').replaceAll(',', '');
    const price = Number(rawNum);
    if (!Number.isFinite(price) || price < 30 || price > 10000000) return;

    const currency = detectCurrency(rawSymbol);
    const priceTwd = price * (RATES_TO_TWD[currency] || 1);
    const { totalMinutes, label } = formatWorkTime(priceTwd, settings);

    parent.setAttribute('data-sc-pb-done', '1');

    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className =
      settings.displayMode === 'replace' ? 'sc-pb-badge sc-pb-badge--replaced' : 'sc-pb-badge';
    badge.textContent = `⏱️ ${label}`;
    badge.title = `原價 ${match[0]} · 相當於你上班 ${label}（點此送去消費法庭公審）`;

    badge.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openBadgePopover(badge, {
        rawText: match[0],
        price,
        currency,
        priceTwd,
        totalMinutes,
        label,
      });
    });

    if (settings.displayMode === 'replace') {
      textNode.nodeValue = text.replace(match[0], '');
    }
    parent.appendChild(badge);
  }

  function scanPage() {
    if (!settings.enabled) return;
    if ((settings.disabledHosts || []).includes(location.hostname)) return;
    if (!document.body) return;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let current;
    let count = 0;
    while ((current = walker.nextNode()) && count < 4000) {
      count++;
      if (/[0-9]/.test(current.nodeValue || '') && /[\$¥￥元塊]|NT|HK|US|TW|JP/i.test(current.nodeValue || '')) {
        nodes.push(current);
      }
    }
    for (const n of nodes) processTextNode(n);
  }

  function scheduleScan() {
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(scanPage, 450);
  }

  document.addEventListener('click', (e) => {
    if (activePopover && !activePopover.contains(e.target)) {
      closePopover();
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
