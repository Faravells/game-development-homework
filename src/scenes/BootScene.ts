import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    create() {
        this.createEnemyTexture();
        this.createEnemyVariantTextures();
        this.createTowerTexture();
        this.createIceTowerTexture();
        this.createFireTowerTexture();
        this.createElectricTowerTexture();
        this.createBulletTexture();
        this.createSpecialBulletTextures();
        this.createCrystalTexture();

        this.scene.start('MenuScene');
    }

    // Враг: пиксельный монстр 32x32
    private createEnemyTexture() {
        const g = this.add.graphics();

        // Основное тело
        g.fillStyle(0xE85D75);
        g.fillRect(8, 8, 16, 16);
        g.fillRect(4, 12, 24, 12);

        // Верхняя часть
        g.fillRect(8, 4, 16, 8);

        // Тени
        g.fillStyle(0xA83250);
        g.fillRect(8, 24, 16, 4);
        g.fillRect(4, 20, 4, 4);

        // Глаза
        g.fillStyle(0xFFFFFF);
        g.fillRect(9, 12, 4, 4);
        g.fillRect(19, 12, 4, 4);

        g.fillStyle(0x171A2B);
        g.fillRect(10, 13, 2, 2);
        g.fillRect(20, 13, 2, 2);

        // Ножки
        g.fillStyle(0xA83250);
        g.fillRect(8, 28, 4, 4);
        g.fillRect(20, 28, 4, 4);

        g.generateTexture('enemy', 32, 32);
        g.destroy();
    }

    private createEnemyVariantTextures() {
        const variants = [
            {
                key: 'enemy_normal',
                body: 0xE85D75,
                shadow: 0xA83250
            },
            {
                key: 'enemy_fast',
                body: 0xffff66,
                shadow: 0xb38b20
            },
            {
                key: 'enemy_armored',
                body: 0x90a4ae,
                shadow: 0x455a64
            },
            {
                key: 'enemy_tank',
                body: 0x9c6644,
                shadow: 0x593722
            },
            {
                key: 'enemy_elite',
                body: 0xb388ff,
                shadow: 0x633bb5
            },
            {
                key: 'enemy_boss',
                body: 0x9b30ff,
                shadow: 0x401080
            }
        ];

        variants.forEach(variant => {
            const g = this.add.graphics();

            g.fillStyle(variant.shadow);
            g.fillRect(4, 10, 24, 20);
            g.fillRect(8, 26, 16, 4);

            g.fillStyle(variant.body);
            g.fillRect(8, 4, 16, 20);
            g.fillRect(4, 10, 24, 14);

            // Глаза
            g.fillStyle(0xffffff);
            g.fillRect(8, 12, 5, 5);
            g.fillRect(19, 12, 5, 5);

            g.fillStyle(0x171A2B);
            g.fillRect(10, 13, 2, 3);
            g.fillRect(20, 13, 2, 3);

            // Ножки
            g.fillStyle(variant.shadow);
            g.fillRect(7, 27, 5, 5);
            g.fillRect(20, 27, 5, 5);

            g.generateTexture(variant.key, 32, 32);
            g.destroy();
        });
    }

    // Башня: голубая защитная башня 32x32
    private createTowerTexture() {
        const g = this.add.graphics();

        // Основание
        g.fillStyle(0x263653);
        g.fillRect(4, 20, 24, 8);
        g.fillRect(8, 16, 16, 12);

        // Корпус
        g.fillStyle(0x55C9E8);
        g.fillRect(8, 8, 16, 16);

        // Боковые выступы
        g.fillRect(4, 12, 4, 8);
        g.fillRect(24, 12, 4, 8);

        // Верхняя площадка
        g.fillStyle(0x9BE8F5);
        g.fillRect(8, 4, 16, 8);

        // Энергетическое ядро
        g.fillStyle(0xA58BFA);
        g.fillRect(12, 12, 8, 8);

        // Блик
        g.fillStyle(0xFFFFFF);
        g.fillRect(12, 12, 3, 3);

        g.generateTexture('tower', 32, 32);
        g.destroy();
    }

    // Пиксельный энергетический снаряд 8x8
    private createBulletTexture() {
        const g = this.add.graphics();

        g.fillStyle(0xF6C85F);
        g.fillRect(2, 0, 4, 8);
        g.fillRect(0, 2, 8, 4);

        g.fillStyle(0xFFFFFF);
        g.fillRect(3, 2, 2, 3);

        g.generateTexture('bullet', 8, 8);
        g.destroy();
    }

    // Кристалл 48x48
    private createCrystalTexture() {
        const g = this.add.graphics();

        // Тёмная тень
        g.fillStyle(0x493A78);
        g.fillRect(16, 4, 20, 40);
        g.fillRect(8, 12, 32, 24);

        // Основная форма
        g.fillStyle(0xA58BFA);
        g.fillRect(16, 0, 16, 48);
        g.fillRect(8, 8, 32, 32);
        g.fillRect(4, 16, 40, 16);

        // Светлая грань
        g.fillStyle(0xD6C8FF);
        g.fillRect(16, 8, 8, 24);
        g.fillRect(12, 16, 4, 12);

        // Тёмная грань
        g.fillStyle(0x7055C9);
        g.fillRect(28, 16, 8, 20);
        g.fillRect(24, 32, 8, 8);

        // Центральное свечение
        g.fillStyle(0xFFFFFF);
        g.fillRect(20, 16, 4, 8);

        g.generateTexture('crystal', 48, 48);
        g.destroy();
    }

    private createIceTowerTexture() {
        const g = this.add.graphics();

        g.fillStyle(0x285477);
        g.fillRect(4, 20, 24, 8);

        g.fillStyle(0x80E8FF);
        g.fillRect(8, 8, 16, 16);
        g.fillRect(4, 12, 4, 8);
        g.fillRect(24, 12, 4, 8);

        g.fillStyle(0xD9FAFF);
        g.fillRect(8, 4, 16, 8);
        g.fillRect(12, 12, 8, 8);

        g.fillStyle(0xFFFFFF);
        g.fillRect(14, 8, 4, 4);

        g.generateTexture('tower_ice', 32, 32);
        g.destroy();
    }

    private createFireTowerTexture() {
        const g = this.add.graphics();

        g.fillStyle(0x71352D);
        g.fillRect(4, 20, 24, 8);

        g.fillStyle(0xC74732);
        g.fillRect(8, 8, 16, 16);
        g.fillRect(4, 12, 4, 8);
        g.fillRect(24, 12, 4, 8);

        g.fillStyle(0xFF7043);
        g.fillRect(8, 4, 16, 8);

        g.fillStyle(0xFFD166);
        g.fillRect(12, 12, 8, 8);

        g.fillStyle(0xFFFFFF);
        g.fillRect(14, 12, 4, 4);

        g.generateTexture('tower_fire', 32, 32);
        g.destroy();
    }

    private createElectricTowerTexture() {
        const g = this.add.graphics();

        g.fillStyle(0x352C63);
        g.fillRect(4, 20, 24, 8);

        g.fillStyle(0x7656C9);
        g.fillRect(8, 8, 16, 16);
        g.fillRect(4, 12, 4, 8);
        g.fillRect(24, 12, 4, 8);

        g.fillStyle(0xD6B4FF);
        g.fillRect(8, 4, 16, 8);

        g.fillStyle(0xFFF176);
        g.fillRect(12, 12, 8, 8);

        g.fillStyle(0xFFFFFF);
        g.fillRect(14, 8, 4, 4);

        g.generateTexture('tower_electric', 32, 32);
        g.destroy();
    }

    private createSpecialBulletTextures() {
        const types = [
            { key: 'bullet_ice', color: 0x80E8FF },
            { key: 'bullet_fire', color: 0xFF7043 },
            { key: 'bullet_electric', color: 0xD6B4FF }
        ];

        types.forEach(type => {
            const g = this.add.graphics();

            g.fillStyle(type.color);
            g.fillRect(2, 0, 4, 8);
            g.fillRect(0, 2, 8, 4);

            g.fillStyle(0xFFFFFF);
            g.fillRect(3, 2, 2, 3);

            g.generateTexture(type.key, 8, 8);
            g.destroy();
        });
    }
}
