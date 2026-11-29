'use strict';

function evalTab() {
  return S.evalTab === 'recognition' ? 'recognition' : 'scorecards';
}

function setEvalTab(tab) {
  S.evalTab = tab === 'recognition' ? 'recognition' : 'scorecards';
  S.recAll = {};
  syncEvalTabs();
  if (S.evaluation) renderEvaluation();
}

function syncEvalTabs() {
  var tab = evalTab();
  document.querySelectorAll('[data-eval-tab]').forEach(function (b) {
    var on = b.dataset.evalTab === tab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('[data-eval-only]').forEach(function (el) {
    el.classList.toggle('hidden', el.dataset.evalOnly !== tab);
  });
}

function recMin() {
  var sel = $('eval-min');
  var v = sel ? parseInt(sel.value, 10) : NaN;
  return isNum(v) && v >= 0 ? v : REC_MIN_MONTHS;
}

function onRecMinChange() {
  S.recAll = {};
  if (S.evaluation) renderEvalBody();
}

function recNoMinimum() {
  if ($('eval-min')) $('eval-min').value = '0';
  onRecMinChange();
}

function recShowAll(list) {
  S.recAll = S.recAll || {};
  S.recAll[list] = !S.recAll[list];
  if (S.evaluation) renderRecognition();
}

function recOpts() {
  return { origin: evalOrigin(), division: $('eval-division').value || '', minMonths: recMin() };
}

function recCurrent() {
  return recognitionModel(S.evaluation, recOpts());
}

function recCardHtml(title, icon, rule, body, extra) {
  return '<section class="bg-surface-card rounded-xl shadow-level-1 border border-border-light overflow-hidden min-w-0">' +
    '<div class="px-5 py-4 border-b border-border-light flex items-start gap-3">' +
      '<span class="w-9 h-9 rounded-lg bg-brand-50 text-primary-container flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-[20px]">' + icon + '</span></span>' +
      '<div class="min-w-0"><h2 class="text-title-lg text-text-primary">' + title + '</h2>' +
        '<p class="text-body-sm text-text-muted">' + esc(rule) + '</p></div>' +
    '</div>' + body + (extra || '') +
  '</section>';
}

function recTable(head, rows, minWidth) {
  return '<div class="table-scroll"><table class="data-table rec-table w-full ' + minWidth + '"><thead><tr>' + head + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
}

function recPersonCell(r) {
  return '<td><div class="flex flex-col min-w-0">' +
    nameLink(r.Full_Name, r.NIK, r.roleKey, S.evaluation.year, 'text-body-md font-semibold truncate') +
    '<span class="text-label-xs text-text-secondary">' + esc(r.Position) + ' / ' + esc(r.Department) + '</span>' +
    '<span class="text-[11px] text-text-muted">NIK ' + esc(r.NIK) + (r.Division ? ' • ' + esc(r.Division) : '') + (r.Origin ? ' • ' + esc(r.Origin) : '') + '</span>' +
    (r.userActive === false ? '<span><span class="pill pill-neutral !py-0 !px-1.5 !text-[11px]" title="This employee is inactive in the Users sheet">Inactive employee</span></span>' : '') +
  '</div></td>';
}

function recMoreHtml(list, total, shown) {
  if (total <= shown && !(S.recAll || {})[list]) return '';
  var open = !!(S.recAll || {})[list];
  return '<div class="px-5 py-3 border-t border-border-light bg-surface-page">' +
    '<button type="button" class="btn btn-secondary !py-1.5" onclick="MGI.recShowAll(\'' + list + '\')" aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<span class="material-symbols-outlined text-[18px]">' + (open ? 'expand_less' : 'expand_more') + '</span> ' +
      (open ? 'Show fewer' : 'Show all ' + total + ' sharing these ranks') + '</button></div>';
}

function recEmptyHtml(rec, hidden, message) {
  return '<div class="px-5 py-6">' + (hidden && rec.minMonths > 0
    ? emptyState('search', 'No one in this view has at least ' + plural(rec.minMonths, 'KPI Month') + '.', { fn: 'recNoMinimum', icon: 'tune', label: 'Remove the minimum' })
    : emptyState('chart', message)) + '</div>';
}

function recTopHtml(rec) {
  var rows = ((S.recAll || {}).top ? rec.topAll : rec.top.shown).map(function (x) {
    var r = x.row;
    return '<tr><td class="text-center">' + rptRankBadge(x.rank) + '</td>' + recPersonCell(r) +
      '<td class="text-right tabular-nums">' + (r.kpiMonths || 0) + '</td>' + rptSpCell(r) +
      rptNumCell(r.avgKpi, 2) + rptNumCell(r.kbi, 2) + rptNumCell(r.s360, 2) + rptNumCell(r.discipline, 2) +
      '<td class="text-right tabular-nums font-bold text-text-primary">' + scoreText(r.score) + '</td>' +
      '<td class="text-center">' + gradeBadge(r.grade) + '</td></tr>';
  }).join('');
  return recCardHtml('Top 10 Performers', 'workspace_premium', recTopRule(rec.minMonths),
    rows ? recTable('<th class="w-16 text-center">Rank</th><th>Employee</th><th class="text-right">KPI Months</th><th>SP</th><th class="text-right">Avg KPI</th>' +
      '<th class="text-right">KBI</th><th class="text-right">360</th><th class="text-right">Discipline</th><th class="text-right">Performance Score</th><th class="text-center">Grade</th>', rows, 'min-w-[920px]')
      : recEmptyHtml(rec, rec.shortScored, 'No one in this view has a Performance Score yet.'),
    recMoreHtml('top', rec.topAll.length, rec.top.shown.length));
}

function recDeptHtml(rec) {
  var rows = rec.depts.shown.map(function (x) {
    var g = x.row;
    return '<tr><td class="text-center">' + rptRankBadge(x.rank) + '</td>' +
      '<td><span class="block font-semibold text-text-primary">' + esc(g.name) + '</span><span class="text-[11px] text-text-muted">' + esc(g.division) + '</span></td>' +
      '<td class="text-right tabular-nums">' + g.people + '</td>' +
      rptNumCell(g.avgKpi, 2, 'font-bold text-text-primary') + rptNumCell(g.score, 2) +
      '<td class="w-24">' + rptGradeMix(g.dist) + '</td></tr>';
  }).join('');
  return recCardHtml('Top 5 Department', 'groups', recDeptRule(),
    rows ? recTable('<th class="w-16 text-center">Rank</th><th>Department</th><th class="text-right">Scorecards</th><th class="text-right">Avg KPI</th>' +
      '<th class="text-right">Avg Performance Score</th><th>Grade Mix</th>', rows, 'min-w-[480px]')
      : recEmptyHtml(rec, 0, 'No department in this view has an Avg KPI Score yet.'));
}

function recDisciplineHtml(rec) {
  var rows = ((S.recAll || {}).discipline ? rec.disciplineAll : rec.discipline.shown).map(function (x) {
    var r = x.row;
    return '<tr><td class="text-center">' + rptRankBadge(x.rank) + '</td>' + recPersonCell(r) +
      '<td class="text-right tabular-nums">' + (r.kpiMonths || 0) + '</td>' +
      rptNumCell(r.discipline, 2, 'font-bold text-text-primary') + rptSpCell(r) + '</tr>';
  }).join('');
  return recCardHtml('Top 5 Discipline', 'verified', recDisciplineRule(rec.minMonths),
    rows ? recTable('<th class="w-16 text-center">Rank</th><th>Employee</th><th class="text-right">KPI Months</th><th class="text-right">Discipline</th><th>SP</th>', rows, 'min-w-[480px]')
      : recEmptyHtml(rec, rec.shortDiscipline, 'No Discipline Score in this view is filled yet.'),
    recMoreHtml('discipline', rec.disciplineAll.length, rec.discipline.shown.length));
}

function recNoteHtml(rec) {
  var d = S.evaluation;
  var parts = [];
  if (!d.rules.released) parts.push('<strong>FY' + d.year + ' is still a draft</strong>, so ranks can change');
  if (rec.pending) parts.push(plural(rec.pending, 'eligible person', 'eligible people') + ' still without a Performance Score');
  return '<div class="rounded-xl border border-border-light bg-surface-card px-4 py-3 mb-space-lg flex flex-wrap items-center gap-x-5 gap-y-1.5 text-body-sm text-text-secondary">' +
    '<span class="inline-flex items-center gap-1.5"><span class="material-symbols-outlined text-[18px] text-status-success">fact_check</span>' +
      '<strong class="text-text-primary">' + rec.eligible.length + ' of ' + rec.people.length + '</strong> people are eligible</span>' +
    (rec.short.length
      ? '<span class="inline-flex items-center gap-1.5" title="' + esc(rec.short.map(function (r) { return r.Full_Name + ' (' + (r.kpiMonths || 0) + ')'; }).join(', ')) + '">' +
          '<span class="material-symbols-outlined text-[18px] text-text-muted">filter_alt</span>' +
          rec.short.length + ' below ' + plural(rec.minMonths, 'KPI Month') + '</span>'
      : '') +
    (parts.length
      ? '<span class="inline-flex items-center gap-1.5 text-status-warning-text"><span class="material-symbols-outlined text-[18px]">edit_note</span><span>' + parts.join('. ') + '.</span></span>'
      : '') +
  '</div>';
}

function renderRecognition() {
  var host = $('eval-recognition');
  if (!host || !S.evaluation) return;
  var rec = recCurrent();
  host.innerHTML = recNoteHtml(rec) +
    '<div class="flex flex-col gap-space-lg">' + recTopHtml(rec) +
      '<div class="grid grid-cols-1 xl:grid-cols-2 gap-space-lg items-start">' + recDeptHtml(rec) + recDisciplineHtml(rec) + '</div>' +
    '</div>';
}

function recActionsHtml() {
  return '<button type="button" class="btn btn-secondary" onclick="MGI.loadEvaluation()" title="Reload data" aria-label="Reload data">' +
      '<span class="material-symbols-outlined text-[18px]">refresh</span></button>' +
    '<button type="button" class="btn btn-secondary" onclick="MGI.openReportDownload(\'annual\')" title="Download the annual PDF with the same filter and rules">' +
      '<span class="material-symbols-outlined text-[18px]">picture_as_pdf</span> Download Report</button>' +
    '<button type="button" class="btn btn-secondary" onclick="MGI.exportRecognitionCsv()">' +
      '<span class="material-symbols-outlined text-[18px]">download</span> Export CSV</button>';
}

function exportRecognitionCsv() {
  var d = S.evaluation;
  if (!d) return;
  var rec = recCurrent();
  var fixed = function (v) { return isNum(v) ? Number(v).toFixed(2) : ''; };
  var person = function (list) {
    return function (x) {
      var r = x.row;
      return csvLine([d.year, list, x.rank, r.Full_Name, r.NIK, r.Position, r.Department, r.Division, r.Origin || '', r.kpiMonths || 0, r.spLevel || '',
        fixed(r.avgKpi), fixed(r.discipline), fixed(r.score), r.grade || '', r.userActive === false ? 'Inactive' : 'Active']);
    };
  };
  var lines = rec.topAll.map(person('Top 10 Performers'))
    .concat(rec.deptsAll.map(function (x) {
      var g = x.row;
      return csvLine([d.year, 'Top 5 Department', x.rank, '', '', '', g.name, g.division, '', '', '', fixed(g.avgKpi), fixed(g.discipline), fixed(g.score), '', '']);
    }))
    .concat(rec.disciplineAll.map(person('Top 5 Discipline')));
  if (!lines.length) {
    toast('No data to export.', 'warning');
    return;
  }
  lines.unshift(csvLine(['Year', 'List', 'Rank', 'Full Name', 'NIK', 'Position', 'Department', 'Division', 'Origin', 'KPI Months', 'SP Level',
    'Avg KPI Score', 'Discipline Score', 'Performance Score', 'Grade', 'Employee Status']));
  downloadCsv(lines, 'Recognition_FY' + d.year + '_' + fileStamp() + '.csv');
  toast('CSV exported (' + (lines.length - 1) + ' rows).', 'success');
}
