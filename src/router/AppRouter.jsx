import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDashboardRoute } from '../config/roles';
import { portals } from '../portals/registry';
import ProtectedRoute from './ProtectedRoute';
import LandingLayout from '../layouts/LandingLayout/LandingLayout';
import AuthLayout from '../layouts/AuthLayout/AuthLayout';
import DashboardLayout from '../layouts/DashboardLayout/DashboardLayout';

const Landing = lazy(() => import('../pages/Landing/Landing'));
const About = lazy(() => import('../pages/About/About'));
const LoginPage = lazy(() => import('../pages/Auth/Login/LoginPage'));
const SignupPage = lazy(() => import('../pages/Auth/Signup/SignupPage'));
const ForgotPasswordPage = lazy(() => import('../pages/Auth/ForgotPassword/ForgotPasswordPage'));
const OTPVerifyPage = lazy(() => import('../pages/Auth/OTPVerify/OTPVerifyPage'));
const NotFound = lazy(() => import('../pages/NotFound/NotFound'));

function LegacyStudentRedirect() {
  const location = useLocation();
  return <Navigate to={'/student' + location.pathname + location.search + location.hash} state={location.state} replace />;
}
function PortalIndex({ role }) {
  const { search, hash } = useLocation();
  return <Navigate to={getDashboardRoute(role) + search + hash} replace />;
}
function GuestOnly({ children }) {
  const { user } = useAuth();
  return user ? <Navigate to={getDashboardRoute(user.role)} replace /> : children;
}
function renderRoutes(routes) {
  return routes.map(({ path, index, Component, element, children }) => <Route
    key={path || 'index'} path={path} index={index} element={element || (Component && <Component />)}>
    {children && renderRoutes(children)}
  </Route>);
}
// Use matching legacy patterns rather than replacing parameters; the actual URL is forwarded intact.
function legacyRoutes(routes, prefix = '') {
  return routes.flatMap(({ path, children }) => {
    const fullPath = [prefix, path].filter(Boolean).join('/');
    return [...(path ? [<Route key={fullPath} path={'/' + fullPath} element={<LegacyStudentRedirect />} />] : []),
      ...(children ? legacyRoutes(children, fullPath) : [])];
  });
}
function LoadingFallback() {
  return <div className="app-loading-fallback"><div className="app-loading-spinner-box">
    <div className="app-loading-spinner" /><p className="app-loading-text">Loading UNIVO...</p>
  </div></div>;
}
export default function AppRouter() {
  return <Suspense fallback={<LoadingFallback />}><Routes>
    <Route element={<LandingLayout />}>
      <Route path="/" element={<Landing />} />
      <Route path="/about" element={<About />} />
    </Route>
    <Route element={<AuthLayout />}>
      <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
      <Route path="/signup" element={<GuestOnly><SignupPage /></GuestOnly>} />
      <Route path="/register" element={<Navigate to="/signup" replace />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/otp-verify" element={<OTPVerifyPage />} />
    </Route>
    {Object.entries(portals).map(([role, portal]) => <Route key={role} path={`/${role}`}
      element={<ProtectedRoute role={role}><DashboardLayout /></ProtectedRoute>}>
      <Route index element={<PortalIndex role={role} />} />
      {renderRoutes(portal.routes)}
      <Route path="*" element={<NotFound />} />
    </Route>)}
    <Route element={<ProtectedRoute role="student" />}>
      {legacyRoutes(portals.student.routes)}
    </Route>
    <Route path="*" element={<NotFound />} />
  </Routes></Suspense>;
}
