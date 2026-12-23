// PDF documents (PDFKit): payment receipts (Member-3), loan clearance certificates, monthly statements
// and the branch summary report (Member-4). Each function returns a Buffer.
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const LOGO = [path.join(__dirname, '..', '..', 'client', 'public', 'brand', 'kisti-mark-dark-text.png'), path.join(__dirname, '..', '..', 'docs', 'brand', 'kisti-logo.png')].find((p) => fs.existsSync(p));
const INK = '#1c1d21';
const SOFT = '#6b6f7a';
const LINE = '#e6e3ee';
const tk = (n) => 'Tk ' + Math.round(Number(n) || 0).toLocaleString('en-IN');
const dt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });

function render(draw, { landscape = false } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, layout: landscape ? 'landscape' : 'portrait', info: { Producer: 'Kisti', Creator: 'Kisti' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    draw(doc);
    doc.end();
  });
}

// Gradient band with the logo, a title and a small eyebrow line.
function header(doc, title, eyebrow) {
  const w = doc.page.width;
  const g = doc.linearGradient(0, 0, w, 0);
  g.stop(0, '#FF7A45').stop(0.5, '#FF3D81').stop(1, '#8B5CF6');
  doc.rect(0, 0, w, 8).fill(g);
  if (LOGO) doc.image(LOGO, 48, 30, { height: 34 });
  doc.fillColor(SOFT).font('Helvetica-Bold').fontSize(8).text(String(eyebrow).toUpperCase(), 48, 30, { width: w - 96, align: 'right', characterSpacing: 1.5 });
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(20).text(title, 48, 44, { width: w - 96, align: 'right' });
  doc.moveTo(48, 84).lineTo(w - 48, 84).strokeColor(LINE).lineWidth(1).stroke();
  doc.y = 100;
}

// Two-column label/value list.
function pairs(doc, rows, { x = 48, width = 500, labelWidth = 170 } = {}) {
  for (const [label, value] of rows) {
    const y = doc.y;
    doc.font('Helvetica').fontSize(10).fillColor(SOFT).text(label, x, y, { width: labelWidth });
    doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(String(value), x + labelWidth, y, { width: width - labelWidth });
    doc.y = Math.max(doc.y, y + 16) + 4;
  }
}

// Simple table with a shaded header row; adds pages as needed.
function table(doc, columns, rows, { x = 48 } = {}) {
  const widths = columns.map((c) => c.width);
  const total = widths.reduce((a, b) => a + b, 0);
  const drawHeader = () => {
    const y = doc.y;
    doc.rect(x, y, total, 20).fill('#f4f1fa');
    let cx = x;
    columns.forEach((c) => { doc.fillColor(SOFT).font('Helvetica-Bold').fontSize(8).text(c.label.toUpperCase(), cx + 6, y + 6, { width: c.width - 12, align: c.align || 'left' }); cx += c.width; });
    doc.y = y + 24;
  };
  drawHeader();
  for (const r of rows) {
    if (doc.y > doc.page.height - 80) { doc.addPage(); doc.y = 48; drawHeader(); }
    const y = doc.y;
    let cx = x;
    columns.forEach((c, i) => { doc.fillColor(INK).font(c.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).text(String(r[i] === undefined || r[i] === null ? '' : r[i]), cx + 6, y, { width: c.width - 12, align: c.align || 'left' }); cx += c.width; });
    doc.y = y + 16;
    doc.moveTo(x, doc.y - 3).lineTo(x + total, doc.y - 3).strokeColor(LINE).lineWidth(0.5).stroke();
  }
  doc.y += 6;
}

function footer(doc, text) {
  doc.font('Helvetica').fontSize(8).fillColor(SOFT).text(text, 48, doc.page.height - 60, { width: doc.page.width - 96, align: 'center' });
}

