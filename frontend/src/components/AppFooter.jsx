
import './AppFooter.css';

const year = new Date().getFullYear();

export default function AppFooter() {
  return (
    <footer className="app-footer">
      <p className="app-footer-copyright">
        © {year} Lead AI. All rights reserved.
      </p>

      <nav className="app-footer-links">
        <a href="#">Privacy</a>
        <a href="#">Help</a>
      </nav>
    </footer>
  );
}
