import type { AssuntoRecord, DestinoRecord, SiglaRecord } from '../types.ts';

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’‘"`´]/g, '')
    .replace(/[-_/(),.;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseOrdNumber(ord: string): number {
  const digits = ord.replace(/\D/g, '');
  return digits ? Number.parseInt(digits, 10) : Number.MAX_SAFE_INTEGER;
}

const RELATED_TERM_GROUPS: string[][] = [
  ['ferias', 'terco', 'adiamento', 'licenca premio', 'lp', 'remarcacao'],
  ['saude', 'medico', 'medica', 'doenca', 'atestado', 'lts', 'dsps', 'junta'],
  ['diaria', 'diarias', 'viagem', 'deslocamento', 'credor', 'ficha de credor', 'despacho'],
  ['pagamento', 'pagadoria', 'pagadia', 'renne', 'rene', 'joe', 'joes', 'planilha', 'gratificacao', 'auxilio', 'salario', 'premiacao', 'pecuniaria', 'abono', 'ajuda de custo', 'vale transporte'],
  ['promocao', 'retroatividade', 'bravura', 'pretericao', 'limite quantitativo', 'limite quantativo', 'fardamento'],
  ['corregedoria', 'ipm', 'sindicancia', 'ips', 'capm', 'seçpjm', 'secpjm', 'seçpa', 'secpa', 'portaria de ipm', 'inquerito', 'disciplinar'],
  ['reserva', 'reforma', 'aposentadoria', 'inatividade', 'abono permanencia'],
  ['sei', 'sgi', 'dgti', 'email', 'e mail', 'hydra', 'sistema', 'banco de dados', 'bando de dados'],
  ['curso', 'diploma', 'ensino', 'apresentacao', 'formacao'],
  ['farda', 'fardamento', 'uniforme', 'auxilio fardamento'],
  ['paternidade', 'filho', 'nascimento', 'salario familia', 'familia'],
  ['medalha', 'condecoracao', 'merito', '10 anos', '20', '30'],
  ['transferencia', 'movimentacao', 'classificacao', 'lotacao'],
  ['apoio', 'operacao', 'mapa de forca', 'efetivo', 'diae', 'ciops'],
];

const STOP_WORDS = new Set([
  'a', 'o', 'as', 'os', 'e', 'ou', 'de', 'da', 'do', 'das', 'dos',
  'em', 'na', 'no', 'nas', 'nos', 'para', 'por', 'com', 'sem', 'ao', 'aos',
]);

function expandQueryTerms(normalizedQuery: string): string[] {
  const expanded = new Set<string>();
  const tokens = normalizedQuery
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  for (const group of RELATED_TERM_GROUPS) {
    const matchesGroup = group.some(
      (term) =>
        normalizedQuery === term ||
        (normalizedQuery.length >= 4 && term.includes(normalizedQuery)) ||
        (term.length >= 4 && normalizedQuery.includes(term)) ||
        tokens.some((tok) => tok.length >= 4 && (term.includes(tok) || tok.includes(term)))
    );
    if (matchesGroup) {
      for (const related of group) {
        expanded.add(related);
      }
    }
  }
  return Array.from(expanded);
}

export interface DestinoResolution {
  significado: string | null;
  matchedSigla: string | null;
  descricaoComplementar: string | null;
}

function normalizeSiglaKey(raw: string): string {
  return normalizeText(raw).replace(/\s+/g, '');
}

export function resolveDestinoSignificado(
  destino: string,
  siglas: SiglaRecord[],
  destinos: DestinoRecord[]
): DestinoResolution {
  const cleanDestino = destino.trim();
  const normDestino = normalizeText(cleanDestino);
  const compactDestino = normalizeSiglaKey(cleanDestino);

  // 1. Direct match in Siglas
  const directSigla = siglas.find(
    (s) => normalizeText(s.sigla) === normDestino || normalizeSiglaKey(s.sigla) === compactDestino
  );
  const directDestino = destinos.find(
    (d) => normalizeText(d.sigla) === normDestino || normalizeSiglaKey(d.sigla) === compactDestino
  );

  if (directSigla) {
    return {
      significado: directSigla.significado,
      matchedSigla: directSigla.sigla,
      descricaoComplementar: directDestino?.descricao || null,
    };
  }

  if (directDestino && directDestino.nomeCompleto) {
    return {
      significado: directDestino.nomeCompleto,
      matchedSigla: directDestino.sigla,
      descricaoComplementar: directDestino.descricao || null,
    };
  }

  // 2. Match known phrases like "DESPACHO PARA O GCG", "DIRETO PARA PAGADORIA", "PAGADORIA SEM DESPACHO"
  const parts = cleanDestino
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 1) {
    const words = normDestino.split(' ').filter(Boolean);
    for (const word of words) {
      if (word.length < 2) continue;
      const foundSigla = siglas.find((s) => normalizeSiglaKey(s.sigla) === word);
      if (foundSigla) {
        return {
          significado: foundSigla.significado,
          matchedSigla: foundSigla.sigla,
          descricaoComplementar: directDestino?.descricao || null,
        };
      }
      const foundDestino = destinos.find((d) => normalizeSiglaKey(d.sigla) === word);
      if (foundDestino) {
        return {
          significado: foundDestino.nomeCompleto || null,
          matchedSigla: foundDestino.sigla,
          descricaoComplementar: foundDestino.descricao || null,
        };
      }
    }
  } else {
    // Comma-separated destinations (e.g. "DIAE, SUPERIOR DE DIA, CIOPS, CMT CPI")
    // Only match exact part names to avoid false positives like matching "CMT" inside "CMT CPI"
    const resolvedParts: string[] = [];
    for (const part of parts) {
      const partCompact = normalizeSiglaKey(part);
      const foundSigla = siglas.find((s) => normalizeSiglaKey(s.sigla) === partCompact);
      if (foundSigla) {
        resolvedParts.push(`${part}: ${foundSigla.significado}`);
        continue;
      }
      const foundDest = destinos.find((d) => normalizeSiglaKey(d.sigla) === partCompact && d.nomeCompleto);
      if (foundDest) {
        resolvedParts.push(`${part}: ${foundDest.nomeCompleto}`);
      }
    }
    if (resolvedParts.length > 0) {
      return {
        significado: resolvedParts.join(' · '),
        matchedSigla: null,
        descricaoComplementar: directDestino?.descricao || null,
      };
    }
  }

  if (directDestino?.descricao) {
    return {
      significado: null,
      matchedSigla: directDestino.sigla,
      descricaoComplementar: directDestino.descricao,
    };
  }

  return {
    significado: null,
    matchedSigla: null,
    descricaoComplementar: null,
  };
}

export interface SearchMatch {
  item: AssuntoRecord;
  resolution: DestinoResolution;
  score: number;
}

export function searchAssuntos(
  query: string,
  assuntos: AssuntoRecord[],
  siglas: SiglaRecord[],
  destinos: DestinoRecord[],
  sectorFilter?: string | null
): SearchMatch[] {
  const normQuery = normalizeText(query);
  const normSector = sectorFilter ? normalizeText(sectorFilter) : '';
  const compactSector = sectorFilter ? normalizeSiglaKey(sectorFilter) : '';

  const filteredBySector = sectorFilter
    ? assuntos.filter((item) => {
        const normDest = normalizeText(item.destino);
        const compactDest = normalizeSiglaKey(item.destino);
        const res = resolveDestinoSignificado(item.destino, siglas, destinos);
        if (normDest === normSector || compactDest === compactSector) return true;
        if (res.matchedSigla && normalizeSiglaKey(res.matchedSigla) === compactSector) return true;
        const parts = item.destino.split(',').map((p) => normalizeSiglaKey(p));
        if (parts.includes(compactSector)) return true;
        if (normDest.split(' ').includes(normSector)) return true;
        return false;
      })
    : assuntos;

  if (!normQuery) {
    return filteredBySector
      .map((item) => ({
        item,
        resolution: resolveDestinoSignificado(item.destino, siglas, destinos),
        score: 1,
      }))
      .sort((a, b) => parseOrdNumber(a.item.ord) - parseOrdNumber(b.item.ord));
  }

  const rawTokens = normQuery.split(' ').filter(Boolean);
  const nonStopTokens = rawTokens.filter((t) => !STOP_WORDS.has(t));
  const queryTokens = nonStopTokens.length > 0 ? nonStopTokens : rawTokens;
  const expandedTerms = expandQueryTerms(normQuery);
  const compactQuery = normalizeSiglaKey(query);

  const scored: SearchMatch[] = [];

  for (const item of filteredBySector) {
    const resolution = resolveDestinoSignificado(item.destino, siglas, destinos);
    const normAssunto = normalizeText(item.assunto);
    const normDestino = normalizeText(item.destino);
    const compactDestino = normalizeSiglaKey(item.destino);
    const normSig = normalizeText(resolution.significado || '');
    const normObs = normalizeText(item.observacoes || '');
    const normKeywords = item.palavrasChave.map(normalizeText).join(' ');
    const normOrd = normalizeText(item.ord);

    const searchableBlob = [
      normAssunto,
      normDestino,
      compactDestino,
      normSig,
      normObs,
      normKeywords,
      normOrd,
    ].join(' ');

    let score = 0;

    // Direct phrase / acronym matches
    if (normAssunto === normQuery) score += 200;
    else if (normAssunto.startsWith(normQuery)) score += 140;
    else if (normAssunto.includes(normQuery)) score += 110;

    if (compactDestino === compactQuery || normDestino === normQuery) score += 150;
    else if (normDestino.includes(normQuery) || compactDestino.includes(compactQuery)) score += 90;

    if (normSig && normSig.includes(normQuery)) score += 85;
    if (normKeywords.includes(normQuery)) score += 80;
    if (normObs.includes(normQuery)) score += 60;
    if (normOrd === normQuery || normOrd.replace(/^0+/, '') === normQuery.replace(/^0+/, '')) score += 70;

    // Multi-token check
    if (queryTokens.length > 0 && queryTokens.every((t) => searchableBlob.includes(t))) {
      score += 65;
    }

    // Related term expansion
    if (score === 0) {
      for (const related of expandedTerms) {
        if (related === normQuery) continue;
        if (normAssunto.includes(related) || normKeywords.includes(related)) {
          score += 35;
          break;
        }
        if (normDestino.includes(related) || normSig.includes(related)) {
          score += 25;
          break;
        }
      }
    }

    if (score > 0) {
      scored.push({ item, resolution, score });
    }
  }

  return scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return parseOrdNumber(a.item.ord) - parseOrdNumber(b.item.ord);
  });
}

