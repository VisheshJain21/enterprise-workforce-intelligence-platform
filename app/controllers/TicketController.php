<?php
namespace App\Controllers;

use App\Models\Ticket;
use App\Middleware\AuthMiddleware;

class TicketController {
    private $ticketModel;

    public function __construct() {
        $this->ticketModel = new Ticket();
    }

    public function handleRequest($method, $uri) {
        $user = AuthMiddleware::authenticate();

        $action = $uri[3] ?? '';

        if ($method === 'GET' && $action === 'list') {
            $this->getTickets();
        } elseif ($method === 'POST' && $action === 'create') {
            $this->createTicket($user);
        } else {
            http_response_code(404);
            echo json_encode(['message' => 'Not found']);
        }
    }

    private function getTickets() {
        $tickets = $this->ticketModel->getAll();
        echo json_encode(['tickets' => $tickets]);
    }

    private function createTicket($user) {
        $data = json_decode(file_get_contents("php://input"));
        
        if (!isset($data->title) || !isset($data->description)) {
            http_response_code(400);
            echo json_encode(['error' => 'Missing title or description']);
            return;
        }

        $priority = $data->priority ?? 'Medium';
        $departmentId = $data->department_id ?? null;

        $ticketId = $this->ticketModel->create($user->id, $data->title, $data->description, $departmentId, $priority);

        echo json_encode([
            'message' => 'Ticket created successfully',
            'ticket_id' => $ticketId
        ]);
    }
}
