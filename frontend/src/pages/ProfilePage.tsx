import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { api } from '../api/client.ts';
import { useAuthStore } from '../stores/auth.ts';
import { Button, Card } from '../components/ui.tsx';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(8),
  newPassword: z.string().min(12, 'Use at least 12 characters').max(256).regex(/[A-Z]/, 'Add an uppercase letter').regex(/[a-z]/, 'Add a lowercase letter').regex(/\d/, 'Add a number').regex(/[^A-Za-z0-9]/, 'Add a symbol'),
  confirmPassword: z.string(),
}).refine((value) => value.newPassword === value.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });
type ChangePasswordForm = z.infer<typeof changePasswordSchema>;

export function ProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const auth = useAuthStore();
  const [requestError, setRequestError] = useState('');
  const { register, handleSubmit, formState: { errors } } = useForm<ChangePasswordForm>({ resolver: zodResolver(changePasswordSchema) });
  const mutation = useMutation({
    mutationFn: (values: ChangePasswordForm) => api<void>('/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: values.currentPassword, newPassword: values.newPassword }) }),
    onSuccess: () => { auth.clear(); navigate('/login', { replace: true }); },
    onError: (cause) => setRequestError(cause instanceof Error ? cause.message : t('errorTitle')),
  });
  return <div className="page-stack narrow-page"><div className="page-heading"><div><p className="eyebrow">ACCOUNT SECURITY</p><h1>{t('profile')}</h1><p>{t('profileDescription')}</p></div></div><Card className="profile-card"><div className="profile-summary"><div className="profile-shield"><ShieldCheck/></div><div><strong>{auth.user?.displayName}</strong><span className="code">{auth.user?.username}</span><div className="chip-list">{auth.user?.roles.map((role) => <span key={role}>{role}</span>)}</div></div></div><form onSubmit={handleSubmit((values) => mutation.mutate(values))}><div className="form-title"><KeyRound size={20}/><div><h2>{t('changePassword')}</h2><p>{t('passwordRequirements')}</p></div></div><div className="form-grid"><label className="form-wide"><span>{t('currentPassword')}</span><input type="password" autoComplete="current-password" {...register('currentPassword')}/>{errors.currentPassword && <small>{errors.currentPassword.message}</small>}</label><label className="form-wide"><span>{t('newPassword')}</span><input type="password" autoComplete="new-password" {...register('newPassword')}/>{errors.newPassword && <small>{errors.newPassword.message}</small>}</label><label className="form-wide"><span>{t('confirmPassword')}</span><input type="password" autoComplete="new-password" {...register('confirmPassword')}/>{errors.confirmPassword && <small>{errors.confirmPassword.message}</small>}</label></div>{requestError && <div className="form-error" role="alert">{requestError}</div>}<div className="profile-actions"><Button type="submit" loading={mutation.isPending}>{t('changePassword')}</Button></div></form></Card></div>;
}
