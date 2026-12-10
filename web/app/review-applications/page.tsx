import { notFound } from "next/navigation";
import { ReviewApplications } from "@/components/review-applications";
import { IS_V2 } from "@/lib/config";

export const metadata = { title: "Review applications", robots: { index: false } };

export default function Page() {
  if (!IS_V2) notFound();
  return <ReviewApplications />;
}
