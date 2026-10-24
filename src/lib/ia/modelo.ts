import "server-only";
import { google } from "@ai-sdk/google";
import { anthropic } from "@ai-sdk/anthropic";

// Escolhe a IA pelo .env.local:
//   IA_PROVEDOR=gemini (padrão) ou claude
//   IA_MODELO=nome do modelo (opcional, para trocar sem mexer no código)
export function modeloDeIA() {
  const provedor = process.env.IA_PROVEDOR ?? "gemini";

  if (provedor === "claude") {
    return anthropic(process.env.IA_MODELO ?? "claude-sonnet-5-5");
  }

  return google(process.env.IA_MODELO ?? "gemini-3.6-flash");
}
