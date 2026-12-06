import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Anchor, Boxes, Languages, LockKeyhole, UserRound } from 'lucide-react';
import { api } from '../api/client.ts';
import { useAuthStore } from '../stores/auth.ts';
import type { User } from '../types/api.ts';
import { Button } from '../components/ui.tsx';

const schema = z.object({ username: z.string().min(3), password: z.string().min(8) });
type LoginValues = z.infer<typeof schema>;

export function LoginPage() {
  const { t, i18n } = useTranslation(); const setSession = useAuthStore((state) => state.setSession); const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginValues>({ resolver: zodResolver(schema), defaultValues: { username: 'admin', password: 'PortexDemo2026!' } });
  const submit = async (values: LoginValues) => { try { setError(''); const result = await api<{ accessToken: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify(values) }); setSession(result.accessToken, result.user); } catch (cause) { setError(cause instanceof Error ? cause.message : t('invalidLogin')); } };
  return <main className="login-page">
    <section className="login-visual"><div className="port-grid"/><div className="login-brand"><div className="brand-mark"><Boxes size={30}/></div><div><strong>PORTEX</strong><span>{t('appSubtitle')}</span></div></div><div className="visual-copy"><Anchor size={32}/><h1>Clarity from berth to gate.</h1><p>One operational picture for vessels, yard inventory, customs, equipment, finance and truck flow.</p></div><div className="visual-stats"><span><strong>24/7</strong> operations view</span><span><strong>10</strong> role workspaces</span><span><strong>LAN</strong> ready</span></div></section>
    <section className="login-panel"><button className="language-float" onClick={() => void i18n.changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')}><Languages size={17}/>{t('language')}</button><form onSubmit={handleSubmit(submit)}><div className="mobile-login-brand"><Boxes/><strong>PORTEX</strong></div><p className="eyebrow">SECURE OPERATIONS CONSOLE</p><h2>{t('signIn')}</h2><p className="muted">{t('demoHint')}</p><label><span>{t('username')}</span><div className="input-icon"><UserRound size={18}/><input autoComplete="username" {...register('username')} /></div>{errors.username && <small>{t('required')}</small>}</label><label><span>{t('password')}</span><div className="input-icon"><LockKeyhole size={18}/><input type="password" autoComplete="current-password" {...register('password')} /></div>{errors.password && <small>{t('required')}</small>}</label>{error && <div className="form-error" role="alert">{error}</div>}<Button type="submit" loading={isSubmitting}>{isSubmitting ? t('signingIn') : t('signIn')}</Button><div className="login-note"><ShieldMini/>Credentials are used only by this local PORTEX installation.</div></form></section>
  </main>;
}
function ShieldMini() { return <LockKeyhole size={15}/>; }
