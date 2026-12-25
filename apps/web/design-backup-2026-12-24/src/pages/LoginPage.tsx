import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { getApiBase, setApiBase } from '../lib/api';
import { useI18n } from '../lib/i18n';

const REMEMBER_KEY = 'm5azen.rememberUser';

export function LoginPage() {
  const { user, login } = useAuth();
  const { t, lang, setLang } = useI18n();
  const remembered = localStorage.getItem(REMEMBER_KEY) || '';
  const [username, setUsername] = useState(remembered);
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(!!remembered);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [apiUrl, setApiUrl] = useState(getApiBase());
  const [showApi, setShowApi] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      setApiBase(apiUrl);
      await login(username.trim(), password);
      if (remember) localStorage.setItem(REMEMBER_KEY, username.trim());
      else localStorage.removeItem(REMEMBER_KEY);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('loginFailed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-shell">
      <section className="login-poster">
        <div className="flex items-center gap-3">
          <span className="brand-mark">AK</span>
          <div>
            <div className="font-display text-sm">AK Tech</div>
            <div className="text-[11px] text-white/70">{t('appShort')}</div>
          </div>
        </div>
        <div>
          <h1>{t('loginLead')}</h1>
          <p className="mt-4 max-w-sm text-sm leading-7 text-white/75">{t('loginNote')}</p>
        </div>
        <div className="font-display text-xs tracking-wide text-white/55">{t('openOps')}</div>
      </section>

      <section className="login-form">
        <div className="flex items-center justify-end">
          <button type="button" className="h-9 border border-[var(--line)] px-2 text-xs" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
            {lang === 'ar' ? 'EN' : 'ع'}
          </button>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
          <h2 className="page-title">{t('login')}</h2>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-medium">{t('username')}</span>
              <input
                className="h-11 w-full border border-[var(--line)] bg-[var(--paper)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus={!remembered}
                autoComplete="username"
                dir="auto"
                required
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium">{t('password')}</span>
              <span className="flex h-11 items-center border border-[var(--line)] bg-[var(--paper)] px-3 focus-within:border-[var(--accent)]">
                <input
                  className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                  onBlur={() => setCapsLock(false)}
                  autoFocus={!!remembered}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="text-[var(--muted)]"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
              {capsLock && <span className="mt-1 flex items-center gap-1 text-xs text-[#8a5a12]"><AlertCircle size={12} /> {t('capsLock')}</span>}
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              {t('remember')}
            </label>

            {error && (
              <div className="flex items-start gap-2 border border-[#e4c8c4] bg-[#f8e8e6] px-3 py-2 text-sm text-[#9d2f2f]">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center bg-[var(--charcoal)] text-sm font-medium text-[var(--ice)] disabled:opacity-60"
            >
              {loading ? t('signingIn') : t('login')}
            </button>
          </form>

          <div className="mt-6 border-t border-[var(--line)] pt-4">
            <button type="button" onClick={() => setShowApi((v) => !v)} className="text-xs text-muted">
              {t('connection')}
            </button>
            {showApi && (
              <div className="mt-2">
                <input
                  className="h-9 w-full border border-[var(--line)] bg-[var(--paper)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  placeholder="http://192.168.1.10:3002"
                  dir="ltr"
                />
                <p className="mt-1.5 text-[11px] leading-5 text-muted">{t('connectionHint')}</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
