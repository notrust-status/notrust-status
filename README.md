# NoTrust.now status

The status of [NoTrust.now](https://notrust.now), at [status.notrust.now](https://status.notrust.now).

GitHub checks each service several times a day, whenever it starts the scheduled job, so this page keeps working when our server does not.
When a check fails, an issue is opened here; when the service is back, it is closed.

## How it is made

- `.upptimerc.yml` lists what is checked. The checks are done by [Upptime](https://github.com/upptime/upptime) (MIT).
- `history/` holds the results. They are real measurements, and nobody edits them by hand.
- `page/` is the page, published from the `gh-pages` branch with `tools/publish.sh`. It has no cookies and no
  analytics. It reads the results from GitHub.
- `npm i --no-save yaml && node tools/check.mjs` runs the same checks once from your computer, and
  `python3 -m http.server -d local` shows the page with them.
