import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

const pageMeta = {
  '/': { title: 'Executive Overview', crumb: 'Dashboard · Overview' },
  '/explorer': { title: 'Complaint Explorer', crumb: 'Data · Complaint Explorer' },
  '/repeat': { title: 'Repeat Complaint Intelligence', crumb: 'Intelligence · Repeat Complaints' },
  '/root-cause': { title: 'Root-Cause Analysis', crumb: 'Intelligence · Root-Cause Analysis' },
  '/hotspots': { title: 'Hotspots & Emerging Trends', crumb: 'Analytics · Hotspots & Trends' },
  '/actions': { title: 'Preventive Action Management', crumb: 'Action · Preventive Actions' },
  '/import': { title: 'Data Import', crumb: 'Admin · Data Import' },
};

export default function Layout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const meta = pageMeta[location.pathname] || { title: 'Grievance Intelligence', crumb: '' };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar
          onMenuClick={() => setMobileOpen(true)}
          pageTitle={meta.title}
          breadcrumb={meta.crumb}
        />
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 lg:p-6 max-w-[1600px] mx-auto w-full animate-fade-in">{children}</div>
        </main>
      </div>
    </div>
  );
}
