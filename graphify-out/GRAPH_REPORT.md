# Graph Report - daytrack  (2026-12-29)

## Corpus Check
- 45 files · ~60,568 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 28 file(s) not represented in the graph (top: .xml 17, .woff2 4, (none) 2)
- WARNING: 28 of 78 files seen (36%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 931 nodes · 2517 edges · 36 communities (17 shown, 19 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 32 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6981d2ef`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- MainActivity
- screens.js
- gwen.js
- PhoneTest.java
- app.js
- figure.js
- lib/gwen.mjs
- store.js
- core.js
- Bridge
- walk.js
- RecognitionListener
- Steps.java
- steps
- android.webkit.WebView
- DayWidget
- .onShowFileChooser
- steps
- WakeService
- CLAUDE.md
- sw.js
- ymd
- .object
- What DayTrack.exe answers on the PC
- desktop/package.json
- WakeService
- android.content.Context
- WakeService.java
- main.js
- package.json

## God Nodes (most connected - your core abstractions)
1. `T()` - 52 edges
2. `h()` - 44 edges
3. `Bridge` - 40 edges
4. `MainActivity` - 38 edges
5. `habitPage()` - 35 edges
6. `ymd()` - 33 edges
7. `PhoneTest` - 28 edges
8. `did()` - 28 edges
9. `todayPage()` - 27 edges
10. `plus()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `What DayTrack.exe answers on the PC` --references--> `Gwen`  [INFERRED]
  desktop/API.md → android/app/src/main/java/com/rayn16/daytrack/Tiles.java
- `claude` --indirect_call--> `status()`  [INFERRED]
  desktop/test.mjs → netlify/functions/pc.mjs
- `habit()` --calls--> `newTask()`  [EXTRACTED]
  test.mjs → web/core.js
- `facts()` --calls--> `did()`  [EXTRACTED]
  netlify/lib/gwen.mjs → web/core.js
- `facts()` --calls--> `habits()`  [EXTRACTED]
  netlify/lib/gwen.mjs → web/core.js

## Import Cycles
- None detected.

## Communities (36 total, 19 thin omitted)

### Community 1 - "screens.js"
Cohesion: 0.08
Nodes (105): tomorrow(), armNow(), today(), view(), widget(), amount(), around(), boss() (+97 more)

### Community 2 - "gwen.js"
Cohesion: 0.17
Nodes (31): pcState(), wake(), ask(), canTalk, cfg(), chat, claude(), clearChat() (+23 more)

### Community 4 - "app.js"
Cohesion: 0.08
Nodes (36): act, add(), app, arm(), ask, back(), bubble, buzz() (+28 more)

### Community 5 - "figure.js"
Cohesion: 0.08
Nodes (51): anchors(), at, both(), buffer(), calm(), cam, canvas, clamp() (+43 more)

### Community 7 - "lib/gwen.mjs"
Cohesion: 0.10
Nodes (39): handler(), file(), files(), handler(), send(), start(), chain, handler() (+31 more)

### Community 8 - "store.js"
Cohesion: 0.15
Nodes (25): hours(), clean(), changed(), EXE, get(), inbox(), joinSync(), KEYS (+17 more)

### Community 9 - "core.js"
Cohesion: 0.05
Nodes (44): asked, call(), claude, code, data, dir, habit(), keys (+36 more)

### Community 11 - "walk.js"
Cohesion: 0.13
Nodes (25): alerts(), checkUpdate(), newest(), steps(), meters(), setAmount(), walkSums(), setClaudeKey() (+17 more)

### Community 13 - "Steps.java"
Cohesion: 0.09
Nodes (9): SensorEventListener, background_color, description, display, icons, name, short_name, start_url (+1 more)

### Community 15 - "steps"
Cohesion: 0.07
Nodes (26): defaults, runs-on, steps, run, GH_TOKEN, jobs, build, name (+18 more)

### Community 19 - "steps"
Cohesion: 0.08
Nodes (25): runs-on, steps, GH_TOKEN, PW, jobs, build, name, on (+17 more)

### Community 23 - "ymd"
Cohesion: 0.23
Nodes (20): status(), addTyped(), alarms(), takeActions(), clock(), isRamadan(), newTask(), nextPrayer() (+12 more)

### Community 26 - "What DayTrack.exe answers on the PC"
Cohesion: 0.13
Nodes (8): Tiles, Add, Gwen, `/api/gwen` (POST), `/api/pc`, `/api/sync`, Files, What DayTrack.exe answers on the PC

### Community 35 - "desktop/package.json"
Cohesion: 0.07
Nodes (30): build, appId, electronLanguages, files, nsis, win, dependencies, @anthropic-ai/sdk@^0.131.0 (+22 more)

### Community 41 - "android.content.Context"
Cohesion: 0.23
Nodes (3): BossAlarm, PollReceiver, Reminders

### Community 43 - "main.js"
Cohesion: 0.06
Nodes (29): { app, BrowserWindow, Tray, Menu, Notification, protocol, shell, globalShortcut, screen }, ASKS, checkUpdate(), fs, HIDDEN, ICON, menu(), path (+21 more)

### Community 49 - "package.json"
Cohesion: 0.22
Nodes (10): dependencies, @anthropic-ai/sdk@^0.131.0, @netlify/blobs@^8.1.0, @anthropic-ai/sdk, @netlify/blobs, name, scripts, test (+2 more)

## Knowledge Gaps
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MainActivity` connect `MainActivity` to `PhoneTest.java`, `MainActivity.java`, `Bridge`, `RecognitionListener`, `android.webkit.WebView`, `.onShowFileChooser`, `WakeService`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `screens.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07577302072714917 - nodes in this community are weakly interconnected._
- **Why does `Bridge` connect `Bridge` to `MainActivity`, `.onShowFileChooser`, `android.content.Context`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `PhoneTest.java` be split into smaller, more focused modules?**
  _Cohesion score 0.07993197278911565 - nodes in this community are weakly interconnected._
- **Why does `ymd()` connect `ymd` to `screens.js`, `gwen.js`, `app.js`, `lib/gwen.mjs`, `store.js`, `core.js`, `walk.js`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08013937282229965 - nodes in this community are weakly interconnected._
- **Should `figure.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07692307692307693 - nodes in this community are weakly interconnected._