"use client";
import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
export default function Row({ children }) {
  const r = useRef();
  const go = (d) => r.current.scrollBy({ left: d * r.current.clientWidth * 0.8, behavior: "smooth" });
  const b = "absolute top-1/3 hidden h-10 w-10 place-items-center rounded-full border border-border bg-surface shadow-lg md:grid";
  return (
    <div className="relative">
      <div ref={r} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{children}</div>
      <button onClick={() => go(-1)} aria-label="Scroll left" className={`${b} -left-3`}><ChevronLeft size={20} /></button>
      <button onClick={() => go(1)} aria-label="Scroll right" className={`${b} -right-3`}><ChevronRight size={20} /></button>
    </div>
  );
}
