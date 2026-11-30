// Suggested solutions for a ticket.
//
// Everything runs on this server: no ticket data leaves KUCCPS.
// Sources: closed tickets (their resolution notes) and published knowledge
// articles (including text extracted from uploaded documents).
// Matching: TF-IDF cosine similarity over normalised text, where common IT
// synonyms collapse to one concept ("beamer" = "projector", "wireless" = "wifi").
// Ranking: relevance, adjusted by evidence the fix worked (officer-rated
// effectiveness, requester rating, reusable flag, officer feedback, recency).

const fs = require('fs');
const path = require('path');
const prisma = require('../lib/prisma');

// ── Text normalisation ─────────────────────────────────────────────────────

const STOP_WORDS = new Set(`
a about above after again against all also am an and any are as at be because been before being below between both but by
can cannot could did do does doing down during each few for from further had has have having he her here hers him his how
i if in into is it its itself just me more most my no nor not of off on once only or other our ours out over own same she
should so some such than that the their theirs them then there these they this those through to too under until up very
was we were what when where which while who whom why will with would you your yours yourself
hi hello dear regards thanks thank kindly please team support kuccps sir madam good morning afternoon evening best
ticket issue issues request problem problems help assist assistance urgent asap today yesterday now still again also get
got need needs needed want able unable could would via sent send re fw fwd wrote message email-ed
`.split(/\s+/).filter(Boolean));

// Phrases first (multi-word), then single words. Each maps to a concept token.
const CONCEPTS = [
  { concept: 'nodisplay', label: 'no display / no signal', phrases: ['no signal', 'not displaying', 'no display', 'blank screen', 'black screen', 'screen is blank', 'screen blank', 'no picture', 'not showing'] },
  { concept: 'projector', label: 'projector', words: ['projector', 'projectors', 'beamer', 'projection', 'smartboard'] },
  { concept: 'display', label: 'monitor / screen', words: ['monitor', 'monitors', 'screen', 'screens', 'display', 'displays', 'tv'] },
  { concept: 'cable', label: 'cable / connector', words: ['hdmi', 'vga', 'cable', 'cables', 'adapter', 'adaptor', 'dongle', 'connector'] },
  { concept: 'wifi', label: 'Wi-Fi', phrases: ['wi fi', 'wi-fi', 'access point', 'wireless network'], words: ['wifi', 'wireless', 'wlan', 'ssid', 'hotspot'] },
  { concept: 'network', label: 'network / internet', phrases: ['no internet', 'internet connection'], words: ['network', 'internet', 'lan', 'ethernet', 'connectivity', 'router', 'switch', 'dns', 'dhcp'] },
  { concept: 'printer', label: 'printer', phrases: ['print spooler'], words: ['printer', 'printers', 'print', 'printing', 'prints', 'printed', 'toner', 'cartridge', 'kyocera', 'laserjet', 'spooler'] },
  { concept: 'scanner', label: 'scanner', words: ['scanner', 'scan', 'scanning', 'scanned', 'photocopier', 'copier'] },
  { concept: 'paperjam', label: 'paper jam', phrases: ['paper jam', 'paper jammed', 'jammed paper'], words: ['jam', 'jammed'] },
  { concept: 'email', label: 'email', words: ['email', 'emails', 'e-mail', 'mail', 'outlook', 'mailbox', 'inbox', 'gmail'] },
  { concept: 'password', label: 'password', words: ['password', 'passwords', 'passcode', 'pwd', 'credentials'] },
  { concept: 'login', label: 'sign-in', phrases: ['log in', 'sign in', 'log on', 'cannot login', 'cant login'], words: ['login', 'logon', 'signin', 'authentication', 'authenticate'] },
  { concept: 'locked', label: 'account locked', phrases: ['locked out', 'account locked'], words: ['locked', 'lockout', 'disabled'] },
  { concept: 'account', label: 'user account', words: ['account', 'accounts', 'username', 'profile'] },
  { concept: 'computer', label: 'computer', words: ['laptop', 'laptops', 'notebook', 'computer', 'computers', 'pc', 'desktop', 'workstation', 'machine'] },
  { concept: 'slow', label: 'slow / freezing', words: ['slow', 'sluggish', 'lag', 'lagging', 'freezing', 'freezes', 'freeze', 'frozen', 'hang', 'hangs', 'hanging', 'unresponsive', 'stuck'] },
  { concept: 'power', label: 'power / boot', phrases: ['not turning on', 'wont turn on', "won't turn on", 'not booting', 'does not start', 'not starting', 'no power'], words: ['power', 'boot', 'booting', 'battery', 'charger', 'charging'] },
  { concept: 'phone', label: 'phone / extension', phrases: ['ip phone', 'desk phone'], words: ['phone', 'telephone', 'extension', 'handset', 'avaya', 'pbx'] },
  { concept: 'vpn', label: 'VPN / remote access', phrases: ['remote access', 'work from home'], words: ['vpn', 'forticlient', 'anyconnect'] },
  { concept: 'install', label: 'installation / update', words: ['install', 'installation', 'installed', 'installing', 'setup', 'upgrade', 'update', 'updates', 'updating', 'reinstall'] },
  { concept: 'license', label: 'licence / activation', words: ['license', 'licence', 'licensing', 'activation', 'activate', 'expired', 'subscription'] },
  { concept: 'audio', label: 'audio', words: ['sound', 'audio', 'speaker', 'speakers', 'microphone', 'mic', 'headset', 'volume'] },
  { concept: 'meeting', label: 'video meeting', phrases: ['video conference', 'google meet', 'ms teams'], words: ['zoom', 'teams', 'meet', 'webinar', 'conference'] },
  { concept: 'fileshare', label: 'shared drive / files', phrases: ['shared drive', 'shared folder', 'mapped drive', 'file share', 'network drive'], words: ['sharepoint', 'onedrive', 'drive'] },
  { concept: 'security', label: 'security threat', words: ['virus', 'malware', 'ransomware', 'phishing', 'spam', 'hacked', 'suspicious', 'antivirus', 'trojan'] },
  { concept: 'access', label: 'access / permissions', phrases: ['access denied', 'permission denied', 'no access'], words: ['access', 'permission', 'permissions', 'rights', 'privilege', 'unauthorized', 'unauthorised'] },
  { concept: 'portal', label: 'KUCCPS portal / system', words: ['portal', 'website', 'site', 'erp', 'ifmis', 'hrmis', 'system', 'application', 'app'] },
  { concept: 'error', label: 'error message', words: ['error', 'errors', 'failed', 'failure', 'fails', 'crash', 'crashes', 'crashed', 'exception'] },
  { concept: 'keyboard', label: 'keyboard / mouse', words: ['keyboard', 'mouse', 'trackpad', 'touchpad', 'keys'] },
  { concept: 'equipment', label: 'equipment request', phrases: ['new laptop', 'request for', 'issue a'], words: ['issuance', 'allocate', 'allocation', 'replacement', 'replace'] }
];

