import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Anchor, CalendarDays, Edit3, Plus, Ship, X } from 'lucide-react';
import { api } from '../api/client.ts';
import { useAuthStore } from '../stores/auth.ts';
import type { BerthRecord, BerthReservation, VesselVisitSummary } from '../types/api.ts';
import { Badge, Button, Card, ErrorState, LoadingState, toneForStatus } from '../components/ui.tsx';

const formSchema = z.object({ berthId: z.string().min(1), vesselVisitId: z.string().min(1), startsAt: z.string().min(1), endsAt: z.string().min(1), bufferMinutes: z.number().int().min(0).max(1440) }).refine((value) => new Date(value.endsAt) > new Date(value.startsAt), { path: ['endsAt'], message: 'End must be after start' });
type ReservationForm = z.infer<typeof formSchema>;
const DAY_MS = 86_400_000;

export function BerthSchedulePage() {
  const { t, i18n } = useTranslation();
  const canAssign = useAuthStore((state) => state.user?.permissions.includes('berth.assign'));
  const queryClient = useQueryClient();
  const [windowStart, setWindowStart] = useState(() => { const date = new Date(); date.setHours(0, 0, 0, 0); return date; });
  const [editing, setEditing] = useState<BerthReservation | 'new' | null>(null);
  const berths = useQuery({ queryKey: ['berths'], queryFn: () => api<BerthRecord[]>('/berths'), refetchInterval: 30_000 });
  const visits = useQuery({ queryKey: ['vessel-visits'], queryFn: () => api<VesselVisitSummary[]>('/vessel-visits') });
  const days = useMemo(() => Array.from({ length: 14 }, (_, index) => new Date(windowStart.getTime() + index * DAY_MS)), [windowStart]);
  const cancelMutation = useMutation({ mutationFn: (reservation: BerthReservation) => api(`/berths/reservations/${reservation.id}/cancel`, { method: 'POST' }), onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['berths'] }) });
  if (berths.isLoading || visits.isLoading) return <LoadingState label={t('loading')}/>;
  if (berths.isError) return <ErrorState title={t('errorTitle')} message={berths.error.message} retry={() => void berths.refetch()}/>;
  const end = windowStart.getTime() + 14 * DAY_MS;
  const visible = (reservation: BerthReservation) => new Date(reservation.startsAt).getTime() < end && new Date(reservation.endsAt).getTime() > windowStart.getTime() && reservation.status !== 'CANCELLED';
  const position = (reservation: BerthReservation) => {
    const start = Math.max(windowStart.getTime(), new Date(reservation.startsAt).getTime());
    const finish = Math.min(end, new Date(reservation.endsAt).getTime());
    return { left: `${((start - windowStart.getTime()) / (14 * DAY_MS)) * 100}%`, width: `${Math.max(1.2, ((finish - start) / (14 * DAY_MS)) * 100)}%` };
  };
  return <div className="page-stack"><div className="page-heading"><div><p className="eyebrow">VESSEL PLANNING</p><h1>{t('berths')}</h1><p>{t('berthDescription')}</p></div>{canAssign && <Button onClick={() => setEditing('new')}><Plus size={17}/>{t('reserveBerth')}</Button>}</div>
    <Card className="schedule-controls"><Button variant="secondary" onClick={() => setWindowStart(new Date(windowStart.getTime() - 7 * DAY_MS))}>← 7 {t('days')}</Button><div><CalendarDays size={18}/><strong>{new Intl.DateTimeFormat(i18n.language === 'ar' ? 'ar-SY' : 'en-US', { dateStyle: 'medium' }).format(windowStart)} – {new Intl.DateTimeFormat(i18n.language === 'ar' ? 'ar-SY' : 'en-US', { dateStyle: 'medium' }).format(days.at(-1)!)}</strong></div><Button variant="secondary" onClick={() => setWindowStart(new Date(windowStart.getTime() + 7 * DAY_MS))}>7 {t('days')} →</Button></Card>
    <Card className="gantt-card"><div className="gantt-header"><div>{t('berth')}</div>{days.map((day) => <div key={day.toISOString()}><strong>{new Intl.DateTimeFormat(i18n.language === 'ar' ? 'ar-SY' : 'en-US', { weekday: 'short' }).format(day)}</strong><span>{day.getDate()}</span></div>)}</div>{berths.data?.map((berth) => <div className="gantt-row" key={berth.id}><div className="berth-label"><Anchor size={17}/><div><strong>{berth.code}</strong><span>{berth.lengthMeters}m · {berth.maxDraftMeters}m</span></div></div><div className="gantt-track">{days.map((day) => <i key={day.toISOString()}/>)}{berth.reservations.filter(visible).map((reservation) => <button key={reservation.id} className="reservation-bar" style={position(reservation)} onClick={() => canAssign && setEditing(reservation)} title={`${reservation.vesselVisit.vessel.name} · ${reservation.vesselVisit.voyageNumber}`}><Ship size={13}/><span>{reservation.vesselVisit.vessel.name}</span><small>{reservation.vesselVisit.voyageNumber}</small>{canAssign && <Edit3 size={12}/>}</button>)}</div></div>)}</Card>
    <Card className="schedule-list"><h2>{t('upcomingReservations')}</h2>{berths.data?.flatMap((berth) => berth.reservations.filter(visible).map((reservation) => ({ berth, reservation }))).sort((a, b) => a.reservation.startsAt.localeCompare(b.reservation.startsAt)).map(({ berth, reservation }) => <article key={reservation.id}><div><Badge tone={toneForStatus(reservation.vesselVisit.status)}>{reservation.vesselVisit.status}</Badge><strong>{reservation.vesselVisit.vessel.name}</strong><span>{reservation.vesselVisit.voyageNumber}</span></div><div><strong>{berth.code}</strong><span>{new Intl.DateTimeFormat(i18n.language === 'ar' ? 'ar-SY' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(reservation.startsAt))}</span></div></article>)}</Card>
    {editing && <ReservationDialog reservation={editing === 'new' ? undefined : editing} berths={berths.data ?? []} visits={visits.data ?? []} close={() => setEditing(null)} completed={() => { setEditing(null); void queryClient.invalidateQueries({ queryKey: ['berths'] }); }} cancel={(reservation) => { if (window.confirm(t('confirmCancelReservation'))) cancelMutation.mutate(reservation); setEditing(null); }}/>}</div>;
}

