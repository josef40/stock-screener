package josef.stockscreener;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.scheduling.annotation.EnableScheduling;

import javax.swing.JOptionPane;
import java.awt.Desktop;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@SpringBootApplication
@EnableScheduling
public class App {

	private static final int DESKTOP_PORT = 8081;

	public static void main(String[] args) {
		boolean desktop = Arrays.asList(args).contains("--desktop");
		if (!desktop) {
			SpringApplication.run(App.class, args);
			return;
		}

		System.setProperty("java.awt.headless", "false");
		Path appDataDir = getDesktopDataDir();
		try {
			Files.createDirectories(appDataDir);
		} catch (IOException ignored) {
		}

		if (isDesktopPortOpen()) {
			openDesktopWindow(appDataDir, false);
			System.exit(0);
			return;
		}

		SpringApplication app = new SpringApplication(App.class);
		Map<String, Object> defaults = new HashMap<>();
		defaults.put("server.port", String.valueOf(DESKTOP_PORT));
		defaults.put("logging.file.name", appDataDir.resolve("desktop.log").toString());
		Path envPath = findEnvFile();
		if (envPath != null) {
			defaults.put("spring.config.import", "optional:file:" + envPath.toAbsolutePath() + "[.properties]");
		}
		app.setDefaultProperties(defaults);

		ConfigurableApplicationContext ctx;
		try {
			ctx = app.run(args);
		} catch (Throwable t) {
			t.printStackTrace();
			JOptionPane.showMessageDialog(
				null,
				"Failed to start StockScreener:\n" + t.getMessage() + "\n\nSee log: " + appDataDir.resolve("desktop.log"),
				"StockScreener Error",
				JOptionPane.ERROR_MESSAGE
			);
			System.exit(1);
			return;
		}
		launchDesktopWindowAndWait(ctx, appDataDir);
	}

	private static Path getDesktopDataDir() {
		String localAppData = System.getenv("LOCALAPPDATA");
		return (localAppData != null && !localAppData.isBlank())
			? Path.of(localAppData, "StockScreener")
			: Path.of(System.getProperty("user.home"), ".stock-screener");
	}

	private static boolean isDesktopPortOpen() {
		try (Socket socket = new Socket()) {
			socket.connect(new InetSocketAddress(InetAddress.getLoopbackAddress(), DESKTOP_PORT), 250);
			return true;
		} catch (IOException e) {
			return false;
		}
	}

	private static void launchDesktopWindowAndWait(ConfigurableApplicationContext ctx, Path appDataDir) {
		if (openDesktopWindow(appDataDir, true)) {
			int exitCode = SpringApplication.exit(ctx, () -> 0);
			System.exit(exitCode);
		}
	}

	private static boolean openDesktopWindow(Path appDataDir, boolean waitForClose) {
		String url = "http://localhost:" + DESKTOP_PORT;
		String browserPath = findChromiumAppExecutable();
		if (browserPath == null) {
			try {
				if (Desktop.isDesktopSupported()) {
					Desktop.getDesktop().browse(URI.create(url));
					return false;
				}
			} catch (IOException ignored) {
			}
			JOptionPane.showMessageDialog(
				null,
				"Server is running at " + url + ", but no Chromium browser (Edge/Chrome/Brave) was found.",
				"StockScreener",
				JOptionPane.INFORMATION_MESSAGE
			);
			return false;
		}

		Path profileDir = appDataDir.resolve("app-profile");
		try {
			Process browser = new ProcessBuilder(
				browserPath,
				"--app=" + url,
				"--user-data-dir=" + profileDir.toAbsolutePath(),
				"--no-first-run"
			).start();
			if (waitForClose) {
				browser.waitFor();
				return true;
			}
			return false;
		} catch (IOException e) {
			JOptionPane.showMessageDialog(
				null,
				"Failed to launch app window:\n" + e.getMessage(),
				"StockScreener Error",
				JOptionPane.ERROR_MESSAGE
			);
			return false;
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			return true;
		}
	}

	private static String findChromiumAppExecutable() {
		String localAppData = System.getenv("LOCALAPPDATA");
		List<Path> candidates = new java.util.ArrayList<>(List.of(
			Path.of("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"),
			Path.of("C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"),
			Path.of("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"),
			Path.of("C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"),
			Path.of("C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe")
		));
		if (localAppData != null && !localAppData.isBlank()) {
			candidates.add(Path.of(localAppData, "Microsoft", "Edge", "Application", "msedge.exe"));
			candidates.add(Path.of(localAppData, "Google", "Chrome", "Application", "chrome.exe"));
			candidates.add(Path.of(localAppData, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"));
		}
		for (Path candidate : candidates) {
			if (Files.isRegularFile(candidate)) {
				return candidate.toString();
			}
		}
		return null;
	}

	private static Path findEnvFile() {
		String appPath = System.getProperty("jpackage.app-path");
		if (appPath != null && !appPath.isBlank()) {
			Path exeEnv = Path.of(appPath).getParent().resolve(".env");
			if (Files.isRegularFile(exeEnv)) {
				return exeEnv;
			}
		}
		Path cwdEnv = Path.of(".env");
		if (Files.isRegularFile(cwdEnv)) {
			return cwdEnv;
		}
		try {
			Path codeSource = Path.of(App.class.getProtectionDomain().getCodeSource().getLocation().toURI());
			for (Path dir = codeSource.getParent(); dir != null; dir = dir.getParent()) {
				Path candidate = dir.resolve(".env");
				if (Files.isRegularFile(candidate)) {
					return candidate;
				}
			}
		} catch (Exception ignored) {
			// Fall back to Spring Boot's default .env lookup
		}
		return null;
	}
}
