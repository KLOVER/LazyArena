if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
        r = Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2);
        this.beginPath(); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); return this;
    };
}
const firebaseConfig = { apiKey: "AIzaSyAAkjXAyT787Z11IylmmBCZvSLvtuPaURo", authDomain: "lazyarena-f2ffb.firebaseapp.com", projectId: "lazyarena-f2ffb", storageBucket: "lazyarena-f2ffb.firebasestorage.app", messagingSenderId: "560907524337", appId: "1:560907524337:web:75ce00037711666f3fb150", measurementId: "G-VQFP7R2F1J" };
let db = null, auth = null;
const TURN_WORKER_URL = "https://lazyaren.casdengarnero145.workers.dev";
let turnIceServers = null, turnIceFetchedAt = 0;
async function ensureGuestAuth() {
    if (!auth) throw new Error("Firebase Auth is not initialized");
    if (!auth.currentUser) await auth.signInAnonymously();
    return auth.currentUser;
}
async function getTurnIceServers() {
    if (turnIceServers && Date.now() - turnIceFetchedAt < 50 * 60 * 1000) return turnIceServers;
    const user = await ensureGuestAuth();
    const idToken = await user.getIdToken();
    const response = await fetch(TURN_WORKER_URL + "/ice", {
        method: "POST", headers: { "Authorization": "Bearer " + idToken }
    });
    if (!response.ok) throw new Error("TURN credentials request failed (" + response.status + ")");
    const data = await response.json();
    if (!Array.isArray(data.iceServers) || !data.iceServers.length) throw new Error("TURN response did not contain iceServers");
    turnIceServers = data.iceServers; turnIceFetchedAt = Date.now();
    return turnIceServers;
}
const MEDKIT_INTERVAL = 25000, AudioContext = window.AudioContext || window.webkitAudioContext, ARENA_W = 3000, ARENA_H = 3000;
const canvas = document.getElementById('gameCanvas'), ctx = canvas.getContext('2d'), wrapper = document.getElementById('game-area');
let audioCtx = null, bgmInterval = null, sadBgmInterval = null, deepBgmInterval = null;
let musicEnabled = localStorage.getItem('lazyMusic') !== '0', sfxEnabled = localStorage.getItem('lazySfx') !== '0';
let appState = 'MENU', wave = 1, kills = 0, luckKills = 0, luckTier = 0, endlessMode = false, runStartTime = 0, loadingWithSaveObject = false;
let localPB = JSON.parse(localStorage.getItem('lazyPB_v3')) || JSON.parse(localStorage.getItem('lazyPB')) || { wave: 0, kills: 0, time: 0 };
let isRunTainted = false, waveModifier = { id: 'standard', label: 'STANDARD WAVE', icon: '🌊', color: '#1971c2' };
let enemies = [], particles = [], damageTexts = [], medkits = [], orbs = [], slashes = [], lightnings = [], shotCards = [], starBolts = [], shockwaves = [], shadowRings = [], blackHoles = [], bullets = [], prismBeams = [], groundDecals = [], mapObjects = [], playerTrail = [];
let inventories = [{}, {}, {}, {}], cams = [{x:0,y:0},{x:0,y:0},{x:0,y:0},{x:0,y:0}], targetCams = [{x:0,y:0},{x:0,y:0},{x:0,y:0},{x:0,y:0}];
let screenShake = 0, touch = { active: false, id: null, sx: 0, sy: 0, cx: 0, cy: 0 }, moveVecs = [{x:0,y:0},{x:0,y:0},{x:0,y:0},{x:0,y:0}], keysDown = {};
let notifTimer = null, adminChatTimer = null, lastMedkitTime = 0, frameCount = 0, shattered = false, combo = 0, comboTimer = 0, booFlashTimer = 0;
let coopMode = false, localPlayerCount = 1, draftedFlags = [false, true, true, true], isLuckyDraft = false, luckyReturnState = 'PLAY';

let onlineMode = false, partyCode = '', partyIsHost = false, myPlayerId = localStorage.getItem('lazyUid') || ('p_' + Math.random().toString(36).slice(2, 10));
localStorage.setItem('lazyUid', myPlayerId);
let partyRoomUnsub = null, partyPlayersUnsub = null, remotePlayers = {}, remoteSim = {}, remoteReceiptTime = {};
let playerWriteInFlight = false, roomWriteInFlight = false;
let partyDraftWave = 0, luckBurstClaimedCount = 0, currentPartyRunId = 0;
let partyRemoteIds = new Set();
let partyDraftAcks = new Set();
let onlineEvents = [], nextOnlineEventId = 1, lastProcessedEventId = 0, lastSyncedKills = 0, onlineCountdownVal = 5;
let peerReady = false, lastP2PSnapAt = 0, lastRoomDataTs = 0, lastP2PPacketAt = {};
let myNetSeq = 0, roomNetSeq = 0, lastRoomSeq = 0;
let rtcHostPCs = {}, rtcHostFastDCs = {}, rtcHostRelDCs = {}, rtcHandledOfferTs = {};
let rtcClientPC = null, rtcClientFastDC = null, rtcClientRelDC = null, rtcRetryTimer = null, rtcUnsub = null;

let adminWeather = false, isSpawning = false, zombiesToSpawn = 0, spawnTimer = 0, hostCountdownTimer = null;
let mochadaCutscene = { active: false, timer: 0, owner: 0, cuts: [] };
let admin = { unlocked: false, sessionVerified: false, god: false, overclock: false };
const playerColors = ['#38bdf8', '#fb7185', '#4ade80', '#facc15'], playerDarkColors = ['#0284c7', '#e11d48', '#16a34a', '#d97706'];

const turfTile = document.createElement('canvas'); turfTile.width = 200; turfTile.height = 200;
const tCtx = turfTile.getContext('2d');
tCtx.strokeStyle = 'rgba(43, 138, 62, 0.07)'; tCtx.lineWidth = 2;
tCtx.beginPath(); tCtx.moveTo(0,0); tCtx.lineTo(200,0); tCtx.moveTo(0,100); tCtx.lineTo(200,100); tCtx.moveTo(0,0); tCtx.lineTo(0,200); tCtx.moveTo(100,0); tCtx.lineTo(100,200); tCtx.stroke();
tCtx.fillStyle = 'rgba(64, 192, 87, 0.28)';
[[22,34],[78,18],[145,55],[175,140],[40,165],[118,125]].forEach(([gx,gy]) => { tCtx.beginPath(); tCtx.ellipse(gx, gy, 5, 2.4, 0, 0, Math.PI*2); tCtx.fill(); });
let turfPattern = null;

const patchNotesHistory = [
    { ver: "OVERDRIVE Update (Latest)", latest: true, items: [
        "⚡ OVERDRIVE Mode! Reach a 15x+ Combo to ignite Overdrive (+15% Spin, +12% Speed & golden electric aura)!",
        "🎨 Cyber-Glass HUD Overhaul: Sleek dark-glass action bar, live teammate HP bars, glowing pills & Overdrive meter!",
        "🍀 Normal draft unlocks • Legendary 7, Mythical 13, Astral 19, Exotic 25, Reference 31, Universal 40 and Polaris 61. Bonus cards still arrive every 1,000 luck points.",
        "🎮 Use X to enter a party code with your controller. A selects, B goes back. Menu opens live match options.",
        "🌐 Online • Ready up, copy an invite, check P2P ping and follow a teammate while down. Rejoin from the same tab to recover your build.",
        "🧟 Zombie Balance Fix: Colored high-damage tiers (Yellow/Orange/Red/Black) stay locked until after Wave 50, and Boss Waves removed."
    ]},
    { ver: "V3.0 • Final Stretch Edition", latest: false, items: [
        "♾️ ENDLESS Mode + Normal Mode raised to Wave 200!",
        "🍀 Scaling Luck Bar odds + Universal & Polaris Enchantments + FREEDOM"
    ]}
];

const aceSprites = ['♠','♥','♦','♣'].map((suit, idx) => {
    let c = document.createElement('canvas'); c.width = 28; c.height = 38;
    let x = c.getContext('2d');
    x.fillStyle = '#fff'; x.strokeStyle = '#212529'; x.lineWidth = 2;
    x.beginPath(); x.roundRect(1, 1, 26, 36, 4); x.fill(); x.stroke();
    x.fillStyle = (idx === 1 || idx === 2) ? '#e03131' : '#111';
    x.font = '900 10px Nunito'; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText('A', 4, 3);
    x.font = '900 18px Nunito'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(suit, 14, 20);
    return c;
});

try {
    firebase.initializeApp(firebaseConfig); db = firebase.firestore(); auth = firebase.auth();
    // Create/reuse an invisible Firebase guest identity. Do not block offline/single-player startup.
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(() => ensureGuestAuth()).catch(e => console.warn("Guest sign-in unavailable:", e));
    db.collection('admin_chat').orderBy('time', 'desc').limit(1).onSnapshot(snap => { snap.forEach(doc => { let d = doc.data(); if(d.time && (Date.now() - d.time.toMillis() < 10000)) { showAdminChat(d.msg); playSFX('orb'); } }); });
    db.collection('admin_actions').orderBy('time', 'desc').limit(1).onSnapshot(snap => { snap.forEach(doc => { let d = doc.data(); if(d.time && (Date.now() - d.time.toMillis() < 5000)) { executeGlobalAction(d.act); } }); });
    setInterval(() => { if(!isRunTainted && db) syncLeaderboard(); }, 60000);
} catch(e) {}

function makeDefaultPlayer(idx) {
    const offsets = [[-45,-45],[45,-45],[-45,45],[45,45]];
    return {
        idx: idx, x: ARENA_W/2 + offsets[idx][0], y: ARENA_H/2 + offsets[idx][1], vx: 0, vy: 0,
        radius: 18, speed: 5.5, hp: 100, maxHp: 100,
        swordTier: 0, damage: 25, facing: 0, orbit: 35, len: 30, wid: 8, rotSpd: 0.08, count: 1, rot: 0, hitFlash: 0, prevAppState: 'PLAY',
        dead: false, active: idx === 0, reviveTimer: 0, knockback: 12, regen: 0, fire: false, fireLvl: 0, ice: false, iceLvl: 0, hasCelestial: false, adminOutput: false,
        hasAdminSword: false, hasAdminAwake: false, hasAdminBan: false,
        brayden: false, braydenLvl: 0, braydenTimer: 0, barrier: false, barrierLvl: 0, barrierTimer: 0, barrierState: 'collapsed', barrierRadius: 38, barrierTargetRadius: 38, barrierColor: '#339af0',
        whisperTier: 0, shadowMode: 0, vampire: 0, armor: 0, chronos: false, chronosLvl: 0, chronosTimer: 0,
        hasMochadaShin: false, mochadaCutsceneUsed: false, mochadaAura: false,
        aceCards: false, aceLvl: 0, aceTimer: 0,
        starfall: false, starfallLvl: 0, starfallTimer: 0, frostNova: false, frostNovaLvl: 0, frostNovaTimer: 0, frostNovaRing: 0, phantomChain: false, phantomLvl: 0,
        luckyWhisper: false, shrineBonus: 25, shrine: { active: false, x: 0, y: 0, cooldown: 0 },
        satanBoth: false, satanLvl: 0, hiCasden: false, hiCasdenLvl: 0, hiCasdenTimer: 0,
        noShade: false, noShadeLvl: 0, noShadeTimer: 0, changeWorld: false, changeWorldLvl: 0, changeWorldTimer: 0,
        walkIn: false, walkInLvl: 0, walkInTimer: 0, boo: false, booLvl: 0, booTimer: 0,
        doWhatIWant: false, doWhatIWantLvl: 0, chilled: 0,
        universalEnchant: false, universalLvl: 0, universalTimer: 0,
        polarisEnchant: false, polarisLvl: 0, polarisTimer: 0,
        freedom: false, freedomLvl: 0, freedomTimer: 0,
        orbMagnet: false, solarFlare: 0, solarTimer: 0, thunderStep: 0, thunderTimer: 0,
        meteorStrike: 0, meteorTimer: 0, voidPulse: 0, voidTimer: 0,
        cometOrbit: 0, lunarTide: 0, lunarTimer: 0,
        prismBeam: 0, prismTimer: 0, quantumBlink: 0, quantumTimer: 0,
        adminNuke: 0, nukeTimer: 0
    };
}
let players = [makeDefaultPlayer(0), makeDefaultPlayer(1), makeDefaultPlayer(2), makeDefaultPlayer(3)];

const swordMaterials = [
    { name: "Wooden", color: "#8b4513", outline: "#5c2e0b", dmg: 25, icon: "🪵", rarity: "Common" },
    { name: "Gold", color: "#fcc419", outline: "#e67700", dmg: 45, icon: "🪙", rarity: "Rare" },
    { name: "Diamond", color: "#339af0", outline: "#1864ab", dmg: 70, icon: "💎", rarity: "Legendary" },
    { name: "Cosmic", color: "#1a0b2e", outline: "#cc5de8", dmg: 110, icon: "🌌", rarity: "Mythical" },
    { name: "Angelic", color: "#f8f9fa", outline: "#fcc419", dmg: 200, icon: "👼", rarity: "Astral" },
    { name: "Admin Sword", color: "#000000", outline: "#ff0000", dmg: 1500, icon: "🗡️", rarity: "Admin" },
    { name: "Universal", color: "#1b0b3b", outline: "#ae3ec9", dmg: 320, icon: "🕳️", rarity: "Exotic" },
    { name: "Polaris", color: "#e7f5ff", outline: "#3bc9db", dmg: 380, icon: "🌟", rarity: "Exotic" }
];

const baseDeck = [
    { id: "spd", name: "Runners", desc: "+12% Move Speed", bg: "#e7f5ff", icon: "👟", rarity: "Common", do: (p) => p.speed += 0.65 },
    { id: "len", name: "Reach", desc: "+10 Sword Length", bg: "#fff3bf", icon: "📏", rarity: "Common", do: (p) => p.len += 10 },
    { id: "orb1", name: "Grip", desc: "+10 Orbit Range", bg: "#d8f5a2", icon: "🔭", rarity: "Common", do: (p) => p.orbit += 10 },
    { id: "sturdy", name: "Sturdy", desc: "+10 Max HP", bg: "#f8f9fa", icon: "🛡️", rarity: "Common", do: (p) => { p.maxHp += 10; p.hp += 10; } },
    { id: "c_band", name: "Field Bandage", desc: "Heal +35 HP & +12 Max", bg: "#ebfbee", icon: "🩹", rarity: "Common", do: (p) => { p.maxHp += 12; p.hp = Math.min(p.maxHp, p.hp + 35); } },
    { id: "c_wide", name: "Broadsword", desc: "+4 Blade Width, +6 Len", bg: "#fff3bf", icon: "🗡️", rarity: "Common", do: (p) => { p.wid += 4; p.len += 6; } },
    { id: "sharp", name: "Sharpen", desc: "+6 Base Damage", bg: "#d3f9d8", icon: "⚔️", rarity: "Uncommon", do: (p) => p.damage += 6 },
    { id: "hp_up", name: "Thick Skin", desc: "+15 Max HP & Heal", bg: "#f1f3f5", icon: "🥩", rarity: "Uncommon", do: (p) => { p.maxHp += 15; p.hp = p.maxHp; } },
    { id: "agility", name: "Agility", desc: "+6% Spd, +8 Orbit", bg: "#e7f5ff", icon: "💨", rarity: "Uncommon", do: (p) => { p.speed *= 1.06; p.orbit += 8; } },
    { id: "u_spark", name: "Vital Spark", desc: "+22 Max HP, +0.25 HP/s", bg: "#d3f9d8", icon: "💚", rarity: "Uncommon", do: (p) => { p.maxHp += 22; p.hp += 22; p.regen += 0.25/60; } },
    { id: "u_vest", name: "Padded Armor", desc: "-0.6 Zombie Dmg, +18 HP", bg: "#e9ecef", icon: "🦺", rarity: "Uncommon", do: (p) => { p.armor += 0.6; p.maxHp += 18; p.hp += 18; } },
    { id: "orb2", name: "Distant", desc: "+20 Orbit Range", bg: "#ffec99", icon: "🪐", rarity: "Rare", do: (p) => p.orbit += 20 },
    { id: "spin", name: "Hurricane", desc: "+10% Spin Speed", bg: "#c5f6fa", icon: "🌪️", rarity: "Rare", do: (p) => p.rotSpd = Math.min(0.28, p.rotSpd * 1.10) },
    { id: "hp", name: "Vitality", desc: "+30 Max HP & Heal", bg: "#d3f9d8", icon: "❤️", rarity: "Rare", do: (p) => { p.maxHp += 30; p.hp = p.maxHp; } },
    { id: "dual", name: "Dual Wield", desc: "Adds +1 Sword", bg: "#f3d9fa", icon: "⚔️", rarity: "Rare", do: (p) => p.count += 1 },
    { id: "kb", name: "Repulse", desc: "Heavy Knockback", bg: "#f1f3f5", icon: "💨", rarity: "Rare", do: (p) => p.knockback += 12 },
    { id: "jug", name: "Juggernaut", desc: "+14 Dmg, -10% Spd", bg: "#ffe3e3", icon: "🧱", rarity: "Rare", do: (p) => { p.damage += 14; p.speed *= 0.9; } },
    { id: "r_mag", name: "Orb Magnet", desc: "Huge Heal Orb Pull +15 HP", bg: "#d3f9d8", icon: "🧲", rarity: "Rare", do: (p) => { p.orbMagnet = true; p.maxHp += 15; p.hp += 15; } },
    { id: "r_cyc", name: "Cyclone", desc: "+18% Spin, +12 Orbit", bg: "#c5f6fa", icon: "🌀", rarity: "Rare", do: (p) => { p.rotSpd = Math.min(0.29, p.rotSpd * 1.18); p.orbit += 12; } },
    { id: "vamp", name: "Vampirism", desc: "Heal 0.25 HP per kill", bg: "#ffe3e3", icon: "🦇", rarity: "Legendary", do: (p) => p.vampire += 0.25 },
    { id: "armor", name: "Titanium Plating", desc: "-0.75 Zombie Damage", bg: "#e9ecef", icon: "⚙️", rarity: "Legendary", do: (p) => p.armor += 0.75 },
    { id: "trinity", name: "Trinity", desc: "Adds +2 Swords", bg: "#f3d9fa", icon: "🔱", rarity: "Legendary", do: (p) => p.count += 2 },
    { id: "l_solar", name: "Solar Flare", desc: "Pulses burning fire rings!", bg: "#ffe066", icon: "☀️", rarity: "Legendary", do: (p) => { p.solarFlare++; p.fire = true; } },
    { id: "l_thund", name: "Thunder Step", desc: "Zaps nearby zombies!", bg: "#c5f6fa", icon: "🌩️", rarity: "Legendary", do: (p) => { p.thunderStep++; p.speed *= 1.08; } },
    { id: "whirl", name: "Whirlwind", desc: "+15% Spin, -10 Dmg", bg: "#eebefa", icon: "🌀", rarity: "Mythical", do: (p) => { p.rotSpd = Math.min(0.28, p.rotSpd * 1.15); p.damage = Math.max(5, p.damage - 10); } },
    { id: "colossal", name: "Colossal", desc: "+25 Sword Reach", bg: "#ffd43b", icon: "📐", rarity: "Mythical", do: (p) => p.len += 25 },
    { id: "gravity", name: "Gravitational", desc: "+30 Orbit, +20 KB", bg: "#b197fc", icon: "🌌", rarity: "Mythical", do: (p) => { p.orbit += 30; p.knockback += 20; } },
    { id: "m_met", name: "Meteor Shower", desc: "Drops explosive meteors!", bg: "#ffe066", icon: "☄️", rarity: "Mythical", do: (p) => p.meteorStrike++ },
    { id: "m_void", name: "Void Pulse", desc: "Gravity waves crush foes!", bg: "#d0bfff", icon: "🟣", rarity: "Mythical", do: (p) => p.voidPulse++ },
    { id: "regen", name: "Mending", desc: "Aura heals 0.5 HP/sec", bg: "#eebefa", icon: "✨", rarity: "Astral", do: (p) => p.regen += 0.5/60 },
    { id: "fire", name: "Scorch", desc: "Burns targets", bg: "#ffe066", icon: "🔥", rarity: "Astral", do: (p) => { p.fire = true; p.fireLvl = (p.fireLvl||0)+1; } },
    { id: "ice", name: "Frost", desc: "Slows targets 50%", bg: "#a5d8ff", icon: "❄️", rarity: "Astral", do: (p) => { p.ice = true; p.iceLvl = (p.iceLvl||0)+1; } },
    { id: "celestial", name: "Celestial Aura", desc: "+1 HP/sec, +15 Max HP", bg: "#ffec99", icon: "🌟", rarity: "Astral", do: (p) => { p.regen += 1/60; p.maxHp += 15; p.hasCelestial = true; } },
    { id: "a_com", name: "Comet Orbit", desc: "Orbiting comets smash foes!", bg: "#a5d8ff", icon: "☄️", rarity: "Astral", do: (p) => p.cometOrbit++ },
    { id: "a_lun", name: "Lunar Tide", desc: "Slows & pushes nearby foes!", bg: "#d0bfff", icon: "🌙", rarity: "Astral", do: (p) => p.lunarTide++ },
    { id: "whisper", name: "Whisper", desc: "Shadow Distraction", bg: "#d0bfff", icon: "👁️", rarity: "Exotic", do: (p) => { p.whisperTier++; checkAbilityUI(); } },
    { id: "chronos", name: "Chronos", desc: "Freeze time (20s cd)", bg: "#c5f6fa", icon: "⏳", rarity: "Exotic", do: (p) => { p.chronos = true; p.chronosLvl = (p.chronosLvl||0)+1; } },
    { id: "starfall", name: "Starfall", desc: "Fires homing starlight bolts!", bg: "linear-gradient(135deg,#3b0764,#339af0)", icon: "🌠", rarity: "Exotic", do: (p) => { p.starfall = true; p.starfallLvl = (p.starfallLvl||0)+1; p.damage += 30; } },
    { id: "frost_nova", name: "Absolute Zero", desc: "Pulses freezing ice shockwaves", bg: "linear-gradient(135deg,#0c8599,#a5d8ff)", icon: "💠", rarity: "Exotic", do: (p) => { p.frostNova = true; p.frostNovaLvl = (p.frostNovaLvl||0)+1; p.ice = true; p.iceLvl = Math.max(p.iceLvl||0, 2); p.maxHp += 35; p.hp = Math.min(p.maxHp, p.hp + 35); } },
    { id: "phantom_chain", name: "Phantom Tempo", desc: "+20% Spd, +2 Swords & Chain Zap", bg: "linear-gradient(135deg,#2b0938,#f06595)", icon: "⚡", rarity: "Exotic", do: (p) => { p.phantomChain = true; p.phantomLvl = (p.phantomLvl||0)+1; p.speed *= 1.20; p.count += 2; p.rotSpd = Math.min(0.30, p.rotSpd * 1.15); } },
    { id: "ace_cards", name: "ACE", desc: "Playing Cards replace swords & shred foes!", bg: "linear-gradient(135deg,#111,#e03131)", icon: "♠️", rarity: "Exotic", do: (p) => { p.aceLvl = (p.aceLvl||0)+1; p.aceCards = true; p.freedom = false; p.count = Math.max(p.count + (p.aceLvl>1?1:0), 2); p.damage = Math.max(p.damage, 340) + (p.aceLvl>1?120:0); p.wid = Math.max(p.wid, 18); } },
    { id: "e_prism", name: "Prism Laser", desc: "Sweeps rainbow laser beams!", bg: "linear-gradient(135deg,#ff2a55,#339af0)", icon: "🌈", rarity: "Exotic", do: (p) => p.prismBeam++ },
    { id: "e_quant", name: "Quantum Blink", desc: "Teleports & blasts crowds!", bg: "linear-gradient(135deg,#0c8599,#7950f2)", icon: "🌀", rarity: "Exotic", do: (p) => p.quantumBlink++ },
    { id: "universal_enchant", name: "Universal Enchantment", desc: "Shoots tiny black holes that suck & crush foes!", bg: "linear-gradient(135deg,#1b0b3b,#ae3ec9)", icon: "🕳️", rarity: "UNIVERSAL", do: (p) => { p.universalEnchant = true; p.universalLvl = (p.universalLvl||0)+1; p.universalTimer = 180; if(p.swordTier < 6 && p.swordTier !== 5) p.swordTier = 6; p.damage = Math.max(p.damage, 320) + (p.universalLvl>1?90:0); } },
    { id: "polaris_enchant", name: "Polaris Enchantment", desc: "Floats & slams foes down w/ crash + sword dmg!", bg: "linear-gradient(135deg,#0b7285,#a5d8ff)", icon: "🌟", rarity: "POLARIS", do: (p) => { p.polarisEnchant = true; p.polarisLvl = (p.polarisLvl||0)+1; p.polarisTimer = 75; if(p.swordTier !== 5) p.swordTier = 7; p.damage = Math.max(p.damage, 380) + (p.polarisLvl>1?110:0); } },
    { id: "lucky_whisper", name: "LUCKY WHISPER", desc: "Place Shrine -> Teleport for +25 Max HP & Heal", bg: "linear-gradient(135deg,#1971c2,#ffd43b)", icon: "⛩️", rarity: "SPECIAL", luckyOnly: true, do: (p) => { if(p.luckyWhisper) { p.shrineBonus = (p.shrineBonus||25)+25; if(p.shrine) p.shrine.cooldown=0; } p.luckyWhisper = true; if (!p.shrine) p.shrine = { active: false, x: 0, y: 0, cooldown: 0 }; checkAbilityUI(); } },
    { id: "freedom", name: "FREEDOM", desc: "Guns replace swords & wave the American Flag!", bg: "linear-gradient(135deg,#b22234,#3c3b6e)", icon: "🦅", rarity: "SPECIAL", luckyOnly: true, do: (p) => { p.freedom = true; p.freedomLvl = (p.freedomLvl||0)+1; p.aceCards = false; p.count = Math.max(p.count + (p.freedomLvl>1?1:0), 2); p.damage = Math.max(p.damage, 360) + (p.freedomLvl>1?130:0); p.speed *= 1.1; } },
    { id: "barrier", name: "I Have A Barrier", desc: "Crushing Brick Wall & Shockwave", bg: "#ffc9c9", icon: "🧱", rarity: "Reference", do: (p) => { p.barrier = true; p.barrierLvl = (p.barrierLvl||0)+1; p.barrierState = 'expanding'; p.barrierTargetRadius = p.radius + 95 + (p.barrierLvl-1)*20; p.barrierColor = '#339af0'; p.barrierTimer = 0; p.damage += 35; } },
    { id: "brayden", name: "Brayden", desc: "Super fat. Massive seismic stomps!", bg: "#fcc419", icon: "🍔", rarity: "Reference", do: (p) => { p.radius += p.brayden ? 15 : 35; p.brayden = true; p.braydenLvl = (p.braydenLvl||0)+1; p.damage += 45; p.maxHp += 40; p.hp = Math.min(p.maxHp, p.hp + 40); } },
    { id: "mochada_shin", name: "Mochada Shin", desc: "10x Combo = Anime Wipe & 3 Katanas", bg: "#1a1e29", icon: "🗡️", rarity: "Reference", do: (p) => { if(p.hasMochadaShin){ p.damage += 180; p.count += 1; } else { p.damage = Math.max(p.damage, 520); } p.hasMochadaShin = true; p.mochadaAura = true; p.mochadaCutsceneUsed = false; } },
    { id: "satan_both", name: "Satan Both", desc: "Twin hellfire & frost blades burn and slow at once!", bg: "linear-gradient(135deg,#ff4d00,#3bc9db)", icon: "😈", rarity: "Reference", do: (p) => { p.satanBoth = true; p.satanLvl = (p.satanLvl||0)+1; p.fire = true; p.fireLvl = Math.max(p.fireLvl||0, 2) + (p.satanLvl>1?1:0); p.ice = true; p.iceLvl = Math.max(p.iceLvl||0, 2) + (p.satanLvl>1?1:0); p.count += 2; p.damage += 90; } },
    { id: "hi_casden", name: "Hi Casden", desc: "Heals you, boosts speed & knocks back nearby foes!", bg: "linear-gradient(135deg,#40c057,#ffd43b)", icon: "👋", rarity: "Reference", do: (p) => { p.hiCasden = true; p.hiCasdenLvl = (p.hiCasdenLvl||0)+1; p.maxHp += 35; p.hp = p.maxHp; p.speed += 1.0; p.knockback += 15; triggerCasdenPulse(p); } },
    { id: "no_shade", name: "No shade", desc: "Drops shadow ring: brief stealth & zaps foes!", bg: "linear-gradient(135deg,#1a0b2e,#7950f2)", icon: "🌑", rarity: "Reference", do: (p) => { p.noShade = true; p.noShadeLvl = (p.noShadeLvl||0)+1; p.noShadeTimer = 0; triggerNoShade(p); } },
    { id: "change_world", name: "If I Could Change The World..", desc: "Rewinds wave progress & weakens tough foes!", bg: "linear-gradient(135deg,#0ca678,#3bc9db)", icon: "🌍", rarity: "Reference", do: (p) => { p.changeWorld = true; p.changeWorldLvl = (p.changeWorldLvl||0)+1; triggerChangeWorld(p); } },
    { id: "walk_in", name: "And Then I Walk In..", desc: "Big entrance shockwave blasts the arena!", bg: "linear-gradient(135deg,#f76707,#fcc419)", icon: "🚪", rarity: "Reference", do: (p) => { p.walkIn = true; p.walkInLvl = (p.walkInLvl||0)+1; triggerWalkIn(p); } },
    { id: "boo", name: "BOO", desc: "Jumpscare burst freezes & scares zombies away!", bg: "linear-gradient(135deg,#2b0938,#cc5de8)", icon: "👻", rarity: "Reference", do: (p) => { p.boo = true; p.booLvl = (p.booLvl||0)+1; triggerBoo(p); } },
    { id: "do_what_i_want", name: "I do what I want", desc: "Ignores slows, obstacles & hits freely through crowds!", bg: "linear-gradient(135deg,#111,#0dcaf0)", icon: "😎", rarity: "Reference", do: (p) => { p.doWhatIWant = true; p.doWhatIWantLvl = (p.doWhatIWantLvl||0)+1; p.chilled = 0; p.speed *= 1.15; p.damage += 75; } },
    { id: "admin_sword", name: "Admin Sword", desc: "1,500 Base Damage", bg: "#000", icon: "🗡️", rarity: "Admin", do: (p) => { if(p.swordTier===5) p.damage += 300; else p.damage = 1500; p.swordTier=5; p.hasAdminSword = true; } },
    { id: "admin_output", name: "Admins Output", desc: "Red Lightning Sword & Freeze", bg: "#8a0303", icon: "⚡", rarity: "Admin", do: (p) => { if(p.adminOutput) p.damage+=300; p.adminOutput = true; } },
    { id: "admin_awake", name: "The Admins Awakening", desc: "Max All Stats & Abilities", bg: "#111", icon: "🚀", rarity: "Admin", do: (p) => { p.count=10; p.orbit=100; p.len=150; p.regen=5/60; p.fire=true; p.fireLvl=3; p.ice=true; p.iceLvl=3; p.knockback=100; p.swordTier=5; p.damage=1500; p.rotSpd=0.22; p.speed=10; p.vampire=5; p.armor=10; p.barrier=true; p.barrierLvl=Math.max(p.barrierLvl,1); p.barrierState='expanding'; p.barrierTargetRadius=p.radius+120; p.barrierColor='#339af0'; p.barrierTimer=0; p.chronos=true; p.chronosLvl=Math.max(p.chronosLvl,1); p.whisperTier=Math.max(p.whisperTier, 1); p.hasCelestial=true; p.adminOutput=true; p.hasAdminAwake=true; p.brayden=true; p.braydenLvl=Math.max(p.braydenLvl,1); p.radius=Math.max(p.radius, 53); checkAbilityUI(); } },
    { id: "admin_ban", name: "Ban Hammer", desc: "5,000 Damage & Mega KB", bg: "#212529", icon: "🔨", rarity: "Admin", do: (p) => { p.damage += 5000; p.knockback += 120; p.len += 40; p.hasAdminBan = true; } },
    { id: "admin_nuke", name: "Server Wipe", desc: "Periodic Arena Vaporize Pulse", bg: "#4a0404", icon: "☢️", rarity: "Admin", do: (p) => p.adminNuke++ }
];

function toRoman(num) { const vals = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; let res = ''; for (let [v, s] of vals) { while (num >= v) { res += s; num -= v; } } return res || 'I'; }
function resize() { canvas.width = wrapper.clientWidth; canvas.height = wrapper.clientHeight; } window.addEventListener('resize', resize);
function initAudio() { if(!audioCtx) audioCtx = new AudioContext(); if(audioCtx.state === 'suspended') audioCtx.resume(); }

function updateAudioUI() {
    localStorage.setItem('lazyMusic', musicEnabled ? '1' : '0'); localStorage.setItem('lazySfx', sfxEnabled ? '1' : '0');
    let mm = document.getElementById('btn-music-menu'), sm = document.getElementById('btn-sfx-menu'), mh = document.getElementById('btn-music-hud'), sh = document.getElementById('btn-sfx-hud'), mp = document.getElementById('btn-music-pause'), sp = document.getElementById('btn-sfx-pause');
    if(mm) { mm.innerText = musicEnabled ? '🎵 Music: ON' : '🔇 Music: OFF'; mm.classList.toggle('off', !musicEnabled); }
    if(sm) { sm.innerText = sfxEnabled ? '🔊 SFX: ON' : '🔈 SFX: OFF'; sm.classList.toggle('off', !sfxEnabled); }
    if(mh) { mh.innerText = musicEnabled ? '🎵' : '🔇'; mh.classList.toggle('off', !musicEnabled); }
    if(sh) { sh.innerText = sfxEnabled ? '🔊' : '🔈'; sh.classList.toggle('off', !sfxEnabled); }
    if(mp) mp.innerText = musicEnabled ? '🎵 Music: ON' : '🔇 Music: OFF';
    if(sp) sp.innerText = sfxEnabled ? '🔊 SFX: ON' : '🔈 SFX: OFF';
}
function toggleMusic() { initAudio(); musicEnabled = !musicEnabled; updateAudioUI(); }
function toggleSFX() { initAudio(); sfxEnabled = !sfxEnabled; updateAudioUI(); if(sfxEnabled) playSFX('orb'); }