// ---------- Member-3: payment receipt ----------
function receiptPdf(r) {
  return render((doc) => {
    header(doc, 'Payment receipt', 'Receipt ' + r.receiptNo);
    doc.font('Helvetica-Bold').fontSize(34).fillColor(INK).text(tk(r.amount), 48, doc.y);
    doc.font('Helvetica').fontSize(11).fillColor(SOFT).text('Instalment payment for loan ' + r.loanCode, 48, doc.y + 2);
    doc.moveDown(1.2);
    pairs(doc, [
      ['Receipt number', r.receiptNo], ['Date and time', new Date(r.at).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })],
      ['Member', r.member.name + ' (' + r.member.memberCode + ')'], ['Branch', r.member.branch],
      ['Paid by', r.channel === 'online' ? 'Online' + (r.cardType ? ' (' + r.cardType + ')' : '') : 'Cash, recorded by ' + (r.recordedByName || 'branch')],
      ...(r.tranId ? [['Transaction', r.tranId + (r.bankTranId ? ' / ' + r.bankTranId : '')]] : []),
      ['Still owed on the loan', tk(r.outstanding)]
    ]);
    if (r.allocations && r.allocations.length) {
      doc.moveDown(0.6);
      table(doc, [{ label: 'Instalment', width: 120 }, { label: 'Due date', width: 160 }, { label: 'Paid now', width: 120, align: 'right', bold: true }],
        r.allocations.map((a) => ['No. ' + a.seq, a.dueDate, tk(a.amount)]));
    }
    footer(doc, 'Kisti records are never edited. If this receipt looks wrong, flag the entry in Kisti and head office will check it. Kha-224, Merul Badda, Dhaka 1212.');
  });
}

// ---------- Member-4: loan clearance certificate ----------
function clearancePdf(c) {
  return render((doc) => {
    const w = doc.page.width;
    header(doc, 'Loan clearance certificate', 'Reference ' + c.ref);
    doc.moveDown(1.5);
    doc.font('Helvetica').fontSize(12).fillColor(SOFT).text('This is to certify that', 48, doc.y, { width: w - 96, align: 'center' });
    doc.moveDown(0.4);
    doc.font('Helvetica-Bold').fontSize(26).fillColor(INK).text(c.member.name, { width: w - 96, align: 'center' });
    doc.font('Helvetica').fontSize(11).fillColor(SOFT).text('Member ' + c.member.memberCode + ' · ' + c.member.branch + ' branch', { width: w - 96, align: 'center' });
    doc.moveDown(1);
    doc.font('Helvetica').fontSize(12).fillColor(INK).text('has fully repaid loan ' + c.loan.loanCode + ' of ' + tk(c.loan.amount) + ', disbursed on ' + dt(c.loan.disbursedAt) + ' and closed on ' + dt(c.loan.closedAt) + '. Nothing more is owed on this loan.', 80, doc.y, { width: w - 160, align: 'center', lineGap: 4 });
    doc.moveDown(1.5);
    const boxY = doc.y;
    doc.roundedRect(80, boxY, w - 160, 96, 12).strokeColor(LINE).lineWidth(1).stroke();
    doc.y = boxY + 14;
    pairs(doc, [['Instalments', c.loan.instalmentsTotal + ' (' + c.loan.onTime + ' on time)'], ['Certificate issued', dt(c.issuedAt)], ['Check it is real', 'Scan the QR code or open ' + c.verifyUrl]], { x: 100, width: w - 200 - (c.qr ? 90 : 0), labelWidth: 120 });
    if (c.qr) doc.image(c.qr, w - 80 - 88, boxY + 8, { width: 80 });
    doc.y = boxY + 130;
    doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text('Kisti head office', 48, doc.y, { width: w - 96, align: 'center' });
    doc.font('Helvetica').fontSize(9).fillColor(SOFT).text('Issued automatically when the last instalment was paid. Reference ' + c.ref + '.', { width: w - 96, align: 'center' });
    footer(doc, 'Kisti · Microfinance loan and savings · Kha-224, Merul Badda, Dhaka 1212 · cse471_group07@gmail.com');
  });
}

// ---------- Member-4: monthly statement ----------
function statementPdf({ statement: s, member, accountNo }) {
  return render((doc) => {
    header(doc, 'Account statement', s.monthName);
    pairs(doc, [['Member', member.name + ' (' + member.memberCode + ')'], ['Branch / samity', member.branch + (member.samity ? ' · ' + member.samity : '')], ['Savings account', accountNo || '-']]);
    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('Savings');
    doc.moveDown(0.3);
    pairs(doc, [['Opening balance', tk(s.savings.opening)], ['Deposits', '+' + tk(s.savings.deposits)], ['Withdrawals', '-' + tk(s.savings.withdrawals)], ['Closing balance', tk(s.savings.closing)]]);
    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('Loans');
    doc.moveDown(0.3);
    if (!s.loans.length) doc.font('Helvetica').fontSize(10).fillColor(SOFT).text('No loans in this period.');
    else table(doc, [{ label: 'Loan', width: 90 }, { label: 'Amount', width: 100, align: 'right' }, { label: 'Status', width: 80 }, { label: 'Paid this month', width: 120, align: 'right' }, { label: 'Still owed', width: 110, align: 'right', bold: true }],
      s.loans.map((l) => [l.loanCode, tk(l.amount), l.status, tk(l.paidInMonth), tk(l.outstandingEnd)]));
    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('Every entry this month');
    doc.moveDown(0.3);
    if (!s.rows.length) doc.font('Helvetica').fontSize(10).fillColor(SOFT).text('No entries this month.');
    else table(doc, [{ label: 'Date', width: 70 }, { label: 'Receipt', width: 60 }, { label: 'What', width: 190 }, { label: 'Savings', width: 70, align: 'right' }, { label: 'Loan paid', width: 60, align: 'right' }, { label: 'Balance', width: 50, align: 'right', bold: true }],
      s.rows.map((r) => [r.date, r.entryNo, ({ savings_deposit: 'Savings deposit', savings_withdrawal: 'Savings withdrawal', instalment_payment: 'Instalment', reversal: 'Reversal' }[r.type] || r.type) + (r.note ? ' · ' + r.note : ''), r.savings ? (r.savings > 0 ? '+' : '') + r.savings : '', r.loanPayment || '', r.balance]));
    footer(doc, 'Statement for ' + s.monthName + ' produced by Kisti on ' + dt(new Date()) + '. Entries are never edited; mistakes are fixed with a reversal.');
  });
}

