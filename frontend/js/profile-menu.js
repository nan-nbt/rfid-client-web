const PROFILE_FIELDS = [
  ['PCCUID', 'pccuid'],
  ['Username', 'uid'],
  ['Fullname', 'name'],
  ['Email', 'email'],
  ['Employee Type', 'employeetype']
];

export class ProfileMenu {
  constructor(elements) {
    this.elements = elements;
    this.profilePromise = this.loadProfile();
  }

  initialize() {
    const { userMenuButton, userMenuPanel, openProfileButton, profileDialog, profileCloseButton } = this.elements;

    userMenuButton.addEventListener('click', () => {
      const open = userMenuPanel.hidden;
      userMenuPanel.hidden = !open;
      userMenuButton.setAttribute('aria-expanded', String(open));
    });

    openProfileButton.addEventListener('click', async () => {
      this.closeMenu();
      this.render(await this.profilePromise);
      profileDialog.showModal();
    });

    profileCloseButton.addEventListener('click', () => profileDialog.close());
    profileDialog.addEventListener('click', (event) => {
      if (event.target === profileDialog) profileDialog.close();
    });
    document.addEventListener('click', (event) => {
      if (!event.target.closest('.user-menu')) this.closeMenu();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !userMenuPanel.hidden) this.closeMenu(true);
    });
  }

  async loadProfile() {
    try {
      const response = await fetch('/auth/me', { headers: { Accept: 'application/json' } });
      if (!response.ok) return null;

      const result = await response.json();
      if (result?.user?.name) this.elements.authenticatedUser.textContent = result.user.name;
      return result?.profile && typeof result.profile === 'object' ? result.profile : null;
    } catch {
      return null;
    }
  }

  closeMenu(returnFocus = false) {
    this.elements.userMenuPanel.hidden = true;
    this.elements.userMenuButton.setAttribute('aria-expanded', 'false');
    if (returnFocus) this.elements.userMenuButton.focus();
  }

  render(profile) {
    const details = this.elements.profileDetails;
    details.replaceChildren();
    const claims = new Map(Object.entries(profile && typeof profile === 'object' ? profile : {})
      .map(([key, value]) => [key.toLowerCase().replace(/[\s_-]/g, ''), value]));

    for (const [labelText, key] of PROFILE_FIELDS) {
      const row = document.createElement('div');
      row.className = 'profile-item';

      const label = document.createElement('div');
      label.className = 'profile-label';
      label.textContent = labelText;

      const valueElement = document.createElement('div');
      valueElement.className = 'profile-value';
      const value = claims.get(key);
      valueElement.textContent = this.formatValue(value);
      valueElement.title = valueElement.textContent;

      row.append(label, valueElement);
      details.appendChild(row);
    }
  }

  formatValue(value) {
    if (value === undefined || value === null || value === '') return 'Not provided by IAM';
    return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  }
}