function playTone(freq, type, duration, vol, slideDown=false) {
    if(!audioCtx || !sfxEnabled) return;
    let osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if(slideDown) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq/4), audioCtx.currentTime + duration);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + duration);
}
function playMusicTone(freq, type, duration, vol, filterFreq) {
    if(!audioCtx || !musicEnabled) return;
    let now = audioCtx.currentTime, osc = audioCtx.createOscillator(), gn = audioCtx.createGain(), flt = audioCtx.createBiquadFilter();
    osc.type = type; osc.frequency.setValueAtTime(freq, now); flt.type = 'lowpass'; flt.frequency.value = filterFreq;
    gn.gain.setValueAtTime(0, now); gn.gain.linearRampToValueAtTime(vol, now + 0.05); gn.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(flt); flt.connect(gn); gn.connect(audioCtx.destination); osc.start(now); osc.stop(now + duration);
}
function playSFX(type) {
    if(type==='hit') playTone(300+Math.random()*150,'sine',0.09,0.13,true);
    if(type==='orb') playTone(800+Math.random()*200,'sine',0.09,0.05);
    if(type==='medkit') playTone(600,'triangle',0.35,0.18);
    if(type==='crack'){ playTone(1200,'square',0.1,0.45,true); playTone(800,'sawtooth',0.15,0.38,true); playTone(100,'sine',0.5,0.55,true); }
    if(type==='boo'){ playTone(180,'sawtooth',0.35,0.28,true); playTone(920,'square',0.18,0.2,true); }
    if(type==='shot'){ playTone(460+Math.random()*140,'sawtooth',0.07,0.09,true); }
    if(type==='bh'){ playTone(110,'sine',0.35,0.2,true); }
    if(type==='polaris'){ playTone(980,'triangle',0.22,0.14,true); playTone(150,'sawtooth',0.25,0.22,true); }
}

function startLofiBGM() {
    if(bgmInterval) clearInterval(bgmInterval); if(sadBgmInterval) clearInterval(sadBgmInterval); if(deepBgmInterval) clearInterval(deepBgmInterval);
    const ch = [[261.63,329.63,392,493.88],[220,261.63,329.63,392],[174.61,220,261.63,329.63],[196,246.94,293.66,349.23]];
    const mel = [523.25,0,659.25,587.33,523.25,0,392,0, 440,0,523.25,493.88,440,0,392,0, 349.23,0,440,523.25,587.33,0,523.25,0, 493.88,0,392,440,493.88,0,587.33,0];
    let step = 0;
    bgmInterval = setInterval(() => {
        if(!audioCtx || !musicEnabled || appState === 'MENU' || appState === 'DYING' || appState === 'DEAD' || appState === 'WIN') return;
        let ci = Math.floor(step / 8) % ch.length;
        if (step % 8 === 0) ch[ci].forEach(fq => playMusicTone(fq * 0.5, 'triangle', 2.0, 0.036, 460));
        let note = mel[step % mel.length];
        if (note > 0) playMusicTone(note, 'sine', 0.44, 0.055, 820);
        step = (step + 1) % mel.length;
    }, 280);
}
function startSadJazzBGM() {
    if(bgmInterval) clearInterval(bgmInterval); if(sadBgmInterval) clearInterval(sadBgmInterval); if(deepBgmInterval) clearInterval(deepBgmInterval);
    const sadChords = [[146.83,174.61,220,261.63],[110,130.81,164.81,196],[174.61,220,261.63,329.63],[164.81,207.65,233.08,293.66]]; let step = 0;
    sadBgmInterval = setInterval(() => { if(!audioCtx || (appState !== 'DEAD' && appState !== 'DYING')) { clearInterval(sadBgmInterval); return; } if(!musicEnabled) return; sadChords[step].forEach((f) => playMusicTone(f/2, 'sine', 5.8, 0.075, 400)); step = (step + 1) % sadChords.length; }, 4000);
}
function startDeepJazzBGM() {
    if(bgmInterval) clearInterval(bgmInterval); if(sadBgmInterval) clearInterval(sadBgmInterval); if(deepBgmInterval) clearInterval(deepBgmInterval);
    const deepChords = [[65.41,82.41,98],[55,82.41,116.54],[73.42,87.31,110],[49,82.41,98]]; let step = 0;
    deepBgmInterval = setInterval(() => { if(!audioCtx || !musicEnabled || appState === 'MENU' || appState === 'DYING' || appState === 'DEAD' || appState === 'WIN') return; deepChords[step].forEach(f => playMusicTone(f/2, 'sawtooth', 7.5, 0.07, 180)); step = (step + 1) % deepChords.length; }, 6500);
}

function pushOnlineEvent(ty, x, y, extra = {}) {
    if (!onlineMode || !partyIsHost) return;
    onlineEvents.push({ id: nextOnlineEventId++, ty, x: Math.round(x), y: Math.round(y), ...extra });
    if (onlineEvents.length > 14) onlineEvents.shift();
}

function addDecal(x, y, r, color, type, life=90) {
    if(groundDecals.length >= 24) groundDecals.shift();
    groundDecals.push({ x, y, r, color, type, life, maxLife: life, rot: Math.random()*Math.PI*2 });
}
function triggerCasdenPulse(p) {
    p.hp = Math.min(p.maxHp, p.hp + 20);
    shockwaves.push({ x: p.x, y: p.y, r: p.radius, maxR: 185, color: '#40c057', life: 1 });
    addDecal(p.x, p.y, 120, '#40c057', 'mandala', 70);
    spawnJuice(p.x, p.y, '#40c057', 10);
    if (!p.isRemote) { spawnDmg(p.x, p.y, '+20 HP!'); playSFX('medkit'); }
    else pushOnlineEvent('heal', p.x, p.y, { o: p.id, r: 20 });
    pushOnlineEvent('sw', p.x, p.y, { r: 185, c: '#40c057' });
    let dmg = 160 * (p.hiCasdenLvl || 1);
    enemies.forEach(z => { if (!z.dead && Math.hypot(z.x - p.x, z.y - p.y) < 185) { z.hp -= dmg; z.hit = 10; spawnDmg(z.x, z.y, dmg); let k = Math.atan2(z.y - p.y, z.x - p.x); z.x += Math.cos(k)*60; z.y += Math.sin(k)*60; if (z.hp <= 0) killZombie(z, p); } });
    players.forEach(mate => { if (mate.active && !mate.dead && mate !== p && Math.hypot(mate.x - p.x, mate.y - p.y) < 220) { mate.hp = Math.min(mate.maxHp, mate.hp + 15); spawnDmg(mate.x, mate.y, '+15'); } });
    if (onlineMode && partyIsHost) {
        Object.values(remotePlayers).forEach(rp => { if(!rp.dead && rp.id !== p.id && Math.hypot(rp.x-p.x, rp.y-p.y) < 220) pushOnlineEvent('heal', rp.x, rp.y, { o: rp.id, r: 15 }); });
    }
    updateUI();
}
function triggerNoShade(p) {
    p.shadowMode = Math.max(p.shadowMode, 140 + (p.noShadeLvl||1)*25);
    shadowRings.push({ x: p.x, y: p.y, r: 165, life: 210, zapTick: 0, dmg: 140 * (p.noShadeLvl || 1), owner: p });
    spawnJuice(p.x, p.y, '#7950f2', 12);
    pushOnlineEvent('sr', p.x, p.y, { r: 165 });
    if (!p.isRemote) playSFX('orb');
}
function triggerChangeWorld(p) {
    zombiesToSpawn = Math.max(0, Math.floor(zombiesToSpawn * 0.6));
    shockwaves.push({ x: p.x, y: p.y, r: 20, maxR: 380, color: '#0ca678', life: 1 });
    addDecal(p.x, p.y, 180, '#0dcaf0', 'clock', 110);
    pushOnlineEvent('sw', p.x, p.y, { r: 380, c: '#0ca678' });
    let changed = 0;
    enemies.forEach(z => {
        if (!z.dead) {
            if (z.tier !== 'green' || z.type !== 'normal') {
                z.tier = 'green'; z.type = 'normal'; z.dmgMult = 1; z.r = Math.min(z.r, 15); z.spd = Math.min(z.spd, 1.35 + wave*0.03);
                z.hp = Math.min(z.hp, 30 + wave * 4); z.maxHp = Math.max(z.hp, 30 + wave * 4);
                z.c1 = '#51cf66'; z.c2 = '#2b8a3e'; changed++; spawnJuice(z.x, z.y, '#0dcaf0', 3);
            }
        }
    });
    showNotif(changed > 0 ? "WORLD REWOUND! " + changed + " Foes Weakened!" : "WORLD REWOUND!", "🌍", "normal");
}
function triggerWalkIn(p) {
    screenShake = Math.max(screenShake, 12);
    let maxR = 320 + ((p.walkInLvl||1)-1)*45, dmg = 420 * (p.walkInLvl||1) + p.damage;
    shockwaves.push({ x: p.x, y: p.y, r: p.radius, maxR: maxR, color: '#f76707', life: 1 });
    addDecal(p.x, p.y, 160, '#fcc419', 'star', 85);
    pushOnlineEvent('sw', p.x, p.y, { r: maxR, c: '#f76707' });
    playSFX('crack');
    enemies.forEach(z => { if (!z.dead && Math.hypot(z.x - p.x, z.y - p.y) < maxR) { z.hp -= dmg; z.hit = 12; spawnDmg(z.x, z.y, dmg); spawnJuice(z.x, z.y, '#ffd43b', 3); let k = Math.atan2(z.y - p.y, z.x - p.x); z.x += Math.cos(k)*75; z.y += Math.sin(k)*75; if (z.hp <= 0) killZombie(z, p); } });
    updateUI();
}
function triggerBoo(p) {
    booFlashTimer = 18;
    let bf = document.getElementById('boo-flash'); if(bf) bf.style.display = 'flex';
    playSFX('boo'); screenShake = Math.max(screenShake, 8);
    let rad = 260 + ((p.booLvl||1)-1)*35;
    shockwaves.push({ x: p.x, y: p.y, r: 15, maxR: rad, color: '#cc5de8', life: 1 });
    addDecal(p.x, p.y, 110, '#cc5de8', 'ghost', 75);
    pushOnlineEvent('boo', p.x, p.y, { r: rad });
    enemies.forEach(z => { if (!z.dead && Math.hypot(z.x - p.x, z.y - p.y) < rad) { z.freeze = Math.max(z.freeze||0, 40); z.scared = 150 + (p.booLvl||1)*25; z.scareOriginX = p.x; z.scareOriginY = p.y; spawnJuice(z.x, z.y, '#cc5de8', 3); } });
}
function liftPolarisZombie(z, p) {
    if (!z || z.dead || z.polarisStage) return;
    z.polarisStage = 'rising'; z.floatZ = Math.max(1, z.floatZ || 1); z.polarisTimer = 0; z.polarisOwner = p; z.polarisLvl = (p && p.polarisLvl) || 1;
    spawnJuice(z.x, z.y, '#66d9e8', 4);
}
function killZombie(z, p) {
    if (z.dead || (onlineMode && !partyIsHost)) return;
    z.dead = true; kills++; addLuckKills(waveModifier.id === 'lucky' ? 2 : 1); combo++; comboTimer = 120;
    spawnJuice(z.x, z.y, z.c1, 5); spawnOrbs(z.x, z.y, 1);
    if (p && p.vampire > 0) {
        if (!p.isRemote) p.hp = Math.min(p.maxHp, p.hp + p.vampire);
        else pushOnlineEvent('heal', p.x, p.y, { o: p.id, r: p.vampire });
    }
    if (z.type === 'bomber') {
        shockwaves.push({ x: z.x, y: z.y, r: 10, maxR: 95, color: '#ff6b6b', life: 1 });
        pushOnlineEvent('sw', z.x, z.y, { r: 95, c: '#ff6b6b' });
        spawnJuice(z.x, z.y, '#ff922b', 10);
        enemies.forEach(nz => { if(nz !== z && !nz.dead && Math.hypot(nz.x-z.x, nz.y-z.y) < 95) { nz.hp -= 45; nz.hit = 8; if(nz.hp <= 0) killZombie(nz, p); } });
    }
}

function saveGameData() { if(appState === 'DEAD' || appState === 'DYING' || appState === 'WIN' || coopMode || onlineMode) return; localStorage.setItem('lazySave_v3', JSON.stringify({ wave, kills, luckKills, luckTier, endlessMode, player: players[0], inventory: inventories[0], time: performance.now() - runStartTime })); }
function checkSave() {
    if (localPB.wave > 0) { let b = document.getElementById('pb-box'); if (b) { b.style.display = 'block'; b.innerHTML = `<div class="pb-title">Personal Best</div><div class="pb-stats">Wave ${localPB.wave} | 🧟 ${localPB.kills} Shredded</div>`; } }
    let s = localStorage.getItem('lazySave_v3'), b = document.getElementById('btn-continue');
    if(s && b) { let d = JSON.parse(s); b.classList.replace('btn-disabled','btn-light'); b.innerText = `🔄 Continue ${d.endlessMode?'♾️ ':''}Wave ${d.wave}`; b.disabled = false; }
    else if (b) { b.classList.replace('btn-light','btn-disabled'); b.innerText = "Continue Wave"; b.disabled = true; }
    let lbBtn = document.getElementById('btn-leaderboard'); if(db && lbBtn) { lbBtn.classList.replace('btn-disabled', 'btn-accent'); lbBtn.disabled = false; }
}
async function syncLeaderboard() { if (!db) return; try { let snap = await db.collection('leaderboard').orderBy('wave', 'desc').limit(50).get(), list = document.getElementById('lb-list'); if(list) { list.innerHTML = ''; snap.forEach((doc, i) => { let d = doc.data(), m = Math.floor(d.time/60).toString().padStart(2,'0'), s = (d.time%60).toString().padStart(2,'0'); list.innerHTML += `<div class="lb-row"><div>🏆 #${i+1} ${escapeHTML(d.name)}<br><span class="lb-row-sub">⏱️ ${m}:${s}</span></div> <div>Wave ${d.wave}<br><span class="lb-row-sub">🧟 ${d.kills}</span></div></div>`; }); } } catch(e) {} }
async function showLeaderboard() { if (!db) { alert("Database offline. Check connection."); return; } let lbOverlay = document.getElementById('leaderboard-overlay'); if(lbOverlay) lbOverlay.style.display = 'flex'; clearGamepadFocus(); syncLeaderboard(); }
let lastUploadedScoreWave = -1;
function uploadScore() {
    if(isRunTainted || !db || lastUploadedScoreWave === wave) return;
    lastUploadedScoreWave = wave;
    let s = Math.floor((performance.now() - runStartTime)/1000), names = [];
    if(onlineMode) { names.push(localStorage.getItem('lazyName') || "Player 1"); Object.values(remotePlayers).forEach(rp => { if(rp.name) names.push(rp.name); }); }
    else if(coopMode) { for(let i=0;i<localPlayerCount;i++) names.push(localStorage.getItem('lazyName'+(i===0?'':i+1)) || `P${i+1}`); }
    else names.push(localStorage.getItem('lazyName') || "Player 1");
    try { db.collection('leaderboard').add({ name: names.join(' & ').slice(0, 48), wave: wave, kills: kills, time: s, date: firebase.firestore.FieldValue.serverTimestamp() }); } catch(e){}
}

function renderPatchNotes() {
    const list = document.getElementById('pn-list'); if (!list) return; list.innerHTML = '';
    let customNote = localStorage.getItem('lazyUpdateStr_v300');
    if (customNote) list.innerHTML += `<div class="pn-card latest"><div class="pn-ver">✨ Creator Update Note</div><ul class="pn-items"><li>• ${escapeHTML(customNote)}</li></ul></div>`;
    patchNotesHistory.forEach((pn) => {
        let cls = (pn.latest && !customNote) ? 'pn-card latest' : 'pn-card';
        list.innerHTML += `<div class="${cls}"><div class="pn-ver">⚡ ${escapeHTML(pn.ver)}</div><ul class="pn-items">${pn.items.map(it => `<li>• ${escapeHTML(it)}</li>`).join('')}</ul></div>`;
    });
}
function showPatchNotes() { renderPatchNotes(); let el = document.getElementById('patchnotes-overlay'); if (el) el.style.display = 'flex'; clearGamepadFocus(); }

function togglePause() {
    if (onlineMode) { toggleLiveMenu(); return; }
    if(appState === 'PLAY' || appState === 'COUNTDOWN') { players[0].prevAppState = appState; appState = 'PAUSED'; saveGameData(); let po = document.getElementById('pause-overlay'); if(po) po.style.display = 'flex'; clearGamepadFocus(); }
    else if(appState === 'PAUSED') { appState = players[0].prevAppState || 'PLAY'; let po = document.getElementById('pause-overlay'); if(po) po.style.display = 'none'; }
}
function pauseToMenu() { saveGameData(); let po = document.getElementById('pause-overlay'); if(po) po.style.display = 'none'; returnToMenu(); }
function leaveGame() { saveGameData(); window.close(); setTimeout(() => { location.href = "about:blank"; }, 100); }
function initiateRunModeSelection(loadSave) { initAudio(); let name = localStorage.getItem('lazyName') || "Player 1"; localStorage.setItem('lazyName', name); if (loadSave) { loadingWithSaveObject = true; endlessMode = false; selectMatchMode('single'); } else { loadingWithSaveObject = false; let mo = document.getElementById('mode-overlay'); if(mo) mo.style.display = 'flex'; clearGamepadFocus(); } }
function filterName(name) { if (!name) return "Player"; if (/(sex|porn|dick|cock|pussy|fuck|shit|bitch|cunt|nude|tits|boobs|vagina|penis|whore|slut|asshole|nigga|nigger|faggot)/i.test(name)) return "NULL"; return name; }

let pendingMode = '';
function getConnectedPads() { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(p => p && p.connected); }
function openNameScreen() {
    let no = document.getElementById('name-overlay'), pads = getConnectedPads(), showCount = pendingMode === 'coop' ? Math.max(1, Math.min(4, pads.length || 1)) : 1;
    for (let i = 1; i <= 4; i++) {
        let inp = document.getElementById(`p${i}-name-input`); if (!inp) continue;
        inp.value = localStorage.getItem('lazyName' + (i === 1 ? '' : i)) || '';
        inp.style.display = i <= showCount ? 'block' : 'none';
    }
    no.style.display = 'flex'; if(!pads.length)document.getElementById('p1-name-input').focus(); clearGamepadFocus();
}
function selectMatchMode(mode) {
    let mo = document.getElementById('mode-overlay'); if(mo) mo.style.display = 'none';
    pendingMode = mode;
    if (mode === 'online') {
        if (!db) { alert("Firebase offline. Cannot join online party."); return; }
        endlessMode = false; openNameScreen(); return;
    }
    if (loadingWithSaveObject) { openNameScreen(); return; }
    let rto = document.getElementById('run-type-overlay');
    if (rto) { rto.style.display = 'flex'; clearGamepadFocus(); } else openNameScreen();
}
function selectRunType(isEndless) {
    endlessMode = isEndless;
    let rto = document.getElementById('run-type-overlay'); if(rto) rto.style.display = 'none';
    openNameScreen();
}
function confirmNames() {
    for (let i = 1; i <= 4; i++) {
        let inp = document.getElementById(`p${i}-name-input`);
        if (inp && inp.style.display !== 'none') {
            let val = filterName(inp.value.trim() || `Player ${i}`);
            localStorage.setItem('lazyName' + (i === 1 ? '' : i), val);
        }
    }
    document.getElementById('name-overlay').style.display = 'none';
    if (pendingMode === 'online') { prepareJoin();
        document.getElementById('party-setup-view').style.display = 'block';
        document.getElementById('party-lobby-view').style.display = 'none';
        document.getElementById('party-overlay').style.display = 'flex';
        clearGamepadFocus(); return;
    }
    let mm = document.getElementById('main-menu'); if(mm) { mm.style.opacity = '0'; mm.style.pointerEvents = 'none'; }
    onlineMode = false;
    if (pendingMode === 'single') { coopMode = false; localPlayerCount = 1; launchGame(loadingWithSaveObject); }
    else if (pendingMode === 'coop') { coopMode = true; localPlayerCount = Math.max(1, Math.min(4, getConnectedPads().length || 1)); launchGame(false); }
}

function detectMyPlatform() { if (getConnectedPads().length > 0) return '🎮'; if ('ontouchstart' in window || navigator.maxTouchPoints > 0) return '📱'; return '💻'; }
function genRoomCode() { const chars = codeAlphabet; let out = ''; for(let i=0;i<5;i++) out += chars[Math.floor(Math.random()*chars.length)]; return out; }

function packPlayerKit(p) {
    const keys = ['fire','fireLvl','ice','iceLvl','satanBoth','satanLvl','hiCasden','hiCasdenLvl','noShade','noShadeLvl','changeWorld','changeWorldLvl','walkIn','walkInLvl','boo','booLvl','aceCards','aceLvl','freedom','freedomLvl','universalEnchant','universalLvl','polarisEnchant','polarisLvl','starfall','starfallLvl','frostNova','frostNovaLvl','phantomChain','phantomLvl','brayden','braydenLvl','barrier','barrierLvl','chronos','chronosLvl','vampire','doWhatIWant','hasMochadaShin','adminOutput','hasAdminSword','hasAdminAwake','hasAdminBan','hasCelestial','solarFlare','thunderStep','meteorStrike','voidPulse','cometOrbit','lunarTide','prismBeam','quantumBlink','adminNuke','whisperTier','mochadaAura'];
    let k = {};
    for (let i = 0; i < keys.length; i++) { let v = p[keys[i]]; if (v) k[keys[i]] = v; }
    return k;
}

function getZombieColors(tier, type) {
    let c1 = '#51cf66', c2 = '#2b8a3e';
    if (tier === 'yellow') { c1 = '#fcc419'; c2 = '#e67700'; }
    else if (tier === 'orange') { c1 = '#fd7e14'; c2 = '#d9480f'; }
    else if (tier === 'red') { c1 = '#e03131'; c2 = '#861919'; }
    else if (tier === 'black') { c1 = '#0a080d'; c2 = '#ff0044'; }
    else if (type === 'rusher') { c1 = '#20c997'; c2 = '#0ca678'; }
    else if (type === 'brute') { c1 = '#3b7a57'; c2 = '#1e4620'; }
    else if (type === 'cryo') { c1 = '#51cf66'; c2 = '#22b8cf'; }
    else if (type === 'bomber') { c1 = '#74b816'; c2 = '#d9480f'; }
    else if (type === 'necro') { c1 = '#40c057'; c2 = '#5f3dc4'; }
    return [c1, c2];
}

function isP2POpen() {
    if (partyIsHost) return Object.values(rtcHostFastDCs).some(dc => dc && dc.readyState === 'open');
    return !!(rtcClientFastDC && rtcClientFastDC.readyState === 'open');
}

function sendFastToHost(obj) {
    if (rtcClientFastDC && rtcClientFastDC.readyState === 'open' && rtcClientFastDC.bufferedAmount<8192) {
        try { rtcClientFastDC.send(JSON.stringify(obj)); } catch(e){}
    }
}

function sendRelToHost(obj) {
    let ch = (rtcClientRelDC && rtcClientRelDC.readyState === 'open') ? rtcClientRelDC : rtcClientFastDC;
    if (ch && ch.readyState === 'open') { try { ch.send(JSON.stringify(obj)); } catch(e){} }
}

// Deltas refer only to the latest full baseline, never to another delta.
let outgoingBase=null,incomingBase=null;
function encodeSnapshot(msg){
    const d=msg.d;
    if(!outgoingBase || outgoingBase.run!==d.runId || msg.seq-outgoingBase.seq>=12){
        outgoingBase={run:d.runId,seq:msg.seq,map:new Map(d.zombies.map(z=>[z.i,z]))};
        return msg;
    }
    msg.base=outgoingBase.seq;
    d.zombies=d.zombies.map(z=>{
        const prev=outgoingBase.map.get(z.i);
        if(!prev)return z;
        const change={i:z.i};
        for(const k in z)if(z[k]!==prev[k])change[k]=z[k];
        return change;
    });
    return msg;
}
function decodeSnapshot(msg){
    if(!msg.base){
        incomingBase={seq:msg.seq,map:new Map(msg.d.zombies.map(z=>[z.i,z]))};
    }else{
        if(incomingBase?.seq!==msg.base)return false;
        msg.d.zombies=msg.d.zombies.map(z=>({...incomingBase.map.get(z.i),...z}));
    }
    return true;
}
function broadcastFast(obj) {
    encodeSnapshot(obj);
    let raw = JSON.stringify(obj);
    Object.values(rtcHostFastDCs).forEach(dc => {
        if (dc && dc.readyState === 'open' && dc.bufferedAmount<32768) { try { dc.send(raw); } catch(e){} }
    });
}

function gatherIceWait(pc, candArr) {
    return new Promise(resolve => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        let tm = setTimeout(finish, 2000);
        pc.onicecandidate = ev => {
            if (ev.candidate) candArr.push(ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate);
            else { clearTimeout(tm); finish(); }
        };
    });
}

// Online V3.0. Presence uses local receipt times after the initial roster read.
let lastBannerWave=0,linkGeneration=0, hostId='', roster=new Map(), pings=new Map(), heartbeat=0;
let lastHostAt=0, lastRoomWrite=0, lastPlayerWrite=0, lastFastWrite=0;
let changingHost=false, ready=false, damageLedger={}, consumedDamage=0, latestRoom=null;
const roomRef=()=>db.collection('parties').doc(partyCode);
const memberRef=id=>roomRef().collection('players').doc(id);
const inviteCode=new URLSearchParams(location.search).get('party');
const validCode=s=>/^[A-HJ-NP-Z2-9]{5}$/.test(s);
function prepareJoin(){
    closeCodePad();
    const input=document.getElementById('party-code-input');
    input.value=validCode(inviteCode)?inviteCode:localStorage.lazyLastRoom||'';
    input.onkeydown=e=>{if(e.key==='Enter') joinOnlineParty()};
}
async function shareRoom(){
    const url=new URL(location.href); url.searchParams.set('party',partyCode);
    try {await navigator.clipboard.writeText(url.href); showNotif('Invite link copied','🔗')}
    catch {prompt('Copy your invite link',url.href)}
}
async function toggleReady(){
    const next=!ready;
    try {await memberRef(myPlayerId).update({ready:next,lastSeen:Date.now()}); ready=next; renderLobby()}
    catch {showNotif('Could not update ready status','⚠️')}
}
function renderLobby(){
    if(onlineMode||!partyCode)return;
    const list=document.getElementById('party-member-list');
    list.replaceChildren();
    roster.forEach((p,id)=>{
        const row=document.createElement('div'); row.className='party-member';
        const name=document.createElement('span'), status=document.createElement('strong');
        name.textContent=(p.platform||'🎮')+' '+p.name+(id===myPlayerId?' (you)':'');
        status.textContent=id===hostId?'👑 HOST':p.ready?'READY':'WAITING';
        status.style.color=id===hostId?'#92400e':p.ready?'#087f5b':'#64748b';
        row.append(name,status);
        if(partyIsHost && id!==myPlayerId){
            const kick=document.createElement('button'); kick.className='btn remove-member';
            kick.textContent='Remove'; kick.onclick=()=>{if(confirm('Remove '+p.name+' from this room?'))
                roomRef().update({removed:firebase.firestore.FieldValue.arrayUnion(id)}).catch(()=>showNotif('Could not remove player','⚠️'))};
            row.append(kick);
        }
        list.append(row);
    });
    const btn=document.getElementById('btn-start-party');
    btn.style.display=partyIsHost?'flex':'none';
    btn.disabled=[...partyRemoteIds].some(id=>!roster.get(id)?.ready);
    btn.innerText=btn.disabled?'Waiting for players…':'▶ Start Party Run';
    const rb=document.getElementById('ready-party');
    rb.style.display=partyIsHost?'none':'flex'; rb.innerText=ready?'✓ Ready • Undo':'Ready up';
    document.getElementById('party-wait-msg').style.display=partyIsHost?'none':'block';
}
function forgetPlayer(id){
    roster.delete(id); partyRemoteIds.delete(id); partyDraftAcks.delete(id);
    delete remoteReceiptTime[id]; delete remotePlayers[id]; delete remoteSim[id]; delete lastP2PPacketAt[id];
    const pc=rtcHostPCs[id]; delete rtcHostPCs[id]; delete rtcHostFastDCs[id]; delete rtcHostRelDCs[id]; delete rtcHandledOfferTs[id];
    pc?.close();
}
function linkHealth(){
    const now=Date.now(), ids=partyIsHost?[...partyRemoteIds]:[hostId];
    let direct=0, ms=0, stalled=false;
    for(const id of ids){
        const ping=pings.get(id);
        if(ping && now-ping.at<4500){direct++;ms=Math.max(ms,ping.ms)}
        if(now-(partyIsHost?remoteReceiptTime[id]:lastHostAt)>6000) stalled=true;
    }
    const label=stalled?'Reconnecting…':!ids.length?'Host':!direct?'Cloud':(direct===ids.length?'P2P':'Mixed')+' '+ms+' ms';
    const el=document.getElementById(onlineMode?'ui-party-pill':'party-status');
    if(!el)return;
    const value=(onlineMode&&players[0].dead?'Spectating · ':'')+(onlineMode?partyCode+' · '+(partyRemoteIds.size+1)+'P · ':'')+label;
    if(el.textContent!==value)el.textContent=value;
    el.style.color=stalled||ms>220?'#c92a2a':!direct||direct<ids.length||ms>110?'#92400e':'#087f5b';
}
function handleProbe(dc,id,msg){
    if(msg.t==='ping'){dc.send(JSON.stringify({t:'pong',at:msg.at}));return true}
    if(msg.t!=='pong')return false;
    pings.set(id,{at:Date.now(),ms:Math.max(0,Math.round(performance.now()-msg.at))});
    if(id===hostId)lastHostAt=Date.now();
    return true;
}
function presenceTick(){
    if(!partyCode||!partyRoomUnsub)return;
    const now=Date.now();
    const channels=partyIsHost?Object.values(rtcHostFastDCs):[rtcClientFastDC];
    for(const dc of channels)if(dc?.readyState==='open' && dc.bufferedAmount<65536)
        try{dc.send(JSON.stringify({t:'ping',at:performance.now()}))}catch{}
    if((!onlineMode||['DEAD','DYING','WIN','PAUSED'].includes(appState)) && now-heartbeat>5000){
        heartbeat=now; memberRef(myPlayerId).update({lastSeen:now}).catch(()=>{});
    }
    for(const id of partyRemoteIds)if(now-remoteReceiptTime[id]>30000){forgetPlayer(id);renderLobby()}
    if(!partyIsHost && now-lastHostAt>30000 && navigator.onLine!==false) claimHost();
    if(partyIsHost && onlineMode && appState==='DRAFT')checkOnlineDraftComplete();
    linkHealth();
}
setInterval(presenceTick,1500);
document.addEventListener('visibilitychange',()=>{
    if(!partyCode)return;
    if(document.hidden){checkpoint();return}
    lastPlayerWrite=lastRoomWrite=0; heartbeat=0;
    lastHostAt=Date.now(); presenceTick();
    if(onlineMode&&!partyIsHost&&!isP2POpen())initPeerLink(partyCode,false);
});
window.addEventListener('pagehide',()=>checkpoint());
let lastSaveAt=0;
function checkpoint(){
    if(!onlineMode||!['PLAY','DRAFT','COUNTDOWN'].includes(appState))return;
    lastSaveAt=Date.now();
    try{sessionStorage.lazyRun=JSON.stringify({code:partyCode,run:currentPartyRunId,p:players[0],inv:inventories[0],
        elapsed:performance.now()-runStartTime,damage:consumedDamage,event:lastProcessedEventId,
        draft:appState==='DRAFT'&&draftedFlags[0]?partyDraftWave:0})}catch{}
}
function restoreRun(){
    try{
        const s=JSON.parse(sessionStorage.lazyRun||'null');
        if(!s||s.code!==partyCode||s.run!==currentPartyRunId)return;
        Object.assign(players[0],s.p); inventories[0]=s.inv; runStartTime=performance.now()-s.elapsed;
        consumedDamage=s.damage; lastProcessedEventId=s.event;renderDrawer();checkAbilityUI();
        return s.draft;
    }catch{}
}
async function claimHost(){
    if(changingHost||!partyCode||partyIsHost)return;
    changingHost=true;
    const ref=roomRef(), old=hostId, code=partyCode;
    try{
        await db.runTransaction(async tx=>{
            const doc=await tx.get(ref);
            if(!doc.exists||partyCode!==code||doc.data().hostId!==old||Date.now()-lastHostAt<30000)return;
            const member=await tx.get(ref.collection('players').doc(old));
            if(member.exists && Date.now()-member.data().lastSeen<30000)return;
            tx.update(ref,{hostId:myPlayerId,updatedAt:Date.now()});
        });
    }catch{showNotif('Host unavailable • retrying','⚠️')}
    finally{changingHost=false}
}
function switchHost(id){
    hostId=id; partyIsHost=id===myPlayerId;lastHostAt=Date.now();
    lastRoomSeq=lastRoomDataTs=lastP2PSnapAt=0;
    if(hostCountdownTimer){clearInterval(hostCountdownTimer);hostCountdownTimer=null}
    if(partyIsHost && onlineMode){
        // The cloud backup includes distant enemies omitted from large direct snapshots.
        if(enemies.length>=220 && latestRoom?.wave===wave && latestRoom.zombies?.length>220){
            const seen=new Set(enemies.map(z=>z.id));
            for(const sz of latestRoom.zombies)if(!seen.has(sz.i)){
                const [c1,c2]=getZombieColors(sz.k,sz.t);
                enemies.push({id:sz.i,x:sz.x,y:sz.y,vx:sz.vx,vy:sz.vy,c1,c2,spd:sz.sp||1,dmgMult:sz.dm||1,
                    hp:sz.h,maxHp:sz.m,r:sz.r,tier:sz.k,type:sz.t,facing:sz.f,hit:0,atk:0,seed:sz.i%200,floatZ:0,summonCd:240});
            }
        }
        nextEnemyId=Math.max(nextEnemyId,...enemies.map(z=>z.id+1));
        nextOnlineEventId=lastProcessedEventId+1; onlineEvents=[];
        isSpawning=zombiesToSpawn>0;
        if(appState==='COUNTDOWN')startCountdown();
        if(appState==='DRAFT')roster.forEach(p=>{if(p.draftedWave===partyDraftWave&&p.draftRunId===currentPartyRunId)partyDraftAcks.add(p.id)});
    }
    initPeerLink(partyCode,partyIsHost);
    renderLobby();showNotif(partyIsHost?'You are now the host':'Host changed','👑');
}
function disconnectParty(){
    closeLiveMenu();
    const ref=partyCode&&db?roomRef():null;
    checkpoint();destroyPeer();partyRoomUnsub?.();partyPlayersUnsub?.();partyRoomUnsub=partyPlayersUnsub=null;
    if(ref){
        const successor=[...partyRemoteIds].sort()[0];
        if(partyIsHost){
            if(successor)ref.update({hostId:successor,updatedAt:Date.now()}).catch(()=>{});
            else ref.delete().catch(()=>{});
        }
        for(const col of ['players','rtc'])ref.collection(col).doc(myPlayerId).delete().catch(()=>{});
    }
    partyRemoteIds.clear();partyDraftAcks.clear();roster.clear();ready=false;hostId='';latestRoom=null;
    onlineMode=partyIsHost=false;partyCode='';remotePlayers={};remoteSim={};remoteReceiptTime={};lastP2PPacketAt={};
    playerWriteInFlight=roomWriteInFlight=false;
}

