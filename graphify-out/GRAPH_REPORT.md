# Graph Report - daytrack  (2026-12-29)

## Corpus Check
- 43 files · ~48,311 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 32 file(s) not represented in the graph (top: .xml 18, .woff2 8, (none) 2)
- WARNING: 32 of 79 files seen (41%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 839 nodes · 2262 edges · 33 communities (17 shown, 16 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b6411d97`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- MainActivity
- screens.js
- gwen.js
- PhoneTest.java
- app.js
- core.js
- lib/gwen.mjs
- did
- desktop/test.mjs
- Bridge
- android.content.Intent
- RecognitionListener
- Steps.java
- steps
- android.webkit.WebView
- data.js
- test.mjs
- steps
- WakeService
- CLAUDE.md
- sw.js
- What DayTrack.exe answers on the PC
- android.content.Context
- desktop/package.json
- WakeService
- org.json.JSONObject
- WakeService.java
- main.js
- package.json

## God Nodes (most connected - your core abstractions)
1. `T()` - 47 edges
2. `Bridge` - 40 edges
3. `MainActivity` - 38 edges
4. `h()` - 38 edges
5. `ymd()` - 33 edges
6. `habitPage()` - 29 edges
7. `PhoneTest` - 28 edges
8. `plus()` - 27 edges
9. `todayPage()` - 26 edges
10. `did()` - 24 edges

## Surprising Connections (you probably didn't know these)
- `What DayTrack.exe answers on the PC` --references--> `Gwen`  [INFERRED]
  desktop/API.md → android/app/src/main/java/com/rayn16/daytrack/Tiles.java
- `claude` --indirect_call--> `status()`  [INFERRED]
  desktop/test.mjs → netlify/functions/pc.mjs
- `tomorrow()` --calls--> `plus()`  [EXTRACTED]
  netlify/functions/pc.mjs → web/core.js
- `tomorrow()` --calls--> `ymd()`  [EXTRACTED]
  netlify/functions/pc.mjs → web/core.js
- `synced()` --calls--> `clean()`  [EXTRACTED]
  netlify/lib/gwen.mjs → web/core.js

## Import Cycles
- None detected.

## Communities (33 total, 16 thin omitted)

### Community 1 - "screens.js"
Cohesion: 0.09
Nodes (80): view(), BACK, FRONT, bossHours(), pathOf(), statsOf(), clockText(), dateText() (+72 more)

### Community 2 - "gwen.js"
Cohesion: 0.06
Nodes (74): alerts(), checkUpdate(), newest(), pcState(), clean(), cleanTask(), isObj(), meters() (+66 more)

### Community 4 - "app.js"
Cohesion: 0.08
Nodes (39): act, add(), addTyped(), app, arm(), ask, back(), bubble (+31 more)

### Community 5 - "core.js"
Cohesion: 0.14
Nodes (22): AR, between(), boss(), bossXP(), cleanDays(), cleanRun(), dow(), keepXP() (+14 more)

### Community 7 - "lib/gwen.mjs"
Cohesion: 0.12
Nodes (32): handler(), file(), files(), handler(), send(), start(), chain, handler() (+24 more)

### Community 8 - "did"
Cohesion: 0.25
Nodes (18): tomorrow(), facts(), armNow(), steps(), today(), widget(), amount(), bars() (+10 more)

### Community 9 - "desktop/test.mjs"
Cohesion: 0.11
Nodes (12): asked, call(), claude, code, data, dir, habit(), keys (+4 more)

### Community 13 - "Steps.java"
Cohesion: 0.09
Nodes (9): SensorEventListener, background_color, description, display, icons, name, short_name, start_url (+1 more)

### Community 15 - "steps"
Cohesion: 0.07
Nodes (26): defaults, runs-on, steps, run, GH_TOKEN, jobs, build, name (+18 more)

### Community 17 - "data.js"
Cohesion: 0.25
Nodes (7): BODY_STATS, BOSSES, CITIES, PATHS, PHONE, RULES, STATS

### Community 18 - "test.mjs"
Cohesion: 0.21
Nodes (17): status(), special(), habit(), now, alarms(), clock(), isRamadan(), newTask() (+9 more)

### Community 19 - "steps"
Cohesion: 0.08
Nodes (25): runs-on, steps, GH_TOKEN, PW, jobs, build, name, on (+17 more)

### Community 26 - "What DayTrack.exe answers on the PC"
Cohesion: 0.13
Nodes (8): Tiles, Add, Gwen, `/api/gwen` (POST), `/api/pc`, `/api/sync`, Files, What DayTrack.exe answers on the PC

### Community 35 - "desktop/package.json"
Cohesion: 0.07
Nodes (30): build, appId, electronLanguages, files, nsis, win, dependencies, @anthropic-ai/sdk@^0.131.0 (+22 more)

### Community 41 - "org.json.JSONObject"
Cohesion: 0.19
Nodes (3): DayWidget, Phone, Steps

### Community 43 - "main.js"
Cohesion: 0.08
Nodes (23): { app, BrowserWindow, Tray, Menu, Notification, protocol, shell, globalShortcut, screen }, ASKS, checkUpdate(), fs, HIDDEN, ICON, menu(), path (+15 more)

### Community 49 - "package.json"
Cohesion: 0.22
Nodes (10): dependencies, @anthropic-ai/sdk@^0.131.0, @netlify/blobs@^8.1.0, @anthropic-ai/sdk, @netlify/blobs, name, scripts, test (+2 more)

## Knowledge Gaps
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MainActivity` connect `MainActivity` to `PhoneTest.java`, `MainActivity.java`, `Bridge`, `android.content.Intent`, `RecognitionListener`, `android.webkit.WebView`, `WakeService`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `MainActivity` be split into smaller, more focused modules?**
  _Cohesion score 0.13405797101449277 - nodes in this community are weakly interconnected._
- **Why does `Bridge` connect `Bridge` to `MainActivity`, `android.content.Intent`, `android.content.Context`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `screens.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09019607843137255 - nodes in this community are weakly interconnected._
- **Why does `ymd()` connect `test.mjs` to `screens.js`, `gwen.js`, `app.js`, `core.js`, `lib/gwen.mjs`, `did`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Should `gwen.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06493506493506493 - nodes in this community are weakly interconnected._
- **Should `PhoneTest.java` be split into smaller, more focused modules?**
  _Cohesion score 0.07993197278911565 - nodes in this community are weakly interconnected._