const CONCEPT_LABELS = Object.fromEntries(CONCEPTS.map(item => [`#${item.concept}`, item.label]));
const WORD_TO_CONCEPT = new Map();
const PHRASES = [];
for (const item of CONCEPTS) {
  for (const word of item.words || []) WORD_TO_CONCEPT.set(word, `#${item.concept}`);
  for (const phrase of item.phrases || []) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    PHRASES.push([phrase, `#${item.concept}`, new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'g')]);
  }
}
PHRASES.sort((a, b) => b[0].length - a[0].length);

function stem(word) {
  if (word.length <= 4) return word;
  for (const suffix of ['ations', 'ation', 'ings', 'ing', 'ness', 'ers', 'ies', 'ed', 'es', 's']) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) {
      return suffix === 'ies' ? `${word.slice(0, -3)}y` : word.slice(0, -suffix.length);
    }
  }
  return word;
}

// Drop quoted email history and signatures so only the requester's own words count.
function stripEmailNoise(text) {
  const lines = String(text || '').split(/\r?\n/);
  const kept = [];
  for (const line of lines) {
    if (/^\s*>/.test(line)) continue;
    if (/^\s*On .+wrote:\s*$/i.test(line)) break;
    if (/^\s*-{2,}\s*(original message|forwarded message)?/i.test(line)) break;
    if (line.trim().length < 40 && /^\s*(regards|kind regards|best regards|thanks|thank you|sent from my)\b/i.test(line)) break;
    kept.push(line);
  }
  return kept.join(' ');
}

