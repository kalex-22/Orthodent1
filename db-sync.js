/* Synchronizes clinic records with the XAMPP/MySQL API. Email delivery stays in EmailJS. */
(() => {
  const keys = [
    'orthodent_users_v1',
    'orthodent_staff_v1',
    'orthodent_admins_v1',
    'orthodent_appointments_v1',
    'orthodent_closures_v1',
    'orthodent_chat_messages_v1',
    'orthodent_activity_v1'
  ];
  const keySet = new Set(keys);
  const storage = window.localStorage;
  const nativeGet = Storage.prototype.getItem;
  const nativeSet = Storage.prototype.setItem;
  let writeQueue = Promise.resolve();
  let connected = false;

  const setStatus = (message, isError = false) => {
    let status = document.getElementById('databaseConnectionStatus');
    if (!status) {
      status = document.createElement('div');
      status.id = 'databaseConnectionStatus';
      status.setAttribute('role', 'status');
      status.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9999;max-width:min(420px,calc(100vw - 32px));padding:9px 13px;border:1px solid;border-radius:10px;font:12px/1.4 Arial,sans-serif;box-shadow:0 8px 24px #12354a20';
      document.body.append(status);
    }
    status.textContent = message;
    status.style.borderColor = isError ? '#e5a2a6' : '#8bc8b3';
    status.style.background = isError ? '#fff3f3' : '#effaf4';
    status.style.color = isError ? '#842d36' : '#236347';
  };

  const reportError = error => {
    console.error('Orthodent MySQL sync failed:', error);
    let message = error && error.message ? error.message : 'Unknown database error.';
    if (/failed to fetch|networkerror|load failed/i.test(message)) {
      message = 'Cannot reach the PHP API. Open this site through XAMPP Apache (http://localhost/orthodent_system), then start Apache and MySQL.';
    } else if (/json|unexpected token|not valid json/i.test(message)) {
      message = 'The PHP API did not return JSON. Serve the site through XAMPP Apache; Live Server cannot run api.php.';
    }
    window.orthodentDbLastError = message;
    setStatus(message, true);
  };

  const readResponse = async response => {
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      if (!response.ok) throw new Error(`The PHP API returned HTTP ${response.status}. Check the Apache and MySQL connection, then try again.`);
      throw new Error('The PHP API did not return JSON. Serve the site through XAMPP Apache; Live Server cannot run api.php.');
    }
  };

  const saveState = (key, value) => {
    writeQueue = writeQueue.catch(() => {}).then(async () => {
      const response = await fetch('api.php?action=save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value })
      });
      const result = await readResponse(response);
      if (!response.ok || !result.ok) throw new Error(result.error || `HTTP ${response.status}`);
      window.orthodentDbLastError = '';
      return true;
    }).catch(error => {
      reportError(error);
      throw error;
    });
    return writeQueue;
  };

  window.orthodentDbFlush = () => connected
    ? writeQueue.then(() => true, () => false)
    : Promise.resolve(false);
  window.orthodentRefreshClosures = async () => {
    const response = await fetch('api.php?action=closures', { cache: 'no-store' });
    const result = await readResponse(response);
    if (!response.ok || !result.ok || !Array.isArray(result.closures)) {
      throw new Error(result.error || `HTTP ${response.status}`);
    }
    nativeSet.call(storage, 'orthodent_closures_v1', JSON.stringify(result.closures));
    return result.closures;
  };
  Storage.prototype.setItem = function (key, value) {
    nativeSet.call(this, key, value);
    if (this !== storage || !keySet.has(String(key)) || !connected) return;
    try {
      saveState(String(key), JSON.parse(String(value))).catch(() => {});
    } catch (error) {
      reportError(error);
    }
  };

  window.orthodentDbReady = (async () => {
    try {
      const response = await fetch('api.php?action=load', { cache: 'no-store' });
      const result = await readResponse(response);
      if (!response.ok || !result.ok || !result.state) throw new Error(result.error || `HTTP ${response.status}`);

      const databaseHasRecords = Object.keys(result.state).length > 0;
      if (databaseHasRecords) {
        for (const key of keys) {
          nativeSet.call(storage, key, JSON.stringify(result.state[key] || []));
        }
      } else {
        // On first setup, copy existing same-origin browser records into MySQL.
        for (const key of keys) {
          const cached = nativeGet.call(storage, key);
          if (cached === null) continue;
          try { await saveState(key, JSON.parse(cached)); }
          catch { /* Keep cached data; the warning tells the user sync did not finish. */ }
        }
      }

      connected = true;
      document.getElementById('databaseConnectionStatus')?.remove();
      return true;
    } catch (error) {
      reportError(error);
      return false;
    }
  })();
})();
