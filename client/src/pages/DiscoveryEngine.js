import React, { useState, useEffect } from 'react';
// Removed CSS import, using global tokens from _app.js
import { Layout } from '@/components/layouts/MainLayout';
import { Search, Play, Pause, RefreshCw, Download, Eye } from 'lucide-react';

export default function DiscoveryEngine() {
  const [sources, setSources] = useState([]);
  const [selectedSource, setSelectedSource] = useState(null);
  const [discoveryStatus, setDiscoveryStatus] = useState('Idle');
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSources = async () => {
      try {
        const response = await fetch('/api/sources');
        const data = await response.json();
        setSources(data);
        if (data.length > 0) setSelectedSource(data[0]);
      } catch (err) {
        console.error('Error fetching sources:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSources();
  }, []);

  const handleRunDiscovery = async () => {
    if (!selectedSource) return;
    setDiscoveryStatus('Running...');
    setProgress(0);
    setResults([]);
    setLogs([]);

    try {
      // In production, this would call the backend discovery engine
      // For now, simulate discovery operation
      const response = await fetch(`/api/discovery/run/${selectedSource._id}`, { method: 'POST' });
      const data = await response.json();
      
      if (data.success) {
        // Simulate progress
        const interval = setInterval(() => {
          setProgress(prev => {
            if (prev >= 100) {
              clearInterval(interval);
              setDiscoveryStatus('Completed');
              return 100;
            }
            return prev + 20;
          });
        }, 800);
        
        // Fetch results after completion
        setTimeout(async () => {
          const res = await fetch(`/api/opportunities?source=${selectedSource._id}`);
          const opps = await res.json();
          setResults(opps);
          setDiscoveryStatus('Completed');
        }, 4000);
      }
    } catch (err) {
      console.error('Discovery error:', err);
      setDiscoveryStatus('Failed');
    }
  };

  const handleStopDiscovery = () => {
    setDiscoveryStatus('Stopped');
    setProgress(0);
  };

  return (
    <Layout title="Discovery Engine">
      <main className="p-8">
        <h1 style={{ fontSize: '2rem', color: 'var(--primary-green)', margin: 0 }}>Discovery Engine</h1>
        
        {/* Source Selection & Controls */}
        <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] mt-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--secondary-text)]" size={18} />
                <select 
                  value={selectedSource?._id || ''}
                  onChange={(e) => setSelectedSource(sources.find(s => s._id === e.target.value))}
                  className="pl-10 pr-4 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] text-sm text-[var(--text-md)] w-full focus:outline-none focus:border-[var(--primary-green)]"
                >
                  <option value="">Select Source...</option>
                  {sources.map(source => (
                    <option key={source._id} value={source._id}>
                      {source.name} ({source.type}) - {source.url}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            
            <div className="flex gap-2">
              {discoveryStatus === 'Idle' || discoveryStatus === 'Completed' ? (
                <button 
                  onClick={handleRunDiscovery}
                  disabled={!selectedSource}
                  className="flex items-center gap-2 px-6 py-2 bg-[var(--primary-green)] text-white rounded-[var(--radius-md)] hover:bg-[var(--secondary-green)] transition-colors disabled:opacity-50 text-sm"
                >
                  <Play size={16} /> Run Discovery
                </button>
              ) : (
                <button 
                  onClick={handleStopDiscovery}
                  className="flex items-center gap-2 px-6 py-2 bg-[var(--accent-red)] text-white rounded-[var(--radius-md)] hover:bg-[#c0403d] transition-colors text-sm"
                >
                  <Pause size={16} /> Stop
                </button>
              )}
              <button 
                className="flex items-center gap-2 px-4 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] hover:bg-[var(--very-pale-green)] transition-colors text-sm text-[var(--secondary-text)]"
              >
                <RefreshCw size={16} /> Refresh
              </button>
            </div>
          </div>
        </div>

        {/* Progress & Status */}
        {discoveryStatus !== 'Idle' && (
          <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] mt-6">
            <div className="flex justify-between items-center mb-4">
              <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0 }}>Discovery Status: {discoveryStatus}</h2>
              <span style={{ fontSize: '0.875rem', color: discoveryStatus === 'Completed' ? 'var(--primary-green)' : 'var(--secondary-text)' }}>
                {progress}% Complete
              </span>
            </div>
            <div className="w-full bg-[var(--borders)] rounded-[var(--radius-md)] h-3 overflow-hidden">
              <div 
                className="bg-[var(--primary-green)] h-full transition-all duration-300" 
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Discovery Results */}
        <div className="mt-12">
          <div className="flex justify-between items-center mb-4">
            <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0 }}>Discovery Results</h2>
            <div className="flex gap-2">
              <button className="flex items-center gap-2 px-4 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] hover:bg-[var(--very-pale-green)] transition-colors text-sm text-[var(--secondary-text)]">
                <Download size={16} /> Export CSV
              </button>
              <button className="flex items-center gap-2 px-4 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] hover:bg-[var(--very-pale-green)] transition-colors text-sm text-[var(--secondary-text)]">
                <Eye size={16} /> View Analysis
              </button>
            </div>
          </div>
          
          {loading ? (
            [1, 2, 3].map(i => (
              <div key={i} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--pale-green)] h-32 animate-[skeleton-pulse_1.5s_infinite_alternate]" style={{ opacity: 0.6 }} />
            ))
          ) : results.length === 0 ? (
            <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] text-center py-12">
              <p style={{ fontSize: '0.875rem', color: 'var(--secondary-text)' }}>No opportunities discovered yet. Select a source and run discovery.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-4">
              {results.map(opp => (
                <div key={opp._id} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)]">
                  <div className="flex justify-between items-start mb-2">
                    <h3 style={{ fontSize: '1.25rem', color: 'var(--primary-green)', margin: 0 }}>{opp.title}</h3>
                    <span style={{ padding: '4px 8px', borderRadius: '2px', fontSize: '0.875rem', backgroundColor: opp.status === 'Open' ? '#E9F4ED' : '#FFF1F2', color: opp.status === 'Open' ? '#247A58' : '#D9534F' }}>
                      {opp.status}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.875rem', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    <strong>Deadline:</strong> {opp.applicationDeadline ? new Date(opp.applicationDeadline).toLocaleDateString() : 'TBD'}
                  </p>
                  <p style={{ fontSize: '0.875rem', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    <strong>Category:</strong> {opp.category || 'General'}
                  </p>
                  <p style={{ fontSize: '0.875rem', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    <strong>Eligibility:</strong> {opp.nigerianEligibility?.status || 'Unknown'}
                  </p>
                  <p style={{ fontSize: '0.875rem', marginBottom: '8px', lineHeight: '1.4', color: 'var(--secondary-text)' }}>
                    {opp.shortDescription || 'No description provided.'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Logs */}
        <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] mt-12">
          <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0, marginBottom: '1rem' }}>Discovery Logs</h2>
          <div className="mt-4 overflow-y-auto max-h-64 border border-[var(--borders)] rounded-[var(--radius-md)]">
            {logs.length === 0 ? (
              <p style={{ fontSize: '0.875rem', color: 'var(--secondary-text)', padding: '1rem' }}>No logs yet...</p>
            ) : (
              logs.map((log, idx) => (
                <div key={idx} className="p-3 border-b border-[var(--borders)]" style={{ backgroundColor: log.status === 'Failed' ? '#FFF1F2' : 'transparent' }}>
                  <p style={{ fontSize: '0.875rem', color: log.status === 'Failed' ? '#D9534F' : 'var(--secondary-text)' }}><strong>[{new Date(log.timestamp).toLocaleTimeString()}]</strong> {log.status}: {log.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </main>
    </Layout>
  );
}
