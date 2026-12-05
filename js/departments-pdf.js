'use strict';

function deptPdfButtonHtml() {
  return '<button type="button" id="dpt-pdf" class="btn btn-secondary !py-1.5 whitespace-nowrap" onclick="MGI.downloadDeptPdf()"' +
    ' title="Download these departments and their signals as a PDF">' +
    '<span class="material-symbols-outlined text-[18px]">picture_as_pdf</span> Download PDF</button>';
}

function deptPdfList() {
  var base = deptList();
  var counts = {};
  DEPT_TAG_ORDER.forEach(function (k) { counts[k] = 0; });
  base.forEach(function (x) { x.tags.forEach(function (t) { counts[t.key]++; }); });
  var tag = S.deptTag && counts[S.deptTag] ? S.deptTag : '';
  var list = base.filter(function (x) { return !tag || x.tags.some(function (t) { return t.key === tag; }); });
  return { base: base, list: list, counts: counts, tag: tag };
}

function deptPdfScope(tag) {
  var origin = sumOrigin();
  var division = sumDivision();
  return [origin ? originBrand(origin).short : 'All origins', division || 'All divisions'].concat(tag ? ['Signal: ' + DEPT_TAGS[tag].label] : []).join(' • ');
}

function deptPdfBlocks(view) {
  var d = S.depts;
  var signals = DEPT_TAG_ORDER.map(function (k) {
    return '<tr' + (view.tag === k ? ' class="dept-pdf-on"' : '') + '><td>' + deptTagPill(k) + '</td>' +
      '<td class="text-right text-code-num font-semibold">' + view.counts[k] + '</td>' +
      '<td class="text-text-secondary">' + esc(deptRuleText(k, d.rules)) + '</td>' +
      '<td class="text-text-secondary">' + esc(DEPT_TAGS[k].hint) + '</td></tr>';
  }).join('');
  var intro = '<p class="text-body-sm text-text-secondary mb-3"><strong class="text-text-primary">Signals to discuss with the department head.</strong> ' +
    'They are not a verdict and not a headcount number. Each person counts once, in their home department' +
    (d.trialMonths && d.trialMonths.length ? ', and trial months are left out' : '') + '.</p>';
  var rows = [];
  var groups = [];
  view.list.forEach(function (x) {
    var hasDetail = x.tooEarly || x.tags.length || deptAlso(x).length;
    rows.push('<tr class="dept-pdf-row"><td><span class="block text-label-md font-semibold text-text-primary">' + esc(x.Department) + '</span>' + deptWhereHtml(x) + '</td>' + deptCellsHtml(x) + '</tr>');
    groups.push(!!hasDetail);
    if (hasDetail) {
      rows.push('<tr class="dept-pdf-detail"><td colspan="7"><div class="dept-detail">' + deptDetailHtml(x, true) + '</div></td></tr>');
      groups.push(false);
    }
  });
  return [
    { html: rptHead('Signals', esc(plural(view.base.length, 'department')) + ' in this view') + intro +
        '<div class="rounded-xl border border-border-light overflow-hidden bg-white"><table class="data-table rpt-table">' +
          '<thead><tr><th>Signal</th><th class="text-right">Departments</th><th>What it means</th><th>What to do</th></tr></thead>' +
          '<tbody>' + signals + '</tbody></table></div>' },
    {
      title: 'Departments',
      sub: esc(plural(view.list.length, 'department')) + (view.tag ? ' with the ' + esc(DEPT_TAGS[view.tag].label) + ' signal' : ''),
      head: '<tr><th>Department</th><th class="text-right">People</th><th>Avg KPI</th><th class="text-right">Below Good</th><th>Trend</th><th class="text-right">Submitted</th><th>Signals</th></tr>',
      rows: rows,
      groups: groups,
      empty: 'No departments match these filters.'
    }
  ];
}

function deptPdfFileName(scope, when) {
  return 'FY' + S.depts.year + '_Department_Signals_' + pdfSlug(scope) + '_' + fileStamp(when) + '.pdf';
}

function downloadDeptPdf() {
  if (S.pdfBusy || !S.depts || !canSeeDepartments()) return;
  var view = deptPdfList();
  var scope = deptPdfScope(view.tag);
  var when = new Date();
  var year = S.depts.year;
  var origin = sumOrigin();
  var ctx = {
    head: {
      title: 'Department Signals',
      line: esc('FY' + year + (S.depts.trialMonths && S.depts.trialMonths.length ? ' • trial months left out' : '')),
      right: scope,
      rightLine: plural(view.list.length, 'department'),
      badge: ''
    },
    meta: {
      title: 'Department Signals FY' + year + ' • ' + scope,
      subject: scope + ', generated on ' + fmtStamp(when),
      keywords: 'KPI, departments, FY' + year
    },
    origins: origin ? [origin] : ((S.user && S.user.origins) || ['MGI', 'TCMW']),
    stamp: fmtStamp(when),
    by: S.user ? S.user.Full_Name : '',
    quality: 0.85
  };
  var stage = null;
  S.pdfBusy = true;
  pdfBusy('Loading the PDF tools', 0, 0);
  loadPdfLibs()
    .catch(function () {
      throw new Error('The PDF tools could not be loaded. Check your connection and try again.');
    })
    .then(function (libs) {
      var blocks = deptPdfBlocks(view);
      stage = document.createElement('div');
      stage.id = 'pdf-stage';
      stage.className = 'pdf-stage';
      document.body.appendChild(stage);
      pdfBusy('Laying out the pages', 0, 0);
      return rptLayout(stage, ctx, blocks).then(function (sheets) {
        pdfFinishSheets(sheets);
        return pdfRender(libs, sheets, ctx, deptPdfFileName(scope, when));
      });
    })
    .then(function () { toast('PDF downloaded.', 'success'); })
    .catch(function (err) {
      toast(err && err.message ? err.message : 'The PDF could not be prepared. Try again.', 'error');
    })
    .then(function () {
      if (stage) stage.remove();
      pdfBusy(null);
      S.pdfBusy = false;
    });
}
