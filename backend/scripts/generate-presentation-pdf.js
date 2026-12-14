const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const outputPath = path.join(__dirname, '../../KUCCPS_IT_Management_Presentation.pdf');
const logoPath = path.join(__dirname, '../../frontend/public/kuccps-logo.png');

const doc = new PDFDocument({
  size: [842, 595], // A4 Landscape (16:9 Presentation format)
  margins: { top: 35, bottom: 35, left: 45, right: 45 },
  info: {
    Title: 'KUCCPS IT Ticketing System — Management Presentation',
    Author: 'Felix Ngitari — Project Manager'
  }
});

doc.pipe(fs.createWriteStream(outputPath));

const PRIMARY = '#990024';   // KUCCPS Crimson
const DARK = '#18181b';      // Charcoal
const MUTED = '#52525b';     // Slate Muted
const BG_CARD = '#f8fafc';   // Light card fill
const BORDER = '#e4e4e7';    // Hairline border
const LINE_COLOR = '#e4e4e7'; // Line color

function drawSlideHeader(category, title) {
  // Top Banner Line
  doc.rect(0, 0, 842, 6).fill(PRIMARY);

  // Logo
  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, 45, 18, { width: 80 });
  }

  // Slide Category Tag
  doc.fillColor(PRIMARY).fontSize(8.5).font('Helvetica-Bold')
     .text(category.toUpperCase(), 140, 20);

  // Main Slide Title
  doc.fillColor(DARK).fontSize(16).font('Helvetica-Bold')
     .text(title, 140, 32);

  doc.strokeColor(BORDER).lineWidth(0.8).moveTo(45, 60).lineTo(797, 60).stroke();
}

function drawSlideFooter(pageNum) {
  doc.strokeColor(BORDER).lineWidth(0.5).moveTo(45, 555).lineTo(797, 555).stroke();
  doc.fillColor(MUTED).fontSize(8).font('Helvetica')
     .text('KUCCPS ICT Directorate — Enterprise Service Desk Rollout', 45, 563);
  doc.text(`Slide ${pageNum} of 10`, 730, 563, { align: 'right' });
}

// ── SLIDE 1: TITLE SLIDE ──────────────────────────────────────
doc.rect(0, 0, 842, 595).fill('#ffffff');
doc.rect(0, 0, 842, 8).fill(PRIMARY);
doc.rect(0, 587, 842, 8).fill(PRIMARY);

if (fs.existsSync(logoPath)) {
  doc.image(logoPath, 346, 70, { width: 150 });
}

doc.fillColor(PRIMARY).fontSize(11).font('Helvetica-Bold')
   .text('KENYA UNIVERSITIES AND COLLEGES CENTRAL PLACEMENT SERVICE', 45, 200, { align: 'center' });

doc.fillColor(DARK).fontSize(26).font('Helvetica-Bold')
   .text('Modernizing Institutional Service Delivery', 45, 225, { align: 'center' });

doc.fillColor(MUTED).fontSize(13).font('Helvetica')
   .text('KUCCPS Enterprise IT Support & Service Desk Platform', 45, 260, { align: 'center' });

doc.roundedRect(171, 310, 500, 110, 6).fillAndStroke(BG_CARD, BORDER);

doc.fillColor(DARK).fontSize(9.5).font('Helvetica-Bold')
   .text('EXECUTIVE PRESENTATION & ROLLOUT PROPOSAL', 171, 325, { align: 'center' });

doc.fillColor(MUTED).fontSize(9).font('Helvetica')
   .text('Project Lead: Felix Ngitari — Project Manager & Systems Analyst', 171, 348, { align: 'center' })
   .text('Target Audience: Executive Management Committee & Directorate Heads', 171, 366, { align: 'center' })
   .text('Location: ACK Garden House, 1st Ngong Avenue, Nairobi', 171, 384, { align: 'center' });

doc.fillColor(MUTED).fontSize(8).font('Helvetica')
   .text('November 2026 — Internal Operational Framework', 45, 540, { align: 'center' });

// ── SLIDE 2: THE PROBLEM ──────────────────────────────────────
doc.addPage();
drawSlideHeader('01 | The Operational Challenge', 'The Cost of Informal, Untracked Support Requests');

