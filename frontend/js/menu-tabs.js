export class MenuTabs {
  constructor({ tabsElement, emptyElement, sidebarToggle }) {
    this.tabsElement = tabsElement;
    this.emptyElement = emptyElement;
    this.sidebarToggle = sidebarToggle;
    this.openIds = [];
    this.activeId = '';
  }

  links() { return [...document.querySelectorAll('.sidebar-link[data-menu-id]')]; }
  link(id) { return this.links().find((item) => item.dataset.menuId === id); }

  initialize() {
    this.links().forEach((link) => link.addEventListener('click', (event) => {
      event.preventDefault();
      this.open(link.dataset.menuId);
    }));
    this.tabsElement.addEventListener('click', (event) => {
      const close = event.target.closest('[data-menu-close]');
      if (close) return this.close(close.dataset.menuClose);
      const tab = event.target.closest('[data-menu-tab]');
      if (tab) this.activate(tab.dataset.menuTab);
    });
    this.tabsElement.addEventListener('keydown', (event) => this.handleKeydown(event));
    this.render();
  }

  render() {
    this.tabsElement.replaceChildren();
    for (const id of this.openIds) {
      const link = this.link(id);
      if (!link) continue;
      const title = link.dataset.menuTitle || link.textContent.trim();
      const item = document.createElement('div');
      item.className = `menu-tab${id === this.activeId ? ' active' : ''}`;
      item.setAttribute('role', 'presentation');
      const select = document.createElement('button');
      select.type = 'button'; select.className = 'menu-tab-select'; select.setAttribute('role', 'tab');
      select.setAttribute('aria-selected', String(id === this.activeId)); select.dataset.menuTab = id;
      select.tabIndex = id === this.activeId ? 0 : -1; select.setAttribute('aria-controls', `menuPage-${id}`); select.textContent = title;
      const close = document.createElement('button');
      close.type = 'button'; close.className = 'menu-tab-close'; close.dataset.menuClose = id;
      close.setAttribute('aria-label', `Close ${title}`); close.title = `Close ${title}`; close.textContent = '×';
      item.append(select, close); this.tabsElement.appendChild(item);
    }
  }

  activate(id) {
    const link = this.link(id);
    const page = document.getElementById(`menuPage-${id}`);
    if (!link || !page || !this.openIds.includes(id)) return;
    this.activeId = id;
    const title = link.dataset.menuTitle || link.textContent.trim();
    document.title = title;
    this.emptyElement.hidden = true;
    page.setAttribute('aria-label', `${title} page`);
    document.querySelectorAll('[data-menu-panel]').forEach((panel) => { panel.hidden = panel !== page; });
    this.links().forEach((menu) => {
      const active = menu.dataset.menuId === id;
      menu.classList.toggle('active', active);
      if (active) menu.setAttribute('aria-current', 'page'); else menu.removeAttribute('aria-current');
    });
    this.tabsElement.querySelectorAll('[data-menu-tab]').forEach((tab) => {
      const active = tab.dataset.menuTab === id;
      tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1;
      tab.parentElement.classList.toggle('active', active);
    });
    this.tabsElement.querySelector(`[data-menu-tab="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  open(id) {
    if (!this.link(id) || !document.getElementById(`menuPage-${id}`)) return;
    if (!this.openIds.includes(id)) { this.openIds.push(id); this.render(); }
    this.activate(id);
  }

  close(id) {
    const index = this.openIds.indexOf(id);
    if (index < 0) return;
    this.openIds.splice(index, 1); this.render();
    if (this.activeId === id) {
      const next = this.openIds[Math.max(0, index - 1)];
      if (next) this.activate(next);
      else {
        this.activeId = ''; document.title = 'Client Demo';
        document.querySelectorAll('[data-menu-panel]').forEach((panel) => { panel.hidden = true; });
        this.emptyElement.hidden = false;
        this.links().forEach((menu) => { menu.classList.remove('active'); menu.removeAttribute('aria-current'); });
      }
    }
    const activeTab = this.tabsElement.querySelector(`[data-menu-tab="${this.activeId}"]`);
    (activeTab || this.sidebarToggle).focus();
  }

  handleKeydown(event) {
    const current = event.target.closest('[data-menu-tab]');
    if (!current) return;
    const tabs = [...this.tabsElement.querySelectorAll('[data-menu-tab]')];
    const index = tabs.indexOf(current);
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else if (event.key === 'Delete') { event.preventDefault(); return this.close(current.dataset.menuTab); }
    else return;
    event.preventDefault(); tabs[next].focus(); this.activate(tabs[next].dataset.menuTab);
  }
}
