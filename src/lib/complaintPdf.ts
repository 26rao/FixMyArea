import { jsPDF } from "jspdf";
import { Issue } from "../types";

// ── Zone helper (mirrored from App.tsx so PDF module is self-contained) ──────
function getIssueZone(issue: Issue): string {
  const explicit = issue.address.match(/(?:ward|zone)\s*([a-z0-9-]+)/i);
  if (explicit) return `Ward ${explicit[1].toUpperCase()}`;
  if (issue.lng < -122.46) return "West Zone";
  if (issue.lat > 37.775) return "North Zone";
  if (issue.lat < 37.755) return "South Zone";
  return "Central Zone";
}

/**
 * Generates a professionally formatted complaint letter PDF for a given issue
 * and triggers a browser download.
 */
export function generateComplaintPDF(issue: Issue): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentW = pageW - margin * 2;
  let y = margin;

  // ── Colour palette ──────────────────────────────────────────────────────────
  const navy = [15, 23, 42] as [number, number, number];       // slate-900
  const teal = [13, 148, 136] as [number, number, number];     // teal-600
  const slate = [100, 116, 139] as [number, number, number];   // slate-500
  const white = [255, 255, 255] as [number, number, number];
  const light = [248, 250, 252] as [number, number, number];   // slate-50

  // ── Helper: wrapped text block, returns final Y ──────────────────────────
  function wrappedText(
    text: string,
    x: number,
    startY: number,
    maxW: number,
    lineH: number
  ): number {
    const lines = doc.splitTextToSize(text, maxW);
    doc.text(lines, x, startY);
    return startY + lines.length * lineH;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HEADER BAND
  // ═══════════════════════════════════════════════════════════════════════════
  doc.setFillColor(...navy);
  doc.rect(0, 0, pageW, 28, "F");

  // Logo text
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...white);
  doc.text("FIXMYAREA", margin, 11);

  // Sub-tagline
  doc.setFont("courier", "normal");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text("HYPERLOCAL CIVIC AI PLATFORM  ·  MULTI-AGENT DISPATCH NETWORK", margin, 17);

  // Right side — ticket ID
  doc.setFont("courier", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...white);
  doc.text(`DISPATCH DOSSIER #${issue.id.slice(6, 12).toUpperCase()}`, pageW - margin, 11, { align: "right" });
  doc.setFont("courier", "normal");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageW - margin, 17, { align: "right" });
  doc.text(`Status: ${issue.status.toUpperCase()}`, pageW - margin, 21.5, { align: "right" });

  // Teal accent stripe
  doc.setFillColor(...teal);
  doc.rect(0, 28, pageW, 2, "F");

  y = 38;

  // ═══════════════════════════════════════════════════════════════════════════
  // INCIDENT TITLE BLOCK
  // ═══════════════════════════════════════════════════════════════════════════
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...navy);
  const titleLines = doc.splitTextToSize(issue.title, contentW);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6 + 2;

  // Category + urgency pills
  doc.setFillColor(...light);
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.roundedRect(margin, y, 38, 7, 2, 2, "FD");
  doc.setFont("courier", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...navy);
  doc.text(`CATEGORY: ${issue.category.toUpperCase()}`, margin + 2, y + 4.5);

  doc.setFillColor(254, 243, 199); // amber-100
  doc.setDrawColor(251, 191, 36);  // amber-400
  doc.roundedRect(margin + 41, y, 32, 7, 2, 2, "FD");
  doc.setTextColor(146, 64, 14);   // amber-800
  doc.text(`URGENCY: ${issue.urgencyScore ?? 5}/10`, margin + 43, y + 4.5);

  doc.setFillColor(254, 226, 226); // red-100
  doc.setDrawColor(252, 165, 165); // red-300
  doc.roundedRect(margin + 76, y, 32, 7, 2, 2, "FD");
  doc.setTextColor(153, 27, 27);   // red-800
  doc.text(`SEVERITY: ${issue.severity ?? 5}/10`, margin + 78, y + 4.5);

  y += 13;

  // ═══════════════════════════════════════════════════════════════════════════
  // LOCATION & REPORTER INFO ROW
  // ═══════════════════════════════════════════════════════════════════════════
  doc.setFillColor(...light);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, 18, 2, 2, "FD");

  doc.setFont("courier", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slate);
  doc.text("📍  LOCATION", margin + 3, y + 4.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...navy);
  const addrLines = doc.splitTextToSize(issue.address, contentW / 2 - 8);
  doc.text(addrLines, margin + 3, y + 9);

  const midX = margin + contentW / 2;
  doc.setFont("courier", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slate);
  doc.text("GPS COORDINATES", midX, y + 4.5);
  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...navy);
  doc.text(`${issue.lat.toFixed(6)}, ${issue.lng.toFixed(6)}`, midX, y + 9);
  doc.text(`Reporter: ${issue.reporterName}`, midX, y + 13.5);

  y += 23;

  // ═══════════════════════════════════════════════════════════════════════════
  // FORMAL COMPLAINT LETTER BODY
  // ═══════════════════════════════════════════════════════════════════════════
  doc.setFont("courier", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...teal);
  doc.text("── FORMAL AUTHORITY COMPLAINT LETTER (RESOLVER AGENT) ──", margin, y);
  y += 5;

  doc.setFillColor(248, 255, 252); // very light teal bg
  doc.setDrawColor(...teal);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, y, contentW, 4, 0, 0, "D");
  doc.setFillColor(248, 255, 252);
  doc.rect(margin, y, 1.5, 4, "F"); // left accent bar

  const letterText = issue.authorityComplaint || 
    `To: Municipal Department of Public Works\nDate: ${new Date().toLocaleDateString()}\n\nRE: Urgent Action Required — ${issue.category.toUpperCase()} at ${issue.address}\n\nDear Director,\n\nOur civic AI guardian network has formally flagged an active hazard at the above address. This issue has been scored as Urgency ${issue.urgencyScore ?? 5}/10 and Severity ${issue.severity ?? 5}/10 by our multi-agent analysis pipeline.\n\nDescription: ${issue.description}\n\nWe respectfully request immediate municipal dispatch and remediation.\n\nSincerely,\nFixMyArea Multi-Agent Civic Dispatch`;

  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59); // slate-800
  y = wrappedText(letterText, margin + 4, y + 5, contentW - 6, 4.5);
  y += 6;

  // ═══════════════════════════════════════════════════════════════════════════
  // PREDICTIVE IMPACT (if available)
  // ═══════════════════════════════════════════════════════════════════════════
  if (issue.predictedImpact || issue.weatherRisk) {
    doc.setFont("courier", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...teal);
    doc.text("── AI PREDICTIVE RISK FORECAST ──", margin, y);
    y += 4;

    doc.setFillColor(...light);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentW, 1, 2, 2, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...navy);
    doc.text("7-Day Impact Forecast:", margin + 2, y + 5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    y = wrappedText(issue.predictedImpact || "—", margin + 2, y + 9, contentW - 4, 4);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...navy);
    doc.text("Weather Risk:", margin + 2, y + 4);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    y = wrappedText(issue.weatherRisk || "—", margin + 2, y + 8, contentW - 4, 4);
    y += 6;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ENVIRONMENTAL IMPACT TABLE
  // ═══════════════════════════════════════════════════════════════════════════
  if (issue.environmentalImpact) {
    const ei = issue.environmentalImpact;
    doc.setFont("courier", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...teal);
    doc.text("── ENVIRONMENTAL REMEDIATION SAVINGS ──", margin, y);
    y += 4;

    const eRows = [
      ["🗑️  Waste Diverted", `${ei.wasteKg ?? 0} kg`],
      ["💧  Water Preserved", `${ei.waterSavedLiters ?? 0} L`],
      ["🍃  CO₂ Offset", `${ei.co2SavedKg ?? 0} kg CO₂`],
    ];
    eRows.forEach(([label, value], i) => {
      const bg: [number, number, number] = i % 2 === 0 ? light : white;
      doc.setFillColor(...bg);
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentW, 6, "FD");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      doc.text(label, margin + 3, y + 4);
      doc.setFont("courier", "bold");
      doc.setTextColor(...navy);
      doc.text(value, margin + contentW - 3, y + 4, { align: "right" });
      y += 6;
    });
    y += 5;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FOOTER BAND
  // ═══════════════════════════════════════════════════════════════════════════
  const footerY = pageH - 14;
  doc.setFillColor(...navy);
  doc.rect(0, footerY, pageW, 14, "F");

  doc.setFont("courier", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `🛡️ FixMyArea AI Civic Platform  ·  Ticket #${issue.id.slice(6, 12)}  ·  Printed ${new Date().toLocaleString()}`,
    pageW / 2,
    footerY + 5,
    { align: "center" }
  );
  doc.text(
    "This document was auto-generated by the Resolver Agent. Not a legally binding document.",
    pageW / 2,
    footerY + 10,
    { align: "center" }
  );

  // Save
  doc.save(`fixmyarea_complaint_${issue.id.slice(6, 12)}_${Date.now()}.pdf`);
}

