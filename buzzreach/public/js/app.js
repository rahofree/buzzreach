// BuzzReach — WhatsApp Business API Platform
// SPA Router + All Pages

let currentPage = 'dashboard';
let user = null;

// ===== API Helper =====
async function api(url, opts = {}) {
  const r = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    ...opts,
    body: opts.body ? (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body)) : undefined
  });
  if (r.status === 401) { user = null; render(); return null; }
  return r.json();
}

function toast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${type}`;
  setTimeout(() => t.className = 'toast', 3000);
}

function openModal(html) { document.getElementById('modal').innerHTML = html; document.getElementById('modalBg').classList.add('open'); }
function closeModal() { document.getElementById('modalBg').classList.remove('open'); }

function formatDate(d) {
  if (!d) return '';
  const dt = new Date(d);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function formatTime(d) {
  if (!d) return '';
  const dt = new Date(d);
  return dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}
function timeAgo(d) {
  if (!d) return '';
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  if (diff < 60) return 'now';
  if (diff < 3600) return Math.floor(diff/60) + 'm';
  if (diff < 86400) return Math.floor(diff/3600) + 'h';
  return Math.floor(diff/86400) + 'd';
}
function initials(name) {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

// ===== RENDER =====
function render() {
  const app = document.getElementById('app');
  if (!user) {
    app.innerHTML = renderLogin();
    return;
  }
  app.innerHTML = `
    <div class="sb-overlay" id="sbOverlay" onclick="toggleSidebar()"></div>
    <div class="app">
      ${renderSidebar()}
      <div class="main">
        ${renderTopbar()}
        <div class="content" id="pageContent"></div>
      </div>
    </div>`;
  loadPage(currentPage);
}

// ===== LOGIN =====
function renderLogin() {
  return `<div class="login-page">
    <div class="login-card">
      <div class="login-logo"><div class="ico">B</div> BuzzReach</div>
      <div class="login-sub">WhatsApp Business API Platform</div>
      <form onsubmit="doLogin(event)">
        <div class="form-group"><label>Email</label><input type="email" id="loginEmail" value="admin@buzzreach.io" required></div>
        <div class="form-group"><label>Password</label><input type="password" id="loginPass" value="admin123" required></div>
        <button type="submit" class="btn btn-primary" style="width:100%;justify-content:center;padding:10px;margin-top:4px">Sign in</button>
      </form>
      <div style="text-align:center;margin-top:14px;font-size:11px;color:var(--text3)">Default: admin@buzzreach.io / admin123</div>
    </div>
  </div>`;
}

async function doLogin(e) {
  e.preventDefault();
  const data = await api('/api/login', { method: 'POST', body: { email: document.getElementById('loginEmail').value, password: document.getElementById('loginPass').value } });
  if (data?.id) { user = data; render(); }
  else toast(data?.error || 'Login failed', 'error');
}

// ===== SIDEBAR =====
function renderSidebar() {
  const items = [
    { id: 'dashboard', icon: '📊', label: 'Dashboard' },
    { id: 'contacts', icon: '👥', label: 'Contacts' },
    { id: 'campaigns', icon: '📢', label: 'Campaigns' },
    { id: 'inbox', icon: '💬', label: 'Inbox' },
    { id: 'templates', icon: '📝', label: 'Templates' },
    { id: 'settings', icon: '⚙️', label: 'Settings' },
  ];
  return `<div class="sidebar" id="sidebar">
    <div class="sb-head"><div class="sb-logo"><div class="ico">B</div> BuzzReach</div></div>
    <div class="sb-nav">
      <div class="sb-section">Main</div>
      ${items.map(i => `<div class="sb-item${currentPage === i.id ? ' active' : ''}" onclick="navigate('${i.id}')">
        <span class="icon">${i.icon}</span>${i.label}
      </div>`).join('')}
    </div>
    <div class="sb-footer">
      <div class="sb-avatar">${initials(user?.name)}</div>
      <div><div class="name">${user?.name || 'Admin'}</div><div class="text-sm text-muted">${user?.email || ''}</div></div>
    </div>
  </div>`;
}

function renderTopbar() {
  const titles = { dashboard: 'Dashboard', contacts: 'Contacts', campaigns: 'Campaigns', inbox: 'Inbox', templates: 'Templates', settings: 'Settings' };
  return `<div class="topbar">
    <button class="btn btn-ghost btn-icon mobile-menu" onclick="toggleSidebar()">☰</button>
    <h1>${titles[currentPage] || 'Dashboard'}</h1>
    <div class="topbar-r">
      <button class="btn btn-ghost btn-sm" onclick="doLogout()">Logout</button>
    </div>
  </div>`;
}

function toggleSidebar() {
  document.getElementById('sidebar')?.classList.toggle('open');
  document.getElementById('sbOverlay')?.classList.toggle('show');
}

function navigate(page) {
  currentPage = page;
  document.querySelectorAll('.sb-item').forEach(i => i.classList.remove('active'));
  document.querySelector(`.sb-item[onclick="navigate('${page}')"]`)?.classList.add('active');
  document.querySelector('.topbar h1').textContent = { dashboard: 'Dashboard', contacts: 'Contacts', campaigns: 'Campaigns', inbox: 'Inbox', templates: 'Templates', settings: 'Settings' }[page];
  loadPage(page);
  if (window.innerWidth < 769) toggleSidebar();
}

async function doLogout() {
  await api('/api/logout', { method: 'POST' });
  user = null; render();
}

// ===== PAGE ROUTER =====
async function loadPage(page) {
  const c = document.getElementById('pageContent');
  if (!c) return;
  switch (page) {
    case 'dashboard': await renderDashboard(c); break;
    case 'contacts': await renderContacts(c); break;
    case 'campaigns': await renderCampaigns(c); break;
    case 'inbox': await renderInbox(c); break;
    case 'templates': await renderTemplates(c); break;
    case 'settings': await renderSettings(c); break;
  }
}

// ===== DASHBOARD =====
async function renderDashboard(c) {
  const d = await api('/api/dashboard');
  if (!d) return;

  c.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="label">Total Contacts</div><div class="value">${d.totalContacts.toLocaleString()}</div></div>
      <div class="stat-card"><div class="label">Messages Sent</div><div class="value text-green">${d.totalMessages.toLocaleString()}</div></div>
      <div class="stat-card"><div class="label">Campaigns</div><div class="value">${d.totalCampaigns}</div></div>
      <div class="stat-card"><div class="label">Open Chats</div><div class="value">${d.openConversations}</div></div>
    </div>
    <div style="display:grid;grid-template-columns:2fr 1fr;gap:14px">
      <div class="card">
        <div class="card-header"><h3>Messages — Last 7 Days</h3></div>
        <div class="chart-container" id="dashChart"></div>
      </div>
      <div class="card">
        <div class="card-header"><h3>Recent Campaigns</h3></div>
        ${d.recentCampaigns.length ? d.recentCampaigns.map(c => `
          <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);font-size:12px">
            <div><div style="font-weight:600">${c.name}</div><div class="text-muted">${c.template_name || ''}</div></div>
            <span class="tag tag-${c.status==='COMPLETED'?'green':c.status==='SENDING'?'blue':'orange'}">${c.status}</span>
          </div>`).join('') : '<div class="empty"><p>No campaigns yet</p></div>'}
      </div>
    </div>
    <div class="card mt-4">
      <div class="card-header"><h3>Quick Actions</h3></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="navigate('campaigns')">📢 New Campaign</button>
        <button class="btn btn-secondary" onclick="navigate('contacts')">👥 Import Contacts</button>
        <button class="btn btn-secondary" onclick="navigate('templates')">📝 Create Template</button>
        <button class="btn btn-secondary" onclick="navigate('inbox')">💬 Open Inbox</button>
      </div>
    </div>`;

  // Render chart
  const chart = document.getElementById('dashChart');
  if (chart && d.dailyStats.length) {
    const max = Math.max(...d.dailyStats.map(s => s.sent + s.received), 1);
    chart.innerHTML = d.dailyStats.map(s => {
      const h = Math.max(((s.sent + s.received) / max) * 100, 4);
      return `<div style="flex:1;text-align:center"><div class="chart-bar" style="height:${h}%;background:var(--green)" data-val="${s.sent} sent"></div><div class="chart-label">${s.day.slice(5)}</div></div>`;
    }).join('');
  } else if (chart) {
    chart.innerHTML = '<div class="empty" style="width:100%"><p>No data yet. Send your first message!</p></div>';
  }
}

