import { useMemo, useState } from 'react';
import { ArrowDownUp, Check, Copy, Search, X } from 'lucide-react';
import type { AssuntoRecord, DestinoRecord, SiglaRecord } from '../types.ts';
import {
  formatCopyText,
  normalizeText,
  parseOrdNumber,
  resolveDestinoSignificado,
} from '../utils/search.ts';

interface AllSubjectsViewProps {
  assuntos: AssuntoRecord[];
  siglas: SiglaRecord[];
  destinos: DestinoRecord[];
  onFilterBySector: (sector: string) => void;
}

type SortField = 'ord' | 'assunto' | 'destino';
type SortDirection = 'asc' | 'desc';

export function AllSubjectsView({
  assuntos,
  siglas,
  destinos,
  onFilterBySector,
}: AllSubjectsViewProps) {
  const [sortField, setSortField] = useState<SortField>('ord');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [filterText, setFilterText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const processed = useMemo(() => {
    const normFilter = normalizeText(filterText);
    const filtered = normFilter
      ? assuntos.filter((item) => {
          const res = resolveDestinoSignificado(item.destino, siglas, destinos);
          const blob = normalizeText(
            `${item.ord} ${item.assunto} ${item.destino} ${res.significado || ''} ${item.observacoes} ${item.palavrasChave.join(' ')}`
          );
          return blob.includes(normFilter);
        })
      : assuntos;

    return [...filtered]
      .map((item) => ({
        item,
        resolution: resolveDestinoSignificado(item.destino, siglas, destinos),
      }))
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'ord') {
          cmp = parseOrdNumber(a.item.ord) - parseOrdNumber(b.item.ord);
        } else if (sortField === 'assunto') {
          cmp = a.item.assunto.localeCompare(b.item.assunto, 'pt-BR', {
            sensitivity: 'base',
          });
        } else {
          cmp = a.item.destino.localeCompare(b.item.destino, 'pt-BR', {
            sensitivity: 'base',
          });
        }
        return sortDirection === 'asc' ? cmp : -cmp;
      });
  }, [assuntos, destinos, filterText, siglas, sortDirection, sortField]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-blue-700">Catálogo Completo</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            TODOS OS ASSUNTOS
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Relação integral de documentos e processos cadastrados ({processed.length}{' '}
            <span className="font-mono tabular-nums">
              {processed.length === 1 ? 'registro' : 'registros'}
            </span>
            ).
          </p>
        </div>

        {/* Sort Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 mr-1">Ordenar por:</span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => handleSort('ord')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                sortField === 'ord'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Numeração
              {sortField === 'ord' && (
                <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleSort('assunto')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                sortField === 'assunto'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Alfabética
              {sortField === 'assunto' && (
                <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleSort('destino')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                sortField === 'destino'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Destino
              {sortField === 'destino' && (
                <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Table Filter Bar */}
      <div className="relative max-w-md">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filtrar na tabela por assunto, ordem ou destino..."
          aria-label="Filtrar tabela de assuntos"
          className="w-full bg-white border border-slate-200 rounded-lg pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {filterText && (
          <button
            type="button"
            onClick={() => setFilterText('')}
            aria-label="Limpar filtro"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {processed.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
          Nenhum assunto encontrado para o filtro informado.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0B1F3A] text-white text-xs font-semibold uppercase tracking-wide">
                  <th className="py-3.5 px-4 w-24">Ordem</th>
                  <th className="py-3.5 px-4">Assunto</th>
                  <th className="py-3.5 px-4 w-64">Destino</th>
                  <th className="py-3.5 px-4">Observações</th>
                  <th className="py-3.5 px-4 w-20 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {processed.map(({ item, resolution }) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50 transition-colors align-top"
                  >
                    <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-slate-700">
                      {item.ord}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-900">
                      {item.assunto}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          onFilterBySector(resolution.matchedSigla || item.destino)
                        }
                        title="Clique para visualizar todos os assuntos deste setor"
                        className="text-left font-mono font-semibold text-blue-700 hover:text-blue-900 hover:underline transition-colors"
                      >
                        {item.destino}
                      </button>
                      {resolution.significado && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          {resolution.significado}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {item.observacoes || (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(item.id, formatCopyText(item, resolution))
                        }
                        title="Copiar informações do documento"
                        className="inline-flex items-center justify-center p-2 text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 rounded-md transition-colors"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-4 h-4 text-emerald-700" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive List */}
          <div className="md:hidden divide-y divide-slate-200">
            {processed.map(({ item, resolution }) => (
              <div key={item.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-500">
                    Ordem {item.ord}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(item.id, formatCopyText(item, resolution))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 rounded-md"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm font-semibold text-slate-900">{item.assunto}</p>
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onFilterBySector(resolution.matchedSigla || item.destino)
                    }
                    className="text-sm font-mono font-bold text-blue-700 hover:underline text-left"
                  >
                    Destino: {item.destino}
                  </button>
                  {resolution.significado && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      {resolution.significado}
                    </p>
                  )}
                </div>
                {item.observacoes && (
                  <p className="text-xs text-slate-700 bg-blue-50 border border-blue-200 rounded-md p-2.5">
                    <strong>Observações:</strong> {item.observacoes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
