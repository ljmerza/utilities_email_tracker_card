import { LitElement, html, nothing } from 'lit';
import type { TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import { version } from '../package.json';
import {
  DEFAULT_FIELDS,
  FIELD_LABELS,
  VALID_FIELDS,
  collectBills,
  isBillField,
  normalizeFields,
  parseBillDate,
} from './bills';
import type { LovelaceGridOptions } from './lovelace';
import { cardStyles } from './styles';
import type {
  BillField,
  HassLocale,
  HomeAssistant,
  NormalizedCardConfig,
  UtilitiesEmailTrackerCardConfig,
  UtilityBill,
} from './types';

const CARD_TYPE = 'utilities-email-tracker-card';
const INTEGRATION_DOMAIN = 'utilities_email_tracker';

console.info(
  `%c UTILITIES-EMAIL-TRACKER-CARD %c v${version} `,
  'color:white;background:#4caf50',
  '',
);

window.customCards = window.customCards ?? [];
if (!window.customCards.some((card) => card.type === CARD_TYPE)) {
  window.customCards.push({
    type: CARD_TYPE,
    name: 'Utilities Email Tracker Card',
    description:
      'Display the most recent utility bill parsed by the Utilities Email Tracker integration.',
    preview: true,
    documentationURL: 'https://github.com/ljmerza/utilities_email_tracker_card',
  });
}

type HassWithLocale = HomeAssistant & { locale?: HassLocale };

interface FormSchemaItem {
  name: string;
  required?: boolean;
  selector: Record<string, unknown>;
}

const FORM_LABELS: Record<string, string> = {
  entity: 'Entity',
  title: 'Title',
  provider: 'Provider Filter',
  fields: 'Displayed Fields',
  bill_index: 'Bill Index',
};

const FORM_HELPERS: Record<string, string> = {
  entity: 'Select the Utilities Email Tracker sensor.',
  provider: 'Match by provider name (optional).',
  fields: 'Choose which bill details to show. Leave all unchecked to show every field.',
  bill_index: 'Select a specific bill (0 = newest). Leave blank to show all.',
};

export class UtilitiesEmailTrackerCard extends LitElement {
  @property({ attribute: false }) hass?: HassWithLocale;
  @state() private _config?: NormalizedCardConfig;

  static getConfigForm() {
    const schema: FormSchemaItem[] = [
      {
        name: 'entity',
        required: true,
        selector: { entity: { filter: { domain: 'sensor', integration: INTEGRATION_DOMAIN } } },
      },
      { name: 'title', selector: { text: {} } },
      { name: 'provider', selector: { text: {} } },
      {
        name: 'fields',
        selector: {
          select: {
            multiple: true,
            mode: 'list',
            options: VALID_FIELDS.map((field) => ({ value: field, label: FIELD_LABELS[field] })),
          },
        },
      },
      { name: 'bill_index', selector: { number: { min: 0, step: 1, mode: 'box' } } },
    ];

    return {
      schema,
      computeLabel: (item: { name: string }) => FORM_LABELS[item.name],
      computeHelper: (item: { name: string }) => FORM_HELPERS[item.name],
      assertConfig: (config: UtilitiesEmailTrackerCardConfig) => {
        // The checkbox list can only show canonical keys; aliases, comma-separated strings and
        // display_fields still work on the card but have to be edited in YAML.
        const { fields, display_fields: displayFields } = config;
        const fieldsOk =
          fields === undefined ||
          fields === null ||
          (Array.isArray(fields) && fields.every((field) => isBillField(field)));
        if (!fieldsOk || (displayFields !== undefined && displayFields !== null)) {
          throw new Error(
            `Field aliases, comma-separated fields and display_fields can only be edited in YAML. ` +
              `The visual editor supports fields as a list of: ${VALID_FIELDS.join(', ')}.`,
          );
        }
      },
    };
  }

  static getStubConfig(_hass: HomeAssistant, entities?: string[]) {
    const sensor = entities?.find((ent) => ent.startsWith('sensor.'));
    return {
      type: `custom:${CARD_TYPE}`,
      entity: sensor || '',
    };
  }

  setConfig(config: UtilitiesEmailTrackerCardConfig): void {
    if (!config || !config.entity) {
      throw new Error('Entity is required');
    }

    const parsedIndex = Number(config.bill_index);
    const hasBillIndex =
      config.bill_index !== undefined &&
      config.bill_index !== null &&
      Number.isInteger(parsedIndex);

    const fields = normalizeFields(config.fields ?? config.display_fields);

    this._config = {
      title: config.title,
      provider: config.provider,
      entity: config.entity,
      ...(hasBillIndex ? { bill_index: parsedIndex } : {}),
      ...(fields ? { fields } : {}),
    };
  }

  getCardSize(): number {
    return 3;
  }

  getGridOptions(): LovelaceGridOptions {
    return { columns: 12, rows: 'auto', min_columns: 6 };
  }

  protected render() {
    if (!this._config) return nothing;
    if (!this.hass) return html`<ha-card class="uet-card"></ha-card>`;

    const title = this._config.title || 'Utilities';
    const stateObj = this.hass.states[this._config.entity];

    if (!stateObj) {
      return html`<ha-card class="uet-card" .header=${title}>
        <div class="uet-empty">Entity ${this._config.entity} not found</div>
      </ha-card>`;
    }

    const rawBills: unknown = stateObj.attributes?.bills;
    const bills = Array.isArray(rawBills) ? (rawBills as UtilityBill[]) : [];
    const list = collectBills(bills, this._config.provider, this._config.bill_index);

    if (!list.length) {
      return html`<ha-card class="uet-card" .header=${title}>
        <div class="uet-wrapper"><div class="uet-empty">No bills available</div></div>
      </ha-card>`;
    }

    return html`<ha-card class="uet-card" .header=${title}>
      <div class="uet-wrapper">${list.map((bill) => this._renderBill(bill))}</div>
    </ha-card>`;
  }

  private _renderBill(bill: UtilityBill): TemplateResult {
    const provider =
      bill.provider ||
      bill.provider_name ||
      bill.providerName ||
      bill.from ||
      bill.subject ||
      'Utility';

    const account = bill.account_number || bill.account || bill.accountNumber || '';
    const due = this._formatDate(bill.due_date_iso, bill.due_date);
    const billing = this._resolveBillingPeriod(bill);
    const amount = this._formatAmount(bill.amount_due, bill.amount_due_value);
    const status = (bill.status || '').toLowerCase();

    const fields: readonly BillField[] = this._config?.fields?.length
      ? this._config.fields
      : DEFAULT_FIELDS;

    const fieldValues: Record<BillField, string> = {
      amount_due: amount,
      due_date: due,
      account,
      billing_period: billing,
    };

    const rows = fields
      .filter((field) => Boolean(fieldValues[field]))
      .map(
        (field) =>
          html`<div>
            <div class="uet-label">${FIELD_LABELS[field] || field}</div>
            <div class="uet-value">${String(fieldValues[field])}</div>
          </div>`,
      );

    return html`<div class="uet-bill">
      <div class="uet-bill-header">
        <div class="uet-bill-provider">${String(provider)}</div>
        ${
          status
            ? html`<div class="uet-status ${status === 'overdue' ? 'overdue' : ''}">${status}</div>`
            : nothing
        }
      </div>
      ${rows.length ? html`<div class="uet-data">${rows}</div>` : nothing}
    </div>`;
  }

  private _formatDate(iso: unknown, fallback: unknown): string {
    if (iso) {
      try {
        const locale = this.hass?.locale?.language || 'en';
        const formatted = parseBillDate(iso);
        if (!Number.isNaN(formatted.getTime())) {
          return new Intl.DateTimeFormat(locale, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }).format(formatted);
        }
      } catch {
        // fall back to the raw value
      }
    }
    return (fallback as string) || '';
  }

  private _resolveBillingPeriod(bill: UtilityBill): string {
    if (bill.billing_period) {
      return bill.billing_period;
    }
    return this._formatDate(bill.billing_date_iso, bill.billing_date);
  }

  private _formatAmount(display: unknown, numeric: unknown): string {
    if (display) {
      return display as string;
    }

    if (typeof numeric === 'number') {
      try {
        const locale = this.hass?.locale?.language || 'en';
        // HA keeps the currency in hass.config (core config), not in hass.locale.
        const currency = this.hass?.config?.currency || 'USD';
        return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(numeric);
      } catch {
        return `${numeric}`;
      }
    }

    return '';
  }

  static styles = cardStyles;
}

// Guarded so loading the resource twice (e.g. different ?v= URLs) doesn't throw.
if (!customElements.get(CARD_TYPE)) {
  customElements.define(CARD_TYPE, UtilitiesEmailTrackerCard);
}

declare global {
  interface HTMLElementTagNameMap {
    'utilities-email-tracker-card': UtilitiesEmailTrackerCard;
  }
}
