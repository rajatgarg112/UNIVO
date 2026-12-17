// Run with the production preview on the same origin as tests/browser/mobile.cjs.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const students = require('../../src/data/students.json');

async function checkAttendance() {
  const origin = new URL(process.env.UNIVO_TEST_ORIGIN || 'http://127.0.0.1:42852').origin;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    await page.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.fulfill({ body: '' }));
    const button = name => page.getByRole('button', { name, exact: true });
    const login = async role => {
      await button('Demo ' + role).click();
      await button('Sign In as ' + role).click();
      await page.waitForURL(origin + '/' + role.toLowerCase() + '/dashboard');
      await page.locator('main h1').first().waitFor();
    };
    const logout = async () => {
      await page.getByTitle('Logout').click();
      await page.waitForURL(origin + '/login');
    };
    const checkStudent = async (total, subject) => {
      await login('Student');
      await page.goto(origin + '/student/attendance');
      await page.reload();
      const overall = await page.locator('.summary-card-val.attended-color').innerText();
      assert.equal(overall.replace(/\s/g, ''), total);
      const card = page.locator('.subject-attendance-card').filter({ hasText: 'CS301' });
      assert.deepEqual((await card.locator('.sac-stat-val').allInnerTexts()).slice(0, 2), subject);
      console.log('Student CS301', subject.join('/'), 'overall', total);
      await logout();
    };
    const checkRoster = async (status, previous) => {
      await button('Update Attendance').waitFor();
      await page.reload();
      await button('Update Attendance').waitFor();
      const rows = await page.evaluate(() => JSON.parse(localStorage.uv_shared_v2).data.attendance);
      const roster = students.filter(s => s.department === 'Computer Science' && s.semester === 6 && s.section === 'A');
      assert.equal(roster.length, 12);
      assert.deepEqual(rows.map(r => r.studentId).sort(), roster.map(s => s.id).sort());
      assert.ok(rows.every(r => r.classId === 'Computer Science:6:A' && r.subjectId === 'CS301'));
      const aryan = rows.find(r => r.studentId === 'STU001');
      assert.equal(aryan.status, status);
      assert.deepEqual((aryan.history || []).map(h => h.status), previous);
    };

    await page.goto(origin + '/login');
    await checkStudent('122/143', ['36', '40']);
    await login('Faculty');
    await page.goto(origin + '/faculty/timetable');
    await button('Week View').click();
    await page.getByText('CS301L · Timetable only').waitFor();
    await page.goto(origin + '/faculty/attendance');
    await page.locator('#att-class-select').selectOption('Computer Science:6:A');
    await page.locator('#att-subject-select').selectOption('CS301');
    await button('Mark All Present').click();
    const aryan = page.getByRole('group', { name: 'Attendance for Aryan Sharma' });
    await aryan.getByText('Absent').click();
    await button('Save Attendance').click();
    await checkRoster('absent', []);
    await logout();
    await checkStudent('122/144', ['36', '41']);

    for (const [action, history, rate, total, subject] of [
      ['Excused', ['absent'], '100%', '122/143', ['36', '40']],
      ['Present', ['absent', 'excused'], '100%', '123/144', ['37', '41']],
    ]) {
      await login('Faculty');
      await page.goto(origin + '/faculty/attendance');
      await page.getByRole('checkbox', { name: /Enable correction mode/ }).check();
      await page.locator('#att-correction-reason').fill('Verified roll call for Aryan');
      await aryan.getByText(action).click();
      await button('Update Attendance').click();
      await checkRoster(action.toLowerCase(), history);
      await page.goto(origin + '/faculty/dashboard');
      assert.equal(await page.locator('.faculty-attendance-rate-val').innerText(), rate);
      await logout();
      await checkStudent(total, subject);
    }
  } finally {
    await browser.close();
  }
}

checkAttendance().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
