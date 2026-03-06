/* ═══════════════════════════════════════════════════════════════
   ui.js — Toast, Routing, UI Sync, Modals, Menus
   ResumeTailor AI
═══════════════════════════════════════════════════════════════ */

'use strict';

/* ── HTML Escape ── */
function esc(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ── Toast ── */
function toast(msg, type) {
  type = type || 'ok';
  var el = document.createElement('div');
  el.className   = 'toast ' + type;
  el.textContent = (type === 'ok' ? '✓ ' : type === 'err' ? '✗ ' : '⚠ ') + msg;
  document.getElementById('toast-root').appendChild(el);
  setTimeout(function () { el.remove(); }, 4000);
}

/* ── Score helpers ── */
function scoreCls(s) { return s >= 70 ? 'score-hi' : s >= 40 ? 'score-md' : 'score-lo'; }
function scoreTxt(s) {
  return s >= 70 ? '✅ Strong original match'
       : s >= 40 ? '📈 Moderate — good improvements'
       :           '⚠️ Low — rewrite helps a lot';
}

/* ── Gauge SVG ── */
function gaugeHTML(score) {
  var r    = 36;
  var circ = 2 * Math.PI * r;
  var off  = circ - (score / 100) * circ;
  var col  = score >= 70 ? '#16a34a' : score >= 40 ? '#d97706' : '#dc2626';
  return (
    '<div class="gauge-wrap">' +
    '<div style="position:relative;width:86px;height:86px">' +
    '<svg width="86" height="86" style="transform:rotate(-90deg)">' +
    '<circle cx="43" cy="43" r="' + r + '" fill="none" stroke="#D0E8D5" stroke-width="7"/>' +
    '<circle cx="43" cy="43" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="7"' +
    ' stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"' +
    ' stroke-linecap="round" style="transition:stroke-dashoffset 1.2s ease-out"/>' +
    '</svg>' +
    '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">' +
    '<span class="sy" style="font-size:20px;font-weight:700;color:' + col + '">' + score + '%</span>' +
    '</div></div>' +
    '<span class="mn" style="font-size:10px;color:var(--mu)">original match</span>' +
    '</div>'
  );
}

/* ══════════════════════════════════════════════════════════════
   ROUTING
══════════════════════════════════════════════════════════════ */
function go(name) {
  document.querySelectorAll('.page').forEach(function (p) { p.classList.remove('on'); });
  document.getElementById('page-' + name).classList.add('on');
  window.scrollTo(0, 0);
  closeAllMenus();
  if (name === 'history')   renderHistory();
  if (name === 'dashboard') syncUI();
  syncUI();
}

/* ══════════════════════════════════════════════════════════════
   UI SYNC — updates all nav / badge / welcome text
══════════════════════════════════════════════════════════════ */
function syncUI() {
  var user = currentUser();
  var key  = getGroqKey();
  var ini  = user ? initials(user.name) : '?';

  /* Landing */
  var lhb  = document.getElementById('land-hist-btn');
  var lavw = document.getElementById('land-av-wrap');
  var lav  = document.getElementById('land-av');
  var lsib = document.getElementById('land-signin-btn');
  var lkb  = document.getElementById('land-kbadge');
  if (user) {
    if (lhb)  lhb.style.display  = 'inline-flex';
    if (lavw) lavw.style.display = 'block';
    if (lav)  lav.textContent    = ini;
    if (lsib) lsib.style.display = 'none';
    if (lkb)  lkb.style.display  = key ? 'inline-flex' : 'none';
  } else {
    if (lhb)  lhb.style.display  = 'none';
    if (lavw) lavw.style.display = 'none';
    if (lsib) lsib.style.display = 'inline-flex';
    if (lkb)  lkb.style.display  = 'none';
  }

  /* Dashboard */
  var dav  = document.getElementById('dash-av');
  var dklb = document.getElementById('dash-klbl');
  var nkw  = document.getElementById('no-key-warn');
  var dsub = document.getElementById('dash-sub');
  if (dav)  dav.textContent  = ini;
  if (dklb) dklb.textContent = key ? 'Change Key' : 'Add Key';
  if (nkw)  nkw.style.display = key ? 'none' : 'flex';
  if (dsub && user) {
    dsub.textContent = 'Welcome back, ' + user.name.split(' ')[0] +
      '! Upload resume + add job URL to get started.';
  }
}

/* ══════════════════════════════════════════════════════════════
   DROPDOWN MENUS
══════════════════════════════════════════════════════════════ */
function toggleMenu(id) {
  var el  = document.getElementById(id);
  var was = el.style.display === 'block';
  closeAllMenus();
  if (!was) el.style.display = 'block';
}
function closeAllMenus() {
  document.querySelectorAll('.umenu').forEach(function (m) { m.style.display = 'none'; });
}
document.addEventListener('click', function (e) {
  if (!e.target.closest('.av') && !e.target.closest('.umenu')) closeAllMenus();
});

/* ══════════════════════════════════════════════════════════════
   AUTH MODAL
══════════════════════════════════════════════════════════════ */
function openAuthModal() {
  clearAuthForms();
  document.getElementById('auth-modal').style.display = 'flex';
}
function closeAuthModal() { document.getElementById('auth-modal').style.display = 'none'; }

function clearAuthForms() {
  ['si-email','si-pass','su-name','su-email','su-pass','su-pass2'].forEach(function (id) {
    var el = document.getElementById(id); if (el) el.value = '';
  });
  ['si-email-err','si-pass-err','si-err','su-name-err','su-email-err','su-pass-err','su-pass2-err','su-err'].forEach(function (id) {
    var el = document.getElementById(id); if (el) { el.textContent = ''; el.classList.remove('on'); }
  });
  var sb = document.getElementById('strength-bar');
  if (sb) { sb.style.width = '0%'; sb.style.background = 'var(--bdr)'; }
}

function showAuthTab(tab) {
  document.getElementById('auth-signin').style.display = tab === 'signin' ? 'block' : 'none';
  document.getElementById('auth-signup').style.display = tab === 'signup' ? 'block' : 'none';
  document.getElementById('at-signin').classList.toggle('on', tab === 'signin');
  document.getElementById('at-signup').classList.toggle('on', tab === 'signup');
}

function ferr(id, msg) {
  var el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  if (msg) el.classList.add('on'); else el.classList.remove('on');
}

/* Sign In handler */
function handleSignIn() {
  var email = document.getElementById('si-email').value.trim();
  var pass  = document.getElementById('si-pass').value;
  ferr('si-email-err', ''); ferr('si-pass-err', ''); ferr('si-err', '');
  var ok = true;
  if (!email)                        { ferr('si-email-err', 'Email is required.'); ok = false; }
  if (!pass)                         { ferr('si-pass-err',  'Password is required.'); ok = false; }
  if (!ok) return;
  var result = authSignIn(email, pass);
  if (result.error) { ferr('si-err', result.error); return; }
  closeAuthModal();
  syncUI();
  toast('Welcome back, ' + result.user.name.split(' ')[0] + '! 👋', 'ok');
}

/* Sign Up handler */
function handleSignUp() {
  var name  = document.getElementById('su-name').value.trim();
  var email = document.getElementById('su-email').value.trim();
  var pass  = document.getElementById('su-pass').value;
  var pass2 = document.getElementById('su-pass2').value;
  ferr('su-name-err',''); ferr('su-email-err',''); ferr('su-pass-err',''); ferr('su-pass2-err',''); ferr('su-err','');
  var ok = true;
  if (!name)                            { ferr('su-name-err',  'Full name is required.'); ok = false; }
  if (!email || !email.includes('@'))   { ferr('su-email-err', 'Enter a valid email.'); ok = false; }
  if (pass.length < 8)                  { ferr('su-pass-err',  'Min 8 characters.'); ok = false; }
  if (pass !== pass2)                   { ferr('su-pass2-err', 'Passwords do not match.'); ok = false; }
  if (!ok) return;
  var result = authSignUp(name, email, pass);
  if (result.error) { ferr('su-err', result.error); return; }
  closeAuthModal();
  syncUI();
  toast('Account created! Welcome, ' + result.user.name.split(' ')[0] + ' 🎉', 'ok');
  go('dashboard');
}

function onStrength(pass) {
  var s = 0;
  if (pass.length >= 8)       s++;
  if (/[A-Z]/.test(pass))     s++;
  if (/[0-9]/.test(pass))     s++;
  if (/[^A-Za-z0-9]/.test(pass)) s++;
  var bar = document.getElementById('strength-bar');
  bar.style.width      = (s * 25) + '%';
  bar.style.background = ['var(--bdr)','var(--red)','var(--amber)','var(--g)','var(--g)'][s];
}

function toggleEye(inputId, btn) {
  var inp = document.getElementById(inputId);
  inp.type    = inp.type === 'password' ? 'text' : 'password';
  btn.textContent = inp.type === 'password' ? '👁' : '🙈';
}

/* ══════════════════════════════════════════════════════════════
   GROQ KEY MODAL
══════════════════════════════════════════════════════════════ */
function openKeyModal() {
  closeAllMenus();
  var saved = getGroqKey();
  var ex    = document.getElementById('key-existing');
  if (saved) {
    ex.style.display = 'flex';
    document.getElementById('key-existing-txt').textContent = 'Saved: gsk_••••••••' + saved.slice(-4);
  } else {
    ex.style.display = 'none';
  }
  document.getElementById('key-input').value = '';
  document.getElementById('key-err').classList.remove('on');
  document.getElementById('key-modal').style.display = 'flex';
}
function closeKeyModal() { document.getElementById('key-modal').style.display = 'none'; }

function saveGroqKey() {
  var k = document.getElementById('key-input').value.trim();
  if (!k.startsWith('gsk_') || k.length < 20) {
    document.getElementById('key-err').classList.add('on'); return;
  }
  /* Allow saving key even without a full account (guest slot) */
  var uid = getSession();
  if (!uid) {
    uid = 'guest';
    setSession(uid);
    var users = getUsers();
    if (!users[uid]) {
      users[uid] = { uid:'guest', name:'Guest', email:'guest@local', ph:'', at: new Date().toISOString() };
      saveUsers(users);
    }
  }
  setGroqKey(k);
  closeKeyModal();
  syncUI();
  toast('Groq key saved! Ready to tailor. 🔑', 'ok');
}

function clearGroqKey() {
  setGroqKey('');
  document.getElementById('key-existing').style.display = 'none';
  syncUI();
  toast('Key cleared.', 'warn');
}

/* Live validation on key input */
document.addEventListener('DOMContentLoaded', function () {
  var ki = document.getElementById('key-input');
  if (ki) {
    ki.addEventListener('input', function () {
      document.getElementById('key-err').classList.toggle(
        'on', this.value && (!this.value.startsWith('gsk_') || this.value.length < 20)
      );
    });
    ki.addEventListener('keydown', function (e) { if (e.key === 'Enter') saveGroqKey(); });
  }

  /* Auth form enter keys */
  var si = document.getElementById('si-pass');
  if (si) si.addEventListener('keydown', function (e) { if (e.key === 'Enter') handleSignIn(); });
  var sue = document.getElementById('su-pass2');
  if (sue) sue.addEventListener('keydown', function (e) { if (e.key === 'Enter') handleSignUp(); });
});

/* ══════════════════════════════════════════════════════════════
   PROFILE MODAL
══════════════════════════════════════════════════════════════ */
function openProfileModal() {
  closeAllMenus();
  var user = currentUser();
  if (!user) { openAuthModal(); return; }
  var key  = getGroqKey();
  var hist = getHist();
  document.getElementById('profile-body').innerHTML =
    '<div class="avatar-lg">' + esc(initials(user.name)) + '</div>' +
    '<h2 class="sy" style="text-align:center;font-size:19px;margin-bottom:4px">' + esc(user.name) + '</h2>' +
    '<p class="mn" style="text-align:center;font-size:12px;color:var(--mu);margin-bottom:18px">' + esc(user.email) + '</p>' +
    '<div style="background:var(--paper);border:1.5px solid var(--bdr);border-radius:12px;padding:14px 16px;margin-bottom:16px">' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:9px;font-size:13px">' +
        '<span style="color:var(--mu)">Member since</span>' +
        '<span class="mn">' + new Date(user.at).toLocaleDateString() + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:9px;font-size:13px">' +
        '<span style="color:var(--mu)">Resumes tailored</span>' +
        '<span class="mn" style="color:var(--g);font-weight:600">' + hist.length + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:13px">' +
        '<span style="color:var(--mu)">Groq API key</span>' +
        '<span class="mn">' + (key ? '✅ Saved' : '❌ Not added') + '</span></div>' +
    '</div>' +
    '<button class="btn btn-g" style="width:100%;margin-bottom:8px" ' +
      'onclick="closeProfileModal();openKeyModal()">' + (key ? '🔑 Change Groq Key' : '🔑 Add Groq Key') + '</button>' +
    '<button class="btn btn-r" style="width:100%" onclick="closeProfileModal();authSignOut()">↩ Sign Out</button>';
  document.getElementById('profile-modal').style.display = 'flex';
}
function closeProfileModal() { document.getElementById('profile-modal').style.display = 'none'; }

/* ── Input tabs (resume & job description) ── */
function switchTab(which, mode) {
  if (which === 'r') {
    document.getElementById('rp-upload').style.display = mode === 'upload' ? 'block' : 'none';
    document.getElementById('rp-url').style.display    = mode === 'url'    ? 'block' : 'none';
    document.getElementById('rp-paste').style.display  = mode === 'paste'  ? 'block' : 'none';
    document.getElementById('rt-upload').classList.toggle('on', mode === 'upload');
    document.getElementById('rt-url').classList.toggle('on',    mode === 'url');
    document.getElementById('rt-paste').classList.toggle('on',  mode === 'paste');
  } else {
    document.getElementById('jp-url').style.display   = mode === 'url'   ? 'block' : 'none';
    document.getElementById('jp-paste').style.display = mode === 'paste' ? 'block' : 'none';
    document.getElementById('jt-url').classList.toggle('on',   mode === 'url');
    document.getElementById('jt-paste').classList.toggle('on', mode === 'paste');
  }
}
