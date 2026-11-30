
import db from "./database";

// Cadastra as perguntas e alternativas iniciais do Quiz.
const perguntas = [
  {
    texto: "Nas últimas duas semanas, com que frequência você se sentiu ansioso(a)?",
    imagem: "ansiedade.jpg",
    opcoes: [
      { texto: "Nunca", pontos: 0 },
      { texto: "Às vezes", pontos: 1 },
      { texto: "Frequentemente", pontos: 2 },
      { texto: "Quase todos os dias", pontos: 3 }
    ]
  },
  {
    texto: "Você tem tido dificuldade para dormir ou descansar bem?",
    imagem: "dormindo.png",
    opcoes: [
      { texto: "Nunca", pontos: 0 },
      { texto: "Às vezes", pontos: 1 },
      { texto: "Frequentemente", pontos: 2 },
      { texto: "Quase todos os dias", pontos: 3 }
    ]
  },
  {
    texto: "Você tem perdido o interesse em atividades que costumava gostar?",
    imagem: "hobby.png",
    opcoes: [
      { texto: "Nunca", pontos: 0 },
      { texto: "Às vezes", pontos: 1 },
      { texto: "Frequentemente", pontos: 2 },
      { texto: "Quase todos os dias", pontos: 3 }
    ]
  }
];

// Cadastra as faixas de resultado iniciais.
const resultados = [
  {
    pontosMin: 0,
    pontosMax: 3,
    titulo: "Tudo tranquilo por aqui",
    mensagem:
      "Suas respostas indicam poucos sinais de ansiedade ou desânimo no momento. Continue cuidando do seu bem-estar."
  },
  {
    pontosMin: 4,
    pontosMax: 6,
    titulo: "Fique de olho",
    mensagem:
      "Algumas respostas indicam sinais leves de ansiedade ou desânimo. Pode ser um bom momento para conversar sobre como você tem se sentido."
  },
  {
    pontosMin: 7,
    pontosMax: 9,
    titulo: "Vale buscar apoio",
    mensagem:
      "Suas respostas sugerem sinais mais frequentes de ansiedade ou desânimo. Considere conversar com alguém de confiança ou um profissional de saúde."
  }
];

try {
  db.exec("BEGIN TRANSACTION");

  // Verifica se já existem perguntas cadastradas.
  const totalPerguntas = db.prepare(
    "SELECT COUNT(*) AS total FROM quiz_questions"
  ).get() as { total: number };

  if (totalPerguntas.total === 0) {
    const inserirPergunta = db.prepare(`
      INSERT INTO quiz_questions (texto, imagem, ordem)
      VALUES (?, ?, ?)
    `);

    const inserirOpcao = db.prepare(`
      INSERT INTO quiz_options (question_id, texto, pontos, ordem)
      VALUES (?, ?, ?, ?)
    `);

    perguntas.forEach((pergunta, indice) => {
      const resultado = inserirPergunta.run(
        pergunta.texto,
        pergunta.imagem,
        indice + 1
      );

      const perguntaId = Number(resultado.lastInsertRowid);

      pergunta.opcoes.forEach((opcao, indiceOpcao) => {
        inserirOpcao.run(
          perguntaId,
          opcao.texto,
          opcao.pontos,
          indiceOpcao + 1
        );
      });
    });

    console.log("Perguntas e alternativas cadastradas!");
  } else {
    console.log("As perguntas já estão cadastradas. Nenhuma duplicação foi feita.");
  }

  // Verifica se já existem faixas de resultado.
  const totalResultados = db.prepare(
    "SELECT COUNT(*) AS total FROM quiz_results"
  ).get() as { total: number };

  if (totalResultados.total === 0) {
    const inserirResultado = db.prepare(`
      INSERT INTO quiz_results (
        pontos_min,
        pontos_max,
        titulo,
        mensagem,
        ordem
      )
      VALUES (?, ?, ?, ?, ?)
    `);

    resultados.forEach((resultado, indice) => {
      inserirResultado.run(
        resultado.pontosMin,
        resultado.pontosMax,
        resultado.titulo,
        resultado.mensagem,
        indice + 1
      );
    });

    console.log("Faixas de resultado cadastradas!");
  } else {
    console.log("As faixas de resultado já estão cadastradas. Nenhuma duplicação foi feita.");
  }

  db.exec("COMMIT");

  console.log("Cadastro inicial do Quiz concluído!");
} catch (erro) {
  db.exec("ROLLBACK");

  console.error("Erro ao cadastrar os dados do Quiz:", erro);

  process.exitCode = 1;
} finally {
  db.close();
}
