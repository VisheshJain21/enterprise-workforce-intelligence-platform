<?php
namespace App\Services;

use Monolog\Logger;
use Monolog\Handler\StreamHandler;
use Monolog\Handler\RotatingFileHandler;
use Monolog\Formatter\JsonFormatter;

/**
 * Centralized logging service backed by Monolog.
 * Writes JSON logs to daily-rotated files — compatible with ELK ingestion.
 */
class LoggerService {
    private static ?Logger $instance = null;

    private static function get(): Logger {
        if (!self::$instance) {
            $logDir = __DIR__ . '/../../logs';
            if (!is_dir($logDir)) mkdir($logDir, 0755, true);

            $log = new Logger('nexus');

            // Rotating file handler — keeps 30 days
            $handler = new RotatingFileHandler($logDir . '/app.log', 30, Logger::DEBUG);
            $handler->setFormatter(new JsonFormatter());
            $log->pushHandler($handler);

            // Also write ERROR+ to a separate error log
            $errHandler = new StreamHandler($logDir . '/error.log', Logger::ERROR);
            $errHandler->setFormatter(new JsonFormatter());
            $log->pushHandler($errHandler);

            self::$instance = $log;
        }
        return self::$instance;
    }

    public static function info(string $message, array $context = []): void {
        self::get()->info($message, self::enrichContext($context));
    }

    public static function warning(string $message, array $context = []): void {
        self::get()->warning($message, self::enrichContext($context));
    }

    public static function error(string $message, array $context = []): void {
        self::get()->error($message, self::enrichContext($context));
    }

    public static function debug(string $message, array $context = []): void {
        self::get()->debug($message, self::enrichContext($context));
    }

    /** Add standard fields to every log entry (ELK-friendly) */
    private static function enrichContext(array $context): array {
        return array_merge([
            'service' => 'nexus-workforce',
            'env'     => $_ENV['APP_ENV'] ?? 'production',
            'ip'      => $_SERVER['REMOTE_ADDR'] ?? 'cli',
        ], $context);
    }
}
