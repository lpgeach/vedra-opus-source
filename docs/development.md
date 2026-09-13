# Development Guide

## Prerequisites

- Node.js 18 or higher
- npm or yarn
- PostgreSQL (optional, SQLite for development)
- Git

## Getting Started

### 1. Clone Repository
```bash
git clone <repository-url>
cd Project-Eloquent
```

### 2. Install Dependencies

#### Frontend
```bash
cd frontend
npm install
```

#### Backend
```bash
cd backend
npm install
```

### 3. Environment Setup

Create `.env` file in backend directory:
```env
PORT=3001
DATABASE_URL=postgresql://user:password@localhost:5432/project_eloquent
JWT_SECRET=your-secret-key
```

### 4. Start Development

#### Frontend (Terminal 1)
```bash
cd frontend
npm run dev
```

#### Backend (Terminal 2)
```bash
cd backend
npm run dev
```

## Project Structure

### Frontend (`/frontend`)
- `src/` - React source code
  - `components/` - Reusable UI components
  - `pages/` - Route components
  - `hooks/` - Custom React hooks
  - `utils/` - Utility functions
  - `types/` - TypeScript type definitions
  - `services/` - API service functions

### Backend (`/backend`)
- `src/` - Node.js source code
  - `routes/` - API route handlers
  - `controllers/` - Business logic
  - `models/` - Database models
  - `middleware/` - Custom middleware
  - `utils/` - Utility functions

### Shared (`/shared`)
- `types.ts` - TypeScript interfaces
- `scorm-manifest.ts` - SCORM templates
- `xapi-statements.ts` - xAPI templates

## Development Workflow

### 1. Create Feature Branch
```bash
git checkout -b feature/feature-name
```

### 2. Make Changes
- Write code following TypeScript best practices
- Add tests for new functionality
- Update documentation as needed

### 3. Commit Changes
```bash
git add .
git commit -m "feat: add new feature"
```

### 4. Push and Create PR
```bash
git push origin feature/feature-name
```

## Testing

### Frontend Tests
```bash
cd frontend
npm test
```

### Backend Tests
```bash
cd backend
npm test
```

## Building for Production

### Frontend
```bash
cd frontend
npm run build
```

### Backend
```bash
cd backend
npm run build
```

## SCORM/xAPI Development

### SCORM Package Generation
- Use templates in `shared/scorm-manifest.ts`
- Implement SCORM API in frontend
- Test with SCORM Cloud or similar LMS

### xAPI Implementation
- Use templates in `shared/xapi-statements.ts`
- Implement xAPI statement builder
- Test with Activity Profile API

## Code Quality

### Linting
```bash
# Frontend
cd frontend
npm run lint

# Backend
cd backend
npm run lint
```

### Type Checking
```bash
# Frontend
cd frontend
npx tsc --noEmit

# Backend
cd backend
npx tsc --noEmit
```

## Deployment

### Frontend
- Build static files
- Deploy to Vercel, Netlify, or similar

### Backend
- Build TypeScript
- Deploy to Railway, Render, or similar
- Set environment variables

## Resources

- [React Documentation](https://react.dev/)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [Node.js Documentation](https://nodejs.org/en/docs/)
- [SCORM Specification](https://scorm.com/scorm-explained/)
- [xAPI Specification](https://adlnet.gov/projects/xapi/)