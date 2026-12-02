// Officer notifications: every alert appears in the in-app bell and, if the officer's
// email preference for that kind of alert is on (Alerts in the sidebar), is also emailed.
// Requester-facing emails are sent by emailService.sendEmail with the email templates.

const { createEmailTransporter, getSystemSettings } = require('./emailService');
const { safeColor } = require('../utils/html');
const { getPublicAppUrl } = require('./csatService');

const prisma = require('../lib/prisma');

// Which preference controls the email for each alert type (null = in-app only).
const EMAIL_PREFERENCE_BY_TYPE = {
  new_ticket: null, // in-app only; the queue email goes to the service desk mailbox (notifyNewTicket)
  assignment: 'emailOnAssignment',
  status_change: 'emailOnStatusChange',
  comment: 'emailOnNewComment',
  escalation: 'escalationAlerts',
  sla_warning: 'escalationAlerts',
  csat_low: 'escalationAlerts',
  knowledge_review: null
};

const DEFAULT_PREFERENCES = {
  emailOnNewTicket: true,
  emailOnAssignment: true,
  emailOnStatusChange: true,
  emailOnNewComment: true,
  dailyDigest: false,
  escalationAlerts: true
};

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

// Link that opens the web app straight on a ticket (after sign-in if needed).
// Returns null when no usable app address is configured, so emails simply omit the button.
function ticketUrl(ticketNumber) {
  if (!ticketNumber) return null;
  try {
    return `${getPublicAppUrl()}/?ticket=${encodeURIComponent(ticketNumber)}`;
  } catch {
    return null;
  }
}

function renderDetailRows(details, primaryColor) {
  return details
    .filter(([, value]) => value)
    .map(([label, value]) => {
      const urgent = label === 'Priority' && /very\s*high|critical|high/i.test(value);
      return `
              <tr>
                <td style="padding:8px 12px 8px 0;width:140px;vertical-align:top;color:#71717a;font-size:13px">${escapeHtml(label)}</td>
                <td style="padding:8px 0;vertical-align:top;font-size:14px;color:${urgent ? primaryColor : '#18181b'};${urgent ? 'font-weight:bold;' : ''}">${escapeHtml(value)}</td>
              </tr>`;
    })
    .join('');
}

