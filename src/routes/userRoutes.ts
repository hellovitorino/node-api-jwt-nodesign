
import { Router } from "express";

import { authMiddleware } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";
import { uploadFoto } from "../middlewares/uploadMiddleware";

import {
  getMe,
  updateMe,
  updatePassword,
  deleteMe,
  uploadFotoPerfil,
  listUsers,
  getUserById,
  updateUserById,
  deleteUserById
} from "../controllers/userController";

const router = Router();

// Rotas da própria conta.
router.get("/me", authMiddleware, getMe);

router.put("/me", authMiddleware, updateMe);

// Alteração de senha.
router.put("/me/senha", authMiddleware, updatePassword);

// Envia a foto de perfil.
router.post(
  "/me/foto",
  authMiddleware,
  uploadFoto.single("foto"),
  uploadFotoPerfil
);

router.delete("/me", authMiddleware, deleteMe);

// Rotas administrativas.
router.get(
  "/",
  authMiddleware,
  adminMiddleware,
  listUsers
);

router.get(
  "/:id",
  authMiddleware,
  adminMiddleware,
  getUserById
);

router.put(
  "/:id",
  authMiddleware,
  adminMiddleware,
  updateUserById
);

router.delete(
  "/:id",
  authMiddleware,
  adminMiddleware,
  deleteUserById
);

export default router;