const problems = [
  { title: 'The "Black Hole" of Informal Requests', desc: 'Phone calls, walk-ins, and direct WhatsApp messages get lost or forgotten during high-volume placement cycles.' },
  { title: 'Audit & Accountability Exposure', desc: 'No verifiable record of who handled a request, when hardware was issued, or how downtime was resolved.' },
  { title: 'Recurring Hardware & Printer Downtime', desc: 'Repeated Kyocera paper jams, network stalls, and docking station faults are fixed in isolation with zero institutional history.' },
  { title: 'Zero Service Charter Visibility', desc: 'KUCCPS has a Service Delivery Charter, but zero automated data to prove whether we meet our 24-hour turnaround target.' }
];

problems.forEach((p, idx) => {
  const col = idx % 2;
  const row = Math.floor(idx / 2);
  const x = 45 + col * 380;
  const y = 85 + row * 190;

  doc.roundedRect(x, y, 365, 165, 6).fillAndStroke(BG_CARD, BORDER);
  doc.fillColor(PRIMARY).fontSize(14).font('Helvetica-Bold').text(`0${idx + 1}`, x + 20, y + 20);
  doc.fillColor(DARK).fontSize(12).font('Helvetica-Bold').text(p.title, x + 20, y + 42, { width: 325 });
  doc.fillColor(MUTED).fontSize(9.5).font('Helvetica').text(p.desc, x + 20, y + 75, { width: 325, lineGap: 3 });
});
drawSlideFooter(2);

// ── SLIDE 3: THE SOLUTION ─────────────────────────────────────
doc.addPage();
drawSlideHeader('02 | The Solution Architecture', 'Frictionless Intake with Zero New Software for Staff to Learn');

const solutions = [
  { title: '1. Inbound Email (itsupport@kuccps.ac.ke)', desc: 'Staff simply send an email describing their issue. No complex forms or portal logins required for general personnel.' },
  { title: '2. 1-Click Google Workspace Add-on', desc: 'Embedded directly into Gmail. Staff can convert any email into an official tracked ticket with one click.' },
  { title: '3. Automated Active Directory Resolution', desc: 'The system matches the sender against our Domain Controllers, auto-tagging their Name and Directorate (e.g. Placement, Finance).' },
  { title: '4. Dedicated ICT Operations Workbench', desc: 'A modern, high-density dashboard where ICT staff claim, investigate, and resolve tickets against SLA thresholds.' }
];

solutions.forEach((s, idx) => {
  const x = 45 + idx * 188;
  doc.roundedRect(x, 90, 180, 420, 6).fillAndStroke(BG_CARD, BORDER);
  doc.fillColor(PRIMARY).fontSize(11).font('Helvetica-Bold').text(s.title, x + 15, 110, { width: 150 });
  doc.fillColor(MUTED).fontSize(9).font('Helvetica').text(s.desc, x + 15, 175, { width: 150, lineGap: 4 });
});
drawSlideFooter(3);

// ── SLIDE 4: SERVICE CHARTER & SLA ────────────────────────────
doc.addPage();
drawSlideHeader('03 | Institutional Accountability', 'Automated Compliance with the KUCCPS Service Charter');

doc.fillColor(DARK).fontSize(10).font('Helvetica-Bold').text('Service Delivery Catalog & Timelines', 45, 75);

// Table
const sRows = [
  ['Equipment Issuance', 'Approved Request on ICT Service Desk', 'Free', 'Immediately to 24 Hours'],
  ['Hardware Support', 'Filed incident ticket via Email / Add-on', 'Free', 'Immediately to 24 Hours'],
  ['Software Support', 'Filed incident ticket via Email / Add-on', 'Free', 'Immediately to 48 Hours'],
  ['Information Provision', 'Filed incident ticket via Email / Add-on', 'Free', 'Immediately to 7 Days'],
  ['Incident / Problem Resolution', 'Filed incident ticket via Email / Add-on', 'Free', 'As per Urgency Matrix (30m to 1 Day)'],
  ['Information Inquiry', 'Enquiry via Face-to-Face, Email, Service Desk', 'Free', 'Immediately to 3 Days']
];

doc.rect(45, 95, 752, 18).fill(PRIMARY);
doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold');
doc.text('SERVICE DOMAIN', 55, 100);
doc.text('REQUIREMENTS', 240, 100);
doc.text('COST', 480, 100);
doc.text('STANDARD DELIVERY TIMELINE', 560, 100);

let sy = 113;
sRows.forEach((r, idx) => {
  doc.rect(45, sy, 752, 16).fill(idx % 2 === 0 ? '#ffffff' : BG_CARD);
  doc.fillColor(DARK).fontSize(7.5).font('Helvetica').text(r[0], 55, sy + 4);
  doc.text(r[1], 240, sy + 4);
  doc.text(r[2], 480, sy + 4);
  doc.fillColor(PRIMARY).font('Helvetica-Bold').text(r[3], 560, sy + 4);
  sy += 16;
});

