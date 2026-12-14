import React, { useMemo } from 'react';
import { AlertCircle, BookOpen, Hash, User } from 'lucide-react';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import './FacultyShared.css';

export default function FacultySubjects() {
  const api = useUniversityData();
  const hasError = Boolean(api.error);

  const subjects = useMemo(() => (hasError ? [] : api.getFacultySubjects()), [api, hasError]);

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">My Subjects</h1>
          <p className="faculty-page-subtitle">
            Subjects assigned to you from the university curriculum dataset.
          </p>
        </div>
        <div className="faculty-header-meta">
          <BookOpen size={15} />
          <span>
            {subjects.length} Assigned {subjects.length === 1 ? 'Subject' : 'Subjects'}
          </span>
        </div>
      </div>

      {hasError && (
        <div className="faculty-alert faculty-alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Shared storage unavailable:</strong> {api.error}
          </div>
        </div>
      )}

      {!hasError && subjects.length === 0 ? (
        <div className="faculty-card">
          <div className="faculty-state-box">
            <BookOpen size={36} className="faculty-state-icon" />
            <div className="faculty-state-title">No subjects assigned</div>
            <p className="faculty-state-desc">
              No subjects are currently mapped to your faculty account.
            </p>
          </div>
        </div>
      ) : (
        <section className="faculty-grid-2" aria-label="Assigned subjects">
          {subjects.map((subject) => (
            <article key={subject.id || subject.code} className="faculty-card">
              <div className="faculty-card-header">
                <h2 className="faculty-card-title">
                  <BookOpen size={18} color="#D71920" />
                  {subject.name}
                </h2>
                <Badge variant="purple">{subject.code}</Badge>
              </div>

              <div className="faculty-grid-2">
                <div className="faculty-info-box">
                  <div className="faculty-info-label">
                    <Hash size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                    Subject Code
                  </div>
                  <div className="faculty-info-value">{subject.code}</div>
                </div>

                <div className="faculty-info-box">
                  <div className="faculty-info-label">
                    <User size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                    Assigned Faculty
                  </div>
                  <div className="faculty-info-value">{subject.faculty}</div>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

