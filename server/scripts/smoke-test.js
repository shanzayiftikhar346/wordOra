// Tests the whole WordOra backend against the REAL running server and database.
//
//   1. Start the server:   npm run dev        (in one Terminal tab)
//   2. Run this test:      npm run test:api   (in another tab, inside the server folder)
//
// It creates two temporary users (smoke_...@example.com), tests everything,
// and deletes the temporary users and their data at the end.
import 'dotenv/config';
import crypto from 'crypto';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Document from '../src/models/Document.js';
import DocumentVersion from '../src/models/DocumentVersion.js';
import Settings from '../src/models/Settings.js';
import { hashToken } from '../src/utils/token.js';
import { FORMATTED_HTML, HARMFUL_HTML, keptChecks, removedChecks } from './sampleDocument.js';

const BASE = process.env.API_URL || 'http://localhost:5001';
const STAMP = Date.now();
const EMAIL_A = `smoke_${STAMP}_a@example.com`;
const EMAIL_B = `smoke_${STAMP}_b@example.com`;
const PASSWORD = 'Password123';
const NEW_PASSWORD = 'NewPassword456';
const RESET_PASSWORD = 'ResetPassword789';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- a tiny browser: it keeps the login cookie between requests ----------
class Client {
  constructor() {
    this.cookies = new Map();
  }

  async call(method, path, body) {
    const headers = {};
    const cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    if (cookie) headers.Cookie = cookie;

    const options = { method, headers };
    if (method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body ?? {});
    }

    const res = await fetch(`${BASE}/api${path}`, options);

    for (const line of res.headers.getSetCookie()) {
      const pair = line.split(';')[0];
      const at = pair.indexOf('=');
      const name = pair.slice(0, at).trim();
      const value = pair.slice(at + 1).trim();
      if (value === '') this.cookies.delete(name);
      else this.cookies.set(name, value);
    }

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, data: data || {} };
  }

  get = (path) => this.call('GET', path);
  post = (path, body) => this.call('POST', path, body);
  put = (path, body) => this.call('PUT', path, body);
  patch = (path, body) => this.call('PATCH', path, body);
  del = (path, body) => this.call('DELETE', path, body);
}

// ---------- results ----------
let passed = 0;
const failures = [];

