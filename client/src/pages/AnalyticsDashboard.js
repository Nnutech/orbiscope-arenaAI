import React, { useState, useEffect } from 'react';
// Removed CSS import, using global tokens from _app.js
import { Layout } from '@/components/layouts/MainLayout';
import { BarChart3, PieChart, TrendingUp, Users, Globe, Filter } from 'lucide-react';

export default function AnalyticsDashboard() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('7d');

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const response = await fetch('/api/analytics/summary');
        const data = await response.json();
        setSummary(data);
      } catch (err) {
        console.error('Error fetching analytics:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSummary();
  }, [timeRange]);

  return (
    <Layout title="Analytics Dashboard">
      <main className="p-8">
        <h1 style={{ fontSize: '2rem', color: 'var(--primary-green)', margin: 0 }}>Analytics & Insights</h1>
        
        {/* Time Range Filter */}
        <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] flex flex-col md:flex-row items-center justify-between gap-4 mt-8">
          <div className="flex items-center gap-2">
            <BarChart3 className="text-[var(--primary-green)]" size={20} />
            <h2 style={{ fontSize: '1.25rem', color: 'var(--primary-green)', margin: 0 }}>Performance Overview</h2>
          </div>
          <div className="flex gap-2">
            {['7d', '30d', '90d', 'All'].map(range => (
              <button 
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-4 py-2 rounded-[var(--radius-md)] text-sm transition-colors ${
                  timeRange === range 
                    ? 'bg-[var(--primary-green)] text-white' 
                    : 'border border-[var(--borders)] text-[var(--secondary-text)] hover:bg-[var(--very-pale-green)]'
                }`}
              >
                {range === '7d' ? 'Last 7 Days' : range === '30d' ? 'Last 30 Days' : range === '90d' ? 'Last 90 Days' : 'All Time'}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-8">
          {loading ? (
            [1, 2, 3, 4].map(i => (
              <div key={i} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--pale-green)] h-32 animate-[skeleton-pulse_1.5s_infinite_alternate]" style={{ opacity: 0.6 }} />
            ))
          ) : summary ? (
            [
              { label: 'Total Discovered', value: summary.total, icon: <TrendingUp size={24} />, color: '#247A58' },
              { label: 'Open Opportunities', value: summary.open, icon: <Users size={24} />, color: '#185C43' },
              { label: 'Nigerian Eligible', value: summary.nigerianPotentially, icon: <Globe size={24} />, color: '#D99A37' },
              { label: 'Closing Soon', value: summary.closingSoon, icon: <Filter size={24} />, color: '#D9534F' }
            ].map((stat, idx) => (
              <div key={idx} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)]">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 rounded-[var(--radius-md)]" style={{ backgroundColor: `${stat.color}15`, color: stat.color }}>
                    {stat.icon}
                  </div>
                  <span style={{ fontSize: '0.875rem', color: 'var(--secondary-text)' }}>{stat.label}</span>
                </div>
                <p style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0 }}>{stat.value}</p>
                <p style={{ fontSize: '0.875rem', color: 'var(--secondary-text)', marginTop: '4px' }}>
                  {stat.label === 'Nigerian Eligible' ? `${summary.nigerianVerified} Verified` : ''}
                </p>
              </div>
            ))
          ) : (
            <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] text-center py-12">
              <p style={{ fontSize: '0.875rem', color: 'var(--secondary-text)' }}>No analytics data available.</p>
            </div>
          )}
        </div>

        {/* Charts Section (Placeholder for Recharts integration) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-12">
          <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)]">
            <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0, marginBottom: '1rem' }}>Opportunity Trends</h2>
            <div className="mt-4 h-64 bg-[var(--very-pale-green)] border border-[var(--borders)] rounded-[var(--radius-md)] flex items-center justify-center text-sm text-[var(--secondary-text)]">
              [Recharts Opportunity Trend Chart Placeholder]
            </div>
          </div>
          <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)]">
            <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0, marginBottom: '1rem' }}>Eligibility Distribution</h2>
            <div className="mt-4 h-64 bg-[var(--very-pale-green)] border border-[var(--borders)] rounded-[var(--radius-md)] flex items-center justify-center text-sm text-[var(--secondary-text)]">
              [Recharts Eligibility Pie Chart Placeholder]
            </div>
          </div>
        </div>

        {/* Source Performance */}
        <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] mt-12">
          <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0, marginBottom: '1rem' }}>Source Performance</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--borders)]">
                  <th className="p-3 text-sm text-[var(--secondary-text)]">Source Name</th>
                  <th className="p-3 text-sm text-[var(--secondary-text)]">Total Found</th>
                  <th className="p-3 text-sm text-[var(--secondary-text)]">Eligible</th>
                  <th className="p-3 text-sm text-[var(--secondary-text)]">Success Rate</th>
                  <th className="p-3 text-sm text-[var(--secondary-text)]">Last Scraped</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  [1, 2, 3].map(i => (
                    <tr key={i} className="border-b border-[var(--borders)]">
                      <td colSpan="5" className="p-3 h-12 bg-[var(--pale-green)] animate-[skeleton-pulse_1.5s_infinite_alternate]" style={{ opacity: 0.6 }}></td>
                    </tr>
                  ))
                ) : summary?.sources ? (
                  // Mock data based on summary
                  [
                    { name: 'Nigerian Innovation Portal', total: 124, eligible: 89, rate: '92%', last: '2026-11-14' },
                    { name: 'Tech Nigeria RSS', total: 87, eligible: 64, rate: '88%', last: '2026-11-15' },
                    { name: 'University Grants PDF', total: 45, eligible: 32, rate: '76%', last: '2026-11-13' }
                  ].map((source, idx) => (
                    <tr key={idx} className="border-b border-[var(--borders)] hover:bg-[var(--very-pale-green)] transition-colors">
                      <td className="p-3 text-sm">{source.name}</td>
                      <td className="p-3 text-sm">{source.total}</td>
                      <td className="p-3 text-sm text-[var(--primary-green)]">{source.eligible}</td>
                      <td className="p-3 text-sm">
                        <span className={`px-2 py-1 rounded-[var(--radius-sm)] ${source.rate === '92%' ? 'bg-[var(--pale-green)] text-[var(--primary-green)]' : 'bg-[var(--soft-green)] text-[var(--secondary-green)]'}`}>
                          {source.rate}
                        </span>
                      </td>
                      <td className="p-3 text-sm text-[var(--secondary-text)]">{source.last}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="p-3 text-center text-sm text-[var(--secondary-text)]">No source data available</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </Layout>
  );
}
