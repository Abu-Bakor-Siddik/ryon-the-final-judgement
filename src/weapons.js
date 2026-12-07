/**
 * Pure weapon definitions and draw/holster/reload state machine for RYON.
 * Supports Katana, 9mm Handgun, and Assault Rifle with visible attachment/draw
 * transitions and limited ammunition.
 */

export const WEAPON_ORDER = ['katana', 'handgun', 'rifle'];

export const WEAPONS = {
  katana: {
    id: 'katana',
    label: 'KATANA',
    kind: 'melee',
    damage: 34,
    cooldown: 0.24,
    range: 88,
    hitStop: 0.055,
    knockback: 260,
  },
  handgun: {
    id: 'handgun',
    label: '9MM',
    kind: 'gun',
    damage: 24,
    cooldown: 0.22,
    magSize: 12,
    reloadTime: 0.85,
    bulletSpeed: 1320,
    spread: 0.018,
    hitStop: 0.025,
    knockback: 150,
    auto: false,
  },
  rifle: {
    id: 'rifle',
    label: 'RIFLE',
    kind: 'gun',
    damage: 18,
    cooldown: 0.1,
    magSize: 28,
    reloadTime: 1.2,
    bulletSpeed: 1520,
    spread: 0.055,
    hitStop: 0.015,
    knockback: 110,
    auto: true,
  },
};

export function createWeaponState() {
  return {
    equipped: 'katana',
    previous: 'katana',
    drawTimer: 0,
    drawDuration: 0.16,
    attackCooldown: 0,
    attackAnimTimer: 0,
    comboIndex: 0,
    comboResetTimer: 0,
    reloadTimer: 0,
    reloadingWeapon: null,
    ammo: {
      handgun: { mag: 12, reserve: 36 },
      rifle: { mag: 28, reserve: 56 },
    },
  };
}

export function switchWeapon(weaponState, nextId) {
  if (!WEAPONS[nextId]) return false;
  if (weaponState.equipped === nextId) return false;
  weaponState.previous = weaponState.equipped;
  weaponState.equipped = nextId;
  weaponState.drawTimer = weaponState.drawDuration;
  weaponState.reloadTimer = 0;
  weaponState.reloadingWeapon = null;
  return true;
}

export function cycleWeapon(weaponState) {
  const idx = WEAPON_ORDER.indexOf(weaponState.equipped);
  const nextId = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
  switchWeapon(weaponState, nextId);
  return nextId;
}

export function startReload(weaponState) {
  const id = weaponState.equipped;
  const spec = WEAPONS[id];
  if (!spec || spec.kind !== 'gun') return false;
  if (weaponState.reloadTimer > 0) return false;
  const slot = weaponState.ammo[id];
  if (!slot || slot.mag >= spec.magSize || slot.reserve <= 0) return false;
  weaponState.reloadTimer = spec.reloadTime;
  weaponState.reloadingWeapon = id;
  return true;
}

export function finishReload(weaponState) {
  const id = weaponState.reloadingWeapon;
  if (!id || !WEAPONS[id]) return;
  const spec = WEAPONS[id];
  const slot = weaponState.ammo[id];
  const needed = spec.magSize - slot.mag;
  const take = Math.min(needed, slot.reserve);
  slot.mag += take;
  slot.reserve -= take;
  weaponState.reloadTimer = 0;
  weaponState.reloadingWeapon = null;
}

export function addAmmo(weaponState, handgunAmount = 12, rifleAmount = 24) {
  weaponState.ammo.handgun.reserve = Math.min(120, weaponState.ammo.handgun.reserve + handgunAmount);
  weaponState.ammo.rifle.reserve = Math.min(180, weaponState.ammo.rifle.reserve + rifleAmount);
}
