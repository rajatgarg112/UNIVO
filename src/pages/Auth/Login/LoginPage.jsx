import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, AlertCircle, CheckCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import './LoginPage.css';

import { DEMO_CREDENTIALS } from '../../../config/demoAccounts';
import { SUPPORTED_ROLES, isSupportedRole, getDashboardRoute } from '../../../config/roles';

export default function LoginPage() {
  const [role, setRole] = useState(() => {
    try {
      const stored = localStorage.getItem('uv_selected_role');
      return isSupportedRole(stored) ? stored : 'student';
    } catch { return 'student'; }
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleRoleSelect = (selectedRole) => {
    setRole(selectedRole);
    try { localStorage.setItem('uv_selected_role', selectedRole); } catch { /* Keep this selection in memory. */ }
    setErrorMsg('');
    setSuccessMsg('');
  };

  const validateEmail = (val) => {
    return String(val)
      .toLowerCase()
      .match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!email.trim()) {
      setErrorMsg('Email address is required.');
      return;
    }

    if (!validateEmail(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setErrorMsg('Password is required.');
      return;
    }

    const result = login({ role, email, password });
    if (!result.ok) {
      setErrorMsg(result.error + ' Use a Demo button below to auto-fill valid credentials.');
      return;
    }
    navigate(getDashboardRoute(result.user.role), { replace: true });
  };

  const handleDemoAutoFill = (demoRole) => {
    handleRoleSelect(demoRole);
    const creds = DEMO_CREDENTIALS[demoRole];
    if (creds) {
      setEmail(creds.email);
      setPassword(creds.pass);
      setErrorMsg('');
      setSuccessMsg(`Auto-filled ${demoRole} credentials.`);
      setTimeout(() => setSuccessMsg(''), 2500);
    }
  };

  return (
    <div className="login-card">
      <div className="login-card-header">
        <h2>Welcome Back</h2>
        <p>Sign in to access your UNIVO portal</p>
      </div>

      {/* Role Selection Tabs */}
      <div className="login-role-tabs">
        {SUPPORTED_ROLES.map((r) => (
          <button
            key={r}
            type="button"
            className={`role-tab ${role === r ? 'active' : ''}`}
            onClick={() => handleRoleSelect(r)}
          >
            {r.charAt(0).toUpperCase() + r.slice(1)}
          </button>
        ))}
      </div>

      {/* Validation / Alert Banner */}
      {errorMsg && (
        <div className="login-alert error">
          <AlertCircle size={16} /> {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="login-alert success">
          <CheckCircle size={16} /> {successMsg}
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleLoginSubmit}>
        <div className="form-group-field">
          <label>Email Address</label>
          <div className="input-icon-wrapper">
            <Mail size={18} className="field-icon" />
            <input
              type="email"
              placeholder="your.email@universityverse.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="login-input"
            />
          </div>
        </div>

        <div className="form-group-field">
          <label>Password</label>
          <div className="input-icon-wrapper">
            <Lock size={18} className="field-icon" />
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="login-input"
            />
            <button
              type="button"
              className="toggle-pass-btn"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <button type="submit" className="login-btn">
          Sign In as {role.charAt(0).toUpperCase() + role.slice(1)}
        </button>
      </form>

      {/* Frontend demonstration only; credentials are intentionally public. */}
      <div className="demo-section-wrap">
        <p className="demo-section-label">Quick Demo Auto-Fill Access:</p>
        <div className="demo-grid">
          <button type="button" className={`demo-btn ${role === 'student' ? 'active' : ''}`} onClick={() => handleDemoAutoFill('student')}>
            Demo Student
          </button>
          <button type="button" className={`demo-btn ${role === 'faculty' ? 'active' : ''}`} onClick={() => handleDemoAutoFill('faculty')}>
            Demo Faculty
          </button>
          <button type="button" className={`demo-btn ${role === 'warden' ? 'active' : ''}`} onClick={() => handleDemoAutoFill('warden')}>
            Demo Warden
          </button>
        </div>
      </div>
    </div>
  );
}
