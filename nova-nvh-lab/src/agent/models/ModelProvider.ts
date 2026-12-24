import type { ModelProviderInfo } from "../types.ts";

export interface ModelRequest {
  system: string;
  user: string;
  untrustedContext: string[];
}

export interface ModelResponse {
  text: string;
  providerId: string;
  locality: ModelProviderInfo["locality"];
}

export interface ModelProvider {
  info(): ModelProviderInfo;
  generate(request: ModelRequest): Promise<ModelResponse>;
}

export class LocalDeterministicProvider implements ModelProvider {
  info(): ModelProviderInfo {
    return {
      id: "local-deterministic",
      label: "Local deterministic engineering engine",
      locality: "local_deterministic",
      available: true,
      reason: "Always available. Uses local rules, calculations and stored evidence. No language model is loaded.",
    };
  }

  async generate(request: ModelRequest): Promise<ModelResponse> {
    return {
      text: request.user,
      providerId: "local-deterministic",
      locality: "local_deterministic",
    };
  }
}

export class UnavailableModelProvider implements ModelProvider {
  constructor(
    private readonly id: string,
    private readonly label: string,
    private readonly locality: ModelProviderInfo["locality"],
    private readonly reason: string,
  ) {}

  info(): ModelProviderInfo {
    return { id: this.id, label: this.label, locality: this.locality, available: false, reason: this.reason };
  }

  async generate(): Promise<ModelResponse> {
    throw new Error(this.reason);
  }
}

export class ModelRouter {
  constructor(private readonly providers: ModelProvider[]) {}

  list(): ModelProviderInfo[] {
    return this.providers.map((p) => p.info());
  }

  select(): ModelProvider {
    const local = this.providers.find((p) => p.info().available && p.info().locality !== "cloud");
    if (local) return local;
    const deterministic = this.providers.find((p) => p.info().id === "local-deterministic");
    if (!deterministic) throw new Error("No model provider is available.");
    return deterministic;
  }
}

export function createDefaultModelRouter(): ModelRouter {
  return new ModelRouter([
    new LocalDeterministicProvider(),
    new UnavailableModelProvider(
      "on-device-llm",
      "On-device language model",
      "on_device",
      "No local language model is installed or loaded. This candidate does not claim on-device LLM operation.",
    ),
    new UnavailableModelProvider(
      "ollama",
      "Ollama",
      "on_device",
      "Ollama is not configured.",
    ),
    new UnavailableModelProvider("gemini", "Google Gemini", "cloud", "Cloud Gemini is disabled until the owner enables it and credentials are stored off-frontend."),
    new UnavailableModelProvider("openai", "OpenAI", "cloud", "Cloud OpenAI is disabled until the owner enables it and credentials are stored off-frontend."),
    new UnavailableModelProvider("xai-grok", "xAI Grok", "cloud", "Cloud Grok is disabled until the owner enables it and credentials are stored off-frontend."),
  ]);
}
