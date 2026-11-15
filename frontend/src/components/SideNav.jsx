import { useState } from 'react';
import './SideNav.css';

function SideNav() {
  const items = [
    'Dashboard',
    'Leads',
    'Follow-ups',
    'Reports',
    'Settings'
  ];

  const [active, setActive] = useState('Dashboard');

  return (
    <div className="side-nav">
      <h2 className="side-nav-title">Lead AI</h2>

      <ul className="side-nav-list">
        {items.map((item) => (
          <li key={item}>
            <button
              className={`side-nav-item ${
                active === item ? 'side-nav-active' : ''
              }`}
              onClick={() => setActive(item)}
            >
              {item}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default SideNav;