'use strict';

function cmpPdfReady() {
  var c = S.compare;
  if (!c || !c.a || !c.b || c.loading || c.error) return false;
  return !!(cmpSide(c.a) && cmpSide(c.b));
}

function cmpPdfButtonHtml(ready) {
  var on = !!ready && cmpPdfReady();
  return '<button type="button" id="cmp-pdf" class="btn btn-secondary !py-1.5 ml-auto whitespace-nowrap" onclick="MGI.downloadComparePdf()"' +
    (on ? ' title="Download every tab of this comparison as a PDF"' : ' disabled title="Pick two scorecards first"') + '>' +
    '<span class="material-symbols-outlined text-[18px]">picture_as_pdf</span> Download PDF</button>';
}

function pdfStatic(html) {
  return String(html || '')
    .replace(/ onclick="[^"]*"/g, '')
    .replace(/<div class="seg cmp-sticky-tabs"[^>]*><\/div>/g, '')
    .replace(/ id="cmp-/g, ' id="pdf-cmp-')
    .replace(/<details class="cmp-notes">/g, '<details class="cmp-notes" open>');
}

function cmpPdfChart(id, cfg) {
  cfg.options = cfg.options || {};
  cfg.options.animation = false;
  cfg.options.devicePixelRatio = 2;
  return { id: id, cfg: cfg };
}

function cmpEnsureContext(A, B) {
  var c = cmpState();
  var key = cmpContextKey(A, B);
  c.context = c.context || {};
  c.ctxState = c.ctxState || {};
  if (c.ctxState[key] === 'ready') return Promise.resolve();
  c.ctxState[key] = 'loading';
  return api('getCompareContext', { nik: A.sel.nik, roleKey: A.role.roleKey }, { nik: B.sel.nik, roleKey: B.role.roleKey }, activeSumYear())
    .then(function (data) {
      c.context[key] = data;
      c.ctxState[key] = 'ready';
    })
    .catch(function (err) {
      c.ctxState[key] = 'error';
      c.ctxError = err.message;
    });
}

function cmpPdfKpiRow(x) {
  var k = x.k;
  var tierCell = function (s) {
    return s ? (s.avgScore === null ? '<span class="text-text-muted">-</span>' : cmpAvgTierChip(s.avgScore)) : '<span class="pill pill-neutral !text-[11px]">Not mapped</span>';
  };
  return '<tr>' +
    '<td><span class="block font-semibold text-text-primary">' + esc(k.KPI_Name) + '</span>' +
      '<span class="block text-label-xs text-text-muted">' + esc(k.KPI_ID) + ' • ' + esc(k.Label) + ' • target ' + esc(targetLabel(k)) + (k.Unit ? ' ' + esc(k.Unit) : '') + '</span>' +
      (x.focus !== null ? '<span class="pill pill-info !text-[11px] mt-1">Same tier, different realization</span>' : '') + '</td>' +
    '<td class="text-right tabular-nums">' + num(x.weight, 1) + '%</td>' +
    '<td class="text-center">' + tierCell(x.a) + '</td>' +
    '<td class="text-center">' + tierCell(x.b) + '</td>' +
    '<td class="text-right tabular-nums">' + (x.a ? cmpRealText(k, x.a.avgReal) : '-') + '</td>' +
    '<td class="text-right tabular-nums">' + (x.b ? cmpRealText(k, x.b.avgReal) : '-') + '</td>' +
    '<td class="text-center tabular-nums whitespace-nowrap">' + (x.a ? x.a.onTarget + '/' + x.a.n : '-') + ' <span class="text-text-muted">vs</span> ' + (x.b ? x.b.onTarget + '/' + x.b.n : '-') + '</td>' +
    '<td class="text-right">' + cmpDiffHtml(x.pointGap) + '</td>' +
  '</tr>';
}

function cmpPdfFlagsHtml(flags, ctxState) {
  var c = cmpState();
  var keep = c.flagsOpen;
  var shown = c.flagsShown;
  c.flagsOpen = true;
  var html = cmpFlagsHtml(flags, ctxState);
  c.flagsOpen = keep;
  c.flagsShown = shown;
  return html;
}

function cmpPdfBlocks(A, B) {
  var mode = cmpMode(A, B);
  var ov = cmpOverview(A, B);
  var kpis = mode === 'same' ? cmpAlignKpis(A, B) : null;
  var ev = cmpEvalGap(A, B);
  var peers = [cmpPeerStanding(A, ov.months), cmpPeerStanding(B, ov.months)];
  var ctx = cmpContext(A, B);
  var ctxState = cmpContextState(A, B);
  var flags = cmpFlags(A, B, ov, kpis, ev, peers, ctx, ctxState, mode);
  var narrative = cmpNarrative(A, B, ov, kpis, ev, peers);
  var all = cmpMonths(A.data);
  var label = function (list) { return list.map(function (i) { return MONTHS[i].substring(0, 3); }); };
  var blocks = [];

  blocks.push({ html: pdfStatic(rptHead('Summary', esc(cmpPeriodLabel(ov.months))) +
    cmpSummaryHtml(A, B, ov, mode, flags, narrative) + cmpPdfFlagsHtml(flags, ctxState) + cmpStickyHtml(A, B, ov, '')) });

  var total = function (side, i) { var v = side.role.totals ? side.role.totals[i] : null; return isNum(v) ? Number(v) : null; };
  var used = all.filter(function (i) { return total(A, i) !== null || total(B, i) !== null; });
  blocks.push({ html: pdfStatic(rptHead('Overview', esc(cmpSharedLabel(ov))) + cmpOverviewPanelHtml(A, B, ov, mode, peers, 'head')) });
  blocks.push({
    html: pdfStatic(rptHead('Monthly role index', esc(cmpSharedLabel(ov))) + cmpOverviewPanelHtml(A, B, ov, mode, peers, 'trend')),
    charts: [cmpPdfChart('pdf-cmp-trend-chart', cmpLineConfig(label(used),
      used.map(function (i) { return total(A, i); }), used.map(function (i) { return total(B, i); }), A.name, B.name, null))]
  });

  blocks.push({ html: pdfStatic(rptHead('Tier mix and points lost', esc(cmpSharedLabel(ov))) + cmpOverviewPanelHtml(A, B, ov, mode, peers, 'quality')) });

  if (kpis && kpis.length) {
    blocks.push({
      title: 'KPI Deep Dive',
      sub: 'Same role: ' + esc(A.role.roleLabel) + '. Sorted by the biggest gap in points a month (weight times average tier).',
      head: '<tr><th scope="col">KPI</th><th scope="col" class="text-right">Weight</th>' +
        '<th scope="col" class="text-center">' + cmpTag('a') + ' Avg tier</th><th scope="col" class="text-center">' + cmpTag('b') + ' Avg tier</th>' +
        '<th scope="col" class="text-right">' + cmpTag('a') + ' Avg realization</th><th scope="col" class="text-right">' + cmpTag('b') + ' Avg realization</th>' +
        '<th scope="col" class="text-center">On target</th><th scope="col" class="text-right">Gap</th></tr>',
      rows: kpis.map(cmpPdfKpiRow)
    });
    kpis.forEach(function (x, n) {
      var real = function (s, i) { var cell = s ? s.byMonth[i] : null; return cell && isNum(cell.realization) ? Number(cell.realization) : null; };
      var months = all.filter(function (i) { return real(x.a, i) !== null || real(x.b, i) !== null; });
      blocks.push({
        html: pdfStatic(rptHead(x.k.KPI_Name, esc(x.k.KPI_ID + ' • KPI ' + (n + 1) + ' of ' + kpis.length)) + cmpKpiDetailHtml(A, B, x, n)),
        charts: [cmpPdfChart('pdf-cmp-kpi-' + n + '-chart', cmpLineConfig(label(months),
          months.map(function (i) { return real(x.a, i); }), months.map(function (i) { return real(x.b, i); }), A.name, B.name, x.k.Label === 'Binary' ? null : x.k.Target))]
      });
    });
  }

  blocks.push({ html: pdfStatic(rptHead('Performance Evaluation', 'FY' + esc(activeSumYear()) + ', the whole fiscal year') + cmpEvalPanelHtml(A, B, ev)) });

  var history = { html: pdfStatic(rptHead('Track Record', 'Earlier fiscal years, KPI Health, and evidence') + cmpHistoryPanelHtml(A, B, ctx, ctxState)) };
  if (ctx && ctxState === 'ready') history.charts = [cmpPdfChart('pdf-cmp-history-chart', cmpHistoryChartConfig(A, B, ctx))];
  blocks.push(history);
  return { blocks: blocks, ov: ov, mode: mode };
}

function cmpPdfFileName(A, B, when) {
  return 'FY' + activeSumYear() + '_Scorecard_Comparison_' + pdfSlug(A.sel.nik) + '_vs_' + pdfSlug(B.sel.nik) + '_' + fileStamp(when) + '.pdf';
}

function cmpPdfContext(A, B, built, when) {
  var origins = [cmpFindRow(A.sel), cmpFindRow(B.sel)].map(function (r) { return r ? r.Origin : ''; })
    .filter(function (o, i, list) { return !!o && list.indexOf(o) === i; });
  var who = A.name + ' vs ' + B.name;
  return {
    head: {
      title: 'Scorecard Comparison',
      line: esc('FY' + activeSumYear() + ' • ' + cmpPeriodLabel(built.ov.months)),
      right: who,
      rightLine: built.mode === 'same' ? 'Same role: ' + A.role.roleLabel : 'Different roles',
      badge: ''
    },
    meta: {
      title: 'Scorecard Comparison FY' + activeSumYear() + ' • ' + who,
      subject: who + ', generated on ' + fmtStamp(when),
      keywords: 'KPI, comparison, FY' + activeSumYear()
    },
    origins: origins.length ? origins : ((S.user && S.user.origins) || ['MGI', 'TCMW']),
    stamp: fmtStamp(when),
    by: S.user ? S.user.Full_Name : '',
    quality: 0.85
  };
}

function downloadComparePdf() {
  if (S.pdfBusy || !cmpPdfReady()) return;
  var c = cmpState();
  var A = cmpSide(c.a);
  var B = cmpSide(c.b);
  var when = new Date();
  var stage = null;
  var charts = [];
  S.pdfBusy = true;
  pdfBusy('Loading the track record', 0, 0);
  Promise.all([
    cmpEnsureContext(A, B),
    loadPdfLibs().catch(function () {
      throw new Error('The PDF tools could not be loaded. Check your connection and try again.');
    })
  ])
    .then(function (res) {
      var libs = res[1];
      var built = cmpPdfBlocks(A, B);
      var ctx = cmpPdfContext(A, B, built, when);
      stage = document.createElement('div');
      stage.id = 'pdf-stage';
      stage.className = 'pdf-stage';
      document.body.appendChild(stage);
      pdfBusy('Laying out the pages', 0, 0);
      return rptLayout(stage, ctx, built.blocks).then(function (sheets) {
        pdfFinishSheets(sheets);
        charts = rptDrawCharts(built.blocks);
        return pdfRender(libs, sheets, ctx, cmpPdfFileName(A, B, when));
      });
    })
    .then(function () { toast('PDF downloaded.', 'success'); })
    .catch(function (err) {
      toast(err && err.message ? err.message : 'The PDF could not be prepared. Try again.', 'error');
    })
    .then(function () {
      charts.forEach(function (ch) { ch.destroy(); });
      if (stage) stage.remove();
      pdfBusy(null);
      S.pdfBusy = false;
      if (S.sumView === 'compare') renderCompare();
    });
}
