import { Link, useNavigate } from 'react-router-dom';
import { Workflow, LogOut, LayoutDashboard, BookOpen, Activity } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

interface AppShellProps {
  children: React.ReactNode;
  headerRight?: React.ReactNode;
  title?: string;
}

export function AppShell({ children, headerRight, title }: AppShellProps) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const apiBaseUrl = (
    import.meta.env.API_ORIGIN ||
    (import.meta.env.PROD ? '' : 'http://localhost:3000')
  ).replace(/\/$/, '');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="h-14 border-b border-slate-800/80 bg-slate-900/70 backdrop-blur-md px-4 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-white font-semibold tracking-tight hover:opacity-90 transition-opacity"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Workflow className="w-4 h-4 text-white" />
            </div>
            <span className="text-base">Flow Workflow Builder</span>
          </Link>

          {title && (
            <>
              <span className="text-slate-700">/</span>
              <span className="text-sm font-medium text-slate-200 truncate max-w-[260px]">
                {title}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          {headerRight}
          <Link
            to="/"
            className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 px-2.5 py-1.5 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            Dashboard
          </Link>
          <a
            href={`${apiBaseUrl}/api-docs`}
            target="_blank"
            rel="noreferrer"
            className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 px-2.5 py-1.5 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            API Docs
          </a>
          <a
            href={`${apiBaseUrl}/status`}
            target="_blank"
            rel="noreferrer"
            className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 px-2.5 py-1.5 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <Activity className="w-3.5 h-3.5" />
            Status
          </a>
          <div className="h-5 w-px bg-slate-800" />
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 hidden sm:inline">
              {user?.name || user?.email || 'User'}
            </span>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/70 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  );
}
