import { notFound } from "next/navigation";
import { PostPage } from "@/components/post-page";
import { IS_V2 } from "@/lib/config";

export default function Page() {
  if (!IS_V2) notFound();
  return <PostPage />;
}