// ===== CONTACTS =====
let contactsPage = 1;
async function renderContacts(c, page = 1) {
  contactsPage = page;
  const d = await api(`/api/contacts?page=${page}&limit=25`);
  if (!d) return;

  c.innerHTML = `
    <div class="toolbar">
      <div class="input-with-icon"><span class="ii">🔍</span><input type="search" placeholder="Search contacts..." onkeyup="if(event.key==='Enter')searchContacts(this.value)" id="contactSearch"></div>
      <div class="toolbar-r">
        <button class="btn btn-secondary btn-sm" onclick="showImportModal()">↑ Import CSV</button>
        <button class="btn btn-primary btn-sm" onclick="showAddContactModal()">+ Add Contact</button>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><h3>All Contacts</h3><span class="text-muted text-sm">${d.total} total</span></div>
      ${d.contacts.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Tags</th><th>Added</th><th></th></tr></thead>
        <tbody>${d.contacts.map(c => {
          const tags = JSON.parse(c.tags || '[]');
          return `<tr>
            <td><strong>${c.name || '-'}</strong></td>
            <td class="mono">${c.phone}</td>
            <td>${c.email || '-'}</td>
            <td>${tags.map(t => `<span class="tag tag-blue">${t}</span>`).join(' ')}</td>
            <td class="text-muted text-sm">${formatDate(c.created_at)}</td>
            <td><button class="btn btn-ghost btn-sm" onclick="showEditContactModal(${c.id})">Edit</button>
            <button class="btn btn-ghost btn-sm text-red" onclick="deleteContact(${c.id})">Delete</button></td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
      ${d.pages > 1 ? `<div style="display:flex;justify-content:center;gap:4px;margin-top:12px">
        ${Array.from({length: d.pages}, (_, i) => `<button class="btn btn-sm ${i+1===d.page?'btn-primary':'btn-secondary'}" onclick="renderContacts(document.getElementById('pageContent'),${i+1})">${i+1}</button>`).join('')}
      </div>` : ''}` : '<div class="empty"><div class="icon">👥</div><p>No contacts yet. Import a CSV or add manually.</p><button class="btn btn-primary btn-sm" onclick="showImportModal()">Import CSV</button></div>'}
    </div>`;
}

