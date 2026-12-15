/**
 * Main Application Controller - Tài Xỉu Hoàng Gia (Vietnamese Style)
 */
class TaiXiuApp {
  constructor() {
    this.user = {
      username: localStorage.getItem('taixiu_user_name') || 'ĐạiGia_VN88',
      balance: parseFloat(localStorage.getItem('taixiu_user_balance')) || 10000000,
      vipLevel: parseInt(localStorage.getItem('taixiu_user_vip'), 10) || 5,
      token: localStorage.getItem('taixiu_token') || ''
    };
    window.currentUser = this.user;

    // Trạng thái cược của ván hiện tại
    this.currentBets = {
      TAI: 0,
      XIU: 0,
      TRIPLE_ANY: 0
    };
    this.lastRoundBets = null; // Dùng cho nút "Cược Lại"

    // Mệnh giá phỉnh đang chọn
    this.selectedChipValue = 50000; // Mặc định 50K
    this.chips = [
      { val: 1000, label: '1K', class: 'chip-1k' },
      { val: 5000, label: '5K', class: 'chip-5k' },
      { val: 10000, label: '10K', class: 'chip-10k' },
      { val: 50000, label: '50K', class: 'chip-50k' },
      { val: 100000, label: '100K', class: 'chip-100k' },
      { val: 500000, label: '500K', class: 'chip-500k' },
      { val: 1000000, label: '1M', class: 'chip-1m' },
      { val: 5000000, label: '5M', class: 'chip-5m' },
      { val: 10000000, label: '10M', class: 'chip-10m' }
    ];

    // Trạng thái phiên hiện tại
    this.round = {
      round_id: 108520,
      status: 'BETTING', // BETTING -> SHAKING -> SQUEEZING -> SETTLED
      countdown: 35,
      server_seed_hash: '',
      server_seed: '',
      client_seed: 'tai_xiu_vietnam_2026',
      dice: [3, 4, 5],
      total: 12,
      result: 'TAI',
      is_triple: false,
      tai_total_amount: 320500000,
      tai_total_players: 1420,
      xiu_total_amount: 295800000,
      xiu_total_players: 1310
    };

    this.betHistory = JSON.parse(localStorage.getItem('taixiu_user_history') || '[]');
    this.isOnlineWS = false;
    this.ws = null;
    this.timerInterval = null;
    this.simulatedBetInterval = null;

    this._initElements();
    this._bindEvents();
    this._initSubsystems();
    this._startApp();
  }

  _initElements() {
    this.el = {
      // Header & User
      userName: document.getElementById('user-name'),
      userVip: document.getElementById('user-vip'),
      userBalance: document.getElementById('user-balance'),
      btnDeposit: document.getElementById('btn-deposit'),
      btnSound: document.getElementById('btn-sound'),
      btnRules: document.getElementById('btn-rules'),
      btnHistory: document.getElementById('btn-history'),
      btnFairness: document.getElementById('btn-fairness'),
      btnSoiCauModal: document.getElementById('btn-soicau-modal'),

      // Trạng thái phiên
      roundIdText: document.getElementById('round-id-text'),
      roundStatusBadge: document.getElementById('round-status-badge'),
      countdownNumber: document.getElementById('countdown-number'),
      countdownRing: document.getElementById('countdown-ring'),
      serverSeedHashShort: document.getElementById('server-seed-hash-short'),

      // Bàn cược
      plate: document.getElementById('game-plate'),
      bowl: document.getElementById('game-bowl'),
      diceContainer: document.getElementById('dice-container'),
      squeezeGuide: document.getElementById('squeeze-guide'),
      btnQuickOpen: document.getElementById('btn-quick-open'),
      btnToggleSqueeze: document.getElementById('btn-toggle-squeeze'),
      squeezeStatusLabel: document.getElementById('squeeze-status-label'),

      // Cửa cược Tài / Xỉu
      areaTai: document.getElementById('bet-area-tai'),
      areaXiu: document.getElementById('bet-area-xiu'),
      areaTriple: document.getElementById('bet-area-triple'),
      taiMoney: document.getElementById('tai-money'),
      taiPlayers: document.getElementById('tai-players'),
      taiUserBet: document.getElementById('tai-user-bet'),
      xiuMoney: document.getElementById('xiu-money'),
      xiuPlayers: document.getElementById('xiu-players'),
      xiuUserBet: document.getElementById('xiu-user-bet'),
      tripleUserBet: document.getElementById('triple-user-bet'),

      // Phỉnh cược & Nút hành động
      chipsTrack: document.getElementById('chips-track'),
      btnRebet: document.getElementById('btn-rebet'),
      btnDouble: document.getElementById('btn-double'),
      btnAllIn: document.getElementById('btn-allin'),
      btnClear: document.getElementById('btn-clear'),

      // Soi cầu & Chat
      miniSoiCau: document.getElementById('mini-soicau-bar'),
      chatMessages: document.getElementById('chat-messages'),
      chatInput: document.getElementById('chat-input'),
      chatSend: document.getElementById('btn-chat-send'),
      marquee: document.getElementById('bigwin-marquee'),

      // Result Announcement Banner
      resultBanner: document.getElementById('result-banner'),
      resultText: document.getElementById('result-text'),
      winPopup: document.getElementById('win-popup'),
      winAmountText: document.getElementById('win-amount-text'),

      // Modals
      modals: {
        deposit: document.getElementById('modal-deposit'),
        rules: document.getElementById('modal-rules'),
        history: document.getElementById('modal-history'),
        fairness: document.getElementById('modal-fairness'),
        soicau: document.getElementById('modal-soicau')
      }
    };
  }

