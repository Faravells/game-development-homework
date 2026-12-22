import Phaser from 'phaser';
import { CONFIG, TowerType, TOWER_TYPES } from '../config';
import { Enemy } from '../objects/Enemy';
import { Tower } from '../objects/Tower';
import { track } from '../analytics';

export class GameScene extends Phaser.Scene {
    public enemies!: Phaser.GameObjects.Group;
    public towers!: Phaser.GameObjects.Group;
    public bullets!: Phaser.GameObjects.Group;

    public gold!: number;
    public hp!: number;

    private spawnedCount!: number;
    private killedCount!: number;
    private isGameOver!: boolean;
    private isPaused!: boolean;
    private isPhase2!: boolean;
    private shownLeakTip: boolean = false;
    private buildMenu?: Phaser.GameObjects.Container;
    private selectedSlot?: { x: number; y: number };
    private selectedTower?: Tower;

    private pathPoints: { x: number; y: number }[] = [];
    private towerSlots: { x: number; y: number }[] = [];
    private spawnTimer!: Phaser.Time.TimerEvent;

    private runId = '';

    constructor() {
        super('GameScene');
    }

    init() {
        this.gold = CONFIG.START_GOLD;
        this.hp = CONFIG.START_HP;
        this.spawnedCount = 0;
        this.killedCount = 0;
        this.isGameOver = false;
        this.isPaused = false;
        this.isPhase2 = false;
        this.shownLeakTip = false;
    }

    create() {
        this.definePath();
        this.defineTowerSlots();
        this.drawMap();
        this.createCrystal();

        this.enemies = this.add.group();
        this.towers = this.add.group();
        this.bullets = this.add.group();

        this.input.on('pointerdown', this.handleClick, this);

        this.input.keyboard!.on('keydown-ESC', this.togglePause, this);

        // Cпавн — только если есть ещё враги
        this.spawnTimer = this.time.addEvent({
            delay: CONFIG.ENEMY_SPAWN_DELAY,
            callback: this.trySpawnEnemy,
            callbackScope: this,
            loop: true
        });

        this.time.delayedCall(0, () => {
            this.trySpawnEnemy();
            this.emitUIUpdate()
        });

        this.runId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        track('game_start', { run_id: this.runId });
    }

    update(time: number, delta: number) {
        if (this.isPaused) return;

        // Обновляем врагов
        this.enemies.getChildren().forEach((enemy: any) => {
            if (enemy.active) enemy.update(time, delta);
        });

        // Обновляем башни (поиск цели и стрельба)
        this.towers.getChildren().forEach((tower: any) => {
            if (tower.active) tower.update(time, this.enemies, this.bullets);
        });

        // Обновляем пули
        this.bullets.getChildren().forEach((bullet: any) => {
            if (bullet.active) bullet.update(time, delta);
        });
    }

    // --- Пауза ---

    private togglePause() {
        if (this.isGameOver) return;
        if (!this.isPaused) {
            this.closeBuildMenu();
            this.isPaused = true;
            this.time.paused = true;
            this.tweens.pauseAll();
            this.physics.world.pause();
            this.events.emit('paused');
        } else {
            this.isPaused = false;
            this.time.paused = false;
            this.tweens.resumeAll();
            this.physics.world.resume();
            this.events.emit('resumed');
        }
    }

    // --- Фаза 2 ---

    private startPhase2() {
        if (this.isGameOver || this.isPaused || this.isPhase2) return;
        this.isPhase2 = true;

        const label = this.add.text(
            CONFIG.WIDTH / 2,
            CONFIG.HEIGHT / 2,
            'Фаза 2',
            {
                fontSize: '96px',
                color: '#ff6600',
                fontStyle: 'bold',
                stroke: '#000000',
                strokeThickness: 8
            }
        ).setOrigin(0.5).setDepth(180).setAlpha(1);

        this.tweens.add({
            targets: label,
            alpha: 0,
            duration: 3000,
            ease: 'Linear',
            onComplete: () => label.destroy()
        });

        this.events.emit('phase2');
    }

    // --- Карта ---

    private definePath() {
        this.pathPoints = [
            { x: -40, y: 150 },
            { x: 300, y: 150 },
            { x: 300, y: 400 },
            { x: 700, y: 400 },
            { x: 700, y: 650 },
            { x: 980, y: 650 }
        ];
    }

