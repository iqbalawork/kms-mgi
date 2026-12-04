'use strict';

var HEALTH_LEVEL_TEXT = { safe: 'Safe', watch: 'Watch', critical: 'Critical', unknown: 'Unknown' };

function fmtBytes(b) {
  var n = Number(b) || 0;
  if (n >= 1073741824) return num(n / 1073741824, 1) + ' GB';
  if (n >= 1048576) return num(n / 1048576, 1) + ' MB';
  if (n >= 1024) return num(n / 1024, 0) + ' KB';
  return num(n, 0) + ' B';
}

function loadSystemHealth() {
  if (!$('health-sys-control')) return;
  if (!S.sysHealth) $('health-sys-control').innerHTML = '<div class="skeleton h-56 w-full"></div>';
  api('getSystemHealth')
    .then(function (data) {
      S.sysHealth = data;
      renderSystemHealth();
    })
    .catch(function (err) {
      $('health-sys-control').innerHTML = loadErrorHtml(err.message, 'loadSystemHealth');
      toast(err.message, 'error');
    });
}

function refreshSystemHealth() {
  S.sysHealth = null;
  loadSystemHealth();
}

function healthPill(level) {
  var lv = HEALTH_LEVEL_TEXT[level] ? level : 'unknown';
  return '<span class="health-pill is-' + lv + '">' + HEALTH_LEVEL_TEXT[lv] + '</span>';
}

function healthBar(used, limit, level) {
  var pct = limit > 0 ? Math.min(100, Math.max(0, used / limit * 100)) : 0;
  return '<div class="health-bar" role="img" aria-label="' + num(pct, 1) + '% used"><span class="is-' + (level || 'unknown') + '" style="width:' + pct + '%"></span></div>';
}

function healthCard(icon, title, level, figure, unit, bar, notes) {
  return '<section class="health-card">' +
    '<div class="flex items-center justify-between gap-2">' +
      '<h3 class="health-card-title"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">' + icon + '</span>' + esc(title) + '</h3>' +
      healthPill(level) +
    '</div>' +
    '<p class="health-figure">' + figure + (unit ? ' <span>' + unit + '</span>' : '') + '</p>' +
    bar +
    '<div class="health-notes">' + notes + '</div>' +
  '</section>';
}

function healthOverall(h) {
  var levels = [h.email.level, h.sheets.level, h.drive.level, h.properties.level];
  var missing = h.triggers.filter(function (t) { return t.required && t.installed === false; }).length;
  if (levels.indexOf('critical') > -1) return { level: 'critical', text: 'Needs action now' };
  if (levels.indexOf('watch') > -1 || missing) return { level: 'watch', text: 'Needs attention' };
  return { level: 'safe', text: 'All systems normal' };
}

function syncHealthHead() {
  var bar = document.querySelector('.health-bar-top');
  var box = $('health-sys-control');
  if (bar && box) box.style.setProperty('--sys-bar', bar.offsetHeight + 'px');
}

if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', syncHealthHead);

