<script lang="ts">
  import { writeText } from "@tauri-apps/plugin-clipboard-manager";

  let { type, title, body, onDismiss }: {
    type: string;
    title: string;
    body: string;
    onDismiss: () => void;
  } = $props();

  let copied = $state(false);

  async function copyToClipboard() {
    await writeText(body);
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }

  const typeColor: Record<string, string> = {
    debug: "var(--accent)",
    success: "var(--success)",
    error: "var(--danger)",
    summary: "#a78bfa",
    info: "var(--text-dim)",
  };
</script>

<div class="result-panel">
  <div class="header">
    <span class="badge" style="background: {typeColor[type] || 'var(--accent)'}">
      {type.toUpperCase()}
    </span>
    <span class="title">{title}</span>
    <div class="actions">
      <button onclick={copyToClipboard}>{copied ? "Copied!" : "Copy"}</button>
      <button onclick={onDismiss}>x</button>
    </div>
  </div>
  <div class="body">
    <pre>{body}</pre>
  </div>
</div>

<style>
  .result-panel {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    backdrop-filter: blur(20px);
    max-height: 340px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border-bottom: 1px solid var(--border);
  }

  .badge {
    font-size: 10px;
    padding: 2px 8px;
    border-radius: 4px;
    color: #000;
    font-weight: bold;
  }

  .title {
    flex: 1;
    font-size: 13px;
    font-weight: 600;
  }

  .actions {
    display: flex;
    gap: 6px;
  }

  .actions button {
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text-dim);
    font-family: var(--font);
    font-size: 11px;
    padding: 3px 10px;
    border-radius: 6px;
    cursor: pointer;
  }

  .actions button:hover {
    color: var(--text);
  }

  .body {
    padding: 12px 14px;
    overflow-y: auto;
    flex: 1;
  }

  pre {
    font-size: 12px;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: break-word;
    color: var(--text);
  }
</style>
