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
  const [bulkConfig, setBulkConfig] = useState({
    keywords: 'engineering competition, robotics, innovation challenge',
    geographicScope: 'Nigeria, Nigerian universities, West Africa, Africa',
    categories: '',
    dateFrom: '',
    dateTo: '',
    includeDomains: '',
    excludeDomains: '',
    maxQueries: 8,
    resultsPerQuery: 5,
    maxPages: 12
  });
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkError, setBulkError] = useState(null);
  const [bulkStats, setBulkStats] = useState(null);
  const [bulkWarnings, setBulkWarnings] = useState([]);
  const [bulkResults, setBulkResults] = useState([]);
  const [sourceScanLoading, setSourceScanLoading] = useState(false);
  const [sourceScanError, setSourceScanError] = useState(null);
  const [sourceScanData, setSourceScanData] = useState(null);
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

  const handleBulkSearch = async (event) => {
    event.preventDefault();
    setBulkLoading(true);
    setBulkError(null);
    setBulkStats(null);
    setBulkWarnings([]);
    setBulkResults([]);
    try {
      const response = await fetch('/api/discovery/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...bulkConfig,
          keywords: bulkConfig.keywords.split(/[\n,]+/).map(value => value.trim()).filter(Boolean),
          geographicScope: bulkConfig.geographicScope.split(/[\n,]+/).map(value => value.trim()).filter(Boolean),
          categories: bulkConfig.categories.split(/[\n,]+/).map(value => value.trim()).filter(Boolean),
          includeDomains: bulkConfig.includeDomains.split(/[\n,]+/).map(value => value.trim()).filter(Boolean),
          excludeDomains: bulkConfig.excludeDomains.split(/[\n,]+/).map(value => value.trim()).filter(Boolean)
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Bulk search failed');
      setBulkStats(data.stats);
      setBulkWarnings(data.errors || []);
      setBulkResults(data.opportunities || []);
      setResults(data.opportunities || []);
      setDiscoveryStatus('Completed');
      setProgress(100);
    } catch (err) {
      setBulkError(err.message);
      setDiscoveryStatus('Failed');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleScanActiveSources = async () => {
    setSourceScanLoading(true);
    setSourceScanError(null);
    setSourceScanData(null);
    try {
      const response = await fetch('/api/discovery/run-all', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Bulk source scan failed');
      setSourceScanData(data);
      setResults(data.opportunities || []);
      setDiscoveryStatus('Completed');
      setProgress(100);
    } catch (err) {
      setSourceScanError(err.message);
      setDiscoveryStatus('Failed');
    } finally {
      setSourceScanLoading(false);
    }
  };

  const updateBulkConfig = (event) => {
    const { name, value } = event.target;
    setBulkConfig(previous => ({ ...previous, [name]: value }));
  };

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

        <section className="card bulk-search-card no-cost-scan-card">
          <div className="bulk-search-heading">
            <div>
              <h2 className="h2">Bulk Scan Saved Sources</h2>
              <p className="text-sm">No search-provider subscription required. Crawls up to 12 active websites or feeds you have added under Sources; it does not search for new domains.</p>
            </div>
            <Play size={22} color="var(--primary-green)" />
          </div>
          <button type="button" className="btn" onClick={handleScanActiveSources} disabled={sourceScanLoading || loading || sources.every(source => source.isActive === false)}>
            <Play size={16} /> {sourceScanLoading ? 'Scanning active sources…' : `Scan ${Math.min(sources.filter(source => source.isActive !== false).length, 12)} active sources`}
          </button>
          {sources.length === 0 && !loading && <p className="text-sm" style={{ marginTop: '0.75rem' }}>Add sources first, then return here to scan them together.</p>}
          {sourceScanError && <div className="error-state" style={{ marginTop: '1rem' }} role="alert">{sourceScanError}</div>}
          {sourceScanData && (
            <>
              <div className="bulk-search-stats" aria-live="polite">
                <span><strong>{sourceScanData.totals.sourcesScanned}</strong> sources scanned</span>
                <span><strong>{sourceScanData.totals.opportunitiesSaved}</strong> opportunities saved</span>
                <span><strong>{sourceScanData.totals.duplicatesSkipped}</strong> duplicates skipped</span>
                <span><strong>{sourceScanData.totals.failedSources}</strong> source failures</span>
              </div>
              <div className="source-scan-results">
                {sourceScanData.perSource.map(item => (
                  <div className="source-scan-row" key={item.sourceId}>
                    <strong>{item.sourceName}</strong>
                    <span className={`badge${item.status === 'Success' ? '' : ' danger'}`}>{item.status}</span>
                    <span>{item.saved} saved · {item.duplicates} duplicates</span>
                    {item.error && <span className="text-sm">{item.error}</span>}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="card bulk-search-card">
          <div className="bulk-search-heading">
            <div>
              <h2 className="h2">Free Keyword Web Search</h2>
              <p className="text-sm">Uses Tavily’s keyless search mode—no API key, account or payment card. It is rate-limited, so use smaller query batches if it returns a limit error. For an even more predictable no-provider option, scan your saved sources above.</p>
            </div>
            <Search size={22} color="var(--primary-green)" />
          </div>
          <form onSubmit={handleBulkSearch}>
            <div className="bulk-search-grid">
              <div className="form-group">
                <label className="form-label" htmlFor="bulk-keywords">Search keywords (comma or line separated)</label>
                <textarea id="bulk-keywords" className="form-textarea" name="keywords" rows="3" value={bulkConfig.keywords} onChange={updateBulkConfig} required placeholder="engineering competitions, robotics, AI challenge" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bulk-geography">Geographic scope</label>
                <textarea id="bulk-geography" className="form-textarea" name="geographicScope" rows="3" value={bulkConfig.geographicScope} onChange={updateBulkConfig} placeholder="Nigeria, West Africa, Africa" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bulk-categories">Categories (optional)</label>
                <input id="bulk-categories" className="form-input" name="categories" value={bulkConfig.categories} onChange={updateBulkConfig} placeholder="robotics, research, scholarships" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bulk-include-domains">Limit to domains (optional)</label>
                <input id="bulk-include-domains" className="form-input" name="includeDomains" value={bulkConfig.includeDomains} onChange={updateBulkConfig} placeholder="university.edu.ng, ieee.org" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bulk-exclude-domains">Exclude domains (optional)</label>
                <input id="bulk-exclude-domains" className="form-input" name="excludeDomains" value={bulkConfig.excludeDomains} onChange={updateBulkConfig} placeholder="example.com" />
              </div>
              <div className="bulk-date-fields">
                <div className="form-group">
                  <label className="form-label" htmlFor="bulk-date-from">Published after</label>
                  <input id="bulk-date-from" className="form-input" type="date" name="dateFrom" value={bulkConfig.dateFrom} onChange={updateBulkConfig} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="bulk-date-to">Published before</label>
                  <input id="bulk-date-to" className="form-input" type="date" name="dateTo" value={bulkConfig.dateTo} onChange={updateBulkConfig} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bulk-max-queries">Maximum queries (1–12)</label>
                <input id="bulk-max-queries" className="form-input" type="number" min="1" max="12" name="maxQueries" value={bulkConfig.maxQueries} onChange={updateBulkConfig} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bulk-results-per-query">Results per query (1–10)</label>
                <input id="bulk-results-per-query" className="form-input" type="number" min="1" max="10" name="resultsPerQuery" value={bulkConfig.resultsPerQuery} onChange={updateBulkConfig} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bulk-max-pages">Pages to inspect (1–12)</label>
                <input id="bulk-max-pages" className="form-input" type="number" min="1" max="12" name="maxPages" value={bulkConfig.maxPages} onChange={updateBulkConfig} />
              </div>
            </div>
            <div className="bulk-search-submit">
              <p className="text-sm">Tavily keyless requests are rate-limited. Searches are bounded by the query and page caps above; there is no paid upgrade or key in this code path.</p>
              <button className="btn" type="submit" disabled={bulkLoading}>
                <Search size={16} /> {bulkLoading ? 'Searching and inspecting…' : 'Start Bulk Search'}
              </button>
            </div>
          </form>
          {bulkError && <div className="error-state" role="alert">{bulkError}</div>}
          {bulkStats && (
            <div className="bulk-search-stats" aria-live="polite">
              <span><strong>{bulkStats.queriesExecuted}</strong> queries run</span>
              <span><strong>{bulkStats.searchResults}</strong> web results</span>
              <span><strong>{bulkStats.pagesVisited}</strong> pages inspected</span>
              <span><strong>{bulkStats.opportunitiesSaved}</strong> opportunities saved</span>
              <span><strong>{bulkStats.duplicatesSkipped}</strong> duplicates skipped</span>
            </div>
          )}
          {bulkWarnings.length > 0 && (
            <div className="bulk-warning-list" role="status">
              <strong>Some searches or pages could not be processed:</strong>
              <ul>{bulkWarnings.map((warning, index) => (
                <li key={`${warning.url || warning.query || 'warning'}-${index}`}>
                  {warning.url || warning.query ? `${warning.url || warning.query}: ` : ''}{warning.message}
                </li>
              ))}</ul>
            </div>
          )}
          {bulkResults.length > 0 && (
            <div className="bulk-results-list">
              <h3 className="section-title">Saved from this search</h3>
              {bulkResults.map((opportunity, index) => (
                <article className="bulk-result-row" key={opportunity._id || `${opportunity.sourceUrl}-${index}`}>
                  <div>
                    <h4>{opportunity.title}</h4>
                    <p className="text-sm">{opportunity.shortDescription || opportunity.description}</p>
                    <p className="text-sm">Eligibility: {opportunity.nigerianEligibility?.status || 'Unknown'} — {opportunity.nigerianEligibility?.reason || 'Needs verification'}</p>
                  </div>
                  <a className="btn secondary" href={opportunity.opportunityUrl || opportunity.sourceUrl} target="_blank" rel="noreferrer">View evidence</a>
                </article>
              ))}
            </div>
          )}
        </section>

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
