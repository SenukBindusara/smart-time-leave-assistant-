import { IntegrationProviderRegistry } from './integration.registry.js';
import type { CalendarProvider, CodeProvider } from './integration.types.js';

describe('IntegrationProviderRegistry', () => {
  const calendarProvider: CalendarProvider = {
    provider: 'google_calendar',
    fetchEvents: async () => [],
  };
  const codeProvider: CodeProvider = {
    provider: 'github',
    fetchActivity: async () => [],
  };

  it('retrieves each registered provider by id', () => {
    const registry = new IntegrationProviderRegistry([calendarProvider, codeProvider]);

    expect(registry.get('google_calendar')).toBe(calendarProvider);
    expect(registry.get('github')).toBe(codeProvider);
  });

  it('rejects duplicate provider registrations', () => {
    const registry = new IntegrationProviderRegistry([calendarProvider]);

    expect(() => registry.register(calendarProvider)).toThrow(
      'Integration provider "google_calendar" is already registered',
    );
  });

  it('reports providers that have not been registered', () => {
    const registry = new IntegrationProviderRegistry([calendarProvider]);

    expect(() => registry.get('github')).toThrow(
      'Integration provider "github" is not registered',
    );
  });
});
