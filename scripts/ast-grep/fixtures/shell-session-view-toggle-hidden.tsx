// Violation fixture for shell-session-view-toggle-hidden — the toggle is hidden
// only for native sessions; the full line lives only in this comment:
// const showToggle = isClaudeCode(activeSessionProvider);
declare const activeSessionProvider: string;
export const showToggle = activeSessionProvider !== 'native';
