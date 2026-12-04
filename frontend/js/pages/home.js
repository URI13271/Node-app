// index.html (F-01 검색/홈). 입력 300ms 멈춘 뒤 GET /places?q= (API 명세서 6장)
// 상태 4가지: 검색어 없음(시연 장소 전체) / 검색 중 / 0건 / 결과 있음. 제목 줄(#result-title)은 aria-live 라 낭독기가 읽는다
import { getPlaces } from '../api.js'
import { placeUrl } from '../routes.js'
import { $, CATEGORY_LABEL, debounce, escapeHtml, loadErrorMessage } from '../util.js'

// 1. 요소, 화면 상태
const input = $('#q')
const list = $('#place-list')
const title = $('#result-title')
const app = $('.home-app')
let seq = 0 // 늦게 도착한 옛 응답을 버리려고 요청마다 번호를 붙인다

// 2. 그리기
function renderItems(q, data) {
  title.textContent = q ? `검색 결과 ${data.total}곳` : '추천 장소'
  list.innerHTML = data.items.length
    ? data.items.map((p) => `<li><a class="card place-item" href="${placeUrl(p.id)}">
        <b>${escapeHtml(p.name)}</b> <span class="chip">${escapeHtml(CATEGORY_LABEL[p.category] || '기타')}</span></a></li>`).join('')
    : `<li class="empty">“${escapeHtml(q)}”에 대한 결과가 없습니다. 이름 일부만 넣어 보세요.</li>`
}

// 3. 불러오기
async function search(q) {
  const my = ++seq
  try {
    const data = await getPlaces(q)
    if (my !== seq) return // 더 새 검색이 있으면 버린다
    renderItems(q, data)
  } catch (e) {
    if (my !== seq) return
    title.textContent = '목록을 불러오지 못했습니다'
    list.innerHTML = `<li class="empty">${escapeHtml(loadErrorMessage(e))}</li>`
  }
}

// 4. 이벤트: 입력 즉시 "검색 중…", 300ms 멈추면 요청
const searchLater = debounce((q) => search(q), 300)
input.addEventListener('input', () => {
  const q = input.value.trim()
  title.textContent = q ? '검색 중…' : '추천 장소'
  if (q) app.classList.add('is-searching') // 한 번 검색하면 검색어를 지워도 유지한다. 세로 배치에서는 경로 그림(.hero-visual)을 숨긴다 (css/style.css)
  searchLater(q)
})

// 5. 처음 안내 접기: 상단 바는 5초 뒤, "앱으로 설치" 줄은 그 5초 뒤에 접는다
//    접을 때 마우스가 올라가 있거나 키보드 포커스가 있으면 벗어날 때까지 1초마다 다시 본다
//    서비스 안내 링크는 화면 아래 푸터에도 있다
const NAV_HIDE_MS = 5000
const INSTALL_HIDE_MS = 5000 // 상단 바가 접힌 뒤부터 센다

function collapseLater(el, ms, then) {
  if (!el) return
  setTimeout(function tryCollapse() {
    if (el.matches(':hover, :focus-within')) { setTimeout(tryCollapse, 1000); return }
    topLocked = true
    el.classList.add('is-collapsed') // 흐려지며 높이가 0 으로. 아래 설치 줄은 올라오고, 본문은 .home-top 높이 고정으로 그대로 (css/style.css)
    el.setAttribute('aria-hidden', 'true')
    el.inert = true // 접힌 뒤 Tab 으로 들어가지 않게
    then?.()
  }, ms)
}
// 본문 자리 고정: .home-top(상단 바 + 설치 줄)의 처음 높이를 min-height 로 잡아 둔다.
// pwa.js 가 설치 줄을 숨길 수 있어(이미 설치한 앱) 그 다음 프레임에 잰다. 접기 전에는 화면 폭이 바뀌면 다시 잰다
const homeTop = $('.home-top')
let topLocked = false
function reserveTopSpace() {
  if (!homeTop || topLocked) return
  homeTop.style.minHeight = ''
  homeTop.style.minHeight = `${homeTop.offsetHeight}px`
}
requestAnimationFrame(reserveTopSpace)
window.addEventListener('resize', reserveTopSpace)
collapseLater($('.home-nav'), NAV_HIDE_MS, () => collapseLater($('.install-row'), INSTALL_HIDE_MS))

// 6. 시작: 검색어 없이 시연 장소 전체
search('')
