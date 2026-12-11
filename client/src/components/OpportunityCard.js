import Link from 'next/link';
// Removed CSS import, using global tokens from _app.js

export default function OpportunityCard({ opportunity }) {
  const deadline = opportunity.applicationDeadline ? new Date(opportunity.applicationDeadline).toLocaleDateString() : 'TBD';
  const statusColor = opportunity.status === 'Open' ? '#247A58' : '#718078';

  return (
    <Link href={`/opportunity/${opportunity._id}`} className="card hover:shadow-md transition-shadow block">
      <div className="flex justify-between items-start mb-4">
        <span style={{ color: statusColor, fontSize: '0.875rem' }}>{opportunity.status}</span>
        <span style={{ fontSize: '0.875rem', color: 'var(--secondary-text)' }}>Deadline: {deadline}</span>
      </div>
      <h3 style={{ fontSize: '1.5rem', marginBottom: '12px', color: 'var(--primary-green)' }}>{opportunity.title}</h3>
      <p style={{ fontSize: '0.875rem', marginBottom: '12px', lineHeight: '1.4', color: 'var(--primary-text)' }}>
        {opportunity.shortDescription || 'No description provided. Click to view details.'}
      </p>
      <div className="flex gap-2">
        <span style={{ background: '#E9F4ED', padding: '4px 8px', borderRadius: '4px', fontSize: '0.875rem', color: 'var(--primary-green)' }}>
          {opportunity.category}
        </span>
        <span style={{ background: '#F4F9F5', padding: '4px 8px', borderRadius: '4px', fontSize: '0.875rem', color: 'var(--secondary-text)' }}>
          {opportunity.geographicScope}
        </span>
      </div>
    </Link>
  );
}
