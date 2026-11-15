import SideNav from './components/SideNav.jsx'

function App() {
  return (
    <div style={{ display: 'flex' }}>
      <SideNav />
      <main style={{ padding: '2rem', flex: 1 }}>
        <h1>Dashboard</h1>
      </main>
    </div>
  )
}

export default App