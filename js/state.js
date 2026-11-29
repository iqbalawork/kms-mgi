'use strict';

var S = {
  user:        null,
  view:        null,
  token:       '',
  pwForced:    false,
  pwNik:       '',
  loading:     0,
  loadTimer:   null,
  accountWired: false,

  dashboard:   null,
  pendingFiles: {},
  empRole: '',
  empHistoryOpen: false,
  empMonth:    null,
  monthStates: null,
  periodPickWired: false,
  justSubmitted: '',

  employees:   [],
  overview:    null,
  mapTab:      'unassigned',
  bulk:        null,
  mapping:     null,
  assigned:    [],
  available:   [],
  catalogue:   [],
  collapsed:   {},
  editingKpi:  null,
  batchSeq:    0,
  pendingProceed: null,
  history:     [],
  historyOpen: false,
  switcherWired: false,
  catOpen:     {},
  catQuery:    '',
  catAuto:     false,
  categories:  null,
  catDraft:    null,

  summary:     null,
  sumFilter:   'all',
  sumPage:     1,
  PAGE_SIZE:   25,
  periods:     [],
  periodBusy:  {},
  searchTimer: null,
  sumView:     'monthly',
  sumYear:     null,
  sumJump:     null,
  sumPick:     null,
  sumSort:     null,
  annSort:     null,
  evalSort:    null,
  reminderNiks: [],
  allowChange: null,
  submitConfirm: null,
  help:        { open: false, topic: '', note: '', roleKey: '' },
  tip:         null,
  pointsGoOpen: false,
  helpWired:   false,
  helpScrollWired: false,
  dashJumps:   [],
  annual:      null,
  annPage:     1,
  ANN_PAGE_SIZE: 25,
  settingsTab: 'periods',
  settingsLoaded: {},
  inflight:    {},
  prefetch:    {},
  bands:       null,
  bandData:    null,
  bandDraft:   null,
  adminAccess: null,
  adminQuery:  '',
  adminChange: null,
  empView:     'monthly',
  masterList:  [],
  masterMeta:  null,
  masterOpen:  {},
  masterBusy:  {},
  mkView:      'library',
  kpiHealth:   null,
  kpiHealthYear: null,
  healthSort:  null,
  upload:      null,
  scripts:     {},
  reports:     {},
  report:      null,
  reportTab:   'matrix',
  deepOpen:    {},
  dash:        null,
  dashYear:    null,
  dashGroup:   null,
  charts:      {},
  chartTheme:  false,
  evaluation:  null,
  evalYear:    null,
  evalPage:    1,
  evalTab:     'scorecards',
  recAll:      {},
  EVAL_PAGE_SIZE: 25,
  evalTimer:   null,
  evalEdit:    null,
  evalUpload:  null,
  evalUploadOpen: null,
  perfSettings: null,
  perfYear:    null,
  perfDraft:   null,
  perfRules:   null,
  pdfBusy:     false,
  reportAccess: null,
  access:      null,
  themes:      null,
  themeYear:   null,
  mapYear:     null,
  periodYear:  null,
  periodConfirm: null,
  fiscal:      null,
  fiscalSwitch: null,
  masterYearPick: null,
  pinFrame:    0
};

var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
              'July', 'August', 'September', 'October', 'November', 'December'];

var VIEW_TITLES = {
  'dashboard':   'Dashboard',
  'my-kpis':     'My KPIs',
  'master-kpis': 'Master KPIs',
  'mapping':     'Mapping KPI',
  'summary':     'Summary Report',
  'evaluation':  'Performance Evaluation',
  'settings':    'System Settings',
  'guide':       'Guide'
};

var WORKSPACE_NAV = [
  { id: 'my-kpis', icon: 'fact_check', label: 'My KPIs' },
  { id: 'guide',   icon: 'menu_book',  label: 'Guide' }
];

var CATEGORY_META = [
  { key: 'Division',   icon: 'account_tree', hint: 'Top-level group' },
  { key: 'Department', icon: 'apartment',    hint: 'Unit within a division' },
  { key: 'Position',   icon: 'badge',        hint: 'Job title that owns KPIs' }
];

var LABEL_OPTIONS = ['Increase', 'Decrease', 'Binary'];
var DURATION_OPTIONS = ['Monthly', 'Quarterly'];