// Urgency Matrix Box
doc.roundedRect(45, sy + 25, 752, 140, 6).fillAndStroke(BG_CARD, BORDER);
doc.fillColor(PRIMARY).fontSize(10).font('Helvetica-Bold').text('Incident Rating & Automated Overdue Triggers', 60, sy + 38);

const uList = [
  '• Very High (Critical): 90% Response within 30 Minutes | 100% Resolution within 1 Working Day (24 hrs)',
  '• High: 90% Response within 60 Minutes | 100% Resolution within 1 Working Day (24 hrs)',
  '• Medium: 90% Response within 1 Working Day | 100% Resolution within 5 Working Days',
  '• Low / Very Low: Resolution within 5 to 7 Working Days (Operating hours: Mon-Fri 8:00 AM - 5:00 PM EAT)'
];

let uy = sy + 58;
uList.forEach(u => {
  doc.fillColor(DARK).fontSize(8.5).font('Helvetica').text(u, 60, uy);
  uy += 16;
});

doc.fillColor(PRIMARY).fontSize(8.5).font('Helvetica-Bold')
   .text('AUTOMATED OVERDUE ACTION: Tickets passing deadlines automatically trigger visual OVERDUE alerts across the portal.', 60, uy + 5);

drawSlideFooter(4);

// ── SLIDE 5: 1-CLICK CSAT WORKFLOW ────────────────────────────
doc.addPage();
drawSlideHeader('04 | Real-Time Sentiment', '1-Click CSAT Feedback: User Sentiment Governs Ticket Closure');

const csatBoxes = [
  { step: '1. Ticket Resolved', text: 'ICT officer resolves the problem and marks the ticket Resolved in the system.' },
  { step: '2. Email Dispatched', text: 'Requester immediately receives an email with 5 color-coded star rating buttons.' },
  { step: '3. 1-Click Rating', text: 'User taps 5 Stars down to 1 Star directly from their phone or Outlook. Zero login required.' },
  { step: '4. Automatic Closure', text: 'Tapping a rating automatically changes ticket status to Closed and updates live CSAT scores.' }
];

csatBoxes.forEach((c, idx) => {
  const x = 45 + idx * 188;
  doc.roundedRect(x, 100, 180, 160, 6).fillAndStroke(BG_CARD, BORDER);
  doc.fillColor(PRIMARY).fontSize(11).font('Helvetica-Bold').text(c.step, x + 15, 120);
  doc.fillColor(MUTED).fontSize(9).font('Helvetica').text(c.text, x + 15, 150, { width: 150, lineGap: 3 });
});

doc.roundedRect(45, 290, 752, 220, 6).fillAndStroke('#ffffff', BORDER);
doc.fillColor(DARK).fontSize(11).font('Helvetica-Bold').text('Executive Business Value:', 65, 315);
doc.fillColor(MUTED).fontSize(9.5).font('Helvetica').text(
  '• Solves the "Zombie Ticket" problem where resolved tickets stay open indefinitely awaiting confirmation.\n' +
  '• Captures real customer satisfaction data for institutional quarterly performance contracts.\n' +
  '• Negative ratings (1 or 2 stars) alert the ICT Director for immediate follow-up.',
  65, 345, { lineGap: 8 }
);

drawSlideFooter(5);

// ── SLIDE 6: KNOWLEDGE BASE & KYOCERA SOPS ────────────────────
doc.addPage();
drawSlideHeader('05 | Operational Efficiency', 'Knowledge Base & Model-Specific Kyocera Printer SOPs');

const sopHighlights = [
  { title: 'Kyocera Printer Fleet SOPs', desc: 'Pre-loaded with tested procedures for TASKalfa 4054ci / 5054ci and ECOSYS M3645idn (clearing J-0511 jams, network KX drivers, waste toner C-7990, scan-to-folder SMB).' },
  { title: 'Network & eduroam Wi-Fi', desc: 'Step-by-step guides for WPA2-Enterprise 802.1X PEAP setup and FortiClient SSL-VPN gateway troubleshooting for remote staff.' },
  { title: 'Active Directory & Password SOPs', desc: '5-attempt lockout threshold management, RSAT unlock procedures, and M365 modern authentication cache cleanup.' },
  { title: 'Official Print-Ready Whitepapers', desc: 'Officers can click "Print / Save as PDF" to carry verified step-by-step checklists directly to the user workstation or server room.' }
];

