import initialAttendanceData from '../../data/attendance.json';

const DEFAULT_BASELINE_SUBJECTS = initialAttendanceData.subjects || [];

// Safely fetches daily attendance records for a student, returning [] if unavailable or on error.
export function getSafeStudentAttendance(api, userId) {
  if (!api || api.error || !userId || typeof api.getStudentAttendance !== 'function') {
    return [];
  }

  try {
    const records = api.getStudentAttendance(userId);
    return Array.isArray(records) ? records : [];
  } catch {
    return [];
  }
}

// Calculates attendance percentage rounded to the requested decimals, or null when total is 0.
export function calculateAttendancePercentage(attended, total, decimals = 0) {
  if (!total || total <= 0) {
    return null;
  }

  const ratio = (attended / total) * 100;
  if (decimals === 0) {
    return Math.round(ratio);
  }
  return Number(ratio.toFixed(decimals));
}

// Maps an attendance percentage to a status key, or null when there are no conducted classes.
export function getAttendanceStatus(percentage) {
  if (percentage === null || percentage === undefined) {
    return null;
  }
  if (percentage >= 75) {
    return 'safe';
  }
  if (percentage >= 65) {
    return 'warning';
  }
  return 'danger';
}

// Merges one baseline subject with its matching live daily records (matched by subject code).
export function calculateSubjectAttendance(subject, dailyRecords = []) {
  const safeRecords = Array.isArray(dailyRecords) ? dailyRecords : [];
  const baseAttended = Number(subject?.attended ?? subject?.attendedClasses ?? 0);
  const baseTotal = Number(subject?.total ?? subject?.totalClasses ?? 0);

  let liveAttended = 0;
  let liveConducted = 0;
  let liveRecordCount = 0;

  for (const record of safeRecords) {
    if (!record || record.subjectId !== subject?.code) {
      continue;
    }

    liveRecordCount += 1;
    if (record.status === 'present' || record.status === 'late') {
      liveAttended += 1;
      liveConducted += 1;
    } else if (record.status === 'absent') {
      liveConducted += 1;
    }
    // Excused records count as neither attended nor conducted.
  }

  const attended = baseAttended + liveAttended;
  const total = baseTotal + liveConducted;
  const missed = Math.max(0, total - attended);
  const percentage = calculateAttendancePercentage(attended, total, 0);
  const exactPercentage = calculateAttendancePercentage(attended, total, 1);
  const status = getAttendanceStatus(percentage);
  const needed75 = percentage !== null && percentage < 75
    ? Math.max(0, Math.ceil((0.75 * total - attended) / 0.25))
    : 0;
  const canMiss = status === 'safe'
    ? Math.max(0, Math.floor((attended - 0.75 * total) / 0.75))
    : 0;

  return {
    ...subject,
    attended,
    total,
    missed,
    liveRecordCount,
    percentage,
    exactPercentage,
    status,
    needed75,
    canMiss
  };
}

// Computes per-subject attendance stats by merging baseline subjects with live daily records.
export function getSubjectAttendanceStats(dailyRecords = [], baselineSubjects = DEFAULT_BASELINE_SUBJECTS) {
  const subjectsList = Array.isArray(baselineSubjects) ? baselineSubjects : [];
  return subjectsList.map((subject) => calculateSubjectAttendance(subject, dailyRecords));
}

// Computes overall attendance totals, percentages, and warning counts across all subjects.
export function getOverallAttendanceStats(subjectStats = []) {
  const list = Array.isArray(subjectStats) ? subjectStats : [];

  let attended = 0;
  let total = 0;
  let liveRecordCount = 0;
  let warningCount = 0;

  for (const subject of list) {
    attended += subject.attended || 0;
    total += subject.total || 0;
    liveRecordCount += subject.liveRecordCount || 0;
    if (subject.exactPercentage !== null && subject.exactPercentage < 75) {
      warningCount += 1;
    }
  }

  const missed = Math.max(0, total - attended);
  const percentage = calculateAttendancePercentage(attended, total, 0);
  const exactPercentage = calculateAttendancePercentage(attended, total, 1);
  const status = getAttendanceStatus(percentage);
  const needed75 = percentage !== null && percentage < 75
    ? Math.max(0, Math.ceil((0.75 * total - attended) / 0.25))
    : 0;

  return {
    attended,
    total,
    missed,
    subjectsTracked: list.length,
    liveRecordCount,
    percentage,
    exactPercentage,
    status,
    needed75,
    warningCount
  };
}
