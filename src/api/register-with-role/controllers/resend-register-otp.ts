import bcrypt from "bcryptjs";
import axios from "axios";
import { normalizeIdentifier } from "../../../utils/normalize-identifier";
import { sendTwilioOtp } from "../../../services/twilio-sms";
import { getOtpEmailTemplate } from "../../../utils/otpEmailTemplate";

const generateOtp = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

const normalizePhone = (identifier: string) => {
  if (identifier.includes("@")) return identifier.trim().toLowerCase();

  let num = identifier.replace(/\D/g, "");
  if (num.length === 10) return `+91${num}`;
  if (num.length === 12 && num.startsWith("91")) return `+${num}`;

  return identifier;
};

export default {
  async resend(ctx: any) {
    try {
      let { identifier, signupToken } = ctx.request.body;

      identifier = normalizeIdentifier(identifier);
      identifier = normalizePhone(identifier);

      if (!signupToken)
        return ctx.badRequest(
          "Verification session expired. Please register again.",
        );

      /* FIND SESSION */
      const pending = await strapi.db
        .query("api::pending-signup.pending-signup")
        .findOne({ where: { identifier, signupToken } });

      if (!pending)
        return ctx.badRequest("Signup session expired. Please register again.");

      /* CHECK SESSION EXPIRY */
      if (Date.now() > Number(pending.expiresAt)) {
        await strapi.entityService.delete(
          "api::pending-signup.pending-signup",
          pending.id,
        );
        return ctx.badRequest("Signup session expired. Please register again.");
      }

      /* CREATE NEW OTP */
      const otp = generateOtp();
      const otpHash = await bcrypt.hash(otp, 10);

      await strapi.db.query("api::otp-request.otp-request").deleteMany({
        where: { signupToken, purpose: "register" },
      });

      await strapi.entityService.create("api::otp-request.otp-request", {
        data: {
          identifier,
          signupToken,
          otp_hash: otpHash,
          expires_at: new Date(Date.now() + 2 * 60 * 1000),
          attempts: 0,
          verified: false,
          purpose: "register",
          last_sent_at: new Date(),
        },
      });

      /* SEND */
      if (identifier.includes("@")) {
        await axios.post(
          "https://api.brevo.com/v3/smtp/email",
          {
            sender: { name: "FitFob", email: process.env.BREVO_SENDER_EMAIL },
            to: [{ email: identifier }],
            subject: "Your FitFob OTP",
            htmlContent: getOtpEmailTemplate(otp, {
              title: "FitFob Verification Code",
              subtext: "Here is your requested One-Time Password (OTP) to complete your registration:",
              validityMinutes: 2,
            }),
          },
          { headers: { "api-key": process.env.BREVO_API_KEY } },
        );
      } else {
        await sendTwilioOtp(identifier, otp);
      }

      ctx.send({
        message: "OTP resent successfully",
        signupToken,
      });
    } catch (err: any) {
      strapi.log.error("RESEND OTP ERROR", err?.response?.data || err);
      ctx.internalServerError("Failed to resend OTP");
    }
  },
};
