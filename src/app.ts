
import express from "express";
import cors from "cors";
import path from "path";

// Importa as rotas de teste.
import testRoutes from "./routes/testRoutes";

// Importa as rotas de autenticação.
import authRoutes from "./routes/authRoutes";

// Importa as rotas de gerenciamento de usuários.
import userRoutes from "./routes/userRoutes";

// Cria a aplicação Express.
const app = express();

/**
 * Configuração do CORS.
 *
 * A variável CORS_ORIGIN define qual origem
 * poderá acessar a API por meio do navegador.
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
 *
 * Exemplo:
 * http://localhost:3000/uploads/perfil/nome-da-imagem.jpg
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

// Exporta a aplicação Express.
export default app;
