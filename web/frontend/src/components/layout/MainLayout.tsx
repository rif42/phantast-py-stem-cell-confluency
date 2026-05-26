import type { ReactNode } from 'react';

interface MainLayoutProps {
  left: ReactNode;
  center: ReactNode;
  right: ReactNode;
}

export function MainLayout({ left, center, right }: MainLayoutProps) {
  return (
    <div className="flex-1 flex overflow-hidden" style={{ backgroundColor: 'var(--bg-primary)' }}>
      <aside
        className="hidden md:flex flex-none w-[280px] border-r overflow-hidden flex-col"
        style={{ borderColor: 'var(--border)' }}
      >
        {left}
      </aside>
      <section className="flex-1 flex flex-col overflow-hidden">
        {center}
      </section>
      <aside
        className="hidden lg:flex flex-none w-[320px] border-l overflow-hidden flex-col"
        style={{ borderColor: 'var(--border)' }}
      >
        {right}
      </aside>
    </div>
  );
}
