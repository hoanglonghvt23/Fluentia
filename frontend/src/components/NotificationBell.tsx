"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type Notice = { id: string; tone: "warn" | "info"; text: string; href: string };

// Chuông thông báo cạnh biểu tượng người dùng: số đỏ là số thông báo đang còn hiệu lực.
export function NotificationBell({ notices, labels }: { notices: Notice[]; labels: { title: string; empty: string } }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        className="avatar relative"
        aria-expanded={open}
        aria-label={`${labels.title} (${notices.length})`}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z" />
          <path d="M10 21h4" />
        </svg>
        {notices.length > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[var(--bad)] px-1 text-xs font-semibold leading-5 text-[var(--background)]">
            {notices.length}
          </span>
        )}
      </button>
      {open && (
        <div className="menu-panel !w-72">
          <p className="mb-2 font-medium">{labels.title}</p>
          {notices.length === 0 ? (
            <p className="muted text-sm">{labels.empty}</p>
          ) : (
            <ul className="flex max-h-80 flex-col gap-2 overflow-auto">
              {notices.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => setOpen(false)}
                    className={`block break-words rounded-lg border p-2 text-sm ${n.tone === "warn" ? "border-[var(--bad)]" : "border-[var(--line)]"}`}
                  >
                    {n.text}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
