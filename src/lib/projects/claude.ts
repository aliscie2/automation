import type { Project, StatusRow } from "./types";
import { runShell, spawnShell, openInTerminal } from "./shell";

const HOME = "/Users/ahmed";
const SETTINGS = `${HOME}/.claude/settings.json`;
const LOCAL_SETTINGS = `${HOME}/.claude/settings.local.json`;
const CLAUDE_MD = `${HOME}/CLAUDE.md`;

function redactSettings(raw: string): string {
  // Mask obvious secrets before display.
  return raw.replace(/"(ANTHROPIC_API_KEY|OPENAI_API_KEY|GITHUB_TOKEN|GROQ_API_KEY|DEEPSEEK_API_KEY)"\s*:\s*"[^"]+"/gi,
    (_m, k) => `"${k}": "••••••"`);
}

function ago(epochSec: number): string {
  if (!epochSec) return "?";
  const diff = Date.now() / 1000 - epochSec;
  if (diff < 60) return `${Math.floor(diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

async function claudeStatus(): Promise<StatusRow[]> {
  // One consolidated shell roundtrip for speed; values separated by NUL+newline.
  const script = `
    claude --version 2>/dev/null | head -1
    echo "---"
    timeout 4 npm view @anthropic-ai/claude-code version 2>/dev/null || echo "?"
    echo "---"
    stat -f '%m' "$(which claude)" 2>/dev/null || echo 0
    echo "---"
    pgrep -x claude 2>/dev/null | wc -l | tr -d ' '
    echo "---"
    ls -1 ${HOME}/.claude/plugins/data 2>/dev/null | wc -l | tr -d ' '
    echo "---"
    ls -1 ${HOME}/.claude/agents 2>/dev/null | grep -c '\\.md$' || echo 0
    echo "---"
    ls -1 ${HOME}/.claude/commands 2>/dev/null | grep -c '\\.md$' || echo 0
    echo "---"
    ls -1 ${HOME}/.claude/projects/-Users-ahmed/memory/*.md 2>/dev/null | grep -v MEMORY.md | wc -l | tr -d ' '
    echo "---"
    node --version 2>/dev/null
    echo "---"
    node -e "try{const s=require('${SETTINGS}');const l=require('${LOCAL_SETTINGS}');const m={...s,...l};const h={...(s.hooks||{}),...(l.hooks||{})};let t=0;for(const k of Object.keys(h)){t+=(h[k]||[]).length}const mcp=Object.keys(m.mcpServers||{}).length;console.log(t+'\\n'+mcp+'\\n'+(m.model||'(default)')+'\\n'+(m.permissionMode||'default')+'\\n'+(m.statusLine?'on':'off'));}catch(e){console.log('0\\n0\\n?\\n?\\n?');}" 2>/dev/null
    echo "---"
    du -sh ${HOME}/.claude 2>/dev/null | awk '{print $1}'
  `;
  const r = await runShell(script);
  const blocks = r.stdout.split(/^---$/m).map((b) => b.trim());

  const versionLine = blocks[0] || "";
  const installed = versionLine.match(/(\d+\.\d+\.\d+)/)?.[1] ?? "?";
  const latest = blocks[1] || "?";
  const updatedEpoch = parseInt(blocks[2] || "0", 10);
  const live = parseInt(blocks[3] || "0", 10);
  const plugins = blocks[4] || "0";
  const agents = blocks[5] || "0";
  const slashCmds = blocks[6] || "0";
  const memory = blocks[7] || "0";
  const node = (blocks[8] || "?").replace(/^v/, "");
  const settingsLines = (blocks[9] || "").split("\n");
  const hooks = settingsLines[0] || "0";
  const mcp = settingsLines[1] || "0";
  const model = settingsLines[2] || "?";
  const permMode = settingsLines[3] || "default";
  const statusLine = settingsLines[4] || "?";
  const diskUsage = blocks[10] || "?";

  const latestTone: StatusRow["tone"] =
    latest === "?" ? "muted" : latest === installed ? "ok" : "warn";

  return [
    { label: "version", value: installed },
    {
      label: "latest",
      value: latest === installed ? `${latest} ✓` : latest === "?" ? "(offline)" : `${latest} ⚠`,
      tone: latestTone,
    },
    { label: "updated", value: ago(updatedEpoch), tone: "muted" },
    {
      label: "live chats",
      value: String(live),
      tone: live > 0 ? "ok" : "muted",
    },
    { label: "model", value: model, tone: model === "?" ? "muted" : undefined },
    { label: "perm mode", value: permMode, tone: permMode === "default" ? "muted" : "warn" },
    { label: "hooks", value: hooks },
    { label: "agents", value: agents },
    { label: "slash cmds", value: slashCmds },
    { label: "plugins", value: plugins },
    { label: "mcp", value: mcp },
    { label: "memory", value: memory },
    { label: "status line", value: statusLine, tone: statusLine === "on" ? "ok" : "muted" },
    { label: "node", value: node, tone: "muted" },
    { label: "~/.claude", value: diskUsage, tone: "muted" },
  ];
}

export const claudeProject: Project = {
  id: "claude",
  label: "claude",
  color: "#c084fc",
  cwd: HOME,
  context:
    "Monitor & tweak Claude Code CLI: version, latest npm release, global settings.json, effort mode, hooks, env, plugins.",
  status: claudeStatus,
  commands: [
    {
      name: "version",
      desc: "Installed claude --version",
      async run() {
        const r = await runShell(`claude --version 2>&1 | head -3`);
        return { type: "info", title: "claude --version", body: r.stdout.trim() || "(empty)" };
      },
    },
    {
      name: "latest",
      desc: "Installed vs latest npm version",
      async run() {
        const r = await runShell(
          `installed=$(claude --version 2>/dev/null | head -1); latest=$(npm view @anthropic-ai/claude-code version 2>/dev/null); printf 'installed: %s\\nlatest:    %s\\n' "$installed" "$latest"`
        );
        return { type: "info", title: "Version check", body: r.stdout.trim() };
      },
    },
    {
      name: "update",
      desc: "npm i -g @anthropic-ai/claude-code@latest (new tab)",
      async run() {
        await openInTerminal("npm i -g @anthropic-ai/claude-code@latest");
        return { type: "info", title: "Update started", body: "Running in a new Terminal tab." };
      },
    },
    {
      name: "effort",
      desc: "Current effort/thinking mode from settings",
      async run() {
        const r = await runShell(
          `node -e "const s=require('${SETTINGS}'); const l=require('${LOCAL_SETTINGS}'); const m={...s,...l}; const keys=['effort','thinking','thinkingMode','CLAUDE_CODE_EFFORT']; const env=m.env||{}; console.log('global.effort:', m.effort ?? '(unset)'); console.log('env.CLAUDE_CODE_EFFORT:', env.CLAUDE_CODE_EFFORT ?? '(unset)'); console.log('env.CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING:', env.CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING ?? '(unset)');" 2>&1`
        );
        return { type: "info", title: "Effort mode", body: r.stdout.trim() };
      },
    },
    {
      name: "env",
      desc: "Claude/Anthropic env vars (masked)",
      async run() {
        const r = await runShell(
          `env | grep -iE '^(CLAUDE|ANTHROPIC)' | awk -F= '{ if ($1 ~ /TOKEN|KEY/) print $1"=••••••"; else print $0 }' | sort`
        );
        const body = r.stdout.trim() || "(no CLAUDE_/ANTHROPIC_ env vars set in shell)";
        return { type: "info", title: "Claude env vars", body };
      },
    },
    {
      name: "settings",
      desc: "Show ~/.claude/settings.json (keys masked)",
      async run() {
        const r = await runShell(`cat ${SETTINGS} 2>/dev/null || echo '{}'`);
        return { type: "debug", title: "settings.json", body: redactSettings(r.stdout) };
      },
    },
    {
      name: "settings-local",
      desc: "Show ~/.claude/settings.local.json (keys masked)",
      async run() {
        const r = await runShell(`cat ${LOCAL_SETTINGS} 2>/dev/null || echo '{}'`);
        return { type: "debug", title: "settings.local.json", body: redactSettings(r.stdout) };
      },
    },
    {
      name: "hooks",
      desc: "List configured hooks",
      async run() {
        const r = await runShell(
          `node -e "const s=require('${SETTINGS}'); const l=require('${LOCAL_SETTINGS}'); const h={...(s.hooks||{}),...(l.hooks||{})}; if(!Object.keys(h).length){console.log('(no hooks configured)');}else{for(const k of Object.keys(h)){console.log(k+':'); const arr=h[k]||[]; for(const e of arr){const ms=(e.hooks||[]).map(x=>x.type+' '+(x.command||'')).join(' | '); console.log('  - matcher='+(e.matcher||'*')+'  '+ms);}}}" 2>&1`
        );
        return { type: "debug", title: "Claude hooks", body: r.stdout.trim() };
      },
    },
    {
      name: "plugins",
      desc: "List installed plugins",
      async run() {
        const r = await runShell(`ls -1 ${HOME}/.claude/plugins/data 2>/dev/null || echo '(no plugins dir)'`);
        return { type: "info", title: "Claude plugins", body: r.stdout.trim() };
      },
    },
    {
      name: "memory",
      desc: "Show auto-memory index (MEMORY.md)",
      async run() {
        const r = await runShell(
          `cat ${HOME}/.claude/projects/-Users-ahmed/memory/MEMORY.md 2>/dev/null || echo '(no MEMORY.md)'`
        );
        return { type: "debug", title: "MEMORY.md", body: r.stdout.trim() };
      },
    },
    {
      name: "claudemd",
      desc: "Show ~/CLAUDE.md (global instructions)",
      async run() {
        const r = await runShell(`cat ${CLAUDE_MD} 2>/dev/null || echo '(no CLAUDE.md)'`);
        return { type: "debug", title: "~/CLAUDE.md", body: r.stdout.trim() };
      },
    },
    {
      name: "open-settings",
      desc: "Open settings.json in default editor",
      async run() {
        await spawnShell(`open -e ${SETTINGS}`);
        return { type: "success", title: "Opening settings.json", body: SETTINGS };
      },
    },
    {
      name: "set-effort",
      hint: "set-effort <auto|low|medium|high|max>",
      desc: "Persist default effort to settings.local.json (affects new chats)",
      aliases: ["effort", "default effort", "set effort"],
      async run(args) {
        const level = args.trim().toLowerCase();
        const valid = ["auto", "low", "medium", "high", "max"];
        if (!valid.includes(level)) {
          return {
            type: "error",
            title: "Invalid effort",
            body: `Use one of: ${valid.join(", ")}`,
          };
        }
        const r = await runShell(
          `node -e "const fs=require('fs'),p='${LOCAL_SETTINGS}';let j={};try{j=JSON.parse(fs.readFileSync(p,'utf8'))}catch(e){};j.env=j.env||{};j.env.CLAUDE_CODE_EFFORT='${level}';fs.writeFileSync(p,JSON.stringify(j,null,2)+'\\n');console.log('ok')" 2>&1`
        );
        if (!r.stdout.includes("ok")) {
          return { type: "error", title: "Failed", body: r.stderr || r.stdout };
        }
        return {
          type: "success",
          title: `Default effort: ${level}`,
          body: `Wrote env.CLAUDE_CODE_EFFORT to ${LOCAL_SETTINGS}. New chats will use this. Existing chats keep their /effort.`,
        };
      },
    },
  ],
};
