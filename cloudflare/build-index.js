#!/usr/bin/env node

const fs = require('fs')
const path = require('path')
const thesaurusPackage = require('thesaurus')

async function main () {
  const thesaurus = await import('./thesaurus.js')
  const root = path.join(__dirname, '..')
  const words = fs.readFileSync(path.join(root, 'words.txt'), 'utf8')
  const index = thesaurus.buildIndex(words, function (term) {
    return thesaurusPackage.find(term) || []
  })
  writeSeed(index)
}

function writeSeed (index) {
  function sqlString (value) {
    return '\'' + String(value).replace(/'/g, '\'\'') + '\''
  }

  const lines = [
    'DROP TABLE IF EXISTS see_also;',
    'DROP TABLE IF EXISTS entries;',
    'CREATE TABLE entries (word TEXT PRIMARY KEY, headword TEXT NOT NULL, synonyms TEXT NOT NULL);',
    'CREATE TABLE see_also (term TEXT PRIMARY KEY, headwords TEXT NOT NULL);'
  ]

  index.entries.forEach(function (entry, word) {
    lines.push(
      'INSERT INTO entries (word, headword, synonyms) VALUES (' +
    sqlString(word) + ', ' +
    sqlString(entry.headword) + ', ' +
    sqlString(JSON.stringify(entry.synonyms)) +
    ');'
    )
  })

  index.seeAlso.forEach(function (headwords, term) {
    lines.push(
      'INSERT INTO see_also (term, headwords) VALUES (' +
    sqlString(term) + ', ' +
    sqlString(JSON.stringify(headwords)) +
    ');'
    )
  })

  const out = path.join(__dirname, 'seed.sql')
  fs.writeFileSync(out, lines.join('\n') + '\n')
  console.log('Wrote ' + out)
  console.log('entries ' + index.entries.size)
  console.log('see_also ' + index.seeAlso.size)
}

main().catch(function (error) {
  console.error(error)
  process.exit(1)
})
