// Playwright E2E tests for critical user workflows

import { test, expect } from '@playwright/test';

test.describe('Qbitslabs POS E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app
    await page.goto('/');
    
    // Wait for app to load
    await page.waitForLoadState('networkidle');
  });

  test.describe('Authentication Flow', () => {
    test('should login successfully', async ({ page }) => {
      // Navigate to login page
      await page.goto('/login');
      
      // Fill login form
      await page.fill('input[type="email"]', 'admin@example.com');
      await page.fill('input[type="password"]', 'password123');
      
      // Submit form
      await page.click('button[type="submit"]');
      
      // Wait for redirect to dashboard
      await page.waitForURL('/dashboard');
      
      // Verify user is logged in
      await expect(page.locator('text=Welcome')).toBeVisible();
    });

    test('should handle login failure', async ({ page }) => {
      await page.goto('/login');
      
      // Fill login form with wrong credentials
      await page.fill('input[type="email"]', 'admin@example.com');
      await page.fill('input[type="password"]', 'wrong-password');
      
      // Submit form
      await page.click('button[type="submit"]');
      
      // Verify error message
      await expect(page.locator('text=Invalid credentials')).toBeVisible();
    });

    test('should logout successfully', async ({ page }) => {
      // Login first
      await page.goto('/login');
      await page.fill('input[type="email"]', 'admin@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Logout
      await page.click('button:has-text("Logout")');
      
      // Verify redirect to login
      await page.waitForURL('/login');
      
      // Verify user is logged out
      await expect(page.locator('input[type="email"]')).toBeVisible();
    });
  });

  test.describe('POS Sale Flow', () => {
    test('should complete a sale', async ({ page }) => {
      // Login
      await page.goto('/login');
      await page.fill('input[type="email"]', 'cashier@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Navigate to POS
      await page.goto('/pos');
      
      // Add product to cart
      await page.click('text=Product 1');
      await page.click('button:has-text("Add to Cart")');
      
      // Add another product
      await page.click('text=Product 2');
      await page.click('button:has-text("Add to Cart")');
      
      // Verify cart items
      await expect(page.locator('text=Product 1')).toBeVisible();
      await expect(page.locator('text=Product 2')).toBeVisible();
      
      // Process payment
      await page.click('button:has-text("Checkout")');
      await page.click('button:has-text("Cash")');
      await page.click('button:has-text("Complete Sale")');
      
      // Verify sale completion
      await expect(page.locator('text=Sale completed')).toBeVisible();
      await expect(page.locator('text=Receipt')).toBeVisible();
    });

    test('should handle payment with card', async ({ page }) => {
      // Login and navigate to POS
      await page.goto('/login');
      await page.fill('input[type="email"]', 'cashier@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      await page.goto('/pos');
      
      // Add product
      await page.click('text=Product 1');
      await page.click('button:has-text("Add to Cart")');
      
      // Process card payment
      await page.click('button:has-text("Checkout")');
      await page.click('button:has-text("Card")');
      
      // Fill card details
      await page.fill('input[name="cardNumber"]', '4111111111111111');
      await page.fill('input[name="expiryDate"]', '12/25');
      await page.fill('input[name="cvv"]', '123');
      
      // Complete payment
      await page.click('button:has-text("Process Payment")');
      
      // Verify payment success
      await expect(page.locator('text=Payment successful')).toBeVisible();
    });

    test('should handle split payment', async ({ page }) => {
      // Login and navigate to POS
      await page.goto('/login');
      await page.fill('input[type="email"]', 'cashier@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      await page.goto('/pos');
      
      // Add product
      await page.click('text=Product 1');
      await page.click('button:has-text("Add to Cart")');
      
      // Process split payment
      await page.click('button:has-text("Checkout")');
      await page.click('button:has-text("Split Payment")');
      
      // Add cash payment
      await page.fill('input[name="cashAmount"]', '50');
      await page.click('button:has-text("Add Cash")');
      
      // Add card payment for remaining
      await page.click('button:has-text("Add Card")');
      await page.fill('input[name="cardNumber"]', '4111111111111111');
      await page.fill('input[name="expiryDate"]', '12/25');
      await page.fill('input[name="cvv"]', '123');
      
      // Complete payment
      await page.click('button:has-text("Complete Sale")');
      
      // Verify split payment success
      await expect(page.locator('text=Sale completed')).toBeVisible();
    });
  });

  test.describe('Inventory Management', () => {
    test('should view inventory levels', async ({ page }) => {
      // Login as manager
      await page.goto('/login');
      await page.fill('input[type="email"]', 'manager@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Navigate to inventory
      await page.goto('/inventory');
      
      // Verify inventory table is visible
      await expect(page.locator('table')).toBeVisible();
      await expect(page.locator('text=Product 1')).toBeVisible();
      await expect(page.locator('text=Product 2')).toBeVisible();
    });

    test('should adjust inventory', async ({ page }) => {
      // Login as manager
      await page.goto('/login');
      await page.fill('input[type="email"]', 'manager@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Navigate to inventory
      await page.goto('/inventory');
      
      // Click adjust button for product
      await page.click('button:has-text("Adjust") >> nth=0');
      
      // Fill adjustment form
      await page.fill('input[name="quantity"]', '-5');
      await page.fill('input[name="reason"]', 'Damaged goods');
      
      // Submit adjustment
      await page.click('button:has-text("Submit Adjustment")');
      
      // Verify adjustment success
      await expect(page.locator('text=Adjustment successful')).toBeVisible();
    });
  });

  test.describe('Customer Management', () => {
    test('should create a customer', async ({ page }) => {
      // Login as manager
      await page.goto('/login');
      await page.fill('input[type="email"]', 'manager@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Navigate to customers
      await page.goto('/customers');
      
      // Click add customer
      await page.click('button:has-text("Add Customer")');
      
      // Fill customer form
      await page.fill('input[name="name"]', 'John Doe');
      await page.fill('input[name="email"]', 'john@example.com');
      await page.fill('input[name="phone"]', '+1234567890');
      await page.fill('input[name="address"]', '123 Main St');
      
      // Submit form
      await page.click('button:has-text("Save Customer")');
      
      // Verify customer created
      await expect(page.locator('text=Customer created successfully')).toBeVisible();
      await expect(page.locator('text=John Doe')).toBeVisible();
    });

    test('should view customer ledger', async ({ page }) => {
      // Login as manager
      await page.goto('/login');
      await page.fill('input[type="email"]', 'manager@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Navigate to customers
      await page.goto('/customers');
      
      // Click on customer
      await page.click('text=John Doe');
      
      // Verify ledger is visible
      await expect(page.locator('text=Customer Ledger')).toBeVisible();
      await expect(page.locator('text=Transactions')).toBeVisible();
    });
  });

  test.describe('Return Processing', () => {
    test('should process a return', async ({ page }) => {
      // Login as manager
      await page.goto('/login');
      await page.fill('input[type="email"]', 'manager@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Navigate to returns
      await page.goto('/returns');
      
      // Click process return
      await page.click('button:has-text("Process Return")');
      
      // Select sale
      await page.selectOption('select[name="saleId"]', 'sale-1');
      
      // Select items to return
      await page.check('input[name="product-1"]');
      
      // Fill return reason
      await page.fill('input[name="reason"]', 'Defective product');
      
      // Submit return
      await page.click('button:has-text("Process Return")');
      
      // Verify return processed
      await expect(page.locator('text=Return processed successfully')).toBeVisible();
    });
  });

  test.describe('Day Closing', () => {
    test('should close the day', async ({ page }) => {
      // Login as manager
      await page.goto('/login');
      await page.fill('input[type="email"]', 'manager@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Navigate to day closing
      await page.goto('/day-closing');
      
      // Fill closing form
      await page.fill('input[name="openingCash"]', '1000');
      await page.fill('input[name="closingCash"]', '1500');
      
      // Submit closing
      await page.click('button:has-text("Close Day")');
      
      // Verify day closed
      await expect(page.locator('text=Day closed successfully')).toBeVisible();
      await expect(page.locator('text=Difference')).toBeVisible();
    });
  });

  test.describe('Reports', () => {
    test('should view sales report', async ({ page }) => {
      // Login as manager
      await page.goto('/login');
      await page.fill('input[type="email"]', 'manager@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Navigate to reports
      await page.goto('/reports/sales');
      
      // Verify report is visible
      await expect(page.locator('text=Sales Report')).toBeVisible();
      await expect(page.locator('text=Total Sales')).toBeVisible();
      await expect(page.locator('text=Revenue')).toBeVisible();
    });

    test('should export report to CSV', async ({ page }) => {
      // Login as manager
      await page.goto('/login');
      await page.fill('input[type="email"]', 'manager@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Navigate to reports
      await page.goto('/reports/sales');
      
      // Click export button
      await page.click('button:has-text("Export CSV")');
      
      // Verify download started
      await expect(page.locator('text=Export successful')).toBeVisible();
    });
  });

  test.describe('Multi-Tenant Security', () => {
    test('should prevent cross-tenant access', async ({ page }) => {
      // Login as tenant-1 user
      await page.goto('/login');
      await page.fill('input[type="email"]', 'user@tenant1.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Try to access tenant-2 data
      await page.goto('/api/tenant-2/products');
      
      // Verify access denied
      await expect(page.locator('text=Access denied')).toBeVisible();
    });

    test('should prevent unauthorized role escalation', async ({ page }) => {
      // Login as cashier
      await page.goto('/login');
      await page.fill('input[type="email"]', 'cashier@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Try to access admin panel
      await page.goto('/admin');
      
      // Verify access denied
      await expect(page.locator('text=Access denied')).toBeVisible();
    });
  });

  test.describe('Offline Functionality', () => {
    test('should queue sales when offline', async ({ page }) => {
      // Login
      await page.goto('/login');
      await page.fill('input[type="email"]', 'cashier@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
      
      // Go offline
      await page.context().setOffline(true);
      
      // Navigate to POS
      await page.goto('/pos');
      
      // Add product and process sale
      await page.click('text=Product 1');
      await page.click('button:has-text("Add to Cart")');
      await page.click('button:has-text("Checkout")');
      await page.click('button:has-text("Cash")');
      await page.click('button:has-text("Complete Sale")');
      
      // Verify offline queue message
      await expect(page.locator('text=Sale queued for sync')).toBeVisible();
      
      // Go online
      await page.context().setOffline(false);
      
      // Verify sync
      await expect(page.locator('text=Sync completed')).toBeVisible();
    });
  });
});
