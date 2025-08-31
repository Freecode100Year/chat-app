let clients = [];

addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);

  if (request.headers.get('Upgrade') === 'websocket') {
    const webSocketPair = new WebSocketPair();
    const [client, server] = Object.values(webSocketPair);

    handleWebSocket(server);
    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  if (url.pathname === '/') {
    return new Response(getChatPage(), {
      headers: { 'Content-Type': 'text/html' },
    });
  }

  return new Response('Not Found', { status: 404 });
}

function handleWebSocket(ws) {
  ws.accept();
  clients.push(ws);

  ws.addEventListener('message', event => {
    try {
      const msg = JSON.parse(event.data);
      const message = {
        username: msg.username || 'Anonymous',
        text: msg.text,
        timestamp: new Date().toISOString(),
      };

      clients.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify(message));
        }
      });
    } catch (error) {
      console.error('Error processing message:', error);
    }
  });

  ws.addEventListener('close', () => {
    clients = clients.filter(client => client !== ws);
  });

  ws.addEventListener('error', () => {
    clients = clients.filter(client => client !== ws);
  });
}

function getChatPage() {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Simple Real-Time Chat</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        #chat-container { max-width: 600px; margin: auto; }
        #messages { height: 300px; overflow-y: auto; border: 1px solid #ccc; padding: 10px; margin-bottom: 10px; }
        #username, #message { width: 100%; padding: 5px; margin-bottom: 5px; }
        #send-btn { padding: 5px 10px; }
      </style>
    </head>
    <body>
      <div id="chat-container">
        <h1>Simple Real-Time Chat</h1>
        <input type="text" id="username" placeholder="Enter your username" required>
        <div id="messages"></div>
        <input type="text" id="message" placeholder="Type a message" required>
        <button id="send-btn">Send</button>
      </div>
      <script>
        let ws;
        const messagesDiv = document.getElementById('messages');
        const usernameInput = document.getElementById('username');
        const messageInput = document.getElementById('message');
        const sendBtn = document.getElementById('send-btn');

        function connectWebSocket() {
          ws = new WebSocket('wss://' + window.location.host);
          
          ws.onmessage = event => {
            const msg = JSON.parse(event.data);
            const messageElement = document.createElement('div');
            messageElement.textContent = \`\${msg.username} (\${new Date(msg.timestamp).toLocaleTimeString()}): \${msg.text}\`;
            messagesDiv.appendChild(messageElement);
            messagesDiv.scrollTop = messagesDiv.scrollHeight;
          };

          ws.onclose = () => {
            setTimeout(connectWebSocket, 1000);
          };

          ws.onerror = () => {
            console.error('WebSocket error');
          };
        }

        connectWebSocket();

        sendBtn.addEventListener('click', () => {
          const username = usernameInput.value.trim() || 'Anonymous';
          const text = messageInput.value.trim();
          if (text && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ username, text }));
            messageInput.value = '';
          }
        });

        messageInput.addEventListener('keypress', event => {
          if (event.key === 'Enter') {
            sendBtn.click();
          }
        });
      </script>
    </body>
    </html>
  `;
}