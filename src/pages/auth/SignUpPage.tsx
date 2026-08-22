import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Zap, Building2, Upload, Check } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { companyPrefix } from '@/lib/utils';
import { ToastContainer } from '@/components/ui/Toast';

export default function SignUpPage() {
  const { signUp } = useAuth();

  const [companyName, setCompanyName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const prefix = companyName.trim() ? companyPrefix(companyName) : 'XX';
  const loginId = prefix + '0001';

  function validate() {
    const e: Record<string, string> = {};
    if (!companyName.trim()) e.companyName = 'Company name is required';
    if (!adminName.trim()) e.adminName = 'Your name is required';
    if (!email.includes('@')) e.email = 'Valid email required';
    if (password.length < 8) e.password = 'Minimum 8 characters';
    if (password !== confirm) e.confirm = 'Passwords do not match';
    return e;
  }

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setLogoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const e2 = validate();
    if (Object.keys(e2).length) { setErrors(e2); return; }
    setErrors({});
    setLoading(true);
    const result = await signUp({
      companyName: companyName.trim(),
      prefix,
      adminName: adminName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
      logoUrl: logoPreview ?? undefined,
    });
    setLoading(false);
    if (result.error) { setErrors({ general: result.error }); }
    else { setSuccess(true); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyName, adminName, email, phone, password, confirm, prefix, logoPreview]);

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-dark flex items-center justify-center p-4">
        <div className="card p-8 text-center max-w-sm w-full">
          <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
            <Check className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="text-xl font-semibold text-primary-c mb-2">Company Created!</h2>
          <p className="text-sm text-secondary-c mb-1">Your admin login ID is:</p>
          <code className="block text-2xl font-display font-bold text-gradient mb-4">{loginId}</code>
          <p className="text-xs text-muted-c mb-6">You're signed in automatically. Add employees from the Employees module.</p>
          <Link to="/" className="btn-primary btn-md w-full">Go to Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-dark flex items-center justify-center p-4">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-brand-600/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-brand shadow-glow mx-auto flex items-center justify-center mb-3">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-display font-bold text-gradient">Dayflow HRMS</h1>
          <p className="text-sm text-muted-c mt-1">Create your company account</p>
        </div>

        <div className="card p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Company Info */}
            <div className="pb-4 border-b border-surface">
              <div className="flex items-center gap-2 mb-4">
                <Building2 className="w-4 h-4 text-brand-400" />
                <span className="text-sm font-medium text-secondary-c">Company Information</span>
              </div>

              <div className="flex gap-4 items-start">
                {/* Logo upload */}
                <label className="flex-shrink-0 cursor-pointer group" htmlFor="logo-upload">
                  <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-surface-400 group-hover:border-brand-500 transition-colors flex items-center justify-center overflow-hidden bg-surface-700/30">
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      <Upload className="w-5 h-5 text-muted-c group-hover:text-brand-400 transition-colors" />
                    )}
                  </div>
                  <input id="logo-upload" type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
                </label>

                <div className="flex-1 space-y-3">
                  <div>
                    <label htmlFor="company-name" className="label">Company Name</label>
                    <input
                      id="company-name"
                      type="text"
                      value={companyName}
                      onChange={e => setCompanyName(e.target.value)}
                      placeholder="Acme Robotics"
                      className="input"
                    />
                    {errors.companyName && <p className="text-xs text-red-400 mt-1">{errors.companyName}</p>}
                  </div>

                  <div className="flex gap-3">
                    <div>
                      <label className="label">Prefix</label>
                      <div className="input text-center font-mono font-bold text-brand-400 tracking-widest w-16">
                        {prefix}
                      </div>
                    </div>
                    <div className="flex-1">
                      <label className="label">Your Login ID</label>
                      <div className="input font-mono text-emerald-400 font-medium">{loginId}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Admin Info */}
            <div>
              <p className="text-sm font-medium text-secondary-c mb-3">Admin Account</p>
              <div className="space-y-3">
                <div>
                  <label htmlFor="admin-name" className="label">Full Name</label>
                  <input id="admin-name" type="text" value={adminName} onChange={e => setAdminName(e.target.value)} placeholder="Alex Rivera" className="input" />
                  {errors.adminName && <p className="text-xs text-red-400 mt-1">{errors.adminName}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="signup-email" className="label">Email</label>
                    <input id="signup-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" className="input" />
                    {errors.email && <p className="text-xs text-red-400 mt-1">{errors.email}</p>}
                  </div>
                  <div>
                    <label htmlFor="signup-phone" className="label">Phone</label>
                    <input id="signup-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" className="input" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="signup-password" className="label">Password</label>
                    <div className="relative">
                      <input
                        id="signup-password"
                        type={showPass ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Min 8 chars"
                        className="input pr-10"
                      />
                      <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-c hover:text-primary-c">
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.password && <p className="text-xs text-red-400 mt-1">{errors.password}</p>}
                  </div>
                  <div>
                    <label htmlFor="signup-confirm" className="label">Confirm</label>
                    <input id="signup-confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Repeat password" className="input" />
                    {errors.confirm && <p className="text-xs text-red-400 mt-1">{errors.confirm}</p>}
                  </div>
                </div>
              </div>
            </div>

            {errors.general && (
              <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
                {errors.general}
              </div>
            )}

            <button id="signup-btn" type="submit" disabled={loading} className="btn-primary btn-md w-full">
              {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Create Company & Sign Up'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-muted-c mt-4">
          Already have an account?{' '}
          <Link to="/signin" className="text-brand-400 hover:text-brand-300 font-medium transition-colors">Sign in</Link>
        </p>
        <p className="text-center text-xs text-muted-c mt-2">
          Employee? Your admin will provide your login credentials.
        </p>
      </div>

      <ToastContainer />
    </div>
  );
}
