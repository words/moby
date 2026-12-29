const assert = require('assert')
let handle

before(function () {
  return import('../cloudflare/handler.js').then(function (mod) {
    handle = mod.handle
  })
})

const store = {
  search: function (term) {
    const key = String(term || '').toLowerCase()
    if (key === 'dog') return ['hound', 'pup', 'paw']
    if (key === 'a cappella') return ['abbandono', 'trillando']
    if (key === 'smaragdine') return ['green']
    return []
  },
  reverseSearch: function (term) {
    const key = String(term || '').toLowerCase()
    if (key === 'smaragdine') return ['grassy', 'verdant']
    if (key === 'hound') return ['dog']
    return []
  }
}

function get (path) {
  return handle(new Request('https://moby-thesaurus.org' + path), store)
}

describe('cloudflare handler', function () {
  it('renders the homepage and search form', async function () {
    const response = await get('/')
    const html = await response.text()
    assert.equal(response.status, 200)
    assert.match(html, /<title>Moby Thesaurus<\/title>/)
    assert.match(html, /placeholder="Find synonyms"/)
    assert.match(html, /action="\/search"/)
    assert.match(html, /Welcome to/)
    assert.match(html, /href="\/weird"/)
  })

  it('redirects /search?q= to the word path', async function () {
    const response = await get('/search?q=dog')
    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), '/dog')
  })

  it('redirects a multi-word search to an encoded path', async function () {
    const response = await get('/search?q=a%20cappella')
    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), '/a%20cappella')
  })

  it('renders synonyms for a word', async function () {
    const response = await get('/dog')
    const html = await response.text()
    assert.equal(response.status, 200)
    assert.match(html, /Synonyms for 'dog'/)
    assert.match(html, /3&nbsp;synonyms for/)
    assert.match(html, />hound</)
    assert.match(html, /href="\/hound"/)
    assert.doesNotMatch(html, /href="\/search\?q=hound"/)
    assert.doesNotMatch(html, /wordnerd\.fun/)
    assert.doesNotMatch(html, /class="banner"/)
  })

  it('matches a word regardless of case', async function () {
    const response = await get('/DOG')
    const html = await response.text()
    assert.match(html, />hound</)
    assert.doesNotMatch(html, /No entry for/)
  })

  it('renders See Also results', async function () {
    const response = await get('/smaragdine')
    const html = await response.text()
    assert.match(html, /See Also:/)
    assert.match(html, />verdant</)
    assert.match(html, />grassy</)
  })

  it('renders a multi-word headword', async function () {
    const response = await get('/a%20cappella')
    const html = await response.text()
    assert.match(html, /abbandono/)
    assert.doesNotMatch(html, /No entry for/)
  })

  it('renders a missing entry', async function () {
    const response = await get('/doggg')
    const html = await response.text()
    assert.equal(response.status, 200)
    assert.match(html, /No entry for doggg/)
  })

  it('escapes HTML in the query', async function () {
    const response = await get('/' + encodeURIComponent('<script>'))
    const html = await response.text()
    assert.doesNotMatch(html, /<script>/)
    assert.match(html, /No entry for &lt;script&gt;/)
  })
})
