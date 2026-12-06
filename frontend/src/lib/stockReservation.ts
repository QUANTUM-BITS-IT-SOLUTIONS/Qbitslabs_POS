// Stock reservation system to prevent overselling

export interface StockReservation {
  id: string;
  productId: string;
  quantity: number;
  reservedBy: string;
  reservedAt: number;
  expiresAt: number;
  status: 'active' | 'committed' | 'released' | 'expired';
}

export interface StockLevel {
  productId: string;
  totalStock: number;
  reservedStock: number;
  availableStock: number;
  lastUpdated: number;
}

export interface ReservationConfig {
  defaultTTL: number; // Time to live in milliseconds
  maxReservations: number;
}

class StockReservationManager {
  private reservations: Map<string, StockReservation> = new Map();
  private stockLevels: Map<string, StockLevel> = new Map();
  private config: ReservationConfig;

  constructor(config: Partial<ReservationConfig> = {}) {
    this.config = {
      defaultTTL: 15 * 60 * 1000, // 15 minutes
      maxReservations: 1000,
      ...config,
    };
  }

  // Reserve stock for a product
  async reserveStock(
    productId: string,
    quantity: number,
    reservedBy: string,
    ttl?: number
  ): Promise<StockReservation> {
    // Check if enough stock is available
    const stockLevel = this.getStockLevel(productId);
    if (stockLevel.availableStock < quantity) {
      throw new Error(`Insufficient stock. Available: ${stockLevel.availableStock}, Requested: ${quantity}`);
    }

    // Check reservation limits
    const activeReservations = this.getActiveReservations(productId);
    if (activeReservations.length >= this.config.maxReservations) {
      throw new Error('Maximum reservations reached for this product');
    }

    const reservation: StockReservation = {
      id: this.generateId(),
      productId,
      quantity,
      reservedBy,
      reservedAt: Date.now(),
      expiresAt: Date.now() + (ttl || this.config.defaultTTL),
      status: 'active',
    };

    this.reservations.set(reservation.id, reservation);
    this.updateStockLevel(productId, -quantity);

    return reservation;
  }

  // Commit reservation (convert to actual sale)
  async commitReservation(reservationId: string): Promise<void> {
    const reservation = this.reservations.get(reservationId);
    if (!reservation) {
      throw new Error('Reservation not found');
    }

    if (reservation.status !== 'active') {
      throw new Error('Reservation is not active');
    }

    reservation.status = 'committed';
    // Stock is already deducted, just mark as committed
  }

  // Release reservation (cancel sale)
  async releaseReservation(reservationId: string): Promise<void> {
    const reservation = this.reservations.get(reservationId);
    if (!reservation) {
      throw new Error('Reservation not found');
    }

    if (reservation.status !== 'active') {
      throw new Error('Reservation is not active');
    }

    reservation.status = 'released';
    this.updateStockLevel(reservation.productId, reservation.quantity);
  }

  // Expire reservation
  async expireReservation(reservationId: string): Promise<void> {
    const reservation = this.reservations.get(reservationId);
    if (!reservation) {
      throw new Error('Reservation not found');
    }

    if (reservation.status !== 'active') {
      throw new Error('Reservation is not active');
    }

    reservation.status = 'expired';
    this.updateStockLevel(reservation.productId, reservation.quantity);
  }

  // Get reservation by ID
  getReservation(reservationId: string): StockReservation | null {
    return this.reservations.get(reservationId) || null;
  }

  // Get all reservations for a product
  getReservationsByProduct(productId: string): StockReservation[] {
    return Array.from(this.reservations.values())
      .filter(r => r.productId === productId);
  }

  // Get active reservations for a product
  getActiveReservations(productId: string): StockReservation[] {
    return this.getReservationsByProduct(productId)
      .filter(r => r.status === 'active' && r.expiresAt > Date.now());
  }

  // Get all active reservations
  getAllActiveReservations(): StockReservation[] {
    return Array.from(this.reservations.values())
      .filter(r => r.status === 'active' && r.expiresAt > Date.now());
  }