function destroyPeer() {
    linkGeneration++;pings.clear();incomingBase=outgoingBase=null;
    peerReady = false;
    if (rtcRetryTimer) { clearInterval(rtcRetryTimer); rtcRetryTimer = null; }
    if (rtcUnsub) { rtcUnsub(); rtcUnsub = null; }
    Object.values(rtcHostFastDCs).forEach(dc => { try { dc.close(); } catch(e){} });
    Object.values(rtcHostRelDCs).forEach(dc => { try { dc.close(); } catch(e){} });
    Object.values(rtcHostPCs).forEach(pc => { try { pc.close(); } catch(e){} });
    rtcHostFastDCs = {}; rtcHostRelDCs = {}; rtcHostPCs = {}; rtcHandledOfferTs = {};
    if (rtcClientFastDC) { try { rtcClientFastDC.close(); } catch(e){} rtcClientFastDC = null; }
    if (rtcClientRelDC) { try { rtcClientRelDC.close(); } catch(e){} rtcClientRelDC = null; }
    if (rtcClientPC) { try { rtcClientPC.close(); } catch(e){} rtcClientPC = null; }
}

function applyRemotePlayerPacket(d, fromP2P = false) {
    if (!d || !d.id || d.id === myPlayerId || latestRoom?.removed?.includes(d.id)) return;
    let prev = remotePlayers[d.id];
    if (!fromP2P && (Date.now() - (lastP2PPacketAt[d.id] || 0) < 300)) {
        if (prev && d.draftedWave > (prev.draftedWave || 0)) prev.draftedWave = d.draftedWave;
        return;
    }
    if (d.seq && prev?.seq && d.seq <= prev.seq && d.session===prev.session) return;
    if (!fromP2P && prev && d.lastSeen && prev.lastSeen && d.lastSeen < prev.lastSeen) return;
    if (fromP2P) {
        lastP2PPacketAt[d.id]=Date.now();
        if(!partyIsHost && !partyRemoteIds.has(d.id) && !latestRoom?.removed?.includes(d.id))partyRemoteIds.add(d.id);
    }
    remoteReceiptTime[d.id] = Date.now();
    let farJump = prev && prev.renderX !== undefined && Math.hypot((d.x || 0) - prev.renderX, (d.y || 0) - prev.renderY) > 420;
    d.renderX = (!farJump && prev && prev.renderX !== undefined) ? prev.renderX : (d.x || ARENA_W/2);
    d.renderY = (!farJump && prev && prev.renderY !== undefined) ? prev.renderY : (d.y || ARENA_H/2);
    d.renderRot = prev && prev.renderRot !== undefined ? prev.renderRot : (d.rot || 0);
    d.tx = d.x; d.ty = d.y; d.extrapTicks = 0;
    d.arrived=performance.now();d.direct=fromP2P;
    if (d.kit) {d.kit=packPlayerKit(d.kit);Object.assign(d,d.kit)}
    remotePlayers[d.id] = d;
}

async function initPeerLink(code, isHost) {
    destroyPeer();
    if (!db || !code || typeof RTCPeerConnection === 'undefined') return;
    const generation=linkGeneration;
    let iceServers;
    try {
        iceServers = await getTurnIceServers();
        console.info("TURN ICE configuration loaded");
    } catch (e) {
        console.warn("TURN unavailable; falling back to public STUN:", e);
        iceServers = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun2.l.google.com:19302' }];
    }
    // Preserve public STUN as fallback if the TURN service response omitted it.
    if(generation!==linkGeneration||code!==partyCode)return;
    const iceCfg = { iceServers: iceServers };
    const rtcCol = db.collection('parties').doc(code).collection('rtc');

    if (isHost) {
        rtcUnsub = rtcCol.onSnapshot(snap => {
            snap.forEach(async doc => {
                if (generation!==linkGeneration || doc.id === myPlayerId || latestRoom?.removed?.includes(doc.id)) return;
                let d = doc.data();
                if (!d || !d.offer || !d.ts || rtcHandledOfferTs[doc.id] === d.ts) return;
                rtcHandledOfferTs[doc.id] = d.ts;
                if (rtcHostPCs[doc.id]) { try { rtcHostPCs[doc.id].close(); } catch(e){} }
                let pc = new RTCPeerConnection(iceCfg);
                rtcHostPCs[doc.id] = pc;
                let hostCands = [];
                let gathered = gatherIceWait(pc, hostCands);

                pc.ondatachannel = ev => { if(rtcHostPCs[doc.id]!==pc)return;
                    let ch = ev.channel;
                    if (ch.label === 'fast') {
                        rtcHostFastDCs[doc.id] = ch;
                        ch.onopen = () => { peerReady = true; updateUI(); };
                        ch.onclose = () => { peerReady = isP2POpen(); updateUI(); };
                        ch.onmessage = m => {
                            try {
                                if(rtcHostPCs[doc.id]!==pc)return;
                                let msg = JSON.parse(m.data);
                                if(handleProbe(ch,doc.id,msg))return;
                                if(!partyRemoteIds.has(doc.id)||msg.d?.id!==doc.id||msg.run!==currentPartyRunId)return;
                                if(msg.t==='move')receiveMotion(msg.d,true);
                                if(msg.t==='p'){
                                    applyRemotePlayerPacket(msg.d,true);
                                    if(remotePlayers[doc.id]===msg.d)relayMotion(motionFields(msg.d));
                                }
                            } catch(e){}
                        };
                    } else {
                        rtcHostRelDCs[doc.id] = ch;
                        ch.onmessage = m => {
                            try {
                                if(rtcHostPCs[doc.id]!==pc)return;
                                let msg = JSON.parse(m.data);
                                if(handleProbe(ch,doc.id,msg))return;
                                if (msg.t === 'draft' && msg.id===doc.id && partyRemoteIds.has(msg.id) &&
                                    appState === 'DRAFT' &&
                                    String(msg.runId) === String(currentPartyRunId) &&
                                    Number(msg.w) === Number(partyDraftWave)) {
                                    partyDraftAcks.add(msg.id);
                                    checkOnlineDraftComplete();
                                }
                            } catch(e){}
                        };
                    }
                };

                try {
                    await pc.setRemoteDescription(new RTCSessionDescription(d.offer));
                    if (Array.isArray(d.clientCands)) {
                        for (let c of d.clientCands) { try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch(e){} }
                    }
                    let ans = await pc.createAnswer();
                    await pc.setLocalDescription(ans);
                    await gathered;
                    if(rtcHostPCs[doc.id]!==pc)return;
                    await rtcCol.doc(doc.id).set({ answer: { type: ans.type, sdp: ans.sdp }, hostCands, ansTs: d.ts }, { merge: true });
                } catch(e){}
            });
        });
    } else {
        let lastAttemptAt = 0;
        const attemptClientConnect = async () => {
            if (generation!==linkGeneration || !partyCode) return;
            lastAttemptAt = Date.now();
            if (rtcUnsub) { rtcUnsub(); rtcUnsub = null; }
            if (rtcClientFastDC) { try { rtcClientFastDC.close(); } catch(e){} }
            if (rtcClientRelDC) { try { rtcClientRelDC.close(); } catch(e){} }
            if (rtcClientPC) { try { rtcClientPC.close(); } catch(e){} }

            let pc = new RTCPeerConnection(iceCfg);
            rtcClientPC = pc;
            let fastDC = pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 });
            let relDC = pc.createDataChannel('rel', { ordered: true });
            rtcClientFastDC = fastDC; rtcClientRelDC = relDC;

            fastDC.onopen = () => { peerReady = true; showNotif("P2P Turbo Sync Active!", "⚡", "normal"); updateUI(); };
            fastDC.onclose = () => { peerReady = false; updateUI(); };
            fastDC.onerror = () => { peerReady = false; updateUI(); };
            fastDC.onmessage = m => {
                try {
                    let msg = JSON.parse(m.data);
                    if(pc!==rtcClientPC||handleProbe(fastDC,hostId,msg))return;
                    if(msg.t==='move' && onlineMode && msg.run===currentPartyRunId){receiveMotion(msg.d,false);return}
                    if (msg.t === 'snap' && msg.d && onlineMode && !partyIsHost) {
                        if(msg.d.runId!==currentPartyRunId)return;
                        lastHostAt=Date.now();
                        if (msg.seq && msg.seq <= lastRoomSeq) return;
                        if(!decodeSnapshot(msg)){
                            // A lost zombie baseline must not stall teammates.
                            msg.d.peers?.forEach(p=>applyRemotePlayerPacket(p,true));return;
                        }
                        if (msg.seq) lastRoomSeq = msg.seq;
                        lastP2PSnapAt = Date.now();

                        if (Array.isArray(msg.d.peers)) msg.d.peers.forEach(p => applyRemotePlayerPacket(p, true));
                        syncClientFromHostRoom(msg.d);
                    }
                } catch(e){}
            };

            let clientCands = [], gathered = gatherIceWait(pc, clientCands);
            let myOfferTs = Date.now(), answerApplied = false;

            rtcUnsub = rtcCol.doc(myPlayerId).onSnapshot(async doc => {
                if (!doc.exists || answerApplied) return;
                let d = doc.data();
                if (d.answer && d.ansTs === myOfferTs) {
                    answerApplied = true;
                    try {
                        await pc.setRemoteDescription(new RTCSessionDescription(d.answer));
                        if (Array.isArray(d.hostCands)) {
                            for (let c of d.hostCands) { try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch(e){} }
                        }
                    } catch(e){}
                }
            });

            try {
                let offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                await gathered;
                if(rtcClientPC!==pc)return;
                await rtcCol.doc(myPlayerId).set({ offer: { type: offer.type, sdp: offer.sdp }, clientCands, ts: myOfferTs });
            } catch(e){}
        };

        attemptClientConnect();
        rtcRetryTimer = setInterval(() => {
            if (!partyCode) { clearInterval(rtcRetryTimer); rtcRetryTimer = null; return; }
            if ((!isP2POpen() || Date.now()-(pings.get(hostId)?.at||0)>7000) && (Date.now()-lastAttemptAt>10000)) attemptClientConnect();
        }, 3000);
    }
}

async function createOnlineParty() {
    if(!db) return;
    hostId=myPlayerId;partyCode = genRoomCode(); partyIsHost = true; remotePlayers = {}; remoteSim = {}; remoteReceiptTime = {};
    lastP2PSnapAt=0;lastP2PPacketAt = {}; lastRoomDataTs = 0; lastRoomSeq = 0; roomNetSeq = 0; myNetSeq = 0;
    currentPartyRunId = Date.now();
    let myName = localStorage.getItem('lazyName') || 'Player 1';
    try {
        await db.collection('parties').doc(partyCode).set({
            hostId: myPlayerId, state: 'LOBBY', runId: currentPartyRunId, wave: 1, kills: 0, luckKills: 0, luckTier: 0, endlessMode: false,
            countdownVal: 5, waveMod: { id: 'standard', label: 'STANDARD WAVE', icon: '🌊', color: '#1971c2' },
            zombies: [], medkits: [], events: [], draftedWave: 0, createdAt: Date.now(), updatedAt: Date.now()
        });
        await db.collection('parties').doc(partyCode).collection('players').doc(myPlayerId).set({
            id: myPlayerId, name: myName, platform: detectMyPlatform(), host: true,
            x: ARENA_W/2, y: ARENA_H/2, vx: 0, vy: 0, hp: 100, maxHp: 100, dead: false, lastSeen: Date.now(), draftedWave: 0
        });
        openPartyLobbyUI();
    } catch(e) { alert("Failed to create party room."); }
}

async function joinOnlineParty() {
    if(!db) return;
    let inp = document.getElementById('party-code-input'), code = (inp ? inp.value : '').trim().toUpperCase();
    if (!validCode(code)) { alert("Enter a valid room code."); return; }
    try {
        let doc = await db.collection('parties').doc(code).get();
        if (!doc.exists) { alert("Room not found!"); return; }
        let room = doc.data();
        if(room.removed?.includes(myPlayerId)){alert('You were removed from this room.');return}
        hostId=room.hostId;
        if (room.state === 'DEAD' || room.state === 'WIN') { alert("That match has already ended."); return; }
        let playersSnap = await db.collection('parties').doc(code).collection('players').get();
        let activeOthers = 0;
        playersSnap.forEach(pDoc => {
            let pd = pDoc.data();
            if (!room.removed?.includes(pDoc.id) && pDoc.id !== myPlayerId && (Date.now() - (pd.lastSeen || 0) < 45000)) activeOthers++;
        });
        if (activeOthers >= 4) { alert("Room Full (4/4)!"); return; }
        partyCode = code; partyIsHost = (room.hostId === myPlayerId); remotePlayers = {}; remoteSim = {}; remoteReceiptTime = {};
        lastP2PSnapAt=0;lastP2PPacketAt = {}; lastRoomDataTs = 0; lastRoomSeq = 0; myNetSeq = 0;
        currentPartyRunId = room.runId || 0;
        let myName = localStorage.getItem('lazyName') || 'Player';
        await db.collection('parties').doc(partyCode).collection('players').doc(myPlayerId).set({
            id: myPlayerId, name: myName, platform: detectMyPlatform(), host: partyIsHost,ready:false,
            x: ARENA_W/2 + (Math.random()-0.5)*80, y: ARENA_H/2 + (Math.random()-0.5)*80,
            vx: 0, vy: 0, hp: 100, maxHp: 100, dead: false, lastSeen: Date.now(), draftedWave: room.draftedWave || 0
        });
        if (room.state === 'COUNTDOWN' || room.state === 'PLAY' || room.state === 'DRAFT') {
            onlineMode = true; coopMode = false; localPlayerCount = 1; endlessMode = !!room.endlessMode;
            document.getElementById('party-overlay').style.display = 'none';
            let mm = document.getElementById('main-menu'); if(mm) { mm.style.opacity = '0'; mm.style.pointerEvents = 'none'; }
            subscribeToParty();
            initPeerLink(partyCode, partyIsHost);
            launchGame(false);
            const picked=restoreRun();
            syncClientFromHostRoom(room);
            if(picked&&appState==='DRAFT'&&picked===partyDraftWave){
                draftedFlags[0]=true;document.getElementById('draft-split-container').textContent='Ready • waiting for teammates';
                memberRef(myPlayerId).update({draftRunId:currentPartyRunId,draftedWave:picked});
            }
            if(partyIsHost){latestRoom=room;switchHost(hostId)}
        } else {
            openPartyLobbyUI();
        }
    } catch(e) { alert("Could not join room."); }
}

function openPartyLobbyUI() {
    document.getElementById('party-setup-view').style.display = 'none';
    document.getElementById('party-lobby-view').style.display = 'block';
    document.getElementById('party-room-code-display').innerText = partyCode;
    document.getElementById('btn-start-party').style.display = partyIsHost ? 'flex' : 'none';
    document.getElementById('party-wait-msg').style.display = partyIsHost ? 'none' : 'block';
    subscribeToParty();
    initPeerLink(partyCode, partyIsHost);
}

function subscribeToParty() {
    partyRoomUnsub?.(); partyPlayersUnsub?.();
    const code=partyCode,ref=roomRef();
    localStorage.lazyLastRoom=code; lastHostAt=Date.now(); heartbeat=0;
    let first=true;
    const failed=e=>{console.warn(e);if(code===partyCode){leaveOnlineParty();alert('Party sync stopped. Try joining again.')}};
    partyPlayersUnsub=ref.collection('players').onSnapshot(snap=>{
        if(code!==partyCode)return;
        const now=Date.now();
        for(const ch of snap.docChanges()){
            const id=ch.doc.id,p=ch.doc.data();
            if(ch.type==='removed'||latestRoom?.removed?.includes(id)){forgetPlayer(id);continue}
            if(p.id!==id||(id!==myPlayerId&&first&&now-p.lastSeen>30000))continue;
            roster.set(id,{...p});
            if(id===myPlayerId)continue;
            if(id===hostId)lastHostAt=now;
            partyRemoteIds.add(id);remoteReceiptTime[id]=now;
            if(partyIsHost&&appState==='DRAFT'&&p.draftRunId===currentPartyRunId&&p.draftedWave===partyDraftWave)partyDraftAcks.add(id);
            applyRemotePlayerPacket(p,false);
        }
        first=false;renderLobby();
        if(onlineMode){checkOnlineDraftComplete();updateUI()}
    },failed);
    partyRoomUnsub=ref.onSnapshot(doc=>{
        if(code!==partyCode)return;
        if(!doc.exists){if(!doc.metadata?.fromCache){leaveOnlineParty();alert('Room closed.')}return}
        const d=doc.data();
        if(d.removed?.includes(myPlayerId)){leaveOnlineParty();alert('The host removed you from this room.');return}
        for(const id of d.removed||[])if(roster.has(id))forgetPlayer(id);
        latestRoom=d;
        if(hostId!==d.hostId)switchHost(d.hostId);
        if(!onlineMode)renderLobby();
        if(partyIsHost)return;
        if(!doc.metadata?.fromCache)lastHostAt=Date.now();
        if(['COUNTDOWN','PLAY','DRAFT'].includes(d.state)&&(!onlineMode||d.runId>currentPartyRunId)){
            onlineMode=true;coopMode=false;localPlayerCount=1;endlessMode=!!d.endlessMode;
            currentPartyRunId=d.runId;lastRoomDataTs=lastRoomSeq=0;
            document.getElementById('party-overlay').style.display='none';
            const mm=document.getElementById('main-menu');mm.style.opacity='0';mm.style.pointerEvents='none';
            launchGame(false);syncClientFromHostRoom(d);return;
        }
        if(onlineMode&&d.runId===currentPartyRunId&&(!isP2POpen()||Date.now()-lastP2PSnapAt>600||d.state!==appState))syncClientFromHostRoom(d);
    },failed);
}

async function hostStartPartyGame() {
    if (!db || !partyCode || !partyIsHost || (!onlineMode&&document.getElementById('btn-start-party').disabled)) return;
    onlineMode = true; coopMode = false; localPlayerCount = 1;
    currentPartyRunId = Date.now();
    onlineEvents = []; nextOnlineEventId = 1; lastProcessedEventId = 0; lastRoomDataTs = 0; lastRoomSeq = 0;
    document.getElementById('party-overlay').style.display = 'none';
    let mm = document.getElementById('main-menu'); if(mm) { mm.style.opacity = '0'; mm.style.pointerEvents = 'none'; }
    try { await roomRef().update({
        damageLedger:{}, relay:[], pending:0, state: 'COUNTDOWN', runId: currentPartyRunId, wave: 1, kills: 0, luckKills: 0, luckTier: 0,
        countdownVal: 5, zombies: [], medkits: [], events: [], draftedWave: 0, updatedAt: Date.now()
    }) } catch {leaveOnlineParty();alert('Could not start the match.');return}
    if(partyCode&&partyIsHost)launchGame(false);
}

function leaveOnlineParty(){ closeCodePad();disconnectParty();
    closeOverlay('party-overlay');
    if(appState !== 'MENU'||document.getElementById('main-menu').style.opacity==='0') returnToMenu(); else document.getElementById('mode-overlay').style.display = 'flex';
}

function syncClientFromHostRoom(d) {
    if(d.updatedAt && d.updatedAt<lastRoomDataTs)return;
    if(['DEAD','DYING','WIN'].includes(appState)&&['PLAY','COUNTDOWN','DRAFT'].includes(d.state))return;
    if(!partyIsHost && Array.isArray(d.relay)){
        for(const sample of d.relay){
            if(Date.now()-(lastP2PPacketAt[sample.id]||0)<=300)continue;
            const rp=remotePlayers[sample.id];
            if(rp&&!rp.session)rp.session=sample.session;
            receiveMotion(sample,false,false);
        }
    }
    if(d.pending!==undefined)zombiesToSpawn=d.pending;
    if(d.damageLedger){
        damageLedger=d.damageLedger;
        const total=damageLedger[myPlayerId]||0,me=players[0];
        if(total>consumedDamage&&!me.dead){
            me.hp=Math.max(0,me.hp-(total-consumedDamage));me.hitFlash=5;screenShake=.8;
            if(me.hp<=0){me.dead=true;playSFX('crack')}
        }
        consumedDamage=Math.max(consumedDamage,total);
    }
    if (d.updatedAt) lastRoomDataTs = d.updatedAt;
    if (d.waveMod) waveModifier = d.waveMod;
    if (d.wave && d.wave !== wave) { wave = d.wave; updateUI(); }
    if (typeof d.kills === 'number') {
        if (d.kills > lastSyncedKills) {
            let dk = d.kills - lastSyncedKills;

            combo += dk; comboTimer = 120;
            if (combo >= 15 && combo - dk < 15) showNotif("⚡ OVERDRIVE ENGAGED!", "⚡", "normal");
        }
        kills = d.kills; lastSyncedKills = d.kills;
    }
    if (typeof d.luckTier === 'number') luckTier = d.luckTier;
    if (typeof d.luckKills === 'number') { luckKills = d.luckKills; updateLuckBarUI(); }
    if (Array.isArray(d.medkits)) medkits = d.medkits;

    if (Array.isArray(d.events)) {
        d.events.forEach(ev => {
            if (ev.id <= lastProcessedEventId) return;
            lastProcessedEventId = ev.id;
            if (ev.ty === 'sw') { shockwaves.push({ x: ev.x, y: ev.y, r: 10, maxR: ev.r || 160, color: ev.c || '#38bdf8', life: 1 }); }
            else if (ev.ty === 'bh') { blackHoles.push({ x: ev.x, y: ev.y, vx: ev.vx||0, vy: ev.vy||0, travel: 22, r: ev.r||24, pullR: ev.p||185, life: 150 }); playSFX('bh'); }
            else if (ev.ty === 'sr') { shadowRings.push({ x: ev.x, y: ev.y, r: ev.r||165, life: 200, zapTick: 0, dmg: 0 }); }
            else if (ev.ty === 'lt') { spawnLightning(ev.x, ev.y, ev.x2, ev.y2, ev.c || '#ffff00'); }
            else if (ev.ty === 'pr') { prismBeams.push({ x: ev.x, y: ev.y, ex: ev.x2, ey: ev.y2, life: 16 }); }
            else if (ev.ty === 'boo') { booFlashTimer = 18; let bf = document.getElementById('boo-flash'); if(bf) bf.style.display = 'flex'; playSFX('boo'); shockwaves.push({ x: ev.x, y: ev.y, r: 15, maxR: ev.r||260, color: '#cc5de8', life: 1 }); }
            else if(ev.ty==='chill'&&ev.o===myPlayerId)players[0].chilled=90;
            else if (ev.ty === 'heal' && ev.o === myPlayerId && !players[0].dead) {
                let amt = ev.r || 25;
                players[0].hp = Math.min(players[0].maxHp, players[0].hp + amt);
                spawnJuice(players[0].x, players[0].y, '#4ade80', 10);
                spawnDmg(players[0].x, players[0].y, `+${Math.round(amt)}`);
                playSFX('medkit'); updateUI();
            }
        });
    }

    if (Array.isArray(d.zombies)) {
        let prevMap = new Map();
        for (let i = 0; i < enemies.length; i++) prevMap.set(enemies[i].id, enemies[i]);
        let nextEnemies = [];
        for (let i = 0; i < d.zombies.length; i++) {
            let sz = d.zombies[i], old = prevMap.get(sz.i);
            const smooth=old&&Math.hypot(old.x-sz.x,old.y-sz.y)<360;
            let rx = smooth ? old.x : sz.x, ry = smooth ? old.y : sz.y;
            if (old && sz.h < old.hp) {
                spawnDmg(rx, ry, Math.round(old.hp - sz.h));
                spawnJuice(rx, ry, '#fff', 2); playSFX('hit');
            }
            let cols = getZombieColors(sz.k || 'green', sz.t || 'normal');
            nextEnemies.push({
                id: sz.i, spd:sz.sp||1,dmgMult:sz.dm||1,summonCd:240,x: rx, y: ry, tx: sz.x, ty: sz.y, vx: sz.vx || 0, vy: sz.vy || 0, extrapTicks: 0,
                r: sz.r || 14, hp: sz.h, maxHp: sz.m, facing: sz.f || 0, tf: sz.f || 0,
                type: sz.t || 'normal', tier: sz.k || 'green', c1: cols[0], c2: cols[1],
                floatZ: old ? old.floatZ : (sz.z || 0), tz: sz.z || 0,
                freeze: (sz.s & 1) ? 20 : 0, burn: (sz.s & 2) ? 20 : 0, slow: (sz.s & 4) ? 20 : 0, scared: (sz.s & 8) ? 20 : 0,
                hit: (old && sz.h < old.hp) ? 8 : (old ? Math.max(0, old.hit - 1) : 0), atk: old ? old.atk : 0, seed: (sz.i % 200), dead: false
            });
        }
        enemies = nextEnemies;
    }

    // A new draft can begin while the client is already in DRAFT (for example,
    // a Lucky Draft immediately following a normal draft). Re-open the UI when
    // either the draft wave OR its type changes, not only when appState changes.
    let incomingDraftWave = Number(d.draftWave || wave);
    let incomingDraftIsLucky = d.draftType === 'LUCKY';
    if (d.state === 'DRAFT' && (
        appState !== 'DRAFT' ||
        Number(partyDraftWave) !== incomingDraftWave ||
        isLuckyDraft !== incomingDraftIsLucky
    )) {
        partyDraftWave = incomingDraftWave;
        if (incomingDraftIsLucky) openLuckyDraftUI(); else showDraft();
    } else if (d.state === 'COUNTDOWN') {
        if (appState === 'DRAFT') forceClearDraftUI();
        if (appState !== 'COUNTDOWN') { appState = 'COUNTDOWN'; clearProjectiles(); }
        let c = typeof d.countdownVal === 'number' ? d.countdownVal : 5;
        if (c !== onlineCountdownVal || lastBannerWave!==wave) {
            lastBannerWave=wave;onlineCountdownVal = c;
            if (c > 0) showNotif(waveModifier.id === 'standard' ? `Wave ${wave} in ${c}...` : `${waveModifier.label} (${c})`, waveModifier.icon, "normal", true);
            else showNotif(`FIGHT!`, "🔥", "urgent", false);
        }
    } else if (d.state === 'PLAY' && appState !== 'PLAY') {
        if (appState === 'DRAFT') forceClearDraftUI();
        appState = 'PLAY'; showNotif(`FIGHT!`, "🔥", "urgent", false);
    } else if (d.state === 'WIN' && appState !== 'WIN') {
        triggerWin();
    } else if (d.state === 'DEAD' && appState !== 'DEAD' && appState !== 'DYING') {
        triggerDeath();
    }
    updateUI();
}

const netSession=Date.now();
function buildLocalPlayerNetPacket() {
    let p = players[0];
    return {
        id: myPlayerId, seq: ++myNetSeq, session:netSession, armor:p.armor||0, name: localStorage.getItem('lazyName') || 'Player', platform: detectMyPlatform(), host: partyIsHost,
        x: Math.round(p.x), y: Math.round(p.y), vx: +p.vx.toFixed(2), vy: +p.vy.toFixed(2),
        hp: Math.round(p.hp), maxHp: Math.round(p.maxHp), facing: +p.facing.toFixed(2), rot: +p.rot.toFixed(2), rotSpd: +p.rotSpd.toFixed(3),
        dead: p.dead, radius: p.radius, speed: +p.speed.toFixed(2), damage: Math.round(p.damage), count: p.count, orbit: p.orbit, len: p.len, wid: p.wid,
        swordTier: p.swordTier, knockback: p.knockback, shadowMode: p.shadowMode > 0 ? 1 : 0,
        barrierRadius: Math.round(p.barrierRadius), barrierColor: p.barrierColor,
        shrine: p.shrine && p.shrine.active ? { active: true, x: Math.round(p.shrine.x), y: Math.round(p.shrine.y) } : { active: false },
        kit: packPlayerKit(p),
        lastSeen: Date.now()
    };
}

function buildHostRoomNetPacket(includePeers) {
    let sortedZ=enemies;
    if(includePeers&&enemies.length>220){
        const targets=[players[0],...Object.values(remotePlayers)];
        sortedZ=enemies.map(z=>({z,d:Math.min(...targets.map(p=>(p.x-z.x)**2+(p.y-z.y)**2))})).sort((a,b)=>a.d-b.d).slice(0,220).map(v=>v.z);
    }
    let zSnap = sortedZ.map(z => ({
        i: z.id || 1,sp:+(z.spd||1).toFixed(3),dm:z.dmgMult||1, x: Math.round(z.x), y: Math.round(z.y), vx: +(z.vx || 0).toFixed(2), vy: +(z.vy || 0).toFixed(2),
        r: Math.round(z.r || 14), h: Math.round(z.hp), m: Math.round(z.maxHp),
        f: +(z.facing || 0).toFixed(2), t: z.type || 'normal', k: z.tier || 'green', z: Math.round(z.floatZ || 0),
        s: (z.freeze>0?1:0) | (z.burn>0?2:0) | (z.slow>0?4:0) | (z.scared>0?8:0)
    }));
    let pkt = {
        state: appState, runId: currentPartyRunId, wave: wave, kills: kills, luckKills: luckKills, luckTier: luckTier,
        damageLedger,pending:zombiesToSpawn,draftType:isLuckyDraft?'LUCKY':'WAVE',draftWave:partyDraftWave,endlessMode,
        countdownVal: onlineCountdownVal, waveMod: waveModifier, zombies: zSnap, medkits: medkits.slice(0, 14), events: onlineEvents, updatedAt: Date.now()
    };
    // A direct guest writes its own cloud document infrequently. Relay its movement
    // in the existing room write so cloud-only guests can see it between heartbeats.
    if(!includePeers){
        pkt.relay=Object.values(remotePlayers)
            .filter(p=>p.session&&p.seq&&Date.now()-lastP2PPacketAt[p.id]<900)
            .map(motionFields);
    }
    if (includePeers) {
        pkt.peers = [buildLocalPlayerNetPacket(), ...Object.values(remotePlayers).map(rp => ({
            id: rp.id, session:rp.session,lastSeen:rp.lastSeen, seq: rp.seq || 0, name: rp.name, platform: rp.platform, host: rp.host,
            x: Math.round(rp.x), y: Math.round(rp.y), vx: rp.vx || 0, vy: rp.vy || 0,
            hp: Math.round(rp.hp ?? 100), maxHp: Math.round(rp.maxHp || 100), facing: rp.facing || 0, rot: rp.rot || 0, rotSpd: rp.rotSpd || 0.08,
            dead: !!rp.dead, radius: rp.radius || 18, damage: rp.damage || 25, count: rp.count || 1, orbit: rp.orbit || 35, len: rp.len || 30, wid: rp.wid || 8,
            swordTier: rp.swordTier || 0, shadowMode: rp.shadowMode || 0, barrierRadius: rp.barrierRadius || 38, barrierColor: rp.barrierColor || '#339af0',
            shrine: rp.shrine, kit: rp.kit, draftedWave: rp.draftedWave || 0
        }))];
    }
    return pkt;
}

// Compact movement packets use the same sequence space as full player updates.
let lastMotion=0,lastVX=0,lastVY=0;
function rememberVelocity(now){
    lastMotion=now;lastVX=players[0].vx;lastVY=players[0].vy;
}
function motionFields(p){
    return {id:p.id,session:p.session,seq:p.seq,x:Math.round(p.x),y:Math.round(p.y),
        vx:p.vx,vy:p.vy,facing:+(p.facing||0).toFixed(2),rot:+(p.rot||0).toFixed(2)};
}
function relayMotion(d){
    const raw=JSON.stringify({t:'move',run:currentPartyRunId,d});
    for(const [id,ch] of Object.entries(rtcHostFastDCs)){
        if(id!==d.id&&ch?.readyState==='open'&&ch.bufferedAmount<8192){
            try{ch.send(raw)}catch{}
        }
    }
}
function sendMotion(now){
    const p=players[0];
    if(p.dead||now-lastMotion<14||(!p.vx&&!p.vy&&!lastVX&&!lastVY))return;
    rememberVelocity(now);
    const d=motionFields(p);
    d.session=netSession;d.seq=++myNetSeq;d.id=myPlayerId;
    if(partyIsHost)relayMotion(d);
    else sendFastToHost({t:'move',run:currentPartyRunId,d});
}
function receiveMotion(d,forward,direct=true){
    const rp=remotePlayers[d?.id];
    if(!rp||!d.session||rp.session!==d.session||d.seq<=rp.seq||
        ![d.x,d.y,d.vx,d.vy,d.facing,d.rot,d.seq].every(Number.isFinite))return;
    const fields=motionFields(d);
    if(Math.hypot(rp.renderX-d.x,rp.renderY-d.y)>420){rp.renderX=d.x;rp.renderY=d.y}
    Object.assign(rp,fields,{arrived:performance.now(),direct});
    if(direct)lastP2PPacketAt[d.id]=Date.now();
    remoteReceiptTime[d.id]=Date.now();
    if(forward)relayMotion(fields);
}
function smoothPlayer(p,now){
    const probe=pings.get(partyIsHost?p.id:hostId);
    const halfRTT=p.direct&&probe&&Date.now()-probe.at<4500?Math.min(75,probe.ms*.5):0;
    const age=Math.max(0,now-(p.arrived??now));
    const ticks=p.dead?0:Math.min(p.direct?6:13,(age+halfRTT)*.06+0.7);
    const blend=p.direct ? .64 : .36;
    const x=Math.max(18,Math.min(ARENA_W-18,p.x+(p.vx||0)*ticks));
    const y=Math.max(18,Math.min(ARENA_H-18,p.y+(p.vy||0)*ticks));
    p.renderX+=(x-p.renderX)*blend;p.renderY+=(y-p.renderY)*blend;
    const spin=p.rotSpd||.08;
    p.renderRot+=p.dead?0:spin;
    const diff=(p.rot||0)+spin*ticks-p.renderRot;
    p.renderRot+=Math.atan2(Math.sin(diff),Math.cos(diff))*.23;
}

