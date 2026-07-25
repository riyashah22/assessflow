import { PrismaClient } from "@prisma/client";
import { loadConfig } from "../config.js";
import { LocalWorkflowGateway } from "../infrastructure/local-workflow-gateway.js";
import { PrismaAssessmentStore } from "../infrastructure/prisma-execution-store.js";
import { TemporalWorkflowGateway } from "../infrastructure/temporal-gateway.js";
import { MemoryAssessmentStore } from "../repositories/memory-execution-store.js";
import { AssessmentService } from "../services/assessment-service.js";
import { buildApp } from "./app.js";

const config = loadConfig();
const prisma = config.INFRA_MODE === "temporal" ? new PrismaClient() : null;
const store = prisma ? new PrismaAssessmentStore(prisma) : new MemoryAssessmentStore();
const workflows =
  config.INFRA_MODE === "temporal"
    ? await TemporalWorkflowGateway.connect(
        config.TEMPORAL_ADDRESS,
        config.TEMPORAL_NAMESPACE,
        config.APPROVAL_TIMEOUT
      )
    : new LocalWorkflowGateway();

const app = await buildApp(config, new AssessmentService(store, workflows));

async function shutdown(signal: string): Promise<void> {
  app.log.info({ signal }, "shutting down");
  await app.close();
  await prisma?.$disconnect();
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

await app.listen({ port: config.PORT, host: "0.0.0.0" });
