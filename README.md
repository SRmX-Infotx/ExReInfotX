# Expenses Report app: GitHub Pages deployment

Files: index.html, manifest.webmanifest, sw.js, icon-192.png, icon-512.png (keep all in the same folder).

1. Create a GitHub repository (e.g. `expenses`).
2. Upload all five files to the root of the repository (Add file > Upload files > Commit).
3. Settings > Pages > Build and deployment: Source "Deploy from a branch", Branch `main`, folder `/ (root)`, Save.
4. After about a minute the app is at https://<account>.github.io/expenses/
5. Employees open the link on their phone:
   - iPhone (Safari): Share > Add to Home Screen
   - Android (Chrome): menu > Install app / Add to Home screen

Updating: replace the files in the repository. If employees do not see the change, edit `const V='expenses-v1'` in sw.js (e.g. to v2) so phones refresh their saved copy.

Notes
- Data is stored on each phone only. Export the PDF and ZIP when a report is finished.
- The first visit needs internet (to load the PDF and ZIP libraries from cdnjs); after that the app works offline.
- Free GitHub Pages sites are public. The app holds no company data, but anyone with the link can open it.
