import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import * as Network from "expo-network";

// A connected Wi-Fi interface does not necessarily mean there is internet.
// The probe is same-origin and intentionally excluded from the offline cache.
export function useConnection() {
  const [online, setOnline] = useState(
    Platform.OS === "web" ? navigator.onLine : true,
  );
  const [checkingConnection, setChecking] = useState(false);
  useEffect(() => {
    let alive = true,
      slowTimer: ReturnType<typeof setTimeout> | undefined;
    const pending = (value: boolean) => {
      clearTimeout(slowTimer);
      if (!alive) return;
      if (value)
        slowTimer = setTimeout(() => {
          if (alive) setChecking(true);
        }, 500);
      else setChecking(false);
    };
    if (Platform.OS !== "web") {
      const accept = (s: Network.NetworkState) => {
        if (alive) {
          setOnline(s.isInternetReachable ?? s.isConnected ?? false);
          pending(false);
        }
      };
      pending(true);
      Network.getNetworkStateAsync()
        .then(accept)
        .catch(() => pending(false));
      const sub = Network.addNetworkStateListener(accept);
      return () => {
        alive = false;
        clearTimeout(slowTimer);
        sub.remove();
      };
    }
    let controller: AbortController | null = null;
    async function probe() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      if (!navigator.onLine) {
        pending(false);
        setOnline(false);
        return;
      }
      pending(true);
      const timeout = setTimeout(() => request.abort(), 4500);
      try {
        const result = await fetch("/connectivity.json", {
          cache: "no-store",
          signal: request.signal,
        });
        const reachable =
          result.ok && (await result.json()).service === "nuvora";
        if (alive && controller === request)
          setOnline(reachable && navigator.onLine);
      } catch {
        if (alive && controller === request) setOnline(false);
      } finally {
        clearTimeout(timeout);
        if (controller === request) pending(false);
      }
    }
    const offline = () => {
      controller?.abort();
      pending(false);
      setOnline(false);
    };
    probe();
    const interval = setInterval(() => {
      if (!document.hidden) probe();
    }, 30000);
    const foreground = AppState.addEventListener("change", (state) => {
      if (state === "active") probe();
    });
    window.addEventListener("offline", offline);
    window.addEventListener("online", probe);
    return () => {
      alive = false;
      clearTimeout(slowTimer);
      controller?.abort();
      clearInterval(interval);
      foreground.remove();
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", probe);
    };
  }, []);
  return { online, checkingConnection };
}
