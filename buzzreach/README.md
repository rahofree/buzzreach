# BuzzReach — WhatsApp Business API Platform

A self-hosted WhatsApp Business API management platform. Send broadcasts, manage contacts, automate conversations, and handle customer chats — all from one dashboard.

## Features

- **Dashboard** — Real-time stats, message charts, campaign overview
- **Contacts** — Add, import CSV, tag, segment, search
- **Campaigns** — Create broadcast campaigns with message templates, send to segments
- **Inbox** — Shared team inbox for WhatsApp conversations, real-time replies
- **Templates** — Create & submit message templates to Meta for approval
- **Settings** — WhatsApp Cloud API configuration, webhook setup
- **Webhook** — Automatic incoming message handling, delivery/read status updates

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: SQLite (zero config, file-based)
- **Frontend**: Vanilla HTML/CSS/JS (SPA)
- **API**: Meta WhatsApp Cloud API v21.0

## Setup

### 1. Install

```bash
npm install
```

### 2. Run

```bash
npm start
```

Server starts at **http://localhost:3000**

### 3. Login

```
Email: admin@buzzreach.io
Password: admin123
```

### 4. Configure WhatsApp API

1. Go to **Settings** in the dashboard
2. Enter your **WhatsApp Access Token** (from Meta Business Suite)
3. Enter your **Phone Number ID** and **WABA ID**
4. Click **Save Settings** then **Test Connection**

### 5. Set Up Webhook (for receiving messages)

1. In Meta Developer Dashboard, go to WhatsApp > Configuration
2. Set Webhook URL to: `https://your-domain.com/api/webhook`
3. Set Verify Token to: `buzzreach_verify` (or what you set in Settings)
4. Subscribe to: `messages`, `messaging_postbacks`

## Getting WhatsApp API Access

1. Create a Meta Developer account at https://developers.facebook.com
2. Create a new app > Business type
3. Add WhatsApp product
4. Get your Phone Number ID and Access Token from the API Setup page
5. For production: submit your app for review and get a permanent token

## File Structure

```
buzzreach/
├── server.js          # Express server + all API routes
├── db.js              # SQLite database schema & init
├── package.json       # Dependencies
├── buzzreach.db       # SQLite database (created on first run)
├── public/
│   ├── index.html     # SPA entry point
│   ├── css/
│   │   └── app.css    # All styles
│   └── js/
│       └── app.js     # SPA router + all page logic
└── README.md
```

## Environment Variables (optional)

```
PORT=3000                              # Server port
SESSION_SECRET=your_secret_key         # Session encryption key
```

## License

MIT
