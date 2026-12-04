document.addEventListener('DOMContentLoaded', async () => {
  await window.orthodentDbReady;
  const form = document.getElementById('staffPatientForm');
  if (!form) return;
  const usersKey = 'orthodent_users_v1';
  const readUsers = () => JSON.parse(localStorage.getItem(usersKey) || '[]');
  const escText = value => String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const render = () => {
    const patients = readUsers().filter(user => user.role === 'patient');
    document.getElementById('staffPatientRows').innerHTML = patients.length ? patients.map(user => `<tr><td>${escText(user.name)}</td><td>${escText(user.email)}</td><td>${user.createdAt ? new Date(user.createdAt).toLocaleString() : '—'}</td><td>Active</td></tr>`).join('') : '<tr><td colspan="4" class="empty-cell">No patient accounts yet.</td></tr>';
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = document.getElementById('staffPatientName').value.trim();
    const email = document.getElementById('staffPatientEmail').value.trim().toLowerCase();
    const password = document.getElementById('staffPatientPassword').value;
    const users = readUsers();
    const message = document.getElementById('staffPatientMessage');
    if (users.some(user => user.email === email)) {
      message.textContent = 'An account already uses this email.';
      message.classList.add('error');
      return;
    }
    users.push({ id: 'u' + Date.now() + Math.random().toString(16).slice(2), role: 'patient', name, email, password, createdBy: JSON.parse(localStorage.getItem('orthodent_session_v1') || '{}').userId, createdAt: new Date().toISOString() });
    localStorage.setItem(usersKey, JSON.stringify(users));
    form.reset();
    message.classList.remove('error');
    message.textContent = 'Patient account created and ready to use.';
    render();
  });
  window.addEventListener('storage', event => { if (event.key === usersKey) render(); });
  render();
});
