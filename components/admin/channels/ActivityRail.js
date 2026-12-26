import { PanelRightClose } from "lucide-react";
import { formatDateTime } from "@/lib/channel-ui.mjs";

export default function ActivityRail({ log, report, onClear, onHide }) {
  return (
    <aside id="activity-panel" className="min-w-0 scroll-mt-20 self-start rounded-xl border border-border bg-surface xl:sticky xl:top-20 xl:order-2">
      <div className="flex items-center justify-between gap-2 border-b border-border pl-3">
        <h2 className="font-bold">Activity &amp; report</h2>
        <button type="button" onClick={onHide} className="inline-flex min-h-11 items-center gap-1 px-3 text-sm font-semibold"><PanelRightClose size={16} />Hide</button>
      </div>
      <div className="max-h-[50vh] overflow-y-auto p-3 text-sm xl:max-h-[70vh]">
        <ul className="space-y-2">
          {log.map((entry, i) => <li key={i} className="break-words"><span className="text-xs text-muted">{formatDateTime(entry.at)} </span>{entry.text}</li>)}
          {!log.length && <li className="text-muted">No activity in this browser yet.</li>}
        </ul>
        {log.length > 0 && <button type="button" onClick={onClear} className="min-h-11 text-xs text-muted underline">Clear activity</button>}
        <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Scan report</summary>
          <dl>{report.rows.map(([name, value]) => <div key={name} className="flex justify-between gap-2"><dt className="text-muted">{name}</dt><dd>{value}</dd></div>)}</dl>
          {report.errors.map((error, i) => <p key={i} className="mt-1 break-words text-xs text-amber-500">{error}</p>)}
        </details>
      </div>
    </aside>
  );
}
