'use strict';

function timeAgo(ms, now) {
  var s = Math.max(0, Math.round(((now || Date.now()) - ms) / 1000));
  if (s < 60) return 'just now';
  var m = Math.round(s / 60);
  if (m < 60) return m + ' min ago';
  var h = Math.round(m / 60);
  if (h < 24) return plural(h, 'hour') + ' ago';
  var d = Math.round(h / 24);
  return d < 30 ? plural(d, 'day') + ' ago' : fmtDate(new Date(ms).toISOString());
}

function loadActivityLog() {
  if (!$('activity-control')) return;
  if (!S.activity) $('activity-control').innerHTML = '<div class="skeleton h-56 w-full"></div>';
  api('getActivityLog')
    .then(function (data) {
      S.activity = data;
      renderActivityLog();
    })
    .catch(function (err) {
      $('activity-control').innerHTML = loadErrorHtml(err.message, 'loadActivityLog');
      toast(err.message, 'error');
    });
}

function refreshActivityLog() {
  S.activity = null;
  loadActivityLog();
}

function activityMatches(r) {
  if (S.actGroup && r.group !== S.actGroup) return false;
  if (S.actProblems && r.result === 'OK') return false;
  var q = String(S.actQuery || '').trim().toLowerCase();
  if (!q) return true;
  return [r.action, r.name, r.NIK, r.target, r.detail, r.role].join(' ').toLowerCase().indexOf(q) > -1;
}

function activityDay(ms, now) {
  var d = new Date(ms);
  var t = new Date(now || Date.now());
  var key = function (x) { return x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate(); };
  if (key(d) === key(t)) return 'Today';
  t.setDate(t.getDate() - 1);
  if (key(d) === key(t)) return 'Yesterday';
  return fmtDate(d.toISOString());
}

function activityList(rows, now) {
  var html = '';
  var day = '';
  rows.forEach(function (r) {
    var label = activityDay(r.at, now);
    if (label !== day) {
      html += (day ? '</ul>' : '') + '<h3 class="act-day">' + esc(label) + '</h3><ul class="act-list">';
      day = label;
    }
    html += activityItem(r, now);
  });
  return html + (day ? '</ul>' : '');
}

function activityItem(r, now) {
  var who = r.name || r.NIK || (r.group === 'System' ? 'System' : 'Unknown account');
  var bits = [r.target, r.detail, timeAgo(r.at, now)].filter(Boolean).map(esc);
  if (r.result !== 'OK' || r.ms >= (S.activity.slowMs || 3000)) bits.splice(bits.length - 1, 0, esc(num(r.ms, 0)) + ' ms');
  return '<li class="act-item">' +
    '<span class="act-dot is-' + (r.result === 'Failed' ? 'failed' : r.result === 'Slow' ? 'slow' : 'ok') + '" aria-hidden="true"></span>' +
    '<div class="min-w-0">' +
      '<p class="act-line"><strong>' + esc(r.action) + '</strong><span class="act-who"> • ' + esc(who) + (r.role ? ' (' + esc(r.role) + ')' : '') + '</span>' +
        (r.result === 'OK' ? '' : ' <span class="pill ' + (r.result === 'Failed' ? 'pill-danger' : 'pill-warning') + ' !text-[10px] !py-0 !px-1.5">' + esc(r.result) + '</span>') + '</p>' +
      '<p class="act-meta" title="' + esc(new Date(r.at).toLocaleString()) + '">' + bits.join(' • ') + '</p>' +
    '</div>' +
  '</li>';
}

function renderActivityLog() {
  var d = S.activity;
  if (!d || !$('activity-control')) return;
  var rows = d.rows || [];
  var shown = rows.filter(activityMatches);
  var count = function (g) { return rows.filter(function (r) { return !g || r.group === g; }).length; };
  var chip = function (g, label) {
    var on = (S.actGroup || '') === g;
    return '<button type="button" class="gl-chip' + (on ? ' is-active' : '') + '" aria-pressed="' + on + '" onclick="MGI.setActivityGroup(\'' + g + '\')">' +
      esc(label) + '<span class="seg-count">' + count(g) + '</span></button>';
  };
  var archives = (d.archives || []).map(function (a) {
    return '<a class="act-archive" href="' + esc(a.url) + '" target="_blank" rel="noopener">FY' + esc(a.year) + ' archive</a>';
  }).join('');

  $('activity-control').innerHTML =
    '<div class="flex flex-col gap-space-md">' +
      '<div class="min-w-0">' +
        '<h2 class="text-title-lg text-text-primary">Activity Log</h2>' +
        '<p class="text-body-sm text-text-muted max-w-2xl">Important actions of the last ' + esc(d.keepDays) + ' days: sign-ins, access changes, KPI and evaluation changes, settings, and slow or failed requests. ' +
          'Older entries move every night to a yearly archive file.</p>' +
      '</div>' +
      '<div class="sys-sticky act-bar no-print">' +
        '<div class="act-chips" role="group" aria-label="Activity groups">' + chip('', 'All') +
          (d.groups || []).map(function (g) { return chip(g, g); }).join('') + '</div>' +
        '<div class="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-space-sm">' +
          '<div class="relative flex-1 max-w-md">' +
            '<span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-[18px] pointer-events-none" aria-hidden="true">search</span>' +
            '<input id="act-q" type="search" class="field !pl-10 !py-2" placeholder="Search a name, NIK, action, or period" aria-label="Search the activity log" value="' + esc(S.actQuery || '') + '" oninput="MGI.setActivityQuery(this.value)">' +
          '</div>' +
          '<label class="inline-flex items-center gap-2 text-body-sm text-text-secondary"><input type="checkbox"' + (S.actProblems ? ' checked' : '') + ' onchange="MGI.setActivityProblems(this.checked)"> Failed and slow only</label>' +
        '</div>' +
        '<div class="flex items-center justify-between gap-2">' +
          '<p class="text-label-xs text-text-muted min-w-0" role="status">' + plural(shown.length, 'entry', 'entries') + ' shown of ' + rows.length + ' latest' +
            (archives ? ' <span class="act-archives">' + archives + '</span>' : '') + '</p>' +
          '<button type="button" class="btn btn-secondary !py-1 !px-2.5 shrink-0" onclick="MGI.refreshActivityLog()"><span class="material-symbols-outlined text-[18px]">refresh</span> Refresh</button>' +
        '</div>' +
      '</div>' +
      (shown.length
        ? '<div>' + activityList(shown, d.now) + '</div>'
        : '<p class="gl-empty">No activity matches. Try another word or group.</p>') +
    '</div>';
  if (S.actFocus && $('act-q')) {
    var q = $('act-q');
    q.focus();
    if (q.setSelectionRange) q.setSelectionRange(q.value.length, q.value.length);
    S.actFocus = false;
  }
}

function setActivityGroup(g) {
  S.actGroup = g;
  renderActivityLog();
}

function setActivityQuery(v) {
  S.actQuery = v;
  S.actFocus = true;
  renderActivityLog();
}

function setActivityProblems(on) {
  S.actProblems = !!on;
  renderActivityLog();
}
