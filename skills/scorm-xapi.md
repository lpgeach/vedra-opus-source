# SCORM/xAPI Implementation Skill

## Overview
This skill covers implementing SCORM and xAPI standards for eLearning content.

## SCORM (Shareable Content Object Reference Model)

### SCORM 1.2 vs 2004
- **SCORM 1.2**: Older, simpler, widely supported
- **SCORM 2004**: Newer, supports sequencing, better data model

### Key Concepts
1. **Manifest File (imsmanifest.xml)**
   - Defines course structure
   - Contains metadata
   - Lists resources and organizations

2. **SCORM API**
   - `LMSInitialize()` - Initialize communication
   - `LMSGetValue()` - Get data model values
   - `LMSSetValue()` - Set data model values
   - `LMSCommit()` - Save data
   - `LMSFinish()` - End communication

3. **Data Model Elements**
   - `cmi.core.lesson_status` - Completion status
   - `cmi.core.score.raw` - Score
   - `cmi.core.session_time` - Time spent
   - `cmi.suspend_data` - Bookmark data

## xAPI (Experience API / Tin Can API)

### Key Concepts
1. **Statements**
   - Actor + Verb + Object + Result
   - JSON-LD format
   - RESTful API

2. **Verbs**
   - `completed`, `passed`, `failed`
   - `experienced`, `attempted`
   - Custom verbs

3. **Activity Types**
   - Course, module, lesson
   - Interactive content
   - Assessments

4. **State API**
   - Store learner progress
   - Resume functionality

## Implementation

### SCORM Package Generator
```javascript
// Example SCORM manifest structure
const manifest = {
  organizations: {
    organization: {
      title: "Course Title",
      item: {
        identifier: "item1",
        identifierref: "resource1",
        title: "Lesson 1"
      }
    }
  },
  resources: {
    resource: {
      identifier: "resource1",
      type: "webcontent",
      scormtype: "sco",
      href: "index.html"
    }
  }
};
```

### xAPI Statement Builder
```javascript
// Example xAPI statement
const statement = {
  actor: {
    mbox: "mailto:learner@example.com",
    name: "John Doe"
  },
  verb: {
    id: "http://adlnet.gov/expapi/verbs/completed",
    display: { "en-US": "completed" }
  },
  object: {
    id: "http://example.com/activity/course1",
    definition: {
      name: { "en-US": "Course 1" },
      type: "http://adlnet.gov/expapi/activities/course"
    }
  },
  result: {
    score: { scaled: 0.9, raw: 90, min: 0, max: 100 },
    success: true,
    completion: true
  }
};
```

## Tools
- `scorm-builder` - npm package for SCORM packaging
- `xapi-statement` - npm package for xAPI statements
- `ADL xAPI Statement Viewer` - for testing
- SCORM Cloud - for testing SCORM packages

## Best Practices
1. Test with multiple LMS platforms
2. Implement proper error handling
3. Use localStorage for offline support
4. Validate manifest files
5. Follow accessibility guidelines (WCAG)