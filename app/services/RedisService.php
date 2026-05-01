<?php
namespace App\Services;

use Predis\Client;

class RedisService {
    private static $client;

    public static function getClient() {
        if (!self::$client) {
            $host = $_ENV['REDIS_HOST'] ?? '127.0.0.1';
            self::$client = new Client([
                'scheme' => 'tcp',
                'host'   => $host,
                'port'   => 6379,
            ]);
        }
        return self::$client;
    }

    public static function cacheAnalytics($key, $data, $ttl = 3600) {
        $client = self::getClient();
        $client->setex($key, $ttl, json_encode($data));
    }

    public static function getAnalytics($key) {
        $client = self::getClient();
        $data = $client->get($key);
        return $data ? json_decode($data, true) : null;
    }

    public static function publishEvent($channel, $message) {
        $client = self::getClient();
        $client->publish($channel, json_encode($message));
    }
}
