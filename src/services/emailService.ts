
import { Resend } from "resend";

const apiKey: string = process.env.RESEND_API_KEY ?? "";
const emailFrom: string = process.env.EMAIL_FROM ?? "";

if (!apiKey || !emailFrom) {
  throw new Error(
    "Configure RESEND_API_KEY e EMAIL_FROM no arquivo .env."
  );
}

const resend = new Resend(apiKey);

export async function enviarCodigoRecuperacao(
  emailDestino: string,
  codigo: string
): Promise<void> {
  const { data, error } = await resend.emails.send({
    from: emailFrom,
    to: [emailDestino],
    subject: "Seu código de recuperação - Nuvem",
    html: `
      <div style="
        margin: 0;
        padding: 35px 15px;
        background-color: #fff8f0;
        font-family: Arial, Helvetica, sans-serif;
        color: #704b3d;
      ">
        <div style="
          max-width: 500px;
          margin: 0 auto;
          padding: 35px 25px;
          background-color: #ffffff;
          border-radius: 18px;
          text-align: center;
        ">
          <h1 style="
            margin: 0 0 12px;
            color: #b17a63;
            font-size: 28px;
          ">
            Nuvem
          </h1>

          <h2 style="
            margin: 0 0 18px;
            color: #704b3d;
            font-size: 21px;
          ">
            Recuperação de senha
          </h2>

          <p style="
            margin: 0 0 22px;
            font-size: 15px;
            line-height: 1.6;
          ">
            Você solicitou a recuperação da sua senha.
            Utilize o código abaixo para continuar:
          </p>

          <div style="
            margin: 25px 0;
            padding: 22px 10px;
            background-color: #ffe5ed;
            border: 2px dashed #d4967f;
            border-radius: 14px;
          ">
            <p style="
              margin: 0 0 10px;
              color: #704b3d;
              font-size: 12px;
              font-weight: bold;
              letter-spacing: 2px;
              text-transform: uppercase;
            ">
              Seu código de recuperação
            </p>

            <div style="
              color: #704b3d;
              font-size: 36px;
              font-weight: bold;
              letter-spacing: 10px;
              line-height: 1.4;
            ">
              ${codigo}
            </div>
          </div>

          <p style="
            margin: 20px 0 8px;
            color: #704b3d;
            font-size: 14px;
            line-height: 1.6;
          ">
            Este código é válido por <strong>15 minutos</strong>.
          </p>

          <p style="
            margin: 0;
            color: #806b60;
            font-size: 12px;
            line-height: 1.6;
          ">
            Se você não solicitou essa alteração, ignore este e-mail.
          </p>
        </div>

        <p style="
          margin: 18px auto 0;
          max-width: 500px;
          color: #806b60;
          font-size: 11px;
          text-align: center;
        ">
          Nuvem — Um espaço de acolhimento e cuidado.
        </p>
      </div>
    `
  });

  if (error) {
    console.error("Erro ao enviar e-mail pelo Resend:", error);
    throw new Error("Não foi possível enviar o e-mail de recuperação.");
  }

  console.log("E-mail de recuperação enviado:", data?.id);
}
