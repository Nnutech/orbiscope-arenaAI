export default function OpportunityCard({ opportunity }) {
  const deadline = opportunity.applicationDeadline ? new Date(opportunity.applicationDeadline).toLocaleDateString() : 'Not stated';
  const statusClass = opportunity.status === 'Open' ? '' : ' neutral';
  const eligibility = opportunity.nigerianEligibility?.status || '';
  const eligibilityClass = eligibility.includes('Verified') ? '' : eligibility.includes('Potentially') ? ' warning' : ' neutral';
  const evidenceUrl = opportunity.opportunityUrl || opportunity.sourceUrl;

  return (
    <article className="opp-card">
      <div className="opp-meta" style={{ justifyContent: 'space-between', marginBottom: '1rem' }}>
        <span className={`badge${statusClass}`}>{opportunity.status || 'Unknown'}</span>
        <span className="text-sm">Deadline: {deadline}</span>
      </div>
      <h3>{opportunity.title}</h3>
      <p>{opportunity.shortDescription || opportunity.description || 'No description extracted.'}</p>
      <div className="opp-meta">
        {opportunity.category && <span className="badge">{opportunity.category}</span>}
        {opportunity.geographicScope && <span className="badge neutral">{opportunity.geographicScope}</span>}
        {eligibility && <span className={`badge${eligibilityClass}`}>Nigeria: {eligibility}</span>}
      </div>
      {evidenceUrl && (
        <p className="text-sm" style={{ marginTop: '0.75rem', overflowWrap: 'anywhere' }}>
          Evidence source: <a href={evidenceUrl} target="_blank" rel="noreferrer">Open source page</a>
        </p>
      )}
    </article>
  );
}
