import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  Activities,
  AssessmentResult,
  EvaluationInput,
  EvaluationResult
} from "../workflows/contracts.js";

export function createActivities(prisma: PrismaClient): Activities {
  return {
    async markStatus(executionId, status) {
      await prisma.assessmentExecution.update({
        where: { id: executionId },
        data: {
          status: status as "INVITED" | "WAITING_SUBMISSION" | "EVALUATING" | "WAITING_REVIEW",
          ...(status === "INVITED" ? { startedAt: new Date() } : {})
        }
      });
    },
    async sendInvitation(executionId, candidateEmail, deadline) {
      await deliverEmail(prisma, {
        executionId,
        type: "INVITATION",
        recipient: candidateEmail,
        subject: "Your AssessFlow assessment is ready",
        text: `Your assessment is ready. Please submit it before ${new Date(deadline).toLocaleString()}.`
      });
    },
    async sendReminder(executionId, candidateEmail) {
      await deliverEmail(prisma, {
        executionId,
        type: "REMINDER",
        recipient: candidateEmail,
        subject: "Reminder: complete your assessment",
        text: "Your assessment is still waiting for submission. Please complete it before the deadline."
      });
    },
    async evaluateAnswers(input: EvaluationInput): Promise<EvaluationResult> {
      const answerText = input.answers.join(" ").trim();
      const completeAnswers = input.answers.filter((answer) => answer.length >= 20).length;
      const completeness = Math.round((completeAnswers / input.questions.length) * 100);
      const vocabulary = Math.min(100, new Set(answerText.toLowerCase().split(/\s+/)).size);
      const score = Math.round((completeness + vocabulary) / 2);
      return {
        score,
        summary: `Evaluated ${input.answers.length} submitted answers`
      };
    },
    async persistResult(executionId, result: AssessmentResult) {
      await prisma.assessmentExecution.update({
        where: { id: executionId },
        data: {
          status: "COMPLETED",
          result: result as unknown as Prisma.InputJsonValue,
          completedAt: new Date()
        }
      });
    },
    async expireAssessment(executionId) {
      await prisma.assessmentExecution.update({
        where: { id: executionId },
        data: { status: "EXPIRED", completedAt: new Date() }
      });
    },
    async sendResult(executionId, candidateEmail, decision) {
      await deliverEmail(prisma, {
        executionId,
        type: "RESULT",
        recipient: candidateEmail,
        subject: "Your assessment result",
        text: `Your assessment review is complete. Decision: ${decision}.`
      });
    }
  };
}

interface EmailMessage {
  executionId: string;
  type: "INVITATION" | "REMINDER" | "RESULT";
  recipient: string;
  subject: string;
  text: string;
}

async function deliverEmail(prisma: PrismaClient, message: EmailMessage): Promise<void> {
  const notification = await prisma.assessmentNotification.upsert({
    where: {
      executionId_type: {
        executionId: message.executionId,
        type: message.type
      }
    },
    create: {
      executionId: message.executionId,
      type: message.type,
      recipient: message.recipient,
      status: "PENDING"
    },
    update: {
      recipient: message.recipient,
      status: "PENDING",
      error: null
    }
  });

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    await prisma.assessmentNotification.update({
      where: { id: notification.id },
      data: { status: "SIMULATED", sentAt: new Date() }
    });
    console.info("Email simulated because RESEND_API_KEY is not configured", message);
    return;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        "idempotency-key": `${message.executionId}-${message.type}`
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "AssessFlow <onboarding@resend.dev>",
        to: [message.recipient],
        subject: message.subject,
        text: message.text
      }),
      signal: AbortSignal.timeout(15_000)
    });
    const body = await response.json() as { id?: string; message?: string };
    if (!response.ok) {
      throw new Error(body.message ?? `Email provider returned HTTP ${response.status}`);
    }
    await prisma.assessmentNotification.update({
      where: { id: notification.id },
      data: {
        status: "SENT",
        providerId: body.id,
        sentAt: new Date()
      }
    });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "Unknown email error";
    await prisma.assessmentNotification.update({
      where: { id: notification.id },
      data: { status: "FAILED", error: messageText }
    });
    // Throwing lets Temporal apply the activity retry policy.
    throw error;
  }
}
