/* Owner-only summary of the existing Hub. This file does not install triggers. */
function deskColumns_(sheet, keys) {
  if (!sheet || sheet.getLastColumn() < 1) return null;
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const index = Object.fromEntries(keys.map(function (key) { return [key, headers.indexOf(key)]; }));
  return keys.every(function (key) { return index[key] >= 0; }) ? index : null;
}

function deskEnquiries_(book) {
  const sheet = book.getSheetByName('Enquiries');
  const cols = deskColumns_(sheet, ['Record ID', 'Received', 'Name', 'Location', 'Status', 'Owner', 'Next step', 'Follow-up due']);
  if (!cols) return null;
  if (sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues()
    .filter(function (row) { return text_(row[cols['Record ID']]).trim(); })
    .map(function (row) {
      return {
        id: text_(row[cols['Record ID']]),
        at: isoCrmDate_(row[cols.Received]),
        name: text_(row[cols.Name]),
        location: text_(row[cols.Location]),
        status: text_(row[cols.Status]),
        owner: text_(row[cols.Owner]),
        next: text_(row[cols['Next step']]),
        due: isoCrmDate_(row[cols['Follow-up due']])
      };
    })
    .sort(function (a, b) { return (b.at || '').localeCompare(a.at || ''); });
}

function getDeskToday(force) {
  checkWebUser_();
  return workspaceSnapshot_('desk-today', function () {
    const book = hub_();
    const rows = deskEnquiries_(book);
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    if (!rows) return { ready: false, today: today, items: [] };
    const open = rows.filter(function (row) { return !closedCrmStatus_(row.status); });
    const due = open.filter(function (row) { return row.due && row.due.slice(0, 10) <= today; });
    const fresh = open.filter(function (row) { return normalizeCrm_(row.status) === 'new'; });
    const first = Array.from(new Map(fresh.concat(due, open).map(function (row) { return [row.id, row]; })).values());
    return { ready: true, today: today, newEnquiries: fresh.length, followUps: due.length,
      openEnquiries: open.length, items: first.slice(0, 8) };
  }, force === true);
}

function deskValue_(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
function deskDate_(value) {
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const date = text_(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
}

function deskPeriods_(dates, available, older) {
  const dayMs = 86400000;
  const zone = Session.getScriptTimeZone();
  const now = new Date();
  const through = older || Utilities.formatDate(now, zone, 'yyyy-MM-dd');
  const anchor = Date.parse(through + 'T00:00:00Z');
  return [7, 30, 90].map(function (days) {
    const beginning = new Date(anchor - (days - 1) * dayMs).toISOString().slice(0, 10);
    const preceding = new Date(anchor - (days * 2 - 1) * dayMs).toISOString().slice(0, 10);
    const sum = function (from, to, includeEnd) {
      const values=dates.filter(function (row) {
        return row.date >= from && (includeEnd ? row.date <= to : row.date < to) && row.value !== null;
      });
      if (!available || (!values.length && older)) return null;
      return values.reduce(function (total, row) { return total + row.value; }, 0);
    };
    return {days: days, current: sum(beginning, through, true), previous: sum(preceding, beginning, false), through:through};
  });
}

function getDeskInsights(force) {
  checkWebUser_();
  return workspaceSnapshot_('desk-insights', function () {
    const book = hub_();
    const enquiry = deskEnquiries_(book);
    const feed = book.getSheetByName('Insight sources');
    const traffic = book.getSheetByName('Traffic daily');
    const dashboard = book.getSheetByName('Marketing & Insights');
    const evidence = book.getSheetByName('AI checks');
    const feedRows = feed && feed.getLastRow() > 4 ? feed.getRange(5, 1, Math.min(feed.getLastRow() - 4, 12), 5).getDisplayValues() : [];
    const sources = feedRows.filter(function (row) { return row[0]; }).map(function (row) {
      return { name: row[0], checked: row[1], state: row[2], through: row[4] };
    });
    const source = name => sources.find(item => item.name === name);
    const search=source('Search Console'),analytics=source('Google Analytics 4');
    const rows = traffic && traffic.getLastRow() > 4 ? traffic.getRange(5, 1, Math.min(traffic.getLastRow() - 4, 200), 9).getValues() : [];
    const metrics = [
      { label:'Registered enquiries', periods:deskPeriods_((enquiry||[]).map(row => ({date:deskDate_(row.at),value:1})), enquiry!==null) },
      { label:'Search Console clicks', periods:deskPeriods_(rows.map(row => ({date:deskDate_(row[0]),value:deskValue_(row[1])})), Boolean(search&&search.through), deskDate_(search&&search.through)) },
      { label:'Search impressions', periods:deskPeriods_(rows.map(row => ({date:deskDate_(row[0]),value:deskValue_(row[2])})), Boolean(search&&search.through), deskDate_(search&&search.through)) },
      { label:'GA4 sessions', periods:deskPeriods_(rows.map(row => ({date:deskDate_(row[5]),value:deskValue_(row[6])})), Boolean(analytics&&analytics.through), deskDate_(analytics&&analytics.through)) },
      { label:'GA4 engaged sessions', periods:deskPeriods_(rows.map(row => ({date:deskDate_(row[5]),value:deskValue_(row[7])})), Boolean(analytics&&analytics.through), deskDate_(analytics&&analytics.through)) }
    ];
    const hubUrl = 'https://docs.google.com/spreadsheets/d/' + T.hub + '/edit#gid=';
    return { metrics:metrics,sources:sources, dashboardUrl:dashboard?hubUrl+dashboard.getSheetId():'',
      evidenceUrl:evidence?hubUrl+evidence.getSheetId():'' };
  }, force === true);
}
