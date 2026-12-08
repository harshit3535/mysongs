# Sur
- `docs/` = web app (GitHub Pages: Settings > Pages > Deploy from branch > main > /docs). Code only, NO songs.
- `shell-desktop/` = Windows app (Electron) that opens your Pages link and gives it access to your songs folder.
- Push to GitHub > Actions > "Build Windows installer" > download `Sur-Windows-Installer` (the .exe).
Songs folder: any folders; audio + same-name .lrc + cover.jpg. Playlists are saved as `playlists.json` inside that folder.
Test the web app locally: `python -m http.server` in `docs/` and open it in Edge/Chrome (Brave blocks folder access).
