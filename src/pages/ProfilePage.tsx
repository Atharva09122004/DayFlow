import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, User, Lock, DollarSign, Plus, Trash2,
  Save, Edit3, Camera, FileText, Download, Building2
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getProfile, updateProfile, getSalaryStructure, saveSalaryStructure, getMyPay, getPayrollRecords, getDocuments } from '@/lib/db';
import { computeNetPayLocal } from '@/lib/db';
import { formatDate, formatCurrency, dicebearAvatar } from '@/lib/utils';
import { showToast } from '@/components/ui/Toast';
import type { SalaryComponent, SalaryStructure, Profile, MyPay, PayrollRecord, Document } from '@/types/database';

type Tab = 'personal' | 'private' | 'salary';

function SalaryBuilder({ profileId, onSaved }: { profileId: string; onSaved: () => void }) {
  const [existing, setExisting] = useState<SalaryStructure | null>(null);
  const [wage, setWage] = useState(80000);
  const [wageType, setWageType] = useState<'monthly' | 'yearly'>('monthly');
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().split('T')[0]);
  const [components, setComponents] = useState<SalaryComponent[]>([
    { name: 'Base', category: 'earning', type: 'percent', value: 40, of: 'wage' },
    { name: 'HRA', category: 'earning', type: 'percent', value: 20, of: 'wage' },
    { name: 'Special Allowance', category: 'earning', type: 'percent', value: 30, of: 'wage' },
    { name: 'PF', category: 'deduction', type: 'percent', value: 12, of: 'base' },
    { name: 'Professional Tax', category: 'deduction', type: 'fixed', value: 200, of: 'wage' },
  ]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSalaryStructure(profileId).then(s => {
      if (s) {
        setExisting(s);
        setWage(s.wage_amount);
        setWageType(s.wage_type);
        setEffectiveFrom(s.effective_from);
        setComponents(s.components as SalaryComponent[]);
      }
    });
  }, [profileId]);

  const netPay = computeNetPayLocal(wage, components);

  function addComponent() {
    setComponents(cs => [...cs, { name: '', category: 'earning', type: 'percent', value: 0, of: 'wage' }]);
  }
  function removeComponent(i: number) {
    setComponents(cs => cs.filter((_, idx) => idx !== i));
  }
  function updateComponent(i: number, field: string, value: string | number) {
    setComponents(cs => cs.map((c, idx) => idx === i ? { ...c, [field]: value } : c));
  }

  async function handleSave() {
    setSaving(true);
    try {
      await saveSalaryStructure({ profile_id: profileId, wage_amount: wage, wage_type: wageType, components, effective_from: effectiveFrom });
      showToast('Salary structure saved!', 'success');
      onSaved();
    } catch (err: any) {
      showToast(err.message ?? 'Failed to save', 'error');
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-5">
      <div className="bg-gradient-brand rounded-2xl p-4 flex items-center justify-between shadow-glow">
        <div>
          <p className="text-white/70 text-sm">Net Pay Preview</p>
          <p className="text-2xl font-display font-bold text-white">{formatCurrency(netPay)}</p>
        </div>
        <div className="text-right text-white/70 text-sm">
          <p>Wage: {formatCurrency(wage)}</p>
          <p className="capitalize">{wageType}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <label className="label">Wage Amount</label>
          <input type="number" value={wage} onChange={e => setWage(Number(e.target.value))} className="input" min={0} />
        </div>
        <div>
          <label className="label">Type</label>
          <select value={wageType} onChange={e => setWageType(e.target.value as 'monthly' | 'yearly')} className="input">
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>
        <div className="col-span-3">
          <label className="label">Effective From</label>
          <input type="date" value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} className="input" />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-medium text-secondary-c">Components</h4>
          <button onClick={addComponent} className="btn-ghost btn-sm text-xs gap-1"><Plus className="w-3 h-3" /> Add Row</button>
        </div>
        <div className="space-y-2">
          <div className="grid grid-cols-12 gap-1 text-[11px] text-muted-c uppercase px-1 mb-1">
            <div className="col-span-3">Name</div>
            <div className="col-span-2">Category</div>
            <div className="col-span-2">Type</div>
            <div className="col-span-2">Value</div>
            <div className="col-span-2">Of</div>
            <div className="col-span-1" />
          </div>
          {components.map((comp, i) => (
            <div key={i} className="grid grid-cols-12 gap-1 items-center">
              <div className="col-span-3"><input value={comp.name} onChange={e => updateComponent(i, 'name', e.target.value)} className="input text-xs py-1.5 px-2" placeholder="Name" /></div>
              <div className="col-span-2">
                <select value={comp.category} onChange={e => updateComponent(i, 'category', e.target.value)} className="input text-xs py-1.5 px-2">
                  <option value="earning">Earning</option>
                  <option value="deduction">Deduction</option>
                </select>
              </div>
              <div className="col-span-2">
                <select value={comp.type} onChange={e => updateComponent(i, 'type', e.target.value)} className="input text-xs py-1.5 px-2">
                  <option value="percent">%</option>
                  <option value="fixed">Fixed</option>
                </select>
              </div>
              <div className="col-span-2"><input type="number" value={comp.value} onChange={e => updateComponent(i, 'value', Number(e.target.value))} className="input text-xs py-1.5 px-2" min={0} /></div>
              <div className="col-span-2">
                <select value={comp.of} onChange={e => updateComponent(i, 'of', e.target.value)} className="input text-xs py-1.5 px-2" disabled={comp.type === 'fixed'}>
                  <option value="wage">Wage</option>
                  <option value="base">Base</option>
                </select>
              </div>
              <div className="col-span-1 flex justify-end">
                <button onClick={() => removeComponent(i)} className="text-muted-c hover:text-red-400 transition-colors p-1"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {['earning', 'deduction'].map(cat => {
          const base = computeNetPayLocal(wage, components.filter(c => c.name === 'Base'));
          const total = components.filter(c => c.category === cat).reduce((sum, c) => {
            const amt = c.type === 'percent' && c.of === 'base' ? (base * c.value / 100) : c.type === 'percent' ? (wage * c.value / 100) : c.value;
            return sum + amt;
          }, 0);
          return (
            <div key={cat} className={`rounded-xl p-3 text-sm border ${cat === 'earning' ? 'bg-emerald-500/8 border-emerald-500/20' : 'bg-red-500/8 border-red-500/20'}`}>
              <p className={`text-xs uppercase font-medium mb-1 ${cat === 'earning' ? 'text-emerald-400' : 'text-red-400'}`}>
                Total {cat === 'earning' ? 'Earnings' : 'Deductions'}
              </p>
              <p className="text-base font-bold text-primary-c">{formatCurrency(total)}</p>
            </div>
          );
        })}
      </div>

      <button onClick={handleSave} disabled={saving} className="btn-primary btn-md w-full">
        {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Save className="w-4 h-4" /> Save Salary Structure</>}
      </button>
    </div>
  );
}

function MyPayView({ profileId }: { profileId: string }) {
  const [myPay, setMyPay] = useState<MyPay | null>(null);
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([]);

  useEffect(() => {
    Promise.all([getMyPay(profileId), getPayrollRecords({ profileId })]).then(([pay, pr]) => {
      setMyPay(pay);
      setPayrolls(pr);
    });
  }, [profileId]);

  if (!myPay) {
    return (
      <div className="py-12 text-center">
        <DollarSign className="w-10 h-10 text-muted-c mx-auto mb-3" />
        <p className="text-secondary-c">No salary information available yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-gradient-brand rounded-2xl p-6 shadow-glow">
        <p className="text-white/70 text-sm mb-1">Your Net Pay ({myPay.wage_type})</p>
        <p className="text-4xl font-display font-bold text-white">{formatCurrency(myPay.net_pay)}</p>
        <p className="text-white/60 text-xs mt-2">Effective from {formatDate(myPay.effective_from)}</p>
      </div>

      <h3 className="text-sm font-medium text-secondary-c">Payslip History</h3>
      {payrolls.length === 0 ? (
        <div className="py-8 text-center card">
          <FileText className="w-8 h-8 text-muted-c mx-auto mb-2" />
          <p className="text-sm text-muted-c">No payslips yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {payrolls.map(r => (
            <div key={r.id} className="card p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-primary-c">
                  {new Date(r.year, r.month - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </p>
                <p className="text-xs text-muted-c">{r.payable_days}/{r.total_days} days paid</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-emerald-400">{formatCurrency(r.net_pay)}</p>
                <span className="badge badge-success text-[11px]">{r.status}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const { session, refreshProfile } = useAuth();
  const { id: paramId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('personal');
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [docs, setDocs] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [editForm, setEditForm] = useState<Partial<Profile>>({});

  const viewingId = paramId ?? session?.profile.id ?? '';
  const isAdmin = session?.profile.role === 'admin';
  const isOwnProfile = viewingId === session?.profile.id;

  const load = useCallback(async () => {
    if (!viewingId) return;
    setLoading(true);
    try {
      const [p, d] = await Promise.all([getProfile(viewingId), getDocuments(viewingId)]);
      setProfile(p);
      setDocs(d);
    } finally { setLoading(false); }
  }, [viewingId]);

  useEffect(() => { load(); }, [load]);

  if (!session) return null;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="py-20 text-center">
        <User className="w-12 h-12 text-muted-c mx-auto mb-3" />
        <p className="text-secondary-c">Profile not found</p>
      </div>
    );
  }

  const showSalaryTab = isAdmin;

  function startEdit() {
    setEditForm({
      full_name: profile!.full_name,
      phone: profile!.phone ?? '',
      address: profile!.address ?? '',
      dob: profile!.dob ?? '',
      job_title: profile!.job_title ?? '',
      department: profile!.department ?? '',
    });
    setEditing(true);
  }

  async function saveEdit() {
    if (!profile) return;
    try {
      await updateProfile(profile.id, editForm);
      if (isOwnProfile) await refreshProfile();
      await load();
      setEditing(false);
      showToast('Profile updated!', 'success');
    } catch (err: any) {
      showToast(err.message ?? 'Failed to update', 'error');
    }
  }

  function handleEditChange(field: string, value: string) {
    setEditForm(f => ({ ...f, [field]: value }));
  }

  const tabs: { id: Tab; label: string; icon: React.ReactNode; show: boolean }[] = [
    { id: 'personal', label: 'Personal', icon: <User className="w-4 h-4" />, show: true },
    { id: 'private',  label: 'Private Info', icon: <Lock className="w-4 h-4" />, show: isOwnProfile || isAdmin },
    { id: 'salary',   label: showSalaryTab ? 'Salary Info' : 'My Pay', icon: <DollarSign className="w-4 h-4" />, show: isOwnProfile || isAdmin },
  ];

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      {paramId && (
        <button onClick={() => navigate('/employees')} className="flex items-center gap-2 text-sm text-secondary-c hover:text-primary-c transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Employees
        </button>
      )}

      <div className="card p-6">
        <div className="flex items-start gap-4">
          <div className="relative flex-shrink-0">
            <img
              src={profile.avatar_url ?? dicebearAvatar(profile.full_name)}
              alt={profile.full_name}
              className="w-20 h-20 rounded-2xl object-cover border-2 border-surface-400"
            />
            {(isOwnProfile || isAdmin) && (
              <button className="absolute -bottom-1 -right-1 w-6 h-6 bg-brand-600 rounded-full flex items-center justify-center shadow-glow-sm">
                <Camera className="w-3 h-3 text-white" />
              </button>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h1 className="text-xl font-display font-bold text-primary-c">{profile.full_name}</h1>
                <p className="text-secondary-c text-sm">{profile.job_title ?? '—'}</p>
                <div className="flex items-center gap-3 mt-2 flex-wrap">
                  <span className="badge badge-brand">{profile.login_id}</span>
                  <span className={`badge ${profile.role === 'admin' ? 'badge-warning' : 'badge-neutral'} capitalize`}>{profile.role}</span>
                  <span className="badge badge-neutral">{profile.department ?? 'No dept'}</span>
                </div>
              </div>
              {(isAdmin || isOwnProfile) && !editing && (
                <button onClick={startEdit} className="btn-secondary btn-sm flex-shrink-0">
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
              )}
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-muted-c">
              <Building2 className="w-3.5 h-3.5" />
              Joined {formatDate(profile.date_of_joining)} · {profile.email}
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-1 bg-surface-800 rounded-2xl p-1">
        {tabs.filter(t => t.show).map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 flex-1 justify-center py-2 px-3 rounded-xl text-sm font-medium transition-all duration-200 ${
              tab === t.id ? 'bg-brand-600 text-white shadow-glow-sm' : 'text-secondary-c hover:text-primary-c'
            }`}
          >
            {t.icon}
            <span className="hidden sm:block">{t.label}</span>
          </button>
        ))}
      </div>

      <div className="card p-6">
        {tab === 'personal' && (
          <div className="space-y-4">
            {editing ? (
              <>
                <div className="grid grid-cols-2 gap-4">
                  {isAdmin && (
                    <>
                      <div className="col-span-2">
                        <label className="label">Full Name</label>
                        <input value={editForm.full_name ?? ''} onChange={e => handleEditChange('full_name', e.target.value)} className="input" />
                      </div>
                      <div>
                        <label className="label">Job Title</label>
                        <input value={editForm.job_title ?? ''} onChange={e => handleEditChange('job_title', e.target.value)} className="input" />
                      </div>
                      <div>
                        <label className="label">Department</label>
                        <input value={editForm.department ?? ''} onChange={e => handleEditChange('department', e.target.value)} className="input" />
                      </div>
                    </>
                  )}
                  <div>
                    <label className="label">Phone</label>
                    <input value={editForm.phone ?? ''} onChange={e => handleEditChange('phone', e.target.value)} className="input" />
                  </div>
                  <div>
                    <label className="label">Date of Birth</label>
                    <input type="date" value={editForm.dob ?? ''} onChange={e => handleEditChange('dob', e.target.value)} className="input" />
                  </div>
                </div>
                <div className="flex gap-2 pt-2">
                  <button onClick={() => setEditing(false)} className="btn-secondary btn-md flex-1">Cancel</button>
                  <button onClick={saveEdit} className="btn-primary btn-md flex-1"><Save className="w-4 h-4" /> Save Changes</button>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Full Name', value: profile.full_name },
                  { label: 'Email', value: profile.email },
                  { label: 'Phone', value: profile.phone || '—' },
                  { label: 'Date of Birth', value: formatDate(profile.dob) },
                  { label: 'Department', value: profile.department || '—' },
                  { label: 'Job Title', value: profile.job_title || '—' },
                  { label: 'Date of Joining', value: formatDate(profile.date_of_joining) },
                  { label: 'Login ID', value: profile.login_id },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <p className="label">{label}</p>
                    <p className="text-sm text-primary-c font-medium">{value}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'private' && (
          <div className="space-y-5">
            {editing ? (
              <>
                <div>
                  <label className="label">Address</label>
                  <textarea value={editForm.address ?? ''} onChange={e => handleEditChange('address', e.target.value)} className="input resize-none" rows={3} />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setEditing(false)} className="btn-secondary btn-md flex-1">Cancel</button>
                  <button onClick={saveEdit} className="btn-primary btn-md flex-1"><Save className="w-4 h-4" /> Save</button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="label">Address</p>
                  <p className="text-sm text-primary-c">{profile.address || '—'}</p>
                </div>
                <div className="divider" />
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-medium text-secondary-c">Documents</h3>
                </div>
                {docs.length === 0 ? (
                  <div className="py-8 text-center border-2 border-dashed border-surface rounded-2xl">
                    <FileText className="w-8 h-8 text-muted-c mx-auto mb-2" />
                    <p className="text-sm text-muted-c">No documents uploaded</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {docs.map(doc => (
                      <div key={doc.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-700/30 border border-surface">
                        <FileText className="w-5 h-5 text-brand-400 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-primary-c truncate">{doc.doc_type}</p>
                          <p className="text-xs text-muted-c">{formatDate(doc.uploaded_at)}</p>
                        </div>
                        <a href={doc.file_url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm p-1">
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'salary' && (
          showSalaryTab
            ? <SalaryBuilder profileId={profile.id} onSaved={load} />
            : <MyPayView profileId={profile.id} />
        )}
      </div>
    </div>
  );
}
