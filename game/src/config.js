// Harbor Lights Cup — pitch, teams and tuning in one place.
// A 3v3 street-soccer match under the harbour floodlights: first to the
// final whistle wins. One match lasts MATCH_SECONDS of game clock.
export const CANVAS = { width: 1280, height: 720 };
export const HUD = { height: 64 };
export const PITCH = {
  x: 90, y: 104, width: 1100, height: 536,
  goalDepth: 26, goalMouth: 150,
};
export const MATCH_SECONDS = 180;
export const BALL = { radius: 8, friction: 1.15, maxSpeed: 980 };
export const PLAYER = {
  radius: 15, accel: 1500, maxSpeed: 265, sprintSpeed: 345,
  staminaMax: 100, staminaDrain: 34, staminaRegen: 22,
  kickPower: 820, passPower: 520, tackleRange: 40, tackleCooldown: 1.5,
};
export const TEAMS = {
  home: {
    name: 'HARBOR BLUES', short: 'HAR', colour: '#2f7fe0', trim: '#bfe0ff',
    keeperColour: '#f2c200',
  },
  away: {
    name: 'DOCKSIDE REDS', short: 'DOC', colour: '#e04040', trim: '#ffd2d2',
    keeperColour: '#37c978',
  },
};
// Kick-off spots, home attacking right, away attacking left.
export const FORMATION = {
  home: [
    { role: 'keeper', x: 0.06, y: 0.5 },
    { role: 'field', x: 0.3, y: 0.3 },
    { role: 'field', x: 0.3, y: 0.7 },
  ],
  away: [
    { role: 'keeper', x: 0.94, y: 0.5 },
    { role: 'field', x: 0.7, y: 0.3 },
    { role: 'field', x: 0.7, y: 0.7 },
  ],
};
export const CROWD_COLOURS = [
  '#f6d365', '#fda085', '#a8e063', '#84fab0', '#a1c4fd', '#fbc2eb',
  '#ff9a9e', '#fad0c4', '#e0c3fc', '#fff1a8',
];
