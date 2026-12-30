# Dede's practice hub

Trading journal, chess training and a books/movies/anime library, hosted on GitHub Pages.

- `index.html`: home page
- `trading.html`: trade journal (saved in your browser; use Backup/Restore to move it between devices)
- `chess.html`: daily themed Lichess puzzles, dashboard, games (Stockfish review with a one-line explanation per mistake)
- Chess page **Mistake Drills** tab: analyses your recent games, collects your mistakes and missed wins, groups them by type / phase / opening, and drills them in woodpecker cycles (next cycle unlocks when you beat your accuracy and time)
- `library.html`: books, movies and anime to get through, each marked Not started / Reading or Watching / Done / Dropped, with half-star ratings out of 10, a "My take" review, averages and a Top rated sort (saved in your browser, synced with ☁ Sync)
- `countdown.html`: type a goal, pick 10 / 30 / 90 days, any number of days or a date, and it counts down live (days, hours, minutes, seconds) with one dot per day; finished goals move to a Finished list (saved in your browser, synced with ☁ Sync)
- `habits.html`: daily habit tracker. Tick habits for today (or any past day), a GitHub-style grid for all habits plus one per habit (click a square to tick that day), streaks and totals; an optional "Daily puzzle goal" habit ticks itself from the puzzle page (saved in your browser, synced with ☁ Sync)
- `arena.html`: LLM Arena. Paste or drop HTML games made by local models (code fences are stripped), tag them with prompt and model, run up to 4 side by side in sandboxed frames (no access to the site's storage), rate 1–10 plus works/buggy/broken, blind mode, and a leaderboard per model. Games live in this browser's IndexedDB (not synced); use Export/Import to move them
- `shuffle.html`: Shuffle Lab. Each shuffle shuffles 1–100 separate 52-card decks, once or up to millions of times (Fisher–Yates with crypto random numbers, in a Web Worker); every deck is checked against every earlier deck, with the birthday-problem maths alongside. Option to count only the first N cards as the "order" so repeats can actually show up
- `recipes.html`: Long Orbit recipe board (for the space game). Raw materials sit on the board, everything else waits in a tray; drag things on, connect them with wires, set amounts, byproducts and buildings with several outputs. Shows the total raw materials for anything. Export and Import save and load the board as a JSON file; Copy copies the recipes as text (saved in your browser, synced with ☁ Sync)
- `chess-lab/`: sparring against Patricia or Maia, Patricia game review, and Lichess-style studies (chapters, variations, comments, arrows, PGN import/export; saved in your browser, so use ⋯ → Backup to keep a copy)
- `chess-lab/pieces/`: piece sets (one folder per set, one PNG per piece), used by every board through `chess-lab/pieces.css`
- `engine/`: Stockfish 19 lite (stockfish.js by Nathan Rugg, GPL-3.0)
- `patricia-wasm-source/`: Patricia 5.1 (Adam Kulju, GPL-3.0) source and build script for `chess-lab/engines/patricia.wasm`
- `chess-lab/engines/maia/`: Maia 3 model, ONNX Runtime and worker from the Maia platform (CSSLab/maia-platform-frontend, GPL-3.0)
- `board-theme.js`: board colors and piece set (🎨 on the chess page and in Chess Lab), saved and synced
- `sync.js`: optional sync between browsers via two private GitHub gists, encrypted in the browser (AES-GCM) with your sync password. Turn on from ☁ Sync on the home page.
- `piper/`: Piper natural text-to-speech running in the browser for the AI coach's voice (see piper/README.md); the voice downloads once from Hugging Face and is then stored in the browser
