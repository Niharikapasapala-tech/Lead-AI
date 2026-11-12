import './AppHeader.css';

function AppHeader() {
  return (
    <header className="app-header">
      <h2 className="app-header-logo">Lead AI</h2>

      <nav className="app-header-nav">
        <a href="#">Dashboard</a>
        <a href="#">Leads</a>
        <a href="#">Reports</a>
      </nav>
    </header>
  );
}

export default AppHeader;