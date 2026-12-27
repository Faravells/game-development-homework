import Phaser from 'phaser';
import { CONFIG, TowerType, TOWER_TYPES } from '../config';
import { Tower } from '../objects/Tower';
import { LockedTowerSlot } from './MapManager';

interface MenuCallbacks {
    onBuild: (type: TowerType) => void;
    onUpgrade: (tower: Tower) => void;
    onSell: (tower: Tower) => void;
    onBuySlot: (slot: LockedTowerSlot) => void;
}

export class MenuManager {
    private container?: Phaser.GameObjects.Container;

    constructor(private scene: Phaser.Scene, private callbacks: MenuCallbacks) {}

    public get isOpen(): boolean {
        return !!this.container;
    }

    public close(): void {
        this.container?.destroy(true);
        this.container = undefined;
    }

    private createContainer(): Phaser.GameObjects.Container {
        this.close();
        this.container = this.scene.add.container(0, 0);
        this.container.setDepth(250);
        return this.container;
    }

    private addBackdrop(container: Phaser.GameObjects.Container, alpha = 0.45): void {
        const backdrop = this.scene.add.rectangle(
            CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2,
            CONFIG.WIDTH, CONFIG.HEIGHT,
            0x000000, alpha
        ).setInteractive();
        backdrop.on('pointerdown', () => this.close());
        container.add(backdrop);
    }

    private addPanel(container: Phaser.GameObjects.Container, cx: number, cy: number, width: number, height: number, borderColor = 0x55C9E8 ): void {
        const panel = this.scene.add.graphics();
        panel.fillStyle(0x171A2B, 1);
        panel.fillRect(cx - width / 2, cy - height / 2, width, height);
        panel.lineStyle(4, borderColor, 1);
        panel.strokeRect(cx - width / 2, cy - height / 2, width, height);
        if (borderColor === 0x55C9E8) {
            panel.lineStyle(2, 0x52617E, 1);
            panel.strokeRect(cx - width / 2 + 7, cy - height / 2 + 7, width - 14, height - 14);
        }
        container.add(panel);
    }

    private addButton(container: Phaser.GameObjects.Container, x: number, y: number, width: number, height: number, affordable: boolean,
                      onClick: () => void,colors = {fill: 0x245B48, border: 0x06D6A0}): void {
        const button = this.scene.add.graphics();
        button.fillStyle(affordable ? colors.fill : 0x353545, 1);
        button.fillRect(x - width / 2, y - height / 2, width, height);
        button.lineStyle(2, affordable ? colors.border : 0x555555, 1);
        button.strokeRect(x - width / 2, y - height / 2, width, height);
        container.add(button);

        if (!affordable) return;

        const hitArea = this.scene.add.rectangle(x, y, width, height, 0xffffff, 0).setInteractive({ useHandCursor: true });
        hitArea.on('pointerdown', onClick);
        container.add(hitArea);
    }

    // --- Меню строительства ---

