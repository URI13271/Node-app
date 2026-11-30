import { toast } from './util.js'

// Use the native install prompt where available, with a browser hint as fallback.
const installButton = document.getElementById('install-app')
let installPrompt = null

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installPrompt = event
})

installButton?.addEventListener('click', async () => {
  if (installPrompt) {
    const prompt = installPrompt
    installPrompt = null
    await prompt.prompt()
    const result = await prompt.userChoice
    if (result.outcome === 'accepted') toast('마중길을 홈 화면에 추가했어요.')
    return
  }
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
  toast(ios ? '공유 메뉴에서 “홈 화면에 추가”를 선택하세요.' : '브라우저 메뉴에서 “앱 설치”를 선택하세요.', 4000)
})

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
