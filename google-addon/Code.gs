/**
 * KUCCPS IT Support - Google Workspace add-on for Gmail.
 *
 * Staff log ICT tickets from Gmail (optionally from the email they are reading) and rate the
 * service once a ticket is closed. Tickets go to the KUCCPS ICT service desk.
 *
 * One-time setup (Apps Script editor → Project Settings → Script Properties):
 *   API_URL          public HTTPS address of the service desk API, e.g. https://<public address>/api
 *   BACKEND_API_KEY  the service desk's PUBLIC_TICKET_API_KEY (ask the system administrator)
 *   SUPPORT_EMAIL    optional, defaults to support@kuccps.ac.ke
 * Then run checkConfiguration() once from the editor to confirm the connection.
 */

const DEFAULT_CONFIG = {
  API_URL: '',
  SUPPORT_EMAIL: 'support@kuccps.ac.ke'
};

// KUCCPS logo, served from the project's public GitHub repository (always reachable by Google).
const ASSET_BASE = 'https://raw.githubusercontent.com/Felix273/kuccps-ticketing-system/main/google-addon/assets/';
const LOGO_ICON = ASSET_BASE + 'kuccps-icon-128.png';
const LOGO_BANNER = ASSET_BASE + 'kuccps-banner.png';
const BRAND_COLOR = '#911414';

// ICT Service Charter categories, spelled exactly as the service desk expects.
const ISSUE_CATEGORIES = [
  'Hardware Support',
  'Software Support',
  'Equipment Issuance',
  'Incident/Problem Resolution',
  'Information Inquiry',
  'Provision of Information',
  'Software Development'
];
const DEFAULT_CATEGORY = 'Incident/Problem Resolution';

// [value sent to the service desk, label shown to staff]
const PRIORITY_LEVELS = [
  ['VeryHigh', 'Very High - work has stopped'],
  ['High', 'High - work is seriously affected'],
  ['Medium', 'Medium - work is affected'],
  ['Low', 'Low - minor inconvenience'],
  ['VeryLow', 'Very Low - request or question']
];

// Ask for a rating only for tickets closed in the last few days.
const CSAT_PROMPT_DAYS = 14;
const MAX_DESCRIPTION = 10000;

/* ------------------------------------------------------------------ triggers */

function onHomepage() {
  return buildHome_({});
}

function onGmailOpen(e) {
  return buildHome_({ prefill: readOpenMessage_(e) });
}

function onComposeOpen() {
  return buildHome_({});
}

// The add-on's menu item ("Log an IT ticket") must return a universal action response.
function onUniversalAction() {
  return CardService.newUniversalActionResponseBuilder()
    .displayAddOnCards([buildHome_({ skipCsat: true })])
    .build();
}

// "Back" from result cards.
function showHome() {
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().updateCard(buildHome_({ skipCsat: true })))
    .build();
}

/* ------------------------------------------------------------------ configuration */

function getConfig_() {
  const properties = PropertiesService.getScriptProperties();
  const apiUrl = (clean_(properties.getProperty('API_URL')) || DEFAULT_CONFIG.API_URL)
    .replace(/\/public\/tickets\/?$/i, '')
    .replace(/\/+$/, '');
  return {
    API_URL: apiUrl,
    TICKETS_URL: apiUrl + '/public/tickets',
    MY_TICKETS_URL: apiUrl + '/public/tickets/my-tickets',
    CSAT_URL: apiUrl + '/public/tickets/csat',
    BACKEND_API_KEY: clean_(properties.getProperty('BACKEND_API_KEY')),
    SUPPORT_EMAIL: clean_(properties.getProperty('SUPPORT_EMAIL')) || DEFAULT_CONFIG.SUPPORT_EMAIL
  };
}

