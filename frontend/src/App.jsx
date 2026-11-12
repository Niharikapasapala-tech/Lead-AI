import LeadScoreBar from './components/LeadScoreBar.jsx'

function App() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
      <h1>Frontend is running</h1>
      <p>React + Vite. Backend API expected at http://localhost:8000</p>
      <hr />
      <h3>TEST - My LeadScoreBar:</h3>
      <LeadScoreBar score={85} />
      <br />
      <LeadScoreBar score={55} />
      <br />
      <LeadScoreBar score={20} />
    </main>
  )
}

export default App