# <img src="docs/mark.svg" width="34" height="34" align="center" alt=""> Counter

A private deal desk for B2B subscriptions. Compare offers, prepare a proposal and track the outcome.

**[Open Counter →](https://counter.welcomingjaguar34.chatgpt.site)**　[Sample proposal](docs/proposal.pdf)　[Offline edition](https://github.com/ugur10/counter/releases/latest)

[![Compare three price floors, add guided onboarding at $52,500 and inspect the cash flow.](docs/demo.gif)](https://counter.welcomingjaguar34.chatgpt.site)

> “Can you do $48,000 and include onboarding?”

Full service brings the margin down to **50%**. Keep the buyer’s budget with self-serve onboarding at **62.5%**, or quote **$52,500** for guided onboarding at **60%**.

**Compare terms** shows how much more a recurring discount costs over 12, 24 or 36 months. Preview either path before saving it as a separate offer.

**Price floors** shows what each service level costs at your minimum margin. **Proposal → Interactive offer** downloads a page where buyers can choose an option and draft a reply. Nothing is sent automatically. **History** keeps the offers and the decision. **Deals → Results** shows win rate, sales and gross profit by currency.

<details>
<summary>Run locally</summary>

```sh
go run .
```

Open [localhost:8787](http://127.0.0.1:8787). Go 1.22 or newer is enough.

To build the portable file, run `go run . -out Counter.html`. It opens offline with the fonts and calculations included.

</details>

<details>
<summary>Privacy and calculations</summary>

Your deals stay in this browser profile. Export a private backup before clearing site data or switching devices. Share the proposal with your buyer and keep the JSON backup to yourself.

[How the numbers work](docs/model.md) · [Development and testing](docs/development.md)

</details>

[FSL-1.1-MIT](LICENSE.md) · Each version becomes available under MIT two years after its release. The bundled fonts keep their [own licenses](web/fonts/).
