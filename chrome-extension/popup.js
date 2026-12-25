const SPEND_COURT_ORIGIN = 'https://spend-court.cloud.run';
const RATES_TO_TWD = { TWD: 1, HKD: 4.15, CNY: 4.45, USD: 32.5, JPY: 0.215 };

const DEFAULTS = {
  enabled: true,
  wageMode: 'monthly',
  wageAmount: 42000,
  wageCurrency: 'TWD',
  hoursPerDay: 8,
  daysPerMonth: 22,
  displayMode: 'append',
  checkoutGuard: true,
  checkoutCountdownSec: 5,
  minPriceTwd: 100,
  disabledHosts: [],
  savedTwd: 0,
  savedMinutes: 0,
  savedCount: 0,
};

let currentCfg = { ...DEFAULTS };
let currentHost = '';
let frozenItems = [];
let savedLog = [];

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function computeHourlyTwd(mode, amount, currency, hpd, dpm) {
  const rate = RATES_TO_TWD[currency] || 1;
  const base = Math.max(1, Number(amount || 42000) * rate);
  const h = Math.max(1, Number(hpd || 8));
  const d = Math.max(1, Number(dpm || 22));
  if (mode === 'hourly') return base;
  if (mode === 'daily') return base / h;
  return base / (h * d);
}

function formatSavedTime(mins, hpd) {
  const m = Math.max(0, Math.round(mins));
  if (m === 0) return '0 分鐘';
  const dayM = Math.max(60, hpd * 60);
  const d = Math.floor(m / dayM);
  const h = Math.floor((m % dayM) / 60);
  if (d >= 1) return h > 0 ? `${d}天${h}小時` : `${d}天班`;
  if (h >= 1) return `${h}小時`;
  return `${m}分鐘`;
}

function formatCountdown(unlockAt) {
  const diff = unlockAt - Date.now();
  if (diff <= 0) return { ready: true, label: '⏰ 冷靜期已到！現在還想買嗎？' };
  const hours = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (hours >= 24) {
    return { ready: false, label: `🧊 冷凍倒數 ${Math.floor(hours / 24)} 天 ${hours % 24} 小時` };
  }
  return { ready: false, label: `🧊 冷凍倒數 ${hours} 小時 ${mins} 分` };
}

function refreshHourlyReadout() {
  const mode = document.getElementById('wageMode').value;
  const currency = document.getElementById('wageCurrency').value;
  const amount = Number(document.getElementById('wageAmount').value) || 42000;
  const hpd = Number(document.getElementById('hoursPerDay').value) || 8;
  const dpm = Number(document.getElementById('daysPerMonth').value) || 22;
  const hourly = Math.round(computeHourlyTwd(mode, amount, currency, hpd, dpm));
  document.getElementById('hourlyReadout').textContent =
    `換算真實時薪：約 NT$${hourly.toLocaleString('zh-TW')} / 小時`;
}

function renderSiteBar() {
  const bar = document.getElementById('siteBar');
  if (!currentHost) {
    bar.style.display = 'none';
    return;
  }
  const paused = (currentCfg.disabledHosts || []).includes(currentHost);
  bar.style.display = 'flex';
  bar.className = paused ? 'site-bar paused' : 'site-bar';
  document.getElementById('siteHostLabel').textContent = paused
    ? `⏸️ 已暫停：${currentHost}`
    : `✅ 守護中：${currentHost}`;
  document.getElementById('siteToggleBtn').textContent = paused ? '重新啟用此站' : '此站暫停';
}

function renderStats() {
  const twd = Math.round(Number(currentCfg.savedTwd) || 0);
  const mins = Number(currentCfg.savedMinutes) || 0;
  const hpd = Number(currentCfg.hoursPerDay) || 8;
  const etf10 = Math.round(twd * Math.pow(1.07, 10));

  document.getElementById('savedTwd').textContent = `NT$${twd.toLocaleString('zh-TW')}`;
  document.getElementById('savedTime').textContent = formatSavedTime(mins, hpd);
  document.getElementById('savedEtf').innerHTML =
    twd > 0
      ? `📈 若改放 7% 市值型 ETF，10 年後會滾成 <strong>NT$${etf10.toLocaleString('zh-TW')}</strong>`
      : `💡 在購物網站點任何「⏱️ 上班工時」標籤按「忍住不買」就會累計！`;

  const listEl = document.getElementById('savedLogList');
  if (!savedLog.length) {
    listEl.innerHTML = `<div class="empty-box">🛡️ 還沒有忍住沒買的紀錄<br/>去逛蝦皮 / momo / PChome 時，點商品價格旁的「⏱️ 上班工時」試試看！</div>`;
    return;
  }

  listEl.innerHTML = savedLog
    .slice(0, 12)
    .map(
      (entry) => `
      <div class="item-card">
        <div class="item-title">${escapeHtml(entry.title)}</div>
        <div class="item-meta">🛡️ 省下 NT$${Math.round(entry.priceTwd || 0).toLocaleString('zh-TW')} · 救回 ${escapeHtml(entry.workLabel || '')}</div>
      </div>
    `
    )
    .join('');
}

