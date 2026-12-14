import React, { useState, useEffect, useMemo } from 'react';
import { ExternalLink, Search, User, Calendar, FileText, AlertCircle } from 'lucide-react';
import { useUniversityData } from '../../context/UniversityDataContext';
import './NotesHub.css';

const FACULTY_NAME_MAP = {
  FAC001: 'Dr. Priya Nair',
};

// Safely reads notes from the shared data API, returning an empty array when unavailable or on error.
function getSafeNotes(api) {
  if (!api || api.error || typeof api.getNotes !== 'function') {
    return [];
  }

  try {
    const records = api.getNotes();
    return Array.isArray(records) ? records : [];
  } catch {
    return [];
  }
}

// Resolves a faculty ID to a readable faculty name, falling back to the ID or "Faculty".
function getFacultyName(facultyId) {
  if (!facultyId) {
    return 'Faculty';
  }
  return FACULTY_NAME_MAP[facultyId] || facultyId;
}

// Extracts the YYYY-MM-DD date portion (first 10 characters) from a note timestamp.
function formatNoteDate(createdAt) {
  if (!createdAt || typeof createdAt !== 'string') {
    return '—';
  }
  return createdAt.slice(0, 10);
}

// Checks whether a note link uses an http or https URL.
function isHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

// Renders the read-only Student Notes Hub page backed by the shared UniversityDataContext.
export default function NotesHub() {
  const api = useUniversityData();
  const [searchTerm, setSearchTerm] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');

  const notes = useMemo(() => getSafeNotes(api), [api]);

  const subjectsList = useMemo(() => {
    return Array.from(new Set(notes.map((n) => n.subjectId).filter(Boolean)));
  }, [notes]);

  // Resets the subject filter if the selected subject is no longer present in the loaded notes.
  useEffect(() => {
    if (subjectFilter !== 'all' && !subjectsList.includes(subjectFilter)) {
      setSubjectFilter('all');
    }
  }, [subjectFilter, subjectsList]);

  const filteredNotes = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return notes.filter((n) => {
      const subjectId = n.subjectId || '';
      const title = n.title || '';
      const description = n.description || '';
      const facultyName = getFacultyName(n.facultyId);

      const matchesSubject =
        subjectFilter === 'all' ||
        subjectId.toLowerCase() === subjectFilter.toLowerCase();

      const matchesSearch =
        !query ||
        title.toLowerCase().includes(query) ||
        description.toLowerCase().includes(query) ||
        subjectId.toLowerCase().includes(query) ||
        facultyName.toLowerCase().includes(query);

      return matchesSubject && matchesSearch;
    });
  }, [notes, subjectFilter, searchTerm]);

  const hasError = Boolean(api && api.error);

  return (
    <div className="notes-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#f8fafc', marginBottom: '4px' }}>Notes Hub</h2>
          <p style={{ color: '#94a3b8', fontSize: '14px', margin: 0 }}>Shared lecture notes, slides, and downloadable study resources</p>
        </div>
      </div>

      {hasError && (
        <div className="notes-error-banner" role="alert">
          <AlertCircle size={16} />
          <span>{api.error}</span>
        </div>
      )}

      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input
            type="text"
            placeholder="Search notes by title, description, subject or faculty..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '10px 16px 10px 36px', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.1)', background: 'rgba(255, 255, 255, 0.05)', color: '#f8fafc', fontSize: '14px', outline: 'none' }}
          />
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)', color: '#f8fafc', fontSize: '14px', cursor: 'pointer', fontWeight: '700', outline: 'none' }}
        >
          <option value="all">All Subjects</option>
          {subjectsList.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="notes-grid">
        {notes.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '50px 20px', background: '#0B1220', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', color: '#94a3b8' }}>
            <FileText size={40} style={{ opacity: 0.4, marginBottom: '12px' }} />
            <h3>No notes have been published for your class yet</h3>
          </div>
        ) : filteredNotes.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '50px 20px', background: '#0B1220', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.08)', color: '#94a3b8' }}>
            <FileText size={40} style={{ opacity: 0.4, marginBottom: '12px' }} />
            <h3>No notes match your search</h3>
          </div>
        ) : (
          filteredNotes.map((note) => {
            const hasValidUrl = isHttpUrl(note.contentUrl);
            const facultyName = getFacultyName(note.facultyId);
            const dateText = formatNoteDate(note.createdAt);

            return (
              <div key={note.id} className="note-card">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span className="subject-badge">{note.subjectId || 'General'}</span>
                    </div>
                  </div>

                  <h3 className="note-title">{note.title}</h3>
                  <p className="note-desc">{note.description || 'Lecture notes & study reference material.'}</p>
                </div>

                <div>
                  <div className="note-meta">
                    <span><User size={13} /> {facultyName}</span>
                    <span><Calendar size={13} /> {dateText}</span>
                  </div>

                  {hasValidUrl ? (
                    <a
                      href={note.contentUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="download-btn"
                    >
                      <ExternalLink size={14} /> Open / Download
                    </a>
                  ) : (
                    <button type="button" disabled className="download-btn download-btn-disabled">
                      Link unavailable
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
