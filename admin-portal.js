(() => {
  const keys = { session: 'orthodent_session_v1', staff: 'orthodent_staff_v1', users: 'orthodent_users_v1', appointments: 'orthodent_appointments_v1', activity: 'orthodent_activity_v1' };
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } };
  const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const date = value => value ? new Date(value).toLocaleString() : '—';
  const fmtDuration = ms => { if (!Number.isFinite(ms) || ms < 0) return '—'; const mins = Math.floor(ms / 60000); return `${Math.floor(mins / 60)}h ${mins % 60}m`; };

  document.addEventListener('DOMContentLoaded', async () => {
    const databaseReady = await window.orthodentDbReady;
    const session = JSON.parse(localStorage.getItem(keys.session) || 'null');
    if (!session || session.role !== 'administrator') { location.href = 'admin-login.html'; return; }
    const themeButtons = [...document.querySelectorAll('[data-theme-toggle]')];
    const applyTheme = theme => {
      const selectedTheme = theme === 'dark' ? 'dark' : 'light';
      document.documentElement.dataset.theme = selectedTheme;
      themeButtons.forEach(button => {
        const dark = selectedTheme === 'dark';
        button.setAttribute('aria-pressed', String(dark));
        button.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} mode`);
        button.title = `Switch to ${dark ? 'light' : 'dark'} mode`;
      });
    };
    applyTheme(localStorage.getItem('clinic_theme') || 'light');
    themeButtons.forEach(button => button.addEventListener('click', () => {
      const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('clinic_theme', nextTheme);
      applyTheme(nextTheme);
    }));
    const activityRetentionMessage = document.getElementById('activityRetentionMessage');
    const activityYearKey = 'orthodent_activity_retention_year_v1';
    const currentYear = new Date().getFullYear();
    const recordedYear = Number(localStorage.getItem(activityYearKey));
    if (!Number.isFinite(recordedYear) || recordedYear < 1) {
      localStorage.setItem(activityYearKey, String(currentYear));
    } else if (currentYear > recordedYear) {
      if (databaseReady) {
        const previousActivity = read(keys.activity);
        const retainedActivity = previousActivity.filter(item => {
          const activityDate = new Date(item.at);
          return item.imported === true || (!Number.isNaN(activityDate.getTime()) && activityDate.getFullYear() === currentYear);
        });
        const removedCount = previousActivity.length - retainedActivity.length;
        save(keys.activity, retainedActivity);
        if (await window.orthodentDbFlush?.()) {
          localStorage.setItem(activityYearKey, String(currentYear));
          activityRetentionMessage.textContent = `Annual cleanup completed for ${currentYear}. ${removedCount} record${removedCount === 1 ? '' : 's'} from previous years removed; current-year activity retained.`;
        } else {
          save(keys.activity, previousActivity);
          await window.orthodentDbFlush?.();
          activityRetentionMessage.textContent = 'Annual cleanup could not be saved to the database. It will retry next time the admin dashboard opens.';
        }
      } else {
        activityRetentionMessage.textContent = 'Annual cleanup is waiting for the database connection and will retry next time the admin dashboard opens.';
      }
    }
    const navLinks = [...document.querySelectorAll('.admin-dashboard .sidebar a.nav-item[href^="#"]')];
    const sections = navLinks
      .map(link => document.getElementById(link.hash.slice(1)))
      .filter(Boolean);
    const pageHeader = document.querySelector('.dashboard-main > .dash-top');
    const pageEyebrow = pageHeader?.querySelector('.eyebrow');
    const pageTitle = pageHeader?.querySelector('h1');
    const pageDescription = pageHeader?.querySelector('.muted');
    const showSection = (sectionId, updateHash = false) => {
      const activeSection = sections.some(section => section.id === sectionId) ? sectionId : 'staff';
      sections.forEach(section => { section.hidden = section.id !== activeSection; });
      if (pageHeader) pageHeader.hidden = false;
      const sectionHeadings = {
        analytics: ['ADMIN CONSOLE / ANALYTICS', 'Analytics dashboard', 'Appointment and clinic activity overview'],
        appointments: ['PATIENT SERVICES', 'Appointment management', 'Review patient bookings and appointment status.'],
        staff: ['ADMINISTRATION', 'Accounts & access', 'Manage staff access and review sign-in activity.'],
        patients: ['PATIENT DIRECTORY', 'Patient records', 'Review registered patient names and email addresses.'],
        activity: ['AUDIT', 'Account activity', 'Review admin, staff, and patient sign-in history.']
      };
      const [eyebrow, title, description] = sectionHeadings[activeSection] || sectionHeadings.staff;
      if (pageEyebrow) pageEyebrow.textContent = eyebrow;
      if (pageTitle) pageTitle.textContent = title;
      if (pageDescription) pageDescription.textContent = description;
      navLinks.forEach(link => {
        const active = link.hash === `#${activeSection}`;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      if (updateHash && location.hash !== `#${activeSection}`) {
        history.replaceState(null, '', `#${activeSection}`);
      }
    };
    navLinks.forEach(link => link.addEventListener('click', event => {
      event.preventDefault();
      showSection(link.hash.slice(1), true);
    }));
    window.addEventListener('hashchange', () => showSection(location.hash.slice(1)));
    showSection(location.hash.slice(1) || 'staff', true);

    const form = document.getElementById('adminStaffForm');
    const activityRoleFilter = document.getElementById('activityRoleFilter');
    const downloadActivityButton = document.getElementById('downloadActivityCsv');
    const importActivityInput = document.getElementById('importActivityCsv');
    const appointmentSearch = document.getElementById('adminAppointmentSearch');
    const appointmentStatus = document.getElementById('adminAppointmentStatus');
    const appointmentActionMessage = document.getElementById('adminAppointmentActionMessage');
    const appointmentRows = document.getElementById('adminAppointmentReviewRows');
    const appointmentActionButton = (appointment, action, label, icon, extraClass = '') => `<button class="table-action action-menu-item ${extraClass}" type="button" data-admin-appointment-action="${action}" data-appointment-id="${esc(appointment.id)}"><svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${label}</span></button>`;
    const renderAppointmentActions = appointment => {
      const status = appointment.status || 'Pending';
      const checkIcon = '<path d="m5 12 4 4L19 6"></path>';
      const noteIcon = '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"></path><path d="M14 2v6h6M8 13h8M8 17h8"></path>';
      const statusOptions = ['Pending', 'Approved', 'Rejected', 'Completed'].map(value => `<option value="${value}"${value === status ? ' selected' : ''}>${value}</option>`).join('');
      return `<div class="appointment-actions"><button class="appointment-action-toggle" type="button" aria-label="Show actions for ${esc(appointment.patientName || 'patient')}" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"></circle><circle cx="12" cy="12" r="1.6"></circle><circle cx="19" cy="12" r="1.6"></circle></svg></button><div class="appointment-action-menu admin-review-action-menu" role="group" aria-label="Appointment actions" hidden>${appointmentActionButton(appointment, 'note', appointment.note ? 'Edit patient note' : 'Add patient note', noteIcon)}${status === 'Approved' ? appointmentActionButton(appointment, 'complete', 'Mark completed', checkIcon, 'action-complete') : ''}<label class="admin-status-control">Update status<select data-admin-status-for="${esc(appointment.id)}">${statusOptions}</select></label><label class="admin-rejection-control" data-rejection-control-for="${esc(appointment.id)}"${status === 'Rejected' ? '' : ' hidden'}>Reason for rejection<select data-rejection-reason-for="${esc(appointment.id)}"><option value="">Choose a reason</option><option value="clinic_closure"${appointment.rejectionReason === 'clinic_closure' ? ' selected' : ''}>Clinic closure</option><option value="admin_note"${appointment.rejectionReason === 'admin_note' ? ' selected' : ''}>Admin note</option></select></label>${appointmentActionButton(appointment, 'set-status', 'Save status', checkIcon, 'action-approve')}</div></div>`;
    };
    const setAppointmentActionMessage = (message, error = false) => {
      if (!appointmentActionMessage) return;
      appointmentActionMessage.textContent = message;
      appointmentActionMessage.classList.toggle('error', error);
    };
    const closeAppointmentMenus = () => document.querySelectorAll('#adminAppointmentReviewRows .appointment-action-menu:not([hidden])').forEach(menu => {
      menu.hidden = true;
      menu.previousElementSibling?.setAttribute('aria-expanded', 'false');
    });
    const persistAppointmentChange = async (id, changes) => {
      const original = read(keys.appointments);
      const current = original.slice();
      const index = current.findIndex(item => String(item.id) === String(id));
      if (index < 0) throw new Error('This appointment could not be found. Refresh the page and try again.');
      current[index] = { ...current[index], ...changes, updatedAt: new Date().toISOString() };
      save(keys.appointments, current);
      const synced = await window.orthodentDbFlush?.();
      if (!synced) {
        save(keys.appointments, original);
        await window.orthodentDbFlush?.();
        throw new Error(window.orthodentDbLastError || 'The change could not be saved to the database.');
      }
      render();
    };
    let activityExportRows = [];
    const render = () => {
      const activity = read(keys.activity);
      const chronologicalActivity = activity.slice().sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
      const staff = read(keys.staff);
      document.getElementById('adminStaffRows').innerHTML = staff.length ? staff.map(person => {
        const lastLogin = [...activity].reverse().find(item => item.userId === person.id && item.event === 'login');
        return `<tr><td>${esc(person.name)}</td><td>${esc(person.username)}</td><td>${person.active === false ? 'Inactive' : 'Active'}</td><td>${date(lastLogin?.at)}</td><td><button class="btn btn-outline" data-staff-edit="${esc(person.id)}">Edit</button> <button class="btn btn-outline" data-staff-toggle="${esc(person.id)}">${person.active === false ? 'Activate' : 'Deactivate'}</button></td></tr>`;
      }).join('') : '<tr><td colspan="5" class="empty-cell">No staff accounts have been created.</td></tr>';

      const patientRecords = new Map();
      read(keys.users).filter(person => person.role === 'patient' && person.email).forEach(person => {
        const email = String(person.email).trim();
        patientRecords.set(email.toLowerCase(), { name: person.name || email, email });
      });
      read(keys.appointments).filter(appointment => appointment.email).forEach(appointment => {
        const email = String(appointment.email).trim();
        const key = email.toLowerCase();
        if (!patientRecords.has(key)) patientRecords.set(key, { name: appointment.patientName || email, email });
      });
      const patients = [...patientRecords.values()].sort((a, b) => a.name.localeCompare(b.name));
      document.getElementById('adminPatientRows').innerHTML = patients.length
        ? patients.map(person => `<tr><td>${esc(person.name)}</td><td>${esc(person.email)}</td></tr>`).join('')
        : '<tr><td colspan="2" class="empty-cell">No patient records are available yet.</td></tr>';

      const appointmentQuery = appointmentSearch.value.trim().toLowerCase();
      const selectedStatus = appointmentStatus.value;
      const allAppointments = read(keys.appointments).slice().sort((a, b) => {
        const aDate = `${a.date || ''} ${a.time || ''}`;
        const bDate = `${b.date || ''} ${b.time || ''}`;
        return bDate.localeCompare(aDate);
      });
      const visibleAppointments = allAppointments.filter(appointment => {
        const matchesStatus = selectedStatus === 'all' || (appointment.status || 'Pending') === selectedStatus;
        const searchable = `${appointment.patientName || ''} ${appointment.email || ''} ${appointment.procedure || ''} ${appointment.bracesType || ''} ${appointment.date || ''}`.toLowerCase();
        return matchesStatus && searchable.includes(appointmentQuery);
      });
      const statusClass = status => ({ Pending: 'status-pending', Approved: 'status-approved', Completed: 'status-completed', Rejected: 'status-rejected' }[status] || 'status-pending');
      const appointmentDate = value => {
        if (!value) return 'Date not set';
        const parsed = new Date(`${String(value).slice(0, 10)}T12:00:00`);
        return Number.isNaN(parsed.getTime()) ? esc(value) : parsed.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
      };
      document.getElementById('adminAppointmentReviewRows').innerHTML = visibleAppointments.length
        ? visibleAppointments.map(appointment => {
          const status = appointment.status || 'Pending';
          const procedure = [appointment.procedure || 'Dental appointment', appointment.bracesType].filter(Boolean).join(' · ');
          return `<tr><td><strong>${esc(appointment.patientName || 'Patient')}</strong><br><span class="tiny muted">${esc(appointment.email || 'No email provided')}</span></td><td>${esc(procedure)}</td><td>${appointmentDate(appointment.date)}${appointment.time ? `<br><span class="tiny muted">${esc(appointment.time)}</span>` : ''}</td><td><span class="status-pill ${statusClass(status)}">${esc(status)}</span></td><td>${renderAppointmentActions(appointment)}</td></tr>`;
        }).join('')
        : `<tr><td colspan="5" class="empty-cell">${allAppointments.length ? 'No appointments match these filters.' : 'No patient appointments have been recorded yet.'}</td></tr>`;

      const selectedRole = activityRoleFilter.value;
      const filteredActivity = activity
        .filter(item => selectedRole === 'all' || (item.role === 'administrator' ? 'admin' : item.role) === selectedRole)
        .slice()
        .reverse();
      const getActivityDuration = item => {
        if (item.event === 'logout') return fmtDuration(item.durationMs);
        if (item.event !== 'login') return '—';
        const roleKey = item.role === 'administrator' ? 'admin' : item.role;
        const identity = item.userId || item.email || item.username || item.name;
        const loginTime = new Date(item.at).getTime();
        const laterEvent = chronologicalActivity.find(entry => {
          const entryRole = entry.role === 'administrator' ? 'admin' : entry.role;
          const entryIdentity = entry.userId || entry.email || entry.username || entry.name;
          return entryRole === roleKey && entryIdentity === identity && new Date(entry.at).getTime() > loginTime && ['login', 'logout'].includes(entry.event);
        });
        if (laterEvent?.event === 'logout') return fmtDuration(laterEvent.durationMs);
        if (laterEvent?.event === 'login') return fmtDuration(new Date(laterEvent.at).getTime() - loginTime);
        return `In progress · ${fmtDuration(Date.now() - loginTime)}`;
      };
      activityExportRows = filteredActivity.map(item => {
        const role = item.role === 'administrator' ? 'Admin' : item.role === 'staff' ? 'Staff' : item.role === 'patient' ? 'Patient' : 'Unknown';
        return [item.id || '', item.userId || '', item.name || 'Account', item.username || item.email || '', role, item.event || '', item.at || '', Number.isFinite(Number(item.durationMs)) ? Number(item.durationMs) : '', date(item.at), getActivityDuration(item)];
      });
      document.getElementById('adminActivityRows').innerHTML = filteredActivity.length ? filteredActivity.map(item => {
        const duration = getActivityDuration(item);
        const role = item.role === 'administrator' ? 'Admin' : item.role === 'staff' ? 'Staff' : item.role === 'patient' ? 'Patient' : 'Unknown';
        const account = item.username || item.email || '';
        return `<tr><td>${esc(item.name || 'Account')}${account ? ` (${esc(account)})` : ''}</td><td>${role}</td><td>${esc(item.event)}</td><td>${date(item.at)}</td><td>${duration}</td></tr>`;
      }).join('') : `<tr><td colspan="5" class="empty-cell">${activity.length ? 'No activity for this role.' : 'No account activity recorded yet.'}</td></tr>`;
      window.renderClinicAnalytics?.(read(keys.appointments));
    };
    activityRoleFilter.addEventListener('change', render);
    downloadActivityButton.addEventListener('click', () => {
      const csvEscape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
      const rows = [['Record ID', 'User ID', 'Account name', 'Username or email', 'Role', 'Event', 'Timestamp (ISO)', 'Session duration (ms)', 'Time', 'Session duration'], ...activityExportRows];
      const csv = rows.map(row => row.map(csvEscape).join(',')).join('\r\n');
      const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `orthodent-account-activity-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    importActivityInput.addEventListener('change', async () => {
      const file = importActivityInput.files?.[0];
      if (!file) return;
      const message = activityRetentionMessage;
      try {
        const content = (await file.text()).replace(/^\uFEFF/, '');
        const csvRows = [];
        let row = [], value = '', quoted = false;
        for (let index = 0; index < content.length; index += 1) {
          const char = content[index];
          if (char === '"') {
            if (quoted && content[index + 1] === '"') { value += '"'; index += 1; }
            else quoted = !quoted;
          } else if (char === ',' && !quoted) {
            row.push(value); value = '';
          } else if ((char === '\n' || char === '\r') && !quoted) {
            if (char === '\r' && content[index + 1] === '\n') index += 1;
            row.push(value); value = '';
            if (row.some(cell => cell.trim())) csvRows.push(row);
            row = [];
          } else value += char;
        }
        if (value.length || row.length) { row.push(value); if (row.some(cell => cell.trim())) csvRows.push(row); }
        if (csvRows.length < 2) throw new Error('The selected CSV has no activity rows.');
        const headers = csvRows.shift().map(header => header.trim().toLowerCase());
        const get = (cells, ...names) => {
          const column = headers.findIndex(header => names.includes(header));
          return column < 0 ? '' : String(cells[column] ?? '').trim();
        };
        const parseDuration = value => {
          const numeric = Number(value);
          if (value && Number.isFinite(numeric)) return numeric;
          const match = String(value || '').match(/(\d+)\s*h(?:\s*(\d+)\s*m)?|(\d+)\s*m/i);
          return match ? Number(match[1] || 0) * 3600000 + Number(match[2] || match[3] || 0) * 60000 : undefined;
        };
        const makeId = () => window.crypto?.randomUUID?.() || `import-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const parseRole = value => ({ admin: 'administrator', administrator: 'administrator', staff: 'staff', patient: 'patient' }[value.toLowerCase()]);
        const imported = [];
        let skipped = 0;
        csvRows.forEach((cells, index) => {
          const role = parseRole(get(cells, 'role'));
          const event = get(cells, 'event').toLowerCase();
          const timestamp = get(cells, 'timestamp (iso)', 'timestamp', 'time');
          const parsedTimestamp = new Date(timestamp);
          if (!role || !['login', 'logout'].includes(event) || Number.isNaN(parsedTimestamp.getTime())) { skipped += 1; return; }
          const accountName = get(cells, 'account name', 'name') || 'Account';
          const usernameOrEmail = get(cells, 'username or email', 'username', 'email');
          const duration = parseDuration(get(cells, 'session duration (ms)', 'duration ms', 'session duration'));
          imported.push({
            id: get(cells, 'record id', 'id') || `${makeId()}-${index}`,
            userId: get(cells, 'user id') || '',
            name: accountName,
            ...(usernameOrEmail.includes('@') ? { email: usernameOrEmail } : { username: usernameOrEmail }),
            role,
            event,
            at: parsedTimestamp.toISOString(),
            ...(duration !== undefined && event === 'logout' ? { durationMs: duration } : {}),
            imported: true
          });
        });
        const currentActivity = read(keys.activity);
        const fingerprint = item => [item.role, item.event, item.at, item.email || item.username || '', item.name || '', item.durationMs ?? ''].join('|').toLowerCase();
        const knownIds = new Set(currentActivity.map(item => item.id).filter(Boolean));
        const knownRows = new Set(currentActivity.map(fingerprint));
        const additions = imported.filter(item => {
          const key = fingerprint(item);
          if (knownIds.has(item.id) || knownRows.has(key)) return false;
          knownIds.add(item.id); knownRows.add(key); return true;
        });
        save(keys.activity, [...currentActivity, ...additions]);
        const synced = await window.orthodentDbFlush?.();
        render();
        message.textContent = `${additions.length} activity record${additions.length === 1 ? '' : 's'} imported; ${skipped} invalid row${skipped === 1 ? '' : 's'} skipped.${synced ? '' : ' Database sync could not be confirmed.'}`;
      } catch (error) {
        message.textContent = `Could not import this CSV: ${error.message}`;
      } finally {
        importActivityInput.value = '';
      }
    });
    appointmentRows.addEventListener('change', event => {
      const statusSelect = event.target.closest('[data-admin-status-for]');
      if (!statusSelect) return;
      const reasonControl = appointmentRows.querySelector(`[data-rejection-control-for="${CSS.escape(statusSelect.dataset.adminStatusFor)}"]`);
      if (reasonControl) reasonControl.hidden = statusSelect.value !== 'Rejected';
    });

    appointmentRows.addEventListener('click', async event => {
      const toggle = event.target.closest('.appointment-action-toggle');
      if (toggle) {
        const menu = toggle.nextElementSibling;
        const wasOpen = menu && !menu.hidden;
        closeAppointmentMenus();
        if (!menu || wasOpen) return;
        menu.hidden = false;
        const rect = toggle.getBoundingClientRect();
        const menuRect = menu.getBoundingClientRect();
        menu.style.left = `${Math.max(8, Math.min(rect.right - menuRect.width, window.innerWidth - menuRect.width - 8))}px`;
        menu.style.top = `${Math.max(8, rect.bottom + menuRect.height < window.innerHeight ? rect.bottom + 5 : rect.top - menuRect.height - 5)}px`;
        toggle.setAttribute('aria-expanded', 'true');
        return;
      }

      const actionButton = event.target.closest('[data-admin-appointment-action]');
      if (!actionButton) {
        if (!event.target.closest('.appointment-actions')) closeAppointmentMenus();
        return;
      }

      const id = actionButton.dataset.appointmentId;
      const action = actionButton.dataset.adminAppointmentAction;
      const appointment = read(keys.appointments).find(item => String(item.id) === String(id));
      if (!appointment) return setAppointmentActionMessage('Appointment not found. Refresh the page and try again.', true);
      closeAppointmentMenus();
      actionButton.disabled = true;
      const noticeAt = new Date().toISOString();

      try {
        if (action === 'approve' || action === 'reject' || action === 'complete' || action === 'set-status') {
          const selectedStatus = action === 'set-status'
            ? appointmentRows.querySelector(`[data-admin-status-for="${CSS.escape(String(id))}"]`)?.value
            : ({ approve: 'Approved', reject: 'Rejected', complete: 'Completed' }[action]);
          if (!['Pending', 'Approved', 'Rejected', 'Completed'].includes(selectedStatus)) throw new Error('Choose a valid appointment status.');
          const rejectionReason = selectedStatus === 'Rejected'
            ? appointmentRows.querySelector(`[data-rejection-reason-for="${CSS.escape(String(id))}"]`)?.value
            : '';
          if (selectedStatus === 'Rejected' && !['clinic_closure', 'admin_note'].includes(rejectionReason)) throw new Error('Choose a reason for rejecting this appointment.');
          await persistAppointmentChange(id, { status: selectedStatus, rejectionReason, patientNotice: '', patientNoticeAt: '', patientNotifiedAt: '' });
          setAppointmentActionMessage(`Status updated to ${selectedStatus}. Staff can notify the patient from the staff dashboard.`);
          return;
        }

        if (action === 'note') {
          const note = prompt(`Add a note for ${appointment.patientName || 'the patient'}:`, appointment.note || 'Please contact the clinic if you have questions about your appointment.');
          if (note === null) return;
          const cleanNote = note.trim();
          if (!cleanNote) throw new Error('Enter a note before saving.');
          await persistAppointmentChange(id, { note: cleanNote, patientNotice: cleanNote, patientNoticeAt: noticeAt });
          setAppointmentActionMessage('Patient note saved and shown in the patient portal.');
          return;
        }

      } catch (error) {
        setAppointmentActionMessage(error.message || 'Could not update the appointment.', true);
      } finally {
        actionButton.disabled = false;
      }
    });
    document.addEventListener('click', event => {
      if (!event.target.closest('#adminAppointmentReviewRows .appointment-actions')) closeAppointmentMenus();
    });
    window.addEventListener('scroll', closeAppointmentMenus, true);
    window.addEventListener('resize', closeAppointmentMenus);

    appointmentSearch.addEventListener('input', render);
    appointmentStatus.addEventListener('change', render);

    form.addEventListener('submit', event => {
      event.preventDefault();
      const staff = read(keys.staff);
      const name = document.getElementById('staffName').value.trim();
      const username = document.getElementById('staffUsername').value.trim();
      const password = document.getElementById('staffPassword').value;
      const message = document.getElementById('adminStaffMessage');
      if (staff.some(person => person.username.toLowerCase() === username.toLowerCase())) {
        message.textContent = 'That username is already in use.';
        message.classList.add('error');
        return;
      }
      staff.push({ id: 's' + Date.now() + Math.random().toString(16).slice(2), name, username, password, active: true, createdAt: new Date().toISOString() });
      save(keys.staff, staff);
      form.reset();
      message.classList.remove('error');
      message.textContent = 'Staff account created.';
      render();
    });

    document.addEventListener('click', event => {
      const edit = event.target.closest('[data-staff-edit]');
      const toggle = event.target.closest('[data-staff-toggle]');
      if (edit) {
        const staff = read(keys.staff); const person = staff.find(item => item.id === edit.dataset.staffEdit); if (!person) return;
        const name = prompt('Staff display name:', person.name); if (name === null) return;
        const username = prompt('Staff username:', person.username); if (username === null) return;
        const password = prompt('New password (leave blank to keep current):', ''); if (password === null) return;
        if (staff.some(item => item.id !== person.id && item.username.toLowerCase() === username.trim().toLowerCase())) return alert('That username is already in use.');
        person.name = name.trim(); person.username = username.trim(); if (password) person.password = password; save(keys.staff, staff); render();
      } else if (toggle) {
        const staff = read(keys.staff); const person = staff.find(item => item.id === toggle.dataset.staffToggle); if (!person) return;
        person.active = person.active === false; save(keys.staff, staff); render();
      }
    });
    document.querySelector('[data-admin-logout]').addEventListener('click', async () => {
      const now = new Date().toISOString(); const activity = read(keys.activity);
      activity.push({ id: 'e' + Date.now(), userId: session.userId, username: session.username, name: session.name, role: 'administrator', event: 'logout', at: now, durationMs: Math.max(0, Date.now() - new Date(session.loginAt || now).getTime()) });
      save(keys.activity, activity); localStorage.removeItem(keys.session); await window.orthodentDbFlush?.(); location.href = 'admin-login.html';
    });
    window.addEventListener('storage', render);
    render();
    window.setInterval(render, 60000);
  });
})();