// Officer alert email. Every ticket alert carries an "Open ticket" button; new-ticket alerts
// also carry the ticket's details and description.
function renderNotificationEmail(settings, { title, message, ticketNumber, details, description, intro }) {
  const primaryColor = safeColor(settings.primaryColor, '#990024');
  const organization = settings.organizationName || 'KUCCPS ICT Service Desk';
  const url = ticketUrl(ticketNumber);
  const descriptionText = String(description || '').trim();
  const shownDescription = descriptionText.length > 4000 ? `${descriptionText.slice(0, 4000)}…` : descriptionText;
  const rows = (details || []).filter(([, value]) => value);
  const button = url ? `
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 10px">
            <tr><td style="border-radius:6px;background:${primaryColor}">
              <a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 26px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:6px">Open ticket ${escapeHtml(ticketNumber || '')}</a>
            </td></tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#71717a">If the button does not work, copy this link into your browser:<br><a href="${escapeHtml(url)}" style="color:${primaryColor};word-break:break-all">${escapeHtml(url)}</a></p>` : '';

  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f4f5">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border:1px solid #e4e4e7;border-radius:8px;font-family:Arial,sans-serif">
        <tr><td style="background:${primaryColor};padding:18px 24px;border-radius:8px 8px 0 0">
          <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#ffffff">${escapeHtml(organization)}</div>
          <div style="font-size:20px;font-weight:bold;color:#ffffff;margin-top:4px">${escapeHtml(title)}</div>
        </td></tr>
        <tr><td style="padding:24px">
          ${intro ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#18181b">${escapeHtml(intro)}</p>` : ''}
          ${rows.length
            ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e4e4e7;border-bottom:1px solid #e4e4e7">${renderDetailRows(rows, primaryColor)}
            </table>`
            : `<p style="margin:0;font-size:14px;line-height:1.6;color:#18181b;white-space:pre-line">${escapeHtml(message)}</p>`}
          ${shownDescription ? `
          <div style="margin-top:20px;font-size:13px;font-weight:bold;color:#18181b">Description</div>
          <div style="margin-top:6px;padding:14px 16px;background:#fafafa;border:1px solid #e4e4e7;border-left:4px solid ${primaryColor};border-radius:6px;font-size:14px;line-height:1.6;color:#27272a;white-space:pre-line">${escapeHtml(shownDescription)}</div>` : ''}
          ${button}
        </td></tr>
        <tr><td style="padding:14px 24px;background:#fafafa;border-top:1px solid #e4e4e7;border-radius:0 0 8px 8px;font-size:11px;line-height:1.5;color:#71717a">
          Please do not reply to this email. Open the ticket to respond to the requester.<br>
          Sent by the ICT service desk alerts (Alerts in the sidebar, or the new-ticket alert list in Settings).
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const text = [
    title,
    '',
    ...(intro ? [intro, ''] : []),
    ...(rows.length ? rows.map(([label, value]) => `${label}: ${value}`) : [message]),
    ...(shownDescription ? ['', 'Description:', shownDescription] : []),
    ...(url ? ['', `Open ticket: ${url}`] : []),
    '',
    'Please do not reply to this email. Open the ticket to respond to the requester.'
  ].join('\n');

  return { html, text };
}

async function sendEmailNotification(to, { title, message, ticketNumber, details, description, intro, subject: customSubject }) {
  if (!to) return;

  const [settings, transporter] = await Promise.all([
    getSystemSettings(),
    createEmailTransporter()
  ]);
  const from = settings.smtpUser || settings.supportEmail || process.env.EMAIL_USER;
  if (!from) throw new Error('No sender email is configured');
  // Test mode sends every email to the ICT test mailbox instead of real recipients.
  const testAddress = settings.emailTestMode && settings.emailTestAddress ? settings.emailTestAddress : null;
  const baseSubject = customSubject || title;
  const subject = ticketNumber ? `[Ticket #${ticketNumber}] ${baseSubject}` : baseSubject;
  const { html, text } = renderNotificationEmail(settings, { title, message, ticketNumber, details, description, intro });

  await transporter.sendMail({
    from: { name: settings.emailFromName || 'KUCCPS IT Support', address: from },
    to: testAddress || to,
    subject: testAddress ? `[TEST → ${to}] ${subject}` : subject,
    html,
    text,
    // Marks the alert as machine-generated so the support mailbox's email intake never
    // turns it into a ticket, even if it is delivered to (or forwarded into) that mailbox.
    headers: { 'Auto-Submitted': 'auto-generated', 'X-KUCCPS-Alert': 'officer-notification' }
  });
}

// Creates an in-app notification. Returns { notification, created } — `created` is false
// when a notification with the same dedupe key already existed (so nothing is re-sent).
async function createNotification({ userId, ticketId, type, title, message, dedupeKey }) {
  try {
    if (dedupeKey) {
      const existing = await prisma.notification.findUnique({
        where: { userId_dedupeKey: { userId, dedupeKey } }
      });
      if (existing) return { notification: existing, created: false };
      try {
        const notification = await prisma.notification.create({
          data: { userId, ticketId, type, title, message, dedupeKey }
        });
        return { notification, created: true };
      } catch (error) {
        if (error.code !== 'P2002') throw error;
        const notification = await prisma.notification.findUnique({
          where: { userId_dedupeKey: { userId, dedupeKey } }
        });
        return { notification, created: false };
      }
    }
    const notification = await prisma.notification.create({
      data: { userId, ticketId, type, title, message }
    });
    return { notification, created: true };
  } catch (error) {
    console.error('Create notification failed:', { userId, type, message: error.message });
    return { notification: null, created: false };
  }
}

async function getPreferences(userId) {
  const preferences = await prisma.notificationPreference.findUnique({ where: { userId } });
  return { ...DEFAULT_PREFERENCES, ...(preferences || {}) };
}

// Returns the address emailed, or false when no email was sent.
async function emailIfWanted({ userId, type, title, message, ticketNumber, email = {} }) {
  const preferenceKey = EMAIL_PREFERENCE_BY_TYPE[type];
  if (!preferenceKey) return false;
  const [preferences, user] = await Promise.all([
    getPreferences(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { email: true } })
  ]);
  if (!preferences[preferenceKey] || !user?.email) return false;
  try {
    await sendEmailNotification(user.email, { title, message, ticketNumber, ...email });
    return user.email.toLowerCase();
  } catch (error) {
    console.error('Notification email failed:', { userId, type, message: error.message });
    return false;
  }
}

async function createTicketNotification({ userId, ticket, type, title, message, dedupeKey }) {
  const result = await createNotification({ userId, ticketId: ticket.id, type, title, message, dedupeKey });
  if (result.created) {
    await emailIfWanted({ userId, type, title, message, ticketNumber: ticket.ticketNumber });
  }
  return result.notification;
}

// Alerts everyone whose role grants `permission` (e.g. all officers for a new ticket).
async function notifyPermissionHolders({ permission, excludeUserIds = [], ticket, type, title, message, dedupeKey }) {
  const holders = await prisma.user.findMany({
    where: {
      id: { notIn: excludeUserIds.filter(Boolean) },
      roleAssignments: { some: { role: { permissions: { some: { permission: { key: permission } } } } } }
    },
    select: { id: true }
  });
  for (const holder of holders) {
    if (ticket) {
      await createTicketNotification({ userId: holder.id, ticket, type, title, message, dedupeKey });
    } else {
      const result = await createNotification({ userId: holder.id, type, title, message, dedupeKey });
      if (result.created) await emailIfWanted({ userId: holder.id, type, title, message });
    }
  }
  return holders.length;
}

function parseEmailList(value) {
  return [...new Set(String(value || '')
    .split(/[,;\s]+/)
    .map(item => item.trim().toLowerCase())
    .filter(item => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item)))];
}

const SOURCE_LABELS = {
  web: 'Web / Google Workspace add-on',
  email: 'Email to the support mailbox'
};

// The detail rows shown in a new-ticket alert email.
function newTicketDetails(ticket, { requesterName, expectedResolution, source } = {}) {
  const requester = requesterName && requesterName.toLowerCase() !== String(ticket.requesterEmail || '').toLowerCase()
    ? `${requesterName} <${ticket.requesterEmail}>`
    : ticket.requesterEmail;
  return [
    ['Ticket', ticket.ticketNumber],
    ['Subject', ticket.subject],
    ['Requester', requester],
    ['Directorate', ticket.department?.name],
    ['Category', ticket.category],
    ['Priority', ticket.priority],
    ['Resolution due', expectedResolution],
    ['Received via', SOURCE_LABELS[source] || source]
  ];
}

// Alerts the service desk that a new ticket is waiting.
// - Officers who can work tickets see it in the bell (in-app only, never emailed).
// - The "New ticket in the queue" email goes only to the service desk mailbox: the
//   New ticket alert addresses in Settings → Service Desk, or the support email if none
//   are set. The requester is never sent this alert.
async function notifyNewTicket(ticket, { requesterName, expectedResolution, source } = {}) {
  const title = 'New ticket in the queue';
  const message = `${ticket.ticketNumber}: ${ticket.subject}
From: ${ticket.requesterEmail} · ${ticket.category} · ${ticket.priority}${expectedResolution ? `
Expected resolution: ${expectedResolution}` : ''}`;
  const email = {
    subject: `New ticket: ${ticket.subject}`,
    intro: 'A new ticket has been logged and is waiting to be claimed.',
    details: newTicketDetails(ticket, { requesterName, expectedResolution, source }),
    description: ticket.description
  };

  const holders = await prisma.user.findMany({
    where: { roleAssignments: { some: { role: { permissions: { some: { permission: { key: 'tickets.work' } } } } } } },
    select: { id: true }
  });
  for (const holder of holders) {
    await createNotification({ userId: holder.id, ticketId: ticket.id, type: 'new_ticket', title, message });
  }

  const settings = await getSystemSettings();
  const requester = String(ticket.requesterEmail || '').toLowerCase();
  const configured = parseEmailList(settings.newTicketAlertEmails);
  const recipients = (configured.length ? configured : parseEmailList(settings.supportEmail))
    .filter(address => address !== requester);
  let emailed = 0;
  for (const address of recipients) {
    try {
      await sendEmailNotification(address, { title, message, ticketNumber: ticket.ticketNumber, ...email });
      emailed += 1;
    } catch (error) {
      console.error('New ticket alert email failed:', { address, message: error.message });
    }
  }
  return { officers: holders.length, emailed };
}

// Morning summary for officers who opted in: their open tickets and anything overdue.
async function sendDailyDigests(now = new Date()) {
  const subscribers = await prisma.notificationPreference.findMany({
    where: { dailyDigest: true },
    select: { user: { select: { id: true, name: true, email: true } } }
  });
  let sent = 0;
  for (const { user } of subscribers) {
    if (!user?.email) continue;
    const open = await prisma.ticket.findMany({
      where: { assignedToId: user.id, status: { in: ['Open', 'InProgress', 'OnHold'] } },
      select: { ticketNumber: true, subject: true, status: true, priority: true, slaDueAt: true },
      orderBy: [{ slaDueAt: 'asc' }]
    });
    const unclaimed = await prisma.ticket.count({ where: { assignedToId: null, status: 'Open' } });
    const overdue = open.filter(ticket => ticket.status !== 'OnHold' && ticket.slaDueAt && ticket.slaDueAt < now);
    const lines = open.slice(0, 25).map(ticket =>
      `• ${ticket.ticketNumber} [${ticket.status}, ${ticket.priority}] ${ticket.subject}${ticket.slaDueAt ? ` — due ${ticket.slaDueAt.toLocaleString('en-GB', { timeZone: process.env.TICKET_TIMEZONE || 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}`
    );
    const message = [
      `Good morning ${user.name || ''}.`,
      `You have ${open.length} open ticket(s)${overdue.length ? `, ${overdue.length} overdue` : ''}. ${unclaimed} ticket(s) are waiting to be claimed in the queue.`,
      '',
      ...(lines.length ? lines : ['You have no open tickets.']),
      ...(open.length > 25 ? [`…and ${open.length - 25} more.`] : [])
    ].join('\n');
    try {
      await sendEmailNotification(user.email, { title: 'Your daily ticket summary', message });
      sent += 1;
    } catch (error) {
      console.error('Daily digest failed:', { userId: user.id, message: error.message });
    }
  }
  return sent;
}

module.exports = {
  DEFAULT_PREFERENCES,
  EMAIL_PREFERENCE_BY_TYPE,
  createNotification,
  createTicketNotification,
  newTicketDetails,
  notifyNewTicket,
  notifyPermissionHolders,
  renderNotificationEmail,
  sendDailyDigests,
  sendEmailNotification
};
