import { formatDateTime } from "@/lib/format";
import { chip, popoverBox } from "@/lib/ui";

// O que é cada fonte, em uma frase. Rascunho: revisar com o copywriter.
const SOURCE_INFO: Record<string, string> = {
  osm: "Mapa colaborativo e aberto, editado por voluntários. Não é verificado pelo estabelecimento.",
  wikidata: "Base de dados aberta da Wikimedia, editada por voluntários.",
  wikipedia: "Enciclopédia colaborativa. O texto é usado sob a licença CC BY-SA 4.0.",
  wikimedia_commons: "Acervo de fotos com licença livre. Autor e licença aparecem junto da foto.",
  owner: "Informado pelo próprio estabelecimento, depois de reivindicar o cadastro.",
  manual: "Incluído pela equipe do PertoDali.",
};

// P7. Selo da fonte que abre um balão curto ao toque (atributo popover: fecha com Esc ou toque fora, sem JS).
export function SourceBadge({ id, integrationId, name, discoveredAt, checkedAt }: { id: string; integrationId: string; name: string; discoveredAt: string; checkedAt: string }) {
  const pop = `fonte-${id}`;
  return (
    <>
      <button type="button" popoverTarget={pop} className={`${chip} cursor-pointer font-medium`}>
        {name}
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 opacity-70">
          <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 7v4.5M8 4.6v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <div id={pop} popover="auto" className={popoverBox}>
        <p className="font-semibold text-foreground">{name}</p>
        <p className="mt-1">{SOURCE_INFO[integrationId] ?? "Fonte externa registrada pelo PertoDali."}</p>
        <p className="mt-1 text-zinc-500">Encontrado em {formatDateTime(discoveredAt)}. Última consulta em {formatDateTime(checkedAt)}.</p>
      </div>
    </>
  );
}
