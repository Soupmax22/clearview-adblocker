// Element picker: click something on a page to hide it permanently on that site.
// Also applies the elements you hid before. Started from the popup.

(() => {
  const siteKey = location.hostname.replace(/^www\./, '');
  const STYLE_ID = 'clearview-custom';

  let state = { enabled: true, allowlist: [], custom: {} };

  const hostMatches = (key) => siteKey === key || siteKey.endsWith('.' + key);
  const isPaused = () => state.allowlist.some(hostMatches);

  // ---------- Applying hidden elements ----------

  function savedSelectors() {
    const out = [];
    for (const [key, list] of Object.entries(state.custom || {})) {
      if (hostMatches(key)) out.push(...list);
    }
    return out;
  }

  function applyCustom() {
    document.getElementById(STYLE_ID)?.remove();
    if (!state.enabled || isPaused()) return;
    const selectors = savedSelectors();
    if (!selectors.length) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = selectors.map((s) => `${s}{display:none!important}`).join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  chrome.storage.local.get({ enabled: true, allowlist: [], custom: {} }).then((s) => {
    state = s;
    applyCustom();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const key of ['enabled', 'allowlist', 'custom']) {
      if (changes[key]) state[key] = changes[key].newValue;
    }
    applyCustom();
  });

  async function saveSelector(selector) {
    const { custom = {} } = await chrome.storage.local.get({ custom: {} });
    const list = custom[siteKey] || [];
    if (!list.includes(selector)) list.push(selector);
    custom[siteKey] = list;
    await chrome.storage.local.set({ custom });
  }

  async function removeSelector(selector) {
    const { custom = {} } = await chrome.storage.local.get({ custom: {} });
    custom[siteKey] = (custom[siteKey] || []).filter((s) => s !== selector);
    if (!custom[siteKey].length) delete custom[siteKey];
    await chrome.storage.local.set({ custom });
  }

  // ---------- Building a selector ----------

  const looksRandom = (s) =>
    /\d{3,}/.test(s) ||
    /^(css|sc|jsx|styled|emotion)-/i.test(s) ||
    (s.length <= 10 && /[a-z]/.test(s) && (s.match(/[A-Z]/g) || []).length >= 2);

  const isStableId = (id) => /^[A-Za-z][\w-]{0,29}$/.test(id) && !looksRandom(id);
  const isStableClass = (c) => /^[A-Za-z][\w-]{1,29}$/.test(c) && !looksRandom(c);
  const quote = (v) => '"' + v.replace(/["\\]/g, '\\$&') + '"';

  const STABLE_ATTRS = ['data-testid', 'data-test', 'data-component', 'data-ad-slot', 'data-ad-unit', 'aria-label'];

  function simpleSelector(el) {
    if (el.id && isStableId(el.id)) return '#' + CSS.escape(el.id);
    const tag = el.localName;
    for (const attr of STABLE_ATTRS) {
      const v = el.getAttribute(attr);
      if (v && v.length <= 40) return `${tag}[${attr}=${quote(v)}]`;
    }
    const classes = [...el.classList].filter(isStableClass).slice(0, 2);
    return tag + classes.map((c) => '.' + CSS.escape(c)).join('');
  }

  const isUnique = (sel, el) => {
    try {
      const all = document.querySelectorAll(sel);
      return all.length === 1 && all[0] === el;
    } catch {
      return false;
    }
  };

  // Always valid and unique: tag + position, anchored at a stable id if there is one.
  function pathSelector(el) {
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement) {
      if (n.id && isStableId(n.id)) {
        parts.unshift('#' + CSS.escape(n.id));
        break;
      }
      let index = 1;
      for (let s = n.previousElementSibling; s; s = s.previousElementSibling) {
        if (s.localName === n.localName) index++;
      }
      parts.unshift(`${n.localName}:nth-of-type(${index})`);
    }
    return parts.join(' > ');
  }

  function buildSelector(el) {
    const parts = [];
    let node = el;
    for (let depth = 0; node && node !== document.documentElement && depth < 5; depth++) {
      parts.unshift(simpleSelector(node));
      const sel = parts.join(' > ');
      // Bare tag chains (like "div > span") would match unrelated elements later.
      if (/[.#\[]/.test(sel) && isUnique(sel, el)) return sel;
      node = node.parentElement;
    }
    return pathSelector(el);
  }

  // ---------- Picker interface ----------

  let active = null; // the running picker, if any

  const CSS_TEXT = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .box {
      position: fixed; pointer-events: none; display: none;
      border: 2px solid #0f8f7d; background: rgba(15, 143, 125, 0.18); border-radius: 3px;
    }
    .bar {
      position: fixed; top: 12px; left: 50%; transform: translateX(-50%);
      pointer-events: auto; max-width: min(560px, calc(100vw - 24px));
      display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center;
      padding: 10px 12px; border-radius: 14px;
      background: #15211f; color: #f1f6f5;
      font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
    }
    .text { display: grid; min-width: 0; }
    .title { font-weight: 600; }
    .sel { color: #9fb4b0; font-size: 11px; max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .actions { display: flex; gap: 6px; }
    button {
      font: inherit; font-weight: 550; cursor: pointer;
      padding: 6px 11px; border-radius: 999px;
      border: 1px solid #3a4b47; background: transparent; color: inherit;
    }
    button:hover:not(:disabled) { background: #24342f; }
    button:disabled { opacity: 0.4; cursor: default; }
    button.primary { background: #2fc2aa; border-color: #2fc2aa; color: #07241f; }
    button.primary:hover { background: #4fd3bd; }
    button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    [hidden] { display: none !important; }
  `;

  function startPicker() {
    if (active) return;

    const host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `
      <style>${CSS_TEXT}</style>
      <div class="box"></div>
      <div class="bar" role="dialog" aria-label="Clearview element picker">
        <div class="text">
          <span class="title"></span>
          <span class="sel"></span>
        </div>
        <div class="actions">
          <button class="primary" data-act="hide" hidden>Hide</button>
          <button data-act="larger" hidden>Larger</button>
          <button data-act="smaller" hidden>Smaller</button>
          <button data-act="undo" hidden>Undo</button>
          <button data-act="cancel">Cancel</button>
        </div>
      </div>`;
    document.documentElement.appendChild(host);

    const $ = (s) => root.querySelector(s);
    const box = $('.box');
    const title = $('.title');
    const selText = $('.sel');
    const btn = (name) => root.querySelector(`[data-act="${name}"]`);

    let locked = false;     // true once the person has clicked an element
    let current = null;     // element being highlighted
    let smallerStack = [];  // elements we can go back down to
    let lastSelector = null;

    function drawBox() {
      if (!current || !current.isConnected) {
        box.style.display = 'none';
        return;
      }
      const r = current.getBoundingClientRect();
      Object.assign(box.style, {
        display: 'block', left: r.left + 'px', top: r.top + 'px',
        width: r.width + 'px', height: r.height + 'px'
      });
    }

    function describe() {
      if (!current) return;
      const sel = buildSelector(current);
      const r = current.getBoundingClientRect();
      title.textContent = `<${current.localName}> ${Math.round(r.width)} × ${Math.round(r.height)}`;
      selText.textContent = sel;
      selText.title = sel;
    }

    function showHoverMode() {
      title.textContent = 'Click the element you want to hide';
      selText.textContent = 'Esc to cancel';
      for (const n of ['hide', 'larger', 'smaller']) btn(n).hidden = true;
    }

    function showLockedMode() {
      for (const n of ['hide', 'larger', 'smaller']) btn(n).hidden = false;
      btn('smaller').disabled = smallerStack.length === 0;
      btn('larger').disabled = !canGoLarger();
      describe();
    }

    const canGoLarger = () =>
      current && current.parentElement &&
      current.parentElement !== document.body &&
      current.parentElement !== document.documentElement;

    function larger() {
      if (!canGoLarger()) return;
      smallerStack.push(current);
      current = current.parentElement;
      drawBox();
      showLockedMode();
    }

    function smaller() {
      if (!smallerStack.length) return;
      current = smallerStack.pop();
      drawBox();
      showLockedMode();
    }

    function stopListening() {
      for (const [type, fn] of listeners) document.removeEventListener(type, fn, true);
      window.removeEventListener('scroll', drawBox, true);
      window.removeEventListener('resize', drawBox);
    }

    function finish() {
      stopListening();
      host.remove();
      active = null;
    }

    async function hide() {
      if (!current) return;
      lastSelector = buildSelector(current);
      stopListening();
      box.style.display = 'none';
      await saveSelector(lastSelector);
      // Swap the bar for a short confirmation with Undo.
      title.textContent = 'Element hidden';
      selText.textContent = 'It stays hidden on this site.';
      for (const n of ['hide', 'larger', 'smaller']) btn(n).hidden = true;
      btn('undo').hidden = false;
      btn('cancel').textContent = 'Done';
      setTimeout(finish, 8000);
    }

    // ---------- Page events ----------

    const onMove = (e) => {
      if (locked || e.target === host) return;
      const el = e.target;
      if (el === document.documentElement || el === document.body) return;
      current = el;
      drawBox();
    };

    const onClick = (e) => {
      if (e.target === host) return; // clicks on our own bar
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.type !== 'click') return;
      const el = e.target;
      if (el === document.documentElement || el === document.body) return;
      locked = true;
      current = el;
      smallerStack = [];
      drawBox();
      showLockedMode();
    };

    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (locked && e.key === 'Enter') { e.preventDefault(); hide(); }
      else if (locked && e.key === 'ArrowUp') { e.preventDefault(); larger(); }
      else if (locked && e.key === 'ArrowDown') { e.preventDefault(); smaller(); }
    };

    const listeners = [
      ['mousemove', onMove],
      ['click', onClick],
      ['mousedown', onClick],
      ['mouseup', onClick],
      ['pointerdown', onClick],
      ['pointerup', onClick],
      ['keydown', onKey]
    ];
    for (const [type, fn] of listeners) document.addEventListener(type, fn, true);
    window.addEventListener('scroll', drawBox, true);
    window.addEventListener('resize', drawBox);

    root.addEventListener('click', async (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'hide') hide();
      else if (act === 'larger') larger();
      else if (act === 'smaller') smaller();
      else if (act === 'cancel') finish();
      else if (act === 'undo') {
        if (lastSelector) await removeSelector(lastSelector);
        finish();
      }
    });

    showHoverMode();
    active = { finish };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'startPicker') {
      startPicker();
      sendResponse({ ok: true });
    }
  });
})();