function localInput(date: string | Date) { const value = new Date(date); return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); }
function ReservationDialog({ reservation, berths, visits, close, completed, cancel }: { reservation?: BerthReservation | undefined; berths: BerthRecord[]; visits: VesselVisitSummary[]; close: () => void; completed: () => void; cancel: (reservation: BerthReservation) => void }) {
  const { t } = useTranslation(); const [requestError, setRequestError] = useState('');
  const start = reservation?.startsAt ?? new Date(Date.now() + DAY_MS).toISOString(); const finish = reservation?.endsAt ?? new Date(Date.now() + 2 * DAY_MS).toISOString();
  const { register, handleSubmit, formState: { errors } } = useForm<ReservationForm>({ resolver: zodResolver(formSchema), defaultValues: { berthId: reservation?.berthId ?? berths[0]?.id ?? '', vesselVisitId: reservation?.vesselVisitId ?? visits.find((visit) => visit.reservations.length === 0)?.id ?? visits[0]?.id ?? '', startsAt: localInput(start), endsAt: localInput(finish), bufferMinutes: reservation?.bufferMinutes ?? 30 } });
  const mutation = useMutation({ mutationFn: (values: ReservationForm) => api(reservation ? `/berths/reservations/${reservation.id}` : '/berths/reservations', { method: reservation ? 'PATCH' : 'POST', body: JSON.stringify(values) }), onSuccess: completed, onError: (cause) => setRequestError(cause instanceof Error ? cause.message : t('errorTitle')) });
  return <div className="dialog-backdrop"><section className="dialog compact-dialog" role="dialog" aria-modal="true" aria-labelledby="reservation-title"><header><div><p className="eyebrow">BERTH PLAN</p><h2 id="reservation-title">{reservation ? t('editReservation') : t('reserveBerth')}</h2></div><button className="icon-button" onClick={close} aria-label={t('close')}><X/></button></header><form onSubmit={handleSubmit((values) => mutation.mutate(values))}><div className="form-grid"><label><span>{t('berth')}</span><select {...register('berthId')}>{berths.filter((berth) => berth.active).map((berth) => <option value={berth.id} key={berth.id}>{berth.code} · {berth.name}</option>)}</select></label><label><span>{t('vesselVisit')}</span><select disabled={Boolean(reservation)} {...register('vesselVisitId')}>{visits.map((visit) => <option value={visit.id} key={visit.id}>{visit.vessel.name} · {visit.voyageNumber}</option>)}</select></label><label><span>{t('startsAt')}</span><input type="datetime-local" {...register('startsAt')}/>{errors.startsAt && <small>{errors.startsAt.message}</small>}</label><label><span>{t('endsAt')}</span><input type="datetime-local" {...register('endsAt')}/>{errors.endsAt && <small>{errors.endsAt.message}</small>}</label><label><span>{t('bufferMinutes')}</span><input type="number" {...register('bufferMinutes', { valueAsNumber: true })}/>{errors.bufferMinutes && <small>{errors.bufferMinutes.message}</small>}</label></div>{requestError && <div className="form-error">{requestError}</div>}<footer>{reservation && <Button type="button" variant="danger" onClick={() => cancel(reservation)}>{t('cancelReservation')}</Button>}<span className="footer-spacer"/><Button type="button" variant="secondary" onClick={close}>{t('close')}</Button><Button type="submit" loading={mutation.isPending}>{t('save')}</Button></footer></form></section></div>;
}
