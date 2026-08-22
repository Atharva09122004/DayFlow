import { useState, useEffect, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, AreaChart, Area } from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getAttendanceStats, getDepartmentHeadcount, getTimeOffStats, getTimeOffRequests, getPayrollRecords, getProfiles } from '@/lib/db';
import { monthName, formatCurrency } from '@/lib/utils';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#3b82f6'];

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name: string }>; label?: string }) => {
  if (active && payload && payload.length) {
    return (
      <div className="glass border border-surface rounded-xl px-3 py-2 shadow-card text-sm">
        <p className="text-muted-c mb-1">{label}</p>
        {payload.map((p, i) => (
          <p key={i} className="text-primary-c font-medium">{p.name}: <span style={{ color: COLORS[i] }}>{typeof p.value === 'number' && p.value > 100 ? formatCurrency(p.value) : `${p.value}${p.name === 'Attendance %' ? '%' : ''}`}</span></p>
        ))}
      </div>
    );
  }
  return null;
};

export default function AnalyticsPage() {
  const { session } = useAuth();
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const [loading, setLoading] = useState(true);
  const [attendanceStats, setAttendanceStats] = useState<{ name: string; attendance_pct: number }[]>([]);
  const [headcountStats, setHeadcountStats] = useState<{ name: string; count: number }[]>([]);
  const [timeOffStats, setTimeOffStats] = useState<{ name: string; value: number }[]>([]);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [pendingLeaves, setPendingLeaves] = useState(0);
  const [totalPayrollExpense, setTotalPayrollExpense] = useState(0);
  const [payrollTrend, setPayrollTrend] = useState<{ month: string; total: number }[]>([]);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const companyId = session.company.id;
      const [attStats, headcount, toffStats, profiles, pendingReqs] = await Promise.all([
        getAttendanceStats(month, year, companyId),
        getDepartmentHeadcount(companyId),
        getTimeOffStats(companyId),
        getProfiles(companyId),
        getTimeOffRequests({ status: 'pending' }),
      ]);

      setAttendanceStats(attStats);
      setHeadcountStats(headcount);
      setTimeOffStats(toffStats);
      setTotalEmployees(profiles.length);
      setPendingLeaves(pendingReqs.length);

      // Payroll trend: last 6 months
      const trend: { month: string; total: number }[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(year, month - 1 - i, 1);
        const m = d.getMonth() + 1;
        const y = d.getFullYear();
        const pr = await getPayrollRecords({ month: m, year: y });
        const total = pr.reduce((s, r) => s + r.net_pay, 0);
        trend.push({ month: monthName(m).slice(0, 3), total });
      }
      setPayrollTrend(trend);

      const thisMonthPr = await getPayrollRecords({ month, year });
      setTotalPayrollExpense(thisMonthPr.reduce((s, r) => s + r.net_pay, 0));
    } finally { setLoading(false); }
  }, [session, month, year]);

  useEffect(() => { load(); }, [load]);

  if (!session || session.profile.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <BarChart3 className="w-12 h-12 text-muted-c mb-4" />
        <p className="text-secondary-c">Analytics is for admins only.</p>
      </div>
    );
  }

  const avgAttendance = attendanceStats.length > 0
    ? Math.round(attendanceStats.reduce((s, a) => s + a.attendance_pct, 0) / attendanceStats.length)
    : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-10 animate-fade-in">
      <div>
        <h1 className="text-2xl font-display font-bold text-primary-c">Analytics</h1>
        <p className="text-sm text-secondary-c">{monthName(month)} {year} · Company Overview</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Total Employees', value: totalEmployees, color: 'text-brand-400', icon: '👥' },
          { label: 'Avg Attendance', value: `${avgAttendance}%`, color: 'text-emerald-400', icon: '✅' },
          { label: 'Pending Leaves', value: pendingLeaves, color: 'text-amber-400', icon: '📋' },
          { label: 'Payroll This Month', value: totalPayrollExpense > 0 ? formatCurrency(totalPayrollExpense) : '—', color: 'text-brand-400', icon: '💰' },
        ].map(s => (
          <div key={s.label} className="stat-card flex flex-col gap-1">
            <div className="text-2xl">{s.icon}</div>
            <div className={`text-xl font-display font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-muted-c">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-6">
            <TrendingUp className="w-4 h-4 text-brand-400" />
            <h2 className="text-sm font-semibold text-primary-c">Attendance Rate — {monthName(month)}</h2>
          </div>
          {attendanceStats.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center">
              <p className="text-sm text-muted-c">No attendance data yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={attendanceStats} margin={{ top: 0, right: 0, left: -30, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="attendance_pct" name="Attendance %" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card p-6">
          <h2 className="text-sm font-semibold text-primary-c mb-6">Time Off Usage by Type</h2>
          {timeOffStats.every(s => s.value === 0) ? (
            <div className="h-[220px] flex items-center justify-center">
              <p className="text-sm text-muted-c">No approved leaves yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={timeOffStats} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={4} dataKey="value">
                  {timeOffStats.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Pie>
                <Tooltip formatter={(v) => `${v ?? 0} days`} />
                <Legend formatter={(value) => <span className="text-xs text-secondary-c capitalize">{value}</span>} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card p-6">
          <h2 className="text-sm font-semibold text-primary-c mb-6">Headcount by Department</h2>
          {headcountStats.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center">
              <p className="text-sm text-muted-c">No employees yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={headcountStats} layout="vertical" margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" name="Employees" fill="#10b981" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card p-6">
          <h2 className="text-sm font-semibold text-primary-c mb-6">Payroll Trend (Last 6 Months)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={payrollTrend} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="payrollGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="month" tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#6b6888', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="total" name="Payroll" stroke="#6366f1" fill="url(#payrollGrad)" strokeWidth={2} dot={{ fill: '#6366f1', strokeWidth: 0, r: 4 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
