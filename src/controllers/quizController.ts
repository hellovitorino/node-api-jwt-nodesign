
import { Request, Response } from "express";
import db from "../database/database";

// Estrutura de uma alternativa.
type OpcaoQuiz = {
  id?: number;
  texto: string;
  pontos: number;
  ordem?: number;
};

// Estrutura de uma pergunta.
type PerguntaQuiz = {
  id: number;
  texto: string;
  imagem: string | null;
  ordem: number;
  opcoes: OpcaoQuiz[];
  createdAt: string;
  updatedAt: string;
};

// Estrutura de uma faixa de resultado.
type FaixaResultado = {
  id: number;
  pontosMin: number;
  pontosMax: number;
  titulo: string;
  mensagem: string;
  ordem: number;
};

// Consulta os dados de uma pergunta.
const selecionarPerguntas = `
  SELECT
    id,
    texto,
    imagem,
    ordem,
    created_at AS createdAt,
    updated_at AS updatedAt
  FROM quiz_questions
`;

// Consulta os dados de uma faixa de resultado.
const selecionarResultados = `
  SELECT
    id,
    pontos_min AS pontosMin,
    pontos_max AS pontosMax,
    titulo,
    mensagem,
    ordem
  FROM quiz_results
`;

// Valida o ID recebido pela rota.
function validarId(valor: string | string[]): number | null {
  if (typeof valor !== "string") {
    return null;
  }

  const id = Number(valor);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }

  return id;
}

// Busca as alternativas de uma pergunta.
function buscarOpcoes(questionId: number): OpcaoQuiz[] {
  return db.prepare(`
    SELECT
      id,
      texto,
      pontos,
      ordem
    FROM quiz_options
    WHERE question_id = ?
    ORDER BY ordem ASC, id ASC
  `).all(questionId) as OpcaoQuiz[];
}

// Busca uma pergunta com suas alternativas.
function buscarPergunta(id: number): PerguntaQuiz | undefined {
  const pergunta = db.prepare(`
    ${selecionarPerguntas}
    WHERE id = ?
  `).get(id) as Omit<PerguntaQuiz, "opcoes"> | undefined;

  if (!pergunta) {
    return undefined;
  }

  return {
    ...pergunta,
    opcoes: buscarOpcoes(id)
  };
}

// Valida as alternativas recebidas.
function validarOpcoes(opcoes: unknown): opcoes is OpcaoQuiz[] {
  if (!Array.isArray(opcoes) || opcoes.length < 2) {
    return false;
  }

  return opcoes.every((opcao) =>
    opcao !== null &&
    typeof opcao === "object" &&
    typeof opcao.texto === "string" &&
    !!opcao.texto.trim() &&
    Number.isSafeInteger(opcao.pontos) &&
    opcao.pontos >= 0
  );
}

// Valida os dados de uma faixa de resultado.
function validarFaixa(
  pontosMin: unknown,
  pontosMax: unknown,
  titulo: unknown,
  mensagem: unknown
): boolean {
  return (
    Number.isSafeInteger(pontosMin) &&
    Number.isSafeInteger(pontosMax) &&
    (pontosMin as number) >= 0 &&
    (pontosMax as number) >= (pontosMin as number) &&
    typeof titulo === "string" &&
    !!titulo.trim() &&
    typeof mensagem === "string" &&
    !!mensagem.trim()
  );
}

// Verifica se uma faixa se sobrepõe a outra.
function existeSobreposicao(
  pontosMin: number,
  pontosMax: number,
  ignorarId?: number
): boolean {
  const resultado = db.prepare(`
    SELECT id
    FROM quiz_results
    WHERE pontos_min <= ?
      AND pontos_max >= ?
      AND (? IS NULL OR id != ?)
    LIMIT 1
  `).get(
    pontosMax,
    pontosMin,
    ignorarId ?? null,
    ignorarId ?? null
  );

  return !!resultado;
}

/**
 * Lista todas as perguntas com suas alternativas.
 * Rota pública.
 */
export function listarPerguntasQuiz(
  req: Request,
  res: Response
): void {
  try {
    const perguntas = db.prepare(`
      ${selecionarPerguntas}
      ORDER BY ordem ASC, id ASC
    `).all() as Omit<PerguntaQuiz, "opcoes">[];

    const resultado: PerguntaQuiz[] = perguntas.map((pergunta) => ({
      ...pergunta,
      opcoes: buscarOpcoes(pergunta.id)
    }));

    res.status(200).json(resultado);
  } catch (error) {
    console.error("Erro ao listar perguntas do Quiz:", error);

    res.status(500).json({
      message: "Erro ao buscar perguntas do Quiz."
    });
  }
}

/**
 * Cadastra uma pergunta com suas alternativas.
 * Acesso exclusivo de administradores.
 */
