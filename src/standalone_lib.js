/**
 * Standalone browser fallback for RYON when hosted outside Astrocade
 * (e.g. itch.io, GitHub Pages, Netlify, or local static server).
 * Includes built-in asset URLs so you do NOT even need to copy asset_map.json.
 */

const SAVE_KEY = 'ryon_save_v1';
const BOARD_KEY = 'ryon_leaderboard_v1';

const BUILTIN_ASSETS = {
  bg_tokyo_sky: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/88f915a3527047ddb120c7da42ffa617.webp' },
  bg_tokyo_mid: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/db8ac852b33845ecb3a1d9487b106bab.webp' },
  ryon_idle: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/646935c187364067a738a45cebbb3f5f.webp' },
  ryon_run: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/36e081ccc5894eefa53377a67f6115c8.webp' },
  ryon_run_2: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/58a44d6c01ef40b6920d0dc9b2fb5dc9.webp' },
  ryon_air: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/c3af0931ed9f488d916820af5bc5c099.webp' },
  ryon_slide: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/7c1028eb6a0c47e78ab502536abc96b6.webp' },
  tile_rooftop: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/588407f5a8994f10880dc8291ed07cee.webp' },
  yakuza_sword: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/797338d0a8d84f4794c7d97a10d8f1c6.webp' },
  yakuza_gun: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/74841e62d80a47a7b62dfeab1e402e09.webp' },
  yakuza_heavy: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/4e22bc06d7e34efeac0ee5cbe92fb2ec.webp' },
  pickup_ammo: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/6484d5f680da4754b9175882c6af060d.webp' },
  grapple_anchor: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/59df7c24ea8c4f83afee4cc3cc134105.webp' },
  yakuza_boss: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/90c03cf905a8401d8b0d6cf1dab2f4ba.webp' },
  checkpoint_shrine: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/5581e4e047124a5f8adbe8a5d47db39a.webp' },
  bg_bolivia_jungle: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/e025e5ec0cf94ef1a2d8a37902b11aba.webp' },
  tile_jungle: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/06ac8c32966e44958c4e8ba2f476d1c9.webp' },
  enemy_soldier: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/a7151affb1124217960d839e1e587c8a.webp' },
  boss_commander: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/7e5afafc6d4342e387203764f1786338.webp' },
  ryon_commando: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/1ab8deb0dc034464860c210428fa0381.webp' },
  ally_commando: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/6f23169dd0a84bda851e8f07f8cace96.webp' },
  ryon_tokyo_katana: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/af57248d71644926990170cea9d37684.webp' },
  ryon_tokyo_gun: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/0aa4523d5d284fa38aaa69b9a38ed8c5.webp' },
  ryon_tokyo_rifle: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/b33e913296f94c6bb1f80ad266c8e852.webp' },
  bg_dhaka_streets: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/f756900bf5f6494d99e60c521a440b22.webp' },
  tile_dhaka: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/a5813c1165ce427db0a3f27f4d96a948.webp' },
  boss_badsha: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/dd5b81b7f6ba4b7f9d8a31002e0a6bf8.webp' },
  yakuza_patrol: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/fe9c8a88613e4bbc9f49e7a53defabfa.webp' },
  soldier_patrol: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/c595f0193d014fd5a45d138936e5cef0.webp' },
  bg_dhaka_sky: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/3da5df4df4a44b5f99e94bcc6b98045c.webp' },
  yakuza_patrol_2: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/5b7125ee64564870aceb66964c1cc52a.webp' },
  soldier_patrol_2: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/4e8de1f3565d48fc93eea2033c8371a5.webp' },
  bg_coxs_bazar: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/bb00e4dea1734b94b44bc408f92e751a.webp' },
  tile_resort: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/f247406949654ed3905104202edd62a0.webp' },
  enemy_cid: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/59fa8e5cfdec49729599e4664a7adb93.webp' },
  boss_charles: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/f43439c8e44641edb40342ecadef294d.webp' },
  bg_newyork: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/79a897aace804eef87eaa374e7d521ff.webp' },
  tile_newyork: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/5cb7276eb7604942b4c0251e6cdfc41f.webp' },
  dhaka_gangster: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/fc3ed9560cd24470ad0bbd65681e44ef.webp' },
  bolivia_heavy: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/6bb03a619f7b4c35945f34b2ddce3e44.webp' },
  cid_heavy: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/6c1455977ed54f6fabe4e0eb98de5cbd.webp' },
  boss_charles_final: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/bca6f14a97e84277a81194deb03dc871.webp' },
  prop_car: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/008bd1de24894330bdcc54e483bfcfc2.webp' },
  prop_crate: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/5a23dc586f9d4795adf90ae04553253a.webp' },
  prop_tree: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/1f184b479ac747a39ecf28e49eaba20b.webp' },
  prop_heli: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/b0ee2fb3b83d4295a122ee5d9a1d7ba9.webp' },
  char_mahi: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/cc579d9a96244481a578713c7b3b5535.webp' },
  bg_ryon_home: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/9124a2dd866f47ba8449708b42e6ec35.webp' },
  ryon_white_suit: { type: 'image', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/images/ce5d72e3a0c34bdb9af45a764edbe9e8.webp' },
  bgm_tokyo: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/c547a69dd5984fcca156ec06b0ade104.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/c547a69dd5984fcca156ec06b0ade104.ogg' },
  sfx_jump: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/182b720cb1664041ad631b06cba1d022.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/182b720cb1664041ad631b06cba1d022.ogg' },
  sfx_dash: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/e785b4d0e7fa4ed3b71b69cb7be24748.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/e785b4d0e7fa4ed3b71b69cb7be24748.ogg' },
  sfx_land: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/bd5b707f394e4a6f907a21fca347fa70.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/bd5b707f394e4a6f907a21fca347fa70.ogg' },
  sfx_katana: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/f7f253af392847828a08bc4b5801f31c.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/f7f253af392847828a08bc4b5801f31c.ogg' },
  sfx_pistol: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/d71cf58b791947698cc3ca810dba8dff.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/d71cf58b791947698cc3ca810dba8dff.ogg' },
  sfx_rifle: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/8f961eab14814054a0dadecd9283dc99.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/8f961eab14814054a0dadecd9283dc99.ogg' },
  sfx_reload: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/deb38c152ff2497b9968b0fd1ca902b7.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/deb38c152ff2497b9968b0fd1ca902b7.ogg' },
  sfx_hit: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/2da4a04061124de28f9d76456be878a3.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/2da4a04061124de28f9d76456be878a3.ogg' },
  sfx_grapple: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/3418a7ce162c424199a775b582c4d1c0.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/3418a7ce162c424199a775b582c4d1c0.ogg' },
  sfx_takedown: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/03d3d721cdc34241b7f093e062095c8c.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/03d3d721cdc34241b7f093e062095c8c.ogg' },
  bgm_boss: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/30e4648e9884466aade4d4a0e81a716c.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/30e4648e9884466aade4d4a0e81a716c.ogg' },
  bgm_bolivia: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/5951011b456c4ffd91b4156763585b50.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/5951011b456c4ffd91b4156763585b50.ogg' },
  bgm_dhaka: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/a7d6eee779414a33947b55c0d3d8bdce.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/a7d6eee779414a33947b55c0d3d8bdce.ogg' },
  bgm_coxs: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/53c272f5faa745beb4eb49a92983b39b.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/53c272f5faa745beb4eb49a92983b39b.ogg' },
  bgm_newyork: { type: 'audio', url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/f9e7bd4007374d6a8a59cd0b20409137.mp3', opus_url: 'https://d2oir5eh8rty2e.cloudfront.net/assets/sounds/uploaded/f9e7bd4007374d6a8a59cd0b20409137.ogg' },
};

export async function ensureStandaloneRuntime() {
  if (typeof window === 'undefined') return;
  if (window.lib && typeof window.lib.getAsset === 'function') {
    return; // Running inside Astrocade host
  }

  let assetMap = { ...BUILTIN_ASSETS };
  try {
    const cfgResp = await fetch('./game_config.json');
    if (cfgResp.ok && (!window.gameConfig || Object.keys(window.gameConfig).length === 0)) {
      window.gameConfig = await cfgResp.json();
    }
    const assetResp = await fetch('./asset_map.json');
    if (assetResp.ok) {
      assetMap = { ...BUILTIN_ASSETS, ...(await assetResp.json()) };
    }
  } catch {
    window.gameConfig = window.gameConfig || {};
  }

  window.lib = {
    getAsset(id) {
      return assetMap[id];
    },
    log(msg) {
      console.log('[RYON]', msg);
    },
    showGameParameters() {},
    shouldUseTouchControls() {
      return window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    },
    haptics: {
      supported: false,
      play() {},
      start() {},
      stop() {},
    },
    async getUserGameState() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        return { success: true, state: raw ? JSON.parse(raw) : null };
      } catch {
        return { success: false, state: null };
      }
    },
    async saveUserGameState(state) {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(state));
        return { success: true, state };
      } catch {
        return { success: false, state: null };
      }
    },
    async deleteUserGameState() {
      try {
        localStorage.removeItem(SAVE_KEY);
      } catch {
        // ignore
      }
      return { success: true };
    },
    async addPlayerScoreToLeaderboard(score, numEntries = 5) {
      let entries = [];
      try {
        const raw = localStorage.getItem(BOARD_KEY);
        entries = raw ? JSON.parse(raw) : [];
      } catch {
        entries = [];
      }
      let name = 'ABU BAKOR';
      try {
        const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
        if (saved?.profile?.name) name = saved.profile.name;
      } catch {
        // ignore
      }
      entries.push({ username: name, profilePicture: null, score });
      entries.sort((a, b) => b.score - a.score);
      entries = entries.slice(0, 20);
      try {
        localStorage.setItem(BOARD_KEY, JSON.stringify(entries));
      } catch {
        // ignore
      }
      return { success: true, entries: entries.slice(0, numEntries), userRank: 1 };
    },
    async getTopNEntriesFromLeaderboard(numEntries = 5) {
      try {
        const raw = localStorage.getItem(BOARD_KEY);
        const entries = raw ? JSON.parse(raw) : [];
        return { success: true, entries: entries.slice(0, numEntries), userRank: null };
      } catch {
        return { success: true, entries: [], userRank: null };
      }
    },
  };
}
