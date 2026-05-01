<?php
/**
 * Nexus Workforce Intelligence — WebSocket Server
 * Uses Ratchet (PHP WebSocket library) to relay Redis Pub/Sub events
 * to connected browser clients in real-time.
 *
 * Start: php bin/websocket.php
 * Port:  8080 (configure via WS_PORT env var)
 */

require_once __DIR__ . '/../vendor/autoload.php';

use Ratchet\MessageComponentInterface;
use Ratchet\ConnectionInterface;
use Ratchet\Server\IoServer;
use Ratchet\Http\HttpServer;
use Ratchet\WebSocket\WsServer;

// ── Load .env ────────────────────────────────────────────────────────────────
$dotenv = Dotenv\Dotenv::createImmutable(__DIR__ . '/../');
$dotenv->safeLoad();

// ── WebSocket App ─────────────────────────────────────────────────────────────
class NexusWS implements MessageComponentInterface {
    protected \SplObjectStorage $clients;
    private   string            $secretKey;

    public function __construct() {
        $this->clients   = new \SplObjectStorage();
        $this->secretKey = $_ENV['JWT_SECRET'] ?? 'default_secret';
        echo "[Nexus WS] Server starting...\n";
    }

    public function onOpen(ConnectionInterface $conn): void {
        $this->clients->attach($conn);
        echo "[Nexus WS] Client #{$conn->resourceId} connected. Total: " . count($this->clients) . "\n";
        $conn->send(json_encode(['type' => 'hello', 'message' => 'Connected to Nexus WebSocket']));
    }

    public function onMessage(ConnectionInterface $from, $msg): void {
        // Clients can send ping or subscribe messages
        $data = json_decode($msg, true);
        if (isset($data['type']) && $data['type'] === 'ping') {
            $from->send(json_encode(['type' => 'pong', 'ts' => time()]));
        }
    }

    public function onClose(ConnectionInterface $conn): void {
        $this->clients->detach($conn);
        echo "[Nexus WS] Client #{$conn->resourceId} disconnected.\n";
    }

    public function onError(ConnectionInterface $conn, \Exception $e): void {
        echo "[Nexus WS] Error: " . $e->getMessage() . "\n";
        $conn->close();
    }

    /** Broadcast a message to all connected clients */
    public function broadcast(array $payload): void {
        $json = json_encode($payload);
        foreach ($this->clients as $client) {
            $client->send($json);
        }
    }
}

// ── Redis Subscriber (polls for pub/sub events) ───────────────────────────────
$port     = (int) ($_ENV['WS_PORT'] ?? 8080);
$nexusApp = new NexusWS();

// Start Ratchet server in the background + Redis subscriber in a separate process
$server = IoServer::factory(
    new HttpServer(new WsServer($nexusApp)),
    $port,
    '0.0.0.0'
);

echo "[Nexus WS] Listening on port {$port}\n";
echo "[Nexus WS] Redis channel: attendance_updates\n";

// ── Redis subscriber loop (runs in separate process via pcntl_fork) ──────────
if (function_exists('pcntl_fork')) {
    $pid = pcntl_fork();
    if ($pid === 0) {
        // Child process: Redis subscriber
        try {
            $redis = new \Predis\Client([
                'scheme' => 'tcp',
                'host'   => $_ENV['REDIS_HOST'] ?? '127.0.0.1',
                'port'   => 6379,
            ]);
            $redis->subscribe(['attendance_updates'], function ($redis, $channel, $message) use ($nexusApp) {
                $payload = json_decode($message, true);
                if ($payload) {
                    $nexusApp->broadcast($payload);
                }
            });
        } catch (\Exception $e) {
            echo "[Nexus WS] Redis subscriber error: " . $e->getMessage() . "\n";
        }
        exit(0);
    }
}

$server->run();
