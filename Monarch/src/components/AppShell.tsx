import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  Building2,
  Check,
  ChevronDown,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Plus,
  Receipt,
  ScanSearch,
  Search,
  Settings,
  Sun,
  TrendingUp,
  X,
  BarChart3,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { cn } from '@/lib/format';
import { useSession } from '@/lib/session';
import { toggleTheme, useTheme } from '@/lib/theme';
import { Avatar, Brand, CrownMark, Kbd } from './ui';

const NAV_SECTIONS = [
  {
    label: 'Work',
    items: [
      { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/app/invoices', label: 'Invoices', icon: FileText },
      { to: '/app/audit', label: 'Reconciliation', icon: ScanSearch },
    ],
  },
  {
    label: 'Money',
    items: [
      { to: '/app/expenses', label: 'Expenses', icon: Receipt },
      { to: '/app/revenue', label: 'Revenue', icon: TrendingUp },
      { to: '/app/inventory', label: 'Inventory', icon: Package },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/app/assistant', label: 'Finance assistant', icon: MessageSquare },
      { to: '/app/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/app/notifications', label: 'Notifications', icon: Bell },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const MENU_CLASS =
  'z-[80] min-w-[236px] rounded-md border border-line-strong bg-surface p-1 shadow-[var(--shadow-overlay)]';
const MENU_ITEM_CLASS =
  'flex cursor-pointer items-center gap-2.5 rounded px-2.5 py-2 text-[13.5px] font-medium text-body outline-none data-[highlighted]:bg-surface-2 data-[highlighted]:text-ink';

function BusinessSwitcher() {
  const { businesses, activeBusiness, switchBusiness } = useSession();
  if (!activeBusiness) return null;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="flex h-10 w-full min-w-0 items-center gap-2.5 rounded border border-line-strong bg-surface px-2.5 text-left transition hover:border-dim">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-[3px] bg-brand-soft">
            <Building2 size={14} className="text-brand" strokeWidth={1.9} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-semibold leading-tight text-ink">{activeBusiness.name}</span>
          </span>
          <ChevronDown size={14} className="shrink-0 text-muted" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={6} className={MENU_CLASS}>
          <DropdownMenu.Label className="px-2.5 py-2 text-[12.5px] font-semibold text-muted">Workspaces</DropdownMenu.Label>
          {businesses.map((business) => (
            <DropdownMenu.Item key={business.id} onSelect={() => switchBusiness(business.id)} className={MENU_ITEM_CLASS}>
              <span className="flex-1 truncate">{business.name}</span>
              {business.id === activeBusiness.id ? <Check size={15} className="text-brand" /> : null}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild>
            <Link to="/onboarding?new=1" className={MENU_ITEM_CLASS}>
              <Plus size={15} /> Add a business
            </Link>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function UserMenu() {
  const { user, activeBusiness, logout } = useSession();
  if (!user) return null;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="flex items-center gap-2 rounded p-1.5 transition hover:bg-surface-3" aria-label="Account menu">
          <Avatar name={user.name} size="sm" />
          <ChevronDown size={14} className="hidden text-muted sm:block" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={MENU_CLASS}>
          <div className="px-2.5 py-2">
            <p className="text-[13.5px] font-semibold text-ink">{user.name}</p>
            <p className="mt-0.5 truncate text-[12.5px] text-muted">{user.email}</p>
            {activeBusiness ? (
              <p className="mt-1 text-[12.5px] capitalize text-muted">
                {activeBusiness.role} · {activeBusiness.name}
              </p>
            ) : null}
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild>
            <Link to="/app/settings" className={MENU_ITEM_CLASS}>
              <Settings size={15} /> Settings
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => void logout()} className={MENU_ITEM_CLASS}>
            <LogOut size={15} /> Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function NotificationBell() {
  const { activeBusinessId } = useSession();
  const { data } = useQuery({
    queryKey: ['app', activeBusinessId, 'notifications', 'badge'],
    queryFn: () => api<{ unreadCount: number }>('/notifications'),
    refetchInterval: 60_000,
    enabled: Boolean(activeBusinessId),
  });
  const unread = data?.unreadCount ?? 0;
  return (
    <Link
      to="/app/notifications"
      className="icon-btn relative"
      aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
      title="Notifications"
    >
      <Bell size={18} strokeWidth={1.8} />
      {unread > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-surface bg-brand-fill px-1 text-[12px] font-semibold leading-none text-brand-on-fill">
          {unread > 9 ? '9+' : unread}
        </span>
      ) : null}
    </Link>
  );
}

function ThemeToggle() {
  const theme = useTheme();
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
    >
      {theme === 'dark' ? <Sun size={18} strokeWidth={1.8} /> : <Moon size={18} strokeWidth={1.8} />}
    </button>
  );
}

/* ------------------------------------------------------------------------- */
/* Command bar                                                               */
/* ------------------------------------------------------------------------- */

interface Command {
  id: string;
  label: string;
  group: 'Go to' | 'Actions';
  icon: typeof LayoutDashboard;
  run: () => void;
  hint?: string;
}

function CommandBar({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const { logout } = useSession();

  const commands = useMemo<Command[]>(() => {
    const nav = NAV_SECTIONS.flatMap((section) => section.items);
    return [
      ...nav.map((item) => ({
        id: item.to,
        label: item.label,
        group: 'Go to' as const,
        icon: item.icon,
        run: () => navigate(item.to),
      })),
      { id: 'theme', label: 'Switch theme', group: 'Actions' as const, icon: Moon, run: toggleTheme },
      {
        id: 'signout',
        label: 'Sign out',
        group: 'Actions' as const,
        icon: LogOut,
        run: () => void logout(),
      },
    ];
  }, [navigate, logout]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return commands;
    return commands.filter((command) => command.label.toLowerCase().includes(term));
  }, [commands, query]);

  useEffect(() => {
    setIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    const selected = listRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
    selected?.scrollIntoView({ block: 'nearest' });
  }, [index, filtered.length]);

  function choose(command: Command | undefined) {
    if (!command) return;
    onOpenChange(false);
    command.run();
  }

  const groups: Array<Command['group']> = ['Go to', 'Actions'];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="cmd-overlay" />
        <Dialog.Content
          className="cmd-panel"
          aria-label="Search and commands"
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setIndex((current) => (filtered.length === 0 ? 0 : (current + 1) % filtered.length));
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              setIndex((current) => (filtered.length === 0 ? 0 : (current - 1 + filtered.length) % filtered.length));
            }
            if (event.key === 'Enter') {
              event.preventDefault();
              choose(filtered[index]);
            }
          }}
        >
          <Dialog.Title className="sr-only">Search and commands</Dialog.Title>
          <Dialog.Description className="sr-only">
            Type to filter pages and actions. Use the arrow keys to move and Enter to open.
          </Dialog.Description>
          <div className="flex items-center gap-2 border-b border-line px-3">
            <Search size={17} className="text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Go to a page or run an action"
              aria-label="Search pages and actions"
              role="combobox"
              aria-expanded="true"
              aria-controls="command-list"
              aria-autocomplete="list"
              aria-activedescendant={filtered[index] ? `command-${filtered[index].id}` : undefined}
              className="cmd-input !border-0 !px-0"
            />
            <Kbd>ESC</Kbd>
          </div>
          <div className="cmd-list" ref={listRef} role="listbox" id="command-list" aria-label="Commands">
            {filtered.length === 0 ? (
              <p className="px-3 py-7 text-center text-[13.5px] text-muted">No page or action matches “{query}”.</p>
            ) : (
              groups.map((group) => {
                const items = filtered.filter((command) => command.group === group);
                if (items.length === 0) return null;
                return (
                  <div key={group}>
                    <div className="cmd-group">{group}</div>
                    {items.map((command) => {
                      const position = filtered.indexOf(command);
                      return (
                        <button
                          key={command.id}
                          id={`command-${command.id}`}
                          type="button"
                          role="option"
                          aria-selected={position === index}
                          data-selected={position === index ? 'true' : undefined}
                          className="cmd-item"
                          onMouseEnter={() => setIndex(position)}
                          onClick={() => choose(command)}
                        >
                          <command.icon size={16} strokeWidth={1.8} aria-hidden="true" />
                          {command.label}
                          <ArrowRight size={14} className="ml-auto text-muted" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
          <div className="flex items-center justify-between border-t border-line bg-surface-2 px-3.5 py-2.5 text-[12.5px] font-medium text-muted">
            <span className="flex items-center gap-1.5">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> to move
            </span>
            <span className="flex items-center gap-1.5">
              <Kbd>↵</Kbd> to open
            </span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ------------------------------------------------------------------------- */
/* Shell                                                                     */
/* ------------------------------------------------------------------------- */

export default function AppShell() {
  const { activeBusiness, user } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const location = useLocation();

  const findings = useQuery({
    queryKey: ['app', activeBusiness?.id, 'audit', 'findings'],
    queryFn: () => api<{ counts: { open: number; investigating: number } }>('/audit/findings'),
    enabled: Boolean(activeBusiness?.id),
    staleTime: 30_000,
  });
  const openFindings = findings.data ? findings.data.counts.open + findings.data.counts.investigating : 0;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
      if (event.key === '/' && !typing) {
        event.preventDefault();
        setCommandOpen(true);
      }
      if (event.key === 'Escape' && !commandOpen) setMobileOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandOpen]);

  return (
    <div className="min-h-screen bg-bg">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      {mobileOpen ? (
        <button className="fixed inset-0 z-40 bg-[var(--overlay)] lg:hidden" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
      ) : null}

      <aside
        className={cn('app-sidebar fixed inset-y-0 left-0 z-50 flex w-[var(--sidebar-width)] flex-col border-r border-line bg-sidebar', mobileOpen && 'open')}
        aria-label="Workspace navigation"
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-4">
          <Link to="/app" aria-label="MONARCH overview" className="rounded">
            <Brand />
          </Link>
          <button className="icon-btn lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        <div className="px-3 pb-3">
          <BusinessSwitcher />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {NAV_SECTIONS.map((section, index) => (
            <div key={section.label} className={cn(index > 0 && 'mt-6')}>
              <div className="nav-section-label mb-1.5">{section.label}</div>
              <div className="flex flex-col gap-0.5">
                {section.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => cn('nav-link', isActive && 'active')}
                  >
                    <item.icon size={17} strokeWidth={1.8} aria-hidden="true" />
                    <span className="flex-1">{item.label}</span>
                    {item.to === '/app/audit' && openFindings > 0 ? <span className="nav-count">{openFindings}</span> : null}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-line px-3 py-3.5">
          <div className="flex items-center gap-3">
            <Avatar name={user?.name ?? 'Monarch'} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-semibold text-ink">{user?.name}</p>
              <p className="truncate text-[12.5px] text-muted">{activeBusiness?.name}</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 lg:pl-[var(--sidebar-width)]">
        <header className="topbar sticky top-0 z-30 border-b border-line bg-surface">
          <div className="flex h-[var(--topbar-height)] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <button className="icon-btn lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
                <Menu size={20} />
              </button>
              <button type="button" className="search-trigger w-auto min-w-0 sm:min-w-[220px]" onClick={() => setCommandOpen(true)} aria-label="Search and commands">
                <Search size={16} />
                <span className="hidden flex-1 text-left sm:inline">Search or jump to</span>
                <span className="hidden sm:inline">
                  <Kbd>⌘K</Kbd>
                </span>
              </button>
            </div>

            <div className="flex items-center gap-0.5">
              {activeBusiness?.isDemo ? (
                <span className="mr-1 hidden items-center gap-1.5 rounded-[3px] border border-[color-mix(in_srgb,var(--brass)_24%,transparent)] bg-brass-soft px-2.5 py-1.5 text-[12.5px] font-semibold text-brass sm:inline-flex">
                  <CrownMark size={13} /> Demo data
                </span>
              ) : null}
              <ThemeToggle />
              <NotificationBell />
              <div className="mx-2 h-5 w-px bg-line" />
              <UserMenu />
            </div>
          </div>
        </header>

        {activeBusiness?.isDemo ? (
          <div className="demo-banner">
            <span className="status-dot bg-current" />
            <span>
              Demo workspace. These records are samples and do not represent real finances.
            </span>
          </div>
        ) : null}

        <main id="main" className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>

        <footer className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 pb-6 pt-2 text-[12.5px] font-medium text-muted sm:px-6 lg:px-8">
          <span>MONARCH — financial intelligence for business</span>
          <span>Every figure is computed from recorded transactions.</span>
        </footer>
      </div>

      <CommandBar open={commandOpen} onOpenChange={setCommandOpen} />
    </div>
  );
}
