const express = require('express');
const session = require('express-session');
const path = require('path');
const { init } = require('./db');

const app = express();
const db = init();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'buzzreach_secret_key_change_in_production',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

// Make db available to routes
app.use((req, res, next) => { req.db = db; next(); });

// Auth middleware
function auth(req, res, next) {
  if (req.session && req.session.userId) return next();
  res.status(401).json({ error: 'Unauthorized' });
}

// ============ AUTH ROUTES ============
app.post('/api/login', (req, res) => {
  const bcrypt = require('bcryptjs');
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  req.session.userId = user.id;
  req.session.userName = user.name;
  res.json({ id: user.id, name: user.name, email: user.email });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ ok: true });
});

app.get('/api/me', auth, (req, res) => {
  const user = db.prepare('SELECT id, name, email, company FROM users WHERE id = ?').get(req.session.userId);
  res.json(user);
});

// ============ DASHBOARD ============
app.get('/api/dashboard', auth, (req, res) => {
  const totalContacts = db.prepare('SELECT COUNT(*) as c FROM contacts').get().c;
  const totalCampaigns = db.prepare('SELECT COUNT(*) as c FROM campaigns').get().c;
  const totalMessages = db.prepare('SELECT COUNT(*) as c FROM messages').get().c;
  const totalTemplates = db.prepare('SELECT COUNT(*) as c FROM templates').get().c;
  const sentToday = db.prepare("SELECT COUNT(*) as c FROM messages WHERE direction='outbound' AND date(created_at)=date('now')").get().c;
  const receivedToday = db.prepare("SELECT COUNT(*) as c FROM messages WHERE direction='inbound' AND date(created_at)=date('now')").get().c;
  const openConversations = db.prepare("SELECT COUNT(*) as c FROM conversations WHERE status='open'").get().c;

  // Last 7 days message counts
  const dailyStats = db.prepare(`
    SELECT date(created_at) as day,
      SUM(CASE WHEN direction='outbound' THEN 1 ELSE 0 END) as sent,
      SUM(CASE WHEN direction='inbound' THEN 1 ELSE 0 END) as received
    FROM messages
    WHERE created_at >= datetime('now', '-7 days')
    GROUP BY date(created_at) ORDER BY day
  `).all();

  // Recent campaigns
  const recentCampaigns = db.prepare(`
    SELECT c.*, t.name as template_name FROM campaigns c
    LEFT JOIN templates t ON c.template_id = t.id
    ORDER BY c.created_at DESC LIMIT 5
  `).all();

  res.json({ totalContacts, totalCampaigns, totalMessages, totalTemplates, sentToday, receivedToday, openConversations, dailyStats, recentCampaigns });
});

