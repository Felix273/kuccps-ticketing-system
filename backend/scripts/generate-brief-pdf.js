const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const outputPath = path.join(__dirname, '../../KUCCPS_IT_Executive_Brief.pdf');
const logoPath = path.join(__dirname, '../../frontend/public/kuccps-logo.png');

const doc = new PDFDocument({
  size: 'A4',
  margins: { top: 35, bottom: 35, left: 45, right: 45 }
});

doc.pipe(fs.createWriteStream(outputPath));

const PRIMARY = '#990024';
const DARK = '#18181b';
const MUTED = '#52525b';
const BG_LIGHT = '#f8fafc';
const BORDER = '#e4e4e7';

// Header
if (fs.existsSync(logoPath)) {
  doc.image(logoPath, 45, 30, { width: 90 });
}

doc.fillColor(PRIMARY).fontSize(11).font('Helvetica-Bold')
   .text('KENYA UNIVERSITIES AND COLLEGES CENTRAL PLACEMENT SERVICE', 145, 32, { align: 'right' });
doc.fillColor(DARK).fontSize(9).font('Helvetica')
   .text('DIRECTORATE OF INFORMATION & COMMUNICATION TECHNOLOGY', 145, 46, { align: 'right' });
doc.fillColor(MUTED).fontSize(8)
   .text('ACK Garden House, 1st Ngong Avenue, Nairobi', 145, 58, { align: 'right' });

doc.strokeColor(PRIMARY).lineWidth(1.5).moveTo(45, 74).lineTo(550, 74).stroke();

// Title Block
doc.rect(45, 82, 505, 32).fillAndStroke(BG_LIGHT, BORDER);
doc.fillColor(PRIMARY).fontSize(10.5).font('Helvetica-Bold')
   .text('EXECUTIVE BRIEFING: UPGRADED IT SERVICE DESK & TICKETING PLATFORM', 55, 92);
doc.fillColor(MUTED).fontSize(8).font('Helvetica')
   .text('Prepared by: Felix Ngitari (Project Manager & Systems Analyst)', 55, 104);

// Section 1
doc.fillColor(PRIMARY).fontSize(10).font('Helvetica-Bold').text('1. The Problem Statement (Where We Were)', 45, 126);
doc.strokeColor(BORDER).lineWidth(0.8).moveTo(45, 138).lineTo(550, 138).stroke();
doc.fillColor(DARK).fontSize(8).font('Helvetica').text(
  'Before this system, internal IT support at KUCCPS ran entirely on informal channels: staff walking into the server room, direct phone calls, untracked WhatsApp messages, and emails to personal officer accounts.\n\n' +
  '• Lost Requests: During high-volume placement cycles, requests were easily forgotten or delayed.\n' +
  '• Recurring Downtime: Repeated Kyocera printer jams, network stalls, and password lockouts were fixed with zero institutional record.\n' +
  '• No Accountability: We had a Service Delivery Charter, but zero data to prove whether we met our 24-hour turnaround commitments.',
  45, 144, { width: 505, lineGap: 2.5 }
);

// Section 2
doc.fillColor(PRIMARY).fontSize(10).font('Helvetica-Bold').text('2. How We Succeeded in Building the Solution', 45, 230);
doc.strokeColor(BORDER).lineWidth(0.8).moveTo(45, 242).lineTo(550, 242).stroke();
doc.fillColor(DARK).fontSize(8).font('Helvetica').text(
  'Instead of buying expensive commercial software or forcing staff to learn a complicated new portal, we built directly around the tools KUCCPS staff already use every day:\n\n' +
  '1. Zero Friction Intake: Staff simply send an email to itsupport@kuccps.ac.ke or click the Helpdesk button right inside Gmail.\n' +
  '2. Active Directory Integration: The system connects to our Domain Controllers, auto-identifying staff and their Directorate.\n' +
  '3. Tested Kyocera & Network SOPs: Pre-loaded Knowledge Base ensures officers resolve printer and network faults consistently.\n' +
  '4. Strict Governance: Non-administrative users have strictly read-only access. System settings remain protected.',
  45, 248, { width: 505, lineGap: 2.5 }
);

// Section 3
doc.fillColor(PRIMARY).fontSize(10).font('Helvetica-Bold').text('3. How It Works (The 4-Step Workflow)', 45, 342);
doc.strokeColor(BORDER).lineWidth(0.8).moveTo(45, 354).lineTo(550, 354).stroke();

const steps = [
  ['Step 1: Ingestion', 'Staff sends an email to itsupport@kuccps.ac.ke or uses the Google Workspace Gmail button.'],
  ['Step 2: Auto-Tagging', 'Active Directory resolves their Directorate and assigns an official tracking number (#TICK-XXXX).'],
  ['Step 3: Resolution', 'ICT officers follow tested SOPs. If time exceeds Service Charter targets, it flags OVERDUE.'],
  ['Step 4: Auto-Closure', 'User taps a 1-click star rating in their email. The ticket immediately transitions to Closed.']
];

let sy = 360;
steps.forEach(s => {
  doc.rect(45, sy, 505, 22).fillAndStroke(BG_LIGHT, BORDER);
  doc.fillColor(PRIMARY).fontSize(8).font('Helvetica-Bold').text(s[0], 55, sy + 6);
  doc.fillColor(DARK).fontSize(8).font('Helvetica').text(s[1], 155, sy + 6, { width: 385 });
  sy += 26;
});

// Summary Box
doc.rect(45, 475, 505, 48).fillAndStroke('#fef2f2', '#fecaca');
doc.fillColor(PRIMARY).fontSize(9).font('Helvetica-Bold').text('BUSINESS VALUE FOR MANAGEMENT:', 55, 485);
doc.fillColor(DARK).fontSize(8).font('Helvetica').text(
  '✓ Zero lost requests during critical placement processing cycles.\n' +
  '✓ Full compliance data for our approved ICT Service Delivery Charter.\n' +
  '✓ Live Customer Satisfaction (CSAT) score showing real-time feedback from staff across all Directorates.',
  55, 498, { lineGap: 2 }
);

// Sign-off
doc.fillColor(DARK).fontSize(8).font('Helvetica-Bold').text('Felix Ngitari', 45, 545);
doc.fillColor(MUTED).fontSize(7.5).font('Helvetica').text('Project Manager & Systems Analyst, ICT Directorate — KUCCPS', 45, 555);

doc.end();
console.log('✓ 1-Page Executive Brief generated at:', outputPath);
