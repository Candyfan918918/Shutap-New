import { test } from 'node:test'
import assert from 'node:assert/strict'
import { typeFromKind } from './shop'

test('the kind of business comes from what the Google listing calls it', () => {
  assert.equal(typeFromKind('Coffee shop'), 'cafe')
  assert.equal(typeFromKind('Bakery'), 'cafe')
  assert.equal(typeFromKind('Nail salon'), 'salon')
  assert.equal(typeFromKind('Hair salon'), 'salon')
  assert.equal(typeFromKind('Barber shop'), 'barber')
  assert.equal(typeFromKind('Auto repair shop'), 'auto')
  assert.equal(typeFromKind('Tire shop'), 'auto')
  assert.equal(typeFromKind('Japanese restaurant'), 'restaurant')
  assert.equal(typeFromKind('Pizza delivery'), 'restaurant')
  assert.equal(typeFromKind('Yoga studio'), 'gym')
  assert.equal(typeFromKind('Gym'), 'gym')
  assert.equal(typeFromKind('Gift shop'), 'store')
  assert.equal(typeFromKind('Clothing store'), 'store')
  assert.equal(typeFromKind('Florist'), 'store')
})

test('a listing that names none of them is "Something else"; no listing asks', () => {
  assert.equal(typeFromKind('Dentist'), 'other')
  assert.equal(typeFromKind('Real estate agency'), 'other')
  assert.equal(typeFromKind(null), null)
  assert.equal(typeFromKind(''), null)
})
