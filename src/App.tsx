import { useCallback, useEffect, useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import { AdminView } from './components/AdminView.tsx';
import { AllSubjectsView } from './components/AllSubjectsView.tsx';
import { SearchView } from './components/SearchView.tsx';
import { SiglasView } from './components/SiglasView.tsx';
import { createInitialDatabase } from './data/initialData.ts';
import type { ActiveTab, AppDatabase } from './types.ts';

const TOKEN_STORAGE_KEY = 'cpi_admin_token';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('inicio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [db, setDb] = useState<AppDatabase>(() => createInitialDatabase());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState<string | null>(null);

  const [authConfigured, setAuthConfigured] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [dataRes, authRes] = await Promise.all([
        fetch('/api/data'),
        fetch('/api/auth/status', {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        }),
      ]);

      if (dataRes.ok) {
        const data = (await dataRes.json()) as AppDatabase;
        setDb(data);
      } else {
        setLoadError('Não foi possível carregar os registros do servidor.');
      }

      if (authRes.ok) {
        const authData = (await authRes.json()) as {
          configured: boolean;
          authenticated: boolean;
        };
        setAuthConfigured(authData.configured);
        setIsAuthenticated(authData.authenticated);
        if (!authData.authenticated && authToken) {
          setAuthToken(null);
          try {
            sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          } catch {
            // ignore
          }
        }
      }
    } catch {
      setLoadError('Falha de comunicação ao carregar os dados. Exibindo base padrão.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleAuthSuccess = (token: string) => {
    setAuthToken(token);
    setAuthConfigured(true);
    setIsAuthenticated(true);
    try {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setIsAuthenticated(false);
    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleFilterBySector = (sector: string) => {
    setSearchQuery('');
    setSectorFilter(sector);
    setActiveTab('inicio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('inicio')}
            className="text-base sm:text-lg font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0 text-left"
          >
            DESTINO DE DOCUMENTOS – CPI
          </button>

          {/* Zone 2: Navigation links */}
          <nav
            aria-label="Navegação principal"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => handleNavigate('inicio')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'inicio'
                  ? 'text-[#0B1F3A] border-blue-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Início / Pesquisar
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('assuntos')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'assuntos'
                  ? 'text-[#0B1F3A] border-blue-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Todos os Assuntos
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('siglas')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'siglas'
                  ? 'text-[#0B1F3A] border-blue-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Significado das Siglas
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === 'admin'
                  ? 'text-[#0B1F3A] border-blue-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Administração
            </button>
          </nav>

          {/* Zone 3: Primary action + Mobile Menu toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSectorFilter(null);
                handleNavigate('inicio');
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#14335E] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              Consultar
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Menu móvel"
            className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1"
          >
            <button
              type="button"
              onClick={() => handleNavigate('inicio')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                activeTab === 'inicio'
                  ? 'bg-blue-50 text-[#0B1F3A] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Início / Pesquisar Documentos
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('assuntos')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                activeTab === 'assuntos'
                  ? 'bg-blue-50 text-[#0B1F3A] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Todos os Assuntos
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('siglas')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                activeTab === 'siglas'
                  ? 'bg-blue-50 text-[#0B1F3A] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Significado das Siglas
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                activeTab === 'admin'
                  ? 'bg-blue-50 text-[#0B1F3A] font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Administração / Gerenciamento
            </button>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {loadError && (
          <div className="mb-6 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="h-48 rounded-xl bg-slate-200/70 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="h-32 rounded-xl bg-slate-200/70 animate-pulse" />
              <div className="h-32 rounded-xl bg-slate-200/70 animate-pulse" />
              <div className="h-32 rounded-xl bg-slate-200/70 animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'inicio' && (
              <SearchView
                assuntos={db.assuntos}
                siglas={db.siglas}
                destinos={db.destinos}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                sectorFilter={sectorFilter}
                onSectorFilterChange={setSectorFilter}
                onNavigateToAll={() => handleNavigate('assuntos')}
                onNavigateToSiglas={() => handleNavigate('siglas')}
              />
            )}

            {activeTab === 'assuntos' && (
              <AllSubjectsView
                assuntos={db.assuntos}
                siglas={db.siglas}
                destinos={db.destinos}
                onFilterBySector={handleFilterBySector}
              />
            )}

            {activeTab === 'siglas' && (
              <SiglasView
                siglas={db.siglas}
                assuntos={db.assuntos}
                destinos={db.destinos}
                onFilterBySector={handleFilterBySector}
              />
            )}

            {activeTab === 'admin' && (
              <AdminView
                assuntos={db.assuntos}
                siglas={db.siglas}
                destinos={db.destinos}
                authConfigured={authConfigured}
                isAuthenticated={isAuthenticated}
                authToken={authToken}
                onAuthSuccess={handleAuthSuccess}
                onLogout={handleLogout}
                onDataUpdated={(action) => {
                  setDb((prev) => {
                    switch (action.type) {
                      case 'assunto-add':
                        return { ...prev, assuntos: [...prev.assuntos, action.item] };
                      case 'assunto-update':
                        return {
                          ...prev,
                          assuntos: prev.assuntos.map((a) =>
                            a.id === action.item.id ? action.item : a
                          ),
                        };
                      case 'assunto-delete':
                        return {
                          ...prev,
                          assuntos: prev.assuntos.filter((a) => a.id !== action.id),
                        };
                      case 'sigla-add':
                        return { ...prev, siglas: [...prev.siglas, action.item] };
                      case 'sigla-update':
                        return {
                          ...prev,
                          siglas: prev.siglas.map((s) =>
                            s.id === action.item.id ? action.item : s
                          ),
                        };
                      case 'sigla-delete':
                        return {
                          ...prev,
                          siglas: prev.siglas.filter((s) => s.id !== action.id),
                        };
                      case 'destino-add':
                        return { ...prev, destinos: [...prev.destinos, action.item] };
                      case 'destino-update':
                        return {
                          ...prev,
                          destinos: prev.destinos.map((d) =>
                            d.id === action.item.id ? action.item : d
                          ),
                        };
                      case 'destino-delete':
                        return {
                          ...prev,
                          destinos: prev.destinos.filter((d) => d.id !== action.id),
                        };
                      default:
                        return prev;
                    }
                  });
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Clean Institutional Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Comando de Policiamento do Interior – CPI · Sistema de Consulta e Orientação de Tramitação Documental
          </span>
          <span className="font-mono tabular-nums">
            {db.assuntos.length} assuntos · {db.siglas.length} siglas
          </span>
        </div>
      </footer>
    </div>
  );
}
