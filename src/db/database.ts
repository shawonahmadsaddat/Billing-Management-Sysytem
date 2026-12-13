import Dexie, { type Table } from 'dexie';
import type {
  AppSetting,
  AppUser,
  AuditLog,
  BackupPayload,
  BillType,
  ExpenseCategory,
  Flat,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  Receipt,
  ReceiptItem,
  ServiceExpense,
  UserRole,
} from '../types';
import { getTodayISO } from '../utils/format';

export class AnesaMannanPalaceDB extends Dexie {
  users!: Table<AppUser, number>;
  flats!: Table<Flat, number>;
  expenseCategories!: Table<ExpenseCategory, number>;
  serviceExpenses!: Table<ServiceExpense, number>;
  receipts!: Table<Receipt, number>;
  payments!: Table<PaymentRecord, number>;
  auditLogs!: Table<AuditLog, number>;
  settings!: Table<AppSetting, string>;

  constructor() {
    super('AnesaMannanPalaceBillingDB');
    this.version(1).stores({
      users: '++id, &username, role, active',
      flats: '++id, &flatNumber, floor, occupancyStatus',
      serviceExpenses: '++id, billingMonth, category, createdAt',
      receipts:
        '++id, &receiptNumber, type, billingMonth, flatId, flatNumber, status, [type+billingMonth+flatNumber], createdAt',
      payments: '++id, receiptId, receiptNumber, flatNumber, billingMonth, paymentDate',
      auditLogs: '++id, entityType, entityId, performedBy, createdAt',
      settings: '&key',
    });
    this.version(2).stores({
      users: '++id, &username, role, active',
      flats: '++id, &flatNumber, floor, occupancyStatus',
      serviceExpenses: '++id, billingMonth, category, createdAt',
      receipts:
        '++id, &receiptNumber, type, billingMonth, flatId, flatNumber, status, [type+billingMonth+flatNumber], createdAt',
      payments:
        '++id, receiptId, receiptNumber, flatNumber, billingMonth, paymentDate, createdAt',
      auditLogs: '++id, entityType, entityId, performedBy, createdAt',
      settings: '&key',
    });
    this.version(3).stores({
      users: '++id, &username, role, active',
      flats: '++id, &flatNumber, floor, occupancyStatus',
      expenseCategories: '++id, &name, createdAt',
      serviceExpenses: '++id, billingMonth, category, createdAt',
      receipts:
        '++id, &receiptNumber, type, billingMonth, flatId, flatNumber, status, [type+billingMonth+flatNumber], createdAt',
      payments:
        '++id, receiptId, receiptNumber, flatNumber, billingMonth, paymentDate, createdAt',
      auditLogs: '++id, entityType, entityId, performedBy, createdAt',
      settings: '&key',
    });
  }
}

export const db = new AnesaMannanPalaceDB();

export async function hashPin(pin: string): Promise<string> {
  const salted = `AMP-PALACE-LOCAL-AUTH::${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const buf = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for environments lacking WebCrypto subtle
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb-${(h >>> 0).toString(16)}`;
}

