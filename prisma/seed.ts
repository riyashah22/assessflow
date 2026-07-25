import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
try {
  const organization = await prisma.organization.upsert({
    where: { id: "00000000-0000-4000-8000-000000000001" },
    create: {
      id: "00000000-0000-4000-8000-000000000001",
      name: "Northstar Talent",
      plan: "TEAM"
    },
    update: {}
  });
  await prisma.assessmentTemplate.upsert({
    where: { id: "00000000-0000-4000-8000-000000000002" },
    create: {
      id: "00000000-0000-4000-8000-000000000002",
      organizationId: organization.id,
      name: "Backend Engineering Screen",
      role: "Backend Engineer",
      questions: [
        "Explain how you would design an idempotent API.",
        "How do durable workflows differ from background jobs?"
      ]
    },
    update: {}
  });
} finally {
  await prisma.$disconnect();
}
