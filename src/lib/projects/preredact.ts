import type { Project } from "./types";
import { runShell, spawnShell } from "./shell";

const CWD = "/Users/ahmed/Desktop/test";

export const preredact: Project = {
  id: "preredact",
  label: "preredact",
  color: "#f97316",
  cwd: CWD,
  context:
    "Pre-Redact: privacy-first PII detection desktop app (Tauri + Svelte + Rust + ICP). Sidecar runs Python ML pipeline. Qwen judge, Piiranha, GLiNER, RoBERTa consensus.",
  commands: [
    {
      name: "restart",
      desc: "Kill tauri + sidecar, then cargo tauri dev in desktop/test",
      async run() {
        await runShell(
          `pkill -f 'tauri dev' 2>/dev/null; pkill -f 'src-tauri/target' 2>/dev/null; pkill -f 'sidecar' 2>/dev/null; sleep 1`
        );
        await spawnShell(`cargo tauri dev`, CWD);
        return {
          type: "success",
          title: "Pre-Redact restarted",
          body: `Killed tauri/sidecar. Spawned 'cargo tauri dev' in ${CWD}.`,
        };
      },
    },
    {
      name: "kill",
      desc: "Kill tauri + sidecar only",
      async run() {
        const r = await runShell(
          `pkill -f 'tauri dev' 2>/dev/null; pkill -f 'src-tauri/target' 2>/dev/null; pkill -f 'sidecar' 2>/dev/null; echo done`
        );
        return { type: "success", title: "Killed", body: r.stdout.trim() || "done" };
      },
    },
    {
      name: "logs",
      desc: "Tail the latest sidecar/tauri log",
      async run() {
        const r = await runShell(
          `ls -t /tmp/pre-redact*.log 2>/dev/null | head -1 | xargs -I{} tail -n 80 {} 2>/dev/null || echo 'No logs found in /tmp'`
        );
        return { type: "debug", title: "Pre-Redact logs (last 80 lines)", body: r.stdout || "(empty)" };
      },
    },
    {
      name: "deploy-local",
      desc: "Run local-deploy script (restores .env, deploys IC, starts Tauri)",
      async run() {
        await spawnShell(`./scripts/local-deploy.sh || echo 'script missing'`, CWD);
        return { type: "info", title: "Local deploy", body: "Spawned local-deploy in background." };
      },
    },
  ],
};
