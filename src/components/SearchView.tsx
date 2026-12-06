import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  FileText,
  Filter,
  Info,
  Search,
  X,
} from 'lucide-react';
import type { AssuntoRecord, DestinoRecord, SiglaRecord } from '../types.ts';
import {
  formatCopyText,
  getSearchSuggestions,
  searchAssuntos,
} from '../utils/search.ts';

interface SearchViewProps {
  assuntos: AssuntoRecord[];
  siglas: SiglaRecord[];
  destinos: DestinoRecord[];
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  sectorFilter: string | null;
  onSectorFilterChange: (sector: string | null) => void;
  onNavigateToAll: () => void;
  onNavigateToSiglas: () => void;
}

const QUICK_TOPICS = [
  'Férias',
  'Diária',
  'Licença Saúde',
  'RENNE / Pagadoria',
  'Reserva / Reforma',
  'Mapa de Força',
  'IPM / Sindicância',
];

export function SearchView({
  assuntos,
  siglas,
  destinos,
  searchQuery,
  onSearchQueryChange,
  sectorFilter,
  onSectorFilterChange,
  onNavigateToAll,
  onNavigateToSiglas,
}: SearchViewProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasActiveSearch = searchQuery.trim().length > 0 || Boolean(sectorFilter);

  const results = useMemo(() => {
    if (!hasActiveSearch) return [];
    return searchAssuntos(searchQuery, assuntos, siglas, destinos, sectorFilter);
  }, [assuntos, destinos, hasActiveSearch, searchQuery, sectorFilter, siglas]);

  const suggestions = useMemo(
    () => getSearchSuggestions(searchQuery, assuntos, siglas),
    [assuntos, searchQuery, siglas]
  );

  const handleClear = () => {
    onSearchQueryChange('');
    onSectorFilterChange(null);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard fallback ignored gracefully
    }
  };

  const handleSelectQuickTopic = (topic: string) => {
    if (topic === 'RENNE / Pagadoria') {
      onSearchQueryChange('RENNE');
    } else if (topic === 'Licença Saúde') {
      onSearchQueryChange('Saúde');
    } else if (topic === 'Reserva / Reforma') {
      onSearchQueryChange('Reserva');
    } else if (topic === 'IPM / Sindicância') {
      onSearchQueryChange('IPM');
    } else {
      onSearchQueryChange(topic);
    }
    setShowSuggestions(false);
  };

  return (
    <div className="space-y-8">
      {/* Institutional Hero & Search Focus */}
      <section className="rounded-xl bg-[#0B1F3A] text-white border border-[#16345C] px-6 py-8 sm:px-10 sm:py-10">
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <p className="text-xs sm:text-sm font-medium tracking-wide text-blue-200">
            Comando de Policiamento do Interior – CPI
          </p>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
            DESTINO DE DOCUMENTOS – CPI
          </h1>
          <p className="text-sm sm:text-base text-slate-200 max-w-2xl mx-auto">
            Sistema de Consulta e Orientação de Tramitação Documental.
          </p>
        </div>

        {/* Central Prominent Search Input */}
        <div className="max-w-3xl mx-auto mt-7 relative">
          <div className="relative flex items-center">
            <Search
              className="w-5 h-5 text-slate-400 absolute left-4 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onSearchQueryChange(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => {
                setTimeout(() => setShowSuggestions(false), 180);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setShowSuggestions(false);
                }
              }}
              placeholder="Digite o assunto do documento, a finalidade ou o destino desejado..."
              aria-label="Pesquisar assunto, finalidade ou destino do documento"
              className="w-full bg-white text-slate-900 placeholder:text-slate-400 rounded-lg pl-12 pr-24 py-4 text-sm sm:text-base border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {(searchQuery || sectorFilter) && (
              <button
                type="button"
                onClick={handleClear}
                className="absolute right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Limpar
              </button>
            )}
          </div>

          {/* Live Autocomplete Suggestions */}
          {showSuggestions && suggestions.length > 0 && (
            <div
              role="listbox"
              aria-label="Sugestões de pesquisa"
              className="absolute z-20 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden divide-y divide-slate-100"
            >
              {suggestions.map((sug, idx) => (
                <button
                  key={`${sug.label}-${idx}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSearchQueryChange(sug.query);
                    setShowSuggestions(false);
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-blue-50 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {sug.label}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{sug.sublabel}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          {/* Quick Topic Buttons */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs text-blue-200 mr-1">Consultas rápidas:</span>
            {QUICK_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => handleSelectQuickTopic(topic)}
                className="px-3 py-1.5 text-xs font-medium text-blue-100 bg-white/10 hover:bg-white/20 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {topic}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Active Sector Filter Bar */}
      {sectorFilter && (
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center gap-2.5 text-sm text-[#0B1F3A]">
            <Filter className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
            <span>
              Exibindo documentos vinculados ao setor:{' '}
              <strong className="font-mono font-semibold">{sectorFilter}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSectorFilterChange(null)}
            className="px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Remover filtro de setor
          </button>
        </div>
      )}

      {/* Search Results or Initial Guidance */}
      {!hasActiveSearch ? (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <p className="text-xs font-medium text-blue-700">Base Institucional</p>
            <h2 className="text-lg font-semibold text-slate-900">
              <span className="font-mono tabular-nums">{assuntos.length}</span> assuntos cadastrados
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Pesquise pelo nome do documento, palavras-chave, finalidade ou sigla do setor de destino.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onNavigateToAll}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900 transition-colors"
              >
                Ver tabela completa
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <p className="text-xs font-medium text-blue-700">Dicionário de Setores</p>
            <h2 className="text-lg font-semibold text-slate-900">
              <span className="font-mono tabular-nums">{siglas.length}</span> siglas catalogadas
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Consulte o significado completo de cada diretoria, comando, seção ou órgão de destino.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onNavigateToSiglas}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900 transition-colors"
              >
                Consultar siglas
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
            <p className="text-xs font-medium text-blue-700">Orientações de Envio</p>
            <h2 className="text-lg font-semibold text-slate-900">
              Regras e observações
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Prazos específicos, dispensa de despacho e encaminhamentos diretos aparecem destacados nos resultados.
            </p>
          </div>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <p className="text-sm text-slate-600">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {results.length}
              </span>{' '}
              {results.length === 1 ? 'resultado encontrado' : 'resultados encontrados'}
              {searchQuery.trim() ? (
                <>
                  {' '}
                  para <strong className="text-slate-900">"{searchQuery.trim()}"</strong>
                </>
              ) : null}
            </p>
            <button
              type="button"
              onClick={handleClear}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 transition-colors whitespace-nowrap shrink-0"
            >
              Nova consulta
            </button>
          </div>

          {results.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
              <div className="mx-auto w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-semibold text-slate-900">
                  Nenhum assunto localizado para esta pesquisa
                </h3>
                <p className="text-sm text-slate-600">
                  Verifique a grafia ou tente palavras-chave mais amplas (ex.: férias, diária, saúde, promoção, DGP).
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleClear}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#14335E] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Limpar pesquisa
                </button>
                <button
                  type="button"
                  onClick={onNavigateToAll}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Listar todos os assuntos
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {results.map(({ item, resolution }) => {
                const isCopied = copiedId === item.id;
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 transition-colors hover:border-blue-300"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                      {/* Left Content: Assunto, Significado, Observações */}
                      <div className="space-y-3 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono tabular-nums font-medium text-slate-600">
                            Ordem {item.ord}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Tramitação CPI</span>
                        </div>

                        <div>
                          <p className="text-xs font-semibold tracking-wide uppercase text-slate-500 mb-1">
                            ASSUNTO
                          </p>
                          <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                            {item.assunto}
                          </h3>
                        </div>

                        {resolution.significado ? (
                          <div>
                            <p className="text-xs font-semibold tracking-wide uppercase text-slate-500 mb-0.5">
                              SIGNIFICADO DO DESTINO
                            </p>
                            <p className="text-sm sm:text-base font-medium text-slate-800">
                              {resolution.significado}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-xs font-semibold tracking-wide uppercase text-slate-500 mb-0.5">
                              SIGNIFICADO DO DESTINO
                            </p>
                            <p className="text-sm text-slate-500">
                              Não consta detalhamento adicional no dicionário de siglas.
                            </p>
                          </div>
                        )}

                        {resolution.descricaoComplementar && (
                          <p className="text-xs text-slate-600">
                            {resolution.descricaoComplementar}
                          </p>
                        )}

                        {item.observacoes && (
                          <div className="rounded-lg bg-blue-50 border border-blue-200 p-3.5 flex items-start gap-2.5">
                            <Info
                              className="w-4 h-4 text-blue-700 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="text-sm text-slate-800">
                              <span className="font-semibold text-[#0B1F3A]">
                                OBSERVAÇÕES:{' '}
                              </span>
                              {item.observacoes}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Right Highlight: Destino + Actions */}
                      <div className="lg:w-72 shrink-0 flex flex-col justify-between gap-3">
                        <div className="rounded-lg bg-[#0B1F3A] text-white p-4">
                          <p className="text-xs font-medium text-blue-200 mb-1">
                            DESTINO
                          </p>
                          <p className="text-lg sm:text-xl font-bold font-mono tracking-tight text-white break-words">
                            {item.destino}
                          </p>
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap lg:flex-col gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(item.id, formatCopyText(item, resolution))
                            }
                            className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            {isCopied ? (
                              <>
                                <Check
                                  className="w-3.5 h-3.5 text-emerald-700"
                                  aria-hidden="true"
                                />
                                Informações copiadas
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                Copiar informações
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onSectorFilterChange(
                                resolution.matchedSigla || item.destino
                              )
                            }
                            className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            Assuntos deste setor
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
