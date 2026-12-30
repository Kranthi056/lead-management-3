import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle } from 'lucide-react';
import { STATUS_NAMES } from '@/src/lib/config';
import type { AppSettings, Lead, LeadFilters, TeamMember } from '@/src/lib/types';
import {
  addDays,
  cn,
  dayDiff,
  firstContactDays,
  fmtD,
  groupLeads,
  isOpen,
  leadVal,
  median,
  money,
  outcome,
  today,
  uniqueValues,
} from '@/src/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { FieldLabel, SelectNative } from '@/src/components/ui/input';
import { OwnerChip } from '@/src/components/ui/crm-badges';

interface PerformancePageProps {
  leads: Lead[];
  team: TeamMember[];
  settings: AppSettings;
  currentUser: string;
  onGoLeads: (patch: Partial<LeadFilters>) => void;
}

const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '10px',
  boxShadow: '0 8px 24px rgba(15,23,42,0.1)',
  fontSize: '12px',
  color: '#0f172a',
};

export function PerformancePage({
  leads,
  team,
  settings,
  currentUser,
  onGoLeads,
}: PerformancePageProps) {
  const [range, setRange] = React.useState('all');
  const [product, setProduct] = React.useState('');
  const [selectedName, setSelectedName] = React.useState('');

  const t = today();
  const productOpts = React.useMemo(
    () => uniqueValues(leads, 'product', settings.products),
    [leads, settings.products],
  );

  const filtered = React.useMemo(
    () =>
      leads.filter(
        (l) =>
          (range === 'all' || (l.enquiryDate || '').slice(0, 10) >= addDays(t, -Number(range) + 1)) &&
          (!product || l.product === product),
      ),
    [leads, range, product, t],
  );

  const perfRows = React.useMemo(() => {
    const names = new Set<string>(team.filter((m) => m.active !== false).map((m) => m.name));
    for (const l of filtered) if (l.owner) names.add(l.owner);
    const since = addDays(t, -29);

    return [...names]
      .filter(Boolean)
      .sort()
      .map((name) => {
        const ls = filtered.filter((l) => l.owner === name);
        let Running = 0;
        let Converted = 0;
        let Closed = 0;
        for (const l of ls) {
          const oc = outcome(l);
          if (oc === 'Running') Running++;
          else if (oc === 'Converted') Converted++;
          else Closed++;
        }
        let act = 0;
        for (const l of leads) {
          for (const n of l.notes || []) {
            if (n.by === name && n.ch !== 'Enquiry' && (n.at || '').slice(0, 10) >= since) act++;
          }
        }
        const rt = ls.map(firstContactDays).filter((x): x is number => x != null);
        return {
          name,
          ls,
          n: ls.length,
          Running,
          Converted,
          Closed,
          conv: ls.length ? Math.round((Converted / ls.length) * 100) : 0,
          over: ls.filter((l) => isOpen(l) && l.nextFollowUp && l.nextFollowUp < t).length,
          act,
          med: median(rt),
          wonV: ls.filter((l) => l.status === 'Won').reduce((a, l) => a + leadVal(l), 0),
        };
      });
  }, [filtered, leads, team, t]);

  const activeWho = React.useMemo(() => {
    if (perfRows.some((r) => r.name === selectedName)) return selectedName;
    if (perfRows.some((r) => r.name === currentUser)) return currentUser;
    return perfRows[0]?.name || '';
  }, [perfRows, selectedName, currentUser]);

  const person = perfRows.find((r) => r.name === activeWho) || null;

  const weeklyActivity = React.useMemo(() => {
    if (!person) return [];
    const [yy, mm, dd] = t.split('-').map(Number);
    const dow = (new Date(yy, mm - 1, dd).getDay() + 6) % 7;
    const wk0 = addDays(t, -dow - 77);
    const buckets = Array.from({ length: 12 }, (_, i) => {
      const from = addDays(wk0, i * 7);
      return { from, label: fmtD(from).slice(0, 6), activities: 0 };
    });
    for (const l of leads) {
      for (const n of l.notes || []) {
        if (n.by === person.name && n.ch !== 'Enquiry') {
          const d = (n.at || '').slice(0, 10);
          if (d >= wk0) {
            const idx = Math.floor(dayDiff(wk0, d) / 7);
            if (idx >= 0 && idx < 12) buckets[idx].activities++;
          }
        }
      }
    }
    return buckets;
  }, [person, leads, t]);

  const personStatus = React.useMemo(() => {
    if (!person) return [];
    return STATUS_NAMES.map((s) => ({
      name: s,
      count: person.ls.filter((l) => l.status === s).length,
    })).filter((r) => r.count > 0);
  }, [person]);

  const personSource = React.useMemo(() => {
    if (!person) return [];
    return groupLeads(person.ls, 'source').map((r) => ({
      name: r.k,
      Active: r.n - r.w,
      Won: r.w,
    }));
  }, [person]);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card flex flex-wrap gap-3 items-end">
        <FieldLabel className="w-[180px]">
          <span>Enquiry date</span>
          <SelectNative value={range} onChange={(e) => setRange(e.target.value)}>
            <option value="all">All time</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 12 months</option>
          </SelectNative>
        </FieldLabel>
        <FieldLabel className="w-[200px]">
          <span>Product</span>
          <SelectNative value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="">All products</option>
            {productOpts.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </SelectNative>
        </FieldLabel>
      </div>

      {/* Team Comparison Table */}
      <Card>
        <CardHeader>
          <CardTitle>Team comparison</CardTitle>
          <CardDescription>
            Leads each person owns now. Activities count calls, emails, and notes logged in the last 30 days. Click a row to inspect below.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="text-left px-4 py-2.5">Employee</th>
                  <th className="text-right px-3 py-2.5">Leads</th>
                  <th className="text-right px-3 py-2.5">Running</th>
                  <th className="text-right px-3 py-2.5">Converted</th>
                  <th className="text-right px-3 py-2.5">Closed</th>
                  <th className="text-right px-3 py-2.5">Conversion</th>
                  <th className="text-right px-3 py-2.5">Overdue</th>
                  <th className="text-right px-3 py-2.5">Activities (30d)</th>
                  <th className="text-right px-3 py-2.5">Median 1st contact</th>
                  <th className="text-right px-4 py-2.5">Won value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {perfRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-8 text-slate-500 text-sm">
                      No leads are assigned yet.
                    </td>
                  </tr>
                ) : (
                  perfRows.map((x) => (
                    <tr
                      key={x.name}
                      onClick={() => setSelectedName(x.name)}
                      className={cn(
                        'cursor-pointer transition-colors tabular-nums',
                        x.name === activeWho ? 'bg-blue-50/60' : 'hover:bg-slate-50',
                      )}
                    >
                      <td className="px-4 py-3 font-medium">
                        <OwnerChip owner={x.name} />
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-slate-900">{x.n}</td>
                      <td className="px-3 py-3 text-right text-amber-700">{x.Running}</td>
                      <td className="px-3 py-3 text-right text-emerald-700 font-medium">{x.Converted}</td>
                      <td className="px-3 py-3 text-right text-slate-500">{x.Closed}</td>
                      <td className="px-3 py-3 text-right font-medium">{x.n ? `${x.conv}%` : '–'}</td>
                      <td className={cn('px-3 py-3 text-right font-semibold', x.over ? 'text-red-600' : 'text-slate-400')}>
                        {x.over}
                      </td>
                      <td className="px-3 py-3 text-right">{x.act}</td>
                      <td className="px-3 py-3 text-right">{x.med == null ? '–' : `${x.med}d`}</td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                        {x.wonV ? money(x.wonV) : '–'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 4 Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Leads by outcome</CardTitle>
            <CardDescription>Running, converted, and closed leads per owner.</CardDescription>
          </CardHeader>
          <CardContent>
            {perfRows.length === 0 ? (
              <p className="text-sm text-slate-400 py-20 text-center">No data available</p>
            ) : (
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={perfRows} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#5a6578' }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 12, fill: '#334155' }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Running" stackId="s" fill="#d97706" cursor="pointer" onClick={(d) => setSelectedName(String(d.name))} />
                    <Bar dataKey="Converted" stackId="s" fill="#0f7a3a" cursor="pointer" onClick={(d) => setSelectedName(String(d.name))} />
                    <Bar dataKey="Closed" stackId="s" fill="#94a3b8" radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d) => setSelectedName(String(d.name))} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Conversion rate</CardTitle>
            <CardDescription>Percentage of each person’s leads that became Won.</CardDescription>
          </CardHeader>
          <CardContent>
            {perfRows.filter((r) => r.n > 0).length === 0 ? (
              <p className="text-sm text-slate-400 py-20 text-center">No data available</p>
            ) : (
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={perfRows.filter((r) => r.n > 0)} layout="vertical" margin={{ left: 8, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#5a6578' }} />
                    <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 12, fill: '#334155' }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(val) => [`${val}%`, 'Conversion']} />
                    <Bar dataKey="conv" fill="#0f7a3a" radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d) => setSelectedName(String(d.name))} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activities logged (last 30 days)</CardTitle>
            <CardDescription>Calls, WhatsApps, emails, demos, and follow-up updates.</CardDescription>
          </CardHeader>
          <CardContent>
            {perfRows.filter((r) => r.act > 0).length === 0 ? (
              <p className="text-sm text-slate-400 py-20 text-center">No data available</p>
            ) : (
              <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={perfRows} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#5a6578' }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 12, fill: '#334155' }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="act" name="Activities" fill="#1240e0" radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d) => setSelectedName(String(d.name))} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Median days to first contact</CardTitle>
            <CardDescription>From enquiry date to first logged outreach. Lower is faster.</CardDescription>
          </CardHeader>
          <CardContent>
            {perfRows.filter((r) => r.med != null).length === 0 ? (
              <p className="text-sm text-slate-400 py-20 text-center">No data available</p>
            ) : (
              <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={perfRows.filter((r) => r.med != null)} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" unit="d" tick={{ fontSize: 11, fill: '#5a6578' }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 12, fill: '#334155' }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(val) => [`${val} days`, 'Median']} />
                    <Bar dataKey="med" name="Days" fill="#0d9488" radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d) => setSelectedName(String(d.name))} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Individual Performance Drill-down */}
      {person && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Individual performance — {person.name}</CardTitle>
              <CardDescription>Drill-down across statuses, sources, weekly outreach, and open attention items.</CardDescription>
            </div>
            <FieldLabel className="w-[180px]">
              <span>Employee</span>
              <SelectNative value={activeWho} onChange={(e) => setSelectedName(e.target.value)}>
                {perfRows.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </SelectNative>
            </FieldLabel>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2.5">
              {[
                ['Leads', person.n, ''],
                ['Running', person.Running, 'text-amber-700'],
                ['Converted', person.Converted, 'text-emerald-700'],
                ['Closed', person.Closed, 'text-slate-600'],
                ['Conversion', person.n ? `${person.conv}%` : '–', ''],
                ['Overdue', person.over, person.over ? 'text-red-600' : ''],
                ['Activities 30d', person.act, ''],
                ['Median 1st', person.med == null ? '–' : `${person.med}d`, ''],
                ['Won value', person.wonV ? money(person.wonV) : '–', 'text-emerald-700'],
              ].map(([label, val, cls]) => (
                <div key={String(label)} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <div className={cn('font-display text-lg font-bold tabular-nums', cls || 'text-slate-900')}>
                    {val}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{label}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
                  Weekly activity (last 12 weeks)
                </h4>
                {weeklyActivity.every((b) => b.activities === 0) ? (
                  <p className="text-sm text-slate-400 py-16 text-center">No data available</p>
                ) : (
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weeklyActivity} margin={{ top: 4, right: 8, left: -12, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#5a6578' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#5a6578' }} allowDecimals={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Bar dataKey="activities" name="Activities" fill="#1240e0" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
                  Their leads by status
                </h4>
                {personStatus.length === 0 ? (
                  <p className="text-sm text-slate-400 py-16 text-center">No data available</p>
                ) : (
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={personStatus} layout="vertical" margin={{ left: 10, right: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#5a6578' }} allowDecimals={false} />
                        <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: '#334155' }} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Bar
                          dataKey="count"
                          fill="#0f2547"
                          radius={[0, 4, 4, 0]}
                          cursor="pointer"
                          onClick={(d) => onGoLeads({ owner: person.name, status: String(d.name) })}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
                  Their leads by source
                </h4>
                {personSource.length === 0 ? (
                  <p className="text-sm text-slate-400 py-16 text-center">No data available</p>
                ) : (
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={personSource} layout="vertical" margin={{ left: 10, right: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#5a6578' }} allowDecimals={false} />
                        <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: '#334155' }} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Bar dataKey="Won" stackId="a" fill="#0f7a3a" cursor="pointer" onClick={(d) => onGoLeads({ owner: person.name, source: d.name === '(not set)' ? '' : String(d.name) })} />
                        <Bar dataKey="Active" stackId="a" fill="#1240e0" radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d) => onGoLeads({ owner: person.name, source: d.name === '(not set)' ? '' : String(d.name) })} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
                  Needs attention
                </h4>
                <div className="space-y-2">
                  {[
                    {
                      label: 'Overdue follow-ups',
                      count: person.over,
                      patch: { owner: person.name, special: 'overdue' },
                    },
                    {
                      label: 'Not yet contacted (New)',
                      count: person.ls.filter((l) => l.status === 'New').length,
                      patch: { owner: person.name, status: 'New' },
                    },
                    {
                      label: 'Open with no follow-up date',
                      count: person.ls.filter((l) => isOpen(l) && !l.nextFollowUp && l.status !== 'New').length,
                      patch: { owner: person.name, special: 'nofu' },
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => onGoLeads(item.patch)}
                      className="w-full rounded-lg border border-slate-200 hover:border-[var(--color-brand)]/60 hover:bg-slate-50 px-4 py-3 flex items-center justify-between text-sm transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2 text-slate-700 font-medium">
                        <AlertCircle className={cn('w-4 h-4', item.count ? 'text-red-500' : 'text-slate-300')} />
                        {item.label}
                      </span>
                      <span className={cn('font-bold tabular-nums', item.count ? 'text-red-600' : 'text-slate-400')}>
                        {item.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