// ---------- Member-4: branch summary ----------
function branchReportPdf({ branch, summary: s, risky, overdue = [], today }) {
  return render((doc) => {
    header(doc, 'Branch summary', (branch || 'All branches') + ' · ' + s.from + ' to ' + s.to);
    pairs(doc, [
      ['Loans disbursed', s.disbursed.count + ' loans · ' + tk(s.disbursed.amount)], ['Active loans', s.activeLoans], ['Outstanding balance', tk(s.outstanding)],
      ['Overdue amount', tk(s.overdue) + ' (portfolio at risk ' + s.parPercent + '%)'], ['Instalments collected', tk(s.collections.instalments) + ' (cash ' + tk(s.collections.instalmentsCash) + ', online ' + tk(s.collections.instalmentsOnline) + ')'],
      ['Savings deposited', tk(s.collections.savingsDeposits)], ['Savings withdrawn', tk(s.collections.savingsWithdrawals)],
      ['Overdue today' + (today ? ' (' + today + ')' : ''), overdue.length + ' members · ' + overdue.filter((o) => o.needsVisit).length + ' to visit (7+ days late)']
    ]);
    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('Overdue members today: VISIT = 7 or more days late');
    doc.moveDown(0.3);
    if (!overdue.length) doc.font('Helvetica').fontSize(10).fillColor(SOFT).text('Nobody is overdue today.');
    else table(doc, [{ label: 'Follow-up', width: 55, bold: true }, { label: 'Days late', width: 50, align: 'right' }, { label: 'Member', width: 130 }, { label: 'Phone', width: 80 }, { label: 'Loan', width: 55 }, { label: 'Overdue', width: 65, align: 'right' }, { label: 'Owed', width: 65, align: 'right' }],
      overdue.map((r) => [r.needsVisit ? 'VISIT' : 'Call', r.oldestOverdueDays, r.memberName + ' ' + r.memberCode, r.phone || '', r.loanCode, tk(r.overdueAmount), tk(r.outstanding)]));
    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('High-risk and overdue members first');
    doc.moveDown(0.3);
    table(doc, [{ label: 'Member', width: 120 }, { label: 'Loan', width: 55 }, { label: 'Risk', width: 60 }, { label: 'Overdue', width: 65, align: 'right' }, { label: 'Owed', width: 65, align: 'right' }, { label: 'Top reason', width: 135 }],
      risky.map((r) => [r.memberName + ' ' + r.memberCode, r.loanCode, r.riskLevel + ' ' + r.riskScore + '%', r.overdueAmount ? tk(r.overdueAmount) : '-', tk(r.outstanding), r.reason]));
    footer(doc, 'Produced by Kisti on ' + dt(new Date()) + '. Risk scores come from a logistic regression model and only guide follow-up; they never decide anything.');
  });
}


