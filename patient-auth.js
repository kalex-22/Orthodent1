document.addEventListener('DOMContentLoaded', async () => {
  await window.orthodentDbReady;
  const form = document.getElementById('patientLogin');
  if (!form) return;
  const registerForm = document.getElementById('patientRegister');
  const message = document.getElementById('loginMessage');
  const accountAction = document.getElementById('accountAction');
  document.querySelectorAll('[data-password-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.passwordToggle);
      if (!input) return;
      const showing = input.type === 'password';
      input.type = showing ? 'text' : 'password';
      button.textContent = showing ? 'Hide' : 'Show';
      button.setAttribute('aria-label', showing ? 'Hide password' : 'Show password');
      button.setAttribute('aria-pressed', String(showing));
    });
  });
  const setMode = registering => {
    form.hidden = registering;
    registerForm.hidden = !registering;
    document.getElementById('patientAuthTitle').textContent = registering ? 'Create your account' : 'Welcome back';
    document.getElementById('patientAuthDescription').textContent = registering ? 'Register to book and manage your dental appointments.' : 'Sign in to manage your dental appointments.';
    document.getElementById('showLogin').hidden = !registering;
    document.getElementById('registerDivider').hidden = registering;
    accountAction.textContent = registering ? 'Register / Create account' : 'Create patient account';
    accountAction.type = registering ? 'submit' : 'button';
    accountAction.setAttribute('form', registering ? 'patientRegister' : '');
    message.textContent = '';
    message.classList.remove('error');
  };
  accountAction.addEventListener('click', () => {
    if (accountAction.type === 'button') setMode(true);
  });
  document.getElementById('showLogin').addEventListener('click', () => setMode(false));
  registerForm.addEventListener('submit', event => {
    event.preventDefault();
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim().toLowerCase();
    const password = document.getElementById('registerPassword').value;
    const users = JSON.parse(localStorage.getItem('orthodent_users_v1') || '[]');
    if (users.some(item => item.email?.toLowerCase() === email)) {
      message.textContent = 'An account already uses this email. Please sign in.';
      message.classList.add('error');
      return;
    }
    const user = { id: 'u' + Date.now() + Math.random().toString(16).slice(2), role: 'patient', name, email, password, createdAt: new Date().toISOString() };
    users.push(user);
    localStorage.setItem('orthodent_users_v1', JSON.stringify(users));
    setMode(false);
    document.getElementById('patientEmail').value = email;
    message.textContent = 'Account created. Please sign in with your new account.';
    message.classList.remove('error');
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const email = document.getElementById('patientEmail').value.trim().toLowerCase();
    const password = document.getElementById('patientPassword').value;
    const users = JSON.parse(localStorage.getItem('orthodent_users_v1') || '[]');
    const user = users.find(item => item.email === email && item.password === password);
    if (!user) {
      message.textContent = 'Account not found or password is incorrect.';
      message.classList.add('error');
      return;
    }
    if (user.role !== 'patient') {
      message.textContent = 'This account cannot sign in to the patient portal.';
      message.classList.add('error');
      return;
    }
    const now = new Date().toISOString();
    localStorage.setItem('orthodent_session_v1', JSON.stringify({ role: 'patient', userId: user.id, name: user.name, email: user.email, loginAt: now }));
    const activity = JSON.parse(localStorage.getItem('orthodent_activity_v1') || '[]');
    activity.push({ id: 'e' + Date.now(), userId: user.id, name: user.name, email: user.email, role: 'patient', event: 'login', at: now });
    localStorage.setItem('orthodent_activity_v1', JSON.stringify(activity));
    await window.orthodentDbFlush?.();
    location.href = 'patient-dashboard.html';
  });
});
