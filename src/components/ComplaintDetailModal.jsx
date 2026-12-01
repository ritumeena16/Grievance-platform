import { useState, useEffect } from 'react';
import {
  MapPin, User, Calendar, History, Link2, Lightbulb, Building2,
} from 'lucide-react';
import Modal from '@/components/Modal';
import { StatusBadge, PriorityBadge, RepeatBadge } from '@/components/Badges';
import { api } from '@/services/api';

export default function ComplaintDetailModal({ complaint, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!complaint) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const data = await api.getComplaint(complaint.id);
        if (!cancelled) setDetail(data);
      } catch {
        if (!cancelled) setDetail(complaint);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [complaint]);

  if (!complaint) return null;

  const c = detail || complaint;
  const related = c.related || [];
  const similar = c.similar || [];
  const history = c.history || [];
  const recommendation = c.recommendation || '';

  return (
    <Modal
      open={!!complaint}
      onClose={onClose}
      title={`Complaint ${c.id}`}
      subtitle={`${c.categoryName} · ${c.location}`}
      size="lg"
    >
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-navy-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top meta */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetaItem icon={Calendar} label="Date" value={c.date} />
            <MetaItem icon={Building2} label="Department" value={c.deptName} />
            <MetaItem icon={MapPin} label="Location" value={c.location} />
            <MetaItem icon={User} label="Officer" value={c.assignedOfficer} />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={c.status} />
            <RepeatBadge type={c.repeat} />
            <PriorityBadge priority={c.priority} />
            {c.clusterId && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-navy-50 text-navy-700 border border-navy-100">
                Cluster {c.clusterId}
              </span>
            )}
          </div>

          {/* Description */}
          <Section title="Complaint Description">
            <p className="text-sm text-navy-800 leading-relaxed bg-gray-50 p-4 rounded-lg">{c.description}</p>
            <p className="text-xs text-gray-400 mt-2">
              Language: {c.lang === 'hi' ? 'Hindi' : c.lang === 'hinglish' ? 'Hinglish' : 'English'}
            </p>
          </Section>

          {/* History */}
          {history.length > 0 && (
            <Section title="Complaint History & Timeline" icon={History}>
              <div className="space-y-3">
                {history.map((h, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className="w-2.5 h-2.5 rounded-full bg-navy-400 mt-1" />
                      {i < history.length - 1 && <span className="w-px flex-1 bg-gray-200 mt-1" />}
                    </div>
                    <div className="pb-3">
                      <p className="text-sm text-navy-800">{h.action}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{h.date} · {h.by}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Related complaints */}
          {related.length > 0 && (
            <Section title={`Related Complaints (${c.clusterId})`} icon={Link2}>
              <div className="space-y-2">
                {related.map((r) => (
                  <div key={r.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                    <div className="min-w-0">
                      <p className="text-sm text-navy-800 truncate">{r.description}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{r.id} · {r.date} · {r.ward}</p>
                    </div>
                    <RepeatBadge type={r.repeat} />
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Similarity info */}
          {similar.length > 0 && (
            <Section title="Similar Complaints (Same Area & Category)">
              <div className="space-y-2">
                {similar.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border border-gray-100">
                    <div className="min-w-0">
                      <p className="text-sm text-navy-800 truncate">{s.description}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{s.id} · {s.date}</p>
                    </div>
                    <span className="text-xs text-gray-400">Similarity: {s.similarity || 87}%</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Recommendation */}
          {recommendation && (
            <Section title="Recommended Next Step" icon={Lightbulb}>
              <div className="p-4 rounded-lg bg-teal-50 border border-teal-100">
                <p className="text-sm text-navy-800">{recommendation}</p>
              </div>
            </Section>
          )}
        </div>
      )}
    </Modal>
  );
}

function MetaItem({ icon: Icon, label, value }) {
  return (
    <div className="p-3 rounded-lg bg-gray-50">
      <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <p className="text-sm font-medium text-navy-800 truncate">{value}</p>
    </div>
  );
}

function Section({ title, icon: Icon, children }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-navy-900 mb-2">
        {Icon && <Icon className="w-4 h-4 text-gray-400" />}
        {title}
      </h3>
      {children}
    </div>
  );
}
