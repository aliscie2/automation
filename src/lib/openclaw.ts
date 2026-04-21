import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { log } from "./logger";

async function run(cmd: string, args: string[]): Promise<string> {
  log.info("shell", `${cmd} ${args.join(" ")}`);
  const result = await invoke<string>("run_shell", { cmd, args });
  return result;
}

// --- Peekaboo: read text from focused app via hotkey+clipboard ---

export async function readFocusedApp(): Promise<string> {
  // 1. Save current clipboard
  let prevClipboard = "";
  try {
    prevClipboard = await run("peekaboo", ["clipboard", "--action", "get"]);
  } catch {
    // clipboard might be empty or non-text
  }

  // 2. HIDE our window so the previous app regains focus
  const win = getCurrentWindow();
  await win.hide();
  await new Promise((r) => setTimeout(r, 400));

  // 3. Select all + copy in the NOW-focused app (Discord, Terminal, etc.)
  await run("peekaboo", ["hotkey", "--keys", "cmd,a"]);
  await new Promise((r) => setTimeout(r, 300));
  await run("peekaboo", ["hotkey", "--keys", "cmd,c"]);
  await new Promise((r) => setTimeout(r, 400));

  // 4. Read clipboard
  const text = await run("peekaboo", ["clipboard", "--action", "get"]);

  // 5. Deselect
  try {
    await run("peekaboo", ["hotkey", "--keys", "escape"]);
  } catch {
    // ignore
  }

  // 6. Show our window again
  await win.show();
  await win.setFocus();

  // 7. Restore previous clipboard
  if (prevClipboard && prevClipboard !== text) {
    try {
      await run("peekaboo", ["clipboard", "--action", "set", "--text", prevClipboard]);
    } catch {
      // ignore
    }
  }

  if (!text || text.trim().length < 10) {
    throw new Error("Could not read text from focused app");
  }

  log.info("peekaboo", `Read ${text.length} chars from focused app`);
  return text.trim();
}

export async function screenshotFocusedApp(): Promise<string> {
  const result = await run("peekaboo", ["image", "--mode", "frontmost", "--json"]);
  try {
    const parsed = JSON.parse(result);
    return parsed?.data?.path || result;
  } catch {
    return result.trim();
  }
}

// --- OpenClaw: Discord ---

export async function discordRead(
  target: string,
  limit: number = 20
): Promise<string> {
  return run("openclaw", [
    "message",
    "read",
    "--channel",
    "discord",
    "--target",
    target,
    "--limit",
    String(limit),
    "--json",
  ]);
}

export async function discordSearch(
  guildId: string,
  query: string,
  channelId?: string
): Promise<string> {
  const args = [
    "message",
    "search",
    "--channel",
    "discord",
    "--guild-id",
    guildId,
    "--query",
    query,
    "--limit",
    "10",
  ];
  if (channelId) args.push("--channel-ids", channelId);
  return run("openclaw", args);
}

export async function discordResolve(name: string): Promise<string> {
  return run("openclaw", ["channels", "resolve", "--channel", "discord", name]);
}
