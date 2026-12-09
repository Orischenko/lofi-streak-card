# 🌌 Lofi Streak Card

A winter lofi banner for your GitHub profile: a coder under the northern lights, a sleeping cat, and your current commit streak lit up in the windows of the skyscraper. Rebuilt every hour by GitHub Actions.

<img src="./assets/streak.svg" alt="Lofi streak card" width="100%" />

- **Your streak on the skyline**: the windows of the building spell the number of days in a row you have committed, private contributions included.
- **Painted in perspective**: the lit windows follow the facade, so the number looks part of the picture.
- **Sized for the profile**: 846×221, the height of the avatar column on desktop.
- **Zero dependencies**: one small Node script and the GitHub GraphQL API.
- **Self-hosted**: the SVG lives in your repo, so no third-party card service can go down or rate-limit you.

## Use it on your profile

1. **Fork** this repository (or use it as a template).
2. **Create a token**: Settings → Developer settings → Personal access tokens → *Tokens (classic)*, scopes `repo` and `read:user`. The `repo` scope lets the card count your private contributions; skip it if you only want public ones.
3. **Add the token** to your fork: Settings → Secrets and variables → Actions → New repository secret, name `PROFILE_STATS_TOKEN`.
4. **Run the workflow** once: Actions → *Update streak card* → Run workflow. After that it runs every hour.
5. **Embed the card** in your profile README (`<username>/<username>`):

   ```html
   <a href="https://github.com/Orischenko/lofi-streak-card">
     <img src="https://raw.githubusercontent.com/<username>/lofi-streak-card/main/assets/streak.svg" alt="Commit streak" width="100%" />
   </a>
   ```

   Put your GitHub username in place of `<username>`. Keep the `href` as it is: a click on your banner opens this repository, so visitors of your profile can make a card of their own.

Like the card? Give this repository a ⭐

## Run locally

```bash
GH_TOKEN=$(gh auth token) node scripts/streak.mjs
```

The card is written to `assets/streak.svg`. Requires Node.js 18+.

## How the streak is counted

- A day counts if it has at least one contribution in your GitHub contribution calendar.
- Today without contributions does **not** break the current streak until the day is over.
- The number is shown with 3×5 window digits on a 9×7 grid, up to 999 days.

## License

[MIT](LICENSE)
