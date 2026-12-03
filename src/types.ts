import type { HassEntities, HassConfig, Auth, Connection, HassServices } from 'home-assistant-js-websocket';
import type { LovelaceCardConfig } from './lovelace';

export type { LovelaceCardConfig };

/** Subset of HA's `hass` object that cards rely on. Extend as needed; not a promised HA API. */
export interface HomeAssistant {
  auth: Auth;
  connection: Connection;
  states: HassEntities;
  services: HassServices;
  config: HassConfig;
  language: string;
  themes: { darkMode?: boolean } & Record<string, unknown>;
  callService(
    domain: string,
    service: string,
    data?: Record<string, unknown>,
    target?: Record<string, unknown>,
  ): Promise<unknown>;
  callWS<T>(msg: { type: string } & Record<string, unknown>): Promise<T>;
  formatEntityState?(stateObj: unknown, state?: string): string;
  formatEntityName?(stateObj: unknown, ...args: unknown[]): string;
  localize(key: string, ...args: unknown[]): string;
}

/** `hass.locale` fields this card reads. `currency` is read for parity with the original card. */
export interface HassLocale {
  language?: string;
  currency?: string;
}

/**
 * One entry of the `bills` attribute on the Utilities Email Tracker sensor.
 * Values are parsed from email subjects, sender names and PDF text, so they are untrusted.
 * The alternate spellings (provider_name, providerName, account, accountNumber, billing_period)
 * are not produced by the integration today but have always been accepted by the card.
 */
export interface UtilityBill {
  id?: string | null;
  provider?: string | null;
  provider_name?: string | null;
  providerName?: string | null;
  from?: string | null;
  from_address?: string | null;
  subject?: string | null;
  received?: string | null;
  amount_due?: string | null;
  amount_due_value?: number | null;
  due_date?: string | null;
  due_date_iso?: string | null;
  billing_date?: string | null;
  billing_date_iso?: string | null;
  billing_period?: string | null;
  account_number?: string | null;
  account?: string | null;
  accountNumber?: string | null;
  status?: string | null;
  snippet?: string | null;
  service_address?: string | null;
}

export type BillField = 'amount_due' | 'due_date' | 'account' | 'billing_period';

/** Config as written by the user (YAML or editor). */
export interface UtilitiesEmailTrackerCardConfig extends LovelaceCardConfig {
  entity: string;
  title?: string;
  provider?: string;
  bill_index?: number | string | null;
  fields?: string | string[] | null;
  display_fields?: string | string[] | null;
}

/** Config after setConfig() normalisation. */
export interface NormalizedCardConfig {
  title?: string;
  provider?: string;
  entity: string;
  bill_index?: number;
  fields?: BillField[];
}
