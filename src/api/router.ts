import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { z } from "zod";
import {
  assessmentInputSchema,
  reviewSchema,
  submissionSchema
} from "../domain/assessments.js";
import { ConflictError, NotFoundError } from "../domain/errors.js";
import type { RequestContext } from "./context.js";

const t = initTRPC.context<RequestContext>().create({ transformer: superjson });
const procedure = t.procedure.use(async ({ ctx, next }) => {
  try {
    return await next({ ctx });
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw new TRPCError({ code: "NOT_FOUND", message: error.message });
    }
    if (error instanceof ConflictError) {
      throw new TRPCError({ code: "CONFLICT", message: error.message });
    }
    throw error;
  }
});

export const appRouter = t.router({
  assessment: t.router({
    create: procedure
      .input(z.object({ templateId: z.string().uuid(), input: assessmentInputSchema }))
      .mutation(({ ctx, input }) =>
        ctx.assessments.create(ctx, input.templateId, input.input)
      ),
    createMany: procedure
      .input(z.object({
        templateId: z.string().uuid(),
        candidates: z.array(z.object({
          name: z.string().trim().min(2).max(100),
          email: z.string().email()
        })).min(1).max(50),
        submissionDeadline: z.string().datetime()
      }))
      .mutation(({ ctx, input }) =>
        ctx.assessments.createForCandidates(
          ctx,
          input.templateId,
          input.candidates,
          input.submissionDeadline
        )
      ),
    list: procedure
      .input(z.object({
        cursor: z.string().uuid().optional(),
        limit: z.number().int().min(1).max(100).default(25)
      }).default({ limit: 25 }))
      .query(({ ctx, input }) => ctx.assessments.list(ctx, input.cursor, input.limit)),
    submit: procedure
      .input(z.object({ executionId: z.string().uuid(), submission: submissionSchema }))
      .mutation(({ ctx, input }) =>
        ctx.assessments.submit(ctx, input.executionId, input.submission)
      ),
    review: procedure
      .input(z.object({ executionId: z.string().uuid(), review: reviewSchema }))
      .mutation(({ ctx, input }) =>
        ctx.assessments.review(ctx, input.executionId, input.review)
      ),
    cancel: procedure
      .input(z.object({ executionId: z.string().uuid() }))
      .mutation(({ ctx, input }) => ctx.assessments.cancel(ctx, input.executionId))
  }),
  template: t.router({
    create: procedure
      .input(z.object({
        name: z.string().trim().min(1).max(100),
        role: z.string().trim().min(2).max(120),
        questions: z.array(z.string().trim().min(1).max(1_000)).min(1).max(20)
      }))
      .mutation(({ ctx, input }) =>
        ctx.assessments.createTemplate(ctx, input.name, input.role, input.questions)
      )
  })
});

export type AppRouter = typeof appRouter;
