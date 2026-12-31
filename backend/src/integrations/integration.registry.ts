import type {
  IntegrationProvider,
  IntegrationProviderId,
} from './integration.types.js';

export class IntegrationProviderRegistry {
  private readonly providers = new Map<IntegrationProviderId, IntegrationProvider>();

  constructor(providers: readonly IntegrationProvider[] = []) {
    for (const provider of providers) {
      this.register(provider);
    }
  }

  register(provider: IntegrationProvider): void {
    if (this.providers.has(provider.provider)) {
      throw new Error(`Integration provider "${provider.provider}" is already registered`);
    }
    this.providers.set(provider.provider, provider);
  }

  get(providerId: IntegrationProviderId): IntegrationProvider {
    const provider = this.providers.get(providerId);
    if (!provider) {
      throw new Error(`Integration provider "${providerId}" is not registered`);
    }
    return provider;
  }
}
