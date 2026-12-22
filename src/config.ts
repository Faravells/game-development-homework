export const CONFIG = {
    // Размеры
    WIDTH: 1024,
    HEIGHT: 768,
    TILE_SIZE: 64,

    // Экономика
    START_GOLD: 150,
    START_HP: 5,
    GOLD_PER_KILL: 15,
    TOWER_COST: 50,

    // Враг
    ENEMY_HP: 100,
    ENEMY_SPEED: 60, // пикселей в секунду
    ENEMY_SPAWN_DELAY: 1500, // мс

    // Игровой режим
    TOTAL_ENEMIES: 50,

    // Фаза 2
    PHASE2_KILL_THRESHOLD: 25,
    ENEMY_HP_PHASE2: 150,
    ENEMY_SPEED_PHASE2: 70,
    ENEMY_TINT_PHASE2: 0xffaa00, // оранжевый

    // Цвета (hex)
    COLORS: {
        BG: 0x2d2d44,
        PATH: 0x4a4a6a,
        PATH_BORDER: 0x303653,
        TOWER: 0x4ea8de,
        TOWER_RANGE: 0x4ea8de,
        ENEMY: 0xef476f,
        BULLET: 0xffd166,
        CRYSTAL: 0x06d6a0,
        SLOT: 0x3a3a5a,
        TEXT: '#ffffff'
    }
};

export type TowerType = 'basic' | 'ice' | 'fire' | 'electric';

export interface TowerStats {
    name: string;
    cost: number;
    range: number;
    damage: number;
    fireRate: number;
    color: number;
    slowDuration?: number;
    slowMultiplier?: number;
    splashRadius?: number;
    chainCount?: number;
}

export const TOWER_TYPES: Record<TowerType, TowerStats> = {
    basic: {
        name: 'Стрелковая',
        cost: 50,
        range: 180,
        damage: 25,
        fireRate: 800,
        color: 0x55C9E8
    },
    ice: {
        name: 'Ледяная',
        cost: 80,
        range: 220,
        damage: 15,
        fireRate: 1100,
        color: 0x80E8FF,
        slowDuration: 1800,
        slowMultiplier: 0.5
    },
    fire: {
        name: 'Огненная',
        cost: 120,
        range: 160,
        damage: 45,
        fireRate: 1400,
        color: 0xFF7043,
        splashRadius: 65
    },
    electric: {
        name: 'Электрическая',
        cost: 150,
        range: 200,
        damage: 30,
        fireRate: 1200,
        color: 0xD6B4FF,
        chainCount: 3
    }
};