function syncOnlineTick() {
    if(!onlineMode||!partyCode)return;
    const now=Date.now(), ids=[...partyRemoteIds];
    const allDirect=partyIsHost?ids.length>0&&ids.every(id=>rtcHostFastDCs[id]?.readyState==='open'&&now-lastP2PPacketAt[id]<900)
        :isP2POpen()&&now-lastP2PSnapAt<900;
    if(now-lastSaveAt>2000)checkpoint();
    const fullDue=now-lastFastWrite>=(appState==='DRAFT'?250:partyIsHost?(enemies.length>140?48:31):100);
    if(isP2POpen()&&!fullDue&&appState!=='DRAFT')sendMotion(now);
    if(isP2POpen()&&fullDue){
        rememberVelocity(now);
        lastFastWrite=now;
        if(partyIsHost)broadcastFast({t:'snap',seq:++roomNetSeq,d:buildHostRoomNetPacket(true)});
        else sendFastToHost({t:'p',run:currentPartyRunId,d:buildLocalPlayerNetPacket()});
    }
    if(!db)return;
    const interval=allDirect?2500:appState==='DRAFT'?1000:200;
    if(now-lastPlayerWrite>=interval&&!playerWriteInFlight){
        lastPlayerWrite=now;playerWriteInFlight=true;
        memberRef(myPlayerId).set(buildLocalPlayerNetPacket(),{merge:true}).catch(console.warn).finally(()=>playerWriteInFlight=false);
    }
    if(partyIsHost&&now-lastRoomWrite>=(allDirect?2000:appState==='DRAFT'?1000:230)&&!roomWriteInFlight){
        lastRoomWrite=now;roomWriteInFlight=true;
        roomRef().update(buildHostRoomNetPacket(false)).catch(console.warn).finally(()=>roomWriteInFlight=false);
    }
}

function closeOverlay(id) { let el = document.getElementById(id); if(el) el.style.display = 'none'; clearGamepadFocus(); }
function promptAdminUpdate() { let code = prompt("Enter Creator Code:"); if (code === "0313") { let newText = prompt("Enter new update patch notes:"); if (newText) { localStorage.setItem('lazyUpdateStr_v300', newText); renderPatchNotes(); } } else if (code !== null) alert("Incorrect Creator Code."); }
function clearGamepadFocus() { document.querySelectorAll('.gamepad-focus').forEach(el => el.classList.remove('gamepad-focus')); }
function showNotif(text, icon, type = "normal", keepOpen = false) { const banner = document.getElementById('notif-banner'); if(!banner) return; document.getElementById('notif-icon').innerText = icon; document.getElementById('notif-text').innerText = text; banner.className = 'banner active'; if(type === "urgent") banner.classList.add('urgent'); if(notifTimer) clearTimeout(notifTimer); if(!keepOpen) notifTimer = setTimeout(() => banner.className = 'banner', 3000); }
function hideNotif() { let nb = document.getElementById('notif-banner'); if(nb) nb.className = 'banner'; }
function showAdminChat(msg) { let box = document.getElementById('admin-chat-box'); if(box) { let amsg = document.getElementById('admin-chat-msg'); if(amsg) amsg.innerText = msg; box.style.display = 'block'; if(adminChatTimer) clearTimeout(adminChatTimer); adminChatTimer = setTimeout(() => { box.style.display = 'none'; }, 6000); } }

function checkAbilityUI() {
    let p = players[0], b1 = document.getElementById('ability-btn-p1'), s1 = document.getElementById('shrine-btn-p1');
    if(b1) b1.style.display = (p.whisperTier > 0 && !p.dead && appState !== 'MENU') ? 'block' : 'none';
    if(s1) {
        if(p.luckyWhisper && !p.dead && appState !== 'MENU') {
            s1.style.display = 'block';
            if(!p.shrine) p.shrine = { active: false, x: 0, y: 0, cooldown: 0 };
            s1.innerText = p.shrine.active ? '⛩️ Teleport Shrine (LB)' : (p.shrine.cooldown > 0 ? `⛩️ Shrine (${Math.ceil(p.shrine.cooldown/60)}s)` : '⛩️ Place Shrine (LB)');
        } else s1.style.display = 'none';
    }
}

function triggerLuckyShrine(p) {
    if(!p || !p.luckyWhisper || p.dead || appState !== 'PLAY') return;
    if(!p.shrine) p.shrine = { active: false, x: 0, y: 0, cooldown: 0 };
    if(!p.shrine.active) {
        if(p.shrine.cooldown > 0) { showNotif(`Shrine recharging (${Math.ceil(p.shrine.cooldown/60)}s)`, "⛩️", "normal"); return; }
        p.shrine.active = true; p.shrine.x = p.x; p.shrine.y = p.y;
        spawnJuice(p.x, p.y, '#ffd43b', 16); playSFX('orb'); showNotif("Lucky Shrine Placed!", "⛩️", "normal"); checkAbilityUI();
    } else {
        let bonus = p.shrineBonus || 25;
        spawnJuice(p.x, p.y, '#ffd43b', 16); p.x = p.shrine.x; p.y = p.shrine.y;
        p.maxHp += bonus; p.hp = p.maxHp; p.shrine.active = false; p.shrine.cooldown = 1500;
        spawnJuice(p.x, p.y, '#40c057', 20); spawnJuice(p.x, p.y, '#ffd43b', 14); spawnDmg(p.x, p.y, `MAX HP +${bonus}!`);
        playSFX('medkit'); showNotif(`Shrine Teleport! Full Heal +${bonus} Max HP!`, "⛩️", "normal"); updateUI(); checkAbilityUI();
    }
}

function getHighLuckChance() {
    const table = [0.005, 0.010, 0.025, 0.050, 0.080, 0.120, 0.170, 0.230, 0.300, 0.400, 0.500];
    if (luckTier < table.length) return table[luckTier];
    return Math.min(0.75, 0.50 + (luckTier - 10) * 0.05);
}
function updateLuckBarUI() {
    let wrap = document.getElementById('luck-bar-wrap'), fill = document.getElementById('luck-bar-fill'), text = document.getElementById('luck-bar-text');
    if (!wrap || !fill || !text) return;
    if (appState === 'MENU' || appState === 'DYING' || appState === 'DEAD' || appState === 'WIN') { wrap.style.display = 'none'; return; }
    wrap.style.display = 'block'; fill.style.width = Math.min(100, (luckKills / 1000) * 100) + '%';
    let pct = (getHighLuckChance() * 100).toFixed(1).replace(/\.0$/, '');
    text.innerText = `🍀 BONUS LV.${luckTier + 1} (${pct}% high tier) · ${luckKills} / 1000`;
}
function addLuckKills(n) { luckKills += n; updateLuckBarUI(); }
function rollExoticCard(forLucky) {
    if (!forLucky && Math.random() < 0.05) return {...baseDeck.find(c => c.id === 'ace_cards')};
    let others = baseDeck.filter(c => c.rarity === 'Exotic' && c.id !== 'ace_cards' && c.id !== 'universal_enchant' && c.id !== 'polaris_enchant');
    return {...others[Math.floor(Math.random() * others.length)]};
}
function getLuckyCard() {
    let highChance = getHighLuckChance(), r = Math.random();
    if (r < highChance) {
        let hr = Math.random();
        if (hr < 0.18) return {...baseDeck.find(c => c.id === 'ace_cards')};
        if (hr < 0.42) return {...baseDeck.find(c => c.id === 'lucky_whisper')};
        if (hr < 0.64) return {...baseDeck.find(c => c.id === 'freedom')};
        let refPool = baseDeck.filter(c => c.rarity === 'Reference');
        return {...refPool[Math.floor(Math.random() * refPool.length)]};
    }
    return rollExoticCard(true);
}
function openLuckyDraftUI() {
    closeLiveMenu();
    partyDraftAcks.clear();
    clearProjectiles();
    let wrap = document.getElementById('luck-bar-wrap'); if (wrap) { wrap.classList.remove('bursting'); void wrap.offsetWidth; wrap.classList.add('bursting'); }
    playSFX('medkit'); isLuckyDraft = true; luckyReturnState = 'PLAY'; appState = 'DRAFT';
    let dr = document.getElementById('draft-overlay'), split = document.getElementById('draft-split-container');
    if(!dr || !split) return;
    dr.style.display = 'flex'; split.innerHTML = '';
    let count = coopMode ? localPlayerCount : 1;
    draftedFlags = [false, count < 2, count < 3, count < 4];
    for (let i = 0; i < count; i++) {
        let area = document.createElement('div'); area.className = 'draft-area';
        area.innerHTML = `<h2 class="draft-title-text" style="color:#ffd43b;">🍀 ${count > 1 ? `P${i+1} ` : ''}LUCKY LV.${luckTier + 1} CARD! 🍀</h2><div class="draft-grid" id="draft-container-p${i+1}"></div>`;
        split.appendChild(area);
        renderCards([getLuckyCard()], area.querySelector(`#draft-container-p${i+1}`), players[i], i + 1, false, true);
    }
}
function triggerLuckBurst() {
    luckKills -= 1000;
    players.forEach(p => { if(p.active) { spawnJuice(p.x, p.y, '#ffd43b', 20); spawnJuice(p.x, p.y, '#40c057', 12); } });
    if (onlineMode && partyIsHost && db && partyCode) {
        partyDraftWave = wave + 1000 + (++luckBurstClaimedCount);
        db.collection('parties').doc(partyCode).update({ updatedAt:Date.now(), state: 'DRAFT', draftType: 'LUCKY', draftWave: partyDraftWave, luckKills: luckKills, luckTier: luckTier });
    }
    openLuckyDraftUI();
    luckTier++;
    updateLuckBarUI();
}

function forceClearDraftUI() { draftedFlags = [false, true, true, true]; isLuckyDraft = false; let sc = document.getElementById('draft-split-container'); if(sc) sc.innerHTML = ''; let ov = document.getElementById('draft-overlay'); if(ov) ov.style.display = 'none'; }
function triggerWhisper(p) { if(p && p.whisperTier > 0 && p.shadowMode <= 0 && !p.dead) { p.shadowMode = 300 + (p.whisperTier * 60); playSFX('orb'); } }

function simulateLoad() {
    updateAudioUI(); renderPatchNotes();
    let f = document.getElementById('loading-fill'), t = document.getElementById('loading-text'), p = 0; resize(); genMap();
    if(!turfPattern) turfPattern = ctx.createPattern(turfTile, 'repeat');
    cams[0] = { x: players[0].x - canvas.width/2, y: players[0].y - canvas.height/2 };
    let sc = document.getElementById('admin-specific-card'); if(sc && sc.options.length === 0) baseDeck.forEach(c => { let opt = document.createElement('option'); opt.value = c.id; opt.innerText = `[${c.rarity}] ${c.name}`; sc.appendChild(opt); });
    let gc = document.getElementById('admin-global-card'); if(gc && gc.options.length === 0) baseDeck.forEach(c => { let opt = document.createElement('option'); opt.value = c.id; opt.innerText = `[${c.rarity}] ${c.name}`; gc.appendChild(opt); });
    let int = setInterval(() => { p += Math.random()*25; if(p >= 100) { p = 100; clearInterval(int); if(t) t.innerText = "OVERDRIVE Engine Ready"; setTimeout(() => { let lc = document.getElementById('loading-container'); if(lc) lc.style.display = 'none'; let mb = document.getElementById('menu-buttons'); if(mb) mb.style.display = 'flex'; checkSave(); }, 250); } if(f) f.style.width = p+'%'; }, 85);
}

function launchGame(loadSave) {
    closeLiveMenu();
    if(onlineMode){lastFastWrite=0;lastMotion=0;lastP2PSnapAt=0;incomingBase=outgoingBase=null;damageLedger={};consumedDamage=0;lastProcessedEventId=0;lastBannerWave=0;remoteSim={};lastPlayerWrite=lastRoomWrite=0;partyDraftAcks.clear();appState='COUNTDOWN'}
    lastUploadedScoreWave = -1;
    if (hostCountdownTimer) { clearInterval(hostCountdownTimer); hostCountdownTimer = null; }
    let dScreen = document.getElementById('death-overlay'); if(dScreen) { dScreen.classList.remove('visible'); dScreen.style.display = 'none'; }
    let wScreen = document.getElementById('win-overlay'); if(wScreen) { wScreen.classList.remove('visible'); wScreen.style.display = 'none'; }
    let ab = document.getElementById('action-bar'); if(ab) ab.style.display = 'flex';
    let dw = document.getElementById('drawer-wrapper'); if(dw) dw.style.display = 'block';
    forceClearDraftUI(); resize(); clearGamepadFocus();
    if (loadSave && !coopMode && !onlineMode) {
        let s = JSON.parse(localStorage.getItem('lazySave_v3'));
        wave = s.wave; kills = s.kills; luckKills = s.luckKills || 0; luckTier = s.luckTier || 0; endlessMode = !!s.endlessMode;
        players = [Object.assign(makeDefaultPlayer(0), s.player), makeDefaultPlayer(1), makeDefaultPlayer(2), makeDefaultPlayer(3)];
        if(!players[0].shrine) players[0].shrine = { active: false, x: 0, y: 0, cooldown: 0 };
        inventories = [s.inventory || {}, {}, {}, {}]; runStartTime = performance.now() - s.time;
    } else {
        wave = 1; kills = 0; luckKills = 0; luckTier = 0;
        players = [makeDefaultPlayer(0), makeDefaultPlayer(1), makeDefaultPlayer(2), makeDefaultPlayer(3)];
        inventories = [{}, {}, {}, {}];
        if (coopMode) {
            localPlayerCount = Math.max(1, Math.min(4, getConnectedPads().length || 1));
            for (let i = 0; i < 4; i++) players[i].active = (i < localPlayerCount);
        }
        if(!onlineMode)localStorage.removeItem('lazySave_v3'); runStartTime = performance.now();
    }
    enemies = []; particles = []; damageTexts = []; medkits = []; orbs = []; slashes = []; lightnings = []; shotCards = []; starBolts = []; shockwaves = []; shadowRings = []; blackHoles = []; bullets = []; prismBeams = []; groundDecals = []; playerTrail = [];
    screenShake = 0; combo = 0; comboTimer = 0; shattered = false; booFlashTimer = 0; lastMedkitTime = performance.now(); isRunTainted = false; isSpawning = false; zombiesToSpawn = 0; spawnTimer = 0;
    mochadaCutscene = { active: false, timer: 0, owner: 0, cuts: [] }; isLuckyDraft = false; partyDraftWave = 0; luckBurstClaimedCount = 0;
    lastSyncedKills = 0; onlineCountdownVal = 5;
    for(let i=0;i<4;i++) { cams[i] = { x: players[i].x - canvas.width/2, y: players[i].y - canvas.height/2 }; targetCams[i] = { ...cams[i] }; }
    let pp = document.getElementById('ui-party-pill'); if(pp) { pp.style.display = onlineMode ? 'flex' : 'none'; }
    renderDrawer(); updateUI(); checkAbilityUI();
    if (!onlineMode || partyIsHost) startCountdown();
    updateLuckBarUI(); updateAudioUI();
    if(adminWeather) startDeepJazzBGM(); else startLofiBGM();
}

function playAgainAction() {
    if (onlineMode) {
        if (partyIsHost && db && partyCode) hostStartPartyGame();
        else showNotif("Waiting for Host to restart...", "🌐", "normal");
        return;
    }
    launchGame(false);
}

function returnToMenu() {
    if (hostCountdownTimer) { clearInterval(hostCountdownTimer); hostCountdownTimer = null; }
    if(partyCode)disconnectParty();
    let dScreen = document.getElementById('death-overlay'); if(dScreen) { dScreen.classList.remove('visible'); dScreen.style.display = 'none'; }
    let wScreen = document.getElementById('win-overlay'); if(wScreen) { wScreen.classList.remove('visible'); wScreen.style.display = 'none'; }
    let ab = document.getElementById('action-bar'); if(ab) ab.style.display = 'flex';
    let dw = document.getElementById('drawer-wrapper'); if(dw) dw.style.display = 'block';
    ['ability-btn-p1','shrine-btn-p1'].forEach(id => { let el = document.getElementById(id); if(el) el.style.display='none'; });
    let pp = document.getElementById('ui-party-pill'); if(pp) pp.style.display = 'none';
    let odp = document.getElementById('ui-overdrive-pill'); if(odp) odp.style.display = 'none';
    resize(); clearGamepadFocus(); coopMode = false; localPlayerCount = 1;
    let m = document.getElementById('main-menu'); if(m) { m.style.display = 'flex'; m.style.opacity = '1'; m.style.pointerEvents = 'auto'; }
    let lc = document.getElementById('loading-container'); if(lc) lc.style.display = 'flex';
    let mb = document.getElementById('menu-buttons'); if(mb) mb.style.display = 'none';
    let lf = document.getElementById('loading-fill'); if(lf) lf.style.width = '0%';
    let lt = document.getElementById('loading-text'); if(lt) lt.innerText = "Charging Overdrive...";
    appState = 'MENU'; updateLuckBarUI(); simulateLoad();
}

function updateUI() {
    let uw = document.getElementById('ui-wave'); if(uw) uw.innerText = `${endlessMode?'♾️':waveModifier.icon} Wave ${wave}`;
    let uz = document.getElementById('ui-zombies'); if(uz) uz.innerText = `🧟 ${enemies.length + zombiesToSpawn}`;
    let uih = document.getElementById('ui-highscore'); if(uih) uih.innerText = `🏆 PB: ${Math.max(localPB.wave, wave)}`;
    let odp = document.getElementById('ui-overdrive-pill');
    let isOverdrive = combo >= 15 && (appState === 'PLAY' || appState === 'COUNTDOWN');
    if (odp) odp.style.display = isOverdrive ? 'flex' : 'none';
    let pp = document.getElementById('ui-party-pill');
    if(pp&&onlineMode)linkHealth();

    if (onlineMode) {
        let remoteList = Object.values(remotePlayers);
        let slots = [
            { p: players[0], label: localStorage.getItem('lazyName') || 'YOU' },
            ...remoteList.slice(0, 3).map(rp => ({ p: rp, label: rp.name || 'ALLY' }))
        ];
        for (let i = 0; i < 4; i++) {
            let track = document.getElementById(`track-p${i+1}`), fill = document.getElementById(`ui-hp-fill-${i+1}`), text = document.getElementById(`ui-hp-text-${i+1}`);
            if(!track || !fill || !text) continue;
            let slot = slots[i];
            track.style.display = slot ? 'block' : 'none';
            if (slot) {
                let p = slot.p, lbl = slot.label.slice(0, 8), maxH = p.maxHp || 100, curH = Math.max(0, p.hp || 0);
                track.classList.toggle('low-hp', !p.dead && curH / maxH <= 0.28);
                if (p.dead) { fill.style.width = '0%'; text.innerText = `🪦 ${lbl}`; }
                else { fill.style.width = Math.min(100, (curH / maxH) * 100) + '%'; text.innerText = `${lbl} • ${Math.ceil(curH)}/${Math.round(maxH)}`; }
            }
        }
    } else {
        for (let i = 0; i < 4; i++) {
            let track = document.getElementById(`track-p${i+1}`), fill = document.getElementById(`ui-hp-fill-${i+1}`), text = document.getElementById(`ui-hp-text-${i+1}`);
            if(!track || !fill || !text) continue;
            let show = (i === 0) || (coopMode && i < localPlayerCount);
            track.style.display = show ? 'block' : 'none';
            if(show) {
                let p = players[i], label = coopMode ? `P${i+1} ` : '';
                track.classList.toggle('low-hp', !p.dead && p.hp / p.maxHp <= 0.28);
                if(p.dead) { fill.style.width = '0%'; text.innerText = `${label}DEAD`; }
                else { fill.style.width = Math.max(0, (p.hp/p.maxHp)*100) + '%'; text.innerText = `${label}${Math.ceil(p.hp)} / ${p.maxHp} HP`; }
            }
        }
    }

    const cUI = document.getElementById('combo-ui');
    if(cUI) {
        if(comboTimer > 0 && combo > 1) {
            cUI.style.opacity = 1;
            cUI.innerHTML = combo >= 15 ? `⚡ ${combo}x OVERDRIVE!` : `${combo}x COMBO`;
            cUI.style.color = combo >= 15 ? '#22d3ee' : '#facc15';
            cUI.style.transform = `translateX(-50%) scale(${1 + (comboTimer/150)*0.22})`;
        } else { cUI.style.opacity = 0; }
    }
    let anyDown = false;
    if (coopMode && localPlayerCount > 1) anyDown = players.slice(0, localPlayerCount).some(p => p.dead);
    if (onlineMode) anyDown = players[0].dead || Object.values(remotePlayers).some(rp => rp.dead);
    let rb = document.getElementById('revive-banner'); if(rb) rb.className = anyDown ? 'banner urgent active' : 'banner urgent';
    updateLuckBarUI();
}

function clearProjectiles() { shotCards = []; starBolts = []; slashes = []; lightnings = []; shockwaves = []; shadowRings = []; blackHoles = []; bullets = []; prismBeams = []; groundDecals = []; }
function rollWaveModifier() {
    if (wave < 4) return { id: 'standard', label: 'STANDARD WAVE', icon: '🌊', color: '#1971c2' };
    let r = Math.random();
    if (r < 0.16) return { id: 'rush', label: '⚡ SWARM RUSH!', icon: '⚡', color: '#f59f00' };
    if (r < 0.30 && wave >= 7) return { id: 'heavy', label: '🛡️ HEAVY ASSAULT!', icon: '🛡️', color: '#5f3dc4' };
    if (r < 0.42 && wave >= 10) return { id: 'chill', label: '❄️ CRYO STORM!', icon: '❄️', color: '#0c8599' };
    if (r < 0.54 && wave >= 12) return { id: 'bomber', label: '💥 VOLATILE HORDE!', icon: '💥', color: '#e8590c' };
    if (r < 0.64) return { id: 'lucky', label: '🍀 2X LUCK FRENZY!', icon: '🍀', color: '#2b8a3e' };
    return { id: 'standard', label: 'STANDARD WAVE', icon: '🌊', color: '#1971c2' };
}
function startCountdown() {
    if (hostCountdownTimer) { clearInterval(hostCountdownTimer); hostCountdownTimer = null; }
    clearProjectiles();
    waveModifier = rollWaveModifier();
    appState = 'COUNTDOWN'; let c = 5; onlineCountdownVal = c;
    let modText = waveModifier.id === 'standard' ? `Wave ${wave} in ${c}...` : `${waveModifier.label} (${c})`;
    showNotif(modText, waveModifier.icon, "normal", true);
    hostCountdownTimer = setInterval(() => {
        if(appState === 'PAUSED' || appState === 'DRAFT' || appState === 'MENU' || appState === 'DEAD' || appState === 'DYING' || appState === 'WIN') {
            if (appState !== 'PAUSED' && appState !== 'DRAFT') { clearInterval(hostCountdownTimer); hostCountdownTimer = null; }
            return;
        }
        c--; onlineCountdownVal = Math.max(0, c);
        if (c > 0) showNotif(waveModifier.id === 'standard' ? `Wave ${wave} in ${c}...` : `${waveModifier.label} (${c})`, waveModifier.icon, "normal", true);
        else if (c === 0) {
            showNotif(`FIGHT!`, "🔥", "urgent", false);
            players.forEach(p => { if(p.active && !p.dead && p.walkIn) triggerWalkIn(p); });
            if (onlineMode && partyIsHost) Object.values(remoteSim).forEach(rp => { if(!rp.dead && rp.walkIn) triggerWalkIn(rp); });
        } else {
            clearInterval(hostCountdownTimer); hostCountdownTimer = null;
            appState = 'PLAY';
            if (!onlineMode || partyIsHost) { isSpawning = true; spawnWave(); }
        }
    }, 1000);
}
function spawnWave() {
    if (appState !== 'PLAY') return;
    updateUI();
    let pCount = onlineMode ? (1 + Object.keys(remotePlayers).length) : (coopMode ? localPlayerCount : 1);
    let mult = waveModifier.id === 'rush' ? 1.35 : (waveModifier.id === 'heavy' ? 0.85 : 1);
    zombiesToSpawn = Math.round(((pCount * 3) + 2 + Math.floor(wave * 2.5)) * mult);
    spawnTimer = 0; isSpawning = true;
}
function triggerWin() {
    closeLiveMenu();
    appState = 'WIN'; clearProjectiles(); if(bgmInterval) { clearInterval(bgmInterval); bgmInterval = null; } if(deepBgmInterval) { clearInterval(deepBgmInterval); deepBgmInterval = null; }
    hideNotif(); document.getElementById('action-bar').style.display = 'none'; document.getElementById('drawer-wrapper').style.display = 'none'; document.getElementById('combo-ui').style.opacity = 0;
    ['ability-btn-p1','shrine-btn-p1'].forEach(id => { let el = document.getElementById(id); if(el) el.style.display='none'; });
    updateLuckBarUI(); resize(); document.getElementById('ws-kills').innerText = kills;
    let s = Math.floor((performance.now() - runStartTime)/1000);
    if (!isRunTainted && wave >= localPB.wave) { localPB = { wave: wave, kills: kills, time: s }; localStorage.setItem('lazyPB_v3', JSON.stringify(localPB)); uploadScore(); }
    if(!onlineMode)localStorage.removeItem('lazySave_v3'); playSFX('orb');
    let wScreen = document.getElementById('win-overlay'); if(wScreen) { wScreen.style.display = 'flex'; void wScreen.offsetWidth; wScreen.classList.add('visible'); }
}
function checkWave() {
    if (onlineMode && !partyIsHost) return;
    if(enemies.length === 0 && zombiesToSpawn === 0 && !isSpawning && appState === 'PLAY') {
        clearProjectiles();
        if (!endlessMode && wave >= 200) {
            if (onlineMode && partyIsHost && db && partyCode) db.collection('parties').doc(partyCode).update({ updatedAt:Date.now(), state: 'WIN', kills: kills, wave: wave });
            triggerWin(); return;
        }
        saveGameData(); wave++;
        if (!isRunTainted && wave > localPB.wave) { localPB.wave = wave; localPB.kills = kills; localPB.time = Math.floor((performance.now() - runStartTime)/1000); localStorage.setItem('lazyPB_v3', JSON.stringify(localPB)); uploadScore(); }
        if(wave > 1 && (wave-1)%3 === 0) {
            if (onlineMode && partyIsHost && db && partyCode) {
                partyDraftWave = wave;
                db.collection('parties').doc(partyCode).update({ updatedAt:Date.now(), state: 'DRAFT', draftType: 'WAVE', draftWave: wave, wave: wave });
            }
            showDraft();
        } else {
            if (onlineMode && partyIsHost && db && partyCode) db.collection('parties').doc(partyCode).update({ updatedAt:Date.now(), state: 'COUNTDOWN', wave: wave, countdownVal: 5 });
            startCountdown();
        }
    }
}

// Normal drafts begin at wave 4, then every three waves. Unused odds stay Common.
const draftUnlock={Legendary:7,Mythical:13,Astral:19,Exotic:25,Reference:31,UNIVERSAL:40,POLARIS:61,AdminAwake:61};
const draftRates=[
    ['POLARIS',.00010,.0005],['UNIVERSAL',.00025,.002],
    ['Reference',.0005,.004],['Exotic',.001,.007],['Astral',.002,.01],
    ['Mythical',.004,.02],['Legendary',.012,.04],['Rare',.119,.119],['Uncommon',.25,.25]
];
function normalRarity(w,roll=Math.random()){
    if(admin.unlocked && w>=draftUnlock.AdminAwake && Math.random()<.0012)return 'AdminAwake';
    for(const [rarity,initial,peak] of draftRates){
        const start=draftUnlock[rarity]||1;
        if(w<start)continue;
        roll-=initial+(peak-initial)*Math.min(1,(w-start)/(100-start));
        if(roll<0)return rarity;
    }
    return 'Common';
}
function getDraftPool(targetedHero) {
    let pool = [], noSwords = !!(targetedHero.aceCards || targetedHero.freedom);
    for(let i=0; i<3; i++) {
        let targetRarity = normalRarity(wave), chosen;
        if (targetRarity === 'POLARIS') chosen = {...baseDeck.find(c => c.id === 'polaris_enchant')};
        else if (targetRarity === 'UNIVERSAL') chosen = {...baseDeck.find(c => c.id === 'universal_enchant')};
        else if (targetRarity === 'AdminAwake') chosen = {...baseDeck.find(c => c.id === 'admin_awake')};
        else if (targetRarity === 'Exotic') chosen = rollExoticCard(false);
        else {
            let availableCards = baseDeck.filter(c => c.rarity === targetRarity && !c.luckyOnly);
            if(availableCards.length === 0) availableCards = baseDeck.filter(c => c.rarity === 'Common');
            chosen = {...availableCards[Math.floor(Math.random()*availableCards.length)]};
        }
        pool.push(chosen);
    }
    // Sword upgrades also respect each tier's unlock and taper by progression.
    const upgradeOdds=[.20,.12,.045,.025][targetedHero.swordTier]||0;
    if (!noSwords && Math.random() < upgradeOdds) {
        if (targetedHero.swordTier < 4) {
            let nextTier = targetedHero.swordTier + 1, mat = swordMaterials[nextTier], slot = Math.floor(Math.random()*3);
            if (wave >= (draftUnlock[mat.rarity]||1) && !['Exotic','Reference','Admin','SPECIAL','UNIVERSAL','POLARIS'].includes(pool[slot].rarity)) pool[slot] = { id: "sword_" + nextTier, name: "Enhancement (" + mat.name + ")", desc: `Damage -> ${mat.dmg}`, bg: `linear-gradient(135deg, ${mat.color}, ${mat.outline})`, icon: mat.icon, rarity: mat.rarity, do: (p) => { p.swordTier = nextTier; p.damage = Math.max(p.damage, mat.dmg); } };
        }
    }
    return pool;
}

function renderCards(pool, container, targetedHero, ownerId, isAdminDrop=false, isLucky=false) {
    let btnHints = ['<div class="xbox-btn xbox-x">X</div>','<div class="xbox-btn xbox-y">Y</div>','<div class="xbox-btn xbox-a">A</div>'];
    let inv = inventories[ownerId - 1] || inventories[0];
    pool.forEach((c, i) => {
        let d = document.createElement('div'), rKey = c.rarity.toLowerCase().replace(/\s+/g, '-'), rColor = `var(--rarity-${rKey})`;
        let existingCount = inv[c.id] ? inv[c.id].count : 0, nextCount = existingCount + 1;
        let baseN = c.baseName || c.name.replace(/\s+[IVXLCDM]+$/, '');
        let displayName = nextCount > 1 ? `${baseN} ${toRoman(nextCount)}` : (c.id === 'whisper' ? `${baseN} I` : baseN);
        let romanBadge = nextCount > 1 ? `<div class="card-roman-badge">${toRoman(nextCount)}</div>` : '';
        let glowCls = c.rarity === 'SPECIAL' ? ' special-glow' : (c.rarity === 'Admin' ? ' admin-glow' : (c.rarity === 'Exotic' ? ' exotic-glow' : (c.rarity === 'Astral' ? ' astral-glow' : ((c.rarity === 'UNIVERSAL' || c.rarity === 'POLARIS') ? ' ultra-glow' : ''))));
        let extraClass = (nextCount > 1 ? ' stacked-card' : '') + glowCls + (c.id === 'universal_enchant' ? ' ultra-universal' : (c.id === 'polaris_enchant' ? ' ultra-polaris' : ''));
        d.className = `draft-card draft-card-p${ownerId}${extraClass}`; d.style.animationDelay = `${i * 0.1}s`; d.style.borderColor = rColor;
        let btnUI = (isAdminDrop || isLucky) ? '<div class="xbox-btn xbox-a" style="position:absolute; right:-10px; top:50%; transform:translateY(-50%); z-index:5;">A</div>' : btnHints[i];
        d.innerHTML = `${romanBadge}<div class="draft-art" style="background:${c.bg}">${c.icon}</div><div class="draft-title">${displayName}</div><div class="draft-rarity" style="color:${rColor}">${c.rarity}</div><div class="draft-desc">${c.desc}</div>${btnUI}`;
        d.onclick = () => {
            let pIdx = ownerId - 1;
            if (draftedFlags[pIdx]) return;
            if (isAdminDrop) {
                for(let k=0;k<4;k++) if(players[k].active) { c.do(players[k]); addCard(c, k+1); }
                checkAbilityUI(); forceClearDraftUI(); updateUI(); startCountdown(); return;
            }
            c.do(targetedHero); addCard(c, ownerId); checkAbilityUI();
            draftedFlags[pIdx] = true;
            container.innerHTML = `<div style="color:#4ade80; font-weight:900; font-size:22px;">${isLucky ? 'CLAIMED!' : 'READY!'}</div>`;
            if (onlineMode) {
                checkpoint();partyDraftWave = partyDraftWave || wave;
                sendRelToHost({ t: 'draft', id: myPlayerId, w: partyDraftWave, runId: currentPartyRunId });
                try { db.collection('parties').doc(partyCode).collection('players').doc(myPlayerId).set({ draftedWave: partyDraftWave, draftRunId: currentPartyRunId, kit: packPlayerKit(players[0]) }, { merge: true }); } catch(e){}
                if (!partyIsHost) { container.innerHTML += `<div style="color:#a5d8ff;font-size:13px;font-weight:800;margin-top:8px;">Waiting for teammates...</div>`; return; }
                checkOnlineDraftComplete(); return;
            }
            if (draftedFlags.every(Boolean)) {
                setTimeout(() => {
                    let wasLucky = isLuckyDraft, ret = luckyReturnState || 'PLAY';
                    forceClearDraftUI(); updateUI();
                    if (wasLucky) appState = ret; else startCountdown();
                }, 400);
            }
        }; container.appendChild(d);
    });
}

