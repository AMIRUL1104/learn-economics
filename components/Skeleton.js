import { Grid } from "./Cards";

const bar = "rounded bg-border motion-safe:animate-pulse";

export function CardSkeletons({ kind = "classes", count = 8 }) {
  return (
    <Grid kind={kind}>
      {Array.from({ length: count }, (_, i) => kind === "channels" || kind.endsWith("subjects") ? (
        <div key={i} className={`${bar} ${kind.endsWith("subjects") ? "aspect-video rounded-2xl" : "h-20 rounded-2xl"}`} />
      ) : (
        <div key={i} className="min-w-0">
          <div className={`${bar} aspect-video rounded-xl`} />
          <div className={`${bar} mt-3 h-4`} />
          <div className={`${bar} mt-2 h-3 w-2/3`} />
          <div className={`${bar} mt-2 h-3 w-1/2`} />
        </div>
      ))}
    </Grid>
  );
}

export function PageSkeleton({ sections = [{ kind: "classes" }], banner = false }) {
  return (
    <div role="status" aria-label="Loading content" className="space-y-10">
      {sections.map((section, i) => (
        <section key={i}>
          <div className={`${bar} mb-4 ${banner && !i ? "h-28 rounded-2xl" : "h-7 w-40"}`} />
          <CardSkeletons {...section} />
        </section>
      ))}
    </div>
  );
}

export const HOME_SECTIONS = [{ kind: "home-subjects", count: 8 }, { kind: "playlists", count: 4 }, { kind: "classes", count: 8 }];
