# REST API Endpoints Reference (`/api/v1`)

All protected routes require `Authorization: Bearer <accessToken>`. All responses follow the standard `ApiResponse` envelope (`{ success, statusCode, message, data, meta?, timestamp }`).

## 1. Health & Diagnostics
- `GET /api/v1/health` — Live server + MongoDB ping latency & registered models
- `GET /api/v1/health/db-test` — Read diagnostics across all 10 collections

## 2. Authentication (`/api/v1/auth`)
- `POST /login` — Authenticate Admin/Employee and receive `accessToken` + `refreshToken` (plus HttpOnly cookie)
- `POST /refresh` — Rotate refresh token and issue fresh `accessToken`
- `POST /logout` — Revoke refresh token session
- `GET /me` — Current authenticated user profile & permissions
- `PATCH /change-password` — Update own password & rotate active tokens

## 3. Users & Access Control (`/api/v1/users`)
- `GET /assignable` — Active employees dropdown (`_id`, `name`, `email`, `designation`, `role`)
- `GET /` — Paginated users directory (`users.manage`)
- `POST /` — Create Admin/Employee account (`users.manage`)
- `GET /:id` — View user account details (`users.manage`)
- `PUT /:id` — Update user profile, role, permissions, or admin password reset (`users.manage`)
- `PATCH /:id/permissions` — Update granular RBAC permissions matrix (`users.manage`)
- `PATCH /:id/status` — Activate or deactivate user account (`users.manage`)

## 4. Company Settings (`/api/v1/settings`)
- `GET /` — Retrieve company profile, bank details, and quotation defaults
- `PUT /` — Update company details, GSTIN, address, bank details, quotation config (`settings.manage`)
- `POST /logo` — Upload company logo (`multipart/form-data`, field `logo`, `settings.manage`)

## 5. Customers (`/api/v1/customers`)
- `GET /` — Paginated, scoped customer list with search & city/state/active filters
- `POST /` — Create customer (`CUST-xxxx`)
- `GET /:id` — Customer details + quotation/follow-up summary counts
- `PUT /:id` — Update customer (nested merge for `address` & `businessDetails`)
- `PATCH /:id/status` — Activate/deactivate customer
- `GET /:id/quotations` — Customer-wise quotation history
- `GET /:id/follow-ups` — Customer-wise follow-up history

## 6. Leads (`/api/v1/leads`)
- `GET /` — Paginated, scoped leads list + live `categorySummary` counts
- `POST /` — Create lead (`LEAD-xxxx`) with initial category history
- `GET /:id` — Lead details + `categoryHistory` + linked quotations & follow-ups
- `PUT /:id` — Update lead details
- `PATCH /:id/assign` — Assign lead to active employee + sends in-app notification
- `PATCH /:id/category` — Update category (`New`, `Hot`, `Warm`, `Cold`, `Converted`, `Lost`) with reason
- `POST /:id/convert` — Convert lead to Customer (`409` if already converted)

## 7. Products (`/api/v1/products`)
- `GET /categories` — Distinct active product categories
- `GET /` — Paginated product catalog search & filter
- `POST /` — Create product (`PROD-xxxx` or custom code) with `technicalSpecs`
- `GET /:id` — Product details
- `PUT /:id` — Update product details, specs, and pricing
- `PATCH /:id/status` — Activate/deactivate product
- `POST /:id/images` — Upload up to 8 product photos (`multipart/form-data`, field `images`)
- `PATCH /:id/images/:imageId/primary` — Set primary product image
- `DELETE /:id/images/:imageId` — Remove product photo & delete file from disk

## 8. Quotations & PDF (`/api/v1/quotations`)
- `GET /` — Paginated, scoped quotations list (`status`, `latestOnly`, `customerId`, `fromDate`, `toDate`, `search`)
- `POST /` — Create quotation (`R0`) with atomic number & authoritative totals
- `GET /:id` — Full quotation details + revisions list + linked follow-ups
- `PUT /:id` — Edit `Draft` quotation only
- `POST /:id/revise` — Create new revision (`-R1`, `-R2`...) while marking previous latest `Revised`
- `PATCH /:id/status` — Update quotation across all 9 statuses with remarks & `statusHistory`
- `GET /:id/revisions` — List all revisions sharing `quotationGroupId`
- `GET /:id/pdf` — Stream generated A4 PDF (`?inline=true` for inline preview/print)

## 9. Follow-up Management (`/api/v1/follow-ups`)
- `GET /dashboard` — Dedicated Today, Upcoming, Pending, Overdue & Recently Completed buckets
- `GET /quotation/:quotationId/history` — Quotation-wise follow-up + status change timeline
- `GET /` — Searchable/filterable follow-up list (`bucket`, `status`, `isOverdue`, `assignedTo`, `customerId`, `quotationId`)
- `POST /` — Schedule follow-up linked to Customer & Quotation
- `GET /:id` — Follow-up details with `rescheduleHistory` & `outcome`
- `PATCH /:id/record` — Record 10-field activity outcome + optional quotation status, lead category & chained next follow-up
- `PATCH /:id/reschedule` — Reschedule follow-up date with reason history

## 10. Notifications, Dashboard, Reports & Audit Logs
- `GET /api/v1/notifications` — List in-software notifications (`unreadOnly`, `type`)
- `GET /api/v1/notifications/reminders-summary` — Unread count + due-today/overdue/upcoming summary
- `PATCH /api/v1/notifications/:id/read` — Mark single notification read
- `PATCH /api/v1/notifications/read-all` — Mark all notifications read
- `GET /api/v1/dashboard/summary` — Role-adaptive Admin & Employee dashboard KPIs
- `GET /api/v1/reports/quotations` — Section 5.1 Quotation & Value report
- `GET /api/v1/reports/follow-ups` — Section 5.2 Follow-up report
- `GET /api/v1/reports/leads` — Section 5.3 Lead category & conversion report
- `GET /api/v1/reports/employees` — Section 5.4 Employee activity report
- `GET /api/v1/activity-logs` — Centralized system audit trail (`activityLogs.view`)

