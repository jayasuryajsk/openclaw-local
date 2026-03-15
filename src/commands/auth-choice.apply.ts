import type { OpenClawConfig } from "../config/config.js";
import type { RuntimeEnv } from "../runtime.js";
import type { WizardPrompter } from "../wizard/prompts.js";
import { isExplicitLocalAuthChoice } from "./local-provider-policy.js";
import { configureLmStudio } from "./lmstudio-setup.js";
import { applyAuthChoiceLoadedPluginProvider } from "./auth-choice.apply.plugin-provider.js";
import type { AuthChoice, OnboardOptions } from "./onboard-types.js";

export type ApplyAuthChoiceParams = {
  authChoice: AuthChoice;
  config: OpenClawConfig;
  prompter: WizardPrompter;
  runtime: RuntimeEnv;
  agentDir?: string;
  setDefaultModel: boolean;
  agentId?: string;
  opts?: Partial<OnboardOptions>;
};

export type ApplyAuthChoiceResult = {
  config: OpenClawConfig;
  agentModelOverride?: string;
};

async function applyAuthChoiceLmStudio(
  params: ApplyAuthChoiceParams,
): Promise<ApplyAuthChoiceResult | null> {
  if (params.authChoice !== "lmstudio") {
    return null;
  }
  const result = await configureLmStudio({
    config: params.config,
    prompter: params.prompter,
    runtime: params.runtime,
    setDefaultModel: params.setDefaultModel,
  });
  return {
    config: result.config,
    agentModelOverride: params.setDefaultModel ? undefined : result.defaultModel,
  };
}

export async function applyAuthChoice(
  params: ApplyAuthChoiceParams,
): Promise<ApplyAuthChoiceResult> {
  const handlers: Array<(p: ApplyAuthChoiceParams) => Promise<ApplyAuthChoiceResult | null>> = [
    applyAuthChoiceLoadedPluginProvider,
    applyAuthChoiceLmStudio,
  ];

  for (const handler of handlers) {
    const result = await handler(params);
    if (result) {
      return result;
    }
  }

  if (params.authChoice !== "skip" && !isExplicitLocalAuthChoice(params.authChoice)) {
    await params.prompter.note(
      `This OpenClaw fork only supports local inference providers. "${params.authChoice}" is not available.`,
      "Local models only",
    );
  }

  return { config: params.config };
}
