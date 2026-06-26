import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const org = await prisma.organization.upsert({
    where: { id: "demo-org" },
    update: {},
    create: {
      id: "demo-org",
      name: "Acme Studio",
      payoutMode: "IMPS",
    },
  });

  const password = await bcrypt.hash("demo1234", 10);
  await prisma.user.upsert({
    where: { email: "founder@acme.test" },
    update: { orgId: org.id },
    create: { email: "founder@acme.test", password, orgId: org.id },
  });

  const employees = [
    { name: "Priya Sharma", email: "priya@acme.test", monthlyGross: 6000000, bankAccount: "1112220001", bankIfsc: "HDFC0000001" },
    { name: "Rahul Verma", email: "rahul@acme.test", monthlyGross: 4500000, upiVpa: "rahul@okhdfc" },
    { name: "Aisha Khan", email: "aisha@acme.test", monthlyGross: 5200000, bankAccount: "1112220002", bankIfsc: "ICIC0000002" },
    { name: "Vikram Rao", email: "vikram@acme.test", monthlyGross: 3800000, upiVpa: "vikram@okaxis" },
  ];

  for (const e of employees) {
    const existing = await prisma.employee.findFirst({
      where: { orgId: org.id, email: e.email },
    });
    if (!existing) {
      await prisma.employee.create({ data: { ...e, orgId: org.id } });
    }
  }

  console.log("Seeded org, user (founder@acme.test / demo1234), and employees.");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