  _initSubsystems() {
    // 1. Khởi tạo BowlController (Nặn Bát)
    this.bowlController = new BowlController({
      bowlElement: this.el.bowl,
      plateElement: this.el.plate,
      diceContainer: this.el.diceContainer,
      squeezeGuideElement: this.el.squeezeGuide,
      onReveal: (info) => this._onBowlRevealed(info)
    });

    // 2. Khởi tạo Soi Cầu
    this.soiCauManager = new SoiCauManager({
      miniBarElement: this.el.miniSoiCau,
      modalElement: this.el.modals.soicau
    });
    window.soiCauManager = this.soiCauManager;

    // 3. Khởi tạo Chat
    this.chatManager = new ChatManager({
      messagesContainer: this.el.chatMessages,
      inputElement: this.el.chatInput,
      sendButton: this.el.chatSend,
      marqueeContainer: this.el.marquee
    });

    // Cập nhật nhãn trạng thái nặn
    this._updateSqueezeToggleLabel();
  }

  _bindEvents() {
    // Render danh sách phỉnh cược
    this._renderChips();

    // Đặt cược khi click vào các cửa
    this.el.areaTai.addEventListener('click', () => this.placeBet('TAI'));
    this.el.areaXiu.addEventListener('click', () => this.placeBet('XIU'));
    this.el.areaTriple.addEventListener('click', () => this.placeBet('TRIPLE_ANY'));

    // Thao tác cược nhanh
    this.el.btnRebet.addEventListener('click', () => this.rebet());
    this.el.btnDouble.addEventListener('click', () => this.doubleBets());
    this.el.btnAllIn.addEventListener('click', () => this.allIn());
    this.el.btnClear.addEventListener('click', () => this.clearCurrentBets());

    // Nút mở nhanh khi đang nặn bát
    if (this.el.btnQuickOpen) {
      this.el.btnQuickOpen.addEventListener('click', () => {
        this.bowlController.quickOpen();
      });
    }

    // Nút Bật/Tắt chế độ nặn
    if (this.el.btnToggleSqueeze) {
      this.el.btnToggleSqueeze.addEventListener('click', () => {
        const next = !this.bowlController.isSqueezeMode;
        this.bowlController.setSqueezeMode(next);
        this._updateSqueezeToggleLabel();
        if (window.soundEngine) window.soundEngine.playChip();
      });
    }

    // Bật/Tắt âm thanh
    const renderSound = () => {
      const muted = window.soundEngine.isMuted();
      this.el.btnSound.setAttribute('aria-pressed', String(!muted));
      this.el.btnSound.querySelector('use').setAttribute('href', muted ? '#i-mute' : '#i-sound');
    };
    renderSound();
    this.el.btnSound.addEventListener('click', () => {
      window.soundEngine.toggleMute();
      renderSound();
    });

    // Mở các modal
    const deposits = new DepositPanel(this.user.token);
    this.el.btnDeposit.addEventListener('click', () => {
      this.openModal('deposit');
      deposits.open();
    });
    this.el.btnRules.addEventListener('click', () => this.openModal('rules'));
    this.el.btnHistory.addEventListener('click', () => {
      this._renderHistoryModal();
      this.openModal('history');
    });
    this.el.btnFairness.addEventListener('click', () => {
      this._renderFairnessModal();
      this.openModal('fairness');
    });
    this.el.btnSoiCauModal.addEventListener('click', () => {
      this.soiCauManager.renderDetailedModal('bead');
      this.openModal('soicau');
    });

    // Đóng modal khi bấm nút X hoặc click ngoài nền
    document.querySelectorAll('.modal-close, .modal-backdrop').forEach(el => {
      el.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal-container');
        if (modal) modal.classList.remove('active');
      });
    });

    // Nạp tiền demo nhanh
    document.querySelectorAll('.btn-quick-deposit').forEach(btn => {
      btn.addEventListener('click', () => {
        const amount = parseFloat(btn.dataset.amount || 0);
        this.addBalance(amount);
        this.closeModal('deposit');
        if (window.soundEngine) window.soundEngine.playWin();
      });
    });
  }

  _renderChips() {
    this.el.chipsTrack.innerHTML = '';
    this.chips.forEach(chip => {
      const chipEl = document.createElement('button');
      chipEl.setAttribute('aria-pressed', String(chip.val === this.selectedChipValue));
      chipEl.className = `poker-chip ${chip.class}`;
      chipEl.dataset.val = chip.val;
      chipEl.innerHTML = `
        <div class="chip-inner">
          <span class="chip-label">${chip.label}</span>
        </div>
      `;
      chipEl.addEventListener('click', () => {
        this.selectedChipValue = chip.val;
        this.el.chipsTrack.querySelector('[aria-pressed=true]').setAttribute('aria-pressed', 'false');
        chipEl.setAttribute('aria-pressed', 'true');
        if (window.soundEngine) window.soundEngine.playChip();
      });
      this.el.chipsTrack.appendChild(chipEl);
    });
  }

  _updateSqueezeToggleLabel() {
    if (!this.el.squeezeStatusLabel) return;
    const isMode = this.bowlController.isSqueezeMode;
    this.el.btnToggleSqueeze.setAttribute('aria-pressed', String(isMode));
  }

  _startApp() {
    this.updateUserUI();
    this._generateSampleHistory();
    this._tryConnectWebSocket();

    // Bắt đầu phiên cược mới ngay lập tức
    this._startNewRound();
  }

  /**
   * Tạo lịch sử mẫu khởi đầu nếu chưa có dữ liệu
   */
  _generateSampleHistory() {
    const samples = [];
    let curId = this.round.round_id - 30;
    for (let i = 0; i < 30; i++) {
      curId++;
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const d3 = Math.floor(Math.random() * 6) + 1;
      const total = d1 + d2 + d3;
      const is_triple = (d1 === d2 && d2 === d3);
      const result = is_triple ? 'TRIPLE' : (total >= 11 ? 'TAI' : 'XIU');

      samples.push({
        round_id: curId,
        dice: [d1, d2, d3],
        total,
        result,
        is_triple
      });
    }
    this.soiCauManager.setHistory(samples.reverse());
  }

  // =========================================================================
  // VÒNG LẶP GAME TÀI XỈU (GAME LOOP ENGINE)
  // =========================================================================

  async _startNewRound() {
    this.round.round_id++;
    this.round.status = 'BETTING';
    this.round.countdown = 35;

    // Sinh server seed bí mật và hash công khai chuẩn Provably Fair
    this.round.server_seed = Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map(b => b.toString(16).padStart(2, '0')).join('');
    this.round.server_seed_hash = await ProvablyFair.sha256(this.round.server_seed);

    // Xóa cược của phiên trước
    this.currentBets = { TAI: 0, XIU: 0, TRIPLE_ANY: 0 };
    this._updateBetAreasUI();

    // Đậy bát lại
    this.bowlController.coverBowl();

    // Cập nhật giao diện
    this.el.roundIdText.textContent = `#${this.round.round_id}`;
    this.el.serverSeedHashShort.textContent = `${this.round.server_seed_hash.substring(0, 5)}…${this.round.server_seed_hash.slice(-5)}`;
    this.el.roundStatusBadge.textContent = 'MỜI ĐẶT CƯỢC';
    this.el.roundStatusBadge.className = 'status-badge badge-betting';
    this._clearWinHighlights();

    if (this.el.resultBanner) {
      this.el.resultBanner.classList.remove('active');
    }
    if (this.el.winPopup) {
      this.el.winPopup.classList.remove('active');
    }

    // Reset tiền giả lập của 2 cửa
    this.round.tai_total_amount = Math.floor(250000000 + Math.random() * 150000000);
    this.round.xiu_total_amount = Math.floor(240000000 + Math.random() * 150000000);
    this.round.tai_total_players = Math.floor(1100 + Math.random() * 500);
    this.round.xiu_total_players = Math.floor(1050 + Math.random() * 500);
    this._renderTotalBetsUI();

    // Bắt đầu đếm ngược thời gian đặt cược
    this._startCountdownTimer();
    this._startSimulatedBets();
  }

  _startCountdownTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);

    this.timerInterval = setInterval(() => {
      this.round.countdown--;
      this._updateCountdownDisplay();

      if (this.round.countdown <= 5 && this.round.countdown > 0) {
        if (window.soundEngine) window.soundEngine.playTick(true);
      }

      if (this.round.countdown <= 0) {
        clearInterval(this.timerInterval);
        this._stopSimulatedBets();
        this._enterShakingPhase();
      }
    }, 1000);

    this._updateCountdownDisplay();
  }

  _updateCountdownDisplay() {
    const cd = Math.max(0, this.round.countdown);
    this.el.countdownNumber.textContent = cd || '';
    this.el.countdownRing.parentElement.style.visibility = cd ? 'visible' : 'hidden';

    if (this.el.countdownRing) {
      // 35 giây tổng
      const fraction = cd / 35;
      const offset = 283 * (1 - fraction);
      this.el.countdownRing.style.strokeDashoffset = offset;
      if (cd <= 5) {
        this.el.countdownRing.style.stroke = '#ff334b';
      } else {
        this.el.countdownRing.style.stroke = '#f5c518';
      }
    }
  }

  _startSimulatedBets() {
    this._stopSimulatedBets();
    this.simulatedBetInterval = setInterval(() => {
      if (this.round.status !== 'BETTING') return;
      // Nhảy tiền cược giả lập tạo cảm giác sôi động như sàn quốc tế
      const isTai = Math.random() > 0.48;
      const addedMoney = Math.floor((Math.random() * 50 + 5)) * 100000;
      if (isTai) {
        this.round.tai_total_amount += addedMoney;
        this.round.tai_total_players += Math.floor(Math.random() * 4) + 1;
      } else {
        this.round.xiu_total_amount += addedMoney;
        this.round.xiu_total_players += Math.floor(Math.random() * 4) + 1;
      }
      this._renderTotalBetsUI();
    }, 600);
  }

  _stopSimulatedBets() {
    if (this.simulatedBetInterval) {
      clearInterval(this.simulatedBetInterval);
      this.simulatedBetInterval = null;
    }
  }

  _renderTotalBetsUI() {
    this.el.taiMoney.textContent = `${Number(this.round.tai_total_amount).toLocaleString('vi-VN')} đ`;
    this.el.taiPlayers.textContent = `${Number(this.round.tai_total_players).toLocaleString('vi-VN')} người`;
    this.el.xiuMoney.textContent = `${Number(this.round.xiu_total_amount).toLocaleString('vi-VN')} đ`;
    this.el.xiuPlayers.textContent = `${Number(this.round.xiu_total_players).toLocaleString('vi-VN')} người`;
  }

  /**
   * Giai đoạn 2: Đóng cược và lắc bát
   */
  async _enterShakingPhase() {
    this.round.status = 'SHAKING';
    this.el.roundStatusBadge.textContent = 'ĐANG LẮC XÚC XẮC';
    this.el.roundStatusBadge.className = 'status-badge badge-shaking';

    // Tạo kết quả xúc xắc theo Provably Fair
    const [d1, d2, d3] = await ProvablyFair.generateDice(
      this.round.server_seed,
      this.round.client_seed,
      this.round.round_id
    );
    this.round.dice = [d1, d2, d3];
    this.round.total = d1 + d2 + d3;
    this.round.is_triple = (d1 === d2 && d2 === d3);
    this.round.result = this.round.is_triple ? 'TRIPLE' : (this.round.total >= 11 ? 'TAI' : 'XIU');

    // Đặt sẵn 3 viên xúc xắc lên đĩa (bát đang úp che khuất)
    DiceRenderer.renderDiceSet(this.el.diceContainer, this.round.dice);

    // Kích hoạt hiệu ứng xóc bát trong 2.8 giây
    this.bowlController.startShaking(2800);

    // Sau khi xóc xong -> Chuyển sang nặn bát
    setTimeout(() => {
      this._enterSqueezingPhase();
    }, 2850);
  }

  /**
   * Giai đoạn 3: Mời nặn bát / Mở bát
   */
  _enterSqueezingPhase() {
    this.round.status = 'SQUEEZING';
    this.el.roundStatusBadge.textContent = this.bowlController.isSqueezeMode ? 'MỜI NẶN BÁT' : 'ĐANG MỞ BÁT';
    this.el.roundStatusBadge.className = 'status-badge badge-squeezing';

    // Nếu người chơi tắt nặn bát, BowlController sẽ tự động hé mở
    // Ngược lại, cho người chơi 12 giây để nặn, nếu không nặn sẽ tự động mở
    if (this.bowlController.isSqueezeMode) {
      this.squeezeTimeout = setTimeout(() => {
        if (this.round.status === 'SQUEEZING' && !this.bowlController.isRevealed) {
          this.bowlController.quickOpen();
        }
      }, 12000);
    }
  }

  /**
   * Callback khi chiếc bát đã được nhấc mở hoàn toàn
   */
  _onBowlRevealed(info) {
    if (this.squeezeTimeout) clearTimeout(this.squeezeTimeout);
    this._settleRound();
  }

  /**
   * Giai đoạn 4: Trả thưởng & Công bố kết quả
   */
  _settleRound() {
    this.round.status = 'SETTLED';
    this.el.roundStatusBadge.textContent = `KẾT QUẢ: ${this.round.result === 'TAI' ? 'TÀI' : (this.round.result === 'XIU' ? 'XỈU' : 'BÃO')}`;
    this.el.roundStatusBadge.className = 'status-badge badge-settled';

    // Hiệu ứng phát sáng cửa thắng
    this._highlightWinningDoors();

    // Tính toán tiền thưởng
    let totalWin = 0;
    let netProfit = 0;

    const userTaiBet = this.currentBets.TAI || 0;
    const userXiuBet = this.currentBets.XIU || 0;
    const userTripleBet = this.currentBets.TRIPLE_ANY || 0;

    if (this.round.result === 'TAI' && userTaiBet > 0) {
      // Tỷ lệ 1:1 (Hoàn vốn + Tiền thắng 1:1)
      const win = userTaiBet * 2;
      totalWin += win;
      netProfit += userTaiBet;
    } else if (this.round.result === 'XIU' && userXiuBet > 0) {
      const win = userXiuBet * 2;
      totalWin += win;
      netProfit += userXiuBet;
    }

    if (this.round.is_triple && userTripleBet > 0) {
      // Bão bất kỳ ăn 1:30
      const win = userTripleBet * 31;
      totalWin += win;
      netProfit += userTripleBet * 30;
    }

    // Cập nhật số dư nếu trúng thưởng
    if (totalWin > 0) {
      this.addBalance(totalWin);
      if (this.round.is_triple) {
        if (window.soundEngine) window.soundEngine.playJackpot();
      } else {
        if (window.soundEngine) window.soundEngine.playWin();
      }
      this._showWinPopup(totalWin);
    }

    // Hiển thị banner kết quả phiên
    this._showResultBanner();

    // Thêm vào Soi Cầu
    this.soiCauManager.addRound({
      round_id: this.round.round_id,
      dice: this.round.dice,
      total: this.round.total,
      result: this.round.result,
      is_triple: this.round.is_triple,
      server_seed: this.round.server_seed,
      server_seed_hash: this.round.server_seed_hash
    });

    // Lưu vào lịch sử cá nhân nếu có đặt cược
    if (userTaiBet > 0 || userXiuBet > 0 || userTripleBet > 0) {
      this._saveUserBetHistory({
        round_id: this.round.round_id,
        bets: { ...this.currentBets },
        result: this.round.result,
        dice: this.round.dice,
        total: this.round.total,
        win: totalWin,
        profit: netProfit,
        time: new Date().toLocaleTimeString('vi-VN')
      });
      this.lastRoundBets = { ...this.currentBets };
    }

    // Chờ 6 giây để xem kết quả trước khi sang ván mới
    setTimeout(() => {
      this._startNewRound();
    }, 6000);
  }

  _highlightWinningDoors() {
    this._clearWinHighlights();
    if (this.round.result === 'TAI') {
      this.el.areaTai.classList.add('door-winner');
    } else if (this.round.result === 'XIU') {
      this.el.areaXiu.classList.add('door-winner');
    }

    if (this.round.is_triple) {
      this.el.areaTriple.classList.add('door-winner');
    }
  }

  _clearWinHighlights() {
    this.el.areaTai.classList.remove('door-winner');
    this.el.areaXiu.classList.remove('door-winner');
    this.el.areaTriple.classList.remove('door-winner');
  }

  _showResultBanner() {
    if (!this.el.resultBanner) return;
    const isTai = this.round.result === 'TAI';
    const isTriple = this.round.is_triple;

    let resTitle = isTai ? 'TÀI' : 'XỈU';
    let resCls = isTai ? 'text-red-500' : 'text-cyan-400';
    if (isTriple) {
      resTitle = 'BÃO TOÀN PHẦN';
      resCls = 'text-yellow-300';
    }

    this.el.resultText.innerHTML = `
      <span class="${resCls} font-extrabold text-2xl tracking-wider">${resTitle} ${this.round.total}</span>
      <span class="text-sm text-yellow-200 block mt-1">(${this.round.dice.join(' - ')})</span>
    `;
    this.el.resultBanner.classList.add('active');
  }

  _showWinPopup(amount) {
    if (!this.el.winPopup) return;
    this.el.winAmountText.textContent = `+${Number(amount).toLocaleString('vi-VN')} đ`;
    this.el.winPopup.classList.add('active');
    setTimeout(() => {
      this.el.winPopup.classList.remove('active');
    }, 4500);
  }

  // =========================================================================
  // QUẢN LÝ ĐẶT CƯỢC & VÍ TIỀN
  // =========================================================================

  placeBet(door) {
    if (this.round.status !== 'BETTING') {
      this._showToast('⚠️ Đã hết thời gian đặt cược! Vui lòng chờ phiên sau.');
      return;
    }

    const amount = this.selectedChipValue;
    if (this.user.balance < amount) {
      this._showToast('❌ Số dư không đủ! Bấm Nạp Tiền để nạp thêm demo.');
      return;
    }

    // Trừ số dư
    this.user.balance -= amount;
    this.currentBets[door] = (this.currentBets[door] || 0) + amount;

    this.updateUserUI();
    this._updateBetAreasUI();
    if (window.soundEngine) window.soundEngine.playChip();

    // Hiệu ứng phỉnh bay vào ô cược
    this._triggerChipFlyAnimation(door, amount);
  }

  rebet() {
    if (this.round.status !== 'BETTING') return;
    if (!this.lastRoundBets) {
      this._showToast('Chưa có dữ liệu cược của ván trước!');
      return;
    }
    const needed = (this.lastRoundBets.TAI || 0) + (this.lastRoundBets.XIU || 0) + (this.lastRoundBets.TRIPLE_ANY || 0);
    if (this.user.balance < needed) {
      this._showToast('❌ Không đủ số dư để cược lại!');
      return;
    }
    this.user.balance -= needed;
    this.currentBets.TAI += (this.lastRoundBets.TAI || 0);
    this.currentBets.XIU += (this.lastRoundBets.XIU || 0);
    this.currentBets.TRIPLE_ANY += (this.lastRoundBets.TRIPLE_ANY || 0);

    this.updateUserUI();
    this._updateBetAreasUI();
    if (window.soundEngine) window.soundEngine.playChip();
  }

  doubleBets() {
    if (this.round.status !== 'BETTING') return;
    const currentTotal = (this.currentBets.TAI || 0) + (this.currentBets.XIU || 0) + (this.currentBets.TRIPLE_ANY || 0);
    if (currentTotal === 0) {
      this._showToast('Hãy đặt cược trước khi chọn Gấp Đôi!');
      return;
    }
    if (this.user.balance < currentTotal) {
      this._showToast('❌ Không đủ số dư để gấp đôi!');
      return;
    }
    this.user.balance -= currentTotal;
    this.currentBets.TAI *= 2;
    this.currentBets.XIU *= 2;
    this.currentBets.TRIPLE_ANY *= 2;

    this.updateUserUI();
    this._updateBetAreasUI();
    if (window.soundEngine) window.soundEngine.playChip();
  }

  allIn() {
    if (this.round.status !== 'BETTING') return;
    if (this.user.balance <= 0) {
      this._showToast('Số dư của bạn đã hết!');
      return;
    }
    // Hỏi xác nhận tất tay
    const confirm = window.confirm(`Bạn có chắc muốn TẤT TAY toàn bộ ${Number(this.user.balance).toLocaleString('vi-VN')} đ vào phiên này?`);
    if (!confirm) return;

    // Mặc định tất tay vào cửa Tài hoặc Xỉu đã chọn, hoặc cửa Tài
    const targetDoor = (this.currentBets.XIU > this.currentBets.TAI) ? 'XIU' : 'TAI';
    const amount = this.user.balance;
    this.user.balance = 0;
    this.currentBets[targetDoor] += amount;

    this.updateUserUI();
    this._updateBetAreasUI();
    if (window.soundEngine) window.soundEngine.playChip();
    this._showToast(`🔥 ĐÃ TẤT TAY VÀO CỬA ${targetDoor === 'TAI' ? 'TÀI' : 'XỈU'}!`);
  }

  clearCurrentBets() {
    if (this.round.status !== 'BETTING') return;
    const totalToRefund = (this.currentBets.TAI || 0) + (this.currentBets.XIU || 0) + (this.currentBets.TRIPLE_ANY || 0);
    if (totalToRefund > 0) {
      this.user.balance += totalToRefund;
      this.currentBets = { TAI: 0, XIU: 0, TRIPLE_ANY: 0 };
      this.updateUserUI();
      this._updateBetAreasUI();
      if (window.soundEngine) window.soundEngine.playChip();
      this._showToast('Đã hủy toàn bộ cược phiên hiện tại.');
    }
  }

  _updateBetAreasUI() {
    const taiBet = this.currentBets.TAI || 0;
    const xiuBet = this.currentBets.XIU || 0;
    const tripleBet = this.currentBets.TRIPLE_ANY || 0;

    this.el.taiUserBet.textContent = taiBet > 0 ? `${Number(taiBet).toLocaleString('vi-VN')} đ` : '';
    this.el.xiuUserBet.textContent = xiuBet > 0 ? `${Number(xiuBet).toLocaleString('vi-VN')} đ` : '';
    this.el.tripleUserBet.textContent = tripleBet > 0 ? `${Number(tripleBet).toLocaleString('vi-VN')} đ` : '';
  }

  addBalance(amount) {
    this.user.balance += amount;
    this.updateUserUI();
    this._showToast(`+${Number(amount).toLocaleString('vi-VN')} đ đã được cộng vào tài khoản!`);
  }

  updateUserUI() {
    this.el.userBalance.textContent = `${Number(this.user.balance).toLocaleString('vi-VN')} đ`;
    this.el.userName.textContent = this.user.username;
    this.el.userVip.textContent = `VIP ${this.user.vipLevel}`;
    localStorage.setItem('taixiu_user_balance', this.user.balance);
    localStorage.setItem('taixiu_user_name', this.user.username);
    localStorage.setItem('taixiu_user_vip', this.user.vipLevel);
  }

  _triggerChipFlyAnimation(door, amount) {
    // Có thể gắn thêm particle hiệu ứng phỉnh bay
  }

  _saveUserBetHistory(record) {
    this.betHistory.unshift(record);
    if (this.betHistory.length > 50) this.betHistory.pop();
    localStorage.setItem('taixiu_user_history', JSON.stringify(this.betHistory));
  }

  // =========================================================================
  // MODALS & HELPERS
  // =========================================================================

  openModal(name) {
    const m = this.el.modals[name];
    if (m) m.classList.add('active');
  }

  closeModal(name) {
    const m = this.el.modals[name];
    if (m) m.classList.remove('active');
  }

  _renderHistoryModal() {
    const tbody = document.getElementById('history-table-body');
    if (!tbody) return;

    if (this.betHistory.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-yellow-300/60">Chưa có lịch sử cược nào</td></tr>';
      return;
    }

    tbody.innerHTML = this.betHistory.map(item => {
      const isWin = item.win > 0;
      const doors = [];
      if (item.bets.TAI > 0) doors.push(`Tài (${Number(item.bets.TAI).toLocaleString('vi-VN')})`);
      if (item.bets.XIU > 0) doors.push(`Xỉu (${Number(item.bets.XIU).toLocaleString('vi-VN')})`);
      if (item.bets.TRIPLE_ANY > 0) doors.push(`Bão (${Number(item.bets.TRIPLE_ANY).toLocaleString('vi-VN')})`);

      return `
        <tr class="border-b border-yellow-900/30">
          <td class="py-2.5 px-3 font-semibold text-yellow-400">#${item.round_id}</td>
          <td class="py-2.5 px-3 text-xs text-gray-300">${item.time}</td>
          <td class="py-2.5 px-3 text-xs">${doors.join(', ')}</td>
          <td class="py-2.5 px-3 font-bold ${item.result === 'TAI' ? 'text-red-400' : 'text-blue-400'}">
            ${item.result} (${item.dice ? item.dice.join('-') : ''} = ${item.total})
          </td>
          <td class="py-2.5 px-3 font-bold ${isWin ? 'text-green-400' : 'text-red-400'}">
            ${isWin ? `+${Number(item.profit).toLocaleString('vi-VN')} đ` : `-${Number(item.bets.TAI + item.bets.XIU + item.bets.TRIPLE_ANY).toLocaleString('vi-VN')} đ`}
          </td>
          <td class="py-2.5 px-3">
            <span class="px-2 py-0.5 rounded text-xs font-bold ${isWin ? 'bg-green-900/60 text-green-300' : 'bg-red-900/60 text-red-300'}">
              ${isWin ? 'THẮNG' : 'THUA'}
            </span>
          </td>
        </tr>
      `;
    }).join('');
  }

  _renderFairnessModal() {
    const elHash = document.getElementById('pf-server-hash');
    const elSeed = document.getElementById('pf-server-seed');
    const elClientSeed = document.getElementById('pf-client-seed');
    const elNonce = document.getElementById('pf-nonce');
    const elResult = document.getElementById('pf-calc-result');

    if (elHash) elHash.value = this.round.server_seed_hash || '';
    if (elSeed) elSeed.value = this.round.server_seed || '';
    if (elClientSeed) elClientSeed.value = this.round.client_seed || '';
    if (elNonce) elNonce.value = this.round.round_id || '';

    const btnVerify = document.getElementById('btn-verify-pf');
    if (btnVerify) {
      btnVerify.onclick = async () => {
        const seed = elSeed.value.trim();
        const hash = elHash.value.trim();
        const cSeed = elClientSeed.value.trim();
        const nonce = elNonce.value.trim();

        if (!seed) {
          alert('Server Seed sẽ được công bố ngay khi phiên kết thúc.');
          return;
        }

        const verify = await ProvablyFair.verifyRound({
          serverSeed: seed,
          serverSeedHash: hash,
          clientSeed: cSeed,
          nonce: nonce
        });

        if (elResult) {
          elResult.innerHTML = `
            <div class="p-3 rounded ${verify.isValid ? 'bg-emerald-950/80 border border-emerald-500 text-emerald-300' : 'bg-red-950/80 border border-red-500 text-red-300'}">
              <div class="font-bold mb-1">${verify.isValid ? '✅ KẾT QUẢ HOÀN TOÀN HỢP LỆ & MINH BẠCH' : '❌ SAI LỆCH MÃ BĂM!'}</div>
              <div class="text-xs">3 Mặt Xí Ngầu Tái Lập: <b>${verify.dice.join(' - ')}</b> (Tổng: <b>${verify.total}</b> - Cửa: <b>${verify.result}</b>)</div>
              <div class="text-xs mt-1 text-gray-300 break-all">Mã băm tính toán: ${verify.computedHash}</div>
            </div>
          `;
        }
      };
    }
  }

  _showToast(msg) {
    let toast = document.getElementById('app-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'app-toast';
      toast.className = 'app-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 2800);
  }

  _tryConnectWebSocket() {
    try {
      const loc = window.location;
      const wsProtocol = loc.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProtocol}//${loc.host}/ws`;

      this.ws = new WebSocket(wsUrl);
      this.ws.onopen = () => {
        this.isOnlineWS = true;
        console.log('Đã kết nối WebSocket thời gian thực tới Backend');
      };
      this.ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          // Đồng bộ sự kiện realtime nếu có server
        } catch (e) {}
      };
      this.ws.onclose = () => {
        this.isOnlineWS = false;
      };
    } catch (e) {
      this.isOnlineWS = false;
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.app = new TaiXiuApp();
});
