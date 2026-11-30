
import { Router } from "express";

import { authMiddleware } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";

import {
  listarArtigos,
  obterArtigo,
  criarArtigo,
  editarArtigo,
  excluirArtigo
} from "../controllers/articleController";

const router = Router();

// Rotas públicas.
router.get("/", listarArtigos);

router.get("/:id", obterArtigo);

// Rotas administrativas.
router.post(
  "/",
  authMiddleware,
  adminMiddleware,
  criarArtigo
);

router.put(
  "/:id",
  authMiddleware,
  adminMiddleware,
  editarArtigo
);

router.delete(
  "/:id",
  authMiddleware,
  adminMiddleware,
  excluirArtigo
);

export default router;
