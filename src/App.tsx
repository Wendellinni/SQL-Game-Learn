import { TopBar } from './components/Header'
import { GameProvider, useGame } from './state/GameProvider'
import { ArenaScreen } from './screens/ArenaScreen'
import { BadgesScreen } from './screens/BadgesScreen'
import { BossScreen } from './screens/BossScreen'
import { BountiesScreen } from './screens/BountiesScreen'
import { MapScreen } from './screens/MapScreen'
import { QuestScreen } from './screens/QuestScreen'
import { SandboxScreen } from './screens/SandboxScreen'

function Router() {
  const { route, toasts } = useGame()
  let screen
  switch (route.screen) {
    case 'map': screen = <MapScreen />; break
    case 'quest': screen = <QuestScreen key={route.id} id={route.id} />; break
    case 'side_quest': screen = <QuestScreen key={route.id} id={route.id} side />; break
    case 'boss': screen = <BossScreen key={route.id} id={route.id} />; break
    case 'bounties': screen = <BountiesScreen />; break
    case 'arena': screen = <ArenaScreen key={route.id ?? 'list'} id={route.id} />; break
    case 'sandbox': screen = <SandboxScreen />; break
    case 'badges': screen = <BadgesScreen />; break
  }
  return (
    <div className="app">
      <TopBar />
      <main>{screen}</main>
      <div className="toasts">
        {toasts.map((t) => <div key={t.id} className={`toast orn ${t.kind}`}>{t.text}</div>)}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <GameProvider>
      <Router />
    </GameProvider>
  )
}
