"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mountSwagger = mountSwagger;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
function loadOpenApiSpec() {
    const primary = path_1.default.join(__dirname, "openapi.json");
    try {
        if (fs_1.default.existsSync(primary)) {
            return JSON.parse(fs_1.default.readFileSync(primary, "utf-8"));
        }
    }
    catch {
        /* ignore */
    }
    const fallback = path_1.default.join(__dirname, "..", "..", "src", "docs", "openapi.json");
    try {
        if (fs_1.default.existsSync(fallback)) {
            return JSON.parse(fs_1.default.readFileSync(fallback, "utf-8"));
        }
    }
    catch {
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
function mountSwagger(app, apiPrefix) {
    const spec = loadOpenApiSpec();
    app.use(`${apiPrefix}/api-docs`, swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(spec, {
        customCss: ".swagger-ui .topbar { display: none }",
        customSiteTitle: "Documentation API — Anti-fraude",
    }));
}
