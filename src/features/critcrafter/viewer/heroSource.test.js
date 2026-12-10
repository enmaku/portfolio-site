import test from 'node:test'
import assert from 'node:assert/strict'
import { parseHeroSlug, heroJsonUrl, heroStoreKey, SOT_BASE_DEFAULT } from './heroSource.js'

test('slugs: plain kebab-case only, lowercased', () => {
  assert.equal(parseHeroSlug('yggostrus'), 'yggostrus')
  assert.equal(parseHeroSlug(' Cy-An-Copperbottom '), 'cy-an-copperbottom')
  for (const bad of ['', null, undefined, '../x', 'a/b', 'a.json', 'https://evil.example/x', 'a--b', '-a', 'a b']) {
    assert.equal(parseHeroSlug(bad), null, String(bad))
  }
})

test('url is fixed to <base>/heroes/<slug>.json, with or without a trailing slash', () => {
  assert.equal(heroJsonUrl('anya'), `${SOT_BASE_DEFAULT}heroes/anya.json`)
  assert.equal(heroJsonUrl('anya', 'http://localhost:9100'), 'http://localhost:9100/heroes/anya.json')
  assert.equal(heroJsonUrl('anya', ''), `${SOT_BASE_DEFAULT}heroes/anya.json`)
})

test('store key cannot collide with a numeric Pathbuilder id', () => {
  assert.equal(heroStoreKey('anya'), 'sot:anya')
})
