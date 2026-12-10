# Chrome and Firefox extension for Pathbuilder characters: feasibility and cost

Research for enmaku/portfolio-site#633 (child of map #621). Researched 2026-12-09 from public primary sources only (no pathbuilder2e.com calls, no browser). Every claim has a source URL. Anything not confirmed from a source I read is marked **unverified**.

Question: can one codebase serve a Chrome and a Firefox extension whose toolbar button is available only on pathbuilder2e.com and opens a popup dropdown of characters read from the page origin's IndexedDB (`pathbuilder2e_db`, stores `saves` and `saveIDs`)? What do distribution and store rules add?

## Summary

### Feasibility verdict

| Browser | Verdict | Why |
| --- | --- | --- |
| Chrome desktop (MV3) | **Feasible, low risk** | `action` + `declarativeContent` `ShowAction` (or `action.enable/disable`), popup up to 800x600, isolated-world content script shares page-origin IndexedDB. |
| Firefox desktop (MV3) | **Feasible, low risk** | `action` API since Firefox 109, event-page background, content script shares page-origin IndexedDB. `declarativeContent` does not exist, so per-site enabling uses `tabs`/`action.enable(tabId)` or `page_action.show_matches`. |
| Firefox for Android | **Feasible in principle, unverified in detail** | `action` supported since 109 as an Add-ons menu item; popup is a full overlay; per-tab disable behaviour in that menu not confirmed. Pathbuilder's own mobile UX is also unknown. Treat as stretch goal. |
| Chrome on Android (phone) | **Not possible** | No official extension support in the normal phone app as of 2026; only an experimental "desktop Android" build. |

### Recommended architecture (one paragraph)

Build one WXT (Vite-based) project with Vue 3 for the popup, targeting Chrome MV3 and Firefox MV3 from the same source (`wxt build -b chrome`, `wxt build -b firefox --mv3`), using the native `browser` namespace (no polyfill). Manifest: `host_permissions` of exactly `https://pathbuilder2e.com/*` (add `https://www.pathbuilder2e.com/*` only if the site serves on www), `permissions: ["storage"]` (plus `declarativeContent` on Chrome only), `action` with `default_popup`, `background` with both `service_worker` (Chrome) and `scripts` (Firefox, event page), `browser_specific_settings.gecko` with a stable `id`, `data_collection_permissions` and `gecko_android: {}` if Android is wanted. A content script matched only to the Pathbuilder origin (isolated world, default) opens `pathbuilder2e_db`, reads `saveIDs` (list) and `saves` (JSON strings), and answers `runtime.onMessage` requests from the popup via `tabs.sendMessage(activeTabId)`; the popup is the UI and any Firestore sync; the background only does enable/disable and badge. The toolbar button is greyed out everywhere except Pathbuilder: on Chrome via `action.disable()` at install plus `declarativeContent` `ShowAction` rules for `hostEquals: pathbuilder2e.com`; on Firefox via global `action.disable()` and per-tab `action.enable(tabId)` from `tabs.onUpdated`/`onActivated` (or `page_action` with `show_matches`). Ship Chrome through the Web Store (unlisted is a fine starting visibility) and Firefox through AMO (listed or signed-unlisted).

### Risks