function buildInitial36Flats(): Omit<Flat, 'id'>[] {
  const now = new Date().toISOString();
  const units = ['A', 'B', 'C', 'D'];
  const ownerSamples = [
    'Md. Abdul Mannan',
    'Mrs. Anesa Begum',
    'Engr. Kamrul Hasan',
    'Dr. Farhana Rahman',
    'Haji Nurul Islam',
    'Adv. Shafiqul Alam',
    'Tariqul Chowdhury',
    'Nasrin Sultana',
    'Mahbubur Rashid',
    'Sadia Afrin',
    'Rezaul Karim',
    'Moniruzzaman Khan',
  ];
  const tenantSamples = [
    'Ariful Islam',
    'Nusrat Jahan',
    'Tanvir Ahmed',
    'Mehedi Hasan',
    'Samira Yasmin',
    'Rakibul Hoque',
    'Faruk Hossain',
    'Tasnim Tabassum',
  ];

  const list: Omit<Flat, 'id'>[] = [];
  let idx = 0;

  for (let floor = 1; floor <= 9; floor++) {
    for (let u = 0; u < units.length; u++) {
      const unit = units[u];
      const flatNumber = `${floor}${unit}`;
      const ownerName = ownerSamples[idx % ownerSamples.length];
      const ownerPhoneSuffix = String(11000000 + idx * 137).slice(0, 8);
      const ownerMobile = `017${ownerPhoneSuffix}`;

      // Realistic mix: ~60% Tenant, ~33% Owner, ~7% Vacant (exactly 36 flats)
      let occupancyStatus: Flat['occupancyStatus'] = 'Owner';
      let tenantName = '';
      let tenantMobile = '';
      let monthlyRent = 0;

      if (idx % 12 === 11) {
        occupancyStatus = 'Vacant';
      } else if (idx % 3 !== 0) {
        occupancyStatus = 'Tenant';
        tenantName = tenantSamples[idx % tenantSamples.length];
        const tSuffix = String(22000000 + idx * 251).slice(0, 8);
        tenantMobile = `018${tSuffix}`;
        monthlyRent = 18000 + (floor % 4) * 1500 + (u % 2) * 1000;
      }

      list.push({
        flatNumber,
        floor,
        unit,
        occupancyStatus,
        ownerName,
        ownerMobile,
        tenantName,
        tenantMobile,
        monthlyRent,
        updatedAt: now,
      });
      idx++;
    }
  }
  return list;
}

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const userCount = await db.users.count();
    if (userCount === 0) {
      const now = new Date().toISOString();
      const adminPin = await hashPin('1234');
      const managerPin = await hashPin('5678');
      await db.users.bulkAdd([
        {
          username: 'admin',
          displayName: 'Building Administrator',
          role: 'admin',
          pinHash: adminPin,
          active: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          username: 'manager',
          displayName: 'Building Manager',
          role: 'manager',
          pinHash: managerPin,
          active: true,
          createdAt: now,
          updatedAt: now,
        },
      ]);
    }

    const flatCount = await db.flats.count();
    if (flatCount === 0) {
      await db.flats.bulkAdd(buildInitial36Flats());
    }

    const settingsCount = await db.settings.count();
    if (settingsCount === 0) {
      await db.settings.bulkPut([
        { key: 'buildingName', value: 'Anesa Mannan Palace' },
        { key: 'buildingAddress', value: 'Residential Apartment Complex (36 Units)' },
        { key: 'billingFlatCount', value: '36' },
        { key: 'lastBackupAt', value: '' },
      ]);
    }

    const catCount = await db.expenseCategories.count();
    if (catCount === 0) {
      const now = new Date().toISOString();
      await db.expenseCategories.bulkAdd([
        { name: 'Security Guard Salary', createdAt: now },
        { name: 'Lift Maintenance & Servicing', createdAt: now },
        { name: 'Generator Fuel & Maintenance', createdAt: now },
        { name: 'Common Area Electricity (DESCO/DPDC)', createdAt: now },
        { name: 'Caretaker & Cleaning Staff', createdAt: now },
        { name: 'Water Pump & WASA Bill', createdAt: now },
        { name: 'Garbage & Waste Management', createdAt: now },
        { name: 'CCTV & Intercom Maintenance', createdAt: now },
      ]);
    }
  })();

  try {
    await seedPromise;
  } finally {
    seedPromise = null;
  }
}

