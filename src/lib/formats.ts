const MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  weba: 'audio/webm',
};

const extension = (name: string) => name.slice(name.lastIndexOf('.') + 1).toLowerCase();

export const isAudio = (name: string) => name.includes('.') && extension(name) in MIME;

export const mimeOf = (name: string) => MIME[extension(name)] ?? 'application/octet-stream';

export const baseName = (name: string) => name.replace(/\.[^.]+$/, '');
