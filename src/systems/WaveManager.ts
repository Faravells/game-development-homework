import Phaser from 'phaser';
import { CONFIG, EnemyKind, WAVES, ENEMY_STATS } from '../config';
import { Enemy } from '../objects/Enemy';

interface WaveManagerCallbacks {
    isGameOver: () => boolean;
    isPaused: () => boolean;
    isBossPhase: () => boolean;
    getAliveEnemies: () => number;
    onEnemySpawned: (enemy: Enemy) => void;
    onWaveChanged: (wave: number) => void;
    onWaveMilestone: (wave: number) => void;
    onBossSpawned: () => void;
}

export class WaveManager {
    private currentWave = 0;
    private waveEnemies: EnemyKind[] = [];
    private waveSpawnIndex = 0;
    private isWaveTransitioning = false;
    private isBossPhase = false;
    private bossWarningShown = false;
    private spawnTimer?: Phaser.Time.TimerEvent;

    constructor(private scene: Phaser.Scene, private pathPoints: { x: number; y: number }[], private callbacks: WaveManagerCallbacks) {}

    public get wave(): number { return this.currentWave; }

    public get bossPhase(): boolean { return this.isBossPhase; }

    public startInitialWave(): void {
        this.scene.time.delayedCall(500, () => this.startWave(1));
    }

    public stop(): void {
        this.spawnTimer?.remove(false);
        this.spawnTimer = undefined;
    }

    public update(): void { this.checkWaveCompletion(); }

    private startWave(wave: number): void {
        if (this.callbacks.isGameOver() || this.isBossPhase) return;

        this.stop();
        this.currentWave = wave;
        this.callbacks.onWaveChanged(wave);
        this.callbacks.onWaveMilestone(wave);
        this.waveSpawnIndex = 0;
        this.isWaveTransitioning = false;

        const definition = WAVES[wave - 1];
        this.waveEnemies = [];

        (Object.keys(definition) as EnemyKind[]).forEach(kind => {
            for (let i = 0; i < definition[kind]; i++) this.waveEnemies.push(kind);
        });

        // Перемешиваем врагов, чтобы они появлялись вперемешку
        Phaser.Utils.Array.Shuffle(this.waveEnemies);
        this.showWaveMessage(`ВОЛНА ${wave}`);
        this.scene.events.emit('wave-start', wave);

        this.spawnTimer = this.scene.time.addEvent({
            delay: CONFIG.ENEMY_SPAWN_DELAY,
            callback: this.trySpawnEnemy,
            callbackScope: this,
            loop: true
        });

        this.trySpawnEnemy();
    }

    private trySpawnEnemy(): void {
        if (this.callbacks.isGameOver() || this.callbacks.isPaused() || this.isBossPhase) return;

        if (this.waveSpawnIndex >= this.waveEnemies.length) {
            this.stop();
            this.checkWaveCompletion();
            return;
        }

        const kind = this.waveEnemies[this.waveSpawnIndex];
        const stats = ENEMY_STATS[kind];

        // С каждым раундом враги постепенно становятся сильнее
        const difficulty = Math.pow(1.07, this.currentWave - 1);
        const speedMultiplier = 1 + (this.currentWave - 1) * 0.01;

        const enemy = new Enemy(this.scene, this.pathPoints, {
            hp: Math.round(stats.hp * difficulty),
            speed: stats.speed * speedMultiplier,
            tint: stats.tint,
            texture: `enemy_${kind}`,
            reward: Math.round(CONFIG.GOLD_PER_KILL * difficulty * 0.5)
        });

        this.waveSpawnIndex++;
        this.callbacks.onEnemySpawned(enemy);
    }

    public checkWaveCompletion(): void {
        if (this.callbacks.isGameOver() || this.callbacks.isPaused() || this.isWaveTransitioning || this.isBossPhase) return;

        const allSpawned = this.waveSpawnIndex >= this.waveEnemies.length;
        const aliveEnemies = this.callbacks.getAliveEnemies();
        if (!allSpawned || aliveEnemies > 0) return;

        this.isWaveTransitioning = true;
        this.stop();

        if (this.currentWave >= WAVES.length) {
            this.startFinalBoss();
            return;
        }

        this.scene.time.delayedCall(CONFIG.WAVE_DELAY, () => {
            if (this.callbacks.isGameOver() || this.callbacks.isPaused()) return;
            this.startWave(this.currentWave + 1);
        });
    }

    private startFinalBoss(): void {
        if (this.callbacks.isGameOver() || this.bossWarningShown) return;

        this.bossWarningShown = true;
        this.isBossPhase = true;

        const warning = this.scene.add.text(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2, 'ВНИМАНИЕ, ФИНАЛЬНЫЙ БОСС!', {
            fontSize: '42px',
            color: '#ff1744',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 8,
            align: 'center'
        }).setOrigin(0.5).setDepth(200);

        // Мигающее предупреждение
        this.scene.tweens.add({
            targets: warning,
            alpha: 0,
            duration: 350,
            yoyo: true,
            repeat: 7,
            onComplete: () => {
                warning.destroy();
                if (this.callbacks.isGameOver()) return;
                this.spawnFinalBoss();
            }
        });
    }

    private spawnFinalBoss(): void {
        if (this.callbacks.isGameOver()) return;

        const boss = new Enemy(this.scene, this.pathPoints, {
            hp: CONFIG.BOSS_HP,
            speed: CONFIG.BOSS_SPEED,
            tint: 0x9b30ff,
            texture: 'enemy_boss',
            scale: CONFIG.BOSS_SCALE,
            reward: CONFIG.BOSS_REWARD,
            isBoss: true
        });

        this.callbacks.onEnemySpawned(boss);
        this.callbacks.onBossSpawned();
        this.scene.events.emit('boss-spawned');
    }

    private showWaveMessage(message: string): void {
        const label = this.scene.add.text(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2, message, {
            fontSize: '64px',
            color: '#ffd166',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 8
        }).setOrigin(0.5).setDepth(180);

        this.scene.tweens.add({
            targets: label,
            alpha: 0,
            duration: 2200,
            ease: 'Linear',
            onComplete: () => label.destroy()
        });
    }
}