export interface SearchSuggestion {
  label: string;
  sublabel: string;
  query: string;
}

export function getSearchSuggestions(
  query: string,
  assuntos: AssuntoRecord[],
  siglas: SiglaRecord[]
): SearchSuggestion[] {
  const norm = normalizeText(query);
  if (!norm || norm.length < 2) return [];

  const suggestions: SearchSuggestion[] = [];
  const seen = new Set<string>();

  for (const s of siglas) {
    if (
      normalizeText(s.sigla).includes(norm) ||
      normalizeText(s.significado).includes(norm)
    ) {
      const key = `sigla:${s.sigla}`;
      if (!seen.has(key)) {
        seen.add(key);
        suggestions.push({
          label: s.sigla,
          sublabel: s.significado,
          query: s.sigla,
        });
      }
    }
    if (suggestions.length >= 2) break;
  }

  for (const item of assuntos) {
    const normAssunto = normalizeText(item.assunto);
    const normKw = item.palavrasChave.map(normalizeText).join(' ');
    if (normAssunto.includes(norm) || normKw.includes(norm)) {
      const key = `assunto:${item.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        suggestions.push({
          label: item.assunto,
          sublabel: `Destino: ${item.destino}`,
          query: item.assunto,
        });
      }
    }
    if (suggestions.length >= 6) break;
  }

  return suggestions;
}

export function formatCopyText(item: AssuntoRecord, resolution: DestinoResolution): string {
  const lines = [
    `ASSUNTO: ${item.assunto} (Ordem ${item.ord})`,
    `DESTINO: ${item.destino}`,
  ];
  if (resolution.significado) {
    lines.push(`SIGNIFICADO DO DESTINO: ${resolution.significado}`);
  }
  if (item.observacoes) {
    lines.push(`OBSERVAÇÕES: ${item.observacoes}`);
  }
  return lines.join('\n');
}
