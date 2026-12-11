import { Search, Bell, User, Settings } from 'lucide-react';
import Link from 'next/link';
// Removed CSS import, using global tokens from _app.js

export default function TopNav({ title = 'Opportunity Radar' }) {
  return (
    <header className="h-16 bg-[var(--white)] border-b border-[var(--borders)] flex items-center justify-between px-6">
      <h2 style={{ fontSize: '1.125rem', margin: 0, color: 'var(--primary-green)' }}>{title}</h2>
      <div className="flex items-center gap-4">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--secondary-text)]" size={18} />
          <input 
            type="text" 
            placeholder="Search opportunities..." 
            className="pl-8 pr-4 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] text-sm text-[var(--text-md)] w-64 focus:outline-none focus:border-[var(--primary-green)]"
          />
        </div>
        <div className="flex items-center gap-4">
          <Link href="/notifications" className="text-[var(--secondary-text)] cursor-pointer hover:text-[var(--primary-green)] transition-colors">
            <Bell size={20} />
          </Link>
          <Link href="/profile" className="text-[var(--secondary-text)] cursor-pointer hover:text-[var(--primary-green)] transition-colors">
            <User size={20} />
          </Link>
          <Link href="/settings" className="text-[var(--secondary-text)] cursor-pointer hover:text-[var(--primary-green)] transition-colors">
            <Settings size={20} />
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--secondary-text)]">Idle</span>
          <div className="w-2 h-2 rounded-full bg-[var(--accent-green)] animate-pulse"></div>
        </div>
      </div>
    </header>
  );
}
