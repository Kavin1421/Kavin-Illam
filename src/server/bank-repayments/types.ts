export type BankRepaymentSource = "LOAN_WALLET" | "OWN_FUNDS";

export type BankRepaymentVarianceStatus =
  | "MATCH"
  | "SHORTFALL"
  | "EXCESS"
  | "UNSET";

export type BankRepaymentListItem = {
  id: string;
  projectId: string;
  facilityId: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  currency: string;
  transactionDate: Date;
  source: BankRepaymentSource;
  paymentMethod: string | null;
  referenceNumber: string | null;
  description: string | null;
  notes: string | null;
  principalPortion: number | null;
  interestPortion: number | null;
  expectedAmount: number | null;
  variancePaise: number;
  varianceStatus: BankRepaymentVarianceStatus;
  bankDemandPaise: number | null;
  proofDocumentId: string | null;
  proofDocumentIds: string[];
  linkedLoanTransactionId: string | null;
  visibility: "PRIVATE" | "PROJECT_SHARED" | "RESTRICTED";
  allowedUserIds: string[];
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  deletedById: string | null;
  deletionReason: string | null;
  createdBy: { id: string; name: string | null; email: string | null };
};

export type BankProofDocument = {
  id: string;
  title: string;
  documentNumber: string;
  fileName: string;
  mimeType: string | null;
};

export type BankRepaymentDetail = BankRepaymentListItem & {
  proofDocument: BankProofDocument | null;
  proofDocuments: BankProofDocument[];
  linkedLoanTransaction: {
    id: string;
    loanNumber: string;
    amount: number;
    type: string;
  } | null;
};
