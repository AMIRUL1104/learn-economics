"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GUIDE } from "@/lib/admin-guide.mjs";

export default function GuideContent() {
  const [lang, setLang] = useState("en");
  useEffect(() => { try { if (localStorage.getItem("le:guide-lang") === "bn") setLang("bn"); } catch {} }, []);
  const choose = (next) => { setLang(next); try { localStorage.setItem("le:guide-lang", next); } catch {} };
  const t = GUIDE[lang];
  return (
    <article lang={lang} className="max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <div role="group" aria-label="Guide language" className="flex gap-2">
          {[["en", "English"], ["bn", "বাংলা"]].map(([key, label]) => (
            <button key={key} type="button" lang={key} aria-pressed={lang === key} onClick={() => choose(key)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${lang === key ? "border-accent bg-accent text-white" : "border-border"}`}>{label}</button>
          ))}
        </div>
      </div>
      <nav aria-label={t.contents} className="flex flex-wrap gap-2 text-sm">
        {t.sections.map((s) => <a key={s.id} href={`#${s.id}`} className="rounded-full border border-border px-3 py-1.5">{s.title}</a>)}
      </nav>
      {t.sections.map((s) => (
        <section key={s.id} id={s.id} className="scroll-mt-20 rounded-xl border border-border bg-surface p-4">
          <h2 className="text-lg font-bold">{s.title}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">{s.points.map((point) => <li key={point}>{point}</li>)}</ul>
          <Link href={s.href} className="mt-3 inline-block text-sm font-semibold text-accent">{t.open} →</Link>
        </section>
      ))}
    </article>
  );
}
