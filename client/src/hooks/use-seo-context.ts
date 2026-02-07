import { createContext, useContext } from "react";

export type TabId = "agent" | "audit" | "scores" | "keywords" | "content" | "structured" | "images" | "stale" | "links" | "interlink" | "export" | "cleanup";

export const QUICK_TEST_LIMIT = 2;

export const QuickTestContext = createContext<{ quickTest: boolean; setQuickTest: (v: boolean) => void }>({ quickTest: false, setQuickTest: () => {} });
export const RefreshContext = createContext<{ refreshKey: number; triggerRefresh: () => void }>({ refreshKey: 0, triggerRefresh: () => {} });

export function useQuickTestQuery(baseKey: string) {
  const { quickTest } = useContext(QuickTestContext);
  const { refreshKey } = useContext(RefreshContext);
  const queryKey = quickTest ? `${baseKey}?limit=${QUICK_TEST_LIMIT}&r=${refreshKey}` : `${baseKey}?r=${refreshKey}`;
  return { queryKey, quickTest };
}

export function useRefresh() {
  return useContext(RefreshContext);
}
