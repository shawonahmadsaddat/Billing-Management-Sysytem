export type Language = 'en' | 'bn';

export type UserRole = 'admin' | 'manager';

export type OccupancyStatus = 'Owner' | 'Tenant' | 'Vacant';

export type BillType = 'service_charge' | 'rent';

export type PaymentStatus = 'Paid' | 'Partial' | 'Unpaid';

export type PaymentMethod =
  | 'Cash'
  | 'Bank Transfer'
  | 'bKash'
  | 'Nagad'
  | 'Rocket'
  | 'Cheque';

export type ActiveTab =
  | 'dashboard'
  | 'flats'
  | 'service_charge'
  | 'rent'
  | 'receipts'
  | 'reports'
  | 'settings';

export interface AppUser {
  id?: number;
  username: string;
  displayName: string;
  role: UserRole;
  pinHash: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Flat {
  id?: number;
  flatNumber: string;
  floor: number;
  unit: string;
  occupancyStatus: OccupancyStatus;
  ownerName: string;
  ownerMobile: string;
  tenantName: string;
  tenantMobile: string;
  monthlyRent: number;
  updatedAt: string;
}

export interface ExpenseCategory {
  id?: number;
  name: string;
  createdAt: string;
}

export interface ServiceExpense {
  id?: number;
  billingMonth: string; // YYYY-MM
  category: string;
  amount: number;
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptItem {
  label: string;
  amount: number;
}

export interface Receipt {
  id?: number;
  receiptNumber: string;
  type: BillType;
  billingMonth: string; // YYYY-MM
  flatId: number;
  flatNumber: string;
  residentName: string;
  residentMobile: string;
  occupancyStatus: OccupancyStatus;
  items: ReceiptItem[];
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: PaymentStatus;
  paymentDate: string;
  paymentMethod: PaymentMethod | '';
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  correctionCount: number;
}

export interface PaymentRecord {
  id?: number;
  receiptId: number;
  receiptNumber: string;
  flatNumber: string;
  type: BillType;
  billingMonth: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  note: string;
  recordedBy: string;
  createdAt: string;
}

export interface AuditLog {
  id?: number;
  entityType: 'receipt' | 'flat' | 'expense' | 'user' | 'backup' | 'payment';
  entityId: string;
  summary: string;
  reason: string;
  previousData?: string;
  newData?: string;
  performedBy: string;
  role: UserRole;
  createdAt: string;
}

export interface AppSetting {
  key: string;
  value: string;
}

export interface BackupPayload {
  app: 'AnesaMannanPalaceBilling';
  version: number;
  exportedAt: string;
  data: {
    users: AppUser[];
    flats: Flat[];
    expenseCategories?: ExpenseCategory[];
    serviceExpenses: ServiceExpense[];
    receipts: Receipt[];
    payments: PaymentRecord[];
    auditLogs: AuditLog[];
    settings: AppSetting[];
  };
}
