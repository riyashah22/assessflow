import { beforeEach, describe, expect, it } from "vitest";
import type {
  AssessmentExecution,
  AssessmentTemplate,
  Review,
  Submission
} from "../src/domain/assessments.js";
import { ConflictError, NotFoundError } from "../src/domain/errors.js";
import { MemoryAssessmentStore } from "../src/repositories/memory-execution-store.js";
import { AssessmentService } from "../src/services/assessment-service.js";
import type { WorkflowGateway } from "../src/services/workflow-gateway.js";

class RecordingGateway implements WorkflowGateway {
  started: AssessmentExecution[] = [];
  submitted: Submission[] = [];
  reviewed: Review[] = [];
  cancelled: string[] = [];
  startError?: Error;
  async start(value: AssessmentExecution) {
    if (this.startError) throw this.startError;
    this.started.push(value);
  }
  async cancel(workflowId: string) { this.cancelled.push(workflowId); }
  async submit(_workflowId: string, value: Submission) { this.submitted.push(value); }
  async review(_workflowId: string, value: Review) { this.reviewed.push(value); }
}

const actor = { organizationId: "org-a", actorId: "reviewer-1" };
const templateId = "9df689c1-590a-4e9b-9bb2-5d3373865e18";
const input = {
  candidateName: "Ada Lovelace",
  candidateEmail: "ada@example.com",
  role: "Backend Engineer",
  questions: ["Explain idempotency"],
  submissionDeadline: "2030-01-01T00:00:00.000Z",
  reminderAfter: "24 hours"
};
let store: MemoryAssessmentStore;
let gateway: RecordingGateway;
let service: AssessmentService;

beforeEach(async () => {
  store = new MemoryAssessmentStore();
  gateway = new RecordingGateway();
  service = new AssessmentService(store, gateway);
  const template: AssessmentTemplate = {
    id: templateId,
    organizationId: actor.organizationId,
    name: "Backend screen",
    role: "Backend Engineer",
    questions: input.questions,
    createdAt: new Date()
  };
  await store.saveTemplate(template);
});

describe("AssessmentService", () => {
  it("starts a tenant-owned assessment workflow", async () => {
    const assessment = await service.create(actor, templateId, input);
    expect(assessment.status).toBe("QUEUED");
    expect(gateway.started).toHaveLength(1);
    expect(store.audits[0]?.action).toBe("assessment.created");
  });

  it("starts one independent workflow for every candidate", async () => {
    const assessments = await service.createForCandidates(
      actor,
      templateId,
      [
        { name: "Ada Lovelace", email: "ada@example.com" },
        { name: "Grace Hopper", email: "grace@example.com" }
      ],
      "2030-01-01T00:00:00.000Z"
    );

    expect(assessments).toHaveLength(2);
    expect(gateway.started).toHaveLength(2);
    expect(assessments.map((assessment) => assessment.input.candidateEmail)).toEqual([
      "ada@example.com",
      "grace@example.com"
    ]);
  });

  it("does not expose templates from another tenant", async () => {
    await expect(service.create(
      { organizationId: "org-b", actorId: "reviewer-2" },
      templateId,
      input
    )).rejects.toBeInstanceOf(NotFoundError);
  });

  it("persists failure when Temporal cannot start", async () => {
    gateway.startError = new Error("Temporal unavailable");
    await expect(service.create(actor, templateId, input)).rejects.toThrow("Temporal unavailable");
    expect([...store.assessments.values()][0]?.status).toBe("FAILED");
  });

  it("accepts a candidate submission only while waiting", async () => {
    const assessment = await service.create(actor, templateId, input);
    assessment.status = "WAITING_SUBMISSION";
    await store.saveAssessment(assessment);
    await service.submit(actor, assessment.id, {
      answers: ["Use a unique request key and persist its result."],
      submittedAt: new Date().toISOString()
    });
    expect(gateway.submitted).toHaveLength(1);
  });

  it("rejects review before evaluation", async () => {
    const assessment = await service.create(actor, templateId, input);
    await expect(service.review(actor, assessment.id, {
      decision: "APPROVED",
      feedback: "Looks good"
    })).rejects.toBeInstanceOf(ConflictError);
  });

  it("paginates without leaking tenants", async () => {
    await Promise.all(Array.from({ length: 3 }, () => service.create(actor, templateId, input)));
    const first = await service.list(actor, undefined, 2);
    const second = await service.list(actor, first.nextCursor ?? undefined, 2);
    expect(first.items).toHaveLength(2);
    expect(second.items).toHaveLength(1);
  });
});
