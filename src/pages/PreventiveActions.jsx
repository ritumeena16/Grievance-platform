import { useState, useMemo } from 'react';
import {
  ShieldCheck, Check, X, UserPlus, MessageSquarePlus, Calendar, Building2,
  Flag, History, FileText, Send,
} from 'lucide-react';
import FilterBar from '@/components/FilterBar';
import Modal from '@/components/Modal';
import { StatusBadge, PriorityBadge } from '@/components/Badges';
import { ACTIONS, DEPARTMENTS } from '@/data/mockData';
import { usePersistentState } from '@/utils/usePersistentState';

const ACTION_STATUSES = ['Pending Review', 'Approved', 'In Progress', 'Completed', 'Rejected'];

const statusCounts = (actions) => {
  const counts = { 'Pending Review': 0, Approved: 0, 'In Progress': 0, Completed: 0, Rejected: 0 };
  actions.forEach((a) => { counts[a.status] = (counts[a.status] || 0) + 1; });
  return counts;
};

export default function PreventiveActions() {
  const [actions, setActions] = usePersistentState('preventive_actions', ACTIONS);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [toast, setToast] = useState(null);

  const filtered = useMemo(() => {
    return actions.filter((a) => {
      if (search) {
        const q = search.toLowerCase();
        if (!a.action.toLowerCase().includes(q) && !a.id.toLowerCase().includes(q) && !a.cluster?.id?.toLowerCase().includes(q)) return false;
      }
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && a.priority !== priorityFilter) return false;
      if (deptFilter !== 'all' && a.dept !== deptFilter) return false;
      return true;
    });
  }, [actions, search, statusFilter, priorityFilter, deptFilter]);

  const selected = actions.find((a) => a.id === selectedId);
  const counts = statusCounts(actions);

  const filters = [
    { key: 'status', label: 'Status', value: statusFilter, onChange: setStatusFilter, options: [{ value: 'all', label: 'All Statuses' }, ...ACTION_STATUSES.map((s) => ({ value: s, label: s }))] },
    { key: 'priority', label: 'Priority', value: priorityFilter, onChange: setPriorityFilter, options: [{ value: 'all', label: 'All Priorities' }, { value: 'Critical', label: 'Critical' }, { value: 'High', label: 'High' }, { value: 'Medium', label: 'Medium' }, { value: 'Low', label: 'Low' }] },
    { key: 'dept', label: 'Department', value: deptFilter, onChange: setDeptFilter, options: [{ value: 'all', label: 'All Departments' }, ...DEPARTMENTS.map((d) => ({ value: d.name, label: d.name }))] },
  ];

  function showToast(text) {
    setToast({ text, id: Date.now() });
    setTimeout(() => setToast(null), 3000);
  }

  function updateAction(id, updates, historyEntry) {
    setActions((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, ...updates, history: historyEntry ? [...(a.history || []), historyEntry] : a.history }
          : a
      )
    );
  }

  function changeStatus(id, status) {
    updateAction(id, { status }, { date: new Date().toISOString().slice(0, 10), action: `Status changed to "${status}"`, by: 'Aditya Mehta' });
    showToast(`Action ${id} marked as ${status}`);
  }

  function approve(id) { changeStatus(id, 'Approved'); }
  function reject(id) { changeStatus(id, 'Rejected'); }

  function assignOfficer(id, officer) {
    updateAction(id, { officer }, { date: new Date().toISOString().slice(0, 10), action: `Assigned to ${officer}`, by: 'Aditya Mehta' });
    showToast(`Officer assigned to ${id}`);
  }

  function addNote(id, note) {
    setActions((prev) => prev.map((a) => (a.id === id ? { ...a, notes: [...(a.notes || []), { text: note, date: new Date().toISOString().slice(0, 10), by: 'Aditya Mehta' }] } : a)));
    showToast('Note added');
  }

  return (
    <div className="space-y-4">
      {/* Status summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {ACTION_STATUSES.map((s) => (
          <div key={s} className="card p-4">
            <p className="text-xs text-gray-500">{s}</p>
            <p className="text-xl font-bold text-navy-900 mt-1">{counts[s] || 0}</p>
          </div>
        ))}
      </div>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        filters={filters}
        onReset={() => { setSearch(''); setStatusFilter('all'); setPriorityFilter('all'); setDeptFilter('all'); }}
      />

      {/* Action table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 font-semibold text-navy-700 whitespace-nowrap">Action ID</th>
                <th className="text-left px-4 py-3 font-semibold text-navy-700 min-w-[200px]">Recommended Measure</th>
                <th className="text-left px-4 py-3 font-semibold text-navy-700 whitespace-nowrap">Cluster</th>
                <th className="text-left px-4 py-3 font-semibold text-navy-700 whitespace-nowrap">Department</th>
                <th className="text-left px-4 py-3 font-semibold text-navy-700 whitespace-nowrap">Officer</th>
                <th className="text-left px-4 py-3 font-semibold text-navy-700 whitespace-nowrap">Priority</th>
                <th className="text-left px-4 py-3 font-semibold text-navy-700 whitespace-nowrap">Due Date</th>
                <th className="text-left px-4 py-3 font-semibold text-navy-700 whitespace-nowrap">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-gray-400">No actions match your filters.</td></tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-navy-700 whitespace-nowrap">{a.id}</td>
                    <td className="px-4 py-3"><p className="text-navy-800 line-clamp-1 max-w-xs">{a.action}</p></td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-600 whitespace-nowrap">{a.cluster?.id}</td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{a.dept}</td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{a.officer}</td>
                    <td className="px-4 py-3"><PriorityBadge priority={a.priority} /></td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap tabular-nums">{a.dueDate}</td>
                    <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                    <td className="px-4 py-3">
                      <button onClick={() => setSelectedId(a.id)} className="text-xs font-medium text-navy-700 hover:text-teal-600">Details</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail modal */}
      <ActionDetail
        action={selected}
        onClose={() => setSelectedId(null)}
        onApprove={approve}
        onReject={reject}
        onStatusChange={changeStatus}
        onAssign={assignOfficer}
        onAddNote={addNote}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-slide-in">
          <div className="bg-navy-900 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 text-sm">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            {toast.text}
          </div>
        </div>
      )}
    </div>
  );
}

