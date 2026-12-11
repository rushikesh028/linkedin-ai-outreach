(() => {
  'use strict';

  const state = {
    prospects: [],
    filter: 'All',
    search: '',
    accessKey: sessionStorage.getItem('outreachDashboardKey') || '',
    message: '',
    toastTimer: null
  };
  const $ = (selector) => document.querySelector(selector);
  const statuses = ['Draft', 'Pending', 'Accepted', 'Follow-up', 'Declined'];
  const colors = {
    Draft: '#8060c7',
    Pending: '#d79a36',
    Accepted: '#29966c',
    'Follow-up': '#4f82d2',
    Declined: '#ce626c'
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase()).join('') || '?';
  }

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHtml(value);
    return new Intl.DateTimeFormat(undefined, {
      day: '2-digit', month: 'short', year: 'numeric'
    }).format(date);
  }

  function formatShortDate(value) {
    if (!value) return 'Date not recorded';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHtml(value);
    return new Intl.DateTimeFormat(undefined, {
      day: 'numeric', month: 'short'
    }).format(date);
  }

  function setApiState(connected, label) {
    const node = $('#apiState');
    node.classList.toggle('error', !connected);
    node.innerHTML = '<i></i>' + escapeHtml(label);
  }

  function notify(message, isError) {
    const node = $('#toast');
    node.textContent = message;
    node.classList.toggle('error', Boolean(isError));
    node.classList.add('show');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => node.classList.remove('show'), 3000);
  }

  function showAuth(message) {
    $('#authOverlay').classList.remove('hidden');
    $('#authError').textContent = message || '';
    $('#accessKey').value = '';
    window.setTimeout(() => $('#accessKey').focus(), 50);
  }

  function hideAuth() {
    $('#authOverlay').classList.add('hidden');
  }

  async function request(url, options) {
    const config = Object.assign({}, options || {});
    config.headers = Object.assign({}, config.headers || {}, {
      'X-Dashboard-Key': state.accessKey
    });
    const response = await fetch(url, config);
    let data = {};
    try { data = await response.json(); } catch (_) {}

    if (response.status === 401) {
      state.accessKey = '';
      sessionStorage.removeItem('outreachDashboardKey');
      showAuth('The access key was not accepted. Please try again.');
      throw new Error('Invalid dashboard access key.');
    }
    if (!response.ok) {
      const detail = data.detail || 'Request failed (' + response.status + ').';
      if (response.status === 503 &&
          String(detail).toLowerCase().includes('dashboard access')) {
        showAuth('Add DASHBOARD_ACCESS_KEY in Render → Environment, then redeploy.');
      }
      throw new Error(detail);
    }
    return data;
  }

  function count(status) {
    return state.prospects.filter((item) => (item.outreach_status || 'Draft') === status).length;
  }

  function renderStats() {
    const total = state.prospects.length;
    $('#totalStat').textContent = total;
    $('#draftStat').textContent = count('Draft');
    $('#pendingStat').textContent = count('Pending');
    $('#acceptedStat').textContent = count('Accepted');
    $('#donutTotal').textContent = total;
    $('#navCount').textContent = total;
    $('#allCount').textContent = total;
    $('#recentCount').textContent = Math.min(total, 5) + ' records';

    let offset = 0;
    const arcs = statuses.map((status) => {
      const amount = total ? count(status) / total * 360 : 0;
      const start = offset;
      offset += amount;
      return colors[status] + ' ' + start + 'deg ' + offset + 'deg';
    }).filter((item, index) => count(statuses[index]) > 0);

    $('#donut').style.background = arcs.length
      ? 'conic-gradient(' + arcs.join(', ') + ')'
      : 'conic-gradient(#e6eaf0 0deg 360deg)';

    const populated = statuses.filter((status) => count(status) > 0);
    $('#legend').innerHTML = populated.length ? populated.map((status) => {
      const value = count(status);
      const percent = total ? Math.round(value / total * 100) : 0;
      return '<div class="legend-row"><i class="legend-dot" style="background:' +
        colors[status] + '"></i><span>' + escapeHtml(status) +
        '</span><strong>' + value + '</strong><small>' + percent + '%</small></div>';
    }).join('') : '<p class="muted">No prospect records yet. Generate a message in the Chrome extension to get started.</p>';
  }

  function renderActivity() {
    const latest = state.prospects.slice().sort((a, b) => {
      const first = new Date(a.date_generated || 0).getTime() || 0;
      const second = new Date(b.date_generated || 0).getTime() || 0;
      return second - first;
    }).slice(0, 5);

    $('#activityList').innerHTML = latest.length ? latest.map((item) =>
      '<div class="activity-item"><div class="activity-avatar">' +
      escapeHtml(initials(item.name)) + '</div><div class="activity-copy"><b>' +
      escapeHtml(item.name || 'Unnamed prospect') + '</b><small>' +
      escapeHtml(item.company || 'Company not provided') + ' · ' +
      escapeHtml(item.outreach_status || 'Draft') + '</small></div><span class="activity-time">' +
      escapeHtml(formatShortDate(item.date_generated)) + '</span></div>'
    ).join('') : '<p class="muted empty">No saved prospect activity yet.</p>';
  }

  function filtered() {
    const query = state.search.trim().toLowerCase();
    return state.prospects.filter((item) => {
      const status = item.outreach_status || 'Draft';
      const statusMatch = state.filter === 'All' || status === state.filter;
      const searchable = [
        item.name, item.company, item.designation, item.industry,
        item.location, item.linkedin_url
      ].join(' ').toLowerCase();
      return statusMatch && (!query || searchable.includes(query));
    });
  }

  function renderTable() {
    const rows = filtered();
    const body = $('#prospectsBody');
    if (!rows.length) {
      const message = state.prospects.length
        ? 'No prospects match your search or status filter.'
        : 'No prospects found. Generate a message with the Chrome extension first.';
      body.innerHTML = '<tr><td colspan="6" class="empty-cell">' +
        escapeHtml(message) + '</td></tr>';
      $('#tableSummary').textContent = state.prospects.length
        ? '0 matching prospects' : '0 prospects';
      return;
    }

    body.innerHTML = rows.map((item) => {
      const id = escapeHtml(item.prospect_id || '');
      const status = statuses.includes(item.outreach_status) ? item.outreach_status : 'Draft';
      const profile = String(item.linkedin_url || '');
      const profileButton = /^https?:\/\/(www\.)?linkedin\.com\//i.test(profile)
        ? '<a class="row-btn" href="' + escapeHtml(profile) +
          '" target="_blank" rel="noreferrer" title="Open LinkedIn profile">↗</a>'
        : '';
      const options = statuses.map((value) => '<option value="' + value + '"' +
        (value === status ? ' selected' : '') + '>' + value + '</option>').join('');
      return '<tr><td><div class="prospect-cell"><div class="initials">' +
        escapeHtml(initials(item.name)) + '</div><div><span class="person-name">' +
        escapeHtml(item.name || 'Unnamed prospect') + '</span><span class="company">' +
        escapeHtml(item.company || 'Company not provided') + '</span></div></div></td><td>' +
        escapeHtml(item.designation || '—') + '</td><td>' +
        escapeHtml(item.location || '—') + '</td><td><select class="status-select" data-id="' +
        id + '" data-previous="' + escapeHtml(status) + '" aria-label="Update status">' + options +
        '</select></td><td>' + escapeHtml(formatDate(item.date_generated)) +
        '</td><td><div class="row-actions"><button class="row-btn" type="button" data-message="' +
        id + '" title="Preview generated message">▤</button>' + profileButton +
        '</div></td></tr>';
    }).join('');
    $('#tableSummary').textContent = 'Showing ' + rows.length + ' of ' +
      state.prospects.length + ' prospects';
  }

  function renderAll() {
    renderStats();
    renderActivity();
    renderTable();
    $('#lastSync').textContent = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit', minute: '2-digit'
    }).format(new Date());
  }

  async function loadProspects() {
    setApiState(false, 'Syncing');
    try {
      const data = await request('/api/prospects');
      state.prospects = Array.isArray(data.prospects) ? data.prospects : [];
      renderAll();
      setApiState(true, 'Google Sheets connected');
      hideAuth();
    } catch (error) {
      setApiState(false, 'Connection issue');
      if (!$('#authOverlay').classList.contains('hidden')) {
        $('#authError').textContent = error.message;
      } else {
        notify(error.message, true);
      }
    }
  }

  async function changeStatus(id, status, select) {
    const previous = select.dataset.previous || 'Draft';
    select.disabled = true;
    try {
      await request('/api/prospects/' + encodeURIComponent(id) + '/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: status })
      });
      const record = state.prospects.find((item) => item.prospect_id === id);
      if (record) record.outreach_status = status;
      select.dataset.previous = status;
      renderAll();
      notify('Outreach status updated to ' + status + '.');
    } catch (error) {
      select.value = previous;
      notify(error.message, true);
    } finally {
      select.disabled = false;
    }
  }

  function previewMessage(id) {
    const record = state.prospects.find((item) => item.prospect_id === id);
    if (!record) return;
    state.message = record.generated_message || '';
    $('#modalTitle').textContent = 'Message for ' + (record.name || 'prospect');
    $('#modalMeta').textContent = [
      record.company, record.designation, record.message_tone
    ].filter(Boolean).join(' · ');
    $('#modalMessage').textContent = record.generated_message ||
      'No generated message is stored for this prospect.';
    $('#messageModal').classList.remove('hidden');
  }

  function closeModal() {
    $('#messageModal').classList.add('hidden');
  }

  async function copyMessage() {
    if (!state.message) {
      notify('There is no saved message to copy.', true);
      return;
    }
    try {
      await navigator.clipboard.writeText(state.message);
      notify('Message copied to clipboard.');
    } catch (_) {
      notify('Clipboard access was blocked by your browser.', true);
    }
  }

  $('#authForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const key = $('#accessKey').value.trim();
    if (!key) return;
    state.accessKey = key;
    sessionStorage.setItem('outreachDashboardKey', key);
    $('#authError').textContent = 'Checking access…';
    await loadProspects();
  });

  $('#refreshBtn').addEventListener('click', loadProspects);
  $('#refreshDataBtn').addEventListener('click', loadProspects);
  $('#search').addEventListener('input', (event) => {
    state.search = event.target.value || '';
    renderTable();
  });

  document.querySelectorAll('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      state.filter = button.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach((tab) =>
        tab.classList.toggle('active', tab === button));
      renderTable();
    });
  });

  document.querySelectorAll('.nav-item[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach((item) =>
        item.classList.toggle('active', item === link));
      $('#crumbCurrent').textContent = link.textContent.trim().replace(/\s+\d+$/, '');
    });
  });

  $('#prospectsBody').addEventListener('change', (event) => {
    const select = event.target.closest('.status-select');
    if (select) changeStatus(select.dataset.id, select.value, select);
  });

  $('#prospectsBody').addEventListener('click', (event) => {
    const button = event.target.closest('[data-message]');
    if (button) previewMessage(button.dataset.message);
  });

  $('#closeModal').addEventListener('click', closeModal);
  $('#doneBtn').addEventListener('click', closeModal);
  $('#messageModal').addEventListener('click', (event) => {
    if (event.target === $('#messageModal')) closeModal();
  });
  $('#copyBtn').addEventListener('click', copyMessage);

  if (state.accessKey) {
    $('#accessKey').value = state.accessKey;
    loadProspects();
  } else {
    showAuth('');
  }
})();