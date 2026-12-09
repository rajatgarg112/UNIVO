import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDashboardRoute, isSupportedRole } from '../config/roles';

export default function ProtectedRoute({ role, children }) {
  const { user, isLoggedIn } = useAuth();
  const location = useLocation();
  if (!isLoggedIn || !isSupportedRole(user?.role)) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />;
  }
  if (role && user.role !== role) return <Navigate to={getDashboardRoute(user.role)} replace />;
  return children || <Outlet />;
}
