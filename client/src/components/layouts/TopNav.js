import { Search, Bell, User, Settings } from 'lucide-react';
import Link from 'next/link';

export function TopNav({ title = 'Opportunity Radar' }) {
  return (
    <header className="topnav">
      <h2 className="topnav-title">{title}</h2>
      <div className="topnav-actions">
        <div className="search-wrap">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search opportunities..."
            className="search-input"
          />
        </div>
        <div className="topnav-icons">
          <Link href="/settings" aria-label="Notifications">
            <Bell size={20} />
          </Link>
          <Link href="/settings" aria-label="Profile">
            <User size={20} />
          </Link>
          <Link href="/settings" aria-label="Settings">
            <Settings size={20} />
          </Link>
        </div>
        <div className="topnav-status">
          <span>Idle</span>
          <div className="status-dot"></div>
        </div>
      </div>
    </header>
  );
}

export default TopNav;