async function searchContacts(q) {
  const d = await api(`/api/contacts?search=${encodeURIComponent(q)}`);
  if (!d) return;
  const c = document.getElementById('pageContent');
  // Re-render with search results
  renderContacts(c);
}

function showAddContactModal() {
  openModal(`<div class="modal-head"><h3>Add Contact</h3><button class="btn btn-ghost" onclick="closeModal()">✕</button></div>
    <div class="modal-body">
      <div class="form-group"><label>Phone (with country code)</label><input type="tel" id="cPhone" placeholder="+91xxxxxxxxxx"></div>
      <div class="form-group"><label>Name</label><input type="text" id="cName" placeholder="Contact name"></div>
      <div class="form-group"><label>Email</label><input type="email" id="cEmail" placeholder="email@example.com"></div>
      <div class="form-group"><label>Tags (comma separated)</label><input type="text" id="cTags" placeholder="lead, premium"></div>
    </div>
    <div class="modal-foot"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="addContact()">Add Contact</button></div>`);
}

async function addContact() {
  const tags = document.getElementById('cTags').value.split(',').map(t => t.trim()).filter(Boolean);
  const data = await api('/api/contacts', { method: 'POST', body: {
    phone: document.getElementById('cPhone').value,
    name: document.getElementById('cName').value,
    email: document.getElementById('cEmail').value,
    tags
  }});
  if (data?.id) { toast('Contact added'); closeModal(); renderContacts(document.getElementById('pageContent')); }
  else toast(data?.error || 'Failed', 'error');
}

async function deleteContact(id) {
  if (!confirm('Delete this contact?')) return;
  await api(`/api/contacts/${id}`, { method: 'DELETE' });
  toast('Contact deleted');
  renderContacts(document.getElementById('pageContent'), contactsPage);
}

