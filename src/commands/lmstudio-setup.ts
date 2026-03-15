import { parseModelRef } from "../agents/model-selection.js";
import type { OpenClawConfig } from "../config/config.js";
import type { RuntimeEnv } from "../runtime.js";
import type { WizardPrompter } from "../wizard/prompts.js";
import {
  applyProviderDefaultModel,
  SELF_HOSTED_DEFAULT_CONTEXT_WINDOW,
  SELF_HOSTED_DEFAULT_COST,
  SELF_HOSTED_DEFAULT_MAX_TOKENS,
} from "./self-hosted-provider-setup.js";

const LMSTUDIO_DEFAULT_BASE_URL = "http://127.0.0.1:1234/v1";
const LMSTUDIO_DEFAULT_API_KEY = "lmstudio";
const LMSTUDIO_PROVIDER_ID = "lmstudio";

type LmStudioModelListResponse = {
  data?: Array<{
    id?: string;
    object?: string;
  }>;
};

function normalizeLmStudioBaseUrl(value: string | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed) {
    return LMSTUDIO_DEFAULT_BASE_URL;
  }
  return trimmed.replace(/\/+$/, "");
}

async function fetchLmStudioModelIds(baseUrl: string): Promise<string[]> {
  try {
    const response = await fetch(`${baseUrl}/models`, {
      headers: {
        Authorization: `Bearer ${LMSTUDIO_DEFAULT_API_KEY}`,
      },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      return [];
    }
    const json = (await response.json()) as LmStudioModelListResponse;
    return (json.data ?? [])
      .map((entry) => String(entry.id ?? "").trim())
      .filter((id) => id.length > 0);
  } catch {
    return [];
  }
}

function buildLmStudioProviderConfig(params: {
  cfg: OpenClawConfig;
  baseUrl: string;
  modelId: string;
}): OpenClawConfig {
  return {
    ...params.cfg,
    models: {
      ...params.cfg.models,
      mode: params.cfg.models?.mode ?? "merge",
      providers: {
        ...params.cfg.models?.providers,
        [LMSTUDIO_PROVIDER_ID]: {
          baseUrl: params.baseUrl,
          apiKey: LMSTUDIO_DEFAULT_API_KEY,
          api: "openai-responses",
          models: [
            {
              id: params.modelId,
              name: params.modelId,
              reasoning: true,
              input: ["text"],
              cost: SELF_HOSTED_DEFAULT_COST,
              contextWindow: SELF_HOSTED_DEFAULT_CONTEXT_WINDOW,
              maxTokens: SELF_HOSTED_DEFAULT_MAX_TOKENS,
            },
          ],
        },
      },
    },
  };
}

async function promptLmStudioModel(params: {
  prompter: WizardPrompter;
  baseUrl: string;
}): Promise<string> {
  const discoveredIds = await fetchLmStudioModelIds(params.baseUrl);
  if (discoveredIds.length === 1) {
    return discoveredIds[0]!;
  }
  if (discoveredIds.length > 1) {
    return String(
      await params.prompter.select({
        message: "LM Studio model",
        options: discoveredIds.map((id) => ({ value: id, label: id })),
      }),
    );
  }
  return String(
    await params.prompter.text({
      message: "LM Studio model",
      placeholder: "gpt-oss-20b",
      validate: (value) => (value?.trim() ? undefined : "Required"),
    }),
  ).trim();
}

export async function configureLmStudio(params: {
  config: OpenClawConfig;
  prompter: WizardPrompter;
  runtime: RuntimeEnv;
  setDefaultModel: boolean;
}): Promise<{ config: OpenClawConfig; defaultModel?: string }> {
  const baseUrl = normalizeLmStudioBaseUrl(
    params.config.models?.providers?.lmstudio?.baseUrl ?? LMSTUDIO_DEFAULT_BASE_URL,
  );
  const baseUrlInput = await params.prompter.text({
    message: "LM Studio base URL",
    initialValue: baseUrl,
    placeholder: LMSTUDIO_DEFAULT_BASE_URL,
    validate: (value) => (value?.trim() ? undefined : "Required"),
  });
  const normalizedBaseUrl = normalizeLmStudioBaseUrl(String(baseUrlInput ?? ""));
  const modelId = await promptLmStudioModel({
    prompter: params.prompter,
    baseUrl: normalizedBaseUrl,
  });
  const modelRef = `${LMSTUDIO_PROVIDER_ID}/${modelId}`;
  let nextConfig = buildLmStudioProviderConfig({
    cfg: params.config,
    baseUrl: normalizedBaseUrl,
    modelId,
  });
  if (params.setDefaultModel) {
    nextConfig = applyProviderDefaultModel(nextConfig, modelRef);
  }
  params.runtime.log(`Configured LM Studio model ${modelRef}`);
  return { config: nextConfig, defaultModel: modelRef };
}

export async function configureLmStudioNonInteractive(params: {
  config: OpenClawConfig;
  opts: { customBaseUrl?: string; customModelId?: string };
  runtime: RuntimeEnv;
}): Promise<OpenClawConfig | null> {
  const baseUrl = normalizeLmStudioBaseUrl(params.opts.customBaseUrl);
  const modelId = params.opts.customModelId?.trim();
  if (!modelId) {
    params.runtime.error(
      'Missing --custom-model-id for --auth-choice lmstudio. Pass the model id exposed by the LM Studio server.',
    );
    params.runtime.exit(1);
    return null;
  }
  return applyProviderDefaultModel(
    buildLmStudioProviderConfig({
      cfg: params.config,
      baseUrl,
      modelId,
    }),
    `${LMSTUDIO_PROVIDER_ID}/${modelId}`,
  );
}

export function isLmStudioModelRef(modelRef: string | undefined): boolean {
  const parsed = modelRef ? parseModelRef(modelRef, LMSTUDIO_PROVIDER_ID) : null;
  return parsed?.provider === LMSTUDIO_PROVIDER_ID;
}
