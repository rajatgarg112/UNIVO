import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  GraduationCap,
  Mail,
  Phone,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useUniversityData } from '../../../context/UniversityDataContext';
import Badge from '../../../components/ui/Badge/Badge';
import Modal from '../../../components/ui/Modal/Modal';
import { formatClassLabel, getInitials } from './facultyUtils';
import './FacultyShared.css';
import './FacultyStudents.css';

export default function FacultyStudents() {
  const api = useUniversityData();
  const [searchParams, setSearchParams] = useSearchParams();
  const hasError = Boolean(api.error);

  const classes = useMemo(() => (hasError ? [] : api.getFacultyClasses()), [api, hasError]);

  const selectedClass = searchParams.get('classId') || 'all';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);

  const activeClassFilter =
    selectedClass !== 'all' && classes.includes(selectedClass) ? selectedClass : 'all';

  const classScopedStudents = useMemo(() => {
    if (hasError) return [];
    if (activeClassFilter === 'all') {
      return api.getStudents();
    }
    return api.getClassStudents(activeClassFilter);
  }, [api, hasError, activeClassFilter]);

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return classScopedStudents;
    return classScopedStudents.filter(
      (student) =>
        String(student.name || '').toLowerCase().includes(query) ||
        String(student.rollNo || '').toLowerCase().includes(query),
    );
  }, [classScopedStudents, searchQuery]);

  const handleClassChange = (value) => {
    const nextValue = value || 'all';
    if (nextValue === selectedClass) return;
    const nextParams = new URLSearchParams(searchParams);
    if (nextValue === 'all') {
      nextParams.delete('classId');
    } else {
      nextParams.set('classId', nextValue);
    }
    setSearchParams(nextParams);
  };

  const clearFilters = () => {
    setSearchQuery('');
    handleClassChange('all');
  };

  const selectedStudentAttendanceCount = useMemo(() => {
    if (hasError || !selectedStudent) return 0;
    return api.getStudentAttendance(selectedStudent.id).length;
  }, [api, hasError, selectedStudent]);

  return (
    <div className="faculty-page">
      <div className="faculty-page-header">
        <div>
          <h1 className="faculty-page-title">Students</h1>
          <p className="faculty-page-subtitle">
            Browse students in your assigned classes, filter by section, and inspect student
            records.
          </p>
        </div>
        <div className="faculty-header-meta">
          <GraduationCap size={15} />
          <span>
            {filteredStudents.length} {filteredStudents.length === 1 ? 'Student' : 'Students'}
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

      {/* Search & Class Filter Toolbar */}
      <section className="faculty-card">
        <div className="faculty-toolbar">
          <div className="faculty-search-box">
            <Search size={16} className="faculty-search-icon" />
            <label htmlFor="faculty-student-search" className="sr-only">
              Search students by name or roll number
            </label>
            <input
              id="faculty-student-search"
              type="text"
              className="faculty-input faculty-input-with-icon"
              placeholder="Search by student name or roll number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="faculty-filter-control">
            <label htmlFor="faculty-class-filter" className="sr-only">
              Filter by class and section
            </label>
            <select
              id="faculty-class-filter"
              className="faculty-select"
              value={activeClassFilter}
              onChange={(e) => handleClassChange(e.target.value)}
            >
              <option value="all">All Assigned Classes ({classes.length})</option>
              {classes.map((classId) => (
                <option key={classId} value={classId}>
                  {formatClassLabel(classId)}
                </option>
              ))}
            </select>
          </div>

          {(searchQuery.trim() || activeClassFilter !== 'all') && (
            <button
              type="button"
              className="faculty-btn faculty-btn-secondary faculty-btn-sm"
              onClick={clearFilters}
            >
              <RotateCcw size={14} /> Reset
            </button>
          )}
        </div>
      </section>

      {/* Student Table / Empty State */}
      <section className="faculty-card">
        {!hasError && filteredStudents.length === 0 ? (
          <div className="faculty-state-box">
            <GraduationCap size={36} className="faculty-state-icon" />
            <div className="faculty-state-title">No matching students found</div>
            <p className="faculty-state-desc">
              {classScopedStudents.length === 0
                ? 'No student records exist for your assigned scope.'
                : 'No students matched your current name, roll number, or class filter.'}
            </p>
            {(searchQuery.trim() || activeClassFilter !== 'all') && (
              <button
                type="button"
                className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                onClick={clearFilters}
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="faculty-table-wrap">
            <table className="faculty-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Roll No</th>
                  <th>Class & Section</th>
                  <th>CGPA</th>
                  <th>Hostel Room</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <div className="faculty-student-cell">
                        <div className="faculty-student-avatar">{getInitials(student.name)}</div>
                        <div>
                          <div className="faculty-student-name">{student.name}</div>
                          <div className="faculty-student-email">{student.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge variant="default">{student.rollNo}</Badge>
                    </td>
                    <td>
                      {student.department} • Sem {student.semester} (Sec {student.section})
                    </td>
                    <td>{student.cgpa ?? '—'}</td>
                    <td>{student.hostelRoom || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="faculty-btn faculty-btn-secondary faculty-btn-sm"
                        onClick={() => setSelectedStudent(student)}
                      >
                        <Eye size={14} /> Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Student Details Modal */}
      <Modal
        isOpen={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title="Student Details"
        size="lg"
      >
        {selectedStudent && (
          <div className="faculty-modal-body">
            <div className="faculty-modal-hero">
              <div className="faculty-avatar">{getInitials(selectedStudent.name)}</div>
              <div>
                <h3 className="faculty-modal-name">{selectedStudent.name}</h3>
                <div className="faculty-modal-sub">
                  {selectedStudent.id} • Roll No: {selectedStudent.rollNo}
                </div>
              </div>
            </div>

            <div className="faculty-modal-grid">
              <div className="faculty-modal-box">
                <div className="faculty-modal-label">Department</div>
                <div className="faculty-modal-value">{selectedStudent.department}</div>
              </div>
              <div className="faculty-modal-box">
                <div className="faculty-modal-label">Semester & Section</div>
                <div className="faculty-modal-value">
                  Semester {selectedStudent.semester} • Section {selectedStudent.section}
                </div>
              </div>
              <div className="faculty-modal-box">
                <div className="faculty-modal-label">
                  <Mail size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  Email
                </div>
                <div className="faculty-modal-value">{selectedStudent.email || '—'}</div>
              </div>
              <div className="faculty-modal-box">
                <div className="faculty-modal-label">
                  <Phone size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  Phone
                </div>
                <div className="faculty-modal-value">{selectedStudent.phone || '—'}</div>
              </div>
              <div className="faculty-modal-box">
                <div className="faculty-modal-label">CGPA</div>
                <div className="faculty-modal-value">{selectedStudent.cgpa ?? '—'}</div>
              </div>
              <div className="faculty-modal-box">
                <div className="faculty-modal-label">Academic Credits</div>
                <div className="faculty-modal-value">
                  {selectedStudent.completedCredits ?? 0} / {selectedStudent.totalCredits ?? 0}
                </div>
              </div>
              <div className="faculty-modal-box">
                <div className="faculty-modal-label">Hostel Room</div>
                <div className="faculty-modal-value">{selectedStudent.hostelRoom || '—'}</div>
              </div>
              <div className="faculty-modal-box">
                <div className="faculty-modal-label">Shared Attendance Entries</div>
                <div className="faculty-modal-value">{selectedStudentAttendanceCount}</div>
              </div>
            </div>

            {Array.isArray(selectedStudent.skills) && selectedStudent.skills.length > 0 && (
              <div className="faculty-modal-box">
                <div className="faculty-modal-label" style={{ marginBottom: 8 }}>
                  Skills
                </div>
                <div className="faculty-skill-chips">
                  {selectedStudent.skills.map((skill) => (
                    <Badge key={skill} variant="info">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

