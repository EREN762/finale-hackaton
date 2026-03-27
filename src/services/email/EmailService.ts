import { resend, RESEND_FROM } from "../../config/resend";

export interface PremiumFraudAlertParams {
  to: string;
  userName: string;
  transactionId: string;
  amount: number;
  devise: string;
  riskScore: number;
  reasons: string[];
}

export interface LoginOtpParams {
  to: string;
  userName: string;
  code: string;
}

export interface TransactionOtpParams {
  to: string;
  userName: string;
  code: string;
  transactionId: string;
  amount: number;
  devise: string;
}

export class EmailService {
  async sendLoginOtp(params: LoginOtpParams): Promise<boolean> {
    if (!resend) {
      console.warn("[EmailService] RESEND_API_KEY absent — email OTP non envoyé");
      return false;
    }

    try {
      const { error } = await resend.emails.send({
        from: RESEND_FROM,
        to: params.to,
        subject: `🔐 Code de connexion BankFraud — ${params.code}`,
        html: buildLoginOtpHtml(params),
      });

      if (error) {
        console.error("[EmailService] Erreur Resend (OTP login):", error);
        return false;
      }
      console.info(`[EmailService] OTP login envoyé à ${params.to}`);
      return true;
    } catch (err) {
      console.error("[EmailService] Erreur envoi OTP login:", err);
      return false;
    }
  }

  async sendTransactionOtp(params: TransactionOtpParams): Promise<boolean> {
    if (!resend) {
      console.warn("[EmailService] RESEND_API_KEY absent — email OTP transaction non envoyé");
      return false;
    }

    try {
      const { error } = await resend.emails.send({
        from: RESEND_FROM,
        to: params.to,
        subject: `🔐 Confirmez votre transaction #${params.transactionId.slice(0, 8)}`,
        html: buildTransactionOtpHtml(params),
      });

      if (error) {
        console.error("[EmailService] Erreur Resend (OTP transaction):", error);
        return false;
      }
      console.info(`[EmailService] OTP transaction envoyé à ${params.to}`);
      return true;
    } catch (err) {
      console.error("[EmailService] Erreur envoi OTP transaction:", err);
      return false;
    }
  }

  async sendPremiumFraudAlert(params: PremiumFraudAlertParams): Promise<boolean> {
    if (!resend) {
      console.warn("[EmailService] RESEND_API_KEY absent — email non envoyé");
      return false;
    }

    const html = buildPremiumAlertHtml(params);

    try {
      const { error } = await resend.emails.send({
        from: RESEND_FROM,
        to: params.to,
        subject: `⚠️ Alerte sécurité — Transaction suspecte #${params.transactionId.slice(0, 8)}`,
        html,
      });

      if (error) {
        console.error("[EmailService] Erreur Resend:", error);
        return false;
      }

      console.info(`[EmailService] Email alerte premium envoyé à ${params.to}`);
      return true;
    } catch (err) {
      console.error("[EmailService] Erreur envoi email:", err);
      return false;
    }
  }
}

function riskColor(score: number): string {
  if (score >= 75) return "#dc2626";
  if (score >= 50) return "#f59e0b";
  return "#16a34a";
}

function riskLabel(score: number): string {
  if (score >= 75) return "Élevé";
  if (score >= 50) return "Modéré";
  return "Faible";
}

