import { useState, useEffect } from 'react';
import axios from 'axios';

export default function useOpportunities() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scraperActivity, setScraperActivity] = useState([]);

  useEffect(() => {
    const fetchOpportunities = async () => {
      try {
        const response = await axios.get('/api/opportunities');
        setOpportunities(response.data);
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
      setScraperActivity(logs);
      // Trigger re-fetch on significant activity
      if (logs.length > 0 && logs[0].status === 'Success') {
        fetchOpportunities();
      }
    };
    eventSource.onerror = (err) => {
      console.error('SSE Error:', err);
    };

    return () => {
      eventSource.close();
    };
  }, []);

  return { opportunities, loading, error, scraperActivity };
}