1. **Firefox has no `declarativeContent`**: the API is unimplemented (tracking bug open, "on hold"), so two enable/disable code paths are needed. Source: https://bugzilla.mozilla.org/show_bug.cgi?id=1435864
2. **Pathbuilder can change its IndexedDB schema** (`pathbuilder2e_db` v3 today, per the map) with no notice; the extension reads an undocumented store. Needs defensive parsing and a version check. (Project-level risk, not a store rule.)
3. **Privacy/data policy load**: reading the user's characters and sending them to our Firestore is "user data" handling for both stores: privacy policy, prominent in-product disclosure, Limited Use certification (Chrome), `data_collection_permissions` declaration (Firefox, required for new AMO submissions since 2025-11-03). Firestore is a third party, so the data-transfer rules apply to it. See evidence sections 7 and 8.
4. **Extra reviewer attention for reading another site's data**: no policy text I read singles out "extension reads another site's data" as its own category, but both stores scrutinise permissions and data flows; our narrow single-host permission is the best mitigation. Chrome states broad host permissions lengthen review; ours is narrow. Third-party site terms (Pathbuilder's own ToS) were **not read**: **unverified**.
5. **Trademark/naming**: store listing naming "Pathbuilder" may need care; I did not read either store's trademark policy: **unverified**.
6. **Firebase SDK and "no remote code"**: Chrome's MV3 guide says libraries that fetch code at runtime (it names Firebase) must be bundled or replaced. Use the modular, bundled Firestore SDK; do not load SDK scripts from a CDN. Source: https://developer.chrome.com/docs/extensions/develop/migrate/improve-security
7. **Firefox source-code submission**: bundled/minified output requires uploading source plus build instructions; reviewers rebuild and diff. Manageable with WXT's sources zip. Source: https://extensionworkshop.com/documentation/publish/source-code-submission/
8. **Review time is not predictable**: Chrome "a few days up to a few weeks"; AMO publishes no figure.
9. **Service worker / event page eviction**: all state must live in storage; listeners at top level.
10. **Auth inside the extension** (for Firestore) is a separate design problem for the sync-backend ticket and not researched here.

### Facts a UI prototype needs

- **Popup size**: Chrome: "The popup's size must be between 25x25 and 800x600 pixels" (it sizes to content). https://developer.chrome.com/docs/extensions/reference/api/action . Firefox desktop limit: **unverified** (not stated on the MDN pages I read); design to 800x600 max and test. Firefox for Android: popup "opens as an overlay, covering the browser window", so design a full-width responsive layout. https://extensionworkshop.com/documentation/develop/differences-between-desktop-and-android-extensions/
- **Popup HTML rules**: no inline `<script>`; `<script src>` only (MV3 CSP allows only `'self'` and `'wasm-unsafe-eval'` for scripts). https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/action ; https://extensionworkshop.com/documentation/develop/manifest-v3-migration-guide/
- **Badge**: `action.setBadgeText({text, tabId?, windowId?})`; about four characters fit; empty string clears; tab-specific text resets when the tab navigates; Chrome 152+ rejects text over 100 bytes. Background and text colours are settable (`setBadgeBackgroundColor`, `setBadgeTextColor`, RGBA arrays). https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/action/setBadgeText ; https://developer.chrome.com/docs/extensions/reference/api/action . Good for a sync-count or error dot; per-character sync icons must be drawn inside the popup, not the badge.
- **Toolbar icon states**: a disabled action cannot be clicked; Chrome's `ShowAction` greys it out on non-matching pages. SVG default icons are not supported in Chrome (PNG needed); Firefox supports SVG and `theme_icons`. https://developer.chrome.com/docs/extensions/reference/api/declarativeContent ; https://raw.githubusercontent.com/mdn/browser-compat-data/main/webextensions/manifest/action.json
- **`openPopup()`**: Chrome 127+, Firefox 109+ (user gesture needed before Firefox 149; no gesture needed from Firefox 149, desktop only). Not needed for the base design. https://raw.githubusercontent.com/mdn/browser-compat-data/main/webextensions/api/action.json ; https://blog.mozilla.org/addons/2026/04/23/webextensions-api-changes-firefox-149-152/
- Android: no browser-level `menus`, `commands`, `windows`, `history`, etc.; the action appears as a menu item whose label is `default_title`. https://extensionworkshop.com/documentation/develop/differences-between-desktop-and-android-extensions/

## Evidence

### 1. Manifest V3 on Firefox: event pages, not service workers

