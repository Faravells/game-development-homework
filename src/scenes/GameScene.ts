import Phaser from 'phaser';
import { CONFIG, TowerType, TOWER_TYPES, EnemyKind, WAVES, ENEMY_STATS } from '../config';
import { Enemy } from '../objects/Enemy';
import { Tower } from '../objects/Tower';
import { track } from '../analytics';

export class GameScene extends Phaser.Scene {
    public enemies!: Phaser.GameObjects.Group;
    public towers!: Phaser.GameObjects.Group;
    public bullets!: Phaser.GameObjects.Group;

    public gold!: number;
    public hp!: number;

    private currentWave = 0;
    private waveEnemies: EnemyKind[] = [];
    private waveSpawnIndex = 0;
    private isWaveTransitioning = false;
    private isBossPhase = false;
    private bossWarningShown = false;
    private shownFirstKillTip = false;
    private isGameOver!: boolean;
    private isPaused!: boolean;
    private shownLeakTip: boolean = false;
    private buildMenu?: Phaser.GameObjects.Container;
    private selectedSlot?: { x: number; y: number };
    private selectedTower?: Tower;

    private pathPoints: { x: number; y: number }[] = [];
    private towerSlots: { x: number; y: number }[] = [];
    private lockedTowerSlots: { x: number; y: number; cost: number; unlocked: boolean;
        graphics?: Phaser.GameObjects.Graphics; priceText?: Phaser.GameObjects.Text }[] = [];
    private spawnTimer?: Phaser.Time.TimerEvent;
    private reachedMilestones = new Set<number>();
    private runStartedAt = 0;

    private runId = '';

    constructor() {
        super('GameScene');
    }

