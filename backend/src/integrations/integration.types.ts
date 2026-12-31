export type IntegrationProviderId = 'google_calendar' | 'github';

export interface ActivityWindow {
  from: Date;
  to: Date;
}

export interface IntegrationCredentials {
  accessToken: string;
}

interface ActivityEventBase {
  externalId: string;
  title: string;
  url?: string;
}

export interface CalendarActivityEvent extends ActivityEventBase {
  provider: 'google_calendar';
  startsAt: Date;
  endsAt: Date;
}

export interface CodeActivityEvent extends ActivityEventBase {
  provider: 'github';
  occurredAt: Date;
}

export type ActivityEvent = CalendarActivityEvent | CodeActivityEvent;

export interface CalendarProvider {
  readonly provider: 'google_calendar';
  fetchEvents(
    credentials: IntegrationCredentials,
    window: ActivityWindow,
  ): Promise<CalendarActivityEvent[]>;
}

export interface CodeProvider {
  readonly provider: 'github';
  fetchActivity(
    credentials: IntegrationCredentials,
    window: ActivityWindow,
  ): Promise<CodeActivityEvent[]>;
}

export type IntegrationProvider = CalendarProvider | CodeProvider;
