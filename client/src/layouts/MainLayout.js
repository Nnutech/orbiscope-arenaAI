import { Sidebar } from '@/components/layouts/Sidebar';
import { TopNav } from '@/components/layouts/TopNav';

export default function MainLayout({ children, title }) {
  return (
    <div className="layout">
      <Sidebar />
      <div className="layout-main">
        <TopNav title={title} />
        <div className="layout-content">
          {children}
        </div>
      </div>
    </div>
  );
}

export const Layout = MainLayout;
