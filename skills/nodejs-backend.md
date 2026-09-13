# Node.js Backend Development Skill

## Overview
This skill covers Node.js backend development with Express/Fastify and TypeScript.

## Key Concepts
1. **Project Setup**
   - Use TypeScript with strict mode
   - Set up Express or Fastify server
   - Configure environment variables

2. **Project Structure**
   ```
   src/
   ├── routes/          # API routes
   ├── controllers/     # Route handlers
   ├── services/        # Business logic
   ├── models/          # Database models
   ├── middleware/       # Custom middleware
   ├── utils/           # Utility functions
   └── types/           # TypeScript types
   ```

3. **API Design**
   - RESTful API design principles
   - Proper HTTP methods and status codes
   - Input validation with Joi/Zod
   - Error handling middleware

4. **Database Integration**
   - Use Prisma or TypeORM for ORM
   - Database migrations
   - Connection pooling
   - Query optimization

5. **Security**
   - Authentication with JWT
   - Authorization middleware
   - Rate limiting
   - CORS configuration
   - Input sanitization

6. **Tools**
   - Nodemon for development
   - TypeScript compiler
   - ESLint + Prettier
   - Jest for testing

## Commands
```bash
# Initialize Node.js project
npm init -y

# Install dependencies
npm install express fastify typescript ts-node @types/node @types/express

# Start development
npm run dev

# Build for production
npm run build

# Run tests
npm test
```

## Common Patterns
- MVC architecture
- Repository pattern for data access
- Service layer for business logic
- Middleware chain for request processing