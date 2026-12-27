import Phaser from 'phaser';
import { CONFIG } from '../config';

export interface TowerSlot {x: number; y: number;}

export interface LockedTowerSlot extends TowerSlot {
    cost: number;
    unlocked: boolean;
    graphics?: Phaser.GameObjects.Graphics;
    priceText?: Phaser.GameObjects.Text;
}

export class MapManager {
    public readonly pathPoints: TowerSlot[] = [
        { x: -40, y: 150 },
        { x: 300, y: 150 },
        { x: 300, y: 400 },
        { x: 700, y: 400 },
        { x: 700, y: 650 },
        { x: 980, y: 650 }
    ];
    public readonly towerSlots: TowerSlot[] = [
        { x: 150, y: 300 },
        { x: 450, y: 250 },
        { x: 500, y: 550 },
        { x: 850, y: 500 },
        { x: 600, y: 250 }
    ];
    public readonly lockedTowerSlots: LockedTowerSlot[] = [
        { x: 150, y: 500, cost: 250, unlocked: false },
        { x: 440, y: 550, cost: 350, unlocked: false },
        { x: 850, y: 300, cost: 450, unlocked: false },
        { x: 910, y: 500, cost: 600, unlocked: false }
    ];

    constructor(private scene: Phaser.Scene) {}

    public draw(): void {
        this.drawPath();
        this.drawTowerSlots();
        this.lockedTowerSlots.forEach(slot => {this.drawLockedSlot(slot)});
        this.createCrystal();
    }

    private drawPath(): void {
        const graphics = this.scene.add.graphics();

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
    }

    private drawTowerSlots(): void {
        this.towerSlots.forEach(slot => {
            const graphics = this.scene.add.graphics();
            graphics.fillStyle(CONFIG.COLORS.SLOT, 1);
            graphics.fillRect(slot.x - 25, slot.y - 25, 50, 50);
            graphics.lineStyle(3, CONFIG.COLORS.TOWER, 1);
            graphics.strokeRect(slot.x - 25, slot.y - 25, 50, 50);
            graphics.fillStyle(0x9BE8F5, 1);
            graphics.fillRect(slot.x - 3, slot.y - 3, 6, 6);
            graphics.setDepth(1);
        });
    }

    private drawLockedSlot(slot: LockedTowerSlot): void {
        const graphics = this.scene.add.graphics();
        graphics.fillStyle(0x171A2B, 1);
        graphics.fillRect(slot.x - 25, slot.y - 25, 50, 50);
        graphics.lineStyle(3, 0xFFD166, 1);
        graphics.strokeRect(slot.x - 25, slot.y - 25, 50, 50);

        // Замок
        graphics.lineStyle(3, 0xFFD166, 1);
        graphics.strokeRoundedRect(slot.x - 9, slot.y - 5, 18, 15, 2);
        graphics.strokeCircle(slot.x, slot.y - 8, 7);
        graphics.fillStyle(0xFFD166, 1);
        graphics.fillCircle(slot.x, slot.y + 2, 2);
        graphics.setDepth(1);

        slot.graphics = graphics;
        slot.priceText = this.scene.add.text(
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
    }

    private createCrystal(): void {
        const lastPoint = this.pathPoints[this.pathPoints.length - 1];
        this.scene.add.image(
            lastPoint.x,
            lastPoint.y,
            'crystal'
        ).setScale(1.5).setDepth(2);
    }

    public unlockSlot(slot: LockedTowerSlot): void {
        slot.unlocked = true;
        slot.graphics?.destroy();
        slot.graphics = undefined;
        slot.priceText?.destroy();
        slot.priceText = undefined;
        this.towerSlots.push({ x: slot.x, y: slot.y });

        const graphics = this.scene.add.graphics();
        graphics.fillStyle(CONFIG.COLORS.SLOT, 1);
        graphics.fillRect(slot.x - 25, slot.y - 25, 50, 50);
        graphics.lineStyle(3, CONFIG.COLORS.TOWER, 1);
        graphics.strokeRect(slot.x - 25, slot.y - 25, 50, 50);
        graphics.fillStyle(0x9BE8F5, 1);
        graphics.fillRect(slot.x - 3, slot.y - 3, 6, 6);
        graphics.setDepth(1);
    }
}