/**
 * Generates a batch municipal complaints report PDF and triggers a download.
 * Used by the Municipal Command Centre export panel.
 *
 * @param records    Issues to include in the report
 * @param operatorName  Current logged-in operator name (shown in header)
 * @param getZone    Optional zone resolver (defaults to internal one)
 */
export function exportBatchPdf(
  records: Issue[],
  operatorName: string = "Municipal Operator"
): void {
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 42;
  let y = 48;

  const ensureSpace = (h: number) => {
    if (y + h > pageHeight - margin) { pdf.addPage(); y = margin; }
  };

  // Header
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.setTextColor(15, 23, 42);
  pdf.text("FixMyArea \u2014 Complaint Report", margin, y); y += 24;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`Generated: ${new Date().toLocaleString()}  |  Operator: ${operatorName}`, margin, y); y += 18;

  pdf.setTextColor(15, 23, 42);
  pdf.setFontSize(10);
  pdf.text(
    `Total: ${records.length}   Open: ${records.filter(i => i.status !== "resolved").length}   Resolved: ${records.filter(i => i.status === "resolved").length}`,
    margin, y
  ); y += 24;

  // Issue rows
  records.forEach((issue, index) => {
    ensureSpace(90);
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y, pageWidth - margin, y); y += 14;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdf.splitTextToSize(`${index + 1}. ${issue.title}`, pageWidth - margin * 2), margin, y); y += 15;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    const details = [
      `ID: ${issue.id} | Status: ${issue.status.toUpperCase()} | Priority: ${issue.urgencyScore}/10`,
      `Category: ${issue.category} | Zone: ${getIssueZone(issue)}`,
      `Location: ${issue.address}`,
      `Submitted: ${new Date(issue.createdAt).toLocaleString()}${issue.resolvedAt ? ` | Resolved: ${new Date(issue.resolvedAt).toLocaleString()}` : ""}`,
    ];
    details.forEach(line => {
      pdf.text(pdf.splitTextToSize(line, pageWidth - margin * 2), margin, y);
      y += 13;
    });
    y += 8;
  });

  if (!records.length) {
    pdf.text("No complaints match the selected filters.", margin, y);
  }

  pdf.save(`fixmyarea-complaints-${new Date().toISOString().slice(0, 10)}.pdf`);
}

