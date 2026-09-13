// SCORM Manifest Template

export const scormManifestTemplate = {
  metadata: {
    schema: 'ADL SCORM',
    schemaversion: '1.2',
    scormversion: '1.2'
  },
  organizations: {
    organization: {
      identifier: 'org_1',
      title: 'Course Title',
      item: {
        identifier: 'item_1',
        identifierref: 'res_1',
        title: 'Lesson 1'
      }
    }
  },
  resources: {
    resource: {
      identifier: 'res_1',
      type: 'webcontent',
      scormtype: 'sco',
      href: 'index.html'
    }
  }
};

export const scorm2004ManifestTemplate = {
  metadata: {
    schema: 'ADL SCORM',
    schemaversion: '2004 4th Edition'
  },
  organizations: {
    organization: {
      identifier: 'org_1',
      title: 'Course Title',
      item: {
        identifier: 'item_1',
        identifierref: 'res_1',
        title: 'Lesson 1',
        children: {
          item: {
            identifier: 'item_2',
            identifierref: 'res_2',
            title: 'Quiz'
          }
        }
      }
    }
  },
  resources: {
    resource: [
      {
        identifier: 'res_1',
        type: 'webcontent',
        scormtype: 'sco',
        href: 'index.html'
      },
      {
        identifier: 'res_2',
        type: 'webcontent',
        scormtype: 'sco',
        href: 'quiz.html'
      }
    ]
  }
};