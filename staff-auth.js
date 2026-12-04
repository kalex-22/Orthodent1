document.addEventListener('DOMContentLoaded', async () => {
  await window.orthodentDbReady;
  const form = document.getElementById('adminLogin');
  if (!form) return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const username = document.getElementById('adminUsername').value.trim();
    const password = document.getElementById('adminPassword').value;
    const message = document.getElementById('adminMessage');
    const staff = JSON.parse(localStorage.getItem('orthodent_staff_v1') || '[]');
    const account = staff.find(item => item.username === username && item.password === password && item.active !== false);
    if (!account) {
      message.textContent = 'Invalid staff username or password, or account is inactive.';
      message.classList.add('error');
      return;
    }
    const now = new Date().toISOString();
    localStorage.setItem('orthodent_session_v1', JSON.stringify({ role: 'staff', userId: account.id, name: account.name, username, loginAt: now }));
    const activity = JSON.parse(localStorage.getItem('orthodent_activity_v1') || '[]');
    activity.push({ id: 'e' + Date.now(), userId: account.id, username, name: account.name, role: 'staff', event: 'login', at: now });
    localStorage.setItem('orthodent_activity_v1', JSON.stringify(activity));
    await window.orthodentDbFlush?.();
    location.href = 'staff-dashboard.html';
  });
});
