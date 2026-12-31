<script lang="ts">
  import { BackupError, exportBackup, importBackup, parseBackup } from '../lib/backup';
  import { folderIdFrom, redirectUri, startLogin } from '../lib/google';
  import { library } from '../lib/library.svelte';
  import { countTracks } from '../lib/organize';
  import type { GoogleSource, NextcloudSource, Source } from '../lib/types';

  type Form =
    | { type: 'nextcloud'; editing: boolean; data: NextcloudSource }
    | { type: 'google'; editing: boolean; data: Omit<GoogleSource, 'type' | 'refreshToken'> };

  let form = $state<Form | null>(null);
  let formError = $state('');
  let restored = $state<{ ok: boolean; text: string } | null>(null);

  function add(type: Source['type']) {
    formError = '';
    const id = crypto.randomUUID();
    // Outra conta Google pode reaproveitar o mesmo cliente OAuth.
    const google = library.sources.find((s) => s.type === 'google');
    form =
      type === 'nextcloud'
        ? { type, editing: false, data: { id, type, name: 'Nextcloud', url: '', user: '', appPassword: '', folder: '' } }
        : {
            type,
            editing: false,
            data: {
              id,
              name: 'Google Drive',
              clientId: google?.clientId ?? '',
              clientSecret: google?.clientSecret ?? '',
              folder: '',
            },
          };
  }

  function edit(source: Source) {
    formError = '';
    if (source.type === 'nextcloud') form = { type: 'nextcloud', editing: true, data: { ...source } };
    else {
      const { id, name, clientId, clientSecret, folder } = source;
      form = { type: 'google', editing: true, data: { id, name, clientId, clientSecret, folder } };
    }
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    const f = $state.snapshot(form) as Form;
    if (f.type === 'google') {
      await startLogin({
        ...f.data,
        clientId: f.data.clientId.trim(),
        clientSecret: f.data.clientSecret.trim(),
        folder: folderIdFrom(f.data.folder),
      });
      return;
    }
    let url: URL;
    try {
      url = new URL(/^https?:\/\//.test(f.data.url.trim()) ? f.data.url.trim() : `https://${f.data.url.trim()}`);
    } catch {
      formError = 'Endereço inválido.';
      return;
    }
    if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
      formError = 'O endereço precisa começar com https://, para a senha não trafegar aberta.';
      return;
    }
    await library.saveSource({
      ...f.data,
      // Aceita o endereço copiado de qualquer tela do Nextcloud.
      url: url.origin + url.pathname.replace(/\/(index\.php|apps|remote\.php|login)(\/.*)?$/, '').replace(/\/+$/, ''),
      user: f.data.user.trim(),
      appPassword: f.data.appPassword.trim(),
      folder: f.data.folder.trim().replace(/^\/+|\/+$/g, ''),
    });
    form = null;
  }

  function remove(source: Source) {
    if (!confirm(`Desconectar ${source.name}? As músicas somem daqui, mas os arquivos continuam na nuvem.`)) return;
    void library.removeSource(source);
  }

  async function save() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await exportBackup());
    link.download = 'comumusik.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  async function restore(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    restored = null;
    try {
      const backup = parseBackup(await file.text());
      await importBackup(backup);
      const { sources, playlists } = backup;
      restored =
        sources.length || playlists.length
          ? { ok: true, text: `Importado: nuvens (${sources.length}) e playlists (${playlists.length}). As músicas estão sendo lidas das nuvens.` }
          : { ok: false, text: 'O arquivo não tem nuvens nem playlists. Exporte no aparelho em que elas aparecem.' };
    } catch (e) {
      restored = { ok: false, text: e instanceof BackupError ? e.message : `Não foi possível importar: ${String(e)}` };
      return;
    }
    await library.load();
    library.syncAll();
  }

  const countOf = (s: Source) => [...library.tracks.values()].filter((t) => t.sourceId === s.id).length;
</script>

<h1>Nuvens</h1>