export async function addAuditLog(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<void> {
  await db.auditLogs.add({
    ...entry,
    createdAt: new Date().toISOString(),
  });
}

export function buildReceiptNumber(
  type: BillType,
  billingMonth: string,
  flatNumber: string
): string {
  const prefix = type === 'service_charge' ? 'AMP-SC' : 'AMP-RN';
  const compactMonth = billingMonth.replace('-', '');
  return `${prefix}-${compactMonth}-${flatNumber.toUpperCase()}`;
}

export function resolveResidentForBill(
  flat: Flat,
  type: BillType
): { name: string; mobile: string } {
  if (type === 'rent') {
    return {
      name: flat.tenantName.trim() || flat.ownerName.trim() || `Flat ${flat.flatNumber}`,
      mobile: flat.tenantMobile.trim() || flat.ownerMobile.trim(),
    };
  }
  // For service charge: if tenant occupies, display tenant or owner cleanly
  if (flat.occupancyStatus === 'Tenant' && flat.tenantName.trim()) {
    return {
      name: `${flat.tenantName.trim()} (C/O ${flat.ownerName.trim() || 'Owner'})`,
      mobile: flat.tenantMobile.trim() || flat.ownerMobile.trim(),
    };
  }
  return {
    name: flat.ownerName.trim() || `Owner (${flat.flatNumber})`,
    mobile: flat.ownerMobile.trim(),
  };
}

export async function generateServiceChargeBillsForMonth(params: {
  billingMonth: string;
  actor: AppUser;
}): Promise<{ created: number; skipped: number; perFlatAmount: number; totalExpenses: number }> {
  const { billingMonth, actor } = params;
  const expenses = await db.serviceExpenses
    .where('billingMonth')
    .equals(billingMonth)
    .toArray();
  const flats = await db.flats.orderBy('flatNumber').toArray();

  if (expenses.length === 0) {
    throw new Error('NO_EXPENSES');
  }

  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  if (totalExpenses <= 0) {
    throw new Error('ZERO_EXPENSE');
  }

  const flatCountSetting = await db.settings.get('billingFlatCount');
  const configuredCount = Number(flatCountSetting?.value || flats.length || 36);
  const divisor = configuredCount > 0 ? configuredCount : flats.length || 36;

  const perFlatItems: ReceiptItem[] = expenses.map((e) => ({
    label: e.category,
    amount: Number((Number(e.amount) / divisor).toFixed(2)),
  }));

  const perFlatAmount = Number((totalExpenses / divisor).toFixed(2));
  const now = new Date().toISOString();

  let created = 0;
  let skipped = 0;

  await db.transaction('rw', db.receipts, db.auditLogs, async () => {
    for (const flat of flats) {
      if (!flat.id) continue;
      // Enforce duplicate prevention for [type+billingMonth+flatNumber]
      const existing = await db.receipts
        .where('[type+billingMonth+flatNumber]')
        .equals(['service_charge', billingMonth, flat.flatNumber])
        .first();

      if (existing) {
        skipped++;
        continue;
      }

      const resident = resolveResidentForBill(flat, 'service_charge');
      const receiptNumber = buildReceiptNumber('service_charge', billingMonth, flat.flatNumber);

      await db.receipts.add({
        receiptNumber,
        type: 'service_charge',
        billingMonth,
        flatId: flat.id,
        flatNumber: flat.flatNumber,
        residentName: resident.name,
        residentMobile: resident.mobile,
        occupancyStatus: flat.occupancyStatus,
        items: perFlatItems,
        totalAmount: perFlatAmount,
        paidAmount: 0,
        balanceDue: perFlatAmount,
        status: 'Unpaid',
        paymentDate: '',
        paymentMethod: '',
        notes: `Equal share across ${divisor} flats`,
        createdBy: actor.username,
        createdAt: now,
        updatedAt: now,
        correctionCount: 0,
      });
      created++;
    }

    if (created > 0) {
      await addAuditLog({
        entityType: 'receipt',
        entityId: `SC-${billingMonth}`,
        summary: `Generated ${created} service charge receipts for ${billingMonth} (${skipped} skipped as existing)`,
        reason: `Monthly service charge distribution (${divisor} flats, ৳${perFlatAmount}/flat)`,
        performedBy: actor.username,
        role: actor.role,
      });
    }
  });

  return { created, skipped, perFlatAmount, totalExpenses };
}

export async function generateRentBillForFlat(params: {
  flat: Flat;
  billingMonth: string;
  actor: AppUser;
}): Promise<{ created: boolean; receiptNumber: string }> {
  const { flat, billingMonth, actor } = params;
  if (!flat.id) throw new Error('INVALID_FLAT');
  if (flat.occupancyStatus !== 'Tenant') throw new Error('NOT_TENANT_OCCUPIED');
  if (!flat.monthlyRent || flat.monthlyRent <= 0) throw new Error('INVALID_RENT');

  const existing = await db.receipts
    .where('[type+billingMonth+flatNumber]')
    .equals(['rent', billingMonth, flat.flatNumber])
    .first();

  if (existing) {
    return { created: false, receiptNumber: existing.receiptNumber };
  }

  const now = new Date().toISOString();
  const resident = resolveResidentForBill(flat, 'rent');
  const receiptNumber = buildReceiptNumber('rent', billingMonth, flat.flatNumber);
  const rentAmount = Number(flat.monthlyRent);

  await db.transaction('rw', db.receipts, db.auditLogs, async () => {
    await db.receipts.add({
      receiptNumber,
      type: 'rent',
      billingMonth,
      flatId: flat.id!,
      flatNumber: flat.flatNumber,
      residentName: resident.name,
      residentMobile: resident.mobile,
      occupancyStatus: flat.occupancyStatus,
      items: [{ label: 'Monthly Flat Rent', amount: rentAmount }],
      totalAmount: rentAmount,
      paidAmount: 0,
      balanceDue: rentAmount,
      status: 'Unpaid',
      paymentDate: '',
      paymentMethod: '',
      notes: '',
      createdBy: actor.username,
      createdAt: now,
      updatedAt: now,
      correctionCount: 0,
    });

    await addAuditLog({
      entityType: 'receipt',
      entityId: receiptNumber,
      summary: `Generated rent receipt ${receiptNumber} for Flat ${flat.flatNumber} (৳${rentAmount})`,
      reason: `Monthly rent billing for ${billingMonth}`,
      performedBy: actor.username,
      role: actor.role,
    });
  });

  return { created: true, receiptNumber };
}

export async function generateAllRentBillsForMonth(params: {
  billingMonth: string;
  actor: AppUser;
}): Promise<{ created: number; skipped: number; zeroRentSkipped: number }> {
  const { billingMonth, actor } = params;
  const tenantFlats = await db.flats
    .where('occupancyStatus')
    .equals('Tenant')
    .toArray();

  let created = 0;
  let skipped = 0;
  let zeroRentSkipped = 0;

  for (const flat of tenantFlats) {
    if (!flat.monthlyRent || flat.monthlyRent <= 0) {
      zeroRentSkipped++;
      continue;
    }
    const res = await generateRentBillForFlat({ flat, billingMonth, actor });
    if (res.created) created++;
    else skipped++;
  }

  return { created, skipped, zeroRentSkipped };
}

export async function recordReceiptPayment(params: {
  receiptId: number;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  note: string;
  actor: AppUser;
}): Promise<void> {
  const { receiptId, amount, paymentDate, paymentMethod, note, actor } = params;
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('INVALID_PAYMENT_AMOUNT');
  }

  await db.transaction('rw', db.receipts, db.payments, db.auditLogs, async () => {
    const receipt = await db.receipts.get(receiptId);
    if (!receipt) throw new Error('RECEIPT_NOT_FOUND');

    const newPaid = Math.min(
      receipt.totalAmount,
      Number((receipt.paidAmount + amount).toFixed(2))
    );
    const newBalance = Math.max(0, Number((receipt.totalAmount - newPaid).toFixed(2)));
    const newStatus: PaymentStatus =
      newBalance <= 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';

    const now = new Date().toISOString();

    await db.payments.add({
      receiptId,
      receiptNumber: receipt.receiptNumber,
      flatNumber: receipt.flatNumber,
      type: receipt.type,
      billingMonth: receipt.billingMonth,
      amount: Number(amount.toFixed(2)),
      paymentDate: paymentDate || getTodayISO(),
      paymentMethod,
      note: note.trim(),
      recordedBy: actor.username,
      createdAt: now,
    });

    await db.receipts.update(receiptId, {
      paidAmount: newPaid,
      balanceDue: newBalance,
      status: newStatus,
      paymentDate: paymentDate || getTodayISO(),
      paymentMethod,
      updatedAt: now,
    });

    await addAuditLog({
      entityType: 'payment',
      entityId: receipt.receiptNumber,
      summary: `Recorded ৳${amount} (${paymentMethod}) on ${receipt.receiptNumber}. Status: ${newStatus}`,
      reason: note.trim() || 'Payment recorded',
      previousData: JSON.stringify({
        paidAmount: receipt.paidAmount,
        status: receipt.status,
      }),
      newData: JSON.stringify({ paidAmount: newPaid, status: newStatus }),
      performedBy: actor.username,
      role: actor.role,
    });
  });
}

