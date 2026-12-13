/**
 * Soi Cầu Tài Xỉu Module (Bảng Vị, Cầu Bệt, Biểu Đồ Điểm Số & Phân Tích Thống Kê)
 * Chuẩn phong cách soi cầu của các cổng game tài xỉu hàng đầu Việt Nam.
 */
class SoiCauManager {
  constructor(options = {}) {
    this.miniBarEl = options.miniBarElement;
    this.modalEl = options.modalElement;
    this.history = [];
    this.maxHistory = 100;
  }

  /**
   * Cập nhật danh sách lịch sử phiên
   * @param {Array} rounds Mảng các phiên cược { round_id, dice: [d1, d2, d3], total, result, is_triple }
   */
  setHistory(rounds = []) {
    this.history = rounds.slice(0, this.maxHistory);
    this.renderMiniBar();
  }

  /**
   * Thêm phiên mới vào đầu hoặc cuối danh sách
   */
  addRound(round) {
    // Đảm bảo không trùng round_id
    if (this.history.some(r => r.round_id === round.round_id)) {
      return;
    }
    this.history.unshift(round);
    if (this.history.length > this.maxHistory) {
      this.history.pop();
    }
    this.renderMiniBar();
  }

  /**
   * Hiển thị thanh mini soi cầu dưới bàn cược
   */
  renderMiniBar() {
    if (!this.miniBarEl) return;

    if (this.history.length === 0) {
      this.miniBarEl.innerHTML = '<span class="text-xs text-yellow-300/60 py-2">Chưa có dữ liệu phiên</span>';
      return;
    }

    // Lấy 25 phiên gần nhất
    const recent = this.history.slice(0, 25);
    let html = '<div class="soicau-beads-container">';

    recent.forEach((r, idx) => {
      const isTai = r.result === 'TAI';
      const isTriple = r.is_triple;
      const isNewest = idx === 0;

      let beadClass = isTai ? 'bead-tai' : 'bead-xiu';
      let label = isTai ? 'T' : 'X';
      if (isTriple) {
        beadClass = 'bead-triple';
        label = 'B';
      }

      html += `
        <div class="soicau-bead ${beadClass} ${isNewest ? 'bead-newest' : ''}"
             title="Phiên #${r.round_id}: ${r.dice ? r.dice.join('-') : ''} = ${r.total} (${isTriple ? 'Bão' : isTai ? 'Tài' : 'Xỉu'})">
          <span class="bead-letter">${label}</span>
          <span class="bead-total">${r.total}</span>
        </div>
      `;
    });

    html += '</div>';

    // Thống kê nhanh tỷ lệ %
    const stats = this.getStats(50);
    html += `
      <div class="soicau-quick-stats">
        <span class="stat-badge stat-tai">Tài: ${stats.taiCount} (${stats.taiPercent}%)</span>
        <span class="stat-badge stat-xiu">Xỉu: ${stats.xiuCount} (${stats.xiuPercent}%)</span>
        ${stats.tripleCount > 0 ? `<span class="stat-badge stat-triple">Bão: ${stats.tripleCount}</span>` : ''}
      </div>
    `;

    this.miniBarEl.innerHTML = html;
  }

  /**
   * Tính toán các chỉ số thống kê
   */
  getStats(limit = 50) {
    const list = this.history.slice(0, limit);
    const totalRounds = list.length || 1;

    let taiCount = 0;
    let xiuCount = 0;
    let tripleCount = 0;
    let totalScore = 0;

    let currentStreak = 1;
    let maxTaiStreak = 0;
    let maxXiuStreak = 0;
    let lastResult = null;

    // Duyệt từ cũ tới mới để tính dây bệt
    const reversed = [...list].reverse();
    reversed.forEach(r => {
      totalScore += (r.total || 0);
      if (r.is_triple) tripleCount++;
      if (r.result === 'TAI') taiCount++;
      if (r.result === 'XIU') xiuCount++;

      if (r.result === lastResult) {
        currentStreak++;
      } else {
        currentStreak = 1;
        lastResult = r.result;
      }

      if (lastResult === 'TAI' && currentStreak > maxTaiStreak) maxTaiStreak = currentStreak;
      if (lastResult === 'XIU' && currentStreak > maxXiuStreak) maxXiuStreak = currentStreak;
    });

    return {
      totalRounds: list.length,
      taiCount,
      xiuCount,
      tripleCount,
      taiPercent: Math.round((taiCount / totalRounds) * 100),
      xiuPercent: Math.round((xiuCount / totalRounds) * 100),
      triplePercent: Math.round((tripleCount / totalRounds) * 100),
      avgScore: (totalScore / totalRounds).toFixed(1),
      maxTaiStreak,
      maxXiuStreak,
      lastStreak: currentStreak,
      lastResult: reversed.length > 0 ? reversed[reversed.length - 1].result : null
    };
  }

