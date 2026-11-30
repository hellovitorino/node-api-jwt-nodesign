
import { Router } from "express";

import { authMiddleware } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";

import {
  listarPerguntasQuiz,
  criarPerguntaQuiz,
  editarPerguntaQuiz,
  excluirPerguntaQuiz,
  listarResultadosQuiz,
  criarResultadoQuiz,
  editarResultadoQuiz,
  excluirResultadoQuiz,
  responderQuiz
} from "../controllers/quizController";

const router = Router();

// Perguntas: consulta pública.
router.get("/perguntas", listarPerguntasQuiz);

// Responder ao Quiz: rota pública.
router.post("/responder", responderQuiz);

// Perguntas: operações exclusivas de administradores.
router.post(
  "/perguntas",
  authMiddleware,
  adminMiddleware,
  criarPerguntaQuiz
);

router.put(
  "/perguntas/:id",
  authMiddleware,
  adminMiddleware,
  editarPerguntaQuiz
);

router.delete(
  "/perguntas/:id",
  authMiddleware,
  adminMiddleware,
  excluirPerguntaQuiz
);

// Resultados: consulta pública.
router.get("/resultados", listarResultadosQuiz);

// Resultados: operações exclusivas de administradores.
router.post(
  "/resultados",
  authMiddleware,
  adminMiddleware,
  criarResultadoQuiz
);

router.put(
  "/resultados/:id",
  authMiddleware,
  adminMiddleware,
  editarResultadoQuiz
);

router.delete(
  "/resultados/:id",
  authMiddleware,
  adminMiddleware,
  excluirResultadoQuiz
);

export default router;
