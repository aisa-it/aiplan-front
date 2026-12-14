export const adminPanelSections = [
  { path: 'workspaces', name: 'admin-workspaces', title: 'workspaces' },
  { path: 'users', name: 'admin-users', title: 'users' },
  { path: 'feedbacks', name: 'admin-feedbacks', title: 'feedbacks' },
  { path: 'release-notes', name: 'admin-release-notes', title: 'releaseNotes' },
  { path: 'active-imports', name: 'admin-active-imports', title: 'activeImports' },
  { path: 'create-notification', name: 'admin-create-notification', title: 'createNotification' },
  { path: 'activities', name: 'admin-activities', title: 'activities' },
] as const;

export type AdminPanelSectionTitle = (typeof adminPanelSections)[number]['title'];