function showImportModal() {
  openModal(`<div class="modal-head"><h3>Import Contacts</h3><button class="btn btn-ghost" onclick="closeModal()">✕</button></div>
    <div class="modal-body">
      <p style="font-size:12px;color:var(--text2);margin-bottom:12px">Upload a CSV file with columns: <strong>phone</strong>, name, email</p>
      <input type="file" id="csvFile" accept=".csv,.txt" style="margin-bottom:12px">
      <div class="form-group hint">Phone numbers must include country code (e.g., +919876543210)</div>
    </div>
    <div class="modal-foot"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="importCSV()">Import</button></div>`);
}

async function importCSV() {
  const file = document.getElementById('csvFile').files[0];
  if (!file) return toast('Select a file', 'error');
  const form = new FormData();
  form.append('file', file);
  const r = await fetch('/api/contacts/import', { method: 'POST', body: form });
  const data = await r.json();
  if (data.imported !== undefined) { toast(`Imported ${data.imported} of ${data.total} contacts`); closeModal(); renderContacts(document.getElementById('pageContent')); }
  else toast(data.error || 'Failed', 'error');
}

// ===== TEMPLATES =====
async function renderTemplates(c) {
  const templates = await api('/api/templates');
  if (!templates) return;

  c.innerHTML = `
    <div class="toolbar"><div class="toolbar-r"><button class="btn btn-primary btn-sm" onclick="showTemplateModal()">+ New Template</button></div></div>
    <div class="card">
      <div class="card-header"><h3>Message Templates</h3><span class="text-muted text-sm">${templates.length} templates</span></div>
      ${templates.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Name</th><th>Category</th><th>Status</th><th>Body</th><th>Created</th><th></th></tr></thead>
        <tbody>${templates.map(t => `<tr>
          <td><strong>${t.name}</strong></td>
          <td><span class="tag tag-${t.category==='MARKETING'?'purple':t.category==='UTILITY'?'blue':'green'}">${t.category}</span></td>
          <td><span class="tag tag-${t.status==='APPROVED'?'green':t.status==='PENDING'?'orange':t.status==='REJECTED'?'red':'blue'}">${t.status}</span></td>
          <td class="text-sm text-muted" style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${t.body}</td>
          <td class="text-muted text-sm">${formatDate(t.created_at)}</td>
          <td><button class="btn btn-ghost btn-sm" onclick="submitTemplate(${t.id})">Submit to Meta</button>
          <button class="btn btn-ghost btn-sm text-red" onclick="deleteTemplate(${t.id})">Delete</button></td>
        </tr>`).join('')}</tbody>
      </table></div>` : '<div class="empty"><div class="icon">📝</div><p>No templates yet. Create your first message template.</p><button class="btn btn-primary btn-sm" onclick="showTemplateModal()">Create Template</button></div>'}
    </div>`;
}

function showTemplateModal() {
  openModal(`<div class="modal-head"><h3>Create Template</h3><button class="btn btn-ghost" onclick="closeModal()">✕</button></div>
    <div class="modal-body">
      <div class="form-group"><label>Template Name</label><input type="text" id="tName" placeholder="order_confirmation"><div class="hint">Lowercase, underscores only. This is sent to Meta.</div></div>
      <div class="form-group"><label>Category</label><select id="tCat"><option value="MARKETING">Marketing</option><option value="UTILITY">Utility</option><option value="AUTHENTICATION">Authentication</option></select></div>
      <div class="form-group"><label>Language</label><select id="tLang"><option value="en">English</option><option value="hi">Hindi</option><option value="en_US">English (US)</option></select></div>
      <div class="form-group"><label>Header (optional)</label><input type="text" id="tHeader" placeholder="Header text..."></div>
      <div class="form-group"><label>Body</label><textarea id="tBody" placeholder="Hello {{1}}, your order {{2}} is confirmed." rows="4"></textarea><div class="hint">Use {{1}}, {{2}} for variables</div></div>
      <div class="form-group"><label>Footer (optional)</label><input type="text" id="tFooter" placeholder="Reply STOP to unsubscribe"></div>
    </div>
    <div class="modal-foot"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="createTemplate()">Create</button></div>`);
}

async function createTemplate() {
  const data = await api('/api/templates', { method: 'POST', body: {
    name: document.getElementById('tName').value,
    category: document.getElementById('tCat').value,
    language: document.getElementById('tLang').value,
    header_type: document.getElementById('tHeader').value ? 'TEXT' : 'NONE',
    header_text: document.getElementById('tHeader').value,
    body: document.getElementById('tBody').value,
    footer: document.getElementById('tFooter').value
  }});
  if (data?.id) { toast('Template created'); closeModal(); renderTemplates(document.getElementById('pageContent')); }
  else toast(data?.error || 'Failed', 'error');
}

async function submitTemplate(id) {
  if (!confirm('Submit this template to Meta for approval?')) return;
  const data = await api(`/api/templates/${id}/submit`, { method: 'POST' });
  if (data?.ok) { toast('Template submitted to Meta'); renderTemplates(document.getElementById('pageContent')); }
  else toast(data?.error || 'Failed — check Settings first', 'error');
}

async function deleteTemplate(id) {
  if (!confirm('Delete this template?')) return;
  await api(`/api/templates/${id}`, { method: 'DELETE' });
  toast('Template deleted');
  renderTemplates(document.getElementById('pageContent'));
}

// ===== CAMPAIGNS =====
async function renderCampaigns(c) {
  const campaigns = await api('/api/campaigns');
  if (!campaigns) return;

  c.innerHTML = `
    <div class="toolbar"><div class="toolbar-r"><button class="btn btn-primary btn-sm" onclick="showCampaignModal()">+ New Campaign</button></div></div>
    <div class="card">
      <div class="card-header"><h3>All Campaigns</h3><span class="text-muted text-sm">${campaigns.length} campaigns</span></div>
      ${campaigns.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Name</th><th>Template</th><th>Status</th><th>Sent</th><th>Delivered</th><th>Read</th><th>Failed</th><th>Created</th><th></th></tr></thead>
        <tbody>${campaigns.map(c => `<tr>
          <td><strong>${c.name}</strong></td>
          <td class="text-sm">${c.template_name || '-'}</td>
          <td><span class="tag tag-${c.status==='COMPLETED'?'green':c.status==='SENDING'?'blue':c.status==='DRAFT'?'orange':'purple'}">${c.status}</span></td>
          <td class="mono">${c.sent_count}</td>
          <td class="mono">${c.delivered_count}</td>
          <td class="mono">${c.read_count}</td>
          <td class="mono text-red">${c.failed_count}</td>
          <td class="text-muted text-sm">${formatDate(c.created_at)}</td>
          <td>${c.status==='DRAFT'?`<button class="btn btn-primary btn-sm" onclick="sendCampaign(${c.id})">Send</button>`:''}</td>
        </tr>`).join('')}</tbody>
      </table></div>` : '<div class="empty"><div class="icon">📢</div><p>No campaigns yet. Create your first broadcast.</p><button class="btn btn-primary btn-sm" onclick="showCampaignModal()">New Campaign</button></div>'}
    </div>`;
}

