<script lang="ts">
  import { createEventDispatcher, onMount } from "svelte";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { runDebugTask } from "../tasks/debug";
  import { draftIssueFromClipboard, submitIssue, type IssueDraft } from "../tasks/issue";
  import { summarizeClipboard } from "../tasks/summarize";
  import { setGithubToken } from "../github";
  import { log } from "../logger";
  import { PROJECTS, getActiveProjectId, setActiveProjectId, getProject } from "../projects/registry";
  import { CROSS_PROJECT_COMMANDS } from "../projects/globals";
  import { findCommand } from "../projects/match";
  import type { Project, ProjectCommand, StatusRow } from "../projects/types";
  import { sfx, soundsEnabled, setSoundsEnabled } from "../sounds";

  let soundOn = $state(soundsEnabled());
  function toggleSound() {
    soundOn = !soundOn;
    setSoundsEnabled(soundOn);
    if (soundOn) sfx.focus();
  }

  const dispatch = createEventDispatcher();

  // Per-project input buffers so typing in one project isn't lost when switching.
  let inputs = $state<Record<string, string>>({});
  let loading = $state(false);
  let activeId = $state(getActiveProjectId());
  let active = $derived(getProject(activeId));
  let input = $derived(inputs[activeId] ?? "");
  let inputEl: HTMLInputElement | undefined = $state();

  let statusRows = $state<StatusRow[] | null>(null);
  let statusLoading = $state(false);
  let selectedHintIdx = $state(0);
  const statusCache = new Map<string, { rows: StatusRow[]; at: number }>();
  const STATUS_TTL = 15_000;

  async function loadStatus(id: string) {
    const proj = getProject(id);
    if (!proj.status) {
      statusRows = null;
      return;
    }
    const cached = statusCache.get(id);
    if (cached && Date.now() - cached.at < STATUS_TTL) {
      statusRows = cached.rows;
      return;
    }
    statusLoading = true;
    try {
      const rows = await proj.status();
      statusCache.set(id, { rows, at: Date.now() });
      if (activeId === id) statusRows = rows;
    } catch (e) {
      if (activeId === id) statusRows = [{ label: "error", value: String(e), tone: "warn" }];
    } finally {
      statusLoading = false;
    }
  }

  $effect(() => {
    loadStatus(activeId);
  });

  function setInput(v: string) {
    inputs = { ...inputs, [activeId]: v };
  }

  onMount(() => {
    const win = getCurrentWindow();
    inputEl?.focus();
    let unlisten: (() => void) | undefined;
    win.onFocusChanged(({ payload: focused }) => {
      if (focused) {
        sfx.show();
        setTimeout(() => {
          inputEl?.focus();
          if (inputEl) {
            const len = inputEl.value.length;
            inputEl.setSelectionRange(len, len);
          }
        }, 30);
      } else {
        sfx.hide();
      }
    }).then((u) => (unlisten = u));

    // Safety: window-level keys so arrows/Cmd+[ ] work even if input lost focus.
    function onWinKey(e: KeyboardEvent) {
      if (e.target === inputEl) return; // input has its own handler
      if (e.metaKey && /^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (PROJECTS[idx]) { e.preventDefault(); switchProject(PROJECTS[idx].id); }
        return;
      }
      if (e.metaKey && (e.key === "[" || e.key === "]")) {
        e.preventDefault();
        cycleProject(e.key === "]" ? 1 : -1);
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        cycleProject(e.key === "ArrowRight" ? 1 : -1);
      }
    }
    window.addEventListener("keydown", onWinKey);
    return () => {
      unlisten?.();
      window.removeEventListener("keydown", onWinKey);
    };
  });

  function cycleProject(dir: 1 | -1) {
    const idx = PROJECTS.findIndex((p) => p.id === activeId);
    const next = (idx + dir + PROJECTS.length) % PROJECTS.length;
    switchProject(PROJECTS[next].id);
  }

  let pendingDraft: IssueDraft | null = null;
  let pendingRepo: string | null = null;

  // Built-in commands available across all projects.
  const GLOBALS: ProjectCommand[] = [
    ...CROSS_PROJECT_COMMANDS,
    {
      name: "debug",
      hint: "debug <description>",
      desc: "Reads focused app text + AI analysis",
      async run(args, proj) {
        const desc = args || "general inspection";
        const body = await runDebugTask(`[${proj.label}] ${desc}\n\nProject context: ${proj.context}`);
        return { type: "debug", title: `Debug (${proj.label})`, body };
      },
    },
    {
      name: "summarize",
      hint: "summarize [discord <ch-id>]",
      desc: "Summarize focused app or Discord channel",
      async run(args) {
        const body = await summarizeClipboard(args || undefined);
        return { type: "summary", title: "Conversation Summary", body };
      },
    },
    {
      name: "auth",
      hint: "auth <github_token>",
      desc: "Set GitHub token",
      async run(args) {
        if (!args) return { type: "error", title: "Missing token", body: "Usage: auth <github_token>" };
        setGithubToken(args);
        log.info("auth", "GitHub token set");
        return { type: "success", title: "Authenticated", body: "GitHub token saved for this session." };
      },
    },
  ];

  type Entry = {
    cmd: string;
    hint: string;
    desc: string;
    source: "project" | "global";
    aliases: string[];
    display: string;
    score: number;
  };

  let allEntries = $derived<Entry[]>([
    ...active.commands.map((c) => ({
      cmd: c.name,
      hint: c.hint ?? c.name,
      desc: c.desc,
      source: "project" as const,
      aliases: c.aliases ?? [],
      display: c.hint ?? c.name,
      score: 0,
    })),
    ...GLOBALS.map((c) => ({
      cmd: c.name,
      hint: c.hint ?? c.name,
      desc: c.desc,
      source: "global" as const,
      aliases: c.aliases ?? [],
      display: c.hint ?? c.name,
      score: 0,
    })),
    {
      cmd: "issue",
      hint: "issue <source> <repo>",
      desc: "Draft & submit GitHub issue (confirmed)",
      source: "global" as const,
      aliases: [],
      display: "issue <source> <repo>",
      score: 0,
    },
  ]);

  function scoreEntry(entry: Entry, q: string): { score: number; display: string } {
    const candidates = [entry.cmd, ...entry.aliases];
    let best = -1;
    let bestText = entry.hint;
    for (const c of candidates) {
      const cl = c.toLowerCase();
      if (cl === q) return { score: 1000, display: c };
      if (cl.startsWith(q)) {
        const s = 500 - cl.length;
        if (s > best) { best = s; bestText = c; }
        continue;
      }
      // any word inside starts with q (e.g. "new" inside "open new claude chat")
      const words = cl.split(/\s+/);
      if (words.some((w) => w.startsWith(q))) {
        const s = 200 - cl.length;
        if (s > best) { best = s; bestText = c; }
        continue;
      }
      // substring fallback
      if (cl.includes(q)) {
        const s = 50 - cl.length;
        if (s > best) { best = s; bestText = c; }
      }
    }
    return { score: best, display: bestText };
  }

  let filtered = $derived.by(() => {
    const raw = input.trim();
    if (!raw || raw.startsWith("@")) return allEntries;
    const q = raw.split(/\s+/)[0].toLowerCase();
    return allEntries
      .map((e) => ({ ...e, ...scoreEntry(e, q) }))
      .filter((e) => e.score >= 0)
      .sort((a, b) => b.score - a.score);
  });

  function switchProject(id: string) {
    if (id === activeId) {
      // Re-clicking the active tag force-refreshes status.
      statusCache.delete(id);
      loadStatus(id);
      sfx.focus();
      return;
    }
    activeId = id;
    setActiveProjectId(id);
    sfx.switchProject();
  }

  async function execute() {
    const raw = (inputs[activeId] ?? "").trim();
    if (!raw) return;

    // @project switch syntax: "@preredact" or "@preredact restart ..."
    if (raw.startsWith("@")) {
      const [tag, ...rest] = raw.slice(1).split(/\s+/);
      const projMatch = PROJECTS.find((p) => p.id.startsWith(tag.toLowerCase()));
      if (!projMatch) {
        setInput("");
        dispatch("result", { type: "error", title: "Unknown project", body: `@${tag} not found. Available: ${PROJECTS.map((p) => p.id).join(", ")}` });
        return;
      }
      setInput("");
      switchProject(projMatch.id);
      setInput(rest.join(" "));
      if (!rest.length) return;
    }

    const current = (inputs[activeId] ?? "").trim();
    const parts = current.split(/\s+/);
    const cmdName = parts[0].toLowerCase();

    // Fuzzy/alias match: "open new claude chat" → claude, "kill both" → kill-both, etc.
    // Project commands take priority over globals when names tie.
    let match =
      findCommand(current, active.commands) ??
      findCommand(current, GLOBALS) ??
      null;

    // If hints are showing, Enter runs the currently-highlighted hint.
    if (hintsVisible && filtered[selectedHintIdx]) {
      const sel = filtered[selectedHintIdx];
      const cmdObj =
        active.commands.find((c) => c.name === sel.cmd) ??
        GLOBALS.find((c) => c.name === sel.cmd);
      if (cmdObj) {
        match = { cmd: cmdObj, args: "", score: sel.score, via: "alias" };
      }
    }
    // Fallback: top filtered suggestion for a single typed token.
    if (!match && parts.length === 1 && filtered.length > 0 && filtered[0].score >= 0) {
      const top = filtered[0];
      const cmdObj =
        active.commands.find((c) => c.name === top.cmd) ??
        GLOBALS.find((c) => c.name === top.cmd);
      if (cmdObj) {
        match = { cmd: cmdObj, args: "", score: top.score, via: "alias" };
      }
    }

    const resolvedName = match ? match.cmd.name : cmdName;
    const args = match ? match.args : parts.slice(1).join(" ");

    loading = true;
    setInput("");

    try {
      // issue command has special confirmation flow
      if (resolvedName === "issue") {
        const issueParts = args.split(/\s+/);
        const source = issueParts[0] || "conversation";
        const repo = issueParts[1] || "Dderval/test";
        const draft = await draftIssueFromClipboard(source);
        pendingDraft = draft;
        pendingRepo = repo;
        dispatch("confirm", {
          title: `Create issue on ${repo}?`,
          summary: `**${draft.title}**\n\n${draft.body.slice(0, 300)}...`,
          onYes: async () => {
            try {
              const result = await submitIssue(repo, draft);
              dispatch("result", { type: "success", title: `Issue #${result.number} Created`, body: result.url });
            } catch (e: any) {
              dispatch("result", { type: "error", title: "Failed", body: e.message });
            }
          },
          onNo: () => {
            dispatch("result", { type: "info", title: "Cancelled", body: "Issue creation cancelled." });
          },
        });
        return;
      }

      // Prefer matched command from fuzzy/alias; else direct lookup by name.
      let cmd: ProjectCommand | undefined = match?.cmd;
      if (!cmd) {
        cmd = active.commands.find((c) => c.name === resolvedName)
          ?? GLOBALS.find((c) => c.name === resolvedName);
      }

      if (!cmd) {
        dispatch("result", {
          type: "error",
          title: "Unknown command",
          body: `"${current}" didn't match any command in [${active.label}]. Try: ${allEntries.map((e) => e.cmd).join(", ")}`,
        });
        return;
      }

      sfx.execute();
      const result = await cmd.run(args, active);
      if (result.type === "error") sfx.error();
      else sfx.success();
      dispatch("result", result);
    } catch (e: any) {
      log.error("command", e.message, e);
      sfx.error();
      dispatch("result", { type: "error", title: "Error", body: e.message });
    } finally {
      loading = false;
    }
  }

  let hintsVisible = $derived(
    !loading && filtered.length > 0 && input.trim().split(" ").length <= 1
  );

  // Keep hint selection in range when the filter changes.
  $effect(() => {
    if (selectedHintIdx >= filtered.length) selectedHintIdx = 0;
  });

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      execute();
      return;
    }
    // Cmd+1..9 → switch project directly
    if (e.metaKey && /^[1-9]$/.test(e.key)) {
      const idx = parseInt(e.key, 10) - 1;
      if (PROJECTS[idx]) {
        e.preventDefault();
        switchProject(PROJECTS[idx].id);
      }
      return;
    }
    // Cmd+[ / Cmd+] → prev/next project (works even while typing)
    if (e.metaKey && (e.key === "[" || e.key === "]")) {
      e.preventDefault();
      cycleProject(e.key === "]" ? 1 : -1);
      return;
    }
    // Arrow left/right → prev/next project, only when input is empty
    if (!input && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      cycleProject(e.key === "ArrowRight" ? 1 : -1);
      return;
    }
    // Arrow up/down → cycle dropdown hints
    if (hintsVisible && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const max = Math.min(filtered.length, 8);
      selectedHintIdx =
        e.key === "ArrowDown"
          ? (selectedHintIdx + 1) % max
          : (selectedHintIdx - 1 + max) % max;
      return;
    }
  }
