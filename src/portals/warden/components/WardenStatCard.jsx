import React from 'react';

/**
 * Reusable KPI summary card for Warden Portal views.
 */
export default function WardenStatCard({
  title,
  value,
  description,
  icon: Icon,
  tone = 'default',
}) {
  const toneClass = tone !== 'default' ? ` tone-${tone}` : '';

  return (
    <article className={`warden-stat-card${toneClass}`}>
      <div className="warden-stat-top">
        <p className="warden-stat-label">{title}</p>
        {Icon && (
          <span className="warden-stat-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
        )}
      </div>
      <h3 className="warden-stat-value">{value}</h3>
      {description && <p className="warden-stat-desc">{description}</p>}
    </article>
  );
}

