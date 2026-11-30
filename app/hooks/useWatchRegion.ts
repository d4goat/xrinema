import { useCallback, useEffect, useState } from "react";

export const WATCH_REGIONS = ["ID", "US", "GB", "JP", "KR"] as const;
export type WatchRegion = (typeof WATCH_REGIONS)[number];

const STORAGE_KEY = "xrinema-watch-region";

export function useWatchRegion(): [WatchRegion, (region: WatchRegion) => void] {
  const [region, setRegionState] = useState<WatchRegion>("US");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as WatchRegion | null;
      if (saved && WATCH_REGIONS.includes(saved)) {
        setRegionState(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setRegion = useCallback((next: WatchRegion) => {
    setRegionState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  return [region, setRegion];
}
