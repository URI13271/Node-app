// 앱으로 설치 (홈 화면). 서비스 워커 등록과 "앱으로 설치" 버튼을 다룬다. 서비스 워커 동작은 sw.js
import { toast } from './util.js'

const installButton = document.getElementById('install-app')
let installPrompt = null // 크롬, 엣지가 주는 설치 창. 사파리, 파이어폭스는 주지 않는다

// 이미 설치한 앱으로 열었으면 설치 안내를 숨긴다
if (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) {
  installButton?.closest('.install-row')?.setAttribute('hidden', '')
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault() // 브라우저가 바로 띄우지 않게 막고, 버튼을 누를 때 띄운다
  installPrompt = event
})

installButton?.addEventListener('click', async () => {
  if (installPrompt) {
    const prompt = installPrompt
    installPrompt = null // 설치 창은 한 번만 띄울 수 있다
    await prompt.prompt()
    const result = await prompt.userChoice
    if (result.outcome === 'accepted') toast('마중길을 홈 화면에 추가했습니다.')
    return
  }
  // 설치 창이 없는 브라우저는 메뉴에서 직접 추가하도록 안내한다
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
  toast(ios ? '공유 메뉴에서 “홈 화면에 추가”를 선택하세요.' : '브라우저 메뉴에서 “앱 설치”를 선택하세요.', 4000)
})

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('서비스 워커를 등록하지 못했습니다', e))
  })
}
