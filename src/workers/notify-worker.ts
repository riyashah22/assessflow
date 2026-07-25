import { PrismaClient } from "@prisma/client";
import { NativeConnection, Worker } from "@temporalio/worker";
import { createActivities } from "../activities/assessment-activities.js";
import { loadConfig } from "../config.js";

const config = loadConfig();
const connection = await NativeConnection.connect({ address: config.TEMPORAL_ADDRESS });
const prisma = new PrismaClient();
const worker = await Worker.create({
  connection,
  namespace: config.TEMPORAL_NAMESPACE,
  taskQueue: "assessflow-notifications",
  activities: createActivities(prisma)
});

try {
  await worker.run();
} finally {
  await prisma.$disconnect();
  await connection.close();
}
