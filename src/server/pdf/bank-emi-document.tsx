import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

import { formatDateTime } from "@/lib/dates";
import { formatInrForPdf } from "@/lib/money";
import { varianceStatusLabel } from "@/server/bank-repayments/emi";

import type { BankEmiPdfData } from "./bank-emi-types";

/** Formal calendar label for PDF (Helvetica-safe). */
function formalDate(ymd: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd;
  const [y, m, d] = ymd.split("-").map(Number);
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  return `${d} ${months[(m ?? 1) - 1]} ${y}`;
}

function shortDate(ymd: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd;
  const [y, m, d] = ymd.split("-").map(Number);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${d} ${months[(m ?? 1) - 1]} ${y}`;
}

const C = {
  ink: "#0A0F1A",
  slate: "#6B7280",
  line: "#E5E7EB",
  wash: "#F8FAFC",
  forest: "#0C3B36",
  white: "#FFFFFF",
};

const styles = StyleSheet.create({
  page: {
    backgroundColor: C.white,
    color: C.ink,
    fontFamily: "Helvetica",
    fontSize: 9,
    paddingTop: 44,
    paddingBottom: 52,
    paddingHorizontal: 48,
  },
  accentBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: C.forest,
  },
  masthead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 28,
  },
  brandMark: {
    fontSize: 7.5,
    letterSpacing: 2.4,
    textTransform: "uppercase",
    color: C.forest,
    marginBottom: 6,
  },
  brand: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    color: C.ink,
    letterSpacing: -0.3,
  },
  brandSub: {
    marginTop: 5,
    fontSize: 8,
    color: C.slate,
    letterSpacing: 0.4,
  },
  mastRight: { alignItems: "flex-end" },
  docKind: {
    fontSize: 7.5,
    color: C.slate,
    letterSpacing: 1.8,
    textTransform: "uppercase",
  },
  docPeriod: {
    marginTop: 5,
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: C.ink,
  },
  confidential: {
    marginTop: 6,
    fontSize: 7,
    color: C.slate,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  hero: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingBottom: 18,
    borderBottomWidth: 1.25,
    borderBottomColor: C.ink,
    marginBottom: 22,
  },
  heroLeft: { width: "55%", paddingRight: 16 },
  heroRight: { width: "42%", alignItems: "flex-end" },
  heroTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: C.ink,
    letterSpacing: 0.2,
  },
  heroBody: {
    marginTop: 8,
    fontSize: 8.5,
    color: C.slate,
    lineHeight: 1.55,
  },
  amountLabel: {
    fontSize: 7.5,
    color: C.slate,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  amount: {
    fontSize: 26,
    fontFamily: "Helvetica-Bold",
    color: C.forest,
    letterSpacing: -0.6,
  },
  amountMeta: {
    marginTop: 7,
    fontSize: 8,
    color: C.slate,
    textAlign: "right",
    lineHeight: 1.45,
  },
  twoCol: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  col: { width: "48%" },
  colTitle: {
    fontSize: 7.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: C.slate,
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 0.6,
    borderBottomColor: C.line,
  },
  kvRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5.5,
  },
  kvLabel: {
    fontSize: 8,
    color: C.slate,
    width: "42%",
  },
  kvValue: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: C.ink,
    width: "56%",
    textAlign: "right",
  },
  sectionRule: {
    height: 0.6,
    backgroundColor: C.line,
    marginBottom: 14,
  },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: C.ink,
    letterSpacing: 0.15,
  },
  sectionHint: {
    fontSize: 7.5,
    color: C.slate,
    letterSpacing: 0.3,
  },
  tableHead: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.ink,
    paddingVertical: 7,
    paddingHorizontal: 2,
  },
  th: {
    fontSize: 7,
    color: C.ink,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    fontFamily: "Helvetica-Bold",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 9,
    paddingHorizontal: 2,
    borderBottomWidth: 0.5,
    borderBottomColor: C.line,
  },
  td: { fontSize: 8.5, color: C.ink },
  tdMuted: { fontSize: 7.5, color: C.slate },
  colPeriod: { width: "26%" },
  colPrincipal: { width: "18%", textAlign: "right" },
  colDays: { width: "10%", textAlign: "right" },
  colInterest: { width: "18%", textAlign: "right" },
  colWorking: { width: "28%", paddingLeft: 10 },
  totals: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingVertical: 11,
    paddingHorizontal: 2,
    borderBottomWidth: 1.25,
    borderBottomColor: C.ink,
    backgroundColor: C.wash,
  },
  totalsLabel: {
    fontSize: 7.5,
    color: C.slate,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginRight: 20,
  },
  totalsValue: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: C.ink,
  },
  noteAbsent: {
    fontSize: 8.5,
    color: C.slate,
    lineHeight: 1.5,
    marginBottom: 8,
  },
  reconcileBox: {
    marginTop: 18,
    marginBottom: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: C.wash,
    borderLeftWidth: 2.5,
    borderLeftColor: C.forest,
  },
  reconcileTitle: {
    fontSize: 7.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: C.forest,
    marginBottom: 6,
    fontFamily: "Helvetica-Bold",
  },
  reconcileStatus: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: C.ink,
    marginBottom: 6,
  },
  reconcileBody: {
    fontSize: 8.5,
    color: C.ink,
    lineHeight: 1.5,
  },
  reconcileMeta: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  reconcileMetaItem: { width: "32%" },
  reconcileMetaLabel: {
    fontSize: 7,
    color: C.slate,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 3,
  },
  reconcileMetaValue: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: C.ink,
  },
  ledgerColA: { width: "22%" },
  ledgerColB: { width: "18%", textAlign: "right" },
  ledgerColC: { width: "18%", textAlign: "right" },
  ledgerColD: { width: "16%", textAlign: "right" },
  ledgerColE: { width: "26%", paddingLeft: 8 },
  closing: {
    marginTop: 26,
    paddingTop: 12,
    borderTopWidth: 0.6,
    borderTopColor: C.line,
  },
  closingText: {
    fontSize: 7.5,
    color: C.slate,
    lineHeight: 1.55,
  },
  signRow: {
    marginTop: 36,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  signBox: { width: "40%" },
  signLine: {
    borderTopWidth: 0.7,
    borderTopColor: C.ink,
    paddingTop: 6,
  },
  signCaption: {
    fontSize: 7,
    color: C.slate,
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  footer: {
    position: "absolute",
    left: 48,
    right: 48,
    bottom: 26,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 0.5,
    borderTopColor: C.line,
    paddingTop: 8,
  },
  footerText: { fontSize: 7, color: C.slate },
});

function Kv({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.kvRow}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={styles.kvValue}>{value}</Text>
    </View>
  );
}

export function BankEmiDocument({ data }: { data: BankEmiPdfData }) {
  const hasPayment = data.paidPaise != null;
  const amountValue =
    hasPayment && data.paidPaise != null
      ? data.paidPaise
      : data.expectedPaise;

  const docKind = hasPayment ? "Payment statement" : "Interest statement";

  const heroTitle = hasPayment
    ? "Confirmation of remittance"
    : data.inMoratorium
      ? "Interest payable under moratorium"
      : "Instalment payable";

  const amountCaption = hasPayment ? "Amount remitted" : "Amount due";

  const statusValue = hasPayment
    ? data.varianceStatus && data.varianceStatus !== "UNSET"
      ? `Paid · ${varianceStatusLabel(data.varianceStatus)}`
      : "Recorded as paid"
    : data.inMoratorium
      ? "Moratorium · unpaid"
      : "Estimate · unpaid";

  const reconcileHeadline =
    data.varianceStatus && data.varianceStatus !== "UNSET"
      ? varianceStatusLabel(data.varianceStatus)
      : hasPayment
        ? "Payment recorded"
        : "Awaiting payment";

  return (
    <Document
      title={`${data.periodLabel} — ${docKind}`}
      author={data.projectName}
      subject="Home loan interest computation"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.accentBar} fixed />

        <View style={styles.masthead}>
          <View>
            <Text style={styles.brandMark}>Home loan</Text>
            <Text style={styles.brand}>{data.projectName}</Text>
            <Text style={styles.brandSub}>
              Bank repayment · internal computation
            </Text>
          </View>
          <View style={styles.mastRight}>
            <Text style={styles.docKind}>{docKind}</Text>
            <Text style={styles.docPeriod}>{data.periodLabel}</Text>
            <Text style={styles.confidential}>For bank discussion</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroTitle}>{heroTitle}</Text>
            <Text style={styles.heroBody}>
              Daily interest on credited principal at {data.annualRatePercent}%
              per annum, actual/{data.dayCountBasis}. Principal advances on each
              disbursement. Billing window {formalDate(data.periodStart)} to{" "}
              {formalDate(data.periodEnd)}.
            </Text>
          </View>
          <View style={styles.heroRight}>
            <Text style={styles.amountLabel}>{amountCaption}</Text>
            <Text style={styles.amount}>{formatInrForPdf(amountValue)}</Text>
            <Text style={styles.amountMeta}>
              Due {formalDate(data.dueDate)}
              {"\n"}
              {data.inMoratorium
                ? "Interest only · principal deferred"
                : "Reducing-balance instalment"}
            </Text>
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={styles.col}>
            <Text style={styles.colTitle}>Facility</Text>
            <Kv label="Lender" value={data.lenderName || "—"} />
            <Kv
              label="Account holder"
              value={data.accountHolderName || "—"}
            />
            <Kv label="Customer ID" value={data.bankCustomerId || "—"} />
            <Kv label="Account no." value={data.loanAccountNumber || "—"} />
            <Kv label="IFSC" value={data.bankIfsc || "—"} />
            <Kv label="Branch" value={data.bankBranch || "—"} />
          </View>
          <View style={styles.col}>
            <Text style={styles.colTitle}>Terms</Text>
            <Kv
              label="Contract rate"
              value={`${data.annualRatePercent}% p.a.`}
            />
            <Kv label="Day-count" value={`Actual / ${data.dayCountBasis}`} />
            <Kv
              label="Accrual window"
              value={`${shortDate(data.periodStart)} – ${shortDate(data.periodEnd)}`}
            />
            <Kv label="Status" value={statusValue} />
            {hasPayment ? (
              <>
                <Kv label="Paid on" value={data.paymentDate || "—"} />
                <Kv label="Reference" value={data.referenceNumber || "—"} />
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.reconcileBox} wrap={false}>
          <Text style={styles.reconcileTitle}>
            Payment vs auto-computed installment
          </Text>
          <Text style={styles.reconcileStatus}>{reconcileHeadline}</Text>
          <Text style={styles.reconcileBody}>
            {data.varianceTalkingPoint ||
              "Auto-computed installment shown for discussion with the bank."}
          </Text>
          {data.bankDemandTalkingPoint ? (
            <Text style={[styles.reconcileBody, { marginTop: 6 }]}>
              {data.bankDemandTalkingPoint}
            </Text>
          ) : null}
          <View style={styles.reconcileMeta}>
            <View style={styles.reconcileMetaItem}>
              <Text style={styles.reconcileMetaLabel}>Our expected</Text>
              <Text style={styles.reconcileMetaValue}>
                {formatInrForPdf(data.expectedPaise)}
              </Text>
            </View>
            <View style={styles.reconcileMetaItem}>
              <Text style={styles.reconcileMetaLabel}>Bank demand</Text>
              <Text style={styles.reconcileMetaValue}>
                {data.bankDemandPaise != null
                  ? formatInrForPdf(data.bankDemandPaise)
                  : "—"}
              </Text>
            </View>
            <View style={styles.reconcileMetaItem}>
              <Text style={styles.reconcileMetaLabel}>Paid</Text>
              <Text style={styles.reconcileMetaValue}>
                {data.paidPaise != null
                  ? formatInrForPdf(data.paidPaise)
                  : "—"}
              </Text>
            </View>
          </View>
        </View>

        {data.includeDerivation ? (
          <View>
            <View style={styles.sectionRule} />
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Interest derivation</Text>
              <Text style={styles.sectionHint}>
                Principal × rate × days ÷ {data.dayCountBasis}
              </Text>
            </View>

            <View style={styles.tableHead}>
              <Text style={[styles.th, styles.colPeriod]}>Period</Text>
              <Text style={[styles.th, styles.colPrincipal]}>Principal</Text>
              <Text style={[styles.th, styles.colDays]}>Days</Text>
              <Text style={[styles.th, styles.colInterest]}>Interest</Text>
              <Text style={[styles.th, styles.colWorking]}>Working</Text>
            </View>

            {data.segments.map((seg) => (
              <View
                key={`${seg.fromDate}-${seg.principalPaise}`}
                style={styles.tableRow}
                wrap={false}
              >
                <Text style={[styles.td, styles.colPeriod]}>
                  {shortDate(seg.fromDate)} – {shortDate(seg.toDate)}
                </Text>
                <Text style={[styles.td, styles.colPrincipal]}>
                  {formatInrForPdf(seg.principalPaise)}
                </Text>
                <Text style={[styles.td, styles.colDays]}>{seg.days}</Text>
                <Text style={[styles.td, styles.colInterest]}>
                  {formatInrForPdf(seg.interestPaise)}
                </Text>
                <Text style={[styles.tdMuted, styles.colWorking]}>
                  {seg.formula}
                </Text>
              </View>
            ))}

            <View style={styles.totals}>
              <Text style={styles.totalsLabel}>Total interest</Text>
              <Text style={styles.totalsValue}>
                {formatInrForPdf(data.interestPaise)}
              </Text>
            </View>

            {data.principalSteps.length > 0 ? (
              <View>
                <View style={[styles.sectionRule, { marginTop: 16 }]} />
                <View style={styles.sectionHead}>
                  <Text style={styles.sectionTitle}>Principal steps</Text>
                  <Text style={styles.sectionHint}>
                    Disbursement credits · outstanding after each
                  </Text>
                </View>
                <View style={styles.tableHead}>
                  <Text style={[styles.th, { width: "28%" }]}>Date</Text>
                  <Text style={[styles.th, { width: "36%", textAlign: "right" }]}>
                    Credit
                  </Text>
                  <Text style={[styles.th, { width: "36%", textAlign: "right" }]}>
                    Outstanding
                  </Text>
                </View>
                {data.principalSteps.map((step) => (
                  <View
                    key={step.date}
                    style={styles.tableRow}
                    wrap={false}
                  >
                    <Text style={[styles.td, { width: "28%" }]}>
                      {shortDate(step.date)}
                    </Text>
                    <Text
                      style={[styles.td, { width: "36%", textAlign: "right" }]}
                    >
                      {formatInrForPdf(step.creditPaise)}
                    </Text>
                    <Text
                      style={[styles.td, { width: "36%", textAlign: "right" }]}
                    >
                      {formatInrForPdf(step.outstandingPaise)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {data.rateSchedule.length > 1 ? (
              <View>
                <View style={[styles.sectionRule, { marginTop: 16 }]} />
                <View style={styles.sectionHead}>
                  <Text style={styles.sectionTitle}>Rate schedule</Text>
                  <Text style={styles.sectionHint}>As-of each effective day</Text>
                </View>
                {data.rateSchedule.map((row) => (
                  <View
                    key={`${row.effectiveFrom}-${row.annualRateBps}`}
                    style={styles.tableRow}
                    wrap={false}
                  >
                    <Text style={[styles.td, { width: "50%" }]}>
                      From {shortDate(row.effectiveFrom)}
                    </Text>
                    <Text
                      style={[
                        styles.td,
                        { width: "50%", textAlign: "right", fontFamily: "Helvetica-Bold" },
                      ]}
                    >
                      {(row.annualRateBps / 100).toFixed(2)}% p.a.
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : (
          <Text style={styles.noteAbsent}>
            Interest derivation is omitted from this copy. Regenerate with
            computation attached when presenting figures to the bank.
          </Text>
        )}

        {data.paymentLedger.length > 0 ? (
          <View>
            <View style={[styles.sectionRule, { marginTop: 20 }]} />
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Installment ledger</Text>
              <Text style={styles.sectionHint}>
                All recorded EMIs · expected vs paid
              </Text>
            </View>

            <View style={styles.tableHead}>
              <Text style={[styles.th, styles.ledgerColA]}>Period</Text>
              <Text style={[styles.th, styles.ledgerColB]}>Expected</Text>
              <Text style={[styles.th, styles.ledgerColC]}>Paid</Text>
              <Text style={[styles.th, styles.ledgerColD]}>Variance</Text>
              <Text style={[styles.th, styles.ledgerColE]}>Mark</Text>
            </View>

            {data.paymentLedger.map((row) => (
              <View
                key={`${row.periodYear}-${row.periodMonth}`}
                style={styles.tableRow}
                wrap={false}
              >
                <Text style={[styles.td, styles.ledgerColA]}>
                  {row.periodLabel}
                  {row.isCurrentPeriod ? " · this" : ""}
                </Text>
                <Text style={[styles.td, styles.ledgerColB]}>
                  {row.expectedPaise != null
                    ? formatInrForPdf(row.expectedPaise)
                    : "—"}
                </Text>
                <Text style={[styles.td, styles.ledgerColC]}>
                  {formatInrForPdf(row.paidPaise)}
                </Text>
                <Text style={[styles.td, styles.ledgerColD]}>
                  {row.varianceStatus === "UNSET"
                    ? "—"
                    : `${row.variancePaise > 0 ? "+" : row.variancePaise < 0 ? "−" : ""}${formatInrForPdf(Math.abs(row.variancePaise))}`}
                </Text>
                <Text style={[styles.tdMuted, styles.ledgerColE]}>
                  {varianceStatusLabel(row.varianceStatus)}
                </Text>
              </View>
            ))}

            <View style={styles.totals}>
              <Text style={styles.totalsLabel}>
                Cumulative · {data.ledgerTotals.matchCount} match ·{" "}
                {data.ledgerTotals.shortfallCount} short ·{" "}
                {data.ledgerTotals.excessCount} excess
              </Text>
              <Text style={styles.totalsValue}>
                Paid {formatInrForPdf(data.ledgerTotals.paidPaise)}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.closing}>
          <Text style={styles.closingText}>
            Prepared from project disbursement ledgers for reconciliation with
            the lending institution. Auto-computed installment is the internal
            expected amount; where the bank’s demand advice differs, the bank’s
            advice is authoritative. All amounts in Indian Rupees.
          </Text>
        </View>

        <View style={styles.signRow}>
          <View style={styles.signBox}>
            <View style={styles.signLine}>
              <Text style={styles.signCaption}>Prepared by</Text>
              <Text
                style={{
                  marginTop: 4,
                  fontSize: 10,
                  fontFamily: "Helvetica-Bold",
                  color: C.ink,
                }}
              >
                {data.accountHolderName || "Kavinkumar K"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>
            {data.projectName} · {formatDateTime(data.generatedAt)}
          </Text>
          <Text
            style={styles.footerText}
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>

      {data.includeProofs
        ? data.proofAnnexes.map((annex, index) => (
            <Page
              key={`proof-${index}-${annex.documentNumber}`}
              size="A4"
              style={styles.page}
            >
              <View style={styles.accentBar} fixed />
              <Text style={styles.sectionTitle}>
                Payment proof annex {index + 1}
              </Text>
              <Text style={[styles.sectionHint, { marginBottom: 12 }]}>
                {annex.title} · ref {annex.documentNumber}
              </Text>
              {annex.imageBytes && annex.imageFormat ? (
                // react-pdf Image has no alt prop
                // eslint-disable-next-line jsx-a11y/alt-text -- PDF canvas image
                <Image
                  src={{
                    data: annex.imageBytes,
                    format: annex.imageFormat,
                  }}
                  style={{
                    maxWidth: "100%",
                    maxHeight: 680,
                    objectFit: "contain",
                  }}
                />
              ) : (
                <Text style={styles.noteAbsent}>
                  Proof on file ({annex.mimeType || "document"}): {annex.title}.
                  Open the project Documents library for the original file.
                </Text>
              )}
              <View style={styles.footer} fixed>
                <Text style={styles.footerText}>
                  {data.projectName} · proof annex
                </Text>
                <Text
                  style={styles.footerText}
                  render={({ pageNumber, totalPages }) =>
                    `Page ${pageNumber} of ${totalPages}`
                  }
                />
              </View>
            </Page>
          ))
        : null}
    </Document>
  );
}
