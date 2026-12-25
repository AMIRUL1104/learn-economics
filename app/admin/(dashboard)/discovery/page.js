import Link from "next/link";
import { DISCOVERY_DISABLED_MESSAGE } from "@/lib/features.mjs";

export default function AdminDiscoveryPage() {
  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <h1 className="text-2xl font-bold">AI Discovery is off</h1>
      <p className="mt-2 text-sm text-muted">{DISCOVERY_DISABLED_MESSAGE} Previously staged items are kept in the database.</p>
      <Link href="/admin/channels" className="mt-4 inline-block font-semibold text-accent">Go to Channels →</Link>
    </section>
  );
}
