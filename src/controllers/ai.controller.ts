import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import type { AiStatsService } from "../services/ai/AiStatsService";

const TimelineQuerySchema = z.object({
  period: z.enum(["hour", "day", "week"]).default("day"),
  days: z.coerce.number().int().min(1).max(90).default(30),
});

async function pingMlService(): Promise<{
  online: boolean;
  url: string | null;
  responseTimeMs: number | null;
  error: string | null;
  mode: "remote" | "simulated" | "fallback";
}> {
  const mlUrl = process.env.ML_SERVICE_URL?.trim() || null;
  const fallback = process.env.ML_FALLBACK_SIMULATED === "true";

  if (!mlUrl) {
    return {
      online: false,
      url: null,
      responseTimeMs: null,
      error: "ML_SERVICE_URL non configuré — le backend utilise le simulateur intégré.",
      mode: "simulated",
    };
  }

  const healthUrl = `${mlUrl.replace(/\/$/, "")}/predict`;
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(healthUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
      signal: controller.signal,
    });
    const elapsed = Date.now() - start;
    return {
      online: true,
      url: mlUrl,
      responseTimeMs: elapsed,
      error: null,
      mode: fallback ? "fallback" : "remote",
    };
  } catch (err) {
    const elapsed = Date.now() - start;
    const msg = err instanceof Error ? err.message : String(err);
    return {
      online: false,
      url: mlUrl,
      responseTimeMs: elapsed,
      error: msg,
      mode: fallback ? "fallback" : "remote",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function createAiController(deps: { aiStatsService: AiStatsService }) {
  const getStats = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await deps.aiStatsService.getGlobalStats();
      return res.status(200).json(stats);
    } catch (err) {
      return next(err);
    }
  };

  const getTimeline = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = TimelineQuerySchema.parse(req.query);
      const result = await deps.aiStatsService.getTimeline(query.period, query.days);
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  };

  const getDistribution = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await deps.aiStatsService.getScoreDistribution();
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  };

  const getModelInfo = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const info = await deps.aiStatsService.getModelInfo();
      return res.status(200).json(info);
    } catch (err) {
      return next(err);
    }
  };

  const healthCheck = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const ping = await pingMlService();

      const instructions: string[] = [];
      if (!ping.online) {
        if (!ping.url) {
          instructions.push(
            "1. Définir la variable d'environnement ML_SERVICE_URL dans le fichier .env du backend (ex: ML_SERVICE_URL=http://127.0.0.1:19090)",
            "2. Redémarrer le backend Node.js",
          );
        } else {
          instructions.push(
            `1. Vérifier que le service Python est lancé sur ${ping.url}`,
            "2. Depuis le dossier du modèle Python, exécuter : python app.py (ou uvicorn main:app --port 19090)",
            "3. Vérifier que le port est correct et qu'aucun pare-feu ne bloque la connexion",
            `4. Tester manuellement : curl -X POST ${ping.url}/predict -H "Content-Type: application/json" -d "{}"`,
          );
        }
        if (ping.mode === "fallback") {
          instructions.push(
            "Note : ML_FALLBACK_SIMULATED=true est activé — le backend utilise le simulateur intégré en attendant.",
          );
        }
      }

      return res.status(200).json({
        aiService: {
          online: ping.online,
          url: ping.url,
          responseTimeMs: ping.responseTimeMs,
          error: ping.error,
          mode: ping.mode,
        },
        fallbackActive: ping.mode === "fallback" || ping.mode === "simulated",
        message: ping.online
          ? "Le service IA est en ligne et opérationnel."
          : ping.mode === "simulated"
            ? "Aucun service IA externe configuré. Le simulateur intégré est utilisé."
            : ping.mode === "fallback"
              ? "Le service IA est hors ligne. Le simulateur de secours est actif."
              : "Le service IA est hors ligne et aucun simulateur de secours n'est configuré.",
        instructions: instructions.length > 0 ? instructions : undefined,
      });
    } catch (err) {
      return next(err);
    }
  };

  return { getStats, getTimeline, getDistribution, getModelInfo, healthCheck };
}
