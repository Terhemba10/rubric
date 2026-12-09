import type { ReactNode } from "react";

export const metadata = { title: "My record" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
