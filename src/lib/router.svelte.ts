/** Rotas no hash (#/albuns/<chave>), que funcionam em qualquer hospedagem estática. */
const parse = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);

class Router {
  parts = $state.raw(parse());
  view = $derived(this.parts[0] || 'albuns');
  param = $derived(this.parts[1] ?? '');

  constructor() {
    window.addEventListener('hashchange', () => {
      this.parts = parse();
      window.scrollTo(0, 0);
    });
  }
}

export const router = new Router();

export const href = (view: string, param?: string) =>
  `#/${view}${param === undefined ? '' : `/${encodeURIComponent(param)}`}`;
