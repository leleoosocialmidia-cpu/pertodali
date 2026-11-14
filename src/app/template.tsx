import { ViewTransition } from "react";

// P1. O template remonta só quando muda a página (não com filtros na URL nem com router.refresh):
// a página antiga sai e a nova entra com um crossfade curto (classes "pagina" em globals.css).
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="pagina" exit="pagina" default="none">
      {children}
    </ViewTransition>
  );
}
