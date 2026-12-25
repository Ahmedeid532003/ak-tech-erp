import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Suspense, useEffect, useRef, useState, type RefObject } from 'react';
import { Bell, Languages, LayoutGrid, LogOut, Maximize2, Menu, Minimize2, Moon, PanelLeft, PanelRight, Sun, X } from 'lucide-react';
import { api, formatRelative } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { useI18n } from '../lib/i18n';
import { NAV_GROUPS, NAV_ITEMS, ROLE_LABELS, canAccess } from '../lib/nav';
import { pushRecent } from '../lib/prefs';
import { CommandPalette } from './CommandPalette';
import { BrandMark } from './BrandMark';
import { PageSkeleton, PrintHeader } from './ui';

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

/** يقفل القائمة المفتوحة عند الضغط خارجها أو Escape */
function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) latest.current(); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') latest.current(); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, ref]);
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { t, label, lang, setLang } = useI18n();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [navHidden, setNavHidden] = useState(() => localStorage.getItem('m5azen.navHidden') === '1');
  const [fullscreen, setFullscreen] = useState(() => !!document.fullscreenElement);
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

  useEffect(() => { localStorage.setItem('m5azen.navHidden', navHidden ? '1' : '0'); }, [navHidden]);
  // Esc and F11 leave full screen without the button, so follow the browser
  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  function toggleFullscreen() {
    const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    done.catch(() => undefined);
  }

  useEffect(() => {
    setNavOpen(false);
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

  useDismiss(toolsRef, noticeOpen || userOpen, () => { setNoticeOpen(false); setUserOpen(false); });
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setNavOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navOpen]);

  const groups = NAV_GROUPS
    .map((group) => ({ ...group, items: group.items.filter((item) => allowed(item.page, item.roles)) }))
    .filter((group) => group.items.length);
  const dock = ['/', '/sales', '/stock', '/customers']
    .map((to) => NAV_ITEMS.find((item) => item.to === to)!)
    .filter((item) => allowed(item.page, item.roles));

  function openTool(tool: 'notice' | 'user') {
    setNoticeOpen((value) => tool === 'notice' && !value);
    setUserOpen((value) => tool === 'user' && !value);
  }

  return (
    <div className={`app-shell ${navHidden ? 'nav-hidden' : ''}`}>
      <aside className={`side no-print ${navOpen ? 'is-open' : ''}`}>
        <div className="brand">
          <BrandMark light />
          <span className="min-w-0">
            <span className="brand-name">AK TECH</span>
            <span className="brand-sub">{lang === 'ar' ? 'إدارة المخازن' : 'Warehouse system'}</span>
          </span>
          <button type="button" className="side-close deck-btn text-white" onClick={() => setNavOpen(false)} aria-label={t('closeMenu')}><X size={20} /></button>
        </div>
        <nav className="side-nav" aria-label={t('menu')}>
          {groups.map((group) => (
            <div key={group.label} className="side-group">
              <div className="side-title">{label(group.label)}</div>
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setNavOpen(false)} className={({ isActive }) => `side-link ${isActive ? 'is-active' : ''}`}>
                  <item.icon size={18} />
                  {label(item.label)}
                  {item.shortcut && <kbd>Ctrl {item.shortcut}</kbd>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      {navOpen && <button type="button" className="side-scrim no-print" onClick={() => setNavOpen(false)} aria-label={t('closeMenu')} />}

      <div className="app-stage">
        <header className="topbar no-print">
          <button type="button" className="top-menu deck-btn" onClick={() => setNavOpen(true)} aria-label={t('menu')}><Menu size={21} /></button>
          <BrandMark className="top-brand" />
          <button type="button" className="deck-btn nav-toggle" aria-pressed={navHidden} onClick={() => setNavHidden((value) => !value)} aria-label={navHidden ? (lang === 'ar' ? 'إظهار القائمة' : 'Show menu') : (lang === 'ar' ? 'إخفاء القائمة' : 'Hide menu')} title={navHidden ? (lang === 'ar' ? 'إظهار القائمة' : 'Show menu') : (lang === 'ar' ? 'إخفاء القائمة' : 'Hide menu')}>
            {lang === 'ar' ? <PanelRight size={19} /> : <PanelLeft size={19} />}
          </button>
          <div className="deck-tools" ref={toolsRef}>
            <button type="button" className="deck-btn" onClick={toggleFullscreen} aria-pressed={fullscreen} aria-label={fullscreen ? (lang === 'ar' ? 'خروج من ملء الشاشة' : 'Exit full screen') : (lang === 'ar' ? 'ملء الشاشة' : 'Full screen')} title={fullscreen ? (lang === 'ar' ? 'خروج من ملء الشاشة' : 'Exit full screen') : (lang === 'ar' ? 'ملء الشاشة' : 'Full screen')}>
              {fullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
            </button>
            <div className="relative">
              <button type="button" className="deck-btn" aria-expanded={noticeOpen} onClick={() => openTool('notice')} aria-label={t('notifications')}>
                <Bell size={19} />
                {unread > 0 && <span className="badge-count">{unread > 99 ? '99+' : unread}</span>}
              </button>
              {noticeOpen && (
                <div className="pop end-0 top-12 w-[min(100vw-2rem,24rem)] max-sm:fixed max-sm:inset-x-4 max-sm:top-16 max-sm:w-auto">
                  <div className="flex items-center justify-between gap-3 px-2.5 pt-1.5 pb-2">
                    <div className="font-display text-base font-semibold">{t('notifications')}</div>
                    {unread > 0 && <button type="button" className="text-sm font-semibold text-[var(--accent)]" onClick={markAllRead}>{t('markAllRead')}</button>}
                  </div>
                  <div className="max-h-96 overflow-y-auto">
                    {notices.length === 0 && <div className="px-3 py-10 text-center text-sm text-muted">{t('noNotifications')}</div>}
                    {notices.map((item) => (
                      <button key={item.id} type="button" onClick={() => openNotice(item)} className={`block w-full rounded-xl px-2.5 py-2.5 text-start hover:bg-[var(--panel-2)] ${item.readAt ? 'opacity-65' : ''}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-sm font-semibold ${item.severity === 'danger' ? 'text-[var(--bad)]' : item.severity === 'warning' ? 'text-[var(--warn)]' : ''}`}>{item.title}</span>
                          <span className="shrink-0 text-xs text-muted">{formatRelative(item.createdAt)}</span>
                        </div>
                        <div className="mt-0.5 text-sm leading-6 text-muted">{item.body}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="relative">
              <button type="button" className="avatar" aria-expanded={userOpen} onClick={() => openTool('user')} aria-label={user?.fullName}>
                {initials(user?.fullName || 'م')}
              </button>
              {userOpen && (
                <div className="pop end-0 top-12">
                  <div className="px-2.5 pt-1.5 pb-2.5">
                    <div className="font-semibold">{user?.fullName}</div>
                    <div className="text-sm text-muted">{label(ROLE_LABELS[user?.role || ''] || user?.role || '')}</div>
                  </div>
                  <button type="button" className="pop-link" onClick={toggle}>
                    <span className="pop-icon">{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</span>
                    {theme === 'dark' ? t('lightMode') : t('darkMode')}
                  </button>
                  <button type="button" className="pop-link" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
                    <span className="pop-icon"><Languages size={17} /></span>
                    {lang === 'ar' ? 'English' : 'العربية'}
                  </button>
                  <button type="button" onClick={logout} className="pop-link text-[var(--bad)]">
                    <span className="pop-icon"><LogOut size={17} /></span>
                    {t('logout')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="min-h-0 min-w-0 flex-1">
          <div className="stage-inner">
            <PrintHeader global title={current ? label(current.label) : 'AK Tech'} />
            <Suspense fallback={<div className="pt-6"><PageSkeleton /></div>}>
              <Outlet />
            </Suspense>
          </div>
        </main>

      <nav className="dock no-print" aria-label={t('menu')}>
        {dock.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'is-active' : '')}>
            <item.icon size={21} />
            {item.to === '/' ? t('home') : label(item.label)}
          </NavLink>
        ))}
        <button type="button" onClick={() => setNavOpen(true)}>
          <LayoutGrid size={21} />
          {t('allPages')}
        </button>
        </nav>
      </div>
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
