// Writes one line to the loan audit log (Module 2, Member-3). Used by the member's application APIs
// (submit, edit, withdraw) and by the manager's review APIs (start, decide, disburse).
const LoanAudit = require('../models/LoanAudit');

function actorOf(user, member) {
  if (user) return { actor: user.id, actorName: user.name, actorRole: user.role };
  // Assignment 3 APIs can still be called without logging in (Postman); record who it was for.
  return { actorName: member ? member.name + ' (no login)' : 'API', actorRole: 'api' };
}

async function audit({ app, member, user, action, fromStatus, toStatus, reason, details }) {
  const m = member || (app.member && app.member.memberCode ? app.member : null);
  return LoanAudit.create({
    application: app._id, appCode: app.appCode, branch: app.branch || (m && m.branch),
    member: m ? m._id : app.member, memberCode: m && m.memberCode, memberName: m && m.name,
    action, fromStatus, toStatus, reason, details, ...actorOf(user, m)
  });
}

module.exports = { audit };