  /**
   * Render chi tiết modal Soi Cầu
   */
  renderDetailedModal(activeTab = 'bead') {
    if (!this.modalEl) return;

    const stats = this.getStats(50);
    const contentEl = this.modalEl.querySelector('.soicau-modal-body');
    if (!contentEl) return;

    let tabContent = '';
    if (activeTab === 'bead') {
      tabContent = this._renderBeadPlate();
    } else if (activeTab === 'bigroad') {
      tabContent = this._renderBigRoad();
    } else if (activeTab === 'chart') {
      tabContent = this._renderScoreChart();
    }

    // Dự đoán cầu thuật toán
    let trendPrediction = 'Cầu đang cân bằng. Đánh đều tay theo sở thích.';
    if (stats.lastStreak >= 3) {
      trendPrediction = `🔥 Cầu Bệt ${stats.lastResult === 'TAI' ? 'TÀI' : 'XỈU'} (${stats.lastStreak} tay)! Kinh nghiệm: Nên bám cầu bệt đến khi gãy.`;
    } else if (stats.taiPercent >= 65) {
      trendPrediction = `⚠️ Tỉ lệ TÀI áp đảo (${stats.taiPercent}%). Cảnh giác cầu sắp bẻ sang Xỉu.`;
    } else if (stats.xiuPercent >= 65) {
      trendPrediction = `⚠️ Tỉ lệ XỈU áp đảo (${stats.xiuPercent}%). Cảnh giác cầu sắp bẻ sang Tài.`;
    }

    contentEl.innerHTML = `
      <div class="soicau-header-summary">
        <div class="summary-card">
          <div class="label">Khảo Sát</div>
          <div class="val text-gold">${stats.totalRounds} Phiên</div>
        </div>
        <div class="summary-card">
          <div class="label">Cửa TÀI</div>
          <div class="val text-red-500">${stats.taiCount} (${stats.taiPercent}%)</div>
        </div>
        <div class="summary-card">
          <div class="label">Cửa XỈU</div>
          <div class="val text-blue-400">${stats.xiuCount} (${stats.xiuPercent}%)</div>
        </div>
        <div class="summary-card">
          <div class="label">Điểm TB</div>
          <div class="val text-yellow-300">${stats.avgScore} đ</div>
        </div>
        <div class="summary-card">
          <div class="label">Bệt Dài Nhất</div>
          <div class="val text-emerald-400">T:${stats.maxTaiStreak} | X:${stats.maxXiuStreak}</div>
        </div>
      </div>

      <div class="soicau-prediction-banner">
        <span class="prediction-icon">💡</span>
        <span class="prediction-text">${trendPrediction}</span>
      </div>

      <div class="soicau-tabs">
        <button class="soicau-tab-btn ${activeTab === 'bead' ? 'active' : ''}" onclick="window.soiCauManager.switchTab('bead')">
          Bảng Vị (6x15)
        </button>
        <button class="soicau-tab-btn ${activeTab === 'bigroad' ? 'active' : ''}" onclick="window.soiCauManager.switchTab('bigroad')">
          Cầu Bệt / Đường Thẳng
        </button>
        <button class="soicau-tab-btn ${activeTab === 'chart' ? 'active' : ''}" onclick="window.soiCauManager.switchTab('chart')">
          Biểu Đồ Điểm Số
        </button>
      </div>

      <div class="soicau-view-area">
        ${tabContent}
      </div>
    `;
  }

  switchTab(tabName) {
    this.renderDetailedModal(tabName);
  }

