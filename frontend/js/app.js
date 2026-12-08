import { ActivityLog } from './activity-log.js';
import { ApiClient } from './api-client.js';
import { MenuTabs } from './menu-tabs.js';

class RfidClientApp {
  constructor() {
  const $ = (id) => document.getElementById(id);
  const elements = {
    readerIp: $('readerIp'), readerPort: $('readerPort'), connectionForm: $('connectionForm'),
    connectButton: $('connectButton'), disconnectButton: $('disconnectButton'), connectionState: $('connectionState'), connectionLabel: $('connectionLabel'), sessionId: $('sessionId'),
    powerForm: $('powerForm'), readerPower: $('readerPower'), persistPower: $('persistPower'), powerButton: $('powerButton'), powerStatus: $('powerStatus'),
    authenticatedUser: $('authenticatedUser'),
    userMenuButton: $('userMenuButton'), userMenuPanel: $('userMenuPanel'),
    themeSelect: $('themeSelect'),
    openProfileButton: $('openProfileButton'), profileDialog: $('profileDialog'), profileCloseButton: $('profileCloseButton'), profileDetails: $('profileDetails'),
    automaticTab: $('automaticTab'), manualTab: $('manualTab'), automaticPanel: $('automaticPanel'), manualPanel: $('manualPanel'),
    menuTabs: $('menuTabs'), noMenuOpen: $('noMenuOpen'), sidebarToggle: $('sidebarToggle'),
    autoButton: $('autoButton'), restartButton: $('restartButton'), tagCount: $('tagCount'), scanCaption: $('scanCaption'), modeIndicator: document.querySelector('.mode-indicator'),
    clearLogButton: $('clearLogButton'), logList: $('logList'), logCount: $('logCount'), readButton: $('readButton'), writeButton: $('writeButton'), epcInput: $('epcInput'),
    maskBank: $('maskBank'), maskAddress: $('maskAddress'), maskData: $('maskData'), maskButton: $('maskButton'), unmaskButton: $('unmaskButton'), maskStatus: $('maskStatus'), tagRows: $('tagRows')
  };
  const ZERO_EPC = '000000000000000000000000';
  const state = { connectionId: '', auto: false, timer: null, busy: false, mask: null, scanNumber: 0, initializedCount: 0, processedRecords: new Set(), skippedRecords: new Set() };
  const activityLog = new ActivityLog(elements.logList, elements.logCount);
  const apiClient = new ApiClient('/api/uhf/', activityLog);
  const menuTabs = new MenuTabs({ tabsElement: elements.menuTabs, emptyElement: elements.noMenuOpen, sidebarToggle: elements.sidebarToggle });
  const request = (...args) => apiClient.request(...args);
  const log = (...args) => activityLog.add(...args);

  const themePreferenceKey = 'rfid-client-theme';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  let selectedTheme = 'system';

  function applyTheme(theme, persist = false) {
    selectedTheme = ['system', 'light', 'dark'].includes(theme) ? theme : 'system';
    const resolvedTheme = selectedTheme === 'system' ? (systemTheme.matches ? 'dark' : 'light') : selectedTheme;
    document.documentElement.dataset.theme = selectedTheme;
    document.documentElement.dataset.resolvedTheme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = resolvedTheme === 'dark' ? '#111923' : '#f5f6f8';
    elements.themeSelect.value = selectedTheme;
    if (persist) {
      try { localStorage.setItem(themePreferenceKey, selectedTheme); }
      catch { /* Theme still applies for the current page when storage is unavailable. */ }
    }
  }

  let savedTheme = 'system';
  try { savedTheme = localStorage.getItem(themePreferenceKey) || 'system'; }
  catch { /* Use the system preference when storage is unavailable. */ }
  applyTheme(savedTheme);
  elements.themeSelect.addEventListener('change', () => applyTheme(elements.themeSelect.value, true));
  systemTheme.addEventListener('change', () => {
    if (selectedTheme === 'system') applyTheme('system');
  });

  const profilePromise = fetch('/auth/me', { headers: { Accept: 'application/json' } })
    .then((response) => response.ok ? response.json() : null)
    .then((result) => {
      if (result?.user?.name) elements.authenticatedUser.textContent = result.user.name;
      return result?.profile && typeof result.profile === 'object' ? result.profile : null;
    })
    .catch(() => null);

  function closeUserMenu(returnFocus = false) {
    elements.userMenuPanel.hidden = true;
    elements.userMenuButton.setAttribute('aria-expanded', 'false');
    if (returnFocus) elements.userMenuButton.focus();
  }

  elements.userMenuButton.addEventListener('click', () => {
    const open = elements.userMenuPanel.hidden;
    elements.userMenuPanel.hidden = !open;
    elements.userMenuButton.setAttribute('aria-expanded', String(open));
  });
  function renderProfile(profile) {
    elements.profileDetails.replaceChildren();
    const claims = new Map(Object.entries(profile && typeof profile === 'object' ? profile : {})
      .map(([key, value]) => [key.toLowerCase().replace(/[\s_-]/g, ''), value]));
    const fields = [
      ['PCCUID', 'pccuid'],
      ['Username', 'uid'],
      ['Fullname', 'name'],
      ['Email', 'email'],
      ['Employee Type', 'employeetype']
    ];
    for (const [labelText, key] of fields) {
      const row = document.createElement('div');
      row.className = 'profile-item';
      const label = document.createElement('div');
      label.className = 'profile-label';
      label.textContent = labelText;
      const content = document.createElement('div');
      content.className = 'profile-value';
      const value = claims.get(key);
      content.textContent = value === undefined || value === null || value === ''
        ? 'Not provided by IAM'
        : typeof value === 'string' ? value : JSON.stringify(value, null, 2);
      content.title = content.textContent;
      row.append(label, content);
      elements.profileDetails.appendChild(row);
    }
  }

  elements.openProfileButton.addEventListener('click', async () => {
    closeUserMenu();
    const profile = await profilePromise;
    renderProfile(profile);
    elements.profileDialog.showModal();
  });
  elements.profileCloseButton.addEventListener('click', () => elements.profileDialog.close());
  elements.profileDialog.addEventListener('click', (event) => {
    if (event.target === elements.profileDialog) elements.profileDialog.close();
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.user-menu')) closeUserMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !elements.userMenuPanel.hidden) closeUserMenu(true);
  });

  function updateControls(connecting = false) {
    const connected = Boolean(state.connectionId);
    elements.connectButton.disabled = connected || connecting;
    elements.disconnectButton.disabled = !connected || connecting || state.busy;
    elements.autoButton.disabled = !connected || connecting || (state.busy && !state.auto);
    elements.restartButton.disabled = !connected || connecting || state.busy;
    for (const control of [elements.readButton, elements.writeButton, elements.maskButton, elements.unmaskButton, elements.readerPower, elements.persistPower, elements.powerButton]) {
      control.disabled = !connected || connecting || state.busy || state.auto;
    }
  }

  function setConnected(connected, connecting = false) {
    elements.connectionState.dataset.state = connecting ? 'connecting' : connected ? 'connected' : 'disconnected';
    elements.connectionLabel.textContent = connecting ? 'Connecting…' : connected ? 'Connected' : 'Disconnected';
    elements.sessionId.textContent = connected ? `Session ${state.connectionId}` : 'App authentication · no active session';
    updateControls(connecting);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  function showError(error) {
    log('CLIENT', error.message, '', false);
  }

  function stopAutomatic(message = 'Automatic initialization stopped.') {
    state.auto = false;
    clearTimeout(state.timer);
    state.timer = null;
    elements.autoButton.textContent = 'Start initialization';
    elements.modeIndicator.classList.remove('active');
    updateControls();
    if (message) log('INFO', message);
  }

  function compactHex(value) {
    return typeof value === 'string' ? value.replace(/\s/g, '').toUpperCase() : '';
  }

  function tagRecord(tag) {
    const tid = compactHex(tag?.tid);
    const epc = compactHex(tag?.epc);
    if (!tid || !/^(?:[0-9A-F]{2})+$/.test(tid)) return { reason: 'missing or invalid TID' };
    if (!epc || !/^(?:[0-9A-F]{2})+$/.test(epc)) return { reason: 'missing or invalid EPC', tid };
    return { tid, epc, key: `${tid}:${epc}` };
  }

  async function inventory() {
    const result = await request('GET', 'inventory', { connectionId: state.connectionId });
    return Array.isArray(result.data) ? result.data : [];
  }

  async function clearMask(bank) {
    await request('POST', 'unmask', { connectionId: state.connectionId, bank });
    state.mask = null;
    elements.maskStatus.textContent = 'Mask cleared. EPC uses byte address 4; TID and USER use byte address 0.';
  }

  async function initializeTag(record) {
    try {
      await request('POST', 'mask', { connectionId: state.connectionId, bank: 2, startAddress: 0, data: record.tid });
      state.mask = { bank: '2', data: record.tid };
      elements.maskStatus.textContent = `Automatic TID selection · ${record.tid}`;
      await request('POST', 'write', { connectionId: state.connectionId, epcCode: ZERO_EPC });
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  }

  async function automaticLoop() {
    if (!state.auto || state.busy || !state.connectionId) return;
    state.busy = true;
    updateControls();
    try {
      const tags = await inventory();
      state.scanNumber += 1;
      elements.scanCaption.textContent = `Scan ${state.scanNumber} · ${new Date().toLocaleTimeString([], { hour12: false })}`;
      const seenThisScan = new Set();
      for (const tag of tags) {
        if (!state.auto) break;
        const record = tagRecord(tag);
        if (record.reason) {
          const skipKey = `${record.tid || 'no-tid'}:${compactHex(tag?.epc)}`;
          if (!state.skippedRecords.has(skipKey)) {
            state.skippedRecords.add(skipKey);
            log('INFO', `Skipped tag: ${record.reason}.`);
          }
          continue;
        }
        if (record.epc === ZERO_EPC || state.processedRecords.has(record.key) || seenThisScan.has(record.key)) continue;
        seenThisScan.add(record.key);
        if (await initializeTag(record)) {
          state.processedRecords.add(record.key);
          state.initializedCount += 1;
          elements.tagCount.value = String(state.initializedCount);
          log('SUCCESS', `Initialized TID ${record.tid} · EPC ${ZERO_EPC}`, '', true);
        }
      }
    } catch (error) {
      showError(error);
    } finally {
      if (state.mask && state.connectionId) {
        try { await clearMask(2); }
        catch (error) {
          showError(new Error(`Could not clear automatic TID mask: ${error.message}`));
          stopAutomatic('Automatic initialization stopped because its TID mask could not be cleared.');
        }
      }
      state.busy = false;
      updateControls();
      if (state.auto) state.timer = setTimeout(automaticLoop, 800);
    }
  }

  async function beginAutomatic(reset = false) {
    if (!state.connectionId || state.busy) return;
    clearTimeout(state.timer);
    state.timer = null;
    if (reset) {
      state.initializedCount = 0;
      state.scanNumber = 0;
      state.processedRecords.clear();
      state.skippedRecords.clear();
      elements.tagCount.value = '0';
      elements.scanCaption.textContent = 'Counter reset · scanning now.';
    }
    if (state.mask) {
      state.busy = true;
      updateControls();
      try { await clearMask(state.mask.bank); }
      catch (error) {
        showError(error);
        state.busy = false;
        updateControls();
        return;
      }
      state.busy = false;
    }
    state.auto = true;
    elements.autoButton.textContent = 'Stop initialization';
    elements.modeIndicator.classList.add('active');
    updateControls();
    log('INFO', reset ? 'Automatic initialization restarted.' : 'Automatic initialization started.');
    automaticLoop();
  }

  async function runManual(action) {
    if (!state.connectionId || state.busy || state.auto) return;
    state.busy = true;
    updateControls();
    try { await action(); }
    catch (error) { showError(error); }
    finally {
      state.busy = false;
      updateControls();
    }
  }

  function renderTags(tags) {
    if (!tags.length) {
      elements.tagRows.innerHTML = '<tr class="empty-row"><td colspan="7">No tags returned by this inventory scan.</td></tr>';
      return;
    }
    const cols = ['epc', 'tid', 'ant', 'rssi', 'pc', 'user', 'sensor'];
    elements.tagRows.innerHTML = tags.map((tag) => `<tr>${cols.map((key) => `<td>${escapeHtml(tag?.[key] ?? '')}</td>`).join('')}</tr>`).join('');
  }

  elements.connectionForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!elements.connectionForm.reportValidity()) return;
    setConnected(false, true);
    try {
      const result = await request('GET', 'connect', { ip: elements.readerIp.value.trim(), port: elements.readerPort.value });
      state.connectionId = result?.data?.connection_id || '';
      if (!state.connectionId) throw new Error('The API response did not include data.connection_id.');
      setConnected(true);
      log('INFO', `Connected to ${result?.data?.device_address || `${elements.readerIp.value}:${elements.readerPort.value}`}`);
    } catch (error) { state.connectionId = ''; setConnected(false); showError(error); }
  });