export async function applyAuthorizedReceiptCorrection(params: {
  receiptId: number;
  newItems: ReceiptItem[];
  newPaidAmount: number;
  newPaymentMethod: PaymentMethod | '';
  newPaymentDate: string;
  reason: string;
  actor: AppUser;
}): Promise<void> {
  const {
    receiptId,
    newItems,
    newPaidAmount,
    newPaymentMethod,
    newPaymentDate,
    reason,
    actor,
  } = params;

  if (actor.role !== 'admin') {
    throw new Error('ADMIN_ONLY');
  }
  if (!reason.trim()) {
    throw new Error('REASON_REQUIRED');
  }

  const sanitizedItems = newItems
    .filter((i) => i.label.trim().length > 0 && Number(i.amount) >= 0)
    .map((i) => ({ label: i.label.trim(), amount: Number(Number(i.amount).toFixed(2)) }));

  const newTotal = Number(
    sanitizedItems.reduce((sum, i) => sum + i.amount, 0).toFixed(2)
  );
  const clampedPaid = Math.max(0, Math.min(newTotal, Number(newPaidAmount.toFixed(2))));
  const newBalance = Math.max(0, Number((newTotal - clampedPaid).toFixed(2)));
  const newStatus: PaymentStatus =
    newBalance <= 0 && newTotal > 0 ? 'Paid' : clampedPaid > 0 ? 'Partial' : 'Unpaid';

  await db.transaction('rw', db.receipts, db.auditLogs, async () => {
    const existing = await db.receipts.get(receiptId);
    if (!existing) throw new Error('RECEIPT_NOT_FOUND');

    const now = new Date().toISOString();
    await db.receipts.update(receiptId, {
      items: sanitizedItems,
      totalAmount: newTotal,
      paidAmount: clampedPaid,
      balanceDue: newBalance,
      status: newStatus,
      paymentMethod: clampedPaid > 0 ? newPaymentMethod : '',
      paymentDate: clampedPaid > 0 ? newPaymentDate || getTodayISO() : '',
      updatedAt: now,
      correctionCount: (existing.correctionCount || 0) + 1,
    });

    await addAuditLog({
      entityType: 'receipt',
      entityId: existing.receiptNumber,
      summary: `Authorized correction on ${existing.receiptNumber} (Total: ৳${existing.totalAmount} -> ৳${newTotal}, Paid: ৳${existing.paidAmount} -> ৳${clampedPaid})`,
      reason: reason.trim(),
      previousData: JSON.stringify({
        totalAmount: existing.totalAmount,
        paidAmount: existing.paidAmount,
        status: existing.status,
      }),
      newData: JSON.stringify({
        totalAmount: newTotal,
        paidAmount: clampedPaid,
        status: newStatus,
      }),
      performedBy: actor.username,
      role: actor.role,
    });
  });
}

