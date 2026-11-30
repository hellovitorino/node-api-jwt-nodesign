
import { Request, Response } from "express";
import db from "../database/database";

// Estrutura dos dados de um artigo.
type Artigo = {
  id: number;
  numero: number;
  capaUrl: string | null;
  titulo: string;
  descricaoBreve: string;
  texto: string;
  referencias: string | null;
  createdAt: string;
  updatedAt: string;
};

// Converte os dados do banco para o formato utilizado pelo frontend.
const selecionarArtigos = `
  SELECT
    id,
    numero,
    capa_url AS capaUrl,
    titulo,
    descricao_breve AS descricaoBreve,
    texto,
    referencias,
    created_at AS createdAt,
    updated_at AS updatedAt
  FROM articles
`;

/**
 * Lista todos os artigos.
 * Rota pública.
 */
export function listarArtigos(
  req: Request,
  res: Response
): void {
  try {
    const artigos = db.prepare(`
      ${selecionarArtigos}
      ORDER BY created_at DESC, id DESC
    `).all() as Artigo[];

    res.status(200).json(artigos);
  } catch (error) {
    console.error("Erro ao listar artigos:", error);

    res.status(500).json({
      message: "Erro ao buscar artigos."
    });
  }
}

/**
 * Busca um artigo específico pelo ID.
 * Rota pública.
 */
export function obterArtigo(
  req: Request,
  res: Response
): void {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      res.status(400).json({
        message: "ID do artigo inválido."
      });
      return;
    }

    const artigo = db.prepare(`
      ${selecionarArtigos}
      WHERE id = ?
    `).get(id) as Artigo | undefined;

    if (!artigo) {
      res.status(404).json({
        message: "Artigo não encontrado."
      });
      return;
    }

    res.status(200).json(artigo);
  } catch (error) {
    console.error("Erro ao buscar artigo:", error);

    res.status(500).json({
      message: "Erro ao buscar artigo."
    });
  }
}

/**
 * Cadastra um novo artigo.
 * Acesso exclusivo de administradores.
 */
export function criarArtigo(
  req: Request,
  res: Response
): void {
  try {
    const {
      capaUrl,
      titulo,
      descricaoBreve,
      texto,
      referencias
    } = req.body;

    if (
      typeof titulo !== "string" ||
      !titulo.trim() ||
      typeof descricaoBreve !== "string" ||
      !descricaoBreve.trim() ||
      typeof texto !== "string" ||
      !texto.trim()
    ) {
      res.status(400).json({
        message: "Preencha o título, a descrição e o texto do artigo."
      });
      return;
    }

    if (
      capaUrl != null &&
      typeof capaUrl !== "string"
    ) {
      res.status(400).json({
        message: "A capa do artigo é inválida."
      });
      return;
    }

    if (
      referencias != null &&
      typeof referencias !== "string"
    ) {
      res.status(400).json({
        message: "As referências devem ser informadas como texto."
      });
      return;
    }

    // Calcula o próximo número disponível.
    const resultado = db.prepare(`
      INSERT INTO articles (
        numero,
        capa_url,
        titulo,
        descricao_breve,
        texto,
        referencias
      )
      VALUES (
        (SELECT COALESCE(MAX(numero), 0) + 1 FROM articles),
        ?, ?, ?, ?, ?
      )
    `).run(
      capaUrl?.trim() || null,
      titulo.trim(),
      descricaoBreve.trim(),
      texto.trim(),
      referencias?.trim() || null
    );

    const id = Number(resultado.lastInsertRowid);

    const artigo = db.prepare(`
      ${selecionarArtigos}
      WHERE id = ?
    `).get(id) as Artigo;

    res.status(201).json({
      message: "Artigo cadastrado com sucesso!",
      artigo
    });
  } catch (error) {
    console.error("Erro ao cadastrar artigo:", error);

    res.status(500).json({
      message: "Erro ao cadastrar artigo."
    });
  }
}

