import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

import { formatDateTime } from "@/lib/dates";
import { formatInrForPdf } from "@/lib/money";
import { varianceStatusLabel } from "@/server/bank-repayments/emi";

import type { BankInterestCertificateData } from "./bank-interest-certificate-types";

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
  brand: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  sub: { fontSize: 8, color: C.slate, letterSpacing: 0.4, marginBottom: 18 },
  title: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    marginBottom: 6,
  },
  body: { fontSize: 8.5, color: C.slate, lineHeight: 1.5, marginBottom: 16 },
  kvRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  kvLabel: { fontSize: 8, color: C.slate, width: "40%" },
  kvValue: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    width: "58%",
    textAlign: "right",
  },
  sectionTitle: {
    marginTop: 16,
    marginBottom: 8,
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
  },
  tableHead: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.ink,
    paddingVertical: 6,
  },
  th: {
    fontSize: 7,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    fontFamily: "Helvetica-Bold",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 7,
    borderBottomWidth: 0.5,
    borderBottomColor: C.line,
  },
  td: { fontSize: 8 },
  totals: {
    flexDirection: "row",
    justifyContent: "flex-end",
    backgroundColor: C.wash,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1.2,
    borderBottomColor: C.ink,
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

export function BankInterestCertificateDocument({
  data,
}: {
  data: BankInterestCertificateData;
}) {
  return (
    <Document
      title={`Interest certificate · FY ${data.fyLabel}`}
      author={data.projectName}
      subject="Home loan interest certificate"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.accentBar} fixed />
        <Text style={styles.brand}>{data.projectName}</Text>
        <Text style={styles.sub}>
          Home loan · interest certificate · for tax discussion
        </Text>
        <Text style={styles.title}>
          Financial year {data.fyLabel} (1 Apr {data.fyStartYear} – 31 Mar{" "}
          {data.fyStartYear + 1})
        </Text>
        <Text style={styles.body}>
          Certificate of interest / EMI remittances prepared from project
          ledgers and auto-computed installment expectations. Bank demand
          advice remains authoritative where it differs.
        </Text>

        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>Lender</Text>
          <Text style={styles.kvValue}>{data.lenderName || "—"}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>Account holder</Text>
          <Text style={styles.kvValue}>{data.accountHolderName || "—"}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>Account no.</Text>
          <Text style={styles.kvValue}>{data.loanAccountNumber || "—"}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>IFSC</Text>
          <Text style={styles.kvValue}>{data.bankIfsc || "—"}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>Customer ID</Text>
          <Text style={styles.kvValue}>{data.bankCustomerId || "—"}</Text>
        </View>

        <Text style={styles.sectionTitle}>Monthly installments</Text>
        <View style={styles.tableHead}>
          <Text style={[styles.th, { width: "18%" }]}>Period</Text>
          <Text style={[styles.th, { width: "16%", textAlign: "right" }]}>
            Expected
          </Text>
          <Text style={[styles.th, { width: "16%", textAlign: "right" }]}>
            Paid
          </Text>
          <Text style={[styles.th, { width: "16%", textAlign: "right" }]}>
            Interest
          </Text>
          <Text style={[styles.th, { width: "16%", textAlign: "right" }]}>
            Demand
          </Text>
          <Text style={[styles.th, { width: "18%", textAlign: "right" }]}>
            Mark
          </Text>
        </View>
        {data.months.map((row) => (
          <View
            key={`${row.periodYear}-${row.periodMonth}`}
            style={styles.tableRow}
            wrap={false}
          >
            <Text style={[styles.td, { width: "18%" }]}>{row.periodLabel}</Text>
            <Text style={[styles.td, { width: "16%", textAlign: "right" }]}>
              {row.expectedPaise != null
                ? formatInrForPdf(row.expectedPaise)
                : "—"}
            </Text>
            <Text style={[styles.td, { width: "16%", textAlign: "right" }]}>
              {row.paidPaise != null ? formatInrForPdf(row.paidPaise) : "—"}
            </Text>
            <Text style={[styles.td, { width: "16%", textAlign: "right" }]}>
              {formatInrForPdf(row.interestPaise)}
            </Text>
            <Text style={[styles.td, { width: "16%", textAlign: "right" }]}>
              {row.bankDemandPaise != null
                ? formatInrForPdf(row.bankDemandPaise)
                : "—"}
            </Text>
            <Text style={[styles.td, { width: "18%", textAlign: "right" }]}>
              {row.varianceStatus
                ? varianceStatusLabel(row.varianceStatus)
                : row.paidPaise == null
                  ? "Unpaid"
                  : "—"}
            </Text>
          </View>
        ))}

        <View style={styles.totals}>
          <Text style={{ fontSize: 8, color: C.slate, marginRight: 16 }}>
            FY interest {formatInrForPdf(data.totals.interestPaise)} · paid{" "}
            {formatInrForPdf(data.totals.paidPaise)}
          </Text>
          <Text
            style={{ fontSize: 11, fontFamily: "Helvetica-Bold", color: C.ink }}
          >
            Expected {formatInrForPdf(data.totals.expectedPaise)}
          </Text>
        </View>

        {data.rateSchedule.length > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>Rate schedule</Text>
            {data.rateSchedule.map((row) => (
              <View
                key={`${row.effectiveFrom}-${row.annualRateBps}`}
                style={styles.kvRow}
              >
                <Text style={styles.kvLabel}>
                  From {row.effectiveFrom}
                </Text>
                <Text style={styles.kvValue}>
                  {(row.annualRateBps / 100).toFixed(2)}% p.a.
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {data.principalSteps.length > 0 ? (
          <View>
            <Text style={styles.sectionTitle}>Disbursement steps</Text>
            {data.principalSteps.map((step) => (
              <View key={step.date} style={styles.kvRow}>
                <Text style={styles.kvLabel}>{step.date}</Text>
                <Text style={styles.kvValue}>
                  +{formatInrForPdf(step.creditPaise)} →{" "}
                  {formatInrForPdf(step.outstandingPaise)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <Text style={[styles.body, { marginTop: 20 }]}>
          Prepared by {data.accountHolderName || "Kavinkumar K"}. Generated{" "}
          {formatDateTime(data.generatedAt)}.
        </Text>

        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>
            {data.projectName} · FY {data.fyLabel}
          </Text>
          <Text
            style={styles.footerText}
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}
