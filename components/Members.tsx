"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { Member } from "@/lib/members";
import { useDialog } from "./useDialog";

export function Members({ members }: { members: Member[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <section id="committee" className="bg-canvas">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-sm font-medium tracking-widest text-accent uppercase">The Committee</p>
            <h2 className="mt-3 font-display text-3xl md:text-4xl text-fg leading-tight">
              Six members. Six portfolios. One policy decision.
            </h2>
          </div>
          <p className="md:max-w-md text-fg-muted/75">
            Every member holds a distinct analytical mandate. Together, they cover the
            full macroeconomic landscape that feeds into every rate decision.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {members.map((m, idx) => (
            <article
              key={m.name}
              className="group relative flex flex-col rounded-xl bg-surface shadow-card overflow-hidden border border-fg/5 hover:border-accent/40 hover:-translate-y-0.5 focus-within:border-accent transition"
            >
              <div className="relative aspect-square w-full bg-ink-900">
                <Image
                  src={m.photo}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 200px"
                  className="object-cover object-[center_15%] group-hover:scale-[1.04] transition-transform duration-500"
                />
                <div className="absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-ink-900/90 via-ink-900/40 to-transparent" />
              </div>

              <div className="p-2.5">
                <h3 className="font-display text-sm text-fg leading-tight sm:truncate">
                  <button
                    type="button"
                    onClick={() => setOpenIdx(idx)}
                    aria-haspopup="dialog"
                    className="text-left after:absolute after:inset-0 after:rounded-xl focus:outline-none"
                  >
                    {m.name}
                  </button>
                </h3>
                <p className="mt-0.5 text-[11px] text-accent font-medium leading-snug line-clamp-2">{m.role}</p>
                <p aria-hidden className="mt-2 text-[11px] font-medium text-accent inline-flex items-center gap-0.5">
                  View profile
                  <svg className="h-2.5 w-2.5" viewBox="0 0 20 20" fill="currentColor"><path d="M7 5l5 5-5 5V5z" /></svg>
                </p>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-8 text-sm">
          <Link href="/committee" className="font-medium text-accent hover:text-accent-strong">
            Past batches and role history <span aria-hidden>→</span>
          </Link>
        </p>
      </div>

      {openIdx !== null && members[openIdx] && (
        <MemberModal member={members[openIdx]} onClose={() => setOpenIdx(null)} />
      )}
    </section>
  );
}

function MemberModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const panelRef = useDialog<HTMLDivElement>(onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-ink-900/70 backdrop-blur-xs p-0 md:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full md:max-w-2xl max-h-[92vh] overflow-hidden rounded-t-2xl md:rounded-2xl bg-surface shadow-2xl flex flex-col md:flex-row"
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-title"
      >
        <div className="relative w-full md:w-2/5 aspect-[4/3] max-h-[40vh] md:max-h-none md:aspect-auto bg-ink-900 shrink-0">
          <Image
            src={member.photo}
            alt={`Portrait of ${member.name}`}
            fill
            sizes="(max-width: 768px) 100vw, 320px"
            className="object-cover object-[center_15%]"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-widest text-accent uppercase">{member.rbiEquivalent}</p>
              <h2 id="member-title" className="mt-1 font-display text-2xl text-fg leading-tight">{member.name}</h2>
              <p className="mt-1 text-accent font-medium">{member.role}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-full bg-fg/5 hover:bg-fg/10 text-fg-muted"
              aria-label="Close"
            >
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M5.7 4.3L4.3 5.7 8.6 10l-4.3 4.3 1.4 1.4L10 11.4l4.3 4.3 1.4-1.4L11.4 10l4.3-4.3-1.4-1.4L10 8.6 5.7 4.3z" />
              </svg>
            </button>
          </div>

          <p className="mt-3 text-xs uppercase tracking-wider text-fg-muted/70">
            Focus: <span className="text-fg-muted/85 normal-case tracking-normal">{member.focus}</span>
          </p>

          <p className="mt-5 text-fg-muted/80 leading-relaxed text-sm">{member.bio}</p>

          {member.message && (
            <div className="mt-6 pt-6 border-t border-fg/5">
              <p className="text-xs uppercase tracking-widest text-accent">Message to the Community</p>
              <blockquote className="mt-3 rounded-lg bg-accent/5 border-l-4 border-accent px-4 py-3 text-sm text-fg-muted/85 italic leading-relaxed">
                &ldquo;{member.message}&rdquo;
              </blockquote>
            </div>
          )}

          {member.linkedin && (
            <div className="mt-6 pt-6 border-t border-fg/5">
              <a
                href={member.linkedin}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-md bg-[#0a66c2] hover:bg-[#0958ab] text-white px-3.5 py-2 text-xs font-medium transition"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.37V9h3.41v1.56h.05c.47-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0z" />
                </svg>
                View LinkedIn profile
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
