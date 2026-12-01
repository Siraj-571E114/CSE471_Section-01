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

const only = (roles, el) => <RequireRole roles={roles}>{el}</RequireRole>;

function Landing() {
  const { user, ready } = useAuth();
  if (ready && user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;
  return <Home />;
}

function NotFound() {
  return (
    <div className="py-20 text-center">
      <div className="font-display text-6xl font-extrabold text-ink">404</div>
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

        {/* Member */}
        <Route path="me" element={only(['member'], <MemberHome />)} />
        <Route path="me/transactions" element={only(['member'], <MyTransactions />)} />
        <Route path="me/complaints" element={only(['member'], <MyComplaints />)} />
        <Route path="me/complaints/new" element={only(['member'], <NewComplaint />)} />
        <Route path="complaints/:ticketNo" element={only(['member', 'manager', 'admin'], <ComplaintThread />)} />

        {/* Branch manager */}
        <Route path="manage" element={only(['manager'], <ManagerHome />)} />
        <Route path="manage/applications" element={only(['manager'], <Applications />)} />
        <Route path="manage/applications/:appNo" element={only(['manager'], <ApplicationReview />)} />
        <Route path="manage/samities" element={only(['manager'], <Samities />)} />
        <Route path="manage/samities/:code" element={only(['manager'], <SamityDetail />)} />
        <Route path="manage/samities/:code/sheet" element={only(['manager'], <CollectionSheet />)} />
        <Route path="manage/ledger" element={only(['manager'], <Ledger />)} />
        <Route path="manage/complaints" element={only(['manager'], <Inbox />)} />

        {/* Head office */}
        <Route path="admin" element={only(['admin'], <Products />)} />
        <Route path="admin/products/new" element={only(['admin'], <ProductEditor />)} />
        <Route path="admin/products/:code" element={only(['admin'], <ProductEditor />)} />
        <Route path="admin/complaints" element={only(['admin'], <Inbox />)} />
        <Route path="admin/applications" element={only(['admin'], <Applications base="/admin/applications" />)} />
        <Route path="admin/staff" element={only(['admin'], <Staff />)} />
        <Route path="admin/applications/:appNo" element={only(['admin'], <ApplicationReview back="/admin/applications" />)} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