var LONG_REALIZATION = 13;

var SLOW_SUBMIT_MS = 8000;

var SUBMIT_CHANGES = 1;

var CUTOFF_DAY = 3;

var PERF_COMPONENTS = [
  { key: 'kpi',        label: 'Avg KPI',    field: '',                 hint: 'Automatic, from monthly KPI submissions' },
  { key: 'kbi',        label: 'KBI',        field: 'KBI_Score',        hint: 'Entered by Admin / HR' },
  { key: 's360',       label: '360',        field: 'Score_360',        hint: 'Entered by Admin / HR' },
  { key: 'discipline', label: 'Discipline', field: 'Discipline_Score', hint: 'Entered by Admin / HR' }
];

var GRADES = ['A', 'B', 'C', 'D', 'E'];

var GLOSSARY = {
  index:        { title: 'Role index',
                  body: 'Your score for this role in the month, from 0 to 100. Each KPI adds Weight (%) x Tier score in points, so a KPI weighted 30% at tier 0.8 adds 30 x 0.8 = 24 points. The role index is the total.',
                  guide: 'guide-calc' },
  status:       { title: 'Achievement and tier',
                  body: 'Achievement compares your realization with the target as a percentage. The tier score from 0.2 to 1.0 next to it is what counts: it gives the points this KPI adds to your role index. The chip color follows the tier: dark green 1.0, light green 0.8, yellow 0.6, orange 0.4, and red 0.2.',
                  guide: 'guide-tiers' },
  target:       { title: 'Target direction',
                  body: 'Higher is better: reach the target or go above it. Lower is better: stay at or below the target. Must match target: only the exact target scores 1.0. A strict target scores 1.0 only when you beat it, and meeting it exactly scores 0.8.',
                  guide: 'guide-tiers' },
  roles:        { title: 'Home and additional roles',
                  body: 'The home role is the main position of a person. An additional role is another position they also hold. Each role has its own KPIs, is submitted on its own, and gets its own index.' },
  tier:         { title: 'Tier score',
                  body: 'A score from 0.2 to 1.0 for each KPI in a month. 1.0 means the target was met. Each tier step further from the target lowers it by 0.2, down to 0.2.',
                  guide: 'guide-tiers' },
  'tier-step':  { title: 'Tier step',
                  body: 'How far the result can move before the tier score changes by 0.2. With a target of 100 and a step of 10 on a Higher is better KPI, a result from 90 to just under 100 scores 0.8.',
                  guide: 'guide-tiers' },
  'index-score': { title: 'Points',
                  body: 'The points this KPI adds to the role index in a month: Weight (%) x Tier score. The most it can add is its weight.',
                  guide: 'guide-calc' },
  'kpi-months': { title: 'KPI months',
                  body: 'Months with a submitted role index that count toward the year. The trial month at the start of the year is left out.' },
  'avg-kpi':    { title: 'Avg KPI Score',
                  body: 'The average of the monthly role index over the counted months. It is the KPI part of the Performance Score.',
                  guide: 'guide-performance' },
  kbi:          { title: 'KBI (Key Behaviour Indicator)',
                  body: 'A measurable action or observable behaviour that drives the desired outcomes and reflects the company culture. HR scores it from 0 to 100.',
                  guide: 'guide-performance' },
  s360:         { title: '360 Evaluation',
                  body: 'A review that gathers input on your behaviour, skills, and impact at work from several people who work around you. It is scored from 0 to 100.',
                  guide: 'guide-performance' },
  discipline:   { title: 'Discipline',
                  body: 'Reflects attendance over the year: how often and how late someone arrives, and how many days they are absent, with or without a valid reason. HR scores it from 0 to 100.',
                  guide: 'guide-performance' },
  final:        { title: 'Performance Score and Grade',
                  body: 'Your result for the year. Each part (KPI, KBI, 360, and Discipline) is multiplied by its weight and added up to a score out of 100. The score sets your grade, from A to E.',
                  guide: 'guide-performance' },
  sp:           { title: 'SP (Surat Peringatan)',
                  body: 'A formal warning letter. SP1 is the first level, SP2 the second, and SP3 the final one. It is recorded next to your yearly result and does not change the score.' },
  grade:        { title: 'Grade',
                  body: 'Set by the Performance Score, using the ranges in System Settings > Performance Scoring. A is the highest grade and E the lowest.' },
  label:        { title: 'Label',
                  body: 'How the realization is compared with the target. Increase: Higher is better. Decrease: Lower is better. Binary: Must match target, so only the exact target scores 1.0 and any other value scores 0.2. Employees see the names after the colon.',
                  guide: 'guide-tiers' },
  duration:     { title: 'Duration',
                  body: 'How often the KPI is due. Monthly KPIs are filled every month. Quarterly KPIs are filled in March, June, September, and December, and score tier 1.0 automatically in the months between.' },
  multiplier:   { title: 'Multiplier (tier step)',
                  body: 'How far the result can move before the tier score changes by 0.2. Employees see it as Tier step. With a target of 100 and a multiplier of 10 on an Increase KPI, a result from 90 to just under 100 scores 0.8.',
                  guide: 'guide-tiers' },
  'target-b':   { title: 'Target is B (strict target)',
                  body: 'Yes: the tier score is 1.0 only when the result beats the target, and meeting it exactly scores 0.8. No: meeting the target scores 1.0. Employees see it as Strict target.',
                  guide: 'guide-tiers' },
  holders:      { title: 'Holders and submissions',
                  body: 'Holders are the people who have this KPI in their mapping. Submissions are the scored months counted for it, without the trial month and the automatic 1.0 of off-cycle quarters.' },
  'tier-share': { title: 'Share at the top and bottom tier',
                  body: 'The share of submissions that land at the tier set for Easy (usually 1.0) and at the tier set for Unrealistic (usually 0.2). The thresholds are in System Settings > KPI Health.' },
  'avg-tier':   { title: 'Average tier',
                  body: 'The average tier score of the counted months. 1.0 means every month met the target.' },
  ytd:          { title: 'YTD average',
                  body: 'The average role index from February to the latest month that is already due (year to date). The trial month, January, is left out.' },
  completion:   { title: 'Completion rate',
                  body: 'The share of due monthly scorecards that were submitted, from February to the latest month that is already due. The trial month is left out.' },
  latest:       { title: 'Latest month',
                  body: 'The average role index of the most recent month with scores. Gap to YTD shows how many points it sits above or below the YTD average.' },
  'months-ahead': { title: 'Months ahead',
                  body: 'Among the months both people submitted, the number of months each one scored higher. Months with the same score count as even.' },
  trend:        { title: 'Trend',
                  body: 'Points gained or lost a month, from a straight line through the months both people submitted. A positive number means improving.' },
  'on-target':  { title: 'On target',
                  body: 'For each person, the months in which the realization met the target, out of the months scored for this KPI.' },
  gap:          { title: 'Gap',
                  body: 'The difference in points a month between the two people on this KPI: its weight times the difference in average tier. A positive gap favours A.' },
  'tier-position': { title: 'Position within the tier',
                  body: 'Where each realization sits between the start of its tier and the next tier up. Near next tier: close to moving up. Barely holding: close to dropping a tier. Mid tier: in between. Top tier and Lowest tier: already at 1.0 or 0.2.' },
  'no-changes': { title: 'No Changes Left',
                  body: 'Employees who have used every change allowed for this month. Only HR / Admin can allow another change.' },
  'legacy-evidence': { title: 'Combined evidence (legacy)',
                  body: 'An older single file that covers every role of this employee for the month, uploaded before evidence was kept per role.' },
  'role-group': { title: 'Role group status',
                  body: 'Active weight is the total weight of the active KPIs in this role, and it should be 100%. Partly active means some KPIs in the group are switched off. Used by shows how many employee mappings use this role group.' },
  'score-per-kpi': { title: 'Score per KPI',
                  body: 'Each chip is one KPI of the role, in the order of the role list (K1, K2, and so on). The number is its tier score, from 0.2 to 1.0. A lock means the KPI is off-cycle that month.' },
  'points-lost': { title: 'Points lost',
                  body: 'The points a KPI costs in an average counted month: Weight (%) x (1 - Tier score). Added together they equal 100 minus the Avg KPI Score, so the top of the list is where improvement counts most.' },
  periods:      { title: 'Period states',
                  body: 'Open: employees can submit or change the month until the cut-off shown. Closed: the month was opened, but its cut-off has passed. Locked: the month is not open. Reopened: opened again after its regular cut-off. Early: opened before the month has started.' }
};

