import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const OFFLINE_WRITE_MESSAGE =
  "You're offline. Saving changes requires an internet connection.";

interface OnlineStatusContextValue {
  isOnline: boolean;
  offlineWriteMessage: string;
}

const OnlineStatusContext = createContext<OnlineStatusContextValue>({
  isOnline: true,
  offlineWriteMessage: OFFLINE_WRITE_MESSAGE,
});

function readNavigatorOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

export function OnlineStatusProvider({ children }: { children: ReactNode }) {
  const [isOnline, setIsOnline] = useState<boolean>(readNavigatorOnline);
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void queryClient.invalidateQueries();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [queryClient]);

  const value = useMemo(
    () => ({ isOnline, offlineWriteMessage: OFFLINE_WRITE_MESSAGE }),
    [isOnline],
  );

  return (
    <OnlineStatusContext.Provider value={value}>
      {children}
    </OnlineStatusContext.Provider>
  );
}

export function useOnlineStatus(): OnlineStatusContextValue {
  return useContext(OnlineStatusContext);
}
