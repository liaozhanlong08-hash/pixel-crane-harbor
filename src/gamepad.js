// Standard Gamepad API manager with edge-triggered buttons & dual-rumble
export class GamepadManager {
  constructor(statusEl) {
    this.statusEl = statusEl;
    this.prevButtons = new Map();
    this.prevAxesDir = { x: 0, y: 0 };
    this.activeIndex = null;
    this.connectedName = '';
    this.pulseTimer = null;

    this.justPressed = {
      drop: false,
      confirm: false,
      cancel: false,
      pause: false,
      mute: false,
      restart: false,
      up: false,
      down: false,
      left: false,
      right: false,
    };
    this.moveX = 0;

    window.addEventListener('gamepadconnected', (e) => {
      this.activeIndex = e.gamepad.index;
      this.connectedName = e.gamepad.id;
      this._updateBadge();
    });

    window.addEventListener('gamepaddisconnected', (e) => {
      if (this.activeIndex === e.gamepad.index) {
        this.activeIndex = null;
        this.connectedName = '';
      }
      this._updateBadge();
    });
  }

  _pulseBadge() {
    if (!this.statusEl) return;
    this.statusEl.classList.add('active-pulse');
    clearTimeout(this.pulseTimer);
    this.pulseTimer = setTimeout(() => {
      this.statusEl?.classList.remove('active-pulse');
    }, 150);
  }

  _updateBadge() {
    if (!this.statusEl) return;
    const label = this.statusEl.querySelector('.label');
    if (this.activeIndex !== null) {
      this.statusEl.classList.remove('disconnected');
      this.statusEl.classList.add('connected');
      const shortName = this.connectedName.split('(')[0].trim().slice(0, 14) || '手柄已连接';
      if (label) label.textContent = shortName;
    } else {
      this.statusEl.classList.remove('connected');
      this.statusEl.classList.add('disconnected');
      if (label) label.textContent = '未连接手柄';
    }
  }

  _getActiveGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (this.activeIndex !== null && pads[this.activeIndex]?.connected) {
      return pads[this.activeIndex];
    }
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) {
        this.activeIndex = i;
        this.connectedName = pads[i].id;
        this._updateBadge();
        return pads[i];
      }
    }
    if (this.activeIndex !== null) {
      this.activeIndex = null;
      this.connectedName = '';
      this._updateBadge();
    }
    return null;
  }

  poll() {
    for (const k of Object.keys(this.justPressed)) {
      this.justPressed[k] = false;
    }
    this.moveX = 0;

    const gp = this._getActiveGamepad();
    if (!gp) return;

    const prev = this.prevButtons.get(gp.index) || [];
    const curr = gp.buttons.map((b) => Boolean(b && (b.pressed || b.value > 0.5)));
    const edge = (idx) => Boolean(curr[idx] && !prev[idx]);

    // Confirm: A(0), RB(5), RT(7) | Cancel: B(1) | Drop: any of those
    this.justPressed.confirm = edge(0) || edge(5) || edge(7);
    this.justPressed.cancel = edge(1);
    this.justPressed.drop = this.justPressed.confirm || this.justPressed.cancel;
    this.justPressed.pause = edge(9);
    this.justPressed.mute = edge(3);
    this.justPressed.restart = edge(8);

    // D-pad
    let up = edge(12);
    let down = edge(13);
    let left = edge(14);
    let right = edge(15);

    // Left stick with soft deadzone & smooth analog curve
    const axX = gp.axes[0] || 0;
    const axY = gp.axes[1] || 0;
    const deadzone = 0.22;

    if (Math.abs(axX) > deadzone) {
      const sign = Math.sign(axX);
      const norm = (Math.abs(axX) - deadzone) / (1 - deadzone);
      this.moveX = sign * Math.min(1, norm);
    } else if (curr[14]) {
      this.moveX = -1;
    } else if (curr[15]) {
      this.moveX = 1;
    }

    const dirX = axX < -0.5 ? -1 : axX > 0.5 ? 1 : 0;
    const dirY = axY < -0.5 ? -1 : axY > 0.5 ? 1 : 0;
    if (dirY === -1 && this.prevAxesDir.y !== -1) up = true;
    if (dirY === 1 && this.prevAxesDir.y !== 1) down = true;
    if (dirX === -1 && this.prevAxesDir.x !== -1) left = true;
    if (dirX === 1 && this.prevAxesDir.x !== 1) right = true;

    this.justPressed.up = up;
    this.justPressed.down = down;
    this.justPressed.left = left;
    this.justPressed.right = right;

    if (
      this.justPressed.drop ||
      this.justPressed.pause ||
      this.justPressed.mute ||
      this.justPressed.restart ||
      up ||
      down ||
      left ||
      right
    ) {
      this._pulseBadge();
    }

    this.prevAxesDir = { x: dirX, y: dirY };
    this.prevButtons.set(gp.index, curr);
  }

  rumble(type) {
    const gp = this._getActiveGamepad();
    const actuator = gp?.vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== 'function') return;

    const presets = {
      land: { duration: 70, strongMagnitude: 0.25, weakMagnitude: 0.35 },
      perfect: { duration: 120, strongMagnitude: 0.55, weakMagnitude: 0.8 },
      miss: { duration: 140, strongMagnitude: 0.3, weakMagnitude: 0.2 },
      milestone: { duration: 180, strongMagnitude: 0.4, weakMagnitude: 0.7 },
    };

    const p = presets[type];
    if (!p) return;

    try {
      actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: p.duration,
          strongMagnitude: p.strongMagnitude,
          weakMagnitude: p.weakMagnitude,
        })
        .catch(() => {});
    } catch {
      // Ignore unsupported rumble errors
    }
  }
}