</script>

<div class="command-bar">
  <div class="input-row">
    <span class="prompt" style="color: {active.color}">{active.label}</span>
    <input
      bind:this={inputEl}
      type="text"
      value={input}
      oninput={(e) => setInput((e.target as HTMLInputElement).value)}
      onkeydown={handleKeydown}
      placeholder="Type a command…"
      disabled={loading}
    />
    {#if loading}
      <div class="spinner"></div>
    {/if}
  </div>

  <div class="tags">
    {#each PROJECTS as p, i}
      <button
        class="tag"
        class:active={p.id === activeId}
        style="--tag-color: {p.color}"
        onclick={() => switchProject(p.id)}
        title="⌘{i + 1}"
      >
        <span class="tag-dot"></span>
        {p.label}
        <span class="tag-key">⌘{i + 1}</span>
      </button>
    {/each}
    <button class="sound-toggle" onclick={toggleSound} title={soundOn ? "Mute sounds" : "Unmute sounds"}>
      {soundOn ? "♪" : "⊘"}
    </button>
  </div>

  {#if statusRows && statusRows.length > 0}
    <div class="status-bar">
      {#each statusRows as row}
        <div class="status-cell" class:ok={row.tone === "ok"} class:warn={row.tone === "warn"} class:muted={row.tone === "muted"}>
          <span class="status-label">{row.label}</span>
          <span class="status-value">{row.value}</span>
        </div>
      {/each}
      {#if statusLoading}<span class="status-spinner"></span>{/if}
    </div>
  {:else if statusLoading}
    <div class="status-bar muted-bar">loading status…</div>
  {/if}

  {#if hintsVisible}
    <div class="hints">
      {#each filtered.slice(0, 8) as cmd, i}
        <button
          class="hint"
          class:selected={i === selectedHintIdx}
          onclick={() => { selectedHintIdx = i; setInput(cmd.cmd + " "); inputEl?.focus(); }}
          onmouseenter={() => (selectedHintIdx = i)}
        >
          <span class="hint-cmd" class:is-global={cmd.source === "global"}>{cmd.display}</span>
          <span class="hint-desc">{cmd.desc}</span>
          {#if cmd.source === "global"}
            <span class="hint-tag">global</span>
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  /* ——— Main panel: one lifted card, solid blurred background ——— */
  .command-bar {
    background: var(--bg);
    border-radius: var(--radius);
    overflow: hidden;
    backdrop-filter: blur(40px) saturate(180%);
    -webkit-backdrop-filter: blur(40px) saturate(180%);
    box-shadow: var(--shadow-lift);
  }

  /* ——— Input: the hero. Large, high contrast, quiet chrome ——— */
  .input-row {
    display: flex;
    align-items: center;
    padding: 18px 22px;
    gap: 12px;
  }
  .prompt {
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
    letter-spacing: 0.08em;
    text-transform: lowercase;
    opacity: 0.75;
  }
  input {
    flex: 1;
    background: none;
    border: none;
    outline: none;
    color: var(--text);
    font-family: var(--font);
    font-size: 16px;
    font-weight: 400;
    letter-spacing: 0.005em;
    caret-color: var(--accent);
  }
  input::placeholder { color: var(--text-faint); }

  .spinner {
    width: 14px; height: 14px;
    border: 2px solid transparent;
    border-top-color: var(--accent);
    border-right-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* ——— Tags row: flat, below input, very quiet ——— */
  .tags {
    display: flex;
    gap: 4px;
    padding: 0 14px 10px;
    overflow-x: auto;
    align-items: center;
  }
  .tags::-webkit-scrollbar { display: none; }

  .tag {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 12px;
    border-radius: 7px;
    background: transparent;
    border: 1px solid transparent;
    color: var(--text-faint);
    font-family: var(--font);
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: color 0.15s ease, background 0.15s ease, border-color 0.15s ease;
    white-space: nowrap;
    letter-spacing: 0.02em;
  }
  .tag:hover {
    color: var(--text-dim);
    background: rgba(255,255,255,0.03);
  }
  .tag.active {
    color: var(--text);
    background: color-mix(in srgb, var(--tag-color) 18%, transparent);
    border-color: color-mix(in srgb, var(--tag-color) 55%, transparent);
    box-shadow: 0 0 12px color-mix(in srgb, var(--tag-color) 25%, transparent);
  }
  .tag-dot {
    width: 6px; height: 6px; border-radius: 50%;
    background: var(--tag-color);
    opacity: 0.5;
  }
  .tag.active .tag-dot {
    opacity: 1;
    box-shadow: 0 0 8px var(--tag-color);
  }
  .tag-key {
    font-size: 9px;
    opacity: 0.45;
    letter-spacing: 0.08em;
  }
  .tag.active .tag-key { opacity: 0.85; color: var(--tag-color); }

  .sound-toggle {
    margin-left: auto;
    width: 22px; height: 22px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-faint);
    cursor: pointer;
    font-size: 11px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: color 0.15s ease;
    flex-shrink: 0;
  }
  .sound-toggle:hover { color: var(--text-dim); }

  /* ——— Status: thin line under tags, tertiary importance ——— */
  .status-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    padding: 8px 22px;
    border-top: 1px solid var(--border);
    font-size: 11px;
    color: var(--text-dim);
    align-items: center;
    letter-spacing: 0.01em;
  }
  .status-bar.muted-bar { justify-content: center; opacity: 0.5; }
  .status-cell { display: inline-flex; gap: 5px; align-items: baseline; }
  .status-label { opacity: 0.7; text-transform: lowercase; }
  .status-value { color: var(--text-dim); font-weight: 500; }
  .status-cell.ok .status-value { color: var(--success); }
  .status-cell.warn .status-value { color: var(--warn); }
  .status-cell.muted .status-value { color: var(--text-faint); font-weight: 400; }
  .status-spinner {
    width: 9px; height: 9px; border-radius: 50%;
    border: 1.2px solid transparent;
    border-top-color: var(--accent);
    border-right-color: var(--accent);
    animation: spin 0.6s linear infinite;
  }

  /* ——— Hints: quiet rows, strong hover ——— */
  .hints {
    max-height: 280px;
    overflow-y: auto;
    border-top: 1px solid var(--border);
    padding: 4px 0;
  }
  .hints::-webkit-scrollbar { width: 4px; }
  .hints::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 2px; }

  .hint {
    display: flex;
    width: 100%;
    padding: 8px 22px;
    background: none;
    border: none;
    cursor: pointer;
    gap: 16px;
    align-items: center;
    transition: background 0.1s ease;
    font-family: var(--font);
    position: relative;
  }
  .hint:hover,
  .hint.selected { background: var(--accent-dim); }
  .hint:hover::before,
  .hint.selected::before {
    content: "";
    position: absolute;
    left: 0; top: 0; bottom: 0;
    width: 2px;
    background: var(--accent);
  }
  .hint-cmd {
    color: var(--text);
    font-size: 13px;
    font-weight: 500;
    min-width: 180px;
    text-align: left;
  }
  .hint-cmd.is-global { color: var(--text-dim); font-weight: 400; }
  .hint-desc {
    color: var(--text-dim);
    font-size: 12px;
    text-align: left;
    flex: 1;
  }
  .hint-tag {
    font-size: 9px;
    color: var(--text-faint);
    opacity: 0.5;
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }
</style>
