import type { AssessmentExecution, Review, Submission } from "../domain/assessments.js";
import type { WorkflowGateway } from "../services/workflow-gateway.js";

export class LocalWorkflowGateway implements WorkflowGateway {
  readonly started = new Set<string>();

  async start(assessment: AssessmentExecution): Promise<void> {
    this.started.add(assessment.workflowId);
  }
  async cancel(workflowId: string): Promise<void> {
    this.started.delete(workflowId);
  }
  async submit(workflowId: string, _submission: Submission): Promise<void> {
    void _submission;
    this.requireRunning(workflowId);
  }
  async review(workflowId: string, _review: Review, _reviewerId: string): Promise<void> {
    void _review;
    void _reviewerId;
    this.requireRunning(workflowId);
  }
  private requireRunning(workflowId: string): void {
    if (!this.started.has(workflowId)) throw new Error("Workflow is not running");
  }
}
