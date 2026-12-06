import { useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type { AssuntoRecord, DestinoRecord, SiglaRecord } from '../types.ts';
import { normalizeText, searchAssuntos } from '../utils/search.ts';

interface SiglasViewProps {
  siglas: SiglaRecord[];
  assuntos: AssuntoRecord[];
  destinos: DestinoRecord[];
  onFilterBySector: (sector: string) => void;
}

export function SiglasView({
  siglas,
  assuntos,
  destinos,
  onFilterBySector,
}: SiglasViewProps) {
  const [query, setQuery] = useState('');
  const [expandedSiglaId, setExpandedSiglaId] = useState<string | null>(null);

  const filteredSiglas = useMemo(() => {
    const norm = normalizeText(query);
    if (!norm) return siglas;
    return siglas.filter((item) => {
      const blob = normalizeText(`${item.sigla} ${item.significado}`);
      return blob.includes(norm);
    });
  }, [query, siglas]);

  const getLinkedSubjects = (siglaText: string) =>
    searchAssuntos('', assuntos, siglas, destinos, siglaText);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-blue-700">Dicionário Institucional</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            SIGNIFICADO DAS SIGLAS
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pesquise por sigla ou nome do setor para consultar o significado e os documentos vinculados.
          </p>
        </div>
        <div className="text-sm text-slate-600">
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            {filteredSiglas.length}
          </span>{' '}
          {filteredSiglas.length === 1 ? 'sigla exibida' : 'siglas exibidas'}
        </div>
      </div>

      {/* Independent Acronym Search */}
      <div className="relative max-w-xl">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Pesquisar sigla ou significado (ex.: DGP, GCG, Corregedoria, Saúde)..."
          aria-label="Pesquisar sigla ou significado"
          className="w-full bg-white border border-slate-200 rounded-lg pl-10 pr-20 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 rounded-md"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Limpar
          </button>
        )}
      </div>

      {filteredSiglas.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">
            Nenhuma sigla encontrada para "{query}".
          </p>
          <p className="text-xs text-slate-500">
            Caso seja uma nova sigla institucional, ela pode ser cadastrada na área de Administração.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0B1F3A] text-white text-xs font-semibold uppercase tracking-wide">
                  <th className="py-3.5 px-5 w-52">SIGLA</th>
                  <th className="py-3.5 px-5">SIGNIFICADO</th>
                  <th className="py-3.5 px-5 w-48 text-right">Documentos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredSiglas.map((item) => {
                  const linked = getLinkedSubjects(item.sigla);
                  const isExpanded =
                    expandedSiglaId === item.id ||
                    (query.trim().length > 0 && filteredSiglas.length <= 2);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors align-top">
                      <td className="py-4 px-5 font-mono font-bold text-[#0B1F3A] whitespace-nowrap">
                        {item.sigla}
                      </td>
                      <td className="py-4 px-5">
                        <p className="font-medium text-slate-900">{item.significado}</p>

                        {isExpanded && linked.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-200 space-y-1.5">
                            <p className="text-xs font-semibold text-blue-700">
                              Assuntos destinados a {item.sigla} ({linked.length}):
                            </p>
                            <ul className="space-y-1 text-xs text-slate-700">
                              {linked.map((match) => (
                                <li key={match.item.id} className="flex items-baseline gap-2">
                                  <span className="font-mono tabular-nums text-slate-400">
                                    {match.item.ord}
                                  </span>
                                  <span>{match.item.assunto}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        {linked.length > 0 ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSiglaId((prev) =>
                                  prev === item.id ? null : item.id
                                )
                              }
                              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                            >
                              {isExpanded ? 'Ocultar' : `Listar (${linked.length})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => onFilterBySector(item.sigla)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                            >
                              Abrir
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Sem vínculos diretos</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
