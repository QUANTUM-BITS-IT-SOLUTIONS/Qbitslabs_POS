# Hardware Testing Procedures

This document provides step-by-step procedures for testing all hardware devices connected to the Qbitslabs POS Hardware Bridge.

## Prerequisites

Before testing, ensure:
- Hardware Bridge is running (`npm start`)
- All devices are physically connected
- Web application is accessible
- You have admin access to POS settings

## Test Environment Setup

### 1. Start Hardware Bridge
```bash
cd hardware-bridge
npm start
```

### 2. Connect Web Application
1. Open POS web application
2. Go to **Admin** → **Hardware Settings**
3. Enter bridge URL: `ws://127.0.0.1:8080`
4. Enter pairing code
5. Click **Connect**

### 3. Verify Connection
- Check connection status shows "Connected"
- Verify all devices show "Connected" status
- Note any devices showing "Disconnected" or "Error"

## Barcode Scanner Testing

### Test 1: Basic Scanning
**Objective**: Verify scanner reads barcodes correctly

**Steps**:
1. Go to **POS** → **New Sale**
2. Click on the barcode input field
3. Scan a known barcode
4. Verify product is added to cart
5. Check barcode appears correctly in input

**Expected Result**: 
- Product is added to cart
- Barcode is read correctly
- No errors in console

**Troubleshooting**:
- Check scanner is in HID mode
- Verify scanner is connected
- Try different barcode types
- Check scanner settings

### Test 2: Scanner Status
**Objective**: Verify scanner status reporting

**Steps**:
1. Go to **Admin** → **Hardware Settings**
2. Find Scanner device
3. Click **Test** button
4. Scan a barcode when prompted

**Expected Result**:
- Test succeeds
- Barcode is displayed
- Status shows "Connected"

### Test 3: Rapid Scanning
**Objective**: Test scanner performance with rapid scans

**Steps**:
1. Scan 10 different barcodes rapidly
2. Verify all products are added
3. Check for any missed scans

**Expected Result**:
- All barcodes are read
- No duplicates or errors
- System remains responsive

## Thermal Printer Testing

### Test 1: Receipt Printing
**Objective**: Verify receipt printing functionality

**Steps**:
1. Complete a sale in POS
2. Click **Print Receipt**
3. Verify receipt prints correctly

**Expected Result**:
- Receipt prints without errors
- All information is correct
- Paper cuts properly
- Text is readable

**Troubleshooting**:
- Check printer is ESC/POS compatible
- Verify paper width setting
- Check printer connection
- Ensure paper is loaded

### Test 2: Receipt Reprinting
**Objective**: Verify receipt reprinting

**Steps**:
1. Go to **Sales History**
2. Find a completed sale
3. Click **Reprint Receipt**
4. Verify receipt prints correctly

**Expected Result**:
- Receipt prints successfully
- All information matches original
- No duplicate sales created

### Test 3: Paper Width Configuration
**Objective**: Test different paper widths

**Steps**:
1. Go to **Admin** → **Hardware Settings**
2. Change printer width to 58mm
3. Print a test receipt
4. Change to 80mm
5. Print another test receipt

**Expected Result**:
- Both widths print correctly
- Text is properly formatted
- No cut-off text

### Test 4: Printer Status
**Objective**: Verify printer status reporting

**Steps**:
1. Go to **Admin** → **Hardware Settings**
2. Find Printer device
3. Click **Test** button

**Expected Result**:
- Test page prints successfully
- Status shows "Connected"
- No error messages

## Cash Drawer Testing

### Test 1: Cash Drawer Kick
**Objective**: Verify cash drawer opens correctly

**Steps**:
1. Go to **Admin** → **Hardware Settings**
2. Find Cash Drawer device
3. Click **Test** button

**Expected Result**:
- Cash drawer opens
- Test succeeds
- Status shows "Connected"

### Test 2: Cash Drawer During Sale
**Objective**: Test cash drawer during actual sale

**Steps**:
1. Start a new sale
2. Add items to cart
3. Process cash payment
4. Verify cash drawer opens automatically

**Expected Result**:
- Cash drawer opens when payment is processed
- Drawer opens at correct time
- No errors in transaction

### Test 3: Cash Drawer Connection
**Objective**: Verify cash drawer connection stability

**Steps**:
1. Test cash drawer kick 5 times
2. Verify drawer opens each time
3. Check for any connection issues

**Expected Result**:
- Drawer opens consistently
- No connection errors
- Reliable operation

## Weighing Scale Testing

### Test 1: Basic Weight Reading
**Objective**: Verify scale reads weight correctly

**Steps**:
1. Go to **Admin** → **Hardware Settings**
2. Find Scale device
3. Click **Test** button
4. Place a known weight on scale

**Expected Result**:
- Weight is displayed correctly
- Reading is stable
- Units are correct

### Test 2: Scale During Sale
**Objective**: Test scale integration with POS

**Steps**:
1. Go to **POS** → **New Sale**
2. Add a weighed item to cart
3. Place item on scale
4. Verify weight is captured

**Expected Result**:
- Weight is read automatically
- Price is calculated correctly
- Weight appears in cart

### Test 3: Scale Stability
**Objective**: Test scale stability detection

