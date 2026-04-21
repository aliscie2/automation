import type { Project } from "./types";
import { runShell, spawnShell } from "./shell";

const CWD = "/Users/ahmed/Desktop/eyerest";

export const eyerest: Project = {
  id: "eyerest",
  label: "eyerest",
  color: "#f472b6",
  cwd: CWD,
  context: "EyeRest: Python script that reminds you to rest your eyes periodically. Single-file app (eyerest.py).",
  commands: [
    {
      name: "start",
      desc: "Start eyerest.py in background",
      async run() {
        await runShell(`pkill -f 'eyerest.py' 2>/dev/null; sleep 0.5`);
        await spawnShell(`python3 eyerest.py`, CWD);
        return { type: "success", title: "EyeRest started", body: `python3 eyerest.py running in ${CWD}` };
      },
    },
    {
      name: "stop",
      desc: "Kill eyerest.py",
      async run() {
        await runShell(`pkill -f 'eyerest.py' 2>/dev/null; echo done`);
        return { type: "success", title: "Stopped", body: "eyerest killed" };
      },
    },
    {
      name: "status",
      desc: "Is eyerest running?",
      async run() {
        const r = await runShell(`pgrep -fl 'eyerest.py' || echo 'not running'`);
        return { type: "info", title: "EyeRest status", body: r.stdout.trim() };
      },
    },
  ],
};
