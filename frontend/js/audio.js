/**
 * Audio Engine cho Tài Xỉu Hoàng Gia
 * Sử dụng Web Audio API thuần - Không phụ thuộc file ngoài, không lo lỗi 404/CORS.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('taixiu_sound_muted') === 'true';
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('taixiu_sound_muted', this.muted);
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  /**
   * Âm thanh đặt phỉnh cược (Tiếng cạch cạch kim loại / nhựa casino cao cấp)
   */
  playChip() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2200, t);
    osc.frequency.exponentialRampToValueAtTime(800, t + 0.04);

    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.05);

    // Kèm tiếng gõ nhẹ phụ tạo độ đanh
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(4500, t);
    gain2.gain.setValueAtTime(0.15, t);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    osc2.connect(gain2);
    gain2.connect(this.ctx.destination);
    osc2.start(t);
    osc2.stop(t + 0.02);
  }

  /**
   * Âm thanh lắc xí ngầu trong bát (Tiếng va đập lách cách giòn giã)
   */
  playDiceShake(durationMs = 2500) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const count = Math.floor(durationMs / 90);
    for (let i = 0; i < count; i++) {
      const delay = (i * 90 + Math.random() * 40) / 1000;
      const t = this.ctx.currentTime + delay;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      // Giả lập xúc xắc xương/nhựa gõ vào sứ
      osc.type = Math.random() > 0.5 ? 'square' : 'triangle';
      const baseFreq = 1200 + Math.random() * 1800;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(300, t + 0.04);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(baseFreq, t);
      filter.Q.setValueAtTime(3, t);

      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.045);
    }
  }

  /**
   * Âm thanh đếm ngược những giây cuối (Tiếng tích tắc hồi hộp)
   */
  playTick(isAlert = false) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = isAlert ? 'sawtooth' : 'sine';
    const freq = isAlert ? 980 : 750;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.05);

    gain.gain.setValueAtTime(isAlert ? 0.35 : 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.08);
  }

  /**
   * Âm thanh mở bát (Gió lướt whoosh & bát sứ nhấc lên)
   */
  playBowlOpen() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.exponentialRampToValueAtTime(900, t + 0.15);

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.2);
  }

  /**
   * Âm thanh chiến thắng (Hợp âm vui tươi & tiếng tiền rơi leng keng)
   */
  playWin() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const t = this.ctx.currentTime + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.35);
    });

    // Thêm tiếng xu rơi leng keng
    this.playCoinShower(6, 0.25);
  }

  /**
   * Chuỗi tiếng xu rơi khi trúng lớn hoặc ăn cược
   */
  playCoinShower(count = 8, startDelay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    for (let i = 0; i < count; i++) {
      const delay = startDelay + (i * 0.07 + Math.random() * 0.05);
      const t = this.ctx.currentTime + delay;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      const freq = 3000 + Math.random() * 2500;
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  /**
   * Âm thanh nổ hũ / Bão lớn
   */
  playJackpot() {
    if (this.muted) return;
    this.playWin();
    setTimeout(() => this.playCoinShower(15, 0), 400);
  }
}

window.soundEngine = new SoundEngine();