  elements.powerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!elements.powerForm.reportValidity()) return;
    const power = Number(elements.readerPower.value);
    if (!Number.isInteger(power) || power < 0 || power > 30) {
      showError(new Error('RF power must be a whole number from 0 to 30.'));
      return;
    }
    const save = elements.persistPower.checked;
    elements.powerStatus.textContent = 'Applying RF power setting…';
    await runManual(async () => {
      try {
        const result = await request('POST', 'power', { connectionId: state.connectionId, power, save });
        elements.powerStatus.textContent = result?.data?.message || `Reader power set to ${result?.data?.power ?? power}${save ? ' and saved' : ''}.`;
      } catch (error) {
        elements.powerStatus.textContent = `Could not update RF power: ${error.message}`;
        throw error;
      }
    });
  });

  elements.disconnectButton.addEventListener('click', async () => {
    stopAutomatic('Automatic initialization stopped for disconnect.');
    try {
      await request('GET', 'disconnect', { connectionId: state.connectionId });
      state.connectionId = '';
      state.mask = null;
      elements.maskStatus.textContent = 'No mask set. EPC uses byte address 4; TID and USER use byte address 0.';
      setConnected(false);
      log('INFO', 'Reader disconnected.');
    } catch (error) { showError(error); }
  });

  menuTabs.initialize();
  elements.sidebarToggle.addEventListener('click', () => {
    const hidden = document.querySelector('.app-layout').classList.toggle('sidebar-hidden');
    elements.sidebarToggle.setAttribute('aria-expanded', String(!hidden));
    elements.sidebarToggle.setAttribute('aria-label', hidden ? 'Show navigation' : 'Hide navigation');
    elements.sidebarToggle.title = hidden ? 'Show navigation' : 'Hide navigation';
  });
  elements.automaticTab.addEventListener('click', () => {
    elements.automaticTab.classList.add('active'); elements.automaticTab.setAttribute('aria-selected', 'true');
    elements.manualTab.classList.remove('active'); elements.manualTab.setAttribute('aria-selected', 'false');
    elements.automaticPanel.hidden = false; elements.automaticPanel.classList.remove('hidden');
    elements.manualPanel.hidden = true; elements.manualPanel.classList.add('hidden');
  });
  elements.manualTab.addEventListener('click', () => {
    elements.manualTab.classList.add('active'); elements.manualTab.setAttribute('aria-selected', 'true');
    elements.automaticTab.classList.remove('active'); elements.automaticTab.setAttribute('aria-selected', 'false');
    elements.manualPanel.hidden = false; elements.manualPanel.classList.remove('hidden');
    elements.automaticPanel.hidden = true; elements.automaticPanel.classList.add('hidden');
  });
  elements.autoButton.addEventListener('click', () => {
    if (state.auto) stopAutomatic();
    else beginAutomatic();
  });
  elements.restartButton.addEventListener('click', () => beginAutomatic(true));
  elements.readButton.addEventListener('click', () => runManual(async () => renderTags(await inventory())));
  elements.clearLogButton.addEventListener('click', () => activityLog.clear());

  elements.maskBank.addEventListener('change', () => { elements.maskAddress.value = elements.maskBank.value === '1' ? '4' : '0'; });
  elements.maskButton.addEventListener('click', async () => {
    const data = elements.maskData.value.replace(/\s/g, '');
    const bank = elements.maskBank.value;
    if (!data || !/^(?:[0-9a-f]{2})+$/i.test(data)) { showError(new Error('Mask data must contain one or more complete hexadecimal bytes.')); return; }
    if (!Number.isInteger(Number(elements.maskAddress.value)) || Number(elements.maskAddress.value) < 0) { showError(new Error('Start address must be a non-negative byte offset.')); return; }
    await runManual(async () => {
      const result = await request('POST', 'mask', { connectionId: state.connectionId, bank, startAddress: elements.maskAddress.value, data });
      state.mask = { bank, data: result?.data?.match_bytes || data };
      elements.maskStatus.textContent = `Mask active · ${['', 'EPC', 'TID', 'USER'][bank]} bank · ${state.mask.data}`;
    });
  });
  elements.unmaskButton.addEventListener('click', async () => {
    const bank = state.mask?.bank || elements.maskBank.value;
    await runManual(() => clearMask(bank));
  });
  elements.writeButton.addEventListener('click', async () => {
    const epc = elements.epcInput.value.replace(/\s/g, '').toUpperCase();
    if (!/^[0-9A-F]{24}$/.test(epc)) { showError(new Error('EPC must be exactly 24 hexadecimal characters (12 bytes).')); return; }
    await runManual(() => request('POST', 'write', { connectionId: state.connectionId, epcCode: epc }));
  });
  }
}

new RfidClientApp();