**Steps**:
1. Place item on scale
2. Wait for stable reading
3. Verify reading stabilizes
4. Remove item and verify zero

**Expected Result**:
- Reading stabilizes within 2-3 seconds
- Zero is accurate
- No drift or fluctuation

### Test 4: Scale Units
**Objective**: Test different weight units

**Steps**:
1. Change scale units to kg
2. Test with known weight
3. Change to grams
4. Test again
5. Change to pounds
6. Test again

**Expected Result**:
- All units work correctly
- Conversions are accurate
- Display shows correct unit

## Integration Testing

### Test 1: Complete Sale Flow
**Objective**: Test complete hardware integration

**Steps**:
1. Start new sale
2. Scan barcode for item 1
3. Scan barcode for item 2
4. Add weighed item using scale
5. Process cash payment
6. Verify cash drawer opens
7. Print receipt
8. Verify receipt prints correctly

**Expected Result**:
- All hardware works together
- Sale completes successfully
- Receipt is accurate
- No errors or delays

### Test 2: Error Handling
**Objective**: Test system behavior when hardware fails

**Steps**:
1. Disconnect printer
2. Try to print receipt
3. Verify error message
4. Reconnect printer
5. Try printing again

**Expected Result**:
- Error is handled gracefully
- User is informed of issue
- System continues to work
- Printing succeeds after reconnection

### Test 3: Network Interruption
**Objective**: Test behavior during network issues

**Steps**:
1. Start a sale
2. Disconnect network
3. Try to complete sale
4. Reconnect network
5. Verify sale is saved

**Expected Result**:
- Sale is saved to cloud
- Hardware operations work locally
- No data loss
- System recovers gracefully

## Performance Testing

### Test 1: Response Time
**Objective**: Measure hardware response times

**Steps**:
1. Time barcode scan to cart addition
2. Time receipt print completion
3. Time cash drawer kick
4. Time scale reading

**Expected Results**:
- Barcode scan: < 500ms
- Receipt print: < 3 seconds
- Cash drawer: < 1 second
- Scale reading: < 2 seconds

### Test 2: Concurrent Operations
**Objective**: Test multiple hardware operations

**Steps**:
1. Scan multiple barcodes rapidly
2. Print receipt while scanning
3. Use scale while printing

**Expected Result**:
- All operations complete successfully
- No conflicts or errors
- System remains responsive

## Stress Testing

### Test 1: Extended Operation
**Objective**: Test hardware over extended period

**Steps**:
1. Run POS for 8 hours
2. Process 100+ sales
3. Monitor for errors or degradation

**Expected Result**:
- No memory leaks
- No connection drops
- Consistent performance
- No hardware failures

### Test 2: High Volume
**Objective**: Test with high transaction volume

**Steps**:
1. Process 50 sales in 1 hour
2. Monitor system resources
3. Check for bottlenecks

**Expected Result**:
- System handles load
- No performance degradation
- All transactions complete
- Hardware remains stable

## Troubleshooting Guide

### Scanner Issues
- **Problem**: Barcode not reading
  - **Solution**: Check scanner mode, clean scanner, verify connection
- **Problem**: Duplicate scans
  - **Solution**: Check scanner settings, verify software handling

### Printer Issues
- **Problem**: Receipt not printing
  - **Solution**: Check paper, verify connection, test printer
- **Problem**: Garbled output
  - **Solution**: Check paper width, verify ESC/POS compatibility

### Cash Drawer Issues
- **Problem**: Drawer not opening
  - **Solution**: Check connection, verify kick command, test manually
- **Problem**: Drawer opens randomly
  - **Solution**: Check for electrical interference, verify settings

### Scale Issues
- **Problem**: Inaccurate readings
  - **Solution**: Calibrate scale, check placement, verify units
- **Problem**: Unstable readings
  - **Solution**: Check scale stability, verify serial settings

## Test Results Template

```
Hardware Testing Results
Date: [Date]
Tester: [Name]
Bridge Version: [Version]

Scanner Tests:
- Basic Scanning: [Pass/Fail]
- Scanner Status: [Pass/Fail]
- Rapid Scanning: [Pass/Fail]

Printer Tests:
- Receipt Printing: [Pass/Fail]
- Receipt Reprinting: [Pass/Fail]
- Paper Width: [Pass/Fail]
- Printer Status: [Pass/Fail]

Cash Drawer Tests:
- Cash Drawer Kick: [Pass/Fail]
- During Sale: [Pass/Fail]
- Connection: [Pass/Fail]

Scale Tests:
- Basic Reading: [Pass/Fail]
- During Sale: [Pass/Fail]
- Stability: [Pass/Fail]
- Units: [Pass/Fail]

Integration Tests:
- Complete Flow: [Pass/Fail]
- Error Handling: [Pass/Fail]
- Network Interruption: [Pass/Fail]

Performance Tests:
- Response Time: [Pass/Fail]
- Concurrent Operations: [Pass/Fail]

Notes:
[Any additional notes or issues found]
```

## Sign-off

- [ ] All tests completed successfully
- [ ] No critical issues found
- [ ] System ready for production use
- [ ] Staff trained on hardware usage
- [ ] Maintenance schedule established

**Tested by**: ___________________  **Date**: ___________

**Approved by**: ___________________  **Date**: ___________
