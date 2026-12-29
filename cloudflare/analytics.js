const ANSWER_AGENTS = [
  'chatgpt-user',
  'gptbot',
  'oai-searchbot',
  'claudebot',
  'claude-user',
  'anthropic-ai',
  'perplexitybot',
  'perplexity-user',
  'google-extended',
  'applebot-extended',
  'bytespider',
  'amazonbot',
  'meta-externalagent',
  'cohere-ai'
]

const SEARCH_CRAWLERS = [
  'googlebot',
  'bingbot',
  'duckduckbot',
  'baiduspider',
  'yandexbot',
  'applebot',
  'slurp'
]

const SEARCH_HOSTS = [
  'google.',
  'bing.com',
  'duckduckgo.com',
  'search.yahoo.com',
  'search.brave.com',
  'ecosia.org',
  'baidu.com'
]

const ANSWER_HOSTS = [
  'chatgpt.com',
  'chat.openai.com',
  'openai.com',
  'perplexity.ai',
  'claude.ai',
  'anthropic.com',
  'gemini.google.com',
  'copilot.microsoft.com',
  'you.com',
  'phind.com'
]

function includesAny (value, needles) {
  return needles.some(function (needle) {
    return value.includes(needle)
  })
}

export function classifyVisitor (userAgent) {
  const ua = String(userAgent || '').toLowerCase()
  if (!ua) return 'unknown'
  if (includesAny(ua, ANSWER_AGENTS)) return 'answer-agent'
  if (includesAny(ua, SEARCH_CRAWLERS)) return 'search-crawler'
  if (/\b(bot|crawler|spider|crawl)\b/.test(ua) || includesAny(ua, ['curl/', 'wget/', 'python-requests', 'scrapy'])) {
    return 'bot'
  }
  if (ua.includes('mozilla/')) return 'person'
  return 'unknown'
}

export function referrerHost (referrer) {
  if (!referrer) return ''
  try {
    return new URL(referrer).hostname.toLowerCase()
  } catch (error) {
    return ''
  }
}

function hostMatches (host, patterns) {
  return patterns.some(function (pattern) {
    return host === pattern || host.endsWith('.' + pattern) || host.includes(pattern)
  })
}

export function classifyReferrer (referrer, requestHost) {
  const host = referrerHost(referrer)
  if (!host) return 'none'
  const current = String(requestHost || '').toLowerCase()
  if (host === current || host.endsWith('.' + current)) return 'internal'
  if (hostMatches(host, ANSWER_HOSTS)) return 'answer'
  if (hostMatches(host, SEARCH_HOSTS)) return 'search'
  if (hostMatches(host, ['twitter.com', 'x.com', 't.co', 'facebook.com', 'reddit.com'])) return 'social'
  return 'external'
}

export function readSession (cookieHeader) {
  const cookies = String(cookieHeader || '').split(';')
  for (const part of cookies) {
    const trimmed = part.trim()
    if (trimmed.startsWith('moby_sid=')) {
      const id = trimmed.slice('moby_sid='.length)
      if (id) return { id: id, created: false }
    }
  }
  return { id: crypto.randomUUID(), created: true }
}

export function sessionCookie (id, secure) {
  const parts = [
    'moby_sid=' + id,
    'Path=/',
    'Max-Age=86400',
    'HttpOnly',
    'SameSite=Lax'
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function visitEvent (request, details) {
  const url = new URL(request.url)
  const session = readSession(request.headers.get('cookie'))
  const userAgent = request.headers.get('user-agent') || ''
  const referrer = request.headers.get('referer') || ''
  const visitor = classifyVisitor(userAgent)
  const referrerClass = classifyReferrer(referrer, url.hostname)
  const host = referrerHost(referrer)
  const country = (request.cf && request.cf.country) || ''
  const word = details.word || ''
  const action = details.action
  const found = details.found ? 'yes' : 'no'

  return {
    sessionId: session.id,
    sessionCreated: session.created,
    action: action,
    word: word,
    visitor: visitor,
    referrerClass: referrerClass,
    referrerHost: host,
    point: {
      indexes: [session.id.slice(0, 96)],
      blobs: [
        url.pathname.slice(0, 500),
        word.slice(0, 200),
        action,
        host.slice(0, 200),
        referrerClass,
        userAgent.slice(0, 500),
        visitor,
        session.id,
        country,
        found
      ],
      doubles: [1]
    }
  }
}
