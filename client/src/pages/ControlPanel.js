import React, { useState } from 'react';
// Removed CSS import, using global tokens from _app.js
import { Layout } from '@/components/layouts/MainLayout';
import { Settings, Database, Shield, Mail, Bell, Save } from 'lucide-react';

export default function ControlPanel() {
  const [config, setConfig] = useState({
    mongodbUri: process.env.NEXT_PUBLIC_MONGODB_URI || '',
    scraperInterval: 60,
    eligibilityThreshold: 75,
    notificationEmail: '',
    sseEnabled: true
  });

  const [status, setStatus] = useState({
    backend: 'Connected',
    scraper: 'Idle',
    database: 'Healthy',
    notifications: 'Enabled'
  });

  const handleSave = () => {
    // In production, save configuration to backend
    alert('Configuration saved successfully!');
    setStatus({ ...status, backend: 'Updated' });
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setConfig({
      ...config,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  return (
    <Layout title="Control Panel">
      <main className="p-8">
        <h1 style={{ fontSize: '2rem', color: 'var(--primary-green)', margin: 0 }}>Control Panel</h1>
        
        {/* System Status */}
        <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] mt-8">
          <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0, marginBottom: '1rem' }}>System Status</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-4">
            {[
              { label: 'Backend API', value: status.backend, icon: <Database size={20} />, color: status.backend === 'Connected' ? '#247A58' : '#D9534F' },
              { label: 'Scraper Engine', value: status.scraper, icon: <Settings size={20} />, color: status.scraper === 'Idle' ? '#185C43' : '#D99A37' },
              { label: 'Database', value: status.database, icon: <Shield size={20} />, color: '#247A58' },
              { label: 'Notifications', value: status.notifications, icon: <Bell size={20} />, color: '#185C43' }
            ].map((stat, idx) => (
              <div key={idx} className="p-4 border border-[var(--borders)] rounded-[var(--radius-md)] bg-[var(--very-pale-green)]">
                <div className="flex items-center gap-3 mb-2">
                  <div style={{ color: stat.color }}>{stat.icon}</div>
                  <span style={{ fontSize: '0.875rem', color: 'var(--secondary-text)' }}>{stat.label}</span>
                </div>
                <p style={{ fontSize: '1.5rem', color: stat.color, margin: 0 }}>{stat.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Configuration Form */}
        <div className="card border border-[var(--borders)] rounded-[var(--radius-md)] p-6 bg-[var(--white)] shadow-[0_1px_3px_rgba(0,0,0,0.1)] mt-12">
          <h2 style={{ fontSize: '1.5rem', color: 'var(--primary-green)', margin: 0, marginBottom: '1rem' }}>Configuration</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
            
            {/* Backend Settings */}
            <div>
              <h3 style={{ fontSize: '0.875rem', color: 'var(--primary-green)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Database size={16} /> Backend & Database
              </h3>
              <div className="space-y-4">
                <div>
                  <label style={{ fontSize: '0.875rem', display: 'block', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    MongoDB URI
                  </label>
                  <input 
                    type="text" 
                    name="mongodbUri"
                    value={config.mongodbUri}
                    onChange={handleChange}
                    className="w-full pl-3 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] text-sm text-[var(--text-md)] focus:outline-none focus:border-[var(--primary-green)]"
                    placeholder="mongodb://localhost:27017/orbiscope"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.875rem', display: 'block', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    Scraper Interval (minutes)
                  </label>
                  <input 
                    type="number" 
                    name="scraperInterval"
                    value={config.scraperInterval}
                    onChange={handleChange}
                    className="w-full pl-3 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] text-sm text-[var(--text-md)] focus:outline-none focus:border-[var(--primary-green)]"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.875rem', display: 'block', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    Eligibility Threshold (%)
                  </label>
                  <input 
                    type="range" 
                    name="eligibilityThreshold"
                    min="0" max="100"
                    value={config.eligibilityThreshold}
                    onChange={handleChange}
                    className="w-full accent-[var(--primary-green)]"
                  />
                  <div className="flex justify-between mt-1 text-sm text-[var(--secondary-text)]">
                    <span>0%</span>
                    <span>{config.eligibilityThreshold}%</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Notifications & Alerts */}
            <div>
              <h3 style={{ fontSize: '0.875rem', color: 'var(--primary-green)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Bell size={16} /> Notifications
              </h3>
              <div className="space-y-4">
                <div>
                  <label style={{ fontSize: '0.875rem', display: 'block', marginBottom: '8px', color: 'var(--secondary-text)' }}>
                    Notification Email
                  </label>
                  <input 
                    type="email" 
                    name="notificationEmail"
                    value={config.notificationEmail}
                    onChange={handleChange}
                    className="w-full pl-3 py-2 border border-[var(--borders)] rounded-[var(--radius-md)] text-sm text-[var(--text-md)] focus:outline-none focus:border-[var(--primary-green)]"
                    placeholder="admin@orbiscope.ng"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      name="sseEnabled"
                      checked={config.sseEnabled}
                      onChange={handleChange}
                      className="w-4 h-4 accent-[var(--primary-green)]"
                    />
                    <label style={{ fontSize: '0.875rem', color: 'var(--secondary-text)' }}>
                      Enable Live SSE Activity Stream
                    </label>
                  </div>
                  <span style={{ fontSize: '0.875rem', color: 'var(--secondary-text)' }}>
                    {config.sseEnabled ? 'Active' : 'Disabled'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Save Button */}
          <div className="mt-8 flex justify-end">
            <button 
              onClick={handleSave}
              className="flex items-center gap-2 px-6 py-2 bg-[var(--primary-green)] text-white rounded-[var(--radius-md)] hover:bg-[var(--secondary-green)] transition-colors text-sm"
            >
              <Save size={16} /> Save Configuration
            </button>
          </div>
        </div>
      </main>
    </Layout>
  );
}