export function criarPerguntaQuiz(
  req: Request,
  res: Response
): void {
  try {
    const {
      texto,
      imagem,
      opcoes,
      ordem
    } = req.body;

    if (
      typeof texto !== "string" ||
      !texto.trim() ||
      !validarOpcoes(opcoes)
    ) {
      res.status(400).json({
        message: "Informe o texto da pergunta e pelo menos duas alternativas válidas."
      });
      return;
    }

    if (
      imagem != null &&
      typeof imagem !== "string"
    ) {
      res.status(400).json({
        message: "A imagem da pergunta é inválida."
      });
      return;
    }

    const ordemFinal = ordem ?? 0;

    if (
      !Number.isSafeInteger(ordemFinal) ||
      ordemFinal < 0
    ) {
      res.status(400).json({
        message: "A ordem da pergunta é inválida."
      });
      return;
    }

    db.exec("BEGIN");

    try {
      const resultado = db.prepare(`
        INSERT INTO quiz_questions (
          texto,
          imagem,
          ordem
        )
        VALUES (?, ?, ?)
      `).run(
        texto.trim(),
        imagem?.trim() || null,
        ordemFinal
      );

      const questionId = Number(resultado.lastInsertRowid);

      const inserirOpcao = db.prepare(`
        INSERT INTO quiz_options (
          question_id,
          texto,
          pontos,
          ordem
        )
        VALUES (?, ?, ?, ?)
      `);

      opcoes.forEach((opcao, index) => {
        inserirOpcao.run(
          questionId,
          opcao.texto.trim(),
          opcao.pontos,
          index
        );
      });

      db.exec("COMMIT");

      const pergunta = buscarPergunta(questionId);

      res.status(201).json({
        message: "Pergunta cadastrada com sucesso!",
        pergunta
      });
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  } catch (error) {
    console.error("Erro ao cadastrar pergunta:", error);

    res.status(500).json({
      message: "Erro ao cadastrar pergunta."
    });
  }
}

/**
 * Edita uma pergunta e suas alternativas.
 * Acesso exclusivo de administradores.
 */
export function editarPerguntaQuiz(
  req: Request,
  res: Response
): void {
  try {
    const id = validarId(req.params.id);

    if (id === null) {
      res.status(400).json({
        message: "ID da pergunta inválido."
      });
      return;
    }

    const {
      texto,
      imagem,
      opcoes,
      ordem
    } = req.body;

    if (
      typeof texto !== "string" ||
      !texto.trim() ||
      !validarOpcoes(opcoes)
    ) {
      res.status(400).json({
        message: "Informe o texto da pergunta e pelo menos duas alternativas válidas."
      });
      return;
    }

    if (
      imagem != null &&
      typeof imagem !== "string"
    ) {
      res.status(400).json({
        message: "A imagem da pergunta é inválida."
      });
      return;
    }

    const ordemFinal = ordem ?? 0;

    if (
      !Number.isSafeInteger(ordemFinal) ||
      ordemFinal < 0
    ) {
      res.status(400).json({
        message: "A ordem da pergunta é inválida."
      });
      return;
    }

    const existente = buscarPergunta(id);

    if (!existente) {
      res.status(404).json({
        message: "Pergunta não encontrada."
      });
      return;
    }

    db.exec("BEGIN");

    try {
      db.prepare(`
        UPDATE quiz_questions
        SET
          texto = ?,
          imagem = ?,
          ordem = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        texto.trim(),
        imagem?.trim() || null,
        ordemFinal,
        id
      );

      db.prepare(`
        DELETE FROM quiz_options
        WHERE question_id = ?
      `).run(id);

      const inserirOpcao = db.prepare(`
        INSERT INTO quiz_options (
          question_id,
          texto,
          pontos,
          ordem
        )
        VALUES (?, ?, ?, ?)
      `);

      opcoes.forEach((opcao, index) => {
        inserirOpcao.run(
          id,
          opcao.texto.trim(),
          opcao.pontos,
          index
        );
      });

      db.exec("COMMIT");

      res.status(200).json({
        message: "Pergunta atualizada com sucesso!",
        pergunta: buscarPergunta(id)
      });
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  } catch (error) {
    console.error("Erro ao editar pergunta:", error);

    res.status(500).json({
      message: "Erro ao editar pergunta."
    });
  }
}

/**
 * Exclui uma pergunta.
 * Suas alternativas também são excluídas.
 * Acesso exclusivo de administradores.
 */
export function excluirPerguntaQuiz(
  req: Request,
  res: Response
): void {
  try {
    const id = validarId(req.params.id);

    if (id === null) {
      res.status(400).json({
        message: "ID da pergunta inválido."
      });
      return;
    }

    const resultado = db.prepare(`
      DELETE FROM quiz_questions
      WHERE id = ?
    `).run(id);

    if (resultado.changes === 0) {
      res.status(404).json({
        message: "Pergunta não encontrada."
      });
      return;
    }

    res.status(200).json({
      message: "Pergunta excluída com sucesso!"
    });
  } catch (error) {
    console.error("Erro ao excluir pergunta:", error);

    res.status(500).json({
      message: "Erro ao excluir pergunta."
    });
  }
}

/**
 * Lista todas as faixas de resultado.
 * Rota pública.
 */
export function listarResultadosQuiz(
  req: Request,
  res: Response
): void {
  try {
    const resultados = db.prepare(`
      ${selecionarResultados}
      ORDER BY pontos_min ASC, ordem ASC, id ASC
    `).all() as FaixaResultado[];

    res.status(200).json(resultados);
  } catch (error) {
    console.error("Erro ao listar resultados do Quiz:", error);

    res.status(500).json({
      message: "Erro ao buscar resultados do Quiz."
    });
  }
}

/**
 * Cadastra uma faixa de resultado.
 * Acesso exclusivo de administradores.
 */
export function criarResultadoQuiz(
  req: Request,
  res: Response
): void {
  try {
    const {
      pontosMin,
      pontosMax,
      titulo,
      mensagem,
      ordem
    } = req.body;

    if (!validarFaixa(pontosMin, pontosMax, titulo, mensagem)) {
      res.status(400).json({
        message: "Informe uma faixa de pontuação, título e mensagem válidos."
      });
      return;
    }

    const ordemFinal = ordem ?? 0;

    if (
      !Number.isSafeInteger(ordemFinal) ||
      ordemFinal < 0
    ) {
      res.status(400).json({
        message: "A ordem do resultado é inválida."
      });
      return;
    }

    if (existeSobreposicao(pontosMin, pontosMax)) {
      res.status(400).json({
        message: "Essa faixa de pontuação se sobrepõe a outra já cadastrada."
      });
      return;
    }

    const resultado = db.prepare(`
      INSERT INTO quiz_results (
        pontos_min,
        pontos_max,
        titulo,
        mensagem,
        ordem
      )
      VALUES (?, ?, ?, ?, ?)
    `).run(
      pontosMin,
      pontosMax,
      titulo.trim(),
      mensagem.trim(),
      ordemFinal
    );

    const id = Number(resultado.lastInsertRowid);

    const faixa = db.prepare(`
      ${selecionarResultados}
      WHERE id = ?
    `).get(id) as FaixaResultado;

    res.status(201).json({
      message: "Faixa de resultado cadastrada com sucesso!",
      resultado: faixa
    });
  } catch (error) {
    console.error("Erro ao cadastrar resultado:", error);

    res.status(500).json({
      message: "Erro ao cadastrar faixa de resultado."
    });
  }
}

/**
 * Edita uma faixa de resultado.
 * Acesso exclusivo de administradores.
 */
export function editarResultadoQuiz(
  req: Request,
  res: Response
): void {
  try {
    const id = validarId(req.params.id);

    if (id === null) {
      res.status(400).json({
        message: "ID do resultado inválido."
      });
      return;
    }

    const {
      pontosMin,
      pontosMax,
      titulo,
      mensagem,
      ordem
    } = req.body;

    if (!validarFaixa(pontosMin, pontosMax, titulo, mensagem)) {
      res.status(400).json({
        message: "Informe uma faixa de pontuação, título e mensagem válidos."
      });
      return;
    }

    const ordemFinal = ordem ?? 0;

    if (
      !Number.isSafeInteger(ordemFinal) ||
      ordemFinal < 0
    ) {
      res.status(400).json({
        message: "A ordem do resultado é inválida."
      });
      return;
    }

    const existente = db.prepare(`
      SELECT id
      FROM quiz_results
      WHERE id = ?
    `).get(id);

    if (!existente) {
      res.status(404).json({
        message: "Faixa de resultado não encontrada."
      });
      return;
    }

    if (existeSobreposicao(pontosMin, pontosMax, id)) {
      res.status(400).json({
        message: "Essa faixa de pontuação se sobrepõe a outra já cadastrada."
      });
      return;
    }

    db.prepare(`
      UPDATE quiz_results
      SET
        pontos_min = ?,
        pontos_max = ?,
        titulo = ?,
        mensagem = ?,
        ordem = ?
      WHERE id = ?
    `).run(
      pontosMin,
      pontosMax,
      titulo.trim(),
      mensagem.trim(),
      ordemFinal,
      id
    );

    const faixa = db.prepare(`
      ${selecionarResultados}
      WHERE id = ?
    `).get(id) as FaixaResultado;

    res.status(200).json({
      message: "Faixa de resultado atualizada com sucesso!",
      resultado: faixa
    });
  } catch (error) {
    console.error("Erro ao editar resultado:", error);

    res.status(500).json({
      message: "Erro ao editar faixa de resultado."
    });
  }
}

/**
 * Exclui uma faixa de resultado.
 * Acesso exclusivo de administradores.
 */
export function excluirResultadoQuiz(
  req: Request,
  res: Response
): void {
  try {
    const id = validarId(req.params.id);

    if (id === null) {
      res.status(400).json({
        message: "ID do resultado inválido."
      });
      return;
    }

    const resultado = db.prepare(`
      DELETE FROM quiz_results
      WHERE id = ?
    `).run(id);

    if (resultado.changes === 0) {
      res.status(404).json({
        message: "Faixa de resultado não encontrada."
      });
      return;
    }

    res.status(200).json({
      message: "Faixa de resultado excluída com sucesso!"
    });
  } catch (error) {
    console.error("Erro ao excluir resultado:", error);

    res.status(500).json({
      message: "Erro ao excluir faixa de resultado."
    });
  }
}


/**
 * Recebe as respostas, calcula a pontuação e retorna a faixa correspondente.
 * Rota pública. As respostas não são armazenadas no banco.
 */
export function responderQuiz(
  req: Request,
  res: Response
): void {
  try {
    const respostas: unknown = req.body?.respostas;

    if (!Array.isArray(respostas) || respostas.length === 0) {
      res.status(400).json({
        message: "Envie as respostas do Quiz."
      });
      return;
    }

    // Confere se todos os IDs recebidos são válidos.
    const respostasValidas = respostas.every((resposta: unknown) => {
      if (
        resposta === null ||
        typeof resposta !== "object"
      ) {
        return false;
      }

      const item = resposta as Record<string, unknown>;

      return (
        Number.isSafeInteger(item.perguntaId) &&
        (item.perguntaId as number) > 0 &&
        Number.isSafeInteger(item.opcaoId) &&
        (item.opcaoId as number) > 0
      );
    });

    if (!respostasValidas) {
      res.status(400).json({
        message: "Uma ou mais respostas são inválidas."
      });
      return;
    }

    const respostasRecebidas = respostas as {
      perguntaId: number;
      opcaoId: number;
    }[];

    // Não permite responder à mesma pergunta mais de uma vez.
    const idsPerguntas = respostasRecebidas.map(
      (resposta) => resposta.perguntaId
    );

    if (new Set(idsPerguntas).size !== idsPerguntas.length) {
      res.status(400).json({
        message: "Existe mais de uma resposta para a mesma pergunta."
      });
      return;
    }

    // Confere se todas as perguntas cadastradas foram respondidas.
    const totalPerguntas = db.prepare(`
      SELECT COUNT(*) AS total
      FROM quiz_questions
    `).get() as { total: number };

    if (totalPerguntas.total === 0) {
      res.status(400).json({
        message: "O Quiz ainda não possui perguntas cadastradas."
      });
      return;
    }

    if (respostasRecebidas.length !== totalPerguntas.total) {
      res.status(400).json({
        message: "Responda todas as perguntas antes de finalizar o Quiz."
      });
      return;
    }

    let pontuacaoTotal = 0;

    // Busca a pontuação real de cada alternativa no banco.
    const buscarOpcao = db.prepare(`
      SELECT pontos
      FROM quiz_options
      WHERE id = ?
        AND question_id = ?
    `);

    for (const resposta of respostasRecebidas) {
      const opcao = buscarOpcao.get(
        resposta.opcaoId,
        resposta.perguntaId
      ) as { pontos: number } | undefined;

      if (!opcao) {
        res.status(400).json({
          message: "Uma das alternativas não pertence à pergunta informada."
        });
        return;
      }

      pontuacaoTotal += opcao.pontos;
    }

    // Localiza a faixa correspondente à pontuação.
    const resultado = db.prepare(`
      ${selecionarResultados}
      WHERE pontos_min <= ?
        AND pontos_max >= ?
      ORDER BY ordem ASC, id ASC
      LIMIT 1
    `).get(
      pontuacaoTotal,
      pontuacaoTotal
    ) as FaixaResultado | undefined;

    if (!resultado) {
      res.status(500).json({
        message: "Não existe uma faixa de resultado cadastrada para essa pontuação."
      });
      return;
    }

    res.status(200).json({
      pontuacaoTotal,
      resultado: {
        pontosMin: resultado.pontosMin,
        pontosMax: resultado.pontosMax,
        titulo: resultado.titulo,
        mensagem: resultado.mensagem
      }
    });

  } catch (error) {
    console.error("Erro ao processar respostas do Quiz:", error);

    res.status(500).json({
      message: "Erro ao calcular o resultado do Quiz."
    });
  }
}