// ============ CONTACTS ============
app.get('/api/contacts', auth, (req, res) => {
  const { page = 1, limit = 50, search = '', tag = '' } = req.query;
  const offset = (page - 1) * limit;
  let where = '1=1';
  const params = [];
  if (search) { where += ' AND (name LIKE ? OR phone LIKE ? OR email LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  if (tag) { where += ' AND tags LIKE ?'; params.push(`%"${tag}"%`); }
  const total = db.prepare(`SELECT COUNT(*) as c FROM contacts WHERE ${where}`).get(...params).c;
  const contacts = db.prepare(`SELECT * FROM contacts WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...params, +limit, +offset);
  res.json({ contacts, total, page: +page, pages: Math.ceil(total / limit) });
});

app.post('/api/contacts', auth, (req, res) => {
  const { phone, name, email, tags, notes } = req.body;
  if (!phone) return res.status(400).json({ error: 'Phone is required' });
  try {
    const r = db.prepare('INSERT INTO contacts (phone, name, email, tags, notes) VALUES (?, ?, ?, ?, ?)').run(
      phone.replace(/[^0-9+]/g, ''), name || '', email || '', JSON.stringify(tags || []), notes || ''
    );
    res.json({ id: r.lastInsertRowid });
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Contact already exists' });
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/contacts/:id', auth, (req, res) => {
  const { name, email, tags, notes, opted_in } = req.body;
  db.prepare('UPDATE contacts SET name=?, email=?, tags=?, notes=?, opted_in=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(
    name, email, JSON.stringify(tags || []), notes || '', opted_in ? 1 : 0, req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/contacts/:id', auth, (req, res) => {
  db.prepare('DELETE FROM contacts WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// CSV Import
const multer = require('multer');
const upload = multer({ dest: '/tmp/uploads/' });
const { parse } = require('csv-parse/sync');
const fs = require('fs');

app.post('/api/contacts/import', auth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  try {
    const content = fs.readFileSync(req.file.path, 'utf-8');
    const records = parse(content, { columns: true, skip_empty_lines: true, trim: true });
    const insert = db.prepare('INSERT OR IGNORE INTO contacts (phone, name, email) VALUES (?, ?, ?)');
    const tx = db.transaction((rows) => {
      let imported = 0;
      for (const row of rows) {
        const phone = (row.phone || row.Phone || row.mobile || row.Mobile || row.number || '').replace(/[^0-9+]/g, '');
        if (!phone) continue;
        const name = row.name || row.Name || row.first_name || '';
        const email = row.email || row.Email || '';
        const r = insert.run(phone, name, email);
        if (r.changes > 0) imported++;
      }
      return imported;
    });
    const imported = tx(records);
    fs.unlinkSync(req.file.path);
    res.json({ imported, total: records.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============ TEMPLATES ============
app.get('/api/templates', auth, (req, res) => {
  const templates = db.prepare('SELECT * FROM templates ORDER BY created_at DESC').all();
  res.json(templates);
});

app.post('/api/templates', auth, (req, res) => {
  const { name, category, language, header_type, header_text, body, footer, buttons_json } = req.body;
  if (!name || !body) return res.status(400).json({ error: 'Name and body are required' });
  const r = db.prepare('INSERT INTO templates (name, category, language, header_type, header_text, body, footer, buttons_json) VALUES (?,?,?,?,?,?,?,?)').run(
    name, category || 'MARKETING', language || 'en', header_type || 'NONE', header_text || '', body, footer || '', JSON.stringify(buttons_json || [])
  );
  res.json({ id: r.lastInsertRowid });
});

app.put('/api/templates/:id', auth, (req, res) => {
  const { name, category, language, header_type, header_text, body, footer, buttons_json, status } = req.body;
  db.prepare('UPDATE templates SET name=?, category=?, language=?, header_type=?, header_text=?, body=?, footer=?, buttons_json=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(
    name, category, language, header_type, header_text, body, footer, JSON.stringify(buttons_json || []), status, req.params.id
  );
  res.json({ ok: true });
});

app.delete('/api/templates/:id', auth, (req, res) => {
  db.prepare('DELETE FROM templates WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Submit template to Meta
app.post('/api/templates/:id/submit', auth, async (req, res) => {
  const tpl = db.prepare('SELECT * FROM templates WHERE id = ?').get(req.params.id);
  if (!tpl) return res.status(404).json({ error: 'Template not found' });
  const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  if (!settings.whatsapp_token || !settings.waba_id) return res.status(400).json({ error: 'WhatsApp API not configured' });

  const fetch = require('node-fetch');
  const components = [];
  if (tpl.header_type !== 'NONE' && tpl.header_text) {
    components.push({ type: 'HEADER', format: tpl.header_type, text: tpl.header_text });
  }
  components.push({ type: 'BODY', text: tpl.body });
  if (tpl.footer) components.push({ type: 'FOOTER', text: tpl.footer });
  const buttons = JSON.parse(tpl.buttons_json || '[]');
  if (buttons.length) components.push({ type: 'BUTTONS', buttons });

  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${settings.waba_id}/message_templates`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${settings.whatsapp_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: tpl.name.toLowerCase().replace(/[^a-z0-9_]/g, '_'), language: tpl.language, category: tpl.category, components })
    });
    const data = await r.json();
    if (data.id) {
      db.prepare('UPDATE templates SET meta_template_id = ?, status = ? WHERE id = ?').run(data.id, 'PENDING', tpl.id);
      res.json({ ok: true, meta_id: data.id });
    } else {
      res.status(400).json({ error: data.error?.message || 'Failed to submit' });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============ CAMPAIGNS ============
app.get('/api/campaigns', auth, (req, res) => {
  const campaigns = db.prepare(`
    SELECT c.*, t.name as template_name FROM campaigns c
    LEFT JOIN templates t ON c.template_id = t.id
    ORDER BY c.created_at DESC
  `).all();
  res.json(campaigns);
});

app.post('/api/campaigns', auth, (req, res) => {
  const { name, template_id, segment_filter, scheduled_at } = req.body;
  if (!name || !template_id) return res.status(400).json({ error: 'Name and template are required' });
  const r = db.prepare('INSERT INTO campaigns (name, template_id, segment_filter, scheduled_at) VALUES (?,?,?,?)').run(
    name, template_id, segment_filter || '', scheduled_at || null
  );
  res.json({ id: r.lastInsertRowid });
});

app.post('/api/campaigns/:id/send', auth, async (req, res) => {
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
  if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
  const tpl = db.prepare('SELECT * FROM templates WHERE id = ?').get(campaign.template_id);
  if (!tpl) return res.status(404).json({ error: 'Template not found' });
  const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  if (!settings.whatsapp_token || !settings.phone_number_id) return res.status(400).json({ error: 'WhatsApp API not configured' });

  // Get contacts
  let contacts;
  if (campaign.segment_filter) {
    contacts = db.prepare(`SELECT * FROM contacts WHERE opted_in = 1 AND tags LIKE ?`).all(`%${campaign.segment_filter}%`);
  } else {
    contacts = db.prepare('SELECT * FROM contacts WHERE opted_in = 1').all();
  }
  if (!contacts.length) return res.status(400).json({ error: 'No contacts found' });

  db.prepare('UPDATE campaigns SET status = ?, total_recipients = ? WHERE id = ?').run('SENDING', contacts.length, campaign.id);

  // Insert recipients
  const insertRecip = db.prepare('INSERT INTO campaign_recipients (campaign_id, contact_id, phone) VALUES (?,?,?)');
  for (const c of contacts) insertRecip.run(campaign.id, c.id, c.phone);

  // Send messages async
  res.json({ ok: true, total: contacts.length });

  const fetch = require('node-fetch');
  let sent = 0, failed = 0;

  for (const contact of contacts) {
    try {
      const r = await fetch(`https://graph.facebook.com/v21.0/${settings.phone_number_id}/messages`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${settings.whatsapp_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: contact.phone,
          type: 'template',
          template: { name: tpl.name.toLowerCase().replace(/[^a-z0-9_]/g, '_'), language: { code: tpl.language } }
        })
      });
      const data = await r.json();
      if (data.messages?.[0]?.id) {
        sent++;
        const msgId = data.messages[0].id;
        db.prepare("UPDATE campaign_recipients SET status='SENT', message_id=?, sent_at=CURRENT_TIMESTAMP WHERE campaign_id=? AND contact_id=?").run(msgId, campaign.id, contact.id);
        db.prepare("INSERT INTO messages (contact_id, phone, direction, type, body, wa_message_id, campaign_id) VALUES (?,?,'outbound','template',?,?,?)").run(
          contact.id, contact.phone, tpl.body, msgId, campaign.id
        );
      } else {
        failed++;
        db.prepare("UPDATE campaign_recipients SET status='FAILED', error=? WHERE campaign_id=? AND contact_id=?").run(data.error?.message || 'Unknown', campaign.id, contact.id);
      }
    } catch (e) {
      failed++;
      db.prepare("UPDATE campaign_recipients SET status='FAILED', error=? WHERE campaign_id=? AND contact_id=?").run(e.message, campaign.id, contact.id);
    }
    // Rate limit: 80 messages per second max
    await new Promise(r => setTimeout(r, 50));
  }

  db.prepare('UPDATE campaigns SET status=?, sent_count=?, failed_count=?, completed_at=CURRENT_TIMESTAMP WHERE id=?').run('COMPLETED', sent, failed, campaign.id);
});

