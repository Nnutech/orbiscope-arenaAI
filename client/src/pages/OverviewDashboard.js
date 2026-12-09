import React, { useState, useEffect } from 'react';
// Removed CSS import, using global tokens from _app.js
import { Layout } from '@/components/layouts/MainLayout';
import { OpportunityCard } from '@/components/OpportunityCard';
import { useOpportunities } from '@/components/hooks/useOpportunities';
import { Globe, Search, ListChecks, BarChart3, Settings, PlusCircle } from 'lucide-react';

export default function OverviewDashboard() {
  const { opportunities, loading, error, scraperActivity } = useOpportunities();

  return (
    <Layout title="Overview Dashboard">
      <main className="p-8">
        <h1 style={{ fontSize: '2rem', color: 'var(--primary-green)', margin: 0 }}>Opportunity Radar Overview</h1>
        
        {/* Summary Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-8">
          {[
            { label: 'Total Discovered', value: loading ? '...' : opportunities.length },
            { label: 'Open Opportunities', value: loading ? '...' : opportunities.filter(o => o.status === 'Open').length },
            { label: 'Nigerian Eligible', value: loading ? '...' : opportunities.filter(o => o.nigerianEligibility?.status?.includes('Eligible')).length },
            { label: 'Closing Soon', value: loading ? '...' : opportunities.filter(o => {
              if (!o.applicationDeadline) return false;
              return new Date(o.applicationDeadline) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
            }).length }
          ].map((stat, idx) => (
            <div key={idx} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)]">
              <h3 style={{ fontSize: '0.875rem', color: 'var(--secondary-text)', marginBottom: '8px' }}>{stat.label}</h3>
              <p style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0 }}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Live Scraper Activity */}
        <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] mt-8">
          <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0, marginBottom: '1rem' }}>Live Scraper Activity</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            {scraperActivity.length === 0 ? (
              <p style={{ fontSize: '0.875rem', color: 'var(--secondary-text)' }}>No recent activity...</p>
            ) : (
              scraperActivity.slice(0, 3).map((log, idx) => (
                <div key={idx} className="p-3 border border-[var(--borders)] rounded-[var(--radius-md)]" style={{ backgroundColor: log.status === 'Success' ? '#E9F4ED' : 'transparent' }}>
                  <p style={{ fontSize: '0.875rem', marginBottom: '4px' }}><strong>Source:</strong> {log.source?.name || 'Unknown'}</p>
                  <p style={{ fontSize: '0.875rem', marginBottom: '4px' }}><strong>Status:</strong> {log.status}</p>
                  <p style={{ fontSize: '0.875rem', marginBottom: '4px' }}><strong>Time:</strong> {new Date(log.timestamp).toLocaleTimeString()}</p>
                  {log.message && <p style={{ fontSize: '0.875rem' }}><strong>Message:</strong> {log.message}</p>}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recently Discovered */}
        <div className="mt-12">
          <div className="flex justify-between items-center mb-4">
            <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0 }}>Recently Discovered Opportunities</h2>
            <button className="flex items-center gap-2 px-4 py-2 bg-[var(--primary-green)] text-white rounded-[var(--radius-md)] hover:bg-[var(--secondary-green)] transition-colors text-sm">
              <PlusCircle size={16} /> Add Source
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
            {loading ? (
              [1, 2, 3].map(i => (
                <div key={i} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--pale-green)] h-52 animate-[skeleton-pulse_1.5s_infinite_alternate]" style={{ opacity: 0.6 }}></div>
              ))
            ) : error ? (
              <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--accent-red)] text-white">
                <p style={{ fontSize: '0.875rem' }}>Error: {error}</p>
              </div>
            ) : (
              opportunities.slice(0, 3).map(opp => (
                <OpportunityCard key={opp._id} opportunity={opp} />
              ))
            )}
          </div>
        </div>
      </main>
    </Layout>
  );
}
