// Esqueleto com a forma da pagina: cabecalho e tres blocos.
export default function Carregando() {
  return (
    <div role="status" aria-label="Carregando" className="flex flex-col gap-8">
      <div className="flex flex-col gap-3 border-b-2 border-linha-2 pb-4">
        <div className="h-12 w-2/3 animate-pulse rounded-ceap bg-linha-2" />
        <div className="h-6 w-1/2 animate-pulse rounded-ceap bg-linha" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-44 animate-pulse rounded-ceap bg-branco" />
      ))}
    </div>
  );
}
