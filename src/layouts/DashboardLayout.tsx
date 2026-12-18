import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Apple,
  Baby,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChefHat,
  ClipboardCheck,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const WORKER_NAV: NavItem[] = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/children', label: 'Children', icon: Baby },
  { to: '/app/growth', label: 'Growth Monitoring', icon: Activity },
  { to: '/app/nutrition-analysis', label: 'Nutrition Analysis', icon: ClipboardCheck },
  { to: '/app/meal-planner', label: 'AI Meal Planner', icon: Sparkles },
  { to: '/app/foods', label: 'Food Database', icon: Apple },
  { to: '/app/recipes', label: 'Recipes', icon: ChefHat },
  { to: '/app/distribution', label: 'Meal Distribution', icon: Utensils },
  { to: '/app/reports', label: 'Reports', icon: BarChart3 },
  { to: '/app/notifications', label: 'Notifications', icon: Bell },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

const PARENT_NAV: NavItem[] = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/children', label: 'My Children', icon: Baby },
  { to: '/app/growth', label: 'Child Growth', icon: Activity },
  { to: '/app/meal-planner', label: 'Meal Plans', icon: Sparkles },
  { to: '/app/healthy-food-guide', label: 'Healthy Food Guide', icon: ChefHat },
  { to: '/app/nutrition-education', label: 'Nutrition Education', icon: BookOpen },
  { to: '/app/notifications', label: 'Notifications', icon: Bell },
  { to: '/app/settings', label: 'Profile', icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/app/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
  { to: '/app/admin/centres', label: 'Anganwadi Centres', icon: Building2 },
  { to: '/app/admin/workers', label: 'Workers', icon: UserCheck },
  { to: '/app/admin/parents', label: 'Parents', icon: Users },
  { to: '/app/children', label: 'Children', icon: Baby },
  { to: '/app/foods', label: 'Food Database', icon: Apple },
  { to: '/app/admin/datasets', label: 'Dataset Management', icon: Database },
  { to: '/app/reports', label: 'Reports and Analytics', icon: BarChart3 },
  { to: '/app/admin/roles', label: 'User Roles', icon: ShieldCheck },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return null;

  const navItems =
    user.role === 'admin' ? ADMIN_NAV : user.role === 'parent' ? PARENT_NAV : WORKER_NAV;

  const activeItem = navItems.find(
    (item) => location.pathname === item.to || location.pathname.startsWith(item.to + '/')
  );

  const roleLabel =
    user.role === 'admin' ? 'Administrator' : user.role === 'worker' ? 'Anganwadi Worker' : 'Parent / Guardian';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E8F0]">
        <Link to="/" className="focus-visible:outline-2 focus-visible:outline-[#0284C7] rounded-lg">
          <BrandLogo compact />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#64748B] hover:bg-[#F0F9FF]"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F0F9FF]">
        <p className="text-xs text-[#64748B] truncate">{roleLabel}</p>
        <p className="text-sm font-semibold text-[#0F172A] truncate">{user.full_name}</p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5" aria-label="Dashboard sidebar">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.to ||
            (item.to !== '/app/dashboard' && location.pathname.startsWith(item.to + '/'));
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#E0F2FE] text-[#0284C7]'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F0F9FF]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0284C7]' : 'text-[#64748B]'}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E2E8F0]">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F0F9FF] text-[#0F172A]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div className="flex-1 bg-slate-900/35" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#0F172A] hover:bg-[#F0F9FF]"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] hidden sm:inline">Smart Anganwadi</span>
              <span className="text-[#64748B] hidden sm:inline">/</span>
              <span className="font-semibold text-[#0F172A] truncate">
                {activeItem?.label || 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/app/notifications"
              className="p-2 rounded-lg text-[#64748B] hover:text-[#0284C7] hover:bg-[#F0F9FF] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
            </Link>
            <Link
              to="/"
              className="px-3 py-1.5 text-xs font-medium text-[#0284C7] border border-[#E0F2FE] bg-[#F0F9FF] rounded-lg hover:bg-[#E0F2FE] transition-colors whitespace-nowrap"
            >
              Public Site
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
