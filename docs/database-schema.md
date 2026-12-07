# MongoDB Database Schema (`Quotation_management`)

## Collections Overview (10 Mongoose Models)

1. **`users` (`User.model.js`)**
   - Stores Admin & Employee accounts, bcrypt password hashes, `role`, granular `permissions` subdocument, `isActive` flag, `refreshTokenHash`, `lastLoginAt`.
   - Indexes: unique `email`, compound `{ role: 1, isActive: 1 }`.

2. **`companysettings` (`CompanySettings.model.js`)**
   - Singleton (`singletonKey: 'DEFAULT'`) holding company branding, logo URL, address, GSTIN/PAN, bank details, and `quotationConfig` (`prefix`, `separator`, `includeFinancialYear`, `paddingDigits`, `defaultValidityDays`, `defaultGstRate`, `defaultTaxType`, commercial terms).

3. **`counters` (`Counter.model.js`)**
   - Atomic sequence generator (`Counter.getNextSequence(key)`) used for `CUSTOMER`, `LEAD`, `PRODUCT`, and financial-year scoped `QTN:<PREFIX>:<FY>` numbers.

4. **`customers` (`Customer.model.js`)**
   - Stores `customerCode`, `companyName`, `contactPersonName`, `mobile`, `email`, nested `address` & `businessDetails`, `assignedTo`, `sourceLeadId`, `isActive`.
   - Indexes: `companyName`, `mobile`, `{ assignedTo: 1, isActive: 1 }`, text index.

5. **`leads` (`Lead.model.js`)**
   - Stores `leadCode`, contact info, `source`, `requirementSummary`, `estimatedValue`, `category` (`New`, `Hot`, `Warm`, `Cold`, `Converted`, `Lost`), `categoryHistory[]`, `assignedTo`, `convertedCustomerId`, `lastFollowUpAt`, `isArchived`.
   - Indexes: `{ category: 1, assignedTo: 1 }`, `{ createdAt: -1 }`, text index.

6. **`products` (`Product.model.js`)**
   - Stores `productName`, unique `productCode`, `hsnCode`, `category`, `description`, `images[]` (`url`, `filename`, `isPrimary`), `technicalSpecs[]` (`label`, `value`, `unit`), `unitPrice`, `unit`, `gstRate`, `isActive`.
   - Indexes: unique `productCode`, `{ category: 1, isActive: 1 }`, text index.

7. **`quotations` (`Quotation.model.js`)**
   - Links revisions via `quotationGroupId`, `baseQuotationNumber`, `revisionNumber`, unique `quotationNumber`, `parentQuotationId`, `isLatestRevision`.
   - Stores `customerSnapshot`, `items[]` snapshots, GST breakdown (`cgstAmount`, `sgstAmount`, `igstAmount`, `totalGst`), `overallDiscount*`, `additionalCharges[]`, `grandTotal`, `amountInWords`, `status` (9 statuses), and `statusHistory[]`.
   - Indexes: unique `quotationNumber`, `{ quotationGroupId: 1, revisionNumber: -1 }`, `{ customerId: 1, isLatestRevision: 1 }`, `{ status: 1, isLatestRevision: 1 }`, `{ validityDate: 1, status: 1 }`.

8. **`followups` (`FollowUp.model.js`)**
   - Links `customerId`, `quotationId`, `leadId`, `assignedTo`, `scheduledDate`, `purpose`, `priority`, `status` (`Pending`, `Completed`, `Overdue`, `Rescheduled`, `Cancelled`), `isOverdue`, `rescheduleHistory[]`, and 10-field `outcome` (including `nextFollowUpId` chaining).
   - Indexes: `{ assignedTo: 1, status: 1, scheduledDate: 1 }`, `{ quotationId: 1, scheduledDate: -1 }`, `{ customerId: 1, scheduledDate: -1 }`, `{ isOverdue: 1, status: 1 }`.

9. **`notifications` (`Notification.model.js`)**
   - In-software alerts (`FOLLOWUP_DUE_TODAY`, `FOLLOWUP_UPCOMING`, `FOLLOWUP_OVERDUE`, `QUOTATION_EXPIRING`, `LEAD_ASSIGNED`, `SYSTEM`) with sparse unique `dedupeKey`.
   - Indexes: `{ recipientId: 1, isRead: 1, createdAt: -1 }`.

10. **`activitylogs` (`ActivityLog.model.js`)**
    - Immutable audit trail recording `actorId`, `module`, `action`, `entityId`, `entityRef`, `description`, `metadata`, `ipAddress`, `userAgent`, `createdAt`.
    - Indexes: `{ module: 1, createdAt: -1 }`, `{ actorId: 1, createdAt: -1 }`, `{ entityId: 1, createdAt: -1 }`.