app.get('/api/campaigns/:id/stats', auth, (req, res) => {
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
  const recipients = db.prepare('SELECT status, COUNT(*) as count FROM campaign_recipients WHERE campaign_id = ? GROUP BY status').all(req.params.id);
  res.json({ campaign, recipients });
});

// ============ INBOX / MESSAGES ============
app.get('/api/conversations', auth, (req, res) => {
  const convos = db.prepare(`
    SELECT cv.*, c.name as contact_name FROM conversations cv
    LEFT JOIN contacts c ON cv.contact_id = c.id
    ORDER BY cv.last_message_at DESC
  `).all();
  res.json(convos);
});

app.get('/api/messages/:phone', auth, (req, res) => {
  const messages = db.prepare('SELECT * FROM messages WHERE phone = ? ORDER BY created_at ASC').all(req.params.phone);
  // Mark as read
  db.prepare('UPDATE conversations SET unread_count = 0 WHERE phone = ?').run(req.params.phone);
  res.json(messages);
});

app.post('/api/messages/send', auth, async (req, res) => {
  const { phone, message } = req.body;
  if (!phone || !message) return res.status(400).json({ error: 'Phone and message required' });
  const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  if (!settings.whatsapp_token || !settings.phone_number_id) return res.status(400).json({ error: 'WhatsApp API not configured' });

  const fetch = require('node-fetch');
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${settings.phone_number_id}/messages`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${settings.whatsapp_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: phone, type: 'text', text: { body: message } })
    });
    const data = await r.json();
    if (data.messages?.[0]?.id) {
      let contact = db.prepare('SELECT id FROM contacts WHERE phone = ?').get(phone);
      if (!contact) {
        const cr = db.prepare('INSERT INTO contacts (phone) VALUES (?)').run(phone);
        contact = { id: cr.lastInsertRowid };
      }
      db.prepare("INSERT INTO messages (contact_id, phone, direction, type, body, wa_message_id) VALUES (?,?,'outbound','text',?,?)").run(
        contact.id, phone, message, data.messages[0].id
      );
      // Update conversation
      db.prepare(`INSERT INTO conversations (contact_id, phone, last_message, last_message_at) VALUES (?,?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(phone) DO UPDATE SET last_message=?, last_message_at=CURRENT_TIMESTAMP`).run(contact.id, phone, message, message);
      res.json({ ok: true, message_id: data.messages[0].id });
    } else {
      res.status(400).json({ error: data.error?.message || 'Failed' });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============ WEBHOOK (Meta) ============
app.get('/api/webhook', (req, res) => {
  const settings = db.prepare('SELECT webhook_verify_token FROM settings WHERE id = 1').get();
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === settings.webhook_verify_token) {
    console.log('[Webhook] Verified');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

app.post('/api/webhook', (req, res) => {
  const body = req.body;
  if (body.object !== 'whatsapp_business_account') return res.sendStatus(404);

  for (const entry of (body.entry || [])) {
    for (const change of (entry.changes || [])) {
      const value = change.value;

      // Incoming messages
      if (value.messages) {
        for (const msg of value.messages) {
          const phone = msg.from;
          const contactInfo = value.contacts?.[0];

          // Upsert contact
          let contact = db.prepare('SELECT id FROM contacts WHERE phone = ?').get(phone);
          if (!contact) {
            const cr = db.prepare('INSERT INTO contacts (phone, name) VALUES (?, ?)').run(phone, contactInfo?.profile?.name || '');
            contact = { id: cr.lastInsertRowid };
          } else if (contactInfo?.profile?.name) {
            db.prepare('UPDATE contacts SET name = ? WHERE id = ? AND name = ?').run(contactInfo.profile.name, contact.id, '');
          }

          const msgBody = msg.text?.body || msg.caption || `[${msg.type}]`;
          db.prepare("INSERT INTO messages (contact_id, phone, direction, type, body, wa_message_id) VALUES (?,?,'inbound',?,?,?)").run(
            contact.id, phone, msg.type, msgBody, msg.id
          );

          // Upsert conversation
          db.prepare(`INSERT INTO conversations (contact_id, phone, last_message, last_message_at, unread_count)
            VALUES (?,?,?,CURRENT_TIMESTAMP,1)
            ON CONFLICT(phone) DO UPDATE SET last_message=?, last_message_at=CURRENT_TIMESTAMP, unread_count=unread_count+1`).run(
            contact.id, phone, msgBody, msgBody
          );
        }
      }

      // Status updates
      if (value.statuses) {
        for (const st of value.statuses) {
          const statusMap = { sent: 'sent', delivered: 'delivered', read: 'read', failed: 'failed' };
          db.prepare('UPDATE messages SET status = ? WHERE wa_message_id = ?').run(statusMap[st.status] || st.status, st.id);

          if (st.status === 'delivered') {
            db.prepare('UPDATE campaign_recipients SET status=?, delivered_at=CURRENT_TIMESTAMP WHERE message_id=?').run('DELIVERED', st.id);
          } else if (st.status === 'read') {
            db.prepare('UPDATE campaign_recipients SET status=?, read_at=CURRENT_TIMESTAMP WHERE message_id=?').run('READ', st.id);
          }
        }
      }
    }
  }
  res.sendStatus(200);
});

// ============ SETTINGS ============
app.get('/api/settings', auth, (req, res) => {
  const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  // Mask token
  if (settings.whatsapp_token) {
    settings.whatsapp_token_masked = settings.whatsapp_token.substring(0, 10) + '...' + settings.whatsapp_token.slice(-6);
  }
  res.json(settings);
});

app.put('/api/settings', auth, (req, res) => {
  const { whatsapp_token, phone_number_id, waba_id, webhook_verify_token, business_name } = req.body;
  db.prepare('UPDATE settings SET whatsapp_token=?, phone_number_id=?, waba_id=?, webhook_verify_token=?, business_name=?, updated_at=CURRENT_TIMESTAMP WHERE id=1').run(
    whatsapp_token, phone_number_id, waba_id, webhook_verify_token || 'buzzreach_verify', business_name || 'BuzzReach'
  );
  res.json({ ok: true });
});

// Test API connection
app.post('/api/settings/test', auth, async (req, res) => {
  const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get();
  if (!settings.whatsapp_token) return res.status(400).json({ error: 'Token not set' });
  const fetch = require('node-fetch');
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${settings.phone_number_id}`, {
      headers: { 'Authorization': `Bearer ${settings.whatsapp_token}` }
    });
    const data = await r.json();
    if (data.id) res.json({ ok: true, phone: data.display_phone_number, name: data.verified_name });
    else res.status(400).json({ error: data.error?.message || 'Connection failed' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n  BuzzReach running at http://localhost:${PORT}`);
  console.log(`  Default login: admin@buzzreach.io / admin123\n`);
});
