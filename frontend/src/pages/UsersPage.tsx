import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { KeyRound, Search, ShieldCheck, UserCheck, UserX, X } from 'lucide-react';
import { api } from '../api/client.ts';
import { useAuthStore } from '../stores/auth.ts';
import type { AdministrativeUser } from '../types/api.ts';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../components/ui.tsx';

const passwordSchema = z.object({
  newPassword: z.string().min(12, 'Use at least 12 characters').max(256)
    .regex(/[A-Z]/, 'Add an uppercase letter')
    .regex(/[a-z]/, 'Add a lowercase letter')
    .regex(/\d/, 'Add a number')
    .regex(/[^A-Za-z0-9]/, 'Add a symbol'),
  confirmPassword: z.string(),
}).refine((value) => value.newPassword === value.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });
type PasswordForm = z.infer<typeof passwordSchema>;

export function UsersPage() {
  const { t } = useTranslation();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [resetTarget, setResetTarget] = useState<AdministrativeUser | null>(null);
  const [notice, setNotice] = useState('');
  const query = useQuery({ queryKey: ['users'], queryFn: () => api<AdministrativeUser[]>('/users') });
  const users = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return query.data ?? [];
    return (query.data ?? []).filter((user) => [user.username, user.displayName, ...user.roles.map(({ role }) => role.name), ...user.memberships.map(({ organization }) => organization.name)].some((value) => value.toLocaleLowerCase().includes(term)));
  }, [query.data, search]);
  const statusMutation = useMutation({
    mutationFn: ({ user, active }: { user: AdministrativeUser; active: boolean }) => api<AdministrativeUser>(`/users/${user.id}/status`, { method: 'PATCH', body: JSON.stringify({ active }) }),
    onSuccess: (user) => {
      setNotice(user.active ? t('userActivated') : t('userDeactivated'));
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });
  const changeStatus = (user: AdministrativeUser) => {
    const active = !user.active;
    if (!window.confirm(active ? t('confirmActivate') : t('confirmDeactivate'))) return;
    statusMutation.mutate({ user, active });
  };

  return <div className="page-stack">
    <div className="page-heading"><div><p className="eyebrow">IDENTITY &amp; ACCESS</p><h1>{t('users')}</h1><p>{t('usersDescription')}</p></div></div>
    {notice && <div className="success-notice" role="status"><ShieldCheck size={18}/>{notice}</div>}
    {statusMutation.isError && <div className="form-error" role="alert">{statusMutation.error.message}</div>}
    <Card className="table-card">
      <div className="table-toolbar"><label className="search-field"><Search size={17}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`${t('searchUsers')}…`}/></label><span className="record-count">{users.length} {t('usersCount')}</span></div>
      {query.isLoading ? <LoadingState label={t('loading')}/> : query.isError ? <ErrorState title={t('errorTitle')} message={query.error.message} retry={() => void query.refetch()}/> : users.length === 0 ? <EmptyState title={t('noResults')}/> : <div className="table-scroll"><table><thead><tr><th>{t('user')}</th><th>{t('role')}</th><th>{t('organizations')}</th><th>{t('status')}</th><th>{t('security')}</th><th>{t('actions')}</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}>
        <td><div className="user-identity"><strong>{user.displayName}</strong><span className="code">{user.username}</span></div></td>
        <td><div className="chip-list">{user.roles.map(({ role }) => <Badge key={role.code} tone="blue">{role.name}</Badge>)}</div></td>
        <td>{user.memberships.length ? user.memberships.map(({ organization }) => organization.name).join(', ') : '—'}</td>
        <td><Badge tone={user.active ? 'green' : 'red'}>{user.active ? t('active') : t('inactive')}</Badge></td>
        <td><div className="security-state"><span>{t('failedLogins')}: {user.failedLoginCount}</span>{user.lockedUntil && new Date(user.lockedUntil) > new Date() && <Badge tone="amber">{t('locked')}</Badge>}</div></td>
        <td><div className="row-actions"><Button variant="secondary" onClick={() => setResetTarget(user)}><KeyRound size={15}/>{t('resetPassword')}</Button><Button variant={user.active ? 'danger' : 'secondary'} disabled={user.id === currentUserId || statusMutation.isPending} onClick={() => changeStatus(user)}>{user.active ? <UserX size={15}/> : <UserCheck size={15}/>} {user.active ? t('deactivate') : t('activate')}</Button></div></td>
      </tr>)}</tbody></table></div>}
    </Card>
    {resetTarget && <ResetPasswordDialog user={resetTarget} close={() => setResetTarget(null)} completed={() => { setResetTarget(null); setNotice(t('passwordResetComplete')); void queryClient.invalidateQueries({ queryKey: ['users'] }); }}/>}</div>;
}

function ResetPasswordDialog({ user, close, completed }: { user: AdministrativeUser; close: () => void; completed: () => void }) {
  const { t } = useTranslation();
  const [requestError, setRequestError] = useState('');
  const { register, handleSubmit, formState: { errors } } = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });
  const mutation = useMutation({
    mutationFn: (values: PasswordForm) => api(`/users/${user.id}/reset-password`, { method: 'POST', body: JSON.stringify({ newPassword: values.newPassword }) }),
    onSuccess: completed,
    onError: (cause) => setRequestError(cause instanceof Error ? cause.message : t('errorTitle')),
  });
  return <div className="dialog-backdrop" role="presentation"><section className="dialog compact-dialog" role="dialog" aria-modal="true" aria-labelledby="reset-password-title"><header><div><p className="eyebrow">ACCOUNT SECURITY</p><h2 id="reset-password-title">{t('resetPassword')}</h2><p>{user.displayName} · <span className="code">{user.username}</span></p></div><button className="icon-button" onClick={close} aria-label={t('close')}><X/></button></header><form onSubmit={handleSubmit((values) => mutation.mutate(values))}><p className="password-guidance">{t('passwordRequirements')}</p><div className="form-grid"><label className="form-wide"><span>{t('newPassword')}</span><input type="password" autoComplete="new-password" {...register('newPassword')}/>{errors.newPassword && <small>{errors.newPassword.message}</small>}</label><label className="form-wide"><span>{t('confirmPassword')}</span><input type="password" autoComplete="new-password" {...register('confirmPassword')}/>{errors.confirmPassword && <small>{errors.confirmPassword.message}</small>}</label></div>{requestError && <div className="form-error" role="alert">{requestError}</div>}<footer><Button type="button" variant="secondary" onClick={close}>{t('cancel')}</Button><Button type="submit" loading={mutation.isPending}>{t('resetPassword')}</Button></footer></form></section></div>;
}
