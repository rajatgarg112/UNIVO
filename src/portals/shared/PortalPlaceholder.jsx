import React from 'react';
import { useAuth } from '../../context/AuthContext';
import Badge from '../../components/ui/Badge/Badge';

export default function PortalPlaceholder({ portal, title, owner }) {
  const { user } = useAuth();
  return <section className="page-header">
    <Badge variant="warning">Temporary placeholder</Badge>
    <h1 className="page-title">{portal} — {title}</h1>
    <p className="page-subtitle">Welcome, {user.name}. {title} is reserved for the {portal} Portal.</p>
    <p>{owner} will develop this module. Business functionality is not implemented in Phase 1.</p>
    {title === 'Profile' && <dl>
      <dt>Name</dt><dd>{user.name}</dd><dt>ID</dt><dd>{user.id}</dd>
      <dt>Email</dt><dd>{user.email}</dd><dt>Role</dt><dd>{user.role}</dd>
    </dl>}
  </section>;
}
