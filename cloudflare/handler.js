function escapeHtml (value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function layout (options) {
  const q = options.q
  const title = q
    ? 'Synonyms for \'' + escapeHtml(q) + '\' in the Moby Thesaurus'
    : 'Moby Thesaurus'
  const heading = q ? '' : '<h1>moby</h1>'
  const value = q ? ' value="' + escapeHtml(q) + '"' : ''

  return '<!DOCTYPE html><html><head><title>' + title + '</title>' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="description" content="A free and open-source website for searching the largest thesaurus in the English language.">' +
    '<link href="//fonts.googleapis.com/css?family=PT+Sans:400,700" rel="stylesheet" type="text/css">' +
    '<link rel="shortcut icon" href="/images/favicon.ico" type="image/x-icon">' +
    '<link rel="apple-touch-icon" href="/images/apple-touch-icon.png">' +
    '<link rel="apple-touch-icon" sizes="57x57" href="/images/apple-touch-icon-57x57.png">' +
    '<link rel="apple-touch-icon" sizes="72x72" href="/images/apple-touch-icon-72x72.png">' +
    '<link rel="apple-touch-icon" sizes="76x76" href="/images/apple-touch-icon-76x76.png">' +
    '<link rel="apple-touch-icon" sizes="114x114" href="/images/apple-touch-icon-114x114.png">' +
    '<link rel="apple-touch-icon" sizes="120x120" href="/images/apple-touch-icon-120x120.png">' +
    '<link rel="apple-touch-icon" sizes="144x144" href="/images/apple-touch-icon-144x144.png">' +
    '<link rel="apple-touch-icon" sizes="152x152" href="/images/apple-touch-icon-152x152.png">' +
    '<link rel="stylesheet" type="text/css" href="/styles.css">' +
    '<script async defer data-domain="moby-thesaurus.org" src="https://plausible.io/js/plausible.js"></script>' +
    '<script src="/app.js"></script>' +
    '</head><body><header><section>' + heading +
    '<form method="get" action="/search">' +
    '<input name="q" id="q" type="text"' + value + ' placeholder="Find synonyms" autocapitalize="off" autocorrect="off" autofocus="autofocus" x-webkit-speech="x-webkit-speech">' +
    '</form></section></header><section>' + options.body + '</section>' +
    '<footer><script type="text/javascript">var sc_project=12448422; var sc_invisible=1; var sc_security="3ffef405"; var sc_https=1; </script>' +
    '<script type="text/javascript" src="https://www.statcounter.com/counter/counter.js" async></script>' +
    '</footer></body></html>'
}

function homeBody () {
  return '<div id="queries"></div>' +
    '<p>Welcome to <a href="http://moby-thesaurus.org">moby-thesaurus.org</a>, a free and open-source website designed to facilitate meanderings through the <a href="http://en.wikipedia.org/wiki/Moby_Project#Thesaurus">Moby Thesaurus</a>, the largest thesaurus in the English language.</p>' +
    '<p>The Moby Thesaurus is a <a href="/weird">weird</a> and <a href="/wonderful">wonderful</a> reference full of <a href="/unusual">unusual</a> and <a href="/illuminating">illuminating</a> word <a href="/relationship">relationships</a>. It was compiled by <a href="http://en.wikipedia.org/wiki/Grady_Ward">Grady Ward</a>, a software engineer, lexicographer, and Internet activist.</p>' +
    '<p>This website was built by <a href="http://zeke.sikelianos.com">Zeke Sikelianos</a>, a designer who can\'t stop making language tools like <a href="https://wordnerd.fun">wordnerd</a>, <a href="http://www.wordnik.com">wordnik</a>, <a href="http://ord.zeke.sikelianos.com">ord</a>, and <a href="http://zeke.sikelianos.com/outcasts/">outcasts</a>.</p>' +
    '<p>If you\'re a hacker, check out the <a href="https://github.com/zeke/moby#readme">command-line interface</a> to moby.</p>' +
    '<p>If you\'re on a mobile device, save this page to your home screen.</p>' +
    '<p>If you do the twitters, check out <a href="https://twitter.com/moby_thesaurus">@moby_thesaurus</a>.</p>' +
    '<p>If you like hardcore forking action, then by all means <a href="https://github.com/zeke/moby">fork</a>.</p>' +
    '<p><a href="/enjoy">Enjoy.</a></p>'
}

function list (words) {
  return '<ul class="results">' + words.map(function (word) {
    return '<li><a href="/' + encodeURIComponent(word) + '">' + escapeHtml(word) + '</a></li>'
  }).join('') + '</ul>'
}

function searchBody (q, searchResults, reverseSearchResults) {
  let body = ''

  if (searchResults.length === 0) {
    body += '<p class="weak">No entry for ' + escapeHtml(q) + '.</p>'
  } else {
    body += '<h2>' + searchResults.length + '&nbsp;synonyms for &lsquo;' + escapeHtml(q) + '&rsquo;</h2>'
    body += list(searchResults)
  }

  if (reverseSearchResults.length > 0) {
    body += '<h2>See Also:</h2>'
    body += list(reverseSearchResults)
  }

  body += '<div id="queries"></div>'
  body += '<div class="newbs-only"><p><a href="/">moby-thesaurus.org</a> is a free and open-source website for perusing Moby, the largest thesaurus in the English language<a href="/">…</a></p></div>'
  return body
}

function html (body) {
  return new Response(body, {
    headers: { 'content-type': 'text/html; charset=utf-8' }
  })
}

export async function handle (request, store) {
  const url = new URL(request.url)
  const path = decodeURIComponent(url.pathname)

  if (path === '/') {
    return html(layout({ body: homeBody() }))
  }

  if (path === '/search') {
    const q = url.searchParams.get('q')
    const location = q ? '/' + encodeURIComponent(q) : '/'
    return new Response(null, { status: 302, headers: { location: location } })
  }

  const q = path.slice(1)
  if (!q || q.includes('/')) {
    return new Response('Not found', { status: 404 })
  }

  const searchResults = await store.search(q)
  const reverseSearchResults = await store.reverseSearch(q)
  return html(layout({
    q: q,
    body: searchBody(q, searchResults, reverseSearchResults)
  }))
}
