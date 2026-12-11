import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import RequireRole from './components/RequireRole';
import { useAuth, HOME_BY_ROLE } from './lib/auth';
import Home from './pages/public/Home';
import Login from './pages/public/Login';
import Signup from './pages/public/Signup';
import Apply from './pages/public/Apply';
import ApplicationStatus from './pages/public/ApplicationStatus';
import Loans from './pages/public/Loans';
import Calculator from './pages/public/Calculator';
import MemberHome from './pages/member/MemberHome';
import MyTransactions from './pages/member/MyTransactions';
import MyComplaints, { NewComplaint } from './pages/member/MyComplaints';
import ComplaintThread from './pages/shared/ComplaintThread';
import Inbox from './pages/shared/Inbox';
import ManagerHome from './pages/manager/ManagerHome';
import Applications from './pages/manager/Applications';
import ApplicationReview from './pages/manager/ApplicationReview';
import Samities from './pages/manager/Samities';
import SamityDetail from './pages/manager/SamityDetail';
import CollectionSheet from './pages/manager/CollectionSheet';
import Ledger from './pages/manager/Ledger';
import Products from './pages/admin/Products';
import ProductEditor from './pages/admin/ProductEditor';
import Staff from './pages/admin/Staff';
// Module 2
import Savings from './pages/member/Savings';
import Messages from './pages/member/Messages';
import MyLoans from './pages/member/MyLoans';
import LoanApply from './pages/member/LoanApply';
import LoanTrack from './pages/member/LoanTrack';
import LoanQueue from './pages/manager/LoanQueue';
import LoanReview from './pages/manager/LoanReview';
import SavingsAccounts from './pages/manager/SavingsAccounts';
import SavingsAccount from './pages/manager/SavingsAccount';
import SmsLog from './pages/shared/SmsLog';
import AuditLog from './pages/shared/AuditLog';
// Module 3
import Help from './pages/public/Help';
import Repayments from './pages/member/Repayments';
import { PayResult, PayTest } from './pages/member/PayCheckout';
import Statements from './pages/member/Statements';
import AiQueue from './pages/manager/AiQueue';
import Withdrawals, { WithdrawalReview } from './pages/manager/Withdrawals';
import RiskBoard from './pages/manager/RiskBoard';
import LoanAccount from './pages/manager/LoanAccount';
import FaqManager from './pages/manager/FaqManager';
import Jobs from './pages/admin/Jobs';
import KistiRecord from './pages/member/KistiRecord';
import Verify from './pages/public/Verify';

const only = (roles, el) => <RequireRole roles={roles}>{el}</RequireRole>;

