import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import test from 'node:test';
import { build } from 'vite';

const projectRoot = resolve(import.meta.dirname, '../../..');

test('builds the sidebar version label and accessible name from APP_VERSION', async () => {
  const outputDirectory = await mkdtemp(resolve(tmpdir(), 'rfid-client-version-'));
  const previousVersion = process.env.APP_VERSION;
  process.env.APP_VERSION = '7.8.9-test';

  try {
    await build({
      configFile: resolve(projectRoot, 'vite.config.js'),
      mode: 'test',
      logLevel: 'silent',
      build: { outDir: outputDirectory, emptyOutDir: true }
    });
    const files = await readdir(outputDirectory, { recursive: true });
    const scripts = await Promise.all(files
      .filter((file) => file.endsWith('.js'))
      .map((file) => readFile(resolve(outputDirectory, file), 'utf8')));
    const bundle = scripts.join('\n');

    const sidebarSource = await readFile(resolve(projectRoot, 'frontend/js/components/SidebarNavigation.vue'), 'utf8');

    assert.ok(bundle.includes('7.8.9-test'), 'frontend bundle should embed APP_VERSION');
    assert.ok(sidebarSource.includes(':aria-label="`Version ${appVersion}`">v{{ appVersion }}</span>'), 'visible version and accessible label should both use the configured value');
  } finally {
    if (previousVersion === undefined) delete process.env.APP_VERSION;
    else process.env.APP_VERSION = previousVersion;
    await rm(outputDirectory, { recursive: true, force: true });
  }
});
