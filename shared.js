// Shared by the service worker and the popup.

export const RULESETS = ['ads', 'trackers', 'popups'];
export const DEFAULTS = {
  enabled: true,
  allowlist: [],
  total: 0,
  // What has been blocked: counts per day, per page, and per blocked domain.
  stats: { since: 0, days: {}, sites: {}, domains: {} }
};

// Today as YYYY-MM-DD in the person's own time zone.
export const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA');

export async function getState() {
  return chrome.storage.local.get(DEFAULTS);
}

export async function setState(patch) {
  await chrome.storage.local.set(patch);
}

// "www.example.com" -> "example.com". Returns null for pages the extension can't run on.
export function hostFromUrl(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    // Chrome doesn't let extensions run on the Web Store.
    if (u.hostname === 'chromewebstore.google.com') return null;
    if (u.hostname === 'chrome.google.com' && u.pathname.startsWith('/webstore')) return null;
    return u.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

// Makes Chrome's live rules match what is saved in storage.
export async function applyState() {
  const { enabled, allowlist } = await getState();
  const dnr = chrome.declarativeNetRequest;

  await dnr.updateEnabledRulesets({
    enableRulesetIds: enabled ? RULESETS : [],
    disableRulesetIds: enabled ? [] : RULESETS
  });

  // One "allow everything" rule per paused site. It outranks the block rules.
  const existing = await dnr.getDynamicRules();
  const addRules = allowlist.map((host, i) => ({
    id: i + 1,
    priority: 2,
    action: { type: 'allowAllRequests' },
    condition: { requestDomains: [host], resourceTypes: ['main_frame'] }
  }));
  await dnr.updateDynamicRules({
    removeRuleIds: existing.map((r) => r.id),
    addRules
  });
}
