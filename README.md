# <img src="docs/mark.svg" width="34" height="34" align="center" alt=""> Counter

A private deal desk for negotiating B2B subscriptions.

**[Open Counter →](https://counter.welcomingjaguar34.chatgpt.site)**　[Sample proposal](docs/proposal.pdf)　[Offline edition](https://github.com/ugur10/counter/releases/latest)

[![Counter compares a $48,000 request with three alternatives, selects guided onboarding at $52,500 and previews the buyer’s proposal.](docs/demo.gif)](https://counter.welcomingjaguar34.chatgpt.site)

> “Can you do $48,000 and include onboarding?”

Full service brings the margin down to **50%**. Keep the buyer’s budget with self-serve onboarding at **62.5%**, or quote **$52,500** for guided onboarding at **60%**.

Try both. Check when the cash arrives. Put the two choices on one page for the buyer.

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