- Firefox MV3 GA: Firefox 109; developer preview Firefox 101; non-persistent background (event pages) since Firefox 106. https://extensionworkshop.com/documentation/develop/manifest-v3-migration-guide/
- "`background.service_worker` is not supported" in Firefox (bug 1573659); Firefox uses `background.scripts`/`page`. From Firefox 121 the background starts even if `service_worker` is also present. `persistent` defaults to `false` in MV3 and `true` is an error. https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background
- Chrome supports `service_worker`; since Chrome 121, `scripts`/`page` in an MV3 manifest are ignored rather than rejected. MDN's cross-browser recipe is to specify both keys: Chrome uses `service_worker`, Firefox uses `scripts`. Same source.
- Chrome service worker lifecycle: terminated after 30 s idle; a message from the popup wakes it; do not keep state in globals. https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle
- Firefox MV3 differences: `browser_action` becomes `action`; host permissions move to `host_permissions`; from Firefox 127 they are shown in the install prompt (users can revoke them, so check before use); CSP script-src only `'self'` and `'wasm-unsafe-eval'`; `gecko.id` is mandatory for MV3 signing. Same migration guide plus https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings
- Chrome 148 exposes every API under `browser` as well as `chrome`; `runtime.onMessage` listeners may return a Promise. Chrome 148 is the baseline for dropping the polyfill (set `minimum_chrome_version` "148" or alias `globalThis.browser ??= chrome`). https://developer.chrome.com/docs/extensions/develop/concepts/browser-namespace

### 2. `action` API and enabling per origin

- Chrome `action`: enabled on every tab by default; `enable`/`disable` accept an optional `tabId`; tab settings take priority over global; `default_state: disabled` exists in the Chrome docs; with a popup set, `onClicked` does not fire. https://developer.chrome.com/docs/extensions/reference/api/action
- Chrome `declarativeContent` `ShowAction` (Chrome 97+) "sets the extension's toolbar action to an enabled state while the corresponding conditions are met"; otherwise the action is greyscale. `PageStateMatcher.pageUrl` takes a UrlFilter (`hostEquals`, `hostSuffix`, ...). Needs only the `declarativeContent` permission, not host permissions. Rules persist across sessions, so call `removeRules` then `addRules` on install. https://developer.chrome.com/docs/extensions/reference/api/declarativeContent
- Gotcha: the action doc's own example calls `action.disable()` on install and uses `declarativeContent` to enable; `action.isEnabled()` returns false for actions enabled only via `declarativeContent`. https://developer.chrome.com/docs/extensions/reference/api/action
- Firefox `action`: MV3 only; `enable`, `disable`, `isEnabled`, `setBadgeText` all Firefox 109 (desktop and Android). BCD lists no `default_state` key for the `action` manifest key, so Firefox **has no `default_state`** per the compat data (disable globally in code instead). https://raw.githubusercontent.com/mdn/browser-compat-data/main/webextensions/api/action.json ; https://raw.githubusercontent.com/mdn/browser-compat-data/main/webextensions/manifest/action.json
- MDN does not say what `disable()` with no `tabId` does in Firefox (likely global, matching Chrome): **unverified**. https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/action/disable
- Firefox does not implement `declarativeContent`; metabug 1435864 open, comment: development "on hold"; alternatives `tabs` and `webNavigation`. https://bugzilla.mozilla.org/show_bug.cgi?id=1435864
- `page_action` in Firefox: manifest accepts `show_matches` (Firefox 59, Android 79) and `hide_matches`; "page actions are always hidden by default unless `show_matches` is given"; the button sits in the address bar; popups allowed. Chrome: `page_action` is MV2 only and `show_matches` is not supported. MDN lists "Manifest version 2 or higher" for the key, but MV3 behaviour is thinly documented, so **MV3 `page_action` in Firefox is lightly verified**. https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/page_action ; https://raw.githubusercontent.com/mdn/browser-compat-data/main/webextensions/manifest/page_action.json ; https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/pageAction
- Match pattern: a path is mandatory; `https://pathbuilder2e.com/*` is the host-only form; `*://*.pathbuilder2e.com/*` also covers subdomains. https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Match_patterns

### 3. Content scripts reading page-origin IndexedDB

