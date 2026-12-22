import Phaser from 'phaser';
import { CONFIG } from '../config';

const COLORS = {
    background: 0x171A2B,
    panel: 0x303653,
    cyan: 0x55C9E8,
    gold: 0xF6C85F,
    purple: 0xA58BFA,
    muted: '#A8A9C7',
    white: '#FFFFFF'
};

export class MenuScene extends Phaser.Scene {
    constructor() {
        super('MenuScene');
    }

    create() {
        this.createBackground();
        this.createCrystal();
        this.createTitle();
        this.createStartButton();
    }

    private createBackground() {
        const graphics = this.add.graphics();
        graphics.fillStyle(COLORS.background, 1);
        graphics.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

        const stars: Array<[number, number, number]> = [
            [78, 82, 3], [170, 205, 2], [286, 62, 3],
            [410, 220, 2], [610, 74, 3], [760, 180, 2],
            [920, 95, 3], [870, 350, 2], [130, 470, 2],
            [330, 520, 3], [720, 500, 2], [950, 560, 3]
        ];

        graphics.fillStyle(0x687096, 1);
        stars.forEach(([x, y, size]) => graphics.fillRect(x, y, size, size));
        graphics.setDepth(0);
    }

    private createCrystal() {
        const centerX = CONFIG.WIDTH / 2;
        const centerY = 340;

        const glow = this.add.graphics();
        glow.fillStyle(COLORS.purple, 0.08);
        glow.fillRect(centerX - 72, centerY - 72, 144, 144);
        glow.fillStyle(COLORS.purple, 0.08);
        glow.fillRect(centerX - 52, centerY - 88, 104, 176);
        glow.setDepth(1);

        this.tweens.add({
            targets: glow,
            alpha: 0.35,
            duration: 1100,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        const crystal = this.add.image(centerX, centerY, 'crystal')
            .setScale(3)
            .setDepth(2);

        this.tweens.add({
            targets: crystal,
            y: centerY - 12,
            duration: 1400,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });
    }

    private createTitle() {
        this.add.text(
            CONFIG.WIDTH / 2,
            100,
            'ЗАЩИТА КРИСТАЛЛА',
            {
                fontFamily: 'monospace',
                fontSize: '46px',
                color: '#55C9E8',
                fontStyle: 'bold',
                stroke: '#0B0D18',
                strokeThickness: 8
            }
        ).setOrigin(0.5).setDepth(5);

        this.add.text(
            CONFIG.WIDTH / 2,
            155,
            'TOWER DEFENSE',
            {
                fontFamily: 'monospace',
                fontSize: '16px',
                color: COLORS.muted,
                letterSpacing: 2
            }
        ).setOrigin(0.5).setDepth(5);

        this.add.text(
            CONFIG.WIDTH / 2,
            535,
            'ПОСТРОЙ БАШНИ. ЗАЩИТИ КРИСТАЛЛ.',
            {
                fontFamily: 'monospace',
                fontSize: '15px',
                color: COLORS.white,
                fontStyle: 'bold'
            }
        ).setOrigin(0.5).setDepth(5);
    }

    private createStartButton() {
        const x = CONFIG.WIDTH / 2;
        const y = 635;
        const width = 320;
        const height = 58;

        this.add.rectangle(x, y + 6, width, height, 0x263653).setDepth(5);

        const button = this.add.rectangle(x, y, width, height, COLORS.cyan).setDepth(6);

        const label = this.add.text(x, y, 'НАЧАТЬ ИГРУ', {
            fontFamily: 'monospace',
            fontSize: '21px',
            color: '#171A2B',
            fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(8);

        const hitArea = this.add.rectangle(
            x, y, width, height, 0xffffff, 0
        ).setDepth(9).setInteractive({ useHandCursor: true });

        hitArea.on('pointerover', () => {
            button.setFillStyle(COLORS.gold);
            label.setScale(1.04);
        });

        hitArea.on('pointerout', () => {
            button.setFillStyle(COLORS.cyan);
            label.setScale(1);
        });

        hitArea.on('pointerdown', () => {
            this.scene.stop('MenuScene');
            this.scene.start('GameScene');
            this.scene.launch('UIScene');
        });
    }
}
