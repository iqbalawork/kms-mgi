'use strict';

function glossaryBandText() {
  return bandRange('success') + ', ' + bandRange('info') + ', ' + bandRange('danger') + '.';
}

function glossaryWeightText(key) {
  var rules = S.perfRules;
  if (!rules || !rules.weights) return ' Its weight in the Performance Score is set for each fiscal year.';
  var w = Number(rules.weights[key]) || 0;
  return w > 0 ? ' It counts ' + num(w, 2) + '% of the Performance Score in FY' + rules.year + '.' : ' It does not count in FY' + rules.year + '.';
}

function glossaryFormulaText() {
  var rules = S.perfRules;
  var tail = ' Each part is multiplied by its weight and added up, from 0 to 100.';
  return rules && rules.weights ? 'FY' + rules.year + ': ' + perfFormulaText(rules) + '.' + tail
    : 'Avg KPI Score, KBI, 360, and Discipline, with the weights of the fiscal year.' + tail;
}

function glossaryGradeText() {
  var rules = S.perfRules;
  return rules && rules.grades
    ? 'FY' + rules.year + ': ' + gradeRanges(rules.grades).map(function (r) { return r.grade + ' ' + r.label; }).join(', ') + '.'
    : 'Ranges of the Performance Score, set for each fiscal year in System Settings > Performance Scoring.';
}

function glossaryHealthText() {
  if (!S.kpiHealth) return 'Unrealistic: most submissions at the lowest tiers. Easy: most at the top tier. Healthy: results spread. Not enough data: too few submissions. The limits are in System Settings > KPI Health.';
  var r = kpiHealthRules(S.kpiHealth);
  return 'Unrealistic: ' + r.hardPct + '% or more of submissions at tier ' + healthTierText(r.hardTier, false) + '. Easy: ' + r.easyPct + '% or more at tier ' + healthTierText(r.easyTier, true) +
    '. Not enough data: fewer than ' + plural(r.minEntries, 'submission') + '. Healthy: everything else.';
}

function glossaryMeasure(g) {
  return g.measure && g.measure.call ? g.measure() : g.measure || '';
}

function glossaryKey(key) {
  var g = GLOSSARY[key];
  return g && g.same ? g.same : key;
}

function glossaryCanSee(who) {
  return who === 'admin' ? canAdminGuide() : who === 'review' ? canReview() : true;
}

function glossaryTerms() {
  var out = Object.keys(GLOSSARY).filter(function (k) { return !GLOSSARY[k].same && glossaryCanSee(GLOSSARY[k].who); }).map(function (k) {
    var g = GLOSSARY[k];
    return { key: k, title: g.title, alias: g.alias || '', body: g.body, measure: glossaryMeasure(g), group: g.group, guide: g.guide || '', link: g.link || null };
  });
  if (canAdminGuide()) {
    var rules = (S.depts && S.depts.rules) || DEPT_RULES_FALLBACK;
    Object.keys(DEPT_TAGS).forEach(function (k) {
      out.push({ key: 'dept-' + k, title: DEPT_TAGS[k].label + ' (department signal)', alias: 'departments, signal', body: DEPT_TAGS[k].hint,
        measure: deptRuleText(k, rules), group: 'depts', guide: '', link: { tab: 'admin', id: 'ag-departments' } });
    });
  }
  return out.sort(function (a, b) { return a.title.toLowerCase() < b.title.toLowerCase() ? -1 : 1; });
}

function glossaryMatch(t, words) {
  var text = (t.title + ' ' + t.alias + ' ' + t.body + ' ' + t.measure).toLowerCase();
  return words.every(function (w) { return text.indexOf(w) > -1; });
}

function glossaryRow(t) {
  var link = t.link || (t.guide ? { tab: 'everyone', id: t.guide } : null);
  return [
    '<span id="gl-' + t.key + '" class="gl-term">' + esc(t.title) + '</span>',
    esc(t.body),
    '<span class="gl-label">How it is measured</span>' + esc(t.measure) +
      (link ? '<button type="button" class="gl-link no-print" onclick="MGI.openGuide(\'' + link.tab + '\', \'' + link.id + '\')" aria-label="Open the guide for ' + esc(t.title) + '">Open in the guide</button>' : '')
  ];
}

function renderGlossary() {
  if (!$('gl-list') || S.guideTab !== 'glossary') return;
  var all = glossaryTerms();
  var words = (S.glQuery || '').toLowerCase().split(/\s+/).filter(Boolean);
  var found = all.filter(function (t) { return glossaryMatch(t, words); });
  var groups = GLOSSARY_GROUPS.filter(function (g) { return all.some(function (t) { return t.group === g.key; }); });
  if (S.glGroup && !groups.some(function (g) { return g.key === S.glGroup; })) S.glGroup = '';
  var chip = function (key, label, n) {
    var on = (S.glGroup || '') === key;
    return '<button type="button" class="gl-chip' + (on ? ' is-active' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="MGI.setGlossaryGroup(\'' + key + '\')">' +
      esc(label) + '<span class="seg-count">' + n + '</span></button>';
  };
  $('gl-chips').innerHTML = chip('', 'All', found.length) + groups.map(function (g) {
    return chip(g.key, g.label, found.filter(function (t) { return t.group === g.key; }).length);
  }).join('');

  var shown = found.filter(function (t) { return !S.glGroup || t.group === S.glGroup; });
  $('gl-count').textContent = plural(shown.length, 'term') + (words.length ? ' found' : '');
  $('gl-list').innerHTML = shown.length
    ? groups.map(function (g) {
        var list = shown.filter(function (t) { return t.group === g.key; });
        return list.length ? '<section class="gl-group"><h3 class="text-title-md text-text-primary mb-2">' + esc(g.label) + '</h3>' +
          rgTable(['Term', 'Meaning', 'How it is measured'], RG_THREE_TEXT, list.map(glossaryRow)) + '</section>' : '';
      }).join('')
    : '<p class="gl-empty">No term matches' + (words.length ? ' "' + esc(S.glQuery.trim()) + '"' : '') + '. Try another word' + (S.glGroup ? ', or choose All' : '') + '.</p>';
}

function setGlossaryQuery(value) {
  S.glQuery = value;
  renderGlossary();
}

function setGlossaryGroup(key) {
  S.glGroup = key;
  renderGlossary();
}

function openGlossary(key) {
  key = glossaryKey(key);
  S.glQuery = '';
  S.glGroup = '';
  if ($('gl-q')) $('gl-q').value = '';
  closeTip(false);
  S.guideTab = 'glossary';
  if (S.view === 'guide') syncGuideTabs();
  else {
    go('guide');
    if (S.view === 'guide' && $('modal-host')) $('modal-host').innerHTML = '';
  }
  setTimeout(function () {
    var el = $('gl-' + key);
    if (!el || !el.scrollIntoView) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var row = el.closest ? el.closest('tr') : null;
    if (!row) return;
    row.classList.add('gl-hit');
    setTimeout(function () { row.classList.remove('gl-hit'); }, 2500);
  }, 80);
}
