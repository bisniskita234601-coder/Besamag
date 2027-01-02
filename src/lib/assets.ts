export const BRAND_LOGOS = {
  umsida: './assets/aistudio/logo_umsida__1__240f9ede.png',
  mtsn: './assets/aistudio/1000911346-removebg_e5bba1ee.png',
};

export const DEVELOPER_NAME = 'MOCH. RAFLI ILHAMI AZZURIL';

export const GENERATED_ASSETS = {
  heroCampus: './src/assets/images/hero_campus_arena_1798276353032.jpg',
  levelHardware: './src/assets/images/level_hardware_lab_1798276356765.jpg',
  levelNetwork: './src/assets/images/level_network_skybridge_1798276356725.jpg',
  avatars: [
    {
      id: 'cyber',
      label: 'Penjelajah Siber',
      url: './src/assets/images/avatar_student_cyber_1798276353753.jpg',
    },
    {
      id: 'coder',
      label: 'Koder Muda',
      url: './src/assets/images/avatar_student_coder_1798276353855.jpg',
    },
    {
      id: 'robot',
      label: 'Bot Mentor',
      url: './src/assets/images/avatar_robot_mentor_1798276354343.jpg',
    },
  ],
};

export function resolveAvatarUrl(avatarId: string, customAvatarUrl?: string | null): string {
  if (
    customAvatarUrl &&
    (customAvatarUrl.startsWith('https://') ||
      customAvatarUrl.startsWith('data:image/png;base64,') ||
      customAvatarUrl.startsWith('data:image/jpeg;base64,') ||
      customAvatarUrl.startsWith('data:image/webp;base64,'))
  ) {
    return customAvatarUrl;
  }
  const found = GENERATED_ASSETS.avatars.find((a) => a.id === avatarId);
  return found?.url ?? GENERATED_ASSETS.avatars[0].url;
}

export function getLevelCardImage(levelId: number): string | null {
  if (levelId === 1) return GENERATED_ASSETS.heroCampus;
  if (levelId === 2) return GENERATED_ASSETS.levelHardware;
  if (levelId === 3) return GENERATED_ASSETS.levelNetwork;
  return null; // Levels 4 & 5 use clean custom SVG/gradient visual cards per asset cap
}