function configProblem_(config) {
  if (!/^https:\/\//i.test(config.API_URL)) return 'The add-on is not connected yet: API_URL is missing in Script Properties.';
  if (!config.BACKEND_API_KEY) return 'The add-on is not connected yet: BACKEND_API_KEY is missing in Script Properties.';
  return '';
}

/**
 * Run from the Apps Script editor after setting the Script Properties.
 * Logs whether the service desk can be reached with the configured key.
 */
function checkConfiguration() {
  const config = getConfig_();
  const problem = configProblem_(config);
  if (problem) {
    Logger.log('NOT READY: ' + problem);
    return;
  }
  const result = callApi_('get', config.MY_TICKETS_URL + '?email=' + encodeURIComponent(Session.getActiveUser().getEmail() || 'test@kuccps.ac.ke'), null, config);
  Logger.log(result.success
    ? 'READY: connected to ' + config.API_URL + ' (' + (result.tickets || []).length + ' of your tickets found).'
    : 'NOT READY: ' + result.message);
}

/* ------------------------------------------------------------------ cards */

function buildHome_(options) {
  const config = getConfig_();
  const userEmail = Session.getActiveUser().getEmail();
  if (!options.skipCsat && !configProblem_(config)) {
    const pending = findTicketAwaitingRating_(userEmail, config);
    if (pending) return buildRatingCard_(pending);
  }
  return buildTicketForm_(userEmail, config, options.prefill || {});
}

function header_(title, subtitle) {
  const header = CardService.newCardHeader()
    .setTitle(title)
    .setImageUrl(LOGO_ICON)
    .setImageStyle(CardService.ImageStyle.SQUARE)
    .setImageAltText('KUCCPS');
  if (subtitle) header.setSubtitle(subtitle);
  return header;
}

function buildTicketForm_(userEmail, config, prefill) {
  const card = CardService.newCardBuilder()
    .setName('ticketForm')
    .setHeader(header_('KUCCPS IT Support', 'Log an ICT support ticket'));

  const intro = CardService.newCardSection();
  intro.addWidget(CardService.newImage().setImageUrl(LOGO_BANNER).setAltText('Kenya Universities and Colleges Central Placement Service'));
  intro.addWidget(CardService.newDecoratedText()
    .setTopLabel('Requester')
    .setText(escape_(userEmail || 'Unknown user'))
    .setWrapText(true));
  const problem = configProblem_(config);
  if (problem) {
    intro.addWidget(CardService.newTextParagraph().setText('<font color="#b91c1c"><b>' + escape_(problem) + '</b> Please contact ICT.</font>'));
  }
  card.addSection(intro);

  const form = CardService.newCardSection().setHeader('Ticket details');
  if (prefill.subject) {
    form.addWidget(CardService.newTextParagraph().setText('<font color="#6b7280">Filled in from the email you are reading. Edit as needed.</font>'));
  }

  const category = CardService.newSelectionInput()
    .setType(CardService.SelectionInputType.DROPDOWN)
    .setTitle('Category')
    .setFieldName('category');
  ISSUE_CATEGORIES.forEach(function (name) {
    category.addItem(name, name, name === DEFAULT_CATEGORY);
  });
  form.addWidget(category);

  const priority = CardService.newSelectionInput()
    .setType(CardService.SelectionInputType.DROPDOWN)
    .setTitle('Priority')
    .setFieldName('priority');
  PRIORITY_LEVELS.forEach(function (level) {
    priority.addItem(level[1], level[0], level[0] === 'Medium');
  });
  form.addWidget(priority);

  form.addWidget(CardService.newTextInput()
    .setFieldName('subject')
    .setTitle('Subject *')
    .setHint('e.g. Printer on 3rd floor not printing')
    .setValue(prefill.subject || ''));

  form.addWidget(CardService.newTextInput()
    .setFieldName('description')
    .setTitle('Description *')
    .setHint('What happened, where, since when, and any error message')
    .setMultiline(true)
    .setValue(prefill.description || ''));

  form.addWidget(CardService.newButtonSet().addButton(CardService.newTextButton()
    .setText('Submit ticket')
    .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
    .setBackgroundColor(BRAND_COLOR)
    .setOnClickAction(CardService.newAction().setFunctionName('submitTicket').setLoadIndicator(CardService.LoadIndicator.SPINNER))));

  form.addWidget(CardService.newTextParagraph().setText(
    '<font color="#6b7280">You will get a confirmation with your ticket number, and updates, from ' + escape_(config.SUPPORT_EMAIL) + '.</font>'));
  card.addSection(form);
  return card.build();
}

function buildRatingCard_(ticket) {
  const card = CardService.newCardBuilder()
    .setName('rating')
    .setHeader(header_('How did we do?', 'Ticket ' + ticket.ticketNumber + ' is closed'));

  const section = CardService.newCardSection();
  section.addWidget(CardService.newTextParagraph().setText(
    'Your request <b>' + escape_(ticket.subject) + '</b> has been resolved. Please rate the support you received.'));

  const rating = CardService.newSelectionInput()
    .setType(CardService.SelectionInputType.RADIO_BUTTON)
    .setTitle('Your rating')
    .setFieldName('rating');
  [['5', '★★★★★  Excellent'], ['4', '★★★★  Good'], ['3', '★★★  Satisfactory'], ['2', '★★  Poor'], ['1', '★  Very poor']]
    .forEach(function (option) { rating.addItem(option[1], option[0], option[0] === '5'); });
  section.addWidget(rating);

  section.addWidget(CardService.newTextInput()
    .setFieldName('comment')
    .setTitle('Comments (optional)')
    .setMultiline(true));

  section.addWidget(CardService.newButtonSet()
    .addButton(CardService.newTextButton()
      .setText('Submit rating')
      .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
      .setBackgroundColor(BRAND_COLOR)
      .setOnClickAction(CardService.newAction()
        .setFunctionName('submitRating')
        .setParameters({ ticketId: String(ticket.id), ticketNumber: String(ticket.ticketNumber) })
        .setLoadIndicator(CardService.LoadIndicator.SPINNER)))
    .addButton(CardService.newTextButton()
      .setText('Skip - log a new ticket')
      .setOnClickAction(CardService.newAction().setFunctionName('showHome'))));
  card.addSection(section);
  return card.build();
}

function resultCard_(ok, title, lines) {
  const config = getConfig_();
  const card = CardService.newCardBuilder().setHeader(header_(title, ok ? 'KUCCPS IT Support' : 'Something went wrong'));
  const section = CardService.newCardSection();
  lines.forEach(function (line) { section.addWidget(CardService.newTextParagraph().setText(line)); });
  if (!ok) {
    section.addWidget(CardService.newTextParagraph().setText(
      '<font color="#6b7280">If this keeps happening, email ' + escape_(config.SUPPORT_EMAIL) + '.</font>'));
  }
  section.addWidget(CardService.newButtonSet().addButton(CardService.newTextButton()
    .setText(ok ? 'Log another ticket' : 'Back')
    .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
    .setBackgroundColor(BRAND_COLOR)
    .setOnClickAction(CardService.newAction().setFunctionName('showHome'))));
  card.addSection(section);
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().updateCard(card.build()))
    .build();
}

