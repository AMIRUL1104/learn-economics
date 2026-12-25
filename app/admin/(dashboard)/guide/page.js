import Link from "next/link";

export const metadata = { title: "Admin Guide" };

const SECTIONS = [
  ["channels", "Add channels and bulk JSON import", "/admin/channels", [
    "Open Channels, then Add / Import Channels (JSON). Paste one object or an array, at most 25 channels at a time.",
    "Every row needs a title, plus a channelId (UC…), an @handle or a channel URL. Names alone are never searched on YouTube.",
    "The title must match the YouTube channel title closely, a given handle must match too, and a teacherId must belong to an existing teacher. Mismatched rows are not saved.",
    "channelId, handle, url, title, teacherId and notes must be text. tags must be a list of text.",
    "Channels already added, or listed twice in the same paste, are rejected. Fix the listed errors before saving, then read the per-row report.",
  ]],
  ["import", "Import all, one or several playlists", "/admin/channels", [
    "Import All Playlists stages every public playlist of the channel. Nothing is live until you publish.",
    "For one or several playlists, tick only those, then use Analyze Selected and Approve & Publish.",
    "To add a single playlist without a channel, use All Playlists, then New Playlist, with its YouTube playlist URL.",
    "Reopening a channel uses saved data. Force Refresh / Re-scan asks YouTube again: it adds new playlists and re-fetches unanalyzed or failed ones.",
  ]],
  ["actions", "Include, Reuse Notes, Skip", "/admin/channels", [
    "Include publishes the video in this playlist.",
    "Reuse Notes is offered for videos already in the database. It publishes the video and copies the existing notes, infographics, description and tags.",
    "Skip leaves the video out of this import only (saved in skippedYtIds). It never deletes a live video.",
    "Skip All Already in DB applies to the ticked playlists, or to all shown playlists if none are ticked. Reuse Notes choices are kept.",
  ]],
  ["overlaps", "Already in DB and publish blockers", "/admin/channels", [
    "Already in DB is a warning. Included duplicates are added again unless you skip them.",
    "Publishing is blocked by: no subject, no chapter grouping, every video skipped, no video assigned to a chapter, or a chapter without a real title.",
    "It is also stopped if duplicates or rejected videos changed since staging. Review the item and publish again.",
    "Use the fix button next to the reason: Skip All Duplicates, Generate Chapter Titles with AI, Analyze or Open Review.",
  ]],
  ["review", "Subject, chapter names and review", "/admin/playlists", [
    "Confirm the subject first (a suggestion is never applied by itself), then Analyze.",
    "Labels such as Chapter 1 or Group 1 are admin previews and are never published as titles.",
    "Use AI Chapter Title when a title is missing, then check it. Publishing confirms the suggestion.",
    "Videos are grouped under chapter headers. Move a video with its chapter menu; unassigned videos go to a hidden draft playlist.",
  ]],
  ["recovery", "Live updates and safe recovery", "/admin", [
    "Sidebar counts and reports refresh after publishing, editing and skipping.",
    "Channel, status filter, search and open item are kept in the URL, so reload and Back/Forward restore them.",
    "Unsaved review drafts are kept in this browser tab only. Closing the tab loses them; saved choices are in the database.",
    "If processing is paused or fails (quota or AI limits), reopen the channel and press Resume processing after the time shown.",
  ]],
];

export default function GuidePage() {
  return (
    <article className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Admin Guide</h1>
      <nav aria-label="Guide contents" className="flex flex-wrap gap-2 text-sm">
        {SECTIONS.map(([id, title]) => <a key={id} href={`#${id}`} className="rounded-full border border-border px-3 py-1.5">{title}</a>)}
      </nav>
      {SECTIONS.map(([id, title, href, points]) => (
        <section key={id} id={id} className="scroll-mt-20 rounded-xl border border-border bg-surface p-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">{points.map((point) => <li key={point}>{point}</li>)}</ul>
          <Link href={href} className="mt-3 inline-block text-sm font-semibold text-accent">Open this area →</Link>
        </section>
      ))}
    </article>
  );
}
