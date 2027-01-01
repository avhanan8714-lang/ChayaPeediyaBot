/* global document, innerWidth */
const { chromium } = require('playwright-core');
const { AxeBuilder } = require('@axe-core/playwright');
const assert = require('node:assert/strict');
const { demo } = require('./demo');
async function check() {
  const sandbox = await demo();
  let browser;
  try {
    browser = await chromium.launch({
      channel: process.env.CHAYA_BROWSER || 'msedge',
      headless: true,
    });
    const context = await browser.newContext({ viewport: { width: 1440, height: 920 } });
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.name));
    page.on('dialog', (d) => d.accept());
    const button = (name) => page.getByRole('button', { name, exact: true });
    const audit = async (name) => {
      const report = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      console.log(
        name,
        report.violations.length,
        'violations',
        report.incomplete.length,
        'manual checks',
        report.incomplete.map((v) => v.id),
      );
      for (const v of report.incomplete)
        console.log(v.id, v.nodes.map((n) => n.target).slice(0, 6));
      for (const v of report.violations)
        console.log(
          v.id,
          v.nodes.map((n) => n.target),
        );
      if (report.violations.length) errors.push(name);
    };
    const capture = async (name) => {
      if (process.argv.includes('--capture'))
        await page.screenshot({ path: 'docs/' + name + '.png', fullPage: true });
    };
    await page.goto(sandbox.url);
    await page.locator('#plot svg').waitFor();
    await page.locator('#kicker').click();
    await capture('dashboard');
    await audit('overview');
    await page.selectOption('#metric', 'minutes');
    await page.getByText('View daily data').click();
    assert.equal(await page.locator('tbody tr').count(), 14);
    await button('Modules').click();
    await page.getByLabel('Voice XP', { exact: true }).check();
    await button('Save changes').click();
    await page.getByText('Settings saved.').waitFor();
    await page.reload();
    await button('Modules').click();
    assert(await page.getByLabel('Voice XP', { exact: true }).isChecked());
    await audit('modules');
    await button('Welcome studio').click();
    await page.locator('#card').waitFor();
    await page.getByLabel('Card heading').fill('Welcome to the club');
    await page.getByLabel('Artwork').selectOption('orbit');
    await button('Save changes').click();
    await page.getByText('Settings saved.').waitFor();
    await page.locator('#card').evaluate((node) => node.decode());
    await capture('studio');
    await audit('studio');
    await button('Memberships').click();
    await button('Sync roles').click();
    await page.getByText(/Checked 84/).waitFor();
    await button('Overview').click();
    await page.setViewportSize({ width: 360, height: 780 });
    for (const title of ['Overview', 'Modules', 'Welcome studio', 'Memberships']) {
      await button(title).click();
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        title + ' overflows',
      );
      if (title === 'Overview') await capture('mobile');
    }
    await button('Disconnect').click();
    await button('Open dashboard').waitFor();
    await audit('access');
    assert.equal(await page.locator('[name=key]').inputValue(), '');
    await page.locator('[name=guild]').fill('123456789012345678');
    await page.locator('[name=key]').fill('demo');
    await button('Open dashboard').click();
    await page.locator('#plot svg').waitFor();
    const { pathToFileURL } = require('node:url');
    await page.goto(pathToFileURL('docs/index.html').href);
    await page
      .locator('img')
      .first()
      .evaluate((node) => node.decode());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await audit('documentation');
    assert.deepEqual(errors, []);
    console.log('Dashboard browser checks passed');
  } finally {
    await browser?.close();
    await sandbox.stop();
  }
}
check().catch((e) => {
  console.error(e.message.slice(0, 650));
  process.exit(1);
});
