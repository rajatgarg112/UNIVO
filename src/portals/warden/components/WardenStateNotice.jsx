import React from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';

const ICONS = {
  error: AlertCircle,
  empty: Inbox,
  loading: Loader2,
};

/**
 * Displays loading, error, or empty states consistently across Warden pages.
 */
export default function WardenStateNotice({
  variant = 'empty',
  title,
  description,
  action = null,
}) {
  const Icon = ICONS[variant] || Inbox;

  return (
    <div
      className={`warden-state-notice variant-${variant}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <span className="warden-state-icon" aria-hidden="true">
        <Icon size={20} className={variant === 'loading' ? 'warden-spin' : undefined} />
      </span>
      <div>
        <h3 className="warden-state-title">{title}</h3>
        {description && <p className="warden-state-desc">{description}</p>}
        {action && <div className="warden-state-actions">{action}</div>}
      </div>
    </div>
  );
}

