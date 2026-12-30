import axios from "axios";

const FITFOB_LOGO_URL = "https://admin.fitfob.com/logo.png";

export interface EmailInvitePayload {
  email: string;
  memberName: string;
  gymName: string;
  planName: string;
  expiryDate?: string;
  inviteLink: string;
}

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getOfflineInviteEmailTemplate(payload: EmailInvitePayload): string {
  const memberName = escapeHtml(payload.memberName || "Member");
  const gymName = escapeHtml(payload.gymName || "your gym");
  const planName = escapeHtml(payload.planName || "Membership");
  const expiryDate = payload.expiryDate ? escapeHtml(payload.expiryDate) : "";
  const inviteLink = escapeHtml(payload.inviteLink);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Claim Your FitFob Gym Membership</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f6f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1a1d1e;">
  <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #f4f6f8; padding: 40px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 540px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05); border: 1px solid #eaeaea;">

          <!-- Header -->
          <tr>
            <td style="padding: 16px 32px; text-align: center; border-bottom: 1px solid #f0f0f0;">
              <img src="${FITFOB_LOGO_URL}" alt="FitFob" style="display: block; margin: 0 auto; border: 0; width: 100px; height: 35px; object-fit: cover;" />
            </td>
          </tr>

          <!-- Content Body -->
          <tr>
            <td style="padding: 32px; text-align: left;">
              <h1 style="margin: 0 0 12px 0; font-size: 20px; font-weight: 700; color: #1a1d1e;">
                Hi ${memberName}, your digital gym pass is ready!
              </h1>
              <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #5a6065;">
                <strong>${gymName}</strong> has linked your gym membership on FitFob. Tap below to open the FitFob app and claim your digital entry pass.
              </p>

              <!-- Plan Summary -->
              <div style="background-color: #fdf2f4; border: 1px solid #f9d0d4; border-radius: 12px; padding: 16px 20px; margin-bottom: 24px;">
                <p style="margin: 0 0 6px 0; font-size: 13px; color: #5a6065;">
                  <strong>Gym:</strong> <span style="color: #1a1d1e;">${gymName}</span>
                </p>
                <p style="margin: 0 0 6px 0; font-size: 13px; color: #5a6065;">
                  <strong>Plan:</strong> <span style="color: #1a1d1e;">${planName}</span>
                </p>
                ${
                  expiryDate
                    ? `<p style="margin: 0; font-size: 13px; color: #5a6065;">
                  <strong>Valid till:</strong> <span style="color: #1a1d1e;">${expiryDate}</span>
                </p>`
                    : ""
                }
              </div>

              <!-- CTA Button -->
              <div style="text-align: center; margin: 24px 0;">
                <a href="${inviteLink}" style="display: inline-block; background-color: #e23744; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 15px; padding: 14px 28px; border-radius: 10px;">
                  Enroll Now
                </a>
              </div>

              <p style="margin: 16px 0 6px 0; font-size: 12px; color: #7a828a; text-align: center;">
                If the button doesn&apos;t work, copy and open this link in your phone browser:
              </p>
              <p style="margin: 0; font-size: 12px; word-break: break-all; text-align: center;">
                <a href="${inviteLink}" style="color: #e23744; text-decoration: underline;">${inviteLink}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #fafbfc; padding: 18px 32px; text-align: center; border-top: 1px solid #f0f0f0;">
              <p style="margin: 0; font-size: 12px; color: #9aa0a6;">
                &copy; ${new Date().getFullYear()} FitFob. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export const sendEmailOfflineMemberInvite = async (
  payload: EmailInvitePayload,
): Promise<{ emailSent: boolean; error?: string }> => {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    return { emailSent: false, error: "BREVO_API_KEY is not set" };
  }

  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!senderEmail) {
    return { emailSent: false, error: "BREVO_SENDER_EMAIL is not set" };
  }
  const senderName = process.env.BREVO_SENDER_NAME || "FitFob";

  try {
    await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      {
        sender: { name: senderName, email: senderEmail },
        to: [{ email: payload.email, name: payload.memberName }],
        subject: `${payload.gymName} invited you to claim your FitFob membership`,
        htmlContent: getOfflineInviteEmailTemplate(payload),
      },
      { headers: { "api-key": apiKey } },
    );

    strapi.log.info(
      `[Brevo Email] Offline member invite sent successfully to ${payload.email}`,
    );
    return { emailSent: true };
  } catch (error: any) {
    const errMsg =
      error?.response?.data?.message ||
      error?.message ||
      "Failed to send invite email";
    strapi.log.warn(
      `[Brevo Email] Failed to send invite to ${payload.email}:`,
      errMsg,
    );
    return { emailSent: false, error: errMsg };
  }
};
