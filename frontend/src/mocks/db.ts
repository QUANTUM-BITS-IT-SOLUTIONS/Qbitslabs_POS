// â”€â”€â”€ Qbitslabs POS mock database â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// In-memory demonstration data for Phase 1. Everything here is fake sample
// data used to exercise the frontend; no real persistence exists yet.

import type {
  Brand,
  CashMovement,
  Category,
  Customer,
  DayClosing,
  Expense,
  Invoice,
  InvoiceLine,
  KhataEntry,
  Notification,
  Product,
  PurchaseOrder,
  Role,
  StockMovement,
  StockTransfer,
  Store,
  Supplier,
  Terminal,
  User,
} from '@/shared';
import { daysAgoISO, toISODate } from '@/lib/utils';

// Deterministic PRNG so demo data is stable between reloads.
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261121);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => min + rand() * (max - min);
const intBetween = (min: number, max: number) => Math.floor(between(min, max + 1));

let seq = 0;
export const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${++seq}`;

// â”€â”€â”€ Stores / org â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const stores: Store[] = [
  {
    id: 'store-1',
    name: 'Qbitslabs Dry Fruits & Chocolates',
    code: 'RN-VLW-01',
    address: '12, MG Road, Vadodara, Gujarat 390001',
    phone: '+91 98250 12345',
    gstin: '24AABCR1234F1Z5',
    currency: 'INR',
  },
  {
    id: 'store-2',
    name: 'Qbitslabs Gift & Hampers',
    code: 'RN-VLW-02',
    address: '45, Alkapuri, Vadodara, Gujarat 390007',
    phone: '+91 98250 67890',
    gstin: '24AABCR1234F1Z6',
    currency: 'INR',
  },
];

export const terminals: Terminal[] = [
  {
    id: 'term-1',
    name: 'Billing Counter 1',
    code: 'T01',
    status: 'online',
    storeId: 'store-1',
    lastSeenAt: new Date().toISOString(),
  },
  {
    id: 'term-2',
    name: 'Billing Counter 2',
    code: 'T02',
    status: 'online',
    storeId: 'store-1',
    lastSeenAt: new Date().toISOString(),
  },
  {
    id: 'term-3',
    name: 'Express Counter',
    code: 'T03',
    status: 'offline',
    storeId: 'store-1',
    lastSeenAt: daysAgoISO(1) + 'T10:00:00',
  },
  {
    id: 'term-4',
    name: 'Satellite Billing',
    code: 'T04',
    status: 'maintenance',
    storeId: 'store-2',
  },
];

export const users: User[] = [
  {
    id: 'user-1',
    name: 'Aarav Sharma',
    email: 'aarav@qbitslabs.in',
    role: 'Store Manager',
    status: 'active',
    lastLoginAt: new Date().toISOString(),
  },
  {
    id: 'user-2',
    name: 'Priya Patel',
    email: 'priya@qbitslabs.in',
    role: 'Cashier',
    status: 'active',
    lastLoginAt: daysAgoISO(0) + 'T09:12:00',
  },
  {
    id: 'user-3',
    name: 'Rohan Mehta',
    email: 'rohan@qbitslabs.in',
    role: 'Cashier',
    status: 'active',
    lastLoginAt: daysAgoISO(1) + 'T18:40:00',
  },
  {
    id: 'user-4',
    name: 'Sneha Joshi',
    email: 'sneha@qbitslabs.in',
    role: 'Inventory Clerk',
    status: 'active',
    lastLoginAt: daysAgoISO(2) + 'T11:05:00',
  },
  {
    id: 'user-5',
    name: 'Vikram Singh',
    email: 'vikram@qbitslabs.in',
    role: 'Accountant',
    status: 'active',
    lastLoginAt: daysAgoISO(0) + 'T08:30:00',
  },
  {
    id: 'user-6',
    name: 'Meera Nair',
    email: 'meera@qbitslabs.in',
    role: 'Cashier',
    status: 'inactive',
    lastLoginAt: daysAgoISO(20) + 'T17:00:00',
  },
];

export const roles: Role[] = [
  { id: 'role-1', name: 'Store Manager', permissions: ['all'], userCount: 1 },
  {
    id: 'role-2',
    name: 'Cashier',
    permissions: ['pos', 'sales.view', 'customers.view', 'held_bills'],
    userCount: 3,
  },
  {
    id: 'role-3',
    name: 'Inventory Clerk',
    permissions: ['inventory.*', 'purchases.view', 'catalogue.view'],
    userCount: 1,
  },
  {
    id: 'role-4',
    name: 'Accountant',
    permissions: ['finance.*', 'reports.*', 'expenses'],
    userCount: 1,
  },
];

// â”€â”€â”€ Catalogue â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const categories: Category[] = [
  { id: 'cat-dryfruits', name: 'Dry Fruits & Nuts', status: 'active' },
  { id: 'cat-chocolates', name: 'Chocolates', status: 'active' },
  { id: 'cat-sweets', name: 'Indian Sweets & Mithai', status: 'active' },
  { id: 'cat-bakery', name: 'Bakery & Confectionery', status: 'active' },
  { id: 'cat-beverages', name: 'Beverages & Drinks', status: 'active' },
  { id: 'cat-gifting', name: 'Gifting & Hampers', status: 'active' },
  { id: 'cat-spices', name: 'Spices, Honey & Preserves', status: 'active' },
];

export const brands: Brand[] = [
  { id: 'brand-nutraj', name: 'Nutraj', status: 'active' },
  { id: 'brand-fieldfresh', name: 'Field Fresh', status: 'active' },
  { id: 'brand-tiffany', name: 'Tiffany', status: 'active' },
  { id: 'brand-happilo', name: 'Happilo', status: 'active' },
  { id: 'brand-cadbury', name: 'Cadbury', status: 'active' },
  { id: 'brand-ferrero', name: 'Ferrero', status: 'active' },
  { id: 'brand-lindt', name: 'Lindt', status: 'active' },
  { id: 'brand-amul', name: 'Amul', status: 'active' },
  { id: 'brand-britannia', name: 'Britannia', status: 'active' },
  { id: 'brand-mithaas', name: 'Mithaas', status: 'active' },
  { id: 'brand-funky', name: 'Funky Monkeys', status: 'active' },
  { id: 'brand-kapiva', name: 'Kapiva', status: 'active' },
];

interface ProductSeed {
  name: string;
  categoryId: string;
  brandId?: string;
  purchase: number;
  selling: number;
  mrp: number;
  gst: number;
  unit: string;
  pack: 'packaged' | 'loose';
  minStock: number;
}

const productSeeds: ProductSeed[] = [
  // Dry fruits — loose (sold by kg)
  {
    name: 'Almonds California (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 920,
    selling: 1150,
    mrp: 1200,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 10,
  },
  {
    name: 'Cashews W320 (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 780,
    selling: 950,
    mrp: 990,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 10,
  },
  {
    name: 'Pistachios Iran (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 1350,
    selling: 1650,
    mrp: 1700,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 6,
  },
  {
    name: 'Raisins Kishmish (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 140,
    selling: 175,
    mrp: 185,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 15,
  },
  {
    name: 'Dates Medjool (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 300,
    selling: 390,
    mrp: 410,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 8,
  },
  {
    name: 'Walnuts Kernels (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 820,
    selling: 1020,
    mrp: 1080,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 8,
  },
  {
    name: 'Apricots Whole (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 400,
    selling: 500,
    mrp: 530,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 8,
  },
  {
    name: 'Figs Anjeer (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 360,
    selling: 450,
    mrp: 480,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 10,
  },
  {
    name: 'Prunes Jumbo (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 280,
    selling: 360,
    mrp: 390,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 10,
  },
  {
    name: 'Cranberries Dry (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 330,
    selling: 420,
    mrp: 450,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 8,
  },
  {
    name: 'Fox Nuts Makhana (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 240,
    selling: 310,
    mrp: 340,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 10,
  },
  {
    name: 'Mixed Dry Fruits (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 450,
    selling: 580,
    mrp: 620,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 8,
  },
  {
    name: 'Cashew Pieces (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 720,
    selling: 880,
    mrp: 920,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 10,
  },
  {
    name: 'Almond Slivers (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 980,
    selling: 1200,
    mrp: 1250,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 6,
  },
  {
    name: 'Pistachio Kernels (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 1450,
    selling: 1750,
    mrp: 1800,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 5,
  },
  {
    name: 'Dates Seedless (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 260,
    selling: 340,
    mrp: 360,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 12,
  },
  {
    name: 'Watermelon Seeds (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 180,
    selling: 240,
    mrp: 260,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 8,
  },
  {
    name: 'Chia Seeds (per kg)',
    categoryId: 'cat-dryfruits',
    purchase: 320,
    selling: 420,
    mrp: 450,
    gst: 5,
    unit: 'kg',
    pack: 'loose',
    minStock: 8,
  },
  // Dry fruits — packaged
  {
    name: 'Nutraj Dry Fruit Mix 500g',
    categoryId: 'cat-dryfruits',
    brandId: 'brand-nutraj',
    purchase: 520,
    selling: 680,
    mrp: 720,
    gst: 5,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Field Fresh Cashew Bowl 200g',
    categoryId: 'cat-dryfruits',
    brandId: 'brand-fieldfresh',
    purchase: 300,
    selling: 400,
    mrp: 430,
    gst: 5,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Tiffany Anjeer Roll 250g',
    categoryId: 'cat-dryfruits',
    brandId: 'brand-tiffany',
    purchase: 180,
    selling: 240,
    mrp: 260,
    gst: 5,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Happilo Trail Mix 300g',
    categoryId: 'cat-dryfruits',
    brandId: 'brand-happilo',
    purchase: 220,
    selling: 290,
    mrp: 310,
    gst: 5,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Roasted Almonds Salted 200g',
    categoryId: 'cat-dryfruits',
    purchase: 260,
    selling: 340,
    mrp: 370,
    gst: 5,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Honey Roasted Cashews 250g',
    categoryId: 'cat-dryfruits',
    purchase: 420,
    selling: 550,
    mrp: 590,
    gst: 5,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 10,
  },
  {
    name: 'Dry Fruit Ladoo Box 6pc',
    categoryId: 'cat-dryfruits',
    purchase: 150,
    selling: 210,
    mrp: 230,
    gst: 5,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 20,
  },
  // Chocolates
  {
    name: 'Cadbury Dairy Milk 14g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-cadbury',
    purchase: 16,
    selling: 22,
    mrp: 22,
    gst: 18,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 40,
  },
  {
    name: 'Cadbury Bournville Dark 40g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-cadbury',
    purchase: 55,
    selling: 75,
    mrp: 82,
    gst: 18,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 30,
  },
  {
    name: 'Cadbury Gems Assorted 200g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-cadbury',
    purchase: 240,
    selling: 320,
    mrp: 350,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Ferrero Rocher 3pc 37.5g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-ferrero',
    purchase: 210,
    selling: 280,
    mrp: 300,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 20,
  },
  {
    name: 'Ferrero Rocher Gold 150g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-ferrero',
    purchase: 950,
    selling: 1250,
    mrp: 1350,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 8,
  },
  {
    name: 'Lindt Lindor Milk 100g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-lindt',
    purchase: 190,
    selling: 250,
    mrp: 270,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Lindt Excellence 70% 100g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-lindt',
    purchase: 240,
    selling: 320,
    mrp: 350,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 12,
  },
  {
    name: 'Mars Snickers 50g',
    categoryId: 'cat-chocolates',
    purchase: 30,
    selling: 42,
    mrp: 45,
    gst: 18,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 30,
  },
  {
    name: 'Amul Dark Chocolate 100g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-amul',
    purchase: 180,
    selling: 240,
    mrp: 260,
    gst: 18,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 20,
  },
  {
    name: 'Amul Milk Chocolate 60g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-amul',
    purchase: 80,
    selling: 110,
    mrp: 120,
    gst: 18,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 25,
  },
  {
    name: 'Funky Monkeys Choco Coins 200g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-funky',
    purchase: 150,
    selling: 200,
    mrp: 220,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Silk Dark Chocolate 85% 100g',
    categoryId: 'cat-chocolates',
    brandId: 'brand-kapiva',
    purchase: 200,
    selling: 270,
    mrp: 290,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 10,
  },
  // Indian sweets & mithai
  {
    name: 'Mithaas Gulab Jamun Mix 500g',
    categoryId: 'cat-sweets',
    brandId: 'brand-mithaas',
    purchase: 110,
    selling: 150,
    mrp: 165,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 12,
  },
  {
    name: 'Mithaas Motichoor Ladoo 400g',
    categoryId: 'cat-sweets',
    brandId: 'brand-mithaas',
    purchase: 130,
    selling: 175,
    mrp: 190,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 12,
  },
  {
    name: 'Kaju Katli Fresh 250g',
    categoryId: 'cat-sweets',
    purchase: 160,
    selling: 220,
    mrp: 240,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 10,
  },
  {
    name: 'Besan Ladoo 500g',
    categoryId: 'cat-sweets',
    purchase: 90,
    selling: 125,
    mrp: 140,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Soan Papdi 400g',
    categoryId: 'cat-sweets',
    purchase: 85,
    selling: 115,
    mrp: 125,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Milk Peda 500g',
    categoryId: 'cat-sweets',
    purchase: 95,
    selling: 130,
    mrp: 145,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 12,
  },
  {
    name: 'Mysore Pak 400g',
    categoryId: 'cat-sweets',
    purchase: 100,
    selling: 140,
    mrp: 155,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 12,
  },
  {
    name: 'Barfi Assorted 500g',
    categoryId: 'cat-sweets',
    purchase: 110,
    selling: 150,
    mrp: 165,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 10,
  },
  {
    name: 'Dry Fruit Barfi 250g',
    categoryId: 'cat-sweets',
    purchase: 140,
    selling: 190,
    mrp: 210,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 10,
  },
  {
    name: 'Milk Cake 500g',
    categoryId: 'cat-sweets',
    purchase: 105,
    selling: 145,
    mrp: 160,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 12,
  },
  // Bakery & confectionery
  {
    name: 'Britannia Good Day Cashew 200g',
    categoryId: 'cat-bakery',
    brandId: 'brand-britannia',
    purchase: 45,
    selling: 62,
    mrp: 68,
    gst: 18,
    unit: 'pack',
    pack: 'packaged',
    minStock: 20,
  },
  {
    name: 'Britannia Bourbon Biscuits 300g',
    categoryId: 'cat-bakery',
    brandId: 'brand-britannia',
    purchase: 60,
    selling: 82,
    mrp: 90,
    gst: 18,
    unit: 'pack',
    pack: 'packaged',
    minStock: 18,
  },
  {
    name: 'Glucose Biscuits 400g',
    categoryId: 'cat-bakery',
    purchase: 55,
    selling: 75,
    mrp: 82,
    gst: 18,
    unit: 'pack',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Assorted Cupcakes 4pc',
    categoryId: 'cat-bakery',
    purchase: 180,
    selling: 240,
    mrp: 260,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 8,
  },
  {
    name: 'Chocolate Muffins 2pc',
    categoryId: 'cat-bakery',
    purchase: 90,
    selling: 120,
    mrp: 135,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 12,
  },
  // Beverages & drinks
  {
    name: 'Amul Kool Chocolate Shake 200ml',
    categoryId: 'cat-beverages',
    brandId: 'brand-amul',
    purchase: 22,
    selling: 30,
    mrp: 33,
    gst: 12,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 24,
  },
  {
    name: 'Badam Milk Powder 500g',
    categoryId: 'cat-beverages',
    purchase: 260,
    selling: 340,
    mrp: 370,
    gst: 12,
    unit: 'box',
    pack: 'packaged',
    minStock: 10,
  },
  {
    name: 'Hot Chocolate Mix 200g',
    categoryId: 'cat-beverages',
    purchase: 140,
    selling: 190,
    mrp: 210,
    gst: 12,
    unit: 'box',
    pack: 'packaged',
    minStock: 12,
  },
  {
    name: 'Rose Sharbat Concentrate 1L',
    categoryId: 'cat-beverages',
    purchase: 110,
    selling: 150,
    mrp: 165,
    gst: 12,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 10,
  },
  {
    name: 'Kokum Sherbet 750ml',
    categoryId: 'cat-beverages',
    purchase: 90,
    selling: 125,
    mrp: 140,
    gst: 12,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 12,
  },
  {
    name: 'Badam Flavoured Milk 200ml',
    categoryId: 'cat-beverages',
    purchase: 25,
    selling: 34,
    mrp: 38,
    gst: 12,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 20,
  },
  // Gifting & hampers
  {
    name: 'Gift Hamper Assorted (per box)',
    categoryId: 'cat-gifting',
    purchase: 800,
    selling: 1050,
    mrp: 1150,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 5,
  },
  {
    name: 'Chocolate Bouquet 9pc',
    categoryId: 'cat-gifting',
    purchase: 550,
    selling: 720,
    mrp: 780,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 6,
  },
  {
    name: 'Dry Fruit Hamper 1kg',
    categoryId: 'cat-gifting',
    purchase: 950,
    selling: 1250,
    mrp: 1350,
    gst: 5,
    unit: 'box',
    pack: 'packaged',
    minStock: 5,
  },
  {
    name: 'Diwali Gift Box 500g',
    categoryId: 'cat-gifting',
    purchase: 420,
    selling: 560,
    mrp: 610,
    gst: 18,
    unit: 'box',
    pack: 'packaged',
    minStock: 8,
  },
  {
    name: 'Gift Wrap & Ribbon (per pack)',
    categoryId: 'cat-gifting',
    purchase: 45,
    selling: 65,
    mrp: 72,
    gst: 18,
    unit: 'pack',
    pack: 'packaged',
    minStock: 15,
  },
  {
    name: 'Chocolate Cake (per kg)',
    categoryId: 'cat-gifting',
    purchase: 350,
    selling: 450,
    mrp: 500,
    gst: 18,
    unit: 'kg',
    pack: 'loose',
    minStock: 5,
  },
  // Spices, honey & preserves
  {
    name: 'Cardamom Elaichi (per 100g)',
    categoryId: 'cat-spices',
    purchase: 900,
    selling: 1150,
    mrp: 1250,
    gst: 5,
    unit: 'pack',
    pack: 'packaged',
    minStock: 8,
  },
  {
    name: 'Saffron Kesar 1g',
    categoryId: 'cat-spices',
    purchase: 380,
    selling: 520,
    mrp: 580,
    gst: 5,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 6,
  },
  {
    name: 'Dry Ginger Powder 100g',
    categoryId: 'cat-spices',
    purchase: 140,
    selling: 190,
    mrp: 210,
    gst: 5,
    unit: 'pack',
    pack: 'packaged',
    minStock: 10,
  },
  {
    name: 'Cinnamon Sticks 50g',
    categoryId: 'cat-spices',
    purchase: 160,
    selling: 220,
    mrp: 240,
    gst: 5,
    unit: 'pack',
    pack: 'packaged',
    minStock: 10,
  },
  {
    name: 'Clove Powder 100g',
    categoryId: 'cat-spices',
    purchase: 180,
    selling: 250,
    mrp: 275,
    gst: 5,
    unit: 'pack',
    pack: 'packaged',
    minStock: 10,
  },
  {
    name: 'Nutmeg Jaiphal 50g',
    categoryId: 'cat-spices',
    purchase: 200,
    selling: 280,
    mrp: 310,
    gst: 5,
    unit: 'pack',
    pack: 'packaged',
    minStock: 8,
  },
  {
    name: 'Raw Honey 500g',
    categoryId: 'cat-spices',
    purchase: 220,
    selling: 300,
    mrp: 330,
    gst: 5,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 12,
  },
  {
    name: 'Rose Petal Preserve 250g',
    categoryId: 'cat-spices',
    purchase: 150,
    selling: 210,
    mrp: 230,
    gst: 12,
    unit: 'pcs',
    pack: 'packaged',
    minStock: 8,
  },
];

export const products: Product[] = productSeeds.map((s, i) => {
  const id = `prod-${String(i + 1).padStart(3, '0')}`;
  const stock =
    s.pack === 'loose'
      ? intBetween(Math.max(s.minStock, 5), 80)
      : intBetween(Math.max(s.minStock, 2), 120);
  return {
    id,
    name: s.name,
    sku: `SKU-${String(1000 + i)}`,
    barcode: `890${String(1000000000 + i * 7919).slice(0, 9)}`,
    categoryId: s.categoryId,
    brandId: s.brandId,
    purchasePrice: s.purchase,
    sellingPrice: s.selling,
    mrp: s.mrp,
    gstRate: s.gst,
    unit: s.unit,
    packType: s.pack,
    stock,
    minStock: s.minStock,
    status: stock <= 0 ? 'out_of_stock' : 'active',
    hsnCode: `100${i % 90}`,
  };
});
// Fix status properly: derive from stock levels
products.forEach((p, i) => {
  const seed = productSeeds[i];
  p.status = p.stock <= 0 ? 'out_of_stock' : p.stock <= seed.minStock * 1.5 ? 'active' : 'active';
});
// Force a few out-of-stock and low-stock items for demo richness
const forceByName = (name: string, stock: number) => {
  const p = products.find((x) => x.name === name);
  if (p) {
    p.stock = stock;
    p.status = stock <= 0 ? 'out_of_stock' : 'active';
  }
};
forceByName('Cashews W320 (per kg)', 0);
forceByName('Ferrero Rocher 3pc 37.5g', 4);
forceByName('Gift Hamper Assorted (per box)', 0);

// â”€â”€â”€ Parties â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const firstNames = [
  'Rajesh',
  'Sunita',
  'Mahesh',
  'Kavita',
  'Suresh',
  'Anita',
  'Dinesh',
  'Rekha',
  'Amit',
  'Pooja',
  'Nilesh',
  'Kiran',
  'Jignesh',
  'Hema',
  'Prakash',
  'Divya',
  'Rakesh',
  'Neha',
  'Sanjay',
  'Mitali',
  'Ashok',
  'Lata',
  'Vinod',
  'Shobha',
  'Manoj',
  'Geeta',
  'Sandeep',
  'Renu',
  'Paresh',
  'Surekha',
];
const lastNames = [
  'Patel',
  'Shah',
  'Desai',
  'Mehta',
  'Joshi',
  'Trivedi',
  'Panchal',
  'Rao',
  'Kapadia',
  'Baxi',
  'Chauhan',
  'Vyas',
  'Sinha',
  'Gupta',
  'Agarwal',
];

export const customers: Customer[] = Array.from({ length: 36 }, (_, i) => {
  const name = `${firstNames[i % firstNames.length]} ${lastNames[(i * 7 + 3) % lastNames.length]}`;
  const purchases = between(800, 45000);
  const hasKhata = rand() > 0.62;
  return {
    id: `cust-${i + 1}`,
    name,
    phone: `98${String(intBetween(10000000, 99999999))}`,
    email: rand() > 0.5 ? `${name.toLowerCase().replace(/\s+/g, '.')}@example.in` : undefined,
    customerCode: `C-${1001 + i}`,
    qrIdentifier: `QR-${String(10000 + i * 37)}`,
    totalPurchases: Math.round(purchases * 100) / 100,
    outstandingBalance: hasKhata ? Math.round(between(200, 8500) * 100) / 100 : 0,
    lastPurchaseAt: `${daysAgoISO(intBetween(0, 25))}T${String(intBetween(10, 20)).padStart(2, '0')}:${String(intBetween(10, 59)).padStart(2, '0')}:00`,
    status: rand() > 0.12 ? 'active' : 'inactive',
    address: `${intBetween(1, 200)}, ${pick(['FC Road', 'Alkapuri', 'Sayajigunj', 'Futura', 'Tandalja', 'Manjalpur'])}, Vadodara`,
  };
});

export const suppliers: Supplier[] = [
  {
    id: 'sup-1',
    name: 'Kandhar Dry Fruits Distributors',
    phone: '98765 43210',
    email: 'sales@kandhar.in',
    supplierCode: 'S-501',
    totalPurchases: 185000,
    outstandingBalance: 12400,
    lastPurchaseAt: daysAgoISO(2) + 'T10:00:00',
    status: 'active',
    address: 'Ring Road, Rajkot',
    gstin: '24AAACG5678G1Z2',
  },
  {
    id: 'sup-2',
    name: 'National Confectionery Supply Co.',
    phone: '98240 11223',
    email: 'orders@ncs.in',
    supplierCode: 'S-502',
    totalPurchases: 240000,
    outstandingBalance: 0,
    lastPurchaseAt: daysAgoISO(6) + 'T09:30:00',
    status: 'active',
    address: 'Delhi Road, Ahmedabad',
    gstin: '07AABCN9012H1Z3',
  },
  {
    id: 'sup-3',
    name: 'Dry Fruit Emporium LLP',
    phone: '99040 55667',
    email: 'farm@dfe.in',
    supplierCode: 'S-503',
    totalPurchases: 96000,
    outstandingBalance: 7800,
    lastPurchaseAt: daysAgoISO(1) + 'T06:00:00',
    status: 'active',
    address: 'Vaghalia, Vadodara',
  },
  {
    id: 'sup-4',
    name: 'Chocolate House Distributors',
    phone: '97260 88990',
    email: 'b2b@chocohouse.in',
    supplierCode: 'S-504',
    totalPurchases: 54000,
    outstandingBalance: 0,
    lastPurchaseAt: daysAgoISO(12) + 'T14:00:00',
    status: 'active',
    address: 'Makarpura, Vadodara',
    gstin: '24AAACE3456J1Z1',
  },
  {
    id: 'sup-5',
    name: 'Amul Dairy Supplies',
    phone: '98980 33445',
    email: 'supply@amuldairy.in',
    supplierCode: 'S-505',
    totalPurchases: 132000,
    outstandingBalance: 21600,
    lastPurchaseAt: daysAgoISO(3) + 'T05:30:00',
    status: 'active',
    address: 'Savli, Vadodara',
  },
  {
    id: 'sup-6',
    name: 'Mithai & Sweets Suppliers',
    phone: '97250 77889',
    email: 'mithai@dist.in',
    supplierCode: 'S-506',
    totalPurchases: 78000,
    outstandingBalance: 0,
    lastPurchaseAt: daysAgoISO(9) + 'T11:00:00',
    status: 'active',
    address: 'New VIP Road, Vadodara',
  },
  {
    id: 'sup-7',
    name: 'Packaging & Gifting Supplies',
    phone: '97140 22110',
    email: 'trade@pgs.in',
    supplierCode: 'S-507',
    totalPurchases: 61000,
    outstandingBalance: 4200,
    lastPurchaseAt: daysAgoISO(15) + 'T13:00:00',
    status: 'inactive',
    address: 'Bharuch, Gujarat',
  },
  {
    id: 'sup-8',
    name: 'Nut & Kernel Traders',
    phone: '96530 44556',
    email: 'b2b@nuts.in',
    supplierCode: 'S-508',
    totalPurchases: 88000,
    outstandingBalance: 0,
    lastPurchaseAt: daysAgoISO(5) + 'T16:00:00',
    status: 'active',
    address: 'Anand, Gujarat',
  },
];

// â”€â”€â”€ Sales invoices (last ~35 days) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const invoices: Invoice[] = [];
const paymentMethods: Invoice['payments'][number]['method'][] = [
  'cash',
  'upi',
  'card',
  'credit',
  'split',
];

let invSeq = 2400;
for (let d = 0; d < 35; d++) {
  const date = daysAgoISO(d);
  const count = d === 0 ? 14 : intBetween(4, 11); // busier today for demo
  for (let i = 0; i < count; i++) {
    const lines: InvoiceLine[] = [];
    const lineCount = intBetween(1, 5);
    const used = new Set<number>();
    for (let l = 0; l < lineCount; l++) {
      let idx = intBetween(0, products.length - 1);
      while (used.has(idx)) idx = intBetween(0, products.length - 1);
      used.add(idx);
      const p = products[idx];
      if (p.stock <= 0 && rand() > 0.2) continue;
      const quantity = p.packType === 'loose' ? between(0.25, 3) : intBetween(1, 4);
      const unitPrice = p.sellingPrice;
      const discount = rand() > 0.85 ? Math.round(unitPrice * quantity * 0.05 * 100) / 100 : 0;
      const taxable = unitPrice * quantity - discount;
      const tax = (taxable * p.gstRate) / 100;
      lines.push({
        id: uid('line'),
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        quantity: Math.round(quantity * 1000) / 1000,
        unit: p.unit,
        unitPrice,
        discount,
        gstRate: p.gstRate,
        total: Math.round((taxable + tax) * 100) / 100,
      });
    }
    if (lines.length === 0) continue;
    const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity - l.discount, 0);
    const taxTotal = lines.reduce(
      (s, l) => s + ((l.unitPrice * l.quantity - l.discount) * l.gstRate) / 100,
      0,
    );
    const grandTotal = Math.round((subtotal + taxTotal) * 100) / 100;
    const hour = intBetween(9, 21);
    const method = pick(paymentMethods);
    const payments =
      method === 'split'
        ? [
            { method: 'cash' as const, amount: Math.round((grandTotal / 2) * 100) / 100 },
            {
              method: 'upi' as const,
              amount:
                Math.round((grandTotal - Math.round((grandTotal / 2) * 100) / 100) * 100) / 100,
            },
          ]
        : [{ method, amount: grandTotal }];
    const cust = rand() > 0.3 ? pick(customers) : undefined;
    invoices.push({
      id: uid('inv'),
      invoiceNumber: `INV-${invSeq--}`,
      type: 'sale',
      status: 'completed',
      customerId: cust?.id,
      customerName: cust?.name,
      lines,
      subtotal: Math.round(subtotal * 100) / 100,
      discountTotal: lines.reduce((s, l) => s + l.discount, 0),
      taxTotal: Math.round(taxTotal * 100) / 100,
      grandTotal,
      payments,
      cashierName: pick(users.slice(1, 4)).name,
      terminalId: pick(terminals.slice(0, 2)).id,
      createdAt: `${date}T${String(hour).padStart(2, '0')}:${String(intBetween(0, 59)).padStart(2, '0')}:00`,
    });
  }
}
invoices.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

// A few held bills and a couple of returns for demo
export const heldBillsSeed: Invoice[] = invoices.slice(-3).map((inv, i) => ({
  ...inv,
  id: uid('held'),
  invoiceNumber: '',
  status: 'held' as const,
  heldAt: new Date(Date.now() - i * 3600_000).toISOString(),
}));

export const saleReturns: Invoice[] = [
  {
    id: uid('ret'),
    invoiceNumber: 'RET-1001',
    type: 'sale_return',
    status: 'completed',
    customerName: customers[2].name,
    lines: [
      {
        id: uid('line'),
        productName: 'Lindt Lindor Milk 100g',
        quantity: 1,
        unit: 'box',
        unitPrice: 250,
        discount: 0,
        gstRate: 18,
        total: 295,
      },
    ],
    subtotal: 250,
    discountTotal: 0,
    taxTotal: 45,
    grandTotal: 295,
    payments: [{ method: 'cash', amount: 295 }],
    createdAt: `${daysAgoISO(4)}T12:30:00`,
  },
  {
    id: uid('ret'),
    invoiceNumber: 'RET-1002',
    type: 'sale_return',
    status: 'completed',
    lines: [
      {
        id: uid('line'),
        productName: 'Cashews W320 (per kg)',
        quantity: 0.5,
        unit: 'kg',
        unitPrice: 950,
        discount: 0,
        gstRate: 5,
        total: 498.75,
      },
    ],
    subtotal: 475,
    discountTotal: 0,
    taxTotal: 23.75,
    grandTotal: 498.75,
    payments: [{ method: 'upi', amount: 498.75 }],
    createdAt: `${daysAgoISO(9)}T18:15:00`,
  },
];

// â”€â”€â”€ Purchases â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const purchaseOrders: PurchaseOrder[] = Array.from({ length: 14 }, (_, i) => {
  const sup = suppliers[i % suppliers.length];
  const lineCount = intBetween(2, 6);
  const used = new Set<number>();
  const lines: InvoiceLine[] = [];
  for (let l = 0; l < lineCount; l++) {
    let idx = intBetween(0, products.length - 1);
    while (used.has(idx)) idx = intBetween(0, products.length - 1);
    used.add(idx);
    const p = products[idx];
    const qty = intBetween(10, 60);
    const tax = (p.purchasePrice * qty * p.gstRate) / 100;
    lines.push({
      id: uid('line'),
      productId: p.id,
      productName: p.name,
      quantity: qty,
      unit: p.unit,
      unitPrice: p.purchasePrice,
      discount: 0,
      gstRate: p.gstRate,
      total: Math.round((p.purchasePrice * qty + tax) * 100) / 100,
    });
  }
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const taxTotal = lines.reduce((s, l) => s + (l.unitPrice * l.quantity * l.gstRate) / 100, 0);
  return {
    id: uid('po'),
    poNumber: `PO-${700 + i}`,
    supplierId: sup.id,
    supplierName: sup.name,
    status: (['received', 'received', 'partial', 'sent', 'draft'] as const)[i % 5],
    expectedAt: `${daysAgoISO(intBetween(-3, 10))}`,
    lines,
    subtotal: Math.round(subtotal * 100) / 100,
    taxTotal: Math.round(taxTotal * 100) / 100,
    grandTotal: Math.round((subtotal + taxTotal) * 100) / 100,
    createdAt: `${daysAgoISO(intBetween(1, 30))}T10:00:00`,
  };
});

export const purchaseInvoices: Invoice[] = purchaseOrders.slice(0, 8).map((po, i) => ({
  id: uid('pinv'),
  invoiceNumber: `PINV-${3100 + i}`,
  type: 'purchase' as const,
  status: 'completed' as const,
  supplierId: po.supplierId,
  lines: po.lines,
  subtotal: po.subtotal,
  discountTotal: 0,
  taxTotal: po.taxTotal,
  grandTotal: po.grandTotal,
  payments: [{ method: 'credit' as const, amount: po.grandTotal }],
  createdAt: po.createdAt,
}));

export const purchaseReturns: Invoice[] = [
  {
    id: uid('pret'),
    invoiceNumber: 'PRET-0501',
    type: 'purchase_return',
    status: 'completed',
    supplierId: 'sup-5',
    lines: [
      {
        id: uid('line'),
        productName: 'Raisins Kishmish (per kg)',
        quantity: 5,
        unit: 'kg',
        unitPrice: 140,
        discount: 0,
        gstRate: 5,
        total: 735,
      },
    ],
    subtotal: 700,
    discountTotal: 0,
    taxTotal: 35,
    grandTotal: 735,
    payments: [{ method: 'credit', amount: 735 }],
    createdAt: `${daysAgoISO(7)}T15:00:00`,
  },
];

// â”€â”€â”€ Inventory â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const stockMovements: StockMovement[] = [];
invoices.slice(0, 200).forEach((inv) => {
  inv.lines.forEach((l) => {
    const p = products.find((x) => x.id === l.productId);
    if (!p) return;
    stockMovements.push({
      id: uid('sm'),
      productId: p.id,
      productName: p.name,
      type: inv.type === 'sale_return' ? 'sale_return' : 'sale',
      quantity: -l.quantity,
      referenceId: inv.invoiceNumber,
      createdAt: inv.createdAt,
      storeId: 'store-1',
    });
  });
});
purchaseOrders.forEach((po) => {
  if (po.status !== 'received') return;
  po.lines.forEach((l) => {
    const p = products.find((x) => x.id === l.productId);
    if (!p) return;
    stockMovements.push({
      id: uid('sm'),
      productId: p.id,
      productName: p.name,
      type: 'purchase',
      quantity: l.quantity,
      referenceId: po.poNumber,
      createdAt: po.createdAt,
      storeId: 'store-1',
    });
  });
});
for (let i = 0; i < 25; i++) {
  const p = pick(products);
  stockMovements.push({
    id: uid('sm'),
    productId: p.id,
    productName: p.name,
    type: 'adjustment',
    quantity: intBetween(-15, 15),
    reason: pick([
      'Expiry write-off',
      'Stock take correction',
      'Damaged goods',
      'Found stock',
      'Repackaging',
    ]),
    createdAt: `${daysAgoISO(intBetween(1, 30))}T${String(intBetween(9, 19)).padStart(2, '0')}:00:00`,
    storeId: 'store-1',
  });
}
stockMovements.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const stockTransfers: StockTransfer[] = Array.from({ length: 6 }, (_, i) => {
  const p = products[intBetween(0, products.length - 1)];
  return {
    id: uid('trf'),
    transferNumber: `TRF-${880 + i}`,
    productId: p.id,
    productName: p.name,
    fromStoreId: i % 2 ? 'store-2' : 'store-1',
    toStoreId: i % 2 ? 'store-1' : 'store-2',
    quantity: intBetween(5, 40),
    status: (['in_transit', 'received', 'pending', 'received', 'received', 'cancelled'] as const)[
      i
    ],
    createdAt: `${daysAgoISO(intBetween(0, 20))}T10:00:00`,
    receivedAt: i % 3 === 0 ? `${daysAgoISO(intBetween(0, 5))}T16:00:00` : undefined,
  };
});

// â”€â”€â”€ Khata â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const khataEntries: KhataEntry[] = [];
customers
  .filter((c) => c.outstandingBalance > 0)
  .forEach((c) => {
    const entries = intBetween(2, 6);
    let balance = c.outstandingBalance;
    for (let i = 0; i < entries; i++) {
      const isPayment = rand() > 0.55;
      const amount = Math.round(between(200, isPayment ? balance : 3000) * 100) / 100;
      khataEntries.push({
        id: uid('kh'),
        customerId: c.id,
        type: isPayment ? 'payment' : 'credit',
        amount,
        description: isPayment
          ? 'Payment received at counter'
          : pick(['Credit sale', 'Udhaar purchase', 'Balance carried forward']),
        createdAt: `${daysAgoISO(intBetween(0, 30))}T${String(intBetween(10, 20)).padStart(2, '0')}:30:00`,
        createdBy: pick(users).name,
      });
      balance += isPayment ? -amount : amount;
    }
  });
khataEntries.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

// â”€â”€â”€ Finance â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const expenses: Expense[] = Array.from({ length: 40 }, (_, i) => ({
  id: uid('exp'),
  expenseNumber: `EXP-${5100 + i}`,
  category: pick([
    'Rent',
    'Utilities',
    'Salaries',
    'Transport',
    'Marketing',
    'Maintenance',
    'Miscellaneous',
  ]),
  description: pick([
    'Monthly shop rent',
    'Electricity bill',
    'Staff salary',
    'Delivery auto',
    'Local ad spend',
    'AC servicing',
    'Cleaning supplies',
    'Bank charges',
  ]),
  amount: Math.round(between(150, 25000) * 100) / 100,
  paymentMethod: pick(['cash', 'cash', 'upi', 'card'] as const),
  createdBy: pick(users).name,
  createdAt: `${daysAgoISO(intBetween(0, 35))}T${String(intBetween(9, 20)).padStart(2, '0')}:00:00`,
  storeId: 'store-1',
}));
expenses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const cashMovements: CashMovement[] = [];
for (let d = 0; d < 14; d++) {
  const date = daysAgoISO(d);
  cashMovements.push({
    id: uid('cm'),
    type: 'opening',
    amount: 5000,
    description: 'Opening cash float',
    createdAt: `${date}T08:55:00`,
  });
  invoices
    .filter(
      (inv) => inv.createdAt.startsWith(date) && inv.payments.some((p) => p.method === 'cash'),
    )
    .forEach((inv) => {
      const cashAmt = inv.payments
        .filter((p) => p.method === 'cash')
        .reduce((s, p) => s + p.amount, 0);
      if (cashAmt > 0)
        cashMovements.push({
          id: uid('cm'),
          type: 'sale',
          amount: cashAmt,
          description: `Sale ${inv.invoiceNumber}`,
          createdAt: inv.createdAt,
        });
    });
  expenses
    .filter((e) => e.createdAt.startsWith(date) && e.paymentMethod === 'cash')
    .forEach((e) =>
      cashMovements.push({
        id: uid('cm'),
        type: 'expense',
        amount: -e.amount,
        description: e.expenseNumber,
        createdAt: e.createdAt,
      }),
    );
}
cashMovements.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const dayClosings: DayClosing[] = Array.from({ length: 10 }, (_, i) => {
  const date = daysAgoISO(i + 1);
  const daySales = invoices
    .filter((inv) => inv.createdAt.startsWith(date) && inv.status === 'completed')
    .reduce((s, inv) => s + inv.grandTotal, 0);
  const dayExp = expenses
    .filter((e) => e.createdAt.startsWith(date))
    .reduce((s, e) => s + e.amount, 0);
  const expected = 5000 + daySales * 0.45 - dayExp * 0.3;
  const actual = Math.round(expected + between(-300, 300));
  return {
    id: uid('dc'),
    storeId: 'store-1',
    date,
    openingCash: 5000,
    expectedCash: Math.round(expected * 100) / 100,
    actualCash: actual,
    difference: Math.round((actual - expected) * 100) / 100,
    totalSales: Math.round(daySales * 100) / 100,
    totalExpenses: Math.round(dayExp * 100) / 100,
    status: 'closed' as const,
    closedBy: pick(users.slice(0, 2)).name,
    closedAt: `${date}T21:30:00`,
  };
});

// â”€â”€â”€ Notifications â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const notifications: Notification[] = [
  {
    id: uid('nt'),
    title: 'Low stock alert',
    body: '5 products are below minimum stock levels',
    type: 'warning',
    read: false,
    createdAt: new Date(Date.now() - 3600_000).toISOString(),
  },
  {
    id: uid('nt'),
    title: 'Purchase order received',
    body: 'PO-712 partially received from Kandhar Dry Fruits',
    type: 'success',
    read: false,
    createdAt: new Date(Date.now() - 7200_000).toISOString(),
  },
  {
    id: uid('nt'),
    title: 'Day closing pending',
    body: "Yesterday's day closing has not been completed",
    type: 'info',
    read: false,
    createdAt: new Date(Date.now() - 10800_000).toISOString(),
  },
  {
    id: uid('nt'),
    title: 'Terminal offline',
    body: 'Express Counter (T03) is offline',
    type: 'error',
    read: true,
    createdAt: daysAgoISO(1) + 'T08:00:00',
  },
  {
    id: uid('nt'),
    title: 'Backup completed',
    body: 'Scheduled local backup finished successfully',
    type: 'success',
    read: true,
    createdAt: daysAgoISO(1) + 'T02:00:00',
  },
];

export const currentDateISO = () => toISODate(new Date());
