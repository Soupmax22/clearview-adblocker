# Third-party notices

Clearview's blocking rules are generated from public filter lists. The lists belong
to their authors, and the rules built from them stay under the licenses below.

| List | Used for | License |
|---|---|---|
| EasyList (https://easylist.to) | Ad blocking rules and page cleanup selectors | GPLv3+ or CC BY-SA 3.0 |
| EasyPrivacy (https://easylist.to) | Tracker blocking rules | GPLv3+ or CC BY-SA 3.0 |
| Peter Lowe's Ad and tracking server list (https://pgl.yoyo.org/adservers/) | Extra ad server domains | See the list's site |
| d3ward's d3host list (https://github.com/d3ward/toolz) | Extra tracker domains (optional) | CC BY-NC-SA |

The rule files in the `rules/` folder and the files `cosmetic-generic.css` and
`cosmetic-sites.json` are adapted from these lists. The adaptation converts them to
Chrome's rule format and drops anything Chrome can't express.
