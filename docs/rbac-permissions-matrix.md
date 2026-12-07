# RBAC Permissions Matrix

## Roles
- **`admin`**: Automatically granted `true` for every module and action (`FULL_ADMIN_PERMISSIONS`). Cannot be locked out via permission matrix edits; system prevents self-deactivation or demoting the last active admin.
- **`employee`**: Controlled per-user via the granular `permissions` object configured by an Administrator (`DEFAULT_EMPLOYEE_PERMISSIONS` used as baseline).

## Granular Module & Action Keys

| Module | Action Key | Default (Employee) | Purpose |
| :--- | :--- | :---: | :--- |
| `customers` | `view` | `true` | View customer records (scoped to assigned/created unless `viewAll`) |
| `customers` | `viewAll` | `false` | View all company customers across all employees |
| `customers` | `create` | `true` | Add new customer records |
| `customers` | `edit` | `true` | Edit and activate/deactivate accessible customers |
| `leads` | `view` | `true` | View lead records (scoped unless `viewAll`) |
| `leads` | `viewAll` | `false` | View all company leads |
| `leads` | `create` | `true` | Create new lead records |
| `leads` | `edit` | `true` | Edit lead info and update lead categories |
| `leads` | `assign` | `false` | Assign or reassign leads to employees |
| `leads` | `convert` | `true` | Convert leads into customer records |
| `products` | `view` | `true` | Browse and select products in quotations |
| `products` | `create` | `false` | Add new products to catalog |
| `products` | `edit` | `false` | Edit product pricing, specs, status, and photos |
| `quotations` | `view` | `true` | View quotations and revision history (scoped unless `viewAll`) |
| `quotations` | `viewAll` | `false` | View all company quotations |
| `quotations` | `create` | `true` | Prepare new quotations |
| `quotations` | `edit` | `true` | Edit Draft quotations |
| `quotations` | `revise` | `true` | Create revised quotations (`R1`, `R2`...) |
| `quotations` | `changeStatus` | `true` | Transition quotation statuses |
| `quotations` | `downloadPdf` | `true` | Generate, download, and print quotation PDFs |
| `followUps` | `view` | `true` | View follow-up dashboard & records (scoped unless `viewAll`) |
| `followUps` | `viewAll` | `false` | Monitor team-wide follow-ups |
| `followUps` | `create` | `true` | Schedule new follow-ups |
| `followUps` | `recordOutcome` | `true` | Record 10-field follow-up outcomes |
| `followUps` | `reschedule` | `true` | Update/reschedule follow-up dates |
| `reports` | `view` | `true` | Access Quotation, Follow-up, Lead & Employee reports |
| `reports` | `viewAll` | `false` | View company-wide vs own-record analytics |
| `users` | `manage` | `false` | Create, edit, deactivate employees & manage permissions |
| `settings` | `manage` | `false` | Update company branding, logo, GST & quotation defaults |
| `activityLogs` | `view` | `false` | Inspect centralized system audit history |

