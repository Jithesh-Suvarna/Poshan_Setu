import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { Centre } from '../../types';
import { LoadingRows, ScreeningBanner } from '../../components/UiPrimitives';
import { exportDataToExcel, exportTableToPdf } from '../../utils/exportUtils';

interface ReportData {
  growth_records: Array<{
    id: number;
    child_code: string;
    full_name: string;
    centre_name: string;
    measurement_date: string;
    age_months: number;
    weight_kg: number;
    height_cm: number;
    wfa_zscore: number | null;
    hfa_zscore: number | null;
    wfh_zscore: number | null;
    wfa_status: string;
  }>;
  follow_ups: Array<{
    id: number;
    child_code: string;
    full_name: string;
    centre_name: string;
    priority: string;
    due_date: string;
    status: string;
    reason: string;
  }>;
  distribution_summary: Array<{
    centre_name: string;
    meal_type: string;
    servings: number;
  }>;
  centre_stats: Array<{
    id: number;
    code: string;
    name: string;
    district: string;
    capacity: number;
    enrolled_children: number;
    follow_up_children: number;
  }>;
}

export function ReportsPage() {
  const { notify } = useAuth();
  const [centres, setCentres] = useState<Centre[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [centreId, setCentreId] = useState('');
  const [activeTab, setActiveTab] = useState<'growth' | 'centres' | 'followups' | 'distributions'>('growth');

  const loadReports = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ start_date: startDate, end_date: endDate });
      if (centreId) qs.set('centre_id', centreId);
      const [repRes, centreRes] = await Promise.all([
        apiFetch<ReportData>(`/api/reports/summary?${qs.toString()}`),
        apiFetch<{ centres: Centre[] }>('/api/centres'),
      ]);
      setReport(repRes);
      setCentres(centreRes.centres);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load reports.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, centreId]);

  const handleExportPdf = () => {
    if (!report) return;
    if (activeTab === 'growth') {
      exportTableToPdf({
        title: 'Growth Monitoring Report',
        subtitle: `Period: ${startDate} to ${endDate}`,
        headers: ['Child ID', 'Name', 'Centre', 'Date', 'Weight (kg)', 'Height (cm)', 'WFA Z', 'HFA Z'],
        rows: report.growth_records.map((r) => [
          r.child_code,
          r.full_name,
          r.centre_name,
          r.measurement_date,
          r.weight_kg,
          r.height_cm,
          r.wfa_zscore ?? 'N/A',
          r.hfa_zscore ?? 'N/A',
        ]),
        filename: 'anganwadi-growth-report.pdf',
      });
    } else if (activeTab === 'followups') {
      exportTableToPdf({
        title: 'Children Requiring Follow-Up Report',
        subtitle: `Generated ${new Date().toISOString().slice(0, 10)}`,
        headers: ['Child ID', 'Name', 'Centre', 'Priority', 'Due Date', 'Status', 'Reason'],
        rows: report.follow_ups.map((f) => [f.child_code, f.full_name, f.centre_name, f.priority, f.due_date, f.status, f.reason]),
        filename: 'anganwadi-followups-report.pdf',
      });
    } else if (activeTab === 'centres') {
      exportTableToPdf({
        title: 'Centre-Wise Enrollment & Screening Summary',
        subtitle: `Generated ${new Date().toISOString().slice(0, 10)}`,
        headers: ['Code', 'Centre Name', 'District', 'Capacity', 'Enrolled', 'Follow-Ups'],
        rows: report.centre_stats.map((c) => [c.code, c.name, c.district, c.capacity, c.enrolled_children, c.follow_up_children]),
        filename: 'anganwadi-centre-summary.pdf',
      });
    } else {
      exportTableToPdf({
        title: 'Meal Distribution Summary Report',
        subtitle: `Period: ${startDate} to ${endDate}`,
        headers: ['Centre', 'Meal Type', 'Total Servings'],
        rows: report.distribution_summary.map((d) => [d.centre_name, d.meal_type, d.servings]),
        filename: 'anganwadi-meal-distribution-report.pdf',
      });
    }
  };

  const handleExportExcel = () => {
    if (!report) return;
    if (activeTab === 'growth') exportDataToExcel(report.growth_records, 'Growth', 'growth-report.xlsx');
    else if (activeTab === 'followups') exportDataToExcel(report.follow_ups, 'FollowUps', 'followups-report.xlsx');
    else if (activeTab === 'centres') exportDataToExcel(report.centre_stats, 'Centres', 'centre-stats.xlsx');
    else exportDataToExcel(report.distribution_summary, 'Distributions', 'meal-distribution-report.xlsx');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Reports & Analytics</h1>
          <p className="text-sm text-[#64748B]">
            Filter centre statistics, growth screenings, follow-ups, and meal distributions for PDF, Excel, or print.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0284C7] rounded-lg"
          >
            <Download className="w-3.5 h-3.5" /> Export PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Filters & Tabs */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap gap-1 p-1 bg-[#F0F9FF] rounded-lg">
          {[
            { id: 'growth', label: 'Growth Report' },
            { id: 'centres', label: 'Centre Stats' },
            { id: 'followups', label: 'Follow-Ups' },
            { id: 'distributions', label: 'Meal Distribution' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                activeTab === tab.id ? 'bg-white text-[#0284C7] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            className="px-3 py-1.5 border border-[#E2E8F0] rounded-lg"
          />
          <span className="text-xs text-[#64748B]">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
            className="px-3 py-1.5 border border-[#E2E8F0] rounded-lg"
          />
          <select
            value={centreId}
            onChange={(e) => setCentreId(e.target.value)}
            className="px-3 py-1.5 border border-[#E2E8F0] rounded-lg"
          >
            <option value="">All Centres</option>
            {centres.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading || !report ? (
        <LoadingRows rows={5} />
      ) : (
        <div className="space-y-6">
          {activeTab === 'centres' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[#0F172A] mb-3">Centre-Wise Enrolled Children vs Follow-Ups</h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.centre_stats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="enrolled_children" fill="#0284C7" name="Enrolled Children" />
                    <Bar dataKey="follow_up_children" fill="#D97706" name="Follow-Up Children" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              {activeTab === 'growth' && (
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-2.5">Child ID</th>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Centre</th>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5 text-right">Weight</th>
                      <th className="px-4 py-2.5 text-right">Height</th>
                      <th className="px-4 py-2.5 text-right">WFA Z</th>
                      <th className="px-4 py-2.5">Screening Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {report.growth_records.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#0284C7]">{r.child_code}</td>
                        <td className="px-4 py-2.5 font-medium">{r.full_name}</td>
                        <td className="px-4 py-2.5 text-xs text-[#64748B]">{r.centre_name}</td>
                        <td className="px-4 py-2.5 tabular-nums">{r.measurement_date}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{r.weight_kg} kg</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{r.height_cm} cm</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{r.wfa_zscore ?? '—'}</td>
                        <td className="px-4 py-2.5 text-xs">{r.wfa_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'centres' && (
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">Centre Name</th>
                      <th className="px-4 py-2.5">District</th>
                      <th className="px-4 py-2.5 text-right">Capacity</th>
                      <th className="px-4 py-2.5 text-right">Enrolled</th>
                      <th className="px-4 py-2.5 text-right">Follow-Up Cases</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {report.centre_stats.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#0284C7]">{c.code}</td>
                        <td className="px-4 py-2.5 font-medium">{c.name}</td>
                        <td className="px-4 py-2.5 text-[#64748B]">{c.district}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{c.capacity}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium">{c.enrolled_children}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{c.follow_up_children}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'followups' && (
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-2.5">Child</th>
                      <th className="px-4 py-2.5">Centre</th>
                      <th className="px-4 py-2.5">Priority</th>
                      <th className="px-4 py-2.5">Due Date</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {report.follow_ups.map((f) => (
                      <tr key={f.id}>
                        <td className="px-4 py-2.5 font-medium">{f.full_name} ({f.child_code})</td>
                        <td className="px-4 py-2.5 text-xs text-[#64748B]">{f.centre_name}</td>
                        <td className="px-4 py-2.5 text-xs capitalize">{f.priority.replace('_', ' ')}</td>
                        <td className="px-4 py-2.5 tabular-nums">{f.due_date}</td>
                        <td className="px-4 py-2.5 text-xs capitalize">{f.status}</td>
                        <td className="px-4 py-2.5 text-xs text-[#64748B]">{f.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'distributions' && (
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F0F9FF] text-xs text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="px-4 py-2.5">Centre Name</th>
                      <th className="px-4 py-2.5">Meal Type</th>
                      <th className="px-4 py-2.5 text-right">Servings Recorded</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {report.distribution_summary.map((d, i) => (
                      <tr key={i}>
                        <td className="px-4 py-2.5 font-medium">{d.centre_name}</td>
                        <td className="px-4 py-2.5 capitalize">{d.meal_type.replace('_', ' ')}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium">{d.servings}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <ScreeningBanner />
        </div>
      )}
    </div>
  );
}
