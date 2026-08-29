import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface ReportMeta {
  projectName: string;
  projectCode: string;
  title: string;
  docNumber?: string;
  revision?: string;
  preparedBy?: string;
  checkedBy?: string;
  approvedBy?: string;
  date?: string;
  logoUrl?: string;
}

export function createPDFReport(meta: ReportMeta): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.setFillColor(30, 58, 95);
  doc.rect(0, 0, 210, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(meta.projectName, 10, 12);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(meta.title, 10, 20);
  doc.setFontSize(8);
  doc.text(`Code: ${meta.projectCode}`, 140, 10);
  if (meta.docNumber) doc.text(`Doc: ${meta.docNumber}`, 140, 15);
  if (meta.revision) doc.text(`Rev: ${meta.revision}`, 140, 20);
  doc.text(`Date: ${meta.date || new Date().toLocaleDateString("en-GB")}`, 140, 25);
  doc.setFillColor(243, 244, 246);
  doc.rect(0, 28, 210, 12, "F");
  doc.setTextColor(30, 58, 95);
  doc.setFontSize(8);
  if (meta.preparedBy) doc.text(`Prepared By: ${meta.preparedBy}`, 10, 35);
  if (meta.checkedBy) doc.text(`Checked By: ${meta.checkedBy}`, 80, 35);
  if (meta.approvedBy) doc.text(`Approved By: ${meta.approvedBy}`, 150, 35);
  doc.setTextColor(0, 0, 0);
  return doc;
}

export function addPageNumbers(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `Page ${i} of ${pageCount}`,
      doc.internal.pageSize.getWidth() / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: "center" }
    );
    doc.text(
      "CPM Platform — Construction Project Management",
      10,
      doc.internal.pageSize.getHeight() - 8
    );
  }
}

export function generateBOQReport(
  meta: ReportMeta,
  items: {
    boqNo: string;
    description: string;
    unit: string;
    originalQty: number;
    rate: number;
    originalAmount: number;
    executedQty: number;
    progress: number;
  }[]
): Uint8Array {
  const doc = createPDFReport(meta);
  autoTable(doc, {
    startY: 46,
    head: [["BOQ No.", "Description", "Unit", "Qty", "Rate", "Amount", "Executed", "%"]],
    body: items.map((i) => [
      i.boqNo,
      i.description,
      i.unit,
      i.originalQty.toFixed(2),
      i.rate.toFixed(2),
      i.originalAmount.toLocaleString("en-US", { minimumFractionDigits: 2 }),
      i.executedQty.toFixed(2),
      `${i.progress.toFixed(1)}%`,
    ]),
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 10, right: 10 },
  });
  addPageNumbers(doc);
  return new Uint8Array(doc.output("arraybuffer"));
}

export function generateProgressReport(
  meta: ReportMeta,
  data: { period: string; planned: number; actual: number; variance: number }[]
): Uint8Array {
  const doc = createPDFReport(meta);
  autoTable(doc, {
    startY: 46,
    head: [["Period", "Planned %", "Actual %", "Variance %", "Status"]],
    body: data.map((d) => [
      d.period,
      `${d.planned.toFixed(1)}%`,
      `${d.actual.toFixed(1)}%`,
      `${d.variance.toFixed(1)}%`,
      d.variance >= 0 ? "ON TRACK" : "BEHIND",
    ]),
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 10, right: 10 },
  });
  addPageNumbers(doc);
  return new Uint8Array(doc.output("arraybuffer"));
}
