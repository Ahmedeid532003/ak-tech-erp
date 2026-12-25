import { Link } from 'react-router-dom';
import { Button } from '../components/ui';
import { useI18n } from '../lib/i18n';

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="panel mx-auto mt-10 max-w-2xl !p-0">
      <img src="/brand-mark.png" alt="" className="h-16 w-auto ms-7 mt-7" />
      <div className="p-7">
        <h1 className="text-2xl font-bold">{t('notFound')}</h1>
        <p className="mt-1 text-muted">{t('notFoundHint')}</p>
        <Link to="/" className="mt-5 inline-block"><Button size="lg">{t('backDashboard')}</Button></Link>
      </div>
    </div>
  );
}