function ActionDetail({ action, onClose, onApprove, onReject, onStatusChange, onAssign, onAddNote }) {
  const [noteText, setNoteText] = useState('');
  const [officer, setOfficer] = useState('');

  if (!action) return null;
  const isPending = action.status === 'Pending Review';

  const officers = ['Rajesh Sharma', 'Anita Verma', 'Sunil Gupta', 'Priya Singh', 'Mohan Khan'];

  return (
    <Modal open={!!action} onClose={onClose} title={`Action ${action.id}`} subtitle={action.cluster ? `Cluster ${action.cluster.id} · ${action.cluster.location}` : ''} size="lg">
      <div className="space-y-5">
        {/* Meta */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Meta icon={Building2} label="Department" value={action.dept} />
          <Meta icon={UserPlus} label="Officer" value={action.officer} />
          <Meta icon={Flag} label="Priority" value={<PriorityBadge priority={action.priority} />} />
          <Meta icon={Calendar} label="Due Date" value={action.dueDate} />
        </div>

        <div><StatusBadge status={action.status} /></div>

        {/* Problem summary */}
        <Section title="Problem Summary" icon={FileText}>
          <p className="text-sm text-navy-800 leading-relaxed bg-gray-50 p-4 rounded-lg">{action.cluster?.sampleDescription}</p>
        </Section>

        {/* Evidence */}
        <Section title="Evidence">
          <ul className="space-y-1.5 text-sm text-navy-700">
            {action.cluster && (
              <>
                <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-teal-500 mt-2 shrink-0" />{action.cluster.count} similar complaints from {action.cluster.location}</li>
                <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-teal-500 mt-2 shrink-0" />Complaints recur after resolution — temporary fixes indicated</li>
                <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-teal-500 mt-2 shrink-0" />Frequency: {action.cluster.frequencyPerMonth} per month</li>
              </>
            )}
          </ul>
        </Section>

        {/* Root cause */}
        <Section title="Root-Cause Hypothesis">
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-100">
            <p className="text-sm text-navy-800">{action.reason}</p>
          </div>
        </Section>

        {/* Proposed action */}
        <Section title="Proposed Preventive Action">
          <p className="text-sm text-navy-800 leading-relaxed bg-teal-50 border border-teal-100 p-4 rounded-lg">{action.action}</p>
          <p className="text-xs text-gray-600 mt-2">Expected impact: {action.impact}</p>
        </Section>

        {/* Approval actions */}
        {isPending && (
          <div className="flex flex-col sm:flex-row gap-3 p-4 rounded-lg bg-navy-50 border border-navy-100">
            <p className="text-sm text-navy-700 flex-1 self-center">Administrative review required. Approve or reject this recommendation.</p>
            <button onClick={() => onApprove(action.id)} className="btn-accent"><Check className="w-4 h-4" /> Approve</button>
            <button onClick={() => onReject(action.id)} className="btn bg-red-600 text-white hover:bg-red-500"><X className="w-4 h-4" /> Reject</button>
          </div>
        )}

        {/* Status change */}
        {action.status !== 'Pending Review' && action.status !== 'Rejected' && (
          <Section title="Update Status">
            <div className="flex flex-wrap gap-2">
              {ACTION_STATUSES.filter((s) => s !== 'Pending Review' && s !== 'Rejected').map((s) => (
                <button
                  key={s}
                  onClick={() => onStatusChange(action.id, s)}
                  disabled={action.status === s}
                  className={`btn-secondary ${action.status === s ? 'opacity-50 cursor-default' : ''}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </Section>
        )}

        {/* Assign officer */}
        <Section title="Assign Responsible Officer">
          <div className="flex gap-2">
            <select value={officer} onChange={(e) => setOfficer(e.target.value)} className="select flex-1">
              <option value="">Select officer...</option>
              {officers.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
            <button
              onClick={() => { if (officer) { onAssign(action.id, officer); setOfficer(''); } }}
              disabled={!officer}
              className="btn-primary"
            >
              Assign
            </button>
          </div>
        </Section>

        {/* Notes */}
        <Section title="Notes">
          <div className="flex gap-2 mb-3">
            <input
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add a note..."
              className="input flex-1"
              onKeyDown={(e) => { if (e.key === 'Enter' && noteText.trim()) { onAddNote(action.id, noteText.trim()); setNoteText(''); } }}
            />
            <button
              onClick={() => { if (noteText.trim()) { onAddNote(action.id, noteText.trim()); setNoteText(''); } }}
              disabled={!noteText.trim()}
              className="btn-primary"
            >
              <MessageSquarePlus className="w-4 h-4" /> Add
            </button>
          </div>
          {action.notes && action.notes.length > 0 ? (
            <div className="space-y-2">
              {action.notes.map((n, i) => (
                <div key={i} className="p-3 rounded-lg bg-gray-50">
                  <p className="text-sm text-navy-800">{n.text}</p>
                  <p className="text-xs text-gray-400 mt-1">{n.date} · {n.by}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">No notes yet.</p>
          )}
        </Section>

        {/* Status history */}
        <Section title="Status History" icon={History}>
          <div className="space-y-3">
            {action.history.map((h, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-navy-400 mt-1" />
                  {i < action.history.length - 1 && <span className="w-px flex-1 bg-gray-200 mt-1" />}
                </div>
                <div className="pb-3">
                  <p className="text-sm text-navy-800">{h.action}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{h.date} · {h.by}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </Modal>
  );
}

function Meta({ icon: Icon, label, value }) {
  return (
    <div className="p-3 rounded-lg bg-gray-50">
      <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1"><Icon className="w-3.5 h-3.5" /> {label}</div>
      <p className="text-sm font-medium text-navy-800 truncate">{value}</p>
    </div>
  );
}

function Section({ title, icon: Icon, children }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-navy-900 mb-2">
        {Icon && <Icon className="w-4 h-4 text-gray-400" />}{title}
      </h3>
      {children}
    </div>
  );
}
