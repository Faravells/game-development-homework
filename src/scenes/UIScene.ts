import Phaser from 'phaser';
import { CONFIG, WAVES } from '../config';
import { GameScene } from './GameScene';

export class UIScene extends Phaser.Scene {
    private goldText!: Phaser.GameObjects.Text;
    private hpText!: Phaser.GameObjects.Text;
    private waveText!: Phaser.GameObjects.Text;
    private lastGold: number = CONFIG.START_GOLD;
    private pauseOverlay?: Phaser.GameObjects.Container;
    private tutorialOverlay?: Phaser.GameObjects.Container;
    private tutorialTimer?: Phaser.Time.TimerEvent;

    constructor() {
        super('UIScene');
    }

    create() {
        const style: Phaser.Types.GameObjects.Text.TextStyle = {
            fontSize: '22px',
            color: CONFIG.COLORS.TEXT,
            fontStyle: 'bold',
            backgroundColor: '#00000088',
            padding: { x: 12, y: 6 }
        };

        this.goldText = this.add.text(16, 16, `💰 ${CONFIG.START_GOLD}`, style);
        this.hpText = this.add.text(16, 56, `❤️ ${CONFIG.START_HP}`, style);
        this.waveText = this.add.text(CONFIG.WIDTH - 16, 16,
            `ВОЛНА 1 / ${WAVES.length}`,
            {...style, color: '#ffd166'}
        ).setOrigin(1, 0);

        const gameScene = this.scene.get('GameScene');
        gameScene.events.on('update-ui', this.updateUI, this);
        gameScene.events.on('game-over', this.showGameOver, this);
        gameScene.events.on('victory', this.showVictory, this);
        gameScene.events.on('paused', this.showPause, this);
        gameScene.events.on('resumed', this.hidePause, this);
        gameScene.events.on('tutorial-tower-built', this.showTowerTip, this);
        gameScene.events.on('tutorial-first-kill', this.showKillTip, this);
        gameScene.events.on('tutorial-leak', this.showLeakTip, this);
        gameScene.events.on('wave-start', this.showWaveTip, this);

        this.time.delayedCall(250, () => this.showTutorialTip(
            'Цель игры',
            'Защитите кристалл! У вас 5 жизней. Кликните по синему слоту, чтобы открыть меню строительства башен.'
        ));
    }
    
    shutdown() {
        const gameScene = this.scene.get('GameScene');
        if (gameScene?.events) {
            gameScene.events.off('update-ui', this.updateUI, this);
            gameScene.events.off('game-over', this.showGameOver, this);
            gameScene.events.off('victory', this.showVictory, this);
            gameScene.events.off('paused', this.showPause, this);
            gameScene.events.off('resumed', this.hidePause, this);
            gameScene.events.off('tutorial-tower-built', this.showTowerTip, this);
            gameScene.events.off('tutorial-first-kill', this.showKillTip, this);
            gameScene.events.off('tutorial-leak', this.showLeakTip, this);
            gameScene.events.off('wave-start', this.showWaveTip, this);
        }
        this.tutorialTimer?.remove(false);
        this.tutorialOverlay?.destroy(true);
    }

    private updateUI(gold: number, hp: number, wave: number) {
        if (!this.goldText?.scene) return;
        if (!this.hpText?.scene) return;
        if (!this.waveText?.scene) return;

        if (gold !== this.lastGold) {
            const diff = gold - this.lastGold;
            const flashColor = diff > 0 ? '#06d6a0' : '#ef476f';

            this.goldText.setColor(flashColor);
            this.tweens.add({
                targets: this.goldText,
                scale: 1.2,
                duration: 120,
                yoyo: true,
                ease: 'Quad.easeOut',
                onComplete: () => {
                    this.goldText.setColor(CONFIG.COLORS.TEXT);
                    this.goldText.setScale(1);
                }
            });
        }
        this.lastGold = gold;

        this.goldText.setText(`💰 ${gold}`);
        this.hpText.setText(`❤️ ${hp}`);
        this.waveText.setText(`ВОЛНА ${wave} / ${WAVES.length}`);
    }

    // --- Контекстные подсказки по ходу игры ---

    private showTowerTip() {
        this.showTutorialTip(
            'Башня построена',
            'Башня автоматически ищет врагов в радиусе действия и атакует их. Разные башни обладают уникальными способностями.'
        );
    }

    private showKillTip() {
        this.showTutorialTip(
            'Награда за врага',
            `За каждого уничтоженного врага вы получаете ${CONFIG.GOLD_PER_KILL} золота. Используйте его для новых башен.`
        );
    }