// ---------- Member-4: Kisti Record (signed statement with a QR code) ----------
// r: the KistiRecord; qr: PNG buffer of the verification link; url: the link itself.
function kistiRecordPdf({ record: r, qr, url, fingerprint }) {
  const s = r.snapshot;
  const monthLabel = (m) => new Date(m + '-01T00:00:00Z').toLocaleString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return render((doc) => {
    const w = doc.page.width;
    header(doc, 'Kisti Record', 'Signed record ' + r.code);
    pairs(doc, [
      ['Member', s.member.name + ' (' + s.member.memberCode + ')'], ['Branch and samity', s.member.branch + (s.member.samity ? ' · ' + s.member.samity : '')],
      ['Member since', s.member.memberSince ? dt(s.member.memberSince) : '-'], ['Savings account', s.savings.accountNo || '-'],
      ['Record made', new Date(r.issuedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }) + ' (Dhaka time)']
    ]);
    doc.moveDown(0.5);
    // Four headline figures
    const boxes = [['Savings balance', tk(s.savings.balance)], ['Still owed', tk(s.totals.owed)], ['On-time repayment', s.totals.onTimeRate === null ? 'No instalments yet' : s.totals.onTimeRate + '%'], ['Loans taken', String(s.totals.loansTaken) + ' (' + tk(s.totals.borrowed) + ')']];
    const bw = (w - 96 - 24) / 4;
    const by = doc.y;
    boxes.forEach(([k, v], i) => {
      const x = 48 + i * (bw + 8);
      doc.roundedRect(x, by, bw, 54, 10).fillAndStroke('#faf8fe', LINE);
      doc.fillColor(SOFT).font('Helvetica').fontSize(8).text(k.toUpperCase(), x + 10, by + 10, { width: bw - 20, characterSpacing: 0.5 });
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(13).text(v, x + 10, by + 26, { width: bw - 20 });
    });
    doc.y = by + 70;
    doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('Savings history (last 12 months)', 48, doc.y);
    doc.moveDown(0.3);
    table(doc, [{ label: 'Month', width: 140 }, { label: 'Deposits', width: 120, align: 'right' }, { label: 'Withdrawals', width: 120, align: 'right' }, { label: 'Balance at month end', width: 119, align: 'right', bold: true }],
      s.savings.history.map((h) => [monthLabel(h.month), h.deposits ? tk(h.deposits) : '-', h.withdrawals ? tk(h.withdrawals) : '-', tk(h.closing)]));
    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('Loans taken', 48, doc.y);
    doc.moveDown(0.3);
    if (!s.loans.length) doc.font('Helvetica').fontSize(10).fillColor(SOFT).text('No loans taken.');
    else table(doc, [{ label: 'Loan', width: 52 }, { label: 'Amount', width: 68, align: 'right' }, { label: 'Paid out', width: 76 }, { label: 'Status', width: 52 }, { label: 'Repaid on', width: 76 }, { label: 'Instalments paid', width: 105 }, { label: 'Still owed', width: 70, align: 'right', bold: true }],
      s.loans.map((l) => [l.loanCode, tk(l.amount), l.disbursedOn ? dt(l.disbursedOn) : '-', l.status === 'closed' ? 'Repaid' : 'Active', l.closedOn ? dt(l.closedOn) : '-', l.paid + '/' + l.instalments + ' (' + l.paidOnTime + ' on time)', tk(l.owed)]));
    // Signature block with the QR code
    if (doc.y > doc.page.height - 210) { doc.addPage(); doc.y = 60; }
    doc.moveDown(0.8);
    const sy = doc.y;
    doc.roundedRect(48, sy, w - 96, 150, 12).strokeColor('#8B5CF6').lineWidth(1.2).stroke();
    if (qr) doc.image(qr, w - 48 - 140, sy + 10, { width: 130 });
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(12).text('Digitally signed by Kisti', 64, sy + 14, { width: w - 96 - 180 });
    doc.font('Helvetica').fontSize(9).fillColor(SOFT).text(
      'Scan the QR code to check that this record is genuine and unchanged. The check works only while the member shares the record (30 days at a time) and stops at once if the member cancels it.',
      64, doc.y + 4, { width: w - 96 - 180, lineGap: 2 });
    doc.moveDown(0.4);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(INK).text('Fingerprint  ' + fingerprint, 64, doc.y, { width: w - 96 - 180 });
    doc.font('Helvetica').fontSize(8).fillColor(SOFT).text('Signature Ed25519 · key ' + r.keyId + ' · SHA-256 ' + r.hash.slice(0, 32) + '…', 64, doc.y + 2, { width: w - 96 - 180 });
    doc.font('Helvetica').fontSize(7).fillColor(SOFT).text(url, 64, doc.y + 4, { width: w - 96 - 180 });
    doc.y = sy + 160;
    footer(doc, 'Kisti Record ' + r.code + ' · Records are never edited: mistakes are fixed with a reversal. Kisti · Kha-224, Merul Badda, Dhaka 1212.');
  });
}

module.exports = { receiptPdf, clearancePdf, statementPdf, branchReportPdf, kistiRecordPdf };
