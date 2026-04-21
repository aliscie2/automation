import { Command } from "@tauri-apps/plugin-shell";
import { log } from "../logger";

export async function runShell(script: string, cwd?: string): Promise<{ stdout: string; stderr: string; code: number }> {
  const opts: any = cwd ? { cwd } : {};
  const cmd = Command.create("sh", ["-c", script], opts);
  const out = await cmd.execute();
  log.info("shell", `exit=${out.code} cwd=${cwd ?? "(none)"}: ${script.slice(0, 100)}`);
  return { stdout: out.stdout, stderr: out.stderr, code: out.code };
}

export async function spawnShell(script: string, cwd?: string): Promise<void> {
  const opts: any = cwd ? { cwd } : {};
  const cmd = Command.create("sh", ["-c", script], opts);
  await cmd.spawn();
  log.info("shell", `spawned cwd=${cwd ?? "(none)"}: ${script.slice(0, 100)}`);
}

// Open a command in a new Terminal.app window. Clean, no permissions needed.
// (Real tabs in Terminal.app require Accessibility, which the user opted out of.)
export async function openInTerminal(cmdLine: string): Promise<void> {
  const esc = cmdLine.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const lines = [
    `tell application "Terminal"`,
    `  activate`,
    `  do script "${esc}"`,
    `end tell`,
  ];
  const args = lines
    .map((l) => `-e '${l.replace(/'/g, "'\\''")}'`)
    .join(" ");
  await runShell(`osascript ${args}`);
}
