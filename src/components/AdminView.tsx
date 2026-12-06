import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AssuntoRecord, DestinoRecord, SiglaRecord } from '../types.ts';
import { normalizeText, parseOrdNumber } from '../utils/search.ts';

interface AdminViewProps {
  assuntos: AssuntoRecord[];
  siglas: SiglaRecord[];
  destinos: DestinoRecord[];
  authConfigured: boolean;
  isAuthenticated: boolean;
  authToken: string | null;
  onAuthSuccess: (token: string) => void;
  onLogout: () => void;
  onDataUpdated: (
    next:
      | { type: 'assunto-add'; item: AssuntoRecord }
      | { type: 'assunto-update'; item: AssuntoRecord }
      | { type: 'assunto-delete'; id: string }
      | { type: 'sigla-add'; item: SiglaRecord }
      | { type: 'sigla-update'; item: SiglaRecord }
      | { type: 'sigla-delete'; id: string }
      | { type: 'destino-add'; item: DestinoRecord }
      | { type: 'destino-update'; item: DestinoRecord }
      | { type: 'destino-delete'; id: string }
  ) => void;
}

type AdminSection = 'assuntos' | 'destinos' | 'siglas' | 'seguranca';

export function AdminView({
  assuntos,
  siglas,
  destinos,
  authConfigured,
  isAuthenticated,
  authToken,
  onAuthSuccess,
  onLogout,
  onDataUpdated,
}: AdminViewProps) {
  const [section, setSection] = useState<AdminSection>('assuntos');

  // Auth form states
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Change password states
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmNewPw, setConfirmNewPw] = useState('');
  const [pwFeedback, setPwFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Feedback banner
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Assunto form states
  const [editingAssuntoId, setEditingAssuntoId] = useState<string | null>(null);
  const [ord, setOrd] = useState('');
  const [assuntoText, setAssuntoText] = useState('');
  const [destinoText, setDestinoText] = useState('');
  const [observacoesText, setObservacoesText] = useState('');
  const [palavrasChaveText, setPalavrasChaveText] = useState('');
  const [assuntoFilter, setAssuntoFilter] = useState('');
  const [confirmDeleteAssuntoId, setConfirmDeleteAssuntoId] = useState<string | null>(null);

  // Destino form states
  const [editingDestinoId, setEditingDestinoId] = useState<string | null>(null);
  const [destSigla, setDestSigla] = useState('');
  const [destNome, setDestNome] = useState('');
  const [destDesc, setDestDesc] = useState('');
  const [confirmDeleteDestinoId, setConfirmDeleteDestinoId] = useState<string | null>(null);

  // Sigla form states
  const [editingSiglaId, setEditingSiglaId] = useState<string | null>(null);
  const [siglaCode, setSiglaCode] = useState('');
  const [siglaMeaning, setSiglaMeaning] = useState('');
  const [confirmDeleteSiglaId, setConfirmDeleteSiglaId] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);

  const showBanner = (type: 'ok' | 'err', msg: string) => {
    setBanner({ type, msg });
    setTimeout(() => {
      setBanner((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  };

  const destinationSuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const s of siglas) set.add(s.sigla);
    for (const d of destinos) set.add(d.sigla);
    for (const a of assuntos) set.add(a.destino);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [assuntos, destinos, siglas]);

  const filteredAssuntos = useMemo(() => {
    const norm = normalizeText(assuntoFilter);
    const list = norm
      ? assuntos.filter((a) =>
          normalizeText(`${a.ord} ${a.assunto} ${a.destino} ${a.observacoes}`).includes(norm)
        )
      : assuntos;
    return [...list].sort((a, b) => parseOrdNumber(a.ord) - parseOrdNumber(b.ord));
  }, [assuntoFilter, assuntos]);

  const handleSetupPassword = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passwordInput.trim().length < 4) {
      setAuthError('A senha deve ter pelo menos 4 caracteres.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('As senhas digitadas não coincidem.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Erro ao configurar senha.');
        return;
      }
      setPasswordInput('');
      setConfirmPasswordInput('');
      onAuthSuccess(data.token);
    } catch {
      setAuthError('Não foi possível conectar ao servidor.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passwordInput.trim()) {
      setAuthError('Informe a senha de administrador.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Senha incorreta.');
        return;
      }
      setPasswordInput('');
      onAuthSuccess(data.token);
    } catch {
      setAuthError('Não foi possível conectar ao servidor.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);
    if (newPw.trim().length < 4) {
      setPwFeedback({ type: 'err', msg: 'A nova senha deve ter pelo menos 4 caracteres.' });
      return;
    }
    if (newPw !== confirmNewPw) {
      setPwFeedback({ type: 'err', msg: 'A confirmação da nova senha não coincide.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwFeedback({ type: 'err', msg: data.error || 'Erro ao alterar senha.' });
        return;
      }
      onAuthSuccess(data.token);
      setCurrentPw('');
      setNewPw('');
      setConfirmNewPw('');
      setPwFeedback({ type: 'ok', msg: 'Senha de administrador atualizada com sucesso.' });
    } catch {
      setPwFeedback({ type: 'err', msg: 'Falha de comunicação com o servidor.' });
    } finally {
      setSubmitting(false);
    }
  };

  const resetAssuntoForm = () => {
    setEditingAssuntoId(null);
    setOrd('');
    setAssuntoText('');
    setDestinoText('');
    setObservacoesText('');
    setPalavrasChaveText('');
  };

  const handleStartEditAssunto = (item: AssuntoRecord) => {
    setEditingAssuntoId(item.id);
    setOrd(item.ord);
    setAssuntoText(item.assunto);
    setDestinoText(item.destino);
    setObservacoesText(item.observacoes);
    setPalavrasChaveText(item.palavrasChave.join(', '));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitAssunto = async (e: FormEvent) => {
    e.preventDefault();
    if (!ord.trim() || !assuntoText.trim() || !destinoText.trim()) {
      showBanner('err', 'Preencha numeração/ordem, nome do assunto e destino.');
      return;
    }
    setSubmitting(true);
    try {
      const url = editingAssuntoId ? `/api/assuntos/${editingAssuntoId}` : '/api/assuntos';
      const method = editingAssuntoId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ord: ord.trim(),
          assunto: assuntoText.trim(),
          destino: destinoText.trim(),
          observacoes: observacoesText.trim(),
          palavrasChave: palavrasChaveText,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        showBanner('err', data.error || 'Não foi possível salvar o assunto.');
        return;
      }
      onDataUpdated({
        type: editingAssuntoId ? 'assunto-update' : 'assunto-add',
        item: data as AssuntoRecord,
      });
      showBanner(
        'ok',
        editingAssuntoId
          ? 'Assunto atualizado e disponibilizado na pesquisa.'
          : 'Novo assunto cadastrado e disponibilizado na pesquisa.'
      );
      resetAssuntoForm();
    } catch {
      showBanner('err', 'Erro de conexão ao salvar o assunto.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAssunto = async (id: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/assuntos/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        showBanner('err', 'Erro ao excluir assunto.');
        return;
      }
      onDataUpdated({ type: 'assunto-delete', id });
      setConfirmDeleteAssuntoId(null);
      if (editingAssuntoId === id) resetAssuntoForm();
      showBanner('ok', 'Assunto excluído com sucesso.');
    } catch {
      showBanner('err', 'Erro de conexão ao excluir o assunto.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetDestinoForm = () => {
    setEditingDestinoId(null);
    setDestSigla('');
    setDestNome('');
    setDestDesc('');
  };

  const handleStartEditDestino = (item: DestinoRecord) => {
    setEditingDestinoId(item.id);
    setDestSigla(item.sigla);
    setDestNome(item.nomeCompleto);
    setDestDesc(item.descricao);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitDestino = async (e: FormEvent) => {
    e.preventDefault();
    if (!destSigla.trim() || !destNome.trim()) {
      showBanner('err', 'Preencha a sigla e o nome completo do destino.');
      return;
    }
    setSubmitting(true);
    try {
      const url = editingDestinoId ? `/api/destinos/${editingDestinoId}` : '/api/destinos';
      const method = editingDestinoId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          sigla: destSigla.trim(),
          nomeCompleto: destNome.trim(),
          descricao: destDesc.trim(),
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        showBanner('err', data.error || 'Erro ao salvar destino.');
        return;
      }
      onDataUpdated({
        type: editingDestinoId ? 'destino-update' : 'destino-add',
        item: data as DestinoRecord,
      });
      showBanner(
        'ok',
        editingDestinoId
          ? 'Destino atualizado com sucesso.'
          : 'Novo destino cadastrado com sucesso.'
      );
      resetDestinoForm();
    } catch {
      showBanner('err', 'Erro de conexão ao salvar destino.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDestino = async (id: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/destinos/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        showBanner('err', 'Erro ao excluir destino.');
        return;
      }
      onDataUpdated({ type: 'destino-delete', id });
      setConfirmDeleteDestinoId(null);
      if (editingDestinoId === id) resetDestinoForm();
      showBanner('ok', 'Destino excluído com sucesso.');
    } catch {
      showBanner('err', 'Erro de conexão ao excluir destino.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetSiglaForm = () => {
    setEditingSiglaId(null);
    setSiglaCode('');
    setSiglaMeaning('');
  };

  const handleStartEditSigla = (item: SiglaRecord) => {
    setEditingSiglaId(item.id);
    setSiglaCode(item.sigla);
    setSiglaMeaning(item.significado);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitSigla = async (e: FormEvent) => {
    e.preventDefault();
    if (!siglaCode.trim() || !siglaMeaning.trim()) {
      showBanner('err', 'Informe a sigla e o seu significado.');
      return;
    }
    setSubmitting(true);
    try {
      const url = editingSiglaId ? `/api/siglas/${editingSiglaId}` : '/api/siglas';
      const method = editingSiglaId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          sigla: siglaCode.trim(),
          significado: siglaMeaning.trim(),
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        showBanner('err', data.error || 'Erro ao salvar sigla.');
        return;
      }
      onDataUpdated({
        type: editingSiglaId ? 'sigla-update' : 'sigla-add',
        item: data as SiglaRecord,
      });
      showBanner(
        'ok',
        editingSiglaId ? 'Sigla atualizada com sucesso.' : 'Nova sigla cadastrada com sucesso.'
      );
      resetSiglaForm();
    } catch {
      showBanner('err', 'Erro de conexão ao salvar sigla.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSigla = async (id: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/siglas/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        showBanner('err', 'Erro ao excluir sigla.');
        return;
      }
      onDataUpdated({ type: 'sigla-delete', id });
      setConfirmDeleteSiglaId(null);
      if (editingSiglaId === id) resetSiglaForm();
      showBanner('ok', 'Sigla excluída com sucesso.');
    } catch {
      showBanner('err', 'Erro de conexão ao excluir sigla.');
    } finally {
      setSubmitting(false);
    }
  };

  // Unauthenticated gate
  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto py-8">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#0B1F3A] text-white flex items-center justify-center">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              {authConfigured
                ? 'ADMINISTRAÇÃO / GERENCIAMENTO'
                : 'Configurar Senha de Administrador'}
            </h1>
            <p className="text-sm text-slate-600">
              {authConfigured
                ? 'Área restrita para inclusão, alteração e exclusão de assuntos, destinos e siglas.'
                : 'Primeiro acesso: defina uma senha de administrador para proteger o gerenciamento do sistema.'}
            </p>
          </div>

          <form
            onSubmit={authConfigured ? handleLogin : handleSetupPassword}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5"
              >
                {authConfigured ? 'Senha de Administrador' : 'Nova Senha'}
              </label>
              <input
                id="admin-password"
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Digite a senha..."
                autoComplete={authConfigured ? 'current-password' : 'new-password'}
                className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {!authConfigured && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5"
                >
                  Confirmar Senha
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Repita a senha..."
                  autoComplete="new-password"
                  className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            {authError && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#14335E] disabled:opacity-60 rounded-lg transition-colors"
            >
              {authLoading
                ? 'Verificando...'
                : authConfigured
                  ? 'Entrar na Administração'
                  : 'Definir Senha e Acessar'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-blue-700">Painel Administrativo</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            ADMINISTRAÇÃO / GERENCIAMENTO
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Cadastre, edite ou remova assuntos, setores de destino e siglas com atualização imediata na pesquisa.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          Encerrar sessão
        </button>
      </div>

      {/* Global Feedback Banner */}
      {banner && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm font-medium flex items-center justify-between gap-3 ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{banner.msg}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-1 hover:opacity-70"
            aria-label="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Segmented Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSection('assuntos')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
            section === 'assuntos'
              ? 'bg-[#0B1F3A] text-white'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          Assuntos ({assuntos.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('destinos')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
            section === 'destinos'
              ? 'bg-[#0B1F3A] text-white'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          Destinos / Setores ({destinos.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('siglas')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
            section === 'siglas'
              ? 'bg-[#0B1F3A] text-white'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          Siglas ({siglas.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('seguranca')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
            section === 'seguranca'
              ? 'bg-[#0B1F3A] text-white'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          Alterar Senha
        </button>
      </div>

      {/* SECTION: ASSUNTOS */}
      {section === 'assuntos' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSubmitAssunto}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingAssuntoId ? 'Editar Assunto' : 'Adicionar Novo Assunto'}
              </h2>
              {editingAssuntoId && (
                <button
                  type="button"
                  onClick={resetAssuntoForm}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Numeração / Ordem *
                </label>
                <input
                  type="text"
                  value={ord}
                  onChange={(e) => setOrd(e.target.value)}
                  placeholder="Ex.: 65"
                  required
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Nome do Assunto *
                </label>
                <input
                  type="text"
                  value={assuntoText}
                  onChange={(e) => setAssuntoText(e.target.value)}
                  placeholder="Ex.: SOLICITAÇÃO DE FÉRIAS REGULAMENTARES"
                  required
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Destino *
                </label>
                <input
                  type="text"
                  list="destinos-list"
                  value={destinoText}
                  onChange={(e) => setDestinoText(e.target.value)}
                  placeholder="Ex.: DGP"
                  required
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <datalist id="destinos-list">
                  {destinationSuggestions.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>

              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Observações de Encaminhamento
                </label>
                <textarea
                  rows={2}
                  value={observacoesText}
                  onChange={(e) => setObservacoesText(e.target.value)}
                  placeholder="Informações complementares, prazos ou dispensa de despacho..."
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-6">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Palavras-chave (separadas por vírgula)
                </label>
                <textarea
                  rows={2}
                  value={palavrasChaveText}
                  onChange={(e) => setPalavrasChaveText(e.target.value)}
                  placeholder="Ex.: ferias, licenca, afastamento, requerimento"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#14335E] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {editingAssuntoId ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Salvar Alterações
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Cadastrar Assunto
                  </>
                )}
              </button>
              {editingAssuntoId && (
                <button
                  type="button"
                  onClick={resetAssuntoForm}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          {/* List of Assuntos */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">
                Assuntos Cadastrados ({filteredAssuntos.length})
              </h3>
              <div className="relative sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={assuntoFilter}
                  onChange={(e) => setAssuntoFilter(e.target.value)}
                  placeholder="Buscar para editar ou excluir..."
                  className="w-full border border-slate-200 rounded-lg pl-9 pr-8 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {assuntoFilter && (
                  <button
                    type="button"
                    onClick={() => setAssuntoFilter('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
              {filteredAssuntos.map((item) => (
                <div
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-mono tabular-nums text-xs font-semibold text-slate-500">
                        {item.ord}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {item.assunto}
                      </span>
                      <span className="text-xs font-mono font-bold text-blue-700">
                        → {item.destino}
                      </span>
                    </div>
                    {item.observacoes && (
                      <p className="text-xs text-slate-600">{item.observacoes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {confirmDeleteAssuntoId === item.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDeleteAssunto(item.id)}
                          disabled={submitting}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md"
                        >
                          Confirmar exclusão
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAssuntoId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEditAssunto(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAssuntoId(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Excluir
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: DESTINOS / SETORES */}
      {section === 'destinos' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSubmitDestino}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingDestinoId ? 'Editar Destino / Setor' : 'Adicionar Novo Destino / Setor'}
              </h2>
              {editingDestinoId && (
                <button
                  type="button"
                  onClick={resetDestinoForm}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Sigla do Setor *
                </label>
                <input
                  type="text"
                  value={destSigla}
                  onChange={(e) => setDestSigla(e.target.value)}
                  placeholder="Ex.: DGTI"
                  required
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  value={destNome}
                  onChange={(e) => setDestNome(e.target.value)}
                  placeholder="Ex.: Diretoria de Gestão de Tecnologia da Informação"
                  required
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Descrição Complementar
                </label>
                <input
                  type="text"
                  value={destDesc}
                  onChange={(e) => setDestDesc(e.target.value)}
                  placeholder="Opcional"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#14335E] disabled:opacity-60 rounded-lg transition-colors"
              >
                {editingDestinoId ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Salvar Destino
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Cadastrar Destino
                  </>
                )}
              </button>
              {editingDestinoId && (
                <button
                  type="button"
                  onClick={resetDestinoForm}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
            {destinos.map((dest) => (
              <div
                key={dest.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono font-bold text-sm text-[#0B1F3A]">
                      {dest.sigla}
                    </span>
                    <span className="text-sm font-medium text-slate-800">
                      {dest.nomeCompleto || (
                        <span className="text-slate-400 italic">
                          Nome completo não preenchido na tabela original
                        </span>
                      )}
                    </span>
                  </div>
                  {dest.descricao && (
                    <p className="text-xs text-slate-500">{dest.descricao}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {confirmDeleteDestinoId === dest.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDeleteDestino(dest.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md"
                      >
                        Confirmar exclusão
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDestinoId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-md"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStartEditDestino(dest)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDestinoId(dest.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Excluir
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: SIGLAS */}
      {section === 'siglas' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSubmitSigla}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingSiglaId ? 'Editar Sigla' : 'Adicionar Nova Sigla'}
              </h2>
              {editingSiglaId && (
                <button
                  type="button"
                  onClick={resetSiglaForm}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Sigla *
                </label>
                <input
                  type="text"
                  value={siglaCode}
                  onChange={(e) => setSiglaCode(e.target.value)}
                  placeholder="Ex.: QCG"
                  required
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-8">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Significado *
                </label>
                <input
                  type="text"
                  value={siglaMeaning}
                  onChange={(e) => setSiglaMeaning(e.target.value)}
                  placeholder="Ex.: Quartel do Comando Geral"
                  required
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#14335E] disabled:opacity-60 rounded-lg transition-colors"
              >
                {editingSiglaId ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Salvar Sigla
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Cadastrar Sigla
                  </>
                )}
              </button>
              {editingSiglaId && (
                <button
                  type="button"
                  onClick={resetSiglaForm}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
            {siglas.map((item) => (
              <div
                key={item.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-mono font-bold text-sm text-[#0B1F3A]">
                    {item.sigla}
                  </span>
                  <span className="text-sm text-slate-800">{item.significado}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {confirmDeleteSiglaId === item.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDeleteSigla(item.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md"
                      >
                        Confirmar exclusão
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSiglaId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-md"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStartEditSigla(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSiglaId(item.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Excluir
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: ALTERAR SENHA */}
      {section === 'seguranca' && (
        <form
          onSubmit={handleChangePassword}
          className="bg-white border border-slate-200 rounded-xl p-6 max-w-lg space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">
            Alterar Senha de Administrador
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Senha Atual
            </label>
            <input
              type="password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              required
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Nova Senha
            </label>
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              required
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Confirmar Nova Senha
            </label>
            <input
              type="password"
              value={confirmNewPw}
              onChange={(e) => setConfirmNewPw(e.target.value)}
              required
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {pwFeedback && (
            <p
              className={`text-xs font-medium px-3 py-2 rounded-lg border ${
                pwFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {pwFeedback.msg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#14335E] disabled:opacity-60 rounded-lg transition-colors"
          >
            Atualizar Senha
          </button>
        </form>
      )}
    </div>
  );
}
