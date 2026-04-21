import type { ProjectCommand } from "./types";
import { runShell, openInTerminal } from "./shell";

export const CROSS_PROJECT_COMMANDS: ProjectCommand[] = [
  {
    name: "new",
    hint: "new",
    desc: "New Terminal tab: claude --dangerously-skip-permissions",
    aliases: [
      "new chat",
      "new claude",
      "new claude chat",
      "open claude",
      "open new claude",
      "open new claude chat",
      "open new chat",
      "claude chat",
      "claude",
      "start claude",
      "chat",
    ],
    async run() {
      await openInTerminal("claude --dangerously-skip-permissions");
      return { type: "success", title: "New Claude chat", body: "New Terminal tab launched." };
    },
  },
  {
    name: "resume",
    hint: "resume",
    desc: "Resume a previous Claude session (picker)",
    aliases: [
      "resume chat",
      "resume claude",
      "resume session",
      "pick session",
      "restore chat",
      "reopen chat",
      "r",
    ],
    async run() {
      await openInTerminal("claude --dangerously-skip-permissions --resume");
      return { type: "success", title: "Resume Claude", body: "Session picker opened in new Terminal tab." };
    },
  },
  {
    name: "continue",
    hint: "continue",
    desc: "Continue the most recent Claude session",
    aliases: ["continue chat", "continue claude", "last chat", "last session", "c"],
    async run() {
      await openInTerminal("claude --dangerously-skip-permissions --continue");
      return { type: "success", title: "Continue Claude", body: "Most recent session opened in new Terminal tab." };
    },
  },
  {
    name: "sysmon",
    hint: "sysmon",
    desc: "New Terminal tab: python3 ~/bin/sysmon",
    aliases: [
      "open sysmon",
      "start sysmon",
      "system monitor",
      "sys monitor",
      "open system monitor",
    ],
    async run() {
      await openInTerminal("python3 ~/bin/sysmon");
      return { type: "success", title: "sysmon opened", body: "New Terminal tab launched." };
    },
  },
  {
    name: "kill-both",
    hint: "kill-both",
    desc: "Kill claude CLI + sysmon processes",
    aliases: ["kill both", "stop both", "kill all", "stop all", "close both"],
    async run() {
      const r = await runShell(
        `pkill -f 'claude --dangerously-skip-permissions' 2>/dev/null; pkill -f 'bin/sysmon' 2>/dev/null; pkill -f 'sysmon/sysmon' 2>/dev/null; echo done`
      );
      return { type: "success", title: "Killed claude + sysmon", body: r.stdout.trim() || "done" };
    },
  },
  {
    name: "kill-claude",
    hint: "kill-claude",
    desc: "Kill only the claude CLI",
    aliases: ["kill claude", "stop claude", "close claude", "quit claude"],
    async run() {
      await runShell(`pkill -f 'claude --dangerously-skip-permissions' 2>/dev/null; echo done`);
      return { type: "success", title: "Killed claude", body: "done" };
    },
  },
  {
    name: "kill-sysmon",
    hint: "kill-sysmon",
    desc: "Kill only sysmon",
    aliases: ["kill sysmon", "stop sysmon", "close sysmon", "quit sysmon"],
    async run() {
      await runShell(`pkill -f 'bin/sysmon' 2>/dev/null; pkill -f 'sysmon/sysmon' 2>/dev/null; echo done`);
      return { type: "success", title: "Killed sysmon", body: "done" };
    },
  },
];