var LABEL_META = {
  Increase: { short: 'Higher is better',  icon: 'trending_up',   text: 'text-emerald-700', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  Decrease: { short: 'Lower is better',   icon: 'trending_down', text: 'text-sky-700',     tone: 'bg-sky-50 text-sky-700 border-sky-200' },
  Binary:   { short: 'Must match target', icon: 'task_alt',      text: 'text-violet-700',  tone: 'bg-violet-50 text-violet-700 border-violet-200' }
};

var HEALTH_FLAGS = {
  hard:    { label: 'Unrealistic',     pill: 'pill-danger',  text: 'text-status-danger',  icon: 'trending_down',   order: 0, caption: 'Most results land at tier 0.2' },
  easy:    { label: 'Easy',            pill: 'pill-warning', text: 'text-status-warning', icon: 'trending_up',     order: 1, caption: 'Most results land at tier 1.0' },
  healthy: { label: 'Healthy',         pill: 'pill-success', text: 'text-status-success', icon: 'check_circle',    order: 2, caption: 'Results spread across the tiers' },
  thin:    { label: 'Not enough data', pill: 'pill-neutral', text: 'text-text-muted',     icon: 'hourglass_empty', order: 3, caption: 'Too few submissions to judge' }
};

var HEALTH_ORDER = ['hard', 'easy', 'healthy', 'thin'];

var FLAG_COLORS = { best: '#10B981', weakest: '#EF4444', normal: '#94A3B8', hover: '#64748B' };

var DD_INDEX_COLOR = '#4F46E5';

var GRADE_TINTS = {
  A: 'border-emerald-200 bg-emerald-50/70',
  B: 'border-blue-200 bg-blue-50/70',
  C: 'border-amber-200 bg-amber-50/70',
  D: 'border-orange-200 bg-orange-50/70',
  E: 'border-red-200 bg-red-50/70'
};

var GRADE_COLORS = { A: '#10B981', B: '#3B82F6', C: '#F59E0B', D: '#F97316', E: '#EF4444' };

var BAND_META = {
  success: { label: 'Excellent',       icon: 'workspace_premium', hex: '#10B981' },
  info:    { label: 'Good',            icon: 'thumb_up',          hex: '#3B82F6' },
  danger:  { label: 'Needs Attention', icon: 'flag',              hex: '#EF4444' }
};

var FISCAL_STATES = {
  ok:   { icon: 'check_circle', tone: 'text-status-success' },
  warn: { icon: 'error',        tone: 'text-status-warning' },
  todo: { icon: 'cancel',       tone: 'text-status-danger' },
  info: { icon: 'info',         tone: 'text-text-muted' }
};


var WA_PATH = 'M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm.01 1.67c2.2 0 4.26.86 5.82 2.42a8.2 8.2 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.19 8.19 0 0 1-1.26-4.38c.01-4.54 3.7-8.24 8.25-8.24zM8.53 7.33c-.16 0-.43.06-.66.31-.22.25-.87.86-.87 2.07 0 1.22.89 2.39 1 2.56.14.17 1.76 2.67 4.25 3.73.59.27 1.05.42 1.41.53.59.19 1.13.16 1.56.1.48-.07 1.46-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.07-.1-.23-.16-.48-.27-.25-.14-1.47-.74-1.69-.82-.23-.08-.37-.12-.56.12-.16.25-.64.81-.78.97-.15.17-.29.19-.53.07-.26-.13-1.06-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.12-.24-.01-.39.11-.5.11-.11.27-.29.37-.44.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.11-.56-1.35-.77-1.84-.2-.48-.4-.42-.56-.43-.14 0-.3-.01-.47-.01z';

var HELP_VIEWS = { 'my-kpis': true, 'guide': true };
var PHONE_QUERY = '(max-width: 767px)';
var PHONE_VIEWS = { 'my-kpis': true, 'guide': true, 'settings': true };

var HELP_TOPICS = [
  { key: 'question', icon: 'help',      label: 'Ask a question',      field: 'Your question',    hint: 'e.g. How is the Achievement % calculated?',                need: 'Write your question first.' },
  { key: 'bug',      icon: 'report',    label: 'Report a problem',    field: 'What went wrong?', hint: 'e.g. My target looks wrong, or the upload stops halfway.', need: 'Describe the problem first.' },
  { key: 'change',   icon: 'lock_open', label: 'Need another change', field: 'Anything to add?', hint: 'e.g. I need to fix the value of one KPI.',                  need: '' }
];

var HELP_NOTE_MIN = 5;

var HELP_NOTE_MAX = 600;

var HELP_CHAT_ID = {
  months: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  hello: 'Halo {name}! ^_^',
  who: 'Nama: {who} (NIK {nik})',
  role: 'Jabatan: {role}',
  place: 'Halaman: {place}',
  thanks: 'Makasih ya!',
  general: 'Ada yang mau aku tanyain nih :)',
  changeFor: 'Jatah ubah aku buat {role} di {month} udah habis nih. Boleh minta 1 kesempatan lagi? ^^',
  topics: {
    question: ['Pertanyaan', ''],
    bug: ['Laporan masalah', ''],
    change: ['Minta tambahan perubahan', 'Aku butuh kesempatan ubah lagi atau periodenya dibuka ulang. Boleh dibantu? ^^']
  }
};


var MONTH_STATES = {
  done:       { label: 'Submitted',     icon: 'check_circle',           pill: 'pill-success', dot: 'bg-status-success' },
  progress:   { label: 'In progress',   icon: 'pending',                pill: 'pill-info',    dot: 'bg-status-info' },
  todo:       { label: 'To do',         icon: 'radio_button_unchecked', pill: 'pill-warning', dot: 'bg-status-warning' },
  incomplete: { label: 'Incomplete',    icon: 'error',                  pill: 'pill-danger',  dot: 'bg-status-danger' },
  missed:     { label: 'Not submitted', icon: 'cancel',                 pill: 'pill-danger',  dot: 'bg-status-danger' },
  locked:     { label: 'Not open yet',  icon: 'lock',                   pill: 'pill-neutral', dot: 'bg-slate-300' },
  none:       { label: 'No KPIs due',   icon: 'remove',                 pill: 'pill-neutral', dot: 'bg-slate-300' }
};

var MONTH_DUE = { done: true, progress: true, todo: true, incomplete: true, missed: true };

var HERO_HEADS = {
  todo:   { icon: 'schedule',   tone: 'text-slate-500' },
  done:   { icon: 'task_alt',   tone: 'text-status-success' },
  locked: { icon: 'lock',       tone: 'text-slate-400' },
  closed: { icon: 'event_busy', tone: 'text-slate-400' },
  none:   { icon: 'inbox',      tone: 'text-slate-400' }
};

var PIN_TABLES = [
  { key: 'sum',  bar: 'sum-filter-bar' },
  { key: 'ann',  bar: 'sum-filter-bar' },
  { key: 'eval', bar: 'eval-filter-bar' },
  { key: 'mkh',  bar: 'mkh-filter-bar' },
  { key: 'dpt',  bar: 'sum-filter-bar' }
];

var SP_OPTIONS = ['', 'SP1', 'SP2', 'SP3'];

var REMARKS_MAX = 500;

var EVAL_COLS = 9;

var REC_MIN_MONTHS = 6;

var EVAL_TEMPLATE_HEADERS = ['Year', 'NIK', 'Full Name', 'Position', 'Department', 'Avg KPI', 'KBI Score', '360 Score', 'Discipline Score', 'SP Level', 'Remarks SP'];
var EVAL_UPLOAD_HEADERS = ['Year', 'NIK', 'Position', 'Department', 'KBI Score', '360 Score', 'Discipline Score', 'SP Level', 'Remarks SP'];
var EVAL_UPLOAD_KEYS = ['Year', 'NIK', 'Position', 'Department', 'KBI_Score', 'Score_360', 'Discipline_Score', 'SP_Level', 'Remarks_SP'];

var UPLOAD_HEADERS = ['Year', 'Division', 'Department', 'Position', 'KPI Name', 'Metrics', 'Target', 'Unit', 'Weight', 'Label', 'Duration', 'Multiplier', 'Target_is_B'];
var UPLOAD_KEYS = ['Year', 'Division', 'Department', 'Position', 'KPI_Name', 'Metrics', 'Target', 'Unit', 'Weight', 'Label', 'Duration', 'Multiplier', 'Target_Is_B'];

var TOKEN_KEY = 'mgi_kpi_session';

var BOOT_CACHE_KEY = 'mgi_kpi_boot';

var BOOT_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

var AUTH_LOST = /Please sign in to continue|session has expired/;

var BUSY_LOCK = /system is busy/i;

var TRANSIENT = /too many simultaneous|invoked too many times in a short time|timed out|server error occurred|service error|backend error|internal error|networkerror|connection failure/i;

var DAILY_QUOTA = /for one day/i;

var BUSY_RETRIES = 2;

var READ_RETRIES = 3;

var RETRY_BASE_MS = 1500;

var PREFETCH_TTL_MS = 60000;

var READ_FNS = {
  bootstrap: 1, getCurrentUser: 1, getDashboardData: 1, getEmployeeDashboardData: 1, getPerformanceReport: 1,
  getAdminSummary: 1, getAnnualRecap: 1, getPeriodSettings: 1, getMasterCatalog: 1, getMappingOverview: 1,
  getMappingForEmployee: 1, getCategories: 1, getRatingBands: 1, getAdminAccess: 1, getPerformanceEvaluation: 1,
  getPerformanceSettings: 1, getPerformanceRules: 1, getReportAccess: 1, getYearThemes: 1, getFiscalYear: 1,
  getKpiHealth: 1
};

var FORGOT_COOLDOWN_MS = 60000;

var DEPT_TAGS = {
  targets:     { label: 'Target calibration', icon: 'tune',          hint: 'Review the targets with the department head before anything else.' },
  capability:  { label: 'Capability',         icon: 'menu_book',     hint: 'Training or a clear SOP for the KPIs most people miss.' },
  consistency: { label: 'Consistency',        icon: 'balance',       hint: 'Results differ widely in one role. Pair strong and weak performers and align the way of working.' },
  capacity:    { label: 'Capacity review',    icon: 'groups',        hint: 'Check the workload with the department head. This is not a headcount number.' },
  stretch:     { label: 'Ready to stretch',   icon: 'trending_up',   hint: 'Raise the targets or add responsibilities, and look for promotion candidates.' },
  discipline:  { label: 'Discipline',         icon: 'event_busy',    hint: 'Results are fine but months are missed. Agree on submitting on time with the department head.' },
  behaviour:   { label: 'Behaviour',          icon: 'group',         hint: 'KPI results are fine while KBI or 360 lag. Soft skill or leadership development.' },
  falling:     { label: 'Falling',            icon: 'trending_down', hint: 'Results drop month after month. Ask what changed.' }
};

var DEPT_RULES_FALLBACK = {
  MIN_PEOPLE: 1, SMALL_TEAM: 4, MIN_MONTHS: 3, WEAK_SHARE: 50, WEAK_TIER: 0.4, SPREAD: 25, SPREAD_MIN: 3,
  BELOW_GOOD: 60, SECOND_ROLES: 2, BROAD_WEAK: 75, TARGET_SHARE: 25, EASY_SHARE: 25,
  SUBMIT_PCT: 80, BEHAVIOUR_GAP: 10, BEHAVIOUR_MIN: 3, FALL_SLOPE: -1, FALL_MONTHS: 4
};

var DEPT_CHIP_LIMIT = 6;

var RG_FIRST_COL = '14rem';
var RG_THREE_TEXT = [RG_FIRST_COL, '35%', ''];
var RG_LABEL_PILL = [RG_FIRST_COL, '9rem', ''];
var RG_MATRIX = [RG_FIRST_COL, { w: '', center: true }, { w: '', center: true }, { w: '', center: true }];

var DEPT_TAG_ORDER = ['targets', 'capability', 'consistency', 'capacity', 'stretch', 'discipline', 'behaviour', 'falling'];

var AUTH_SCREENS = ['app-loading', 'app-denied', 'app-login', 'app-password', 'app-shell'];
