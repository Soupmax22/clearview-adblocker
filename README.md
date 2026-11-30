# Clearview Ad Blocker (MVP v1.0.0)

## Load it in Chrome
1. Go to chrome://extensions and turn on Developer mode.
2. Click "Load unpacked" and choose this folder (the one with manifest.json).
3. Pin the extension from the puzzle-piece menu.

## What works in this version
- Blocks about 100 well-known ad, tracker and popup domains (three rulesets in /rules).
- Master on/off switch. Cosmetic filtering and YouTube ad skipping follow it.
- Per-site pause and resume (reloads the tab).
- Blocked counter for the current page and all time.
- Cosmetic filtering: hides leftover ad containers and "Advertisement" labels,.

## Manage page
Click "Manage" in the popup. It opens a page inside the extension with your totals, a
14-day chart, the most blocked domains, the pages with the most blocking, and the list
of paused sites (resume one, or add one by name). You can also export your data or reset
the stats. Everything stays in the browser. Stats are
counted by watching for requests Chrome reports as blocked.

## Video ads (YouTube)
When a YouTube ad starts, Clearview mutes it, plays it at top speed, jumps to the end
and presses Skip when the button appears. It also hides overlay ads on the player.
It works on youtube.com and on YouTube videos embedded in other sites. The selectors are in youtube.js
and will need updating when YouTube changes its player.

## Add EasyList and EasyPrivacy
This needs Node 18 or newer. From this folder, run:

    node tools/build-lists.mjs

It downloads EasyList and EasyPrivacy from easylist.to (plus Peter Lowe's ad server list as an optional extra), converts them, and overwrites
rules/ads.json, rules/trackers.json, cosmetic-generic.css and cosmetic-sites.json.
Then reload the extension in chrome://extensions. Re-run it any time to update.
To use files you already downloaded:

    node tools/build-lists.mjs --ads easylist.txt --trackers easyprivacy.txt

Hand-picked domains live in tools/seed-ads.txt and tools/seed-trackers.txt and are always
included (they cover ad, analytics and device-maker trackers that EasyList doesn't).

EasyList and EasyPrivacy are licensed under GPLv3+ / CC BY-SA 3.0. If you publish the
extension with these rules in it, credit the lists and follow their licenses.

## Known limits of the MVP
- Run tools/build-lists.mjs to get the full EasyList and EasyPrivacy rules. Without it you only get the small starter set.
- Cosmetic selectors are a starter list in cosmetic-rules.js. Add more there if you spot an ad that slips through.

## Publishing to the Chrome Web Store
1. Run `node tools/build-lists.mjs` to generate the rules and cosmetic files.
2. Run `node tools/package.mjs`. It checks everything and creates `dist/clearview-1.0.0.zip`.
3. In the developer dashboard (one-time US$5 registration fee), upload that zip.
4. Fill in the listing using the files in the `store/` folder:
   - `listing.md`: name, summary, description, category
   - `permissions.md`: permission justifications and privacy answers
   - `privacy-policy.html`: host this publicly and paste its address
   - `screenshots/` and `promo-small-440x280.png`: store images
5. Add your contact email to the privacy policy, and check the name (see `store/listing.md`).
6. Submit for review. Reviews of extensions with broad site access can take longer.

Licenses: see THIRD_PARTY_NOTICES.md. The tester-derived domains can be left out with
`node tools/build-lists.mjs --no-d3host`.