function notify_(text) {
  return CardService.newActionResponseBuilder()
    .setNotification(CardService.newNotification().setText(text))
    .build();
}

/* ------------------------------------------------------------------ actions */

function submitTicket(e) {
  const config = getConfig_();
  const problem = configProblem_(config);
  if (problem) return resultCard_(false, 'Not connected', [escape_(problem)]);

  const input = (e && e.formInput) || {};
  const subject = clean_(input.subject);
  const description = clean_(input.description);
  if (subject.length < 3) return notify_('Please enter a subject (at least 3 characters).');
  if (description.length < 5) return notify_('Please describe the problem (at least 5 characters).');

  const userEmail = Session.getActiveUser().getEmail();
  if (!userEmail) return resultCard_(false, 'Could not identify you', ['Gmail did not share your email address with the add-on. Please sign in again and retry.']);

  const result = callApi_('post', config.TICKETS_URL, {
    subject: subject.slice(0, 255),
    description: description.slice(0, MAX_DESCRIPTION),
    requesterEmail: userEmail,
    category: ISSUE_CATEGORIES.indexOf(input.category) >= 0 ? input.category : DEFAULT_CATEGORY,
    priority: input.priority || 'Medium'
  }, config);

  if (!result.success || !result.ticket) {
    return resultCard_(false, 'Ticket not submitted', [escape_(result.message || 'The service desk did not accept the ticket.')]);
  }
  const ticket = result.ticket;
  const lines = [
    '<b>Ticket ' + escape_(ticket.ticketNumber) + '</b> has been logged.',
    escape_(ticket.subject || subject)
  ];
  if (ticket.expectedResolution || ticket.slaDueAt) {
    lines.push('<b>Expected resolution:</b> ' + escape_(ticket.expectedResolution || formatDate_(ticket.slaDueAt)));
  }
  lines.push('<font color="#6b7280">A confirmation has been emailed to you. Reply to that email to add information.</font>');
  return resultCard_(true, 'Ticket submitted', lines);
}

