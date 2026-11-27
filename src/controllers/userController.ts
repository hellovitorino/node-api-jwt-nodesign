
import { Request, Response } from "express";
import db from "../database/database";
import { AuthenticatedRequest } from "../middlewares/authMiddleware";
import bcrypt from "bcrypt";
import fs from "fs/promises";
import path from "path";

/**
 * Remove uma foto do armazenamento local.
 */
async function removerFoto(fotoUrl: string | null | undefined): Promise<void> {
  if (!fotoUrl || !fotoUrl.startsWith("/uploads/perfil/")) {
    return;
  }

  const nomeArquivo = path.basename(fotoUrl);

  if (!nomeArquivo || nomeArquivo === "." || nomeArquivo === "..") {
    return;
  }

  const caminhoFoto = path.join(
    process.cwd(),
    "uploads",
    "perfil",
    nomeArquivo
  );

  try {
    await fs.unlink(caminhoFoto);
  } catch (error) {
    const erro = error as NodeJS.ErrnoException;

    if (erro.code !== "ENOENT") {
      console.error("Erro ao remover foto:", erro);
    }
  }
}

/**
 * GET /api/users/me
 * Retorna os dados do usuário autenticado.
 */
export async function getMe(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userId = req.user?.id;

  if (!userId) {
    res.status(401).json({ message: "Usuário não autenticado" });
    return;
  }

  try {
    const user = db.prepare(
      `SELECT id, name, email, role, created_at, updated_at, foto_url
       FROM users
       WHERE id = ?`
    ).get(userId);

    if (!user) {
      res.status(404).json({ message: "Usuário não encontrado" });
      return;
    }

    res.status(200).json(user);
  } catch (error) {
    console.error("Erro ao consultar a própria conta:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
}

/**
 * POST /api/users/me/foto
 * Atualiza a foto de perfil.
 */
export async function uploadFotoPerfil(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userId = req.user?.id;
  const arquivo = req.file;

  if (!userId) {
    if (arquivo) {
      await removerFoto(`/uploads/perfil/${arquivo.filename}`);
    }

    res.status(401).json({ message: "Usuário não autenticado" });
    return;
  }

  if (!arquivo) {
    res.status(400).json({ message: "Nenhuma imagem foi enviada" });
    return;
  }

  const novaFotoUrl = `/uploads/perfil/${arquivo.filename}`;

  try {
    const usuario = db.prepare(
      "SELECT id, foto_url FROM users WHERE id = ?"
    ).get(userId) as {
      id: number;
      foto_url: string | null;
    } | undefined;

    if (!usuario) {
      await removerFoto(novaFotoUrl);
      res.status(404).json({ message: "Usuário não encontrado" });
      return;
    }

    db.prepare(
      `UPDATE users
       SET foto_url = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(novaFotoUrl, userId);

    if (usuario.foto_url && usuario.foto_url !== novaFotoUrl) {
      await removerFoto(usuario.foto_url);
    }

    res.status(200).json({
      message: "Foto de perfil atualizada com sucesso",
      foto_url: novaFotoUrl
    });
  } catch (error) {
    await removerFoto(novaFotoUrl);

    console.error("Erro ao atualizar foto de perfil:", error);
    res.status(500).json({
      message: "Não foi possível atualizar a foto de perfil"
    });
  }
}

/**
 * PUT /api/users/me
 * Atualiza nome e e-mail da própria conta.
 */
export async function updateMe(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userId = req.user?.id;

  if (!userId) {
    res.status(401).json({ message: "Usuário não autenticado" });
    return;
  }

  const { name, email } = req.body ?? {};

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof email !== "string" ||
    !email.trim()
  ) {
    res.status(400).json({
      message: "Nome e e-mail são obrigatórios"
    });
    return;
  }

  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(normalizedEmail)) {
    res.status(400).json({ message: "E-mail inválido" });
    return;
  }

  const hasInvalidFields = Object.keys(req.body ?? {}).some(
    (field) => !["name", "email"].includes(field)
  );

  if (hasInvalidFields) {
    res.status(400).json({
      message: "A requisição contém campos não permitidos"
    });
    return;
  }

  try {
    const existingUser = db.prepare(
      "SELECT id FROM users WHERE id = ?"
    ).get(userId);

    if (!existingUser) {
      res.status(404).json({ message: "Usuário não encontrado" });
      return;
    }

    const emailOwner = db.prepare(
      "SELECT id FROM users WHERE email = ? AND id != ?"
    ).get(normalizedEmail, userId);

    if (emailOwner) {
      res.status(409).json({ message: "E-mail já cadastrado" });
      return;
    }

    db.prepare(
      `UPDATE users
       SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(normalizedName, normalizedEmail, userId);

    const updatedUser = db.prepare(
      `SELECT id, name, email, role, created_at, updated_at, foto_url
       FROM users
       WHERE id = ?`
    ).get(userId);

    res.status(200).json(updatedUser);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("SQLITE_CONSTRAINT_UNIQUE")
    ) {
      res.status(409).json({ message: "E-mail já cadastrado" });
      return;
    }

    console.error("Erro ao atualizar a própria conta:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
}

/**
 * PUT /api/users/me/senha
 * Altera a senha do usuário autenticado.
 */
export async function updatePassword(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userId = req.user?.id;

  if (!userId) {
    res.status(401).json({ message: "Usuário não autenticado" });
    return;
  }

  const { senhaAtual, novaSenha } = req.body ?? {};

  const camposPermitidos = ["senhaAtual", "novaSenha"];

  const possuiCamposInvalidos = Object.keys(req.body ?? {}).some(
    (campo) => !camposPermitidos.includes(campo)
  );

  if (possuiCamposInvalidos) {
    res.status(400).json({
      message: "A requisição contém campos não permitidos"
    });
    return;
  }

  if (
    typeof senhaAtual !== "string" ||
    typeof novaSenha !== "string" ||
    !senhaAtual ||
    !novaSenha
  ) {
    res.status(400).json({
      message: "Informe a senha atual e a nova senha"
    });
    return;
  }

  if (novaSenha.length < 8) {
    res.status(400).json({
      message: "A nova senha deve possuir pelo menos 8 caracteres"
    });
    return;
  }

  if (novaSenha.length > 72) {
    res.status(400).json({
      message: "A nova senha ultrapassa o limite permitido"
    });
    return;
  }

  try {
    const usuario = db.prepare(
      "SELECT password_hash FROM users WHERE id = ?"
    ).get(userId) as {
      password_hash: string;
    } | undefined;

    if (!usuario) {
      res.status(404).json({ message: "Usuário não encontrado" });
      return;
    }

    const senhaAtualCorreta = await bcrypt.compare(
      senhaAtual,
      usuario.password_hash
    );

    if (!senhaAtualCorreta) {
      res.status(401).json({
        message: "A senha atual está incorreta"
      });
      return;
    }

    const senhaHash = await bcrypt.hash(novaSenha, 10);

    db.prepare(
      `UPDATE users
       SET password_hash = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(senhaHash, userId);

    res.status(200).json({
      message: "Senha alterada com sucesso!"
    });
  } catch (error) {
    console.error("Erro ao alterar senha:", error);

    res.status(500).json({
      message: "Não foi possível alterar a senha"
    });
  }
}

/**
 * DELETE /api/users/me
 * Exclui a própria conta.
 */
export async function deleteMe(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const userId = req.user?.id;

  if (!userId) {
    res.status(401).json({ message: "Usuário não autenticado" });
    return;
  }

  try {
    const user = db.prepare(
      "SELECT foto_url FROM users WHERE id = ?"
    ).get(userId) as { foto_url: string | null } | undefined;

    if (!user) {
      res.status(404).json({ message: "Usuário não encontrado" });
      return;
    }

    db.prepare("DELETE FROM users WHERE id = ?").run(userId);

    if (user.foto_url) {
      await removerFoto(user.foto_url);
    }

    res.status(204).send();
  } catch (error) {
    console.error("Erro ao excluir a própria conta:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
}

/**
 * GET /api/users
 * Lista todos os usuários.
 * Somente administradores podem acessar.
 */
export async function listUsers(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const users = db.prepare(
      `SELECT id, name, email, role, created_at, updated_at, foto_url
       FROM users
       ORDER BY id ASC`
    ).all();

    res.status(200).json(users);
  } catch (error) {
    console.error("Erro ao listar usuários:", error);
    res.status(500).json({ message: "Erro ao listar usuários" });
  }
}

/**
 * GET /api/users/:id
 * Consulta um usuário pelo ID.
 * Somente administradores podem acessar.
 */
export async function getUserById(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      res.status(400).json({ message: "ID inválido" });
      return;
    }

    const user = db.prepare(
      `SELECT id, name, email, role, created_at, updated_at, foto_url
       FROM users
       WHERE id = ?`
    ).get(id);

    if (!user) {
      res.status(404).json({ message: "Usuário não encontrado" });
      return;
    }

    res.status(200).json(user);
  } catch (error) {
    console.error("Erro ao consultar usuário:", error);
    res.status(500).json({ message: "Erro ao consultar usuário" });
  }
}

/**
 * PUT /api/users/:id
 * Atualiza nome e e-mail de qualquer usuário.
 * Somente administradores podem acessar.
 */
export async function updateUserById(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      res.status(400).json({ message: "ID inválido" });
      return;
    }

    const { name, email } = req.body ?? {};

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      name.trim() === "" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      res.status(400).json({ message: "Nome ou e-mail inválido" });
      return;
    }

    if (
      Object.keys(req.body ?? {}).some(
        key => !["name", "email"].includes(key)
      )
    ) {
      res.status(400).json({
        message: "Apenas nome e e-mail podem ser alterados"
      });
      return;
    }

    const newName = name.trim();
    const newEmail = email.trim().toLowerCase();

    const user = db.prepare(
      "SELECT id FROM users WHERE id = ?"
    ).get(id);

    if (!user) {
      res.status(404).json({ message: "Usuário não encontrado" });
      return;
    }

    const existingEmail = db.prepare(
      "SELECT id FROM users WHERE email = ? AND id <> ?"
    ).get(newEmail, id);

    if (existingEmail) {
      res.status(409).json({ message: "E-mail já cadastrado" });
      return;
    }

    db.prepare(
      `UPDATE users
       SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(newName, newEmail, id);

    const updatedUser = db.prepare(
      `SELECT id, name, email, role, created_at, updated_at, foto_url
       FROM users
       WHERE id = ?`
    ).get(id);

    res.status(200).json(updatedUser);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("SQLITE_CONSTRAINT_UNIQUE")
    ) {
      res.status(409).json({ message: "E-mail já cadastrado" });
      return;
    }

    console.error("Erro ao atualizar usuário:", error);
    res.status(500).json({ message: "Erro ao atualizar usuário" });
  }
}

/**
 * DELETE /api/users/:id
 * Exclui um usuário pelo ID.
 * Somente administradores podem acessar.
 *
 * Proteções:
 * - Não permite excluir a própria conta por esta rota.
 * - Não permite excluir o último administrador.
 */
export async function deleteUserById(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const id = Number(req.params.id);
    const adminId = req.user?.id;

    if (!adminId) {
      res.status(401).json({ message: "Usuário não autenticado" });
      return;
    }

    if (!Number.isSafeInteger(id) || id <= 0) {
      res.status(400).json({ message: "ID inválido" });
      return;
    }

    if (id === adminId) {
      res.status(403).json({
        message: "Você não pode excluir sua própria conta por este gerenciamento"
      });
      return;
    }

    const user = db.prepare(
      "SELECT id, role, foto_url FROM users WHERE id = ?"
    ).get(id) as {
      id: number;
      role: "user" | "admin";
      foto_url: string | null;
    } | undefined;

    if (!user) {
      res.status(404).json({ message: "Usuário não encontrado" });
      return;
    }

    if (user.role === "admin") {
      const quantidadeAdmins = db.prepare(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'admin'"
      ).get() as { total: number };

      if (quantidadeAdmins.total <= 1) {
        res.status(403).json({
          message: "Não é possível excluir o último administrador do sistema"
        });
        return;
      }
    }

    db.prepare("DELETE FROM users WHERE id = ?").run(id);

    if (user.foto_url) {
      await removerFoto(user.foto_url);
    }

    res.status(204).send();
  } catch (error) {
    console.error("Erro ao excluir usuário:", error);
    res.status(500).json({ message: "Erro ao excluir usuário" });
  }
}
