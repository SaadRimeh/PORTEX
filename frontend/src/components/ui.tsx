import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { twMerge } from 'tailwind-merge';

export function Button({ className, variant = 'primary', loading, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; loading?: boolean }) {
  return <button className={twMerge('button', `button-${variant}`, className)} disabled={loading || props.disabled} {...props}>{loading && <LoaderCircle size={16} className="spin" />}{children}</button>;
}
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div className={twMerge('card', className)} {...props} />; }
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'blue' | 'amber' | 'red' | 'cyan' }) { return <span className={`badge badge-${tone}`}>{children}</span>; }
export function LoadingState({ label }: { label: string }) { return <div className="state-panel"><LoaderCircle className="spin"/><p>{label}</p></div>; }
export function EmptyState({ title, description }: { title: string; description?: string }) { return <div className="state-panel"><div className="empty-mark">∅</div><strong>{title}</strong>{description && <p>{description}</p>}</div>; }
export function ErrorState({ title, message, retry }: { title: string; message: string; retry?: () => void }) { return <div className="state-panel state-error"><strong>{title}</strong><p>{message}</p>{retry && <Button variant="secondary" onClick={retry}>Retry</Button>}</div>; }
export function formatNumber(value: number, locale: string) { return new Intl.NumberFormat(locale).format(value); }
export function formatMoney(value: string | number, currency: string, locale: string) { return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(value)); }
export function toneForStatus(status: string): 'neutral' | 'green' | 'blue' | 'amber' | 'red' | 'cyan' { if (['APPROVED','PAID','CLEARED','AVAILABLE','COMPLETED','RELEASED'].includes(status)) return 'green'; if (['REJECTED','OUT_OF_SERVICE','FAILED','CRITICAL'].includes(status)) return 'red'; if (['PENDING','PARTIALLY_PAID','MAINTENANCE','INSPECTION_REQUIRED'].includes(status)) return 'amber'; if (['IN_YARD','ARRIVED','OPERATING','ASSIGNED'].includes(status)) return 'blue'; return 'neutral'; }
