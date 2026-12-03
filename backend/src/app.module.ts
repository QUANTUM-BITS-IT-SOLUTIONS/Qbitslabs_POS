import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { RolesModule } from './modules/roles/roles.module';
import { PermissionsModule } from './modules/permissions/permissions.module';
import { StoresModule } from './modules/stores/stores.module';
import { TerminalsModule } from './modules/terminals/terminals.module';
import { ProductsModule } from './modules/products/products.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { BrandsModule } from './modules/brands/brands.module';
import { BarcodesModule } from './modules/barcodes/barcodes.module';
import { TaxProfilesModule } from './modules/tax-profiles/tax-profiles.module';
import { UnitsModule } from './modules/units/units.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { SalesModule } from './modules/sales/sales.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ReturnsModule } from './modules/returns/returns.module';
import { PurchasesModule } from './modules/purchases/purchases.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { SupplierLedgerModule } from './modules/supplier-ledger/supplier-ledger.module';
import { CustomersModule } from './modules/customers/customers.module';
import { CustomerLedgerModule } from './modules/customer-ledger/customer-ledger.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { CashModule } from './modules/cash/cash.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { SyncModule } from './modules/sync/sync.module';
import { SettingsModule } from './modules/settings/settings.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
      }),
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    StoresModule,
    TerminalsModule,
    ProductsModule,
    CategoriesModule,
    BrandsModule,
    BarcodesModule,
    TaxProfilesModule,
    UnitsModule,
    InventoryModule,
    SalesModule,
    PaymentsModule,
    ReturnsModule,
    PurchasesModule,
    SuppliersModule,
    SupplierLedgerModule,
    CustomersModule,
    CustomerLedgerModule,
    ExpensesModule,
    CashModule,
    NotificationsModule,
    ReportsModule,
    AuditLogsModule,
    SyncModule,
    SettingsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
