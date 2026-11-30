
import { Request, Response } from "express";
import db from "../database/database";

// Estrutura dos dados de um artigo.
type Artigo = {
  id: number;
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
      ORDER BY created_at DESC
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

    const resultado = db.prepare(`
      INSERT INTO articles (
        capa_url,
        titulo,
        descricao_breve,
        texto,
        referencias
      )
      VALUES (?, ?, ?, ?, ?)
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
 * Exclui um artigo.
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

    const resultado = db.prepare(
      "DELETE FROM articles WHERE id = ?"
    ).run(id);

    if (resultado.changes === 0) {
      res.status(404).json({
        message: "Artigo não encontrado."
      });
      return;
    }

    res.status(200).json({
      message: "Artigo excluído com sucesso!"
    });
  } catch (error) {
    console.error("Erro ao excluir artigo:", error);

    res.status(500).json({
      message: "Erro ao excluir artigo."
    });
  }
}
