import Phaser from 'phaser';
import { CONFIG } from '../config';

export interface EnemyOptions {
    hp?: number;
    speed?: number;
    tint?: number;
    texture?: string;
    scale?: number;
    reward?: number;
    isBoss?: boolean;
}

export class Enemy extends Phaser.GameObjects.Sprite {
    public hp: number;
    public maxHp: number;
    public speed: number;
    public reward: number;
    public isBoss: boolean;

    private path: { x: number; y: number }[];
    private currentWaypointIndex: number = 0;
    private hpBar: Phaser.GameObjects.Graphics;
    private baseTint?: number;
    private slowMultiplier: number = 1;
    private slowTimer?: Phaser.Time.TimerEvent;
    private isSlowed: boolean = false;

    constructor(scene: Phaser.Scene, path: { x: number; y: number }[], opts?: EnemyOptions) {
        super(scene, path[0].x, path[0].y, opts?.texture ?? 'enemy');
        this.path = path;
        this.maxHp = opts?.hp ?? CONFIG.ENEMY_HP;
        this.hp = this.maxHp;
        this.speed = opts?.speed ?? CONFIG.ENEMY_SPEED;
        this.reward = opts?.reward ?? CONFIG.GOLD_PER_KILL;
        this.isBoss = opts?.isBoss ?? false;

        scene.add.existing(this);
        this.setDepth(3);
        this.setScale(opts?.scale ?? 1);

        if (opts?.tint !== undefined) {
            this.baseTint = opts.tint;
            this.setTint(opts.tint);
        }

        // Полоска здоровья
        this.hpBar = scene.add.graphics();
        this.hpBar.setDepth(4);
        this.drawHpBar();
    }

    update(time: number, delta: number) {
        if (!this.active) return;

        const target = this.path[this.currentWaypointIndex + 1];
        if (!target) {
            if (this.isBoss) {
                (this.scene as any).bossReachedEnd(this);
            } else {
                (this.scene as any).enemyReachedEnd(this);
            }
            return;
        }

        const angle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
        const distance = this.speed * this.slowMultiplier * (delta / 1000);
        const remaining = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
        if (distance >= remaining) {
            this.x = target.x;
            this.y = target.y;
            this.currentWaypointIndex++;
        } else {
            this.x += Math.cos(angle) * distance;
            this.y += Math.sin(angle) * distance;
        }
        this.drawHpBar();
    }

    takeDamage(amount: number) {
        if (!this.active) return;
        this.hp -= amount;

        // Вспышка при получении урона
        this.setTint(0xffffff);
        this.scene.time.delayedCall(80, () => {
            if (!this.active) return;
            if (this.isSlowed) {
                this.setTint(0x80E8FF);
            } else if (this.baseTint !== undefined) {
                this.setTint(this.baseTint);
            } else {
                this.clearTint();
            }
        });

        if (this.hp <= 0) {
            this.hp = 0;

            if (this.isBoss) {
                (this.scene as any).bossKilled(this);
            } else {
                (this.scene as any).enemyKilled(this);
            }
        } else {
            this.drawHpBar();
        }
    }

    private drawHpBar() {
        if (!this.hpBar || !this.hpBar.active) return;
        this.hpBar.clear();
        const width = this.isBoss ? 76 : 32;
        const height = this.isBoss ? 8 : 4;
        const x = this.x - width / 2;
        const y = this.y - (this.isBoss ? 55 : 26);

        this.hpBar.fillStyle(0x000000, 0.8);
        this.hpBar.fillRect(x, y, width, height);

        const ratio = Phaser.Math.Clamp(this.hp / this.maxHp, 0, 1);
        const color = ratio > 0.5 ? 0x06d6a0 : ratio > 0.25 ? 0xffd166 : 0xef476f;
        this.hpBar.fillStyle(color, 1);
        this.hpBar.fillRect(x, y, width * ratio, height);
        this.hpBar.lineStyle(1, 0xffffff, 0.8);
        this.hpBar.strokeRect(x, y, width, height);
    }

    applySlow(multiplier: number, duration: number) {
        if (!this.active) return;

        this.slowTimer?.remove(false);

        this.slowMultiplier = multiplier;
        this.isSlowed = true;
        this.setTint(0x80E8FF);

        this.slowTimer = this.scene.time.delayedCall(
            duration,
            () => {
                if (!this.active) return;

                this.slowMultiplier = 1;
                this.isSlowed = false;

                if (this.baseTint !== undefined) {
                    this.setTint(this.baseTint);
                } else {
                    this.clearTint();
                }
            }
        );
    }

    destroy(fromScene?: boolean) {
        this.slowTimer?.remove(false);
        this.hpBar?.destroy();
        super.destroy(fromScene);
    }

    public get pathProgress(): number {
        let totalDistance = 0;
        // Суммируем длину всех полностью пройденных участков
        for (let i = 0; i < this.currentWaypointIndex; i++) {
            totalDistance += Phaser.Math.Distance.Between(
                this.path[i].x,
                this.path[i].y,
                this.path[i + 1].x,
                this.path[i + 1].y
            );
        }
        // Добавляем расстояние от текущей точки до позиции врага
        const previousPoint = this.path[this.currentWaypointIndex];
        if (previousPoint) {
            totalDistance += Phaser.Math.Distance.Between(
                previousPoint.x, previousPoint.y,
                this.x, this.y
            );
        }
        return totalDistance;
    }
}