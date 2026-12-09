import React, { useState, useEffect } from 'react';
// Removed CSS import, using global tokens from _app.js
import { Layout } from '@/components/layouts/MainLayout';
import { ListChecks, Calendar, Clock, CheckCircle, AlertTriangle, Download } from 'lucide-react';

export default function ApplicationTracker() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    const fetchOpportunities = async () => {
      try {
        const response = await fetch('/api/opportunities');
        const data = await response.json();
        setOpportunities(data);
      } catch (err) {
        console.error('Error fetching opportunities:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchOpportunities();
  }, []);

  const filteredOpportunities = opportunities.filter(opp => {
    if (filter === 'All') return true;
    if (filter === 'Open') return opp.status === 'Open';
    if (filter === 'Applied') return opp.status === 'Applied';
    if (filter === 'Closed') return opp.status === 'Closed';
    if (filter === 'Expired') return opp.status === 'Expired';
    if (filter === 'ClosingSoon') return new Date(opp.applicationDeadline) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return false;
  });

  const getStatusColor = (status) => {
    switch (status) {
      case 'Open': return '#247A58';
      case 'Applied': return '#185C43';
      case 'Closed': return '#718078';
      case 'Expired': return '#D9534F';
      default: return '#1F2933';
    }
  };

  const getStatusBg = (status) => {
    switch (status) {
      case 'Open': return '#E9F4ED';
      case 'Applied': return '#F4F9F5';
      case 'Closed': return '#F8FAF8';
      case 'Expired': return '#FFF1F2';
      default: return '#FFFFFF';
    }
  };

  return (
    <Layout title="Application Tracker">
      <main className="p-8">
        <h1 style={{ fontSize: '2rem', color: 'var(--primary-green)', margin: 0 }}>Application Tracker</h1>
        
        {/* Filters */}
        <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] mt-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <h2 style={{ fontSize: '1.25rem', color: 'var(--primary-green)', margin: 0 }}>Opportunities</h2>
            <div className="flex gap-2">
              {['All', 'Open', 'Applied', 'Closed', 'Expired', 'ClosingSoon'].map(f => (
                <button 
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-4 py-2 rounded-[var(--radius-md)] text-sm transition-colors ${
                    filter === f 
                      ? 'bg-[var(--primary-green)] text-white' 
                      : 'border border-[var(--borders)] text-[var(--secondary-text)] hover:bg-[var(--very-pale-green)]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <button className="flex items-center gap-2 px-4 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] hover:bg-[var(--very-pale-green)] transition-colors text-sm text-[var(--secondary-text)]">
              <Download size={16} /> Export Tracker
            </button>
          </div>
        </div>

        {/* Tracker List */}
        <div className="mt-12">
          {loading ? (
            [1, 2, 3].map(i => (
              <div key={i} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--pale-green)] h-24 animate-[skeleton-pulse_1.5s_infinite_alternate]" style={{ opacity: 0.6 }} />
            ))
          ) : filteredOpportunities.length === 0 ? (
            <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] text-center py-12">
              <p style={{ fontSize: '0.875rem', color: 'var(--secondary-text)' }}>No opportunities match the current filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 mt-4">
              {filteredOpportunities.map(opp => (
                <div key={opp._id} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex justify-between items-start mb-2">
                      <h3 style={{ fontSize: '1.25rem', color: 'var(--primary-green)', margin: 0 }}>{opp.title}</h3>
                      <span style={{ padding: '4px 8px', borderRadius: '2px', fontSize: '0.875rem', backgroundColor: getStatusBg(opp.status), color: getStatusColor(opp.status) }}>
                        {opp.status}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.875rem', marginBottom: '4px', color: 'var(--secondary-text)' }}>
                      <strong>Category:</strong> {opp.category || 'General'} | <strong>Scope:</strong> {opp.geographicScope || 'Nigeria'}
                    </p>
                    <p style={{ fontSize: '0.875rem', marginBottom: '4px', color: 'var(--secondary-text)' }}>
                      <strong>Eligibility:</strong> {opp.nigerianEligibility?.status || 'Unknown'}
                    </p>
                    <p style={{ fontSize: '0.875rem', marginBottom: '4px', lineHeight: '1.4', color: 'var(--secondary-text)' }}>
                      {opp.shortDescription || 'No description provided.'}
                    </p>
                  </div>
                  
                  <div className="flex flex-col items-end gap-3 mt-4 md:mt-0">
                    <div className="flex items-center gap-2 text-[var(--secondary-text)] mb-2">
                      <Calendar size={16} />
                      <span style={{ fontSize: '0.875rem' }}>
                        Deadline: {opp.applicationDeadline ? new Date(opp.applicationDeadline).toLocaleDateString() : 'TBD'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[var(--secondary-text)] mb-2">
                      <Clock size={16} />
                      <span style={{ fontSize: '0.875rem' }}>
                        Discovered: {new Date(opp.dateDiscovered).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button className="flex items-center gap-1 px-4 py-2 bg-[var(--soft-green)] text-[var(--primary-green)] rounded-[var(--radius-md)] hover:bg-[var(--pale-green)] transition-colors text-sm">
                        <CheckCircle size={14} /> Mark Applied
                      </button>
                      <button className="flex items-center gap-1 px-4 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] hover:bg-[var(--very-pale-green)] transition-colors text-sm text-[var(--secondary-text)]">
                        <AlertTriangle size={14} /> Flag Issue
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </Layout>
  );
}
