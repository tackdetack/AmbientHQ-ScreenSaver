# AmbientHQ

A browser-based multi-monitor ambient dashboard. Choose a monitor in Display studio, place and configure widgets directly, and open its display in a browser window. Use Fullscreen or F11 on the target monitor. Templates are optional, not a prerequisite.

Settings are stored locally in the browser. Export and import JSON to move configurations between browsers or devices. Each display has its own independently editable 12-by-8 design. The standalone HTML needs no local installation, database, or account.

Shabbos Mode uses the Hebcal Shabbat and Zmanim APIs. It follows the selected city, candle-lighting offset, and Havdalah convention. The default is Teaneck, NJ (GeoNames 5105262), 18 minutes and 8.5 degrees. Hebrew dates advance at sunset if sunset data is available. Weather is sourced from Open-Meteo. A verified current-week fallback is included for the first week.

iCalendar widgets need a CORS-enabled feed URL; RSS now uses the server endpoint described below; web embeds need a provider that permits iframe embedding. Calendar input is manual or a compatible feed, not an authenticated Outlook integration. For screen-on behavior, supported browsers request a screen wake lock, subject to browser and OS policy. Fullscreen is user-initiated. No cloud database or cross-browser synchronization is implemented in this release.

## Feature history

The following release notes describe older versions; the v2 workflow below supersedes the old layout editor.

### 1.1 Ambient effects
The Ambient Effects gallery adds nine original visualizations: lava lamp, aquarium, fireplace, starfield, northern lights, rainy window, snowfall, bouncing shapes and jellyfish. Preview any scene full-screen, create a full-screen layout, create a four-scene sampler, or add effects to an existing grid. Speed, detail density, color theme and title visibility can be adjusted per widget. Animations are drawn procedurally in Canvas without external image or video feeds and are throttled when off-screen.

## 1.2 Feed management and X search
The RSS Feeds administration page stores an editable source list, permits bulk import as one URL or name | URL per line, tests sources, and shows a deduplicated chronological aggregate. The RSS news widget supports all enabled feeds, selected enabled feeds, or an individual public feed URL. The same-origin Worker endpoint retrieves public RSS, Atom, and JSON Feed documents with limited redirects, a bounded response size, and a five-minute in-memory cache. Public feeds that require authentication, block automated retrieval, or return non-feed resources are not supported.

The X keyword-search widget uses public recent search via the official X API v2, with query, language, repost filter, result limit, refresh interval and an explicit enable switch. Set the private Site environment secret X_BEARER_TOKEN with an X developer application's app-only bearer token and appropriate search access; never place it in browser storage or source. Requests are cached by query for 15 minutes in the Worker isolate. Provider usage or billing is subject to the account's X API plan. The widget cannot show live posts until the token and API entitlement are supplied. Server endpoints require a signed-in Site visitor.

Build: node scripts/build.mjs. Tests: node --test scripts/test.mjs.

## 1.3 X keyword groups
The X Keyword Groups admin page includes thirteen preconfigured public-search groups: the ten original local, regional, global, institutional, antisemitism, protest, extremism, official-advisory, Israeli-interest and multilingual searches, plus three supplementary digital/physical/local-public-safety groups. All presets start disabled to avoid unwanted API usage. Groups may be enabled independently, edited, added, removed, or restored if missing. A widget can use all enabled groups, selected enabled groups, or a legacy/custom query. Higher-priority groups are checked first, with no more than three client requests running concurrently. Posts are deduplicated by ID, ordered by recency, and identify their matching search groups. The normal X bearer-token requirement and API charges still apply.

## 1.4 Responsive feeds and free security monitoring
RSS and sports headlines display the timestamp in the configured time zone and refresh every 30 minutes while an appropriate layout or admin feed page is open. New headlines enter at the top; the widget scrolls through its list. The sports combined mode alternates the scoreboard and sports news after scrolling through each page. Live scores retain their separately configurable faster refresh. The hourly forecast shows current conditions and up to six upcoming hours. Widgets use available tile dimensions, keeping the most relevant information visible instead of shrinking list typography for a small grid.

