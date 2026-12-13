import React, { useState, useEffect, useRef } from 'react';
import Layout from "@/components/layouts/MainLayout";
import { Search, Play, Pause, RefreshCw, Download } from 'lucide-react';

export default function DiscoveryEngine() {
  const [sources, setSources] = useState([]);
  const [selectedSource, setSelectedSource] = useState(null);
  const [discoveryStatus, setDiscoveryStatus] = useState('Idle');
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const intervalRef = useRef(null);

  const fetchSources = async () => {
    try {
      const response = await fetch('/api/sources');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load sources');
      const sourceList = Array.isArray(data) ? data : [];
      setSources(sourceList);
      if (sourceList.length > 0 && !selectedSource) setSelectedSource(sourceList[0]);
    } catch (err) {
      console.error('Error fetching sources:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSources();
    // Live logs via SSE
    const eventSource = new EventSource('/api/sse/activity');
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (Array.isArray(data)) setLogs((prev) => [...data, ...prev].slice(0, 50));
      } catch (e) { /* ignore malformed events */ }
    };
    eventSource.onerror = () => { /* keep retrying silently */ };
    return () => eventSource.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRunDiscovery = async () => {
    if (!selectedSource) return;
    setDiscoveryStatus('Running...');
    setProgress(0);
    setResults([]);
    setError(null);
    setLogs((prev) => [{ status: 'Started', message: `Discovery started for ${selectedSource.name}`, timestamp: new Date().toISOString() }, ...prev]);

    try {
      const response = await fetch(`/api/discovery/run/${selectedSource._id}`, { method: 'POST' });
      const data = await response.json();

      if (data.success) {
        intervalRef.current = setInterval(() => {
          setProgress((prev) => {
            if (prev >= 100) {
              clearInterval(intervalRef.current);
              setDiscoveryStatus('Completed');
              return 100;
            }
            return prev + 20;
          });
        }, 800);

        setTimeout(async () => {
          try {
            const res = await fetch('/api/opportunities');
            const opps = await res.json();
            setResults(Array.isArray(opps) ? opps : []);
          } catch (e) { /* results stay empty */ }
          setDiscoveryStatus('Completed');
        }, 4000);
      } else {
        setDiscoveryStatus('Failed');
        setError(data.error || 'Discovery failed');
      }
    } catch (err) {
      console.error('Discovery error:', err);
      setDiscoveryStatus('Failed');
      setError(err.message);
    }
  };

  const handleStopDiscovery = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setDiscoveryStatus('Stopped');
    setProgress(0);
  };

  const handleExportCSV = () => {
    if (results.length === 0) return;
    const rows = [['Title', 'Status', 'Deadline', 'Category', 'Eligibility'],
      ...results.map(o => [o.title, o.status, o.applicationDeadline || '', o.category || '', o.nigerianEligibility?.status || ''])];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'discovery-results.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const running = discoveryStatus === 'Running...';

  return (
    <Layout title="Discovery Engine">
      <main className="page">
        <h1 className="page-title">Discovery Engine</h1>

        {/* Source Selection & Controls */}
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'end' }}>
            <div className="form-group" style={{ flex: 1, minWidth: '240px', marginBottom: 0 }}>
              <label className="form-label" htmlFor="disc-source">Source</label>
              <select
                id="disc-source"
                value={selectedSource?._id || ''}
                onChange={(e) => setSelectedSource(sources.find(s => s._id === e.target.value))}
                className="form-select"
                disabled={loading}
              >
                <option value="">Select Source...</option>
                {sources.map(source => (
                  <option key={source._id} value={source._id}>
                    {source.name} ({source.type}) — {source.url}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {running ? (
                <button onClick={handleStopDiscovery} className="btn danger">
                  <Pause size={16} /> Stop
                </button>
              ) : (
                <button onClick={handleRunDiscovery} disabled={!selectedSource} className="btn">
                  <Play size={16} /> Run Discovery
                </button>
              )}
              <button onClick={fetchSources} className="btn secondary">
                <RefreshCw size={16} /> Refresh
              </button>
            </div>
          </div>
          {error && <div className="error-state" style={{ marginTop: '1rem' }}>{error}</div>}
        </div>

        {/* Progress & Status */}
        {discoveryStatus !== 'Idle' && (
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 className="h2">Discovery Status: {discoveryStatus}</h2>
              <span className="text-sm">{progress}% Complete</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {/* Discovery Results */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 className="h2">Discovery Results</h2>
          <button onClick={handleExportCSV} disabled={results.length === 0} className="btn secondary">
            <Download size={16} /> Export CSV
          </button>
        </div>

        {loading ? (
          <div className="loading-state">Loading sources...</div>
        ) : results.length === 0 ? (
          <div className="empty-state card">
            <h3>No opportunities discovered yet</h3>
            <p>Select a source and run discovery to see results here.</p>
          </div>
        ) : (
          <div className="stats-grid" style={{ marginBottom: '2rem' }}>
            {results.map(opp => (
              <div key={opp._id} className="stat-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                  <h3 style={{ fontSize: '1.25rem', color: 'var(--primary-green)', margin: 0 }}>{opp.title}</h3>
                  <span className={`badge${opp.status === 'Open' ? '' : ' neutral'}`}>{opp.status}</span>
                </div>
                <p className="text-sm" style={{ marginBottom: '0.5rem' }}>
                  <strong>Deadline:</strong> {opp.applicationDeadline ? new Date(opp.applicationDeadline).toLocaleDateString() : 'TBD'}
                </p>
                <p className="text-sm" style={{ marginBottom: '0.5rem' }}>
                  <strong>Category:</strong> {opp.category || 'General'}
                </p>
                <p className="text-sm" style={{ marginBottom: '0.5rem' }}>
                  <strong>Eligibility:</strong> {opp.nigerianEligibility?.status || 'Unknown'}
                </p>
                <p className="text-sm">{opp.shortDescription || opp.description || 'No description provided.'}</p>
              </div>
            ))}
          </div>
        )}

        {/* Live Logs */}
        <div className="card">
          <h2 className="h2" style={{ marginBottom: '1rem' }}>Discovery Logs</h2>
          <div style={{ maxHeight: '16rem', overflowY: 'auto', border: '1px solid var(--borders)', borderRadius: 'var(--radius-md)' }}>
            {logs.length === 0 ? (
              <p className="text-sm" style={{ padding: '1rem' }}>No logs yet...</p>
            ) : (
              <ul className="log-list">
                {logs.map((log, idx) => (
                  <li key={idx} className="log-item" style={log.status === 'Failed' ? { color: 'var(--accent-red)' } : {}}>
                    <strong>[{log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '--:--'}]</strong> {log.status}: {log.message || ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </main>
    </Layout>
  );
}
