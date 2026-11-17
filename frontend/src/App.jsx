import SideNav from './components/SideNav.jsx'
import AiTypingIndicator from './components/AiTypingIndicator.jsx'

function App() {
  return (
    <div style={{ display: 'flex' }}>
      <SideNav />
      <main style={{ padding: '2rem', flex: 1, fontFamily: 'sans-serif' }}>
        <h1>Dashboard</h1>
        <h3>TEST - My AiTypingIndicator:</h3>
        <AiTypingIndicator />
      </main>
    </div>
  )
}

export default App