/**
 * Edita um artigo existente.
 * Acesso exclusivo de administradores.
 */
export function editarArtigo(
  req: Request,
  res: Response
): void {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      res.status(400).json({
        message: "ID do artigo inválido."
      });
      return;
    }

    const artigoExistente = db.prepare(`
      SELECT id FROM articles WHERE id = ?
    `).get(id);

    if (!artigoExistente) {
      res.status(404).json({
        message: "Artigo não encontrado."
      });
      return;
    }

    const {
      capaUrl,
      titulo,
      descricaoBreve,
      texto,
      referencias
    } = req.body;

    if (
      typeof titulo !== "string" ||
      !titulo.trim() ||
      typeof descricaoBreve !== "string" ||
      !descricaoBreve.trim() ||
      typeof texto !== "string" ||
      !texto.trim()
    ) {
      res.status(400).json({
        message: "Preencha o título, a descrição e o texto do artigo."
      });
      return;
    }

    if (
      capaUrl != null &&
      typeof capaUrl !== "string"
    ) {
      res.status(400).json({
        message: "A capa do artigo é inválida."
      });
      return;
    }

    if (
      referencias != null &&
      typeof referencias !== "string"
    ) {
      res.status(400).json({
        message: "As referências devem ser informadas como texto."
      });
      return;
    }

    // O número e o ID são preservados durante a edição.
    db.prepare(`
      UPDATE articles
      SET
        capa_url = ?,
        titulo = ?,
        descricao_breve = ?,
        texto = ?,
        referencias = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      capaUrl?.trim() || null,
      titulo.trim(),
      descricaoBreve.trim(),
      texto.trim(),
      referencias?.trim() || null,
      id
    );

    const artigoAtualizado = db.prepare(`
      ${selecionarArtigos}
      WHERE id = ?
    `).get(id) as Artigo;

    res.status(200).json({
      message: "Artigo atualizado com sucesso!",
      artigo: artigoAtualizado
    });
  } catch (error) {
    console.error("Erro ao editar artigo:", error);

    res.status(500).json({
      message: "Erro ao editar artigo."
    });
  }
}

/**
 * Exclui um artigo e reorganiza a numeração.
 * Acesso exclusivo de administradores.
 */
export function excluirArtigo(
  req: Request,
  res: Response
): void {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      res.status(400).json({
        message: "ID do artigo inválido."
      });
      return;
    }

    const artigoExistente = db.prepare(`
      SELECT id FROM articles WHERE id = ?
    `).get(id);

    if (!artigoExistente) {
      res.status(404).json({
        message: "Artigo não encontrado."
      });
      return;
    }

    // Reorganiza a numeração dentro de uma transação.
    db.exec("BEGIN IMMEDIATE");

    try {
      // Exclui o artigo pelo ID interno.
      db.prepare(`
        DELETE FROM articles
        WHERE id = ?
      `).run(id);

      // Coloca temporariamente números negativos,
      // evitando conflitos com o índice UNIQUE.
      db.prepare(`
        UPDATE articles
        SET numero = -id
      `).run();

      // Renumera os artigos restantes a partir de 1,
      // preservando a ordem numérica anterior.
      const artigosRestantes = db.prepare(`
        SELECT id
        FROM articles
        ORDER BY ABS(numero) ASC
      `).all() as { id: number }[];

      const atualizarNumero = db.prepare(`
        UPDATE articles
        SET numero = ?
        WHERE id = ?
      `);

      artigosRestantes.forEach((artigo, indice) => {
        atualizarNumero.run(indice + 1, artigo.id);
      });

      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }

    res.status(200).json({
      message: "Artigo excluído e numeração reorganizada com sucesso!"
    });
  } catch (error) {
    console.error("Erro ao excluir artigo:", error);

    res.status(500).json({
      message: "Erro ao excluir artigo."
    });
  }
}