function renderFridge() {
  document.getElementById('fridgeCount').textContent = String(frozenItems.length);
  const container = document.getElementById('fridgeList');
  if (!frozenItems.length) {
    container.innerHTML = `<div class="empty-box">🧊 冷凍庫目前空空的<br/>在購物網站點「⏱️ 上班工時」或「結帳冷靜盾」按「冷凍 24h」，到期會用 Chrome 通知提醒你！</div>`;
    return;
  }

  container.innerHTML = frozenItems
    .map((item) => {
      const cd = formatCountdown(item.unlockAt);
      const courtUrl = `${SPEND_COURT_ORIGIN}/?action=create&title=${encodeURIComponent(
        item.title || '購物猶豫商品'
      )}&price=${encodeURIComponent(String(item.price || item.priceTwd || ''))}&currency=${encodeURIComponent(
        item.currency || 'TWD'
      )}&reason=${encodeURIComponent(
        `在冷凍庫冰了 ${item.waitHours || 24} 小時還是好想買！換算要上班 ${item.workLabel || ''}，請大家開庭公審！`
      )}`;
      const safePageUrl = item.pageUrl && /^https?:\/\//i.test(item.pageUrl) ? item.pageUrl : '';
      return `
        <div class="item-card" data-id="${escapeHtml(item.id)}">
          <div class="item-top">
            <div>
              <div class="item-title">${escapeHtml(item.title)}</div>
              <div class="item-meta">${escapeHtml(item.rawText || `NT$${item.priceTwd}`)} · ⏱️ 上班 ${escapeHtml(item.workLabel || '')}</div>
              <div class="item-countdown ${cd.ready ? 'ready' : ''}">${cd.label}</div>
            </div>
            <button type="button" class="del-btn" data-act="remove" data-id="${escapeHtml(item.id)}" title="移除">✕</button>
          </div>
          <div class="item-actions">
            <button type="button" class="mini-btn save" data-act="save" data-id="${escapeHtml(item.id)}">🛡️ 滅火不買</button>
            <a href="${courtUrl}" target="_blank" rel="noopener noreferrer" class="mini-btn court">⚖️ 丟公審</a>
            ${safePageUrl ? `<a href="${escapeHtml(safePageUrl)}" target="_blank" rel="noopener noreferrer" class="mini-btn link" title="回商品頁">🔗</a>` : ''}
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('[data-act="remove"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      frozenItems = frozenItems.filter((x) => x.id !== id);
      chrome.storage.local.set({ frozenItems }, renderFridge);
    });
  });

  container.querySelectorAll('[data-act="save"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const target = frozenItems.find((x) => x.id === id);
      if (!target) return;
      frozenItems = frozenItems.filter((x) => x.id !== id);
      const nextSavedTwd = (Number(currentCfg.savedTwd) || 0) + Math.round(target.priceTwd || 0);
      const nextSavedMinutes = (Number(currentCfg.savedMinutes) || 0) + (Number(target.workMinutes) || 0);
      const nextSavedCount = (Number(currentCfg.savedCount) || 0) + 1;
      currentCfg.savedTwd = nextSavedTwd;
      currentCfg.savedMinutes = nextSavedMinutes;
      currentCfg.savedCount = nextSavedCount;
      savedLog = [
        {
          id: `save_${Date.now()}`,
          title: target.title,
          priceTwd: target.priceTwd,
          workLabel: target.workLabel,
          savedAt: Date.now(),
        },
        ...savedLog,
      ].slice(0, 50);

      chrome.storage.sync.set({
        savedTwd: nextSavedTwd,
        savedMinutes: nextSavedMinutes,
        savedCount: nextSavedCount,
      });
      chrome.storage.local.set({ frozenItems, savedLog }, () => {
        renderFridge();
        renderStats();
      });
    });
  });
}

// Tab switching
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.getAttribute('data-tab');
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.panel').forEach((p) => {
      p.classList.toggle('active', p.id === `panel-${target}`);
    });
  });
});

// Live hourly readout updates
['wageMode', 'wageCurrency', 'wageAmount', 'hoursPerDay', 'daysPerMonth'].forEach((id) => {
  document.getElementById(id).addEventListener('input', refreshHourlyReadout);
  document.getElementById(id).addEventListener('change', refreshHourlyReadout);
});

// Master switch immediate persist
document.getElementById('enabled').addEventListener('change', (e) => {
  const checked = Boolean(e.target.checked);
  currentCfg.enabled = checked;
  document.getElementById('enabledLabel').textContent = checked ? '開啟' : '暫停';
  chrome.storage.sync.set({ enabled: checked });
});

// Per-site toggle
document.getElementById('siteToggleBtn').addEventListener('click', () => {
  if (!currentHost) return;
  const list = new Set(currentCfg.disabledHosts || []);
  if (list.has(currentHost)) list.delete(currentHost);
  else list.add(currentHost);
  currentCfg.disabledHosts = Array.from(list);
  chrome.storage.sync.set({ disabledHosts: currentCfg.disabledHosts }, renderSiteBar);
});

// Save button
document.getElementById('saveBtn').addEventListener('click', () => {
  const next = {
    enabled: document.getElementById('enabled').checked,
    wageMode: document.getElementById('wageMode').value,
    wageCurrency: document.getElementById('wageCurrency').value,
    wageAmount: Math.max(1, Number(document.getElementById('wageAmount').value) || 42000),
    hoursPerDay: Math.max(1, Math.min(16, Number(document.getElementById('hoursPerDay').value) || 8)),
    daysPerMonth: Math.max(1, Math.min(31, Number(document.getElementById('daysPerMonth').value) || 22)),
    displayMode: document.getElementById('displayMode').value,
    minPriceTwd: Math.max(10, Number(document.getElementById('minPriceTwd').value) || 100),
    checkoutGuard: document.getElementById('checkoutGuard').checked,
  };
  currentCfg = { ...currentCfg, ...next };
  chrome.storage.sync.set(next, () => {
    const status = document.getElementById('status');
    status.textContent = '✅ 已套用！所有開啟中的購物分頁已即時更新';
    setTimeout(() => {
      status.textContent = '';
    }, 2400);
  });
});

// Load initial state
chrome.storage.sync.get(DEFAULTS, (cfg) => {
  currentCfg = { ...DEFAULTS, ...cfg };
  document.getElementById('enabled').checked = Boolean(currentCfg.enabled);
  document.getElementById('enabledLabel').textContent = currentCfg.enabled ? '開啟' : '暫停';
  document.getElementById('wageMode').value = currentCfg.wageMode;
  document.getElementById('wageCurrency').value = currentCfg.wageCurrency;
  document.getElementById('wageAmount').value = currentCfg.wageAmount;
  document.getElementById('hoursPerDay').value = currentCfg.hoursPerDay;
  document.getElementById('daysPerMonth').value = currentCfg.daysPerMonth;
  document.getElementById('displayMode').value = currentCfg.displayMode;
  document.getElementById('minPriceTwd').value = currentCfg.minPriceTwd;
  document.getElementById('checkoutGuard').checked = Boolean(currentCfg.checkoutGuard);
  refreshHourlyReadout();
  renderStats();

  if (chrome.tabs && chrome.tabs.query) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs && tabs[0] && tabs[0].url ? tabs[0].url : '';
      try {
        const u = new URL(url);
        if (u.protocol === 'http:' || u.protocol === 'https:') {
          currentHost = u.hostname.toLowerCase();
          renderSiteBar();
        }
      } catch {
        // Ignore chrome:// pages
      }
    });
  }
});

chrome.storage.local.get({ frozenItems: [], savedLog: [] }, (data) => {
  frozenItems = Array.isArray(data.frozenItems) ? data.frozenItems : [];
  savedLog = Array.isArray(data.savedLog) ? data.savedLog : [];
  renderFridge();
  renderStats();
});
