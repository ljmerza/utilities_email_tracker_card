## Utilities Email Tracker Card

A minimal Lovelace card for surfacing the most recent bill discovered by the
Utilities Email Tracker integration. The card highlights the provider, masked
account number, billing period, due date, and amount due.

<img src="card.png" alt="Utilities Email Tracker Card Screenshot" width="400"/>

### Installation

Copy `utilities-email-tracker-card.js` into your Home Assistant `www`
directory (for example: `/config/www/utilities-email-tracker-card.js`) and add
the following resource entry:

```yaml
url: /local/utilities-email-tracker-card.js?v=1
type: module
```

### Usage

Add the card from the Lovelace dashboard editor and configure:

- **Entity** – the Utilities Email Tracker sensor (e.g.
  `sensor.my_account_utility_bills`)
- Optional **Title**, **Provider filter**, **Displayed fields**, and **Bill
  index** can be adjusted in the card editor. Leave the bill index blank to
  list every available bill.

The card defaults to the title **Utilities** when a custom title isn't
provided. All matching bills are rendered with their provider, status, and key
details so you can scan every utility in one place. Use the displayed fields
settings to pick from Amount Due, Due Date, Account Number, and Billing Period.
The provider filter performs a flexible match against the bill attributes, so
you can enter a partial provider name (for example just `PSNC`) or sender
address to target the correct bill.

The card automatically formats dates using your Home Assistant locale and
displays the first matching bill based on your filter or index.

---

Enjoy my work? Help me out for a couple of :beers: or a :coffee:!

<a href="https://www.buymeacoffee.com/JMISm06AD"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="41" width="174"></a>
