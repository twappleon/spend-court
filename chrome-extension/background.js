// Background Service Worker (Manifest V3) for Spend Court Impulse Inhibitor v2.0
// Handles:
// 1. Right-click context menu ("算工時 / 丟去消費法庭公審")
// 2. Cooling-off fridge expiration alarms + local Chrome notifications
// 3. Toolbar badge showing active frozen items count

const SPEND_COURT_ORIGIN = 'https://spend-court.cloud.run';
const MENU_SEND_COURT_ID = 'sc-send-to-court';
const ALARM_PREFIX = 'sc_fridge_';

function parsePriceFromSelection(text) {
  const clean = String(text || '').trim();
  const m = clean.match(
    /(?:(NT\$|NTD|TWD|HK\$|US\$|USD|JP¥|JPY|RMB|¥|￥|\$)\s*([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?))|(?:([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]{2,7})\s*(元|塊))/i
  );
  if (!m) return { price: '', currency: 'TWD' };
  const rawSym = (m[1] || m[4] || 'NT$').toUpperCase();
  const rawNum = (m[2] || m[3] || '').replaceAll(',', '');
  let currency = 'TWD';
  if (rawSym.includes('HK')) currency = 'HKD';
  else if (rawSym.includes('US')) currency = 'USD';
  else if (rawSym.includes('JP')) currency = 'JPY';
  else if (rawSym === '¥' || rawSym === '￥' || rawSym === 'RMB') currency = 'CNY';
  return { price: rawNum, currency };
}

function updateActionBadge(frozenItems) {
  const list = Array.isArray(frozenItems) ? frozenItems : [];
  const count = list.length;
  if (count > 0) {
    chrome.action.setBadgeText({ text: String(count > 99 ? '99+' : count) });
    chrome.action.setBadgeBackgroundColor({ color: '#FF4D3D' });
  } else {
    chrome.action.setBadgeText({ text: '' });
  }
}

function syncFridgeAlarms(frozenItems) {
  const list = Array.isArray(frozenItems) ? frozenItems : [];
  updateActionBadge(list);
  const now = Date.now();
  chrome.alarms.getAll((existing) => {
    const validNames = new Set();
    for (const item of list) {
      if (!item || !item.id || !item.unlockAt) continue;
      const alarmName = `${ALARM_PREFIX}${item.id}`;
      validNames.add(alarmName);
      if (item.unlockAt > now && !item.notified) {
        chrome.alarms.create(alarmName, { when: item.unlockAt });
      }
    }
    for (const a of existing) {
      if (a.name.startsWith(ALARM_PREFIX) && !validNames.has(a.name)) {
        chrome.alarms.clear(a.name);
      }
    }
  });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_SEND_COURT_ID,
      title: '⚖️ 丟去「消費法庭」公審：「%s」',
      contexts: ['selection'],
    });
  });

  chrome.storage.local.get({ frozenItems: [] }, (data) => {
    syncFridgeAlarms(data.frozenItems);
  });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get({ frozenItems: [] }, (data) => {
    syncFridgeAlarms(data.frozenItems);
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_SEND_COURT_ID) return;
  const selected = String(info.selectionText || '').trim();
  const parsed = parsePriceFromSelection(selected);
  const fallbackTitle = (tab && tab.title ? tab.title : '')
    .replace(/\s*[-|｜].*$/, '')
    .trim()
    .slice(0, 60);
  const title = parsed.price ? fallbackTitle || selected.slice(0, 50) : selected.slice(0, 60);
  const reason = `剛剛瀏覽網頁時看到「${selected.slice(0, 80)}」，手癢想買但怕後悔，請各位判官開庭幫我決定！`;

  const params = new URLSearchParams({
    action: 'create',
    title: title || '購物猶豫商品',
    currency: parsed.currency,
    reason,
  });
  if (parsed.price) params.set('price', parsed.price);

  chrome.tabs.create({ url: `${SPEND_COURT_ORIGIN}/?${params.toString()}` });
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.frozenItems) {
    syncFridgeAlarms(changes.frozenItems.newValue || []);
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (!alarm || !alarm.name.startsWith(ALARM_PREFIX)) return;
  const itemId = alarm.name.slice(ALARM_PREFIX.length);
  chrome.storage.local.get({ frozenItems: [] }, (data) => {
    const list = Array.isArray(data.frozenItems) ? data.frozenItems : [];
    const target = list.find((x) => x.id === itemId);
    if (!target) return;

    const updated = list.map((x) => (x.id === itemId ? { ...x, notified: true } : x));
    chrome.storage.local.set({ frozenItems: updated });

    chrome.notifications.create(`sc_notif_${itemId}`, {
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: '🧊 購物冷凍庫冷靜期到囉！',
      message: `「${target.title}」（${target.rawText || `NT$${Math.round(target.priceTwd || 0)}`}，上班 ${target.workLabel || ''}）現在還想買嗎？點此開外掛決定！`,
      priority: 2,
    });
  });
});

chrome.notifications.onClicked.addListener((notifId) => {
  if (!notifId.startsWith('sc_notif_')) return;
  const itemId = notifId.slice('sc_notif_'.length);
  chrome.notifications.clear(notifId);
  chrome.storage.local.get({ frozenItems: [] }, (data) => {
    const list = Array.isArray(data.frozenItems) ? data.frozenItems : [];
    const target = list.find((x) => x.id === itemId);
    if (target && target.pageUrl && /^https?:\/\//i.test(target.pageUrl)) {
      chrome.tabs.create({ url: target.pageUrl });
    } else {
      chrome.tabs.create({ url: `${SPEND_COURT_ORIGIN}/?action=worktime` });
    }
  });
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'SC_FREEZE_ITEM' && msg.item) {
    chrome.storage.local.get({ frozenItems: [] }, (data) => {
      const list = Array.isArray(data.frozenItems) ? data.frozenItems : [];
      const next = [msg.item, ...list].slice(0, 40);
      chrome.storage.local.set({ frozenItems: next }, () => {
        syncFridgeAlarms(next);
        sendResponse({ ok: true, count: next.length });
      });
    });
    return true;
  }
  if (msg.type === 'SC_RECORD_SAVED' && msg.entry) {
    chrome.storage.local.get({ savedLog: [] }, (data) => {
      const list = Array.isArray(data.savedLog) ? data.savedLog : [];
      const next = [msg.entry, ...list].slice(0, 50);
      chrome.storage.local.set({ savedLog: next }, () => {
        sendResponse({ ok: true });
      });
    });
    return true;
  }
});
