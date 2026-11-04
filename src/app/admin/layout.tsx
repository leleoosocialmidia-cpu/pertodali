import { SubNav } from "@/components/SubNav";

const LINKS = [
  ["/admin", "Visão geral"],
  ["/admin/catalogo", "Catálogo e cadastros"],
  ["/admin/reivindicacoes", "Reivindicações"],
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
      <SubNav label="Administração" links={LINKS} />
      {children}
    </div>
  );
}
