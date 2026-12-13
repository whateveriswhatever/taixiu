/**
 * Live Chat & Community Announcements Module
 * Mô phỏng không khí sòng bài trực tuyến sôi động của các cổng game Việt.
 */
class ChatManager {
  constructor(options = {}) {
    this.messagesContainer = options.messagesContainer;
    this.inputElement = options.inputElement;
    this.sendButton = options.sendButton;
    this.marqueeContainer = options.marqueeContainer;

    this.messages = [];
    this.maxMessages = 60;
    this.botInterval = null;

    // Danh sách tên người chơi ảo đậm chất game thủ Việt
    this.botNames = [
      'Ngọc_Long_99', 'Đại_Gia_SàiGòn', 'Thánh_Soi_Cầu', 'Hà_Nội_Phố', 'Bách_Chiến_Vip',
      'Tuấn_Anh_B52', 'Minh_Khang_88', 'Hùng_Bá_Thiên_Hạ', 'Bảo_Bảo_Cute', 'Kiếm_Tiền_Mua_Sữa',
      'Chiến_Thần_Tài_Xỉu', 'Lộc_Phát_6868', 'Dân_Chơi_Xóm', 'Húp_Trọn_Cầu', 'Cậu_Út_Miền_Tây'
    ];

    // Các câu chat đặc trưng của cộng đồng Tài Xỉu Việt Nam
    this.cannedMessages = [
      'Tay này TÀI chắc như đinh đóng cột anh em ơi!',
      'Cầu bệt 4 tay rồi, cứ bám chặt lấy Tài mà húp',
      'Bẻ cầu sang XỈU thôi ae, không bẻ là muộn đấy',
      'Vừa vào tất tay 2 củ cửa Xỉu, run tay quá ae...',
      'Húp trọn 10 củ rồi! Cảm ơn anh em đã hô Tài nhé!',
      'Cầu 1-1 đẹp như tranh vẽ, ae cứ theo nhịp mà đánh',
      'Đánh nhỏ vui vẻ chờ bão thôi các bác',
      'Lâu lắm rồi chưa thấy bão 5-5-5!',
      'Có ai theo Xỉu cùng tôi không, giơ cánh tay lên nào',
      'Cứu em với các bác ơi, đang ngoài đảo xa quá...',
      'Đại gia vừa ăn 50 củ cửa Tài đỉnh chóp thật sự!',
      'Tay này ai mở bát rồi?',
      'Bát này nặn ra 1 nút đỏ là ấm lòng rồi',
      'Nặn ra 6 với 6 là xác định lượm lúa!',
      'Hôm nay đỏ thật sự, ăn thông 5 tay liền'
    ];

    this._init();
  }

  _init() {
    if (this.sendButton && this.inputElement) {
      this.sendButton.addEventListener('click', () => this.sendUserMessage());
      this.inputElement.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.sendUserMessage();
        }
      });
    }

    // Nạp một số tin nhắn ban đầu
    this._seedInitialMessages();
    this.startBotChats();
  }

  _seedInitialMessages() {
    const initialSamples = [
      { sender: 'Hệ Thống', vip: 'ADMIN', text: 'Chào mừng bạn đến với Tài Xỉu Hoàng Gia! Bàn chơi thử sử dụng tiền ảo.', isSystem: true },
      { sender: 'Lộc_Phát_6868', vip: 'VIP 5', text: 'Anh em vào bàn đông vui quá 😄', isSystem: false },
      { sender: 'Bách_Chiến_Vip', vip: 'VIP 7', text: 'Có ai thích tự nặn bát không?', isSystem: false },
      { sender: 'Thánh_Soi_Cầu', vip: 'VIP 3', text: 'Tui toàn kéo từ từ xem từng viên thôi', isSystem: false }
    ];

    initialSamples.forEach(msg => this.addMessage(msg));
  }

  /**
   * Bắt đầu luồng bot chat tự động ngẫu nhiên
   */
  startBotChats() {
    if (this.botInterval) clearInterval(this.botInterval);

    // Bot gửi tin ngẫu nhiên mỗi 4 - 8 giây
    const scheduleNext = () => {
      const delay = 4000 + Math.random() * 4500;
      this.botInterval = setTimeout(() => {
        this._generateRandomBotMessage();
        scheduleNext();
      }, delay);
    };
    scheduleNext();
  }

  _generateRandomBotMessage() {
    const sender = this.botNames[Math.floor(Math.random() * this.botNames.length)];
    const text = this.cannedMessages[Math.floor(Math.random() * this.cannedMessages.length)];
    const vipLevel = Math.floor(Math.random() * 8) + 1;

    this.addMessage({
      sender,
      vip: `VIP ${vipLevel}`,
      text,
      isSystem: false
    });
  }

  /**
   * Người chơi gửi tin nhắn cá nhân
   */
  sendUserMessage() {
    if (!this.inputElement) return;
    const text = this.inputElement.value.trim();
    if (!text) return;

    this.addMessage({
      sender: window.currentUser ? window.currentUser.username : 'Bạn (Đại Gia)',
      vip: window.currentUser ? `VIP ${window.currentUser.vipLevel || 5}` : 'VIP 5',
      text,
      isSelf: true
    });

    this.inputElement.value = '';
    if (window.soundEngine) {
      window.soundEngine.playChip();
    }
  }

  /**
   * Thêm tin nhắn vào khung chat
   */
  addMessage(msg) {
    this.messages.push(msg);
    if (this.messages.length > this.maxMessages) {
      this.messages.shift();
    }

    if (!this.messagesContainer) return;

    const el = document.createElement('div');
    el.className = `chat-msg ${msg.isSystem ? 'msg-system' : ''} ${msg.isSelf ? 'msg-self' : ''}`;

    let badgeClass = 'badge-vip';
    if (msg.isSystem) badgeClass = 'badge-system';
    if (msg.vip === 'VIP 7' || msg.vip === 'VIP 8') badgeClass = 'badge-svip';

    el.innerHTML = `
      <div class="msg-header">
        <span class="${badgeClass}">${msg.vip || 'VIP 1'}</span>
        <span class="msg-sender">${msg.sender}:</span>
      </div>
      <div class="msg-content">${this._escapeHTML(msg.text)}</div>
    `;

    this.messagesContainer.appendChild(el);
    if (this.messagesContainer.childElementCount > this.maxMessages) {
      this.messagesContainer.firstElementChild.remove();
    }
    // Tự động cuộn xuống dưới cùng
    this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
  }

  /**
   * Thông báo thắng lớn trên thanh banner chạy chữ
   */
  showBigWinMarquee(playerName, amount, betDoor) {
    if (!this.marqueeContainer) return;

    const formattedAmount = Number(amount).toLocaleString('vi-VN');
    this.marqueeContainer.innerHTML = `
      <div class="marquee-content animate-marquee">
        👑 Chúc mừng <b class="text-yellow-300">[${playerName}]</b> vừa thắng lớn <b class="text-green-400">+${formattedAmount} đ</b> tại cửa <b class="text-red-400">${betDoor}</b>! Chúc quý khách tài lộc viên mãn!
      </div>
    `;
  }

  _escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

window.ChatManager = ChatManager;