function checkOnlineDraftComplete() {
    if (!onlineMode || !partyIsHost || appState !== 'DRAFT' || !draftedFlags[0]) return;
    // A teammate is ready only after an explicit card-selection acknowledgement.
    // Ordinary movement/state packets must never count as a draft selection.
    let allDone = [...partyRemoteIds].every(id => partyDraftAcks.has(id));
    if (allDone) {
        let wasLucky = isLuckyDraft;
        forceClearDraftUI(); updateUI();
        if (wasLucky) { appState = 'PLAY'; db.collection('parties').doc(partyCode).update({ updatedAt:Date.now(), state: 'PLAY', wave: wave }); }
        else { db.collection('parties').doc(partyCode).update({ updatedAt:Date.now(), state: 'COUNTDOWN', wave: wave, countdownVal: 5 }); startCountdown(); }
    }
}

function showDraft() {
    closeLiveMenu();
    partyDraftAcks.clear();
    isLuckyDraft = false; appState = 'DRAFT'; clearProjectiles();
    let dr = document.getElementById('draft-overlay'), split = document.getElementById('draft-split-container');
    if(!dr || !split) return;
    dr.style.display = 'flex'; split.innerHTML = '';
    let count = coopMode ? localPlayerCount : 1;
    draftedFlags = [false, count < 2, count < 3, count < 4];
    for (let i = 0; i < count; i++) {
        let area = document.createElement('div'); area.className = 'draft-area';
        area.innerHTML = `<h2 class="draft-title-text" style="color:${playerColors[i]};">${count > 1 ? `P${i+1} Select Upgrade` : 'Select an Upgrade'}</h2><div class="draft-grid" id="draft-container-p${i+1}"></div>`;
        split.appendChild(area);
        renderCards(getDraftPool(players[i]), area.querySelector(`#draft-container-p${i+1}`), players[i], i + 1, false);
    }
}

function escapeHTML(str) { return String(str).replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag])); }
function addCard(c, ownerId) {
    let inv = inventories[ownerId - 1] || inventories[0], baseN = c.baseName || c.name.replace(/\s+[IVXLCDM]+$/, '');
    if(inv[c.id]) { inv[c.id].count++; inv[c.id].name = baseN + ' ' + toRoman(inv[c.id].count); }
    else { inv[c.id] = {...c, baseName: baseN, name: c.id === 'whisper' ? baseN + ' I' : baseN, count: 1}; }
    renderDrawer();
    let w = document.getElementById('drawer-wrapper'), h = document.getElementById('drawer-handle');
    if(w && !w.classList.contains('open')) { w.classList.add('open'); if(h) h.innerText='▼ Deck'; setTimeout(()=>{ w.classList.remove('open'); if(h) h.innerText='▲ Deck'; }, 2200); }
}
function renderDrawer() {
    const d = document.getElementById('drawer-content'); if(!d) return; d.innerHTML = '';
    let count = coopMode ? localPlayerCount : 1;
    for (let i = 0; i < count; i++) {
        Object.values(inventories[i]).forEach(card => {
            let tag = count > 1 ? ` (P${i+1})` : '';
            d.innerHTML += `<div class="mini-card" style="border-color:${card.count>1?'#facc15':playerColors[i]}" onclick="showNotif('${escapeHTML(card.name)}: ${escapeHTML(card.desc)}', '${card.icon}', 'normal', false)">${card.count>1?`<div class="card-badge" style="background:${playerColors[i]}">${toRoman(card.count)}</div>`:''}<div class="mini-card-art">${card.icon}</div><div class="mini-card-title">${escapeHTML(card.name)}${tag}</div></div>`;
        });
    }
}
function toggleDrawer() { let w = document.getElementById('drawer-wrapper'), h = document.getElementById('drawer-handle'); if(w) { if(w.classList.contains('open')) { w.classList.remove('open'); if(h) h.innerText='▲ Deck'; } else { w.classList.add('open'); if(h) h.innerText='▼ Deck'; } } }

