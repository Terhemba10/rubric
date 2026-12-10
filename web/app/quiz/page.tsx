import { notFound } from "next/navigation";
import { QuizPage } from "@/components/quiz-page";
import { IS_V2 } from "@/lib/config";

export default function Page() {
  if (!IS_V2) notFound();
  return <QuizPage />;
}
