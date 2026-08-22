import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Users, X, Copy, Check } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getProfiles, getEmployeeStatusToday, addEmployee } from '@/lib/db';
import { formatDate } from '@/lib/utils';
import Modal from '@/components/ui/Modal';
import { showToast } from '@/components/ui/Toast';
import { supabase } from '@/lib/supabase';
import type { Profile, EmployeeStatusToday } from '@/types/database';

function StatusDot({ color }: { color: 'green' | 'yellow' | 'red' }) {
  return <div className={`status-dot ${color === 'green' ? 'status-dot-green' : color === 'yellow' ? 'status-dot-yellow' : 'status-dot-red'}`} />;
}

function AddEmployeeModal({
  companyId, onClose, onAdded,
}: { companyId: string; onClose: () => void; onAdded: () => void }) {
  const [form, setForm] = useState({
    fullName: '', email: '', jobTitle: '', department: '',
    phone: '', address: '', dob: '', dateOfJoining: new Date().toISOString().split('T')[0],
  });
  const [credentials, setCredentials] = useState<{ loginId: string; password: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  function validate() {
    const e: Record<string, string> = {};
    if (!form.fullName.trim()) e.fullName = 'Required';
    if (!form.email.includes('@')) e.email = 'Valid email required';
    if (!form.jobTitle.trim()) e.jobTitle = 'Required';
    if (!form.department.trim()) e.department = 'Required';
    return e;
  }

  function handleChange(field: string, value: string) {
    setForm(f => ({ ...f, [field]: value }));
    if (errors[field]) setErrors(e => { const n = { ...e }; delete n[field]; return n; });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setLoading(true);
    try {
      // Generate login_id via RPC
      const { data: loginId } = await supabase.rpc('generate_login_id', { p_company_id: companyId });
      const tempPassword = Math.random().toString(36).slice(-8) + 'A1!';

      await addEmployee({
        ...form,
        companyId,
        tempPassword,
        loginId,
      });

      setCredentials({ loginId, password: tempPassword });
      onAdded();
    } catch (err: any) {
      showToast(err.message ?? 'Failed to add employee', 'error');
    } finally {
      setLoading(false);
    }
  }

  function copyCredentials() {
    const text = `Login ID: ${credentials?.loginId}\nPassword: ${credentials?.password}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    showToast('Credentials copied!', 'success');
  }

  if (credentials) {
    return (
      <div className="text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
          <Check className="w-7 h-7 text-emerald-400" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-primary-c">Employee Added!</h3>
          <p className="text-sm text-muted-c mt-1">Share these credentials with the employee</p>
        </div>
        <div className="bg-surface-700/40 rounded-2xl p-4 text-left space-y-2 border border-surface">
          <div className="flex justify-between text-sm">
            <span className="text-muted-c">Login ID</span>
            <span className="font-mono font-bold text-brand-400">{credentials.loginId}</span>
          </div>
          <div className="divider" />
          <div className="flex justify-between text-sm">
            <span className="text-muted-c">Password</span>
            <span className="font-mono font-bold text-emerald-400">{credentials.password}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={copyCredentials} className={`btn-secondary btn-md flex-1 ${copied ? 'border-emerald-500/30 text-emerald-400' : ''}`}>
            {copied ? <><Check className="w-4 h-4" /> Copied!</> : <><Copy className="w-4 h-4" /> Copy</>}
          </button>
          <button onClick={onClose} className="btn-primary btn-md flex-1">Done</button>
        </div>
      </div>
    );
  }

  const departments = ['Engineering', 'Design', 'Marketing', 'Sales', 'Human Resources', 'Finance', 'Operations', 'Customer Success'];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="label">Full Name *</label>
          <input value={form.fullName} onChange={e => handleChange('fullName', e.target.value)} className="input" placeholder="Priya Sharma" />
          {errors.fullName && <p className="text-xs text-red-400 mt-1">{errors.fullName}</p>}
        </div>
        <div className="col-span-2">
          <label className="label">Email *</label>
          <input type="email" value={form.email} onChange={e => handleChange('email', e.target.value)} className="input" placeholder="priya@company.com" />
          {errors.email && <p className="text-xs text-red-400 mt-1">{errors.email}</p>}
        </div>
        <div>
          <label className="label">Job Title *</label>
          <input value={form.jobTitle} onChange={e => handleChange('jobTitle', e.target.value)} className="input" placeholder="Software Engineer" />
          {errors.jobTitle && <p className="text-xs text-red-400 mt-1">{errors.jobTitle}</p>}
        </div>
        <div>
          <label className="label">Department *</label>
          <select value={form.department} onChange={e => handleChange('department', e.target.value)} className="input">
            <option value="">Select...</option>
            {departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          {errors.department && <p className="text-xs text-red-400 mt-1">{errors.department}</p>}
        </div>
        <div>
          <label className="label">Phone</label>
          <input value={form.phone} onChange={e => handleChange('phone', e.target.value)} className="input" placeholder="+91 98765 43210" />
        </div>
        <div>
          <label className="label">Date of Joining</label>
          <input type="date" value={form.dateOfJoining} onChange={e => handleChange('dateOfJoining', e.target.value)} className="input" />
        </div>
        <div>
          <label className="label">Date of Birth</label>
          <input type="date" value={form.dob} onChange={e => handleChange('dob', e.target.value)} className="input" />
        </div>
        <div>
          <label className="label">Address</label>
          <input value={form.address} onChange={e => handleChange('address', e.target.value)} className="input" placeholder="City, State" />
        </div>
      </div>
      <div className="pt-2 flex gap-2">
        <button type="button" onClick={onClose} className="btn-secondary btn-md flex-1">Cancel</button>
        <button type="submit" disabled={loading} className="btn-primary btn-md flex-1">
          {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Add Employee'}
        </button>
      </div>
    </form>
  );
}

export default function EmployeesPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [statusList, setStatusList] = useState<EmployeeStatusToday[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const [p, s] = await Promise.all([
        getProfiles(session.company.id),
        getEmployeeStatusToday(session.company.id),
      ]);
      setProfiles(p);
      setStatusList(s);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { load(); }, [load]);

  if (!session || session.profile.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Users className="w-12 h-12 text-muted-c mb-4" />
        <p className="text-secondary-c">This module is for admins only.</p>
      </div>
    );
  }

  const filtered = profiles.filter(p =>
    p.full_name.toLowerCase().includes(search.toLowerCase()) ||
    (p.department ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (p.job_title ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const deptGroups = filtered.reduce<Record<string, Profile[]>>((acc, p) => {
    const dept = p.department || 'Other';
    if (!acc[dept]) acc[dept] = [];
    acc[dept].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary-c">Employees</h1>
          <p className="text-sm text-secondary-c">{profiles.length} team members</p>
        </div>
        <button
          id="add-employee-btn"
          onClick={() => setShowAdd(true)}
          className="btn-primary btn-md"
        >
          <Plus className="w-4 h-4" /> Add Employee
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-c" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, department..."
          className="input pl-9 pr-8"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-c hover:text-primary-c">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : Object.keys(deptGroups).length === 0 ? (
        <div className="py-20 text-center">
          <Users className="w-12 h-12 text-muted-c mx-auto mb-3" />
          <p className="text-secondary-c">No employees found</p>
        </div>
      ) : (
        Object.entries(deptGroups).map(([dept, emps]) => (
          <div key={dept}>
            <h2 className="text-sm font-medium text-muted-c mb-3 uppercase tracking-wider">{dept}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {emps.map(emp => {
                const status = statusList.find(s => s.profile_id === emp.id);
                return (
                  <button
                    key={emp.id}
                    id={`employee-card-${emp.id}`}
                    onClick={() => navigate(`/employees/${emp.id}`)}
                    className="card-hover p-4 flex flex-col items-center gap-2 text-center group"
                  >
                    <div className="relative">
                      <img
                        src={emp.avatar_url ?? `https://api.dicebear.com/8.x/initials/svg?seed=${encodeURIComponent(emp.full_name)}`}
                        alt={emp.full_name}
                        className="w-14 h-14 rounded-full object-cover border-2 border-surface-400 group-hover:border-brand-500 transition-colors"
                      />
                      <div className={`absolute -bottom-0.5 -right-0.5 status-dot border-2 border-surface-800 ${status?.status_color === 'green' ? 'status-dot-green' : status?.status_color === 'yellow' ? 'status-dot-yellow' : 'status-dot-red'}`} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-primary-c leading-tight">{emp.full_name}</p>
                      <p className="text-xs text-muted-c mt-0.5 truncate max-w-full">{emp.job_title}</p>
                    </div>
                    <span className="badge badge-neutral text-[11px]">{emp.login_id}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))
      )}

      <Modal isOpen={showAdd} onClose={() => setShowAdd(false)} title="Add New Employee" maxWidth="lg">
        <AddEmployeeModal
          companyId={session.company.id}
          onClose={() => setShowAdd(false)}
          onAdded={() => { showToast('Employee added successfully!', 'success'); load(); }}
        />
      </Modal>
    </div>
  );
}