    public showBuildMenu(slot: { x: number; y: number }, gold: number): void {
        const container = this.createContainer();

        const menuWidth = 360;
        const menuHeight = 270;

        const cx = Phaser.Math.Clamp(slot.x, menuWidth / 2 + 10, CONFIG.WIDTH - menuWidth / 2 - 10);
        const cy = Phaser.Math.Clamp(slot.y - 175, menuHeight / 2 + 10, CONFIG.HEIGHT - menuHeight / 2 - 10);

        this.addBackdrop(container);
        this.addPanel(container, cx, cy, menuWidth, menuHeight);

        const title = this.scene.add.text(cx, cy - 105, 'ВЫБОР БАШНИ', {
            fontSize: '22px',
            color: '#9BE8F5',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        container.add(title);

        const types: TowerType[] = ['basic', 'ice', 'fire', 'electric'];

        types.forEach((type, index) => {
            const stats = TOWER_TYPES[type];

            const col = index % 2;
            const row = Math.floor(index / 2);

            const x = cx - 84 + col * 166;
            const y = cy - 43 + row * 88;

            const affordable = gold >= stats.cost;

            const card = this.scene.add.graphics();

            card.fillStyle(affordable ? 0x293650 : 0x171A2B, 1);
            card.fillRect(x - 80, y - 34, 160, 72);

            card.lineStyle(2, affordable ? stats.color : 0x454545, 1);
            card.strokeRect(x - 80, y - 34, 160, 72);

            container.add(card);

            const towerPreview = this.scene.add.image(x - 43, y - 3, type === 'basic' ? 'tower' : `tower_${type}`).setScale(1.25);

            const name = this.scene.add.text(x - 20, y - 23, stats.name, {
                fontSize: '12px',
                color: affordable ? '#FFFFFF' : '#555555',
                fontStyle: 'bold'
            });

            const price = this.scene.add.text(x - 20, y + 3, `${stats.cost} GOLD`, {
                fontSize: '12px',
                color: affordable ? '#FFD166' : '#555555'
            });

            container.add([towerPreview, name, price]);

            if (!affordable) {
                const dark = this.scene.add.rectangle(x, y + 2, 140, 72, 0x000000, 0.65);
                container.add(dark);
                return;
            }

            const hitArea = this.scene.add.rectangle(x, y + 2, 140, 72, 0xffffff, 0).setInteractive({ useHandCursor: true });

            hitArea.on('pointerdown', () => {
                this.callbacks.onBuild(type);
            });

            container.add(hitArea);
        });
    }

    // --- Меню управления башней ---

    public showTowerMenu(tower: Tower, gold: number): void {
        const container = this.createContainer();

        const menuWidth = 340;
        const menuHeight = 290;

        const cx = Phaser.Math.Clamp(tower.x, menuWidth / 2 + 10, CONFIG.WIDTH - menuWidth / 2 - 10);
        const cy = Phaser.Math.Clamp(tower.y - 180, menuHeight / 2 + 10, CONFIG.HEIGHT - menuHeight / 2 - 10);

        this.addBackdrop(container);
        this.addPanel(container, cx, cy, menuWidth, menuHeight);

        const stats = tower.getStats();
        const baseStats = TOWER_TYPES[tower.type];

        const title = this.scene.add.text(cx, cy - 120, baseStats.name.toUpperCase(), {
            fontSize: '22px',
            color: '#9BE8F5',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        container.add(title);

        const preview = this.scene.add.image(cx - 115, cy - 65, tower.texture.key).setScale(1.5);
        container.add(preview);

        const levelText = this.scene.add.text(cx - 65, cy - 90, `УРОВЕНЬ ${tower.level} / ${CONFIG.MAX_TOWER_LEVEL}`, {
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

        const description = this.scene.add.text(cx - 65, cy - 63, `${towerDescriptions[tower.type]}\n\nУрон: ${stats.damage}\nДальность: ${stats.range}\nСтрельба: ${stats.fireRate} мс`, {
            fontSize: '11px',
            color: '#FFFFFF',
            lineSpacing: 3,
            wordWrap: { width: 185 }
        });

        container.add([levelText, description]);

        // Улучшение
        const upgradeCost = tower.getUpgradeCost();
        const canUpgrade = tower.level < CONFIG.MAX_TOWER_LEVEL;
        const affordable = canUpgrade && gold >= upgradeCost;
        const upgradeY = cy + 25;

        this.addButton(container, cx, upgradeY, 280, 42, affordable, () => this.callbacks.onUpgrade(tower));

        const upgradeLabel = this.scene.add.text(cx, upgradeY, canUpgrade ? `УЛУЧШИТЬ  -  ${upgradeCost} GOLD` : 'МАКСИМАЛЬНЫЙ УРОВЕНЬ', {
            fontSize: '14px',
            color: affordable ? '#FFFFFF' : '#888888',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        container.add(upgradeLabel);

        // Продажа
        const sellY = cy + 85;
        const refund = Math.floor(tower.investedCost * 0.5);

        this.addButton(container, cx, sellY, 280, 42, true, () => this.callbacks.onSell(tower), {
            fill: 0x542B36,
            border: 0xEF476F
        });

        const sellLabel = this.scene.add.text(cx, sellY, `ПРОДАТЬ  +${refund} GOLD`, {
            fontSize: '14px',
            color: '#FF8585',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        container.add(sellLabel);
    }

    // --- Меню закрытого слота ---

    public showLockedSlotMenu(slot: LockedTowerSlot, gold: number): void {
        const container = this.createContainer();

        const menuWidth = 340;
        const menuHeight = 180;

        const cx = CONFIG.WIDTH / 2;
        const cy = CONFIG.HEIGHT / 2;

        const affordable = gold >= slot.cost;

        this.addBackdrop(container, 0.55);
        this.addPanel(container, cx, cy, menuWidth, menuHeight, 0xFFD166);

        const title = this.scene.add.text(cx, cy - 55, 'ЗАКРЫТЫЙ СЛОТ', {
            fontSize: '22px',
            color: '#FFD166',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        const description = this.scene.add.text(cx, cy - 18, `Откройте дополнительное место для башни.\nСтоимость: ${slot.cost} GOLD`, {
            fontSize: '14px',
            color: '#FFFFFF',
            align: 'center'
        }).setOrigin(0.5);

        container.add([title, description]);

        const buttonY = cy + 42;

        this.addButton(container, cx, buttonY, 270, 40, affordable, () => this.callbacks.onBuySlot(slot));

        const label = this.scene.add.text(cx, buttonY, affordable ? `КУПИТЬ СЛОТ - ${slot.cost} GOLD` : 'НЕДОСТАТОЧНО ЗОЛОТА', {
            fontSize: '14px',
            color: affordable ? '#FFFFFF' : '#888888',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        container.add(label);
    }
}