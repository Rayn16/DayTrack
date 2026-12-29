# What DayTrack.exe answers on the PC

`http://127.0.0.1:5053`, for the phone app and for Gwen's own programs in `Documents\Gwen` and `Documents\Magik`.
The phone reaches the same address through Tailscale as `https://<pc>.ts.net/dt/…`.

Everything is JSON. `key` is the one in `Documents\Gwen\daytrack.json`; a wrong key gets 401. `/api/x` and `/.netlify/functions/x` are the same thing.

## `/api/pc`

| Call | Answer |
|---|---|
| `GET ?key=` | `{pc: true, gwen, version, ramadan: {active, day, iftar, suhoor}}`. `gwen`: her program answers. `iftar` and `suhoor` only come in Ramadan with a prayer city picked in DayTrack. |
| `GET ?key=&tomorrow=1` | `{date, tomorrow: [{name, time}]}`: what's on the list for the next day, things with a time first. Before 5 in the morning that's the day that already started. |
| `POST {key, action: "send", text?, image?, file?, name?}` | "Gwen, send this to my phone". `image` and `file` are data URLs, 20 MB at most. It lands in her chat on the phone with a notification. `{ok, id}` |
| `GET ?file=<id>` | The file. The id is random and works without the key, for 7 days. |
| `POST {key, action: "start" \| "lock" \| "update"}` | Runs `Start-Gwen.bat`, locks the PC, or updates DayTrack and starts it again without a window. |
| `POST {key, action: "report"}` | `{ok: true}`. Gwen's watchdog sends this every minute. Nothing is kept. |

## `/api/gwen` (POST)

| Body | Answer |
|---|---|
| `{key, persona, memory, notes}` | Her PC sends who she is, what she remembers and her notes (`dream: {date, slept}`, `plans`, `dates: {"MM-DD": "what"}`) every hour. |
| `{key, kit: true}` | `{apiKey, system}`: what the phone needs to answer by itself when the PC is off. |
| `{key, after}` | `{messages: [{at, text, file?}]}`: what she texted first after that time (in ms). |
| `{key, messages, context}` | `{text}`: an answer from Claude with her persona, when her own program isn't running. |

She texts first in the morning, two hours after a to-do that had a time, and on Sunday evening. Only when a phone looked in the last two days.

## `/api/sync`

| Call | Answer |
|---|---|
| `GET ?code=` | The whole data set: `{tasks, completedDays, player, …, updatedAt}`. `web/core.js` (`SHAPE`) has every field. |
| `GET ?code=&ver=1` | `{updatedAt}` |
| `POST {code, base, data}` | Merges `data` into what's here. `base` is the `updatedAt` the sender last got. Answers with the merged copy. |
| `POST {code, inbox: {id, name, date?, time?}}` | Adds a to-do. The next device that syncs takes it. |

`https://<pc>.ts.net:8443/sync` does only this, without Tailscale on the phone, and only for codes that are already here.

## Files

Data: `%APPDATA%\DayTrack\data`. A backup of everything goes into `Documents\Gwen\daytrack-backup` once a day, the last 7 are kept.
