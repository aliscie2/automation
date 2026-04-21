<script lang="ts">
  import "./app.css";
  import CommandBar from "./lib/components/CommandBar.svelte";
  import ResultPanel from "./lib/components/ResultPanel.svelte";
  import ConfirmDialog from "./lib/components/ConfirmDialog.svelte";
  import { getCurrentWindow } from "@tauri-apps/api/window";

  let result = $state<{ type: string; title: string; body: string } | null>(null);
  let confirm = $state<{
    title: string;
    summary: string;
    onYes: () => void;
    onNo: () => void;
  } | null>(null);

  function handleResult(e: CustomEvent) {
    result = e.detail;
  }

  function handleConfirm(e: CustomEvent) {
    confirm = e.detail;
  }

  function handleDismiss() {
    result = null;
    confirm = null;
    getCurrentWindow().hide();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") handleDismiss();
  }
</script>

<svelte:window on:keydown={handleKeydown} />

<div class="overlay">
  <div class="container">
    <CommandBar on:result={handleResult} on:confirm={handleConfirm} />

    {#if confirm}
      <ConfirmDialog
        title={confirm.title}
        summary={confirm.summary}
        onYes={() => {
          confirm?.onYes();
          confirm = null;
        }}
        onNo={() => {
          confirm?.onNo();
          confirm = null;
        }}
      />
    {/if}

    {#if result}
      <ResultPanel type={result.type} title={result.title} body={result.body} onDismiss={() => (result = null)} />
    {/if}
  </div>
</div>

<style>
  .overlay {
    width: 100vw;
    height: 100vh;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding-top: 60px;
  }

  .container {
    width: 600px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
</style>
