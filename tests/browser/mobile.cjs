const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function checkLayout() {
  const origin = new URL(process.env.UNIVO_TEST_ORIGIN || 'http://127.0.0.1:42852').origin;
  const context = await chromium.launchPersistentContext('', {
    channel: 'chrome', args: ['--incognito'], headless: true, viewport: { width: 390, height: 844 },
  });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.fulfill({ body: '' }));
    const page = context.pages()[0];
    page.setDefaultTimeout(6000);
    const button = name => page.getByRole('button', { name, exact: true }).first();
    for (const [role, path, action] of [
      ['Student', 'hostel/gatepass', 'Apply Gate Pass'],
      ['Faculty', 'assignments', 'Create Assignment'],
      ['Warden', 'announcements', 'Publish Announcement'],
    ]) {
      await page.goto(origin + '/login');
      await button('Demo ' + role).click();
      await button('Sign In as ' + role).click();
      await page.waitForURL(origin + '/' + role.toLowerCase() + '/dashboard');
      await page.locator('main h1').waitFor();
      // Wait for the initial slide out before clicking beneath the drawer.
      await page.waitForFunction(() => document.querySelector('.sidebar.mobile')?.getBoundingClientRect().right <= 0);
      await page.getByTitle('Toggle sidebar').click();
      await page.locator('.sidebar.mobile-open a[href="/' + role.toLowerCase() + '/' + path + '"]').click();
      await button(action).waitFor();
      await page.locator('.sidebar.mobile-open').waitFor({ state: 'hidden' });
      const controls = await page.locator('.topbar-actions > *').all();
      assert.equal(controls.length, 3);
      for (const control of controls) {
        const box = await control.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= 390, role + ' mobile topbar action offscreen');
      }
      await page.getByTitle('Switch to Light Mode').click();
      await page.locator('body.light-theme').waitFor();
      await button(action).click();
      const modal = page.locator('.modal-content');
      await modal.waitFor();
      const colors = await modal.evaluate(el => [
        getComputedStyle(el).backgroundColor, getComputedStyle(el.querySelector('.modal-title')).color,
      ]);
      console.log(role, colors);
      if (role === 'Faculty') assert.equal(colors[1], 'rgb(248, 250, 252)');
      if (role === 'Warden') assert.equal(colors[0], 'rgb(255, 255, 255)');
      await button('Close modal').click();
      await page.getByTitle('Switch to Dark Mode').click();
      await page.getByTitle('Notifications').click();
      await page.getByText('No notifications.').waitFor();
      await page.getByTitle('Toggle sidebar').click();
      await page.locator('.sidebar.mobile-open [title="Logout"]').click();
      await page.waitForURL(origin + '/login');
    }
  } finally {
    await context.close();
  }
}

checkLayout().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
