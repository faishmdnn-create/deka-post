import { prisma } from "./db";
import { hashPassword } from "./auth";
import { getAllRegisteredTools } from "./tools/registry";

let seededPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seededPromise) {
    seededPromise = runSeed().catch((err) => {
      seededPromise = null;
      throw err;
    });
  }
  return seededPromise;
}

async function runSeed(): Promise<void> {
  // 1. Seed Plans (configurable by Admin)
  const defaultPlans = [
    {
      slug: "free",
      name: "Free Starter",
      description: "Essential developer, productivity, and inspector tools with starter credits.",
      type: "SUBSCRIPTION",
      roleGranted: "FREE",
      priceIdr: 0,
      priceUsdCents: 0,
      billingDays: null,
      creditsIncluded: 25,
      maxFileSizeMb: 25,
      dailyQuota: 20,
      featuresJson: JSON.stringify([
        "Access to all FREE tools",
        "25 starter credits",
        "Max 25 MB per file",
        "Standard processing queue",
      ]),
      sortOrder: 1,
    },
    {
      slug: "pro-monthly",
      name: "Pro Creator",
      description: "Expanded AI Studio access, higher file limits, and monthly credit allowance.",
      type: "SUBSCRIPTION",
      roleGranted: "PRO",
      priceIdr: 79000,
      priceUsdCents: 499,
      billingDays: 30,
      creditsIncluded: 200,
      maxFileSizeMb: 250,
      dailyQuota: 150,
      featuresJson: JSON.stringify([
        "All FREE + PRO tools (including AI Studio)",
        "200 processing credits / month",
        "Max 250 MB per file",
        "Priority execution queue",
      ]),
      sortOrder: 2,
    },
    {
      slug: "premium-monthly",
      name: "Premium Studio",
      description: "Full platform access, highest quotas, and studio-grade media capacity.",
      type: "SUBSCRIPTION",
      roleGranted: "PREMIUM",
      priceIdr: 199000,
      priceUsdCents: 1299,
      billingDays: 30,
      creditsIncluded: 750,
      maxFileSizeMb: 1024,
      dailyQuota: 1000,
      featuresJson: JSON.stringify([
        "All FREE, PRO & PREMIUM tools",
        "750 processing credits / month",
        "Max 1 GB per file",
        "Dedicated priority & full history",
      ]),
      sortOrder: 3,
    },
    {
      slug: "credits-100",
      name: "100 Credits Pack",
      description: "Pay-as-you-go credit top-up that never expires.",
      type: "CREDIT_PACK",
      roleGranted: null,
      priceIdr: 35000,
      priceUsdCents: 225,
      billingDays: null,
      creditsIncluded: 100,
      maxFileSizeMb: 250,
      dailyQuota: 100,
      featuresJson: JSON.stringify([
        "100 instant processing credits",
        "No monthly commitment",
        "Automatic refund on failed jobs",
      ]),
      sortOrder: 4,
    },
    {
      slug: "credits-500",
      name: "500 Credits Pack",
      description: "High-volume credit pack with 20% bonus value.",
      type: "CREDIT_PACK",
      roleGranted: null,
      priceIdr: 140000,
      priceUsdCents: 899,
      billingDays: null,
      creditsIncluded: 500,
      maxFileSizeMb: 500,
      dailyQuota: 500,
      featuresJson: JSON.stringify([
        "500 instant processing credits",
        "20% volume savings",
        "Never expires",
      ]),
      sortOrder: 5,
    },
  ];

  for (const plan of defaultPlans) {
    await prisma.plan.upsert({
      where: { slug: plan.slug },
      update: {},
      create: plan,
    });
  }

  // 2. Seed ToolConfigs from Registry
  const tools = getAllRegisteredTools();
  for (let i = 0; i < tools.length; i++) {
    const t = tools[i];
    await prisma.toolConfig.upsert({
      where: { id: t.id },
      update: {},
      create: {
        id: t.id,
        name: t.name,
        description: t.description,
        category: t.category,
        version: t.version,
        accessTier: t.defaultAccessTier,
        creditCost: t.defaultCreditCost,
        isActive: true,
        processingMode: t.processingMode,
        maxFileSizeMb: t.maxFileSizeMb,
        sortOrder: i + 1,
      },
    });
  }

  // 3. Seed SystemSettings
  const defaultSettings = [
    { key: "ai_default_provider", value: "gemini" },
    { key: "ai_gemini_model", value: "gemini-2.5-flash" },
    { key: "ai_openai_model", value: "gpt-4o-mini" },
    { key: "platform_name", value: "DEKA POST" },
    { key: "maintenance_mode", value: "false" },
  ];
  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 4. Seed Default Announcement
  const annCount = await prisma.announcement.count();
  if (annCount === 0) {
    await prisma.announcement.create({
      data: {
        title: "Welcome to DEKA POST v1.0",
        message: "All 15 core tools across Media, Image, File, AI, Social, Developer, and Productivity modules are live.",
        level: "INFO",
        isActive: true,
      },
    });
  }

  // 5. Seed Admin & Demo User if not present
  const adminExists = await prisma.user.findUnique({ where: { email: "admin@dekapost.local" } });
  if (!adminExists) {
    await prisma.user.create({
      data: {
        email: "admin@dekapost.local",
        username: "deka_admin",
        fullName: "DEKA POST Administrator",
        passwordHash: await hashPassword("DekaAdmin2026!"),
        role: "ADMIN",
        emailVerified: true,
        creditBalance: 9999,
      },
    });
  }

  const demoExists = await prisma.user.findUnique({ where: { email: "demo@dekapost.local" } });
  if (!demoExists) {
    await prisma.user.create({
      data: {
        email: "demo@dekapost.local",
        username: "deka_demo",
        fullName: "Demo Creator",
        passwordHash: await hashPassword("DekaDemo2026!"),
        role: "FREE",
        emailVerified: true,
        creditBalance: 50,
      },
    });
  }
}
