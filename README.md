# LifeHub: prototype (installable PWA)

Mobile-first "everything in one place" hub: **EMERGENCY, Calendar, Medical, Banking, Chat, Contacts, Social, Utilities, Documents, Add New**. The budget planner sits inside Banking. Location sharing sits with Premium.
Plain HTML/CSS/JS with no build step and no backend. All data stays in the browser's `localStorage` on the device.

## Run it
- **Quickest:** open `index.html` in a browser. Everything works except the offline service worker and passkeys, which need http(s).
- **Recommended (installable PWA):** serve the folder, then open it on a phone or desktop:
  ```
  python3 -m http.server 5173      # then visit http://localhost:5173
  ```
  On a phone, choose "Add to Home Screen" (iOS Safari) or "Install app" (Android Chrome). Over a LAN you'll need HTTPS for install, camera, location and passkeys (e.g. `npx serve` behind a tunnel such as Cloudflare Tunnel or ngrok).

## First run
Onboarding asks for your name and emergency region (detected from the device, with AU, NZ, US, UK, and EU available) and offers optional sample data. Language and currency are detected separately and can be changed in Settings. You then choose a sign-in method: PIN, password, passkey/biometric (real WebAuthn where supported, otherwise simulated), or Google/Apple (demo buttons).

## Languages
User-facing words live in `lang/*.json` and load only for the active language, with English filling any missing key. Settings has a Language picker next to Region & currency. Dates, times, the week start, and money follow the region locale, not the UI language. See `TRANSLATIONS.md`. The privacy, terms, support, and delete-data pages are still English.

## Files
- `index.html`, `styles.css`, `app.js`, `i18n.js`, `feedback-core.js`, `lang/`: the app (hash router, lazy language files). Optional Send Feedback is in Settings and on the Plan screen.
- `manifest.webmanifest`, `sw.js`, `icons/`, `screenshots/`: PWA install, offline cache and store listing images
- `privacy.html`, `terms.html`, `support.html`, `delete.html` at `/delete` (and `delete-account.html`, which redirects there): store and privacy pages
- `CNAME`: custom domain name `lifehubapp.app` (GitHub Actions Pages ignores this file for domain setup; set the domain in Settings > Pages)
- `.well-known/assetlinks.json`: Android link placeholder (`[]` until a signing key exists)
- `.nojekyll`: so Pages serves dot paths such as `.well-known`

## Website
The app is served at `https://lifehubapp.app/`. Paths in the app, manifest and service worker are relative. Support: support@lifehubapp.app, Launceston TAS.

## Import formats
- Contacts: `.vcf` (vCard, including `BDAY`), `.csv` (Google/Outlook exports: name, phone, email), `.json` array; Contact Picker API on Android Chrome. Birthday and a demo "LifeHub Premium" flag are on each contact.
- Bills: `.csv`/`.json` with `provider, category, amount, due, type` (owed or credit). Due dates show on the calendar.
- Bank transactions: `.csv` / `.txt` with auto-mapped Date, Description or Merchant, and Amount or Debit/Credit columns (DD/MM/YYYY and YYYY-MM-DD). Re-import skips duplicates. OFX and QIF also work.
- Tasks and notes: `.txt` / `.md` checklists and plain note files, with duplicate skipping
- Calendar: `.ics`, plus roster text or CSV such as `Mon 7:00-15:30` or `2026-11-02,09:00,17:30,Office`
- Full backup: versioned JSON export and validated restore (replace or merge) from Import Hub or Settings

## Demo-only parts
Bank linking, balances, transfers and tap-to-pay (incl. the $0.01 fee) are simulated. Scheduled payments are calendar reminders only. Chat replies and calls are simulated. Social counts and feeds are samples. Google, Outlook and Apple calendar linking is a demo (sample events, no real account). Google/Apple sign-in is simulated. Shared contact locations on the Premium location screen are simulated pins. Labels in the app make all of this clear. Level Up test mode has a separate, optional Friends panel: sharing is off until you turn it on, and accepted friends then see an approximate location only while that screen is open.

