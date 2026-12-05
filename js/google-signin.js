'use strict';

function loadGsi() {
  var ready = function () { return window.google && window.google.accounts && window.google.accounts.id ? window.google.accounts.id : null; };
  if (ready()) return Promise.resolve(ready());
  if (S.gsiLoading) return S.gsiLoading;
  S.gsiLoading = new Promise(function (resolve, reject) {
    var tag = document.createElement('script');
    tag.src = GSI_SRC;
    tag.async = true;
    tag.onload = function () {
      if (ready()) resolve(ready());
      else reject(new Error(GSI_DOWN));
    };
    tag.onerror = function () {
      S.gsiLoading = null;
      tag.remove();
      reject(new Error(GSI_DOWN));
    };
    document.head.appendChild(tag);
  });
  return S.gsiLoading;
}

function gsiValidId(id) {
  return GSI_CLIENT_ID_RE.test(String(id || '').trim());
}

function loginVia() {
  try {
    return window.localStorage.getItem(LOGIN_VIA_KEY) || '';
  } catch (e) {
    return '';
  }
}

function setLoginVia(via) {
  try {
    if (via) window.localStorage.setItem(LOGIN_VIA_KEY, via);
    else window.localStorage.removeItem(LOGIN_VIA_KEY);
  } catch (e) {
    return;
  }
}

function learnGoogleClientId(user) {
  if (user && typeof user.googleClientId === 'string') S.gsiClientId = gsiValidId(user.googleClientId) ? user.googleClientId : '';
}

function gsiButtonWidth(slot) {
  return Math.max(200, Math.min(400, Math.floor((slot && slot.clientWidth) || 320)));
}

function setGoogleBusy(on) {
  if ($('login-google-btn')) $('login-google-btn').classList.toggle('hidden', on);
  if ($('login-google-busy')) $('login-google-busy').classList.toggle('hidden', !on);
}

