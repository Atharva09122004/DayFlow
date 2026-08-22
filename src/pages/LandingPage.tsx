import { Link } from 'react-router-dom';
import { ArrowRight, Zap, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

export default function LandingPage() {
  const { session } = useAuth();

  return (
    <div className="min-h-screen bg-black text-white overflow-hidden flex flex-col font-sans relative">
      {/* Starry Background Layers */}
      <div className="absolute inset-0 z-0 opacity-40">
        <div className="stars-small"></div>
        <div className="stars-medium"></div>
        <div className="stars-large"></div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-brand-900/40 to-transparent z-0 blur-3xl pointer-events-none"></div>

      {/* Navigation Bar */}
      <header className="relative z-10 py-6 px-6 sm:px-12 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-brand flex items-center justify-center shadow-glow-sm">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-bold text-lg text-gradient">Dayflow</span>
        </div>
        <nav>
          {session ? (
            <Link to="/dashboard" className="btn-secondary btn-sm bg-surface-800/80 backdrop-blur-md border-surface text-white">
              Go to Dashboard
            </Link>
          ) : (
            <Link to="/signin" className="btn-secondary btn-sm bg-surface-800/80 backdrop-blur-md border-surface text-white">
              Log in
            </Link>
          )}
        </nav>
      </header>

      {/* Hero Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-4 sm:px-6 lg:px-8 mt-[-10vh]">
        
        {/* Pill Badge */}
        <div className="mb-8 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-800/60 border border-surface text-xs font-medium text-secondary-c backdrop-blur-sm animate-fade-in shadow-xl">
          <Sparkles className="w-3.5 h-3.5 text-brand-400" />
          <span>Introducing Dayflow HRMS Template</span>
          <ArrowRight className="w-3.5 h-3.5 ml-1 text-muted-c" />
        </div>

        {/* Main Header */}
        <h1 className="max-w-4xl font-display font-bold text-5xl sm:text-6xl md:text-7xl lg:text-8xl tracking-tight leading-[1.05] mb-6 animate-slide-up" style={{ animationDelay: '100ms', animationFillMode: 'both' }}>
          <span className="text-white">Dayflow is the new way</span>
          <br className="hidden sm:block" />
          <span className="text-secondary-c"> to manage HR.</span>
        </h1>

        {/* Subtitle */}
        <p className="max-w-2xl text-base sm:text-lg text-muted-c mb-10 animate-slide-up" style={{ animationDelay: '200ms', animationFillMode: 'both' }}>
          Beautifully designed, robust modules and templates built with<br className="hidden sm:block" />
          Tailwind CSS, React, and Supabase.
        </p>

        {/* CTA Button */}
        <div className="animate-slide-up" style={{ animationDelay: '300ms', animationFillMode: 'both' }}>
          {session ? (
            <Link to="/dashboard" className="inline-flex items-center gap-2 bg-white text-black font-semibold rounded-full px-6 py-3 text-sm hover:bg-neutral-200 transition-colors shadow-[0_0_40px_rgba(255,255,255,0.2)] hover:scale-105 active:scale-95 duration-200">
              Go to Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <Link to="/signup" className="inline-flex items-center gap-2 bg-white text-black font-semibold rounded-full px-6 py-3 text-sm hover:bg-neutral-200 transition-colors shadow-[0_0_40px_rgba(255,255,255,0.2)] hover:scale-105 active:scale-95 duration-200">
              Get Started for free <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
