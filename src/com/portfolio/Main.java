package com.portfolio;

import com.sun.net.httpserver.HttpServer;

import java.net.InetSocketAddress;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.Executors;

/**
 * Application entrypoint for Elena Vance's Designer Portfolio and Studio Admin Dashboard.
 */
public final class Main {
    public static void main(String[] args) throws Exception {
        int port = 8080;
        String envPort = System.getenv("PORT");
        if (envPort != null && !envPort.trim().isEmpty()) {
            port = Integer.parseInt(envPort.trim());
        }
        if (args.length > 0) {
            port = Integer.parseInt(args[0]);
        }

        String envHost = System.getenv("HOST");
        String host = (envHost != null && !envHost.trim().isEmpty())
                ? envHost.trim()
                : (envPort != null && !envPort.trim().isEmpty() ? "0.0.0.0" : "127.0.0.1");

        Path rootDir = Paths.get("").toAbsolutePath();
        String envDataDir = System.getenv("DATA_DIR");
        Path dataDir = (envDataDir != null && !envDataDir.trim().isEmpty())
                ? Paths.get(envDataDir.trim()).toAbsolutePath()
                : rootDir.resolve("data");
        Path publicDir = rootDir.resolve("public");

        PortfolioStore store = new PortfolioStore(dataDir, publicDir);
        Auth auth = new Auth(dataDir.resolve("auth.json"));

        HttpServer server = HttpServer.create(new InetSocketAddress(host, port), 0);
        server.createContext("/api/", new ApiHandler(store, auth));
        server.createContext("/", new StaticHandler(publicDir));
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();

        System.out.println("Designer Portfolio server running at http://" + host + ":" + port);
        System.out.println("Admin Studio Dashboard at http://" + host + ":" + port + "/admin");
    }
}