    private showLeakTip() {
        this.showTutorialTip(
            'Враг достиг кристалла',
            'Каждый пропущенный враг отнимает 1 жизнь. Не оставляйте дорожку без защиты!'
        );
    }

    private showWaveTip(wave: number) {
        if (wave === 2 || wave === 25) {
            this.showTutorialTip(
                `Началась волна ${wave}!`,
                wave === 25
                    ? 'Последняя волна! Уничтожьте всех врагов, чтобы вызвать финального босса.'
                    : 'Враги становятся сильнее. Подумайте об улучшении своих башен и подготовьтесь к следующей атаке.'
            );
        }
    }

    private showTutorialTip(title: string, message: string) {
        this.tutorialTimer?.remove(false);
        this.tutorialOverlay?.destroy(true);

        const cx = CONFIG.WIDTH / 2;
        const y = CONFIG.HEIGHT - 42;
        const panel = this.add.rectangle(cx, y, 850, 76, 0x101020, 0.94)
            .setStrokeStyle(2, 0x4ea8de, 1);
        const heading = this.add.text(cx, y - 21, title, {
            fontSize: '23px',
            color: '#ffd166',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        const body = this.add.text(cx, y + 13, message, {
            fontSize: '17px',
            color: '#ffffff',
            align: 'center',
            wordWrap: { width: 790 }
        }).setOrigin(0.5);

        this.tutorialOverlay = this.add.container(0, 0, [panel, heading, body]);
        this.tutorialOverlay.setDepth(150);
        this.tutorialTimer = this.time.delayedCall(6500, () => {
            this.tutorialOverlay?.destroy(true);
            this.tutorialOverlay = undefined;
        });
    }

    // --- Пауза ---

    private showPause() {
        if (this.pauseOverlay) return;

        const cx = CONFIG.WIDTH / 2;
        const cy = CONFIG.HEIGHT / 2;

        const dim = this.add.rectangle(cx, cy, CONFIG.WIDTH, CONFIG.HEIGHT, 0x000000, 0.6);

        const title = this.add.text(cx, cy - 30, '⏸ ПАУЗА', {
            fontSize: '64px',
            color: '#ffd166',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 6
        }).setOrigin(0.5);

        const hint = this.add.text(cx, cy + 50, 'Нажмите ESC для продолжения', {
            fontSize: '24px',
            color: '#ffffff',
            fontStyle: 'italic'
        }).setOrigin(0.5);

        this.pauseOverlay = this.add.container(0, 0, [dim, title, hint]);
        this.pauseOverlay.setDepth(300);
    }

    private hidePause() {
        if (!this.pauseOverlay) return;
        this.pauseOverlay.destroy(true);
        this.pauseOverlay = undefined;
    }

    // --- Конец игры ---

    private showGameOver() {
        this.createOverlay(
            'ИГРА ОКОНЧЕНА',
            '#ef476f',
            `Кристалл уничтожен! Попробуйте ещё раз.`
        );
    }

    private showVictory(hpLeft: number) {
        this.createOverlay(
            'ПОБЕДА!',
            '#06d6a0',
            `Финальный босс уничтожен! Осталось здоровья кристалла: ${hpLeft}`
        );
    }

    private createOverlay(title: string, titleColor: string, subtitle: string) {
        this.add.rectangle(
            CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2,
            CONFIG.WIDTH, CONFIG.HEIGHT,
            0x000000, 0.7
        ).setDepth(200).setInteractive();

        this.add.text(
            CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 60,
            title,
            { fontSize: '56px', color: titleColor, fontStyle: 'bold' }
        ).setOrigin(0.5).setDepth(201);

        this.add.text(
            CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 20,
            subtitle,
            { fontSize: '24px', color: '#ffffff' }
        ).setOrigin(0.5).setDepth(201);

        const button = this.add.text(
            CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 100,
            'Начать заново',
            {
                fontSize: '28px',
                color: '#06d6a0',
                fontStyle: 'bold',
                backgroundColor: '#000000',
                padding: { x: 20, y: 10 }
            }
        ).setOrigin(0.5).setDepth(201).setInteractive({ useHandCursor: true });

        button.on('pointerdown', () => {
            const gameScene = this.scene.get('GameScene') as GameScene;
            const nextRunId = gameScene.trackRestart();
            this.scene.stop('UIScene');
            gameScene.scene.restart({ runId: nextRunId });
        });
    }
}