function Landing() {
  const { user, ready } = useAuth();
  if (ready && user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;
  return <Home />;
}

function NotFound() {
  return (
    <div className="py-20 text-center">
      <div className="font-display text-8xl font-extrabold"><span className="text-brand-gradient">404</span></div>
      <p className="mt-2 text-ink-soft">This page does not exist.</p>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route path="signup" element={<Signup />} />
      <Route element={<Layout />}>
        {/* Public */}
        <Route index element={<Landing />} />
        <Route path="apply" element={<Apply />} />
        <Route path="apply/status" element={<ApplicationStatus />} />
        <Route path="loans" element={<Loans />} />
        <Route path="loans/calculator" element={<Calculator />} />
        <Route path="help" element={<Help />} />
        <Route path="verify/record/:code" element={<Verify kind="record" />} />
        <Route path="verify/clearance/:code" element={<Verify kind="clearance" />} />

        {/* Member */}
        <Route path="me" element={only(['member'], <MemberHome />)} />
        <Route path="me/transactions" element={only(['member'], <MyTransactions />)} />
        <Route path="me/complaints" element={only(['member'], <MyComplaints />)} />
        <Route path="me/complaints/new" element={only(['member'], <NewComplaint />)} />
        <Route path="complaints/:ticketNo" element={only(['member', 'manager', 'admin'], <ComplaintThread />)} />
        <Route path="me/savings" element={only(['member'], <Savings />)} />
        <Route path="me/messages" element={only(['member'], <Messages />)} />
        <Route path="me/loans" element={only(['member'], <MyLoans />)} />
        <Route path="me/loans/new" element={only(['member'], <LoanApply />)} />
        <Route path="me/loans/:appCode" element={only(['member'], <LoanTrack />)} />
        <Route path="me/loans/:appCode/edit" element={only(['member'], <LoanApply />)} />
        <Route path="me/repay" element={only(['member'], <Repayments />)} />
        <Route path="me/pay/test/:tranId" element={only(['member'], <PayTest />)} />
        <Route path="me/pay/result" element={only(['member'], <PayResult />)} />
        <Route path="me/statements" element={only(['member'], <Statements />)} />
        <Route path="me/record" element={only(['member'], <KistiRecord />)} />

        {/* Branch manager */}
        <Route path="manage" element={only(['manager'], <ManagerHome />)} />
        <Route path="manage/applications" element={only(['manager'], <Applications />)} />
        <Route path="manage/applications/:appNo" element={only(['manager'], <ApplicationReview />)} />
        <Route path="manage/samities" element={only(['manager'], <Samities />)} />
        <Route path="manage/samities/:code" element={only(['manager'], <SamityDetail />)} />
        <Route path="manage/samities/:code/sheet" element={only(['manager'], <CollectionSheet />)} />
        <Route path="manage/ledger" element={only(['manager'], <Ledger />)} />
        <Route path="manage/complaints" element={only(['manager'], <Inbox />)} />
        <Route path="manage/loans" element={only(['manager'], <LoanQueue />)} />
        <Route path="manage/loans/:appCode" element={only(['manager'], <LoanReview />)} />
        <Route path="manage/savings" element={only(['manager'], <SavingsAccounts />)} />
        <Route path="manage/savings/:memberCode" element={only(['manager'], <SavingsAccount />)} />
        <Route path="manage/sms" element={only(['manager'], <SmsLog />)} />
        <Route path="manage/audit" element={only(['manager'], <AuditLog />)} />
        <Route path="manage/queue" element={only(['manager'], <AiQueue />)} />
        <Route path="manage/withdrawals" element={only(['manager'], <Withdrawals />)} />
        <Route path="manage/withdrawals/:code" element={only(['manager'], <WithdrawalReview />)} />
        <Route path="manage/risk" element={only(['manager'], <RiskBoard />)} />
        <Route path="manage/loan-accounts/:loanCode" element={only(['manager'], <LoanAccount />)} />
        <Route path="manage/help" element={only(['manager'], <FaqManager />)} />

        {/* Head office */}
        <Route path="admin" element={only(['admin'], <Products />)} />
        <Route path="admin/products/new" element={only(['admin'], <ProductEditor />)} />
        <Route path="admin/products/:code" element={only(['admin'], <ProductEditor />)} />
        <Route path="admin/complaints" element={only(['admin'], <Inbox />)} />
        <Route path="admin/applications" element={only(['admin'], <Applications base="/admin/applications" />)} />
        <Route path="admin/staff" element={only(['admin'], <Staff />)} />
        <Route path="admin/applications/:appNo" element={only(['admin'], <ApplicationReview back="/admin/applications" />)} />
        <Route path="admin/loans" element={only(['admin'], <LoanQueue base="/admin/loans" />)} />
        <Route path="admin/loans/:appCode" element={only(['admin'], <LoanReview back="/admin/loans" />)} />
        <Route path="admin/savings" element={only(['admin'], <SavingsAccounts base="/admin/savings" />)} />
        <Route path="admin/savings/:memberCode" element={only(['admin'], <SavingsAccount back="/admin/savings" />)} />
        <Route path="admin/sms" element={only(['admin'], <SmsLog />)} />
        <Route path="admin/audit" element={only(['admin'], <AuditLog />)} />
        <Route path="admin/queue" element={only(['admin'], <AiQueue />)} />
        <Route path="admin/withdrawals" element={only(['admin'], <Withdrawals base="/admin/withdrawals" />)} />
        <Route path="admin/withdrawals/:code" element={only(['admin'], <WithdrawalReview back="/admin/withdrawals" />)} />
        <Route path="admin/risk" element={only(['admin'], <RiskBoard base="/admin/loan-accounts" />)} />
        <Route path="admin/loan-accounts/:loanCode" element={only(['admin'], <LoanAccount back="/admin/risk" />)} />
        <Route path="admin/help" element={only(['admin'], <FaqManager />)} />
        <Route path="admin/jobs" element={only(['admin'], <Jobs />)} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
