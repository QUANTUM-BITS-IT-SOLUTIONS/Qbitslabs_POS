// Qbitslabs POS â€” development seed.
// Run: npm run prisma:seed (requires DATABASE_URL + migrated schema).
// Development only â€” guarded by NODE_ENV !== 'production' unless SEED_ALLOW_PROD=1.
import {
  PrismaClient,
  Prisma,
  UnitKind,
  PackType,
  PaymentMethod,
  LedgerEntryType,
} from '@prisma/client';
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

  // â”€â”€ Permissions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({ where: { key: p.key }, update: {}, create: p });
  }

  // â”€â”€ Roles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

  // â”€â”€ Store / branch / terminal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const store = await prisma.store.upsert({
    where: { code: 'MAIN' },
    update: {},
    create: {
      code: 'MAIN',
      name: 'Qbitslabs Dry Fruits â€” Main Store',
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

  // â”€â”€ Admin user â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

  // â”€â”€ Catalogue: units, tax profiles, categories, brands â”€â”€â”€â”€â”€â”€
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

  // â”€â”€ Sample products (dry fruits focus) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const productSeeds: {
    name: string;
    sku: string;
    category: string;
    brand: string;
    purchasePrice: number;
    sellingPrice: number;
    mrp?: number;
    gstRate: number;
    unit: string;
    packType: PackType;
    stockKg?: number;
    stockPack?: number;
    minStock: number;
    barcode?: string;
  }[] = [
    {
      name: 'Kashmiri Almonds (Gulmarg)',
      sku: 'ALM-001',
      category: 'Almonds',
      brand: 'Kashmir Gold',
      purchasePrice: 620,
      sellingPrice: 850,
      mrp: 899,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 25,
      minStock: 5,
      barcode: '8901000000011',
    },
    {
      name: 'California Almonds',
      sku: 'ALM-002',
      category: 'Almonds',
      brand: 'Nature Basket',
      purchasePrice: 540,
      sellingPrice: 720,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 40,
      minStock: 10,
      barcode: '8901000000028',
    },
    {
      name: 'Roasted Salted Cashews',
      sku: 'CAS-001',
      category: 'Cashews',
      brand: 'Qbitslabs Farms',
      purchasePrice: 780,
      sellingPrice: 1050,
      mrp: 1099,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 18,
      minStock: 5,
      barcode: '8901000000035',
    },
    {
      name: 'Whole Cashews (W320)',
      sku: 'CAS-002',
      category: 'Cashews',
      brand: 'Sunny Dryfruits',
      purchasePrice: 920,
      sellingPrice: 1250,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 12,
      minStock: 4,
      barcode: '8901000000042',
    },
    {
      name: 'Golden Raisins',
      sku: 'RAI-001',
      category: 'Raisins',
      brand: 'Nature Basket',
      purchasePrice: 180,
      sellingPrice: 260,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 60,
      minStock: 15,
      barcode: '8901000000059',
    },
    {
      name: 'Black Raisins',
      sku: 'RAI-002',
      category: 'Raisins',
      brand: 'Hill Valley',
      purchasePrice: 150,
      sellingPrice: 220,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 45,
      minStock: 10,
    },
    {
      name: 'Iranian Pistachios (Akbari)',
      sku: 'PIS-001',
      category: 'Pistachios',
      brand: 'Kashmir Gold',
      purchasePrice: 1450,
      sellingPrice: 1950,
      mrp: 2050,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 8,
      minStock: 3,
      barcode: '8901000000066',
    },
    {
      name: 'California Pistachios',
      sku: 'PIS-002',
      category: 'Pistachios',
      brand: 'Sunny Dryfruits',
      purchasePrice: 980,
      sellingPrice: 1350,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 15,
      minStock: 5,
    },
    {
      name: 'English Walnuts',
      sku: 'WAL-001',
      category: 'Walnuts',
      brand: 'Nature Basket',
      purchasePrice: 720,
      sellingPrice: 980,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 20,
      minStock: 5,
      barcode: '8901000000073',
    },
    {
      name: 'Medjool Dates (Premium)',
      sku: 'DAT-001',
      category: 'Dates',
      brand: 'Qbitslabs Farms',
      purchasePrice: 320,
      sellingPrice: 450,
      mrp: 499,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 30,
      minStock: 8,
      barcode: '8901000000080',
    },
    {
      name: 'Ajwa Dates',
      sku: 'DAT-002',
      category: 'Dates',
      brand: 'Hill Valley',
      purchasePrice: 850,
      sellingPrice: 1150,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 10,
      minStock: 3,
    },
    {
      name: 'Dry Fruit Mix (500g)',
      sku: 'MIX-001',
      category: 'Dry Fruits Mix',
      brand: 'Qbitslabs Farms',
      purchasePrice: 240,
      sellingPrice: 350,
      mrp: 399,
      gstRate: 5,
      unit: 'pack',
      packType: 'packaged',
      stockPack: 120,
      minStock: 20,
      barcode: '8901000000097',
    },
    {
      name: 'Premium Dry Fruit Mix (1kg)',
      sku: 'MIX-002',
      category: 'Dry Fruits Mix',
      brand: 'Kashmir Gold',
      purchasePrice: 450,
      sellingPrice: 650,
      gstRate: 5,
      unit: 'pack',
      packType: 'packaged',
      stockPack: 80,
      minStock: 15,
    },
    {
      name: 'Pumpkin Seeds (Magaz)',
      sku: 'SEE-001',
      category: 'Nuts & Seeds',
      brand: 'Nature Basket',
      purchasePrice: 140,
      sellingPrice: 220,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 35,
      minStock: 10,
    },
    {
      name: 'Sunflower Seeds',
      sku: 'SEE-002',
      category: 'Nuts & Seeds',
      brand: 'Sunny Dryfruits',
      purchasePrice: 90,
      sellingPrice: 150,
      gstRate: 5,
      unit: 'kg',
      packType: 'loose',
      stockKg: 50,
      minStock: 12,
    },
    {
      name: 'Almond Brittle (500g)',
      sku: 'SWT-001',
      category: 'Candies & Sweets',
      brand: 'Qbitslabs Farms',
      purchasePrice: 180,
      sellingPrice: 280,
      gstRate: 12,
      unit: 'pack',
      packType: 'packaged',
      stockPack: 60,
      minStock: 10,
    },
    {
      name: 'Gajar Ka Halwa Mix',
      sku: 'SPC-001',
      category: 'Spices',
      brand: 'Hill Valley',
      purchasePrice: 160,
      sellingPrice: 250,
      gstRate: 5,
      unit: 'pack',
      packType: 'packaged',
      stockPack: 40,
      minStock: 8,
    },
    {
      name: 'Basmati Rice (5kg)',
      sku: 'RIC-001',
      category: 'Rice & Grains',
      brand: 'Nature Basket',
      purchasePrice: 320,
      sellingPrice: 450,
      gstRate: 5,
      unit: 'pack',
      packType: 'packaged',
      stockPack: 100,
      minStock: 20,
      barcode: '8901000000103',
    },
    {
      name: 'Cold-Pressed Mustard Oil (1L)',
      sku: 'OIL-001',
      category: 'Oils & Ghee',
      brand: 'Qbitslabs Farms',
      purchasePrice: 220,
      sellingPrice: 320,
      gstRate: 5,
      unit: 'pack',
      packType: 'packaged',
      stockPack: 90,
      minStock: 15,
    },
    {
      name: 'Raw Honey (500g)',
      sku: 'BEV-001',
      category: 'Beverages',
      brand: 'Hill Valley',
      purchasePrice: 260,
      sellingPrice: 380,
      gstRate: 12,
      unit: 'pack',
      packType: 'packaged',
      stockPack: 70,
      minStock: 12,
    },
    {
      name: 'Roasted Chana',
      sku: 'SNK-001',
      category: 'Snacks',
      brand: 'Sunny Dryfruits',
      purchasePrice: 60,
      sellingPrice: 100,
      gstRate: 5,
      unit: 'pack',
      packType: 'packaged',
      stockPack: 200,
      minStock: 30,
    },
    {
      name: 'Badam Face Wash',
      sku: 'PC-001',
      category: 'Personal Care',
      brand: 'Nature Basket',
      purchasePrice: 90,
      sellingPrice: 160,
      gstRate: 18,
      unit: 'pcs',
      packType: 'packaged',
      stockPack: 150,
      minStock: 20,
    },
  ];

  for (const p of productSeeds) {
    const existing = await prisma.product.findUnique({ where: { sku: p.sku } });
    if (existing) continue;
    const isWeight = p.unit === 'kg' || p.unit === 'g';
    const qtyBase = isWeight ? (p.stockKg ?? 0) * 1000 : (p.stockPack ?? 0); // grams or pieces
    const product = await prisma.product.create({
      data: {
        storeId: store.id,
        sku: p.sku,
        name: p.name,
        categoryId: categories.get(p.category)!,
        brandId: brands.get(p.brand)!,
        taxProfileId: taxProfiles.get(p.gstRate)!,
        unitId: units.get(p.unit)!,
        purchasePrice: dec(p.purchasePrice),
        sellingPrice: dec(p.sellingPrice),
        mrp: dec(p.mrp ?? p.sellingPrice),
        packType: p.packType,
        hsnCode: '0801',
        minStock: dec(p.minStock * (isWeight ? 1000 : 1)),
        status: 'active',
        stockBalances: {
          create: { storeId: store.id, quantity: dec(qtyBase) },
        },
        barcodes: p.barcode
          ? { create: { code: p.barcode, type: 'ean13', isPrimary: true } }
          : undefined,
      },
    });
    await prisma.stockMovement.create({
      data: {
        productId: product.id,
        storeId: store.id,
        type: 'opening',
        quantity: dec(qtyBase),
        reason: 'Opening stock (seed)',
        createdById: admin.id,
      },
    });
  }

  // â”€â”€ Expense categories â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  for (const name of ['Rent', 'Utilities', 'Salaries', 'Transport', 'Packaging', 'Miscellaneous']) {
    await prisma.expenseCategory.upsert({
      where: { name },
      update: {},
      create: { name, isSystem: true },
    });
  }

  // â”€â”€ Application settings â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
