import { Router } from "express";

import {
  register,
  login,
  forgotPassword,
  resetPassword
} from "../controllers/authController";

const router = Router();

// Cadastro de usuários.
router.post("/register", register);

// Login de usuários.
router.post("/login", login);

// Solicitação de recuperação de senha.
router.post("/forgot-password", forgotPassword);

// Redefinição de senha com o código recebido por e-mail.
router.post("/reset-password", resetPassword);

export default router;