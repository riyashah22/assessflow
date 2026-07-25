import type { AssessmentInput, Review, Submission } from "../domain/assessments.js";

export interface AssessmentWorkflowInput {
  executionId: string;
  organizationId: string;
  input: AssessmentInput;
  reviewTimeout: string;
}

export interface EvaluationInput {
  executionId: string;
  questions: string[];
  answers: string[];
}

export interface EvaluationResult {
  score: number;
  summary: string;
}

export interface AssessmentResult {
  submission: Submission;
  evaluation: EvaluationResult;
  review: Review;
}

export interface Activities {
  markStatus(executionId: string, status: string): Promise<void>;
  sendInvitation(executionId: string, candidateEmail: string, deadline: string): Promise<void>;
  sendReminder(executionId: string, candidateEmail: string): Promise<void>;
  evaluateAnswers(input: EvaluationInput): Promise<EvaluationResult>;
  persistResult(executionId: string, result: AssessmentResult): Promise<void>;
  expireAssessment(executionId: string): Promise<void>;
  sendResult(executionId: string, candidateEmail: string, decision: string): Promise<void>;
}
