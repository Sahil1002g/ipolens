"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type ViewMode = "simple" | "detailed";

interface ViewModeContextValue {
  mode: ViewMode;
  setMode: (mode: ViewMode) => void;
}

const ViewModeContext = createContext<ViewModeContextValue>({
  mode: "simple",
  setMode: () => {},
});

export function ViewModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ViewMode>("simple");

  useEffect(() => {
    const saved = window.localStorage.getItem("ipolens:viewMode");
    if (saved === "simple" || saved === "detailed") {
      setModeState(saved);
    }
  }, []);

  const setMode = (next: ViewMode) => {
    setModeState(next);
    window.localStorage.setItem("ipolens:viewMode", next);
  };

  return (
    <ViewModeContext.Provider value={{ mode, setMode }}>
      {children}
    </ViewModeContext.Provider>
  );
}

export function useViewMode() {
  return useContext(ViewModeContext);
}
