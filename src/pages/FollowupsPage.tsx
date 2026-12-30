import * as React from 'react';
import { CalendarClock, Clock, PhoneCall, Sparkles, AlertCircle } from 'lucide-react';
import type { Lead } from '@/src/lib/types';
import { addDays, cn, fmtD, isOpen, lastNote, today } from '@/src/lib/utils';
import { Card } from '@/src/components/ui/card';
import { Checkbox } from '@/src/components/ui/checkbox';
import { OwnerChip, StatusBadge } from '@/src/components/ui/crm-badges';

interface FollowupsPageProps {
  leads: Lead[];
  currentUser: string;
  onOpenLead: (id: string) => void;
}

export function FollowupsPage({ leads, currentUser, onOpenLead }: FollowupsPageProps) {
  const [mineOnly, setMineOnly] = React.useState(false);
  const t = today();

  const open = React.useMemo(
    () => leads.filter((l) => isOpen(l) && (!mineOnly || l.owner === currentUser)),
    [leads, mineOnly, currentUser],
  );

  const groups = React.useMemo(
    () => [
      {
        title: 'Overdue',
        icon: AlertCircle,
        badgeClass: 'bg-red-100 text-red-700',
        dateClass: 'text-red-600 font-semibold',
        items: open
          .filter((l) => l.nextFollowUp && l.nextFollowUp < t)
          .sort((a, b) => (a.nextFollowUp < b.nextFollowUp ? -1 : 1)),
      },
      {
        title: 'Due today',
        icon: Clock,
        badgeClass: 'bg-amber-100 text-amber-800',
        dateClass: 'text-amber-700 font-semibold',
        items: open.filter((l) => l.nextFollowUp === t),
      },
      {
        title: 'New leads to contact',
        icon: Sparkles,
        badgeClass: 'bg-blue-100 text-blue-700',
        dateClass: 'text-slate-600 font-medium',
        items: open
          .filter((l) => l.status === 'New')
          .sort((a, b) => ((a.enquiryDate || '') < (b.enquiryDate || '') ? -1 : 1)),
      },
      {
        title: 'Next 7 days',
        icon: CalendarClock,
        badgeClass: 'bg-teal-100 text-teal-800',
        dateClass: 'text-slate-700 font-medium',
        items: open
          .filter((l) => l.nextFollowUp && l.nextFollowUp > t && l.nextFollowUp <= addDays(t, 7))
          .sort((a, b) => (a.nextFollowUp < b.nextFollowUp ? -1 : 1)),
      },
      {
        title: 'Open, no follow-up date set',
        icon: PhoneCall,
        badgeClass: 'bg-slate-200 text-slate-700',
        dateClass: 'text-slate-500',
        items: open.filter((l) => !l.nextFollowUp && l.status !== 'New'),
      },
    ],
    [open, t],
  );

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-card">
        <div className="flex items-center gap-2.5">
          <Checkbox
            id="fu-mine"
            checked={mineOnly}
            onCheckedChange={(v) => setMineOnly(Boolean(v))}
          />
          <label htmlFor="fu-mine" className="text-sm font-medium text-slate-800 cursor-pointer">
            Only my leads{currentUser ? ` (${currentUser})` : ''}
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 tabular-nums">
          <span>
            <b className="text-red-600">{groups[0].items.length}</b> overdue
          </span>
          <span>
            <b className="text-amber-700">{groups[1].items.length}</b> due today
          </span>
          <span>
            <b className="text-blue-700">{groups[2].items.length}</b> new
          </span>
        </div>
      </div>

      <div className="space-y-6">
        {groups.map((g) => {
          const Icon = g.icon;
          return (
            <section key={g.title}>
              <div className="flex items-center gap-2 mb-3">
                <Icon className="w-4 h-4 text-slate-600" />
                <h3 className="font-display text-base font-bold text-slate-900">{g.title}</h3>
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-xs font-bold tabular-nums',
                    g.badgeClass,
                  )}
                >
                  {g.items.length}
                </span>
              </div>

              {g.items.length === 0 ? (
                <Card className="p-4 text-sm text-slate-400">Nothing here.</Card>
              ) : (
                <div className="space-y-2">
                  {g.items.map((l) => {
                    const n = lastNote(l);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => onOpenLead(l.id)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-card hover:border-[var(--color-brand)]/60 transition-all text-left cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {l.token && (
                              <span className="font-mono text-[11px] font-semibold text-slate-400">
                                {l.token}
                              </span>
                            )}
                            <span className="font-semibold text-slate-900 text-sm">
                              {l.name}
                            </span>
                            <StatusBadge status={l.status} />
                          </div>
                          <p className="text-xs text-slate-500 truncate">
                            {[l.institute, l.phone, l.product].filter(Boolean).join(' · ')}
                          </p>
                          {n && (
                            <p className="text-xs text-slate-600 truncate">
                              <span className="text-slate-400">Last:</span> {fmtD(n.at)} –{' '}
                              {n.text.slice(0, 140)}
                            </p>
                          )}
                        </div>
                        <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-1 shrink-0 text-right">
                          <span className={cn('text-xs tabular-nums whitespace-nowrap', g.dateClass)}>
                            {fmtD(l.nextFollowUp) || fmtD(l.enquiryDate)}
                          </span>
                          <OwnerChip owner={l.owner} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
