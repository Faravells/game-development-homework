import Phaser from 'phaser';
import { TowerType, TOWER_TYPES, TowerStats, CONFIG } from '../config';
import { Enemy } from './Enemy';
import { Bullet } from './Bullet';

export class Tower extends Phaser.GameObjects.Sprite {
    private lastFired = 0;
    private rangeCircle: Phaser.GameObjects.Arc;
    public readonly type: TowerType;
    public level = 1;
    public investedCost: number;
    private baseScale = 1;
    private scaleTween?: Phaser.Tweens.Tween;

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        type: TowerType = 'basic'
    ) {
        const stats = TOWER_TYPES[type];
        const texture = type === 'basic' ? 'tower' : `tower_${type}`;

        super(scene, x, y, texture);

        this.type = type;
        this.investedCost = stats.cost;

        scene.add.existing(this);
        this.setDepth(2);
        this.baseScale = this.scale;

        this.rangeCircle = scene.add.circle(
            x, y,
            stats.range,
            stats.color,
            0.12
        );

        this.rangeCircle.setStrokeStyle(2, stats.color, 0.5);
        this.rangeCircle.setDepth(1);
        this.rangeCircle.setVisible(false);

        this.setInteractive();

        this.on('pointerover', () => {
            this.rangeCircle.setVisible(true);
        });

        this.on('pointerout', () => {
            this.rangeCircle.setVisible(false);
        });
    }

    // Текущие характеристики с учетом уровня
    public getStats(): TowerStats {
        const base = TOWER_TYPES[this.type];
        const damageMultiplier = 1 + (this.level - 1) * 0.45;
        const rangeMultiplier = 1 + (this.level - 1) * 0.08;
        const fireRateMultiplier = 1 - (this.level - 1) * 0.07;

        return {
            ...base,
            damage: Math.floor(base.damage * damageMultiplier),
            range: Math.floor(base.range * rangeMultiplier),
            fireRate: Math.max(250, Math.floor(base.fireRate * fireRateMultiplier))
        };
    }

    // Стоимость следующего улучшения
    public getUpgradeCost(): number {
        if (this.level >= CONFIG.MAX_TOWER_LEVEL) return 0;
        const baseCost = TOWER_TYPES[this.type].cost;
        return Math.ceil(baseCost * 0.5 * this.level);
    }

    // Улучшение башни
    public upgrade(): boolean {
        if (this.level >= CONFIG.MAX_TOWER_LEVEL || !this.active) return false;

        const cost = this.getUpgradeCost();
        this.level++;
        this.investedCost += cost;
        const stats = this.getStats();
        this.rangeCircle.setRadius(stats.range);
        this.rangeCircle.setStrokeStyle(2, stats.color, 0.5);
        
        // Визуальный эффект улучшения
        this.playScaleEffect(1.3, 150);

        return true;
    }

    update(
        time: number,
        enemies: Phaser.GameObjects.Group,
        bullets: Phaser.GameObjects.Group
    ) {
        const stats = this.getStats();

        if (time < this.lastFired + stats.fireRate) return;

        // Ищем наиболее продвинувшегося врага в радиусе
        let target: Enemy | null = null;
        let maxProgress = -1;

        enemies.getChildren().forEach(obj => {
            const enemy = obj as Enemy;
            if (!enemy.active) return;
            const dist = Phaser.Math.Distance.Between(
                this.x, this.y,
                enemy.x, enemy.y
            );

            if (dist > stats.range) return;
            const progress = enemy.pathProgress;
            if (progress > maxProgress) {
                maxProgress = progress;
                target = enemy;
            }
        });

        if (target) {
            this.shoot(target, bullets);
            this.lastFired = time;

            // Анимация отдачи
            this.playScaleEffect(1.15, 80);
        }
    }

    private shoot(
        target: Enemy,
        bullets: Phaser.GameObjects.Group
    ) {
        const bullet = new Bullet(
            this.scene,
            this.x,
            this.y,
            target,
            this.type,
            this.getStats().damage
        );

        bullets.add(bullet);
    }

    destroy(fromScene?: boolean) {
        this.rangeCircle.destroy();
        super.destroy(fromScene);
    }

    private playScaleEffect(targetScale: number, duration: number) {
    this.scaleTween?.stop();
    this.setScale(this.baseScale);

    this.scaleTween = this.scene.tweens.add({
        targets: this,
        scale: this.baseScale * targetScale,
        duration,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => {
            this.setScale(this.baseScale);
            this.scaleTween = undefined;
        }
    });
}
}
