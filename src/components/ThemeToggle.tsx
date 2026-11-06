"use client";

// Alterna entre claro (padrão) e escuro. O ícone certo aparece só por CSS (classe .dark no <html>),
// então não há diferença entre o HTML do servidor e o do navegador.
export function ThemeToggle() {
  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("tema", dark ? "escuro" : "claro");
    } catch {
      // navegação privada sem armazenamento: vale só para esta página
    }
  }
  return (
    <button type="button" onClick={toggle} aria-label="Alternar modo escuro" title="Alternar modo escuro"
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-emerald-300">
      {/* Lua no tema claro, sol no escuro */}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 dark:hidden" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="hidden h-5 w-5 dark:block" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
}
