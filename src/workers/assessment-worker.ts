import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { NativeConnection, Worker } from "@temporalio/worker";
import { createActivities } from "../activities/assessment-activities.js";
import { loadConfig } from "../config.js";

const config = loadConfig();
const connection = await NativeConnection.connect({ address: config.TEMPORAL_ADDRESS });
const prisma = new PrismaClient();
const sourceExtension = import.meta.url.endsWith(".ts") ? "ts" : "js";
const workflowsPath = fileURLToPath(
  new URL(`../workflows/index.${sourceExtension}`, import.meta.url)
);
const worker = await Worker.create({
  connection,
  namespace: config.TEMPORAL_NAMESPACE,
  taskQueue: "assessflow-assessments",
  workflowsPath,
  activities: createActivities(prisma)
});

try {
  await worker.run();
} finally {
  await prisma.$disconnect();
  await connection.close();
}
