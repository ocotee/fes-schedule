import { createApp } from 'vue'
import App from './App.vue'
import { kstToday, today } from './dateUtil'

createApp(App).mount('#app')

// 휴대폰은 탭을 며칠씩 열어 두므로, 돌아왔을 때 날짜가 바뀌었으면 새로 불러와 D-day 를 다시 계산한다
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && kstToday() !== today) location.reload()
})
