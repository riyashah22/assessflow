import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  AssessmentExecution,
  AssessmentInput,
  AssessmentTemplate,
  AuditEntry
} from "../domain/assessments.js";
import type { AssessmentPage, AssessmentStore } from "../repositories/execution-store.js";

export class PrismaAssessmentStore implements AssessmentStore {
  constructor(private readonly prisma: PrismaClient) {}

  async findTemplate(organizationId: string, id: string): Promise<AssessmentTemplate | null> {
    const row = await this.prisma.assessmentTemplate.findFirst({ where: { id, organizationId } });
    return row ? { ...row, questions: row.questions as string[] } : null;
  }

  async saveTemplate(template: AssessmentTemplate): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.organization.upsert({
        where: { id: template.organizationId },
        create: {
          id: template.organizationId,
          name: `Organization ${template.organizationId.slice(0, 8)}`,
          plan: "FREE"
        },
        update: {}
      }),
      this.prisma.assessmentTemplate.upsert({
        where: { id: template.id },
        create: { ...template, questions: template.questions },
        update: { name: template.name, role: template.role, questions: template.questions }
      })
    ]);
  }

  async saveAssessment(assessment: AssessmentExecution): Promise<void> {
    await this.prisma.assessmentExecution.upsert({
      where: { id: assessment.id },
      create: {
        ...assessment,
        input: assessment.input as Prisma.InputJsonValue,
        result: assessment.result as Prisma.InputJsonValue
      },
      update: {
        status: assessment.status,
        result: assessment.result as Prisma.InputJsonValue,
        error: assessment.error,
        startedAt: assessment.startedAt,
        completedAt: assessment.completedAt,
        updatedAt: assessment.updatedAt
      }
    });
  }

  async findAssessment(
    organizationId: string,
    id: string
  ): Promise<AssessmentExecution | null> {
    const row = await this.prisma.assessmentExecution.findFirst({ where: { id, organizationId } });
    return row ? this.mapAssessment(row) : null;
  }

  async listAssessments(
    organizationId: string,
    cursor?: string,
    limit = 25
  ): Promise<AssessmentPage> {
    const rows = await this.prisma.assessmentExecution.findMany({
      where: { organizationId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
    });
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map((row) => this.mapAssessment(row));
    return { items, nextCursor: hasMore ? items.at(-1)?.id ?? null : null };
  }

  async appendAudit(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: { ...entry, payload: entry.payload as Prisma.InputJsonValue }
    });
  }

  private mapAssessment(row: {
    id: string;
    organizationId: string;
    templateId: string;
    workflowId: string;
    status: string;
    input: Prisma.JsonValue;
    result: Prisma.JsonValue | null;
    error: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): AssessmentExecution {
    return {
      ...row,
      status: row.status as AssessmentExecution["status"],
      input: row.input as AssessmentInput,
      result: row.result as Record<string, unknown> | null
    };
  }
}
