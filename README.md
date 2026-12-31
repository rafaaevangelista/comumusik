# comumusik

Tocador de música que roda só no navegador e junta, numa biblioteca única, os arquivos guardados em
várias contas de Nextcloud e Google Drive.

- Biblioteca por artista, álbum e faixa, lida das tags dos arquivos, com capas e busca
- Playlists que misturam músicas de nuvens diferentes
- Músicas baixadas para ouvir offline
- Instalável no celular, com controles na tela de bloqueio

Lê MP3, FLAC, OGG, Opus, M4A, AAC, WAV e WebA. Quem decodifica é o navegador, então o que toca depende dele.

## Rodar

```bash
npm install
```

```bash
npm run dev
```

`npm run build` gera em `dist/` um site estático, que funciona em qualquer hospedagem com **https** e em
qualquer subpasta. `npm test` roda os testes.

## Publicar

Cada push na `main` testa, compila e publica no GitHub Pages, em <https://rafaaevangelista.github.io/comumusik/>
([pages.yml](.github/workflows/pages.yml)). Na primeira vez, é preciso escolher **GitHub Actions** em
*Settings → Pages → Source*.

O site é público, mas não contém dados: quem abrir vê um tocador vazio. As credenciais e as músicas ficam só no
navegador de quem conecta. Atenção: outros sites publicados em `rafaaevangelista.github.io` têm a mesma origem e
conseguiriam ler esses dados; só publique ali código em que você confie.

## Conectar um Nextcloud

O navegador só acessa o Nextcloud a partir de outro site se ele permitir (CORS). Quem administra a
instância faz isto uma vez:

1. Instala o app [WebAppPassword](https://apps.nextcloud.com/apps/webapppassword) (Nextcloud 32 a 35 na versão 26.11).
2. Nas configurações dele, põe o endereço do comumusik entre as origens permitidas de **WebDAV/CalDAV**.
   Só a origem, `https://rafaaevangelista.github.io`, sem `/comumusik` no fim.

Isso é dispensável se o comumusik estiver no mesmo domínio do Nextcloud.

Depois, no Nextcloud, crie uma senha de app em *Configurações → Segurança → Dispositivos e sessões* e
use-a no comumusik, em *Nuvens → Conectar Nextcloud*.

## Conectar um Google Drive

O app usa um cliente OAuth criado por você no [Google Cloud Console](https://console.cloud.google.com/):

1. Crie um projeto e ative a **Google Drive API**.
2. Configure a tela de consentimento como **Externa** e adicione o escopo `drive.readonly`.
3. **Publique o app** (status "Em produção"). Em modo de teste, o Google derruba o login a cada 7 dias.
   Não é preciso pedir verificação para uso pessoal: o Google mostra um aviso de app não verificado, que
   você aceita uma vez.
4. Crie uma credencial **ID do cliente OAuth** do tipo **Aplicativo da Web**. Em *URIs de redirecionamento
   autorizados*, ponha `https://rafaaevangelista.github.io/comumusik/`, com a barra no fim.
5. Copie o ID e a chave secreta para essa mesma tela.

O acesso pedido é só de leitura.

## Onde ficam os dados

Tudo fica no navegador (IndexedDB): credenciais, biblioteca, playlists e músicas baixadas. Nada passa por
servidor além das próprias nuvens. Consequências:

- Quem tiver acesso ao seu navegador tem acesso às credenciais. Se perder um aparelho, revogue nele a senha
  de app do Nextcloud e o acesso nas configurações da conta Google.
- Playlists **não** sincronizam entre aparelhos. *Nuvens → Exportar / Importar* leva nuvens e playlists de
  um para outro; o arquivo contém as senhas.
- Limpar os dados do site apaga tudo. No iPhone, instale o app na tela de início: o Safari pode apagar os
  dados de sites que passam uma semana sem uso.

## Como funciona

`<audio>` não envia cabeçalhos de autorização. Por isso ele pede `audio/<id>` ao próprio site, e o service
worker ([src/sw.ts](src/sw.ts)) atende com o arquivo baixado ou com um pedido autenticado à nuvem, trecho a
trecho. A leitura de tags ([src/lib/tags.ts](src/lib/tags.ts)) também baixa só as partes do arquivo de que
precisa. Para acrescentar outro tipo de nuvem, o ponto de entrada é [src/lib/remote.ts](src/lib/remote.ts).
