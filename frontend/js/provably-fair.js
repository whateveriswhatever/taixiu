/**
 * Provably Fair Verifier (Kiểm Chứng Tính Minh Bạch)
 * Thuật toán SHA-256 & HMAC-SHA256 chuẩn hóa tương thích 100% với backend FastAPI.
 */
class ProvablyFair {
  /**
   * Tính SHA-256 của chuỗi văn bản
   */
  static async sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Tính HMAC-SHA256
   */
  static async hmacSha256(keyStr, messageStr) {
    const enc = new TextEncoder();
    const keyData = enc.encode(keyStr);
    const msgData = enc.encode(messageStr);

    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const signature = await crypto.subtle.sign('HMAC', cryptoKey, msgData);
    return new Uint8Array(signature);
  }

  /**
   * Sinh 3 mặt xúc xắc từ Server Seed, Client Seed và Nonce/RoundId
   */
  static async generateDice(serverSeed, clientSeed, nonce) {
    const message = `${clientSeed}:${nonce}`;
    const digest = await this.hmacSha256(serverSeed, message);

    // Lấy 4 bytes đầu cho mỗi viên xí ngầu theo big-endian
    const view = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
    const d1 = (view.getUint32(0, false) % 6) + 1;
    const d2 = (view.getUint32(4, false) % 6) + 1;
    const d3 = (view.getUint32(8, false) % 6) + 1;

    return [d1, d2, d3];
  }

  /**
   * Kiểm chứng toàn diện một phiên cược
   */
  static async verifyRound({ serverSeed, serverSeedHash, clientSeed, nonce }) {
    const computedHash = await this.sha256(serverSeed);
    const isHashValid = computedHash.toLowerCase() === (serverSeedHash || '').toLowerCase();

    const [d1, d2, d3] = await this.generateDice(serverSeed, clientSeed, nonce);
    const total = d1 + d2 + d3;
    const isTriple = (d1 === d2 && d2 === d3);

    let result = 'XIU';
    if (isTriple) {
      result = 'TRIPLE';
    } else if (total >= 11) {
      result = 'TAI';
    }

    return {
      isValid: isHashValid,
      computedHash,
      expectedHash: serverSeedHash,
      dice: [d1, d2, d3],
      total,
      result,
      isTriple
    };
  }
}

window.ProvablyFair = ProvablyFair;
