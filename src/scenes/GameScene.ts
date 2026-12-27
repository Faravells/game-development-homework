import Phaser from 'phaser';
import { CONFIG, TowerType, TOWER_TYPES, EnemyKind, WAVES, ENEMY_STATS } from '../config';
import { Enemy } from '../objects/Enemy';
import { Tower } from '../objects/Tower';
import { track } from '../analytics';
import { MapManager, LockedTowerSlot } from '../systems/MapManager';
import { MenuManager } from '../systems/MenuManager';
import { WaveManager } from '../systems/WaveManager';

export class GameScene extends Phaser.Scene {
    public enemies!: Phaser.GameObjects.Group;
    public towers!: Phaser.GameObjects.Group;
    public bullets!: Phaser.GameObjects.Group;

    public gold!: number;
    public hp!: number;

    private currentWave = 0;
    private waveManager!: WaveManager;
    private shownFirstKillTip = false;
    private isGameOver!: boolean;
    private isPaused!: boolean;
    private shownLeakTip: boolean = false;
    private menuManager?: MenuManager;
    private selectedSlot?: { x: number; y: number };
    private selectedTower?: Tower;

    private mapManager!: MapManager;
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
        this.isGameOver = false;
        this.isPaused = false;
        this.shownFirstKillTip = false;
        this.shownLeakTip = false;
        this.reachedMilestones.clear();
    }

    create() {
        this.mapManager = new MapManager(this);
        this.mapManager.draw();

        this.enemies = this.add.group();
        this.towers = this.add.group();
        this.bullets = this.add.group();

        this.waveManager = new WaveManager(this, this.mapManager.pathPoints, {
            isGameOver: () => this.isGameOver,
            isPaused: () => this.isPaused,
            isBossPhase: () => this.waveManager.bossPhase,
            getAliveEnemies: () => this.enemies.countActive(true),
            onEnemySpawned: (enemy) => {this.enemies.add(enemy); this.emitUIUpdate()},
            onWaveChanged: (wave) => {this.currentWave = wave; this.emitUIUpdate()},
            onWaveMilestone: (wave) => this.trackWaveMilestone(wave),
            onBossSpawned: () => this.emitUIUpdate()
        });

        this.menuManager = new MenuManager(this, {
            onBuild: (type) => this.buildTower(type),
            onUpgrade: (tower) => this.upgradeTower(tower),
            onSell: (tower) => this.sellTower(tower),
            onBuySlot: (slot) => this.buyTowerSlot(slot)
        });

        this.input.on('pointerdown', this.handleClick, this);
        this.input.keyboard!.on('keydown-ESC', this.togglePause, this);

        this.waveManager.startInitialWave();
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

    // --- Меню выбора башен ---

    private closeBuildMenu() {
        this.menuManager?.close();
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
        this.menuManager?.showBuildMenu(slot, this.gold);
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
        this.menuManager?.showTowerMenu(tower, this.gold);
    }

    // --- Действия ---

    private handleClick(pointer: Phaser.Input.Pointer) {
        if (this.isGameOver || this.isPaused) return;
        // Если любое меню открыто, не обрабатываем другие слоты
        if (this.menuManager?.isOpen) return;
        // Проверяем закрытые слоты
        for (const slot of this.mapManager.lockedTowerSlots) {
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

        for (const slot of this.mapManager.towerSlots) {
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
            this.waveManager.checkWaveCompletion();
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
        this.waveManager.checkWaveCompletion();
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
        this.waveManager.stop();
        this.enemies.clear(true, true);
        this.bullets.clear(true, true);
        this.events.emit('victory', this.hp);
    }

    private gameOver() {
        if (this.isGameOver) return;
        this.isGameOver = true;
        track('game_over', {run_id: this.runId, last_wave: this.currentWave, hp_remaining: this.hp,
            duration_sec: Math.round((Date.now() - this.runStartedAt) / 1000), result: 'defeat'});
        this.waveManager.stop();
        this.enemies.clear(true, true);
        this.bullets.clear(true, true);
        this.events.emit('game-over');
    }

    public trackRestart() {
        const nextRunId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        track('restart', {previous_run_id: this.runId, next_run_id: nextRunId, last_wave: this.currentWave});
        return nextRunId;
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

    // Универсальный метод обновления UI
    private emitUIUpdate() {
        this.events.emit( 'update-ui', this.gold, this.hp, this.currentWave);
    }

    private refreshBuildMenu() {
        if (!this.menuManager?.isOpen) return;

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

    private trackWaveMilestone(wave: number) {
        const milestones = [5, 10, 15, 20, 25];
        if (!milestones.includes(wave)) return;
        if (this.reachedMilestones.has(wave)) return;
        this.reachedMilestones.add(wave);
        track(`wave_${wave}_reached`, {run_id: this.runId});
    }

    private buyTowerSlot(slot: {x: number; y: number; cost: number; unlocked: boolean; graphics?: Phaser.GameObjects.Graphics; priceText?: Phaser.GameObjects.Text}) {
        if (slot.unlocked || this.isGameOver || this.isPaused) return;
        if (this.gold < slot.cost) return;
        this.gold -= slot.cost;
        this.mapManager.unlockSlot(slot);
        this.showFloatingGold(-slot.cost, slot.x, slot.y - 35);
        this.closeBuildMenu();
        this.emitUIUpdate();
    }

    private openLockedSlotMenu(slot: LockedTowerSlot) {
        this.closeBuildMenu();
        this.menuManager?.showLockedSlotMenu(slot, this.gold);
    }

    private upgradeTower(tower: Tower) {
        if (!tower.active || this.isGameOver || this.isPaused) return;
        if (tower.level >= CONFIG.MAX_TOWER_LEVEL) return;
        const cost = tower.getUpgradeCost();
        if (this.gold < cost) return;
        this.gold -= cost;
        tower.upgrade();
        this.showFloatingGold(-cost, tower.x, tower.y - 35);
        this.emitUIUpdate();
        this.openTowerMenu(tower);
    }
}