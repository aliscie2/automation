import type { ProjectCommand } from "./types";

function norm(s: string) {
  return s.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, " ");
}

export interface Match {
  cmd: ProjectCommand;
  args: string;
  score: number;
  via: "name" | "alias" | "keywords";
}

/**
 * Try to find a single command that matches a free-form input.
 * Returns best match or null. Prefers:
 *   1. exact command name (first word)
 *   2. alias that's a prefix of the input (longest wins)
 *   3. all words of alias present in input
 */
export function findCommand(
  raw: string,
  commands: ProjectCommand[]
): Match | null {
  const input = norm(raw);
  if (!input) return null;
  const firstWord = input.split(" ")[0];

  // 1. exact name match
  const byName = commands.find((c) => c.name.toLowerCase() === firstWord);
  if (byName) {
    return {
      cmd: byName,
      args: raw.trim().split(/\s+/).slice(1).join(" "),
      score: 1000,
      via: "name",
    };
  }

  let best: Match | null = null;
  for (const cmd of commands) {
    const aliases = [cmd.name, ...(cmd.aliases ?? [])].map(norm);
    for (const alias of aliases) {
      if (!alias) continue;
      // 2. alias is a prefix of input → remainder is args
      if (input === alias || input.startsWith(alias + " ")) {
        const score = 500 + alias.length;
        if (!best || score > best.score) {
          best = {
            cmd,
            args: input === alias ? "" : raw.trim().slice(alias.length).trim(),
            score,
            via: "alias",
          };
        }
        continue;
      }
      // 3. every word of alias appears in input (order-agnostic)
      const words = alias.split(" ").filter(Boolean);
      if (words.length >= 2 && words.every((w) => input.includes(w))) {
        const score = 100 + words.length * 10;
        if (!best || score > best.score) {
          best = { cmd, args: "", score, via: "keywords" };
        }
      }
    }
  }
  return best;
}
