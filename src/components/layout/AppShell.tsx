import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Outlet } from 'react-router-dom';
import {
  LayoutDashboard, Users, Clock, Calendar, DollarSign,
  BarChart3, Bell, ChevronDown, Menu, X, LogOut, User, Zap
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { cn, relativeTime } from '@/lib/utils';
import { isDemo } from '@/lib/supabase';
import mockDb, { subscribe } from '@/lib/mockData';
import { ToastContainer } from '@/components/ui/Toast';

const navLinks = [
  { to: '/',           icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/attendance', icon: Clock,           label: 'Attendance' },
  { to: '/time-off',   icon: Calendar,        label: 'Time Off' },
  { to: '/payroll',    icon: DollarSign,      label: 'Payroll' },
];

const adminLinks = [
  { to: '/employees',  icon: Users,    label: 'Employees' },
  { to: '/analytics',  icon: BarChart3, label: 'Analytics' },
];

function NotificationBell({ profileId }: { profileId: string }) {
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState(isDemo ? mockDb.getNotifications(profileId) : []);
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isDemo) return;
    return subscribe(() => setNotifs(mockDb.getNotifications(profileId)));
  }, [profileId]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const unread = notifs.filter(n => !n.is_read).length;

  return (
    <div ref={dropRef} className="relative">
      <button
        id="notification-bell"
        onClick={() => setOpen(o => !o)}
        className="relative btn-ghost btn-sm p-2 rounded-xl"
        aria-label={`Notifications — ${unread} unread`}
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-brand-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-10 w-80 glass rounded-2xl border border-surface shadow-card z-50 animate-slide-up overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-surface">
            <span className="text-sm font-semibold text-primary-c">Notifications</span>
            {unread > 0 && (
              <button
                onClick={() => { mockDb.markAllNotificationsRead(profileId); setNotifs(mockDb.getNotifications(profileId)); }}
                className="text-xs text-brand-400 hover:text-brand-300 transition-colors"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-surface-700/30">
            {notifs.length === 0 ? (
              <p className="text-center py-8 text-sm text-muted-c">No notifications</p>
            ) : notifs.map(n => (
              <button
                key={n.id}
                className={cn(
                  'w-full text-left px-4 py-3 hover:bg-surface-700/20 transition-colors',
                  !n.is_read && 'bg-brand-500/5'
                )}
                onClick={() => { mockDb.markNotificationRead(n.id); setNotifs(mockDb.getNotifications(profileId)); }}
              >
                <div className="flex gap-2 items-start">
                  {!n.is_read && <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 flex-shrink-0" />}
                  <div className={cn('flex-1', n.is_read && 'pl-3.5')}>
                    <p className="text-xs text-primary-c leading-snug">{n.message}</p>
                    <p className="text-[11px] text-muted-c mt-1">{relativeTime(n.created_at)}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { session, signOut, demoSwitchUser } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  if (!session) return null;

  return (
    <div ref={dropRef} className="relative">
      <button
        id="user-menu-btn"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 btn-secondary btn-sm pr-3"
      >
        <img
          src={session.profile.avatar_url ?? `https://api.dicebear.com/8.x/initials/svg?seed=${encodeURIComponent(session.profile.full_name)}`}
          alt={session.profile.full_name}
          className="w-7 h-7 rounded-full object-cover"
        />
        <span className="text-sm font-medium hidden sm:block max-w-[120px] truncate">{session.profile.full_name.split(' ')[0]}</span>
        <ChevronDown className="w-3.5 h-3.5 text-muted-c" />
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-56 glass rounded-2xl border border-surface shadow-card z-50 animate-slide-up overflow-hidden">
          <div className="px-4 py-3 border-b border-surface">
            <p className="text-sm font-medium text-primary-c">{session.profile.full_name}</p>
            <p className="text-xs text-muted-c">{session.profile.login_id} · {session.profile.role}</p>
          </div>
          <div className="p-1.5">
            <button
              onClick={() => { navigate('/profile'); setOpen(false); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-xl hover:bg-surface-600/40 transition-colors text-secondary-c"
            >
              <User className="w-4 h-4" /> My Profile
            </button>
            {isDemo && (
              <>
                <div className="divider my-1" />
                <p className="px-3 py-1 text-[11px] text-muted-c uppercase tracking-wider">Demo: Switch User</p>
                {session.profile.role === 'admin' ? (
                  <button onClick={() => { demoSwitchUser('AR0002'); setOpen(false); navigate('/'); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-xl hover:bg-surface-600/40 transition-colors text-amber-400">
                    <Zap className="w-4 h-4" /> View as Employee
                  </button>
                ) : (
                  <button onClick={() => { demoSwitchUser('AR0001'); setOpen(false); navigate('/'); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-xl hover:bg-surface-600/40 transition-colors text-brand-400">
                    <Zap className="w-4 h-4" /> View as Admin
                  </button>
                )}
              </>
            )}
            <div className="divider my-1" />
            <button
              onClick={() => { signOut(); navigate('/signin'); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-xl hover:bg-red-500/10 transition-colors text-red-400"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AppShell() {
  const { session } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!session) return null;

  const isAdmin = session.profile.role === 'admin';
  const allLinks = [...navLinks, ...(isAdmin ? adminLinks : [])];

  function NavLink({ to, icon: Icon, label }: { to: string; icon: typeof LayoutDashboard; label: string }) {
    const active = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
    return (
      <Link
        to={to}
        className={cn('nav-link', active && 'active')}
        onClick={() => setMobileOpen(false)}
      >
        <Icon className="w-4 h-4" />
        {label}
      </Link>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-dark flex flex-col">
      {/* Top Navbar */}
      <header className="glass border-b border-surface sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 flex-shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-brand flex items-center justify-center shadow-glow-sm">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-lg text-gradient hidden sm:block">Dayflow</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1 flex-1 ml-4">
            {allLinks.map(link => (
              <NavLink key={link.to} {...link} />
            ))}
          </nav>

          {/* Right Controls */}
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell profileId={session.profile.id} />
            <UserMenu />
            {/* Mobile burger */}
            <button
              className="md:hidden btn-ghost btn-sm p-2 rounded-xl"
              onClick={() => setMobileOpen(o => !o)}
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-surface px-4 pb-4 pt-2 flex flex-col gap-1 animate-slide-up">
            {allLinks.map(link => (
              <NavLink key={link.to} {...link} />
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-6">
        <Outlet />
      </main>

      {/* Demo banner */}
      {isDemo && (
        <div className="fixed bottom-0 left-0 right-0 z-30 flex justify-center pb-2 pointer-events-none">
          <div className="glass border border-brand-500/20 rounded-full px-4 py-1.5 text-xs text-brand-400 shadow-glow-sm">
            🎯 Demo Mode — No Supabase connected. All data is local.
          </div>
        </div>
      )}

      <ToastContainer />
    </div>
  );
}
