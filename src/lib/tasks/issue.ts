import { readText } from "@tauri-apps/plugin-clipboard-manager";
import { readFocusedApp, discordRead } from "../openclaw";
import { chat } from "../groq";
import { createIssue, getGithubToken } from "../github";
import { log } from "../logger";

export interface IssueDraft {
  title: string;
  body: string;
  labels: string[];
  source: string;
}

async function getConversationText(source: string): Promise<string> {
  // Discord: use OpenClaw API
  if (source.startsWith("discord")) {
    const parts = source.split(/\s+/);
    const target = parts[1] || "";
    if (target) {
      try {
        return await discordRead(`channel:${target}`, 30);
      } catch (e) {
        log.warn("issue", "Discord API failed", e);
      }
    }
  }

  // Screen/terminal/claude/codex: read focused app
  if (["screen", "terminal", "claude", "codex"].includes(source)) {
    try {
      const text = await readFocusedApp();
      if (text.length > 20) return text;
    } catch (e) {
      log.warn("issue", `Peekaboo read failed for ${source}`, e);
    }
  }

  // Default: try focused app first, then clipboard
  try {
    const text = await readFocusedApp();
    if (text.length > 20) return text;
  } catch {
    // fall through
  }

  const clipText = await readText();
  if (clipText && clipText.trim().length > 20) return clipText;

  throw new Error("No text found. Focus an app with conversation text, or copy to clipboard.");
}

export async function draftIssueFromClipboard(
  context: string
): Promise<IssueDraft> {
  const text = await getConversationText(context);
  log.info("issue", `Drafting issue from ${context} (${text.length} chars)`);

  const response = await chat([
    {
      role: "system",
      content: `You create GitHub issues from conversations. Output ONLY valid JSON with this structure:
{"title": "short title under 70 chars", "body": "markdown body with ## Problem, ## Context, ## Steps to Reproduce (if applicable), ## Expected Behavior", "labels": ["bug"|"feature"|"question"]}`,
    },
    {
      role: "user",
      content: `Source: ${context}\n\nConversation:\n${text.slice(0, 8000)}`,
    },
  ]);

  try {
    const parsed = JSON.parse(response);
    return {
      title: parsed.title,
      body: parsed.body,
      labels: parsed.labels || [],
      source: context,
    };
  } catch {
    log.warn("issue", "Failed to parse LLM JSON, using raw");
    return {
      title: text.slice(0, 70).replace(/\n/g, " "),
      body: response,
      labels: [],
      source: context,
    };
  }
}

export async function submitIssue(
  repo: string,
  draft: IssueDraft
): Promise<{ url: string; number: number }> {
  if (!getGithubToken()) {
    throw new Error("GitHub token not set. Use: auth <token>");
  }

  log.info("issue", `Creating issue on ${repo}: "${draft.title}"`);
  const result = await createIssue(repo, draft.title, draft.body, draft.labels);
  log.info("issue", `Issue created: #${result.number} ${result.url}`);
  return result;
}