async function showCampaignModal() {
  const templates = await api('/api/templates');
  openModal(`<div class="modal-head"><h3>New Campaign</h3><button class="btn btn-ghost" onclick="closeModal()">✕</button></div>
    <div class="modal-body">
      <div class="form-group"><label>Campaign Name</label><input type="text" id="campName" placeholder="Diwali Offer Blast"></div>
      <div class="form-group"><label>Message Template</label><select id="campTpl">${templates?.map(t => `<option value="${t.id}">${t.name} (${t.category})</option>`).join('') || '<option>No templates — create one first</option>'}</select></div>
      <div class="form-group"><label>Audience Filter (tag, optional)</label><input type="text" id="campFilter" placeholder="Leave empty for all contacts"><div class="hint">Enter a tag to send only to contacts with that tag</div></div>
    </div>
    <div class="modal-foot"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="createCampaign()">Create Campaign</button></div>`);
}

async function createCampaign() {
  const data = await api('/api/campaigns', { method: 'POST', body: {
    name: document.getElementById('campName').value,
    template_id: +document.getElementById('campTpl').value,
    segment_filter: document.getElementById('campFilter').value
  }});
  if (data?.id) { toast('Campaign created'); closeModal(); renderCampaigns(document.getElementById('pageContent')); }
  else toast(data?.error || 'Failed', 'error');
}

