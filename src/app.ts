import cors from "cors";
import express from "express";
import { transactionsRouter } from "./routes/transactions.routes";
import { authRouter } from "./routes/auth.routes";
import { usersRouter } from "./routes/users.routes";
import { mlRouter } from "./routes/ml.routes";
import { aiRouter } from "./routes/ai.routes";
import { disputeRouter } from "./routes/dispute.routes";
import { configRouter } from "./routes/config.routes";
import { errorMiddleware } from "./middlewares/error.middleware";
import { globalLimiter, authLimiter, retrainLimiter } from "./middlewares/rateLimit.middleware";
import { mountSwagger } from "./docs/swagger";
import { API_PREFIX, API_VERSIONED_PREFIX } from "./config/publicApi";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(globalLimiter);

mountSwagger(app, API_PREFIX);

app.use(`${API_VERSIONED_PREFIX}/auth`, authLimiter);
app.use(`${API_VERSIONED_PREFIX}/ml`, retrainLimiter);

app.use(API_VERSIONED_PREFIX, transactionsRouter);
app.use(API_VERSIONED_PREFIX, authRouter);
app.use(API_VERSIONED_PREFIX, usersRouter);
app.use(API_VERSIONED_PREFIX, mlRouter);
app.use(API_VERSIONED_PREFIX, aiRouter);
app.use(API_VERSIONED_PREFIX, disputeRouter);

app.use(API_PREFIX, configRouter);

app.use(errorMiddleware);

export default app;
