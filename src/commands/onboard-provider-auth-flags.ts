import type { AuthChoice } from "./onboard-types.js";

export type OnboardProviderAuthFlag = {
  optionKey: never;
  authChoice: AuthChoice;
  cliFlag: `--${string}`;
  cliOption: `--${string} <key>`;
  description: string;
};

// This fork removes hosted inference onboarding flags. Local providers are configured
// through the Ollama plugin wizard or the built-in LM Studio flow.
export const ONBOARD_PROVIDER_AUTH_FLAGS: ReadonlyArray<OnboardProviderAuthFlag> = [];