async function sendCampaign(id) {
  if (!confirm('Send this campaign to all matching contacts?')) return;
  const data = await api(`/api/campaigns/${id}/send`, { method: 'POST' });
  if (data?.ok) { toast(`Sending to ${data.total} contacts...`); renderCampaigns(document.getElementById('pageContent')); }
  else toast(data?.error || 'Failed — check Settings first', 'error');
}

// ===== INBOX =====
let selectedConvo = null;
async function renderInbox(c) {
  c.style.padding = '0';
  const convos = await api('/api/conversations');
  if (!convos) return;

  c.innerHTML = `<div class="inbox-layout">
    <div class="inbox-list" id="inboxList">
      <div class="inbox-list-head">
        <input type="search" placeholder="Search chats..." style="width:100%;font-size:12px;padding:7px 10px">
      </div>
      ${convos.length ? convos.map(cv => `<div class="conv-item${selectedConvo===cv.phone?' active':''}" onclick="openConvo('${cv.phone}','${(cv.contact_name||cv.phone).replace(/'/g,"\\'")}')">
        <div class="conv-avatar">${initials(cv.contact_name || cv.phone.slice(-4))}</div>
        <div class="conv-info">
          <div class="conv-name"><span>${cv.contact_name || cv.phone}</span><span class="time">${timeAgo(cv.last_message_at)}</span></div>
          <div class="conv-last">${cv.last_message || ''}</div>
        </div>
        ${cv.unread_count > 0 ? `<div class="conv-unread">${cv.unread_count}</div>` : ''}
      </div>`).join('') : '<div class="empty" style="padding:30px"><div class="icon">💬</div><p>No conversations yet. When customers message you, they will appear here.</p></div>'}
    </div>
    <div class="chat-area${!selectedConvo?' hidden':''}" id="chatArea">
      <div class="chat-head" id="chatHead"><h3>Select a conversation</h3></div>
      <div class="chat-messages" id="chatMessages"></div>
      <div class="chat-input" id="chatInput" style="display:none">
        <input type="text" id="msgInput" placeholder="Type a message..." onkeyup="if(event.key==='Enter')sendMsg()">
        <button class="btn btn-primary" onclick="sendMsg()">Send</button>
      </div>
    </div>
    <div class="chat-area${selectedConvo?' hidden':''}" id="chatEmpty" style="display:flex;align-items:center;justify-content:center">
      <div class="empty"><div class="icon">💬</div><p>Select a conversation to start chatting</p></div>
    </div>
  </div>`;
}

async function openConvo(phone, name) {
  selectedConvo = phone;
  const messages = await api(`/api/messages/${phone}`);
  if (!messages) return;

  document.querySelectorAll('.conv-item').forEach(i => i.classList.remove('active'));
  event.target.closest('.conv-item')?.classList.add('active');

  const chatArea = document.getElementById('chatArea');
  const chatEmpty = document.getElementById('chatEmpty');
  chatArea.classList.remove('hidden');
  if (chatEmpty) chatEmpty.classList.add('hidden');

  document.getElementById('chatHead').innerHTML = `<div class="conv-avatar">${initials(name)}</div><div><h3>${name}</h3><div class="phone">${phone}</div></div>`;
  document.getElementById('chatMessages').innerHTML = messages.map(m => `
    <div class="msg-bubble ${m.direction === 'outbound' ? 'msg-out' : 'msg-in'}">
      ${m.body}
      <div class="time">${formatTime(m.created_at)} ${m.direction === 'outbound' ? (m.status === 'read' ? '✓✓' : m.status === 'delivered' ? '✓✓' : '✓') : ''}</div>
    </div>
  `).join('') || '<div class="empty" style="margin:auto"><p>No messages yet. Send the first message!</p></div>';
  document.getElementById('chatInput').style.display = 'flex';

  // Scroll to bottom
  const msgs = document.getElementById('chatMessages');
  msgs.scrollTop = msgs.scrollHeight;
}