    init(data?: { runId?: string }) {
        this.runId = data?.runId ?? '';
        this.gold = CONFIG.START_GOLD;
        this.hp = CONFIG.START_HP;
        this.currentWave = 0;
        this.waveEnemies = [];
        this.waveSpawnIndex = 0;
        this.isGameOver = false;
        this.isPaused = false;
        this.isWaveTransitioning = false;
        this.isBossPhase = false;
        this.bossWarningShown = false;
        this.shownFirstKillTip = false;
        this.shownLeakTip = false;
        this.reachedMilestones.clear();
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

        this.time.delayedCall(500, () => {
            this.startWave(1);
        });
        this.emitUIUpdate();

        if (!this.scene.isActive('UIScene')) {
            this.scene.launch('UIScene');
        }

        this.runId = this.runId || (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
        this.runStartedAt = Date.now();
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

        this.lockedTowerSlots = [
            { x: 150, y: 500, cost: 250, unlocked: false },
            { x: 440, y: 550, cost: 350, unlocked: false },
            { x: 850, y: 300, cost: 450, unlocked: false },
            { x: 910, y: 500, cost: 600, unlocked: false },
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

        // Закрытые слоты для башен
        this.lockedTowerSlots.forEach(slot => {
            const g = this.add.graphics();
            g.fillStyle(0x171A2B, 1);
            g.fillRect(slot.x - 25, slot.y - 25, 50, 50);
            g.lineStyle(3, 0xFFD166, 1);
            g.strokeRect(slot.x - 25, slot.y - 25, 50, 50);
            // Замок
            g.lineStyle(3, 0xFFD166, 1);
            g.strokeRoundedRect(slot.x - 9, slot.y - 5, 18, 15, 2);
            g.strokeCircle(slot.x, slot.y - 8, 7);
            g.fillStyle(0xFFD166, 1);
            g.fillCircle(slot.x, slot.y + 2, 2);
            g.setDepth(1);
            slot.graphics = g;
            slot.priceText = this.add.text(
                slot.x,
                slot.y + 36,
                `${slot.cost} G`,
                {
                    fontSize: '13px',
                    color: '#FFD166',
                    fontStyle: 'bold',
                    stroke: '#171A2B',
                    strokeThickness: 3
                }
            ).setOrigin(0.5).setDepth(2);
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

        const menuWidth = 360;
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
            const x = cx - 84 + col * 166;
            const y = cy - 43 + row * 88;
            const affordable = this.gold >= stats.cost;

            const card = this.add.graphics();
            card.fillStyle(affordable ? 0x293650 : 0x171A2B, 1);
            card.fillRect(x - 80, y - 34, 160, 72);
            card.lineStyle(2, affordable ? stats.color : 0x454545, 1);
            card.strokeRect(x - 80, y - 34, 160, 72);
            container.add(card);

            const towerPreview = this.add.image(
                x - 43, y - 3,
                type === 'basic' ? 'tower' : `tower_${type}`
            ).setScale(1.25);
            const name = this.add.text(
                x - 20, y - 23,
                stats.name,
                {
                    fontSize: '12px',
                    color: affordable ? '#FFFFFF' : '#555555',
                    fontStyle: 'bold'
                }
            );
            const price = this.add.text(
                x - 20, y + 3,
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

        const levelText = this.add.text(cx - 65, cy - 90, `УРОВЕНЬ ${tower.level} / ${CONFIG.MAX_TOWER_LEVEL}`, {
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
        const canUpgrade = tower.level < CONFIG.MAX_TOWER_LEVEL;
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
                if (!tower.active || tower.level >= CONFIG.MAX_TOWER_LEVEL) return;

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
        // Проверяем закрытые слоты
        for (const slot of this.lockedTowerSlots) {
            if (slot.unlocked) continue;
            const dist = Phaser.Math.Distance.Between(
                pointer.x, pointer.y,
                slot.x, slot.y
            );
            if (dist < 30) {
                this.openLockedSlotMenu(slot);
                return;
            }
        }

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
        if (this.isGameOver || this.isPaused || this.isBossPhase) return;
        if (this.waveSpawnIndex >= this.waveEnemies.length) {
            this.spawnTimer?.remove(false);
            this.spawnTimer = undefined;
            this.checkWaveCompletion();
            return;
        }

        const kind = this.waveEnemies[this.waveSpawnIndex];
        const stats = ENEMY_STATS[kind];

        // С каждым раундом враги постепенно становятся сильнее
        const difficulty = Math.pow(1.07, this.currentWave - 1);
        const speedMultiplier = 1 + (this.currentWave - 1) * 0.01;
        const enemy = new Enemy(this, this.pathPoints, {
            hp: Math.round(stats.hp * difficulty),
            speed: stats.speed * speedMultiplier,
            tint: stats.tint,
            texture: `enemy_${kind}`,
            reward: Math.round(CONFIG.GOLD_PER_KILL * difficulty * 0.5)
        });
        this.enemies.add(enemy);
        this.waveSpawnIndex++;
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
            this.checkWaveCompletion();
        }
    }

    // Босс достиг кристалла — мгновенное поражение
    public bossReachedEnd(boss: Enemy) {
        if (this.isGameOver) return;
        boss.destroy();
        this.hp = 0;
        this.emitUIUpdate();
        this.gameOver();
    }

    // Вызывается, когда враг убит
    public enemyKilled(enemy: Enemy) {
        if (this.isPaused || this.isGameOver) return;

        const x = enemy.x;
        const y = enemy.y;
        this.gold += enemy.reward;
        enemy.destroy();
        if (!this.shownFirstKillTip) {
            this.shownFirstKillTip = true;
            this.events.emit('tutorial-first-kill');
        }
        this.showFloatingGold(enemy.reward, x, y);
        this.refreshBuildMenu();
        this.emitUIUpdate();
        this.checkWaveCompletion();
    }

    // Финальный босс уничтожен — победа
    public bossKilled(boss: Enemy) {
        if (this.isPaused || this.isGameOver) return;

        const x = boss.x;
        const y = boss.y;
        boss.destroy();
        this.gold += boss.reward;
        this.showFloatingGold(boss.reward, x, y);
        this.emitUIUpdate();
        this.victory();
    }

    private victory() {
        if (this.isGameOver) return;
        this.isGameOver = true;
        track('game_over', {run_id: this.runId, last_wave: this.currentWave, hp_remaining: this.hp,
            duration_sec: Math.round((Date.now() - this.runStartedAt) / 1000), result: 'victory'});
        this.spawnTimer?.remove(false);
        this.spawnTimer = undefined;
        this.enemies.clear(true, true);
        this.bullets.clear(true, true);
        this.events.emit('victory', this.hp);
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
        track('game_over', {run_id: this.runId, last_wave: this.currentWave, hp_remaining: this.hp,
            duration_sec: Math.round((Date.now() - this.runStartedAt) / 1000), result: 'defeat'});
        this.spawnTimer?.remove(false);
        this.spawnTimer = undefined;
        this.enemies.clear(true, true);
        this.bullets.clear(true, true);
        this.events.emit('game-over');
    }

    public trackRestart() {
        const nextRunId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        track('restart', {previous_run_id: this.runId, next_run_id: nextRunId, last_wave: this.currentWave});
        return nextRunId;
    }

    // Универсальный метод обновления UI
    private emitUIUpdate() {
        this.events.emit( 'update-ui', this.gold, this.hp, this.currentWave);
    }

    private refreshBuildMenu() {
        if (!this.buildMenu) return;

        if (this.selectedTower) {
            if (this.selectedTower.active) {
                this.openTowerMenu(this.selectedTower);
            } else {
                this.closeBuildMenu();
            }
            return;
        }

        if (this.selectedSlot) {
            const slot = { ...this.selectedSlot };
            this.openBuildMenu(slot);
        }
    }

    private startWave(wave: number) {
        if (this.isGameOver || this.isBossPhase) return;
        this.spawnTimer?.remove(false);
        this.currentWave = wave;
        this.trackWaveMilestone(wave);
        this.waveSpawnIndex = 0;
        this.isWaveTransitioning = false;

        const definition = WAVES[wave - 1];
        this.waveEnemies = [];
        (Object.keys(definition) as EnemyKind[]).forEach(kind => {
            for (let i = 0; i < definition[kind]; i++) {
                this.waveEnemies.push(kind);
            }
        });

        // Перемешиваем врагов, чтобы они появлялись вперемешку
        Phaser.Utils.Array.Shuffle(this.waveEnemies);
        this.showWaveMessage(`ВОЛНА ${wave}`);
        this.emitUIUpdate();
        this.events.emit('wave-start', wave);
        this.spawnTimer = this.time.addEvent({
            delay: CONFIG.ENEMY_SPAWN_DELAY,
            callback: this.trySpawnEnemy,
            callbackScope: this,
            loop: true
        });
        this.trySpawnEnemy();
    }

    private trackWaveMilestone(wave: number) {
        const milestones = [5, 10, 15, 20, 25];
        if (!milestones.includes(wave)) return;
        if (this.reachedMilestones.has(wave)) return;
        this.reachedMilestones.add(wave);
        track(`wave_${wave}_reached`, {run_id: this.runId});
    }

    private showWaveMessage(message: string) {
        const label = this.add.text(
            CONFIG.WIDTH / 2,
            CONFIG.HEIGHT / 2,
            message,
            {
                fontSize: '64px',
                color: '#ffd166',
                fontStyle: 'bold',
                stroke: '#000000',
                strokeThickness: 8
            }
        ).setOrigin(0.5).setDepth(180);
        this.tweens.add({
            targets: label,
            alpha: 0,
            duration: 2200,
            ease: 'Linear',
            onComplete: () => label.destroy()
        });
    }

    private checkWaveCompletion() {
        if (this.isGameOver || this.isPaused || this.isWaveTransitioning || this.isBossPhase) {
            return;
        }
        const allSpawned = this.waveSpawnIndex >= this.waveEnemies.length;
        const aliveEnemies = this.enemies.countActive(true);
        if (!allSpawned || aliveEnemies > 0) return;
        this.isWaveTransitioning = true;
        if (this.currentWave >= WAVES.length) {
            this.startFinalBoss();
            return;
        }
        this.time.delayedCall(CONFIG.WAVE_DELAY, () => {
            if (this.isGameOver || this.isPaused) return;
            this.startWave(this.currentWave + 1);
        });
    }

    private startFinalBoss() {
        if (this.isGameOver || this.bossWarningShown) return;
        this.bossWarningShown = true;
        this.isBossPhase = true;
        const warning = this.add.text(
            CONFIG.WIDTH / 2,
            CONFIG.HEIGHT / 2,
            'ВНИМАНИЕ, ФИНАЛЬНЫЙ БОСС!',
            {
                fontSize: '42px',
                color: '#ff1744',
                fontStyle: 'bold',
                stroke: '#000000',
                strokeThickness: 8,
                align: 'center'
            }
        ).setOrigin(0.5).setDepth(200);

        // Мигающее предупреждение
        this.tweens.add({
            targets: warning,
            alpha: 0,
            duration: 350,
            yoyo: true,
            repeat: 7,
            onComplete: () => {
                warning.destroy();
                if (this.isGameOver) return;
                this.spawnFinalBoss();
            }
        });
    }

    private spawnFinalBoss() {
        if (this.isGameOver) return;
        const boss = new Enemy(this, this.pathPoints, {
            hp: CONFIG.BOSS_HP,
            speed: CONFIG.BOSS_SPEED,
            tint: 0x9b30ff,
            texture: 'enemy_boss',
            scale: CONFIG.BOSS_SCALE,
            reward: CONFIG.BOSS_REWARD,
            isBoss: true
        });
        this.enemies.add(boss);
        this.events.emit('boss-spawned');
        this.emitUIUpdate();
    }

    private buyTowerSlot(slot: {x: number; y: number; cost: number; unlocked: boolean; graphics?: Phaser.GameObjects.Graphics; priceText?: Phaser.GameObjects.Text}) {
        if (slot.unlocked || this.isGameOver || this.isPaused) return;
        if (this.gold < slot.cost) return;
        this.gold -= slot.cost;
        slot.unlocked = true;
        slot.graphics?.destroy();
        slot.graphics = undefined;
        slot.priceText?.destroy();
        slot.priceText = undefined;
        this.towerSlots.push({x: slot.x, y: slot.y});

        const g = this.add.graphics();
        g.fillStyle(CONFIG.COLORS.SLOT, 1);
        g.fillRect(slot.x - 25, slot.y - 25, 50, 50);
        g.lineStyle(3, CONFIG.COLORS.TOWER, 1);
        g.strokeRect(slot.x - 25, slot.y - 25, 50, 50);
        g.fillStyle(0x9BE8F5, 1);
        g.fillRect(slot.x - 3, slot.y - 3, 6, 6);
        g.setDepth(1);
        this.showFloatingGold(-slot.cost, slot.x, slot.y - 35);
        this.closeBuildMenu();
        this.emitUIUpdate();
    }

    private openLockedSlotMenu(slot: {x: number; y: number; cost: number; unlocked: boolean; graphics?: Phaser.GameObjects.Graphics}) {
        this.closeBuildMenu();
        const menuWidth = 340;
        const menuHeight = 180;
        const cx = CONFIG.WIDTH / 2;
        const cy = CONFIG.HEIGHT / 2;
        const affordable = this.gold >= slot.cost;
        const container = this.add.container(0, 0);
        container.setDepth(250);
        const backdrop = this.add.rectangle(cx, cy, CONFIG.WIDTH, CONFIG.HEIGHT, 0x000000, 0.55).setInteractive();
        backdrop.on('pointerdown', () => this.closeBuildMenu());
        container.add(backdrop);

        const panel = this.add.graphics();
        panel.fillStyle(0x171A2B, 1);
        panel.fillRect(cx - menuWidth / 2, cy - menuHeight / 2, menuWidth, menuHeight);
        panel.lineStyle(4, 0xFFD166, 1);
        panel.strokeRect(cx - menuWidth / 2, cy - menuHeight / 2, menuWidth, menuHeight);
        container.add(panel);

        const title = this.add.text(
            cx, cy - 55,
            'ЗАКРЫТЫЙ СЛОТ',
            {
                fontSize: '22px',
                color: '#FFD166',
                fontStyle: 'bold'
            }
        ).setOrigin(0.5);
        const description = this.add.text(
            cx, cy - 18,
            `Откройте дополнительное место для башни.\nСтоимость: ${slot.cost} GOLD`,
            {
                fontSize: '14px',
                color: '#FFFFFF',
                align: 'center'
            }
        ).setOrigin(0.5);
        container.add([title, description]);
        const buttonY = cy + 42;
        const button = this.add.graphics();
        button.fillStyle(affordable ? 0x245B48 : 0x353545, 1);
        button.fillRect(cx - 135, buttonY - 19, 270, 40);
        button.lineStyle(2, affordable ? 0x06D6A0 : 0x555555, 1);
        button.strokeRect(cx - 135, buttonY - 19, 270, 40);
        container.add(button);

        const label = this.add.text(
            cx, buttonY, affordable
                ? `КУПИТЬ СЛОТ - ${slot.cost} GOLD`
                : 'НЕДОСТАТОЧНО ЗОЛОТА',
            {
                fontSize: '14px',
                color: affordable ? '#FFFFFF' : '#888888',
                fontStyle: 'bold'
            }
        ).setOrigin(0.5);
        container.add(label);
        if (affordable) {
            const hitArea = this.add.rectangle(cx, buttonY, 270, 40, 0xffffff, 0).setInteractive({ useHandCursor: true });
            hitArea.on('pointerdown', () => {
                this.buyTowerSlot(slot);
            });
            container.add(hitArea);
        }
        this.buildMenu = container;
    }
}