function renderSystemHealth() {
  var h = S.sysHealth;
  if (!h || !$('health-sys-control')) return;
  var overall = healthOverall(h);
  var emailNote = (h.email.guessed ? 'Daily limit ' + num(h.email.limit, 0) + ' (' + (h.email.limit === 100 ? 'Gmail account' : 'Google Workspace') + ').' : 'Daily limit ' + num(h.email.limit, 0) + '.') +
    (h.email.queued ? ' ' + plural(h.email.queued, 'login code') + ' waiting for quota.' : '') +
    (h.email.failed ? ' ' + plural(h.email.failed, 'login code') + ' could not be sent.' : '');
  var trimmable = h.sheets.list.filter(function (s) { return s.spareRows >= 1000; });
  var sheetNote = plural(h.sheets.list.length, 'sheet') + '. Google counts every allocated cell, empty rows too.' +
    (trimmable.length ? ' Empty rows can be deleted in ' + trimmable.map(function (s) { return esc(s.name); }).join(', ') + '.' : '');
  var driveNote = h.drive.problem ? esc(h.drive.problem) :
    (h.drive.evidenceBytes === null ? 'Evidence size appears after the first nightly check.' :
      'Evidence: ' + plural(h.drive.evidenceFiles, 'file') + ', ' + fmtBytes(h.drive.evidenceBytes) + (h.drive.snapshotAt ? ', checked ' + esc(timeAgo(new Date(h.drive.snapshotAt).getTime(), h.checkedAt)) : '') + '.');
  var lastBackup = h.backups.last ? timeAgo(h.backups.last, h.checkedAt) : 'none yet';
  var backupLevel = !h.backups.last ? 'critical' : h.checkedAt - h.backups.last > 2 * 86400000 ? 'watch' : 'safe';

  var triggers = h.triggers.map(function (t) {
    var ok = t.installed !== false || !t.required;
    return '<li class="health-trigger"><span class="material-symbols-outlined text-[16px] ' + (ok ? 'text-status-success-text' : 'text-status-danger-text') + '" aria-hidden="true">' +
      (t.installed ? 'check_circle' : ok ? 'radio_button_unchecked' : 'cancel') + '</span>' +
      '<span class="min-w-0"><code>' + esc(t.handler) + '</code> <span class="text-text-muted">' + esc(t.label) + '</span>' +
      (t.lastRun ? ' <span class="text-text-muted">• last run ' + esc(timeAgo(new Date(t.lastRun).getTime(), h.checkedAt)) + '</span>' : '') +
      (!ok ? ' <strong class="text-status-danger-text">Not installed</strong>' : '') + '</span></li>';
  }).join('');

  var table = '<table class="health-table"><thead><tr><th>Sheet</th><th class="text-right health-col-wide">Rows</th><th class="text-right health-col-wide">Columns</th><th class="text-right">Cells counted</th></tr></thead><tbody>' +
    h.sheets.list.map(function (s) {
      return '<tr><td>' + esc(s.name) + '</td><td class="text-right health-col-wide">' + num(s.rows, 0) + '</td><td class="text-right health-col-wide">' + num(s.maxCols, 0) + '</td><td class="text-right">' + num(s.cells, 0) + '</td></tr>';
    }).join('') + '</tbody></table>';

  $('health-sys-control').innerHTML =
    '<div class="flex flex-col gap-space-lg">' +
      '<div class="min-w-0">' +
        '<h2 class="text-title-lg text-text-primary">System Health</h2>' +
        '<p class="text-body-sm text-text-muted">Email, Google Sheet, Drive, backups, and scheduled jobs.</p>' +
      '</div>' +
      '<div class="sys-sticky health-bar-top no-print">' +
        '<div class="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">' +
          '<span class="health-overall is-' + overall.level + '" role="status"><span class="health-overall-dot"></span>' + overall.text + '</span>' +
          '<span class="text-label-xs text-text-muted">Checked ' + esc(timeAgo(h.checkedAt, Date.now())) + '</span>' +
        '</div>' +
        '<button type="button" class="btn btn-secondary !py-1 !px-2.5 shrink-0" onclick="MGI.refreshSystemHealth()"><span class="material-symbols-outlined text-[18px]">refresh</span> Refresh</button>' +
      '</div>' +
      '<div class="health-grid">' +
        healthCard('mail', 'Email quota', h.email.level, num(h.email.remaining, 0), 'left today', healthBar(h.email.used, h.email.limit, h.email.level), emailNote) +
        healthCard('table_chart', 'Google Sheet', h.sheets.level, num(h.sheets.cells, 0), 'of ' + num(h.sheets.limit, 0) + ' cells', healthBar(h.sheets.cells, h.sheets.limit, h.sheets.level), sheetNote) +
        healthCard('hard_drive', 'Google Drive', h.drive.level, fmtBytes(h.drive.used), h.drive.limit ? 'of ' + fmtBytes(h.drive.limit) : '', healthBar(h.drive.used, h.drive.limit, h.drive.level), driveNote) +
        healthCard('save', 'Backups', backupLevel, plural(h.backups.count, 'copy', 'copies'), '', '', 'Last backup ' + esc(lastBackup) + '. Copies older than ' + esc(h.backups.keepDays) + ' days are removed.' + (h.backups.problem ? ' ' + esc(h.backups.problem) : '')) +
      '</div>' +
      '<div class="health-strip">' +
        '<span><strong>' + num(h.security.failedSignIns, 0) + '</strong> failed sign-ins in 24 hours</span>' +
        '<span><strong>' + num(h.security.slow, 0) + '</strong> slow requests in 24 hours</span>' +
        '<span><strong>' + num(h.security.serverErrors, 0) + '</strong> server errors in 24 hours</span>' +
        '<span>Google sign-in <strong>' + (h.security.googleSignIn ? 'on' : 'off') + '</strong></span>' +
        '<span>Script Properties <strong>' + fmtBytes(h.properties.bytes) + '</strong> of ' + fmtBytes(h.properties.limit) + '</span>' +
      '</div>' +
      '<section><h3 class="text-title-md text-text-primary mb-2">Scheduled jobs</h3><ul class="flex flex-col gap-1.5">' + triggers + '</ul></section>' +
      '<section><h3 class="text-title-md text-text-primary mb-2">Cells per sheet</h3>' + table + '</section>' +
    '</div>';
  syncHealthHead();
}
