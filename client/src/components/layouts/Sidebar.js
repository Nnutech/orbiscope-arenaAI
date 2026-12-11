import { LucideIcon } from 'lucide-react';
import Link from 'next/link';
// Removed CSS import, using global tokens from _app.js

export default function Sidebar() {
  const navItems = [
    { label: 'Overview', icon: 'LayoutDashboard', path: '/' },
    { label: 'Sources', icon: 'Globe', path: '/sources' },
    { label: 'Discovery', icon: 'Search', path: '/discovery' },
    { label: 'Tracker', icon: 'ListChecks', path: '/tracker' },
    { label: 'Analytics', icon: 'BarChart3', path: '/analytics' },
    { label: 'Control Panel', icon: 'Settings', path: '/settings' }
  ];

  return (
    <aside className="w-64 bg-[var(--white)] border-r border-[var(--borders)] flex flex-col transition-width duration-300">
      <div className="p-4 border-b border-[var(--borders)]">
        <h2 style={{ color: 'var(--primary-green)', fontSize: '1.5rem', margin: 0 }}>Opportunity Radar</h2>
      </div>
      <nav className="flex-1 overflow-y-auto p-4">
        {navItems.map((item) => (
          <Link key={item.label} href={item.path} className="flex items-center gap-2 p-2 rounded hover:bg-[var(--pale-green)] mb-2 transition-colors text-sm text-[var(--secondary-text)]">
            <LucideIcon icon={item.icon} size={18} color="var(--primary-green)" />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-[var(--borders)]">
        <p className="text-sm text-[var(--secondary-text)]">System Status: <span style={{ color: 'var(--primary-green)' }}>Active</span></p>
      </div>
    </aside>
  );
}
