# Tauri MCP Research Report

## TL;DR
- **Peekaboo already does (a)+(b)+(c)** — screenshots, `click` by element text/coords/ID, `see` dumps a UI tree. It even ships its own MCP server (`peekaboo mcp serve`). You likely don't need to build a new screenshot/click MCP from scratch.
- **OpenClaw is chat-only** (Discord/Telegram/iMessage + agent gateway). It has `openclaw mcp serve` but only to expose *channels* — it cannot drive UI.
- **Console logs** are the only real gap: install `tauri-plugin-log` with `TargetKind::Webview` + `attachConsole` on the JS side, then tail the log file. A tiny wrapper MCP around Peekaboo + this log tail is the shortest path.

## Peekaboo surface (locally installed, v2026)
| Group | Commands |
|---|---|
| Capture | `image`, `capture`, `see` (screenshot + **UI tree with element IDs**), `list`, `window` |
| Interact | **`click` (by query text / `--on B1` ID / `--coords x,y`, `--double`, `--right`)**, `hotkey`, `type`, `paste`, `press`, `scroll`, `drag`, `swipe`, `move` |
| System | `app`, `dialog`, `menu`, `menubar`, `dock`, `space`, `clipboard`, `open` |
| AI/MCP | `agent`, **`mcp serve`** (stdio MCP server), `run` (script), `learn` |

So Peekaboo answers (a) `peekaboo image`, (b) `peekaboo click "Restart" --app Automation`, (c) `peekaboo see --app Automation --annotate --json`.

## OpenClaw surface
OpenClaw 2026.4.11 is a **chat-gateway + agent orchestrator**, not a UI automation tool. Top-level commands are `channels`, `message`, `agents`, `gateway`, `mcp` (exposes *channels* over MCP), `pairing`, `sessions`, `sandbox`, `skills`. No `click`, no `screenshot`, no `ax`. The user's hope that OpenClaw can drive Tauri UI is **refuted** — keep using it for Discord/iMessage, use Peekaboo for UI.

## Click / inspect recipe (ranked)
| Tool | One-liner to click "Restart" | Notes |
|---|---|---|
| **Peekaboo** (best) | `peekaboo click "Restart" --app YourTauriApp` | AX-aware, auto-focus, JSON output |
| AppleScript | `osascript -e 'tell application "System Events" to click button "Restart" of window 1 of process "YourTauriApp"'` | No extra install; slower |
| cliclick | `cliclick c:450,320` | Coord-only, blind |
| `axe`/Swift AX | — | Redundant once Peekaboo is present |

Inspect UI tree: `peekaboo see --app YourTauriApp --json` returns annotated element map with stable IDs (B1, T2…) you can feed back into `click --on`.

## Console-log recipe
WKWebView does **not** expose CDP. Safari's Web Inspector uses WebKit's own remote-debug protocol (not CDP) over USB/XPC and isn't meant for headless scripting; you'd need the [RemoteDebug iOS WebKit Adapter](https://github.com/RemoteDebug/remotedebug-ios-webkit-adapter) style translator, which is fragile on macOS WKWebView.

**Chosen approach — `tauri-plugin-log` + file tail.** On the Rust side register [`tauri-plugin-log`](https://github.com/tauri-apps/tauri-plugin-log) with `Target::new(TargetKind::LogDir {...})` and `Target::new(TargetKind::Webview)`; on the JS side:
```js
import { attachConsole } from '@tauri-apps/plugin-log';
await attachConsole(); // pipes console.* into plugin → log file
```
Your MCP then `tail -f ~/Library/Logs/<bundle-id>/<app>.log`. For a turnkey option use [`tauri-plugin-debug-tools`](https://github.com/8beeeaaat/tauri-plugin-debug-tools) which ring-buffers console messages and exposes them via a Tauri command (call from MCP with `tauri://` invoke or by reading the buffer file).

Fallback (no Tauri code change): enable `WKWebView.isInspectable = true` in a dev build, open Safari → Develop → your app → Show Web Inspector; not scriptable.

## Build vs extend — recommendation
**Write a thin new MCP, don't fork macos-automator-mcp.** Reasoning:

| Option | Fit |
|---|---|
| Use `peekaboo mcp serve` directly | 90% coverage (screenshot, click, AX tree). Try this first — may be all you need. |
| Fork [`macos-automator-mcp`](https://github.com/steipete/macos-automator-mcp) (already at `/Users/ahmed/Desktop/automation/references/macos-automator-mcp`) | AppleScript/JXA focused, 200 recipes, no webview-log story. Heavy for our needs. |
| **New tiny MCP (~150 LOC TS)** | Wraps `peekaboo` exec + log-file tail for the Tauri webview. One tool each: `screenshot`, `click`, `ui_tree`, `console_logs`. |

Suggested plan: (1) `peekaboo mcp serve` as primary, (2) a 1-file `tauri-console-mcp` that only serves `read_webview_logs` by tailing the plugin-log file. Total build time: a couple of hours.

## Sources
- [Peekaboo repo (steipete/Peekaboo)](https://github.com/steipete/Peekaboo) — confirmed via local `peekaboo --help`
- [tauri-plugin-log](https://github.com/tauri-apps/tauri-plugin-log) & [Logging | Tauri v2](https://v2.tauri.app/plugin/logging/)
- [tauri-plugin-debug-tools](https://github.com/8beeeaaat/tauri-plugin-debug-tools)
- [WebKit bug 154401 — `isInspectable`](https://bugs.webkit.org/show_bug.cgi?id=154401)
- [RemoteDebug iOS WebKit Adapter](https://kenneth.io/post/hello-remotedebug-ios-webkit-adapter-debug-safari-and-ios-webviews-from-anywhere)
- [macos-automator-mcp](https://github.com/steipete/macos-automator-mcp)
