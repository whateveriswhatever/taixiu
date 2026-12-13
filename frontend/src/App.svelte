<script>
  import { onMount } from 'svelte';
  import GameBoard from './components/GameBoard.svelte';
  import { writable } from 'svelte/store';

  export const round = writable(null);
  export const authToken = writable('');
  export const connectionStatus = writable('disconnected');

  let socket;

  // Initialize WebSocket connection once token is set
  const initWebSocket = (token) => {
    const url = token ? `/ws?token=${token}` : '/ws';
    socket = new WebSocket(url);
    connectionStatus.set('connecting');

    socket.addEventListener('open', () => {
      connectionStatus.set('connected');
    });

    socket.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.event && msg.data) {
          // Broadcast events update the round store
          if (msg.event === 'ROUND_START' || msg.event === 'COUNTDOWN_TICK' || msg.event === 'BET_UPDATE' || msg.event === 'ROUND_SHAKING' || msg.event === 'ROUND_RESULT') {
            round.set(msg);
          }
        }
      } catch (e) {
        console.error('Invalid WS message', e);
      }
    });

    socket.addEventListener('close', () => {
      connectionStatus.set('disconnected');
      // Attempt reconnect after a short delay
      setTimeout(() => initWebSocket(token), 3000);
    });
  };

  // Listen for token changes to (re)connect
  $: if ($authToken !== undefined) {
    initWebSocket($authToken);
  }

  onMount(() => {
    // Try to load token from localStorage if present
    const saved = localStorage.getItem('taixiu_token');
    if (saved) {
      authToken.set(saved);
    }
  });
</script>

<main class="container mx-auto p-4">
  <h1 class="text-2xl font-bold mb-4">Tài Xỉu Realtime Dashboard</h1>
  {#if $connectionStatus === 'connected'}
    <GameBoard {round} />
  {:else if $connectionStatus === 'connecting'}
    <p>Đang kết nối tới server...</p>
  {:else}
    <p>Không có kết nối. Kiểm tra backend đang chạy.</p>
  {/if}
</main>

