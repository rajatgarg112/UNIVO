import React, { useState } from 'react';
import { getInitials } from './facultyDateUtils';

/**
 * Faculty avatar with automatic initials fallback when the image URL is missing or fails to load.
 */
export default function FacultyAvatar({ name, avatar, size = 'md' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(avatar && avatar !== failedSrc);
  const className = size === 'lg' ? 'faculty-avatar faculty-avatar-lg' : 'faculty-avatar';

  return (
    <div className={className}>
      {showImage ? (
        <img
          src={avatar}
          alt={name || 'Faculty avatar'}
          onError={() => setFailedSrc(avatar)}
        />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}

