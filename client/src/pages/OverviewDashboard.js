import Link from 'next/link';
import { Layout } from '@/components/layouts/MainLayout';
import { OpportunityCard } from '@/components/OpportunityCard';
import { useOpportunities } from '@/components/hooks/useOpportunities';
import styles from '@/styles/design-tokens.css';

export default function OverviewDashboard() {
  const { opportunities, loading } = useOpportunities();

  return (
    <Layout title="Overview Dashboard">
      <main className="p-8">
        <h1 className={styles.h1}>Opportunity Radar Overview</h1>
        
        {/* Summary Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-8">
          <div className={`card ${styles.card}`}>
            <h3 className={styles.textSm}>Total Discovered</h3>
            <p className={styles.h2}>{loading ? '...' : opportunities.length}</p>
          </div>
          <div className={`card ${styles.card}`}>
            <h3 className={styles.textSm}>Open Opportunities</h3>
            <p className={styles.h2}>{loading ? '...' : opportunities.filter(o => o.status === 'Open').length}</p>
          </div>
          <div className={`card ${styles.card}`}>
            <h3 className={styles.textSm}>Nigerian Eligible</h3>
            <p className={styles.h2}>{loading ? '...' : opportunities.filter(o => o.nigerianEligibility.status.includes('Eligible')).length}</p>
          </div>
          <div className={`card ${styles.card}`}>
            <h3 className={styles.textSm}>Closing Soon</h3>
            <p className={styles.h2}>{loading ? '...' : opportunities.filter(o => new Date(o.applicationDeadline) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)).length}</p>
          </div>
        </div>

        {/* Recently Discovered */}
        <div className="mt-12">
          <h2 className={styles.h2}>Recently Discovered Opportunities</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
            {loading ? (
              [1, 2, 3].map(i => (
                <div key={i} className={`card ${styles.card} ${styles.skeleton}`} style={{ height: '200px' }} />
              ))
            ) : (
              opportunities.slice(0, 3).map(opp => (
                <OpportunityCard key={opp._id} opportunity={opp} />
              ))
            )}
          </div>
        </div>
      </main>
    </Layout>
  );
}
