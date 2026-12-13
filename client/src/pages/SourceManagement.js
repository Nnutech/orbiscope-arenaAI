import React, { useState, useEffect } from 'react';
import Layout from "@/components/layouts/MainLayout";
import { Search, ExternalLink, PlusCircle } from 'lucide-react';
import Link from 'next/link';

export default function SourceManagement() {
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [newSource, setNewSource] = useState({ name: '', url: '', type: 'Static' });

  useEffect(() => {
    const fetchSources = async () => {
      try {
        const response = await fetch('/api/sources');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load sources');
        setSources(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Error fetching sources:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchSources();
  }, []);

  const handleAddSource = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSource)
      });
      if (response.ok) {
        const saved = await response.json();
        setSources([...sources, saved]);
        setNewSource({ name: '', url: '', type: 'Static' });
      } else {
        setError('Could not save source — database may not be connected (fallback mode).');
      }
    } catch (err) {
      console.error('Error adding source:', err);
      setError(err.message);
    }
  };

  return (
    <Layout title="Source Management">
      <main className="page">
        <h1 className="page-title">Source Management</h1>

        {/* Add Source Form */}
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h2 className="h2" style={{ marginBottom: '1rem' }}>Add New Source</h2>
          {error && <div className="error-state">{error}</div>}
          <form onSubmit={handleAddSource} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', alignItems: 'end' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="src-name">Source Name</label>
              <input
                id="src-name"
                type="text"
                placeholder="e.g. Nigeria Startup Portal"
                value={newSource.name}
                onChange={(e) => setNewSource({ ...newSource, name: e.target.value })}
                className="form-input"
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="src-url">Source URL</label>
              <input
                id="src-url"
                type="url"
                placeholder="https://example.ng/opportunities"
                value={newSource.url}
                onChange={(e) => setNewSource({ ...newSource, url: e.target.value })}
                className="form-input"
                required
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="src-type">Scraper Type</label>
              <select
                id="src-type"
                value={newSource.type}
                onChange={(e) => setNewSource({ ...newSource, type: e.target.value })}
                className="form-select"
              >
                <option value="Static">Static (HTML)</option>
                <option value="JS">JavaScript (Playwright)</option>
                <option value="PDF">PDF Document</option>
                <option value="RSS">RSS Feed</option>
              </select>
            </div>
            <button type="submit" className="btn">
              <PlusCircle size={16} /> Add Source
            </button>
          </form>
        </div>

        {/* Sources List */}
        <h2 className="section-title" style={{ marginTop: 0 }}>Active Sources</h2>
        {loading ? (
          <div className="loading-state">Loading sources...</div>
        ) : sources.length === 0 ? (
          <div className="empty-state">
            <h3>No sources yet</h3>
            <p>Add your first source above to start discovering opportunities.</p>
          </div>
        ) : (
          <div className="stats-grid">
            {sources.map(source => (
              <div key={source._id} className="stat-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                  <h3 style={{ fontSize: '1.25rem', color: 'var(--primary-green)', margin: 0 }}>{source.name}</h3>
                  <span className={`badge${source.isActive ? '' : ' danger'}`}>{source.isActive ? 'Active' : 'Inactive'}</span>
                </div>
                <p className="text-sm" style={{ marginBottom: '0.5rem' }}><strong>URL:</strong> {source.url}</p>
                <p className="text-sm" style={{ marginBottom: '0.5rem' }}><strong>Type:</strong> {source.type}</p>
                <p className="text-sm" style={{ marginBottom: '1rem' }}>
                  <strong>Last Scraped:</strong> {source.lastScraped ? new Date(source.lastScraped).toLocaleDateString() : 'Never'}
                </p>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Link href="/discovery" className="btn secondary" style={{ padding: '0.375rem 0.75rem' }}>
                    <Search size={14} /> Run Discovery
                  </Link>
                  <a href={source.url} target="_blank" rel="noreferrer" className="btn secondary" style={{ padding: '0.375rem 0.75rem' }}>
                    <ExternalLink size={14} /> Visit Site
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </Layout>
  );
}
