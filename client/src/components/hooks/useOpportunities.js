import { useState, useEffect } from 'react';

export function useOpportunities() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchOpportunities = async () => {
      try {
        const response = await fetch('/api/opportunities');
        if (!response.ok) throw new Error('Failed to fetch');
        const data = await response.json();
        setOpportunities(data);
      } catch (err) {
        console.error('Error fetching opportunities:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchOpportunities();

    // SSE for live updates
    const eventSource = new EventSource('/api/sse/activity');
    eventSource.onmessage = (event) => {
      const logs = JSON.parse(event.data);
      console.log('Live Activity:', logs);
      // In a real app, we would trigger a re-fetch or update state based on logs
    };

    return () => {
      eventSource.close();
    };
  }, []);

  return { opportunities, loading, error };
}
