const DEFAULTS = {
  enabled: true,
  wageMode: 'monthly',
  wageAmount: 42000,
  wageCurrency: 'TWD',
  hoursPerDay: 8,
  daysPerMonth: 22,
  displayMode: 'append',
  savedTwd: 0,
  savedMinutes: 0,
};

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

chrome.storage.sync.get(DEFAULTS, (cfg) => {
  document.getElementById('enabled').checked = Boolean(cfg.enabled);
  document.getElementById('wageMode').value = cfg.wageMode;
  document.getElementById('wageCurrency').value = cfg.wageCurrency;
  document.getElementById('wageAmount').value = cfg.wageAmount;
  document.getElementById('hoursPerDay').value = cfg.hoursPerDay;
  document.getElementById('daysPerMonth').value = cfg.daysPerMonth;
  document.getElementById('displayMode').value = cfg.displayMode;
  document.getElementById('savedTwd').textContent = `NT$${Number(cfg.savedTwd || 0).toLocaleString('zh-TW')}`;
  document.getElementById('savedTime').textContent = formatSavedTime(
    cfg.savedMinutes || 0,
    Number(cfg.hoursPerDay || 8)
  );
});

document.getElementById('saveBtn').addEventListener('click', () => {
  const next = {
    enabled: document.getElementById('enabled').checked,
    wageMode: document.getElementById('wageMode').value,
    wageCurrency: document.getElementById('wageCurrency').value,
    wageAmount: Math.max(1, Number(document.getElementById('wageAmount').value) || 42000),
    hoursPerDay: Math.max(1, Math.min(16, Number(document.getElementById('hoursPerDay').value) || 8)),
    daysPerMonth: Math.max(1, Math.min(31, Number(document.getElementById('daysPerMonth').value) || 22)),
    displayMode: document.getElementById('displayMode').value,
  };
  chrome.storage.sync.set(next, () => {
    const status = document.getElementById('status');
    status.textContent = '✅ 已儲存！重新整理購物頁面即可生效';
    setTimeout(() => {
      status.textContent = '';
    }, 2200);
  });
});
