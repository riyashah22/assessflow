import { randomUUID } from "node:crypto";
import { z } from "zod";

export const assessmentInputSchema = z.object({
  candidateName: z.string().trim().min(2).max(100),
  candidateEmail: z.string().email(),
  role: z.string().trim().min(2).max(120),
  questions: z.array(z.string().trim().min(1).max(1_000)).min(1).max(20),
  submissionDeadline: z.string().datetime(),
  reminderAfter: z.string().default("24 hours")
});

export const submissionSchema = z.object({
  answers: z.array(z.string().trim().min(1).max(10_000)).min(1).max(20),
  submittedAt: z.string().datetime()
});

export const reviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED", "REEVALUATE"]),
  feedback: z.string().trim().min(1).max(2_000)
});

export type AssessmentInput = z.infer<typeof assessmentInputSchema>;
export type Submission = z.infer<typeof submissionSchema>;
export type Review = z.infer<typeof reviewSchema>;

export type AssessmentStatus =
  | "QUEUED"
  | "INVITED"
  | "WAITING_SUBMISSION"
  | "EVALUATING"
  | "WAITING_REVIEW"
  | "COMPLETED"
  | "EXPIRED"
  | "FAILED"
  | "CANCELLED";

export interface AssessmentTemplate {
  id: string;
  organizationId: string;
  name: string;
  role: string;
  questions: string[];
  createdAt: Date;
}

export interface AssessmentExecution {
  id: string;
  organizationId: string;
  templateId: string;
  workflowId: string;
  status: AssessmentStatus;
  input: AssessmentInput;
  result: Record<string, unknown> | null;
  error: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuditEntry {
  id: string;
  organizationId: string;
  actorId: string;
  action: string;
  entityId: string;
  payload: Record<string, unknown>;
  timestamp: Date;
}

export function newAssessment(
  organizationId: string,
  templateId: string,
  input: AssessmentInput
): AssessmentExecution {
  const id = randomUUID();
  const now = new Date();
  return {
    id,
    organizationId,
    templateId,
    workflowId: `assessment-${organizationId}-${id}`,
    status: "QUEUED",
    input,
    result: null,
    error: null,
    startedAt: null,
    completedAt: null,
    createdAt: now,
    updatedAt: now
  };
}
