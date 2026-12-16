import { useMemo, useState } from 'react';
import { useUniversityData } from '../../context/UniversityDataContext';
import { reviewDemoUpgrade } from '../../services/workflowMigration';

const labels = {
  attendance: 'Attendance', assignments: 'Assignments', notes: 'Notes',
  announcements: 'Announcements', rooms: 'Room transfers', gatePasses: 'Gate passes',
  complaints: 'Complaints',
};
const names = keys => keys.map(key => labels[key]).join(', ');

export default function DemoSetup() {
  const api = useUniversityData();
  const [error, setError] = useState('');
  const review = useMemo(() => {
    if (api.error) return { invalid: true };
    try { return reviewDemoUpgrade(window.localStorage); }
    catch { return { invalid: true }; }
  }, [api]);

  if (!review) return null;
  if (review.invalid) return (
    <aside className="demo-setup">
      Demo setup paused. Saved data or settings could not be verified. Keep this browser’s data
      and ask the team to check the migration report and backups before retrying.
    </aside>
  );

  function activate() {
    try {
      review.activate();
      setError('');
    } catch (failure) {
      setError(failure.name === 'QuotaExceededError'
        ? 'There is not enough space for a backup. Free device space and retry without clearing site data.'
        : 'Setup stopped because the data changed or a write could not be verified. Close other tabs and review again.');
    } finally {
      api.refresh();
    }
  }

  return (
    <aside className="demo-setup" aria-label="Demo setup">
      <strong>Some workflows are inactive in this browser.</strong>
      {review.ready.length > 0 && <>
        <p>Ready to enable after verification — {names(review.ready)}.</p>
        <p>Close other UNIVO tabs first. Each change saves a backup and keeps existing records.</p>
        <button type="button" onClick={activate}>Enable verified workflows</button>
      </>}
      {review.disabled.length > 0 && <p>Left disabled by existing settings — {names(review.disabled)}.</p>}
      {review.blocked.map(({ key, reason }) => <p key={key}>{labels[key]} — {reason}</p>)}
      {review.blocked.length > 0 && <p>Keep the original data. Ask the team to review the migration report,
        verify the affected records and reload after recovery.</p>}
      {error && <p role="alert">{error}</p>}
    </aside>
  );
}
