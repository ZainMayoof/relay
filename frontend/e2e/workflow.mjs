// Real browser -> HTTPS -> Express -> disposable MongoDB replica set. No Atlas access.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:https';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium, expect } from '@playwright/test';
import { isolatedMongo, fixtureUser, fixtureEquipment } from '../../backend/test/helpers/mongo.js';
import { hashPassword } from '../../backend/src/auth/passwords.js';
import { createApp } from '../../backend/src/app.js';
const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const express = require('express');
const root = fileURLToPath(new URL('../../', import.meta.url));
const db = await isolatedMongo();
let browser, server;
try {
  const password = randomBytes(24).toString('base64url');
  const passwordHash = await hashPassword(password);
  const users = {};
  for (const role of ['borrower', 'staff', 'admin']) {
    users[role] = await fixtureUser(db.db, role);
    await db.db.collection('users').updateOne({ _id: users[role]._id }, { $set: { name: 'Demo ' + role, emailNormalized: role + '@example.test', passwordHash } });
  }
  for (const name of ['Arduino Uno R3', 'HC-SR04 Ultrasonic Sensor', 'Raspberry Pi Pico', 'Arduino Mega 2560', 'Raspberry Pi 4']) {
    const { type } = await fixtureEquipment(db.db, 2);
    await db.db.collection('equipmentTypes').updateOne({ _id: type._id }, { $set: { name, category: name.startsWith('HC-') ? 'Sensors' : 'Development boards' } });
  }
  const site = express();
  let api;
  site.use((req, res, next) => req.path.startsWith('/api/') || req.path === '/health' ? api(req, res) : next());
  site.use(express.static(root + 'frontend/dist'));
  site.get('/{*path}', (req, res) => res.sendFile(root + 'frontend/dist/index.html'));
  server = createServer({ key: await readFile(root + 'backend/deploy/certs/localhost-key.pem'), cert: await readFile(root + 'backend/deploy/certs/localhost.pem') }, site);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'https://127.0.0.1:' + server.address().port;
  api = createApp(db, { origin });
  browser = await chromium.launch({ channel: process.env.RELAY_BROWSER || 'msedge' });
  // A test certificate is used; this does not claim OS certificate trust verification.
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const shots = root + 'docs/screenshots/';
  await mkdir(shots, { recursive: true });
  const shot = async name => { await page.screenshot({ path: shots + name + '.png', fullPage: true }); };
  const login = async role => {
    await page.goto(origin + '/login');
    await page.getByLabel('Email', { exact: true }).fill(role + '@example.test');
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
  };
  const logout = async () => { await page.getByRole('button', { name: 'Sign out', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible(); };
  await page.goto(origin + '/login');
  await shot('01-sign-in');
  await login('borrower');
  const cookie = (await context.cookies()).find(c => c.name === '__Host-relay');
  assert(cookie?.secure && cookie.httpOnly && cookie.sameSite === 'Strict');
  assert.equal(await page.evaluate(() => document.cookie.includes('__Host-relay')), false);
  await page.getByRole('link', { name: 'Equipment', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Arduino Uno R3', exact: true })).toBeVisible();
  await expect(page.locator('img').first()).toHaveJSProperty('naturalWidth', 600);
  for (const image of await page.locator('img').all()) { await image.scrollIntoViewIfNeeded(); await expect(image).toHaveJSProperty('complete', true); assert(await image.evaluate(el => el.naturalWidth > 0)); }
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('.equipment-photo figcaption')).toHaveCount(0);
  await shot('02-catalog');
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await shot('03-mobile-catalog');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('link', { name: 'Equipment', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Request equipment', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Choose borrowing dates', exact: true }).click();
  const day = new Date().toISOString().slice(0, 10);
  await expect(page.getByLabel('Select Arduino Uno R3', { exact: true })).toHaveCount(0);
  await page.getByLabel('Pickup date', { exact: true }).fill(day);
  await page.getByLabel('Return date', { exact: true }).fill(day);
  await page.getByRole('button', { name: 'Show equipment', exact: true }).click();
  await expect(page.getByText('2 available', { exact: true })).toHaveCount(5);
  await expect(page.getByLabel('Select Arduino Uno R3', { exact: true })).not.toBeChecked();
  await page.getByLabel('Select Arduino Uno R3', { exact: true }).check();
  await page.getByLabel('Select HC-SR04 Ultrasonic Sensor', { exact: true }).check();
  await page.getByRole('button', { name: 'Review request', exact: true }).click();

  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Submit request', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ready for staff review' })).toBeVisible();
  await page.getByRole('link', { name: 'View request', exact: true }).click();
  await expect(page.locator('.status')).toHaveText('pending');
  await shot('04-borrower-request');
  const request = await db.db.collection('borrowRequests').findOne({ borrowerId: users.borrower._id });
  assert.equal(request.items.length, 2);
  assert.equal(await db.db.collection('reservations').countDocuments({ requestId: request._id }), 0);
  await logout();
  await login('staff');
  await page.goto(origin + '/requests/' + request._id);
  for (const [action, confirmation, status] of [['Approve', 'Confirm approve', 'approved'], ['Check out', 'Confirm checkout', 'checked out'], ['Return', 'Confirm return', 'returned']]) {
    await page.getByRole('button', { name: action, exact: true }).click();
    if (action === 'Return') await page.getByLabel('Return notes', { exact: true }).fill('All equipment checked and returned.');
    await page.getByRole('button', { name: confirmation, exact: true }).click();
    await expect(page.locator('.status')).toHaveText(status);
    await shot('05-' + status.replaceAll(' ', '-'));
  }
  assert.equal(await db.db.collection('reservations').countDocuments({ requestId: request._id, status: 'completed' }), 2);
  assert.equal(await db.db.collection('equipmentUnits').countDocuments({ activeCheckoutRequestId: request._id }), 0);
  await page.goto(origin + '/users');
  await expect(page).toHaveURL(origin + '/staff');
  await logout();
  await login('admin');
  await page.getByRole('link', { name: 'Users', exact: true }).click();
  await page.getByRole('button', { name: 'Add user', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name', { exact: true }).fill('Demo colleague');
  await dialog.getByLabel('Email', { exact: true }).fill('colleague@example.test');
  await dialog.getByLabel('Initial password', { exact: true }).fill(password);
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Demo colleague', exact: true })).toBeVisible();
  await shot('06-user-management');
  await page.getByRole('link', { name: 'Audit log', exact: true }).click();
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await shot('07-audit-log');
  await logout();
  assert.equal((await db.db.listCollections().toArray()).length, 6);
  assert.deepEqual(errors, []);
  console.log('PASS: HTTPS browser login, secure cookies, catalog photos, mobile layout, multi-item request, approve, checkout, return, staff route guard, admin user creation, audit display and logout. Six collections preserved; no browser errors.');
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  await db.close();
}
