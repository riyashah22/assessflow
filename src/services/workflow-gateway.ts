import type {
  AssessmentExecution,
  Review,
  Submission
} from "../domain/assessments.js";

export interface WorkflowGateway {
  start(assessment: AssessmentExecution): Promise<void>;
  cancel(workflowId: string): Promise<void>;
  submit(workflowId: string, submission: Submission): Promise<void>;
  review(workflowId: string, review: Review, reviewerId: string): Promise<void>;
}