function buildPremiumAlertHtml(p: PremiumFraudAlertParams): string {
  const color = riskColor(p.riskScore);
  const label = riskLabel(p.riskScore);
  const reasonsHtml = p.reasons
    .map((r) => `<li style="padding:4px 0;color:#374151;">${r}</li>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#1e3a5f 0%,#2563eb 100%);padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:0.5px;">
              🏦 BankFraud — Système Anti-Fraude
            </h1>
          </td>
        </tr>

        <!-- Alert Banner -->
        <tr>
          <td style="background:#fef3c7;border-left:4px solid #f59e0b;padding:16px 40px;">
            <p style="margin:0;color:#92400e;font-size:15px;font-weight:600;">
              ⚠️ Transaction suspecte détectée sur votre compte
            </p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:32px 40px;">
            <p style="margin:0 0 20px;color:#111827;font-size:16px;line-height:1.6;">
              Bonjour <strong>${p.userName}</strong>,
            </p>
            <p style="margin:0 0 24px;color:#374151;font-size:15px;line-height:1.6;">
              Notre système de surveillance a détecté une activité inhabituelle sur votre compte.
              En tant que client <strong style="color:#2563eb;">Premium</strong>, votre transaction
              n'a <strong>pas été bloquée</strong> mais fait l'objet d'une vérification manuelle
              par notre équipe de sécurité.
            </p>

            <!-- Transaction Details Card -->
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;margin-bottom:24px;">
              <tr>
                <td style="padding:20px 24px;">
                  <h3 style="margin:0 0 16px;color:#111827;font-size:15px;font-weight:700;">
                    Détails de la transaction
                  </h3>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="padding:6px 0;color:#6b7280;font-size:14px;">Référence</td>
                      <td style="padding:6px 0;color:#111827;font-size:14px;font-weight:600;text-align:right;">
                        #${p.transactionId.slice(0, 8).toUpperCase()}
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:6px 0;color:#6b7280;font-size:14px;">Montant</td>
                      <td style="padding:6px 0;color:#111827;font-size:14px;font-weight:600;text-align:right;">
                        ${p.amount.toLocaleString("fr-FR")} ${p.devise}
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:6px 0;color:#6b7280;font-size:14px;">Score de risque</td>
                      <td style="padding:6px 0;text-align:right;">
                        <span style="display:inline-block;background:${color};color:#fff;font-size:13px;font-weight:700;padding:3px 12px;border-radius:12px;">
                          ${p.riskScore}/100 — ${label}
                        </span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <!-- Reasons -->
            <h3 style="margin:0 0 12px;color:#111827;font-size:15px;font-weight:700;">
              Raisons de l'alerte
            </h3>
            <ul style="margin:0 0 24px;padding-left:20px;list-style:disc;">
              ${reasonsHtml}
            </ul>

            <!-- Reassurance -->
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;margin-bottom:24px;">
              <tr>
                <td style="padding:16px 20px;">
                  <p style="margin:0;color:#1e40af;font-size:14px;line-height:1.6;">
                    🔒 <strong>Votre argent est en sécurité.</strong> Notre équipe de sécurité
                    examine cette transaction. Si tout est en ordre, aucune action de votre part
                    n'est nécessaire. Vous serez informé(e) du résultat.
                  </p>
                </td>
              </tr>
            </table>

            <!-- CTA -->
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td align="center" style="padding:8px 0 16px;">
                  <a href="mailto:securite@bankfraud.com?subject=Transaction%20suspecte%20%23${p.transactionId.slice(0, 8)}"
                     style="display:inline-block;background:#2563eb;color:#ffffff;font-size:15px;font-weight:600;padding:14px 32px;border-radius:8px;text-decoration:none;">
                    Contacter mon conseiller
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:20px 40px;text-align:center;">
            <p style="margin:0 0 4px;color:#9ca3af;font-size:12px;">
              Cet email a été envoyé automatiquement par le système anti-fraude BankFraud.
            </p>
            <p style="margin:0;color:#9ca3af;font-size:12px;">
              Si vous n'êtes pas à l'origine de cette transaction, contactez immédiatement votre agence.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function otpCodeBlock(code: string): string {
  return code
    .split("")
    .map(
      (c) =>
        `<span style="display:inline-block;width:44px;height:56px;line-height:56px;text-align:center;font-size:28px;font-weight:800;color:#1e3a5f;background:#eff6ff;border:2px solid #bfdbfe;border-radius:8px;margin:0 3px;">${c}</span>`,
    )
    .join("");
}

function emailShell(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:linear-gradient(135deg,#1e3a5f 0%,#2563eb 100%);padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:0.5px;">${title}</h1>
          </td>
        </tr>
        <tr><td style="padding:32px 40px;">${body}</td></tr>
        <tr>
          <td style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:20px 40px;text-align:center;">
            <p style="margin:0 0 4px;color:#9ca3af;font-size:12px;">Cet email a été envoyé automatiquement par le système BankFraud.</p>
            <p style="margin:0;color:#9ca3af;font-size:12px;">Si vous n'êtes pas à l'origine de cette action, ignorez cet email.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildLoginOtpHtml(p: LoginOtpParams): string {
  return emailShell(
    "Votre code de connexion",
    `<p style="margin:0 0 20px;color:#111827;font-size:16px;line-height:1.6;">
       Bonjour <strong>${p.userName}</strong>,
     </p>
     <p style="margin:0 0 24px;color:#374151;font-size:15px;line-height:1.6;">
       Utilisez le code ci-dessous pour vous connecter à votre espace BankFraud. Ce code est valable <strong>5 minutes</strong>.
     </p>
     <div style="text-align:center;margin:24px 0 32px;">
       ${otpCodeBlock(p.code)}
     </div>
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
       <tr><td style="padding:16px 20px;">
         <p style="margin:0;color:#1e40af;font-size:14px;line-height:1.6;">
           Si vous n'avez pas demandé ce code, ignorez simplement cet email. Votre compte reste sécurisé.
         </p>
       </td></tr>
     </table>`,
  );
}

function buildTransactionOtpHtml(p: TransactionOtpParams): string {
  return emailShell(
    "Confirmez votre transaction",
    `<p style="margin:0 0 20px;color:#111827;font-size:16px;line-height:1.6;">
       Bonjour <strong>${p.userName}</strong>,
     </p>
     <p style="margin:0 0 8px;color:#374151;font-size:15px;line-height:1.6;">
       Une transaction de <strong>${p.amount.toLocaleString("fr-FR")} ${p.devise}</strong> (réf. <strong>#${p.transactionId.slice(0, 8).toUpperCase()}</strong>) a été détectée comme suspecte par notre système.
     </p>
     <p style="margin:0 0 24px;color:#374151;font-size:15px;line-height:1.6;">
       Si vous êtes bien à l'origine de cette transaction, saisissez le code ci-dessous pour la confirmer. Ce code est valable <strong>5 minutes</strong>.
     </p>
     <div style="text-align:center;margin:24px 0 32px;">
       ${otpCodeBlock(p.code)}
     </div>
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fef3c7;border:1px solid #fbbf24;border-radius:8px;">
       <tr><td style="padding:16px 20px;">
         <p style="margin:0;color:#92400e;font-size:14px;line-height:1.6;">
           <strong>Attention :</strong> Vous disposez de 3 tentatives. Après 3 codes incorrects, la transaction sera automatiquement bloquée.
         </p>
       </td></tr>
     </table>`,
  );
}
