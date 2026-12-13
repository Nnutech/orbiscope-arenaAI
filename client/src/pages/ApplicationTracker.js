import React, { useState, useEffect } from 'react';
import Layout from "@/components/layouts/MainLayout";
import { Calendar, Clock, CheckCircle, AlertTriangle, Download } from 'lucide-react';

const FILTERS = ['All', 'Open', 'Applied', 'Closed', 'Expired', 'ClosingSoon'];

export default function ApplicationTracker() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    const fetchOpportunities = async () => {
      try {
        const response = await fetch('/api/opportunities');
        if (!response.ok) throw new Error('Unable to load opportunities');
        const data = await response.json();
        setOpportunities(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Error fetching opportunities:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchOpportunities();
  }, []);

  const filteredOpportunities = opportunities.filter((opp) => {
    if (filter === 'All') return true;
    if (filter === 'ClosingSoon') {
      if (!opp.applicationDeadline) return false;
      const deadline = new Date(opp.applicationDeadline);
      return deadline >= new Date() && deadline < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }
    return opp.status === filter;
  });

  const exportCSV = () => {
    const rows = [['Title', 'Status', 'Category', 'Geographic Scope', 'Deadline', 'Eligibility'],
      ...filteredOpportunities.map((o) => [o.title, o.status, o.category || '', o.geographicScope || '', o.applicationDeadline || '', o.nigerianEligibility?.status || ''])];
    const csv = rows.map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'opportunity-tracker.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout title="Application Tracker">
      <main className="page">
        <h1 className="page-title">Application Tracker</h1>

        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
            <h2 className="h2">Opportunities</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`filter-btn${filter === f ? ' active' : ''}`}
                  aria-pressed={filter === f}
                >
                  {f === 'ClosingSoon' ? 'Closing Soon' : f}
                </button>
              ))}
            </div>
            <button onClick={exportCSV} disabled={filteredOpportunities.length === 0} className="btn secondary">
              <Download size={16} /> Export Tracker
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading-state">Loading opportunities...</div>
        ) : error ? (
          <div className="error-state">{error}</div>
        ) : filteredOpportunities.length === 0 ? (
          <div className="empty-state">
            <p>No opportunities match the current filter.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {filteredOpportunities.map((opp) => (
              <article key={opp._id} className="stat-card tracker-row">
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.5rem' }}>
                    <h3 style={{ fontSize: '1.25rem', color: 'var(--primary-green)', margin: 0 }}>{opp.title}</h3>
                    <span className={`badge${opp.status === 'Open' ? '' : opp.status === 'Expired' ? ' danger' : ' neutral'}`}>{opp.status || 'Unknown'}</span>
                  </div>
                  <p className="text-sm"><strong>Category:</strong> {opp.category || 'General'} | <strong>Scope:</strong> {opp.geographicScope || 'Nigeria'}</p>
                  <p className="text-sm"><strong>Eligibility:</strong> {opp.nigerianEligibility?.status || 'Unknown'}</p>
                  <p className="text-sm">{opp.shortDescription || opp.description || 'No description provided.'}</p>
                </div>
                <div className="tracker-side">
                  <div className="tracker-meta">
                    <Calendar size={16} />
                    <span>Deadline: {opp.applicationDeadline ? new Date(opp.applicationDeadline).toLocaleDateString() : 'TBD'}</span>
                  </div>
                  <div className="tracker-meta">
                    <Clock size={16} />
                    <span>Discovered: {opp.dateDiscovered ? new Date(opp.dateDiscovered).toLocaleDateString() : 'Unknown'}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </Layout>
  );
}
