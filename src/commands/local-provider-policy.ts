import { normalizeProviderId } from "../agents/model-selection.js";
import type { OpenClawConfig } from "../config/config.js";

export const LOCAL_INFERENCE_PROVIDER_IDS = ["lmstudio", "ollama"] as const;
export const LOCAL_AUTH_CHOICES = ["lmstudio", "ollama"] as const;

const LOCAL_INFERENCE_PROVIDER_SET = new Set(
  LOCAL_INFERENCE_PROVIDER_IDS.map((provider) => normalizeProviderId(provider)),
);

export function isLocalInferenceProvider(provider: string | undefined): boolean {
  if (!provider) {
    return false;
  }
  return LOCAL_INFERENCE_PROVIDER_SET.has(normalizeProviderId(provider));
}

export function filterLocalInferenceProviders<T extends { id: string }>(providers: T[]): T[] {
  return providers.filter((provider) => isLocalInferenceProvider(provider.id));
}

export function filterConfigToLocalInferenceProviders(
  cfg: OpenClawConfig | undefined,
): OpenClawConfig | undefined {
  if (!cfg?.models?.providers) {
    return cfg;
  }

  const nextProviders = Object.fromEntries(
    Object.entries(cfg.models.providers).filter(([providerId]) =>
      isLocalInferenceProvider(providerId),
    ),
  );

  return {
    ...cfg,
    models: {
      ...cfg.models,
      providers: nextProviders,
    },
  };
}

export function isExplicitLocalAuthChoice(choice: string | undefined): boolean {
  if (!choice) {
    return false;
  }
  const normalized = choice.trim().toLowerCase();
  return LOCAL_AUTH_CHOICES.some((candidate) => candidate === normalized);
}
