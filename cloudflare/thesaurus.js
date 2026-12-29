function normalize (term) {
  return String(term).trim().toLowerCase()
}

function union (left, right) {
  const seen = new Set()
  const result = []
  left.concat(right).forEach(function (item) {
    const key = normalize(item)
    if (!item || seen.has(key)) return
    seen.add(key)
    result.push(item)
  })
  return result
}

export function parseWords (text) {
  const entries = []
  String(text).split('\n').forEach(function (raw) {
    const line = raw.replace(/\r$/, '')
    if (!line) return
    const comma = line.indexOf(',')
    if (comma <= 0) return
    const headword = line.slice(0, comma).trim()
    const synonyms = line.slice(comma + 1).split(',').map(function (part) {
      return part.trim()
    }).filter(Boolean)
    if (!headword || synonyms.length === 0) return
    entries.push({ headword: headword, synonyms: synonyms })
  })
  return entries
}

export function buildIndex (text, findSynonyms) {
  const find = findSynonyms || function () { return [] }
  const entries = new Map()
  const mobySynonyms = new Map()
  const seeAlso = new Map()

  parseWords(text).forEach(function (entry) {
    const key = normalize(entry.headword)
    const existing = entries.get(key)
    const previous = mobySynonyms.get(key) || []
    const combined = union(previous, entry.synonyms)
    mobySynonyms.set(key, combined)
    const merged = union(combined, find(entry.headword) || []).filter(function (synonym) {
      return normalize(synonym) !== key
    })
    entries.set(key, {
      headword: existing ? existing.headword : entry.headword,
      synonyms: merged
    })
  })

  entries.forEach(function (entry, key) {
    mobySynonyms.get(key).forEach(function (synonym) {
      const synonymKey = normalize(synonym)
      const headwords = seeAlso.get(synonymKey) || []
      if (!headwords.includes(entry.headword)) headwords.push(entry.headword)
      seeAlso.set(synonymKey, headwords)
    })
  })

  return { entries: entries, seeAlso: seeAlso }
}

export function search (index, term) {
  if (!term) return []
  const entry = index.entries.get(normalize(term))
  return entry ? entry.synonyms.slice() : []
}

export function reverseSearch (index, term) {
  if (!term) return []
  const headwords = index.seeAlso.get(normalize(term))
  return headwords ? headwords.slice() : []
}
