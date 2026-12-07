(() => {
  const $ = (id) => document.getElementById(id);
  const elements = {
    readerIp: $('readerIp'), readerPort: $('readerPort'), connectionForm: $('connectionForm'),
    connectButton: $('connectButton'), disconnectButton: $('disconnectButton'), connectionState: $('connectionState'), connectionLabel: $('connectionLabel'), sessionId: $('sessionId'),
    automaticTab: $('automaticTab'), manualTab: $('manualTab'), automaticPanel: $('automaticPanel'), manualPanel: $('manualPanel'),
    menuTabs: $('menuTabs'), noMenuOpen: $('noMenuOpen'), sidebarToggle: $('sidebarToggle'),
    autoButton: $('autoButton'), restartButton: $('restartButton'), tagCount: $('tagCount'), scanCaption: $('scanCaption'), modeIndicator: document.querySelector('.mode-indicator'),
    clearLogButton: $('clearLogButton'), logList: $('logList'), logCount: $('logCount'), readButton: $('readButton'), writeButton: $('writeButton'), epcInput: $('epcInput'),
    maskBank: $('maskBank'), maskAddress: $('maskAddress'), maskData: $('maskData'), maskButton: $('maskButton'), unmaskButton: $('unmaskButton'), maskStatus: $('maskStatus'), tagRows: $('tagRows')
  };
  const ZERO_EPC = '000000000000000000000000';
  const menuLinks = () => [...document.querySelectorAll('.sidebar-link[data-menu-id]')];
  const initialMenuId = '';
  const state = { connectionId: '', auto: false, timer: null, busy: false, logs: [], mask: null, scanNumber: 0, initializedCount: 0, processedRecords: new Set(), skippedRecords: new Set(), openMenuIds: initialMenuId ? [initialMenuId] : [], activeMenuId: initialMenuId };
  const apiPath = '/api/uhf/';

  function updateControls(connecting = false) {
    const connected = Boolean(state.connectionId);
    elements.connectButton.disabled = connected || connecting;
    elements.disconnectButton.disabled = !connected || connecting || state.busy;
    elements.autoButton.disabled = !connected || connecting || (state.busy && !state.auto);
    elements.restartButton.disabled = !connected || connecting || state.busy;
    for (const control of [elements.readButton, elements.writeButton, elements.maskButton, elements.unmaskButton]) {
      control.disabled = !connected || connecting || state.busy || state.auto;
    }
  }

  function setConnected(connected, connecting = false) {
    elements.connectionState.dataset.state = connecting ? 'connecting' : connected ? 'connected' : 'disconnected';
    elements.connectionLabel.textContent = connecting ? 'Connecting…' : connected ? 'Connected' : 'Disconnected';
    elements.sessionId.textContent = connected ? `Session ${state.connectionId}` : 'App authentication · no active session';
    updateControls(connecting);
  }

  function log(kind, detail, duration = '', success = null) {
    const now = new Date();
    state.logs.unshift({ time: now.toLocaleTimeString([], { hour12: false }), kind, detail, duration, success });
    state.logs = state.logs.slice(0, 150);
    renderLogs();
  }

  function renderLogs() {
    elements.logCount.textContent = `${state.logs.length} ${state.logs.length === 1 ? 'entry' : 'entries'}`;
    if (!state.logs.length) {
      elements.logList.innerHTML = '<div class="log-empty">Requests and reader events will appear here.</div>';
      return;
    }
    elements.logList.innerHTML = state.logs.map((entry) => {
      const kindClass = entry.success === false ? 'error' : entry.success === true ? 'success' : '';
      return `<div class="log-entry"><span class="log-time">${entry.time}</span><span class="log-kind ${kindClass}">${escapeHtml(entry.kind)}</span><span class="log-detail" title="${escapeHtml(entry.detail)}">${escapeHtml(entry.detail)}</span><span class="log-duration">${escapeHtml(String(entry.duration))}</span></div>`;
    }).join('');
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  function menuLink(id) {
    return menuLinks().find((link) => link.dataset.menuId === id);
  }

  function renderMenuTabs() {
    elements.menuTabs.replaceChildren();
    for (const id of state.openMenuIds) {
      const link = menuLink(id);
      if (!link) continue;
      const item = document.createElement('div');
      item.className = `menu-tab${id === state.activeMenuId ? ' active' : ''}`;
      item.setAttribute('role', 'presentation');

      const select = document.createElement('button');
      select.type = 'button';
      select.className = 'menu-tab-select';
      select.setAttribute('role', 'tab');
      select.setAttribute('aria-selected', String(id === state.activeMenuId));
      select.dataset.menuTab = id;
      select.tabIndex = id === state.activeMenuId ? 0 : -1;
      select.setAttribute('aria-controls', `menuPage-${id}`);
      select.textContent = link.dataset.menuTitle || link.textContent.trim();
      item.appendChild(select);

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'menu-tab-close';
      close.dataset.menuClose = id;
      close.setAttribute('aria-label', `Close ${select.textContent}`);
      close.title = `Close ${select.textContent}`;
      close.textContent = '×';
      item.appendChild(close);
      elements.menuTabs.appendChild(item);
    }
  }

  function activateMenuTab(id) {
    const link = menuLink(id);
    const page = $(`menuPage-${id}`);
    if (!link || !page || !state.openMenuIds.includes(id)) return;
    state.activeMenuId = id;
    const title = link.dataset.menuTitle || link.textContent.trim();
    document.title = title;
    elements.noMenuOpen.hidden = true;
    page.setAttribute('aria-label', `${title} page`);
    document.querySelectorAll('[data-menu-panel]').forEach((panel) => { panel.hidden = panel !== page; });
    menuLinks().forEach((menu) => {
      const active = menu.dataset.menuId === id;
      menu.classList.toggle('active', active);
      if (active) menu.setAttribute('aria-current', 'page');
      else menu.removeAttribute('aria-current');
    });
    const tabs = [...elements.menuTabs.querySelectorAll('[data-menu-tab]')];
    tabs.forEach((tab) => {
      const active = tab.dataset.menuTab === id;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      tab.parentElement.classList.toggle('active', active);
    });
    tabs.find((tab) => tab.dataset.menuTab === id)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function openMenuTab(id) {
    const page = $(`menuPage-${id}`);
    if (!menuLink(id) || !page) return;
    if (!state.openMenuIds.includes(id)) {
      state.openMenuIds.push(id);
      renderMenuTabs();
    }
    activateMenuTab(id);
  }

  function closeMenuTab(id) {
    const index = state.openMenuIds.indexOf(id);
    if (index < 0) return;
    state.openMenuIds.splice(index, 1);
    renderMenuTabs();
    if (state.activeMenuId === id) {
      const next = state.openMenuIds[Math.max(0, index - 1)];
      if (next) activateMenuTab(next);
      else {
        state.activeMenuId = '';
        document.title = 'Client Demo';
        document.querySelectorAll('[data-menu-panel]').forEach((panel) => { panel.hidden = true; });
        elements.noMenuOpen.hidden = false;
        menuLinks().forEach((menu) => { menu.classList.remove('active'); menu.removeAttribute('aria-current'); });
      }
    }
    const activeTab = [...elements.menuTabs.querySelectorAll('[data-menu-tab]')]
      .find((tab) => tab.dataset.menuTab === state.activeMenuId);
    (activeTab || elements.sidebarToggle).focus();
  }

  async function request(method, endpoint, params = {}) {
    const url = new URL(apiPath + endpoint, window.location.origin);
    for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    const started = performance.now();
    let response;
    let body;
    try {
      response = await fetch(url, { method, headers: { Accept: 'application/json' } });
      body = await response.json();
    } catch (error) {
      const ms = Math.round(performance.now() - started);
      log(method, `${endpoint}: ${error.message || 'Network error'}`, `${ms} ms`, false);
      throw new Error(`Could not reach the client server or RFID API. Check the app server and network. ${error.message || ''}`.trim());
    }
    const ms = Math.round(performance.now() - started);
    const ok = response.ok && body && body.success !== false;
    const message = body?.error?.message || body?.message || response.statusText || 'Request failed';
    log(`${method} ${endpoint}`, `${response.status} · ${message}`, `${ms} ms`, ok);
    if (!ok) throw new Error(`${response.status}: ${message}`);
    return body;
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

  menuLinks().forEach((link) => link.addEventListener('click', (event) => {
    event.preventDefault();
    openMenuTab(link.dataset.menuId);
  }));
  elements.menuTabs.addEventListener('click', (event) => {
    const close = event.target.closest('[data-menu-close]');
    if (close) { closeMenuTab(close.dataset.menuClose); return; }
    const tab = event.target.closest('[data-menu-tab]');
    if (tab) activateMenuTab(tab.dataset.menuTab);
  });
  elements.menuTabs.addEventListener('keydown', (event) => {
    const current = event.target.closest('[data-menu-tab]');
    if (!current) return;
    const tabs = [...elements.menuTabs.querySelectorAll('[data-menu-tab]')];
    const index = tabs.indexOf(current);
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else if (event.key === 'Delete') { event.preventDefault(); closeMenuTab(current.dataset.menuTab); return; }
    else return;
    event.preventDefault();
    tabs[nextIndex].focus();
    activateMenuTab(tabs[nextIndex].dataset.menuTab);
  });
  elements.sidebarToggle.addEventListener('click', () => {
    const hidden = document.querySelector('.app-layout').classList.toggle('sidebar-hidden');
    elements.sidebarToggle.setAttribute('aria-expanded', String(!hidden));
    elements.sidebarToggle.setAttribute('aria-label', hidden ? 'Show navigation' : 'Hide navigation');
    elements.sidebarToggle.title = hidden ? 'Show navigation' : 'Hide navigation';
  });
  renderMenuTabs();
  if (initialMenuId) activateMenuTab(initialMenuId);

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
  elements.clearLogButton.addEventListener('click', () => { state.logs = []; renderLogs(); });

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
})();
