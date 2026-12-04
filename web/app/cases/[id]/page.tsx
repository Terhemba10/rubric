"use client";

import { use } from "react";
import { CaseScreen } from "@/components/case-screen";

export default function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <CaseScreen id={/^[1-9]\d{0,9}$/.test(id) ? Number(id) : null} />;
}