function section(title) {
  console.log(`\n=== ${title}`);
}

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL  ${name}${detail ? `   (${detail})` : ''}`);
  }
}

const status = (r, want) => check(`${r.label} -> ${want}`, r.status === want, `got ${r.status}: ${r.data.message || ''}`);

// calls and remembers a label for status()
async function run(label, promise) {
  const r = await promise;
  r.label = label;
  return r;
}

const titles = (r) => (r.data.documents || []).map((d) => d.title);

// ---------- the tests ----------
async function tests() {
  const A = new Client();
  const B = new Client();
  const nobody = new Client();
  let r;

  section('Server');
  r = await nobody.get('/health');
  check('server answers', r.status === 200);
  check('database connected', r.data.database === 'connected');

  // ------------------------------------------------------------------ accounts
  section('Accounts');
  r = await run('register A', A.post('/auth/register', { fullName: 'Smoke Alpha', email: EMAIL_A, password: PASSWORD }));
  status(r, 201);
  const userA = r.data.user || {};
  check('response has no password data', !/password/i.test(JSON.stringify(r.data)));
  check('a username was made', typeof userA.username === 'string' && userA.username.length >= 3);

  r = await run('register B', B.post('/auth/register', { fullName: 'Smoke Beta', email: EMAIL_B, password: PASSWORD }));
  status(r, 201);
  const userB = r.data.user || {};

  r = await run('register the same email again', nobody.post('/auth/register', { fullName: 'Smoke Alpha', email: EMAIL_A, password: PASSWORD }));
  status(r, 409);
  r = await run('register with a short password', nobody.post('/auth/register', { fullName: 'Smoke Gamma', email: `smoke_${STAMP}_c@example.com`, password: '123' }));
  status(r, 400);
  r = await run('login with a wrong password', nobody.post('/auth/login', { email: EMAIL_A, password: 'WrongPass1' }));
  status(r, 401);
  r = await run('/auth/me with the cookie', A.get('/auth/me'));
  status(r, 200);
  check('/auth/me returns A', r.data.user && r.data.user.email === EMAIL_A);
  r = await run('/auth/me without a cookie', nobody.get('/auth/me'));
  status(r, 401);
  r = await run('documents without login', nobody.get('/documents'));
  status(r, 401);

  // ----------------------------------------------------- welcome document, settings
  section('Welcome document and settings');
  r = await run('list documents (new account)', A.get('/documents'));
  status(r, 200);
  check('new account has the Welcome document', titles(r).includes('Welcome to WordOra'));
  check('counts.all is 1', r.data.counts && r.data.counts.all === 1);
  check('the list does not include document content', (r.data.documents || []).every((d) => d.content === undefined));

  r = await run('get settings', A.get('/settings'));
  status(r, 200);
  const defaults = r.data.settings || {};
  check('default settings are correct',
    defaults.autoSave === true && defaults.defaultSort === 'modified' && defaults.editorFont === '' &&
    defaults.editorFontSize === '' && defaults.showTips === true && defaults.printPaper === 'A4' &&
    defaults.printOrientation === 'portrait', JSON.stringify(defaults));

  r = await run('update settings', A.patch('/settings', {
    autoSave: false, editorFont: 'georgia', editorFontSize: '14pt',
    printPaper: 'Legal', printOrientation: 'landscape', showTips: false,
  }));
  status(r, 200);
  r = await run('settings are saved', A.get('/settings'));
  const saved = r.data.settings || {};
  check('settings changed and persisted',
    saved.autoSave === false && saved.editorFont === 'georgia' && saved.editorFontSize === '14pt' &&
    saved.printPaper === 'Legal' && saved.printOrientation === 'landscape' && saved.showTips === false);
  r = await run('invalid sort is rejected', A.patch('/settings', { defaultSort: 'random' }));
  status(r, 400);
  r = await run('invalid font is rejected', A.patch('/settings', { editorFont: 'comic' }));
  status(r, 400);
  r = await run('B settings are separate', B.get('/settings'));
  check('B still has the defaults', r.data.settings && r.data.settings.printPaper === 'A4' && r.data.settings.autoSave === true);

  // -------------------------------------------------------- create, read, save
  section('Documents: create, rename, save');
  r = await run('create a document', A.post('/documents', { title: 'Banana', type: 'Notes', content: '<p>one</p>' }));
  status(r, 201);
  const docId = r.data.document && r.data.document.id;
  check('document has an id and the right type', Boolean(docId) && r.data.document.type === 'Notes');

  r = await run('get the document', A.get(`/documents/${docId}`));
  status(r, 200);
  check('content is returned', r.data.document && r.data.document.content === '<p>one</p>');

  r = await run('rename', A.patch(`/documents/${docId}/title`, { title: '  Banana   Split ' }));
  status(r, 200);
  check('title is cleaned', r.data.document && r.data.document.title === 'Banana Split');
  r = await run('empty title falls back to Untitled', A.patch(`/documents/${docId}/title`, { title: '   ' }));
  check('empty title gives "Untitled document"', r.data.document && r.data.document.title === 'Untitled document');
  await A.patch(`/documents/${docId}/title`, { title: 'Banana Split' });

  r = await run('manual save 1', A.put(`/documents/${docId}/content`, { content: '<p>version two</p>' }));
  status(r, 200);
  r = await run('versions after save 1', A.get(`/documents/${docId}/versions`));
  check('1 version', (r.data.versions || []).length === 1, `got ${(r.data.versions || []).length}`);

  r = await run('autosave', A.put(`/documents/${docId}/content`, { content: '<p>version three</p>', autosave: true }));
  status(r, 200);
  r = await run('versions after autosave', A.get(`/documents/${docId}/versions`));
  check('autosave did not add a version', (r.data.versions || []).length === 1, `got ${(r.data.versions || []).length}`);

  r = await run('manual save 2', A.put(`/documents/${docId}/content`, { content: '<p>version four</p>', title: 'Banana Split' }));
  status(r, 200);
  r = await run('versions after save 2', A.get(`/documents/${docId}/versions`));
  const versions = r.data.versions || [];
  check('2 versions, newest first', versions.length === 2, `got ${versions.length}`);
  check('version list has no content', versions.every((v) => v.content === undefined));

  r = await run('get an older version', A.get(`/documents/${docId}/versions/${versions[1] && versions[1].id}`));
  status(r, 200);
  check('older version has its content', r.data.version && r.data.version.content === '<p>version two</p>');
  r = await run('restore the older version', A.post(`/documents/${docId}/versions/${versions[1] && versions[1].id}/restore`));
  status(r, 200);
  check('document has the restored content', r.data.document && r.data.document.content === '<p>version two</p>');

  r = await run('opened', A.patch(`/documents/${docId}/opened`));
  status(r, 200);

  r = await run('page setup', A.patch(`/documents/${docId}/page`, { paper: 'Letter', orientation: 'landscape' }));
  status(r, 200);
  r = await run('page setup (merge)', A.patch(`/documents/${docId}/page`, { scale: 125 }));
  check('page setup is merged', r.data.page && r.data.page.paper === 'Letter' && r.data.page.scale === 125);
  r = await run('invalid page scale', A.patch(`/documents/${docId}/page`, { scale: 77 }));
  status(r, 400);
  r = await run('get document with page setup', A.get(`/documents/${docId}`));
  check('page setup is stored', r.data.document && r.data.document.page && r.data.document.page.orientation === 'landscape');

  // ----------------------------------------------------------- star, copy, search
  section('Documents: star, duplicate, search, sort');
  r = await run('star (switch)', A.patch(`/documents/${docId}/star`, {}));
  check('starred is true', r.data.starred === true);
  r = await run('star (switch back)', A.patch(`/documents/${docId}/star`, {}));
  check('starred is false', r.data.starred === false);
  r = await run('star (set)', A.patch(`/documents/${docId}/star`, { starred: true }));
  check('starred is true again', r.data.starred === true);
  r = await run('starred view', A.get('/documents?view=starred'));
  check('starred view lists it', titles(r).includes('Banana Split'));

  r = await run('duplicate', A.post(`/documents/${docId}/duplicate`, {}));
  status(r, 201);
  check('copy has a new id and "- Copy" title', r.data.document && r.data.document.id !== docId && r.data.document.title === 'Banana Split - Copy');
  check('copy is not starred', r.data.document && r.data.document.starred === false);
  const copyId = r.data.document && r.data.document.id;
  r = await run('duplicate with a custom title and content', A.post(`/documents/${docId}/duplicate`, { title: 'My Own Copy', content: '<p>custom</p>' }));
  const customId = r.data.document && r.data.document.id;
  r = await run('read the custom copy', A.get(`/documents/${customId}`));
  check('custom copy has the custom content and keeps the page setup',
    r.data.document && r.data.document.content === '<p>custom</p>' && r.data.document.page && r.data.document.page.paper === 'Letter');

  await sleep(20);
  r = await run('create Apple', A.post('/documents', { title: 'Apple', content: '<p>a</p>' }));
  const appleId = r.data.document.id;
  await sleep(20);
  r = await run('create Cherry', A.post('/documents', { title: 'Cherry', content: '<p>c</p>' }));
  const cherryId = r.data.document.id;
  await sleep(20);
  await A.patch(`/documents/${appleId}/opened`);

  r = await run('search "banana" (any case)', A.get('/documents?search=BANANA'));
  status(r, 200);
  check('search finds only matching titles', titles(r).length >= 1 && titles(r).every((t) => /banana/i.test(t)));
  r = await run('search with special characters', A.get('/documents?search=' + encodeURIComponent('(.*[')));
  status(r, 200);

  r = await run('sort A-Z', A.get('/documents?sort=nameAsc'));
  let t = titles(r);
  check('A-Z: Apple, Banana Split, Cherry in order', t.indexOf('Apple') < t.indexOf('Banana Split') && t.indexOf('Banana Split') < t.indexOf('Cherry'), t.join(' | '));
  r = await run('sort Z-A', A.get('/documents?sort=nameDesc'));
  t = titles(r);
  check('Z-A: Cherry, Banana Split, Apple in order', t.indexOf('Cherry') < t.indexOf('Banana Split') && t.indexOf('Banana Split') < t.indexOf('Apple'), t.join(' | '));
  r = await run('sort by date created', A.get('/documents?sort=created'));
  t = titles(r);
  check('newest created first (Cherry before Apple)', t.indexOf('Cherry') < t.indexOf('Apple'));
  r = await run('recent view', A.get('/documents?view=recent'));
  check('recent view: last opened (Apple) first', titles(r)[0] === 'Apple', titles(r).join(' | '));
  r = await run('invalid sort name falls back safely', A.get('/documents?sort=constructor'));
  status(r, 200);

  r = await run('default sort from settings', A.patch('/settings', { defaultSort: 'nameDesc' }));
  r = await run('list without a sort', A.get('/documents'));
  check('uses the saved default sort (nameDesc)', r.data.sort === 'nameDesc');
  t = titles(r);
  check('and the order matches', t.indexOf('Cherry') < t.indexOf('Apple'));
  await A.patch('/settings', { defaultSort: 'modified' });

  // ------------------------------------------------------------- trash and delete
  section('Documents: trash, restore, delete');
  r = await run('delete forever a document that is not in the trash', A.del(`/documents/${cherryId}`));
  status(r, 409);
  r = await run('move to trash', A.patch(`/documents/${cherryId}/trash`));
  status(r, 200);
  r = await run('trash view', A.get('/documents?view=trash'));
  check('trash view lists Cherry', titles(r).includes('Cherry'));
  check('counts.trash is 1', r.data.counts && r.data.counts.trash === 1);
  r = await run('all view', A.get('/documents'));
  check('all view no longer lists Cherry', !titles(r).includes('Cherry'));
  r = await run('save content into a trashed document', A.put(`/documents/${cherryId}/content`, { content: '<p>no</p>' }));
  status(r, 409);
  r = await run('restore', A.patch(`/documents/${cherryId}/restore`));
  status(r, 200);
  r = await run('all view after restore', A.get('/documents'));
  check('Cherry is back', titles(r).includes('Cherry'));
  await A.patch(`/documents/${cherryId}/trash`);
  r = await run('delete forever', A.del(`/documents/${cherryId}`));
  status(r, 200);
  r = await run('get a deleted document', A.get(`/documents/${cherryId}`));
  status(r, 404);
  await A.patch(`/documents/${appleId}/trash`);
  r = await run('empty trash', A.del('/documents/trash'));
  status(r, 200);
  check('empty trash removed 1 document', r.data.deleted === 1, `deleted ${r.data.deleted}`);
  r = await run('get a document from the emptied trash', A.get(`/documents/${appleId}`));
  status(r, 404);

  // ---------------------------------------------------------------- isolation
  section('Each user sees only their own documents');
  r = await run("B reads A's document", B.get(`/documents/${docId}`));
  status(r, 404);
  r = await run("B renames A's document", B.patch(`/documents/${docId}/title`, { title: 'Hacked' }));
  status(r, 404);
  r = await run("B saves into A's document", B.put(`/documents/${docId}/content`, { content: '<p>hacked</p>' }));
  status(r, 404);
  r = await run("B trashes A's document", B.patch(`/documents/${docId}/trash`));
  status(r, 404);
  r = await run("B deletes A's document", B.del(`/documents/${docId}`));
  status(r, 404);
  r = await run("B duplicates A's document", B.post(`/documents/${docId}/duplicate`, {}));
  status(r, 404);
  r = await run("B reads A's versions", B.get(`/documents/${docId}/versions`));
  status(r, 404);
  r = await run("B shares A's document", B.post(`/documents/${docId}/share`, {}));
  status(r, 404);
  r = await run("B's list", B.get('/documents'));
  check("B's list has only the Welcome document", titles(r).length === 1 && titles(r)[0] === 'Welcome to WordOra', titles(r).join(' | '));
  r = await run("A's document is unchanged", A.get(`/documents/${docId}`));
  check("A's title and content are untouched", r.data.document && r.data.document.title === 'Banana Split' && r.data.document.content === '<p>version two</p>');

  // ------------------------------------------------------------------ cleaner
  section('HTML cleaner through the API');
  r = await run('save a formatted document', A.put(`/documents/${docId}/content`, { content: FORMATTED_HTML }));
  status(r, 200);
  r = await run('read it back', A.get(`/documents/${docId}`));
  const formatted = (r.data.document && r.data.document.content) || '';
  for (const [name, ok] of keptChecks(formatted)) check(`kept: ${name}`, ok);

  r = await run('save harmful HTML', A.put(`/documents/${docId}/content`, { content: HARMFUL_HTML }));
  status(r, 200);
  r = await run('read it back', A.get(`/documents/${docId}`));
  const harmful = (r.data.document && r.data.document.content) || '';
  for (const [name, ok] of removedChecks(harmful)) check(`removed: ${name}`, ok);

  // ------------------------------------------------------------ edit conflicts
  section('Edit conflicts (same document in two tabs)');
  r = await run('read the document', A.get(`/documents/${docId}`));
  const baseDate = r.data.document.modifiedAt;
  r = await run('save with the right base date', A.put(`/documents/${docId}/content`, { content: '<p>first</p>', baseModifiedAt: baseDate }));
  status(r, 200);
  check('modifiedAt moved on after the save', r.data.document.modifiedAt !== baseDate);
  r = await run('save with an old base date (the other tab)', A.put(`/documents/${docId}/content`, { content: '<p>stale</p>', baseModifiedAt: baseDate }));
  status(r, 409);
  check('answer has code "conflict"', r.data.code === 'conflict');
  r = await run('the stale save changed nothing', A.get(`/documents/${docId}`));
  check('content is still the first save', r.data.document.content === '<p>first</p>');
  r = await run('keep my version (force)', A.put(`/documents/${docId}/content`, { content: '<p>forced</p>', baseModifiedAt: baseDate, force: true }));
  status(r, 200);
  r = await run('save without a base date', A.put(`/documents/${docId}/content`, { content: '<p>no base</p>' }));
  status(r, 200);

  // ---------------------------------------------------------- profile, password
  section('Profile and password');
  r = await run('update full name', A.patch('/auth/profile', { fullName: 'Smoke Alpha Updated' }));
  status(r, 200);
  check('full name changed', r.data.user && r.data.user.fullName === 'Smoke Alpha Updated');
  r = await run("take B's username", A.patch('/auth/profile', { username: userB.username }));
  status(r, 409);
  const newUsername = `sm${STAMP}`;
  r = await run('change username', A.patch('/auth/profile', { username: newUsername }));
  status(r, 200);
  check('username changed', r.data.user && r.data.user.username === newUsername);
  r = await run('empty profile update', A.patch('/auth/profile', {}));
  status(r, 400);

  const A2 = new Client(); // a second device
  r = await run('A logs in on a second device', A2.post('/auth/login', { email: EMAIL_A, password: PASSWORD, remember: true }));
  status(r, 200);
  await sleep(1100); // logins are timed in whole seconds

  r = await run('change password: wrong current password', A.patch('/auth/password', { currentPassword: 'WrongPass1', newPassword: NEW_PASSWORD }));
  status(r, 400);
  r = await run('change password: same as current', A.patch('/auth/password', { currentPassword: PASSWORD, newPassword: PASSWORD }));
  status(r, 400);
  r = await run('change password: too short', A.patch('/auth/password', { currentPassword: PASSWORD, newPassword: '123' }));
  status(r, 400);
  r = await run('change password', A.patch('/auth/password', { currentPassword: PASSWORD, newPassword: NEW_PASSWORD }));
  status(r, 200);
  r = await run('this device stays signed in', A.get('/auth/me'));
  status(r, 200);
  r = await run('the second device is signed out', A2.get('/auth/me'));
  status(r, 401);
  r = await run('old password no longer works', nobody.post('/auth/login', { email: EMAIL_A, password: PASSWORD }));
  status(r, 401);
  r = await run('new password works', nobody.post('/auth/login', { email: EMAIL_A, password: NEW_PASSWORD }));
  status(r, 200);

  // ------------------------------------------------------ forgot / reset password
  section('Forgot and reset password');
  r = await run('forgot password (existing email)', nobody.post('/auth/forgot-password', { email: EMAIL_A }));
  status(r, 200);
  const messageKnown = r.data.message;
  r = await run('forgot password (unknown email)', nobody.post('/auth/forgot-password', { email: `nobody_${STAMP}@example.com` }));
  status(r, 200);
  check('the answer is the same for both (no account leak)', r.data.message === messageKnown);
  console.log('  NOTE  Look at the server window: the reset link for the first request should be printed there.');

  // The real link is only printed in the server window, so we make a token the same way the server does
  let token = crypto.randomBytes(32).toString('hex');
  await User.updateOne({ email: EMAIL_A }, { $set: { resetTokenHash: hashToken(token), resetTokenExpires: new Date(Date.now() + 60000) } });
  r = await run('reset with a weak password', nobody.post(`/auth/reset-password/${token}`, { password: '123' }));
  status(r, 400);
  r = await run('reset with a wrong token', nobody.post(`/auth/reset-password/${'0'.repeat(64)}`, { password: RESET_PASSWORD }));
  status(r, 400);
  await sleep(1100); // logins are timed in whole seconds
  r = await run('reset with the right token', nobody.post(`/auth/reset-password/${token}`, { password: RESET_PASSWORD }));
  status(r, 200);
  r = await run('the same link a second time', nobody.post(`/auth/reset-password/${token}`, { password: 'AnotherPass123' }));
  status(r, 400);
  r = await run('the device signed in before is signed out', A.get('/auth/me'));
  status(r, 401);
  r = await run('login with the old password', nobody.post('/auth/login', { email: EMAIL_A, password: NEW_PASSWORD }));
  status(r, 401);
  r = await run('login with the reset password', A.post('/auth/login', { email: EMAIL_A, password: RESET_PASSWORD }));
  status(r, 200);

  token = crypto.randomBytes(32).toString('hex');
  await User.updateOne({ email: EMAIL_A }, { $set: { resetTokenHash: hashToken(token), resetTokenExpires: new Date(Date.now() - 1000) } });
  r = await run('an expired link', nobody.post(`/auth/reset-password/${token}`, { password: 'AnotherPass123' }));
  status(r, 400);

  // ------------------------------------------------- import, export, delete all
  section('Import, download all, delete all');
  r = await run('import 2 documents', A.post('/documents/import', { documents: [
    { title: 'Old Doc', type: 'Resume', content: '<p>old</p>', starred: true, createdAt: '2020-01-15T10:00:00.000Z', modifiedAt: '2020-02-01T10:00:00.000Z', openedAt: '2020-02-02T10:00:00.000Z', page: { paper: 'A5', scale: 90 } },
    { title: 'Old Trashed', trashed: true, content: '<p>t</p>' },
  ] }));
  status(r, 201);
  check('2 imported, same order as sent', r.data.imported === 2 && r.data.documents[0].title === 'Old Doc' && r.data.documents[1].title === 'Old Trashed');
  check('old dates and flags are kept', r.data.documents[0].createdAt.startsWith('2020-01-15') && r.data.documents[0].starred === true && r.data.documents[1].trashed === true);
  check('imported list has no content', r.data.documents.every((d) => d.content === undefined));
  r = await run('trash view after import', A.get('/documents?view=trash'));
  check('imported trashed document is in the trash', titles(r).includes('Old Trashed'));
  r = await run('import with a script inside', A.post('/documents/import', { documents: [{ title: 'Bad', content: HARMFUL_HTML }] }));
  const badId = r.data.documents && r.data.documents[0] && r.data.documents[0].id;
  r = await run('read it back', A.get(`/documents/${badId}`));
  check('imported content is cleaned', r.data.document && !/<script|onerror|javascript:/i.test(r.data.document.content));
  r = await run('import nothing', A.post('/documents/import', { documents: [] }));
  status(r, 400);

  r = await run('download all documents', A.get('/documents/export/all'));
  status(r, 200);
  check('export has app name, user and documents', r.data.app === 'WordOra' && r.data.user && r.data.user.email === EMAIL_A && Array.isArray(r.data.documents));
  check('export includes content', r.data.documents.some((d) => d.title === 'Old Doc' && d.content === '<p>old</p>'));
  check('export has no share tokens', !JSON.stringify(r.data).includes('shareToken'));

  r = await run('delete all without confirm', A.del('/documents/all', {}));
  status(r, 400);
  r = await run('delete all with confirm: false', A.del('/documents/all', { confirm: false }));
  status(r, 400);

  // ------------------------------------------------------------------- sharing
  section('Read-only share links');
  r = await run('create a document to share', A.post('/documents', { title: 'Shared Doc', content: '<p>public text</p>' }));
  const sharedId = r.data.document.id;
  r = await run('create a share link', A.post(`/documents/${sharedId}/share`, {}));
  status(r, 200);
  const shareToken = r.data.shareToken;
  check('link has a token and a url', Boolean(shareToken) && /\/shared\//.test(r.data.url || ''));
  r = await run('create it again', A.post(`/documents/${sharedId}/share`, {}));
  check('the same link is returned', r.data.shareToken === shareToken);

  r = await run('open the link without logging in', nobody.get(`/shared/${shareToken}`));
  status(r, 200);
  check('public page shows title and content', r.data.document && r.data.document.title === 'Shared Doc' && r.data.document.content === '<p>public text</p>');
  check('public page shows no email or id', !JSON.stringify(r.data).includes(EMAIL_A) && !JSON.stringify(r.data).includes(sharedId));

  r = await run('make a new link', A.post(`/documents/${sharedId}/share`, { regenerate: true }));
  const newToken = r.data.shareToken;
  check('the new link is different', Boolean(newToken) && newToken !== shareToken);
  r = await run('the old link', nobody.get(`/shared/${shareToken}`));
  status(r, 404);
  r = await run('the new link', nobody.get(`/shared/${newToken}`));
  status(r, 200);
  r = await run('get the shared document as owner', A.get(`/documents/${sharedId}`));
  check('owner sees shared = true and the link token', r.data.document.shared === true && r.data.document.shareToken === newToken);
  r = await run('list shows shared = true without the token', A.get('/documents?search=Shared'));
  check('list has shared flag but no token', r.data.documents[0].shared === true && r.data.documents[0].shareToken === undefined);

  await A.patch(`/documents/${sharedId}/trash`);
  r = await run('a trashed document through its link', nobody.get(`/shared/${newToken}`));
  status(r, 404);
  r = await run('share a trashed document', A.post(`/documents/${sharedId}/share`, {}));
  status(r, 409);
  await A.patch(`/documents/${sharedId}/restore`);
  r = await run('turn the link off', A.del(`/documents/${sharedId}/share`));
  status(r, 200);
  r = await run('the link after turning it off', nobody.get(`/shared/${newToken}`));
  status(r, 404);
  r = await run('a made-up link', nobody.get(`/shared/${'a'.repeat(32)}`));
  status(r, 404);

  // --------------------------------------------------------- delete all, then log out
  section('Delete all, then log out');
  r = await run('delete all documents', A.del('/documents/all', { confirm: true }));
  status(r, 200);
  check('some documents were deleted', r.data.deleted >= 1, `deleted ${r.data.deleted}`);
  r = await run('list after delete all', A.get('/documents'));
  check('nothing is left', (r.data.documents || []).length === 0 && r.data.counts.all === 0 && r.data.counts.trash === 0);
  r = await run('B still has the Welcome document', B.get('/documents'));
  check("B's documents were not touched", titles(r).includes('Welcome to WordOra'));

  r = await run('log out', A.post('/auth/logout', {}));
  status(r, 200);
  r = await run('documents after logout', A.get('/documents'));
  status(r, 401);

  // ------------------------------------------------------------ delete account
  section('Delete account');
  r = await run('delete account: wrong password', B.del('/auth/account', { password: 'WrongPass1' }));
  status(r, 400);
  r = await run('delete account: no password', B.del('/auth/account', {}));
  status(r, 400);
  r = await run('delete account', B.del('/auth/account', { password: PASSWORD }));
  status(r, 200);
  r = await run('signed out after deleting', B.get('/auth/me'));
  status(r, 401);
  r = await run('login after deleting', nobody.post('/auth/login', { email: EMAIL_B, password: PASSWORD }));
  status(r, 401);
  check('user is gone from the database', (await User.exists({ _id: userB.id })) === null);
  check('their documents are gone', (await Document.countDocuments({ owner: userB.id })) === 0);
  check('their settings are gone', (await Settings.countDocuments({ user: userB.id })) === 0);
}

// ---------- start, finish, clean up ----------
async function main() {
  if (!process.env.MONGODB_URI) {
    console.log('MONGODB_URI is missing. Run this inside the server folder.');
    process.exit(1);
  }

  try {
    const health = await fetch(`${BASE}/api/health`);
    if (!health.ok) throw new Error('bad answer');
  } catch {
    console.log(`The server is not running at ${BASE}.`);
    console.log('Start it first:  cd ~/Desktop/WordOra/server && npm run dev');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  try {
    await tests();
  } catch (error) {
    failures.push(`The test crashed: ${error.message}`);
    console.log(`\n  CRASH  ${error.stack}`);
  } finally {
    const users = await User.find({ email: new RegExp(`^smoke_${STAMP}_`) }).select('_id');
    const ids = users.map((u) => u._id);
    await Promise.all([
      Document.deleteMany({ owner: { $in: ids } }),
      DocumentVersion.deleteMany({ owner: { $in: ids } }),
      Settings.deleteMany({ user: { $in: ids } }),
      User.deleteMany({ _id: { $in: ids } }),
    ]);
    await mongoose.disconnect();
  }

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    console.log('\nFailed checks:');
    failures.forEach((name) => console.log(`  - ${name}`));
    process.exit(1);
  }
  console.log('Everything works. The temporary test users were deleted.');
}

main();
