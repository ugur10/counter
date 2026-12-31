# How Counter calculates an offer

Each option describes an annual subscription with one onboarding package and a commitment of one, two or three years. Choose the currency for display. Changing currency keeps the amounts unchanged and performs no exchange.

## The first year

Gross profit equals the first-year price less the annual service cost and one-time onboarding cost. Gross margin is that profit divided by the first-year price.

At a 60% margin, 40 cents of every dollar can cover delivery. With $18,000 of service and $3,000 of guided onboarding, the minimum price is $21,000 divided by 0.40, or $52,500. The offer must meet the floor **before** rounding the displayed percentage. Counter rounds the price floor up to the next cent.

When a request misses the floor, Counter looks at the current and lighter service levels. It keeps the requested price whenever possible and drops alternatives that cost as much as a more complete package. It never suggests a quote above list price. Each option stores its own assumptions.

The stack shows how list price divides into the discount, costs and gross profit. If a deal loses money, the stack represents the discount plus costs and the loss appears separately. Overhead, acquisition costs, financing, tax and churn are outside the model.

## Timing

A first-year credit expires after twelve months. An ongoing discount applies to every year and to the renewal price. Renewal beyond the stated term is excluded from the contract total.

Invoices are issued at the start of each billing period. Cash flow assumes the customer pays on time. Net 30 shifts receipts by one model month and Net 60 shifts them by two. Annual service costs accrue evenly across twelve months and onboarding lands in month one. Earlier installments take any spare cents.

The cash gap is the largest negative **month-end** balance, starting at zero. It excludes any overdraft within a month. Use it to compare terms. It is a planning estimate.

## Negotiation history

Choose **History → Record round** to log the current option as a buyer request, an offer you sent, a win or a loss. Recording an offer does not send it. Each entry keeps a separate copy of the terms, main factor, time and private note. Select an entry to review changes or reuse the terms as a new option. The currency stays fixed after the first entry.

A decision keeps the terms you recorded even if you edit the draft. **Reopen deal** keeps the history and removes that decision from current results. Each deal holds up to 60 entries.

**Deals → Results** counts the latest decision for each closed deal in the selected currency. Imported copies count separately. Win rate divides wins by all decisions. Year-one sales and gross profit use wins only. Blended margin divides their combined profit by their combined sales. Grouping by the factor recorded at close describes your decisions. It cannot tell you whether a concession caused a win.

The private CSV includes final terms, price movement from the first recorded seller offer, and gross profit for wins. A blank price change means no seller offer was recorded. Buyer names and free text stay out of this file.

## Sharing

**Proposal** creates a new view from buyer-facing fields. Use **Add alternative** for a second choice. **Customize** sets a company monogram, brand color, optional validity date and buyer note for the deal. The validity date is printed on the proposal and does not disable it. Review these fields before sending. Internal labels, cost inputs, margins, competing offers and private notes are excluded. Text and print use the same terms. Turn off browser headers and footers when printing a PDF.

**Deals → Backups** saves every deal, including costs and private notes, to a plain JSON file. Keep it private. Import adds copies and never replaces the existing collection. Browser storage is local, unencrypted and specific to the browser profile and site. Closing a private window or clearing site data can remove it.

Each browser can store up to 100 deals with 12 options each. Undo covers the last 30 changes in the current session. If storage becomes unavailable or another tab changes the workspace, save a backup before reloading.
