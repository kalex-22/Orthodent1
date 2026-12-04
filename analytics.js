/* Shared month-filtered analytics renderer for staff and admin dashboards. */
(() => {
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  let latestAppointments = [];

  const setInsight = (id, text) => {
    const insight = document.getElementById(id);
    if (insight) insight.textContent = text;
  };
  const appointmentStatus = item => {
    const value = String(item.status || 'Pending').toLowerCase();
    const status = ['completed', 'approved', 'rejected', 'pending'].find(candidate => candidate === value);
    return status ? `${status[0].toUpperCase()}${status.slice(1)}` : 'Other';
  };

  const renderProcedureBars = appointments => {
    const host = document.getElementById('procedureChart');
    if (!host) return;
    if (!appointments.length) {
      host.innerHTML = '<p class="muted tiny">No records available yet.</p>';
      return;
    }
    const procedures = {};
    appointments.forEach(appointment => {
      const procedure = appointment.procedure || 'Unknown';
      procedures[procedure] = (procedures[procedure] || 0) + 1;
    });
    const entries = Object.entries(procedures).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const max = Math.max(1, ...entries.map(([, total]) => total));
    host.innerHTML = `<div class="analytics-procedure-bars" aria-label="Appointment requests by dental procedure">${entries.map(([name, total], index) => `<div class="analytics-procedure-row"><span title="${escapeHtml(name)}">${escapeHtml(name)}</span><div><i class="procedure-color-${index % 5}" style="width:${total / max * 100}%"></i></div><strong>${total}</strong></div>`).join('')}</div>`;
  };

  const renderWeekdays = weekdays => {
    const host = document.getElementById('weekdayChart');
    if (!host) return;
    const entries = [...weekdays];
    const max = Math.max(1, ...entries.map(([, value]) => value));
    host.innerHTML = entries.some(([, value]) => value)
      ? `<div class="analytics-weekdays">${entries.map(([day, value]) => `<div class="analytics-weekday" title="${day}: ${value}"><strong>${value}</strong><span class="analytics-weekday-bar"><i style="height:${Math.max(3, value / max * 132)}px"></i></span><small>${day.slice(0, 3)}</small></div>`).join('')}</div>`
      : '<p class="muted tiny">No dated appointments available yet.</p>';
  };

  const renderPie = appointments => {
    const host = document.getElementById('statusDistributionChart');
    if (!host) return;
    const statuses = ['Completed', 'Approved', 'Rejected', 'Pending', 'Other'];
    const colors = ['#159c91', '#438fe4', '#df7182', '#e5a33b', '#8798a2'];
    const counts = statuses.map(status => appointments.filter(item => appointmentStatus(item).toLowerCase() === status.toLowerCase()).length);
    const total = appointments.length;
    if (!total) {
      host.innerHTML = '<p class="muted tiny">No records available yet.</p>';
      return;
    }
    let covered = 0;
    const slices = counts.map((count, index) => {
      const start = covered / total * 100;
      covered += count;
      return `${colors[index]} ${start}% ${covered / total * 100}%`;
    });
    host.innerHTML = `<div class="analytics-status-layout"><div class="analytics-pie" role="img" aria-label="Appointment statuses: ${statuses.map((status, index) => `${status} ${counts[index]}`).join(', ')}" style="--pie:${slices.join(', ')}"></div><div class="analytics-status-legend">${statuses.map((status, index) => `<div><i style="--status-color:${colors[index]}"></i><span>${status}</span><strong>${counts[index]}</strong><small>${(counts[index] / total * 100).toFixed(1)}%</small></div>`).join('')}</div></div>`;
  };

  const renderLeadTime = appointments => {
    const host = document.getElementById('leadTimeChart');
    if (!host) return;
    const buckets = [
      { label: 'Same day', min: 0, max: 0 },
      { label: '1-3 days', min: 1, max: 3 },
      { label: '4-7 days', min: 4, max: 7 },
      { label: '8-14 days', min: 8, max: 14 },
      { label: '15+ days', min: 15, max: Infinity }
    ];
    const totals = buckets.map(() => 0);
    let usable = 0;
    appointments.forEach(item => {
      const submitted = item.createdAt ? new Date(item.createdAt) : null;
      const appointmentDay = /^\d{4}-\d{2}-\d{2}$/.test(item.date || '') ? Date.parse(`${item.date}T00:00:00Z`) : NaN;
      if (!submitted || Number.isNaN(submitted.getTime()) || Number.isNaN(appointmentDay)) return;
      const submittedKey = `${submitted.getFullYear()}-${String(submitted.getMonth() + 1).padStart(2, '0')}-${String(submitted.getDate()).padStart(2, '0')}`;
      const submittedDay = Date.parse(`${submittedKey}T00:00:00Z`);
      const days = Math.floor((appointmentDay - submittedDay) / 86400000);
      if (days < 0) return;
      const bucketIndex = buckets.findIndex(bucket => days >= bucket.min && days <= bucket.max);
      if (bucketIndex >= 0) { totals[bucketIndex] += 1; usable += 1; }
    });
    if (!usable) {
      host.innerHTML = '<p class="muted tiny">Submission timestamps and appointment dates are needed to show booking lead time.</p>';
      setInsight('leadTimeInsight', 'No records with valid request and appointment dates are available.');
      return;
    }
    const max = Math.max(1, ...totals);
    host.innerHTML = `<div class="analytics-histogram" role="img" aria-label="Booking lead-time histogram, ${usable} appointments with valid dates">${buckets.map((bucket, index) => `<div class="analytics-histogram-column" title="${bucket.label}: ${totals[index]} appointments"><strong>${totals[index]}</strong><span class="analytics-histogram-track"><i style="height:${Math.max(totals[index] ? 5 : 0, totals[index] / max * 132)}px"></i></span><small>${bucket.label}</small></div>`).join('')}</div>`;
    const peak = buckets[totals.indexOf(Math.max(...totals))];
    setInsight('leadTimeInsight', `${usable} appointments included. Most bookings were made ${peak.label.toLowerCase()} before the appointment.`);
  };

  const renderProcedureOutcomes = appointments => {
    const host = document.getElementById('procedureOutcomeChart');
    if (!host) return;
    const statuses = [
      { name: 'Completed', color: '#159c91' },
      { name: 'Approved', color: '#438fe4' },
      { name: 'Pending', color: '#e5a33b' },
      { name: 'Rejected', color: '#df7182' },
      { name: 'Other', color: '#8798a2' }
    ];
    const counts = new Map();
    appointments.forEach(item => {
      const name = item.procedure || 'Unknown';
      if (!counts.has(name)) counts.set(name, Object.fromEntries(statuses.map(status => [status.name, 0])));
      const status = appointmentStatus(item);
      counts.get(name)[status] += 1;
    });
    const entries = [...counts].map(([name, outcomes]) => ({ name, outcomes, total: Object.values(outcomes).reduce((sum, count) => sum + count, 0) })).sort((a, b) => b.total - a.total).slice(0, 6);
    if (!entries.length) {
      host.innerHTML = '<p class="muted tiny">No records available yet.</p>';
      setInsight('procedureOutcomeInsight', 'Status patterns will appear when appointments are available.');
      return;
    }
    host.innerHTML = `<div class="analytics-outcomes" role="group" aria-label="Appointment status by dental procedure">${entries.map(entry => `<div class="analytics-outcome-row"><span title="${escapeHtml(entry.name)}">${escapeHtml(entry.name)}</span><div class="analytics-outcome-track" role="img" aria-label="${escapeHtml(entry.name)}: ${statuses.map(status => `${status.name} ${entry.outcomes[status.name]}`).join(', ')}">${statuses.map(status => entry.outcomes[status.name] ? `<i style="--outcome-color:${status.color};width:${entry.outcomes[status.name] / entry.total * 100}%"></i>` : '').join('')}</div><strong>${entry.total}</strong></div>`).join('')}</div><div class="analytics-outcome-legend">${statuses.map(status => `<span><i style="--outcome-color:${status.color}"></i>${status.name}</span>`).join('')}</div>`;
    const highestRejectionShare = entries.map(entry => ({ ...entry, rejectionShare: entry.outcomes.Rejected / entry.total })).sort((a, b) => b.rejectionShare - a.rejectionShare)[0];
    const rejected = entries.reduce((sum, entry) => sum + entry.outcomes.Rejected, 0);
    setInsight('procedureOutcomeInsight', rejected
      ? `Among the ${entries.length} most requested procedures, ${highestRejectionShare.name} has the highest rejection share (${highestRejectionShare.outcomes.Rejected}/${highestRejectionShare.total}, ${Math.round(highestRejectionShare.rejectionShare * 100)}%). This shows a pattern, not its cause.`
      : `Showing the ${entries.length} most requested procedures. No rejected appointments are recorded in this group.`);
  };

  const calendarDayNumber = value => {
    const match = String(value || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86400000 : NaN;
  };

  const renderLeadTimeOutcome = appointments => {
    const host = document.getElementById('leadOutcomeChart');
    if (!host) return;
    const pairs = appointments.flatMap(item => {
      if (!item.createdAt || !item.date) return [];
      const created = new Date(item.createdAt);
      if (Number.isNaN(created.getTime())) return [];
      const bookedDay = calendarDayNumber(`${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`);
      const appointmentDay = calendarDayNumber(item.date);
      const leadTime = appointmentDay - bookedDay;
      if (!Number.isFinite(leadTime) || leadTime < 0) return [];
      return [{ leadTime, rejected: appointmentStatus(item) === 'Rejected' ? 1 : 0 }];
    });
    const count = pairs.length;
    if (count < 2) {
      host.innerHTML = '<p class="muted tiny">At least two valid booking and appointment dates are needed.</p>';
      setInsight('leadOutcomeInsight', `${count} valid appointment${count === 1 ? '' : 's'} available. More records are needed to calculate a correlation.`);
      return;
    }
    const meanLead = pairs.reduce((sum, item) => sum + item.leadTime, 0) / count;
    const meanRejected = pairs.reduce((sum, item) => sum + item.rejected, 0) / count;
    const covariance = pairs.reduce((sum, item) => sum + (item.leadTime - meanLead) * (item.rejected - meanRejected), 0);
    const leadVariance = pairs.reduce((sum, item) => sum + (item.leadTime - meanLead) ** 2, 0);
    const outcomeVariance = pairs.reduce((sum, item) => sum + (item.rejected - meanRejected) ** 2, 0);
    if (!leadVariance || !outcomeVariance) {
      host.innerHTML = '<div class="analytics-correlation-value"><small>Pearson correlation</small><strong>Not defined</strong></div>';
      setInsight('leadOutcomeInsight', `Correlation cannot be calculated from ${count} appointments because lead time or rejection outcome has no variation. This analysis does not establish cause and effect.`);
      return;
    }
    const correlation = Math.max(-1, Math.min(1, covariance / Math.sqrt(leadVariance * outcomeVariance)));
    const strength = Math.abs(correlation) < .1 ? 'negligible' : Math.abs(correlation) < .3 ? 'weak' : Math.abs(correlation) < .5 ? 'moderate' : Math.abs(correlation) < .7 ? 'strong' : 'very strong';
    const direction = correlation > .001 ? 'positive' : correlation < -.001 ? 'negative' : 'near-zero';
    host.innerHTML = `<div class="analytics-correlation-value ${correlation >= 0 ? 'correlation-positive' : 'correlation-negative'}"><small>Pearson correlation (r)</small><strong>${correlation.toFixed(2)}</strong><span>${strength} ${direction} relationship</span></div><div class="analytics-correlation-scale" aria-hidden="true"><i style="--correlation-position:${((correlation + 1) / 2 * 100).toFixed(1)}%"></i><div><span>-1</span><span>0</span><span>+1</span></div></div>`;
    setInsight('leadOutcomeInsight', `Correlation (r) = ${correlation.toFixed(2)}, ${strength}, based on ${count} appointments. Rejected = 1; other statuses = 0. Correlation does not prove cause and effect.`);
  };

  const renderRejectionCauses = appointments => {
    const host = document.getElementById('rejectionCauseChart');
    if (!host) return;
    const rejected = appointments.filter(item => appointmentStatus(item) === 'Rejected');
    const reasons = [
      { key: 'clinic_closure', label: 'Clinic closure', color: '#438fe4' },
      { key: 'admin_note', label: 'Admin note', color: '#df7182' },
      { key: 'unspecified', label: 'Not recorded', color: '#8798a2' }
    ];
    const counts = reasons.map(reason => rejected.filter(item => {
      const recorded = item.rejectionReason || 'unspecified';
      return recorded === reason.key;
    }).length);
    if (!rejected.length) {
      host.innerHTML = '<p class="muted tiny">No rejected appointments in this period.</p>';
      setInsight('rejectionCauseInsight', 'Rejection causes will appear when rejected appointments are recorded.');
      return;
    }
    const maximum = Math.max(1, ...counts);
    host.innerHTML = `<div class="analytics-cause-bars" role="group" aria-label="Rejection causes among ${rejected.length} rejected appointments">${reasons.map((reason, index) => `<div class="analytics-cause-row"><span>${reason.label}</span><div role="img" aria-label="${reason.label}: ${counts[index]} rejected appointments"><i style="--cause-color:${reason.color};width:${counts[index] ? counts[index] / maximum * 100 : 0}%"></i></div><strong>${counts[index]}</strong></div>`).join('')}</div>`;
    const highest = Math.max(...counts);
    const top = reasons.find((_, index) => counts[index] === highest);
    const share = Math.round(highest / rejected.length * 100);
    const unrecorded = counts[2];
    setInsight('rejectionCauseInsight', `Top cause: ${top.label} (${highest} of ${rejected.length} rejected, ${share}%).${unrecorded ? ` ${unrecorded} rejection${unrecorded === 1 ? ' has' : 's have'} no recorded reason.` : ''}`);
  };

  const renderIntegratedSummary = (appointments, selectedLabel, selectedMonth) => {
    const breakdownOutput = document.getElementById('analyticsSummaryBreakdown');
    if (!breakdownOutput) return;
    const period = document.getElementById('analyticsSummaryPeriod');
    const interpretation = document.getElementById('analyticsSummaryInterpretation');
    const actions = document.getElementById('analyticsSummaryActions');
    const total = appointments.length;
    if (period) period.textContent = `Combined clinic overview for ${selectedLabel}.`;
    if (!total) {
      breakdownOutput.textContent = `No appointments are recorded for ${selectedLabel}.`;
      if (interpretation) interpretation.textContent = 'There are no appointment patterns to review for this period yet.';
      if (actions) actions.innerHTML = '<li>Save each appointment date, service, decision, and reason if it is declined so this summary can show useful patterns.</li>'; 
      return;
    }

    const statusNames = ['Completed', 'Approved', 'Pending', 'Rejected', 'Other'];
    const statusCounts = Object.fromEntries(statusNames.map(name => [name, 0]));
    const procedures = new Map();
    const weekdays = new Map(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => [day, 0]));
    const trendBuckets = new Map();
    const leadBuckets = [
      { label: 'Same day', min: 0, max: 0, count: 0 },
      { label: '1–3 days', min: 1, max: 3, count: 0 },
      { label: '4–7 days', min: 4, max: 7, count: 0 },
      { label: '8–14 days', min: 8, max: 14, count: 0 },
      { label: '15+ days', min: 15, max: Infinity, count: 0 }
    ];
    const causeCounts = { clinic_closure: 0, admin_note: 0, unspecified: 0 };
    const outcomeByProcedure = new Map();
    let datedCount = 0;
    let leadTimeCount = 0;

    appointments.forEach(item => {
      const procedure = item.procedure || 'Unknown';
      const status = appointmentStatus(item);
      const dateKey = String(item.date || '').slice(0, 10);
      statusCounts[status] = (statusCounts[status] || 0) + 1;
      procedures.set(procedure, (procedures.get(procedure) || 0) + 1);
      if (!outcomeByProcedure.has(procedure)) outcomeByProcedure.set(procedure, Object.fromEntries(statusNames.map(name => [name, 0])));
      outcomeByProcedure.get(procedure)[status] += 1;
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        datedCount += 1;
        const appointmentDate = new Date(`${dateKey}T12:00:00`);
        const weekday = appointmentDate.toLocaleDateString(undefined, { weekday: 'long' });
        weekdays.set(weekday, (weekdays.get(weekday) || 0) + 1);
        const bucket = selectedMonth === 'all' ? dateKey.slice(0, 7) : dateKey;
        trendBuckets.set(bucket, (trendBuckets.get(bucket) || 0) + 1);
      }
      if (item.createdAt && dateKey) {
        const submitted = new Date(item.createdAt);
        if (!Number.isNaN(submitted.getTime())) {
          const bookedDay = calendarDayNumber(`${submitted.getFullYear()}-${String(submitted.getMonth() + 1).padStart(2, '0')}-${String(submitted.getDate()).padStart(2, '0')}`);
          const appointmentDay = calendarDayNumber(dateKey);
          const lead = appointmentDay - bookedDay;
          const bucket = leadBuckets.find(entry => lead >= entry.min && lead <= entry.max);
          if (bucket) { bucket.count += 1; leadTimeCount += 1; }
        }
      }
      if (status === 'Rejected') {
        const reason = ['clinic_closure', 'admin_note'].includes(item.rejectionReason) ? item.rejectionReason : 'unspecified';
        causeCounts[reason] += 1;
      }
    });

    const topProcedures = [...procedures.entries()].sort((a, b) => b[1] - a[1]);
    const topWeekdays = [...weekdays.entries()].filter(([, count]) => count).sort((a, b) => b[1] - a[1]);
    const trendEntries = [...trendBuckets.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const peakTrend = trendEntries.reduce((best, entry) => !best || entry[1] > best[1] ? entry : best, null);
    const peakLead = leadBuckets.reduce((best, entry) => entry.count > best.count ? entry : best, leadBuckets[0]);
    const rejectedTotal = statusCounts.Rejected || 0;
    const pendingTotal = statusCounts.Pending || 0;
    const rejectionPercent = Math.round(rejectedTotal / total * 100);
    const monthText = key => new Date(`${key}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    const trendName = key => selectedMonth === 'all' ? monthText(key) : `${Number(key.slice(-2))} ${selectedLabel}`;
    const topOutcomeProcedure = [...outcomeByProcedure.entries()]
      .map(([name, outcomes]) => ({ name, outcomes, total: Object.values(outcomes).reduce((sum, count) => sum + count, 0) }))
      .sort((a, b) => b.total - a.total);
    const highestRejectShare = topOutcomeProcedure
      .filter(entry => entry.total)
      .map(entry => ({ ...entry, share: entry.outcomes.Rejected / entry.total }))
      .sort((a, b) => b.share - a.share)[0];
    const sortedCauses = [
      ['clinic_closure', 'Clinic closure'],
      ['admin_note', 'Admin note'],
      ['unspecified', 'Not recorded']
    ].map(([key, label]) => ({ key, label, count: causeCounts[key] })).sort((a, b) => b.count - a.count);
    const statusBreakdown = statusNames.filter(name => statusCounts[name]).map(name => `${name}: ${statusCounts[name]}`).join(' · ') || 'No status counts';
    const procedureBreakdown = topProcedures.slice(0, 3).map(([name, count]) => `${name}: ${count} (${Math.round(count / total * 100)}%)`).join(' · ');
    const weekdayBreakdown = topWeekdays.slice(0, 3).map(([name, count]) => `${name}: ${count}`).join(' · ') || 'No valid appointment dates';
    const trendBreakdown = trendEntries.length
      ? `${trendEntries.length} ${selectedMonth === 'all' ? 'months' : 'days'} with appointments · peak ${trendName(peakTrend[0])}: ${peakTrend[1]}`
      : 'No valid appointment dates';
    const leadBreakdown = leadTimeCount
      ? `${leadBuckets.map(bucket => `${bucket.label}: ${bucket.count}`).join(' · ')} · ${leadTimeCount} valid dates`
      : 'No valid request timestamp and appointment-date pairs';
    const outcomeBreakdown = topOutcomeProcedure.slice(0, 3).map(entry => `${entry.name} (${statusNames.filter(name => entry.outcomes[name]).map(name => `${name} ${entry.outcomes[name]}`).join(', ')})`).join(' · ') || 'No procedure outcome data';
    const rejectionBreakdown = rejectedTotal
      ? sortedCauses.map(cause => `${cause.label}: ${cause.count}`).join(' · ')
      : 'No rejected appointments';

    const bookingTrendText = peakTrend
      ? `Bookings peaked in ${trendName(peakTrend[0])} with ${peakTrend[1]} requests, across ${trendEntries.length} active ${selectedMonth === 'all' ? 'months' : 'days'}.`
      : 'Appointment dates are not available to show booking patterns.';
    const bookingWindowText = leadTimeCount
      ? `Most patients booked ${peakLead.label.toLowerCase()} before their appointment (${peakLead.count} of ${leadTimeCount} dated requests).`
      : 'There are not enough booking and appointment dates to show when patients book.';
    breakdownOutput.textContent = `${total} appointment requests for ${selectedLabel}. ${bookingTrendText} Most requested services: ${procedureBreakdown || 'No service data recorded'}. Busiest days: ${weekdayBreakdown}. Current status: ${statusBreakdown}. ${bookingWindowText} Results by service: ${outcomeBreakdown}. Reasons appointments were declined: ${rejectionBreakdown}.`;
    if (interpretation) {
      const leadingService = topProcedures[0];
      const busiestDay = topWeekdays[0];
      const leadInsight = leadingService ? `${leadingService[0]} is the most requested service` : 'Service demand is not available yet';
      const dayInsight = busiestDay ? `, and ${busiestDay[0]} has the most appointments` : '';
      interpretation.textContent = `${leadInsight}${dayInsight}. ${pendingTotal} requests still need a decision; ${rejectedTotal} were declined (${rejectionPercent}% of requests). ${rejectedTotal ? `${sortedCauses[0].label} is the most common recorded reason for a decline.` : 'No requests were declined in this period.'}`;
    }
    if (actions) {
      const nextSteps = [];
      nextSteps.push(pendingTotal ? `Review ${pendingTotal} requests waiting for a decision and update patients.` : 'No requests are waiting for a decision. Keep appointment records up to date.');
      if (topProcedures[0]) nextSteps.push(`Plan staff time and supplies for ${topProcedures[0][0]}, the most requested service.`);
      if (topWeekdays[0]) nextSteps.push(`Check that enough staff and appointment slots are available on ${topWeekdays[0][0]}.`);
      if (rejectedTotal && sortedCauses[0].key === 'clinic_closure') nextSteps.push('Tell patients about clinic closures early and offer another appointment date.');
      else if (rejectedTotal && sortedCauses[0].key === 'admin_note') nextSteps.push('Review why appointments are declined and make the reasons clear and consistent.');
      else if (rejectedTotal) nextSteps.push('Record a clear reason whenever an appointment is declined.');
      if (leadTimeCount < 10) nextSteps.push('Keep booking and appointment dates up to date so patterns become clearer over time.');
      actions.innerHTML = nextSteps.map(action => `<li>${escapeHtml(action)}</li>`).join('');
    }
  };

  const renderBookings = (entries, selectedMonth = 'all') => {
    const host = document.getElementById('monthlyChart');
    if (!host) return;
    if (!entries.length) {
      host.innerHTML = '<p class="muted tiny">No records available yet.</p>';
      return;
    }
    const max = Math.max(0, ...entries.map(([, count]) => count));
    const rawStep = Math.max(max / 4, 0.25);
    const magnitude = 10 ** Math.floor(Math.log10(rawStep));
    const stepSize = [1, 2, 5, 10].map(value => value * magnitude).find(value => value >= rawStep) || magnitude * 10;
    const axisMax = Math.max(stepSize, Math.ceil(max / stepSize) * stepSize);
    const left = 42, right = 620, top = 24, bottom = 216;
    const step = (right - left) / entries.length;
    const x = index => left + step * (index + .5);
    const y = value => bottom - value / axisMax * (bottom - top);
    const yTicks = Array.from({ length: Math.round(axisMax / stepSize) + 1 }, (_, index) => index * stepSize);
    const grid = yTicks.map(value => {
      const gy = y(value);
      const formatted = Number.isInteger(value) ? value : Number(value.toFixed(2));
      return `<g><line x1="${left}" y1="${gy}" x2="${right}" y2="${gy}"/><text x="${left - 10}" y="${gy + 4}" text-anchor="end">${formatted}</text></g>`;
    }).join('');
    const points = entries.map(([, value], index) => `${x(index)},${y(value)}`).join(' ');
    const label = key => selectedMonth === 'all'
      ? key === 'Unknown' ? 'Unknown' : new Date(`${key}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short', year: '2-digit' })
      : String(Number(key.slice(-2)));
    const showAllLabels = selectedMonth === 'all';
    const lastIndex = entries.length - 1;
    const shouldShowDate = (key, index) => showAllLabels || index === 0 || index === lastIndex || Number(key.slice(-2)) % 5 === 0;
    host.innerHTML = `<svg class="analytics-monthly-svg" viewBox="0 0 640 250" role="img" aria-label="${selectedMonth === 'all' ? 'Monthly' : 'Daily'} appointment bookings chart"><g class="analytics-line-grid">${grid}</g><polyline points="${points}"/>${entries.map(([key, value], index) => `${value > 0 ? `<circle cx="${x(index)}" cy="${y(value)}" r="4"><title>${escapeHtml(key)}: ${value} appointments</title></circle><text class="analytics-line-value" x="${x(index)}" y="${y(value) - 12}" text-anchor="middle">${value}</text>` : ''}${shouldShowDate(key, index) ? `<text class="analytics-month-label" x="${x(index)}" y="242" text-anchor="middle">${escapeHtml(label(key))}</text>` : ''}`).join('')}<line class="analytics-line-axis" x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}"/></svg>`;
  };

  const render = all => {
    latestAppointments = Array.isArray(all) ? all : [];
    const filter = document.getElementById('analyticsMonthFilter');
    const monthKeys = [...new Set(latestAppointments.map(item => item.date?.slice(0, 7)).filter(key => /^\d{4}-\d{2}$/.test(key)))].sort();
    const priorSelection = filter?.value || 'all';
    if (filter) {
      filter.innerHTML = `<option value="all">All months</option>${monthKeys.map(key => `<option value="${key}">${new Date(`${key}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</option>`).join('')}`;
      filter.value = priorSelection === 'all' || monthKeys.includes(priorSelection) ? priorSelection : 'all';
      if (!filter.dataset.analyticsInitialized) {
        filter.dataset.analyticsInitialized = 'true';
        filter.addEventListener('change', () => render(latestAppointments));
      }
    }

    const selectedMonth = filter?.value || 'all';
    const selectedLabel = selectedMonth === 'all'
      ? 'All months'
      : new Date(`${selectedMonth}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const appointments = selectedMonth === 'all'
      ? latestAppointments
      : latestAppointments.filter(item => item.date?.slice(0, 7) === selectedMonth);
    const total = appointments.length;
    const pending = appointments.filter(item => item.status === 'Pending').length;
    const setText = (id, text) => { const element = document.getElementById(id); if (element) element.textContent = text; };
    setText('analyticsTotal', total);
    setText('analyticsTotalNote', selectedLabel);
    setText('analyticsPending', pending);
    setText('analyticsPendingNote', `${total ? (pending / total * 100).toFixed(1) : '0'}% of selected total`);

    const procedureCounts = new Map();
    const weekdays = new Map(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => [day, 0]));
    appointments.forEach(item => {
      const name = item.procedure || 'Unknown';
      procedureCounts.set(name, (procedureCounts.get(name) || 0) + 1);
      if (item.date) {
        const date = new Date(`${item.date.slice(0, 10)}T12:00:00`);
        if (!Number.isNaN(date.getTime())) {
          const weekday = date.toLocaleDateString(undefined, { weekday: 'long' });
          weekdays.set(weekday, (weekdays.get(weekday) || 0) + 1);
        }
      }
    });
    const topProcedure = [...procedureCounts].sort((a, b) => b[1] - a[1])[0];
    const topDay = [...weekdays].sort((a, b) => b[1] - a[1])[0];
    const datedTotal = [...weekdays.values()].reduce((sum, count) => sum + count, 0);
    setText('analyticsTopProcedure', topProcedure?.[0] || '—');
    setText('analyticsTopProcedureNote', `${topProcedure?.[1] || 0} requests · ${selectedLabel}`);
    setText('analyticsTopDay', datedTotal ? topDay[0] : '—');
    setText('analyticsTopDayNote', `${datedTotal ? topDay[1] : 0} appointments · ${selectedLabel}`);

    renderProcedureBars(appointments);
    renderWeekdays(weekdays);
    renderPie(appointments);
    renderLeadTime(appointments);
    renderProcedureOutcomes(appointments);
    renderLeadTimeOutcome(appointments);
    renderRejectionCauses(appointments);
    if (selectedMonth === 'all') {
      const monthlyCounts = new Map();
      latestAppointments.forEach(item => {
        const key = /^\d{4}-\d{2}$/.test(item.date?.slice(0, 7)) ? item.date.slice(0, 7) : 'Unknown';
        monthlyCounts.set(key, (monthlyCounts.get(key) || 0) + 1);
      });
      renderBookings([...monthlyCounts.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-6));
      setInsight('monthlyInsight', monthlyCounts.size ? `${monthlyCounts.size} month${monthlyCounts.size === 1 ? '' : 's'} of booking history shown. Choose a month to see its daily booking pattern.` : 'No appointment records are available yet.');
    } else {
      const daysInMonth = new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)), 0).getDate();
      const dailyCounts = new Map(Array.from({ length: daysInMonth }, (_, index) => [`${selectedMonth}-${String(index + 1).padStart(2, '0')}`, 0]));
      appointments.forEach(item => {
        const key = item.date?.slice(0, 10);
        if (dailyCounts.has(key)) dailyCounts.set(key, dailyCounts.get(key) + 1);
      });
      renderBookings([...dailyCounts.entries()], selectedMonth);
      const peakDay = [...dailyCounts].sort((a, b) => b[1] - a[1])[0];
      setInsight('monthlyInsight', total ? `Peak booking day: ${Number(peakDay[0].slice(-2))} ${selectedLabel} (${peakDay[1]} appointment${peakDay[1] === 1 ? '' : 's'}).` : `No appointment records for ${selectedLabel}.`);
    }

    const topProcedureShare = topProcedure && total ? Math.round(topProcedure[1] / total * 100) : 0;
    setInsight('procedureInsight', topProcedure ? `Most requested: ${topProcedure[0]} (${topProcedure[1]} of ${total}, ${topProcedureShare}%).` : `No procedure requests for ${selectedLabel}.`);
    setInsight('weekdayInsight', datedTotal ? `Busiest weekday: ${topDay[0]} (${topDay[1]} appointment${topDay[1] === 1 ? '' : 's'}).` : `No dated appointments for ${selectedLabel}.`);
    const topStatus = ['Pending', 'Approved', 'Completed', 'Rejected']
      .map(status => [status, appointments.filter(item => item.status === status).length])
      .sort((a, b) => b[1] - a[1])[0];
    setInsight('statusInsight', total ? `Most common status: ${topStatus[0]} (${topStatus[1]} of ${total}, ${Math.round(topStatus[1] / total * 100)}%).` : `No appointment statuses for ${selectedLabel}.`);
    renderIntegratedSummary(appointments, selectedLabel, selectedMonth);
  };

  window.renderClinicAnalytics = render;
})();
