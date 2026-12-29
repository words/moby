const assert = require('assert')
const fs = require('fs')
const path = require('path')
let thesaurus

before(function () {
  return import('../cloudflare/thesaurus.js').then(function (mod) {
    thesaurus = mod
  })
})

const fixture = [
  'dog,hound,pup,paw,wreck\r',
  'a cappella,abbandono,piano,trillando\r',
  'grassy,olive,smaragdine,verdant\r',
  'A-bomb,atomic bomb,nuclear weapon\r',
  ''
].join('\n')

function findSynonyms (term) {
  if (String(term).toLowerCase() === 'dog') return ['hound', 'canine', 'dog']
  return []
}

describe('cloudflare thesaurus index', function () {
  let index

  before(function () {
    index = thesaurus.buildIndex(fixture, findSynonyms)
  })

  describe('parse', function () {
    it('keeps a single-word headword and strips the carriage return', function () {
      const entries = thesaurus.parseWords(fixture)
      const dog = entries.find(function (entry) { return entry.headword === 'dog' })
      assert(dog)
      assert.deepEqual(dog.synonyms, ['hound', 'pup', 'paw', 'wreck'])
    })

    it('keeps a multi-word headword', function () {
      const entries = thesaurus.parseWords(fixture)
      const entry = entries.find(function (item) { return item.headword === 'a cappella' })
      assert(entry)
      assert.deepEqual(entry.synonyms, ['abbandono', 'piano', 'trillando'])
    })

    it('reads every headword line in words.txt, including multi-word headwords', function () {
      const text = fs.readFileSync(path.join(__dirname, '..', 'words.txt'), 'utf8')
      const entries = thesaurus.parseWords(text)
      assert.equal(entries.length, 30259)
      assert(entries.some(function (entry) { return entry.headword === 'a cappella' }))
      assert(entries.some(function (entry) { return entry.headword === 'abide by' }))
    })
  })

  describe('.search(word)', function () {
    it('returns Moby synonyms merged with Open Office synonyms', function () {
      const result = thesaurus.search(index, 'dog')
      assert(result.includes('hound'))
      assert(result.includes('pup'))
      assert(result.includes('paw'))
      assert(result.includes('canine'))
    })

    it('removes the search term itself from the results', function () {
      const result = thesaurus.search(index, 'dog')
      assert.equal(result.includes('dog'), false)
    })

    it('is case insensitive', function () {
      assert.deepEqual(thesaurus.search(index, 'DOG'), thesaurus.search(index, 'dog'))
      assert.deepEqual(thesaurus.search(index, 'A CAPPELLA'), thesaurus.search(index, 'a cappella'))
    })

    it('finds a multi-word headword', function () {
      const result = thesaurus.search(index, 'a cappella')
      assert(result.includes('abbandono'))
      assert(result.includes('trillando'))
    })

    it('returns an empty array for an unknown, empty, or omitted term', function () {
      assert.deepEqual(thesaurus.search(index, 'doggg'), [])
      assert.deepEqual(thesaurus.search(index, ''), [])
      assert.deepEqual(thesaurus.search(index), [])
    })

    it('treats regex characters as literal text', function () {
      assert.deepEqual(thesaurus.search(index, 'dog('), [])
      assert.deepEqual(thesaurus.search(index, '.*'), [])
    })
  })

  describe('.reverseSearch(word)', function () {
    it('includes a headword when the term is the first synonym', function () {
      assert(thesaurus.reverseSearch(index, 'abbandono').includes('a cappella'))
      assert(thesaurus.reverseSearch(index, 'hound').includes('dog'))
    })

    it('includes a headword when the term is a middle synonym', function () {
      assert(thesaurus.reverseSearch(index, 'smaragdine').includes('grassy'))
      assert(thesaurus.reverseSearch(index, 'piano').includes('a cappella'))
    })

    it('includes a headword when the term is the last synonym', function () {
      assert(thesaurus.reverseSearch(index, 'trillando').includes('a cappella'))
      assert(thesaurus.reverseSearch(index, 'wreck').includes('dog'))
      assert(thesaurus.reverseSearch(index, 'verdant').includes('grassy'))
    })

    it('is case insensitive', function () {
      assert.deepEqual(
        thesaurus.reverseSearch(index, 'SMARAGDINE'),
        thesaurus.reverseSearch(index, 'smaragdine')
      )
    })

    it('returns an empty array for an unknown, empty, or omitted term', function () {
      assert.deepEqual(thesaurus.reverseSearch(index, 'xkoiusdfdslkmm'), [])
      assert.deepEqual(thesaurus.reverseSearch(index, ''), [])
      assert.deepEqual(thesaurus.reverseSearch(index), [])
    })

    it('treats regex characters as literal text', function () {
      assert.deepEqual(thesaurus.reverseSearch(index, '.*'), [])
      assert.deepEqual(thesaurus.reverseSearch(index, 'dog('), [])
    })
  })
})
