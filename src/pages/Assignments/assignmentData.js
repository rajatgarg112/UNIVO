import initialAttendanceData from '../../data/attendance.json';

const DEFAULT_SUBJECTS = initialAttendanceData.subjects || [];

const FACULTY_NAME_MAP = {
  FAC001: 'Dr. Priya Nair',
};

// Safely reads assignments for a student, returning [] if unavailable or on error.
export function getSafeStudentAssignments(api, userId) {
  if (!api || api.error || !userId || typeof api.getStudentAssignments !== 'function') {
    return [];
  }

  try {
    const records = api.getStudentAssignments(userId);
    return Array.isArray(records) ? records : [];
  } catch {
    return [];
  }
}

// Safely reads submissions for a student, returning [] if unavailable or on error.
export function getSafeStudentSubmissions(api, userId) {
  if (!api || api.error || !userId || typeof api.getStudentSubmissions !== 'function') {
    return [];
  }

  try {
    const records = api.getStudentSubmissions(userId);
    return Array.isArray(records) ? records : [];
  } catch {
    return [];
  }
}

// Looks up a subject name by subjectId in attendance.json, falling back to subjectId.
export function getSubjectName(subjectId, subjectsList = DEFAULT_SUBJECTS) {
  if (!subjectId) {
    return '';
  }

  const list = Array.isArray(subjectsList) ? subjectsList : [];
  const match = list.find((item) => item && (item.code === subjectId || item.id === subjectId));
  return match && match.name ? match.name : subjectId;
}

// Maps FAC001 to "Dr. Priya Nair" and falls back to the facultyId for any other ID.
export function getFacultyName(facultyId) {
  if (!facultyId) {
    return '';
  }

  return FACULTY_NAME_MAP[facultyId] || facultyId;
}

// Determines the display status from the assignment and the student's submission.
export function getAssignmentDisplayStatus(assignment, submission) {
  if (submission) {
    if (submission.status === 'graded') {
      return 'graded';
    }
    if (submission.status === 'submitted') {
      return 'submitted';
    }
    return 'submitted';
  }

  if (assignment?.status === 'closed') {
    return 'closed';
  }

  const parsedDueAt = assignment?.dueAt ? Date.parse(assignment.dueAt) : NaN;
  if (Number.isFinite(parsedDueAt) && parsedDueAt < Date.now()) {
    return 'closed';
  }

  return 'pending';
}

// Merges student assignments with matching submissions into display-ready records.
export function mergeAssignmentsWithSubmissions(
  assignments = [],
  submissions = [],
  subjectsList = DEFAULT_SUBJECTS
) {
  const safeAssignments = Array.isArray(assignments) ? assignments : [];
  const safeSubmissions = Array.isArray(submissions) ? submissions : [];

  const submissionsByAssignmentId = new Map();
  for (const submission of safeSubmissions) {
    if (submission && submission.assignmentId) {
      submissionsByAssignmentId.set(submission.assignmentId, submission);
    }
  }

  return safeAssignments
    .filter(Boolean)
    .map((assignment) => {
      const submission = submissionsByAssignmentId.get(assignment.id) || null;
      const status = getAssignmentDisplayStatus(assignment, submission);
      const dueAt = typeof assignment.dueAt === 'string' ? assignment.dueAt : '';
      const dueDate = dueAt ? dueAt.slice(0, 10) : '';
      const subjectId = assignment.subjectId || '';

      const record = {
        id: assignment.id,
        title: assignment.title || '',
        description: assignment.description || '',
        subjectId,
        subject: getSubjectName(subjectId, subjectsList),
        faculty: getFacultyName(assignment.facultyId),
        dueAt,
        dueDate,
        totalMarks: assignment.maxMarks ?? 100,
        status,
        submittedDate: null,
        contentUrl: null,
        marks: null,
        feedback: '',
      };

      if (submission) {
        record.submittedDate =
          typeof submission.submittedAt === 'string' ? submission.submittedAt.slice(0, 10) : null;
        record.contentUrl = submission.contentUrl || null;
        record.marks =
          submission.grade !== null && submission.grade !== undefined ? submission.grade : null;
        record.feedback = submission.feedback || '';
      }

      return record;
    });
}

// Fetches and merges assignments and submissions for the given student.
export function getStudentAssignmentRecords(api, userId) {
  const assignments = getSafeStudentAssignments(api, userId);
  const submissions = getSafeStudentSubmissions(api, userId);
  return mergeAssignmentsWithSubmissions(assignments, submissions);
}

// Returns pending assignments sorted from earliest due date to latest.
export function getPendingAssignmentsSorted(records = []) {
  const safeRecords = Array.isArray(records) ? records : [];

  return safeRecords
    .filter((item) => item && item.status === 'pending')
    .sort((a, b) => {
      const timeA = Date.parse(a.dueAt || a.dueDate || '');
      const timeB = Date.parse(b.dueAt || b.dueDate || '');

      if (Number.isFinite(timeA) && Number.isFinite(timeB)) {
        return timeA - timeB;
      }
      if (Number.isFinite(timeA)) {
        return -1;
      }
      if (Number.isFinite(timeB)) {
        return 1;
      }
      return String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
    });
}