{#each library.sources as source (source.id)}
  {const state = $derived(library.sync.get(source.id))}
  <article>
    <div>
      <strong>{source.name}</strong>
      <div class="muted">{source.type === 'nextcloud' ? `${source.user} em ${new URL(source.url).host}` : 'Google Drive'} · {countTracks(countOf(source))}</div>
      {#if state?.running}<div role="status">{state.text}</div>{/if}
      {#if state?.error}<div class="error" role="alert">{state.error}</div>{/if}
    </div>
    <div class="buttons">
      <button class="pill" disabled={state?.running} onclick={() => library.syncOne(source)}>Atualizar</button>
      <button class="pill" onclick={() => edit(source)}>{source.type === 'google' ? 'Editar ou reconectar' : 'Editar'}</button>
      <button class="pill" onclick={() => remove(source)}>Desconectar</button>
    </div>
  </article>
{/each}

{#if form}
  <form onsubmit={submit}>
    <h2>{form.editing ? 'Editar' : 'Conectar'} {form.type === 'nextcloud' ? 'Nextcloud' : 'Google Drive'}</h2>
    <label>Nome <input required bind:value={form.data.name} /></label>
    {#if form.type === 'nextcloud'}
      <label>Endereço <input required inputmode="url" autocapitalize="off" placeholder="https://nuvem.exemplo.org" bind:value={form.data.url} /></label>
      <label>Usuário <input required autocapitalize="off" autocomplete="off" bind:value={form.data.user} /></label>
      <label>Senha de app <input required type="password" autocomplete="off" bind:value={form.data.appPassword} />
        <small>Crie em Configurações → Segurança → Dispositivos e sessões, no seu Nextcloud. Não use a senha principal.</small></label>
      <label>Pasta de músicas <input placeholder="vazio = tudo" bind:value={form.data.folder} /></label>
      <p class="muted">O Nextcloud precisa liberar este site ({location.origin}) no app WebAppPassword. O passo a passo está no README.</p>
    {:else}
      <label>ID do cliente <input required autocapitalize="off" autocomplete="off" bind:value={form.data.clientId} /></label>
      <label>Chave secreta do cliente <input required type="password" autocomplete="off" bind:value={form.data.clientSecret} /></label>
      <label>Pasta de músicas <input placeholder="link da pasta; vazio = todo o Drive" bind:value={form.data.folder} /></label>
      <p class="muted">O ID e a chave vêm do Google Cloud Console (passo a passo no README). Cadastre lá este URI de redirecionamento:<br /><code>{redirectUri()}</code></p>
    {/if}
    {#if formError}<p class="error" role="alert">{formError}</p>{/if}
    <div class="buttons">
      <button class="primary">{form.type === 'google' ? 'Entrar com o Google' : 'Salvar'}</button>
      <button type="button" class="pill" onclick={() => (form = null)}>Cancelar</button>
    </div>
  </form>
{:else}
  <div class="buttons">
    <button class="primary" onclick={() => add('nextcloud')}>Conectar Nextcloud</button>
    <button class="primary" onclick={() => add('google')}>Conectar Google Drive</button>
  </div>
{/if}

<h2>Levar para outro aparelho</h2>
<p class="muted">
  Nuvens e playlists ficam só neste navegador; as músicas baixadas não vão no arquivo. Exporte um arquivo aqui e importe no outro aparelho.
  Ele contém suas senhas de acesso: guarde com cuidado e apague depois.
</p>
<div class="buttons">
  <button class="pill" onclick={save}>Exportar</button>
  <label class="pill">Importar <!-- Sem accept: o Android costuma não reconhecer .json e impediria escolher o arquivo. -->
    <input type="file" onchange={restore} /></label>
</div>
{#if restored}<p class={{ error: !restored.ok }} role={restored.ok ? 'status' : 'alert'}>{restored.text}</p>{/if}

<style>
  article {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
    padding: 14px 16px;
    border-radius: 12px;
    background: var(--raised);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  form {
    display: grid;
    gap: 14px;
    max-width: 520px;
    padding: 16px;
    border-radius: 12px;
    background: var(--raised);
  }
  form h2,
  form p {
    margin: 0;
  }
  form label {
    display: grid;
    gap: 5px;
  }
  small {
    color: var(--muted);
  }
  code {
    user-select: all;
    overflow-wrap: anywhere;
    color: var(--text);
  }
  .error {
    color: var(--error);
  }
  input[type='file'] {
    position: absolute;
    opacity: 0;
    width: 1px;
  }
</style>
