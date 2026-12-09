import { notFound } from "next/navigation";
import { MyRequestsPage } from "@/components/my-requests";
import { IS_V2 } from "@/lib/config";

export default function Page() {
  if (!IS_V2) notFound();
  return <MyRequestsPage />;
}
