// Violation fixture for shell-session-no-claude-ui — the StatusBar sits outside the shell gate.
// Every other branch of the rule is satisfied below.
declare function isClaudeCode(p: string | undefined | null): boolean;
declare function hasModelPickerPopup(p: string | undefined | null): boolean;
declare const isShellSession: boolean, sessionId: string, model: string, modelPickerOpen: boolean, currentSession: any;
declare const ChatInputBar: any, StatusBar: any, ModelPickerPopup: any, PreferencesPopup: any;
export const Bottom = () => (
  <div>
    {!isShellSession && (<>
    <ChatInputBar sessionId={sessionId} />
    </>)}
    <StatusBar model={model} />
  </div>
);
export const Picker = () => <ModelPickerPopup open={modelPickerOpen && hasModelPickerPopup(currentSession?.provider)} />;
export const Prefs = () => <PreferencesPopup showAdvanced={isClaudeCode(currentSession?.provider)} />;
export const toastFor = (command: string) => `${command} isn't available in a terminal session — it's a Claude Code command.`;
