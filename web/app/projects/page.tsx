import { notFound } from "next/navigation";
import { ProjectsPage } from "@/components/projects-page";
import { IS_V2 } from "@/lib/config";

export default function Page() {
  if (!IS_V2) notFound();
  return <ProjectsPage />;
}
