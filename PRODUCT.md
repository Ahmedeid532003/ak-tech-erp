# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

AK Tech sells or installs this system for several client businesses. Daily users at each one:

- Sales / cashier: makes invoices and takes cash.
- Warehouse keeper: receives, transfers and counts stock.
- Accountant: journals, ledgers, treasury, reports.
- Owner / manager: checks the dashboard, balances and alerts.

Access is role-based: `ADMIN`, `ACCOUNTANT`, `WAREHOUSE`, `SALES`.

## Product Purpose

An ERP that runs a company's stock and money in one place: warehouses, products, sales, purchases, returns, suppliers, customers, treasury, accounting, HR and reports.

## Positioning

Undecided. No confirmed claim against neighboring products yet.

## Operating Context

- Web app; the Tauri 2 desktop app wraps the same interface.
- Can run locally on one server with other devices connecting over the LAN.
- Outputs: printed / PDF invoices, Excel import and export, database backup.
- Each client has its own company name, logo, tax number and commercial register.

## Capabilities and Constraints

- React + Vite + Tailwind front end, NestJS + Prisma API (`apps/api`), shared types in `packages/shared`.
- Modules: dashboard, warehouses, products, stock, suppliers, customers, sales, purchases, returns, cash, finance, accounting, HR, reports, report builder, analytics, alerts, documents, audit log, settings.
- The code also has old-battery intake, scrap sales and manufacturing. Whether every client is in the battery trade is undecided.

## Brand Commitments

- Name: AK Tech (نظام AK Tech لإدارة المخازن).
- The AK Tech logo and navy color stay. Assets in `apps/web/public/`.
- Arabic with right-to-left layout is primary; English is secondary.

## Evidence on Hand

- Demo data: `npm run seed:demo`.
- No testimonials, case studies, client names, pricing or benchmarks on hand. Do not invent any.

## Product Principles

1. Arabic RTL first: design and check in Arabic, then confirm English.
2. Keyboard speed matters: keep Ctrl shortcuts and fast data entry.
3. One product serves many companies: never hard-code one client's identity or trade.
4. Each role reaches its own daily job quickly.

## Accessibility & Inclusion

No specific standard established.
