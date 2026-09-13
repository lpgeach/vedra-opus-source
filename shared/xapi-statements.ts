// xAPI Statement Templates

export interface xAPIActor {
  mbox?: string;
  name?: string;
  account?: {
    name: string;
    homePage: string;
  };
}

export interface xAPIVerb {
  id: string;
  display: Record<string, string>;
}

export interface xAPIObject {
  id: string;
  definition?: {
    name: Record<string, string>;
    description?: Record<string, string>;
    type: string;
    interactionType?: string;
  };
  definition?: {
    name: Record<string, string>;
    description?: Record<string, string>;
    type: string;
  };
}

export interface xAPIResult {
  score?: {
    scaled?: number;
    raw?: number;
    min?: number;
    max?: number;
  };
  success?: boolean;
  completion?: boolean;
  duration?: string;
  response?: string;
}

export interface xAPIContext {
  instructor?: xAPIActor;
  revision?: string;
  platform?: string;
  language?: string;
}

export interface xAPIStatement {
  actor: xAPIActor;
  verb: xAPIVerb;
  object: xAPIObject;
  result?: xAPIResult;
  context?: xAPIContext;
  timestamp?: string;
  id?: string;
  stored?: string;
  authority?: xAPIActor;
}

// Common Verbs
export const xAPIVerbs = {
  initialized: {
    id: 'http://adlnet.gov/expapi/verbs/initialized',
    display: { 'en-US': 'initialized' }
  },
  completed: {
    id: 'http://adlnet.gov/expapi/verbs/completed',
    display: { 'en-US': 'completed' }
  },
  passed: {
    id: 'http://adlnet.gov/expapi/verbs/passed',
    display: { 'en-US': 'passed' }
  },
  failed: {
    id: 'http://adlnet.gov/expapi/verbs/failed',
    display: { 'en-US': 'failed' }
  },
  experienced: {
    id: 'http://adlnet.gov/expapi/verbs/experienced',
    display: { 'en-US': 'experienced' }
  },
  attempted: {
    id: 'http://adlnet.gov/expapi/verbs/attempted',
    display: { 'en-US': 'attempted' }
  },
  answered: {
    id: 'http://adlnet.gov/expapi/verbs/answered',
    display: { 'en-US': 'answered' }
  }
};

// Common Activity Types
export const xAPIActivityTypes = {
  course: 'http://adlnet.gov/expapi/activities/course',
  module: 'http://adlnet.gov/expapi/activities/module',
  lesson: 'http://adlnet.gov/expapi/activities/lesson',
  assessment: 'http://adlnet.gov/expapi/activities/assessment',
  interaction: 'http://adlnet.gov/expapi/activities/interaction'
};