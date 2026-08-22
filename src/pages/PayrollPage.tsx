import { useState, useEffect, useCallback, useRef } from 'react';
import { DollarSign, Play, FileText, Printer, Building2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getMyPay, getPayrollRecords, getSalaryStructure, generatePayroll } from '@/lib/db';
import { computeNetPayLocal } from '@/lib/db';
import { formatCurrency, formatDate, monthName } from '@/lib/utils';
import { showToast } from '@/components/ui/Toast';
import Modal from '@/components/ui/Modal';
import type { PayrollRecord, SalaryStructure, SalaryComponent, Profile, MyPay } from '@/types/database';

type PayrollWithProfile = PayrollRecord & {
  profile?: Pick<Profile, 'full_name' | 'department' | 'job_title' | 'avatar_url' | 'login_id'>;
};

function PayslipModal({ record }: { record: PayrollWithProfile }) {
  const { session } = useAuth();
  const printRef = useRef<HTMLDivElement>(null);
  const [salary, setSalary] = useState<SalaryStructure | null>(null);

  useEffect(() => {
    getSalaryStructure(record.profile_id).then(setSalary);
  }, [record.profile_id]);

  function handlePrint() { window.print(); }

  const earnings = salary?.components.filter((c: SalaryComponent) => c.category === 'earning') ?? [];
  const deductions = salary?.components.filter((c: SalaryComponent) => c.category === 'deduction') ?? [];
  const baseAmount = earnings.find((c: SalaryComponent) => c.name === 'Base')
    ? (salary!.wage_amount * (earnings.find((c: SalaryComponent) => c.name === 'Base')!.value / 100))
    : 0;

  function compAmt(comp: { type: string; value: number; of: string }) {
    if (comp.type === 'fixed') return comp.value;
    if (comp.of === 'base') return baseAmount * comp.value / 100;
    return (salary?.wage_amount ?? 0) * comp.value / 100;
  }

  const totalEarnings = earnings.reduce((s: number, c: SalaryComponent) => s + compAmt(c), 0);
  const totalDeductions = deductions.reduce((s: number, c: SalaryComponent) => s + compAmt(c), 0);

  return (
    <div ref={printRef} className="space-y-5">
      <div className="bg-gradient-brand rounded-2xl p-5 text-white shadow-glow">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="w-5 h-5 opacity-80" />
              <span className="font-medium opacity-80">{session?.company.name}</span>
            </div>
            <h2 className="text-xl font-display font-bold">Pay Slip</h2>
            <p className="text-white/70 text-sm">{monthName(record.month)} {record.year}</p>
          </div>
          <div className="text-right">
            <p className="text-white/70 text-sm">Net Pay</p>
            <p className="text-3xl font-display font-bold">{formatCurrency(record.net_pay)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        {[
          { label: 'Employee', value: record.profile?.full_name },
          { label: 'Login ID', value: record.profile?.login_id },
          { label: 'Department', value: record.profile?.department || '—' },
          { label: 'Job Title', value: record.profile?.job_title || '—' },
          { label: 'Pay Period', value: `${monthName(record.month)} ${record.year}` },
          { label: 'Working Days', value: `${record.payable_days} / ${record.total_days}` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-surface-700/30 rounded-xl p-3">
            <p className="text-xs text-muted-c mb-0.5">{label}</p>
            <p className="font-medium text-primary-c">{value}</p>
          </div>
        ))}
      </div>

      {salary && (
        <>
          <div>
            <h3 className="text-sm font-semibold text-emerald-400 mb-2">Earnings</h3>
            <div className="space-y-1.5">
              {earnings.map((comp: SalaryComponent) => (
                <div key={comp.name} className="flex justify-between text-sm py-1.5 border-b border-surface">
                  <span className="text-secondary-c">{comp.name}</span>
                  <span className="font-medium text-primary-c">{formatCurrency(compAmt(comp))}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm font-semibold pt-1">
                <span className="text-emerald-400">Total Earnings</span>
                <span className="text-emerald-400">{formatCurrency(totalEarnings)}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-red-400 mb-2">Deductions</h3>
            <div className="space-y-1.5">
              {deductions.map((comp: SalaryComponent) => (
                <div key={comp.name} className="flex justify-between text-sm py-1.5 border-b border-surface">
                  <span className="text-secondary-c">{comp.name}</span>
                  <span className="text-red-400">- {formatCurrency(compAmt(comp))}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm font-semibold pt-1">
                <span className="text-red-400">Total Deductions</span>
                <span className="text-red-400">- {formatCurrency(totalDeductions)}</span>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="flex justify-between items-center py-3 px-4 bg-brand-500/10 border border-brand-500/20 rounded-xl">
        <span className="font-semibold text-primary-c">Net Pay</span>
        <span className="text-xl font-display font-bold text-brand-400">{formatCurrency(record.net_pay)}</span>
      </div>

      <button onClick={handlePrint} className="btn-secondary btn-md w-full">
        <Printer className="w-4 h-4" /> Print / Save as PDF
      </button>
    </div>
  );
}

export default function PayrollPage() {
  const { session } = useAuth();
  const [generating, setGenerating] = useState(false);
  const [viewSlip, setViewSlip] = useState<PayrollWithProfile | null>(null);
  const [payrolls, setPayrolls] = useState<PayrollWithProfile[]>([]);
  const [myPay, setMyPay] = useState<MyPay | null>(null);
  const [loading, setLoading] = useState(true);

  const now = new Date();
  const [selMonth, setSelMonth] = useState(now.getMonth() + 1);
  const [selYear, setSelYear] = useState(now.getFullYear());
  const isAdmin = session?.profile.role === 'admin';

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      if (isAdmin) {
        const pr = await getPayrollRecords({ month: selMonth, year: selYear });
        setPayrolls(pr as PayrollWithProfile[]);
      } else {
        const [pr, pay] = await Promise.all([
          getPayrollRecords({ profileId: session.profile.id }),
          getMyPay(session.profile.id),
        ]);
        setPayrolls(pr as PayrollWithProfile[]);
        setMyPay(pay);
      }
    } finally { setLoading(false); }
  }, [session, isAdmin, selMonth, selYear]);

  useEffect(() => { load(); }, [load]);

  if (!session) return null;

  async function handleGenerate() {
    if (!session) return;
    setGenerating(true);
    try {
      const count = await generatePayroll(selMonth, selYear, session.company.id);
      if (count === 0) {
        showToast('Payroll already generated or no employees with salary structures.', 'warning');
      } else {
        showToast(`Payroll generated for ${count} employees!`, 'success');
        await load();
      }
    } catch (err: any) {
      showToast(err.message ?? 'Failed to generate payroll', 'error');
    } finally { setGenerating(false); }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="space-y-5 animate-fade-in max-w-2xl">
        <h1 className="text-2xl font-display font-bold text-primary-c">My Pay</h1>

        {myPay ? (
          <div className="bg-gradient-brand rounded-2xl p-6 shadow-glow">
            <p className="text-white/70 text-sm">Net Pay ({myPay.wage_type})</p>
            <p className="text-4xl font-display font-bold text-white mt-1">{formatCurrency(myPay.net_pay)}</p>
            <p className="text-white/60 text-xs mt-2">Effective from {formatDate(myPay.effective_from)}</p>
          </div>
        ) : (
          <div className="card p-8 text-center">
            <DollarSign className="w-10 h-10 text-muted-c mx-auto mb-3" />
            <p className="text-secondary-c">No salary information set up yet.</p>
          </div>
        )}

        <h2 className="text-base font-semibold text-primary-c">Payslip History</h2>
        {payrolls.length === 0 ? (
          <div className="card p-8 text-center">
            <FileText className="w-10 h-10 text-muted-c mx-auto mb-3" />
            <p className="text-secondary-c">No payslips generated yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {payrolls.map(r => (
              <div key={r.id} className="card p-4 flex items-center justify-between hover:border-surface-400 transition-colors">
                <div>
                  <p className="font-medium text-primary-c">{monthName(r.month)} {r.year}</p>
                  <p className="text-xs text-muted-c">{r.payable_days}/{r.total_days} days · {r.status}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-base font-semibold text-emerald-400">{formatCurrency(r.net_pay)}</span>
                  <button onClick={() => setViewSlip(r)} className="btn-secondary btn-sm">
                    <FileText className="w-4 h-4" /> View
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Modal isOpen={!!viewSlip} onClose={() => setViewSlip(null)} title="Pay Slip" maxWidth="md">
          {viewSlip && <PayslipModal record={viewSlip} />}
        </Modal>
      </div>
    );
  }

  // Admin view
  const alreadyGenerated = payrolls.length > 0;
  const totalPayroll = payrolls.reduce((s, r) => s + r.net_pay, 0);
  const months = Array.from({ length: 12 }, (_, i) => ({ val: i + 1, label: monthName(i + 1) }));
  const years = [now.getFullYear() - 1, now.getFullYear()];

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary-c">Payroll</h1>
          <p className="text-sm text-secondary-c">Generate and manage monthly payroll</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select value={selMonth} onChange={e => setSelMonth(Number(e.target.value))} className="input w-auto text-sm">
            {months.map(m => <option key={m.val} value={m.val}>{m.label}</option>)}
          </select>
          <select value={selYear} onChange={e => setSelYear(Number(e.target.value))} className="input w-auto text-sm">
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button
            id="generate-payroll-btn"
            onClick={handleGenerate}
            disabled={generating || alreadyGenerated}
            className={alreadyGenerated ? 'btn-secondary btn-md opacity-60' : 'btn-primary btn-md'}
          >
            {generating
              ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : alreadyGenerated
                ? 'Already Generated'
                : <><Play className="w-4 h-4" /> Generate Payroll</>}
          </button>
        </div>
      </div>

      {alreadyGenerated && (
        <div className="grid grid-cols-3 gap-3">
          <div className="stat-card">
            <p className="text-xl font-display font-bold text-primary-c">{payrolls.length}</p>
            <p className="text-xs text-muted-c">Employees Paid</p>
          </div>
          <div className="stat-card">
            <p className="text-xl font-display font-bold text-emerald-400">{formatCurrency(totalPayroll)}</p>
            <p className="text-xs text-muted-c">Total Payroll</p>
          </div>
          <div className="stat-card">
            <p className="text-xl font-display font-bold text-brand-400">{formatCurrency(totalPayroll / payrolls.length)}</p>
            <p className="text-xs text-muted-c">Avg Net Pay</p>
          </div>
        </div>
      )}

      {payrolls.length > 0 ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Total Days</th>
                <th>Payable Days</th>
                <th>Net Pay</th>
                <th>Status</th>
                <th>Payslip</th>
              </tr>
            </thead>
            <tbody>
              {payrolls.map(r => (
                <tr key={r.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <img src={r.profile?.avatar_url ?? ''} alt={r.profile?.full_name} className="w-7 h-7 rounded-full" />
                      <div>
                        <p className="text-sm font-medium text-primary-c">{r.profile?.full_name}</p>
                        <p className="text-xs text-muted-c">{r.profile?.department}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-sm text-primary-c">{r.total_days}</td>
                  <td className="text-sm text-primary-c">{r.payable_days}</td>
                  <td className="text-sm font-semibold text-emerald-400">{formatCurrency(r.net_pay)}</td>
                  <td><span className="badge badge-success capitalize">{r.status}</span></td>
                  <td>
                    <button onClick={() => setViewSlip(r)} className="btn-ghost btn-sm text-brand-400 hover:text-brand-300">
                      <FileText className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card p-12 text-center">
          <DollarSign className="w-12 h-12 text-muted-c mx-auto mb-3" />
          <p className="text-secondary-c text-lg font-medium">No payroll for {monthName(selMonth)} {selYear}</p>
          <p className="text-muted-c text-sm mt-1">Click "Generate Payroll" to process this month.</p>
        </div>
      )}

      <Modal isOpen={!!viewSlip} onClose={() => setViewSlip(null)} title="Pay Slip" maxWidth="md">
        {viewSlip && <PayslipModal record={viewSlip} />}
      </Modal>
    </div>
  );
}
