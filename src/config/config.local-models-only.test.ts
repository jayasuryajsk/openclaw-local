import { describe, expect, it } from "vitest";
import { validateConfigObject } from "./config.js";

describe("local-only model validation", () => {
  it("rejects hosted primary models", () => {
    const result = validateConfigObject({
      agents: {
        defaults: {
          model: { primary: "openai/gpt-5.4" },
        },
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: "agents.defaults.model.primary",
          }),
        ]),
      );
    }
  });

  it("rejects hosted fallback models", () => {
    const result = validateConfigObject({
      agents: {
        defaults: {
          model: {
            primary: "ollama/gpt-oss:20b",
            fallbacks: ["anthropic/claude-opus-4-6"],
          },
        },
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: "agents.defaults.model.fallbacks.0",
          }),
        ]),
      );
    }
  });

  it("rejects hosted provider config entries", () => {
    const result = validateConfigObject({
      models: {
        providers: {
          openai: {
            apiKey: "sk-test",
            api: "openai-responses",
            models: [{ id: "gpt-5.4" }],
          },
        },
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: "models.providers.openai",
          }),
        ]),
      );
    }
  });

  it("accepts Ollama and LM Studio models", () => {
    const result = validateConfigObject({
      models: {
        providers: {
          lmstudio: {
            baseUrl: "http://127.0.0.1:1234/v1",
            apiKey: "lmstudio",
            api: "openai-responses",
            models: [
              {
                id: "gpt-oss-20b",
                name: "GPT-OSS 20B",
                reasoning: true,
                input: ["text"],
                cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
                contextWindow: 131072,
                maxTokens: 8192,
              },
            ],
          },
          ollama: {
            baseUrl: "http://127.0.0.1:11434",
            apiKey: "ollama-local",
            api: "ollama",
            models: [{ id: "glm-4.7-flash" }],
          },
        },
      },
      agents: {
        defaults: {
          model: {
            primary: "ollama/glm-4.7-flash",
            fallbacks: ["lmstudio/gpt-oss-20b"],
          },
        },
      },
    });

    expect(result.ok).toBe(true);
  });
});
