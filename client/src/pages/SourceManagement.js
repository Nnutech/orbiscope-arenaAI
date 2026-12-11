import React, { useState, useEffect } from 'react';
// Removed CSS import, using global tokens from _app.js
import Layout from "@/components/layouts/MainLayout";
import { Search, ExternalLink, PlusCircle } from 'lucide-react';
import Link from 'next/link';

export default function SourceManagement() {
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newSource, setNewSource] = useState({ name: '', url: '', type: 'Static' });

  useEffect(() => {
    const fetchSources = async () => {
      try {
        const response = await fetch('/api/sources');
        const data = await response.json();
        setSources(data);
      } catch (err) {
        console.error('Error fetching sources:', err);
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
      }
    } catch (err) {
      console.error('Error adding source:', err);
    }
  };

  return (
    <Layout title="Source Management">
      <main className="p-8">
        <h1 style={{ fontSize: '2rem', color: 'var(--primary-green)', margin: 0 }}>Source Management</h1>
        
        {/* Add Source Form */}
        <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] mt-8">
          <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0, marginBottom: '1rem' }}>Add New Source</h2>
          <form onSubmit={handleAddSource} className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
            <input 
              type="text" 
              placeholder="Source Name" 
              value={newSource.name}
              onChange={(e) => setNewSource({...newSource, name: e.target.value})}
              className="pl-3 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] text-sm text-[var(--text-md)] focus:outline-none focus:border-[var(--primary-green)]"
              required
            />
            <input 
              type="url" 
              placeholder="Source URL" 
              value={newSource.url}
              onChange={(e) => setNewSource({...newSource, url: e.target.value})}
              className="pl-3 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] text-sm text-[var(--text-md)] focus:outline-none focus:border-[var(--primary-green)]"
              required
            />
            <select 
              value={newSource.type}
              onChange={(e) => setNewSource({...newSource, type: e.target.value})}
              className="pl-3 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] text-sm text-[var(--text-md)] focus:outline-none focus:border-[var(--primary-green)]"
            >
              <option value="Static">Static (HTML)</option>
              <option value="JS">JavaScript (Playwright)</option>
              <option value="PDF">PDF Document</option>
              <option value="RSS">RSS Feed</option>
            </select>
            <button 
              type="submit"
              className="flex items-center gap-2 px-4 py-2 bg-[var(--primary-green)] text-white rounded-[var(--radius-md)] hover:bg-[var(--secondary-green)] transition-colors text-sm"
            >
              <PlusCircle size={16} /> Add Source
            </button>
          </form>
        </div>

        {/* Sources List */}
        <div className="mt-12">
          <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0, marginBottom: '1rem' }}>Active Sources</h2>
          {loading ? (
            [1, 2, 3].map(i => (
              <div key={i} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--pale-green)] h-20 animate-[skeleton-pulse_1.5s_infinite_alternate]" style={{ opacity: 0.6 }} />
            ))
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-4">
              {sources.map(source => (
                <div key={source._id} className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)]">
                  <div className="flex justify-between items-start mb-2">
                    <h3 style={{ fontSize: '1.25rem', color: 'var(--primary-green)', margin: 0 }}>{source.name}</h3>
                    <span style={{ padding: '4px 8px', borderRadius: '2px', fontSize: '0.875rem', backgroundColor: source.isActive ? '#E9F4ED' : '#FFF1F2', color: source.isActive ? '#247A58' : '#D9534F' }}>
                      {source.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.875rem', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    <strong>URL:</strong> {source.url}
                  </p>
                  <p style={{ fontSize: '0.875rem', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    <strong>Type:</strong> {source.type}
                  </p>
                  <p style={{ fontSize: '0.875rem', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    <strong>Last Scraped:</strong> {source.lastScraped ? new Date(source.lastScraped).toLocaleDateString() : 'Never'}
                  </p>
                  <div className="flex gap-2 mt-4">
                    <Link href={`/discovery/${source._id}`} className="flex items-center gap-1 px-3 py-1 bg-[var(--soft-green)] text-[var(--primary-green)] rounded-[var(--radius-md)] hover:bg-[var(--pale-green)] transition-colors text-sm">
                      <Search size={14} /> Run Discovery
                    </Link>
                    <Link href={`/source/${source._id}`} className="flex items-center gap-1 px-3 py-1 border border-[var(--borders)] rounded-[var(--radius-md)] hover:bg-[var(--very-pale-green)] transition-colors text-sm text-[var(--secondary-text)]">
                      <ExternalLink size={14} /> View Details
                    </Link>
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
