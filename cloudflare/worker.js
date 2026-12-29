import { env } from 'cloudflare:workers'
import { handle } from './handler.js'
import { sessionCookie, visitEvent } from './analytics.js'
import { loadStats, renderStats, statsAuthorized } from './stats.js'

function splitJson (value) {
  if (!value) return []
  return JSON.parse(value)
}

const store = {
  async search (term) {
    if (!term) return []
    const row = await env.DB.prepare('SELECT synonyms FROM entries WHERE word = ?')
      .bind(String(term).trim().toLowerCase())
      .first()
    return row ? splitJson(row.synonyms) : []
  },
  async reverseSearch (term) {
    if (!term) return []
    const row = await env.DB.prepare('SELECT headwords FROM see_also WHERE term = ?')
      .bind(String(term).trim().toLowerCase())
      .first()
    return row ? splitJson(row.headwords) : []
  }
}

function visitDetails (request, responseHtml) {
  const url = new URL(request.url)
  const path = decodeURIComponent(url.pathname)
  if (path === '/') return { action: 'home', word: '', found: true }
  if (path === '/search') {
    return { action: 'search', word: url.searchParams.get('q') || '', found: true }
  }
  const word = path.slice(1)
  const found = !responseHtml.includes('No entry for ')
  return { action: found ? 'word' : 'miss', word: word, found: found }
}

async function recordVisit (request, response) {
  const url = new URL(request.url)
  if (url.pathname === '/stats') return response

  let html = ''
  if (response.headers.get('content-type') && response.headers.get('content-type').includes('text/html')) {
    html = await response.clone().text()
  }
  const event = visitEvent(request, visitDetails(request, html))
  if (env.VISITS) env.VISITS.writeDataPoint(event.point)

  const headers = new Headers(response.headers)
  headers.append('set-cookie', sessionCookie(event.sessionId, url.protocol === 'https:'))
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: headers
  })
}

async function handleStats (request) {
  const url = new URL(request.url)
  if (!statsAuthorized(request, env.STATS_KEY)) {
    return new Response('Not found', { status: 404 })
  }

  const days = url.searchParams.get('days') === '30' ? 30 : 1
  try {
    const report = await loadStats(env.ANALYTICS, days)
    const headers = new Headers({ 'content-type': 'text/html; charset=utf-8' })
    if (url.searchParams.get('key') === env.STATS_KEY) {
      headers.append('set-cookie', 'moby_stats=' + env.STATS_KEY + '; Path=/stats; HttpOnly; Secure; SameSite=Lax')
    }
    return new Response(renderStats(report), { headers: headers })
  } catch (error) {
    console.error(JSON.stringify({ message: 'stats query failed', error: error instanceof Error ? error.message : String(error) }))
    return new Response('Stats are not available yet.', { status: 503 })
  }
}

export default {
  async fetch (request) {
    const url = new URL(request.url)
    if (url.pathname === '/stats') return handleStats(request)
    const response = await handle(request, store)
    return recordVisit(request, response)
  }
}
