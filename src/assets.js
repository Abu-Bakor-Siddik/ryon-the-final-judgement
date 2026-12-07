/**
 * Asset preloader & cache for RYON.
 * Resolves image URLs via lib.getAsset() with crossOrigin = 'anonymous' so
 * canvas rendering and lib.share() stay taint-free.
 */

const IMAGE_IDS = [
  'bg_tokyo_sky',
  'bg_tokyo_mid',
  'ryon_idle',
  'ryon_run',
  'ryon_run_2',
  'ryon_air',
  'ryon_slide',
  'tile_rooftop',
  'yakuza_sword',
  'yakuza_gun',
  'yakuza_heavy',
  'pickup_ammo',
  'grapple_anchor',
  'yakuza_boss',
  'checkpoint_shrine',
  'bg_bolivia_jungle',
  'tile_jungle',
  'enemy_soldier',
  'boss_commander',
  'ryon_commando',
  'ally_commando',
  'ryon_tokyo_katana',
  'ryon_tokyo_gun',
  'ryon_tokyo_rifle',
  'bg_dhaka_streets',
  'tile_dhaka',
  'boss_badsha',
  'yakuza_patrol',
  'soldier_patrol',
  'bg_dhaka_sky',
  'yakuza_patrol_2',
  'soldier_patrol_2',
  'bg_coxs_bazar',
  'tile_resort',
  'enemy_cid',
  'boss_charles',
  'bg_newyork',
  'tile_newyork',
  'dhaka_gangster',
  'bolivia_heavy',
  'cid_heavy',
  'boss_charles_final',
  'prop_car',
  'prop_crate',
  'prop_tree',
  'prop_heli',
  'char_mahi',
  'bg_ryon_home',
];

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Starts loading all game images immediately and returns the shared cache object.
 * Each entry in `cache.images` becomes an HTMLImageElement once loaded.
 */
export function createAssetCache() {
  const cache = {
    images: {},
    ready: false,
  };

  if (typeof lib === 'undefined' || typeof lib.getAsset !== 'function') {
    cache.ready = true;
    return cache;
  }

  const tasks = IMAGE_IDS.map(async (id) => {
    const asset = lib.getAsset(id);
    if (!asset || !asset.url) return;
    const img = await loadImage(asset.url);
    if (img) {
      cache.images[id] = img;
    }
  });

  Promise.all(tasks).then(() => {
    cache.ready = true;
  });

  return cache;
}
