import type { AuthProfileStore } from "../agents/auth-profiles.js";
import type { OpenClawConfig } from "../config/config.js";
import { resolveProviderWizardOptions } from "../plugins/provider-wizard.js";
import type { AuthChoice, AuthChoiceGroupId } from "./onboard-types.js";

export type { AuthChoiceGroupId };

export type AuthChoiceOption = {
  value: AuthChoice;
  label: string;
  hint?: string;
};
export type AuthChoiceGroup = {
  value: AuthChoiceGroupId;
  label: string;
  hint?: string;
  options: AuthChoiceOption[];
};

const AUTH_CHOICE_GROUP_DEFS: ReadonlyArray<{
  value: AuthChoiceGroupId;
  label: string;
  hint?: string;
  choices: AuthChoice[];
}> = [
  {
    value: "lmstudio",
    label: "LM Studio",
    hint: "Local OpenAI-compatible server",
    choices: ["lmstudio"],
  },
];

const BASE_AUTH_CHOICE_OPTIONS: ReadonlyArray<AuthChoiceOption> = [
  {
    value: "lmstudio",
    label: "LM Studio",
    hint: "OpenAI-compatible local server on http://127.0.0.1:1234/v1",
  },
];

function resolveDynamicProviderCliChoices(params?: {
  config?: OpenClawConfig;
  workspaceDir?: string;
  env?: NodeJS.ProcessEnv;
}): string[] {
  return [...new Set(resolveProviderWizardOptions(params ?? {}).map((option) => option.value))];
}

export function formatAuthChoiceChoicesForCli(params?: {
  includeSkip?: boolean;
  includeLegacyAliases?: boolean;
  config?: OpenClawConfig;
  workspaceDir?: string;
  env?: NodeJS.ProcessEnv;
}): string {
  const includeSkip = params?.includeSkip ?? true;
  const values = [
    ...BASE_AUTH_CHOICE_OPTIONS.map((opt) => opt.value),
    ...resolveDynamicProviderCliChoices(params),
  ];

  if (includeSkip) {
    values.push("skip");
  }

  return values.join("|");
}

export function buildAuthChoiceOptions(params: {
  store: AuthProfileStore;
  includeSkip: boolean;
  config?: OpenClawConfig;
  workspaceDir?: string;
  env?: NodeJS.ProcessEnv;
}): AuthChoiceOption[] {
  void params.store;
  const options: AuthChoiceOption[] = [...BASE_AUTH_CHOICE_OPTIONS];
  const seen = new Set(options.map((option) => option.value));

  for (const option of resolveProviderWizardOptions({
    config: params.config,
    workspaceDir: params.workspaceDir,
    env: params.env,
  })) {
    if (seen.has(option.value as AuthChoice)) {
      continue;
    }
    options.push({
      value: option.value as AuthChoice,
      label: option.label,
      hint: option.hint,
    });
    seen.add(option.value as AuthChoice);
  }

  if (params.includeSkip) {
    options.push({ value: "skip", label: "Skip for now" });
  }

  return options;
}

export function buildAuthChoiceGroups(params: {
  store: AuthProfileStore;
  includeSkip: boolean;
  config?: OpenClawConfig;
  workspaceDir?: string;
  env?: NodeJS.ProcessEnv;
}): {
  groups: AuthChoiceGroup[];
  skipOption?: AuthChoiceOption;
} {
  const options = buildAuthChoiceOptions({
    ...params,
    includeSkip: false,
  });
  const optionByValue = new Map<AuthChoice, AuthChoiceOption>(
    options.map((opt) => [opt.value, opt]),
  );

  const groups: AuthChoiceGroup[] = AUTH_CHOICE_GROUP_DEFS.map((group) => ({
    ...group,
    options: group.choices
      .map((choice) => optionByValue.get(choice))
      .filter((opt): opt is AuthChoiceOption => Boolean(opt)),
  }));
  const staticGroupIds = new Set(groups.map((group) => group.value));

  for (const option of resolveProviderWizardOptions({
    config: params.config,
    workspaceDir: params.workspaceDir,
    env: params.env,
  })) {
    const existing = groups.find((group) => group.value === option.groupId);
    const nextOption = optionByValue.get(option.value as AuthChoice) ?? {
      value: option.value as AuthChoice,
      label: option.label,
      hint: option.hint,
    };
    if (existing) {
      if (!existing.options.some((candidate) => candidate.value === nextOption.value)) {
        existing.options.push(nextOption);
      }
      continue;
    }
    if (staticGroupIds.has(option.groupId as AuthChoiceGroupId)) {
      continue;
    }
    groups.push({
      value: option.groupId as AuthChoiceGroupId,
      label: option.groupLabel,
      hint: option.groupHint,
      options: [nextOption],
    });
    staticGroupIds.add(option.groupId as AuthChoiceGroupId);
  }

  const skipOption = params.includeSkip
    ? ({ value: "skip", label: "Skip for now" } satisfies AuthChoiceOption)
    : undefined;

  return { groups, skipOption };
}
