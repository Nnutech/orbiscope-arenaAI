import React, { useEffect, useState } from 'react';
import Layout from "@/components/layouts/MainLayout";
import { Database, Server, Shield, Radio, RefreshCw, AlertCircle } from 'lucide-react';

export default function ControlPanel() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/health');
      if (!response.ok) throw new Error(`Health check failed (${response.status})`);
      setHealth(await response.json());
    } catch (err) {
      setError(err.message);
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchHealth(); }, []);

  const dbConnected = health?.dbConnected === true;
  const backendOk = health?.status === 'ok';
  const systemStatus = [
    { label: 'Backend API', value: loading ? 'Checking…' : backendOk ? 'Available' : 'Unavailable', icon: <Server size={20} />, good: backendOk },
    { label: 'Database', value: loading ? 'Checking…' : dbConnected ? 'Connected' : 'Not connected', icon: <Database size={20} />, good: dbConnected },
    { label: 'Eligibility data', value: 'Evidence-based', icon: <Shield size={20} />, good: true },
    { label: 'Activity stream', value: 'SSE endpoint', icon: <Radio size={20} />, good: backendOk }
  ];

  return (
    <Layout title="Control Panel">
      <main className="page">
        <div className="settings-heading">
          <div>
            <h1 className="page-title">Control Panel</h1>
            <p className="text-sm">Service health and configuration guidance.</p>
          </div>
          <button type="button" onClick={fetchHealth} disabled={loading} className="btn secondary">
            <RefreshCw size={16} /> Refresh status
          </button>
        </div>

        <section className="card settings-section">
          <h2 className="h2" style={{ marginBottom: '1rem' }}>System Status</h2>
          {error && <div className="error-state" style={{ marginBottom: '1rem' }}>{error}</div>}
          <div className="stats-grid stats-grid-4">
            {systemStatus.map(item => (
              <article className="stat-card" key={item.label}>
                <div className="settings-status-icon" aria-hidden="true"><span className={item.good ? 'status-dot good' : 'status-dot'} />{item.icon}</div>
                <p className="stat-label">{item.label}</p>
                <p className="settings-status-value">{item.value}</p>
              </article>
            ))}
          </div>
          {!loading && !dbConnected && (
            <div className="settings-notice">
              <AlertCircle size={18} />
              <p>Database is disconnected. Opportunity and source records are unavailable, and discovery is disabled; no sample opportunities are being presented as real. Configure <code>MONGODB_URI</code> in the server environment and restart the API to enable persistent discovery.</p>
            </div>
          )}
        </section>

        <section className="card settings-section">
          <h2 className="h2" style={{ marginBottom: '0.5rem' }}>Configuration</h2>
          <p className="text-sm" style={{ marginBottom: '1.25rem' }}>Runtime configuration is managed by the server environment. Secrets are never displayed in this dashboard.</p>
          <div className="settings-config-list">
            <div className="settings-config-item">
              <div><strong>Database connection</strong><p className="text-sm">Set <code>MONGODB_URI</code> in the server environment.</p></div>
              <span className={`badge${loading ? ' neutral' : dbConnected ? '' : ' danger'}`}>{loading ? 'Checking' : dbConnected ? 'Connected' : 'Needs setup'}</span>
            </div>
            <div className="settings-config-item">
              <div><strong>External service keys</strong><p className="text-sm">Add required API keys to server environment variables; do not place secrets in client configuration.</p></div>
              <span className="badge neutral">Server-side only</span>
            </div>
            <div className="settings-config-item">
              <div><strong>Discovery schedule</strong><p className="text-sm">No configurable scheduler is exposed by the current API.</p></div>
              <span className="badge neutral">Not configured</span>
            </div>
            <div className="settings-config-item">
              <div><strong>Email notifications</strong><p className="text-sm">No notification provider is configured by the current API.</p></div>
              <span className="badge neutral">Not configured</span>
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}