function renderGoogleLogin() {
  var box = $('login-google');
  if (!box) return;
  var id = S.gsiClientId || '';
  box.classList.toggle('hidden', !id);
  setGoogleBusy(false);
  if (!id) return;
  loadGsi()
    .then(function (gsi) {
      gsi.initialize({ client_id: id, callback: onGoogleCredential, auto_select: false, cancel_on_tap_outside: true, ux_mode: 'popup' });
      var slot = $('login-google-btn');
      slot.innerHTML = '';
      gsi.renderButton(slot, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', logo_alignment: 'center', locale: 'en', width: gsiButtonWidth(slot) });
    })
    .catch(function (err) {
      $('login-google-btn').innerHTML = '<p class="text-label-xs text-text-muted text-center">' + esc(err.message) + '</p>';
    });
}

function onGoogleCredential(response) {
  var credential = response && response.credential;
  if (!credential) return;
  loginError('');
  setGoogleBusy(true);
  api('loginWithGoogle', credential)
    .then(function (res) {
      saveToken(res.token);
      setLoginVia('google');
      showScreen('app-loading');
      var done = function () { setGoogleBusy(false); };
      return resolveSession().then(done, done);
    })
    .catch(function (err) {
      setGoogleBusy(false);
      loginError(err.message);
    });
}

function forgetGoogleSession() {
  setLoginVia('');
  var gsi = window.google && window.google.accounts && window.google.accounts.id;
  if (gsi && gsi.disableAutoSelect) gsi.disableAutoSelect();
}

function loadGoogleSignIn() {
  if (!$('google-control')) return;
  if (!S.gsiSettings) $('google-control').innerHTML = '<div class="skeleton h-56 w-full"></div>';
  api('getGoogleSignIn')
    .then(function (data) {
      S.gsiSettings = data;
      S.gsiDraft = data.clientId || '';
      S.gsiTest = null;
      renderGoogleSignIn();
    })
    .catch(function (err) {
      $('google-control').innerHTML = loadErrorHtml(err.message, 'loadGoogleSignIn');
      toast(err.message, 'error');
    });
}

function gsiOrigins() {
  var out = [];
  var add = function (url) {
    var m = /^(https?:\/\/[^/]+)/i.exec(String(url || ''));
    if (m && out.indexOf(m[1].toLowerCase()) === -1) out.push(m[1].toLowerCase());
  };
  add(window.location && window.location.origin);
  add(S.gsiSettings && S.gsiSettings.appUrl);
  return out;
}

function gsiStep(n, html) {
  return '<li class="flex gap-space-sm"><span class="gsi-step-num">' + n + '</span><span class="min-w-0">' + html + '</span></li>';
}

function renderGoogleSignIn() {
  var d = S.gsiSettings;
  if (!d || !$('google-control')) return;
  var on = !!d.clientId;
  var test = S.gsiTest;
  var origins = gsiOrigins().map(function (o) {
    return '<div class="gsi-origin"><code class="min-w-0 truncate">' + esc(o) + '</code>' +
      '<button type="button" class="btn btn-secondary !py-1 !px-2.5 !text-label-sm shrink-0" onclick="MGI.copyGsiOrigin(\'' + esc(o) + '\')" aria-label="Copy ' + esc(o) + '">' +
      '<span class="material-symbols-outlined text-[16px]">content_copy</span> Copy</button></div>';
  }).join('');

  $('google-control').innerHTML =
    '<div class="flex flex-col gap-space-lg">' +
      '<div class="flex flex-wrap items-start justify-between gap-space-sm">' +
        '<div class="min-w-0">' +
          '<h2 class="text-title-lg text-text-primary">Google Sign-in</h2>' +
          '<p class="text-body-sm text-text-muted max-w-2xl">Lets employees sign in with the Google account of their registered email. ' +
            'Password sign-in keeps working for everyone. Only you, as the system owner, can change this.</p>' +
        '</div>' +
        '<span id="gsi-status" class="pill ' + (on ? 'pill-success' : 'pill-neutral') + ' !text-[11px]">' + (on ? 'On' : 'Off') + '</span>' +
      '</div>' +
      '<section class="rounded-xl border border-border-light p-space-md flex flex-col gap-space-sm">' +
        '<label for="gsi-id" class="form-label !mb-0">Google OAuth Client ID</label>' +
        '<input id="gsi-id" type="text" class="field font-mono !text-[13px]" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="200" ' +
          'placeholder="1234567890-abc123.apps.googleusercontent.com" value="' + esc(S.gsiDraft) + '" oninput="MGI.onGsiDraft(this.value)">' +
        '<p class="text-label-xs text-text-muted">Not a secret: it shows on the sign-in page. Never paste the Client secret here.' +
          (d.updatedAt ? ' Last changed ' + esc(fmtDate(d.updatedAt)) + (d.updatedBy ? ' by ' + esc(d.updatedBy) : '') + '.' : '') + '</p>' +
        '<div class="flex flex-wrap gap-space-xs">' +
          '<button id="gsi-test" type="button" class="btn btn-secondary" onclick="MGI.testGsi()"><span class="material-symbols-outlined text-[18px]">labs</span> Test with my Google account</button>' +
          '<button id="gsi-save" type="button" class="btn btn-primary" onclick="MGI.saveGsi()"><span class="material-symbols-outlined text-[18px]">save</span> Save</button>' +
          (on ? '<button id="gsi-off" type="button" class="btn btn-secondary" onclick="MGI.turnOffGsi()"><span class="material-symbols-outlined text-[18px]">toggle_off</span> Turn off</button>' : '') +
        '</div>' +
        '<div id="gsi-test-box" class="' + (test ? '' : 'hidden ') + 'flex flex-col gap-space-xs">' +
          '<div id="gsi-test-slot" class="gsi-slot is-start"></div>' +
          '<p id="gsi-test-msg" role="status" class="' + (test && test.message ? 'gsi-test-msg is-' + test.kind : 'hidden') + '">' + esc(test && test.message ? test.message : '') + '</p>' +
        '</div>' +
      '</section>' +
      '<section class="rounded-xl border border-border-light p-space-md">' +
        '<h3 class="text-title-md text-text-primary mb-space-sm">How to get a Client ID</h3>' +
        '<ol class="flex flex-col gap-space-sm text-body-sm text-text-secondary">' +
          gsiStep(1, 'Open <strong>console.cloud.google.com</strong> with the office Google account, and create a project, for example "PMS".') +
          gsiStep(2, 'Open <strong>Google Auth Platform</strong>. Under Branding, enter the app name and a support email. Under Audience, choose <strong>External</strong>, then <strong>Publish app</strong>. ' +
            'Skip the logo: a logo needs a review by Google.') +
          gsiStep(3, 'Under <strong>Clients</strong>, create a client of type <strong>Web application</strong>.') +
          gsiStep(4, 'Under <strong>Authorized JavaScript origins</strong>, add every address below. Leave Authorized redirect URIs empty.' +
            '<div class="flex flex-col gap-1.5 mt-2">' + origins + '</div>') +
          gsiStep(5, 'Copy the Client ID, which ends with .apps.googleusercontent.com. Paste it above, test it, then save.') +
        '</ol>' +
        '<p class="mt-space-md text-label-xs text-text-muted">When the app moves to a new address, add that address to the same client first, or the Google button stops working there. Password sign-in is not affected.</p>' +
      '</section>' +
    '</div>';
  if (test) renderGsiTestButton();
}

function onGsiDraft(value) {
  S.gsiDraft = value;
}

function copyGsiOrigin(text) {
  var done = function () { toast('Copied ' + text, 'success'); };
  var fallback = function () {
    var area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('Copy failed. Select the address and copy it by hand.', 'error'); }
    area.remove();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
  else fallback();
}

function setGsiTest(kind, message) {
  S.gsiTest = { kind: kind, message: message };
  var msg = $('gsi-test-msg');
  if (!msg) return;
  msg.className = message ? 'gsi-test-msg is-' + kind : 'hidden';
  msg.textContent = message || '';
}

function renderGsiTestButton() {
  var id = String(S.gsiDraft || '').trim();
  loadGsi()
    .then(function (gsi) {
      gsi.initialize({ client_id: id, callback: onGsiTestCredential, auto_select: false, ux_mode: 'popup' });
      var slot = $('gsi-test-slot');
      if (!slot) return;
      slot.innerHTML = '';
      gsi.renderButton(slot, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', locale: 'en', width: gsiButtonWidth(slot) });
    })
    .catch(function (err) { setGsiTest('bad', err.message); });
}

function testGsi() {
  var id = String(S.gsiDraft || '').trim();
  if (!gsiValidId(id)) {
    toast(GSI_BAD_ID, 'error');
    return;
  }
  if ($('gsi-test-box')) $('gsi-test-box').classList.remove('hidden');
  setGsiTest('wait', 'Click the Google button and choose your account. Nothing is saved by the test.');
  renderGsiTestButton();
}

function onGsiTestCredential(response) {
  var credential = response && response.credential;
  if (!credential) return;
  setGsiTest('wait', 'Checking with Google...');
  api('testGoogleSignIn', String(S.gsiDraft || '').trim(), credential)
    .then(function (res) { setGsiTest(res.match ? 'ok' : 'warn', res.message); })
    .catch(function (err) { setGsiTest('bad', err.message); });
}

function storeGsi(value, btn) {
  var restore = busy(btn, 'Saving');
  api('saveGoogleClientId', value)
    .then(function (res) {
      restore();
      S.gsiSettings = res;
      S.gsiDraft = res.clientId || '';
      S.gsiClientId = res.clientId || '';
      S.gsiTest = null;
      if (S.user) S.user.googleClientId = S.gsiClientId;
      toast(res.message, 'success');
      renderGoogleSignIn();
    })
    .catch(function (err) {
      restore();
      toast(err.message, 'error');
    });
}

function saveGsi() {
  var id = String(S.gsiDraft || '').trim();
  if (id && !gsiValidId(id)) {
    toast(GSI_BAD_ID, 'error');
    return;
  }
  storeGsi(id, $('gsi-save'));
}

function turnOffGsi() {
  storeGsi('', $('gsi-off'));
}