  /**
   * 1. Bảng vị (Bead Plate) 6 hàng
   */
  _renderBeadPlate() {
    const list = [...this.history].reverse().slice(-90);
    const rows = 6;
    const cols = 15;
    const matrix = Array.from({ length: rows }, () => Array(cols).fill(null));

    list.forEach((item, idx) => {
      const c = Math.floor(idx / rows);
      const r = idx % rows;
      if (c < cols) {
        matrix[r][c] = item;
      }
    });

    let html = '<div class="bead-plate-grid">';
    for (let r = 0; r < rows; r++) {
      html += '<div class="bead-plate-row">';
      for (let c = 0; c < cols; c++) {
        const item = matrix[r][c];
        if (item) {
          const isTai = item.result === 'TAI';
          const isTriple = item.is_triple;
          const cls = isTriple ? 'bead-triple' : (isTai ? 'bead-tai' : 'bead-xiu');
          const txt = isTriple ? 'B' : (isTai ? 'T' : 'X');
          html += `
            <div class="grid-bead ${cls}" title="Phiên #${item.round_id}: ${item.total} điểm">
              <span>${txt}</span>
              <span class="sub-num">${item.total}</span>
            </div>
          `;
        } else {
          html += '<div class="grid-bead bead-empty"></div>';
        }
      }
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  /**
   * 2. Cầu đường thẳng / Cầu bệt (Big Road)
   */
  _renderBigRoad() {
    const list = [...this.history].reverse().slice(-60);
    const columns = [];
    let currentCol = [];
    let currentResult = null;

    list.forEach(item => {
      if (!currentResult || item.result === currentResult) {
        currentCol.push(item);
        currentResult = item.result;
      } else {
        columns.push({ result: currentResult, items: currentCol });
        currentCol = [item];
        currentResult = item.result;
      }
    });
    if (currentCol.length > 0) {
      columns.push({ result: currentResult, items: currentCol });
    }

    // Hiển thị các cột cầu bệt
    let html = '<div class="big-road-container">';
    const displayCols = columns.slice(-18); // Lấy tối đa 18 cột gần nhất

    displayCols.forEach(col => {
      const isTai = col.result === 'TAI';
      html += `<div class="big-road-column col-${isTai ? 'tai' : 'xiu'}">`;
      col.items.forEach(item => {
        const isTriple = item.is_triple;
        const cls = isTriple ? 'road-ring-triple' : (isTai ? 'road-ring-tai' : 'road-ring-xiu');
        html += `
          <div class="road-ring ${cls}" title="Phiên #${item.round_id}: ${item.total} điểm">
            <span>${item.total}</span>
          </div>
        `;
      });
      html += '</div>';
    });
    html += '</div>';
    return html;
  }

  /**
   * 3. Biểu đồ điểm số SVG (Score Trend Chart 3 - 18)
   */
  _renderScoreChart() {
    const list = [...this.history].reverse().slice(-25);
    if (list.length < 2) {
      return '<div class="text-center py-8 text-yellow-300">Cần ít nhất 2 phiên để vẽ biểu đồ điểm số</div>';
    }

    const svgWidth = 680;
    const svgHeight = 220;
    const padding = 35;
    const w = svgWidth - padding * 2;
    const h = svgHeight - padding * 2;

    const minScore = 3;
    const maxScore = 18;
    const scoreRange = maxScore - minScore;

    // Tính tọa độ điểm
    const points = list.map((item, idx) => {
      const x = padding + (idx / (list.length - 1)) * w;
      const y = padding + h - ((item.total - minScore) / scoreRange) * h;
      return { x, y, item };
    });

    const pathD = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    // Đường trung bình 10.5 (Phân cách Tài / Xỉu)
    const midY = padding + h - ((10.5 - minScore) / scoreRange) * h;

    let circlesMarkup = '';
    points.forEach(p => {
      const isTai = p.item.result === 'TAI';
      const color = isTai ? '#ff334b' : '#00bcd4';
      circlesMarkup += `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="6" fill="${color}" stroke="#ffd700" stroke-width="1.5"/>
        <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="bold" fill="#ffffff">
          ${p.item.total}
        </text>
      `;
    });

    return `
      <div class="chart-wrapper">
        <svg class="score-chart-svg" viewBox="0 0 ${svgWidth} ${svgHeight}">
          <!-- Vạch phân chia mốc điểm -->
          <line x1="${padding}" y1="${midY}" x2="${svgWidth - padding}" y2="${midY}" stroke="rgba(255,215,0,0.5)" stroke-dasharray="4,4" stroke-width="1.5" />
          <text x="${svgWidth - padding + 5}" y="${midY + 4}" fill="#ffd700" font-size="10" font-weight="bold">10.5 (Tài/Xỉu)</text>

          <text x="${padding - 8}" y="${padding + 4}" fill="#ff334b" font-size="10" text-anchor="end">18 (Tài)</text>
          <text x="${padding - 8}" y="${svgHeight - padding + 4}" fill="#00bcd4" font-size="10" text-anchor="end">3 (Xỉu)</text>

          <!-- Đường line xu hướng -->
          <path d="${pathD}" fill="none" stroke="#f5c518" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>

          <!-- Các chấm tròn điểm số -->
          ${circlesMarkup}
        </svg>
      </div>
    `;
  }
}

window.SoiCauManager = SoiCauManager;
