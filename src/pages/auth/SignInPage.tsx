import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Zap, ArrowRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { showToast } from '@/components/ui/Toast';
import { isDemo } from '@/lib/supabase';
import { ToastContainer } from '@/components/ui/Toast';

export default function SignInPage() {
  const { signIn } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!loginId.trim() || !password) { setError('Please enter your login ID and password.'); return; }
    setLoading(true);
    const result = await signIn(loginId.trim(), password);
    setLoading(false);
    if (result.error) { setError(result.error); }
  }, [loginId, password, signIn]);

  const quickLogin = async (id: string) => {
    setLoginId(id);
    setPassword('demo1234');
    setLoading(true);
    const result = await signIn(id, 'demo1234');
    setLoading(false);
    if (result.error) showToast(result.error, 'error');
  };

  return (
    <div className="min-h-screen bg-gradient-dark flex items-center justify-center p-4">
      {/* Decorative blobs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-brand-600/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-brand shadow-glow mx-auto flex items-center justify-center mb-4">
            <Zap className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-display font-bold text-gradient">Dayflow HRMS</h1>
          <p className="text-sm text-muted-c mt-1">Welcome back</p>
        </div>

        {/* Card */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-primary-c mb-5">Sign In</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-id" className="label">Login ID or Email</label>
              <input
                id="login-id"
                type="text"
                value={loginId}
                onChange={e => setLoginId(e.target.value)}
                placeholder="AR0001 or you@company.com"
                className="input"
                autoComplete="username"
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="password" className="label">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input pr-10"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-c hover:text-primary-c transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button
              id="signin-btn"
              type="submit"
              disabled={loading}
              className="btn-primary btn-md w-full"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>Sign In <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>

          {/* Quick demo logins */}
          {isDemo && (
            <div className="mt-5 pt-5 border-t border-surface space-y-2">
              <p className="text-xs text-muted-c text-center mb-3">Quick Demo Login</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  id="demo-admin-btn"
                  onClick={() => quickLogin('AR0001')}
                  className="btn-secondary btn-sm text-xs"
                  disabled={loading}
                >
                  👑 Admin (AR0001)
                </button>
                <button
                  id="demo-employee-btn"
                  onClick={() => quickLogin('AR0002')}
                  className="btn-secondary btn-sm text-xs"
                  disabled={loading}
                >
                  👤 Employee (AR0002)
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-sm text-muted-c mt-4">
          Setting up a new company?{' '}
          <Link to="/signup" className="text-brand-400 hover:text-brand-300 font-medium transition-colors">
            Sign up
          </Link>
        </p>
        <p className="text-center text-xs text-muted-c mt-2">
          Employee accounts are created by your company admin.
        </p>
      </div>

      <ToastContainer />
    </div>
  );
}
