/**
 * End-to-end BOQ import DB test — run: npx tsx scripts/test-boq-import-db.ts
 * Uses sample-boq-64.xlsx and verifies records persist in Supabase.
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import {
  parseExcelBuffer,
  sheetToJson,
  parseBOQRow,
  validateBOQRow,
} from "../src/lib/excel";
import { prisma } from "../src/lib/prisma";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const samplePath = path.join(__dirname, "sample-boq-64.xlsx");
  if (!fs.existsSync(samplePath)) {
    throw new Error(`Missing ${samplePath}. Run: npx tsx scripts/test-boq-import.ts`);
  }

  const project = await prisma.project.findFirst({ orderBy: { createdAt: "asc" } });
  if (!project) throw new Error("No project found. Run npm run db:seed first.");

  const buffer = fs.readFileSync(samplePath);
  const wb = parseExcelBuffer(
    buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
  );
  const rows = sheetToJson<Record<string, unknown>>(wb, wb.SheetNames[0]);

  const parsed = rows
    .map((row, idx) => {
      const item = parseBOQRow(row, idx);
      if (!item || validateBOQRow(row).length) return null;
      return item;
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  console.log(`Project: ${project.name} (${project.id})`);
  console.log(`Parsed rows: ${parsed.length}`);

  const tag = `test-import-${Date.now()}`;
  await prisma.$transaction([
    ...parsed.map((row) =>
      prisma.bOQItem.create({
        data: {
          projectId: project.id,
          boqNo: `${row.boqNo}-${tag}`,
          description: `[${tag}] ${row.description}`,
          unit: row.unit,
          rowType: row.rowType,
          originalQty: row.originalQty,
          rate: row.rate,
          originalAmount: row.originalAmount,
          revisedQty: row.originalQty,
          revisedAmount: row.originalAmount,
          executedQty: row.executedQty,
          progress: row.progress,
          earnedValue: row.executedQty * row.rate,
          sortOrder: row.sortOrder,
        },
      })
    ),
  ]);

  const stored = await prisma.bOQItem.findMany({
    where: { projectId: project.id, description: { contains: tag } },
    orderBy: [{ sortOrder: "asc" }, { boqNo: "asc" }],
  });

  const sections = stored.filter((r) => r.rowType === "SECTION").length;
  const groups = stored.filter((r) => r.rowType === "GROUP").length;
  const items = stored.filter((r) => r.rowType === "ITEM").length;

  console.log(`Stored records: ${stored.length}`);
  console.log(`SECTION: ${sections}, GROUP: ${groups}, ITEM: ${items}`);

  await prisma.bOQItem.deleteMany({
    where: { projectId: project.id, description: { contains: tag } },
  });
  console.log("Cleaned up test records.");

  const ok = stored.length === 64 && sections + groups + items === 64;
  console.log(ok ? "\n✅ DB import PASS" : "\n❌ DB import FAIL");
  process.exit(ok ? 0 : 1);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
