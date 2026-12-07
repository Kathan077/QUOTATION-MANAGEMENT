# Sanmora Quotation Management Software

Production-grade cloud-based Quotation, Lead, Customer, Product, Revision, and Follow-up Management System built on the MERN stack (`React` + `Node.js` + `Express` + `MongoDB`).

## Current Project Status

- **Backend (`server/`):** Complete, hardened, and tested end-to-end against MongoDB Atlas (`Quotation_management`).
- **Frontend (`client/`):** Scaffolded structure ready for implementation upon go-ahead.

## Quick Start (Backend Server)

1. Configure environment variables in `server/.env` (copy from `server/.env.example`).
2. Install server dependencies:
   - `npm run install:server`
3. Seed initial administrator & company configuration:
   - `npm run seed:server`
4. Start the backend server:
   - Development: `npm run dev:server`
   - Production: `npm run start:server`
5. Verify API & MongoDB Atlas health:
   - `GET http://localhost:5000/api/v1/health`
   - `GET http://localhost:5000/api/v1/health/db-test`
6. Run backend test suite:
   - `npm run test:server`

## Documentation Index

- [System Architecture](docs/architecture.md)
- [REST API Reference](docs/api-endpoints.md)
- [RBAC Permissions Matrix](docs/rbac-permissions-matrix.md)
- [MongoDB Database Schema](docs/database-schema.md)
- [Deployment & Backup Runbook](docs/deployment-and-backup.md)

