import type {
  AssessmentExecution,
  AssessmentTemplate,
  AuditEntry
} from "../domain/assessments.js";

export interface AssessmentPage {
  items: AssessmentExecution[];
  nextCursor: string | null;
}

export interface AssessmentStore {
  findTemplate(organizationId: string, id: string): Promise<AssessmentTemplate | null>;
  saveTemplate(template: AssessmentTemplate): Promise<void>;
  saveAssessment(assessment: AssessmentExecution): Promise<void>;
  findAssessment(organizationId: string, id: string): Promise<AssessmentExecution | null>;
  listAssessments(organizationId: string, cursor?: string, limit?: number): Promise<AssessmentPage>;
  appendAudit(entry: AuditEntry): Promise<void>;
}
