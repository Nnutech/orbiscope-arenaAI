import React, { useEffect, useState } from 'react';
import Layout from "@/components/layouts/MainLayout";
import { BarChart3, TrendingUp, Users, Globe, Filter } from 'lucide-react';

const RANGES = [
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: '90d', label: 'Last 90 Days' },
  { value: 'All', label: 'All Time' }
];

export default function AnalyticsDashboard() {
  const [summary, setSummary] = useState(null);
  const [sources, setSources] = useState([]);
  const [trend, setTrend] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [timeRange, setTimeRange] = useState('7d');

  useEffect(() => {
    let cancelled = false;
    const fetchAnalytics = async () => {
      setLoading(true);
      setError(null);
      try {
        const [summaryResponse, trendResponse, performanceResponse] = await Promise.all([
          fetch('/api/analytics/summary'),
          fetch(`/api/analytics/trends?range=${timeRange}`),
          fetch('/api/analytics/source-performance')
        ]);
        if (!summaryResponse.ok) throw new Error('Unable to load analytics summary');
        const data = await summaryResponse.json();
        const trendData = trendResponse.ok ? await trendResponse.json() : null;
        const performanceData = performanceResponse.ok ? await performanceResponse.json() : null;
        if (!cancelled) {
          setSummary(data);
          setTrend(trendData);
          setSources(performanceData?.available ? performanceData.sources : []);
        }
      } catch (err) {
        console.error('Error fetching analytics:', err);
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchAnalytics();
    return () => { cancelled = true; };
  }, [timeRange]);

  const stats = summary ? [
    { label: 'Total Discovered', value: summary.total ?? 0, icon: <TrendingUp size={21} /> },
    { label: 'Open Opportunities', value: summary.open ?? 0, icon: <Users size={21} /> },
    { label: 'Nigerian Eligible', value: summary.nigerianPotentially ?? 0, icon: <Globe size={21} /> },
    { label: 'Closing Soon', value: summary.closingSoon ?? 0, icon: <Filter size={21} /> }
  ] : [];

  const total = Number(summary?.total) || 0;
  const eligibilityCount = Number(summary?.nigerianPotentially) || 0;
  const verifiedCount = Number(summary?.nigerianVerified) || 0;
  const eligibilityPercent = total ? Math.min(100, Math.round(eligibilityCount / total * 100)) : 0;
  const verifiedPercent = total ? Math.min(100, Math.round(verifiedCount / total * 100)) : 0;

  return (
    <Layout title="Analytics Dashboard">
      <main className="page">
        <h1 className="page-title">Analytics &amp; Insights</h1>

        <section className="card analytics-toolbar">
          <div className="analytics-heading">
            <BarChart3 size={21} />
            <h2 className="h2">Performance Overview</h2>
          </div>
          <div className="analytics-ranges" role="group" aria-label="Time range">
            {RANGES.map(range => (
              <button
                key={range.value}
                type="button"
                onClick={() => setTimeRange(range.value)}
                className={`filter-btn${timeRange === range.value ? ' active' : ''}`}
                aria-pressed={timeRange === range.value}
              >
                {range.label}
              </button>
            ))}
          </div>
        </section>

        {error && <div className="error-state" style={{ marginTop: '1rem' }}>{error}</div>}

        {loading ? (
          <div className="loading-state">Loading analytics...</div>
        ) : summary ? (
          <>
            <section className="stats-grid stats-grid-4 analytics-stats" aria-label="Opportunity summary">
              {stats.map(stat => (
                <article key={stat.label} className="stat-card">
                  <div className="analytics-stat-icon">{stat.icon}</div>
                  <p className="stat-label">{stat.label}</p>
                  <p className="stat-value">{stat.value}</p>
                  {stat.label === 'Nigerian Eligible' && (
                    <p className="text-sm">{verifiedCount} verified</p>
                  )}
                </article>
              ))}
            </section>

            <section className="analytics-chart-grid">
              <article className="card">
                <h2 className="h2" style={{ marginBottom: '1rem' }}>Discoveries Over Time</h2>
                {trend?.available && trend.points.length > 0 ? (
                  <div className="analytics-trend-chart" aria-label={`Daily opportunity discoveries over ${timeRange}`}>
                    {trend.points.map(point => {
                      const max = Math.max(...trend.points.map(item => item.count), 1);
                      const height = point.count ? Math.max(4, point.count / max * 100) : 0;
                      return (
                        <div className="analytics-trend-column" key={point.date} title={`${point.date}: ${point.count}`}>
                          <strong>{point.count || ''}</strong>
                          <div className="analytics-trend-track"><div className="analytics-trend-fill" style={{ height: `${height}%` }} /></div>
                          <span>{point.date.slice(5)}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-state">{trend?.available ? 'No opportunities were discovered during this range.' : 'Historical discovery data is unavailable while the database is disconnected.'}</div>
                )}
              </article>
              <article className="card">
                <h2 className="h2" style={{ marginBottom: '1rem' }}>Nigerian Eligibility</h2>
                <p className="text-sm" style={{ marginBottom: '1rem' }}>Counts are based on the API summary; this does not imply independent verification.</p>
                <div className="analytics-bars">
                  <div className="analytics-bar-row">
                    <span>Potentially eligible</span>
                    <div className="analytics-bar-track"><div className="analytics-bar-fill" style={{ width: `${eligibilityPercent}%` }} /></div>
                    <strong>{eligibilityCount}</strong>
                  </div>
                  <div className="analytics-bar-row">
                    <span>Verified</span>
                    <div className="analytics-bar-track"><div className="analytics-bar-fill verified" style={{ width: `${verifiedPercent}%` }} /></div>
                    <strong>{verifiedCount}</strong>
                  </div>
                </div>
              </article>
            </section>

            <section className="card analytics-sources">
              <h2 className="h2" style={{ marginBottom: '1rem' }}>Sources</h2>
              {sources.length === 0 ? (
                <div className="empty-state">Source performance data is unavailable while the database is disconnected.</div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead><tr><th>Source</th><th>Type</th><th>Status</th><th>Last Scraped</th><th>Opportunities Found</th></tr></thead>
                    <tbody>{sources.map((source, index) => (
                      <tr key={source._id || `${source.name}-${index}`}>
                        <td>{source.name || 'Unnamed source'}</td>
                        <td>{source.type || '—'}</td>
                        <td><span className={`badge${source.isActive ? '' : ' neutral'}`}>{source.isActive ? 'Active' : 'Inactive'}</span></td>
                        <td>{source.lastScraped ? new Date(source.lastScraped).toLocaleDateString() : 'Not recorded'}</td>
                        <td>{source.opportunitiesFound}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : (
          <div className="empty-state">No analytics data available.</div>
        )}
      </main>
    </Layout>
  );
}
