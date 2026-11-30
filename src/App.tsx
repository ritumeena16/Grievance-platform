import { Routes, Route } from 'react-router-dom';
import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import ComplaintExplorer from '@/pages/ComplaintExplorer';
import RepeatComplaints from '@/pages/RepeatComplaints';
import RootCauseAnalysis from '@/pages/RootCauseAnalysis';
import Hotspots from '@/pages/Hotspots';
import PreventiveActions from '@/pages/PreventiveActions';
import DataImport from '@/pages/DataImport';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/explorer" element={<ComplaintExplorer />} />
        <Route path="/repeat" element={<RepeatComplaints />} />
        <Route path="/root-cause" element={<RootCauseAnalysis />} />
        <Route path="/hotspots" element={<Hotspots />} />
        <Route path="/actions" element={<PreventiveActions />} />
        <Route path="/import" element={<DataImport />} />
      </Routes>
    </Layout>
  );
}
