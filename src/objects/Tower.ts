import Phaser from 'phaser';
import { TowerType, TOWER_TYPES, TowerStats } from '../config';
import { Enemy } from './Enemy';
import { Bullet } from './Bullet';

export class Tower extends Phaser.GameObjects.Sprite {
    private lastFired = 0;
    private rangeCircle: Phaser.GameObjects.Arc;
    public readonly type: TowerType;
    public level = 1;
    public investedCost: number;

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

        const damageMultiplier = this.level === 1
            ? 1
            : this.level === 2 ? 1.5 : 2;

        const rangeMultiplier = this.level === 1
            ? 1
            : this.level === 2 ? 1.1 : 1.2;

        const fireRateMultiplier = this.level === 1
            ? 1
            : this.level === 2 ? 0.9 : 0.8;

        return {
            ...base,
            damage: Math.floor(base.damage * damageMultiplier),
            range: Math.floor(base.range * rangeMultiplier),
            fireRate: Math.floor(base.fireRate * fireRateMultiplier)
        };
    }

    // Стоимость следующего улучшения
    public getUpgradeCost(): number {
        if (this.level >= 3) return 0;

        const baseCost = TOWER_TYPES[this.type].cost;

        return this.level === 1
            ? Math.ceil(baseCost * 0.5)
            : baseCost;
    }

    // Улучшение башни
    public upgrade(): boolean {
        if (this.level >= 3 || !this.active) return false;

        const cost = this.getUpgradeCost();
        this.level++;
        this.investedCost += cost;
        const stats = this.getStats();
        this.rangeCircle.setRadius(stats.range);
        this.rangeCircle.setStrokeStyle(2, stats.color, 0.5);
        
        // Визуальный эффект улучшения
        this.scene.tweens.add({
            targets: this,
            scale: 1.3,
            duration: 150,
            yoyo: true,
            ease: 'Quad.easeOut'
        });

        return true;
    }

    update(
        time: number,
        enemies: Phaser.GameObjects.Group,
        bullets: Phaser.GameObjects.Group
    ) {
        const stats = this.getStats();

        if (time < this.lastFired + stats.fireRate) return;

        // Ищем ближайшего врага в радиусе
        let closestEnemy: Enemy | null = null;
        let minDistance = stats.range;

        enemies.getChildren().forEach(obj => {
            const enemy = obj as Enemy;

            if (!enemy.active) return;

            const dist = Phaser.Math.Distance.Between(
                this.x, this.y,
                enemy.x, enemy.y
            );

            if (dist < minDistance) {
                minDistance = dist;
                closestEnemy = enemy;
            }
        });

        if (closestEnemy) {
            this.shoot(closestEnemy, bullets);
            this.lastFired = time;

            // Анимация поворота/отдачи
            this.scene.tweens.add({
                targets: this,
                scale: 1.15,
                duration: 80,
                yoyo: true
            });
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
}
