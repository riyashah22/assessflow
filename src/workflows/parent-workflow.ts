import {
  condition,
  defineSignal,
  proxyActivities,
  setHandler,
  sleep
} from "@temporalio/workflow";
import type { Review, Submission } from "../domain/assessments.js";
import type {
  Activities,
  AssessmentResult,
  AssessmentWorkflowInput
} from "./contracts.js";

export const submitAssessmentSignal = defineSignal<[Submission]>("submitAssessment");
export const reviewAssessmentSignal = defineSignal<[Review, string]>("reviewAssessment");

const activities = proxyActivities<Activities>({
  startToCloseTimeout: "2 minutes",
  retry: { initialInterval: "2 seconds", backoffCoefficient: 2, maximumAttempts: 5 }
});

const notifications = proxyActivities<
  Pick<Activities, "sendInvitation" | "sendReminder" | "sendResult">
>({
  taskQueue: "assessflow-notifications",
  startToCloseTimeout: "1 minute",
  retry: { initialInterval: "2 seconds", backoffCoefficient: 2, maximumAttempts: 5 }
});

export async function assessmentWorkflow(
  workflowInput: AssessmentWorkflowInput
): Promise<AssessmentResult | { expired: true }> {
  let submission: Submission | undefined;
  let review: Review | undefined;

  setHandler(submitAssessmentSignal, (value) => {
    submission = value;
  });
  setHandler(reviewAssessmentSignal, (value, reviewerId) => {
    review = { ...value, feedback: `${value.feedback} — reviewed by ${reviewerId}` };
  });

  await activities.markStatus(workflowInput.executionId, "INVITED");
  await notifications.sendInvitation(
    workflowInput.executionId,
    workflowInput.input.candidateEmail,
    workflowInput.input.submissionDeadline
  );
  await activities.markStatus(workflowInput.executionId, "WAITING_SUBMISSION");

  // A durable timer survives restarts without keeping an application process alive.
  await Promise.race([
    condition(() => submission !== undefined),
    sleep(workflowInput.input.reminderAfter)
  ]);
  if (!submission) {
    await notifications.sendReminder(
      workflowInput.executionId,
      workflowInput.input.candidateEmail
    );
  }
  const millisecondsToDeadline = Math.max(
    0,
    new Date(workflowInput.input.submissionDeadline).getTime() - Date.now()
  );
  const submitted = await condition(() => submission !== undefined, millisecondsToDeadline);
  if (!submitted || !submission) {
    await activities.expireAssessment(workflowInput.executionId);
    return { expired: true };
  }

  await activities.markStatus(workflowInput.executionId, "EVALUATING");
  const evaluation = await activities.evaluateAnswers({
    executionId: workflowInput.executionId,
    questions: workflowInput.input.questions,
    answers: submission.answers
  });

  await activities.markStatus(workflowInput.executionId, "WAITING_REVIEW");
  const reviewed = await condition(() => review !== undefined, workflowInput.reviewTimeout);
  if (!reviewed || !review) {
    throw new Error("Reviewer decision window expired");
  }

  const result: AssessmentResult = {
    submission,
    evaluation,
    review
  };
  await activities.persistResult(workflowInput.executionId, result);
  await notifications.sendResult(
    workflowInput.executionId,
    workflowInput.input.candidateEmail,
    review.decision
  );
  return result;
}
