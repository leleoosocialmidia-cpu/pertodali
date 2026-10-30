import Link from "next/link";

const LINKS = [
  ["/admin", "Visão geral"],
  ["/admin/catalogo", "Catálogo e cadastros"],
  ["/admin/duplicidades", "Duplicidades"],
  ["/admin/fontes", "Fontes e coletas"],
  ["/admin/monetizacao", "Monetização"],
  ["/admin/avaliacoes", "Avaliações"],
  ["/admin/pesquisas", "Pesquisas"],
  ["/admin/usuarios", "Usuários"],
] as const;

// Navegação apenas; cada página confere o papel de admin no servidor (requireAdmin).
export default function Layout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      <nav aria-label="Administração" className="flex flex-wrap gap-1 border-b border-zinc-200 pb-2 text-sm dark:border-zinc-800">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-md px-3 py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800">{label}</Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