function triggerDeath() {
    closeLiveMenu();
    if(appState === 'DYING' || appState === 'DEAD') return; appState = 'DYING'; clearProjectiles();
    if (hostCountdownTimer) { clearInterval(hostCountdownTimer); hostCountdownTimer = null; }
    if(bgmInterval) { clearInterval(bgmInterval); bgmInterval = null; } if(deepBgmInterval) { clearInterval(deepBgmInterval); deepBgmInterval = null; }
    hideNotif(); let ab = document.getElementById('action-bar'); if(ab) ab.style.display = 'none'; let dw = document.getElementById('drawer-wrapper'); if(dw) dw.style.display = 'none'; let cu = document.getElementById('combo-ui'); if(cu) cu.style.opacity = 0;
    ['ability-btn-p1','shrine-btn-p1'].forEach(id => { let el = document.getElementById(id); if(el) el.style.display='none'; });
    updateLuckBarUI(); resize();
    let dwv = document.getElementById('ds-wave'); if(dwv) dwv.innerText = wave; let dsk = document.getElementById('ds-kills'); if(dsk) dsk.innerText = kills;
    let s = Math.floor((performance.now() - runStartTime)/1000), dst = document.getElementById('ds-time'); if(dst) dst.innerText = `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;
    if (!isRunTainted) uploadScore();
    if(!onlineMode)localStorage.removeItem('lazySave_v3');
    setTimeout(() => { if(appState!=='DYING')return;playSFX('crack'); shattered = true; screenShake = 15; players.forEach((p, idx) => { if(p.active) { spawnJuice(p.x, p.y, playerColors[idx], 20); spawnJuice(p.x, p.y, '#fff', 12); } }); startSadJazzBGM(); setTimeout(() => { if(appState!=='DYING')return;appState = 'DEAD'; clearGamepadFocus(); let dScreen = document.getElementById('death-overlay'); if(dScreen) { dScreen.style.display = 'flex'; void dScreen.offsetWidth; dScreen.classList.add('visible'); } }, 2000); }, 1500);
}

function genMap() {
    mapObjects = [];
    let attempts = 0;
    while(mapObjects.length < 95 && attempts < 1400) {
        attempts++; let type = ['tree', 'pond', 'stone', 'bush'][Math.floor(Math.random()*4)], x = Math.random()*ARENA_W, y = Math.random()*ARENA_H, s = Math.random()*40+30;
        if(Math.hypot(x-ARENA_W/2, y-ARENA_H/2) < 250) continue;
        let tooClose = false; for(let j=0; j<mapObjects.length; j++) if(Math.hypot(x-mapObjects[j].x, y-mapObjects[j].y) < 150) { tooClose = true; break; }
        if(!tooClose) { let hRadius = 0, yOff = 0; if(type === 'tree') { hRadius = s*0.2; yOff = s*0.8; } else if(type === 'stone') hRadius = s*0.4; else if(type === 'pond') hRadius = s*0.6; mapObjects.push({type, x, y, s, seed: Math.random()*100, hitRadius: hRadius, yOff: yOff}); }
    }
}
function resolveStaticCollision(mobile, staticObj) { if(staticObj.hitRadius <= 0 || mobile.doWhatIWant) return; let dx = mobile.x - staticObj.x, dy = mobile.y - (staticObj.y + staticObj.yOff), dist = Math.hypot(dx, dy), minDist = (mobile.r || mobile.radius) + staticObj.hitRadius; if(dist < minDist && dist > 0) { let overlap = minDist - dist; mobile.x += (dx / dist) * overlap; mobile.y += (dy / dist) * overlap; } }
function spawnLightning(x1, y1, x2, y2, color='#ffff00') { if(lightnings.length < 28) lightnings.push({x1, y1, x2, y2, color, life: 10}); }

let nextEnemyId = 1;
function spawnZombie(rnd=false, forcedType=null) {
    let x, y, ang = Math.random()*Math.PI*2;
    let candidates = players.filter(p => p.active && !p.dead);
    if (onlineMode) Object.values(remotePlayers).forEach(rp => { if(!rp.dead) candidates.push({ x: rp.renderX || rp.x, y: rp.renderY || rp.y }); });
    let focalPoint = candidates.length > 0 ? candidates[Math.floor(Math.random()*candidates.length)] : players[0];
    if(rnd) { x=Math.random()*ARENA_W; y=Math.random()*ARENA_H; } else { x=focalPoint.x+Math.cos(ang)*(canvas.width/2+120); y=focalPoint.y+Math.sin(ang)*(canvas.height/2+120); }
    let l = Math.max(24, 58-(wave*1.1)), hpMod = adminWeather ? 100 : 1, baseHp = (25 + (wave * 6) + (Math.floor(wave / 5) * 10)) * hpMod;
    let zSpd = 1.1 + Math.min(4.2, wave * 0.04), zRad = 14 + Math.min(14, wave * 0.14), c1 = `hsl(${105+Math.random()*35}, 60%, ${l}%)`, c2 = `hsl(${105+Math.random()*35}, 60%, ${l-15}%)`, zHp = baseHp, dmgMult = 1, tier = 'green', zType = forcedType || 'normal';
    if (!forcedType) {
        let tr = Math.random();
        if (waveModifier.id === 'rush' && tr < 0.55) zType = 'rusher';
        else if (waveModifier.id === 'heavy' && tr < 0.45 && wave > 50) zType = 'brute';
        else if (waveModifier.id === 'chill' && tr < 0.45) zType = 'cryo';
        else if (waveModifier.id === 'bomber' && tr < 0.40) zType = 'bomber';
        else if (wave >= 15 && tr < 0.08) zType = 'necro';
        else if (wave >= 12 && tr < 0.18) zType = 'bomber';
        else if (wave >= 10 && tr < 0.30) zType = 'cryo';
        else if (wave > 50 && tr < 0.44) zType = 'brute';
        else if (wave >= 4 && tr < 0.62) zType = 'rusher';
    }
    if (wave > 50) {
        let r = Math.random();
        if (wave > 150) { if (r < 0.34) tier = 'black'; else if (r < 0.60) tier = 'red'; else if (r < 0.80) tier = 'orange'; else if (r < 0.92) tier = 'yellow'; }
        else if (wave > 100) { if (r < 0.30) tier = 'red'; else if (r < 0.55) tier = 'orange'; else if (r < 0.80) tier = 'yellow'; }
        else if (wave > 75) { if (r < 0.32) tier = 'orange'; else if (r < 0.66) tier = 'yellow'; }
        else { if (r < 0.48) tier = 'yellow'; }
    }
    if (tier === 'yellow') { zHp *= 3.4; dmgMult = 1.5; zSpd *= 1.1; zRad += 3; }
    else if (tier === 'orange') { zHp *= 7.2; dmgMult = 2.0; zSpd *= 1.16; zRad += 5; }
    else if (tier === 'red') { zHp *= 16; dmgMult = 2.6; zSpd *= 1.22; zRad += 7; }
    else if (tier === 'black') { zHp *= 58; dmgMult = 4.6; zSpd *= 1.32; zRad += 11; }
    if (zType === 'rusher') { zSpd *= 1.7; zHp *= 0.65; zRad = Math.max(11, zRad - 3); }
    else if (zType === 'brute') { zSpd *= 0.72; zHp *= 3.0; zRad += 9; if (wave > 50) dmgMult *= 1.45; }
    else if (zType === 'cryo') { zSpd *= 0.95; zHp *= 1.25; }
    else if (zType === 'bomber') { zSpd *= 1.25; zHp *= 0.85; }
    else if (zType === 'necro') { zSpd *= 0.78; zHp *= 1.6; }
    if (wave <= 50) dmgMult = 1;
    let cols = getZombieColors(tier, zType);
    if (tier !== 'green' || zType !== 'normal') { c1 = cols[0]; c2 = cols[1]; }
    let sx = Math.max(30, Math.min(ARENA_W-30, x)), sy = Math.max(30, Math.min(ARENA_H-30, y));
    enemies.push({ id: nextEnemyId++, x: sx, y: sy, vx: 0, vy: 0, r: zRad, spd: zSpd, hp: zHp, maxHp: zHp, dmgMult: dmgMult, tier: tier, type: zType, c1: c1, c2: c2, facing: Math.atan2(focalPoint.y - sy, focalPoint.x - sx), atk: 0, seed: Math.random()*200, hit: 0, dead: false, burn: 0, slow: 0, scared: 0, floatZ: 0, polarisStage: null, summonCd: 240, lightningAura: false, adminZombie: adminWeather });
}

function spawnJuice(x,y,c,cnt) { for(let i=0;i<cnt && particles.length<140;i++) particles.push({ x,y, vx:(Math.random()-0.5)*7, vy:(Math.random()-0.5)*7, r:Math.random()*3+1, a:1, decay: 0.14, c }); }
function spawnDmg(x,y,amt) { if(damageTexts.length<55) damageTexts.push({ x:x+(Math.random()*20-10), y:y-20, v:amt, a:1, scale: typeof amt==='number'&&amt>=300?1.85:1.45, col: typeof amt==='number'&&amt>=300?'#ffd43b':'#fff' }); }
function spawnSlash(x,y,ang) { if(slashes.length<40) slashes.push({ x,y, ang, life: 1.0 }); }
function spawnOrbs(x,y,cnt) { for(let i=0;i<cnt && orbs.length<120;i++) orbs.push({x,y, vx:(Math.random()-0.5)*5, vy:(Math.random()-0.5)*5, life:300}); }
function collide(a,b) { if(Math.abs(a.x-b.x)>70 || Math.abs(a.y-b.y)>70) return; let dx=a.x-b.x, dy=a.y-b.y, d=Math.hypot(dx,dy), min=(a.r||a.radius)+(b.r||b.radius); if(d<min && d>0) { let o=(min-d)/2, nx=dx/d, ny=dy/d; a.x+=nx*o; a.y+=ny*o; b.x-=nx*o; b.y-=ny*o; } }
function distSeg(px,py, x1,y1, x2,y2) { let l2=(x2-x1)**2+(y2-y1)**2; if(!l2) return Math.hypot(px-x1,py-y1); let t = Math.max(0,Math.min(1, ((px-x1)*(x2-x1)+(py-y1)*(y2-y1))/l2)); return Math.hypot(px-(x1+t*(x2-x1)), py-(y1+t*(y2-y1))); }

function executeGlobalAction(act) {
    if(act === 'god') return;
    isRunTainted = true;
    if(typeof act === 'string' && act.startsWith('giveGlobal:')) {
        let cid = act.split(':')[1], c = baseDeck.find(x => x.id === cid);
        if(c) { players.forEach((p, idx) => { if(p.active) { c.do(p); addCard(c, idx+1); } }); showNotif("Global Admin Gift: " + c.name, c.icon, "urgent"); checkAbilityUI(); updateUI(); }
        return;
    }
    if(act==='spawn20') { for(let i=0;i<20;i++) spawnZombie(true); updateUI(); }
    if(act==='spawn500') { for(let i=0;i<500;i++) spawnZombie(true); showNotif('500 ZOMBIES DEPLOYED', '🧟', 'urgent'); updateUI(); }
    if(act==='killall') { enemies.forEach(z=>spawnJuice(z.x,z.y,'#40c057',3)); kills+=enemies.length; enemies=[]; updateUI(); }
    if(act==='skip10') { wave += 9; enemies.forEach(z=>spawnJuice(z.x,z.y,'#40c057',3)); kills+=enemies.length; enemies=[]; updateUI(); }
    if(act==='max') { let aw = baseDeck.find(c => c.id === 'admin_awake'); players.forEach(p => { if(p.active) aw.do(p); }); updateUI(); showNotif("MAX STATS APPLIED", "🚀", "urgent"); }
    if(act==='weather') { adminWeather = !adminWeather; if(adminWeather) { startDeepJazzBGM(); showNotif("ADMIN WEATHER ON", "🌩️", "urgent"); } else { startLofiBGM(); showNotif("ADMIN WEATHER OFF", "☀️", "normal"); } }
    if(act==='adminDrop') {
        zombiesToSpawn = 0; isSpawning = false; clearProjectiles(); enemies.forEach(z=>spawnJuice(z.x,z.y,'#40c057',3)); kills += enemies.length; enemies = []; updateUI();
        appState = 'DRAFT'; isLuckyDraft = false;
        let dr = document.getElementById('draft-overlay'), split = document.getElementById('draft-split-container');
        if(!dr || !split) return;
        dr.style.display = 'flex'; split.innerHTML = ''; draftedFlags = [false, true, true, true];
        let admPool = baseDeck.filter(c => c.rarity === 'Admin'), chosen = admPool[Math.floor(Math.random()*admPool.length)];
        let area = document.createElement('div'); area.className = 'draft-area';
        area.innerHTML = `<h2 class="draft-title-text" style="color:#ff6b6b;">ADMIN SPAWNED AN ADMIN CARD</h2><div class="draft-grid" id="draft-container-p1"></div>`;
        split.appendChild(area); renderCards([chosen], area.querySelector('#draft-container-p1'), players[0], 1, true);
    }
}

function openAuth() { if(admin.sessionVerified) { if(appState === 'PLAY' || appState === 'COUNTDOWN') { players[0].prevAppState = appState; appState = 'PAUSED'; } let ap = document.getElementById('admin-panel'); if(ap) ap.style.display = 'flex'; return; } if(appState === 'PLAY' || appState === 'COUNTDOWN') { players[0].prevAppState = appState; appState = 'PAUSED'; } let au = document.getElementById('admin-auth'); if(au) au.style.display='flex'; let ai = document.getElementById('auth-input'); if(ai) ai.value=''; }
function cancelAuth() { closeOverlay('admin-auth'); if(appState === 'PAUSED') appState = players[0].prevAppState || 'PLAY'; }
function closeAdminPanel() { closeOverlay('admin-panel'); if(appState === 'PAUSED') appState = players[0].prevAppState || 'PLAY'; }
function checkAuth() { let ai = document.getElementById('auth-input'); if(ai && ai.value === "0313"){ admin.unlocked = true; admin.sessionVerified = true; closeOverlay('admin-auth'); let ap = document.getElementById('admin-panel'); if(ap) ap.style.display='flex'; adminAction('killall'); } else { alert("Access Denied"); } }
function sendAdminChat() { let aci = document.getElementById('admin-chat-input'); if(!aci || !aci.value) return; if(db) db.collection('admin_chat').add({ msg: aci.value, time: firebase.firestore.FieldValue.serverTimestamp() }); aci.value = ''; showNotif("Broadcast Sent", "✅", "normal"); }
function adminAction(act) {
    if(act==='god') { admin.god = !admin.god; let bg = document.getElementById('btn-god'); if(bg) bg.innerText = admin.god ? "😇 God Mode (Local): On" : "😇 God Mode (Local): Off"; return; }
    if(act==='giveSpecific') { let val = document.getElementById('admin-specific-card').value, c = baseDeck.find(x => x.id === val); if(c) { players.forEach((p, idx) => { if(p.active) { c.do(p); addCard(c, idx+1); } }); showNotif("Admin granted (Self): " + c.name, c.icon, "urgent"); checkAbilityUI(); updateUI(); } return; }
    if(act==='giveGlobal') { let val = document.getElementById('admin-global-card').value; if(db) db.collection('admin_actions').add({ act: 'giveGlobal:' + val, time: firebase.firestore.FieldValue.serverTimestamp() }); else executeGlobalAction('giveGlobal:' + val); closeAdminPanel(); return; }
    if(db) db.collection('admin_actions').add({ act: act, time: firebase.firestore.FieldValue.serverTimestamp() });
    else executeGlobalAction(act);
    closeAdminPanel();
}

window.addEventListener('keydown', e => {
    keysDown[e.code] = true;
    if(e.code === 'Escape' && (appState === 'PLAY' || appState === 'COUNTDOWN' || appState === 'PAUSED')) togglePause();
    if(e.code === 'KeyE' && appState === 'PLAY') triggerWhisper(players[0]);
    if(e.code === 'KeyQ' && appState === 'PLAY') triggerLuckyShrine(players[0]);
});
window.addEventListener('keyup', e => { keysDown[e.code] = false; });

canvas.addEventListener('touchstart', (e)=>{ if(appState!=='PLAY'&&appState!=='COUNTDOWN')return; let t=e.changedTouches[0]; if(!touch.active){ touch.active=true; touch.id=t.identifier; let r=canvas.getBoundingClientRect(); touch.sx=t.clientX-r.left; touch.sy=t.clientY-r.top; touch.cx=touch.sx; touch.cy=touch.sy; } }, {passive:true});
canvas.addEventListener('touchmove', (e)=>{ for(let i=0;i<e.touches.length;i++){ if(touch.active&&e.touches[i].identifier===touch.id){ let r=canvas.getBoundingClientRect(); touch.cx=e.touches[i].clientX-r.left; touch.cy=e.touches[i].clientY-r.top; let l=Math.hypot(touch.cx-touch.sx, touch.cy-touch.sy)||1; moveVecs[0].x=(touch.cx-touch.sx)/l; moveVecs[0].y=(touch.cy-touch.sy)/l; } } }, {passive:true});
window.addEventListener('touchend', (e)=>{ for(let i=0;i<e.changedTouches.length;i++) if(touch.active&&e.changedTouches[i].identifier===touch.id){ touch.active=false; moveVecs[0]={x:0,y:0}; } });
window.addEventListener('touchcancel', (e)=>{ for(let i=0;i<e.changedTouches.length;i++) if(touch.active&&e.changedTouches[i].identifier===touch.id){ touch.active=false; touch.id=null; moveVecs[0]={x:0,y:0}; } });

const codeAlphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const padState=new Map();
let codeCursor=0,codeText='',codeOpen=false,liveOpen=false,leaveArmed=false;
const padEl=id=>document.getElementById(id);
function paintCode(){
    padEl('pad-code').textContent=codeText.padEnd(5,'–');
    padEl('pad-keys').innerHTML=[...codeAlphabet].map((c,i)=>
        '<span class="'+(i===codeCursor?'selected':'')+'">'+c+'</span>').join('');
}
function openCodePad(){
    codeText='';codeCursor=0;codeOpen=true;clearGamepadFocus();
    padEl('controller-code').style.display='flex';paintCode();
}
function closeCodePad(){
    codeOpen=false;padEl('controller-code').style.display='none';clearGamepadFocus();
}
function editCode(pressed,dx,dy){
    if(pressed(1)){closeCodePad();return}
    if(pressed(2))codeText=codeText.slice(0,-1);
    if(pressed(3))codeText='';
    const col=(codeCursor%8+dx+8)%8,row=(Math.floor(codeCursor/8)+dy+4)%4;
    codeCursor=row*8+col;
    if(pressed(0)){
        if(codeText.length===5){
            padEl('party-code-input').value=codeText;closeCodePad();joinOnlineParty();return;
        }
        codeText+=codeAlphabet[codeCursor];
    }
    if(dx||dy||pressed(0)||pressed(2)||pressed(3))paintCode();
}
function closeLiveMenu(){
    liveOpen=leaveArmed=false;
    padEl('live-options').style.display='none';
    padEl('live-leave').textContent='Leave party';
}
function toggleLiveMenu(){
    if(liveOpen){closeLiveMenu();return}
    if(!onlineMode||!['PLAY','COUNTDOWN'].includes(appState))return;
    liveOpen=true;clearGamepadFocus();padEl('live-options').style.display='flex';
    padEl('live-room').textContent='Room '+partyCode+' • Match stays live';
}
function confirmLiveLeave(){
    if(leaveArmed){leaveOnlineParty();return}
    leaveArmed=true;padEl('live-leave').textContent='Confirm leave';
}
function padInput(pad){
    const old=padState.get(pad.index)||{},now=performance.now();
    const down=Array.from(pad.buttons,b=>!!b?.pressed);
    const pressed=i=>down[i]&&!old.down?.[i];
    let x=Number(!!down[15])-Number(!!down[14]),y=Number(!!down[13])-Number(!!down[12]);
    if(!x&&!y){
        const ax=pad.axes[0]||0,ay=pad.axes[1]||0;
        if(Math.abs(ax)>.56&&Math.abs(ax)>Math.abs(ay))x=Math.sign(ax);
        else if(Math.abs(ay)>.56)y=Math.sign(ay);
    }
    const changed=x!==old.x||y!==old.y,repeat=changed||now>=old.next;
    padState.set(pad.index,{down,x,y,next:repeat?now+(changed?310:115):old.next});
    return {pressed,dx:repeat?x:0,dy:repeat?y:0};
}
function padMenu(selector,step,select){
    const buttons=Array.from(document.querySelectorAll(selector)).filter(b=>b.offsetParent!==null&&!b.disabled);
    if(!buttons.length)return;
    const prev=buttons.findIndex(b=>b.classList.contains('gamepad-focus'));
    const index=(Math.max(prev,0)+step+buttons.length)%buttons.length;
    if(prev!==index){
        clearGamepadFocus();buttons[index].classList.add('gamepad-focus');
        buttons[index].scrollIntoView?.({block:'nearest',inline:'nearest'});
    }
    if(select)buttons[index].click();
}
function handlePadActions(pads){
    for(const id of padState.keys())if(!pads.some(p=>p.index===id))padState.delete(id);
    if(!pads.length){if(codeOpen)closeCodePad();return}
    const inputs=pads.map(padInput),{pressed,dx,dy}=inputs[0];
    if(codeOpen){editCode(pressed,dx,dy);return}
    if(liveOpen){
        if(pressed(1)||pressed(9)){closeLiveMenu();return}
        padMenu('#live-options .btn',dy||dx,pressed(0));return;
    }
    const open=id=>padEl(id)?.style.display==='flex';
    if(open('admin-panel')||open('admin-auth')){
        if(pressed(1)){if(open('admin-panel'))closeAdminPanel();else cancelAuth()}
        return;
    }
    if(appState==='MENU'){
        const layer=['patchnotes-overlay','leaderboard-overlay','party-overlay','name-overlay','run-type-overlay','mode-overlay'].find(open)||'menu-buttons';
        if(pressed(1)){
            if(layer==='party-overlay')leaveOnlineParty();
            else if(layer!=='menu-buttons'){
                closeOverlay(layer);
                if(['name-overlay','run-type-overlay'].includes(layer))padEl('mode-overlay').style.display='flex';
            }
            return;
        }
        if(layer==='party-overlay'&&!partyCode&&pressed(2)){openCodePad();return}
        if(layer==='name-overlay'&&pressed(2)){padEl('p1-name-input').focus();return}
        if(layer==='patchnotes-overlay'||layer==='leaderboard-overlay'){
            const panel=padEl(layer==='patchnotes-overlay'?'pn-list':'lb-list');
            if(panel)panel.scrollTop+=dy*95;
        }
        padMenu('#'+layer+' .btn:not(.btn-disabled)',dy||dx,pressed(0));return;
    }
    if(appState==='DRAFT'){
        inputs.forEach(({pressed:hit},i)=>{
            if(draftedFlags[i])return;
            const cards=document.querySelectorAll('.draft-card-p'+(i+1));
            if(cards.length===1&&hit(0))cards[0].click();
            if(cards.length===3){
                const pick=[2,3,0].findIndex(hit);
                if(pick>=0)cards[pick].click();
            }
        });return;
    }
    if(appState==='PAUSED'&&(pressed(1)||pressed(9))){togglePause();return}
    const panel={DEAD:'death',WIN:'win',PAUSED:'pause'}[appState];
    if(panel){padMenu('#'+panel+'-overlay .btn:not(.btn-disabled)',dy||dx,pressed(0));return}
    if(appState!=='PLAY'&&appState!=='COUNTDOWN')return;
    if(pressed(9)){togglePause();return}
    const drawer=padEl('drawer-wrapper')?.classList.contains('open');
    if(pressed(12)||(pressed(1)&&drawer))toggleDrawer();
    if(appState==='PLAY')inputs.slice(0,4).forEach(({pressed:hit},i)=>{
        if(!players[i].active)return;
        if(hit(5))triggerWhisper(players[i]);
        if(hit(4))triggerLuckyShrine(players[i]);
    });
}

function processGamepadSignals() {
    const pads = getConnectedPads();
    if (coopMode && (appState === 'PLAY' || appState === 'COUNTDOWN')) {
        let detected = Math.max(1, Math.min(4, pads.length || 1));
        if (detected !== localPlayerCount) {
            localPlayerCount = detected;
            for (let i = 0; i < 4; i++) {
                if (i < localPlayerCount && !players[i].active) {
                    players[i].active = true; players[i].dead = false; players[i].hp = players[i].maxHp;
                    players[i].x = players[0].x + (i % 2 === 0 ? -45 : 45); players[i].y = players[0].y + (i < 2 ? -45 : 45);
                    playSFX('medkit');
                } else if (i >= localPlayerCount) players[i].active = false;
            }
            showNotif(`${localPlayerCount}P Split-Screen Active`, "🎮", "normal"); updateUI(); renderDrawer();
        }
    }
    let p1 = pads[0];
    document.body.classList.toggle('gamepad-connected',!!p1);
    for (let i = 0; i < 4; i++) {
        let pad = pads[i];
        if (pad && (appState === 'PLAY' || appState === 'COUNTDOWN')) {
            let lx = pad.axes[0] || 0, ly = pad.axes[1] || 0;
            const mag=Math.hypot(lx,ly);
            if(mag>.18){
                const gain=Math.min(1,(mag-.18)/.78)/mag;
                moveVecs[i].x=lx*gain;moveVecs[i].y=ly*gain;
            }
            else if (i > 0 || !touch.active) moveVecs[i] = { x: 0, y: 0 };
        } else if (!pad && (i > 0 || !touch.active)) moveVecs[i] = { x: 0, y: 0 };
    }
    if (!touch.active && (!p1 || Math.hypot(p1.axes[0]||0,p1.axes[1]||0)<=.18)) {
        let kx = (keysDown['KeyD']||keysDown['ArrowRight']?1:0) - (keysDown['KeyA']||keysDown['ArrowLeft']?1:0);
        let ky = (keysDown['KeyS']||keysDown['ArrowDown']?1:0) - (keysDown['KeyW']||keysDown['ArrowUp']?1:0);
        if (kx !== 0 || ky !== 0) { let kl = Math.hypot(kx, ky); moveVecs[0].x = kx / kl; moveVecs[0].y = ky / kl; }
    }
    handlePadActions(pads);
}

function runHeroAbilities(p, moveMag, isAuthoritative) {
    if (p.dead) return;
    if (p.shrine && p.shrine.cooldown > 0) { p.shrine.cooldown--; if(!p.isRemote && p.shrine.cooldown % 60 === 0) checkAbilityUI(); }
    if (p.shadowMode > 0 && !p.isRemote) p.shadowMode--;

    if (isAuthoritative) {
        if(p.chronos) { p.chronosTimer=(p.chronosTimer||0)+1; let cd = Math.max(600, 1200 - ((p.chronosLvl||1)-1)*180); if(p.chronosTimer >= cd) { let dur = 120 + ((p.chronosLvl||1)-1)*30; enemies.forEach(z => z.freeze = dur); addDecal(p.x,p.y,180,'#3bc9db','clock',90); playSFX('orb'); p.chronosTimer = 0; showNotif("TIME FROZEN", "⏳", "urgent", false); } }
        if(p.barrier) {
            p.barrierTimer=(p.barrierTimer||0)+1;
            if(p.barrierState === 'active' && p.barrierTimer >= 600) { p.barrierState = 'collapsing'; p.barrierTimer = 0; p.barrierTargetRadius = p.radius + 20; p.barrierColor = '#ff0000'; }
            else if(p.barrierState === 'collapsing') { if(Math.abs(p.barrierRadius - p.barrierTargetRadius) < 2) { p.barrierState = 'collapsed'; p.barrierTimer = 0; } }
            else if(p.barrierState === 'collapsed' && p.barrierTimer >= 360) {
                p.barrierState = 'expanding'; p.barrierTimer = 0; playSFX('crack'); screenShake = 6; p.barrierTargetRadius = p.radius + 95 + ((p.barrierLvl||1)-1)*20; p.barrierColor = '#339af0';
                let bDmg = 300 * (p.barrierLvl || 1) + Math.floor(p.damage * 0.6);
                enemies.forEach(z => { if(Math.hypot(z.x-p.x, z.y-p.y) < p.barrierTargetRadius + 20 && !z.dead) { z.hp -= bDmg; z.hit = 10; spawnJuice(z.x,z.y,'#fff',2); spawnDmg(z.x,z.y,bDmg); if(z.hp<=0) killZombie(z, p); } });
            }
            else if(p.barrierState === 'expanding') { if(Math.abs(p.barrierRadius - p.barrierTargetRadius) < 2) { p.barrierState = 'active'; p.barrierTimer = 0; } }
            p.barrierRadius += (p.barrierTargetRadius - p.barrierRadius) * 0.05;
        }
        if(p.brayden) {
            if(moveMag > 0.1) {
                p.braydenTimer=(p.braydenTimer||0)+1;
                if(p.braydenTimer >= 42) {
                    p.braydenTimer = 0; playSFX('crack'); screenShake = Math.max(screenShake, 3); spawnJuice(p.x, p.y + p.radius, '#adb5bd', 10);
                    addDecal(p.x, p.y + 8, p.radius + 45, '#fcc419', 'crack', 65);
                    pushOnlineEvent('sw', p.x, p.y, { r: p.radius + 145, c: '#fcc419' });
                    let stDmg = 260 * (p.braydenLvl || 1) + Math.floor(p.damage * 0.5);
                    enemies.forEach(z => { if(Math.hypot(z.x - p.x, z.y - p.y) < p.radius + 145 && !z.dead) { z.hp -= stDmg; z.hit = 10; spawnJuice(z.x,z.y,'#fff',2); spawnDmg(z.x,z.y,stDmg); let k = Math.atan2(z.y - p.y, z.x - p.x); z.x += Math.cos(k)*38; z.y += Math.sin(k)*38; if(z.hp<=0) killZombie(z, p); } });
                }
            } else p.braydenTimer = 0;
        }
    }

    if (appState !== 'PLAY') return;

    if (isAuthoritative) {
        if (p.hiCasden) { p.hiCasdenTimer=(p.hiCasdenTimer||0)+1; if(p.hiCasdenTimer >= Math.max(180, 330 - ((p.hiCasdenLvl||1)-1)*35)) { p.hiCasdenTimer = 0; triggerCasdenPulse(p); } }
        if (p.noShade) { p.noShadeTimer=(p.noShadeTimer||0)+1; if(p.noShadeTimer >= Math.max(240, 450 - ((p.noShadeLvl||1)-1)*45)) { p.noShadeTimer = 0; triggerNoShade(p); } }
        if (p.changeWorld) { p.changeWorldTimer=(p.changeWorldTimer||0)+1; if(p.changeWorldTimer >= 720) { p.changeWorldTimer = 0; triggerChangeWorld(p); } }
        if (p.walkIn) { p.walkInTimer=(p.walkInTimer||0)+1; if(p.walkInTimer >= Math.max(280, 540 - ((p.walkInLvl||1)-1)*55)) { p.walkInTimer = 0; triggerWalkIn(p); } }
        if (p.boo) { p.booTimer=(p.booTimer||0)+1; if(p.booTimer >= Math.max(270, 510 - ((p.booLvl||1)-1)*50)) { p.booTimer = 0; triggerBoo(p); } }
        if (p.universalEnchant) {
            p.universalTimer = (p.universalTimer||0) + 1;
            if (p.universalTimer >= Math.max(120, 240 - ((p.universalLvl||1)-1)*30) && enemies.length > 0 && blackHoles.length < 12) {
                p.universalTimer = 0;
                let tgt = enemies.filter(z=>!z.dead).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
                if(tgt) {
                    let aim = Math.atan2(tgt.y - p.y, tgt.x - p.x), r = 22 + (p.universalLvl||1)*4, pullR = 175 + (p.universalLvl||1)*25;
                    let bvx = Math.cos(aim)*7.5, bvy = Math.sin(aim)*7.5;
                    blackHoles.push({ x: p.x, y: p.y, vx: bvx, vy: bvy, travel: 22, r, pullR, life: 150, owner: p, dmg: Math.max(140, Math.floor(p.damage * 0.7)) });
                    pushOnlineEvent('bh', p.x, p.y, { vx: +bvx.toFixed(2), vy: +bvy.toFixed(2), r, p: pullR });
                    if(!p.isRemote) playSFX('bh');
                }
            }
        }
        if (p.polarisEnchant) {
            p.polarisTimer = (p.polarisTimer||0) + 1;
            if (p.polarisTimer >= Math.max(55, 110 - ((p.polarisLvl||1)-1)*16) && enemies.length > 0) {
                p.polarisTimer = 0;
                let targets = enemies.filter(z=>!z.dead && !z.polarisStage && Math.hypot(z.x-p.x,z.y-p.y)<360).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
                let liftCount = Math.min(targets.length, 3 + (p.polarisLvl||1)*2);
                for(let li=0; li<liftCount; li++) liftPolarisZombie(targets[li], p);
                if (liftCount > 0 && !p.isRemote) playTone(880, 'sine', 0.16, 0.08);
            }
        }
        if (p.solarFlare) { p.solarTimer=(p.solarTimer||0)+1; if(p.solarTimer >= 240) { p.solarTimer=0; shockwaves.push({x:p.x,y:p.y,r:10,maxR:190,color:'#ff922b',life:1}); pushOnlineEvent('sw', p.x, p.y, {r:190, c:'#ff922b'}); enemies.forEach(z=>{ if(!z.dead && Math.hypot(z.x-p.x,z.y-p.y)<190){ z.burn=140; z.burnDmg=6*p.solarFlare; z.hp-=90*p.solarFlare; if(z.hp<=0) killZombie(z,p); } }); } }
        if (p.thunderStep && moveMag > 0.1) { p.thunderTimer=(p.thunderTimer||0)+1; if(p.thunderTimer >= 45 && enemies.length>0) { p.thunderTimer=0; let tz=enemies.find(z=>!z.dead && Math.hypot(z.x-p.x,z.y-p.y)<180); if(tz){ tz.hp-=95*p.thunderStep; tz.hit=8; spawnLightning(p.x,p.y,tz.x,tz.y,'#74c0fc'); pushOnlineEvent('lt',p.x,p.y,{x2:Math.round(tz.x),y2:Math.round(tz.y),c:'#74c0fc'}); spawnDmg(tz.x,tz.y,95*p.thunderStep); if(tz.hp<=0) killZombie(tz,p); } } }
        if (p.meteorStrike) { p.meteorTimer=(p.meteorTimer||0)+1; if(p.meteorTimer >= 160 && enemies.length>0) { p.meteorTimer=0; let tz=enemies[Math.floor(Math.random()*enemies.length)]; if(tz){ shockwaves.push({x:tz.x,y:tz.y,r:10,maxR:135,color:'#ff6b6b',life:1}); pushOnlineEvent('sw',tz.x,tz.y,{r:135,c:'#ff6b6b'}); addDecal(tz.x,tz.y,80,'#ff6b6b','crack',80); spawnJuice(tz.x,tz.y,'#ff922b',12); screenShake=Math.max(screenShake,5); enemies.forEach(z=>{ if(!z.dead && Math.hypot(z.x-tz.x,z.y-tz.y)<135){ let md=240*p.meteorStrike; z.hp-=md; z.hit=10; spawnDmg(z.x,z.y,md); if(z.hp<=0) killZombie(z,p); } }); } } }
        if (p.voidPulse) { p.voidTimer=(p.voidTimer||0)+1; if(p.voidTimer >= 220) { p.voidTimer=0; shockwaves.push({x:p.x,y:p.y,r:190,maxR:25,color:'#ae3ec9',life:1}); pushOnlineEvent('sw',p.x,p.y,{r:190,c:'#ae3ec9'}); enemies.forEach(z=>{ if(!z.dead && Math.hypot(z.x-p.x,z.y-p.y)<220){ let k=Math.atan2(p.y-z.y,p.x-z.x); z.x+=Math.cos(k)*55; z.y+=Math.sin(k)*55; z.hp-=160*p.voidPulse; if(z.hp<=0) killZombie(z,p); } }); } }
        if (p.lunarTide) { p.lunarTimer=(p.lunarTimer||0)+1; if(p.lunarTimer >= 190) { p.lunarTimer=0; shockwaves.push({x:p.x,y:p.y,r:15,maxR:220,color:'#b197fc',life:1}); pushOnlineEvent('sw',p.x,p.y,{r:220,c:'#b197fc'}); addDecal(p.x,p.y,130,'#b197fc','mandala',70); enemies.forEach(z=>{ if(!z.dead && Math.hypot(z.x-p.x,z.y-p.y)<220){ z.slow=180; z.slowFactor=0.35; let k=Math.atan2(z.y-p.y,z.x-p.x); z.x+=Math.cos(k)*65; z.y+=Math.sin(k)*65; } }); } }
        if (p.prismBeam) { p.prismTimer=(p.prismTimer||0)+1; if(p.prismTimer >= 140 && enemies.length>0) { p.prismTimer=0; let ang=Math.random()*Math.PI*2; for(let bi=-1;bi<=1;bi++){ let ba=ang+bi*0.32, ex=p.x+Math.cos(ba)*430, ey=p.y+Math.sin(ba)*430; prismBeams.push({x:p.x,y:p.y,ex,ey,life:16}); pushOnlineEvent('pr',p.x,p.y,{x2:Math.round(ex),y2:Math.round(ey)}); enemies.forEach(z=>{ if(!z.dead && distSeg(z.x,z.y,p.x,p.y,ex,ey)<40){ let pd=260*p.prismBeam; z.hp-=pd; z.hit=10; spawnDmg(z.x,z.y,pd); if(z.hp<=0) killZombie(z,p); } }); } } }
        if (p.quantumBlink) { p.quantumTimer=(p.quantumTimer||0)+1; if(p.quantumTimer >= 240) { p.quantumTimer=0; if(!p.isRemote) { addDecal(p.x,p.y,70,'#3bc9db','star',55); let ang=Math.random()*Math.PI*2; p.x=Math.max(40,Math.min(ARENA_W-40,p.x+Math.cos(ang)*145)); p.y=Math.max(40,Math.min(ARENA_H-40,p.y+Math.sin(ang)*145)); addDecal(p.x,p.y,90,'#7950f2','mandala',65); } shockwaves.push({x:p.x,y:p.y,r:10,maxR:210,color:'#3bc9db',life:1}); pushOnlineEvent('sw',p.x,p.y,{r:210,c:'#3bc9db'}); enemies.forEach(z=>{ if(!z.dead && Math.hypot(z.x-p.x,z.y-p.y)<210){ let qd=280*p.quantumBlink; z.hp-=qd; spawnDmg(z.x,z.y,qd); if(z.hp<=0) killZombie(z,p); } }); } }
        if (p.adminNuke) { p.nukeTimer=(p.nukeTimer||0)+1; if(p.nukeTimer >= 180) { p.nukeTimer=0; shockwaves.push({x:p.x,y:p.y,r:30,maxR:620,color:'#ff2a55',life:1}); pushOnlineEvent('sw',p.x,p.y,{r:620,c:'#ff2a55'}); addDecal(p.x,p.y,220,'#ff2a55','star',80); screenShake=Math.max(screenShake,10); enemies.forEach(z=>{ if(!z.dead){ z.hp-=2500*p.adminNuke; if(z.hp<=0) killZombie(z,p); } }); } }
        if (p.frostNova) {
            p.frostNovaTimer = (p.frostNovaTimer || 0) + 1;
            let maxRing = 200 + ((p.frostNovaLvl || 1) - 1) * 35;
            if (p.frostNovaRing > 0) { p.frostNovaRing += 14; if (p.frostNovaRing > maxRing) p.frostNovaRing = 0; }
            if (p.frostNovaTimer >= 180) {
                p.frostNovaTimer = 0; p.frostNovaRing = p.radius + 10; if(!p.isRemote) playTone(520, 'triangle', 0.25, 0.08, true);
                pushOnlineEvent('sw', p.x, p.y, { r: maxRing, c: '#a5d8ff' });
                let fDmg = 180 * (p.frostNovaLvl || 1) + Math.floor(p.damage * 0.35);
                enemies.forEach(z => { if (!z.dead && Math.hypot(z.x - p.x, z.y - p.y) < maxRing) { z.hp -= fDmg; z.hit = 10; z.freeze = Math.max(z.freeze || 0, 75 + (p.frostNovaLvl || 1) * 15); z.slow = 180; spawnDmg(z.x, z.y, fDmg); spawnJuice(z.x, z.y, '#a5d8ff', 4); let k = Math.atan2(z.y - p.y, z.x - p.x); z.x += Math.cos(k)*26; z.y += Math.sin(k)*26; if (z.hp <= 0) killZombie(z, p); } });
            }
        }
    }

    if (p.freedom) {
        p.freedomTimer = (p.freedomTimer||0) + 1;
        if (p.freedomTimer >= Math.max(4, 10 - ((p.freedomLvl||1)-1)*2) && enemies.length > 0 && bullets.length < 120) {
            p.freedomTimer = 0;
            let best = enemies.filter(z=>!z.dead).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
            if (best) {
                for (let g = 0; g < Math.min(4, p.count || 1); g++) {
                    let ang = p.rot + (g * Math.PI * 2 / (p.count || 1)), gx = p.x + Math.cos(ang)*((p.radius||18)+(p.orbit||35)+12), gy = p.y + Math.sin(ang)*((p.radius||18)+(p.orbit||35)+12);
                    let aim = Math.atan2(best.y - gy, best.x - gx) + (Math.random()-0.5)*0.08;
                    bullets.push({ x: gx, y: gy, vx: Math.cos(aim)*19, vy: Math.sin(aim)*19, dmg: Math.max(220, Math.floor((p.damage||25) * 0.85)), owner: p, pierce: 2 + Math.floor((p.freedomLvl||1)/2), hitIds: [], life: 55, auth: isAuthoritative });
                    spawnJuice(gx, gy, '#ffd43b', 2);
                }
                if (!p.isRemote) playSFX('shot');
            }
        }
    }
    if (p.aceCards) {
        p.aceTimer = (p.aceTimer || 0) + 1;
        let fireCd = Math.max(5, 18 - ((p.aceLvl || 1) - 1) * 4);
        if (p.aceTimer >= fireCd && enemies.length > 0 && shotCards.length < 75) {
            p.aceTimer = 0;
            let best = enemies.filter(z=>!z.dead).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
            if (best) {
                let baseAim = Math.atan2(best.y - p.y, best.x - p.x), spreadCount = Math.min(5, 1 + Math.floor((p.aceLvl || 1) / 2));
                for (let scI = 0; scI < spreadCount; scI++) {
                    let offset = (scI - (spreadCount - 1) / 2) * 0.16, aim = baseAim + offset, sIdx = Math.floor(Math.random() * 4);
                    shotCards.push({ x: p.x, y: p.y, vx: Math.cos(aim) * 14, vy: Math.sin(aim) * 14, spin: aim, sIdx: sIdx, red: sIdx === 1 || sIdx === 2, dmg: Math.max(420, Math.floor((p.damage||25) * 1.5)), owner: p, pierce: 3 + (p.aceLvl || 1), hitIds: [], life: 75, auth: isAuthoritative });
                }
                if (!p.isRemote) playTone(900 + Math.random()*200, 'triangle', 0.05, 0.05);
            }
        }
    }
    if (p.starfall) {
        p.starfallTimer = (p.starfallTimer || 0) + 1;
        let cd = Math.max(14, 34 - ((p.starfallLvl || 1) - 1) * 5);
        if (p.starfallTimer >= cd && enemies.length > 0 && starBolts.length < 40) {
            p.starfallTimer = 0;
            let count = 1 + (p.starfallLvl || 1), sorted = enemies.filter(z => !z.dead).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
            for (let s = 0; s < Math.min(count, sorted.length); s++) {
                let tgt = sorted[s], aim = Math.atan2(tgt.y - p.y, tgt.x - p.x);
                starBolts.push({ x: p.x, y: p.y, vx: Math.cos(aim) * 11, vy: Math.sin(aim) * 11, target: tgt, owner: p, dmg: Math.floor(150 * (p.starfallLvl || 1) + (p.damage||25) * 0.45), life: 90, auth: isAuthoritative });
            }
            if (!p.isRemote) playTone(1100, 'sine', 0.08, 0.05);
        }
    }
}

function update() {
    frameCount++; processGamepadSignals();
    if (booFlashTimer > 0) { booFlashTimer--; if (booFlashTimer === 0) { let bf = document.getElementById('boo-flash'); if(bf) bf.style.display = 'none'; } }
    if(appState === 'MENU' || appState === 'DYING' || appState === 'DEAD' || appState === 'PAUSED' || appState === 'WIN') {
        if (appState === 'MENU') { cams[0].x += 0.4; cams[0].y += 0.4; if(cams[0].x > ARENA_W-canvas.width) cams[0].x = 0; if(cams[0].y > ARENA_H-canvas.height) cams[0].y = 0; }
        if (appState === 'DYING') { if(screenShake>0) screenShake *= 0.8; for(let i=particles.length-1; i>=0; i--) { particles[i].x+=particles[i].vx; particles[i].y+=particles[i].vy; particles[i].a-=particles[i].decay; if(particles[i].a<=0) particles.splice(i,1); } }
        return;
    }

    let isOverdrive = combo >= 15;

    if (onlineMode) {
        const renderTime=performance.now();
        Object.values(remotePlayers).forEach(rp=>smoothPlayer(rp,renderTime));
        if (!partyIsHost) {
            enemies.forEach(z => {
                if (z.tx !== undefined) {
                    if ((z.extrapTicks || 0) < 15 && !z.freeze) {
                        z.tx = Math.max(18, Math.min(ARENA_W - 18, z.tx + (z.vx || 0)));
                        z.ty = Math.max(18, Math.min(ARENA_H - 18, z.ty + (z.vy || 0)));
                        z.extrapTicks = (z.extrapTicks || 0) + 1;
                    }
                    const blend=Date.now()-lastP2PSnapAt<600 ? .42 : .25;
                    z.x += (z.tx-z.x)*blend; z.y += (z.ty-z.y)*blend;
                    z.floatZ += ((z.tz || 0) - z.floatZ) * 0.35;
                }
            });
        }
        if (partyIsHost && appState === 'DRAFT') checkOnlineDraftComplete();
    }

    if(appState==='PLAY'||appState==='COUNTDOWN') {
        for (let i = 0; i < 4; i++) {
            let p = players[i]; if (!p.active) continue;
            p._ox = p.x; p._oy = p.y;
            if (!p.dead) {
                if (p.chilled > 0) p.chilled--;
                let spdMult = ((p.chilled > 0 && !p.doWhatIWant) ? 0.6 : 1.0) * (isOverdrive ? 1.12 : 1.0);
                let mv = Math.hypot(moveVecs[i].x, moveVecs[i].y);
                if (mv > 0.05) {
                    p.x += moveVecs[i].x * p.speed * spdMult; p.y += moveVecs[i].y * p.speed * spdMult;
                    p.facing = Math.atan2(moveVecs[i].y, moveVecs[i].x);
                    if(frameCount % 4 === 0) playerTrail.push({x: p.x, y: p.y, a: isOverdrive ? 0.52 : 0.35, color: isOverdrive ? (frameCount%8===0?'#22d3ee':'#facc15') : playerColors[i]});
                }
                let spinMul = (admin.overclock ? 1.8 : 1.0) * (isOverdrive ? 1.15 : 1.0);
                p.rot += Math.min(0.32, p.rotSpd * spinMul);
            }
        }
        for(let i=0;i<4;i++) for(let j=i+1;j<4;j++) if(players[i].active && !players[i].dead && players[j].active && !players[j].dead) collide(players[i], players[j]);
        mapObjects.forEach(o => { if(o.type === 'bush') return; players.forEach(p => { if(p.active && !p.dead) resolveStaticCollision(p, o); }); });
        for (let i = 0; i < 4; i++) {
            let p = players[i]; if (!p.active) continue;
            if (!p.dead) { p.vx = +(p.x - p._ox).toFixed(2); p.vy = +(p.y - p._oy).toFixed(2); }
            else { p.vx = 0; p.vy = 0; }
        }
        let isAuth = !onlineMode || partyIsHost;
        players.forEach((p, idx) => {
            if(!p.active) return;
            runHeroAbilities(p, Math.hypot(moveVecs[idx].x, moveVecs[idx].y), isAuth);
            if (!p.dead && p.hasMochadaShin && !p.mochadaCutsceneUsed && combo >= 10) {
                p.mochadaCutsceneUsed = true; p.count = Math.max(p.count, 3);
                let cuts = [];
                for (let ci = 0; ci < 7; ci++) cuts.push({ triggerAt: 195 - ci * 14, ang: (Math.random() - 0.5) * 1.4, xOff: Math.random(), yOff: Math.random() });
                mochadaCutscene = { active: true, timer: 240, owner: idx + 1, cuts: cuts };
                if (audioCtx) { playTone(110, 'sawtooth', 1.8, 0.28, true); playTone(440, 'sine', 0.4, 0.12, true); }
            }
        });

        if (onlineMode) {
            Object.values(remotePlayers).forEach(rp => {
                if (!remoteSim[rp.id]) remoteSim[rp.id] = { isRemote: true, id: rp.id, shrine: { active: false } };
                let sim = remoteSim[rp.id];
                Object.assign(sim, rp.kit || {});
                sim.x = rp.renderX !== undefined ? rp.renderX : rp.x;
                sim.y = rp.renderY !== undefined ? rp.renderY : rp.y;
                sim.rot = rp.renderRot !== undefined ? rp.renderRot : (rp.rot || 0);
                sim.rotSpd = rp.rotSpd || 0.08;
                sim.dead = !!rp.dead; sim.hp = rp.hp ?? 100; sim.maxHp = rp.maxHp || 100;
                sim.radius = rp.radius || 18; sim.damage = rp.damage || 25; sim.count = rp.count || 1;
                sim.orbit = rp.orbit || 35; sim.len = rp.len || 30; sim.wid = rp.wid || 8;
                sim.knockback = rp.knockback || 12; sim.shadowMode = rp.shadowMode ? 10 : 0;
                sim.barrierRadius = rp.barrierRadius || 38; sim.barrierColor = rp.barrierColor || '#339af0';
                runHeroAbilities(sim, Math.hypot(rp.vx || 0, rp.vy || 0), partyIsHost);
            });
        }

        if (mochadaCutscene.active) {
            mochadaCutscene.timer--;
            if (audioCtx && mochadaCutscene.cuts) mochadaCutscene.cuts.forEach(c => { if (mochadaCutscene.timer === c.triggerAt) playTone(680 + Math.random()*320, 'triangle', 0.12, 0.22, true); });
            if (mochadaCutscene.timer === 88) {
                screenShake = 22; playSFX('crack');
                if (audioCtx) playTone(900, 'square', 0.45, 0.35, true);
                if (enemies.length > 0 && isAuth) {
                    enemies.forEach(z => { spawnJuice(z.x, z.y, '#fff', 5); spawnJuice(z.x, z.y, '#e03131', 5); spawnSlash(z.x, z.y, Math.random() * Math.PI * 2); });
                    kills += enemies.length; addLuckKills(enemies.length); combo += enemies.length; comboTimer = 150; enemies = []; updateUI();
                }
            }
            if (mochadaCutscene.timer <= 0) mochadaCutscene.active = false;
        }
    }

    if(appState === 'COUNTDOWN' && (coopMode || onlineMode)) {
        if (coopMode) {
            for (let i = 0; i < localPlayerCount; i++) {
                let deadP = players[i]; if (!deadP.active || !deadP.dead) continue;
                let healerNear = players.some((aliveP, j) => i !== j && aliveP.active && !aliveP.dead && Math.hypot(aliveP.x - deadP.x, aliveP.y - deadP.y) < 120);
                if (healerNear) {
                    deadP.reviveTimer++;
                    if (deadP.reviveTimer >= 180) { deadP.dead = false; deadP.hp = deadP.maxHp * 0.5; deadP.reviveTimer = 0; spawnJuice(deadP.x, deadP.y, '#40c057', 15); playSFX('medkit'); updateUI(); spawnDmg(deadP.x, deadP.y, "Revived!"); }
                } else deadP.reviveTimer = 0;
            }
        } else if (onlineMode) {
            let me = players[0];
            if (me.dead) {
                let healerNear = Object.values(remotePlayers).some(rp => !rp.dead && Math.hypot((rp.renderX||rp.x) - me.x, (rp.renderY||rp.y) - me.y) < 125);
                if (healerNear) {
                    me.reviveTimer++;
                    if (me.reviveTimer >= 180) {
                        me.dead = false; me.hp = me.maxHp * 0.5; me.reviveTimer = 0;
                        spawnJuice(me.x, me.y, '#40c057', 15); playSFX('medkit'); updateUI(); spawnDmg(me.x, me.y, "Revived!");
                    }
                } else me.reviveTimer = 0;
            }
        }
    }

    if(appState==='PLAY') {
        if(screenShake>0) screenShake *= 0.8;
        if(comboTimer>0) { comboTimer--; if(comboTimer===0) { combo=0; updateUI(); } }
        players.forEach(p => { if(p.active && p.hitFlash>0) p.hitFlash--; if(p.active && !p.dead && p.regen > 0 && p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + p.regen); if(frameCount%30===0) updateUI(); } });
        for (let i = groundDecals.length - 1; i >= 0; i--) { groundDecals[i].life--; if (groundDecals[i].life <= 0) groundDecals.splice(i, 1); }
        for (let i = prismBeams.length - 1; i >= 0; i--) { prismBeams[i].life--; if (prismBeams[i].life <= 0) prismBeams.splice(i, 1); }
        for (let i = shockwaves.length - 1; i >= 0; i--) { let sw = shockwaves[i]; sw.r += (sw.maxR - sw.r) * 0.16; sw.life -= 0.05; if(sw.life <= 0) shockwaves.splice(i, 1); }
        for (let i = shadowRings.length - 1; i >= 0; i--) {
            let sr = shadowRings[i]; sr.life--; sr.zapTick++;
            if (sr.zapTick >= 24 && (!onlineMode || partyIsHost)) {
                sr.zapTick = 0;
                enemies.forEach(z => { if (!z.dead && Math.hypot(z.x - sr.x, z.y - sr.y) < sr.r) { z.hp -= sr.dmg; z.hit = 8; spawnLightning(sr.x, sr.y, z.x, z.y, '#cc5de8'); spawnDmg(z.x, z.y, sr.dmg); if (z.hp <= 0) killZombie(z, sr.owner); } });
            }
            if (sr.life <= 0) shadowRings.splice(i, 1);
        }
        for (let i = blackHoles.length - 1; i >= 0; i--) {
            let bh = blackHoles[i];
            if (bh.travel > 0) { bh.x += bh.vx; bh.y += bh.vy; bh.travel--; }
            bh.life--;
            if (frameCount % 3 === 0) {
                let pa = Math.random() * Math.PI * 2, pr = bh.pullR * 0.6;
                particles.push({ x: bh.x + Math.cos(pa)*pr, y: bh.y + Math.sin(pa)*pr, vx: -Math.cos(pa)*4.5, vy: -Math.sin(pa)*4.5, r: 2.2, a: 0.9, decay: 0.08, c: Math.random()<0.5?'#ae3ec9':'#e599f7' });
            }
            if (!onlineMode || partyIsHost) {
                enemies.forEach(z => {
                    if (z.dead) return;
                    let dx = bh.x - z.x, dy = bh.y - z.y, d = Math.hypot(dx, dy);
                    if (d < bh.pullR && d > 1) {
                        let pull = (z.tier === 'black' ? 2.1 : 5.2) * (1 - d / (bh.pullR * 1.25)), swirl = Math.atan2(dy, dx) + 0.55;
                        z.x += Math.cos(swirl) * pull; z.y += Math.sin(swirl) * pull;
                        z.bhScale = d < bh.r * 1.4 ? Math.max(0.35, d / (bh.r * 1.4)) : 1;
                    }
                    if (d < bh.r + (z.r || 14) * 0.5 && frameCount % 12 === 0) {
                        let crush = z.tier === 'black' ? bh.dmg * 1.5 : Math.max(bh.dmg * 1.8, z.maxHp * 0.48);
                        z.hp -= crush; z.hit = 8; spawnDmg(z.x, z.y, Math.round(crush));
                        if (z.hp <= 0) { spawnJuice(bh.x, bh.y, '#ae3ec9', 8); killZombie(z, bh.owner); }
                    }
                });
            }
            if (bh.life <= 0) {
                shockwaves.push({ x: bh.x, y: bh.y, r: bh.r, maxR: bh.pullR * 0.85, color: '#ae3ec9', life: 0.9 });
                spawnJuice(bh.x, bh.y, '#ae3ec9', 12);
                if (!onlineMode || partyIsHost) enemies.forEach(z => { if (!z.dead && Math.hypot(z.x - bh.x, z.y - bh.y) < bh.r * 2.2) { let ed = z.tier === 'black' ? bh.dmg * 2.5 : z.hp + 50; z.hp -= ed; spawnDmg(z.x, z.y, Math.round(ed)); if (z.hp <= 0) killZombie(z, bh.owner); } });
                blackHoles.splice(i, 1);
            }
        }
        for (let i = bullets.length - 1; i >= 0; i--) {
            let b = bullets[i]; b.x += b.vx; b.y += b.vy; b.life--;
            for (let j = 0; j < enemies.length; j++) {
                let z = enemies[j];
                if (!z.dead && !b.hitIds.includes(z) && Math.hypot(z.x - b.x, z.y - b.y) < (z.r || 14) + 10) {
                    b.hitIds.push(z);
                    if (b.auth) {
                        z.hp -= b.dmg; z.hit = 7; spawnDmg(z.x, z.y, b.dmg);
                        let k = Math.atan2(b.vy, b.vx); z.x += Math.cos(k)*12; z.y += Math.sin(k)*12;
                        if (z.hp <= 0) killZombie(z, b.owner);
                    }
                    spawnJuice(z.x, z.y, '#ffd43b', 3);
                    b.pierce--; if (b.pierce <= 0) break;
                }
            }
            if (b.life <= 0 || b.pierce <= 0) bullets.splice(i, 1);
        }

        if (!onlineMode || partyIsHost) {
            if (isSpawning && zombiesToSpawn > 0) { spawnTimer++; if (spawnTimer >= (waveModifier.id==='rush'?4:6)) { spawnZombie(); updateUI(); zombiesToSpawn--; spawnTimer = 0; if (zombiesToSpawn <= 0) isSpawning = false; } }
            let now = performance.now();
            if(now-lastMedkitTime > MEDKIT_INTERVAL) { medkits.push({x:50+Math.random()*(ARENA_W-100), y:50+Math.random()*(ARENA_H-100), time: now}); lastMedkitTime=now; }
            for(let i=medkits.length-1; i>=0; i--) if(now - medkits[i].time > 180000) medkits.splice(i,1);
            for(let i=medkits.length-1; i>=0; i--) {
                let taken = false;
                for (let k=0; k<4; k++) { let p = players[k]; if(p.active && !p.dead && Math.hypot(p.x-medkits[i].x, p.y-medkits[i].y) < p.radius+16) { p.hp = Math.min(p.maxHp, p.hp+25); spawnJuice(medkits[i].x, medkits[i].y, '#40c057', 10); spawnDmg(p.x, p.y, "+25"); playSFX('medkit'); taken = true; break; } }
                if (!taken && onlineMode && partyIsHost) {
                    for (let rp of Object.values(remotePlayers)) {
                        let rx = rp.renderX !== undefined ? rp.renderX : rp.x, ry = rp.renderY !== undefined ? rp.renderY : rp.y;
                        if (!rp.dead && Math.hypot(rx - medkits[i].x, ry - medkits[i].y) < (rp.radius||18) + 18) {
                            pushOnlineEvent('heal', medkits[i].x, medkits[i].y, { o: rp.id, r: 25 });
                            spawnJuice(medkits[i].x, medkits[i].y, '#40c057', 10);
                            taken = true; break;
                        }
                    }
                }
                if(taken) { medkits.splice(i,1); updateUI(); }
            }
        }

        for(let i=orbs.length-1; i>=0; i--) {
            let o = orbs[i]; o.x+=o.vx; o.y+=o.vy; o.vx*=0.9; o.vy*=0.9; o.life--;
            let targetHero = players[0], minDist = Infinity;
            players.forEach(p => { if(p.active && !p.dead) { let d = Math.hypot(p.x-o.x, p.y-o.y); if(d < minDist) { minDist = d; targetHero = p; } } });
            let pullRad = targetHero.orbMagnet ? 420 : 180;
            if(minDist < pullRad) { o.x+=(targetHero.x-o.x)*(targetHero.orbMagnet?0.14:0.08); o.y+=(targetHero.y-o.y)*(targetHero.orbMagnet?0.14:0.08); }
            if(minDist < targetHero.radius) { targetHero.hp=Math.min(targetHero.maxHp, targetHero.hp+0.5); playSFX('orb'); orbs.splice(i,1); updateUI(); continue; }
            if(o.life<=0) orbs.splice(i,1);
        }

        for (let i = shotCards.length - 1; i >= 0; i--) {
            let sc = shotCards[i]; sc.x += sc.vx; sc.y += sc.vy; sc.spin += 0.35; sc.life--;
            for (let j = 0; j < enemies.length; j++) {
                let z = enemies[j];
                if (!z.dead && !sc.hitIds.includes(z) && Math.hypot(z.x - sc.x, z.y - sc.y) < (z.r || 14) + 16) {
                    sc.hitIds.push(z);
                    if (sc.auth) {
                        z.hp -= sc.dmg; z.hit = 10; spawnDmg(z.x, z.y, sc.dmg); playSFX('hit');
                        let k = Math.atan2(sc.vy, sc.vx); z.x += Math.cos(k)*14; z.y += Math.sin(k)*14;
                        if (z.hp <= 0) killZombie(z, sc.owner);
                    }
                    spawnJuice(z.x, z.y, sc.red ? '#e03131' : '#ffffff', 3);
                    sc.pierce--; if (sc.pierce <= 0) break;
                }
            }
            if (sc.life <= 0 || sc.pierce <= 0) shotCards.splice(i, 1);
        }

        for (let i = starBolts.length - 1; i >= 0; i--) {
            let sb = starBolts[i];
            if ((!sb.target || sb.target.dead) && enemies.length > 0) { let best = null, bestD = Infinity; enemies.forEach(z => { if (!z.dead) { let d = Math.hypot(z.x - sb.x, z.y - sb.y); if (d < bestD) { bestD = d; best = z; } } }); sb.target = best; }
            if (sb.target && !sb.target.dead) { let aim = Math.atan2(sb.target.y - sb.y, sb.target.x - sb.x); sb.vx = sb.vx * 0.86 + Math.cos(aim) * 11 * 0.14; sb.vy = sb.vy * 0.86 + Math.sin(aim) * 11 * 0.14; }
            sb.x += sb.vx; sb.y += sb.vy; sb.life--;
            if (frameCount % 2 === 0) particles.push({ x: sb.x, y: sb.y, vx: (Math.random()-0.5), vy: (Math.random()-0.5), r: 2.2, a: 0.8, decay: 0.1, c: '#74c0fc' });
            let hitTarget = sb.life <= 0;
            if (!hitTarget) for (let j = 0; j < enemies.length; j++) if (!enemies[j].dead && Math.hypot(enemies[j].x - sb.x, enemies[j].y - sb.y) < (enemies[j].r || 14) + 12) { hitTarget = true; break; }
            if (hitTarget) {
                spawnJuice(sb.x, sb.y, '#74c0fc', 6); spawnJuice(sb.x, sb.y, '#b197fc', 5);
                if (sb.auth) enemies.forEach(z => { if (!z.dead && Math.hypot(z.x - sb.x, z.y - sb.y) < 65) { z.hp -= sb.dmg; z.hit = 10; spawnDmg(z.x, z.y, sb.dmg); if (z.hp <= 0) killZombie(z, sb.owner); } });
                starBolts.splice(i, 1);
            }
        }

        if (!onlineMode || partyIsHost) {
            let allCombatTargets = players.filter(p => p.active);
            if (onlineMode) Object.values(remoteSim).forEach(sim => { if (remotePlayers[sim.id]) allCombatTargets.push(sim); });

            enemies.forEach(z => {
                if(Number.isNaN(z.x) || Number.isNaN(z.y)) { z.x = Math.random()*ARENA_W; z.y = Math.random()*ARENA_H; }
                if(z.facing === undefined || Number.isNaN(z.facing)) z.facing = Math.random() * Math.PI * 2;
                if(z.hit>0) z.hit--; if(z.atk>0) z.atk--;
                if(z.bhScale && z.bhScale < 1) z.bhScale = Math.min(1, z.bhScale + 0.05);

                if (z.polarisStage === 'rising') {
                    z.polarisTimer = (z.polarisTimer || 0) + 1;
                    z.floatZ = Math.min(64, (z.floatZ || 0) + 2.5);
                    z.vx = 0; z.vy = 0;
                    if (frameCount % 3 === 0) particles.push({ x: z.x + (Math.random()-0.5)*16, y: z.y - z.floatZ, vx: 0, vy: -1.8, r: 2.6, a: 0.95, decay: 0.07, c: Math.random()<0.6?'#66d9e8':'#ffd43b' });
                    if (z.polarisTimer >= 30) { z.polarisStage = 'crashing'; z.polarisVel = 0; }
                    return;
                } else if (z.polarisStage === 'crashing') {
                    z.polarisVel = (z.polarisVel || 0) + 4.2;
                    z.floatZ = Math.max(0, (z.floatZ || 0) - z.polarisVel);
                    z.vx = 0; z.vy = 0;
                    if (frameCount % 2 === 0) particles.push({ x: z.x, y: z.y - z.floatZ, vx: (Math.random()-0.5)*2, vy: 2, r: 3, a: 0.9, decay: 0.1, c: '#a5d8ff' });
                    if (z.floatZ <= 0) {
                        z.polarisStage = null; z.floatZ = 0;
                        let own = z.polarisOwner || players[0], lvl = z.polarisLvl || 1;
                        let crashDmg = (z.tier === 'black') ? (650 * lvl + (own.damage || 380) * 1.6) : Math.max(700 * lvl + (own.damage || 380) * 1.6, z.hp + 250);
                        screenShake = Math.max(screenShake, 9);
                        shockwaves.push({ x: z.x, y: z.y, r: 10, maxR: 150, color: '#3bc9db', life: 1 });
                        shockwaves.push({ x: z.x, y: z.y, r: 6, maxR: 92, color: '#ffd43b', life: 0.95 });
                        pushOnlineEvent('sw', z.x, z.y, { r: 150, c: '#3bc9db' });
                        addDecal(z.x, z.y, 75, '#3bc9db', 'star', 70);
                        spawnJuice(z.x, z.y, '#a5d8ff', 14); spawnJuice(z.x, z.y, '#ffd43b', 10);
                        playSFX('polaris');
                        enemies.forEach(nz => {
                            if (!nz.dead && Math.hypot(nz.x - z.x, nz.y - z.y) < 135) {
                                let d = (nz === z) ? crashDmg : Math.floor(crashDmg * 0.7);
                                nz.hp -= d; nz.hit = 10; spawnDmg(nz.x, nz.y, Math.round(d));
                                let k = Math.atan2(nz.y - z.y, nz.x - z.x); nz.x += Math.cos(k)*36; nz.y += Math.sin(k)*36;
                                if (nz.hp <= 0) killZombie(nz, own);
                            }
                        });
                    }
                    return;
                }

                if(z.type === 'necro' && !z.dead && (!z.freeze || z.freeze<=0)) { z.summonCd--; if(z.summonCd<=0 && enemies.length<120) { z.summonCd=260; spawnZombie(false, 'rusher'); } }
                if(z.freeze && z.freeze > 0) { z.freeze--; z.vx = 0; z.vy = 0; if(z.freeze % 15 === 0) spawnJuice(z.x, z.y, '#e9ecef', 1); }
                else {
                    if(z.burn > 0) { z.burn--; if(z.burn % 20 === 0) { z.hp -= (z.burnDmg || 2); spawnJuice(z.x, z.y, '#ff922b', 1); } if(z.hp <= 0 && !z.dead) { killZombie(z, players[0]); return; } }
                    let currentSpd = z.spd; if(z.slow > 0) { z.slow--; currentSpd = z.spd * (z.slowFactor || 0.5); if(z.slow % 10 === 0) spawnJuice(z.x, z.y, '#a5d8ff', 1); }
                    if(z.scared && z.scared > 0) {
                        z.scared--; z.facing = Math.atan2(z.y - (z.scareOriginY||ARENA_H/2), z.x - (z.scareOriginX||ARENA_W/2));
                        z.vx = Math.cos(z.facing)*currentSpd*1.35; z.vy = Math.sin(z.facing)*currentSpd*1.35;
                        z.x += z.vx; z.y += z.vy;
                    } else {
                        let bestTarget = null, bestD = Infinity;
                        allCombatTargets.forEach(t => { if(!t.dead && (t.shadowMode||0) <= 0) { let d = Math.hypot(t.x-z.x, t.y-z.y); if(d < bestD) { bestD = d; bestTarget = t; } } });
                        if(!bestTarget) {
                            if(Math.random() < 0.02) z.facing += (Math.random() - 0.5) * 1.2;
                            z.vx = Math.cos(z.facing)*currentSpd*0.5; z.vy = Math.sin(z.facing)*currentSpd*0.5;
                            z.x += z.vx; z.y += z.vy;
                            let zr = z.r || 14;
                            if(z.x < zr || z.x > ARENA_W - zr) { z.x = Math.max(zr, Math.min(ARENA_W - zr, z.x)); z.facing = Math.PI - z.facing; }
                            if(z.y < zr || z.y > ARENA_H - zr) { z.y = Math.max(zr, Math.min(ARENA_H - zr, z.y)); z.facing = -z.facing; }
                        } else {
                            z.facing=Math.atan2(bestTarget.y-z.y, bestTarget.x-z.x);
                            z.vx = Math.cos(z.facing)*currentSpd; z.vy = Math.sin(z.facing)*currentSpd;
                            z.x += z.vx; z.y += z.vy;
                        }
                    }
                    mapObjects.forEach(o => { if(o.type !== 'bush') resolveStaticCollision(z, o); });
                }
                allCombatTargets.forEach(p => {
                    if(!p.dead && p.barrier && p.barrierRadius > (p.radius||18) + 30 && !p.doWhatIWant) {
                        let dist = Math.hypot(z.x - p.x, z.y - p.y), bRad = p.barrierRadius + (z.r || 14);
                        if(dist < bRad && dist > 0) {
                            let k = Math.atan2(z.y - p.y, z.x - p.x), push = bRad - dist; z.x += Math.cos(k) * push; z.y += Math.sin(k) * push;
                            if(!z.dead && z.hit <= 0) { let slamDmg = 65 * (p.barrierLvl || 1); z.hp -= slamDmg; z.hit = 12; spawnDmg(z.x, z.y, slamDmg); spawnJuice(z.x, z.y, p.barrierColor, 2); if(z.hp <= 0) killZombie(z, p); }
                        }
                    }
                });
            });

            for(let i=0;i<enemies.length;i++) for(let j=i+1;j<enemies.length;j++) if(!enemies[i].polarisStage && !enemies[j].polarisStage) collide(enemies[i], enemies[j]);

            allCombatTargets.forEach(p => {
                if(!p.dead && !p.freedom) {
                    for(let i=0; i<p.count; i++) {
                        let ang = p.rot + (i*Math.PI*2/p.count), off = (p.radius||18)+p.orbit, sx=p.x+Math.cos(ang)*off, sy=p.y+Math.sin(ang)*off, ex=p.x+Math.cos(ang)*(off+p.len), ey=p.y+Math.sin(ang)*(off+p.len);
                        enemies.forEach(z => {
                            if(z.hit>0||z.dead||z.polarisStage) return;
                            if(distSeg(z.x,z.y, sx,sy, ex,ey) < (z.r||14)+(p.wid||8)/2) {
                                let d = admin.overclock ? 9999 : p.damage;
                                z.hp-=d; z.hit = p.doWhatIWant ? 3 : 10;
                                if (p.fire || p.satanBoth) { z.burn = 120; z.burnDmg = 2 * (p.fireLvl || p.satanLvl || 1); }
                                if (p.ice || p.satanBoth) { z.slow = 120; z.slowFactor = Math.max(0.15, 0.5 - ((p.iceLvl||p.satanLvl||1)-1)*0.1); }
                                if (p.adminOutput) { z.freeze = 180; z.lightningAura = true; spawnLightning(p.x, p.y, z.x, z.y); pushOnlineEvent('lt',p.x,p.y,{x2:Math.round(z.x),y2:Math.round(z.y),c:'#ffff00'}); }
                                if (p.polarisEnchant) {
                                    if (z.hp > 0) liftPolarisZombie(z, p);
                                    else {
                                        let lifted = 0;
                                        for (let pi = 0; pi < enemies.length && lifted < 2; pi++) {
                                            let nz = enemies[pi];
                                            if (nz !== z && !nz.dead && !nz.polarisStage && Math.hypot(nz.x - z.x, nz.y - z.y) < 150) { liftPolarisZombie(nz, p); lifted++; }
                                        }
                                    }
                                }
                                spawnJuice(z.x,z.y,p.satanBoth?(i%2===0?'#ff4d00':'#3bc9db'):(p.polarisEnchant?'#66d9e8':'#fff'),2);
                                spawnDmg(z.x,z.y,d); playSFX('hit'); spawnSlash(z.x, z.y, ang + Math.PI/2);
                                let kbResist = (z.type === 'brute' || z.tier === 'black') && !p.doWhatIWant ? 0.25 : 1;
                                let k = Math.atan2(z.y-p.y, z.x-p.x); z.x+=Math.cos(k)*(p.knockback||12)*kbResist; z.y+=Math.sin(k)*(p.knockback||12)*kbResist;
                                if (p.phantomChain) {
                                    let chains = 2 + (p.phantomLvl || 1), cDmg = Math.max(55, Math.floor(d * 0.6)), chained = 0;
                                    for (let ci = 0; ci < enemies.length && chained < chains; ci++) {
                                        let nz = enemies[ci];
                                        if (nz !== z && !nz.dead && Math.hypot(nz.x - z.x, nz.y - z.y) < 170) {
                                            nz.hp -= cDmg; nz.hit = 8; spawnLightning(z.x, z.y, nz.x, nz.y); pushOnlineEvent('lt',z.x,z.y,{x2:Math.round(nz.x),y2:Math.round(nz.y),c:'#ffff00'}); spawnDmg(nz.x, nz.y, cDmg);
                                            if (nz.hp <= 0) killZombie(nz, p);
                                            chained++;
                                        }
                                    }
                                }
                                if(z.hp<=0) killZombie(z, p);
                            }
                        });
                    }
                }
                if(!p.dead && p.cometOrbit > 0) {
                    let cCount = Math.min(4, 1 + p.cometOrbit);
                    for(let ci=0; ci<cCount; ci++) {
                        let ca = (p.rot * -1.4) + (ci * Math.PI * 2 / cCount), cr = (p.radius||18) + p.orbit + p.len + 26;
                        let cx = p.x + Math.cos(ca)*cr, cy = p.y + Math.sin(ca)*cr;
                        enemies.forEach(z => { if(!z.dead && z.hit<=0 && Math.hypot(z.x-cx, z.y-cy) < (z.r||14)+16) { let cd = 180 * p.cometOrbit; z.hp-=cd; z.hit=10; spawnDmg(z.x,z.y,cd); spawnJuice(cx,cy,'#74c0fc',4); if(z.hp<=0) killZombie(z,p); } });
                    }
                }
            });
        }

        let zDmg = 0.35 + ((wave - 1) * 0.035);
        enemies.forEach(z => {
            if (z.polarisStage || z.floatZ > 8) return;
            if(onlineMode&&!partyIsHost)return;
            let zHitDmg = zDmg * (z.dmgMult || 1);
            if(onlineMode&&!z.dead&&z.atk<=0){
                for(const rp of Object.values(remotePlayers)){
                    if(rp.dead||Math.hypot(rp.renderX-z.x,rp.renderY-z.y)>=(rp.radius||18)+(z.r||14))continue;
                    if(z.type==='cryo'&&!rp.doWhatIWant)pushOnlineEvent('chill',rp.x,rp.y,{o:rp.id});
                    damageLedger[rp.id]=(damageLedger[rp.id]||0)+Math.max(.1,zHitDmg-(rp.armor||0));
                    z.atk=30;break;
                }
            }
            players.forEach(p => {
                if(p.active && !p.dead && Math.hypot(p.x-z.x, p.y-z.y) < p.radius+(z.r||14) && !admin.god && z.atk <= 0 && !z.dead) {
                    p.hp -= Math.max(0.1, zHitDmg - p.armor); z.atk = 30; screenShake = 0.8; p.hitFlash = 5;
                    if(z.type === 'cryo' && !p.doWhatIWant) p.chilled = 90;
                    updateUI();
                    if(p.hp <= 0) {
                        p.dead = true; playSFX('crack'); spawnJuice(p.x, p.y, playerColors[p.idx], 20); updateUI();
                        if (!onlineMode) {
                            if (players.every(pl => !pl.active || pl.dead)) triggerDeath();
                        } else if (partyIsHost) {
                            let anyRemoteAlive = Object.values(remotePlayers).some(rp => !rp.dead);
                            if (!anyRemoteAlive) { db.collection('parties').doc(partyCode).update({...buildHostRoomNetPacket(false),state:'DEAD'}); triggerDeath(); }
                        }
                    }
                }
            });
        });

        if (onlineMode && partyIsHost) {
            let allDead = players[0].dead && Object.values(remotePlayers).every(rp => rp.dead);
            if (allDead) { db.collection('parties').doc(partyCode).update({...buildHostRoomNetPacket(false),state:'DEAD'}); triggerDeath(); }
        }

        let c = enemies.length; enemies = enemies.filter(z=>!z.dead);
        if (!onlineMode || partyIsHost) {
            if (luckKills >= 1000 && appState === 'PLAY') { updateUI(); triggerLuckBurst(); }
            else if(enemies.length!==c || (enemies.length === 0 && zombiesToSpawn === 0 && !isSpawning && appState === 'PLAY')) { updateUI(); checkWave(); }
        }
    }

    players.forEach(p => { if(p.active) { p.x=Math.max(p.radius,Math.min(ARENA_W-p.radius,p.x)); p.y=Math.max(p.radius,Math.min(ARENA_H-p.radius,p.y)); } });
    if(onlineMode && ['PLAY','COUNTDOWN','DRAFT'].includes(appState))syncOnlineTick();
    if(appState !== 'MENU' && appState !== 'DEAD' && appState !== 'DYING' && appState !== 'WIN') {
        let viewSizes = getSplitRects();
        for (let i = 0; i < viewSizes.length; i++) {
            let vr = viewSizes[i], p = players[i];
            if(onlineMode&&p.dead){
                const ally=Object.values(remotePlayers).find(a=>!a.dead);
                if(ally)p={x:ally.renderX,y:ally.renderY};
            }
            targetCams[i].x = Math.max(0, Math.min(ARENA_W - vr.w, p.x - vr.w / 2));
            targetCams[i].y = Math.max(0, Math.min(ARENA_H - vr.h, p.y - vr.h / 2));
            cams[i].x += (targetCams[i].x - cams[i].x) * 0.14;
            cams[i].y += (targetCams[i].y - cams[i].y) * 0.14;
        }
    }
    for(let i=particles.length-1; i>=0; i--) { particles[i].x+=particles[i].vx; particles[i].y+=particles[i].vy; particles[i].a-=particles[i].decay; if(particles[i].a<=0) particles.splice(i,1); }
    for(let i=damageTexts.length-1; i>=0; i--) { damageTexts[i].y-=1.25; damageTexts[i].a-=0.032; damageTexts[i].scale=Math.max(1, damageTexts[i].scale-0.08); if(damageTexts[i].a<=0) damageTexts.splice(i,1); }
    for(let i=slashes.length-1; i>=0; i--) { slashes[i].life-=0.15; if(slashes[i].life<=0) slashes.splice(i,1); }
    for(let i=playerTrail.length-1; i>=0; i--) { playerTrail[i].a-=0.05; if(playerTrail[i].a<=0) playerTrail.splice(i,1); }
    for(let i=lightnings.length-1; i>=0; i--) { lightnings[i].life--; if(lightnings[i].life<=0) lightnings.splice(i,1); }
}

let splitRectCache = Object.create(null);
function getSplitRects() {
    let W = canvas.width, H = canvas.height;
    let targets;
    if (!coopMode || localPlayerCount <= 1) targets = [{ x: 0, y: 0, w: W, h: H, idx: 0 }];
    else if (localPlayerCount === 2) targets = [{ x: 0, y: 0, w: W / 2, h: H, idx: 0 }, { x: W / 2, y: 0, w: W / 2, h: H, idx: 1 }];
    else if (localPlayerCount === 3) targets = [{ x: 0, y: 0, w: W / 2, h: H / 2, idx: 0 }, { x: W / 2, y: 0, w: W / 2, h: H / 2, idx: 1 }, { x: 0, y: H / 2, w: W, h: H / 2, idx: 2 }];
    else targets = [{ x: 0, y: 0, w: W / 2, h: H / 2, idx: 0 }, { x: W / 2, y: 0, w: W / 2, h: H / 2, idx: 1 }, { x: 0, y: H / 2, w: W / 2, h: H / 2, idx: 2 }, { x: W / 2, y: H / 2, w: W / 2, h: H / 2, idx: 3 }];
    const active = new Set(targets.map(r => r.idx));
    targets.forEach(target => {
        let current = splitRectCache[target.idx];
        if (!current || Math.abs(current.w - W) > W * 0.9 || Math.abs(current.h - H) > H * 0.9) splitRectCache[target.idx] = {...target};
        else {
            // Frame-rate-independent easing: smooth but settles quickly without a jarring snap.
            let ease = 0.22;
            for (let key of ['x','y','w','h']) current[key] += (target[key] - current[key]) * ease;
            if (Math.abs(current.x-target.x)<0.35) current.x=target.x;
            if (Math.abs(current.y-target.y)<0.35) current.y=target.y;
            if (Math.abs(current.w-target.w)<0.35) current.w=target.w;
            if (Math.abs(current.h-target.h)<0.35) current.h=target.h;
        }
    });
    Object.keys(splitRectCache).forEach(k => { if (!active.has(Number(k))) delete splitRectCache[k]; });
    return targets.map(r => ({...splitRectCache[r.idx], idx:r.idx}));
}

function drawWaypoint(ctx, fromX, fromY, toX, toY, color, icon, viewW, viewH, label) {
    let dx = toX - fromX, dy = toY - fromY, halfW = (viewW || canvas.width) / 2 - 34, halfH = (viewH || canvas.height) / 2 - 34;
    if (Math.abs(dx) > halfW || Math.abs(dy) > halfH) {
        let angle = Math.atan2(dy, dx), scale = Math.min(halfW / (Math.abs(dx) || 1), halfH / (Math.abs(dy) || 1));
        let ptrX = fromX + dx * scale, ptrY = fromY + dy * scale;
        ctx.save(); ctx.translate(ptrX, ptrY); ctx.rotate(angle);
        ctx.fillStyle = color; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-9, 10); ctx.lineTo(-9, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
        ctx.save(); ctx.translate(ptrX - Math.cos(angle) * 26, ptrY - Math.sin(angle) * 26);
        ctx.font = '900 13px Nunito'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label ? `${icon} ${label}` : icon, 0, 0);
        ctx.restore();
    }
}

function drawAmericanFlag(ctx, x, y, rad, t) {
    ctx.save();
    let poleX = x - rad * 0.55, poleTopY = y - rad * 2.1;
    ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(poleX, y - rad * 0.4); ctx.lineTo(poleX, poleTopY); ctx.stroke();
    ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(poleX, poleTopY - 2, 3.5, 0, Math.PI * 2); ctx.fill();
    let fw = 30, fh = 19, stripeH = fh / 7;
    for (let s = 0; s < 7; s++) {
        let wave1 = Math.sin(t * 5 + s * 0.4) * 2, wave2 = Math.sin(t * 5 + 1.5 + s * 0.4) * 3.5;
        ctx.fillStyle = s % 2 === 0 ? '#d62828' : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(poleX, poleTopY + s * stripeH);
        ctx.quadraticCurveTo(poleX + fw * 0.5, poleTopY + s * stripeH + wave1, poleX + fw, poleTopY + s * stripeH + wave2);
        ctx.lineTo(poleX + fw, poleTopY + (s + 1) * stripeH + wave2);
        ctx.quadraticCurveTo(poleX + fw * 0.5, poleTopY + (s + 1) * stripeH + wave1, poleX, poleTopY + (s + 1) * stripeH);
        ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#1d3557';
    ctx.beginPath();
    ctx.moveTo(poleX, poleTopY); ctx.lineTo(poleX + fw * 0.45, poleTopY + Math.sin(t*5)*1.5);
    ctx.lineTo(poleX + fw * 0.45, poleTopY + fh * 0.55 + Math.sin(t*5)*1.5); ctx.lineTo(poleX, poleTopY + fh * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    for(let sx=0;sx<3;sx++) for(let sy=0;sy<2;sy++) ctx.fillRect(poleX + 2.5 + sx*4, poleTopY + 2.5 + sy*4, 1.5, 1.5);
    ctx.restore();
}

function drawReferenceAuras(ctx, p, px, py, rad, t) {
    if (p.dead) return;
    if (p.mochadaAura) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 2.2);
        let r1 = rad + 22 + Math.sin(t * 6) * 5;
        ctx.strokeStyle = 'rgba(224,49,49,0.28)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, r1, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#e03131'; ctx.lineWidth = 2.5;
        for (let k = 0; k < 4; k++) { let a = k * Math.PI / 2; ctx.beginPath(); ctx.arc(0, 0, r1 + 6, a, a + 0.8); ctx.stroke(); }
        ctx.restore();
    }
    if (p.satanBoth) {
        ctx.save(); ctx.translate(px, py);
        for (let k = 0; k < 2; k++) {
            let a = t * 2.6 + k * Math.PI, ox = Math.cos(a) * (rad + 26), oy = Math.sin(a) * (rad + 26);
            ctx.fillStyle = k === 0 ? 'rgba(255,77,0,0.3)' : 'rgba(59,201,219,0.3)'; ctx.beginPath(); ctx.arc(ox, oy, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = k === 0 ? '#ff4d00' : '#3bc9db'; ctx.beginPath(); ctx.arc(ox, oy, 5.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.rotate(-t * 1.5); ctx.strokeStyle = 'rgba(255,212,59,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([8, 10]);
        ctx.beginPath(); ctx.arc(0, 0, rad + 26, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }
    if (p.hiCasden) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 1.2);
        let mr = rad + 20 + Math.sin(t * 4) * 4;
        ctx.strokeStyle = 'rgba(64,192,87,0.45)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, mr, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 6; k++) { let a = k * Math.PI / 3; ctx.fillStyle = k % 2 === 0 ? '#40c057' : '#ffd43b'; ctx.beginPath(); ctx.arc(Math.cos(a) * mr, Math.sin(a) * mr, 3.5, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
    }
    if (p.noShade) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(-t * 2.4);
        ctx.strokeStyle = 'rgba(121,80,242,0.55)'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.arc(0, 0, rad + 16, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (p.changeWorld) {
        ctx.save(); ctx.translate(px, py);
        let cr = rad + 28; ctx.strokeStyle = 'rgba(13,202,240,0.45)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.stroke();
        ctx.save(); ctx.rotate(-t * 1.8);
        for (let k = 0; k < 12; k++) { let a = k * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.cos(a)*(cr-4), Math.sin(a)*(cr-4)); ctx.lineTo(Math.cos(a)*(cr+3), Math.sin(a)*(cr+3)); ctx.stroke(); }
        ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0, -(cr - 6)); ctx.stroke();
        ctx.rotate(-t * 3.5); ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(cr - 10, 0); ctx.stroke();
        ctx.restore(); ctx.restore();
    }
    if (p.walkIn) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 1.1);
        let sr = rad + 34 + Math.sin(t * 5) * 4;
        for (let k = 0; k < 6; k++) { let a = k * Math.PI / 3; ctx.fillStyle = 'rgba(252,196,25,0.16)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, sr, a, a + 0.28); ctx.closePath(); ctx.fill(); }
        ctx.restore();
    }
    if (p.boo) {
        ctx.save(); ctx.translate(px, py);
        for (let k = 0; k < 3; k++) {
            let a = t * 2.1 + k * (Math.PI * 2 / 3), gx = Math.cos(a) * (rad + 26), gy = Math.sin(a) * (rad + 26);
            ctx.fillStyle = 'rgba(204,93,232,0.5)'; ctx.beginPath(); ctx.arc(gx, gy, 7, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx - 2, gy - 1, 1.8, 0, Math.PI * 2); ctx.arc(gx + 2, gy - 1, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }
    if (p.doWhatIWant) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 3.2);
        let hr = rad + 15 + Math.sin(t * 7) * 3;
        ctx.strokeStyle = 'rgba(13,202,240,0.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, hr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#0dcaf0'; ctx.lineWidth = 2.5; ctx.beginPath();
        for (let k = 0; k < 6; k++) { let a = k * Math.PI / 3; if (k===0) ctx.moveTo(Math.cos(a)*(hr+4), Math.sin(a)*(hr+4)); else ctx.lineTo(Math.cos(a)*(hr+4), Math.sin(a)*(hr+4)); }
        ctx.closePath(); ctx.stroke(); ctx.restore();
    }
    if (p.brayden) {
        ctx.save(); ctx.translate(px, py);
        let pulse = (t * 2.2) % 1, br = rad + 6 + pulse * 36;
        ctx.strokeStyle = `rgba(252,196,25,${0.65 * (1 - pulse)})`; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, br, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
}

function drawTierAuras(ctx, p, px, py, rad, t) {
    if (p.dead) return;
    if (combo >= 15) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 4);
        let or = rad + 14 + Math.sin(t * 10) * 4;
        ctx.strokeStyle = 'rgba(34,211,238,0.65)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, or, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.setLineDash([7, 7]);
        ctx.beginPath(); ctx.arc(0, 0, or + 5, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }
    if (p.hasCelestial) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 0.9);
        let cr = rad + 18 + Math.sin(t * 5) * 4;
        ctx.fillStyle = 'rgba(252,196,25,0.16)'; ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(252,196,25,0.65)'; ctx.lineWidth = 2; ctx.stroke();
        for (let k = 0; k < 8; k++) { let a = k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a)*(cr-4), Math.sin(a)*(cr-4)); ctx.lineTo(Math.cos(a)*(cr+6), Math.sin(a)*(cr+6)); ctx.stroke(); }
        ctx.restore();
    }
    if (p.fire && !p.satanBoth) {
        ctx.save(); ctx.translate(px, py);
        for (let k = 0; k < 3; k++) { let a = t * 3.1 + k * (Math.PI * 2 / 3), fx = Math.cos(a)*(rad+12), fy = Math.sin(a)*(rad+12); ctx.fillStyle = 'rgba(255,146,43,0.45)'; ctx.beginPath(); ctx.arc(fx, fy, 6, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(fx, fy, 3, 0, Math.PI*2); ctx.fill(); }
        ctx.restore();
    }
    if (p.ice && !p.satanBoth) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(-t * 1.8);
        ctx.strokeStyle = 'rgba(165,216,255,0.65)'; ctx.lineWidth = 2;
        for (let k = 0; k < 4; k++) { let a = k * Math.PI / 2, ix = Math.cos(a)*(rad+14), iy = Math.sin(a)*(rad+14); ctx.strokeRect(ix-3, iy-3, 6, 6); }
        ctx.restore();
    }
    if (p.regen > 0) {
        ctx.save(); ctx.translate(px, py);
        let rp = (t * 1.5) % 1;
        ctx.strokeStyle = `rgba(64,192,87,${0.5*(1-rp)})`; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, rad + 4 + rp * 20, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if ((p.lunarTide || 0) > 0) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 1.4);
        ctx.strokeStyle = 'rgba(177,151,252,0.55)'; ctx.lineWidth = 2.5; ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(0, 0, rad + 24, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (p.starfall || p.chronos || p.frostNova || p.phantomChain || (p.prismBeam||0)>0 || (p.quantumBlink||0)>0 || p.universalEnchant || p.polarisEnchant || p.aceCards) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(t * 1.9);
        let er = rad + 20;
        if (p.prismBeam > 0) { ['#ff2a55','#ffd43b','#40c057','#0dcaf0'].forEach((col, ci) => { ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, er + ci*2.5, ci*1.5, ci*1.5 + 1.1); ctx.stroke(); }); }
        else if (p.universalEnchant) { ctx.strokeStyle = 'rgba(174,62,201,0.7)'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(0, 0, er, 0, Math.PI*2); ctx.stroke(); }
        else if (p.polarisEnchant) { ctx.strokeStyle = 'rgba(102,217,232,0.75)'; ctx.lineWidth = 2.5; ctx.beginPath(); for(let k=0;k<8;k++){ let r2=k%2===0?er+6:er-3, a=k*Math.PI/4; if(k===0) ctx.moveTo(Math.cos(a)*r2,Math.sin(a)*r2); else ctx.lineTo(Math.cos(a)*r2,Math.sin(a)*r2); } ctx.closePath(); ctx.stroke(); }
        else { ctx.strokeStyle = p.frostNova ? 'rgba(116,192,252,0.6)' : (p.phantomChain ? 'rgba(240,101,149,0.65)' : 'rgba(224,49,49,0.55)'); ctx.lineWidth = 2.5; ctx.setLineDash([10, 6]); ctx.beginPath(); ctx.arc(0, 0, er, 0, Math.PI * 2); ctx.stroke(); }
        ctx.restore();
    }
    if (p.adminOutput || p.hasAdminSword || p.hasAdminAwake || p.hasAdminBan || (p.adminNuke||0)>0) {
        ctx.save(); ctx.translate(px, py);
        if (p.adminOutput) {
            ctx.strokeStyle = '#ff2a55'; ctx.lineWidth = 4; ctx.beginPath(); for(let k=0; k<=8; k++) { let a = (Math.PI*2/8)*k + t*3, r = rad + 10 + Math.random()*12; if(k===0) ctx.moveTo(Math.cos(a)*r, Math.sin(a)*r); else ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r); } ctx.closePath(); ctx.stroke();
            ctx.strokeStyle='#ffff00'; ctx.lineWidth=1.8; ctx.stroke();
        }
        if (p.hasAdminAwake || p.hasAdminSword || p.hasAdminBan || (p.adminNuke||0)>0) {
            ctx.rotate(-t * 2.8);
            let ar = rad + 26 + Math.sin(t * 7) * 4;
            ctx.strokeStyle = 'rgba(255,0,40,0.55)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, ar, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.stroke();
        }
        ctx.restore();
    }
}

function drawHeroEntity(ctx, p, colorIdx, label, t, moving, showReviveHint) {
    let px = p.renderX !== undefined ? p.renderX : p.x, py = p.renderY !== undefined ? p.renderY : p.y;
    let rad = p.radius || 18, baseCol = playerColors[colorIdx % 4], darkCol = playerDarkColors[colorIdx % 4];
    drawReferenceAuras(ctx, p, px, py, rad, t);
    drawTierAuras(ctx, p, px, py, rad, t);
    if (p.barrier && !p.dead && (p.barrierRadius || 38) > rad + 22) {
        let br = p.barrierRadius || 38, bc = p.barrierColor || '#339af0';
        ctx.save();
        ctx.globalAlpha = 0.16; ctx.fillStyle = bc; ctx.beginPath(); ctx.arc(px, py, br, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 0.35; ctx.strokeStyle = bc; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(px, py, br, 0, Math.PI*2); ctx.stroke();
        ctx.globalAlpha = 0.95; ctx.lineWidth = 2.5;
        for(let layers = 0; layers < 2; layers++) { ctx.beginPath(); for(let k=0; k<=12; k++) { let a = (Math.PI*2/12)*k + (t * (layers % 2 === 0 ? 2.2 : -2.2)), rVar = br + Math.sin(t*8 + k*2)*5; if(k===0) ctx.moveTo(px + Math.cos(a)*rVar, py + Math.sin(a)*rVar); else ctx.lineTo(px + Math.cos(a)*rVar, py + Math.sin(a)*rVar); } ctx.closePath(); ctx.stroke(); }
        ctx.restore();
    }

    if (p.dead) {
        ctx.save(); ctx.translate(px, py); ctx.fillStyle = '#868e96'; ctx.beginPath(); ctx.roundRect(-12, -15, 24, 30, 8); ctx.fill(); ctx.fillStyle = '#343a40'; ctx.font = '900 12px Nunito'; ctx.textAlign = 'center'; ctx.fillText('RIP', 0, 5);
        if (showReviveHint) {
            if ((p.reviveTimer || 0) > 0) { ctx.fillStyle = '#ff922b'; ctx.fillText(`Reviving (${Math.ceil((180 - p.reviveTimer) / 60)})`, 0, -25); }
            else { ctx.fillStyle = '#40c057'; ctx.fillText('STAND NEAR TO REVIVE', 0, -25); }
        }
        ctx.restore(); return;
    }

    let cnt = p.count || 1, orb = p.orbit || 35, len = p.len || 30, wid = p.wid || 8;
    let rot = p.renderRot !== undefined ? p.renderRot : (p.rot || 0);
    for (let i=0; i<cnt; i++) {
        let ang = rot + (i*Math.PI*2/cnt), sOffset = rad+orb;
        if (p.freedom) {
            let gx = px + Math.cos(ang)*(sOffset+6), gy = py + Math.sin(ang)*(sOffset+6), aim = ang;
            if (enemies.length > 0) {
                let nz = enemies[0], nd = Infinity;
                enemies.forEach(e => { if(!e.dead){ let d=Math.hypot(e.x-gx,e.y-gy); if(d<nd){ nd=d; nz=e; } } });
                if (nz && nd < 520) aim = Math.atan2(nz.y - gy, nz.x - gx);
            }
            ctx.save(); ctx.translate(gx, gy); ctx.rotate(aim);
            ctx.fillStyle = '#343a40'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.roundRect(-8, -4, 24, 7, 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#8b4513'; ctx.beginPath(); ctx.roundRect(-10, -2, 8, 8, 2); ctx.fill();
            ctx.fillStyle = '#495057'; ctx.fillRect(14, -2.5, 10, 4);
            ctx.restore(); continue;
        }
        ctx.strokeStyle='rgba(0,0,0,0.04)'; ctx.lineWidth=len; ctx.beginPath(); ctx.arc(px,py, rad+orb+len/2, ang-0.8, ang, false); ctx.stroke();
        ctx.save(); ctx.translate(px,py); ctx.rotate(ang);
        let mat = swordMaterials[Math.min(7, p.swordTier || 0)];
        if (p.aceCards) {
            let cw = Math.max(20, len*0.72), ch = Math.max(28, len*0.95);
            ctx.translate(sOffset + len*0.55, 0); ctx.rotate(Math.PI/2);
            ctx.drawImage(aceSprites[i % 4], -cw/2, -ch/2, cw, ch);
        } else if (p.satanBoth) {
            let isHell = i % 2 === 0;
            ctx.fillStyle = isHell ? 'rgba(255,77,0,0.3)' : 'rgba(59,201,219,0.3)';
            ctx.beginPath(); ctx.roundRect(sOffset-2, -wid*0.8, len+10, wid*1.6, 8); ctx.fill();
            ctx.fillStyle = isHell ? '#ff4d00' : '#3bc9db'; ctx.strokeStyle = isHell ? '#ffd43b' : '#e7f5ff'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.roundRect(sOffset, -wid/2, len + 6, wid, 6); ctx.fill(); ctx.stroke();
        } else if (p.hasMochadaShin) {
            ctx.fillStyle = 'rgba(224,49,49,0.28)'; ctx.beginPath(); ctx.roundRect(sOffset-2, -wid*0.65, len+18, wid*1.3, 4); ctx.fill();
            ctx.fillStyle = '#111'; ctx.strokeStyle = '#e03131'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(sOffset, -wid/3, len + 15, wid*0.6, 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e03131'; ctx.fillRect(sOffset, -wid, 4, wid*2);
        } else if (p.adminOutput) {
            ctx.fillStyle = 'rgba(255,0,0,0.3)'; ctx.beginPath(); ctx.roundRect(sOffset-2, -wid*0.85, len+4, wid*1.7, 10); ctx.fill();
            ctx.fillStyle = '#ff0000'; ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(sOffset, -wid/2, len, wid, 8); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = '#ffff00'; ctx.beginPath(); ctx.moveTo(sOffset, 0); for(let step=1; step<=4; step++) ctx.lineTo(sOffset + (len/4)*step, (Math.random()-0.5)*(wid*1.3)); ctx.stroke();
        } else if (p.polarisEnchant && (!p.universalEnchant || i % 2 === 1)) {
            ctx.fillStyle = 'rgba(102,217,232,0.3)'; ctx.beginPath(); ctx.roundRect(sOffset-2, -wid*0.85, len+14, wid*1.7, 10); ctx.fill();
            ctx.fillStyle = '#e7f5ff'; ctx.strokeStyle = '#3bc9db'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.roundRect(sOffset, -wid/2, len + 10, wid, 8); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(sOffset + len + 4, 0, 3.5, 0, Math.PI*2); ctx.fill();
        } else if (p.universalEnchant) {
            ctx.fillStyle = 'rgba(174,62,201,0.32)'; ctx.beginPath(); ctx.roundRect(sOffset-2, -wid*0.85, len+14, wid*1.7, 10); ctx.fill();
            ctx.fillStyle = '#14062b'; ctx.strokeStyle = '#cc5de8'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.roundRect(sOffset, -wid/2, len + 10, wid, 8); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#e599f7'; ctx.fillRect(sOffset + 8, -1.5, len - 6, 3);
        } else {
            ctx.fillStyle = mat.color; ctx.strokeStyle = mat.outline; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(sOffset, -wid/2, len, wid, 8); ctx.fill(); ctx.stroke();
            if ((p.swordTier || 0) === 4) { ctx.fillStyle = '#fff'; ctx.fillRect(sOffset + len*0.3, -2, 2, 2); ctx.fillRect(sOffset + len*0.7, 1, 2, 2); }
            else if ((p.swordTier || 0) === 5) { ctx.fillStyle = '#ff0000'; ctx.fillRect(sOffset + len*0.2, -1, len*0.6, 2); }
        }
        if (!p.aceCards) { ctx.fillStyle=(p.swordTier||0)>=1 || p.adminOutput || p.hasMochadaShin || p.satanBoth || p.universalEnchant || p.polarisEnchant ? '#343a40' : '#f5deb3'; ctx.fillRect(sOffset+4, -wid/2-1, 6, wid+2); }
        ctx.restore();
    }
    if ((p.cometOrbit || 0) > 0) {
        let cCount = Math.min(4, 1 + p.cometOrbit);
        for(let ci=0; ci<cCount; ci++) {
            let ca = (rot * -1.4) + (ci * Math.PI * 2 / cCount), cr = rad + orb + len + 26;
            let cx = px + Math.cos(ca)*cr, cy = py + Math.sin(ca)*cr;
            ctx.fillStyle = 'rgba(51,154,240,0.28)'; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = '#74c0fc'; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI*2); ctx.fill();
        }
    }
    let pb = moving ? Math.abs(Math.sin(t*2))*3 : 0;
    ctx.save(); ctx.translate(px,py-pb); ctx.rotate(p.facing || 0);
    if((p.shadowMode || 0) > 0) { ctx.fillStyle = 'rgba(204,93,232,0.35)'; ctx.beginPath(); ctx.arc(0,0,rad+6,0,Math.PI*2); ctx.fill(); ctx.fillStyle = '#000'; }
    else if((p.hitFlash || 0) > 0) ctx.fillStyle='#fff';
    else if((p.chilled || 0) > 0 && !p.doWhatIWant) ctx.fillStyle='#74c0fc';
    else ctx.fillStyle = (colorIdx===0 && admin.god) ? '#fcc419' : baseCol;
    ctx.beginPath(); ctx.arc(0,0,rad,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=(p.shadowMode||0) > 0 ? '#cc5de8' : darkCol; ctx.beginPath(); ctx.roundRect(2,-8,12,16,8); ctx.fill();
    ctx.restore();
    if (p.freedom) drawAmericanFlag(ctx, px, py - pb, rad, t);
    if (label) {
        ctx.save();
        const safeLabel = String(label).slice(0, 14);
        ctx.font = '900 12px Nunito'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const labelY = py - rad - (p.freedom ? 48 : 17), labelW = Math.max(34, ctx.measureText(safeLabel).width + 14);
        ctx.fillStyle = 'rgba(7, 16, 29, 0.82)'; ctx.strokeStyle = baseCol; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(px - labelW/2, labelY - 10, labelW, 20, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.fillText(safeLabel, px, labelY);
        ctx.restore();
    }
}

function drawGroundDecals(ctx, cameraX, cameraY, viewW, viewH, t) {
    groundDecals.forEach(d => {
        if (d.x < cameraX - d.r || d.x > cameraX + viewW + d.r || d.y < cameraY - d.r || d.y > cameraY + viewH + d.r) return;
        let a = Math.min(1, d.life / Math.max(15, d.maxLife * 0.4));
        ctx.save(); ctx.translate(d.x, d.y); ctx.globalAlpha = a * 0.72;
        if (d.type === 'crack') {
            ctx.strokeStyle = d.color; ctx.lineWidth = 3;
            for (let k = 0; k < 6; k++) { let ang = d.rot + k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang)*d.r*0.6, Math.sin(ang)*d.r*0.6); ctx.lineTo(Math.cos(ang+0.25)*d.r, Math.sin(ang+0.25)*d.r); ctx.stroke(); }
        } else if (d.type === 'mandala') {
            ctx.rotate(t * 1.4); ctx.strokeStyle = d.color; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.stroke();
            for (let k = 0; k < 6; k++) { let ang = k * Math.PI / 3; ctx.beginPath(); ctx.arc(Math.cos(ang)*d.r*0.5, Math.sin(ang)*d.r*0.5, d.r*0.35, 0, Math.PI*2); ctx.stroke(); }
        } else if (d.type === 'clock') {
            ctx.rotate(-t * 1.2); ctx.strokeStyle = d.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.stroke();
            for (let k = 0; k < 12; k++) { let ang = k * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.cos(ang)*(d.r-12), Math.sin(ang)*(d.r-12)); ctx.lineTo(Math.cos(ang)*d.r, Math.sin(ang)*d.r); ctx.stroke(); }
        } else if (d.type === 'star') {
            ctx.rotate(t * 1.6); ctx.strokeStyle = d.color; ctx.lineWidth = 3; ctx.beginPath();
            for (let k = 0; k < 8; k++) { let rad = k%2===0?d.r:d.r*0.4, ang = k*Math.PI/4; if(k===0) ctx.moveTo(Math.cos(ang)*rad, Math.sin(ang)*rad); else ctx.lineTo(Math.cos(ang)*rad, Math.sin(ang)*rad); }
            ctx.closePath(); ctx.stroke();
        } else if (d.type === 'ghost') {
            ctx.strokeStyle = d.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(-d.r*0.25, -d.r*0.15, 7, 0, Math.PI*2); ctx.arc(d.r*0.25, -d.r*0.15, 7, 0, Math.PI*2); ctx.fill();
        }
        ctx.restore();
    });
}

function drawWorldScene(cameraX, cameraY, ownerIdx, viewW, viewH) {
    ctx.save(); let sx = (Math.random()-0.5)*screenShake, sy = (Math.random()-0.5)*screenShake; ctx.translate(-cameraX + sx, -cameraY + sy);
    let globalDark = players.some(p => p.active && p.shadowMode > 0);
    if(!globalDark && !adminWeather && turfPattern) {
        ctx.fillStyle = turfPattern;
        ctx.fillRect(Math.floor(cameraX/200)*200, Math.floor(cameraY/200)*200, viewW + 400, viewH + 400);
    }
    let t = performance.now()*0.005;
    drawGroundDecals(ctx, cameraX, cameraY, viewW, viewH, t);

    mapObjects.forEach(o => {
        if(o.x<cameraX-o.s-50||o.x>cameraX+viewW+o.s+50 || o.y<cameraY-o.s-50||o.y>cameraY+viewH+o.s+50) return;
        if(o.type==='pond') { ctx.fillStyle=adminWeather?'#5c0000':'#4dabf7'; ctx.beginPath(); ctx.ellipse(o.x,o.y,o.s,o.s*0.7,0,0,Math.PI*2); ctx.fill(); ctx.fillStyle=adminWeather?'#8a0303':'#74c0fc'; ctx.beginPath(); ctx.ellipse(o.x-o.s*0.2,o.y+o.s*0.15,o.s*0.5,o.s*0.3,0,0,Math.PI*2); ctx.fill(); ctx.fillStyle='rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(o.x+o.s*0.35, o.y-o.s*0.2, o.s*0.25, o.s*0.09, -0.4, 0, Math.PI*2); ctx.fill(); }
        else if(o.type==='stone') { ctx.fillStyle=(globalDark||adminWeather)?'#343a40':'#868e96'; ctx.beginPath(); ctx.ellipse(o.x,o.y,o.s*0.5,o.s*0.4,0,0,Math.PI*2); ctx.fill(); ctx.fillStyle=(globalDark||adminWeather)?'#495057':'#adb5bd'; ctx.beginPath(); ctx.ellipse(o.x-o.s*0.08,o.y-o.s*0.1,o.s*0.35,o.s*0.2,0,0,Math.PI*2); ctx.fill(); }
        else if(o.type==='tree') {
            ctx.fillStyle='rgba(0,0,0,0.08)'; ctx.beginPath(); ctx.ellipse(o.x,o.y+o.s*0.8,o.s*0.6,o.s*0.3,0,0,Math.PI*2); ctx.fill();
            ctx.fillStyle=globalDark?'#212529':(adminWeather?'#111':'#6f4e37'); ctx.fillRect(o.x-o.s*0.1, o.y, o.s*0.2, o.s);
            ctx.fillStyle=globalDark?'#000':(adminWeather?'#400':'#2b8a3e'); ctx.beginPath(); ctx.arc(o.x, o.y-o.s*0.2, o.s*0.6, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(o.x-o.s*0.3, o.y+o.s*0.2, o.s*0.5, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(o.x+o.s*0.3, o.y+o.s*0.2, o.s*0.5, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle=globalDark?'#111':(adminWeather?'#600':'#40c057'); ctx.beginPath(); ctx.arc(o.x-o.s*0.1, o.y-o.s*0.3, o.s*0.32, 0, Math.PI*2); ctx.fill();
        }
        else if(o.type==='bush') {
            ctx.fillStyle=globalDark?'#111':(adminWeather?'#300':'#2f9e44'); ctx.beginPath(); ctx.arc(o.x,o.y,o.s*0.4,0,Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(o.x-o.s*0.2,o.y+o.s*0.1,o.s*0.3,0,Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(o.x+o.s*0.2,o.y+o.s*0.1,o.s*0.3,0,Math.PI*2); ctx.fill();
            ctx.fillStyle=globalDark?'#212529':(adminWeather?'#500':'#51cf66'); ctx.beginPath(); ctx.arc(o.x,o.y-o.s*0.1,o.s*0.22,0,Math.PI*2); ctx.fill();
        }
    });

    shadowRings.forEach(sr => {
        ctx.save(); ctx.translate(sr.x, sr.y); ctx.globalAlpha = Math.min(1, sr.life / 40);
        ctx.fillStyle = 'rgba(20, 5, 38, 0.55)'; ctx.beginPath(); ctx.arc(0, 0, sr.r, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(t * 2); ctx.strokeStyle = '#9775fa'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.stroke(); ctx.restore();
    });
    shockwaves.forEach(sw => { ctx.save(); ctx.globalAlpha = Math.max(0, sw.life); ctx.strokeStyle = sw.color; ctx.lineWidth = 7 * sw.life; ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });
    prismBeams.forEach(pb => {
        ctx.save(); ctx.globalAlpha = pb.life / 16;
        ['#ff2a55','#ffd43b','#40c057','#0dcaf0'].forEach((col, ci) => { ctx.strokeStyle = col; ctx.lineWidth = 10 - ci*2; ctx.beginPath(); ctx.moveTo(pb.x, pb.y); ctx.lineTo(pb.ex, pb.ey); ctx.stroke(); });
        ctx.restore();
    });

    blackHoles.forEach(bh => {
        ctx.save(); ctx.translate(bh.x, bh.y); ctx.globalAlpha = Math.min(1, bh.life / 25);
        ctx.strokeStyle = 'rgba(174, 62, 201, 0.32)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, bh.pullR, 0, Math.PI * 2); ctx.stroke();
        for(let ring=0; ring<3; ring++) {
            ctx.save(); ctx.rotate(t * (3 + ring) * (ring%2===0?1:-1));
            ctx.strokeStyle = ring===0?'#e599f7':(ring===1?'#ae3ec9':'#7950f2'); ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(0, 0, bh.r * (1.55 - ring*0.22), bh.r * 0.65, 0, 0, Math.PI*2); ctx.stroke(); ctx.restore();
        }
        ctx.fillStyle = 'rgba(174, 62, 201, 0.4)'; ctx.beginPath(); ctx.arc(0, 0, bh.r * 1.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#05000a'; ctx.beginPath(); ctx.arc(0, 0, bh.r * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });

    if(!globalDark) playerTrail.forEach(pt => { ctx.fillStyle=pt.color; ctx.save(); ctx.globalAlpha=pt.a; ctx.beginPath(); ctx.arc(pt.x,pt.y,18,0,Math.PI*2); ctx.fill(); ctx.restore(); });

    const drawShrine = (sx, sy) => {
        ctx.save(); ctx.translate(sx, sy);
        ctx.fillStyle = 'rgba(255,212,59,0.22)'; ctx.beginPath(); ctx.arc(0, 0, 32 + Math.sin(t * 3) * 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#e67700'; ctx.fillRect(-13, -12, 5, 24); ctx.fillRect(8, -12, 5, 24);
        ctx.fillStyle = '#ffd43b'; ctx.fillRect(-17, -14, 34, 5);
        ctx.fillStyle = '#1971c2'; ctx.beginPath(); ctx.roundRect(-20, -21, 40, 8, 4); ctx.fill(); ctx.restore();
    };
    players.forEach(p => {
        if (p.active && p.shrine && p.shrine.active) drawShrine(p.shrine.x, p.shrine.y);
        if (p.active && !p.dead && p.frostNovaRing > 0) {
            ctx.save(); ctx.strokeStyle = '#a5d8ff'; ctx.lineWidth = 6;
            ctx.globalAlpha = Math.max(0.15, 1 - p.frostNovaRing / (200 + ((p.frostNovaLvl||1)-1)*35));
            ctx.beginPath(); ctx.arc(p.x, p.y, p.frostNovaRing, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = 'rgba(165, 216, 255, 0.14)'; ctx.fill(); ctx.restore();
        }
    });
    if (onlineMode) Object.values(remotePlayers).forEach(rp => { if(rp.shrine && rp.shrine.active) drawShrine(rp.shrine.x, rp.shrine.y); });

    medkits.forEach(m => { ctx.fillStyle='rgba(64,192,87,0.3)'; ctx.beginPath(); ctx.arc(m.x, m.y, 25 + Math.sin(t*3)*5, 0, Math.PI*2); ctx.fill(); ctx.fillStyle='#fff'; ctx.beginPath(); ctx.roundRect(m.x-14,m.y-12,28,24,8); ctx.fill(); ctx.fillStyle='#fa5252'; ctx.fillRect(m.x-3,m.y-7,6,14); ctx.fillRect(m.x-7,m.y-3,14,6); });
    orbs.forEach(o => { ctx.fillStyle='#b2f2bb'; ctx.beginPath(); ctx.arc(o.x,o.y,3,0,Math.PI*2); ctx.fill(); });
    particles.forEach(p => { ctx.save(); ctx.globalAlpha=p.a; ctx.fillStyle=p.c; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill(); ctx.restore(); });

    if(appState!=='MENU') {
        enemies.forEach(z => {
            if(z.x<cameraX-80||z.x>cameraX+viewW+80||z.y<cameraY-80||z.y>cameraY+viewH+80) return;
            let fz = z.floatZ || 0, by = Math.abs(Math.sin(t+z.seed))*3, sc = z.bhScale || 1;
            if (z.tier === 'black') {
                ctx.save(); ctx.strokeStyle = 'rgba(255,0,68,0.45)'; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(z.x, z.y - fz, (z.r||25) + 6 + Math.sin(t*5+z.seed)*3, 0, Math.PI*2); ctx.stroke(); ctx.restore();
            }
            if (fz > 2) {
                ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.beginPath();
                ctx.ellipse(z.x, z.y + 8, (z.r||14)*Math.max(0.35, 1 - fz/95), (z.r||14)*0.45, 0, 0, Math.PI*2); ctx.fill();
                ctx.strokeStyle = 'rgba(59, 201, 219, 0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(z.x, z.y + 4, (z.r||14)*1.3, 0, Math.PI*2); ctx.stroke();
                ctx.setLineDash([4,4]); ctx.beginPath(); ctx.moveTo(z.x, z.y); ctx.lineTo(z.x, z.y - fz); ctx.stroke(); ctx.restore();
            }
            ctx.save(); ctx.translate(z.x, z.y - by - fz); ctx.scale(sc, sc); ctx.rotate((z.facing || 0) + (fz > 0 ? t * 2.5 : 0));
            let baseColor = z.c1;
            if (z.freeze && z.freeze > 0) baseColor = '#e9ecef'; else if (z.hit>10) baseColor = '#fff'; else if (z.burn>0) baseColor = '#ff922b'; else if (z.slow>0) baseColor = '#a5d8ff'; else if (globalDark) baseColor = '#343a40'; else if (z.adminZombie) baseColor = '#000';
            ctx.fillStyle=baseColor; ctx.beginPath(); ctx.arc(0,0,z.r||14,0,Math.PI*2); ctx.fill();
            if (z.tier === 'black') { ctx.strokeStyle = '#ff0044'; ctx.lineWidth = 2.5; ctx.stroke(); }
            if (z.type === 'brute') { ctx.strokeStyle = '#1e4620'; ctx.lineWidth = 3; ctx.stroke(); }
            if (z.type === 'bomber') { ctx.strokeStyle = (Math.sin(t*12)>0)?'#ffd43b':'#ff2a55'; ctx.lineWidth = 2.5; ctx.stroke(); }
            if (z.type === 'necro') { ctx.strokeStyle = '#e599f7'; ctx.lineWidth = 2.5; ctx.stroke(); }
            if (fz > 0) { ctx.strokeStyle = '#66d9e8'; ctx.lineWidth = 2.5; ctx.stroke(); }
            if (z.adminZombie) { ctx.strokeStyle = '#ff0000'; ctx.lineWidth = 2; ctx.stroke(); }
            ctx.fillStyle=(globalDark && (!z.freeze || z.freeze <= 0))?'#f03e3e':(z.adminZombie ? '#ff0000' : z.c2); ctx.beginPath(); ctx.arc(-5,-4,3,0,Math.PI*2); ctx.arc(-3,4,2,0,Math.PI*2); ctx.fill();
            ctx.strokeStyle=z.hit>10?'#fa5252':(z.tier==='black'?'#ff0044':'#fff'); ctx.lineWidth=3; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(2,-5); ctx.lineTo(6,-1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(2,5); ctx.lineTo(6,1); ctx.stroke(); ctx.restore();
            if (fz > 2) {
                ctx.save(); ctx.translate(z.x, z.y - by - fz - (z.r||14) - 10); ctx.rotate(t * 2);
                ctx.fillStyle = '#ffd43b'; ctx.beginPath();
                for(let k=0;k<8;k++){ let rad=k%2===0?8:3, ang=k*Math.PI/4; if(k===0) ctx.moveTo(Math.cos(ang)*rad,Math.sin(ang)*rad); else ctx.lineTo(Math.cos(ang)*rad,Math.sin(ang)*rad); }
                ctx.closePath(); ctx.fill(); ctx.restore();
            }
            if (z.scared && z.scared > 0) { ctx.save(); ctx.font='900 14px Nunito'; ctx.textAlign='center'; ctx.fillStyle='#cc5de8'; ctx.fillText('😱', z.x, z.y - fz - (z.r||14) - 12); ctx.restore(); }
            if (((z.tier && z.tier !== 'green') || z.type === 'brute') && z.hp < z.maxHp) { let bw = (z.r || 14) * 2.2; ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(z.x - bw/2, z.y - fz - (z.r||14) - 10, bw, 4); ctx.fillStyle = z.tier==='black' ? '#ff0044' : (z.tier === 'red' ? '#ff2a55' : (z.tier === 'orange' ? '#fd7e14' : (z.tier === 'yellow' ? '#fcc419' : '#40c057'))); ctx.fillRect(z.x - bw/2, z.y - fz - (z.r||14) - 10, bw * Math.max(0, z.hp / z.maxHp), 4); }
            if (z.lightningAura && Math.random() < 0.2) { ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(Math.random() * Math.PI * 2); ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, z.r); ctx.lineTo(4, z.r + 5); ctx.lineTo(-2, z.r + 10); ctx.lineTo(2, z.r + 15); ctx.stroke(); ctx.restore(); }
        });

        if (appState === 'PLAY') {
            bullets.forEach(b => {
                ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 4;
                ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.9, b.y - b.vy * 0.9); ctx.stroke();
                ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 3.2, 0, Math.PI*2); ctx.fill();
            });
            shotCards.forEach(sc => { ctx.save(); ctx.translate(sc.x, sc.y); ctx.rotate(sc.spin); ctx.drawImage(aceSprites[sc.sIdx], -10, -14, 20, 28); ctx.restore(); });
            starBolts.forEach(sb => {
                ctx.save(); ctx.translate(sb.x, sb.y); ctx.rotate(t * 4);
                ctx.fillStyle = 'rgba(177,151,252,0.35)'; ctx.beginPath(); ctx.arc(0,0,14,0,Math.PI*2); ctx.fill();
                ctx.fillStyle = '#74c0fc'; ctx.beginPath();
                for (let k = 0; k < 8; k++) { let rad = k % 2 === 0 ? 11 : 4, ang = (k * Math.PI) / 4; if (k === 0) ctx.moveTo(Math.cos(ang)*rad, Math.sin(ang)*rad); else ctx.lineTo(Math.cos(ang)*rad, Math.sin(ang)*rad); }
                ctx.closePath(); ctx.fill(); ctx.restore();
            });
        }

        players.forEach((p, idx) => {
            if(!p.active) return;
            let moving = Math.hypot(moveVecs[idx].x, moveVecs[idx].y) > 0;
            let lbl = coopMode ? (localStorage.getItem('lazyName' + (idx === 0 ? '' : idx + 1)) || `P${idx+1}`) : (onlineMode ? (localStorage.getItem('lazyName') || 'YOU') : '');
            let revHint = appState === 'COUNTDOWN' && ((coopMode && localPlayerCount > 1) || onlineMode);
            drawHeroEntity(ctx, p, idx, lbl, t, moving, revHint);
        });
        if (onlineMode) {
            Object.values(remotePlayers).forEach((rp, rIdx) => {
                let moving = Math.hypot(rp.vx || 0, rp.vy || 0) > 0.1;
                drawHeroEntity(ctx, rp, rIdx + 1, rp.name || 'Teammate', t, moving, appState === 'COUNTDOWN');
            });
        }
    }

    slashes.forEach(sl => { ctx.save(); ctx.translate(sl.x, sl.y); ctx.rotate(sl.ang); ctx.globalAlpha = sl.life; ctx.fillStyle='#fff'; ctx.beginPath(); ctx.ellipse(0,0,25,3,0,0,Math.PI*2); ctx.fill(); ctx.restore(); });
    lightnings.forEach(l => { ctx.save(); ctx.strokeStyle = l.color || '#ffff00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(l.x1, l.y1); let segDx = (l.x2 - l.x1)/4, segDy = (l.y2 - l.y1)/4; for(let i=1; i<4; i++) ctx.lineTo(l.x1 + segDx*i + (Math.random()-0.5)*30, l.y1 + segDy*i + (Math.random()-0.5)*30); ctx.lineTo(l.x2, l.y2); ctx.stroke(); ctx.restore(); });
    damageTexts.forEach(d => { ctx.save(); ctx.globalAlpha=d.a; ctx.translate(d.x, d.y); ctx.scale(d.scale, d.scale); ctx.font='900 17px Nunito'; ctx.textAlign='center'; ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,0.6)'; ctx.strokeText(d.v, 0, 0); ctx.fillStyle=d.col||'#fff'; ctx.fillText(d.v, 0, 0); ctx.restore(); });

    ctx.restore();

    if (appState === 'PLAY' || appState === 'COUNTDOWN') {
        let cx = cameraX + viewW / 2, cy = cameraY + viewH / 2, me = players[ownerIdx];
        ctx.save(); ctx.translate(-cameraX, -cameraY);
        medkits.forEach(m => drawWaypoint(ctx, cx, cy, m.x, m.y, '#40c057', '✚', viewW, viewH));
        if (me && me.active && me.shrine && me.shrine.active) drawWaypoint(ctx, cx, cy, me.shrine.x, me.shrine.y, '#ffd43b', '⛩️', viewW, viewH);
        if (coopMode && localPlayerCount > 1) {
            players.forEach((other, j) => { if (j !== ownerIdx && other.active) drawWaypoint(ctx, cx, cy, other.x, other.y, other.dead ? '#e03131' : playerColors[j], other.dead ? '🪦' : '🧭', viewW, viewH, `P${j+1}`); });
        }
        if (onlineMode) {
            Object.values(remotePlayers).forEach((rp, rIdx) => {
                let rx = rp.renderX !== undefined ? rp.renderX : rp.x, ry = rp.renderY !== undefined ? rp.renderY : rp.y;
                drawWaypoint(ctx, cx, cy, rx, ry, rp.dead ? '#e03131' : playerColors[(rIdx + 1) % 4], rp.dead ? '🪦' : '🧭', viewW, viewH, (rp.name || 'MATE').slice(0, 8));
            });
        }
        ctx.restore();
    }
}

function render() {
    if (appState === 'DYING' || appState === 'DEAD' || appState === 'WIN') {
        ctx.fillStyle = "#000"; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.save(); ctx.translate(-cams[0].x, -cams[0].y);
        if (!shattered && appState !== 'WIN') {
            players.forEach(p => { if(p.active && !p.dead) { ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI*2); ctx.fill(); ctx.restore(); } });
        } else if (appState !== 'WIN') particles.forEach(p => { ctx.save(); ctx.globalAlpha=p.a; ctx.fillStyle=p.c; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill(); ctx.restore(); });
        ctx.restore(); return;
    }
    let globalDark = players.some(p => p.active && p.shadowMode > 0);
    ctx.fillStyle = adminWeather ? "#300" : (globalDark ? "rgba(7,11,20,0.95)" : (waveModifier.id === 'chill' ? "#e3f2fd" : "#e8f5ec"));
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let rects = getSplitRects();
    rects.forEach(r => {
        ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip(); ctx.translate(r.x, r.y);
        drawWorldScene(cams[r.idx].x, cams[r.idx].y, r.idx, r.w, r.h);
        if (rects.length > 1) { ctx.fillStyle = playerColors[r.idx]; ctx.font = '900 13px Nunito'; ctx.textAlign = 'left'; ctx.fillText((localStorage.getItem('lazyName' + (r.idx === 0 ? '' : r.idx + 1)) || `P${r.idx+1}`).slice(0,14), 10, 20); }
        ctx.restore();
    });

    if (rects.length > 1) {
        ctx.fillStyle = "#09111a";
        let seamX = rects.length >= 2 ? rects[0].x + rects[0].w : canvas.width / 2;
        ctx.fillRect(seamX - 2, 0, 4, localPlayerCount === 3 ? rects[0].h : canvas.height);
        if (localPlayerCount >= 3) {
            let seamY = rects[0].y + rects[0].h;
            ctx.fillRect(0, seamY - 2, canvas.width, 4);
        }
    }

    if(adminWeather) { ctx.fillStyle = "rgba(150,0,0,0.25)"; ctx.fillRect(0,0, canvas.width, canvas.height); if(Math.random() < 0.015) { ctx.fillStyle = "rgba(255,0,0,0.4)"; ctx.fillRect(0,0, canvas.width, canvas.height); } }

    if (mochadaCutscene.active && (appState === 'PLAY' || appState === 'COUNTDOWN')) {
        let ownerRect = rects.find(r => r.idx === mochadaCutscene.owner - 1) || rects[0];
        let cx = ownerRect.x, cy = ownerRect.y, cw = ownerRect.w, ch = ownerRect.h, tm = mochadaCutscene.timer, midX = cx + cw / 2, midY = cy + ch / 2;
        let bgAlpha = tm > 205 ? (240 - tm) / 35 : (tm < 55 ? tm / 55 : 0.92);
        ctx.save(); ctx.beginPath(); ctx.rect(cx, cy, cw, ch); ctx.clip();
        ctx.fillStyle = `rgba(12, 2, 6, ${Math.min(0.94, Math.max(0, bgAlpha))})`; ctx.fillRect(cx, cy, cw, ch);
        if (tm > 55) {
            let ringR = 55 + Math.sin(tm * 0.25) * 14;
            ctx.strokeStyle = 'rgba(224, 49, 49, 0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(midX, midY, ringR, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 212, 59, 0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(midX, midY, ringR + 28, 0, Math.PI * 2); ctx.stroke();
            for (let sp = 0; sp < 14; sp++) {
                let sAng = (sp / 14) * Math.PI * 2 + tm * 0.03;
                ctx.strokeStyle = 'rgba(255, 80, 80, 0.28)'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(midX + Math.cos(sAng) * 90, midY + Math.sin(sAng) * 90); ctx.lineTo(midX + Math.cos(sAng) * cw, midY + Math.sin(sAng) * ch); ctx.stroke();
            }
        }
        if (tm <= 215 && tm > 88 && mochadaCutscene.cuts) {
            mochadaCutscene.cuts.forEach((c) => {
                if (tm <= c.triggerAt) {
                    let age = c.triggerAt - tm, alpha = Math.max(0.15, 1 - age / 55), px = cx + cw * (0.2 + c.xOff * 0.6), py = cy + ch * (0.2 + c.yOff * 0.6);
                    ctx.save(); ctx.translate(px, py); ctx.rotate(c.ang);
                    ctx.globalAlpha = alpha; ctx.strokeStyle = '#ffffff'; ctx.shadowColor = '#e03131'; ctx.shadowBlur = 18;
                    ctx.lineWidth = Math.max(2, 12 - age * 0.35);
                    ctx.beginPath(); ctx.moveTo(-cw, 0); ctx.lineTo(cw, 0); ctx.stroke(); ctx.restore();
                }
            });
        }
        if (tm <= 195 && tm > 35) {
            let jx = (Math.random() - 0.5) * (tm <= 92 && tm > 72 ? 14 : 4), jy = (Math.random() - 0.5) * (tm <= 92 && tm > 72 ? 14 : 4);
            ctx.fillStyle = '#ffffff'; ctx.font = '900 40px Nunito'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.shadowColor = '#e03131'; ctx.shadowBlur = 22; ctx.fillText("MOCHADA SHIN", midX + jx, midY + jy);
            ctx.font = '900 13px Nunito'; ctx.fillStyle = '#ffd43b'; ctx.shadowBlur = 8;
            ctx.fillText(tm > 88 ? "⚡ CRIMSON DOMAIN ⚡" : "🗡️ JUDGMENT CUT 🗡️", midX, midY + 34);
        }
        if (tm <= 88 && tm > 60) {
            let flash = (tm - 60) / 28;
            ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.75})`; ctx.fillRect(cx, cy, cw, ch);
            ctx.strokeStyle = '#ffd43b'; ctx.shadowColor = '#e03131'; ctx.shadowBlur = 30; ctx.lineWidth = 18 * flash;
            ctx.beginPath(); ctx.moveTo(cx - 20, midY + 40); ctx.lineTo(cx + cw + 20, midY - 40); ctx.stroke();
        }
        ctx.restore();
    }
    if(touch.active && appState!=='MENU' && appState!=='DEAD' && appState!=='DYING' && appState!=='WIN' && appState!=='PAUSED') { ctx.fillStyle="rgba(0,0,0,0.06)"; ctx.beginPath(); ctx.arc(touch.sx,touch.sy,35,0,Math.PI*2); ctx.fill(); ctx.fillStyle="rgba(56,189,248,0.85)"; ctx.beginPath(); ctx.arc(touch.cx,touch.cy,12,0,Math.PI*2); ctx.fill(); }
}

// The simulation uses per-tick speeds. Keep networked runs at 60 ticks/s on 30–120 Hz displays.
let lastFrameTime=null,simulationDebt=0;
function loop(now) {
    const step=1000/60;
    if(!onlineMode||lastFrameTime===null){simulationDebt=0;update()}
    else{
        simulationDebt=Math.min(3*step,simulationDebt+Math.max(0,now-lastFrameTime));
        while(simulationDebt>=step-.001){simulationDebt-=step;update()}
    }
    lastFrameTime=now;
    render();requestAnimationFrame(loop);
}
window.onload = () => { simulateLoad(); requestAnimationFrame(loop); };
