/**
 * Dice Renderer cho Xí Ngầu Tài Xỉu Việt Nam
 * Mặt 1: Điểm đỏ to chính giữa (Nhất đỏ truyền thống).
 * Mặt 4: 4 điểm đỏ cân đối.
 * Mặt 2, 3, 5, 6: Các chấm đen bóng bẩy có độ chìm sâu 3D.
 */
class DiceRenderer {
  /**
   * Tạo chuỗi SVG cho một mặt xúc xắc (1 đến 6)
   */
  static renderDiceSVG(value, size = 64) {
    const val = Math.max(1, Math.min(6, parseInt(value, 10) || 1));
    const isRed1 = val === 1;
    const isRed4 = val === 4;

    const redColor = '#e50914';
    const blackColor = '#1a1a1a';
    const dotColor = (isRed1 || isRed4) ? redColor : blackColor;

    // Tọa độ các chấm trên lưới 100x100
    const dotPositions = {
      1: [[50, 50, 16, redColor]], // Mặt 1: 1 chấm đỏ siêu to
      2: [[30, 30, 9, blackColor], [70, 70, 9, blackColor]],
      3: [[28, 28, 8, blackColor], [50, 50, 8, blackColor], [72, 72, 8, blackColor]],
      4: [
        [30, 30, 8.5, redColor], [70, 30, 8.5, redColor],
        [30, 70, 8.5, redColor], [70, 70, 8.5, redColor]
      ],
      5: [
        [28, 28, 8, blackColor], [72, 28, 8, blackColor],
        [50, 50, 8, blackColor],
        [28, 72, 8, blackColor], [72, 72, 8, blackColor]
      ],
      6: [
        [30, 25, 7.5, blackColor], [70, 25, 7.5, blackColor],
        [30, 50, 7.5, blackColor], [70, 50, 7.5, blackColor],
        [30, 75, 7.5, blackColor], [70, 75, 7.5, blackColor]
      ]
    };

    const dots = dotPositions[val] || dotPositions[1];

    let dotsMarkup = '';
    dots.forEach(([cx, cy, r, color]) => {
      dotsMarkup += `
        <!-- Vòng đổ bóng lõm của chấm xí ngầu -->
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" />
        <circle cx="${cx - r * 0.2}" cy="${cy - r * 0.2}" r="${r * 0.3}" fill="rgba(255,255,255,0.45)" />
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="0.8" />
      `;
    });

    return `
      <svg class="dice-svg dice-val-${val}" width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <!-- Gradient đổ bóng thân xí ngầu ngà voi cao cấp -->
          <linearGradient id="diceGrad_${val}_${size}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="65%" stop-color="#f5f2e9"/>
            <stop offset="100%" stop-color="#ded8c8"/>
          </linearGradient>
          <radialGradient id="sheen_${val}" cx="30%" cy="30%" r="70%">
            <stop offset="0%" stop-color="rgba(255,255,255,0.8)"/>
            <stop offset="50%" stop-color="rgba(255,255,255,0)"/>
          </radialGradient>
          <filter id="diceShadow" x="-20%" y="-20%" width="150%" height="150%">
            <feDropShadow dx="3" dy="6" stdDeviation="4" flood-color="rgba(0,0,0,0.6)" />
          </filter>
        </defs>

        <!-- Thân xí ngầu bo góc mạ ngà -->
        <rect x="6" y="6" width="88" height="88" rx="20" ry="20"
              fill="url(#diceGrad_${val}_${size})"
              stroke="#cfc6b0" stroke-width="2" />
        
        <!-- Ánh sáng bóng góc trên -->
        <rect x="8" y="8" width="84" height="84" rx="18" ry="18"
              fill="url(#sheen_${val})" />

        <!-- Các chấm xí ngầu -->
        ${dotsMarkup}
      </svg>
    `;
  }

  /**
   * Cập nhật 3 viên xúc xắc trên đĩa
   * @param {HTMLElement} containerElement
   * @param {Array<number>} diceValues e.g. [3, 5, 6]
   */
  static renderDiceSet(containerElement, diceValues = [1, 2, 3]) {
    if (!containerElement) return;

    // Góc xoay ngẫu nhiên nhẹ nhàng cho tự nhiên như khi mở bát thật
    const rotations = [
      (Math.random() * 24 - 12),
      (Math.random() * 24 - 12),
      (Math.random() * 24 - 12)
    ];

    containerElement.innerHTML = `
      <div class="dice-trio">
        <div class="dice-wrapper dice-1" style="transform: rotate(${rotations[0]}deg);">
          ${this.renderDiceSVG(diceValues[0], 68)}
        </div>
        <div class="dice-wrapper dice-2" style="transform: rotate(${rotations[1]}deg);">
          ${this.renderDiceSVG(diceValues[1], 68)}
        </div>
        <div class="dice-wrapper dice-3" style="transform: rotate(${rotations[2]}deg);">
          ${this.renderDiceSVG(diceValues[2], 68)}
        </div>
      </div>
    `;
  }
}

window.DiceRenderer = DiceRenderer;
