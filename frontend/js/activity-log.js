export class ActivityLog {
  constructor(listElement, countElement, limit = 150) {
    this.listElement = listElement;
    this.countElement = countElement;
    this.limit = limit;
    this.entries = [];
  }

  add(kind, detail, duration = '', success = null) {
    this.entries.unshift({
      time: new Date().toLocaleTimeString([], { hour12: false }), kind, detail, duration, success
    });
    this.entries = this.entries.slice(0, this.limit);
    this.render();
  }

  clear() { this.entries = []; this.render(); }

  render() {
    this.countElement.textContent = `${this.entries.length} ${this.entries.length === 1 ? 'entry' : 'entries'}`;
    if (!this.entries.length) {
      this.listElement.innerHTML = '<div class="log-empty">Requests and reader events will appear here.</div>';
      return;
    }
    this.listElement.innerHTML = this.entries.map((entry) => {
      const kindClass = entry.success === false ? 'error' : entry.success === true ? 'success' : '';
      return `<div class="log-entry"><span class="log-time">${this.escape(entry.time)}</span><span class="log-kind ${kindClass}">${this.escape(entry.kind)}</span><span class="log-detail" title="${this.escape(entry.detail)}">${this.escape(entry.detail)}</span><span class="log-duration">${this.escape(String(entry.duration))}</span></div>`;
    }).join('');
  }

  escape(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
}
