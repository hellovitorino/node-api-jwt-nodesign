
import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";

// Define a pasta onde as fotos serão armazenadas.
const pastaFotos = path.join(
  process.cwd(),
  "uploads",
  "perfil"
);

// Cria a pasta automaticamente caso ela não exista.
fs.mkdirSync(pastaFotos, { recursive: true });

// Define as extensões permitidas para cada tipo de imagem.
const extensoesPermitidas: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif"
};

// Configura o armazenamento das imagens.
const armazenamento = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, pastaFotos);
  },

  filename: (req, file, callback) => {
    const extensao = extensoesPermitidas[file.mimetype];

    // Gera um nome aleatório para evitar conflitos.
    const nomeArquivo = `${randomUUID()}${extensao}`;

    callback(null, nomeArquivo);
  }
});

// Configura o recebimento das imagens.
export const uploadFoto = multer({
  storage: armazenamento,

  // Limita o tamanho da imagem a 5 MB.
  limits: {
    fileSize: 5 * 1024 * 1024
  },

  // Aceita somente os formatos de imagem definidos acima.
  fileFilter: (req, file, callback) => {
    if (!extensoesPermitidas[file.mimetype]) {
      callback(
        new Error("Formato inválido. Envie JPG, PNG, WEBP ou GIF.")
      );
      return;
    }

    callback(null, true);
  }
});
