import { DEFAULTS, getState, applyState, dayKey, hostFromUrl } from './shared.js';

// ---------- Setup ----------

// Toolbar icon colour matches the popup button: orange = on, grey = off, blue = paused here.
const iconSet = (prefix) =>
  Object.fromEntries([16, 32, 48, 128].map((s) => [s, `icons/${prefix}${s}.png`]));
const ICONS = { on: iconSet('icon'), off: iconSet('off-'), paused: iconSet('paused-') };

// Decided from the tab's address. Pages the extension can't run on (chrome:// pages,
// the Web Store, error pages) get the grey icon.
async function iconStateFor(url) {
  const { enabled, allowlist } = await getState();
  const host = url ? hostFromUrl(url) : null;
  if (!enabled || (url && host === null)) return 'off';
  if (host && allowlist.some((d) => host === d || host.endsWith('.' + d))) return 'paused';
  return 'on';
}

const setTabIcon = async (tabId, url) =>
  chrome.action.setIcon({ tabId, path: ICONS[await iconStateFor(url)] }).catch(() => {});

async function refreshIcons() {
  await chrome.action.setIcon({ path: ICONS[await iconStateFor(null)] });
  for (const tab of await chrome.tabs.query({})) await setTabIcon(tab.id, tab.url);
}

async function setup() {
  const current = await chrome.storage.local.get(null);
  if (!current.stats) await chrome.storage.local.set({ stats: { ...DEFAULTS.stats, since: Date.now() } });
  const missing = {};
  for (const [k, v] of Object.entries(DEFAULTS)) if (!(k in current)) missing[k] = v;
  if (Object.keys(missing).length) await chrome.storage.local.set(missing);
  // Settings from removed features, so old values can't linger.
  await chrome.storage.local.remove(['custom', 'cosmetic', 'video', 'cookieBanners', 'newsletterPopups']);
  await applyState();
  await refreshIcons();
}

chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(setup);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.enabled || changes.allowlist)) refreshIcons();
});

// ---------- Counting ----------
// Writes are queued so two blocks arriving together can't overwrite each other.

let queue = Promise.resolve();
const enqueue = (fn) => (queue = queue.then(fn).catch(console.error));

const tabKey = (id) => `tab_${id}`;

// Counts are collected in memory and written out in small batches, because a
// busy page can block hundreds of requests in a second.

const freshPending = () => ({ total: 0, tabs: {}, sites: {}, domains: {}, days: {} });
let pending = freshPending();
let flushTimer = null;

const bump = (obj, key, n = 1) => { obj[key] = (obj[key] || 0) + n; };

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
}

// "ad.doubleclick.net" -> "doubleclick.net", "x.example.co.uk" -> "example.co.uk"
function baseDomain(host) {
  const parts = host.split('.');
  if (parts.length <= 2) return host;
  const last = parts[parts.length - 1];
  const second = parts[parts.length - 2];
  const twoPartSuffix = last.length === 2 && ['co', 'com', 'org', 'net', 'gov', 'ac', 'edu'].includes(second);
  return parts.slice(twoPartSuffix ? -3 : -2).join('.');
}

function recordBlock({ tabId = -1, site = null, domain = null }) {
  pending.total++;
  if (tabId >= 0) bump(pending.tabs, tabId);
  if (site) bump(pending.sites, site);
  if (domain) bump(pending.domains, domain);
  bump(pending.days, dayKey());
  flushTimer ??= setTimeout(flush, 600);
}

function topN(obj, keep) {
  return Object.fromEntries(Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, keep));
}

function flush() {
  flushTimer = null;
  const snap = pending;
  pending = freshPending();
  enqueue(async () => {
    const { total, stats } = await chrome.storage.local.get({ total: 0, stats: DEFAULTS.stats });
    stats.since ||= Date.now();
    for (const part of ['sites', 'domains', 'days']) {
      for (const [k, n] of Object.entries(snap[part])) bump(stats[part], k, n);
    }
    // Keep the saved data small: the busiest entries only, and the last 60 days.
    if (Object.keys(stats.sites).length > 1500) stats.sites = topN(stats.sites, 1000);
    if (Object.keys(stats.domains).length > 1500) stats.domains = topN(stats.domains, 1000);
    const days = Object.keys(stats.days).sort().slice(-60);
    stats.days = Object.fromEntries(days.map((d) => [d, stats.days[d]]));
    await chrome.storage.local.set({ total: total + snap.total, stats });

    const keys = Object.keys(snap.tabs).map(tabKey);
    if (keys.length) {
      const stored = await chrome.storage.session.get(keys);
      const next = {};
      for (const [id, n] of Object.entries(snap.tabs)) next[tabKey(id)] = (stored[tabKey(id)] || 0) + n;
      await chrome.storage.session.set(next);
    }
  });
}

// Chrome only reports individual rule matches to unpacked extensions, so counting
// uses a method that also works once the extension is published: when a rule
// blocks a request, Chrome reports that request as failed with ERR_BLOCKED_BY_CLIENT.
// This only watches for that error and keeps the site names, never page content.
chrome.webRequest.onErrorOccurred.addListener(
  (details) => {
    if (details.error !== 'net::ERR_BLOCKED_BY_CLIENT') return;
    const blockedHost = hostOf(details.url);
    recordBlock({
      tabId: details.tabId,
      site: details.initiator ? hostOf(details.initiator) : null,
      domain: blockedHost ? baseDomain(blockedHost) : null
    });
  },
  { urls: ['<all_urls>'] }
);

// A new page is loading: reset its count. Keep the icon right for the tab's address.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'loading') {
    enqueue(() => chrome.storage.session.remove(tabKey(tabId)));
  }
  if (changeInfo.status || changeInfo.url) enqueue(() => setTabIcon(tabId, tab.url));
});

chrome.tabs.onRemoved.addListener((tabId) => {
  enqueue(() => chrome.storage.session.remove(tabKey(tabId)));
});

// ---------- Site-specific cosmetic selectors ----------
// The content script asks for the selectors that apply to its page's host.

let sitesPromise = null;
function loadSites() {
  sitesPromise ??= fetch(chrome.runtime.getURL('cosmetic-sites.json'))
    .then((r) => r.json())
    .catch(() => ({}));
  return sitesPromise;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'videoAdSkipped') {
    recordBlock({ tabId: _sender.tab?.id ?? -1, site: msg.host || null, domain: 'YouTube video ads' });
    return;
  }
  if (msg?.type !== 'cosmetic') return;
  loadSites().then((map) => {
    const out = [];
    const parts = String(msg.host).split('.');
    // "a.b.example.co.uk" checks itself, then each parent domain.
    for (let i = 0; i < parts.length - 1; i++) {
      const list = map[parts.slice(i).join('.')];
      if (list) out.push(...list);
    }
    sendResponse(out);
  });
  return true; // keep the channel open for the async reply
});
