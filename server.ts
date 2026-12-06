import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createInitialDatabase } from './src/data/initialData.ts';
import type { AppDatabase, AssuntoRecord, DestinoRecord, SiglaRecord } from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'cpi-database.json');
const AUTH_FILE = path.join(DATA_DIR, 'cpi-auth.json');

interface AuthStore {
  passwordHash: string;
  salt: string;
  sessionSecret: string;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readDatabase(): AppDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    return {
      assuntos: Array.isArray(parsed.assuntos) ? parsed.assuntos : [],
      siglas: Array.isArray(parsed.siglas) ? parsed.siglas : [],
      destinos: Array.isArray(parsed.destinos) ? parsed.destinos : [],
    };
  } catch {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function writeDatabase(db: AppDatabase): void {
  ensureDataDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function getOrCreateSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  if (fs.existsSync(AUTH_FILE)) {
    try {
      const auth = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8')) as Partial<AuthStore>;
      if (auth.sessionSecret) return auth.sessionSecret;
    } catch {
      // ignore
    }
  }
  return crypto.randomBytes(32).toString('hex');
}

const RUNTIME_FALLBACK_SECRET = getOrCreateSessionSecret();

function readAuthStore(): AuthStore | null {
  ensureDataDir();
  if (fs.existsSync(AUTH_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8')) as Partial<AuthStore>;
      if (parsed.passwordHash && parsed.salt && parsed.sessionSecret) {
        return parsed as AuthStore;
      }
    } catch {
      // ignore corrupted auth file
    }
  }
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envPassword) {
    const salt = crypto.randomBytes(16).toString('hex');
    const store: AuthStore = {
      salt,
      passwordHash: hashPassword(envPassword, salt),
      sessionSecret: RUNTIME_FALLBACK_SECRET,
    };
    fs.writeFileSync(AUTH_FILE, JSON.stringify(store, null, 2), 'utf-8');
    return store;
  }
  return null;
}

function writeAuthStore(password: string): AuthStore {
  ensureDataDir();
  const existing = readAuthStore();
  const salt = crypto.randomBytes(16).toString('hex');
  const store: AuthStore = {
    salt,
    passwordHash: hashPassword(password, salt),
    sessionSecret: existing?.sessionSecret || RUNTIME_FALLBACK_SECRET,
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(store, null, 2), 'utf-8');
  return store;
}