sopHighlights.forEach((s, idx) => {
  const col = idx % 2;
  const row = Math.floor(idx / 2);
  const x = 45 + col * 380;
  const y = 90 + row * 210;

  doc.roundedRect(x, y, 365, 185, 6).fillAndStroke(BG_CARD, BORDER);
  doc.fillColor(PRIMARY).fontSize(12).font('Helvetica-Bold').text(s.title, x + 20, y + 25);
  doc.fillColor(MUTED).fontSize(9.5).font('Helvetica').text(s.desc, x + 20, y + 55, { width: 325, lineGap: 3 });
});
drawSlideFooter(6);

// ── SLIDE 7: SECURITY & READ-ONLY ACCESS ──────────────────────
doc.addPage();
drawSlideHeader('06 | Data Governance', 'Active Directory Integration & Read-Only Role Enforcement');

const secPoints = [
  { title: 'Active Directory Single Source of Truth', desc: 'User accounts, emails, and directorates are pulled directly from on-premise Domain Controllers. Manual entry is eliminated.' },
  { title: 'Strict Read-Only Enforcement for Non-Admins', desc: 'Edit, Delete, and Add buttons are removed from the UI and blocked at the API level (405 Method Not Allowed) for non-administrative users.' },
  { title: 'Automated 2:00 AM Sync Scheduler', desc: 'A nightly background sync scheduler automatically refreshes employee directorate transfers and deactivations without admin clicks.' },
  { title: 'Kenyan Data Protection & Audit Alignment', desc: 'Every ticket mutation, claim transfer, and status change is immutably logged with user ID, timestamp, and audit trail.' }
];

secPoints.forEach((p, idx) => {
  const col = idx % 2;
  const row = Math.floor(idx / 2);
  const x = 45 + col * 380;
  const y = 90 + row * 210;

  doc.roundedRect(x, y, 365, 185, 6).fillAndStroke(BG_CARD, BORDER);
  doc.fillColor(PRIMARY).fontSize(12).font('Helvetica-Bold').text(p.title, x + 20, y + 25);
  doc.fillColor(MUTED).fontSize(9.5).font('Helvetica').text(p.desc, x + 20, y + 55, { width: 325, lineGap: 3 });
});
drawSlideFooter(7);

// ── SLIDE 8: ROLLOUT SCHEDULE ─────────────────────────────────
doc.addPage();
drawSlideHeader('07 | Implementation Roadmap', '4-Phase Measured Institutional Rollout');

const rPhases = [
  { p: 'Phase 1: ICT Internal (Week 1)', target: 'ICT Directorate Staff', actions: 'Internal queue testing, validating Kyocera printer fixes, testing email intake and 1-click CSAT closure.' },
  { p: 'Phase 2: Pilot Directorates (Week 2)', target: 'Placement Coordination & Corporate Services', actions: 'Deploy live to Placement officers and HR/Finance/Admin. Monitor turnaround times against the Service Charter.' },
  { p: 'Phase 3: Institutional Cutover (Week 3)', target: 'All KUCCPS Directorates & Regional Staff', actions: 'Official CEO circular released. Deprecate informal walk-ins/WhatsApp. Push Google Workspace Add-on to all staff Gmail.' },
  { p: 'Phase 4: Operations & Review (Ongoing)', target: 'Whole Organization', actions: 'Daily 10-minute standup to clear overdue tickets. Monthly review of CSAT ratings and SLA attainment.' }
];

rPhases.forEach((rp, idx) => {
  const y = 85 + idx * 110;
  doc.roundedRect(45, y, 752, 95, 6).fillAndStroke(BG_CARD, BORDER);
  doc.fillColor(PRIMARY).fontSize(11).font('Helvetica-Bold').text(rp.p, 65, y + 16);
  doc.fillColor(DARK).fontSize(8.5).font('Helvetica-Bold').text(`Target: ${rp.target}`, 420, y + 16);
  doc.fillColor(MUTED).fontSize(9).font('Helvetica').text(rp.actions, 65, y + 42, { width: 710, lineGap: 2 });
});
drawSlideFooter(8);

// ── SLIDE 9: PROJECT IMPLEMENTATION TEAM ──────────────────────
doc.addPage();
drawSlideHeader('08 | Governance & Ownership', 'Project Implementation Team');

doc.rect(45, 95, 752, 20).fill(PRIMARY);
doc.fillColor('#ffffff').fontSize(8.5).font('Helvetica-Bold');
doc.text('OFFICER NAME', 60, 101);
doc.text('PROJECT ROLE', 240, 101);
doc.text('INSTITUTIONAL DESIGNATION & DIRECTORATE', 450, 101);

