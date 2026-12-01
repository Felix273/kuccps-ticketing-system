const test = require('node:test');
const assert = require('node:assert/strict');

process.env.PUBLIC_APP_URL = 'https://itsupport.example.test';
const { renderNotificationEmail, newTicketDetails } = require('../src/services/notificationService');
const { isAutomatedMessage } = require('../src/services/emailService');

const ticket = {
  ticketNumber: 'TICK-20261201-0001',
  subject: 'Printer <offline>',
  description: 'The 2nd floor printer shows offline.\nTried restarting it.',
  requesterEmail: 'jane@kuccps.ac.ke',
  category: 'Hardware Support',
  priority: 'High',
  department: { name: 'Finance' }
};

test('new ticket alert carries the details, description and an Open ticket link', () => {
  const details = newTicketDetails(ticket, { requesterName: 'Jane Doe', expectedResolution: '2 Dec 2026, 10:00', source: 'email' });
  const { html, text } = renderNotificationEmail({ primaryColor: '#990024' }, {
    title: 'New ticket in the queue', message: 'unused', ticketNumber: ticket.ticketNumber, details, description: ticket.description
  });
  const link = 'https://itsupport.example.test/?ticket=TICK-20261201-0001';
  assert.ok(html.includes(`href="${link}"`));
  assert.ok(html.includes('Open ticket TICK-20261201-0001'));
  assert.ok(html.includes('Printer &lt;offline&gt;'), 'requester text is escaped');
  assert.ok(html.includes('Jane Doe &lt;jane@kuccps.ac.ke&gt;'));
  for (const expected of ['Finance', 'Hardware Support', 'High', '2 Dec 2026, 10:00', 'Email to the support mailbox', 'Tried restarting it.']) {
    assert.ok(html.includes(expected), expected);
    assert.ok(text.includes(expected), expected);
  }
  assert.ok(text.includes(`Open ticket: ${link}`));
});

test('the officer alert never becomes a ticket when it reaches the support mailbox', () => {
  const headers = new Map([['x-kuccps-alert', 'officer-notification']]);
  assert.equal(isAutomatedMessage({ headers }, 'someone.else@kuccps.ac.ke', new Set()), true);
  const human = new Map();
  assert.equal(isAutomatedMessage({ headers: human }, 'jane@kuccps.ac.ke', new Set(['itsupport@kuccps.ac.ke'])), false);
});
