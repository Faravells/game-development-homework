import Phaser from 'phaser';
import { TowerType, TOWER_TYPES } from '../config';
import { Enemy } from './Enemy';

export class Bullet extends Phaser.GameObjects.Sprite {
    private target: Enemy;
    private towerType: TowerType;
    private speed = 500;
    private damage: number;

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        target: Enemy,
        type: TowerType,
        damage: number = TOWER_TYPES[type].damage
    ) {
        const texture = type === 'ice'
            ? 'bullet_ice'
            : type === 'fire'
                ? 'bullet_fire'
                : type === 'electric'
                    ? 'bullet_electric'
                    : 'bullet';

        super(scene, x, y, texture);

        this.target = target;
        this.towerType = type;
        this.damage = damage;

        scene.add.existing(this);
        this.setDepth(5);
    }

    update(_time: number, delta: number) {
        if (!this.active || !this.scene?.sys?.isActive()) {
            this.destroy();
            return;
        }

        if (!this.target?.active) {
            this.destroy();
            return;
        }

        const distanceToTarget = Phaser.Math.Distance.Between(
            this.x,
            this.y,
            this.target.x,
            this.target.y
        );

        const movement = this.speed * delta / 1000;

        if (distanceToTarget <= movement + 12) {
            this.x = this.target.x;
            this.y = this.target.y;
            this.hit();
            return;
        }

        const angle = Phaser.Math.Angle.Between(
            this.x,
            this.y,
            this.target.x,
            this.target.y
        );

        this.x += Math.cos(angle) * movement;
        this.y += Math.sin(angle) * movement;
    }

    private hit() {
        if (!this.active || !this.scene?.sys?.isActive()) {
            this.destroy();
            return;
        }

        if (!this.target?.active) {
            this.destroy();
            return;
        }

        const scene = this.scene as any;
        const stats = TOWER_TYPES[this.towerType];

        this.target.takeDamage(this.damage);

        if (!this.active || !scene.sys?.isActive()) {
            this.destroy();
            return;
        }

        if (this.towerType === 'ice' && this.target.active) {
            this.target.applySlow(
                stats.slowMultiplier!,
                stats.slowDuration!
            );
        }

        if (this.towerType === 'fire') {
            const enemies = scene.enemies;

            if (enemies) {
                const radius = stats.splashRadius!;

                enemies.getChildren().forEach((obj: any) => {
                    const enemy = obj as Enemy;

                    if (!enemy.active || enemy === this.target) {
                        return;
                    }

                    const distance = Phaser.Math.Distance.Between(
                        this.target.x,
                        this.target.y,
                        enemy.x,
                        enemy.y
                    );

                    if (distance <= radius) {
                        enemy.takeDamage(
                            Math.floor(this.damage * 0.5)
                        );
                    }
                });
            }
        }

        if (
            this.towerType === 'electric' &&
            this.target.active
        ) {
            this.chainAttack();
        }

        this.destroy();
    }

    private chainAttack() {
        const scene = this.scene as any;

        if (!scene?.sys?.isActive() || !scene.enemies) {
            return;
        }

        const enemies = scene.enemies;
        const stats = TOWER_TYPES[this.towerType];

        const candidates = enemies.getChildren()
            .filter((obj: any) => {
                const enemy = obj as Enemy;

                return enemy.active &&
                    enemy !== this.target &&
                    Phaser.Math.Distance.Between(
                        this.target.x,
                        this.target.y,
                        enemy.x,
                        enemy.y
                    ) <= 100;
            })
            .sort((a: any, b: any) => {
                const da = Phaser.Math.Distance.Between(
                    this.target.x,
                    this.target.y,
                    a.x,
                    a.y
                );

                const db = Phaser.Math.Distance.Between(
                    this.target.x,
                    this.target.y,
                    b.x,
                    b.y
                );

                return da - db;
            });

        candidates.slice(0, stats.chainCount!).forEach((obj: any) => {
            const enemy = obj as Enemy;

            if (!enemy.active) return;

            enemy.takeDamage(Math.floor(this.damage * 0.7));

            if (!scene.sys?.isActive()) return;

            const lightning = scene.add.graphics();

            lightning.lineStyle(3, 0xD6B4FF, 1);
            lightning.lineBetween(
                this.target.x,
                this.target.y,
                enemy.x,
                enemy.y
            );

            lightning.setDepth(6);

            scene.time.delayedCall(100, () => {
                lightning.destroy();
            });
        });
    }
}
