export interface NextcloudSource {
  id: string;
  type: 'nextcloud';
  name: string;
  /** Endereço da instância, sem barra no final. */
  url: string;
  user: string;
  appPassword: string;
  /** Pasta a indexar, sem barras nas pontas; vazio = tudo. */
  folder: string;
}

export interface GoogleSource {
  id: string;
  type: 'google';
  name: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  /** ID da pasta a indexar; vazio = todo o Drive. */
  folder: string;
}

export type Source = NextcloudSource | GoogleSource;

/** Um arquivo de áudio como a nuvem o descreve, antes de ler as tags. */
export interface RemoteFile {
  /** Caminho (Nextcloud) ou ID do arquivo (Google). */
  remoteId: string;
  name: string;
  size: number;
  /** Muda quando o conteúdo do arquivo muda. */
  version: string;
}

export interface Track extends RemoteFile {
  id: string;
  sourceId: string;
  /** false enquanto as tags ainda não foram lidas. */
  tagged: boolean;
  title: string;
  artist: string;
  albumArtist: string;
  album: string;
  trackNo: number;
  discNo: number;
  year: number;
  duration: number;
  coverId: string;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
}
