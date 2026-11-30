// 화면 주소 (확장자 없음). 화면 JS 는 주소 문자열을 직접 쓰지 않고 이 파일의 PAGE 와 함수만 쓴다.
// 서버 쪽 같은 목록: backend/app/frontend.py 의 Page. 주소를 바꾸면 두 곳을 함께 바꾼다.
// HTML 파일 안의 href (예: href="/about") 는 JS 를 거치지 않으므로 그대로 둔다.

export const PAGE = Object.freeze({
  HOME: '/',
  PLACE: '/place',
  GUIDE: '/guide',
  ADMIN: '/admin',
  ABOUT: '/about',
})

/**
 * 화면 주소 + 쿼리. null, undefined, 빈 문자열은 뺀다
 * 예: pageUrl(PAGE.PLACE, { id: 3 }) → '/place?id=3'
 */
export function pageUrl(page, params = {}) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== '') q.set(k, String(v))
  const s = q.toString()
  return s ? `${page}?${s}` : page
}

/** 장소 상세 주소. 예: placeUrl(3) → '/place?id=3' */
export function placeUrl(placeId) {
  return pageUrl(PAGE.PLACE, { id: placeId })
}

/**
 * 3D 안내 주소. start: true 면 개요를 건너뛰고 1단계부터
 * 예: guideUrl({ placeId: 1, parkingLotId: 2, routeId: 3 }) → '/guide?id=1&parking_lot_id=2&route=3'
 */
export function guideUrl({ placeId, parkingLotId, routeId, start = false } = {}) {
  return pageUrl(PAGE.GUIDE, { id: placeId, parking_lot_id: parkingLotId, route: routeId, start: start ? 1 : null })
}