  // Get stock level for a product
  getStockLevel(productId: string): StockLevel {
    let stockLevel = this.stockLevels.get(productId);
    
    if (!stockLevel) {
      // Initialize with default values
      stockLevel = {
        productId,
        totalStock: 0,
        reservedStock: 0,
        availableStock: 0,
        lastUpdated: Date.now(),
      };
      this.stockLevels.set(productId, stockLevel);
    }

    // Calculate reserved stock from active reservations
    const activeReservations = this.getActiveReservations(productId);
    const reservedStock = activeReservations.reduce((sum, r) => sum + r.quantity, 0);

    stockLevel.reservedStock = reservedStock;
    stockLevel.availableStock = stockLevel.totalStock - reservedStock;
    stockLevel.lastUpdated = Date.now();

    return stockLevel;
  }

  // Update stock level
  updateStockLevel(productId: string, quantityChange: number): void {
    const stockLevel = this.getStockLevel(productId);
    stockLevel.totalStock += quantityChange;
    stockLevel.lastUpdated = Date.now();
    this.stockLevels.set(productId, stockLevel);
  }

  // Set total stock for a product
  setTotalStock(productId: string, totalStock: number): void {
    const stockLevel = this.getStockLevel(productId);
    stockLevel.totalStock = totalStock;
    stockLevel.lastUpdated = Date.now();
    this.stockLevels.set(productId, stockLevel);
  }

  // Cleanup expired reservations
  cleanupExpiredReservations(): void {
    const now = Date.now();
    const expiredReservations = Array.from(this.reservations.values())
      .filter(r => r.status === 'active' && r.expiresAt < now);

    expiredReservations.forEach(reservation => {
      reservation.status = 'expired';
      this.updateStockLevel(reservation.productId, reservation.quantity);
    });
  }

  // Get all stock levels
  getAllStockLevels(): StockLevel[] {
    return Array.from(this.stockLevels.values());
  }

  // Clear all reservations and stock levels
  clear(): void {
    this.reservations.clear();
    this.stockLevels.clear();
  }

  // Generate unique ID
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }
}

// Singleton instance
let stockReservationManager: StockReservationManager | null = null;

export function getStockReservationManager(config?: Partial<ReservationConfig>): StockReservationManager {
  if (!stockReservationManager) {
    stockReservationManager = new StockReservationManager(config);
  }
  return stockReservationManager;
}

export function initializeStockReservationManager(config?: Partial<ReservationConfig>): StockReservationManager {
  stockReservationManager = new StockReservationManager(config);
  return stockReservationManager;
}

export function destroyStockReservationManager(): void {
  stockReservationManager = null;
}

// Convenience functions
export async function reserveStock(
  productId: string,
  quantity: number,
  reservedBy: string,
  ttl?: number
): Promise<StockReservation> {
  return getStockReservationManager().reserveStock(productId, quantity, reservedBy, ttl);
}

export async function commitReservation(reservationId: string): Promise<void> {
  return getStockReservationManager().commitReservation(reservationId);
}

export async function releaseReservation(reservationId: string): Promise<void> {
  return getStockReservationManager().releaseReservation(reservationId);
}

export async function expireReservation(reservationId: string): Promise<void> {
  return getStockReservationManager().expireReservation(reservationId);
}

export function getReservation(reservationId: string): StockReservation | null {
  return getStockReservationManager().getReservation(reservationId);
}

export function getStockLevel(productId: string): StockLevel {
  return getStockReservationManager().getStockLevel(productId);
}

export function setTotalStock(productId: string, totalStock: number): void {
  getStockReservationManager().setTotalStock(productId, totalStock);
}

export function cleanupExpiredReservations(): void {
  getStockReservationManager().cleanupExpiredReservations();
}

export function getAllStockLevels(): StockLevel[] {
  return getStockReservationManager().getAllStockLevels();
}

export function clearStockReservations(): void {
  getStockReservationManager().clear();
}
