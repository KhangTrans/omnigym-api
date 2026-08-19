# AGENTS.md - OmniGym Backend (NestJS)

This file provides guidance to AI coding agents when working with the **OmniGym Backend** codebase.

## Tech Stack & Architecture
- **Framework:** NestJS (TypeScript)
- **Architecture:** Modular architecture (Modules, Controllers, Services, DTOs, Entities/Prisma)
- **Security & Data:** JWT Authentication, RBAC Guards, Validation Pipes (`class-validator`), Helmet, Throttler.

## Skill Integration & Workflow
- **API & Contract Design:** Follow `api-and-interface-design` for RESTful conventions, DTOs, Swagger documentation, and unified response formats.
- **Security:** Follow `security-and-hardening` for OWASP prevention, input validation, role checks (Admin, PT, Client), and sensitive data protection.
- **Observability:** Follow `observability-and-instrumentation` for structured logging, transaction tracking (payments, check-in QR, PT booking).
- **Implementation Lifecycle:**
  - DEFINE → `spec-driven-development`
  - PLAN → `planning-and-task-breakdown`
  - BUILD → `incremental-implementation` + `test-driven-development`
  - VERIFY → `debugging-and-error-recovery`
  - REVIEW → `code-review-and-quality` + `code-simplification`
