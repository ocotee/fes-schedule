import { createApp } from 'vue'
import EventSchedule from './components/EventSchedule.vue'
import { refreshClock } from './dateUtil'

createApp(EventSchedule).mount('#app')

function tick() {
  refreshClock()
  setTimeout(tick, 60000 - Date.now() % 60000)
}
tick()
document.addEventListener('visibilitychange', refreshClock)
window.addEventListener('pageshow', refreshClock)
