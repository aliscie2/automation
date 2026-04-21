import { readFocusedApp } from "../openclaw";
import { chat } from "../groq";
import { log } from "../logger";

export async function runDebugTask(description: string): Promise<string> {
  log.info("debug", `Starting debug collection: ${description}`);

  // 1. Grab all text from focused app via Peekaboo (Cmd+A → Cmd+C)
  log.info("debug", "Reading focused app text via Peekaboo...");
  let appText = "";
  try {
    appText = await readFocusedApp();
    log.info("debug", `Captured ${appText.length} chars from focused app`);
  } catch (e) {
    log.error("debug", "Failed to read focused app", e);
    throw new Error(`Could not read focused app: ${e}. Make sure an app is focused.`);
  }

  // 2. Send to DeepSeek for analysis
  log.info("debug", "Analyzing with AI...");
  const analysis = await chat([
    {
      role: "system",
      content:
        "You are a senior developer debugging a desktop application. Analyze the captured text (logs, terminal output, app content) and give actionable debugging advice. Be concise.",
    },
    {
      role: "user",
      content: `I'm debugging a desktop app. The issue is: "${description}"

Text captured from the focused app:
---
${appText.slice(0, 8000)}
---

Based on this:
1. Identify any error messages, stack traces, or suspicious output
2. Confirm if the described issue is visible
3. Suggest what to inspect next
4. Give a concrete fix if possible

Be concise and actionable.`,
    },
  ]);

  log.info("debug", "Analysis complete");
  return analysis;
}
