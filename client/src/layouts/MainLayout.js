export default function MainLayout({ children, title }) {
  return (
    <div className="flex h-screen bg-[var(--main-bg)] text-[var(--primary-text)]">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <TopNav title={title} />
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}

export const Layout = MainLayout;

// Remove the CSS import, it's already in _app.js
