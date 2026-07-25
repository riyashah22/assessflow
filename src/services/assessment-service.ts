import { randomUUID } from "node:crypto";
import { ConflictError, NotFoundError } from "../domain/errors.js";
import {
  assessmentInputSchema,
  newAssessment,
  reviewSchema,
  submissionSchema,
  type AssessmentExecution,
  type AssessmentInput,
  type AssessmentTemplate,
  type AuditEntry,
  type Review,
  type Submission
} from "../domain/assessments.js";
import type { AssessmentPage, AssessmentStore } from "../repositories/execution-store.js";
import type { WorkflowGateway } from "./workflow-gateway.js";

interface ActorContext {
  organizationId: string;
  actorId: string;
}

interface Candidate {
  name: string;
  email: string;
}

export class AssessmentService {
  constructor(
    private readonly store: AssessmentStore,
    private readonly workflows: WorkflowGateway
  ) {}

  async create(
    actor: ActorContext,
    templateId: string,
    rawInput: AssessmentInput
  ): Promise<AssessmentExecution> {
    const template = await this.store.findTemplate(actor.organizationId, templateId);
    if (!template) throw new NotFoundError("Assessment template not found");

    const input = assessmentInputSchema.parse(rawInput);
    if (input.questions.length !== template.questions.length) {
      throw new ConflictError("Assessment questions must match the selected template");
    }
    const assessment = newAssessment(actor.organizationId, templateId, input);
    await this.store.saveAssessment(assessment);

    try {
      await this.workflows.start(assessment);
    } catch (error) {
      assessment.status = "FAILED";
      assessment.error = error instanceof Error ? error.message : "Assessment could not start";
      assessment.completedAt = new Date();
      assessment.updatedAt = assessment.completedAt;
      await this.store.saveAssessment(assessment);
      throw error;
    }
    await this.audit(actor, "assessment.created", assessment.id, {
      candidateEmail: input.candidateEmail,
      templateId
    });
    return assessment;
  }

  async createForCandidates(
    actor: ActorContext,
    templateId: string,
    candidates: Candidate[],
    submissionDeadline: string
  ): Promise<AssessmentExecution[]> {
    const template = await this.store.findTemplate(actor.organizationId, templateId);
    if (!template) throw new NotFoundError("Assessment template not found");

    // Every candidate receives an independent workflow, so one failure or delay
    // never blocks invitations, submissions, or reviews for the other candidates.
    return Promise.all(
      candidates.map((candidate) =>
        this.create(actor, template.id, {
          candidateName: candidate.name,
          candidateEmail: candidate.email,
          role: template.role,
          questions: template.questions,
          submissionDeadline,
          reminderAfter: "24 hours"
        })
      )
    );
  }

  list(actor: ActorContext, cursor?: string, limit?: number): Promise<AssessmentPage> {
    return this.store.listAssessments(actor.organizationId, cursor, limit);
  }

  async submit(
    actor: ActorContext,
    executionId: string,
    rawSubmission: Submission
  ): Promise<AssessmentExecution> {
    const assessment = await this.requireAssessment(actor.organizationId, executionId);
    if (!["INVITED", "WAITING_SUBMISSION"].includes(assessment.status)) {
      throw new ConflictError(`Cannot submit an assessment in ${assessment.status} state`);
    }
    const submission = submissionSchema.parse(rawSubmission);
    if (submission.answers.length !== assessment.input.questions.length) {
      throw new ConflictError("Provide exactly one answer for each question");
    }
    await this.workflows.submit(assessment.workflowId, submission);
    await this.audit(actor, "assessment.submitted", assessment.id, {});
    return assessment;
  }

  async review(
    actor: ActorContext,
    executionId: string,
    rawReview: Review
  ): Promise<AssessmentExecution> {
    const assessment = await this.requireAssessment(actor.organizationId, executionId);
    if (!["EVALUATING", "WAITING_REVIEW"].includes(assessment.status)) {
      throw new ConflictError(`Cannot review an assessment in ${assessment.status} state`);
    }
    const review = reviewSchema.parse(rawReview);
    await this.workflows.review(assessment.workflowId, review, actor.actorId);
    await this.audit(actor, "assessment.reviewed", assessment.id, {
      decision: review.decision
    });
    return assessment;
  }

  async cancel(actor: ActorContext, executionId: string): Promise<AssessmentExecution> {
    const assessment = await this.requireAssessment(actor.organizationId, executionId);
    if (["COMPLETED", "EXPIRED", "FAILED", "CANCELLED"].includes(assessment.status)) {
      throw new ConflictError(`Cannot cancel an assessment in ${assessment.status} state`);
    }
    await this.workflows.cancel(assessment.workflowId);
    assessment.status = "CANCELLED";
    assessment.completedAt = new Date();
    assessment.updatedAt = assessment.completedAt;
    await this.store.saveAssessment(assessment);
    await this.audit(actor, "assessment.cancelled", assessment.id, {});
    return assessment;
  }

  async createTemplate(
    actor: ActorContext,
    name: string,
    role: string,
    questions: string[]
  ): Promise<AssessmentTemplate> {
    const template: AssessmentTemplate = {
      id: randomUUID(),
      organizationId: actor.organizationId,
      name,
      role,
      questions,
      createdAt: new Date()
    };
    await this.store.saveTemplate(template);
    await this.audit(actor, "template.created", template.id, { role, questionCount: questions.length });
    return template;
  }

  private async requireAssessment(
    organizationId: string,
    id: string
  ): Promise<AssessmentExecution> {
    const assessment = await this.store.findAssessment(organizationId, id);
    if (!assessment) throw new NotFoundError("Assessment not found");
    return assessment;
  }

  private async audit(
    actor: ActorContext,
    action: string,
    entityId: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    const entry: AuditEntry = {
      id: randomUUID(),
      organizationId: actor.organizationId,
      actorId: actor.actorId,
      action,
      entityId,
      payload,
      timestamp: new Date()
    };
    await this.store.appendAudit(entry);
  }
}
