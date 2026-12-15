class DepositPanel {
  constructor(token) {
    this.token = token;
    this.root = document.getElementById('modal-deposit');
    const get = id => document.getElementById('fund-' + id);
    this.login = get('login');
    this.order = get('order');
    this.status = get('status');
    this.wallet = get('wallet');
    this.details = get('details');
    this.history = get('history');
    this.qr = get('qr');
    this.qrError = get('qr-error');
    this.wait = get('wait');
    this.success = get('success');
    this.qr.onerror = () => {
      if (!this.selected) return;
      this.qr.hidden = true;
      this.qrError.hidden = false;
    };
    this.balance = get('balance');
    this.user = get('user');
    this.tabs = demo => {
      get('practice').hidden = !demo;
      get('account').hidden = demo;
      get('demo').setAttribute('aria-pressed', String(demo));
      get('real').setAttribute('aria-pressed', String(!demo));
    };
    get('demo').onclick = () => this.tabs(true);
    get('real').onclick = () => this.tabs(false);
    get('logout').onclick = () => this.logout();
    get('refresh').onclick = () => this.run(() => this.refresh());
    get('new').onclick = () => this.showOrder(null);

    this.login.onsubmit = event => {
      event.preventDefault();
      const register = event.submitter?.value === 'register';
      const credentials = Object.fromEntries(new FormData(this.login));
      this.run(async () => {
        if (register) {
          await this.api('auth/register', { ...credentials, display_name: credentials.username });
        }
        const result = await this.api('auth/login', credentials);
        this.token = result.access_token;
        this.login.reset();
        await this.refresh();
      });
    };
    for (const button of this.order.querySelectorAll('[data-value]')) {
      button.onclick = () => {
        this.order.elements.amount.value = button.dataset.value;
        this.order.requestSubmit();
      };
    }
    this.order.onsubmit = event => {
      event.preventDefault();
      this.run(async () => {
        const amount = this.order.elements.amount.valueAsNumber;
        // Keep the same key if the response is lost.
        if (this.request?.amount !== amount) this.request = { amount, request_id: crypto.randomUUID() };
        const order = await this.api('wallet/deposit', this.request);
        this.request = null;
        if (order.status === 'COMPLETED') {
          this.complete(await this.api('wallet/deposits/' + order.code));
        } else {
          this.showOrder(order);
          this.renderHistory(await this.api('wallet/deposits'));
        }
      });
    };
  }

  open() {
    this.tabs(location.protocol === 'file:');
    this.root.querySelector('[aria-pressed=true]').focus();
    if (this.selected) this.scheduleCheck();
    if (this.token) this.run(() => this.refresh());
  }

  logout() {
    this.token = '';
    localStorage.removeItem('taixiu_token');
    this.request = null;
    this.wallet.hidden = true;
    this.login.hidden = false;
    this.orders = [];
    this.history.replaceChildren();
    this.showOrder(null);
    this.status.textContent = '';
  }

  async api(path, data) {
    // server.py serves static files on port 8000. Vite proxies same-origin requests.
    const local = location.port === '8000' && ['localhost', '127.0.0.1'].includes(location.hostname);
    const base = local ? location.protocol + '//' + location.hostname +
      (path.startsWith('auth/') ? ':8001' : ':8002') : '';
    const headers = {};
    if (this.token) headers.Authorization = 'Bearer ' + this.token;
    if (data) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + '/api/v1/' + path, {
      method: data ? 'POST' : 'GET', headers, body: JSON.stringify(data),
      signal: AbortSignal.timeout(12000),
    });
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 401 && this.token) this.logout();
      throw new Error(typeof result.detail === 'string' ? result.detail :
        'Kiểm tra dữ liệu. Tên đăng nhập cần ít nhất 3 ký tự và mật khẩu từ 6 ký tự.');
    }
    return result;
  }

  async run(action) {
    if (this.busy) return;
    this.busy = true;
    const controls = this.root.querySelectorAll('#fund-account button, #fund-account input');
    controls.forEach(el => el.disabled = true);
    this.status.textContent = 'Đang xử lý…';
    try {
      this.status.textContent = (await action()) || '';
    } catch (error) {
      this.status.textContent = error.constructor === Error ? error.message :
        'Không thể kết nối. Vui lòng kiểm tra lịch sử trước khi thử lại.';
    } finally {
      controls.forEach(el => el.disabled = false);
      this.busy = false;
    }
  }

  money(amount) {
    return Number(amount).toLocaleString('vi-VN') + ' đ';
  }

  showOrder(order) {
    clearTimeout(this.timer);
    this.qr.removeAttribute('src');
    this.qr.hidden = true;
    this.qrError.hidden = true;
    this.selected = order?.status === 'PENDING' ? order.code : null;
    this.details.hidden = !this.selected;
    this.order.hidden = !!this.selected;
    const list = this.details.querySelector('dl');
    list.replaceChildren();
    if (!this.selected) return;
    const params = new URLSearchParams({
      acc: order.account, bank: order.bank, amount: order.amount, des: order.code, template: 'qronly',
    });
    this.qr.src = 'https://vietqr.app/img?' + params;
    this.qr.hidden = false;
    this.wait.textContent = 'Đang chờ thanh toán…';
    this.root.querySelector('.modal-content').scrollTop = 0;
    this.scheduleCheck();
    for (const [key, value] of [
      ['Ngân hàng', order.bank], ['Số tài khoản', order.account],
      ['Người nhận', order.beneficiary], ['Số tiền', this.money(order.amount)],
      ['Nội dung', order.code],
    ]) {
      const term = document.createElement('dt');
      const desc = document.createElement('dd');
      term.textContent = key;
      desc.textContent = value;
      list.append(term, desc);
    }
  }

  scheduleCheck() {
    clearTimeout(this.timer);
    const code = this.selected;
    this.timer = setTimeout(async () => {
      if (code !== this.selected || !this.root.classList.contains('active')) return;
      if (this.busy || document.hidden || this.wallet.parentElement.hidden) {
        this.scheduleCheck();
        return;
      }
      try {
        const order = await this.api('wallet/deposits/' + code);
        if (code !== this.selected || this.busy || !this.root.classList.contains('active')) return;
        if (order.status === 'COMPLETED' && !this.wallet.parentElement.hidden) {
          this.complete(order);
          return;
        }
        this.wait.textContent = 'Đang chờ thanh toán…';
      } catch (error) {
        if (!this.token) {
          this.status.textContent = 'Vui lòng đăng nhập lại để kiểm tra giao dịch.';
          return;
        }
        this.wait.textContent = 'Đang kết nối lại. Nếu đã chuyển tiền, vui lòng không chuyển thêm.';
      } finally {
        if (code === this.selected) this.scheduleCheck();
      }
    }, 3000);
  }

  complete(order) {
    this.showOrder(null);
    this.balance.textContent = this.money(order.balance);
    this.renderHistory((this.orders || []).map(item => item.code === order.code ? order : item));
    document.getElementById('fund-credit').textContent =
      'Đã cộng ' + this.money(order.amount) + ' vào ví tài khoản của bạn.';
    document.getElementById('fund-total').textContent = 'Số dư khả dụng: ' + this.money(order.balance);
    if (this.root.classList.contains('active') && !this.success.open) this.success.showModal();
  }

  async refresh() {
    const orders = await this.api('wallet/deposits');
    const wallet = await this.api('wallet/me');
    this.user.textContent = 'Ví #' + wallet.user_id + ' · Số dư khả dụng';
    this.balance.textContent = this.money(wallet.balance);
    this.wallet.hidden = false;
    this.login.hidden = true;
    this.renderHistory(orders);
    if (this.selected) {
      const latest = await this.api('wallet/deposits/' + this.selected);
      if (latest.code !== this.selected) return;
      if (latest.status === 'COMPLETED') this.complete(latest);
      else this.scheduleCheck();
    }
  }

  renderHistory(orders) {
    this.orders = orders;
    this.history.textContent = orders.length ? '' : 'Chưa có yêu cầu nạp tiền.';
    for (const order of orders) {
      const paid = order.status === 'COMPLETED';
      const row = document.createElement(paid ? 'div' : 'button');
      row.textContent = order.code;
      const label = document.createElement('span');
      label.textContent = this.money(order.amount) + (paid ? ' · Đã nạp' : ' · Đang chờ');
      if (paid) label.className = 'paid';
      row.append(label);
      if (!paid) row.onclick = () => {
        this.showOrder(order);
        this.root.querySelector('.modal-content').scrollTop = 0;
      };
      this.history.append(row);
    }
  }
}
