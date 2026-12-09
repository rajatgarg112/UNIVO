// Public demonstration credentials. Never use this client-side model for production security.
export const DEMO_CREDENTIALS = Object.freeze({
  student: { email: 'aryan@universityverse.edu', pass: 'student123' },
  faculty: { email: 'priya@universityverse.edu', pass: 'faculty123' },
  warden: { email: 'warden@universityverse.edu', pass: 'warden123' },
});
export const DEMO_USERS = {
  student: { id: 'STU001', name: 'Aryan Sharma', email: DEMO_CREDENTIALS.student.email,
    role: 'student', avatar: '', department: 'Computer Science', semester: '6th', rollNo: 'CS2021001', isLoggedIn: true },
  faculty: { id: 'FAC001', name: 'Dr. Priya Nair', email: DEMO_CREDENTIALS.faculty.email,
    role: 'faculty', avatar: '', department: 'Computer Science', isLoggedIn: true },
  warden: { id: 'WAR001', name: 'Dr. Rajesh Verma', email: DEMO_CREDENTIALS.warden.email,
    role: 'warden', avatar: '', isLoggedIn: true },
};
