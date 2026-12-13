import { LayoutDashboard, Globe, Search, ListChecks, BarChart3, Settings } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/router';

export function Sidebar() {
  const router = useRouter();
  const navItems = [
    { label: 'Overview', Icon: LayoutDashboard, path: '/' },
    { label: 'Sources', Icon: Globe, path: '/sources' },
    { label: 'Discovery', Icon: Search, path: '/discovery' },
    { label: 'Tracker', Icon: ListChecks, path: '/tracker' },
    { label: 'Analytics', Icon: BarChart3, path: '/analytics' },
    { label: 'Control Panel', Icon: Settings, path: '/settings' }
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <h2>Opportunity Radar</h2>
      </div>
      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <Link key={item.label} href={item.path} className={`nav-link${router.pathname === item.path ? ' active' : ''}`}>
            <item.Icon size={18} color="var(--primary-green)" />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
      <div className="sidebar-footer">
        System Status: <span className="status-active">Active</span>
      </div>
    </aside>
  );
}

export default Sidebar;
