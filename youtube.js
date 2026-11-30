// YouTube video ads: when an ad starts, mute it, play it at top speed, jump to
// its end and press "Skip" when that button appears. Also hides overlay ads.
// Works on youtube.com and on YouTube players embedded in other sites.
// YouTube changes its player often, so the selectors below may need updating.

(() => {
  const STYLE_ID = 'clearview-youtube';
  const OVERLAY_SELECTORS = [
    '.ytp-ad-overlay-container',
    '.ytp-ad-overlay-slot',
    '.ytp-ad-image-overlay',
    '.ytp-ad-text-overlay',
    '#player-ads',
    '#masthead-ad'
  ];
  const SKIP_BUTTONS = [
    '.ytp-skip-ad-button',
    '.ytp-ad-skip-button',
    '.ytp-ad-skip-button-modern',
    '.ytp-ad-skip-button-container button',
    '.videoAdUiSkipButton'
  ];

  // In an embedded player, "this site" is the page that embeds the video.
  const siteHost = (() => {
    try {
      const o = location.ancestorOrigins;
      if (o && o.length) return new URL(o[o.length - 1]).hostname.replace(/^www\./, '');
    } catch { /* fall through */ }
    return location.hostname.replace(/^www\./, '');
  })();

  let state = { enabled: true, allowlist: [] };
  const isPaused = () =>
    state.allowlist.some((d) => siteHost === d || siteHost.endsWith('.' + d));
  const isActive = () => state.enabled && !isPaused();

  // ---------- Overlay ads (CSS) ----------

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = OVERLAY_SELECTORS.map((s) => `${s}{display:none!important}`).join('\n');
    (document.head || document.documentElement).appendChild(style);
  }
  const removeStyle = () => document.getElementById(STYLE_ID)?.remove();

  // ---------- Video ads ----------

  let saved = null; // what the video was doing before the ad took over

  function findVideo() {
    return document.querySelector('video.html5-main-video') || document.querySelector('video');
  }

  function adIsShowing() {
    const player = document.querySelector('#movie_player, .html5-video-player');
    if (!player) return false;
    return player.classList.contains('ad-showing') ||
      !!player.querySelector('.ytp-ad-player-overlay-layout');
  }

  function pressSkip() {
    for (const sel of SKIP_BUTTONS) {
      const btn = document.querySelector(sel);
      if (btn && btn.offsetParent !== null) {
        btn.click();
        return;
      }
    }
  }

  function handleAd(video) {
    if (!saved) {
      saved = { muted: video.muted, rate: video.playbackRate };
      // Tell the background script so the counter goes up once per ad.
      chrome.runtime.sendMessage({ type: 'videoAdSkipped', host: siteHost }).catch(() => {});
    }
    video.muted = true;
    video.playbackRate = 16;
    const d = video.duration;
    if (Number.isFinite(d) && d > 0 && video.currentTime < d - 0.1) {
      try { video.currentTime = d; } catch { /* some ads refuse seeking */ }
    }
    pressSkip();
  }

  function restore() {
    if (!saved) return;
    const video = findVideo();
    if (video) {
      video.muted = saved.muted;
      video.playbackRate = saved.rate;
    }
    saved = null;
  }

  function tick() {
    if (!isActive()) {
      restore();
      return;
    }
    const video = findVideo();
    if (video && adIsShowing()) handleAd(video);
    else restore();
  }

  // ---------- State ----------

  function apply() {
    if (isActive()) injectStyle();
    else {
      removeStyle();
      restore();
    }
  }

  injectStyle();
  chrome.storage.local
    .get({ enabled: true, allowlist: [] })
    .then((s) => {
      state = s;
      apply();
    });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const key of ['enabled', 'allowlist']) {
      if (changes[key]) state[key] = changes[key].newValue;
    }
    apply();
  });

  setInterval(tick, 250);
})();
