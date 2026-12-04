/* Browser-only administrator sign-in for this local prototype. */
document.addEventListener('DOMContentLoaded', async () => {
  await window.orthodentDbReady;
  document.querySelectorAll('[data-password-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.passwordToggle);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Hide' : 'Show';
      button.setAttribute('aria-label', `${show ? 'Hide' : 'Show'} password`);
      button.setAttribute('aria-pressed', String(show));
    });
  });

  const login = document.getElementById('adminLogin');
  if (!login) return;
  login.addEventListener('submit', async event => {
    event.preventDefault();
    const username = document.getElementById('adminUsername').value.trim();
    const password = document.getElementById('adminPassword').value;
    const message = document.getElementById('adminMessage');
    const admins = JSON.parse(localStorage.getItem('orthodent_admins_v1') || '[]');
    const isOwner = username === 'owner' && password === 'owner1234';
    const account = admins.find(item => item.username === username && item.password === password && item.active !== false);
    if (!isOwner && !account) {
      message.textContent = 'Invalid administrator username or password.';
      message.classList.add('error');
      return;
    }
    const now = new Date().toISOString();
    const user = { role: 'administrator', userId: isOwner ? 'owner-local' : account.id, name: isOwner ? 'Administrator' : account.name, username };
    localStorage.setItem('orthodent_session_v1', JSON.stringify({ ...user, loginAt: now }));
    const activity = JSON.parse(localStorage.getItem('orthodent_activity_v1') || '[]');
    activity.push({ id: 'e' + Date.now(), userId: user.userId, username, name: user.name, role: 'administrator', event: 'login', at: now });
    localStorage.setItem('orthodent_activity_v1', JSON.stringify(activity));
    await window.orthodentDbFlush?.();
    location.href = 'admin-dashboard.html';
  });
});
