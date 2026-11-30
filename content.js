// Cosmetic filtering: hides leftover ad containers and "Advertisement" labels.
// Runs at document_start so ads are hidden before they paint.

(() => {
  const { generic, sites } = globalThis.CLEARVIEW_RULES;
  const STYLE_ID = 'clearview-cosmetic';
  const HIDE_ATTR = 'data-clearview-hidden';
  const host = location.hostname.replace(/^www\./, '');

  let state = { enabled: true, allowlist: [] };
  let listSelectors = []; // site selectors from the EasyList build

  const isPaused = () =>
    state.allowlist.some((d) => host === d || host.endsWith('.' + d));
  const isActive = () => state.enabled && !isPaused();

  // ---------- Stylesheet ----------

  function buildCss() {
    const selectors = [...generic];
    for (const site of sites) {
      if (site.hosts.some((re) => re.test(host))) selectors.push(...site.selectors);
    }
    selectors.push(...listSelectors);
    selectors.push(`[${HIDE_ATTR}]`);
    return selectors.map((s) => `${s}{display:none!important}`).join('\n');
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = buildCss();
    (document.head || document.documentElement).appendChild(style);
  }

  function removeStyle() {
    document.getElementById(STYLE_ID)?.remove();
  }

  // ---------- "Advertisement" labels ----------
  // CSS can't match text, so find labels with a script, hide them, and then
  // hide any wrapper left with nothing visible inside.

  const LABEL = /^advertisements?$/i;
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'A', 'BUTTON', 'OPTION', 'TITLE', 'H1', 'H2', 'H3'
  ]);

  function collapseEmptyAncestors(el) {
    let parent = el.parentElement;
    for (let i = 0; i < 3 && parent; i++) {
      if (parent === document.body || parent === document.documentElement) break;
      const hasVisibleChild = [...parent.children].some(
        (c) => getComputedStyle(c).display !== 'none'
      );
      if (hasVisibleChild || parent.innerText.trim() !== '') break;
      parent.setAttribute(HIDE_ATTR, '');
      parent = parent.parentElement;
    }
  }

  function scanLabels() {
    if (!isActive() || !document.body) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue.length < 30 && LABEL.test(n.nodeValue.trim())
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT)
    });
    const found = [];
    while (walker.nextNode()) found.push(walker.currentNode.parentElement);

    for (const el of found) {
      if (!el || SKIP_TAGS.has(el.tagName) || el.isContentEditable) continue;
      if (el.childElementCount !== 0) continue; // only plain label elements
      el.setAttribute(HIDE_ATTR, '');
      collapseEmptyAncestors(el);
    }
  }

  // ---------- Watching for late-loading ads ----------

  let observer = null;
  let timer = null;

  function scheduleScan() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      scanLabels();
    }, 600);
  }

  function startWatching() {
    if (observer) return;
    observer = new MutationObserver(scheduleScan);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    scheduleScan();
  }

  function stopWatching() {
    observer?.disconnect();
    observer = null;
    clearTimeout(timer);
    timer = null;
  }

  // ---------- State ----------

  function apply() {
    // The generic stylesheet from the manifest switches off with this attribute.
    document.documentElement.toggleAttribute('data-cv-off', !isActive());
    if (isActive()) {
      injectStyle();
      startWatching();
    } else {
      removeStyle();
      stopWatching();
    }
  }

  // Hide straight away (assume on), then correct once settings load.
  injectStyle();
  chrome.storage.local
    .get({ enabled: true, allowlist: [] })
    .then((s) => {
      state = s;
      apply();
    });

  chrome.runtime
    .sendMessage({ type: 'cosmetic', host })
    .then((list) => {
      if (!Array.isArray(list) || !list.length) return;
      listSelectors = list;
      if (isActive()) {
        removeStyle();
        injectStyle();
      }
    })
    .catch(() => {});

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const key of ['enabled', 'allowlist']) {
      if (changes[key]) state[key] = changes[key].newValue;
    }
    apply();
  });
})();
