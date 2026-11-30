// 서비스 워커. 홈 화면을 앱처럼 설치할 수 있게 하고, 인터넷이 끊겼을 때 홈 화면만이라도 보여 준다.
// 서버는 모든 화면 파일에 Cache-Control: no-cache 를 붙인다 (배포 직후 옛 JS 와 새 JS 가 섞이지 않게, README "정해 둔 것").
// 이 원칙을 지키려고 항상 네트워크를 먼저 쓰고, 캐시는 네트워크가 실패했을 때만 쓴다.
// 캐시에 넣는 것: 아래 SHELL 목록과 홈 주소(/) 뿐. 장소 상세, 3D 안내, 관리자 화면과 /api 는 넣지 않는다.
// SHELL 목록을 바꾸면 CACHE 이름의 숫자를 올린다 (옛 캐시는 activate 에서 지운다).
const CACHE = 'majunggil-shell-v3'
const SHELL = [
  // 화면 주소는 js/routes.js 의 PAGE 와 같은 값이다. 서비스 워커는 일반 스크립트라 ES 모듈인 routes.js 를 불러오지 못해 직접 적는다
  '/', // 홈 (PAGE.HOME). /index.html 은 서버가 / 로 302 를 보내므로 넣지 않는다
  '/css/style.css',
  '/js/pages/home.js',
  '/js/routes.js', // home.js 가 불러온다. 빠지면 오프라인에서 홈 JS 가 멈춘다
  '/js/api.js',
  '/js/mock.js',
  '/js/util.js',
  '/js/pwa.js',
  '/manifest.webmanifest',
  '/majunggil.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]
const SHELL_PATHS = new Set(SHELL)

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('majunggil-') && key !== CACHE).map((key) => caches.delete(key)),
  )).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') {
    // 화면 이동. 홈(/)만 새 응답을 캐시에 넣고, 오프라인이면 어느 화면이든 저장해 둔 홈을 보여 준다
    event.respondWith(networkFirst(request, '/', url.pathname === '/'))
    return
  }
  if (SHELL_PATHS.has(url.pathname)) event.respondWith(networkFirst(request, url.pathname, true))
  // 나머지(지도, 다른 화면 JS, mock 응답 등)는 서비스 워커가 손대지 않는다 → 브라우저 기본 동작(no-cache 재검증)
})

/**
 * 네트워크 먼저, 실패하면 캐시. 정상 응답(200번대, 리다이렉트 아님)만 캐시에 넣는다.
 * @param {Request} request  원래 요청
 * @param {string} key  캐시에서 찾을 주소. 예: '/', '/css/style.css'
 * @param {boolean} save  새 응답을 캐시에 넣을지
 */
async function networkFirst(request, key, save) {
  try {
    const response = await fetch(request)
    if (save && response.ok && !response.redirected) {
      const copy = response.clone()
      caches.open(CACHE).then((cache) => cache.put(key, copy)).catch(() => {})
    }
    return response
  } catch (error) {
    const cached = await caches.match(key)
    if (cached) return cached
    throw error
  }
}
