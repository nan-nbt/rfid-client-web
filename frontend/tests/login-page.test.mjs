import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setLanguage, translate } from '../js/composables/use-language.js';

const documentElement = { lang: 'en' };
const storedValues = new Map();
globalThis.document = { documentElement };
globalThis.localStorage = {
  getItem(key) { return storedValues.get(key) ?? null; },
  setItem(key, value) { storedValues.set(key, value); }
};

const loginPage = await readFile(new URL('../js/components/LoginPage.vue', import.meta.url), 'utf8');
const languageSource = await readFile(new URL('../js/composables/use-language.js', import.meta.url), 'utf8');
const loginStyles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
const cssFiles = await (await import('node:fs/promises')).readdir(new URL('../dist/assets/', import.meta.url));
const css = await readFile(new URL(`../dist/assets/${cssFiles.find((file) => file.endsWith('.css'))}`, import.meta.url), 'utf8');
const favicon = await readFile(new URL('../public/favicon.ico', import.meta.url));

test('uses the application favicon as the login header logo', () => {
  assert.match(loginPage, /<img[^>]+:src="faviconUrl"[^>]*>/);
  assert.match(loginPage, /const faviconUrl = `\$\{basePath\}favicon\.ico`;/);
  assert.ok(favicon.length > 0);
  assert.equal(loginStyles.includes('.login-logo {'), true);
});

test('provides the same persistent theme and language choices as the signed-in menu', () => {
  assert.match(loginPage, /const selectedTheme = ref\('system'\);/);
  assert.match(loginPage, /const themePreferenceKey = 'rfid-client-theme';/);
  assert.match(loginPage, /localStorage\.getItem\(themePreferenceKey\)/);
  assert.match(loginPage, /root\.dataset\.theme = selectedTheme\.value/);
  assert.match(loginPage, /root\.dataset\.resolvedTheme = resolvedTheme/);
  assert.match(loginPage, /systemTheme\.addEventListener\('change', handleSystemThemeChange\)/);
  assert.match(loginPage, /systemTheme\.removeEventListener\('change', handleSystemThemeChange\)/);
  assert.match(loginPage, /@change="applyTheme\(\$event\.target\.value, true\)"/);
  assert.match(loginPage, /<option value="system">\{\{ translate\('System'\) \}\}<\/option>/);
  assert.match(loginPage, /<option value="light">\{\{ translate\('Light'\) \}\}<\/option>/);
  assert.match(loginPage, /<option value="dark">\{\{ translate\('Dark'\) \}\}<\/option>/);
  assert.match(loginPage, /:value="language"/);
  assert.match(loginPage, /@change="setLanguage\(\$event\.target\.value\)"/);
  assert.match(loginPage, /<option value="en">English<\/option>/);
  assert.match(loginPage, /<option value="id">Bahasa Indonesia<\/option>/);
  assert.match(loginPage, /<option value="zh">简体中文<\/option>/);
  assert.match(loginPage, /localStorage\.setItem\(themePreferenceKey, selectedTheme\.value\)/);
  assert.match(css, /\.login-preferences\{[^}]*position:fixed/);
  assert.match(css, /:root\[data-resolved-theme=dark\] \.login-logo\{filter:brightness\(0\)invert\(\)\}/);
  assert.match(loginStyles, /@media \(max-width: 520px\)[\s\S]*\.login-preferences \{ top: 12px; right: 12px; gap: 6px; \}/);
});

test('adapts the header logo treatment to the active theme like the home page', () => {
  assert.match(loginStyles, /\.login-logo \{[^}]*filter: brightness\(0\);/);
  assert.match(loginStyles, /:root\[data-resolved-theme="dark"\] \.login-logo \{ filter: brightness\(0\) invert\(1\); \}/);
});

