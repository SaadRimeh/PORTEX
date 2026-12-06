import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createColumnHelper, flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Filter, Plus, Search, X } from 'lucide-react';
import { api } from '../api/client.ts';
import type { ContainerVisit, Paginated } from '../types/api.ts';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, toneForStatus } from '../components/ui.tsx';

const helper = createColumnHelper<ContainerVisit>();
const containerSchema = z.object({
  number: z.string().regex(/^[A-Za-z]{4}[0-9]{7}$/, 'Use an ISO 6346 number with check digit'), isoSizeType: z.string().regex(/^\d{2}[A-Za-z0-9]{2}$/),
  sizeFeet: z.enum(['20', '40', '45']), heightCode: z.string().min(1), equipmentType: z.enum(['DRY','REEFER','HAZARDOUS','TANK','OPEN_TOP','FLAT_RACK','OUT_OF_GAUGE']), category: z.enum(['IMPORT','EXPORT','TRANSSHIPMENT','EMPTY']),
  billOfLading: z.string().optional(), bookingNumber: z.string().optional(), cargoDescription: z.string().optional(), reeferRequired: z.boolean(), outOfGauge: z.boolean(),
});
type ContainerForm = z.infer<typeof containerSchema>;

export function ContainersPage() {
  const { t, i18n } = useTranslation(); const queryClient = useQueryClient(); const [page, setPage] = useState(1); const [search, setSearch] = useState(''); const [category, setCategory] = useState(''); const [showCreate, setShowCreate] = useState(false);
  const query = useQuery({ queryKey: ['containers', page, search, category], queryFn: () => api<Paginated<ContainerVisit>>(`/containers?page=${page}&pageSize=20&search=${encodeURIComponent(search)}&category=${category}`) });
  const columns = useMemo(() => [
    helper.accessor((row) => row.container.number, { id: 'number', header: t('containerNumber'), cell: (info) => <strong className="code" dir="ltr">{info.getValue()}</strong> }),
    helper.accessor('category', { header: t('category'), cell: (info) => <Badge tone="cyan">{info.getValue()}</Badge> }),
    helper.accessor((row) => row.container.isoSizeType, { id: 'type', header: t('type'), cell: (info) => <span>{info.getValue()}</span> }),
    helper.accessor('operationalStatus', { header: t('status'), cell: (info) => <Badge tone={toneForStatus(info.getValue())}>{info.getValue().replaceAll('_',' ')}</Badge> }),
    helper.accessor('customsStatus', { header: t('customsStatus'), cell: (info) => <Badge tone={toneForStatus(info.getValue())}>{info.getValue().replaceAll('_',' ')}</Badge> }),
    helper.accessor('paymentStatus', { header: t('paymentStatus'), cell: (info) => <Badge tone={toneForStatus(info.getValue())}>{info.getValue().replaceAll('_',' ')}</Badge> }),
    helper.accessor((row) => row.occupancy?.yardSlot.code ?? '—', { id: 'location', header: t('yardPosition'), cell: (info) => <span className="code">{info.getValue()}</span> }),
    helper.accessor('updatedAt', { header: t('lastUpdated'), cell: (info) => new Intl.DateTimeFormat(i18n.language === 'ar' ? 'ar-SY' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(info.getValue())) }),
  ], [t, i18n.language]);
  const table = useReactTable({ data: query.data?.items ?? [], columns, getCoreRowModel: getCoreRowModel(), manualPagination: true });
  return <div className="page-stack"><div className="page-heading"><div><p className="eyebrow">INVENTORY CONTROL</p><h1>{t('containers')}</h1><p>Physical equipment, active visits, clearances and yard positions.</p></div><Button onClick={() => setShowCreate(true)}><Plus size={17}/>{t('addContainer')}</Button></div>
    <Card className="table-card"><div className="table-toolbar"><label className="search-field"><Search size={17}/><input placeholder={`${t('search')}…`} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }}/></label><label className="select-field"><Filter size={16}/><select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}><option value="">{t('all')} {t('category').toLowerCase()}</option><option>IMPORT</option><option>EXPORT</option><option>TRANSSHIPMENT</option><option>EMPTY</option></select></label></div>
      {query.isLoading ? <LoadingState label={t('loading')}/> : query.isError ? <ErrorState title={t('errorTitle')} message={query.error.message} retry={() => void query.refetch()}/> : query.data?.items.length === 0 ? <EmptyState title={t('noResults')}/> : <div className="table-scroll"><table><thead>{table.getHeaderGroups().map((group) => <tr key={group.id}>{group.headers.map((header) => <th key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</th>)}</tr>)}</thead><tbody>{table.getRowModel().rows.map((row) => <tr key={row.id}>{row.getVisibleCells().map((cell) => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody></table></div>}
      <div className="pagination"><span>{t('page')} {query.data?.meta.page ?? 1} {t('of')} {query.data?.meta.pageCount ?? 1} · {query.data?.meta.total ?? 0} records</span><div><Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16}/>{t('previous')}</Button><Button variant="secondary" disabled={page >= (query.data?.meta.pageCount ?? 1)} onClick={() => setPage(page + 1)}>{t('next')}<ChevronRight size={16}/></Button></div></div>
    </Card>{showCreate && <CreateContainerDialog close={() => setShowCreate(false)} created={() => { setShowCreate(false); void queryClient.invalidateQueries({ queryKey: ['containers'] }); }}/>}</div>;
}

function CreateContainerDialog({ close, created }: { close: () => void; created: () => void }) {
  const { t } = useTranslation(); const [error, setError] = useState(''); const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ContainerForm>({ resolver: zodResolver(containerSchema), defaultValues: { isoSizeType: '22G1', sizeFeet: '20', heightCode: 'STANDARD', equipmentType: 'DRY', category: 'IMPORT', reeferRequired: false, outOfGauge: false } });
  const mutation = useMutation({ mutationFn: (values: ContainerForm) => api('/containers', { method: 'POST', body: JSON.stringify({ ...values, sizeFeet: Number(values.sizeFeet) }) }), onSuccess: created, onError: (cause) => setError(cause instanceof Error ? cause.message : 'Unable to create container') });
  return <div className="dialog-backdrop" role="presentation"><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="create-title"><header><div><p className="eyebrow">NEW ACTIVE VISIT</p><h2 id="create-title">{t('addContainer')}</h2></div><button className="icon-button" onClick={close}><X/></button></header><form onSubmit={handleSubmit((values) => mutation.mutate(values))}><div className="form-grid"><Field label="ISO 6346 number" error={errors.number?.message}><input dir="ltr" placeholder="BICU1234565" {...register('number')}/></Field><Field label="ISO size/type" error={errors.isoSizeType?.message}><input dir="ltr" {...register('isoSizeType')}/></Field><Field label="Length" error={errors.sizeFeet?.message}><select {...register('sizeFeet')}><option>20</option><option>40</option><option>45</option></select></Field><Field label="Category" error={errors.category?.message}><select {...register('category')}><option>IMPORT</option><option>EXPORT</option><option>TRANSSHIPMENT</option><option>EMPTY</option></select></Field><Field label="Equipment type" error={errors.equipmentType?.message}><select {...register('equipmentType')}><option>DRY</option><option>REEFER</option><option>HAZARDOUS</option><option>TANK</option><option>OPEN_TOP</option><option>FLAT_RACK</option><option>OUT_OF_GAUGE</option></select></Field><Field label="Height code" error={errors.heightCode?.message}><select {...register('heightCode')}><option>STANDARD</option><option>HIGH_CUBE</option></select></Field><Field label="Bill of lading" error={errors.billOfLading?.message}><input {...register('billOfLading')}/></Field><Field label="Booking number" error={errors.bookingNumber?.message}><input {...register('bookingNumber')}/></Field><Field label="Cargo description" error={errors.cargoDescription?.message} wide><textarea rows={3} {...register('cargoDescription')}/></Field><label className="checkbox"><input type="checkbox" {...register('reeferRequired')}/><span>Reefer power required</span></label><label className="checkbox"><input type="checkbox" {...register('outOfGauge')}/><span>Out of gauge</span></label></div>{error && <div className="form-error">{error}</div>}<footer><Button type="button" variant="secondary" onClick={close}>{t('cancel')}</Button><Button type="submit" loading={isSubmitting || mutation.isPending}>{t('create')}</Button></footer></form></section></div>;
}
function Field({ label, error, children, wide }: { label: string; error?: string | undefined; children: React.ReactNode; wide?: boolean | undefined }) { return <label className={wide ? 'form-wide' : ''}><span>{label}</span>{children}{error && <small>{error}</small>}</label>; }
