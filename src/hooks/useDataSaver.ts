import { useCallback, useEffect, useState } from 'react';
import { detectLowBandwidth, getNetworkConnection, getNetworkLabel } from '../lib/mediaOptimize';

const STORAGE_KEY = 'bussu_data_saver';

export function useDataSaver() {
  const [dataSaver, setDataSaverState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // ignore storage failure
    }
    return detectLowBandwidth();
  });

  const [networkLabel, setNetworkLabel] = useState<string>(() => getNetworkLabel());

  useEffect(() => {
    const conn = getNetworkConnection();
    if (!conn || !conn.addEventListener) return;
    const handleChange = () => {
      setNetworkLabel(getNetworkLabel());
      // Auto-enable only if the user has not explicitly chosen a preference
      try {
        if (localStorage.getItem(STORAGE_KEY) === null && detectLowBandwidth()) {
          setDataSaverState(true);
        }
      } catch {
        // ignore
      }
    };
    conn.addEventListener('change', handleChange);
    return () => {
      conn.removeEventListener?.('change', handleChange);
    };
  }, []);

  const setDataSaver = useCallback((next: boolean) => {
    setDataSaverState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  }, []);

  const toggleDataSaver = useCallback(() => {
    setDataSaverState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return { dataSaver, setDataSaver, toggleDataSaver, networkLabel };
}
