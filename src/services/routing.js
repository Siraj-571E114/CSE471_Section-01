// Pure rules for who handles a complaint (Module 1, Member-4).
// Staff-behaviour complaints and flagged ledger entries go straight to head office (admin),
// so a branch manager never handles a complaint about their own branch's staff or records.
function routeComplaint({ category, flaggedEntry = false }) {
  if (flaggedEntry || category === 'staff') return 'admin';
  return 'manager';
}

// Can this user see / act on this complaint?
function canAccessComplaint(user, complaint) {
  if (user.role === 'admin') return true;
  if (user.role === 'manager') return complaint.assignedTo === 'manager' && complaint.branch === user.branch;
  if (user.role === 'member') return String(complaint.member._id || complaint.member) === String(user.member);
  return false;
}

// Only the team the complaint is assigned to can reply as staff or change its status.
function canHandleComplaint(user, complaint) {
  if (user.role === 'admin') return complaint.assignedTo === 'admin';
  if (user.role === 'manager') return complaint.assignedTo === 'manager' && complaint.branch === user.branch;
  return false;
}

const NEXT_STATUS = { Open: ['In Progress', 'Resolved'], 'In Progress': ['Resolved'], Resolved: [] };
const canMoveTo = (from, to) => (NEXT_STATUS[from] || []).includes(to);

module.exports = { routeComplaint, canAccessComplaint, canHandleComplaint, canMoveTo };
