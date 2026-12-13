/**
 * Bowl Controller (Cơ chế Bát Đĩa Úp & NẶN BÁT Tài Xỉu)
 * Cho phép người chơi dùng chuột hoặc chạm màn hình để kéo hé mở chiếc bát,
 * tạo cảm giác hồi hộp nặn từng nút xí ngầu theo đúng văn hóa Tài Xỉu Việt Nam!
 */
class BowlController {
  constructor(options = {}) {
    this.bowlEl = options.bowlElement;
    this.plateEl = options.plateElement;
    this.diceContainer = options.diceContainer;
    this.statusTextEl = options.statusTextElement;
    this.squeezeGuideEl = options.squeezeGuideElement;
    this.onRevealCallback = options.onReveal || (() => {});

    // Cài đặt chế độ nặn (mặc định BẬT)
    this.isSqueezeMode = localStorage.getItem('taixiu_squeeze_mode') !== 'false';
    this.isCovered = true;
    this.isShaking = false;
    this.isRevealed = false;
    this.canSqueeze = false;

    // Tọa độ drag
    this.isDragging = false;
    this.startX = 0;
    this.startY = 0;
    this.currentX = 0;
    this.currentY = 0;
    this.dragThreshold = 110; // Khoảng cách kéo tối thiểu để bung bát

    this._initEvents();
  }

  setSqueezeMode(enabled) {
    this.isSqueezeMode = enabled;
    localStorage.setItem('taixiu_squeeze_mode', enabled);
  }

  _initEvents() {
    if (!this.bowlEl) return;

    // Pointer events (Hỗ trợ cả Mouse và Touch trên điện thoại)
    this.bowlEl.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));
  }

  _onPointerDown(e) {
    if (!this.canSqueeze || this.isRevealed) return;
    this.isDragging = true;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.currentX = 0;
    this.currentY = 0;

    this.bowlEl.setPointerCapture(e.pointerId);
    this.bowlEl.style.transition = 'none';
    this.bowlEl.classList.add('dragging');
    if (this.squeezeGuideEl) {
      this.squeezeGuideEl.style.opacity = '0';
    }
    if (window.soundEngine) {
      window.soundEngine.playChip();
    }
  }

  _onPointerMove(e) {
    if (!this.isDragging || !this.canSqueeze || this.isRevealed) return;

    this.currentX = e.clientX - this.startX;
    this.currentY = e.clientY - this.startY;

    // Giới hạn khoảng cách kéo
    const distance = Math.hypot(this.currentX, this.currentY);
    const tiltX = (-this.currentY / 6).toFixed(1);
    const tiltY = (this.currentX / 6).toFixed(1);

    // Dịch chuyển và nghiêng bát theo tay người nặn
    this.bowlEl.style.transform = `translate3d(${this.currentX}px, ${this.currentY}px, 0) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;

    // Nếu kéo vượt quá ngưỡng nặn, tự động bung bát mở hẳn
    if (distance > this.dragThreshold) {
      this.isDragging = false;
      this.revealBowl(true);
    }
  }

  _onPointerUp(e) {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.bowlEl.classList.remove('dragging');

    const distance = Math.hypot(this.currentX, this.currentY);
    if (distance > this.dragThreshold * 0.75) {
      // Đã nặn được phần lớn -> Mở luôn
      this.revealBowl(true);
    } else {
      // Nhả tay khi chưa nặn đủ -> Bát tự trượt về vị trí cũ để nặn tiếp
      this.bowlEl.style.transition = 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
      this.bowlEl.style.transform = 'translate3d(0, 0, 0)';
      setTimeout(() => {
        if (!this.isRevealed) {
          this.bowlEl.style.transition = '';
        }
      }, 300);
      if (this.squeezeGuideEl) {
        this.squeezeGuideEl.style.opacity = '1';
      }
    }
  }

  /**
   * Đậy bát lại cho phiên mới
   */
  coverBowl() {
    this.isCovered = true;
    this.isRevealed = false;
    this.canSqueeze = false;
    this.isDragging = false;
    this.currentX = 0;
    this.currentY = 0;

    this.bowlEl.classList.remove('revealed', 'dragging', 'shaking');
    this.bowlEl.style.transition = 'transform 0.5s ease-out, opacity 0.5s ease-out';
    this.bowlEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
    this.bowlEl.style.opacity = '1';

    if (this.squeezeGuideEl) {
      this.squeezeGuideEl.style.display = 'none';
      this.squeezeGuideEl.style.opacity = '0';
    }
  }

  /**
   * Bắt đầu hiệu ứng xóc bát giòn tan
   */
  startShaking(durationMs = 2800) {
    this.coverBowl();
    this.isShaking = true;
    this.bowlEl.classList.add('shaking');
    this.plateEl.classList.add('shaking-plate');

    if (window.soundEngine) {
      window.soundEngine.playDiceShake(durationMs);
    }

    setTimeout(() => {
      this.stopShaking();
    }, durationMs);
  }

  /**
   * Dừng xóc bát và chuyển sang trạng thái chờ mở/nặn
   */
  stopShaking() {
    this.isShaking = false;
    this.bowlEl.classList.remove('shaking');
    this.plateEl.classList.remove('shaking-plate');

    if (this.isSqueezeMode) {
      // Bật chế độ nặn bát
      this.canSqueeze = true;
      if (this.squeezeGuideEl) {
        this.squeezeGuideEl.style.display = 'flex';
        setTimeout(() => {
          this.squeezeGuideEl.style.opacity = '1';
        }, 50);
      }
    } else {
      // Tự động mở sau 0.8 giây nếu tắt nặn
      setTimeout(() => {
        this.revealBowl(false);
      }, 800);
    }
  }

  /**
   * Mở hẳn bát và công bố kết quả
   */
  revealBowl(fromSqueeze = false) {
    if (this.isRevealed) return;
    this.isRevealed = true;
    this.canSqueeze = false;

    if (window.soundEngine) {
      window.soundEngine.playBowlOpen();
    }

    if (this.squeezeGuideEl) {
      this.squeezeGuideEl.style.opacity = '0';
      setTimeout(() => {
        this.squeezeGuideEl.style.display = 'none';
      }, 300);
    }

    // Hiệu ứng nhấc bát bay lên góc trên phải kèm làm mờ
    this.bowlEl.classList.add('revealed');
    this.bowlEl.style.transition = 'all 0.65s cubic-bezier(0.2, 0.8, 0.2, 1)';
    this.bowlEl.style.transform = 'translate3d(120px, -180px, 0) rotate(28deg) scale(0.65)';
    this.bowlEl.style.opacity = '0';

    // Kích hoạt callback thông báo kết quả
    setTimeout(() => {
      this.onRevealCallback({ fromSqueeze });
    }, 400);
  }

  /**
   * Nút Mở Nhanh khi đang trong chế độ nặn
   */
  quickOpen() {
    if (!this.isRevealed && (this.canSqueeze || this.isCovered)) {
      this.revealBowl(false);
    }
  }
}

window.BowlController = BowlController;