function submitRating(e) {
  const config = getConfig_();
  const params = (e && e.parameters) || {};
  const input = (e && e.formInput) || {};
  const rating = parseInt(input.rating, 10);
  if (!params.ticketId) return notify_('The ticket could not be identified. Please reopen the add-on.');
  if (!(rating >= 1 && rating <= 5)) return notify_('Please choose a rating.');

  const result = callApi_('post', config.CSAT_URL, {
    ticketId: params.ticketId,
    rating: rating,
    comment: clean_(input.comment).slice(0, 2000),
    requesterEmail: Session.getActiveUser().getEmail()
  }, config);

  if (!result.success) {
    return resultCard_(false, 'Rating not saved', [escape_(result.message || 'Please try again.')]);
  }
  return resultCard_(true, 'Thank you', [rating >= 3
    ? 'Thank you for rating ticket <b>' + escape_(params.ticketNumber) + '</b>.'
    : 'Thank you for your feedback on ticket <b>' + escape_(params.ticketNumber) + '</b>. An ICT supervisor has been alerted to follow up.']);
}

/* ------------------------------------------------------------------ helpers */

function findTicketAwaitingRating_(userEmail, config) {
  if (!userEmail) return null;
  const result = callApi_('get', config.MY_TICKETS_URL + '?email=' + encodeURIComponent(userEmail), null, config);
  if (!result.success || !result.tickets) return null;
  const cutoff = Date.now() - CSAT_PROMPT_DAYS * 24 * 60 * 60 * 1000;
  for (let i = 0; i < result.tickets.length; i += 1) {
    const ticket = result.tickets[i];
    const closedAt = ticket.resolvedAt ? new Date(ticket.resolvedAt).getTime() : 0;
    if ((ticket.status === 'Closed' || ticket.status === 'Resolved') && !ticket.csatRated && closedAt >= cutoff) {
      return ticket;
    }
  }
  return null;
}

// Prefills the form from the email open in Gmail (subject and the start of the message).
function readOpenMessage_(e) {
  try {
    if (!e || !e.gmail || !e.gmail.messageId || !e.gmail.accessToken) return {};
    GmailApp.setCurrentMessageAccessToken(e.gmail.accessToken);
    const message = GmailApp.getMessageById(e.gmail.messageId);
    const subject = clean_(message.getSubject()).replace(/^((re|fw|fwd)\s*:\s*)+/i, '');
    const body = clean_(message.getPlainBody()).split(/\n\s*On .+wrote:\s*\n/)[0].slice(0, 3000);
    return {
      subject: subject,
      description: 'From: ' + message.getFrom() + '\n\n' + body
    };
  } catch (error) {
    Logger.log('Could not read the open message: ' + error);
    return {};
  }
}

function callApi_(method, url, payload, config) {
  try {
    const options = {
      method: method,
      headers: { 'X-API-Key': config.BACKEND_API_KEY },
      muteHttpExceptions: true,
      followRedirects: true
    };
    if (payload) {
      options.contentType = 'application/json';
      options.payload = JSON.stringify(payload);
    }
    const response = UrlFetchApp.fetch(url, options);
    const status = response.getResponseCode();
    let body;
    try {
      body = JSON.parse(response.getContentText());
    } catch (parseError) {
      return { success: false, message: 'The service desk could not be reached (HTTP ' + status + ').' };
    }
    if (status === 401 || status === 403) return { success: false, message: 'The add-on key was rejected by the service desk. Please contact ICT.' };
    if (status === 429) return { success: false, message: 'Too many requests. Please wait a few minutes and try again.' };
    if (status < 200 || status >= 300) return { success: false, message: body.message || ('The service desk returned HTTP ' + status + '.') };
    return body;
  } catch (error) {
    Logger.log('Service desk request failed: ' + error);
    return { success: false, message: 'The service desk could not be reached. Please try again shortly.' };
  }
}

function formatDate_(value) {
  try {
    return Utilities.formatDate(new Date(value), 'Africa/Nairobi', "EEE, d MMM yyyy 'at' HH:mm");
  } catch (error) {
    return String(value);
  }
}

function clean_(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

function escape_(value) {
  return clean_(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