Existing keyword groups retain their terms, enable switches, and editability. Defaults and migrated prior X API groups use the no-cost Google News RSS provider; select Google News only, Bluesky only, custom public RSS or the official X API individually if desired. Google News is not an X-post source and its RSS search is undocumented. Bluesky public search is an optional experimental provider (the preview returned HTTP 403); direct manual Bluesky search remains available. The manual X link opens X without server-side collection. No paid X access is required for the free keyword mode. These are situational-awareness leads, not emergency or verified threat alerts.

## 1.5 Free RSS keyword search
The active keyword widget uses Google News and Bing News public RSS search, with shorter search variants for complex keyword groups, per-group test searches, a results preview, automatic refresh, and source-status counters. Bing's RSS results are intended for personal non-commercial use. These feeds provide news headlines rather than X posts. The optional legacy X and Bluesky server routes are retained for compatibility, but the keyword widget does not call them. Custom public RSS feeds remain supported. Existing enabled selections are preserved; configurations with no enabled groups on upgrade activate four recommended security groups. Group selections remain editable and can be disabled afterward. Results can include older stories; timestamps are displayed and older stories labeled.

## 1.6 Local and global RSS widgets
RSS sources are categorized in admin as Local (Teaneck/Bergen County and NY/NJ area) or Global. Existing uncategorized sources are classified from their URL and name, with unrecognized sources assigned to Global. Edit the category in the source list or feed editor. Existing RSS widgets migrate to the global widget in place unless all selected sources are local or their single custom URL is detected as local. Their coordinates, IDs, titles (except the old default), settings and source selections remain intact. Add the other widget from the library when desired. Each widget supports a separate source selection, headline limit up to 100, font size, automatic scrolling and 30-minute refresh.

## 1.7 Zero-install browser launcher
The hosted Site is the browser-only deployment: no local server, software installation, database or API credentials are needed. Keep Chrome signed in to the private Site. Open the display manager or use the dedicated launcher at /?launch=1. Each display, the launcher and the admin page have a downloadable Windows Internet Shortcut (.url) that points to the current Site origin and route, not an executable. If Chrome is the default Windows browser, double-click the shortcut to open it in Chrome; the user may use Chrome's native browser shortcut creation instead. Move each window to its monitor and use F11 or the Fullscreen button. Browsers need user interaction to enter fullscreen and can block multi-window launch, so individual display launch buttons always remain available. Layout state is saved in browser local storage and shared by windows of the same profile. Live feeds use the hosted relay.

## Display studio (v2)

Choose a monitor in Display studio, add or replace a widget, drag it to move (or swap when both fit), and resize using its lower-right handle. Select a widget to edit its settings. Display settings, including the preview aspect ratio, background and Shabbos options, are in the same inspector. Each display owns its design; applying a template copies the design and widget configuration. Templates are optional, and the old layouts are retained as templates when upgrading. Undo and redo are available for the design being edited (within the current session).

## Standalone HTML and GitHub

Run `npm run build:portable` (requires Node.js and Python 3 to build, not to use). The output is `dist-portable/AmbientHQ.html`. Double-click it to open in Chrome. No local server, account, database, or installation is required. Keep the file in one folder; browser file-origin storage behavior can differ, so export a configuration backup before moving the file.

The default build contains no private relay credentials. Clocks, effects, accessible direct feeds, and direct weather/Hebcal requests remain independent of a relay. For sources that block browser CORS, configure a compatible HTTPS relay origin and key in Settings. The relay contract is GET `/api/health`, `/api/rss?url=...`, and `/api/sports/scores?...` and `/api/sports/news?...`, using `X-Ambient-Key` and CORS support for local file origins. Relay settings are stored separately from the dashboard export. A user's saved key is not a secure server-side secret, so protect the relay with its own limited credentials, rate limits, and URL validation.

For an individual private build, pass JSON over stdin to `python3 scripts/build-portable.py --config-stdin` with `output`, `relay`, and `key`. Do not commit or distribute a private HTML build, key, or configuration containing a credential. The default build and repository source may be shared without including a personal key. This is a build recipe, not an account sign-in.

## GitHub Pages

The live site serves the credential-free build from the **main** branch, **/docs** folder. Run `npm run build:pages` before publishing changes. Open Settings to configure a compatible data relay (never embed or commit its access key). The public build does not need a GitHub or ChatGPT account.
