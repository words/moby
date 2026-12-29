const assert = require('assert')
let analytics

before(function () {
  return import('../cloudflare/analytics.js').then(function (mod) {
    analytics = mod
  })
})

describe('cloudflare analytics', function () {
  it('labels a browser as a person', function () {
    assert.equal(
      analytics.classifyVisitor('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'),
      'person'
    )
  })

  it('labels Googlebot as a search crawler', function () {
    assert.equal(
      analytics.classifyVisitor('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'),
      'search-crawler'
    )
  })

  it('labels ChatGPT and other answer-engine agents', function () {
    assert.equal(analytics.classifyVisitor('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot'), 'answer-agent')
    assert.equal(analytics.classifyVisitor('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)'), 'answer-agent')
    assert.equal(analytics.classifyVisitor('Mozilla/5.0 (compatible; ClaudeBot/1.0; +https://www.anthropic.com)'), 'answer-agent')
    assert.equal(analytics.classifyVisitor('Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)'), 'answer-agent')
  })

  it('labels curl and empty user agents as bots or unknown', function () {
    assert.equal(analytics.classifyVisitor('curl/8.7.1'), 'bot')
    assert.equal(analytics.classifyVisitor(''), 'unknown')
  })

  it('classifies referrers', function () {
    assert.equal(analytics.classifyReferrer('', 'moby-thesaurus.org'), 'none')
    assert.equal(analytics.classifyReferrer('https://moby-thesaurus.org/dog', 'moby-thesaurus.org'), 'internal')
    assert.equal(analytics.classifyReferrer('https://www.google.com/search?q=dog', 'moby-thesaurus.org'), 'search')
    assert.equal(analytics.classifyReferrer('https://chatgpt.com/', 'moby-thesaurus.org'), 'answer')
    assert.equal(analytics.classifyReferrer('https://www.perplexity.ai/search', 'moby-thesaurus.org'), 'answer')
    assert.equal(analytics.classifyReferrer('https://news.ycombinator.com/', 'moby-thesaurus.org'), 'external')
  })

  it('reuses a session cookie and creates one when missing', function () {
    const existing = analytics.readSession('moby_sid=abc123; other=1')
    assert.equal(existing.id, 'abc123')
    assert.equal(existing.created, false)

    const created = analytics.readSession('')
    assert.equal(created.created, true)
    assert.match(created.id, /^[0-9a-f-]{36}$/)
  })

  it('builds a visit event from the request', function () {
    const request = new Request('https://moby-thesaurus.org/search?q=dog', {
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        referer: 'https://www.google.com/',
        cookie: 'moby_sid=session-1'
      }
    })
    const event = analytics.visitEvent(request, { action: 'search', word: 'dog', found: true })
    assert.equal(event.sessionId, 'session-1')
    assert.equal(event.action, 'search')
    assert.equal(event.word, 'dog')
    assert.equal(event.visitor, 'search-crawler')
    assert.equal(event.referrerClass, 'search')
    assert.equal(event.referrerHost, 'www.google.com')
    assert.deepEqual(event.point.indexes, ['session-1'])
    assert.equal(event.point.blobs[2], 'search')
    assert.equal(event.point.blobs[6], 'search-crawler')
  })
})
