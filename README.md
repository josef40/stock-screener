# 📊 Stock Screener

Stock Screener built with Spring Boot, Massive API, and Nasdaq API. Featuring charting, screening, watchlist management, custom index & sector analysis, market holidays, and automated syncing.

## ✨ Features
* **Multi-Timeframe Charting:** `M` `W` `D` `1h` `15m` `1m`, moving averages (`10`, `20`, `50`, `200`), LOD indicator, zoom & position lock, zoom stepper, and next earnings indicator
* **Drawing Tools:** Crosshair, Measure, Freehand Pencil, Horizontal Line, Trend Line, Box, and Text
* **Screener & Watchlist:** Automated screener (`20d $Vol ≥ $1M`, `20d ADR% ≥ 4%`, above `10` or `20` SMA), watchlist sections, color-tagging, sort by color, header Mark/Unmark pill, and position size calculator
* **Custom Index (`/custom-index`):** Dollar-volume weighted **Custom Index (`?CI`, 20d avg, 0.2 wick scale)** with `100d`/`200d`/`500d` ranges, MA toggles, and an expandable **Top 20 Most Liquid** panel
* **Sectors (`/sectors`):** 11 US Sector ETFs (`XLK`, `XLC`, `XLV`, `XLY`, `XLP`, `XLF`, `XLRE`, `XLE`, `XLB`, `XLU`, `XLI`) with MA toggles, `100d`/`200d`/`500d` ranges, and optional synced crosshair (`Cross All`)
* **Holidays (`/holidays`):** Interactive US market holidays & early closes calendar
* **Syncing & Backups:** Daily & hourly auto-sync, US Stocks fetch (`D` / `1h`), batch fetching, screener backup/restore, and sync logs

## 🧬 Architecture
* **Frontend:** HTML, CSS, JavaScript, LightweightCharts 4.2.3
* **Backend:** Spring Boot 4.2.0
* **Database:** PostgreSQL

## 🔧 Prerequisites
* `JDK 25+`
* `PostgreSQL`
* `Massive API key`

## 📐 Project Structure
```
stock-screener/
├── src/
│   └── main/
│       ├── java/
│       │   └── josef/
│       │       └── stockscreener/
│       │           ├── controller/
│       │           │   ├── AdminController.java
│       │           │   ├── ChartController.java
│       │           │   ├── DrawingController.java
│       │           │   ├── MarketController.java
│       │           │   ├── PageController.java
│       │           │   ├── SyncController.java
│       │           │   └── WatchlistController.java
│       │           ├── dto/
│       │           │   └── ChartDtos.java
│       │           ├── model/
│       │           │   ├── BatchFetchQueueItem.java
│       │           │   ├── ChartBarCache.java
│       │           │   ├── ChartDrawing.java
│       │           │   ├── DailyBar.java
│       │           │   ├── HourlyBar.java
│       │           │   ├── SyncLog.java
│       │           │   ├── SyncState.java
│       │           │   ├── Ticker.java
│       │           │   ├── WatchlistItem.java
│       │           │   └── WatchlistSection.java
│       │           ├── repository/
│       │           │   ├── BatchFetchQueueRepository.java
│       │           │   ├── ChartBarCacheRepository.java
│       │           │   ├── ChartDrawingRepository.java
│       │           │   ├── DailyBarRepository.java
│       │           │   ├── HourlyBarRepository.java
│       │           │   ├── SyncLogRepository.java
│       │           │   ├── SyncStateRepository.java
│       │           │   ├── TickerRepository.java
│       │           │   ├── WatchlistRepository.java
│       │           │   └── WatchlistSectionRepository.java
│       │           ├── service/
│       │           │   ├── AdminService.java
│       │           │   ├── ChartFetchService.java
│       │           │   ├── ChartService.java
│       │           │   ├── CustomIndexService.java
│       │           │   ├── DrawingService.java
│       │           │   ├── IndicesSectorsSyncService.java
│       │           │   ├── MarketCalendarService.java
│       │           │   ├── MarketDataService.java
│       │           │   ├── MassiveClient.java
│       │           │   ├── NasdaqClient.java
│       │           │   ├── NoCallsAvailableException.java
│       │           │   ├── ScreenerBackupService.java
│       │           │   ├── ScreenerService.java
│       │           │   ├── SyncLogService.java
│       │           │   ├── SyncService.java
│       │           │   ├── UniverseSectorSyncService.java
│       │           │   └── WatchlistService.java
│       │           ├── util/
│       │           │   └── Symbols.java
│       │           └── App.java
│       └── resources/
│           ├── static/
│           │   ├── css/
│           │   │   ├── base.css
│           │   │   ├── chart.css
│           │   │   ├── panel.css
│           │   │   └── watchlist.css
│           │   ├── js/
│           │   │   ├── chart-controller.js
│           │   │   ├── chart-core.js
│           │   │   ├── data-fetch.js
│           │   │   ├── drawings.js
│           │   │   ├── fetching.js
│           │   │   ├── holidays.js
│           │   │   ├── indices-sectors.js
│           │   │   ├── list-panel.js
│           │   │   ├── main.js
│           │   │   ├── state.js
│           │   │   └── sync-ui.js
│           │   ├── favicon.png
│           │   ├── favicon.svg
│           │   ├── index.html
│           │   └── style.css
│           └── application.properties
├── pom.xml
└── README.md
```

## ⌨️ Keyboard Shortcuts
| Shortcut | Action |
| :--- | :--- |
| `↑` / `↓` | Flip through Watchlist / Screener / Custom Index & Sectors rows |
| `Space` / `RShift` | Mark or unmark stock in Watchlist (Screener tab), or toggle active color tag (Watchlist / Custom Index & Sectors) |
| `A–Z` | Start typing any ticker symbol directly to look it up (Charting mode) |
| `1` `2` `3` `4` `5` `6` | Switch timeframe (`1m`, `15m`, `1h`, `D`, `W`, `M`) |
| `Esc` | Return to Crosshair tool |
| `Ctrl+A` | Select all rows in Watchlist |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo drawing (`Ctrl+Shift+Z` also redoes) |

## 📝 Instructions
1. Create a PostgreSQL database called `marketterminal` and get an API key from [Massive](https://massive.com).
2. Create a `.env` file in the root folder and add your credentials:
   ```env
   MASSIVE_API_KEY=your_massive_key
   DB_USER=your_postgres_username
   DB_PASSWORD=your_postgres_password
   ```
   > Optional: `massive.api.min-interval-ms` in `src/main/resources/application.properties` defaults to `12500` ms for free-tier rate limits (`0` disables rate-limit waiting for higher-tier plans).
3. Start the application using any of these options:
   * Run `App.java` from your IDE
   * Run via the Maven wrapper:
     ```powershell
     .\mvnw.cmd spring-boot:run
     ```
   * Build and run the JAR:
     ```powershell
     .\mvnw.cmd package
     java -jar target/stock-screener.jar
     ```
   * Build and run as a Windows desktop app (port `8081`):
     ```powershell
     .\build-exe.ps1
     .\dist\StockScreener\StockScreener.exe
     ```
4. Open **http://localhost:8080** (unless launched via `StockScreener.exe`, which opens automatically on `http://localhost:8081`)
