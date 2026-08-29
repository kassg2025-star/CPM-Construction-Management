import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding CPM Platform (Supabase PostgreSQL)...");

  const passwordHash = await bcrypt.hash("Admin1234!", 12);
  const viewerHash  = await bcrypt.hash("Viewer1234!", 12);

  // ── USERS ─────────────────────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where:  { email: "admin@cpm.com" },
    update: {},
    create: { name: "Ahmed Al-Rashid", email: "admin@cpm.com", password: passwordHash, role: "PROJECT_MANAGER" },
  });
  const pm = await prisma.user.upsert({
    where:  { email: "pm@cpm.com" },
    update: {},
    create: { name: "Sarah Johnson", email: "pm@cpm.com", password: passwordHash, role: "SUPER_ADMIN" },
  });
  const siteEng = await prisma.user.upsert({
    where:  { email: "site@cpm.com" },
    update: {},
    create: { name: "Mohammed Al-Farsi", email: "site@cpm.com", password: passwordHash, role: "SITE_ENGINEER" },
  });
  const qs = await prisma.user.upsert({
    where:  { email: "qs@cpm.com" },
    update: {},
    create: { name: "David Okafor", email: "qs@cpm.com", password: passwordHash, role: "QUANTITY_SURVEYOR" },
  });
  const viewer = await prisma.user.upsert({
    where:  { email: "viewer@cpm.com" },
    update: {},
    create: { name: "Client Representative", email: "viewer@cpm.com", password: viewerHash, role: "VIEWER" },
  });
  console.log("✅ Users seeded");

  // ── PROJECT ───────────────────────────────────────────────────────────────
  let project = await prisma.project.findFirst({ where: { projectCode: "TOWER-2024" } });
  if (!project) {
    project = await prisma.project.create({
      data: {
        projectCode:      "TOWER-2024",
        name:             "Skyline Tower — Mixed Use Development",
        client:           "Gulf Real Estate Development LLC",
        contractor:       "Professional Construction Co.",
        consultant:       "Al-Farsi Consulting Engineers",
        location:         "Downtown Dubai, UAE",
        projectManager:   admin.name,
        startDate:        new Date("2024-01-15"),
        completionDate:   new Date("2026-12-31"),
        contractDuration: 1080,
        status:           "ACTIVE",
      },
    });
  }
  console.log("✅ Project:", project.name);

  // ── PROJECT MEMBERS ───────────────────────────────────────────────────────
  for (const { userId, role } of [
    { userId: admin.id,   role: "PROJECT_MANAGER" },
    { userId: pm.id,      role: "SUPER_ADMIN" },
    { userId: siteEng.id, role: "SITE_ENGINEER" },
    { userId: qs.id,      role: "QUANTITY_SURVEYOR" },
    { userId: viewer.id,  role: "VIEWER" },
  ]) {
    const exists = await prisma.projectMember.findFirst({
      where: { projectId: project.id, userId },
    });
    if (!exists) {
      await prisma.projectMember.create({
        data: { projectId: project.id, userId, role },
      });
    }
  }

  // ── CONTRACT ──────────────────────────────────────────────────────────────
  if (!(await prisma.contract.findUnique({ where: { projectId: project.id } }))) {
    await prisma.contract.create({
      data: {
        projectId:        project.id,
        contractNumber:   "GRD-2024-001",
        contractType:     "LUMP_SUM",
        originalValue:    76881056.13,
        vat:              5,
        valueIncludingVat: 80725108.94,
        advancePayment:   7688105.61,
        retentionPercent: 5,
        startDate:        new Date("2024-01-15"),
        completionDate:   new Date("2026-12-31"),
      },
    });
  }
  console.log("✅ Contract seeded");

  // ── BOQ ───────────────────────────────────────────────────────────────────
  const boqDefs = [
    { boqNo: "01.01", desc: "Site Establishment & Mobilization",    unit: "ls",  qty: 1,      rate: 850000,  pct: 100 },
    { boqNo: "02.01", desc: "Bulk Excavation — Basements (B1-B3)",  unit: "m³",  qty: 45000,  rate: 18.5,    pct: 100 },
    { boqNo: "03.01", desc: "Bored Piles Ø900mm, L=30m",            unit: "no.", qty: 180,    rate: 28500,   pct: 100 },
    { boqNo: "03.02", desc: "Raft Foundation — Grade C50",          unit: "m³",  qty: 4200,   rate: 310,     pct: 95  },
    { boqNo: "03.03", desc: "Rebar Supply & Fix — Raft",            unit: "ton", qty: 620,    rate: 1850,    pct: 95  },
    { boqNo: "04.01", desc: "Columns — Grade C50 Concrete",         unit: "m³",  qty: 2200,   rate: 380,     pct: 65  },
    { boqNo: "04.02", desc: "Flat Slabs — Grade C40",               unit: "m³",  qty: 18500,  rate: 295,     pct: 55  },
    { boqNo: "04.03", desc: "Rebar — Superstructure",               unit: "ton", qty: 3800,   rate: 1780,    pct: 58  },
    { boqNo: "05.01", desc: "100mm Lightweight Blocks (Partition)",  unit: "m²",  qty: 28000,  rate: 42,      pct: 30  },
    { boqNo: "06.01", desc: "Internal Plastering",                  unit: "m²",  qty: 85000,  rate: 28,      pct: 15  },
    { boqNo: "06.02", desc: "Floor Tiling — 600×600mm",             unit: "m²",  qty: 52000,  rate: 95,      pct: 8   },
    { boqNo: "07.01", desc: "Curtain Wall System",                  unit: "m²",  qty: 18500,  rate: 380,     pct: 20  },
    { boqNo: "08.01", desc: "Cold Water Distribution System",       unit: "ls",  qty: 1,      rate: 2800000, pct: 20  },
    { boqNo: "09.01", desc: "Main Distribution Board (MDB)",        unit: "ls",  qty: 1,      rate: 850000,  pct: 25  },
    { boqNo: "10.01", desc: "Central HVAC Plant",                   unit: "ls",  qty: 1,      rate: 5800000, pct: 10  },
    { boqNo: "11.01", desc: "External Hardscaping & Landscaping",   unit: "ls",  qty: 1,      rate: 1800000, pct: 0   },
    { boqNo: "12.01", desc: "Testing & Commissioning — All Systems",unit: "ls",  qty: 1,      rate: 650000,  pct: 0   },
    { boqNo: "13.01", desc: "Handover Documentation & Training",    unit: "ls",  qty: 1,      rate: 180000,  pct: 0   },
  ];

  for (let i = 0; i < boqDefs.length; i++) {
    const b = boqDefs[i];
    const exists = await prisma.bOQItem.findFirst({ where: { projectId: project.id, boqNo: b.boqNo } });
    if (exists) continue;
    const execQty = (b.qty * b.pct) / 100;
    await prisma.bOQItem.create({
      data: {
        projectId:      project.id,
        boqNo:          b.boqNo,
        description:    b.desc,
        unit:           b.unit,
        originalQty:    b.qty,
        revisedQty:     b.qty,
        rate:           b.rate,
        originalAmount: b.qty * b.rate,
        revisedAmount:  b.qty * b.rate,
        executedQty:    execQty,
        progress:       b.pct,
        plannedValue:   b.qty * b.rate * 0.75,
        earnedValue:    execQty * b.rate,
        actualCost:     execQty * b.rate * 0.98,
        sortOrder:      i,
      },
    });
  }
  console.log("✅ BOQ seeded:", boqDefs.length, "items");

  // ── ACTIVITIES ────────────────────────────────────────────────────────────
  const actDefs = [
    { code: "A001", name: "Site Setup & Mobilization",     start: "2024-01-15", finish: "2024-02-15", dur: 31,  planned: 100, actual: 100, critical: false, weight: 2  },
    { code: "A002", name: "Excavation — Basements",        start: "2024-02-16", finish: "2024-04-30", dur: 74,  planned: 100, actual: 100, critical: true,  weight: 5  },
    { code: "A003", name: "Piling Works",                  start: "2024-03-15", finish: "2024-06-30", dur: 107, planned: 100, actual: 100, critical: true,  weight: 8  },
    { code: "A004", name: "Raft Foundation",               start: "2024-07-01", finish: "2024-09-30", dur: 91,  planned: 100, actual: 100, critical: true,  weight: 10 },
    { code: "A005", name: "Basement Walls & Slabs",        start: "2024-08-01", finish: "2025-02-28", dur: 211, planned: 100, actual: 90,  critical: true,  weight: 12 },
    { code: "A006", name: "Ground & Lower Floors",         start: "2025-01-15", finish: "2025-06-30", dur: 166, planned: 80,  actual: 70,  critical: true,  weight: 12 },
    { code: "A007", name: "Mid Floors Structure (11-25)",  start: "2025-06-01", finish: "2025-12-31", dur: 213, planned: 40,  actual: 30,  critical: true,  weight: 12 },
    { code: "A008", name: "Upper Floors Structure (26-45)",start: "2025-10-01", finish: "2026-07-31", dur: 303, planned: 10,  actual: 5,   critical: true,  weight: 10 },
    { code: "A009", name: "Masonry Works",                 start: "2025-04-01", finish: "2026-06-30", dur: 456, planned: 30,  actual: 22,  critical: false, weight: 6  },
    { code: "A010", name: "MEP Rough-In Works",            start: "2025-03-01", finish: "2026-09-30", dur: 579, planned: 25,  actual: 18,  critical: false, weight: 8  },
    { code: "A011", name: "Curtain Wall & Glazing",        start: "2025-08-01", finish: "2026-08-31", dur: 396, planned: 20,  actual: 12,  critical: false, weight: 5  },
    { code: "A012", name: "Internal Finishing Works",      start: "2025-10-01", finish: "2026-10-31", dur: 396, planned: 8,   actual: 4,   critical: false, weight: 8  },
    { code: "A013", name: "Testing & Commissioning",       start: "2026-10-01", finish: "2026-12-31", dur: 91,  planned: 0,   actual: 0,   critical: true,  weight: 5  },
  ];

  for (const a of actDefs) {
    const exists = await prisma.activity.findFirst({ where: { projectId: project.id, activityCode: a.code } });
    if (exists) continue;
    await prisma.activity.create({
      data: {
        projectId:       project.id,
        activityCode:    a.code,
        name:            a.name,
        startDate:       new Date(a.start),
        finishDate:      new Date(a.finish),
        duration:        a.dur,
        plannedProgress: a.planned,
        actualProgress:  a.actual,
        isCritical:      a.critical,
        weight:          a.weight,
        status:          a.actual >= 100 ? "COMPLETED" : a.actual > 0 ? "IN_PROGRESS" : "NOT_STARTED",
      },
    });
  }
  console.log("✅ Activities seeded:", actDefs.length);

  // ── PROGRESS RECORDS (S-Curve data) ──────────────────────────────────────
  const progressMonths = [
    { period: "2024-01", planned: 2,  actual: 2   },
    { period: "2024-02", planned: 5,  actual: 4.8 },
    { period: "2024-03", planned: 9,  actual: 8.5 },
    { period: "2024-04", planned: 14, actual: 13.2 },
    { period: "2024-05", planned: 20, actual: 18.8 },
    { period: "2024-06", planned: 26, actual: 24.5 },
    { period: "2024-07", planned: 32, actual: 30.2 },
    { period: "2024-08", planned: 38, actual: 36.0 },
    { period: "2024-09", planned: 44, actual: 41.5 },
    { period: "2024-10", planned: 50, actual: 47.2 },
    { period: "2024-11", planned: 55, actual: 51.8 },
    { period: "2024-12", planned: 60, actual: 55.4 },
    { period: "2025-01", planned: 64, actual: 58.2 },
    { period: "2025-02", planned: 68, actual: 61.5 },
    { period: "2025-03", planned: 72, actual: 64.8 },
    { period: "2025-04", planned: 75, actual: 67.2 },
    { period: "2025-05", planned: 78, actual: 69.1 },
  ];

  for (const m of progressMonths) {
    const exists = await prisma.progressRecord.findFirst({
      where: { projectId: project.id, period: "MONTHLY", notes: m.period },
    });
    if (!exists) {
      await prisma.progressRecord.create({
        data: {
          projectId:  project.id,
          date:       new Date(`${m.period}-28`),
          period:     "MONTHLY",
          plannedPct: m.planned,
          actualPct:  m.actual,
          notes:      m.period,
          recordedBy: admin.id,
        },
      });
    }
  }
  console.log("✅ Progress records seeded");

  // ── NOTIFICATIONS ─────────────────────────────────────────────────────────
  await prisma.notification.createMany({
    data: [
      {
        projectId: project.id, userId: admin.id,
        type: "INFO", title: "Welcome to CPM Platform",
        message: "Your Supabase-powered CPM Platform is ready. Start by exploring the dashboard.",
        link: "/admin/dashboard",
      },
      {
        projectId: project.id, userId: admin.id,
        type: "INFO", title: "BOQ Loaded",
        message: `${boqDefs.length} BOQ items loaded. Update progress as work proceeds.`,
        link: "/admin/boq",
      },
    ],
    skipDuplicates: true,
  });

  // ── AUDIT LOGS ────────────────────────────────────────────────────────────
  await prisma.auditLog.createMany({
    data: [
      { userId: admin.id, projectId: project.id, action: "CREATE", module: "PROJECT",  recordId: project.id },
      { userId: admin.id, projectId: project.id, action: "CREATE", module: "CONTRACT"  },
      { userId: admin.id, projectId: project.id, action: "CREATE", module: "BOQ"       },
      { userId: admin.id, projectId: project.id, action: "CREATE", module: "ACTIVITY"  },
    ],
    skipDuplicates: false,
  });

  console.log("\n🎉 Database seeded successfully!");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📧 admin@cpm.com          / Admin1234! (PROJECT_MANAGER)");
  console.log("📧 pm@cpm.com             / Admin1234! (SUPER_ADMIN)");
  console.log("📧 site@cpm.com           / Admin1234! (SITE_ENGINEER)");
  console.log("📧 qs@cpm.com             / Admin1234! (QUANTITY_SURVEYOR)");
  console.log("📧 viewer@cpm.com         / Viewer1234! (VIEWER)");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🏗️  Skyline Tower — Mixed Use Development, Dubai");
  console.log("💰  Contract Value: $76,881,056.13 | Progress: ~58%");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
