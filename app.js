/* Clinic dashboard UI. Records are stored in this browser's localStorage. */

const K = {
  users: 'orthodent_users_v1',
  appointments: 'orthodent_appointments_v1',
  closures: 'orthodent_closures_v1',
  chatMessages: 'orthodent_chat_messages_v1',
  session: 'orthodent_session_v1'
};

// Replace these with the IDs from your EmailJS account before sending messages.
const EMAILJS_CONFIG = {
  publicKey: 'L1vN23dqssNbjgGrj',
  serviceId: 'service_yhgb45a',
  templateId: 'template_0d72tuz'
};

const PH_HOLIDAYS = {
  '2026-01-01': ['New Year’s Day', 'Regular holiday'],
  '2026-02-17': ['Chinese New Year', 'Special non-working day'],
  '2026-02-25': ['EDSA People Power Revolution Anniversary', 'Special working day'],
  '2026-03-20': ['Eid’l Fitr', 'Regular holiday'],
  '2026-04-02': ['Maundy Thursday', 'Regular holiday'],
  '2026-04-03': ['Good Friday', 'Regular holiday'],
  '2026-04-04': ['Black Saturday', 'Special non-working day'],
  '2026-04-09': ['Araw ng Kagitingan', 'Regular holiday'],
  '2026-05-01': ['Labor Day', 'Regular holiday'],
  '2026-05-27': ['Eid’l Adha', 'Regular holiday'],
  '2026-06-12': ['Independence Day', 'Regular holiday'],
  '2026-08-21': ['Ninoy Aquino Day', 'Special non-working day'],
  '2026-08-31': ['National Heroes Day', 'Regular holiday'],
  '2026-11-01': ['All Saints’ Day', 'Special non-working day'],
  '2026-11-02': ['All Souls’ Day', 'Special non-working day'],
  '2026-11-30': ['Bonifacio Day', 'Regular holiday'],
  '2026-12-08': ['Feast of the Immaculate Conception of Mary', 'Special non-working day'],
  '2026-12-24': ['Christmas Eve', 'Special non-working day'],
  '2026-12-25': ['Christmas Day', 'Regular holiday'],
  '2026-12-30': ['Rizal Day', 'Regular holiday'],
  '2026-12-31': ['Last Day of the Year', 'Special non-working day'],
  '2027-01-01': ['New Year’s Day', 'Regular holiday'],
  '2027-02-06': ['Chinese New Year', 'Special non-working day'],
  '2027-02-25': ['EDSA People Power Revolution Anniversary', 'Special working day'],
  '2027-03-25': ['Maundy Thursday', 'Regular holiday'],
  '2027-03-26': ['Good Friday', 'Regular holiday'],
  '2027-03-27': ['Black Saturday', 'Special non-working day'],
  '2027-04-09': ['Araw ng Kagitingan', 'Regular holiday'],
  '2027-05-01': ['Labor Day', 'Regular holiday'],
  '2027-06-12': ['Independence Day', 'Regular holiday'],
  '2027-08-21': ['Ninoy Aquino Day', 'Special non-working day'],
  '2027-08-30': ['National Heroes Day', 'Regular holiday'],
  '2027-11-01': ['All Saints’ Day', 'Special non-working day'],
  '2027-11-02': ['All Souls’ Day', 'Special non-working day'],
  '2027-11-30': ['Bonifacio Day', 'Regular holiday'],
  '2027-12-08': ['Feast of the Immaculate Conception of Mary', 'Special non-working day'],
  '2027-12-24': ['Christmas Eve', 'Special non-working day'],
  '2027-12-25': ['Christmas Day', 'Regular holiday'],
  '2027-12-30': ['Rizal Day', 'Regular holiday'],
  '2027-12-31': ['Last Day of the Year', 'Special non-working day']
};

const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const read = (k, d = []) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};

const write = async (k, v) => {
  localStorage.setItem(k, JSON.stringify(v));
  if (typeof window.orthodentDbFlush === 'function') {
    const saved = await window.orthodentDbFlush();
    return saved === true;
  }
  return true;
};

const compressPaymentProof = async file => {
  const maxStoredBytes = 180 * 1024;
  let image;
  if (typeof createImageBitmap === 'function') {
    try { image = await createImageBitmap(file); } catch { /* Try the browser image decoder below. */ }
  }
  if (!image) {
    const objectUrl = URL.createObjectURL(file);
    try {
      image = await new Promise((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve({ width: element.naturalWidth, height: element.naturalHeight, draw: (ctx, w, h) => ctx.drawImage(element, 0, 0, w, h) });
        element.onerror = () => reject(new Error('This image format cannot be read by the browser.'));
        element.src = objectUrl;
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  try {
    let scale = Math.min(1, 1280 / Math.max(image.width, image.height));
    for (let resize = 0; resize < 7; resize += 1) {
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image compression is not available in this browser.');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      if (typeof image.draw === 'function') image.draw(context, width, height);
      else context.drawImage(image, 0, 0, width, height);

      for (let quality = 0.82; quality >= 0.5; quality -= 0.08) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (blob && blob.size <= maxStoredBytes) {
          return await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error || new Error('Could not read the compressed image.'));
            reader.readAsDataURL(blob);
          });
        }
      }
      scale *= 0.82;
    }
    throw new Error('The receipt image could not be reduced enough. Choose a smaller or clearer screenshot.');
  } finally {
    image.close?.();
  }
};

const esc = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

const appts = () => read(K.appointments, []);
const users = () => read(K.users, []);
const session = () => read(K.session, null);
const DAILY_APPOINTMENT_LIMIT = 10;
const countsTowardDailyLimit = item => ['Pending', 'Approved', 'Completed'].includes(item.status);
const dailyAppointmentCount = (date, items = appts(), excludedId = '') =>
  items.filter(item => item.id !== excludedId && item.date === date && countsTowardDailyLimit(item)).length;
const CLINIC_OPEN_MINUTES = 8 * 60;
const CLINIC_CLOSE_MINUTES = 19 * 60;
const PROCEDURE_DURATIONS = {
  'Dental check-up': 30,
  'Tooth extraction': 60,
  'Dental cleaning': 40,
  'Braces': 60,
  'Orthodontic consultation': 60,
  'Braces adjustment': 60,
  'Teeth whitening': 50
};
const BRACE_OPTIONS = [
  { name: 'Traditional Metal Braces', description: 'Durable stainless-steel brackets with customizable elastic bands.', priceMin: 25000, priceMax: 60000 },
  { name: 'Ceramic (Clear) Braces', description: 'Tooth-colored or clear brackets for a less noticeable look.', priceMin: 45000, priceMax: 80000 },
  { name: 'Self-Ligating Braces', description: 'Brackets use a built-in clip to hold the wire instead of elastic ties.', priceMin: 60000, priceMax: 180000 },
  { name: 'Lingual Braces', description: 'Brackets are placed on the tongue side of the teeth.', priceMin: 80000, priceMax: 200000 },
  { name: 'Clear Aligners', description: 'Removable transparent trays changed throughout treatment.', priceMin: 120000, priceMax: 275000 },
  { name: 'Sapphire Braces', description: 'Clear sapphire brackets for a discreet fixed-brace option.', priceMin: 75000, priceMax: 120000 }
].map(option => ({
  ...option,
  downPaymentMin: Math.round(option.priceMin * .4),
  downPaymentMax: Math.round(option.priceMax * .5)
}));
const PROCEDURE_PAYMENT_ESTIMATES = {
  'Dental check-up': 700,
  'Tooth extraction': 3000,
  'Dental cleaning': 1500,
  'Orthodontic consultation': 700,
  'Teeth whitening': 15000
};
const PROCEDURE_FEE_RANGES = {
  'Dental check-up': { min: 300, max: 700 },
  'Tooth extraction': { min: 500, max: 3000 },
  'Dental cleaning': { min: 800, max: 1500 },
  'Orthodontic consultation': { min: 300, max: 700 },
  'Teeth whitening': { min: 6000, max: 15000 }
};
const pesoRange = (min, max) => `₱${min.toLocaleString('en-PH')} - ₱${max.toLocaleString('en-PH')}`;
const procedureDuration = name => PROCEDURE_DURATIONS[name] || 30;
const parseAppointmentTime = value => {
  let match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  let minutes = Number(match[2]);
  if (minutes > 59) return null;
  if (match[3]) {
    if (hours < 1 || hours > 12) return null;
    hours = hours % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0);
  }
  if (hours > 23) return null;
  return hours * 60 + minutes;
};
const formatAppointmentTime = totalMinutes => {
  let hours24 = Math.floor(totalMinutes / 60);
  let minutes = totalMinutes % 60;
  let suffix = hours24 < 12 ? 'AM' : 'PM';
  let hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${suffix}`;
};
const appointmentTimeConflicts = (date, time, duration, items = appts(), excludedId = '') => {
  let start = parseAppointmentTime(time);
  if (start === null) return false;
  let end = start + duration;
  return items.some(item => {
    if (item.id === excludedId || item.date !== date || !countsTowardDailyLimit(item)) return false;
    let existingStart = parseAppointmentTime(item.time);
    if (existingStart === null) return false;
    let existingEnd = existingStart + procedureDuration(item.procedure);
    return start < existingEnd && end > existingStart;
  });
};

const msg = (id, text, error = false) => {
  let e = document.getElementById(id);
  if (e) {
    e.textContent = text;
    e.classList.toggle('error', error);
  }
};

const showBookingPopup = ({ type, title, message = '', receipt = '' }) => {
  let modal = document.getElementById('paymentValidationModal');
  if (!modal) return;
  let bookingDialog = document.getElementById('bookingDialog');
  if (type === 'receipt') {
    modal.classList.add('receipt-modal-global');
    document.body.append(modal);
  } else if (bookingDialog) {
    modal.classList.remove('receipt-modal-global');
    bookingDialog.append(modal);
    if (!bookingDialog.open) bookingDialog.showModal();
    bookingDialog.classList.add('has-payment-popup');
  }
  modal.dataset.kind = type;
  modal.dataset.successAction = '';
  modal.querySelector('#paymentValidationTitle').textContent = title;
  if (type === 'receipt') modal.querySelector('.payment-validation-icon').textContent = '✓';
  modal.querySelector('.payment-validation-icon').textContent = type === 'success' ? '✓' : '!';
  modal.querySelector('[data-payment-error-close]').textContent = type === 'success' ? 'Cancel' : type === 'receipt' ? 'Close' : 'Review amount';
  modal.querySelector('.payment-validation-icon').textContent = type === 'error' ? '!' : String.fromCharCode(10003);
  modal.querySelector('[data-payment-go-appointments]').hidden = type !== 'success';
  modal.querySelector('[data-receipt-print]').hidden = type === 'error';
  modal.querySelector('[data-payment-error-message]').hidden = type !== 'error';
  modal.querySelector('[data-patient-receipt-summary]').hidden = type === 'error';
  modal.querySelector('[data-payment-error-message]').textContent = message;
  modal.querySelector('[data-patient-receipt-summary]').innerHTML = receipt;
  modal.hidden = false;
  if (type === 'receipt') modal.querySelector('[data-payment-error-close]')?.focus();
  else (modal.querySelector('[data-payment-go-appointments]') || modal.querySelector('[data-payment-error-close]'))?.focus();
};
const showPaymentErrorPopup = message => showBookingPopup({ type: 'error', title: 'Check your payment amount', message });
const patientReceiptMarkup = appointment => {
  let paymentOption = appointment.bracesPaymentOption || appointment.procedurePaymentOption || 'Not specified';
  let rows = [
    ['Booking reference', appointment.id],
    ['Patient', appointment.patientName || 'Patient'],
    ['Procedure', `${appointment.procedure || 'Dental appointment'}${appointment.bracesType ? ` · ${appointment.bracesType}` : ''}`],
    ['Appointment date', dateText(appointment.date)],
    ['Appointment time', appointment.time || 'Not specified'],
    ['Payment option', paymentOption],
    ['Payment method', appointment.method || 'Not specified'],
    ['Amount submitted', money(appointment.amount)],
    ['Payment proof', appointment.paymentProof ? 'Uploaded' : appointment.method === 'GCash (Online)' ? 'Not uploaded' : 'Not required'],
    ['Request status', appointment.status || 'Pending'],
    ['Payment status', appointment.paymentStatus || 'Unpaid']
  ];
  return `<dl>${rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
};
const showBookingSuccessPopup = appointment => showBookingPopup({ type: 'success', title: 'Patient receipt', receipt: patientReceiptMarkup(appointment) });
const showPatientAppointmentReceipt = appointment => showBookingPopup({ type: 'receipt', title: 'Patient receipt', receipt: patientReceiptMarkup(appointment) });

const sclass = s => 'status-' + String(s).toLowerCase();

const pclass = s =>
  s === 'Completed'
    ? 'payment-completed'
    : s === 'Partial'
      ? 'payment-partial'
    : s === 'Verified'
      ? 'payment-verified'
      : s === 'Pending verification'
        ? 'payment-pending'
        : 'payment-unpaid';

const paymentIsComplete = status => ['Verified', 'Completed', 'Partial'].includes(status);
const patientSubmittedAmountFor = appointment => Number(appointment.patientSubmittedAmount ?? appointment.amount ?? 0);
const procedurePaymentTotalFor = appointment => Number(
  appointment.procedurePaymentTotal ||
  (appointment.procedurePaymentOption === 'Full payment' && ['Verified', 'Completed'].includes(appointment.paymentStatus)
    ? patientSubmittedAmountFor(appointment)
    : PROCEDURE_PAYMENT_ESTIMATES[appointment.procedure] || 0)
);
const procedurePaidToDateFor = appointment => Number(
  appointment.procedurePaidToDate ?? (paymentIsComplete(appointment.paymentStatus) ? patientSubmittedAmountFor(appointment) : 0)
);

function requestStaffPaymentAmount(title, message, initialValue = '', fieldLabel = 'Amount received (PHP)') {
  let dialog = document.getElementById('staffPaymentEntryDialog');
  if (!dialog) return Promise.resolve(null);
  let form = dialog.querySelector('[data-payment-entry-form]');
  let input = dialog.querySelector('[data-payment-entry-amount]');
  dialog.querySelector('[data-payment-entry-title]').textContent = title;
  dialog.querySelector('[data-payment-entry-message]').textContent = message;
  dialog.querySelector('[data-payment-entry-label]').textContent = fieldLabel;
  input.value = initialValue;

  return new Promise(resolve => {
    let finished = false;
    const finish = value => {
      if (finished) return;
      finished = true;
      dialog.close();
      form.onsubmit = null;
      dialog.oncancel = null;
      resolve(value);
    };
    form.onsubmit = event => {
      event.preventDefault();
      if (!input.reportValidity()) return;
      finish(input.value);
    };
    dialog.querySelector('[data-payment-entry-cancel]').onclick = () => finish(null);
    dialog.oncancel = event => {
      event.preventDefault();
      finish(null);
    };
    dialog.showModal();
    requestAnimationFrame(() => input.focus());
  });
}

function showStaffPaymentNotice(message, title = 'Check payment amount') {
  const dialog = document.getElementById('staffPaymentNoticeDialog');
  if (!dialog) return;
  dialog.querySelector('#staffPaymentNoticeTitle').textContent = title;
  dialog.querySelector('#staffPaymentNoticeMessage').textContent = message;
  const closeButton = dialog.querySelector('#staffPaymentNoticeClose');
  closeButton.onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  }, { once: true });
  if (!dialog.open) dialog.showModal();
  requestAnimationFrame(() => closeButton.focus());
}

const dateText = d =>
  d
    ? new Date(d + 'T00:00:00').toLocaleDateString(
        undefined,
        { month: 'short', day: 'numeric', year: 'numeric' }
      )
    : '—';

function guard(role) {
  let s = session();

  if (!s || s.role !== role) {
    location.href =
      role === 'admin' || role === 'staff' ? 'staff-login.html' : 'index.html';
    return null;
  }

  return s;
}

document.addEventListener('DOMContentLoaded', async () => {
  initLogoutButtons();
  initTheme();
  await window.orthodentDbReady;

  const isPatientDashboard = Boolean(document.getElementById('bookingForm'));
  const isAdminDashboard = Boolean(document.getElementById('adminAppointments'));
  if (document.getElementById('bookingForm')) {
    initPatient();
    initPatientNavigation();
  }
  if (document.getElementById('adminAppointments')) {
    initAdmin();
    initAdminNavigation();
  }

});

function initLogoutButtons() {
  document.querySelectorAll('[data-logout]').forEach(button => {
    if (button.dataset.logoutInitialized) return;
    button.dataset.logoutInitialized = 'true';
    button.addEventListener('click', async event => {
      event.preventDefault();
      await window.orthodentDbReady;
      const current = session();
      const loginPage = current?.role === 'administrator'
        ? 'admin-login.html'
        : current?.role === 'staff'
          ? 'staff-login.html'
          : 'index.html';

      // Audit logging is best effort; it must never prevent sign out.
      try {
        if (current && ['staff', 'administrator', 'patient'].includes(current.role)) {
          const now = new Date().toISOString();
          const activity = read('orthodent_activity_v1', []);
          activity.push({
            id: 'e' + Date.now(),
            userId: current.userId,
            username: current.username || current.email || '',
            email: current.email || '',
            name: current.name,
            role: current.role,
            event: 'logout',
            at: now,
            durationMs: Math.max(0, Date.now() - new Date(current.loginAt || now).getTime())
          });
          localStorage.setItem('orthodent_activity_v1', JSON.stringify(activity));
        }
      } catch (error) {
        console.warn('Could not record logout activity:', error);
      } finally {
        try {
          localStorage.removeItem(K.session);
        } finally {
          await window.orthodentDbFlush?.();
          location.replace(loginPage);
        }
      }
    });
  });
}

