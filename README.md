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

Outros sites no mesmo domínio conseguem ler os dados do app, inclusive as senhas. Hospede num domínio em
que você confie em tudo, como o do seu próprio Nextcloud.

## Publicar junto do Nextcloud

Em `https://nuvem.exemplo.org/comumusik/`, o app fica no mesmo domínio do Nextcloud e dispensa liberar CORS.
Copie o conteúdo de `dist/` para uma pasta **fora** da instalação do Nextcloud (dentro dela, a verificação
de integridade reclama e uma atualização pode apagá-la), por exemplo `/var/www/comumusik`.

Apache, dentro do `<VirtualHost>` do Nextcloud (requer `a2enmod headers`):

```apache
Alias /comumusik /var/www/comumusik
<Directory /var/www/comumusik>
    Require all granted
    DirectoryIndex index.html
    Header set Cache-Control "no-cache"
</Directory>
```

nginx, dentro do `server` do Nextcloud:

```nginx
location = /comumusik { return 301 /comumusik/; }
location ^~ /comumusik/ {
    alias /var/www/comumusik/;
    add_header Cache-Control "no-cache";
}
```

Recarregue o servidor web. Para atualizar o app, troque os arquivos da pasta.

## Conectar um Nextcloud

O navegador só acessa o Nextcloud a partir de outro site se ele permitir (CORS). Quem administra a
instância faz isto uma vez:

1. Instala o app [WebAppPassword](https://apps.nextcloud.com/apps/webapppassword) (Nextcloud 32 a 35 na versão 26.11).
2. Nas configurações dele, põe o endereço do comumusik entre as origens permitidas de **WebDAV/CalDAV**.
   Só a origem, como `https://musica.exemplo.org`, sem caminho.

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
   autorizados*, cole o endereço que aparece em *Nuvens → Conectar Google Drive*.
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
