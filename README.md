# Clearview Ad Blocker (v1.0.1)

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

## EasyList Included
In V1.0.1 We have made it a simple download and run system. No need to do anything past loading it in chrome.

Hand-picked domains live in tools/seed-ads.txt and tools/seed-trackers.txt and are always
included (they cover ad, analytics and device-maker trackers that EasyList doesn't).

EasyList and EasyPrivacy are licensed under GPLv3+ / CC BY-SA 3.0. If you publish the
extension with these rules in it, credit the lists and follow their licenses.


Licenses: see THIRD_PARTY_NOTICES.md.
