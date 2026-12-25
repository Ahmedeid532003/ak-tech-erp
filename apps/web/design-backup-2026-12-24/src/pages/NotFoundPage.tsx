import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui';
import { useI18n } from '../lib/i18n';

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <Card className="mx-auto mt-10 max-w-lg">
      <div className="text-3xl font-semibold">404</div>
      <h1 className="mt-2 text-lg font-medium">{t('notFound')}</h1>
      <p className="mt-1 text-sm text-muted">{t('notFoundHint')}</p>
      <Link to="/" className="mt-4 inline-block"><Button>{t('backDashboard')}</Button></Link>
    </Card>
  );
}
