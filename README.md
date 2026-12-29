# Innenwetter

A mental health diary and guide. The app itself is in German.

## Features

- **Login and registration:** username and password; each account has its own encrypted diary
- **Heute:** daily mood, feelings, energy, stress, sleep and a diary note
- **Verlauf:** statistics over months, calendar, what helps you, and a well-being check of the
  last 14 days that points out possible warning signs (rules of thumb, **not** a diagnosis)
- **Wissen:** guides for common diagnoses, your own diagnoses, a crisis plan
- **Übungen:** breathing, grounding, timers and more
- Light and dark design, works on phone and computer

## Run it

Serve the folder over HTTPS (GitHub Pages does this) or from `localhost`,
for example with `python3 -m http.server`. There is no build step.

## Security

- Diary, diagnoses, crisis plan and drafts are encrypted with AES-256-GCM before they are saved.
- A random data key does the encryption. It is wrapped with a key made from your password
  (PBKDF2-SHA256, 600 000 iterations, random salt). The password is never stored or sent.
- The key lives only in memory. You are logged out after a reload, with the **Abmelden** button,
  or after 5, 15 or 30 minutes without activity.
- Backups are encrypted. The CSV export and the report are **not**: they are meant to be read.
- A Content Security Policy blocks inline scripts and all connections to other servers.
  Fonts are part of this repository, so nothing is loaded from third parties.
- Data from imported files is checked before it is used.

### What it cannot protect against

- A forgotten password: nobody can recover the entries.
- Malware, keyloggers or browser extensions that read the screen or keyboard.
- Someone guessing a weak password after copying the browser's storage.
- Someone with your unlocked device: they cannot read the diary while you are logged out, but they can delete it.
- Changed code: whoever can push to this repository (or to another GitHub Pages site of the
  same account, which shares the browser storage) could attack the app. Protect the GitHub
  account with two-factor authentication.

This app has not been reviewed by an independent security expert.

## Your data

In this version, entries are saved only in your browser on your device (`localStorage`),
in encrypted form. Make a backup now and then: **Mehr → Sicherung herunterladen**.
Never commit a backup or export file to this repository.

## Files

| File | Content |
|------|---------|
| `index.html` | page structure, help dialog, security policy |
| `style.css` | design and animations |
| `vault.js` | encryption |
| `store.js` | accounts, saving and loading |
| `auth.js` | login screen |
| `app.js` | screens and controls |
| `fx.js` | button effects |
| `charts.js` | statistics and charts |
| `insights.js` | rules of the well-being check |
| `content.js` | diagnosis guides and exercises |
| `fonts/` | Atkinson Hyperlegible and Instrument Serif (SIL Open Font License) |

## Important

This is not a medical product and does not replace therapy.
In a crisis in Switzerland call **143** (adults), **147** (young people) or **144** (emergency).
