import Phaser from 'phaser';

const BUTTON_SIZE = 64;
const GAP = 6;
const MARGIN_X = 16;
const MARGIN_Y = 24;
// 上下ボタンの外接高さ（バトル画面の余白計算用）
const PAD_HEIGHT = BUTTON_SIZE * 2 + GAP;

const ARROW_LABELS = {
  up: '▲',
  down: '▼',
  left: '◀',
  right: '▶'
};

// バトル入力は W/A/S/D 相当（上=続行、左=突撃、下=魔法、右=防御）
const WASD_LABELS = {
  up: 'W',
  down: 'S',
  left: 'A',
  right: 'D'
};

/**
 * モバイル操作用の画面固定十字キー。
 * Phaser のカーソルキーと同様に isDown / justDown を公開する。
 */
export default class VirtualPad {
  /**
   * キーボード前提のデスクトップでは不要。
   * ホバー不可かつ coarse ポインタ＝スマホ／タブレット想定のときだけ出す。
   */
  static isNeeded() {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return false;
    }

    return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  }

  /** 十字キー全体の高さ（上下ボタン＋間隔） */
  static get padHeight() {
    return PAD_HEIGHT;
  }

  constructor(scene) {
    this.scene = scene;
    this.directions = ['up', 'down', 'left', 'right'];
    this.buttons = {};
    // バトルメッセージ枠など、この Y より下には置かない（null で通常の左下）
    this.clearAboveY = null;

    this.directions.forEach((direction) => {
      this[direction] = { isDown: false, justDown: false, ctrlKey: false };
    });

    this.container = scene.add.container(0, 0);
    this.container.setDepth(1000);
    this.container.setScrollFactor(0);

    this.createButtons();
    this.layout();

    scene.scale.on('resize', this.layout, this);
  }

  /**
   * 指定 Y より下に十字キーが重ならないよう退避する。
   * null で通常の画面左下配置に戻す。
   */
  setClearAbove(y) {
    this.clearAboveY = (y == null) ? null : y;
    this.layout();
  }

  /**
   * ボタン表記を切り替える。フィールドは矢印、バトルは WASD。
   * @param {'arrows'|'wasd'} mode
   */
  setLabelMode(mode) {
    const labels = mode === 'wasd' ? WASD_LABELS : ARROW_LABELS;
    this.directions.forEach((direction) => {
      const button = this.buttons[direction];
      if (!button) {
        return;
      }
      button.getData('label').setText(labels[direction]);
    });
  }

  createButtons() {
    this.directions.forEach((direction) => {
      const button = this.createButton(ARROW_LABELS[direction]);
      this.bindButton(button, direction);
      this.buttons[direction] = button;
      this.container.add(button);
    });
  }

  createButton(label) {
    const size = BUTTON_SIZE;
    const button = this.scene.add.container(0, 0);

    const background = this.scene.add.graphics();
    this.drawBackground(background, false);

    const text = this.scene.add.text(0, 0, label, {
      fontSize: '28px',
      color: '#ffffff'
    });
    text.setOrigin(0.5);

    // Zone は origin 0.5 なので、見た目の中心と当たり判定が一致する
    const zone = this.scene.add.zone(0, 0, size, size);
    zone.setOrigin(0.5);
    zone.setInteractive();

    button.add([background, text, zone]);
    button.setData('background', background);
    button.setData('label', text);
    button.setData('zone', zone);
    button.setData('pressed', false);

    return button;
  }

  drawBackground(graphics, pressed) {
    const size = BUTTON_SIZE;
    graphics.clear();
    graphics.fillStyle(pressed ? 0x4a90d9 : 0x1a1a1a, pressed ? 0.8 : 0.55);
    graphics.fillRoundedRect(-size / 2, -size / 2, size, size, 12);
    graphics.lineStyle(2, 0xffffff, pressed ? 0.85 : 0.45);
    graphics.strokeRoundedRect(-size / 2, -size / 2, size, size, 12);
  }

  bindButton(button, direction) {
    const zone = button.getData('zone');

    const press = (pointer) => {
      if (!pointer || !pointer.isDown) {
        return;
      }
      this.setDirection(direction, true);
      button.setData('pressed', true);
      this.drawBackground(button.getData('background'), true);
    };

    const release = () => {
      if (!button.getData('pressed')) {
        return;
      }
      this.setDirection(direction, false);
      button.setData('pressed', false);
      this.drawBackground(button.getData('background'), false);
    };

    zone.on('pointerdown', press);
    zone.on('pointerover', press);
    zone.on('pointerup', release);
    zone.on('pointerout', release);
    zone.on('pointerupoutside', release);
  }

  setDirection(direction, isDown) {
    const state = this[direction];
    if (isDown && !state.isDown) {
      state.justDown = true;
    }
    state.isDown = isDown;
  }

  layout() {
    const height = this.scene.scale.height;
    const step = BUTTON_SIZE + GAP;
    // 左ボタンの左端が画面外に出ないよう、中心を十分右に置く
    const centerX = MARGIN_X + BUTTON_SIZE * 1.5 + GAP;

    // 通常は画面下端から余白。バトル中はメッセージ枠の上端より上に収める
    const defaultBottom = height - MARGIN_Y;
    const reservedBottom = (this.clearAboveY == null)
      ? defaultBottom
      : this.clearAboveY - GAP;
    const bottom = Math.min(defaultBottom, reservedBottom);
    // 上ボタンが画面外に出ないよう下限を確保（step = 上下ボタン間隔）
    const minCenterY = MARGIN_Y + BUTTON_SIZE / 2 + step;
    const centerY = Math.max(minCenterY, bottom - BUTTON_SIZE / 2);

    this.buttons.up.setPosition(centerX, centerY - step);
    this.buttons.down.setPosition(centerX, centerY);
    this.buttons.left.setPosition(centerX - step, centerY);
    this.buttons.right.setPosition(centerX + step, centerY);
  }

  /**
   * 入力を読み取ったあとに呼び、1フレーム限りの justDown を落とす。
   */
  clearJustDown() {
    this.directions.forEach((direction) => {
      this[direction].justDown = false;
    });
  }

  destroy() {
    this.scene.scale.off('resize', this.layout, this);
    this.container.destroy(true);
  }
}
