import fs from "fs";
import path from "path";
import type { Express } from "express";
import swaggerUi from "swagger-ui-express";
import { API_VERSIONED_PREFIX } from "../config/publicApi";

function loadOpenApiSpec(): Record<string, unknown> {
  const primary = path.join(__dirname, "openapi.json");
  try {
    if (fs.existsSync(primary)) {
      return JSON.parse(fs.readFileSync(primary, "utf-8")) as Record<string, unknown>;
    }
  } catch {
    /* ignore */
  }
  const fallback = path.join(__dirname, "..", "..", "src", "docs", "openapi.json");
  try {
    if (fs.existsSync(fallback)) {
      return JSON.parse(fs.readFileSync(fallback, "utf-8")) as Record<string, unknown>;
    }
  } catch {
    /* ignore */
  }
  return {
    openapi: "3.0.3",
    info: {
      title: "API Anti-fraude",
      description: "Spécification indisponible — vérifiez la présence de openapi.json.",
      version: "1.0.0",
    },
    paths: {},
  };
}

export function mountSwagger(app: Express, apiPrefix: string) {
  const spec = loadOpenApiSpec();
  spec.servers = [
    { url: API_VERSIONED_PREFIX, description: "API versionnée (v1)" },
  ];
  app.use(
    `${apiPrefix}/api-docs`,
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      customCss: ".swagger-ui .topbar { display: none }",
      customSiteTitle: "Documentation API — Anti-fraude (v1)",
    }),
  );
}
