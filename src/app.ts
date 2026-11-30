
import express from "express";
import cors from "cors";
import path from "path";

// Importa as rotas de teste.
import testRoutes from "./routes/testRoutes";

// Importa as rotas de autenticação.
import authRoutes from "./routes/authRoutes";

// Importa as rotas de gerenciamento de usuários.
import userRoutes from "./routes/userRoutes";

// Importa as rotas de artigos.
import articleRoutes from "./routes/articleRoutes";

// Importa as rotas do Quiz.
import quizRoutes from "./routes/quizRoutes";

// Cria a aplicação Express.
const app = express();

/**
 * Configuração do CORS.
 */
const corsOrigin =
  process.env.CORS_ORIGIN || "http://localhost:4200";

app.use(cors({
  origin: corsOrigin
}));

/**
 * Middleware para interpretar JSON.
 */
app.use(express.json());

/**
 * Disponibiliza as imagens armazenadas no backend.
 */
app.use(
  "/uploads",
  express.static(path.join(process.cwd(), "uploads"))
);

/**
 * Registra as rotas de teste.
 */
app.use("/api/test", testRoutes);

/**
 * Registra as rotas de autenticação.
 */
app.use("/api/auth", authRoutes);

/**
 * Registra as rotas de usuários.
 */
app.use("/api/users", userRoutes);

/**
 * Registra as rotas de artigos.
 */
app.use("/api/articles", articleRoutes);

/**
 * Registra as rotas do Quiz.
 */
app.use("/api/quiz", quizRoutes);

// Exporta a aplicação Express.
export default app;