    // Слоты, куда можно ставить башни
    private defineTowerSlots() {
        this.towerSlots = [
            { x: 150, y: 300 },
            { x: 450, y: 250 },
            { x: 500, y: 550 },
            { x: 850, y: 500 },
            { x: 600, y: 250 },
        ];
    }

    private drawMap() {
        const graphics = this.add.graphics();

        // Граница дороги
        graphics.lineStyle(68, CONFIG.COLORS.PATH_BORDER, 1);
        graphics.beginPath();
        graphics.moveTo(this.pathPoints[0].x, this.pathPoints[0].y);
        for (let i = 1; i < this.pathPoints.length; i++) {
            graphics.lineTo(this.pathPoints[i].x, this.pathPoints[i].y);
        }
        graphics.strokePath();

        // Дорога
        graphics.lineStyle(56, CONFIG.COLORS.PATH, 1);
        graphics.beginPath();
        graphics.moveTo(this.pathPoints[0].x, this.pathPoints[0].y);
        for (let i = 1; i < this.pathPoints.length; i++) {
            graphics.lineTo(this.pathPoints[i].x, this.pathPoints[i].y);
        }
        graphics.strokePath();
        graphics.setDepth(0);

        // Слоты для башен
        this.towerSlots.forEach(slot => {
            const g = this.add.graphics();
            g.fillStyle(CONFIG.COLORS.SLOT, 1);
            g.fillRect(slot.x - 25, slot.y - 25, 50, 50);
            g.lineStyle(3, CONFIG.COLORS.TOWER, 1);
            g.strokeRect(slot.x - 25, slot.y - 25, 50, 50);
            g.fillStyle(0x9BE8F5, 1);
            g.fillRect(slot.x - 3, slot.y - 3, 6, 6);
            g.setDepth(1);
        });
    }

    private createCrystal() {
        const lastPoint = this.pathPoints[this.pathPoints.length - 1];
        const crystal = this.add.image(lastPoint.x, lastPoint.y, 'crystal').setScale(1.5);
        crystal.setDepth(2);
    }

    // --- Меню выбора башен ---

    private closeBuildMenu() {
        this.buildMenu?.destroy(true);
        this.buildMenu = undefined;
        this.selectedSlot = undefined;
        this.selectedTower = undefined;
    }

    private buildTower(type: TowerType) {
        if (!this.selectedSlot || this.isGameOver || this.isPaused) return;
        const stats = TOWER_TYPES[type];
        if (this.gold < stats.cost) return;
        const { x, y } = this.selectedSlot;
        this.gold -= stats.cost;
        const tower = new Tower(this, x, y, type);
        this.towers.add(tower);
        this.showFloatingGold(-stats.cost, x, y - 30);
        this.closeBuildMenu();
        if (this.towers.getLength() === 1) {
            this.events.emit('tutorial-tower-built');
        }
        this.emitUIUpdate();
    }

