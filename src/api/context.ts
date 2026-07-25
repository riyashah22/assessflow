import { timingSafeEqual } from "node:crypto";
import { TRPCError } from "@trpc/server";
import type { FastifyRequest } from "fastify";
import type { AssessmentService } from "../services/assessment-service.js";

export interface RequestContext {
  organizationId: string;
  actorId: string;
  assessments: AssessmentService;
}

export type ActorContext = Pick<RequestContext, "organizationId" | "actorId">;

interface ContextDependencies {
  assessments: AssessmentService;
  apiKey: string;
}

export function createContextFactory(dependencies: ContextDependencies) {
  return async ({ req }: { req: FastifyRequest }): Promise<RequestContext> => {
    return {
      ...authenticateRequest(req, dependencies.apiKey),
      assessments: dependencies.assessments
    };
  };
}

export function authenticateRequest(request: FastifyRequest, apiKey: string): ActorContext {
  const suppliedKey = header(request, "x-api-key");
  if (!suppliedKey || !safeEqual(suppliedKey, apiKey)) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "A valid API key is required" });
  }

  const organizationId = header(request, "x-organization-id");
  const actorId = header(request, "x-actor-id");
  if (!organizationId || !actorId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "x-organization-id and x-actor-id headers are required"
    });
  }
  return { organizationId, actorId };
}

function header(request: FastifyRequest, name: string): string | undefined {
  const value = request.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