const team = [
  ['Felix Ngitari', 'Project Manager & Systems Lead', 'Systems Analyst / Project Lead, ICT Directorate'],
  ['Derrick Makana', 'Lead Technical Specialist', 'ICT Support Specialist, ICT Directorate'],
  ['Infrastructure Lead', 'Active Directory & Network Systems', 'Senior Network Administrator, ICT Directorate'],
  ['Helpdesk Lead', 'User Support & Queue Operations', 'ICT Support Officer, ICT Directorate'],
  ['Database Lead', 'Database Integration & Email Ingestion', 'Database Administrator, ICT Directorate'],
  ['Project Sponsor', 'Project Sponsor & Approver', 'Director, ICT Directorate']
];

let ty = 115;
team.forEach((m, idx) => {
  doc.rect(45, ty, 752, 24).fill(idx === 0 ? '#fef2f2' : idx % 2 === 0 ? '#ffffff' : BG_CARD);
  doc.fillColor(idx === 0 ? PRIMARY : DARK).fontSize(9).font(idx === 0 ? 'Helvetica-Bold' : 'Helvetica');
  doc.text(m[0], 60, ty + 7);
  doc.text(m[1], 240, ty + 7);
  doc.text(m[2], 450, ty + 7);
  ty += 24;
});

doc.roundedRect(45, ty + 30, 752, 120, 6).fillAndStroke(BG_CARD, BORDER);
doc.fillColor(PRIMARY).fontSize(10).font('Helvetica-Bold').text('Project Manager Commitment:', 65, ty + 45);
doc.fillColor(MUTED).fontSize(9).font('Helvetica').text(
  'Under the leadership of Felix Ngitari as Project Manager, the implementation team commits to delivering an uninterrupted operational transition. The phased methodology guarantees that ongoing placement processing and financial operations continue seamlessly without technical downtime.',
  65, ty + 65, { width: 710, lineGap: 3 }
);

drawSlideFooter(9);

// ── SLIDE 10: MANAGEMENT DECISION & THE ASK ───────────────────
doc.addPage();
drawSlideHeader('09 | Decisions Required', 'Management Authorizations to Proceed to Full Cutover');

const asks = [
  { num: '1', title: 'Approve the Phased Rollout Schedule', text: 'Authorize Phase 2 pilot commencement with the Placement Coordination Directorate and Corporate Services.' },
  { num: '2', title: 'Endorse the Executive Internal Circular', text: 'Approve the circular issued to all staff establishing itsupport@kuccps.ac.ke as the sole authorized IT assistance channel.' },
  { num: '3', title: 'Authorize Google Workspace Add-on Push', text: 'Approve deploying the 1-click KUCCPS Helpdesk button to all staff Gmail accounts via Google Workspace Admin Console.' }
];

asks.forEach((a, idx) => {
  const y = 90 + idx * 85;
  doc.roundedRect(45, y, 752, 72, 6).fillAndStroke(BG_CARD, BORDER);
  doc.fillColor(PRIMARY).fontSize(16).font('Helvetica-Bold').text(a.num, 65, y + 25);
  doc.fillColor(DARK).fontSize(11).font('Helvetica-Bold').text(a.title, 105, y + 16);
  doc.fillColor(MUTED).fontSize(8.5).font('Helvetica').text(a.text, 105, y + 36, { width: 660, lineGap: 2 });
});

// Formal Approval Box
doc.roundedRect(45, 370, 752, 150, 6).fillAndStroke('#ffffff', BORDER);
doc.fillColor(PRIMARY).fontSize(11).font('Helvetica-Bold').text('FORMAL MANAGEMENT SIGN-OFF BLOCK', 65, 390);

doc.strokeColor(LINE_COLOR).lineWidth(0.8).moveTo(65, 410).lineTo(777, 410).stroke();

doc.fillColor(DARK).fontSize(9).font('Helvetica-Bold');
doc.text('DIRECTOR, ICT DIRECTORATE:', 65, 430);
doc.font('Helvetica').text('Signature: ___________________________________', 65, 460);
doc.text('Date: _______________________________________', 65, 485);

doc.font('Helvetica-Bold').text('CHIEF EXECUTIVE OFFICER, KUCCPS:', 440, 430);
doc.font('Helvetica').text('Signature: ___________________________________', 440, 460);
doc.text('Date: _______________________________________', 440, 485);

drawSlideFooter(10);

doc.end();
console.log('✓ Executive Presentation PDF generated successfully at:', outputPath);