function tokenize(text) {
  let value = ` ${String(text || '').toLowerCase().replace(/[’']/g, "'").replace(/#/g, ' ').replace(/\btick-\d+-\d+\b/g, ' ')} `;
  const tokens = [];
  for (const [phrase, concept, pattern] of PHRASES) {
    if (!value.includes(phrase)) continue;
    value = value.replace(pattern, () => {
      tokens.push(concept);
      return ' ';
    });
  }
  for (const raw of value.replace(/[^a-z0-9#\s-]/g, ' ').split(/[\s-]+/)) {
    if (!raw || raw.length < 2 || /^\d+$/.test(raw)) continue;
    // Random-looking ids (ticket numbers, hashes) are not meaningful words.
    if (/\d/.test(raw) && /[a-z]/.test(raw) && raw.length >= 5) continue;
    if (STOP_WORDS.has(raw)) continue;
    const concept = WORD_TO_CONCEPT.get(raw);
    if (concept) { tokens.push(concept); continue; }
    if (raw.length < 3) continue;
    const stemmed = stem(raw);
    tokens.push(WORD_TO_CONCEPT.get(stemmed) || stemmed);
  }
  return tokens;
}

function weighted(fields) {
  const tokens = [];
  for (const [text, weight] of fields) {
    const fieldTokens = tokenize(text);
    for (let i = 0; i < weight; i += 1) tokens.push(...fieldTokens);
  }
  return tokens;
}

function termFrequencies(tokens) {
  const counts = new Map();
  for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
  return counts;
}

function vectorize(counts, idf) {
  const vector = new Map();
  let norm = 0;
  for (const [term, count] of counts) {
    const weight = (1 + Math.log(count)) * (idf.get(term) || idf.default);
    vector.set(term, weight);
    norm += weight * weight;
  }
  return { vector, norm: Math.sqrt(norm) || 1 };
}

function cosine(a, b) {
  const [small, large] = a.vector.size < b.vector.size ? [a, b] : [b, a];
  let dot = 0;
  const shared = [];
  for (const [term, weight] of small.vector) {
    const other = large.vector.get(term);
    if (other) {
      dot += weight * other;
      shared.push([term, weight * other]);
    }
  }
  return { score: dot / (a.norm * b.norm), shared };
}

function displayTerm(term) {
  return CONCEPT_LABELS[term] || term;
}

function detectConcepts(tokens) {
  return new Set(tokens.filter(token => token.startsWith('#')));
}

// ── Issue playbooks (used for missing-detail prompts and when no history exists) ──

const PLAYBOOKS = [
  {
    id: 'projector', label: 'Projector / display', when: c => c.has('#projector') || (c.has('#nodisplay') && !c.has('#computer')),
    steps: [
      'Confirm the projector is powered on and the lamp/standby light is normal.',
      'Check the HDMI/VGA cable and adapter at both ends; try a known-good cable.',
      'Select the correct input source on the projector (HDMI 1/2, VGA).',
      'On the laptop press Win + P and choose Duplicate; set a supported resolution.',
      'Test with a second laptop to isolate the projector from the computer.'
    ],
    details: [
      [/(room|boardroom|hall|floor|office|block|wing)/i, 'Which room the projector is in.'],
      [/(hdmi|vga|cable|adapter|wireless|cast)/i, 'How the laptop is connected (HDMI, VGA, adapter or wireless).'],
      [/(another|other|second|different) (laptop|computer|device)/i, 'Whether another laptop works with the same projector.']
    ]
  },
  {
    id: 'printer', label: 'Printing', when: c => c.has('#printer') || c.has('#scanner') || c.has('#paperjam'),
    steps: [
      'Check the printer panel for an error code, paper jam or low toner.',
      'Confirm the printer is online (network cable/Wi-Fi) and pingable.',
      'Clear the print queue and restart the Print Spooler service on the PC.',
      'Remove and re-add the printer, or reinstall the current driver.',
      'Print a test page from the printer itself to separate printer and PC faults.'
    ],
    details: [
      [/(kyocera|hp|canon|epson|ricoh|model|printer name|\b[a-z]{1,4}\d{3,}\b)/i, 'Printer name or model.'],
      [/(room|floor|office|block|wing|registry|near)/i, 'Where the printer is located.'],
      [/(error|code|message|light|blinking|display|panel)/i, 'Any error shown on the printer panel or PC.'],
      [/(everyone|all users|only me|colleague|others)/i, 'Whether only this user or everyone is affected.']
    ]
  },
  {
    id: 'network', label: 'Network / Wi-Fi', when: c => c.has('#wifi') || c.has('#network') || c.has('#vpn'),
    steps: [
      'Check whether other users in the same area are affected (possible outage).',
      'Confirm the device is on the correct SSID / the network cable is seated and the port light is on.',
      'Run ipconfig: check the device has a valid IP address and gateway; renew the lease.',
      'Forget and rejoin the Wi-Fi network, or restart the network adapter.',
      'If several users are affected, check the access point / switch and raise a status notice.'
    ],
    details: [
      [/(room|floor|office|block|wing|building|area)/i, 'Location (floor/office), to check the nearest access point.'],
      [/(wifi|wi-fi|wireless|cable|ethernet|wired|lan)/i, 'Wired or wireless connection.'],
      [/(everyone|all users|colleague|others|whole|entire|only me)/i, 'Whether colleagues nearby are also affected.']
    ]
  },
  {
    id: 'email', label: 'Email', when: c => c.has('#email'),
    steps: [
      'Check whether webmail works; this separates account problems from Outlook/client problems.',
      'Confirm the mailbox is not full and the account is not locked.',
      'Restart Outlook; if it persists, repair or recreate the Outlook profile.',
      'Check the mail flow / message trace for missing or bounced messages.'
    ],
    details: [
      [/(error|bounce|undeliverable|message|code)/i, 'The exact error or bounce message.'],
      [/(outlook|webmail|browser|phone|mobile|gmail)/i, 'Whether it fails in Outlook, webmail or on the phone.'],
      [/(since|started|from|morning|yesterday|week)/i, 'When the problem started.']
    ]
  },
  {
    id: 'login', label: 'Sign-in / account', when: c => c.has('#password') || c.has('#login') || c.has('#locked') || c.has('#account'),
    steps: [
      'Verify the requester\'s identity before changing anything on the account.',
      'Check in Active Directory whether the account is locked, disabled or the password has expired.',
      'Unlock the account or issue a temporary password and require a change at next sign-in.',
      'Confirm the user can sign in, and clear any saved old passwords on their devices.'
    ],
    details: [
      [/(portal|system|computer|laptop|email|outlook|erp|hrmis|ifmis|vpn|wifi)/i, 'Which system they cannot sign in to.'],
      [/(error|message|locked|expired|incorrect|invalid)/i, 'The exact message shown at sign-in.']
    ]
  },
  {
    id: 'computer', label: 'Computer performance / hardware', when: c => c.has('#computer') || c.has('#slow') || c.has('#power') || c.has('#keyboard'),
    steps: [
      'Restart the computer and check whether the problem returns.',
      'Check Task Manager for high CPU, memory or disk usage and free disk space.',
      'Run pending Windows updates and an antivirus scan.',
      'For hardware faults (no power, keyboard, battery), test with a known-good charger or peripheral.',
      'If unresolved, arrange a swap or hardware repair.'
    ],
    details: [
      [/(asset|tag|serial|model|hp|dell|lenovo|elitebook|probook|thinkpad)/i, 'Asset tag or model of the computer.'],
      [/(error|message|beep|blue screen|bsod|code)/i, 'Any error message or beeps.'],
      [/(since|started|after|update|install)/i, 'When it started and what changed just before.']
    ]
  },
  {
    id: 'software', label: 'Software / application', when: c => c.has('#install') || c.has('#license') || c.has('#portal') || c.has('#meeting'),
    steps: [
      'Confirm the application name and version, and whether the user has rights to install or use it.',
      'Reproduce the problem and capture the error message.',
      'Clear cache / restart the application; apply pending updates.',
      'Repair or reinstall the application; check licence activation.'
    ],
    details: [
      [/(version|v\d|\d+\.\d+|application|app|software|system|portal|zoom|teams|office|excel|word)/i, 'The application or system name.'],
      [/(error|message|code|screenshot)/i, 'The exact error message or a screenshot.']
    ]
  },
  {
    id: 'access', label: 'Access / permissions', when: c => c.has('#access') || c.has('#fileshare'),
    steps: [
      'Confirm what the user needs access to and that their line manager has approved it.',
      'Check the user\'s group memberships against the resource permissions.',
      'Grant access through the correct security group; ask the user to sign out and back in.'
    ],
    details: [
      [/(folder|drive|system|portal|share|sharepoint|path|\\\\)/i, 'The exact folder, drive or system needed.'],
      [/(approv|manager|supervisor|authori)/i, 'Approval from the requester\'s line manager.']
    ]
  },
  {
    id: 'security', label: 'Security', when: c => c.has('#security'),
    steps: [
      'Isolate the device from the network if malware is suspected.',
      'Do not let the user click further links; preserve the suspicious email or file.',
      'Run a full antivirus scan and check for unusual sign-ins on the account.',
      'Reset the password if credentials may have been entered, and report to the security lead.'
    ],
    details: [
      [/(link|attachment|email|sender|website|file)/i, 'The suspicious email, link or file involved.'],
      [/(clicked|entered|opened|downloaded|password)/i, 'Whether the user clicked, opened or entered credentials.']
    ]
  }
];

const GENERIC_DETAILS = [
  [/(office|room|floor|building|location|desk|block|wing|registry)/i, 'The requester\'s office or location.'],
  [/(error|screenshot|message|code|failed|warning|prompt)/i, 'The exact error message or a screenshot.'],
  [/(asset|tag|serial|ip address|model|laptop|printer|desktop|phone)/i, 'The affected device (asset tag, model or IP address).']
];

// Service requests (not faults) get request checks instead of fault-finding questions.
const REQUEST_CATEGORIES = new Set(['Equipment Issuance', 'Provision of Information', 'Information Inquiry', 'Software Development']);
const REQUEST_PLAYBOOK = {
  id: 'request', label: 'Service request',
  steps: [
    'Confirm exactly what is being requested and who it is for.',
    'Check the request has the required approval (line manager / HOD).',
    'Check availability (stock, licence or data) and agree a delivery date with the requester.',
    'Fulfil the request and record it (asset register, issue form or reference number).'
  ],
  details: [
    [/(model|type|quantity|specific|details|name of|for the|which)/i, 'Exact item or information requested (type, quantity, details).'],
    [/(approv|manager|hod|director|supervisor|authori)/i, 'Approval from the line manager / head of department.'],
    [/(by |before|deadline|date|when|urgent|tomorrow|next week)/i, 'When it is needed by.']
  ]
};

function choosePlaybook(concepts, category) {
  const fault = PLAYBOOKS.find(playbook => playbook.when(concepts));
  if (REQUEST_CATEGORIES.has(category) && (!fault || concepts.has('#equipment'))) return REQUEST_PLAYBOOK;
  return fault || null;
}

function missingDetails(text, playbook) {
  const checks = playbook ? playbook.details : GENERIC_DETAILS;
  return checks.filter(([pattern]) => !pattern.test(text)).map(([, message]) => message);
}

// ── Priority check ─────────────────────────────────────────────────────────

function assessPriority(ticket, text, activeCount) {
  const value = text.toLowerCase();
  const veryHigh = ['all users', 'entire office', 'whole office', 'system down', 'outage', 'breach', 'security incident', 'ransomware', 'hacked', 'nobody can', 'no one can'];
  const high = ['many users', 'several users', 'deadline', 'payment', 'board meeting', 'director', 'ceo', 'network down', 'email down', 'cannot work', 'blocked', 'urgent'];
  let suggested = ticket.priority;
  let reason = 'No signals suggest a different priority.';
  const hitVeryHigh = veryHigh.find(signal => value.includes(signal));
  const hitHigh = high.find(signal => value.includes(signal));
  if (hitVeryHigh) { suggested = 'VeryHigh'; reason = `Mentions "${hitVeryHigh}".`; }
  else if (activeCount >= 2) { suggested = ['VeryHigh'].includes(ticket.priority) ? ticket.priority : 'High'; reason = `${activeCount + 1} open tickets report the same problem: possibly a wider incident.`; }
  else if (hitHigh) { suggested = ['VeryHigh', 'High'].includes(ticket.priority) ? ticket.priority : 'High'; reason = `Mentions "${hitHigh}".`; }
  return { current: ticket.priority, suggested, reason, shouldReview: suggested !== ticket.priority };
}

// ── Splitting a resolution into steps ─────────────────────────────────────

function toSteps(text, limit = 6) {
  const clean = String(text || '').replace(/\r/g, '').trim();
  if (!clean) return [];
  let parts = clean.split(/\n+/).map(line => line.replace(/^\s*(?:[-*•]|\d+[.)]|step\s*\d+[:.)-]?)\s*/i, '').trim()).filter(Boolean);
  if (parts.length <= 1) {
    parts = clean.split(/(?<=[.!?])\s+(?=[A-Z])|;\s+|\bthen\b\s+/).map(part => part.trim()).filter(part => part.length > 3);
  }
  return parts.slice(0, limit).map(part => (part.length > 220 ? `${part.slice(0, 217)}...` : part));
}

