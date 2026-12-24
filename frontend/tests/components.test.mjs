import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createFrontendTestServer } from './test-support.mjs';

let frontend;
before(async () => {
  frontend = await createFrontendTestServer();
  frontend.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  frontend.window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ user: { name: 'Test User' }, profile: {} }) });
});
after(async () => { await frontend?.close(); });

const commonProps = {
  connectionId: '', readerSessionBusy: false, operationBusy: false, automaticRunning: false,
  entries: [], request: async () => ({ success: true, data: [] }), recordActivity() {}, clearLog() {}
};

test('activity log renders its empty state and entry count', async () => {
  const html = await frontend.render('components/ActivityLog', { entries: [] });
  assert.match(html, /ACTIVITY LOG/);
  assert.match(html, /Requests and reader events will appear here/);
});

test('sidebar renders sections and the supplied menu page', async () => {
  const html = await frontend.render('components/SidebarNavigation', { pages: [{ id: 'verify', title: 'Verify tag', group: 'main', icon: 'V' }], activePageId: 'verify' });
  assert.match(html, /Verify tag/);
  assert.match(html, /aria-current="page"/);
  assert.match(html, /RFID API client/);
});

test('reader session renders its connection form and RFID controls', async () => {
  const html = await frontend.render('components/ReaderSession', commonProps);
  assert.match(html, /Connection/);
  assert.match(html, /RF power/);
  assert.match(html, /Antenna/);
});

test('tag initialization renders automatic and manual workflows', async () => {
  const html = await frontend.render('components/TagInitializationPage', commonProps);
  assert.match(html, /Automatic EPC initialization/);
  assert.match(html, /TAGS INITIALIZED THIS RUN/);
  assert.match(html, /Manual tag operations/);
});

test('tag authorization renders read-only and written inventory modes', async () => {
  const html = await frontend.render('components/TagAuthorizationPage', commonProps);
  assert.match(html, /GATE AUTHORIZATION/);
  assert.match(html, /Read Only/);
  assert.match(html, /Written/);
});

test('tag verification renders its barcode form', async () => {
  const html = await frontend.render('components/TagVerificationPage', commonProps);
  assert.match(html, /verificationBarcode/);
  assert.match(html, /Verify tag/);
});

test('account menu renders profile, support, and help dialogs', async () => {
  const html = await frontend.render('components/UserMenu');
  assert.match(html, /Your account information from IAM/);
  assert.match(html, /Quick start/);
  assert.match(html, /Contact Information/);
});

test('login and sign-in error pages show their distinct copy and preferences', async () => {
  const login = await frontend.render('components/LoginPage');
  assert.match(login, /Welcome back/);
  assert.match(login, /loginThemeSelect/);
  const failure = await frontend.render('components/SignInErrorPage');
  assert.match(failure, /Sign-in failed/);
  assert.match(failure, /signInErrorLanguageSelect/);
});


