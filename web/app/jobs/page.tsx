import { notFound } from "next/navigation";
import { JobsBoard } from "@/components/jobs-board";
import { IS_V2 } from "@/lib/config";

export default function Jobs() {
  if (!IS_V2) notFound();
  return <JobsBoard />;
}
