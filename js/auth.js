/* ═══════════════════════════════════════════════════════════════
   auth.js — Storage, Authentication & User Management
   ResumeTailor AI

   NOTE: Uses djb2 hash (not crypto.subtle) so it works when the
   HTML file is opened directly from disk (file:// protocol).
═══════════════════════════════════════════════════════════════ */

'use strict';

/* ── Storage Keys ── */
var SK = {
  users:   'rt_users_v3',
  session: 'rt_session_v3',
  hist:    function (uid) { return 'rt_hist_' + uid; },
  gkey:    function (uid) { return 'rt_gkey_' + uid; }
};

/* ── LocalStorage helpers ── */
function lsGet(k) {
  try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; }
}
function lsSet(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { }
}
function lsDel(k) {
  try { localStorage.removeItem(k); } catch (e) { }
}

/* ── Password hash (djb2 — works on file://) ── */
function hashPass(pass) {
  var str = pass + '__rt_salt_v3__' + pass.split('').reverse().join('');
  var h1 = 5381, h2 = 52711;
  for (var i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i);
    h1 = ((h1 << 5) + h1) ^ c;
    h2 = ((h2 << 5) + h2) ^ (c * 31);
    h1 = h1 >>> 0;
    h2 = h2 >>> 0;
  }
  for (var p = 0; p < 8; p++) {
    h1 = (((h1 << 5) + h1) ^ h2) >>> 0;
    h2 = (((h2 << 5) + h2) ^ h1) >>> 0;
  }
  return h1.toString(36) + h2.toString(36) + (h1 ^ h2).toString(36);
}

/* ── Session ── */
function getSession()      { return lsGet(SK.session) || null; }
function setSession(uid)   { lsSet(SK.session, uid); }
function clearSession()    { lsDel(SK.session); }

function getUsers()        { return lsGet(SK.users) || {}; }
function saveUsers(u)      { lsSet(SK.users, u); }

function currentUser() {
  var uid = getSession();
  if (!uid) return null;
  return getUsers()[uid] || null;
}

/* ── Sign Up ── */
function authSignUp(name, email, pass) {
  var users  = getUsers();
  var exists = Object.values(users).find(function (u) {
    return u.email.toLowerCase() === email.toLowerCase();
  });
  if (exists)          return { error: 'Email already registered.' };
  if (pass.length < 8) return { error: 'Password must be at least 8 characters.' };

  var uid = 'u' + Date.now() + Math.random().toString(36).slice(2, 7);
  users[uid] = {
    uid:   uid,
    name:  name,
    email: email,
    ph:    hashPass(pass),
    at:    new Date().toISOString()
  };
  saveUsers(users);
  setSession(uid);
  return { user: users[uid] };
}

/* ── Sign In ── */
function authSignIn(email, pass) {
  var users = getUsers();
  var user  = Object.values(users).find(function (u) {
    return u.email.toLowerCase() === email.toLowerCase();
  });
  if (!user)                      return { error: 'No account found with this email.' };
  if (hashPass(pass) !== user.ph) return { error: 'Incorrect password.' };
  setSession(user.uid);
  return { user: user };
}

/* ── Sign Out ── */
function authSignOut() {
  clearSession();
  syncUI();
  go('landing');
  toast('Signed out.', 'ok');
}

/* ── Per-user History ── */
function getHist() {
  var uid = getSession();
  if (!uid) return [];
  return lsGet(SK.hist(uid)) || [];
}
function pushHist(entry) {
  var uid = getSession();
  if (!uid) return;
  var a = getHist();
  a.unshift(Object.assign({}, entry, { id: Date.now(), at: new Date().toISOString() }));
  lsSet(SK.hist(uid), a.slice(0, 50));
}
function dropHist(id) {
  var uid = getSession();
  if (!uid) return;
  lsSet(SK.hist(uid), getHist().filter(function (x) { return x.id !== id; }));
}

/* ── Per-user Groq Key ── */
function getGroqKey() {
  var uid = getSession();
  if (!uid) return '';
  return lsGet(SK.gkey(uid)) || '';
}
function setGroqKey(k) {
  var uid = getSession();
  if (!uid) return;
  if (k) lsSet(SK.gkey(uid), k);
  else   lsDel(SK.gkey(uid));
}

/* ── Helper: avatar initials ── */
function initials(name) {
  return name.split(' ').map(function (w) { return w[0]; }).join('').toUpperCase().slice(0, 2);
}
