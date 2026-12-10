"use client";

import { DOMAINS, domainLabel, type DomainFilter } from "@/lib/domains";

export function DomainTabs({
  value,
  onChange,
  counts,
}: {
  value: DomainFilter;
  onChange: (d: DomainFilter) => void;
  counts?: Partial<Record<DomainFilter, number>>;
}) {
  const ids: DomainFilter[] = ["all", ...DOMAINS.map((d) => d.id)];
  return (
    <div className="domain-tabs" role="group" aria-label="Filter by domain">
      {ids.map((id) => (
        <button key={id} type="button" className="domain-tab" aria-pressed={value === id} onClick={() => onChange(id)}>
          {domainLabel(id)}
          {counts?.[id] !== undefined && <span className="count mono">{counts[id]}</span>}
        </button>
      ))}
    </div>
  );
}
