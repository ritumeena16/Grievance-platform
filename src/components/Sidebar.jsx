import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Search,
  Repeat,
  GitBranch,
  MapPin,
  ShieldCheck,
  Upload,
  ChevronLeft,
  Activity,
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/explorer', label: 'Complaint Explorer', icon: Search },
  { to: '/repeat', label: 'Repeat Complaints', icon: Repeat },
  { to: '/root-cause', label: 'Root-Cause Analysis', icon: GitBranch },
  { to: '/hotspots', label: 'Hotspots & Trends', icon: MapPin },
  { to: '/actions', label: 'Preventive Actions', icon: ShieldCheck },
  { to: '/import', label: 'Data Import', icon: Upload },
];

export default function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }) {
  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-navy-950/40 z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 bg-navy-900 text-navy-100 flex flex-col transition-all duration-200 ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        } ${mobileOpen ? 'w-64 translate-x-0' : '-translate-x-full lg:translate-x-0'} w-64`}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 h-16 border-b border-navy-800 shrink-0">
          <div className="w-9 h-9 rounded-lg bg-teal-500 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-white font-semibold text-sm leading-tight">Grievance Intelligence</div>
              <div className="text-navy-400 text-xs">Root-Cause Analytics</div>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-500/15 text-teal-300 border-l-2 border-teal-400'
                      : 'text-navy-300 hover:bg-navy-800 hover:text-white'
                  } ${collapsed ? 'lg:justify-center lg:px-0' : ''}`
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Collapse toggle - desktop only */}
        <button
          onClick={onToggle}
          className="hidden lg:flex items-center gap-2 px-4 py-3 text-navy-400 hover:text-white border-t border-navy-800 text-xs"
        >
          <ChevronLeft className={`w-4 h-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
          {!collapsed && <span>Collapse</span>}
        </button>
      </aside>
    </>
  );
}
