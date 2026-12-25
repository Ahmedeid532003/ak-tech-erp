import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../lib/auth';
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
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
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
      <img className="login-logo" src="/brand-logo.png" alt="AK Tech" />
      <section className="login-card">
        <div>
          <h1 className="page-title text-center">{t('login')}</h1>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block font-medium">{t('username')}</span>
              <input
                className="h-11 w-full rounded-md border border-[var(--line-strong)] bg-[var(--panel)] px-4 text-base outline-none focus:border-[var(--accent)]"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus={!remembered}
                autoComplete="username"
                dir="auto"
                required
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block font-medium">{t('password')}</span>
              <span className="pw-field flex h-11 items-center rounded-md border border-[var(--line-strong)] bg-[var(--panel)] px-4 focus-within:border-[var(--accent)]">
                <input
                  className="h-full min-w-0 flex-1 bg-transparent text-base outline-none"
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
              {capsLock && <span className="mt-1 flex items-center gap-1 text-xs text-[var(--warn)]"><AlertCircle size={12} /> {t('capsLock')}</span>}
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              {t('remember')}
            </label>

            {error && (
              <div className="flex items-start gap-2 rounded-md bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center rounded-md bg-[var(--cta)] text-base font-semibold text-[var(--cta-ink)] transition-colors hover:bg-[var(--cta-hover)] disabled:opacity-60"
            >
              {loading ? t('signingIn') : t('login')}
            </button>
          </form>
        </div>
      </section>
      <button type="button" className="text-sm font-semibold text-muted" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
        {lang === 'ar' ? 'English' : 'العربية'}
      </button>
    </div>
  );
}
