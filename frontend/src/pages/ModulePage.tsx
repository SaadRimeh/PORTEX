import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Database, LockKeyhole } from 'lucide-react';
import { api } from '../api/client.ts';
import { useAuthStore } from '../stores/auth.ts';
import { Card, EmptyState, ErrorState, LoadingState } from '../components/ui.tsx';

export function ModulePage({ titleKey, endpoint, permission, paginated = false }: { titleKey: string; endpoint: string; permission?: string; paginated?: boolean }) {
  const { t } = useTranslation(); const user = useAuthStore((state) => state.user); const allowed = !permission || user?.permissions.includes(permission);
  const query = useQuery({ queryKey: ['module', endpoint], queryFn: () => api<unknown>(endpoint), enabled: Boolean(allowed) });
  if (!allowed) return <Card className="no-access"><LockKeyhole size={40}/><h1>{t('noAccess')}</h1><p>{t('restricted')}</p></Card>;
  if (query.isLoading) return <LoadingState label={t('loading')}/>; if (query.isError) return <ErrorState title={t('errorTitle')} message={query.error.message} retry={() => void query.refetch()}/>;
  const payload = query.data as { items?: unknown[] } | unknown[]; const records = Array.isArray(payload) ? payload : paginated ? payload.items ?? [] : [payload];
  return <div className="page-stack"><div className="page-heading"><div><p className="eyebrow">{t('operationalModules').toUpperCase()}</p><h1>{t(titleKey)}</h1><p>{t('comingData')}</p></div></div><Card className="record-browser">{records.length === 0 ? <EmptyState title={t('empty')}/> : <><div className="record-browser-heading"><Database size={18}/><strong>{records.length} live records</strong><span>Read from {endpoint}</span></div><div className="record-grid">{records.slice(0, 50).map((record, index) => <RecordCard key={String((record as { id?: string }).id ?? index)} record={record as Record<string, unknown>}/>)}</div></>}</Card></div>;
}
function RecordCard({ record }: { record: Record<string, unknown> }) { const title = String(record.name ?? record.number ?? record.reference ?? record.code ?? record.username ?? record.id ?? 'Record'); const entries = Object.entries(record).filter(([, value]) => ['string','number','boolean'].includes(typeof value)).slice(0, 6); return <article className="record-card"><h3>{title}</h3>{entries.map(([key, value]) => <div key={key}><span>{key.replace(/([A-Z])/g, ' $1')}</span><strong>{String(value)}</strong></div>)}</article>; }
