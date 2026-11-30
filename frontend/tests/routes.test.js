import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PAGE, guideUrl, pageUrl, placeUrl } from '../js/routes.js'

test('PAGE: 화면 주소는 / 로 시작하고 .html 이 없다', () => {
  for (const path of Object.values(PAGE)) {
    assert.ok(path.startsWith('/'), path)
    assert.ok(!path.endsWith('.html'), path)
  }
  assert.throws(() => { PAGE.HOME = '/x' }, TypeError) // 실수로 바꾸지 못하게 고정
})

test('pageUrl: 빈 값은 빼고 쿼리를 붙인다', () => {
  assert.equal(pageUrl(PAGE.ABOUT), PAGE.ABOUT)
  assert.equal(pageUrl(PAGE.PLACE, { id: 3, q: '', x: null, y: undefined }), `${PAGE.PLACE}?id=3`)
})

test('placeUrl, guideUrl', () => {
  assert.equal(placeUrl(66), `${PAGE.PLACE}?id=66`)
  assert.equal(guideUrl({ placeId: 1, parkingLotId: 2, routeId: 3 }), `${PAGE.GUIDE}?id=1&parking_lot_id=2&route=3`)
  assert.equal(guideUrl({ placeId: 1, parkingLotId: 2, routeId: 3, start: true }), `${PAGE.GUIDE}?id=1&parking_lot_id=2&route=3&start=1`)
  assert.equal(guideUrl(), PAGE.GUIDE)
})
