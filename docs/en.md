# NextEnergy

Hourly prices of your NextEnergy dynamic energy contract (Netherlands), in Gladys: a price sensor, scenes that react to the price, a dashboard widget and the pricing of your energy contract.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **NextEnergy** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **Username** and **Password**: the login of your NextEnergy customer account (the one of the NextEnergy app). The password is stored as a secret.
- **Price shown**: **Market+** is the all-in price (market price, energy tax and VAT), **Market** the raw exchange price.

Save, then use **Test the NextEnergy connection**: the integration signs in and shows the current price.

NextEnergy has no public API. The integration reads the prices through the customer portal, the way the app does. If NextEnergy changes its portal, the integration may stop working until it is updated.

## Usage

From the **Devices** tab, scan and add the **NextEnergy dynamic contract** device. It shows the current and next hour price, the lowest, highest and average price of the day (EUR/kWh) and the gas price. Prices are checked every minute; the portal is only called when a day is missing (tomorrow's prices appear in the afternoon).

### Energy contract

In the Gladys energy contract wizard, pick the **NextEnergy dynamic contract** template. Gladys then prices your consumption with the NextEnergy price of each hour. A negative price (a credit) is priced at 0.

## Scenes and dashboards

**Triggers**

- **Hourly price changed**: every new hour. Filter by sensor and price level (cheap, normal, expensive: the lower and upper third of the day's range). Variables: price, next price, level, hour.
- **Negative price**: the new hour has a price below zero. Same variables.

**Actions**

- **Refresh the prices**: reads the prices again. Outputs: price, level.
- **Find the cheapest hours**: the cheapest run of consecutive hours (1 to 12) from now on, among the prices known today and tomorrow. Outputs: start, end (ISO dates) and average price.

**Widget**: **Electricity prices today** shows the live current price, the chart of the day, the level, the next hour, the cheapest and priciest hours, and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-nextenergy/issues).
