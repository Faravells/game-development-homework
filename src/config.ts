export const CONFIG = {
    // Размеры
    WIDTH: 1024,
    HEIGHT: 768,
    TILE_SIZE: 64,

    // Экономика
    START_GOLD: 150,
    START_HP: 10,
    GOLD_PER_KILL: 15,
    TOWER_COST: 50,
    MAX_TOWER_LEVEL: 7,

    // Базовый враг
    ENEMY_HP: 100,
    ENEMY_SPEED: 60, // пикселей в секунду
    ENEMY_SPAWN_DELAY: 1200, // мс

    // Интервал между волнами
    WAVE_DELAY: 0,

    // Финальный босс
    BOSS_HP: 20000,
    BOSS_SPEED: 42,
    BOSS_SCALE: 2.2,
    BOSS_REWARD: 1000,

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

export type EnemyKind = 'normal' | 'fast' | 'armored' | 'tank' | 'elite';

export interface WaveDefinition {
    normal: number;
    fast: number;
    armored: number;
    tank: number;
    elite: number;
}

export const WAVES: WaveDefinition[] = [
    { normal: 10, fast: 0, armored: 0, tank: 0, elite: 0 },
    { normal: 7, fast: 5, armored: 0, tank: 0, elite: 0 },
    { normal: 5, fast: 5, armored: 3, tank: 0, elite: 0 },
    { normal: 5, fast: 4, armored: 5, tank: 0, elite: 0 },
    { normal: 4, fast: 5, armored: 3, tank: 2, elite: 0 },
    { normal: 3, fast: 5, armored: 5, tank: 2, elite: 0 },
    { normal: 2, fast: 5, armored: 4, tank: 4, elite: 0 },
    { normal: 3, fast: 5, armored: 5, tank: 4, elite: 2 },
    { normal: 0, fast: 5, armored: 6, tank: 5, elite: 3 },
    { normal: 0, fast: 5, armored: 5, tank: 5, elite: 6 },
    { normal: 5, fast: 6, armored: 6, tank: 4, elite: 3 },
    { normal: 4, fast: 7, armored: 6, tank: 5, elite: 4 },
    { normal: 3, fast: 8, armored: 7, tank: 5, elite: 5 },
    { normal: 2, fast: 8, armored: 8, tank: 6, elite: 5 },
    { normal: 2, fast: 9, armored: 8, tank: 7, elite: 6 },
    { normal: 0, fast: 10, armored: 8, tank: 8, elite: 7 },
    { normal: 0, fast: 10, armored: 10, tank: 8, elite: 8 },
    { normal: 0, fast: 12, armored: 10, tank: 9, elite: 8 },
    { normal: 0, fast: 12, armored: 11, tank: 10, elite: 9 },
    { normal: 0, fast: 13, armored: 12, tank: 10, elite: 10 },
    { normal: 0, fast: 14, armored: 12, tank: 11, elite: 11 },
    { normal: 0, fast: 14, armored: 14, tank: 12, elite: 12 },
    { normal: 0, fast: 15, armored: 15, tank: 13, elite: 13 },
    { normal: 0, fast: 16, armored: 16, tank: 14, elite: 14 },
    { normal: 0, fast: 18, armored: 18, tank: 16, elite: 16 }
];

export const ENEMY_STATS: Record<EnemyKind, {
    hp: number;
    speed: number;
    tint: number;
}> = {
    normal: {
        hp: 100,
        speed: 60,
        tint: 0xef476f
    },
    fast: {
        hp: 65,
        speed: 115,
        tint: 0xffd166
    },
    armored: {
        hp: 260,
        speed: 42,
        tint: 0x78909c
    },
    tank: {
        hp: 550,
        speed: 30,
        tint: 0x9c6644
    },
    elite: {
        hp: 400,
        speed: 90,
        tint: 0xb388ff
    }
};