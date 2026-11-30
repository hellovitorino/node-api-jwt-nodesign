
import db from "./database";

// Cria a tabela de usuários.
const createUsersTable = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user'
      CHECK (role IN ('user', 'admin')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`;

db.exec(createUsersTable);

// Verifica as colunas existentes na tabela users.
const columns = db.prepare(
  "PRAGMA table_info(users)"
).all() as { name: string }[];

// Adiciona foto_url caso ainda não exista.
if (!columns.some(column => column.name === "foto_url")) {
  db.exec(`
    ALTER TABLE users
    ADD COLUMN foto_url TEXT DEFAULT NULL
  `);

  console.log("Coluna foto_url adicionada com sucesso!");
} else {
  console.log("A coluna foto_url já existe.");
}

// Cria a tabela de recuperação de senha.
const createPasswordResetsTable = `
  CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
      REFERENCES users(id)
      ON DELETE CASCADE
  );
`;

db.exec(createPasswordResetsTable);

// Cria a tabela de artigos.
const createArticlesTable = `
  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    capa_url TEXT,
    titulo TEXT NOT NULL,
    descricao_breve TEXT NOT NULL,
    texto TEXT NOT NULL,
    referencias TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`;

db.exec(createArticlesTable);

// Consulta as colunas da tabela users.
const updatedColumns = db.prepare(
  "PRAGMA table_info(users)"
).all();

console.log("Estrutura da tabela users:");
console.table(updatedColumns);

// Consulta a quantidade de usuários.
const result = db.prepare(
  "SELECT COUNT(*) AS total FROM users"
).get() as { total: number };

// Consulta a quantidade de artigos.
const articlesResult = db.prepare(
  "SELECT COUNT(*) AS total FROM articles"
).get() as { total: number };

console.log("Total de usuários:", result.total);
console.log("Total de artigos:", articlesResult.total);

console.log("Tabela de recuperação de senha verificada.");
console.log("Tabela de artigos verificada.");
console.log("Banco de dados inicializado com sucesso!");
