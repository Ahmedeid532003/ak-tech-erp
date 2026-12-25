import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { Bell, LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { api, formatRelative } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { useI18n } from '../lib/i18n';
import { NAV_GROUPS, NAV_ITEMS, QUICK_ACTIONS, ROLE_LABELS, canAccess } from '../lib/nav';
import { pushRecent } from '../lib/prefs';
import { CommandPalette } from './CommandPalette';
import { PageSkeleton } from './ui';

type Notice = {
  id: string;
  title: string;
  body: string;
  category: string;
  severity: string;
  href?: string | null;
  readAt?: string | null;
  createdAt: string;
};

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('');
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { t, label, lang, setLang } = useI18n();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();

  const current = NAV_ITEMS.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)));
  const allowed = (page?: string, roles?: Parameters<typeof canAccess>[1]) => {
    if (user?.access && page) return !!user.access[page]?.view;
    return canAccess(user?.role, roles);
  };
  const actions = QUICK_ACTIONS.filter((item) => allowed(item.page, item.roles));

  useEffect(() => {
    setNavOpen(false);
    setQuickOpen(false);
    setUserOpen(false);
    setNoticeOpen(false);
    if (current) pushRecent({ id: current.to, title: current.label, subtitle: 'صفحة', to: current.to });
    document.title = current ? `${label(current.label)} · AK Tech` : 'AK Tech';
  }, [location.pathname, current, label]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      const inField = event.target instanceof HTMLElement && (
        event.target.tagName === 'INPUT'
        || event.target.tagName === 'TEXTAREA'
        || event.target.tagName === 'SELECT'
        || event.target.isContentEditable
      );

      if ((event.ctrlKey || event.metaKey) && key === 'k') {
        event.preventDefault();
        setSearchOpen(true);
        return;
      }

      if (!inField && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key.length === 1) {
        const hit = NAV_ITEMS.find(
          (item) => item.shortcut?.toLowerCase() === key && allowed(item.page, item.roles),
        );
        if (hit) {
          event.preventDefault();
          navigate(hit.to);
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, user]);

  useEffect(() => {
    let cancelled = false;
    async function loadNotices() {
      try {
        const data = await api<{ items: Notice[]; unread: number }>('/ops/notifications');
        if (cancelled) return;
        setNotices(data.items);
        setUnread(data.unread);
      } catch {
        if (!cancelled) setNotices([]);
      }
    }
    loadNotices();
    const timer = window.setInterval(loadNotices, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  async function markAllRead() {
    const data = await api<{ items: Notice[]; unread: number }>('/ops/notifications/read', { method: 'POST', body: '{}' });
    setNotices(data.items);
    setUnread(data.unread);
  }

  async function openNotice(item: Notice) {
    const data = await api<{ items: Notice[]; unread: number }>('/ops/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ ids: [item.id] }),
    });
    setNotices(data.items);
    setUnread(data.unread);
    if (item.href) navigate(item.href);
  }

  const crumbs = useMemo(() => {
    if (!current || current.to === '/') return [{ label: t('dashboard') }];
    return [{ label: t('dashboard'), to: '/' }, { label: label(current.label) }];
  }, [current, t, label]);

  return (
    <div className="app-shell">
      {navOpen && <button className="fixed inset-0 z-30 bg-[#20242a]/45 lg:hidden" onClick={() => setNavOpen(false)} aria-label={t('closeMenu')} />}
      <aside className={`app-sidebar no-print fixed inset-y-0 start-0 z-40 flex w-[248px] shrink-0 flex-col ${navOpen ? 'translate-x-0' : 'max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full'} lg:sticky lg:top-0 lg:h-screen lg:translate-x-0`}>
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="brand-mark">AK</span>
            <div className="min-w-0">
              <div className="font-display truncate text-[15px] leading-none">AK Tech</div>
              <div className="mt-1 truncate text-[11px] text-[var(--sidebar-muted)]">{t('appShort')}</div>
            </div>
          </div>
          <button className="p-1 text-[var(--sidebar-muted)] lg:hidden" onClick={() => setNavOpen(false)} aria-label={t('closeMenu')}>
            <X size={16} />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto py-1">
          {NAV_GROUPS.map((group) => {
            const items = group.items.filter((item) => allowed(item.page, item.roles));
            if (!items.length) return null;
            return (
              <div key={group.label}>
                <div className="nav-group">{label(group.label)}</div>
                {items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={item.shortcut ? `${label(item.label)} · Ctrl+${item.shortcut}` : label(item.label)}
                    className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
                  >
                    <item.icon size={15} />
                    <span className="min-w-0 flex-1 truncate">{label(item.label)}</span>
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="border-t border-white/10 px-3 py-3">
          <div className="truncate text-xs font-medium">{user?.fullName}</div>
          <div className="text-[11px] text-[var(--sidebar-muted)]">{label(ROLE_LABELS[user?.role || ''] || user?.role || '')}</div>
        </div>
      </aside>

      <div className="app-stage">
        <header className="app-header no-print sticky top-0 z-20">
          <div className="flex h-14 items-center gap-2 px-3 lg:px-5">
            <button className="p-1.5 text-[var(--ink)] lg:hidden" onClick={() => setNavOpen(true)} aria-label={t('menu')}>
              <Menu size={18} />
            </button>
            <div className="hidden min-w-0 items-center gap-2 text-sm text-muted md:flex">
              {crumbs.map((crumb, index) => (
                <span key={crumb.label} className="flex items-center gap-2">
                  {index > 0 && <span className="text-[var(--line-strong)]">/</span>}
                  <span className={index === crumbs.length - 1 ? 'font-medium text-[var(--ink)]' : ''}>{crumb.label}</span>
                </span>
              ))}
            </div>
            <button
              onClick={() => setSearchOpen(true)}
              className="ms-auto flex h-9 min-w-0 flex-1 items-center gap-2 border border-[var(--line)] bg-[var(--panel)] px-2.5 text-sm text-[var(--muted)] md:max-w-md"
            >
              <Search size={14} />
              <span className="truncate">{t('searchHint')}</span>
              <kbd className="ms-auto hidden text-[10px] sm:inline">Ctrl K</kbd>
            </button>
            <div className="relative">
              <button className="h-9 bg-[var(--charcoal)] px-3 text-xs font-medium text-[var(--ice)]" onClick={() => setQuickOpen((value) => !value)} aria-label={t('quickActions')}>
                {t('quickActions')}
              </button>
              {quickOpen && (
                <div className="absolute end-0 top-10 z-30 w-48 border border-[var(--line)] bg-[var(--panel)] py-1">
                  {actions.map((item) => (
                    <NavLink key={item.to} to={item.to} className="block px-3 py-1.5 text-sm hover:bg-[var(--panel-2)]">
                      {label(item.label)}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
            <div className="tool-cluster">
            <button className="h-9 min-w-9 px-2 text-xs" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} aria-label={t('language')}>
              {lang === 'ar' ? 'EN' : 'ع'}
            </button>
            <button className="grid h-9 w-9 place-items-center" onClick={toggle} title={theme === 'dark' ? t('lightMode') : t('darkMode')} aria-label={theme === 'dark' ? t('lightMode') : t('darkMode')}>
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <div className="relative">
              <button className="relative grid h-9 w-9 place-items-center" onClick={() => setNoticeOpen((value) => !value)} aria-label={t('notifications')}>
                <Bell size={15} />
                {unread > 0 && <span className="absolute top-1 end-1 grid h-4 min-w-4 place-items-center bg-[#9d2f2f] px-1 text-[10px] text-white">{unread}</span>}
              </button>
              {noticeOpen && (
                <div className="absolute end-0 top-10 z-30 w-[min(100vw-2rem,22rem)] border border-[var(--line)] bg-[var(--panel)]">
                  <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2">
                    <div className="text-sm font-medium">{t('notifications')}</div>
                    <button className="text-xs text-[var(--accent)]" onClick={markAllRead}>{t('markAllRead')}</button>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notices.length === 0 && <div className="px-3 py-8 text-center text-sm text-muted">{t('noNotifications')}</div>}
                    {notices.map((item) => (
                      <button key={item.id} onClick={() => openNotice(item)} className={`block w-full border-b border-[var(--line)] px-3 py-2 text-start ${item.readAt ? 'opacity-60' : ''}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-sm font-medium ${item.severity === 'danger' ? 'text-[#9d2f2f]' : item.severity === 'warning' ? 'text-[#8a5a12]' : ''}`}>{item.title}</span>
                          <span className="text-[11px] text-muted">{formatRelative(item.createdAt)}</span>
                        </div>
                        <div className="mt-0.5 text-xs leading-5 text-muted">{item.body}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="relative">
              <button className="flex h-9 items-center gap-2 border border-[var(--line)] px-2.5" onClick={() => setUserOpen((value) => !value)}>
                <span className="hidden max-w-32 truncate text-xs sm:block">{user?.fullName}</span>
                <span className="text-[10px] text-[var(--muted)] sm:hidden">{initials(user?.fullName || 'م')}</span>
              </button>
              {userOpen && (
                <div className="absolute end-0 top-10 z-30 w-48 border border-[var(--line)] bg-[var(--panel)] py-1">
                  <div className="px-3 py-1.5 text-xs text-muted">{user?.username}</div>
                  <button onClick={logout} className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-[#9d2f2f] hover:bg-[var(--panel-2)]">
                    <LogOut size={14} />
                    {t('logout')}
                  </button>
                </div>
              )}
            </div>
            </div>
          </div>
        </header>
        <main className="min-h-0 min-w-0 flex-1 overflow-auto">
          <div className="mx-auto max-w-[1520px] p-4 sm:p-6">
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
