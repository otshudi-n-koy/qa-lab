package simulations;

import static io.gatling.javaapi.core.CoreDsl.*;
import static io.gatling.javaapi.http.HttpDsl.*;

import io.gatling.javaapi.core.*;
import io.gatling.javaapi.http.*;

import java.time.Duration;

/**
 * Scénario de charge minimal contre le banc local.
 *
 * Trois choses à savoir lire dans le rapport :
 *   1. le temps de réponse par percentile (p50 / p95 / p99), pas la moyenne ;
 *   2. le débit (req/s) et le nombre d'utilisateurs actifs ;
 *   3. les erreurs — leur taux, et surtout leur cause (timeout, 500, 503).
 */
public class InventorySimulation extends Simulation {

  private static final HttpProtocolBuilder httpProtocol = http
      .baseUrl(System.getProperty("baseUrl", "http://127.0.0.1:4321"))
      .acceptHeader("application/json")
      // L'échec doit être une décision, pas un hasard : on déclare ce qu'on tolère.
      .disableCaching();

  private static final ScenarioBuilder scenario = scenario("Inventaire — lecture")
      .exec(
          http("GET /api/items.json")
              .get("/api/items.json")
              .check(status().is(200))
              .check(jsonPath("$.items").exists()))
      .pause(Duration.ofMillis(300));

  {
    setUp(
        scenario.injectOpen(
            // Montée en charge : 20 utilisateurs en 10 secondes, tenus 20 secondes.
            rampUsers(20).during(Duration.ofSeconds(10)),
            constantUsersPerSec(10).during(Duration.ofSeconds(20))))
        .protocols(httpProtocol);
  }
}