## Plans (v1.4)
- **Budget planner** (Banking): categories, a monthly view with progress, up to 3 savings goals, a spending chart, 50/30/20 and zero-based templates, and recurring bills that show on the calendar. Amounts use the currency detected from the device locale (Settings → Region & currency). Changing it re-labels numbers and does not convert them. Premium adds unlimited goals, a debt payoff planner, CSV import and export, six-month trends, a pace forecast, rollover and a custom alert level. Locked tools stay visible with a Premium badge.
- **Documents** (Home banner): PDFs, Office files, text, CSV and images stored in the on-device database, with search, folders, tags and recent files. PDF, image, text and CSV open in the app. Word, Excel and PowerPoint can be downloaded or opened via Microsoft 365 and Google Docs, Sheets or Slides links (the file is not uploaded for you). The manifest offers a share target and file handler where the device supports them.
- **Quick sync** (Add New): a large popular-app list in `data/apps.json`, loaded only when you open Quick sync or match a link, so Home stays fast. It is not a scan of installed apps. Search works by name, category and website. Android package names and iOS URL schemes are filled in only where they are reliably known. Calendar apps add a sample event and are marked Demo. You can also drop, paste or share a link.
- **Safety check** (everyone): when you add a file or save a link, LifeHub checks it on the device. Programs and scripts are blocked. Macros, active PDFs, odd names and risky links are marked Caution, and you can still add those unless strict mode is on. Nothing is uploaded, and no phishing list is consulted. Settings shows recent checks.
- **Google Maps** (Premium location): Open, Directions and Start driving use public Google Maps links. An optional in-page Google map does not use an API key. Emergency "Share my location" stays free.
- **Updates**: the service worker is checked on launch, when the app is visible again, and about every 30 minutes. A new version activates immediately and the page reloads when you are not in the middle of typing. Otherwise an Update now banner is shown. Your saved data is not cleared.

## Plans (v1.3)
- **Free (default):** everything works, including Calendar (month, week and agenda), automatic events, overlap warnings, reminders and the work-schedule wizard. One slim, dismissible "Ad" card sits at the bottom of Home only (house ads / clearly-marked sample sponsors). Never shown on Emergency, Medical ID, lock, payment/authorisation, call or Location screens. Photos are kept at standard quality (max 1080px, JPEG 0.75). Free auto-refreshes every minute (never slower). Pull down, or use Refresh on a feed, to update by hand. Refreshing pauses while LifeHub is hidden or offline, then runs as soon as you come back. Where the browser allows it, an installed app can also check in the background. Free is never deliberately slowed down. The Emergency screen can still show your current location to read out to emergency services.
- **Premium (demo billing, price comes from the store later):** no ads, **Location** (your position on an OpenStreetMap map (tiles from OpenStreetMap France), Google Maps open / directions / driving links, and live sharing only with Premium contacts you tick one by one), the advanced budget tools above, full-resolution photos (JPEG 0.92 / originals kept), live updates as fast as the connection allows, plus manual refresh (Free auto-refreshes every minute), Midnight & Tassie Forest themes, 5 extra accent colours, glass icons, snappier animations, instant section preloading, Premium badge. Location sharing is off until you choose people and a duration (1 hour, until you stop, or always). There is no share-with-everyone option. Stopping or removing a person takes effect immediately. Other people's map pins are still simulated.
- Plan screen: Settings > Plan (also "Go Premium" in the ad). Demo checkout with a confirm step + PIN/biometric, Cancel (keeps Premium to period end), Resume, Restore purchase.
- Notifications (Settings): messages and emergency alerts, asked for only when you turn one on. They show through the service worker while LifeHub is open or still in the background. Emergency alerts stay on screen and use their own vibration, and they are the only alerts that ignore overlap quiet hours. Background checks use Periodic Background Sync where the browser allows it, and how often is up to the device. There is no push server yet. `PUSH_CONFIG` in app.js is the later plug-in for Web Push (VAPID or FCM).
- Ads plug-in point: `AD_CONFIG` / `AdSlot()` / `mountAds()` in app.js (set provider to `adsense` with your client/slot ids).
