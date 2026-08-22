import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, Clock, Calendar, DollarSign,
  ArrowRight, CheckCircle2, AlertCircle, Timer, Zap
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getProfiles, getTodayAttendance, getEmployeeStatusToday,
  getTimeOffRequests, getPayrollRecords, getTimeOffBalances, getMyPay, getAttendance,
} from '@/lib/db';
import { formatCurrency, formatTime, monthName } from '@/lib/utils';
import type { Profile, TimeOffBalance, EmployeeStatusToday, TimeOffRequest, PayrollRecord } from '@/types/database';

export default function DashboardPage() {
  const { session } = useAuth();
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const isAdmin = session?.profile.role === 'admin';

  // Admin state
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [statusList, setStatusList] = useState<EmployeeStatusToday[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<TimeOffRequest[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);

  // Employee state
  const [todayAtt, setTodayAtt] = useState<import('@/types/database').Attendance | null>(null);
  const [balances, setBalances] = useState<TimeOffBalance[]>([]);
  const [myPay, setMyPay] = useState<import('@/types/database').MyPay | null>(null);
  const [myRequests, setMyRequests] = useState<TimeOffRequest[]>([]);
  const [monthAtt, setMonthAtt] = useState<import('@/types/database').Attendance[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      if (isAdmin) {
        const [p, s, l, pr] = await Promise.all([
          getProfiles(session.company.id),
          getEmployeeStatusToday(session.company.id),
          getTimeOffRequests({ status: 'pending' }),
          getPayrollRecords({ month, year }),
        ]);
        setProfiles(p);
        setStatusList(s);
        setPendingLeaves(l);
        setPayrollRecords(pr);
      } else {
        const [att, bal, pay, req, mAtt] = await Promise.all([
          getTodayAttendance(session.profile.id),
          getTimeOffBalances(session.profile.id),
          getMyPay(session.profile.id),
          getTimeOffRequests({ profileId: session.profile.id }),
          getAttendance(session.profile.id, year, month),
        ]);
        setTodayAtt(att);
        setBalances(bal);
        setMyPay(pay);
        setMyRequests(req);
        setMonthAtt(mAtt);
      }
    } finally {
      setLoading(false);
    }
  }, [session, isAdmin, month, year]);

  useEffect(() => { load(); }, [load]);

  if (!session) return null;
  const { profile } = session;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAdmin) {
    const presentToday = statusList.filter(s => s.status_color === 'green').length;
    const absent = statusList.filter(s => s.status_color === 'red').length;
    const totalPayroll = payrollRecords.reduce((sum, r) => sum + r.net_pay, 0);

    return (
      <div className="space-y-10 animate-fade-in">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary-c">
            Good {getGreeting()}, {profile.full_name.split(' ')[0]} 👋
          </h1>
          <p className="text-secondary-c text-sm mt-1">
            {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard icon={<Users className="w-5 h-5" />} color="brand" label="Total Employees" value={profiles.length} />
          <StatCard icon={<CheckCircle2 className="w-5 h-5" />} color="success" label="Present Today" value={presentToday} sub={`${absent} absent`} />
          <StatCard icon={<Calendar className="w-5 h-5" />} color="warning" label="Pending Leaves" value={pendingLeaves.length} />
          <StatCard icon={<DollarSign className="w-5 h-5" />} color="brand" label="Payroll This Month" value={totalPayroll > 0 ? formatCurrency(totalPayroll) : '—'} />
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-base font-semibold text-primary-c">Today's Status</h2>
              <Link to="/attendance" className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="space-y-3">
              {profiles.slice(0, 5).map(emp => {
                const s = statusList.find(x => x.profile_id === emp.id);
                return (
                  <div key={emp.id} className="flex items-center gap-3 py-2">
                    <img src={emp.avatar_url ?? ''} alt={emp.full_name} className="w-8 h-8 rounded-full" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-primary-c truncate">{emp.full_name}</p>
                      <p className="text-xs text-muted-c">{emp.job_title}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`status-dot ${s?.status_color === 'green' ? 'status-dot-green' : s?.status_color === 'yellow' ? 'status-dot-yellow' : 'status-dot-red'}`} />
                      <span className="text-xs text-muted-c">
                        {s?.check_in ? formatTime(s.check_in) : s?.status_color === 'yellow' ? 'On leave' : 'Absent'}
                      </span>
                    </div>
                  </div>
                );
              })}
              {profiles.length === 0 && (
                <p className="text-sm text-muted-c py-4 text-center">No employees yet</p>
              )}
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-primary-c">Pending Leave Requests</h2>
              <Link to="/time-off" className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
                Review <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            {pendingLeaves.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                <p className="text-sm text-muted-c">All caught up!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingLeaves.slice(0, 5).map(req => {
                  const emp = (req as any).profile;
                  return (
                    <div key={req.id} className="flex items-center gap-3 py-2">
                      <img src={emp?.avatar_url ?? ''} alt={emp?.full_name} className="w-8 h-8 rounded-full" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-primary-c">{emp?.full_name}</p>
                        <p className="text-xs text-muted-c capitalize">{req.time_off_type} · {req.days_requested}d</p>
                      </div>
                      <span className="badge badge-warning">Pending</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
          {[
            { to: '/employees', icon: <Users className="w-5 h-5" />, label: 'Manage Employees', color: 'text-brand-400' },
            { to: '/attendance', icon: <Clock className="w-5 h-5" />, label: 'View Attendance', color: 'text-emerald-400' },
            { to: '/time-off', icon: <Calendar className="w-5 h-5" />, label: 'Review Leaves', color: 'text-amber-400' },
            { to: '/payroll', icon: <DollarSign className="w-5 h-5" />, label: 'Run Payroll', color: 'text-brand-400' },
          ].map(item => (
            <Link key={item.to} to={item.to} className="card-hover p-4 flex flex-col gap-2">
              <div className={item.color}>{item.icon}</div>
              <span className="text-sm font-medium text-primary-c">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  // Employee Dashboard
  const presentDays = monthAtt.filter(a => a.status === 'present').length;
  const totalWorkDays = getWorkDaysInMonth(year, month);

  return (
    <div className="space-y-10 animate-fade-in">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary-c">
            Good {getGreeting()}, {profile.full_name.split(' ')[0]} 👋
          </h1>
          <p className="text-secondary-c text-sm mt-1">
            {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <div className={`card p-3 flex items-center gap-2 flex-shrink-0 ${todayAtt?.check_in ? 'border-emerald-500/30' : 'border-red-500/20'}`}>
          {todayAtt?.check_in ? (
            <><div className="status-dot-green" /><span className="text-sm text-emerald-400 font-medium">Checked In</span></>
          ) : (
            <><div className="status-dot-red" /><span className="text-sm text-red-400 font-medium">Not Checked In</span></>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard icon={<CheckCircle2 className="w-5 h-5" />} color="success" label={`Attendance (${monthName(month)})`} value={`${presentDays}/${totalWorkDays}`} sub="working days" />
        <StatCard icon={<Timer className="w-5 h-5" />} color="brand" label="Check-in Time" value={todayAtt?.check_in ? formatTime(todayAtt.check_in) : '—'} />
        <StatCard icon={<Calendar className="w-5 h-5" />} color="warning" label="PTO Remaining" value={`${getRemaining(balances, 'paid')}d`} sub="paid time off" />
        <StatCard icon={<DollarSign className="w-5 h-5" />} color="brand" label="Net Pay" value={myPay ? formatCurrency(myPay.net_pay) : '—'} sub={myPay?.wage_type} />
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-base font-semibold text-primary-c">Leave Balances</h2>
            <Link to="/time-off" className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
              Request <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-4">
            {balances.length === 0 ? (
              <p className="text-sm text-muted-c text-center py-4">No leave balances assigned yet</p>
            ) : balances.map(bal => {
              const remaining = bal.allocated_days - bal.used_days;
              const pct = bal.allocated_days > 0 ? (bal.used_days / bal.allocated_days) * 100 : 0;
              const colors = { paid: 'bg-brand-500', sick: 'bg-amber-500', unpaid: 'bg-surface-400' };
              return (
                <div key={bal.id}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="capitalize font-medium text-primary-c">{bal.time_off_type} Leave</span>
                    <span className="text-secondary-c">{remaining}/{bal.allocated_days} days left</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-600">
                    <div
                      className={`h-full rounded-full ${colors[bal.time_off_type as keyof typeof colors]} transition-all`}
                      style={{ width: `${Math.min(pct, 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-primary-c">My Leave Requests</h2>
            <Link to="/time-off" className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
              New request <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {myRequests.length === 0 ? (
            <div className="py-6 text-center">
              <Calendar className="w-8 h-8 text-muted-c mx-auto mb-2" />
              <p className="text-sm text-muted-c">No leave requests yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {myRequests.slice(0, 4).map(r => (
                <div key={r.id} className="flex items-center gap-3">
                  <div className={`w-1 h-8 rounded-full ${r.status === 'approved' ? 'bg-emerald-500' : r.status === 'rejected' ? 'bg-red-500' : 'bg-amber-500'}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-primary-c capitalize">{r.time_off_type} Leave · {r.days_requested}d</p>
                    <p className="text-xs text-muted-c">{r.start_date} – {r.end_date}</p>
                  </div>
                  <span className={`badge ${r.status === 'approved' ? 'badge-success' : r.status === 'rejected' ? 'badge-danger' : 'badge-warning'} capitalize`}>
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
        {[
          { to: '/attendance', icon: <Clock className="w-5 h-5" />, label: 'Check In / Out', color: 'text-emerald-400' },
          { to: '/time-off', icon: <Calendar className="w-5 h-5" />, label: 'Request Leave', color: 'text-amber-400' },
          { to: '/payroll', icon: <Zap className="w-5 h-5" />, label: 'View Payslips', color: 'text-brand-400' },
        ].map(item => (
          <Link key={item.to} to={item.to} className="card-hover p-4 flex flex-col gap-2">
            <div className={item.color}>{item.icon}</div>
            <span className="text-sm font-medium text-primary-c">{item.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function StatCard({ icon, color, label, value, sub }: {
  icon: React.ReactNode; color: string; label: string; value: string | number; sub?: string;
}) {
  const colors: Record<string, string> = {
    brand: 'text-brand-400 bg-brand-500/10',
    success: 'text-emerald-400 bg-emerald-500/10',
    warning: 'text-amber-400 bg-amber-500/10',
    danger:  'text-red-400 bg-red-500/10',
  };
  return (
    <div className="stat-card">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${colors[color]}`}>
        {icon}
      </div>
      <div className="text-xl font-display font-bold text-primary-c">{value}</div>
      <div className="text-xs text-muted-c mt-0.5">{label}</div>
      {sub && <div className="text-xs text-muted-c capitalize">{sub}</div>}
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

function getRemaining(balances: TimeOffBalance[], type: string) {
  const b = balances.find(b => b.time_off_type === type);
  return b ? b.allocated_days - b.used_days : 0;
}

function getWorkDaysInMonth(year: number, month: number) {
  const days = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= days; d++) {
    const day = new Date(year, month - 1, d).getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

export { StatCard };
