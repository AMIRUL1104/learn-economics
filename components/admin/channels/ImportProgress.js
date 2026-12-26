import { Check } from "lucide-react";

const STEPS = ["Fetch", "Analyze", "Review", "Publish"];
const arrow = { clipPath: "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)" };

export default function ImportProgress({ step, message }) {
  return (
    <section aria-label="Progress">
      <p className="text-sm font-semibold sm:hidden">Step {step + 1} of 4: {STEPS[step]}</p>
      <ol className="hidden gap-1 rounded-xl border border-border bg-surface p-1 text-sm font-semibold sm:flex">
        {STEPS.map((name, i) => (
          <li key={name} aria-current={i === step ? "step" : undefined} style={arrow}
            className={`flex h-11 flex-1 items-center gap-2 rounded-l-lg px-3 ${i === step ? "bg-accent text-white" : "bg-bg text-muted"}`}>
            <span className={`grid h-6 w-6 place-items-center rounded-full text-xs ${i < step ? "bg-accent text-white" : i === step ? "bg-white text-accent" : "border border-border"}`}>{i < step ? <Check size={14} /> : i + 1}</span>
            {name}
          </li>
        ))}
      </ol>
      <p role="status" className="mt-2 break-words text-sm text-muted">{message}</p>
    </section>
  );
}
