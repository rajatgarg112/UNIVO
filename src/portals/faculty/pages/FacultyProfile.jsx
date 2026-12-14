import React, { useState } from 'react';
import { Building2, Edit3, IdCard, Lock, Mail, Save, Shield, User, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import Badge from '../../../components/ui/Badge/Badge';
import Toast from '../../../components/ui/Toast/Toast';
import FacultyAvatar from './FacultyAvatar';
import { isValidAvatarUrl, isValidEmail } from './facultyUtils';
import './FacultyShared.css';
import './FacultyProfile.css';

export default function FacultyProfile() {
  const { user, updateUser } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    avatar: user?.avatar || '',
  });
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState(null);

  const startEditing = () => {
    setFormData({
      name: user?.name || '',
      email: user?.email || '',
      avatar: user?.avatar || '',
    });
    setErrors({});
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setErrors({});
    setIsEditing(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedAvatar = formData.avatar.trim();

    if (!trimmedName) {
      nextErrors.name = 'Faculty name is required.';
    } else if (trimmedName.length < 2) {
      nextErrors.name = 'Faculty name must be at least 2 characters.';
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.';
    } else if (!isValidEmail(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!isValidAvatarUrl(trimmedAvatar)) {
      nextErrors.avatar = 'Enter a valid http(s) image URL or leave blank.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    updateUser({
      name: trimmedName,
      email: trimmedEmail,
      avatar: trimmedAvatar,
    });
    setIsEditing(false);
    setToast({ message: 'Faculty profile updated successfully.', type: 'success' });
  };

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">Faculty Profile</h1>
          <p className="faculty-page-subtitle">
            View your institutional account details and update supported contact fields.
          </p>
        </div>

        {!isEditing && (
          <button type="button" className="faculty-btn faculty-btn-primary" onClick={startEditing}>
            <Edit3 size={16} /> Edit Profile
          </button>
        )}
      </div>

      {/* Hero Summary Card */}
      <section className="faculty-card">
        <div className="faculty-profile-hero">
          <div className="faculty-profile-identity">
            <FacultyAvatar name={user?.name} avatar={user?.avatar} size="lg" />
            <div>
              <h2 className="faculty-profile-name">{user?.name || 'Faculty Member'}</h2>
              <div className="faculty-profile-badges">
                <Badge variant="purple">{user?.role || 'faculty'}</Badge>
                <Badge variant="info">{user?.id || 'FAC001'}</Badge>
                <Badge variant="default">{user?.department || 'Computer Science'}</Badge>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Account Information */}
      <section className="faculty-card">
        <div className="faculty-card-header">
          <h2 className="faculty-card-title">
            <User size={18} color="#D71920" /> Account Details
          </h2>
          <Badge variant="default">ID & Role Locked</Badge>
        </div>

        <div className="faculty-grid-3">
          <div className="faculty-info-box">
            <div className="faculty-info-label">
              <User size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              Faculty Name
            </div>
            <div className="faculty-info-value">{user?.name || '—'}</div>
          </div>

          <div className="faculty-info-box">
            <div className="faculty-info-label">
              <IdCard size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              Faculty ID
            </div>
            <div className="faculty-info-value">{user?.id || '—'}</div>
          </div>

          <div className="faculty-info-box">
            <div className="faculty-info-label">
              <Mail size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              Email Address
            </div>
            <div className="faculty-info-value">{user?.email || '—'}</div>
          </div>

          <div className="faculty-info-box">
            <div className="faculty-info-label">
              <Building2 size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              Department
            </div>
            <div className="faculty-info-value">{user?.department || 'Computer Science'}</div>
          </div>

          <div className="faculty-info-box">
            <div className="faculty-info-label">
              <Shield size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              Role
            </div>
            <div className="faculty-info-value" style={{ textTransform: 'capitalize' }}>
              {user?.role || 'faculty'}
            </div>
          </div>
        </div>
      </section>

      {/* Controlled Edit Form */}
      {isEditing && (
        <section className="faculty-card" aria-label="Edit faculty profile">
          <div className="faculty-card-header">
            <h2 className="faculty-card-title">
              <Edit3 size={18} color="#D71920" /> Edit Supported Profile Fields
            </h2>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="faculty-profile-form-grid">
              <div className="faculty-form-field">
                <label className="faculty-form-label" htmlFor="faculty-profile-name">
                  Faculty Name *
                </label>
                <input
                  id="faculty-profile-name"
                  name="name"
                  type="text"
                  className="faculty-input"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter full name"
                />
                {errors.name && <span className="faculty-form-error">{errors.name}</span>}
              </div>

              <div className="faculty-form-field">
                <label className="faculty-form-label" htmlFor="faculty-profile-email">
                  Contact Email *
                </label>
                <input
                  id="faculty-profile-email"
                  name="email"
                  type="email"
                  className="faculty-input"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="name@universityverse.edu"
                />
                {errors.email && <span className="faculty-form-error">{errors.email}</span>}
              </div>

              <div className="faculty-form-field faculty-form-field-full">
                <label className="faculty-form-label" htmlFor="faculty-profile-avatar">
                  Avatar Image URL (Optional)
                </label>
                <input
                  id="faculty-profile-avatar"
                  name="avatar"
                  type="url"
                  className="faculty-input"
                  value={formData.avatar}
                  onChange={handleChange}
                  placeholder="https://example.com/avatar.png"
                />
                {errors.avatar ? (
                  <span className="faculty-form-error">{errors.avatar}</span>
                ) : (
                  <span className="faculty-form-hint">
                    Leave blank to display your initials avatar.
                  </span>
                )}
              </div>

              <div className="faculty-form-field">
                <label className="faculty-form-label" htmlFor="faculty-profile-id-readonly">
                  Faculty ID (Read-only)
                </label>
                <input
                  id="faculty-profile-id-readonly"
                  type="text"
                  className="faculty-input"
                  value={user?.id || ''}
                  disabled
                  readOnly
                />
              </div>

              <div className="faculty-form-field">
                <label className="faculty-form-label" htmlFor="faculty-profile-role-readonly">
                  Role & Department (Read-only)
                </label>
                <input
                  id="faculty-profile-role-readonly"
                  type="text"
                  className="faculty-input"
                  value={`${user?.role || 'faculty'} • ${user?.department || 'Computer Science'}`}
                  disabled
                  readOnly
                />
              </div>
            </div>

            <div className="faculty-alert faculty-alert-info" style={{ marginTop: 16 }}>
              <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Faculty ID, Department, and Role are managed by university administration. Demo
                sign-in continues to validate the fixed demo credentials even if contact email is
                updated.
              </span>
            </div>

            <div className="faculty-form-actions">
              <button
                type="button"
                className="faculty-btn faculty-btn-secondary"
                onClick={cancelEditing}
              >
                <X size={15} /> Cancel
              </button>
              <button type="submit" className="faculty-btn faculty-btn-primary">
                <Save size={15} /> Save Changes
              </button>
            </div>
          </form>
        </section>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

