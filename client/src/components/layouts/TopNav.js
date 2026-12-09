import { Search, Bell, User, Settings } from 'lucide-react';
import styles from '@/styles/design-tokens.css';

export function TopNav({ title = 'Opportunity Radar' }) {
  return (
    <header className="h-16 bg-[var(--white)] border-b border-[var(--borders)] flex items-center justify-between px-6">
      <h2 className={styles.h2} style={{ fontSize: '1.125rem' }}>{title}</h2>
      <div className="flex items-center gap-4">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--secondary-text)]" size={18} />
          <input 
            type="text" 
            placeholder="Search opportunities..." 
            className="pl-8 pr-4 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] text-[var(--text-md)] w-64 focus:outline-none focus:border-[var(--primary-green)]"
          />
        </div>
        <div className="flex items-center gap-4">
          <Bell className="text-[var(--secondary-text)] cursor-pointer" size={20} />
          <User className="text-[var(--secondary-text)] cursor-pointer" size={20} />
          <Settings className="text-[var(--secondary-text)] cursor-pointer" size={20} />
        </div>
        <div className="flex items-center gap-2">
          <span className={styles.textSm} style={{ fontWeight: 600 }}>Idle</span>
          <div className="w-2 h-2 rounded-full bg-[var(--accent-green)] animate-pulse"></div>
        </div>
      </div>
    </header>
  );
}
