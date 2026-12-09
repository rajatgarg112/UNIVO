import { matchRoutes } from 'react-router-dom';
import { studentRoutes } from './student/routes';
import { studentNavigation } from './student/navigation';
import { facultyRoutes } from './faculty/routes';
import { facultyNavigation } from './faculty/navigation';
import { wardenRoutes } from './warden/routes';
import { wardenNavigation } from './warden/navigation';

export const portals = {
  student: { routes: studentRoutes, navigation: studentNavigation },
  faculty: { routes: facultyRoutes, navigation: facultyNavigation },
  warden: { routes: wardenRoutes, navigation: wardenNavigation },
};
export const getNavigation = (role) => portals[role]?.navigation || [];
export function getPageTitle(pathname, role) {
  const relativePath = pathname.replace(new RegExp(`^/${role}(?=/|$)`), '') || '/';
  const matches = matchRoutes(portals[role]?.routes || [], relativePath);
  return matches?.at(-1)?.route.title || 'UNIVO';
}
