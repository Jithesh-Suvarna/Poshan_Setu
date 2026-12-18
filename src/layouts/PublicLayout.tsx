import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/nutrition-knowledge', label: 'Nutrition' },
  { to: '/recipes', label: 'Recipes' },
  { to: '/parent-awareness', label: 'Awareness' },
  { to: '/contact', label: 'Contact' },
];

export function PublicLayout() {
  const { isAuthenticated } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F172A]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0284C7] rounded-lg">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#64748B]" aria-label="Main navigation">
            {NAV_LINKS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    active
                      ? 'text-[#0284C7] border-[#0284C7]'
                      : 'border-transparent hover:text-[#0F172A] hover:border-[#38BDF8]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={isAuthenticated ? '/app/dashboard' : '/login'}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Sign In'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-[#0F172A] hover:bg-[#F0F9FF]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-[#E2E8F0] bg-white px-4 py-3 space-y-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#0F172A] hover:bg-[#F0F9FF]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#E2E8F0] bg-[#F0F9FF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <BrandLogo />
            <p className="text-sm text-[#64748B] max-w-md leading-relaxed">
              Local child growth tracking, WHO anthropometric screening support, and Indian meal planning platform for
              Anganwadi centres, workers, and parents (ages 6 months to 6 years).
            </p>
            <p className="text-xs text-[#64748B]">
              Academic & local prototype. Runs offline with local SQLite persistence. Not a certified clinical diagnostic device.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[#0F172A] mb-3">Public Resources</h4>
            <ul className="space-y-2 text-sm text-[#64748B]">
              <li><Link to="/" className="hover:text-[#0284C7]">Home</Link></li>
              <li><Link to="/about" className="hover:text-[#0284C7]">About Us</Link></li>
              <li><Link to="/nutrition-knowledge" className="hover:text-[#0284C7]">Nutrition Knowledge</Link></li>
              <li><Link to="/recipes" className="hover:text-[#0284C7]">Healthy Indian Recipes</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[#0F172A] mb-3">Family & Access</h4>
            <ul className="space-y-2 text-sm text-[#64748B]">
              <li><Link to="/parent-awareness" className="hover:text-[#0284C7]">Parent Awareness</Link></li>
              <li><Link to="/contact" className="hover:text-[#0284C7]">Contact & Feedback</Link></li>
              <li><Link to="/login" className="hover:text-[#0284C7]">Portal Sign In</Link></li>
              <li><Link to="/register" className="hover:text-[#0284C7]">Parent Registration</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#E2E8F0] py-4 px-4 sm:px-6 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>Smart Anganwadi Nutrition System · Local SQLite Edition</span>
          <span>Reference Standards: WHO Child Growth Standards & ICMR-NIN Guidance</span>
        </div>
      </footer>
    </div>
  );
}