function stripMarkdown(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*_`>|]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

// ── Corpus (cached briefly; new resolutions appear within a minute) ──────────

const CACHE_TTL_MS = 60 * 1000;
let cache = { builtAt: 0, data: null, building: null };
const PLACEHOLDER_CONTENT = /^Technical documentation attachment:/;

async function backfillDocumentText(articles) {
  // Older .docx uploads were stored without their text; extract it once so they can be matched.
  const { uploadDir } = require('./uploadStorage');
  for (const article of articles) {
    if (!PLACEHOLDER_CONTENT.test(article.content || '')) continue;
    const file = Array.isArray(article.attachments) ? article.attachments.find(item => /\.docx$/i.test(item.name || '') && item.storageKey) : null;
    if (!file || !/^kb-[0-9a-f-]{36}$/i.test(file.storageKey)) continue;
    const filePath = path.join(uploadDir, file.storageKey);
    if (!fs.existsSync(filePath)) continue;
    try {
      const mammoth = require('mammoth');
      const { value } = await mammoth.extractRawText({ path: filePath });
      const text = String(value || '').trim().slice(0, 20000);
      if (text) {
        await prisma.knowledgeArticle.update({ where: { id: article.id }, data: { content: text } });
        article.content = text;
      }
    } catch (error) {
      console.warn(`Could not extract text from ${file.name}:`, error.message);
    }
  }
}

async function buildCorpus() {
  const [tickets, articles, feedback] = await Promise.all([
    prisma.ticket.findMany({
      where: { status: 'Closed', resolutionNotes: { not: null } },
      orderBy: { closedAt: 'desc' },
      take: 3000,
      select: {
        id: true, ticketNumber: true, subject: true, description: true, category: true,
        resolutionNotes: true, resolutionEffectiveness: true, resolutionReusable: true,
        resolutionRecommendations: true, knowledgeArticleId: true, closedAt: true, resolvedAt: true,
        assignedTo: { select: { name: true } },
        csatResponses: { select: { rating: true, comment: true } }
      }
    }),
    prisma.knowledgeArticle.findMany({
      where: { status: 'published', isArchived: false, deletedAt: null },
      select: {
        id: true, title: true, slug: true, excerpt: true, content: true, category: true, symptoms: true,
        affectedDevices: true, cause: true, resolution: true, attachments: true, helpful: true, notHelpful: true,
        updatedAt: true, tags: { select: { tag: { select: { name: true } } } }
      }
    }),
    prisma.ticketSuggestionFeedback.groupBy({
      by: ['sourceType', 'sourceId', 'helpful'],
      _count: { _all: true }
    })
  ]);

  await backfillDocumentText(articles);

  const feedbackBySource = new Map();
  for (const row of feedback) {
    const key = `${row.sourceType}:${row.sourceId}`;
    const entry = feedbackBySource.get(key) || { helpful: 0, notHelpful: 0 };
    entry[row.helpful ? 'helpful' : 'notHelpful'] += row._count._all;
    feedbackBySource.set(key, entry);
  }

  const documents = [];
  for (const ticket of tickets) {
    if (String(ticket.resolutionNotes || '').trim().length < 10) continue;
    documents.push({
      sourceType: 'ticket',
      sourceId: ticket.id,
      record: ticket,
      tokens: weighted([[ticket.subject, 3], [stripEmailNoise(ticket.description), 1], [ticket.resolutionNotes, 1]])
    });
  }
  for (const article of articles) {
    const tags = (article.tags || []).map(item => item.tag?.name).filter(Boolean).join(' ');
    const attachmentNames = Array.isArray(article.attachments) ? article.attachments.map(item => String(item.name || '').replace(/\.[a-z0-9]+$/i, '')).join(' ') : '';
    const body = PLACEHOLDER_CONTENT.test(article.content || '') ? '' : stripMarkdown(article.content).slice(0, 8000);
    documents.push({
      sourceType: 'article',
      sourceId: article.id,
      record: article,
      tokens: weighted([[article.title, 3], [article.symptoms, 2], [article.affectedDevices, 2], [tags, 2], [attachmentNames, 1], [article.resolution, 1], [body, 1]])
    });
  }

  // IDF over the whole corpus (smoothed).
  const documentFrequency = new Map();
  for (const document of documents) {
    for (const term of new Set(document.tokens)) documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
  }
  const total = documents.length + 1;
  const idf = new Map();
  for (const [term, frequency] of documentFrequency) idf.set(term, Math.log((total + 1) / (frequency + 0.5)));
  idf.default = Math.log((total + 1) / 0.5);

  for (const document of documents) document.vector = vectorize(termFrequencies(document.tokens), idf);
  return { documents, idf, feedbackBySource };
}

async function getCorpus() {
  if (cache.data && Date.now() - cache.builtAt < CACHE_TTL_MS) return cache.data;
  if (!cache.building) {
    cache.building = buildCorpus()
      .then(data => { cache = { builtAt: Date.now(), data, building: null }; return data; })
      .catch(error => { cache.building = null; throw error; });
  }
  return cache.building;
}

function invalidateSuggestionCache() {
  cache = { builtAt: 0, data: null, building: null };
}

// ── Scoring ──────────────────────────────────────────────────────────────────

const CONFIDENCE = [
  { level: 'strong', label: 'Strong match', min: 0.32 },
  { level: 'possible', label: 'Possible match', min: 0.18 },
  { level: 'weak', label: 'Weak match', min: 0.1 }
];

function confidenceFor(score) {
  return CONFIDENCE.find(item => score >= item.min) || null;
}

function evidence(document, feedback) {
  let factor = 1;
  const notes = [];
  let warning = null;
  const votes = feedback.get(`${document.sourceType}:${document.sourceId}`) || { helpful: 0, notHelpful: 0 };
  if (document.sourceType === 'ticket') {
    const ticket = document.record;
    if (ticket.resolutionEffectiveness) {
      factor += (ticket.resolutionEffectiveness - 3) * 0.06;
      if (ticket.resolutionEffectiveness >= 4) notes.push(`Officer rated the fix ${ticket.resolutionEffectiveness}/5 effective`);
    }
    const rating = ticket.csatResponses?.[0]?.rating;
    if (rating) {
      factor += (rating - 3) * 0.05;
      if (rating >= 4) notes.push(`Requester rated ${rating}★`);
      if (rating <= 2) warning = `The requester rated this fix ${rating}★${ticket.csatResponses[0].comment ? `: "${ticket.csatResponses[0].comment.slice(0, 120)}"` : ''}`;
    }
    if (!warning && ticket.resolutionEffectiveness && ticket.resolutionEffectiveness <= 2) {
      warning = `The officer rated this fix only ${ticket.resolutionEffectiveness}/5 effective`;
    }
    if (ticket.resolutionReusable) { factor += 0.05; notes.push('Marked reusable'); }
    const ageDays = ticket.closedAt ? (Date.now() - new Date(ticket.closedAt).getTime()) / 86400000 : 999;
    if (ageDays <= 90) factor += 0.04;
    else if (ageDays > 540) factor -= 0.05;
  } else {
    const article = document.record;
    const ratings = (article.helpful || 0) + (article.notHelpful || 0);
    if (ratings > 0) factor += ((article.helpful - article.notHelpful) / ratings) * 0.08;
    factor += 0.06; // reviewed and published guidance
    notes.push('Approved knowledge-base guidance');
  }
  const net = votes.helpful - votes.notHelpful;
  factor += Math.max(-0.2, Math.min(0.2, net * 0.05));
  if (votes.helpful) notes.push(`${votes.helpful} officer${votes.helpful === 1 ? '' : 's'} found this helpful`);
  if (votes.notHelpful > votes.helpful && votes.notHelpful >= 2 && !warning) {
    warning = `${votes.notHelpful} officers marked this suggestion as not helpful`;
  }
  return { factor: Math.max(0.6, Math.min(1.4, factor)), notes, warning, votes };
}

function serializeSolution(document, match, ticket) {
  const shared = match.shared.sort((a, b) => b[1] - a[1]).slice(0, 5).map(([term]) => displayTerm(term));
  const base = {
    key: `${document.sourceType}:${document.sourceId}`,
    sourceType: document.sourceType,
    sourceId: document.sourceId,
    relevance: Math.round(match.relevance * 100),
    score: Math.round(match.score * 100),
    confidence: match.confidence.level,
    confidenceLabel: match.confidence.label,
    matchedOn: shared,
    evidence: match.evidence.notes,
    warning: match.evidence.warning,
    feedback: { helpful: match.evidence.votes.helpful, notHelpful: match.evidence.votes.notHelpful, mine: null }
  };
  if (document.sourceType === 'ticket') {
    const record = document.record;
    return {
      ...base,
      title: record.subject,
      reference: record.ticketNumber,
      category: record.category,
      sameCategory: record.category === ticket.category,
      problem: stripEmailNoise(record.description).slice(0, 400),
      resolution: record.resolutionNotes,
      steps: toSteps(record.resolutionNotes),
      recommendations: record.resolutionRecommendations || null,
      resolvedBy: record.assignedTo?.name || null,
      closedAt: record.closedAt,
      effectiveness: record.resolutionEffectiveness,
      requesterRating: record.csatResponses?.[0]?.rating || null,
      knowledgeArticleId: record.knowledgeArticleId
    };
  }
  const record = document.record;
  const hasBody = !PLACEHOLDER_CONTENT.test(record.content || '');
  const resolutionText = record.resolution || (hasBody ? stripMarkdown(record.content) : '');
  const attachment = Array.isArray(record.attachments) ? record.attachments.find(item => item.storageKey) : null;
  return {
    ...base,
    title: record.title,
    reference: `KB-${record.id.slice(0, 8).toUpperCase()}`,
    slug: record.slug,
    category: record.category,
    sameCategory: record.category === ticket.category,
    problem: record.symptoms || record.excerpt || null,
    cause: record.cause || null,
    resolution: resolutionText.slice(0, 1500),
    steps: toSteps(resolutionText),
    affectedDevices: record.affectedDevices || null,
    updatedAt: record.updatedAt,
    attachment: attachment ? { name: attachment.name, storageKey: attachment.storageKey, mimeType: attachment.mimeType, size: attachment.size } : null
  };
}

async function findActiveSimilar(ticket, queryVector, idf) {
  const since = new Date(Date.now() - 72 * 3600 * 1000);
  const candidates = await prisma.ticket.findMany({
    where: { id: { not: ticket.id }, status: { in: ['Open', 'InProgress', 'OnHold'] }, createdAt: { gte: since } },
    select: { id: true, ticketNumber: true, subject: true, description: true, status: true, requesterEmail: true, createdAt: true, department: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 300
  });
  return candidates
    .map(candidate => {
      const vector = vectorize(termFrequencies(weighted([[candidate.subject, 3], [stripEmailNoise(candidate.description), 1]])), idf);
      return { candidate, score: cosine(queryVector, vector).score };
    })
    .filter(item => item.score >= 0.3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(({ candidate, score }) => ({
      id: candidate.id,
      ticketNumber: candidate.ticketNumber,
      subject: candidate.subject,
      status: candidate.status,
      createdAt: candidate.createdAt,
      department: candidate.department?.name || null,
      sameRequester: candidate.requesterEmail?.toLowerCase() === String(ticket.requesterEmail || '').toLowerCase(),
      similarity: Math.round(score * 100)
    }));
}

async function getTicketSuggestions(ticketId, userId) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: { id: true, ticketNumber: true, subject: true, description: true, category: true, priority: true, status: true, requesterEmail: true }
  });
  if (!ticket) return null;

  const { documents, idf, feedbackBySource } = await getCorpus();
  const requesterText = `${ticket.subject}\n${stripEmailNoise(ticket.description)}`;
  const queryTokens = weighted([[ticket.subject, 2], [stripEmailNoise(ticket.description), 1]]);
  const queryVector = vectorize(termFrequencies(queryTokens), idf);
  const concepts = detectConcepts(queryTokens);

  const matches = [];
  for (const document of documents) {
    if (document.sourceType === 'ticket' && document.sourceId === ticket.id) continue;
    const { score: similarity, shared } = cosine(queryVector, document.vector);
    if (similarity < 0.08) continue;
    const sameCategory = document.record.category === ticket.category;
    const relevance = Math.min(1, similarity + (sameCategory ? 0.04 : 0));
    const confidence = confidenceFor(relevance);
    if (!confidence) continue;
    // One shared word is not enough evidence, unless it is a key IT concept on a close match.
    const conceptsShared = shared.filter(([term]) => term.startsWith('#')).length;
    if (shared.length < 2 && !(conceptsShared === 1 && relevance >= 0.25)) continue;
    if (conceptsShared === 0 && shared.length < 3) continue;
    const proof = evidence(document, feedbackBySource);
    matches.push({ document, shared, relevance, confidence, evidence: proof, score: relevance * proof.factor });
  }
  // Fixes known not to have worked always rank below fixes that did.
  matches.sort((a, b) => (Boolean(a.evidence.warning) - Boolean(b.evidence.warning)) || (b.score - a.score));

  // A ticket whose resolution became a knowledge article: show the article once.
  const articleIds = new Set(matches.filter(item => item.document.sourceType === 'article').map(item => item.document.sourceId));
  const ranked = matches.filter(item => !(item.document.sourceType === 'ticket' && item.document.record.knowledgeArticleId && articleIds.has(item.document.record.knowledgeArticleId)));

  // Avoid five near-identical tickets: keep at most two tickets with the same subject.
  const seenSubjects = new Map();
  const solutions = [];
  for (const match of ranked) {
    const subjectKey = match.document.sourceType === 'ticket' ? tokenize(match.document.record.subject).sort().join(' ') : null;
    if (subjectKey) {
      const count = seenSubjects.get(subjectKey) || 0;
      if (count >= 2) continue;
      seenSubjects.set(subjectKey, count + 1);
    }
    solutions.push(serializeSolution(match.document, match, ticket));
    if (solutions.length >= 6) break;
  }

  if (userId && solutions.length) {
    const mine = await prisma.ticketSuggestionFeedback.findMany({
      where: { ticketId: ticket.id, userId, sourceId: { in: solutions.map(item => item.sourceId) } },
      select: { sourceType: true, sourceId: true, helpful: true }
    });
    const byKey = new Map(mine.map(item => [`${item.sourceType}:${item.sourceId}`, item.helpful]));
    for (const solution of solutions) solution.feedback.mine = byKey.has(solution.key) ? byKey.get(solution.key) : null;
  }

  const playbook = choosePlaybook(concepts, ticket.category);
  const activeSimilar = await findActiveSimilar(ticket, queryVector, idf);
  const others = activeSimilar.filter(item => !item.sameRequester);
  const duplicates = activeSimilar.filter(item => item.sameRequester);

  const best = solutions.find(item => item.confidence !== 'weak' && item.steps.length && !item.warning);
  const recommendedActions = best
    ? { source: best.sourceType, basedOn: `${best.reference}: ${best.title}`, steps: best.steps.slice(0, 5) }
    : playbook
      ? { source: 'playbook', basedOn: playbook.id === 'request' ? 'Standard checks for service requests' : `Standard checks for ${playbook.label.toLowerCase()} issues`, steps: playbook.steps }
      : { source: 'playbook', basedOn: 'General triage', steps: ['Contact the requester to confirm the exact symptoms and when they started.', 'Reproduce the problem and capture any error message.', 'Search the knowledge base for the error text.', 'Escalate to a senior officer if it cannot be reproduced or fixed.'] };

  const strongCount = solutions.filter(item => item.confidence === 'strong' && !item.warning).length;
  const headline = strongCount
    ? `${strongCount} proven fix${strongCount === 1 ? ' closely matches' : 'es closely match'} this ticket.`
    : solutions.length
      ? `${solutions.length} related fix${solutions.length === 1 ? '' : 'es'} found; review before applying.`
      : 'No proven fix yet. This ticket\'s resolution will be suggested for similar issues in future.';

  return {
    ticketNumber: ticket.ticketNumber,
    headline,
    issueType: playbook ? playbook.label : null,
    detectedTopics: [...concepts].map(displayTerm).slice(0, 6),
    searched: {
      tickets: documents.filter(item => item.sourceType === 'ticket').length,
      articles: documents.filter(item => item.sourceType === 'article').length
    },
    solutions,
    recommendedActions,
    missingInfo: missingDetails(requesterText, playbook),
    priorityAssessment: assessPriority(ticket, requesterText, others.length),
    activeIncidents: {
      related: others,
      duplicates,
      possibleOutage: others.length >= 2,
      message: others.length >= 2
        ? `${others.length + 1} open tickets in the last 72 hours describe the same problem. This may be a wider incident: consider linking them and posting a status notice.`
        : null
    }
  };
}

async function recordSuggestionFeedback({ ticketId, userId, sourceType, sourceId, helpful }) {
  const saved = await prisma.ticketSuggestionFeedback.upsert({
    where: { ticketId_userId_sourceType_sourceId: { ticketId, userId, sourceType, sourceId } },
    create: { ticketId, userId, sourceType, sourceId, helpful },
    update: { helpful }
  });
  invalidateSuggestionCache();
  return saved;
}

module.exports = {
  getTicketSuggestions,
  recordSuggestionFeedback,
  invalidateSuggestionCache,
  // exported for tests
  tokenize,
  toSteps,
  stripEmailNoise
};
