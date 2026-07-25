import { Client, Connection } from "@temporalio/client";
import type { AssessmentExecution, Review, Submission } from "../domain/assessments.js";
import type { WorkflowGateway } from "../services/workflow-gateway.js";
import {
  assessmentWorkflow,
  reviewAssessmentSignal,
  submitAssessmentSignal
} from "../workflows/parent-workflow.js";

export class TemporalWorkflowGateway implements WorkflowGateway {
  constructor(
    private readonly client: Client,
    private readonly reviewTimeout: string
  ) {}

  static async connect(
    address: string,
    namespace: string,
    reviewTimeout: string
  ): Promise<TemporalWorkflowGateway> {
    const connection = await Connection.connect({ address });
    return new TemporalWorkflowGateway(new Client({ connection, namespace }), reviewTimeout);
  }

  async start(assessment: AssessmentExecution): Promise<void> {
    await this.client.workflow.start(assessmentWorkflow, {
      workflowId: assessment.workflowId,
      taskQueue: "assessflow-assessments",
      args: [{
        executionId: assessment.id,
        organizationId: assessment.organizationId,
        input: assessment.input,
        reviewTimeout: this.reviewTimeout
      }]
    });
  }
  async cancel(workflowId: string): Promise<void> {
    await this.client.workflow.getHandle(workflowId).cancel();
  }
  async submit(workflowId: string, submission: Submission): Promise<void> {
    await this.client.workflow.getHandle(workflowId).signal(submitAssessmentSignal, submission);
  }
  async review(workflowId: string, review: Review, reviewerId: string): Promise<void> {
    await this.client.workflow
      .getHandle(workflowId)
      .signal(reviewAssessmentSignal, review, reviewerId);
  }
}
