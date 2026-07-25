import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { TRPCError } from "@trpc/server";
import { fastifyTRPCPlugin } from "@trpc/server/adapters/fastify";
import Fastify, { type FastifyInstance } from "fastify";
import { Redis } from "ioredis";
import { collectDefaultMetrics, Registry } from "prom-client";
import { ZodError, z } from "zod";
import type { Config } from "../config.js";
import {
  assessmentInputSchema,
  reviewSchema,
  submissionSchema
} from "../domain/assessments.js";
import { ConflictError, NotFoundError } from "../domain/errors.js";
import type { AssessmentService } from "../services/assessment-service.js";
import { renderDashboard } from "../ui/dashboard.js";
import { authenticateRequest, createContextFactory } from "./context.js";
import { appRouter } from "./router.js";

export async function buildApp(
  config: Config,
  assessments: AssessmentService
): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: config.LOG_LEVEL } });
  const redis = config.REDIS_URL ? new Redis(config.REDIS_URL, { lazyConnect: true }) : undefined;
  if (redis) {
    await redis.connect();
    app.addHook("onClose", async () => redis.disconnect());
  }
  const metrics = new Registry();
  collectDefaultMetrics({ register: metrics, prefix: "assessflow_" });
  await app.register(cors, { origin: false });
  await app.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
    redis,
    keyGenerator: (request) => String(request.headers["x-organization-id"] ?? request.ip)
  });
  await app.register(fastifyTRPCPlugin, {
    prefix: "/trpc",
    trpcOptions: {
      router: appRouter,
      createContext: createContextFactory({ assessments, apiKey: config.API_KEY })
    }
  });
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({ error: "Invalid request", details: error.flatten() });
    }
    if (error instanceof NotFoundError) return reply.code(404).send({ error: error.message });
    if (error instanceof ConflictError) return reply.code(409).send({ error: error.message });
    if (error instanceof TRPCError) {
      return reply.code(error.code === "UNAUTHORIZED" ? 401 : 400).send({ error: error.message });
    }
    if (error instanceof Error && "statusCode" in error) {
      const status = error.statusCode;
      if (typeof status === "number" && status >= 400 && status < 500) {
        return reply.code(status).send({ error: error.message });
      }
    }
    app.log.error(error);
    return reply.code(500).send({ error: "Internal server error" });
  });

  app.get("/", async (_request, reply) => reply.type("text/html").send(renderDashboard()));
  app.get("/health", async () => ({ status: "ok", product: "AssessFlow", mode: config.INFRA_MODE }));
  app.get("/metrics", async (_request, reply) => {
    reply.header("content-type", metrics.contentType);
    return metrics.metrics();
  });

  const templateSchema = z.object({
    name: z.string().trim().min(1).max(100),
    role: z.string().trim().min(2).max(120),
    questions: z.array(z.string().trim().min(1).max(1_000)).min(1).max(20)
  });
  app.post("/api/templates", async (request, reply) => {
    const actor = authenticateRequest(request, config.API_KEY);
    const input = templateSchema.parse(request.body);
    return reply.code(201).send(
      await assessments.createTemplate(actor, input.name, input.role, input.questions)
    );
  });
  app.get("/api/assessments", async (request) => {
    return assessments.list(authenticateRequest(request, config.API_KEY));
  });
  app.post("/api/assessments", async (request, reply) => {
    const actor = authenticateRequest(request, config.API_KEY);
    const input = z.object({
      templateId: z.string().uuid(),
      input: assessmentInputSchema
    }).parse(request.body);
    return reply.code(202).send(await assessments.create(actor, input.templateId, input.input));
  });
  app.post("/api/assessments/bulk", async (request, reply) => {
    const actor = authenticateRequest(request, config.API_KEY);
    const input = z.object({
      templateId: z.string().uuid(),
      candidates: z.array(z.object({
        name: z.string().trim().min(2).max(100),
        email: z.string().email()
      })).min(1).max(50),
      submissionDeadline: z.string().datetime()
    }).parse(request.body);
    const items = await assessments.createForCandidates(
      actor,
      input.templateId,
      input.candidates,
      input.submissionDeadline
    );
    return reply.code(202).send({ items, count: items.length });
  });
  app.post("/api/assessments/:id/submit", async (request) => {
    const actor = authenticateRequest(request, config.API_KEY);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return assessments.submit(actor, id, submissionSchema.parse(request.body));
  });
  app.post("/api/assessments/:id/review", async (request) => {
    const actor = authenticateRequest(request, config.API_KEY);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return assessments.review(actor, id, reviewSchema.parse(request.body));
  });
  app.post("/api/assessments/:id/cancel", async (request) => {
    const actor = authenticateRequest(request, config.API_KEY);
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    return assessments.cancel(actor, id);
  });
  return app;
}
