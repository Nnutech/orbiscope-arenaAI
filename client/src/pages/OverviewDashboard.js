import React from 'react';
import Link from 'next/link';
import OpportunityCard from "@/components/OpportunityCard";
import useOpportunities from "@/components/hooks/useOpportunities";
import Layout from "@/components/layouts/MainLayout";
import { PlusCircle } from 'lucide-react';

export default function OverviewDashboard() {
  const { opportunities, loading, error, scraperActivity } = useOpportunities();

  const stats = [
    { label: 'Total Discovered', value: loading ? '...' : opportunities.length, cls: '' },
    { label: 'Open Opportunities', value: loading ? '...' : opportunities.filter(o => o.status === 'Open').length, cls: '' },
    { label: 'Nigerian Eligible', value: loading ? '...' : opportunities.filter(o => o.nigerianEligibility?.status?.includes('Eligible')).length, cls: '' },
    { label: 'Closing Soon', value: loading ? '...' : opportunities.filter(o => {
      if (!o.applicationDeadline) return false;
      return new Date(o.applicationDeadline) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }).length, cls: ' warning' }
  ];

  return (
    <Layout title="Overview Dashboard">
      <main className="page">
        <h1 className="page-title">Opportunity Radar Overview</h1>

        {/* Summary Statistics */}
        <div className="stats-grid stats-grid-4">
          {stats.map((stat, idx) => (
            <div key={idx} className="stat-card">
              <p className="stat-label">{stat.label}</p>
              <p className={`stat-value${stat.cls}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Live Scraper Activity */}
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h2 className="h2" style={{ marginBottom: '1rem' }}>Live Scraper Activity</h2>
          {scraperActivity.length === 0 ? (
            <p className="text-sm">No recent activity...</p>
          ) : (
            <ul className="log-list">
              {scraperActivity.slice(0, 5).map((log, idx) => (
                <li key={idx} className="log-item">
                  <strong>{log.source?.name || 'System'}</strong> — {log.status}
                  {log.message ? `: ${log.message}` : ''}
                  {log.timestamp ? ` (${new Date(log.timestamp).toLocaleTimeString()})` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recently Discovered */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 className="h2">Recently Discovered Opportunities</h2>
          <Link href="/sources" className="btn">
            <PlusCircle size={16} /> Add Source
          </Link>
        </div>

        {loading ? (
          <div className="loading-state">Loading opportunities...</div>
        ) : error ? (
          <div className="error-state">Error: {error}</div>
        ) : opportunities.length === 0 ? (
          <div className="empty-state">
            <h3>No opportunities yet</h3>
            <p>Run a discovery job from the Discovery page to find opportunities.</p>
          </div>
        ) : (
          <div className="stats-grid">
            {opportunities.slice(0, 6).map(opp => (
              <OpportunityCard key={opp._id} opportunity={opp} />
            ))}
          </div>
        )}
      </main>
    </Layout>
  );
}