async function sendMsg() {
  const input = document.getElementById('msgInput');
  const msg = input.value.trim();
  if (!msg || !selectedConvo) return;
  input.value = '';

  // Optimistic UI
  const msgs = document.getElementById('chatMessages');
  msgs.innerHTML += `<div class="msg-bubble msg-out">${msg}<div class="time">now ✓</div></div>`;
  msgs.scrollTop = msgs.scrollHeight;

  const data = await api('/api/messages/send', { method: 'POST', body: { phone: selectedConvo, message: msg } });
  if (!data?.ok) toast(data?.error || 'Failed to send', 'error');
}

// ===== SETTINGS =====
async function renderSettings(c) {
  const settings = await api('/api/settings');
  if (!settings) return;

  c.innerHTML = `
    <div class="card" style="max-width:600px">
      <div class="card-header"><h3>WhatsApp API Configuration</h3></div>
      <div class="form-group"><label>WhatsApp Access Token</label><input type="password" id="sToken" value="${settings.whatsapp_token || ''}" placeholder="Paste your Meta access token"><div class="hint">Get from Meta Business Suite > WhatsApp > API Setup</div></div>
      <div class="form-group"><label>Phone Number ID</label><input type="text" id="sPhoneId" value="${settings.phone_number_id || ''}" placeholder="e.g., 1234567890" class="mono"><div class="hint">Found in WhatsApp Business API dashboard</div></div>
      <div class="form-group"><label>WhatsApp Business Account ID (WABA ID)</label><input type="text" id="sWabaId" value="${settings.waba_id || ''}" placeholder="e.g., 9876543210" class="mono"></div>
      <div class="form-group"><label>Webhook Verify Token</label><input type="text" id="sVerify" value="${settings.webhook_verify_token || 'buzzreach_verify'}" class="mono"><div class="hint">Use this token when setting up webhook in Meta dashboard</div></div>
      <div class="form-group"><label>Business Name</label><input type="text" id="sBiz" value="${settings.business_name || 'BuzzReach'}"></div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button class="btn btn-primary" onclick="saveSettings()">Save Settings</button>
        <button class="btn btn-secondary" onclick="testConnection()">Test Connection</button>
      </div>
      <div id="settingsResult" class="mt-4"></div>
    </div>
    <div class="card mt-4" style="max-width:600px">
      <div class="card-header"><h3>Webhook URL</h3></div>
      <p style="font-size:12px;color:var(--text2);margin-bottom:8px">Set this URL in your Meta WhatsApp Business API webhook configuration:</p>
      <div style="background:var(--bg);padding:10px 14px;border-radius:var(--radius);font:13px var(--mono);word-break:break-all;border:1px solid var(--border)">${window.location.origin}/api/webhook</div>
      <button class="btn btn-secondary btn-sm mt-4" onclick="navigator.clipboard.writeText('${window.location.origin}/api/webhook');toast('Copied!')">Copy URL</button>
    </div>
    <div class="card mt-4" style="max-width:600px">
      <div class="card-header"><h3>Account</h3></div>
      <p style="font-size:12px;color:var(--text2)">Logged in as <strong>${user?.email}</strong></p>
    </div>`;
}

async function saveSettings() {
  const data = await api('/api/settings', { method: 'PUT', body: {
    whatsapp_token: document.getElementById('sToken').value,
    phone_number_id: document.getElementById('sPhoneId').value,
    waba_id: document.getElementById('sWabaId').value,
    webhook_verify_token: document.getElementById('sVerify').value,
    business_name: document.getElementById('sBiz').value
  }});
  if (data?.ok) toast('Settings saved');
  else toast('Failed to save', 'error');
}

async function testConnection() {
  document.getElementById('settingsResult').innerHTML = '<div class="text-muted text-sm">Testing...</div>';
  const data = await api('/api/settings/test', { method: 'POST' });
  if (data?.ok) {
    document.getElementById('settingsResult').innerHTML = `<div class="tag tag-green" style="padding:8px 12px;font-size:12px">✓ Connected — ${data.name} (${data.phone})</div>`;
  } else {
    document.getElementById('settingsResult').innerHTML = `<div class="tag tag-red" style="padding:8px 12px;font-size:12px">✕ ${data?.error || 'Connection failed'}</div>`;
  }
}

// ===== INIT =====
(async () => {
  try {
    const me = await api('/api/me');
    if (me?.id) user = me;
  } catch (e) {}
  render();
})();
