import Phaser from 'phaser';
import { CONFIG } from '../config';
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

    // --- Действия ---

    private handleClick(pointer: Phaser.Input.Pointer) {
        if (this.isGameOver || this.isPaused) return;

        for (const slot of this.towerSlots) {
            const dist = Phaser.Math.Distance.Between(pointer.x, pointer.y, slot.x, slot.y);
            if (dist < 30) {
                const occupied = this.towers.getChildren().some(
                    (t: any) => t.x === slot.x && t.y === slot.y
                );
                if (occupied) return;

                if (this.gold >= CONFIG.TOWER_COST) {
                    this.gold -= CONFIG.TOWER_COST;
                    const tower = new Tower(this, slot.x, slot.y);
                    this.towers.add(tower);
                    this.showFloatingGold(-CONFIG.TOWER_COST, slot.x, slot.y - 30);
                    if (this.towers.getLength() === 1)
                        this.events.emit('tutorial-tower-built');
                    this.emitUIUpdate();
                } else {
                    this.flashMessage('Не хватает золота!');
                }
                return;
            }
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
}