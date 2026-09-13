# Database Design Skill

## Overview
This skill covers database design and implementation for eLearning applications.

## Database Options

### 1. PostgreSQL
- **Pros**: ACID compliance, JSON support, full-text search
- **Cons**: More complex setup
- **Best for**: Production applications

### 2. SQLite
- **Pros**: Lightweight, file-based, zero configuration
- **Cons**: Limited concurrent access
- **Best for**: Development, small applications

### 3. MongoDB
- **Pros**: Flexible schema, horizontal scaling
- **Cons**: No ACID transactions
- **Best for**: Document-based data

## Schema Design

### Core Tables

#### Users
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Courses
```sql
CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(50) DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Modules
```sql
CREATE TABLE modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES courses(id),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Lessons
```sql
CREATE TABLE lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id UUID REFERENCES modules(id),
  title VARCHAR(255) NOT NULL,
  content JSONB,
  type VARCHAR(50) NOT NULL,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Quizzes
```sql
CREATE TABLE quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID REFERENCES lessons(id),
  title VARCHAR(255) NOT NULL,
  passing_score INTEGER DEFAULT 70,
  max_attempts INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Questions
```sql
CREATE TABLE questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID REFERENCES quizzes(id),
  type VARCHAR(50) NOT NULL,
  content JSONB NOT NULL,
  options JSONB,
  correct_answer JSONB,
  points INTEGER DEFAULT 1,
  order_index INTEGER NOT NULL
);
```

#### Progress
```sql
CREATE TABLE progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  lesson_id UUID REFERENCES lessons(id),
  status VARCHAR(50) DEFAULT 'not_started',
  score INTEGER,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### SCORM Packages
```sql
CREATE TABLE scorm_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES courses(id),
  version VARCHAR(10) NOT NULL,
  file_path VARCHAR(500),
  manifest JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## Relationships
```
Users 1:N Courses
Courses 1:N Modules
Modules 1:N Lessons
Lessons 1:N Quizzes
Quizzes 1:N Questions
Users 1:N Progress
Lessons 1:N Progress
Courses 1:N SCORM Packages
```

## Best Practices
1. Use UUIDs for primary keys
2. Add indexes on frequently queried columns
3. Use JSONB for flexible data structures
4. Implement soft deletes
5. Add created_at and updated_at timestamps
6. Use foreign key constraints
7. Implement proper indexing

## Tools
- **Prisma**: TypeScript ORM
- **TypeORM**: TypeScript ORM
- **dbmate**: Database migrations
- **pgAdmin**: PostgreSQL management
- **DBeaver**: Universal database tool