// Qbitslabs POS — development seed.
// Run: npm run prisma:seed (requires DATABASE_URL + migrated schema).
// Development only — guarded by NODE_ENV !== 'production' unless SEED_ALLOW_PROD=1.
import { PrismaClient, Prisma, UnitKind } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PERMISSIONS: { key: string; module: string; description: string }[] = [
  // catalogue
  { key: 'catalogue:read', module: 'catalogue', description: 'View products, categories, brands' },
  { key: 'catalogue:write', module: 'catalogue', description: 'Manage catalogue' },
  { key: 'products:read', module: 'products', description: 'View products' },
  { key: 'products:write', module: 'products', description: 'Manage products & barcodes' },
  // sales
  { key: 'sales:read', module: 'sales', description: 'View sales, invoices, returns' },
  { key: 'sales:write', module: 'sales', description: 'Create sales, returns, payments' },
  { key: 'sales:price_override', module: 'sales', description: 'Override product prices at billing' },
  // inventory
  { key: 'inventory:read', module: 'inventory', description: 'View stock, ledger, transfers' },
  { key: 'inventory:write', module: 'inventory', description: 'Adjust stock, manage transfers' },
  // purchases
  { key: 'purchases:read', module: 'purchases', description: 'View POs and purchase invoices' },
  { key: 'purchases:write', module: 'purchases', description: 'Manage purchases' },
  // parties
  { key: 'customers:read', module: 'customers', description: 'View customers' },
  { key: 'customers:write', module: 'customers', description: 'Manage customers & ledger' },
  { key: 'suppliers:read', module: 'suppliers', description: 'View suppliers' },
  { key: 'suppliers:write', module: 'suppliers', description: 'Manage suppliers & ledger' },
  // finance
  { key: 'expenses:read', module: 'expenses', description: 'View expenses' },
  { key: 'expenses:write', module: 'expenses', description: 'Manage expenses' },
  // reports & admin
  { key: 'reports:read', module: 'reports', description: 'View reports' },
  { key: 'users:read', module: 'users', description: 'View users' },
  { key: 'users:write', module: 'users', description: 'Manage users' },
  { key: 'roles:read', module: 'roles', description: 'View roles' },
  { key: 'roles:write', module: 'roles', description: 'Manage roles' },
  { key: 'permissions:read', module: 'permissions', description: 'View permissions' },
  { key: 'stores:read', module: 'stores', description: 'View stores' },
  { key: 'stores:write', module: 'stores', description: 'Manage stores' },
  { key: 'terminals:read', module: 'terminals', description: 'View terminals' },
  { key: 'terminals:write', module: 'terminals', description: 'Manage terminals' },
  { key: 'audit:read', module: 'audit', description: 'View audit logs' },
  { key: 'audit:write', module: 'audit', description: 'Write audit logs' },
  { key: 'sync:read', module: 'sync', description: 'View sync events' },
  { key: 'sync:write', module: 'sync', description: 'Write sync events' },
  { key: 'settings:read', module: 'settings', description: 'View settings' },
  { key: 'settings:write', module: 'settings', description: 'Manage settings' },
];

const CATEGORIES = [
  'Almonds',
  'Cashews',
  'Raisins',
  'Pistachios',
  'Walnuts',
  'Dates',
  'Dry Fruits Mix',
  'Nuts & Seeds',
  'Candies & Sweets',
  'Chocolates',
  'Spices',
  'Rice & Grains',
  'Oils & Ghee',
  'Beverages',
  'Snacks',
  'Personal Care',
];

const BRANDS = ['Qbitslabs Farms', 'Kashmir Gold', 'Nature Basket', 'Sunny Dryfruits', 'Hill Valley'];

