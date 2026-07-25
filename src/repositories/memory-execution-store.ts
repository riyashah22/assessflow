import type {
  AssessmentExecution,
  AssessmentTemplate,
  AuditEntry
} from "../domain/assessments.js";
import type { AssessmentPage, AssessmentStore } from "./execution-store.js";

export class MemoryAssessmentStore implements AssessmentStore {
  readonly templates = new Map<string, AssessmentTemplate>();
  readonly assessments = new Map<string, AssessmentExecution>();
  readonly audits: AuditEntry[] = [];

  private key(organizationId: string, entityId: string): string {
    return `${organizationId}:${entityId}`;
  }

  async findTemplate(organizationId: string, id: string): Promise<AssessmentTemplate | null> {
    return this.templates.get(this.key(organizationId, id)) ?? null;
  }

  async saveTemplate(template: AssessmentTemplate): Promise<void> {
    this.templates.set(this.key(template.organizationId, template.id), structuredClone(template));
  }

  async saveAssessment(assessment: AssessmentExecution): Promise<void> {
    this.assessments.set(
      this.key(assessment.organizationId, assessment.id),
      structuredClone(assessment)
    );
  }

  async findAssessment(
    organizationId: string,
    id: string
  ): Promise<AssessmentExecution | null> {
    const value = this.assessments.get(this.key(organizationId, id));
    return value ? structuredClone(value) : null;
  }

  async listAssessments(
    organizationId: string,
    cursor?: string,
    limit = 25
  ): Promise<AssessmentPage> {
    const all = [...this.assessments.values()]
      .filter((assessment) => assessment.organizationId === organizationId)
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
    const start = cursor ? Math.max(0, all.findIndex((item) => item.id === cursor) + 1) : 0;
    const items = all.slice(start, start + limit);
    return {
      items: structuredClone(items),
      nextCursor: start + limit < all.length ? items.at(-1)?.id ?? null : null
    };
  }

  async appendAudit(entry: AuditEntry): Promise<void> {
    this.audits.push(structuredClone(entry));
  }
}
