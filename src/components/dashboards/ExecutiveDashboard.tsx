import * as React from 'react';
import {
  Activity,
  AlertCircle,
  Archive,
  CalendarClock,
  CheckCircle2,
  Mail,
  MessageCircle,
  Phone,
  PhoneOff,
  Plus,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import type { PageId } from '@/src/lib/config';
import type { AppSettings, DateFilters, Lead, LeadFilters } from '@/src/lib/types';
import { computeOrgSummary } from '@/src/lib/analytics';
import {
  addDays,
  cn,
  computeDupSet,
  fmtD,
  isOpen,
  lastNote,
  matchLead,
  today,
} from '@/src/lib/utils';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { StatusBadge } from '@/src/components/ui/crm-badges';
import { DashboardLayout } from './DashboardLayout';
import { KPIOverviewCard } from './KPIOverviewCard';

interface ExecutiveDashboardProps {
  leads: Lead[];
  settings: AppSettings;
  owners: string[];
  currentUser: string;
  filters: DateFilters;
  onFiltersChange: (patch: Partial<DateFilters>) => void;
  onGoLeads: (patch: Partial<LeadFilters>) => void;
  onOpenLead: (id: string) => void;
  onOpenNewLead: () => void;
  onNavigate: (page: PageId) => void;
  onOpenPeriodicReport: (days: number) => void;
  seenTick: number;
}

export function ExecutiveDashboard({
  leads,
  settings,
  owners,
  currentUser,
  filters,
  onFiltersChange,
  onGoLeads,
  onOpenLead,
  onOpenNewLead,
  onNavigate,
  onOpenPeriodicReport,
  seenTick,
}: ExecutiveDashboardProps) {
  const t = today();
  const myLeads = React.useMemo(
    () => leads.filter((l) => l.owner === currentUser),
    [leads, currentUser],
  );
  const dupSet = React.useMemo(() => computeDupSet(leads), [leads]);
  const filteredMyLeads = React.useMemo(
    () => myLeads.filter((l) => matchLead(l, { ...filters, owner: '' }, dupSet)),
    [myLeads, filters, dupSet],
  );

  const summary = React.useMemo(() => computeOrgSummary(filteredMyLeads), [filteredMyLeads]);

  const overdueQueue = React.useMemo(
    () =>
      myLeads
        .filter((l) => isOpen(l) && l.nextFollowUp && l.nextFollowUp < t)
        .sort((a, b) => (a.nextFollowUp < b.nextFollowUp ? -1 : 1)),
    [myLeads, t],
  );
  const todayQueue = React.useMemo(
    () => myLeads.filter((l) => isOpen(l) && l.nextFollowUp === t),
    [myLeads, t],
  );
  const upcomingQueue = React.useMemo(
    () =>
      myLeads
        .filter((l) => isOpen(l) && l.nextFollowUp && l.nextFollowUp > t && l.nextFollowUp <= addDays(t, 7))
        .sort((a, b) => (a.nextFollowUp < b.nextFollowUp ? -1 : 1)),
    [myLeads, t],
  );

  const channelCounts = React.useMemo(() => {
    const counts = { Call: 0, WhatsApp: 0, Email: 0, Meeting: 0, Demo: 0 };
    for (const l of myLeads) {
      for (const n of l.notes || []) {
        if (n.by === currentUser || (!n.by && l.owner === currentUser)) {
          if (n.ch in counts) counts[n.ch as keyof typeof counts]++;
        }
      }
    }
    return counts;
  }, [myLeads, currentUser]);

  const registerLeads = React.useMemo(
    () =>
      filteredMyLeads
        .slice()
        .sort((a, b) => (a.nextFollowUp || '9999') < (b.nextFollowUp || '9999') ? -1 : 1)
        .slice(0, 10),
    [filteredMyLeads],
  );

  const priorityLead = overdueQueue[0] || todayQueue[0] || myLeads.find(isOpen) || null;

  return (
    <DashboardLayout
      role="executive"
      title={`${currentUser ? `${currentUser}'s` : 'My'} Executive Desk`}
      subtitle="Your assigned enquiries, daily follow-up queues, activity counts, and quick actions."
      leads={myLeads}
      scopedLeads={myLeads}
      scopeLabel={`Assigned to ${currentUser || 'you'}`}
      sources={settings.sources}
      products={settings.products}
      campaigns={settings.campaigns}
      owners={owners}
      filters={filters}
      onFiltersChange={onFiltersChange}
      onOpenPeriodicReport={onOpenPeriodicReport}
      seenTick={seenTick}
      showFilterBar={false}
      headerActions={
        <>
          <Button variant="outline" size="sm" onClick={() => onNavigate('followups')}>
            <CalendarClock className="w-3.5 h-3.5" />
            Follow-ups ({overdueQueue.length + todayQueue.length})
          </Button>
          <Button size="sm" onClick={onOpenNewLead}>
            <Plus className="w-3.5 h-3.5" />
            New enquiry
          </Button>
        </>
      }
    >
      {/* Personal KPI Summary */}
      <section aria-label="My lead KPI summary" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <KPIOverviewCard
          label="My total leads"
          value={summary.total}
          icon={Users}
          onClick={() => onGoLeads({ owner: currentUser })}
        />
        <KPIOverviewCard
          label="New assigned"
          value={summary.fresh}
          icon={Sparkles}
          accent="text-blue-700 bg-blue-50"
          onClick={() => onGoLeads({ owner: currentUser, status: 'New' })}
        />
        <KPIOverviewCard
          label="Running"
          value={summary.running}
          icon={Activity}
          accent="text-amber-700 bg-amber-50"
          onClick={() => onGoLeads({ owner: currentUser, special: 'oc_Running' })}
        />
        <KPIOverviewCard
          label="Converted"
          value={summary.won}
          icon={CheckCircle2}
          accent="text-emerald-700 bg-emerald-50"
          onClick={() => onGoLeads({ owner: currentUser, status: 'Won' })}
        />
        <KPIOverviewCard
          label="Closed"
          value={summary.closed}
          icon={Archive}
          accent="text-slate-600 bg-slate-100"
          onClick={() => onGoLeads({ owner: currentUser, special: 'oc_Closed' })}
        />
        <KPIOverviewCard
          label="My overdue"
          value={summary.overdue}
          icon={AlertCircle}
          accent={summary.overdue ? 'text-red-700 bg-red-50' : 'text-slate-500 bg-slate-100'}
          valueClass={summary.overdue ? 'text-red-600' : 'text-slate-900'}
          onClick={() => onGoLeads({ owner: currentUser, special: 'overdue' })}
        />
      </section>

      {/* Daily Follow-up Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className={overdueQueue.length ? 'border-red-200' : undefined}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                Overdue follow-ups
              </CardTitle>
              <span className="text-xs font-bold tabular-nums text-red-600">
                {overdueQueue.length}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[260px] overflow-y-auto">
            {overdueQueue.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No overdue follow-ups. Great pace!</p>
            ) : (
              overdueQueue.slice(0, 8).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onOpenLead(l.id)}
                  className="w-full text-left rounded-lg border border-red-100 bg-red-50/40 hover:bg-red-50 px-3 py-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">{l.name}</span>
                    <span className="text-[10px] font-semibold text-red-600 tabular-nums shrink-0">
                      {fmtD(l.nextFollowUp)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {l.institute || l.phone} · {l.status}
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className={todayQueue.length ? 'border-amber-200' : undefined}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Due today
              </CardTitle>
              <span className="text-xs font-bold tabular-nums text-amber-700">
                {todayQueue.length}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[260px] overflow-y-auto">
            {todayQueue.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">Nothing scheduled for today yet.</p>
            ) : (
              todayQueue.slice(0, 8).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onOpenLead(l.id)}
                  className="w-full text-left rounded-lg border border-amber-100 bg-amber-50/40 hover:bg-amber-50 px-3 py-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">{l.name}</span>
                    <span className="text-[10px] font-semibold text-amber-700 shrink-0">Today</span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {l.institute || l.phone} · {l.status}
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Upcoming (7 days)
              </CardTitle>
              <span className="text-xs font-bold tabular-nums text-slate-700">
                {upcomingQueue.length}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[260px] overflow-y-auto">
            {upcomingQueue.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No follow-ups due in the next 7 days.</p>
            ) : (
              upcomingQueue.slice(0, 8).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onOpenLead(l.id)}
                  className="w-full text-left rounded-lg border border-slate-100 bg-slate-50/60 hover:bg-slate-100 px-3 py-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">{l.name}</span>
                    <span className="text-[10px] font-medium text-slate-600 tabular-nums shrink-0">
                      {fmtD(l.nextFollowUp)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {l.institute || l.phone} · {l.status}
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions & Activity Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Activity overview by channel</CardTitle>
            <CardDescription>
              Logged interactions from your CRM lead timelines (Calls, WhatsApp, Email, Meetings, Demos).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { label: 'Calls', count: channelCounts.Call, icon: Phone, tone: 'text-blue-700 bg-blue-50' },
                { label: 'WhatsApp', count: channelCounts.WhatsApp, icon: MessageCircle, tone: 'text-emerald-700 bg-emerald-50' },
                { label: 'Emails', count: channelCounts.Email, icon: Mail, tone: 'text-teal-700 bg-teal-50' },
                { label: 'Meetings', count: channelCounts.Meeting, icon: Users, tone: 'text-slate-700 bg-slate-100' },
                { label: 'Demos', count: channelCounts.Demo, icon: Video, tone: 'text-amber-700 bg-amber-50' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                    <div className={cn('w-6 h-6 rounded-md flex items-center justify-center mb-1.5', item.tone)}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums leading-none">
                      {item.count}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">{item.label}</div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-slate-600">
              <PhoneOff className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>
                <strong>Automated call outcome tracking not connected.</strong> Log every connected call and follow-up outcome directly inside the lead drawer until telephony integration is enabled.
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Quick actions</CardTitle>
            <CardDescription>
              {priorityLead
                ? `Top priority: ${priorityLead.name} (${priorityLead.status})`
                : 'Jump straight into your lead workspace.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5">
            <Button variant="outline" className="justify-start h-10" onClick={onOpenNewLead}>
              <Plus className="w-4 h-4 text-[var(--color-brand)]" />
              New enquiry
            </Button>
            <Button variant="outline" className="justify-start h-10" onClick={() => onNavigate('followups')}>
              <CalendarClock className="w-4 h-4 text-amber-600" />
              Open Follow-ups
            </Button>
            <Button
              variant="outline"
              className="justify-start h-10"
              disabled={!priorityLead}
              onClick={() => priorityLead && onOpenLead(priorityLead.id)}
            >
              <Phone className="w-4 h-4 text-blue-600" />
              Log call
            </Button>
            <Button
              variant="outline"
              className="justify-start h-10"
              disabled={!priorityLead}
              onClick={() => priorityLead && onOpenLead(priorityLead.id)}
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              Log WhatsApp
            </Button>
            <Button
              variant="outline"
              className="justify-start h-10"
              disabled={!priorityLead}
              onClick={() => priorityLead && onOpenLead(priorityLead.id)}
            >
              <Mail className="w-4 h-4 text-teal-600" />
              Log email
            </Button>
            <Button
              variant="outline"
              className="justify-start h-10"
              disabled={!priorityLead}
              onClick={() => priorityLead && onOpenLead(priorityLead.id)}
            >
              <Users className="w-4 h-4 text-slate-600" />
              Log meeting
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* My Lead Register Compact Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>My lead register</CardTitle>
              <CardDescription>
                Showing your next {registerLeads.length} leads sorted by follow-up date. Click a row to open full timeline.
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => onGoLeads({ owner: currentUser })}>
              View all my leads ({myLeads.length})
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {registerLeads.length === 0 ? (
            <p className="text-sm text-slate-400 py-10 text-center">
              No leads found for {currentUser || 'your account'}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="text-left px-5 py-2.5">Lead</th>
                    <th className="text-left px-3 py-2.5">Contact</th>
                    <th className="text-left px-3 py-2.5">Product / Source</th>
                    <th className="text-left px-3 py-2.5">Status</th>
                    <th className="text-left px-3 py-2.5">Next follow-up</th>
                    <th className="text-left px-5 py-2.5">Latest note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registerLeads.map((l) => {
                    const n = lastNote(l);
                    const isOver = isOpen(l) && l.nextFollowUp && l.nextFollowUp < t;
                    return (
                      <tr
                        key={l.id}
                        onClick={() => onOpenLead(l.id)}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="px-5 py-2.5">
                          <div className="font-semibold text-slate-900">{l.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{l.token}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="text-xs text-slate-800 tabular-nums">{l.phone}</div>
                          <div className="text-[11px] text-slate-500">{l.email || l.workEmail}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="text-xs font-medium text-slate-800">{l.product}</div>
                          <div className="text-[11px] text-slate-500">{l.source}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={l.status} />
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={cn(
                              'text-xs tabular-nums',
                              isOver ? 'text-red-600 font-semibold' : 'text-slate-700',
                            )}
                          >
                            {l.nextFollowUp ? fmtD(l.nextFollowUp) : '—'}
                          </span>
                        </td>
                        <td className="px-5 py-2.5 text-xs text-slate-500 max-w-[220px] truncate">
                          {n ? n.text : 'No activity yet'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
