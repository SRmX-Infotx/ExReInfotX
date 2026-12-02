# Expenses Report app: GitHub Pages deployment

Files: index.html, config.js, manifest.webmanifest, sw.js, icon-192.png, icon-512.png (keep all in the same folder).
Also included: logo.png (the PDF logo, see below).

## Publish
1. Create a public GitHub repository (e.g. `expenses`).
2. Upload all the files to the root of the repository (Add file > Upload files > Commit).
3. Settings > Pages > Source "Deploy from a branch", Branch `main`, folder `/ (root)`, Save.
4. After about a minute the app is at https://<account>.github.io/<repository>/
5. Employees open the link and choose Add to Home Screen (iPhone: Share > Add to Home Screen; Android: menu > Install app).

## Owner settings (employees cannot change these)
- `config.js`: the PDF header box (document title, area, department, document date, version, initials, accent color).
  Edit the file on GitHub and commit. Devices pick up the change the next time they open the app with internet.
- `logo.png`: the official logo shown in the right cell of the PDF header. Employees cannot change it.
  To change it, replace `logo.png` in the repository with a new PNG (transparent background looks best, about 600 px wide).

## Updating the app
Replace the files in the repository. Employees can use Settings > Check for updates.
If devices do not refresh, change `const V='expenses-v31'` in sw.js to a new number.

## Notes
- Reports and files are stored on each device only. Employees should export the PDF and ZIP when a report is finished.
- The first visit needs internet (PDF and ZIP tools load from cdnjs); after that the app works offline.
- Free GitHub Pages sites are public. The app holds no company data, but anyone with the link can open it.
