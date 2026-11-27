
import { Request, Response } from "express";
import bcrypt from "bcrypt";
import db from "../database/database";
import jwt, { type SignOptions } from "jsonwebtoken";
import { randomInt, createHash } from "crypto";
import { enviarCodigoRecuperacao } from "../services/emailService";

// Custo utilizado pelo bcrypt.
const SALT_ROUNDS = 10;

// Tempo de validade do código: 15 minutos.
const TEMPO_EXPIRACAO = 15 * 60 * 1000;

// Formato básico de e-mail.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Gera o hash SHA-256 do código de recuperação.
 */
function gerarHashCodigo(codigo: string): string {
  return createHash("sha256")
    .update(codigo)
    .digest("hex");
}

/**
 * Realiza o cadastro público de um usuário.
 */
export async function register(
  req: Request,
  res: Response
): Promise<void> {
  const { name, email, password } = req.body ?? {};

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string" ||
    !name.trim() ||
    !email.trim() ||
    !password
  ) {
    res.status(400).json({
      message: "Nome, e-mail e senha são obrigatórios."
    });
    return;
  }

  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    res.status(400).json({
      message: "Formato de e-mail inválido."
    });
    return;
  }

  if (password.length < 8) {
    res.status(400).json({
      message: "A senha deve ter pelo menos 8 caracteres."
    });
    return;
  }

  try {
    const existingUser = db.prepare(
      "SELECT id FROM users WHERE email = ?"
    ).get(normalizedEmail);

    if (existingUser) {
      res.status(409).json({
        message: "E-mail já cadastrado."
      });
      return;
    }

    const passwordHash = await bcrypt.hash(
      password,
      SALT_ROUNDS
    );

    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (?, ?, ?, ?)
    `).run(
      normalizedName,
      normalizedEmail,
      passwordHash,
      "user"
    );

    res.status(201).json({
      message: "Usuário cadastrado com sucesso.",
      user: {
        id: Number(result.lastInsertRowid),
        name: normalizedName,
        email: normalizedEmail,
        role: "user"
      }
    });

  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("UNIQUE constraint failed")
    ) {
      res.status(409).json({
        message: "E-mail já cadastrado."
      });
      return;
    }

    console.error("Erro no cadastro:", error);

    res.status(500).json({
      message: "Erro interno ao cadastrar usuário."
    });
  }
}

/**
 * Representa os dados necessários para o login.
 */
type LoginUser = {
  id: number;
  password_hash: string;
};

/**
 * Realiza a autenticação de um usuário.
 */
export async function login(
  req: Request,
  res: Response
): Promise<void> {
  const { email, password } = req.body ?? {};

  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password
  ) {
    res.status(400).json({
      message: "E-mail e senha são obrigatórios."
    });
    return;
  }

  const jwtSecret = process.env.JWT_SECRET;
  const jwtExpiresIn = process.env.JWT_EXPIRES_IN;

  if (!jwtSecret || !jwtExpiresIn) {
    res.status(500).json({
      message: "Erro de configuração do servidor."
    });
    return;
  }

  const sql = `
    SELECT id, password_hash
    FROM users
    WHERE email = ?
  `;

  let user: LoginUser | undefined;

  try {
    user = db.prepare(sql).get(
      email.trim().toLowerCase()
    ) as LoginUser | undefined;
  } catch {
    res.status(500).json({
      message: "Erro interno do servidor."
    });
    return;
  }

  if (!user) {
    res.status(401).json({
      message: "E-mail ou senha inválidos."
    });
    return;
  }

  try {
    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      res.status(401).json({
        message: "E-mail ou senha inválidos."
      });
      return;
    }

    const payload = {
      id: user.id
    };

    const options: SignOptions = {
      expiresIn: jwtExpiresIn as SignOptions["expiresIn"],
      algorithm: "HS256"
    };

    const token = jwt.sign(
      payload,
      jwtSecret,
      options
    );

    res.status(200).json({
      message: "Login realizado com sucesso.",
      token
    });

  } catch {
    res.status(500).json({
      message: "Erro interno do servidor."
    });
  }
}

/**
 * Solicita a recuperação de senha.
 *
 * Gera um código de seis dígitos,
 * armazena somente seu hash e envia por e-mail.
 */
export async function forgotPassword(
  req: Request,
  res: Response
): Promise<void> {
  const { email } = req.body ?? {};

  if (
    typeof email !== "string" ||
    !email.trim() ||
    !EMAIL_REGEX.test(email.trim().toLowerCase())
  ) {
    res.status(400).json({
      message: "Informe um e-mail válido."
    });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const user = db.prepare(`
      SELECT id
      FROM users
      WHERE email = ?
    `).get(normalizedEmail) as { id: number } | undefined;

    // A resposta não revela se o e-mail está cadastrado.
    if (!user) {
      res.status(200).json({
        message: "Se o e-mail estiver cadastrado, você receberá as instruções de recuperação."
      });
      return;
    }

    // Gera um código aleatório de seis dígitos.
    const codigo = randomInt(100000, 1000000).toString();

    // Armazena somente o hash do código.
    const tokenHash = gerarHashCodigo(codigo);

    // Define a validade em milissegundos.
    const expiracao = Date.now() + TEMPO_EXPIRACAO;

    // Remove solicitações anteriores desse usuário.
    db.prepare(`
      DELETE FROM password_resets
      WHERE user_id = ?
    `).run(user.id);

    // Registra a nova solicitação.
    db.prepare(`
      INSERT INTO password_resets (
        user_id,
        token_hash,
        expires_at
      )
      VALUES (?, ?, ?)
    `).run(
      user.id,
      tokenHash,
      expiracao
    );

    try {
      // Envia o código pelo Resend.
      await enviarCodigoRecuperacao(
        normalizedEmail,
        codigo
      );

    } catch (emailError) {
      // Remove o código caso o envio falhe.
      db.prepare(`
        DELETE FROM password_resets
        WHERE user_id = ?
      `).run(user.id);

      console.error(
        "Falha no envio do código de recuperação:",
        emailError
      );

      res.status(503).json({
        message: "Não foi possível enviar o e-mail de recuperação. Tente novamente mais tarde."
      });
      return;
    }

    res.status(200).json({
      message: "Se o e-mail estiver cadastrado, você receberá as instruções de recuperação."
    });

  } catch (error) {
    console.error("Erro na recuperação de senha:", error);

    res.status(500).json({
      message: "Erro interno ao solicitar recuperação de senha."
    });
  }
}

/**
 * Redefine a senha utilizando o código recebido por e-mail.
 *
 * O código é invalidado após a utilização.
 */
export async function resetPassword(
  req: Request,
  res: Response
): Promise<void> {
  const { email, codigo, novaSenha } = req.body ?? {};

  if (
    typeof email !== "string" ||
    typeof codigo !== "string" ||
    typeof novaSenha !== "string" ||
    !email.trim() ||
    !codigo.trim() ||
    !novaSenha
  ) {
    res.status(400).json({
      message: "E-mail, código e nova senha são obrigatórios."
    });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCodigo = codigo.trim();

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    res.status(400).json({
      message: "Informe um e-mail válido."
    });
    return;
  }

  if (!/^\d{6}$/.test(normalizedCodigo)) {
    res.status(400).json({
      message: "O código deve possuir seis dígitos."
    });
    return;
  }

  if (novaSenha.length < 8) {
    res.status(400).json({
      message: "A nova senha deve ter pelo menos 8 caracteres."
    });
    return;
  }

  try {
    const user = db.prepare(`
      SELECT id
      FROM users
      WHERE email = ?
    `).get(normalizedEmail) as { id: number } | undefined;

    if (!user) {
      res.status(400).json({
        message: "Código inválido ou expirado."
      });
      return;
    }

    const tokenHash = gerarHashCodigo(normalizedCodigo);

    const solicitacao = db.prepare(`
      SELECT id
      FROM password_resets
      WHERE user_id = ?
        AND token_hash = ?
        AND used = 0
        AND expires_at > ?
    `).get(
      user.id,
      tokenHash,
      Date.now()
    ) as { id: number } | undefined;

    if (!solicitacao) {
      res.status(400).json({
        message: "Código inválido ou expirado."
      });
      return;
    }

    // Gera o hash da nova senha.
    const novoPasswordHash = await bcrypt.hash(
      novaSenha,
      SALT_ROUNDS
    );

    // Atualiza a senha e invalida o código
    // na mesma transação.
    db.exec("BEGIN IMMEDIATE");

    try {
      const atualizacaoCodigo = db.prepare(`
        UPDATE password_resets
        SET used = 1
        WHERE id = ?
          AND used = 0
          AND expires_at > ?
      `).run(
        solicitacao.id,
        Date.now()
      );

      if (Number(atualizacaoCodigo.changes) !== 1) {
        throw new Error("Código já utilizado ou expirado.");
      }

      db.prepare(`
        UPDATE users
        SET password_hash = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        novoPasswordHash,
        user.id
      );

      db.exec("COMMIT");

    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }

    res.status(200).json({
      message: "Senha redefinida com sucesso. Você já pode entrar com sua nova senha."
    });

  } catch (error) {
    console.error("Erro ao redefinir senha:", error);

    if (
      error instanceof Error &&
      error.message.includes("Código já utilizado")
    ) {
      res.status(400).json({
        message: "Código inválido ou expirado."
      });
      return;
    }

    res.status(500).json({
      message: "Erro interno ao redefinir senha."
    });
  }
}
