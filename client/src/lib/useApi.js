import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

// Loads data from the API and keeps loading / error state. Call reload() after a change.
export function useApi(path, { skip = false } = {}) {
  const [state, setState] = useState({ data: null, loading: !skip, error: null });
  const load = useCallback(async () => {
    if (skip || !path) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await api(path);
      setState({ data: res.data, loading: false, error: null });
    } catch (error) {
      setState({ data: null, loading: false, error });
    }
  }, [path, skip]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load, setData: (data) => setState((s) => ({ ...s, data })) };
}
