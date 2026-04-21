<script lang="ts">
  let { title, summary, onYes, onNo }: {
    title: string;
    summary: string;
    onYes: () => void;
    onNo: () => void;
  } = $props();
</script>

<div class="confirm-dialog">
  <div class="header">{title}</div>
  <div class="body">
    <pre>{summary}</pre>
  </div>
  <div class="actions">
    <button class="btn-no" onclick={onNo}>Cancel</button>
    <button class="btn-yes" onclick={onYes}>Create Issue</button>
  </div>
</div>

<style>
  .confirm-dialog {
    background: var(--bg);
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    backdrop-filter: blur(20px);
    overflow: hidden;
  }

  .header {
    padding: 12px 16px;
    font-size: 14px;
    font-weight: 600;
    border-bottom: 1px solid var(--border);
    color: var(--accent);
  }

  .body {
    padding: 12px 16px;
    max-height: 200px;
    overflow-y: auto;
  }

  pre {
    font-size: 12px;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
    color: var(--text);
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 10px 16px;
    border-top: 1px solid var(--border);
  }

  .actions button {
    font-family: var(--font);
    font-size: 12px;
    padding: 6px 16px;
    border-radius: 6px;
    cursor: pointer;
    border: none;
  }

  .btn-no {
    background: var(--surface);
    color: var(--text-dim);
  }

  .btn-yes {
    background: var(--accent);
    color: #000;
    font-weight: 600;
  }
</style>
