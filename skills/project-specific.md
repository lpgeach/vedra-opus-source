# Project Eloquent - Specific Skill
**Last Updated**: 2026-09-13
**Status**: Active

## Overview
This document captures project-specific knowledge, lessons learned, and evolving ways of working for Project Eloquent. Update this file as the project progresses.

## Current State
- **Stage**: Initial setup complete
- **Repository**: https://github.com/lpgeach/project-eloquent.git
- **Branch**: `master` (main development branch)

## Known Issues & Solutions

### 1. Git Remote Authentication
**Issue**: GitHub push fails with "Repository not found" when using anonymous HTTPS.
**Solution**: Include username in remote URL:
```bash
git remote set-url origin https://lpgeach@github.com/lpgeach/project-eloquent.git
```
**Prevention**: Always set remote with authentication from the start.

### 2. Windows Line Endings (CRLF/LF)
**Issue**: Git warnings about LF being replaced by CRLF on Windows.
**Status**: Cosmetic only, not blocking. Git handles this correctly.
**Action**: No immediate fix needed, but consider adding `.gitattributes` if issues arise.

### 3. Missing React Assets
**Issue**: `App.tsx` references `./assets/react.svg` and `/vite.svg` which don't exist in repo.
**Status**: Template files not committed. Clean up when building actual UI.

### 4. Backend Nodemon Configuration
**Issue**: Backend `npm run dev` failed because nodemon was trying to run compiled JS instead of TypeScript.
**Solution**: Created `backend/nodemon.json` to configure ts-node execution.
**Status**: Resolved.

## Ways of Working

### Git Workflow
- **Branch**: Use `master` for main development (no `main` branch)
- **Commits**: Descriptive messages, one logical change per commit
- **Push**: Always push after committing to keep remote in sync
- **Credentials**: Stored in Windows Credential Manager (verified working)

### Session Logs
- **Location**: `logs/` directory
- **Naming**: `YYYY-MM-DD-session-N.md`
- **Content**: Objectives, activities, deliverables, metrics, next steps
- **Update**: After each significant work session

### Documentation
- **Skills**: `skills/` directory for technical guides
- **Project docs**: `docs/` directory for project-specific documentation
- **Session logs**: `logs/` directory for chronological work tracking

### Code Organization
```
frontend/     → React SPA (Vite)
backend/      → Express API server
shared/       → TypeScript types and templates
skills/       → Technical skill guides
docs/         → Project documentation
logs/         → Session logs (dated)
```

### Development Commands
- **Install all**: `npm install` (from root)
- **Run all dev**: `npm run dev` (frontend + backend)
- **Run frontend only**: `npm run dev:frontend`
- **Run backend only**: `npm run dev:backend`
- **Run with HTTPS**: `npm run dev:https`
- **Generate SSL certs**: `npm run generate:certs`

### HTTPS Development
- Frontend: Vite runs with `--https` flag
- Backend: Uses self-signed certificates in `backend/certs/`
- Generate certs: `npm run generate:certs`
- Cert files needed: `localhost-key.pem` and `localhost.pem`

## Deployment Strategy

### Vercel (Frontend)
- **Status**: Ready to deploy
- **Directory**: `frontend/`
- **Build**: `npm run build` (outputs to `dist/`)
- **Config**: Zero config needed

### Backend (Serverless)
- **Status**: Needs conversion to serverless functions
- **Target**: Vercel serverless functions in `api/` directory
- **Database**: Need hosted PostgreSQL (Vercel Postgres, Neon, or Supabase)

## Technical Decisions

### Frontend Stack
- **Framework**: React 18.2
- **Language**: TypeScript 5.2
- **Build**: Vite 5.0.8
- **Styling**: Plain CSS (no framework yet)

### Backend Stack
- **Framework**: Express 4.18.2
- **Language**: TypeScript 5.3
- **Runtime**: Node.js 18+
- **Middleware**: CORS, Helmet, Morgan

### Data Model
- **Interfaces**: Defined in `shared/types.ts`
- **SCORM**: Templates in `shared/scorm-manifest.ts`
- **xAPI**: Templates in `shared/xapi-statements.ts`

## Next Actions

### Immediate (Next Session)
1. ~~Install dependencies in `frontend/` and `backend/`~~ ✅ Done
2. ~~Verify frontend runs locally (`npm run dev`)~~ ✅ Done
3. Deploy frontend to Vercel
4. Test backend health endpoint

### Short-term (This Week)
1. Convert backend to Vercel serverless functions
2. Set up database connection (PostgreSQL)
3. Create basic course CRUD API
4. Build course dashboard UI

### Medium-term (Next 2 Weeks)
1. Implement course editor
2. Add SCORM package generation
3. Add xAPI statement tracking
4. User authentication

## Lessons Learned

### 2026-09-13
1. **Start with authentication**: Always set up git remote with authentication first
2. **Session logs are valuable**: Worth the time investment for tracking progress
3. **Skills documentation saves time**: Having technical guides ready speeds up development
4. **Plan deployment early**: Understanding Vercel constraints shapes architecture decisions

## Evolution Log

### 2026-09-13 - Initial Creation
- Created project-specific skill document
- Established ways of working
- Documented known issues
- Set deployment strategy

### 2026-09-13 - Monorepo Setup
- Added root `package.json` with workspaces
- Configured `concurrently` for parallel dev servers
- Added HTTPS support for both frontend and backend
- Created SSL certificate generation scripts
- Fixed backend nodemon configuration
- Verified all dev commands work

---

*This document should be updated after each significant development session.*
