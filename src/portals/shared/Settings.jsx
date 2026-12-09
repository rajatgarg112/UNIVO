import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import '../../components/forms/FormInput/FormInput.css';

export default function Settings() {
  const { appearanceMode, setMode } = useTheme();
  return <section className="page-header">
    <h1 className="page-title">Settings</h1>
    <p className="page-subtitle">Choose your UNIVO appearance.</p>
    <fieldset>
      <legend>Appearance</legend>
      {['dark', 'light', 'system'].map((mode) => <label key={mode} className="form-label">
        <input type="radio" name="appearance" value={mode} checked={appearanceMode === mode} onChange={() => setMode(mode)} />
        {mode.charAt(0).toUpperCase() + mode.slice(1)}
      </label>)}
    </fieldset>
  </section>;
}
