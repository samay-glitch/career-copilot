import { Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { SIDEBAR_NAV_ITEMS } from './Sidebar';
import { ThemeSwitcher } from './ThemeSwitcher';
import { UserMenu } from './UserMenu';

interface TopNavProps {
  onOpenSidebar: () => void;
}

export function TopNav({ onOpenSidebar }: TopNavProps) {
  const location = useLocation();
  const currentItem = SIDEBAR_NAV_ITEMS.find((item) =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to),
  );
  const pageTitle = currentItem?.label ?? 'Career Copilot';

  return (
    <header className="sticky top-0 z-30 flex h-15 items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">
            {pageTitle}
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <ThemeSwitcher />
        <UserMenu />
      </div>
    </header>
  );
}