- Content scripts run in an isolated world (Chrome) or with Xray vision (Firefox); they see the page DOM but not page JS variables. Default `world` is `ISOLATED`. https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts ; https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Content_scripts
- Neither doc states explicitly that web storage APIs resolve to the page origin. The primary-source statement I found is from a Mozilla engineer in Firefox bug 1857908: "IndexedDB in content scripts is the one shared with the origin the content script is running in", and the page can observe and modify it. The same bug shows a Firefox quirk: values read from IndexedDB in a content script are Xray-wrapped, so adding properties throws; `structuredClone()` avoids it (Chrome does not need it). https://bugzilla.mozilla.org/show_bug.cgi?id=1857908
- A Chromium extensions-list thread reports the same on Chrome (page IndexedDB reachable, the extension's own background IndexedDB not); this is a forum source, not official docs. https://groups.google.com/a/chromium.org/g/chromium-extensions/c/MltbW8OuYAg
- Actual read of `pathbuilder2e_db` (v3, `saves`/`saveIDs`) has not been tested in this ticket (no browser allowed): **unverified end to end**. Prototype should confirm, including behaviour while Pathbuilder itself holds the DB open or upgrades its version (open without a version argument).
- Content scripts do not get host-privileged cross-origin fetch; "cross-origin requests are always treated as such in content scripts"; have the background or popup fetch and validate messages. https://developer.chrome.com/docs/extensions/develop/concepts/network-requests
- Messaging: content script and extension pages use `runtime.sendMessage`/`onMessage`/`connect`; the popup targets one tab with `tabs.sendMessage(tabId, ...)`. MDN's content-script page names background scripts as the messaging target and does not discuss popups, but the API is the same. Page scripts can forge messages to content scripts only via `window.postMessage`, so never trust the page; treat data read from IndexedDB as untrusted (also advised for `wrappedJSObject`). https://extensionworkshop.com/documentation/develop/build-a-secure-extension/

### 4. Minimal permissions and no remote code

- Chrome: request "the minimum permissions consistent with the purpose"; justify each permission in the dashboard Privacy tab. https://developer.chrome.com/docs/webstore/cws-dashboard-privacy
- Firefox policy: "Add-ons must only request those permissions that are necessary"; add-ons "must be self-contained and not load remote code for execution". https://extensionworkshop.com/documentation/publish/add-on-policies/ (page dated Dec 01, 2026 by its own header)
- Chrome MV3: no `eval`/`new Function`/remote scripts; remote JSON config and remote web services allowed; Firebase-style libraries must be bundled at build time. https://developer.chrome.com/docs/extensions/develop/migrate/improve-security ; policy: https://developer.chrome.com/docs/webstore/program-policies/policies
- Candidate permission set: `host_permissions` for the one Pathbuilder origin (also supplies `tab.url` for that origin), `storage`, plus `declarativeContent` on Chrome. Network access to Firestore needs no extension permission if made from the popup/background to a CORS-enabled endpoint (not researched; belongs to the sync-backend ticket).

### 5. Chrome Web Store: listing, fees, review

- One-time registration fee payable in the developer dashboard; the amount is not on the register page. Searching surfaced only community reports of US$5 and an agreement saying the amount is at Google's discretion: **amount unverified from a first-party page**. https://developer.chrome.com/docs/webstore/register ; https://developer.chrome.com/docs/webstore/program-policies/terms
- Account notes: developer email cannot be changed after creation; registration is limited to supported countries; team members can be invited at no cost (I/O 2026 recap, post undated, written right after Google I/O 2026). https://developer.chrome.com/blog/extensions-io-2026 . Two-step verification: **unverified** (not stated on pages read).
- Review: "For most extensions, review is completed within a few days, but it can take up to a few weeks"; contact support if pending more than three weeks; longer for broad host permissions, new developers, new extensions, code changes, and after a rejection. https://developer.chrome.com/docs/webstore/review-process
- Rejections: email names the violated policy; live listing unaffected; appeals via dashboard. Same page.
- Listing requirements: Privacy practices tab needs a single-purpose description, permission justifications, remote-code answer, data-disclosure checkboxes plus Limited Use certification, and a privacy policy URL. https://developer.chrome.com/docs/webstore/cws-dashboard-privacy
- Visibility: Public, Unlisted (installable by anyone with the URL), Private (trusted testers / groups). "All visibility settings follow the same policy requirements and review process." https://developer.chrome.com/docs/webstore/cws-dashboard-distribution

### 6. Single purpose

- Chrome: "An extension must have a single purpose that is narrow and easy to understand." A "list Pathbuilder characters and sync them" extension fits; bundling unrelated features would not. https://developer.chrome.com/docs/webstore/program-policies/policies
- Firefox policy page does not use the term "single purpose"; the closest are "No Surprises" and "Add-ons must function only as described". https://extensionworkshop.com/documentation/publish/add-on-policies/

### 7. User data, privacy policy, Limited Use (Chrome)

- A privacy policy is required for any product that handles user data, even data stored locally, and must be linked in the dashboard. https://developer.chrome.com/docs/webstore/program-policies/user-data-faq
- Prominent disclosure and consent are required in the product's own UI, not only in the privacy policy or listing. Same source.
- Limited Use: data only to provide or improve the single purpose; transfers only for the single purpose, legal, security, or merger; no personalised ads; "Developers cannot allow humans to read user data" (with exceptions); a Limited Use disclosure on the homepage or one click away. Same source; policy text: https://developer.chrome.com/docs/webstore/program-policies/policies
- Data in transit must use HTTPS/WSS; data at rest strong encryption is expected (Firestore server-side is the project's concern). Same FAQ.
- The FAQ's examples of user data include "web browsing activity, form data, personal communications, and user-generated content"; a character sheet is plausibly user-generated content. This classification is my inference: **unverified**.

### 8. Firefox AMO: policies, privacy, data-collection manifest, review

- Policy page (last updated Dec 01, 2026): limit data transmission to what is necessary; clear user control over transmission; for add-ons compatible with Firefox 140 or later using the built-in consent system, accurately declare data practices in the manifest "including when they collect no data"; Firefox 139 and earlier need an in-add-on consent flow. https://extensionworkshop.com/documentation/publish/add-on-policies/
- Manifest key `browser_specific_settings.gecko.data_collection_permissions` is required for new AMO submissions from 2025-11-03; `required` takes `none` or categories such as `websiteContent`, `personallyIdentifyingInfo`, `browsingActivity`; `optional` also allows `technicalAndInteraction`. Which category a character sheet falls under is my judgment (`websiteContent` likely): **unverified**. https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings
- Source code: bundler output requires source upload plus README with build steps; reviewers rebuild and diff; default reviewer environment Ubuntu 24.04.4 ARM64, Node 24.14.0, npm 11.9.0; build tools must be open source and local; max 200 MB. https://extensionworkshop.com/documentation/publish/source-code-submission/
- Fees: no fee stated on the pages I read; the Distribution Agreement page returned 404. **Free is unverified from a primary source.**
- Review times: no official figure on the Workshop pages read. Mozilla staff posts on Discourse (secondary, forum) describe automated checks as quick and manual review as days to weeks, with no published average. https://discourse.mozilla.org/t/important-update-addressing-the-long-manual-review-times/148498 (title seen in search results only, body not read)
- Submission flow: choose "On this site" (listed) or "On your own" (signed, self-distributed); validator runs on upload. https://extensionworkshop.com/documentation/publish/submitting-an-add-on/

### 9. Self-distribution and updates

- Firefox: sign via AMO as unlisted; users install through "Install Add-on From File" (desktop) or a hidden menu on Android (tap the logo five times in About Firefox); a self-distributed signed file can also be offered as a web download. For self-managed updates add `update_url` (must be https) in `browser_specific_settings.gecko`. https://extensionworkshop.com/documentation/publish/install-self-distributed/ ; https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings ; https://extensionworkshop.com/documentation/publish/submitting-an-add-on/
- Chrome: the practical route is Web Store Unlisted or Private visibility (above). Off-store CRX installs on Windows/macOS: **unverified** (the Chrome distribute page I tried returned 404); an unpacked "Load unpacked" install is for development only (general knowledge, not sourced here).
- Firefox update minimums: the minimum version that can receive updates is 115.0 ESR or 128.0 (March 2025 root certificate expiry). MDN browser_specific_settings page above.

### 10. Mobile

- Firefox for Android: subset of WebExtensions; `action` supported; actions appear in the Add-ons section of the browser menu; popup is a full overlay; `storage.local/session/sync` supported (sync not tied to the Mozilla account); no `menus`, `commands`, `windows`, `history`, native messaging. Page last updated Jan 17, 2024. Which AMO extensions can be installed on release Firefox for Android: **unverified** (page silent). https://extensionworkshop.com/documentation/develop/differences-between-desktop-and-android-extensions/
- To appear on Android the manifest needs `"gecko_android": {}` under `browser_specific_settings`. MDN browser_specific_settings page above.
- Firefox Android compat for `action.enable/disable/setBadgeText`: listed as mirroring desktop 109 in BCD. https://raw.githubusercontent.com/mdn/browser-compat-data/main/webextensions/api/action.json . Whether a disabled action greys/hides its menu entry there: **unverified**.
- Chrome on Android: no official extension support in the phone app as of 2026; Chromium commits in March-April 2026 mention "extensions on desktop Android" only; secondary reporting, no Google announcement found. https://www.androidcentral.com/apps-software/chrome-for-android-is-getting-extensions-but-not-like-youd-expect (secondary source). Treat as unsupported.
- Even where the extension runs on Android, whether Pathbuilder's mobile UI keeps data in the same IndexedDB is unknown.

### 11. Tooling

- **web-ext** (Mozilla): `run` (temporary load with auto reload, `--target=firefox-android` for a connected device), `build`, `lint` (addons-linter), `sign` (AMO API key). Chromium target text was beyond the part I could read: **unverified**. https://extensionworkshop.com/documentation/develop/getting-started-with-web-ext/
- **webextension-polyfill**: repository archived by its owner on Jul 30, 2026; README says it "has served its purpose" and is a no-op where native `browser` exists (Chrome 148+). Do not add it to a new project. https://github.com/mozilla/webextension-polyfill ; https://developer.chrome.com/docs/extensions/develop/concepts/browser-namespace
- **WXT**: open-source, Vite/Nuxt-style framework; `-b chrome|firefox|firefox-android`, `--mv2/--mv3` (docs say Firefox defaults to MV2 unless `--mv3`; pass `--mv3` or set `manifestVersion`); per-browser entrypoint options (`matches`, `runAt`, `world` may be keyed by browser); `wxt zip -b firefox` also produces the sources zip AMO needs; `wxt submit` can upload to stores (Chrome, Firefox, Edge). Vue supported. Docs showed v0.21.5; release dates not visible, so currency is **unverified**. https://wxt.dev/guide/introduction.html ; https://wxt.dev/guide/essentials/target-different-browsers.html ; https://wxt.dev/guide/essentials/publishing.html ; https://github.com/wxt-dev/wxt
- **Plasmo**: React-centric; the docs I read show Chrome examples only and call the repo alpha software; no Firefox detail or maintenance state visible: **unverified**, not recommended for a Vue codebase. https://docs.plasmo.com/framework ; https://github.com/PlasmoHQ/plasmo
- **No framework**: viable for this size (one content script, one popup, one tiny background, two manifests). Costs: hand-maintained dual manifest, manual zips and AMO source zip. The repo already uses Vite and Vue, so WXT adds little new.
- **Recommendation**: WXT + Vue 3 + TypeScript, native `browser` namespace, `web-ext run` or WXT dev for Firefox, `wxt zip -b firefox` for AMO. Fallback if WXT proves heavy: plain Vite multi-entry plus a hand-written manifest per browser.

## Open uncertainties

1. Real read of `pathbuilder2e_db` from a content script on both browsers (including Pathbuilder holding the DB open, version upgrades, size of `saves`): needs a prototype in a real browser.
2. Chrome registration fee amount (reported US$5, not read from a primary page) and whether two-step verification is required.
3. AMO fees and review-time statistics (no primary source read; assumed free and days-to-weeks).
4. Firefox popup size cap, and `action.disable()` with no `tabId` semantics in Firefox.
5. Firefox for Android: disabled-action presentation, which AMO extensions are installable on release builds, and Pathbuilder mobile behaviour.
6. How the stores classify a character sheet (Chrome "user data" examples; Firefox `data_collection_permissions` category).
7. Pathbuilder's terms of service and each store's trademark policy regarding the name.
8. Chrome off-store install options and update mechanism (page not retrieved).
9. WXT current release and Firefox MV3 defaults (docs may lag); `page_action` MV3 behaviour in Firefox.
10. Firestore auth inside an extension (out of scope; sync-backend ticket).