function verifyPassword(password: string, store: AuthStore): boolean {
  const derived = Buffer.from(hashPassword(password, store.salt), 'hex');
  const stored = Buffer.from(store.passwordHash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function signSessionToken(secret: string): string {
  const payload = JSON.stringify({
    role: 'admin',
    exp: Date.now() + 1000 * 60 * 60 * 24,
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string | undefined, secret: string): boolean {
  if (!token || !token.includes('.')) return false;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function getTokenFromRequest(req: express.Request): string | undefined {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return undefined;
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const store = readAuthStore();
  if (!store) {
    res.status(401).json({ error: 'Senha de administrador ainda não configurada.' });
    return;
  }
  const token = getTokenFromRequest(req);
  if (!verifySessionToken(token, store.sessionSecret)) {
    res.status(401).json({ error: 'Sessão expirada ou não autorizada. Faça login como administrador.' });
    return;
  }
  next();
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeKeywords(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item.trim().slice(0, 60) : ''))
      .filter(Boolean)
      .slice(0, 30);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 30);
  }
  return [];
}

async function startServer() {
  // Ensure database file exists at startup
  readDatabase();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Public data read
  app.get('/api/data', (_req, res) => {
    const db = readDatabase();
    res.json(db);
  });

  // Auth status
  app.get('/api/auth/status', (req, res) => {
    const store = readAuthStore();
    const token = getTokenFromRequest(req);
    const authenticated = store ? verifySessionToken(token, store.sessionSecret) : false;
    res.json({
      configured: Boolean(store),
      authenticated,
    });
  });

  // Initial password setup (only allowed when no admin password is configured yet)
  app.post('/api/auth/setup', (req, res) => {
    const existing = readAuthStore();
    if (existing) {
      res.status(409).json({ error: 'A senha de administrador já foi configurada.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve ter entre 4 e 128 caracteres.' });
      return;
    }
    const store = writeAuthStore(password);
    const token = signSessionToken(store.sessionSecret);
    res.json({ token, configured: true, authenticated: true });
  });

  // Admin login
  app.post('/api/auth/login', (req, res) => {
    const store = readAuthStore();
    if (!store) {
      res.status(400).json({ error: 'Configure uma senha de administrador primeiro.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password || !verifyPassword(password, store)) {
      res.status(401).json({ error: 'Senha de administrador incorreta.' });
      return;
    }
    const token = signSessionToken(store.sessionSecret);
    res.json({ token, configured: true, authenticated: true });
  });

  // Change admin password
  app.post('/api/auth/change-password', requireAdmin, (req, res) => {
    const store = readAuthStore();
    if (!store) {
      res.status(400).json({ error: 'Configuração de autenticação não encontrada.' });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
    if (!verifyPassword(currentPassword, store)) {
      res.status(401).json({ error: 'Senha atual incorreta.' });
      return;
    }
    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({ error: 'A nova senha deve ter entre 4 e 128 caracteres.' });
      return;
    }
    const updated = writeAuthStore(newPassword);
    const token = signSessionToken(updated.sessionSecret);
    res.json({ token, ok: true });
  });

  // Assuntos CRUD
  app.post('/api/assuntos', requireAdmin, (req, res) => {
    const ord = sanitizeString(req.body?.ord, 20);
    const assunto = sanitizeString(req.body?.assunto, 300);
    const destino = sanitizeString(req.body?.destino, 200);
    const observacoes = sanitizeString(req.body?.observacoes, 1000);
    const palavrasChave = sanitizeKeywords(req.body?.palavrasChave);

    if (!ord || !assunto || !destino) {
      res.status(400).json({ error: 'Numeração/ordem, nome do assunto e destino são obrigatórios.' });
      return;
    }

    const db = readDatabase();
    const record: AssuntoRecord = {
      id: `doc-${crypto.randomUUID()}`,
      ord,
      assunto,
      destino,
      observacoes,
      palavrasChave,
      origemPdf: false,
      updatedAt: new Date().toISOString(),
    };
    db.assuntos.push(record);
    writeDatabase(db);
    res.status(201).json(record);
  });

  app.put('/api/assuntos/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const ord = sanitizeString(req.body?.ord, 20);
    const assunto = sanitizeString(req.body?.assunto, 300);
    const destino = sanitizeString(req.body?.destino, 200);
    const observacoes = sanitizeString(req.body?.observacoes, 1000);
    const palavrasChave = sanitizeKeywords(req.body?.palavrasChave);

    if (!ord || !assunto || !destino) {
      res.status(400).json({ error: 'Numeração/ordem, nome do assunto e destino são obrigatórios.' });
      return;
    }

    const db = readDatabase();
    const index = db.assuntos.findIndex((item) => item.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Assunto não encontrado.' });
      return;
    }

    const updated: AssuntoRecord = {
      ...db.assuntos[index],
      ord,
      assunto,
      destino,
      observacoes,
      palavrasChave,
      updatedAt: new Date().toISOString(),
    };
    db.assuntos[index] = updated;
    writeDatabase(db);
    res.json(updated);
  });

  app.delete('/api/assuntos/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const db = readDatabase();
    const next = db.assuntos.filter((item) => item.id !== id);
    if (next.length === db.assuntos.length) {
      res.status(404).json({ error: 'Assunto não encontrado.' });
      return;
    }
    db.assuntos = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  // Siglas CRUD
  app.post('/api/siglas', requireAdmin, (req, res) => {
    const sigla = sanitizeString(req.body?.sigla, 60);
    const significado = sanitizeString(req.body?.significado, 240);
    if (!sigla || !significado) {
      res.status(400).json({ error: 'Sigla e significado são obrigatórios.' });
      return;
    }
    const db = readDatabase();
    const record: SiglaRecord = {
      id: `sigla-${crypto.randomUUID()}`,
      sigla,
      significado,
      origemPdf: false,
      updatedAt: new Date().toISOString(),
    };
    db.siglas.push(record);
    writeDatabase(db);
    res.status(201).json(record);
  });

  app.put('/api/siglas/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const sigla = sanitizeString(req.body?.sigla, 60);
    const significado = sanitizeString(req.body?.significado, 240);
    if (!sigla || !significado) {
      res.status(400).json({ error: 'Sigla e significado são obrigatórios.' });
      return;
    }
    const db = readDatabase();
    const index = db.siglas.findIndex((item) => item.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Sigla não encontrada.' });
      return;
    }
    const updated: SiglaRecord = {
      ...db.siglas[index],
      sigla,
      significado,
      updatedAt: new Date().toISOString(),
    };
    db.siglas[index] = updated;
    writeDatabase(db);
    res.json(updated);
  });

  app.delete('/api/siglas/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const db = readDatabase();
    const next = db.siglas.filter((item) => item.id !== id);
    if (next.length === db.siglas.length) {
      res.status(404).json({ error: 'Sigla não encontrada.' });
      return;
    }
    db.siglas = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  // Destinos CRUD
  app.post('/api/destinos', requireAdmin, (req, res) => {
    const sigla = sanitizeString(req.body?.sigla, 80);
    const nomeCompleto = sanitizeString(req.body?.nomeCompleto, 240);
    const descricao = sanitizeString(req.body?.descricao, 500);
    if (!sigla || !nomeCompleto) {
      res.status(400).json({ error: 'Sigla e nome completo do destino são obrigatórios.' });
      return;
    }
    const db = readDatabase();
    const record: DestinoRecord = {
      id: `dest-${crypto.randomUUID()}`,
      sigla,
      nomeCompleto,
      descricao,
      origemPdf: false,
      updatedAt: new Date().toISOString(),
    };
    db.destinos.push(record);
    writeDatabase(db);
    res.status(201).json(record);
  });

  app.put('/api/destinos/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const sigla = sanitizeString(req.body?.sigla, 80);
    const nomeCompleto = sanitizeString(req.body?.nomeCompleto, 240);
    const descricao = sanitizeString(req.body?.descricao, 500);
    if (!sigla || !nomeCompleto) {
      res.status(400).json({ error: 'Sigla e nome completo do destino são obrigatórios.' });
      return;
    }
    const db = readDatabase();
    const index = db.destinos.findIndex((item) => item.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Destino não encontrado.' });
      return;
    }
    const updated: DestinoRecord = {
      ...db.destinos[index],
      sigla,
      nomeCompleto,
      descricao,
      updatedAt: new Date().toISOString(),
    };
    db.destinos[index] = updated;
    writeDatabase(db);
    res.json(updated);
  });

  app.delete('/api/destinos/:id', requireAdmin, (req, res) => {
    const { id } = req.params;
    const db = readDatabase();
    const next = db.destinos.filter((item) => item.id !== id);
    if (next.length === db.destinos.length) {
      res.status(404).json({ error: 'Destino não encontrado.' });
      return;
    }
    db.destinos = next;
    writeDatabase(db);
    res.json({ ok: true });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CPI Documentos server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
