import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Protected from './components/Protected';
import Home from './pages/Home';
import { Forgot, Login, Register, Reset, VerifyEmail } from './pages/AuthPages';
import Dashboard from './pages/Dashboard';
import ReportForm from './pages/ReportForm';
import Browse from './pages/Browse';
import ItemDetails from './pages/ItemDetails';
import Matches from './pages/Matches';
import Claim from './pages/Claim';
import Notifications from './pages/Notifications';
import { QrRegistry, QrScan } from './pages/QrPages';
import Assistant from './pages/Assistant';
import Admin from './pages/Admin';
import Organizations from './pages/Organizations';
import Privacy from './pages/Privacy';
import Help from './pages/Help';
import Messages from './pages/Messages';
import Settings from './pages/Settings';

// Leaflet and Recharts are only needed on two routes, so load them on demand
// instead of shipping them in the first bundle.
const MapView = lazy(() => import('./pages/MapView'));
const Analytics = lazy(() => import('./pages/Analytics'));

export default function App() {
  return (
    <Suspense fallback={<div className="spinner" aria-label="Loading page" />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<Forgot />} />
          <Route path="/reset-password" element={<Reset />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/lost" element={<Browse fixedType="lost" />} />
          <Route path="/found" element={<Browse fixedType="found" />} />
          <Route path="/map" element={<MapView />} />
          <Route path="/items/:id" element={<ItemDetails />} />
          <Route path="/qr/scan/:token" element={<QrScan />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/help" element={<Help />} />
          <Route path="/contact" element={<Help />} />
          <Route
            path="/dashboard"
            element={
              <Protected>
                <Dashboard />
              </Protected>
            }
          />
          <Route
            path="/report/lost"
            element={
              <Protected>
                <ReportForm type="lost" />
              </Protected>
            }
          />
          <Route
            path="/report/found"
            element={
              <Protected>
                <ReportForm type="found" />
              </Protected>
            }
          />
          <Route
            path="/matches"
            element={
              <Protected>
                <Matches />
              </Protected>
            }
          />
          <Route
            path="/claims/:id"
            element={
              <Protected>
                <Claim />
              </Protected>
            }
          />
          <Route
            path="/claim/:reportId"
            element={
              <Protected>
                <Claim />
              </Protected>
            }
          />
          <Route
            path="/claim"
            element={
              <Protected>
                <Claim />
              </Protected>
            }
          />
          <Route
            path="/notifications"
            element={
              <Protected>
                <Notifications />
              </Protected>
            }
          />
          <Route
            path="/qr"
            element={
              <Protected>
                <QrRegistry />
              </Protected>
            }
          />
          <Route
            path="/assistant"
            element={
              <Protected>
                <Assistant />
              </Protected>
            }
          />
          <Route
            path="/admin"
            element={
              <Protected roles={['admin', 'moderator']}>
                <Admin />
              </Protected>
            }
          />
          <Route
            path="/analytics"
            element={
              <Protected>
                <Analytics />
              </Protected>
            }
          />
          <Route
            path="/organizations"
            element={
              <Protected>
                <Organizations />
              </Protected>
            }
          />
          <Route
            path="/messages"
            element={
              <Protected>
                <Messages />
              </Protected>
            }
          />
          <Route
            path="/settings"
            element={
              <Protected>
                <Settings />
              </Protected>
            }
          />
        </Route>
      </Routes>
    </Suspense>
  );
}
