import Phaser from 'phaser';
import { CONFIG } from '../config';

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
        const g = this.add.graphics();

        g.fillStyle(0x171A2B);
        g.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

        g.fillStyle(0x596080);

        const stars = [
            [80, 90], [180, 220], [300, 70],
            [450, 180], [700, 90], [850, 230],
            [940, 120], [120, 500], [800, 550]
        ];

        stars.forEach(([x, y]) => {
            g.fillRect(x, y, 3, 3);
        });
        
        g.setDepth(0);
    }

    private createCrystal() {
        const glow = this.add.rectangle(
            CONFIG.WIDTH / 2,
            330,
            100,
            100,
            0xA58BFA,
            0.08
        );

        glow.setDepth(0);

        this.tweens.add({
            targets: glow,
            alpha: 0.2,
            duration: 1000,
            yoyo: true,
            repeat: -1
        });

        const crystal = this.add.image(
            CONFIG.WIDTH / 2,
            330,
            'crystal'
        ).setScale(3).setDepth(1);

        this.tweens.add({
            targets: crystal,
            y: 320,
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
                fontSize: '48px',
                color: '#55C9E8',
                fontStyle: 'bold',
                stroke: '#171A2B',
                strokeThickness: 8
            }
        ).setOrigin(0.5).setDepth(2);

        this.add.text(
            CONFIG.WIDTH / 2,
            155,
            'PIXEL ART TOWER DEFENSE',
            {
                fontFamily: 'monospace',
                fontSize: '16px',
                color: '#A8A9C7'
            }
        ).setOrigin(0.5).setDepth(2);
    }

    private createStartButton() {
        const x = CONFIG.WIDTH / 2;
        const y = 610;

        this.add.rectangle(
            x, y + 6, 320, 64, 0x263653
        );

        const button = this.add.rectangle(
            x, y, 320, 64, 0x55C9E8
        );

        const label = this.add.text(
            x, y, 'НАЧАТЬ ИГРУ',
            {
                fontFamily: 'monospace',
                fontSize: '22px',
                color: '#171A2B',
                fontStyle: 'bold'
            }
        ).setOrigin(0.5);

        const hitArea = this.add.rectangle(
            x, y, 320, 64, 0xffffff, 0
        ).setInteractive({ useHandCursor: true });

        hitArea.on('pointerover', () => {
            button.setFillStyle(0xF6C85F);
        });

        hitArea.on('pointerout', () => {
            button.setFillStyle(0x55C9E8);
        });

        hitArea.on('pointerdown', () => {
            this.scene.stop('MenuScene');
            this.scene.start('GameScene');
            this.scene.launch('UIScene');
        });
    }
}
