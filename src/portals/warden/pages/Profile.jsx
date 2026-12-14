import React from 'react';
import {
  BadgeCheck,
  Building2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import WardenStateNotice from '../components/WardenStateNotice';
import '../warden.css';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'W';
}

function formatRoleLabel(role) {
  if (!role) return 'Unknown';
  return role.charAt(0).toUpperCase() + role.slice(1);
}

/**
 * Warden Profile page (Milestone 1 — strictly read-only).
 * Displays the authenticated canonical Warden identity from AuthContext.
 */
export default function Profile() {
  const { user, isLoggedIn } = useAuth();
  const api = useUniversityData();

  if (!isLoggedIn || !user) {
    return (
      <div className="warden-page">
        <WardenStateNotice
          variant="error"
          title="Authentication required"
          description="Unable to load Warden profile because no active authenticated session was found."
        />
      </div>
    );
  }

  const hasApiError = Boolean(api?.error);
  const blocks = !hasApiError && typeof api?.getHostelBlocks === 'function'
    ? api.getHostelBlocks()
    : [];
  const assignedBlock = blocks.find((block) => block.id === 'alpha') || blocks[0] || null;

  return (
    <div className="warden-page">
      <header className="warden-page-header">
        <div className="warden-header-left">
          <div className="warden-header-icon" aria-hidden="true">
            <ShieldCheck size={24} />
          </div>
          <div className="warden-header-text">
            <h1 className="warden-page-title">Warden Profile</h1>
            <p className="warden-page-subtitle">
              Verified administrative account details and hostel jurisdiction.
            </p>
          </div>
        </div>
        <div className="warden-header-meta">
          <Badge variant="purple" dot>
            {user.id}
          </Badge>
          <Badge variant="default">Read-only view</Badge>
        </div>
      </header>

      <section className="warden-profile-hero" aria-label="Warden identity summary">
        <div className="warden-profile-identity">
          <div className="warden-avatar-lg">
            {user.avatar ? (
              <img src={user.avatar} alt={user.name} />
            ) : (
              <span>{getInitials(user.name)}</span>
            )}
          </div>
          <div>
            <h2 className="warden-profile-name">{user.name}</h2>
            <div className="warden-profile-badges">
              <Badge variant="purple" dot>
                {formatRoleLabel(user.role)}
              </Badge>
              <Badge variant="success" dot>
                Active Session
              </Badge>
              {assignedBlock && (
                <Badge variant="info">{assignedBlock.name}</Badge>
              )}
            </div>
          </div>
        </div>

        <Badge variant="warning">
          <Lock size={12} style={{ marginRight: 6 }} />
          Role Locked ({formatRoleLabel(user.role)})
        </Badge>
      </section>

      <div className="warden-profile-grid">
        <section className="warden-card" aria-labelledby="warden-account-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="warden-account-heading" className="warden-card-title">
                <User size={18} />
                Account Information
              </h2>
              <p className="warden-card-subtitle">
                Canonical identity provided by UNIVO authentication.
              </p>
            </div>
          </div>

          <dl className="warden-detail-list">
            <div className="warden-detail-item">
              <dt className="warden-detail-label">
                <User size={13} />
                Full Name
              </dt>
              <dd className="warden-detail-value">{user.name || 'Not Available'}</dd>
            </div>

            <div className="warden-detail-item">
              <dt className="warden-detail-label">
                <BadgeCheck size={13} />
                Account ID
              </dt>
              <dd className="warden-detail-value">{user.id || 'Not Available'}</dd>
            </div>

            <div className="warden-detail-item">
              <dt className="warden-detail-label">
                <Mail size={13} />
                Official Email
              </dt>
              <dd className="warden-detail-value">{user.email || 'Not Available'}</dd>
            </div>

            <div className="warden-detail-item">
              <dt className="warden-detail-label">
                <ShieldCheck size={13} />
                Assigned Role
              </dt>
              <dd className="warden-detail-value">
                {formatRoleLabel(user.role)} (Fixed)
              </dd>
            </div>
          </dl>

          <div className="warden-readonly-note" role="note">
            <Lock size={16} />
            <span>
              This profile is read-only. Role reassignment and credential edits are
              restricted and managed centrally by UNIVO authentication.
            </span>
          </div>
        </section>

        <section className="warden-card" aria-labelledby="warden-jurisdiction-heading">
          <div className="warden-card-header">
            <div>
              <h2 id="warden-jurisdiction-heading" className="warden-card-title">
                <Building2 size={18} />
                Administrative Scope
              </h2>
              <p className="warden-card-subtitle">
                Hostel block and portal permissions mapped to {user.id}.
              </p>
            </div>
          </div>

          {hasApiError ? (
            <WardenStateNotice
              variant="error"
              title="Hostel scope unavailable"
              description={api.error}
            />
          ) : (
            <div className="warden-scope-list">
              <div className="warden-scope-row">
                <span>Assigned Hostel</span>
                <strong>{assignedBlock?.name || 'Not Assigned'}</strong>
              </div>
              <div className="warden-scope-row">
                <span>Hostel Identifier</span>
                <strong>{assignedBlock?.id || '—'}</strong>
              </div>
              <div className="warden-scope-row">
                <span>Category</span>
                <strong>{assignedBlock?.type || assignedBlock?.gender || '—'}</strong>
              </div>
              <div className="warden-scope-row">
                <span>
                  <Phone size={13} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
                  Office Contact
                </span>
                <strong>{assignedBlock?.contact || '—'}</strong>
              </div>
              <div className="warden-scope-row">
                <span>Portal Namespace</span>
                <strong>/warden/*</strong>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

