export interface AssuntoRecord {
  id: string;
  ord: string;
  assunto: string;
  destino: string;
  observacoes: string;
  palavrasChave: string[];
  origemPdf?: boolean;
  updatedAt?: string;
}

export interface SiglaRecord {
  id: string;
  sigla: string;
  significado: string;
  origemPdf?: boolean;
  updatedAt?: string;
}

export interface DestinoRecord {
  id: string;
  sigla: string;
  nomeCompleto: string;
  descricao: string;
  origemPdf?: boolean;
  updatedAt?: string;
}

export interface AppDatabase {
  assuntos: AssuntoRecord[];
  siglas: SiglaRecord[];
  destinos: DestinoRecord[];
}

export type ActiveTab = 'inicio' | 'assuntos' | 'siglas' | 'admin';
