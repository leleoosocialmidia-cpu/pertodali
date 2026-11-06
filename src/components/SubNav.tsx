"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Abas de seção (conta, admin) com a página atual marcada em verde (cor estrutural).
// No celular, o esmaecido à direita indica mais abas; o pr-10 deixa a última sair dele ao rolar até o fim.
export function SubNav({ label, links, badges = {} }: { label: string; links: readonly (readonly [string, string])[]; badges?: Record<string, ReactNode> }) {
  const path = usePathname();
  const root = links[0]?.[0];
  return (
    <nav aria-label={label} className="-mx-1 flex snap-x scroll-px-1 gap-1 overflow-x-auto rounded-2xl bg-zinc-100 p-1 text-sm [mask-image:linear-gradient(to_right,black_90%,transparent)] max-sm:pr-10 sm:[mask-image:none] dark:bg-zinc-900">
      {links.map(([href, text]) => {
        const active = href === root ? path === href : path === href || path.startsWith(href + "/");
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 snap-start items-center rounded-xl px-4 font-medium ${active ? "bg-emerald-700 text-white shadow-sm" : "text-zinc-700 hover:bg-white hover:text-emerald-800 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-emerald-300"}`}>
            {text}
            {badges[href]}
          </Link>
        );
      })}
    </nav>
  );
}
