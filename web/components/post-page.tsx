"use client";

import { PostTask } from "./post-form";
import { Footer, PageHeader } from "./ui";

export function PostPage() {
  return (
    <>
      <PageHeader walletBar title="Post a task" intro="Ask the jury a question. You fund the reward; the owner reviews the task before any rater sees it." />
      <PostTask />
      <Footer />
    </>
  );
}
