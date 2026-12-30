import { useCallback, useEffect, useState } from 'react';
import { hazardApi } from '../api/hazardApi';
import { extractApiError } from '../utils/formatters';

export function useHazards(filters) {
  const [hazards, setHazards] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const filterKey = JSON.stringify(filters);

  const fetchHazards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const parsed = JSON.parse(filterKey);
      const cleanParams = Object.fromEntries(
        Object.entries(parsed).filter(([, v]) => v !== '' && v !== undefined && v !== null)
      );
      const data = await hazardApi.list(cleanParams);
      setHazards(data.hazards || []);
      setPagination(data.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load hazards.'));
    } finally {
      setLoading(false);
    }
  }, [filterKey]);

  useEffect(() => {
    fetchHazards();
  }, [fetchHazards]);

  return { hazards, pagination, loading, error, refetch: fetchHazards };
}
