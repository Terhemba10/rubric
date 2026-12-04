"use client";

// Which sidebar item the section under the mouse belongs to.
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

export type SectionName = "overview" | "cases" | "leaderboard" | "how" | "record" | "package";

const SectionContext = createContext<{ hovered: SectionName | null; setHovered: (s: SectionName | null) => void }>({
  hovered: null,
  setHovered: () => {},
});

export const useSection = () => useContext(SectionContext);

export function SectionProvider({ children }: { children: ReactNode }) {
  const [hovered, setHovered] = useState<SectionName | null>(null);
  const value = useMemo(() => ({ hovered, setHovered }), [hovered]);
  return <SectionContext.Provider value={value}>{children}</SectionContext.Provider>;
}

export function Section({
  name,
  label,
  className = "section",
  children,
}: {
  name: SectionName;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const { setHovered } = useSection();
  return (
    <section
      aria-label={label}
      className={className}
      onPointerEnter={() => setHovered(name)}
      onPointerLeave={() => setHovered(null)}
    >
      {children}
    </section>
  );
}
