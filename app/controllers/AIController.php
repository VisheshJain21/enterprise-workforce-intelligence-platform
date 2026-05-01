<?php
namespace App\Controllers;

use App\Services\AIService;
use App\Middleware\AuthMiddleware;

class AIController {
    private $aiService;

    public function __construct() {
        $this->aiService = new AIService();
    }

    public function handleRequest($method, $uri) {
        // Protect all AI endpoints
        $user = AuthMiddleware::authenticate();

        $action = $uri[3] ?? '';

        if ($method === 'GET' && $action === 'insights') {
            $this->getInsights();
        } elseif ($method === 'POST' && $action === 'chat') {
            $this->chat();
        } else {
            http_response_code(404);
            echo json_encode(['message' => 'Not found']);
        }
    }

    private function getInsights() {
        // Fetch raw attendance data (mocked for simplicity here)
        $prompt = "Based on recent workforce data showing 15% late arrivals on Mondays and an overall 92% attendance rate, predict absenteeism trends for next week and summarize employee productivity.";
        
        $insights = $this->aiService->generateResponse($prompt);
        
        echo json_encode([
            'insights' => $insights
        ]);
    }

    private function chat() {
        $data = json_decode(file_get_contents("php://input"));
        
        if (!isset($data->message)) {
            http_response_code(400);
            echo json_encode(['error' => 'Missing message']);
            return;
        }

        $prompt = "You are an HR AI assistant for an Enterprise Workforce Intelligence Platform. Answer this query: " . $data->message;
        $response = $this->aiService->generateResponse($prompt);

        echo json_encode([
            'reply' => $response
        ]);
    }
}
