export const ROLES = Object.freeze({ STUDENT: 'student', FACULTY: 'faculty', WARDEN: 'warden' });
export const SUPPORTED_ROLES = Object.freeze(Object.values(ROLES));
export const isSupportedRole = (role) => SUPPORTED_ROLES.includes(role);
export const DASHBOARD_ROUTES = Object.freeze(Object.fromEntries(
  SUPPORTED_ROLES.map((role) => [role, `/${role}/dashboard`]),
));
export const getDashboardRoute = (role) => isSupportedRole(role) ? DASHBOARD_ROUTES[role] : '/login';
