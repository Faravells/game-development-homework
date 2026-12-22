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

        // Если цель мертва — удаляем пулю
        if (!this.target.active) {
            this.destroy();
            return;
        }

        const angle = Phaser.Math.Angle.Between(
            this.x, this.y,
            this.target.x, this.target.y
        );

        const distance = this.speed * delta / 1000;

        this.x += Math.cos(angle) * distance;
        this.y += Math.sin(angle) * distance;

        if (
            Phaser.Math.Distance.Between(
                this.x, this.y,
                this.target.x, this.target.y
            ) < 12
        ) {
            this.hit();
        }
    }

    private hit() {
        if (!this.active || !this.scene || !this.target.active) {
            this.destroy();
            return;
        }
        const scene = this.scene as any;
        this.target.takeDamage(this.damage);
        if (!this.active || !scene.sys?.isActive()) {
            this.destroy();
            return;
        }
        const stats = TOWER_TYPES[this.towerType];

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
                    if (!enemy.active || enemy === this.target) return;
                    const dist = Phaser.Math.Distance.Between(
                        this.target.x,
                        this.target.y,
                        enemy.x,
                        enemy.y
                    );
                    if (dist <= radius) {
                        enemy.takeDamage(
                            Math.floor(this.damage * 0.5)
                        );
                    }
                });
            }
        }

        if (this.towerType === 'electric' && this.target.active) {
            this.chainAttack();
        }

        if (this.active) {
            this.destroy();
        }
    }

    private chainAttack() {
        const scene = this.scene as any;
        if (!scene?.sys?.isActive() || !scene.enemies) return;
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
                    this.target.x, this.target.y, a.x, a.y
                );
                const db = Phaser.Math.Distance.Between(
                    this.target.x, this.target.y, b.x, b.y
                );
                return da - db;
            });

        candidates.slice(0, stats.chainCount!).forEach((obj: any) => {
            const enemy = obj as Enemy;

            enemy.takeDamage(Math.floor(this.damage * 0.7));

            const lightning = this.scene.add.graphics();
            lightning.lineStyle(3, 0xD6B4FF, 1);
            lightning.lineBetween(
                this.target.x,
                this.target.y,
                enemy.x,
                enemy.y
            );
            lightning.setDepth(6);

            this.scene.time.delayedCall(100, () => {
                lightning.destroy();
            });
        });
    }
}