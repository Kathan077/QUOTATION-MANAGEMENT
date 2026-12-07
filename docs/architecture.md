# System Architecture

## Overview

The Quotation Management backend follows a **layered, modular Express + Mongoose architecture**:

```text
HTTP Request
  -> Security & Cache Headers (Helmet, CORS, Compression, Cache-Control, Rate Limit, Morgan)
  -> Route Layer (/api/v1/*)
  -> Auth, RBAC, Validation & Idempotency (authenticate -> requirePermission -> Joi validate -> enforceIdempotency)
  -> Controller Layer (thin HTTP req/res orchestration + ApiResponse)
  -> Service Layer (business rules, ACID transactions, LRU+TTL cache, GST math, snapshots, scoping)
  -> Model Layer (Mongoose schemas, partial unique & TTL indexes, pre-save password hashing)
  -> MongoDB Atlas
```

## Key Architectural Guarantees

1. **Authoritative Backend Pricing (`quotationCalculator.js`):**
   - Item discounts, proportional overall discounts, additional charges, `CGST/SGST` vs `IGST`, and Indian amount-in-words are always recalculated server-side before saving.
2. **Immutable Snapshots & Revision History:**
   - Quotations capture customer and product snapshots (`name`, `code`, `specs`, `imageUrl`, `unitPrice`) at creation/revision time so future catalog or customer updates never mutate historical quotations.
   - Only `Draft` quotations can be edited in place; non-draft changes create a new linked revision (`-R1`, `-R2`...) sharing `quotationGroupId` while marking prior versions `Revised` and `isLatestRevision: false`.
3. **Granular RBAC + Data Ownership Scoping:**
   - Every endpoint checks module/action permissions via `rbac.middleware.js`, and list/detail queries apply `scope.middleware.js` (`viewAll` vs `assignedTo`/`createdBy`) safely via `$and`.
4. **In-Software Follow-up & Expiry Automation (`jobs/`):**
   - `overdueFollowUp.job.js` marks past-due pending follow-ups as `Overdue` and creates deduplicated in-app alerts.
   - `dailyReminders.job.js` generates daily due-today reminders.
   - `quotationExpiry.job.js` transitions lapsed quotations to `Expired`.
   - `jobs/index.js` coordinates distributed MongoDB lease locks (`JobLock`) so load-balanced instances run each scheduled job once per tick.
5. **Server-Side A4 PDF Engine (`pdf.service.js`):**
   - Renders `templates/quotationPdf.html` + `quotationPdf.css` using Puppeteer with HTML escaping, base64-embedded local product/logo images, technical specification tables, and GST breakdowns.
   - Uses bounded cache (`cacheService`) keyed by quotation version timestamp and a concurrency semaphore (`MAX_CONCURRENT_PDF_JOBS = 3`) to protect instance memory.
6. **Duplicate Data, Idempotency & Production Caching (`idempotency.middleware.js`, `cache.service.js`):**
   - Enforces `Idempotency-Key` replay/conflict handling on mutation `POST` endpoints, active duplicate guards (Customer GSTIN/company+mobile, active Lead, same-day Follow-up), and MongoDB ACID transactions/atomic preconditions (`convertLeadToCustomer`, `reviseQuotation`, `recordFollowUpActivity`).
   - Caches hot reference data (`settings:company`, `products:categories`, `users:assignable`), short-lived dashboard summaries (`dashboard`), and PDF buffers with write-through invalidation.
7. **Strict Scope Boundaries:**
   - WhatsApp Business API, SMS gateways, external email automation, third-party ERP integrations, and native mobile apps are intentionally excluded per proposal scope.

