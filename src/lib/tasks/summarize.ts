import { readText } from "@tauri-apps/plugin-clipboard-manager";
import { readFocusedApp, discordRead } from "../openclaw";
import { chat } from "../groq";
import { log } from "../logger";

async function getText(source?: string): Promise<string> {
  // Discord: use OpenClaw API directly
  if (source?.startsWith("discord")) {
    const parts = source.split(/\s+/);
    const target = parts[1] || "";
    if (target) {
      try {
        log.info("summarize", `Reading Discord: ${target}`);
        const messages = await discordRead(`channel:${target}`, 30);
        if (messages && messages.trim().length > 20) return messages;
      } catch (e) {
        log.warn("summarize", "Discord API failed", e);
        throw new Error(`Discord read failed: ${e}. Set up token first: openclaw channels add --channel discord --token <BOT_TOKEN>`);
      }
    } else {
      throw new Error("Usage: summarize discord <channel-id>");
    }
  }

  // Screen: use Peekaboo hotkey+clipboard to grab text from focused app
  if (!source || source === "screen" || source === "terminal" || source === "claude" || source === "codex") {
    try {
      log.info("summarize", "Reading focused app via Peekaboo (Cmd+A → Cmd+C)...");
      const text = await readFocusedApp();
      if (text.length > 20) return text;
    } catch (e) {
      log.warn("summarize", "Peekaboo read failed", e);
    }
  }

  // Fallback: clipboard (user already copied something)
  const clipText = await readText();
  if (clipText && clipText.trim().length > 20) {
    log.info("summarize", `Using clipboard: ${clipText.length} chars`);
    return clipText;
  }

  throw new Error("No text found. Focus an app with text, or copy text to clipboard first.");
}

export async function summarizeClipboard(source?: string): Promise<string> {
  const text = await getText(source);
  log.info("summarize", `Summarizing ${text.length} chars from ${source || "screen"}`);

  const summary = await chat([
    {
      role: "system",
      content: `Summarize conversations concisely. Structure:
## Key Points
- bullet points of main topics discussed

## Decisions Made
- any decisions or conclusions

## Action Items
- any tasks or follow-ups mentioned

## Open Questions
- unresolved topics

Keep it short — max 300 words.`,
    },
    {
      role: "user",
      content: `${source ? `Source: ${source}\n\n` : ""}Conversation:\n${text.slice(0, 12000)}`,
    },
  ]);

  log.info("summarize", "Summary complete");
  return summary;
}
