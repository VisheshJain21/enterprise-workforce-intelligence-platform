<?php
namespace App\Services;

use GuzzleHttp\Client;

class AIService {
    private $client;
    private $apiKey;
    
    public function __construct() {
        $this->client = new Client();
        // Using Groq or OpenAI
        $this->apiKey = $_ENV['GROQ_API_KEY'] ?? $_ENV['OPENAI_API_KEY'] ?? '';
    }

    public function generateResponse($prompt) {
        if (empty($this->apiKey) || strpos($this->apiKey, 'your_') !== false) {
            $demoInsights = [
                "⚠️ <b>Alert:</b> Predicted absenteeism risk increased by 12% this week due to upcoming holidays. Recommend preemptive staff allocation.",
                "📈 <b>Department Stability:</b> Engineering department attendance remains highly stable at 94%.",
                "📉 <b>Pattern Detected:</b> The HR team shows a slight 3% increase in late check-ins over the past 4 days.",
                "🏆 <b>Top Performers:</b> 5 employees in Sales show consistent attendance patterns with 0 late arrivals this quarter.",
                "💡 <b>Optimization:</b> Shifting the morning standup by 15 minutes could reduce late arrivals in the Engineering department by an estimated 22% based on current traffic patterns.",
                "📊 <b>Workforce Health:</b> Overall productivity remains high at 88% across all departments, tracking above the quarterly average."
            ];
            
            shuffle($demoInsights);
            return implode("\n\n", array_slice($demoInsights, 0, 3));
        }

        try {
            // Assume using Groq API as an example, structure is similar to OpenAI
            $response = $this->client->post('https://api.groq.com/openai/v1/chat/completions', [
                'headers' => [
                    'Authorization' => 'Bearer ' . $this->apiKey,
                    'Content-Type' => 'application/json'
                ],
                'json' => [
                    'model' => 'mixtral-8x7b-32768',
                    'messages' => [
                        ['role' => 'user', 'content' => $prompt]
                    ],
                    'max_tokens' => 500
                ]
            ]);

            $body = json_decode($response->getBody(), true);
            return $body['choices'][0]['message']['content'] ?? "No response generated.";
        } catch (\Exception $e) {
            error_log("AI Service Error: " . $e->getMessage());
            return "An error occurred while generating insights.";
        }
    }
}
