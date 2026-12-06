import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass } from 'lucide-react';
import { Button, Card } from '../components/ui.tsx';
export function NotFoundPage() { const { t } = useTranslation(); return <Card className="no-access"><Compass size={44}/><h1>{t('pageNotFound')}</h1><Link to="/"><Button>{t('backDashboard')}</Button></Link></Card>; }
