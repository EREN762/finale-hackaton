import { Resend } from "resend";

const apiKey = process.env.RESEND_API_KEY?.trim();

export const resend = apiKey ? new Resend(apiKey) : null;

if (!resend) {
  console.warn("[Resend] RESEND_API_KEY absent — les emails seront désactivés");
}

export const RESEND_FROM =
  process.env.RESEND_FROM_EMAIL?.trim() || "onboarding@resend.dev";
