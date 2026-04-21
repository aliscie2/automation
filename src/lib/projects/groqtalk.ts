import type { Project } from "./types";
import { runShell, spawnShell } from "./shell";

const CWD = "/Users/ahmed/Desktop/groqtalk";

export const groqtalk: Project = {
  id: "groqtalk",
  label: "groqtalk",
  color: "#34d399",
  cwd: CWD,
  context:
    "GroqTalk: Python voice assistant using Groq API. Mac app built with py2app. Entry point groqtalk.py, packaged via build.sh.",
  commands: [
    {
      name: "restart",
      desc: "Kill groqtalk python, then run groqtalk.py",
      async run() {
        await runShell(`pkill -f 'groqtalk.py' 2>/dev/null; pkill -f 'GroqTalk.app' 2>/dev/null; sleep 1`);
        await spawnShell(`python3 groqtalk.py`, CWD);
        return { type: "success", title: "GroqTalk restarted", body: `Spawned python3 groqtalk.py in ${CWD}` };
      },
    },
    {
      name: "kill",
      desc: "Kill groqtalk",
      async run() {
        await runShell(`pkill -f 'groqtalk.py' 2>/dev/null; pkill -f 'GroqTalk.app' 2>/dev/null; echo done`);
        return { type: "success", title: "Killed", body: "groqtalk processes killed" };
      },
    },
    {
      name: "build",
      desc: "Run build.sh to package the Mac app",
      async run() {
        await spawnShell(`bash build.sh`, CWD);
        return { type: "info", title: "Build started", body: "build.sh running in background." };
      },
    },
    {
      name: "logs",
      desc: "Tail latest log in logs/",
      async run() {
        const r = await runShell(`ls -t logs/*.log 2>/dev/null | head -1 | xargs -I{} tail -n 80 {} 2>/dev/null || echo 'No logs'`, CWD);
        return { type: "debug", title: "GroqTalk logs", body: r.stdout || "(empty)" };
      },
    },
  ],
};
