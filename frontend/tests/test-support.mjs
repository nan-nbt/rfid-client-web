import { createServer } from 'vite';
import { Window } from 'happy-dom';

export async function createFrontendTestServer() {
  const server = await createServer({
    configFile: new URL('../../vite.config.js', import.meta.url).pathname,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'error'
  });
  const browser = new Window({ url: 'http://localhost/' });
  return {
    window: browser,
    async load(path) {
      const original = ['window', 'document', 'localStorage'].map((key) => [key, globalThis[key]]);
      globalThis.window = browser;
      globalThis.document = browser.document;
      globalThis.localStorage = browser.localStorage;
      try { return await server.ssrLoadModule(`/js/${path}`); }
      finally { for (const [key, value] of original) value === undefined ? delete globalThis[key] : globalThis[key] = value; }
    },
    async render(path, props = {}) {
      const original = ['window', 'document', 'localStorage', 'SVGElement', 'Element', 'Node'].map((key) => [key, globalThis[key]]);
      globalThis.window = browser;
      globalThis.document = browser.document;
      globalThis.localStorage = browser.localStorage;
      globalThis.SVGElement = browser.SVGElement;
      globalThis.Element = browser.Element;
      globalThis.Node = browser.Node;
      try {
        const { default: component } = await server.ssrLoadModule(`/js/${path}.vue`);
        const [{ createSSRApp }, { renderToString }] = await Promise.all([import('vue'), import('@vue/server-renderer')]);
        const app = createSSRApp(component, props);
        return await renderToString(app);
      } finally {
        for (const [key, value] of original) value === undefined ? delete globalThis[key] : globalThis[key] = value;
      }
    },
    close: () => server.close()
  };
}
