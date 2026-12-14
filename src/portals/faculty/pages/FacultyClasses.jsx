import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, GraduationCap, Users } from 'lucide-react';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import { formatClassLabel, parseClassId } from './facultyUtils';
import './FacultyShared.css';
import './FacultyClasses.css';

export default function FacultyClasses() {
  const api = useUniversityData();
  const navigate = useNavigate();
  const hasError = Boolean(api.error);

  const classCards = useMemo(() => {
    if (hasError) return [];
    return api.getFacultyClasses().map((classId) => {
      const parsed = parseClassId(classId);
      const roster = api.getClassStudents(classId);
      return {
        ...parsed,
        studentCount: roster.length,
      };
    });
  }, [api, hasError]);

  const [selectedClassId, setSelectedClassId] = useState(null);

  const activeClassId =
    selectedClassId && classCards.some((c) => c.id === selectedClassId)
      ? selectedClassId
      : classCards[0]?.id || null;

  const selectedStudents = useMemo(() => {
    if (hasError || !activeClassId) return [];
    return api.getClassStudents(activeClassId);
  }, [api, hasError, activeClassId]);

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">My Classes</h1>
          <p className="faculty-page-subtitle">
            Select an assigned class section to inspect its enrolled students.
          </p>
        </div>
        <div className="faculty-header-meta">
          <Users size={15} />
          <span>
            {classCards.length} Assigned {classCards.length === 1 ? 'Class' : 'Classes'}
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

      {!hasError && classCards.length === 0 ? (
        <div className="faculty-card">
          <div className="faculty-state-box">
            <Users size={36} className="faculty-state-icon" />
            <div className="faculty-state-title">No classes assigned</div>
            <p className="faculty-state-desc">
              No classes are currently mapped to your faculty account in the shared dataset.
            </p>
          </div>
        </div>
      ) : (
        <>
          <section className="faculty-grid-2" aria-label="Assigned classes">
            {classCards.map((item) => {
              const isSelected = item.id === activeClassId;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`faculty-class-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedClassId(item.id)}
                  aria-pressed={isSelected}
                >
                  <div className="faculty-class-card-top">
                    <div>
                      <h2 className="faculty-class-title">{item.department}</h2>
                      <div className="faculty-class-sub">Class ID: {item.id}</div>
                    </div>
                    <Badge variant={isSelected ? 'purple' : 'info'}>
                      Section {item.section}
                    </Badge>
                  </div>

                  <div className="faculty-class-meta-grid">
                    <div className="faculty-info-box">
                      <div className="faculty-info-label">Department</div>
                      <div className="faculty-info-value">{item.department}</div>
                    </div>
                    <div className="faculty-info-box">
                      <div className="faculty-info-label">Semester</div>
                      <div className="faculty-info-value">Semester {item.semester}</div>
                    </div>
                    <div className="faculty-info-box">
                      <div className="faculty-info-label">Students</div>
                      <div className="faculty-info-value">{item.studentCount}</div>
                    </div>
                  </div>

                  <div className="faculty-class-footer">
                    <span>{isSelected ? 'Viewing class roster below' : 'Click to view students'}</span>
                    <ArrowRight size={15} />
                  </div>
                </button>
              );
            })}
          </section>

          {activeClassId && (
            <section className="faculty-card" aria-label="Selected class student roster">
              <div className="faculty-card-header">
                <h2 className="faculty-card-title">
                  <GraduationCap size={18} color="#D71920" />
                  Students in {formatClassLabel(activeClassId)}
                </h2>
                <button
                  type="button"
                  className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                  onClick={() =>
                    navigate(`/faculty/students?classId=${encodeURIComponent(activeClassId)}`)
                  }
                >
                  Open in Students Directory <ArrowRight size={14} />
                </button>
              </div>

              {selectedStudents.length === 0 ? (
                <div className="faculty-state-box">
                  <GraduationCap size={32} className="faculty-state-icon" />
                  <div className="faculty-state-title">No students found in this class</div>
                  <p className="faculty-state-desc">
                    There are currently no student records matching {activeClassId}.
                  </p>
                </div>
              ) : (
                <div className="faculty-table-wrap">
                  <table className="faculty-table">
                    <thead>
                      <tr>
                        <th>Roll No</th>
                        <th>Name</th>
                        <th>Email</th>
                        <th>CGPA</th>
                        <th>Hostel Room</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedStudents.map((student) => (
                        <tr key={student.id}>
                          <td>
                            <Badge variant="default">{student.rollNo}</Badge>
                          </td>
                          <td style={{ fontWeight: 600 }}>{student.name}</td>
                          <td>{student.email}</td>
                          <td>{student.cgpa ?? '—'}</td>
                          <td>{student.hostelRoom || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

