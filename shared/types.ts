// Shared types for Project Eloquent

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Course {
  id: string;
  userId: string;
  title: string;
  description?: string;
  status: 'draft' | 'published' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

export interface Module {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  orderIndex: number;
  createdAt: Date;
}

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  content?: LessonContent;
  type: 'text' | 'video' | 'quiz' | 'interactive';
  orderIndex: number;
  createdAt: Date;
}

export interface LessonContent {
  blocks: ContentBlock[];
  metadata?: Record<string, any>;
}

export interface ContentBlock {
  id: string;
  type: 'text' | 'image' | 'video' | 'quiz' | 'interactive';
  content: any;
  order: number;
}

export interface Quiz {
  id: string;
  lessonId: string;
  title: string;
  passingScore: number;
  maxAttempts?: number;
  questions: Question[];
  createdAt: Date;
}

export interface Question {
  id: string;
  quizId: string;
  type: 'multiple-choice' | 'true-false' | 'fill-blank' | 'essay';
  content: string;
  options?: string[];
  correctAnswer: any;
  points: number;
  order: number;
}

export interface Progress {
  id: string;
  userId: string;
  lessonId: string;
  status: 'not-started' | 'in-progress' | 'completed';
  score?: number;
  completedAt?: Date;
  createdAt: Date;
}

export interface SCORMPackage {
  id: string;
  courseId: string;
  version: '1.2' | '2004';
  filePath?: string;
  manifest?: any;
  createdAt: Date;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}