function initAdminNavigation() {
  let links = [...document.querySelectorAll('.admin-dashboard .sidebar a.nav-item[href^="#"]')];
  let sections = [...new Set([
    document.getElementById('overview'),
    ...links.map(link => document.getElementById(link.hash.slice(1)))
  ])].filter(Boolean);
  let paymentsEarnings = document.querySelector('.payments-earnings-row');
  let heading = document.querySelector('.admin-dashboard .dash-top h1');
  let eyebrow = document.querySelector('.admin-dashboard .dash-top .eyebrow');
  let pageTitles = {
    overview: ['Clinic dashboard', 'STAFF CONSOLE / OVERVIEW'],
    'patient-accounts': ['Patient accounts', 'STAFF / PATIENT ACCESS'],
    'manage-appointments': ['Appointment requests', 'STAFF CONSOLE / APPOINTMENTS'],
    schedule: ['Appointment schedule', 'STAFF CONSOLE / SCHEDULE'],
    payments: ['Payment records', 'STAFF CONSOLE / PAYMENTS'],
    analytics: ['Clinic activity', 'STAFF CONSOLE / ANALYTICS']
  };

  function showSection(id) {
    if (!sections.some(section => section.id === id)) id = 'manage-appointments';

    if (paymentsEarnings) paymentsEarnings.hidden = id !== 'payments';

    sections.forEach(section => {
      section.hidden = section.id !== id;
    });

    links.forEach(link => {
      let active = link.hash === `#${id}`;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    let [title, label] = pageTitles[id];
    heading.textContent = title;
    eyebrow.textContent = label;
  }

  links.forEach(link => {
    link.onclick = event => {
      event.preventDefault();
      history.pushState(null, '', link.hash);
      showSection(link.hash.slice(1));
    };
  });

  window.addEventListener('popstate', () => showSection(location.hash.slice(1)));
  showSection(location.hash.slice(1) || 'manage-appointments');
}

function initTheme() {
  let savedTheme = localStorage.getItem('clinic_theme') || 'light';
  let themeButtons = document.querySelectorAll('[data-theme-toggle]');

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeButtons.forEach(button => {
      let dark = theme === 'dark';
      if (!button.querySelector('.theme-icon')) button.textContent = dark ? 'Light mode' : 'Dark mode';
      button.setAttribute('aria-pressed', String(dark));
      button.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} mode`);
      button.title = `Switch to ${dark ? 'light' : 'dark'} mode`;
    });
  }

  applyTheme(savedTheme);

  themeButtons.forEach(button => {
    button.onclick = () => {
      let nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('clinic_theme', nextTheme);
      applyTheme(nextTheme);
    };
  });
}

function initPatientNavigation() {
  let links = [...document.querySelectorAll('.dashboard-page .sidebar a.nav-item[href^="#"]')];
  let pages = ['overview', 'appointments', 'payments']
    .map(id => document.getElementById(id)).filter(Boolean);
  let heading = document.getElementById('patientGreeting');
  let eyebrow = document.getElementById('patientPageEyebrow');
  let description = document.getElementById('patientPageDescription');
  let greeting = heading.textContent;
  let titles = {
    overview: [greeting, 'PATIENT PORTAL / OVERVIEW', 'Here is your dental care at a glance.'],
    appointments: ['My appointments', 'PATIENT PORTAL / APPOINTMENTS', 'Review your appointment requests and clinic updates.'],
    payments: ['Payment information', 'PATIENT PORTAL / PAYMENTS', 'Review payment guidance for your appointment requests.']
  };

  function showPage(id) {
    if (!titles[id]) id = 'overview';
    pages.forEach(page => { page.hidden = page.id !== id; });
    links.forEach(link => {
      let active = link.hash === `#${id}`;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    let [title, label, copy] = titles[id];
    heading.textContent = title;
    eyebrow.textContent = label;
    description.textContent = copy;
    window.scrollTo(0, 0);
  }

  links.forEach(link => {
    link.onclick = event => {
      event.preventDefault();
      if (link.hash === '#book') {
        history.pushState(null, '', link.hash);
        showPage('overview');
        openPatientBooking();
        return;
      }
      history.pushState(null, '', link.hash);
      showPage(link.hash.slice(1));
    };
  });
  let syncPage = () => {
    let id = location.hash.slice(1) || 'overview';
    if (id === 'book') {
      showPage('overview');
      openPatientBooking();
    } else {
      let dialog = document.getElementById('bookingDialog');
      if (dialog?.open) dialog.close();
      showPage(id);
    }
  };
  window.addEventListener('popstate', syncPage);
  window.addEventListener('hashchange', syncPage);
  syncPage();
}

function initPatient() {
  let s = guard('patient');
  if (!s) return;

  let u = users().find(x => x.id === s.userId);

  if (!u) {
    localStorage.removeItem(K.session);
    location.href = 'index.html';
    return;
  }

  document.getElementById('patientGreeting').textContent =
    'Good day, ' + u.name.split(' ')[0] + '.';

  document.getElementById('patientNameTop').textContent = u.name;

  document.getElementById('patientAvatar').textContent =
    u.name.charAt(0).toUpperCase();

  initBookingDialog();

  document.querySelectorAll('[data-service]').forEach(card => {
    card.onclick = event => {
      event.preventDefault();
      openPatientBooking(card.dataset.service, 'selected');
    };
  });
  document.querySelectorAll('[data-braces-entry]').forEach(card => {
    card.addEventListener('click', event => {
      event.preventDefault();
      openPatientBooking('', 'braces');
    });
  });

  let date = document.getElementById('appointmentDate');
  let calendar = document.getElementById('holidayCalendar');
  let calendarToggle = document.getElementById('holidayCalendarToggle');
  let procedureInput = document.getElementById('procedure');
  let appointmentTimeInput = document.getElementById('appointmentTime');
  let durationNote = document.getElementById('appointmentDurationNote');
  let braceTypeInput = document.getElementById('braceType');
  let braceTypeChoice = document.getElementById('braceTypeChoice');
  let braceTypeField = document.getElementById('braceTypeField');
  let bracePlanDetails = document.getElementById('bracePlanDetails');
  let braceAdjustmentDayInput = document.getElementById('braceAdjustmentDay');
  let bracePaymentReceipt = document.getElementById('bracePaymentReceipt');
  let bracePaymentOption = document.getElementById('bracePaymentOption');
  let bracePaymentOptionField = document.getElementById('bracePaymentOptionField');
  let procedurePaymentReceipt = document.getElementById('procedurePaymentReceipt');
  let procedurePaymentOption = document.getElementById('procedurePaymentOption');
  let paymentAmountInput = document.getElementById('paymentAmount');
  let paymentValidationModal = document.getElementById('paymentValidationModal');
  const closePaymentValidationModal = () => {
    let popupKind = paymentValidationModal.dataset.kind;
    let goToAppointments = paymentValidationModal.dataset.successAction === 'appointments';
    paymentValidationModal.dataset.successAction = '';
    paymentValidationModal.hidden = true;
    paymentValidationModal.querySelector('[data-payment-error-message]').textContent = '';
    msg('bookingMessage', '');
    let bookingDialog = document.getElementById('bookingDialog');
    if (popupKind === 'receipt') {
      paymentValidationModal.classList.remove('receipt-modal-global');
      if (bookingDialog) bookingDialog.append(paymentValidationModal);
      return;
    }
    bookingDialog?.classList.remove('has-payment-popup');
    if (popupKind === 'success') {
      if (bookingDialog?.open) bookingDialog.close();
      if (goToAppointments) document.querySelector('.sidebar a.nav-item[href="#appointments"]')?.click();
      return;
    }
    if (bookingDialog && !bookingDialog.open) bookingDialog.showModal();
    requestAnimationFrame(() => {
      paymentAmountInput.scrollIntoView({ block: 'center', behavior: 'smooth' });
      paymentAmountInput.focus({ preventScroll: true });
    });
  };
  paymentValidationModal.querySelectorAll('[data-payment-error-close]').forEach(button => {
    button.addEventListener('click', closePaymentValidationModal);
  });
  paymentValidationModal.querySelector('[data-payment-go-appointments]').addEventListener('click', () => {
    paymentValidationModal.dataset.successAction = 'appointments';
    closePaymentValidationModal();
  });
  paymentValidationModal.querySelector('[data-receipt-print]').addEventListener('click', () => {
    const receiptSummary = paymentValidationModal.querySelector('[data-patient-receipt-summary]');
    const printWindow = window.open('', '_blank', 'width=800,height=900');
    const receiptReference = receiptSummary.querySelector('dl > div:first-child dd')?.textContent.trim() || 'appointment';
    const printableDocument = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Patient receipt</title><style>
      *{box-sizing:border-box}body{margin:0;padding:36px;background:#f3f7f8;color:#18364a;font:14px/1.5 Arial,sans-serif}.receipt{width:min(100%,640px);margin:0 auto;padding:30px;border:1px solid #d8e4e7;border-radius:14px;background:#fff}.clinic{text-align:center;color:#147f78;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}.receipt h1{margin:8px 0 22px;text-align:center;font-size:24px}.receipt dl{margin:0;border:1px solid #d9e6e8;border-radius:8px;overflow:hidden}.receipt dl>div{display:grid;grid-template-columns:1fr 1.2fr;gap:16px;align-items:center;min-height:40px;padding:8px 12px;border-bottom:1px solid #e8eef0}.receipt dl>div:last-child{border-bottom:0}.receipt dt{color:#657c87}.receipt dd{margin:0;text-align:right;font-weight:700;overflow-wrap:anywhere}.receipt dl>div:first-child,.receipt dl>div:nth-child(8){background:#f0f8f7}.footer{margin-top:20px;text-align:center;color:#71858e;font-size:11px}@media print{body{padding:0;background:#fff}.receipt{width:100%;border-color:#cbd8dc;box-shadow:none}}
    </style></head><body><main class="receipt"><div class="clinic">Angelica C. Edralin Dental Clinic</div><h1>Patient receipt</h1>${receiptSummary.innerHTML}<p class="footer">Please keep this receipt for your records.</p></main></body></html>`;
    if (!printWindow) {
      const file = new Blob([printableDocument], { type: 'text/html;charset=utf-8' });
      const download = document.createElement('a');
      download.href = URL.createObjectURL(file);
      download.download = `patient-receipt-${receiptReference.replace(/[^\w-]/g, '')}.html`;
      download.click();
      setTimeout(() => URL.revokeObjectURL(download.href), 1000);
      return;
    }
    printWindow.document.open();
    printWindow.document.write(printableDocument);
    printWindow.document.close();
    setTimeout(() => {
      if (printWindow.closed) return;
      printWindow.focus();
      printWindow.print();
    }, 250);
  });
  paymentValidationModal.addEventListener('click', event => {
    if (event.target === paymentValidationModal) closePaymentValidationModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !paymentValidationModal.hidden) closePaymentValidationModal();
  });
  const findBracePlan = braceName => braceName
    ? appts()
      .filter(item => item.userId === u.id && item.procedure === 'Braces' && item.bracesType === braceName && item.bracesAdjustmentDay && item.status !== 'Rejected')
      .sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')))[0] || null
    : null;
  braceAdjustmentDayInput.innerHTML = '<option value="">Choose a day of the month</option>' + Array.from({ length: 28 }, (_, index) => `<option value="${index + 1}">Day ${index + 1}</option>`).join('');
  document.getElementById('braceAdjustmentDays').innerHTML = Array.from({ length: 4 }, (_, week) => `
    <tr>${Array.from({ length: 7 }, (_, day) => {
      let adjustmentDay = week * 7 + day + 1;
      return `<td><button type="button" data-adjustment-day="${adjustmentDay}" aria-label="Choose day ${adjustmentDay} of each month" aria-pressed="false">${adjustmentDay}</button></td>`;
    }).join('')}</tr>
  `).join('');
  let braceAdjustmentDayTrigger = document.getElementById('braceAdjustmentDayTrigger');
  let braceAdjustmentDayPicker = document.getElementById('braceAdjustmentDayPicker');
  braceAdjustmentDayTrigger.addEventListener('click', () => {
    braceAdjustmentDayPicker.hidden = !braceAdjustmentDayPicker.hidden;
    braceAdjustmentDayTrigger.setAttribute('aria-expanded', String(!braceAdjustmentDayPicker.hidden));
    braceAdjustmentDayTrigger.textContent = braceAdjustmentDayPicker.hidden
      ? braceAdjustmentDayInput.value ? `Day ${braceAdjustmentDayInput.value} selected · Change` : 'Pick a day'
      : 'Close day choices';
  });
  document.getElementById('braceAdjustmentDays').addEventListener('click', event => {
    let dayButton = event.target.closest('[data-adjustment-day]');
    if (dayButton) setBracesAdjustmentDay(dayButton.dataset.adjustmentDay);
  });
  braceTypeInput.innerHTML = `<option value="">Choose a braces type</option>${BRACE_OPTIONS.map(option => `<option value="${esc(option.name)}">${esc(option.name)}</option>`).join('')}`;
  const updateBraceChoice = (updatePaymentAmount = false) => {
    let braceService = ['Braces', 'Braces adjustment'].includes(procedureInput.value);
    let needsBraceType = procedureInput.value === 'Orthodontic consultation' || braceService;
    braceTypeChoice.hidden = !needsBraceType;
    braceTypeField.hidden = !needsBraceType;
    braceTypeInput.required = needsBraceType;
    if (!needsBraceType) braceTypeInput.value = '';
    bracePlanDetails.hidden = !braceService;
    braceAdjustmentDayInput.required = false;
    let selectedBrace = BRACE_OPTIONS.find(option => option.name === braceTypeInput.value);
    let adjustmentOnly = procedureInput.value === 'Braces adjustment';
    bracePlanDetails.classList.toggle('brace-adjustment-only', adjustmentOnly);
    let scheduleNote = document.getElementById('braceAdjustmentScheduleNote');
    braceAdjustmentDayTrigger.hidden = adjustmentOnly;
    if (adjustmentOnly) {
      braceAdjustmentDayPicker.hidden = true;
      braceAdjustmentDayTrigger.setAttribute('aria-expanded', 'false');
      let matchingBracePlan = findBracePlan(selectedBrace?.name);
      setBracesAdjustmentDay(matchingBracePlan?.bracesAdjustmentDay || '');
      scheduleNote.textContent = !selectedBrace
        ? 'Choose the braces type to retrieve its saved monthly adjustment day.'
        : matchingBracePlan
          ? `Your monthly adjustment is scheduled for day ${matchingBracePlan.bracesAdjustmentDay} of each month, based on your ${selectedBrace.name} treatment.`
          : `No saved monthly adjustment day was found for ${selectedBrace.name}. Choose the braces type linked to your braces treatment.`;
    } else {
      scheduleNote.textContent = 'Estimated monthly adjustment: ₱1,000. Choose a recurring day from 1 to 28.';
    }
    bracePaymentReceipt.hidden = !braceService || !selectedBrace;
    document.getElementById('braceDownPaymentLine').hidden = adjustmentOnly;
    document.getElementById('braceFullPaymentLine').hidden = adjustmentOnly;
    bracePaymentOptionField.hidden = adjustmentOnly;
    document.getElementById('braceDownPaymentReceipt').textContent = selectedBrace ? money(selectedBrace.downPaymentMin) : '—';
    document.getElementById('braceFullPaymentReceipt').textContent = selectedBrace ? money(selectedBrace.priceMax) : '—';
    if (braceService && selectedBrace) {
      if (adjustmentOnly) {
        paymentAmountInput.value = 1000;
        document.getElementById('bracePaymentAmountNote').textContent = 'Estimated amount due for this adjustment: ₱1,000.';
      } else {
        let isFullPayment = bracePaymentOption.value === 'Full payment';
        let minAmount = isFullPayment ? selectedBrace.priceMax : selectedBrace.downPaymentMin;
        let maxAmount = selectedBrace.priceMax;
        if (updatePaymentAmount || !paymentAmountInput.value) paymentAmountInput.value = minAmount;
        document.getElementById('bracePaymentAmountNote').textContent = isFullPayment
          ? `Estimated full payment: ${money(selectedBrace.priceMax)}. Confirm the final amount with the clinic.`
          : `Minimum downpayment: ${money(minAmount)}. You may pay more, up to the full-payment limit of ${money(maxAmount)}.`;
      }
    } else {
      document.getElementById('bracePaymentAmountNote').textContent = 'Estimated amount will appear here.';
    }
  };
  const updateProcedurePaymentSummary = () => {
    let fee = PROCEDURE_FEE_RANGES[procedureInput.value];
    paymentAmountInput.disabled = false;
    paymentAmountInput.readOnly = false;
    procedurePaymentReceipt.hidden = !fee;
    if (!fee) return;
    let downPayment = fee.min;
    document.getElementById('procedureDownPaymentEstimate').textContent = money(downPayment);
    document.getElementById('procedureFullPaymentEstimate').textContent = money(fee.max);
    let isFullPayment = procedurePaymentOption.value === 'Full payment';
    document.getElementById('procedurePaymentAmountNote').textContent = isFullPayment
      ? `Highest listed full-payment estimate: ${money(fee.max)}. Enter the clinic-confirmed amount in the field below.`
      : `Minimum downpayment: ${money(downPayment)}. You may pay more, up to the full-payment limit of ${money(fee.max)}.`;
  };
  const placeGcashPaymentInfo = () => {
    let gcashInfo = document.getElementById('gcashPaymentInfo');
    let dateField = document.querySelector('.date-picker-field');
    let timeLabel = appointmentTimeInput.closest('label');
    let bracesBooking = ['Braces', 'Braces adjustment'].includes(procedureInput.value);
    timeLabel.classList.toggle('gcash-info-host', !bracesBooking);
    if (bracesBooking) dateField.appendChild(gcashInfo);
    else timeLabel.appendChild(gcashInfo);
  };
  procedureInput.addEventListener('change', () => {
    if (!['Braces', 'Braces adjustment'].includes(procedureInput.value)) paymentAmountInput.value = '';
    procedurePaymentOption.value = 'Downpayment';
    if (procedureInput.value === 'Braces') setBracesAdjustmentDay('');
    updateBraceChoice(true);
    updateProcedurePaymentSummary(true);
    placeGcashPaymentInfo();
    refreshAppointmentTimes(true);
  });
  braceTypeInput.addEventListener('change', () => updateBraceChoice(true));
  bracePaymentOption.addEventListener('change', () => updateBraceChoice(true));
  procedurePaymentOption.addEventListener('change', () => updateProcedurePaymentSummary(true));
  updateBraceChoice();
  updateProcedurePaymentSummary();
  const refreshAppointmentTimes = (clearSelection = false) => {
    let previous = clearSelection ? '' : appointmentTimeInput.value;
    let procedureName = procedureInput.value;
    let bookingService = procedureName;
    let duration = procedureDuration(bookingService);
    let selectedDate = date.value;
    let slots = [];
    if (bookingService && selectedDate) {
      for (let start = CLINIC_OPEN_MINUTES; start + duration <= CLINIC_CLOSE_MINUTES; start += 60) {
        let startTime = formatAppointmentTime(start);
        slots.push({
          startTime,
          endTime: formatAppointmentTime(start + duration),
          available: !appointmentTimeConflicts(selectedDate, startTime, duration)
        });
      }
    }
    let availableSlots = slots.filter(slot => slot.available);
    durationNote.textContent = bookingService
      ? 'Clinic hours: 8:00 AM to 7:00 PM.'
      : 'Choose a dental procedure or braces service to see available times. Clinic hours: 8:00 AM to 7:00 PM.';
    let timePrompt = !bookingService || !selectedDate
      ? 'Choose a service and date first'
      : availableSlots.length ? 'Choose an available time' : 'No available times on this date';
    appointmentTimeInput.innerHTML = `<option value="">${timePrompt}</option>`;
    slots.forEach(slot => {
      let option = document.createElement('option');
      option.value = slot.startTime;
      option.textContent = `${slot.startTime} - ${slot.endTime}${slot.available ? '' : ' - Unavailable'}`;
      option.disabled = !slot.available;
      appointmentTimeInput.append(option);
    });
    appointmentTimeInput.disabled = !bookingService || !selectedDate;
    if (previous && availableSlots.some(slot => slot.startTime === previous)) appointmentTimeInput.value = previous;
  };
  date.addEventListener('focus', () => setHolidayCalendarOpen(true));
  date.addEventListener('click', () => setHolidayCalendarOpen(true));
  window.patientCalendarMonth = new Date();
  calendarToggle.onclick = () => setHolidayCalendarOpen(calendar.hidden);
  document.addEventListener('click', event => {
    if (!event.target.closest('.date-picker-field')) setHolidayCalendarOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') setHolidayCalendarOpen(false);
  });
  date.addEventListener('change', () => {
    if (!date.value) {
      refreshAppointmentTimes(true);
      renderHolidayCalendar();
      return;
    }
    let selected = new Date(`${date.value}T00:00:00`);
    let closed = read(K.closures, []).find(item => item.date === date.value);
    if (selected.getDay() === 0 || closed) {
      date.value = '';
      refreshAppointmentTimes(true);
      msg('bookingMessage', selected.getDay() === 0 ? 'Sunday appointments are unavailable. Choose another day.' : `${closed.label || 'The clinic'} is closed on this date. Choose another day.`, true);
      renderHolidayCalendar();
      return;
    }
    if (dailyAppointmentCount(date.value) >= DAILY_APPOINTMENT_LIMIT) {
      date.value = '';
      refreshAppointmentTimes(true);
      msg('bookingMessage', 'This date is fully booked. Please choose another day.', true);
      renderHolidayCalendar();
      return;
    }
    window.patientCalendarMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
    refreshAppointmentTimes(true);
    renderHolidayCalendar();
  });
  refreshAppointmentTimes(true);
  renderHolidayCalendar();

  let paymentMethod = document.getElementById('paymentMethod');
  let gcashPaymentInfo = document.getElementById('gcashPaymentInfo');
  let paymentProofUpload = document.getElementById('paymentProofUpload');
  let paymentProofField = document.getElementById('paymentProofField');
  paymentMethod.addEventListener('change', () => {
    let gcashSelected = paymentMethod.value === 'GCash (Online)';
    placeGcashPaymentInfo();
    gcashPaymentInfo.hidden = !gcashSelected;
    paymentProofField.hidden = !gcashSelected;
    paymentProofUpload.required = gcashSelected;
  });

  document.getElementById('bookingForm').onsubmit = async e => {
    e.preventDefault();
    msg('bookingMessage', '');

    let d = date.value;
    let t = document.getElementById('appointmentTime').value;
    let procedureName = procedureInput.value;
    let appointmentDuration = procedureDuration(procedureName);

    if (d < dateKey(new Date())) {
      return msg(
        'bookingMessage',
        'Please choose today or a future date.',
        true
      );
    }

    let selectedDate = new Date(`${d}T00:00:00`);
    let dateClosure = read(K.closures, []).find(item => item.date === d);
    if (selectedDate.getDay() === 0 || dateClosure) {
      return msg('bookingMessage', selectedDate.getDay() === 0 ? 'Sunday appointments are unavailable. Choose another day.' : `${dateClosure.label || 'The clinic'} is closed on this date. Choose another day.`, true);
    }

    if (dailyAppointmentCount(d) >= DAILY_APPOINTMENT_LIMIT) {
      return msg('bookingMessage', 'This date is fully booked. Please choose another day.', true);
    }

    let list = appts();

    let startMinute = parseAppointmentTime(t);
    if (startMinute === null || startMinute < CLINIC_OPEN_MINUTES || startMinute + appointmentDuration > CLINIC_CLOSE_MINUTES) {
      return msg('bookingMessage', 'Choose an available time between 8:00 AM and 7:00 PM.', true);
    }
    if (appointmentTimeConflicts(d, t, appointmentDuration, list)) {
      return msg(
        'bookingMessage',
        'That time overlaps another appointment. Please choose another available time.',
        true
      );
    }

    let method = document.getElementById('paymentMethod').value;
    let amount = Number(document.getElementById('paymentAmount').value);
    let procedurePaymentChoice = procedurePaymentOption.value;
    let braceService = ['Braces', 'Braces adjustment'].includes(procedureName);
    let selectedBrace = ['Orthodontic consultation', 'Braces', 'Braces adjustment'].includes(procedureName)
      ? BRACE_OPTIONS.find(option => option.name === braceTypeInput.value)
      : null;
    if (['Orthodontic consultation', 'Braces', 'Braces adjustment'].includes(procedureName) && !selectedBrace) {
      return msg('bookingMessage', 'Choose one of the six braces types.', true);
    }
    if (procedureName === 'Braces' && !braceAdjustmentDayInput.value) {
      return msg('bookingMessage', 'Choose the monthly adjustment day.', true);
    }
    if (procedureName === 'Braces adjustment' && !braceAdjustmentDayInput.value) {
      return msg('bookingMessage', 'No saved monthly adjustment day was found for this braces type. Choose the type linked to your braces treatment.', true);
    }
    let proofFile = paymentProofUpload.files[0];
    if (!Number.isFinite(amount) || amount <= 0) {
      return msg('bookingMessage', 'Enter the amount quoted by the clinic.', true);
    }
    let procedureFee = PROCEDURE_FEE_RANGES[procedureName];
    if (procedureFee) {
      let isFullPayment = procedurePaymentChoice === 'Full payment';
      let isInvalidAmount = isFullPayment
        ? amount !== procedureFee.max
        : amount < procedureFee.min || amount > procedureFee.max;
      if (isInvalidAmount) {
        let paymentError = isFullPayment
          ? `For ${procedureName}, enter the displayed full payment amount of ${money(procedureFee.max)}. The request was not submitted.`
          : `For ${procedureName}, enter an amount between the minimum downpayment of ${money(procedureFee.min)} and the full-payment limit of ${money(procedureFee.max)}. The request was not submitted.`;
        msg('bookingMessage', paymentError, true);
        showPaymentErrorPopup(paymentError);
        return;
      }
    }
    if (procedureName === 'Braces' && selectedBrace) {
      let isFullPayment = bracePaymentOption.value === 'Full payment';
      let minimumPayment = isFullPayment ? selectedBrace.priceMax : selectedBrace.downPaymentMin;
      let maximumPayment = selectedBrace.priceMax;
      if (amount < minimumPayment || amount > maximumPayment) {
        let paymentError = isFullPayment
          ? `For ${selectedBrace.name}, enter the displayed full-payment amount of ${money(selectedBrace.priceMax)}. The request was not submitted.`
          : `For ${selectedBrace.name}, enter an amount between the minimum downpayment of ${money(minimumPayment)} and the full-payment limit of ${money(maximumPayment)}. The request was not submitted.`;
        msg('bookingMessage', paymentError, true);
        showPaymentErrorPopup(paymentError);
        return;
      }
    }
    if (method === 'GCash (Online)' && !proofFile) {
      return msg('bookingMessage', 'Upload a picture of your GCash payment proof.', true);
    }
    if (proofFile && !proofFile.type.startsWith('image/')) {
      return msg('bookingMessage', 'Choose an image file for your payment proof.', true);
    }
    if (proofFile && proofFile.size > 12 * 1024 * 1024) {
      return msg('bookingMessage', 'Choose a payment screenshot smaller than 12 MB.', true);
    }

    let paymentProof = '';
    if (proofFile) {
      try {
        msg('bookingMessage', 'Preparing your payment proof…');
        paymentProof = await compressPaymentProof(proofFile);
      } catch (error) {
        return msg('bookingMessage', error.message || 'Could not prepare the payment proof. Choose a JPG or PNG image and try again.', true);
      }
    }

    let linkedBracePlan = procedureName === 'Braces adjustment' ? findBracePlan(selectedBrace?.name) : null;
    let newAppointmentId = 'A' + Date.now();
    let newAppointment = {
      id: newAppointmentId,
      userId: u.id,
      patientName: u.name,
      email: u.email,
      procedure: procedureName,
      bracesType: selectedBrace?.name || '',
      bracesEstimatedPriceMin: selectedBrace?.priceMin || 0,
      bracesEstimatedPriceMax: selectedBrace?.priceMax || 0,
      bracesDownPaymentMin: selectedBrace?.downPaymentMin || 0,
      bracesDownPaymentMax: selectedBrace?.downPaymentMax || 0,
      bracesPlanId: procedureName === 'Braces' ? newAppointmentId : linkedBracePlan?.id || '',
      bracesPaymentOption: procedureName === 'Braces' ? bracePaymentOption.value : procedureName === 'Braces adjustment' ? 'Monthly adjustment' : '',
      patientPaymentOption: procedureName === 'Braces' ? bracePaymentOption.value : procedureName === 'Braces adjustment' ? 'Monthly adjustment' : PROCEDURE_FEE_RANGES[procedureName] ? procedurePaymentChoice : '',
      procedurePaymentOption: PROCEDURE_FEE_RANGES[procedureName] ? procedurePaymentChoice : '',
      bracesMonthlyAdjustmentAmount: braceService ? 1000 : 0,
      bracesAdjustmentDay: braceService ? Number(braceAdjustmentDayInput.value) : 0,
      date: d,
      time: t,
      method,
      paymentProof,
      status: 'Pending',
      paymentStatus: 'Unpaid',
      amount,
      patientSubmittedAmount: amount,
      createdAt: new Date().toISOString()
    };
    list.push(newAppointment);

    try {
      const saved = await write(K.appointments, list);
      if (!saved) {
        const detail = window.orthodentDbLastError;
        return msg('bookingMessage', detail ? `The request could not be saved: ${detail}` : 'The request could not be saved. Check your connection and try again.', true);
      }
    } catch (error) {
      return msg('bookingMessage', error.message || 'The request could not be saved. Check your connection and try again.', true);
    }

    e.target.reset();
    configureBookingProcedureField('general');
    setBracesAdjustmentDay('');
    updateBraceChoice();
    refreshAppointmentTimes(true);
    gcashPaymentInfo.hidden = true;
    paymentProofField.hidden = true;
    paymentProofUpload.required = false;
    renderHolidayCalendar();

    renderPatient(u);
    showBookingSuccessPopup(newAppointment);
  };

  document.getElementById('appointmentMonthFilter').addEventListener('change', () => renderPatient(u));
  renderPatient(u);
  window.addEventListener('storage', event => {
    if (event.key === K.appointments || event.key === K.closures) {
      renderPatient(u);
      renderHolidayCalendar();
      refreshAppointmentTimes();
    }
  });

  const refreshClosuresFromDatabase = async () => {
    if (typeof window.orthodentRefreshClosures !== 'function') return;
    try {
      const previous = JSON.stringify(read(K.closures, []));
      const closures = await window.orthodentRefreshClosures();
      if (JSON.stringify(closures) === previous) return;
      const selectedClosure = closures.find(item => item.date === date.value);
      if (selectedClosure) {
        date.value = '';
        refreshAppointmentTimes(true);
        msg('bookingMessage', `${selectedClosure.label || 'The clinic'} is now closed on this date. Please choose another day.`, true);
      }
      renderHolidayCalendar();
      renderPatient(u);
    } catch (error) {
      console.warn('Could not refresh clinic closures:', error);
    }
  };
  refreshClosuresFromDatabase();
  window.setInterval(() => {
    if (!document.hidden) refreshClosuresFromDatabase();
  }, 10000);
  window.addEventListener('focus', refreshClosuresFromDatabase);
}

function initBookingDialog() {
  let bookingPanel = document.getElementById('book');
  let services = document.getElementById('services');
  if (!bookingPanel || !services) return;
  let dialog = document.createElement('dialog');
  dialog.id = 'bookingDialog';
  dialog.className = 'booking-dialog';
  bookingPanel.classList.remove('patient-view');
  bookingPanel.classList.add('booking-dialog-panel');
  dialog.append(bookingPanel);
  dialog.append(document.getElementById('paymentValidationModal'));
  services.append(dialog);

  document.getElementById('bookingDialogClose').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (location.hash === '#book') history.replaceState(null, '', '#overview');
  });
  document.querySelectorAll('[data-open-booking]').forEach(link => {
    link.onclick = event => {
      event.preventDefault();
      openPatientBooking();
    };
  });
}

function setBracesAdjustmentDay(day) {
  let dayInput = document.getElementById('braceAdjustmentDay');
  if (!dayInput) return;
  dayInput.value = day ? String(day) : '';
  let picker = document.getElementById('braceAdjustmentDayPicker');
  let trigger = document.getElementById('braceAdjustmentDayTrigger');
  if (picker) picker.hidden = true;
  if (trigger) {
    trigger.textContent = dayInput.value ? `Day ${dayInput.value} selected · Change` : 'Pick a day';
    trigger.setAttribute('aria-expanded', 'false');
  }
  document.querySelectorAll('#braceAdjustmentDayTable [data-adjustment-day]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.adjustmentDay === dayInput.value && dayInput.value !== ''));
  });
}

function configureBookingProcedureField(mode = 'general', procedure = '') {
  const allProcedures = ['Dental check-up', 'Tooth extraction', 'Dental cleaning', 'Orthodontic consultation', 'Braces', 'Braces adjustment', 'Teeth whitening'];
  const procedures = mode === 'braces' ? ['Braces', 'Braces adjustment'] : allProcedures;
  let procedureInput = document.getElementById('procedure');
  procedureInput.innerHTML = `<option value="">${mode === 'braces' ? 'Choose a braces service' : 'Choose a service'}</option>${procedures.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('')}`;
  let procedureField = document.getElementById('procedureField');
  let procedureLabelText = document.getElementById('procedureLabelText');
  let selectedProcedureSummary = document.getElementById('selectedProcedureSummary');
  let selectedProcedureName = document.getElementById('selectedProcedureName');
  procedureLabelText.textContent = mode === 'braces' ? 'Choose service' : 'Dental procedure';
  procedureField.hidden = mode === 'selected' && Boolean(procedure);
  selectedProcedureSummary.hidden = !(mode === 'selected' && procedure);
  selectedProcedureName.textContent = procedure || '';
  procedureInput.required = mode !== 'selected';
}

function openPatientBooking(procedure = '', mode = 'general') {
  let dialog = document.getElementById('bookingDialog');
  if (!dialog) return;
  let procedureInput = document.getElementById('procedure');
  if (!dialog.open) {
    configureBookingProcedureField(mode, procedure);
    document.getElementById('bookingMessage').textContent = '';
    procedureInput.value = '';
    procedureInput.dispatchEvent(new Event('change', { bubbles: true }));
    let braceTypeInput = document.getElementById('braceType');
    braceTypeInput.value = '';
    braceTypeInput.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('bracePaymentOption').value = 'Downpayment';
    setBracesAdjustmentDay('');
    document.getElementById('paymentAmount').value = '';
    if (procedure) {
      procedureInput.value = procedure;
      procedureInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    dialog.showModal();
  }
}

function renderHolidayCalendar() {
  let host = document.getElementById('holidayCalendar');
  let dateInput = document.getElementById('appointmentDate');
  if (!host || !dateInput) return;
  let month = window.patientCalendarMonth || new Date();
  let year = month.getFullYear();
  let monthIndex = month.getMonth();
  let firstWeekday = new Date(year, monthIndex, 1).getDay();
  let monthDays = new Date(year, monthIndex + 1, 0).getDate();
  let selected = dateInput.value;
  let closures = read(K.closures, []);
  let thisMonthHolidays = Object.entries(PH_HOLIDAYS)
    .filter(([key]) => key.startsWith(`${year}-${String(monthIndex + 1).padStart(2, '0')}`))
    .sort(([a], [b]) => a.localeCompare(b));
  let firstSelectableYear = new Date().getFullYear();
  let calendarYears = Array.from({ length: Math.max(11, year - firstSelectableYear + 1) }, (_, index) => firstSelectableYear + index);
  let cells = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    .map(day => `<span class="holiday-weekday">${day}</span>`).join('');

  for (let blank = 0; blank < firstWeekday; blank++) cells += '<span class="holiday-day holiday-day-empty" aria-hidden="true"></span>';
  for (let day = 1; day <= monthDays; day++) {
    let current = new Date(year, monthIndex, day);
    let key = dateKey(current);
    let holiday = PH_HOLIDAYS[key];
    let closure = closures.find(item => item.date === key);
    let bookedCount = dailyAppointmentCount(key);
    let fullyBooked = bookedCount >= DAILY_APPOINTMENT_LIMIT;
    let sunday = current.getDay() === 0;
    let holidayClass = holiday || closure ? ' holiday-day-marked' : '';
    if (sunday) holidayClass += ' holiday-day-sunday';
    if (closure) holidayClass += ' holiday-day-closed';
    if (fullyBooked) holidayClass += ' holiday-day-full';
    let selectedClass = selected === key ? ' holiday-day-selected' : '';
    let disabled = key < dateKey(new Date()) || sunday || closure || fullyBooked ? ' disabled' : '';
    let label = holiday ? `${key}, ${holiday[0]}, ${holiday[1]}` : key;
    if (sunday) label += ', Sunday, unavailable';
    if (closure) label += `, clinic closed, ${closure.label}`;
    if (fullyBooked) label += `, fully booked (${bookedCount} of ${DAILY_APPOINTMENT_LIMIT} patients)`;
    let dayTitle = closure ? `Clinic closed: ${closure.label || 'Closed'}` : holiday ? `${holiday[0]} · ${holiday[1]}` : '';
    cells += `<button class="holiday-day${holidayClass}${selectedClass}" type="button" data-holiday-date="${key}" aria-label="${esc(label)}"${disabled}${dayTitle ? ` title="${esc(dayTitle)}"` : ''}>${day}${holiday || closure ? '<i aria-hidden="true"></i>' : ''}</button>`;
  }

  host.innerHTML = `
    <div class="holiday-calendar-top">
      <button type="button" data-holiday-shift="-1" aria-label="Previous month">‹</button>
      <strong>${month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong>
      <button type="button" data-holiday-shift="1" aria-label="Next month">›</button>
    </div>
    <div class="holiday-year-controls"><label>Choose year <select class="holiday-year-select" aria-label="Choose appointment year">${calendarYears.map(optionYear => `<option value="${optionYear}"${optionYear === year ? ' selected' : ''}>${optionYear}</option>`).join('')}</select></label></div>
    <div class="holiday-calendar-grid">${cells}</div>
    <div class="holiday-calendar-legend"><i></i> Philippine national holiday</div>
    <div class="holiday-calendar-legend holiday-unavailable-legend"><i></i> Sunday or clinic-closed date (unavailable)</div>
    <div class="holiday-calendar-legend holiday-full-legend"><i></i> Fully booked (10 patients)</div>
    ${thisMonthHolidays.length ? `<ul class="holiday-month-list">${thisMonthHolidays.map(([key, [name, type]]) => `<li><time>${new Date(`${key}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time><span>${esc(name)}<small>${esc(type)}</small></span></li>`).join('')}</ul>` : '<p class="holiday-no-dates">No nationally declared holiday dates in this month.</p>'}
    <p class="holiday-calendar-note">Holiday dates are marked for 2026–2027; clinic availability may differ. 2027 Eid dates will be added when officially declared.</p>
  `;

  host.querySelectorAll('[data-holiday-shift]').forEach(button => {
    button.onclick = event => {
      event.stopPropagation();
      window.patientCalendarMonth = new Date(year, monthIndex + Number(button.dataset.holidayShift), 1);
      renderHolidayCalendar();
    };
  });
  host.querySelector('.holiday-year-select')?.addEventListener('change', event => {
    window.patientCalendarMonth = new Date(Number(event.target.value), monthIndex, 1);
    renderHolidayCalendar();
  });
  host.querySelectorAll('[data-holiday-date]').forEach(button => {
    button.onclick = () => {
      dateInput.value = button.dataset.holidayDate;
      dateInput.dispatchEvent(new Event('change', { bubbles: true }));
      setHolidayCalendarOpen(false);
    };
  });
}

function setHolidayCalendarOpen(open) {
  let calendar = document.getElementById('holidayCalendar');
  let toggle = document.getElementById('holidayCalendarToggle');
  let field = document.querySelector('.date-picker-field');
  if (!calendar || !toggle || !field) return;
  calendar.hidden = !open;
  field.classList.toggle('calendar-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close date calendar' : 'Open date calendar');
  if (open) renderHolidayCalendar();
}

function renderPatient(u) {
  let mine = appts()
    .filter(a => a.userId === u.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  let monthFilter = document.getElementById('appointmentMonthFilter');
  let selectedMonth = monthFilter?.value || '';
  if (monthFilter) {
    let availableMonths = [...new Set(mine.map(a => a.date?.slice(0, 7)).filter(Boolean))].sort((a, b) => b.localeCompare(a));
    monthFilter.innerHTML = `<option value="">All months</option>${availableMonths.map(month => {
      let label = new Date(`${month}-01T00:00:00`).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
      return `<option value="${esc(month)}">${esc(label)}</option>`;
    }).join('')}`;
    monthFilter.value = availableMonths.includes(selectedMonth) ? selectedMonth : '';
  }
  let visibleAppointments = monthFilter?.value
    ? mine.filter(a => a.date?.startsWith(monthFilter.value))
    : mine;

  document.getElementById('patientTotal').textContent = mine.length;

  document.getElementById('patientApproved').textContent =
    mine.filter(a => a.status === 'Approved').length;

  document.getElementById('patientPending').textContent =
    mine.filter(a => a.status === 'Pending').length;

  const paymentNotice = document.getElementById('paymentCompletionNotice');
  if (paymentNotice) {
    const completedPayments = mine.filter(a => a.paymentStatus === 'Completed');
    paymentNotice.hidden = false;
    paymentNotice.innerHTML = completedPayments.length ? completedPayments.map(a => `
      <article class="payment-completion-item">
        <span class="payment-record-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m7 12.5 3.2 3.2L17.5 8.5"></path><circle cx="12" cy="12" r="9"></circle></svg></span>
        <div class="payment-record-main">
          <div class="payment-record-heading"><span class="payment-record-status">Payment completed</span><time datetime="${esc(a.date || '')}">${dateText(a.date)}</time></div>
          <h3>${esc(a.procedure || 'Dental appointment')}${a.bracesType ? ` <span>· ${esc(a.bracesType)}</span>` : ''}</h3>
          <p>${a.bracesPaymentOption ? `Your ${esc(a.bracesPaymentOption.toLowerCase())} was confirmed` : a.procedurePaymentOption ? `Your ${esc(a.procedurePaymentOption.toLowerCase())} was confirmed` : 'Your payment was confirmed'} by the clinic.${a.bracesAdjustmentDay ? ` Monthly adjustments are planned for day ${esc(a.bracesAdjustmentDay)}.` : ''}</p>
          <div class="payment-record-details">
            <span><small>PAYMENT METHOD</small><strong>${esc(a.method || 'Not recorded')}</strong></span>
            <span><small>AMOUNT</small><strong>${money(a.amount)}</strong></span>
          </div>
        </div>
      </article>
    `).join('') : `
      <div class="payment-empty-state"><span aria-hidden="true">₱</span><div><strong>No completed payments yet</strong><p>Payment confirmations from the clinic will appear here.</p></div></div>
    `;
  }

  document.getElementById('patientAppointments').innerHTML =
    visibleAppointments.length
      ? visibleAppointments.map(a => `
        <tr>
          <td>
            <strong>${esc(a.procedure)}</strong>${a.bracesType ? `<br><span class="tiny muted">Braces: ${esc(a.bracesType)}</span>` : ''}<br>
          ${a.procedurePaymentOption ? `<span class="tiny muted">Payment option: ${esc(a.procedurePaymentOption)}</span><br>` : ''}
          ${a.bracesMonthlyAdjustmentAmount ? `<span class="tiny muted">Monthly adjustment: ${money(a.bracesMonthlyAdjustmentAmount)} on day ${esc(a.bracesAdjustmentDay)} each month${a.bracesPaymentOption && a.bracesPaymentOption !== 'Monthly adjustment' ? ` · ${esc(a.bracesPaymentOption)}` : ''}</span><br>` : ''}
          ${a.patientNotice ? `<span class="patient-appointment-notice"><strong>Clinic update</strong>${esc(a.patientNotice)}</span>` : `<span class="tiny muted">${a.note ? `Clinic note: ${esc(a.note)}` : 'No note added'}</span>`}
          ${clinicClosureNotice(a.date)}
          </td>
          <td>${dateText(a.date)} · ${esc(a.time)}</td>
          <td>
            <span class="status-pill ${sclass(a.status)}">
              ${esc(a.status)}
            </span>
          </td>
          <td>
            <span class="payment-pill ${pclass(a.paymentStatus)}">
              ${esc(a.paymentStatus)}
            </span>
          </td>
          <td>${money(a.amount)}</td>
          <td><button class="table-action patient-view-receipt" type="button" data-view-patient-receipt="${esc(a.id)}">View receipt</button></td>
        </tr>
      `).join('')
      : `<tr><td colspan="6" class="empty-cell">${mine.length ? 'No appointments for this month.' : 'No appointments yet. Submit your first request above.'}</td></tr>`;
  document.getElementById('patientAppointments').querySelectorAll('[data-view-patient-receipt]').forEach(button => {
    button.onclick = () => {
      let appointment = mine.find(item => item.id === button.dataset.viewPatientReceipt);
      if (appointment) showPatientAppointmentReceipt(appointment);
    };
  });
}

function initAdmin() {
  if (!guard('staff')) return;

  document.addEventListener('click', event => {
    if (event.target.closest('.appointment-actions')) return;
    closeAllAppointmentActionMenus();
  });
  window.addEventListener('scroll', closeAllAppointmentActionMenus, true);
  window.addEventListener('resize', closeAllAppointmentActionMenus);

  initPaymentProofDialog();
  initPatientContacts();
  initClinicClosureEditor();
  document.getElementById('appointmentSearch').oninput = renderAdmin;
  document.getElementById('statusFilter').onchange = renderAdmin;
  document.getElementById('downloadAllReports').onclick = downloadAllReportsCsv;
  window.adminScheduleMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  document.getElementById('schedulePrev').onclick = () => { adminScheduleMonth.setMonth(adminScheduleMonth.getMonth() - 1); renderAdmin(); };
  document.getElementById('scheduleNext').onclick = () => { adminScheduleMonth.setMonth(adminScheduleMonth.getMonth() + 1); renderAdmin(); };

  renderAdmin();
}

function renderAdmin() {
  let all = appts().sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt)
  );

  let search = (
    document.getElementById('appointmentSearch').value || ''
  ).toLowerCase();

  let filter = document.getElementById('statusFilter').value;

  let shown = all.filter(
    a =>
      (filter === 'All' || a.status === filter) &&
      (`${a.patientName} ${a.procedure} ${a.bracesType || ''} ${a.email}`)
        .toLowerCase()
        .includes(search)
  );

  document.getElementById('adminTotal').textContent = all.length;

  document.getElementById('adminPending').textContent =
    all.filter(a => a.status === 'Pending').length;

  document.getElementById('adminApproved').textContent =
    all.filter(a => a.status === 'Approved').length;

  document.getElementById('adminPaid').textContent =
    '₱' +
    all
      .filter(a => paymentIsComplete(a.paymentStatus))
      .reduce((n, a) => n + Number(a.amount || 0), 0)
      .toLocaleString('en-PH');

  let body = document.getElementById('adminAppointments');

  body.innerHTML = shown.length
    ? shown.map(a => `
      <tr>
        <td>
          <strong>${esc(a.patientName)}</strong><br>
          <span class="tiny muted">${esc(a.email)}</span>
        </td>
        <td>${esc(a.procedure)}${a.bracesType ? `<br><span class="tiny muted">${esc(a.bracesType)}</span>` : ''}</td>
        <td>${dateText(a.date)} · ${esc(a.time)}</td>
        <td>${esc(a.method)}</td>
        <td>
          <span class="status-pill ${sclass(a.status)}">
            ${esc(a.status)}
          </span>
        </td>
        <td>${['Approved', 'Rejected', 'Completed'].includes(a.status) ? `
          <div class="appointment-actions">
            <button class="appointment-action-toggle${a.patientNotifiedAt ? ' is-notified' : ''}" type="button" aria-label="${a.patientNotifiedAt ? 'Patient notified' : 'Show notification action for ' + esc(a.patientName || 'patient')}" title="${a.patientNotifiedAt ? 'Patient notified' : 'Notification not sent'}" aria-expanded="false">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"></path><path d="M10 21h4"></path></svg>
            </button>
            <div class="appointment-action-menu" role="group" aria-label="Patient notification" hidden>
              <button class="table-action action-menu-item action-notify-patient" data-notify="${a.id}"><svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"></path><path d="M10 21h4"></path></svg><span>${a.patientNotifiedAt ? 'Notify again' : 'Notify patient'}</span></button>
            </div>
          </div>` : '<span class="tiny muted">—</span>'}</td>
      </tr>
    `).join('')
    : '<tr><td colspan="6" class="empty-cell">No matching appointment requests.</td></tr>';

  body.querySelectorAll('.appointment-action-toggle').forEach(button => {
    button.onclick = () => toggleAppointmentActionMenu(button);
  });

  body.querySelectorAll('[data-notify]').forEach(button => {
    button.onclick = async () => {
      closeAppointmentActionMenu(button);
      const appointment = appts().find(item => String(item.id) === String(button.dataset.notify));
      if (!appointment || !['Approved', 'Rejected', 'Completed'].includes(appointment.status)) {
        return msg('adminActionMessage', 'Only admin-approved, rejected, or completed appointments can be notified.', true);
      }
      const when = `${dateText(appointment.date)}${appointment.time ? ` at ${appointment.time}` : ''}`;
      const messages = {
        Approved: `Your appointment for ${when} has been approved by the clinic.`,
        Rejected: `Your appointment request for ${when} was declined. Please contact the clinic if you need help choosing another date.`,
        Completed: `The clinic has marked your appointment for ${when} as completed.`
      };
      const now = new Date().toISOString();
      const notificationSaved = await update(appointment.id, { patientNotice: messages[appointment.status], patientNoticeAt: now, patientNotifiedAt: now }, 'Patient portal notification saved. The patient will see it in their appointment details.');
      if (notificationSaved) showStaffNotificationToast('Patient notification sent successfully.');
    };
  });

  renderPayments(all);
  if (document.getElementById('analyticsMonthFilter')) renderAnalytics(all);
  renderAdminCalendar(all);
  renderAdminWidgets(all);
}

function closeAppointmentActionMenu(button) {
  let container = button.closest('.appointment-actions');
  let menu = container?.querySelector('.appointment-action-menu');
  if (!menu) return;
  menu.hidden = true;
  container.querySelector('.appointment-action-toggle')?.setAttribute('aria-expanded', 'false');
}

function closeAllAppointmentActionMenus() {
  document.querySelectorAll('.appointment-action-menu:not([hidden])').forEach(menu => {
    menu.hidden = true;
    menu.previousElementSibling?.setAttribute('aria-expanded', 'false');
  });
}

function showStaffNotificationToast(message) {
  const toast = document.getElementById('staffNotificationToast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  clearTimeout(showStaffNotificationToast.timeout);
  showStaffNotificationToast.timeout = setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => { toast.hidden = true; }, 220);
  }, 3200);
}

function toggleAppointmentActionMenu(button) {
  let menu = button.nextElementSibling;
  if (!menu) return;
  let wasOpen = !menu.hidden;
  closeAllAppointmentActionMenus();
  if (wasOpen) return;

  menu.hidden = false;
  let buttonRect = button.getBoundingClientRect();
  let menuRect = menu.getBoundingClientRect();
  let left = Math.min(buttonRect.right - menuRect.width, window.innerWidth - menuRect.width - 8);
  let top = buttonRect.bottom + 5;
  if (top + menuRect.height > window.innerHeight - 8) top = buttonRect.top - menuRect.height - 5;
  menu.style.left = `${Math.max(8, left)}px`;
  menu.style.top = `${Math.max(8, top)}px`;
  button.setAttribute('aria-expanded', 'true');
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function money(value) {
  return '₱' + Number(value || 0).toLocaleString('en-PH', { maximumFractionDigits: 2 });
}

function renderEarningsTrend(id, amount, target, periodLabel) {
  const trend = document.getElementById(id);
  if (!trend) return;
  const reached = amount >= target;
  trend.classList.toggle('is-up', reached);
  trend.classList.toggle('is-down', !reached);
  trend.querySelector('.earning-trend-arrow').textContent = reached ? '↑' : '↓';
  trend.querySelector('.earning-trend-label').textContent = reached ? 'Target reached' : 'Below target';
  trend.setAttribute('aria-label', `${periodLabel} earnings ${reached ? 'reached' : 'are below'} the ${money(target)} target.`);
}

function renderAdminWidgets(all) {
  let now = new Date();
  let today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let active = all.filter(item => ['Pending', 'Approved'].includes(item.status));
  let upcoming = active.filter(item => item.date >= today).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  let nextEl = document.getElementById('nextPatientDetails');
  let next = upcoming[0];
  let lastVisit = next && all.filter(item => item.userId === next.userId && item.id !== next.id && item.date && item.date < next.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  nextEl.innerHTML = next ? `
    <div class="next-patient-name"><span class="avatar admin-avatar">${esc((next.patientName || 'P').charAt(0).toUpperCase())}</span><div><strong>${esc(next.patientName || 'Patient')}</strong><small>${esc(next.procedure || 'Dental appointment')}${next.bracesType ? ` · ${esc(next.bracesType)}` : ''}</small></div></div>
    <dl class="patient-detail-list"><div><dt>Patient ID</dt><dd>${esc(next.userId || next.id)}</dd></div><div><dt>Last visit</dt><dd>${lastVisit ? dateText(lastVisit.date) : 'No prior visit'}</dd></div><div><dt>Email</dt><dd>${esc(next.email || 'Not provided')}</dd></div><div><dt>Appointment</dt><dd>${dateText(next.date)} · ${esc(next.time || 'Time not set')}</dd></div><div><dt>Status</dt><dd><span class="status-pill ${sclass(next.status)}">${esc(next.status)}</span></dd></div></dl>
  ` : '<p class="muted">No upcoming appointments.</p>';

  let todays = all.filter(item => item.date === today && item.status !== 'Rejected').sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  document.getElementById('todayAppointmentCount').textContent = todays.length;
  document.getElementById('todayAppointments').innerHTML = todays.length ? todays.map(item => `
    <div class="today-appointment"><time>${esc(item.time || 'TBD')}</time><div><strong>${esc(item.patientName || 'Patient')}</strong><small>${esc(item.procedure || 'Dental appointment')}${item.bracesType ? ` · ${esc(item.bracesType)}` : ''}</small></div><span class="status-pill ${sclass(item.status)}">${esc(item.status)}</span></div>
  `).join('') : '<p class="muted">No appointments scheduled today.</p>';

  let usersList = users();
  let byUser = new Map();
  all.forEach(item => {
    if (!item.userId) return;
    let existing = byUser.get(item.userId);
    if (!existing || (item.createdAt && item.createdAt < existing)) byUser.set(item.userId, item.createdAt || '');
  });
  let seen = new Set();
  let thisMonth = monthKey(now);
  usersList.forEach(user => {
    seen.add(user.id);
    let created = user.createdAt || byUser.get(user.id) || '';
    if (created && monthKey(new Date(created)) === thisMonth) byUser.set(`monthly:${user.id}`, created);
  });
  byUser.forEach((created, id) => { if (!id.startsWith('monthly:')) seen.add(id); });
  let monthlyPatients = [...byUser.keys()].filter(id => id.startsWith('monthly:')).length;
  document.getElementById('patientsThisMonth').textContent = monthlyPatients;
  document.getElementById('patientsAllTime').textContent = seen.size;

  let previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  let currentRevenue = 0;
  let previousRevenue = 0;
  let todayRevenue = 0;
  all.filter(item => paymentIsComplete(item.paymentStatus)).forEach(item => {
    let paymentDate = new Date(item.paymentCompletedAt || item.paymentVerifiedAt || item.updatedAt || item.createdAt || '');
    if (Number.isNaN(paymentDate.getTime())) return;
    if (monthKey(paymentDate) === thisMonth) currentRevenue += Number(item.amount || 0);
    if (monthKey(paymentDate) === monthKey(previous)) previousRevenue += Number(item.amount || 0);
    if (dateKey(paymentDate) === today) todayRevenue += Number(item.amount || 0);
  });
  document.getElementById('earningsThisMonth').textContent = money(currentRevenue);
  document.getElementById('earningsToday').textContent = money(todayRevenue);
  document.getElementById('earningsPreviousMonth').textContent = money(previousRevenue);
  renderEarningsTrend('monthlyEarningsTrend', currentRevenue, 20000, 'Monthly');
  renderEarningsTrend('dailyEarningsTrend', todayRevenue, 2500, 'Daily');
}

function downloadAllReportsCsv() {
  let all = appts().slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''));
  let registeredPatients = users().filter(user => user.role === 'patient');
  let now = new Date();
  let currentMonth = monthKey(now);
  let previousMonth = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  let columns = [
    'Report Section', 'Record Type', 'Record ID', 'Metric', 'Value',
    'Patient Name', 'Patient Email', 'Procedure', 'Braces Type', 'Estimated Braces Price', 'Estimated Downpayment', 'Appointment Date', 'Appointment Time',
    'Appointment Status', 'Payment Method', 'Payment Status', 'Amount (PHP)',
    'Proof Uploaded', 'Created At', 'Payment Verified At', 'Notes'
  ];
  let rows = [
    ['Angelica C. Edralin Dental Clinic — Staff Reports'],
    [`Generated: ${new Intl.DateTimeFormat('en-PH', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Manila' }).format(now)} (Asia/Manila)`],
    ['Source: clinic records. Payment proof images are not embedded; the report indicates whether proof was uploaded.'],
    [],
    columns
  ];
  const add = (section, type, fields = {}) => {
    let row = Array(columns.length).fill('');
    row[0] = section;
    row[1] = type;
    Object.entries(fields).forEach(([key, value]) => {
      let index = columns.indexOf(key);
      if (index >= 0) row[index] = value ?? '';
    });
    rows.push(row);
  };
  const count = status => all.filter(item => item.status === status).length;
  let patientIds = new Set(registeredPatients.map(user => user.id));
  let firstAppointmentByPatient = new Map();
  all.forEach(item => {
    if (!item.userId) return;
    patientIds.add(item.userId);
    let previous = firstAppointmentByPatient.get(item.userId);
    if (item.createdAt && (!previous || item.createdAt < previous)) firstAppointmentByPatient.set(item.userId, item.createdAt);
  });
  let monthPatients = new Set(registeredPatients.filter(user => {
    let created = user.createdAt || firstAppointmentByPatient.get(user.id) || '';
    return created && monthKey(new Date(created)) === currentMonth;
  }).map(user => user.id));
  let verified = all.filter(item => paymentIsComplete(item.paymentStatus));
  const monthEarnings = key => verified.reduce((total, item) => {
    let date = new Date(item.paymentCompletedAt || item.paymentVerifiedAt || item.updatedAt || item.createdAt || '');
    return !Number.isNaN(date.getTime()) && monthKey(date) === key ? total + Number(item.amount || 0) : total;
  }, 0);
  let completed = count('Completed');
  let successRate = all.length ? Math.round(completed / all.length * 100) : 0;
  let today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let upcoming = all.filter(item => item.date >= today && ['Pending', 'Approved'].includes(item.status)).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))[0];

  add('Executive Summary', 'Metric', { Metric: 'Total appointment requests', Value: all.length });
  ['Pending', 'Approved', 'Rejected', 'Completed'].forEach(status => add('Executive Summary', 'Metric', { Metric: `Appointments · ${status}`, Value: count(status) }));
  add('Executive Summary', 'Metric', { Metric: 'Patients all time', Value: patientIds.size });
  add('Executive Summary', 'Metric', { Metric: 'Registered patient accounts', Value: registeredPatients.length });
  add('Executive Summary', 'Metric', { Metric: 'Patients this month', Value: monthPatients.size });
  add('Executive Summary', 'Metric', { Metric: 'Appointment success rate', Value: `${successRate}%`, Notes: `${completed} completed of ${all.length} total requests` });
  add('Executive Summary', 'Metric', { Metric: 'Verified earnings · this month', Value: monthEarnings(currentMonth), 'Amount (PHP)': monthEarnings(currentMonth) });
  add('Executive Summary', 'Metric', { Metric: 'Verified earnings · previous month', Value: monthEarnings(previousMonth), 'Amount (PHP)': monthEarnings(previousMonth) });
  add('Executive Summary', 'Metric', { Metric: 'Appointments scheduled today', Value: all.filter(item => item.date === today && item.status !== 'Rejected').length });
  if (upcoming) add('Executive Summary', 'Next Appointment', { Metric: 'Next patient appointment', Value: `${upcoming.date} ${upcoming.time || ''}`.trim(), 'Patient Name': upcoming.patientName, 'Patient Email': upcoming.email, Procedure: upcoming.procedure, 'Appointment Date': upcoming.date, 'Appointment Time': upcoming.time, 'Appointment Status': upcoming.status });

  registeredPatients.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '')).forEach(user => {
    add('Patient Records', 'Patient', { 'Record ID': user.id, 'Patient Name': user.name, 'Patient Email': user.email, 'Created At': user.createdAt || '' });
  });

  all.forEach(item => add('Appointment Records', 'Appointment', {
    'Record ID': item.id, 'Patient Name': item.patientName, 'Patient Email': item.email,
    Procedure: item.procedure, 'Braces Type': item.bracesType || '', 'Estimated Braces Price': item.bracesEstimatedPriceMin ? `${pesoRange(item.bracesEstimatedPriceMin, item.bracesEstimatedPriceMax)}` : '', 'Estimated Downpayment': item.bracesDownPaymentMin ? pesoRange(item.bracesDownPaymentMin, item.bracesDownPaymentMax) : '', 'Appointment Date': item.date, 'Appointment Time': item.time,
    'Appointment Status': item.status, 'Payment Method': item.method, 'Payment Status': item.paymentStatus,
    'Amount (PHP)': item.amount || 0, 'Proof Uploaded': item.paymentProof ? 'Yes' : 'No',
    'Created At': item.createdAt, 'Payment Completed At': item.paymentCompletedAt || item.paymentVerifiedAt,
    Notes: item.note || ''
  }));

  all.filter(item => item.method || item.paymentStatus || item.paymentProof).forEach(item => add('Payment Records', 'Payment', {
    'Record ID': item.id, 'Patient Name': item.patientName, 'Patient Email': item.email,
    Procedure: item.procedure, 'Braces Type': item.bracesType || '', 'Appointment Date': item.date, 'Appointment Time': item.time,
    'Payment Method': item.method, 'Payment Status': item.paymentStatus,
    'Amount (PHP)': item.amount || 0, 'Proof Uploaded': item.paymentProof ? 'Yes' : 'No',
    'Created At': item.createdAt, 'Payment Completed At': item.paymentCompletedAt || item.paymentVerifiedAt
  }));

  let statuses = ['Pending', 'Approved', 'Completed', 'Rejected'];
  let procedures = new Map();
  all.forEach(item => {
    let key = item.procedure || 'Unknown';
    if (!procedures.has(key)) procedures.set(key, Object.fromEntries(statuses.map(status => [status, 0])));
    let status = statuses.includes(item.status) ? item.status : 'Pending';
    procedures.get(key)[status]++;
  });
  [...procedures.entries()].sort((a, b) => Object.values(b[1]).reduce((x, y) => x + y, 0) - Object.values(a[1]).reduce((x, y) => x + y, 0)).forEach(([procedure, statusCounts]) => {
    let total = Object.values(statusCounts).reduce((x, y) => x + y, 0);
    add('Procedure Analytics', 'Procedure', { Procedure: procedure, Value: total, Notes: statuses.map(status => `${status}: ${statusCounts[status]}`).join(' · ') });
  });

  let paymentMethods = new Map();
  all.forEach(item => {
    let method = item.method || 'Not specified';
    paymentMethods.set(method, (paymentMethods.get(method) || 0) + 1);
  });
  [...paymentMethods.entries()].sort((a, b) => b[1] - a[1]).forEach(([method, total]) => add('Payment Method Analytics', 'Payment Method', { 'Payment Method': method, Value: total }));

  let monthlyBookings = new Map();
  all.forEach(item => {
    let key = item.date ? item.date.slice(0, 7) : 'Unknown';
    if (!monthlyBookings.has(key)) monthlyBookings.set(key, { total: 0, statuses: Object.fromEntries(statuses.map(status => [status, 0])) });
    let data = monthlyBookings.get(key);
    data.total++;
    let status = statuses.includes(item.status) ? item.status : 'Pending';
    data.statuses[status]++;
  });
  [...monthlyBookings.entries()].sort((a, b) => a[0].localeCompare(b[0])).forEach(([month, data]) => {
    add('Monthly Booking Analytics', 'Month', { 'Appointment Date': month, Value: data.total, Notes: statuses.map(status => `${status}: ${data.statuses[status]}`).join(' · ') });
    let rate = data.total ? Math.round(data.statuses.Completed / data.total * 100) : 0;
    add('Success Stats', 'Monthly Completion Rate', { 'Appointment Date': month, Metric: 'Completion rate', Value: `${rate}%`, Notes: `${data.statuses.Completed} completed of ${data.total} appointments` });
  });
  let verifiedByMonth = new Map();
  verified.forEach(item => {
    let date = new Date(item.paymentCompletedAt || item.paymentVerifiedAt || item.updatedAt || item.createdAt || '');
    if (Number.isNaN(date.getTime())) return;
    let key = monthKey(date);
    verifiedByMonth.set(key, (verifiedByMonth.get(key) || 0) + Number(item.amount || 0));
  });
  [...verifiedByMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).forEach(([month, amount]) => {
    add('Monthly Verified Earnings', 'Month', { 'Appointment Date': month, Value: amount, 'Amount (PHP)': amount });
  });

  const csvCell = value => {
    let text = String(value ?? '');
    if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  let csv = '\uFEFF' + rows.map(row => columns.map((_, index) => csvCell(row[index] ?? '')).join(',')).join('\r\n');
  let blobUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  let link = document.createElement('a');
  link.href = blobUrl;
  link.download = `angelica-edralin-clinic-reports-${today}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  let message = document.getElementById('reportExportMessage');
  if (message) message.textContent = `Downloaded ${all.length} appointment records, ${registeredPatients.length} patient records, payment details, and analytics.`;
}

function renderAdminCalendar(all) {
  let month = window.adminScheduleMonth || new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let year = month.getFullYear();
  let monthIndex = month.getMonth();
  document.getElementById('scheduleMonth').textContent = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  let firstDay = new Date(year, monthIndex, 1).getDay();
  let days = new Date(year, monthIndex + 1, 0).getDate();
  let closures = read(K.closures, []);
  let entries = all.filter(item => item.date && item.date.slice(0, 7) === `${year}-${String(monthIndex + 1).padStart(2, '0')}` && ['Pending', 'Approved', 'Completed'].includes(item.status));
  let html = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, index) => `<div class="calendar-weekday${index === 0 ? ' calendar-sunday' : ''}">${day}</div>`).join('');
  for (let i = 0; i < firstDay; i++) html += `<div class="calendar-day calendar-empty${i === 0 ? ' calendar-sunday' : ''}"></div>`;
  for (let day = 1; day <= days; day++) {
    let key = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    let dayEntries = entries.filter(item => item.date === key).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    let holiday = PH_HOLIDAYS[key];
    let closure = closures.find(item => item.date === key);
    let sunday = new Date(`${key}T00:00:00`).getDay() === 0;
    let fullyBooked = dayEntries.length >= DAILY_APPOINTMENT_LIMIT;
    let visibleEntries = dayEntries.slice(0, fullyBooked ? 1 : 2);
    let label = closure?.label || holiday?.[0];
    html += `<div class="calendar-day${sunday ? ' calendar-sunday' : ''}${closure ? ' calendar-day-closed' : ''}${fullyBooked ? ' calendar-day-full' : ''}">
      <span class="calendar-date">${day}</span>
      ${label ? `<div class="admin-calendar-holiday" title="${esc(closure?.message || holiday?.[1] || label)}">${esc(label)}${closure ? ' - Closed' : ''}</div>` : ''}
      ${fullyBooked ? `<div class="calendar-full-note">Fully booked (${dayEntries.length}/${DAILY_APPOINTMENT_LIMIT})</div>` : ''}
      ${visibleEntries.map(item => {
        let title = `${item.patientName || 'Patient'} - ${item.procedure}${item.bracesType ? ` - ${item.bracesType}` : ''} - ${item.time || 'Time not set'} - ${item.status}`;
        return `<div class="calendar-event ${item.status === 'Approved' ? 'event-approved' : item.status === 'Completed' ? 'event-completed' : 'event-pending'}" title="${esc(title)}"><strong>${esc(item.time || 'TBD')} · ${esc(item.patientName || 'Patient')}</strong></div>`;
      }).join('')}
      ${!fullyBooked && dayEntries.length > visibleEntries.length ? `<small class="calendar-more-count">+${dayEntries.length - visibleEntries.length} more</small>` : ''}
      <button class="calendar-edit" type="button" data-edit-closure="${key}">${closure || holiday ? 'Edit closure' : 'Edit day'}</button>
    </div>`;
  }
  document.getElementById('adminCalendar').innerHTML = html;
  document.querySelectorAll('#adminCalendar [data-edit-closure]').forEach(button => {
    button.onclick = () => editClinicClosure(button.dataset.editClosure);
  });
}

function initClinicClosureEditor() {
  const dialog = document.getElementById('clinicClosureDialog');
  const form = document.getElementById('clinicClosureForm');
  if (!dialog || !form || form.dataset.initialized) return;
  form.dataset.initialized = 'true';

  const closeButton = document.getElementById('clinicClosureDialogClose');
  const cancelButton = document.getElementById('clinicClosureCancel');
  const reopenButton = document.getElementById('clinicClosureReopen');
  const saveButton = document.getElementById('clinicClosureSave');
  const labelInput = document.getElementById('clinicClosureLabel');
  const messageInput = document.getElementById('clinicClosureNotice');
  const editorStatus = document.getElementById('clinicClosureEditorStatus');
  const saveClosures = async (date, nextClosures, successMessage) => {
    saveButton.disabled = true;
    reopenButton.disabled = true;
    editorStatus.textContent = 'Saving closure to MySQL…';
    editorStatus.classList.remove('error');
    try {
      const saved = await write(K.closures, nextClosures);
      if (!saved) throw new Error('Closure could not be confirmed in MySQL. Check the database connection and try again.');
      const isClosed = nextClosures.some(item => item.date === date);
      let autoRejected = 0;
      if (isClosed) {
        const appointments = appts();
        const updatedAppointments = appointments.map(item => {
          if (item.date !== date || !['Pending', 'Approved'].includes(item.status)) return item;
          autoRejected += 1;
          return { ...item, status: 'Rejected', rejectionReason: 'clinic_closure', patientNotice: '', patientNoticeAt: '', patientNotifiedAt: '', updatedAt: new Date().toISOString() };
        });
        if (autoRejected) {
          const appointmentsSaved = await write(K.appointments, updatedAppointments);
          if (!appointmentsSaved) {
            await write(K.appointments, appointments);
            throw new Error('The closure was saved, but affected appointments could not be marked rejected. Check the database connection and save the closure again.');
          }
        }
      }
      renderAdminCalendar(appts());
      dialog.close();
      const affected = appts().filter(item => item.date === date && ['Pending', 'Approved'].includes(item.status)).length;
      msg('clinicClosureMessage', successMessage(autoRejected || affected, autoRejected));
    } catch (error) {
      editorStatus.textContent = error.message || 'Could not save the clinic closure.';
      editorStatus.classList.add('error');
    } finally {
      saveButton.disabled = false;
      reopenButton.disabled = false;
    }
  };

  closeButton?.addEventListener('click', () => dialog.close());
  cancelButton?.addEventListener('click', () => dialog.close());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const date = dialog.dataset.date;
    const label = labelInput.value.trim();
    const message = messageInput.value.trim();
    if (!date || !label || !message) return;
    const updated = read(K.closures, []).filter(item => item.date !== date);
    updated.push({ date, label, message, updatedAt: new Date().toISOString(), updatedBy: session()?.userId || '' });
    saveClosures(date, updated, (affected, autoRejected) => `Closure saved to MySQL and the patient calendar. ${autoRejected} appointment${autoRejected === 1 ? '' : 's'} automatically marked rejected with the clinic closure reason. Staff can notify affected patients from the appointment actions; no email was sent.`);
  });
  reopenButton?.addEventListener('click', () => {
    const date = dialog.dataset.date;
    if (!date || !confirm(`Reopen ${dateText(date)} and remove its closure from the patient calendar?`)) return;
    const updated = read(K.closures, []).filter(item => item.date !== date);
    saveClosures(date, updated, () => 'Date reopened and saved to MySQL. It is available again in the patient calendar.');
  });
}

function editClinicClosure(date) {
  const dialog = document.getElementById('clinicClosureDialog');
  if (!dialog) return msg('clinicClosureMessage', 'The calendar closure editor is unavailable on this page.', true);
  const existing = read(K.closures, []).find(item => item.date === date);
  const holiday = PH_HOLIDAYS[date];
  dialog.dataset.date = date;
  document.getElementById('clinicClosureDialogDate').textContent = dateText(date);
  document.getElementById('clinicClosureLabel').value = existing?.label || holiday?.[0] || '';
  document.getElementById('clinicClosureNotice').value = existing?.message || (existing ? '' : `The clinic is closed on ${dateText(date)}${holiday ? ` for ${holiday[0]}` : ''}. Please choose another appointment date.`);
  document.getElementById('clinicClosureEditorStatus').textContent = '';
  document.getElementById('clinicClosureEditorStatus').classList.remove('error');
  document.getElementById('clinicClosureReopen').hidden = !existing;
  document.getElementById('clinicClosureSave').textContent = existing ? 'Save changes' : 'Save closure';
  dialog.showModal();
}

function clinicClosureNotice(date) {
  let closure = read(K.closures, []).find(item => item.date === date);
  return closure ? `<div class="clinic-closure-notice"><strong>${esc(closure.label || 'Clinic closed')}:</strong> ${esc(closure.message)}</div>` : '';
}

async function update(id, changes, successMessage = 'Appointment updated successfully.') {
  let l = appts();
  let i = l.findIndex(a => a.id === id);

  if (i < 0) return false;

  l[i] = {
    ...l[i],
    ...changes,
    updatedAt: new Date().toISOString()
  };

  const saved = await write(K.appointments, l);
  if (!saved) {
    msg('adminActionMessage', 'Could not save this change. Please try again.', true);
    return false;
  }

  msg('adminActionMessage', successMessage);

  renderAdmin();
  return true;
}

function initClinicChat(role, patient = null) {
  let launcher = document.getElementById('chatLauncher');
  let panel = document.getElementById('clinicChat');
  let form = document.getElementById('chatForm');
  let field = document.getElementById('chatText');
  if (!launcher || !panel || !form || !field) return;

  let activePatientEmail = role === 'patient' ? patient.email : '';
  let activePatientName = role === 'patient' ? patient.name : '';
  let channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('orthodent-clinic-chat') : null;
  const refresh = () => renderClinicChat(role, activePatientEmail);
  window.refreshClinicChat = refresh;

  launcher.onclick = () => {
    panel.hidden = !panel.hidden;
    launcher.setAttribute('aria-expanded', String(!panel.hidden));
    if (role === 'admin' && !activePatientEmail) {
      let contacts = chatPatients();
      activePatientEmail = contacts[0]?.email || '';
      activePatientName = contacts[0]?.name || '';
    }
    refresh();
    if (!panel.hidden) field.focus();
  };
  document.getElementById('chatClose').onclick = () => {
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
  };

  form.onsubmit = async event => {
    event.preventDefault();
    let text = field.value.trim();
    if (!text) return;
    if (role === 'admin' && !activePatientEmail) return;
    let selectedPatient = role === 'patient'
      ? patient
      : chatPatients().find(item => item.email === activePatientEmail);
    if (!selectedPatient) return;
    let entry = {
      id: `m${Date.now()}${Math.random().toString(16).slice(2, 8)}`,
      patientEmail: selectedPatient.email,
      patientName: selectedPatient.name,
      from: role,
      text,
      createdAt: new Date().toISOString()
    };
    const saved = await write(K.chatMessages, [...chatMessages(), entry]);
    if (!saved) return;
    field.value = '';
    refresh();
    channel?.postMessage({ type: 'message', id: entry.id });
  };

  document.getElementById('chatContacts')?.addEventListener('click', event => {
    let button = event.target.closest('[data-chat-email]');
    if (!button) return;
    activePatientEmail = button.dataset.chatEmail;
    activePatientName = button.dataset.chatName;
    refresh();
  });

  window.addEventListener('storage', event => {
    if (event.key === K.chatMessages) refresh();
  });
  if (channel) channel.onmessage = refresh;
  refresh();
}

function chatMessages() {
  return read(K.chatMessages, []).filter(item =>
    item && typeof item.text === 'string' && item.patientEmail
  );
}

function chatPatients() {
  return users()
    .filter(user => user.role === 'patient' && user.email)
    .map(user => ({ email: user.email, name: user.name || user.email }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function patientEmailContacts() {
  let contacts = new Map();
  users().filter(user => user.role === 'patient' && user.email).forEach(user => {
    let email = String(user.email).trim();
    contacts.set(email.toLowerCase(), { id: user.id || '', email, name: user.name || email });
  });
  appts().filter(appointment => appointment.email).forEach(appointment => {
    let email = String(appointment.email).trim();
    let key = email.toLowerCase();
    let contact = contacts.get(key);
    if (!contact) {
      contacts.set(key, {
        id: appointment.userId || '',
        email,
        name: appointment.patientName || email
      });
    } else if (!contact.id && appointment.userId) {
      contact.id = appointment.userId;
    }
  });
  return [...contacts.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function renderClinicChat(role, activePatientEmail) {
  let messagesEl = document.getElementById('chatMessages');
  if (!messagesEl) return;
  let allMessages = chatMessages();
  if (role === 'admin') {
    let contacts = chatPatients();
    let contactList = document.getElementById('chatContacts');
    let selected = contacts.find(item => item.email === activePatientEmail);
    if (contactList) {
      contactList.innerHTML = contacts.length
        ? contacts.map(item => {
            let latest = [...allMessages].reverse().find(message => message.patientEmail === item.email);
            return `<button type="button" class="chat-contact ${item.email === activePatientEmail ? 'active' : ''}" data-chat-email="${esc(item.email)}" data-chat-name="${esc(item.name)}"><strong>${esc(item.name)}</strong><small>${esc(latest?.text || item.email)}</small></button>`;
          }).join('')
        : '<p class="muted chat-empty">No patient accounts yet.</p>';
    }
    let selectedName = document.getElementById('chatSelectedPatient');
    if (selectedName) selectedName.textContent = selected ? `Conversation with ${selected.name}` : 'Select a patient to start a conversation.';
  }

  let view = role === 'patient'
    ? allMessages.filter(item => item.patientEmail === activePatientEmail)
    : allMessages.filter(item => item.patientEmail === activePatientEmail);
  messagesEl.innerHTML = view.length
    ? view.map(item => `<article class="chat-message ${item.from === role ? 'mine' : 'theirs'}"><div>${esc(item.text)}</div><time>${item.from === role ? 'You' : role === 'admin' ? esc(item.patientName) : 'Clinic'} · ${new Date(item.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time></article>`).join('')
    : `<p class="muted chat-empty">${role === 'admin' && !activePatientEmail ? 'Choose a patient to view messages.' : 'No messages yet. Start the conversation.'}</p>`;
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderPayments(all) {
  let b = document.getElementById('adminPayments');

  b.innerHTML = all.length
    ? all.map(a => `
      <tr>
        <td>${esc(a.patientName)}</td>
        <td>
          ${esc(a.procedure)}${a.bracesType ? `<br><span class="tiny muted">${esc(a.bracesType)}</span>` : ''}<br>
          <span class="tiny muted">${dateText(a.date)}</span>
        </td>
        <td>${esc(a.method)}</td>
        <td>${money(patientSubmittedAmountFor(a))}</td>
        <td>${a.paymentProof ? `<button class="table-action" type="button" data-proof="${esc(a.id)}">View proof</button>` : '<span class="tiny muted">Not provided</span>'}</td>
        <td>
          <span class="payment-pill ${pclass(a.paymentStatus)}">
            ${esc(a.paymentStatus)}
          </span>
        </td>
        <td>
          ${
            a.procedure === 'Braces' && a.bracesType && a.paymentStatus === 'Completed'
              ? '<span class="tiny muted">Completed</span>'
              : Object.hasOwn(PROCEDURE_PAYMENT_ESTIMATES, a.procedure)
                ? procedurePaidToDateFor(a) >= procedurePaymentTotalFor(a)
                  ? '<span class="tiny muted">Paid in full</span>'
                  : ['Partial', 'Verified', 'Completed'].includes(a.paymentStatus) || a.paymentReceivedAmount != null
                    ? '<span class="tiny payment-action-state">Not completed</span>'
                  : `<div class="appointment-actions"><button class="appointment-action-toggle" type="button" aria-label="Show payment actions for ${esc(a.patientName || 'patient')}" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"></circle><circle cx="12" cy="12" r="1.6"></circle><circle cx="19" cy="12" r="1.6"></circle></svg></button><div class="appointment-action-menu" role="group" aria-label="Procedure payment actions" hidden><button class="table-action action-menu-item action-complete" data-pay="${esc(a.id)}" data-payment-type="Downpayment"><svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="m8 12 2.5 2.5L16 9"></path></svg><span>Record downpayment</span></button><button class="table-action action-menu-item action-complete" data-pay="${esc(a.id)}" data-payment-type="Full payment"><svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="m8 12 2.5 2.5L16 9"></path></svg><span>Record full payment</span></button></div></div>`
              : a.paymentStatus === 'Completed'
                ? '<span class="tiny muted">Completed</span>'
              : a.procedure === 'Braces' && a.bracesType && (['Partial', 'Verified'].includes(a.paymentStatus) || a.paymentReceivedAmount != null)
                ? '<span class="tiny payment-action-state">Not completed</span>'
              : a.procedure === 'Braces' && a.bracesType
                ? `<div class="appointment-actions"><button class="appointment-action-toggle" type="button" aria-label="Show payment actions for ${esc(a.patientName || 'patient')}" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"></circle><circle cx="12" cy="12" r="1.6"></circle><circle cx="19" cy="12" r="1.6"></circle></svg></button><div class="appointment-action-menu" role="group" aria-label="Braces payment actions" hidden><button class="table-action action-menu-item action-complete" data-pay="${esc(a.id)}" data-payment-type="Downpayment"><svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="m8 12 2.5 2.5L16 9"></path></svg><span>Downpayment completed</span></button><button class="table-action action-menu-item action-complete" data-pay="${esc(a.id)}" data-payment-type="Full payment"><svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="m8 12 2.5 2.5L16 9"></path></svg><span>Full payment completed</span></button></div></div>`
                : `<button class="table-action" data-pay="${esc(a.id)}">Mark completed</button>`
          }
        </td>
      </tr>
    `).join('')
    : '<tr><td colspan="7" class="empty-cell">No payment records yet.</td></tr>';

  renderPatientBraceBalances(all);
  renderOtherProcedureBalances(all);

  b.querySelectorAll('.appointment-action-toggle').forEach(button => {
    button.onclick = () => toggleAppointmentActionMenu(button);
  });

  b.querySelectorAll('[data-pay]').forEach(btn => {
    btn.onclick = async () => {
      let appointment = appts().find(item => item.id === btn.dataset.pay);
      if (!appointment) return;

      let paymentType = btn.dataset.paymentType || '';
      let isBracesPaymentChoice = appointment.procedure === 'Braces' && Boolean(appointment.bracesType) && Boolean(paymentType);
      let isProcedurePaymentChoice = Object.hasOwn(PROCEDURE_PAYMENT_ESTIMATES, appointment.procedure) && Boolean(paymentType);
      let amount = Number(appointment.amount || 0);
      let procedurePaymentUpdates = {};
      let bracesPaymentUpdates = {};
      if (isProcedurePaymentChoice) {
        let submittedAmount = patientSubmittedAmountFor(appointment);
        let paid = procedurePaidToDateFor(appointment);
        let listedFullPayment = Number(PROCEDURE_PAYMENT_ESTIMATES[appointment.procedure] || 0);
        let total = Number(appointment.procedurePaymentTotal || 0);
        if (paymentType === 'Full payment' && paid <= 0) {
          let requiredFullPayment = Math.max(total, listedFullPayment);
          if (submittedAmount !== requiredFullPayment) {
            return showStaffPaymentNotice(`Full payment for ${appointment.procedure} must equal the displayed amount of ${money(requiredFullPayment)}. The patient submitted ${money(submittedAmount)}. No payment was recorded.`, 'Payment option does not match');
          }
          total = requiredFullPayment;
        } else if (!total) {
          let suggestedTotal = listedFullPayment;
          let totalValue = await requestStaffPaymentAmount('Confirm procedure fee', `Patient-submitted amount received: ${money(submittedAmount)}. Confirm the clinic's total fee only; the patient's amount received will stay ${money(submittedAmount)}. Published estimate maximum: ${money(listedFullPayment)}.`, String(suggestedTotal), 'Clinic-confirmed total fee (PHP)');
          if (totalValue === null) return;
          total = Number(totalValue);
          if (!Number.isFinite(total) || total <= 0) return showStaffPaymentNotice('Enter a valid clinic-confirmed total fee greater than zero.');
        }
        let balance = Math.max(0, total - paid);
        if (balance <= 0) return showStaffPaymentNotice('This procedure balance is already paid in full.', 'Payment already complete');
        if (paid <= 0) {
          amount = submittedAmount;
        } else if (paymentType === 'Full payment') {
          amount = balance;
        } else {
          let value = await requestStaffPaymentAmount('Record downpayment', `Enter the additional amount received for ${appointment.procedure}. Clinic-confirmed total: ${money(total)}. Remaining balance: ${money(balance)}.`, String(appointment.amount || ''), 'Additional amount received (PHP)');
          if (value === null) return;
          amount = Number(value);
        }
        if (!Number.isFinite(amount) || amount <= 0 || amount > balance) {
          return showStaffPaymentNotice(`Enter an amount greater than zero and no more than the remaining balance (${money(balance)}).`);
        }
        let nextPaid = paid + amount;
        procedurePaymentUpdates = {
          procedurePaymentTotal: total,
          procedurePaidToDate: nextPaid,
          procedurePaymentHistory: [...(Array.isArray(appointment.procedurePaymentHistory) ? appointment.procedurePaymentHistory : []), { type: paymentType, amount, createdAt: new Date().toISOString() }],
          paymentStatus: nextPaid >= total ? 'Completed' : 'Partial'
        };
      }
      if (!isProcedurePaymentChoice && appointment.paymentStatus !== 'Verified') {
        let submittedAmount = patientSubmittedAmountFor(appointment);
        let alreadyPaid = isBracesPaymentChoice
          ? Number(appointment.bracesPaidToDate ?? (paymentIsComplete(appointment.paymentStatus) ? submittedAmount : 0))
          : 0;
        if (isBracesPaymentChoice && alreadyPaid <= 0) {
          amount = submittedAmount;
        } else {
          let suggestedAmount = Number(appointment.amount || amount);
          let value = await requestStaffPaymentAmount(
            isBracesPaymentChoice ? `Record additional ${paymentType.toLowerCase()}` : 'Record payment received',
            isBracesPaymentChoice ? `Enter the additional ${paymentType.toLowerCase()} received for ${appointment.bracesType || 'this braces treatment'} in PHP.` : 'Enter the amount received in PHP to mark this payment completed.',
            String(suggestedAmount || '')
          );
          if (value === null) return;
          amount = Number(value);
        }

        if (!Number.isFinite(amount) || amount <= 0) {
          return showStaffPaymentNotice('Enter a valid amount received greater than zero.');
        }
        if (isBracesPaymentChoice) {
          const fullPaymentTotal = Number(appointment.bracesPaymentTotal || appointment.bracesEstimatedPriceMax || 0);
          if (paymentType === 'Full payment' && alreadyPaid <= 0 && fullPaymentTotal > 0 && amount !== fullPaymentTotal) {
            return showStaffPaymentNotice(`Full payment for ${appointment.bracesType} must equal the displayed amount of ${money(fullPaymentTotal)}. The patient submitted ${money(amount)}. No payment was recorded.`, 'Payment option does not match');
          }
          let nextPaid = alreadyPaid + amount;
          bracesPaymentUpdates = {
            bracesPaidToDate: nextPaid,
            bracesPaymentHistory: [...(Array.isArray(appointment.bracesPaymentHistory) ? appointment.bracesPaymentHistory : []), { type: paymentType, amount, createdAt: new Date().toISOString() }],
            paymentStatus: paymentType === 'Full payment' ? 'Completed' : 'Partial'
          };
        }
      }

      update(btn.dataset.pay, {
        paymentStatus: procedurePaymentUpdates.paymentStatus || bracesPaymentUpdates.paymentStatus || 'Completed',
        paymentReceivedAmount: Number(appointment.paymentReceivedAmount ?? patientSubmittedAmountFor(appointment)),
        paymentCompletedAt: (procedurePaymentUpdates.paymentStatus || bracesPaymentUpdates.paymentStatus || 'Completed') === 'Completed' ? new Date().toISOString() : appointment.paymentCompletedAt || '',
        ...procedurePaymentUpdates,
        ...bracesPaymentUpdates,
        ...(isBracesPaymentChoice ? { bracesPaymentOption: paymentType } : {})
      });
    };
  });

  b.querySelectorAll('[data-proof]').forEach(btn => {
    btn.onclick = () => openPaymentProof(btn.dataset.proof);
  });
}

function renderOtherProcedureBalances(all) {
  let body = document.getElementById('adminProcedureBalances');
  if (!body) return;
  let rows = all.filter(item => {
    if (!Object.hasOwn(PROCEDURE_PAYMENT_ESTIMATES, item.procedure)) return false;
    let total = procedurePaymentTotalFor(item);
    let paid = procedurePaidToDateFor(item);
    return total - paid > 0;
  });
  if (!rows.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty-cell">No outstanding non-braces procedure balances.</td></tr>';
    return;
  }
  body.innerHTML = rows.map(item => {
    let total = procedurePaymentTotalFor(item);
    let paid = procedurePaidToDateFor(item);
    let balance = Math.max(0, total - paid);
    let status = balance <= 0 ? 'Paid in full' : paid > 0 ? 'Balance due' : 'Unpaid';
    let totalLabel = item.procedurePaymentTotal ? 'Clinic-confirmed total' : 'Published estimate maximum';
    return `<tr><td><strong>${esc(item.patientName || 'Patient')}</strong><br><span class="tiny muted">${esc(item.email || '')}</span></td><td>${esc(item.procedure)}</td><td>${dateText(item.date)}</td><td>${money(total)}<br><span class="tiny muted">${totalLabel}</span></td><td>${money(paid)}</td><td><strong class="balance-amount">${money(balance)}</strong><br><span class="tiny muted">${status}</span></td></tr>`;
  }).join('');
}

function renderPatientBraceBalances(all) {
  let body = document.getElementById('adminPatientBalances');
  if (!body) return;

  let bracePlans = all.filter(item => item.procedure === 'Braces' && item.bracesType);
  if (!bracePlans.length) {
    body.innerHTML = '<tr><td colspan="5" class="empty-cell">No braces balances yet.</td></tr>';
    return;
  }

  let completedAdjustments = all.filter(item => item.procedure === 'Braces adjustment' && paymentIsComplete(item.paymentStatus));
  let rows = bracePlans.map(plan => {
    let sameTreatment = candidate => candidate.userId === plan.userId && candidate.bracesType === plan.bracesType && candidate.procedure === 'Braces';
    let treatmentTime = item => String(item.createdAt || item.date || '');
    let relatedAdjustments = completedAdjustments.filter(adjustment => {
      if (adjustment.bracesPlanId) return adjustment.bracesPlanId === plan.id;
      if (adjustment.userId !== plan.userId || adjustment.bracesType !== plan.bracesType) return false;
      let candidates = bracePlans.filter(sameTreatment).filter(candidate => treatmentTime(candidate) <= treatmentTime(adjustment));
      if (!candidates.length) candidates = bracePlans.filter(sameTreatment);
      candidates.sort((a, b) => treatmentTime(b).localeCompare(treatmentTime(a)));
      return candidates[0]?.id === plan.id;
    });

    let estimated = BRACE_OPTIONS.find(option => option.name === plan.bracesType);
    let treatmentEstimate = Number(plan.bracesEstimatedPriceMax || estimated?.priceMax || plan.bracesEstimatedPriceMin || estimated?.priceMin || 0);
    let treatmentPaid = Number(plan.bracesPaidToDate ?? (paymentIsComplete(plan.paymentStatus) ? plan.amount : 0));
    let adjustmentPaid = relatedAdjustments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    let fullPaid = paymentIsComplete(plan.paymentStatus) && plan.bracesPaymentOption === 'Full payment';
    let paidToDate = treatmentPaid + adjustmentPaid;
    let estimatedBalance = fullPaid ? 0 : Math.max(0, treatmentEstimate - treatmentPaid - adjustmentPaid);

    if (estimatedBalance <= 0) return '';
    return `<tr><td><strong>${esc(plan.patientName || 'Patient')}</strong><br><span class="tiny muted">${esc(plan.email || '')}</span></td><td>${esc(plan.bracesType)}</td><td>${money(treatmentEstimate)}</td><td>${money(paidToDate)}</td><td><strong class="balance-amount">${money(estimatedBalance)}</strong></td></tr>`;
  });

  let outstandingRows = rows.filter(Boolean);
  body.innerHTML = outstandingRows.length ? outstandingRows.join('') : '<tr><td colspan="5" class="empty-cell">No outstanding braces balances.</td></tr>';
}

function initPatientContacts() {
  let list = document.getElementById('patientContactsList');
  if (!list || list.dataset.initialized) return;
  list.dataset.initialized = 'true';
  if (window.emailjs && !EMAILJS_CONFIG.publicKey.startsWith('YOUR_')) {
    window.emailjs.init({ publicKey: EMAILJS_CONFIG.publicKey });
  }

  const render = () => {
    let patients = patientEmailContacts();
    list.innerHTML = patients.length
      ? patients.map(patient => {
          let key = encodeURIComponent(patient.email);
          let patientUser = users().find(user => String(user.email || '').toLowerCase() === patient.email.toLowerCase());
          let today = dateKey(new Date());
          return `<article class="patient-contact-row"><div class="patient-contact-identity"><strong>${esc(patient.name)}</strong><span>${esc(patient.email)}</span></div><button class="patient-contact-email" type="button" data-contact-compose="${key}" aria-expanded="false">Email</button><form class="patient-email-compose" data-contact-form="${key}" data-patient-id="${esc(patientUser?.id || '')}" data-patient-email="${esc(patient.email)}" data-patient-name="${esc(patient.name)}" hidden><label>Subject<input name="subject" required maxlength="160" placeholder="Enter an email subject"></label><label>Date to return<input name="returnDate" type="date" min="${today}" required></label><label>Message<textarea name="message" rows="4" required maxlength="4000" placeholder="Write your message"></textarea></label><div class="patient-appointment-preview"><strong>Your Appointment Details</strong><span data-appointment-date>Choose a return date to check bookings.</span><span data-appointment-time></span><span data-appointment-procedure></span></div><div class="patient-email-compose-actions"><button class="btn btn-primary btn-small" type="submit">Send email</button><span class="patient-email-status tiny muted" role="status" aria-live="polite"></span></div></form></article>`;
        }).join('')
      : '<p class="muted">No patient email contacts are available yet.</p>';
  };

  list.addEventListener('click', event => {
    let button = event.target.closest('[data-contact-compose]');
    if (!button) return;
    let form = list.querySelector(`[data-contact-form="${button.dataset.contactCompose}"]`);
    if (!form) return;
    form.hidden = !form.hidden;
    button.setAttribute('aria-expanded', String(!form.hidden));
  });

  const appointmentsForDate = (form, date) => appts()
    .filter(item => item.date === date && item.status !== 'Rejected' && (
      (form.dataset.patientId && item.userId === form.dataset.patientId) ||
      String(item.email || '').trim().toLowerCase() === String(form.dataset.patientEmail || '').toLowerCase()
    ))
    .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));

  list.addEventListener('change', event => {
    let dateInput = event.target.closest('input[name="returnDate"]');
    if (!dateInput) return;
    let form = dateInput.closest('[data-contact-form]');
    if (!form) return;
    let dateLine = form.querySelector('[data-appointment-date]');
    let timeLine = form.querySelector('[data-appointment-time]');
    let procedureLine = form.querySelector('[data-appointment-procedure]');
    let matching = appointmentsForDate(form, dateInput.value);
    if (!matching.length) {
      dateLine.textContent = 'Appointment Date: No appointment on this date';
      timeLine.textContent = 'Appointment Time: —';
      procedureLine.textContent = 'Dental Procedure: —';
      return;
    }
    dateLine.textContent = `Appointment Date: ${dateText(dateInput.value)}`;
    timeLine.textContent = `Appointment Time: ${matching.map(item => item.time || 'Time not set').join(', ')}`;
    procedureLine.textContent = `Dental Procedure: ${[...new Set(matching.map(item => item.procedure || 'Dental appointment'))].join(', ')}`;
  });

  list.addEventListener('submit', async event => {
    let form = event.target.closest('[data-contact-form]');
    if (!form) return;
    event.preventDefault();
    let status = form.querySelector('.patient-email-status');
    let submit = form.querySelector('[type="submit"]');
    if (!window.emailjs) {
      status.textContent = 'EmailJS did not load. Check your internet connection.';
      status.classList.add('error');
      return;
    }
    if (Object.values(EMAILJS_CONFIG).some(value => value.startsWith('YOUR_'))) {
      status.textContent = 'Add your EmailJS public key, service ID, and template ID in app.js.';
      status.classList.add('error');
      return;
    }
    let fields = new FormData(form);
    let staffMessage = String(fields.get('message') || '').trim();
    let returnDate = String(fields.get('returnDate') || '');
    let returnDateFormatted = dateText(returnDate);
    let matchingAppointments = appointmentsForDate(form, returnDate);
    let appointmentDate = matchingAppointments.length ? returnDateFormatted : 'No appointment on this date';
    let appointmentTime = matchingAppointments.map(item => item.time || 'Time not set').join(', ') || '—';
    let dentalProcedure = [...new Set(matchingAppointments.map(item => item.procedure || 'Dental appointment'))].join(', ') || '—';
    let recipient = String(form.dataset.patientEmail || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      status.textContent = 'This patient account does not have a valid email address.';
      status.classList.add('error');
      return;
    }
    submit.disabled = true;
    status.classList.remove('error');
    status.textContent = 'Sending…';
    try {
      await window.emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templateId, {
        to_name: form.dataset.patientName,
        patient_name: form.dataset.patientName,
        // The EmailJS template's To Email field must be {{to_email}}.
        to_email: recipient,
        // The current template's Reply To field uses {{email}}.
        email: recipient,
        subject: String(fields.get('subject') || '').trim(),
        title: String(fields.get('subject') || '').trim(),
        return_date: returnDateFormatted,
        clinic_closure_date: returnDateFormatted,
        closure_date: returnDateFormatted,
        reason_for_closure: staffMessage,
        closure_reason: staffMessage,
        appointment_date: appointmentDate,
        appointment_time: appointmentTime,
        dental_procedure: dentalProcedure,
        message: `${staffMessage}\n\nDate to return: ${returnDateFormatted}\n\nYour Appointment Details\nAppointment Date: ${appointmentDate}\nAppointment Time: ${appointmentTime}\nDental Procedure: ${dentalProcedure}`
      });
      status.textContent = `Email accepted by EmailJS for ${recipient}.`;
      form.reset();
      form.hidden = true;
      let toggle = list.querySelector(`[data-contact-compose="${form.dataset.contactForm}"]`);
      toggle?.setAttribute('aria-expanded', 'false');
    } catch (error) {
      console.error('EmailJS send failed:', error);
      status.textContent = `Email could not be sent${error?.text ? `: ${error.text}` : '. Check the EmailJS service and template recipient.'}`;
      status.classList.add('error');
    } finally {
      submit.disabled = false;
    }
  });

  render();
  window.addEventListener('storage', event => {
    if (event.key === K.users || event.key === K.appointments) render();
  });
}

function initPaymentProofDialog() {
  let dialog = document.getElementById('paymentProofDialog');
  if (!dialog || dialog.dataset.initialized) return;
  dialog.dataset.initialized = 'true';
  document.getElementById('paymentProofClose').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    let image = document.getElementById('paymentProofImage');
    image.removeAttribute('src');
    image.hidden = true;
    document.getElementById('paymentProofError').hidden = true;
  });
}

function openPaymentProof(id) {
  let appointment = appts().find(item => String(item.id) === String(id));
  let dialog = document.getElementById('paymentProofDialog');
  let image = document.getElementById('paymentProofImage');
  let error = document.getElementById('paymentProofError');
  if (!appointment?.paymentProof || !dialog || !image || !error) return;

  error.hidden = true;
  image.hidden = false;
  image.onerror = () => {
    image.hidden = true;
    error.hidden = false;
  };
  image.src = appointment.paymentProof;
  if (!dialog.open) dialog.showModal();
}

function bars(id, entries) {
  let el = document.getElementById(id);

  if (!entries.length) {
    el.innerHTML = '<p class="muted tiny">No records available yet.</p>';
    return;
  }

  let max = Math.max(1, ...entries.map(x => x[1]));

  el.innerHTML = entries.map(([name, val]) => `
    <div class="bar-row">
      <span>${esc(name)}</span>
      <div class="bar-track">
        <div class="bar-fill" style="width:${Math.max(1, val / max * 100)}%"></div>
      </div>
      <span class="bar-value">${val}</span>
    </div>
  `).join('');
}

function earningsChart(entries) {
  let el = document.getElementById('paymentChart');
  if (!entries.length) {
    el.innerHTML = '<p class="muted tiny">No records available yet.</p>';
    return;
  }

  const chartPeso = value => String.fromCharCode(8369) + Number(value || 0).toLocaleString('en-PH', { maximumFractionDigits: 0 });
  const width = 640, height = 300, left = 48, right = 620, top = 32, bottom = 224;
  const max = Math.max(1, ...entries.map(([, value]) => value));
  const scale = Math.ceil(max / 4) || 1;
  const axisMax = scale * 4;
  const step = (right - left) / entries.length;
  const barWidth = Math.min(42, step * .48);
  const centers = entries.map((_, index) => left + step * (index + .5));
  const points = entries.map(([, value], index) => `${centers[index]},${bottom - (value / axisMax) * (bottom - top) - 8}`);
  const linePath = points.map((point, index) => `${index ? 'L' : 'M'} ${point}`).join(' ');
  const grid = Array.from({ length: 5 }, (_, index) => {
    const value = axisMax - index * scale;
    const y = top + index * (bottom - top) / 4;
    return `<g class="payment-chart-gridline"><line x1="${left}" y1="${y}" x2="${right}" y2="${y}"/><text x="${left - 9}" y="${y + 4}" text-anchor="end">${chartPeso(value)}</text></g>`;
  }).join('');
  const bars = entries.map(([name, value], index) => {
    const x = centers[index] - barWidth / 2;
    const barHeight = Math.max(3, value / axisMax * (bottom - top));
    const y = bottom - barHeight;
    const depth = 8;
    const label = name.length > 15 ? `${name.slice(0, 13)}...` : name;
    return `<g class="payment-chart-bar" tabindex="0" role="img" aria-label="${esc(name)}: ${chartPeso(value)} earnings" title="${esc(name)}: ${chartPeso(value)} earnings"><polygon class="payment-bar-side" points="${x},${y} ${x + depth},${y - depth} ${x + barWidth + depth},${y - depth} ${x + barWidth},${y}"/><polygon class="payment-bar-top" points="${x},${y} ${x + depth},${y - depth} ${x + depth},${bottom - depth} ${x},${bottom}"/><rect class="payment-bar-front" x="${x + depth}" y="${y - depth}" width="${barWidth}" height="${barHeight}" rx="2"/><text class="payment-bar-label" x="${centers[index] + depth / 2}" y="${bottom + 20}" text-anchor="middle">${esc(label)}</text></g>`;
  }).join('');
  const markers = entries.map(([name, value], index) => {
    const x = centers[index];
    const y = bottom - (value / axisMax) * (bottom - top) - 8;
    return `<g class="payment-chart-point"><circle cx="${x}" cy="${y}" r="5"/><text x="${x}" y="${y - 13}" text-anchor="middle">${chartPeso(value)}</text><title>${esc(name)}: ${chartPeso(value)} earnings</title></g>`;
  }).join('');
  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  el.innerHTML = `<div class="payment-chart-summary"><span>Verified and completed payments</span><strong>${chartPeso(total)} total earnings</strong></div><svg class="payment-method-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="3D bar and line chart showing monthly earnings from completed payments">${grid}<line class="payment-chart-axis" x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}"/>${bars}<path class="payment-chart-line-shadow" d="${linePath}"/><path class="payment-chart-line" d="${linePath}"/>${markers}</svg>`;
}
function monthlyColumns(entries) {
  let el = document.getElementById('monthlyChart');

  if (!entries.length) {
    el.innerHTML = '<p class="muted tiny">No records available yet.</p>';
    return;
  }

  let max = Math.max(1, ...entries.map(([, value]) => value));
  let label = month => month === 'Unknown'
    ? 'Unknown'
    : new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });

  el.innerHTML = `
    <div class="monthly-column-chart" aria-label="Monthly appointment booking totals">
      ${entries.map(([month, value]) => `
        <div class="monthly-column-group" title="${esc(label(month))}: ${value} bookings">
          <strong class="monthly-column-total">${value}</strong>
          <div class="monthly-column-track">
            <div class="monthly-column-fill" style="height:${Math.max(4, value / max * 145)}px"></div>
          </div>
          <span class="monthly-column-label">${esc(label(month))}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function statusColumns(appointments) {
  let el = document.getElementById('statusChart');
  let statuses = ['Pending', 'Approved', 'Rejected', 'Completed'];

  if (!appointments.length) {
    el.innerHTML = '<p class="muted tiny">No records available yet.</p>';
    return;
  }

  let monthNames = [...new Set(appointments.map(a => a.date ? a.date.slice(0, 7) : 'Unknown'))]
    .sort((a, b) => a === 'Unknown' ? 1 : b === 'Unknown' ? -1 : a.localeCompare(b))
    .slice(-6);
  let counts = Object.fromEntries(statuses.map(status => [status, Object.fromEntries(monthNames.map(month => [month, 0]))]));

  appointments.forEach(appointment => {
    let status = statuses.includes(appointment.status) ? appointment.status : 'Pending';
    let month = appointment.date ? appointment.date.slice(0, 7) : 'Unknown';
    if (counts[status][month] !== undefined) counts[status][month] += 1;
  });

  let totals = statuses.map(status => monthNames.reduce((sum, month) => sum + counts[status][month], 0));
  let max = Math.max(1, ...totals);
  let label = month => month === 'Unknown'
    ? 'Unknown date'
    : new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });

  el.innerHTML = `
    <div class="status-column-chart" aria-label="Appointment counts by status, stacked by month">
      <div class="status-column-legend">
        ${monthNames.map((month, index) => `<span><i class="status-legend-swatch month-color-${index}"></i>${esc(label(month))}</span>`).join('')}
      </div>
      <div class="status-column-plot">
        ${statuses.map((status, index) => `
          <div class="status-column-group" title="${status}: ${totals[index]} appointments">
            <strong class="status-column-total">${totals[index]}</strong>
            <div class="status-column-stack" style="height:${Math.max(3, totals[index] / max * 150)}px">
              ${monthNames.map((month, monthIndex) => counts[status][month] ? `
                <span class="status-column-segment month-color-${monthIndex}" style="height:${counts[status][month] / totals[index] * 100}%" title="${esc(label(month))}: ${counts[status][month]}"></span>
              ` : '').join('')}
            </div>
            <span class="status-column-label">${status}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function procedureBars(appointments) {
  let el = document.getElementById('procedureChart');

  if (!appointments.length) {
    el.innerHTML = '<p class="muted tiny">No records available yet.</p>';
    return;
  }

  let procedures = {};

  appointments.forEach(appointment => {
    let procedure = appointment.procedure || 'Unknown';
    procedures[procedure] = (procedures[procedure] || 0) + 1;
  });

  let entries = Object.entries(procedures)
    .sort((a, b) => b[1] - a[1]).slice(0, 8);
  let max = Math.max(1, ...entries.map(([, total]) => total));

  el.innerHTML = `
    <div class="analytics-procedure-bars" aria-label="Appointment requests by dental procedure">
      ${entries.map(([name, total], index) => `<div class="analytics-procedure-row"><span title="${esc(name)}">${esc(name)}</span><div><i class="procedure-color-${index % 5}" style="width:${total / max * 100}%"></i></div><strong>${total}</strong></div>`).join('')}
    </div>
  `;
}

function renderAnalytics(all) {
  if (typeof window.renderClinicAnalytics === 'function') return window.renderClinicAnalytics(all);
  const filter = document.getElementById('analyticsMonthFilter');
  const monthKeys = [...new Set(all.map(item => item.date?.slice(0, 7)).filter(key => /^\d{4}-\d{2}$/.test(key)))].sort();
  const priorSelection = filter?.value || 'all';
  if (filter) {
    filter.innerHTML = `<option value="all">All months</option>${monthKeys.map(key => `<option value="${key}">${new Date(`${key}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</option>`).join('')}`;
    filter.value = priorSelection === 'all' || monthKeys.includes(priorSelection) ? priorSelection : 'all';
  }

  const selectedMonth = filter?.value || 'all';
  const selectedLabel = selectedMonth === 'all'
    ? 'All months'
    : new Date(`${selectedMonth}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const appointments = selectedMonth === 'all'
    ? all
    : all.filter(item => item.date?.slice(0, 7) === selectedMonth);
  const total = appointments.length;
  const pending = appointments.filter(item => item.status === 'Pending').length;
  document.getElementById('analyticsTotal').textContent = total;
  document.getElementById('analyticsTotalNote').textContent = selectedLabel;
  document.getElementById('analyticsPending').textContent = pending;
  document.getElementById('analyticsPendingNote').textContent = `${total ? (pending / total * 100).toFixed(1) : '0'}% of selected total`;

  const procedureCounts = new Map();
  const weekdayCounts = new Map(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => [day, 0]));
  appointments.forEach(item => {
    const name = item.procedure || 'Unknown';
    procedureCounts.set(name, (procedureCounts.get(name) || 0) + 1);
    if (item.date) {
      const date = new Date(`${item.date.slice(0, 10)}T12:00:00`);
      if (!Number.isNaN(date.getTime())) {
        const weekday = date.toLocaleDateString(undefined, { weekday: 'long' });
        weekdayCounts.set(weekday, (weekdayCounts.get(weekday) || 0) + 1);
      }
    }
  });
  const topProcedure = [...procedureCounts].sort((a, b) => b[1] - a[1])[0];
  const topDay = [...weekdayCounts].sort((a, b) => b[1] - a[1])[0];
  const datedTotal = [...weekdayCounts.values()].reduce((sum, count) => sum + count, 0);
  document.getElementById('analyticsTopProcedure').textContent = topProcedure?.[0] || '—';
  document.getElementById('analyticsTopProcedureNote').textContent = `${topProcedure?.[1] || 0} requests · ${selectedLabel}`;
  document.getElementById('analyticsTopDay').textContent = datedTotal ? topDay[0] : '—';
  document.getElementById('analyticsTopDayNote').textContent = `${datedTotal ? topDay[1] : 0} appointments · ${selectedLabel}`;

  procedureBars(appointments);
  renderAnalyticsWeekdays(weekdayCounts);
  renderAnalyticsStatus(appointments);

  if (selectedMonth === 'all') {
    const monthlyCounts = new Map();
    all.forEach(item => {
      const key = /^\d{4}-\d{2}$/.test(item.date?.slice(0, 7)) ? item.date.slice(0, 7) : 'Unknown';
      monthlyCounts.set(key, (monthlyCounts.get(key) || 0) + 1);
    });
    monthlyLineChart([...monthlyCounts.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-6));
    setAnalyticsInsight('monthlyInsight', monthlyCounts.size ? `${monthlyCounts.size} month${monthlyCounts.size === 1 ? '' : 's'} of booking history shown. Choose a month to see its daily booking pattern.` : 'No appointment records are available yet.');
  } else {
    const daysInMonth = new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)), 0).getDate();
    const dailyCounts = new Map(Array.from({ length: daysInMonth }, (_, index) => [`${selectedMonth}-${String(index + 1).padStart(2, '0')}`, 0]));
    appointments.forEach(item => {
      const key = item.date?.slice(0, 10);
      if (dailyCounts.has(key)) dailyCounts.set(key, dailyCounts.get(key) + 1);
    });
    monthlyLineChart([...dailyCounts.entries()], selectedMonth);
    const peakDay = [...dailyCounts].sort((a, b) => b[1] - a[1])[0];
    setAnalyticsInsight('monthlyInsight', total ? `Peak booking day: ${Number(peakDay[0].slice(-2))} ${selectedLabel} (${peakDay[1]} appointment${peakDay[1] === 1 ? '' : 's'}).` : `No appointment records for ${selectedLabel}.`);
  }

  const topProcedureShare = topProcedure && total ? Math.round(topProcedure[1] / total * 100) : 0;
  setAnalyticsInsight('procedureInsight', topProcedure ? `Most requested: ${topProcedure[0]} (${topProcedure[1]} of ${total}, ${topProcedureShare}%).` : `No procedure requests for ${selectedLabel}.`);
  setAnalyticsInsight('weekdayInsight', datedTotal ? `Busiest weekday: ${topDay[0]} (${topDay[1]} appointment${topDay[1] === 1 ? '' : 's'}).` : `No dated appointments for ${selectedLabel}.`);
  const statusCounts = ['Pending', 'Approved', 'Completed', 'Rejected'].map(status => [status, appointments.filter(item => item.status === status).length]).sort((a, b) => b[1] - a[1]);
  const topStatus = statusCounts[0];
  setAnalyticsInsight('statusInsight', total ? `Most common status: ${topStatus[0]} (${topStatus[1]} of ${total}, ${Math.round(topStatus[1] / total * 100)}%).` : `No appointment statuses for ${selectedLabel}.`);
}

function setAnalyticsInsight(id, text) {
  const insight = document.getElementById(id);
  if (insight) insight.textContent = text;
}

function monthlyLineChart(entries, selectedMonth = 'all') {
  let host = document.getElementById('monthlyChart');
  if (!entries.length) { host.innerHTML = '<p class="muted tiny">No records available yet.</p>'; return; }
  let max = Math.max(0, ...entries.map(([, count]) => count));
  let rawStep = Math.max(max / 4, 0.25);
  let magnitude = 10 ** Math.floor(Math.log10(rawStep));
  let stepSize = [1, 2, 5, 10].map(value => value * magnitude).find(value => value >= rawStep) || magnitude * 10;
  let axisMax = Math.max(stepSize, Math.ceil(max / stepSize) * stepSize);
  let left = 42, right = 620, top = 24, bottom = 216;
  let step = (right - left) / entries.length;
  let x = index => left + step * (index + .5);
  let y = value => bottom - value / axisMax * (bottom - top);
  let yTicks = Array.from({ length: Math.round(axisMax / stepSize) + 1 }, (_, index) => index * stepSize);
  let grid = yTicks.map(value => {
    let gy = y(value);
    let formatted = Number.isInteger(value) ? value : Number(value.toFixed(2));
    return `<g><line x1="${left}" y1="${gy}" x2="${right}" y2="${gy}"/><text x="${left - 10}" y="${gy + 4}" text-anchor="end">${formatted}</text></g>`;
  }).join('');
  let points = entries.map(([, value], i) => `${x(i)},${y(value)}`).join(' ');
  const label = key => selectedMonth === 'all'
    ? key === 'Unknown' ? 'Unknown' : new Date(`${key}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short', year: '2-digit' })
    : String(Number(key.slice(-2)));
  const showAllLabels = selectedMonth === 'all';
  const lastIndex = entries.length - 1;
  const shouldShowDate = (key, index) => showAllLabels || index === 0 || index === lastIndex || Number(key.slice(-2)) % 5 === 0;
  host.innerHTML = `<svg class="analytics-monthly-svg" viewBox="0 0 640 250" role="img" aria-label="${selectedMonth === 'all' ? 'Monthly' : 'Daily'} appointment bookings chart"><g class="analytics-line-grid">${grid}</g><polyline points="${points}"/>${entries.map(([month, value], i) => `${value > 0 ? `<circle cx="${x(i)}" cy="${y(value)}" r="4"><title>${esc(month)}: ${value} appointments</title></circle><text class="analytics-line-value" x="${x(i)}" y="${y(value) - 12}" text-anchor="middle">${value}</text>` : ''}${shouldShowDate(month, i) ? `<text class="analytics-month-label" x="${x(i)}" y="242" text-anchor="middle">${esc(label(month))}</text>` : ''}`).join('')}<line class="analytics-line-axis" x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}"/></svg>`;
}

function renderAnalyticsWeekdays(weekdays) {
  let host = document.getElementById('weekdayChart');
  let entries = [...weekdays];
  let max = Math.max(1, ...entries.map(([, value]) => value));
  host.innerHTML = entries.some(([, value]) => value) ? `<div class="analytics-weekdays">${entries.map(([day, value]) => `<div class="analytics-weekday" title="${day}: ${value}"><strong>${value}</strong><span class="analytics-weekday-bar"><i style="height:${Math.max(3, value / max * 132)}px"></i></span><small>${day.slice(0, 3)}</small></div>`).join('')}</div>` : '<p class="muted tiny">No dated appointments available yet.</p>';
}

function renderAnalyticsStatus(appointments) {
  let host = document.getElementById('statusDistributionChart');
  let statuses = ['Completed', 'Approved', 'Rejected', 'Pending'];
  let colors = ['#159c91', '#318cf6', '#ff9c32', '#8963d4'];
  let counts = statuses.map(status => appointments.filter(item => item.status === status).length);
  let total = appointments.length;
  host.innerHTML = total ? `<div class="analytics-status-layout"><div class="analytics-donut" style="--donut:${statuses.map((status, i) => `${colors[i]} ${counts.slice(0, i).reduce((a, b) => a + b, 0) / total * 100}% ${counts.slice(0, i + 1).reduce((a, b) => a + b, 0) / total * 100}%`).join(', ')}"><span><strong>${total}</strong><small>Appointments</small></span></div><div class="analytics-status-legend">${statuses.map((status, i) => `<div><i style="--status-color:${colors[i]}"></i><span>${status}</span><strong>${counts[i]}</strong><small>${(counts[i] / total * 100).toFixed(1)}%</small></div>`).join('')}</div></div>` : '<p class="muted tiny">No records available yet.</p>';
}

function renderSuccessLineChart(appointments) {
  let host = document.getElementById('successLineChart');
  let now = new Date();
  let months = Array.from({ length: 6 }, (_, index) => {
    let month = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    let key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
    let records = appointments.filter(item => item.date && item.date.slice(0, 7) === key);
    let completed = records.filter(item => item.status === 'Completed').length;
    return {
      key,
      label: month.toLocaleDateString(undefined, { month: 'short' }),
      rate: records.length ? Math.round(completed / records.length * 100) : null,
      total: records.length,
      completed
    };
  });
  if (!months.some(month => month.total)) {
    host.innerHTML = '<p class="success-line-empty">Monthly completion trends will appear as appointments are recorded.</p>';
    return;
  }

  let x = index => 44 + index * 88;
  let y = rate => 130 - rate * 1.05;
  let segments = [];
  let segment = [];
  months.forEach((month, index) => {
    if (month.rate === null) {
      if (segment.length) segments.push(segment);
      segment = [];
    } else segment.push(`${x(index)},${y(month.rate)}`);
  });
  if (segment.length) segments.push(segment);

  host.innerHTML = `
    <svg viewBox="0 0 520 184" role="img" aria-label="Monthly appointment completion rate line graph">
      <g class="success-chart-grid">
        <line x1="44" y1="25" x2="484" y2="25"></line><line x1="44" y1="77.5" x2="484" y2="77.5"></line><line x1="44" y1="130" x2="484" y2="130"></line>
      </g>
      <g class="success-chart-axis-labels"><text x="6" y="29">100%</text><text x="15" y="81">50%</text><text x="25" y="134">0%</text></g>
      ${segments.map(points => `<polyline class="success-chart-line" points="${points.join(' ')}"></polyline>`).join('')}
      ${months.map((month, index) => `
        <text class="success-chart-month" x="${x(index)}" y="158" text-anchor="middle">${esc(month.label)}</text>
        ${month.rate === null ? '' : `<circle class="success-chart-point" cx="${x(index)}" cy="${y(month.rate)}" r="4"><title>${esc(month.label)}: ${month.rate}% (${month.completed}/${month.total})</title></circle>`}
      `).join('')}
    </svg>
  `;
}

