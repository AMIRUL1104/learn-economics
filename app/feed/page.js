import { MessageSquareText } from "lucide-react";

export default function FeedPage() {
  return (
    <section className="mx-auto flex min-h-[50vh] max-w-2xl flex-col items-center justify-center text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-surface text-accent">
        <MessageSquareText size={28} />
      </div>
      <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-accent">Coming Soon</p>
      <h1 className="text-3xl font-bold">The student Feed is on its way</h1>
      <p className="mt-3 max-w-xl text-muted">
        In an upcoming version, students will be able to share study notes, write and share economics blogs, and post economics-related discussions.
      </p>
    </section>
  );
}
