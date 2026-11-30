import { useState, useRef, useEffect } from 'react';
import { Search, Bell, Calendar, Building2, ChevronDown, User } from 'lucide-react';
import { NOTIFICATIONS, DEPARTMENTS } from '@/data/mockData';

export default function Navbar({ onMenuClick, pageTitle, breadcrumb }) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dateRange, setDateRange] = useState('Last 30 days');
  const [dept, setDept] = useState('All Departments');
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    function handleClick(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const notifColors = {
    critical: 'bg-red-500',
    warning: 'bg-amber-500',
    success: 'bg-teal-500',
    info: 'bg-navy-500',
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-nav">
      <div className="flex items-center gap-3 px-4 lg:px-6 h-16">
        {/* Mobile menu */}
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-gray-100"
          aria-label="Open menu"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        {/* Title + breadcrumb */}
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-semibold text-navy-900 truncate">{pageTitle}</h1>
          {breadcrumb && (
            <div className="text-xs text-gray-500 truncate">{breadcrumb}</div>
          )}
        </div>

        {/* Search - hidden on small */}
        <div className="hidden md:flex relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            placeholder="Search complaints, clusters..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg outline-none focus:bg-white focus:border-navy-400 focus:ring-2 focus:ring-navy-100"
          />
        </div>

        {/* Date range */}
        <div className="hidden sm:flex relative">
          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="select pl-9 text-sm py-2"
          >
            <option>Last 7 days</option>
            <option>Last 30 days</option>
            <option>Last 90 days</option>
            <option>This year</option>
          </select>
        </div>

        {/* Department filter */}
        <div className="hidden xl:flex relative">
          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <select
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            className="select pl-9 text-sm py-2"
          >
            <option>All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className="relative p-2 rounded-lg hover:bg-gray-100 text-gray-600"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
          </button>
          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-gray-200 shadow-card-hover z-50 animate-scale-in origin-top-right">
              <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm text-navy-900">
                Notifications
              </div>
              <div className="max-h-80 overflow-y-auto">
                {NOTIFICATIONS.map((n) => (
                  <div key={n.id} className="px-4 py-3 border-b border-gray-50 hover:bg-gray-50 flex gap-3">
                    <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${notifColors[n.type]}`} />
                    <div className="min-w-0">
                      <p className="text-sm text-navy-800 leading-snug">{n.text}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{n.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Profile */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-gray-100"
          >
            <div className="w-8 h-8 rounded-full bg-navy-800 flex items-center justify-center text-white">
              <User className="w-4 h-4" />
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-sm font-medium text-navy-900 leading-tight">Aditya Mehta</div>
              <div className="text-xs text-gray-500">Administrative Officer</div>
            </div>
            <ChevronDown className="hidden sm:block w-4 h-4 text-gray-400" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-gray-200 shadow-card-hover z-50 animate-scale-in origin-top-right py-1">
              <div className="px-4 py-2 border-b border-gray-100">
                <div className="text-sm font-medium text-navy-900">Aditya Mehta</div>
                <div className="text-xs text-gray-500">Administrative Officer · Municipal Corp</div>
              </div>
              <button className="w-full text-left px-4 py-2 text-sm text-navy-700 hover:bg-gray-50">Profile Settings</button>
              <button className="w-full text-left px-4 py-2 text-sm text-navy-700 hover:bg-gray-50">Notification Preferences</button>
              <button className="w-full text-left px-4 py-2 text-sm text-navy-700 hover:bg-gray-50">Export Reports</button>
              <div className="border-t border-gray-100" />
              <button className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50">Sign Out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
