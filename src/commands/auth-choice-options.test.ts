import { describe, expect, it, vi } from "vitest";
import type { AuthProfileStore } from "../agents/auth-profiles.js";
import type { ProviderWizardOption } from "../plugins/provider-wizard.js";
import {
  buildAuthChoiceGroups,
  buildAuthChoiceOptions,
  formatAuthChoiceChoicesForCli,
} from "./auth-choice-options.js";

const resolveProviderWizardOptions = vi.hoisted(() =>
  vi.fn<() => ProviderWizardOption[]>(() => []),
);
vi.mock("../plugins/provider-wizard.js", () => ({
  resolveProviderWizardOptions,
}));

const EMPTY_STORE: AuthProfileStore = { version: 1, profiles: {} };

describe("buildAuthChoiceOptions", () => {
  it("only includes local auth choices", () => {
    resolveProviderWizardOptions.mockReturnValue([
      {
        value: "ollama",
        label: "Ollama",
        hint: "Local models",
        groupId: "ollama",
        groupLabel: "Ollama",
      },
      {
        value: "vllm",
        label: "vLLM",
        hint: "Should be filtered before reaching here",
        groupId: "vllm",
        groupLabel: "vLLM",
      },
    ]);

    const options = buildAuthChoiceOptions({
      store: EMPTY_STORE,
      includeSkip: false,
    });

    expect(options.some((option) => option.value === "lmstudio")).toBe(true);
    expect(options.some((option) => option.value === "ollama")).toBe(true);
    expect(options.some((option) => option.value === "openai-api-key")).toBe(false);
  });

  it("builds cli help choices from the local catalog", () => {
    resolveProviderWizardOptions.mockReturnValue([
      {
        value: "ollama",
        label: "Ollama",
        groupId: "ollama",
        groupLabel: "Ollama",
      },
    ]);

    expect(
      formatAuthChoiceChoicesForCli({
        includeLegacyAliases: false,
        includeSkip: true,
      }).split("|"),
    ).toEqual(["lmstudio", "ollama", "skip"]);
  });

  it("shows LM Studio and Ollama in grouped provider selection", () => {
    resolveProviderWizardOptions.mockReturnValue([
      {
        value: "ollama",
        label: "Ollama",
        hint: "Local models",
        groupId: "ollama",
        groupLabel: "Ollama",
      },
    ]);

    const { groups } = buildAuthChoiceGroups({
      store: EMPTY_STORE,
      includeSkip: false,
    });

    expect(groups.find((group) => group.value === "lmstudio")?.options[0]?.value).toBe("lmstudio");
    expect(groups.find((group) => group.value === "ollama")?.options[0]?.value).toBe("ollama");
  });
});
