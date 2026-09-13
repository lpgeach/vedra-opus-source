# Project Eloquent

A lightweight, web-based eLearning authoring tool for creating interactive courses with SCORM/xAPI output.

## Features

- **Content Editor**: Drag-and-drop interface for creating interactive content
- **SCORM Support**: Export to SCORM 1.2 and SCORM 2004
- **xAPI Support**: Export to xAPI (Tin Can API) format
- **Cross-Platform**: Works on Mac, PC, and Linux
- **Modern UI**: Clean, intuitive interface

## Tech Stack

- **Frontend**: React + TypeScript + Vite
- **Backend**: Node.js + Express + TypeScript
- **Database**: PostgreSQL (or SQLite for development)
- **SCORM/xAPI**: Custom implementation

## Project Structure

```
Project-Eloquent/
├── frontend/          # React frontend application
│   ├── src/           # Source code
│   ├── package.json   # Dependencies
│   ├── tsconfig.json  # TypeScript config
│   └── vite.config.ts # Vite config
├── backend/           # Node.js backend API
│   ├── src/           # Source code
│   ├── package.json   # Dependencies
│   └── tsconfig.json  # TypeScript config
├── shared/            # Shared types and utilities
│   ├── types.ts       # TypeScript interfaces
│   ├── scorm-manifest.ts # SCORM templates
│   ├── xapi-statements.ts # xAPI templates
│   └── package.json   # Package config
├── skills/            # Development skills documentation
├── docs/              # Project documentation
├── log.md             # Development log
└── README.md          # This file
```

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn
- PostgreSQL (optional, SQLite for development)

### Installation
```bash
# Clone repository
git clone <repository-url>

# Install frontend dependencies
cd frontend
npm install

# Install backend dependencies
cd ../backend
npm install

# Start development servers
# Terminal 1 (frontend)
cd frontend
npm run dev

# Terminal 2 (backend)
cd backend
npm run dev
```

## Development

See `log.md` for development progress and `skills/` for technical documentation.

## License

MIT