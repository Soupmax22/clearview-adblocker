// Selectors for elements that should be hidden. Loaded before content.js.
// Each selector becomes its own CSS rule, so one bad selector can't break the rest.

globalThis.CLEARVIEW_RULES = {
  // Applied on every site. Kept to names that are specific to ads.
  generic: [
    // Google ad slots
    'ins.adsbygoogle',
    '.adsbygoogle',
    '[id^="google_ads_iframe"]',
    '[id^="div-gpt-ad"]',
    '[data-google-query-id]',
    '[data-ad-slot]',
    // Ad iframes from common networks
    'iframe[src*="doubleclick.net"]',
    'iframe[src*="googlesyndication.com"]',
    'iframe[src*="amazon-adsystem.com"]',
    'iframe[src*="adnxs.com"]',
    'iframe[src*="taboola.com"]',
    'iframe[src*="outbrain.com"]',
    'iframe[src*="criteo."]',
    // Ad links
    'a[href*="googleadservices.com/pagead"]',
    'a[href*="doubleclick.net/"]',
    // Common ad container names
    '.advertisement',
    '.ad-banner',
    '.ad-slot',
    '.ad-unit',
    '.ad-container',
    '.ad-wrapper',
    '.ad-placeholder',
    '.ad-box',
    '.adslot',
    '.adunit',
    '.banner-ad',
    '[id^="ad-slot"]',
    '[id^="ad_slot"]',
    '[aria-label="Advertisement"]',
    '[aria-label="advertisement"]',
    // Sponsored-link widgets
    '[id^="taboola-"]',
    '.trc_rbox_container',
    '.OUTBRAIN',
    '.ob-widget',
    '#carbonads'
  ],

  // Extra selectors for specific sites. These change often and may need updating.
  sites: [
    {
      hosts: [/(^|\.)youtube\.com$/],
      selectors: [
        '#masthead-ad',
        'ytd-ad-slot-renderer',
        'ytd-in-feed-ad-layout-renderer',
        'ytd-display-ad-renderer',
        'ytd-promoted-sparkles-web-renderer',
        'ytd-banner-promo-renderer',
        'ytd-companion-slot-renderer'
      ]
    },
    {
      // Reach plc sites use random-looking ad slot class names that share a prefix.
      hosts: [/(^|\.)walesonline\.co\.uk$/],
      selectors: [
        'div[class*="harzsgqwhv"]',
        '[id^="harzsgqwhv"]',
        'div:has(> div[class*="harzsgqwhv"]:only-child)'
      ]
    },
    {
      hosts: [/(^|\.)google\.[a-z.]+$/],
      selectors: ['#tads', '#tadsb', '#bottomads']
    }
  ]
};
