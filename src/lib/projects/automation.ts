import type { Project } from "./types";
import { runShell, spawnShell } from "./shell";

const CWD = "/Users/ahmed/Desktop/automation";

export const automation: Project = {
  id: "automation",
  label: "automation",
  color: "#818cf8",
  cwd: CWD,
  context:
    "This Tauri command-bar app itself. Global hotkey Shift+Space. Svelte 5 frontend, Tauri 2 backend. Uses Peekaboo/OpenClaw for focused-app capture, Groq/DeepSeek for LLM, GitHub API for issues.",
  commands: [
    {
      name: "restart",
      desc: "Kill this app's dev server, then cargo tauri dev",
      async run() {
        await runShell(
          `pkill -f 'Desktop/automation/src-tauri/target' 2>/dev/null; pkill -f 'vite.*1420' 2>/dev/null; sleep 1`
        );
        await spawnShell(`cargo tauri dev`, CWD);
        return { type: "success", title: "Automation restarted", body: `Spawned cargo tauri dev in ${CWD}` };
      },
    },
    {
      name: "build",
      desc: "cargo tauri build (production)",
      async run() {
        await spawnShell(`cargo tauri build`, CWD);
        return { type: "info", title: "Build started", body: "cargo tauri build running in background." };
      },
    },
    {
      name: "logs",
      desc: "Show recent app logs",
      async run() {
        const r = await runShell(`ls -t /tmp/automation*.log 2>/dev/null | head -1 | xargs -I{} tail -n 60 {} 2>/dev/null || echo 'No logs'`);
        return { type: "debug", title: "Automation logs", body: r.stdout || "(empty)" };
      },
    },
  ],
};