const UNITS: { code: string; name: string; kind: UnitKind; isBase: boolean }[] = [
  { code: 'pcs', name: 'Pieces', kind: UnitKind.piece, isBase: true },
  { code: 'g', name: 'Gram', kind: UnitKind.weight, isBase: true },
  { code: 'kg', name: 'Kilogram', kind: UnitKind.weight, isBase: false },
  { code: 'ml', name: 'Millilitre', kind: UnitKind.volume, isBase: true },
  { code: 'L', name: 'Litre', kind: UnitKind.volume, isBase: false },
  { code: 'pack', name: 'Pack', kind: UnitKind.piece, isBase: false },
];

const TAX_RATES = [0, 5, 12, 18, 28];

function dec(n: number) {
  return new Prisma.Decimal(n.toFixed(2));
}

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.SEED_ALLOW_PROD !== '1') {
    throw new Error('Refusing to seed in production. Set SEED_ALLOW_PROD=1 to override.');
  }

  // ── Permissions ──────────────────────────────────────────────
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({ where: { key: p.key }, update: {}, create: p });
  }

  // ── Roles ────────────────────────────────────────────────────
  const allPerms = await prisma.permission.findMany();
  const roleDefs = [
    { name: 'Admin', isSystem: true, keys: allPerms.map((p) => p.key) },
    {
      name: 'Manager',
      isSystem: true,
      keys: allPerms
        .map((p) => p.key)
        .filter((k) => !k.startsWith('settings:write') && !k.startsWith('users:write')),
    },
    {
      name: 'Cashier',
      isSystem: true,
      keys: [
        'sales:read',
        'sales:write',
        'customers:read',
        'customers:write',
        'inventory:read',
        'products:read',
        'catalogue:read',
        'sync:read',
        'sync:write',
      ],
    },
    {
      name: 'Accountant',
      isSystem: true,
      keys: [
        'reports:read',
        'expenses:read',
        'expenses:write',
        'customers:read',
        'suppliers:read',
        'sales:read',
        'purchases:read',
        'inventory:read',
        'audit:read',
      ],
    },
  ];
  const roles = new Map<string, string>();
  for (const r of roleDefs) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { isSystem: r.isSystem },
      create: { name: r.name, isSystem: r.isSystem },
    });
    roles.set(r.name, role.id);
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: allPerms
        .filter((p) => r.keys.includes(p.key))
        .map((p) => ({ roleId: role.id, permissionId: p.id })),
    });
  }

  // ── Store / branch / terminal ────────────────────────────────
  const store = await prisma.store.upsert({
    where: { code: 'MAIN' },
    update: {},
    create: {
      code: 'MAIN',
      name: 'Qbitslabs Dry Fruits — Main Store',
      address: '12, MG Road, Jaipur, Rajasthan 302001',
      phone: '+91 98765 43210',
      gstin: '08ABCDE1234F1Z5',
      currency: 'INR',
    },
  });
  const branch = await prisma.branch.upsert({
    where: { storeId_code: { storeId: store.id, code: 'BR-01' } },
    update: {},
    create: { storeId: store.id, code: 'BR-01', name: 'Main Branch' },
  });
  const terminal = await prisma.terminal.upsert({
    where: { storeId_code: { storeId: store.id, code: 'T01' } },
    update: {},
    create: {
      storeId: store.id,
      branchId: branch.id,
      code: 'T01',
      name: 'Counter 1',
      status: 'online',
    },
  });

  // ── Admin user ───────────────────────────────────────────────
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@qbitslabs.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!';
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'Store Admin',
      email: adminEmail,
      passwordHash,
      storeId: store.id,
    },
  });
  await prisma.userRole.deleteMany({ where: { userId: admin.id } });
  await prisma.userRole.create({
    data: { userId: admin.id, roleId: roles.get('Admin')! },
  });

  // ── Catalogue: units, tax profiles, categories, brands ──────
  const units = new Map<string, string>();
  for (const u of UNITS) {
    const unit = await prisma.unit.upsert({ where: { code: u.code }, update: {}, create: u });
    units.set(u.code, unit.id);
  }
  const taxProfiles = new Map<number, string>();
  for (const rate of TAX_RATES) {
    const tp = await prisma.taxProfile.upsert({
      where: { name: `GST ${rate}%` },
      update: {},
      create: {
        name: `GST ${rate}%`,
        cgstRate: dec(rate / 2),
        sgstRate: dec(rate / 2),
        igstRate: dec(rate),
        hsnCode: rate === 0 ? '9988' : undefined,
      },
    });
    taxProfiles.set(rate, tp.id);
  }
  const categories = new Map<string, string>();
  for (const name of CATEGORIES) {
    const cat = await prisma.category
      .upsert({
        where: {
          id:
            (await prisma.category.findFirst({ where: { name } }))?.id ??
            '00000000-0000-0000-0000-000000000000',
        },
        update: {},
        create: { name },
      })
      .catch(async () => {
        // upsert by id doesn't work for name-unique-less model; fallback create
        const existing = await prisma.category.findFirst({ where: { name } });
        if (existing) return existing;
        return prisma.category.create({ data: { name } });
      });
    categories.set(name, cat.id);
  }
  const brands = new Map<string, string>();
  for (const name of BRANDS) {
    const b = await prisma.brand.upsert({ where: { name }, update: {}, create: { name } });
    brands.set(name, b.id);
  }

  // ── Products (dry fruits & chocolates) ───────────────────────
  type SeedProduct = {
    sku: string;
    name: string;
    category: string;
    brand: string;
    unit: string;
    purchasePrice: number;
    sellingPrice: number;
    mrp: number;
    taxRate: number;
    stock: number;
    minStock?: number;
    packType?: 'packaged' | 'loose';
    hsnCode?: string;
  };
  const PRODUCTS: SeedProduct[] = [
    // Almonds
    { sku: 'DF-ALM-001', name: 'Badam (Almonds) Raw 100g', category: 'Almonds', brand: 'Qbitslabs Farms', unit: 'pack', purchasePrice: 42, sellingPrice: 60, mrp: 65, taxRate: 5, stock: 120, minStock: 20, hsnCode: '0802' },
    { sku: 'DF-ALM-002', name: 'Badam Roasted & Salted 100g', category: 'Almonds', brand: 'Kashmir Gold', unit: 'pack', purchasePrice: 48, sellingPrice: 70, mrp: 75, taxRate: 5, stock: 90, minStock: 20, hsnCode: '0802' },
    { sku: 'DF-ALM-003', name: 'Almond Flakes 100g', category: 'Almonds', brand: 'Nature Basket', unit: 'pack', purchasePrice: 55, sellingPrice: 80, mrp: 85, taxRate: 5, stock: 60, minStock: 15, hsnCode: '0802' },
    // Cashews
    { sku: 'DF-CAS-001', name: 'Kaju (Cashews) Raw 100g', category: 'Cashews', brand: 'Qbitslabs Farms', unit: 'pack', purchasePrice: 68, sellingPrice: 95, mrp: 105, taxRate: 5, stock: 110, minStock: 20, hsnCode: '0801' },
    { sku: 'DF-CAS-002', name: 'Kaju Roasted 100g', category: 'Cashews', brand: 'Sunny Dryfruits', unit: 'pack', purchasePrice: 75, sellingPrice: 105, mrp: 115, taxRate: 5, stock: 80, minStock: 20, hsnCode: '0801' },
    { sku: 'DF-CAS-003', name: 'Cashew Pieces 250g', category: 'Cashews', brand: 'Hill Valley', unit: 'pack', purchasePrice: 160, sellingPrice: 220, mrp: 240, taxRate: 5, stock: 45, minStock: 10, hsnCode: '0801' },
    // Raisins
    { sku: 'DF-RAI-001', name: 'Kishmish (Golden Raisins) 250g', category: 'Raisins', brand: 'Nature Basket', unit: 'pack', purchasePrice: 70, sellingPrice: 100, mrp: 110, taxRate: 5, stock: 100, minStock: 20, hsnCode: '0806' },
    { sku: 'DF-RAI-002', name: 'Kishmish (Black Raisins) 500g', category: 'Raisins', brand: 'Sunny Dryfruits', unit: 'pack', purchasePrice: 120, sellingPrice: 170, mrp: 185, taxRate: 5, stock: 70, minStock: 15, hsnCode: '0806' },
    { sku: 'DF-RAI-003', name: 'Sultana Raisins 250g', category: 'Raisins', brand: 'Hill Valley', unit: 'pack', purchasePrice: 65, sellingPrice: 95, mrp: 105, taxRate: 5, stock: 55, minStock: 10, hsnCode: '0806' },
    // Pistachios
    { sku: 'DF-PIS-001', name: 'Pista (Pistachios) Raw 100g', category: 'Pistachios', brand: 'Kashmir Gold', unit: 'pack', purchasePrice: 95, sellingPrice: 135, mrp: 150, taxRate: 5, stock: 65, minStock: 15, hsnCode: '0802' },
    { sku: 'DF-PIS-002', name: 'Pista Roasted & Salted 100g', category: 'Pistachios', brand: 'Qbitslabs Farms', unit: 'pack', purchasePrice: 105, sellingPrice: 150, mrp: 165, taxRate: 5, stock: 50, minStock: 15, hsnCode: '0802' },
    // Walnuts
    { sku: 'DF-WAL-001', name: 'Akhrot (Walnut Kernels) 100g', category: 'Walnuts', brand: 'Hill Valley', unit: 'pack', purchasePrice: 110, sellingPrice: 155, mrp: 170, taxRate: 5, stock: 40, minStock: 10, hsnCode: '0802' },
    { sku: 'DF-WAL-002', name: 'Walnut Halves 250g', category: 'Walnuts', brand: 'Nature Basket', unit: 'pack', purchasePrice: 260, sellingPrice: 360, mrp: 390, taxRate: 5, stock: 30, minStock: 8, hsnCode: '0802' },
    // Dates
    { sku: 'DF-DAT-001', name: 'Ajwa Dates 250g', category: 'Dates', brand: 'Kashmir Gold', unit: 'pack', purchasePrice: 180, sellingPrice: 250, mrp: 275, taxRate: 5, stock: 60, minStock: 15, hsnCode: '0804' },
    { sku: 'DF-DAT-002', name: 'Medjool Dates 500g', category: 'Dates', brand: 'Sunny Dryfruits', unit: 'pack', purchasePrice: 320, sellingPrice: 450, mrp: 490, taxRate: 5, stock: 35, minStock: 10, hsnCode: '0804' },
    { sku: 'DF-DAT-003', name: 'Seedless Dates (Loose) 1kg', category: 'Dates', brand: 'Qbitslabs Farms', unit: 'pack', purchasePrice: 220, sellingPrice: 300, mrp: 330, taxRate: 5, stock: 80, minStock: 15, packType: 'loose', hsnCode: '0804' },
    // Dry fruit mixes
    { sku: 'DF-MIX-001', name: 'Dry Fruit Mix 250g', category: 'Dry Fruits Mix', brand: 'Qbitslabs Farms', unit: 'pack', purchasePrice: 95, sellingPrice: 140, mrp: 155, taxRate: 5, stock: 90, minStock: 20, hsnCode: '2106' },
    { sku: 'DF-MIX-002', name: 'Dry Fruit Mix 500g', category: 'Dry Fruits Mix', brand: 'Nature Basket', unit: 'pack', purchasePrice: 180, sellingPrice: 260, mrp: 285, taxRate: 5, stock: 70, minStock: 15, hsnCode: '2106' },
    { sku: 'DF-MIX-003', name: 'Dry Fruit Mix 1kg', category: 'Dry Fruits Mix', brand: 'Sunny Dryfruits', unit: 'pack', purchasePrice: 340, sellingPrice: 480, mrp: 520, taxRate: 5, stock: 45, minStock: 10, hsnCode: '2106' },
    { sku: 'DF-MIX-004', name: 'Trail Mix (Nuts & Seeds) 200g', category: 'Dry Fruits Mix', brand: 'Hill Valley', unit: 'pack', purchasePrice: 85, sellingPrice: 125, mrp: 140, taxRate: 5, stock: 60, minStock: 15, hsnCode: '2106' },
    // Nuts & seeds
    { sku: 'DF-SEE-001', name: 'Pumpkin Seeds (Chana) 200g', category: 'Nuts & Seeds', brand: 'Nature Basket', unit: 'pack', purchasePrice: 45, sellingPrice: 70, mrp: 80, taxRate: 5, stock: 75, minStock: 15, hsnCode: '1207' },
    { sku: 'DF-SEE-002', name: 'Sunflower Seeds 200g', category: 'Nuts & Seeds', brand: 'Sunny Dryfruits', unit: 'pack', purchasePrice: 40, sellingPrice: 65, mrp: 75, taxRate: 5, stock: 65, minStock: 15, hsnCode: '1207' },
    { sku: 'DF-SEE-003', name: 'Chia Seeds 250g', category: 'Nuts & Seeds', brand: 'Qbitslabs Farms', unit: 'pack', purchasePrice: 90, sellingPrice: 140, mrp: 155, taxRate: 5, stock: 40, minStock: 10, hsnCode: '1207' },
    { sku: 'DF-SEE-004', name: 'Flax Seeds (Alsi) 250g', category: 'Nuts & Seeds', brand: 'Hill Valley', unit: 'pack', purchasePrice: 55, sellingPrice: 85, mrp: 95, taxRate: 5, stock: 50, minStock: 10, hsnCode: '1207' },
    // Candies & sweets
    { sku: 'DF-SWT-001', name: 'Gulab Jamun Mix 200g', category: 'Candies & Sweets', brand: 'Nature Basket', unit: 'pack', purchasePrice: 60, sellingPrice: 90, mrp: 100, taxRate: 18, stock: 55, minStock: 15, hsnCode: '2106' },
    { sku: 'DF-SWT-002', name: 'Jalebi Mix 250g', category: 'Candies & Sweets', brand: 'Sunny Dryfruits', unit: 'pack', purchasePrice: 55, sellingPrice: 85, mrp: 95, taxRate: 18, stock: 45, minStock: 10, hsnCode: '2106' },
    { sku: 'DF-SWT-003', name: 'Soan Papdi 250g', category: 'Candies & Sweets', brand: 'Kashmir Gold', unit: 'pack', purchasePrice: 70, sellingPrice: 105, mrp: 115, taxRate: 18, stock: 40, minStock: 10, hsnCode: '1704' },
    // Chocolates
    { sku: 'CHC-001', name: 'Dark Chocolate 70% 100g', category: 'Chocolates', brand: 'Qbitslabs Farms', unit: 'pack', purchasePrice: 85, sellingPrice: 120, mrp: 135, taxRate: 18, stock: 80, minStock: 20, hsnCode: '1806' },
    { sku: 'CHC-002', name: 'Milk Chocolate 100g', category: 'Chocolates', brand: 'Nature Basket', unit: 'pack', purchasePrice: 70, sellingPrice: 100, mrp: 110, taxRate: 18, stock: 95, minStock: 20, hsnCode: '1806' },
    { sku: 'CHC-003', name: 'Chocolate Gift Box (Assorted) 200g', category: 'Chocolates', brand: 'Kashmir Gold', unit: 'pack', purchasePrice: 220, sellingPrice: 320, mrp: 350, taxRate: 18, stock: 35, minStock: 10, hsnCode: '1806' },
    { sku: 'CHC-004', name: 'Chocolate Truffles 150g', category: 'Chocolates', brand: 'Hill Valley', unit: 'pack', purchasePrice: 160, sellingPrice: 240, mrp: 265, taxRate: 18, stock: 30, minStock: 8, hsnCode: '1806' },
    { sku: 'CHC-005', name: 'Hot Chocolate Drink Mix 200g', category: 'Chocolates', brand: 'Sunny Dryfruits', unit: 'pack', purchasePrice: 110, sellingPrice: 160, mrp: 175, taxRate: 18, stock: 50, minStock: 12, hsnCode: '1806' },
    { sku: 'CHC-006', name: 'Chocolate Coins (Gift Pack) 100g', category: 'Chocolates', brand: 'Qbitslabs Farms', unit: 'pack', purchasePrice: 130, sellingPrice: 190, mrp: 210, taxRate: 18, stock: 40, minStock: 10, hsnCode: '1806' },
  ];
  for (const p of PRODUCTS) {
    const categoryId = categories.get(p.category);
    const brandId = brands.get(p.brand);
    const unitId = units.get(p.unit);
    const taxProfileId = taxProfiles.get(p.taxRate);
    if (!categoryId || !unitId) throw new Error(`Seed product ${p.sku}: missing category/unit`);
    const data = {
      storeId: store.id,
      name: p.name,
      categoryId,
      brandId,
      unitId,
      taxProfileId,
      purchasePrice: dec(p.purchasePrice),
      sellingPrice: dec(p.sellingPrice),
      mrp: dec(p.mrp),
      packType: p.packType ?? 'packaged',
      hsnCode: p.hsnCode,
      status: 'active' as const,
      minStock: dec(p.minStock ?? 10),
    };
    const existing = await prisma.product.findUnique({ where: { sku: p.sku } });
    const product = existing
      ? await prisma.product.update({ where: { id: existing.id }, data })
      : await prisma.product.create({ data: { ...data, sku: p.sku } });
    if (!existing) {
      await prisma.barcode.create({
        data: { productId: product.id, code: `890${String(1000000000 + PRODUCTS.indexOf(p)).slice(-10)}`, isPrimary: true },
      });
      await prisma.stockBalance.create({
        data: { productId: product.id, storeId: store.id, quantity: dec(p.stock) },
      });
      await prisma.stockMovement.create({
        data: {
          productId: product.id,
          storeId: store.id,
          type: 'opening',
          quantity: dec(p.stock),
          unitCost: dec(p.purchasePrice),
          reason: 'Opening stock',
          createdById: admin.id,
        },
      });
    }
  }

  // ── Expense categories ───────────────────────────────────────
  for (const name of ['Rent', 'Utilities', 'Salaries', 'Transport', 'Packaging', 'Miscellaneous']) {
    await prisma.expenseCategory.upsert({
      where: { name },
      update: {},
      create: { name, isSystem: true },
    });
  }

  // ── Application settings ─────────────────────────────────────
  const settings: { key: string; value: unknown }[] = [
    { key: 'store.profile', value: { name: store.name, code: store.code, gstin: store.gstin } },
    {
      key: 'receipt.config',
      value: { showLogo: true, showGstin: true, footerText: 'Thank you! Visit again.' },
    },
    { key: 'pos.config', value: { requireCustomerForCredit: true, allowNegativeStock: false } },
  ];
  for (const s of settings) {
    await prisma.applicationSetting.upsert({
      where: { key: s.key },
      update: { value: s.value as Prisma.InputJsonValue },
      create: {
        key: s.key,
        value: s.value as Prisma.InputJsonValue,
        scope: 'store',
        scopeId: store.id,
      },
    });
  }

  // eslint-disable-next-line no-console
  console.log('Seed complete:', {
    store: store.name,
    terminal: terminal.code,
    admin: adminEmail,
    products: await prisma.product.count(),
    permissions: allPerms.length,
    roles: roleDefs.length,
  });
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