test('uses larger, readable login and preference control sizing', () => {
  assert.match(loginStyles, /\.login-brand strong \{ font-size: 17px;/);
  assert.match(loginStyles, /\.login-content h1 \{[^}]*font-size: 32px;/);
  assert.match(loginStyles, /\.iam-login-button \{[\s\S]*?min-height: 54px;/);
  assert.match(loginStyles, /\.iam-login-button svg \{ width: 23px; height: 23px;/);
  assert.match(loginStyles, /\.login-preference-label svg \{ width: 16px; height: 16px;/);
  assert.match(loginStyles, /\.login-preference select \{[^}]*font-size: 11px;/);
  assert.match(css, /\.login-brand strong\{font-size:17px/);
  assert.match(css, /\.login-content h1\{[^}]*font-size:32px/);
  assert.match(css, /\.iam-login-button\{[^}]*min-height:54px/);
  assert.match(css, /\.iam-login-button svg\{[^}]*width:23px;height:23px/);
  assert.match(css, /\.login-preference-label svg\{[^}]*width:16px;height:16px/);
  assert.match(css, /\.login-preference select\{[^}]*font-size:11px/);
});

test('separates the login description from the sign-in action with a decorative divider', () => {
  const description = loginPage.indexOf('<p class="login-description">');
  const divider = loginPage.indexOf('<div class="login-divider" aria-hidden="true">');
  const signInButton = loginPage.indexOf('<a class="iam-login-button"');
  assert.ok(description > -1 && divider > description && signInButton > divider);
  assert.match(loginStyles, /\.login-divider \{[^}]*margin: 0 0 18px;/);
  assert.match(loginStyles, /\.login-divider \{[^}]*min-height: 24px;/);
  assert.match(loginStyles, /\.login-divider \{[^}]*position: relative;/);
  assert.match(loginStyles, /\.login-divider::before \{[^}]*height: 1px;/);
  assert.match(loginStyles, /\.login-divider-mark \{[^}]*display: flex;/);
  assert.match(loginStyles, /\.login-divider-dot \{[^}]*border-radius: 50%;/);
  assert.match(loginStyles, /\.login-divider-dot:nth-child\(2\) \{[^}]*width: 5px;[^}]*height: 5px;/);
  assert.match(loginStyles, /\.login-divider-dot:nth-child\(2\) \{[^}]*opacity: 1;/);
  assert.match(loginStyles, /\.login-divider-dot:first-child, \.login-divider-dot:last-child \{[^}]*opacity: \.45;/);
  assert.match(loginPage, /<span class="login-divider-mark"><span class="login-divider-dot"><\/span><span class="login-divider-dot"><\/span><span class="login-divider-dot"><\/span><\/span>/);
  assert.match(css, /\.login-divider-dot/);
});

test('anchors compact theme and language controls to the top-right corner', () => {
  assert.match(loginStyles, /\.login-preferences \{[^}]*position: fixed;[^}]*top: 20px;[^}]*right: 20px;/);
  assert.match(loginStyles, /\.login-preference \{[^}]*grid-template-columns: auto minmax\(0, 1fr\);/);
  assert.match(loginStyles, /\.login-preference \{[^}]*border-radius: 999px;/);
  assert.match(loginStyles, /\.login-preference-label \{[^}]*white-space: nowrap;/);
  assert.match(loginStyles, /\.login-preference select \{[^}]*border-radius: 999px;/);
  assert.match(loginStyles, /@media \(max-width: 520px\)[\s\S]*\.login-preferences \{ top: 12px; right: 12px; gap: 6px; \}/);
});

test('uses balanced spacing across the login card and preference controls', () => {
  assert.match(loginStyles, /\.login-page \{[^}]*padding: 28px 20px;/);
  assert.match(loginStyles, /\.login-shell \{[^}]*gap: 10px;/);
  assert.match(loginStyles, /\.login-brand \{[^}]*padding: 22px 26px;/);
  assert.match(loginStyles, /\.login-content \{ padding: 30px 28px 26px;/);
  assert.match(loginStyles, /\.login-eyebrow \{[^}]*margin: 0 0 8px;/);
  assert.match(loginStyles, /\.login-description \{[^}]*margin: 10px 0 14px;/);
  assert.match(loginStyles, /\.login-divider \{[^}]*margin: 0 0 18px;/);
  assert.match(loginStyles, /\.login-security-note \{[^}]*margin: 18px 0 0;/);
  assert.match(loginStyles, /\.iam-login-button \{[^}]*min-height: 54px;/);
  assert.match(loginStyles, /\.login-footer \{[^}]*padding: 12px 22px;/);
  assert.match(loginStyles, /\.login-preference \{[^}]*padding: 8px 12px;/);
  assert.match(loginStyles, /\.login-preference \{[^}]*border-radius: 999px;/);
  assert.match(css, /\.login-preference\{[^}]*border-radius:999px/);
  assert.match(loginStyles, /\.login-preference select \{[^}]*padding: 5px 10px;/);
  assert.match(loginStyles, /@media \(max-width: 520px\)[\s\S]*\.login-page \{ padding: 18px 12px; \}[\s\S]*\.login-content \{ padding: 25px 18px 21px; \}[\s\S]*\.login-footer \{ gap: 8px; padding: 10px 14px; \}/);
  assert.match(css, /\.login-content\{padding:30px 28px 26px\}/);
  assert.match(css, /\.iam-login-button\{[^}]*min-height:54px/);
});

test('keeps theme and language selectors available in the login layout', () => {
  const cardOpen = loginPage.indexOf('<section class="login-card"');
  const cardEnd = loginPage.indexOf('</section>', loginPage.indexOf('<footer class="login-footer"', cardOpen));
  const preferencesStart = loginPage.indexOf('<section class="login-preferences"');
  assert.ok(cardEnd > -1 && preferencesStart > cardEnd);
  assert.match(loginPage, /<span class="login-version" :aria-label="`Version \$\{appVersion\}`">v\{\{ appVersion \}\}<\/span>/);
  assert.match(loginPage, /const appVersion = __APP_VERSION__;/);
  assert.match(css, /\.login-version\{/);
  assert.match(languageSource, /'Your sign-in is securely handled by IAM\.': 'Proses masuk Anda ditangani dengan aman oleh IAM\.'/);
  assert.match(languageSource, /'Your sign-in is securely handled by IAM\.': '您的登录由 IAM 安全处理。'/);
});

test('localizes secure access with an uppercase visual label', () => {
  assert.match(loginPage, /translate\('Secure access'\)/);
  assert.match(loginStyles, /\.login-eyebrow \{[^}]*text-transform: uppercase;/);
  assert.match(css, /\.login-eyebrow\{[^}]*text-transform:uppercase/);
});

test('renders the left-aligned IAM security note below the sign-in button with a clear gap', () => {
  const signInButton = loginPage.indexOf('<a class="iam-login-button"');
  const signInButtonEnd = loginPage.indexOf('</a>', signInButton);
  const securityNote = loginPage.indexOf('<p class="login-security-note">');
  assert.ok(signInButton > -1 && signInButtonEnd > signInButton && securityNote > signInButtonEnd);
  assert.match(loginStyles, /\.login-security-note \{[^}]*justify-content: flex-start;/);
  assert.match(loginStyles, /\.login-security-note \{[^}]*margin: 18px 0 0;/);
  assert.match(css, /\.login-security-note\{[^}]*margin:18px 0 0/);
  assert.match(loginStyles, /\.login-security-note \{[^}]*text-align: left;/);
});

test('shows the app name and repository creation year in the copyright footer', () => {
  assert.match(loginPage, /<span>© 2026 RFID Client Web<\/span>/);
  assert.doesNotMatch(loginPage, /Authorized company users only/);
});

test('uses localized copy from the persisted language selector', () => {
  assert.match(loginPage, /import \{ language, setLanguage, translate \} from '\.\.\/composables\/use-language\.js';/);
  assert.match(loginPage, /\{\{ translate\('Sign in with IAM'\) \}\}/);
  assert.match(loginPage, /\{\{ translate\('Welcome back'\) \}\}/);
  assert.equal(translate('Sign in with IAM'), 'Sign in with IAM');
  assert.equal(translate('Your sign-in is securely handled by IAM.'), 'Your sign-in is securely handled by IAM.');

  setLanguage('id');
  assert.equal(translate('Sign in with IAM'), 'Masuk dengan IAM');
  assert.equal(translate('Secure access'), 'Akses aman');
  assert.equal(translate('Your sign-in is securely handled by IAM.'), 'Proses masuk Anda ditangani dengan aman oleh IAM.');

  setLanguage('zh');
  assert.equal(translate('Sign in with IAM'), '使用 IAM 登录');
  assert.equal(translate('Secure access'), '安全访问');
  assert.equal(translate('Your sign-in is securely handled by IAM.'), '您的登录由 IAM 安全处理。');

  setLanguage('en');
  assert.equal(translate('Sign in with IAM'), 'Sign in with IAM');
  assert.equal(documentElement.lang, 'en');
  assert.equal(localStorage.getItem('rfid-client-language'), 'en');
});
