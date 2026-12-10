import { notFound } from "next/navigation";
import { ApplyPage } from "@/components/apply-page";
import { IS_V2 } from "@/lib/config";

export const metadata = { title: "Apply for an expert badge" };

export default function Page() {
  if (!IS_V2) notFound();
  return <ApplyPage />;
}