export async function exportFullBackupJson(): Promise<BackupPayload> {
  const [
    users,
    flats,
    expenseCategories,
    serviceExpenses,
    receipts,
    payments,
    auditLogs,
    settings,
  ] = await Promise.all([
    db.users.toArray(),
    db.flats.toArray(),
    db.expenseCategories.toArray(),
    db.serviceExpenses.toArray(),
    db.receipts.toArray(),
    db.payments.toArray(),
    db.auditLogs.toArray(),
    db.settings.toArray(),
  ]);

  const now = new Date().toISOString();
  await db.settings.put({ key: 'lastBackupAt', value: now });

  return {
    app: 'AnesaMannanPalaceBilling',
    version: 2,
    exportedAt: now,
    data: {
      users,
      flats,
      expenseCategories,
      serviceExpenses,
      receipts,
      payments,
      auditLogs,
      settings,
    },
  };
}

export async function restoreFullBackupJson(
  payload: BackupPayload,
  actor: AppUser
): Promise<void> {
  if (actor.role !== 'admin') throw new Error('ADMIN_ONLY');
  if (
    !payload ||
    payload.app !== 'AnesaMannanPalaceBilling' ||
    !payload.data ||
    !Array.isArray(payload.data.flats) ||
    !Array.isArray(payload.data.receipts)
  ) {
    throw new Error('INVALID_BACKUP_FILE');
  }

  await db.transaction(
    'rw',
    [
      db.users,
      db.flats,
      db.expenseCategories,
      db.serviceExpenses,
      db.receipts,
      db.payments,
      db.auditLogs,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.users.clear(),
        db.flats.clear(),
        db.expenseCategories.clear(),
        db.serviceExpenses.clear(),
        db.receipts.clear(),
        db.payments.clear(),
        db.auditLogs.clear(),
        db.settings.clear(),
      ]);

      if (payload.data.users?.length) await db.users.bulkAdd(payload.data.users);
      if (payload.data.flats?.length) await db.flats.bulkAdd(payload.data.flats);
      if (payload.data.expenseCategories?.length)
        await db.expenseCategories.bulkAdd(payload.data.expenseCategories);
      if (payload.data.serviceExpenses?.length)
        await db.serviceExpenses.bulkAdd(payload.data.serviceExpenses);
      if (payload.data.receipts?.length)
        await db.receipts.bulkAdd(payload.data.receipts);
      if (payload.data.payments?.length)
        await db.payments.bulkAdd(payload.data.payments);
      if (payload.data.auditLogs?.length)
        await db.auditLogs.bulkAdd(payload.data.auditLogs);
      if (payload.data.settings?.length)
        await db.settings.bulkPut(payload.data.settings);

      await addAuditLog({
        entityType: 'backup',
        entityId: 'RESTORE',
        summary: `Restored complete database backup exported on ${payload.exportedAt}`,
        reason: 'Manual JSON backup restore',
        performedBy: actor.username,
        role: actor.role,
      });
    }
  );
}

export function getRoleLabel(role: UserRole, lang: 'en' | 'bn'): string {
  if (lang === 'bn') {
    return role === 'admin' ? 'অ্যাডমিন' : 'বিল্ডিং ম্যানেজার';
  }
  return role === 'admin' ? 'Admin' : 'Building Manager';
}
