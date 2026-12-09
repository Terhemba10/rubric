import { notFound } from "next/navigation";
import { ReviewPage } from "@/components/review-queue";
import { IS_V2 } from "@/lib/config";

export default function Page() {
  if (!IS_V2) notFound();
  return <ReviewPage />;
}
