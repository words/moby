function escapeHtml (value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function table (title, rows, columns) {
  const head = columns.map(function (column) {
    return '<th>' + escapeHtml(column.label) + '</th>'
  }).join('')
  const body = rows.map(function (row) {
    return '<tr>' + columns.map(function (column) {
      return '<td>' + escapeHtml(row[column.key] == null ? '' : row[column.key]) + '</td>'
    }).join('') + '</tr>'
  }).join('')
  return '<h2>' + escapeHtml(title) + '</h2><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table>'
}

export function statsAuthorized (request, secret) {
  if (!secret) return false
  const url = new URL(request.url)
  const header = request.headers.get('authorization') || ''
  const cookie = request.headers.get('cookie') || ''
  if (header === 'Bearer ' + secret) return true
  if (url.searchParams.get('key') === secret) return true
  return cookie.split(';').some(function (part) {
    return part.trim() === 'moby_stats=' + secret
  })
}

export function renderStats (report) {
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Moby stats</title>' +
    '<style>body{font-family:Georgia,serif;max-width:900px;margin:40px auto;padding:0 20px;color:#222}table{border-collapse:collapse;width:100%;margin:0 0 30px}td,th{border-bottom:1px solid #ddd;text-align:left;padding:6px 8px}h1,h2{font-weight:normal;color:#990000}</style>' +
    '</head><body><h1>Moby stats</h1>' +
    '<p>Last ' + escapeHtml(report.windowLabel) + '. Counts come from Worker requests, including agents that never run JavaScript.</p>' +
    table('Visitors', report.visitors, [{ key: 'visitor', label: 'Visitor' }, { key: 'hits', label: 'Hits' }]) +
    table('Actions', report.actions, [{ key: 'action', label: 'Action' }, { key: 'hits', label: 'Hits' }]) +
    table('Top pages', report.pages, [{ key: 'path', label: 'Path' }, { key: 'hits', label: 'Hits' }]) +
    table('Referrers', report.referrers, [{ key: 'referrer', label: 'Referrer' }, { key: 'kind', label: 'Kind' }, { key: 'hits', label: 'Hits' }]) +
    table('User agents', report.agents, [{ key: 'agent', label: 'User agent' }, { key: 'hits', label: 'Hits' }]) +
    table('Recent visits', report.recent, [
      { key: 'timestamp', label: 'Time' },
      { key: 'session', label: 'Session' },
      { key: 'action', label: 'Action' },
      { key: 'path', label: 'Path' },
      { key: 'visitor', label: 'Visitor' }
    ]) +
    '</body></html>'
}

async function query (analytics, sql) {
  const result = await analytics.query({ query: sql })
  return result.data || []
}

export async function loadStats (analytics, days) {
  const interval = days === 1 ? '1' : '30'
  const window = "timestamp >= NOW() - INTERVAL '" + interval + "' DAY"
  const dataset = 'events.analyticsEngine.moby_visits'

  const visitors = await query(analytics, 'SELECT blob7 AS visitor, COUNT(*) AS hits FROM ' + dataset + ' WHERE ' + window + ' GROUP BY visitor ORDER BY hits DESC')
  const actions = await query(analytics, 'SELECT blob3 AS action, COUNT(*) AS hits FROM ' + dataset + ' WHERE ' + window + ' GROUP BY action ORDER BY hits DESC')
  const pages = await query(analytics, 'SELECT blob1 AS path, COUNT(*) AS hits FROM ' + dataset + ' WHERE ' + window + ' GROUP BY path ORDER BY hits DESC LIMIT 25')
  const referrers = await query(analytics, 'SELECT blob4 AS referrer, blob5 AS kind, COUNT(*) AS hits FROM ' + dataset + ' WHERE ' + window + " AND blob4 != '' GROUP BY referrer, kind ORDER BY hits DESC LIMIT 25")
  const agents = await query(analytics, 'SELECT blob6 AS agent, COUNT(*) AS hits FROM ' + dataset + ' WHERE ' + window + ' GROUP BY agent ORDER BY hits DESC LIMIT 25')
  const recent = await query(analytics, 'SELECT timestamp, index1 AS session, blob3 AS action, blob1 AS path, blob7 AS visitor FROM ' + dataset + ' WHERE ' + window + ' ORDER BY timestamp DESC LIMIT 40')

  return {
    windowLabel: days === 1 ? 'day' : '30 days',
    visitors: visitors,
    actions: actions,
    pages: pages,
    referrers: referrers,
    agents: agents,
    recent: recent
  }
}
