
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
    numero INTEGER,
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

// Verifica as colunas existentes na tabela articles.
const articleColumns = db.prepare(
  "PRAGMA table_info(articles)"
).all() as { name: string }[];

// Adiciona numero caso a tabela já existisse sem essa coluna.
if (!articleColumns.some(column => column.name === "numero")) {
  db.exec(`
    ALTER TABLE articles
    ADD COLUMN numero INTEGER
  `);

  console.log("Coluna numero adicionada à tabela articles.");

  // Numera os artigos existentes pela ordem dos IDs.
  const artigosExistentes = db.prepare(`
    SELECT id
    FROM articles
    ORDER BY id ASC
  `).all() as { id: number }[];

  const atualizarNumero = db.prepare(`
    UPDATE articles
    SET numero = ?
    WHERE id = ?
  `);

  db.exec("BEGIN");

  try {
    artigosExistentes.forEach((artigo, indice) => {
      atualizarNumero.run(indice + 1, artigo.id);
    });

    db.exec("COMMIT");
  } catch (erro) {
    db.exec("ROLLBACK");
    throw erro;
  }

  console.log("Numeração dos artigos existentes atualizada!");
}

// Impede que dois artigos tenham o mesmo número.
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_articles_numero
  ON articles(numero)
`);

// Cria a tabela de perguntas do Quiz.
const createQuizQuestionsTable = `
  CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    texto TEXT NOT NULL,
    imagem TEXT,
    ordem INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`;

db.exec(createQuizQuestionsTable);

// Cria a tabela de alternativas do Quiz.
const createQuizOptionsTable = `
  CREATE TABLE IF NOT EXISTS quiz_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL,
    texto TEXT NOT NULL,
    pontos INTEGER NOT NULL CHECK (pontos >= 0),
    ordem INTEGER NOT NULL DEFAULT 0,

    FOREIGN KEY (question_id)
      REFERENCES quiz_questions(id)
      ON DELETE CASCADE
  );
`;

db.exec(createQuizOptionsTable);

// Cria a tabela de faixas de resultado do Quiz.
const createQuizResultsTable = `
  CREATE TABLE IF NOT EXISTS quiz_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pontos_min INTEGER NOT NULL CHECK (pontos_min >= 0),
    pontos_max INTEGER NOT NULL CHECK (pontos_max >= pontos_min),
    titulo TEXT NOT NULL,
    mensagem TEXT NOT NULL,
    ordem INTEGER NOT NULL DEFAULT 0
  );
`;

db.exec(createQuizResultsTable);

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

// Consulta a quantidade de perguntas do Quiz.
const quizQuestionsResult = db.prepare(
  "SELECT COUNT(*) AS total FROM quiz_questions"
).get() as { total: number };

// Consulta a quantidade de faixas de resultado.
const quizResultsResult = db.prepare(
  "SELECT COUNT(*) AS total FROM quiz_results"
).get() as { total: number };

console.log("Total de usuários:", result.total);
console.log("Total de artigos:", articlesResult.total);
console.log("Total de perguntas do Quiz:", quizQuestionsResult.total);
console.log("Total de faixas de resultado:", quizResultsResult.total);

console.log("Tabela de recuperação de senha verificada.");
console.log("Tabela de artigos verificada.");
console.log("Tabelas do Quiz verificadas.");
console.log("Banco de dados inicializado com sucesso!");
