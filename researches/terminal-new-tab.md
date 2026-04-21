# Opening a New Terminal Tab from Tauri/Rust without Accessibility — Research Report

## Verdict
There is **no pure-AppleScript way to open a new *tab*** in Terminal.app on modern macOS — every documented trick (`do script "" in window 1`, `make new tab`, `AppleWindowTabbingMode=always`) now opens a **new window**, verified live on Darwin 24.6.0. **Cleanest path: switch the command target to iTerm2** (one-shot AppleScript, no Accessibility), and keep Terminal `do script` (new window) as the fallback when iTerm2 is absent.

## What actually works without Accessibility

| Technique | Works? | Result | Accessibility needed? |
|---|---|---|---|
| `osascript -e 'tell app "Terminal" to do script "CMD"'` | Yes | **New window** (not tab) | No |
| `tell window 1 to do script "CMD"` (even with `AppleWindowTabbingMode=always`) | Opens window | **New window**, verified live | No |
| `make new tab at end of tabs of window 1` | **Fails** with `-10000` | n/a | n/a |
| `System Events` keystroke Cmd-T / menu click | Yes | New tab | **Yes** |
| CGEventPost / `enigo` crate | Yes | keystroke | **Yes** (required since 10.14; unchanged on Sonoma/Sequoia) |
| `open -na Terminal` | Yes | **New window** | No |
| Terminal URL scheme / `--new-tab` flag | Does not exist | n/a | n/a |
| iTerm2 `create tab with default profile command "CMD"` | Yes | **New tab** | No |

Live verification: `osascript -e 'tell application "Terminal" to do script "..."'` went from 4 windows to 5 windows, `tabs of window 1` stayed at 1 — confirming the forum "tab" claims are stale (pre-Big Sur).

## Best technique with Accessibility (if you accept it)
`tell application "System Events" to tell process "Terminal" to keystroke "t" using command down` followed by `keystroke "CMD\n"` is the only reliable way to get a real tab. It needs your Tauri bundle (signed, stable bundle ID) to be in Accessibility. In Sequoia, any code change re-signs the bundle and invalidates the grant — document this for the user, or they will re-blame you monthly.

## iTerm2 alternative (recommended)
iTerm2's AppleScript dictionary exposes `create tab with default profile command "CMD"` on the front window — no Accessibility, no System Events, returns a tab reference. This is the documented, stable API (AppleScript is deprecated-but-supported; the Python API is the forward path).

```applescript
tell application "iTerm2"
  activate
  if (count of windows) = 0 then create window with default profile
  tell current window to create tab with default profile command "claude --dangerously-skip-permissions"
end tell
```

Detect at runtime: `ls /Applications/iTerm.app`; if present, use it. Otherwise fall back to Terminal `do script` (new window is acceptable without a permission prompt).

## Detection (Rust)
Use the `macos-accessibility-client` crate; `application_is_trusted()` wraps `AXIsProcessTrusted()`, and `application_is_trusted_with_prompt()` wraps `AXIsProcessTrustedWithOptions` with `kAXTrustedCheckOptionPrompt=true`.

```rust
use macos_accessibility_client::accessibility::{application_is_trusted, application_is_trusted_with_prompt};
if !application_is_trusted() {
    application_is_trusted_with_prompt(); // shows system prompt
}
```
Deep-link the Settings pane with `open "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"`.

## Sources
- [MacScripter: New tab in Terminal without SystemEvents](https://www.macscripter.net/t/how-to-create-a-new-tab-in-terminal-app-without-using-systemevents/72627)
- [MacScripter: make new window/tab in Terminal without GUI scripting](https://www.macscripter.net/t/make-new-window-tab-in-terminal-without-gui-scripting/68870)
- [iTerm2 AppleScript docs](https://iterm2.com/3.4/documentation-scripting.html)
- [iTerm2 docs source on GitHub](https://github.com/gnachman/iterm2-website/blob/master/source/_includes/documentation-applescript.md)
- [macos-accessibility-client on docs.rs](https://docs.rs/macos-accessibility-client/latest/src/macos_accessibility_client/lib.rs.html)
- [Apple Developer: AXIsProcessTrusted](https://developer.apple.com/documentation/applicationservices/1460720-axisprocesstrusted)
- [jano.dev: Accessibility permission in macOS (2025)](https://jano.dev/apple/macos/swift/2025/01/08/Accessibility-Permission.html)
- [Apple Community: Sequoia keystroke permission churn](https://discussions.apple.com/thread/256121353)
- Local file: `/System/Applications/Utilities/Terminal.app/Contents/Resources/Terminal.sdef`
