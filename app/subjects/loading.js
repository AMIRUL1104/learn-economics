import { PageSkeleton } from "@/components/Skeleton";

export default function Loading() {
  return <PageSkeleton sections={[{ kind: "subjects", count: 15 }]} />;
}
