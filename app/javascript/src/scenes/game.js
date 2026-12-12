import Phaser from 'phaser';
import Player from '../sprites/player';
import MyHome from '../sprites/myhome';
import Town from '../sprites/town';
import Coins from '../groups/coins';
import Enemies from '../groups/enemies';
import Wizard from '../enemies/wizard';
import Battle from './battle';
import VirtualPad from '../ui/virtualPad';

export default class Game extends Phaser.Scene {

  constructor() {
    super();

    //プレイヤーのレベル（内部処理用）
    this.playerLevel = 1;
  }

  init(data) {
    this._NEWGAME = data.newGame;
    this._LEVEL = data.levelTo;
    this._LEVELS = data.levels;

    this.levelFrom = data.levelFrom;
    this.levelName = this._LEVELS[this._LEVEL];
    this.playerData = data.player;
    this.nowLoading = false;
  }

  create() {
    this.scale = 2;
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      W: Phaser.Input.Keyboard.KeyCodes.W,
      A: Phaser.Input.Keyboard.KeyCodes.A,
      S: Phaser.Input.Keyboard.KeyCodes.S,
      D: Phaser.Input.Keyboard.KeyCodes.D

    });

    if (this._LEVEL == 3) {
      this.createbattle();
      this.createBattleField();
      this.cameras.main.stopFollow();
    } else {
      // フィールドでは十字キーを左下・矢印表記に戻す（バトル状態の持ち越し防止）
      const pad = this.getVirtualPad();
      if (pad) {
        pad.setClearAbove(null);
        pad.setLabelMode('arrows');
      }

      this.createMap();
      this.createMyHome();
      this.createTown();
      this.createPlayer();
      this.createCoins();
      this.createEnemies();
      this.addCollisions();
      this.cameras.main.startFollow(this.player);
    }

    if (this._LEVEL == 2) {
      this.destroyEnemies();
    }
  }

  update() {
    const pad = this.getVirtualPad();

    if (this._LEVEL == 3) {
      this.battle.update(this.keys, pad);
    } else {
      this.player.update(this.mergeCursors(this.cursors, pad));
    }

    if (pad) {
      pad.clearJustDown();
    }

    //battleのバトル終了要請を監視
    if (this._LEVEL == 3 && this.battle.outBattle === true) {
      this.finishBattleField();
    }

    //battleからのテキスト送信要請を監視
    if (this._LEVEL == 3 && this.battle.sendText === true) {
      this.createBattletext();
    }

    //バトルの結果を監視
    if (this._LEVEL == 3 && this.battle.phase == "win") {
      this.playerLevel = this.playerLevel + 1;

      //レベルの過剰加算対策
      this.battle.phase = "win-back";
    }
    if (this._LEVEL == 3 && this.battle.phase == "loose") {
      this.playerLevel = 1;
      this.battle.phase = "loose-back";
    }
  }

  addCollisions() {
    this.physics.add.collider(this.player, this.blockedLayer);
    this.physics.add.collider(this.enemies, this.blockedLayer);

    this.physics.add.overlap(this.player, this.myhome, this.loadNextLevel.bind(this));
    this.physics.add.overlap(this.player, this.town, this.loadNextLevel.bind(this));
    this.physics.add.overlap(this.player, this.coins, this.coins.collectCoin.bind(this.coins));
    this.physics.add.overlap(this.player, this.enemies, this.enemies.startBattle.bind(this.enemies));
  }

  // TODO 関数 loadNextLevel が期待する引数は player と object の２つ
  // player は、現在の this.player を渡せば良い。
  loadNextLevel(player, object) {
    if (!this.nowLoading) {
      this.cameras.main.fade(500, 0, 0, 0);
      this.cameras.main.on('camerafadeoutcomplete', () => {
        if (this._LEVEL == 1) {
          if (object == this.myhome) {
            this.scene.restart({ levelFrom: 1, levelTo: 2, levels: this._LEVELS, player: { direction: player.direction, x: player.x, y: player.y } });
          } else if (object == this.town) {
            this.scene.restart({ levelFrom: 1, levelTo: 4, levels: this._LEVELS, player: { direction: player.direction, x: player.x, y: player.y } });
          }
        } else if (this._LEVEL == 2) {
          this.scene.restart({ levelFrom: 2, levelTo: 1, levels: this._LEVELS, player: { direction: player.direction, x: this.playerData.x, y: this.playerData.y } });
        } else if (this._LEVEL == 3) {
          this.scene.restart({ levelFrom: 3, levelTo: 1, levels: this._LEVELS, player: { direction: player.direction, x: this.playerData.x, y: this.playerData.y } });
        } else if (this._LEVEL == 4) {
          this.scene.restart({ levelFrom: 4, levelTo: 1, levels: this._LEVELS, player: { direction: player.direction, x: this.playerData.x, y: this.playerData.y } });
        }
      });
      this.nowLoading = true;
    }
  }

  createMap() {
    this.add.tileSprite(0, 0, 5000, 5000, this.levelName, 16);
    this.map = this.make.tilemap({ key: this.levelName });
    this.tiles = this.map.addTilesetImage(this.levelName);

    this.backgroundLayer = this.map.createLayer('background', this.tiles, 0, 0);
    this.backgroundLayer.setScale(this.scale);

    this.blockedLayer = this.map.createLayer('blocked', this.tiles, 0, 0);
    this.blockedLayer.setScale(this.scale);
    this.blockedLayer.setCollisionByExclusion([-1]);

    this.objectsLayer = this.map.createLayer('objects', this.tiles, 0, 0);
    this.objectsLayer.setScale(this.scale);
  }

  createMyHome() {
    this.map.findObject('myhome', (obj) => {
      this.myhome = new MyHome(this, obj.x * this.scale, obj.y * this.scale);
      this.myhome.setSize(obj.width * this.scale, obj.height * this.scale);
    });
  }

  createTown() {
    this.map.findObject('town', (obj) => {
      this.town = new Town(this, obj.x * this.scale, obj.y * this.scale);
      this.town.setSize(obj.width * this.scale, obj.height * this.scale);
    });
  }

  createPlayer() {
    this.map.findObject('player', (obj) => {
      if (this._NEWGAME) {
        this.player = new Player(this, obj.x * this.scale, obj.y * this.scale);
      } else if (this._LEVEL == 1 && this.levelFrom != 3) {
        let x = this.playerData.x;
        let y = this.playerData.y + 16 * this.scale;
        this.player = new Player(this, x, y);
      } else {
        this.player = new Player(this, obj.x * this.scale, obj.y * this.scale);
      }
    });
  }

  createCoins() {
    if (this._LEVEL == 1) {
      this.coinObjects = this.map.createFromObjects('coins', { name: 'coin', key: 'objects', frame: 132 });
    }
    this.coins = new Coins(this.physics.world, this, [], this.coinObjects);
  }

  createEnemies() {
    if (this._LEVEL == 1) {
      this.butterflyObjects = this.map.createFromObjects('enemies', { name: 'butterfly', key: 'butterfly', frame: 0 });
    }
    this.enemies = new Enemies(this.physics.world, this, [], this.butterflyObjects);
  }

  destroyEnemies() {
    this.enemies.clear(this.enemies);
  }

  //Battleクラスのインスタンスを作成
  createbattle() {
    this.battle = new Battle(this, this.playerLevel);
  }

  createBattleField() {
    const canvasW = this.sys.canvas.width;
    const canvasH = this.sys.canvas.height;
    const maxRow = 5;
    const maxCol = 15;
    const tile = 16;
    const startFrame = 45;
    const sideMargin = 16;
    const bottomMargin = 24;
    // font スプライトの 15x5 枠はそのまま使い、幅に収まるよう縮小する
    const boxScale = Math.min(this.scale, (canvasW - sideMargin * 2) / (tile * maxCol));
    const tilePx = tile * boxScale;
    const boxWidth = tilePx * maxCol;
    // Image の origin が中央なので、枠の見た目左端が sideMargin 以上になるよう中心列を置く
    const offsetX = (canvasW - boxWidth) / 2 + tilePx / 2;
    const offsetY = canvasH - bottomMargin - tilePx / 2 - tilePx * (maxRow - 1);
    const dialogueTop = offsetY - tilePx / 2;
    const dialogueLeft = offsetX - tilePx / 2;

    // 十字キーがメッセージ枠に重ならないよう枠の上へ退避し、表記を WASD にする
    const pad = this.getVirtualPad();
    if (pad) {
      pad.setClearAbove(dialogueTop);
      pad.setLabelMode('wasd');
    }

    // スコア〜（十字キーがある場合はその上端）の中央に敵を置き、枠内に収まるよう縮小
    const statusBottom = 96;
    const padGap = 12;
    const enemyAreaBottom = pad
      ? dialogueTop - padGap - VirtualPad.padHeight
      : dialogueTop;
    const enemyAreaTop = statusBottom;
    const enemyAreaHeight = Math.max(64, enemyAreaBottom - enemyAreaTop);
    const wizardFrame = 128;
    const enemyScale = Math.min(this.scale, enemyAreaHeight / wizardFrame);
    const enemyY = (enemyAreaTop + enemyAreaBottom) / 2;
    this.enemy = new Wizard(this, canvasW / 2, enemyY);
    this.enemy.setScale(enemyScale);

    for (let i = 0; i < maxRow; i++) {
      for (let j = 0; j < maxCol; j++) {
        const image = new Phaser.GameObjects.Image(
          this,
          offsetX + (j * tilePx),
          offsetY + (i * tilePx),
          'font',
          (i * maxCol) + j + startFrame
        );
        this.add.existing(image);
        image.setScale(boxScale);
      }
    }

    const textPadding = Math.max(10, Math.round(tilePx * 0.45));
    const fontSize = Math.max(12, Math.round(8 * boxScale));
    this.battleText = this.add.text(
      dialogueLeft + textPadding,
      dialogueTop + textPadding,
      '',
      {
        fontSize: `${fontSize}px`,
        fill: '#000000',
        wordWrap: { width: boxWidth - textPadding * 2 }
      }
    );
    this.promptText = this.add.text(
      offsetX + ((maxCol - 1) / 2 * tilePx),
      offsetY + tilePx * 2.5,
      '▽',
      { fontSize: `${fontSize}px`, fill: '#000000' }
    );
    this.time.addEvent({
      delay: 500,
      callback: this.blinkPrompt,
      loop: true,
      callbackScope: this
    });

    //battleへバトル開始を通達
    this.battle.onBattle = true;
  }

  //battleから受け取ったテキストを表示
  createBattletext() {

    //テキスト送信要請のリセット
    this.battle.sendText = false;

    //表示テキストの更新
    this.battleText.setText(this.battle.displayText);
  }


  blinkPrompt() {
    this.promptText.setVisible(!this.promptText.visible);
  }

  finishBattleField() {
    const pad = this.getVirtualPad();
    if (pad) {
      pad.setClearAbove(null);
      pad.setLabelMode('arrows');
    }

    //これで動きました。
    this.loadNextLevel(this.player);
  }

  getVirtualPad() {
    const ui = this.scene.get('ui');
    return ui && ui.virtualPad ? ui.virtualPad : null;
  }

  /**
   * キーボードのカーソルと画面上の十字キーを合成する。
   */
  mergeCursors(cursors, pad) {
    if (!pad) {
      return cursors;
    }

    return {
      up: {
        isDown: cursors.up.isDown || pad.up.isDown,
        ctrlKey: cursors.up.ctrlKey
      },
      down: {
        isDown: cursors.down.isDown || pad.down.isDown,
        ctrlKey: cursors.down.ctrlKey
      },
      left: {
        isDown: cursors.left.isDown || pad.left.isDown,
        ctrlKey: cursors.left.ctrlKey
      },
      right: {
        isDown: cursors.right.isDown || pad.right.isDown,
        ctrlKey: cursors.right.ctrlKey
      }
    };
  }
};