    private openBuildMenu(slot: { x: number; y: number }) {
        this.closeBuildMenu();
        this.selectedSlot = slot;

        const menuWidth = 340;
        const menuHeight = 270;
        const cx = Phaser.Math.Clamp(slot.x, menuWidth / 2 + 10, CONFIG.WIDTH - menuWidth / 2 - 10);
        const cy = Phaser.Math.Clamp(slot.y - 175,  menuHeight / 2 + 10, CONFIG.HEIGHT - menuHeight / 2 - 10);
        const container = this.add.container(0, 0);
        container.setDepth(250);

        // Затемнение игрового фона
        const backdrop = this.add.rectangle(
            CONFIG.WIDTH / 2,
            CONFIG.HEIGHT / 2,
            CONFIG.WIDTH,
            CONFIG.HEIGHT,
            0x000000,
            0.45
        ).setInteractive();
        backdrop.on('pointerdown', () => {
            this.closeBuildMenu();
        });
        container.add(backdrop);

        // Пиксельная панель
        const panel = this.add.graphics();
        panel.fillStyle(0x171A2B, 1);
        panel.fillRect(cx - menuWidth / 2, cy - menuHeight / 2, menuWidth, menuHeight);
        panel.lineStyle(4, 0x55C9E8, 1);
        panel.strokeRect(cx - menuWidth / 2, cy - menuHeight / 2, menuWidth, menuHeight);
        panel.lineStyle(2, 0x52617E, 1);
        panel.strokeRect(cx - menuWidth / 2 + 7, cy - menuHeight / 2 + 7, menuWidth - 14, menuHeight - 14);
        container.add(panel);

        const title = this.add.text(cx, cy - 105, 'ВЫБОР БАШНИ', {
            fontSize: '22px',
            color: '#9BE8F5',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        container.add(title);

        const types: TowerType[] = [
            'basic',
            'ice',
            'fire',
            'electric'
        ];
        types.forEach((type, index) => {
            const stats = TOWER_TYPES[type];
            const col = index % 2;
            const row = Math.floor(index / 2);
            const x = cx - 78 + col * 156;
            const y = cy - 43 + row * 88;
            const affordable = this.gold >= stats.cost;

            const card = this.add.graphics();
            card.fillStyle(affordable ? 0x293650 : 0x171A2B, 1);
            card.fillRect(x - 70, y - 34, 140, 72);
            card.lineStyle(2, affordable ? stats.color : 0x454545, 1);
            card.strokeRect(x - 70, y - 34, 140, 72);
            container.add(card);

            const towerPreview = this.add.image(
                x - 43,
                y - 3,
                type === 'basic' ? 'tower' : `tower_${type}`
            ).setScale(1.25);
            const name = this.add.text(
                x - 20,
                y - 23,
                stats.name,
                {
                    fontSize: '12px',
                    color: affordable ? '#FFFFFF' : '#555555',
                    fontStyle: 'bold'
                }
            );
            const price = this.add.text(
                x - 20,
                y + 3,
                `${stats.cost} GOLD`,
                {
                    fontSize: '12px',
                    color: affordable ? '#FFD166' : '#555555'
                }
            );
            container.add([towerPreview, name, price]);

            if (!affordable) {
                // Затемняем всю карточку
                const dark = this.add.rectangle(x, y + 2, 140, 72, 0x000000, 0.65);
                container.add(dark);
                return;
            }

            const hitArea = this.add.rectangle(x, y + 2, 140, 72, 0xffffff, 0).setInteractive({ useHandCursor: true });
            hitArea.on('pointerdown', () => {
                this.buildTower(type);
            });
            container.add(hitArea);
        });

        this.buildMenu = container;
    }

    // --- Меню управления башней ---

    private sellTower(tower: Tower) {
        if (!tower.active || this.isGameOver || this.isPaused) return;
        const refund = Math.floor(tower.investedCost * 0.5);
        const x = tower.x;
        const y = tower.y;
        tower.destroy();
        this.gold += refund;
        this.showFloatingGold(refund, x, y - 30);
        this.closeBuildMenu();
        this.emitUIUpdate();
    }

    private openTowerMenu(tower: Tower) {
        this.closeBuildMenu();
        this.selectedTower = tower;

        const menuWidth = 340;
        const menuHeight = 290;

        const cx = Phaser.Math.Clamp(
            tower.x,
            menuWidth / 2 + 10,
            CONFIG.WIDTH - menuWidth / 2 - 10
        );

        const cy = Phaser.Math.Clamp(
            tower.y - 180,
            menuHeight / 2 + 10,
            CONFIG.HEIGHT - menuHeight / 2 - 10
        );

        const container = this.add.container(0, 0);
        container.setDepth(250);

        const backdrop = this.add.rectangle(
            CONFIG.WIDTH / 2,
            CONFIG.HEIGHT / 2,
            CONFIG.WIDTH,
            CONFIG.HEIGHT,
            0x000000,
            0.45
        ).setInteractive();

        backdrop.on('pointerdown', () => this.closeBuildMenu());
        container.add(backdrop);

        const panel = this.add.graphics();
        panel.fillStyle(0x171A2B, 1);
        panel.fillRect(cx - menuWidth / 2, cy - menuHeight / 2, menuWidth, menuHeight);
        panel.lineStyle(4, 0x55C9E8, 1);
        panel.strokeRect(cx - menuWidth / 2, cy - menuHeight / 2, menuWidth, menuHeight);
        panel.lineStyle(2, 0x52617E, 1);
        panel.strokeRect(cx - menuWidth / 2 + 7, cy - menuHeight / 2 + 7, menuWidth - 14, menuHeight - 14);
        container.add(panel);

        const stats = tower.getStats();
        const baseStats = TOWER_TYPES[tower.type];

        const title = this.add.text(cx, cy - 120, baseStats.name.toUpperCase(), {
            fontSize: '22px',
            color: '#9BE8F5',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        container.add(title);

        const preview = this.add.image(cx - 115, cy - 65, tower.texture.key).setScale(1.5);
        container.add(preview);

        const levelText = this.add.text(cx - 65, cy - 90, `УРОВЕНЬ ${tower.level} / 3`, {
            fontSize: '17px',
            color: '#FFD166',
            fontStyle: 'bold'
        });

        const towerDescriptions: Record<TowerType, string> = {
            basic: 'Наносит стабильный урон одиночным целям.',
            ice: 'Замедляет врагов при попадании.',
            fire: 'Наносит урон по области вокруг цели.',
            electric: 'Поражает несколько врагов цепной молнией.'
        };
        const description = this.add.text(
            cx - 65,
            cy - 63,
            `${towerDescriptions[tower.type]}\n\nУрон: ${stats.damage}\nДальность: ${stats.range}\nСтрельба: ${stats.fireRate} мс`,
            {
                fontSize: '11px',
                color: '#FFFFFF',
                lineSpacing: 3,
                wordWrap: { width: 185 }
            }
        );
        container.add([levelText, description]);

        const upgradeCost = tower.getUpgradeCost();
        const canUpgrade = tower.level < 3;
        const affordable = canUpgrade && this.gold >= upgradeCost;
        const upgradeY = cy + 25;

        const upgradeButton = this.add.graphics();
        upgradeButton.fillStyle(affordable ? 0x245B48 : 0x353545, 1);
        upgradeButton.fillRect(cx - 140, upgradeY - 20, 280, 42);
        upgradeButton.lineStyle(2, affordable ? 0x06D6A0 : 0x555555, 1);
        upgradeButton.strokeRect(cx - 140, upgradeY - 20, 280, 42);
        container.add(upgradeButton);

        const upgradeLabel = this.add.text(
            cx,
            upgradeY,
            canUpgrade ? `УЛУЧШИТЬ  -  ${upgradeCost} GOLD` : 'МАКСИМАЛЬНЫЙ УРОВЕНЬ',
            {
                fontSize: '14px',
                color: affordable ? '#FFFFFF' : '#888888',
                fontStyle: 'bold'
            }
        ).setOrigin(0.5);
        container.add(upgradeLabel);

        if (affordable) {
            const hitArea = this.add.rectangle(cx, upgradeY, 280, 42, 0xffffff, 0)
                .setInteractive({ useHandCursor: true });

            hitArea.on('pointerdown', () => {
                if (!tower.active || tower.level >= 3) return;

                const cost = tower.getUpgradeCost();
                if (this.gold < cost) return;

                this.gold -= cost;
                tower.upgrade();
                this.showFloatingGold(-cost, tower.x, tower.y - 35);
                this.emitUIUpdate();
                this.openTowerMenu(tower);
            });

            container.add(hitArea);
        }

        const sellY = cy + 85;
        const refund = Math.floor(tower.investedCost * 0.5);

        const sellButton = this.add.graphics();
        sellButton.fillStyle(0x542B36, 1);
        sellButton.fillRect(cx - 140, sellY - 20, 280, 42);
        sellButton.lineStyle(2, 0xEF476F, 1);
        sellButton.strokeRect(cx - 140, sellY - 20, 280, 42);
        container.add(sellButton);

        const sellLabel = this.add.text(cx, sellY, `ПРОДАТЬ  +${refund} GOLD`, {
            fontSize: '14px',
            color: '#FF8585',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        container.add(sellLabel);

        const sellHitArea = this.add.rectangle(cx, sellY, 280, 42, 0xffffff, 0)
            .setInteractive({ useHandCursor: true });

        sellHitArea.on('pointerdown', () => this.sellTower(tower));
        container.add(sellHitArea);

        this.buildMenu = container;
    }

    // --- Действия ---

    private handleClick(pointer: Phaser.Input.Pointer) {
        if (this.isGameOver || this.isPaused) return;
        // Если меню выбора башни открыто, не обрабатываем другие слоты
        if (this.buildMenu) return;

        for (const slot of this.towerSlots) {
            const dist = Phaser.Math.Distance.Between(pointer.x, pointer.y, slot.x, slot.y);
            if (dist >= 30) continue;

            const tower = this.towers.getChildren().find((t: any) => t.active && t.x === slot.x && t.y === slot.y) as Tower | undefined;
            if (tower) {
                this.openTowerMenu(tower);
            } else {
                this.openBuildMenu(slot);
            }
            return;
        }
    }

     private trySpawnEnemy() {
        if (this.isGameOver || this.isPaused) return;
        if (this.spawnedCount >= CONFIG.TOTAL_ENEMIES) {
            this.spawnTimer.destroy();
            this.checkVictory();
            return;
        }

        const opts = this.isPhase2
            ? {
                hp: CONFIG.ENEMY_HP_PHASE2,
                speed: CONFIG.ENEMY_SPEED_PHASE2,
                tint: CONFIG.ENEMY_TINT_PHASE2
            }
            : undefined;

        const enemy = new Enemy(this, this.pathPoints, opts);
        this.enemies.add(enemy);
        this.spawnedCount++;
        if (!this.isPhase2 && this.spawnedCount >= CONFIG.PHASE2_KILL_THRESHOLD) {
            this.startPhase2();
        }
        this.emitUIUpdate();
    }

    // Вызывается врагом, когда он дошел до конца
    public enemyReachedEnd(enemy: Enemy) {
        if (this.isPaused || this.isGameOver) return;

        const x = enemy.x;
        const y = enemy.y;
        enemy.destroy();
        this.hp--;
        if (!this.shownLeakTip) {
            this.shownLeakTip = true;
            this.events.emit('tutorial-leak');
        }
         if (this.hp > 0) {
            this.showFloatingGold(-1, x, y);
        }
        this.emitUIUpdate();

        if (this.hp <= 0) {
            this.gameOver();
        } else {
            this.checkVictory();
        }
    }

    // Вызывается, когда враг убит
    public enemyKilled(enemy: Enemy) {
        if (this.isPaused || this.isGameOver) return;

        const x = enemy.x;
        const y = enemy.y;
        this.gold += CONFIG.GOLD_PER_KILL;
        this.refreshBuildMenu();
        enemy.destroy();
        this.showFloatingGold(CONFIG.GOLD_PER_KILL, x, y);
        this.emitUIUpdate();

        this.killedCount++;
        if (this.killedCount === 1) {
            this.events.emit('tutorial-first-kill');
        }

        this.checkVictory();
    }

    private checkVictory() {
        if (this.isGameOver) return;

        const aliveEnemies = this.enemies.countActive(true);
        const allSpawned = this.spawnedCount >= CONFIG.TOTAL_ENEMIES;

        if (allSpawned && aliveEnemies === 0) {
            this.victory();
        }
    }

    private victory() {
        if (this.isGameOver) return;
        this.isGameOver = true;
        this.spawnTimer.destroy();
        this.enemies.clear(true, true);
        this.bullets.clear(true, true);
        this.events.emit('victory', this.hp);
    }

    private flashMessage(text: string) {
        const msg = this.add.text(CONFIG.WIDTH / 2, 50, text, {
            fontSize: '24px',
            color: '#ef476f',
            fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(100);

        this.tweens.add({
            targets: msg,
            alpha: 0,
            y: 20,
            duration: 1200,
            onComplete: () => msg.destroy()
        });
    }

    private showFloatingGold(amount: number, x: number, y: number) {
        const sign = amount > 0 ? '+' : '';
        const color = amount > 0 ? '#06d6a0' : '#ef476f';
        const text = `${sign}${amount}`;

        const label = this.add.text(x, y, text, {
            fontSize: '22px',
            color,
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5).setDepth(150);

        // Всплытие + затухание
        this.tweens.add({
            targets: label,
            y: y - 40,
            alpha: 0,
            duration: 900,
            ease: 'Cubic.easeOut',
            onComplete: () => label.destroy()
        });
    }
    
    private gameOver() {
        if (this.isGameOver) return;
        this.isGameOver = true;
        this.spawnTimer.destroy();
        this.events.emit('game-over', this.spawnedCount);
    }

    // Универсальный метод обновления UI
    private emitUIUpdate() {
        const alive = this.enemies.countActive(true);
        const remaining = CONFIG.TOTAL_ENEMIES - this.spawnedCount + alive;
        this.events.emit('update-ui', this.gold, this.hp, remaining);
    }

    private refreshBuildMenu() {
        if (!this.buildMenu || !this.selectedSlot || this.selectedTower) {
            return;
        }
        const slot = { ...this.selectedSlot };
        this.openBuildMenu(slot);
    }
}