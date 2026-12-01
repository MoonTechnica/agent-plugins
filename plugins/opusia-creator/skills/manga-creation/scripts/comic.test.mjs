import assert from 'node:assert/strict'
import test from 'node:test'
import * as comic from './comic.mjs'

test('a cover or left opening page stands alone; a final right page may also stand alone', () => {
  assert.deepEqual(comic.spreads(5, 'left'), [[1], [2, 3], [4, 5]])
  assert.deepEqual(comic.spreads(5, 'right'), [[1, 2], [3, 4], [5]])
})

test('generation captures address pages, shared panels and native spread size', () => {
  const units = comic.generationUnits([{ pages: [8, 9], panels: [
    { panel: 'right', page: '8', order: '1' },
    { panel: 'waterwheel', page: '8', order: '2', technique: 'partial-spread' },
    { panel: 'left', page: '9', order: '1' },
  ] }])
  assert.deepEqual(units.map(({ name, pages, panelIds, recommendedUnit }) =>
    [name, pages, panelIds, recommendedUnit]), [
    ['page-8', [8], ['right', 'waterwheel'], 'spread-8-9'],
    ['page-9', [9], ['waterwheel', 'left'], 'spread-8-9'],
    ['spread-8-9', [8, 9], ['right', 'waterwheel', 'left'], 'spread-8-9'],
  ])
  assert.deepEqual(units.map(({ width, height }) => [width, height]), [[800, 1100], [800, 1100], [1600, 1100]])
})
